import { Play, Plus, Star, Trash2 } from 'lucide-react';
import { playChord } from '@/audio/guitarSynth';
import { useMemo, useReducer, useState, type KeyboardEvent } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router';
import { ChordDiagram } from '@/features/chords/ChordDiagram';
import { fretsNeeded } from '@/features/chords/diagramLayout';
import type { Chord, ChordTypeId, Finger, PitchClass, StringIndex } from '@/model/types';
import { useActions, useStore } from '@/store';
import { selectChordById } from '@/store/selectors';
import { CHORD_TYPES } from '@/theory/chordTypes';
import { chordLongName } from '@/theory/chordName';
import { detectChords, voicingNoteNames } from '@/theory/detect';
import { formatPitchClass, ROW_ORDER_FROM_E } from '@/theory/notes';
import { STANDARD_TUNING, stringNumber } from '@/theory/tuning';
import {
  Button,
  EmptyState,
  IconButton,
  NumberStepper,
  PageHeader,
  SegmentedControl,
  Select,
  TextArea,
  TextInput,
  useToast,
} from '@/ui';
import { voicingHints } from './hints';
import { clampCursor, cursorAction, moveCursor, type DiagramCursor } from './diagramKeys';
import {
  createEditorState,
  editorReducer,
  editorToChordFields,
  MAX_BASE_FRET,
  MAX_FRET,
  shortcutToAction,
  type EditorState,
} from './editorReducer';
import styles from './EditorPage.module.css';

const ROOT_OPTIONS = ROW_ORDER_FROM_E.map((pc) => ({
  value: String(pc),
  label: formatPitchClass(pc),
}));
const TYPE_OPTIONS = CHORD_TYPES.map((t) => ({ value: t.id, label: t.label }));
const FINGER_OPTIONS = [
  { value: '', label: '–' },
  { value: '1', label: '1' },
  { value: '2', label: '2' },
  { value: '3', label: '3' },
  { value: '4', label: '4' },
  { value: 'T', label: 'T' },
];
const STRING_OPTIONS = ([0, 1, 2, 3, 4, 5] as StringIndex[]).map((i) => ({
  value: String(i),
  label: `${stringNumber(i)} (${formatPitchClass(STANDARD_TUNING[i]!)})`,
}));
const STATE_OPTIONS = [
  { value: 'muted', label: 'x' },
  { value: 'open', label: 'o' },
  { value: 'fretted', label: 'fret' },
] as const;

const parseFinger = (v: string): Finger =>
  v === 'T' ? 'T' : v ? (Number(v) as 1 | 2 | 3 | 4) : null;
const fingerValue = (f: Finger) => (f === null ? '' : String(f));

export function EditorPage() {
  const { chordId } = useParams();
  const [params] = useSearchParams();
  const fromId = chordId ? decodeURIComponent(chordId) : params.get('from');
  const source = useStore((s) => (fromId ? selectChordById(s, fromId) : undefined));

  if (fromId && !source) {
    return (
      <>
        <PageHeader title="Chord editor" back="/library" />
        <EmptyState message="Chord not found." />
      </>
    );
  }
  // Library chords are never edited directly: editing creates an own copy (FR-ED-17).
  const editing = chordId && source?.source === 'own' ? source : undefined;
  return <Editor key={fromId ?? 'new'} source={source} editing={editing} />;
}

function Editor({ source, editing }: { source?: Chord; editing?: Chord }) {
  const visibleFrets = useStore((s) => s.doc.settings.visibleFrets);
  const [state, dispatch] = useReducer(editorReducer, source, (c) =>
    createEditorState(c, undefined, visibleFrets),
  );
  const [titleError, setTitleError] = useState<string | undefined>();
  const actions = useActions();
  const navigate = useNavigate();
  const toast = useToast();
  const v = state.voicing;

  const goBack = () => (window.history.state?.idx > 0 ? navigate(-1) : navigate('/library'));

  const save = () => {
    const fields = editorToChordFields(state);
    if (!fields.title) {
      setTitleError('Enter a title.');
      return;
    }
    if (editing) {
      actions.updateOwnChord({ ...editing, ...fields });
      goBack();
      toast({ message: 'Chord saved.' });
      return;
    }
    const id = actions.addOwnChord(fields);
    goBack();
    toast({
      message: 'Chord saved.',
      action: { label: 'Add to My Chords', onClick: () => actions.addToMyChords([id]) },
    });
  };

  const heading = editing
    ? `Edit ${editing.title}`
    : source
      ? `New chord from ${source.title}`
      : 'New chord';
  const hints = useMemo(() => voicingHints(v), [v]);
  const previewLabel = useMemo(
    () => chordLongName(state.root, state.type),
    [state.root, state.type],
  );

  return (
    <>
      <PageHeader title={heading} back="/library" />
      <div className={styles.layout}>
        <div className={styles.diagramPane}>
          <VoicingTabs state={state} dispatch={dispatch} />
          <KeyboardDiagram state={state} dispatch={dispatch} label={previewLabel} />
          <p className={styles.hint} id="diagram-help">
            Click a fret to place or remove a dot. Click above a string for o / x. With the diagram
            focused: arrows move, Enter places or removes a dot, 1–4 / T set the finger, X / O mute
            or open the string.
          </p>
          <ChordNameDetection state={state} dispatch={dispatch} />
          <Button
            icon={<Play size={16} strokeWidth={1.75} />}
            onClick={() => void playChord(v, STANDARD_TUNING)}
          >
            Play
          </Button>
        </div>

        <div className={styles.form}>
          <div className={styles.row}>
            <TextInput
              className={styles.titleInput}
              label="Title"
              value={state.title}
              error={titleError}
              placeholder="e.g. D7sus4"
              onChange={(e) => {
                setTitleError(undefined);
                dispatch({ type: 'setTitle', title: e.target.value });
              }}
            />
            <Select
              label="Root"
              value={String(state.root)}
              onChange={(r) => dispatch({ type: 'setRoot', root: Number(r) as PitchClass })}
              options={ROOT_OPTIONS}
            />
            <Select
              label="Type"
              value={state.type}
              onChange={(t) => dispatch({ type: 'setType', chordType: t as ChordTypeId })}
              options={TYPE_OPTIONS}
            />
            <NumberStepper
              label="Base fret"
              value={v.baseFret}
              min={1}
              max={MAX_BASE_FRET}
              onChange={(baseFret) => dispatch({ type: 'setBaseFret', baseFret })}
            />
          </div>

          <StringsFieldset state={state} dispatch={dispatch} />
          <BarresFieldset state={state} dispatch={dispatch} />

          {hints.length ? (
            <div className={styles.hints} role="status">
              <strong>Check</strong>
              <ul>
                {hints.map((h) => (
                  <li key={h}>{h}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <MetaFieldset state={state} dispatch={dispatch} />

          <fieldset className={styles.fieldset}>
            <legend>Preview</legend>
            <div className={styles.preview}>
              <ChordDiagram voicing={v} root={state.root} label={previewLabel} size="sm" />
              <span>{state.title || 'Untitled'}</span>
            </div>
          </fieldset>

          <div className={styles.footer}>
            <Button onClick={goBack}>Cancel</Button>
            <Button variant="primary" onClick={save}>
              Save
            </Button>
          </div>
        </div>
      </div>
    </>
  );
}

type Dispatch = React.Dispatch<Parameters<typeof editorReducer>[1]>;

/** The editor diagram, also usable with the keyboard only (FR-ED-16). */
function KeyboardDiagram({
  state,
  dispatch,
  label,
}: {
  state: EditorState;
  dispatch: Dispatch;
  label: string;
}) {
  const settings = useStore((s) => s.doc.settings);
  const [cursor, setCursor] = useState<DiagramCursor>({ string: 0, fret: 0 });
  const [focused, setFocused] = useState(false);
  const v = state.voicing;
  const frame = {
    orientation: settings.diagramOrientation,
    mirror: settings.leftHanded,
    baseFret: v.baseFret,
    frets: Math.max(state.visibleFrets, fretsNeeded(v)),
  };
  // The window may have moved (base fret changed): keep the cursor inside it.
  const shown = clampCursor(cursor, frame);
  const st = v.strings[shown.string]!;
  const here =
    shown.fret === 0
      ? st.kind === 'muted'
        ? 'muted'
        : st.kind === 'open'
          ? 'open'
          : 'fretted'
      : st.kind === 'fretted' && st.fret === shown.fret
        ? `dot${st.finger ? `, finger ${st.finger}` : ''}`
        : 'empty';
  const where = `String ${stringNumber(shown.string)}, ${shown.fret === 0 ? 'above the nut' : `fret ${shown.fret}`}: ${here}`;

  const onKeyDown = (e: KeyboardEvent) => {
    const moved = moveCursor(shown, e.key, frame);
    if (moved) {
      e.preventDefault();
      setCursor(moved);
      return;
    }
    const action = cursorAction(shown, e.key);
    if (action) {
      e.preventDefault();
      dispatch(action);
    }
  };

  return (
    <div
      className={styles.diagramFocus}
      tabIndex={0}
      role="application"
      aria-roledescription="chord diagram editor"
      aria-label={`Diagram for ${label || 'the chord'}`}
      aria-describedby="diagram-help"
      onKeyDown={onKeyDown}
      onFocus={() => setFocused(true)}
      onBlur={() => setFocused(false)}
      data-testid="diagram-editor"
    >
      <ChordDiagram
        voicing={v}
        root={state.root}
        label={label}
        size="xl"
        fluid
        frets={frame.frets}
        cursor={focused ? shown : undefined}
        onFretClick={(string, fret) => {
          setCursor({ string, fret });
          dispatch({ type: 'clickFret', string, fret });
        }}
        onStringHeaderClick={(string) => {
          setCursor({ string, fret: 0 });
          dispatch({ type: 'toggleStringHeader', string });
        }}
      />
      <span className="visually-hidden" aria-live="polite">
        {focused ? where : ''}
      </span>
    </div>
  );
}

/** FR-ED-13: the notes the shape plays and the chord names that fit. */
function ChordNameDetection({ state, dispatch }: { state: EditorState; dispatch: Dispatch }) {
  const notes = useMemo(() => voicingNoteNames(state.voicing, STANDARD_TUNING), [state.voicing]);
  const guesses = useMemo(() => detectChords(state.voicing, STANDARD_TUNING), [state.voicing]);
  if (!notes.length) return null;
  const best = guesses[0];
  const matchesTitle = best && state.title.trim() === best.name;
  return (
    <div className={styles.detect} data-testid="chord-detection">
      <span>
        Notes: <strong>{notes.join(' – ')}</strong>
      </span>
      {best ? (
        <span className={styles.detectGuess}>
          Looks like <strong>{best.name}</strong>
          {guesses.length > 1 ? (
            <span className={styles.detectOther}>
              {' '}
              (or{' '}
              {guesses
                .slice(1)
                .map((g) => g.name)
                .join(', ')}
              )
            </span>
          ) : null}
          {matchesTitle ? null : (
            <Button
              size="sm"
              variant="ghost"
              onClick={() => {
                dispatch({ type: 'setTitle', title: best.name });
                dispatch({ type: 'setRoot', root: best.root });
                dispatch({ type: 'setType', chordType: best.type });
              }}
            >
              Use {best.name}
            </Button>
          )}
        </span>
      ) : (
        <span className={styles.detectOther}>No matching chord name.</span>
      )}
    </div>
  );
}

/** Voicing tab strip (FR-ED-15): select, add, remove, mark as default. */
function VoicingTabs({ state, dispatch }: { state: EditorState; dispatch: Dispatch }) {
  const many = state.voicings.length > 1;
  return (
    <div className={styles.voicingBar}>
      <div className={styles.voicingTabs} role="group" aria-label="Voicings">
        {state.voicings.map((x, i) => {
          const isDefault = x.id === state.defaultVoicingId;
          return (
            <button
              key={x.id}
              type="button"
              className={styles.voicingTab}
              aria-pressed={x.id === state.voicing.id}
              onClick={() => dispatch({ type: 'selectVoicing', id: x.id })}
            >
              Voicing {i + 1}
              {isDefault && many ? (
                <>
                  <Star size={12} strokeWidth={2} aria-hidden="true" />
                  <span className="visually-hidden"> (default)</span>
                </>
              ) : null}
            </button>
          );
        })}
        <IconButton
          aria-label="Add voicing"
          size="sm"
          icon={<Plus size={16} strokeWidth={1.75} />}
          onClick={() => dispatch({ type: 'addVoicing' })}
        />
      </div>
      {many ? (
        <div className={styles.voicingActions}>
          <Button
            size="sm"
            variant="ghost"
            disabled={state.voicing.id === state.defaultVoicingId}
            onClick={() => dispatch({ type: 'setDefaultVoicing', id: state.voicing.id })}
          >
            {state.voicing.id === state.defaultVoicingId ? 'Default voicing' : 'Make default'}
          </Button>
          <Button
            size="sm"
            variant="ghost"
            icon={<Trash2 size={14} strokeWidth={1.75} />}
            onClick={() => dispatch({ type: 'removeVoicing', id: state.voicing.id })}
          >
            Remove voicing
          </Button>
        </div>
      ) : null}
    </div>
  );
}

const DIFFICULTY_OPTIONS = [
  { value: '', label: 'Not set' },
  ...[1, 2, 3, 4, 5].map((n) => ({ value: String(n), label: `${n} of 5` })),
];

/** Optional fields (FR-ED-14). */
function MetaFieldset({ state, dispatch }: { state: EditorState; dispatch: Dispatch }) {
  const m = state.meta;
  const set = (patch: Partial<EditorState['meta']>) => dispatch({ type: 'setMeta', patch });
  return (
    <fieldset className={styles.fieldset}>
      <legend>Details (optional)</legend>
      <div className={styles.metaGrid}>
        <TextArea
          className={styles.metaWide}
          label="Notes and tips"
          rows={2}
          value={m.notes}
          placeholder="e.g. keep the thumb behind the neck"
          onChange={(e) => set({ notes: e.target.value })}
        />
        <Select
          label="Difficulty"
          value={m.difficulty === null ? '' : String(m.difficulty)}
          options={DIFFICULTY_OPTIONS}
          onChange={(d) => set({ difficulty: d === '' ? null : Number(d) })}
        />
        <TextInput
          label="Tags"
          value={m.tags}
          placeholder="comma separated"
          onChange={(e) => set({ tags: e.target.value })}
        />
        <TextInput
          label="Source"
          value={m.origin}
          placeholder="e.g. lesson 4"
          onChange={(e) => set({ origin: e.target.value })}
        />
      </div>
    </fieldset>
  );
}

function StringsFieldset({ state, dispatch }: { state: EditorState; dispatch: Dispatch }) {
  const onRowKey = (e: KeyboardEvent, string: StringIndex) => {
    const target = e.target as HTMLElement;
    if (target.tagName === 'INPUT' || target.tagName === 'SELECT') return;
    const action = shortcutToAction(e.key, string);
    if (action) {
      e.preventDefault();
      dispatch(action);
    }
  };
  return (
    <fieldset className={styles.fieldset}>
      <legend>Strings</legend>
      <div className={styles.strings}>
        <span className={styles.colHead}>String</span>
        <span className={styles.colHead}>State</span>
        <span className={styles.colHead}>Fret</span>
        <span className={styles.colHead}>Finger</span>
        {state.voicing.strings.map((s, i) => {
          const string = i as StringIndex;
          const name = `String ${stringNumber(string)}`;
          return (
            <div
              key={i}
              className={styles.stringRow}
              onKeyDown={(e) => onRowKey(e, string)}
              role="group"
              aria-label={name}
            >
              <span className={styles.stringLabel}>
                {stringNumber(string)} ({formatPitchClass(STANDARD_TUNING[string]!)})
              </span>
              <SegmentedControl
                label={`${name} state`}
                hideLabel
                value={s.kind}
                onChange={(kind) => dispatch({ type: 'setStringState', string, kind })}
                options={STATE_OPTIONS}
              />
              <input
                className={styles.small}
                type="number"
                min={1}
                max={MAX_FRET}
                aria-label={`${name} fret`}
                disabled={s.kind !== 'fretted'}
                value={s.kind === 'fretted' ? s.fret : ''}
                onChange={(e) => {
                  const n = Number(e.target.value);
                  if (e.target.value !== '' && !Number.isNaN(n))
                    dispatch({ type: 'setStringFret', string, fret: n });
                }}
              />
              <select
                className={styles.small}
                aria-label={`${name} finger`}
                disabled={s.kind !== 'fretted'}
                value={s.kind === 'fretted' ? fingerValue(s.finger) : ''}
                onChange={(e) =>
                  dispatch({ type: 'setFinger', string, finger: parseFinger(e.target.value) })
                }
              >
                {FINGER_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    {o.label}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>
      <p className={styles.shortcutHint}>
        With a string's state focused: 1–4, T, 0 set the finger; X and O mute or open.
      </p>
    </fieldset>
  );
}

function BarresFieldset({ state, dispatch }: { state: EditorState; dispatch: Dispatch }) {
  const icon = { size: 16, strokeWidth: 1.75 };
  return (
    <fieldset className={styles.fieldset}>
      <legend>Barres</legend>
      <div className={styles.barres}>
        {state.voicing.barres.map((b, index) => (
          <div key={index} className={styles.barreRow}>
            <NumberStepper
              label="Fret"
              value={b.fret}
              min={1}
              max={MAX_FRET}
              onChange={(fret) => dispatch({ type: 'updateBarre', index, patch: { fret } })}
            />
            <Select
              label="Finger"
              value={fingerValue(b.finger)}
              options={FINGER_OPTIONS}
              onChange={(f) =>
                dispatch({ type: 'updateBarre', index, patch: { finger: parseFinger(f) } })
              }
            />
            <Select
              label="From string"
              value={String(b.firstString)}
              options={STRING_OPTIONS}
              onChange={(x) =>
                dispatch({
                  type: 'updateBarre',
                  index,
                  patch: { firstString: Number(x) as StringIndex },
                })
              }
            />
            <Select
              label="To string"
              value={String(b.lastString)}
              options={STRING_OPTIONS}
              onChange={(x) =>
                dispatch({
                  type: 'updateBarre',
                  index,
                  patch: { lastString: Number(x) as StringIndex },
                })
              }
            />
            <IconButton
              aria-label={`Remove barre ${index + 1}`}
              icon={<Trash2 {...icon} />}
              onClick={() => dispatch({ type: 'removeBarre', index })}
            />
          </div>
        ))}
        <div>
          <Button
            size="sm"
            icon={<Plus {...icon} />}
            onClick={() => dispatch({ type: 'addBarre' })}
          >
            Add barre
          </Button>
        </div>
      </div>
    </fieldset>
  );
}

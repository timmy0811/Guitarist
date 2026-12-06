import {
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  Keyboard,
  Pause,
  Play,
  Square,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router';
import { useWakeLock } from '@/app/wakeLock';
import { BeatIndicator } from '@/audio/BeatIndicator';
import { metronome } from '@/audio/metronome';
import { usePauseWhenHidden } from '@/audio/usePauseWhenHidden';
import { ChordDiagram } from '@/features/chords/ChordDiagram';
import { defaultVoicing } from '@/features/chords/chordUtils';
import { nowIso } from '@/model/ids';
import type { Chord, PracticeSettings } from '@/model/types';
import type { PracticeItem } from '@/practice/items';
import { randomSeed } from '@/practice/rng';
import {
  configFromSettings,
  createSession,
  currentIndex,
  nextIndex,
  requiredBeats,
  roundNumber,
  sessionReducer,
  type SessionState,
} from '@/practice/session';
import { resolveSource, type ResolvedSource } from '@/practice/source';
import { useActions, useStore } from '@/store';
import { selectChordMap, selectSubstitutes } from '@/store/selectors';
import { chordLongName } from '@/theory/chordName';
import { Button, Dialog, EmptyState, IconButton, PageHeader } from '@/ui';
import { NoteAnswer } from '@/features/notes/NoteAnswer';
import styles from './Session.module.css';

const icon = { size: 22, strokeWidth: 1.75 };

export function SessionPage() {
  const [params] = useSearchParams();
  const source = params.get('source') ?? '';
  const doc = useStore((s) => s.doc);
  const library = useStore((s) => s.library);
  // Snapshot once: edits elsewhere don't change a running session.
  const [resolved] = useState(() => resolveSource(source, doc, selectChordMap({ doc, library })));

  if (!resolved || resolved.items.length === 0) {
    return (
      <div style={{ padding: 'var(--sp-6) var(--sp-8)' }}>
        <PageHeader title="Practice" back="/practice" />
        <EmptyState
          message={
            resolved
              ? 'Nothing to practice in this set yet.'
              : 'This practice set no longer exists.'
          }
        />
      </div>
    );
  }
  return <SessionScreen source={source} resolved={resolved} />;
}

function formatTime(ms: number) {
  const total = Math.floor(ms / 1000);
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function itemName(item: PracticeItem): string {
  return item.kind === 'chord' ? item.chord.title : item.prompt || 'Name this note';
}

function SessionScreen({ source, resolved }: { source: string; resolved: ResolvedSource }) {
  const { items, settings } = resolved;
  const actions = useActions();
  const navigate = useNavigate();
  const [state, dispatch] = useReducer(sessionReducer, null, (): SessionState =>
    createSession(
      items.length,
      resolved.orderMode,
      configFromSettings(settings, resolved.durationBars),
      settings.bpm,
      randomSeed(),
    ),
  );
  const [soundOn, setSoundOn] = useState(settings.metronomeOn);
  const [hideDiagrams, setHideDiagrams] = useState(settings.hideCurrentDiagram);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const doc = useStore((s) => s.doc);
  const library = useStore((s) => s.library);
  /** Substitution mode (FR-PS-17): other members of the current chord's groups. */
  const substitutesOf = useMemo(() => {
    if (!settings.substitutionMode) return () => [];
    const map = selectChordMap({ doc, library });
    return (chordId: string) =>
      selectSubstitutes({ doc }, chordId)
        .map((id) => map.get(id))
        .filter((c): c is Chord => !!c);
  }, [settings.substitutionMode, doc, library]);
  const startedAt = useRef<string | null>(null);
  const stateRef = useRef(state);
  stateRef.current = state;

  const running = state.status === 'running' || state.status === 'countIn';
  useWakeLock(running);

  // Metronome beats drive the session (auto-advance and the beat indicator).
  useEffect(() => metronome.onBeat((b) => dispatch({ type: 'BEAT', beatInBar: b.beatInBar })), []);
  useEffect(() => () => metronome.stop(), []);

  // Elapsed time and minute limits.
  useEffect(() => {
    if (!running) return;
    const id = window.setInterval(
      () => dispatch({ type: 'TICK_TIME', now: performance.now() }),
      250,
    );
    return () => window.clearInterval(id);
  }, [running]);

  const startMetronome = useCallback(
    (bpm: number) =>
      metronome.start({
        bpm,
        beatsPerBar: state.config.beatsPerBar,
        accent: settings.accentFirstBeat,
        sound: settings.sound,
        volume: settings.volume,
        silent: !soundOn,
      }),
    [state.config.beatsPerBar, settings.accentFirstBeat, settings.sound, settings.volume, soundOn],
  );

  const start = () => {
    if (state.status === 'idle') {
      startedAt.current = nowIso();
      dispatch({ type: 'START', now: performance.now() });
      void startMetronome(state.bpm);
    } else if (state.status === 'paused') {
      dispatch({ type: 'RESUME', now: performance.now() });
      void startMetronome(state.bpm);
    }
  };
  const pause = () => {
    metronome.stop();
    dispatch({ type: 'PAUSE', now: performance.now() });
  };
  const stop = () => {
    metronome.stop();
    dispatch({ type: 'STOP', now: performance.now() });
  };
  const setBpm = (bpm: number) => {
    const clamped = Math.min(240, Math.max(30, Math.round(bpm)));
    dispatch({ type: 'SET_BPM', bpm: clamped });
    metronome.setBpm(clamped);
  };
  const toggleSound = () => {
    setSoundOn((on) => {
      metronome.setSilent(on);
      return !on;
    });
  };
  const reveal = () => {
    if (settings.revealOnTap) dispatch({ type: 'REVEAL' });
  };

  usePauseWhenHidden(() => {
    if (stateRef.current.status === 'running' || stateRef.current.status === 'countIn') pause();
  });

  // End of session (P14.4): log it, keep the tempo for next time, return to Practice.
  const finished = state.status === 'finished';
  useEffect(() => {
    if (!finished) return;
    const s = stateRef.current;
    if (startedAt.current) {
      actions.addPracticeLog({
        startedAt: startedAt.current,
        durationSec: Math.round(s.elapsedMs / 1000),
        setId: resolved.logId,
        bpm: s.bpm,
        changes: s.changes,
      });
    }
    if (s.bpm !== settings.bpm) persistBpm(source, s.bpm);
    navigate('/practice');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [finished]);

  // Keyboard (FR-PV-04) incl. page-turner pedals (PageUp/PageDown).
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (shortcutsOpen) return;
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) return;
      const s = stateRef.current;
      const active = s.status === 'running' || s.status === 'countIn';
      let handled = true;
      switch (e.key) {
        case ' ':
          if (s.status === 'idle' || s.status === 'paused') start();
          else if (s.config.advance === 'manual') dispatch({ type: 'NEXT' });
          else if (active) pause();
          break;
        case 'ArrowRight':
        case 'PageDown':
          dispatch({ type: 'NEXT' });
          break;
        case 'ArrowLeft':
        case 'PageUp':
          dispatch({ type: 'PREV' });
          break;
        case 'ArrowUp':
          setBpm(s.bpm + (e.shiftKey ? 5 : 1));
          break;
        case 'ArrowDown':
          setBpm(s.bpm - (e.shiftKey ? 5 : 1));
          break;
        case 'h':
        case 'H':
          setHideDiagrams((h) => !h);
          break;
        case 'm':
        case 'M':
          toggleSound();
          break;
        case 'r':
        case 'R':
          dispatch({ type: 'REVEAL' });
          break;
        case 'Escape':
          stop();
          break;
        default:
          handled = false;
      }
      if (handled) e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const cur = items[currentIndex(state) ?? 0]!;
  const nxtIndex = nextIndex(state);
  const nxt = nxtIndex === undefined ? undefined : items[nxtIndex];
  const isNotes = resolved.kind === 'notes';
  const autoRevealed =
    isNotes &&
    settings.revealAutomatically &&
    state.config.advance === 'auto' &&
    state.beatsOnItem * 2 >= requiredBeats(state);
  const showCurrent = !hideDiagrams || state.revealed || autoRevealed;
  const showNext = settings.showNext && nxt !== undefined && items.length > 1;
  const hideNextDiagram = settings.hideNextDiagram || hideDiagrams || isNotes;
  const nextFirst = showNext && !isNotes;
  const hideLabel = hideDiagrams
    ? isNotes
      ? 'Show answers'
      : 'Show diagrams'
    : isNotes
      ? 'Hide answers'
      : 'Hide diagrams';
  const counter =
    state.config.sessionLength.kind === 'items'
      ? `${state.itemsShown} of ${state.config.sessionLength.value}`
      : `${state.itemsShown}`;

  return (
    <div className={styles.screen}>
      <div className={styles.top}>
        <span className={styles.setTitle}>{resolved.title}</span>
        <BeatIndicator beatsPerBar={state.config.beatsPerBar} current={state.beatInBar} large />
        <span className={styles.bpm}>
          <IconButton
            aria-label="Slower"
            size="sm"
            variant="secondary"
            icon={<span aria-hidden="true">−</span>}
            onClick={() => setBpm(state.bpm - 1)}
          />
          <span className={styles.bpmValue} aria-live="polite">
            {state.bpm} BPM
          </span>
          <IconButton
            aria-label="Faster"
            size="sm"
            variant="secondary"
            icon={<span aria-hidden="true">+</span>}
            onClick={() => setBpm(state.bpm + 1)}
          />
        </span>
        <span className={styles.stat}>
          Time <strong>{formatTime(state.elapsedMs)}</strong>
        </span>
        <span className={styles.stat} data-testid="item-counter">
          {isNotes ? 'Note' : 'Chord'} <strong>{counter}</strong> · Round{' '}
          <strong>{roundNumber(state)}</strong>
        </span>
        <IconButton
          aria-label="Keyboard shortcuts"
          icon={<Keyboard size={18} strokeWidth={1.75} />}
          onClick={() => setShortcutsOpen(true)}
        />
      </div>

      {nextFirst && nxt ? (
        // Chord sessions with "show next": the next chord is what the hands prepare for, so it gets
        // the centre; the chord being played sits smaller on the left.
        <div className={`${styles.stage} ${styles.stageNextFirst}`}>
          <CurrentItem
            item={cur}
            compact
            substitutes={cur.kind === 'chord' ? substitutesOf(cur.chord.id) : []}
            showAnswer={showCurrent}
            canReveal={!showCurrent && settings.revealOnTap}
            onReveal={reveal}
          />
          {state.status === 'countIn' ? (
            <div className={styles.nextBig}>
              <span className={styles.countIn} aria-live="assertive">
                {Math.max(1, state.config.countInBeats - state.countInLeft)}
              </span>
            </div>
          ) : (
            <section className={styles.nextBig} aria-label="Next">
              <span className={styles.paneLabel}>Next</span>
              <span className={styles.name} data-testid="next-name">
                {itemName(nxt)}
              </span>
              {!hideNextDiagram && nxt.kind === 'chord' ? (
                <ChordDiagram
                  className={styles.bigDiagram}
                  voicing={nxt.voicing}
                  root={nxt.chord.root}
                  tuning={nxt.chord.tuning}
                  label={chordLongName(nxt.chord.root, nxt.chord.type)}
                  size="xl"
                  fluid
                />
              ) : null}
            </section>
          )}
        </div>
      ) : (
        <div className={`${styles.stage} ${showNext ? '' : styles.stageSingle}`}>
          {state.status === 'countIn' ? (
            <div className={styles.current}>
              <span className={styles.countIn} aria-live="assertive">
                {Math.max(1, state.config.countInBeats - state.countInLeft)}
              </span>
            </div>
          ) : (
            <CurrentItem
              item={cur}
              substitutes={cur.kind === 'chord' ? substitutesOf(cur.chord.id) : []}
              showAnswer={showCurrent}
              canReveal={!showCurrent && settings.revealOnTap}
              onReveal={reveal}
            />
          )}
          {showNext && nxt ? (
            <aside className={styles.next} aria-label="Next">
              <span className={styles.paneLabel}>Next</span>
              <span className={styles.nextName} data-testid="next-name">
                {itemName(nxt)}
              </span>
            </aside>
          ) : null}
        </div>
      )}

      <div className={styles.bottom}>
        <Button
          size="lg"
          icon={<ChevronLeft {...icon} />}
          onClick={() => dispatch({ type: 'PREV' })}
          aria-label="Previous"
        >
          <span className={styles.btnLabel}>Previous</span>
        </Button>
        {running ? (
          <Button
            size="lg"
            variant="primary"
            icon={<Pause {...icon} />}
            onClick={pause}
            aria-label="Pause"
          >
            <span className={styles.btnLabel}>Pause</span>
          </Button>
        ) : (
          <Button
            size="lg"
            variant="primary"
            icon={<Play {...icon} />}
            onClick={start}
            aria-label={state.status === 'paused' ? 'Resume' : 'Start'}
          >
            <span className={styles.btnLabel}>
              {state.status === 'paused' ? 'Resume' : 'Start'}
            </span>
          </Button>
        )}
        <Button
          size="lg"
          icon={<ChevronRight {...icon} />}
          onClick={() => dispatch({ type: 'NEXT' })}
          aria-label="Next"
        >
          <span className={styles.btnLabel}>Next</span>
        </Button>
        <Button size="lg" icon={<Square {...icon} />} onClick={stop} aria-label="Stop">
          <span className={styles.btnLabel}>Stop</span>
        </Button>
        <Button
          size="lg"
          variant="ghost"
          icon={hideDiagrams ? <Eye {...icon} /> : <EyeOff {...icon} />}
          onClick={() => setHideDiagrams((h) => !h)}
          aria-label={hideLabel}
        >
          <span className={styles.btnLabel}>{hideLabel}</span>
        </Button>
        <Button
          size="lg"
          variant="ghost"
          icon={soundOn ? <Volume2 {...icon} /> : <VolumeX {...icon} />}
          onClick={toggleSound}
          aria-pressed={soundOn}
          aria-label="Metronome"
        >
          <span className={styles.btnLabel}>Metronome</span>
        </Button>
      </div>

      <Dialog
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
        title="Keyboard shortcuts"
      >
        <dl className={styles.shortcuts}>
          <dt>
            <kbd>Space</kbd>
          </dt>
          <dd>Start / pause (manual mode: next)</dd>
          <dt>
            <kbd>←</kbd> <kbd>→</kbd>
          </dt>
          <dd>Previous / next (also Page Up / Page Down)</dd>
          <dt>
            <kbd>↑</kbd> <kbd>↓</kbd>
          </dt>
          <dd>Tempo ±1 (with Shift ±5)</dd>
          <dt>
            <kbd>H</kbd>
          </dt>
          <dd>Hide or show diagrams</dd>
          <dt>
            <kbd>M</kbd>
          </dt>
          <dd>Metronome sound on or off</dd>
          <dt>
            <kbd>R</kbd>
          </dt>
          <dd>Reveal the current diagram or answer</dd>
          <dt>
            <kbd>Esc</kbd>
          </dt>
          <dd>Stop</dd>
        </dl>
      </Dialog>
    </div>
  );
}

function CurrentItem({
  item,
  substitutes = [],
  compact = false,
  showAnswer,
  canReveal,
  onReveal,
}: {
  item: PracticeItem;
  /** Allowed alternatives from the chord's groups (substitution mode). */
  substitutes?: Chord[];
  /** Smaller rendering next to a large "next" chord. */
  compact?: boolean;
  showAnswer: boolean;
  canReveal: boolean;
  onReveal: () => void;
}) {
  const content =
    item.kind === 'chord' ? (
      <>
        {compact ? <span className={styles.paneLabel}>Now</span> : null}
        <span className={compact ? styles.nowName : styles.name} data-testid="current-name">
          {item.chord.title}
        </span>
        {showAnswer ? (
          <ChordDiagram
            className={compact ? styles.nowDiagram : styles.bigDiagram}
            voicing={item.voicing}
            root={item.chord.root}
            tuning={item.chord.tuning}
            label={chordLongName(item.chord.root, item.chord.type)}
            size="xl"
            fluid
          />
        ) : canReveal ? (
          <Button variant="ghost" onClick={onReveal}>
            Show diagram (R)
          </Button>
        ) : null}
        {substitutes.length ? (
          <div className={styles.substitutes} data-testid="substitutes">
            <span>Or: {substitutes.map((c) => c.title).join(' · ')}</span>
            {showAnswer && !compact ? (
              <span className={styles.substituteDiagrams}>
                {substitutes.map((c) => (
                  <ChordDiagram
                    key={c.id}
                    decorative
                    voicing={defaultVoicing(c)}
                    root={c.root}
                    tuning={c.tuning}
                    title={c.title}
                    size="sm"
                  />
                ))}
              </span>
            ) : null}
          </div>
        ) : null}
      </>
    ) : (
      <>
        <span className={styles.name} data-testid="current-name">
          {item.prompt || 'Name this note'}
        </span>
        <NoteAnswer item={item} showAnswer={showAnswer} />
        {!showAnswer && canReveal ? (
          <Button variant="ghost" onClick={onReveal}>
            Show answer (R)
          </Button>
        ) : null}
      </>
    );
  // Tapping anywhere on the stage reveals (hands are busy); the button is the accessible way.
  return (
    <div
      className={`${styles.current} ${compact ? styles.now : ''} ${canReveal ? styles.tappable : ''}`}
      onClick={(e) => {
        if (canReveal && !(e.target as HTMLElement).closest('button')) onReveal();
      }}
    >
      {content}
    </div>
  );
}

/** Keeps a tempo change from the session for the next time this source is practiced. */
function persistBpm(source: string, bpm: number) {
  const { doc, actions } = useStore.getState();
  const patch = (s: PracticeSettings) => ({ ...s, bpm });
  if (source === 'all-chords')
    actions.updateSettings({ allChordsPractice: { ...doc.settings.allChordsPractice, bpm } });
  else if (source === 'all-notes')
    actions.updateSettings({ allNotesPractice: { ...doc.settings.allNotesPractice, bpm } });
  else if (source.startsWith('set:')) {
    const set = doc.practiceSets.find((s) => s.id === source.slice(4));
    if (set) actions.updateSet(set.id, { settings: patch(set.settings) });
  }
}

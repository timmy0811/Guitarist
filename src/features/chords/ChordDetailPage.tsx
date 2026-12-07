import { Copy, Download, ListPlus, Pencil, Plus, Trash2, Users } from 'lucide-react';
import { Fragment, useMemo, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { newId } from '@/model/ids';
import type { Chord } from '@/model/types';
import { useActions, useStore } from '@/store';
import {
  selectChordById,
  selectGroupsForChord,
  selectIsInMyChords,
  selectSubstitutes,
} from '@/store/selectors';
import { chordLongName } from '@/theory/chordName';
import { voicingToText } from '@/theory/voicing';
import {
  Button,
  Dialog,
  EmptyState,
  PageHeader,
  SegmentedControl,
  TextInput,
  formatRelative,
  useToast,
} from '@/ui';
import { chordStats } from '@/features/stats/stats';
import { STATUSES, STATUS_LABEL } from '@/features/status/status';
import { ChordDiagram } from './ChordDiagram';
import styles from './ChordDetail.module.css';
import { defaultVoicing } from './chordUtils';
import { downloadPng, downloadSvg } from './exportDiagram';
import { AddToGroupDialog } from '@/features/groups/AddToGroupDialog';

const icon = { size: 16, strokeWidth: 1.75 };

export function ChordDetailPage() {
  const { chordId: raw = '' } = useParams();
  const chordId = decodeURIComponent(raw);
  const chord = useStore((s) => selectChordById(s, chordId));
  const inMine = useStore((s) => selectIsInMyChords(s, chordId));
  const actions = useActions();
  const navigate = useNavigate();

  if (!chord) {
    return (
      <>
        <PageHeader title="Unknown chord" back="/chords" />
        <EmptyState
          message="This chord no longer exists."
          action={
            inMine ? (
              <Button
                onClick={() => {
                  actions.removeFromMyChords(chordId);
                  navigate('/chords');
                }}
              >
                Remove from My Chords
              </Button>
            ) : (
              <Button onClick={() => navigate('/chords')}>Back to My Chords</Button>
            )
          }
        />
      </>
    );
  }
  return <Detail key={chord.id} chord={chord} inMine={inMine} />;
}

function Detail({ chord, inMine }: { chord: Chord; inMine: boolean }) {
  const actions = useActions();
  const navigate = useNavigate();
  const toast = useToast();
  const doc = useStore((s) => s.doc);
  const library = useStore((s) => s.library);
  const entry = doc.myChords.find((e) => e.chordId === chord.id);
  const groups = useMemo(() => selectGroupsForChord({ doc }, chord.id), [doc, chord.id]);
  const substitutes = useMemo(
    () =>
      selectSubstitutes({ doc }, chord.id)
        .map((id) => selectChordById({ doc, library }, id))
        .filter((c): c is Chord => !!c),
    [doc, library, chord.id],
  );
  const [setDialog, setSetDialog] = useState(false);
  const [groupDialog, setGroupDialog] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const pinned = defaultVoicing(chord, entry?.voicingId);
  const [shownId, setShownId] = useState(pinned.id);
  const v = chord.voicings.find((x) => x.id === shownId) ?? pinned;
  const multi = chord.voicings.length > 1;
  const stats = useMemo(() => chordStats(doc.practiceLog, chord.id), [doc.practiceLog, chord.id]);
  const longName = chordLongName(chord.root, chord.type);

  return (
    <>
      <PageHeader title={chord.title} back="/chords" />
      <div className={styles.layout}>
        <div className={styles.diagram}>
          <ChordDiagram
            voicing={v}
            root={chord.root}
            tuning={chord.tuning}
            label={longName}
            size="lg"
            playable
          />
          {multi ? (
            <div className={styles.voicings}>
              <SegmentedControl
                label="Voicing"
                value={v.id}
                onChange={setShownId}
                options={chord.voicings.map((x, i) => ({
                  value: x.id,
                  label: x.id === chord.defaultVoicingId ? `${i + 1} (default)` : String(i + 1),
                }))}
              />
              {entry ? (
                v.id === pinned.id ? (
                  <span className="muted">Used in My Chords</span>
                ) : (
                  <Button
                    size="sm"
                    onClick={() =>
                      actions.setMyChordVoicing(
                        chord.id,
                        v.id === chord.defaultVoicingId ? undefined : v.id,
                      )
                    }
                  >
                    Use in My Chords
                  </Button>
                )
              ) : null}
            </div>
          ) : null}
        </div>
        <div className={styles.info}>
          <dl className={styles.facts}>
            <dt>Chord</dt>
            <dd>{chord.type === 'other' ? `${longName} (other)` : longName}</dd>
            <dt>Strings 6 → 1</dt>
            <dd className={styles.mono}>{voicingToText(v)}</dd>
            <dt>Source</dt>
            <dd>{chord.source === 'library' ? 'Library' : 'My creation'}</dd>
            {inMine || stats.timesPracticed ? (
              <>
                <dt>Practiced</dt>
                <dd data-testid="chord-stats">
                  {stats.timesPracticed === 0
                    ? 'Not yet'
                    : `${stats.timesPracticed} ${stats.timesPracticed === 1 ? 'session' : 'sessions'} · last ${formatRelative(stats.lastPracticed!)} · up to ${stats.highestBpm} BPM`}
                </dd>
              </>
            ) : null}
            {groups.length ? (
              <>
                <dt>Can be replaced by</dt>
                <dd>
                  {substitutes.length ? (
                    <span className={styles.links}>
                      {substitutes.map((c, i) => (
                        <Fragment key={c.id}>
                          <Link to={`/chords/${encodeURIComponent(c.id)}`}>{c.title}</Link>
                          {i < substitutes.length - 1 ? <span aria-hidden="true">·</span> : null}
                        </Fragment>
                      ))}
                    </span>
                  ) : (
                    <span className="muted">No other chords in its groups yet.</span>
                  )}
                </dd>
                <dt>Groups</dt>
                <dd>{groups.map((g) => g.name).join(', ')}</dd>
              </>
            ) : null}
            {chord.notes ? (
              <>
                <dt>Notes</dt>
                <dd>{chord.notes}</dd>
              </>
            ) : null}
            {chord.difficulty ? (
              <>
                <dt>Difficulty</dt>
                <dd>{chord.difficulty} of 5</dd>
              </>
            ) : null}
            {chord.tags?.length ? (
              <>
                <dt>Tags</dt>
                <dd>{chord.tags.join(', ')}</dd>
              </>
            ) : null}
            {chord.origin ? (
              <>
                <dt>From</dt>
                <dd>{chord.origin}</dd>
              </>
            ) : null}
          </dl>

          {entry ? (
            <div className={styles.learning}>
              <SegmentedControl
                label="Learning status"
                value={entry.status}
                onChange={(status) => actions.setMyChordStatus(chord.id, status)}
                options={STATUSES.map((value) => ({ value, label: STATUS_LABEL[value] }))}
              />
              <TextInput
                label="Learned on"
                type="date"
                value={dateInputValue(entry.learnedAt)}
                max={dateInputValue(new Date().toISOString())}
                onChange={(e) => {
                  const iso = fromDateInput(e.target.value);
                  if (iso) actions.setLearnedAt(chord.id, iso);
                }}
              />
            </div>
          ) : null}

          <div className={styles.actions}>
            {inMine ? (
              <Button
                icon={<Trash2 {...icon} />}
                onClick={() => {
                  actions.removeFromMyChords(chord.id);
                  toast({
                    message: `${chord.title} removed from My Chords.`,
                    action: { label: 'Undo', onClick: actions.undo },
                  });
                }}
              >
                Remove from My Chords
              </Button>
            ) : (
              <Button
                variant="primary"
                icon={<Plus {...icon} />}
                onClick={() => actions.addToMyChords([chord.id])}
              >
                Add to My Chords
              </Button>
            )}
            {chord.source === 'own' ? (
              <Button
                icon={<Pencil {...icon} />}
                onClick={() => navigate(`/editor/${encodeURIComponent(chord.id)}`)}
              >
                Edit
              </Button>
            ) : (
              <Button
                icon={<Copy {...icon} />}
                onClick={() => navigate(`/editor/new?from=${encodeURIComponent(chord.id)}`)}
              >
                Duplicate and edit
              </Button>
            )}
            <Button icon={<Users {...icon} />} onClick={() => setGroupDialog(true)}>
              Add to group…
            </Button>
            <Button icon={<ListPlus {...icon} />} onClick={() => setSetDialog(true)}>
              Add to practice set…
            </Button>
          </div>
          <div className={styles.exportRow}>
            <span className="muted">Save diagram:</span>
            <Button
              size="sm"
              variant="ghost"
              icon={<Download {...icon} />}
              onClick={() => {
                const svg = exportRef.current?.querySelector('svg');
                if (svg) downloadSvg(svg, chord.title);
              }}
            >
              SVG
            </Button>
            <Button
              size="sm"
              variant="ghost"
              icon={<Download {...icon} />}
              onClick={() => {
                const svg = exportRef.current?.querySelector('svg');
                if (svg) void downloadPng(svg, chord.title);
              }}
            >
              PNG
            </Button>
          </div>
          {/* Light-themed copy with the title, used for the export (FR-DIA-10). */}
          <div
            ref={exportRef}
            data-theme="light"
            className={styles.exportSource}
            aria-hidden="true"
          >
            <ChordDiagram
              decorative
              voicing={v}
              root={chord.root}
              tuning={chord.tuning}
              title={chord.title}
              size="lg"
            />
          </div>
        </div>
      </div>
      <AddToSetDialog chord={chord} open={setDialog} onClose={() => setSetDialog(false)} />
      <AddToGroupDialog chord={chord} open={groupDialog} onClose={() => setGroupDialog(false)} />
    </>
  );
}

function AddToSetDialog({
  chord,
  open,
  onClose,
}: {
  chord: Chord;
  open: boolean;
  onClose: () => void;
}) {
  const sets = useStore((s) => s.doc.practiceSets);
  const actions = useActions();
  const toast = useToast();
  const navigate = useNavigate();
  const chordSets = sets.filter((s) => s.kind === 'chords');

  const addTo = (setId: string) => {
    const set = useStore.getState().doc.practiceSets.find((s) => s.id === setId);
    if (set?.kind !== 'chords') return;
    actions.updateSet(setId, { items: [...set.items, { id: newId(), chordId: chord.id }] });
    toast({ message: `${chord.title} added to ${set.title}.` });
    onClose();
  };

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add to practice set"
      footer={
        <>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            onClick={() => {
              const id = actions.createSet({
                kind: 'chords',
                title: 'New set',
                items: [{ id: newId(), chordId: chord.id }],
              });
              onClose();
              navigate(`/practice/sets/${id}`);
            }}
          >
            New set
          </Button>
        </>
      }
    >
      {chordSets.length === 0 ? (
        <p className="muted">No chord sets yet.</p>
      ) : (
        <ul className={styles.setList}>
          {chordSets.map((s) => (
            <li key={s.id}>
              <button type="button" className={styles.setButton} onClick={() => addTo(s.id)}>
                <span>{s.title}</span>
                <span className={styles.setMeta}>{s.items.length} items</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Dialog>
  );
}

/** ISO timestamp → "YYYY-MM-DD" in local time for <input type="date">. */
function dateInputValue(iso: string): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const d = new Date(t);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** "YYYY-MM-DD" → ISO at local noon (stays on that day in every time zone view). */
function fromDateInput(value: string): string | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) return null;
  return new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]), 12).toISOString();
}

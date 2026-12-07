import {
  Copy,
  History,
  Music2,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Settings2,
  Trash2,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router';
import type { PracticeSet } from '@/model/types';
import { itemsFromKnownNotes } from '@/practice/items';
import { weakChords } from '@/practice/weak';
import { useActions, useStore } from '@/store';
import { Button, Dialog, IconButton, PageHeader, Select, useToast } from '@/ui';
import { NOTE_TYPE_LABEL, NOTE_TYPE_OPTIONS, ORDER_LABEL, sessionUrl } from './orderLabels';
import styles from './Practice.module.css';
import { PracticeSettingsPanel } from './PracticeSettingsPanel';
import { lastPracticeSource } from './lastPractice';
import { TuningDialog } from './TuningDialog';
import { TodaySummary } from '@/features/stats/TodaySummary';
import { resolveSource } from '@/practice/source';
import { selectChordMap } from '@/store/selectors';
import { StatusFilter } from '@/features/status/StatusFilter';

const icon = { size: 18, strokeWidth: 1.75 };
const playIcon = { size: 16, strokeWidth: 1.75, fill: 'currentColor' };
const plural = (n: number, w: string) => `${n} ${w}${n === 1 ? '' : 's'}`;

export function PracticePage() {
  const doc = useStore((s) => s.doc);
  const actions = useActions();
  const navigate = useNavigate();
  const toast = useToast();
  const remove = (item: PracticeSet) => {
    actions.deleteSet(item.id);
    toast({
      message: `${item.title || 'Set'} deleted.`,
      action: { label: 'Undo', onClick: actions.undo },
    });
  };
  const [builtIn, setBuiltIn] = useState<'chords' | 'notes' | null>(null);
  const [tuning, setTuning] = useState(false);
  const library = useStore((s) => s.library);
  // FR-PR-09: last finished session on this device, if it still has something to practice.
  const again = useMemo(() => {
    const source = lastPracticeSource();
    if (!source) return null;
    const r = resolveSource(source, doc, selectChordMap({ doc, library }));
    return r && r.items.length ? { source, title: r.title } : null;
  }, [doc, library]);

  const chordSets = doc.practiceSets.filter((s) => s.kind === 'chords');
  const noteSets = doc.practiceSets.filter((s) => s.kind === 'notes');
  const noteType = doc.settings.allNotesPractice.noteType;
  const noteCount = useMemo(() => itemsFromKnownNotes(doc, noteType).length, [doc, noteType]);

  const newSet = (kind: 'chords' | 'notes') => {
    const id = actions.createSet(kind === 'chords' ? { kind: 'chords' } : { kind: 'notes' });
    navigate(`/practice/sets/${id}`);
  };

  const setRow = (s: PracticeSet) => (
    <li key={s.id} className={styles.row}>
      <IconButton
        aria-label={`Start ${s.title}`}
        variant="play"
        icon={<Play {...playIcon} />}
        disabled={s.items.length === 0}
        onClick={() => navigate(sessionUrl(`set:${s.id}`))}
      />
      <div className={styles.rowText}>
        <span className={styles.rowTitle}>{s.title}</span>
        <span className={styles.rowMeta}>
          {plural(s.items.length, s.kind === 'chords' ? 'chord' : 'position')} ·{' '}
          {ORDER_LABEL[s.orderMode]}
          {s.kind === 'notes' ? ` · ${NOTE_TYPE_LABEL[s.noteType]}` : ''}
        </span>
      </div>
      <IconButton
        aria-label={`Edit ${s.title}`}
        icon={<Pencil {...icon} />}
        onClick={() => navigate(`/practice/sets/${s.id}`)}
      />
      <IconButton
        aria-label={`Duplicate ${s.title}`}
        icon={<Copy {...icon} />}
        onClick={() => {
          actions.duplicateSet(s.id);
          toast({ message: 'Set duplicated.' });
        }}
      />
      <IconButton
        aria-label={`Delete ${s.title}`}
        icon={<Trash2 {...icon} />}
        onClick={() => remove(s)}
      />
    </li>
  );

  const builtInRow = (kind: 'chords' | 'notes', title: string, meta: string, count: number) => (
    <li className={styles.row}>
      <IconButton
        aria-label={`Start ${title}`}
        variant="play"
        icon={<Play {...playIcon} />}
        disabled={count === 0}
        onClick={() => navigate(sessionUrl(kind === 'chords' ? 'all-chords' : 'all-notes'))}
      />
      <div className={styles.rowText}>
        <span className={styles.rowTitle}>{title}</span>
        <span className={styles.rowMeta}>{meta}</span>
      </div>
      <IconButton
        aria-label={`Settings for ${title}`}
        icon={<Settings2 {...icon} />}
        onClick={() => setBuiltIn(kind)}
      />
    </li>
  );

  return (
    <>
      <PageHeader
        title="Practice"
        actions={
          <>
            <Button icon={<Music2 size={16} strokeWidth={1.75} />} onClick={() => setTuning(true)}>
              Tuning
            </Button>
            {again ? (
              <Button
                variant="primary"
                icon={<RotateCcw size={16} strokeWidth={1.75} />}
                onClick={() => navigate(sessionUrl(again.source))}
              >
                Practice again: {again.title}
              </Button>
            ) : null}
          </>
        }
      />
      <TuningDialog open={tuning} onClose={() => setTuning(false)} />
      <TodaySummary />
      <section className={styles.section} aria-labelledby="practice-chords">
        <div className={styles.sectionHead}>
          <h2 id="practice-chords">Chords</h2>
          <Button icon={<Plus size={16} strokeWidth={1.75} />} onClick={() => newSet('chords')}>
            New set
          </Button>
        </div>
        <ul className={styles.list}>
          {builtInRow(
            'chords',
            'All chords random',
            doc.myChords.length
              ? plural(doc.myChords.length, 'chord') + ' from My Chords'
              : 'Add chords to My Chords first',
            doc.myChords.length,
          )}
          <WeakChordsRow />
          {chordSets.map(setRow)}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="practice-notes">
        <div className={styles.sectionHead}>
          <h2 id="practice-notes">Notes</h2>
          <Button icon={<Plus size={16} strokeWidth={1.75} />} onClick={() => newSet('notes')}>
            New set
          </Button>
        </div>
        <ul className={styles.list}>
          {builtInRow(
            'notes',
            'All notes random',
            noteCount
              ? `${plural(noteCount, 'item')} from your known notes · ${NOTE_TYPE_LABEL[noteType]}`
              : 'Mark known notes on the Notes page first',
            noteCount,
          )}
          {noteSets.map(setRow)}
        </ul>
      </section>

      <section className={styles.section} aria-labelledby="practice-more">
        <div className={styles.sectionHead}>
          <h2 id="practice-more">Exercises and history</h2>
        </div>
        <ul className={styles.list}>
          <li className={styles.row}>
            <IconButton
              aria-label="Open One-minute changes"
              variant="play"
              icon={<Play {...playIcon} />}
              onClick={() => navigate('/practice/one-minute')}
            />
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>One-minute changes</span>
              <span className={styles.rowMeta}>
                {doc.oneMinuteResults.length
                  ? plural(doc.oneMinuteResults.length, 'result')
                  : 'Change between two chords for one minute'}
              </span>
            </div>
          </li>
          <li className={styles.row}>
            <IconButton
              aria-label="Open Practice log"
              variant="play"
              icon={<History size={16} strokeWidth={1.75} />}
              onClick={() => navigate('/practice/log')}
            />
            <div className={styles.rowText}>
              <span className={styles.rowTitle}>Practice log</span>
              <span className={styles.rowMeta}>
                {doc.practiceLog.length
                  ? plural(doc.practiceLog.length, 'session')
                  : 'No sessions yet'}
              </span>
            </div>
          </li>
        </ul>
      </section>

      <BuiltInSettingsDialog kind={builtIn} onClose={() => setBuiltIn(null)} />
    </>
  );
}

function BuiltInSettingsDialog({
  kind,
  onClose,
}: {
  kind: 'chords' | 'notes' | null;
  onClose: () => void;
}) {
  const settings = useStore((s) => s.doc.settings);
  const actions = useActions();
  const navigate = useNavigate();
  if (!kind) return null;
  const isChords = kind === 'chords';
  return (
    <Dialog
      open
      wide
      onClose={onClose}
      title={isChords ? 'All chords random' : 'All notes random'}
      footer={
        <>
          <Button onClick={onClose}>Close</Button>
          <Button
            variant="primary"
            onClick={() => navigate(sessionUrl(isChords ? 'all-chords' : 'all-notes'))}
          >
            Start
          </Button>
        </>
      }
    >
      {isChords ? (
        <div className={styles.panel}>
          <StatusFilter
            label="Only chords with status"
            value={settings.allChordsPractice.statusFilter}
            onChange={(statusFilter) =>
              actions.updateSettings({
                allChordsPractice: { ...settings.allChordsPractice, statusFilter },
              })
            }
          />
          <PracticeSettingsPanel
            kind="chords"
            settings={settings.allChordsPractice}
            onChange={(patch) =>
              actions.updateSettings({
                allChordsPractice: { ...settings.allChordsPractice, ...patch },
              })
            }
          />
        </div>
      ) : (
        <div className={styles.panel}>
          <Select
            label="Exercise"
            value={settings.allNotesPractice.noteType}
            options={NOTE_TYPE_OPTIONS}
            onChange={(noteType) =>
              actions.updateSettings({
                allNotesPractice: { ...settings.allNotesPractice, noteType },
              })
            }
          />
          <PracticeSettingsPanel
            kind="notes"
            settings={settings.allNotesPractice}
            onChange={(patch) =>
              actions.updateSettings({
                allNotesPractice: { ...settings.allNotesPractice, ...patch },
              })
            }
          />
        </div>
      )}
    </Dialog>
  );
}

/** FR-PR-08: practise the weakest chords (status, how often and how long ago, difficulty). */
function WeakChordsRow() {
  const doc = useStore((s) => s.doc);
  const library = useStore((s) => s.library);
  const navigate = useNavigate();
  const weak = useMemo(() => {
    const map = selectChordMap({ doc, library });
    return weakChords(doc, map).map((w) => map.get(w.chordId)!.title);
  }, [doc, library]);
  if (doc.myChords.length < 2) return null;
  return (
    <li className={styles.row}>
      <IconButton
        aria-label="Start Weak chords"
        variant="play"
        icon={<Play {...playIcon} />}
        onClick={() => navigate(sessionUrl('weak-chords'))}
      />
      <div className={styles.rowText}>
        <span className={styles.rowTitle}>Weak chords</span>
        <span className={styles.rowMeta} data-testid="weak-chords">
          {weak.join(' · ')} · settings of All chords random
        </span>
      </div>
    </li>
  );
}

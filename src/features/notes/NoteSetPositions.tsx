import { useState } from 'react';
import { newId } from '@/model/ids';
import type { NotePosition, NotePracticeSet } from '@/model/types';
import { useActions, useStore } from '@/store';
import { positionKey } from '@/theory/fretboard';
import { Button, Toggle } from '@/ui';
import { Fretboard } from './Fretboard';
import styles from './Notes.module.css';
import { QuickSelectDialog } from './QuickSelectDialog';

/** Picks the positions of a note set on the fretboard. */
export function NoteSetPositions({ set }: { set: NotePracticeSet }) {
  const actions = useActions();
  const known = useStore((s) => s.doc.knownNotes.positions);
  const [names, setNames] = useState(true);
  const [quick, setQuick] = useState(false);
  const positions = set.items.flatMap((i) => (i.position ? [i.position] : []));

  const setPositions = (ps: NotePosition[]) => {
    const unique = [...new Map(ps.map((p) => [positionKey(p), p])).values()];
    actions.updateSet(set.id, { items: unique.map((position) => ({ id: newId(), position })) });
  };
  const toggle = (p: NotePosition) => {
    const k = positionKey(p);
    setPositions(
      positions.some((x) => positionKey(x) === k)
        ? positions.filter((x) => positionKey(x) !== k)
        : [...positions, p],
    );
  };

  return (
    <div className={styles.stack}>
      <div className={styles.toolbar}>
        <Button size="sm" onClick={() => setQuick(true)}>
          Quick select…
        </Button>
        <Button
          size="sm"
          disabled={known.length === 0}
          onClick={() => setPositions([...positions, ...known])}
        >
          Add known notes
        </Button>
        <Button
          size="sm"
          variant="ghost"
          disabled={positions.length === 0}
          onClick={() => setPositions([])}
        >
          Clear
        </Button>
        <Toggle label="Show note names" checked={names} onChange={setNames} />
        <span className={styles.count}>{positions.length} positions</span>
      </div>
      <Fretboard
        label="Positions in this set"
        marked={positions}
        showNoteNames={names}
        onPositionClick={toggle}
      />
      <QuickSelectDialog
        open={quick}
        onClose={() => setQuick(false)}
        onApply={(ps, mode) => {
          setPositions(mode === 'replace' ? ps : [...positions, ...ps]);
          setQuick(false);
        }}
      />
    </div>
  );
}

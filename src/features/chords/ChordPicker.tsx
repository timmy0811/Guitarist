import { CheckCircle2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DEFAULT_FILTER, filterChords, type ChordFilter } from '@/features/library/filterChords';
import { LibraryFilters } from '@/features/library/LibraryFilters';
import type { Chord } from '@/model/types';
import { useStore } from '@/store';
import { chordLongName } from '@/theory/chordName';
import { Button, Dialog, EmptyState, Toggle } from '@/ui';
import { ChordDiagram } from './ChordDiagram';
import styles from './ChordPicker.module.css';
import { defaultVoicing } from './chordUtils';

export interface ChordPickerProps {
  open: boolean;
  title: string;
  onClose: () => void;
  /** Ids in the order they were selected. */
  onConfirm: (chordIds: string[]) => void;
  confirmLabel?: (count: number) => string;
  /** Chords that can't be picked (e.g. already in My Chords). */
  excludeIds?: ReadonlySet<string>;
  initialSelected?: string[];
  /** Shows the "Only my chords" toggle with this default (D8). */
  onlyMyChordsDefault?: boolean;
}

const plural = (n: number) => `${n} chord${n === 1 ? '' : 's'}`;

export function ChordPicker(props: ChordPickerProps) {
  // Remount on open so selection and filters start fresh.
  return props.open ? <PickerDialog {...props} /> : null;
}

function PickerDialog({
  title,
  onClose,
  onConfirm,
  confirmLabel = (n) => `Add ${plural(n)}`,
  excludeIds,
  initialSelected = [],
  onlyMyChordsDefault,
}: ChordPickerProps) {
  const library = useStore((s) => s.library);
  const own = useStore((s) => s.doc.ownChords);
  const myChords = useStore((s) => s.doc.myChords);
  const [filter, setFilter] = useState<ChordFilter>(DEFAULT_FILTER);
  const [onlyMine, setOnlyMine] = useState(onlyMyChordsDefault ?? false);
  const [selected, setSelected] = useState<string[]>(initialSelected);

  const mine = useMemo(() => new Set(myChords.map((e) => e.chordId)), [myChords]);
  const visible = (c: Chord) => !excludeIds?.has(c.id) && (!onlyMine || mine.has(c.id));
  const libResults = filterChords(library.filter(visible), filter);
  const ownResults = filterChords(own.filter(visible), { ...filter, beginnerFirst: false });

  const toggle = (id: string) =>
    setSelected((s) => (s.includes(id) ? s.filter((x) => x !== id) : [...s, id]));

  const renderList = (chords: Chord[]) => (
    <div className={styles.results}>
      {chords.map((c) => {
        const on = selected.includes(c.id);
        return (
          <button
            key={c.id}
            type="button"
            className={styles.option}
            aria-pressed={on}
            aria-label={c.title}
            onClick={() => toggle(c.id)}
          >
            {on ? (
              <CheckCircle2
                className={styles.check}
                size={16}
                strokeWidth={1.75}
                aria-hidden="true"
              />
            ) : null}
            <ChordDiagram
              decorative
              voicing={defaultVoicing(c)}
              root={c.root}
              tuning={c.tuning}
              label={chordLongName(c.root, c.type)}
              size="xs"
            />
            <span className={styles.title}>{c.title}</span>
          </button>
        );
      })}
    </div>
  );

  return (
    <Dialog
      open
      wide
      onClose={onClose}
      title={title}
      footer={
        <>
          <span className={styles.count}>
            {selected.length ? `${plural(selected.length)} selected` : ''}
          </span>
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="primary"
            disabled={selected.length === 0}
            onClick={() => onConfirm(selected)}
          >
            {confirmLabel(selected.length)}
          </Button>
        </>
      }
    >
      <LibraryFilters
        filter={filter}
        onChange={setFilter}
        extra={
          onlyMyChordsDefault !== undefined ? (
            <Toggle label="Only my chords" checked={onlyMine} onChange={setOnlyMine} />
          ) : undefined
        }
      />
      {libResults.length === 0 && ownResults.length === 0 ? (
        <EmptyState message="No chords match the filters." />
      ) : (
        <>
          {ownResults.length ? (
            <section className={styles.section} aria-label="My creations">
              <h3>My creations</h3>
              {renderList(ownResults)}
            </section>
          ) : null}
          {libResults.length ? (
            <section className={styles.section} aria-label="Library">
              <h3>Library</h3>
              {renderList(libResults)}
            </section>
          ) : null}
        </>
      )}
    </Dialog>
  );
}

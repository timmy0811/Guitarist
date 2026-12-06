import type { ChordTypeId, PitchClass } from '@/model/types';
import { CHORD_TYPES } from '@/theory/chordTypes';
import { formatPitchClass, ROW_ORDER_FROM_E } from '@/theory/notes';
import { Chip, Select, TextInput, Toggle } from '@/ui';
import type { ChordFilter } from './filterChords';
import styles from './LibraryFilters.module.css';

const TYPE_OPTIONS: Array<{ value: ChordTypeId | 'all'; label: string }> = [
  { value: 'all', label: 'All types' },
  ...CHORD_TYPES.map((t) => ({ value: t.id, label: t.label })),
];

export function LibraryFilters({
  filter,
  onChange,
  extra,
}: {
  filter: ChordFilter;
  onChange: (f: ChordFilter) => void;
  extra?: React.ReactNode;
}) {
  const set = (patch: Partial<ChordFilter>) => onChange({ ...filter, ...patch });
  return (
    <div className={styles.filters}>
      <div className={styles.row}>
        <TextInput
          className={styles.search}
          label="Search"
          type="search"
          placeholder="e.g. Am, sus, F#"
          value={filter.query}
          onChange={(e) => set({ query: e.target.value })}
        />
        <Select
          label="Type"
          value={String(filter.type) as ChordTypeId | 'all'}
          onChange={(v) => set({ type: v })}
          options={TYPE_OPTIONS}
        />
        <Toggle
          label="Beginner chords first"
          checked={filter.beginnerFirst}
          onChange={(beginnerFirst) => set({ beginnerFirst })}
        />
        {extra}
      </div>
      <div className={styles.roots} role="group" aria-label="Root note">
        <Chip
          selected={filter.root === 'all'}
          onClick={() => set({ root: 'all' })}
          className={styles.rootChip}
        >
          All
        </Chip>
        {ROW_ORDER_FROM_E.map((pc: PitchClass) => (
          <Chip
            key={pc}
            selected={filter.root === pc}
            onClick={() => set({ root: filter.root === pc ? 'all' : pc })}
            className={styles.rootChip}
          >
            {formatPitchClass(pc)}
          </Chip>
        ))}
      </div>
    </div>
  );
}

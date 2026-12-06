import type { ChordTypeId } from '@/model/types';

export interface ChordTypeInfo {
  id: ChordTypeId;
  /** Long label, used in selects. */
  label: string;
  /** Grid column header. */
  columnLabel: string;
  /** Suffix appended to the root name: '' for major, 'm' for minor … */
  suffix: string;
  /** Semitone intervals from the root. Empty for 'other'. */
  intervals: number[];
}

/** Ordered for the My Chords grid columns. */
export const CHORD_TYPES: ChordTypeInfo[] = [
  { id: 'maj', label: 'Major', columnLabel: 'Major', suffix: '', intervals: [0, 4, 7] },
  { id: 'min', label: 'Minor', columnLabel: 'm', suffix: 'm', intervals: [0, 3, 7] },
  { id: '7', label: 'Dominant 7', columnLabel: '7', suffix: '7', intervals: [0, 4, 7, 10] },
  { id: 'maj7', label: 'Major 7', columnLabel: 'maj7', suffix: 'maj7', intervals: [0, 4, 7, 11] },
  { id: 'm7', label: 'Minor 7', columnLabel: 'm7', suffix: 'm7', intervals: [0, 3, 7, 10] },
  { id: 'sus2', label: 'Sus2', columnLabel: 'sus2', suffix: 'sus2', intervals: [0, 2, 7] },
  { id: 'sus4', label: 'Sus4', columnLabel: 'sus4', suffix: 'sus4', intervals: [0, 5, 7] },
  { id: '7sus4', label: '7sus4', columnLabel: '7sus4', suffix: '7sus4', intervals: [0, 5, 7, 10] },
  { id: 'add9', label: 'Add9', columnLabel: 'add9', suffix: 'add9', intervals: [0, 2, 4, 7] },
  { id: '6', label: 'Major 6', columnLabel: '6', suffix: '6', intervals: [0, 4, 7, 9] },
  { id: 'm6', label: 'Minor 6', columnLabel: 'm6', suffix: 'm6', intervals: [0, 3, 7, 9] },
  { id: '9', label: 'Dominant 9', columnLabel: '9', suffix: '9', intervals: [0, 2, 4, 7, 10] },
  { id: 'dim', label: 'Diminished', columnLabel: 'dim', suffix: 'dim', intervals: [0, 3, 6] },
  { id: 'aug', label: 'Augmented', columnLabel: 'aug', suffix: 'aug', intervals: [0, 4, 8] },
  { id: '5', label: 'Power chord (5)', columnLabel: '5', suffix: '5', intervals: [0, 7] },
  { id: 'other', label: 'Other', columnLabel: 'Other', suffix: '', intervals: [] },
];

export const CHORD_TYPE_IDS: ChordTypeId[] = CHORD_TYPES.map((t) => t.id);

const BY_ID = new Map(CHORD_TYPES.map((t) => [t.id, t]));

export function chordTypeInfo(id: ChordTypeId): ChordTypeInfo {
  const info = BY_ID.get(id);
  if (!info) throw new Error(`Unknown chord type ${id}`);
  return info;
}

export function chordTypeIndex(id: ChordTypeId): number {
  return CHORD_TYPE_IDS.indexOf(id);
}

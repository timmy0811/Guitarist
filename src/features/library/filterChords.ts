import type { AppDocument, Chord, ChordTypeId, PitchClass } from '@/model/types';
import { chordTypeIndex } from '@/theory/chordTypes';
import { normalizeForSearch, ROW_ORDER_FROM_E } from '@/theory/notes';

export interface ChordFilter {
  root: PitchClass | 'all';
  type: ChordTypeId | 'all';
  beginnerFirst: boolean;
  query: string;
}

export const DEFAULT_FILTER: ChordFilter = {
  root: 'all',
  type: 'all',
  beginnerFirst: true,
  query: '',
};

/** Search matches the title (case-insensitive, # and ♯ treated alike). */
export function matchesQuery(chord: Chord, query: string): boolean {
  const q = normalizeForSearch(query.trim());
  return q === '' || normalizeForSearch(chord.title).includes(q);
}

function rootRank(pc: number): number {
  return ROW_ORDER_FROM_E.indexOf(pc as PitchClass);
}

export function compareByRootAndType(a: Chord, b: Chord): number {
  return (
    rootRank(a.root) - rootRank(b.root) ||
    chordTypeIndex(a.type) - chordTypeIndex(b.type) ||
    a.title.localeCompare(b.title)
  );
}

/** Filters and sorts chords for the Library page and the chord picker. */
export function filterChords(chords: Chord[], f: ChordFilter): Chord[] {
  const out = chords.filter(
    (c) =>
      (f.root === 'all' || c.root === f.root) &&
      (f.type === 'all' || c.type === f.type) &&
      matchesQuery(c, f.query),
  );
  return out.sort((a, b) => {
    if (f.beginnerFirst) {
      const ab = a.beginner ? (a.beginnerOrder ?? 999) : Infinity;
      const bb = b.beginner ? (b.beginnerOrder ?? 999) : Infinity;
      if (ab !== bb) return ab - bb;
    }
    return compareByRootAndType(a, b);
  });
}

export interface ChordUsage {
  inMyChords: boolean;
  groups: string[];
  sets: string[];
  songs: string[];
}

/** Where a chord is referenced – listed in the delete confirmation. */
export function chordUsage(doc: AppDocument, chordId: string): ChordUsage {
  return {
    inMyChords: doc.myChords.some((e) => e.chordId === chordId),
    groups: doc.groups.filter((g) => g.chordIds.includes(chordId)).map((g) => g.name),
    sets: doc.practiceSets
      .filter((s) => s.kind === 'chords' && s.items.some((i) => i.chordId === chordId))
      .map((s) => s.title),
    songs: doc.songs.filter((s) => s.chordIds.includes(chordId)).map((s) => s.title),
  };
}

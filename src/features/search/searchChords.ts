import type { Chord } from '@/model/types';
import { normalizeForSearch } from '@/theory/notes';
import { compareByRootAndType, matchesQuery } from '@/features/library/filterChords';

export interface SearchResults {
  mine: Chord[];
  others: Chord[];
}

/** Global chord search (FR-GEN-07): My Chords first, then library and own chords. */
export function searchChords(
  all: readonly Chord[],
  myIds: ReadonlySet<string>,
  query: string,
  limit = 40,
): SearchResults {
  if (!query.trim()) return { mine: [], others: [] };
  const q = normalizeForSearch(query.trim());
  // Titles that start with the query come first ("a" → A, Am … before Fmaj7).
  const starts = (c: Chord) => (normalizeForSearch(c.title).startsWith(q) ? 0 : 1);
  const hits = all
    .filter((c) => matchesQuery(c, query))
    .sort((a, b) => starts(a) - starts(b) || compareByRootAndType(a, b));
  const mine = hits.filter((c) => myIds.has(c.id));
  const others = hits.filter((c) => !myIds.has(c.id)).slice(0, Math.max(0, limit - mine.length));
  return { mine, others };
}

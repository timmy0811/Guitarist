import type { AppDocument, Chord, LearningStatus } from '@/model/types';

/** How many chords "Weak chords" practises (FR-PR-08). */
export const WEAK_CHORD_COUNT = 6;

const STATUS_WEIGHT: Record<LearningStatus, number> = {
  learning: 3,
  comfortable: 1.5,
  mastered: 0,
};

export interface WeakChord {
  chordId: string;
  score: number;
  timesPracticed: number;
}

/**
 * FR-PR-08: the weakest chords in My Chords – lowest status first, then rarely or long-ago
 * practised, then the ones marked difficult. Pure; `now` is passed for testing.
 */
export function weakChords(
  doc: AppDocument,
  chordMap: Map<string, Chord>,
  now: number = Date.now(),
  count = WEAK_CHORD_COUNT,
): WeakChord[] {
  const practiced = new Map<string, { times: number; last: number }>();
  for (const e of doc.practiceLog) {
    const at = Date.parse(e.startedAt);
    for (const id of e.chordIds ?? []) {
      const p = practiced.get(id) ?? { times: 0, last: 0 };
      practiced.set(id, { times: p.times + 1, last: Math.max(p.last, at) });
    }
  }
  const DAY = 86_400_000;
  return doc.myChords
    .filter((e) => chordMap.has(e.chordId))
    .map((e) => {
      const chord = chordMap.get(e.chordId)!;
      const p = practiced.get(e.chordId);
      const times = p?.times ?? 0;
      const daysAgo = p ? Math.min(30, (now - p.last) / DAY) : 30;
      const difficulty = chord.difficulty ?? 0;
      const score =
        STATUS_WEIGHT[e.status] +
        2 / (1 + times) +
        daysAgo / 30 +
        (difficulty >= 4 ? 1.5 : difficulty === 3 ? 0.5 : 0);
      return { chordId: e.chordId, score, timesPracticed: times, title: chord.title };
    })
    .sort((a, b) => b.score - a.score || a.title.localeCompare(b.title))
    .slice(0, count)
    .map(({ title: _title, ...w }) => w);
}

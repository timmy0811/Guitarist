import type { OneMinuteResult, PracticeLogEntry } from '@/model/types';

export interface ChordStats {
  timesPracticed: number;
  lastPracticed: string | null;
  highestBpm: number | null;
}

/** Per-chord numbers from the practice log (FR-ST-02). */
export function chordStats(log: readonly PracticeLogEntry[], chordId: string): ChordStats {
  let timesPracticed = 0;
  let lastPracticed: string | null = null;
  let highestBpm: number | null = null;
  for (const e of log) {
    if (!e.chordIds?.includes(chordId)) continue;
    timesPracticed++;
    if (!lastPracticed || e.startedAt > lastPracticed) lastPracticed = e.startedAt;
    if (highestBpm === null || e.bpm > highestBpm) highestBpm = e.bpm;
  }
  return { timesPracticed, lastPracticed, highestBpm };
}

/** Order-independent key for a chord pair. */
export function pairKey(a: string, b: string): string {
  return a < b ? `${a}|${b}` : `${b}|${a}`;
}

export interface PairHistory {
  key: string;
  chordA: string;
  chordB: string;
  results: OneMinuteResult[]; // oldest first
  best: number;
}

/** One-minute-change results grouped per pair, most recently practiced pair first (FR-ST-03). */
export function pairHistories(results: readonly OneMinuteResult[]): PairHistory[] {
  const map = new Map<string, PairHistory>();
  for (const r of [...results].sort((x, y) => x.date.localeCompare(y.date))) {
    const key = pairKey(r.chordA, r.chordB);
    const h = map.get(key) ?? { key, chordA: r.chordA, chordB: r.chordB, results: [], best: 0 };
    h.results.push(r);
    h.best = Math.max(h.best, r.count);
    map.set(key, h);
  }
  return [...map.values()].sort((a, b) =>
    b.results[b.results.length - 1]!.date.localeCompare(a.results[a.results.length - 1]!.date),
  );
}

/** Polyline points for a small line chart; x evenly spaced, y scaled from 0 to the max. */
export function chartPoints(
  values: readonly number[],
  width: number,
  height: number,
  pad = 4,
): Array<[number, number]> {
  if (values.length === 0) return [];
  const max = Math.max(1, ...values);
  const w = width - 2 * pad;
  const h = height - 2 * pad;
  return values.map((v, i) => [
    pad + (values.length === 1 ? w / 2 : (i / (values.length - 1)) * w),
    pad + h - (v / max) * h,
  ]);
}

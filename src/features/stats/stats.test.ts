import { describe, expect, it } from 'vitest';
import type { OneMinuteResult, PracticeLogEntry } from '@/model/types';
import { chartPoints, chordStats, pairHistories, pairKey } from './stats';

const log = (startedAt: string, bpm: number, chordIds?: string[]): PracticeLogEntry => ({
  id: startedAt,
  startedAt,
  durationSec: 60,
  setId: 'all-chords',
  bpm,
  changes: 3,
  chordIds,
});

describe('chordStats', () => {
  it('counts sessions that showed the chord', () => {
    const entries = [
      log('2026-12-01T10:00:00Z', 60, ['c', 'g']),
      log('2026-12-03T10:00:00Z', 80, ['c']),
      log('2026-12-02T10:00:00Z', 100, ['g']),
      log('2026-12-04T10:00:00Z', 120),
    ];
    expect(chordStats(entries, 'c')).toEqual({
      timesPracticed: 2,
      lastPracticed: '2026-12-03T10:00:00Z',
      highestBpm: 80,
    });
    expect(chordStats(entries, 'x')).toEqual({
      timesPracticed: 0,
      lastPracticed: null,
      highestBpm: null,
    });
  });
});

describe('one-minute changes', () => {
  const r = (chordA: string, chordB: string, date: string, count: number): OneMinuteResult => ({
    id: date,
    chordA,
    chordB,
    date,
    count,
  });

  it('groups results per pair regardless of order', () => {
    expect(pairKey('a', 'b')).toBe(pairKey('b', 'a'));
    const h = pairHistories([
      r('c', 'g', '2026-12-01', 20),
      r('d', 'a', '2026-12-02', 30),
      r('g', 'c', '2026-12-03', 25),
    ]);
    expect(h.map((x) => x.key)).toEqual(['c|g', 'a|d']);
    expect(h[0]!.results.map((x) => x.count)).toEqual([20, 25]);
    expect(h[0]!.best).toBe(25);
  });

  it('scales chart points', () => {
    expect(chartPoints([0, 10], 100, 50, 0)).toEqual([
      [0, 50],
      [100, 0],
    ]);
    expect(chartPoints([5], 100, 50, 0)).toEqual([[50, 0]]);
  });
});

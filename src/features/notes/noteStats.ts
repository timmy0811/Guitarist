import type { NoteStat, PitchClass } from '@/model/types';

export interface NoteStatRow extends NoteStat {
  pitchClass: PitchClass;
  rate: number;
}

/** Self-check rows, lowest success rate first (ties: more attempts first, then C → B). */
export function noteStatRows(stats: Record<string, NoteStat>): NoteStatRow[] {
  return Object.entries(stats)
    .map(([key, s]) => ({
      ...s,
      pitchClass: Number(key) as PitchClass,
      rate: s.got + s.missed ? s.got / (s.got + s.missed) : 0,
    }))
    .filter((r) => r.got + r.missed > 0)
    .sort(
      (a, b) =>
        a.rate - b.rate || b.got + b.missed - (a.got + a.missed) || a.pitchClass - b.pitchClass,
    );
}

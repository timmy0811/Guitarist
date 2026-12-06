import type { NotePosition, PitchClass, StringIndex } from '@/model/types';
import { toPitchClass } from './notes';
import { STANDARD_TUNING } from './tuning';

export const ALL_STRINGS: StringIndex[] = [0, 1, 2, 3, 4, 5];

export function pitchClassAt(
  string: StringIndex,
  fret: number,
  tuning: readonly number[] = STANDARD_TUNING,
): PitchClass {
  const open = tuning[string];
  if (open === undefined) throw new Error(`No string ${string}`);
  return toPitchClass(open + fret);
}

export function midiAt(
  string: StringIndex,
  fret: number,
  tuning: readonly number[] = STANDARD_TUNING,
) {
  const open = tuning[string];
  if (open === undefined) throw new Error(`No string ${string}`);
  return open + fret;
}

export function positionsOf(
  pc: PitchClass,
  opts: { strings?: StringIndex[]; minFret?: number; maxFret: number; tuning?: readonly number[] },
): NotePosition[] {
  const { strings = ALL_STRINGS, minFret = 0, maxFret, tuning = STANDARD_TUNING } = opts;
  const out: NotePosition[] = [];
  for (const s of strings) {
    for (let f = minFret; f <= maxFret; f++) {
      if (pitchClassAt(s, f, tuning) === pc) out.push({ string: s, fret: f });
    }
  }
  return out;
}

export function positionKey(p: NotePosition): string {
  return `${p.string}:${p.fret}`;
}

export function samePosition(a: NotePosition, b: NotePosition): boolean {
  return a.string === b.string && a.fret === b.fret;
}

/** Sorts by string (low → high), then fret. */
export function comparePositions(a: NotePosition, b: NotePosition): number {
  return a.string - b.string || a.fret - b.fret;
}

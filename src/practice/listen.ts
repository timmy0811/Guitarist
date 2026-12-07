import { midiAt } from '@/theory/fretboard';
import { toPitchClass } from '@/theory/notes';
import { STANDARD_TUNING } from '@/theory/tuning';
import type { NotePracticeItem } from './items';

/** Frames (≈ 50 ms each) a note must be held before it counts as heard. */
export const HEARD_FRAMES = 4;

/**
 * Microphone check for note practice (FR-NT-11). "Find the note" accepts the note in any octave;
 * the string-bound types need the exact pitch of the asked position(s) (the same pitch on another
 * string can't be told apart by sound, so that is accepted too).
 */
export function isHeardCorrect(
  item: NotePracticeItem,
  heardMidi: number,
  tuning: readonly number[] = STANDARD_TUNING,
): boolean {
  if (item.type === 'findNote') return toPitchClass(heardMidi) === item.pitchClass;
  return item.answerPositions.some((p) => midiAt(p.string, p.fret, tuning) === heardMidi);
}

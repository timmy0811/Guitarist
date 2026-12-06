import type { ChordTypeId, PitchClass } from '@/model/types';
import { chordName } from './chordName';
import { toPitchClass } from './notes';

/** Name of the chord that sounds when `root`/`type` is played as a shape with a capo. G + capo 2 → "A". */
export function soundingChordName(root: PitchClass, type: ChordTypeId, capo: number): string {
  return chordName(toPitchClass(root + capo), type);
}

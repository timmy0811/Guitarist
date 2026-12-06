import type { ChordTypeId, PitchClass } from '@/model/types';
import { chordTypeInfo } from './chordTypes';
import { formatPitchClass } from './notes';

/** "C", "F♯m7", "A7sus4". 'other' has no suffix. */
export function chordName(root: PitchClass | number, type: ChordTypeId): string {
  return formatPitchClass(root) + chordTypeInfo(type).suffix;
}

/** Long form for accessibility, e.g. "C major", "F♯ minor 7". */
export function chordLongName(root: PitchClass | number, type: ChordTypeId): string {
  const long: Record<ChordTypeId, string> = {
    maj: 'major',
    min: 'minor',
    '7': '7',
    maj7: 'major 7',
    m7: 'minor 7',
    sus2: 'sus2',
    sus4: 'sus4',
    '7sus4': '7sus4',
    add9: 'add9',
    '6': '6',
    m6: 'minor 6',
    '9': '9',
    dim: 'diminished',
    aug: 'augmented',
    '5': '5',
    other: '',
  };
  return `${formatPitchClass(root)} ${long[type]}`.trim();
}

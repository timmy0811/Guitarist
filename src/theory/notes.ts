import type { PitchClass } from '@/model/types';

export const NOTE_NAMES = [
  'C',
  'C♯',
  'D',
  'D♯',
  'E',
  'F',
  'F♯',
  'G',
  'G♯',
  'A',
  'A♯',
  'B',
] as const;

/** Rows of the My Chords grid start at E (D4). */
export const ROW_ORDER_FROM_E: PitchClass[] = [4, 5, 6, 7, 8, 9, 10, 11, 0, 1, 2, 3];

export const NATURAL_PITCH_CLASSES: PitchClass[] = [0, 2, 4, 5, 7, 9, 11];

export function toPitchClass(n: number): PitchClass {
  return (((n % 12) + 12) % 12) as PitchClass;
}

export function formatPitchClass(pc: number): string {
  return NOTE_NAMES[toPitchClass(pc)];
}

export function midiToPitchClass(midi: number): PitchClass {
  return toPitchClass(midi);
}

export function isNatural(pc: number): boolean {
  return NATURAL_PITCH_CLASSES.includes(toPitchClass(pc));
}

const LETTER_PC: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

/**
 * Parses a note name at the start of `text`. Accepts `#`/`♯` and `b`/`♭`.
 * Returns the pitch class and the number of characters consumed, or null.
 */
export function parseNoteName(text: string): { pc: PitchClass; length: number } | null {
  const letter = text.charAt(0).toUpperCase();
  const base = LETTER_PC[letter];
  if (base === undefined) return null;
  const acc = text.charAt(1);
  if (acc === '#' || acc === '♯') return { pc: toPitchClass(base + 1), length: 2 };
  if (acc === 'b' || acc === '♭') return { pc: toPitchClass(base - 1), length: 2 };
  return { pc: toPitchClass(base), length: 1 };
}

/** Lower-cases and maps ♯ to # (and ♭ to b) so searches treat both spellings alike. */
export function normalizeForSearch(text: string): string {
  return text.toLowerCase().replace(/♯/g, '#').replace(/♭/g, 'b');
}

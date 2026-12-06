import type { Finger, SixStrings, StringState, Voicing } from '@/model/types';

/**
 * Test/data helper: builds a voicing from "x32010" style text (low E → high E).
 * Two-digit frets can be written separated by spaces: "x 10 12 12 12 10".
 * `fingers` uses the same order, e.g. "-32-1-" (- = none).
 */
export function voicingFrom(text: string, fingers = '', baseFret = 1, id = 'v1'): Voicing {
  const parts = text.includes(' ') ? text.trim().split(/\s+/) : text.split('');
  if (parts.length !== 6) throw new Error(`Need 6 strings: ${text}`);
  const fingerParts = fingers
    ? fingers.includes(' ')
      ? fingers.split(/\s+/)
      : fingers.split('')
    : [];
  const strings = parts.map((p, i): StringState => {
    if (p === 'x' || p === 'X') return { kind: 'muted' };
    const fret = Number(p);
    if (fret === 0) return { kind: 'open' };
    const f = fingerParts[i];
    const finger: Finger =
      f === 'T' ? 'T' : f && /[1-4]/.test(f) ? (Number(f) as 1 | 2 | 3 | 4) : null;
    return { kind: 'fretted', fret, finger };
  }) as SixStrings;
  return { id, strings, barres: [], baseFret };
}

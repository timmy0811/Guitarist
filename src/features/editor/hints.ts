import type { Voicing } from '@/model/types';
import { stringNumber } from '@/theory/tuning';
import { fretSpan } from '@/theory/voicing';

/** Max comfortable distance between the lowest and highest fretted fret. */
const MAX_SPAN = 5;

/** Non-blocking warnings for the editor (FR-ED-12). */
export function voicingHints(v: Voicing): string[] {
  const hints: string[] = [];
  if (v.strings.every((s) => s.kind === 'muted')) hints.push('No string is played.');

  const underBarre = (i: number, fret: number) =>
    v.barres.some(
      (b) =>
        b.fret === fret &&
        i >= Math.min(b.firstString, b.lastString) &&
        i <= Math.max(b.firstString, b.lastString),
    );

  const fretsByFinger = new Map<string, Set<number>>();
  const noFinger: number[] = [];
  v.strings.forEach((s, i) => {
    if (s.kind !== 'fretted' || underBarre(i, s.fret)) return;
    if (s.finger === null) noFinger.push(stringNumber(i));
    else {
      const key = String(s.finger);
      fretsByFinger.set(key, (fretsByFinger.get(key) ?? new Set()).add(s.fret));
    }
  });
  for (const b of v.barres) {
    if (b.finger === null) continue;
    const key = String(b.finger);
    fretsByFinger.set(key, (fretsByFinger.get(key) ?? new Set()).add(b.fret));
  }
  for (const [finger, frets] of fretsByFinger) {
    if (frets.size > 1)
      hints.push(
        `Finger ${finger} is on ${frets.size} different frets (${[...frets].sort((a, b) => a - b).join(', ')}).`,
      );
  }
  if (noFinger.length)
    hints.push(
      `No finger set for string${noFinger.length > 1 ? 's' : ''} ${noFinger.sort((a, b) => b - a).join(', ')}.`,
    );
  const span = fretSpan(v);
  if (span > MAX_SPAN) hints.push(`Spans ${span} frets – hard to reach.`);
  return hints;
}

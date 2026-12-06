import type { ChordTypeId, PitchClass, StringIndex, Voicing } from '@/model/types';
import { chordTypeInfo } from './chordTypes';
import { formatPitchClass, toPitchClass } from './notes';

/** MIDI notes that sound, low → high (muted strings skipped). */
export function soundingMidiNotes(voicing: Voicing, tuning: readonly number[], capo = 0): number[] {
  const out: number[] = [];
  voicing.strings.forEach((s, i) => {
    const open = tuning[i];
    if (open === undefined || s.kind === 'muted') return;
    const fret = s.kind === 'open' ? 0 : s.fret;
    out.push(open + capo + fret);
  });
  return out;
}

/** Sounding pitch class per string, low E → high E; null for muted strings. */
export function stringPitchClasses(
  voicing: Voicing,
  tuning: readonly number[],
): Array<PitchClass | null> {
  return voicing.strings.map((s, i) => {
    const open = tuning[i];
    if (open === undefined || s.kind === 'muted') return null;
    return toPitchClass(open + (s.kind === 'open' ? 0 : s.fret));
  });
}

/** Note names under the strings (FR-DIA-05), e.g. C major → [null, 'C', 'E', 'G', 'C', 'E']. */
export function stringNoteNames(voicing: Voicing, tuning: readonly number[]): Array<string | null> {
  return stringPitchClasses(voicing, tuning).map((pc) =>
    pc === null ? null : formatPitchClass(pc),
  );
}

/** Strings that sound the given root (FR-DIA-06). */
export function rootStringIndices(
  voicing: Voicing,
  tuning: readonly number[],
  root: PitchClass,
): StringIndex[] {
  const out: StringIndex[] = [];
  stringPitchClasses(voicing, tuning).forEach((pc, i) => {
    if (pc === root) out.push(i as StringIndex);
  });
  return out;
}

export function pitchClassesOf(
  voicing: Voicing,
  tuning: readonly number[],
  capo = 0,
): Set<PitchClass> {
  return new Set(soundingMidiNotes(voicing, tuning, capo).map(toPitchClass));
}

/** The lowest sounding pitch class, or null if no string sounds. */
export function bassPitchClass(voicing: Voicing, tuning: readonly number[]): PitchClass | null {
  const notes = soundingMidiNotes(voicing, tuning);
  return notes.length ? toPitchClass(Math.min(...notes)) : null;
}

/**
 * True if every sounding pitch class is a chord tone, the root is present, and every
 * other chord tone is present except the perfect 5th, which may be omitted.
 * Type 'other' matches anything that sounds.
 */
export function voicingMatchesChord(
  voicing: Voicing,
  root: PitchClass,
  type: ChordTypeId,
  tuning: readonly number[] = [40, 45, 50, 55, 59, 64],
): boolean {
  const pcs = pitchClassesOf(voicing, tuning);
  if (pcs.size === 0) return false;
  if (type === 'other') return true;
  const intervals = chordTypeInfo(type).intervals;
  const chordTones = new Set(intervals.map((i) => toPitchClass(root + i)));
  for (const pc of pcs) if (!chordTones.has(pc)) return false;
  const fifthOptional = type !== '5';
  return intervals.every((i) => (i === 7 && fifthOptional) || pcs.has(toPitchClass(root + i)));
}

/** "x 3 2 0 1 0" – low E to high E (NFR-09). */
export function voicingToText(voicing: Voicing): string {
  return voicing.strings
    .map((s) => (s.kind === 'muted' ? 'x' : s.kind === 'open' ? '0' : String(s.fret)))
    .join(' ');
}

/** Number of frets covered by fretted notes and barres (0 if nothing is fretted). */
export function fretSpan(voicing: Voicing): number {
  const frets = fretsUsed(voicing);
  if (frets.length === 0) return 0;
  return Math.max(...frets) - Math.min(...frets) + 1;
}

export function fretsUsed(voicing: Voicing): number[] {
  const frets: number[] = [];
  for (const s of voicing.strings) if (s.kind === 'fretted') frets.push(s.fret);
  for (const b of voicing.barres) frets.push(b.fret);
  return frets;
}

/** Suggested first visible fret so that all fretted notes fit in a window of `visibleFrets`. */
export function suggestedBaseFret(voicing: Voicing, visibleFrets = 5): number {
  const frets = fretsUsed(voicing);
  if (frets.length === 0) return 1;
  const max = Math.max(...frets);
  const min = Math.min(...frets);
  if (max <= visibleFrets) return 1;
  return Math.max(1, Math.min(min, max - visibleFrets + 1));
}

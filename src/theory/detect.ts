import type { ChordTypeId, PitchClass, Voicing } from '@/model/types';
import { chordName } from './chordName';
import { CHORD_TYPES } from './chordTypes';
import { formatPitchClass, toPitchClass } from './notes';
import { soundingMidiNotes, voicingMatchesChord } from './voicing';

export interface ChordGuess {
  root: PitchClass;
  type: ChordTypeId;
  /** e.g. "D7", or "C/E" when the bass is not the root. */
  name: string;
  /** All chord tones sound (nothing omitted). */
  complete: boolean;
  bassIsRoot: boolean;
}

/** Sounding notes low → high without repeats, e.g. ["D", "A", "D", "F♯"] → "D – A – F♯" (FR-ED-13). */
export function voicingNoteNames(voicing: Voicing, tuning: readonly number[]): string[] {
  const seen = new Set<PitchClass>();
  const out: string[] = [];
  for (const midi of [...soundingMidiNotes(voicing, tuning)].sort((a, b) => a - b)) {
    const pc = toPitchClass(midi);
    if (seen.has(pc)) continue;
    seen.add(pc);
    out.push(formatPitchClass(pc));
  }
  return out;
}

/**
 * Chord names that fit the sounding notes (FR-ED-13), best first: root in the bass, then all chord
 * tones present, then simpler chord types (table order). A missing 5th is allowed.
 */
export function detectChords(voicing: Voicing, tuning: readonly number[], limit = 3): ChordGuess[] {
  const notes = soundingMidiNotes(voicing, tuning);
  if (notes.length < 2) return [];
  const pcs = new Set(notes.map(toPitchClass));
  if (pcs.size < 2) return [];
  const bass = toPitchClass(Math.min(...notes));
  const guesses: Array<ChordGuess & { rank: number }> = [];
  for (const root of pcs) {
    CHORD_TYPES.forEach((t, typeIndex) => {
      if (t.id === 'other' || !voicingMatchesChord(voicing, root, t.id, tuning)) return;
      const complete = t.intervals.every((i) => pcs.has(toPitchClass(root + i)));
      const bassIsRoot = bass === root;
      const name = chordName(root, t.id) + (bassIsRoot ? '' : `/${formatPitchClass(bass)}`);
      const rank = (bassIsRoot ? 0 : 1000) + (complete ? 0 : 100) + typeIndex;
      guesses.push({ root, type: t.id, name, complete, bassIsRoot, rank });
    });
  }
  return guesses
    .sort((a, b) => a.rank - b.rank)
    .slice(0, limit)
    .map(({ rank: _rank, ...g }) => g);
}

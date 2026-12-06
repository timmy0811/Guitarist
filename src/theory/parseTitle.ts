import type { ChordTypeId, PitchClass } from '@/model/types';
import { parseNoteName } from './notes';

const SUFFIXES: Record<string, ChordTypeId> = {
  '': 'maj',
  maj: 'maj',
  M: 'maj',
  m: 'min',
  min: 'min',
  '-': 'min',
  '7': '7',
  dom7: '7',
  maj7: 'maj7',
  M7: 'maj7',
  Δ7: 'maj7',
  Δ: 'maj7',
  m7: 'm7',
  min7: 'm7',
  '-7': 'm7',
  sus2: 'sus2',
  sus4: 'sus4',
  sus: 'sus4',
  '7sus4': '7sus4',
  '7sus': '7sus4',
  add9: 'add9',
  '6': '6',
  m6: 'm6',
  min6: 'm6',
  '9': '9',
  dim: 'dim',
  '°': 'dim',
  aug: 'aug',
  '+': 'aug',
  '5': '5',
};

/** Recognises standard chord names: parseChordTitle('F#m7') → { root: 6, type: 'm7' }. */
export function parseChordTitle(title: string): { root: PitchClass; type: ChordTypeId } | null {
  const t = title.trim();
  const note = parseNoteName(t);
  if (!note) return null;
  const rest = t.slice(note.length).trim();
  const type = SUFFIXES[rest] ?? SUFFIXES[rest.toLowerCase()];
  // Only fall back to lower case for suffixes where case doesn't change the meaning.
  if (type === undefined || (SUFFIXES[rest] === undefined && rest.toLowerCase() === 'm'))
    return null;
  return { root: note.pc, type };
}

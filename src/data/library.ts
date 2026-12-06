import { z } from 'zod';
import { ChordSchema } from '@/model/schema';
import type { Chord } from '@/model/types';
import rawChords from './library-chords.json';
import rawGroups from './substitution-groups.json';

export interface SuggestedGroup {
  id: string;
  name: string;
  chordIds: string[];
}

const SuggestedGroupSchema = z.object({
  id: z.string(),
  name: z.string(),
  chordIds: z.array(z.string()).min(2),
});

/** Validates the built-in chords. Runs in dev at startup and in tests; production trusts the bundled data. */
export function validateLibrary(raw: unknown): Chord[] {
  return z.array(ChordSchema).parse(raw);
}

export const LIBRARY_CHORDS: Chord[] = import.meta.env.DEV
  ? validateLibrary(rawChords)
  : (rawChords as unknown as Chord[]);

export const SUGGESTED_GROUPS: SuggestedGroup[] = import.meta.env.DEV
  ? z.array(SuggestedGroupSchema).parse(rawGroups)
  : (rawGroups as SuggestedGroup[]);

/** JustinGuitar Grade 1 starter pack offered on first start (FR-GEN-08), in course order. */
export const STARTER_CHORD_IDS: readonly string[] = [
  'lib:D-maj',
  'lib:A-maj',
  'lib:E-maj',
  'lib:E-min',
  'lib:A-min',
  'lib:D-min',
  'lib:C-maj',
  'lib:G-maj',
];

export { rawChords, rawGroups, SuggestedGroupSchema };

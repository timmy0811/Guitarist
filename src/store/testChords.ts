import { STANDARD_TUNING } from '@/theory/tuning';
import { voicingFrom } from '@/theory/testVoicing';
import type { Chord, ChordTypeId, PitchClass } from '@/model/types';

/** Minimal chord for tests. */
export function testChord(
  id: string,
  root: PitchClass,
  type: ChordTypeId,
  title = id,
  shape = 'x32010',
): Chord {
  return {
    id,
    source: id.startsWith('own:') ? 'own' : 'library',
    title,
    root,
    type,
    tuning: [...STANDARD_TUNING],
    voicings: [voicingFrom(shape)],
    defaultVoicingId: 'v1',
    createdAt: '2026-01-01T00:00:00.000Z',
  };
}

import type { Chord, Voicing } from '@/model/types';

/** The pinned voicing if given and present, else the chord's default, else the first. */
export function defaultVoicing(chord: Chord, voicingId?: string): Voicing {
  return (
    chord.voicings.find((v) => v.id === (voicingId ?? chord.defaultVoicingId)) ?? chord.voicings[0]!
  );
}

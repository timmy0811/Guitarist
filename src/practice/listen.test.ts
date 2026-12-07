import { describe, expect, it } from 'vitest';
import type { NotePracticeItem } from './items';
import { isHeardCorrect } from './listen';

const base = { kind: 'note' as const, key: 'k', prompt: '', answerText: 'C' };

describe('isHeardCorrect', () => {
  it('accepts any octave for "find the note"', () => {
    const item: NotePracticeItem = {
      ...base,
      type: 'findNote',
      pitchClass: 0,
      answerPositions: [{ string: 1, fret: 3 }],
    };
    expect(isHeardCorrect(item, 48)).toBe(true);
    expect(isHeardCorrect(item, 60)).toBe(true);
    expect(isHeardCorrect(item, 50)).toBe(false);
  });

  it('needs the exact pitch for a position', () => {
    const item: NotePracticeItem = {
      ...base,
      type: 'namePosition',
      pitchClass: 0,
      string: 1,
      position: { string: 1, fret: 3 },
      answerPositions: [{ string: 1, fret: 3 }],
    };
    expect(isHeardCorrect(item, 48)).toBe(true); // C3 = A string fret 3
    expect(isHeardCorrect(item, 60)).toBe(false);
  });
});

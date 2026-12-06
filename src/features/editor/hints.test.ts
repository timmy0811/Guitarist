import { describe, expect, it } from 'vitest';
import { voicingFrom } from '@/theory/testVoicing';
import { voicingHints } from './hints';

describe('voicingHints', () => {
  it('accepts a normal C', () => {
    expect(voicingHints(voicingFrom('x32010', '-32-1-'))).toEqual([]);
  });

  it('warns when nothing is played', () => {
    expect(voicingHints(voicingFrom('xxxxxx'))).toContain('No string is played.');
  });

  it('warns about missing fingers (string numbers)', () => {
    expect(voicingHints(voicingFrom('x32010', '-3--1-'))).toEqual(['No finger set for string 4.']);
  });

  it('warns about one finger on two frets, but not for a barre', () => {
    expect(voicingHints(voicingFrom('x32010', '-11-1-'))).toEqual([
      'Finger 1 is on 3 different frets (1, 2, 3).',
    ]);
    const F = {
      ...voicingFrom('133211', '134211'),
      barres: [{ fret: 1, finger: 1 as const, firstString: 0 as const, lastString: 5 as const }],
    };
    expect(voicingHints(F)).toEqual([]);
  });

  it('warns about wide spans', () => {
    expect(voicingHints(voicingFrom('1xxxx7', '1----4'))).toEqual([
      'Spans 7 frets – hard to reach.',
    ]);
  });
});

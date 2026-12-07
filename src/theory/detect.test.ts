import { describe, expect, it } from 'vitest';
import type { StringState, Voicing } from '@/model/types';
import { detectChords, voicingNoteNames } from './detect';
import { STANDARD_TUNING } from './tuning';

/** "x32010" style → voicing. */
function v(shape: string): Voicing {
  const strings = [...shape].map((c): StringState =>
    c === 'x'
      ? { kind: 'muted' }
      : c === '0'
        ? { kind: 'open' }
        : { kind: 'fretted', fret: Number(c), finger: null },
  );
  return { id: 'v1', strings: strings as Voicing['strings'], barres: [], baseFret: 1 };
}

const names = (shape: string) => detectChords(v(shape), STANDARD_TUNING).map((g) => g.name);

describe('detectChords', () => {
  it.each([
    ['x32010', 'C'],
    ['320003', 'G'],
    ['xx0232', 'D'],
    ['xx0212', 'D7'],
    ['x02210', 'Am'],
    ['022000', 'Em'],
    ['xx0231', 'Dm'],
    ['xx0211', 'Dm7'],
    ['x02220', 'A'],
    ['xx3210', 'Fmaj7'],
    ['x32030', 'Cadd9'],
    ['xx0233', 'Dsus4'],
    ['x02200', 'Asus2'],
    ['x35xxx', 'C5'],
  ])('%s looks like %s', (shape, name) => {
    expect(names(shape)[0]).toBe(name);
  });

  it('names slash chords when the root is not in the bass', () => {
    expect(names('032010')[0]).toBe('C/E');
  });

  it('accepts a missing fifth', () => {
    const g = detectChords(v('x32x1x'), STANDARD_TUNING)[0]!;
    expect(g).toMatchObject({ name: 'C', complete: false });
  });

  it('needs at least two different notes', () => {
    expect(names('xxxxx0')).toEqual([]);
    expect(names('0xxxx0')).toEqual([]);
    expect(names('xxxxxx')).toEqual([]);
  });

  it('lists the sounding notes low to high without repeats', () => {
    expect(voicingNoteNames(v('xx0212'), STANDARD_TUNING)).toEqual(['D', 'A', 'C', 'F♯']);
  });
});

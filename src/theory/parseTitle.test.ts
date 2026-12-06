import { describe, expect, it } from 'vitest';
import { parseChordTitle } from './parseTitle';

describe('parseChordTitle', () => {
  it.each([
    ['C', 0, 'maj'],
    ['Cm', 0, 'min'],
    ['C#m7', 1, 'm7'],
    ['C♯m7', 1, 'm7'],
    ['Db', 1, 'maj'],
    ['Fmaj7', 5, 'maj7'],
    ['FM7', 5, 'maj7'],
    ['D7sus4', 2, '7sus4'],
    ['Asus2', 9, 'sus2'],
    ['Asus', 9, 'sus4'],
    ['E5', 4, '5'],
    ['Gadd9', 7, 'add9'],
    ['Bdim', 11, 'dim'],
    ['Caug', 0, 'aug'],
    ['G6', 7, '6'],
    ['Am6', 9, 'm6'],
    ['E9', 4, '9'],
    ['Bb', 10, 'maj'],
    ['am', 9, 'min'],
    [' Em ', 4, 'min'],
    ['CMAJ7', 0, 'maj7'],
  ] as const)('%s', (title, root, type) => {
    expect(parseChordTitle(title)).toEqual({ root, type });
  });

  it.each(['xyz', '', 'H', 'Dsus7', 'My weird G', 'C13'])('%s → null', (title) => {
    expect(parseChordTitle(title)).toBeNull();
  });
});

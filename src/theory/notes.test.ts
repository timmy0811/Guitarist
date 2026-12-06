import { describe, expect, it } from 'vitest';
import {
  formatPitchClass,
  isNatural,
  midiToPitchClass,
  normalizeForSearch,
  parseNoteName,
  ROW_ORDER_FROM_E,
  toPitchClass,
} from './notes';
import { CHORD_TYPES, chordTypeIndex, chordTypeInfo } from './chordTypes';

describe('notes', () => {
  it('formats pitch classes with sharps', () => {
    expect([0, 1, 4, 6, 10, 11].map(formatPitchClass)).toEqual(['C', 'C♯', 'E', 'F♯', 'A♯', 'B']);
    expect(formatPitchClass(13)).toBe('C♯');
    expect(formatPitchClass(-1)).toBe('B');
  });

  it('orders rows from E', () => {
    expect(ROW_ORDER_FROM_E.map(formatPitchClass).join(' ')).toBe('E F F♯ G G♯ A A♯ B C C♯ D D♯');
  });

  it('converts MIDI to pitch classes', () => {
    expect(midiToPitchClass(40)).toBe(4); // low E
    expect(midiToPitchClass(60)).toBe(0); // middle C
    expect(toPitchClass(-13)).toBe(11);
  });

  it('parses note names with sharps and flats', () => {
    expect(parseNoteName('C')).toEqual({ pc: 0, length: 1 });
    expect(parseNoteName('c#m')).toEqual({ pc: 1, length: 2 });
    expect(parseNoteName('F♯')).toEqual({ pc: 6, length: 2 });
    expect(parseNoteName('Db')).toEqual({ pc: 1, length: 2 });
    expect(parseNoteName('B♭')).toEqual({ pc: 10, length: 2 });
    expect(parseNoteName('Cb')).toEqual({ pc: 11, length: 2 });
    expect(parseNoteName('H')).toBeNull();
    expect(parseNoteName('')).toBeNull();
  });

  it('identifies natural notes', () => {
    expect(isNatural(0)).toBe(true);
    expect(isNatural(1)).toBe(false);
  });

  it('normalizes search text', () => {
    expect(normalizeForSearch('F♯m')).toBe('f#m');
    expect(normalizeForSearch('B♭')).toBe('bb');
  });
});

describe('chordTypes', () => {
  it('has the grid column order', () => {
    expect(CHORD_TYPES.map((t) => t.id)).toEqual([
      'maj',
      'min',
      '7',
      'maj7',
      'm7',
      'sus2',
      'sus4',
      '7sus4',
      'add9',
      '6',
      'm6',
      '9',
      'dim',
      'aug',
      '5',
      'other',
    ]);
    expect(chordTypeIndex('maj7')).toBe(3);
  });

  it('has the documented interval sets', () => {
    expect(chordTypeInfo('maj').intervals).toEqual([0, 4, 7]);
    expect(chordTypeInfo('min').intervals).toEqual([0, 3, 7]);
    expect(chordTypeInfo('7sus4').intervals).toEqual([0, 5, 7, 10]);
    expect(chordTypeInfo('9').intervals).toEqual([0, 2, 4, 7, 10]);
    expect(chordTypeInfo('5').intervals).toEqual([0, 7]);
    expect(chordTypeInfo('other').intervals).toEqual([]);
  });

  it('throws on unknown types', () => {
    // @ts-expect-error testing invalid input
    expect(() => chordTypeInfo('foo')).toThrow();
  });
});

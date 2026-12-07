import { describe, expect, it } from 'vitest';
import { currentSlot, parsePattern, patternError, slotCounts, STRUM_PRESETS } from './strum';

describe('strumming patterns', () => {
  it('parses D/U/- with spaces and lower case', () => {
    expect(parsePattern('d - du - udu')).toEqual(['D', null, 'D', 'U', null, 'U', 'D', 'U']);
  });

  it('validates characters and whole bars', () => {
    expect(patternError('D-DU-UDU', 4)).toBeNull();
    expect(patternError('', 4)).toBeNull();
    expect(patternError('D-DU', 4)).toBe('Use 8 strokes per bar (1–4 bars).');
    expect(patternError('D-DUDU', 3)).toBeNull();
    expect(patternError('DQDU-UDU', 4)).toBe('Use D, U and - only.');
    for (const p of STRUM_PRESETS) expect(patternError(p.pattern, 4)).toBeNull();
  });

  it('counts eighths', () => {
    expect(slotCounts(3)).toEqual(['1', '&', '2', '&', '3', '&']);
  });

  it('follows bar, beat and half beat, repeating multi-bar patterns', () => {
    expect(currentSlot(8, 4, 0, 0, false)).toBe(0);
    expect(currentSlot(8, 4, 0, 1, true)).toBe(3);
    expect(currentSlot(8, 4, 3, 3, true)).toBe(7);
    expect(currentSlot(16, 4, 1, 0, false)).toBe(8);
    expect(currentSlot(16, 4, 2, 0, false)).toBe(0);
    expect(currentSlot(8, 4, 0, -1, false)).toBe(-1);
  });
});

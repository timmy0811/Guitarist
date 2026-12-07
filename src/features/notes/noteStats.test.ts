import { describe, expect, it } from 'vitest';
import { noteStatRows } from './noteStats';

describe('noteStatRows', () => {
  it('sorts by success rate, weakest first', () => {
    const rows = noteStatRows({
      '0': { got: 9, missed: 1, lastAt: '' },
      '2': { got: 1, missed: 3, lastAt: '' },
      '4': { got: 2, missed: 2, lastAt: '' },
      '5': { got: 0, missed: 0, lastAt: '' },
    });
    expect(rows.map((r) => r.pitchClass)).toEqual([2, 4, 0]);
    expect(rows[0]!.rate).toBe(0.25);
  });
});

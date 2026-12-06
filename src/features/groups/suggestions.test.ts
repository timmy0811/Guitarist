import { describe, expect, it } from 'vitest';
import type { ChordGroup } from '@/model/types';
import { groupSuggestions } from './suggestions';

const suggested = [
  { id: 'sub:C', name: 'C family', chordIds: ['c', 'cmaj7', 'cadd9'] },
  { id: 'sub:G', name: 'G family', chordIds: ['g', 'g6', 'em7'] },
];
const group = (name: string, chordIds: string[]): ChordGroup => ({ id: name, name, chordIds });

describe('groupSuggestions', () => {
  it('needs at least two members in My Chords', () => {
    const r = groupSuggestions(suggested, new Set(['c', 'cmaj7', 'g']), []);
    expect(r.map((s) => s.id)).toEqual(['sub:C']);
    expect(r[0]!.mineIds).toEqual(['c', 'cmaj7']);
  });

  it('skips suggestions already covered by a group (same name or same members)', () => {
    const mine = new Set(['c', 'cmaj7', 'g', 'g6']);
    expect(groupSuggestions(suggested, mine, [group('c family', [])]).map((s) => s.id)).toEqual([
      'sub:G',
    ]);
    expect(
      groupSuggestions(suggested, mine, [group('Mine', ['g', 'g6', 'x'])]).map((s) => s.id),
    ).toEqual(['sub:C']);
  });
});

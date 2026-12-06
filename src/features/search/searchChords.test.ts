import { describe, expect, it } from 'vitest';
import { LIBRARY_CHORDS } from '@/data/library';
import { searchChords } from './searchChords';

describe('searchChords', () => {
  it('finds Am-like chords, My Chords first', () => {
    const r = searchChords(LIBRARY_CHORDS, new Set(['lib:A-m7']), 'Am');
    expect(r.mine.map((c) => c.title)).toEqual(['Am7']);
    expect(r.others.map((c) => c.title)).toContain('Am');
    expect(r.others.map((c) => c.title)).not.toContain('Am7');
  });

  it('ranks titles starting with the query first', () => {
    const r = searchChords(LIBRARY_CHORDS, new Set(), 'a');
    expect(r.others[0]!.title.startsWith('A')).toBe(true);
    expect(r.others.findIndex((c) => c.title === 'Fmaj7')).toBeGreaterThan(
      r.others.findIndex((c) => c.title === 'Am'),
    );
  });

  it('finds sus chords and ignores empty queries', () => {
    expect(searchChords(LIBRARY_CHORDS, new Set(), 'sus').others.length).toBeGreaterThan(3);
    expect(searchChords(LIBRARY_CHORDS, new Set(), '  ')).toEqual({ mine: [], others: [] });
  });
});

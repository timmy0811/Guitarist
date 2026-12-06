import { describe, expect, it } from 'vitest';
import { LIBRARY_CHORDS } from '@/data/library';
import { createEmptyDocument } from '@/model/defaults';
import { chordUsage, DEFAULT_FILTER, filterChords } from './filterChords';

const titles = (f: Partial<typeof DEFAULT_FILTER>) =>
  filterChords(LIBRARY_CHORDS, { ...DEFAULT_FILTER, ...f }).map((c) => c.title);

describe('filterChords', () => {
  it('searches case-insensitively', () => {
    const t = titles({ query: 'am' });
    expect(t).toContain('Am');
    expect(t).toContain('Am7');
    expect(t).not.toContain('C');
  });

  it('treats # and ♯ alike', () => {
    expect(titles({ query: 'f#m' })).toEqual(['F♯m']);
    expect(titles({ query: 'F♯M' })).toEqual(['F♯m']);
  });

  it('filters by root and type', () => {
    expect(titles({ root: 4, type: 'min', beginnerFirst: false })).toEqual(['Em']);
    expect(titles({ type: '5', beginnerFirst: false })).toEqual(['E5', 'G5', 'A5', 'C5', 'D5']);
  });

  it('puts beginner chords first in course order', () => {
    expect(titles({}).slice(0, 8)).toEqual(['D', 'A', 'E', 'Em', 'Am', 'Dm', 'C', 'G']);
  });

  it('sorts by root from E then type without beginner sorting', () => {
    expect(titles({ beginnerFirst: false }).slice(0, 4)).toEqual(['E', 'Em', 'E7', 'Em7']);
  });
});

describe('chordUsage', () => {
  it('lists references', () => {
    const doc = createEmptyDocument();
    doc.myChords.push({ chordId: 'own:1', status: 'learning', learnedAt: 'x' });
    doc.groups.push({ id: 'g', name: 'Family', chordIds: ['own:1'] });
    doc.songs.push({
      id: 's',
      title: 'Song',
      url: 'https://x',
      chordIds: ['own:1'],
      createdAt: 'x',
    });
    expect(chordUsage(doc, 'own:1')).toEqual({
      inMyChords: true,
      groups: ['Family'],
      sets: [],
      songs: ['Song'],
    });
  });
});

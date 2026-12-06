import { describe, expect, it } from 'vitest';
import { parseChordTitle } from '@/theory/parseTitle';
import { fretSpan, voicingMatchesChord, voicingToText } from '@/theory/voicing';
import {
  rawChords,
  rawGroups,
  STARTER_CHORD_IDS,
  SuggestedGroupSchema,
  validateLibrary,
} from './library';

const chords = validateLibrary(rawChords);

describe('library chords', () => {
  it('has about 50 chords with unique lib: ids', () => {
    expect(chords.length).toBeGreaterThanOrEqual(40);
    expect(chords.length).toBeLessThanOrEqual(60);
    const ids = chords.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.every((id) => id.startsWith('lib:'))).toBe(true);
  });

  it('includes the required chords', () => {
    const titles = new Set(chords.map((c) => c.title));
    for (const t of [
      'C',
      'D',
      'E',
      'G',
      'A',
      'Am',
      'Dm',
      'Em',
      'A7',
      'B7',
      'C7',
      'D7',
      'E7',
      'G7',
      'Am7',
      'Dm7',
      'Em7',
      'Cmaj7',
      'Dmaj7',
      'Fmaj7',
      'Amaj7',
      'Asus2',
      'Asus4',
      'Dsus2',
      'Dsus4',
      'Esus4',
      'Cadd9',
      'A7sus4',
      'D7sus4',
      'G6',
      'C6',
      'A6',
      'E5',
      'A5',
      'D5',
      'G5',
      'C5',
      'F',
      'Fm',
      'F♯m',
      'A♯',
      'Bm',
      'B',
      'Cm',
      'C♯m',
      'Gm',
    ]) {
      expect(titles, t).toContain(t);
    }
    expect(chords.find((c) => c.id === 'lib:G-maj')?.voicings.map((v) => v.id)).toEqual([
      'v1',
      'barre',
    ]);
  });

  describe.each(chords.map((c) => [c.title, c] as const))('%s', (_title, chord) => {
    it('title parses to root/type', () => {
      expect(parseChordTitle(chord.title)).toEqual({ root: chord.root, type: chord.type });
    });

    it.each(chord.voicings.map((v) => [v.id, v] as const))('voicing %s is correct', (_id, v) => {
      expect(voicingMatchesChord(v, chord.root, chord.type, chord.tuning), voicingToText(v)).toBe(
        true,
      );
      expect(fretSpan(v)).toBeLessThanOrEqual(4);
      for (const s of v.strings)
        if (s.kind === 'fretted') expect(s.finger, voicingToText(v)).not.toBeNull();
      for (const s of v.strings)
        if (s.kind === 'fretted') expect(s.fret).toBeGreaterThanOrEqual(v.baseFret);
      for (const b of v.barres) {
        for (
          let i = Math.min(b.firstString, b.lastString);
          i <= Math.max(b.firstString, b.lastString);
          i++
        ) {
          const s = v.strings[i]!;
          expect(s.kind === 'fretted' && s.fret >= b.fret, `barre covers string ${i}`).toBe(true);
        }
      }
    });
  });

  it('has a beginner order following the JustinGuitar Grade 1 chords', () => {
    const beginner = chords
      .filter((c) => c.beginner)
      .sort((a, b) => (a.beginnerOrder ?? 0) - (b.beginnerOrder ?? 0))
      .map((c) => c.title);
    expect(beginner.slice(0, 8)).toEqual(['D', 'A', 'E', 'Em', 'Am', 'Dm', 'C', 'G']);
  });
});

describe('starter pack', () => {
  it('contains the eight Grade 1 chords from the library', () => {
    const titles = STARTER_CHORD_IDS.map((id) => chords.find((c) => c.id === id)?.title);
    expect(titles.sort()).toEqual(['A', 'Am', 'C', 'D', 'Dm', 'E', 'Em', 'G']);
  });
});

describe('substitution groups', () => {
  it('reference existing library chords', () => {
    const groups = SuggestedGroupSchema.array().parse(rawGroups);
    const ids = new Set(chords.map((c) => c.id));
    for (const g of groups)
      for (const id of g.chordIds) expect(ids, `${g.name}: ${id}`).toContain(id);
  });
});

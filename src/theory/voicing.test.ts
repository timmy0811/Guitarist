import { describe, expect, it } from 'vitest';
import { soundingChordName } from './capo';
import { chordLongName, chordName } from './chordName';
import {
  comparePositions,
  midiAt,
  pitchClassAt,
  positionKey,
  positionsOf,
  samePosition,
} from './fretboard';
import { formatPitchClass } from './notes';
import { voicingFrom } from './testVoicing';
import { STANDARD_TUNING, stringIndexFromNumber, stringNumber } from './tuning';
import {
  bassPitchClass,
  fretSpan,
  pitchClassesOf,
  rootStringIndices,
  soundingMidiNotes,
  stringNoteNames,
  suggestedBaseFret,
  voicingMatchesChord,
  voicingToText,
} from './voicing';

const C = voicingFrom('x32010', '-32-1-');
const G = voicingFrom('320003', '21---3');
const Am = voicingFrom('x02210');
const F = {
  ...voicingFrom('133211', '134211'),
  barres: [{ fret: 1, finger: 1 as const, firstString: 0 as const, lastString: 5 as const }],
};

describe('note names and roots under strings', () => {
  it('names the sounding note of each string', () => {
    expect(stringNoteNames(C, STANDARD_TUNING)).toEqual([null, 'C', 'E', 'G', 'C', 'E']);
    expect(stringNoteNames(G, STANDARD_TUNING)).toEqual(['G', 'B', 'D', 'G', 'B', 'G']);
  });

  it('finds the strings that sound the root', () => {
    expect(rootStringIndices(C, STANDARD_TUNING, 0)).toEqual([1, 4]);
    expect(rootStringIndices(G, STANDARD_TUNING, 7)).toEqual([0, 3, 5]);
    expect(rootStringIndices(Am, STANDARD_TUNING, 9)).toEqual([1, 3]);
  });
});

describe('voicing', () => {
  it('computes pitch classes of C major', () => {
    expect([...pitchClassesOf(C, STANDARD_TUNING)].sort((a, b) => a - b)).toEqual([0, 4, 7]);
  });

  it('computes sounding MIDI notes with capo', () => {
    expect(soundingMidiNotes(C, STANDARD_TUNING)).toEqual([48, 52, 55, 60, 64]);
    expect(soundingMidiNotes(C, STANDARD_TUNING, 2)).toEqual([50, 54, 57, 62, 66]);
  });

  it('matches chords', () => {
    expect(voicingMatchesChord(C, 0, 'maj')).toBe(true);
    expect(voicingMatchesChord(C, 0, 'min')).toBe(false);
    expect(voicingMatchesChord(G, 7, 'maj')).toBe(true);
    expect(voicingMatchesChord(Am, 9, 'min')).toBe(true);
    expect(voicingMatchesChord(F, 5, 'maj')).toBe(true);
    expect(voicingMatchesChord(C, 0, 'maj7')).toBe(false); // B missing
    expect(voicingMatchesChord(voicingFrom('xxxxxx'), 0, 'other')).toBe(false);
    expect(voicingMatchesChord(C, 2, 'other')).toBe(true);
  });

  it('allows an omitted 5th, except for power chords', () => {
    const cNo5 = voicingFrom('x32x1x'); // C E C – no G
    expect(voicingMatchesChord(cNo5, 0, 'maj')).toBe(true);
    const c7no5 = voicingFrom('x3231x'); // C E A♯ C
    expect(voicingMatchesChord(c7no5, 0, '7')).toBe(true);
    const e5 = voicingFrom('022xxx'); // E B E
    expect(voicingMatchesChord(e5, 4, '5')).toBe(true);
    expect(voicingMatchesChord(voicingFrom('0xxxxx'), 4, '5')).toBe(false);
  });

  it('formats voicing text and the bass note', () => {
    expect(voicingToText(C)).toBe('x 3 2 0 1 0');
    expect(voicingToText(voicingFrom('x 10 12 12 12 10'))).toBe('x 10 12 12 12 10');
    expect(bassPitchClass(C, STANDARD_TUNING)).toBe(0);
    expect(bassPitchClass(voicingFrom('xxxxxx'), STANDARD_TUNING)).toBeNull();
  });

  it('computes fret span', () => {
    expect(fretSpan(C)).toBe(3);
    expect(fretSpan(voicingFrom('000000'))).toBe(0);
    expect(fretSpan(F)).toBe(3);
  });

  it('suggests a base fret', () => {
    expect(suggestedBaseFret(C)).toBe(1);
    expect(suggestedBaseFret(voicingFrom('x 5 7 7 7 5'))).toBe(3);
    expect(suggestedBaseFret(voicingFrom('x 10 12 12 12 10'))).toBe(8);
    expect(suggestedBaseFret(voicingFrom('xxxxxx'))).toBe(1);
  });

  it('parses fingers in the helper', () => {
    expect(voicingFrom('x3201x', '-T---1').strings[1]).toEqual({
      kind: 'fretted',
      fret: 3,
      finger: 'T',
    });
    expect(() => voicingFrom('x32')).toThrow();
  });
});

describe('fretboard', () => {
  it('finds pitch classes on strings', () => {
    expect(formatPitchClass(pitchClassAt(0, 3))).toBe('G');
    expect(formatPitchClass(pitchClassAt(5, 0))).toBe('E');
    expect(midiAt(0, 0)).toBe(40);
    expect(() => pitchClassAt(7 as 0, 0)).toThrow();
    expect(() => midiAt(7 as 0, 0)).toThrow();
  });

  it('lists all G positions up to fret 12 including the open G string', () => {
    const gs = positionsOf(7, { maxFret: 12 });
    expect(new Set(gs.map((p) => p.string))).toEqual(new Set([0, 1, 2, 3, 4, 5]));
    expect(gs).toContainEqual({ string: 3, fret: 0 });
    expect(gs).toContainEqual({ string: 3, fret: 12 });
    expect(gs).toContainEqual({ string: 0, fret: 3 });
    expect(gs).toHaveLength(7);
  });

  it('respects string and fret restrictions', () => {
    expect(positionsOf(7, { strings: [1], minFret: 5, maxFret: 12 })).toEqual([
      { string: 1, fret: 10 },
    ]);
  });

  it('has position helpers', () => {
    expect(positionKey({ string: 2, fret: 5 })).toBe('2:5');
    expect(samePosition({ string: 2, fret: 5 }, { string: 2, fret: 5 })).toBe(true);
    expect(comparePositions({ string: 1, fret: 5 }, { string: 1, fret: 3 })).toBeGreaterThan(0);
  });
});

describe('names and capo', () => {
  it('builds chord names', () => {
    expect(chordName(6, 'm7')).toBe('F♯m7');
    expect(chordName(0, 'maj')).toBe('C');
    expect(chordLongName(0, 'maj')).toBe('C major');
    expect(chordLongName(4, 'other')).toBe('E');
  });

  it('computes the sounding name with a capo', () => {
    expect(soundingChordName(7, 'maj', 2)).toBe('A');
    expect(soundingChordName(9, 'min', 3)).toBe('Cm');
    expect(soundingChordName(11, '7', 1)).toBe('C7');
  });

  it('maps string numbers', () => {
    expect(stringNumber(0)).toBe(6);
    expect(stringIndexFromNumber(1)).toBe(5);
  });
});

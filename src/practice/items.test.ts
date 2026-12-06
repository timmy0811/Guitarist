import { describe, expect, it } from 'vitest';
import { createEmptyDocument } from '@/model/defaults';
import type { ChordPracticeSet, NotePosition, NotePracticeSet } from '@/model/types';
import { testChord } from '@/store/testChords';
import { positionsOf } from '@/theory/fretboard';
import { NATURAL_PITCH_CLASSES } from '@/theory/notes';
import {
  itemsFromChordSet,
  itemsFromKnownNotes,
  itemsFromMyChords,
  itemsFromNoteSet,
  noteItems,
} from './items';

const C = testChord('lib:C-maj', 0, 'maj', 'C');
const Am = testChord('lib:A-min', 9, 'min', 'Am', 'x02210');
const map = new Map([C, Am].map((c) => [c.id, c]));

describe('chord items', () => {
  it('builds items from My Chords with a status filter', () => {
    const doc = createEmptyDocument();
    doc.myChords = [
      { chordId: C.id, status: 'learning', learnedAt: 'x' },
      { chordId: Am.id, status: 'mastered', learnedAt: 'x' },
      { chordId: 'lib:missing', status: 'learning', learnedAt: 'x' },
    ];
    expect(itemsFromMyChords(doc, map).map((i) => i.chord.title)).toEqual(['C', 'Am']);
    expect(itemsFromMyChords(doc, map, ['learning']).map((i) => i.chord.title)).toEqual(['C']);
  });

  it('builds items from a set, keeping duplicates and durations', () => {
    const set = {
      kind: 'chords',
      items: [
        { id: 'a', chordId: C.id, durationBars: 2 },
        { id: 'b', chordId: 'lib:missing' },
        { id: 'c', chordId: C.id },
      ],
    } as ChordPracticeSet;
    const items = itemsFromChordSet(set, map);
    expect(items.map((i) => [i.key, i.chord.title, i.durationBars])).toEqual([
      ['a', 'C', 2],
      ['c', 'C', undefined],
    ]);
  });
});

// Natural notes on string 6, frets 0–12: E F G A B C D E(12)
const naturals6: NotePosition[] = NATURAL_PITCH_CLASSES.flatMap((pc) =>
  positionsOf(pc, { strings: [0], maxFret: 12 }),
);

describe('note items', () => {
  it('findNote: one item per pitch class, answer = all its known positions', () => {
    const items = noteItems(naturals6, 'findNote');
    expect(items.map((i) => i.prompt)).toEqual(['C', 'D', 'E', 'F', 'G', 'A', 'B']);
    const e = items.find((i) => i.prompt === 'E')!;
    expect(e.answerPositions).toEqual([
      { string: 0, fret: 0 },
      { string: 0, fret: 12 },
    ]);
  });

  it('noteOnString: prompt names the string', () => {
    const items = noteItems([...naturals6, { string: 1, fret: 3 }], 'noteOnString');
    expect(items.map((i) => i.prompt)).toContain('G on string 6');
    expect(items.map((i) => i.prompt)).toContain('C on string 5');
    expect(items.find((i) => i.prompt === 'G on string 6')!.answerPositions).toEqual([
      { string: 0, fret: 3 },
    ]);
  });

  it('namePosition: one item per position, answer is the name', () => {
    const items = noteItems(
      [
        { string: 2, fret: 5 },
        { string: 2, fret: 5 },
      ],
      'namePosition',
    );
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      position: { string: 2, fret: 5 },
      answerText: 'G',
      prompt: '',
    });
  });

  it('builds from known notes and note sets', () => {
    const doc = createEmptyDocument();
    doc.knownNotes.positions = naturals6;
    expect(itemsFromKnownNotes(doc, 'findNote')).toHaveLength(7);
    const set = {
      kind: 'notes',
      noteType: 'findNote',
      items: [
        { id: '1', position: { string: 1, fret: 0 } },
        { id: '2', pitchClass: 7 },
      ],
    } as NotePracticeSet;
    const items = itemsFromNoteSet(set, doc);
    expect(items.map((i) => i.prompt)).toEqual(['G', 'A']);
    expect(items.find((i) => i.prompt === 'G')!.answerPositions).toEqual([{ string: 0, fret: 3 }]);
  });
});

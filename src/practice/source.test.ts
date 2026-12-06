import { describe, expect, it } from 'vitest';
import { createEmptyDocument } from '@/model/defaults';
import { testChord } from '@/store/testChords';
import { resolveSource } from './source';

const C = testChord('lib:C-maj', 0, 'maj', 'C');
const map = new Map([[C.id, C]]);

describe('resolveSource', () => {
  const doc = createEmptyDocument();
  doc.myChords = [{ chordId: C.id, status: 'learning', learnedAt: 'x' }];
  doc.knownNotes.positions = [{ string: 0, fret: 3 }];
  doc.practiceSets = [
    {
      id: 's1',
      kind: 'chords',
      title: 'Grade 1',
      orderMode: 'inOrder',
      items: [{ id: 'i', chordId: C.id, durationBars: 2 }],
      settings: doc.settings.defaultPractice,
      createdAt: 'x',
      updatedAt: 'x',
    },
    {
      id: 's2',
      kind: 'notes',
      noteType: 'findNote',
      title: 'Notes',
      orderMode: 'shuffle',
      items: [{ id: 'n', position: { string: 1, fret: 0 } }],
      settings: doc.settings.defaultPractice,
      createdAt: 'x',
      updatedAt: 'x',
    },
  ];

  it('resolves the built-in sources', () => {
    const chords = resolveSource('all-chords', doc, map)!;
    expect(chords).toMatchObject({ logId: 'all-chords', kind: 'chords', orderMode: 'random' });
    expect(chords.items).toHaveLength(1);
    expect('statusFilter' in chords.settings).toBe(false);
    const notes = resolveSource('all-notes', doc, map)!;
    expect(notes.items.map((i) => (i.kind === 'note' ? i.prompt : ''))).toEqual(['G']);
  });

  it('resolves sets', () => {
    const s = resolveSource('set:s1', doc, map)!;
    expect(s).toMatchObject({
      logId: 's1',
      title: 'Grade 1',
      orderMode: 'inOrder',
      durationBars: [2],
    });
    expect(resolveSource('set:s2', doc, map)!.items).toHaveLength(1);
  });

  it('returns null for unknown sources', () => {
    expect(resolveSource('set:nope', doc, map)).toBeNull();
    expect(resolveSource('xyz', doc, map)).toBeNull();
  });
});

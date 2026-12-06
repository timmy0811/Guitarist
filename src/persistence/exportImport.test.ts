import { describe, expect, it } from 'vitest';
import { createEmptyDocument } from '@/model/defaults';
import { DocumentError } from '@/model/migrations';
import type { AppDocument, Song } from '@/model/types';
import { serializeDocument } from './dataFile';
import { backupFileName, mergeById, mergeDocuments, parseImport } from './exportImport';

const song = (id: string, title: string, updatedAt: string): Song => ({
  id,
  title,
  url: 'https://x.y',
  chordIds: [],
  createdAt: '2026-01-01',
  updatedAt,
});

describe('export / import', () => {
  it('names backups by date', () => {
    expect(backupFileName(new Date(2026, 0, 5))).toBe('guitarist-backup-2026-01-05.json');
  });

  it('round-trips through serialize and parseImport', () => {
    const doc = { ...createEmptyDocument(), songs: [song('a', 'A', '2026-01-01')] };
    expect(parseImport(serializeDocument(doc))).toEqual(doc);
  });

  it('rejects invalid files with readable messages', () => {
    expect(() => parseImport('nope')).toThrow(DocumentError);
    expect(() => parseImport('nope')).toThrow(/valid JSON/);
    expect(() => parseImport('[1,2]')).toThrow(/not a Guitarist/);
  });
});

describe('merge', () => {
  it('keeps the newer entry on id collision, local wins ties', () => {
    const merged = mergeById(
      [
        song('a', 'local-old', '2026-01-01'),
        song('b', 'local-b', '2026-03-01'),
        song('t', 'local-tie', '2026-02-02'),
      ],
      [
        song('a', 'remote-new', '2026-02-01'),
        song('b', 'remote-old', '2026-01-01'),
        song('t', 'remote-tie', '2026-02-02'),
        song('c', 'remote-c', '2026-01-01'),
      ],
      (s) => s.updatedAt ?? s.createdAt,
    );
    expect(merged.map((s) => s.title)).toEqual(['remote-new', 'local-b', 'local-tie', 'remote-c']);
  });

  it('merges whole documents and keeps local settings', () => {
    const local: AppDocument = {
      ...createEmptyDocument(),
      myChords: [{ chordId: 'lib:C-maj', status: 'mastered', learnedAt: 'x' }],
      knownNotes: { positions: [{ string: 0, fret: 0 }] },
      songs: [song('a', 'A', '2026-01-01')],
    };
    local.settings.theme = 'dark';
    const incoming: AppDocument = {
      ...createEmptyDocument(),
      myChords: [
        { chordId: 'lib:C-maj', status: 'learning', learnedAt: 'y' },
        { chordId: 'lib:A-min', status: 'learning', learnedAt: 'y' },
      ],
      knownNotes: {
        positions: [
          { string: 0, fret: 0 },
          { string: 0, fret: 1 },
        ],
      },
      songs: [song('b', 'B', '2026-01-01')],
      practiceLog: [
        { id: 'l1', startedAt: 'x', durationSec: 1, setId: 'all-chords', bpm: 60, changes: 1 },
      ],
    };
    const m = mergeDocuments(local, incoming);
    expect(m.myChords).toEqual([
      { chordId: 'lib:C-maj', status: 'mastered', learnedAt: 'x' },
      { chordId: 'lib:A-min', status: 'learning', learnedAt: 'y' },
    ]);
    expect(m.knownNotes.positions).toHaveLength(2);
    expect(m.songs.map((s) => s.id)).toEqual(['a', 'b']);
    expect(m.practiceLog).toHaveLength(1);
    expect(m.settings.theme).toBe('dark');
  });
});

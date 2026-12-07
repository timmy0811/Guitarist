import { describe, expect, it } from 'vitest';
import { createEmptyDocument } from '@/model/defaults';
import type { AppDocument, Chord, LearningStatus } from '@/model/types';
import { weakChords } from './weak';

const NOW = Date.parse('2026-12-07T12:00:00Z');

function chord(id: string, difficulty?: 1 | 2 | 3 | 4 | 5): Chord {
  return {
    id,
    title: id,
    root: 0,
    type: 'maj',
    tuning: [40, 45, 50, 55, 59, 64],
    voicings: [],
    defaultVoicingId: 'v1',
    source: 'own',
    createdAt: '',
    ...(difficulty ? { difficulty } : {}),
  } as unknown as Chord;
}

function doc(entries: Array<[string, LearningStatus]>): AppDocument {
  const d = createEmptyDocument();
  d.myChords = entries.map(([chordId, status]) => ({ chordId, status, learnedAt: '' }));
  return d;
}

const ids = (d: AppDocument, map: Map<string, Chord>, count?: number) =>
  weakChords(d, map, NOW, count).map((w) => w.chordId);

describe('weakChords', () => {
  const map = new Map(['A', 'B', 'C', 'D'].map((id) => [id, chord(id)]));

  it('puts learning before comfortable before mastered', () => {
    const d = doc([
      ['A', 'mastered'],
      ['B', 'learning'],
      ['C', 'comfortable'],
    ]);
    expect(ids(d, map)).toEqual(['B', 'C', 'A']);
  });

  it('prefers chords practised less and longer ago', () => {
    const d = doc([
      ['A', 'learning'],
      ['B', 'learning'],
    ]);
    d.practiceLog = [1, 2, 3].map((i) => ({
      id: `l${i}`,
      startedAt: '2026-12-06T10:00:00Z',
      durationSec: 60,
      setId: 'all-chords',
      bpm: 60,
      changes: 4,
      chordIds: ['A'],
    }));
    expect(ids(d, map)).toEqual(['B', 'A']);
  });

  it('counts difficulty and limits the number', () => {
    const hard = new Map(map);
    hard.set('D', chord('D', 5));
    const d = doc([
      ['A', 'comfortable'],
      ['D', 'comfortable'],
      ['B', 'comfortable'],
    ]);
    expect(ids(d, hard, 2)).toEqual(['D', 'A']);
  });

  it('skips unknown chords', () => {
    expect(ids(doc([['Z', 'learning']]), map)).toEqual([]);
  });
});

import { describe, expect, it } from 'vitest';
import type { PracticeLogEntry, PracticeSet } from '@/model/types';
import { dayLabel, formatMinutes, practiceSummary, practiceTitle, startOfWeek } from './summary';

const entry = (startedAt: string, durationSec: number): PracticeLogEntry => ({
  id: startedAt,
  startedAt,
  durationSec,
  setId: 'all-chords',
  bpm: 60,
  changes: 10,
});

describe('practice summary', () => {
  // Wednesday 9 Dec 2026, 18:00 local time.
  const now = new Date(2026, 11, 9, 18, 0);
  const at = (d: number, h = 10) => new Date(2026, 11, d, h).toISOString();

  it('starts the week on Monday', () => {
    expect(startOfWeek(now)).toEqual(new Date(2026, 11, 7));
    expect(startOfWeek(new Date(2026, 11, 13, 23))).toEqual(new Date(2026, 11, 7));
    expect(startOfWeek(new Date(2026, 11, 7, 0, 5))).toEqual(new Date(2026, 11, 7));
  });

  it('adds up today, this week and in total', () => {
    const log = [entry(at(9), 600), entry(at(8), 300), entry(at(6), 1200), entry(at(1), 60)];
    const oneMinute = [{ id: 'o', chordA: 'a', chordB: 'b', date: at(9, 12), count: 30 }];
    const s = practiceSummary(log, oneMinute, now);
    expect(s.todayMin).toBe(11);
    expect(s.weekMin).toBe(16); // Sunday the 6th belongs to last week
    expect(s.weekSessions).toBe(2);
    expect(s.totalMin).toBe(37);
    expect(s.totalSessions).toBe(4);
    expect(s.streak).toBe(2);
    expect(s.last28Days).toBe(4);
  });

  it('is all zero without practice', () => {
    expect(practiceSummary([], [], now)).toMatchObject({ todayMin: 0, weekMin: 0, streak: 0 });
  });
});

describe('labels', () => {
  const now = new Date(2026, 11, 9, 18, 0);
  it('names today and yesterday', () => {
    expect(dayLabel(new Date(2026, 11, 9, 7).toISOString(), now)).toBe('Today');
    expect(dayLabel(new Date(2026, 11, 8, 23).toISOString(), now)).toBe('Yesterday');
    expect(dayLabel(new Date(2026, 11, 4, 12).toISOString(), now)).not.toMatch(/Today|Yesterday/);
  });

  it('formats minutes', () => {
    expect(formatMinutes(0)).toBe('0 min');
    expect(formatMinutes(0.2)).toBe('1 min');
    expect(formatMinutes(44.6)).toBe('45 min');
    expect(formatMinutes(65)).toBe('1 h 5 min');
    expect(formatMinutes(120)).toBe('2 h');
  });

  it('titles built-in and deleted sets', () => {
    const sets = [{ id: 's1', title: 'Grade 1' }] as PracticeSet[];
    expect(practiceTitle('weak-chords', sets)).toBe('Weak chords');
    expect(practiceTitle('s1', sets, 'Old')).toBe('Grade 1');
    expect(practiceTitle('gone', sets, 'Old')).toBe('Old');
    expect(practiceTitle('gone', sets)).toBe('Deleted set');
  });
});

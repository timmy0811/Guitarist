import { describe, expect, it } from 'vitest';
import type { PracticeLogEntry } from '@/model/types';
import {
  calendarWeeks,
  currentStreak,
  daysPracticedIn,
  localDay,
  practiceMinutesByDay,
} from './calendar';

const at = (y: number, m: number, d: number, h = 18) => new Date(y, m - 1, d, h).toISOString();
const entry = (startedAt: string, durationSec = 600): PracticeLogEntry => ({
  id: startedAt,
  startedAt,
  durationSec,
  setId: 's',
  bpm: 60,
  changes: 1,
});

describe('practice calendar', () => {
  const log = [
    entry(at(2026, 12, 7, 9), 300),
    entry(at(2026, 12, 6), 1200),
    entry(at(2026, 12, 6, 20), 1200),
    entry(at(2026, 12, 5)),
    entry(at(2026, 12, 1)),
  ];
  const days = practiceMinutesByDay(log, [
    { id: 'o', chordA: 'a', chordB: 'b', date: at(2026, 12, 3), count: 30 },
  ]);
  const today = new Date(2026, 11, 7, 21);

  it('sums minutes per local day, one-minute changes count one minute', () => {
    expect(days.get('2026-12-06')).toBe(40);
    expect(days.get('2026-12-03')).toBe(1);
    expect(localDay(new Date(2026, 0, 5))).toBe('2026-01-05');
  });

  it('counts the streak up to today, or yesterday if today is still empty', () => {
    expect(currentStreak(days, today)).toBe(3);
    expect(currentStreak(days, new Date(2026, 11, 8, 8))).toBe(3);
    expect(currentStreak(days, new Date(2026, 11, 10))).toBe(0);
  });

  it('counts practice days in a span', () => {
    expect(daysPracticedIn(days, today, 7)).toBe(5);
    expect(daysPracticedIn(days, today, 2)).toBe(2);
  });

  it('builds Monday-first weeks ending with the current week', () => {
    const weeks = calendarWeeks(days, today, 2);
    expect(weeks).toHaveLength(2);
    expect(weeks[1]![0]!.day).toBe('2026-12-07'); // Monday
    expect(weeks[1]![0]!.level).toBe(1);
    expect(weeks[0]![6]!.level).toBe(3); // Sunday 6th: 40 min
    expect(weeks[1]![1]!.future).toBe(true);
  });
});

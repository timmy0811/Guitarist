import type { OneMinuteResult, PracticeLogEntry, PracticeSet } from '@/model/types';
import { currentStreak, daysPracticedIn, localDay, practiceMinutesByDay } from './calendar';

/** Title of a log entry's practice: built-in sources, the set's current title, or the stored one. */
export function practiceTitle(
  setId: string,
  sets: readonly PracticeSet[],
  stored?: string,
): string {
  if (setId === 'all-chords') return 'All chords random';
  if (setId === 'weak-chords') return 'Weak chords';
  if (setId === 'all-notes') return 'All notes random';
  return sets.find((s) => s.id === setId)?.title ?? stored ?? 'Deleted set';
}

/** Monday 00:00 (local time) of the week containing `date`. */
export function startOfWeek(date: Date): Date {
  const d = new Date(date.getFullYear(), date.getMonth(), date.getDate());
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d;
}

export interface PracticeSummary {
  todayMin: number;
  weekMin: number;
  weekSessions: number;
  /** Days with practice among the last 28 days, today included. */
  last28Days: number;
  streak: number;
  totalMin: number;
  totalSessions: number;
}

/** Figures for the Home page. Sessions and one-minute changes both count as practice time. */
export function practiceSummary(
  log: readonly PracticeLogEntry[],
  oneMinute: readonly OneMinuteResult[],
  now: Date,
): PracticeSummary {
  const days = practiceMinutesByDay(log, oneMinute);
  const weekStart = localDay(startOfWeek(now));
  const today = localDay(now);
  let weekMin = 0;
  for (const [day, min] of days) if (day >= weekStart && day <= today) weekMin += min;
  const weekSessions = log.filter((e) => {
    const t = Date.parse(e.startedAt);
    if (Number.isNaN(t)) return false;
    const day = localDay(new Date(t));
    return day >= weekStart && day <= today;
  }).length;
  let totalMin = 0;
  for (const min of days.values()) totalMin += min;
  return {
    todayMin: days.get(today) ?? 0,
    weekMin,
    weekSessions,
    last28Days: daysPracticedIn(days, now, 28),
    streak: currentStreak(days, now),
    totalMin,
    totalSessions: log.length,
  };
}

const shortDayFmt = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

/** "Today", "Yesterday" or "Fri, 4 Dec" (local day of `iso`). */
export function dayLabel(iso: string, now: Date): string {
  const t = Date.parse(iso);
  if (Number.isNaN(t)) return '';
  const day = localDay(new Date(t));
  if (day === localDay(now)) return 'Today';
  const y = new Date(now);
  y.setDate(y.getDate() - 1);
  if (day === localDay(y)) return 'Yesterday';
  return shortDayFmt.format(new Date(t));
}

/** "45 min", "1 h 5 min", "12 h" – rounded to whole minutes, at least 1 min when > 0. */
export function formatMinutes(min: number): string {
  const m = min > 0 ? Math.max(1, Math.round(min)) : 0;
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  const rest = m % 60;
  return rest ? `${h} h ${rest} min` : `${h} h`;
}

export const RATING_LABEL = { 1: 'Hard', 2: 'OK', 3: 'Good' } as const;
/** Rating shown with the learning status colours (dot plus text, never colour alone). */
export const RATING_TONE = { 1: 'learning', 2: 'comfortable', 3: 'mastered' } as const;

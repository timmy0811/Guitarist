import type { OneMinuteResult, PracticeLogEntry } from '@/model/types';

/** Local calendar day "YYYY-MM-DD" (practice days follow the user's clock, not UTC). */
export function localDay(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function addDays(date: Date, n: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + n);
  return d;
}

/** Practice minutes per local day: sessions plus one-minute changes (FR-ST-04). */
export function practiceMinutesByDay(
  log: readonly PracticeLogEntry[],
  oneMinute: readonly OneMinuteResult[] = [],
): Map<string, number> {
  const out = new Map<string, number>();
  const add = (iso: string, minutes: number) => {
    const t = Date.parse(iso);
    if (Number.isNaN(t)) return;
    const day = localDay(new Date(t));
    out.set(day, (out.get(day) ?? 0) + minutes);
  };
  for (const e of log) add(e.startedAt, e.durationSec / 60);
  for (const r of oneMinute) add(r.date, 1);
  return out;
}

/**
 * Days in a row with practice, ending today – or yesterday if today has no practice yet, so the
 * count doesn't drop to zero in the morning.
 */
export function currentStreak(days: ReadonlyMap<string, number>, today: Date): number {
  let cursor = days.has(localDay(today)) ? today : addDays(today, -1);
  let n = 0;
  while (days.has(localDay(cursor))) {
    n++;
    cursor = addDays(cursor, -1);
  }
  return n;
}

/** Days with practice among the last `span` days including today. */
export function daysPracticedIn(
  days: ReadonlyMap<string, number>,
  today: Date,
  span: number,
): number {
  let n = 0;
  for (let i = 0; i < span; i++) if (days.has(localDay(addDays(today, -i)))) n++;
  return n;
}

export interface CalendarCell {
  day: string;
  minutes: number;
  /** 0 none, 1 < 10 min, 2 < 30 min, 3 ≥ 30 min. */
  level: 0 | 1 | 2 | 3;
  future: boolean;
}

/** `weeks` columns of Monday → Sunday, the last column containing today. */
export function calendarWeeks(
  days: ReadonlyMap<string, number>,
  today: Date,
  weeks = 12,
): CalendarCell[][] {
  const weekday = (today.getDay() + 6) % 7; // Monday = 0
  const start = addDays(today, -weekday - 7 * (weeks - 1));
  const todayKey = localDay(today);
  const out: CalendarCell[][] = [];
  for (let w = 0; w < weeks; w++) {
    const col: CalendarCell[] = [];
    for (let d = 0; d < 7; d++) {
      const date = addDays(start, w * 7 + d);
      const day = localDay(date);
      const minutes = days.get(day) ?? 0;
      const level = minutes <= 0 ? 0 : minutes < 10 ? 1 : minutes < 30 ? 2 : 3;
      col.push({ day, minutes, level, future: day > todayKey });
    }
    out.push(col);
  }
  return out;
}

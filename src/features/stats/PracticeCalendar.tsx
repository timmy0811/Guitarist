import { useMemo } from 'react';
import { useStore } from '@/store';
import { calendarWeeks, currentStreak, daysPracticedIn, practiceMinutesByDay } from './calendar';
import styles from './Stats.module.css';

const dayFmt = new Intl.DateTimeFormat(undefined, {
  weekday: 'short',
  day: 'numeric',
  month: 'short',
});

/** FR-ST-04: the last 12 weeks, one square per day; darker = more minutes. */
export function PracticeCalendar() {
  const log = useStore((s) => s.doc.practiceLog);
  const oneMinute = useStore((s) => s.doc.oneMinuteResults);
  const { weeks, streak, last28, any } = useMemo(() => {
    const days = practiceMinutesByDay(log, oneMinute);
    const now = new Date();
    return {
      any: days.size > 0,
      weeks: calendarWeeks(days, now, 12),
      streak: currentStreak(days, now),
      last28: daysPracticedIn(days, now, 28),
    };
  }, [log, oneMinute]);
  if (!any) return null;

  return (
    <section className={styles.calendar} aria-labelledby="calendar-title">
      <h2 id="calendar-title" className="visually-hidden">
        Practice calendar
      </h2>
      <p className={styles.muted} data-testid="calendar-summary">
        Practised on {last28} {last28 === 1 ? 'day' : 'days'} in the last 4 weeks
        {streak >= 2 ? ` · ${streak} days in a row` : ''}
      </p>
      <div className={styles.calendarGrid} role="list" aria-label="Last 12 weeks">
        {weeks.flat().map((c) => {
          const label = `${dayFmt.format(new Date(`${c.day}T12:00:00`))}: ${
            c.minutes > 0 ? `${Math.max(1, Math.round(c.minutes))} min` : 'no practice'
          }`;
          return (
            <span
              key={c.day}
              role="listitem"
              className={styles.cell}
              data-level={c.level}
              data-future={c.future}
              title={c.future ? undefined : label}
              aria-label={c.future ? undefined : label}
              aria-hidden={c.future || undefined}
            />
          );
        })}
      </div>
      <div className={styles.legend} aria-hidden="true">
        <span>Less</span>
        {[0, 1, 2, 3].map((l) => (
          <span key={l} className={styles.cell} data-level={l} />
        ))}
        <span>More</span>
      </div>
    </section>
  );
}

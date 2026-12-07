import { useMemo } from 'react';
import { useStore } from '@/store';
import { currentStreak, localDay, practiceMinutesByDay } from './calendar';
import styles from './Stats.module.css';

/**
 * Practice page line: today's minutes against the daily goal (FR-ST-05) and the current run of
 * practice days (FR-ST-04). Only says positive things; nothing is shown when there is nothing yet.
 */
export function TodaySummary() {
  const log = useStore((s) => s.doc.practiceLog);
  const oneMinute = useStore((s) => s.doc.oneMinuteResults);
  const goal = useStore((s) => s.doc.settings.dailyGoalMinutes);
  const { today, streak } = useMemo(() => {
    const days = practiceMinutesByDay(log, oneMinute);
    const now = new Date();
    return { today: days.get(localDay(now)) ?? 0, streak: currentStreak(days, now) };
  }, [log, oneMinute]);
  const minutes = Math.round(today);
  if (goal <= 0 && streak < 2) return null;
  const reached = goal > 0 && minutes >= goal;
  return (
    <div className={styles.today} data-testid="today-summary">
      {goal > 0 ? (
        <div className={styles.goal}>
          <span>
            {reached ? (
              <>
                Daily goal reached · <strong>{minutes} min</strong> today
              </>
            ) : (
              <>
                Today <strong>{minutes}</strong> of {goal} min
              </>
            )}
          </span>
          <span
            className={styles.goalBar}
            role="progressbar"
            aria-label="Daily goal"
            aria-valuemin={0}
            aria-valuemax={goal}
            aria-valuenow={Math.min(goal, minutes)}
          >
            <span
              className={reached ? styles.goalDone : undefined}
              style={{ width: `${Math.min(100, (minutes / goal) * 100)}%` }}
            />
          </span>
        </div>
      ) : null}
      {streak >= 2 ? <span className={styles.streak}>{streak} days in a row</span> : null}
    </div>
  );
}

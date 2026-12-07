import { useMemo } from 'react';
import { useStore } from '@/store';
import { EmptyState, PageHeader, cx } from '@/ui';
import statusStyles from '@/features/status/Status.module.css';
import { localDay } from './calendar';
import { PracticeCalendar } from './PracticeCalendar';
import styles from './Stats.module.css';
import { RATING_LABEL, RATING_TONE, dayLabel, formatMinutes, practiceTitle } from './summary';

function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const timeFmt = new Intl.DateTimeFormat(undefined, { timeStyle: 'short' });
const yearFmt = new Intl.DateTimeFormat(undefined, { year: 'numeric' });

/** Practice log (FR-ST-01): newest first, grouped by day with the day's total. */
export function PracticeLogPage() {
  const log = useStore((s) => s.doc.practiceLog);
  const sets = useStore((s) => s.doc.practiceSets);
  const days = useMemo(() => {
    const sorted = [...log].sort((a, b) => b.startedAt.localeCompare(a.startedAt));
    const out: { day: string; label: string; totalSec: number; entries: typeof log }[] = [];
    const now = new Date();
    const thisYear = yearFmt.format(now);
    for (const e of sorted) {
      const t = new Date(e.startedAt);
      const day = localDay(t);
      let group = out[out.length - 1];
      if (!group || group.day !== day) {
        const year = yearFmt.format(t);
        const label = dayLabel(e.startedAt, now) + (year !== thisYear ? ` ${year}` : '');
        group = { day, label, totalSec: 0, entries: [] };
        out.push(group);
      }
      group.totalSec += e.durationSec;
      group.entries.push(e);
    }
    return out;
  }, [log]);
  const totalMin = log.reduce((sum, e) => sum + e.durationSec, 0) / 60;

  return (
    <>
      <PageHeader title="Practice log" back="/practice" />
      <PracticeCalendar />
      {days.length === 0 ? (
        <EmptyState message="No sessions yet." />
      ) : (
        <div className={styles.page}>
          <p className={styles.muted}>
            {log.length} {log.length === 1 ? 'session' : 'sessions'} · {formatMinutes(totalMin)} in
            total · on {days.length} {days.length === 1 ? 'day' : 'days'}
          </p>
          <div className={styles.tableWrap}>
            <table className={styles.table} aria-label="Practice sessions">
              <thead>
                <tr>
                  <th scope="col">Time</th>
                  <th scope="col">Practice</th>
                  <th scope="col">Duration</th>
                  <th scope="col">Tempo</th>
                  <th scope="col">Changes</th>
                  <th scope="col">Rating</th>
                </tr>
              </thead>
              {days.map((d) => (
                <tbody key={d.day}>
                  <tr className={styles.dayRow}>
                    <th scope="rowgroup" colSpan={6}>
                      <span>{d.label}</span>
                      <span className={styles.dayTotal}>{formatMinutes(d.totalSec / 60)}</span>
                    </th>
                  </tr>
                  {d.entries.map((e) => (
                    <tr key={e.id}>
                      <td className={styles.muted}>{timeFmt.format(new Date(e.startedAt))}</td>
                      <td className={styles.practiceCell}>
                        {practiceTitle(e.setId, sets, e.title)}
                      </td>
                      <td>{formatDuration(e.durationSec)}</td>
                      <td>{e.bpm} BPM</td>
                      <td>{e.changes}</td>
                      <td>
                        {e.rating ? (
                          <span className={styles.rating}>
                            <span
                              className={cx(statusStyles.dot, statusStyles[RATING_TONE[e.rating]])}
                            />
                            {RATING_LABEL[e.rating]}
                          </span>
                        ) : (
                          <span className={styles.muted}>–</span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              ))}
            </table>
          </div>
        </div>
      )}
    </>
  );
}

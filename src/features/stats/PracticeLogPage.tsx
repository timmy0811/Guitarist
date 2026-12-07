import { useMemo } from 'react';
import { useStore } from '@/store';
import { EmptyState, PageHeader } from '@/ui';
import { PracticeCalendar } from './PracticeCalendar';
import styles from './Stats.module.css';

const RATING = { 1: 'Hard', 2: 'OK', 3: 'Good' } as const;

function formatDuration(sec: number) {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

const dateFmt = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium', timeStyle: 'short' });

/** Practice log (FR-ST-01): newest first. */
export function PracticeLogPage() {
  const log = useStore((s) => s.doc.practiceLog);
  const sets = useStore((s) => s.doc.practiceSets);
  const rows = useMemo(
    () => [...log].sort((a, b) => b.startedAt.localeCompare(a.startedAt)),
    [log],
  );
  const titleOf = (setId: string, stored?: string) =>
    setId === 'all-chords'
      ? 'All chords random'
      : setId === 'weak-chords'
        ? 'Weak chords'
        : setId === 'all-notes'
          ? 'All notes random'
          : (sets.find((s) => s.id === setId)?.title ?? stored ?? 'Deleted set');
  const totalMin = Math.round(log.reduce((sum, e) => sum + e.durationSec, 0) / 60);

  return (
    <>
      <PageHeader title="Practice log" back="/practice" />
      <PracticeCalendar />
      {rows.length === 0 ? (
        <EmptyState message="No sessions yet." />
      ) : (
        <div className={styles.page}>
          <p className={styles.muted}>
            {rows.length} {rows.length === 1 ? 'session' : 'sessions'} · {totalMin} min in total
          </p>
          <div className={styles.tableWrap}>
            <table className={styles.table} aria-label="Practice sessions">
              <thead>
                <tr>
                  <th scope="col">Date</th>
                  <th scope="col">Practice</th>
                  <th scope="col">Duration</th>
                  <th scope="col">Tempo</th>
                  <th scope="col">Changes</th>
                  <th scope="col">Rating</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((e) => (
                  <tr key={e.id}>
                    <td>{dateFmt.format(new Date(e.startedAt))}</td>
                    <td>{titleOf(e.setId, e.title)}</td>
                    <td>{formatDuration(e.durationSec)}</td>
                    <td>{e.bpm} BPM</td>
                    <td>{e.changes}</td>
                    <td>{e.rating ? RATING[e.rating] : '–'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}

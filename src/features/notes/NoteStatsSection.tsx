import { useStore, useActions } from '@/store';
import { formatPitchClass } from '@/theory/notes';
import { Button } from '@/ui';
import { noteStatRows } from './noteStats';
import styles from './Notes.module.css';

/** FR-NT-10: self-check results per note, weakest first. */
export function NoteStatsSection() {
  const stats = useStore((s) => s.doc.noteStats);
  const actions = useActions();
  const rows = noteStatRows(stats);
  if (!rows.length) return null;
  return (
    <section className={styles.stats} aria-labelledby="note-stats">
      <div className={styles.statsHead}>
        <h2 id="note-stats">Self-check</h2>
        <Button size="sm" variant="ghost" onClick={actions.resetNoteStats}>
          Reset
        </Button>
      </div>
      <table className={styles.statsTable}>
        <thead>
          <tr>
            <th scope="col">Note</th>
            <th scope="col">Got it</th>
            <th scope="col">Missed</th>
            <th scope="col">Rate</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.pitchClass}>
              <th scope="row">{formatPitchClass(r.pitchClass)}</th>
              <td>{r.got}</td>
              <td>{r.missed}</td>
              <td>{Math.round(r.rate * 100)} %</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

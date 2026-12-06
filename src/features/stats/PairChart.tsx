import { chartPoints } from './stats';
import styles from './Stats.module.css';

/** Small line chart of one-minute-change counts, oldest → newest (plain SVG). */
export function PairChart({ counts, label }: { counts: number[]; label: string }) {
  const W = 240;
  const H = 64;
  const pts = chartPoints(counts, W, H, 6);
  const max = Math.max(...counts);
  return (
    <svg
      className={styles.chart}
      viewBox={`0 0 ${W} ${H}`}
      role="img"
      aria-label={`${label}: ${counts.join(', ')} changes, oldest first. Best ${max}.`}
    >
      <line className={styles.axis} x1={6} y1={H - 6} x2={W - 6} y2={H - 6} />
      {pts.length > 1 ? (
        <polyline className={styles.line} points={pts.map(([x, y]) => `${x},${y}`).join(' ')} />
      ) : null}
      {pts.map(([x, y], i) => (
        <circle key={i} className={styles.point} cx={x} cy={y} r={2.5} />
      ))}
    </svg>
  );
}

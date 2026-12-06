import { cx } from '@/ui';
import styles from './BeatIndicator.module.css';

/** One dot per beat; the current beat is filled, beat 1 is larger. Works with sound off. */
export function BeatIndicator({
  beatsPerBar,
  current,
  large,
}: {
  beatsPerBar: number;
  /** 0-based beat in bar, or -1 when stopped. */
  current: number;
  large?: boolean;
}) {
  return (
    <span
      className={cx(styles.row, large && styles.large)}
      role="img"
      aria-label={
        current >= 0 ? `Beat ${current + 1} of ${beatsPerBar}` : `${beatsPerBar} beats per bar`
      }
    >
      {Array.from({ length: beatsPerBar }, (_, i) => (
        <span
          key={i}
          className={cx(styles.dot, i === 0 && styles.first, i === current && styles.on)}
        />
      ))}
    </span>
  );
}

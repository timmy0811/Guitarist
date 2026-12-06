import type { LearningStatus } from '@/model/types';
import { cx } from '@/ui';
import { STATUS_LABEL } from './status';
import styles from './Status.module.css';

/** Coloured dot plus text label – colour is never the only signal. */
export function StatusBadge({ status, className }: { status: LearningStatus; className?: string }) {
  return (
    <span className={cx(styles.badge, styles[status], className)}>
      <span className={styles.dot} aria-hidden="true" />
      {STATUS_LABEL[status]}
    </span>
  );
}

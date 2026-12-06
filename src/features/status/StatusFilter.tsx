import type { LearningStatus } from '@/model/types';
import { Chip } from '@/ui';
import { STATUSES, STATUS_LABEL, toggleStatus } from './status';
import styles from './Status.module.css';

/** Multi-select status chips; nothing selected means all statuses. */
export function StatusFilter({
  value,
  onChange,
  label = 'Status',
}: {
  value: LearningStatus[];
  onChange: (value: LearningStatus[]) => void;
  label?: string;
}) {
  return (
    <div className={styles.filter} role="group" aria-label={label}>
      <span className={styles.filterLabel} aria-hidden="true">
        {label}
      </span>
      {STATUSES.map((s) => (
        <Chip key={s} selected={value.includes(s)} onClick={() => onChange(toggleStatus(value, s))}>
          <span className={`${styles.dot} ${styles[s]}`} aria-hidden="true" />
          {STATUS_LABEL[s]}
        </Chip>
      ))}
    </div>
  );
}

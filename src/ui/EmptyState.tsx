import type { ReactNode } from 'react';
import styles from './Misc.module.css';

/** One short sentence plus the relevant action (§4 copy rules). */
export function EmptyState({ message, action }: { message: string; action?: ReactNode }) {
  return (
    <div className={styles.empty}>
      <p>{message}</p>
      {action}
    </div>
  );
}

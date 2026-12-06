import type { ReactNode } from 'react';
import styles from './Misc.module.css';

export function PageHeader({ title, actions }: { title: string; actions?: ReactNode }) {
  return (
    <header className={styles.pageHeader}>
      <h1>{title}</h1>
      {actions ? <div className={styles.pageActions}>{actions}</div> : null}
    </header>
  );
}

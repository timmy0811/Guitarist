import { ArrowLeft } from 'lucide-react';
import type { ReactNode } from 'react';
import { useNavigate } from 'react-router';
import { IconButton } from './Button';
import styles from './Misc.module.css';

/** True when the router has an earlier entry in this tab to go back to. */
function canGoBack(): boolean {
  const state = window.history.state as { idx?: number } | null;
  return (state?.idx ?? 0) > 0;
}

export function PageHeader({
  title,
  actions,
  back,
}: {
  title: string;
  actions?: ReactNode;
  /** Shows a back arrow. Goes to the previous page, or to this path when there is none. */
  back?: string;
}) {
  return (
    <header className={styles.pageHeader}>
      <div className={styles.pageTitle}>
        {back ? <BackButton fallback={back} /> : null}
        <h1>{title}</h1>
      </div>
      {actions ? <div className={styles.pageActions}>{actions}</div> : null}
    </header>
  );
}

function BackButton({ fallback }: { fallback: string }) {
  const navigate = useNavigate();
  return (
    <IconButton
      aria-label="Back"
      icon={<ArrowLeft size={20} strokeWidth={1.75} />}
      onClick={() => (canGoBack() ? navigate(-1) : navigate(fallback))}
    />
  );
}

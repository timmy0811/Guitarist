import { X } from 'lucide-react';
import { useEffect } from 'react';
import styles from './Toast.module.css';
import { useToastStore, type ToastItem } from './toastStore';

function ToastView({ toast }: { toast: ToastItem }) {
  const dismiss = useToastStore((s) => s.dismiss);
  useEffect(() => {
    const t = window.setTimeout(() => dismiss(toast.id), toast.durationMs);
    return () => window.clearTimeout(t);
  }, [toast.id, toast.durationMs, dismiss]);
  return (
    <div className={styles.toast} role="status">
      <span>{toast.message}</span>
      {toast.action ? (
        <button
          type="button"
          className={styles.action}
          onClick={() => {
            toast.action?.onClick();
            dismiss(toast.id);
          }}
        >
          {toast.action.label}
        </button>
      ) : null}
      <button
        type="button"
        className={styles.close}
        aria-label="Dismiss"
        onClick={() => dismiss(toast.id)}
      >
        <X size={16} strokeWidth={1.75} />
      </button>
    </div>
  );
}

/** Mount once near the app root. */
export function ToastRegion() {
  const toasts = useToastStore((s) => s.toasts);
  return (
    <div className={styles.region} aria-live="polite">
      {toasts.map((t) => (
        <ToastView key={t.id} toast={t} />
      ))}
    </div>
  );
}

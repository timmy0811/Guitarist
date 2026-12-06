import { X } from 'lucide-react';
import type { ReactNode } from 'react';
import styles from './Misc.module.css';
import { cx } from './cx';

export interface ChipProps {
  children: ReactNode;
  /** Makes the chip a toggle button. */
  selected?: boolean;
  onClick?: () => void;
  onRemove?: () => void;
  removeLabel?: string;
  className?: string;
  title?: string;
}

export function Chip({
  children,
  selected,
  onClick,
  onRemove,
  removeLabel,
  className,
  title,
}: ChipProps) {
  if (onClick) {
    return (
      <button
        type="button"
        className={cx(styles.chip, className)}
        aria-pressed={selected}
        onClick={onClick}
        title={title}
      >
        {children}
      </button>
    );
  }
  return (
    <span className={cx(styles.chip, onRemove && styles.chipRemovable, className)} title={title}>
      {children}
      {onRemove ? (
        <button
          type="button"
          className={styles.chipRemove}
          aria-label={removeLabel ?? 'Remove'}
          onClick={onRemove}
        >
          <X size={14} strokeWidth={1.75} />
        </button>
      ) : null}
    </span>
  );
}

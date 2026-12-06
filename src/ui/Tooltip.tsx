import { useId, type ReactElement } from 'react';
import styles from './Misc.module.css';

/**
 * Shows a short text on hover and keyboard focus. The child should be focusable;
 * the text is exposed as its accessible description.
 */
export function Tooltip({ text, children }: { text: string; children: ReactElement }) {
  const id = useId();
  return (
    <span className={styles.tooltipWrap} aria-describedby={id}>
      {children}
      <span role="tooltip" id={id} className={styles.tooltip}>
        {text}
      </span>
    </span>
  );
}

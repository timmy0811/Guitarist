import { useEffect, useId, useState, type KeyboardEvent } from 'react';
import fieldStyles from './Field.module.css';
import styles from './NumberStepper.module.css';
import { clamp } from './clamp';
import { cx } from './cx';

export interface NumberStepperProps {
  label: string;
  hideLabel?: boolean;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  /** Step for the inner −/+ buttons and arrow keys. */
  step?: number;
  /** Optional larger step, shown as outer buttons (e.g. ±5 for BPM) and used with Shift+arrow. */
  bigStep?: number;
  className?: string;
  suffix?: string;
}

export function NumberStepper({
  label,
  hideLabel,
  value,
  onChange,
  min,
  max,
  step = 1,
  bigStep,
  className,
  suffix,
}: NumberStepperProps) {
  const id = useId();
  const [draft, setDraft] = useState(String(value));

  useEffect(() => setDraft(String(value)), [value]);

  const set = (v: number) => {
    const next = clamp(Math.round(v), min, max);
    setDraft(String(next));
    if (next !== value) onChange(next);
  };

  const commitDraft = () => {
    const parsed = Number.parseInt(draft, 10);
    if (Number.isNaN(parsed)) setDraft(String(value));
    else set(parsed);
  };

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    const s = e.shiftKey && bigStep ? bigStep : step;
    if (e.key === 'ArrowUp') {
      e.preventDefault();
      set(value + s);
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      set(value - s);
    } else if (e.key === 'Enter') {
      commitDraft();
    }
  };

  return (
    <div className={cx(fieldStyles.field, className)}>
      <label htmlFor={id} className={cx(fieldStyles.label, hideLabel && 'visually-hidden')}>
        {label}
      </label>
      <div className={styles.row}>
        {bigStep ? (
          <button
            type="button"
            className={cx(styles.btn, styles.small)}
            onClick={() => set(value - bigStep)}
            disabled={value <= min}
            aria-label={`Decrease ${label} by ${bigStep}`}
          >
            −{bigStep}
          </button>
        ) : null}
        <button
          type="button"
          className={styles.btn}
          onClick={() => set(value - step)}
          disabled={value <= min}
          aria-label={`Decrease ${label}`}
        >
          −
        </button>
        <input
          id={id}
          className={styles.input}
          type="number"
          inputMode="numeric"
          min={min}
          max={max}
          step={step}
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onBlur={commitDraft}
          onKeyDown={onKeyDown}
          aria-describedby={suffix ? `${id}-suffix` : undefined}
        />
        <button
          type="button"
          className={styles.btn}
          onClick={() => set(value + step)}
          disabled={value >= max}
          aria-label={`Increase ${label}`}
        >
          +
        </button>
        {bigStep ? (
          <button
            type="button"
            className={cx(styles.btn, styles.small)}
            onClick={() => set(value + bigStep)}
            disabled={value >= max}
            aria-label={`Increase ${label} by ${bigStep}`}
          >
            +{bigStep}
          </button>
        ) : null}
      </div>
      {suffix ? (
        <span id={`${id}-suffix`} className="visually-hidden">
          {suffix}
        </span>
      ) : null}
    </div>
  );
}

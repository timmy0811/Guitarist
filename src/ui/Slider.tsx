import { useId } from 'react';
import fieldStyles from './Field.module.css';
import styles from './Slider.module.css';
import { cx } from './cx';

export interface SliderProps {
  label: string;
  hideLabel?: boolean;
  value: number;
  onChange: (value: number) => void;
  min: number;
  max: number;
  step?: number;
  valueText?: string;
  className?: string;
}

export function Slider({
  label,
  hideLabel,
  value,
  onChange,
  min,
  max,
  step = 1,
  valueText,
  className,
}: SliderProps) {
  const id = useId();
  return (
    <div className={cx(fieldStyles.field, className)}>
      <label htmlFor={id} className={cx(fieldStyles.label, hideLabel && 'visually-hidden')}>
        {label}
      </label>
      <input
        id={id}
        type="range"
        className={styles.slider}
        min={min}
        max={max}
        step={step}
        value={value}
        aria-valuetext={valueText}
        onChange={(e) => onChange(Number(e.target.value))}
      />
    </div>
  );
}

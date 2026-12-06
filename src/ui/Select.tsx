import { ChevronDown } from 'lucide-react';
import { useId, type SelectHTMLAttributes } from 'react';
import styles from './Field.module.css';
import { cx } from './cx';

export interface SelectOption<V extends string> {
  value: V;
  label: string;
}

export interface SelectProps<V extends string> extends Omit<
  SelectHTMLAttributes<HTMLSelectElement>,
  'onChange' | 'value'
> {
  label: string;
  hideLabel?: boolean;
  options: ReadonlyArray<SelectOption<V>>;
  value: V;
  onChange: (value: V) => void;
}

export function Select<V extends string>({
  label,
  hideLabel,
  options,
  value,
  onChange,
  className,
  id,
  ...rest
}: SelectProps<V>) {
  const autoId = useId();
  const selectId = id ?? autoId;
  return (
    <div className={cx(styles.field, className)}>
      <label htmlFor={selectId} className={cx(styles.label, hideLabel && 'visually-hidden')}>
        {label}
      </label>
      <div className={styles.selectWrap}>
        <select
          id={selectId}
          className={cx(styles.input, styles.select)}
          value={value}
          onChange={(e) => onChange(e.target.value as V)}
          {...rest}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown size={16} strokeWidth={1.75} className={styles.chevron} aria-hidden="true" />
      </div>
    </div>
  );
}

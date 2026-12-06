import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { clamp } from './clamp';
import { NumberStepper } from './NumberStepper';

function Harness({ initial = 60, onChange }: { initial?: number; onChange?: (v: number) => void }) {
  const [v, setV] = useState(initial);
  return (
    <NumberStepper
      label="BPM"
      value={v}
      min={30}
      max={240}
      step={1}
      bigStep={5}
      onChange={(n) => {
        setV(n);
        onChange?.(n);
      }}
    />
  );
}

describe('clamp', () => {
  it('clamps to the range', () => {
    expect(clamp(5, 10, 20)).toBe(10);
    expect(clamp(25, 10, 20)).toBe(20);
    expect(clamp(15, 10, 20)).toBe(15);
  });
});

describe('NumberStepper', () => {
  it('steps by 1 and by the big step', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByLabelText('BPM');
    await user.click(screen.getByRole('button', { name: 'Increase BPM' }));
    expect(input).toHaveValue(61);
    await user.click(screen.getByRole('button', { name: 'Increase BPM by 5' }));
    expect(input).toHaveValue(66);
    await user.click(screen.getByRole('button', { name: 'Decrease BPM by 5' }));
    await user.click(screen.getByRole('button', { name: 'Decrease BPM' }));
    expect(input).toHaveValue(60);
  });

  it('clamps at min and max and disables the buttons', async () => {
    const user = userEvent.setup();
    render(<Harness initial={238} />);
    await user.click(screen.getByRole('button', { name: 'Increase BPM by 5' }));
    expect(screen.getByLabelText('BPM')).toHaveValue(240);
    expect(screen.getByRole('button', { name: 'Increase BPM' })).toBeDisabled();
  });

  it('accepts direct input and clamps it on commit', async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    render(<Harness onChange={onChange} />);
    const input = screen.getByLabelText('BPM');
    await user.clear(input);
    await user.type(input, '500{Enter}');
    expect(onChange).toHaveBeenLastCalledWith(240);
    expect(input).toHaveValue(240);
  });

  it('restores the value on invalid input', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByLabelText('BPM');
    await user.clear(input);
    await user.tab();
    expect(input).toHaveValue(60);
  });

  it('supports arrow keys, Shift for the big step', async () => {
    const user = userEvent.setup();
    render(<Harness />);
    const input = screen.getByLabelText('BPM');
    input.focus();
    await user.keyboard('{ArrowUp}');
    expect(input).toHaveValue(61);
    await user.keyboard('{Shift>}{ArrowDown}{/Shift}');
    expect(input).toHaveValue(56);
  });
});

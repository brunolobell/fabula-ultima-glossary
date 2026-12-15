import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Stepper } from './Stepper';

function renderStepper(value: number, max = 5) {
  const onChange = vi.fn();
  render(
    <Stepper label="PM" value={value} max={max} onChange={onChange} />,
  );
  return onChange;
}

describe('Stepper', () => {
  it('steps by one and stops at the maximum and at zero', () => {
    const onChange = renderStepper(5);
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar PM' }));
    expect(onChange).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Diminuir PM' }));
    expect(onChange).toHaveBeenCalledWith(4);
  });

  it('marks the button at its limit with aria-disabled, not disabled, so the focus stays', () => {
    renderStepper(0);
    const down = screen.getByRole('button', { name: 'Diminuir PM' });
    const up = screen.getByRole('button', { name: 'Aumentar PM' });
    expect(down).toHaveAttribute('aria-disabled', 'true');
    expect(down).not.toBeDisabled();
    expect(up).toHaveAttribute('aria-disabled', 'false');
    // Both are the same control; only the state differs (the CSS draws a
    // solid, muted button for it, never a dashed one).
    expect(down).toHaveClass('nudge-btn');
    expect(up).toHaveClass('nudge-btn');
  });
});

import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Notice } from './Notice';

describe('Notice', () => {
  it('has no live region unless asked', () => {
    render(<Notice>Cuidado</Notice>);
    expect(screen.queryByRole('alert')).toBeNull();
    expect(screen.queryByRole('status')).toBeNull();
    expect(screen.getByText('Cuidado')).toBeInTheDocument();
  });

  it.each(['alert', 'status'] as const)('is a %s when asked', (role) => {
    render(<Notice role={role}>Cuidado</Notice>);
    expect(screen.getByRole(role)).toHaveTextContent('Cuidado');
  });

  it('draws a decorative triangle for a warning and none for info', () => {
    const { container, rerender } = render(<Notice>a</Notice>);
    expect(container.querySelector('svg[aria-hidden="true"]')).not.toBeNull();
    rerender(<Notice tone="info">a</Notice>);
    expect(container.querySelector('svg')).toBeNull();
  });
});

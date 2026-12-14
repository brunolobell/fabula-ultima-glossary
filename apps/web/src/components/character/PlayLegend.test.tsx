import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { PlayLegend } from './PlayLegend';

describe('PlayLegend', () => {
  it('is a closed Legenda that names the short words of the Mesa', () => {
    render(<PlayLegend />);
    const legend = screen.getByText('Legenda').closest('details')!;
    expect(legend).not.toHaveAttribute('open');
    const terms = within(legend)
      .getAllByRole('term')
      .map((t) => t.textContent);
    expect(terms).toEqual(['Nv', 'Def.M', 'Crise', 'RS', 'IM', 'AB', 'VU']);
  });

  it('uses the book words for the four Affinities', () => {
    render(<PlayLegend />);
    for (const word of ['Resistente', 'Imune', 'Absorve', 'Vulnerável']) {
      expect(screen.getByText(word)).toBeInTheDocument();
    }
    expect(
      screen.getByText(/perde metade dos PV desse tipo/),
    ).toBeInTheDocument();
    expect(screen.getByText(/Defesa Mágica/)).toBeInTheDocument();
  });
});

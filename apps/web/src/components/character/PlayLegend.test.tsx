import { fireEvent, render, screen, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LEGEND_STORAGE_KEY, PlayLegend } from './PlayLegend';

const SUMMARY = 'O que significam as siglas e os estados';
const legend = () => screen.getByText(SUMMARY).closest('details')!;

/** jsdom does not fire `toggle` on a click, so the test fires it. */
const toggle = (open: boolean) => {
  legend().open = open;
  fireEvent(legend(), new Event('toggle'));
};

beforeEach(() => localStorage.clear());

describe('PlayLegend', () => {
  it('says what it opens instead of listing the short words', () => {
    render(<PlayLegend />);
    expect(screen.getByText(SUMMARY)).toBeVisible();
    expect(screen.queryByText('Legenda')).toBeNull();
    expect(screen.queryByText(/Nv, /)).toBeNull();
  });

  it('names the short words of the sheet', () => {
    render(<PlayLegend />);
    const terms = within(legend())
      .getAllByRole('term')
      .map((t) => t.textContent);
    expect(terms).toEqual([
      'Nv',
      'PV',
      'PM',
      'PI',
      'Def.M',
      'Iniciativa',
      'Crise',
      'RS',
      'IM',
      'AB',
      'VU',
    ]);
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

  it('starts open until the Reader closes it, and remembers that', () => {
    const first = render(<PlayLegend />);
    expect(legend()).toHaveAttribute('open');
    toggle(false);
    expect(localStorage.getItem(LEGEND_STORAGE_KEY)).toBe('fechada');
    first.unmount();
    render(<PlayLegend />);
    expect(legend()).not.toHaveAttribute('open');
  });

  it('opens by default again once the Reader reopens it', () => {
    localStorage.setItem(LEGEND_STORAGE_KEY, 'fechada');
    const first = render(<PlayLegend />);
    expect(legend()).not.toHaveAttribute('open');
    toggle(true);
    expect(localStorage.getItem(LEGEND_STORAGE_KEY)).toBeNull();
    first.unmount();
    render(<PlayLegend />);
    expect(legend()).toHaveAttribute('open');
  });

  it('still works when the storage is blocked', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    render(<PlayLegend />);
    expect(legend()).toHaveAttribute('open');
    toggle(false);
    expect(legend()).not.toHaveAttribute('open');
    vi.restoreAllMocks();
  });
});

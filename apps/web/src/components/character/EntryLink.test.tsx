import { createEvent, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { EntrySummary } from '../../api/types';
import { EntryLink } from './EntryLink';

const entry = (summary: string): EntrySummary =>
  ({
    slug: 'clarao',
    name: 'Clarão',
    type: 'spell',
    summary,
    details: {},
  }) as unknown as EntrySummary;

const renderLink = (summary: string, summaryShown = false) =>
  render(
    <MemoryRouter>
      <EntryLink entry={entry(summary)} summaryShown={summaryShown} />
    </MemoryRouter>,
  );

describe('EntryLink', () => {
  it('shows the summary on mouse hover and keeps it as the description', () => {
    renderLink('Um raio de luz.');
    const link = screen.getByRole('link', { name: 'Clarão' });
    expect(link).toHaveAccessibleDescription('Um raio de luz.');
    expect(screen.queryByRole('tooltip')).toBeNull();
    fireEvent.pointerEnter(link.parentElement!, { pointerType: 'mouse' });
    expect(screen.getByRole('tooltip')).toHaveTextContent(
      'ClarãoUm raio de luz.',
    );
    fireEvent.pointerLeave(link.parentElement!);
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('does not open on a touch pointer, so a tap only follows the link', () => {
    renderLink('Um raio de luz.');
    const link = screen.getByRole('link', { name: 'Clarão' });
    // jsdom has no PointerEvent, so the pointer type is set by hand. A tap
    // arrives as a pointer entering the wrapper, then pressing.
    const over = createEvent.pointerOver(link.parentElement!);
    Object.defineProperty(over, 'pointerType', { value: 'touch' });
    fireEvent(link.parentElement!, over);
    fireEvent.pointerDown(link);
    fireEvent.focus(link);
    fireEvent.click(link);
    expect(screen.queryByRole('tooltip')).toBeNull();
    // The summary is still the link's description for a screen reader.
    expect(link).toHaveAccessibleDescription('Um raio de luz.');
  });

  it('is a plain link when the Entry has no summary', () => {
    renderLink('  ');
    const link = screen.getByRole('link', { name: 'Clarão' });
    expect(link).not.toHaveAttribute('aria-describedby');
    fireEvent.pointerEnter(link.parentElement!, { pointerType: 'mouse' });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('does not describe the link when the row shows the summary as text', () => {
    renderLink('Um raio de luz.', true);
    const link = screen.getByRole('link', { name: 'Clarão' });
    expect(link).not.toHaveAttribute('aria-describedby');
    expect(link).toHaveAccessibleDescription('');
    // The tooltip still opens for a mouse and keyboard, hidden from a screen
    // reader so the sentence is not read twice.
    const tip = screen.getByRole('tooltip', { hidden: true });
    expect(tip).toHaveAttribute('aria-hidden', 'true');
    expect(tip).toHaveAttribute('hidden');
    fireEvent.pointerEnter(link.parentElement!, { pointerType: 'mouse' });
    expect(tip).not.toHaveAttribute('hidden');
    expect(tip).toHaveTextContent('ClarãoUm raio de luz.');
    fireEvent.pointerLeave(link.parentElement!);
    expect(tip).toHaveAttribute('hidden');
  });
});

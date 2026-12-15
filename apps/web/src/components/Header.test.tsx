import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useNavigate } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Header } from './Header';

afterEach(() => {
  vi.unstubAllGlobals();
  localStorage.clear();
});

function NavTo({ to }: { to: string }) {
  const navigate = useNavigate();
  return <button onClick={() => navigate(to)}>ir</button>;
}

function setup(path: string) {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => ({ ok: true, status: 200, json: async () => [] })),
  );
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <Header menuOpen={false} onToggleMenu={() => {}} />
        <NavTo to="/criador-de-personagem/a?aba=lacos" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const icon = () => screen.queryByRole('button', { name: 'Buscar' });
const input = () => screen.getByRole('combobox');
/** The row that holds the search box, folded below `md` while `data-folded`. */
const row = () => input().closest('div[id]') as HTMLElement;
const folded = () => row().hasAttribute('data-folded');

describe('Header: the search on the editor of a character', () => {
  it('has a Buscar icon button on the editor, folded, and none on the list', () => {
    setup('/criador-de-personagem/a');
    expect(icon()).toBeInTheDocument();
    expect(icon()).toHaveAttribute('aria-expanded', 'false');
    expect(folded()).toBe(true);
    // Only below md: the classes keep it inline from md.
    expect(icon()).toHaveClass('md:hidden');
    expect(row()).toHaveClass('hidden', 'md:block');
  });

  it('keeps the search row on the list of characters', () => {
    setup('/criador-de-personagem');
    expect(icon()).toBeNull();
    expect(row()).not.toHaveClass('hidden');
  });

  it('opens the row and puts the focus in the input', () => {
    setup('/criador-de-personagem/a');
    fireEvent.click(icon()!);
    expect(folded()).toBe(false);
    expect(row()).not.toHaveClass('hidden');
    expect(icon()).toHaveAttribute('aria-expanded', 'true');
    expect(icon()).toHaveAttribute('aria-controls', row().id);
    expect(input()).toHaveFocus();
  });

  it('folds on a second tap of the icon', () => {
    setup('/criador-de-personagem/a');
    fireEvent.click(icon()!);
    fireEvent.click(icon()!);
    expect(folded()).toBe(true);
  });

  it('folds on Escape and gives the focus back to the icon', () => {
    setup('/criador-de-personagem/a');
    fireEvent.click(icon()!);
    fireEvent.keyDown(input(), { key: 'Escape' });
    expect(folded()).toBe(true);
    expect(icon()).toHaveFocus();
  });

  it('folds when the input blurs empty, and stays open when it blurs with text', () => {
    setup('/criador-de-personagem/a');
    fireEvent.click(icon()!);
    fireEvent.blur(input());
    expect(folded()).toBe(true);
    fireEvent.click(icon()!);
    fireEvent.change(input(), { target: { value: 'magia' } });
    fireEvent.blur(input());
    expect(folded()).toBe(false);
  });

  it('folds after a navigation', () => {
    setup('/criador-de-personagem/a');
    fireEvent.click(icon()!);
    fireEvent.click(screen.getByText('ir'));
    expect(folded()).toBe(true);
  });

  it('opens on "/" before moving the focus, as the shortcut does elsewhere', () => {
    setup('/criador-de-personagem/a');
    expect(folded()).toBe(true);
    fireEvent.keyDown(document.body, { key: '/' });
    expect(folded()).toBe(false);
    expect(input()).toHaveFocus();
  });

  it('is labelled for assistive technology: a named button, a named search', () => {
    setup('/criador-de-personagem/a');
    expect(
      screen.getByRole('button', { name: 'Buscar' }),
    ).toHaveAttribute('aria-controls');
    expect(screen.getByRole('search')).toBeInTheDocument();
  });
});

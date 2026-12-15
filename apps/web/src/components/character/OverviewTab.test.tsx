import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { newCharacter, type Character } from '../../lib/character/model';
import { saveCharacter } from '../../lib/character/storage';
import { findEditor } from '../../test/editor';
import { mockApi } from '../../test/fixtures';

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Skills the fixtures do not know: they grant nothing, so no Spell row. */
const pick = (slug: string, name: string, level: number) => ({
  slug,
  name,
  benefit: null,
  skills: [{ slug: `${slug}-poder`, name: `${name} Poder`, level }],
});
const TWO_CLASSES = [pick('guardiao', 'Guardião', 3), pick('x', 'Outra', 2)];

async function openOverview(patch: Partial<Character> = {}) {
  mockApi({ builder: true });
  saveCharacter({
    ...newCharacter('a', '2026-01-01T00:00:00.000Z'),
    name: 'Lyra',
    ...patch,
  });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter
        initialEntries={['/criador-de-personagem/a?modo=montar&aba=geral']}
      >
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await findEditor();
}

const panel = () => within(screen.getByRole('tabpanel'));
const row = (name: RegExp) => panel().getByRole('link', { name });
const play = () =>
  panel().getByRole('button', { name: 'Pronto? Abra o modo Jogar' });

describe('Visão geral: O que falta', () => {
  it('replaces the old summary with the checklist', async () => {
    await openOverview({ classes: TWO_CLASSES as Character['classes'] });
    expect(
      panel().getByRole('heading', { name: 'O que falta' }),
    ).toBeInTheDocument();
    expect(panel().queryByRole('heading', { name: 'Resumo' })).toBeNull();
  });

  it('marks what is open as Pendente and keeps the Jogar chip quiet', async () => {
    await openOverview({
      classes: [pick('guardiao', 'Guardião', 2)] as Character['classes'],
    });
    expect(panel().getByText('Faltam 2 itens obrigatórios.')).toBeVisible();
    expect(row(/Pendente\. Classes: 1 de 2 \(Guardião 2\)/)).toBeVisible();
    expect(row(/Pendente\. Níveis em Poderes: 2 de 5/)).toBeVisible();
    expect(play()).toHaveClass('chip');
    expect(play()).not.toHaveClass('btn-primary');
  });

  it('turns the chip primary when nothing required is missing', async () => {
    await openOverview({ classes: TWO_CLASSES as Character['classes'] });
    expect(panel().getByText('Nada obrigatório falta.')).toBeVisible();
    expect(row(/Completo\. Classes: Guardião 3 · Outra 2/)).toBeVisible();
    expect(row(/Completo\. Níveis em Poderes: 5 de 5/)).toBeVisible();
    expect(
      panel().getByRole('button', { name: /Completo\. Dados básicos/ }),
    ).toBeVisible();
    expect(play()).toHaveClass('btn-primary');
  });

  it('shows the optional rows as Opcional, never as Pendente', async () => {
    await openOverview({ classes: TWO_CLASSES as Character['classes'] });
    expect(row(/Opcional\. Equipamento: nenhum item/)).toBeVisible();
    expect(row(/Opcional\. Laços: 0 de 6/)).toBeVisible();
    expect(row(/Opcional\. Características/)).toBeVisible();
    expect(panel().queryByRole('link', { name: /Pendente/ })).toBeNull();
  });

  it('calls a full set of Laços Completo', async () => {
    await openOverview({
      classes: TWO_CLASSES as Character['classes'],
      initial: { pv: 0, pm: 0, pi: 0, bonds: 1 },
      bonds: [{ name: 'Mestra Ilse', emotions: [] }],
    });
    expect(row(/Completo\. Laços: 1 de 1/)).toBeVisible();
  });

  it('says how far over the level the spent levels are', async () => {
    await openOverview({
      level: 3,
      classes: TWO_CLASSES as Character['classes'],
    });
    expect(
      row(/Pendente\. Níveis em Poderes: 5 de 3, 2 acima do nível/),
    ).toBeVisible();
    expect(panel().getByText('Falta 1 item obrigatório.')).toBeVisible();
  });

  it('flags dice that do not fit and sends the focus to the first die', async () => {
    await openOverview({
      classes: TWO_CLASSES as Character['classes'],
      attributes: { des: 12, vig: 12, ast: 12, von: 12 },
    });
    const dice = panel().getByRole('button', {
      name: /Pendente\. Dados básicos: não combinam com o nível/,
    });
    fireEvent.click(dice);
    expect(document.activeElement?.tagName).toBe('SELECT');
    expect(document.activeElement).toHaveAttribute(
      'aria-label',
      expect.stringMatching(/dado básico/),
    );
  });

  it('links each row to its tab and moves the focus there', async () => {
    await openOverview({ classes: TWO_CLASSES as Character['classes'] });
    const link = row(/Opcional\. Laços/);
    expect(link).toHaveAttribute('href', expect.stringContaining('aba=lacos'));
    link.focus();
    fireEvent.click(link);
    const tab = screen.getByRole('tab', { name: 'Laços' });
    expect(tab).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(tab);
  });

  it('opens Jogar from the chip', async () => {
    await openOverview({ classes: TWO_CLASSES as Character['classes'] });
    fireEvent.click(play());
    expect(screen.getByRole('radio', { name: 'Jogar' })).toBeChecked();
  });

  it('is a plain list, with no live region of its own', async () => {
    await openOverview({ classes: TWO_CLASSES as Character['classes'] });
    const list = panel().getByText('Nada obrigatório falta.')
      .nextElementSibling as HTMLElement;
    expect(list.tagName).toBe('UL');
    expect(within(list).getAllByRole('listitem').length).toBeGreaterThan(3);
    expect(list.closest('[aria-live], [role="status"]')).toBeNull();
  });
});

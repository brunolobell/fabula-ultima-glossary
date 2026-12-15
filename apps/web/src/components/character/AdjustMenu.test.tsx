import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { newCharacter, type Character } from '../../lib/character/model';
import { loadCharacter, saveCharacter } from '../../lib/character/storage';
import { findEditor, openAdjust } from '../../test/editor';
import { mockApi } from '../../test/fixtures';

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function openEditor(patch: Partial<Character> = {}, query = '?aba=geral') {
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
      <MemoryRouter initialEntries={[`/criador-de-personagem/a${query}`]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await findEditor();
}

const header = () => within(screen.getByRole('region', { name: 'Personagem' }));
/** The maximum PV in the header (Montar shows it as a chip). */
const pvMax = () =>
  header().getByRole('definition', { name: 'PV' }).textContent;
const icon = () => screen.getByRole('button', { name: 'Ajustes' });

describe('the Ajustes menu', () => {
  it('is an icon beside Exportar with the two items', async () => {
    await openEditor();
    expect(icon()).toHaveAttribute('aria-haspopup', 'menu');
    expect(icon()).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(icon());
    expect(icon()).toHaveAttribute('aria-expanded', 'true');
    const menu = within(screen.getByRole('menu', { name: 'Ajustes' }));
    expect(
      menu.getAllByRole('menuitem').map((i) => i.textContent),
    ).toEqual(['Efeitos dos Poderes', 'Valores iniciais']);
    // The first item has the focus; Escape gives it back to the icon.
    expect(menu.getByRole('menuitem', { name: 'Efeitos dos Poderes' })).toHaveFocus();
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(icon()).toHaveFocus();
  });

  it('names itself in words from sm up, and by the icon alone on a phone', async () => {
    await openEditor();
    // The accessible name is the same either way.
    expect(icon()).toHaveAccessibleName('Ajustes');
    const word = within(icon()).getByText('Ajustes');
    expect(word).toHaveClass('hidden', 'sm:inline');
    expect(icon()).toHaveClass('px-3', 'sm:px-4');
  });

  it('is in Jogar too', async () => {
    await openEditor({}, '?modo=jogar');
    expect(icon()).toBeInTheDocument();
  });

  it('no longer leaves an Ajustes section in Visão geral', async () => {
    await openEditor();
    expect(screen.queryByRole('button', { name: 'Adicionar ajuste' })).toBeNull();
  });

  it('keeps its tooltip shut while the menu is open and brings it back after', async () => {
    await openEditor();
    const wrapper = icon().parentElement!;
    fireEvent.pointerEnter(wrapper, { pointerType: 'mouse' });
    expect(screen.getByRole('tooltip')).toHaveTextContent(
      'Efeitos dos Poderes e valores iniciais.',
    );
    // Opening the menu hides the tip even though the pointer is still over it.
    fireEvent.click(icon());
    expect(screen.getByRole('menu', { name: 'Ajustes' })).toBeInTheDocument();
    expect(screen.queryByRole('tooltip')).toBeNull();
    // Hover is still tracked: closing the menu shows the tip again.
    fireEvent.keyDown(document.activeElement!, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
    expect(screen.getByRole('tooltip')).toBeInTheDocument();
    // The focus came back to the icon too, so leaving alone does not hide it.
    fireEvent.pointerLeave(wrapper);
    fireEvent.blur(icon());
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('closes on a press outside', async () => {
    await openEditor();
    fireEvent.click(icon());
    fireEvent.pointerDown(document.body);
    expect(screen.queryByRole('menu')).toBeNull();
  });
});

describe('Efeitos dos Poderes', () => {
  it('opens a modal that edits the adjustments, and gives the focus back on close', async () => {
    await openEditor();
    expect(pvMax()).toBe('45');
    const dialog = within(openAdjust('Efeitos dos Poderes'));
    fireEvent.click(dialog.getByRole('button', { name: 'Adicionar ajuste' }));
    fireEvent.change(dialog.getByLabelText('Valor do ajuste 1'), {
      target: { value: '3' },
    });
    expect(pvMax()).toBe('48');
    expect(loadCharacter('a')!.adjustments).toHaveLength(1);
    fireEvent.click(dialog.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(icon()).toHaveFocus();
  });

  it('closes on Escape', async () => {
    await openEditor();
    openAdjust('Efeitos dos Poderes');
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).toBeNull();
    expect(icon()).toHaveFocus();
  });

  it('shows "Removido" with Desfazer inside the modal, and drops it on close', async () => {
    await openEditor({ adjustments: [{ stat: 'pv', value: 3, note: '' }] });
    const dialog = within(openAdjust('Efeitos dos Poderes'));
    fireEvent.click(dialog.getByRole('button', { name: 'Remover ajuste 1' }));
    expect(dialog.getByText('Removido: ajuste de PV')).toBeInTheDocument();
    // Only one offer is in the page.
    expect(screen.getAllByRole('button', { name: /^Desfazer/ })).toHaveLength(1);
    fireEvent.click(dialog.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('button', { name: /^Desfazer/ })).toBeNull();
  });
});

describe('Valores iniciais', () => {
  it('adds an offset to the maximum and says what it gives', async () => {
    await openEditor();
    const dialog = within(openAdjust('Valores iniciais'));
    // PV and PM both come to 45 here.
    expect(dialog.getAllByText('Máximo atual: 45')).toHaveLength(2);
    fireEvent.change(dialog.getByLabelText('PV'), { target: { value: '5' } });
    expect(dialog.getByText('Máximo atual: 50 (45 + 5)')).toBeInTheDocument();
    expect(pvMax()).toBe('50');
    expect(loadCharacter('a')!.initial.pv).toBe(5);
    fireEvent.change(dialog.getByLabelText('PM'), { target: { value: '-2' } });
    expect(loadCharacter('a')!.initial.pm).toBe(-2);
    expect(dialog.getByText('Máximo atual: 43 (45 − 2)')).toBeInTheDocument();
  });

  it('sets the most Bonds, and only warns when it drops below the Bonds held', async () => {
    const bonds = [1, 2, 3].map((n) => ({ name: `Laço ${n}`, emotions: [] }));
    await openEditor({ bonds }, '?aba=lacos');
    const add = screen.getByRole('button', { name: 'Adicionar laço' });
    expect(add).toBeEnabled();
    const dialog = within(openAdjust('Valores iniciais'));
    fireEvent.change(dialog.getByLabelText('Máximo de Laços'), {
      target: { value: '2' },
    });
    expect(
      dialog.getByText(/O personagem tem 3 laços, acima do máximo/),
    ).toBeInTheDocument();
    fireEvent.click(dialog.getByRole('button', { name: 'Fechar' }));
    expect(screen.getByText('(3 de 2)')).toBeInTheDocument();
    expect(screen.getByText(/Há 1 laço a mais que o máximo/)).toBeInTheDocument();
    expect(add).toBeDisabled();
    expect(loadCharacter('a')!.bonds).toHaveLength(3);
    // Raised, it allows more again.
    fireEvent.click(icon());
    fireEvent.click(screen.getByRole('menuitem', { name: 'Valores iniciais' }));
    fireEvent.change(screen.getByLabelText('Máximo de Laços'), {
      target: { value: '4' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(add).toBeEnabled();
  });

  it('keeps the maximum of Bonds within 0 and 12', async () => {
    await openEditor();
    const dialog = within(openAdjust('Valores iniciais'));
    fireEvent.change(dialog.getByLabelText('Máximo de Laços'), {
      target: { value: '40' },
    });
    expect(loadCharacter('a')!.initial.bonds).toBe(12);
  });
});

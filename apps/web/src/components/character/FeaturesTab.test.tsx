import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { newCharacter, type Character } from '../../lib/character/model';
import {
  loadCharacter,
  saveCharacter,
  STORAGE_KEY,
} from '../../lib/character/storage';
import type { CharacterFeature } from '../../lib/features';
import { mockApi } from '../../test/fixtures';

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function seed(patch: Partial<Character>) {
  saveCharacter({
    ...newCharacter('a', '2026-01-01T00:00:00.000Z'),
    name: 'Lyra',
    ...patch,
  });
}

async function renderEditor(query = '?aba=caracteristicas', strict = false) {
  mockApi({ builder: true });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const app = (
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/criador-de-personagem/a${query}`]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>
  );
  render(strict ? <StrictMode>{app}</StrictMode> : app);
  await screen.findByRole('region', { name: 'Personagem' });
}

async function openEditor(patch: Partial<Character> = {}, query?: string) {
  seed(patch);
  await renderEditor(query);
}

const DANCER = {
  slug: 'dancarino',
  name: 'Dançarino',
  benefit: 'hp' as const,
  skills: [],
};

const DANCE: CharacterFeature = {
  id: 'f1',
  kind: 'dance',
  name: 'Dança do Leão',
  description: 'Golpeia com força.',
  slug: null,
};

const FLIGHT: CharacterFeature = {
  id: 'f2',
  kind: 'peculiarity',
  name: 'Voo',
  description: '',
  slug: 'voo',
};

const saved = () => loadCharacter('a')!.features;
const panel = () => within(screen.getByRole('tabpanel'));
const addButton = () =>
  panel().getByRole('button', { name: 'Adicionar característica' });
const dialog = () => screen.getByRole('dialog');
const inDialog = () => within(dialog());
const noDialog = () => expect(screen.queryByRole('dialog')).toBeNull();

/** A keyboard user's activation: the button has focus when it is used. */
const press = (button: HTMLElement) => {
  button.focus();
  fireEvent.click(button);
};
const click = (name: string) => press(inDialog().getByRole('button', { name }));
const open = () => press(addButton());
const type = (label: string, value: string) =>
  fireEvent.change(inDialog().getByLabelText(label), { target: { value } });
const escape = () =>
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });

const kindNames = () =>
  Array.from(dialog().querySelectorAll('[data-kind]'), (b) => b.textContent);

describe('the Características tab', () => {
  it('sits after Feitiços and starts empty', async () => {
    await openEditor();
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual([
      'Visão geral',
      'Classes e Poderes',
      'Feitiços',
      'Características',
      'Equipamento',
      'Laços',
    ]);
    expect(panel().getByText('Nenhuma característica ainda.')).toBeVisible();
    expect(addButton()).toBeEnabled();
    noDialog();
  });

  it('lists the features by kind with their text', async () => {
    await openEditor({ features: [FLIGHT, DANCE] });
    expect(
      panel()
        .getAllByRole('heading', { level: 3 })
        .map((h) => h.textContent),
    ).toEqual(['Dança', 'Peculiaridade']);
    expect(panel().getByText('Dança do Leão')).toBeVisible();
    expect(panel().getByText('Golpeia com força.')).toBeVisible();
    expect(panel().getByRole('link', { name: 'Voo' })).toHaveAttribute(
      'href',
      '/peculiaridades/voo',
    );
    expect(panel().getByText('Você sabe voar ou levitar.')).toBeVisible();
    expect(panel().queryByText('Nenhuma característica ainda.')).toBeNull();
  });

  it('keeps the features of a Class that was removed', async () => {
    await openEditor({ classes: [DANCER], features: [DANCE] });
    fireEvent.click(screen.getByRole('tab', { name: 'Classes e Poderes' }));
    fireEvent.click(screen.getByRole('button', { name: 'Remover Dançarino' }));
    expect(loadCharacter('a')!.classes).toEqual([]);
    fireEvent.click(screen.getByRole('tab', { name: 'Características' }));
    expect(panel().getByRole('heading', { name: 'Dança' })).toBeVisible();
    expect(panel().getByText('Dança do Leão')).toBeVisible();
    expect(saved()).toEqual([DANCE]);
  });

  it('removes a feature and keeps focus on the page', async () => {
    await openEditor({ features: [DANCE, FLIGHT] });
    press(panel().getByRole('button', { name: 'Remover Dança do Leão' }));
    expect(saved()).toEqual([FLIGHT]);
    expect(addButton()).toHaveFocus();
  });

  it('loads and saves a character from before this slice', async () => {
    const old: Partial<Character> = {
      ...newCharacter('a', '2026-01-01T00:00:00.000Z'),
    };
    delete old.features;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ a: old }));
    await renderEditor();
    expect(panel().getByText('Nenhuma característica ainda.')).toBeVisible();
    open();
    click('Habilidade diversa');
    type('Nome', 'Sexto sentido');
    click('Adicionar');
    expect(saved()).toMatchObject([{ kind: 'misc', name: 'Sexto sentido' }]);
  });

  it('shows a Peculiaridade the data no longer has, and removes it', async () => {
    await openEditor({
      features: [{ ...FLIGHT, slug: 'robo-antigo', name: 'Robô antigo' }],
    });
    expect(
      panel().getByText('Entrada não encontrada: Robô antigo'),
    ).toBeVisible();
    press(panel().getByRole('button', { name: 'Remover Robô antigo' }));
    expect(saved()).toEqual([]);
    expect(addButton()).toHaveFocus();
  });

  it('is counted on Visão geral, with a link to the tab', async () => {
    await openEditor({ features: [DANCE, FLIGHT] }, '');
    fireEvent.click(screen.getByRole('link', { name: 'Características: 2' }));
    expect(
      screen.getByRole('tab', { name: 'Características' }),
    ).toHaveAttribute('aria-selected', 'true');
  });
});

describe('the feature dialog', () => {
  it('is a modal with a title that takes the focus', async () => {
    await openEditor();
    open();
    expect(
      screen.getByRole('dialog', { name: 'Adicionar característica' }),
    ).toHaveAttribute('aria-modal', 'true');
    expect(dialog()).toContainElement(document.activeElement as HTMLElement);
  });

  it('moves the focus in and back under StrictMode too', async () => {
    seed({});
    await renderEditor(undefined, true);
    open();
    expect(
      inDialog().getByRole('button', { name: 'Atividade de acampamento' }),
    ).toHaveFocus();
    escape();
    noDialog();
    expect(addButton()).toHaveFocus();
  });

  it('offers the kinds of a Dançarino, and every kind on demand', async () => {
    await openEditor({ classes: [DANCER] });
    open();
    expect(kindNames()).toEqual([
      'Dança',
      'Atividade de acampamento',
      'Habilidade diversa',
      'Peculiaridade',
    ]);
    const all = inDialog().getByRole('button', { name: 'Mostrar todos' });
    expect(all).toHaveAttribute('aria-pressed', 'false');
    press(all);
    expect(all).toHaveAttribute('aria-pressed', 'true');
    expect(kindNames()).toHaveLength(24);
    expect(kindNames()).toContain('Alquimia');
    press(all);
    expect(kindNames()).toHaveLength(4);
  });

  it('adds a typed feature and returns focus to the add button', async () => {
    await openEditor({ classes: [DANCER] });
    open();
    click('Dança');
    expect(
      screen.getByRole('dialog', { name: 'Adicionar: Dança' }),
    ).toBeVisible();
    expect(inDialog().getByLabelText('Nome')).toHaveFocus();
    type('Nome', '  Dança do Leão ');
    type('Descrição', 'Golpeia com força.\n');
    click('Adicionar');
    noDialog();
    expect(addButton()).toHaveFocus();
    expect(saved()).toEqual([{ ...DANCE, id: expect.any(String) }]);
    expect(panel().getByText('Dança do Leão')).toBeVisible();
  });

  it('closes with Escape or Fechar without adding, and starts clean', async () => {
    await openEditor({ classes: [DANCER] });
    for (const close of [escape, () => click('Fechar')]) {
      open();
      click('Dança');
      type('Nome', 'Rascunho');
      type('Descrição', 'Não guardar');
      close();
      noDialog();
      expect(addButton()).toHaveFocus();
      expect(saved()).toEqual([]);
      open();
      expect(
        screen.getByRole('dialog', { name: 'Adicionar característica' }),
      ).toBeVisible();
      click('Dança');
      expect(inDialog().getByLabelText('Nome')).toHaveValue('');
      expect(inDialog().getByLabelText('Descrição')).toHaveValue('');
      escape();
    }
  });

  it('does not add without a name', async () => {
    await openEditor();
    open();
    click('Habilidade diversa');
    const add = inDialog().getByRole('button', { name: 'Adicionar' });
    expect(add).toBeDisabled();
    type('Nome', '   ');
    expect(add).toBeDisabled();
    fireEvent.submit(add.closest('form')!);
    expect(dialog()).toBeVisible();
    expect(saved()).toEqual([]);
    type('Nome', 'Faro');
    expect(add).toBeEnabled();
  });

  it('goes back to the kinds, focused on the one left', async () => {
    await openEditor();
    open();
    click('Habilidade diversa');
    click('Voltar');
    expect(
      screen.getByRole('dialog', { name: 'Adicionar característica' }),
    ).toBeVisible();
    expect(
      inDialog().getByRole('button', { name: 'Habilidade diversa' }),
    ).toHaveFocus();
  });

  it('keeps the focus inside while open', async () => {
    await openEditor();
    open();
    const first = inDialog().getByRole('button', { name: 'Fechar' });
    const last = inDialog().getByRole('button', { name: 'Mostrar todos' });
    last.focus();
    fireEvent.keyDown(last, { key: 'Tab' });
    expect(first).toHaveFocus();
    fireEvent.keyDown(first, { key: 'Tab', shiftKey: true });
    expect(last).toHaveFocus();
    addButton().focus();
    expect(dialog()).toContainElement(document.activeElement as HTMLElement);
  });

  it('links to where the book lists the options', async () => {
    await openEditor({ classes: [DANCER] });
    open();
    const cases: [string, string | null][] = [
      ['Dança', '/classes/dancarino'],
      ['Atividade de acampamento', '/regras/atividades-de-acampamento'],
      ['Peculiaridade', '/peculiaridades'],
      ['Habilidade diversa', null],
    ];
    for (const [kind, href] of cases) {
      click(kind);
      const links = inDialog().queryAllByRole('link');
      expect(links.map((a) => a.getAttribute('href'))).toEqual(
        href ? [href] : [],
      );
      // A new tab, so what was typed stays.
      for (const a of links) expect(a).toHaveAttribute('target', '_blank');
      click('Voltar');
    }
  });

  it('edits a feature with Salvar and returns focus to its Editar', async () => {
    await openEditor({ features: [DANCE] });
    const edit = () =>
      panel().getByRole('button', { name: /^Editar Dança do/ });
    press(edit());
    expect(screen.getByRole('dialog', { name: 'Editar: Dança' })).toBeVisible();
    expect(inDialog().getByLabelText('Nome')).toHaveValue('Dança do Leão');
    expect(inDialog().getByLabelText('Descrição')).toHaveValue(
      'Golpeia com força.',
    );
    expect(inDialog().queryByRole('button', { name: 'Voltar' })).toBeNull();
    type('Nome', 'Dança do Lobo');
    click('Salvar');
    noDialog();
    expect(saved()).toEqual([{ ...DANCE, name: 'Dança do Lobo' }]);
    expect(edit()).toHaveFocus();
  });

  it('picks a Peculiaridade from its Entries', async () => {
    await openEditor();
    open();
    click('Peculiaridade');
    const add = inDialog().getByRole('button', { name: 'Adicionar' });
    expect(add).toBeDisabled();
    expect(inDialog().queryByLabelText('Nome')).toBeNull();
    const select = inDialog().getByLabelText('Peculiaridade');
    expect(select).toHaveFocus();
    fireEvent.change(select, { target: { value: 'grilhoes-do-coracao' } });
    expect(inDialog().getByText(/Você segue os mandamentos/)).toBeVisible();
    expect(
      inDialog().getByText(
        'Requisito: Só com o Tema Dúvida; o Tema não pode mudar.',
      ),
    ).toBeVisible();
    press(add);
    expect(saved()).toEqual([
      {
        id: expect.any(String),
        kind: 'peculiarity',
        name: 'Grilhões do Coração',
        description: '',
        slug: 'grilhoes-do-coracao',
      },
    ]);
  });

  it('does not offer a second Peculiaridade', async () => {
    await openEditor({ features: [FLIGHT] });
    open();
    const kind = inDialog().getByRole('button', { name: 'Peculiaridade' });
    expect(kind).toBeDisabled();
    expect(kind).toHaveAccessibleDescription(
      'O personagem já tem uma Peculiaridade.',
    );
  });

  it('changes the Peculiaridade by editing it', async () => {
    await openEditor({ features: [FLIGHT] });
    press(panel().getByRole('button', { name: 'Editar Voo' }));
    const select = inDialog().getByLabelText('Peculiaridade');
    expect(select).toHaveValue('voo');
    fireEvent.change(select, { target: { value: 'grilhoes-do-coracao' } });
    click('Salvar');
    expect(saved()).toEqual([
      { ...FLIGHT, slug: 'grilhoes-do-coracao', name: 'Grilhões do Coração' },
    ]);
  });
});

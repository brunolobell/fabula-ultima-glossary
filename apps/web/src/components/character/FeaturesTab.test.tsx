import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { StrictMode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { FLAVOR_PAIRS } from '../../lib/character/cookbook';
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

/** The Dançarino with the Poder Dança at this level. */
const dancer = (level: number) => ({
  ...DANCER,
  skills: [{ slug: 'danca', name: 'Dança', level }],
});

const BARD = {
  slug: 'virtuoso',
  name: 'Virtuoso',
  benefit: null,
  skills: [{ slug: 'magicanto', name: 'Magicanto', level: 1 }],
};

/** The Invocador with the Poder Invocação at this level. */
const summoner = (level: number) => ({
  slug: 'invocador',
  name: 'Invocador',
  benefit: 'hp' as const,
  skills: [{ slug: 'invocacao', name: 'Invocação', level }],
});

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

const kind = (name: string) =>
  inDialog().getByRole('button', { name: new RegExp(`^${name}( \\(|$)`) });
const choose = (name: string) => press(kind(name));
const pick = (label: string, value: string) =>
  fireEvent.change(inDialog().getByLabelText(label), { target: { value } });
const submit = () => inDialog().getByRole('button', { name: 'Adicionar' });
const headings = () =>
  panel()
    .getAllByRole('heading', { level: 3 })
    .map((h) => h.textContent);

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
    // The Dança counts against the Poder Dança, which nobody holds here.
    expect(headings()).toEqual(['Dança · 1 de 0', 'Peculiaridade']);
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
    expect(
      panel().getByRole('heading', { name: 'Dança · 1 de 0' }),
    ).toBeVisible();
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
    expect(kind('Atividade de acampamento')).toHaveFocus();
    escape();
    noDialog();
    expect(addButton()).toHaveFocus();
  });

  it('offers the kinds of a Dançarino, and every kind on demand', async () => {
    await openEditor({ classes: [dancer(3)] });
    open();
    expect(kindNames()).toEqual([
      'Dança (3 restantes)',
      'Atividade de acampamento (2 restantes)',
      'Habilidade diversa',
      'Peculiaridade',
    ]);
    const all = inDialog().getByRole('button', { name: 'Mostrar todos' });
    expect(all).toHaveAttribute('aria-pressed', 'false');
    press(all);
    expect(all).toHaveAttribute('aria-pressed', 'true');
    // Invocação is read-only: it is not a kind to add.
    expect(kindNames()).toHaveLength(23);
    expect(kindNames()).toContain('Alquimia');
    press(all);
    expect(kindNames()).toHaveLength(4);
  });

  it('adds a typed feature and returns focus to the add button', async () => {
    await openEditor({ classes: [dancer(2)] });
    open();
    choose('Dança');
    expect(
      screen.getByRole('dialog', { name: 'Adicionar: Dança' }),
    ).toBeVisible();
    click('Escrever outra');
    type('Nome', '  Dança do Leão ');
    type('Descrição', 'Golpeia com força.\n');
    click('Adicionar');
    noDialog();
    expect(addButton()).toHaveFocus();
    expect(saved()).toEqual([{ ...DANCE, id: expect.any(String) }]);
    expect(panel().getByText('Dança do Leão')).toBeVisible();
  });

  it('closes with Escape or Fechar without adding, and starts clean', async () => {
    await openEditor();
    for (const close of [escape, () => click('Fechar')]) {
      open();
      click('Habilidade diversa');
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
      click('Habilidade diversa');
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
    await openEditor({ classes: [dancer(1)] });
    open();
    const cases: [string, string | null][] = [
      ['Dança', '/classes/dancarino'],
      ['Atividade de acampamento', '/regras/atividades-de-acampamento'],
      ['Peculiaridade', '/peculiaridades'],
      ['Habilidade diversa', null],
    ];
    for (const [name, href] of cases) {
      choose(name);
      const links = inDialog().queryAllByRole('link');
      expect(links.map((a) => a.getAttribute('href'))).toEqual(
        href ? [href] : [],
      );
      // A new tab, so what was typed stays.
      for (const a of links) expect(a).toHaveAttribute('target', '_blank');
      click('Voltar');
    }
  });

  it('edits a typed feature with Salvar and returns focus to its Editar', async () => {
    // Over the limit (no Poder Dança): editing is still allowed.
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

const linkedDance = (
  id: string,
  slug: string,
  name: string,
): CharacterFeature => ({
  id,
  kind: 'dance',
  name,
  description: '',
  slug,
});
const ANJO = linkedDance('a1', 'danca-do-anjo', 'Dança do Anjo');
const UNICORNIO = linkedDance(
  'a2',
  'danca-do-unicornio',
  'Dança do Unicórnio',
);
const options = (label: string) =>
  Array.from(
    (inDialog().getByLabelText(label) as HTMLSelectElement).options,
    (o) => o.textContent,
  );

describe('picking a Feature from its Entries', () => {
  it('adds a Dança from the list, then has none left', async () => {
    await openEditor({ classes: [dancer(1)] });
    open();
    expect(kind('Dança')).toHaveTextContent('Dança (1 restante)');
    choose('Dança');
    expect(inDialog().getByLabelText('Dança')).toHaveFocus();
    expect(options('Dança')).toEqual([
      'Escolha uma dança',
      'Dança do Anjo',
      'Dança do Leão',
      'Dança do Unicórnio',
    ]);
    expect(submit()).toBeDisabled();
    expect(inDialog().queryByLabelText('Nome')).toBeNull();
    pick('Dança', 'danca-do-anjo');
    expect(inDialog().getByText('Resistência ou dano de luz.')).toBeVisible();
    expect(
      inDialog().getByRole('link', { name: /^Ver Dança do Anjo/ }),
    ).toHaveAttribute('href', '/caracteristicas/danca-do-anjo');
    press(submit());
    expect(saved()).toEqual([{ ...ANJO, id: expect.any(String) }]);

    expect(headings()).toEqual(['Dança · 1 de 1']);
    expect(
      panel().getByRole('link', { name: 'Dança do Anjo' }),
    ).toHaveAttribute('href', '/caracteristicas/danca-do-anjo');
    expect(panel().getByText('Resistência ou dano de luz.')).toBeVisible();

    open();
    const full = kind('Dança');
    expect(full).toHaveTextContent('Dança (0 restantes)');
    expect(full).toBeDisabled();
    expect(full).toHaveAccessibleDescription(
      'O Poder Dança não tem vagas (1 de 1).',
    );
  });

  it('asks for the Poder that grants a kind', async () => {
    await openEditor({ classes: [DANCER] });
    open();
    expect(kind('Dança')).toBeDisabled();
    expect(kind('Dança')).toHaveAccessibleDescription(
      'Adquira o Poder Dança para escolher Dança.',
    );
  });

  it('does not offer an Entry already taken', async () => {
    await openEditor({ classes: [dancer(3)], features: [ANJO] });
    open();
    choose('Dança');
    expect(options('Dança')).not.toContain('Dança do Anjo');
  });

  it('counts a Feature written by hand in the same pool', async () => {
    await openEditor({ classes: [dancer(1)] });
    open();
    choose('Dança');
    const other = inDialog().getByRole('button', { name: 'Escrever outra' });
    expect(other).toHaveAttribute('aria-pressed', 'false');
    press(other);
    expect(other).toHaveAttribute('aria-pressed', 'true');
    expect(inDialog().queryByLabelText('Dança')).toBeNull();
    type('Nome', 'Dança do Lobo');
    press(submit());
    expect(saved()).toMatchObject([{ name: 'Dança do Lobo', slug: null }]);
    open();
    expect(kind('Dança')).toBeDisabled();
  });

  it('writes "Escrever outro" for a masculine kind and "outra" for a feminine one', async () => {
    await openEditor({ classes: [BARD, dancer(1)] });
    open();
    choose('Tom');
    expect(
      inDialog().getByRole('button', { name: 'Escrever outro' }),
    ).toBeVisible();
    click('Voltar');
    choose('Dança');
    expect(
      inDialog().getByRole('button', { name: 'Escrever outra' }),
    ).toBeVisible();
  });

  it('keeps the last Magicanto slot for the Tom', async () => {
    await openEditor({ classes: [BARD] });
    open();
    expect(kind('Escala')).toHaveTextContent('Escala (1 restante)');
    expect(kind('Tom')).toHaveTextContent('Tom (1 restante)');
    choose('Escala');
    pick('Escala', 'escala-da-chama');
    press(submit());
    open();
    expect(kind('Escala')).toBeDisabled();
    expect(kind('Escala')).toHaveAccessibleDescription(
      'A vaga que resta é para: Tom.',
    );
    choose('Tom');
    pick('Tom', 'tom-agitado');
    press(submit());
    expect(headings()).toEqual([
      'Escala · Magicanto 2 de 2',
      'Tom · Magicanto 2 de 2',
    ]);
  });

  it('asks to swap for the missing kind when the pool is full without it', async () => {
    const key = (id: string, slug: string): CharacterFeature => ({
      id,
      kind: 'key',
      name: slug,
      description: '',
      slug,
    });
    await openEditor({
      classes: [BARD],
      features: [key('k1', 'escala-da-chama'), key('k2', 'escala-da-geada')],
    });
    // The pool is full (2 of 2): the Tom needs a slot, so one Escala must go.
    expect(panel().getByText('Remova 1 para escolher: Tom.')).toBeVisible();
    expect(panel().queryByText(/ficar no limite|Escolha também/)).toBeNull();
  });

  it('counts the picks over the limit in what to remove for the missing kind', async () => {
    const key = (id: string, slug: string): CharacterFeature => ({
      id,
      kind: 'key',
      name: slug,
      description: '',
      slug,
    });
    await openEditor({
      classes: [BARD],
      features: [
        key('k1', 'escala-da-chama'),
        key('k2', 'escala-da-geada'),
        key('k3', 'escala-extra'),
      ],
    });
    expect(panel().getByText('Remova 2 para escolher: Tom.')).toBeVisible();
    expect(panel().queryByText(/ficar no limite/)).toBeNull();
  });

  it('says how many to remove and keeps them all', async () => {
    await openEditor({ classes: [dancer(1)], features: [ANJO, UNICORNIO] });
    expect(headings()).toEqual(['Dança · 2 de 1']);
    expect(panel().getByText('Remova 1 para ficar no limite.')).toBeVisible();
    expect(saved()).toEqual([ANJO, UNICORNIO]);
    press(panel().getByRole('button', { name: 'Remover Dança do Anjo' }));
    expect(headings()).toEqual(['Dança · 1 de 1']);
    expect(panel().queryByText(/^Remova/)).toBeNull();
  });

  it('limits camp activities to 2, or 3 with Irmãozão', async () => {
    await openEditor();
    for (const slug of ['colheita', 'porcao-dupla']) {
      open();
      choose('Atividade de acampamento');
      pick('Atividade de acampamento', slug);
      press(submit());
    }
    expect(headings()).toEqual(['Atividade de acampamento · 2 de 2']);
    open();
    expect(kind('Atividade de acampamento')).toBeDisabled();
    expect(kind('Atividade de acampamento')).toHaveAccessibleDescription(
      'O personagem já tem 2 de 2 atividades de acampamento. A Peculiaridade Irmãozão dá mais uma.',
    );
    choose('Peculiaridade');
    pick('Peculiaridade', 'irmaozao');
    press(submit());
    open();
    choose('Atividade de acampamento');
    pick('Atividade de acampamento', 'sono-profundo');
    press(submit());
    expect(headings()).toEqual([
      'Atividade de acampamento · 3 de 3',
      'Peculiaridade',
    ]);
  });

  it('does not limit a kind without Entries', async () => {
    await openEditor();
    open();
    expect(kind('Habilidade diversa')).toHaveTextContent(
      /^Habilidade diversa$/,
    );
  });

  it('says that Arcana have no limit but come from the story', async () => {
    await openEditor();
    open();
    click('Mostrar todos');
    choose('Arcano');
    expect(
      inDialog().getByText('Um Arcano na criação; os outros vêm da história.'),
    ).toBeVisible();
  });

  it('shows the note of a kind over its group', async () => {
    const arcanum: CharacterFeature = {
      id: 'f4',
      kind: 'arcanum',
      name: 'Arcano do Touro',
      description: '',
      slug: null,
    };
    await openEditor({ features: [arcanum, DANCE] });
    const group = panel().getByRole('heading', { name: 'Arcano' });
    expect(group.nextElementSibling).toHaveTextContent(
      'Um Arcano na criação; os outros vêm da história.',
    );
    expect(panel().getAllByText(/Um Arcano na criação/)).toHaveLength(1);
  });

  it('changes a linked Dança by editing it, with the pool full', async () => {
    await openEditor({ classes: [dancer(1)], features: [ANJO] });
    press(panel().getByRole('button', { name: 'Editar Dança do Anjo' }));
    expect(inDialog().getByLabelText('Dança')).toHaveValue('danca-do-anjo');
    expect(inDialog().queryByLabelText('Descrição')).toBeNull();
    pick('Dança', 'danca-do-leao');
    click('Salvar');
    expect(saved()).toEqual([
      { ...ANJO, slug: 'danca-do-leao', name: 'Dança do Leão' },
    ]);
  });

  it('keeps the note of a linked Feature in sight when editing', async () => {
    const noted = { ...ANJO, description: 'Aprendi na corte.' };
    await openEditor({ classes: [dancer(1)], features: [noted] });
    expect(panel().getByText('Aprendi na corte.')).toBeVisible();
    press(panel().getByRole('button', { name: 'Editar Dança do Anjo' }));
    expect(inDialog().getByLabelText('Descrição')).toHaveValue(
      'Aprendi na corte.',
    );
    click('Salvar');
    expect(saved()).toEqual([noted]);
  });

  it('shows a linked Dança the data no longer has', async () => {
    await openEditor({
      features: [{ ...ANJO, slug: 'danca-antiga', name: 'Dança Antiga' }],
    });
    expect(
      panel().getByText('Entrada não encontrada: Dança Antiga'),
    ).toBeVisible();
  });
});

describe('linking a typed Feature to its Entry', () => {
  const typed = { ...DANCE, name: 'danca do anjo' };

  it('offers it, and links only when asked', async () => {
    await openEditor({ classes: [dancer(1)], features: [typed] });
    expect(saved()).toEqual([typed]);
    press(
      panel().getByRole('button', { name: 'Vincular a Dança do Anjo' }),
    );
    expect(saved()).toEqual([
      { ...typed, name: 'Dança do Anjo', slug: 'danca-do-anjo' },
    ]);
    expect(
      panel().getByRole('link', { name: 'Dança do Anjo' }),
    ).toBeVisible();
    expect(panel().getByText('Golpeia com força.')).toBeVisible();
    expect(panel().queryByRole('button', { name: /^Vincular/ })).toBeNull();
    expect(
      panel().getByRole('button', { name: 'Editar Dança do Anjo' }),
    ).toHaveFocus();
  });

  it('asks for the Poder when the pool is empty', async () => {
    await openEditor({ features: [typed] });
    expect(
      panel().getByText('Remova 1, ou adquira o Poder Dança.'),
    ).toBeVisible();
  });

  it('does not offer an Entry the character already has', async () => {
    await openEditor({ features: [ANJO, { ...typed, id: 't' }] });
    expect(panel().queryByRole('button', { name: /^Vincular/ })).toBeNull();
  });
});

describe('the Invocações, read-only', () => {
  const opened = () =>
    panel()
      .queryAllByRole('link')
      .map((a) => [a.textContent, a.getAttribute('href')]);

  it('lists what the NP opens, as links to the Entries, with nothing to pick', async () => {
    await openEditor({ classes: [summoner(2)] });
    expect(headings()).toEqual(['Invocações · NP 2']);
    expect(opened()).toEqual([
      ['Aero Explosão', '/caracteristicas/aero-explosao'],
      ['Aero Praga', '/caracteristicas/aero-praga'],
    ]);
    expect(
      panel().queryByRole('button', { name: /Remover|Editar/ }),
    ).toBeNull();
  });

  it('opens only the Explosões at NP 1 and all of them at NP 3', async () => {
    await openEditor({ classes: [summoner(1)] });
    expect(opened().map(([name]) => name)).toEqual(['Aero Explosão']);
  });

  it('opens all of them at NP 3', async () => {
    await openEditor({ classes: [summoner(3)] });
    expect(opened().map(([name]) => name)).toEqual([
      'Aero Explosão',
      'Aero Praga',
      'Brisa',
    ]);
  });

  it('lists nothing without the Poder Invocação', async () => {
    await openEditor({ classes: [{ ...summoner(1), skills: [] }] });
    expect(panel().queryAllByRole('heading', { level: 3 })).toEqual([]);
    expect(opened()).toEqual([]);
  });

  it('does not offer Invocação to pick or type, even with every kind shown', async () => {
    await openEditor({ classes: [summoner(3)] });
    open();
    expect(kindNames()).not.toContain('Invocação');
    click('Mostrar todos');
    expect(kindNames()).not.toContain('Invocação');
    expect(kindNames()).toContain('Arcano');
  });

  it('keeps a typed or linked Invocação, shown as before and removable', async () => {
    const typedOne: CharacterFeature = {
      id: 'i1',
      kind: 'invocation',
      name: 'Chuva de Lava',
      description: 'Minha invocação.',
      slug: null,
    };
    const linkedOne: CharacterFeature = {
      id: 'i2',
      kind: 'invocation',
      name: 'Brisa',
      description: '',
      slug: 'brisa',
    };
    await openEditor({
      classes: [summoner(1)],
      features: [typedOne, linkedOne],
    });
    expect(headings()).toEqual(['Invocação', 'Invocações · NP 1']);
    expect(panel().getByText('Minha invocação.')).toBeVisible();
    press(panel().getByRole('button', { name: 'Remover Chuva de Lava' }));
    press(panel().getByRole('button', { name: 'Remover Brisa' }));
    expect(saved()).toEqual([]);
    expect(headings()).toEqual(['Invocações · NP 1']);
  });
});

describe('the Gourmet: recipes and ingredients picked from lists', () => {
  /** The Gourmet with Culinária at this NP. */
  const gourmet = (np: number) => ({
    slug: 'gourmet',
    name: 'Gourmet',
    benefit: null,
    skills: [{ slug: 'culinaria', name: 'Culinária', level: np }],
  });
  const RECIPE: CharacterFeature = {
    id: 'r1',
    kind: 'cookbook',
    name: 'Causar dano',
    description: '',
    slug: 'causar-dano',
    flavors: ['sweet', 'umami'],
    choice: 'Fogo',
  };
  const MEL: CharacterFeature = {
    id: 'i1',
    kind: 'ingredient',
    name: 'Mel Fossilizado',
    description: '',
    slug: null,
    flavor: 'bitter',
    quantity: 4,
  };
  const reason = () => inDialog().queryByText(/^(A combinação|Outra receita)/);

  describe('a recipe', () => {
    const start = async (patch: Partial<Character> = {}) => {
      await openEditor({ classes: [gourmet(1)], ...patch });
      open();
      choose('Receita');
    };

    it('lists the 15 pairs and the effects, with no limit', async () => {
      await openEditor({ classes: [gourmet(1)] });
      open();
      expect(kind('Receita')).toHaveTextContent(/^Receita$/);
      press(kind('Receita'));
      expect(options('Combinação de sabores')).toEqual([
        'Escolha uma combinação',
        'Amargo + Amargo',
        'Amargo + Salgado',
        'Amargo + Azedo',
        'Amargo + Doce',
        'Amargo + Umami',
        'Salgado + Salgado',
        'Salgado + Azedo',
        'Salgado + Doce',
        'Salgado + Umami',
        'Azedo + Azedo',
        'Azedo + Doce',
        'Azedo + Umami',
        'Doce + Doce',
        'Doce + Umami',
        'Umami + Umami',
      ]);
      expect(options('Efeito')).toEqual([
        'Escolha um efeito',
        'Causar condição',
        'Causar dano',
        'Dado maior',
        'Recuperar PV',
      ]);
      expect(submit()).toBeDisabled();
    });

    it('asks for the choice only when the effect has one', async () => {
      await start();
      pick('Combinação de sabores', 'sweet+umami');
      pick('Efeito', 'recuperar-pv');
      expect(inDialog().queryByLabelText('Tipo de dano')).toBeNull();
      expect(submit()).toBeEnabled();
      pick('Efeito', 'causar-dano');
      expect(options('Tipo de dano')).toEqual([
        'Escolha um tipo de dano',
        'Fogo',
        'Gelo',
        'Raio',
        'Terra',
        'Veneno',
      ]);
      expect(submit()).toBeDisabled();
      pick('Efeito', 'causar-condicao');
      expect(options('Condição')).toContain('Furioso');
      pick('Efeito', 'dado-maior');
      expect(options('Atributo')).toEqual([
        'Escolha um atributo',
        'Destreza',
        'Astúcia',
        'Vigor',
        'Vontade',
      ]);
    });

    it('records the pair, the effect and the choice, and counts the pairs', async () => {
      await start();
      pick('Combinação de sabores', 'sweet+umami');
      pick('Efeito', 'causar-dano');
      pick('Tipo de dano', 'Fogo');
      expect(
        inDialog().getByText('Causar dano, em resumo.'),
      ).toBeVisible();
      press(submit());
      expect(saved()).toEqual([{ ...RECIPE, id: expect.any(String) }]);
      expect(headings()).toEqual(['Receita · 1 de 15']);
      expect(
        panel().getByRole('link', { name: 'Causar dano' }),
      ).toHaveAttribute('href', '/caracteristicas/causar-dano');
      expect(panel().getByText('Doce + Umami · Fogo')).toBeVisible();
    });

    it('marks a recorded pair and refuses it', async () => {
      await start({ features: [RECIPE] });
      expect(options('Combinação de sabores')).toContain(
        'Doce + Umami (já registrada)',
      );
      pick('Combinação de sabores', 'sweet+umami');
      pick('Efeito', 'recuperar-pv');
      expect(submit()).toBeDisabled();
      expect(reason()).toHaveTextContent(
        'A combinação Doce + Umami já está na ficha de receitas.',
      );
    });

    it('refuses an effect with the same choice, and takes another choice', async () => {
      await start({ features: [RECIPE] });
      pick('Combinação de sabores', 'bitter+salty');
      pick('Efeito', 'causar-dano');
      pick('Tipo de dano', 'Fogo');
      expect(submit()).toBeDisabled();
      expect(reason()).toHaveTextContent(
        'Outra receita já tem este efeito, Causar dano (Fogo)',
      );
      const fire = (
        inDialog().getByLabelText('Tipo de dano') as HTMLSelectElement
      ).querySelector<HTMLOptionElement>('option[value="Fogo"]')!;
      expect(fire.textContent).toBe('Fogo (já usado)');
      pick('Tipo de dano', 'Gelo');
      expect(reason()).toBeNull();
      press(submit());
      expect(saved().map((f) => f.choice)).toEqual(['Fogo', 'Gelo']);
      expect(headings()).toEqual(['Receita · 2 de 15']);
    });

    it('refuses an effect with no choice twice', async () => {
      const pv: CharacterFeature = {
        id: 'r2',
        kind: 'cookbook',
        name: 'Recuperar PV',
        description: '',
        slug: 'recuperar-pv',
        flavors: ['bitter', 'bitter'],
      };
      await start({ features: [pv] });
      pick('Combinação de sabores', 'salty+salty');
      pick('Efeito', 'recuperar-pv');
      expect(submit()).toBeDisabled();
      expect(reason()).toHaveTextContent('Recuperar PV');
    });

    it('lets a recipe be edited without clashing with itself', async () => {
      await openEditor({ classes: [gourmet(1)], features: [RECIPE] });
      press(panel().getByRole('button', { name: 'Editar Causar dano' }));
      expect(inDialog().getByLabelText('Combinação de sabores')).toHaveValue(
        'sweet+umami',
      );
      expect(inDialog().getByLabelText('Tipo de dano')).toHaveValue('Fogo');
      pick('Tipo de dano', 'Veneno');
      press(inDialog().getByRole('button', { name: 'Salvar' }));
      expect(saved()).toEqual([{ ...RECIPE, choice: 'Veneno' }]);
    });

    it('still writes a recipe by hand with "Escrever outra"', async () => {
      await start();
      press(inDialog().getByRole('button', { name: 'Escrever outra' }));
      type('Nome', 'Doce com umami');
      type('Descrição', 'Cura 40 PV.');
      press(submit());
      expect(saved()).toEqual([
        {
          id: expect.any(String),
          kind: 'cookbook',
          name: 'Doce com umami',
          description: 'Cura 40 PV.',
          slug: null,
        },
      ]);
    });

    it('shows a recipe saved as typed text before the lists, and lets it be edited', async () => {
      const old: CharacterFeature = {
        id: 'r0',
        kind: 'cookbook',
        name: 'Doce com umami',
        description: 'Cura 40 PV.',
        slug: null,
      };
      await openEditor({ classes: [gourmet(1)], features: [old] });
      expect(headings()).toEqual(['Receita']);
      expect(panel().getByText('Doce com umami')).toBeVisible();
      expect(panel().getByText('Cura 40 PV.')).toBeVisible();
      expect(
        panel().queryByRole('button', { name: /^Vincular/ }),
      ).toBeNull();
      press(panel().getByRole('button', { name: 'Editar Doce com umami' }));
      expect(inDialog().getByLabelText('Nome')).toHaveValue('Doce com umami');
    });

    it('says when all 15 pairs are recorded', async () => {
      const all = FLAVOR_PAIRS.map(
        (flavors, i): CharacterFeature => ({
          id: `p${i}`,
          kind: 'cookbook',
          name: 'Recuperar PV',
          description: '',
          slug: 'recuperar-pv',
          flavors,
        }),
      );
      await openEditor({ classes: [gourmet(1)], features: all });
      expect(headings()).toEqual(['Receita · 15 de 15']);
    });
  });

  describe('an ingredient', () => {
    const start = async (patch: Partial<Character> = {}) => {
      await openEditor({ classes: [gourmet(1)], ...patch });
      open();
      choose('Ingrediente');
    };

    it('needs a flavor; the name is optional and the quantity starts at 1', async () => {
      await start();
      expect(options('Sabor')).toEqual([
        'Escolha um sabor',
        'Amargo',
        'Salgado',
        'Azedo',
        'Doce',
        'Umami',
      ]);
      expect(inDialog().getByLabelText('Quantidade')).toHaveValue(1);
      expect(submit()).toBeDisabled();
      pick('Sabor', 'sweet');
      press(submit());
      expect(saved()).toEqual([
        {
          id: expect.any(String),
          kind: 'ingredient',
          name: 'Doce',
          description: '',
          slug: null,
          flavor: 'sweet',
          quantity: 1,
        },
      ]);
    });

    it('takes a name, a quantity and a description', async () => {
      await start();
      pick('Sabor', 'bitter');
      type('Nome', 'Mel Fossilizado');
      type('Quantidade', '4');
      type('Descrição', 'Âmbar.');
      press(submit());
      expect(saved()).toEqual([
        {
          ...MEL,
          id: expect.any(String),
          description: 'Âmbar.',
        },
      ]);
      expect(panel().getByText('Mel Fossilizado')).toBeVisible();
      expect(panel().getByText('Sabor Amargo · quantidade 4')).toBeVisible();
      expect(headings()).toEqual(['Ingrediente · 4 de 15']);
    });

    it('does not add a quantity below 1', async () => {
      await start();
      pick('Sabor', 'sweet');
      type('Quantidade', '0');
      expect(submit()).toBeDisabled();
      type('Quantidade', '');
      expect(submit()).toBeDisabled();
    });

    it('counts the total against 10 + NP × 5 and warns above it, adding anyway', async () => {
      await openEditor({
        classes: [gourmet(1)],
        features: [{ ...MEL, quantity: 14 }],
      });
      expect(headings()).toEqual(['Ingrediente · 14 de 15']);
      expect(panel().queryByText(/^Acima do limite/)).toBeNull();
      open();
      choose('Ingrediente');
      pick('Sabor', 'umami');
      type('Quantidade', '2');
      expect(inDialog().getByText(/^Acima do limite/)).toHaveTextContent(
        'permite carregar 15 ingredientes (10 + NP 1 × 5) e o personagem tem 16',
      );
      expect(submit()).toBeEnabled();
      press(submit());
      expect(saved()).toHaveLength(2);
      expect(headings()).toEqual(['Ingrediente · 16 de 15']);
      expect(panel().getByText(/^Acima do limite/)).toHaveTextContent(
        'Nada foi removido.',
      );
    });

    it('raises the limit with the NP of Culinária', async () => {
      await openEditor({
        classes: [gourmet(3)],
        features: [{ ...MEL, quantity: 25 }],
      });
      expect(headings()).toEqual(['Ingrediente · 25 de 25']);
      expect(panel().queryByText(/^Acima do limite/)).toBeNull();
    });

    it('has no limit without Culinária', async () => {
      await openEditor({ features: [{ ...MEL, quantity: 99 }] });
      expect(headings()).toEqual(['Ingrediente · 99']);
      expect(panel().queryByText(/^Acima do limite/)).toBeNull();
    });

    it('edits the quantity', async () => {
      await openEditor({ classes: [gourmet(1)], features: [MEL] });
      press(
        panel().getByRole('button', { name: 'Editar Mel Fossilizado' }),
      );
      expect(inDialog().getByLabelText('Sabor')).toHaveValue('bitter');
      expect(inDialog().getByLabelText('Quantidade')).toHaveValue(4);
      type('Quantidade', '6');
      press(inDialog().getByRole('button', { name: 'Salvar' }));
      expect(saved()).toEqual([{ ...MEL, quantity: 6 }]);
    });

    it('shows an ingredient typed in before the lists, counted as one, and asks for its flavor on edit', async () => {
      const old: CharacterFeature = {
        id: 'i0',
        kind: 'ingredient',
        name: 'Cogumelo Casca de Árvore',
        description: 'Cresce em troncos.',
        slug: null,
      };
      await openEditor({ classes: [gourmet(1)], features: [old] });
      expect(headings()).toEqual(['Ingrediente · 1 de 15']);
      expect(panel().getByText('Cogumelo Casca de Árvore')).toBeVisible();
      expect(panel().getByText('Cresce em troncos.')).toBeVisible();
      press(
        panel().getByRole('button', {
          name: 'Editar Cogumelo Casca de Árvore',
        }),
      );
      expect(inDialog().getByLabelText('Nome')).toHaveValue(
        'Cogumelo Casca de Árvore',
      );
      expect(inDialog().getByLabelText('Sabor')).toHaveValue('');
      expect(
        inDialog().getByRole('button', { name: 'Salvar' }),
      ).toBeDisabled();
    });
  });
});

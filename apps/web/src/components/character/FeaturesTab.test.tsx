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

import { fireEvent, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { newCharacter, type Character } from '../../lib/character/model';
import { loadCharacter, STORAGE_KEY } from '../../lib/character/storage';
import type { CharacterFeature } from '../../lib/features';
import {
  seed,
  renderEditor,
  openEditor,
  DANCER,
  dancer,
  summoner,
  DANCE,
  FLIGHT,
  saved,
  panel,
  addButton,
  dialog,
  inDialog,
  noDialog,
  press,
  click,
  open,
  type,
  escape,
  kind,
  choose,
  headings,
  kindNames,
  ANJO,
} from './FeaturesTab.testkit';

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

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

  it('removes a feature and moves focus to Desfazer', async () => {
    await openEditor({ features: [DANCE, FLIGHT] });
    press(panel().getByRole('button', { name: 'Remover Dança do Leão' }));
    expect(saved()).toEqual([FLIGHT]);
    expect(
      screen.getByRole('button', { name: 'Desfazer. Removido: Dança do Leão' }),
    ).toHaveFocus();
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
    expect(
      screen.getByRole('button', { name: 'Desfazer. Removido: Robô antigo' }),
    ).toHaveFocus();
  });

  it('is counted on Visão geral, with a link to the tab', async () => {
    await openEditor({ features: [DANCE, FLIGHT] }, '?aba=geral');
    fireEvent.click(screen.getByRole('link', { name: /Características: 2 características/ }));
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

describe('linking a typed Feature to its Entry', () => {
  const typed = { ...DANCE, name: 'danca do anjo' };

  it('offers it, and links only when asked', async () => {
    await openEditor({ classes: [dancer(1)], features: [typed] });
    expect(saved()).toEqual([typed]);
    press(panel().getByRole('button', { name: 'Vincular a Dança do Anjo' }));
    expect(saved()).toEqual([
      { ...typed, name: 'Dança do Anjo', slug: 'danca-do-anjo' },
    ]);
    expect(panel().getByRole('link', { name: 'Dança do Anjo' })).toBeVisible();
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

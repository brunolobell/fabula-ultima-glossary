import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { CharacterFeature } from '../../lib/features';
import {
  openEditor,
  DANCER,
  dancer,
  BARD,
  DANCE,
  saved,
  panel,
  inDialog,
  press,
  click,
  open,
  type,
  kind,
  choose,
  pick,
  submit,
  headings,
  ANJO,
  UNICORNIO,
  options,
} from './FeaturesTab.testkit';

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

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

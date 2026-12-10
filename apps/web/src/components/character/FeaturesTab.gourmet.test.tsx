import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FLAVOR_PAIRS } from '../../lib/character/cookbook';
import { type Character } from '../../lib/character/model';
import type { CharacterFeature } from '../../lib/features';
import {
  openEditor,
  saved,
  panel,
  inDialog,
  press,
  open,
  type,
  kind,
  choose,
  pick,
  submit,
  headings,
  options,
} from './FeaturesTab.testkit';

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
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
      expect(inDialog().getByText('Causar dano, em resumo.')).toBeVisible();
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
      expect(panel().queryByRole('button', { name: /^Vincular/ })).toBeNull();
      press(panel().getByRole('button', { name: 'Editar Doce com umami' }));
      expect(inDialog().getByLabelText('Nome')).toHaveValue('Doce com umami');
    });

    it('says when all 15 pairs are recorded', async () => {
      const all = FLAVOR_PAIRS.map((flavors, i): CharacterFeature => ({
        id: `p${i}`,
        kind: 'cookbook',
        name: 'Recuperar PV',
        description: '',
        slug: 'recuperar-pv',
        flavors,
      }));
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
      press(panel().getByRole('button', { name: 'Editar Mel Fossilizado' }));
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
      expect(inDialog().getByRole('button', { name: 'Salvar' })).toBeDisabled();
    });
  });
});

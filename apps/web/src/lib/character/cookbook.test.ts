import { describe, expect, it } from 'vitest';
import type { EntrySummary, FeatureChoice } from '../../api/types';
import type { CharacterFeature, Flavor } from '../features';
import {
  carryLimit,
  CHOICES,
  FLAVOR_PAIRS,
  ingredientTotal,
  ingredientWarning,
  pairLabel,
  recipeCheck,
  recipeLine,
  sortPair,
} from './cookbook';
import { newCharacter, type Character } from './model';

const T0 = '2026-01-01T00:00:00.000Z';

const effect = (
  slug: string,
  name: string,
  choice?: FeatureChoice,
): EntrySummary => ({
  id: slug,
  slug,
  name,
  type: 'feature',
  summary: `${name}, em resumo.`,
  source: 'natural-fantasy',
  page: 152,
  tags: [],
  details: {
    kind: 'cookbook',
    classSlug: 'gourmet',
    ...(choice && { choice }),
  },
});

const DANO = effect('causar-dano', 'Causar dano', 'damage-type');
const PV = effect('recuperar-pv', 'Recuperar PV');

const recipe = (
  id: string,
  flavors: [Flavor, Flavor],
  entry: EntrySummary,
  choice?: string,
): CharacterFeature => ({
  id,
  kind: 'cookbook',
  name: entry.name,
  description: '',
  slug: entry.slug,
  flavors,
  ...(choice && { choice }),
});

const withFeatures = (...features: CharacterFeature[]): Character => ({
  ...newCharacter('a', T0),
  features,
});

const ingredient = (
  id: string,
  flavor: Flavor,
  quantity?: number,
): CharacterFeature => ({
  id,
  kind: 'ingredient',
  name: 'Mel',
  description: '',
  slug: null,
  flavor,
  ...(quantity !== undefined && { quantity }),
});

describe('the flavor pairs', () => {
  it('are the 15 combinations of five flavors, repeats allowed', () => {
    expect(FLAVOR_PAIRS).toHaveLength(15);
    expect(new Set(FLAVOR_PAIRS.map(pairLabel)).size).toBe(15);
    expect(pairLabel(['bitter', 'bitter'])).toBe('Amargo + Amargo');
  });

  it('are the same pair in either order', () => {
    expect(sortPair('umami', 'sweet')).toEqual(['sweet', 'umami']);
    expect(pairLabel(sortPair('umami', 'sweet'))).toBe('Doce + Umami');
  });
});

describe('the choices an effect asks for', () => {
  it('use the book words: Furioso, not Enfurecido', () => {
    expect(CHOICES.condition.options).toEqual([
      'Atordoado',
      'Furioso',
      'Envenenado',
      'Abalado',
      'Lento',
      'Fraco',
    ]);
    expect(CHOICES['damage-type'].options).toEqual([
      'Fogo',
      'Gelo',
      'Raio',
      'Terra',
      'Veneno',
    ]);
    expect(CHOICES.attribute.options).toEqual([
      'Destreza',
      'Astúcia',
      'Vigor',
      'Vontade',
    ]);
  });
});

describe('recording a recipe', () => {
  it('accepts a new pair with a new effect', () => {
    const ch = withFeatures(recipe('r1', ['bitter', 'bitter'], PV));
    expect(
      recipeCheck(ch, {
        entry: DANO,
        flavors: ['sweet', 'umami'],
        choice: 'Fogo',
      }),
    ).toEqual({ ok: true });
  });

  it('refuses a pair that is already recorded, in either order', () => {
    const ch = withFeatures(recipe('r1', ['sweet', 'umami'], PV));
    const check = recipeCheck(ch, {
      entry: DANO,
      flavors: sortPair('umami', 'sweet'),
      choice: 'Fogo',
    });
    expect(check).toEqual({
      ok: false,
      reason: 'A combinação Doce + Umami já está na ficha de receitas.',
    });
  });

  it('refuses the same effect with the same choice, and accepts another choice', () => {
    const ch = withFeatures(recipe('r1', ['bitter', 'salty'], DANO, 'Fogo'));
    const same = recipeCheck(ch, {
      entry: DANO,
      flavors: ['sweet', 'umami'],
      choice: 'Fogo',
    });
    expect(same.ok).toBe(false);
    expect(!same.ok && same.reason).toContain('Causar dano (Fogo)');
    expect(
      recipeCheck(ch, {
        entry: DANO,
        flavors: ['sweet', 'umami'],
        choice: 'Gelo',
      }),
    ).toEqual({ ok: true });
  });

  it('refuses an effect without a choice twice', () => {
    const ch = withFeatures(recipe('r1', ['bitter', 'salty'], PV));
    const check = recipeCheck(ch, { entry: PV, flavors: ['sweet', 'umami'] });
    expect(!check.ok && check.reason).toContain('Recuperar PV');
  });

  it('asks for the choice the effect needs', () => {
    const check = recipeCheck(withFeatures(), {
      entry: DANO,
      flavors: ['sweet', 'umami'],
    });
    expect(check).toEqual({
      ok: false,
      reason: 'Escolha um tipo de dano para Causar dano.',
    });
  });

  it('leaves the recipe being edited out when asked', () => {
    const own = recipe('r1', ['sweet', 'umami'], DANO, 'Fogo');
    const ch = withFeatures(own);
    const draft = { entry: DANO, flavors: own.flavors!, choice: 'Fogo' };
    expect(recipeCheck(ch, draft).ok).toBe(false);
    expect(recipeCheck(ch, draft, 'r1')).toEqual({ ok: true });
  });

  it('is not hindered by a recipe typed in before the lists', () => {
    const typed: CharacterFeature = {
      id: 'r0',
      kind: 'cookbook',
      name: 'Doce com umami',
      description: 'Cura 40 PV.',
      slug: null,
    };
    expect(
      recipeCheck(withFeatures(typed), {
        entry: PV,
        flavors: ['sweet', 'umami'],
      }),
    ).toEqual({ ok: true });
  });

  it('prints a recipe as its pair, effect and choice', () => {
    expect(recipeLine(recipe('r', ['sweet', 'umami'], DANO, 'Fogo'))).toBe(
      'Doce + Umami: Causar dano (Fogo)',
    );
    expect(recipeLine(recipe('r', ['sweet', 'umami'], PV))).toBe(
      'Doce + Umami: Recuperar PV',
    );
  });
});

describe('the ingredients a character carries', () => {
  const gourmet = (np: number): Character => ({
    ...newCharacter('a', T0),
    classes: [
      {
        slug: 'gourmet',
        name: 'Gourmet',
        benefit: null,
        skills: [{ slug: 'culinaria', name: 'Culinária', level: np }],
      },
    ],
  });

  it('counts the quantity of each, one when it has none', () => {
    const ch = withFeatures(
      ingredient('i1', 'sweet', 4),
      ingredient('i2', 'umami'),
    );
    expect(ingredientTotal(ch)).toBe(5);
  });

  it('is limited by Culinária to 10 + NP × 5', () => {
    expect(carryLimit(gourmet(1))).toBe(15);
    expect(carryLimit(gourmet(3))).toBe(25);
    expect(carryLimit(newCharacter('a', T0))).toBeNull();
  });

  it('warns above the limit, and only above it', () => {
    const at = (n: number): Character => ({
      ...gourmet(1),
      features: [ingredient('i1', 'sweet', n)],
    });
    expect(ingredientWarning(at(15))).toBeNull();
    expect(ingredientWarning(at(16))).toBe(
      'Acima do limite: o Poder Culinária permite carregar 15 ingredientes (10 + NP 1 × 5) e o personagem tem 16. Nada foi removido.',
    );
  });

  it('does not warn without Culinária, or without ingredients', () => {
    expect(
      ingredientWarning({
        ...newCharacter('a', T0),
        features: [ingredient('i1', 'sweet', 99)],
      }),
    ).toBeNull();
    expect(ingredientWarning(gourmet(1))).toBeNull();
  });
});

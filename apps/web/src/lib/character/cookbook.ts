import type {
  EntrySummary,
  FeatureChoice,
  FeatureDetails,
} from '../../api/types';
import { FLAVORS, type CharacterFeature, type Flavor } from '../features';
import type { Character } from './model';

/**
 * The Gourmet's recipes and ingredients (Atlas Natural Fantasy p. 150-152). A
 * recipe is a pair of flavors with one effect of the d12 table and, when the
 * effect asks for it, a choice; the book's rules are that a pair is recorded
 * once and that two recipes never have the same effect. An ingredient is a
 * flavor, a quantity and a name; Culinária limits how many are carried. Nothing
 * here removes anything: a limit only says so.
 */

export type FlavorPair = [Flavor, Flavor];

const order = (flavor: Flavor) => FLAVORS.findIndex((f) => f.id === flavor);
const labelOf = (flavor: Flavor) =>
  FLAVORS.find((f) => f.id === flavor)?.label ?? flavor;

/** A pair has no order: this puts it in the book's order of flavors. */
export function sortPair(a: Flavor, b: Flavor): FlavorPair {
  return order(a) <= order(b) ? [a, b] : [b, a];
}

/** One id for a pair, whichever way it was written. */
export const pairKey = ([a, b]: FlavorPair): string => sortPair(a, b).join('+');

/** "Doce + Umami". */
export const pairLabel = ([a, b]: FlavorPair): string => {
  const [first, second] = sortPair(a, b);
  return `${labelOf(first)} + ${labelOf(second)}`;
};

export const flavorLabel = labelOf;

/** The 15 combinations of five flavors, a flavor with itself included. */
export const FLAVOR_PAIRS: FlavorPair[] = FLAVORS.flatMap((first, i) =>
  FLAVORS.slice(i).map((second): FlavorPair => [first.id, second.id]),
);

/** What each kind of choice offers, with the words the book prints (it says "furioso" here). */
export const CHOICES: Record<
  FeatureChoice,
  { field: string; pick: string; options: readonly string[] }
> = {
  condition: {
    field: 'Condição',
    pick: 'uma condição',
    options: [
      'Atordoado',
      'Furioso',
      'Envenenado',
      'Abalado',
      'Lento',
      'Fraco',
    ],
  },
  'damage-type': {
    field: 'Tipo de dano',
    pick: 'um tipo de dano',
    options: ['Fogo', 'Gelo', 'Raio', 'Terra', 'Veneno'],
  },
  attribute: {
    field: 'Atributo',
    pick: 'um atributo',
    options: ['Destreza', 'Astúcia', 'Vigor', 'Vontade'],
  },
};

/** What an effect Entry asks the player to pick; null when nothing. */
export const effectChoice = (entry: EntrySummary): FeatureChoice | null =>
  (entry.details as FeatureDetails).choice ?? null;

/** The effects of the d12 table, by name. */
export const recipeEffects = (entries: EntrySummary[]): EntrySummary[] =>
  entries
    .filter(
      (e) =>
        e.type === 'feature' &&
        (e.details as FeatureDetails).kind === 'cookbook',
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'pt'));

/** The recipes that name a pair and an effect; one typed in before the lists has neither. */
const recorded = (ch: Character, leaving?: string) =>
  ch.features.filter(
    (f) =>
      f.kind === 'cookbook' && f.id !== leaving && f.flavors && f.slug !== null,
  );

/** The pairs the recipes already use. */
export const recordedPairs = (ch: Character, leaving?: string): Set<string> =>
  new Set(recorded(ch, leaving).map((f) => pairKey(f.flavors!)));

/** "Causar dano (Fogo)": the effect with its choice, as the book's identity rule sees it. */
export const effectText = (name: string, choice?: string) =>
  choice ? `${name} (${choice})` : name;

/** Whether a recipe already has this effect with this choice. */
export const effectUsed = (
  ch: Character,
  slug: string,
  choice: string | undefined,
  leaving?: string,
): boolean =>
  recorded(ch, leaving).some(
    (f) => f.slug === slug && (f.choice ?? '') === (choice ?? ''),
  );

export interface RecipeDraft {
  entry: EntrySummary;
  flavors: FlavorPair;
  choice?: string;
}

export type RecipeCheck = { ok: true } | { ok: false; reason: string };

/** Whether this recipe can join the character's: a new pair, an effect not yet in use. */
export function recipeCheck(
  ch: Character,
  { entry, flavors, choice }: RecipeDraft,
  leaving?: string,
): RecipeCheck {
  const asks = effectChoice(entry);
  if (asks && !choice) {
    return {
      ok: false,
      reason: `Escolha ${CHOICES[asks].pick} para ${entry.name}.`,
    };
  }
  if (recordedPairs(ch, leaving).has(pairKey(flavors))) {
    return {
      ok: false,
      reason: `A combinação ${pairLabel(flavors)} já está na ficha de receitas.`,
    };
  }
  if (effectUsed(ch, entry.slug, choice, leaving)) {
    return {
      ok: false,
      reason: `Outra receita já tem este efeito, ${effectText(entry.name, choice)}: duas combinações não podem ter efeitos idênticos.`,
    };
  }
  return { ok: true };
}

/** "Doce + Umami: Causar dano (Fogo)"; a recipe typed in before the lists is just its name. */
export const recipeLine = (f: CharacterFeature): string =>
  f.flavors
    ? `${pairLabel(f.flavors)}: ${effectText(f.name, f.choice)}`
    : f.name;

/** How many ingredients the character carries; one with no quantity counts as one. */
export const ingredientTotal = (ch: Character): number =>
  ch.features
    .filter((f) => f.kind === 'ingredient')
    .reduce((sum, f) => sum + (f.quantity ?? 1), 0);

const CULINARIA = 'culinaria';

/** The NP of the Poder Culinária, or null when the character does not have it. */
export function culinariaLevel(ch: Character): number | null {
  const skill = ch.classes
    .flatMap((c) => c.skills)
    .find((s) => s.slug === CULINARIA);
  return skill ? skill.level : null;
}

/** How many ingredients Culinária lets the character carry (10 + NP × 5); null without it. */
export function carryLimit(ch: Character): number | null {
  const np = culinariaLevel(ch);
  return np === null ? null : 10 + np * 5;
}

/** A warning when the ingredients are above the limit. A warning only. */
export function ingredientWarning(ch: Character): string | null {
  const np = culinariaLevel(ch);
  const limit = carryLimit(ch);
  const total = ingredientTotal(ch);
  if (np === null || limit === null || total <= limit) return null;
  return `Acima do limite: o Poder Culinária permite carregar ${limit} ingredientes (10 + NP ${np} × 5) e o personagem tem ${total}. Nada foi removido.`;
}

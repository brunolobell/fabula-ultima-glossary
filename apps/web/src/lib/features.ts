import type { FeatureKind as EntryFeatureKind } from '../api/types';
import type { Character } from './character/model';

/**
 * Character Features: the options a character takes from a Class sub-system,
 * plus its Peculiaridade. A kind with `feature` Entries is picked from them (or
 * typed in); the others are typed in. Peculiaridade is its own Entry Type.
 */
export type FeatureKind = EntryFeatureKind | 'peculiarity';

export interface FeatureKindInfo {
  id: FeatureKind;
  label: string;
  /** Agrees with the label, for "Escolha uma dança". */
  article: 'um' | 'uma';
  /**
   * Slugs of the Classes that give it; empty = always offered. `project` is the
   * exception: it follows the `projects` trait of any Class.
   */
  classes: string[];
  /** A line about the kind, shown in the dialog and over its group in the tab. */
  note: string | null;
  /**
   * Set for a read-only kind: nothing is picked or typed, and the options the
   * NP of this Skill opens are listed instead. `np` gives the NP that opens an
   * option, from its name.
   */
  opened: { skill: string; np: (name: string) => number } | null;
}

/**
 * The NP of the Poder Invocação that opens an Invocação: an Explosão 1, a Praga
 * 2, the others 3. The Entries carry no tier for it, so the printed name decides.
 */
export function invocationNp(name: string): 1 | 2 | 3 {
  if (/\bExplosão$/.test(name)) return 1;
  if (/\bPraga$/.test(name)) return 2;
  return 3;
}

const NOTES: Partial<Record<FeatureKind, string>> = {
  // No limit is the decision: the first comes at creation, the others from the story.
  arcanum: 'Um Arcano na criação; os outros vêm da história.',
};

const OPENED: Partial<Record<FeatureKind, FeatureKindInfo['opened']>> = {
  invocation: { skill: 'invocacao', np: invocationNp },
};

const kind = (
  id: FeatureKind,
  label: string,
  article: FeatureKindInfo['article'],
  ...classes: string[]
): FeatureKindInfo => ({
  id,
  label,
  article,
  classes,
  note: NOTES[id] ?? null,
  opened: OPENED[id] ?? null,
});

export const FEATURE_KINDS: readonly FeatureKindInfo[] = [
  kind('alchemy', 'Alquimia', 'uma', 'inventor'),
  kind('infusion', 'Infusão', 'uma', 'inventor'),
  kind('magitech', 'Tecnomagia', 'uma', 'inventor'),
  kind('project', 'Projeto', 'um'),
  kind('arcanum', 'Arcano', 'um', 'arcanista'),
  kind('vehicle', 'Estrutura', 'uma', 'piloto'),
  kind('armor-module', 'Módulo de armadura', 'um', 'piloto'),
  kind('weapon-module', 'Módulo de arma', 'um', 'piloto'),
  kind('support-module', 'Módulo de suporte', 'um', 'piloto'),
  kind('cookbook', 'Receita', 'uma', 'gourmet'),
  kind('ingredient', 'Ingrediente', 'um', 'gourmet'),
  kind('dance', 'Dança', 'uma', 'dancarino'),
  kind('garden', 'Jardim', 'um', 'floralista'),
  kind('magiseed', 'Magissemente', 'uma', 'floralista'),
  kind('invocation', 'Invocação', 'uma', 'invocador'),
  kind('key', 'Escala', 'uma', 'virtuoso'),
  kind('tone', 'Tom', 'um', 'virtuoso'),
  kind('verse', 'Verso', 'um', 'virtuoso'),
  kind('psychic-gift', 'Dom', 'um', 'esper'),
  kind('symbol', 'Símbolo', 'um', 'simbolista'),
  kind('therioform', 'Terioforma', 'uma', 'mutante'),
  kind('camp-activity', 'Atividade de acampamento', 'uma'),
  kind('misc', 'Habilidade diversa', 'uma'),
  kind('peculiarity', 'Peculiaridade', 'uma'),
];

export const kindInfo = (id: FeatureKind): FeatureKindInfo =>
  FEATURE_KINDS.find((k) => k.id === id)!;

/** The kinds a character picks or types: every one that is not read-only. */
export const pickableKinds = (): readonly FeatureKindInfo[] =>
  FEATURE_KINDS.filter((k) => !k.opened);

/** The camp activities a character knows: 2, or 3 with the Peculiaridade Irmãozão. */
export function campActivityLimit(ch: Character): number {
  return ch.features.some((f) => f.slug === 'irmaozao') ? 3 : 2;
}

/** The kinds a character with these Classes is offered, in table order. */
export function offeredKinds(
  classSlugs: string[],
  classTraits: (slug: string) => string[],
): FeatureKind[] {
  const projects = classSlugs.some((s) => classTraits(s).includes('projects'));
  return pickableKinds()
    .filter(({ id, classes }) => {
      if (id === 'project') return projects;
      return (
        classes.length === 0 || classes.some((c) => classSlugs.includes(c))
      );
    })
    .map((k) => k.id);
}

/** `slug` is the Entry's (a Peculiaridade always has one); null when typed in. */
export interface CharacterFeature {
  id: string;
  kind: FeatureKind;
  name: string;
  description: string;
  slug: string | null;
}

/** The features by kind, in table order; a kind with none is left out. */
export function groupFeatures(
  features: readonly CharacterFeature[],
): { kind: FeatureKindInfo; features: CharacterFeature[] }[] {
  return FEATURE_KINDS.map((k) => ({
    kind: k,
    features: features.filter((f) => f.kind === k.id),
  })).filter((g) => g.features.length > 0);
}

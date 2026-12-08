import type { FeatureKind as EntryFeatureKind } from '../api/types';

/**
 * Character Features: the options a character takes from a Class sub-system,
 * plus its Peculiaridade. A kind with `feature` Entries is picked from them (or
 * typed in); the others are typed in. Peculiaridade is its own Entry Type.
 */
export type FeatureKind = EntryFeatureKind | 'peculiarity';

export interface FeatureKindInfo {
  id: FeatureKind;
  label: string;
  /**
   * Slugs of the Classes that give it; empty = always offered. `project` is the
   * exception: it follows the `projects` trait of any Class.
   */
  classes: string[];
}

const kind = (
  id: FeatureKind,
  label: string,
  ...classes: string[]
): FeatureKindInfo => ({ id, label, classes });

export const FEATURE_KINDS: readonly FeatureKindInfo[] = [
  kind('alchemy', 'Alquimia', 'inventor'),
  kind('infusion', 'Infusão', 'inventor'),
  kind('magitech', 'Tecnomagia', 'inventor'),
  kind('project', 'Projeto'),
  kind('arcanum', 'Arcano', 'arcanista'),
  kind('vehicle', 'Veículo', 'piloto'),
  kind('armor-module', 'Módulo de armadura', 'piloto'),
  kind('weapon-module', 'Módulo de arma', 'piloto'),
  kind('support-module', 'Módulo de suporte', 'piloto'),
  kind('cookbook', 'Receita', 'gourmet'),
  kind('ingredient', 'Ingrediente', 'gourmet'),
  kind('dance', 'Dança', 'dancarino'),
  kind('garden', 'Jardim', 'floralista'),
  kind('magiseed', 'Magissemente', 'floralista'),
  kind('invocation', 'Invocação', 'invocador'),
  kind('key', 'Escala', 'virtuoso'),
  kind('tone', 'Tom', 'virtuoso'),
  kind('verse', 'Verso', 'virtuoso'),
  kind('psychic-gift', 'Dom', 'esper'),
  kind('symbol', 'Símbolo', 'simbolista'),
  kind('therioform', 'Terioforma', 'mutante'),
  kind('camp-activity', 'Atividade de acampamento'),
  kind('misc', 'Habilidade diversa'),
  kind('peculiarity', 'Peculiaridade'),
];

/** The kinds a character with these Classes is offered, in table order. */
export function offeredKinds(
  classSlugs: string[],
  classTraits: (slug: string) => string[],
): FeatureKind[] {
  const projects = classSlugs.some((s) => classTraits(s).includes('projects'));
  return FEATURE_KINDS.filter(({ id, classes }) => {
    if (id === 'project') return projects;
    return classes.length === 0 || classes.some((c) => classSlugs.includes(c));
  }).map((k) => k.id);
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

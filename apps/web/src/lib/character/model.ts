import type { DamageType, Species } from '../../api/types';
import type { ConditionId } from '../conditions';
import type { CharacterFeature } from '../features';
import type { CustomForms, WeaponStats } from '../weaponForge';

export type AttributeKey = 'des' | 'vig' | 'ast' | 'von';
export type Die = 6 | 8 | 10 | 12;
export type Emotion =
  | 'admiracao'
  | 'inferioridade'
  | 'lealdade'
  | 'desconfianca'
  | 'afeto'
  | 'odio';

/** `name` is a copy, shown when the slug no longer exists in the book data. */
export interface EntryRef {
  slug: string;
  name: string;
}

/** `level` is the Skill Level (NP), at least 1. */
export interface SkillPick extends EntryRef {
  level: number;
}

/** `benefit` is the PV/PM choice, only meaningful for a Class with `hpOrMp`. */
export interface ClassPick extends EntryRef {
  skills: SkillPick[];
  benefit: 'hp' | 'mp' | null;
}

/** A Spell the player writes in, copied from a creature (Imitação Mágica). */
export interface TypedSpell {
  mpCost: string;
  target: string;
  duration: string;
  offensive: boolean;
  species: Species | null;
}

/**
 * `source` is the slug of the Skill or Heroic Skill that grants the Spell.
 * `slug` is null exactly when the Spell is `typed`.
 */
export interface SpellPick {
  source: string;
  slug: string | null;
  name: string;
  typed: TypedSpell | null;
}

/** The `slug` of an owned Custom Weapon: it is no Entry, and no slug has an "@". */
export const CUSTOM_WEAPON_SLUG = '@arma-personalizada';

/** The name a forged weapon has until the player types another. */
export const DEFAULT_CUSTOM_NAME = 'Arma personalizada';

/**
 * A weapon forged in the Weapon Forge. `forms` are the choices (so it can be
 * edited) and `stats` what they came to when it was forged: one entry per Form
 * (two with Mutável). Form I drives the sheet; Form II is text.
 */
export interface CustomWeapon {
  forms: CustomForms;
  stats: WeaponStats[];
}

export interface OwnedItem {
  /** Tells apart two copies of the same Equipment. */
  id: string;
  slug: string;
  name: string;
  /** Zênites taken when it was bought; absent = nothing to give back. */
  paid?: number;
  /** Set on a forged weapon, which has no Entry (`slug` is `CUSTOM_WEAPON_SLUG`). */
  custom?: CustomWeapon;
}

export type SlotId = 'mainHand' | 'offHand' | 'armor' | 'accessory';

export const SLOT_IDS: readonly SlotId[] = [
  'mainHand',
  'offHand',
  'armor',
  'accessory',
];

/** A slot holds the id of an owned item; the rest are in the Mochila. */
export interface CharacterEquipment {
  items: OwnedItem[];
  slots: Record<SlotId, string | null>;
}

export function emptyEquipment(): CharacterEquipment {
  return {
    items: [],
    slots: { mainHand: null, offHand: null, armor: null, accessory: null },
  };
}

export interface Bond {
  name: string;
  emotions: Emotion[];
}

export type AdjustableStat =
  'pv' | 'pm' | 'pi' | 'defesa' | 'defesaMagica' | 'iniciativa';

export interface Adjustment {
  stat: AdjustableStat;
  value: number;
  note: string;
}

/**
 * The "Valores iniciais": amounts added to the maximum PV, PM and PI, and the
 * number of Bonds the character may have. Kept apart from the adjustments,
 * which are the effects of Powers.
 */
export interface InitialValues {
  pv: number;
  pm: number;
  pi: number;
  bonds: number;
}

/** Resistente, Imune, Absorve, Vulnerável. */
export type AffinityCode = 'RS' | 'IM' | 'AB' | 'VU';

export interface Character {
  id: string;
  name: string;
  pronouns: string;
  level: number;
  identity: string;
  theme: string;
  origin: string;
  /** The base dice, with the level 20 and 40 raises already in them. */
  attributes: Record<AttributeKey, Die>;
  conditions: ConditionId[];
  guard: boolean;
  /** Attributes whose die is one step up for now. */
  increased: AttributeKey[];
  /** Attributes whose die is one step down for now, besides Conditions. */
  decreased: AttributeKey[];
  classes: ClassPick[];
  heroicSkills: EntryRef[];
  spells: SpellPick[];
  equipment: CharacterEquipment;
  bonds: Bond[];
  features: CharacterFeature[];
  adjustments: Adjustment[];
  initial: InitialValues;
  exp: number;
  fabulaPoints: number;
  zenit: number;
  /** The current PV, PM and PI; `null` means full. */
  current: { pv: number | null; pm: number | null; pi: number | null };
  /** A damage type with no entry has no Affinity. */
  affinities: Partial<Record<DamageType, AffinityCode>>;
  /** ISO timestamp. */
  updatedAt: string;
}

export const MIN_LEVEL = 1;
export const MAX_LEVEL = 50;
export const MAX_CLASS_LEVEL = 10;
export const MIN_CLASSES = 2;
export const MAX_OPEN_CLASSES = 3;
/** The number of Bonds a new character may have. */
export const MAX_BONDS = 6;
/** The most Bonds the "Valores iniciais" allow. */
export const MAX_BONDS_LIMIT = 12;
/** The largest offset, up or down, of the "Valores iniciais". */
export const MAX_OFFSET = 9_999;
/** The largest EXP, Pontos de Fabula, Zênites or current PV, PM and PI. */
export const MAX_COUNT = 9_999_999;

export function defaultInitial(): InitialValues {
  return { pv: 0, pm: 0, pi: 0, bonds: MAX_BONDS };
}

/** How many Bonds the character may have. */
export function bondLimit(ch: Pick<Character, 'initial'>): number {
  return ch.initial.bonds;
}

export function newCharacter(id: string, now: string): Character {
  return {
    id,
    name: '',
    pronouns: '',
    level: 5,
    identity: '',
    theme: '',
    origin: '',
    attributes: { des: 8, vig: 8, ast: 8, von: 8 },
    conditions: [],
    guard: false,
    increased: [],
    decreased: [],
    classes: [],
    heroicSkills: [],
    spells: [],
    equipment: emptyEquipment(),
    bonds: [],
    features: [],
    adjustments: [],
    initial: defaultInitial(),
    exp: 0,
    fabulaPoints: 3,
    // The book's starting money for equipment.
    zenit: 500,
    current: { pv: null, pm: null, pi: null },
    affinities: {},
    updatedAt: now,
  };
}

/** The name to show: a blank name reads "Personagem sem nome". */
export function displayName(ch: Pick<Character, 'name'>): string {
  return ch.name.trim() || 'Personagem sem nome';
}

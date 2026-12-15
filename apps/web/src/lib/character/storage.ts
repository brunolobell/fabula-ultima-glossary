import type { DamageType, Species } from '../../api/types';
import { CONDITIONS } from '../conditions';
import { DAMAGE_ORDER, SPECIES_LABEL } from '../creatures';
import type { CustomForm, WeaponStats } from '../weaponForge';
import {
  FEATURE_KINDS,
  FLAVORS,
  type CharacterFeature,
  type Flavor,
} from '../features';
import {
  MAX_BONDS_LIMIT,
  MAX_COUNT,
  MAX_LEVEL,
  MAX_OFFSET,
  MIN_LEVEL,
  displayName,
  emptyEquipment,
  newCharacter,
  SLOT_IDS,
  type AdjustableStat,
  type AffinityCode,
  type AttributeKey,
  type Character,
  type CharacterEquipment,
  type ClassPick,
  type CustomWeapon,
  type Die,
  type Emotion,
  type EntryRef,
  type InitialValues,
  type OwnedItem,
  type SkillPick,
  type SpellPick,
  type TypedSpell,
} from './model';

export const STORAGE_KEY = 'codice:personagens:v1';
export const FILE_FORMAT = 'codice-do-cristal/personagem';
export const FILE_VERSION = 1;

const ATTRIBUTES: AttributeKey[] = ['des', 'vig', 'ast', 'von'];
const DICE: Die[] = [6, 8, 10, 12];
const CONDITION_IDS = CONDITIONS.map((c) => c.id);
const EMOTIONS: Emotion[] = [
  'admiracao',
  'inferioridade',
  'lealdade',
  'desconfianca',
  'afeto',
  'odio',
];
const AFFINITY_CODES: AffinityCode[] = ['RS', 'IM', 'AB', 'VU'];
const WEAPON_ATTRIBUTES = ['DES', 'VIG', 'AST', 'VON'] as const;
const SPECIES = Object.keys(SPECIES_LABEL) as Species[];
const FEATURE_KIND_IDS = FEATURE_KINDS.map((k) => k.id);
const FLAVOR_IDS = FLAVORS.map((f) => f.id);
const STATS: AdjustableStat[] = [
  'pv',
  'pm',
  'pi',
  'defesa',
  'defesaMagica',
  'iniciativa',
];

// ---- validation -----------------------------------------------------------

type Obj = Record<string, unknown>;

class Invalid extends Error {}

function isObj(v: unknown): v is Obj {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function fail(): never {
  throw new Invalid();
}

function str(v: unknown, fallback: string): string {
  if (v === undefined) return fallback;
  return typeof v === 'string' ? v : fail();
}

function int(v: unknown, min: number, max: number): number {
  return typeof v === 'number' && Number.isInteger(v) && v >= min && v <= max
    ? v
    : fail();
}

function oneOf<T>(v: unknown, allowed: readonly T[]): T {
  return allowed.includes(v as T) ? (v as T) : fail();
}

function list<T>(v: unknown, item: (x: unknown) => T): T[] {
  if (v === undefined) return [];
  return Array.isArray(v) ? v.map(item) : fail();
}

function required(v: unknown): string {
  return typeof v === 'string' ? v : fail();
}

/**
 * An integer of 0 or more. A number above `MAX_COUNT` is cut to it instead of
 * failing, so one huge value cannot cost the whole record.
 */
function capped(v: unknown): number {
  if (typeof v === 'number' && Number.isFinite(v) && v > MAX_COUNT)
    return MAX_COUNT;
  return int(v, 0, MAX_COUNT);
}

/** A count: missing gives the fallback. */
function count(v: unknown, fallback: number): number {
  return v === undefined ? fallback : capped(v);
}

function currentValueOf(v: unknown): number | null {
  return v === undefined || v === null ? null : capped(v);
}

/** A signed offset; a number beyond `MAX_OFFSET` is cut to it. */
function offset(v: unknown, fallback: number): number {
  if (v === undefined) return fallback;
  if (typeof v === 'number' && Number.isInteger(v))
    return Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, v));
  return fail();
}

function initialValues(v: unknown, base: InitialValues): InitialValues {
  if (v === undefined) return base;
  if (!isObj(v)) return fail();
  return {
    pv: offset(v.pv, base.pv),
    pm: offset(v.pm, base.pm),
    pi: offset(v.pi, base.pi),
    bonds:
      v.bonds === undefined ? base.bonds : int(v.bonds, 0, MAX_BONDS_LIMIT),
  };
}

function ref(v: unknown): EntryRef {
  if (!isObj(v)) return fail();
  return { slug: required(v.slug), name: required(v.name) };
}

function skill(v: unknown): SkillPick {
  if (!isObj(v)) return fail();
  return { ...ref(v), level: int(v.level, 1, Number.MAX_SAFE_INTEGER) };
}

function classPick(v: unknown): ClassPick {
  if (!isObj(v)) return fail();
  const benefit = v.benefit === undefined ? null : v.benefit;
  return {
    ...ref(v),
    skills: list(v.skills, skill),
    benefit: oneOf(benefit, ['hp', 'mp', null] as const),
  };
}

/**
 * Earlier versions stored the level 20 and 40 raises apart from the dice. Adds
 * the ones of the levels reached to the dice; a raise stored for a level not
 * reached is discarded. The saved character has none.
 */
function foldRaises(
  raw: unknown,
  level: number,
  attributes: Character['attributes'],
): Character['attributes'] {
  if (raw === undefined) return attributes;
  if (!isObj(raw)) return fail();
  const dice = { ...attributes };
  // JSON object keys are strings: "20" and "40" are the same keys as 20 and 40.
  for (const at of [20, 40] as const) {
    const key = oneOf(raw[at] ?? null, [...ATTRIBUTES, null]);
    if (key && level >= at) dice[key] = Math.min(12, dice[key] + 2) as Die;
  }
  return dice;
}

function typedSpell(v: unknown): TypedSpell {
  if (!isObj(v)) return fail();
  return {
    mpCost: required(v.mpCost),
    target: required(v.target),
    duration: required(v.duration),
    offensive: oneOf(v.offensive, [true, false]),
    species: oneOf(v.species ?? null, [...SPECIES, null]),
  };
}

function spellPick(v: unknown): SpellPick {
  if (!isObj(v)) return fail();
  const slug = v.slug === null ? null : required(v.slug);
  const typed = v.typed === null ? null : typedSpell(v.typed);
  // A Spell is either a Spell Entry or typed in, never both or neither.
  if ((slug === null) === (typed === null)) return fail();
  return {
    source: required(v.source),
    slug,
    name: required(v.name),
    typed,
  };
}

const RANGES = ['melee', 'ranged'] as const;

function customForm(v: unknown): CustomForm {
  if (!isObj(v)) return fail();
  return {
    category: required(v.category),
    range: oneOf(v.range, RANGES),
    accuracy: required(v.accuracy),
    customizations: list(v.customizations, required),
    damageType: v.damageType === null ? null : required(v.damageType),
  };
}

function weaponStats(v: unknown): WeaponStats {
  if (!isObj(v)) return fail();
  if (!Array.isArray(v.attributes) || v.attributes.length !== 2) return fail();
  const [a, b] = v.attributes.map((x) => oneOf(x, WEAPON_ATTRIBUTES));
  const feature = v.feature ?? null;
  if (feature !== null && !isObj(feature)) return fail();
  return {
    category: required(v.category),
    range: oneOf(v.range, RANGES),
    hands: 2,
    attributes: [a, b],
    accuracyBonus: int(v.accuracyBonus, 0, MAX_OFFSET),
    damage: int(v.damage, 0, MAX_OFFSET),
    damageType: required(v.damageType),
    defense: int(v.defense, 0, MAX_OFFSET),
    magicDefense: int(v.magicDefense, 0, MAX_OFFSET),
    martial: oneOf(v.martial, [true, false]),
    doubleAttack: oneOf(v.doubleAttack, [true, false]),
    feature:
      feature === null
        ? null
        : { name: required(feature.name), summary: required(feature.summary) },
  };
}

/** A forged weapon: both choice forms, and one or two stat blocks. */
function customWeapon(v: unknown): CustomWeapon {
  if (!isObj(v)) return fail();
  const forms = list(v.forms, customForm);
  const stats = list(v.stats, weaponStats);
  if (forms.length !== 2 || stats.length < 1 || stats.length > 2) return fail();
  return { forms: [forms[0], forms[1]], stats };
}

function ownedItem(v: unknown): OwnedItem {
  if (!isObj(v)) return fail();
  return {
    id: required(v.id),
    ...ref(v),
    ...(v.paid === undefined ? {} : { paid: count(v.paid, 0) }),
    ...(v.custom === undefined ? {} : { custom: customWeapon(v.custom) }),
  };
}

/**
 * A slot pointing at no owned item, or at one already in another slot, is
 * emptied; the items themselves are all kept.
 */
function equipment(v: unknown): CharacterEquipment {
  const out = emptyEquipment();
  if (v === undefined) return out;
  if (!isObj(v)) return fail();
  out.items = list(v.items, ownedItem);
  if (v.slots === undefined) return out;
  if (!isObj(v.slots)) return fail();
  const free = new Set(out.items.map((i) => i.id));
  for (const slot of SLOT_IDS) {
    if ((v.slots[slot] ?? null) === null) continue;
    const id = required(v.slots[slot]);
    if (free.delete(id)) out.slots[slot] = id;
  }
  return out;
}

function feature(v: unknown): CharacterFeature {
  if (!isObj(v)) return fail();
  const kind = oneOf(v.kind, FEATURE_KIND_IDS);
  const slug = v.slug === null ? null : required(v.slug);
  // A Peculiaridade is always an Entry; another kind may be typed in.
  if (kind === 'peculiarity' && slug === null) return fail();
  return {
    id: required(v.id),
    kind,
    name: required(v.name),
    description: str(v.description, ''),
    slug,
    ...gourmetFields(v),
  };
}

/**
 * What a Gourmet recipe or ingredient adds: a pair of flavors, a choice, one
 * flavor, a quantity. Each is kept only when present, so a feature typed in
 * before the lists loads exactly as it was.
 */
function gourmetFields(
  v: Obj,
): Pick<CharacterFeature, 'flavors' | 'flavor' | 'choice' | 'quantity'> {
  const out: ReturnType<typeof gourmetFields> = {};
  if (v.flavors !== undefined) {
    if (!Array.isArray(v.flavors) || v.flavors.length !== 2) return fail();
    out.flavors = [
      oneOf<Flavor>(v.flavors[0], FLAVOR_IDS),
      oneOf<Flavor>(v.flavors[1], FLAVOR_IDS),
    ];
  }
  if (v.flavor !== undefined) out.flavor = oneOf<Flavor>(v.flavor, FLAVOR_IDS);
  if (v.choice !== undefined) {
    const choice = required(v.choice);
    out.choice = choice === '' ? fail() : choice;
  }
  if (v.quantity !== undefined) out.quantity = int(v.quantity, 1, MAX_COUNT);
  return out;
}

/**
 * Checks `raw` field by field and fills what is missing from `newCharacter`.
 * Throws `Invalid` when a present field has the wrong shape.
 */
function toCharacter(raw: unknown, id: string, now: string): Character {
  if (!isObj(raw)) return fail();
  const base = newCharacter(id, now);

  let attributes = base.attributes;
  if (raw.attributes !== undefined) {
    if (!isObj(raw.attributes)) return fail();
    const a = raw.attributes;
    attributes = { ...base.attributes };
    for (const key of ATTRIBUTES) {
      if (a[key] !== undefined) attributes[key] = oneOf(a[key], DICE);
    }
  }

  let current = base.current;
  if (raw.current !== undefined) {
    if (!isObj(raw.current)) return fail();
    const c = raw.current;
    current = {
      pv: currentValueOf(c.pv),
      pm: currentValueOf(c.pm),
      pi: currentValueOf(c.pi),
    };
  }

  const affinities: Character['affinities'] = {};
  if (raw.affinities !== undefined) {
    if (!isObj(raw.affinities)) return fail();
    for (const [type, code] of Object.entries(raw.affinities)) {
      affinities[oneOf(type, DAMAGE_ORDER as readonly DamageType[])] = oneOf(
        code,
        AFFINITY_CODES,
      );
    }
  }

  const level =
    raw.level === undefined ? base.level : int(raw.level, MIN_LEVEL, MAX_LEVEL);

  return {
    id,
    name: str(raw.name, base.name),
    pronouns: str(raw.pronouns, base.pronouns),
    level,
    identity: str(raw.identity, base.identity),
    theme: str(raw.theme, base.theme),
    origin: str(raw.origin, base.origin),
    attributes: foldRaises(raw.raises, level, attributes),
    conditions: list(raw.conditions, (c) => oneOf(c, CONDITION_IDS)),
    guard:
      raw.guard === undefined ? base.guard : oneOf(raw.guard, [true, false]),
    increased: list(raw.increased, (k) => oneOf(k, ATTRIBUTES)),
    decreased: list(raw.decreased, (k) => oneOf(k, ATTRIBUTES)),
    classes: list(raw.classes, classPick),
    heroicSkills: list(raw.heroicSkills, ref),
    spells: list(raw.spells, spellPick),
    equipment: equipment(raw.equipment),
    bonds: list(raw.bonds, (b) => {
      if (!isObj(b)) return fail();
      return {
        name: str(b.name, ''),
        emotions: list(b.emotions, (e) => oneOf(e, EMOTIONS)),
      };
    }),
    features: list(raw.features, feature),
    adjustments: list(raw.adjustments, (a) => {
      if (!isObj(a)) return fail();
      if (typeof a.value !== 'number' || !Number.isFinite(a.value))
        return fail();
      return {
        stat: oneOf(a.stat, STATS),
        value: a.value,
        note: str(a.note, ''),
      };
    }),
    initial: initialValues(raw.initial, base.initial),
    exp: count(raw.exp, base.exp),
    fabulaPoints: count(raw.fabulaPoints, base.fabulaPoints),
    zenit: count(raw.zenit, 0),
    current,
    affinities,
    updatedAt: str(raw.updatedAt, now),
  };
}

// ---- browser storage ------------------------------------------------------

/**
 * The stored records as they are, unvalidated. Throws when storage cannot be
 * read or holds something that is not a map, so a write never replaces what it
 * could not read.
 */
function readRaw(): Map<string, unknown> {
  const text = localStorage.getItem(STORAGE_KEY);
  if (!text) return new Map();
  const parsed: unknown = JSON.parse(text);
  if (!isObj(parsed)) throw new Invalid();
  return new Map(Object.entries(parsed));
}

function writeRaw(all: Map<string, unknown>): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(Object.fromEntries(all)));
}

function readAll(): Map<string, Character> {
  const out = new Map<string, Character>();
  try {
    for (const [id, value] of readRaw()) {
      try {
        out.set(id, toCharacter(value, id, new Date(0).toISOString()));
      } catch {
        // skip a record that is not a character
      }
    }
  } catch {
    return new Map();
  }
  return out;
}

/**
 * Whether a record is stored under `id`, valid or not. Storage that cannot be
 * read counts as holding it: nothing proves the character is gone.
 */
export function hasStoredRecord(id: string): boolean {
  try {
    return readRaw().has(id);
  } catch {
    return true;
  }
}

export function listCharacters(): Character[] {
  return [...readAll().values()].sort((a, b) =>
    a.updatedAt < b.updatedAt ? 1 : a.updatedAt > b.updatedAt ? -1 : 0,
  );
}

export function loadCharacter(id: string): Character | null {
  return readAll().get(id) ?? null;
}

/**
 * Writes over the stored record, so a field added by a later version survives a
 * save from a tab still running this one. `raises` is the exception: it is
 * folded into the dice on load, and keeping it would raise them again.
 */
export function saveCharacter(ch: Character): boolean {
  try {
    const all = readRaw();
    const previous = all.get(ch.id);
    const record: Record<string, unknown> = {
      ...(isObj(previous) ? previous : {}),
      ...ch,
    };
    delete record.raises;
    all.set(ch.id, record);
    writeRaw(all);
    return true;
  } catch {
    return false;
  }
}

/**
 * A character taken out of storage, as stored (not validated, so a field from a
 * later version comes back too). `restoreCharacter` puts it back as it was.
 */
export interface RemovedCharacter {
  id: string;
  record: unknown;
}

/**
 * Takes the record under `id` out of storage and hands it back, or `null` when
 * there is none or storage could not be read or written (nothing is changed
 * then).
 */
export function removeCharacter(id: string): RemovedCharacter | null {
  try {
    const all = readRaw();
    if (!all.has(id)) return null;
    const record = all.get(id);
    all.delete(id);
    writeRaw(all);
    return { id, record };
  } catch {
    // storage unreadable: leave it as it is
    return null;
  }
}

/**
 * Puts a removed character back with the same id and the same data, `updatedAt`
 * included. A record that is stored under the id by now is kept (another tab
 * got there first). False when storage cannot be read or written; unreadable
 * storage is never overwritten.
 */
export function restoreCharacter(removed: RemovedCharacter): boolean {
  try {
    const all = readRaw();
    if (!all.has(removed.id)) {
      all.set(removed.id, removed.record);
      writeRaw(all);
    }
    return true;
  } catch {
    return false;
  }
}

export function deleteCharacter(id: string): void {
  removeCharacter(id);
}

export function duplicateCharacter(
  id: string,
  newId: string,
  now: string,
): Character | null {
  const original = loadCharacter(id);
  if (!original) return null;
  const copy: Character = {
    ...structuredClone(original),
    id: newId,
    name: `${displayName(original)} (cópia)`,
    updatedAt: now,
  };
  return saveCharacter(copy) ? copy : null;
}

// ---- JSON file ------------------------------------------------------------

export function exportFile(ch: Character): string {
  return JSON.stringify(
    { format: FILE_FORMAT, version: FILE_VERSION, character: ch },
    null,
    2,
  );
}

export type ImportResult =
  { ok: true; character: Character } | { ok: false; error: string };

const NOT_OURS = 'Este arquivo não é um personagem do Códice do Cristal.';

export function parseFile(
  text: string,
  newId: string,
  now: string,
): ImportResult {
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: 'O arquivo não é um JSON válido.' };
  }
  if (
    !isObj(data) ||
    data.format !== FILE_FORMAT ||
    typeof data.version !== 'number'
  ) {
    return { ok: false, error: NOT_OURS };
  }
  if (data.version > FILE_VERSION) {
    return {
      ok: false,
      error:
        'Este arquivo foi feito por uma versão mais nova do Criador de Personagem.',
    };
  }
  try {
    return {
      ok: true,
      character: { ...toCharacter(data.character, newId, now), updatedAt: now },
    };
  } catch (e) {
    if (e instanceof Invalid) return { ok: false, error: NOT_OURS };
    throw e;
  }
}

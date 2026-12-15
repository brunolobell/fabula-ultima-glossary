import type {
  ClassDetails,
  ClassTrait,
  DamageType,
  EntrySummary,
  EquipmentDetails,
  FeatureDetails,
  HeroicSkillDetails,
  SkillDetails,
  SpellDetails,
} from '../../api/types';
import { classTraitsOf } from '../classTraits';
import { SPECIES_LABEL } from '../creatures';
import { FEATURE_KINDS, type CharacterFeature } from '../features';
import { customSummary } from './customWeapon';
import {
  fitsSlot,
  itemDetails,
  itemIn,
  SLOT_LABEL,
} from './equipment';
import { flavorLabel, pairLabel, recipeLine } from './cookbook';
import { classLevel, isMastered } from './levels';
import {
  displayName,
  SLOT_IDS,
  type AdjustableStat,
  type AffinityCode,
  type Character,
  type Emotion,
  type ClassPick,
  type OwnedItem,
  type SlotId,
  type SpellPick,
} from './model';
import { costOnly, orphanSpells, type Lookup } from './spells';
import {
  classBenefits,
  computeStats,
  currentValue,
  type ClassLookup,
} from './stats';

/**
 * The character as the player JSON of Fultimator (`dataType: "pc"`), the file the
 * `fu-parser` Foundry module imports into the projectfu system. The module checks
 * the whole file against the Fultimator `Player` type before it imports anything,
 * so every key that type requires is present, and nothing here holds a value the
 * system rejects (a level below 5, a negative bonus). What the file cannot carry
 * comes back as `warnings` (this character differs) and `afterImport` (what the
 * Reader does by hand). Nothing is saved.
 */
export interface FoundryPc {
  dataType: 'pc';
  /** The Fultimator `Player` type requires both; no importer reads them. */
  id: string;
  uid: string;
  name: string;
  lvl: number;
  info: FoundryInfo;
  attributes: Record<'dexterity' | 'insight' | 'might' | 'willpower', number>;
  stats: Record<'hp' | 'mp' | 'ip', { current: number; max: number }>;
  modifiers: FoundryModifiers;
  affinities: Record<FoundryElement, FoundryAffinity>;
  classes: FoundryClass[];
  weapons: FoundryWeapon[];
  customWeapons: [];
  armor: FoundryArmor[];
  shields: FoundryArmor[];
  accessories: FoundryAccessory[];
  items: FoundryItem[];
  consumables: [];
  notes: FoundryNote[];
  quirk?: FoundryQuirk;
}

export interface FoundryPcExport {
  pc: FoundryPc;
  /** This character will differ in Foundry. */
  warnings: string[];
  /** What the importer cannot do, and the Reader does by hand. */
  afterImport: string[];
}

type FoundryElement =
  | 'physical'
  | 'wind'
  | 'bolt'
  | 'dark'
  | 'earth'
  | 'fire'
  | 'ice'
  | 'light'
  | 'poison';
type FoundryWeaponCategory =
  | 'Arcane'
  | 'Bow'
  | 'Flail'
  | 'Firearm'
  | 'Spear'
  | 'Thrown'
  | 'Heavy'
  | 'Dagger'
  | 'Brawling'
  | 'Sword';
type FoundryAffinity = 'rs' | 'im' | 'ab' | 'vu' | '';
type FoundryAttribute = 'dexterity' | 'insight' | 'might' | 'will';

interface FoundryInfo {
  pronouns: string;
  identity: string;
  theme: string;
  origin: string;
  description: string;
  imgurl: string;
  exp: number;
  fabulapoints: number;
  zenit: number;
  bonds: FoundryBond[];
}

interface FoundryBond {
  name: string;
  admiration: boolean;
  inferiority: boolean;
  /** Spelled so in the Fultimator type. */
  loyality: boolean;
  mistrust: boolean;
  affection: boolean;
  hatred: boolean;
}

interface FoundryModifiers {
  hp: number;
  mp: number;
  ip: number;
  def: number;
  mdef: number;
  init: number;
  meleePrec: number;
  rangedPrec: number;
  magicPrec: number;
}

/** Filled by the Classes, Skills and Spells (see `foundry.ts` below). */
export interface FoundryClass {
  name: string;
  lvl: number;
  benefits: {
    hpplus: number;
    mpplus: number;
    ipplus: number;
    martials: Record<'melee' | 'ranged' | 'armor' | 'shields', boolean>;
    rituals: { ritualism: boolean };
  };
  skills: FoundrySkill[];
  heroic?: { name: string; description: string };
  spells: FoundrySpell[];
}

export interface FoundrySkill {
  skillName: string;
  currentLvl: number;
  maxLvl: number;
  description: string;
}

export interface FoundrySpell {
  spellType: 'default';
  name: string;
  mp: string;
  maxTargets: number;
  targetDesc: string;
  duration: string;
  description: string;
  isOffensive: boolean;
  attr1?: FoundryAttribute;
  attr2?: FoundryAttribute;
}

interface FoundryWeapon {
  name: string;
  category: FoundryWeaponCategory;
  melee: boolean;
  ranged: boolean;
  type: FoundryElement;
  hands: number;
  att1: FoundryAttribute;
  att2: FoundryAttribute;
  prec: number;
  damage: number;
  martial: boolean;
  cost: number;
  quality: string;
  isEquipped: boolean;
  damageBonus: false;
  damageReworkBonus: false;
  precBonus: false;
}

interface FoundryArmor {
  name: string;
  category: string;
  def: number;
  mdef: number;
  init: number;
  martial: boolean;
  cost: number;
  quality: string;
  isEquipped: boolean;
}

interface FoundryAccessory {
  name: string;
  cost: number;
  quality: string;
  isEquipped: boolean;
}

interface FoundryItem {
  name: string;
  description: string;
  value?: number;
  quantity: number;
}

export interface FoundryNote {
  name: string;
  description: string;
}

export interface FoundryQuirk {
  name: string;
  description: string;
  effect: string;
}

/** Foundry's system accepts a level from 5. */
const MIN_FOUNDRY_LEVEL = 5;

/** The attribute names a weapon or a Spell uses: VON is `will` here, `willpower` above. */
const CHECK_ATTRIBUTE: Record<string, FoundryAttribute> = {
  DES: 'dexterity',
  AST: 'insight',
  VIG: 'might',
  VON: 'will',
};

const CATEGORY: Record<string, FoundryWeaponCategory> = {
  Adagas: 'Dagger',
  'Armas Arcanas': 'Arcane',
  Arcos: 'Bow',
  'Armas de Arremesso': 'Thrown',
  'Armas de Fogo': 'Firearm',
  Luta: 'Brawling',
  Malhos: 'Flail',
  'Armas Pesadas': 'Heavy',
  Espadas: 'Sword',
  Lanças: 'Spear',
};

const DAMAGE: Record<string, FoundryElement> = {
  físico: 'physical',
  ar: 'wind',
  raio: 'bolt',
  trevas: 'dark',
  terra: 'earth',
  fogo: 'fire',
  gelo: 'ice',
  luz: 'light',
  veneno: 'poison',
};

/** Our damage type keys to Fultimator's: air is `wind`. */
const ELEMENT: Record<DamageType, FoundryElement> = {
  physical: 'physical',
  air: 'wind',
  bolt: 'bolt',
  dark: 'dark',
  earth: 'earth',
  fire: 'fire',
  ice: 'ice',
  light: 'light',
  poison: 'poison',
};

const AFFINITY: Record<AffinityCode, FoundryAffinity> = {
  RS: 'rs',
  IM: 'im',
  AB: 'ab',
  VU: 'vu',
};

const ADJUSTMENT_TARGET: Record<AdjustableStat, keyof FoundryModifiers> = {
  pv: 'hp',
  pm: 'mp',
  pi: 'ip',
  defesa: 'def',
  defesaMagica: 'mdef',
  iniciativa: 'init',
};

const RESOURCE_LABEL = { pv: 'PV', pm: 'PM', pi: 'PI' } as const;

const BOND_KEY: Record<Emotion, keyof Omit<FoundryBond, 'name'>> = {
  admiracao: 'admiration',
  inferioridade: 'inferiority',
  lealdade: 'loyality',
  desconfianca: 'mistrust',
  afeto: 'affection',
  odio: 'hatred',
};

const text = (value: string) => value.trim();

/** Collects what differs, without repeating a line. */
class Notes {
  readonly lines: string[] = [];
  add(line: string) {
    if (!this.lines.includes(line)) this.lines.push(line);
  }
}

/** "DES + VIG" to the two names; null when it cannot be read. */
function checkAttributes(
  accuracy: string | undefined,
): [FoundryAttribute, FoundryAttribute] | null {
  const parts = (accuracy ?? '').split('+').map((p) => p.trim().toUpperCase());
  const [a, b] = parts.map((p) => CHECK_ATTRIBUTE[p]);
  return parts.length === 2 && a && b ? [a, b] : null;
}

/** "Dado de DES +1" is a bonus of 1 to the die; a plain number is the number. */
function armorNumber(value: string | undefined): number | null {
  if (value === undefined) return 0;
  const die = /^\s*dado de (?:des|vig|ast|von)\s*(?:\+\s*(\d+))?\s*$/i.exec(
    value,
  );
  if (die) return Number(die[1] ?? 0);
  return /^\s*\d+\s*$/.test(value) ? Number(value) : null;
}

/** A shield's "+2". */
function shieldNumber(value: string | undefined): number | null {
  if (value === undefined) return 0;
  const match = /^\s*\+\s*(\d+)\s*$/.exec(value);
  return match ? Number(match[1]) : null;
}

/** What an item's text carries: its effect, then its Entry text; the summary when neither. */
function itemText(
  entry: EntrySummary,
  entryText: (slug: string) => string | undefined,
): string {
  const effect = (entry.details as EquipmentDetails).notes?.trim() ?? '';
  const body = entryText(entry.slug)?.trim() ?? '';
  const parts = [effect, body].filter(Boolean);
  return parts.length > 0 ? parts.join('\n\n') : entry.summary;
}

interface Equipment {
  weapons: FoundryWeapon[];
  armor: FoundryArmor[];
  shields: FoundryArmor[];
  accessories: FoundryAccessory[];
  items: FoundryItem[];
  /** The slots whose item is marked equipped, with its name. */
  worn: { slot: SlotId; name: string; shield: boolean }[];
}

function convertEquipment(
  ch: Character,
  lookup: Lookup,
  entryText: (slug: string) => string | undefined,
  warnings: Notes,
): Equipment {
  const out: Equipment = {
    weapons: [],
    armor: [],
    shields: [],
    accessories: [],
    items: [],
    worn: [],
  };
  const slotOf = (item: OwnedItem) =>
    SLOT_IDS.find((slot) => ch.equipment.slots[slot] === item.id);

  // The main-hand weapon comes first: the fork fills the hands in order.
  const mainHand = itemIn(ch, 'mainHand');
  const owned = mainHand
    ? [mainHand, ...ch.equipment.items.filter((i) => i !== mainHand)]
    : ch.equipment.items;

  for (const item of owned) {
    // A forged weapon has no Entry: its own stats stand in for it.
    const entry = item.custom ? undefined : lookup(item.slug);
    const d = itemDetails(item, lookup);
    if ((!entry && !item.custom) || !d) {
      warnings.add(`Entrada não encontrada: ${item.name}; vai só com o nome.`);
      out.items.push({ name: item.name, description: '', quantity: 1 });
      continue;
    }
    // The Entry's own name, else the forged weapon's.
    const label = entry ? entry.name : item.name;
    const slot = slotOf(item);
    const equipped = slot !== undefined && fitsSlot(ch, slot, lookup);
    if (slot !== undefined && !equipped) {
      warnings.add(
        `${label}: não pode ficar em ${SLOT_LABEL[slot].toLowerCase()}; vai na mochila.`,
      );
    }
    if (equipped) {
      out.worn.push({ slot, name: label, shield: d.kind === 'shield' });
    }
    const quality = entry
      ? itemText(entry, entryText)
      : customSummary(item.custom!).join('\n');
    const cost = d.cost ?? 0;
    const unknown = (what: string) =>
      warnings.add(`${label}: ${what}; confira no Foundry.`);

    if (d.kind === 'weapon') {
      const category = CATEGORY[d.category ?? ''];
      const type = DAMAGE[d.damageType ?? ''];
      if (!category || !type) unknown('categoria ou tipo de dano desconhecido');
      const attributes = checkAttributes(d.accuracy);
      if (!attributes) unknown('teste de precisão ilegível');
      const [att1, att2] = attributes ?? ['dexterity', 'dexterity'];
      out.weapons.push({
        name: label,
        category: category ?? 'Brawling',
        melee: d.range !== 'ranged',
        ranged: d.range === 'ranged',
        type: type ?? 'physical',
        hands: d.hands ?? 1,
        att1,
        att2,
        prec: d.accuracyBonus ?? 0,
        damage: d.damage ?? 0,
        martial: d.martial,
        cost,
        quality,
        isEquipped: equipped,
        damageBonus: false,
        damageReworkBonus: false,
        precBonus: false,
      });
    } else if (d.kind === 'armor' || d.kind === 'shield') {
      const armor = d.kind === 'armor';
      const read = armor ? armorNumber : shieldNumber;
      const def = read(d.defense);
      const mdef = read(d.magicDefense);
      if (def === null || mdef === null) unknown('valor de defesa ilegível');
      (armor ? out.armor : out.shields).push({
        name: label,
        category: armor ? 'Armor' : 'Shield',
        def: def ?? 0,
        mdef: mdef ?? 0,
        init: armor ? (d.initiative ?? 0) : 0,
        martial: d.martial,
        cost,
        quality,
        isEquipped: equipped,
      });
    } else if (d.kind === 'accessory') {
      out.accessories.push({
        name: label,
        cost,
        quality,
        isEquipped: equipped,
      });
    } else {
      out.items.push({
        name: label,
        description: quality,
        ...(d.cost !== null ? { value: d.cost } : {}),
        quantity: 1,
      });
    }
  }
  return out;
}

type EntryText = (slug: string) => string | undefined;

/** An Entry's text for the file: the loaded text, else its summary. */
const entryDescription = (entry: EntrySummary, entryText: EntryText) =>
  entryText(entry.slug)?.trim() || entry.summary;

const goneWarning = (name: string) =>
  `Entrada não encontrada: ${name}; vai só com o nome.`;

const TRAIT_MARTIAL = {
  melee: 'melee-weapon',
  ranged: 'ranged-weapon',
  armor: 'armor',
  shields: 'shield',
} as const satisfies Record<string, ClassTrait>;

/** What the module's "target" check and the number of targets make of a Spell's target. */
const TARGET: Record<string, [string, number]> = {
  'uma criatura': ['One creature', 1],
  'ate duas criaturas': ['Up to two creatures', 2],
  'ate tres criaturas': ['Up to three creatures', 3],
  'ate quatro criaturas': ['Up to four creatures', 4],
  'ate cinco criaturas': ['Up to five creatures', 5],
  pessoal: ['Self', 0],
  'uma arma': ['One equipped weapon', 1],
  'uma arma equipada': ['One equipped weapon', 1],
  especial: ['Special', 0],
};

const DURATION: Record<string, string> = {
  cena: 'Scene',
  instantanea: 'Instantaneous',
};

const fold = (value: string) =>
  value.normalize('NFD').replace(/[̀-ͯ]/g, '').trim().toLowerCase();

/** "10 PM" to "10", "10 × A" (per target) to "10 × T", "até 20" to "20". */
function spellCost(cost: string, name: string, warnings: Notes): string {
  const text = costOnly(cost);
  if (/^até\s*\d+$/i.test(text)) {
    const amount = text.replace(/\D/g, '');
    warnings.add(`${name}: o custo "até ${amount}" vai como ${amount} PM.`);
    return amount;
  }
  const perTarget = /^(\d+)\s*[×x]\s*[AT]$/i.exec(text);
  return perTarget ? `${perTarget[1]} × T` : text || '0';
}

/** The facts of a Spell, from its Entry or typed in. */
interface SpellFacts {
  mpCost: string;
  target: string;
  duration: string;
  offensive: boolean;
}

function convertSpell(
  pick: SpellPick,
  lookup: Lookup,
  entryText: EntryText,
  warnings: Notes,
): FoundrySpell {
  const entry = pick.slug ? lookup(pick.slug) : undefined;
  const name = entry?.name ?? pick.name;
  let facts: SpellFacts;
  const description: string[] = [];
  if (pick.typed) {
    facts = pick.typed;
    if (pick.typed.species) {
      description.push(`**Espécie:** ${SPECIES_LABEL[pick.typed.species]}`);
    }
  } else if (entry?.type === 'spell') {
    facts = entry.details as SpellDetails;
    description.push(entryDescription(entry, entryText));
  } else {
    warnings.add(goneWarning(pick.name));
    facts = { mpCost: '0', target: '', duration: '', offensive: false };
  }

  const [targetDesc, maxTargets] = TARGET[fold(facts.target)] ?? [
    facts.target.trim(),
    1,
  ];
  const duration = DURATION[fold(facts.duration)] ?? 'Special';
  if (duration === 'Special' && facts.duration.trim()) {
    description.push(`**Duração:** ${facts.duration.trim()}`);
  }
  if (pick.typed?.offensive) {
    warnings.add(`${name}: o teste de Magia vai como AST + VON.`);
  }
  return {
    spellType: 'default',
    name,
    mp: spellCost(facts.mpCost, name, warnings),
    maxTargets,
    targetDesc,
    duration,
    description: description.join('\n'),
    isOffensive: facts.offensive,
    ...(facts.offensive
      ? { attr1: 'insight' as const, attr2: 'will' as const }
      : {}),
  };
}

function convertClass(
  ch: Character,
  pick: ClassPick,
  lookup: Lookup,
  entryText: EntryText,
  classDetails: ClassLookup,
  warnings: Notes,
): FoundryClass {
  const entry = lookup(pick.slug);
  const known = entry?.type === 'class';
  if (!known) warnings.add(goneWarning(pick.name));
  const traits = known ? classTraitsOf(entry) : [];
  const benefit = classBenefits({ ...ch, classes: [pick] }, classDetails);
  if (benefit.pending.length > 0) {
    warnings.add(
      `${entry?.name ?? pick.name}: falta escolher PV ou PM; a Classe vai sem os +5.`,
    );
  }
  return {
    name: entry?.name ?? pick.name,
    lvl: classLevel(pick),
    benefits: {
      hpplus: benefit.pv,
      mpplus: benefit.pm,
      ipplus: benefit.pi,
      martials: {
        melee: traits.includes(TRAIT_MARTIAL.melee),
        ranged: traits.includes(TRAIT_MARTIAL.ranged),
        armor: traits.includes(TRAIT_MARTIAL.armor),
        shields: traits.includes(TRAIT_MARTIAL.shields),
      },
      rituals: { ritualism: traits.includes('rituals') },
    },
    skills: pick.skills.map((skill) => {
      const skillEntry = lookup(skill.slug);
      if (skillEntry?.type !== 'skill') warnings.add(goneWarning(skill.name));
      const max = (skillEntry?.details as SkillDetails | undefined)?.maxLevel;
      return {
        skillName: skillEntry?.name ?? skill.name,
        currentLvl: skill.level,
        maxLvl: Math.max(skill.level, max ?? 0),
        description: skillEntry ? entryDescription(skillEntry, entryText) : '',
      };
    }),
    spells: [],
  };
}

/**
 * The Classes with their Skills, Heroic Skills and Spells, plus the notes that
 * hold what no Class can: a Heroic Skill with no mastered Class free for it.
 */
function convertClasses(
  ch: Character,
  lookup: Lookup,
  entryText: EntryText,
  classDetails: ClassLookup,
  warnings: Notes,
): { classes: FoundryClass[]; notes: FoundryNote[] } {
  const classes = ch.classes.map((pick) =>
    convertClass(ch, pick, lookup, entryText, classDetails, warnings),
  );
  const notes: FoundryNote[] = [];

  // The importer reads one Heroic Skill per Class, and only from level 10.
  const holder = new Map<string, number>();
  const taken = new Set<number>();
  for (const heroic of ch.heroicSkills) {
    const entry = lookup(heroic.slug);
    const name = entry?.name ?? heroic.name;
    const wanted =
      (entry?.details as HeroicSkillDetails | undefined)?.requirements
        ?.classes ?? [];
    const free = ch.classes.flatMap((pick, i) =>
      isMastered(pick) && !taken.has(i) ? [i] : [],
    );
    const target =
      free.find((i) => wanted.includes(ch.classes[i].slug)) ?? free[0];
    const description = entry ? entryDescription(entry, entryText) : '';
    if (!entry) warnings.add(goneWarning(heroic.name));
    if (target === undefined) {
      warnings.add(
        `${name}: sem Classe dominada para recebê-lo; vai como anotação.`,
      );
      notes.push({ name: `Poder Heroico: ${name}`, description });
      continue;
    }
    taken.add(target);
    if (!holder.has(heroic.slug)) holder.set(heroic.slug, target);
    classes[target].heroic = { name, description };
  }

  const orphans = new Set(orphanSpells(ch, lookup));
  for (const pick of ch.spells) {
    if (orphans.has(pick)) {
      warnings.add(`${pick.name}: sem Poder que o conceda; ficou de fora.`);
      continue;
    }
    let owner = ch.classes.findIndex((c) =>
      c.skills.some((s) => s.slug === pick.source),
    );
    if (owner < 0) {
      // A feature that grants Spells (the Magisferas) goes to its own Class.
      const source = lookup(pick.source);
      const classSlug =
        source?.type === 'feature'
          ? (source.details as FeatureDetails).classSlug
          : null;
      owner = ch.classes.findIndex((c) => c.slug === classSlug);
    }
    // A Heroic Skill's Spells go to the Class that holds it, else the first.
    const target = owner >= 0 ? owner : (holder.get(pick.source) ?? 0);
    if (!classes[target]) {
      warnings.add(`${pick.name}: sem Classe para recebê-lo; ficou de fora.`);
      continue;
    }
    classes[target].spells.push(
      convertSpell(pick, lookup, entryText, warnings),
    );
  }
  return { classes, notes };
}

const kindLabel = (kind: CharacterFeature['kind']) =>
  FEATURE_KINDS.find((k) => k.id === kind)?.label ?? kind;

/** A linked feature carries its Entry text, then the note the Reader kept. */
function featureDescription(
  feature: CharacterFeature,
  entry: EntrySummary | undefined,
  entryText: EntryText,
): string {
  const own = feature.description.trim();
  if (!entry) return own;
  return [entryDescription(entry, entryText), own].filter(Boolean).join('\n\n');
}

/** The Peculiaridade as the quirk, every other feature as a note. */
function convertFeatures(
  ch: Character,
  lookup: Lookup,
  entryText: EntryText,
  warnings: Notes,
): { notes: FoundryNote[]; quirk?: FoundryQuirk } {
  const notes: FoundryNote[] = [];
  let quirk: FoundryQuirk | undefined;
  for (const feature of ch.features) {
    const entry = feature.slug ? lookup(feature.slug) : undefined;
    if (feature.slug && !entry) warnings.add(goneWarning(feature.name));
    const name = entry?.name ?? feature.name;
    const description = featureDescription(feature, entry, entryText);
    if (feature.kind === 'peculiarity' && !quirk) {
      quirk = { name, description, effect: '' };
    } else if (feature.kind === 'cookbook' && feature.flavors) {
      // A recipe is its pair of flavors and its effect, as the Markdown copy has it.
      notes.push({
        name: `${kindLabel(feature.kind)}: ${pairLabel(feature.flavors)}`,
        description: [recipeLine(feature), description]
          .filter(Boolean)
          .join('\n\n'),
      });
    } else if (feature.kind === 'ingredient' && feature.flavor) {
      // An ingredient is a flavor and a quantity; a name left blank is the flavor's.
      const flavor = flavorLabel(feature.flavor);
      const named = feature.name !== flavor ? feature.name : '';
      const note = [named, feature.description.trim()]
        .filter(Boolean)
        .join(': ');
      const entryPart = entry ? entryDescription(entry, entryText) : '';
      notes.push({
        name: `${kindLabel(feature.kind)}: ${flavor} ×${feature.quantity ?? 1}`,
        description: [note, entryPart].filter(Boolean).join('\n\n'),
      });
    } else {
      notes.push({ name: `${kindLabel(feature.kind)}: ${name}`, description });
    }
  }
  return { notes, ...(quirk ? { quirk } : {}) };
}

/**
 * The Entries whose full text the file carries: the Skills, Heroic Skills,
 * Spells, owned items and linked features that the data still has. Unique.
 */
export function foundryTextSlugs(ch: Character, lookup: Lookup): string[] {
  const slugs = [
    ...ch.classes.flatMap((c) => c.skills.map((s) => s.slug)),
    ...ch.heroicSkills.map((h) => h.slug),
    ...ch.spells.flatMap((s) => (s.slug ? [s.slug] : [])),
    ...ch.equipment.items.map((i) => i.slug),
    ...ch.features.flatMap((f) => (f.slug ? [f.slug] : [])),
  ];
  return [...new Set(slugs)].filter((slug) => lookup(slug));
}

function adjustmentTotals(ch: Character): FoundryModifiers {
  const totals: FoundryModifiers = {
    hp: 0,
    mp: 0,
    ip: 0,
    def: 0,
    mdef: 0,
    init: 0,
    meleePrec: 0,
    rangedPrec: 0,
    magicPrec: 0,
  };
  for (const a of ch.adjustments) {
    totals[ADJUSTMENT_TARGET[a.stat]] += Math.round(a.value);
  }
  return totals;
}

/**
 * Converts a character. `lookup` is the entry index; `entryText` gives an Entry's
 * text as plain text (`undefined` while it is not loaded or when it failed: the
 * summary is used instead).
 */
export function characterToFoundry(
  ch: Character,
  lookup: Lookup,
  entryText: (slug: string) => string | undefined,
): FoundryPcExport {
  const warnings = new Notes();
  const afterImport = new Notes();

  const classDetails: ClassLookup = (slug) => {
    const entry = lookup(slug);
    return entry?.type === 'class'
      ? (entry.details as ClassDetails)
      : undefined;
  };
  const stats = computeStats(ch, classDetails, lookup);

  if (ch.level < MIN_FOUNDRY_LEVEL) {
    warnings.add(
      `O Foundry não aceita nível abaixo de 5: o JSON usa nível 5; PV e PM máximos ficam ${MIN_FOUNDRY_LEVEL - ch.level} acima.`,
    );
  }

  const modifiers = adjustmentTotals(ch);
  for (const stat of ['pv', 'pm', 'pi'] as const) {
    const key = ADJUSTMENT_TARGET[stat];
    if (modifiers[key] < 0) {
      warnings.add(
        `Ajuste negativo de ${RESOURCE_LABEL[stat]} não cabe no Foundry: o máximo ficará ${-modifiers[key]} acima.`,
      );
      modifiers[key] = 0;
    }
  }

  if (
    ch.conditions.length > 0 ||
    ch.guard ||
    ch.increased.length > 0 ||
    ch.decreased.length > 0
  ) {
    warnings.add(
      'Condições, Guarda, aumentos e reduções não vão no JSON: ligue-os no Foundry.',
    );
  }

  const current = {
    pv: currentValue(ch, 'pv', stats),
    pm: currentValue(ch, 'pm', stats),
    pi: currentValue(ch, 'pi', stats),
  };
  if (current.pv < stats.pv || current.pm < stats.pm || current.pi < stats.pi) {
    afterImport.add(
      `No FU Parser, PV, PM e PI chegam cheios: ajuste para ${current.pv}, ${current.pm} e ${current.pi}.`,
    );
  }

  const { classes, notes: heroicNotes } = convertClasses(
    ch,
    lookup,
    entryText,
    classDetails,
    warnings,
  );
  if (classes.some((c) => c.skills.length > 0)) {
    afterImport.add(
      'No FU Parser, os Poderes chegam sem Classe: escolha a Classe em cada um para o nível dela aparecer.',
    );
  }
  const features = convertFeatures(ch, lookup, entryText, warnings);

  const equipment = convertEquipment(ch, lookup, entryText, warnings);
  if (equipment.worn.length > 0) {
    const list = equipment.worn
      .map(({ slot, name }) => `${SLOT_LABEL[slot]}: ${name}`)
      .join(', ');
    afterImport.add(`No FU Parser, equipe à mão: ${list}.`);
  }
  if (
    equipment.worn.some(({ slot, shield }) => slot === 'mainHand' && shield)
  ) {
    afterImport.add(
      'Confira os dois escudos: nenhum importador equipa os dois.',
    );
  }

  const affinities = Object.fromEntries(
    (Object.values(ELEMENT) as FoundryElement[]).map((e) => [e, '']),
  ) as Record<FoundryElement, FoundryAffinity>;
  for (const [damage, code] of Object.entries(ch.affinities) as [
    DamageType,
    AffinityCode,
  ][]) {
    affinities[ELEMENT[damage]] = AFFINITY[code];
  }

  const pc: FoundryPc = {
    dataType: 'pc',
    id: ch.id,
    uid: ch.id,
    name: displayName(ch),
    lvl: Math.max(MIN_FOUNDRY_LEVEL, ch.level),
    info: {
      pronouns: text(ch.pronouns),
      identity: text(ch.identity),
      theme: text(ch.theme),
      origin: text(ch.origin),
      description: '',
      imgurl: '',
      exp: ch.exp,
      fabulapoints: ch.fabulaPoints,
      zenit: ch.zenit,
      bonds: ch.bonds.map((bond) => {
        const out: FoundryBond = {
          name: bond.name,
          admiration: false,
          inferiority: false,
          loyality: false,
          mistrust: false,
          affection: false,
          hatred: false,
        };
        for (const emotion of bond.emotions) out[BOND_KEY[emotion]] = true;
        return out;
      }),
    },
    attributes: {
      dexterity: ch.attributes.des,
      insight: ch.attributes.ast,
      might: ch.attributes.vig,
      willpower: ch.attributes.von,
    },
    stats: {
      hp: { current: current.pv, max: stats.pv },
      mp: { current: current.pm, max: stats.pm },
      ip: { current: current.pi, max: stats.pi },
    },
    modifiers,
    affinities,
    classes,
    weapons: equipment.weapons,
    customWeapons: [],
    armor: equipment.armor,
    shields: equipment.shields,
    accessories: equipment.accessories,
    items: equipment.items,
    consumables: [],
    notes: [...heroicNotes, ...features.notes],
    ...(features.quirk ? { quirk: features.quirk } : {}),
  };

  return { pc, warnings: warnings.lines, afterImport: afterImport.lines };
}

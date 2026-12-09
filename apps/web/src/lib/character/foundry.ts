import type {
  ClassDetails,
  DamageType,
  EntrySummary,
  EquipmentDetails,
} from '../../api/types';
import { detailsOf, fitsSlot, itemIn, SLOT_LABEL } from './equipment';
import {
  displayName,
  SLOT_IDS,
  type AdjustableStat,
  type AffinityCode,
  type Character,
  type Emotion,
  type OwnedItem,
  type SlotId,
} from './model';
import type { Lookup } from './spells';
import { computeStats, currentValue, type ClassLookup } from './stats';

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
  category: string;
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

const CATEGORY: Record<string, string> = {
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
    const entry = lookup(item.slug);
    const d = detailsOf(item.slug, lookup);
    if (!entry || !d) {
      warnings.add(`Entrada não encontrada: ${item.name}; vai só com o nome.`);
      out.items.push({ name: item.name, description: '', quantity: 1 });
      continue;
    }
    const slot = slotOf(item);
    const equipped = slot !== undefined && fitsSlot(ch, slot, lookup);
    if (slot !== undefined && !equipped) {
      warnings.add(
        `${entry.name}: não pode ficar em ${SLOT_LABEL[slot].toLowerCase()}; vai na mochila.`,
      );
    }
    if (equipped) {
      out.worn.push({ slot, name: entry.name, shield: d.kind === 'shield' });
    }
    const quality = itemText(entry, entryText);
    const cost = d.cost ?? 0;
    const unknown = (what: string) =>
      warnings.add(`${entry.name}: ${what}; confira no Foundry.`);

    if (d.kind === 'weapon') {
      const category = CATEGORY[d.category ?? ''];
      const type = DAMAGE[d.damageType ?? ''];
      if (!category || !type) unknown('categoria ou tipo de dano desconhecido');
      const attributes = checkAttributes(d.accuracy);
      if (!attributes) unknown('teste de precisão ilegível');
      const [att1, att2] = attributes ?? ['dexterity', 'dexterity'];
      out.weapons.push({
        name: entry.name,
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
        name: entry.name,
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
        name: entry.name,
        cost,
        quality,
        isEquipped: equipped,
      });
    } else {
      out.items.push({
        name: entry.name,
        description: quality,
        ...(d.cost !== null ? { value: d.cost } : {}),
        quantity: 1,
      });
    }
  }
  return out;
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
    warnings.add('O Foundry não aceita nível abaixo de 5: o JSON usa nível 5.');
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
    classes: [],
    weapons: equipment.weapons,
    customWeapons: [],
    armor: equipment.armor,
    shields: equipment.shields,
    accessories: equipment.accessories,
    items: equipment.items,
    consumables: [],
    notes: [],
  };

  return { pc, warnings: warnings.lines, afterImport: afterImport.lines };
}

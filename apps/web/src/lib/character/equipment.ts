import type {
  ClassTrait,
  EntrySummary,
  EquipmentDetails,
} from '../../api/types';
import { classTraitsOf } from '../classTraits';
import { customDetails, customMissingTrait } from './customWeapon';
import {
  MAX_COUNT,
  SLOT_IDS,
  type AttributeKey,
  type Character,
  type Die,
  type EntryRef,
  type OwnedItem,
  type SlotId,
} from './model';
import type { Lookup } from './spells';

export const SLOT_LABEL: Record<SlotId, string> = {
  mainHand: 'Mão principal',
  offHand: 'Mão secundária',
  armor: 'Armadura',
  accessory: 'Acessório',
};

const DUAL_SHIELD = 'duplo-escudeiro';
const BASE_BUDGET = 500;
const BUDGET_PER_LEVEL = 50;
/** Above this level the book's starting money grows and rare items are offered. */
const STARTING_LEVEL = 5;

/** The Equipment data of an owned item; undefined when the data has none. */
export function detailsOf(
  slug: string,
  lookup: Lookup,
): EquipmentDetails | undefined {
  const entry = lookup(slug);
  return entry?.type === 'equipment'
    ? (entry.details as EquipmentDetails)
    : undefined;
}

/** The Equipment data of an owned item: a forged weapon carries its own. */
export function itemDetails(
  item: OwnedItem,
  lookup: Lookup,
): EquipmentDetails | undefined {
  return item.custom ? customDetails(item) : detailsOf(item.slug, lookup);
}

/** The item in `slot`, if any. */
export function itemIn(ch: Character, slot: SlotId): OwnedItem | undefined {
  const id = ch.equipment.slots[slot];
  return ch.equipment.items.find((i) => i.id === id);
}

function detailsIn(ch: Character, slot: SlotId, lookup: Lookup) {
  const item = itemIn(ch, slot);
  return item && itemDetails(item, lookup);
}

/** The main hand holds a two-handed weapon, so the off hand stays empty. */
export function offHandTaken(ch: Character, lookup: Lookup): boolean {
  const main = detailsIn(ch, 'mainHand', lookup);
  return main?.kind === 'weapon' && main.hands === 2;
}

/** The starting money the book suggests for a character created at `level`. */
export function budget(level: number): number {
  return level <= STARTING_LEVEL
    ? BASE_BUDGET
    : BASE_BUDGET + BUDGET_PER_LEVEL * level;
}

/** What can be bought at `level`: rare items only above the starting level. */
export function catalog(
  entries: readonly EntrySummary[],
  level: number,
): EntrySummary[] {
  return entries
    .filter(
      (e) =>
        e.type === 'equipment' &&
        (level > STARTING_LEVEL ||
          (e.details as EquipmentDetails).rarity !== 'rare'),
    )
    .sort((a, b) => a.name.localeCompare(b.name, 'pt-BR'));
}

function fits(
  ch: Character,
  details: EquipmentDetails,
  slot: SlotId,
  lookup: Lookup,
): boolean {
  const offHand = slot === 'offHand' && !offHandTaken(ch, lookup);
  switch (details.kind) {
    case 'weapon':
      return slot === 'mainHand' || (details.hands !== 2 && offHand);
    case 'shield':
      return (
        offHand ||
        (slot === 'mainHand' &&
          ch.classes.some((c) => c.skills.some((s) => s.slug === DUAL_SHIELD)))
      );
    case 'armor':
      return slot === 'armor';
    case 'accessory':
      return slot === 'accessory';
    default:
      return false;
  }
}

export function canEquip(
  ch: Character,
  itemId: string,
  slot: SlotId,
  lookup: Lookup,
): boolean {
  const item = ch.equipment.items.find((i) => i.id === itemId);
  const details = item && itemDetails(item, lookup);
  return !!details && fits(ch, details, slot, lookup);
}

/**
 * Whether what is in `slot` may still be there (a Duplo Escudeiro can be lost
 * with two shields on). An empty slot is fine.
 */
export function fitsSlot(ch: Character, slot: SlotId, lookup: Lookup): boolean {
  const item = itemIn(ch, slot);
  return !item || canEquip(ch, item.id, slot, lookup);
}

function withSlots(
  ch: Character,
  slots: Character['equipment']['slots'],
): Character {
  return { ...ch, equipment: { ...ch.equipment, slots } };
}

/** Moves an item into `slot`; a two-handed weapon empties the off hand. */
export function equip(
  ch: Character,
  itemId: string,
  slot: SlotId,
  lookup: Lookup,
): Character {
  if (!canEquip(ch, itemId, slot, lookup)) return ch;
  const slots = { ...ch.equipment.slots };
  for (const other of SLOT_IDS) {
    if (slots[other] === itemId) slots[other] = null;
  }
  slots[slot] = itemId;
  const next = withSlots(ch, slots);
  return slot === 'mainHand' && offHandTaken(next, lookup)
    ? unequip(next, 'offHand')
    : next;
}

export function unequip(ch: Character, slot: SlotId): Character {
  return withSlots(ch, { ...ch.equipment.slots, [slot]: null });
}

/** Buys the item with the character's Zênites; no-op when they are not enough. */
export function addItem(
  ch: Character,
  ref: EntryRef,
  id: string,
  price = 0,
): Character {
  if (price > ch.zenit) return ch;
  const item = {
    id,
    slug: ref.slug,
    name: ref.name,
    ...(price > 0 ? { paid: price } : {}),
  };
  return {
    ...ch,
    zenit: ch.zenit - price,
    equipment: { ...ch.equipment, items: [...ch.equipment.items, item] },
  };
}

/** Drops the item, empties the slot that had it and gives back what was paid. */
export function removeItem(ch: Character, itemId: string): Character {
  const slots = { ...ch.equipment.slots };
  for (const slot of SLOT_IDS) {
    if (slots[slot] === itemId) slots[slot] = null;
  }
  const items = ch.equipment.items.filter((i) => i.id !== itemId);
  const paid = ch.equipment.items.find((i) => i.id === itemId)?.paid ?? 0;
  const zenit = Math.min(MAX_COUNT, ch.zenit + paid);
  return { ...ch, zenit, equipment: { items, slots } };
}

/** "Dado de DES +1" (the die plus the bonus) or a plain number. */
function armorValue(
  text: string,
  dice: Record<AttributeKey, Die>,
): number | null {
  const die = /^\s*dado de (des|vig|ast|von)\s*(?:\+\s*(\d+))?\s*$/i.exec(text);
  if (die) {
    return dice[die[1].toLowerCase() as AttributeKey] + Number(die[2] ?? 0);
  }
  return /^\s*\d+\s*$/.test(text) ? Number(text) : null;
}

/** A shield's "+2". */
function shieldBonus(text: string): number | null {
  const match = /^\s*\+\s*(\d+)\s*$/.exec(text);
  return match ? Number(match[1]) : null;
}

export interface EquippedNumbers {
  /** The armor's Defesa; null keeps the die. */
  defesa: number | null;
  defesaMagica: number | null;
  /** What the shields add. */
  bonusDefesa: number;
  bonusDefMagica: number;
  iniciativa: number;
  /** Names of equipped items with a value that cannot be read. */
  unreadable: string[];
}

/**
 * What the armor and the shields change. An item that does not fit its slot,
 * or that the data no longer has, changes nothing.
 */
export function equippedNumbers(
  ch: Character,
  lookup: Lookup,
  dice: Record<AttributeKey, Die>,
): EquippedNumbers {
  const out: EquippedNumbers = {
    defesa: null,
    defesaMagica: null,
    bonusDefesa: 0,
    bonusDefMagica: 0,
    iniciativa: 0,
    unreadable: [],
  };
  for (const slot of SLOT_IDS) {
    const item = itemIn(ch, slot);
    const d = item && itemDetails(item, lookup);
    if (!item || !d || !fitsSlot(ch, slot, lookup)) continue;
    let unreadable = false;
    const read = (
      text: string | undefined,
      parse: (text: string) => number | null,
    ) => {
      if (text === undefined) return null;
      const value = parse(text);
      if (value === null) unreadable = true;
      return value;
    };
    if (d.kind === 'armor') {
      const parse = (text: string) => armorValue(text, dice);
      out.defesa = read(d.defense, parse);
      out.defesaMagica = read(d.magicDefense, parse);
      out.iniciativa = d.initiative ?? 0;
    } else if (d.kind === 'shield') {
      out.bonusDefesa += read(d.defense, shieldBonus) ?? 0;
      out.bonusDefMagica += read(d.magicDefense, shieldBonus) ?? 0;
    }
    if (item.custom) {
      // Aumento na Defesa and Defesa Mágica; Form I only.
      out.bonusDefesa += item.custom.stats[0].defense;
      out.bonusDefMagica += item.custom.stats[0].magicDefense;
    }
    if (unreadable) out.unreadable.push(item.name);
  }
  return out;
}

/** The free benefits of the character's Classes. */
export function characterTraits(ch: Character, lookup: Lookup): ClassTrait[] {
  return ch.classes.flatMap((c) => {
    const entry = lookup(c.slug);
    return entry?.type === 'class' ? classTraitsOf(entry) : [];
  });
}

/** `missingTrait` for an owned item: a forged weapon checks each of its Forms. */
export function itemMissingTrait(
  item: OwnedItem,
  lookup: Lookup,
  classTraits: readonly ClassTrait[],
): ClassTrait | null {
  if (item.custom) return customMissingTrait(item.custom, classTraits);
  const d = detailsOf(item.slug, lookup);
  return d ? missingTrait(d, classTraits) : null;
}

/** The benefit a martial item needs and no Class gives; null when it may be used. */
export function missingTrait(
  d: EquipmentDetails,
  classTraits: readonly ClassTrait[],
): ClassTrait | null {
  const trait = neededTrait(d);
  return trait && !classTraits.includes(trait) ? trait : null;
}

/** The Class free benefit a martial item needs. */
function neededTrait(d: EquipmentDetails): ClassTrait | null {
  if (!d.martial) return null;
  if (d.kind === 'weapon') {
    return d.range === 'ranged' ? 'ranged-weapon' : 'melee-weapon';
  }
  return d.kind === 'armor' || d.kind === 'shield' ? d.kind : null;
}

/** The slots holding a martial item that none of the Classes allows. */
export function martialWarnings(
  ch: Character,
  lookup: Lookup,
  classTraits: readonly ClassTrait[],
): Record<SlotId, boolean> {
  const warns = (slot: SlotId) => {
    const item = itemIn(ch, slot);
    return !!item && !!itemMissingTrait(item, lookup, classTraits);
  };
  return {
    mainHand: warns('mainHand'),
    offHand: warns('offHand'),
    armor: warns('armor'),
    accessory: warns('accessory'),
  };
}

import type { ClassTrait, EquipmentDetails } from '../../api/types';
import {
  effectLines,
  type CustomForms,
  type CustomResult,
  type WeaponStats,
} from '../weaponForge';
import {
  CUSTOM_WEAPON_SLUG,
  DEFAULT_CUSTOM_NAME,
  MAX_COUNT,
  type Character,
  type CustomWeapon,
  type OwnedItem,
} from './model';

// A weapon forged in the Weapon Forge, owned by a character. It has no Entry,
// so it carries its own stats (`OwnedItem.custom`) and reads like a weapon of
// the book through `customDetails`. Form I drives the sheet; Form II is text.

/** What a forge result came to, kept with the choices that made it. */
export function weaponFromForms(
  result: CustomResult,
  forms: CustomForms,
): CustomWeapon {
  return { forms, stats: result.forms };
}

/** The Equipment data of a forged weapon: always two-handed (the Rule says so). */
export function customDetails(item: OwnedItem): EquipmentDetails | undefined {
  const { custom } = item;
  if (!custom) return undefined;
  const [first] = custom.stats;
  return {
    kind: 'weapon',
    rarity: 'custom',
    martial: custom.stats.some((s) => s.martial),
    cost: item.paid ?? null,
    category: first.category,
    accuracy: `${first.attributes[0]} + ${first.attributes[1]}`,
    accuracyBonus: first.accuracyBonus,
    damage: first.damage,
    damageType: first.damageType,
    hands: 2,
    range: first.range,
    notes: null,
  };
}

/**
 * The benefit a martial Form needs and no Class gives, Form II included; null
 * when the weapon may be used.
 */
export function customMissingTrait(
  weapon: CustomWeapon,
  classTraits: readonly ClassTrait[],
): ClassTrait | null {
  for (const stats of weapon.stats) {
    if (!stats.martial) continue;
    const trait: ClassTrait =
      stats.range === 'ranged' ? 'ranged-weapon' : 'melee-weapon';
    if (!classTraits.includes(trait)) return trait;
  }
  return null;
}

const nameOf = (name: string) => name.trim() || DEFAULT_CUSTOM_NAME;

/**
 * Buys a forged weapon: adds it and takes `price` from the zênites. No-op
 * when they are not enough.
 */
export function forgeItem(
  ch: Character,
  id: string,
  name: string,
  weapon: CustomWeapon,
  price: number,
): Character {
  if (price > ch.zenit) return ch;
  const item: OwnedItem = {
    id,
    slug: CUSTOM_WEAPON_SLUG,
    name: nameOf(name),
    ...(price > 0 ? { paid: price } : {}),
    custom: weapon,
  };
  return {
    ...ch,
    zenit: ch.zenit - price,
    equipment: { ...ch.equipment, items: [...ch.equipment.items, item] },
  };
}

/**
 * Rebuilds a forged weapon: charges or refunds the difference from what was
 * paid, and `price` becomes the new `paid`. No-op when the item is not a
 * forged weapon or the extra cost is more than the zênites. Its slot stays.
 */
export function reforgeItem(
  ch: Character,
  itemId: string,
  name: string,
  weapon: CustomWeapon,
  price: number,
): Character {
  const old = ch.equipment.items.find((i) => i.id === itemId);
  if (!old?.custom) return ch;
  const difference = price - (old.paid ?? 0);
  if (difference > ch.zenit) return ch;
  const item: OwnedItem = {
    id: old.id,
    slug: old.slug,
    name: nameOf(name),
    ...(price > 0 ? { paid: price } : {}),
    custom: weapon,
  };
  return {
    ...ch,
    zenit: Math.min(MAX_COUNT, ch.zenit - difference),
    equipment: {
      ...ch.equipment,
      items: ch.equipment.items.map((i) => (i.id === itemId ? item : i)),
    },
  };
}

/** "Espadas (marcial), corpo a corpo. Precisão (DES + VIG) +2, dano (RA + 10) físico." */
export function customStatLine(stats: WeaponStats): string {
  const bonus = stats.accuracyBonus > 0 ? ` +${stats.accuracyBonus}` : '';
  return `${stats.category}${stats.martial ? ' (marcial)' : ''}, ${
    stats.range === 'melee' ? 'corpo a corpo' : 'à distância'
  }. Precisão (${stats.attributes[0]} + ${stats.attributes[1]})${bonus}, dano (RA + ${stats.damage}) ${stats.damageType}.`;
}

/** One line per Form: the stat line, then the effects (defenses, double attack). */
export function customSummary(weapon: CustomWeapon): string[] {
  const two = weapon.stats.length > 1;
  return weapon.stats.map((stats, index) => {
    const line = [customStatLine(stats), ...effectLines(stats)].join(' ');
    return two ? `Forma ${index === 0 ? 'I' : 'II'}: ${line}` : line;
  });
}

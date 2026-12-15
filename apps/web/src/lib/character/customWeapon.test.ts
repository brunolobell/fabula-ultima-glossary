import { describe, expect, it } from 'vitest';
import { customWeaponRules } from '../../../../api/src/database/seed-data/weapon-forge-data';
import { computeCustom, emptyForms, type CustomForms } from '../weaponForge';
import {
  customDetails,
  customMissingTrait,
  customStatLine,
  customSummary,
  forgeItem,
  reforgeItem,
  weaponFromForms,
} from './customWeapon';
import {
  equip,
  equippedNumbers,
  itemDetails,
  martialWarnings,
  removeItem,
} from './equipment';
import { CUSTOM_WEAPON_SLUG, newCharacter, type Character } from './model';
import { currentDice } from './stats';

const rules = customWeaponRules;
const none = () => undefined;

/** A complete Form I: Espadas, DES + VIG, Certeira, Poderosa, Aumento na Defesa. */
function forms(ids: string[], patch: Partial<CustomForms[0]> = {}): CustomForms {
  const out = emptyForms(rules);
  out[0] = {
    ...out[0],
    category: 'Espadas',
    accuracy: 'DES + VIG',
    customizations: ids,
    ...patch,
  };
  return out;
}

const SIMPLE = forms(['certeira', 'aumento-na-defesa', 'poderosa']);

function built(f: CustomForms) {
  const result = computeCustom(rules, f);
  return { result, weapon: weaponFromForms(result, f) };
}

const rich = (zenit: number): Character => ({
  ...newCharacter('a', '2026-01-01T00:00:00.000Z'),
  zenit,
});

describe('weaponFromForms', () => {
  it('keeps the choices and the stats of the one Form', () => {
    const { weapon } = built(SIMPLE);
    expect(weapon.forms).toEqual(SIMPLE);
    expect(weapon.stats).toHaveLength(1);
    expect(weapon.stats[0]).toMatchObject({
      category: 'Espadas',
      damage: 10,
      defense: 2,
      accuracyBonus: 2,
      martial: true,
    });
  });

  it('keeps both Forms of a Mutável weapon', () => {
    const f = forms(['mutavel', 'certeira', 'poderosa']);
    f[1] = { ...f[1], category: 'Arcos', range: 'ranged', customizations: ['certeira'] };
    const { weapon } = built(f);
    expect(weapon.stats).toHaveLength(2);
    expect(weapon.stats[1].range).toBe('ranged');
  });
});

describe('customDetails', () => {
  it('reads as a two-handed weapon of Form I', () => {
    const { weapon } = built(SIMPLE);
    const d = customDetails({
      id: 'x',
      slug: CUSTOM_WEAPON_SLUG,
      name: 'Lâmina',
      paid: 300,
      custom: weapon,
    })!;
    expect(d).toMatchObject({
      kind: 'weapon',
      rarity: 'custom',
      hands: 2,
      range: 'melee',
      category: 'Espadas',
      accuracy: 'DES + VIG',
      accuracyBonus: 2,
      damage: 10,
      damageType: 'físico',
      martial: true,
      cost: 300,
    });
  });

  it('is martial when only Form II is', () => {
    const f = forms(['mutavel', 'certeira', 'aumento-na-defesa']);
    f[1] = { ...f[1], customizations: ['poderosa', 'certeira'] };
    const { weapon } = built(f);
    expect(weapon.stats[0].martial).toBe(false);
    const d = customDetails({
      id: 'x',
      slug: CUSTOM_WEAPON_SLUG,
      name: 'x',
      custom: weapon,
    })!;
    expect(d.martial).toBe(true);
  });

  it('is undefined for an item without a forged weapon', () => {
    expect(
      customDetails({ id: 'x', slug: 'adaga', name: 'Adaga' }),
    ).toBeUndefined();
  });
});

describe('customMissingTrait', () => {
  it('needs the weapon benefit of the range of a martial Form', () => {
    const { weapon } = built(SIMPLE);
    expect(customMissingTrait(weapon, [])).toBe('melee-weapon');
    expect(customMissingTrait(weapon, ['melee-weapon'])).toBeNull();
  });

  it('asks for the benefit of Form II too', () => {
    const f = forms(['mutavel', 'certeira', 'aumento-na-defesa']);
    f[1] = { ...f[1], range: 'ranged', customizations: ['poderosa', 'certeira'] };
    const { weapon } = built(f);
    expect(customMissingTrait(weapon, ['melee-weapon'])).toBe('ranged-weapon');
  });

  it('asks for nothing of a weapon that is not martial', () => {
    const { weapon } = built(forms(['certeira', 'aumento-na-defesa', 'elemental'], { damageType: 'fogo' }));
    expect(customMissingTrait(weapon, [])).toBeNull();
  });
});

describe('forgeItem', () => {
  it('adds the weapon and takes the price from the zênites', () => {
    const { weapon, result } = built(SIMPLE);
    const ch = forgeItem(rich(500), 'w1', 'Lâmina', weapon, result.total);
    expect(ch.zenit).toBe(500 - result.total);
    expect(ch.equipment.items).toEqual([
      {
        id: 'w1',
        slug: CUSTOM_WEAPON_SLUG,
        name: 'Lâmina',
        paid: result.total,
        custom: weapon,
      },
    ]);
  });

  it('does nothing when the zênites are not enough', () => {
    const { weapon, result } = built(SIMPLE);
    const start = rich(result.total - 1);
    expect(forgeItem(start, 'w1', 'Lâmina', weapon, result.total)).toBe(start);
  });

  it('falls back to the default name when it is blank', () => {
    const { weapon, result } = built(SIMPLE);
    const ch = forgeItem(rich(500), 'w1', '   ', weapon, result.total);
    expect(ch.equipment.items[0].name).toBe('Arma personalizada');
  });

  it('is refunded in full when removed', () => {
    const { weapon, result } = built(SIMPLE);
    const bought = forgeItem(rich(500), 'w1', 'Lâmina', weapon, result.total);
    expect(removeItem(bought, 'w1').zenit).toBe(500);
  });
});

describe('reforgeItem', () => {
  const start = () => {
    const { weapon, result } = built(SIMPLE);
    return forgeItem(rich(500), 'w1', 'Lâmina', weapon, result.total);
  };

  it('charges only the difference and records the new price', () => {
    const swapped = forms(['mutavel', 'certeira', 'poderosa']);
    swapped[1] = { ...swapped[1], customizations: ['certeira', 'poderosa'] };
    const next = built(swapped);
    const before = start();
    const after = reforgeItem(before, 'w1', 'Nova', next.weapon, next.result.total)!;
    const paidBefore = before.equipment.items[0].paid!;
    expect(next.result.total).toBe(paidBefore + 100);
    expect(after.zenit).toBe(before.zenit - 100);
    expect(after.equipment.items[0]).toMatchObject({
      name: 'Nova',
      paid: next.result.total,
      custom: next.weapon,
    });
  });

  it('refunds when the new weapon costs less', () => {
    const mutable = forms(['mutavel', 'certeira', 'poderosa']);
    mutable[1] = { ...mutable[1], customizations: ['certeira', 'poderosa'] };
    const first = built(mutable);
    const bought = forgeItem(rich(500), 'w1', 'Lâmina', first.weapon, first.result.total);
    const cheaper = built(SIMPLE);
    const after = reforgeItem(bought, 'w1', 'Lâmina', cheaper.weapon, cheaper.result.total)!;
    expect(after.zenit).toBe(bought.zenit + 100);
  });

  it('does nothing when the difference is more than the zênites', () => {
    const mutable = forms(['mutavel', 'certeira', 'poderosa']);
    mutable[1] = { ...mutable[1], customizations: ['certeira', 'poderosa'] };
    const next = built(mutable);
    const before = { ...start(), zenit: 99 };
    expect(reforgeItem(before, 'w1', 'x', next.weapon, next.result.total)).toBe(before);
  });

  it('keeps the weapon in its slot', () => {
    const next = built(forms(['certeira', 'elemental', 'poderosa'], { damageType: 'fogo' }));
    const worn = equip(start(), 'w1', 'mainHand', none);
    const after = reforgeItem(worn, 'w1', 'x', next.weapon, next.result.total)!;
    expect(after.equipment.slots.mainHand).toBe('w1');
  });

  it('does nothing for an item that does not exist or is not forged', () => {
    const next = built(SIMPLE);
    const before = start();
    expect(reforgeItem(before, 'zz', 'x', next.weapon, next.result.total)).toBe(before);
  });
});

describe('on the sheet', () => {
  const owned = () => {
    const { weapon, result } = built(SIMPLE);
    return forgeItem(rich(500), 'w1', 'Lâmina', weapon, result.total);
  };

  it('takes the main hand and empties the off hand', () => {
    const base = owned();
    const withOther = {
      ...base,
      equipment: {
        ...base.equipment,
        items: [
          ...base.equipment.items,
          { id: 'f', slug: 'faca', name: 'Faca' },
        ],
      },
    };
    const lookup = (slug: string) =>
      slug === 'faca'
        ? ({
            slug,
            name: 'Faca',
            type: 'equipment',
            details: { kind: 'weapon', hands: 1, rarity: 'basic', martial: false, cost: 1 },
          } as never)
        : undefined;
    const off = equip(withOther, 'f', 'offHand', lookup);
    const main = equip(off, 'w1', 'mainHand', lookup);
    expect(main.equipment.slots).toMatchObject({ mainHand: 'w1', offHand: null });
    // A two-handed weapon cannot go in the off hand.
    expect(equip(withOther, 'w1', 'offHand', lookup)).toBe(withOther);
  });

  it('adds its Defesa to the sheet only while in the main hand', () => {
    const base = owned();
    const dice = currentDice(base);
    expect(equippedNumbers(base, none, dice).bonusDefesa).toBe(0);
    const worn = equip(base, 'w1', 'mainHand', none);
    expect(equippedNumbers(worn, none, dice)).toMatchObject({
      bonusDefesa: 2,
      bonusDefMagica: 0,
    });
  });

  it('adds its Defesa Mágica', () => {
    const { weapon, result } = built(
      forms(['aumento-na-defesa-magica', 'certeira', 'aumento-na-defesa']),
    );
    const ch = equip(
      forgeItem(rich(500), 'w1', 'x', weapon, result.total),
      'w1',
      'mainHand',
      none,
    );
    expect(equippedNumbers(ch, none, currentDice(ch))).toMatchObject({
      bonusDefesa: 2,
      bonusDefMagica: 2,
    });
  });

  it('is a weapon for itemDetails', () => {
    const ch = owned();
    expect(itemDetails(ch.equipment.items[0], none)?.kind).toBe('weapon');
  });

  it('warns in its slot when no Class allows it', () => {
    const worn = equip(owned(), 'w1', 'mainHand', none);
    expect(martialWarnings(worn, none, []).mainHand).toBe(true);
    expect(martialWarnings(worn, none, ['melee-weapon']).mainHand).toBe(false);
  });
});

describe('text', () => {
  it('writes the stat line of a Form', () => {
    const { weapon } = built(SIMPLE);
    expect(customStatLine(weapon.stats[0])).toBe(
      'Espadas (marcial), corpo a corpo. Precisão (DES + VIG) +2, dano (RA + 10) físico.',
    );
  });

  it('lists one line per Form with its effects', () => {
    const { weapon } = built(SIMPLE);
    expect(customSummary(weapon)).toEqual([
      'Espadas (marcial), corpo a corpo. Precisão (DES + VIG) +2, dano (RA + 10) físico. Defesa +2.',
    ]);
    const f = forms(['mutavel', 'certeira', 'poderosa']);
    f[1] = { ...f[1], customizations: ['certeira', 'poderosa'] };
    const two = built(f).weapon;
    expect(customSummary(two).map((l) => l.slice(0, 8))).toEqual([
      'Forma I:',
      'Forma II',
    ]);
  });
});

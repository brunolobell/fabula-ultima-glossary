import { describe, expect, it } from 'vitest';
import type { EntrySummary, EquipmentDetails } from '../../api/types';
import {
  addItem,
  budget,
  canEquip,
  catalog,
  equip,
  equippedNumbers,
  fitsSlot,
  martialWarnings,
  removeItem,
  unequip,
} from './equipment';
import { newCharacter, type Character, type SlotId } from './model';

function item(
  slug: string,
  details: Partial<EquipmentDetails> & Pick<EquipmentDetails, 'kind'>,
): EntrySummary {
  return {
    id: slug,
    slug,
    name: slug,
    type: 'equipment',
    summary: '',
    source: 'livro-basico',
    page: 1,
    tags: [],
    details: { rarity: 'basic', martial: false, cost: 100, ...details },
  };
}

const ENTRIES: EntrySummary[] = [
  item('adaga', { kind: 'weapon', hands: 1, range: 'melee', cost: 150 }),
  item('arco', { kind: 'weapon', hands: 2, range: 'ranged', martial: true }),
  item('espada', { kind: 'weapon', hands: 1, range: 'melee', martial: true }),
  item('escudo', { kind: 'shield', defense: '+2' }),
  item('escudo-runico', {
    kind: 'shield',
    defense: '+2',
    magicDefense: '+3',
    martial: true,
  }),
  item('tunica', {
    kind: 'armor',
    defense: 'Dado de DES +1',
    magicDefense: 'dado de AST +2',
    initiative: -1,
  }),
  item('brigantina', {
    kind: 'armor',
    defense: 'dado de DES +1',
    magicDefense: 'Dado de AST',
  }),
  item('placas', {
    kind: 'armor',
    defense: '12',
    magicDefense: 'Dado de AST',
    initiative: -4,
    martial: true,
  }),
  item('estranha', { kind: 'armor', defense: 'muita', magicDefense: '11' }),
  item('anel', { kind: 'accessory', rarity: 'rare', cost: 500 }),
  item('reliquia', { kind: 'artifact', rarity: 'rare', cost: null }),
  item('exemplo', { kind: 'weapon', rarity: 'custom', hands: 1 }),
];
const bySlug = new Map(ENTRIES.map((e) => [e.slug, e]));
const lookup = (slug: string) => bySlug.get(slug);

const DICE = { des: 8, vig: 8, ast: 10, von: 8 } as const;

/** A character who owns one of each slug, with the slug as the item id. */
function owning(...slugs: string[]): Character {
  return slugs.reduce(
    (ch, slug) => addItem(ch, { slug, name: slug }, slug),
    newCharacter('a', '2026-01-01T00:00:00.000Z'),
  );
}

function wearing(slots: Partial<Record<SlotId, string>>): Character {
  const ch = owning(...(Object.values(slots) as string[]));
  return {
    ...ch,
    equipment: {
      ...ch.equipment,
      slots: { ...ch.equipment.slots, ...slots },
    },
  };
}

const withDualShield = (ch: Character): Character => ({
  ...ch,
  classes: [
    {
      slug: 'guardiao',
      name: 'Guardião',
      benefit: null,
      skills: [{ slug: 'duplo-escudeiro', name: 'Duplo Escudeiro', level: 1 }],
    },
  ],
});

describe('starting money suggested by the book', () => {
  it.each([
    [1, 500],
    [5, 500],
    [6, 800],
    [30, 2000],
  ])('level %i has %i z', (level, z) => {
    expect(budget(level)).toBe(z);
  });

});

describe('buying with Zênites', () => {
  const ref = { slug: 'adaga', name: 'adaga' };

  it('starts a new character with 500 z', () => {
    expect(newCharacter('a', '').zenit).toBe(500);
  });

  it('takes the price and remembers what was paid', () => {
    const ch = addItem(newCharacter('a', ''), ref, 'x', 150);
    expect(ch.zenit).toBe(350);
    expect(ch.equipment.items).toEqual([{ id: 'x', ...ref, paid: 150 }]);
    expect(removeItem(ch, 'x').zenit).toBe(500);
  });

  it('refuses a price above the Zênites', () => {
    const ch = newCharacter('a', '');
    expect(addItem(ch, ref, 'x', 501)).toBe(ch);
  });

  it('gives nothing back for an item with no record of payment', () => {
    const ch = addItem(newCharacter('a', ''), ref, 'x');
    expect(removeItem(ch, 'x').zenit).toBe(500);
  });
});

describe('owned items', () => {
  it('starts with nothing owned or equipped', () => {
    expect(newCharacter('a', '').equipment).toEqual({
      items: [],
      slots: { mainHand: null, offHand: null, armor: null, accessory: null },
    });
  });

  it('removes an item and clears its slot', () => {
    const ch = removeItem(
      wearing({ mainHand: 'adaga', armor: 'tunica' }),
      'tunica',
    );
    expect(ch.equipment.items.map((i) => i.id)).toEqual(['adaga']);
    expect(ch.equipment.slots.armor).toBeNull();
    expect(ch.equipment.slots.mainHand).toBe('adaga');
  });
});

describe('slot rules', () => {
  const ALL: SlotId[] = ['mainHand', 'offHand', 'armor', 'accessory'];
  const allowed = (ch: Character, id: string) =>
    ALL.filter((slot) => canEquip(ch, id, slot, lookup));

  it.each([
    ['adaga', ['mainHand', 'offHand']],
    ['arco', ['mainHand']],
    ['escudo', ['offHand']],
    ['tunica', ['armor']],
    ['anel', ['accessory']],
    ['reliquia', []],
    ['sumiu', []],
  ])('%s goes in %j', (slug, slots) => {
    expect(allowed(owning(slug), slug)).toEqual(slots);
  });

  it('refuses an item the character does not own', () => {
    expect(canEquip(owning(), 'adaga', 'mainHand', lookup)).toBe(false);
  });

  it('puts a shield in the main hand only with Duplo Escudeiro', () => {
    expect(allowed(withDualShield(owning('escudo')), 'escudo')).toEqual([
      'mainHand',
      'offHand',
    ]);
  });

  it('is a no-op when the item does not fit', () => {
    const ch = owning('escudo');
    expect(equip(ch, 'escudo', 'mainHand', lookup)).toBe(ch);
  });

  it('keeps an item in one slot only', () => {
    const ch = equip(
      wearing({ mainHand: 'adaga' }),
      'adaga',
      'offHand',
      lookup,
    );
    expect(ch.equipment.slots).toMatchObject({
      mainHand: null,
      offHand: 'adaga',
    });
  });

  it('sends the shield back to the Mochila for a two-handed weapon', () => {
    const before = addItem(
      wearing({ offHand: 'escudo' }),
      { slug: 'arco', name: 'arco' },
      'arco',
    );
    const ch = equip(before, 'arco', 'mainHand', lookup);
    expect(ch.equipment.slots).toMatchObject({
      mainHand: 'arco',
      offHand: null,
    });
    expect(ch.equipment.items.map((i) => i.id)).toEqual(['escudo', 'arco']);
    expect(canEquip(ch, 'escudo', 'offHand', lookup)).toBe(false);
  });

  it('empties a slot and keeps the item', () => {
    const ch = unequip(wearing({ armor: 'tunica' }), 'armor');
    expect(ch.equipment.slots.armor).toBeNull();
    expect(ch.equipment.items).toHaveLength(1);
  });

  it('says a main-hand shield no longer fits without the Skill', () => {
    const ch = wearing({ mainHand: 'escudo' });
    expect(fitsSlot(ch, 'mainHand', lookup)).toBe(false);
    expect(fitsSlot(withDualShield(ch), 'mainHand', lookup)).toBe(true);
    expect(fitsSlot(ch, 'armor', lookup)).toBe(true);
  });
});

describe('equippedNumbers', () => {
  const numbers = (ch: Character) => equippedNumbers(ch, lookup, DICE);

  it('is empty with nothing equipped', () => {
    expect(numbers(owning('tunica', 'escudo'))).toEqual({
      defesa: null,
      defesaMagica: null,
      bonusDefesa: 0,
      bonusDefMagica: 0,
      iniciativa: 0,
      unreadable: [],
    });
  });

  it.each([
    ['tunica', 9, 12, -1],
    ['brigantina', 9, 10, 0],
    ['placas', 12, 10, -4],
  ])('reads %s', (slug, defesa, defesaMagica, iniciativa) => {
    expect(numbers(wearing({ armor: slug }))).toMatchObject({
      defesa,
      defesaMagica,
      iniciativa,
      unreadable: [],
    });
  });

  it('adds both shields with Duplo Escudeiro', () => {
    const ch = withDualShield(
      wearing({ mainHand: 'escudo', offHand: 'escudo-runico' }),
    );
    expect(numbers(ch)).toMatchObject({ bonusDefesa: 4, bonusDefMagica: 3 });
  });

  it('does not count a main-hand shield without the Skill', () => {
    const ch = wearing({ mainHand: 'escudo', offHand: 'escudo-runico' });
    expect(numbers(ch)).toMatchObject({ bonusDefesa: 2, bonusDefMagica: 3 });
  });

  it('ignores an unreadable value and names the item', () => {
    expect(numbers(wearing({ armor: 'estranha' }))).toMatchObject({
      defesa: null,
      defesaMagica: 11,
      unreadable: ['estranha'],
    });
  });

  it('counts nothing for a saved item the data no longer has', () => {
    expect(numbers(wearing({ armor: 'sumiu' }))).toMatchObject({
      defesa: null,
      iniciativa: 0,
      unreadable: [],
    });
  });
});

describe('martialWarnings', () => {
  const none = {
    mainHand: false,
    offHand: false,
    armor: false,
    accessory: false,
  };

  it('warns for each martial item without the matching benefit', () => {
    const ch = wearing({
      mainHand: 'espada',
      offHand: 'escudo-runico',
      armor: 'placas',
    });
    expect(martialWarnings(ch, lookup, [])).toEqual({
      ...none,
      mainHand: true,
      offHand: true,
      armor: true,
    });
    expect(
      martialWarnings(ch, lookup, ['melee-weapon', 'shield', 'armor']),
    ).toEqual(none);
  });

  it('asks the ranged benefit for a ranged weapon', () => {
    const ch = wearing({ mainHand: 'arco' });
    expect(martialWarnings(ch, lookup, ['melee-weapon']).mainHand).toBe(true);
    expect(martialWarnings(ch, lookup, ['ranged-weapon']).mainHand).toBe(false);
  });

  it('never warns for a plain item', () => {
    const ch = wearing({
      mainHand: 'adaga',
      offHand: 'escudo',
      armor: 'tunica',
      accessory: 'anel',
    });
    expect(martialWarnings(ch, lookup, [])).toEqual(none);
  });
});

describe('catalog', () => {
  it('offers rare items only above level 5', () => {
    const slugs = (level: number) => catalog(ENTRIES, level).map((e) => e.slug);
    expect(slugs(5)).toContain('exemplo');
    expect(slugs(5)).not.toContain('anel');
    expect(slugs(5)).not.toContain('reliquia');
    expect(slugs(6)).toEqual(expect.arrayContaining(['anel', 'reliquia']));
  });
});

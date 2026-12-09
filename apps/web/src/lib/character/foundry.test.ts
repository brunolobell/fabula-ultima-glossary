import { describe, expect, it } from 'vitest';
import type { EntrySummary, EquipmentDetails } from '../../api/types';
import { characterToFoundry } from './foundry';
import { equip } from './equipment';
import { newCharacter, type Character, type OwnedItem } from './model';

const T = '2026-01-01T00:00:00.000Z';

function equipment(
  slug: string,
  name: string,
  details: Partial<EquipmentDetails> & { kind: EquipmentDetails['kind'] },
  summary = `Resumo de ${name}.`,
): EntrySummary {
  return {
    id: slug,
    slug,
    name,
    type: 'equipment',
    summary,
    source: 'livro-basico',
    page: 1,
    tags: [],
    details: { rarity: 'basic', martial: false, cost: 100, ...details },
  };
}

export const ENTRIES: EntrySummary[] = [
  equipment('espada', 'Espada', {
    kind: 'weapon',
    category: 'Espadas',
    accuracy: 'DES + VIG',
    accuracyBonus: 1,
    damage: 6,
    damageType: 'físico',
    hands: 1,
    range: 'melee',
    martial: true,
    cost: 200,
  }),
  equipment('cajado', 'Cajado', {
    kind: 'weapon',
    category: 'Armas Arcanas',
    accuracy: 'AST + VON',
    damage: 8,
    damageType: 'ar',
    hands: 2,
    range: 'ranged',
    notes: 'Sopra o vento.',
  }),
  equipment('esquisita', 'Arma esquisita', {
    kind: 'weapon',
    category: 'Armas Místicas',
    accuracy: 'DES + VIG',
    damage: 5,
    damageType: 'sombra',
    hands: 1,
    range: 'melee',
  }),
  equipment('tunica', 'Túnica', {
    kind: 'armor',
    defense: 'Dado de DES +1',
    magicDefense: 'dado de AST +2',
    initiative: -1,
  }),
  equipment('placa', 'Placa', {
    kind: 'armor',
    martial: true,
    defense: '11',
    magicDefense: 'Dado de AST',
    initiative: -3,
  }),
  equipment('escudo', 'Escudo', { kind: 'shield', defense: '+2' }),
  equipment('escudo-runico', 'Escudo rúnico', {
    kind: 'shield',
    martial: true,
    defense: '+2',
    magicDefense: '+2',
  }),
  equipment('anel', 'Anel', { kind: 'accessory', rarity: 'rare', cost: 500 }),
  equipment('reliquia', 'Relíquia', {
    kind: 'artifact',
    rarity: 'rare',
    cost: null,
  }),
];
const bySlug = new Map(ENTRIES.map((e) => [e.slug, e]));
export const lookup = (slug: string) => bySlug.get(slug);
const noText = () => undefined;

const base = (over: Partial<Character> = {}): Character => ({
  ...newCharacter('c1', T),
  ...over,
});

/** Owns the slugs (item id = `<slug>#<n>`) and wears `slots`. */
function owning(
  slugs: string[],
  slots: Partial<
    Record<'mainHand' | 'offHand' | 'armor' | 'accessory', string>
  > = {},
  over: Partial<Character> = {},
): Character {
  const items: OwnedItem[] = slugs.map((slug, i) => ({
    id: `${slug}#${i}`,
    slug,
    name: bySlug.get(slug)?.name ?? slug,
  }));
  const ch = base(over);
  return {
    ...ch,
    equipment: {
      items,
      slots: {
        mainHand: null,
        offHand: null,
        armor: null,
        accessory: null,
        ...slots,
      },
    },
  };
}

const convert = (ch: Character) => characterToFoundry(ch, lookup, noText);

describe('characterToFoundry: sheet', () => {
  it('converts an empty character', () => {
    const { pc, warnings, afterImport } = convert(base());
    expect(pc.dataType).toBe('pc');
    expect(pc.lvl).toBe(5);
    expect(pc.info.fabulapoints).toBe(3);
    expect(pc.info.zenit).toBe(500);
    expect(pc.modifiers).toEqual({
      hp: 0,
      mp: 0,
      ip: 0,
      def: 0,
      mdef: 0,
      init: 0,
      meleePrec: 0,
      rangedPrec: 0,
      magicPrec: 0,
    });
    expect(warnings).toEqual([]);
    expect(afterImport).toEqual([]);
  });

  it('carries every key the Fultimator Player type requires', () => {
    const { pc } = convert(base({ name: 'Nyx' }));
    expect(pc.id).toBe('c1');
    expect(pc.uid).toBe('c1');
    expect(pc.name).toBe('Nyx');
    expect(pc.stats).toEqual({
      hp: { current: 45, max: 45 },
      mp: { current: 45, max: 45 },
      ip: { current: 6, max: 6 },
    });
    expect(pc.info.bonds).toEqual([]);
    expect(pc.classes).toEqual([]);
    expect(pc.customWeapons).toEqual([]);
    expect(pc.consumables).toEqual([]);
    expect(pc.quirk).toBeUndefined();
  });

  it('names an unnamed character', () => {
    expect(convert(base()).pc.name).toBe('Personagem sem nome');
  });

  it('writes the Traits and the resources', () => {
    const { pc } = convert(
      base({
        pronouns: ' ela/dela ',
        identity: 'Guarda',
        theme: 'Dever',
        origin: 'Capital',
        exp: 14,
        fabulaPoints: 5,
        zenit: 820,
      }),
    );
    expect(pc.info).toMatchObject({
      pronouns: 'ela/dela',
      identity: 'Guarda',
      theme: 'Dever',
      origin: 'Capital',
      exp: 14,
      fabulapoints: 5,
      zenit: 820,
      description: '',
      imgurl: '',
    });
  });

  it('writes the base dice, the maximums and the current PV', () => {
    const { pc, afterImport } = convert(
      base({
        level: 12,
        attributes: { des: 10, ast: 8, vig: 8, von: 6 },
        current: { pv: 20, pm: null, pi: null },
      }),
    );
    expect(pc.attributes).toEqual({
      dexterity: 10,
      insight: 8,
      might: 8,
      willpower: 6,
    });
    expect(pc.stats.hp).toEqual({ current: 20, max: 52 });
    expect(pc.stats.mp).toEqual({ current: 42, max: 42 });
    expect(afterImport).toHaveLength(1);
    expect(afterImport[0]).toContain('20, 42 e 6');
  });

  it('uses the base die for the attributes, not the current one', () => {
    const { pc } = convert(base({ increased: ['des'], conditions: ['lento'] }));
    expect(pc.attributes.dexterity).toBe(8);
  });

  it('raises a level below 5 to 5 and says so', () => {
    const { pc, warnings } = convert(base({ level: 3 }));
    expect(pc.lvl).toBe(5);
    expect(warnings).toEqual([
      'O Foundry não aceita nível abaixo de 5: o JSON usa nível 5.',
    ]);
  });

  it('sums the adjustments and floors PV, PM and PI at 0', () => {
    const { pc, warnings } = convert(
      base({
        adjustments: [
          { stat: 'pv', value: -5, note: '' },
          { stat: 'pv', value: 2, note: '' },
          { stat: 'defesa', value: -1, note: '' },
          { stat: 'defesa', value: 3, note: 'x' },
          { stat: 'iniciativa', value: 2, note: '' },
          { stat: 'pm', value: 4, note: '' },
        ],
      }),
    );
    expect(pc.modifiers).toMatchObject({ hp: 0, mp: 4, def: 2, init: 2 });
    expect(warnings).toEqual([
      'Ajuste negativo de PV não cabe no Foundry: o máximo ficará 3 acima.',
    ]);
  });

  it('keeps a negative Defesa without a warning', () => {
    const { pc, warnings } = convert(
      base({ adjustments: [{ stat: 'defesa', value: -1, note: '' }] }),
    );
    expect(pc.modifiers.def).toBe(-1);
    expect(warnings).toEqual([]);
  });

  it('writes bonds as the six flags', () => {
    const { pc } = convert(
      base({
        bonds: [
          { name: 'Safira', emotions: ['admiracao', 'desconfianca', 'odio'] },
        ],
      }),
    );
    expect(pc.info.bonds).toEqual([
      {
        name: 'Safira',
        admiration: true,
        inferiority: false,
        loyality: false,
        mistrust: true,
        affection: false,
        hatred: true,
      },
    ]);
  });

  it('writes the stored Affinities, with air as wind, and warns about the state once', () => {
    const { pc, warnings } = convert(
      base({
        affinities: { air: 'RS', fire: 'VU' },
        guard: true,
        conditions: ['lento', 'atordoado'],
      }),
    );
    expect(pc.affinities).toEqual({
      physical: '',
      wind: 'rs',
      bolt: '',
      dark: '',
      earth: '',
      fire: 'vu',
      ice: '',
      light: '',
      poison: '',
    });
    expect(
      warnings.filter((w) => w.startsWith('Condições, Guarda')),
    ).toHaveLength(1);
  });

  it('does not warn about the state when nothing is on', () => {
    expect(convert(base()).warnings).toEqual([]);
  });
});

describe('characterToFoundry: equipment', () => {
  it('converts a martial weapon', () => {
    const ch = owning(['espada'], { mainHand: 'espada#0' });
    const { pc, afterImport } = convert(ch);
    expect(pc.weapons).toEqual([
      {
        name: 'Espada',
        category: 'Sword',
        melee: true,
        ranged: false,
        type: 'physical',
        hands: 1,
        att1: 'dexterity',
        att2: 'might',
        prec: 1,
        damage: 6,
        martial: true,
        cost: 200,
        quality: 'Resumo de Espada.',
        isEquipped: true,
        damageBonus: false,
        damageReworkBonus: false,
        precBonus: false,
      },
    ]);
    expect(afterImport).toEqual([
      'No FU Parser, equipe à mão: Mão principal: Espada.',
    ]);
  });

  it('uses will for VON and wind for air, and the effect as the quality', () => {
    const { pc } = convert(owning(['cajado']));
    expect(pc.weapons[0]).toMatchObject({
      category: 'Arcane',
      att1: 'insight',
      att2: 'will',
      type: 'wind',
      hands: 2,
      melee: false,
      ranged: true,
      quality: 'Sopra o vento.',
      isEquipped: false,
    });
  });

  it('puts the Entry text after the effect', () => {
    const { pc } = characterToFoundry(owning(['cajado']), lookup, (slug) =>
      slug === 'cajado' ? 'Texto do **cajado**.' : undefined,
    );
    expect(pc.weapons[0].quality).toBe(
      'Sopra o vento.\n\nTexto do **cajado**.',
    );
  });

  it('falls back to Brawling and physical, with a warning', () => {
    const { pc, warnings } = convert(owning(['esquisita']));
    expect(pc.weapons[0]).toMatchObject({
      category: 'Brawling',
      type: 'physical',
    });
    expect(warnings).toEqual([
      'Arma esquisita: categoria ou tipo de dano desconhecido; confira no Foundry.',
    ]);
  });

  it('lists the main-hand weapon first', () => {
    const { pc } = convert(
      owning(['cajado', 'espada'], { mainHand: 'espada#1' }),
    );
    expect(pc.weapons.map((w) => w.name)).toEqual(['Espada', 'Cajado']);
  });

  it('reads a common armor as bonuses to the dice', () => {
    const { pc } = convert(owning(['tunica'], { armor: 'tunica#0' }));
    expect(pc.armor).toEqual([
      {
        name: 'Túnica',
        category: 'Armor',
        def: 1,
        mdef: 2,
        init: -1,
        martial: false,
        cost: 100,
        quality: 'Resumo de Túnica.',
        isEquipped: true,
      },
    ]);
  });

  it('reads a martial armor as its printed Defesa and the AST bonus', () => {
    const { pc } = convert(owning(['placa']));
    expect(pc.armor[0]).toMatchObject({
      def: 11,
      mdef: 0,
      init: -3,
      martial: true,
    });
  });

  it('reads a shield as its bonus, 0 when it has none', () => {
    const { pc } = convert(owning(['escudo', 'escudo-runico']));
    expect(pc.shields[0]).toMatchObject({
      name: 'Escudo',
      def: 2,
      mdef: 0,
      init: 0,
      category: 'Shield',
    });
    expect(pc.shields[1]).toMatchObject({ def: 2, mdef: 2, martial: true });
  });

  it('puts an accessory in accessories and an artifact in items', () => {
    const { pc } = convert(owning(['anel', 'reliquia']));
    expect(pc.accessories).toEqual([
      {
        name: 'Anel',
        cost: 500,
        quality: 'Resumo de Anel.',
        isEquipped: false,
      },
    ]);
    expect(pc.items).toEqual([
      { name: 'Relíquia', description: 'Resumo de Relíquia.', quantity: 1 },
    ]);
  });

  it('writes two copies of one item as two records', () => {
    const { pc } = convert(owning(['espada', 'espada']));
    expect(pc.weapons).toHaveLength(2);
  });

  it('keeps an item gone from the data, by name, and says so', () => {
    const ch = owning(['sumiu'], { mainHand: 'sumiu#0' });
    const { pc, warnings, afterImport } = convert(ch);
    expect(pc.items).toEqual([{ name: 'sumiu', description: '', quantity: 1 }]);
    expect(warnings).toEqual([
      'Entrada não encontrada: sumiu; vai só com o nome.',
    ]);
    expect(afterImport).toEqual([]);
  });

  it('does not equip a shield in the main hand without Duplo Escudeiro', () => {
    const ch = owning(['escudo'], { mainHand: 'escudo#0' });
    const { pc, warnings, afterImport } = convert(ch);
    expect(pc.shields[0].isEquipped).toBe(false);
    expect(warnings).toEqual([
      'Escudo: não pode ficar em mão principal; vai na mochila.',
    ]);
    expect(afterImport).toEqual([]);
  });

  it('asks to check the shields when one is in the main hand with Duplo Escudeiro', () => {
    const ch = owning(['escudo', 'escudo-runico'], {
      mainHand: 'escudo#0',
      offHand: 'escudo-runico#1',
    });
    const dual: Character = {
      ...ch,
      classes: [
        {
          slug: 'guardiao',
          name: 'Guardião',
          benefit: null,
          skills: [
            { slug: 'duplo-escudeiro', name: 'Duplo Escudeiro', level: 1 },
          ],
        },
      ],
    };
    const { pc, afterImport } = convert(dual);
    expect(pc.shields.map((s) => s.isEquipped)).toEqual([true, true]);
    expect(afterImport).toContain(
      'Confira os dois escudos: nenhum importador equipa os dois.',
    );
  });

  it('lists every equipped slot after the import', () => {
    const base0 = owning(['espada', 'placa', 'anel'], {});
    let ch = equip(base0, 'espada#0', 'mainHand', lookup);
    ch = equip(ch, 'placa#1', 'armor', lookup);
    ch = equip(ch, 'anel#2', 'accessory', lookup);
    expect(convert(ch).afterImport).toEqual([
      'No FU Parser, equipe à mão: Mão principal: Espada, Armadura: Placa, Acessório: Anel.',
    ]);
  });
});

import { describe, expect, it } from 'vitest';
import type { EntrySummary } from '../../api/types';
import { characterToFoundry } from './foundry';
import { slugify } from '../../../../api/src/entries/slug';
import { seedEntries } from '../../../../api/src/database/seed-data';
import { equip } from './equipment';
import { weaponFromForms } from './customWeapon';
import { CUSTOM_WEAPON_SLUG, type Character } from './model';
import { customWeaponRules } from '../../../../api/src/database/seed-data/weapon-forge-data';
import { computeCustom, emptyForms } from '../weaponForge';
import {
  lookup,
  noText,
  base,
  owning,
  convert,
  entry,
  klass,
} from './foundry.testkit';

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

describe('characterToFoundry: Características', () => {
  const feature = (
    kind: Character['features'][number]['kind'],
    name: string,
    slug: string | null,
    description = '',
  ) => ({
    id: `f-${name}`,
    kind,
    name,
    description,
    slug,
  });

  it('writes a feature as a note named after its kind', () => {
    const { pc } = convert(
      base({
        features: [
          feature('dance', 'Valsa', 'valsa'),
          feature('misc', 'Truque', null, 'Faz um truque.'),
        ],
      }),
    );
    expect(pc.notes).toEqual([
      { name: 'Dança: Valsa', description: 'Gira.' },
      { name: 'Habilidade diversa: Truque', description: 'Faz um truque.' },
    ]);
  });

  it("adds the Reader's note after the Entry text of a linked feature", () => {
    const { pc } = characterToFoundry(
      base({ features: [feature('dance', 'Valsa', 'valsa', 'Minha nota.')] }),
      lookup,
      () => 'Texto da Valsa.',
    );
    expect(pc.notes[0].description).toBe('Texto da Valsa.\n\nMinha nota.');
  });

  it('writes the Peculiaridade as the quirk, not as a note', () => {
    const { pc } = convert(
      base({ features: [feature('peculiarity', 'Voo', 'voo')] }),
    );
    expect(pc.quirk).toEqual({
      name: 'Voo',
      description: 'Você voa.',
      effect: '',
    });
    expect(pc.notes).toEqual([]);
  });

  it('has no quirk without a Peculiaridade', () => {
    expect(convert(base()).pc).not.toHaveProperty('quirk');
  });

  it('keeps a feature whose Entry is gone, with what was typed', () => {
    const { pc, warnings } = convert(
      base({ features: [feature('dance', 'Antiga', 'sumiu', 'Nota.')] }),
    );
    expect(pc.notes).toEqual([{ name: 'Dança: Antiga', description: 'Nota.' }]);
    expect(warnings).toEqual([
      'Entrada não encontrada: Antiga; vai só com o nome.',
    ]);
  });
});

describe('characterToFoundry: the data', () => {
  const summaries: EntrySummary[] = seedEntries.map((e) => ({
    id: e.slug ?? slugify(e.name),
    slug: e.slug ?? slugify(e.name),
    name: e.name,
    type: e.type,
    summary: e.summary,
    source: e.source ?? 'livro-basico',
    page: e.page ?? null,
    tags: e.tags ?? [],
    details: e.details as EntrySummary['details'],
  }));
  const all = new Map(summaries.map((e) => [e.slug, e]));
  const seedLookup = (slug: string) => all.get(slug);

  it('knows the category, damage type and defense of every weapon, armor and shield', () => {
    const items = summaries.filter((e) => e.type === 'equipment');
    const ch = {
      ...base(),
      equipment: {
        items: items.map((e, i) => ({
          id: `i${i}`,
          slug: e.slug,
          name: e.name,
        })),
        slots: { mainHand: null, offHand: null, armor: null, accessory: null },
      },
    };
    const { pc, warnings } = characterToFoundry(ch, seedLookup, noText);
    expect(warnings).toEqual([]);
    expect(
      pc.weapons.length +
        pc.armor.length +
        pc.shields.length +
        pc.accessories.length +
        pc.items.length,
    ).toBe(items.length);
    for (const w of pc.weapons)
      expect(w.hands === 1 || w.hands === 2).toBe(true);
  });

  it('maps the target and the duration of every Spell', () => {
    const spells = summaries.filter((e) => e.type === 'spell');
    const skill = entry('todos', 'Todos', 'skill', {
      classSlug: 'x',
      maxLevel: 1,
      grants: { spells: { lists: [], perLevel: 0, base: 999, known: false } },
    });
    const withSkill = (slug: string) =>
      slug === 'todos' ? skill : seedLookup(slug);
    const ch = base({
      classes: [klass('x', 'X', [['todos', 'Todos', 1]])],
      spells: spells.map((e) => ({
        source: 'todos',
        slug: e.slug,
        name: e.name,
        typed: null,
      })),
    });
    const { pc, warnings } = characterToFoundry(ch, withSkill, noText);
    const out = pc.classes[0].spells;
    expect(out).toHaveLength(spells.length);
    const targets = new Set([
      'One creature',
      'Up to three creatures',
      'Self',
      'One equipped weapon',
      'Special',
    ]);
    for (const s of out) {
      expect(targets.has(s.targetDesc)).toBe(true);
      expect(['Scene', 'Instantaneous']).toContain(s.duration);
      expect(s.mp).toMatch(/^\d+( × T)?$/);
    }
    // The stand-in Class "X" is the only thing the data does not have.
    expect(
      warnings.filter((w) => !w.includes('até 20') && !w.includes(': X;')),
    ).toEqual([]);
  });
});

describe('characterToFoundry: a forged weapon', () => {
  const forms = emptyForms(customWeaponRules);
  forms[0] = {
    ...forms[0],
    category: 'Espadas',
    accuracy: 'DES + VIG',
    customizations: ['certeira', 'poderosa', 'aumento-na-defesa'],
  };
  const withWeapon = (equipped: boolean, extra: object = {}): Character => {
    const ch = owning([]);
    const weapon = weaponFromForms(computeCustom(customWeaponRules, forms), forms);
    return {
      ...ch,
      equipment: {
        items: [
          {
            id: 'w1',
            slug: CUSTOM_WEAPON_SLUG,
            name: 'Lâmina da Aurora',
            paid: 300,
            custom: weapon,
            ...extra,
          },
        ],
        slots: { ...ch.equipment.slots, mainHand: equipped ? 'w1' : null },
      },
    };
  };

  it('exports a two-handed weapon from Form I with its effects as the quality', () => {
    const { pc, warnings } = convert(withWeapon(true));
    expect(warnings).toEqual([]);
    expect(pc.weapons).toEqual([
      {
        name: 'Lâmina da Aurora',
        category: 'Sword',
        melee: true,
        ranged: false,
        type: 'physical',
        hands: 2,
        att1: 'dexterity',
        att2: 'might',
        prec: 2,
        damage: 10,
        martial: true,
        cost: 300,
        quality:
          'Espadas (marcial), corpo a corpo. Precisão (DES + VIG) +2, dano (RA + 10) físico. Defesa +2.',
        isEquipped: true,
        damageBonus: false,
        damageReworkBonus: false,
        precBonus: false,
      },
    ]);
  });

  it('keeps it in the bag when it is not in a hand', () => {
    const { pc } = convert(withWeapon(false));
    expect(pc.weapons[0].isEquipped).toBe(false);
  });

  it('puts Form II in the quality', () => {
    const two = emptyForms(customWeaponRules);
    two[0] = { ...forms[0], customizations: ['mutavel', 'certeira', 'poderosa'] };
    two[1] = { ...two[1], category: 'Arcos', range: 'ranged', accuracy: 'DES + AST', customizations: ['certeira', 'poderosa'] };
    const weapon = weaponFromForms(computeCustom(customWeaponRules, two), two);
    const { pc, warnings } = convert(withWeapon(true, { custom: weapon }));
    expect(warnings).toEqual([]);
    expect(pc.weapons[0].quality).toMatch(/^Forma I: .*\nForma II: Arcos/);
  });
});

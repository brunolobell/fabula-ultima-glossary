import { describe, expect, it } from 'vitest';
import type { EntrySummary, EquipmentDetails } from '../../api/types';
import { characterToFoundry, foundryTextSlugs } from './foundry';
import { slugify } from '../../../../api/src/entries/slug';
import { seedEntries } from '../../../../api/src/database/seed-data';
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
      'O Foundry não aceita nível abaixo de 5: o JSON usa nível 5; PV e PM máximos ficam 2 acima.',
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

function entry(
  slug: string,
  name: string,
  type: EntrySummary['type'],
  details: unknown,
  summary = `Resumo de ${name}.`,
): EntrySummary {
  return {
    id: slug,
    slug,
    name,
    type,
    summary,
    source: 'livro-basico',
    page: 1,
    tags: [],
    details: details as EntrySummary['details'],
  };
}

const classDetails = (traits: string[], hpOrMp?: true) => ({
  otherNames: [],
  freeBenefits: [],
  traits,
  ...(hpOrMp ? { hpOrMp } : {}),
  quote: null,
});
const heroicDetails = (classes: string[]) => ({
  requirements: {
    classes,
    required: classes.length > 0 ? 1 : 0,
    alsoRequires: [],
    note: null,
  },
  repeatable: false,
});
const spellDetails = (
  mpCost: string,
  target: string,
  duration: string,
  offensive: boolean,
) => ({ classSlug: 'elementalista', mpCost, target, duration, offensive });

const MORE: EntrySummary[] = [
  entry(
    'guardiao',
    'Guardião',
    'class',
    classDetails(['hp', 'armor', 'shield', 'melee-weapon', 'rituals']),
  ),
  entry('dancarino', 'Dançarino', 'class', classDetails(['hp', 'mp'], true)),
  entry('elementalista', 'Elementalista', 'class', classDetails(['mp'])),
  entry('quimerista', 'Quimerista', 'class', classDetails(['mp'])),
  entry(
    'fortaleza',
    'Fortaleza',
    'skill',
    { classSlug: 'guardiao', maxLevel: 5 },
    'Sobe os PV.',
  ),
  entry('escudeiro', 'Escudeiro', 'skill', {
    classSlug: 'guardiao',
    maxLevel: 4,
  }),
  entry('danca', 'Dança', 'skill', { classSlug: 'dancarino', maxLevel: 4 }),
  entry('magia-elemental', 'Magia Elemental', 'skill', {
    classSlug: 'elementalista',
    maxLevel: 10,
    grants: { spells: { lists: ['elementalista'], perLevel: 1, known: true } },
  }),
  entry('imitacao-magica', 'Imitação Mágica', 'skill', {
    classSlug: 'quimerista',
    maxLevel: 1,
    grants: { spells: { lists: [], perLevel: 0, base: 2, known: false } },
  }),
  entry(
    'golpe-heroico',
    'Golpe Heroico',
    'heroic-skill',
    heroicDetails(['guardiao']),
  ),
  entry('bravura', 'Bravura', 'heroic-skill', heroicDetails(['dancarino'])),
  entry('livre', 'Livre', 'heroic-skill', heroicDetails([])),
  entry('feitico-extra', 'Feitiço Extra', 'heroic-skill', {
    ...heroicDetails(['elementalista']),
    grants: { spells: { lists: ['elementalista'], perLevel: 1, known: true } },
  }),
  entry(
    'raio',
    'Raio',
    'spell',
    spellDetails('10 × A', 'Até três criaturas', 'Instantânea', true),
  ),
  entry(
    'chama',
    'Chama',
    'spell',
    spellDetails('até 20', 'Uma criatura', 'Cena', false),
  ),
  entry(
    'escudo-magico',
    'Escudo Mágico',
    'spell',
    spellDetails('15', 'Pessoal', 'Cena', false),
  ),
  entry('voo', 'Voo', 'peculiarity', { requirement: null }, 'Você voa.'),
  entry(
    'valsa',
    'Valsa',
    'feature',
    { kind: 'dance', classSlug: 'dancarino' },
    'Gira.',
  ),
];
for (const e of MORE) bySlug.set(e.slug, e);

const klass = (
  slug: string,
  name: string,
  skills: [string, string, number][],
  benefit: 'hp' | 'mp' | null = null,
) => ({
  slug,
  name,
  benefit,
  skills: skills.map(([s, n, level]) => ({ slug: s, name: n, level })),
});
const GUARDIAO = (a: number, b: number) =>
  klass('guardiao', 'Guardião', [
    ['fortaleza', 'Fortaleza', a],
    ['escudeiro', 'Escudeiro', b],
  ]);
const MASTERED = GUARDIAO(5, 4);

describe('characterToFoundry: Classes', () => {
  it('writes a Class with its benefits, martials and Skills', () => {
    const { pc, afterImport } = convert(
      base({ level: 5, classes: [GUARDIAO(3, 2)] }),
    );
    expect(pc.classes).toHaveLength(1);
    const c = pc.classes[0];
    expect(c.name).toBe('Guardião');
    expect(c.lvl).toBe(5);
    expect(c.benefits).toEqual({
      hpplus: 5,
      mpplus: 0,
      ipplus: 0,
      martials: { melee: true, ranged: false, armor: true, shields: true },
      rituals: { ritualism: true },
    });
    expect(c.skills[0]).toEqual({
      skillName: 'Fortaleza',
      currentLvl: 3,
      maxLvl: 5,
      description: 'Sobe os PV.',
    });
    expect(c.skills[1].maxLvl).toBe(4);
    expect(c).not.toHaveProperty('heroic');
    expect(afterImport).toContain(
      'No FU Parser, os Poderes chegam sem Classe: escolha a Classe em cada um para o nível dela aparecer.',
    );
  });

  it('puts the PV or PM choice in the Class', () => {
    const pick = (benefit: 'hp' | 'mp' | null) =>
      convert(
        base({
          classes: [
            klass('dancarino', 'Dançarino', [['danca', 'Dança', 1]], benefit),
          ],
        }),
      );
    expect(pick('mp').pc.classes[0].benefits).toMatchObject({
      mpplus: 5,
      hpplus: 0,
    });
    const open = pick(null);
    expect(open.pc.classes[0].benefits).toMatchObject({ mpplus: 0, hpplus: 0 });
    expect(open.warnings).toContain(
      'Dançarino: falta escolher PV ou PM; a Classe vai sem os +5.',
    );
  });

  it('uses the Skill Entry text, else the summary, and the level for a Skill gone', () => {
    const ch = base({
      classes: [
        klass('guardiao', 'Guardião', [
          ['fortaleza', 'Fortaleza', 2],
          ['sumiu', 'Sumiu', 3],
        ]),
      ],
    });
    const { pc, warnings } = characterToFoundry(ch, lookup, (slug) =>
      slug === 'fortaleza' ? 'Texto **cheio**.' : undefined,
    );
    expect(pc.classes[0].skills[0].description).toBe('Texto **cheio**.');
    expect(pc.classes[0].skills[1]).toEqual({
      skillName: 'Sumiu',
      currentLvl: 3,
      maxLvl: 3,
      description: '',
    });
    expect(warnings).toContain(
      'Entrada não encontrada: Sumiu; vai só com o nome.',
    );
  });

  it('keeps a Class the data lost, with no benefits', () => {
    const { pc, warnings } = convert(
      base({ classes: [klass('perdida', 'Perdida', [['x', 'X', 1]])] }),
    );
    expect(pc.classes[0].benefits.hpplus).toBe(0);
    expect(warnings).toContain(
      'Entrada não encontrada: Perdida; vai só com o nome.',
    );
  });

  it('counts the free benefits in the maximums the Foundry will show', () => {
    const { pc } = convert(base({ classes: [GUARDIAO(1, 0)] }));
    expect(pc.stats.hp.max).toBe(50);
  });
});

describe('characterToFoundry: Heroic Skills', () => {
  const heroic = (...slugs: string[]) =>
    slugs.map((slug) => ({ slug, name: bySlug.get(slug)!.name }));

  it('keeps a Heroic Skill as a note while no Class is mastered', () => {
    const { pc, warnings } = convert(
      base({
        level: 10,
        classes: [MASTERED],
        heroicSkills: heroic('golpe-heroico', 'livre'),
      }),
    );
    expect(pc.classes[0].lvl).toBe(9);
    // Not mastered yet: level 9 cannot hold one.
    expect(pc.classes[0].heroic).toBeUndefined();
    expect(warnings).toContain(
      'Golpe Heroico: sem Classe dominada para recebê-lo; vai como anotação.',
    );
  });

  it('writes the first in the Class and the second in the notes', () => {
    const ch = base({
      level: 10,
      classes: [
        klass('guardiao', 'Guardião', [
          ['fortaleza', 'Fortaleza', 5],
          ['escudeiro', 'Escudeiro', 5],
        ]),
      ],
      heroicSkills: heroic('golpe-heroico', 'livre'),
    });
    const { pc, warnings } = convert(ch);
    expect(pc.classes[0].heroic).toEqual({
      name: 'Golpe Heroico',
      description: 'Resumo de Golpe Heroico.',
    });
    expect(pc.notes).toEqual([
      { name: 'Poder Heroico: Livre', description: 'Resumo de Livre.' },
    ]);
    expect(warnings).toEqual([
      'Livre: sem Classe dominada para recebê-lo; vai como anotação.',
    ]);
  });

  it('prefers the mastered Class its requirements list', () => {
    const full = (slug: string, name: string, s: string) =>
      klass(slug, name, [[s, s, 10]]);
    const ch = base({
      level: 20,
      classes: [
        full('guardiao', 'Guardião', 'fortaleza'),
        full('dancarino', 'Dançarino', 'danca'),
      ],
      heroicSkills: heroic('bravura'),
    });
    const { pc } = convert(ch);
    expect(pc.classes[0].heroic).toBeUndefined();
    expect(pc.classes[1].heroic?.name).toBe('Bravura');
  });
});

describe('characterToFoundry: Spells', () => {
  const elemental = (level: number) =>
    klass('elementalista', 'Elementalista', [
      ['magia-elemental', 'Magia Elemental', level],
    ]);
  const pick = (
    source: string,
    slug: string | null,
    name: string,
    typed: SpellPickTyped | null = null,
  ) => ({
    source,
    slug,
    name,
    typed,
  });
  type SpellPickTyped = NonNullable<Character['spells'][number]['typed']>;

  it('converts a Spell from a list under the Class of its Skill', () => {
    const ch = base({
      classes: [GUARDIAO(1, 0), elemental(2)],
      spells: [pick('magia-elemental', 'raio', 'Raio')],
    });
    const { pc, warnings } = convert(ch);
    expect(pc.classes[0].spells).toEqual([]);
    expect(pc.classes[1].spells).toEqual([
      {
        spellType: 'default',
        name: 'Raio',
        mp: '10 × T',
        maxTargets: 3,
        targetDesc: 'Up to three creatures',
        duration: 'Instantaneous',
        description: 'Resumo de Raio.',
        isOffensive: true,
        attr1: 'insight',
        attr2: 'will',
      },
    ]);
    expect(warnings).toEqual([]);
  });

  it('maps the targets and the durations of the book', () => {
    const ch = base({
      classes: [elemental(3)],
      spells: [
        pick('magia-elemental', 'chama', 'Chama'),
        pick('magia-elemental', 'escudo-magico', 'Escudo Mágico'),
      ],
    });
    const [chama, escudo] = convert(ch).pc.classes[0].spells;
    expect(chama).toMatchObject({
      mp: '20',
      targetDesc: 'One creature',
      maxTargets: 1,
      duration: 'Scene',
      isOffensive: false,
    });
    expect(chama).not.toHaveProperty('attr1');
    expect(escudo).toMatchObject({
      mp: '15',
      targetDesc: 'Self',
      maxTargets: 0,
    });
  });

  it('warns that "até 20" goes as 20', () => {
    const ch = base({
      classes: [elemental(1)],
      spells: [pick('magia-elemental', 'chama', 'Chama')],
    });
    expect(convert(ch).warnings).toEqual([
      'Chama: o custo "até 20" vai como 20 PM.',
    ]);
  });

  it('warns that an offensive typed Spell is AST + VON and keeps its Species', () => {
    const typed: SpellPickTyped = {
      mpCost: '10 PM',
      target: 'Uma criatura',
      duration: '1 rodada',
      offensive: true,
      species: 'beast',
    };
    const ch = base({
      classes: [
        klass('quimerista', 'Quimerista', [
          ['imitacao-magica', 'Imitação Mágica', 1],
        ]),
      ],
      spells: [pick('imitacao-magica', null, 'Mordida', typed)],
    });
    const { pc, warnings } = convert(ch);
    expect(pc.classes[0].spells[0]).toMatchObject({
      name: 'Mordida',
      mp: '10',
      duration: 'Special',
      isOffensive: true,
      attr1: 'insight',
      attr2: 'will',
    });
    expect(pc.classes[0].spells[0].description).toContain('1 rodada');
    expect(pc.classes[0].spells[0].description).toContain('Fera');
    expect(warnings).toEqual(['Mordida: o teste de Magia vai como AST + VON.']);
  });

  it('keeps an unknown target as typed with one target', () => {
    const typed: SpellPickTyped = {
      mpCost: '5',
      target: 'Uma área',
      duration: 'Cena',
      offensive: false,
      species: null,
    };
    const ch = base({
      classes: [
        klass('quimerista', 'Quimerista', [
          ['imitacao-magica', 'Imitação Mágica', 1],
        ]),
      ],
      spells: [pick('imitacao-magica', null, 'Névoa', typed)],
    });
    expect(convert(ch).pc.classes[0].spells[0]).toMatchObject({
      targetDesc: 'Uma área',
      maxTargets: 1,
      duration: 'Scene',
    });
  });

  it('leaves out a Spell whose Skill is gone, with a warning', () => {
    const ch = base({
      classes: [elemental(1)],
      spells: [pick('sumiu', 'raio', 'Raio')],
    });
    const { pc, warnings } = convert(ch);
    expect(pc.classes[0].spells).toEqual([]);
    expect(warnings).toEqual(['Raio: sem Poder que o conceda; ficou de fora.']);
  });

  it('puts a Spell of a Heroic Skill in the Class that holds it, else the first', () => {
    const full = klass('elementalista', 'Elementalista', [
      ['magia-elemental', 'Magia Elemental', 10],
    ]);
    const ch = base({
      level: 12,
      classes: [GUARDIAO(1, 0), full],
      heroicSkills: [{ slug: 'feitico-extra', name: 'Feitiço Extra' }],
      spells: [pick('feitico-extra', 'chama', 'Chama')],
    });
    expect(convert(ch).pc.classes[1].heroic?.name).toBe('Feitiço Extra');
    expect(convert(ch).pc.classes[1].spells.map((s) => s.name)).toEqual([
      'Chama',
    ]);

    const open = { ...ch, classes: [GUARDIAO(1, 0), elemental(1)] };
    const { pc } = convert(open);
    expect(pc.classes[0].spells.map((s) => s.name)).toEqual(['Chama']);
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

describe('foundryTextSlugs', () => {
  it('lists the Entries whose text the file carries, once each', () => {
    const ch = owning(
      ['espada', 'espada', 'sumiu'],
      {},
      {
        level: 12,
        classes: [
          klass('elementalista', 'Elementalista', [
            ['magia-elemental', 'Magia Elemental', 2],
            ['sumiu', 'Sumiu', 1],
          ]),
        ],
        heroicSkills: [{ slug: 'livre', name: 'Livre' }],
        spells: [
          {
            source: 'magia-elemental',
            slug: 'raio',
            name: 'Raio',
            typed: null,
          },
          {
            source: 'magia-elemental',
            slug: 'raio',
            name: 'Raio',
            typed: null,
          },
        ],
        features: [
          {
            id: 'p',
            kind: 'peculiarity',
            name: 'Voo',
            description: '',
            slug: 'voo',
          },
          {
            id: 't',
            kind: 'misc',
            name: 'Truque',
            description: 'x',
            slug: null,
          },
        ],
      },
    );
    expect(foundryTextSlugs(ch, lookup).sort()).toEqual(
      ['espada', 'livre', 'magia-elemental', 'raio', 'voo'].sort(),
    );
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

describe('characterToFoundry: the Gourmet and the Magisferas', () => {
  const dish = (
    id: string,
    kind: 'cookbook' | 'ingredient',
    name: string,
    over: Partial<Character['features'][number]> = {},
  ) => ({ id, kind, name, description: '', slug: null, ...over });

  const EFFECTS: EntrySummary[] = [
    entry('causar-dano', 'Causar dano', 'feature', {
      kind: 'cookbook',
      classSlug: 'gourmet',
      choice: 'damage-type',
    }),
    entry('curar-condicao', 'Curar condição', 'feature', {
      kind: 'cookbook',
      classSlug: 'gourmet',
      choice: 'condition',
    }),
    entry('magisferas', 'Magisferas', 'feature', {
      kind: 'magitech',
      classSlug: 'inventor',
      tier: 3,
      grants: {
        spells: {
          lists: ['elementalista'],
          perLevel: 0,
          base: 3,
          atLevels: [20, 40],
          known: false,
        },
      },
    }),
    entry('inventor', 'Inventor', 'class', classDetails(['ip'])),
  ];
  for (const e of EFFECTS) bySlug.set(e.slug, e);

  it('writes a recipe as its pair, effect and choice', () => {
    const { pc } = convert(
      base({
        features: [
          dish('r', 'cookbook', 'Causar dano', {
            slug: 'causar-dano',
            flavors: ['sweet', 'umami'],
            choice: 'Fogo',
          }),
        ],
      }),
    );
    expect(pc.notes).toEqual([
      {
        name: 'Receita: Doce + Umami',
        description:
          'Doce + Umami: Causar dano (Fogo)\n\nResumo de Causar dano.',
      },
    ]);
  });

  it('puts the pair in the book order whichever way it was stored', () => {
    const { pc } = convert(
      base({
        features: [
          dish('r', 'cookbook', 'Causar dano', {
            slug: 'causar-dano',
            flavors: ['umami', 'sweet'],
          }),
        ],
      }),
    );
    expect(pc.notes[0].name).toBe('Receita: Doce + Umami');
  });

  it('keeps the book\'s "Furioso" as chosen and never fails on it', () => {
    const { pc, warnings } = convert(
      base({
        features: [
          dish('r', 'cookbook', 'Curar condição', {
            slug: 'curar-condicao',
            flavors: ['bitter', 'salty'],
            choice: 'Furioso',
          }),
        ],
      }),
    );
    expect(pc.notes[0].description).toContain('Curar condição (Furioso)');
    expect(warnings).toEqual([]);
  });

  it('writes an ingredient as its flavor and quantity', () => {
    const { pc } = convert(
      base({
        features: [
          dish('a', 'ingredient', 'Doce', { flavor: 'sweet', quantity: 3 }),
          dish('b', 'ingredient', 'Cogumelo', {
            flavor: 'umami',
            description: 'Da floresta.',
          }),
        ],
      }),
    );
    expect(pc.notes).toEqual([
      { name: 'Ingrediente: Doce ×3', description: '' },
      { name: 'Ingrediente: Umami ×1', description: 'Cogumelo: Da floresta.' },
    ]);
  });

  it('keeps a recipe or an ingredient typed in before the lists as plain notes', () => {
    const { pc } = convert(
      base({
        features: [
          dish('r', 'cookbook', 'Sopa', { description: 'Quente.' }),
          dish('i', 'ingredient', 'Pimenta'),
        ],
      }),
    );
    expect(pc.notes).toEqual([
      { name: 'Receita: Sopa', description: 'Quente.' },
      { name: 'Ingrediente: Pimenta', description: '' },
    ]);
  });

  it('ignores optional fields it does not know', () => {
    const odd = {
      ...dish('x', 'ingredient', 'Doce', { flavor: 'sweet' }),
      future: { anything: [1, 2] },
    };
    const { pc } = convert(base({ features: [odd] }));
    expect(pc.notes).toEqual([
      { name: 'Ingrediente: Doce ×1', description: '' },
    ]);
    expect(JSON.stringify(pc)).not.toContain('future');
  });

  it('does not fail on a flavor the table does not know', () => {
    const { pc } = convert(
      base({
        features: [
          dish('x', 'ingredient', 'Doce', {
            flavor: 'metallic' as 'sweet',
            quantity: 2,
          }),
        ],
      }),
    );
    expect(pc.notes[0].name).toBe('Ingrediente: metallic ×2');
  });

  const spherePick = (name: string, slug: string) => ({
    source: 'magisferas',
    slug,
    name,
    typed: null,
  });
  const withSpheres = (over: Partial<Character> = {}) =>
    base({
      level: 12,
      classes: [
        GUARDIAO(1, 0),
        klass('inventor', 'Inventor', [['fortaleza', 'Fortaleza', 1]]),
      ],
      features: [
        dish('m', 'magitech' as 'cookbook', 'Magisferas', {
          slug: 'magisferas',
        }),
      ],
      spells: [spherePick('Raio', 'raio')],
      ...over,
    });

  it('puts the Spells of a feature in the Class the feature belongs to', () => {
    const { pc, warnings } = convert(withSpheres());
    expect(pc.classes[0].spells).toEqual([]);
    expect(pc.classes[1].spells.map((s) => s.name)).toEqual(['Raio']);
    expect(warnings).toEqual([]);
    expect(pc.notes.map((n) => n.name)).toEqual(['Tecnomagia: Magisferas']);
  });

  it("falls back to the first Class when the feature's Class is gone", () => {
    const { pc } = convert(withSpheres({ classes: [GUARDIAO(1, 0)] }));
    expect(pc.classes[0].spells.map((s) => s.name)).toEqual(['Raio']);
  });

  it('leaves out a Magisferas Spell once the feature is removed', () => {
    const { pc, warnings } = convert(withSpheres({ features: [] }));
    expect(pc.classes.flatMap((c) => c.spells)).toEqual([]);
    expect(warnings).toEqual(['Raio: sem Poder que o conceda; ficou de fora.']);
  });

  it('leaves out a feature Spell when the character has no Class', () => {
    const { pc, warnings } = convert(withSpheres({ classes: [] }));
    expect(pc.classes).toEqual([]);
    expect(warnings).toEqual([
      'Raio: sem Classe para recebê-lo; ficou de fora.',
    ]);
  });

  it('asks for the text of the feature Entries the character holds', () => {
    expect(foundryTextSlugs(withSpheres(), lookup)).toContain('magisferas');
  });
});

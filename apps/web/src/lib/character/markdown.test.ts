import { describe, expect, it } from 'vitest';
import { customWeaponRules } from '../../../../api/src/database/seed-data/weapon-forge-data';
import { computeCustom, emptyForms } from '../weaponForge';
import { weaponFromForms } from './customWeapon';
import { characterMarkdown } from './markdown';
import { CUSTOM_WEAPON_SLUG, newCharacter } from './model';
import type { Character, SpellPick } from './model';
import type { SpellGroup } from './spells';
import type { Stats } from './stats';

const STATS: Stats = {
  pv: 50,
  pm: 45,
  pi: 6,
  crise: 25,
  defesa: 8,
  defesaMagica: 8,
  iniciativa: 0,
};
const DICE = { des: 8, vig: 10, ast: 8, von: 6 } as const;

const FULL: Character = {
  ...newCharacter('c1', '2026-01-01T00:00:00Z'),
  name: 'Aurora',
  attributes: { ...DICE },
  pronouns: 'ela/dela',
  level: 5,
  identity: 'Guarda real',
  theme: 'Dever',
  origin: 'Capital',
  classes: [
    {
      slug: 'guardiao',
      name: 'Guardião',
      benefit: null,
      skills: [
        { slug: 'fortaleza', name: 'Fortaleza', level: 2 },
        { slug: 'duplo-escudeiro', name: 'Duplo Escudeiro', level: 1 },
      ],
    },
  ],
  spells: [],
  heroicSkills: [{ slug: 'feitico-poderoso', name: 'Feitiço Poderoso' }],
  bonds: [{ name: 'Safira', emotions: ['admiracao', 'lealdade'] }],
  adjustments: [{ stat: 'pv', value: 3, note: 'Fortaleza' }],
  exp: 12,
  fabulaPoints: 3,
  zenit: 150,
  current: { pv: 32, pm: null, pi: null },
  affinities: { ice: 'VU', fire: 'RS' },
};

function picked(name: string): SpellPick {
  return { source: 's', slug: name.toLowerCase(), name, typed: null };
}

function typed(
  name: string,
  fields: Partial<NonNullable<SpellPick['typed']>>,
): SpellPick {
  return {
    source: 's',
    slug: null,
    name,
    typed: {
      mpCost: '',
      target: 'Uma criatura',
      duration: 'Instantânea',
      offensive: false,
      species: null,
      ...fields,
    },
  };
}

function group(label: string, picks: SpellPick[]): SpellGroup {
  return {
    source: 's',
    label,
    grant: { lists: [], perLevel: 1, known: true },
    size: picks.length,
    picks,
    over: 0,
    pickLists: {},
  };
}

describe('characterMarkdown', () => {
  it('writes every section', () => {
    expect(characterMarkdown(FULL, STATS, DICE)).toBe(
      [
        '# Aurora',
        'Nível 5 · ela/dela',
        '',
        '**Identidade:** Guarda real · **Tema:** Dever · **Origem:** Capital',
        '',
        '| DES | VIG | AST | VON |',
        '| --- | --- | --- | --- |',
        '| d8 | d10 | d8 | d6 |',
        '',
        'PV 32/50 · PM 45/45 · PI 6/6 · Crise 25 · Defesa 8 · Def.M 8 · Iniciativa 0',
        '',
        'EXP 12 · Pontos de Fabula 3 · 150 z',
        '',
        '**Afinidades:** RS fogo · VU gelo',
        '',
        '## Classes',
        '- **Guardião** (nível 3): Fortaleza (NP 2), Duplo Escudeiro',
        '## Poderes Heroicos',
        '- Feitiço Poderoso',
        '## Laços',
        '- Safira: admiração, lealdade',
        '## Ajustes',
        '- +3 PV: Fortaleza',
      ].join('\n'),
    );
  });

  it('leaves out empty sections and Traits', () => {
    const ch = {
      ...newCharacter('c2', '2026-01-01T00:00:00Z'),
      attributes: { ...DICE },
    };
    expect(characterMarkdown(ch, STATS, DICE)).toBe(
      [
        '# Personagem sem nome',
        'Nível 5',
        '',
        '| DES | VIG | AST | VON |',
        '| --- | --- | --- | --- |',
        '| d8 | d10 | d8 | d6 |',
        '',
        'PV 50/50 · PM 45/45 · PI 6/6 · Crise 25 · Defesa 8 · Def.M 8 · Iniciativa 0',
        '',
        'EXP 0 · Pontos de Fabula 3 · 500 z',
      ].join('\n'),
    );
  });

  it('writes the current die beside the base die when they differ', () => {
    const md = characterMarkdown(FULL, STATS, {
      des: 6,
      vig: 10,
      ast: 10,
      von: 6,
    });
    expect(md).toContain('| d8 → d6 | d10 | d8 → d10 | d6 |');
  });

  it('writes what is on after the Affinities, which keep their codes', () => {
    const ch: Character = {
      ...FULL,
      guard: true,
      conditions: ['lento', 'envenenado'],
      increased: ['des'],
      decreased: ['vig'],
    };
    expect(characterMarkdown(ch, STATS, DICE)).toContain(
      [
        '**Afinidades:** RS fogo · VU gelo',
        '',
        '**Estado:** Guarda · Envenenado · Lento · DES ▲ · VIG ▼',
        '',
        '## Classes',
      ].join('\n'),
    );
  });

  it('writes the state after the resources without Affinities', () => {
    const ch: Character = {
      ...newCharacter('c9', 'x'),
      decreased: ['von', 'des'],
      increased: ['ast', 'vig'],
    };
    expect(characterMarkdown(ch, STATS, ch.attributes)).toContain(
      [
        'EXP 0 · Pontos de Fabula 3 · 500 z',
        '',
        '**Estado:** VIG ▲ · AST ▲ · DES ▼ · VON ▼',
      ].join('\n'),
    );
  });

  it('lists the Spells after the Heroic Skills', () => {
    const md = characterMarkdown(FULL, STATS, DICE, {
      groups: [
        group('Magia Elemental', [
          picked('Raio'),
          picked('Bola de Fogo'),
        ]),
        group('Magia Espiritual', []),
        group('Imitação Mágica', [
          typed('Sopro Ácido', {
            mpCost: '10',
            offensive: true,
            species: 'beast',
          }),
        ]),
      ],
      supreme: [{ slug: 'vulcao', name: 'Vulcão' }],
    });
    expect(md).toContain(
      [
        '## Poderes Heroicos',
        '- Feitiço Poderoso',
        '## Feitiços',
        '- **Magia Elemental:** Raio, Bola de Fogo',
        '- **Imitação Mágica:** Sopro Ácido (10 PM, ofensivo, fera)',
        '- **Feitiço supremo:** Vulcão',
        '## Laços',
      ].join('\n'),
    );
  });

  it('writes the Spells section without any Heroic Skill', () => {
    const md = characterMarkdown(newCharacter('c6', 'x'), STATS, DICE, {
      groups: [],
      supreme: [{ slug: 'cometa', name: 'Cometa' }],
    });
    expect(md.endsWith('\n\n## Feitiços\n- **Feitiço supremo:** Cometa')).toBe(
      true,
    );
  });

  it('writes "Feitiços supremos" for more than one', () => {
    const md = characterMarkdown(newCharacter('c7', 'x'), STATS, DICE, {
      groups: [],
      supreme: [
        { slug: 'cometa', name: 'Cometa' },
        { slug: 'vulcao', name: 'Vulcão' },
      ],
    });
    expect(md).toContain('- **Feitiços supremos:** Cometa, Vulcão');
  });

  it('does not double the unit of an imported cost', () => {
    const md = characterMarkdown(newCharacter('c8', 'x'), STATS, DICE, {
      groups: [group('Imitação Mágica', [typed('Uivo', { mpCost: '10 PM' })])],
      supreme: [],
    });
    expect(md).toContain('- **Imitação Mágica:** Uivo (10 PM)');
  });

  it('leaves out the Spells section when nothing is picked', () => {
    const md = characterMarkdown(FULL, STATS, DICE, {
      groups: [group('Magia Elemental', [])],
      supreme: [],
    });
    expect(md).toBe(characterMarkdown(FULL, STATS, DICE));
    expect(md).not.toContain('## Feitiços');
  });

  it('clamps a stored current value to the maximum', () => {
    const ch = {
      ...newCharacter('c5', 'x'),
      current: { pv: 99, pm: 0, pi: null },
    };
    expect(characterMarkdown(ch, STATS, DICE)).toContain(
      'PV 50/50 · PM 0/45 · PI 6/6',
    );
  });

  it('keeps only the filled Traits', () => {
    const ch = { ...newCharacter('c3', 'x'), theme: 'Dever' };
    expect(characterMarkdown(ch, STATS, DICE)).toContain(
      '\n\n**Tema:** Dever\n\n',
    );
  });

  it('lists a Class with no Skills, a Bond with no Emotions and a negative adjustment', () => {
    const ch: Character = {
      ...newCharacter('c4', 'x'),
      classes: [{ slug: 'x', name: 'Ladino', benefit: null, skills: [] }],
      bonds: [{ name: 'Rex', emotions: [] }],
      adjustments: [{ stat: 'defesaMagica', value: -1, note: '' }],
    };
    const md = characterMarkdown(ch, STATS, DICE);
    expect(md).toContain('- **Ladino** (nível 0)\n');
    expect(md).toContain('- Rex\n');
    expect(md).toContain('- -1 Def.M');
  });
});

describe('characterMarkdown: Equipamento', () => {
  const own = (id: string, name: string) => ({ id, slug: id, name });
  const ch: Character = {
    ...FULL,
    equipment: {
      items: [
        own('k', 'Katana'),
        own('a', 'Túnica de seda'),
        own('e', 'Escudo de bronze'),
        own('n', 'Anel de Prata'),
      ],
      slots: { mainHand: 'k', offHand: null, armor: 'a', accessory: null },
    },
  };

  it('lists the filled slots, then the Mochila, before Laços', () => {
    expect(characterMarkdown(ch, STATS, DICE)).toContain(
      [
        '## Equipamento',
        '- **Mão principal:** Katana',
        '- **Armadura:** Túnica de seda',
        '- **Mochila:** Escudo de bronze, Anel de Prata',
        '## Laços',
      ].join('\n'),
    );
  });

  it('describes a forged weapon under its name, in a slot and in the Mochila', () => {
    const forms = emptyForms(customWeaponRules);
    forms[0] = {
      ...forms[0],
      category: 'Espadas',
      accuracy: 'DES + VIG',
      customizations: ['certeira', 'poderosa', 'aumento-na-defesa'],
    };
    const custom = weaponFromForms(computeCustom(customWeaponRules, forms), forms);
    const forged = (id: string, name: string) => ({
      id,
      slug: CUSTOM_WEAPON_SLUG,
      name,
      custom,
    });
    const md = characterMarkdown(
      {
        ...ch,
        equipment: {
          items: [...ch.equipment.items, forged('w1', 'Lâmina'), forged('w2', 'Arma personalizada')],
          slots: { ...ch.equipment.slots, mainHand: 'w1' },
        },
      },
      STATS,
      DICE,
    );
    const line =
      'Espadas (marcial), corpo a corpo. Precisão (DES + VIG) +2, dano (RA + 10) físico. Defesa +2.';
    expect(md).toContain(
      [
        '- **Mão principal:** Lâmina (arma personalizada)',
        `  - ${line}`,
        '- **Armadura:** Túnica de seda',
        '- **Mochila:** Katana, Escudo de bronze, Anel de Prata',
        '- **Mochila:** Arma personalizada',
        `  - ${line}`,
        '## Laços',
      ].join('\n'),
    );
  });

  it('is left out when the character owns nothing', () => {
    expect(characterMarkdown(FULL, STATS, DICE)).not.toContain('Equipamento');
  });
});

describe('a Feature linked to its Entry', () => {
  it('prints as its kind and name', () => {
    const ch: Character = {
      ...FULL,
      features: [
        {
          id: 'f1',
          kind: 'dance',
          name: 'Dança do Anjo',
          description: '',
          slug: 'danca-do-anjo',
        },
      ],
    };
    expect(characterMarkdown(ch, STATS, DICE).split('\n')).toContain(
      '- **Dança:** Dança do Anjo',
    );
  });
});

describe('the Gourmet recipes and ingredients', () => {
  const lines = (...features: Character['features']) =>
    characterMarkdown({ ...FULL, features }, STATS, DICE).split('\n');
  const base = { id: 'g', description: '', slug: null };

  it('prints a recipe as its pair, effect and choice', () => {
    expect(
      lines({
        ...base,
        kind: 'cookbook',
        name: 'Causar dano',
        slug: 'causar-dano',
        flavors: ['sweet', 'umami'],
        choice: 'Fogo',
      }),
    ).toContain('- **Receita:** Doce + Umami: Causar dano (Fogo)');
  });

  it('prints a recipe without a choice as its pair and effect', () => {
    expect(
      lines({
        ...base,
        kind: 'cookbook',
        name: 'Recuperar PV',
        slug: 'recuperar-pv',
        flavors: ['bitter', 'bitter'],
      }),
    ).toContain('- **Receita:** Amargo + Amargo: Recuperar PV');
  });

  it('prints an ingredient as its flavor and quantity, and its name when it has one', () => {
    const out = lines(
      {
        ...base,
        id: 'a',
        kind: 'ingredient',
        name: 'Doce',
        flavor: 'sweet',
        quantity: 3,
      },
      {
        ...base,
        id: 'b',
        kind: 'ingredient',
        name: 'Mel Fossilizado',
        flavor: 'bitter',
        quantity: 1,
        description: 'Âmbar.',
      },
    );
    expect(out).toContain('- **Ingrediente:** Doce ×3');
    expect(out).toContain(
      '- **Ingrediente:** Amargo ×1 (Mel Fossilizado: Âmbar.)',
    );
  });

  it('prints a recipe and an ingredient typed in before the lists as they were', () => {
    const out = lines(
      { ...base, id: 'a', kind: 'cookbook', name: 'Doce com umami' },
      {
        ...base,
        id: 'b',
        kind: 'ingredient',
        name: 'Mel',
        description: 'Âmbar.',
      },
    );
    expect(out).toContain('- **Receita:** Doce com umami');
    expect(out).toContain('- **Ingrediente:** Mel (Âmbar.)');
  });
});

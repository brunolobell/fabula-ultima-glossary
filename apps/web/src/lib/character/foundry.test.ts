import { describe, expect, it } from 'vitest';
import { characterToFoundry, foundryTextSlugs } from './foundry';
import {
  bySlug,
  lookup,
  base,
  owning,
  convert,
  klass,
  GUARDIAO,
  MASTERED,
} from './foundry.testkit';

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

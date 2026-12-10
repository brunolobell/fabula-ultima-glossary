import { describe, expect, it } from 'vitest';
import type { EntrySummary } from '../../api/types';
import { foundryTextSlugs } from './foundry';
import { type Character } from './model';
import {
  bySlug,
  lookup,
  base,
  convert,
  entry,
  classDetails,
  klass,
  GUARDIAO,
} from './foundry.testkit';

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

import { describe, expect, it } from 'vitest';
import type { EntrySummary } from '../../api/types';
import {
  bookOrder,
  filterPowers,
  fold,
  hasMultiLevel,
  heldPowers,
  powerCount,
} from './powers';
import { newCharacter, type Character, type ClassPick } from './model';

const entry = (
  slug: string,
  name: string,
  type: EntrySummary['type'],
  page: number | null,
  details: unknown,
): EntrySummary =>
  ({
    id: slug,
    slug,
    name,
    type,
    summary: `Resumo de ${name}`,
    source: 'livro-basico',
    page,
    tags: [],
    details,
  }) as EntrySummary;

const skill = (slug: string, name: string, page: number, maxLevel: number) =>
  entry(slug, name, 'skill', page, { classSlug: 'x', maxLevel });
const heroic = (slug: string, name: string) =>
  entry(slug, name, 'heroic-skill', 232, {
    requirements: { classes: [], required: 0, alsoRequires: [], note: null },
    repeatable: true,
  });
const cls = (slug: string, name: string) =>
  entry(slug, name, 'class', 100, {});

const INDEX = new Map(
  [
    cls('elementalista', 'Elementalista'),
    cls('guardiao', 'Guardião'),
    skill('magia', 'Magia Elemental', 120, 10),
    skill('ritual', 'Magia Ritualística', 121, 10),
    skill('cataclismo', 'Cataclismo', 119, 1),
    skill('aaa', 'Antes', 119, 1),
    skill('escudo', 'Escudo', 130, 5),
    heroic('vulcao', 'Vulcão'),
    heroic('cometa', 'Cometa'),
  ].map((e) => [e.slug, e]),
);

const pick = (
  slug: string,
  name: string,
  skills: [string, string, number][],
): ClassPick => ({
  slug,
  name,
  benefit: null,
  skills: skills.map(([s, n, level]) => ({ slug: s, name: n, level })),
});

const character = (patch: Partial<Character>): Character => ({
  ...newCharacter('a', '2026-01-01T00:00:00.000Z'),
  ...patch,
});

describe('bookOrder', () => {
  it('sorts by printed page, then by name; a missing page counts as 0', () => {
    const rows = [
      { page: 12, name: 'B' },
      { page: null, name: 'Z' },
      { page: 12, name: 'A' },
      { page: 3, name: 'Y' },
    ];
    expect(rows.sort(bookOrder).map((r) => r.name)).toEqual([
      'Z',
      'Y',
      'A',
      'B',
    ]);
  });
});

describe('heldPowers', () => {
  it('groups by Class in the character order, Skills in book order', () => {
    const ch = character({
      classes: [
        pick('guardiao', 'Guardião', [['escudo', 'Escudo', 2]]),
        pick('elementalista', 'Elementalista', [
          ['ritual', 'Magia Ritualística', 3],
          ['magia', 'Magia Elemental', 5],
          ['cataclismo', 'Cataclismo', 1],
        ]),
      ],
    });
    const held = heldPowers(ch, INDEX);
    expect(held.classes.map((c) => c.name)).toEqual([
      'Guardião',
      'Elementalista',
    ]);
    // Cataclismo p. 119, Magia Elemental p. 120, Magia Ritualística p. 121.
    expect(held.classes[1].powers.map((p) => p.name)).toEqual([
      'Cataclismo',
      'Magia Elemental',
      'Magia Ritualística',
    ]);
  });

  it('gives each Class its level, "Dominada" at 10', () => {
    const ch = character({
      classes: [
        pick('guardiao', 'Guardião', [['escudo', 'Escudo', 4]]),
        pick('elementalista', 'Elementalista', [
          ['magia', 'Magia Elemental', 10],
        ]),
      ],
    });
    const [g, e] = heldPowers(ch, INDEX).classes;
    expect([g.level, g.mastered]).toEqual([4, false]);
    expect([e.level, e.mastered]).toEqual([10, true]);
  });

  it('carries the NP and the maximum, and flags a flat Skill as not multi-level', () => {
    const ch = character({
      classes: [
        pick('elementalista', 'Elementalista', [
          ['magia', 'Magia Elemental', 3],
          ['cataclismo', 'Cataclismo', 1],
        ]),
      ],
    });
    const [cataclismo, magia] = heldPowers(ch, INDEX).classes[0].powers;
    expect(cataclismo).toMatchObject({ level: 1, max: 1, multiLevel: false });
    expect(magia).toMatchObject({ level: 3, max: 10, multiLevel: true });
  });

  it('keeps a Class with no Skill, and a Skill whose Entry is gone, last and without entry', () => {
    const ch = character({
      classes: [
        pick('guardiao', 'Guardião', []),
        pick('elementalista', 'Elementalista', [
          ['sumiu', 'Poder Antigo', 2],
          ['magia', 'Magia Elemental', 1],
        ]),
      ],
    });
    const held = heldPowers(ch, INDEX);
    expect(held.classes[0].powers).toEqual([]);
    expect(held.classes[1].powers.map((p) => [p.name, p.entry === null])).toEqual(
      [
        ['Magia Elemental', false],
        ['Poder Antigo', true],
      ],
    );
    expect(held.classes[1].powers[1].multiLevel).toBe(false);
  });

  it('keeps the saved name of a Class that is gone from the data', () => {
    const ch = character({ classes: [pick('antiga', 'Antiga', [])] });
    expect(heldPowers(ch, INDEX).classes[0].name).toBe('Antiga');
  });

  it('lists Heroic Skills in the order taken and collapses a repeated one', () => {
    const ch = character({
      heroicSkills: [
        { slug: 'vulcao', name: 'Vulcão' },
        { slug: 'cometa', name: 'Cometa' },
        { slug: 'vulcao', name: 'Vulcão' },
        { slug: 'perdido', name: 'Perdido' },
      ],
    });
    const { heroics } = heldPowers(ch, INDEX);
    expect(heroics.map((h) => [h.name, h.count, h.entry === null])).toEqual([
      ['Vulcão', 2, false],
      ['Cometa', 1, false],
      ['Perdido', 1, true],
    ]);
    expect(heroics[0].level).toBeNull();
  });

  it('does not take an Entry of another type for a Skill', () => {
    const ch = character({
      classes: [pick('elementalista', 'Elementalista', [['vulcao', 'Vulcão', 1]])],
    });
    expect(heldPowers(ch, INDEX).classes[0].powers[0].entry).toBeNull();
  });
});

describe('powerCount and hasMultiLevel', () => {
  const ch = character({
    classes: [
      pick('elementalista', 'Elementalista', [['cataclismo', 'Cataclismo', 1]]),
      pick('guardiao', 'Guardião', []),
    ],
    heroicSkills: [{ slug: 'vulcao', name: 'Vulcão' }],
  });

  it('counts the rows of every group', () => {
    expect(powerCount(heldPowers(ch, INDEX))).toBe(2);
  });

  it('is false while every Skill is flat, true once one has levels', () => {
    expect(hasMultiLevel(heldPowers(ch, INDEX))).toBe(false);
    const more = character({
      classes: [pick('guardiao', 'Guardião', [['escudo', 'Escudo', 1]])],
    });
    expect(hasMultiLevel(heldPowers(more, INDEX))).toBe(true);
  });
});

describe('filterPowers', () => {
  const ch = character({
    classes: [
      pick('elementalista', 'Elementalista', [
        ['magia', 'Magia Elemental', 3],
        ['cataclismo', 'Cataclismo', 1],
      ]),
      pick('guardiao', 'Guardião', [['escudo', 'Escudo', 2]]),
    ],
    heroicSkills: [{ slug: 'vulcao', name: 'Vulcão' }],
  });
  const held = heldPowers(ch, INDEX);

  it('ignores case and accents, and drops a Class with no match', () => {
    const out = filterPowers(held, 'VULCAO');
    expect(out.classes).toEqual([]);
    expect(out.heroics.map((h) => h.name)).toEqual(['Vulcão']);
    expect(
      filterPowers(held, 'magia').classes.map((c) => c.name),
    ).toEqual(['Elementalista']);
  });

  it('keeps everything for a blank query, nothing for no match', () => {
    expect(filterPowers(held, '  ')).toBe(held);
    const none = filterPowers(held, 'zzz');
    expect(none.classes).toEqual([]);
    expect(none.heroics).toEqual([]);
  });

  it('fold removes accents', () => {
    expect(fold('Guardião')).toBe('guardiao');
  });
});

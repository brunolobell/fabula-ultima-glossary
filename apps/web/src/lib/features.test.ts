import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { characterMarkdown } from './character/markdown';
import { newCharacter, type Character } from './character/model';
import {
  exportFile,
  FILE_FORMAT,
  loadCharacter,
  parseFile,
  saveCharacter,
  STORAGE_KEY,
} from './character/storage';
import type { Stats } from './character/stats';
import {
  FEATURE_KINDS,
  invocationNp,
  kindInfo,
  offeredKinds,
  type CharacterFeature,
} from './features';

const T = '2026-01-01T00:00:00.000Z';
const ALWAYS = ['camp-activity', 'misc', 'peculiarity'];
const PROJECT_CLASSES = ['inventor', 'gourmet'];
const traits = (slug: string) =>
  PROJECT_CLASSES.includes(slug) ? ['ip', 'projects'] : ['hp'];

const feature = (patch: Partial<CharacterFeature>): CharacterFeature => ({
  id: 'f1',
  kind: 'dance',
  name: 'Dança do Leão',
  description: '',
  slug: null,
  ...patch,
});

const FEATURES: CharacterFeature[] = [
  feature({ id: 'f1', description: 'Golpeia\ncom força.\n\n  Duas vezes.' }),
  feature({
    id: 'f2',
    kind: 'peculiarity',
    name: 'Voo',
    slug: 'voo',
  }),
  feature({ id: 'f3', name: 'Dança da Fênix' }),
];

describe('FEATURE_KINDS', () => {
  it('names every kind as the spec does', () => {
    expect(
      Object.fromEntries(FEATURE_KINDS.map((k) => [k.id, k.label])),
    ).toEqual({
      alchemy: 'Alquimia',
      infusion: 'Infusão',
      magitech: 'Tecnomagia',
      project: 'Projeto',
      arcanum: 'Arcano',
      vehicle: 'Estrutura',
      'armor-module': 'Módulo de armadura',
      'weapon-module': 'Módulo de arma',
      'support-module': 'Módulo de suporte',
      cookbook: 'Receita',
      ingredient: 'Ingrediente',
      dance: 'Dança',
      garden: 'Jardim',
      magiseed: 'Magissemente',
      invocation: 'Invocação',
      key: 'Escala',
      tone: 'Tom',
      verse: 'Verso',
      'psychic-gift': 'Dom',
      symbol: 'Símbolo',
      therioform: 'Terioforma',
      'camp-activity': 'Atividade de acampamento',
      misc: 'Habilidade diversa',
      peculiarity: 'Peculiaridade',
    });
  });
});

describe('read-only kinds and kind notes', () => {
  it('opens the Invocações by the Poder Invocação, and offers nothing to pick', () => {
    expect(kindInfo('invocation').opened?.skill).toBe('invocacao');
    expect(FEATURE_KINDS.filter((k) => k.opened).map((k) => k.id)).toEqual([
      'invocation',
    ]);
    expect(offeredKinds(['invocador'], traits)).not.toContain('invocation');
  });

  it('opens an Explosão at NP 1, a Praga at NP 2 and the others at NP 3', () => {
    expect(invocationNp('Aero Explosão')).toBe(1);
    expect(invocationNp('Electro Praga')).toBe(2);
    expect(invocationNp('Brisa')).toBe(3);
    expect(invocationNp('Areia Movediça')).toBe(3);
  });

  it('has a note for Arcano only', () => {
    expect(
      FEATURE_KINDS.filter((k) => k.note).map((k) => [k.id, k.note]),
    ).toEqual([
      ['arcanum', 'Um Arcano na criação; os outros vêm da história.'],
    ]);
  });
});

describe('offeredKinds', () => {
  it('offers only the three kinds of everyone without a Class', () => {
    expect(offeredKinds([], traits)).toEqual(ALWAYS);
  });

  it('adds the Dances of a Dançarino', () => {
    expect(offeredKinds(['dancarino'], traits)).toEqual(['dance', ...ALWAYS]);
  });

  it('adds what an Inventor makes, projects included', () => {
    expect(offeredKinds(['inventor'], traits)).toEqual([
      'alchemy',
      'infusion',
      'magitech',
      'project',
      ...ALWAYS,
    ]);
  });

  it('adds recipes, ingredients and projects for a Gourmet', () => {
    expect(offeredKinds(['gourmet'], traits)).toEqual([
      'project',
      'cookbook',
      'ingredient',
      ...ALWAYS,
    ]);
  });

  it('gives every other kind to its Class', () => {
    const cases: [string, string[]][] = [
      ['arcanista', ['arcanum']],
      [
        'piloto',
        ['vehicle', 'armor-module', 'weapon-module', 'support-module'],
      ],
      ['floralista', ['garden', 'magiseed']],
      ['invocador', []],
      ['virtuoso', ['key', 'tone', 'verse']],
      ['esper', ['psychic-gift']],
      ['simbolista', ['symbol']],
      ['mutante', ['therioform']],
      ['guardiao', []],
    ];
    for (const [slug, kinds] of cases) {
      expect(offeredKinds([slug], traits), slug).toEqual([...kinds, ...ALWAYS]);
    }
  });
});

describe('features in saved characters', () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => localStorage.clear());

  const file = (character: unknown) =>
    parseFile(
      JSON.stringify({ format: FILE_FORMAT, version: 1, character }),
      'n',
      T,
    );

  it('starts a new character with none', () => {
    expect(newCharacter('a', T).features).toEqual([]);
  });

  it('loads, saves and imports a record without the field', () => {
    const old: Partial<Character> = { ...newCharacter('a', T) };
    delete old.features;
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ a: old }));
    const loaded = loadCharacter('a');
    expect(loaded?.features).toEqual([]);
    expect(saveCharacter(loaded!)).toBe(true);
    expect(loadCharacter('a')?.features).toEqual([]);
    const imported = file(old);
    expect(imported.ok && imported.character.features).toEqual([]);
  });

  it('round-trips through storage and the file, still version 1', () => {
    const ch = { ...newCharacter('a', T), features: FEATURES };
    saveCharacter(ch);
    expect(loadCharacter('a')?.features).toEqual(FEATURES);
    expect(JSON.parse(exportFile(ch)).version).toBe(1);
    const result = parseFile(exportFile(ch), 'n', T);
    expect(result.ok && result.character.features).toEqual(FEATURES);
  });

  it('rejects an unknown kind or a wrong shape with the import copy', () => {
    const bad = (features: unknown) =>
      file({ ...newCharacter('a', T), features });
    expect(bad(FEATURES).ok).toBe(true);
    for (const features of [
      {},
      ['dance'],
      [feature({ kind: 'spell' as never })],
      [feature({ id: undefined })],
      [feature({ name: 3 as never })],
      [feature({ description: 3 as never })],
      [feature({ slug: 3 as never })],
      // A Peculiaridade is always an Entry.
      [feature({ kind: 'peculiarity', slug: null })],
    ]) {
      expect(bad(features), JSON.stringify(features)).toEqual({
        ok: false,
        error: 'Este arquivo não é um personagem do Códice do Cristal.',
      });
    }
  });
});

describe('features in the Markdown copy', () => {
  const STATS: Stats = {
    pv: 45,
    pm: 45,
    pi: 6,
    crise: 22,
    defesa: 8,
    defesaMagica: 8,
    iniciativa: 0,
  };
  const DICE = { des: 8, vig: 8, ast: 8, von: 8 } as const;

  it('lists them by kind, before the Laços', () => {
    const ch: Character = {
      ...newCharacter('a', T),
      features: FEATURES,
      bonds: [{ name: 'Safira', emotions: [] }],
    };
    expect(characterMarkdown(ch, STATS, DICE)).toContain(
      [
        '## Características',
        '- **Dança:** Dança do Leão (Golpeia com força. Duas vezes.)',
        '- **Dança:** Dança da Fênix',
        '- **Peculiaridade:** Voo',
        '## Laços',
        '- Safira',
      ].join('\n'),
    );
  });

  it('has no section without features', () => {
    expect(characterMarkdown(newCharacter('a', T), STATS, DICE)).not.toContain(
      'Características',
    );
  });
});

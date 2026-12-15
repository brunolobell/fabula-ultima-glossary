import { describe, expect, it } from 'vitest';
import type { EntrySummary, Grants } from '../../api/types';
import { addHeroic } from './heroic';
import { addClass, raiseSkill, setLevel } from './levels';
import { newCharacter, type Character } from './model';
import {
  missingRequired,
  progressItems,
  type ProgressId,
  type ProgressItem,
} from './progress';

const ELEMENTALIST = { slug: 'elementalista', name: 'Elementalista' };
const GUARDIAN = { slug: 'guardiao', name: 'Guardião' };

function entry(
  slug: string,
  details: unknown,
  type: EntrySummary['type'] = 'skill',
): EntrySummary {
  return {
    id: slug,
    slug,
    name: slug,
    type,
    summary: '',
    source: 'livro-basico',
    page: 1,
    tags: [],
    details: details as EntrySummary['details'],
  };
}

const grantsSkill = (slug: string, grants?: Grants) =>
  entry(slug, { classSlug: 'x', maxLevel: 10, grants });

const ENTRIES: EntrySummary[] = [
  grantsSkill('magia-elemental', {
    spells: { lists: ['elementalista'], perLevel: 1, known: true },
  }),
  grantsSkill('plain'),
];

const fresh = (level = 5): Character =>
  setLevel(newCharacter('c1', '2026-01-01T00:00:00Z'), level);

const items = (ch: Character, entries = ENTRIES) => {
  const index = new Map(entries.map((e) => [e.slug, e]));
  return progressItems(ch, (slug) => index.get(slug), entries);
};
const item = (ch: Character, id: ProgressId): ProgressItem | undefined =>
  items(ch).find((i) => i.id === id);

/** Spends `n` Skill Levels on one Skill of a Class. */
function spend(ch: Character, cls: string, skill: string, n: number) {
  let out = ch;
  for (let i = 0; i < n; i++) {
    out = raiseSkill(out, cls, { slug: skill, name: skill }, 10);
  }
  return out;
}

/** A level 5 character whose levels are all spent on two Classes. */
function built(): Character {
  let ch = addClass(addClass(fresh(), ELEMENTALIST), GUARDIAN);
  ch = spend(ch, 'elementalista', 'plain', 3);
  ch = spend(ch, 'guardiao', 'plain', 2);
  return ch;
}

describe('progressItems: Classes', () => {
  it('asks for two Classes while there is none', () => {
    const classes = item(fresh(), 'classes');
    expect(classes).toMatchObject({
      required: true,
      done: false,
      tab: 'classes',
      detail: '0 de 2',
    });
  });

  it('names the one Class it has and still asks for another', () => {
    const ch = spend(
      addClass(fresh(), ELEMENTALIST),
      'elementalista',
      'plain',
      1,
    );
    expect(item(ch, 'classes')).toMatchObject({
      done: false,
      detail: '1 de 2 (Elementalista 1)',
    });
  });

  it('is done at two Classes and lists them with their levels', () => {
    expect(item(built(), 'classes')).toMatchObject({
      done: true,
      detail: 'Elementalista 3 · Guardião 2',
    });
  });
});

describe('progressItems: levels', () => {
  it('counts the levels spent against the character level', () => {
    expect(item(fresh(12), 'levels')).toMatchObject({
      done: false,
      detail: '0 de 12',
    });
    expect(item(built(), 'levels')).toMatchObject({
      done: true,
      detail: '5 de 5',
    });
  });

  it('stays open while a level is free', () => {
    const ch = setLevel(built(), 8);
    expect(item(ch, 'levels')).toMatchObject({ done: false, detail: '5 de 8' });
  });

  it('says how far over the level it is after a level is lowered', () => {
    const ch = setLevel(built(), 3);
    expect(item(ch, 'levels')).toMatchObject({
      done: false,
      required: true,
      detail: '5 de 3, 2 acima do nível',
    });
  });
});

describe('progressItems: dice', () => {
  it('is done for a starting set and has no tab to open', () => {
    expect(item(fresh(), 'dice')).toMatchObject({
      done: true,
      tab: null,
      required: true,
    });
  });

  it('is open when the dice do not fit the level', () => {
    const ch: Character = {
      ...fresh(),
      attributes: { des: 12, vig: 12, ast: 12, von: 12 },
    };
    expect(item(ch, 'dice')).toMatchObject({
      done: false,
      detail: 'não combinam com o nível',
    });
  });

  it('wants the raised sum from level 20', () => {
    const ch = setLevel(fresh(), 20);
    expect(item(ch, 'dice')?.done).toBe(false);
    const raised: Character = {
      ...ch,
      attributes: { des: 10, vig: 8, ast: 8, von: 8 },
    };
    expect(item(raised, 'dice')?.done).toBe(true);
  });
});

describe('progressItems: Spells', () => {
  it('is left out when no held Skill grants Spells', () => {
    expect(item(built(), 'spells')).toBeUndefined();
  });

  it('stays open while a Skill still has Spells to take', () => {
    const ch = spend(
      addClass(fresh(), ELEMENTALIST),
      'elementalista',
      'magia-elemental',
      2,
    );
    expect(item(ch, 'spells')).toMatchObject({
      required: true,
      done: false,
      tab: 'feiticos',
      detail: '0 de 2',
    });
  });

  it('is done when every group is full', () => {
    let ch = spend(
      addClass(fresh(), ELEMENTALIST),
      'elementalista',
      'magia-elemental',
      1,
    );
    ch = {
      ...ch,
      spells: [
        { source: 'magia-elemental', slug: 'raio', name: 'Raio', typed: null },
      ],
    };
    expect(item(ch, 'spells')).toMatchObject({ done: true, detail: '1 de 1' });
  });

  it('is open and says so when a lowered Skill leaves picks over the limit', () => {
    let ch = spend(
      addClass(fresh(), ELEMENTALIST),
      'elementalista',
      'magia-elemental',
      1,
    );
    ch = {
      ...ch,
      spells: ['raio', 'fulgor'].map((slug) => ({
        source: 'magia-elemental',
        slug,
        name: slug,
        typed: null,
      })),
    };
    expect(item(ch, 'spells')).toMatchObject({
      done: false,
      detail: '2 de 1, 1 acima do limite',
    });
  });
});

describe('progressItems: optional rows', () => {
  it('never counts as required, whatever its state', () => {
    for (const ch of [fresh(), built()]) {
      for (const id of ['heroic', 'features', 'equipment', 'bonds'] as const) {
        const row = item(ch, id);
        if (row) expect(row.required).toBe(false);
      }
    }
  });

  it('counts Laços against the limit and is done only at it', () => {
    const bonds = (n: number): Character => ({
      ...fresh(),
      bonds: Array.from({ length: n }, (_, i) => ({
        name: `L${i}`,
        emotions: [],
      })),
    });
    expect(item(bonds(0), 'bonds')).toMatchObject({
      done: false,
      detail: '0 de 6',
      tab: 'lacos',
    });
    expect(item(bonds(6), 'bonds')).toMatchObject({
      done: true,
      detail: '6 de 6',
    });
  });

  it('reads the Laços limit from the initial values and flags a count above it', () => {
    const ch: Character = {
      ...fresh(),
      initial: { pv: 0, pm: 0, pi: 0, bonds: 1 },
      bonds: [
        { name: 'A', emotions: [] },
        { name: 'B', emotions: [] },
      ],
    };
    expect(item(ch, 'bonds')).toMatchObject({
      done: true,
      detail: '2 de 1, acima do limite',
    });
  });

  it('counts the owned items, singular and plural', () => {
    const owned = (n: number): Character => ({
      ...fresh(),
      equipment: {
        ...fresh().equipment,
        items: Array.from({ length: n }, (_, i) => ({
          id: `i${i}`,
          slug: 'espada',
          name: 'Espada',
        })),
      },
    });
    expect(item(owned(0), 'equipment')?.detail).toBe('nenhum item');
    expect(item(owned(1), 'equipment')?.detail).toBe('1 item');
    expect(item(owned(3), 'equipment')?.detail).toBe('3 itens');
  });

  it('shows Poderes Heroicos only once a Class is mastered or one is held', () => {
    expect(item(built(), 'heroic')).toBeUndefined();
    let ch = setLevel(fresh(), 10);
    ch = spend(addClass(ch, ELEMENTALIST), 'elementalista', 'plain', 10);
    expect(item(ch, 'heroic')).toMatchObject({
      done: false,
      detail: '0 de 1',
      required: false,
    });
    ch = addHeroic(ch, { slug: 'pv-extras', name: 'PV Extras' });
    expect(item(ch, 'heroic')).toMatchObject({ done: true, detail: '1 de 1' });
  });

  it('counts features against the pools of the held Skills', () => {
    const entries = [
      ...ENTRIES,
      grantsSkill('danca', {
        features: [{ kinds: ['dance'], perLevel: 1 }],
      }),
    ];
    let ch = spend(addClass(fresh(), ELEMENTALIST), 'elementalista', 'danca', 2);
    expect(items(ch, entries).find((i) => i.id === 'features')).toMatchObject({
      done: false,
      detail: '0 de 2',
    });
    ch = {
      ...ch,
      features: [
        { id: 'f1', kind: 'dance', slug: null, name: 'Um', description: '' },
        { id: 'f2', kind: 'dance', slug: null, name: 'Dois', description: '' },
      ] as Character['features'],
    };
    expect(items(ch, entries).find((i) => i.id === 'features')).toMatchObject({
      done: true,
      detail: '2 de 2',
    });
  });
});

describe('missingRequired', () => {
  it('lists the required items still open, in order', () => {
    const ids = missingRequired(items(fresh())).map((i) => i.id);
    expect(ids).toEqual(['classes', 'levels']);
  });

  it('is empty for a built character, even with empty optional rows', () => {
    expect(missingRequired(items(built()))).toEqual([]);
    expect(item(built(), 'bonds')?.done).toBe(false);
    expect(item(built(), 'equipment')?.done).toBe(false);
  });
});

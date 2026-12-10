import { describe, expect, it } from 'vitest';
import type { EntrySummary, Grants, HeroicSkillDetails } from '../../api/types';
import { addHeroic, removeHeroic, requirementsMet } from './heroic';
import {
  addClass,
  lowerSkill,
  raiseSkill,
  removeClass,
  setLevel,
} from './levels';
import { canAddFeature, featurePools, poolOf } from './featurePools';
import { newCharacter } from './model';
import type { Character, TypedSpell } from './model';
import {
  addSpell,
  addTypedSpell,
  canAddSpell,
  candidates,
  knownSpellSlugs,
  orphanSpells,
  removeSpell,
  spellGroups,
  supremeSpells,
  type SpellGroup,
} from './spells';

function entry(
  slug: string,
  type: EntrySummary['type'],
  details: unknown,
  name = slug,
): EntrySummary {
  return {
    id: slug,
    slug,
    name,
    type,
    summary: '',
    source: 'livro-basico',
    page: 1,
    tags: [],
    details: details as EntrySummary['details'],
  };
}

const skill = (slug: string, name: string, grants?: Grants) =>
  entry(slug, 'skill', { classSlug: 'x', maxLevel: 10, grants }, name);

const heroic = (slug: string, name: string, grants?: Grants) =>
  entry(
    slug,
    'heroic-skill',
    {
      requirements: { classes: [], required: 0, alsoRequires: [], note: null },
      repeatable: true,
      grants,
    },
    name,
  );

const spell = (slug: string, classSlug: string, offensive = false) =>
  entry(slug, 'spell', {
    classSlug,
    mpCost: '10',
    target: 'Uma criatura',
    duration: 'Instantânea',
    offensive,
  });

const ALL: EntrySummary[] = [
  skill('magia-elemental', 'Magia Elemental', {
    spells: { lists: ['elementalista'], perLevel: 1, known: true },
  }),
  skill('imitacao-magica', 'Imitação Mágica', {
    spells: { lists: [], perLevel: 1, base: 2, known: true },
  }),
  skill('forjar-feitico', 'Forjar Feitiço', {
    spells: {
      lists: ['elementalista'],
      perLevel: 1,
      offensiveOnly: true,
      known: false,
    },
  }),
  skill('sem-magia', 'Sem Magia'),
  heroic('feiticos-extras', 'Feitiços Extras', {
    spells: {
      lists: ['elementalista', 'entropista', 'espiritualista'],
      perLevel: 2,
      sameList: true,
      known: true,
    },
  }),
  heroic('dominio-quimerico', 'Domínio Quimérico', {
    spellLimit: { skill: 'imitacao-magica', perTake: 2 },
  }),
  heroic('vulcao', 'Vulcão', { supremeSpell: { classSlug: 'elementalista' } }),
  heroic('ambidestria', 'Ambidestria'),
  // A feature Entry that grants Spells once the character owns it.
  entry(
    'magisferas',
    'feature',
    {
      kind: 'magitech',
      classSlug: 'inventor',
      tier: 3,
      grants: {
        spells: {
          lists: ['elementalista', 'entropista', 'espiritualista'],
          perLevel: 0,
          base: 3,
          atLevels: [20, 40],
          known: false,
        },
      },
    },
    'Magisferas',
  ),
  entry('magicanhao', 'feature', {
    kind: 'magitech',
    classSlug: 'inventor',
    tier: 2,
  }),
  spell('raio', 'elementalista', true),
  spell('geleira', 'elementalista', true),
  spell('voar', 'elementalista'),
  spell('barreira', 'elementalista'),
  spell('acelerar', 'entropista'),
  spell('anomalia', 'entropista'),
  spell('drenar-vigor', 'entropista', true),
  spell('aura', 'espiritualista'),
];

const lookup = (slug: string) => ALL.find((e) => e.slug === slug);
const named = (slug: string) => ({ slug, name: lookup(slug)?.name ?? slug });
const get = (slug: string) => lookup(slug)!;

const TYPED: TypedSpell = {
  mpCost: '10',
  target: 'Uma criatura',
  duration: 'Instantânea',
  offensive: true,
  species: 'beast',
};

function base(): Character {
  return setLevel(newCharacter('c1', '2026-01-01T00:00:00Z'), 50);
}

function withSkill(
  ch: Character,
  classSlug: string,
  skillSlug: string,
  level: number,
): Character {
  let out = ch.classes.some((c) => c.slug === classSlug)
    ? ch
    : addClass(ch, { slug: classSlug, name: classSlug });
  for (let i = 0; i < level; i++) {
    out = raiseSkill(out, classSlug, named(skillSlug), 10);
  }
  return out;
}

function withHeroic(ch: Character, slug: string, takes = 1): Character {
  let out = ch;
  for (let i = 0; i < takes; i++) out = addHeroic(out, named(slug));
  return out;
}

function group(ch: Character, source: string): SpellGroup {
  const found = spellGroups(ch, lookup).find((g) => g.source === source);
  if (!found) throw new Error(`no group ${source}`);
  return found;
}

function pick(ch: Character, source: string, slug: string): Character {
  return addSpell(ch, group(ch, source), get(slug));
}

const slugs = (entries: EntrySummary[]) => entries.map((e) => e.slug);

describe('spell groups', () => {
  it('starts a character with no Spells and no groups', () => {
    const ch = base();
    expect(ch.spells).toEqual([]);
    expect(spellGroups(ch, lookup)).toEqual([]);
  });

  it('gives one Spell per Skill Level of Magia Elemental', () => {
    const ch = withSkill(base(), 'elementalista', 'magia-elemental', 3);
    const groups = spellGroups(ch, lookup);
    expect(groups).toHaveLength(1);
    expect(groups[0]).toMatchObject({
      source: 'magia-elemental',
      label: 'Magia Elemental',
      size: 3,
      picks: [],
      over: 0,
    });
  });

  it('offers only offensive Elementalista Spells to Forjar Feitiço', () => {
    const ch = withSkill(base(), 'forjador', 'forjar-feitico', 2);
    const g = group(ch, 'forjar-feitico');
    expect(g.size).toBe(2);
    expect(slugs(candidates(ch, g, ALL))).toEqual(['raio', 'geleira']);
    expect(canAddSpell(ch, g, get('voar'))).toBe(false);
    expect(canAddSpell(ch, g, get('drenar-vigor'))).toBe(false);
    expect(canAddSpell(ch, g, null)).toBe(false);
  });

  it('orders Class Skills in class order, then Heroic Skills', () => {
    let ch = withHeroic(base(), 'feiticos-extras');
    ch = withSkill(ch, 'quimerista', 'imitacao-magica', 1);
    ch = withSkill(ch, 'quimerista', 'sem-magia', 1);
    ch = withSkill(ch, 'elementalista', 'magia-elemental', 1);
    ch = withHeroic(ch, 'ambidestria');
    expect(spellGroups(ch, lookup).map((g) => g.source)).toEqual([
      'imitacao-magica',
      'magia-elemental',
      'feiticos-extras',
    ]);
  });

  it('makes a Heroic Skill taken twice one group of twice the size', () => {
    const ch = withHeroic(base(), 'feiticos-extras', 2);
    const groups = spellGroups(ch, lookup);
    expect(groups).toHaveLength(1);
    expect(groups[0].size).toBe(4);
  });

  it('raises the Imitação Mágica limit with Domínio Quimérico', () => {
    let ch = withSkill(base(), 'quimerista', 'imitacao-magica', 1);
    expect(group(ch, 'imitacao-magica').size).toBe(3);
    ch = withHeroic(ch, 'dominio-quimerico', 2);
    expect(group(ch, 'imitacao-magica').size).toBe(7);
    expect(spellGroups(ch, lookup)).toHaveLength(1);

    for (let i = 0; i < 7; i++) {
      const g = group(ch, 'imitacao-magica');
      expect(canAddSpell(ch, g, null)).toBe(true);
      ch = addTypedSpell(ch, g, `Sopro ${i}`, TYPED);
    }
    const full = group(ch, 'imitacao-magica');
    expect(canAddSpell(ch, full, null)).toBe(false);
    expect(addTypedSpell(ch, full, 'Demais', TYPED)).toBe(ch);
    expect(ch.spells[0]).toEqual({
      source: 'imitacao-magica',
      slug: null,
      name: 'Sopro 0',
      typed: TYPED,
    });
  });

  it('takes no listed Spell where the Spell is typed, nor the reverse', () => {
    let ch = withSkill(base(), 'quimerista', 'imitacao-magica', 1);
    ch = withSkill(ch, 'elementalista', 'magia-elemental', 1);
    const typedGroup = group(ch, 'imitacao-magica');
    expect(candidates(ch, typedGroup, ALL)).toEqual([]);
    expect(addSpell(ch, typedGroup, get('raio'))).toBe(ch);
    const listed = group(ch, 'magia-elemental');
    expect(addTypedSpell(ch, listed, 'Sopro', TYPED)).toBe(ch);
    expect(addSpell(ch, listed, get('aura'))).toBe(ch);
  });
});

describe('two from the same list (Feitiços Extras)', () => {
  it('refuses a second list after one take has started one', () => {
    let ch = withHeroic(base(), 'feiticos-extras');
    ch = pick(ch, 'feiticos-extras', 'acelerar');
    const g = group(ch, 'feiticos-extras');
    expect(canAddSpell(ch, g, get('raio'))).toBe(false);
    expect(canAddSpell(ch, g, get('anomalia'))).toBe(true);
    ch = pick(ch, 'feiticos-extras', 'anomalia');
    const full = group(ch, 'feiticos-extras');
    expect(full.picks).toHaveLength(2);
    expect(canAddSpell(ch, full, get('drenar-vigor'))).toBe(false);
  });

  it('lets two takes use two lists, but not three', () => {
    let ch = withHeroic(base(), 'feiticos-extras', 2);
    ch = pick(ch, 'feiticos-extras', 'acelerar');
    ch = pick(ch, 'feiticos-extras', 'raio');
    const g = group(ch, 'feiticos-extras');
    expect(canAddSpell(ch, g, get('aura'))).toBe(false);
    expect(canAddSpell(ch, g, get('anomalia'))).toBe(true);
    expect(canAddSpell(ch, g, get('voar'))).toBe(true);
  });
});

describe('changes to what grants the Spells', () => {
  it('keeps every pick when the Skill Level drops (Review Focus 1)', () => {
    let ch = withSkill(base(), 'elementalista', 'magia-elemental', 3);
    for (const slug of ['raio', 'geleira', 'voar']) {
      ch = pick(ch, 'magia-elemental', slug);
    }
    ch = lowerSkill(ch, 'elementalista', 'magia-elemental');
    const g = group(ch, 'magia-elemental');
    expect(g.size).toBe(2);
    expect(g.over).toBe(1);
    expect(g.picks.map((p) => p.slug)).toEqual(['raio', 'geleira', 'voar']);
    expect(canAddSpell(ch, g, get('barreira'))).toBe(false);
    expect(ch.spells).toHaveLength(3);
  });

  it('orphans the picks of a removed Class (Review Focus 2)', () => {
    let ch = withSkill(base(), 'elementalista', 'magia-elemental', 1);
    ch = pick(ch, 'magia-elemental', 'raio');
    expect(knownSpellSlugs(ch, lookup)).toEqual(new Set(['raio']));
    expect(orphanSpells(ch, lookup)).toEqual([]);

    ch = removeClass(ch, 'elementalista');
    expect(spellGroups(ch, lookup)).toEqual([]);
    expect(orphanSpells(ch, lookup).map((p) => p.slug)).toEqual(['raio']);
    expect(knownSpellSlugs(ch, lookup)).toEqual(new Set());
  });

  it('orphans the picks of a removed Heroic Skill', () => {
    let ch = withHeroic(base(), 'feiticos-extras');
    ch = pick(ch, 'feiticos-extras', 'raio');
    ch = removeHeroic(ch, named('feiticos-extras'));
    expect(orphanSpells(ch, lookup).map((p) => p.slug)).toEqual(['raio']);
  });
});

describe('known Spells', () => {
  it('blocks a known Spell in another known group only (Review Focus 4)', () => {
    let ch = withSkill(base(), 'elementalista', 'magia-elemental', 2);
    ch = withSkill(ch, 'forjador', 'forjar-feitico', 1);
    ch = withHeroic(ch, 'feiticos-extras');
    ch = pick(ch, 'magia-elemental', 'raio');

    const own = candidates(ch, group(ch, 'magia-elemental'), ALL);
    expect(slugs(own)).not.toContain('raio');
    const extras = candidates(ch, group(ch, 'feiticos-extras'), ALL);
    expect(slugs(extras)).not.toContain('raio');
    expect(slugs(extras)).toContain('acelerar');
    const forged = candidates(ch, group(ch, 'forjar-feitico'), ALL);
    expect(slugs(forged)).toContain('raio');
  });

  it('does not count an imbued or a typed Spell as a known slug', () => {
    let ch = withSkill(base(), 'forjador', 'forjar-feitico', 1);
    ch = withSkill(ch, 'quimerista', 'imitacao-magica', 1);
    ch = withSkill(ch, 'elementalista', 'magia-elemental', 1);
    ch = pick(ch, 'forjar-feitico', 'raio');
    ch = addTypedSpell(ch, group(ch, 'imitacao-magica'), 'Sopro', TYPED);

    expect(knownSpellSlugs(ch, lookup)).toEqual(new Set());
    const elemental = candidates(ch, group(ch, 'magia-elemental'), ALL);
    expect(slugs(elemental)).toContain('raio');
    expect(
      slugs(candidates(ch, group(ch, 'forjar-feitico'), ALL)),
    ).not.toContain('raio');
  });

  it('does not add the same Spell twice to a group', () => {
    let ch = withSkill(base(), 'forjador', 'forjar-feitico', 2);
    ch = pick(ch, 'forjar-feitico', 'raio');
    expect(pick(ch, 'forjar-feitico', 'raio')).toBe(ch);
  });
});

describe('removing and supreme Spells', () => {
  it('removes a pick by its index and ignores a bad index', () => {
    let ch = withSkill(base(), 'elementalista', 'magia-elemental', 2);
    ch = pick(ch, 'magia-elemental', 'raio');
    ch = pick(ch, 'magia-elemental', 'voar');
    expect(removeSpell(ch, 0).spells.map((p) => p.slug)).toEqual(['voar']);
    expect(removeSpell(ch, 2)).toBe(ch);
    expect(removeSpell(ch, -1)).toBe(ch);
  });

  it('lists Vulcão once it is taken', () => {
    const ch = base();
    expect(supremeSpells(ch, lookup)).toEqual([]);
    const taken = withHeroic(withHeroic(ch, 'ambidestria'), 'vulcao');
    expect(supremeSpells(taken, lookup)).toEqual([
      { slug: 'vulcao', name: 'Vulcão' },
    ]);
    expect(spellGroups(taken, lookup)).toEqual([]);
  });
});

describe('the Magisferas, a feature that grants Spells', () => {
  const owned = (
    ch: Character,
    slug: string | null,
    name = 'Magisferas',
  ): Character => ({
    ...ch,
    features: [
      ...ch.features,
      {
        id: `f${ch.features.length}`,
        kind: 'magitech',
        name,
        description: '',
        slug,
      },
    ],
  });
  const at = (level: number, slug: string | null = 'magisferas') =>
    owned(setLevel(newCharacter('c1', '2026-01-01T00:00:00Z'), level), slug);
  const sizeAt = (level: number) =>
    spellGroups(at(level), lookup).find((g) => g.source === 'magisferas')?.size;

  it('adds no group until the feature is owned', () => {
    const ch = setLevel(newCharacter('c1', '2026-01-01T00:00:00Z'), 50);
    expect(spellGroups(ch, lookup)).toEqual([]);
  });

  it('gives 3 Spells, one more at level 20 and another at 40', () => {
    expect([1, 5, 19].map(sizeAt)).toEqual([3, 3, 3]);
    expect([20, 39].map(sizeAt)).toEqual([4, 4]);
    expect([40, 50].map(sizeAt)).toEqual([5, 5]);
  });

  it('makes the group named after the feature, with its picks and no known Spells', () => {
    const ch = at(20);
    const g = group(ch, 'magisferas');
    expect(g).toMatchObject({
      source: 'magisferas',
      label: 'Magisferas',
      size: 4,
      picks: [],
      over: 0,
    });
    expect(slugs(candidates(ch, g, ALL))).toEqual([
      'raio',
      'geleira',
      'voar',
      'barreira',
      'acelerar',
      'anomalia',
      'drenar-vigor',
      'aura',
    ]);
    const full = ['raio', 'acelerar', 'aura', 'voar'].reduce(
      (c, slug) => pick(c, 'magisferas', slug),
      ch,
    );
    expect(full.spells).toHaveLength(4);
    expect(canAddSpell(full, group(full, 'magisferas'), get('geleira'))).toBe(
      false,
    );
  });

  it('is a group once only, and placed after the Class Skills', () => {
    let ch = withSkill(
      setLevel(base(), 20),
      'elementalista',
      'magia-elemental',
      1,
    );
    ch = withHeroic(ch, 'ambidestria');
    ch = withHeroic(ch, 'feiticos-extras');
    ch = owned(owned(ch, 'magisferas'), 'magisferas');
    expect(spellGroups(ch, lookup).map((g) => g.source)).toEqual([
      'magia-elemental',
      'magisferas',
      'feiticos-extras',
    ]);
  });

  it('ignores a feature typed in by name, a feature without grants, and one gone from the data', () => {
    let ch = at(40, null);
    ch = owned(ch, 'magicanhao', 'Magicanhão');
    ch = owned(ch, 'removido', 'Removido');
    expect(spellGroups(ch, lookup)).toEqual([]);
  });

  it('keeps the picks when the level drops, and says how many to remove', () => {
    let ch = at(40);
    for (const slug of ['raio', 'acelerar', 'aura', 'voar', 'geleira'])
      ch = pick(ch, 'magisferas', slug);
    expect(ch.spells).toHaveLength(5);
    ch = setLevel(ch, 19);
    expect(group(ch, 'magisferas')).toMatchObject({ size: 3, over: 2 });
    expect(ch.spells).toHaveLength(5);
  });

  it('orphans the picks when the feature is removed, and deletes none', () => {
    let ch = pick(at(20), 'magisferas', 'raio');
    ch = { ...ch, features: [] };
    expect(spellGroups(ch, lookup)).toEqual([]);
    expect(orphanSpells(ch, lookup).map((p) => p.slug)).toEqual(['raio']);
  });

  it('are not known Spells: a Heroic Skill requiring one stays unmet', () => {
    const ch = pick(at(20), 'magisferas', 'raio');
    expect(knownSpellSlugs(ch, lookup)).toEqual(new Set());
    const needsRaio: HeroicSkillDetails = {
      requirements: {
        classes: [],
        required: 0,
        alsoRequires: ['raio'],
        note: null,
      },
      repeatable: false,
    };
    expect(requirementsMet(ch, needsRaio, knownSpellSlugs(ch, lookup))).toBe(
      false,
    );
    // The same Spell known through Magia Elemental does satisfy it.
    const known = pick(
      withSkill(ch, 'elementalista', 'magia-elemental', 1),
      'magia-elemental',
      'raio',
    );
    expect(
      requirementsMet(known, needsRaio, knownSpellSlugs(known, lookup)),
    ).toBe(true);
  });
});

describe('from Engenhocas to the Magisferas', () => {
  const engenhocas = entry(
    'engenhocas',
    'skill',
    {
      classSlug: 'inventor',
      maxLevel: 5,
      grants: {
        features: [
          {
            kinds: ['alchemy', 'infusion', 'magitech'],
            perLevel: 1,
            tiered: true,
          },
        ],
      },
    },
    'Engenhocas',
  );
  const tecno = (slug: string, tier: 1 | 2 | 3, name: string) =>
    entry(
      slug,
      'feature',
      { kind: 'magitech', classSlug: 'inventor', tier },
      name,
    );
  const sobreposicao = tecno(
    'sobreposicao-tecnomagica',
    1,
    'Sobreposição Tecnomágica',
  );
  const magicanhao = tecno('magicanhao', 2, 'Magicanhão');
  const magisferas = ALL.find((e) => e.slug === 'magisferas')!;
  const index = [engenhocas, sobreposicao, magicanhao, magisferas, ...ALL];
  const find = (slug: string) => index.find((e) => e.slug === slug);

  it('takes Tecnomagia 1, 2 and 3 in order with Engenhocas NP 3, then has the group', () => {
    let ch = withSkill(setLevel(base(), 5), 'inventor', 'engenhocas', 3);
    const take = (feature: EntrySummary) => {
      const pool = poolOf('magitech', featurePools(ch, find, index));
      expect(canAddFeature(ch, 'magitech', feature, pool)).toEqual({
        ok: true,
      });
      ch = {
        ...ch,
        features: [
          ...ch.features,
          {
            id: feature.slug,
            kind: 'magitech',
            name: feature.name,
            description: '',
            slug: feature.slug,
          },
        ],
      };
    };
    // The tier above is refused until the one below is owned.
    const pool = () => poolOf('magitech', featurePools(ch, find, index));
    expect(canAddFeature(ch, 'magitech', magisferas, pool()).ok).toBe(false);
    expect(spellGroups(ch, find)).toEqual([]);
    take(sobreposicao);
    expect(canAddFeature(ch, 'magitech', magisferas, pool()).ok).toBe(false);
    take(magicanhao);
    expect(spellGroups(ch, find)).toEqual([]);
    take(magisferas);

    expect(pool()).toMatchObject({ size: 3, count: 3 });
    expect(group(setLevel(ch, 20), 'magisferas').size).toBe(4);
    expect(
      spellGroups(ch, find).map((g) => [g.label, g.picks.length, g.size]),
    ).toEqual([['Magisferas', 0, 3]]);
  });
});

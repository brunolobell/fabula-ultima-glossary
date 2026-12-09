import { describe, expect, it } from 'vitest';
import type { EntrySummary, FeatureGrant } from '../../api/types';
import {
  campActivityLimit,
  type CharacterFeature,
  type FeatureKind,
} from '../features';
import {
  canAddFeature,
  featureCandidates,
  featurePools,
  kindsWithEntries,
  openedFeatures,
  poolOf,
  suggestedEntry,
} from './featurePools';
import { newCharacter, type Character } from './model';

const entry = (
  slug: string,
  type: EntrySummary['type'],
  details: unknown,
  name = slug,
): EntrySummary => ({
  id: slug,
  slug,
  name,
  type,
  summary: '',
  source: 'livro-basico',
  page: 1,
  tags: [],
  details: details as EntrySummary['details'],
});

const grantingSkill = (
  slug: string,
  name: string,
  ...features: FeatureGrant[]
) =>
  entry(
    slug,
    'skill',
    { classSlug: 'c', maxLevel: 10, grants: { features } },
    name,
  );

const option = (
  slug: string,
  kind: FeatureKind,
  tier?: 1 | 2 | 3,
  name = slug,
) =>
  entry(slug, 'feature', { kind, classSlug: 'c', ...(tier && { tier }) }, name);

const danca = grantingSkill('danca', 'Dança', {
  kinds: ['dance'],
  perLevel: 1,
});
const simbolismo = grantingSkill('simbolismo', 'Simbolismo', {
  kinds: ['symbol'],
  perLevel: 2,
});
const magicanto = grantingSkill('magicanto', 'Magicanto', {
  kinds: ['key', 'tone'],
  perLevel: 1,
  base: 1,
  atLeastOne: ['key', 'tone'],
});
const veiculo = grantingSkill(
  'veiculo-pessoal',
  'Veículo Pessoal',
  { kinds: ['vehicle'], perLevel: 0, base: 1 },
  {
    kinds: ['armor-module', 'weapon-module', 'support-module'],
    perLevel: 2,
    base: 1,
    repeatable: ['weapon-module'],
  },
);
const engenhocas = grantingSkill('engenhocas', 'Engenhocas', {
  kinds: ['alchemy', 'infusion', 'magitech'],
  perLevel: 1,
  tiered: true,
});

const ENTRIES: EntrySummary[] = [
  danca,
  simbolismo,
  magicanto,
  veiculo,
  engenhocas,
  option('anjo', 'dance', undefined, 'Dança do Anjo'),
  option('leao', 'dance', undefined, 'Dança do Leão'),
  option('fenix', 'dance', undefined, 'Dança da Fênix'),
  option('amarras', 'symbol'),
  option('chama', 'key'),
  option('geada', 'key'),
  option('agitado', 'tone'),
  option('mecha', 'vehicle'),
  option('modulo-escudo', 'weapon-module'),
  option('modulo-aereo', 'support-module'),
  option('alquimia-1', 'alchemy', 1),
  option('alquimia-2', 'alchemy', 2),
  option('alquimia-3', 'alchemy', 3),
  option('infusao-1', 'infusion', 1),
  option('infusao-2', 'infusion', 2),
  option('colheita', 'camp-activity'),
  option('vigia', 'camp-activity'),
  option('hidra', 'arcanum'),
  option('aero-explosao', 'invocation', 1, 'Aero Explosão'),
  option('hidro-praga', 'invocation', 2, 'Hidro Praga'),
  option('brisa', 'invocation', 3, 'Brisa'),
  option('congelamento', 'invocation', 3, 'Congelamento'),
  option('causar-dano', 'cookbook', undefined, 'Causar dano'),
  option('recuperar-pv', 'cookbook', undefined, 'Recuperar PV'),
];
const lookup = (slug: string) => ENTRIES.find((e) => e.slug === slug);
const byslug = (slug: string) => lookup(slug)!;

let ids = 0;
const typed = (
  kind: FeatureKind,
  name = 'Escrita',
  slug: string | null = null,
): CharacterFeature => ({
  id: `f${++ids}`,
  kind,
  name,
  description: '',
  slug,
});
const linked = (slug: string): CharacterFeature => {
  const found = byslug(slug);
  return typed((found.details as { kind: FeatureKind }).kind, found.name, slug);
};

/** A character holding `skills` (slug and level) with these features. */
const holding = (
  skills: Record<string, number>,
  ...features: CharacterFeature[]
): Character => ({
  ...newCharacter('a', '2026-01-01T00:00:00.000Z'),
  classes: [
    {
      slug: 'c',
      name: 'C',
      benefit: null,
      skills: Object.entries(skills).map(([slug, level]) => ({
        slug,
        name: slug,
        level,
      })),
    },
  ],
  features,
});

const pools = (ch: Character) => featurePools(ch, lookup, ENTRIES);
const pool = (ch: Character, kind: FeatureKind) => poolOf(kind, pools(ch));
const check = (ch: Character, kind: FeatureKind, slug: string | null) =>
  canAddFeature(ch, kind, slug ? byslug(slug) : null, pool(ch, kind));
const offered = (ch: Character, kind: FeatureKind) =>
  featureCandidates(ch, kind, ENTRIES, pool(ch, kind)).map((e) => e.slug);

describe('pool sizes', () => {
  it('Dança NP 3 gives 3, counting typed and linked picks', () => {
    const ch = holding({ danca: 3 }, linked('anjo'), typed('dance'));
    expect(pool(ch, 'dance')).toMatchObject({
      source: 'danca',
      label: 'Dança',
      kinds: ['dance'],
      size: 3,
      count: 2,
      over: 0,
      missing: [],
    });
  });

  it('Simbolismo NP 2 gives 4', () => {
    expect(pool(holding({ simbolismo: 2 }), 'symbol')?.size).toBe(4);
  });

  it('Veículo Pessoal NP 2 gives 1 Estrutura and 5 modules', () => {
    const ch = holding({ 'veiculo-pessoal': 2 });
    expect(pool(ch, 'vehicle')?.size).toBe(1);
    expect(pool(ch, 'weapon-module')?.size).toBe(5);
    expect(pool(ch, 'support-module')).toEqual(pool(ch, 'armor-module'));
  });

  it('lists the held grants in Class order, then camp, then the unheld', () => {
    expect(
      pools(holding({ simbolismo: 1, danca: 1 })).map((p) => [
        p.source,
        p.size,
      ]),
    ).toEqual([
      ['simbolismo', 2],
      ['danca', 1],
      ['camp-activity', 2],
      ['magicanto', 0],
      ['veiculo-pessoal', 0],
      ['veiculo-pessoal', 0],
      ['engenhocas', 0],
    ]);
  });

  it('does not limit a kind with Entries that no Skill grants', () => {
    const ch = holding({}, linked('hidra'));
    expect(pool(ch, 'arcanum')).toBeNull();
    expect(pool(ch, 'garden')).toBeNull();
    expect(check(ch, 'arcanum', null)).toEqual({ ok: true });
  });

  it('has no camp pool while that kind has no Entries', () => {
    const none = ENTRIES.filter((e) => !['colheita', 'vigia'].includes(e.slug));
    expect(
      poolOf('camp-activity', featurePools(holding({}), lookup, none)),
    ).toBeNull();
  });
});

describe('limits', () => {
  it('refuses a pick on a full pool, typed or linked', () => {
    const ch = holding({ danca: 1 }, linked('anjo'));
    const full = {
      ok: false,
      reason: 'O Poder Dança não tem vagas (1 de 1).',
    };
    expect(check(ch, 'dance', 'leao')).toEqual(full);
    expect(check(ch, 'dance', null)).toEqual(full);
  });

  it('asks for the Poder when none is held', () => {
    expect(check(holding({}), 'dance', null)).toEqual({
      ok: false,
      reason: 'Adquira o Poder Dança para escolher Dança.',
    });
    expect(check(holding({}), 'tone', null)).toEqual({
      ok: false,
      reason: 'Adquira o Poder Magicanto para escolher Escala ou Tom.',
    });
  });

  it('keeps the picks of a lowered Skill Level, over by 1', () => {
    const ch = holding({ danca: 1 }, linked('anjo'), typed('dance'));
    expect(pool(ch, 'dance')).toMatchObject({ size: 1, count: 2, over: 1 });
    expect(ch.features).toHaveLength(2);
  });

  it('puts every pick over once the Class is removed', () => {
    const ch = {
      ...holding({}, linked('anjo'), typed('dance')),
      classes: [],
    };
    expect(pool(ch, 'dance')).toMatchObject({ size: 0, count: 2, over: 2 });
  });

  it('does not offer or accept an Entry already owned', () => {
    const ch = holding({ danca: 3 }, linked('anjo'));
    expect(offered(ch, 'dance')).toEqual(['fenix', 'leao']);
    expect(check(ch, 'dance', 'anjo')).toEqual({
      ok: false,
      reason: 'O personagem já tem Dança do Anjo.',
    });
  });

  it('lets a repeatable module be owned twice', () => {
    const ch = holding({ 'veiculo-pessoal': 2 }, linked('modulo-escudo'));
    expect(offered(ch, 'weapon-module')).toEqual(['modulo-escudo']);
    expect(check(ch, 'weapon-module', 'modulo-escudo')).toEqual({ ok: true });
    const support = holding({ 'veiculo-pessoal': 2 }, linked('modulo-aereo'));
    expect(offered(support, 'support-module')).toEqual([]);
  });
});

describe('Magicanto: a pool that needs one of each', () => {
  it('NP 1 gives 2, and keeps the last slot for the missing kind', () => {
    const empty = holding({ magicanto: 1 });
    expect(pool(empty, 'key')).toMatchObject({
      size: 2,
      missing: ['key', 'tone'],
    });
    expect(check(empty, 'key', 'chama')).toEqual({ ok: true });

    const one = holding({ magicanto: 1 }, linked('chama'));
    expect(pool(one, 'key')?.missing).toEqual(['tone']);
    expect(check(one, 'key', 'geada')).toEqual({
      ok: false,
      reason: 'A vaga que resta é para: Tom.',
    });
    expect(check(one, 'tone', 'agitado')).toEqual({ ok: true });
  });

  it('frees the other slots once there is one of each', () => {
    const ch = holding({ magicanto: 2 }, linked('chama'), linked('agitado'));
    expect(pool(ch, 'key')).toMatchObject({ count: 2, size: 3, missing: [] });
    expect(check(ch, 'key', 'geada')).toEqual({ ok: true });
  });
});

describe('Engenhocas: one tier step per Skill Level', () => {
  it('NP 2 gives two steps', () => {
    const ch = holding({ engenhocas: 2 }, linked('alquimia-1'));
    expect(pool(ch, 'infusion')).toMatchObject({ size: 2, count: 1 });
    expect(offered(ch, 'alchemy')).toEqual(['alquimia-2']);
    expect(check(ch, 'alchemy', 'alquimia-2')).toEqual({ ok: true });
    const two = holding(
      { engenhocas: 2 },
      linked('alquimia-1'),
      linked('alquimia-2'),
    );
    expect(check(two, 'alchemy', 'alquimia-3').ok).toBe(false);
  });

  it('refuses a tier without the previous one of the same kind', () => {
    const ch = holding({ engenhocas: 2 }, linked('alquimia-1'));
    expect(offered(ch, 'infusion')).toEqual(['infusao-1']);
    expect(check(ch, 'infusion', 'infusao-2')).toEqual({
      ok: false,
      reason: 'Antes, é preciso ter a opção básica de Infusão.',
    });
  });

  it('checks the tier itself, not how many are owned', () => {
    // The básica was removed and the superior kept.
    const ch = holding({ engenhocas: 3 }, linked('alquimia-3'));
    expect(check(ch, 'alchemy', 'alquimia-2').ok).toBe(false);
  });
});

describe('Atividades de acampamento', () => {
  it('is 2 per character, 3 with the Peculiaridade Irmãozão', () => {
    const two = holding({}, linked('colheita'), typed('camp-activity'));
    expect(campActivityLimit(two)).toBe(2);
    expect(pool(two, 'camp-activity')).toMatchObject({
      source: 'camp-activity',
      label: 'Atividades de acampamento',
      grant: null,
      size: 2,
      count: 2,
    });
    expect(check(two, 'camp-activity', 'vigia')).toEqual({
      ok: false,
      reason:
        'O personagem já tem 2 de 2 atividades de acampamento. A Peculiaridade Irmãozão dá mais uma.',
    });

    const big = {
      ...two,
      features: [...two.features, typed('peculiarity', 'Irmãozão', 'irmaozao')],
    };
    expect(campActivityLimit(big)).toBe(3);
    expect(check(big, 'camp-activity', 'vigia')).toEqual({ ok: true });
  });
});

describe('Invocações: opened by the NP, nothing picked', () => {
  const names = (skills: Record<string, number>) =>
    openedFeatures(holding(skills), ENTRIES).map((o) => ({
      kind: o.kind.id,
      np: o.np,
      options: o.options.map((e) => e.name),
    }));

  it('lists nothing without the Poder Invocação', () => {
    expect(names({})).toEqual([]);
    expect(names({ danca: 3 })).toEqual([]);
  });

  it('NP 1 opens the Explosões', () => {
    expect(names({ invocacao: 1 })).toEqual([
      { kind: 'invocation', np: 1, options: ['Aero Explosão'] },
    ]);
  });

  it('NP 2 adds the Pragas and NP 3 all of them, in NP then name order', () => {
    expect(names({ invocacao: 2 })[0].options).toEqual([
      'Aero Explosão',
      'Hidro Praga',
    ]);
    expect(names({ invocacao: 3 })[0].options).toEqual([
      'Aero Explosão',
      'Hidro Praga',
      'Brisa',
      'Congelamento',
    ]);
  });

  it('reads the NP from details.tier, not from the name', () => {
    const odd = [option('nome-estranho', 'invocation', 1, 'Sem Sufixo')];
    const ch = holding({ invocacao: 1 });
    expect(openedFeatures(ch, odd)[0].options.map((e) => e.name)).toEqual([
      'Sem Sufixo',
    ]);
    const none = [option('sem-tier', 'invocation', undefined, 'Aero Explosão')];
    expect(openedFeatures(ch, none)[0].options).toEqual([]);
  });

  it('does not apply the tier chain to them when editing or adding', () => {
    const ch = holding({ invocacao: 3 }, typed('invocation', 'Brisa'));
    const names = featureCandidates(ch, 'invocation', ENTRIES, null).map(
      (e) => e.name,
    );
    expect(names).toContain('Hidro Praga');
    expect(
      canAddFeature(ch, 'invocation', byslug('hidro-praga'), null),
    ).toEqual({ ok: true });
  });

  it('is not a pool: a held Invocação counts against nothing', () => {
    const ch = holding({ invocacao: 1 }, typed('invocation', 'Brisa'));
    expect(poolOf('invocation', featurePools(ch, lookup, ENTRIES))).toBeNull();
  });
});

describe('kindsWithEntries and suggestedEntry', () => {
  it('names the kinds that have Entries', () => {
    const kinds = kindsWithEntries(ENTRIES);
    expect(kinds.has('dance')).toBe(true);
    expect(kinds.has('garden')).toBe(false);
  });

  it('matches a typed name ignoring case, accents and outer spaces', () => {
    expect(
      suggestedEntry(typed('dance', '  danca do LEAO '), ENTRIES)?.slug,
    ).toBe('leao');
  });

  it('suggests nothing when linked, of another kind or ambiguous', () => {
    expect(suggestedEntry(linked('leao'), ENTRIES)).toBeNull();
    expect(
      suggestedEntry(typed('symbol', 'Dança do Leão'), ENTRIES),
    ).toBeNull();
    expect(suggestedEntry(typed('dance', 'Dança do Lobo'), ENTRIES)).toBeNull();
    const twice = [
      ...ENTRIES,
      option('leao-2', 'dance', undefined, 'Dança do Leão'),
    ];
    expect(suggestedEntry(typed('dance', 'Dança do Leão'), twice)).toBeNull();
  });
});

describe('Gourmet recipes: no pool, and an effect may come twice', () => {
  const recipe = (slug: string): CharacterFeature => ({
    ...linked(slug),
    flavors: ['sweet', 'umami'],
    choice: 'Fogo',
  });

  it('is not a pool: a kind no Skill grants has no limit', () => {
    const ch = holding({}, recipe('causar-dano'));
    expect(pool(ch, 'cookbook')).toBeNull();
    expect(pool(ch, 'ingredient')).toBeNull();
  });

  it('offers every effect again, because a choice tells two recipes apart', () => {
    const ch = holding({}, recipe('causar-dano'));
    expect(
      featureCandidates(ch, 'cookbook', ENTRIES, null).map((e) => e.slug),
    ).toEqual(['causar-dano', 'recuperar-pv']);
    expect(check(ch, 'cookbook', 'causar-dano')).toEqual({ ok: true });
  });

  it('does not suggest linking a typed recipe: it has no pair or choice', () => {
    expect(
      suggestedEntry(typed('cookbook', 'Causar dano'), ENTRIES),
    ).toBeNull();
  });
});

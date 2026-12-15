import { describe, expect, it } from 'vitest';
import type { ClassDetails, EntrySummary } from '../../api/types';
import type { Character, ClassPick, Die } from './model';
import { newCharacter } from './model';
import {
  ATTRIBUTE_LABEL,
  BASE_SETS,
  classBenefits,
  computeStats,
  currentDice,
  currentValue,
  diceFitLevel,
  effectiveAffinity,
  inCrisis,
  isAllowedBaseSet,
} from './stats';
import { addClass, removeClass } from './levels';

const T = '2026-01-01T00:00:00.000Z';

function details(traits: ClassDetails['traits'], hpOrMp?: true): ClassDetails {
  return {
    otherNames: [],
    freeBenefits: [],
    traits,
    ...(hpOrMp ? { hpOrMp } : {}),
    quote: null,
  };
}

const CLASSES: Record<string, ClassDetails> = {
  guardiao: details(['hp', 'armor', 'shield']),
  dancarino: details(['hp', 'mp'], true),
  inventor: details(['ip']),
};
const lookup = (slug: string) => CLASSES[slug];

function pick(
  slug: string,
  name: string,
  level: number,
  benefit: ClassPick['benefit'] = null,
): ClassPick {
  return {
    slug,
    name,
    benefit,
    skills: level > 0 ? [{ slug: `${slug}-s`, name: 's', level }] : [],
  };
}

function char(over: Partial<Character> = {}): Character {
  return { ...newCharacter('x', T), ...over };
}

describe('attribute constants', () => {
  it('labels the four Attributes', () => {
    expect(ATTRIBUTE_LABEL).toEqual({
      des: 'DES',
      vig: 'VIG',
      ast: 'AST',
      von: 'VON',
    });
  });

  it('accepts the three base sets in any order and nothing else', () => {
    expect(BASE_SETS).toHaveLength(3);
    expect(isAllowedBaseSet({ des: 10, vig: 6, ast: 8, von: 8 })).toBe(true);
    expect(isAllowedBaseSet({ des: 6, vig: 10, ast: 6, von: 10 })).toBe(true);
    expect(isAllowedBaseSet({ des: 8, vig: 8, ast: 8, von: 8 })).toBe(true);
    expect(isAllowedBaseSet({ des: 12, vig: 8, ast: 8, von: 8 })).toBe(false);
    expect(isAllowedBaseSet({ des: 10, vig: 10, ast: 10, von: 6 })).toBe(false);
  });
});

describe('currentDice', () => {
  it('is the base dice with nothing on', () => {
    const ch = char({ attributes: { des: 10, vig: 8, ast: 8, von: 6 } });
    expect(currentDice(ch)).toEqual({ des: 10, vig: 8, ast: 8, von: 6 });
  });

  it.each([
    ['abalado', { des: 10, vig: 10, ast: 10, von: 8 }],
    ['atordoado', { des: 10, vig: 10, ast: 8, von: 10 }],
    ['enfurecido', { des: 8, vig: 10, ast: 8, von: 10 }],
    ['envenenado', { des: 10, vig: 8, ast: 10, von: 8 }],
    ['fraco', { des: 10, vig: 8, ast: 10, von: 10 }],
    ['lento', { des: 8, vig: 10, ast: 10, von: 10 }],
  ] as const)('lowers the dice of %s by one step', (id, expected) => {
    const ch = char({
      attributes: { des: 10, vig: 10, ast: 10, von: 10 },
      conditions: [id],
    });
    expect(currentDice(ch)).toEqual(expected);
  });

  it('stacks Conditions and stops at d6', () => {
    const low = char({
      attributes: { des: 6, vig: 8, ast: 8, von: 8 },
      conditions: ['lento', 'enfurecido'],
    });
    expect(currentDice(low).des).toBe(6);
    const stacked = char({
      attributes: { des: 10, vig: 8, ast: 8, von: 8 },
      conditions: ['lento', 'enfurecido'],
    });
    expect(currentDice(stacked).des).toBe(6);
  });

  it('lets an increase cancel a Condition, and stops at d12', () => {
    const even = char({ increased: ['des'], conditions: ['lento'] });
    expect(currentDice(even).des).toBe(8);
    const top = char({
      attributes: { des: 8, vig: 8, ast: 12, von: 8 },
      increased: ['ast'],
    });
    expect(currentDice(top).ast).toBe(12);
  });

  it('applies the increase and the decrease of an Attribute', () => {
    const ch = char({ increased: ['des', 'vig'], decreased: ['vig', 'von'] });
    expect(currentDice(ch)).toEqual({ des: 10, vig: 8, ast: 8, von: 6 });
  });

  it('clamps after adding every step, not between them', () => {
    const ch = char({
      attributes: { des: 12, vig: 8, ast: 8, von: 8 },
      increased: ['des'],
      conditions: ['lento'],
    });
    expect(currentDice(ch).des).toBe(12);
  });

  it('does not mutate the base attributes', () => {
    const ch = char({ conditions: ['fraco'] });
    currentDice(ch);
    expect(ch.attributes.vig).toBe(8);
  });
});

describe('diceFitLevel', () => {
  const fits = (
    level: number,
    des: Die,
    vig: Die,
    ast: Die,
    von: Die,
  ): boolean =>
    diceFitLevel(char({ level, attributes: { des, vig, ast, von } }));

  it('wants a starting set below level 20', () => {
    expect(fits(5, 8, 8, 8, 8)).toBe(true);
    expect(fits(19, 6, 10, 8, 8)).toBe(true);
    expect(fits(5, 12, 8, 6, 6)).toBe(false);
    expect(fits(19, 10, 8, 8, 8)).toBe(false);
  });

  it('wants sizes adding to 34 from level 20', () => {
    expect(fits(20, 10, 8, 8, 8)).toBe(true);
    expect(fits(39, 12, 10, 6, 6)).toBe(true);
    expect(fits(20, 8, 8, 8, 8)).toBe(false);
    expect(fits(39, 10, 10, 8, 8)).toBe(false);
  });

  it('wants sizes adding to 36 from level 40', () => {
    expect(fits(40, 10, 10, 8, 8)).toBe(true);
    expect(fits(50, 12, 10, 8, 6)).toBe(true);
    expect(fits(40, 10, 8, 8, 8)).toBe(false);
  });

  it('reads the base dice, not the current ones', () => {
    expect(diceFitLevel(char({ conditions: ['lento'] }))).toBe(true);
  });
});

describe('effectiveAffinity', () => {
  it.each([
    [undefined, true, 'RS'],
    ['VU', true, undefined],
    ['RS', true, 'RS'],
    ['IM', true, 'IM'],
    ['AB', true, 'AB'],
    [undefined, false, undefined],
    ['VU', false, 'VU'],
    ['RS', false, 'RS'],
    ['IM', false, 'IM'],
    ['AB', false, 'AB'],
  ] as const)('shows %s with Guarda %s as %s', (code, guard, shown) => {
    expect(effectiveAffinity(code, guard)).toBe(shown);
  });
});

describe('classBenefits', () => {
  it('gives +5 PV for a Class with the hp trait', () => {
    const ch = char({ classes: [pick('guardiao', 'Guardião', 1)] });
    expect(classBenefits(ch, lookup)).toEqual({
      pv: 5,
      pm: 0,
      pi: 0,
      pending: [],
    });
  });

  it('gives the benefits of a Class at level 0, and drops them when it is removed', () => {
    const ch = addClass(char(), { slug: 'guardiao', name: 'Guardião' });
    expect(classBenefits(ch, lookup)).toEqual({
      pv: 5,
      pm: 0,
      pi: 0,
      pending: [],
    });
    expect(classBenefits(removeClass(ch, 'guardiao'), lookup)).toEqual({
      pv: 0,
      pm: 0,
      pi: 0,
      pending: [],
    });
  });

  it('applies the hpOrMp choice made on adding, and goes pending without one', () => {
    const dancer = { slug: 'dancarino', name: 'Dançarino' };
    const chosen = addClass(char(), dancer, 'mp');
    expect(classBenefits(chosen, lookup)).toMatchObject({ pv: 0, pm: 5 });
    const gone = removeClass(chosen, 'dancarino');
    expect(classBenefits(gone, lookup)).toMatchObject({ pm: 0, pending: [] });
    const again = addClass(gone, dancer);
    expect(classBenefits(again, lookup)).toMatchObject({
      pm: 0,
      pending: ['Dançarino'],
    });
  });

  it('keeps an unchosen hpOrMp benefit pending', () => {
    const ch = char({ classes: [pick('dancarino', 'Dançarino', 1)] });
    expect(classBenefits(ch, lookup)).toEqual({
      pv: 0,
      pm: 0,
      pi: 0,
      pending: ['Dançarino'],
    });
  });

  it('gives the chosen one of PV or PM for hpOrMp', () => {
    const mp = char({ classes: [pick('dancarino', 'Dançarino', 1, 'mp')] });
    expect(classBenefits(mp, lookup)).toMatchObject({ pv: 0, pm: 5 });
    const hp = char({ classes: [pick('dancarino', 'Dançarino', 1, 'hp')] });
    expect(classBenefits(hp, lookup)).toMatchObject({ pv: 5, pm: 0 });
  });

  it('lists a level 0 hpOrMp Class as pending', () => {
    const ch = char({ classes: [pick('dancarino', 'Dançarino', 0)] });
    expect(classBenefits(ch, lookup).pending).toEqual(['Dançarino']);
  });

  it('adds +2 PI per ip Class and sums across Classes', () => {
    const ch = char({
      classes: [
        pick('inventor', 'Inventor', 2),
        pick('guardiao', 'Guardião', 3),
      ],
    });
    expect(classBenefits(ch, lookup)).toEqual({
      pv: 5,
      pm: 0,
      pi: 2,
      pending: [],
    });
  });

  it('ignores a Class the lookup does not know', () => {
    const ch = char({ classes: [pick('sumiu', 'Sumiu', 2)] });
    expect(classBenefits(ch, lookup)).toEqual({
      pv: 0,
      pm: 0,
      pi: 0,
      pending: [],
    });
  });
});

describe('computeStats', () => {
  it('computes a level 5 character with d8 everywhere', () => {
    expect(computeStats(char(), lookup)).toEqual({
      pv: 45,
      pm: 45,
      pi: 6,
      crise: 22,
      defesa: 8,
      defesaMagica: 8,
      iniciativa: 0,
    });
  });

  it('adds Class benefits', () => {
    const ch = char({
      classes: [
        pick('guardiao', 'Guardião', 1),
        pick('inventor', 'Inventor', 1),
        pick('dancarino', 'Dançarino', 1, 'mp'),
      ],
    });
    const s = computeStats(ch, lookup);
    expect(s.pv).toBe(50);
    expect(s.pm).toBe(50);
    expect(s.pi).toBe(8);
  });

  it('adds Adjustments and derives Crise from the total PV', () => {
    const ch = char({
      adjustments: [
        { stat: 'pv', value: 3, note: '' },
        { stat: 'pv', value: 1, note: '' },
        { stat: 'pm', value: -2, note: '' },
        { stat: 'pi', value: 1, note: '' },
        { stat: 'defesa', value: 1, note: '' },
        { stat: 'defesaMagica', value: 2, note: '' },
        { stat: 'iniciativa', value: 4, note: '' },
      ],
    });
    expect(computeStats(ch, lookup)).toEqual({
      pv: 49,
      pm: 43,
      pi: 7,
      crise: 24,
      defesa: 9,
      defesaMagica: 10,
      iniciativa: 4,
    });
  });

  it('keeps maximum PV and PM when Conditions lower VIG and VON', () => {
    const ch = char({
      conditions: ['fraco', 'envenenado'],
      decreased: ['vig', 'von'],
    });
    const s = computeStats(ch, lookup);
    expect(s.pv).toBe(45);
    expect(s.pm).toBe(45);
    expect(s.crise).toBe(22);
    expect(currentValue(ch, 'pv', s)).toBe(45);
    expect(currentValue(ch, 'pm', s)).toBe(45);
  });

  it('keeps maximum PV and PM when VIG and VON are increased', () => {
    const s = computeStats(char({ increased: ['vig', 'von'] }), lookup);
    expect(s.pv).toBe(45);
    expect(s.pm).toBe(45);
  });

  it('lowers Defesa with DES and Def.M with AST', () => {
    const slow = computeStats(char({ conditions: ['lento'] }), lookup);
    expect(slow.defesa).toBe(6);
    expect(slow.defesaMagica).toBe(8);
    const dazed = computeStats(char({ conditions: ['atordoado'] }), lookup);
    expect(dazed.defesa).toBe(8);
    expect(dazed.defesaMagica).toBe(6);
  });
});

describe('current values', () => {
  const stats = computeStats(
    char({ attributes: { des: 8, vig: 8, ast: 8, von: 8 } }),
    lookup,
  );

  it('is the maximum while nothing is stored', () => {
    expect(stats.pv).toBe(45);
    expect(currentValue(char(), 'pv', stats)).toBe(45);
    expect(currentValue(char(), 'pm', stats)).toBe(stats.pm);
    expect(currentValue(char(), 'pi', stats)).toBe(6);
  });

  it('keeps a stored value in range without changing what is stored', () => {
    const ch = char({ current: { pv: 50, pm: -3, pi: 4 } });
    expect(currentValue(ch, 'pv', stats)).toBe(45);
    expect(currentValue(ch, 'pm', stats)).toBe(0);
    expect(currentValue(ch, 'pi', stats)).toBe(4);
    expect(ch.current).toEqual({ pv: 50, pm: -3, pi: 4 });
  });

  it('is in Crisis at half the maximum PV or less', () => {
    expect(stats.crise).toBe(22);
    const at = (pv: number) => char({ current: { pv, pm: null, pi: null } });
    expect(inCrisis(at(22), stats)).toBe(true);
    expect(inCrisis(at(23), stats)).toBe(false);
    expect(inCrisis(char(), stats)).toBe(false);
  });
});

describe('computeStats with equipment', () => {
  const entry = (slug: string, details: object) =>
    ({ slug, name: slug, type: 'equipment', details }) as EntrySummary;
  const ITEMS: Record<string, EntrySummary> = {
    tunica: entry('tunica', {
      kind: 'armor',
      defense: 'Dado de DES +1',
      magicDefense: 'Dado de AST +2',
      initiative: -1,
    }),
    placas: entry('placas', {
      kind: 'armor',
      defense: '12',
      magicDefense: 'dado de AST',
    }),
    escudo: entry('escudo', {
      kind: 'shield',
      defense: '+2',
      magicDefense: '+2',
    }),
  };
  const items = (slug: string) => ITEMS[slug];

  function dressed(armor: string, patch: Partial<Character> = {}): Character {
    return {
      ...newCharacter('a', T),
      equipment: {
        items: [
          { id: 'a', slug: armor, name: armor },
          { id: 'e', slug: 'escudo', name: 'escudo' },
        ],
        slots: {
          mainHand: null,
          offHand: 'e',
          armor: 'a',
          accessory: null,
        },
      },
      ...patch,
    };
  }

  it('adds the initial offsets of PV, PM and PI to the adjustments', () => {
    const base = computeStats(dressed('tunica'), lookup, items);
    const ch = dressed('tunica', {
      initial: { pv: 5, pm: -2, pi: 1, bonds: 6 },
      adjustments: [{ stat: 'pv', value: 3, note: '' }],
    });
    const stats = computeStats(ch, lookup, items);
    expect(stats.pv).toBe(base.pv + 8);
    expect(stats.pm).toBe(base.pm - 2);
    expect(stats.pi).toBe(base.pi + 1);
    expect(stats.crise).toBe(Math.floor(stats.pv / 2));
    expect(stats.defesa).toBe(base.defesa);
  });

  it('uses the current die, the shield and the adjustments', () => {
    const ch = dressed('tunica', {
      attributes: { des: 10, vig: 8, ast: 8, von: 6 },
      decreased: ['des'],
      adjustments: [{ stat: 'defesa', value: 1, note: '' }],
    });
    expect(computeStats(ch, lookup, items)).toMatchObject({
      defesa: 8 + 1 + 2 + 1,
      defesaMagica: 8 + 2 + 2,
      iniciativa: -1,
    });
  });

  it('lets a plain number replace the die', () => {
    expect(computeStats(dressed('placas'), lookup, items)).toMatchObject({
      defesa: 14,
      defesaMagica: 10,
    });
  });

  it('is unchanged without the equipment lookup', () => {
    expect(computeStats(dressed('placas'), lookup)).toMatchObject({
      defesa: 8,
      defesaMagica: 8,
      iniciativa: 0,
    });
  });
});

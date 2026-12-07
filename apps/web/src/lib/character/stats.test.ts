import { describe, expect, it } from 'vitest';
import type { ClassDetails } from '../../api/types';
import type { Character, ClassPick } from './model';
import { newCharacter } from './model';
import {
  ATTRIBUTE_LABEL,
  BASE_SETS,
  canRaise,
  classBenefits,
  computeStats,
  currentDice,
  currentValue,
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

describe('currentDice and canRaise', () => {
  it('ignores a raise below its level', () => {
    const ch = char({ level: 19, raises: { 20: 'vig', 40: null } });
    expect(currentDice(ch).vig).toBe(8);
  });

  it('applies the level 20 raise, then the level 40 one, capped at d12', () => {
    const at20 = char({ level: 20, raises: { 20: 'vig', 40: 'vig' } });
    expect(currentDice(at20).vig).toBe(10);
    const at40 = char({ level: 40, raises: { 20: 'vig', 40: 'vig' } });
    expect(currentDice(at40).vig).toBe(12);
    const capped = char({
      level: 40,
      attributes: { des: 8, vig: 12, ast: 8, von: 8 },
      raises: { 20: 'vig', 40: 'vig' },
    });
    expect(currentDice(capped).vig).toBe(12);
  });

  it('does not mutate the base attributes', () => {
    const ch = char({ level: 20, raises: { 20: 'vig', 40: null } });
    currentDice(ch);
    expect(ch.attributes.vig).toBe(8);
  });

  it('allows a raise only once its level is reached', () => {
    expect(canRaise(char({ level: 19 }), 20, 'vig')).toBe(false);
    expect(canRaise(char({ level: 20 }), 20, 'vig')).toBe(true);
    expect(canRaise(char({ level: 39 }), 40, 'vig')).toBe(false);
    expect(canRaise(char({ level: 40 }), 40, 'vig')).toBe(true);
  });

  it('refuses an Attribute that is already d12', () => {
    const ch = char({
      level: 40,
      attributes: { des: 8, vig: 12, ast: 8, von: 8 },
    });
    expect(canRaise(ch, 20, 'vig')).toBe(false);
    expect(canRaise(ch, 20, 'des')).toBe(true);
  });

  it('counts the other raise when checking the cap', () => {
    const ch = char({
      level: 40,
      attributes: { des: 8, vig: 10, ast: 8, von: 8 },
      raises: { 20: 'vig', 40: null },
    });
    expect(canRaise(ch, 40, 'vig')).toBe(false);
    expect(canRaise(ch, 20, 'vig')).toBe(true);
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

  it('uses the raised die for PV, PM and the defenses', () => {
    const ch = char({
      level: 20,
      attributes: { des: 10, vig: 8, ast: 8, von: 8 },
      raises: { 20: 'vig', 40: null },
    });
    const s = computeStats(ch, lookup);
    expect(s.pv).toBe(20 + 50);
    expect(s.defesa).toBe(10);
    const at40 = char({
      level: 40,
      raises: { 20: 'vig', 40: 'vig' },
    });
    expect(computeStats(at40, lookup).pv).toBe(40 + 60);
  });

  it('ignores a raise stored for a level not yet reached', () => {
    const ch = char({ level: 19, raises: { 20: 'vig', 40: null } });
    expect(computeStats(ch, lookup).pv).toBe(19 + 40);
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

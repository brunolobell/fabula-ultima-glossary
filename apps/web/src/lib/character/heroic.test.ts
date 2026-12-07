import { describe, expect, it } from 'vitest';
import type { HeroicSkillDetails } from '../../api/types';
import {
  addHeroic,
  heroicBudget,
  heroicStatus,
  removeHeroic,
  requirementsMet,
} from './heroic';
import { addClass, lowerSkill, raiseSkill, setLevel } from './levels';
import { newCharacter } from './model';
import type { Character } from './model';

const open: HeroicSkillDetails = {
  requirements: { classes: [], required: 0, alsoRequires: [], note: null },
  repeatable: false,
};
const needsElementalist: HeroicSkillDetails = {
  requirements: {
    classes: ['elementalista'],
    required: 1,
    alsoRequires: [],
    note: null,
  },
  repeatable: false,
};

const ELEMENTALIST = { slug: 'elementalista', name: 'Elementalista' };

function base(): Character {
  return setLevel(newCharacter('c1', '2026-01-01T00:00:00Z'), 30);
}

/** Raises one Skill of a Class to level 10, which masters it. */
function master(
  ch: Character,
  cls: { slug: string; name: string },
  skillSlug = 'skill-a',
): Character {
  let out = addClass(ch, cls);
  for (let i = 0; i < 10; i++) {
    out = raiseSkill(out, cls.slug, { slug: skillSlug, name: skillSlug }, 10);
  }
  return out;
}

describe('heroic budget and status', () => {
  it('has no budget without a mastered Class', () => {
    const ch = base();
    expect(heroicBudget(ch)).toBe(0);
    expect(heroicStatus(ch, 'pv-extras', open)).toBe('no-budget');
  });

  it('gives one Heroic Skill per mastered Class', () => {
    let ch = master(base(), ELEMENTALIST);
    expect(heroicBudget(ch)).toBe(1);
    expect(heroicStatus(ch, 'feitico-poderoso', needsElementalist)).toBe(
      'available',
    );
    ch = addHeroic(ch, { slug: 'feitico-poderoso', name: 'Feitiço Poderoso' });
    expect(heroicStatus(ch, 'feitico-poderoso', needsElementalist)).toBe(
      'taken',
    );
    expect(heroicStatus(ch, 'pv-extras', open)).toBe('no-budget');
  });

  it('has no budget while the level is below the assigned levels', () => {
    const ch = setLevel(master(base(), ELEMENTALIST), 8);
    expect(heroicBudget(ch)).toBe(1);
    expect(heroicStatus(ch, 'pv-extras', open)).toBe('no-budget');
  });

  it('is unmet when too few of the listed Classes are mastered', () => {
    const d: HeroicSkillDetails = {
      requirements: {
        classes: ['elementalista', 'entropista', 'espiritualista'],
        required: 2,
        alsoRequires: [],
        note: null,
      },
      repeatable: false,
    };
    const ch = master(base(), ELEMENTALIST);
    expect(requirementsMet(ch, d)).toBe(false);
    expect(heroicStatus(ch, 'x', d)).toBe('unmet');
  });

  it('is met when enough of the listed Classes are mastered', () => {
    const d: HeroicSkillDetails = {
      requirements: {
        classes: ['elementalista', 'entropista'],
        required: 2,
        alsoRequires: [],
        note: null,
      },
      repeatable: false,
    };
    let ch = master(base(), ELEMENTALIST);
    ch = master(ch, { slug: 'entropista', name: 'Entropista' });
    expect(requirementsMet(ch, d)).toBe(true);
  });

  it('requires the alsoRequires Skills to be held', () => {
    const d: HeroicSkillDetails = {
      requirements: {
        classes: [],
        required: 0,
        alsoRequires: ['fortaleza'],
        note: null,
      },
      repeatable: false,
    };
    expect(heroicStatus(master(base(), ELEMENTALIST), 'x', d)).toBe('unmet');
    let ch = addClass(base(), { slug: 'guardiao', name: 'Guardião' });
    ch = raiseSkill(
      ch,
      'guardiao',
      { slug: 'fortaleza', name: 'Fortaleza' },
      10,
    );
    ch = master(ch, ELEMENTALIST);
    expect(heroicStatus(ch, 'x', d)).toBe('available');
  });

  it('counts a known Spell for alsoRequires', () => {
    const d: HeroicSkillDetails = {
      requirements: {
        classes: [],
        required: 0,
        alsoRequires: ['drenar-espirito'],
        note: null,
      },
      repeatable: false,
    };
    const ch = master(base(), ELEMENTALIST);
    const known = new Set(['drenar-espirito']);

    expect(requirementsMet(ch, d)).toBe(false);
    expect(heroicStatus(ch, 'x', d)).toBe('unmet');
    expect(heroicStatus(ch, 'x', d, new Set(['raio']))).toBe('unmet');
    expect(requirementsMet(ch, d, known)).toBe(true);
    expect(heroicStatus(ch, 'x', d, known)).toBe('available');
  });

  it('takes alsoRequires from held Skills and known Spells together', () => {
    const d: HeroicSkillDetails = {
      requirements: {
        classes: [],
        required: 0,
        alsoRequires: ['skill-a', 'drenar-vigor'],
        note: null,
      },
      repeatable: false,
    };
    const ch = master(base(), ELEMENTALIST, 'skill-a');
    expect(requirementsMet(ch, d)).toBe(false);
    expect(requirementsMet(ch, d, new Set(['drenar-vigor']))).toBe(true);
  });

  it('lets a repeatable Skill be taken again while there is budget', () => {
    const rep: HeroicSkillDetails = { ...open, repeatable: true };
    let ch = master(base(), ELEMENTALIST);
    ch = master(ch, { slug: 'entropista', name: 'Entropista' });
    ch = addHeroic(ch, { slug: 'rep', name: 'Rep' });
    expect(heroicBudget(ch)).toBe(2);
    expect(heroicStatus(ch, 'rep', rep)).toBe('available');
    ch = addHeroic(ch, { slug: 'rep', name: 'Rep' });
    expect(heroicStatus(ch, 'rep', rep)).toBe('no-budget');
  });

  it('removes one copy of a Heroic Skill', () => {
    let ch = {
      ...base(),
      heroicSkills: [
        { slug: 'a', name: 'A' },
        { slug: 'a', name: 'A' },
        { slug: 'b', name: 'B' },
      ],
    };
    ch = removeHeroic(ch, { slug: 'a', name: 'A' });
    expect(ch.heroicSkills.map((h) => h.slug)).toEqual(['a', 'b']);
  });

  it('keeps a taken Skill when its requirement is lost (review focus 2)', () => {
    let ch = master(base(), ELEMENTALIST, 'skill-a');
    ch = addHeroic(ch, { slug: 'feitico-poderoso', name: 'Feitiço Poderoso' });
    ch = lowerSkill(ch, 'elementalista', 'skill-a');
    expect(requirementsMet(ch, needsElementalist)).toBe(false);
    expect(ch.heroicSkills).toHaveLength(1);
    expect(ch.heroicSkills.length).toBeGreaterThan(heroicBudget(ch));
  });
});

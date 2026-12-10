import { describe, expect, it } from 'vitest';
import type { Character, ClassPick } from './model';
import { newCharacter } from './model';
import {
  addClass,
  assignedLevels,
  canAddClass,
  canRaiseSkill,
  classLevel,
  freeLevels,
  isMastered,
  canLevelUp,
  levelUp,
  lowerSkill,
  openClasses,
  raiseSkill,
  removeClass,
  removeSkill,
  setBenefit,
  setLevel,
} from './levels';

const T = '2026-01-01T00:00:00.000Z';

function pick(slug: string, ...levels: number[]): ClassPick {
  return {
    slug,
    name: slug,
    benefit: null,
    skills: levels.map((level, i) => ({
      slug: `${slug}-${i}`,
      name: `${slug}-${i}`,
      level,
    })),
  };
}

function withClasses(level: number, ...classes: ClassPick[]): Character {
  return { ...newCharacter('x', T), level, classes };
}

describe('newCharacter', () => {
  it('starts at level 5 with d8 everywhere and nothing else', () => {
    const c = newCharacter('x', T);
    expect(c.level).toBe(5);
    expect(c.attributes).toEqual({ des: 8, vig: 8, ast: 8, von: 8 });
    expect(c.classes).toEqual([]);
    expect(c.heroicSkills).toEqual([]);
    expect(c.bonds).toEqual([]);
    expect(c.adjustments).toEqual([]);
    expect(c.conditions).toEqual([]);
    expect(c.guard).toBe(false);
    expect(c.increased).toEqual([]);
    expect(c.decreased).toEqual([]);
    expect(c.updatedAt).toBe(T);
  });
});

describe('level accounting', () => {
  it('sums Skill Levels per Class and over the character', () => {
    const ch = withClasses(5, pick('guardiao', 2, 1), pick('elementalista', 2));
    expect(classLevel(ch.classes[0])).toBe(3);
    expect(assignedLevels(ch)).toBe(5);
    expect(freeLevels(ch)).toBe(0);
  });

  it('blocks adding a Class and raising a Skill with no free levels', () => {
    const ch = withClasses(5, pick('guardiao', 3), pick('elementalista', 2));
    expect(canAddClass(ch, 'atirador')).toBe(false);
    expect(canRaiseSkill(ch, 'guardiao', 'guardiao-0', 5)).toBe(false);
  });

  it('allows both when there is a free level', () => {
    const ch = withClasses(6, pick('guardiao', 3), pick('elementalista', 2));
    expect(canAddClass(ch, 'atirador')).toBe(true);
    expect(canRaiseSkill(ch, 'guardiao', 'guardiao-0', 5)).toBe(true);
  });

  it('refuses a Class already present', () => {
    const ch = withClasses(6, pick('guardiao', 1));
    expect(canAddClass(ch, 'guardiao')).toBe(false);
  });
});

describe('mastery and open Classes', () => {
  it('a Class at 10 is mastered and cannot be raised', () => {
    const ch = withClasses(20, pick('guardiao', 5, 5));
    expect(isMastered(ch.classes[0])).toBe(true);
    expect(canRaiseSkill(ch, 'guardiao', 'guardiao-0', 8)).toBe(false);
  });

  it('lists the open Classes, a Class at 0 included', () => {
    const ch = withClasses(20, pick('a', 5, 5), pick('b', 1), pick('c'));
    expect(openClasses(ch).map((c) => c.slug)).toEqual(['b', 'c']);
  });

  it('three open Classes block a fourth', () => {
    const ch = withClasses(20, pick('a', 1), pick('b', 2), pick('c', 3));
    expect(canAddClass(ch, 'd')).toBe(false);
  });

  it('a mastered Class frees a slot', () => {
    const ch = withClasses(20, pick('a', 5, 5), pick('b', 2), pick('c', 3));
    expect(canAddClass(ch, 'd')).toBe(true);
  });

  it('a Class at level 0 counts as open', () => {
    const ch = withClasses(20, pick('a'), pick('b'), pick('c'));
    expect(canAddClass(ch, 'd')).toBe(false);
  });
});

describe('Skill maximum', () => {
  it('cannot raise a Skill at its maxLevel', () => {
    const ch = withClasses(10, pick('guardiao', 4));
    expect(canRaiseSkill(ch, 'guardiao', 'guardiao-0', 4)).toBe(false);
    expect(canRaiseSkill(ch, 'guardiao', 'guardiao-0', 5)).toBe(true);
  });

  it('can raise a Skill the Class does not hold yet, and not in a missing Class', () => {
    const ch = withClasses(10, pick('guardiao', 1));
    expect(canRaiseSkill(ch, 'guardiao', 'novo', 4)).toBe(true);
    expect(canRaiseSkill(ch, 'ausente', 'novo', 4)).toBe(false);
  });
});

describe('lowering the character level', () => {
  it('keeps the classes and goes negative on free levels', () => {
    const ch = withClasses(7, pick('guardiao', 4), pick('elementalista', 3));
    const lowered = setLevel(ch, 5);
    expect(lowered.level).toBe(5);
    expect(freeLevels(lowered)).toBe(-2);
    expect(lowered.classes).toEqual(ch.classes);
    expect(canAddClass(lowered, 'atirador')).toBe(false);
    expect(canRaiseSkill(lowered, 'guardiao', 'guardiao-0', 8)).toBe(false);
  });

  it('clamps to 1-50', () => {
    const ch = newCharacter('x', T);
    expect(setLevel(ch, 0).level).toBe(1);
    expect(setLevel(ch, 99).level).toBe(50);
    expect(setLevel(ch, 12).level).toBe(12);
  });
});

describe('updates', () => {
  it('addClass adds an empty pick without mutating', () => {
    const ch = newCharacter('x', T);
    const next = addClass(ch, { slug: 'guardiao', name: 'Guardião' });
    expect(ch.classes).toEqual([]);
    expect(next.classes).toEqual([
      { slug: 'guardiao', name: 'Guardião', skills: [], benefit: null },
    ]);
  });

  it('setBenefit changes the PV or PM choice of one Class only', () => {
    const ch = {
      ...newCharacter('x', T),
      classes: [pick('dancarino'), pick('floralista')],
    };
    const next = setBenefit(ch, 'dancarino', 'mp');
    expect(next.classes.map((c) => c.benefit)).toEqual(['mp', null]);
    expect(ch.classes[0].benefit).toBeNull();
  });

  it('addClass stores the PV or PM choice', () => {
    const next = addClass(
      newCharacter('x', T),
      { slug: 'dancarino', name: 'Dançarino' },
      'hp',
    );
    expect(next.classes[0].benefit).toBe('hp');
  });

  it('raiseSkill adds the pick at level 1, then raises it', () => {
    const ch = addClass(newCharacter('x', T), {
      slug: 'guardiao',
      name: 'Guardião',
    });
    const skill = { slug: 'escudo', name: 'Escudo' };
    const one = raiseSkill(ch, 'guardiao', skill, 4);
    expect(one.classes[0].skills).toEqual([
      { slug: 'escudo', name: 'Escudo', level: 1 },
    ]);
    const two = raiseSkill(one, 'guardiao', skill, 4);
    expect(two.classes[0].skills[0].level).toBe(2);
    expect(one.classes[0].skills[0].level).toBe(1);
  });

  it('raiseSkill does nothing when it is not allowed', () => {
    const ch = withClasses(5, pick('guardiao', 5));
    expect(raiseSkill(ch, 'guardiao', { slug: 'x', name: 'x' }, 4)).toBe(ch);
  });

  it('lowerSkill removes the pick at 0 but keeps the Class at level 0', () => {
    const ch = withClasses(5, pick('guardiao', 1));
    const next = lowerSkill(ch, 'guardiao', 'guardiao-0');
    expect(next.classes).toHaveLength(1);
    expect(next.classes[0].skills).toEqual([]);
    expect(classLevel(next.classes[0])).toBe(0);
    expect(openClasses(next)).toHaveLength(1);
  });

  it('lowerSkill lowers by one otherwise', () => {
    const ch = withClasses(5, pick('guardiao', 3));
    expect(
      lowerSkill(ch, 'guardiao', 'guardiao-0').classes[0].skills[0].level,
    ).toBe(2);
  });

  it('removeSkill drops the pick whatever its level', () => {
    const ch = withClasses(5, pick('guardiao', 3, 2));
    const next = removeSkill(ch, 'guardiao', 'guardiao-0');
    expect(next.classes[0].skills.map((s) => s.slug)).toEqual(['guardiao-1']);
  });

  it('removeClass drops the Class with its Skills', () => {
    const ch = withClasses(5, pick('guardiao', 3), pick('atirador', 1));
    const next = removeClass(ch, 'guardiao');
    expect(next.classes.map((c) => c.slug)).toEqual(['atirador']);
    expect(assignedLevels(next)).toBe(1);
  });
});

describe('levelUp', () => {
  const withExp = (exp: number, level = 1): Character => ({
    ...withClasses(level, pick('a', 2)),
    exp,
  });

  it('is available from 10 EXP below level 50 only', () => {
    expect(canLevelUp(withExp(9))).toBe(false);
    expect(canLevelUp(withExp(10))).toBe(true);
    expect(canLevelUp(withExp(10, 49))).toBe(true);
    expect(canLevelUp(withExp(10, 50))).toBe(false);
  });

  it('raises the level by 1 and spends 10 EXP', () => {
    const next = levelUp(withExp(12, 3));
    expect(next.level).toBe(4);
    expect(next.exp).toBe(2);
  });

  it('returns the character unchanged when it cannot level up', () => {
    const low = withExp(9);
    const top = withExp(30, 50);
    expect(levelUp(low)).toBe(low);
    expect(levelUp(top)).toBe(top);
  });

  it('keeps classes and skills', () => {
    const ch = withExp(10);
    const next = levelUp(ch);
    expect(next.classes).toEqual(ch.classes);
  });
});

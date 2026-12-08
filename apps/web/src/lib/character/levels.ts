import type { Character, ClassPick, EntryRef } from './model';
import {
  MAX_CLASS_LEVEL,
  MAX_LEVEL,
  MAX_OPEN_CLASSES,
  MIN_LEVEL,
} from './model';

const LEVEL_UP_COST = 10;

export function classLevel(c: ClassPick): number {
  return c.skills.reduce((sum, s) => sum + s.level, 0);
}

export function assignedLevels(ch: Character): number {
  return ch.classes.reduce((sum, c) => sum + classLevel(c), 0);
}

/** Negative when the character level was lowered below the assigned levels. */
export function freeLevels(ch: Character): number {
  return ch.level - assignedLevels(ch);
}

export function isMastered(c: ClassPick): boolean {
  return classLevel(c) >= MAX_CLASS_LEVEL;
}

/** Classes below level 10; a Class at level 0 is still open. */
export function openClasses(ch: Character): ClassPick[] {
  return ch.classes.filter((c) => !isMastered(c));
}

export function canAddClass(ch: Character, slug: string): boolean {
  return (
    !ch.classes.some((c) => c.slug === slug) &&
    freeLevels(ch) > 0 &&
    openClasses(ch).length < MAX_OPEN_CLASSES
  );
}

export function canRaiseSkill(
  ch: Character,
  classSlug: string,
  skillSlug: string,
  maxLevel: number,
): boolean {
  const cls = ch.classes.find((c) => c.slug === classSlug);
  if (!cls || isMastered(cls) || freeLevels(ch) <= 0) return false;
  const current = cls.skills.find((s) => s.slug === skillSlug)?.level ?? 0;
  return current < maxLevel;
}

function mapClass(
  ch: Character,
  slug: string,
  fn: (c: ClassPick) => ClassPick,
): Character {
  return {
    ...ch,
    classes: ch.classes.map((c) => (c.slug === slug ? fn(c) : c)),
  };
}

/** `benefit` is the PV or PM choice of a Class with `hpOrMp`. */
export function addClass(
  ch: Character,
  cls: EntryRef,
  benefit: ClassPick['benefit'] = null,
): Character {
  if (!canAddClass(ch, cls.slug)) return ch;
  return {
    ...ch,
    classes: [
      ...ch.classes,
      { slug: cls.slug, name: cls.name, skills: [], benefit },
    ],
  };
}

/** Changes the PV or PM choice of a Class the character already has. */
export function setBenefit(
  ch: Character,
  classSlug: string,
  benefit: ClassPick['benefit'],
): Character {
  return mapClass(ch, classSlug, (c) => ({ ...c, benefit }));
}

export function removeClass(ch: Character, slug: string): Character {
  return { ...ch, classes: ch.classes.filter((c) => c.slug !== slug) };
}

/** Raises a Skill by one Skill Level, adding it at level 1 when absent. */
export function raiseSkill(
  ch: Character,
  classSlug: string,
  skill: EntryRef,
  maxLevel: number,
): Character {
  if (!canRaiseSkill(ch, classSlug, skill.slug, maxLevel)) return ch;
  return mapClass(ch, classSlug, (c) =>
    c.skills.some((s) => s.slug === skill.slug)
      ? {
          ...c,
          skills: c.skills.map((s) =>
            s.slug === skill.slug ? { ...s, level: s.level + 1 } : s,
          ),
        }
      : {
          ...c,
          skills: [
            ...c.skills,
            { slug: skill.slug, name: skill.name, level: 1 },
          ],
        },
  );
}

/** Lowers a Skill by one; at 0 the pick is removed but the Class stays. */
export function lowerSkill(
  ch: Character,
  classSlug: string,
  skillSlug: string,
): Character {
  return mapClass(ch, classSlug, (c) => ({
    ...c,
    skills: c.skills
      .map((s) => (s.slug === skillSlug ? { ...s, level: s.level - 1 } : s))
      .filter((s) => s.level > 0),
  }));
}

/** Drops a Skill pick at any level, as for one the book data no longer has. */
export function removeSkill(
  ch: Character,
  classSlug: string,
  skillSlug: string,
): Character {
  return mapClass(ch, classSlug, (c) => ({
    ...c,
    skills: c.skills.filter((s) => s.slug !== skillSlug),
  }));
}

/** Nothing is removed when the level drops below the assigned levels. */
/**
 * Current PV and PM that are below the maximum move with it, 1 per level (the
 * Reader's choice: the book leaves them as they were). `from` is the character
 * the change started on, so that typing "12" through "1" loses nothing.
 */
export function setLevel(
  ch: Character,
  level: number,
  from: Character = ch,
): Character {
  const next = Math.min(MAX_LEVEL, Math.max(MIN_LEVEL, Math.round(level)));
  const moved = (value: number | null) =>
    value === null ? null : Math.max(0, value + next - from.level);
  return {
    ...ch,
    level: next,
    current: {
      ...ch.current,
      pv: moved(from.current.pv),
      pm: moved(from.current.pm),
    },
  };
}

/** Spending 10 EXP raises the level by 1, up to the maximum level. */
export function canLevelUp(ch: Character): boolean {
  return ch.exp >= LEVEL_UP_COST && ch.level < MAX_LEVEL;
}

export function levelUp(ch: Character): Character {
  if (!canLevelUp(ch)) return ch;
  return { ...setLevel(ch, ch.level + 1), exp: ch.exp - LEVEL_UP_COST };
}

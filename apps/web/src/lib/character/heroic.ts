import type { HeroicSkillDetails } from '../../api/types';
import { freeLevels, isMastered } from './levels';
import type { Character, EntryRef } from './model';

export type HeroicStatus = 'available' | 'taken' | 'unmet' | 'no-budget';

/** One Heroic Skill per mastered Class. */
export function heroicBudget(ch: Character): number {
  return ch.classes.filter(isMastered).length;
}

function heldSkillSlugs(ch: Character): Set<string> {
  return new Set(ch.classes.flatMap((c) => c.skills.map((s) => s.slug)));
}

/**
 * Class Mastery and also-required Skills. Spell slugs are never held in
 * slice 1, so a requirement on a Spell is unmet.
 */
export function requirementsMet(ch: Character, d: HeroicSkillDetails): boolean {
  const { classes, required, alsoRequires } = d.requirements;
  if (classes.length > 0) {
    const mastered = ch.classes.filter(
      (c) => isMastered(c) && classes.includes(c.slug),
    ).length;
    if (mastered < required) return false;
  }
  const held = heldSkillSlugs(ch);
  return alsoRequires.every((slug) => held.has(slug));
}

export function heroicStatus(
  ch: Character,
  slug: string,
  d: HeroicSkillDetails,
): HeroicStatus {
  if (!d.repeatable && ch.heroicSkills.some((h) => h.slug === slug)) {
    return 'taken';
  }
  // A level lowered below the assigned levels disables every add.
  if (ch.heroicSkills.length >= heroicBudget(ch) || freeLevels(ch) < 0) {
    return 'no-budget';
  }
  if (!requirementsMet(ch, d)) return 'unmet';
  return 'available';
}

export function addHeroic(ch: Character, ref: EntryRef): Character {
  return {
    ...ch,
    heroicSkills: [...ch.heroicSkills, { slug: ref.slug, name: ref.name }],
  };
}

/** Removes one copy, so a repeatable Skill taken twice loses one. */
export function removeHeroic(ch: Character, ref: EntryRef): Character {
  const i = ch.heroicSkills.findIndex((h) => h.slug === ref.slug);
  if (i < 0) return ch;
  return {
    ...ch,
    heroicSkills: ch.heroicSkills.filter((_, idx) => idx !== i),
  };
}

import type { EntrySummary, SkillDetails } from '../../api/types';
import { classLevel, isMastered } from './levels';
import type { Character } from './model';

/** Book order: the printed page, then the name. The order of a Class's Skills. */
export const bookOrder = (
  a: Pick<EntrySummary, 'page' | 'name'>,
  b: Pick<EntrySummary, 'page' | 'name'>,
): number =>
  (a.page ?? 0) - (b.page ?? 0) || a.name.localeCompare(b.name, 'pt');

/** Lowercase without accents, for a name filter. */
export const fold = (s: string): string =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** A Skill or Heroic Skill the character holds, as the Poderes tab lists it. */
export interface HeldPower {
  slug: string;
  /** The name saved with the pick: what shows when the Entry is gone. */
  name: string;
  /** Null when the slug is no longer in the data (or is not that kind). */
  entry: EntrySummary | null;
  /** The NP held; null for a Heroic Skill. */
  level: number | null;
  /** The highest NP; null for a Heroic Skill. */
  max: number | null;
  /** More than one NP exists, so the NP is worth showing. */
  multiLevel: boolean;
  /** How many times it is held (a repeatable Heroic Skill); 1 for a Skill. */
  count: number;
}

export interface HeldClass {
  slug: string;
  name: string;
  /** The Class level: the NPs of its Skills added up. */
  level: number;
  mastered: boolean;
  /** In book order; a Skill whose Entry is gone comes last, in saved order. */
  powers: HeldPower[];
}

export interface HeldPowers {
  /** The character's Classes in their own order, each with what it holds. */
  classes: HeldClass[];
  /** In the order taken, a repeated slug collapsed into one row. */
  heroics: HeldPower[];
}

/** Every row of the groups. */
export const powerCount = (held: HeldPowers): number =>
  held.heroics.length + held.classes.reduce((n, c) => n + c.powers.length, 0);

/** Whether any row has more than one NP (the tab then explains how to read it). */
export const hasMultiLevel = (held: HeldPowers): boolean =>
  held.classes.some((c) => c.powers.some((p) => p.multiLevel));

/**
 * What the character holds, for reading at the table: per Class (the
 * character's order) its Skills in book order, then the Heroic Skills. Nothing
 * is computed from the text; the NP is shown as it is.
 */
export function heldPowers(
  character: Character,
  bySlug: ReadonlyMap<string, EntrySummary>,
): HeldPowers {
  const classes = character.classes.map((pick): HeldClass => {
    const classEntry = bySlug.get(pick.slug);
    const found: HeldPower[] = [];
    const lost: HeldPower[] = [];
    for (const s of pick.skills) {
      const raw = bySlug.get(s.slug);
      const entry = raw?.type === 'skill' ? raw : null;
      const max = entry ? (entry.details as SkillDetails).maxLevel : null;
      (entry ? found : lost).push({
        slug: s.slug,
        name: entry?.name ?? s.name,
        entry,
        level: s.level,
        max,
        multiLevel: max !== null && max > 1,
        count: 1,
      });
    }
    found.sort((a, b) => bookOrder(a.entry!, b.entry!));
    return {
      slug: pick.slug,
      name: classEntry?.type === 'class' ? classEntry.name : pick.name,
      level: classLevel(pick),
      mastered: isMastered(pick),
      powers: [...found, ...lost],
    };
  });

  const heroics: HeldPower[] = [];
  for (const ref of character.heroicSkills) {
    const again = heroics.find((h) => h.slug === ref.slug);
    if (again) {
      again.count += 1;
      continue;
    }
    const raw = bySlug.get(ref.slug);
    heroics.push({
      slug: ref.slug,
      name: raw?.type === 'heroic-skill' ? raw.name : ref.name,
      entry: raw?.type === 'heroic-skill' ? raw : null,
      level: null,
      max: null,
      multiLevel: false,
      count: 1,
    });
  }
  return { classes, heroics };
}

/**
 * Only the rows whose name has `query` (accent and case insensitive). A Class
 * with no match is dropped, so its heading goes too. A blank query keeps all.
 */
export function filterPowers(held: HeldPowers, query: string): HeldPowers {
  const q = fold(query.trim());
  if (!q) return held;
  const match = (p: HeldPower) => fold(p.name).includes(q);
  return {
    classes: held.classes
      .map((c) => ({ ...c, powers: c.powers.filter(match) }))
      .filter((c) => c.powers.length > 0),
    heroics: held.heroics.filter(match),
  };
}

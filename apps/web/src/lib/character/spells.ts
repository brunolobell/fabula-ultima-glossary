import type {
  EntrySummary,
  FeatureDetails,
  Grants,
  SkillSpellGrant,
  Species,
  SpellDetails,
} from '../../api/types';
import type { Character, EntryRef, SpellPick, TypedSpell } from './model';

export type Lookup = (slug: string) => EntrySummary | undefined;

/**
 * A PM cost without the "PM" after it: whoever shows the cost writes the unit,
 * and a typed or imported "10 PM" must not print it twice.
 */
export function costOnly(text: string): string {
  return text.trim().replace(/(\s*(?<!\p{L})PM\.?)+$/iu, '');
}

/**
 * The Species whose Spells Imitação Mágica can copy (Livro Básico p. 219);
 * Domínio Quimérico adds four (p. 235). Never humanoid. Which two of the four
 * each take chose is not recorded, so all four are allowed.
 */
export function copyableSpecies(ch: Character): Species[] {
  const base: Species[] = ['beast', 'monster', 'plant'];
  return ch.heroicSkills.some((h) => h.slug === 'dominio-quimerico')
    ? [...base, 'construct', 'demon', 'elemental', 'undead']
    : base;
}

/** The Spells one Skill or Heroic Skill grants, and the ones picked for it. */
export interface SpellGroup {
  /** Slug of the granting Skill or Heroic Skill. */
  source: string;
  /** Its name. */
  label: string;
  grant: SkillSpellGrant;
  /** How many Spells it grants now. */
  size: number;
  /** The same objects as in `Character.spells`. */
  picks: SpellPick[];
  /** Picks beyond `size`, as after a lowered Skill Level. */
  over: number;
  /** Class slug of each picked Spell, by Spell slug, for the same-list rule. */
  pickLists: Record<string, string>;
}

function grantsOf(entry: EntrySummary | undefined): Grants | undefined {
  return (entry?.details as { grants?: Grants } | undefined)?.grants;
}

/** One more Spell at each character level the grant lists that the character has reached. */
function levelBonus(ch: Character, grant: SkillSpellGrant): number {
  return (grant.atLevels ?? []).filter((level) => ch.level >= level).length;
}

/** What taken Heroic Skills add to a Skill's limit, once per take. */
function extraLimit(ch: Character, skillSlug: string, lookup: Lookup): number {
  return ch.heroicSkills.reduce((sum, h) => {
    const limit = grantsOf(lookup(h.slug))?.spellLimit;
    return limit?.skill === skillSlug ? sum + limit.perTake : sum;
  }, 0);
}

function toGroup(
  ch: Character,
  entry: EntrySummary,
  grant: SkillSpellGrant,
  size: number,
  lookup: Lookup,
): SpellGroup {
  const picks = ch.spells.filter((p) => p.source === entry.slug);
  const pickLists: Record<string, string> = {};
  for (const { slug } of picks) {
    const spell = slug ? lookup(slug) : undefined;
    if (spell) {
      pickLists[spell.slug] = (spell.details as SpellDetails).classSlug;
    }
  }
  return {
    source: entry.slug,
    label: entry.name,
    grant,
    size,
    picks,
    over: Math.max(0, picks.length - size),
    pickLists,
  };
}

/** Class Skills in class order, then owned features, then Heroic Skills. */
export function spellGroups(ch: Character, lookup: Lookup): SpellGroup[] {
  const groups: SpellGroup[] = [];
  for (const skill of ch.classes.flatMap((c) => c.skills)) {
    const entry = lookup(skill.slug);
    const grant = grantsOf(entry)?.spells;
    if (!entry || !grant) continue;
    const size =
      grant.perLevel * skill.level +
      (grant.base ?? 0) +
      levelBonus(ch, grant) +
      extraLimit(ch, skill.slug, lookup);
    groups.push(toGroup(ch, entry, grant, size, lookup));
  }
  // An owned feature Entry that grants Spells (the Magisferas): a fixed number,
  // since a feature has no Skill Level. A feature typed in by name has no slug.
  for (const slug of new Set(
    ch.features.flatMap((f) => (f.slug ? [f.slug] : [])),
  )) {
    const entry = lookup(slug);
    const grant = (entry?.details as FeatureDetails | undefined)?.grants
      ?.spells;
    if (!entry || entry.type !== 'feature' || !grant) continue;
    const size = (grant.base ?? 0) + levelBonus(ch, grant);
    groups.push(toGroup(ch, entry, grant, size, lookup));
  }
  // A Heroic Skill taken twice is one group.
  for (const slug of new Set(ch.heroicSkills.map((h) => h.slug))) {
    const entry = lookup(slug);
    const grant = grantsOf(entry)?.spells;
    if (!entry || !grant) continue;
    const takes = ch.heroicSkills.filter((h) => h.slug === slug).length;
    groups.push(
      toGroup(
        ch,
        entry,
        grant,
        grant.perLevel * takes + levelBonus(ch, grant),
        lookup,
      ),
    );
  }
  return groups;
}

/** Picks whose granting Skill or Heroic Skill the character no longer has. */
export function orphanSpells(ch: Character, lookup: Lookup): SpellPick[] {
  const sources = new Set(spellGroups(ch, lookup).map((g) => g.source));
  return ch.spells.filter((p) => !sources.has(p.source));
}

/** Taken Heroic Skills that are themselves a supreme Spell. */
export function supremeSpells(ch: Character, lookup: Lookup): EntryRef[] {
  return ch.heroicSkills.filter((h) => grantsOf(lookup(h.slug))?.supremeSpell);
}

/** Spell Entries the character knows; typed Spells have no slug. */
export function knownSpellSlugs(ch: Character, lookup: Lookup): Set<string> {
  return new Set(
    spellGroups(ch, lookup)
      .filter((g) => g.grant.known)
      .flatMap((g) => g.picks)
      .flatMap((p) => (p.slug ? [p.slug] : [])),
  );
}

function offers(grant: SkillSpellGrant, entry: EntrySummary): boolean {
  if (entry.type !== 'spell') return false;
  const spell = entry.details as SpellDetails;
  return (
    grant.lists.includes(spell.classSlug) &&
    (!grant.offensiveOnly || spell.offensive)
  );
}

/**
 * The Spells that can still be picked for a group. `all` is the whole entry
 * index: the granting Skills are looked up in it too.
 */
export function candidates(
  ch: Character,
  group: SpellGroup,
  all: EntrySummary[],
): EntrySummary[] {
  const bySlug = new Map(all.map((e) => [e.slug, e]));
  const known = group.grant.known
    ? knownSpellSlugs(ch, (slug) => bySlug.get(slug))
    : new Set<string>();
  const inGroup = new Set(group.picks.map((p) => p.slug));
  return all.filter(
    (e) => offers(group.grant, e) && !known.has(e.slug) && !inGroup.has(e.slug),
  );
}

/**
 * Whether `spell` (null for a typed Spell) fits in the group. A Spell known
 * through another group is left out by `candidates`, not here.
 */
export function canAddSpell(
  ch: Character,
  group: SpellGroup,
  spell: EntrySummary | null,
): boolean {
  const { grant, size, pickLists } = group;
  const picks = ch.spells.filter((p) => p.source === group.source);
  if (picks.length >= size) return false;
  if (!spell) return grant.lists.length === 0;
  if (!offers(grant, spell) || picks.some((p) => p.slug === spell.slug)) {
    return false;
  }
  if (!grant.sameList) return true;

  // Each take's `perLevel` Spells come from one list.
  const perList = new Map<string, number>();
  const lists = [
    ...picks.map((p) => (p.slug ? pickLists[p.slug] : undefined)),
    (spell.details as SpellDetails).classSlug,
  ];
  for (const list of lists) {
    if (list) perList.set(list, (perList.get(list) ?? 0) + 1);
  }
  const takesUsed = [...perList.values()].reduce(
    (sum, n) => sum + Math.ceil(n / grant.perLevel),
    0,
  );
  return takesUsed <= size / grant.perLevel;
}

function push(ch: Character, pick: SpellPick): Character {
  return { ...ch, spells: [...ch.spells, pick] };
}

export function addSpell(
  ch: Character,
  group: SpellGroup,
  spell: EntrySummary,
): Character {
  if (!canAddSpell(ch, group, spell)) return ch;
  return push(ch, {
    source: group.source,
    slug: spell.slug,
    name: spell.name,
    typed: null,
  });
}

export function addTypedSpell(
  ch: Character,
  group: SpellGroup,
  name: string,
  typed: TypedSpell,
): Character {
  if (!canAddSpell(ch, group, null)) return ch;
  return push(ch, { source: group.source, slug: null, name, typed });
}

/** `index` is the position in `ch.spells`. */
export function removeSpell(ch: Character, index: number): Character {
  if (index < 0 || index >= ch.spells.length) return ch;
  return { ...ch, spells: ch.spells.filter((_, i) => i !== index) };
}

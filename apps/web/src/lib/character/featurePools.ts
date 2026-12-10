import type {
  EntrySummary,
  FeatureDetails,
  FeatureGrant,
  Grants,
} from '../../api/types';
import {
  campActivityLimit,
  FEATURE_KINDS,
  kindInfo,
  type CharacterFeature,
  type FeatureKind,
  type FeatureKindInfo,
} from '../features';
import type { Character } from './model';
import type { Lookup } from './spells';

/**
 * How many Character Features a character may take, by pool: a Skill's grant
 * over one or more kinds, or the fixed pool of camp activities. Nothing here
 * removes a feature: a pool over its size only says so.
 */
export interface FeaturePool {
  /** The granting Skill's slug; 'camp-activity' for the fixed pool. */
  source: string;
  label: string;
  kinds: FeatureKind[];
  grant: FeatureGrant | null;
  size: number;
  /** The character's features of these kinds, typed or linked. */
  count: number;
  over: number;
  /** `atLeastOne` kinds not yet owned. */
  missing: FeatureKind[];
  /** The tiers owned through Entries, by kind (tiered options only). */
  ownedTiers: Partial<Record<FeatureKind, number[]>>;
}

export type AddCheck = { ok: true } | { ok: false; reason: string };

const CAMP: FeatureKind = 'camp-activity';
const TIER_LABEL = ['básica', 'avançada', 'superior'];

const detailsOf = (entry: EntrySummary) => entry.details as FeatureDetails;

/** The tier of a tiered option; a read-only kind's `tier` is an NP, not a step. */
const tierOf = (entry: EntrySummary): FeatureDetails['tier'] =>
  kindInfo(detailsOf(entry).kind).opened ? undefined : detailsOf(entry).tier;

const grantsOf = (entry: EntrySummary | undefined): FeatureGrant[] =>
  (entry?.details as { grants?: Grants } | undefined)?.grants?.features ?? [];

/** The `feature` Entries of one kind. */
const optionsOf = (kind: FeatureKind, entries: EntrySummary[]) =>
  entries.filter((e) => e.type === 'feature' && detailsOf(e).kind === kind);

function tiersOwned(
  ch: Character,
  kind: FeatureKind,
  entries: EntrySummary[],
): number[] {
  const owned = new Set(ch.features.map((f) => f.slug));
  return optionsOf(kind, entries).flatMap((e) => {
    const tier = tierOf(e);
    return tier && owned.has(e.slug) ? [tier] : [];
  });
}

function toPool(
  ch: Character,
  entries: EntrySummary[],
  source: string,
  label: string,
  kinds: FeatureKind[],
  grant: FeatureGrant | null,
  size: number,
): FeaturePool {
  const count = ch.features.filter((f) => kinds.includes(f.kind)).length;
  const ownedTiers: FeaturePool['ownedTiers'] = {};
  for (const kind of kinds) ownedTiers[kind] = tiersOwned(ch, kind, entries);
  return {
    source,
    label,
    kinds,
    grant,
    size,
    count,
    over: Math.max(0, count - size),
    missing:
      size === 0
        ? []
        : (grant?.atLeastOne ?? []).filter(
            (kind) => !ch.features.some((f) => f.kind === kind),
          ),
    ownedTiers,
  };
}

/**
 * The grants of the held Skills in Class order, then the camp activities (when
 * that kind has Entries), then an empty pool for each grant in the data that no
 * held Skill gives.
 */
export function featurePools(
  ch: Character,
  lookup: Lookup,
  entries: EntrySummary[],
): FeaturePool[] {
  const pools: FeaturePool[] = [];
  const held = new Set<string>();
  for (const skill of ch.classes.flatMap((c) => c.skills)) {
    const entry = lookup(skill.slug);
    for (const grant of grantsOf(entry)) {
      held.add(skill.slug);
      const size = grant.perLevel * skill.level + (grant.base ?? 0);
      pools.push(
        toPool(
          ch,
          entries,
          skill.slug,
          entry?.name ?? skill.name,
          grant.kinds,
          grant,
          size,
        ),
      );
    }
  }
  if (optionsOf(CAMP, entries).length > 0) {
    pools.push(
      toPool(
        ch,
        entries,
        CAMP,
        'Atividades de acampamento',
        [CAMP],
        null,
        campActivityLimit(ch),
      ),
    );
  }
  for (const entry of entries) {
    if (entry.type !== 'skill' || held.has(entry.slug)) continue;
    for (const grant of grantsOf(entry)) {
      pools.push(
        toPool(ch, entries, entry.slug, entry.name, grant.kinds, grant, 0),
      );
    }
  }
  return pools;
}

/** The pool that limits a kind; null when nothing does. */
export function poolOf(
  kind: FeatureKind,
  pools: FeaturePool[],
): FeaturePool | null {
  return pools.find((p) => p.kinds.includes(kind)) ?? null;
}

export function kindsWithEntries(entries: EntrySummary[]): Set<FeatureKind> {
  return new Set(
    entries.flatMap((e) => (e.type === 'feature' ? [detailsOf(e).kind] : [])),
  );
}

const isRepeatable = (kind: FeatureKind, pool: FeaturePool | null) =>
  !!pool?.grant?.repeatable?.some((k) => k === kind);

/** Whether the character already has this Entry and cannot take it again. */
export function alreadyOwned(
  ch: Character,
  kind: FeatureKind,
  slug: string,
  pool: FeaturePool | null,
): boolean {
  // A recipe effect comes once per choice: the recipe rules check that instead.
  if (kind === 'cookbook') return false;
  return !isRepeatable(kind, pool) && ch.features.some((f) => f.slug === slug);
}

/** The Entries of a kind that can still be picked, by name. */
export function featureCandidates(
  ch: Character,
  kind: FeatureKind,
  entries: EntrySummary[],
  pool: FeaturePool | null,
): EntrySummary[] {
  const tiers = tiersOwned(ch, kind, entries);
  return optionsOf(kind, entries)
    .filter((e) => {
      const tier = tierOf(e);
      return (
        !alreadyOwned(ch, kind, e.slug, pool) &&
        (!tier || tier === 1 || tiers.includes(tier - 1))
      );
    })
    .sort((a, b) => a.name.localeCompare(b.name, 'pt'));
}

/**
 * How many more features of this kind the pool takes: its free slots, minus
 * those held back for the other kinds it still needs one of.
 */
export function remainingFor(kind: FeatureKind, pool: FeaturePool): number {
  const held = pool.missing.filter((k) => k !== kind).length;
  return Math.max(0, pool.size - pool.count - held);
}

/** Why the pool takes no more of this kind; null when it does. */
function poolReason(kind: FeatureKind, pool: FeaturePool): string | null {
  if (remainingFor(kind, pool) > 0) return null;
  const { source, label, size, count, kinds, missing } = pool;
  if (source === CAMP) {
    const more = size === 2 ? ' A Peculiaridade Irmãozão dá mais uma.' : '';
    return `O personagem já tem ${count} de ${size} atividades de acampamento.${more}`;
  }
  if (size === 0) {
    const names = kinds.map((k) => kindInfo(k).label).join(' ou ');
    return `Adquira o Poder ${label} para escolher ${names}.`;
  }
  if (count >= size) {
    return `O Poder ${label} não tem vagas (${count} de ${size}).`;
  }
  const left = size - count;
  const names = missing.map((k) => kindInfo(k).label).join(' e ');
  return left === 1
    ? `A vaga que resta é para: ${names}.`
    : `As ${left} vagas que restam são para: ${names}.`;
}

/** Whether `entry` (null for a typed feature) can be added. */
export function canAddFeature(
  ch: Character,
  kind: FeatureKind,
  entry: EntrySummary | null,
  pool: FeaturePool | null,
): AddCheck {
  const full = pool && poolReason(kind, pool);
  if (full) return { ok: false, reason: full };
  if (!entry) return { ok: true };
  if (alreadyOwned(ch, kind, entry.slug, pool)) {
    return { ok: false, reason: `O personagem já tem ${entry.name}.` };
  }
  const tier = tierOf(entry);
  if (pool && tier && tier > 1 && !pool.ownedTiers[kind]?.includes(tier - 1)) {
    return {
      ok: false,
      reason: `Antes, é preciso ter a opção ${TIER_LABEL[tier - 2]} de ${kindInfo(kind).label}.`,
    };
  }
  return { ok: true };
}

/** Case, accents and outer spaces do not tell two names apart. */
const fold = (name: string) =>
  name
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

/** The one Entry a typed feature's name matches, which it can be linked to. */
export function suggestedEntry(
  feature: CharacterFeature,
  entries: EntrySummary[],
): EntrySummary | null {
  // A recipe is a pair, an effect and a choice: linking its name would not make one.
  if (feature.slug !== null || feature.kind === 'cookbook') return null;
  const name = fold(feature.name);
  const matches = optionsOf(feature.kind, entries).filter(
    (e) => fold(e.name) === name,
  );
  return matches.length === 1 ? matches[0] : null;
}

/** A read-only kind and the options a character's NP in its Poder opens. */
export interface OpenedFeatures {
  kind: FeatureKindInfo;
  /** The Poder's name, as the character holds it. */
  skill: string;
  np: number;
  /** Opened by `np`, by the NP that opens each and then by name. */
  options: EntrySummary[];
}

/**
 * The options of each read-only kind (the Invocações) that the character's Poder
 * opens. Not a pool: nothing is picked, counted or stored, so a character without
 * the Poder has none, and one that holds typed or linked ones keeps them.
 */
export function openedFeatures(
  ch: Character,
  entries: EntrySummary[],
): OpenedFeatures[] {
  const skills = ch.classes.flatMap((c) => c.skills);
  return FEATURE_KINDS.flatMap((kind) => {
    const { opened } = kind;
    const held = opened && skills.find((s) => s.slug === opened.skill);
    if (!opened || !held) return [];
    // `details.tier` is the NP that opens the option; one without it opens at none.
    const np = (e: EntrySummary) => detailsOf(e).tier ?? Infinity;
    const options = optionsOf(kind.id, entries)
      .filter((e) => np(e) <= held.level)
      .sort((a, b) => np(a) - np(b) || a.name.localeCompare(b.name, 'pt'));
    return [{ kind, skill: held.name, np: held.level, options }];
  });
}

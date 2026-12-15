import type { ClassDetails } from '../../api/types';
import { CONDITIONS } from '../conditions';
import { equippedNumbers } from './equipment';
import type {
  AdjustableStat,
  AffinityCode,
  AttributeKey,
  Character,
  Die,
} from './model';
import type { Lookup } from './spells';

export const ATTRIBUTE_LABEL: Record<AttributeKey, string> = {
  des: 'DES',
  vig: 'VIG',
  ast: 'AST',
  von: 'VON',
};

export const BASE_SETS: readonly Die[][] = [
  [8, 8, 8, 8],
  [10, 8, 8, 6],
  [10, 10, 6, 6],
];

const ATTRIBUTE_KEYS: AttributeKey[] = ['des', 'vig', 'ast', 'von'];
const MIN_DIE: Die = 6;
const MAX_DIE: Die = 12;
const DIE_STEP = 2;
const BASE_PI = 6;
const CLASS_BENEFIT = 5;
const CLASS_PI = 2;

export type ClassLookup = (slug: string) => ClassDetails | undefined;

function sorted(dice: number[]): number[] {
  return [...dice].sort((a, b) => b - a);
}

/** True when the dice are one of the three base sets, in any order. */
export function isAllowedBaseSet(a: Record<AttributeKey, Die>): boolean {
  const dice = sorted(ATTRIBUTE_KEYS.map((k) => a[k]));
  return BASE_SETS.some((set) => {
    const s = sorted(set);
    return s.every((d, i) => d === dice[i]);
  });
}

/** The base dice with increases, decreases and Conditions, from d6 to d12. */
export function currentDice(ch: Character): Record<AttributeKey, Die> {
  const active = CONDITIONS.filter((c) => ch.conditions.includes(c.id));
  const dice = { ...ch.attributes };
  for (const key of ATTRIBUTE_KEYS) {
    const steps =
      Number(ch.increased.includes(key)) -
      Number(ch.decreased.includes(key)) -
      active.filter((c) => c.lowers.includes(key)).length;
    const die = dice[key] + DIE_STEP * steps;
    dice[key] = Math.min(MAX_DIE, Math.max(MIN_DIE, die)) as Die;
  }
  return dice;
}

/**
 * Whether the base dice suit the level: a starting set below 20, sizes adding
 * to 34 from 20 and to 36 from 40.
 */
export function diceFitLevel(ch: Character): boolean {
  if (ch.level < 20) return isAllowedBaseSet(ch.attributes);
  const sum = ATTRIBUTE_KEYS.reduce((n, k) => n + ch.attributes[k], 0);
  return sum === (ch.level < 40 ? 34 : 36);
}

/** The Affinity in effect: Guarda adds Resistance to every damage type. */
export function effectiveAffinity(
  code: AffinityCode | undefined,
  guard: boolean,
): AffinityCode | undefined {
  if (!guard) return code;
  if (code === undefined) return 'RS';
  return code === 'VU' ? undefined : code;
}

export interface Benefit {
  pv: number;
  pm: number;
  pi: number;
  /** Names of `hpOrMp` Classes whose choice is still open. */
  pending: string[];
}

/** Free benefits of every Class the character has, whatever its level. */
export function classBenefits(
  ch: Character,
  classDetails: ClassLookup,
): Benefit {
  const total: Benefit = { pv: 0, pm: 0, pi: 0, pending: [] };
  for (const pick of ch.classes) {
    const details = classDetails(pick.slug);
    if (!details) continue;
    if (details.hpOrMp) {
      if (pick.benefit === 'hp') total.pv += CLASS_BENEFIT;
      else if (pick.benefit === 'mp') total.pm += CLASS_BENEFIT;
      else total.pending.push(pick.name);
    } else {
      if (details.traits.includes('hp')) total.pv += CLASS_BENEFIT;
      if (details.traits.includes('mp')) total.pm += CLASS_BENEFIT;
    }
    if (details.traits.includes('ip')) total.pi += CLASS_PI;
  }
  return total;
}

export interface Stats {
  pv: number;
  pm: number;
  pi: number;
  crise: number;
  defesa: number;
  defesaMagica: number;
  iniciativa: number;
}

/** The adjustments of a stat, plus the initial offset of PV, PM and PI. */
function adjusted(ch: Character, stat: AdjustableStat): number {
  const offset =
    stat === 'pv' || stat === 'pm' || stat === 'pi' ? ch.initial[stat] : 0;
  return (
    offset +
    ch.adjustments
      .filter((a) => a.stat === stat)
      .reduce((sum, a) => sum + a.value, 0)
  );
}

/** Without `items` (the entry lookup) the equipment changes nothing. */
export function computeStats(
  ch: Character,
  classDetails: ClassLookup,
  items?: Lookup,
): Stats {
  // Maximum PV and PM follow the base dice; the defenses, the current ones.
  const base = ch.attributes;
  const dice = currentDice(ch);
  const benefit = classBenefits(ch, classDetails);
  const worn = items && equippedNumbers(ch, items, dice);
  const pv = ch.level + 5 * base.vig + benefit.pv + adjusted(ch, 'pv');
  return {
    pv,
    pm: ch.level + 5 * base.von + benefit.pm + adjusted(ch, 'pm'),
    pi: BASE_PI + benefit.pi + adjusted(ch, 'pi'),
    crise: Math.floor(pv / 2),
    defesa:
      (worn?.defesa ?? dice.des) +
      (worn?.bonusDefesa ?? 0) +
      adjusted(ch, 'defesa'),
    defesaMagica:
      (worn?.defesaMagica ?? dice.ast) +
      (worn?.bonusDefMagica ?? 0) +
      adjusted(ch, 'defesaMagica'),
    iniciativa: (worn?.iniciativa ?? 0) + adjusted(ch, 'iniciativa'),
  };
}

/** The stored current value kept within 0 and the maximum; the maximum when none is stored. */
export function currentValue(
  ch: Character,
  stat: 'pv' | 'pm' | 'pi',
  stats: Stats,
): number {
  const stored = ch.current[stat];
  const max = stats[stat];
  return stored === null ? max : Math.min(max, Math.max(0, stored));
}

/** Current PV at or below the Crisis value. */
export function inCrisis(ch: Character, stats: Stats): boolean {
  return currentValue(ch, 'pv', stats) <= stats.crise;
}

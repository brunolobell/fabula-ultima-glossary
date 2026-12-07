import type { ClassDetails } from '../../api/types';
import type { AdjustableStat, AttributeKey, Character, Die } from './model';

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
const MAX_DIE: Die = 12;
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

function step(die: Die): Die {
  return Math.min(MAX_DIE, die + 2) as Die;
}

/** The dice with the raises applied, leaving out the raise at `skip`. */
function diceWithRaises(
  ch: Character,
  skip?: 20 | 40,
): Record<AttributeKey, Die> {
  const dice = { ...ch.attributes };
  for (const at of [20, 40] as const) {
    const key = ch.raises[at];
    if (at !== skip && key && ch.level >= at) dice[key] = step(dice[key]);
  }
  return dice;
}

/** The base set plus the raises at level 20 and 40 the character has reached. */
export function currentDice(ch: Character): Record<AttributeKey, Die> {
  return diceWithRaises(ch);
}

/** The level is reached and the Attribute, after the other raise, is below d12. */
export function canRaise(
  ch: Character,
  at: 20 | 40,
  key: AttributeKey,
): boolean {
  return ch.level >= at && diceWithRaises(ch, at)[key] < MAX_DIE;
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

function adjusted(ch: Character, stat: AdjustableStat): number {
  return ch.adjustments
    .filter((a) => a.stat === stat)
    .reduce((sum, a) => sum + a.value, 0);
}

export function computeStats(ch: Character, classDetails: ClassLookup): Stats {
  const dice = currentDice(ch);
  const benefit = classBenefits(ch, classDetails);
  const pv = ch.level + 5 * dice.vig + benefit.pv + adjusted(ch, 'pv');
  return {
    pv,
    pm: ch.level + 5 * dice.von + benefit.pm + adjusted(ch, 'pm'),
    pi: BASE_PI + benefit.pi + adjusted(ch, 'pi'),
    crise: Math.floor(pv / 2),
    defesa: dice.des + adjusted(ch, 'defesa'),
    defesaMagica: dice.ast + adjusted(ch, 'defesaMagica'),
    iniciativa: adjusted(ch, 'iniciativa'),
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

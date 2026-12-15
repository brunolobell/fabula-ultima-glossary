import type { IconType } from 'react-icons';
import { GiBackpack, GiCrystalShine, GiHearts } from 'react-icons/gi';
import type { Character } from '../../lib/character/model';
import { currentValue, type Stats } from '../../lib/character/stats';

export type Vital = 'pv' | 'pm' | 'pi';

/** PV, PM and PI: the label, the icon and the tone (`--hp`, `--mp`, `--pi`). */
export const VITALS: {
  stat: Vital;
  label: string;
  icon: IconType;
  tone: 'hp' | 'mp' | 'pi';
}[] = [
  { stat: 'pv', label: 'PV', icon: GiHearts, tone: 'hp' },
  { stat: 'pm', label: 'PM', icon: GiCrystalShine, tone: 'mp' },
  { stat: 'pi', label: 'PI', icon: GiBackpack, tone: 'pi' },
];

/**
 * The character with its current `stat` set to `n` (cut to a whole number from
 * 0 to the maximum). The maximum is stored as "full" (null), so it keeps
 * following the maximum when that changes.
 */
export function withCurrent(
  character: Character,
  stat: Vital,
  n: number,
  stats: Stats,
): Character {
  const max = stats[stat];
  const value = Math.min(max, Math.max(0, Math.trunc(n)));
  return {
    ...character,
    current: { ...character.current, [stat]: value >= max ? null : value },
  };
}

/**
 * The two buttons beside the "Valor" field of the quick panel: what takes the
 * amount off and what puts it back. PV is "Dano" and "Cura"; PM and PI are
 * spent and recovered, so they use "Gastar" and "Recuperar".
 */
export const AMOUNT_WORDS: Record<Vital, { subtract: string; add: string }> = {
  pv: { subtract: 'Dano', add: 'Cura' },
  pm: { subtract: 'Gastar', add: 'Recuperar' },
  pi: { subtract: 'Gastar', add: 'Recuperar' },
};

/** What a "Valor" field holds as an amount: a whole number of 1 or more, else `null`. */
export function parseAmount(text: string): number | null {
  if (text.trim() === '') return null;
  const n = Math.trunc(Number(text));
  return Number.isFinite(n) && n >= 1 ? n : null;
}

/**
 * The character after taking `amount` off its current `stat` (`'subtract'`) or
 * putting it back (`'add'`), cut to 0 and to the maximum like `withCurrent`
 * (which also stores the maximum as "full"). A blank or non-positive amount,
 * or one that is not a number, changes nothing and gives the same character.
 */
export function applyAmount(
  character: Character,
  stat: Vital,
  kind: 'subtract' | 'add',
  amount: number,
  stats: Stats,
): Character {
  const n = Math.trunc(amount);
  if (!Number.isFinite(n) || n < 1) return character;
  const now = currentValue(character, stat, stats);
  return withCurrent(
    character,
    stat,
    kind === 'subtract' ? now - n : now + n,
    stats,
  );
}

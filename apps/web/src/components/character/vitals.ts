import type { IconType } from 'react-icons';
import { GiBackpack, GiCrystalShine, GiHearts } from 'react-icons/gi';
import type { Character } from '../../lib/character/model';
import type { Stats } from '../../lib/character/stats';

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

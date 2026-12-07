import type { IconType } from 'react-icons';
import {
  GiBroadsword,
  GiFlame,
  GiLightningFrequency,
  GiMoonBats,
  GiPoisonBottle,
  GiSnowflake1,
  GiStoneBlock,
  GiSun,
  GiWhirlwind,
} from 'react-icons/gi';
import type { DamageType } from '../api/types';

/** One icon per damage type, for the Affinities of the Character Builder. */
export const DAMAGE_ICON: Record<DamageType, IconType> = {
  physical: GiBroadsword,
  air: GiWhirlwind,
  bolt: GiLightningFrequency,
  dark: GiMoonBats,
  earth: GiStoneBlock,
  fire: GiFlame,
  ice: GiSnowflake1,
  light: GiSun,
  poison: GiPoisonBottle,
};

/** The colour of each icon, a token of its own (`--dmg-*` in index.css). */
export const DAMAGE_COLOR: Record<DamageType, string> = {
  physical: 'text-dmg-physical',
  air: 'text-dmg-air',
  bolt: 'text-dmg-bolt',
  dark: 'text-dmg-dark',
  earth: 'text-dmg-earth',
  fire: 'text-dmg-fire',
  ice: 'text-dmg-ice',
  light: 'text-dmg-light',
  poison: 'text-dmg-poison',
};

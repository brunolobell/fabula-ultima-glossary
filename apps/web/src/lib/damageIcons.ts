import type { IconType } from 'react-icons';
import {
  GiBrokenHeart,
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

/** Beside the PV of a character in Crisis. */
export const CRISIS_ICON: IconType = GiBrokenHeart;

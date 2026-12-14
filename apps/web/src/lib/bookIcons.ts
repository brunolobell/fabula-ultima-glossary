import { createElement } from 'react';
import type { IconType } from 'react-icons';
import type { DamageType } from '../api/types';
import { ACTION_GLYPH, DAMAGE_GLYPH, type Glyph } from './bookGlyphs';

/**
 * A book glyph as a react-icons component: `size` sets both sides, the fill is
 * the text colour. `baseClass` is always on the svg, before any `className`.
 */
function glyphIcon({ size: box, d }: Glyph, baseClass?: string): IconType {
  const Icon: IconType = ({
    size = '1em',
    title,
    color,
    className,
    ...props
  }) =>
    createElement(
      'svg',
      {
        xmlns: 'http://www.w3.org/2000/svg',
        viewBox: `0 0 ${box} ${box}`,
        width: size,
        height: size,
        fill: color ?? 'currentColor',
        className:
          [baseClass, className].filter(Boolean).join(' ') || undefined,
        ...props,
      },
      title ? createElement('title', null, title) : null,
      createElement('path', { d }),
    );
  return Icon;
}

/**
 * One icon per damage type (the books' own), for the Affinities of the Character
 * Builder. Each carries `damage-icon` (the book's dark outline, index.css); give
 * it the book's fill with `DAMAGE_COLOR`.
 */
export const DAMAGE_ICON: Record<DamageType, IconType> = {
  physical: glyphIcon(DAMAGE_GLYPH.physical, 'damage-icon'),
  air: glyphIcon(DAMAGE_GLYPH.air, 'damage-icon'),
  bolt: glyphIcon(DAMAGE_GLYPH.bolt, 'damage-icon'),
  dark: glyphIcon(DAMAGE_GLYPH.dark, 'damage-icon'),
  earth: glyphIcon(DAMAGE_GLYPH.earth, 'damage-icon'),
  fire: glyphIcon(DAMAGE_GLYPH.fire, 'damage-icon'),
  ice: glyphIcon(DAMAGE_GLYPH.ice, 'damage-icon'),
  light: glyphIcon(DAMAGE_GLYPH.light, 'damage-icon'),
  poison: glyphIcon(DAMAGE_GLYPH.poison, 'damage-icon'),
};

/** The fill of each icon, the colour the books print (`--dmg-*` in index.css). */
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

/** The marks the books put before an attack (melee, ranged) and a spell in a stat block. */
export const ACTION_ICON: Record<keyof typeof ACTION_GLYPH, IconType> = {
  melee: glyphIcon(ACTION_GLYPH.melee),
  ranged: glyphIcon(ACTION_GLYPH.ranged),
  spell: glyphIcon(ACTION_GLYPH.spell),
};

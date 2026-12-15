import type { EntrySummary } from '../../api/types';
import { featurePools } from './featurePools';
import { heroicBudget } from './heroic';
import { assignedLevels, classLevel, freeLevels } from './levels';
import { bondLimit, MIN_CLASSES, type Character } from './model';
import { spellGroups, type Lookup } from './spells';
import { diceFitLevel } from './stats';

/** The tabs a row of the checklist can lead to; `null` is the header's dice. */
export type ProgressTab =
  | 'classes'
  | 'feiticos'
  | 'caracteristicas'
  | 'equipamento'
  | 'lacos';

export type ProgressId =
  | 'classes'
  | 'levels'
  | 'dice'
  | 'spells'
  | 'heroic'
  | 'features'
  | 'equipment'
  | 'bonds';

/**
 * One line of "O que falta". A `required` item that is not `done` stops the
 * character from being ready to play; an optional one never does, and is only
 * a count.
 */
export interface ProgressItem {
  id: ProgressId;
  /** Where to fix it; null for the base dice, which are in the sheet header. */
  tab: ProgressTab | null;
  label: string;
  required: boolean;
  done: boolean;
  /** A short count or state: "8 de 12", "Elementalista 5 · Guardião 3". */
  detail: string;
}

const plural = (n: number, one: string, many: string) =>
  `${n} ${n === 1 ? one : many}`;

function classesItem(ch: Character): ProgressItem {
  const n = ch.classes.length;
  const names = ch.classes.map((c) => `${c.name} ${classLevel(c)}`);
  const done = n >= MIN_CLASSES;
  return {
    id: 'classes',
    tab: 'classes',
    label: 'Classes',
    required: true,
    done,
    detail: done
      ? names.join(' · ')
      : `${n} de ${MIN_CLASSES}${n > 0 ? ` (${names.join(' · ')})` : ''}`,
  };
}

function levelsItem(ch: Character): ProgressItem {
  const free = freeLevels(ch);
  const count = `${assignedLevels(ch)} de ${ch.level}`;
  return {
    id: 'levels',
    tab: 'classes',
    label: 'Níveis em Poderes',
    required: true,
    done: free === 0,
    detail: free < 0 ? `${count}, ${-free} acima do nível` : count,
  };
}

function diceItem(ch: Character): ProgressItem {
  const done = diceFitLevel(ch);
  return {
    id: 'dice',
    tab: null,
    label: 'Dados básicos',
    required: true,
    done,
    detail: done ? 'combinam com o nível' : 'não combinam com o nível',
  };
}

/** One Spell group per Skill that grants Spells; null when the character has none. */
function spellsItem(ch: Character, lookup: Lookup): ProgressItem | null {
  const groups = spellGroups(ch, lookup);
  if (groups.length === 0) return null;
  const picked = groups.reduce((n, g) => n + g.picks.length, 0);
  const size = groups.reduce((n, g) => n + g.size, 0);
  const over = groups.reduce((n, g) => n + g.over, 0);
  const open = groups.some((g) => g.picks.length < g.size);
  return {
    id: 'spells',
    tab: 'feiticos',
    label: 'Feitiços',
    required: true,
    done: !open && over === 0,
    detail:
      over > 0
        ? `${picked} de ${size}, ${over} acima do limite`
        : `${picked} de ${size}`,
  };
}

/** Shown once a Class is mastered or a Heroic Skill is held; Heroic Skills open at level 10. */
function heroicItem(ch: Character): ProgressItem | null {
  const budget = heroicBudget(ch);
  const held = ch.heroicSkills.length;
  if (budget === 0 && held === 0) return null;
  return {
    id: 'heroic',
    tab: 'classes',
    label: 'Poderes Heroicos',
    required: false,
    done: held >= budget,
    detail: `${held} de ${budget}`,
  };
}

function featuresItem(
  ch: Character,
  lookup: Lookup,
  entries: EntrySummary[],
): ProgressItem {
  // The camp activities are a fixed pool every character has; only the
  // Skills' pools say how many features the Classes give.
  const pools = featurePools(ch, lookup, entries).filter(
    (p) => p.source !== 'camp-activity' && p.size > 0,
  );
  const have = ch.features.length;
  if (pools.length === 0) {
    return {
      id: 'features',
      tab: 'caracteristicas',
      label: 'Características',
      required: false,
      done: have > 0,
      detail: plural(have, 'característica', 'características'),
    };
  }
  const size = pools.reduce((n, p) => n + p.size, 0);
  const count = pools.reduce((n, p) => n + p.count, 0);
  const over = pools.reduce((n, p) => n + p.over, 0);
  const open = pools.some((p) => p.count < p.size);
  return {
    id: 'features',
    tab: 'caracteristicas',
    label: 'Características',
    required: false,
    done: !open && over === 0,
    detail:
      over > 0 ? `${count} de ${size}, ${over} acima do limite` : `${count} de ${size}`,
  };
}

function equipmentItem(ch: Character): ProgressItem {
  const n = ch.equipment.items.length;
  return {
    id: 'equipment',
    tab: 'equipamento',
    label: 'Equipamento',
    required: false,
    done: n > 0,
    detail: n === 0 ? 'nenhum item' : plural(n, 'item', 'itens'),
  };
}

function bondsItem(ch: Character): ProgressItem {
  const n = ch.bonds.length;
  const limit = bondLimit(ch);
  return {
    id: 'bonds',
    tab: 'lacos',
    label: 'Laços',
    required: false,
    done: n >= limit,
    detail: n > limit ? `${n} de ${limit}, acima do limite` : `${n} de ${limit}`,
  };
}

/**
 * What the character still needs, in the order of the build: Classes, levels
 * spent, dice, Spells (when a Skill grants any), then the optional counts. The
 * Skill levels and the Spell groups are the same ones the tabs use, so the two
 * never disagree. Nothing here changes the character.
 */
export function progressItems(
  ch: Character,
  lookup: Lookup,
  entries: EntrySummary[],
): ProgressItem[] {
  return [
    classesItem(ch),
    levelsItem(ch),
    diceItem(ch),
    spellsItem(ch, lookup),
    heroicItem(ch),
    featuresItem(ch, lookup, entries),
    equipmentItem(ch),
    bondsItem(ch),
  ].filter((item): item is ProgressItem => item !== null);
}

/** The required items still open. */
export function missingRequired(items: ProgressItem[]): ProgressItem[] {
  return items.filter((i) => i.required && !i.done);
}

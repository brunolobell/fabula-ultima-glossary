import type { UpdateOptions } from '../../hooks/useCharacter';
import type { Character, SpellPick } from '../../lib/character/model';

/**
 * Applies a change to the character being edited (see `useCharacter`). A
 * "Remover" passes `{ undo, row }`: the label of the one step that can be
 * taken back and the `data-row` that gets the focus again.
 */
export type Edit = (
  fn: (c: Character) => Character,
  options?: UpdateOptions,
) => void;

/** The list without `item` when it has it, with it at the end when not. */
export function toggled<T>(list: T[], item: T): T[] {
  return list.includes(item)
    ? list.filter((x) => x !== item)
    : [...list, item];
}

/** The Antonio uppercase label of a field. */
export const LABEL = 'font-heading text-label uppercase tracking-wider';

const pickIds = new WeakMap<SpellPick, number>();
let lastPickId = 0;

/**
 * A list key that stays with the pick object. A position would hand a removed
 * row's focused "Remover" to the next Spell, and a second Enter would delete it.
 */
export function pickKey(pick: SpellPick): number {
  let id = pickIds.get(pick);
  if (id === undefined) pickIds.set(pick, (id = ++lastPickId));
  return id;
}

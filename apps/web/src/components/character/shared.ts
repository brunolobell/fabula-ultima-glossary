import type { Character } from '../../lib/character/model';

/** Applies a change to the character being edited (see `useCharacter`). */
export type Edit = (fn: (c: Character) => Character) => void;

/** The Antonio uppercase label of a field. */
export const LABEL = 'font-heading text-label uppercase tracking-wider';

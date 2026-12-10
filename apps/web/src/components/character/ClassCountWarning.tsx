import { freeLevels } from '../../lib/character/levels';
import { MIN_CLASSES, type Character } from '../../lib/character/model';

/** A warning, never a block, while the character has fewer Classes than the book asks. */
export function ClassCountWarning({ character }: { character: Character }) {
  if (character.classes.length >= MIN_CLASSES) return null;
  return (
    <p className="text-primary">
      Escolha pelo menos {MIN_CLASSES} classes.
      {freeLevels(character) <= 0 &&
        ' Para adicionar outra, remova um nível de um Poder.'}
    </p>
  );
}

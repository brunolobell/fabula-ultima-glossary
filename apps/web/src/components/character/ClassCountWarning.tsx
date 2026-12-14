import { freeLevels } from '../../lib/character/levels';
import { MIN_CLASSES, type Character } from '../../lib/character/model';
import { LiveRegion, Notice } from './Notice';

/** A warning, never a block, while the character has fewer Classes than the book asks. */
export function ClassCountWarning({ character }: { character: Character }) {
  // The region stays while the warning comes and goes, so a Class removed
  // down to one is announced; one already short on load is not.
  return (
    <LiveRegion>
      {character.classes.length < MIN_CLASSES && (
        <Notice className="my-3">
          <p>
            Escolha pelo menos {MIN_CLASSES} classes: a ficha tem{' '}
            {character.classes.length}.
          </p>
          {freeLevels(character) <= 0 && (
            <p className="mt-1 text-ink">
              Todos os níveis já estão em Poderes; para adicionar outra classe,
              remova um nível de um Poder.
            </p>
          )}
        </Notice>
      )}
    </LiveRegion>
  );
}

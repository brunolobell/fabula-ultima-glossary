import { freeLevels } from '../../lib/character/levels';
import { MIN_CLASSES, type Character } from '../../lib/character/model';
import { LiveRegion, Notice } from './Notice';

/**
 * A calm cue, never a block, while the character holds some Classes but fewer
 * than the book asks ("Classe 1 de 2 no mínimo"). With none there is nothing to
 * say here: the Classes tab already asks for the first one and Visão geral
 * lists "Classes: nenhuma", so the first tap is not met by a warning.
 */
export function ClassCountWarning({ character }: { character: Character }) {
  const count = character.classes.length;
  // The region stays while the cue comes and goes, so a Class removed down to
  // one is announced; one already short on load is not.
  return (
    <LiveRegion>
      {count > 0 && count < MIN_CLASSES && (
        <Notice tone="info" className="my-3">
          <p>
            Classe {count} de {MIN_CLASSES} no mínimo: escolha mais uma.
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

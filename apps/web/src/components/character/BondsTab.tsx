import { bondLimit, type Character } from '../../lib/character/model';
import { BondsFields } from './BondsFields';
import { Notice } from './Notice';
import type { Edit } from './shared';

/** The "Laços" tab: the Bonds form, open. */
export function BondsTab({
  character,
  update,
}: {
  character: Character;
  update: Edit;
}) {
  return (
    <section aria-labelledby="lacos-titulo">
      <h2 id="lacos-titulo" data-home="bond" className="h-tertiary">
        Laços{' '}
        <span className="text-muted tabular-nums">
          ({character.bonds.length} de {bondLimit(character)})
        </span>
      </h2>
      {character.bonds.length > bondLimit(character) && (
        <Notice tone="warning" className="mb-3">
          <p>
            Há {character.bonds.length - bondLimit(character)}{' '}
            {character.bonds.length - bondLimit(character) === 1
              ? 'laço'
              : 'laços'}{' '}
            a mais que o máximo. Remova{' '}
            {character.bonds.length - bondLimit(character) === 1
              ? 'um'
              : character.bonds.length - bondLimit(character)}{' '}
            ou aumente o máximo em Ajustes.
          </p>
        </Notice>
      )}
      <BondsFields character={character} update={update} />
    </section>
  );
}

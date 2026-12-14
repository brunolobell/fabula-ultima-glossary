import { MAX_BONDS, type Character } from '../../lib/character/model';
import { BondsFields } from './BondsFields';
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
          ({character.bonds.length} de {MAX_BONDS})
        </span>
      </h2>
      <BondsFields character={character} update={update} />
    </section>
  );
}

import { MIN_CLASSES, type Character } from '../../lib/character/model';
import type { Stats } from '../../lib/character/stats';
import { AffinitiesCard } from './cards/AffinitiesCard';
import { AttributeSteps } from './cards/AttributesCard';
import { ResourcesFields } from './cards/IdentityCard';
import { StateRow } from './cards/StateRow';
import { Notice } from './Notice';
import { PlayLegend } from './PlayLegend';
import { DerivedPairs } from './VitalsStrip';
import type { Edit } from './shared';
import type { TabId } from './tabs';

/**
 * The "Mesa" tab (Jogar): what changes while playing, in the order a fight
 * asks for it. Estado (Crise, Guarda, Conditions), Recursos, Dados em jogo,
 * Afinidades. Plain sections under a hairline heading, no cards.
 */
export function MesaTab({
  character,
  update,
  stats,
  onBuild,
}: {
  character: Character;
  update: Edit;
  stats: Stats;
  /** Switches to Montar, on `tab`. */
  onBuild: (tab: TabId) => void;
}) {
  const count = character.classes.length;
  return (
    <div>
      {count === 0 ? (
        <Notice className="mt-4">
          <p>Esta ficha ainda não tem classe.</p>
          <button
            type="button"
            className="chip mt-2"
            onClick={() => onBuild('classes')}
          >
            Ir para Montar
          </button>
        </Notice>
      ) : (
        count < MIN_CLASSES && (
          <Notice className="mt-4">
            <p>
              A ficha tem {count} classe; o livro pede pelo menos {MIN_CLASSES}.
            </p>
            <button
              type="button"
              className="chip mt-2"
              onClick={() => onBuild('classes')}
            >
              Ir para Montar
            </button>
          </Notice>
        )
      )}

      <section aria-labelledby="mesa-estado">
        <h2 id="mesa-estado" className="h-tertiary">
          Estado
        </h2>
        <StateRow character={character} update={update} stats={stats} />
      </section>

      <section aria-labelledby="mesa-recursos">
        <h2 id="mesa-recursos" className="h-tertiary">
          Recursos
        </h2>
        <ResourcesFields character={character} update={update} />
      </section>

      <section aria-labelledby="mesa-dados">
        <h2 id="mesa-dados" className="h-tertiary">
          Dados em jogo
        </h2>
        <AttributeSteps character={character} update={update} />
        {/* The header has them from lg. */}
        <DerivedPairs stats={stats} className="mt-3 lg:hidden" />
      </section>

      <AffinitiesCard character={character} update={update} />
      <PlayLegend />
    </div>
  );
}

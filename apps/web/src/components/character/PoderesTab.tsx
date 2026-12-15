import { useState } from 'react';
import type { EntrySummary } from '../../api/types';
import type { Character } from '../../lib/character/model';
import {
  filterPowers,
  hasMultiLevel,
  heldPowers,
  powerCount,
  type HeldPower,
} from '../../lib/character/powers';
import { Notice } from './Notice';
import { PoderRow } from './PoderRow';
import { LABEL } from './shared';
import type { TabId } from './tabs';

/** From this many rows the tab offers a name filter (about four phone screens). */
export const FILTER_FROM = 12;

const list = 'divide-y divide-line border-b border-line';

/**
 * The "Poderes" tab (Jogar): what the character holds, to read. Per Class its
 * Skills with their NP, then the Poderes Heroicos; each row has the summary and
 * the book's full text on demand. Read-only: raising, lowering and removing are
 * in Montar. The headings are hairline bands like Mesa's, the rows a plain list.
 */
export function PoderesTab({
  character,
  bySlug,
  onBuild,
}: {
  character: Character;
  bySlug: ReadonlyMap<string, EntrySummary>;
  /** Switches to Montar, on `tab`. */
  onBuild: (tab: TabId) => void;
}) {
  const [filter, setFilter] = useState('');
  const held = heldPowers(character, bySlug);
  const total = powerCount(held);
  const filterable = total > FILTER_FROM;
  const shown = filterable ? filterPowers(held, filter) : held;
  const empty = total === 0;

  if (character.classes.length === 0) {
    return (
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
    );
  }

  const heading = (id: string, name: string, level?: string) => (
    <h2
      id={id}
      className="h-tertiary flex flex-wrap items-baseline justify-between gap-x-3"
    >
      <span>{name}</span>
      {level && <span className="text-label">{level}</span>}
    </h2>
  );

  return (
    <div>
      {empty ? (
        <Notice className="mt-4">
          <p>Nenhum poder ainda. Escolha poderes em Montar.</p>
          <button
            type="button"
            className="chip mt-2"
            onClick={() => onBuild('classes')}
          >
            Ir para Montar
          </button>
        </Notice>
      ) : (
        hasMultiLevel(held) && (
          <p className="mt-4 text-meta">
            NP é o nível de poder. Onde o texto diz NP, use o número ao lado do
            nome.
          </p>
        )
      )}

      {filterable && (
        <label className="mt-4 flex flex-col gap-1">
          <span className={LABEL}>Filtrar poderes</span>
          <input
            type="search"
            className="field"
            value={filter}
            onChange={(event) => setFilter(event.target.value)}
          />
        </label>
      )}

      {shown.classes.map((c) => (
        <section key={c.slug} aria-labelledby={`poderes-${c.slug}`}>
          {heading(
            `poderes-${c.slug}`,
            c.name,
            c.mastered ? 'Dominada' : `Nível ${c.level}`,
          )}
          {c.powers.length === 0 ? (
            <p className="text-muted">Nenhum poder ainda.</p>
          ) : (
            <PowerList powers={c.powers} bySlug={bySlug} />
          )}
        </section>
      ))}

      {shown.heroics.length > 0 && (
        <section aria-labelledby="poderes-heroicos-jogar">
          {heading('poderes-heroicos-jogar', 'Poderes Heroicos')}
          <PowerList powers={shown.heroics} bySlug={bySlug} />
        </section>
      )}

      {filterable &&
        filter.trim() !== '' &&
        shown.classes.length === 0 &&
        shown.heroics.length === 0 && (
          <p className="mt-3">Nenhum poder com esse nome.</p>
        )}
    </div>
  );
}

function PowerList({
  powers,
  bySlug,
}: {
  powers: HeldPower[];
  bySlug: ReadonlyMap<string, EntrySummary>;
}) {
  return (
    <ul className={list}>
      {powers.map((p) => (
        <PoderRow key={p.slug} power={p} bySlug={bySlug} />
      ))}
    </ul>
  );
}

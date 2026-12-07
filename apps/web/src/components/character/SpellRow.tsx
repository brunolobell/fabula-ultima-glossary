import { Link } from 'react-router-dom';
import type { EntrySummary, SpellDetails } from '../../api/types';
import type { SpellPick } from '../../lib/character/model';
import { costOnly, removeSpell } from '../../lib/character/spells';
import { SPECIES_LABEL } from '../../lib/creatures';
import { entryPath } from '../../lib/entryTypes';
import { MissingEntry } from './ClassCard';
import type { Edit } from './shared';

/**
 * One picked Spell as a list row: its name (a link for a Spell Entry), PM,
 * Alvo, Duração, whether it is offensive and, when typed, the Species.
 */
export function SpellRow({
  pick,
  bySlug,
  update,
  onRemoved,
}: {
  /** The same object as in `Character.spells`, which is how it is removed. */
  pick: SpellPick;
  bySlug: ReadonlyMap<string, EntrySummary>;
  update: Edit;
  /** Moves focus off the row, which is about to go. */
  onRemoved: () => void;
}) {
  const remove = () => {
    update((c) => removeSpell(c, c.spells.indexOf(pick)));
    onRemoved();
  };
  const found = pick.slug ? bySlug.get(pick.slug) : undefined;
  const entry = found?.type === 'spell' ? found : undefined;
  const spell = pick.typed ?? (entry?.details as SpellDetails | undefined);

  if (!spell) {
    return (
      <li className="py-2">
        <MissingEntry name={pick.name} onRemove={remove} />
      </li>
    );
  }

  const name = entry?.name ?? pick.name;
  const species = pick.typed?.species;
  const cost = costOnly(spell.mpCost);
  const facts = [
    cost && `PM ${cost}`,
    spell.target && `Alvo: ${spell.target}`,
    spell.duration && `Duração: ${spell.duration}`,
    spell.offensive && 'ofensivo',
    species && SPECIES_LABEL[species],
  ]
    .filter(Boolean)
    .join(' · ');

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div className="min-w-0 flex-1">
        {entry ? (
          <Link to={entryPath(entry)} className="tap">
            {name}
          </Link>
        ) : (
          <span className="font-bold">{name}</span>
        )}
        <p className="text-meta">{facts}</p>
      </div>
      <button
        type="button"
        className="chip"
        aria-label={`Remover ${name}`}
        onClick={remove}
      >
        Remover
      </button>
    </li>
  );
}

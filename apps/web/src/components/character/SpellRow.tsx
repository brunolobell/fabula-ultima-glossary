import type { EntrySummary, SpellDetails } from '../../api/types';
import type { SpellPick } from '../../lib/character/model';
import { costOnly, removeSpell } from '../../lib/character/spells';
import { removedLabel } from '../../lib/character/undoLabels';
import { SPECIES_LABEL } from '../../lib/creatures';
import { MissingEntry } from './ClassCard';
import { EntrySummaryText } from './EntryFullText';
import { EntryLink } from './EntryLink';
import { pickKey, type Edit } from './shared';

/**
 * One picked Spell as a list row: its name (a link for a Spell Entry), PM,
 * Alvo, Duração, whether it is offensive and, when typed, the Species.
 */
export function SpellRow({
  pick,
  bySlug,
  update,
}: {
  /** The same object as in `Character.spells`, which is how it is removed. */
  pick: SpellPick;
  bySlug: ReadonlyMap<string, EntrySummary>;
  update: Edit;
}) {
  const found = pick.slug ? bySlug.get(pick.slug) : undefined;
  const entry = found?.type === 'spell' ? found : undefined;
  const spell = pick.typed ?? (entry?.details as SpellDetails | undefined);
  const row = `spell:${pickKey(pick)}`;
  /** One step of undo; the notice takes the focus (the row's button is gone). */
  const remove = () =>
    update((c) => removeSpell(c, c.spells.indexOf(pick)), {
      undo: removedLabel(entry?.name ?? pick.name),
      row,
    });

  if (!spell) {
    return (
      <li data-row={row} className="py-2">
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
    <li data-row={row} className="py-2">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="min-w-0 flex-1">
          {entry ? (
            <EntryLink entry={entry} summaryShown />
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
      </div>
      {entry && <EntrySummaryText entry={entry} bySlug={bySlug} />}
    </li>
  );
}

import { useId } from 'react';
import { Link } from 'react-router-dom';
import type { EntrySummary } from '../../api/types';
import {
  budget,
  detailsOf,
  removeItem,
} from '../../lib/character/equipment';
import {
  MAX_COUNT,
  type Character,
  type OwnedItem,
} from '../../lib/character/model';
import { removedLabel } from '../../lib/character/undoLabels';
import { entryPath } from '../../lib/entryTypes';
import { equipmentPrice } from '../../lib/statCells';
import { MissingEntry } from './ClassCard';
import { EquipmentCatalog } from './EquipmentCatalog';
import { EquipmentSlots } from './EquipmentSlots';
import { NumberInput } from './NumberInput';
import { LABEL, type Edit } from './shared';

const zenit = (n: number) => `${n.toLocaleString('pt-BR')} z`;

interface Props {
  character: Character;
  update: Edit;
  bySlug: ReadonlyMap<string, EntrySummary>;
}

/** "Mochila": every owned item that is not in a slot. */
function Backpack({ character, update, bySlug }: Props) {
  const headingId = useId();
  const { items, slots } = character.equipment;
  const worn = new Set(Object.values(slots));
  const bag = items.filter((i) => !worn.has(i.id));

  /** One step of undo: the snapshot also holds the zênites the refund changed. */
  const remove = (item: OwnedItem) =>
    update((c) => removeItem(c, item.id), {
      undo: removedLabel(item.name),
      row: `item:${item.id}`,
    });

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} data-home="item" className="h-tertiary">
        Mochila
      </h2>
      {bag.length === 0 ? (
        <p>A Mochila está vazia.</p>
      ) : (
        <ul className="divide-y divide-line border-b border-line">
          {bag.map((item) => {
            const entry = bySlug.get(item.slug);
            const details = detailsOf(item.slug, (s) => bySlug.get(s));
            return (
              <li
                key={item.id}
                data-row={`item:${item.id}`}
                className="py-2"
              >
                {!entry || !details ? (
                  <MissingEntry
                    name={item.name}
                    onRemove={() => remove(item)}
                  />
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <Link to={entryPath(entry)} className="tap">
                        {entry.name}
                      </Link>
                      <p className="text-meta tabular-nums">{equipmentPrice(details)}</p>
                    </div>
                    <button
                      type="button"
                      className="chip"
                      aria-label={`Remover ${item.name}`}
                      onClick={() => remove(item)}
                    >
                      Remover
                    </button>
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}

/** The "Equipamento" tab: the money, the four slots, the Mochila and the shop. */
export function EquipmentTab({
  entries,
  ...props
}: Props & {
  /** The whole entry index. */
  entries: EntrySummary[];
}) {
  const { character, update } = props;
  const zenitId = useId();

  return (
    <div>
      {/* The one place the money is edited: buying and removing items moves it. */}
      <div className="mt-4 flex w-fit flex-col gap-1">
        <label htmlFor={zenitId} className={LABEL}>
          Zênites
        </label>
        <div className="flex items-center gap-2">
          <NumberInput
            id={zenitId}
            min={0}
            max={MAX_COUNT}
            className="w-32"
            value={character.zenit}
            onChange={(n) =>
              update((c) => ({ ...c, zenit: Math.trunc(n) }))
            }
          />
          <span aria-hidden="true" className="font-bold">
            z
          </span>
        </div>
      </div>
      {character.level > 5 && (
        <p className="text-meta">
          Criando acima do nível 5, o livro sugere{' '}
          {zenit(budget(character.level))} de dinheiro inicial: ajuste o campo
          Zênites.
        </p>
      )}
      <EquipmentSlots {...props} />
      <Backpack {...props} />
      <EquipmentCatalog
        character={character}
        update={update}
        entries={entries}
      />
    </div>
  );
}

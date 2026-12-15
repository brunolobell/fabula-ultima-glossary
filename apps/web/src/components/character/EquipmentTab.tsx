import { useId, useRef, useState } from 'react';
import type { CustomWeaponRuleDetails, EntrySummary } from '../../api/types';
import { forgeItem, reforgeItem } from '../../lib/character/customWeapon';
import {
  budget,
  characterTraits,
  itemDetails,
  removeItem,
} from '../../lib/character/equipment';
import { newId } from '../../lib/character/id';
import {
  DEFAULT_CUSTOM_NAME,
  MAX_COUNT,
  type Character,
  type OwnedItem,
} from '../../lib/character/model';
import { removedLabel } from '../../lib/character/undoLabels';
import { equipmentPrice } from '../../lib/statCells';
import { MissingEntry } from './ClassCard';
import { CustomWeaponDialog } from './CustomWeaponDialog';
import { CustomWeaponInfo } from './CustomWeaponInfo';
import { EntryLink } from './EntryLink';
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

/** The Rule whose `details` carry the Custom Weapon numbers. */
const CUSTOM_WEAPON_RULE = 'armas-personalizadas';

/** "Mochila": every owned item that is not in a slot. */
function Backpack({
  character,
  update,
  bySlug,
  onEdit,
}: Props & { onEdit?: (item: OwnedItem) => void }) {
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
            const details = itemDetails(item, (s) => bySlug.get(s));
            if (item.custom) {
              return (
                <li
                  key={item.id}
                  data-row={`item:${item.id}`}
                  className="py-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <CustomWeaponInfo item={item} />
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {onEdit && (
                        <button
                          type="button"
                          className="chip"
                          aria-label={`Editar ${item.name}`}
                          onClick={() => onEdit(item)}
                        >
                          Editar
                        </button>
                      )}
                      <button
                        type="button"
                        className="chip"
                        aria-label={`Remover ${item.name}`}
                        onClick={() => remove(item)}
                      >
                        Remover
                      </button>
                    </div>
                  </div>
                </li>
              );
            }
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
                      <EntryLink entry={entry} />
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
  const { character, update, bySlug } = props;
  const zenitId = useId();
  const rules = bySlug.get(CUSTOM_WEAPON_RULE)?.details as
    | CustomWeaponRuleDetails
    | undefined;
  const canForge = rules?.forge === 'custom-weapon';
  // `itemId` is the weapon being edited; null forges a new one.
  const [forging, setForging] = useState<{ itemId: string | null } | null>(
    null,
  );
  const [forgeStatus, setForgeStatus] = useState('');
  const opener = useRef<HTMLElement | null>(null);
  const openForge = (itemId: string | null) => {
    opener.current = document.activeElement as HTMLElement | null;
    setForging({ itemId });
  };
  const editing =
    forging?.itemId != null
      ? character.equipment.items.find((i) => i.id === forging.itemId)
      : undefined;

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
      <EquipmentSlots
        {...props}
        onEdit={canForge ? (item) => openForge(item.id) : undefined}
      />
      <Backpack
        {...props}
        onEdit={canForge ? (item) => openForge(item.id) : undefined}
      />
      <EquipmentCatalog
        character={character}
        update={update}
        entries={entries}
        onForge={canForge ? () => openForge(null) : undefined}
        forgeStatus={forgeStatus}
      />
      {canForge && forging && (forging.itemId === null || editing?.custom) && (
        <CustomWeaponDialog
          rules={rules}
          editing={
            editing?.custom
              ? {
                  name: editing.name,
                  weapon: editing.custom,
                  paid: editing.paid ?? 0,
                }
              : undefined
          }
          zenits={character.zenit}
          classTraits={characterTraits(character, (s) => bySlug.get(s))}
          onSave={(name, weapon, price) => {
            const shown = name.trim() || DEFAULT_CUSTOM_NAME;
            if (editing) {
              update((c) => reforgeItem(c, editing.id, name, weapon, price));
              setForgeStatus(`Arma atualizada: ${shown}.`);
            } else {
              update((c) => forgeItem(c, newId(), name, weapon, price));
              setForgeStatus(`Forjada e adicionada à Mochila: ${shown}.`);
            }
          }}
          onClose={() => setForging(null)}
          returnFocus={() => opener.current?.focus()}
        />
      )}
    </div>
  );
}

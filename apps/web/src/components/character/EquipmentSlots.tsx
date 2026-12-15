import { useId } from 'react';
import type { EntrySummary, EquipmentDetails } from '../../api/types';
import { decorateChecks } from '../../lib/check';
import { customSummary } from '../../lib/character/customWeapon';
import {
  canEquip,
  equip,
  equippedNumbers,
  fitsSlot,
  itemDetails,
  itemIn,
  characterTraits,
  martialWarnings,
  offHandTaken,
  removeItem,
  SLOT_LABEL,
  unequip,
} from '../../lib/character/equipment';
import {
  SLOT_IDS,
  type Character,
  type OwnedItem,
  type SlotId,
} from '../../lib/character/model';
import { currentDice } from '../../lib/character/stats';
import { removedLabel } from '../../lib/character/undoLabels';
import { EntryLink } from './EntryLink';
import { LiveRegion, Notice } from './Notice';
import { LABEL, type Edit } from './shared';

/** "Precisão (DES + AST) +1 · Dano RA + 4 físico · uma mão · corpo a corpo". */
function attackLine(d: EquipmentDetails): string {
  const bonus = d.accuracyBonus ?? 0;
  return [
    `Precisão (${d.accuracy})${bonus ? ` ${bonus > 0 ? '+' : ''}${bonus}` : ''}`,
    `Dano RA + ${d.damage} ${d.damageType}`,
    d.hands === 2 ? 'duas mãos' : 'uma mão',
    d.range === 'ranged' ? 'à distância' : 'corpo a corpo',
  ].join(' · ');
}

/** What is wrong with the item of a slot, in the words shown under it. */
function slotWarnings(
  slot: SlotId,
  details: EquipmentDetails,
  state: { fits: boolean; martial: boolean; unreadable: boolean },
): string[] {
  const out: string[] = [];
  if (!state.fits) {
    out.push(
      slot === 'mainHand' && details.kind === 'shield'
        ? 'Um escudo só vai na mão principal com o Poder Duplo Escudeiro. Ele não conta nos números.'
        : 'Este item não cabe neste espaço e não conta nos números.',
    );
  }
  if (state.martial) out.push('Nenhuma classe permite este item marcial.');
  if (state.unreadable) {
    out.push(
      'Não foi possível ler um valor deste item: esse valor não conta nos números.',
    );
  }
  return out;
}

/**
 * "Equipado": a select per slot, with the attack of a weapon and the warnings
 * under it. "Vazio" sends the item back to the Mochila; "Remover" drops it.
 */
export function EquipmentSlots({
  character,
  update,
  bySlug,
  onEdit,
}: {
  character: Character;
  update: Edit;
  bySlug: ReadonlyMap<string, EntrySummary>;
  /** Opens a forged weapon in the forge; absent when the Rule is missing. */
  onEdit?: (item: OwnedItem) => void;
}) {
  const headingId = useId();
  const ids = useId();
  const lookup = (slug: string) => bySlug.get(slug);
  const traits = characterTraits(character, lookup);
  const martial = martialWarnings(character, lookup, traits);
  const { unreadable } = equippedNumbers(
    character,
    lookup,
    currentDice(character),
  );

  const optionLabel = (item: OwnedItem, slot: SlotId) => {
    if (!itemDetails(item, lookup)) {
      return `Entrada não encontrada: ${item.name}`;
    }
    const other = SLOT_IDS.find(
      (s) => s !== slot && character.equipment.slots[s] === item.id,
    );
    return other
      ? `${item.name} (${SLOT_LABEL[other].toLowerCase()})`
      : item.name;
  };

  const choose = (slot: SlotId, id: string) =>
    update((c) => (id ? equip(c, id, slot, lookup) : unequip(c, slot)));

  /** One step of undo: the snapshot also holds the zênites the refund changed. */
  const remove = (item: OwnedItem) =>
    update((c) => removeItem(c, item.id), {
      undo: removedLabel(item.name),
      row: `item:${item.id}`,
    });

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} data-home="item" className="h-tertiary">
        Equipado
      </h2>
      <ul className="grid gap-4 sm:grid-cols-2">
        {SLOT_IDS.map((slot) => {
          const item = itemIn(character, slot);
          const entry = item && bySlug.get(item.slug);
          const details = item && itemDetails(item, lookup);
          const blocked =
            slot === 'offHand' && !item && offHandTaken(character, lookup);
          const note = `${ids}-${slot}`;
          return (
            <li
              key={slot}
              data-row={item ? `item:${item.id}` : undefined}
              className="min-w-0"
            >
              <label className="flex flex-col gap-1">
                <span className={LABEL}>{SLOT_LABEL[slot]}</span>
                <select
                  className="field w-full"
                  aria-describedby={blocked ? note : undefined}
                  disabled={blocked}
                  value={item?.id ?? ''}
                  onChange={(event) => choose(slot, event.target.value)}
                >
                  <option value="">Vazio</option>
                  {character.equipment.items
                    .filter(
                      (i) =>
                        i.id === item?.id ||
                        canEquip(character, i.id, slot, lookup),
                    )
                    .map((i) => (
                      <option key={i.id} value={i.id}>
                        {optionLabel(i, slot)}
                      </option>
                    ))}
                </select>
              </label>
              {blocked && (
                <p id={note} className="mt-1 text-meta">
                  Ocupada pela arma de duas mãos
                </p>
              )}
              {item?.custom
                ? customSummary(item.custom).map((line) => (
                    <p key={line} className="mt-1 text-meta">
                      {decorateChecks(line)}
                    </p>
                  ))
                : details?.kind === 'weapon' && (
                    <p className="mt-1 text-meta">
                      {decorateChecks(attackLine(details))}
                    </p>
                  )}
              {/* The region stays, so a warning that comes later (a lost
                  Skill, a hand taken) is announced. */}
              <LiveRegion>
                {item && !details && (
                  <Notice className="mt-2">
                    <p>Entrada não encontrada: {item.name}</p>
                  </Notice>
                )}
                {details &&
                  slotWarnings(slot, details, {
                    fits: fitsSlot(character, slot, lookup),
                    martial: martial[slot],
                    unreadable: unreadable.includes(item.name),
                  }).map((warning) => (
                    <Notice key={warning} className="mt-2">
                      <p>{warning}</p>
                    </Notice>
                  ))}
              </LiveRegion>
              {item && (
                <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2">
                  <button
                    type="button"
                    className="chip"
                    aria-label={`Remover ${item.name}`}
                    onClick={() => remove(item)}
                  >
                    Remover
                  </button>
                  {item.custom && onEdit && (
                    <button
                      type="button"
                      className="chip"
                      aria-label={`Editar ${item.name}`}
                      onClick={() => onEdit(item)}
                    >
                      Editar
                    </button>
                  )}
                  {item.custom && (
                    <span className="text-meta text-muted">Personalizada</span>
                  )}
                  {/* The select cannot hold a link, so the name is one here:
                      it opens the page and shows the summary on hover. */}
                  {entry && <EntryLink entry={entry} />}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

import { useId } from 'react';
import { Link } from 'react-router-dom';
import type { EntrySummary, EquipmentDetails } from '../../api/types';
import { decorateChecks } from '../../lib/check';
import {
  canEquip,
  detailsOf,
  equip,
  equippedNumbers,
  fitsSlot,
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
import { entryPath } from '../../lib/entryTypes';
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
 * under it. "—" sends the item back to the Mochila; "Remover" drops it.
 */
export function EquipmentSlots({
  character,
  update,
  bySlug,
}: {
  character: Character;
  update: Edit;
  bySlug: ReadonlyMap<string, EntrySummary>;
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
    if (!detailsOf(item.slug, lookup)) {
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
          const details = item && detailsOf(item.slug, lookup);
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
                  <option value="">—</option>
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
              {details?.kind === 'weapon' && (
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
                  {entry && (
                    <Link
                      to={entryPath(entry)}
                      className="tap"
                      aria-label={`Abrir página de ${entry.name}`}
                    >
                      Abrir página
                    </Link>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

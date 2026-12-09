import type { EntrySummary } from '../../api/types';
import {
  CHOICES,
  effectChoice,
  effectUsed,
  FLAVOR_PAIRS,
  pairKey,
  pairLabel,
  recordedPairs,
} from '../../lib/character/cookbook';
import type { Character } from '../../lib/character/model';
import { FLAVORS } from '../../lib/features';
import { LABEL } from './shared';

/**
 * The fields the Gourmet adds to the feature dialog: a recipe's pair of flavors
 * and its effect's choice, and an ingredient's flavor and quantity. A pair or a
 * choice already in use is marked, not hidden: the dialog says why it is refused.
 */

/** The 15 pairs of flavors; the value is `pairKey`. `others` leaves out the recipe being edited. */
export function PairSelect({
  others,
  value,
  onChange,
}: {
  others: Character;
  value: string;
  onChange: (pair: string) => void;
}) {
  const used = recordedPairs(others);
  return (
    <label className="flex flex-col gap-1">
      <span className={LABEL}>Combinação de sabores</span>
      <select
        className="field min-w-0"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">Escolha uma combinação</option>
        {FLAVOR_PAIRS.map((pair) => (
          <option key={pairKey(pair)} value={pairKey(pair)}>
            {pairLabel(pair)}
            {used.has(pairKey(pair)) && ' (já registrada)'}
          </option>
        ))}
      </select>
    </label>
  );
}

/** The condition, damage type or Attribute an effect asks for. */
export function ChoiceSelect({
  others,
  effect,
  value,
  onChange,
}: {
  others: Character;
  effect: EntrySummary;
  value: string;
  onChange: (choice: string) => void;
}) {
  const asks = effectChoice(effect);
  if (!asks) return null;
  const { field, pick, options } = CHOICES[asks];
  return (
    <label className="flex flex-col gap-1">
      <span className={LABEL}>{field}</span>
      <select
        className="field min-w-0"
        value={value}
        onChange={(event) => onChange(event.target.value)}
      >
        <option value="">{`Escolha ${pick}`}</option>
        {options.map((option) => (
          <option key={option} value={option}>
            {option}
            {effectUsed(others, effect.slug, option) && ' (já usado)'}
          </option>
        ))}
      </select>
    </label>
  );
}

/** An ingredient: its flavor, an optional name and a quantity. The description is the dialog's. */
export function IngredientFields({
  flavor,
  name,
  quantity,
  onFlavor,
  onName,
  onQuantity,
}: {
  flavor: string;
  name: string;
  quantity: string;
  onFlavor: (flavor: string) => void;
  onName: (name: string) => void;
  onQuantity: (quantity: string) => void;
}) {
  return (
    <>
      <label className="flex flex-col gap-1">
        <span className={LABEL}>Sabor</span>
        <select
          className="field min-w-0"
          value={flavor}
          onChange={(event) => onFlavor(event.target.value)}
        >
          <option value="">Escolha um sabor</option>
          {FLAVORS.map((f) => (
            <option key={f.id} value={f.id}>
              {f.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col gap-1">
        <span className={LABEL}>Nome</span>
        <input
          type="text"
          className="field"
          placeholder="Sem nome, vale o sabor"
          value={name}
          onChange={(event) => onName(event.target.value)}
        />
      </label>
      <label className="flex flex-col gap-1">
        <span className={LABEL}>Quantidade</span>
        <input
          type="number"
          min={1}
          step={1}
          className="field"
          value={quantity}
          onChange={(event) => onQuantity(event.target.value)}
        />
      </label>
    </>
  );
}

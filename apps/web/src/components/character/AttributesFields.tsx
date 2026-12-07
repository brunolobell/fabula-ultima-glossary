import { useId } from 'react';
import type { AttributeKey, Character, Die } from '../../lib/character/model';
import {
  ATTRIBUTE_LABEL,
  canRaise,
  currentDice,
  isAllowedBaseSet,
} from '../../lib/character/stats';
import { LABEL, type Edit } from './shared';

const KEYS: AttributeKey[] = ['des', 'vig', 'ast', 'von'];
const DICE: Die[] = [6, 8, 10, 12];
const RAISE_LEVELS = [20, 40] as const;

function DieSelect({
  attr,
  character,
  update,
}: {
  attr: AttributeKey;
  character: Character;
  update: Edit;
}) {
  const id = useId();
  const base = character.attributes[attr];
  const now = currentDice(character)[attr];
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={LABEL}>
        {ATTRIBUTE_LABEL[attr]}
      </label>
      <select
        id={id}
        className="field"
        value={base}
        onChange={(event) => {
          const die = Number(event.target.value) as Die;
          update((c) => ({
            ...c,
            attributes: { ...c.attributes, [attr]: die },
          }));
        }}
      >
        {DICE.map((d) => (
          <option key={d} value={d}>
            d{d}
          </option>
        ))}
      </select>
      {now !== base && <span className="text-meta">d{now} com aumento</span>}
    </div>
  );
}

/** The base set, its warning, and the raises at level 20 and 40 once reached. */
export function AttributesFields({
  character,
  update,
}: {
  character: Character;
  update: Edit;
}) {
  return (
    <fieldset className="mt-4">
      {/* The Attributes card already shows the heading. */}
      <legend className="sr-only">Atributos</legend>
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2">
        {KEYS.map((k) => (
          <DieSelect key={k} attr={k} character={character} update={update} />
        ))}
      </div>
      {!isAllowedBaseSet(character.attributes) && (
        <p className="mt-2 text-meta text-primary">
          Este conjunto não é um dos três conjuntos iniciais: d8/d8/d8/d8,
          d10/d8/d8/d6 ou d10/d10/d6/d6.
        </p>
      )}
      {RAISE_LEVELS.filter((at) => character.level >= at).map((at) => (
        <label key={at} className="mt-3 flex flex-col gap-1">
          <span className={LABEL}>Aumento do nível {at}</span>
          <select
            className="field"
            value={character.raises[at] ?? ''}
            onChange={(event) => {
              const key = (event.target.value || null) as AttributeKey | null;
              update((c) => ({ ...c, raises: { ...c.raises, [at]: key } }));
            }}
          >
            <option value="">Nenhum</option>
            {KEYS.map((k) => (
              <option
                key={k}
                value={k}
                disabled={
                  character.raises[at] !== k && !canRaise(character, at, k)
                }
              >
                {ATTRIBUTE_LABEL[k]}
              </option>
            ))}
          </select>
        </label>
      ))}
    </fieldset>
  );
}

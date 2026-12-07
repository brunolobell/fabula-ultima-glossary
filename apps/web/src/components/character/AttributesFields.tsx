import { useId } from 'react';
import type { AttributeKey, Character, Die } from '../../lib/character/model';
import {
  ATTRIBUTE_LABEL,
  diceFitLevel,
} from '../../lib/character/stats';
import { LABEL, type Edit } from './shared';

const KEYS: AttributeKey[] = ['des', 'vig', 'ast', 'von'];
const DICE: Die[] = [6, 8, 10, 12];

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
  return (
    <div className="flex flex-col gap-1">
      <label htmlFor={id} className={LABEL}>
        {ATTRIBUTE_LABEL[attr]}
      </label>
      <select
        id={id}
        className="field"
        value={character.attributes[attr]}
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
    </div>
  );
}

/** The base dice, and the warning for a starting set that is not allowed. */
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
      {character.level < 20 && !diceFitLevel(character) && (
        <p className="mt-2 text-meta text-primary">
          Este conjunto não é um dos três conjuntos iniciais: d8/d8/d8/d8,
          d10/d8/d8/d6 ou d10/d10/d6/d6.
        </p>
      )}
    </fieldset>
  );
}

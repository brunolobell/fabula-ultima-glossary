import { useId } from 'react';
import type {
  AttributeKey,
  Character,
  Die,
} from '../../../lib/character/model';
import {
  ATTRIBUTE_LABEL,
  currentDice,
  diceFitLevel,
  type Stats,
} from '../../../lib/character/stats';
import { LABEL, toggled, type Edit } from '../shared';
import { StateRow } from './StateRow';

const KEYS: AttributeKey[] = ['des', 'ast', 'vig', 'von'];
const DICE: Die[] = [6, 8, 10, 12];
const STEPS = [
  { field: 'increased', verb: 'Aumentar', glyph: '▲' },
  { field: 'decreased', verb: 'Reduzir', glyph: '▼' },
] as const;

/** The base die, the current one when it differs, and the two step toggles. */
function AttributeRow({
  attr,
  current,
  character,
  update,
}: {
  attr: AttributeKey;
  current: Die;
  character: Character;
  update: Edit;
}) {
  const id = useId();
  const name = ATTRIBUTE_LABEL[attr];
  const base = character.attributes[attr];
  return (
    <li className="flex flex-wrap items-center gap-1">
      <label htmlFor={id} className={`${LABEL} w-9`}>
        {name}
      </label>
      <select
        id={id}
        aria-label={`${name}: dado básico`}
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
      {/* Always there, so the toggles do not move under the pointer. */}
      <span className="w-14 whitespace-nowrap text-center font-bold tabular-nums">
        {current !== base && (
          <>
            <span aria-hidden="true">{`→ d${current}`}</span>
            <span className="sr-only">{`dado atual d${current}`}</span>
          </>
        )}
      </span>
      {STEPS.map(({ field, verb, glyph }) => (
        <button
          key={field}
          type="button"
          className="state-toggle"
          aria-label={`${verb} o dado de ${name}`}
          aria-pressed={character[field].includes(attr)}
          onClick={() =>
            update((c) => ({ ...c, [field]: toggled(c[field], attr) }))
          }
        >
          <span aria-hidden="true">{glyph}</span>
        </button>
      ))}
    </li>
  );
}

/** Card 2: the base dice, what changes them in play, and the state icons. */
export function AttributesCard({
  character,
  update,
  stats,
}: {
  character: Character;
  update: Edit;
  stats: Stats;
}) {
  const dice = currentDice(character);
  return (
    <section
      aria-labelledby="card-atributos"
      className="min-w-0 border border-line bg-surface p-4"
    >
      <h2 id="card-atributos" className="h-minor mt-0">
        Atributos
      </h2>
      {/* The dice and the state icons, side by side while they fit. The
          basis of the second is fixed, so a long explanation under the
          icons cannot push them to another line. */}
      <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
        <ul className="grid gap-x-8 gap-y-2 sm:grid-cols-2">
          {KEYS.map((k) => (
            <AttributeRow
              key={k}
              attr={k}
              current={dice[k]}
              character={character}
              update={update}
            />
          ))}
        </ul>
        <div className="min-w-0 flex-[1_1_12.5rem]">
          <StateRow character={character} update={update} stats={stats} />
        </div>
      </div>
      {!diceFitLevel(character) && (
        <p className="mt-2 text-meta text-primary">
          Os dados não combinam com o nível.{' '}
          {character.level < 20
            ? 'Os conjuntos iniciais são d8/d8/d8/d8, d10/d8/d8/d6 e d10/d10/d6/d6.'
            : 'No nível 20 um dado básico sobe um passo; no 40, mais um.'}
        </p>
      )}
    </section>
  );
}

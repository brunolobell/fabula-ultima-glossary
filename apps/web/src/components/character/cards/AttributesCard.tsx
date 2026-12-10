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
import { DIE_STEP_PHRASE } from '../../../lib/conditions';
import { Hint } from '../Hint';
import { LABEL, toggled, type Edit } from '../shared';
import { StateRow } from './StateRow';

const KEYS: AttributeKey[] = ['des', 'ast', 'vig', 'von'];
const DICE: Die[] = [6, 8, 10, 12];
const STEPS = [
  { field: 'increased', verb: 'Aumentar', glyph: '▲' },
  { field: 'decreased', verb: 'Reduzir', glyph: '▼' },
] as const;

/**
 * One Attribute as a column: the label, the base die with the current one when
 * it differs, and the two step toggles. The current die has its own place, so
 * nothing moves when it appears: beside the die, or beside the label on a
 * phone, where the four columns leave no room there.
 */
function AttributeColumn({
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
    <li className="grid min-w-0 grid-cols-[auto_1fr] content-start items-center gap-1 sm:w-28 sm:grid-cols-[4rem_2.75rem]">
      <label htmlFor={id} className={`${LABEL} col-start-1 row-start-1 leading-6`}>
        {name}
      </label>
      <select
        id={id}
        aria-label={`${name}: dado básico`}
        className="field col-span-2 row-start-2 w-full min-w-0 px-2 sm:col-span-1"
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
      <span className="col-start-2 row-start-1 whitespace-nowrap text-meta font-bold tabular-nums leading-6 sm:row-start-2">
        {current !== base && (
          <>
            <span aria-hidden="true">{`→ d${current}`}</span>
            <span className="sr-only">{`dado atual d${current}`}</span>
          </>
        )}
      </span>
      <div className="col-span-2 row-start-3 flex flex-wrap gap-1">
        {STEPS.map(({ field, verb, glyph }) => {
          const label = `${verb} o dado de ${name}`;
          return (
            <Hint
              key={field}
              label={label}
              phrase={DIE_STEP_PHRASE[field]}
              className="step-slot"
            >
              {(describedBy) => (
                <button
                  type="button"
                  className="state-toggle step-toggle"
                  aria-label={label}
                  aria-describedby={describedBy}
                  aria-pressed={character[field].includes(attr)}
                  onClick={() =>
                    update((c) => ({ ...c, [field]: toggled(c[field], attr) }))
                  }
                >
                  <span aria-hidden="true">{glyph}</span>
                </button>
              )}
            </Hint>
          );
        })}
      </div>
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
      {/* One line from xl; below it the state icons go under the dice. */}
      <div className="xl:flex xl:gap-3">
        {/* Four across from 360 px; two by two on a narrower screen. */}
        <ul className="grid max-w-[19.5rem] grid-cols-2 gap-2 min-[360px]:grid-cols-4 sm:flex sm:max-w-none sm:gap-3">
          {KEYS.map((k) => (
            <AttributeColumn
              key={k}
              attr={k}
              current={dice[k]}
              character={character}
              update={update}
            />
          ))}
        </ul>
        {/* From xl the top padding lines the icons up with the dice. */}
        <div className="mt-3 min-w-0 border-t border-line pt-3 xl:mt-0 xl:flex-1 xl:border-l xl:border-t-0 xl:pl-3 xl:pt-7">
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

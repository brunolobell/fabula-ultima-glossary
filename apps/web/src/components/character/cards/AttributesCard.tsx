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
} from '../../../lib/character/stats';
import { DIE_STEP_PHRASE } from '../../../lib/conditions';
import { Hint } from '../Hint';
import { LiveRegion, Notice } from '../Notice';
import { LABEL, toggled, type Edit } from '../shared';

const KEYS: AttributeKey[] = ['des', 'ast', 'vig', 'von'];
const DICE: Die[] = [6, 8, 10, 12];
const STEPS = [
  { field: 'increased', verb: 'Aumentar', glyph: '▲' },
  { field: 'decreased', verb: 'Reduzir', glyph: '▼' },
] as const;

/** One Attribute of the base dice: the label over its dropdown. */
function BaseDie({
  attr,
  character,
  update,
}: {
  attr: AttributeKey;
  character: Character;
  update: Edit;
}) {
  const id = useId();
  const name = ATTRIBUTE_LABEL[attr];
  return (
    <li className="flex min-w-0 flex-col gap-1">
      <label htmlFor={id} className={`${LABEL} leading-6`}>
        {name}
      </label>
      <select
        id={id}
        aria-label={`${name}: dado básico`}
        className="field w-full min-w-0 px-2"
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
    </li>
  );
}

/**
 * Montar, Visão geral: the four base dice. What changes them in play lives in
 * Mesa ("Dados em jogo"); the base die is a build choice.
 */
export function AttributeBaseDice({
  character,
  update,
}: {
  character: Character;
  update: Edit;
}) {
  return (
    <>
      {/* Four across from 360 px; two by two on a narrower screen. */}
      <ul className="grid max-w-md grid-cols-2 gap-3 min-[360px]:grid-cols-4">
        {KEYS.map((k) => (
          <BaseDie key={k} attr={k} character={character} update={update} />
        ))}
      </ul>
      <LiveRegion>
        {!diceFitLevel(character) && (
          <Notice className="mt-3">
            <p>Os dados não combinam com o nível.</p>
            <p className="mt-1 text-meta text-ink">
              {character.level < 20
                ? 'Os conjuntos iniciais são d8/d8/d8/d8, d10/d8/d8/d6 e d10/d10/d6/d6.'
                : 'No nível 20 um dado básico sobe um passo; no 40, mais um.'}
            </p>
          </Notice>
        )}
      </LiveRegion>
    </>
  );
}

/**
 * One Attribute in play: its label, the die written out ("d8" or "d8 → d6"
 * when a Condition or a step changes it) and the two step toggles.
 */
function StepColumn({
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
  const name = ATTRIBUTE_LABEL[attr];
  const base = character.attributes[attr];
  return (
    <li className="min-w-0">
      <p className={`${LABEL} leading-6`}>{name}</p>
      <p className="whitespace-nowrap font-bold tabular-nums">
        <span aria-hidden="true">
          {current === base ? `d${base}` : `d${base} → d${current}`}
        </span>
        <span className="sr-only">
          {current === base
            ? `dado d${base}`
            : `dado básico d${base}, dado atual d${current}`}
        </span>
      </p>
      <div className="mt-1 flex flex-wrap gap-1">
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

/** Jogar, Mesa, "Dados em jogo": the current dice and the two step toggles of each. */
export function AttributeSteps({
  character,
  update,
}: {
  character: Character;
  update: Edit;
}) {
  const dice = currentDice(character);
  return (
    <ul className="grid max-w-md grid-cols-2 gap-3 min-[360px]:grid-cols-4">
      {KEYS.map((k) => (
        <StepColumn
          key={k}
          attr={k}
          current={dice[k]}
          character={character}
          update={update}
        />
      ))}
    </ul>
  );
}

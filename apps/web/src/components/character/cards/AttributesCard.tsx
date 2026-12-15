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
const STEPS = [
  { field: 'increased', verb: 'Aumentar', glyph: '▲' },
  { field: 'decreased', verb: 'Reduzir', glyph: '▼' },
] as const;

/**
 * Said when the four base dice do not fit the level. Lives in the sheet header,
 * next to the dice it is about.
 */
export function DiceFitNotice({ character }: { character: Character }) {
  return (
    <LiveRegion>
      {!diceFitLevel(character) && (
        <Notice>
          <p>Os dados não combinam com o nível.</p>
          <p className="mt-1 text-meta text-ink">
            {character.level < 20
              ? 'Os conjuntos iniciais são d8/d8/d8/d8, d10/d8/d8/d6 e d10/d10/d6/d6.'
              : 'No nível 20 um dado básico sobe um passo; no 40, mais um.'}
          </p>
        </Notice>
      )}
    </LiveRegion>
  );
}

/**
 * One Attribute in play: its label, the die in play ("d6", in the link colour
 * when a Condition or a step moved it off the base die, which the header's
 * "Dados básicos" holds) and the two step toggles.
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
  const moved = current !== base;
  return (
    <li className="min-w-0">
      <p className={`${LABEL} leading-6`}>{name}</p>
      <p
        className={`whitespace-nowrap font-bold tabular-nums${moved ? ' text-primary' : ''}`}
        data-moved={moved ? '' : undefined}
      >
        <span aria-hidden="true">{`d${current}`}</span>
        <span className="sr-only">
          {moved
            ? `dado atual d${current}, dado básico d${base}`
            : `dado d${current}`}
        </span>
      </p>
      <div className="mt-1 flex flex-col gap-1">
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
                  {/* The word is visible: the meaning must not wait on a hover.
                      The accessible name stays the longer aria-label. */}
                  <span aria-hidden="true" className="step-word">
                    {verb}
                  </span>
                </button>
              )}
            </Hint>
          );
        })}
      </div>
    </li>
  );
}

/** Jogar, Mesa, "Dados em jogo": the die in play and the two step toggles of each. */
export function AttributeSteps({
  character,
  update,
}: {
  character: Character;
  update: Edit;
}) {
  const dice = currentDice(character);
  return (
    <>
      <p className="mb-2 max-w-prose text-meta text-muted">
        Aumentar e Reduzir movem o dado um passo, de d6 a d12. As Condições já
        entram na conta.
      </p>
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
    </>
  );
}

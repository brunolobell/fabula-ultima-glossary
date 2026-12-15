import { useId, useState, type ReactNode } from 'react';
import type {
  AttributeKey,
  Character,
  Die,
} from '../../lib/character/model';
import { ATTRIBUTE_LABEL, currentDice } from '../../lib/character/stats';
import { ChevronIcon } from '../Icons';
import { LABEL, type Edit } from './shared';

const KEYS: AttributeKey[] = ['des', 'ast', 'vig', 'von'];
const DICE: Die[] = [6, 8, 10, 12];

/** One Attribute: its label (and the current die when a Condition changes it) over the base die. */
function DieField({
  attr,
  character,
  now,
  update,
}: {
  attr: AttributeKey;
  character: Character;
  now: Die;
  update: Edit;
}) {
  const id = useId();
  const name = ATTRIBUTE_LABEL[attr];
  const base = character.attributes[attr];
  return (
    <li className="min-w-0">
      <div className="dice-label">
        <label htmlFor={id} className={LABEL}>
          {name}
        </label>
        {now !== base && (
          <>
            <span aria-hidden="true" data-changed="">{`→ d${now}`}</span>
            <span className="sr-only">{`dado atual d${now}`}</span>
          </>
        )}
      </div>
      <select
        id={id}
        aria-label={`${name}: dado básico`}
        className="field w-full min-w-0 px-2"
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
    </li>
  );
}

/**
 * The base dice as four dropdowns, with the current die beside the label when
 * a Condition or a step changes it. In Montar they are the header's third line
 * (always open); in Jogar they sit behind `DiceDisclosure`. What changes a die
 * in play is in Mesa. It reads the character alone, so it does not wait for
 * the entry index.
 */
export function AttributeDiceRow({
  character,
  update,
  id,
}: {
  character: Character;
  update: Edit;
  id?: string;
}) {
  const dice = currentDice(character);
  return (
    <ul id={id} className="vitals-dice" aria-label="Atributos">
      {KEYS.map((key) => (
        <DieField
          key={key}
          attr={key}
          character={character}
          now={dice[key]}
          update={update}
        />
      ))}
    </ul>
  );
}

/**
 * Jogar: the base dice are one tap away, not on show. The toggle ("Dados
 * básicos", `aria-expanded`) is meant to sit at the end of the derived stats
 * row; `children` is that row, and the dropdowns open under both. Closed on
 * every arrival: a die is changed now and then, not at every glance.
 */
export function DiceDisclosure({
  character,
  update,
  children,
}: {
  character: Character;
  update: Edit;
  children?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  return (
    <>
      <div className="vitals-meta">
        {children}
        <button
          type="button"
          className="dice-toggle"
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => setOpen((o) => !o)}
        >
          Dados básicos
          <ChevronIcon
            className={
              open ? 'rotate-180 transition-transform' : 'transition-transform'
            }
          />
        </button>
      </div>
      {open && <AttributeDiceRow id={panel} character={character} update={update} />}
    </>
  );
}

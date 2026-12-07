import { useId, useState } from 'react';
import type { Character } from '../../../lib/character/model';
import { ATTRIBUTE_LABEL, currentDice } from '../../../lib/character/stats';
import { AttributesFields } from '../AttributesFields';
import { LABEL, type Edit } from '../shared';

const KEYS = ['des', 'ast', 'vig', 'von'] as const;

/** Card 2: the four current dice; "Editar" opens the base set and the raises. */
export function AttributesCard({
  character,
  update,
}: {
  character: Character;
  update: Edit;
}) {
  const [open, setOpen] = useState(false);
  const panel = useId();
  const dice = currentDice(character);
  return (
    <section
      aria-labelledby="card-atributos"
      className="border border-line bg-surface p-4"
    >
      <div className="flex items-center justify-between gap-2">
        <h2 id="card-atributos" className="h-minor mt-0">
          Atributos
        </h2>
        <button
          type="button"
          className="chip"
          aria-expanded={open}
          aria-controls={panel}
          onClick={() => setOpen((o) => !o)}
        >
          Editar
        </button>
      </div>
      <ul className="mt-2 grid grid-cols-4 gap-2">
        {KEYS.map((k) => (
          <li key={k} className="flex flex-col items-center">
            <span className={LABEL}>{ATTRIBUTE_LABEL[k]}</span>{' '}
            <span className="text-2xl font-bold tabular-nums">d{dice[k]}</span>
          </li>
        ))}
      </ul>
      <div id={panel} hidden={!open}>
        {open && <AttributesFields character={character} update={update} />}
      </div>
    </section>
  );
}

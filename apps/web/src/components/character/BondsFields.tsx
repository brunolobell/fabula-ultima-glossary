import {
  bondLimit,
  type Bond,
  type Character,
  type Emotion,
} from '../../lib/character/model';
import { removedBondLabel } from '../../lib/character/undoLabels';
import type { Edit } from './shared';

/** Each pair holds at most one of its two emotions. */
const PAIRS: [Emotion, string, Emotion, string][] = [
  ['admiracao', 'Admiração', 'inferioridade', 'Inferioridade'],
  ['lealdade', 'Lealdade', 'desconfianca', 'Desconfiança'],
  ['afeto', 'Afeto', 'odio', 'Ódio'],
];

function setPair(bond: Bond, pair: Emotion[], value: Emotion | null): Bond {
  const rest = bond.emotions.filter((e) => !pair.includes(e));
  return { ...bond, emotions: value ? [...rest, value] : rest };
}

/** The Bonds: up to six, each with three emotion pairs. */
export function BondsFields({
  character,
  update,
}: {
  character: Character;
  update: Edit;
}) {
  const { bonds } = character;
  const edit = (i: number, fn: (b: Bond) => Bond) =>
    update((c) => ({
      ...c,
      bonds: c.bonds.map((b, idx) => (idx === i ? fn(b) : b)),
    }));

  return (
    <>
      <ol className="grid gap-4">
        {bonds.map((bond, i) => {
          const n = i + 1;
          return (
            <li
              key={i}
              data-row={`bond:${i}`}
              className="border-b border-line pb-3"
            >
              <div className="flex flex-wrap items-end gap-2">
                <input
                  type="text"
                  className="field min-w-0 basis-full sm:basis-48 sm:flex-1"
                  aria-label={`Laço ${n}`}
                  placeholder="Com quem?"
                  value={bond.name}
                  onChange={(event) => {
                    const name = event.target.value;
                    edit(i, (b) => ({ ...b, name }));
                  }}
                />
                {PAIRS.map(([a, aLabel, b, bLabel]) => {
                  const current = bond.emotions.find((e) => e === a || e === b);
                  return (
                    <label
                      key={a}
                      className="grid min-w-0 flex-1 basis-40 gap-1"
                    >
                      <span className="text-meta text-muted">
                        {aLabel} ou {bLabel}
                      </span>
                      <select
                        className="field min-w-0 px-2"
                        aria-label={`Laço ${n}: ${aLabel} ou ${bLabel}`}
                        value={current ?? ''}
                        onChange={(event) =>
                          edit(i, (bd) =>
                            setPair(
                              bd,
                              [a, b],
                              (event.target.value || null) as Emotion | null,
                            ),
                          )
                        }
                      >
                        <option value="">-</option>
                        <option value={a}>{aLabel}</option>
                        <option value={b}>{bLabel}</option>
                      </select>
                    </label>
                  );
                })}
                <button
                  type="button"
                  className="chip"
                  aria-label={`Remover laço ${n}`}
                  onClick={() =>
                    update(
                      (c) => ({
                        ...c,
                        bonds: c.bonds.filter((_, idx) => idx !== i),
                      }),
                      {
                        undo: removedBondLabel(bond.name, n),
                        row: `bond:${i}`,
                      },
                    )
                  }
                >
                  Remover
                </button>
              </div>
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        className="chip mt-3"
        disabled={bonds.length >= bondLimit(character)}
        onClick={() =>
          update((c) =>
            c.bonds.length >= bondLimit(c)
              ? c
              : { ...c, bonds: [...c.bonds, { name: '', emotions: [] }] },
          )
        }
      >
        Adicionar laço
      </button>
    </>
  );
}

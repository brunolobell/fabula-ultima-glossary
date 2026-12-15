import type {
  AdjustableStat,
  Adjustment,
  Character,
} from '../../lib/character/model';
import { removedAdjustmentLabel } from '../../lib/character/undoLabels';
import { NumberInput } from './NumberInput';
import type { Edit } from './shared';

const STAT_LABEL: Record<AdjustableStat, string> = {
  pv: 'PV',
  pm: 'PM',
  pi: 'PI',
  defesa: 'Defesa',
  defesaMagica: 'Def.M',
  iniciativa: 'Iniciativa',
};

/**
 * The "Efeitos dos Poderes": manual changes to the numbers, such as
 * "+3 PV – Fortaleza".
 */
export function EffectsFields({
  character,
  update,
}: {
  character: Character;
  update: Edit;
}) {
  const edit = (i: number, patch: Partial<Adjustment>) =>
    update((c) => ({
      ...c,
      adjustments: c.adjustments.map((a, idx) =>
        idx === i ? { ...a, ...patch } : a,
      ),
    }));

  return (
    <fieldset className="mt-3">
      <legend data-home="adjustment" className="sr-only">
        Efeitos dos Poderes
      </legend>
      <p>
        Os efeitos dos Poderes não entram nos números sozinhos: some aqui o que
        eles mudam.
      </p>
      <ol className="mt-2 grid gap-3">
        {character.adjustments.map((adj, i) => {
          const n = i + 1;
          return (
            <li
              key={i}
              data-row={`adjustment:${i}`}
              className="grid grid-cols-[1fr_5rem] gap-2"
            >
              <select
                className="field"
                aria-label={`Valor ajustado ${n}`}
                value={adj.stat}
                onChange={(event) =>
                  edit(i, { stat: event.target.value as AdjustableStat })
                }
              >
                {(Object.keys(STAT_LABEL) as AdjustableStat[]).map((s) => (
                  <option key={s} value={s}>
                    {STAT_LABEL[s]}
                  </option>
                ))}
              </select>
              <NumberInput
                aria-label={`Valor do ajuste ${n}`}
                value={adj.value}
                onChange={(value) => edit(i, { value })}
              />
              <input
                type="text"
                className="field"
                aria-label={`Motivo do ajuste ${n}`}
                placeholder="Motivo, como o nome do Poder"
                value={adj.note}
                onChange={(event) => edit(i, { note: event.target.value })}
              />
              <button
                type="button"
                className="chip"
                aria-label={`Remover ajuste ${n}`}
                onClick={() =>
                  update(
                    (c) => ({
                      ...c,
                      adjustments: c.adjustments.filter((_, idx) => idx !== i),
                    }),
                    {
                      undo: removedAdjustmentLabel(STAT_LABEL[adj.stat]),
                      row: `adjustment:${i}`,
                    },
                  )
                }
              >
                Remover
              </button>
            </li>
          );
        })}
      </ol>
      <button
        type="button"
        className="chip mt-3"
        onClick={() =>
          update((c) => ({
            ...c,
            adjustments: [...c.adjustments, { stat: 'pv', value: 0, note: '' }],
          }))
        }
      >
        Adicionar ajuste
      </button>
    </fieldset>
  );
}

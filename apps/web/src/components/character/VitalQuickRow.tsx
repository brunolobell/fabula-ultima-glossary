import { Fragment, useId, useState } from 'react';
import type { Character } from '../../lib/character/model';
import { currentValue, type Stats } from '../../lib/character/stats';
import { NumberInput } from './NumberInput';
import type { Edit } from './shared';
import {
  AMOUNT_WORDS,
  VITALS,
  applyAmount,
  parseAmount,
  withCurrent,
  type Vital,
} from './vitals';

const QUICK = [-5, -1, 1, 5] as const;

/**
 * The quick panel of one number (PV, PM or PI): -5, -1, +1 and +5, the exact
 * number as a field (`showField`, where nothing else on screen has one) and
 * "Fechar", with a second row to apply an amount in one go: a "Valor" field
 * and two buttons, "Dano" and "Cura" for PV, "Gastar" and "Recuperar" for PM
 * and PI (`AMOUNT_WORDS`). Enter in the field takes the amount off (Dano or
 * Gastar), the usual case at the table. The field clears after an amount is
 * applied and the focus stays where it was. Shared by the vitals strip of a phone and the pinned strip, which
 * say the new number in their own polite line (`onAdjust` is called after a
 * tap on a step). A value is cut to 0 to the maximum, and the maximum is stored
 * as "full" (`withCurrent`). The caller owns Escape and where the focus goes.
 */
export function VitalQuickRow({
  vital,
  character,
  stats,
  update,
  onClose,
  onAdjust,
  showField = false,
  className = '',
}: {
  vital: Vital;
  character: Character;
  stats: Stats;
  update: Edit;
  onClose: () => void;
  onAdjust?: () => void;
  showField?: boolean;
  className?: string;
}) {
  const ids = useId();
  const [amount, setAmount] = useState('');
  const { label } = VITALS.find((v) => v.stat === vital)!;
  const describedBy = vital === 'pv' ? `${ids}-max ${ids}-crise` : `${ids}-max`;
  const words = AMOUNT_WORDS[vital];
  const parsed = parseAmount(amount);
  const apply = (kind: 'subtract' | 'add') => {
    if (parsed === null) return;
    update((c) => applyAmount(c, vital, kind, parsed, stats));
    setAmount('');
    onAdjust?.();
  };
  return (
    <div
      role="group"
      aria-label={`Ajustar ${label}`}
      className={`flex flex-col gap-1 ${className}`}
    >
      <div className="flex items-center gap-1">
        {QUICK.map((delta, i) => (
          <Fragment key={delta}>
            {showField && i === 2 && (
              <NumberInput
                aria-label={`${label} atual`}
                aria-describedby={describedBy}
                min={0}
                max={stats[vital]}
                className="w-14 flex-none px-1 text-center"
                value={currentValue(character, vital, stats)}
                onChange={(n) =>
                  update((c) => withCurrent(c, vital, Math.trunc(n), stats))
                }
              />
            )}
            <button
              type="button"
              className="nudge-btn w-auto min-w-[44px] flex-1 px-1"
              aria-label={`${delta < 0 ? 'Diminuir' : 'Aumentar'} ${label} em ${Math.abs(delta)}`}
              onClick={() => {
                update((c) =>
                  withCurrent(
                    c,
                    vital,
                    currentValue(c, vital, stats) + delta,
                    stats,
                  ),
                );
                onAdjust?.();
              }}
            >
              <span aria-hidden="true">
                {delta < 0 ? '−' : '+'}
                {Math.abs(delta)}
              </span>
            </button>
          </Fragment>
        ))}
        <button type="button" className="chip flex-none px-3" onClick={onClose}>
          Fechar
        </button>
      </div>
      <div className="flex items-center gap-1">
        <input
          type="number"
          inputMode="numeric"
          min={1}
          aria-label="Valor"
          placeholder="Valor"
          className="field w-20 flex-none px-1 text-center tabular-nums"
          value={amount}
          onChange={(event) => setAmount(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return;
            event.preventDefault();
            apply('subtract');
          }}
        />
        {(['subtract', 'add'] as const).map((kind) => (
          <button
            key={kind}
            type="button"
            className="chip min-w-0 flex-1 justify-center px-2"
            aria-disabled={parsed === null}
            onClick={() => apply(kind)}
          >
            {words[kind]}
          </button>
        ))}
      </div>
      <span id={`${ids}-max`} hidden>
        Máximo {stats[vital]}
      </span>
      {vital === 'pv' && (
        <span id={`${ids}-crise`} hidden>
          Crise em {stats.crise} PV
        </span>
      )}
    </div>
  );
}

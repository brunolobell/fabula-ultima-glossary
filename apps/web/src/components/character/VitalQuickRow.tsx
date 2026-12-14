import { Fragment, useId } from 'react';
import type { Character } from '../../lib/character/model';
import { currentValue, type Stats } from '../../lib/character/stats';
import { NumberInput } from './NumberInput';
import type { Edit } from './shared';
import { VITALS, withCurrent, type Vital } from './vitals';

const QUICK = [-5, -1, 1, 5] as const;

/**
 * The quick panel of one number (PV, PM or PI): -5, -1, +1 and +5, the exact
 * number as a field (`showField`, where nothing else on screen has one) and
 * "Fechar". Shared by the vitals strip of a phone and the pinned strip, which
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
  const { label } = VITALS.find((v) => v.stat === vital)!;
  const describedBy =
    vital === 'pv' ? `${ids}-max ${ids}-crise` : `${ids}-max`;
  return (
    <div
      role="group"
      aria-label={`Ajustar ${label}`}
      className={`flex items-center gap-1 ${className}`}
    >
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

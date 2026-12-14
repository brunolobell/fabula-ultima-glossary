import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import type { Character } from '../../lib/character/model';
import { currentValue, type Stats } from '../../lib/character/stats';
import { CRISIS } from '../../lib/conditions';
import { LABEL, type Edit } from './shared';
import { useScrolledPast } from './useScrolledPast';
import { VitalQuickRow } from './VitalQuickRow';
import { VITALS, withCurrent, type Vital } from './vitals';

/**
 * Jogar below `sm`: PV, PM and PI as three narrow columns, each a tone block
 * with a readout ("PV 10/50", a button) over a decrease and an increase. A tap
 * on a readout opens, under the columns, the quick panel of that number
 * (`VitalQuickRow`: -5, -1, the exact number, +1, +5), one at a time; Escape or
 * "Fechar" closes it and the focus goes back to the readout. A polite line says
 * the new number after a tap on a step, never on opening or closing. The slot
 * for Crise on PV is always there, so the icon shifts nothing.
 */
export function CompactVitals({
  character,
  update,
  stats,
  crisis,
}: {
  character: Character;
  update: Edit;
  stats: Stats;
  crisis: boolean;
}) {
  const ids = useId();
  const columns = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState<Vital | null>(null);
  const [said, setSaid] = useState<Vital | null>(null);
  const CrisisIcon = CRISIS.icon;
  const scrolledPast = useScrolledPast(columns);

  // The pinned strip takes over once the columns are out of sight.
  useEffect(() => {
    if (scrolledPast) setOpen(null);
  }, [scrolledPast]);
  useEffect(() => setSaid(null), [open]);

  const readout = (stat: Vital) =>
    columns.current?.querySelector<HTMLElement>(`[data-vital="${stat}"]`);
  const close = (stat: Vital) => {
    setOpen(null);
    readout(stat)?.focus();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key === 'Escape' && open) {
      event.stopPropagation();
      close(open);
    }
  };
  const value = (stat: Vital) => currentValue(character, stat, stats);
  const spoken = (stat: Vital, label: string) =>
    `${label} ${value(stat)}/${stats[stat]}`;
  const current = VITALS.find((v) => v.stat === open);

  return (
    <div className="vital-compact" onKeyDown={onKeyDown}>
      <div ref={columns} className="vital-blocks vital-blocks-compact">
        {VITALS.map(({ stat, label, tone }) => {
          const n = value(stat);
          const step = (delta: number) => {
            const next = Math.min(stats[stat], Math.max(0, n + delta));
            if (next !== n)
              update((c) => withCurrent(c, stat, next, stats));
          };
          return (
            <div
              key={stat}
              role="group"
              aria-label={label}
              data-tone={tone}
              className="vital-col"
            >
              <button
                type="button"
                data-vital={stat}
                className="vital-readout"
                aria-label={`${label} ${n}/${stats[stat]}${
                  stat === 'pv' && crisis ? ', Crise' : ''
                }`}
                aria-expanded={open === stat}
                aria-controls={open === stat ? `${ids}-panel` : undefined}
                onClick={() => setOpen(open === stat ? null : stat)}
              >
                <span className={LABEL}>{label}</span>
                {stat === 'pv' && (
                  <span
                    data-crisis-slot=""
                    className="vital-crisis-slot"
                    title={crisis ? `Crise em ${stats.crise} PV` : undefined}
                  >
                    {crisis && <CrisisIcon aria-hidden="true" size={16} />}
                  </span>
                )}
                <span className="vital-readout-num">
                  {n}/{stats[stat]}
                </span>
              </button>
              <div className="vital-steps">
                <button
                  type="button"
                  className="nudge-btn"
                  aria-label={`Diminuir ${label}`}
                  aria-disabled={n <= 0}
                  onClick={() => step(-1)}
                >
                  <span aria-hidden="true">−</span>
                </button>
                <button
                  type="button"
                  className="nudge-btn"
                  aria-label={`Aumentar ${label}`}
                  aria-disabled={n >= stats[stat]}
                  onClick={() => step(1)}
                >
                  <span aria-hidden="true">+</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
      {current && (
        <div id={`${ids}-panel`} className="vital-quick">
          <VitalQuickRow
            key={current.stat}
            vital={current.stat}
            character={character}
            stats={stats}
            update={update}
            showField
            onAdjust={() => setSaid(current.stat)}
            onClose={() => close(current.stat)}
          />
        </div>
      )}
      {/* Always there; it has text only after a tap on a step. */}
      <span role="status" className="sr-only">
        {said && current && said === current.stat
          ? spoken(current.stat, current.label)
          : ''}
      </span>
    </div>
  );
}

import { useState } from 'react';
import type { Character } from '../../../lib/character/model';
import { inCrisis, type Stats } from '../../../lib/character/stats';
import { CONDITIONS, CRISIS, GUARD } from '../../../lib/conditions';
import { Hint } from '../Hint';
import { toggled, type Edit } from '../shared';

/**
 * Crise (lights by itself), Guarda and the six Conditions. A tap has no
 * tooltip, so the last one clicked is also explained under the row.
 */
export function StateRow({
  character,
  update,
  stats,
}: {
  character: Character;
  update: Edit;
  stats: Stats;
}) {
  const [explained, setExplained] = useState<{
    label: string;
    phrase: string;
  } | null>(null);
  const crisis = inCrisis(character, stats);
  const CrisisIcon = CRISIS.icon;
  const toggles = [
    {
      ...GUARD,
      pressed: character.guard,
      toggle: () => update((c) => ({ ...c, guard: !c.guard })),
    },
    ...CONDITIONS.map((condition) => ({
      ...condition,
      pressed: character.conditions.includes(condition.id),
      toggle: () =>
        update((c) => ({
          ...c,
          conditions: toggled(c.conditions, condition.id),
        })),
    })),
  ];

  return (
    <div>
      <div
        role="group"
        aria-label="Estado"
        className="grid w-fit grid-cols-4 gap-1 sm:grid-cols-8"
      >
        <Hint label={CRISIS.label} phrase={CRISIS.phrase}>
          {(describedBy) => (
            // Not a button: focusable only to reach its tooltip.
            <div
              role="img"
              tabIndex={0}
              aria-label={`${CRISIS.label}: ${crisis ? 'ativa' : 'inativa'}`}
              aria-describedby={describedBy}
              data-active={crisis}
              className="state-light"
              onClick={() => setExplained(CRISIS)}
            >
              <CrisisIcon
                aria-hidden="true"
                size={24}
                className={crisis ? undefined : CRISIS.color}
              />
            </div>
          )}
        </Hint>
        {toggles.map(({ label, phrase, icon: Icon, color, pressed, toggle }) => (
          <Hint key={label} label={label} phrase={phrase}>
            {(describedBy) => (
              <button
                type="button"
                className="state-toggle"
                aria-label={label}
                aria-describedby={describedBy}
                aria-pressed={pressed}
                onClick={() => {
                  toggle();
                  setExplained({ label, phrase });
                }}
              >
                <Icon aria-hidden="true" size={24} className={color} />
              </button>
            )}
          </Hint>
        ))}
      </div>
      {explained && (
        <p className="mt-2 text-meta">
          {explained.label}: {explained.phrase}
        </p>
      )}
    </div>
  );
}

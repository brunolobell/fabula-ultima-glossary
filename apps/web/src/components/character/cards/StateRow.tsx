import type { Character } from '../../../lib/character/model';
import { inCrisis, type Stats } from '../../../lib/character/stats';
import { CONDITIONS, CRISIS, GUARD } from '../../../lib/conditions';
import { Hint } from '../Hint';
import { toggled, type Edit } from '../shared';

/**
 * Crise (lights by itself), Guarda and the six Conditions. Every name is
 * written under its icon, the phrase of each one that is on is listed under
 * the row, and a closed "O que cada estado faz" explains all eight without
 * toggling anything. The tooltips are only a bonus for mouse and keyboard.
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
  const active = [
    ...(crisis ? [CRISIS] : []),
    ...toggles.filter((t) => t.pressed),
  ];

  return (
    <div>
      <div
        role="group"
        aria-label="Estado"
        className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-x-2 gap-y-3"
      >
        <Hint
          label={CRISIS.label}
          phrase={CRISIS.phrase}
          className="flex flex-col items-center gap-1"
        >
          {(describedBy) => (
            <>
              {/* Not a button: focusable only to reach its tooltip. */}
              <div
                role="img"
                tabIndex={0}
                aria-label={`${CRISIS.label}: ${crisis ? 'ativa' : 'inativa'}`}
                aria-describedby={describedBy}
                data-active={crisis}
                className="state-light"
              >
                <CrisisIcon
                  aria-hidden="true"
                  size={24}
                  className={crisis ? undefined : CRISIS.color}
                />
              </div>
              <StateName pressed={crisis}>{CRISIS.label}</StateName>
            </>
          )}
        </Hint>
        {toggles.map(
          ({ label, phrase, icon: Icon, color, pressed, toggle }) => (
            <Hint
              key={label}
              label={label}
              phrase={phrase}
              className="flex flex-col items-center gap-1"
            >
              {(describedBy) => (
                <>
                  <button
                    type="button"
                    className="state-toggle"
                    aria-label={label}
                    aria-describedby={describedBy}
                    aria-pressed={pressed}
                    onClick={toggle}
                  >
                    <Icon aria-hidden="true" size={24} className={color} />
                  </button>
                  {/* The name is part of the tap target; the button already says
                    it to a screen reader. */}
                  <StateName pressed={pressed} onClick={toggle}>
                    {label}
                  </StateName>
                </>
              )}
            </Hint>
          ),
        )}
      </div>
      {active.length > 0 && (
        <ul className="mt-3 grid gap-1 text-meta" aria-label="Estados ativos">
          {active.map(({ label, phrase }) => (
            <li key={label}>
              {label}: {phrase}
            </li>
          ))}
        </ul>
      )}
      <details className="disclosure">
        <summary>O que cada estado faz</summary>
        <ul className="grid gap-1">
          {[CRISIS, ...toggles].map(({ label, phrase }) => (
            <li key={label}>
              <strong>{label}</strong>: {phrase}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

/** The short name under a state icon: bold and teal while it is on. */
function StateName({
  pressed,
  onClick,
  children,
}: {
  pressed: boolean;
  onClick?: () => void;
  children: string;
}) {
  return (
    <span
      aria-hidden="true"
      onClick={onClick}
      className={`text-center text-meta leading-tight ${
        pressed ? 'font-bold text-primary' : 'text-muted'
      } ${onClick ? 'cursor-pointer' : ''}`}
    >
      {children}
    </span>
  );
}

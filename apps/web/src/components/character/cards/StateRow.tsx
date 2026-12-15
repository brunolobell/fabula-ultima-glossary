import { useId, type ReactNode } from 'react';
import type { Character } from '../../../lib/character/model';
import { inCrisis, type Stats } from '../../../lib/character/stats';
import { CONDITIONS, CRISIS, GUARD } from '../../../lib/conditions';
import { toggled, type Edit } from '../shared';

/**
 * Crise (lights by itself), Guarda and the six Conditions. Every name is
 * written under its icon, the phrase of each one that is on is listed under
 * the row, and a closed "O que cada estado faz" explains all eight without
 * toggling anything, so the icons carry no tooltip: what a tooltip would say
 * is already on screen. A screen reader still gets the phrase as the
 * description of each icon.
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
        <StateCell phrase={CRISIS.phrase}>
          {(describedBy) => (
            <>
              {/* Not a button, and not focusable: it only reports. */}
              <div
                role="img"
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
        </StateCell>
        {toggles.map(
          ({ label, phrase, icon: Icon, color, pressed, toggle }) => (
            <StateCell key={label} phrase={phrase}>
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
            </StateCell>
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

/**
 * One icon and its name in a column. `phrase` is the accessible description
 * of the icon, held in a hidden node that `aria-describedby` still reaches (as
 * a `Hint` does), so a screen reader hears it once and sighted users see it in
 * the lists instead.
 */
function StateCell({
  phrase,
  children,
}: {
  phrase: string;
  children: (describedBy: string) => ReactNode;
}) {
  const id = useId();
  return (
    <div className="flex flex-col items-center gap-1">
      <span id={id} hidden>
        {phrase}
      </span>
      {children(id)}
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

import { useId, type RefObject } from 'react';
import { useCompactVitals } from '../../hooks/useMediaQuery';
import type { Character } from '../../lib/character/model';
import {
  currentValue,
  inCrisis,
  type Stats,
} from '../../lib/character/stats';
import { CRISIS } from '../../lib/conditions';
import { CompactVitals } from './CompactVitals';
import { AttributeDiceRow } from './AttributeDiceRow';
import { IdentityInputs } from './cards/IdentityCard';
import { Stepper } from './Stepper';
import { LABEL, type Edit } from './shared';
import type { Mode } from './tabs';
import { VITALS, withCurrent } from './vitals';

/** Defesa, Def.M and Iniciativa as label and value pairs. */
export function DerivedPairs({
  stats,
  className = '',
}: {
  stats: Stats;
  className?: string;
}) {
  const ids = useId();
  const derived: [string, number][] = [
    ['Defesa', stats.defesa],
    ['Def.M', stats.defesaMagica],
    ['Iniciativa', stats.iniciativa],
  ];
  return (
    <dl className={`vitals-derived ${className}`}>
      {derived.map(([label, value], i) => (
        <div key={label} className="vital-pair">
          <dt id={`${ids}-${i}`} className={LABEL}>
            {label}
          </dt>
          <dd aria-labelledby={`${ids}-${i}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}

/**
 * The vitals bar of the sheet header. Montar: the name, pronouns and level
 * fields (`IdentityInputs`, even while the entries load), the maxima of PV, PM
 * and PI as a stat bar (builders watch them move with the dice and the Class
 * benefits), Defesa, Def.M and Iniciativa, then the four base dice
 * (`AttributeDiceRow`, always open). Jogar has no fields:
 * PV, PM and PI as tone blocks with a decrease, the current value, the maximum
 * and an increase (below `sm`, three narrow columns with a readout, a decrease
 * and an increase, the exact number being in the quick panel the readout opens,
 * `CompactVitals`), then Defesa, Def.M and Iniciativa and the four base dice
 * (`AttributeDiceRow`, always open, as in Montar). A `null` `stats` (the entries are
 * loading) is one skeleton line. `targetRef` is what the pinned strip watches.
 */
export function VitalsStrip({
  character,
  update,
  stats,
  mode,
  targetRef,
}: {
  character: Character;
  update: Edit;
  stats: Stats | null;
  mode: Mode;
  targetRef?: RefObject<HTMLDivElement>;
}) {
  const ids = useId();
  const compact = useCompactVitals();
  // The fields are for building; at the table the title says who it is.
  const identity =
    mode === 'montar' ? (
      <IdentityInputs character={character} update={update} />
    ) : null;
  if (!stats) {
    return (
      <div ref={targetRef} className="vitals" aria-busy="true">
        {identity}
        <span
          className="skeleton w-full"
          style={{ height: '2rem' }}
          aria-hidden="true"
        />
      </div>
    );
  }
  const crisis = inCrisis(character, stats);
  const CrisisIcon = CRISIS.icon;
  const crisisAt = `Crise em ${stats.crise} PV`;

  if (mode === 'montar') {
    return (
      <div ref={targetRef} className="vitals" data-mode="montar">
        {identity}
        <dl className="vitals-chips">
          {VITALS.map(({ stat, label, icon: Icon, tone }) => (
            <div key={stat} data-tone={tone} className="vital-chip">
              <Icon aria-hidden="true" size={18} className="shrink-0" />
              <dt id={`${ids}-m-${stat}`} className={LABEL}>
                {label}
              </dt>
              <dd aria-labelledby={`${ids}-m-${stat}`}>{stats[stat]}</dd>
            </div>
          ))}
        </dl>
        {crisis && (
          <span className="vital-crisis" title={crisisAt}>
            <CrisisIcon
              aria-hidden="true"
              size={24}
              className="text-st-crisis"
            />
            Crise
          </span>
        )}
        <DerivedPairs stats={stats} />
        <AttributeDiceRow character={character} update={update} />
      </div>
    );
  }

  if (compact) {
    return (
      <div ref={targetRef} className="vitals" data-mode="jogar">
        <CompactVitals
          character={character}
          update={update}
          stats={stats}
          crisis={crisis}
        />
        <div className="vitals-meta">
          <DerivedPairs stats={stats} />
        </div>
        <AttributeDiceRow character={character} update={update} />
      </div>
    );
  }

  return (
    <div ref={targetRef} className="vitals" data-mode="jogar">
      <div className="vital-blocks">
        {VITALS.map(({ stat, label, icon: Icon, tone }) => (
          <div
            key={stat}
            role="group"
            aria-label={label}
            data-tone={tone}
            className="vital-block"
          >
            <span className="vital-name">
              <Icon aria-hidden="true" size={20} className="shrink-0" />
              <span className={LABEL}>{label}</span>
              {/* A slot on every row, so the fields line up and PV's does not
                  move when Crise appears. */}
              <span data-crisis-slot={stat === 'pv' ? '' : undefined}>
                {stat === 'pv' && crisis && (
                  <span className="vital-crisis-on" title={crisisAt}>
                    <CrisisIcon aria-hidden="true" size={20} />
                    Crise
                  </span>
                )}
              </span>
            </span>
            <Stepper
              label={label}
              inputLabel={`${label} atual`}
              value={currentValue(character, stat, stats)}
              max={stats[stat]}
              describedBy={
                stat === 'pv'
                  ? `${ids}-max-pv ${ids}-crise`
                  : `${ids}-max-${stat}`
              }
              onChange={(n) =>
                update((c) => withCurrent(c, stat, n, stats))
              }
              suffix={
                <span
                  id={`${ids}-max-${stat}`}
                  className="vital-max"
                >
                  / {stats[stat]}
                </span>
              }
            />
            {stat === 'pv' && (
              <span id={`${ids}-crise`} hidden>
                {crisisAt}
              </span>
            )}
          </div>
        ))}
      </div>
      <div className="vitals-meta">
        <DerivedPairs stats={stats} />
      </div>
      <AttributeDiceRow character={character} update={update} />
    </div>
  );
}

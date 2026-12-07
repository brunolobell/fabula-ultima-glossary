import { useId } from 'react';
import { setBenefit, setLevel } from '../../../lib/character/levels';
import {
  MAX_COUNT,
  MAX_LEVEL,
  MIN_LEVEL,
  type Character,
} from '../../../lib/character/model';
import {
  currentValue,
  inCrisis,
  type ClassLookup,
  type Stats,
} from '../../../lib/character/stats';
import { CRISIS_ICON } from '../../../lib/damageIcons';
import { TextField } from '../../assembler/Fields';
import { BenefitChooser } from '../BenefitChooser';
import { NumberInput } from '../NumberInput';
import { LABEL, type Edit } from '../shared';

type Vital = 'pv' | 'pm' | 'pi';

const VITALS: { stat: Vital; label: string; tone?: 'hp' | 'mp' }[] = [
  { stat: 'pv', label: 'PV', tone: 'hp' },
  { stat: 'pm', label: 'PM', tone: 'mp' },
  { stat: 'pi', label: 'PI' },
];

function NumberField({
  label,
  value,
  onChange,
}: {
  label: string;
  value: number;
  onChange: (n: number) => void;
}) {
  return (
    <label className="flex flex-col gap-1">
      <span className={LABEL}>{label}</span>
      <NumberInput
        min={0}
        max={MAX_COUNT}
        value={value}
        onChange={(n) => onChange(Math.trunc(n))}
      />
    </label>
  );
}

/**
 * Card 1: who the character is and the numbers that change during play. PV,
 * PM and PI are "current / maximum"; the current one is editable and starts
 * full.
 */
export function IdentityCard({
  character,
  update,
  stats,
  classDetails,
}: {
  character: Character;
  update: Edit;
  stats: Stats;
  classDetails: ClassLookup;
}) {
  const choosers = character.classes.filter(
    (c) => classDetails(c.slug)?.hpOrMp,
  );
  const text = (field: 'name' | 'pronouns') => (value: string) =>
    update((c) => ({ ...c, [field]: value }));
  const count = (field: 'exp' | 'fabulaPoints' | 'zenit') => (n: number) =>
    update((c) => ({ ...c, [field]: n }));
  const crisis = inCrisis(character, stats);
  const CrisisIcon = CRISIS_ICON;
  const crisisAt = `Crise em ${stats.crise} PV`;

  const ids = useId();
  const derived: [string, number][] = [
    ['Defesa', stats.defesa],
    ['Def.M', stats.defesaMagica],
    ['Iniciativa', stats.iniciativa],
  ];

  return (
    <section
      aria-labelledby="card-identidade"
      className="border border-line bg-surface p-4"
    >
      <h2 id="card-identidade" className="h-minor mt-0">
        Personagem
      </h2>
      {/* Full width below lg; a third of the row from lg, so the inner grids
          fold back to fewer columns there. */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-1">
        <TextField
          label="Nome"
          value={character.name}
          onChange={text('name')}
        />
        <TextField
          label="Pronomes"
          value={character.pronouns}
          onChange={text('pronouns')}
        />
      </div>
      <div className="mt-3 grid grid-cols-2 items-end gap-3 sm:grid-cols-4 lg:grid-cols-2">
        <label className="flex flex-col gap-1">
          <span className={LABEL}>Nv</span>
          <NumberInput
            min={MIN_LEVEL}
            max={MAX_LEVEL}
            value={character.level}
            onChange={(n) => update((c) => setLevel(c, n))}
          />
        </label>
        <NumberField
          label="EXP"
          value={character.exp}
          onChange={count('exp')}
        />
        <NumberField
          label="Pontos de Fabula"
          value={character.fabulaPoints}
          onChange={count('fabulaPoints')}
        />
        <NumberField
          label="Zênites"
          value={character.zenit}
          onChange={count('zenit')}
        />
      </div>

      {/* One column at every width: three would leave the field too narrow. */}
      <div className="mt-4 grid gap-3">
        {VITALS.map(({ stat, label, tone }) => (
          <div
            key={stat}
            role="group"
            aria-label={label}
            data-tone={tone}
            className={`flex items-center gap-2 rounded-sm p-2 ${
              tone === 'hp'
                ? 'bg-hp text-on-stat'
                : tone === 'mp'
                  ? 'bg-mp text-on-stat'
                  : 'border border-line'
            }`}
          >
            <span className={LABEL}>{label}</span>
            {/* On every row, so the fields line up and PV's does not move
                when the icon appears. */}
            <span
              data-crisis-slot={stat === 'pv' ? '' : undefined}
              className="inline-flex h-6 w-6 shrink-0"
            >
              {stat === 'pv' && crisis && (
                <CrisisIcon
                  role="img"
                  aria-label="Em Crise"
                  title="Em Crise"
                  size={24}
                />
              )}
            </span>
            <NumberInput
              aria-label={`${label} atual`}
              aria-describedby={
                stat === 'pv'
                  ? `${ids}-max-pv ${ids}-crise`
                  : `${ids}-max-${stat}`
              }
              min={0}
              max={stats[stat]}
              className="w-20 min-w-0"
              value={currentValue(character, stat, stats)}
              onChange={(n) => {
                // The maximum is stored as "full" (null), so it follows the
                // maximum when that changes.
                const value = Math.trunc(n);
                update((c) => ({
                  ...c,
                  current: {
                    ...c.current,
                    [stat]: value >= stats[stat] ? null : value,
                  },
                }));
              }}
            />
            <span
              id={`${ids}-max-${stat}`}
              title={stat === 'pv' ? crisisAt : undefined}
              className="font-bold tabular-nums"
            >
              / {stats[stat]}
            </span>
            {/* Not shown: Crise is only the icon. The field's description
                still reads it. */}
            {stat === 'pv' && (
              <span id={`${ids}-crise`} hidden>
                {crisisAt}
              </span>
            )}
          </div>
        ))}
      </div>

      <dl className="mt-4 grid grid-cols-3 gap-3 lg:grid-cols-2 xl:grid-cols-3">
        {derived.map(([label, value], i) => (
          <div key={label} className="flex flex-col">
            <dt id={`${ids}-${i}`} className={LABEL}>
              {label}
            </dt>
            <dd
              aria-labelledby={`${ids}-${i}`}
              className="text-xl font-bold tabular-nums"
            >
              {value}
            </dd>
          </div>
        ))}
      </dl>

      {choosers.map((c) => (
        <BenefitChooser
          key={c.slug}
          className="mt-3"
          legend={`${c.name}: +5 PV ou PM`}
          value={c.benefit}
          warnPending
          onChange={(b) => update((ch) => setBenefit(ch, c.slug, b))}
        />
      ))}
    </section>
  );
}

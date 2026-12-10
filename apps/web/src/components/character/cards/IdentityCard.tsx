import { useId, useRef } from 'react';
import type { IconType } from 'react-icons';
import {
  GiBackpack,
  GiCrystalShine,
  GiHearts,
  GiUpgrade,
} from 'react-icons/gi';
import {
  canLevelUp,
  levelUp,
  setBenefit,
  setLevel,
} from '../../../lib/character/levels';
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
import { CRISIS } from '../../../lib/conditions';
import { TextField } from '../../assembler/Fields';
import { BenefitChooser } from '../BenefitChooser';
import { NumberInput } from '../NumberInput';
import { LABEL, type Edit } from '../shared';

const LEVEL_UP_LABEL = 'Subir de nível: gastar 10 EXP';

type Vital = 'pv' | 'pm' | 'pi';

const TONE_BG = { hp: 'bg-hp', mp: 'bg-mp', pi: 'bg-pi' } as const;

const VITALS: {
  stat: Vital;
  label: string;
  icon: IconType;
  tone: 'hp' | 'mp' | 'pi';
}[] = [
  { stat: 'pv', label: 'PV', icon: GiHearts, tone: 'hp' },
  { stat: 'pm', label: 'PM', icon: GiCrystalShine, tone: 'mp' },
  { stat: 'pi', label: 'PI', icon: GiBackpack, tone: 'pi' },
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
  const CrisisIcon = CRISIS.icon;
  const crisisAt = `Crise em ${stats.crise} PV`;

  const ids = useId();
  /** The character as the level field was entered. */
  const levelStart = useRef<Character | null>(null);
  const derived: [string, number][] = [
    ['Defesa', stats.defesa],
    ['Def.M', stats.defesaMagica],
    ['Iniciativa', stats.iniciativa],
  ];

  return (
    <section
      aria-labelledby="card-identidade"
      className="min-w-0 border border-line bg-surface p-4"
    >
      <h2 id="card-identidade" className="h-minor mt-0">
        Personagem
      </h2>
      {/* The groups sit side by side and wrap when they do not fit. */}
      <div className="flex flex-wrap items-start gap-x-8 gap-y-4">
        <div className="grid min-w-0 flex-[1_1_22rem] grid-cols-2 items-end gap-3 sm:grid-cols-4">
          <div className="col-span-2">
            <TextField
              label="Nome"
              value={character.name}
              onChange={text('name')}
            />
          </div>
          <div className="col-span-2">
            <TextField
              label="Pronomes"
              value={character.pronouns}
              onChange={text('pronouns')}
            />
          </div>
          <label
            className="flex flex-col gap-1"
            onFocus={() => {
              levelStart.current = character;
            }}
            onBlur={() => {
              levelStart.current = null;
            }}
          >
            <span className={LABEL}>Nv</span>
            <NumberInput
              min={MIN_LEVEL}
              max={MAX_LEVEL}
              value={character.level}
              onChange={(n) => {
                const start = levelStart.current;
                update((c) => setLevel(c, n, start ?? c));
              }}
            />
          </label>
          {/* The button floats over the label row, so the field does not
              move when it appears. */}
          <div className="relative">
            <NumberField
              label="EXP"
              value={character.exp}
              onChange={count('exp')}
            />
            {canLevelUp(character) && (
              <button
                type="button"
                aria-label={LEVEL_UP_LABEL}
                title={LEVEL_UP_LABEL}
                onClick={() => update(levelUp)}
                className="tap absolute right-0 top-0 -translate-y-1/4 justify-center text-primary"
              >
                <GiUpgrade aria-hidden="true" size={20} />
              </button>
            )}
          </div>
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
        <div className="grid gap-3">
          {VITALS.map(({ stat, label, icon: Icon, tone }) => (
            <div
              key={stat}
              role="group"
              aria-label={label}
              data-tone={tone}
              className={`flex items-center gap-2 rounded-sm p-2 text-on-stat ${TONE_BG[tone]}`}
            >
              <Icon aria-hidden="true" size={20} className="shrink-0" />
              <span className={`${LABEL} w-5`}>{label}</span>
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

        <dl className="flex flex-wrap gap-x-6 gap-y-3">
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
            legend={`${c.name}: +5 PV ou PM`}
            value={c.benefit}
            warnPending
            onChange={(b) => update((ch) => setBenefit(ch, c.slug, b))}
          />
        ))}
      </div>
    </section>
  );
}

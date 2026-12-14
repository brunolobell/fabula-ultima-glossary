import { useRef } from 'react';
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
import type { ClassLookup } from '../../../lib/character/stats';
import { TextField } from '../../assembler/Fields';
import { BenefitChooser } from '../BenefitChooser';
import { NumberInput } from '../NumberInput';
import { Stepper } from '../Stepper';
import { LABEL, type Edit } from '../shared';

const LEVEL_UP_LABEL = 'Subir de nível (10 EXP)';

/**
 * Montar, Visão geral: who the character is. The name, the pronouns, the level
 * and the +5 PV or PM choice of the Classes that offer one.
 */
export function IdentityFields({
  character,
  update,
  classDetails,
}: {
  character: Character;
  update: Edit;
  classDetails: ClassLookup;
}) {
  const choosers = character.classes.filter(
    (c) => classDetails(c.slug)?.hpOrMp,
  );
  const text = (field: 'name' | 'pronouns') => (value: string) =>
    update((c) => ({ ...c, [field]: value }));
  /** The character as the level field was entered. */
  const levelStart = useRef<Character | null>(null);

  return (
    <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
      <div className="grid min-w-0 flex-[1_1_16rem] grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_1fr_5rem]">
        <div className="col-span-2 sm:col-span-1">
          <TextField
            label="Nome"
            value={character.name}
            onChange={text('name')}
          />
        </div>
        <div className="col-span-2 sm:col-span-1">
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
      </div>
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
  );
}

/**
 * Jogar, Mesa: Pontos de Fabula and EXP as steppers, and the level-up chip
 * once there are 10 EXP to spend.
 */
export function ResourcesFields({
  character,
  update,
}: {
  character: Character;
  update: Edit;
}) {
  const count = (field: 'exp' | 'fabulaPoints') => (n: number) =>
    update((c) => ({ ...c, [field]: n }));
  const ready = canLevelUp(character);

  return (
    <div>
      <div className="flex flex-wrap items-end gap-x-4 gap-y-3">
        <div className="flex flex-col gap-1">
          <span className={LABEL}>Pontos de Fabula</span>
          <Stepper
            label="Pontos de Fabula"
            value={character.fabulaPoints}
            max={MAX_COUNT}
            onChange={count('fabulaPoints')}
            inputClassName="w-16"
          />
        </div>
        <div className="flex flex-col gap-1">
          <span className={LABEL}>EXP</span>
          <Stepper
            label="EXP"
            value={character.exp}
            max={MAX_COUNT}
            onChange={count('exp')}
            inputClassName="w-16"
          />
        </div>
        {ready && (
          <button
            type="button"
            className="chip"
            onClick={() => update(levelUp)}
          >
            {LEVEL_UP_LABEL}
          </button>
        )}
      </div>
      {!ready && character.level < MAX_LEVEL && (
        <p className="mt-2 text-meta">Cada nível custa 10 EXP.</p>
      )}
    </div>
  );
}

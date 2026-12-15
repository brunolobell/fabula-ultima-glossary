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
 * The first line of the sheet header: the name, the pronouns and the level, as
 * fields, in both modes and on every tab.
 */
export function IdentityInputs({
  character,
  update,
}: {
  character: Character;
  update: Edit;
}) {
  const text = (field: 'name' | 'pronouns') => (value: string) =>
    update((c) => ({ ...c, [field]: value }));
  /** The character as the level field was entered. */
  const levelStart = useRef<Character | null>(null);

  return (
    <div className="sheet-identity">
      <TextField
        label="Nome"
        value={character.name}
        onChange={text('name')}
        placeholder="Como se chama?"
      />
      <TextField
        label="Pronomes"
        value={character.pronouns}
        onChange={text('pronouns')}
      />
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
  );
}

/**
 * Montar, Visão geral: the +5 PV or PM choice of the Classes that offer one.
 * Nothing renders when no Class does.
 */
export function ClassBenefits({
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
  if (choosers.length === 0) return null;
  return (
    <>
      <h2 className="h-tertiary">Benefícios de Classe</h2>
      <div className="flex flex-wrap items-start gap-x-6 gap-y-3">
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
    </>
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

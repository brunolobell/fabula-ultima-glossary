import { useState, type FormEvent } from 'react';
import type { Species } from '../../api/types';
import type { TypedSpell } from '../../lib/character/model';
import { SPECIES_LABEL } from '../../lib/creatures';
import { CheckField, SelectField, TextField } from '../assembler/Fields';

const EMPTY: TypedSpell & { name: string } = {
  name: '',
  mpCost: '',
  target: '',
  duration: '',
  offensive: false,
  species: null,
};

const SPECIES_OPTIONS = [
  { value: '', label: '—' },
  ...Object.entries(SPECIES_LABEL).map(([value, label]) => ({ value, label })),
];

/** The PM field takes the cost only: the "PM" after it is written for it. */
const costOnly = (text: string) =>
  text.trim().replace(/(\s*(?<!\p{L})PM\.?)+$/iu, '');

/** Writes in a Spell copied from a creature (Imitação Mágica). */
export function TypedSpellForm({
  groupLabel,
  full,
  onAdd,
}: {
  groupLabel: string;
  /** The group has all its Spells. */
  full: boolean;
  onAdd: (name: string, typed: TypedSpell) => void;
}) {
  const [draft, setDraft] = useState(EMPTY);
  const set = (patch: Partial<typeof EMPTY>) =>
    setDraft((d) => ({ ...d, ...patch }));

  const name = draft.name.trim();
  const typed: TypedSpell = {
    mpCost: costOnly(draft.mpCost),
    target: draft.target.trim(),
    duration: draft.duration.trim(),
    offensive: draft.offensive,
    species: draft.species,
  };
  const ready =
    !full && !!(name && typed.mpCost && typed.target && typed.duration);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!ready) return;
    onAdd(name, typed);
    setDraft(EMPTY);
  };

  return (
    <form className="mt-4 grid gap-3 sm:grid-cols-2" onSubmit={submit}>
      <TextField
        label="Nome"
        value={draft.name}
        onChange={(value) => set({ name: value })}
      />
      <TextField
        label="PM"
        value={draft.mpCost}
        placeholder="10, 10 × A, até 20"
        onChange={(mpCost) => set({ mpCost })}
      />
      <TextField
        label="Alvo"
        value={draft.target}
        onChange={(target) => set({ target })}
      />
      <TextField
        label="Duração"
        value={draft.duration}
        onChange={(duration) => set({ duration })}
      />
      <SelectField
        label="Espécie"
        value={draft.species ?? ''}
        options={SPECIES_OPTIONS}
        onChange={(value) =>
          set({ species: (value || null) as Species | null })
        }
      />
      <CheckField
        label="Ofensivo"
        checked={draft.offensive}
        onChange={(offensive) => set({ offensive })}
      />
      <div className="sm:col-span-2">
        <button
          type="submit"
          className="chip"
          aria-label={`Adicionar a ${groupLabel}`}
          disabled={!ready}
        >
          Adicionar
        </button>
      </div>
    </form>
  );
}

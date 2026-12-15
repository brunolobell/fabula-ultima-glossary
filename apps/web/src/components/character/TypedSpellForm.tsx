import { useState, type FormEvent } from 'react';
import type { Species } from '../../api/types';
import type { TypedSpell } from '../../lib/character/model';
import { costOnly } from '../../lib/character/spells';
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

/** Writes in a Spell copied from a creature (Imitação Mágica). */
export function TypedSpellForm({
  groupLabel,
  full,
  species,
  onAdd,
}: {
  groupLabel: string;
  /** The Species a Spell can be copied from. */
  species: readonly Species[];
  /** The group has all its Spells. */
  full: boolean;
  onAdd: (name: string, typed: TypedSpell) => void;
}) {
  const [draft, setDraft] = useState(EMPTY);
  const set = (patch: Partial<typeof EMPTY>) =>
    setDraft((d) => ({ ...d, ...patch }));

  const name = draft.name.trim();
  const chosen =
    draft.species && species.includes(draft.species) ? draft.species : null;
  const speciesOptions = [
    { value: '', label: 'Nenhuma' },
    ...Object.entries(SPECIES_LABEL)
      .filter(([value]) => species.includes(value as Species))
      .map(([value, label]) => ({ value, label })),
  ];
  const typed: TypedSpell = {
    mpCost: costOnly(draft.mpCost),
    target: draft.target.trim(),
    duration: draft.duration.trim(),
    offensive: draft.offensive,
    species: chosen,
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
        value={chosen ?? ''}
        options={speciesOptions}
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

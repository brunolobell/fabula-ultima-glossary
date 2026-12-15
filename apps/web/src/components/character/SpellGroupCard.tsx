import { useId, useState } from 'react';
import type { EntrySummary, SpellDetails } from '../../api/types';
import type { Character, TypedSpell } from '../../lib/character/model';
import {
  addSpell,
  addTypedSpell,
  canAddSpell,
  candidates,
  copyableSpecies,
  spellGroups,
  type SpellGroup,
} from '../../lib/character/spells';
import { LiveRegion, Notice } from './Notice';
import { LABEL, pickKey, type Edit } from './shared';
import { SpellRow } from './SpellRow';
import { TypedSpellForm } from './TypedSpellForm';

/** The group of `source` as `c` has it now, for use inside an update. */
function groupNow(
  c: Character,
  source: string,
  bySlug: ReadonlyMap<string, EntrySummary>,
): SpellGroup | undefined {
  return spellGroups(c, (slug) => bySlug.get(slug)).find(
    (g) => g.source === source,
  );
}

interface Props {
  group: SpellGroup;
  character: Character;
  update: Edit;
  /** The whole entry index. */
  entries: EntrySummary[];
  bySlug: ReadonlyMap<string, EntrySummary>;
}

/** A select of the Spells that can still be picked, and its Adicionar. */
function SpellPicker({ group, character, update, entries, bySlug }: Props) {
  const [picked, setPicked] = useState('');
  const options = candidates(character, group, entries).sort((a, b) =>
    a.name.localeCompare(b.name, 'pt'),
  );
  const chosen = options.find((s) => s.slug === picked);
  const full = group.picks.length >= group.size;
  const { lists } = group.grant;
  const previewId = useId();

  const option = (spell: EntrySummary) => (
    <option
      key={spell.slug}
      value={spell.slug}
      // A full group disables only the button; the same-list rule, the option.
      disabled={!full && !canAddSpell(character, group, spell)}
    >
      {spell.name}
    </option>
  );

  const add = () => {
    if (!chosen) return;
    update((c) => {
      const g = groupNow(c, group.source, bySlug);
      const spell =
        g && candidates(c, g, entries).find((s) => s.slug === chosen.slug);
      return g && spell ? addSpell(c, g, spell) : c;
    });
    setPicked('');
  };

  return (
    <div className="mt-4 flex flex-wrap items-end gap-2">
      <label className="flex min-w-0 flex-1 flex-col gap-1">
        <span className={LABEL}>Adicionar feitiço</span>
        <select
          className="field"
          aria-label={`Adicionar feitiço a ${group.label}`}
          value={chosen ? picked : ''}
          aria-describedby={chosen?.summary ? previewId : undefined}
          onChange={(event) => setPicked(event.target.value)}
        >
          <option value="">Escolha um feitiço</option>
          {lists.length > 1
            ? lists.map((list) => (
                <optgroup key={list} label={bySlug.get(list)?.name ?? list}>
                  {options
                    .filter(
                      (s) => (s.details as SpellDetails).classSlug === list,
                    )
                    .map(option)}
                </optgroup>
              ))
            : options.map(option)}
        </select>
      </label>
      <button
        type="button"
        className="chip"
        aria-label={`Adicionar a ${group.label}`}
        disabled={!chosen || !canAddSpell(character, group, chosen)}
        onClick={add}
      >
        Adicionar
      </button>
      {/* An <option> has no tooltip, so the chosen Spell's summary is shown. */}
      {chosen?.summary && (
        <p id={previewId} className="basis-full text-meta">
          <strong>{chosen.name}</strong> {chosen.summary}
        </p>
      )}
    </div>
  );
}

/**
 * One Skill or Heroic Skill that grants Spells: how many it grants, the ones
 * picked, and a way to add another (from its lists, or typed in).
 */
export function SpellGroupCard(props: Props) {
  const { group, character, update, bySlug } = props;
  const headingId = useId();
  const { over, picks, size } = group;

  const addTyped = (name: string, typed: TypedSpell) =>
    update((c) => {
      const g = groupNow(c, group.source, bySlug);
      return g ? addTypedSpell(c, g, name, typed) : c;
    });

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} data-home="spell" className="h-tertiary tabular-nums">
        {group.label} · {picks.length} de {size}{' '}
        {size === 1 ? 'feitiço' : 'feitiços'}
      </h2>
      <LiveRegion>
        {over > 0 && (
          <Notice className="mt-2">
            <p>
              Remova {over} {over === 1 ? 'feitiço' : 'feitiços'}
            </p>
          </Notice>
        )}
      </LiveRegion>
      {picks.length > 0 && (
        <ul className="divide-y divide-line border-b border-line">
          {picks.map((pick) => (
            <SpellRow
              key={pickKey(pick)}
              pick={pick}
              bySlug={bySlug}
              update={update}
            />
          ))}
        </ul>
      )}
      {group.grant.lists.length === 0 ? (
        <TypedSpellForm
          groupLabel={group.label}
          full={picks.length >= size}
          species={copyableSpecies(character)}
          onAdd={addTyped}
        />
      ) : (
        <SpellPicker {...props} />
      )}
    </section>
  );
}

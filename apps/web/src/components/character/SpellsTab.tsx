import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import type { EntrySummary } from '../../api/types';
import type { Character } from '../../lib/character/model';
import {
  orphanSpells,
  spellGroups,
  supremeSpells,
} from '../../lib/character/spells';
import { entryPath } from '../../lib/entryTypes';
import type { Edit } from './shared';
import { SpellGroupCard } from './SpellGroupCard';
import { SpellRow } from './SpellRow';

/** The Skills named when the character has none that grants Spells. */
const GRANTING_SKILLS = [
  ['magia-elemental', 'Magia Elemental'],
  ['magia-entropica', 'Magia Entrópica'],
  ['magia-espiritual', 'Magia Espiritual'],
  ['imitacao-magica', 'Imitação Mágica'],
  ['forjar-feitico', 'Forjar Feitiço'],
] as const;

function NoSpells() {
  const last = GRANTING_SKILLS.length - 1;
  return (
    <p className="mt-4">
      Nenhum Poder deste personagem concede feitiços.{' '}
      {GRANTING_SKILLS.map(([slug, name], i) => (
        <Fragment key={slug}>
          {i === 0 ? '' : i === last ? ' e ' : ', '}
          <Link
            to={entryPath({ type: 'skill', slug })}
            className="tap text-primary underline"
          >
            {name}
          </Link>
        </Fragment>
      ))}{' '}
      concedem.
    </p>
  );
}

/**
 * The "Feitiços" tab: a card per Skill or Heroic Skill that grants Spells, the
 * supreme Spells, and the picks left without their Skill. Render it only with
 * the entry index loaded, or every pick reads as one of those.
 */
export function SpellsTab({
  character,
  update,
  entries,
  bySlug,
}: {
  character: Character;
  update: Edit;
  /** The whole entry index. */
  entries: EntrySummary[];
  bySlug: ReadonlyMap<string, EntrySummary>;
}) {
  const lookup = (slug: string) => bySlug.get(slug);
  const groups = spellGroups(character, lookup);
  const supreme = supremeSpells(character, lookup);
  const orphans = orphanSpells(character, lookup);

  if (!groups.length && !supreme.length && !orphans.length) return <NoSpells />;

  return (
    <div>
      {groups.map((group) => (
        <SpellGroupCard
          key={group.source}
          group={group}
          character={character}
          update={update}
          entries={entries}
          bySlug={bySlug}
        />
      ))}

      {supreme.length > 0 && (
        <section aria-labelledby="feiticos-supremos">
          <h2 id="feiticos-supremos" className="h-tertiary">
            Feitiços supremos
          </h2>
          <ul className="divide-y divide-line">
            {supreme.map((ref) => (
              <li key={ref.slug} className="py-2">
                <Link
                  to={entryPath({ type: 'heroic-skill', slug: ref.slug })}
                  className="tap"
                >
                  {bySlug.get(ref.slug)?.name ?? ref.name}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      {orphans.length > 0 && (
        <section aria-labelledby="feiticos-sem-poder">
          <h2 id="feiticos-sem-poder" className="h-tertiary">
            Feitiços sem Poder
          </h2>
          <ul className="divide-y divide-line">
            {orphans.map((pick, i) => (
              <SpellRow key={i} pick={pick} bySlug={bySlug} update={update} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

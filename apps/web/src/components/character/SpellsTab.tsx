import { Fragment } from 'react';
import { Link } from 'react-router-dom';
import type { EntrySummary } from '../../api/types';
import type { Character } from '../../lib/character/model';
import {
  orphanSpells,
  spellGroups,
  supremeSpells,
  type Lookup,
} from '../../lib/character/spells';
import { entryPath } from '../../lib/entryTypes';
import { EntrySummaryText } from './EntryFullText';
import { EntryLink } from './EntryLink';
import { pickKey, type Edit } from './shared';
import { SpellGroupCard } from './SpellGroupCard';
import { SpellRow } from './SpellRow';

/**
 * What is named when the character has nothing that grants Spells: the Skills,
 * and the Magisferas, a Tecnomagia option owned in the Características tab.
 */
const GRANTING = [
  ['skill', 'magia-elemental', 'Magia Elemental'],
  ['skill', 'magia-entropica', 'Magia Entrópica'],
  ['skill', 'magia-espiritual', 'Magia Espiritual'],
  ['skill', 'imitacao-magica', 'Imitação Mágica'],
  ['skill', 'forjar-feitico', 'Forjar Feitiço'],
  ['feature', 'magisferas', 'Magisferas'],
] as const;

function NoSpells() {
  const last = GRANTING.length - 1;
  return (
    <p className="mt-4">
      Nenhum Poder deste personagem concede feitiços.{' '}
      {GRANTING.map(([type, slug, name], i) => (
        <Fragment key={slug}>
          {i === 0 ? '' : i === last ? ' e ' : ', '}
          <Link
            to={entryPath({ type, slug })}
            className="text-primary underline"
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
 * A database not seeded since Skills (and the Magisferas) say what they grant:
 * the character has one that should grant Spells and its entry does not say so.
 * A Magisferas typed in by name has no slug, so it is never one of these.
 */
function lacksGrants(ch: Character, lookup: Lookup): boolean {
  const owned = [
    ...ch.classes.flatMap((c) => c.skills.map(({ slug }) => slug)),
    ...ch.features.flatMap(({ slug }) => (slug ? [slug] : [])),
  ];
  return owned.some((slug) => {
    if (!GRANTING.some(([, granting]) => granting === slug)) return false;
    const entry = lookup(slug);
    return (
      !!entry && !(entry.details as { grants?: unknown } | undefined)?.grants
    );
  });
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
  const stale = lacksGrants(character, lookup);
  const empty = !groups.length && !supreme.length && !orphans.length;

  return (
    <div>
      {stale ? (
        <p className="mt-4">
          Os dados dos feitiços deste site estão desatualizados. Os feitiços
          escolhidos continuam salvos.
        </p>
      ) : (
        empty && <NoSpells />
      )}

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
            {supreme.map((ref) => {
              const entry = bySlug.get(ref.slug);
              return (
                <li key={ref.slug} className="py-2">
                  {entry ? (
                    <>
                      <EntryLink entry={entry} summaryShown />
                      <EntrySummaryText entry={entry} bySlug={bySlug} />
                    </>
                  ) : (
                    <Link
                      to={entryPath({ type: 'heroic-skill', slug: ref.slug })}
                      className="tap"
                    >
                      {ref.name}
                    </Link>
                  )}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {orphans.length > 0 && (
        <section aria-labelledby="feiticos-sem-poder">
          <h2
            id="feiticos-sem-poder"
            data-home="spell"
            className="h-tertiary"
          >
            Feitiços sem Poder
          </h2>
          <ul className="divide-y divide-line">
            {orphans.map((pick) => (
              <SpellRow
                key={pickKey(pick)}
                pick={pick}
                bySlug={bySlug}
                update={update}
              />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

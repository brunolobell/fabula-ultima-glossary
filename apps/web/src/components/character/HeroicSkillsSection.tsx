import { useState } from 'react';
import type { EntrySummary, HeroicSkillDetails } from '../../api/types';
import {
  addHeroic,
  heroicBudget,
  heroicStatus,
  removeHeroic,
  requirementsMet,
} from '../../lib/character/heroic';
import type { Character } from '../../lib/character/model';
import { knownSpellSlugs } from '../../lib/character/spells';
import { removedLabel } from '../../lib/character/undoLabels';
import { requirementText } from '../../lib/requirements';
import { MissingEntry } from './ClassCard';
import { EntrySummaryText } from './EntryFullText';
import { Notice } from './Notice';
import { LABEL, type Edit } from './shared';
import { SkillLink } from './SkillLink';

const fold = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** The Heroic Skills taken, then the ones to choose, once a Class is mastered. */
export function HeroicSkillsSection({
  character,
  update,
  heroics,
  bySlug,
}: {
  character: Character;
  update: Edit;
  /** Every Heroic Skill in the index, by name. */
  heroics: EntrySummary[];
  bySlug: ReadonlyMap<string, EntrySummary>;
}) {
  const [filter, setFilter] = useState('');
  const budget = heroicBudget(character);
  /** A requirement may name a Spell the character knows. */
  const knownBy = (c: Character) =>
    knownSpellSlugs(c, (slug) => bySlug.get(slug));
  const known = knownBy(character);
  const taken = character.heroicSkills;
  /** Only the Heroic Skills the character can add right now. */
  const addable = heroics.filter(
    (h) =>
      heroicStatus(
        character,
        h.slug,
        h.details as HeroicSkillDetails,
        known,
      ) === 'available',
  );
  const q = fold(filter.trim());
  const shown = q ? addable.filter((h) => fold(h.name).includes(q)) : addable;

  return (
    <section aria-labelledby="poderes-heroicos">
      <h2 id="poderes-heroicos" data-home="heroic" className="h-tertiary">
        Poderes Heroicos{' '}
        {budget === 0 && taken.length === 0
          ? '(nenhum ainda)'
          : `(${taken.length} de ${budget})`}
      </h2>
      {taken.length > 0 && (
        <ul className="divide-y divide-line border-b border-line">
          {taken.map((ref, i) => {
            const entry = bySlug.get(ref.slug);
            const row = `heroic:${ref.slug}`;
            const remove = () =>
              update((c) => removeHeroic(c, ref), {
                undo: removedLabel(entry?.name ?? ref.name),
                row,
              });
            if (!entry || entry.type !== 'heroic-skill') {
              return (
                <li key={`${ref.slug}-${i}`} data-row={row} className="py-2">
                  <MissingEntry name={ref.name} onRemove={remove} />
                </li>
              );
            }
            const met = requirementsMet(
              character,
              entry.details as HeroicSkillDetails,
              known,
            );
            return (
              <li key={`${ref.slug}-${i}`} data-row={row} className="py-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <SkillLink entry={entry} summaryShown />
                    {!met && (
                      <Notice className="mt-1">
                        <p>Requisito não cumprido</p>
                      </Notice>
                    )}
                  </div>
                  <button
                    type="button"
                    className="chip"
                    aria-label={`Remover ${entry.name}`}
                    onClick={remove}
                  >
                    Remover
                  </button>
                </div>
                <EntrySummaryText entry={entry} bySlug={bySlug} />
              </li>
            );
          })}
        </ul>
      )}
      {budget === 0 ? (
        <p className="mt-3">
          Domine uma classe (nível 10) para escolher um Poder Heroico.
        </p>
      ) : addable.length === 0 ? (
        <p className="mt-3">
          Nenhum Poder Heroico disponível agora: ou você já escolheu um por
          classe dominada, ou nenhum cumpre os requisitos.
        </p>
      ) : (
        <>
          <label className="mt-4 flex flex-col gap-1">
            <span className={LABEL}>Filtrar Poderes Heroicos</span>
            <input
              type="search"
              className="field"
              value={filter}
              onChange={(event) => setFilter(event.target.value)}
            />
          </label>
          <ul className="mt-3 divide-y divide-line">
            {shown.map((h) => {
              const details = h.details as HeroicSkillDetails;
              return (
                <li key={h.slug} className="py-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0 flex-1">
                      <SkillLink entry={h} summaryShown />
                      <p className="text-meta">
                        {requirementText(details.requirements, bySlug)}
                      </p>
                    </div>
                    <button
                      type="button"
                      className="chip"
                      aria-label={`Adicionar ${h.name}`}
                      onClick={() =>
                        update((c) =>
                          heroicStatus(c, h.slug, details, knownBy(c)) ===
                          'available'
                            ? addHeroic(c, { slug: h.slug, name: h.name })
                            : c,
                        )
                      }
                    >
                      Adicionar
                    </button>
                  </div>
                  <EntrySummaryText entry={h} bySlug={bySlug} />
                </li>
              );
            })}
          </ul>
          {shown.length === 0 && (
            <p className="mt-3">Nenhum Poder Heroico com esse nome.</p>
          )}
        </>
      )}
    </section>
  );
}

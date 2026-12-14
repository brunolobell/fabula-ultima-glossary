import { useId } from 'react';
import { Link } from 'react-router-dom';
import type { ClassDetails, EntrySummary, SkillDetails } from '../../api/types';
import {
  canRaiseSkill,
  classLevel,
  isMastered,
  lowerSkill,
  raiseSkill,
  removeSkill,
  setBenefit,
} from '../../lib/character/levels';
import type { Character, ClassPick } from '../../lib/character/model';
import { entryPath } from '../../lib/entryTypes';
import { BenefitChooser } from './BenefitChooser';
import { Notice } from './Notice';
import { SkillLink } from './SkillLink';
import type { Edit } from './shared';

/** "Entrada não encontrada: X" with a button that drops the saved pick. */
export function MissingEntry({
  name,
  onRemove,
}: {
  name: string;
  onRemove: () => void;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Notice className="min-w-0">
        <p>Entrada não encontrada: {name}</p>
      </Notice>
      <button
        type="button"
        className="chip"
        aria-label={`Remover ${name}`}
        onClick={onRemove}
      >
        Remover
      </button>
    </div>
  );
}

const STEP = 'chip w-11 justify-center px-0';

/**
 * One Class: its level or "Dominada", free benefits (with the PV or PM choice),
 * and every Skill with − and +.
 */
export function ClassCard({
  pick,
  entry,
  skills,
  character,
  update,
  onRemove,
}: {
  pick: ClassPick;
  entry: EntrySummary | undefined;
  /** The Class's Skills in the index, in book order. */
  skills: EntrySummary[];
  character: Character;
  update: Edit;
  /** Takes the Class off the character; the tab offers to bring it back. */
  onRemove: (slug: string, name: string) => void;
}) {
  const headingId = useId();
  const drop = () => onRemove(pick.slug, entry?.name ?? pick.name);

  if (!entry || entry.type !== 'class') {
    return (
      <li data-class={pick.slug} className="border-b border-line py-4">
        <MissingEntry name={pick.name} onRemove={drop} />
      </li>
    );
  }

  const details = entry.details as ClassDetails;
  const level = classLevel(pick);
  const known = new Set(skills.map((s) => s.slug));
  const lost = pick.skills.filter((s) => !known.has(s.slug));

  return (
    <li data-class={pick.slug} className="border-b border-line py-4">
      <section aria-labelledby={headingId}>
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h3 id={headingId} className="font-heading text-lg uppercase">
            <Link to={entryPath(entry)} className="tap">
              {entry.name}
            </Link>
          </h3>
          <span className="font-bold tabular-nums">
            {isMastered(pick) ? 'Dominada' : `Nível ${level}`}
          </span>
        </div>
        {details.freeBenefits.length > 0 && (
          <ul className="bullets mt-2 text-meta">
            {details.freeBenefits.map((b) => (
              <li key={b}>{b}</li>
            ))}
          </ul>
        )}
        {details.hpOrMp && (
          <BenefitChooser
            className="mt-2"
            legend="Benefício inicial"
            value={pick.benefit}
            warnPending
            onChange={(b) => update((c) => setBenefit(c, pick.slug, b))}
          />
        )}
        <ul className="mt-3 divide-y divide-line">
          {skills.map((skill) => {
            const max = (skill.details as SkillDetails).maxLevel;
            const np =
              pick.skills.find((s) => s.slug === skill.slug)?.level ?? 0;
            return (
              <li
                key={skill.slug}
                className="flex flex-wrap items-center justify-between gap-2 py-1"
              >
                <SkillLink entry={skill} className="min-w-0" />
                <span className="flex items-center gap-2">
                  <span className="text-meta tabular-nums">
                    NP {np} / {max}
                  </span>
                  <button
                    type="button"
                    className={STEP}
                    aria-label={`Diminuir ${skill.name}`}
                    disabled={np === 0}
                    onClick={() =>
                      update((c) => lowerSkill(c, pick.slug, skill.slug))
                    }
                  >
                    −
                  </button>
                  <button
                    type="button"
                    className={STEP}
                    aria-label={`Aumentar ${skill.name}`}
                    disabled={
                      !canRaiseSkill(character, pick.slug, skill.slug, max)
                    }
                    onClick={() =>
                      update((c) =>
                        raiseSkill(
                          c,
                          pick.slug,
                          { slug: skill.slug, name: skill.name },
                          max,
                        ),
                      )
                    }
                  >
                    +
                  </button>
                </span>
              </li>
            );
          })}
          {lost.map((s) => (
            <li key={s.slug} className="py-1">
              <MissingEntry
                name={s.name}
                onRemove={() =>
                  update((c) => removeSkill(c, pick.slug, s.slug))
                }
              />
            </li>
          ))}
        </ul>
        <button type="button" className="chip mt-3" onClick={drop}>
          Remover {entry.name}
        </button>
      </section>
    </li>
  );
}

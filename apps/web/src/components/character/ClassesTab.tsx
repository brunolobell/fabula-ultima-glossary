import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type {
  ClassDetails,
  EntrySource,
  EntrySummary,
  SkillDetails,
} from '../../api/types';
import {
  addClass,
  assignedLevels,
  canAddClass,
  freeLevels,
  openClasses,
} from '../../lib/character/levels';
import {
  MAX_OPEN_CLASSES,
  type Character,
  type ClassPick,
} from '../../lib/character/model';
import { bookOrder } from '../../lib/character/powers';
import { SOURCE_LABEL } from '../../lib/sources';
import { BenefitChooser } from './BenefitChooser';
import { ClassCard } from './ClassCard';
import { ClassPicker } from './ClassPicker';
import { ClassCountWarning } from './ClassCountWarning';
import { HeroicSkillsSection } from './HeroicSkillsSection';
import { LiveRegion, Notice } from './Notice';
import type { Edit } from './shared';

const GUIDE_PATH = '/guias/criar-um-personagem';

const byName = (a: EntrySummary, b: EntrySummary) =>
  a.name.localeCompare(b.name, 'pt');

/** Classes grouped by book, Skills by Class in book order, Heroic Skills by name. */
function useCatalog(entries: EntrySummary[]) {
  return useMemo(() => {
    const classes = new Map<EntrySource, EntrySummary[]>();
    const skills = new Map<string, EntrySummary[]>();
    const heroics: EntrySummary[] = [];
    for (const e of entries) {
      if (e.type === 'class') {
        classes.set(e.source, [...(classes.get(e.source) ?? []), e]);
      } else if (e.type === 'skill') {
        const cls = (e.details as SkillDetails).classSlug;
        skills.set(cls, [...(skills.get(cls) ?? []), e]);
      } else if (e.type === 'heroic-skill') {
        heroics.push(e);
      }
    }
    for (const list of classes.values()) list.sort(byName);
    for (const list of skills.values())
      list.sort(bookOrder);
    heroics.sort(byName);
    const groups = (Object.keys(SOURCE_LABEL) as EntrySource[])
      .filter((s) => classes.has(s))
      .map((s) => ({ source: s, classes: classes.get(s)! }));
    return { groups, skills, heroics };
  }, [entries]);
}

/** Why no Class can be added now, whatever the pick; null when one can. */
function blockedReason(ch: Character): string | null {
  if (freeLevels(ch) <= 0) return 'Não há níveis livres';
  if (openClasses(ch).length >= MAX_OPEN_CLASSES)
    return `Você já tem ${MAX_OPEN_CLASSES} classes não dominadas`;
  return null;
}

/** The "Classes e Poderes" tab: the level count, the Classes and the Heroic Skills. */
export function ClassesTab({
  character,
  update,
  entries,
  bySlug,
}: {
  character: Character;
  update: Edit;
  entries: EntrySummary[];
  bySlug: ReadonlyMap<string, EntrySummary>;
}) {
  const { groups, skills, heroics } = useCatalog(entries);
  const [picked, setPicked] = useState('');
  const [benefit, setBenefitPick] = useState<ClassPick['benefit']>(null);
  const free = freeLevels(character);
  const empty = character.classes.length === 0;
  const reason = blockedReason(character);
  const taken = new Set(character.classes.map((c) => c.slug));
  const chosen = bySlug.get(picked);
  const asksBenefit =
    chosen?.type === 'class' && !!(chosen.details as ClassDetails).hpOrMp;
  /** A new pick starts with no PV or PM choice. */
  const pickClass = (slug: string) => {
    setPicked(slug);
    setBenefitPick(null);
  };

  const add = () => {
    if (!chosen) return;
    update((c) =>
      addClass(c, { slug: chosen.slug, name: chosen.name }, benefit),
    );
    pickClass('');
  };

  return (
    <div>
      <section aria-labelledby="classes">
        <h2 id="classes" data-home="class skill" className="h-tertiary">
          Classes
        </h2>
        {empty ? (
          <p className="mt-1">Escolha a primeira classe para começar.</p>
        ) : (
          <>
            <p className="font-bold tabular-nums">
              Níveis: {assignedLevels(character)} de {character.level}
            </p>
            <p className="text-meta text-muted">
              Níveis do personagem já usados em Poderes. NP é o nível de poder:
              quantas vezes o Poder foi escolhido.
            </p>
          </>
        )}
        <LiveRegion>
          {free < 0 && (
            <Notice className="mt-2">
              <p>
                Remova {-free} {free === -1 ? 'nível' : 'níveis'}
              </p>
            </Notice>
          )}
        </LiveRegion>

        <div
          className={`${empty ? 'mt-3' : 'mt-4'} flex flex-wrap items-end gap-2`}
        >
          <ClassPicker
            groups={groups}
            taken={taken}
            value={picked}
            onChange={pickClass}
          />
          {asksBenefit && (
            <BenefitChooser
              className="basis-full"
              legend="Benefício inicial"
              value={benefit}
              onChange={setBenefitPick}
            />
          )}
          <button
            type="button"
            className="chip"
            disabled={
              !picked ||
              !canAddClass(character, picked) ||
              (asksBenefit && !benefit)
            }
            onClick={add}
          >
            Adicionar classe
          </button>
        </div>
        {reason && <p className="mt-2 text-meta">{reason}</p>}
        <ClassCountWarning character={character} />
        {empty && (
          <p className="mt-2">
            <Link to={GUIDE_PATH} className="tap text-primary underline">
              Ver o guia Criar um personagem
            </Link>
          </p>
        )}

        <ul className="mt-4 border-t border-line">
          {character.classes.map((pick) => (
            <ClassCard
              key={pick.slug}
              pick={pick}
              entry={bySlug.get(pick.slug)}
              skills={skills.get(pick.slug) ?? []}
              character={character}
              update={update}
              bySlug={bySlug}
            />
          ))}
        </ul>
      </section>

      <HeroicSkillsSection
        character={character}
        update={update}
        heroics={heroics}
        bySlug={bySlug}
      />
    </div>
  );
}

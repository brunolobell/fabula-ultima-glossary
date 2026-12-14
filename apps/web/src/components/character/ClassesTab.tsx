import { useEffect, useMemo, useRef, useState } from 'react';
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
import type { Undo } from '../../hooks/useCharacter';
import { BenefitChooser } from './BenefitChooser';
import { ClassCard } from './ClassCard';
import { ClassCountWarning } from './ClassCountWarning';
import { HeroicSkillsSection } from './HeroicSkillsSection';
import { LiveRegion, Notice } from './Notice';
import { LABEL, type Edit } from './shared';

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
  undo,
  onRemoveClass,
  onUndo,
  onDismissUndo,
}: {
  character: Character;
  update: Edit;
  entries: EntrySummary[];
  bySlug: ReadonlyMap<string, EntrySummary>;
  /** The removal that can be taken back, or null. */
  undo: Undo | null;
  /** Removes a Class (and keeps the character as it was, for one step). */
  onRemoveClass: (slug: string, name: string) => void;
  onUndo: () => void;
  onDismissUndo: () => void;
}) {
  const { groups, skills, heroics } = useCatalog(entries);
  const [picked, setPicked] = useState('');
  const [benefit, setBenefitPick] = useState<ClassPick['benefit']>(null);
  const free = freeLevels(character);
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

  const undoButton = useRef<HTMLButtonElement>(null);
  const select = useRef<HTMLSelectElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const removed = useRef<string | null>(null);
  /** The Class to return the focus to once an undo has put it back. */
  const restoring = useRef<string | null>(null);

  // A removal leaves nothing to stand on (the button is gone with its Class),
  // so the focus goes to the way back.
  useEffect(() => {
    if (undo) undoButton.current?.focus();
  }, [undo]);

  useEffect(() => {
    const slug = restoring.current;
    if (!slug || !character.classes.some((c) => c.slug === slug)) return;
    restoring.current = null;
    list.current
      ?.querySelector<HTMLElement>(`[data-class="${CSS.escape(slug)}"] a`)
      ?.focus();
  }, [character]);

  const removeClassWithUndo = (slug: string, name: string) => {
    removed.current = slug;
    onRemoveClass(slug, name);
  };
  const undoRemoval = () => {
    restoring.current = removed.current;
    onUndo();
  };
  const dismiss = () => {
    onDismissUndo();
    select.current?.focus();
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
      {/* Always there, so that what lands in it is announced. */}
      <LiveRegion>
        {undo && (
          <Notice tone="info" className="mt-4">
            <p>{undo.label}</p>
            <div className="mt-2 flex flex-wrap gap-2">
              <button
                ref={undoButton}
                type="button"
                className="chip"
                aria-label={`Desfazer. ${undo.label}`}
                onClick={undoRemoval}
              >
                Desfazer
              </button>
              <button type="button" className="chip" onClick={dismiss}>
                Dispensar
              </button>
            </div>
          </Notice>
        )}
      </LiveRegion>
      <section aria-labelledby="classes">
        <h2 id="classes" className="h-tertiary">
          Classes
        </h2>
        <p className="font-bold tabular-nums">
          Níveis: {assignedLevels(character)} de {character.level}
        </p>
        <LiveRegion>
          {free < 0 && (
            <Notice className="mt-2">
              <p>
                Remova {-free} {free === -1 ? 'nível' : 'níveis'}
              </p>
            </Notice>
          )}
        </LiveRegion>
        <ClassCountWarning character={character} />

        <div className="mt-4 flex flex-wrap items-end gap-2">
          <label className="flex min-w-0 flex-1 flex-col gap-1">
            <span className={LABEL}>Classe</span>
            <select
              ref={select}
              className="field"
              value={picked}
              onChange={(event) => pickClass(event.target.value)}
            >
              <option value="">Escolha uma classe</option>
              {groups.map((g) => (
                <optgroup key={g.source} label={SOURCE_LABEL[g.source]}>
                  {g.classes.map((c) => (
                    <option
                      key={c.slug}
                      value={c.slug}
                      disabled={taken.has(c.slug)}
                    >
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </label>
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

        <ul ref={list} className="mt-4 border-t border-line">
          {character.classes.map((pick) => (
            <ClassCard
              key={pick.slug}
              pick={pick}
              entry={bySlug.get(pick.slug)}
              skills={skills.get(pick.slug) ?? []}
              character={character}
              update={update}
              onRemove={removeClassWithUndo}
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

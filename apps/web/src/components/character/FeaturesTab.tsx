import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type {
  ClassDetails,
  EntrySummary,
  FeatureDetails,
} from '../../api/types';
import {
  alreadyOwned,
  canAddFeature,
  featurePools,
  openedFeatures,
  poolOf,
  suggestedEntry,
  type FeaturePool,
  type OpenedFeatures,
} from '../../lib/character/featurePools';
import {
  flavorLabel,
  ingredientTotal,
  ingredientWarning,
  carryLimit,
  pairLabel,
  recipeCheck,
  recordedPairs,
  FLAVOR_PAIRS,
} from '../../lib/character/cookbook';
import { newId } from '../../lib/character/id';
import type { Character } from '../../lib/character/model';
import { removedLabel } from '../../lib/character/undoLabels';
import { entryPath } from '../../lib/entryTypes';
import {
  groupFeatures,
  kindInfo,
  offeredKinds,
  type CharacterFeature,
  type FeatureKindInfo,
} from '../../lib/features';
import { MissingEntry } from './ClassCard';
import { FeatureDialog, type FeatureDraft } from './FeatureDialog';
import { Notice } from './Notice';
import type { Edit } from './shared';

/** The Entry a feature is linked to, if the data still has it. */
function linkedEntry(
  feature: CharacterFeature,
  bySlug: ReadonlyMap<string, EntrySummary>,
): EntrySummary | undefined {
  const found = feature.slug ? bySlug.get(feature.slug) : undefined;
  if (feature.kind === 'peculiarity') {
    return found?.type === 'peculiarity' ? found : undefined;
  }
  return found?.type === 'feature' &&
    (found.details as FeatureDetails).kind === feature.kind
    ? found
    : undefined;
}

/**
 * "Dança · 2 de 3"; a pool of several kinds names its Skill. A recipe counts the
 * pairs it records (of 15) and an ingredient its quantity (of what Culinária carries).
 */
function heading(
  kind: FeatureKindInfo,
  pool: FeaturePool | null,
  character: Character,
): string {
  if (kind.id === 'cookbook') {
    const pairs = recordedPairs(character).size;
    return pairs > 0
      ? `${kind.label} · ${pairs} de ${FLAVOR_PAIRS.length}`
      : kind.label;
  }
  if (kind.id === 'ingredient') {
    const limit = carryLimit(character);
    const total = ingredientTotal(character);
    return limit === null
      ? `${kind.label} · ${total}`
      : `${kind.label} · ${total} de ${limit}`;
  }
  if (!pool) return kind.label;
  const name = pool.kinds.length > 1 ? `${pool.label} ` : '';
  return `${kind.label} · ${name}${pool.count} de ${pool.size}`;
}

/** What a pool asks of the Reader. Nothing is removed on its own. */
function poolNotes(pool: FeaturePool): string[] {
  // A kind the pool still needs has no slot when the pool is full: one of the
  // others has to go, and that also brings it back to the limit.
  const toFree = pool.count + pool.missing.length - pool.size;
  if (pool.missing.length > 0 && toFree > 0) {
    const names = pool.missing.map((k) => kindInfo(k).label).join(' e ');
    return [`Remova ${toFree} para escolher: ${names}.`];
  }
  if (pool.over > 0) {
    return [
      pool.size === 0
        ? `Remova ${pool.over}, ou adquira o Poder ${pool.label}.`
        : `Remova ${pool.over} para ficar no limite.`,
    ];
  }
  return [];
}

/** One feature: its name and text, with Editar and Remover. */
function FeatureRow({
  feature,
  bySlug,
  suggestion,
  onLink,
  onEdit,
  onRemove,
}: {
  feature: CharacterFeature;
  bySlug: ReadonlyMap<string, EntrySummary>;
  /** The Entry a typed feature can be linked to. */
  suggestion: EntrySummary | null;
  onLink: (entry: EntrySummary) => void;
  onEdit: (opener: HTMLElement) => void;
  onRemove: () => void;
}) {
  const editButton = useRef<HTMLButtonElement>(null);
  const entry = linkedEntry(feature, bySlug);

  if (feature.slug && !entry) {
    return (
      <li data-row={`feature:${feature.id}`} className="py-2">
        <MissingEntry name={feature.name} onRemove={onRemove} />
      </li>
    );
  }

  const name = entry?.name ?? feature.name;
  const text = feature.description || entry?.summary;
  // The Gourmet's: a recipe's pair and choice, an ingredient's flavor and quantity.
  const facts = feature.flavors
    ? [
        pairLabel(feature.flavors),
        ...(feature.choice ? [feature.choice] : []),
      ].join(' · ')
    : feature.flavor
      ? `Sabor ${flavorLabel(feature.flavor)} · quantidade ${feature.quantity ?? 1}`
      : null;

  return (
    <li
      data-row={`feature:${feature.id}`}
      className="flex flex-wrap items-center justify-between gap-2 py-2"
    >
      <div className="min-w-0 flex-1 basis-60 break-words">
        {entry ? (
          <Link to={entryPath(entry)} className="tap">
            {name}
          </Link>
        ) : (
          <span className="font-bold">{name}</span>
        )}
        {facts && <p className="text-meta">{facts}</p>}
        {text && <p className="whitespace-pre-line text-meta">{text}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        {suggestion && (
          <button
            type="button"
            className="chip"
            onClick={() => {
              // This button goes once linked: the focus stays in the row.
              editButton.current?.focus();
              onLink(suggestion);
            }}
          >
            Vincular a {suggestion.name}
          </button>
        )}
        <button
          ref={editButton}
          type="button"
          className="chip"
          aria-label={`Editar ${name}`}
          onClick={(event) => onEdit(event.currentTarget)}
        >
          Editar
        </button>
        <button
          type="button"
          className="chip"
          aria-label={`Remover ${name}`}
          onClick={onRemove}
        >
          Remover
        </button>
      </div>
    </li>
  );
}

/** The options a read-only kind's Poder opens at the character's NP: links, nothing to pick. */
function OpenedList({ opened }: { opened: OpenedFeatures }) {
  const { kind, skill, np, options } = opened;
  const id = `abertas-${kind.id}`;
  return (
    <section aria-labelledby={id}>
      <h3 id={id} className="h-minor">
        {`${kind.label.replace(/ão$/, 'ões')} · NP ${np}`}
      </h3>
      <p className="text-meta">
        {`Abertas pelo Poder ${skill}; nada a escolher.`}
      </p>
      <ul className="divide-y divide-line">
        {options.map((entry) => (
          <li key={entry.slug} className="py-2">
            <Link to={entryPath(entry)} className="tap">
              {entry.name}
            </Link>
            <p className="text-meta">{entry.summary}</p>
          </li>
        ))}
      </ul>
    </section>
  );
}

/** The "Características" tab: the features by kind, and the dialog that adds one. */
export function FeaturesTab({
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
  const [dialog, setDialog] = useState<{
    editing: CharacterFeature | null;
    /** The button that opened it, which gets the focus back. */
    opener: HTMLElement;
  } | null>(null);
  const addButton = useRef<HTMLButtonElement>(null);
  const lookup = (slug: string) => bySlug.get(slug);
  const pools = featurePools(character, lookup, entries);
  const opened = openedFeatures(character, entries);
  const classTraits = (slug: string) => {
    const entry = bySlug.get(slug);
    return entry?.type === 'class'
      ? (entry.details as ClassDetails).traits
      : [];
  };

  const save = (draft: FeatureDraft) => {
    const editing = dialog?.editing;
    const id = editing?.id ?? newId();
    update((c) => {
      if (editing) {
        return {
          ...c,
          features: c.features.map((f) => (f.id === id ? { id, ...draft } : f)),
        };
      }
      const entry = (draft.slug && lookup(draft.slug)) || null;
      // A character has at most one Peculiaridade; the rest follow their pool.
      const allowed =
        draft.kind === 'peculiarity'
          ? !c.features.some((f) => f.kind === 'peculiarity')
          : draft.kind === 'cookbook' && draft.flavors && entry
            ? recipeCheck(c, {
                entry,
                flavors: draft.flavors,
                choice: draft.choice,
              }).ok
            : canAddFeature(
                c,
                draft.kind,
                entry,
                poolOf(draft.kind, featurePools(c, lookup, entries)),
              ).ok;
      return allowed
        ? { ...c, features: [...c.features, { id, ...draft }] }
        : c;
    });
  };

  const link = (id: string, entry: EntrySummary) =>
    update((c) => ({
      ...c,
      features: c.features.map((f) =>
        f.id === id ? { ...f, slug: entry.slug, name: entry.name } : f,
      ),
    }));

  // A pool of several kinds says what it asks once, under its first group.
  const noted = new Set<FeaturePool>();
  const groups = groupFeatures(character.features).map((group) => {
    const pool =
      group.kind.id === 'peculiarity' ? null : poolOf(group.kind.id, pools);
    const notes = pool && !noted.has(pool) ? poolNotes(pool) : [];
    if (pool) noted.add(pool);
    // Only a warning: nothing is removed above what Culinária carries.
    const carrying =
      group.kind.id === 'ingredient' ? ingredientWarning(character) : null;
    if (carrying) notes.push(carrying);
    return { ...group, pool, notes };
  });

  const suggestionFor = (
    feature: CharacterFeature,
    pool: FeaturePool | null,
  ) => {
    const entry = suggestedEntry(feature, entries);
    return entry && !alreadyOwned(character, feature.kind, entry.slug, pool)
      ? entry
      : null;
  };

  /** One step of undo; the notice takes the focus (the row's button is gone). */
  const remove = (feature: CharacterFeature) => {
    const name = linkedEntry(feature, bySlug)?.name ?? feature.name;
    update(
      (c) => ({ ...c, features: c.features.filter((f) => f.id !== feature.id) }),
      { undo: removedLabel(name), row: `feature:${feature.id}` },
    );
  };

  return (
    <section aria-labelledby="caracteristicas-titulo">
      <h2
        id="caracteristicas-titulo"
        data-home="feature"
        className="h-tertiary"
      >
        Características
      </h2>
      <button
        ref={addButton}
        type="button"
        className="chip"
        onClick={(event) =>
          setDialog({ editing: null, opener: event.currentTarget })
        }
      >
        Adicionar característica
      </button>

      {character.features.length === 0 ? (
        <p className="mt-4">Nenhuma característica ainda.</p>
      ) : (
        groups.map(({ kind, features, pool, notes }) => (
          <div key={kind.id}>
            <h3 className="h-minor">{heading(kind, pool, character)}</h3>
            {kind.note && <p className="text-meta">{kind.note}</p>}
            {notes.map((note) => (
              <Notice key={note} className="mt-2">
                <p>{note}</p>
              </Notice>
            ))}
            <ul className="divide-y divide-line">
              {features.map((feature) => (
                <FeatureRow
                  key={feature.id}
                  feature={feature}
                  bySlug={bySlug}
                  suggestion={suggestionFor(feature, pool)}
                  onLink={(entry) => link(feature.id, entry)}
                  onEdit={(opener) => setDialog({ editing: feature, opener })}
                  onRemove={() => remove(feature)}
                />
              ))}
            </ul>
          </div>
        ))
      )}

      {opened.map((o) => (
        <OpenedList key={o.kind.id} opened={o} />
      ))}

      {dialog && (
        <FeatureDialog
          editing={dialog.editing}
          offered={offeredKinds(
            character.classes.map((c) => c.slug),
            classTraits,
          )}
          character={character}
          entries={entries}
          bySlug={bySlug}
          onSave={save}
          onClose={() => setDialog(null)}
          returnFocus={() => {
            const { opener } = dialog;
            (opener.isConnected ? opener : addButton.current)?.focus();
          }}
        />
      )}
    </section>
  );
}

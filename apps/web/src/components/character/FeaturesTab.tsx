import { useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ClassDetails, EntrySummary } from '../../api/types';
import { newId } from '../../lib/character/id';
import type { Character } from '../../lib/character/model';
import { entryPath } from '../../lib/entryTypes';
import {
  groupFeatures,
  offeredKinds,
  type CharacterFeature,
} from '../../lib/features';
import { MissingEntry } from './ClassCard';
import { FeatureDialog, type FeatureDraft } from './FeatureDialog';
import type { Edit } from './shared';

/** One feature: its name and text, with Editar and Remover. */
function FeatureRow({
  feature,
  bySlug,
  onEdit,
  onRemove,
}: {
  feature: CharacterFeature;
  bySlug: ReadonlyMap<string, EntrySummary>;
  onEdit: (opener: HTMLElement) => void;
  onRemove: () => void;
}) {
  const found = feature.slug ? bySlug.get(feature.slug) : undefined;
  const entry = found?.type === 'peculiarity' ? found : undefined;

  if (feature.slug && !entry) {
    return (
      <li className="py-2">
        <MissingEntry name={feature.name} onRemove={onRemove} />
      </li>
    );
  }

  const name = entry?.name ?? feature.name;
  const text = feature.description || entry?.summary;

  return (
    <li className="flex flex-wrap items-center justify-between gap-2 py-2">
      <div className="min-w-0 flex-1 basis-60 break-words">
        {entry ? (
          <Link to={entryPath(entry)} className="tap">
            {name}
          </Link>
        ) : (
          <span className="font-bold">{name}</span>
        )}
        {text && <p className="whitespace-pre-line text-meta">{text}</p>}
      </div>
      <div className="flex flex-wrap gap-2">
        <button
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
  const peculiarities = useMemo(
    () =>
      entries
        .filter((e) => e.type === 'peculiarity')
        .sort((a, b) => a.name.localeCompare(b.name, 'pt')),
    [entries],
  );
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
      // A character has at most one Peculiaridade.
      const second =
        draft.kind === 'peculiarity' &&
        c.features.some((f) => f.kind === 'peculiarity');
      return second ? c : { ...c, features: [...c.features, { id, ...draft }] };
    });
  };

  const remove = (id: string) => {
    update((c) => ({ ...c, features: c.features.filter((f) => f.id !== id) }));
    // The row is about to go: keep the focus on the tab.
    addButton.current?.focus();
  };

  return (
    <section aria-labelledby="caracteristicas-titulo">
      <h2 id="caracteristicas-titulo" className="h-minor">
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
        groupFeatures(character.features).map(({ kind, features }) => (
          <div key={kind.id}>
            <h3 className="h-minor">{kind.label}</h3>
            <ul className="divide-y divide-line">
              {features.map((feature) => (
                <FeatureRow
                  key={feature.id}
                  feature={feature}
                  bySlug={bySlug}
                  onEdit={(opener) => setDialog({ editing: feature, opener })}
                  onRemove={() => remove(feature.id)}
                />
              ))}
            </ul>
          </div>
        ))
      )}

      {dialog && (
        <FeatureDialog
          editing={dialog.editing}
          offered={offeredKinds(
            character.classes.map((c) => c.slug),
            classTraits,
          )}
          hasPeculiarity={character.features.some(
            (f) => f.kind === 'peculiarity',
          )}
          peculiarities={peculiarities}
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

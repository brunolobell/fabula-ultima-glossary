import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import type { EntrySummary, PeculiarityDetails } from '../../api/types';
import {
  canAddFeature,
  featureCandidates,
  featurePools,
  kindsWithEntries,
  poolOf,
  remainingFor,
  type AddCheck,
} from '../../lib/character/featurePools';
import {
  CHOICES,
  effectChoice,
  flavorLabel,
  FLAVOR_PAIRS,
  ingredientWarning,
  pairKey,
  recipeCheck,
} from '../../lib/character/cookbook';
import { MAX_COUNT, type Character } from '../../lib/character/model';
import { entryPath } from '../../lib/entryTypes';
import {
  FLAVORS,
  kindInfo,
  pickableKinds,
  type CharacterFeature,
  type FeatureKind,
} from '../../lib/features';
import { ChoiceSelect, IngredientFields, PairSelect } from './GourmetFields';
import { LABEL } from './shared';

/** What the dialog hands back: a feature without its id. */
export type FeatureDraft = Omit<CharacterFeature, 'id'>;

/** The matches that can take the focus. Filtered here: jsdom misreads `:not(:disabled)`. */
function enabled(root: HTMLElement, selector: string): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => !el.matches(':disabled'),
  );
}

/** Where the book lists the options of a kind; null when it lists none. */
function whereListed(
  kind: FeatureKind,
  bySlug: ReadonlyMap<string, EntrySummary>,
): { to: string; label: string } | null {
  switch (kind) {
    case 'misc':
      return null;
    case 'camp-activity':
      return {
        to: '/regras/atividades-de-acampamento',
        label: 'Ver as Atividades de Acampamento',
      };
    case 'peculiarity':
      return { to: '/peculiaridades', label: 'Ver as Peculiaridades' };
    case 'project':
      return { to: '/regras/projetos', label: 'Ver as regras de Projetos' };
    default: {
      const entry = bySlug.get(kindInfo(kind).classes[0]);
      return entry
        ? { to: entryPath(entry), label: `Ver as opções em ${entry.name}` }
        : null;
    }
  }
}

const OK: AddCheck = { ok: true };

/** A new tab, so reading keeps what was typed. */
function NewTabLink({ to, label }: { to: string; label: string }) {
  return (
    <p>
      <Link
        to={to}
        target="_blank"
        rel="noreferrer"
        className="tap text-primary underline"
      >
        {label} (abre em outra aba)
      </Link>
    </p>
  );
}

/**
 * Adds a Character Feature in two steps (the kind, then what it is), or edits
 * one in the second. A kind with `feature` Entries is picked from a list, or
 * written by hand; a pool limits both. A modal: focus moves in, stays in, and
 * `returnFocus` gives it back on close. Every opening starts clean.
 */
export function FeatureDialog({
  editing,
  offered,
  character,
  entries,
  bySlug,
  onSave,
  onClose,
  returnFocus,
}: {
  editing: CharacterFeature | null;
  /** The kinds the character's Classes give, and those of everyone. */
  offered: FeatureKind[];
  character: Character;
  entries: EntrySummary[];
  bySlug: ReadonlyMap<string, EntrySummary>;
  onSave: (draft: FeatureDraft) => void;
  onClose: () => void;
  returnFocus: () => void;
}) {
  const [kind, setKind] = useState<FeatureKind | null>(editing?.kind ?? null);
  const [showAll, setShowAll] = useState(false);
  // The draft outlives "Voltar", so picking another kind keeps the text.
  const [name, setName] = useState(editing?.name ?? '');
  const [description, setDescription] = useState(editing?.description ?? '');
  const [slug, setSlug] = useState(editing?.slug ?? '');
  const [writing, setWriting] = useState(editing?.slug === null);
  // The Gourmet's: a recipe's pair (as `pairKey`) and choice, an ingredient's flavor and quantity.
  const [pair, setPair] = useState(
    editing?.flavors ? pairKey(editing.flavors) : '',
  );
  const [choice, setChoice] = useState(editing?.choice ?? '');
  const [flavor, setFlavor] = useState<string>(editing?.flavor ?? '');
  const [quantity, setQuantity] = useState(String(editing?.quantity ?? 1));
  const panel = useRef<HTMLDivElement>(null);
  const left = useRef<FeatureKind | null>(null);
  const id = useId();
  const titleId = `${id}-titulo`;
  const noteId = `${id}-nota`;
  const reasonId = `${id}-motivo`;

  const latest = useRef({ onClose, returnFocus });
  latest.current = { onClose, returnFocus };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.isComposing) {
        event.preventDefault();
        latest.current.onClose();
        return;
      }
      if (event.key !== 'Tab' || !panel.current) return;
      const items = enabled(
        panel.current,
        'a[href], button, input, select, textarea',
      );
      const first = items[0];
      const last = items[items.length - 1];
      const active = document.activeElement;
      if (event.shiftKey && (active === first || active === panel.current)) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && active === last) {
        event.preventDefault();
        first.focus();
      }
    };
    const onFocusIn = (event: FocusEvent) => {
      if (!panel.current?.contains(event.target as Node)) {
        panel.current?.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('focusin', onFocusIn);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('focusin', onFocusIn);
      // Only after the trap is gone, or it would pull the focus back.
      latest.current.returnFocus();
    };
  }, []);

  // Each step starts on its first control; "Voltar" on the kind it left.
  useEffect(() => {
    const root = panel.current;
    if (!root) return;
    const kinds = enabled(root, '[data-kind]');
    const target = kind
      ? root.querySelector<HTMLElement>('form input, form select')
      : (kinds.find((el) => el.dataset.kind === left.current) ?? kinds[0]);
    (target ?? root).focus();
  }, [kind]);

  // Editing adds nothing: limits and lists leave out the one being edited.
  const others = editing
    ? {
        ...character,
        features: character.features.filter((f) => f.id !== editing.id),
      }
    : character;
  const pools = featurePools(others, (s) => bySlug.get(s), entries);
  const hasPeculiarity = others.features.some((f) => f.kind === 'peculiarity');

  const peculiar = kind === 'peculiarity';
  const fromList = !!kind && !peculiar && kindsWithEntries(entries).has(kind);
  const picking = peculiar || (fromList && !writing);
  const pool = kind && !peculiar ? poolOf(kind, pools) : null;

  let choices: EntrySummary[] = [];
  if (peculiar) {
    choices = entries
      .filter((e) => e.type === 'peculiarity')
      .sort((a, b) => a.name.localeCompare(b.name, 'pt'));
  } else if (kind && fromList) {
    choices = featureCandidates(others, kind, entries, pool);
    // What the feature already is stays choosable.
    const current = editing?.slug ? bySlug.get(editing.slug) : undefined;
    if (current && !choices.some((c) => c.slug === current.slug)) {
      choices = [current, ...choices];
    }
  }
  const chosen = picking ? choices.find((c) => c.slug === slug) : undefined;
  const recipe = kind === 'cookbook' && picking;
  const ingredient = kind === 'ingredient';
  const flavors = FLAVOR_PAIRS.find((p) => pairKey(p) === pair) ?? null;
  const asks = recipe && chosen ? effectChoice(chosen) : null;
  // A choice left over from another effect does not count.
  const picked = asks && CHOICES[asks].options.includes(choice) ? choice : '';
  const flavorId = FLAVORS.find((f) => f.id === flavor)?.id ?? null;
  const amount = Number(quantity);
  const amountOk =
    quantity.trim() !== '' &&
    Number.isInteger(amount) &&
    amount >= 1 &&
    amount <= MAX_COUNT;
  const requirement = peculiar
    ? (chosen?.details as PeculiarityDetails | undefined)?.requirement
    : null;
  // Under a list, a note already written stays in sight.
  const showNote = picking && !!editing?.description;

  let check: AddCheck =
    !editing && kind && !peculiar
      ? canAddFeature(others, kind, chosen ?? null, pool)
      : OK;
  if (recipe && chosen && flavors && (!asks || picked)) {
    check = recipeCheck(others, {
      entry: chosen,
      flavors,
      choice: picked || undefined,
    });
  }
  const ready = ingredient
    ? !!flavorId && amountOk && check.ok
    : recipe
      ? !!chosen && !!flavors && (!asks || !!picked) && check.ok
      : (picking ? !!chosen : !!name.trim()) && check.ok;
  // Above the limit Culinária sets, the ingredients are still added: it only warns.
  const carrying =
    ingredient && flavorId && amountOk
      ? ingredientWarning({
          ...others,
          features: [
            ...others.features,
            {
              id: '',
              kind: 'ingredient',
              name: '',
              description: '',
              slug: null,
              quantity: amount,
            },
          ],
        })
      : null;

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!kind || !ready) return;
    if (ingredient && flavorId) {
      onSave({
        kind,
        name: name.trim() || flavorLabel(flavorId),
        description: description.trim(),
        slug: null,
        flavor: flavorId,
        quantity: amount,
      });
      onClose();
      return;
    }
    onSave({
      kind,
      name: chosen ? chosen.name : name.trim(),
      description: picking && !showNote ? '' : description.trim(),
      slug: chosen ? chosen.slug : null,
      ...(recipe && flavors && { flavors }),
      ...(picked && { choice: picked }),
    });
    onClose();
  };

  const title = kind
    ? `${editing ? 'Editar' : 'Adicionar'}: ${kindInfo(kind).label}`
    : 'Adicionar característica';
  const link = kind && whereListed(kind, bySlug);
  const kinds = (
    showAll
      ? pickableKinds()
      : pickableKinds().filter((k) => offered.includes(k.id))
  ).map((k) => {
    const limit = k.id === 'peculiarity' ? null : poolOf(k.id, pools);
    const added = limit ? canAddFeature(others, k.id, null, limit) : OK;
    return {
      ...k,
      remaining: limit ? remainingFor(k.id, limit) : null,
      reason: added.ok ? null : added.reason,
    };
  });
  // Two kinds of one full pool share its reason.
  const reasons = [...new Set(kinds.flatMap((k) => k.reason ?? []))];

  const descriptionField = (
    <label className="flex flex-col gap-1">
      <span className={LABEL}>Descrição</span>
      <textarea
        className="field"
        rows={4}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
      />
    </label>
  );

  return createPortal(
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-scrim p-4 sm:items-center"
      // A press on the scrim must not take the focus out of the dialog.
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) event.preventDefault();
      }}
    >
      <div
        ref={panel}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        className="max-h-full w-full max-w-lg overflow-y-auto overscroll-contain rounded border border-line bg-bg p-4"
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="font-heading text-xl uppercase">
            {title}
          </h2>
          <button type="button" className="chip" onClick={onClose}>
            Fechar
          </button>
        </div>

        {!kind ? (
          <>
            <div className="mt-4 flex flex-wrap gap-2">
              {kinds.map((k) => {
                const taken = k.id === 'peculiarity' && hasPeculiarity;
                const describedBy = taken
                  ? noteId
                  : k.reason
                    ? `${reasonId}-${reasons.indexOf(k.reason)}`
                    : undefined;
                return (
                  <button
                    key={k.id}
                    type="button"
                    className="chip"
                    data-kind={k.id}
                    disabled={taken || !!k.reason}
                    aria-describedby={describedBy}
                    onClick={() => {
                      // Another kind starts on its list again.
                      if (left.current !== k.id) setWriting(false);
                      setKind(k.id);
                    }}
                  >
                    {k.label}
                    {k.remaining !== null &&
                      ` (${k.remaining} ${k.remaining === 1 ? 'restante' : 'restantes'})`}
                  </button>
                );
              })}
            </div>
            {reasons.map((reason, i) => (
              <p
                key={reason}
                id={`${reasonId}-${i}`}
                className="mt-2 text-meta"
              >
                {reason}
              </p>
            ))}
            {hasPeculiarity && (
              <p id={noteId} className="mt-2 text-meta">
                O personagem já tem uma Peculiaridade.
              </p>
            )}
            <div className="mt-4 border-t border-line pt-3">
              <button
                type="button"
                className="chip"
                aria-pressed={showAll}
                onClick={() => setShowAll((v) => !v)}
              >
                Mostrar todos
              </button>
            </div>
          </>
        ) : (
          <form className="mt-4 grid gap-3" onSubmit={submit}>
            {kindInfo(kind).note && (
              <p className="text-meta">{kindInfo(kind).note}</p>
            )}
            {picking ? (
              <>
                {recipe && (
                  <PairSelect others={others} value={pair} onChange={setPair} />
                )}
                <label className="flex flex-col gap-1">
                  <span className={LABEL}>
                    {recipe ? 'Efeito' : kindInfo(kind).label}
                  </span>
                  <select
                    className="field min-w-0"
                    value={chosen?.slug ?? ''}
                    onChange={(event) => {
                      setSlug(event.target.value);
                      // Each effect asks for its own choice.
                      setChoice('');
                    }}
                  >
                    <option value="">
                      {recipe
                        ? 'Escolha um efeito'
                        : `Escolha ${kindInfo(kind).article} ${kindInfo(kind).label.toLowerCase()}`}
                    </option>
                    {choices.map((c) => (
                      <option key={c.slug} value={c.slug}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                {choices.length === 0 && (
                  <p className="text-meta">Não há outra opção na lista.</p>
                )}
                {chosen && <p>{chosen.summary}</p>}
                {chosen && !peculiar && (
                  <NewTabLink
                    to={entryPath(chosen)}
                    label={`Ver ${chosen.name}`}
                  />
                )}
                {recipe && chosen && (
                  <ChoiceSelect
                    others={others}
                    effect={chosen}
                    value={picked}
                    onChange={setChoice}
                  />
                )}
                {requirement && (
                  <p className="text-meta">Requisito: {requirement}</p>
                )}
                {showNote && descriptionField}
              </>
            ) : ingredient ? (
              <>
                <IngredientFields
                  flavor={flavor}
                  name={name}
                  quantity={quantity}
                  onFlavor={setFlavor}
                  onName={setName}
                  onQuantity={setQuantity}
                />
                {descriptionField}
                {carrying && <p className="text-meta">{carrying}</p>}
              </>
            ) : (
              <>
                <label className="flex flex-col gap-1">
                  <span className={LABEL}>Nome</span>
                  <input
                    type="text"
                    className="field"
                    value={name}
                    onChange={(event) => setName(event.target.value)}
                  />
                </label>
                {descriptionField}
              </>
            )}
            {fromList && (
              <div>
                <button
                  type="button"
                  className="chip"
                  aria-pressed={writing}
                  onClick={() => setWriting((v) => !v)}
                >
                  {kindInfo(kind).article === 'um'
                    ? 'Escrever outro'
                    : 'Escrever outra'}
                </button>
              </div>
            )}
            {link && <NewTabLink to={link.to} label={link.label} />}
            {!check.ok && (
              <p id={reasonId} className="text-meta">
                {check.reason}
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button
                type="submit"
                className="chip"
                disabled={!ready}
                aria-describedby={check.ok ? undefined : reasonId}
              >
                {editing ? 'Salvar' : 'Adicionar'}
              </button>
              {!editing && (
                <button
                  type="button"
                  className="chip"
                  onClick={() => {
                    left.current = kind;
                    setKind(null);
                  }}
                >
                  Voltar
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}

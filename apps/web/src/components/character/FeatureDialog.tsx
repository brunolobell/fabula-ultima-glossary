import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import type { EntrySummary, PeculiarityDetails } from '../../api/types';
import { entryPath } from '../../lib/entryTypes';
import {
  FEATURE_KINDS,
  type CharacterFeature,
  type FeatureKind,
} from '../../lib/features';
import { LABEL } from './shared';

/** What the dialog hands back: a feature without its id. */
export type FeatureDraft = Omit<CharacterFeature, 'id'>;

/** The matches that can take the focus. Filtered here: jsdom misreads `:not(:disabled)`. */
function enabled(root: HTMLElement, selector: string): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => !el.matches(':disabled'),
  );
}

const kindInfo = (id: FeatureKind) => FEATURE_KINDS.find((k) => k.id === id)!;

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

/**
 * Adds a Character Feature in two steps (the kind, then its text), or edits one
 * in the second. A modal: focus moves in, stays in, and `returnFocus` gives it
 * back on close. Every opening starts clean.
 */
export function FeatureDialog({
  editing,
  offered,
  hasPeculiarity,
  peculiarities,
  bySlug,
  onSave,
  onClose,
  returnFocus,
}: {
  editing: CharacterFeature | null;
  /** The kinds the character's Classes give, and those of everyone. */
  offered: FeatureKind[];
  hasPeculiarity: boolean;
  peculiarities: EntrySummary[];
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
  const panel = useRef<HTMLDivElement>(null);
  const left = useRef<FeatureKind | null>(null);
  const id = useId();
  const titleId = `${id}-titulo`;
  const noteId = `${id}-nota`;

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

  const picking = kind === 'peculiarity';
  const chosen = picking
    ? peculiarities.find((p) => p.slug === slug)
    : undefined;
  const requirement = (chosen?.details as PeculiarityDetails | undefined)
    ?.requirement;
  const ready = picking ? !!chosen : !!name.trim();

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!kind || !ready) return;
    onSave({
      kind,
      name: chosen ? chosen.name : name.trim(),
      description: picking ? (editing?.description ?? '') : description.trim(),
      slug: chosen ? chosen.slug : null,
    });
    onClose();
  };

  const title = kind
    ? `${editing ? 'Editar' : 'Adicionar'}: ${kindInfo(kind).label}`
    : 'Adicionar característica';
  const link = kind && whereListed(kind, bySlug);
  const kinds = showAll
    ? FEATURE_KINDS
    : FEATURE_KINDS.filter((k) => offered.includes(k.id));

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
                return (
                  <button
                    key={k.id}
                    type="button"
                    className="chip"
                    data-kind={k.id}
                    disabled={taken}
                    aria-describedby={taken ? noteId : undefined}
                    onClick={() => setKind(k.id)}
                  >
                    {k.label}
                  </button>
                );
              })}
            </div>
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
            {picking ? (
              <>
                <label className="flex flex-col gap-1">
                  <span className={LABEL}>Peculiaridade</span>
                  <select
                    className="field min-w-0"
                    value={chosen?.slug ?? ''}
                    onChange={(event) => setSlug(event.target.value)}
                  >
                    <option value="">Escolha uma peculiaridade</option>
                    {peculiarities.map((p) => (
                      <option key={p.slug} value={p.slug}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </label>
                {chosen && <p>{chosen.summary}</p>}
                {requirement && (
                  <p className="text-meta">Requisito: {requirement}</p>
                )}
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
                <label className="flex flex-col gap-1">
                  <span className={LABEL}>Descrição</span>
                  <textarea
                    className="field"
                    rows={4}
                    value={description}
                    onChange={(event) => setDescription(event.target.value)}
                  />
                </label>
              </>
            )}
            {link && (
              // A new tab, so reading the options keeps what was typed.
              <p>
                <Link
                  to={link.to}
                  target="_blank"
                  rel="noreferrer"
                  className="tap text-primary underline"
                >
                  {link.label} (abre em outra aba)
                </Link>
              </p>
            )}
            <div className="flex flex-wrap gap-2">
              <button type="submit" className="chip" disabled={!ready}>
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

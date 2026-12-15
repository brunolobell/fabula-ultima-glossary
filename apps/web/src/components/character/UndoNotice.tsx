import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { Undo } from '../../hooks/useCharacter';
import { LiveRegion, Notice } from './Notice';

/** What can take the focus inside a row: the first of these. */
const FOCUSABLE =
  'a[href], button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex]:not([tabindex="-1"])';

/** The kind of a `data-row` ("class:elementalista" is a "class"). */
const kindOf = (row: string | undefined) => row?.split(':')[0] ?? '';

/**
 * The one line that offers to take the last "Remover" back, for every tab: it
 * says what went ("Removido: X"), with Desfazer and Dispensar. It stays until
 * the next edit, a change of tab or mode, a copy from another tab, Dispensar
 * or Escape; nothing times it out.
 *
 * It sits in a live region that is always mounted, so the message is announced
 * when it arrives. It is sticky (`.undo-bar`), so a removal far down a long
 * list leaves it in view and the focus can go to it without moving the page.
 *
 * Focus: after a removal it goes to Desfazer (the button that was clicked is
 * gone with its row); after Desfazer to the first control of the restored row
 * (`data-row`), or the heading of its section (`data-home`); after Dispensar
 * to the section's own control (`data-undo-focus`) or its heading. With a
 * mouse or a touch, Dispensar moves the focus without scrolling, so the page
 * stays where the Reader is. Focus never falls to the page body. The list of
 * characters uses it too, with `data-undo-scope` where a tab has its panel.
 */
export function UndoNotice({
  undo,
  onUndo,
  onDismiss,
}: {
  undo: Undo | null;
  onUndo: () => void;
  onDismiss: () => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const undoButton = useRef<HTMLButtonElement>(null);
  /** Where the focus goes once the step is gone, and how. */
  const after = useRef<{
    how: 'restore' | 'dismiss';
    row: string | undefined;
    quiet: boolean;
  } | null>(null);

  useEffect(() => {
    if (undo) {
      undoButton.current?.focus();
      return;
    }
    const pending = after.current;
    after.current = null;
    if (!pending) return;
    const panel =
      box.current?.closest<HTMLElement>(
        '[role="tabpanel"], [data-undo-scope]',
      ) ?? document.body;
    const kind = kindOf(pending.row);
    const find = (selector: string) =>
      panel.querySelector<HTMLElement>(selector);
    const row =
      pending.how === 'restore' && pending.row
        ? find(`[data-row="${CSS.escape(pending.row)}"]`)
        : null;
    const own =
      pending.how === 'dismiss' && kind
        ? find(`[data-undo-focus~="${CSS.escape(kind)}"]`)
        : null;
    const home = kind ? find(`[data-home~="${CSS.escape(kind)}"]`) : null;
    const target =
      (row && (row.matches(FOCUSABLE) ? row : row.querySelector<HTMLElement>(FOCUSABLE))) ||
      own ||
      home ||
      panel;
    // A heading or the panel is only a place to stand: it takes no Tab stop.
    if (!target.matches(FOCUSABLE) && !target.hasAttribute('tabindex')) {
      target.tabIndex = -1;
    }
    target.focus({ preventScroll: pending.quiet });
  }, [undo]);

  // A focused field must stop under the bar, as it does under the pinned strip.
  useEffect(() => {
    const el = box.current;
    if (!undo || !el) return;
    const root = document.documentElement;
    const measure = () =>
      root.style.setProperty('--undo-h', `${el.offsetHeight}px`);
    measure();
    root.setAttribute('data-undo', '');
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(measure);
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      root.removeAttribute('data-undo');
      root.style.removeProperty('--undo-h');
    };
  }, [undo]);

  const restore = () => {
    after.current = { how: 'restore', row: undo?.row, quiet: false };
    onUndo();
  };
  const dismiss = (quiet: boolean) => {
    after.current = { how: 'dismiss', row: undo?.row, quiet };
    onDismiss();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLElement>) => {
    if (event.key !== 'Escape' || !undo) return;
    event.stopPropagation();
    dismiss(false);
  };

  return (
    // The region is always here, so what lands in it is announced.
    <LiveRegion className="undo-bar">
      {undo && (
        <div ref={box} onKeyDown={onKeyDown}>
          <Notice tone="info">
            <p className="break-words">{undo.label}</p>
            <div className="mt-1 flex flex-wrap gap-2">
              <button
                ref={undoButton}
                type="button"
                className="chip"
                aria-label={`Desfazer. ${undo.label}`}
                onClick={restore}
              >
                Desfazer
              </button>
              <button
                type="button"
                className="chip"
                onClick={(event) => dismiss(event.detail > 0)}
              >
                Dispensar
              </button>
            </div>
          </Notice>
        </div>
      )}
    </LiveRegion>
  );
}

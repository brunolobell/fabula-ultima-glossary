import { useEffect, useId, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** The matches that can take the focus. Filtered here: jsdom misreads `:not(:disabled)`. */
function enabled(root: HTMLElement, selector: string): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(selector)).filter(
    (el) => !el.matches(':disabled'),
  );
}

/**
 * A modal for the sheet: a titled panel over a scrim with a "Fechar" button.
 * Focus moves in when it opens, stays in while it is open (Tab wraps), and
 * `returnFocus` gives it back on close. Escape closes it, except the Escape
 * that dismisses an undo offer inside it (`.undo-bar`). Its edits are saved as
 * they are made, so there is nothing to confirm.
 */
export function SheetDialog({
  title,
  onClose,
  returnFocus,
  wide = false,
  children,
}: {
  title: string;
  onClose: () => void;
  returnFocus: () => void;
  /** A wider panel, for a form with its own columns. */
  wide?: boolean;
  children: ReactNode;
}) {
  const panel = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const latest = useRef({ onClose, returnFocus });
  latest.current = { onClose, returnFocus };

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !event.isComposing) {
        if ((event.target as Element | null)?.closest?.('.undo-bar')) return;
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
    // The first field, or the panel itself when it has none.
    const root = panel.current;
    const first = root && enabled(root, 'input, select, textarea, button')[0];
    (first ?? root)?.focus();
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('focusin', onFocusIn);
      // Only after the trap is gone, or it would pull the focus back.
      latest.current.returnFocus();
    };
  }, []);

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
        className={`max-h-full w-full ${wide ? 'max-w-3xl' : 'max-w-lg'} overflow-y-auto overscroll-contain rounded border border-line bg-bg p-4`}
      >
        <div className="flex items-start justify-between gap-3">
          <h2 id={titleId} className="font-heading text-xl uppercase">
            {title}
          </h2>
          <button type="button" className="chip" onClick={onClose}>
            Fechar
          </button>
        </div>
        {children}
      </div>
    </div>,
    document.body,
  );
}

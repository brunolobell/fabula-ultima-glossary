import { useEffect, useState, type RefObject } from 'react';
import type { EntrySummary } from '../../api/types';
import type { Character } from '../../lib/character/model';
import type { Stats } from '../../lib/character/stats';
import { ChevronIcon } from '../Icons';
import { FoundryExport } from './FoundryExport';
import type { ExportActions } from './useExportActions';

const EXPORT_PANEL_ID = 'painel-exportar';

/** The one outlined chip that opens the Exportar panel. */
export function ExportToggle({
  open,
  onToggle,
  buttonRef,
}: {
  open: boolean;
  onToggle: () => void;
  buttonRef: RefObject<HTMLButtonElement>;
}) {
  return (
    <button
      ref={buttonRef}
      type="button"
      className="chip"
      aria-expanded={open}
      aria-controls={EXPORT_PANEL_ID}
      onClick={onToggle}
    >
      Exportar
      <ChevronIcon
        className={open ? 'rotate-180 transition-transform' : 'transition-transform'}
      />
    </button>
  );
}

/**
 * Copiar Markdown, Exportar arquivo and Foundry (a panel below the rows), with
 * the status line. The status is a polite live region that is always in the
 * page, so "Ficha copiada." is heard with the panel closed too; it is only
 * shown while the panel is open and has something to say. Escape closes the panel.
 */
export function ExportPanel({
  open,
  character,
  stats,
  bySlug,
  actions,
  onClose,
}: {
  open: boolean;
  character: Character;
  stats: Stats | null;
  bySlug: ReadonlyMap<string, EntrySummary>;
  actions: ExportActions;
  onClose: () => void;
}) {
  const [foundryOpen, setFoundryOpen] = useState(false);
  // The Foundry panel goes with the Exportar panel.
  useEffect(() => {
    if (!open) setFoundryOpen(false);
  }, [open]);
  return (
    <div
      id={EXPORT_PANEL_ID}
      className={open ? 'export-panel' : undefined}
      onKeyDown={(event) => {
        if (open && event.key === 'Escape') {
          event.stopPropagation();
          onClose();
        }
      }}
    >
      {open && (
        <div className="grid gap-1 sm:grid-cols-3">
          <button
            type="button"
            className="chip"
            disabled={!stats}
            onClick={actions.copy}
          >
            Copiar Markdown
          </button>
          <button type="button" className="chip" onClick={actions.download}>
            Exportar arquivo
          </button>
          <button
            type="button"
            className="chip"
            aria-expanded={foundryOpen}
            disabled={!stats}
            onClick={() => setFoundryOpen((o) => !o)}
          >
            Foundry
          </button>
        </div>
      )}
      {/* No held line: with nothing to say the panel ends at its buttons. */}
      <p
        aria-live="polite"
        className={open && actions.status ? 'mt-1 text-meta' : 'sr-only'}
      >
        {actions.status}
      </p>
      {open && foundryOpen && stats && (
        <FoundryExport character={character} bySlug={bySlug} />
      )}
    </div>
  );
}

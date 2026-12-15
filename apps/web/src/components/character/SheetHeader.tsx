import { useEffect, useRef, useState, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import type { EntrySummary } from '../../api/types';
import {
  displayName,
  type Character,
} from '../../lib/character/model';
import type { Stats } from '../../lib/character/stats';
import { BUILDER_PATH } from '../../lib/characterBuilder';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { AlertIcon, CheckIcon } from '../Icons';
import type { Undo } from '../../hooks/useCharacter';
import { AdjustMenu } from './AdjustMenu';
import { ExportPanel, ExportToggle } from './ExportButtons';
import { useExportActions } from './useExportActions';
import { ModeSwitch } from './ModeSwitch';
import { DiceFitNotice } from './cards/AttributesCard';
import { Notice } from './Notice';
import { LABEL, type Edit } from './shared';
import type { Mode } from './tabs';
import { VitalsStrip } from './VitalsStrip';

/**
 * The compact sheet header: the chrome row (the way back, the autosave slot,
 * Ajustes and the export menu), the title row (the name, and the level in
 * Jogar) with the mode switch flush right from `md`, and the vitals bar (in
 * Montar with the name, pronouns and level fields and the base dice; in Jogar
 * with the dice behind a closed disclosure). It renders from the character
 * alone, so it is there while the entry index loads (`stats` is then null and
 * the vitals are one skeleton line).
 */
export function SheetHeader({
  character,
  update,
  stats,
  bySlug,
  mode,
  onSelectMode,
  viewKey,
  saveFailed,
  deleted,
  vitalsRef,
  undo,
  onUndo,
  onDismissUndo,
  onDialogChange,
}: {
  character: Character;
  update: Edit;
  stats: Stats | null;
  bySlug: ReadonlyMap<string, EntrySummary>;
  mode: Mode;
  onSelectMode: (mode: Mode) => void;
  /** Changes with the mode and the tab: the Exportar panel closes. */
  viewKey: string;
  saveFailed: boolean;
  deleted: boolean;
  vitalsRef: RefObject<HTMLDivElement>;
  /** The undo offer, which a modal of the Ajustes menu shows itself. */
  undo: Undo | null;
  onUndo: () => void;
  onDismissUndo: () => void;
  onDialogChange: (open: boolean) => void;
}) {
  const name = displayName(character);
  useDocumentTitle(name);
  const [exportOpen, setExportOpen] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);
  const actions = useExportActions(character, stats, bySlug);

  // The panel is for one view: a new mode or tab closes it.
  useEffect(() => setExportOpen(false), [viewKey]);

  const closeExport = () => {
    setExportOpen(false);
    toggle.current?.focus();
  };

  return (
    <section
      aria-label="Personagem"
      aria-busy={!stats}
      className="sheet-head"
      onKeyDown={(event) => {
        // Escape from the button too, not only from inside the panel.
        if (
          exportOpen &&
          event.key === 'Escape' &&
          event.target === toggle.current
        )
          closeExport();
      }}
    >
      <p className="sheet-back">
        {/* The short word on a phone keeps the chrome to one row; the name is
            the same at every width. */}
        <Link to={BUILDER_PATH} className="tap" aria-label="← Meus personagens">
          <span aria-hidden="true" className="sm:hidden">
            ← Personagens
          </span>
          <span aria-hidden="true" className="hidden sm:inline">
            ← Meus personagens
          </span>
        </Link>
      </p>

      <div className="sheet-export">
        {/* The width is held, so a change of text shifts nothing. Not a live
            region: it would speak after every edit. A failure is spoken by the
            alert below, which says why. */}
        <span data-autosave-slot className="sheet-autosave">
          {saveFailed || deleted ? (
            <>
              <AlertIcon className="h-4 w-4 shrink-0" />
              <span className="sheet-autosave-word">
                Não salvo
                <span className="sr-only">
                  {deleted
                    ? ': excluído em outra aba'
                    : ': o navegador recusou a gravação'}
                </span>
              </span>
            </>
          ) : (
            <>
              {/* On a phone the tick stands for the word, which stays in the
                  page for a screen reader. */}
              <CheckIcon className="sheet-saved-mark h-4 w-4 shrink-0" />
              <span className="sheet-autosave-word">Salvo</span>
            </>
          )}
        </span>
        <AdjustMenu
          character={character}
          update={update}
          stats={stats}
          undo={undo}
          onUndo={onUndo}
          onDismissUndo={onDismissUndo}
          onDialogChange={onDialogChange}
        />
        <ExportToggle
          open={exportOpen}
          onToggle={() => setExportOpen((o) => !o)}
          buttonRef={toggle}
        />
      </div>

      <div className="sheet-panel">
        <ExportPanel
          open={exportOpen}
          character={character}
          stats={stats}
          bySlug={bySlug}
          actions={actions}
          onClose={closeExport}
        />
      </div>

      <div className="sheet-alerts">
        {saveFailed && (
          <Notice role="alert">
            <p>
              Não foi possível salvar neste navegador. As mudanças ficam só
              nesta aba.
            </p>
            <button
              type="button"
              className="chip mt-2"
              onClick={actions.download}
            >
              Exportar arquivo
            </button>
          </Notice>
        )}
        {deleted && (
          <Notice role="alert">
            <p>
              Este personagem foi excluído em outra aba. As mudanças daqui não
              são mais salvas.
            </p>
            <button
              type="button"
              className="chip mt-2"
              onClick={actions.download}
            >
              Exportar arquivo
            </button>
          </Notice>
        )}
        <DiceFitNotice character={character} />
      </div>

      <div className="sheet-title" data-mode={mode}>
        {/* The name is the page's heading; in Montar the fields that edit it
            are in the vitals bar, in Jogar the level is read here. */}
        <h1 className="h-main" title={name}>
          {name}
        </h1>
        {mode === 'jogar' && (
          <p className="sheet-level">
            <span className={LABEL}>Nv</span> {character.level}
          </p>
        )}
      </div>

      <div className="sheet-mode">
        <ModeSwitch mode={mode} onSelect={onSelectMode} />
      </div>

      <div className="sheet-vitals">
        <VitalsStrip
          character={character}
          update={update}
          stats={stats}
          mode={mode}
          targetRef={vitalsRef}
        />
      </div>
    </section>
  );
}

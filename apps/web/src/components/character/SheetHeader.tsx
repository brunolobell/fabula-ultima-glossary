import { useEffect, useRef, useState, type RefObject } from 'react';
import { Link } from 'react-router-dom';
import type { EntrySummary } from '../../api/types';
import { classLevel } from '../../lib/character/levels';
import {
  displayName,
  type Character,
} from '../../lib/character/model';
import { diceFitLevel, type Stats } from '../../lib/character/stats';
import { BUILDER_PATH } from '../../lib/characterBuilder';
import { useDocumentTitle } from '../../lib/useDocumentTitle';
import { AlertIcon } from '../Icons';
import { ExportPanel, ExportToggle } from './ExportButtons';
import { useExportActions } from './useExportActions';
import { ModeSwitch } from './ModeSwitch';
import { LiveRegion, Notice } from './Notice';
import type { Edit } from './shared';
import { tabSearch, type Mode } from './tabs';
import { VitalsStrip } from './VitalsStrip';

/** "Nível 5 · Elementalista 4 / Guardião 1 · ela/dela", or "sem classe". */
function sheetSummary(ch: Character): string {
  const classes =
    ch.classes.map((c) => `${c.name} ${classLevel(c)}`).join(' / ') ||
    'sem classe';
  return [`Nível ${ch.level}`, classes, ch.pronouns.trim()]
    .filter(Boolean)
    .join(' · ');
}

/**
 * The compact sheet header: the way back, the export menu, the name, the mode
 * switch and the vitals strip. It renders from the character alone, so it is
 * there while the entry index loads (`stats` is then null and the vitals are
 * one skeleton line).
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
  onFixDice,
  vitalsRef,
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
  /** Goes to the base dice in Montar. Omitted where they are already shown. */
  onFixDice?: () => void;
  vitalsRef: RefObject<HTMLDivElement>;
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
        <Link to={BUILDER_PATH} className="tap">
          ← Meus personagens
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
              <span>
                Não salvo
                <span className="sr-only">
                  {deleted
                    ? ': excluído em outra aba'
                    : ': o navegador recusou a gravação'}
                </span>
              </span>
            </>
          ) : (
            'Salvo'
          )}
        </span>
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
        {/* The region stays; the note comes and goes inside it. */}
        <LiveRegion>
          {onFixDice && !diceFitLevel(character) && (
            <Notice>
              <p>
                <Link
                  to={{
                    search: tabSearch('geral', 'montar'),
                    hash: '#atributos',
                  }}
                  replace
                  className="tap"
                  onClick={(event) => {
                    if (event.metaKey || event.ctrlKey || event.shiftKey)
                      return;
                    onFixDice();
                  }}
                >
                  Os dados não combinam com o nível
                </Link>
              </p>
            </Notice>
          )}
        </LiveRegion>
      </div>

      <div className="sheet-title">
        <h1 className="h-main">{name}</h1>
        <p className="text-meta tabular-nums">{sheetSummary(character)}</p>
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

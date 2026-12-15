import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import type { ClassDetails } from '../api/types';
import { BondsTab } from '../components/character/BondsTab';
import { BuilderTabs } from '../components/character/BuilderTabs';
import { GUIDE_SLUG, TabPurpose } from '../components/character/TabPurpose';
import { ClassesTab } from '../components/character/ClassesTab';
import { EquipmentTab } from '../components/character/EquipmentTab';
import { FeaturesTab } from '../components/character/FeaturesTab';
import { MesaTab } from '../components/character/MesaTab';
import { Notice } from '../components/character/Notice';
import { OverviewTab } from '../components/character/OverviewTab';
import { PinnedStrip } from '../components/character/PinnedStrip';
import { PoderesTab } from '../components/character/PoderesTab';
import { SkipToTabs } from '../components/character/SkipToTabs';
import { SheetHeader } from '../components/character/SheetHeader';
import { SpellsTab } from '../components/character/SpellsTab';
import { UndoNotice } from '../components/character/UndoNotice';
import {
  panelId,
  purposeId,
  tabId,
  useBuilderView,
  type TabId,
} from '../components/character/tabs';
import { ErrorState, PageSkeleton } from '../components/States';
import { useCharacter } from '../hooks/useCharacter';
import { useEntryIndex } from '../hooks/useEntryIndex';
import { classLevel } from '../lib/character/levels';
import { newId } from '../lib/character/id';
import {
  displayName,
  newCharacter,
  type Character,
} from '../lib/character/model';
import {
  duplicateCharacter,
  hasStoredRecord,
  listCharacters,
  parseFile,
  removeCharacter,
  restoreCharacter,
  saveCharacter,
  STORAGE_KEY,
  type RemovedCharacter,
} from '../lib/character/storage';
import { deletedLabel } from '../lib/character/undoLabels';
import { computeStats } from '../lib/character/stats';
import { BUILDER_PATH, characterPath } from '../lib/characterBuilder';
import { useDocumentTitle } from '../lib/useDocumentTitle';

const NOT_SAVED =
  'Não foi possível salvar neste navegador. Baixe o arquivo do personagem para não perdê-lo.';

function readText(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}

/** "Nível 5 · Arcanista 3 / Atirador 2": the level, then each Class with its own. */
function summary(ch: Character): string {
  const classes = ch.classes
    .map((c) => `${c.name} ${classLevel(c)}`)
    .join(' / ');
  return classes ? `Nível ${ch.level} · ${classes}` : `Nível ${ch.level}`;
}

/** The saved characters, with the ways to start another: new, or from a file. */
export function CharacterListPage() {
  useDocumentTitle('Criador de Personagem');
  const navigate = useNavigate();
  const [characters, setCharacters] = useState(listCharacters);
  const [error, setError] = useState<string | null>(null);
  // The last character deleted, kept until the next action so it can come back.
  const [deleted, setDeleted] = useState<{
    removed: RemovedCharacter;
    label: string;
  } | null>(null);
  const refresh = () => setCharacters(listCharacters());

  // Another tab created, edited or deleted a character.
  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      if (event.key === STORAGE_KEY || event.key === null) {
        setCharacters(listCharacters());
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const create = () => {
    const ch = newCharacter(newId(), new Date().toISOString());
    if (!saveCharacter(ch)) return setError(NOT_SAVED);
    navigate(characterPath(ch.id));
  };

  const importFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return;
    let text: string;
    try {
      text = await readText(file);
    } catch {
      setError('Não foi possível ler o arquivo.');
      return;
    } finally {
      input.value = '';
    }
    const result = parseFile(text, newId(), new Date().toISOString());
    if (!result.ok) return setError(result.error);
    if (!saveCharacter(result.character)) return setError(NOT_SAVED);
    navigate(characterPath(result.character.id));
  };

  const duplicate = (ch: Character) => {
    const copy = duplicateCharacter(ch.id, newId(), new Date().toISOString());
    if (!copy) return setError(NOT_SAVED);
    setError(null);
    setDeleted(null);
    refresh();
  };

  const remove = (ch: Character) => {
    const removed = removeCharacter(ch.id);
    if (removed) {
      setError(null);
      setDeleted({ removed, label: deletedLabel(displayName(ch)) });
    } else if (hasStoredRecord(ch.id)) {
      setError('Não foi possível excluir neste navegador.');
    }
    refresh();
  };

  const undoDelete = () => {
    if (!deleted) return;
    if (!restoreCharacter(deleted.removed)) {
      setError('Não foi possível restaurar neste navegador. Tente de novo.');
      return;
    }
    setError(null);
    setDeleted(null);
    refresh();
  };

  return (
    <div data-undo-scope>
      <h1 className="h-main" data-home="character">
        Criador de Personagem
      </h1>
      <p className="mt-4">
        Monte a ficha de um personagem de qualquer nível. Os personagens ficam
        guardados neste navegador; para levar um para outro lugar, baixe o
        arquivo dele e importe aqui.
      </p>

      <div className="mt-6 flex flex-wrap gap-3">
        <button type="button" className="chip" onClick={create}>
          Novo personagem
        </button>
        <label className="chip focus-within:outline focus-within:outline-2 focus-within:outline-primary">
          Importar arquivo
          <input
            type="file"
            accept=".json,application/json"
            className="sr-only"
            onChange={importFile}
          />
        </label>
      </div>

      {error && (
        <Notice role="alert" className="mt-4">
          <p>{error}</p>
        </Notice>
      )}

      <UndoNotice
        undo={
          deleted
            ? { label: deleted.label, row: `character:${deleted.removed.id}` }
            : null
        }
        onUndo={undoDelete}
        onDismiss={() => setDeleted(null)}
      />

      {characters.length === 0 ? (
        <p className="mt-8">Nenhum personagem salvo ainda.</p>
      ) : (
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {characters.map((ch) => (
            <li
              key={ch.id}
              data-row={`character:${ch.id}`}
              className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-3"
            >
              <div className="min-w-0">
                <p className="font-bold">{displayName(ch)}</p>
                <p className="text-meta">{summary(ch)}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <Link
                  to={characterPath(ch.id)}
                  className="chip"
                  aria-label={`Abrir ${displayName(ch)}`}
                >
                  Abrir
                </Link>
                <button
                  type="button"
                  className="chip"
                  aria-label={`Duplicar ${displayName(ch)}`}
                  onClick={() => duplicate(ch)}
                >
                  Duplicar
                </button>
                <button
                  type="button"
                  className="chip"
                  aria-label={`Excluir ${displayName(ch)}`}
                  onClick={() => remove(ch)}
                >
                  Excluir
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function NotFound() {
  useDocumentTitle('Personagem não encontrado');
  return (
    <div>
      <h1 className="h-main">Personagem não encontrado</h1>
      <p className="mt-4">Este personagem não está guardado neste navegador.</p>
      <p className="mt-4">
        <Link to={BUILDER_PATH} className="tap underline text-primary">
          ← Meus personagens
        </Link>
      </p>
    </div>
  );
}

/**
 * The editor: the sheet header (name, mode switch, vitals), the tab bar of the
 * open mode, then the open tab. Montar builds the character; Jogar plays it.
 * In Jogar a pinned strip keeps PV, PM and PI at hand once the header scrolls
 * away; in Montar, on a phone, it is a read-only line.
 */
function CharacterEditor({ id }: { id: string }) {
  const { character, update, undo, undoLast, dismissUndo, saveFailed, deleted } =
    useCharacter(id);
  const index = useEntryIndex();
  const { mode, tab, tabs, selectTab, selectMode } =
    useBuilderView(character);
  const vitalsRef = useRef<HTMLDivElement>(null);
  // A modal of the Ajustes menu shows the undo offer itself.
  const [adjusting, setAdjusting] = useState(false);
  const { bySlug } = index;
  const classDetails = useCallback(
    (slug: string) => {
      const entry = bySlug.get(slug);
      return entry?.type === 'class' ? (entry.details as ClassDetails) : undefined;
    },
    [bySlug],
  );
  const ready = !index.isPending && !index.isError;

  // The undo offer is for the tab it was made on.
  useEffect(() => dismissUndo(), [mode, tab, dismissUndo]);

  if (!character) return <NotFound />;
  const stats = ready
    ? computeStats(character, classDetails, (slug) => bySlug.get(slug))
    : null;
  const build = (to: TabId) => selectMode('montar', to);

  return (
    <div>
      <SkipToTabs tab={tab} />
      {stats && (
        <PinnedStrip
          target={vitalsRef}
          character={character}
          stats={stats}
          mode={mode}
          update={update}
        />
      )}
      <SheetHeader
        character={character}
        update={update}
        stats={stats}
        bySlug={bySlug}
        mode={mode}
        onSelectMode={(next) => selectMode(next)}
        viewKey={`${mode}:${tab}`}
        saveFailed={saveFailed}
        deleted={deleted}
        vitalsRef={vitalsRef}
        undo={undo}
        onUndo={undoLast}
        onDismissUndo={dismissUndo}
        onDialogChange={setAdjusting}
      />

      <div className="mt-1">
        <BuilderTabs tabs={tabs} current={tab} onSelect={selectTab} />
        <TabPurpose
          tab={tab}
          mode={mode}
          character={character}
          // The first run of Classes already links the guide under its picker.
          guide={!(tab === 'classes' && character.classes.length === 0)}
          guidePage={bySlug.get(GUIDE_SLUG)?.page}
        />
        <div
          role="tabpanel"
          className="sheet-body"
          id={panelId(tab)}
          aria-labelledby={tabId(tab)}
          aria-describedby={purposeId(tab)}
        >
          {index.isPending ? (
            <PageSkeleton />
          ) : index.isError || !stats ? (
            <ErrorState onRetry={() => index.refetch()} />
          ) : (
            <>
              <UndoNotice
                undo={adjusting ? null : undo}
                onUndo={undoLast}
                onDismiss={dismissUndo}
              />
              {tab === 'geral' && (
                <OverviewTab
                  character={character}
                  update={update}
                  bySlug={bySlug}
                  entries={index.entries}
                  classDetails={classDetails}
                  onPlay={() => selectMode('jogar')}
                />
              )}
              {tab === 'classes' && (
                <ClassesTab
                  character={character}
                  update={update}
                  entries={index.entries}
                  bySlug={bySlug}
                />
              )}
              {tab === 'mesa' && (
                <MesaTab
                  character={character}
                  update={update}
                  stats={stats}
                  onBuild={build}
                />
              )}
              {tab === 'poderes' && (
                <PoderesTab
                  character={character}
                  bySlug={bySlug}
                  onBuild={build}
                />
              )}
              {tab === 'feiticos' && (
                <SpellsTab
                  character={character}
                  update={update}
                  entries={index.entries}
                  bySlug={bySlug}
                />
              )}
              {tab === 'caracteristicas' && (
                <FeaturesTab
                  character={character}
                  update={update}
                  entries={index.entries}
                  bySlug={bySlug}
                />
              )}
              {tab === 'equipamento' && (
                <EquipmentTab
                  character={character}
                  update={update}
                  entries={index.entries}
                  bySlug={bySlug}
                />
              )}
              {tab === 'lacos' && (
                <BondsTab character={character} update={update} />
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Keyed on `:id`, so another character never shows the previous one's state. */
export function CharacterEditPage() {
  const { id = '' } = useParams();
  return <CharacterEditor key={id} id={id} />;
}

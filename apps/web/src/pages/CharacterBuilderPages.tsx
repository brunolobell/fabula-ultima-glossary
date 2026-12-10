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
import { AffinitiesCard } from '../components/character/cards/AffinitiesCard';
import { AttributesCard } from '../components/character/cards/AttributesCard';
import { IdentityCard } from '../components/character/cards/IdentityCard';
import { ClassesTab } from '../components/character/ClassesTab';
import { EquipmentTab } from '../components/character/EquipmentTab';
import { ExportButtons } from '../components/character/ExportButtons';
import { FeaturesTab } from '../components/character/FeaturesTab';
import { OverviewTab } from '../components/character/OverviewTab';
import { PinnedStrip } from '../components/character/PinnedStrip';
import { SpellsTab } from '../components/character/SpellsTab';
import {
  panelId,
  tabId,
  useBuilderTab,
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
  deleteCharacter,
  duplicateCharacter,
  listCharacters,
  parseFile,
  saveCharacter,
  STORAGE_KEY,
} from '../lib/character/storage';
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
    refresh();
  };

  const remove = (ch: Character) => {
    if (
      !window.confirm(
        `Excluir "${displayName(ch)}"? Isso não pode ser desfeito.`,
      )
    )
      return;
    deleteCharacter(ch.id);
    setError(null);
    refresh();
  };

  return (
    <div>
      <h1 className="h-main">Criador de Personagem</h1>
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
        <p role="alert" className="mt-4 text-primary">
          {error}
        </p>
      )}

      {characters.length === 0 ? (
        <p className="mt-8">Nenhum personagem salvo ainda.</p>
      ) : (
        <ul className="mt-8 divide-y divide-line border-y border-line">
          {characters.map((ch) => (
            <li
              key={ch.id}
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

function EditorTitle({ character }: { character: Character }) {
  useDocumentTitle(displayName(character));
  return <h1 className="h-main">{displayName(character)}</h1>;
}

/**
 * The editor: a header with the name and the export buttons, the three cards
 * (one per row), then the tabs. On a phone a pinned strip keeps the numbers of
 * Card 1 in sight once it scrolls away.
 */
function CharacterEditor({ id }: { id: string }) {
  const { character, update, saveFailed, deleted } = useCharacter(id);
  const index = useEntryIndex();
  const [tab, selectTab] = useBuilderTab();
  const firstCard = useRef<HTMLDivElement>(null);
  const { bySlug } = index;
  const classDetails = useCallback(
    (slug: string) => {
      const entry = bySlug.get(slug);
      return entry?.type === 'class' ? (entry.details as ClassDetails) : undefined;
    },
    [bySlug],
  );
  if (!character) return <NotFound />;
  const ready = !index.isPending && !index.isError;
  const stats = ready
    ? computeStats(character, classDetails, (slug) => bySlug.get(slug))
    : null;

  return (
    <div>
      <p>
        <Link to={BUILDER_PATH} className="tap">
          ← Meus personagens
        </Link>
      </p>
      <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <EditorTitle character={character} />
        <ExportButtons character={character} stats={stats} bySlug={bySlug} />
      </div>
      {saveFailed && (
        <p role="alert" className="mt-4 text-primary">
          Não foi possível salvar neste navegador. As mudanças ficam só nesta
          aba: use "Exportar arquivo" para não perdê-las.
        </p>
      )}
      {deleted && (
        <p role="alert" className="mt-4 text-primary">
          Este personagem foi excluído em outra aba. As mudanças daqui não são
          mais salvas: use "Exportar arquivo" para não perdê-las.
        </p>
      )}
      {index.isPending ? (
        <PageSkeleton />
      ) : index.isError || !stats ? (
        <ErrorState onRetry={() => index.refetch()} />
      ) : (
        <>
          <div className="mt-6 grid grid-cols-1 gap-4">
            <div ref={firstCard} className="grid min-w-0">
              <IdentityCard
                character={character}
                update={update}
                stats={stats}
                classDetails={classDetails}
              />
            </div>
            <AttributesCard
              character={character}
              update={update}
              stats={stats}
            />
            <AffinitiesCard character={character} update={update} />
          </div>
          <PinnedStrip target={firstCard} character={character} stats={stats} />

          <div className="mt-8">
            <BuilderTabs current={tab} onSelect={selectTab} />
            <div role="tabpanel" id={panelId(tab)} aria-labelledby={tabId(tab)}>
              {tab === 'geral' && (
                <OverviewTab
                  character={character}
                  update={update}
                  bySlug={bySlug}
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
            </div>
          </div>
        </>
      )}
    </div>
  );
}

/** Keyed on `:id`, so another character never shows the previous one's state. */
export function CharacterEditPage() {
  const { id = '' } = useParams();
  return <CharacterEditor key={id} id={id} />;
}

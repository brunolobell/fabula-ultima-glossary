import { Link } from 'react-router-dom';
import type { EntrySummary } from '../../api/types';
import type { Character } from '../../lib/character/model';
import {
  missingRequired,
  progressItems,
  type ProgressItem,
} from '../../lib/character/progress';
import { CheckIcon } from '../Icons';
import { tabId, tabSearch } from './tabs';

type State = 'done' | 'todo' | 'optional';

const stateOf = (item: ProgressItem): State =>
  item.done ? 'done' : item.required ? 'todo' : 'optional';

const STATE_TEXT: Record<State, string> = {
  done: 'Completo',
  todo: 'Pendente',
  optional: 'Opcional',
};

/**
 * The mark of a row: a check when done, a solid ring when required and open,
 * a dashed ring when optional. The shape carries the state (a screen reader
 * hears it in the row's name), so colour is only a second cue.
 */
function Mark({ state }: { state: State }) {
  return (
    <span className="progress-mark" data-state={state}>
      {state === 'done' && <CheckIcon className="h-5 w-5" />}
    </span>
  );
}

/** "Pendente. Classes: 0 de 2": the state first, then what the row says. */
const rowName = (item: ProgressItem, state: State) =>
  `${STATE_TEXT[state]}. ${item.label}: ${item.detail}`;

function RowText({ item, state }: { item: ProgressItem; state: State }) {
  return (
    <>
      <Mark state={state} />
      <span className="progress-label">{item.label}</span>
      <span className="progress-detail">{item.detail}</span>
    </>
  );
}

/** Focus goes to the first base die of the sheet header (Montar), where the dice are changed. */
function focusDice() {
  document
    .querySelector<HTMLElement>('ul[aria-label="Atributos"] select')
    ?.focus();
}

/**
 * "O que falta": one line per part of the build, each a link to the tab that
 * fixes it. Required parts that are open say "Pendente"; the optional ones
 * (Laços, Equipamento…) are only counted. When no required part is open the
 * "Abra o modo Jogar" chip becomes the primary button.
 */
export function ProgressChecklist({
  character,
  bySlug,
  entries,
  onPlay,
}: {
  character: Character;
  bySlug: ReadonlyMap<string, EntrySummary>;
  entries: EntrySummary[];
  /** Switches to Jogar. */
  onPlay: () => void;
}) {
  const items = progressItems(character, (slug) => bySlug.get(slug), entries);
  const missing = missingRequired(items).length;
  return (
    <>
      <p className="text-meta text-muted">
        {missing === 0
          ? 'Nada obrigatório falta.'
          : missing === 1
            ? 'Falta 1 item obrigatório.'
            : `Faltam ${missing} itens obrigatórios.`}
      </p>
      <ul className="progress-list">
        {items.map((item) => {
          const state = stateOf(item);
          return (
            <li key={item.id} data-state={state}>
              {item.tab === null ? (
                <button
                  type="button"
                  className="progress-row"
                  aria-label={rowName(item, state)}
                  onClick={focusDice}
                >
                  <RowText item={item} state={state} />
                </button>
              ) : (
                <Link
                  to={{ search: tabSearch(item.tab, 'montar') }}
                  replace
                  className="progress-row"
                  aria-label={rowName(item, state)}
                  onClick={(event) => {
                    // Opening in a new tab or window leaves this page as it is.
                    if (event.metaKey || event.ctrlKey || event.shiftKey) {
                      return;
                    }
                    // This link goes away with the panel: hand focus to the tab.
                    document.getElementById(tabId(item.tab!))?.focus();
                  }}
                >
                  <RowText item={item} state={state} />
                </Link>
              )}
            </li>
          );
        })}
      </ul>
      <p className="mt-4">
        <button
          type="button"
          className={missing === 0 ? 'btn-primary' : 'chip'}
          onClick={onPlay}
        >
          Pronto? Abra o modo Jogar
        </button>
      </p>
    </>
  );
}

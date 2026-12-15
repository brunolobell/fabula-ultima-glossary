import {
  useEffect,
  useId,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import type { Undo } from '../../hooks/useCharacter';
import type { Character } from '../../lib/character/model';
import type { Stats } from '../../lib/character/stats';
import { ChevronIcon, SlidersIcon } from '../Icons';
import { EffectsFields } from './EffectsDialog';
import { Hint } from './Hint';
import { InitialValuesFields } from './InitialValuesFields';
import { SheetDialog } from './SheetDialog';
import type { Edit } from './shared';
import { UndoNotice } from './UndoNotice';

type DialogId = 'efeitos' | 'iniciais';

const ITEMS: { id: DialogId; label: string }[] = [
  { id: 'efeitos', label: 'Efeitos dos Poderes' },
  { id: 'iniciais', label: 'Valores iniciais' },
];

/**
 * The "Ajustes" icon beside Exportar: a menu with "Efeitos dos Poderes" and
 * "Valores iniciais", each of which opens a modal. A `Hint` says what is
 * inside. The menu closes on Escape, on Tab and on a press outside it; the
 * focus goes back to the icon when the menu or a modal closes. While a modal
 * is open `onDialogChange(true)` lets the page hide its own undo offer, since
 * the modal carries one of its own.
 */
export function AdjustMenu({
  character,
  update,
  stats,
  undo,
  onUndo,
  onDismissUndo,
  onDialogChange,
}: {
  character: Character;
  update: Edit;
  stats: Stats | null;
  undo: Undo | null;
  onUndo: () => void;
  onDismissUndo: () => void;
  onDialogChange: (open: boolean) => void;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState<DialogId | null>(null);
  const button = useRef<HTMLButtonElement>(null);
  const menu = useRef<HTMLDivElement>(null);
  const menuId = useId();

  useEffect(() => onDialogChange(dialog !== null), [dialog, onDialogChange]);

  // The menu opens on its first item.
  useEffect(() => {
    if (menuOpen) menu.current?.querySelector<HTMLElement>('button')?.focus();
  }, [menuOpen]);

  // A press outside the menu closes it.
  useEffect(() => {
    if (!menuOpen) return;
    const onPress = (event: PointerEvent) => {
      const target = event.target as Node;
      if (menu.current?.contains(target) || button.current?.contains(target))
        return;
      setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onPress);
    return () => document.removeEventListener('pointerdown', onPress);
  }, [menuOpen]);

  const closeMenu = () => {
    setMenuOpen(false);
    button.current?.focus();
  };

  const onMenuKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape') {
      event.stopPropagation();
      closeMenu();
      return;
    }
    if (event.key === 'Tab') {
      setMenuOpen(false);
      return;
    }
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    event.preventDefault();
    const items = Array.from(
      menu.current?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [],
    );
    const at = items.indexOf(document.activeElement as HTMLElement);
    const step = event.key === 'ArrowDown' ? 1 : -1;
    items[(at + step + items.length) % items.length]?.focus();
  };

  const close = () => {
    setDialog(null);
    // An offer made inside the modal does not outlive it.
    onDismissUndo();
  };

  return (
    <div className="relative">
      <Hint
        label="Ajustes"
        phrase="Efeitos dos Poderes e valores iniciais."
        // The open menu says it better; the tip would sit over it.
        suppressed={menuOpen}
      >
        {(describedBy) => (
          <button
            ref={button}
            type="button"
            className="chip px-3 sm:px-4"
            aria-label="Ajustes"
            aria-describedby={describedBy}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-controls={menuOpen ? menuId : undefined}
            onClick={() => setMenuOpen((o) => !o)}
          >
            <SlidersIcon />
            {/* The word shows from sm; on a phone it would wrap "Meus personagens". */}
            <span className="hidden sm:inline">Ajustes</span>
            <ChevronIcon
              className={
                menuOpen
                  ? 'rotate-180 transition-transform'
                  : 'transition-transform'
              }
            />
          </button>
        )}
      </Hint>
      {menuOpen && (
        <div
          ref={menu}
          id={menuId}
          role="menu"
          aria-label="Ajustes"
          className="absolute right-0 z-30 mt-1 grid min-w-[12rem] rounded border border-line bg-bg p-1"
          onKeyDown={onMenuKeyDown}
        >
          {ITEMS.map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              className="chip justify-start border-transparent"
              onClick={() => {
                setMenuOpen(false);
                setDialog(item.id);
              }}
            >
              {item.label}
            </button>
          ))}
        </div>
      )}
      {dialog && (
        <SheetDialog
          title={dialog === 'efeitos' ? 'Efeitos dos Poderes' : 'Valores iniciais'}
          onClose={close}
          returnFocus={() => button.current?.focus()}
        >
          {dialog === 'efeitos' ? (
            <>
              <UndoNotice
                undo={undo}
                onUndo={onUndo}
                onDismiss={onDismissUndo}
              />
              <EffectsFields character={character} update={update} />
            </>
          ) : (
            <InitialValuesFields
              character={character}
              update={update}
              stats={stats}
            />
          )}
        </SheetDialog>
      )}
    </div>
  );
}

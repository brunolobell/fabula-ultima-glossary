import { useEffect, useId, useRef, useState, type FocusEvent } from 'react';
import { flushSync } from 'react-dom';
import { Link, useLocation } from 'react-router-dom';
import { isCharacterPath } from '../lib/characterBuilder';
import { CrystalIcon, MenuIcon, SearchIcon } from './Icons';
import { SearchBox } from './SearchBox';
import { ThemeToggle } from './ThemeToggle';

interface Props {
  menuOpen: boolean;
  onToggleMenu: () => void;
}

export function Header({ menuOpen, onToggleMenu }: Props) {
  const { pathname, search } = useLocation();
  // The Home hero has its own, larger search box.
  const showSearch = pathname !== '/';
  // The editor of a character needs the first screen for the sheet: below `md`
  // its search is an icon that opens the row. Everywhere else the row stays.
  const collapsible = showSearch && isCharacterPath(pathname);
  const [searchOpen, setSearchOpen] = useState(false);
  const rowId = useId();
  const row = useRef<HTMLDivElement>(null);
  const icon = useRef<HTMLButtonElement>(null);

  // A new page, or a new tab of the sheet, starts with the row folded.
  useEffect(() => setSearchOpen(false), [pathname, search]);

  const input = () => row.current?.querySelector<HTMLInputElement>('input');
  /** Shows the row now, so the input can take the focus (a hidden one cannot). */
  const reveal = () => flushSync(() => setSearchOpen(true));
  const toggle = () => {
    if (searchOpen) return setSearchOpen(false);
    reveal();
    input()?.focus();
  };
  const fold = (event: FocusEvent) => {
    const to = event.relatedTarget as Node | null;
    if (to && (row.current?.contains(to) || to === icon.current)) return;
    if (!input()?.value) setSearchOpen(false);
  };

  return (
    <header className="border-b border-line bg-bg">
      <div
        className={`flex flex-wrap items-center gap-y-3 px-4 sm:gap-x-4 sm:px-6 ${
          collapsible ? 'gap-x-2 py-2 md:py-3' : 'gap-x-3 py-3'
        }`}
      >
        <button
          type="button"
          className="icon-btn lg:hidden"
          onClick={onToggleMenu}
          aria-label="Abrir menu"
          aria-controls="menu"
          aria-expanded={menuOpen}
        >
          <MenuIcon />
        </button>

        <Link
          to="/"
          className="flex min-h-[44px] items-center gap-2 text-heading no-underline hover:no-underline"
        >
          <CrystalIcon className="text-primary" />
          {/* On a phone the editor holds the menu, the logo, Buscar and the
              theme in one row at 360 px: the logo is 2 px smaller there. */}
          <span
            className={`font-display uppercase leading-none tracking-wide sm:text-2xl ${
              collapsible ? 'text-lg' : 'text-xl'
            }`}
          >
            Códice do Cristal
          </span>
        </Link>

        {collapsible && (
          <button
            ref={icon}
            type="button"
            className="icon-btn ml-auto md:hidden"
            aria-label="Buscar"
            aria-expanded={searchOpen}
            aria-controls={rowId}
            // The row folds when the input blurs empty: a press here must not
            // fold it just before the click that would open it again.
            onMouseDown={(event) => event.preventDefault()}
            onClick={toggle}
          >
            <SearchIcon />
          </button>
        )}

        {showSearch && (
          <div
            ref={row}
            id={rowId}
            data-folded={collapsible && !searchOpen ? 'true' : undefined}
            className={`order-last w-full md:order-none md:ml-auto ${
              // On the editor the menu button is still there at 768 px, and a
              // 24 rem box would push the theme toggle onto a second row.
              collapsible ? 'md:w-72 lg:w-96' : 'md:w-96'
            }${collapsible && !searchOpen ? ' hidden md:block' : ''}`}
            onBlur={collapsible ? fold : undefined}
            onKeyDown={
              collapsible
                ? (event) => {
                    if (
                      event.key !== 'Escape' ||
                      event.defaultPrevented ||
                      !searchOpen
                    )
                      return;
                    setSearchOpen(false);
                    icon.current?.focus();
                  }
                : undefined
            }
          >
            <SearchBox onReveal={collapsible ? reveal : undefined} />
          </div>
        )}

        <ThemeToggle
          className={
            collapsible
              ? 'md:ml-0'
              : showSearch
                ? 'ml-auto md:ml-0'
                : 'ml-auto'
          }
        />
      </div>
    </header>
  );
}

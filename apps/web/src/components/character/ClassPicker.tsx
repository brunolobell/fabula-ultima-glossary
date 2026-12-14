import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from 'react';
import type { EntrySummary, EntrySource } from '../../api/types';
import { SOURCE_LABEL } from '../../lib/sources';
import { LABEL } from './shared';

export interface ClassGroup {
  source: EntrySource;
  classes: EntrySummary[];
}

/** Lowercase, no accents: "Guardiao" finds "Guardião". */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

/**
 * The Class field of the add form: a text box that filters the Classes by name
 * as you type (accents and case ignored), grouped by book. A Class the
 * character already has is listed but cannot be picked. Arrow keys move,
 * Enter picks, Escape closes.
 */
export function ClassPicker({
  groups,
  taken,
  value,
  onChange,
}: {
  groups: ClassGroup[];
  taken: ReadonlySet<string>;
  /** The slug picked, '' for none. */
  value: string;
  onChange: (slug: string) => void;
}) {
  const names = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of groups) for (const c of g.classes) map.set(c.slug, c.name);
    return map;
  }, [groups]);

  const [text, setText] = useState(names.get(value) ?? '');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const emitted = useRef(value);
  const id = useId();
  const optionId = (slug: string) => `${id}-${slug}`;

  // A change that did not come from here (the form resets after an add).
  useEffect(() => {
    if (value === emitted.current) return;
    emitted.current = value;
    setText(names.get(value) ?? '');
    setActive(-1);
  }, [value, names]);

  const query = value ? '' : fold(text);
  const shown = useMemo(
    () =>
      groups
        .map((g) => ({
          ...g,
          classes: g.classes.filter((c) => fold(c.name).includes(query)),
        }))
        .filter((g) => g.classes.length > 0),
    [groups, query],
  );
  const pickable = shown.flatMap((g) =>
    g.classes.filter((c) => !taken.has(c.slug)),
  );
  const empty = shown.length === 0;

  const emit = (slug: string) => {
    emitted.current = slug;
    onChange(slug);
  };

  const choose = (slug: string) => {
    emit(slug);
    setText(names.get(slug) ?? '');
    setOpen(false);
    setActive(-1);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'Escape') {
      if (open) {
        event.preventDefault();
        setOpen(false);
        setActive(-1);
      }
      return;
    }
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!open) {
        setOpen(true);
        return;
      }
      if (pickable.length === 0) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      // Positions cycle through -1 (nothing highlighted) and every option.
      const cycle = pickable.length + 1;
      setActive((cur) => ((((cur + 1 + step) % cycle) + cycle) % cycle) - 1);
      return;
    }
    if (event.key === 'Enter' && open) {
      event.preventDefault();
      // With one match left, Enter takes it even if no arrow was pressed.
      const target =
        active >= 0 ? pickable[active] : pickable.length === 1 && !value ? pickable[0] : null;
      if (target) choose(target.slug);
    }
  };

  const onBlur = (event: FocusEvent) => {
    if (rootRef.current?.contains(event.relatedTarget)) return;
    setOpen(false);
    setActive(-1);
    // With a Class picked, the box shows its name again.
    if (value) setText(names.get(value) ?? text);
  };

  const activeSlug = active >= 0 ? pickable[active]?.slug : undefined;

  useEffect(() => {
    if (activeSlug)
      document
        .getElementById(optionId(activeSlug))
        ?.scrollIntoView?.({ block: 'nearest' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSlug]);

  return (
    <div ref={rootRef} className="relative flex min-w-0 flex-1 flex-col gap-1" onBlur={onBlur}>
      <label htmlFor={`${id}-campo`} className={LABEL}>
        Classe
      </label>
      <input
        id={`${id}-campo`}
        type="text"
        role="combobox"
        data-undo-focus="class"
        className="field"
        autoComplete="off"
        placeholder="Escolha uma classe"
        aria-expanded={open}
        aria-controls={open ? `${id}-lista` : undefined}
        aria-autocomplete="list"
        aria-activedescendant={activeSlug ? optionId(activeSlug) : undefined}
        value={text}
        onChange={(event) => {
          setText(event.target.value);
          setOpen(true);
          setActive(-1);
          if (value) emit('');
        }}
        onFocus={() => setOpen(true)}
        onClick={() => setOpen(true)}
        onKeyDown={onKeyDown}
      />
      {open && (
        <div className="suggest-panel">
          {empty ? (
            <p role="status" className="suggest-message">
              Nenhuma classe encontrada para “{text.trim()}”.
            </p>
          ) : (
            <div
              id={`${id}-lista`}
              role="listbox"
              aria-label="Classes"
              className="suggest-list"
            >
              {shown.map((g) => (
                <div
                  key={g.source}
                  role="group"
                  aria-labelledby={`${id}-livro-${g.source}`}
                >
                  <p
                    id={`${id}-livro-${g.source}`}
                    className="suggest-heading"
                    role="presentation"
                  >
                    {SOURCE_LABEL[g.source]}
                  </p>
                  {g.classes.map((c) => {
                    const isTaken = taken.has(c.slug);
                    return (
                      <div
                        key={c.slug}
                        id={optionId(c.slug)}
                        role="option"
                        aria-selected={value === c.slug}
                        aria-disabled={isTaken || undefined}
                        data-active={c.slug === activeSlug || undefined}
                        // Keeps the focus in the box while an option is clicked.
                        onMouseDown={(event) => event.preventDefault()}
                        onClick={() => {
                          if (!isTaken) choose(c.slug);
                        }}
                        className="suggest-option"
                        style={isTaken ? { opacity: 0.55, cursor: 'default' } : undefined}
                      >
                        <span className="suggest-name">{c.name}</span>
                        {isTaken && <span className="text-meta"> · já escolhida</span>}
                      </div>
                    );
                  })}
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

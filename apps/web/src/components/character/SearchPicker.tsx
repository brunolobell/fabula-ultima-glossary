import {
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
} from 'react';
import { LABEL } from './shared';

export interface PickerItem {
  slug: string;
  name: string;
  /** One line under the name, to choose by before picking. */
  summary?: string;
  /** Why it cannot be picked ("já escolhida"); listed, but not pickable. */
  blocked?: string;
}

export interface PickerGroup {
  key: string;
  /** The group heading; null for a single list with no heading. */
  label: string | null;
  items: PickerItem[];
}

/** Lowercase, no accents: "Guardiao" finds "Guardião". */
const fold = (text: string) =>
  text
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim();

/**
 * A text box that filters a list by name as you type (accents and case
 * ignored), in groups. An item with a `blocked` reason is listed but cannot be
 * picked. Arrow keys move, Enter picks, Escape closes. It is a combobox with a
 * listbox, so a screen reader hears the options.
 */
export function SearchPicker({
  label,
  ariaLabel,
  placeholder,
  listLabel,
  emptyMessage,
  groups,
  value,
  onChange,
  undoFocus,
  describedBy,
  className = 'flex min-w-0 flex-1 flex-col gap-1',
}: {
  /** The visible label above the box. */
  label: string;
  /** The accessible name when it must be more specific than `label`. */
  ariaLabel?: string;
  placeholder: string;
  /** The name of the listbox ("Classes"). */
  listLabel: string;
  /** What is said when nothing matches the text typed. */
  emptyMessage: (text: string) => string;
  groups: PickerGroup[];
  /** The slug picked, '' for none. */
  value: string;
  onChange: (slug: string) => void;
  /** The `data-undo-focus` kind of the box. */
  undoFocus?: string;
  describedBy?: string;
  className?: string;
}) {
  const names = useMemo(() => {
    const map = new Map<string, string>();
    for (const g of groups) for (const i of g.items) map.set(i.slug, i.name);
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
          items: g.items.filter((i) => fold(i.name).includes(query)),
        }))
        .filter((g) => g.items.length > 0),
    [groups, query],
  );
  const pickable = shown.flatMap((g) => g.items.filter((i) => !i.blocked));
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
        active >= 0
          ? pickable[active]
          : pickable.length === 1 && !value
            ? pickable[0]
            : null;
      if (target) choose(target.slug);
    }
  };

  const onBlur = (event: FocusEvent) => {
    if (rootRef.current?.contains(event.relatedTarget)) return;
    setOpen(false);
    setActive(-1);
    // With an item picked, the box shows its name again.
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

  const renderItem = (item: PickerItem) => (
    <div
      key={item.slug}
      id={optionId(item.slug)}
      role="option"
      // The summary is a description, so the option's name stays the name.
      aria-label={item.blocked ? `${item.name} · ${item.blocked}` : item.name}
      aria-describedby={item.summary ? `${optionId(item.slug)}-resumo` : undefined}
      aria-selected={value === item.slug}
      aria-disabled={item.blocked ? true : undefined}
      data-active={item.slug === activeSlug || undefined}
      // Keeps the focus in the box while an option is clicked.
      onMouseDown={(event) => event.preventDefault()}
      onClick={() => {
        if (!item.blocked) choose(item.slug);
      }}
      className="suggest-option"
      style={item.blocked ? { opacity: 0.55, cursor: 'default' } : undefined}
    >
      <span className="suggest-name">{item.name}</span>
      {item.blocked && <span className="text-meta"> · {item.blocked}</span>}
      {item.summary && (
        <span id={`${optionId(item.slug)}-resumo`} className="suggest-summary">
          {item.summary}
        </span>
      )}
    </div>
  );

  return (
    <div ref={rootRef} className={`relative ${className}`} onBlur={onBlur}>
      <label htmlFor={`${id}-campo`} className={LABEL}>
        {label}
      </label>
      <input
        id={`${id}-campo`}
        type="text"
        role="combobox"
        data-undo-focus={undoFocus}
        className="field"
        autoComplete="off"
        placeholder={placeholder}
        aria-label={ariaLabel}
        aria-describedby={describedBy}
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
              {emptyMessage(text.trim())}
            </p>
          ) : (
            <div
              id={`${id}-lista`}
              role="listbox"
              aria-label={listLabel}
              className="suggest-list"
            >
              {shown.map((g) =>
                g.label === null ? (
                  g.items.map(renderItem)
                ) : (
                  <div
                    key={g.key}
                    role="group"
                    aria-labelledby={`${id}-grupo-${g.key}`}
                  >
                    <p
                      id={`${id}-grupo-${g.key}`}
                      className="suggest-heading"
                      role="presentation"
                    >
                      {g.label}
                    </p>
                    {g.items.map(renderItem)}
                  </div>
                ),
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

import { useEffect } from 'react';
import { tabId, panelId, type TabId } from './tabs';

/**
 * The tab bar: one row of underlined labels that scrolls sideways on a phone
 * (the rule under it and a fade at the right edge say there is more) and never
 * wraps. The selected tab is brought into view when it changes.
 */
export function BuilderTabs({
  tabs,
  current,
  onSelect,
}: {
  tabs: readonly { id: TabId; label: string }[];
  current: TabId;
  onSelect: (tab: TabId) => void;
}) {
  useEffect(() => {
    const el = document.getElementById(tabId(current));
    const list = el?.parentElement;
    if (!el || !list) return;
    // Only the bar moves, never the page.
    const fade = 32;
    if (el.offsetLeft < list.scrollLeft) {
      list.scrollLeft = Math.max(0, el.offsetLeft - 8);
    } else if (
      el.offsetLeft + el.offsetWidth >
      list.scrollLeft + list.clientWidth - fade
    ) {
      list.scrollLeft = el.offsetLeft + el.offsetWidth - list.clientWidth + fade;
    }
  }, [current]);

  return (
    <div className="tabbar">
      <div
        role="tablist"
        aria-label="Partes da ficha"
        className="tabbar-scroll"
      >
        {tabs.map((t) => (
          <button
            key={t.id}
            id={tabId(t.id)}
            type="button"
            role="tab"
            className="tab"
            aria-selected={t.id === current}
            aria-controls={panelId(t.id)}
            tabIndex={t.id === current ? 0 : -1}
            onClick={() => onSelect(t.id)}
            onKeyDown={(event) => {
              const i = tabs.findIndex((x) => x.id === t.id);
              let next: number;
              if (event.key === 'ArrowRight') next = (i + 1) % tabs.length;
              else if (event.key === 'ArrowLeft')
                next = (i - 1 + tabs.length) % tabs.length;
              else if (event.key === 'Home') next = 0;
              else if (event.key === 'End') next = tabs.length - 1;
              else return;
              event.preventDefault();
              onSelect(tabs[next].id);
              document.getElementById(tabId(tabs[next].id))?.focus();
            }}
          >
            {t.label}
          </button>
        ))}
      </div>
    </div>
  );
}

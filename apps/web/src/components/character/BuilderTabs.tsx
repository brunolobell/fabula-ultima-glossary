import { TABS, tabId, panelId, type TabId } from './tabs';

export function BuilderTabs({
  current,
  onSelect,
}: {
  current: TabId;
  onSelect: (tab: TabId) => void;
}) {
  return (
    <div role="tablist" aria-label="Partes da ficha" className="flex flex-wrap gap-2">
      {TABS.map((t) => (
        <button
          key={t.id}
          id={tabId(t.id)}
          type="button"
          role="tab"
          className="chip"
          aria-selected={t.id === current}
          aria-controls={panelId(t.id)}
          tabIndex={t.id === current ? 0 : -1}
          onClick={() => onSelect(t.id)}
          onKeyDown={(event) => {
            const step =
              event.key === 'ArrowRight'
                ? 1
                : event.key === 'ArrowLeft'
                  ? -1
                  : 0;
            if (!step) return;
            const i = TABS.findIndex((x) => x.id === t.id);
            const next = TABS[(i + step + TABS.length) % TABS.length].id;
            onSelect(next);
            document.getElementById(tabId(next))?.focus();
          }}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

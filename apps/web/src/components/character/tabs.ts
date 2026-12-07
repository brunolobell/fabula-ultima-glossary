import { useSearchParams } from 'react-router-dom';

/** Slice 1 has one tab; Feitiços, Características and Equipamento come later. */
export const TABS = [{ id: 'classes', label: 'Classes e Poderes' }] as const;
export type TabId = (typeof TABS)[number]['id'];

const DEFAULT_TAB: TabId = 'classes';

/** The open tab, from `?aba=`; an unknown value opens the first. */
export function useBuilderTab(): [TabId, (tab: TabId) => void] {
  const [params, setParams] = useSearchParams();
  const raw = params.get('aba');
  const tab = TABS.find((t) => t.id === raw)?.id ?? DEFAULT_TAB;
  const select = (next: TabId) =>
    setParams(
      (prev) => {
        const out = new URLSearchParams(prev);
        if (next === DEFAULT_TAB) out.delete('aba');
        else out.set('aba', next);
        return out;
      },
      { replace: true },
    );
  return [tab, select];
}

export const tabId = (tab: TabId) => `aba-${tab}`;
export const panelId = (tab: TabId) => `painel-${tab}`;

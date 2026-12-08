import { useSearchParams } from 'react-router-dom';

export const TABS = [
  { id: 'geral', label: 'Visão geral' },
  { id: 'classes', label: 'Classes e Poderes' },
  { id: 'feiticos', label: 'Feitiços' },
  { id: 'caracteristicas', label: 'Características' },
  { id: 'equipamento', label: 'Equipamento' },
  { id: 'lacos', label: 'Laços' },
] as const;
export type TabId = (typeof TABS)[number]['id'];

const DEFAULT_TAB: TabId = 'geral';

/** The search part of a link that opens `tab` (`?aba=…`, none for the default). */
export const tabSearch = (tab: TabId) =>
  tab === DEFAULT_TAB ? '' : `?aba=${tab}`;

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

import { useCallback, useRef } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { Character } from '../../lib/character/model';

/** Montar builds the character; Jogar plays it at the table. */
export type Mode = 'montar' | 'jogar';
export const MODES: readonly Mode[] = ['montar', 'jogar'];
export const MODE_LABEL: Record<Mode, string> = {
  montar: 'Montar',
  jogar: 'Jogar',
};

export const TABS = [
  { id: 'geral', label: 'Visão geral' },
  { id: 'classes', label: 'Classes e Poderes' },
  { id: 'feiticos', label: 'Feitiços' },
  { id: 'caracteristicas', label: 'Características' },
  { id: 'equipamento', label: 'Equipamento' },
  { id: 'lacos', label: 'Laços' },
  { id: 'mesa', label: 'Mesa' },
  { id: 'poderes', label: 'Poderes' },
] as const;
export type TabId = (typeof TABS)[number]['id'];

/** The tabs of each mode, in the order of the bar. */
export const MODE_TABS: Record<Mode, readonly TabId[]> = {
  montar: [
    'geral',
    'classes',
    'feiticos',
    'caracteristicas',
    'equipamento',
    'lacos',
  ],
  jogar: ['mesa', 'poderes', 'feiticos', 'equipamento', 'lacos'],
};

export const tabsFor = (mode: Mode) =>
  MODE_TABS[mode].map((id) => TABS.find((t) => t.id === id)!);

/** The mode a tab alone implies (an old `?aba=` link), or none. */
const IMPLIED_MODE: Partial<Record<TabId, Mode>> = {
  geral: 'montar',
  classes: 'montar',
  caracteristicas: 'montar',
  mesa: 'jogar',
  poderes: 'jogar',
};

const isMode = (value: string | null): value is Mode =>
  value === 'montar' || value === 'jogar';
const isTab = (value: string | null): value is TabId =>
  TABS.some((t) => t.id === value);

/**
 * The search part of a link that opens `tab` (`?modo=…&aba=…`). `mode` is
 * written when given. `?aba=` is always written, except for Mesa in Jogar (the
 * default there): the default of Montar depends on the character.
 */
export function tabSearch(tab: TabId, mode?: Mode): string {
  const params = new URLSearchParams();
  if (mode) params.set('modo', mode);
  if (!(mode === 'jogar' && tab === 'mesa')) params.set('aba', tab);
  const text = params.toString();
  return text ? `?${text}` : '';
}

/** Where the last mode of each character is kept on this device. */
export const MODE_STORAGE_KEY = 'codice:personagens:modo:v1';

/** The last mode used for `id` on this device; null when unknown or unreadable. */
export function readStoredMode(id: string): Mode | null {
  try {
    const raw = window.localStorage.getItem(MODE_STORAGE_KEY);
    if (!raw) return null;
    const all: unknown = JSON.parse(raw);
    if (typeof all !== 'object' || all === null || Array.isArray(all))
      return null;
    const value = (all as Record<string, unknown>)[id];
    return value === 'montar' || value === 'jogar' ? value : null;
  } catch {
    return null;
  }
}

/** Best effort: a full or blocked storage is ignored. */
export function writeStoredMode(id: string, mode: Mode): void {
  try {
    let all: Record<string, unknown> = {};
    try {
      const parsed: unknown = JSON.parse(
        window.localStorage.getItem(MODE_STORAGE_KEY) ?? '{}',
      );
      if (
        typeof parsed === 'object' &&
        parsed !== null &&
        !Array.isArray(parsed)
      )
        all = parsed as Record<string, unknown>;
    } catch {
      // An unreadable value is replaced: it holds nothing worth keeping.
    }
    all[id] = mode;
    window.localStorage.setItem(MODE_STORAGE_KEY, JSON.stringify(all));
  } catch {
    // No storage: the mode lives in the URL only.
  }
}

/** What the view is when the URL says nothing (steps 3 to 5 of the rules). */
export interface ImplicitView {
  mode: Mode;
  /** The tab Montar opens on without `?aba=`. */
  montarTab: TabId;
}

/** A character with no Class is built; otherwise the last mode used, else Montar. */
export function implicitView(character: Character): ImplicitView {
  const noClass = character.classes.length === 0;
  return {
    mode: noClass ? 'montar' : (readStoredMode(character.id) ?? 'montar'),
    montarTab: noClass ? 'classes' : 'geral',
  };
}

const defaultTab = (mode: Mode, implicit: ImplicitView): TabId =>
  mode === 'jogar' ? 'mesa' : implicit.montarTab;

/**
 * The mode and the tab: a valid `?modo=`, else the mode `?aba=` implies, else
 * the implicit one; then a valid `?aba=` of that mode, else its default.
 */
export function resolveView(
  params: URLSearchParams,
  implicit: ImplicitView,
): { mode: Mode; tab: TabId } {
  const rawMode = params.get('modo');
  const rawTab = params.get('aba');
  const mode: Mode = isMode(rawMode)
    ? rawMode
    : ((isTab(rawTab) ? IMPLIED_MODE[rawTab] : undefined) ?? implicit.mode);
  const tab =
    isTab(rawTab) && MODE_TABS[mode].includes(rawTab)
      ? rawTab
      : defaultTab(mode, implicit);
  return { mode, tab };
}

const FALLBACK: ImplicitView = { mode: 'montar', montarTab: 'geral' };

/**
 * The open mode and tab (`?modo=`, `?aba=`) and the ways to change them. What
 * the URL leaves out is decided once, when the character first shows, so that
 * adding the first Class does not move the Reader to another tab or mode.
 */
export function useBuilderView(character: Character | null) {
  const [params, setParams] = useSearchParams();
  const implicit = useRef<ImplicitView | null>(null);
  if (character && !implicit.current) implicit.current = implicitView(character);
  const base = implicit.current ?? FALLBACK;
  const { mode, tab } = resolveView(params, base);
  const id = character?.id;

  const selectTab = useCallback(
    (next: TabId) =>
      setParams(
        (prev) => {
          const out = new URLSearchParams(prev);
          const current = resolveView(prev, base);
          // A link with only `?aba=` (Mesa, Poderes) got its mode from the tab;
          // a tab both modes have must not send the Reader back to the implicit
          // mode, so the mode is written.
          if (!isMode(prev.get('modo')) && current.mode !== base.mode)
            out.set('modo', current.mode);
          if (next === defaultTab(current.mode, base)) out.delete('aba');
          else out.set('aba', next);
          return out;
        },
        { replace: true },
      ),
    [base, setParams],
  );

  const selectMode = useCallback(
    (next: Mode, tabOverride?: TabId) => {
      if (id) writeStoredMode(id, next);
      setParams(
        (prev) => {
          const out = new URLSearchParams(prev);
          const current = resolveView(prev, base);
          out.set('modo', next);
          const keep = tabOverride ?? current.tab;
          if (MODE_TABS[next].includes(keep) && keep !== defaultTab(next, base))
            out.set('aba', keep);
          else out.delete('aba');
          return out;
        },
        { replace: true },
      );
    },
    [base, id, setParams],
  );

  return { mode, tab, tabs: tabsFor(mode), selectTab, selectMode };
}

export const tabId = (tab: TabId) => `aba-${tab}`;
export const panelId = (tab: TabId) => `painel-${tab}`;

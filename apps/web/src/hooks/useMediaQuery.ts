import { useSyncExternalStore } from 'react';

/**
 * Whether `query` matches now, following changes. False where `matchMedia` is
 * missing (the test DOM, the server), so a component built for a wide screen
 * is what renders there.
 */
export function useMediaQuery(query: string): boolean {
  const subscribe = (notify: () => void) => {
    if (typeof window.matchMedia !== 'function') return () => {};
    const list = window.matchMedia(query);
    list.addEventListener('change', notify);
    return () => list.removeEventListener('change', notify);
  };
  const snapshot = () =>
    typeof window.matchMedia === 'function'
      ? window.matchMedia(query).matches
      : false;
  return useSyncExternalStore(subscribe, snapshot, () => false);
}

/** Below Tailwind's `sm` (640 px): PV, PM and PI as three narrow columns. */
export const useCompactVitals = () => useMediaQuery('(max-width: 639px)');

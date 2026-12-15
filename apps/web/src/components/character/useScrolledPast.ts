import { useEffect, useState, type RefObject } from 'react';

/**
 * True once `target` has scrolled up out of view (not below it: a very short
 * screen before scrolling). Without `IntersectionObserver` it is always false.
 * `active` false stops watching (and reads false).
 */
export function useScrolledPast(
  target: RefObject<HTMLElement>,
  active = true,
): boolean {
  const [past, setPast] = useState(false);
  useEffect(() => {
    const el = target.current;
    if (!active || !el || typeof IntersectionObserver === 'undefined') {
      setPast(false);
      return;
    }
    const observer = new IntersectionObserver(([entry]) =>
      setPast(!entry.isIntersecting && entry.boundingClientRect.top < 0),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [target, active]);
  return past;
}

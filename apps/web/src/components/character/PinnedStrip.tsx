import { useEffect, useState, type RefObject } from 'react';
import type { Character } from '../../lib/character/model';
import { currentValue, type Stats } from '../../lib/character/stats';

/**
 * Below `lg`, once Card 1 (`target`) has scrolled up out of view, a thin strip
 * pinned to the top keeps the level and current PV, PM and PI in sight. It
 * repeats Card 1, so it is hidden from assistive technology. While it shows,
 * `<html data-pinned-strip>` keeps a focused field from scrolling under it
 * (`index.css`). Without `IntersectionObserver` it never shows.
 */
export function PinnedStrip({
  target,
  character,
  stats,
}: {
  target: RefObject<HTMLElement>;
  character: Character;
  stats: Stats;
}) {
  const [scrolledPast, setScrolledPast] = useState(false);

  useEffect(() => {
    const el = target.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(([entry]) =>
      // Out of view above, not below (a very short screen before scrolling).
      setScrolledPast(
        !entry.isIntersecting && entry.boundingClientRect.top < 0,
      ),
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [target]);

  useEffect(() => {
    if (!scrolledPast) return;
    const root = document.documentElement;
    root.setAttribute('data-pinned-strip', '');
    return () => root.removeAttribute('data-pinned-strip');
  }, [scrolledPast]);

  if (!scrolledPast) return null;

  const vital = (label: string, stat: 'pv' | 'pm' | 'pi') =>
    `${label} ${currentValue(character, stat, stats)}/${stats[stat]}`;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-x-0 top-0 z-20 flex min-h-[44px] items-center border-b border-line bg-bg px-4 sm:px-6 lg:hidden"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      {/* One line: cut with an ellipsis on a very narrow screen. */}
      <p className="min-w-0 truncate text-meta font-bold tabular-nums">
        Nv {character.level} · {vital('PV', 'pv')} · {vital('PM', 'pm')} ·{' '}
        {vital('PI', 'pi')}
      </p>
    </div>
  );
}

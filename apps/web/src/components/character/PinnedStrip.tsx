import { useEffect, useRef, useState, type KeyboardEvent, type RefObject } from 'react';
import type { Character } from '../../lib/character/model';
import { currentValue, type Stats } from '../../lib/character/stats';
import type { Edit } from './shared';
import type { Mode } from './tabs';
import { VITALS, withCurrent, type Vital } from './vitals';

const QUICK = [-5, -1, 1, 5] as const;

/**
 * Once the vitals strip (`target`) has scrolled up out of view, a thin strip
 * pinned to the top keeps the level and the current PV, PM and PI in sight.
 *
 * Montar: below `lg` only, read-only and hidden from assistive technology (it
 * repeats the header). Jogar, at every width: three buttons, one per number;
 * a tap opens a row of -5, -1, +1 and +5 under the strip, one at a time. From
 * `lg` it is sticky inside the content column, so it never covers the menu.
 * While it shows, `<html data-pinned-strip>` keeps a focused field from
 * scrolling under it (`index.css`), by the strip's own height in Jogar (the
 * quick row makes it taller). Without `IntersectionObserver` it never shows.
 *
 * Keyboard: the toolbar's buttons take Left, Right, Home and End; Escape or
 * "Fechar" closes the row and the focus goes back to the number that opened
 * it. A polite line says the new number after a tap on -5, -1, +1 or +5, and
 * nothing at all on opening, closing or scrolling.
 */
export function PinnedStrip({
  target,
  character,
  stats,
  mode,
  update,
}: {
  target: RefObject<HTMLElement>;
  character: Character;
  stats: Stats;
  mode: Mode;
  update: Edit;
}) {
  const [scrolledPast, setScrolledPast] = useState(false);
  const [open, setOpen] = useState<Vital | null>(null);
  /** The number to say, once a quick tap has changed it. */
  const [said, setSaid] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const toolbar = useRef<HTMLDivElement>(null);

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
    root.setAttribute('data-pinned-strip', mode);
    return () => root.removeAttribute('data-pinned-strip');
  }, [scrolledPast, mode]);

  // The row belongs to Jogar and to a strip that shows.
  useEffect(() => {
    if (mode !== 'jogar' || !scrolledPast) setOpen(null);
  }, [mode, scrolledPast]);
  useEffect(() => setSaid(null), [open]);

  // A field that takes the focus must stop under the strip, row included.
  useEffect(() => {
    const el = box.current;
    if (mode !== 'jogar' || !scrolledPast || !el) return;
    const root = document.documentElement;
    const measure = () =>
      root.style.setProperty('--pinned-strip-h', `${el.offsetHeight}px`);
    measure();
    const observer =
      typeof ResizeObserver === 'undefined'
        ? null
        : new ResizeObserver(measure);
    observer?.observe(el);
    return () => {
      observer?.disconnect();
      root.style.removeProperty('--pinned-strip-h');
    };
  }, [mode, scrolledPast]);

  if (!scrolledPast) return null;

  const value = (stat: Vital) => currentValue(character, stat, stats);
  const vital = (label: string, stat: Vital) =>
    `${label} ${value(stat)}/${stats[stat]}`;

  if (mode === 'montar') {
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

  const current = VITALS.find((v) => v.stat === open);
  const focusVital = (stat: Vital) =>
    toolbar.current
      ?.querySelector<HTMLElement>(`[data-vital="${stat}"]`)
      ?.focus();
  const close = (stat: Vital) => {
    setOpen(null);
    focusVital(stat);
  };
  const onToolbarKey = (event: KeyboardEvent<HTMLElement>) => {
    const buttons = [
      ...(toolbar.current?.querySelectorAll<HTMLElement>('[data-vital]') ?? []),
    ];
    const at = buttons.indexOf(event.target as HTMLElement);
    if (at < 0) return;
    const to =
      event.key === 'ArrowRight'
        ? (at + 1) % buttons.length
        : event.key === 'ArrowLeft'
          ? (at - 1 + buttons.length) % buttons.length
          : event.key === 'Home'
            ? 0
            : event.key === 'End'
              ? buttons.length - 1
              : -1;
    if (to < 0) return;
    event.preventDefault();
    buttons[to].focus();
  };
  return (
    <div
      data-pinned-play
      className="fixed inset-x-0 top-0 z-20 lg:sticky lg:inset-x-auto lg:h-0"
      style={{ paddingTop: 'env(safe-area-inset-top)' }}
    >
      <div
        ref={box}
        className="border-b border-line bg-bg px-4 py-1 sm:px-6 lg:absolute lg:inset-x-0 lg:top-0 lg:px-0"
        onKeyDown={(event) => {
          if (event.key === 'Escape' && open) {
            event.stopPropagation();
            close(open);
          }
        }}
      >
        <div
          ref={toolbar}
          role="toolbar"
          aria-label="Pontos atuais"
          className="grid grid-cols-3 gap-1"
          onKeyDown={onToolbarKey}
        >
          {VITALS.map(({ stat, label, icon: Icon, tone }) => (
            <button
              key={stat}
              type="button"
              data-tone={tone}
              data-vital={stat}
              className="pinned-vital"
              aria-expanded={open === stat}
              onClick={() => setOpen(open === stat ? null : stat)}
            >
              <Icon aria-hidden="true" size={18} className="shrink-0" />
              <span className="tabular-nums">{vital(label, stat)}</span>
            </button>
          ))}
        </div>
        {current && (
          <div
            role="group"
            aria-label={`Ajustar ${current.label}`}
            className="mt-1 flex items-center gap-1"
          >
            {QUICK.map((delta) => (
              <button
                key={delta}
                type="button"
                className="nudge-btn w-auto min-w-[44px] flex-1 px-2"
                aria-label={`${delta < 0 ? 'Diminuir' : 'Aumentar'} ${current.label} em ${Math.abs(delta)}`}
                onClick={() => {
                  update((c) =>
                    withCurrent(
                      c,
                      current.stat,
                      currentValue(c, current.stat, stats) + delta,
                      stats,
                    ),
                  );
                  setSaid(current.stat);
                }}
              >
                <span aria-hidden="true">
                  {delta < 0 ? '−' : '+'}
                  {Math.abs(delta)}
                </span>
              </button>
            ))}
            <button
              type="button"
              className="chip"
              onClick={() => close(current.stat)}
            >
              Fechar
            </button>
          </div>
        )}
        {/* Always there; it has text only after a quick tap. */}
        <span role="status" className="sr-only">
          {said && current && said === current.stat
            ? vital(current.label, current.stat)
            : ''}
        </span>
      </div>
    </div>
  );
}

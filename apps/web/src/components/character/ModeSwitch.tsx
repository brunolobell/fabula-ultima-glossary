import { useEffect, useRef, useState } from 'react';
import { MODE_LABEL, MODES, type Mode } from './tabs';

/**
 * Montar | Jogar: two joined segments, one filled. A radio group: arrows (and
 * Home and End) move and choose, Tab leaves it, only the chosen segment is in
 * the tab order. The focus stays on the segment after a choice. A hidden polite
 * line says which mode is open whenever it changes, whoever changed it (a
 * segment, a "Ir para Montar" button or a link); it stays silent on load.
 */
export function ModeSwitch({
  mode,
  onSelect,
}: {
  mode: Mode;
  onSelect: (mode: Mode) => void;
}) {
  const group = useRef<HTMLDivElement>(null);
  const [status, setStatus] = useState('');
  const shown = useRef(mode);

  useEffect(() => {
    if (shown.current === mode) return;
    shown.current = mode;
    setStatus(`Modo ${MODE_LABEL[mode]}`);
  }, [mode]);

  const choose = (next: Mode, focus = false) => {
    if (next !== mode) onSelect(next);
    if (focus) {
      group.current
        ?.querySelector<HTMLElement>(`[data-mode="${next}"]`)
        ?.focus();
    }
  };

  return (
    <div className="min-w-0">
      <div
        ref={group}
        role="radiogroup"
        aria-label="Modo da ficha"
        className="segmented"
      >
        {MODES.map((m) => (
          <button
            key={m}
            type="button"
            role="radio"
            data-mode={m}
            aria-checked={m === mode}
            tabIndex={m === mode ? 0 : -1}
            onClick={() => choose(m)}
            onKeyDown={(event) => {
              const i = MODES.indexOf(m);
              const to =
                event.key === 'ArrowRight' || event.key === 'ArrowDown'
                  ? (i + 1) % MODES.length
                  : event.key === 'ArrowLeft' || event.key === 'ArrowUp'
                    ? (i - 1 + MODES.length) % MODES.length
                    : event.key === 'Home'
                      ? 0
                      : event.key === 'End'
                        ? MODES.length - 1
                        : -1;
              if (to < 0) return;
              event.preventDefault();
              choose(MODES[to], true);
            }}
          >
            {MODE_LABEL[m]}
          </button>
        ))}
      </div>
      <p role="status" className="sr-only">
        {status}
      </p>
    </div>
  );
}

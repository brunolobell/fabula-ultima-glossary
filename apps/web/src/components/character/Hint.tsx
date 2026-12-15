import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type ReactNode,
} from 'react';

/** The least room between a tooltip and the sides of the screen. */
const EDGE = 8;

/**
 * False for the focus that comes back to a clicked button when its window is
 * focused again. A browser without the selector counts every focus.
 */
function focusShows(element: Element): boolean {
  try {
    return element.matches(':focus-visible');
  } catch {
    return true;
  }
}

/**
 * A tooltip with the name and one sentence for the control that `children`
 * renders with the given id as its `aria-describedby`. It opens on mouse hover
 * and keyboard focus (not for the focus a tap or click gives) and Escape hides
 * it. It sits flush above its control (below when there is no room above), so
 * the pointer can move onto it, and slides sideways only as far as it must to
 * stay on screen (`.hint-tip` in `index.css`).
 */
export function Hint({
  label,
  phrase,
  className,
  suppressed = false,
  describes = true,
  children,
}: {
  label: string;
  phrase: string;
  /** For the wrapper, which takes the control's place in its row. */
  className?: string;
  /**
   * Keeps the tooltip shut while something else answers for the control (an
   * open menu under it). Hover and focus are still tracked, so the normal
   * behaviour is back as soon as it is false.
   */
  suppressed?: boolean;
  /**
   * False when the same sentence is already visible text next to the control:
   * the tooltip is then only for a mouse, hidden from assistive technology,
   * and the control is not described by it (no second reading).
   */
  describes?: boolean;
  children: (describedBy: string | undefined) => ReactNode;
}) {
  const id = useId();
  const tip = useRef<HTMLDivElement>(null);
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  // Between pointerdown and click, a focus comes from the pointer.
  const pressing = useRef(false);
  // The control holds such a focus. A window switch blurs and refocuses it,
  // and a clicked select would then pass for :focus-visible.
  const pressed = useRef(false);
  const open = (hover || focus) && !suppressed;

  // Centres it over the control before paint. Unmoved it is right-aligned
  // with the control: a box past the right edge, even for one measurement,
  // widens the layout viewport of a phone.
  useLayoutEffect(() => {
    const el = tip.current;
    if (!open || !el?.parentElement) return;
    el.style.setProperty('--hint-shift', '0px');
    el.removeAttribute('data-below');
    const box = el.getBoundingClientRect();
    const control = el.parentElement.getBoundingClientRect();
    const max = document.documentElement.clientWidth - EDGE - box.width;
    const centred = (control.left + control.right - box.width) / 2;
    const left = Math.max(EDGE, Math.min(centred, max));
    el.style.setProperty('--hint-shift', `${left - box.left}px`);
    if (box.top < 0) el.setAttribute('data-below', '');
  }, [open, phrase]);

  useEffect(() => {
    if (!open) return;
    // On the document: a tooltip opened by hover has no focus inside it.
    const close = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return;
      setHover(false);
      setFocus(false);
    };
    document.addEventListener('keydown', close);
    return () => document.removeEventListener('keydown', close);
  }, [open]);

  return (
    <div
      className={className ? `relative ${className}` : 'relative'}
      onPointerEnter={(event) => {
        if (event.pointerType !== 'touch') setHover(true);
      }}
      onPointerLeave={() => setHover(false)}
      onPointerDown={() => {
        pressing.current = true;
      }}
      onPointerCancel={() => {
        pressing.current = false;
      }}
      onClick={() => {
        pressing.current = false;
      }}
      onFocus={(event) => {
        if (pressing.current) pressed.current = true;
        else if (!pressed.current && focusShows(event.target)) setFocus(true);
      }}
      onBlur={(event) => {
        pressing.current = false;
        if (document.activeElement !== event.target) pressed.current = false;
        setFocus(false);
      }}
    >
      <div
        ref={tip}
        id={id}
        role="tooltip"
        className="hint-tip"
        hidden={!open}
        aria-hidden={describes ? undefined : true}
      >
        {/* The control's name already says it. */}
        <strong aria-hidden="true" className="block">
          {label}
        </strong>
        {phrase}
      </div>
      {children(describes ? id : undefined)}
    </div>
  );
}

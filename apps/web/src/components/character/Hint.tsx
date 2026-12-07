import { useEffect, useId, useRef, useState, type ReactNode } from 'react';

/**
 * A tooltip with the name and one sentence for the control that `children`
 * renders with the given id as its `aria-describedby`. It opens on mouse hover
 * and keyboard focus (not for the focus a tap or click gives) and Escape hides
 * it. It sits above the control and spans no more than the nearest positioned
 * ancestor (`.hint-tip` in `index.css`), so it never widens the page: that
 * ancestor must be the row, not this wrapper.
 */
export function Hint({
  label,
  phrase,
  children,
}: {
  label: string;
  phrase: string;
  children: (describedBy: string) => ReactNode;
}) {
  const id = useId();
  const [hover, setHover] = useState(false);
  const [focus, setFocus] = useState(false);
  // Between pointerdown and click, a focus comes from the pointer.
  const pressing = useRef(false);
  const open = hover || focus;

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
      onFocus={() => {
        if (!pressing.current) setFocus(true);
      }}
      onBlur={() => {
        pressing.current = false;
        setFocus(false);
      }}
    >
      {/* Before the control: its static position is the control's top. */}
      <div id={id} role="tooltip" className="hint-tip" hidden={!open}>
        {/* The control's name already says it. */}
        <strong aria-hidden="true" className="block">
          {label}
        </strong>
        {phrase}
      </div>
      {children(id)}
    </div>
  );
}

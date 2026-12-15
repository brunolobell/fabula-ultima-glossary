import { NumberInput } from './NumberInput';

/**
 * A number with a decrease and an increase button (44 px each), for a value
 * that changes a point at a time: PV, PM and PI, Pontos de Fabula, EXP. The
 * buttons stop at `min` and `max` with `aria-disabled`, so a keyboard focus
 * is not lost on the last press.
 */
export function Stepper({
  label,
  inputLabel,
  value,
  min = 0,
  max,
  onChange,
  describedBy,
  suffix,
  inputClassName = 'w-16',
}: {
  /** Names the buttons: "Diminuir <label>", "Aumentar <label>". */
  label: string;
  /** The field's own name; `label` when omitted. */
  inputLabel?: string;
  value: number;
  min?: number;
  max: number;
  onChange: (n: number) => void;
  describedBy?: string;
  /** Text after the field, such as "/ 45". */
  suffix?: React.ReactNode;
  inputClassName?: string;
}) {
  const step = (delta: number) => {
    const next = Math.min(max, Math.max(min, value + delta));
    if (next !== value) onChange(next);
  };
  return (
    <div className="nudge">
      <button
        type="button"
        className="nudge-btn"
        aria-label={`Diminuir ${label}`}
        aria-disabled={value <= min}
        onClick={() => step(-1)}
      >
        <span aria-hidden="true">−</span>
      </button>
      <NumberInput
        aria-label={inputLabel ?? label}
        aria-describedby={describedBy}
        min={min}
        max={max}
        className={`${inputClassName} min-w-0 text-center`}
        value={value}
        onChange={(n) => onChange(Math.trunc(n))}
      />
      {suffix}
      <button
        type="button"
        className="nudge-btn"
        aria-label={`Aumentar ${label}`}
        aria-disabled={value >= max}
        onClick={() => step(1)}
      >
        <span aria-hidden="true">+</span>
      </button>
    </div>
  );
}

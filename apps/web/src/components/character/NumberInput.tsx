import { useState, type InputHTMLAttributes } from 'react';

type Props = Omit<
  InputHTMLAttributes<HTMLInputElement>,
  'type' | 'value' | 'onChange' | 'onBlur'
> & {
  value: number;
  onChange: (value: number) => void;
};

/**
 * A number field that keeps what the Reader types ("", "-") while it is not a
 * number yet: `onChange` is called only with a finite number, so an emptied
 * field keeps the last valid value, and leaving the field shows it again.
 * With `min`, a lower number is refused the same way; with `max`, a higher one
 * is replaced by the maximum.
 */
export function NumberInput({ value, onChange, className, ...rest }: Props) {
  const [draft, setDraft] = useState<string | null>(null);
  return (
    <input
      {...rest}
      type="number"
      inputMode="numeric"
      className={`field tabular-nums ${className ?? ''}`}
      value={draft ?? String(value)}
      onChange={(event) => {
        const text = event.currentTarget.value;
        setDraft(text);
        const n = Number(text);
        if (text.trim() === '' || !Number.isFinite(n)) return;
        const min = rest.min === undefined ? -Infinity : Number(rest.min);
        const max = rest.max === undefined ? Infinity : Number(rest.max);
        if (n < min) return;
        if (n > max) {
          setDraft(String(max));
          onChange(max);
        } else onChange(n);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

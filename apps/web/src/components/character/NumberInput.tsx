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
        if (text.trim() !== '' && Number.isFinite(n)) onChange(n);
      }}
      onBlur={() => setDraft(null)}
    />
  );
}

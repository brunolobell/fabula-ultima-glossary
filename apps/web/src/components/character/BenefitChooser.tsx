import { useId } from 'react';
import type { ClassPick } from '../../lib/character/model';
import { LiveRegion, Notice } from './Notice';

const OPTIONS = [
  { benefit: 'hp', label: '+5 PV' },
  { benefit: 'mp', label: '+5 PM' },
] as const;

/** The "+5 PV or +5 PM" choice of a Class with `hpOrMp`. */
export function BenefitChooser({
  legend,
  value,
  onChange,
  warnPending = false,
  className,
}: {
  legend: string;
  value: ClassPick['benefit'];
  onChange: (benefit: 'hp' | 'mp') => void;
  /** Say that the choice is still open, for a Class the character has. */
  warnPending?: boolean;
  className?: string;
}) {
  // Card 1 and the Class show the same pick at once; a shared radio name would
  // make the browser treat them as one group.
  const name = useId();
  return (
    <fieldset className={className}>
      <legend className="font-bold">{legend}</legend>
      <div className="flex gap-4">
        {OPTIONS.map(({ benefit, label }) => (
          <label
            key={benefit}
            className="inline-flex min-h-[44px] items-center gap-1"
          >
            <input
              type="radio"
              name={name}
              checked={value === benefit}
              onChange={() => onChange(benefit)}
            />
            {label}
          </label>
        ))}
      </div>
      {warnPending && (
        <LiveRegion>
          {value === null && (
            <Notice className="mt-2">
              <p>Escolha pendente.</p>
            </Notice>
          )}
        </LiveRegion>
      )}
    </fieldset>
  );
}

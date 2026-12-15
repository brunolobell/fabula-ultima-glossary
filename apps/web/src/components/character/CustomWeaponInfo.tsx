import { decorateChecks } from '../../lib/check';
import { customSummary } from '../../lib/character/customWeapon';
import type { OwnedItem } from '../../lib/character/model';

/**
 * A forged weapon in a list: its name, the "Personalizada" tag and a line of
 * numbers per Form. It has no Entry to link to.
 */
export function CustomWeaponInfo({ item }: { item: OwnedItem }) {
  if (!item.custom) return null;
  return (
    <>
      <p>
        <span className="font-bold">{item.name}</span>{' '}
        <span className="text-meta text-muted">· Personalizada</span>
      </p>
      {customSummary(item.custom).map((line) => (
        <p key={line} className="text-meta">
          {decorateChecks(line)}
        </p>
      ))}
    </>
  );
}

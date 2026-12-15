import { Link } from 'react-router-dom';
import type { EntrySummary } from '../../api/types';
import type { HeldPower } from '../../lib/character/powers';
import { entryPath } from '../../lib/entryTypes';
import { EntryFullText } from './EntryFullText';

/**
 * One held Skill or Heroic Skill, read at the table: the name (a link to its
 * Entry) with the NP beside it, the summary as the book writes it, and the full
 * text behind a native disclosure. The text is fetched only once the disclosure
 * is opened, and a failed request keeps the summary and offers to try again.
 * Nothing is computed from the NP: the text uses it as a variable.
 */
export function PoderRow({
  power,
  bySlug,
}: {
  power: HeldPower;
  bySlug: ReadonlyMap<string, EntrySummary>;
}) {
  const { entry } = power;

  if (!entry) {
    return (
      <li className="py-3">
        <p className="font-bold text-muted">{power.name}</p>
        <p className="text-meta">Entrada não encontrada</p>
      </li>
    );
  }

  return (
    <li data-power={entry.slug} className="py-3">
      <div className="flex items-baseline justify-between gap-3">
        <Link to={entryPath(entry)} className="tap font-bold">
          {entry.name}
        </Link>
        {power.multiLevel && power.level !== null && (
          <span
            role="img"
            aria-label={`NP ${power.level} de ${power.max}`}
            className="flex-none text-meta tabular-nums"
          >
            NP {power.level} / {power.max}
          </span>
        )}
        {power.count > 1 && (
          <span
            role="img"
            aria-label={`Tomado ${power.count} vezes`}
            className="flex-none text-meta tabular-nums"
          >
            ×{power.count}
          </span>
        )}
      </div>
      <p>{entry.summary}</p>
      <EntryFullText slug={entry.slug} bySlug={bySlug} />
    </li>
  );
}

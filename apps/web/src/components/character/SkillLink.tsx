import { Link } from 'react-router-dom';
import type { EntrySummary } from '../../api/types';
import { entryPath } from '../../lib/entryTypes';
import { Hint } from './Hint';

/**
 * A Skill's or Heroic Skill's name, linked to its Entry, with its summary as a
 * tooltip on mouse hover and keyboard focus. A tap still follows the link.
 */
export function SkillLink({
  entry,
  className = 'inline-block',
}: {
  entry: EntrySummary;
  /** For the wrapper, which takes the link's place in its row. */
  className?: string;
}) {
  return (
    <Hint label={entry.name} phrase={entry.summary} className={className}>
      {(describedBy) => (
        <Link
          to={entryPath(entry)}
          className="tap"
          aria-describedby={describedBy}
        >
          {entry.name}
        </Link>
      )}
    </Hint>
  );
}

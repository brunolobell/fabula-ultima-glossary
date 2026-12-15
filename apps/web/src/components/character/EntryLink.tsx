import { Link } from 'react-router-dom';
import type { EntrySummary } from '../../api/types';
import { entryPath } from '../../lib/entryTypes';
import { Hint } from './Hint';

/**
 * An Entry's name (a Skill, Heroic Skill, Spell or item), linked to its page,
 * with its summary as a tooltip on mouse hover and keyboard focus. A tap still
 * follows the link. An Entry with no summary is a plain link.
 */
export function EntryLink({
  entry,
  className = 'inline-block',
  summaryShown = false,
}: {
  entry: EntrySummary;
  /**
   * The row already shows the summary as text (`EntrySummaryText`): the
   * tooltip stays for a mouse, which sees the whole summary there, but it no
   * longer describes the link, so a screen reader does not read it twice.
   */
  summaryShown?: boolean;
  /** For the wrapper, which takes the link's place in its row. */
  className?: string;
}) {
  const link = (describedBy?: string) => (
    <Link to={entryPath(entry)} className="tap" aria-describedby={describedBy}>
      {entry.name}
    </Link>
  );
  if (!entry.summary.trim()) {
    return <span className={className}>{link()}</span>;
  }
  return (
    <Hint
      label={entry.name}
      phrase={entry.summary}
      className={className}
      describes={!summaryShown}
    >
      {link}
    </Hint>
  );
}

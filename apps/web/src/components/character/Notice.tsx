import type { ReactNode } from 'react';
import { AlertIcon } from '../Icons';

/**
 * A short message in the key-highlight band (DESIGN.md 6.1, 10): a warning
 * triangle and a first line in `--accent-ink` for `warning`, plain text for
 * `info`. No border and no side stripe. `role="alert"` for something the
 * Reader must hear now, `role="status"` for a change of state; none for a
 * message that is simply there.
 */
export function Notice({
  tone = 'warning',
  role,
  className,
  children,
}: {
  tone?: 'warning' | 'info';
  role?: 'alert' | 'status';
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      role={role}
      data-tone={tone}
      className={`notice${className ? ` ${className}` : ''}`}
    >
      {tone === 'warning' && (
        <AlertIcon className="notice-icon h-4 w-4 shrink-0" />
      )}
      <div className="notice-body">{children}</div>
    </div>
  );
}

/**
 * A polite live region that is always in the page. A message that is put
 * inside it after the page has drawn is announced; one that is already there
 * when the region first appears (a stored state, on load) is not. Render the
 * region whether or not it has a message, and keep it out of `hidden` or
 * `display: none`: a region that comes into being with its text is skipped.
 * The region takes no space while it is empty.
 */
export function LiveRegion({
  className,
  children,
}: {
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div role="status" className={className}>
      {children}
    </div>
  );
}

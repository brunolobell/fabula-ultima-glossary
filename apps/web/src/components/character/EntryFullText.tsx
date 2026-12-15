import { useState } from 'react';
import type { EntrySummary } from '../../api/types';
import { useEntry } from '../../hooks/useEntry';
import { EntryBody } from '../EntryBody';

/**
 * A native "Texto completo" disclosure for one Entry. The text is fetched only
 * once it is opened, and a failed request keeps what is above it (the summary)
 * and offers to try again. Shared by the Poderes rows (Jogar) and the rows of
 * Classes e Poderes, Feitiços and Poderes Heroicos (Montar).
 */
export function EntryFullText({
  slug,
  bySlug,
}: {
  slug: string;
  bySlug: ReadonlyMap<string, EntrySummary>;
}) {
  const [open, setOpen] = useState(false);
  const text = useEntry(open ? slug : undefined);

  return (
    <details
      className="disclosure poder-text !mb-0 !mt-0"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary>Texto completo</summary>
      {open &&
        (text.isError ? (
          <div role="alert" className="pb-2">
            <p>Não foi possível carregar o texto.</p>
            <button
              type="button"
              className="chip mt-2"
              onClick={() => void text.refetch()}
            >
              Tentar de novo
            </button>
          </div>
        ) : text.data ? (
          <div className="pb-2">
            <EntryBody body={text.data.body} index={bySlug} headingShift={3} />
          </div>
        ) : (
          <div role="status" aria-label="Carregando o texto" className="pb-3">
            <span className="skeleton w-full" />
            <span className="skeleton mt-2 w-3/4" />
          </div>
        ))}
    </details>
  );
}

/**
 * What an Entry does, visible without a hover: its summary in muted type,
 * cut at two lines (the whole summary is the name's tooltip for a mouse and
 * the Entry's page for a tap), and the "Texto completo" disclosure under it.
 * Meant to sit under a row's name and buttons, never beside them.
 */
export function EntrySummaryText({
  entry,
  bySlug,
}: {
  entry: EntrySummary;
  bySlug: ReadonlyMap<string, EntrySummary>;
}) {
  return (
    <div data-summary={entry.slug}>
      {entry.summary.trim() && (
        <p className="line-clamp-2 text-meta text-muted">{entry.summary}</p>
      )}
      <EntryFullText slug={entry.slug} bySlug={bySlug} />
    </div>
  );
}

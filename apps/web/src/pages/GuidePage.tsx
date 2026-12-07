import { Link, Navigate, useParams } from 'react-router-dom';
import { ApiError } from '../api/client';
import type { GuideDetails } from '../api/types';
import { EntryBody } from '../components/EntryBody';
import { PageRef } from '../components/PageRef';
import { ResultRow } from '../components/ResultRow';
import { SiglasLegend } from '../components/SiglasLegend';
import { ErrorState, NotFoundState, PageSkeleton } from '../components/States';
import { TypeBadge } from '../components/TypeBadge';
import { useEntry } from '../hooks/useEntry';
import { useEntryIndex } from '../hooks/useEntryIndex';
import { BUILDER_PATH, BUILDER_STEPS } from '../lib/characterBuilder';
import { decorateChecks } from '../lib/check';
import { entryPath, typePath } from '../lib/entryTypes';
import { useDocumentTitle } from '../lib/useDocumentTitle';

export function GuidePage() {
  const { slug } = useParams();
  const { data: entry, isLoading, error, refetch } = useEntry(slug);
  const { bySlug } = useEntryIndex();
  useDocumentTitle(entry?.name);

  if (isLoading) return <PageSkeleton />;
  if (error instanceof ApiError && error.status === 404) {
    return <NotFoundState what="guia" />;
  }
  if (error || !entry) return <ErrorState onRetry={() => refetch()} />;
  if (entry.type !== 'guide') return <Navigate to={entryPath(entry)} replace />;

  const { steps } = entry.details as GuideDetails;
  const hasBuilder = entry.slug === 'criar-um-personagem';
  // The first step that lists each entry.
  const firstStep = new Map<string, number>();
  steps.forEach((step, i) =>
    step.entries.forEach((slug) => {
      if (!firstStep.has(slug)) firstStep.set(slug, i);
    }),
  );

  return (
    <article>
      <nav aria-label="Você está em" className="text-meta text-muted">
        <ol className="flex flex-wrap items-center gap-x-2">
          <li>
            <Link to={typePath('guide')} className="tap">
              Guias
            </Link>
          </li>
          <li aria-hidden>›</li>
          <li aria-current="page">{entry.name}</li>
        </ol>
      </nav>

      <h1 className="h-main mt-3">{entry.name}</h1>
      <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-meta">
        <TypeBadge type="guide" />
        <PageRef page={entry.page} source={entry.source} />
      </p>

      <div className="highlight-key">
        <p>{decorateChecks(entry.summary)}</p>
      </div>
      <SiglasLegend
        texts={[entry.summary, entry.body, ...steps.map((s) => s.intro)]}
      />
      <EntryBody body={entry.body} index={bySlug} />
      {hasBuilder && (
        <p className="highlight-key mt-4">
          Prefere montar a ficha direto? Use o{' '}
          {/* Keeps the full stop beside the link, which is a 44 px block on touch. */}
          <span className="whitespace-nowrap">
            <Link to={BUILDER_PATH} className="tap">
              Criador de Personagem
            </Link>
            .
          </span>
        </p>
      )}

      <ol className="stepper">
        {steps.map((step, i) => {
          const linked = step.entries
            .map((s) => bySlug.get(s))
            .filter((e) => e !== undefined);
          // An entry a step shares with an earlier one is shown in full once;
          // here it is only a link back, so a long guide stays short.
          const fresh = linked.filter((e) => firstStep.get(e.slug) === i);
          const again = linked.filter((e) => firstStep.get(e.slug) !== i);
          return (
            <li key={step.title} id={`passo-${i + 1}`} className="step">
              <span className="step-marker" aria-hidden>
                {i + 1}
              </span>
              <h2 className="h-tertiary" style={{ marginTop: 0 }}>
                {step.title}
              </h2>
              <p>{decorateChecks(step.intro)}</p>
              {hasBuilder && BUILDER_STEPS.includes(step.title) && (
                <p className="mt-2 text-meta">
                  <Link to={BUILDER_PATH} className="tap">
                    Fazer este passo no Criador de Personagem
                  </Link>
                </p>
              )}
              {fresh.length > 0 && (
                <ul>
                  {fresh.map((e) => (
                    <ResultRow key={e.slug} entry={e} />
                  ))}
                </ul>
              )}
              {again.length > 0 && (
                <p className="mt-2 text-meta">
                  <strong>Ver de novo:</strong>{' '}
                  {again.map((e, n) => (
                    <span key={e.slug}>
                      {n > 0 && ', '}
                      <Link to={entryPath(e)}>{e.name}</Link> (
                      <a href={`#passo-${(firstStep.get(e.slug) ?? 0) + 1}`}>
                        passo {(firstStep.get(e.slug) ?? 0) + 1}
                      </a>
                      )
                    </span>
                  ))}
                </p>
              )}
            </li>
          );
        })}
      </ol>
    </article>
  );
}

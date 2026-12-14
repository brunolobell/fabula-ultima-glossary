import { useQueries } from '@tanstack/react-query';
import { useState } from 'react';
import { fetchEntry } from '../../api/client';
import type { EntrySummary } from '../../api/types';
import {
  characterToFoundry,
  foundryTextSlugs,
} from '../../lib/character/foundry';
import type { Character } from '../../lib/character/model';
import { headingSlug } from '../../lib/headings';
import { plainText } from '../../lib/plainText';
import { Notice } from './Notice';

/** `<name>-foundry.json`, so it is never taken for the builder's own `<name>.json`. */
function fileName(name: string): string {
  return `${name.trim() ? headingSlug(name) : 'personagem'}-foundry.json`;
}

const texts = (n: number) => (n === 1 ? '1 texto' : `${n} textos`);

/**
 * The export to Foundry: loads the full text of every Entry the file carries when
 * it opens (Safari refuses the clipboard after an `await`, so the click copies at
 * once), shows what will differ and what to do after the import, and offers the
 * JSON as a copy or a download. A text that fails to load only means the summary
 * goes in its place.
 */
export function FoundryExport({
  character,
  bySlug,
}: {
  character: Character;
  bySlug: ReadonlyMap<string, EntrySummary>;
}) {
  const [status, setStatus] = useState('');
  const lookup = (slug: string) => bySlug.get(slug);
  const slugs = foundryTextSlugs(character, lookup);
  const queries = useQueries({
    queries: slugs.map((slug) => ({
      queryKey: ['entry', slug],
      queryFn: () => fetchEntry(slug),
      retry: false,
    })),
  });
  const loading = queries.some((q) => q.isPending);
  const failed = queries.filter((q) => q.isError).length;

  const bodies = new Map(
    queries.flatMap((q) =>
      q.data
        ? [[q.data.slug, plainText(q.data.body, (s) => bySlug.get(s)?.name)]]
        : [],
    ),
  );
  const { pc, warnings, afterImport } = characterToFoundry(
    character,
    lookup,
    (slug) => bodies.get(slug),
  );
  const json = JSON.stringify(pc, null, 2);

  const copy = () => {
    const fail = () =>
      setStatus('Não foi possível copiar. Baixe o JSON, abra o arquivo e copie o texto.');
    try {
      navigator.clipboard
        .writeText(json)
        .then(() => setStatus('JSON para o Foundry copiado.'), fail);
    } catch {
      fail();
    }
  };

  const download = () => {
    const url = URL.createObjectURL(
      new Blob([json], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName(character.name);
    link.click();
    URL.revokeObjectURL(url);
    setStatus('JSON para o Foundry baixado.');
  };

  return (
    <section
      aria-labelledby="foundry-titulo"
      className="mt-2 w-full max-w-[34rem] rounded border border-line p-3"
    >
      <h2 id="foundry-titulo" className="h-minor mt-0">
        Exportar para o Foundry
      </h2>
      <p className="mt-2">
        No Foundry, como Mestre: ative o módulo "Fabula Ultima PDF Parser"
        (fu-parser). Na aba Configurações, em "FU Importer", clique "Import
        Fultimator", cole o JSON (o arquivo baixado também: abra e copie o
        texto), desmarque "Prefer Compendium?" e clique "Import Data".
      </p>
      <div className="mt-3 flex flex-wrap items-center gap-2">
        <button
          type="button"
          className="chip"
          disabled={loading}
          onClick={copy}
        >
          Copiar JSON do Foundry
        </button>
        <button
          type="button"
          className="chip"
          disabled={loading}
          onClick={download}
        >
          Baixar JSON do Foundry
        </button>
        {loading && (
          <span className="text-meta text-muted">Carregando os textos…</span>
        )}
      </div>
      <p className="text-meta" role="status" aria-live="polite">
        {status}
      </p>
      {failed > 0 && (
        <Notice className="mt-3">
          <p>Não foi possível carregar {texts(failed)}; vai o resumo.</p>
        </Notice>
      )}
      {warnings.length > 0 && (
        <>
          <h3 className="h-minor">Atenção</h3>
          <ul className="bullets mt-2">
            {warnings.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      )}
      {afterImport.length > 0 && (
        <>
          <h3 className="h-minor">Depois de importar</h3>
          <ul className="bullets mt-2">
            {afterImport.map((line) => (
              <li key={line}>{line}</li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

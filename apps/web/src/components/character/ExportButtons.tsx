import { useState } from 'react';
import type { EntrySummary } from '../../api/types';
import { characterMarkdown } from '../../lib/character/markdown';
import type { Character } from '../../lib/character/model';
import { spellGroups, supremeSpells } from '../../lib/character/spells';
import { currentDice, type Stats } from '../../lib/character/stats';
import { exportFile } from '../../lib/character/storage';
import { headingSlug } from '../../lib/headings';
import { FoundryExport } from './FoundryExport';

function fileName(name: string): string {
  return `${name.trim() ? headingSlug(name) : 'personagem'}.json`;
}

/**
 * Copiar Markdown, Exportar arquivo and Foundry (a panel below the row), with a
 * polite status line. `stats` is null while the entries load: the numbers would
 * miss the Classes and the Spells their groups, so the copy and the Foundry
 * panel wait (the file holds neither).
 */
export function ExportButtons({
  character,
  stats,
  bySlug,
}: {
  character: Character;
  stats: Stats | null;
  bySlug: ReadonlyMap<string, EntrySummary>;
}) {
  const [status, setStatus] = useState('');
  const [foundryOpen, setFoundryOpen] = useState(false);

  const copy = async () => {
    if (!stats) return;
    const lookup = (slug: string) => bySlug.get(slug);
    const md = characterMarkdown(character, stats, currentDice(character), {
      groups: spellGroups(character, lookup),
      supreme: supremeSpells(character, lookup),
    });
    try {
      await navigator.clipboard.writeText(md);
      setStatus('Ficha copiada.');
    } catch {
      setStatus('Não foi possível copiar. Use "Exportar arquivo".');
    }
  };

  const download = () => {
    const url = URL.createObjectURL(
      new Blob([exportFile(character)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName(character.name);
    link.click();
    URL.revokeObjectURL(url);
    setStatus('Arquivo baixado.');
  };

  return (
    <div className="flex flex-col items-start gap-1">
      <div className="flex flex-wrap gap-2">
        <button type="button" className="chip" disabled={!stats} onClick={copy}>
          Copiar Markdown
        </button>
        <button type="button" className="chip" onClick={download}>
          Exportar arquivo
        </button>
        <button
          type="button"
          className="chip"
          aria-expanded={foundryOpen}
          disabled={!stats}
          onClick={() => setFoundryOpen((open) => !open)}
        >
          Foundry
        </button>
      </div>
      <p className="text-meta" aria-live="polite">
        {status}
      </p>
      {foundryOpen && stats && (
        <FoundryExport character={character} bySlug={bySlug} />
      )}
    </div>
  );
}

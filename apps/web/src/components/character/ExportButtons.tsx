import { useState } from 'react';
import { characterMarkdown } from '../../lib/character/markdown';
import type { Character } from '../../lib/character/model';
import { currentDice, type Stats } from '../../lib/character/stats';
import { exportFile } from '../../lib/character/storage';
import { headingSlug } from '../../lib/headings';

function fileName(name: string): string {
  return `${name.trim() ? headingSlug(name) : 'personagem'}.json`;
}

/**
 * Copiar Markdown and Exportar arquivo, with a polite status line. `stats` is
 * null while the entries load: the numbers would miss the Classes, so only
 * the copy waits (the file holds no numbers).
 */
export function ExportButtons({
  character,
  stats,
}: {
  character: Character;
  stats: Stats | null;
}) {
  const [status, setStatus] = useState('');

  const copy = async () => {
    if (!stats) return;
    const md = characterMarkdown(character, stats, currentDice(character));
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
      </div>
      <p className="text-meta" aria-live="polite">
        {status}
      </p>
    </div>
  );
}

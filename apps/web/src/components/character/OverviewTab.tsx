import { Link } from 'react-router-dom';
import { classLevel } from '../../lib/character/levels';
import { MAX_BONDS, type Character } from '../../lib/character/model';
import { TextField } from '../assembler/Fields';
import { AdjustmentsFields } from './AdjustmentsFields';
import type { Edit } from './shared';
import { tabSearch, type TabId } from './tabs';

/** The "Visão geral" tab: the Traits, the manual adjustments, and a line per other tab. */
export function OverviewTab({
  character,
  update,
}: {
  character: Character;
  update: Edit;
}) {
  const text = (field: 'identity' | 'theme' | 'origin') => (value: string) =>
    update((c) => ({ ...c, [field]: value }));
  const classes =
    character.classes.map((c) => `${c.name} ${classLevel(c)}`).join(' · ') ||
    'nenhuma';
  const summary: [string, TabId][] = [
    [`Classes: ${classes}`, 'classes'],
    [`Poderes Heroicos: ${character.heroicSkills.length}`, 'classes'],
    [`Laços: ${character.bonds.length} de ${MAX_BONDS}`, 'lacos'],
  ];

  return (
    <>
      <h2 className="h-minor">Traços</h2>
      <div className="grid gap-3 sm:grid-cols-3">
        <TextField
          label="Identidade"
          value={character.identity}
          onChange={text('identity')}
        />
        <TextField
          label="Tema"
          value={character.theme}
          onChange={text('theme')}
        />
        <TextField
          label="Origem"
          value={character.origin}
          onChange={text('origin')}
        />
      </div>

      <AdjustmentsFields character={character} update={update} />

      <h2 className="h-minor">Resumo</h2>
      <ul className="grid gap-1">
        {summary.map(([label, tab]) => (
          <li key={label}>
            <Link
              to={{ search: tabSearch(tab) }}
              replace
              className="tap text-primary underline"
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

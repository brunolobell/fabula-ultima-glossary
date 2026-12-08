import { Link } from 'react-router-dom';
import type { EntrySummary } from '../../api/types';
import { classLevel } from '../../lib/character/levels';
import { MAX_BONDS, type Character } from '../../lib/character/model';
import { spellGroups, supremeSpells } from '../../lib/character/spells';
import { TextField } from '../assembler/Fields';
import { AdjustmentsFields } from './AdjustmentsFields';
import { ClassCountWarning } from './ClassCountWarning';
import type { Edit } from './shared';
import { tabId, tabSearch, type TabId } from './tabs';

/** The "Visão geral" tab: the Traits, the manual adjustments, and a line per other tab. */
export function OverviewTab({
  character,
  update,
  bySlug,
}: {
  character: Character;
  update: Edit;
  bySlug: ReadonlyMap<string, EntrySummary>;
}) {
  const text = (field: 'identity' | 'theme' | 'origin') => (value: string) =>
    update((c) => ({ ...c, [field]: value }));
  const classes =
    character.classes.map((c) => `${c.name} ${classLevel(c)}`).join(' · ') ||
    'nenhuma';
  const lookup = (slug: string) => bySlug.get(slug);
  // Picks whose Skill is gone are not counted.
  const spells = spellGroups(character, lookup).reduce(
    (sum, g) => sum + g.picks.length,
    supremeSpells(character, lookup).length,
  );
  const owned = character.equipment.items.length;
  const ownedText = `${owned} ${owned === 1 ? 'item' : 'itens'}`;
  const summary: [string, TabId][] = [
    [`Classes: ${classes}`, 'classes'],
    [`Poderes Heroicos: ${character.heroicSkills.length}`, 'classes'],
    [`Feitiços: ${spells}`, 'feiticos'],
    [`Características: ${character.features.length}`, 'caracteristicas'],
    [`Equipamento: ${ownedText}`, 'equipamento'],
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
      <ClassCountWarning character={character} />
      <ul className="grid gap-1">
        {summary.map(([label, tab]) => (
          <li key={label}>
            <Link
              to={{ search: tabSearch(tab) }}
              replace
              className="tap text-primary underline"
              onClick={(event) => {
                // Opening in a new tab or window leaves this page as it is.
                if (event.metaKey || event.ctrlKey || event.shiftKey) return;
                // This link goes away with the panel: hand focus to the tab.
                document.getElementById(tabId(tab))?.focus();
              }}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </>
  );
}

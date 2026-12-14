import { Link } from 'react-router-dom';
import type { EntrySummary } from '../../api/types';
import { classLevel } from '../../lib/character/levels';
import { MAX_BONDS, type Character } from '../../lib/character/model';
import { spellGroups, supremeSpells } from '../../lib/character/spells';
import type { ClassLookup } from '../../lib/character/stats';
import { TextField } from '../assembler/Fields';
import { AdjustmentsFields } from './AdjustmentsFields';
import { AttributeBaseDice } from './cards/AttributesCard';
import { IdentityFields } from './cards/IdentityCard';
import { ClassCountWarning } from './ClassCountWarning';
import type { Edit } from './shared';
import { tabId, tabSearch, type TabId } from './tabs';

/**
 * The "Visão geral" tab (Montar): who the character is, the base dice, the
 * Traits, the manual adjustments, and a line per other tab.
 */
export function OverviewTab({
  character,
  update,
  bySlug,
  classDetails,
  onPlay,
}: {
  character: Character;
  update: Edit;
  bySlug: ReadonlyMap<string, EntrySummary>;
  classDetails: ClassLookup;
  /** Switches to Jogar. */
  onPlay: () => void;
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
      <div className="grid gap-x-8 md:grid-cols-2">
        <div className="min-w-0">
          <h2 className="h-tertiary">Identidade</h2>
          <IdentityFields
            character={character}
            update={update}
            classDetails={classDetails}
          />
        </div>
        <section aria-labelledby="atributos" className="min-w-0">
          <h2 id="atributos" tabIndex={-1} className="h-tertiary">
            Atributos
          </h2>
          <AttributeBaseDice character={character} update={update} />
        </section>
      </div>

      <h2 className="h-tertiary">Traços</h2>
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

      <h2 className="h-tertiary">Resumo</h2>
      <ClassCountWarning character={character} />
      <ul className="grid gap-1">
        {summary.map(([label, tab]) => (
          <li key={label}>
            <Link
              to={{ search: tabSearch(tab, 'montar') }}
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
      <p className="mt-4">
        <button type="button" className="chip" onClick={onPlay}>
          Pronto? Abra o modo Jogar
        </button>
      </p>
    </>
  );
}

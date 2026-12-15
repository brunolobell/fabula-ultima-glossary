import type { EntrySummary } from '../../api/types';
import type { Character } from '../../lib/character/model';
import type { ClassLookup } from '../../lib/character/stats';
import { TextField } from '../assembler/Fields';
import { ClassBenefits } from './cards/IdentityCard';
import { ClassCountWarning } from './ClassCountWarning';
import { PlayLegend } from './PlayLegend';
import { ProgressChecklist } from './ProgressChecklist';
import type { Edit } from './shared';

/**
 * The "Visão geral" tab (Montar): the Class benefits to choose, the Traits, and the "O que falta" checklist.
 */
export function OverviewTab({
  character,
  update,
  bySlug,
  entries,
  classDetails,
  onPlay,
}: {
  character: Character;
  update: Edit;
  bySlug: ReadonlyMap<string, EntrySummary>;
  entries: EntrySummary[];
  classDetails: ClassLookup;
  /** Switches to Jogar. */
  onPlay: () => void;
}) {
  const text = (field: 'identity' | 'theme' | 'origin') => (value: string) =>
    update((c) => ({ ...c, [field]: value }));
  return (
    <>
      <ClassBenefits
        character={character}
        update={update}
        classDetails={classDetails}
      />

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

      <h2 className="h-tertiary">O que falta</h2>
      <ClassCountWarning character={character} />
      <ProgressChecklist
        character={character}
        bySlug={bySlug}
        entries={entries}
        onPlay={onPlay}
      />
      <PlayLegend />
    </>
  );
}

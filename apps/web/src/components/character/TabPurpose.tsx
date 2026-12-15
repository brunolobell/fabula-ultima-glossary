import { Link } from 'react-router-dom';
import type { Character } from '../../lib/character/model';
import { purposeId, TABS, type Mode, type TabId } from './tabs';

export const GUIDE_SLUG = 'criar-um-personagem';
const GUIDE_PATH = `/guias/${GUIDE_SLUG}`;

/**
 * One calm line under the tab bar saying what the open tab is for (the text is
 * `purpose` in `TABS`). It is the tab panel's description, so a screen reader
 * hears it once; it sits outside the panel for the same reason. Montar adds an
 * inline link (a link inside a sentence, so not a `tap` row, which would add a
 * 44 px line on a phone) to the guide that follows the book's steps, with the
 * book's page when the guide Entry has one; `guide` is false where the tab
 * already links it.
 */
export function TabPurpose({
  tab,
  mode,
  character,
  guide = true,
  guidePage,
}: {
  tab: TabId;
  mode: Mode;
  character: Character;
  guide?: boolean;
  guidePage?: number | null;
}) {
  const purpose = TABS.find((t) => t.id === tab)!.purpose(character);
  return (
    <div className="tab-purpose text-meta text-muted">
      <p id={purposeId(tab)} className="inline">
        {purpose}
      </p>
      {mode === 'montar' && guide && (
        <>
          {' '}
          <Link to={GUIDE_PATH} className="text-primary underline">
            Guia Criar um personagem
            {guidePage ? ` (p. ${guidePage} do livro)` : ''}
          </Link>
        </>
      )}
    </div>
  );
}

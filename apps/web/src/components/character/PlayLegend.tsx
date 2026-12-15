import { useState, type SyntheticEvent } from 'react';
import { PLAY_TERMS } from '../../lib/abbreviations';
import { AFFINITY_LABEL } from '../../lib/creatures';
import { AFFINITY_PHRASE } from '../../lib/conditions';

const AFFINITIES = [
  { sigla: 'RS', term: AFFINITY_LABEL.resistant },
  { sigla: 'IM', term: AFFINITY_LABEL.immune },
  { sigla: 'AB', term: AFFINITY_LABEL.absorbs },
  { sigla: 'VU', term: AFFINITY_LABEL.vulnerable },
] as const;

const lowerFirst = (s: string) => s.charAt(0).toLowerCase() + s.slice(1);

export const LEGEND_STORAGE_KEY = 'codice:personagens:legenda:v1';

/** True once the Reader has closed the legend on this device. */
function readClosed(): boolean {
  try {
    return window.localStorage.getItem(LEGEND_STORAGE_KEY) === 'fechada';
  } catch {
    return false;
  }
}

/** Best effort: a full or blocked storage is ignored. */
function writeClosed(closed: boolean): void {
  try {
    if (closed) window.localStorage.setItem(LEGEND_STORAGE_KEY, 'fechada');
    else window.localStorage.removeItem(LEGEND_STORAGE_KEY);
  } catch {
    // Not remembered; it opens again next time.
  }
}

/**
 * Jogar, Mesa: the key to the short names on the sheet (Nv, Def.M, Crise and
 * the four Affinity badges). Native <details>, so touch and keyboard open it
 * without hover. It starts open, so a new Reader sees it, and stays closed on
 * this device once the Reader has closed it.
 */
export function PlayLegend() {
  const [open, setOpen] = useState(() => !readClosed());
  const onToggle = (event: SyntheticEvent<HTMLDetailsElement>) => {
    const now = event.currentTarget.open;
    if (now === open) return;
    setOpen(now);
    writeClosed(!now);
  };
  return (
    <details className="disclosure" open={open} onToggle={onToggle}>
      <summary>O que significam as siglas e os estados</summary>
      <dl data-wide>
        {PLAY_TERMS.map((t) => (
          <div key={t.sigla}>
            <dt>{t.sigla}</dt>
            <dd>
              <strong>{t.term}</strong>: {t.gloss}.
            </dd>
          </div>
        ))}
        {AFFINITIES.map((a) => (
          <div key={a.sigla}>
            <dt>{a.sigla}</dt>
            <dd>
              <strong>{a.term}</strong>: {lowerFirst(AFFINITY_PHRASE[a.sigla])}
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}

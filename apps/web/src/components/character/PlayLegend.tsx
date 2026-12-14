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

/**
 * Jogar, Mesa: a closed "Legenda" for the short names on the sheet (Nv, Def.M,
 * Crise and the four Affinity badges). Native <details>, so touch and keyboard
 * open it without hover.
 */
export function PlayLegend() {
  const siglas = [
    ...PLAY_TERMS.map((t) => t.sigla),
    ...AFFINITIES.map((a) => a.sigla),
  ];
  return (
    <details className="disclosure">
      <summary>
        Legenda <span>{siglas.join(', ')}</span>
      </summary>
      <dl>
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

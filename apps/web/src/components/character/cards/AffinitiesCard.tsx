import type { DamageType } from '../../../api/types';
import { DAMAGE_COLOR, DAMAGE_ICON } from '../../../lib/bookIcons';
import {
  AFFINITY_LABEL,
  DAMAGE_LABEL,
  DAMAGE_ORDER,
  capitalize,
} from '../../../lib/creatures';
import type { AffinityCode, Character } from '../../../lib/character/model';
import { effectiveAffinity } from '../../../lib/character/stats';
import { AFFINITY_PHRASE, GUARD } from '../../../lib/conditions';
import { Hint } from '../Hint';
import type { Edit } from '../shared';

const CODES: AffinityCode[] = ['RS', 'IM', 'AB', 'VU'];
const CODE_NAME: Record<AffinityCode, string> = {
  RS: AFFINITY_LABEL.resistant,
  IM: AFFINITY_LABEL.immune,
  AB: AFFINITY_LABEL.absorbs,
  VU: AFFINITY_LABEL.vulnerable,
};

/**
 * Mesa, Afinidades: one icon per damage type with its name under it, badged
 * with the Affinity in effect. A transparent native select covers each icon
 * and sets the stored Affinity to –, RS, IM, AB or VU; Guarda only changes what
 * is shown. A cell it changes is dashed (a cancelled VU reads –), and one line
 * under the grid says what Guarda is doing, so the cells carry no more marks.
 */
export function AffinitiesCard({
  character,
  update,
}: {
  character: Character;
  update: Edit;
}) {
  const set = (type: DamageType, value: string) =>
    update((c) => {
      const affinities = { ...c.affinities };
      if (value) affinities[type] = value as AffinityCode;
      else delete affinities[type];
      return { ...c, affinities };
    });

  return (
    <section aria-labelledby="card-afinidades" className="min-w-0">
      <h2 id="card-afinidades" className="h-tertiary">
        Afinidades
      </h2>
      {/* Fixed 56 px columns: the cells keep their size and the free width goes
          between them, so the row spans the card. The narrower gap fits five
          across a 375 px phone. */}
      <div className="grid grid-cols-[repeat(auto-fit,56px)] justify-between gap-x-1.5 gap-y-3 sm:gap-x-3">
        {DAMAGE_ORDER.map((type) => {
          const Icon = DAMAGE_ICON[type];
          const name = DAMAGE_LABEL[type];
          const code = character.affinities[type];
          const shown = effectiveAffinity(code, character.guard);
          const effect = shown ? CODE_NAME[shown] : 'sem afinidade';
          const guarded = shown !== code;
          const note = guarded ? ` (${GUARD.label})` : '';
          return (
            <Hint
              key={type}
              label={`${capitalize(name)}${note}`}
              phrase={AFFINITY_PHRASE[shown ?? 'none']}
              className="flex flex-col items-center gap-1"
            >
              {(describedBy) => (
                <>
                  <div
                    className="affinity-cell"
                    data-set={shown !== undefined}
                    data-guarded={guarded || undefined}
                  >
                    <Icon
                      aria-hidden="true"
                      size={28}
                      className={DAMAGE_COLOR[type]}
                    />
                    {(shown || guarded) && (
                      <span data-badge aria-hidden="true">
                        {shown ?? '–'}
                      </span>
                    )}
                    {/* appearance-none: Safari keeps a native menu short. */}
                    <select
                      aria-label={`${name}: ${effect}${note}`}
                      aria-describedby={describedBy}
                      className="absolute inset-0 h-full w-full cursor-pointer appearance-none opacity-0"
                      value={code ?? ''}
                      onChange={(event) => set(type, event.target.value)}
                    >
                      <optgroup label={name}>
                        <option value="">– · {AFFINITY_PHRASE.none}</option>
                        {CODES.map((c) => (
                          <option key={c} value={c}>
                            {c} · {AFFINITY_PHRASE[c]}
                          </option>
                        ))}
                      </optgroup>
                    </select>
                  </div>
                  {/* The name is visible: a phone has no hover. */}
                  <span
                    aria-hidden="true"
                    className="text-center text-meta leading-tight text-muted"
                  >
                    {capitalize(name)}
                  </span>
                </>
              )}
            </Hint>
          );
        })}
      </div>
      {/* The key for the badges: a phone has no hover and the legend below may
          be closed. */}
      <p className="mt-3 text-meta text-muted" data-affinity-key>
        Toque num ícone para marcar.{' '}
        {CODES.map((c, i) => (
          <span key={c}>
            <strong className="text-ink">{c}</strong> {CODE_NAME[c]}
            {i < CODES.length - 1 ? ' · ' : '.'}
          </span>
        ))}
      </p>
      {character.guard && (
        <p className="mt-2 text-meta">
          Guarda ligada: resistência a todo dano (RS); a Vulnerabilidade vira
          dano normal. As células tracejadas mudaram por causa dela, e o que
          você marcou continua guardado.
        </p>
      )}
    </section>
  );
}

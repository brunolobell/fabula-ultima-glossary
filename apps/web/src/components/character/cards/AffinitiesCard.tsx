import type { DamageType } from '../../../api/types';
import { DAMAGE_COLOR, DAMAGE_ICON } from '../../../lib/damageIcons';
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
 * Card 3: one icon per damage type, badged with the Affinity in effect. A
 * transparent native select covers each icon and sets the stored Affinity to
 * –, RS, IM, AB or VU; Guarda only changes what is shown. A cell it changes is
 * dashed and its badge carries a shield, reading – for a cancelled VU.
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
    <section
      aria-labelledby="card-afinidades"
      className="min-w-0 border border-line bg-surface p-4"
    >
      <h2 id="card-afinidades" className="h-minor mt-0">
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
            >
              {(describedBy) => (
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
                      {guarded && <GUARD.icon aria-hidden="true" size={12} />}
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
              )}
            </Hint>
          );
        })}
      </div>
    </section>
  );
}

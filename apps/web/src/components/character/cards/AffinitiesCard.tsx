import type { DamageType } from '../../../api/types';
import { DAMAGE_ICON } from '../../../lib/damageIcons';
import {
  AFFINITY_LABEL,
  DAMAGE_LABEL,
  DAMAGE_ORDER,
} from '../../../lib/creatures';
import type { AffinityCode, Character } from '../../../lib/character/model';
import { LABEL, type Edit } from '../shared';

const CODES: AffinityCode[] = ['RS', 'IM', 'AB', 'VU'];
const CODE_NAME: Record<AffinityCode, string> = {
  RS: AFFINITY_LABEL.resistant,
  IM: AFFINITY_LABEL.immune,
  AB: AFFINITY_LABEL.absorbs,
  VU: AFFINITY_LABEL.vulnerable,
};

/** Card 3: the nine damage types, each set by hand to –, RS, IM, AB or VU. */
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
      className="border border-line bg-surface p-4"
    >
      <h2 id="card-afinidades" className="h-minor mt-0">
        Afinidades
      </h2>
      <p className="mb-3 text-meta">
        {CODES.map((c) => `${c} ${CODE_NAME[c]}`).join(' · ')}
      </p>
      <div className="grid grid-cols-3 gap-3 sm:grid-cols-5 md:grid-cols-9 lg:grid-cols-2 xl:grid-cols-3">
        {DAMAGE_ORDER.map((type) => {
          const Icon = DAMAGE_ICON[type];
          const name = DAMAGE_LABEL[type];
          const code = character.affinities[type];
          return (
            <div
              key={type}
              role="group"
              aria-label={`${name}: ${code ? CODE_NAME[code] : 'sem afinidade'}`}
              className="flex flex-col items-center gap-1"
            >
              <Icon
                aria-hidden="true"
                size={28}
                title={name}
                className={code ? 'text-primary' : 'text-muted'}
              />
              <span className={LABEL}>{name}</span>
              <select
                aria-label={name}
                className="field w-full"
                value={code ?? ''}
                onChange={(event) => set(type, event.target.value)}
              >
                <option value="">–</option>
                {CODES.map((c) => (
                  <option key={c} value={c} title={CODE_NAME[c]}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
          );
        })}
      </div>
    </section>
  );
}

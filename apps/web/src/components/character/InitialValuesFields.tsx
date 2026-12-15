import {
  bondLimit,
  MAX_BONDS_LIMIT,
  MAX_OFFSET,
  type Character,
  type InitialValues,
} from '../../lib/character/model';
import type { Stats } from '../../lib/character/stats';
import { NumberInput } from './NumberInput';
import { Notice } from './Notice';
import { LABEL, type Edit } from './shared';

const RESOURCES = [
  { key: 'pv', label: 'PV' },
  { key: 'pm', label: 'PM' },
  { key: 'pi', label: 'PI' },
] as const;

/** "Máximo atual: 55 (50 + 5)", or just the maximum while the offset is 0. */
function maximumText(max: number, offset: number): string {
  if (offset === 0) return `Máximo atual: ${max}`;
  const base = max - offset;
  const sign = offset > 0 ? '+' : '−';
  return `Máximo atual: ${max} (${base} ${sign} ${Math.abs(offset)})`;
}

/**
 * The "Valores iniciais": an amount added to the maximum PV, PM and PI (the
 * line under each field says the maximum it gives) and the most Bonds the
 * character may have.
 */
export function InitialValuesFields({
  character,
  update,
  stats,
}: {
  character: Character;
  update: Edit;
  stats: Stats | null;
}) {
  const set = (patch: Partial<InitialValues>) =>
    update((c) => ({ ...c, initial: { ...c.initial, ...patch } }));
  const over = character.bonds.length - bondLimit(character);

  return (
    <div className="mt-3 grid gap-4">
      <p>
        Some aqui o que a mesa dá a mais (ou a menos) no começo. O máximo
        continua seguindo o nível, os dados e as Classes.
      </p>
      <div className="grid grid-cols-3 gap-3">
        {RESOURCES.map(({ key, label }) => (
          <div key={key} className="flex flex-col gap-1">
            <label htmlFor={`valor-inicial-${key}`} className={LABEL}>
              {label}
            </label>
            <NumberInput
              id={`valor-inicial-${key}`}
              min={-MAX_OFFSET}
              max={MAX_OFFSET}
              value={character.initial[key]}
              onChange={(value) => set({ [key]: value })}
            />
            {stats && (
              <p className="text-meta text-muted">
                {maximumText(stats[key], character.initial[key])}
              </p>
            )}
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-1">
        <label htmlFor="valor-inicial-lacos" className={LABEL}>
          Máximo de Laços
        </label>
        <NumberInput
          id="valor-inicial-lacos"
          className="w-24"
          min={0}
          max={MAX_BONDS_LIMIT}
          value={character.initial.bonds}
          onChange={(bonds) => set({ bonds })}
        />
        <p className="text-meta text-muted">
          De 0 a {MAX_BONDS_LIMIT}. Um personagem novo tem 6.
        </p>
        {over > 0 && (
          <Notice className="mt-1">
            <p>
              O personagem tem {character.bonds.length} laços, acima do máximo.
              Nada é apagado: remova {over === 1 ? 'um' : over} na aba Laços ou
              aumente o máximo.
            </p>
          </Notice>
        )}
      </div>
    </div>
  );
}

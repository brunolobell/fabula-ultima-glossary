import { useId, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import type {
  EntrySummary,
  EquipmentDetails,
  EquipmentKind,
} from '../../api/types';
import { addItem, catalog } from '../../lib/character/equipment';
import { newId } from '../../lib/character/id';
import type { Character } from '../../lib/character/model';
import { entryPath } from '../../lib/entryTypes';
import { EQUIPMENT_KIND_FILTERS } from '../../lib/equipmentKinds';
import { equipmentPrice } from '../../lib/statCells';
import { LABEL, type Edit } from './shared';

/** The results shown at first, and added by each "Mostrar mais". */
const PAGE = 20;

const fold = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Mn}/gu, '')
    .toLowerCase();

/** "Adicionar item": the items on sale, by kind and name. */
export function EquipmentCatalog({
  character,
  update,
  entries,
}: {
  character: Character;
  update: Edit;
  /** The whole entry index. */
  entries: EntrySummary[];
}) {
  const headingId = useId();
  const [kind, setKind] = useState<EquipmentKind | ''>('');
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [status, setStatus] = useState('');
  const items = useMemo(
    () => catalog(entries, character.level),
    [entries, character.level],
  );
  const query = fold(search.trim());
  const found = items.filter(
    (e) =>
      (!kind || (e.details as EquipmentDetails).kind === kind) &&
      fold(e.name).includes(query),
  );

  const add = ({ slug, name }: EntrySummary) => {
    const id = newId();
    update((c) => addItem(c, { slug, name }, id));
    setStatus(`Adicionado à Mochila: ${name}.`);
  };

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="h-tertiary">
        Adicionar item
      </h2>
      <div className="flex flex-wrap items-end gap-3">
        <label className="flex flex-col gap-1">
          <span className={LABEL}>Tipo</span>
          <select
            className="field"
            value={kind}
            onChange={(event) => {
              setKind(event.target.value as EquipmentKind | '');
              setLimit(PAGE);
            }}
          >
            <option value="">Todos</option>
            {EQUIPMENT_KIND_FILTERS.map((f) => (
              <option key={f.kind} value={f.kind}>
                {f.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex min-w-0 flex-1 flex-col gap-1">
          <span className={LABEL}>Nome</span>
          <input
            type="search"
            className="field w-full"
            value={search}
            onChange={(event) => {
              setSearch(event.target.value);
              setLimit(PAGE);
            }}
          />
        </label>
      </div>
      <p className="mt-2 text-meta" aria-live="polite">
        {status}
      </p>
      {found.length === 0 ? (
        <p>Nenhum item encontrado.</p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {found.slice(0, limit).map((entry) => {
            const d = entry.details as EquipmentDetails;
            return (
              <li
                key={entry.slug}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <div className="min-w-0 flex-1">
                  <Link to={entryPath(entry)} className="tap">
                    {entry.name}
                  </Link>
                  <p className="text-meta">
                    {equipmentPrice(d)}
                    {d.rarity === 'rare' && ' · raro'}
                    {d.martial && ' · marcial'}
                  </p>
                </div>
                <button
                  type="button"
                  className="chip"
                  aria-label={`Adicionar ${entry.name}`}
                  onClick={() => add(entry)}
                >
                  Adicionar
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {found.length > limit && (
        <button
          type="button"
          className="chip mt-3"
          onClick={() => setLimit(limit + PAGE)}
        >
          Mostrar mais ({found.length - limit})
        </button>
      )}
    </section>
  );
}

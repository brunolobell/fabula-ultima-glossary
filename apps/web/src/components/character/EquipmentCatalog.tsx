import { useId, useMemo, useState } from 'react';
import type { EntrySummary, EquipmentDetails } from '../../api/types';
import {
  addItem,
  catalog,
  characterTraits,
  missingTrait,
} from '../../lib/character/equipment';
import { newId } from '../../lib/character/id';
import type { Character } from '../../lib/character/model';
import { CLASS_TRAIT_LABEL } from '../../lib/classTraits';
import { filterByMaxPrice, maxPriceFromParam } from '../../lib/equipmentOrder';
import { shopSpecs } from '../../lib/equipmentShopFilters';
import { toggleSelection } from '../../lib/forgeFilters';
import {
  applyRowSpecs,
  buildRowsFor,
  hasActiveFilters,
  type Selection,
} from '../../lib/listFilters';
import { equipmentPrice } from '../../lib/statCells';
import { ListFilters } from '../ListFilters';
import { EntryLink } from './EntryLink';
import { LABEL, type Edit } from './shared';

/** The results shown at first, and added by each "Mostrar mais". */
const PAGE = 20;

/**
 * Not sold: the book equips it in every empty hand, so it has no price and
 * nothing to buy (`cost` is null). Other priceless items are rewards, such as
 * artifacts, and stay on the list.
 */
const NOT_FOR_SALE = new Set(['ataque-desarmado']);

/** Option labels here are fixed text, so the filters need no entry index. */
const NO_INDEX: ReadonlyMap<string, EntrySummary> = new Map();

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
  onForge,
  forgeStatus = '',
}: {
  character: Character;
  update: Edit;
  /** The whole entry index. */
  entries: EntrySummary[];
  /** Opens the Custom Weapon forge; absent when its Rule is missing. */
  onForge?: () => void;
  /** What the forge last did, said politely after the dialog closes. */
  forgeStatus?: string;
}) {
  const headingId = useId();
  const [filters, setFilters] = useState<Selection>({});
  // Typed text; a half-typed or invalid value filters nothing.
  const [priceText, setPriceText] = useState('');
  const maxPrice = maxPriceFromParam(priceText);
  const [search, setSearch] = useState('');
  const [limit, setLimit] = useState(PAGE);
  const [status, setStatus] = useState('');
  const [onlyAddable, setOnlyAddable] = useState(false);
  const items = useMemo(
    () => catalog(entries, character.level),
    [entries, character.level],
  );
  const bySlug = useMemo(
    () => new Map(entries.map((e) => [e.slug, e])),
    [entries],
  );
  const traits = characterTraits(character, (slug) => bySlug.get(slug));
  const query = fold(search.trim());
  /** Why an item cannot be added right now; '' when it can. */
  const blockedBy = (d: EquipmentDetails) => {
    const missing = missingTrait(d, traits);
    if (missing) {
      return `Nenhuma classe selecionada permite ${CLASS_TRAIT_LABEL[missing].toLowerCase()}.`;
    }
    return (d.cost ?? 0) > character.zenit
      ? `Zênites insuficientes: custa ${d.cost!.toLocaleString('pt-BR')} z.`
      : '';
  };
  const forSale = useMemo(
    () => items.filter((e) => !NOT_FOR_SALE.has(e.slug)),
    [items],
  );
  const rows = buildRowsFor(shopSpecs, forSale, NO_INDEX, filters);
  const matching = filterByMaxPrice(
    applyRowSpecs(shopSpecs, forSale, filters),
    maxPrice,
  ).filter((e) => fold(e.name).includes(query));
  const blocked = matching.filter((e) =>
    blockedBy(e.details as EquipmentDetails),
  );
  const found = onlyAddable
    ? matching.filter((e) => !blockedBy(e.details as EquipmentDetails))
    : matching;

  const add = ({ slug, name, details }: EntrySummary) => {
    const id = newId();
    const price = (details as EquipmentDetails).cost ?? 0;
    update((c) => addItem(c, { slug, name }, id, price));
    setStatus(`Adicionado à Mochila: ${name}.`);
  };

  return (
    <section aria-labelledby={headingId}>
      <h2 id={headingId} className="h-tertiary">
        Adicionar item
      </h2>
      {onForge && (
        <div className="flex flex-col items-end">
          <button type="button" className="chip" onClick={onForge}>
            Forjar arma personalizada
          </button>
          <p className="mt-1 text-right text-meta" aria-live="polite">
            {forgeStatus}
          </p>
        </div>
      )}
      <label className="mt-2 flex flex-col gap-1">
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
      <ListFilters
        rows={rows}
        selection={filters}
        onToggle={(param, value) => {
          setFilters(toggleSelection(filters, param, value));
          setLimit(PAGE);
        }}
        onClear={
          hasActiveFilters(filters) || maxPrice !== null
            ? () => {
                setFilters({});
                setPriceText('');
                setLimit(PAGE);
              }
            : undefined
        }
        extraPanel={{
          label:
            maxPrice === null
              ? 'Preço'
              : `Preço: até ${maxPrice.toLocaleString('pt-BR')} z`,
          active: maxPrice !== null,
          content: (
            <label className="flex items-center gap-2">
              <span>Preço máximo</span>
              <input
                type="number"
                inputMode="numeric"
                min={0}
                step={1}
                placeholder="z"
                className="field w-28"
                value={priceText}
                onChange={(event) => {
                  setPriceText(event.target.value);
                  setLimit(PAGE);
                }}
              />
              <span aria-hidden="true" className="text-muted">
                z
              </span>
            </label>
          ),
        }}
      />
      <label className="mt-1 flex min-h-[44px] items-center gap-2">
        <input
          type="checkbox"
          checked={onlyAddable}
          onChange={(event) => {
            setOnlyAddable(event.target.checked);
            setLimit(PAGE);
          }}
        />
        <span>Ocultar o que não posso adicionar</span>
        {onlyAddable && blocked.length > 0 && (
          <span className="text-meta text-muted">
            ({blocked.length} oculto{blocked.length > 1 ? 's' : ''})
          </span>
        )}
      </label>
      <p className="mt-1 text-meta" aria-live="polite">
        {status}
      </p>
      {found.length === 0 ? (
        <p>
          {onlyAddable && blocked.length > 0
            ? 'Nada que você possa adicionar agora. Desmarque a opção acima para ver o que está bloqueado.'
            : 'Nenhum item encontrado.'}
        </p>
      ) : (
        <ul className="divide-y divide-line border-y border-line">
          {found.slice(0, limit).map((entry) => {
            const d = entry.details as EquipmentDetails;
            const why = blockedBy(d);
            const whyId = `${headingId}-${entry.slug}-why`;
            return (
              <li
                key={entry.slug}
                className="flex flex-wrap items-center justify-between gap-2 py-2"
              >
                <div className="min-w-0 flex-1">
                  <EntryLink entry={entry} />
                  <p className="text-meta tabular-nums">
                    {equipmentPrice(d)}
                    {d.rarity === 'rare' && ' · raro'}
                    {d.martial && ' · marcial'}
                  </p>
                  {why && (
                    <p id={whyId} className="text-meta text-accent-ink">
                      {why}
                    </p>
                  )}
                </div>
                {/* `aria-disabled`, not `disabled`: the button stays focusable,
                    and the reason above is its description. */}
                <button
                  type="button"
                  className="chip"
                  aria-label={`Adicionar ${entry.name}`}
                  aria-disabled={why ? 'true' : undefined}
                  aria-describedby={why ? whyId : undefined}
                  onClick={() => {
                    if (!why) add(entry);
                  }}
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

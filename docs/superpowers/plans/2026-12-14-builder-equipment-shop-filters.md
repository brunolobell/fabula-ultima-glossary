# Builder Equipment Shop Filters Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The "Adicionar item" shop of the Equipamento tab filters with checkbox panels (Tipo de item, Raridade, Marcial, Livro) instead of a single Tipo dropdown.

**Architecture:** Reuse the list-filter engine (`ListFilters`, `buildRowsFor`, `applyRowSpecs`) with local component state, as the Weapon Forge does. The row specs are the ones of the `/equipamento` list, minus "Tipo de arma", with the side-menu hiding switched off.

**Tech Stack:** React, TypeScript, Vitest + Testing Library (apps/web).

**Spec:** Approved in conversation (2026-12-14), no separate doc. Design: filter buttons replace the Tipo select; Nome search and "Ocultar o que não posso adicionar" stay; "Tipo de arma" (category) is left out; local state, nothing in the URL; "Limpar filtros" while a filter is active; choosing a filter resets "Mostrar mais".

## Global Constraints

- No Prettier config in `apps/web`: keep single quotes and trailing commas by hand; do not run a bare `prettier --write`.
- No `dark:` variants or opacity modifiers; reuse existing classes (`field`, `chip`, `LABEL`).
- Row labels are PT-BR and come from the existing specs (no new strings except none).

## Review Focus

- Wide screen (`lg`): the "Tipo de item" spec has `menuRow: true`, which adds `lg:hidden` to its button. The shop has no side menu, so the button must stay visible. Test: the spec list used by the shop has no `menuRow`.
- Level 5 or below: no rare items on sale, so "Raridade" has one option and must not appear (`buildRowsFor` drops single-option rows). Test at level 5 and at level 6.
- Filter + name search + "Ocultar" together are ANDed; an empty result shows "Nenhum item encontrado." and a hidden-only result keeps its own message.
- A filter chosen, then the character's level lowered so its option vanishes: the stale value must not hide everything silently. `applyRowSpecs` only filters on chosen values, so "Limpar filtros" must be reachable (it is shown while any value is chosen).
- "Mostrar mais" resets to 20 when a filter changes.

---

### Task 1: Export the shop's row specs

**Files:**
- Modify: `apps/web/src/lib/listFilters.ts` (after the `ROWS` constant, around line 330)
- Create: `apps/web/src/lib/equipmentShopFilters.ts`
- Test: `apps/web/src/lib/equipmentShopFilters.test.ts`

**Interfaces:**
- Produces: `listFilters.ts` exports `equipmentRowSpecs: RowSpec[]` (the `ROWS.equipment` array, unchanged). `equipmentShopFilters.ts` exports `shopSpecs: RowSpec[]`: the params `item`, `raridade`, `marcial`, `livro`, in that order, each with `menuRow` undefined.

- [ ] **Step 1: Write the failing test** in `equipmentShopFilters.test.ts`: `shopSpecs.map((s) => s.param)` equals `['item', 'raridade', 'marcial', 'livro']`; `shopSpecs.some((s) => s.menuRow)` is `false`; `shopSpecs.some((s) => s.appliesTo)` is `false`.
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/lib/equipmentShopFilters.test.ts`. Expected: FAIL, module not found.
- [ ] **Step 3: Implement.** In `listFilters.ts` add `export const equipmentRowSpecs = ROWS.equipment ?? [];` after `ROWS`. In `equipmentShopFilters.ts` derive `shopSpecs` from it: drop the `categoria` spec, then spread each remaining spec with `menuRow: undefined`.
- [ ] **Step 4: Run** the same command. Expected: PASS.
- [ ] **Step 5: Commit** `feat(web): row specs for the builder's equipment shop`.

### Task 2: Use the filters in `EquipmentCatalog`

**Files:**
- Modify: `apps/web/src/components/character/EquipmentCatalog.tsx`
- Modify: `apps/web/src/components/character/EquipmentTab.test.tsx` (the test "filters the catalog by kind and by name, ignoring accents", around line 317)

**Interfaces:**
- Consumes: `shopSpecs` (Task 1); `buildRowsFor`, `applyRowSpecs`, `hasActiveFilters`, `type Selection` from `lib/listFilters`; `toggleSelection` from `lib/forgeFilters`; `ListFilters` from `components/ListFilters`.

- [ ] **Step 1: Write the failing tests** in `EquipmentTab.test.tsx`, inside the existing describe that has `region` and `offered` helpers. Open the shop with `await openTab()` (level 1) unless stated; open a panel by clicking the button named after the row (`catalog.getByRole('button', { name: 'Tipo de item' })`) and tick `getByRole('checkbox', { name: /Armaduras/ })` (the label also holds the count, so match with a regex).
  - Replace the Tipo-select part of the existing test: ticking Armaduras shows Camisa de seda and hides Adaga de aço; unticking restores; the Nome assertions stay as they are.
  - "Tipo de item" allows two values: tick Armaduras and Armas; both Camisa de seda and Adaga de aço show, Escudo de bronze does not.
  - "Marcial": ticking "Marcial" shows Cota de placas and hides Camisa de seda.
  - "Raridade" at level 5: no button named "Raridade" in the shop. At level 6 (`openTab({ level: 6 })`): the button exists, ticking "Raro" shows Anel de Fogo only and hides Anel de Prata.
  - Combination: Armaduras + name "seda" + "Ocultar o que não posso adicionar" shows Camisa de seda; Armaduras + name "aço" shows "Nenhum item encontrado.".
  - "Limpar filtros" is absent at first, appears after ticking a value, and clicking it restores the full list and removes itself.
  - Reset of paging: not testable without 20+ fixtures; cover in the code only (see Step 3).
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/components/character/EquipmentTab.test.tsx`. Expected: the new and changed tests FAIL (no "Tipo de item" button); the others pass.
- [ ] **Step 3: Implement** in `EquipmentCatalog.tsx`: remove the `kind` state and the Tipo `<select>` (and the unused `EQUIPMENT_KIND_FILTERS` and `EquipmentKind` imports). Add `const [filters, setFilters] = useState<Selection>({})`. Let `sellable` be `items` without `NOT_FOR_SALE`; `rows = buildRowsFor(shopSpecs, sellable, NO_INDEX, filters)` where `NO_INDEX` is an empty `new Map()` constant; `matching = applyRowSpecs(shopSpecs, sellable, filters)` then the existing name filter. Render `<ListFilters rows={rows} selection={filters} onToggle={...} onClear={hasActiveFilters(filters) ? () => {...} : undefined} />` between the Nome field and the "Ocultar" checkbox, and drop `className="mt-4"` spacing conflicts only if the layout looks off. `onToggle` calls `setFilters(toggleSelection(filters, param, value))` and `setLimit(PAGE)`; `onClear` calls `setFilters({})` and `setLimit(PAGE)`. Keep the Nome input on its own row (no longer sharing a row with a select), full width.
- [ ] **Step 4: Run** the same command plus `npm run test --workspace @fug/web`. Expected: all PASS.
- [ ] **Step 5: Run** `npm run build --workspace @fug/web` (type-check) and `npm run lint --workspace @fug/web`. Expected: no errors.
- [ ] **Step 6: Look at it** in the dev server (`npm run dev:web`, any character, Equipamento tab, once at a phone width and once at `lg`): the four buttons show on both, panels open and close, Escape closes a panel. Report anything you could not check.
- [ ] **Step 7: Docs and commit.** In `CLAUDE.md`, "Builder Equipment" paragraph, add one sentence: the shop filters with `ListFilters` over `shopSpecs` (`lib/equipmentShopFilters.ts`: Tipo de item, Raridade, Marcial, Livro; local state, not in the URL) plus the Nome search. Commit `feat(web): checkbox filters in the builder's equipment shop`.

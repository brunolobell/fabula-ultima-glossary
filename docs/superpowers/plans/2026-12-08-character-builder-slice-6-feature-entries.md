# Character Builder, slice 6 (Feature Entries) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax. Batch 1 runs first and alone; the tasks inside Batch 2 can run in parallel, and so can most of Batch 3 (see its note).

**Goal:** Class sub-system options become a new `feature` Entry Type (list `/caracteristicas`), the Class bodies' tables are generated from those Entries, and a Skill's `grants.features` says how many of a kind a character may take, so the Características tab offers a list, counts "N restantes" and disables the add at zero.

**Decision record:** `docs/adr/0006-character-features-as-entries.md` (binding). **Spec:** `docs/superpowers/specs/2026-12-07-character-builder-design.md` (slices 4 and 6). **Builds on:** slice 2 (`grants`, `withGrants`, `validateGrants`, `lib/character/spells.ts`) and slice 4 (`lib/features.ts`, `FeaturesTab.tsx`, `FeatureDialog.tsx`, `Character.features`).

**Architecture:** API: one enum value (migration), `FeatureDetails`, `FeatureGrant` inside the existing `Grants`, a `feature()` seed helper and a `featureTable()` generator, validator rules. Each kind's Entries live in their own file under `apps/api/src/database/seed-data/features/`, imported by the owning Class file (or `rest-and-travel.ts`), which builds its table from them and appends them to its exported array, so `seed-data/index.ts` never changes and the `inBook()` wrapper of the Class sets their `source`. Web: the new type everywhere a type is listed, list filters Tipo / Classe / Livro, and a pure `lib/character/featurePools.ts` that the dialog and the tab read. Batch 1 builds the whole grant model (all count rules below) with inline test fixtures, so Batch 2 is data only.

---

## Content survey (facts from the seed today)

"Options" = what a character picks. Counts are from the Class body in the seed; pages are printed pages, located in the PDFs for this plan (verify each against the page footer when writing the Entry, per CLAUDE.md).

| Kind (ADR id) | Class (file under `seed-data/classes/`) | Options in the body today | Text complete? | Granting Skill (slug) and count rule | Printed pages / source |
| --- | --- | --- | --- | --- | --- |
| `dance` | Dançarino (`high-fantasy/dancarino.ts`) | 17 (7 elemental + 10) | Yes; checked against the PDF for this plan | `danca` (NP 10): 1 per Skill Level | HF p. 140 (Anjo, Banshee, Fênix, Golem, Grifo, Hidra, Ieti, Kraken, Leão), p. 141 (Mênade, Mirmidão, Morcego, Ouroboros, Pavão, Pesadelo, Sátiro, Unicórnio) |
| `symbol` | Simbolista (`high-fantasy/simbolista.ts`) | 19 | The table says "Descrição resumida": good for summaries, re-read the book for each body | `simbolismo` (NP 5): **2** per Skill Level | HF p. 145 (7), 146 (6), 147 (6). The book names them "Símbolo das Amarras", "Símbolo do Crescimento"… |
| `key` (Escala) | Virtuoso (`high-fantasy/virtuoso.ts`) | 8 (Chama, Geada, Ferro, Resplendor, Sombra, Pedra, Trovão, Vento) | Yes (type, condition, Attribute, recovery) | `magicanto` (NP 10): first take 1 Escala **and** 1 Tom, each later take 1 Escala **or** 1 Tom: one pool of NP + 1 with at least one of each | HF p. 150 |
| `tone` (Tom) | Virtuoso | 7 (Agitado, Ameaçador, Animado, Calmo, Mórbido, Solene, Vibrante) | Yes | same pool as `key` | HF p. 150 (Animado, Mórbido), p. 151 (the other 5) |
| `verse` | Virtuoso | The 3 Volumes (Fraco, Médio, Forte) are all learned on the first take; a verse is a combination, not a list | n/a | none | stays free text (Volumes stay in the Class body) |
| `psychic-gift` (Dom) | Esper (`techno-fantasy/esper.ts`) | 9 | Yes (event + effect) | `dons-psiquicos` (NP 5): 1 per Skill Level | TF p. 152 (Atmocinese, Clarividência), p. 153 (7) |
| `therioform` | Mutante (`techno-fantasy/mutante.ts`) | 12 | Yes, with the Genoclepse suggestions | `teriomorfose` (NP 6): 1 per Skill Level | TF p. 156 (5), p. 157 (7) |
| `magiseed` | Floralista (`natural-fantasy/floralista.ts`) | 20 | Yes (effects per filled section) | `cloromancia` (NP 10): 1 per Skill Level ("um tipo diferente") | NF p. 141-147 (2/3/4/3/3/3/2) |
| `garden` | Floralista | none: one abstract garden per Floralista | n/a | none | stays free text |
| `camp-activity` | none (optional rule, `rest-and-travel.ts`, Rule `atividades-de-acampamento`) | 15 (`##` sections of the Rule) | Yes | no Skill: **2 different** per character at creation; the Peculiarity `irmaozao` (NF p. 125) makes it **3** (or "one more" when the table already uses the rule, which is the same 3) | NF p. 130-133 (the page finder hits 130 for Colheita, Porção Dupla and Sono Profundo only because the example names them: read the footer) |
| `arcanum` | Arcanista (`arcanista.ts`) | 9 Livro Básico + 6 Bestiary Vol. I; `atlas-magic.ts` also holds 2 High Fantasy examples (Arcano do Touro; Boudicca, a Lança Rebelde) | Yes (LB full; Vol. I summarized in our translation) | `vincular-e-invocar` (NP 1): **one Arcanum at creation only if the Skill is taken at creation**; every other one comes from the story ("explorando e avançando na história"). Heroic Skill `revelacao` binds one new Arcanum the group invents. **No fixed count** | LB p. 181-183 (3 per page; verify: the seed says "180-183"); Vol. I p. 338-343 (`bestiary-vol-1`); HF p. 70 |
| `vehicle` (Estrutura) | Piloto (`techno-fantasy/piloto.ts`) | 3 (Exoesqueleto, Mecha, Montaria) | Yes | `veiculo-pessoal` (NP 5): exactly 1, chosen once, never changes | TF p. 165 |
| `armor-module` | Piloto | 4 | Yes (Defesa, Def.M, martial) | `veiculo-pessoal`: one pool for all modules, 3 on the first take + 2 per later take = 2 × NP + 1 | TF p. 165 |
| `weapon-module` | Piloto | 17 (incl. Escudo, which counts as a shield) | Yes (accuracy, damage, category, range, notes) | same pool | TF p. 166-167 |
| `support-module` | Piloto | 14 | Yes | same pool | TF p. 168 (Aéreo … Escavação), p. 169 (Interface Rápida … Turbo) |
| `alchemy` / `infusion` / `magitech` | Inventor (`inventor.ts`) | 3 tiers each (básica, avançada, superior). Infusions: 3 + 4 + 2 named infusions inside the tiers; Tecnomagia tiers are Sobreposição Tecnomágica, Magicanhão, Magisferas | Yes | `engenhocas` (NP 5): 1 **tier step** per Skill Level across the three kinds; a tier needs the previous tier of the same kind. Magisferas (tier 3 Tecnomagia) give 3 Spells from Elementalista/Entropista/Espiritualista, +1 at character level 20 and +1 at 40, **not known** | LB p. 208-211 (Infusões on 210, Tecnomagia on 211; verify the Alquimia page) |
| `invocation` | Invocador (`natural-fantasy/invocador.ts`) | 20 (5 Mananciais × Explosão, Praga, 2 others) | Yes (terse table; the book has one line each) | `invocacao` (NP 3): **nothing is picked**: NP 1 gives every Explosão, NP 2 adds every Praga, NP 3 all; the Mananciais are set by the scene | NF p. 156-157 |
| `cookbook` / `ingredient` | Gourmet (`natural-fantasy/gourmet.ts`) | no list: an ingredient's flavor is rolled (d6, 5 flavors + choice) and named by the player; the cookbook's 15 combinations get a rolled d12 effect | n/a | `culinaria`: carries up to 10 + NP × 5 ingredients, starts with 10 if taken at creation (an inventory cap, not a pick count) | stays free text |
| `project` | any Class with the `projects` trait | none: Projects are invented | n/a | none | stays free text |
| `misc` | any | n/a | n/a | none | stays free text |

Also found:

- No Heroic Skill grants extra options of these kinds (checked every `heroic-skills/*.ts`); only `revelacao` adds one invented Arcanum. So `grants.features` lives on Skills only.
- Codex Extra sub-systems that are not in the ADR's kind list stay "Habilidade diversa" (free text): Cavaleiro Mágico's formas mágicas (`magitransformacao`: one per Skill Level, each = motivação + aura + 2 focos; 2 motivações, 4 auras, 7 focos), Carteador's set effects (all known, nothing picked), Forjador de Almas' Pontos de Alma (play state), Astrólogo's constellations (they are Skills). Andarilho's companion is a Creature, out of scope.
- **Total if every list is built: 189 Entries** (17 + 19 + 8 + 7 + 9 + 12 + 20 + 15 + 15 + 3 + 4 + 17 + 14 + 9 + 20), 191 with the two High Fantasy Arcana examples. Today the seed has 1,139 Entries.
- **Slug collisions** (checked by running `slugify` against every seed slug): the Magissemente "Muralha-de-Espinhos" collides with the Heroic Skill `muralha-de-espinhos` (explicit slug `muralha-de-espinhos-magissemente`); the Invocação "Trovão" collides with the Escala "Trovão" if both use the bare name. Every other bare name is free today, but the Piloto modules have bare names such as "Arcano", "Escudo", "Poder" (see Open question 4).
- The Rule `rare-items` side: TF p. 86 rare modules are already `equipment` Entries tagged `módulo`; the basic modules become `feature` Entries. They are different things (owned gear vs. the Piloto's build) and must not be merged.

## Decisions (made here; the product questions are at the end)

1. **Type.** `ENTRY_TYPES` gains `'feature'` right after `'peculiarity'` (so the enum stays in `ENTRY_TYPES` order). Web: slug `caracteristicas`, label "Característica", plural "Características", menu group "Criação de Personagem" (first item, alphabetical).
2. **`details`** = `{ kind, classSlug, tier? }` (ADR 0006 plus `tier` for the Inventor). Kind-specific facts used by a Class table (a dance's duration, an Escala's columns, a module's numbers) live in the seed input and the Entry `body`, not in `details`: the list endpoint sends `details`, and nothing in the Builder reads those facts yet. The Foundry export slice may add fields later.
3. **Class `children` do not include features.** `findClassChildren` stays Skills then Spells; the Class page reaches its features through the generated table (`[[slug]]` cells). The list response grows by about 190 small rows; acceptable.
4. **Tables are generated** by `featureTable()` from the Entries (first column `[[slug]]`, which `EntryBody` renders as a link labelled by the name; the effect column is the Entry's `summary`), the way `transportTable` works. A number or text is edited in the feature file only.
5. **Counting is by pool.** A `FeatureGrant` is one pool: `size = perLevel × NP + (base ?? 0)`, counted over every owned feature whose kind is in `kinds`, typed or linked. Invariant checked by the validator: a kind appears in at most one grant in the whole seed, so features need no `source` field.
6. **Limits:** a kind that some Skill in the data grants is limited by the character's held grants (size 0 and "Adquira o Poder X" when none is held); a kind with Entries that no Skill grants is unlimited (Arcanum, decided: no limit); Atividade de acampamento has the fixed limit 2, or 3 with the Peculiarity `irmaozao` (code, `lib/features.ts`); a kind without Entries keeps the slice 4 free text with no limit.
7. **Nothing is deleted or rewritten.** Over the limit (a lowered Skill Level, a removed Skill or Class) the group shows "Remova N" and disables the add. A saved free-text feature of a kind that now has Entries stays typed and counts; when its normalized name (accents, case and surrounding spaces ignored; the web has no shared helper for this yet, so `featurePools.ts` adds a small one) matches exactly one Entry of its kind, its row offers "Vincular a <nome>", which sets `slug` and keeps the typed description.
8. **Saved data:** `CharacterFeature` is unchanged (`slug` already exists); storage now accepts a `slug` on any kind (Peculiaridade still requires one). File `version` stays 1. A stored name copy shows "Entrada não encontrada: <name>" when the slug is gone, as for Peculiaridade.

## Global Constraints

- PT-BR copy and the books' terms only: "Dança", "Símbolo", "Escala", "Tom", "Dom", "Terioforma", "Magissemente", "Arcano", "Estrutura", "Módulo de armadura/arma/suporte", "Atividade de acampamento", "Poder", "NP". Never invent a Portuguese term; a name the book prints is the Entry name.
- Summaries and bodies in our own words with exact numbers; never paste book text. Every Entry has `page` (printed page of its own `source`) and a non-empty `summary`.
- `src/api/types.ts` mirrors `entry-types.ts` by hand; `lib/features.ts` keeps the labels and adds `'peculiarity'` to the API's `FeatureKind`.
- Web style per CLAUDE.md / DESIGN.md (CSS variables, no `dark:`, no opacity modifiers, `text-meta`/`text-label`, `tap`); no Prettier config in `apps/web` (only `--single-quote --trailing-comma all` on files you created). The dialog keeps slice 4's modal behaviour (focus in, trapped, returned; Escape and Fechar).
- A limit disables the button with a reason the user can read (tooltip or `aria-describedby` text), never hides it.
- Do not run `db:seed` or migrations against Neon by accident: `DATABASE_URL` in `apps/api/.env` overrides the `DB_*` values (CLAUDE.md). Do not edit `apps/api/.env`.
- Parallel batches touch only their own feature file, its spec, its Class file (or `rest-and-travel.ts`), and nothing shared, unless their section says so.

## Review Focus

1. **Enum before seed, seed after the new web.** The API with `'feature'` in `ENTRY_TYPES` must have `FeatureType` migrated before `db:seed` (production has no `synchronize`); the migration is a no-op where dev `synchronize` already added the value, and `down` rebuilds the enum **with** `peculiarity`. The seed must come after the new web is live: no web code calls `?type=feature` (the list filters the index in the browser), but a web bundle from before the type crashes on a seeded database, because `typePath` and `TypeBadge` read `TYPE_INFO['feature']` (reached from `[[danca-…]]` links on a Class page, search rows and header suggestions; there is no error boundary), and tabs still on the old bundle crash after the seed until reloaded. The new web on an unseeded database is harmless.
2. **Saved characters survive.** A slice 4 character with typed "Dança do Anjo" loads, saves and exports unchanged; it counts toward the Dança pool; "Vincular" is offered, never applied by itself; nothing is deleted when a Skill Level drops or a Class is removed. A linked feature round-trips through storage and the JSON file; a Peculiaridade without `slug` still fails the import with the existing copy.
3. **Count rules.** Dança NP 3 → 3; Simbolismo NP 2 → 4; Magicanto NP 1 → 2 with one Escala and one Tom (a second Escala is refused while no Tom is owned and one slot is left); Veículo Pessoal NP 2 → 1 Estrutura and 5 modules; Engenhocas NP 2 → two tier steps, a tier 2 refused without tier 1 of the same kind; Atividades 2 (3 with Irmãozão). Each in `featurePools.test.ts`.
4. **Generated tables and links.** Every option of the Class body is now a `[[slug]]` cell of a generated table; the validator catches a dangling link; the two collisions get explicit slugs; the Entries in a High/Natural/Techno Fantasy Class file get that book's `source` through `inBook()`, while the Bestiary Vol. I and High Fantasy Arcana inside the Livro Básico `arcanista.ts` keep the `source` set on them.
5. **Lists and search.** `/caracteristicas` filters by Tipo, Classe and Livro (comma values in the URL, OR inside, AND between); a camp activity (no Class) drops out when Classe is set; `/caracteristicas/<slug>` of a feature works and a mismatched segment redirects; `/buscar` has the "Característica" chip; the Class page is unchanged apart from its table.

---

## Batch 1: the type, the list page and the Builder, with Danças

One implementer, in task order, committing after each task.

### Task 1.1: API type, migration, helper and validator

**Files:**
- Modify `apps/api/src/entries/entry-types.ts`
- Create `apps/api/src/database/migrations/1794323094000-FeatureType.ts`
- Modify `apps/api/src/database/seed-data/helpers.ts`
- Modify `apps/api/src/database/seed-validation.ts`
- Test `apps/api/src/database/seed-validation.spec.ts`

**Interfaces (`entry-types.ts`):**
```ts
// ENTRY_TYPES: …, 'peculiarity', 'feature', 'spell', …
export const FEATURE_KINDS = ['dance','verse','key','tone','symbol','arcanum','therioform','magiseed','garden','psychic-gift','alchemy','infusion','magitech','project','armor-module','weapon-module','support-module','vehicle','cookbook','ingredient','invocation','camp-activity','misc'] as const;
export type FeatureKind = (typeof FEATURE_KINDS)[number];
/** The Class slug that gives each kind; null = any character; 'projects' = any Class with that trait. */
export const FEATURE_KIND_CLASS: Record<FeatureKind, string | null | 'projects'>;
/** The kinds whose options are tiers (básica, avançada, superior). */
export const TIERED_KINDS: readonly FeatureKind[]; // alchemy, infusion, magitech
export interface FeatureDetails {
  kind: FeatureKind;
  /** Slug of the Class whose sub-system it belongs to; null for a Camp Activity. */
  classSlug: string | null;
  /** Tiered kinds only: 1 básica, 2 avançada, 3 superior. */
  tier?: 1 | 2 | 3;
}
/** One pool of Character Features a Skill gives: perLevel × NP + base, over every kind in `kinds`. */
export interface FeatureGrant {
  kinds: FeatureKind[];
  perLevel: number;            // integer ≥ 0
  base?: number;               // integer ≥ 1
  /** Each of these kinds needs at least one pick (Magicanto: an Escala and a Tom). */
  atLeastOne?: FeatureKind[];
  /** Kinds whose Entries may be owned more than once (Piloto weapon modules). */
  repeatable?: FeatureKind[];
  /** Each pick needs the previous tier of the same kind (Engenhocas). */
  tiered?: true;
}
// Grants gains: features?: FeatureGrant[];
// DetailsByType gains: feature: FeatureDetails;
```
`FEATURE_KIND_CLASS` (check every slug against the seed): dance `dancarino`; verse, key, tone `virtuoso`; symbol `simbolista`; arcanum `arcanista`; therioform `mutante`; magiseed, garden `floralista`; psychic-gift `esper`; alchemy, infusion, magitech `inventor`; project `'projects'`; the four Piloto kinds `piloto`; cookbook, ingredient `gourmet`; invocation `invocador`; camp-activity, misc `null`.

**Migration:** `ALTER TYPE "entries_type_enum" ADD VALUE IF NOT EXISTS 'feature' BEFORE 'spell'`; `down` deletes `type = 'feature'` rows, then rebuilds the enum without `feature` and with every other current value in `ENTRY_TYPES` order (model: `1794323091000-PeculiarityType.ts`).

**Helpers (`helpers.ts`):**
```ts
export interface FeatureInput { name: string; slug?: string; page: number; summary: string; body: string; source?: EntrySource; tier?: 1 | 2 | 3 }
/** A Character Feature of `kind`; `className` null only for kinds that belong to no Class. */
export const feature: (kind: FeatureKind, className: string | null, input: FeatureInput) => Of<'feature'>;
// tags: ['característica', <kind label in PT, e.g. 'dança'>, <class name lowercased>]
/** A Markdown table whose first column links each Entry ([[slug]]); `cells` gives the other columns. */
export const featureTable: <T>(headers: string[], rows: T[], entryOf: (row: T) => Of<'feature'>, cells: (row: T) => string[]) => string;
```
`withGrants` stays as is (it already takes any `Grants`).

**Validator rules (each one a failing test first):**
- `feature`: `kind` in `FEATURE_KINDS`; `classSlug` is `null` exactly when `FEATURE_KIND_CLASS[kind]` is `null`; otherwise it is a `class` Entry and equals `FEATURE_KIND_CLASS[kind]` (for `'projects'`, any Class whose `traits` include `projects`); `tier` present exactly for `TIERED_KINDS`, 1 to 3, and (kind, tier) unique.
- `grants.features` (a `skill` only; on a `heroic-skill` it fails): `kinds` non-empty, each kind has at least one `feature` Entry, and `FEATURE_KIND_CLASS[kind]` is the Skill's `classSlug`; `perLevel` an integer ≥ 0; `base` an integer ≥ 1 when present; `perLevel + (base ?? 0) ≥ 1`; `atLeastOne` and `repeatable` ⊆ `kinds`; `atLeastOne.length ≤ perLevel + (base ?? 0)`; `tiered` only when every kind is in `TIERED_KINDS`; across the whole seed no kind is in two grants.

- [ ] **Step 1:** Write the failing tests in `seed-validation.spec.ts`: the real seed still validates; each rule above rejects a minimal bad entry with a readable message (`<slug>: …`).
- [ ] **Step 2:** `npm run test --workspace @fug/api -- seed-validation`: new tests FAIL.
- [ ] **Step 3:** Implement the types, migration, helpers and rules.
- [ ] **Step 4:** Same command plus `npm run lint --workspace @fug/api` and `npm run build --workspace @fug/api`: PASS.
- [ ] **Step 5:** Commit `feat(api): the feature Entry Type and feature grants`.

### Task 1.2: the 17 Danças

**Files:**
- Create `apps/api/src/database/seed-data/features/dances.ts` (exports `dances: Of<'feature'>[]` and `danceTable: string`)
- Modify `apps/api/src/database/seed-data/classes/high-fantasy/dancarino.ts`
- Create `apps/api/src/database/seed-data/features/dances.spec.ts`

Content: one `feature('dance', 'Dançarino', …)` per dance, names as printed ("Dança do Anjo" … "Dança do Unicórnio"), pages from the survey table, bodies in our own words with the duration line first ("**Duração:** instantânea" or "até o início do seu próximo turno"); the seven elemental dances each state the "escolha um: Resistente ao tipo, ou todo dano dos seus ataques e feitiços vira desse tipo" rule; the Unicórnio keeps +5 from level 20 and +10 from level 40. `dancarino.ts`: the body keeps its intro and the elemental-dance paragraph, and the hand-written table becomes `${danceTable}` (columns Dança, Duração, Efeito, in the book's order); the Skill `Dança` becomes `withGrants(skill(…), { features: [{ kinds: ['dance'], perLevel: 1 }] })`; the exported array ends with `...dances` (so `inBook('high-fantasy', …)` sets their source).

- [ ] **Step 1:** Write `dances.spec.ts` (failing): exactly 17 `feature` Entries of kind `dance` in `seedEntries`, all `source: 'high-fantasy'`, `classSlug: 'dancarino'`, 9 on p. 140 and 8 on p. 141; the `dancarino` body links each of them exactly once; `danca` carries `{ kinds: ['dance'], perLevel: 1 }`; `validateSeed(seedEntries)` is empty.
- [ ] **Step 2:** `npm run test --workspace @fug/api -- dances`: FAIL.
- [ ] **Step 3:** Write the data.
- [ ] **Step 4:** `npm run test --workspace @fug/api` and lint: PASS.
- [ ] **Step 5:** Commit `feat(api): Danças as feature Entries, granted by the Poder Dança`.

### Task 1.3: the type on the web (list, entry page, menu, search)

**Files:** `apps/web/src/api/types.ts` (mirror Task 1.1), `lib/features.ts` (`FeatureKind` = the API's plus `'peculiarity'`; `FEATURE_KINDS` labels unchanged), `lib/entryTypes.ts` (`TYPE_INFO.feature`, `BROWSE_TYPES` after `peculiarity`), `components/Sidebar.tsx` ("Características", first in "Criação de Personagem"; a `react-icons/gi` icon not used elsewhere in the menu), `pages/Search.tsx` (`FILTERS`), `pages/Home.tsx` (`TYPE_HINTS.feature`), `lib/listFilters.ts` (`ROWS.feature`: Tipo, `param: 'tipo'`, labels and order from `FEATURE_KINDS`; `classRow('Classe', …)` giving `[]` for a null `classSlug`; `bookRow`), `lib/statCells.tsx` (`case 'feature'`: "Tipo" = kind label, "Classe" = `classLink` when present, "Nível" = "básica/avançada/superior" when `tier`), `components/ResultRow.tsx` (the class name, as for Skills), `test/fixtures.ts` (two dances and the `danca` grant in the default list, so `/caracteristicas` has rows).

- [ ] **Step 1:** Failing tests: `App.test.tsx` (`/caracteristicas` lists the fixture dances; `/caracteristicas?tipo=dance` keeps them; `/feiticos/<a dance slug>` redirects to `/caracteristicas/<slug>`; the menu link exists); `listFilters.test.ts` (Tipo, Classe, Livro rows; a null-class row drops out under Classe); `statCells.test.tsx` (the three cells).
- [ ] **Step 2:** `npm run test --workspace @fug/web -- src/App.test.tsx src/lib/listFilters.test.ts src/lib/statCells.test.tsx`: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm run test --workspace @fug/web`, `npm run lint`, `npm run build --workspace @fug/web`: PASS.
- [ ] **Step 5:** Commit `feat(web): the Características list and entry pages`.

### Task 1.4: counts and picking in the Builder

**Files:**
- Create `apps/web/src/lib/character/featurePools.ts`, test `featurePools.test.ts`
- Modify `apps/web/src/lib/features.ts` (`campActivityLimit(ch: Character): number` = 2, or 3 when a feature has `slug === 'irmaozao'`)
- Modify `apps/web/src/lib/character/storage.ts` (+ `storage.test.ts`), `markdown.test.ts`
- Modify `apps/web/src/components/character/FeatureDialog.tsx`, `FeaturesTab.tsx`, test `FeaturesTab.test.tsx`; `test/fixtures.ts` (behind `builder: true`: a Dançarino with `danca` NP 10 + grant, 3 dances; a Virtuoso-like Skill with `{ kinds: ['key','tone'], perLevel: 1, base: 1, atLeastOne: ['key','tone'] }` and two Escalas, one Tom; the Peculiarity `irmaozao`; two camp activities)

**Interfaces (`featurePools.ts`, pure; `Lookup` from `spells.ts`):**
```ts
export interface FeaturePool {
  source: string; label: string;       // granting Skill slug and name; 'camp-activity' / "Atividades de acampamento" for the fixed pool
  kinds: FeatureKind[]; grant: FeatureGrant | null;
  size: number; count: number; over: number;   // over = max(0, count − size)
  missing: FeatureKind[];              // atLeastOne kinds not yet owned
}
featurePools(ch: Character, lookup: Lookup, entries: EntrySummary[]): FeaturePool[]  // held Skills' grants in class order, then camp activities when that kind has Entries; a granted-in-data kind with no held grant → a size 0 pool
poolOf(kind: FeatureKind, pools: FeaturePool[]): FeaturePool | null                   // null = no limit
kindsWithEntries(entries: EntrySummary[]): Set<FeatureKind>
featureCandidates(ch: Character, kind: FeatureKind, entries: EntrySummary[], pool: FeaturePool | null): EntrySummary[] // the kind's Entries by name; minus owned unless `repeatable`; tier t needs t − 1 of the same kind
canAddFeature(ch: Character, kind: FeatureKind, entry: EntrySummary | null, pool: FeaturePool | null): { ok: true } | { ok: false; reason: string } // null = typed; a full pool, a duplicate, a missing tier, or the last free slots reserved for `missing` kinds
suggestedEntry(feature: CharacterFeature, entries: EntrySummary[]): EntrySummary | null // typed feature whose normalized name matches exactly one Entry of its kind
```

**UI:** dialog step 1: each kind button shows "(N restantes)" when its pool exists, and is disabled at 0 with the reason under the buttons (as the Peculiaridade note does). Step 2 for a kind with Entries: a select "Escolha uma dança" of `featureCandidates`, the chosen Entry's summary and a link to it, "Adicionar" disabled by `canAddFeature` with its reason; plus "Escrever outra" (decided: every kind) that shows the slice 4 Nome / Descrição form, counted the same way. Kinds without Entries: slice 4 unchanged. Tab: each group heading "Dança · 2 de 3"; "Remova N" when `over`; "Escolha também: Tom" when `missing` and the pool is full; a linked row links to its Entry and shows the stored description or the Entry summary; a typed row with `suggestedEntry` shows "Vincular a <nome>".

- [ ] **Step 1:** Failing tests. `featurePools.test.ts` (inline lookups): Review Focus 3 cases (all of them, with inline grants for the kinds that have no data yet); typed features count; Skill Level lowered → `over` 1, picks kept; Class removed → size 0 pool, `over` = count. `storage.test.ts`: Review Focus 2 (slice 4 typed dance loads unchanged; a linked dance round-trips; Peculiaridade without slug still fails). `markdown.test.ts`: `- **Dança:** Dança do Anjo` for a linked dance. `FeaturesTab.test.tsx`: Dançarino NP 1 adds one dance from the list, then the kind shows "(0 restantes)" and is disabled; the Magicanto-like pool refuses a second Escala before a Tom; "Vincular" links a typed "danca do anjo"; a third camp activity is refused, allowed after picking Irmãozão; slice 4 tests still pass.
- [ ] **Step 2:** `npm run test --workspace @fug/web -- src/lib/character src/components/character/FeaturesTab.test.tsx`: FAIL.
- [ ] **Step 3:** Implement.
- [ ] **Step 4:** `npm run test`, `npm run lint`, `npm run build`: PASS.
- [ ] **Step 5:** Commit `feat(web): Character Builder counts and picks Features from their Entries`.

### Task 1.5: docs and rollout

- [ ] Update `CLAUDE.md` (Architecture: the `feature` type and route; Content: the `features/` folder, generated tables, explicit slugs; Builder Features: pools, "Vincular", limits; rollout below), `GLOSSARY.md` (Character Feature: it is an Entry; **Feature Grant**: how many Features of some kinds a Skill gives, "N restantes"), `docs/adr/0006-character-features-as-entries.md` (the `grants` example becomes `{ features: [{ kinds: ['dance'], perLevel: 1 }] }`, and `details` mentions `tier`).
- [ ] `npm run test`, `npm run lint`, `npm run build`: PASS. Commit `docs: feature Entries in CLAUDE.md, the glossary and ADR 0006` (the message says: run the migration, then `db:seed`, on every database).

**Rollout (every database: local Docker and Neon):** deploy the new web and API code → `npm run build --workspace @fug/api` → `npm run migration:run --workspace @fug/api` → `npm run db:seed` (last, once the new web is live; see Review Focus 1). Later batches need `db:seed` only.

---

## Batch 2: data-only kinds (parallel, after Batch 1 is merged)

Each item is one implementer. Files: `seed-data/features/<kind>.ts` + `<kind>.spec.ts` (new), the Class file (table → generated, grant on the Skill, `...entries` appended). No web change, no migration; `db:seed` on every database afterwards. Acceptance for every item: the pinned-count spec below passes; `validateSeed` is empty; the Class page shows the generated table with working links; the Builder offers the list and counts per Batch 1 (a manual check on one character).

- **2A Símbolos** (`simbolista.ts`): 19 Entries named as printed ("Símbolo das Amarras" … "Símbolo da Vingança"), HF p. 145/146/147 = 7/6/6. Bodies re-read from the book (the seed table is condensed). `simbolismo`: `{ kinds: ['symbol'], perLevel: 2 }`. The "Regras dos símbolos" section stays in the Class body. Spec: 19, `high-fantasy`, the page split, the grant.
- **2B Escalas e Tons** (`virtuoso.ts`): 8 `key` (p. 150) and 7 `tone` (Animado, Mórbido p. 150; the rest p. 151). Names as decided: "Escala da <nome>", "Tom <nome>". Two generated tables (Escala | Tipo | Condição | Atributo | Recuperação; Tom | Efeito); Volumes stay hand-written in the body (nothing to pick). `magicanto`: `{ kinds: ['key','tone'], perLevel: 1, base: 1, atLeastOne: ['key','tone'] }`. Spec: 8 + 7, the grant. The Trovão collision is avoided by the names chosen.
- **2C Dons** (`esper.ts`): 9 `psychic-gift`, TF p. 152 (Atmocinese, Clarividência) and 153 (7). Table Dom | Evento | Efeito. `dons-psiquicos`: `{ kinds: ['psychic-gift'], perLevel: 1 }`. Spec: 9, `techno-fantasy`.
- **2D Terioformas** (`mutante.ts`): 12 `therioform`, TF p. 156 (Anfíbia … Neurofagoida) and 157 (7); each body keeps its Genoclepse suggestion. `teriomorfose`: `{ kinds: ['therioform'], perLevel: 1 }`. Spec: 12.
- **2E Magissementes** (`floralista.ts`): 20 `magiseed`, NF p. 141-147 (2/3/4/3/3/3/2); explicit slug `muralha-de-espinhos-magissemente`. The garden, germination clock and effect rules stay in the Class body; the list becomes a generated table (Magissemente | Efeitos, summary per seed) or a generated list of links. `cloromancia`: `{ kinds: ['magiseed'], perLevel: 1 }`. Spec: 20, the explicit slug.
- **2F Atividades de acampamento** (`rest-and-travel.ts`): 15 `camp-activity` with `classSlug: null`, NF p. 130-133 (read each footer), inside the existing `inBook('natural-fantasy', …)`. The Rule's 15 `##` sections become a generated table (Atividade | Alvo | Efeito) linking the Entries; nothing links to those anchors today (checked: only `/regras/atividades-de-acampamento` itself). No grant (the limit is code from Batch 1). Spec: 15, `natural-fantasy`, null class, the Rule links each once.

## Batch 3: kinds with special rules (after Batch 1; 3A and 3D in parallel with either 3B or 3C; 3C touches shared web files, see below)

- **3A Arcanos** (`arcanista.ts`): 15 `arcanum` (9 Livro Básico p. 181-183, verify; 6 Bestiary Vol. I p. 338-343 with `source: 'bestiary-vol-1'` and the English name in the body, per ADR 0004), plus 2 High Fantasy examples (p. 70, from `atlas-magic.ts`, `source: 'high-fantasy'`). Each body has Domínios, Fundir, Dispensar; the Class body keeps the rules sections and the Vol. I introduction and gets a generated list. No grant (decided: no limit). Acceptance: spec pins 15 (17 with the examples) and their sources; `atlas-magic.ts` links the examples instead of repeating them; `revelacao`'s invented Arcanum is a typed Arcano (fallback).
- **3B Piloto** (`piloto.ts`): 3 `vehicle` (p. 165), 4 `armor-module` (p. 165), 17 `weapon-module` (p. 166-167), 14 `support-module` (p. 168-169) = 38. Tables generated with the numbers from the seed input (Defesa/Def.M/marcial; Precisão/Dano/Categoria/Alcance/Observação; support list), stats not in `details`. `veiculo-pessoal`: `features: [{ kinds: ['vehicle'], perLevel: 0, base: 1 }, { kinds: ['armor-module','weapon-module','support-module'], perLevel: 2, base: 1, repeatable: [...] }]` (decided: weapon modules may repeat). The "Exemplos de veículos pessoais" table stays hand-written. Acceptance: spec pins 3/4/17/14 and the grants; at NP 2 the Builder allows 1 Estrutura and 5 modules; a rare module (`equipment`, tag `módulo`) is untouched.
- **3C Inventor** (`inventor.ts`): 9 tiered Entries (Alquimia básica/avançada/superior; Infusões básicas/avançadas/superiores, each listing its infusions; Tecnomagia: Sobreposição Tecnomágica, Magicanhão, Magisferas as tiers 1-3), LB p. 208-211 (verify). `engenhocas`: `{ kinds: ['alchemy','infusion','magitech'], perLevel: 1, tiered: true }`. **Magisferas** need a Spell grant on a feature Entry: `FeatureDetails.grants?: { spells: SkillSpellGrant }` and `SkillSpellGrant.atLevels?: number[]` (one more Spell at each character level listed: `[20, 40]`), here `{ lists: ['elementalista','entropista','espiritualista'], perLevel: 0, base: 3, atLevels: [20, 40], known: false }`; the validator allows `perLevel: 0` only with `base`; `spellGroups` adds a group for an owned feature with `grants.spells`; `GRANTING_SKILLS` in `SpellsTab.tsx` names Magisferas. Shared files touched: `entry-types.ts`, `api/types.ts`, `lib/character/spells.ts`, `SpellsTab.tsx`: no other batch may edit them at the same time. Acceptance: spec pins 9 and the tiers; a character with Engenhocas NP 3 can take Tecnomagia 1-2-3 and then gets "Magisferas · 0 de 3 feitiços" (4 at level 20); the magisfera Spells are not known (a Heroic requirement stays unmet).
- **3D Invocações** (`invocador.ts`): 20 `invocation` Entries, NF p. 156-157 (Ar and Terra p. 156, Fogo, Raio and Água p. 157; verify), names as printed, each with its Manancial and access (Explosão NP 1, Praga NP 2, the others NP 3) in the body, generated table by Manancial. Nothing is picked: the Características tab lists, read-only, the invocations the character's Invocação NP opens (like "Feitiços supremos"), and the dialog no longer offers "Invocação" as a typed kind. This touches `FeaturesTab.tsx` and `featurePools.ts`: not in parallel with another batch that edits them.
- **3E Gourmet** (`natural-fantasy/gourmet.ts`, NF p. 149 and the Class's tables, verify pages): both Gourmet kinds are picked from lists.
  - **Ingredientes:** the player picks the flavor (Amargo, Salgado, Azedo, Doce, Umami; the d6's sixth face is "sua escolha"), may name it, and sets a quantity. Flavors are a constant in `lib/features.ts`, not Entries. Culinária lets a character carry 10 + NP × 5 ingredients: show the total against it and warn above it. Buying (10 z random, 20 z chosen) stays outside the Builder.
  - **Receitas:** one `cookbook` Entry per row of the d12 effect table (12), with `details.choice?: 'condition' | 'damage-type' | 'attribute'`. In the Builder a recipe is a pair of flavors (15 pairs, repeats allowed), one effect and its choice. A pair is recorded once, and two recipes may not have the same effect with the same choice. Damage choices are fogo, gelo, raio, terra, veneno. The seed text lists "furioso" among the conditions where the Rule "Condições" says "Enfurecido": check which word the Atlas prints before writing the choice list.
  - `CharacterFeature` gains optional `flavors`, `choice` and `quantity`; storage keeps older typed recipes and ingredients as they are. Markdown shows "Doce + Umami: <effect> (<choice>)" and "Ingrediente <flavor> ×N".
  - Shared files touched: `entry-types.ts`, `api/types.ts`, `lib/features.ts`, `lib/character/model.ts`, `storage.ts`, `markdown.ts`, `FeatureDialog.tsx`, `FeaturesTab.tsx`: not in parallel with another batch that edits them.
  - Acceptance: spec pins 12 effects; a pair already recorded cannot be recorded again; an identical effect and choice is refused; the ingredient total warns above 10 + NP × 5; a recipe saved as typed text before this batch still loads.

## Stays free text (no Entries in this slice)

`verse`, `garden`, `project`, `misc`, and every Codex Extra sub-system outside the ADR kinds (formas mágicas, conjuntos, Pontos de Alma). The dialog keeps the slice 4 form and the link to the Class section for them.

---

## Decisions (user, 2026-12-08)

1. **Invocações:** build the 20 Entries, shown read-only by NP (Batch 3D); nothing is picked.
2. **"Escrever outra":** offered for every kind that has Entries, counted in the same pool.
3. **Arcanos:** no limit, with the info line "Um Arcano na criação; os outros vêm da história"; include the two High Fantasy examples (17 Arcana).
4. **Names:** "Escala da Chama", "Tom Agitado"; modules keep the printed name with `modulo-<name>` slugs.
5. **Repeated modules:** weapon modules only.
6. **Gourmet:** recipes and ingredients are selected from lists, not typed (Batch 3E). This replaces the recommendation to keep them as free text.

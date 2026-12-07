# Character Builder, slice 1.5 (cards and tabs) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the editor's side panel with three cards above the tabs (identity and resources; Attributes; Affinities), add the Visão geral and Laços tabs, move the export buttons to the page header, add EXP, Pontos de Fabula, zênites, current PV/PM/PI and Affinities to the character, and make a Class's free benefits arrive when the Class is added.

**Architecture:** Model and rule changes stay in the pure `apps/web/src/lib/character/` modules (with storage defaults so slice 1 data still loads); the UI swaps `CharacterPanel` for `components/character/cards/*` and adds two tab panels. No API change.

**Tech Stack:** React 18, TypeScript, react-router-dom 6, Tailwind, react-icons (game-icons), Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-07-character-builder-design.md` (section "Slice 1.5 (cards and tabs): decisions"). Slice 1 is on branch `feat/character-builder`; build on it.

## Global Constraints

- PT-BR copy, book terms: "EXP", "Pontos de Fabula", "zênites" (shown "z"), "PV", "PM", "PI", "Crise", "Defesa", "Def.M", "Iniciativa", "DES", "AST", "VIG", "VON", "Afinidades", "Laços", "Traços" (Identidade, Tema, Origem).
- Defaults: EXP 0, Pontos de Fabula 3, zênites 0, current PV/PM/PI = maximum (stored as `null` = full).
- Affinity codes shown: `–`, `RS` (Resistente), `IM` (Imune), `AB` (Absorve), `VU` (Vulnerável); the nine damage types in `DAMAGE_ORDER` order with `DAMAGE_LABEL` names (`lib/creatures.ts`).
- Free benefits apply to every Class in the character, whatever its level, and disappear when it is removed.
- Tabs: Visão geral (default, `?aba=` absent) · Classes e Poderes (`?aba=classes`) · Laços (`?aba=lacos`). Later slices insert Feitiços, Características, Equipamento before Laços.
- Cards are not sticky. Below `lg`, a thin strip with "Nv · PV a/b · PM a/b · PI a/b" is pinned at the top only while Card 1 is out of view.
- Styling per DESIGN.md / CLAUDE.md: CSS-variable colors (`--hp`, `--mp` already exist), no `dark:`, no opacity modifiers, `text-meta`/`text-label`, `tap`; only `npx prettier --single-quote --trailing-comma all --write` on web files you created.
- Nothing the Reader built is deleted automatically; saved data from slice 1 loads with defaults; file `version` stays 1.

## Review Focus

1. **Maximum PV drops below the current PV** (a Class with `hp` removed, or VIG lowered): current shows clamped to the new maximum; the stored value is not rewritten until the player edits it. Test in Task 1.
2. **Removing a "PV or PM" Class after choosing**: its +5 disappears with it; re-adding asks again. Test in Task 1 (lib) and Task 4 (UI).
3. **A slice 1 character (no `exp`, `fabulaPoints`, `zenit`, `current`, `affinities`)** from storage or a file: loads with the defaults and saves. Test in Task 1.
4. **Typing an empty or negative value in EXP, zênites, Pontos de Fabula or a current value**: the last valid value is kept; negatives are refused; current is capped at the maximum. Test in Task 2.
5. **`IntersectionObserver` missing** (old browser, jsdom): the editor renders without the pinned strip and without errors. Test in Task 3.

---

### Task 1: Model, benefits on add, storage and Markdown

**Files:**
- Modify: `apps/web/src/lib/character/model.ts`, `levels.ts`, `stats.ts`, `storage.ts`, `markdown.ts` (and their tests)

**Interfaces:**
- Produces (`model.ts`):
  ```ts
  export type AffinityCode = 'RS' | 'IM' | 'AB' | 'VU';
  // Character gains:
  exp: number;                 // ≥ 0, default 0
  fabulaPoints: number;        // ≥ 0, default 3
  zenit: number;               // ≥ 0, default 0
  current: { pv: number | null; pm: number | null; pi: number | null }; // null = full
  affinities: Partial<Record<DamageType, AffinityCode>>;               // absent = none
  ```
  (`DamageType` from `api/types.ts`.)
- Produces (`levels.ts`): `addClass(ch, cls: EntryRef, benefit: 'hp' | 'mp' | null = null): Character` (stores `benefit`).
- Produces (`stats.ts`): `classBenefits` counts every Class regardless of level; `currentValue(ch: Character, stat: 'pv' | 'pm' | 'pi', stats: Stats): number` (stored value clamped to 0..max, or max when null); `inCrisis(ch, stats): boolean` (current PV ≤ crise).
- Produces (`markdown.ts`): after the numbers line, a line `EXP 12 · Pontos de Fabula 3 · 150 z`; the numbers line shows current/max as `PV 32/45`; after it, when any Affinity is set, `**Afinidades:** RS fogo · VU gelo` (in `DAMAGE_ORDER`). The rest of the layout is unchanged.

- [ ] **Step 1: Write the failing tests**:
  - `classBenefits` gives +5 PV for a Guardião at level 0; removing it removes the bonus. Review Focus 2: Dançarino added with `benefit: 'mp'` → PM +5; removed → gone; re-added with no benefit → `pending`.
  - Review Focus 1: `current.pv = 50`, maximum 45 → `currentValue` 45; stored value unchanged.
  - `inCrisis` true at current PV 22 with max 45, false at 23.
  - `newCharacter` defaults (EXP 0, Pontos de Fabula 3, zênites 0, current all null, affinities `{}`).
  - Review Focus 3: a stored slice 1 record and `parseFile` of a slice 1 export load with those defaults; an Affinity code outside the four, a negative EXP, or a damage type key outside the nine fails the import with the existing copy.
  - Markdown: the updated exact text for the slice 1 sample plus EXP 12, 150 z, PV current 32, and Affinities `{ fire: 'RS', ice: 'VU' }`.
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/lib/character` — new tests FAIL.
- [ ] **Step 3: Implement** the changes above (update the existing tests that pinned "level ≥ 1" for benefits).
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(web): character resources, Affinities, and free benefits on adding a Class`

---

### Task 2: The three cards

**Files:**
- Create: `apps/web/src/lib/damageIcons.ts` (`DAMAGE_ICON: Record<DamageType, IconType>` from `react-icons/gi`: físico a sword, ar a whirlwind, raio a lightning bolt, trevas a dark moon or skull, terra a rock, fogo a flame, gelo a snowflake, luz a sun, veneno a poison flask — check each export exists in `node_modules/react-icons/gi/index.d.ts` and name the chosen ones in the report; `CRISIS_ICON` a broken heart)
- Create: `apps/web/src/components/character/cards/IdentityCard.tsx` (Card 1: Nome, Pronomes, Nv (the level input from slice 1, with its NaN guard), EXP, PV/PM/PI as current input + "/ max" (current input `max` = maximum; PV and PM chips use `data-tone="hp"`/`"mp"` like `StatBar`), the Crise icon with `title="Em Crise"` and `aria-label="Em Crise"` beside PV when `inCrisis`, zênites, Pontos de Fabula, Defesa, Def.M, Iniciativa; the "+5 PV ou PM" choice for any pending Class stays here as in the panel)
- Create: `apps/web/src/components/character/cards/AttributesCard.tsx` (Card 2: the four current dice large; an "Editar" toggle (`aria-expanded`) reveals the existing `AttributesFields` (base set warning and 20/40 raises))
- Create: `apps/web/src/components/character/cards/AffinitiesCard.tsx` (Card 3: nine cells, each the icon with `title` = damage name and a `select` of –, RS, IM, AB, VU whose accessible name is the damage name; the cell's `aria-label` reads "fogo: Resistente" when set)
- Modify: `apps/web/src/components/character/NumberInput.tsx` if it needs a `min`/`max` (keep the last valid value; refuse negatives)
- Test: `apps/web/src/components/character/cards/Cards.test.tsx`

- [ ] **Step 1: Write the failing tests** (render each card with a character and an `update` spy, or through `renderAt` + `mockApi({ builder: true })`):
  - Card 1 shows "PV 45 / 45", edits current PV to 20 → stored 20 and the Crise icon (name "Em Crise") appears; 23 → no icon.
  - Review Focus 4: empty or "-5" in EXP keeps the last value; current PV 99 is capped at the maximum.
  - Card 2 shows "DES d8"…; "Editar" reveals the base-set selects; a level 20 raise on VIG shows VIG d10.
  - Card 3: choosing RS for fogo stores `{ fire: 'RS' }` and the cell is named "fogo: Resistente"; choosing – removes the key.
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/components/character/cards` — FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(web): identity, Attributes and Affinities cards for the Character Builder`

---

### Task 3: Layout, tabs, page header and the phone strip

**Files:**
- Modify: `apps/web/src/pages/CharacterBuilderPages.tsx` (editor: header with the name heading, then Copiar Markdown and Exportar arquivo and the save/deleted notices; the three cards in a responsive grid (`lg:` three columns, stacked below); the tabs below; the pinned strip)
- Create: `apps/web/src/components/character/PinnedStrip.tsx` (below `lg` only; shown when an `IntersectionObserver` on Card 1 reports it out of view; text "Nv 5 · PV 45/45 · PM 45/45 · PI 6/6"; renders nothing when `IntersectionObserver` is undefined)
- Modify: `apps/web/src/components/character/tabs.ts` (`TABS`: `geral` "Visão geral" (default), `classes` "Classes e Poderes", `lacos` "Laços")
- Create: `apps/web/src/components/character/OverviewTab.tsx` (the Traits fields (Identidade, Tema, Origem); `AdjustmentsFields`; a summary list: "Classes: Guardião 3 · Elementalista 2" and "Poderes Heroicos: N", each linking to `?aba=classes`)
- Create: `apps/web/src/components/character/BondsTab.tsx` (wraps the existing `BondsFields`, open, no disclosure)
- Delete: `apps/web/src/components/character/CharacterPanel.tsx` (move what still lives only there — the export and file-name helpers — into the page header or a small `components/character/ExportButtons.tsx`)
- Modify: `apps/web/src/components/character/CharacterEditor.test.tsx` (replace panel/strip tests: the sticky-aside test goes; tests that read numbers from the panel read Card 1)
- Modify: `apps/web/src/test/setup.ts` only if needed (do not add a global `IntersectionObserver` stub; Review Focus 5 relies on its absence by default)
- Test: `CharacterEditor.test.tsx` (and `pages/CharacterBuilder.test.tsx` if it names the panel)

- [ ] **Step 1: Write the failing tests**:
  - The editor opens on "Visão geral" (selected tab); the Traits fields are there and save; the summary shows "Classes: Elementalista 2" and its link opens `?aba=classes`.
  - `?aba=lacos` shows the Laços form; adding a Laço saves it.
  - Copiar Markdown and Exportar arquivo are in the page header (before the cards in DOM order).
  - No element with the accessible name "Ficha do personagem" remains (the old aside).
  - Review Focus 5: with `IntersectionObserver` undefined the editor renders and no strip is present; with a stubbed observer that reports Card 1 out of view, the strip shows "PV 45/45".
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/components/character src/pages/CharacterBuilder.test.tsx` — FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** `npm run test --workspace @fug/web`, `npm run lint`, `npm run build --workspace @fug/web` — PASS.
- [ ] **Step 5: Commit** `feat(web): cards above the tabs, Visão geral and Laços tabs in the Character Builder`

---

### Task 4: Choosing PV or PM when adding a Class, and docs

**Files:**
- Modify: `apps/web/src/components/character/ClassesTab.tsx` (when the selected Class has `hpOrMp`, the add form shows a radio group "Benefício inicial: +5 PV / +5 PM" and "Adicionar classe" stays disabled until one is chosen; the add passes it to `addClass`)
- Modify: `apps/web/src/components/character/ClassCard.tsx` (show the chosen benefit; keep a way to change it)
- Modify: `CLAUDE.md` (Character Builder bullet: cards replace the panel; tabs Visão geral/Classes e Poderes/Laços; benefits on add; new fields and defaults; damage icons in `lib/damageIcons.ts`)
- Test: `CharacterEditor.test.tsx`

- [ ] **Step 1: Write the failing tests**: selecting Dançarino shows the radio group and a disabled add; choosing "+5 PM" enables it; after adding, Card 1 PM is 50 with no Skill taken; Review Focus 2 in the UI: removing Dançarino brings PM back to 45, and adding it again asks again.
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/components/character` — FAIL.
- [ ] **Step 3: Implement** and edit CLAUDE.md.
- [ ] **Step 4: Run** `npm run test`, `npm run lint`, `npm run build` — PASS.
- [ ] **Step 5: Commit** `feat(web): pick PV or PM when adding the Class; docs for the cards and tabs`

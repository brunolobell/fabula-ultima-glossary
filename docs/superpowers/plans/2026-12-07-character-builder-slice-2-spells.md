# Character Builder, slice 2 (Spells) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "Feitiços" tab in the Criador de Personagem where the player picks the Spells their Skills and Heroic Skills grant, with the count left for each, known Spells counting for Heroic Skill requirements, and the Spells in the saved file and the Markdown copy.

**Architecture:** The seed gains a typed `grants` on Skill and Heroic Skill `details` (data, validated). The web derives one *Spell group* per granting Skill or Heroic Skill from the character and the entry index (`lib/character/spells.ts`, pure), stores picks on the character (`Character.spells`), and the new tab renders the groups. List responses already carry `details`, so no new request is needed.

**Tech Stack:** React 18, TypeScript, react-router-dom 6, TanStack Query, Tailwind, Vitest + Testing Library; NestJS seed + Jest.

**Spec:** `docs/superpowers/specs/2026-12-07-character-builder-design.md` (section "Slice 2 (Spells): decisions"). Slices 1 and 1.5 are on branch `feat/character-builder`; build on them.

## Global Constraints

- PT-BR copy, book terms: "Feitiço(s)", "Poder", "Poder Heroico", "PM", "Alvo", "Duração", "ofensivo", "NP".
- Tab order (after slice 1.5): **Visão geral · Classes e Poderes · Feitiços · Laços** (`?aba=feiticos`). The Visão geral summary gains a line "Feitiços: N" (known + imbued, plus supreme) linking to the tab.
- Slice 1.5 (`docs/superpowers/plans/2026-12-07-character-builder-slice-1-5-cards.md`) runs first; build on it.
- Granting data (exact):
  | Entry (slug) | grants.spells |
  | --- | --- |
  | `magia-elemental` | lists `['elementalista']`, perLevel 1, known |
  | `magia-entropica` | lists `['entropista']`, perLevel 1, known |
  | `magia-espiritual` | lists `['espiritualista']`, perLevel 1, known |
  | `imitacao-magica` | lists `[]` (typed in), perLevel 1, base 2, known |
  | `forjar-feitico` | lists `['elementalista']`, perLevel 1, offensiveOnly, not known |
  | `feiticos-extras` (Heroic) | lists `['elementalista','entropista','espiritualista']`, perLevel 2 (per take), sameList, known |
  | `dominio-quimerico` (Heroic) | `spellLimit: { skill: 'imitacao-magica', perTake: 2 }` |
  | `cometa`, `esperanca`, `vulcao` (Heroic) | `supremeSpell: { classSlug }` = entropista, espiritualista, elementalista |
  Verify each slug against the seed before writing it; if a slug differs, use the real one and say so.
- Limits disable the add button; nothing is deleted automatically ("Remova N feitiços" when over).
- Same-list rule: allowed while Σ over lists ⌈picks from that list ÷ 2⌉ ≤ takes.
- Saved data: `Character.spells` defaults to `[]`; file `FILE_VERSION` stays 1.
- `apps/web/src/api/types.ts` mirrors `apps/api/src/entries/entry-types.ts`. Web styling and Prettier rules as in CLAUDE.md (no `dark:`, no opacity modifiers, `text-meta`/`text-label`, `tap`; only `npx prettier --single-quote --trailing-comma all --write` on web files you created).

## Review Focus

1. **A Skill Level lowered below the Spells picked** (Magia Elemental 3 → 2 with 3 Spells): the group shows "Remova 1 feitiço", the add is disabled, all 3 stay. Test in Task 2.
2. **The granting Skill removed entirely**: its Spells move to "Feitiços sem Poder" with remove buttons; they no longer count as known for Heroic requirements. Test in Task 2 (lib) and Task 4 (UI).
3. **A slice 1 character (no `spells` field) loaded from storage or a file**: it opens with no Spells and saves normally. Test in Task 3.
4. **The same Spell picked through two different groups** (Magia Elemental and Feitiços Extras both offer Elementalista): blocked in the second group as already known; Forjar Feitiço (not known) may repeat a known Spell. Test in Task 2.
5. **A typed Imitação Mágica Spell with empty name or PM**: the add button stays disabled until name, PM, target and duration are filled. Test in Task 4.

---

### Task 1: `grants` data on Skills and Heroic Skills

**Files:**
- Modify: `apps/api/src/entries/entry-types.ts` (types below on `SkillDetails` and `HeroicSkillDetails`)
- Modify: `apps/api/src/database/seed-data/helpers.ts` (`withGrants(entry, grants)` returning the entry with `details.grants` set; works for `skill()` and `heroicSkill()` results)
- Modify: `classes/elementalista.ts`, `classes/entropista.ts`, `classes/espiritualista.ts`, `classes/quimerista.ts`, `classes/codex-extra/forjador-de-almas.ts`, `heroic-skills/livro-basico.ts` (under `apps/api/src/database/seed-data/`)
- Modify: `apps/api/src/database/seed-validation.ts` (skill and heroic-skill branches)
- Modify: `apps/web/src/api/types.ts`
- Test: `apps/api/src/database/seed-validation.spec.ts`

**Interfaces:**
- Produces:
  ```ts
  export interface SpellGrant {
    /** Class slugs whose Spell Entries can be picked; empty = the player types the Spell in (Imitação Mágica). */
    lists: string[];
    /** Spells per Skill Level (per take for a Heroic Skill). */
    perLevel: number;
    /** Spells on top of perLevel × level (Imitação Mágica: 2). */
    base?: number;
    /** Only offensive Spells (Forjar Feitiço). */
    offensiveOnly?: true;
    /** Each take's Spells come from one list (Feitiços Extras). */
    sameList?: true;
    /** Whether these count as Spells the character knows (Heroic requirements). */
    known: boolean;
  }
  export interface Grants {
    spells?: SpellGrant;
    /** A Heroic Skill that raises another Skill's Spell limit (Domínio Quimérico). */
    spellLimit?: { skill: string; perTake: number };
    /** A Heroic Skill that is itself a supreme Spell of a Class (Cometa, Esperança, Vulcão). */
    supremeSpell?: { classSlug: string };
  }
  // SkillDetails.grants?: Grants; HeroicSkillDetails.grants?: Grants
  ```

- [ ] **Step 1: Write the failing tests**: (a) the real seed validates and exactly the slugs of the Global Constraints table carry `grants`, with those values; (b) the validator rejects: a `lists` slug that is not a Class with at least one Spell Entry; `perLevel` not a positive integer; `sameList` with fewer than 2 lists; `spellLimit.skill` that is not a Skill whose grant has `lists: []`; `supremeSpell.classSlug` that is not a Class; `grants.spells` with `known` not boolean.
- [ ] **Step 2: Run** `npm run test --workspace @fug/api -- seed-validation` — new tests FAIL.
- [ ] **Step 3: Implement** the types (doc comments as above), `withGrants`, the data, and the validator rules.
- [ ] **Step 4: Run** the same + `npm run lint` — PASS.
- [ ] **Step 5: Commit** `feat(api): say which Skills and Heroic Skills grant Spells`

---

### Task 2: Spell groups and picks (pure)

**Files:**
- Modify: `apps/web/src/lib/character/model.ts` (`Character.spells`, `newCharacter` → `spells: []`)
- Create: `apps/web/src/lib/character/spells.ts`
- Test: `apps/web/src/lib/character/spells.test.ts`

**Interfaces:**
- Consumes: `Character`, `classLevel`, `isMastered` (slice 1); `Grants`, `SpellGrant`, `SpellDetails` (Task 1 / api types).
- Produces (`model.ts`):
  ```ts
  export interface TypedSpell { mpCost: string; target: string; duration: string; offensive: boolean; species: Species | null }
  export interface SpellPick { source: string; slug: string | null; name: string; typed: TypedSpell | null } // source = granting Skill/Heroic slug; slug null ⇔ typed
  // Character.spells: SpellPick[]
  ```
- Produces (`spells.ts`):
  ```ts
  type Lookup = (slug: string) => EntrySummary | undefined;
  export interface SpellGroup {
    source: string; label: string;          // granting entry's slug and name
    grant: SpellGrant; size: number;        // limit now
    picks: SpellPick[];
    over: number;                           // max(0, picks − size)
  }
  spellGroups(ch: Character, lookup: Lookup): SpellGroup[]          // order: Class Skills in class order, then Heroic Skills
  orphanSpells(ch: Character, lookup: Lookup): SpellPick[]          // source no longer a held granting Skill/Heroic
  supremeSpells(ch: Character, lookup: Lookup): EntryRef[]          // taken Heroic Skills with supremeSpell
  knownSpellSlugs(ch: Character, lookup: Lookup): Set<string>       // slugs of picks in groups with known: true
  candidates(ch: Character, group: SpellGroup, all: EntrySummary[]): EntrySummary[] // Spell Entries of grant.lists (offensive only if set), minus ones already known when grant.known, minus ones already in this group
  canAddSpell(ch: Character, group: SpellGroup, spell: EntrySummary | null): boolean // size left; same-list rule; null = typed spell (lists empty)
  addSpell / addTypedSpell / removeSpell: (ch, …) => Character  // guarded no-ops like slice 1; removeSpell by index within ch.spells
  ```
  Size: Skill → `perLevel × NP + (base ?? 0)` + Σ `spellLimit.perTake` of taken Heroic Skills pointing at this Skill; Heroic → `perLevel × takes`.

- [ ] **Step 1: Write the failing tests** (build `EntrySummary` lookups inline):
  - Elementalista with Magia Elemental NP 3 → one group, size 3; Forjar Feitiço NP 2 → size 2, candidates only offensive Elementalista Spells.
  - Imitação Mágica NP 1 → size 3; with Domínio Quimérico taken twice → 7; `canAddSpell(…, null)` true, false at 7.
  - Feitiços Extras taken once: after one Entropista pick, an Elementalista Spell is refused and a second Entropista accepted; then full.
  - Review Focus 1: NP 3 → 3 picks, `lowerSkill` → `over` 1, `canAddSpell` false, picks kept.
  - Review Focus 2: remove the Class → its picks are `orphanSpells`, not in `knownSpellSlugs`.
  - Review Focus 4: a Spell known via Magia Elemental is not a candidate in Feitiços Extras; it is a candidate in Forjar Feitiço.
  - `supremeSpells` lists Vulcão once taken.
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/lib/character/spells.test.ts` — FAIL.
- [ ] **Step 3: Implement** `model.ts` changes and `spells.ts`.
- [ ] **Step 4: Run** — PASS (and the slice 1 lib tests still pass).
- [ ] **Step 5: Commit** `feat(web): Spell groups and picks for the Character Builder`

---

### Task 3: Known Spells in requirements, storage and Markdown

**Files:**
- Modify: `apps/web/src/lib/character/heroic.ts` (`requirementsMet(ch, d, known?: ReadonlySet<string>)` — a slug in `alsoRequires` is held if it is a held Skill **or** in `known`; `heroicStatus` gains the same optional parameter and passes it through)
- Modify: `apps/web/src/lib/character/storage.ts` (`toCharacter` validates `spells`: array of `SpellPick`, `typed` checked field by field, species one of the Creature species codes or null; missing → `[]`)
- Modify: `apps/web/src/lib/character/markdown.ts` (`characterMarkdown(ch, stats, dice, spells?: { groups: SpellGroup[]; supreme: EntryRef[] })` adds after "## Poderes Heroicos":
  ```
  ## Feitiços
  - **Magia Elemental:** Raio (10 PM), Bola de Fogo
  - **Imitação Mágica:** Sopro Ácido (10 PM, ofensivo, fera)
  - **Feitiço supremo:** Vulcão
  ```
  a picked Spell shows its name only; a typed one shows `(PM, ofensivo?, espécie?)`; the section is left out when empty)
- Modify: `heroic.test.ts`, `storage.test.ts`, `markdown.test.ts`

- [ ] **Step 1: Write the failing tests**: an `alsoRequires: ['drenar-espirito']` Heroic Skill is `unmet` without and `available` with `known` holding it; Review Focus 3: `parseFile` of a slice 1 export (no `spells`) and a stored slice 1 record both load with `spells: []`; a bad `typed.species` fails the import with the existing "não é um personagem" copy; the Markdown lines above (exact text) for a fixed character; no section when nothing is picked.
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/lib/character` — new tests FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(web): known Spells count for Heroic Skills and travel in files and Markdown`

---

### Task 4: The Feitiços tab

**Files:**
- Modify: `apps/web/src/components/character/tabs.ts` (`TABS` adds `{ id: 'feiticos', label: 'Feitiços' }`; update its doc comment)
- Create: `apps/web/src/components/character/SpellsTab.tsx`
- Create: `apps/web/src/components/character/SpellGroupCard.tsx` (one group: heading "Magia Elemental · 2 de 3 feitiços", "Remova N feitiços" when over, picked Spells as rows with name link, PM, Alvo, Duração, "ofensivo" label and Remover; an "Adicionar feitiço" select of `candidates` with the button disabled by `canAddSpell`)
- Create: `apps/web/src/components/character/TypedSpellForm.tsx` (Imitação Mágica: fields Nome, PM, Alvo, Duração, Ofensivo checkbox, Espécie select from `SPECIES_LABEL` with "—"; Adicionar disabled until Nome, PM, Alvo and Duração are filled)
- Modify: `apps/web/src/pages/CharacterBuilderPages.tsx` / `components/character/BuilderTabs.tsx` (render the tab; pass `knownSpellSlugs` into the Heroic section so requirements use it)
- Modify: `apps/web/src/components/character/HeroicSkillsSection.tsx` (use the `known` set)
- Modify: the panel's "Copiar Markdown" call (pass the spell groups)
- Modify: `apps/web/src/test/fixtures.ts` (behind `builder: true`: Skill `magia-elemental` with grants, two Elementalista Spells (one offensive), Skill `imitacao-magica` of a Quimerista Class with grants, Heroic `vulcao` with `supremeSpell`)
- Test: `apps/web/src/components/character/SpellsTab.test.tsx`

Tab content, top to bottom: one `SpellGroupCard` per group; "Feitiços supremos" (taken supreme Heroic Skills, links, no controls); "Feitiços sem Poder" (orphans, each "Remover"); when there is no group, no supreme and no orphan: "Nenhum Poder deste personagem concede feitiços. Magia Elemental, Magia Entrópica, Magia Espiritual, Imitação Mágica e Forjar Feitiço concedem." with each name linking to its Skill page.

- [ ] **Step 1: Write the failing tests** (`renderAt` + `mockApi({ builder: true })`):
  - The tab bar lists "Feitiços" after "Classes e Poderes"; `?aba=feiticos` opens it; the Visão geral summary shows the Spell count with a link to the tab.
  - Elementalista with Magia Elemental NP 1: the group reads "0 de 1 feitiços"; add a Spell → it shows with its PM and the heading reads "1 de 1 feitiços"; the add button is then disabled.
  - Review Focus 2: removing Elementalista on the Classes tab moves the Spell to "Feitiços sem Poder"; Remover drops it.
  - Review Focus 5: the typed form's Adicionar is disabled until Nome, PM, Alvo and Duração are filled; then the typed Spell lists with its Species.
  - Vulcão taken → listed under "Feitiços supremos".
  - With no granting Skill → the empty-state sentence with links.
  - A Heroic Skill requiring a picked Spell becomes addable on the Classes tab after the pick.
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/components/character` — FAIL.
- [ ] **Step 3: Implement** the components above.
- [ ] **Step 4: Run** `npm run test --workspace @fug/web`, `npm run lint`, `npm run build --workspace @fug/web` — PASS.
- [ ] **Step 5: Commit** `feat(web): Feitiços tab in the Character Builder`

---

### Task 5: Docs

**Files:**
- Modify: `CLAUDE.md` (Character Builder bullet: the Feitiços tab, `grants` on Skill/Heroic `details` (`SpellGrant`, `spellLimit`, `supremeSpell`; validated; needs `db:seed`, no migration), Spells count as known for Heroic requirements, magisferas wait for the Magitech Features)
- Modify: `GLOSSARY.md` (add **Known Spell**: a Spell a character has learned, through a Skill that teaches Spells or a Heroic Skill; it can satisfy a Heroic Skill Requirement; an imbued Spell (Forjar Feitiço) or a magisfera is not known. Shown to Readers as "feitiço conhecido". _Avoid_: learned spell list, spellbook)
- Modify: `docs/adr/0006-character-features-as-entries.md` only if the `grants` shape changed from what it shows (it shows `{ spells: { classSlug, perLevel } }`): update the example to the real `SpellGrant`.

- [ ] **Step 1: Edit** the three files.
- [ ] **Step 2: Run** `npm run test`, `npm run lint`, `npm run build` — PASS.
- [ ] **Step 3: Commit** `docs: Character Builder Spells in CLAUDE.md, the glossary and ADR 0006` (message notes `db:seed` is needed on every database).

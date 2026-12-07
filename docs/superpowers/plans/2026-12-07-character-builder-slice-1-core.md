# Character Builder, slice 1 (Core) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A "Criador de Personagem" page where a Reader builds a character of level 1-50 from Classes, Skills, Heroic Skills, Attributes, Traits and Bonds, sees the numbers that follow, keeps it in the browser, exports/imports it as JSON and copies it as Markdown.

**Architecture:** All rules are pure functions in `apps/web/src/lib/character/` over a plain `Character` object; the page reads Classes, Skills and Heroic Skills from the existing entry index (`useEntryIndex`, list responses already carry the `details` needed). Storage is localStorage behind one module. The only API change is a data flag for the five "PV or PM" Classes.

**Tech Stack:** React 18, TypeScript, react-router-dom 6, TanStack Query, Tailwind (tokens from `DESIGN.md`), Vitest + Testing Library; NestJS seed + Jest on the API side.

**Spec:** `docs/superpowers/specs/2026-12-07-character-builder-design.md`

## Global Constraints

- PT-BR copy everywhere the Reader sees; book terms only ("Poderes", "Poder Heroico", "Laços", "Pontos de Vida", "Astúcia"…). Attribute abbreviations: DES, VIG, AST, VON; numbers: PV, PM, PI, Crise, Defesa, Def.M, Iniciativa.
- Page name "Criador de Personagem"; paths `/criador-de-personagem` and `/criador-de-personagem/:id`.
- Level 1 to 50, default 5. Max 10 levels per Class. Max 3 Classes below level 10. Heroic Skills = number of Classes at level 10.
- Free benefits: `hp` +5 PV, `mp` +5 PM, `ip` +2 PI, `hpOrMp` +5 to the one chosen; only for a Class with ≥ 1 level.
- PV = level + 5 × VIG die + benefits + adjustments; PM = level + 5 × VON die + …; PI = 6 + …; Crise = ⌊PV / 2⌋; Defesa = DES die; Def.M = AST die; Iniciativa = 0 (each + adjustments). "Die" is the current base die after raises.
- Attributes start d8/d8/d8/d8; allowed base sets d8/d8/d8/d8, d10/d8/d8/d6, d10/d10/d6/d6 (else a warning). Raises at level 20 and 40, one step each, max d12.
- Breaking a rule disables the add button; nothing the Reader built is deleted automatically.
- Styling per `DESIGN.md` and the CLAUDE.md web rules: tokens `text-meta`/`text-label`, no `dark:`, no opacity modifiers, `tap` on standalone links, no Prettier on web files except `--single-quote --trailing-comma all` on files you wrote.
- `apps/web/src/api/types.ts` mirrors `apps/api/src/entries/entry-types.ts`.

## Review Focus

1. **Level lowered below the levels assigned** (level 7 → 5 with 7 Skill Levels): a warning "Remova 2 níveis" shows, every add is disabled, and nothing is deleted. Test in Task 2.
2. **A Skill Level removed from a mastered Class** (10 → 9) while a Heroic Skill depends on it: the Heroic Skill stays, marked "Requisito não cumprido", and the Heroic Skill count shows over budget. Test in Task 3.
3. **localStorage throws** (private mode, quota): the editor keeps working in memory and shows "Não foi possível salvar neste navegador". Test in Task 5.
4. **Importing a file that is not one of ours** (a Foundry NPC JSON, invalid JSON, an unknown `version`): an error message, no character created. Test in Task 5.
5. **A saved slug the database no longer has** (Class, Skill or Heroic Skill): shown as "Entrada não encontrada: <name>" with a remove button; the rest renders. Test in Task 8.

---

### Task 1: `hpOrMp` flag on the five "PV or PM" Classes

**Files:**
- Modify: `apps/api/src/entries/entry-types.ts` (`ClassDetails`)
- Modify: `apps/api/src/database/seed-data/helpers.ts` (`classEntry` passes it through)
- Modify: `classes/high-fantasy/dancarino.ts`, `classes/natural-fantasy/floralista.ts`, `classes/natural-fantasy/invocador.ts`, `classes/bonus-ace-of-cards/carteador.ts`, `classes/bonus-necromancer/necromante.ts` (under `apps/api/src/database/seed-data/`)
- Modify: `apps/api/src/database/seed-validation.ts` (class branch near line 560)
- Modify: `apps/web/src/api/types.ts` (`ClassDetails`)
- Test: `apps/api/src/database/seed-validation.spec.ts`

**Interfaces:**
- Produces: `ClassDetails.hpOrMp?: true` — "the PV and PM free benefits are one +5 the player picks"; when present, `traits` contains both `hp` and `mp`.

- [ ] **Step 1: Write the failing tests** in `seed-validation.spec.ts`: (a) a Class with `hpOrMp: true` and `traits: ['mp']` fails with a message containing `hpOrMp needs both hp and mp`; (b) the real seed data passes, and exactly these five slugs have `hpOrMp`: `dancarino`, `floralista`, `invocador`, `carteador`, `necromante`.
- [ ] **Step 2: Run** `npm run test --workspace @fug/api -- seed-validation` — expect the two new tests to FAIL.
- [ ] **Step 3: Implement**: add the optional field (doc comment as above) in both type files; `classEntry` accepts `hpOrMp?: true`; set it on the five Classes; validator rule as in (a). The Classes list and its "Benefício" filter keep using `traits` unchanged.
- [ ] **Step 4: Run** the same command — PASS; then `npm run lint`.
- [ ] **Step 5: Commit** `feat(api): mark the Classes whose PV/PM free benefit is a choice`

---

### Task 2: Character model and the level/Class/Skill rules

**Files:**
- Create: `apps/web/src/lib/character/model.ts`
- Create: `apps/web/src/lib/character/levels.ts`
- Test: `apps/web/src/lib/character/levels.test.ts`

**Interfaces:**
- Produces (`model.ts`):
  ```ts
  export type AttributeKey = 'des' | 'vig' | 'ast' | 'von';
  export type Die = 6 | 8 | 10 | 12;
  export type Emotion = 'admiracao' | 'inferioridade' | 'lealdade' | 'desconfianca' | 'afeto' | 'odio';
  export interface EntryRef { slug: string; name: string }            // name = copy for a missing slug
  export interface SkillPick extends EntryRef { level: number }        // Skill Level (NP), ≥ 1
  export interface ClassPick extends EntryRef { skills: SkillPick[]; benefit: 'hp' | 'mp' | null } // benefit only for hpOrMp
  export interface Bond { name: string; emotions: Emotion[] }
  export type AdjustableStat = 'pv' | 'pm' | 'pi' | 'defesa' | 'defesaMagica' | 'iniciativa';
  export interface Adjustment { stat: AdjustableStat; value: number; note: string }
  export interface Character {
    id: string; name: string; pronouns: string; level: number;
    identity: string; theme: string; origin: string;
    attributes: Record<AttributeKey, Die>;                  // base set, before raises
    raises: { 20: AttributeKey | null; 40: AttributeKey | null };
    classes: ClassPick[]; heroicSkills: EntryRef[]; bonds: Bond[]; adjustments: Adjustment[];
    updatedAt: string;                                      // ISO
  }
  export function newCharacter(id: string, now: string): Character; // level 5, all d8, everything else empty
  export const MIN_LEVEL = 1, MAX_LEVEL = 50, MAX_CLASS_LEVEL = 10, MAX_OPEN_CLASSES = 3, MAX_BONDS = 6;
  ```
- Produces (`levels.ts`), all pure over `Character`:
  ```ts
  classLevel(c: ClassPick): number
  assignedLevels(ch: Character): number
  freeLevels(ch: Character): number                 // may be negative
  isMastered(c: ClassPick): boolean                 // classLevel === 10
  openClasses(ch: Character): ClassPick[]           // classLevel < 10, including 0
  canAddClass(ch: Character, slug: string): boolean // not present, freeLevels > 0, openClasses < 3
  canRaiseSkill(ch: Character, classSlug: string, skillSlug: string, maxLevel: number): boolean
  addClass / removeClass / raiseSkill / lowerSkill / setLevel: (ch, …) => Character   // immutable updates; lowerSkill removes a pick at 0; removeClass drops its skills; setLevel clamps to 1-50
  ```

- [ ] **Step 1: Write the failing tests** in `levels.test.ts`:
  - `newCharacter('x', t)` has level 5, all four attributes 8, no classes.
  - With level 5 and Guardião at 3 + Elementalista at 2: `freeLevels` 0, `canAddClass(…, 'atirador')` false, `canRaiseSkill` false.
  - A Class at 10 is mastered; `canRaiseSkill` on it is false.
  - Three Classes at 1-9 → `canAddClass` false; one of them at 10 → true (given free levels).
  - `canRaiseSkill` false at the Skill's `maxLevel`.
  - Review Focus 1: level 7 with 7 assigned, `setLevel(ch, 5)` → `freeLevels` −2, classes unchanged, `canAddClass`/`canRaiseSkill` false.
  - `setLevel(ch, 0)` → 1; `setLevel(ch, 99)` → 50.
  - `lowerSkill` to 0 removes the Skill pick, but the Class stays (level 0).
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/lib/character/levels.test.ts` — FAIL (module missing).
- [ ] **Step 3: Implement** `model.ts` and `levels.ts` with the signatures above.
- [ ] **Step 4: Run** the same command — PASS.
- [ ] **Step 5: Commit** `feat(web): character model and level rules for the Character Builder`

---

### Task 3: Heroic Skill rules

**Files:**
- Create: `apps/web/src/lib/character/heroic.ts`
- Test: `apps/web/src/lib/character/heroic.test.ts`

**Interfaces:**
- Consumes: `Character`, `isMastered` (Task 2); `HeroicSkillDetails` from `api/types.ts`.
- Produces:
  ```ts
  heroicBudget(ch: Character): number                         // mastered Classes
  type HeroicStatus = 'available' | 'taken' | 'unmet' | 'no-budget';
  heroicStatus(ch: Character, slug: string, d: HeroicSkillDetails): HeroicStatus
  requirementsMet(ch: Character, d: HeroicSkillDetails): boolean // classes: mastered count among d.requirements.classes ≥ required (open when classes empty); every alsoRequires slug is a Skill the character holds. Spell slugs count as not held in slice 1.
  addHeroic / removeHeroic: (ch, ref: EntryRef) => Character
  ```
  Status order: `taken` (not repeatable and present) → `no-budget` (heroicSkills.length ≥ budget) → `unmet` → `available`.

- [ ] **Step 1: Write the failing tests**:
  - No mastered Class → budget 0, an open-to-all Skill (fixture `pv-extras`) is `no-budget`.
  - Elementalista at 10 → budget 1; `feitico-poderoso` (requires Elementalista) `available`; after adding it, `taken`; a second open Skill `no-budget`.
  - `required: 2` of three Classes with one mastered → `unmet`.
  - `alsoRequires: ['fortaleza']` without the Skill → `unmet`; with it → `available`.
  - Repeatable Skill already taken once, budget 2 → `available`.
  - Review Focus 2: take `feitico-poderoso`, then `lowerSkill` on Elementalista → `requirementsMet` false, `heroicSkills` still holds it, `heroicSkills.length > heroicBudget`.
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/lib/character/heroic.test.ts` — FAIL.
- [ ] **Step 3: Implement** `heroic.ts`.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(web): Heroic Skill budget and requirements for the Character Builder`

---

### Task 4: Attributes and derived numbers

**Files:**
- Create: `apps/web/src/lib/character/stats.ts`
- Test: `apps/web/src/lib/character/stats.test.ts`

**Interfaces:**
- Consumes: `Character`, `classLevel` (Task 2); `ClassDetails` (`traits`, `hpOrMp`) via a lookup.
- Produces:
  ```ts
  ATTRIBUTE_LABEL: Record<AttributeKey, string>          // DES, VIG, AST, VON
  BASE_SETS: readonly Die[][]                            // [8,8,8,8], [10,8,8,6], [10,10,6,6]
  isAllowedBaseSet(a: Record<AttributeKey, Die>): boolean // multiset match
  currentDice(ch: Character): Record<AttributeKey, Die>  // base + raise at 20 if level ≥ 20, at 40 if level ≥ 40, capped at 12
  canRaise(ch: Character, at: 20 | 40, key: AttributeKey): boolean // level reached and the die (after the other raise) < 12
  interface Benefit { pv: number; pm: number; pi: number; pending: string[] } // pending = names of hpOrMp Classes with benefit null
  classBenefits(ch: Character, classDetails: (slug: string) => ClassDetails | undefined): Benefit
  interface Stats { pv: number; pm: number; pi: number; crise: number; defesa: number; defesaMagica: number; iniciativa: number }
  computeStats(ch: Character, classDetails: …same): Stats
  ```

- [ ] **Step 1: Write the failing tests**:
  - Level 5, all d8, no Classes: PV 45, PM 45, PI 6, Crise 22, Defesa 8, Def.M 8, Iniciativa 0.
  - Guardião (`traits: ['hp','armor','shield']`) at 1: PV +5. A Class at level 0 gives nothing.
  - Dançarino (`hpOrMp`) with `benefit: null` → no bonus, `pending: ['Dançarino']`; with `'mp'` → PM +5 only.
  - An `ip` Class → PI 8. Adjustment `{ stat: 'pv', value: 3 }` → PV +3 and Crise recomputed from the total.
  - `isAllowedBaseSet` true for {des:10, vig:6, ast:8, von:8}, false for {12,8,8,8}.
  - Level 20 with raise on VIG from d8 → VIG d10 and PV uses 10; raise at 40 on VIG too → d12; `canRaise` false for an Attribute at d12; level 19 ignores the raise.
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/lib/character/stats.test.ts` — FAIL.
- [ ] **Step 3: Implement** `stats.ts`.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(web): attributes and derived numbers for the Character Builder`

---

### Task 5: Browser storage and the JSON file

**Files:**
- Create: `apps/web/src/lib/character/storage.ts`
- Test: `apps/web/src/lib/character/storage.test.ts`

**Interfaces:**
- Consumes: `Character`, `newCharacter`.
- Produces:
  ```ts
  STORAGE_KEY = 'codice:personagens:v1'                // value: Record<id, Character>
  FILE_FORMAT = 'codice-do-cristal/personagem'; FILE_VERSION = 1
  listCharacters(): Character[]                        // newest updatedAt first; [] when storage throws or holds junk
  loadCharacter(id: string): Character | null
  saveCharacter(ch: Character): boolean                // false when storage throws
  deleteCharacter(id: string): void
  duplicateCharacter(id: string, newId: string, now: string): Character | null // name + " (cópia)"
  exportFile(ch: Character): string                    // JSON.stringify({ format, version, character }, null, 2)
  type ImportResult = { ok: true; character: Character } | { ok: false; error: string }
  parseFile(text: string, newId: string, now: string): ImportResult // always a new id; fills missing optional fields from newCharacter
  ```
  Error copy: invalid JSON → "O arquivo não é um JSON válido."; other format → "Este arquivo não é um personagem do Códice do Cristal."; newer version → "Este arquivo foi feito por uma versão mais nova do Criador de Personagem."

- [ ] **Step 1: Write the failing tests** (jsdom localStorage; `vi.spyOn(Storage.prototype, 'setItem')` to throw):
  - save → load round-trip; list order by `updatedAt`; delete; duplicate gets the new id and "(cópia)".
  - Review Focus 3: `setItem` throws → `saveCharacter` returns false; `listCharacters` with `getItem` throwing → `[]`.
  - `parseFile(exportFile(ch), 'novo', t)` → ok with id `novo`, everything else equal except `updatedAt`.
  - Review Focus 4: `'{'`, a Fultimator NPC object `{ dataType: 'npc' }`, and `{ format, version: 2, character }` → each `ok: false` with the copy above.
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/lib/character/storage.test.ts` — FAIL.
- [ ] **Step 3: Implement** `storage.ts`; type-check the parsed `character` field by field (strings, numbers, arrays of refs), with no new dependency.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(web): keep characters in the browser and as a JSON file`

---

### Task 6: Markdown copy

**Files:**
- Create: `apps/web/src/lib/character/markdown.ts`
- Test: `apps/web/src/lib/character/markdown.test.ts`

**Interfaces:**
- Consumes: `Character`, `computeStats`, `currentDice`, `classLevel`.
- Produces: `characterMarkdown(ch: Character, stats: Stats, dice: Record<AttributeKey, Die>): string`

Layout (empty sections and empty Traits lines are left out):
```
# {name or "Personagem sem nome"}
Nível {level}{" · " + pronouns}

**Identidade:** … · **Tema:** … · **Origem:** …

| DES | VIG | AST | VON |
| --- | --- | --- | --- |
| d8 | d10 | d8 | d6 |

PV 50 · PM 45 · PI 6 · Crise 25 · Defesa 8 · Def.M 8 · Iniciativa 0

## Classes
- **Guardião** (nível 3): Fortaleza (NP 2), Duplo Escudeiro
## Poderes Heroicos
- Feitiço Poderoso
## Laços
- Safira: admiração, lealdade
## Ajustes
- +3 PV: Fortaleza
```

- [ ] **Step 1: Write the failing test**: a fixed character produces exactly the text above (inline string); an empty character produces only the title, the level line, the Attribute table and the numbers.
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/lib/character/markdown.test.ts` — FAIL.
- [ ] **Step 3: Implement** `markdown.ts`.
- [ ] **Step 4: Run** — PASS.
- [ ] **Step 5: Commit** `feat(web): copy a character as Markdown`

---

### Task 7: Routes, "Meus personagens" and the tool registration

**Files:**
- Create: `apps/web/src/lib/characterBuilder.ts` (`BUILDER_PATH = '/criador-de-personagem'`, `characterPath(id): string`)
- Create: `apps/web/src/pages/CharacterBuilderPages.tsx` (`CharacterListPage`, `CharacterEditPage` — the editor body comes in Task 8; here it renders the name heading or "Personagem não encontrado" with a link back)
- Modify: `apps/web/src/App.tsx` (routes `criador-de-personagem` and `criador-de-personagem/:id`, before `:tipo`)
- Modify: `apps/web/src/lib/tools.ts` (`ToolId` + `'character-builder'`; TOOLS entry label "Criador de Personagem", summary "Monte a ficha de um personagem de qualquer nível e guarde no seu navegador."; replace the "saves nothing" doc comment; `isWidePath(pathname: string): boolean` matching a tool path or a path under it)
- Modify: `apps/web/src/components/Layout.tsx` (use `isWidePath`)
- Modify: `apps/web/src/components/Sidebar.tsx` (`TOOL_ICONS['character-builder'] = GiQuillInk`)
- Test: `apps/web/src/pages/CharacterBuilder.test.tsx` (render `App` in `MemoryRouter` with `mockApi()`, like `CreatureAssembler.test.tsx`)

List page: heading "Criador de Personagem", a "Novo personagem" button (creates with `crypto.randomUUID()`, saves, navigates to `characterPath(id)`), "Importar arquivo" (file input → `parseFile`; error shown in a `role="alert"`), and one row per saved character: name (or "Personagem sem nome"), "Nível N · Classe 3 / Classe 2", buttons Abrir (link), Duplicar, Excluir (`window.confirm`).

- [ ] **Step 1: Write the failing tests**: `/criador-de-personagem` shows the h1 and "Nenhum personagem salvo ainda."; clicking "Novo personagem" lands on the editor URL and one character is in storage; a saved character appears in the list and "Excluir" (confirm stubbed true) removes it; importing an invalid file shows the alert; `/criador-de-personagem/nao-existe` shows "Personagem não encontrado"; the sidebar "Ferramentas" group and Home's Ferramentas row list "Criador de Personagem".
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/pages/CharacterBuilder.test.tsx` — FAIL.
- [ ] **Step 3: Implement** the files above.
- [ ] **Step 4: Run** — PASS; also `npm run test --workspace @fug/web` (the Layout/Sidebar tests).
- [ ] **Step 5: Commit** `feat(web): Criador de Personagem page and saved characters list`

---

### Task 8: The editor — always-visible panel, tabs and the Classes e Poderes tab

**Files:**
- Create: `apps/web/src/hooks/useCharacter.ts` (`useCharacter(id): { character: Character | null; update(fn: (c: Character) => Character): void; saveFailed: boolean }` — loads once, writes `updatedAt` and calls `saveCharacter` on every update)
- Create: `apps/web/src/components/character/CharacterPanel.tsx` (name, pronouns, level input 1-50, Traits, Attributes with the base-set warning and the 20/40 raise pickers, the numbers as a `<dl>`, the "+5 PV ou PM" pickers for pending Classes, Adjustments, Bonds in a closed `<details>` with up to 6 rows and the three emotion pairs as radio-or-none, the save-failure notice, and the buttons Copiar Markdown, Exportar arquivo)
- Create: `apps/web/src/components/character/BuilderTabs.tsx` (`role="tablist"`; tab in `?aba=`, default `classes`; slice 1 has the single tab "Classes e Poderes", the other three are added by their own slices)
- Create: `apps/web/src/components/character/ClassesTab.tsx`
- Modify: `apps/web/src/pages/CharacterBuilderPages.tsx` (`CharacterEditPage` lays out panel + tabs: `lg:` two columns with the panel as a sticky right `aside`; below `lg` the panel is a sticky one-line `<details>` strip at the top whose `<summary>` shows "Nv 5 · PV 45 · PM 45 · Def 8 · Def.M 8 · Ini 0")
- Modify: `apps/web/src/test/fixtures.ts` (add three Skills of `elementalista` with `maxLevel` 1, 5 and 5, so the Class can reach 10, and a second Class with `hpOrMp`)
- Test: `apps/web/src/components/character/CharacterEditor.test.tsx`

ClassesTab content:
- A counter "Níveis: 3 de 5" (and the warning "Remova N níveis" when negative).
- "Adicionar classe": a select of every Class in the index, grouped by `SOURCE_LABEL`, disabled options for Classes already taken; the button is disabled when `canAddClass` is false, with the reason ("Você já tem 3 classes não dominadas", "Não há níveis livres").
- One card per Class: name (link to its page), "Nível N" or "Dominada", its free benefits (`freeBenefits` text), remove button; its Skills (index entries `type === 'skill'` with `details.classSlug`, sorted by `page` then `name`), each with NP "NP 2 / 5" and −/+ buttons (`+` disabled by `canRaiseSkill`), name linking to the Skill page.
- "Poderes Heroicos (1 de 1)": hidden behind the line "Domine uma classe (nível 10) para escolher um Poder Heroico." while the budget is 0; otherwise the taken ones (with "Requisito não cumprido" when `requirementsMet` is false), then a filterable list of Heroic Skills with the requirement sentence (`requirementText`) and an Adicionar button disabled unless `heroicStatus` is `available`.
- A missing slug (Class, Skill or Heroic Skill not in the index) renders "Entrada não encontrada: {name}" with a remove button.

- [ ] **Step 1: Write the failing tests**:
  - On a new character: add Elementalista, raise one of its Skills twice → "Níveis: 2 de 5", panel PM shows 45 + 5 = 50.
  - The `+` of a Skill at `maxLevel` is disabled; the add-class button is disabled at 0 free levels, with the reason text.
  - Level set to 3 with 5 assigned → "Remova 2 níveis" and every `+` disabled.
  - Level 10, Elementalista at 10 → "Dominada", Heroic section shows "(0 de 1)" and `feitico-poderoso` can be added.
  - Review Focus 5: a stored character holding `{ slug: 'classe-apagada', name: 'Classe Apagada' }` renders "Entrada não encontrada: Classe Apagada"; its remove button drops it.
  - Changing a field and re-rendering the page from storage keeps the change (autosave).
  - "Copiar Markdown" calls `navigator.clipboard.writeText` with a string starting "# "; "Exportar arquivo" creates a Blob download named `<slug of name>.json`.
  - Below `lg` is not testable in jsdom; assert only that the strip's `<summary>` text contains "PV 45".
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/components/character` — FAIL.
- [ ] **Step 3: Implement** the files above with the Task 2-6 functions; reuse the clipboard/Blob pattern of `CreatureAssembler.tsx` (lines ~280-330).
- [ ] **Step 4: Run** — PASS; then `npm run build --workspace @fug/web` (type-check) and `npm run lint`.
- [ ] **Step 5: Check it in the browser** (`npm run dev`): build a level 12 character with one mastered Class at 1280 px and 375 px; the strip folds to one line on the phone.
- [ ] **Step 6: Commit** `feat(web): Character Builder editor with Classes, Skills and Heroic Skills`

---

### Task 9: Links from the places that talk about creating a character, and the docs

**Files:**
- Modify: `apps/web/src/pages/GuidePage.tsx` (when `entry.slug === 'criar-um-personagem'`: a banner above the stepper "Prefere montar a ficha direto? Use o Criador de Personagem." linking `BUILDER_PATH`; and a line "Fazer este passo no Criador de Personagem" under the steps titled `Classes`, `Atributos` and `Valores iniciais` — keep those titles in a constant `BUILDER_STEPS` in `lib/characterBuilder.ts`)
- Modify: `apps/web/src/pages/Home.tsx` (under the hero line, "Comece pelo Criador de Personagem." linking `BUILDER_PATH`, class `tap`)
- Modify: `apps/web/src/pages/TypeList.tsx` (`type === 'class'` → tool `{ to: BUILDER_PATH, label: 'Criar personagem' }`)
- Modify: `apps/api/src/database/seed-data/guides.ts` (guide "Criar um personagem" body: a closing sentence with `[Criador de Personagem](/criador-de-personagem)`)
- Modify: `apps/api/src/database/seed-data/rules.ts` (Rule "Classes e Poderes": the same link in a closing sentence)
- Modify: `CLAUDE.md` (a "Character Builder" bullet in the Frontend section: paths, `lib/character/`, localStorage key, `hpOrMp`, that the seed change needs `db:seed`, slices still to come)
- Test: `apps/web/src/App.test.tsx` or `CharacterBuilder.test.tsx`

- [ ] **Step 1: Write the failing tests**: the guide page of `criar-um-personagem` (fixture) has a link "Criador de Personagem" to `/criador-de-personagem` plus three step links; Home has the hero link; `/classes` shows "Criar personagem" linking `/criador-de-personagem`; the API seed test for markdown links (if `seed-validation` rejects `(/…)` links, extend it to allow internal paths that `App.tsx` routes).
- [ ] **Step 2: Run** `npm run test --workspace @fug/web` and `npm run test --workspace @fug/api` — new tests FAIL.
- [ ] **Step 3: Implement** the edits above.
- [ ] **Step 4: Run** `npm run test`, `npm run lint`, `npm run build` — all PASS.
- [ ] **Step 5: Commit** `feat: link the Character Builder from the guide, Home, Classes and the Classes e Poderes rule` (note in the message that `db:seed` is needed on every database).

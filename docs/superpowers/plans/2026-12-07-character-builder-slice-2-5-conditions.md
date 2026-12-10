# Character Builder, slice 2.5 (play state on the cards) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Three full-width cards; Attribute dice as dropdowns; Conditions, Guarda, Crise and die increases/decreases as icon toggles that change the numbers; Affinities as icon buttons; icons for PV, PM and PI.

**Architecture:** The rules go into the pure `apps/web/src/lib/character/` modules (`attributes` become the base dice, level raises are folded into them on load, current dice are derived). The cards read those functions. Names, icons and one-line explanations live in one module (`lib/conditions.ts`). No API change.

**Tech Stack:** React 18, TypeScript, Tailwind, react-icons (game-icons), Vitest + Testing Library.

**Spec:** `docs/superpowers/specs/2026-12-07-character-builder-design.md` (section "Slice 2.5 (play state on the cards): decisions"). Build on branch `feat/character-builder`.

## Global Constraints

- PT-BR copy, book terms: "Abalado", "Atordoado", "Enfurecido", "Envenenado", "Fraco", "Lento", "Crise", "Guarda", "dado básico", "dado atual", "Defesa", "Def.M", "PV", "PM", "PI".
- Conditions: abalado → von; atordoado → ast; enfurecido → des, ast; envenenado → vig, von; fraco → vig; lento → des.
- Current die = base + 2 (if increased) − 2 (if decreased) − 2 per active Condition on that Attribute, then clamped to 6..12.
- PV = level + 5 × VIG **base** die + …; PM = level + 5 × VON **base** die + …; Defesa = DES **current** die + …; Def.M = AST **current** die + ….
- Guarda on the Affinity shown: none → RS; VU → none; RS, IM, AB unchanged. The stored Affinity never changes.
- Dice fit the level: below 20, one of d8/d8/d8/d8, d10/d8/d8/d6, d10/d10/d6/d6 (any order); 20 to 39, sizes add to 34; 40 and up, to 36. Only a warning.
- Explanations (exact):
  | id | phrase |
  | --- | --- |
  | abalado | Reduz o dado de Vontade em um. |
  | atordoado | Reduz o dado de Astúcia em um. |
  | enfurecido | Reduz os dados de Destreza e Astúcia em um. |
  | envenenado | Reduz os dados de Vigor e Vontade em um. |
  | fraco | Reduz o dado de Vigor em um. |
  | lento | Reduz o dado de Destreza em um. |
  | Crise | PV atuais na metade do máximo ou menos. |
  | Guarda | Resistente a todo dano e +2 em testes opostos, até o seu próximo turno. |
  | (none) | Dano normal. |
  | RS | Perde metade dos PV desse tipo. |
  | IM | Não perde PV desse tipo. |
  | AB | Recupera PV em vez de perder. |
  | VU | Perde o dobro de PV desse tipo. |
- Saved data: file `FILE_VERSION` stays 1; older records and files load; nothing else the Reader built is deleted.
- Styling per DESIGN.md / CLAUDE.md: CSS-variable colors, no `dark:`, no color opacity modifiers, `text-meta`/`text-label`, `tap`; 44 px targets under `(pointer: coarse)`; only `npx prettier --single-quote --trailing-comma all --write` on web files you created.

## Review Focus

1. **A character saved with level 20/40 raises:** loads with the same dice, and saving and reloading does not raise them again. Task 1.
2. **Stacked decreases on a low die, and an increase against a Condition:** d6 with two Conditions stays d6; increased + one Condition equals the base. Task 1.
3. **Fraco or Envenenado while at full PV/PM:** maximum PV/PM and the current values do not change; Defesa drops only with DES, Def.M only with AST. Task 1.
4. **Keyboard and screen reader:** every toggle has its name and pressed state; the tooltip text is its description and appears on focus; an Affinity's accessible name says the type and what is in effect, including when Guarda changed it. Tasks 2 and 3.
5. **Phone:** nine Affinity icons and eight state icons wrap without horizontal scroll at 375 px. Checked in the browser, Task 3.

---

### Task 1: Dice, Conditions, Guarda in the model

**Files:**
- Modify: `apps/web/src/lib/character/model.ts`, `stats.ts`, `storage.ts`, `markdown.ts` and their tests
- Create: `apps/web/src/lib/conditions.ts`
- Modify (only to keep the build green): `components/character/AttributesFields.tsx` (drop the raise pickers)

**Interfaces:**
- Produces (`lib/conditions.ts`):
  ```ts
  export type ConditionId = 'abalado' | 'atordoado' | 'enfurecido' | 'envenenado' | 'fraco' | 'lento';
  export const CONDITIONS: readonly { id: ConditionId; label: string; phrase: string; lowers: AttributeKey[]; icon: IconType }[]; // order of the table above
  export const CRISIS = { label: 'Crise', phrase, icon: GiBrokenHeart };
  export const GUARD = { label: 'Guarda', phrase, icon: GiShield };
  export const AFFINITY_PHRASE: Record<AffinityCode | 'none', string>;
  ```
  Icons: abalado `GiTerror`, atordoado `GiKnockedOutStars`, enfurecido `GiEnrage`, envenenado `GiDeathSkull`, fraco `GiWeightLiftingDown`, lento `GiSnail` (check each export exists).
- Produces (`model.ts`): `Character` loses `raises`; `attributes` is documented as the base dice; gains `conditions: ConditionId[]`, `guard: boolean`, `increased: AttributeKey[]`, `decreased: AttributeKey[]` (all empty/false in `newCharacter`).
- Produces (`stats.ts`): `currentDice(ch): Record<AttributeKey, Die>` (formula above); `diceFitLevel(ch): boolean`; `effectiveAffinity(code: AffinityCode | undefined, guard: boolean): AffinityCode | undefined`; `computeStats` uses base dice for PV/PM and current for Defesa/Def.M. `canRaise` is removed.
- `storage.ts`: a record with `raises` has them folded into `attributes` (one step, capped d12, only for levels reached) and the result has no `raises`; the new fields are validated and default to empty/false.
- `markdown.ts`: an Attribute cell reads `d8` or `d8 → d6`; when any state is on, a line after the Afinidades line: `**Estado:** Guarda · Lento · Envenenado · DES ▲ · VIG ▼` (only what is on, Guarda first, Conditions in `CONDITIONS` order, then increases, then decreases). The Affinities line keeps the stored codes.

- [ ] **Step 1: Write the failing tests**:
  - Review Focus 1: a stored record `{ level: 40, attributes: {des:8,vig:8,ast:8,von:8}, raises: {20:'vig',40:'vig'} }` loads with vig 12 and no `raises` key; save then load keeps 12. At level 30 only the first raise folds. Same through `parseFile`.
  - Review Focus 2: des 6 with `lento` + `enfurecido` → current 6; des 8 `increased: ['des']` + `lento` → 8; ast 12 increased → 12.
  - Review Focus 3: `fraco` + `envenenado` leave PV/PM max unchanged; `lento` lowers Defesa 8 → 6 and not Def.M; `atordoado` lowers Def.M only.
  - `diceFitLevel`: level 5 all d8 true, d12/d8/d6/d6 false; level 20 d10/d8/d8/d8 true, all d8 false; level 40 d10/d10/d8/d8 true.
  - `effectiveAffinity` table: (undefined,true)→'RS'; ('VU',true)→undefined; ('IM',true)→'IM'; ('AB',true)→'AB'; (c,false)→c.
  - Storage rejects an unknown condition id with the existing copy; markdown exact lines for a fixed character.
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/lib/character` — new tests FAIL.
- [ ] **Step 3: Implement**; update existing tests that pinned `raises`.
- [ ] **Step 4: Run** `npm run test --workspace @fug/web`, `npm run lint`, `npm run build --workspace @fug/web` — PASS.
- [ ] **Step 5: Commit** `feat(web): Conditions, Guarda and base/current dice in the Character Builder rules`

---

### Task 2: The Attributes card

**Files:**
- Create: `apps/web/src/components/character/Hint.tsx` (wraps a control; shows a tooltip with the label and phrase on hover and on keyboard focus; the tooltip element is the control's `aria-describedby`; Escape hides it; it must not make the page scroll sideways)
- Create: `apps/web/src/components/character/cards/StateRow.tsx` (Crise indicator, Guarda and the six Conditions)
- Modify: `apps/web/src/components/character/cards/AttributesCard.tsx`, `apps/web/src/index.css`
- Delete: `apps/web/src/components/character/AttributesFields.tsx`
- Test: `apps/web/src/components/character/cards/Cards.test.tsx`

**Interfaces:**
- Consumes: Task 1's `currentDice`, `diceFitLevel`, `inCrisis`, `CONDITIONS`, `CRISIS`, `GUARD`.
- Produces: `AttributesCard({ character, update, stats })` (gains `stats`, for Crise).

Card content: per Attribute in the order DES, AST, VIG, VON — the label, a `select` of d6/d8/d10/d12 (accessible name "DES: dado básico"), `→ d6` beside it when the current die differs (read as "dado atual d6"), and two toggle buttons ▲ ▼ with `aria-pressed` named "Aumentar o dado de DES" / "Reduzir o dado de DES". When `!diceFitLevel`, a warning with the text "Os dados não combinam com o nível." followed by, below 20, "Os conjuntos iniciais são d8/d8/d8/d8, d10/d8/d8/d6 e d10/d10/d6/d6."; from 20, "No nível 20 um dado básico sobe um passo; no 40, mais um." Then the state row: Crise (not a button; lit when `inCrisis`, named "Crise: ativa" or "Crise: inativa"), then Guarda and the six Conditions as `aria-pressed` icon buttons. After a click or tap on any of them, a line under the row reads "<label>: <phrase>".

- [ ] **Step 1: Write the failing tests**:
  - No "Editar" button; choosing d10 for DES stores `attributes.des = 10` and Defesa (Card 1) follows.
  - Pressing Lento: `conditions: ['lento']`, "→ d6" beside DES, `aria-pressed="true"`, the line "Lento: Reduz o dado de Destreza em um."; pressing again removes it.
  - ▲ and ▼ toggle `increased` / `decreased`.
  - The Crise indicator turns active when current PV is at half; it is not a button.
  - Review Focus 4: the Lento button's accessible description is its phrase; focusing it shows the tooltip.
  - The warning appears for d12/d8/d6/d6 at level 5.
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/components/character` — FAIL.
- [ ] **Step 3: Implement**.
- [ ] **Step 4: Run** `npm run test --workspace @fug/web`, `npm run lint`, `npm run build --workspace @fug/web` — PASS.
- [ ] **Step 5: Commit** `feat(web): Attribute dropdowns, Conditions and Guarda on the Attributes card`

---

### Task 3: Affinity icons, PV/PM/PI icons, one row per card, docs

**Files:**
- Modify: `apps/web/src/components/character/cards/AffinitiesCard.tsx`, `IdentityCard.tsx`, `apps/web/src/pages/CharacterBuilderPages.tsx`, `apps/web/src/index.css`, `CLAUDE.md`
- Test: `cards/Cards.test.tsx`, `components/character/CharacterEditor.test.tsx`

**Interfaces:**
- Consumes: `effectiveAffinity`, `AFFINITY_PHRASE`, `Hint`.

Affinities: one button-sized cell per damage type in `DAMAGE_ORDER`: the icon, the effective code as a badge, and a native `select` laid transparently over the whole cell (so click, tap and keyboard open the platform menu; the cell shows a focus ring with `focus-within`). Options, inside an `optgroup` labelled with the damage name: "– · Dano normal.", "RS · Perde metade dos PV desse tipo.", "IM · …", "AB · …", "VU · …". The select's accessible name is "fogo: Resistente" (or "fogo: sem afinidade"), with " (Guarda)" appended when Guarda changed it. The hover tooltip shows the damage name and the phrase in effect. The visible damage names and the legend line go away.
PV, PM, PI: icons `GiHearts`, `GiCrystalShine`, `GiBackpack` beside the labels (`aria-hidden`).
Layout: the three cards in one column, full width; inside each, groups sit side by side with `flex-wrap` (Card 1: identity fields · PV/PM/PI · Defesa/Def.M/Iniciativa · the PV/PM chooser). Card 1 keeps its ref for the phone strip.

- [ ] **Step 1: Write the failing tests**:
  - Choosing RS for fogo stores `{ fire: 'RS' }`, shows the badge "RS", and the control is named "fogo: Resistente".
  - With Guarda on: an unset type shows "RS" and its name ends in "(Guarda)"; a `VU` type shows no badge; storage still holds `VU`.
  - No visible text "físico" or "RS Resistente ·" legend.
  - Each PV/PM/PI group contains an `svg` icon.
- [ ] **Step 2: Run** `npm run test --workspace @fug/web -- src/components/character` — FAIL.
- [ ] **Step 3: Implement**; update the CLAUDE.md Character Builder bullet (cards one per row, dice dropdowns, `lib/conditions.ts`, base vs current dice, folded raises, Affinity badges and Guarda).
- [ ] **Step 4: Run** `npm run test`, `npm run lint`, `npm run build` — PASS.
- [ ] **Step 5: Browser check** at 1280, 1024 and 375 px with the scratchpad harness if present (Review Focus 5), never touching the Reader's servers on ports 3000 and 5173.
- [ ] **Step 6: Commit** `feat(web): Affinity icons, vital icons and one row per card in the Character Builder`

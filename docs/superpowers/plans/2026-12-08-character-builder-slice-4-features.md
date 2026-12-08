# Character Builder, slice 4 (Features, free text) Implementation Plan

> One implementer builds this plan end to end, in task order, committing after each task.

**Goal:** A "Características" tab where the player adds Class sub-system options as typed entries, and a Peculiaridade picked from its Entries, through a dialog filtered by the character's Classes.

**Spec:** `docs/superpowers/specs/2026-12-07-character-builder-design.md`, section "Slice 4 (Features, free text): decisions". ADR `docs/adr/0006-character-features-as-entries.md` (the `feature` Entry Type is a later slice; no API change here).

## Global Constraints

- PT-BR copy. Kind labels exactly as the spec lists them, plus "Peculiaridade", "Atividade de acampamento", "Habilidade diversa". Tab "Características", button "Adicionar característica", toggle "Mostrar todos".
- Tab order after the merge with slice 3: Visão geral · Classes e Poderes · Feitiços · Características · Equipamento · Laços. Add `caracteristicas` after `feiticos`; do not add Equipamento (another agent does).
- Saved data: new field defaults empty; older records and files load; file version stays 1; nothing is deleted automatically.
- Style per CLAUDE.md / DESIGN.md (CSS-variable colours, no `dark:`, no colour opacity modifiers, `text-meta`/`text-label`, `tap`, 44 px touch targets). No Prettier config in apps/web.
- The dialog is a `role="dialog"` with `aria-modal="true"` and a title; Escape and a "Fechar" button close it; focus moves into it on open, stays inside while open, and returns to the button that opened it. (jsdom has no `showModal`.)

## Review Focus

1. Escape or Fechar with text typed: closes without adding; reopening starts clean.
2. An empty or whitespace name: "Adicionar" stays disabled.
3. A second Peculiaridade: the kind is disabled while one exists.
4. A Class removed after adding its features: they stay, listed under their kind.
5. A character from before this slice (no `features`) loads and saves; a saved Peculiaridade whose slug is gone shows "Entrada não encontrada: <name>" and can be removed.

## Task 1: Data (pure)

**Files:** new `apps/web/src/lib/features.ts`, `apps/web/src/lib/character/model.ts`, `storage.ts`, `markdown.ts`, tests.

**Interfaces:**
```ts
export type FeatureKind = 'alchemy' | 'infusion' | 'magitech' | 'project' | 'arcanum' | 'vehicle' | 'armor-module' | 'weapon-module' | 'support-module' | 'cookbook' | 'ingredient' | 'dance' | 'garden' | 'magiseed' | 'invocation' | 'key' | 'tone' | 'verse' | 'psychic-gift' | 'symbol' | 'therioform' | 'camp-activity' | 'misc' | 'peculiarity';
export const FEATURE_KINDS: readonly { id: FeatureKind; label: string; classes: string[] }[]; // class slugs; [] = always offered
export function offeredKinds(classSlugs: string[], classTraits: (slug: string) => string[]): FeatureKind[]; // 'project' for any Class with the 'projects' trait
export interface CharacterFeature { id: string; kind: FeatureKind; name: string; description: string; slug: string | null } // slug only for peculiarity
// Character.features: CharacterFeature[], [] in newCharacter
```
Check every class slug against the seed (`apps/api/src/database/seed-data/classes/`). Markdown gains "## Características" (before "## Laços"): `- **<kind label>:** <name>` plus ` (<description>)` when there is one, newlines collapsed to spaces.

- [ ] Write failing tests: `offeredKinds` for no Class (only the three always-offered and peculiarity), Dançarino, Inventor (includes project), Gourmet; storage default and round trip, unknown kind rejected with the existing import copy; exact Markdown lines.
- [ ] Implement; web tests, lint, build; commit `feat(web): Character Feature data for the Character Builder`.

## Task 2: The Características tab and dialog

**Files:** new `components/character/FeaturesTab.tsx`, `FeatureDialog.tsx`, `tabs.ts`, `pages/CharacterBuilderPages.tsx`, `OverviewTab.tsx` (line "Características: N" linking to the tab), `ExportButtons.tsx` if needed, `test/fixtures.ts` (behind `builder: true`), tests.

Tab: empty state "Nenhuma característica ainda." and the add button; otherwise features grouped by kind label, each with name, description, "Editar", "Remover". Dialog step 1: one button per offered kind; "Mostrar todos" shows all. Step 2: Nome and Descrição (Peculiaridade: a select of `peculiarity` Entries showing the chosen one's summary and requirement), a link to where the book lists the options (the Class page; `/regras/atividades-de-acampamento`; `/peculiaridades`; none for Habilidade diversa), "Adicionar" and "Voltar". Editing reuses step 2 with "Salvar".

- [ ] Write failing UI tests for Review Focus 1-5, the kinds offered for a character with Dançarino, "Mostrar todos", and focus returning to the add button after closing.
- [ ] Implement; `npm run test`, `npm run lint`, `npm run build`; add the Características tab to the CLAUDE.md Character Builder bullet; commit `feat(web): Características tab in the Character Builder`.

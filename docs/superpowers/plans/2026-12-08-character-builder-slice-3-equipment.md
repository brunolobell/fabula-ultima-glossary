# Character Builder, slice 3 (Equipment) Implementation Plan

> One implementer builds this plan end to end, in task order, committing after each task.

**Goal:** An "Equipamento" tab: owned items, four equipment slots that change Defesa, Def.M and Iniciativa, weapon attack lines, a zênites budget, and martial warnings.

**Spec:** `docs/superpowers/specs/2026-12-07-character-builder-design.md`, section "Slice 3 (Equipment): decisions".

## Global Constraints

- PT-BR copy, book terms: "Equipado", "Mochila", "mão principal", "mão secundária", "armadura", "escudo", "acessório", "marcial", "zênites" (z), "Defesa", "Def.M", "Iniciativa", "Precisão", "Dano", "RA".
- Tab order after the merge with slice 4: Visão geral · Classes e Poderes · Feitiços · Características · Equipamento · Laços. Add `equipamento` ("Equipamento") before `lacos`; do not add Características (another agent does).
- Budget: level ≤ 5 → 500; else 500 + 50 × level. Over budget only warns.
- Saved data: new field defaults empty; older records and files load; file version stays 1; nothing is deleted automatically.
- Style per CLAUDE.md / DESIGN.md (CSS-variable colours, no `dark:`, no colour opacity modifiers, `text-meta`/`text-label`, `tap`, 44 px touch targets). No Prettier config in apps/web.

## Review Focus

1. Two-handed weapon placed while the off hand holds a shield: the shield returns to the Mochila and stays owned.
2. Removing an equipped item, or the Duplo Escudeiro Skill while two shields are equipped: no crash; the second shield is shown with a warning and not deleted.
3. Armor strings in both capitalisations ("Dado de DES +1", "dado de DES +1") and plain numbers ("12") all count.
4. A saved item whose slug the database no longer has: "Entrada não encontrada: <name>", removable, contributes nothing.
5. A character from before this slice (no `equipment`) loads and saves.

## Task 1: Rules (pure)

**Files:** `apps/web/src/lib/character/model.ts`, `stats.ts`, `storage.ts`, `markdown.ts`, new `apps/web/src/lib/character/equipment.ts` and tests.

**Interfaces:**
```ts
// model.ts
export interface OwnedItem { id: string; slug: string; name: string }
export type SlotId = 'mainHand' | 'offHand' | 'armor' | 'accessory';
export interface CharacterEquipment { items: OwnedItem[]; slots: Record<SlotId, string | null> } // slot = item id
// Character.equipment, empty in newCharacter
// equipment.ts
budget(level: number): number
spent(ch, lookup): number
canEquip(ch, itemId, slot, lookup): boolean           // slot rules above
equip(ch, itemId, slot, lookup): Character            // guarded no-op; a two-handed weapon empties offHand; an item sits in one slot only
unequip(ch, slot): Character
addItem(ch, ref, id): Character
removeItem(ch, itemId): Character                     // also clears its slot
equippedNumbers(ch, lookup, dice): { defesa: number | null; defesaMagica: number | null; bonusDefesa: number; bonusDefMagica: number; iniciativa: number; unreadable: string[] }
martialWarnings(ch, lookup, classTraits): Record<SlotId, boolean>
```
`computeStats` gains an optional 3rd argument with the equipment lookup: Defesa = (armor value or current DES) + shield bonuses + adjustments; Def.M likewise with AST; Iniciativa = armor initiative + adjustments. Without it the numbers are unchanged. The Markdown copy gains "## Equipamento" (before "## Laços"): `- **Mão principal:** Nome` per filled slot, then `- **Mochila:** a, b`.

- [ ] Write failing tests for Review Focus 1, 3, 5, the budget (level 5 → 500, level 30 → 2000), shield in main hand only with `duplo-escudeiro`, `Dado de DES +1` with current die 8 → 9, `12` → 12, two shields add twice.
- [ ] Implement; run `npm run test --workspace @fug/web`, lint (web), build; commit `feat(web): equipment rules for the Character Builder`.

## Task 2: The Equipamento tab

**Files:** new `components/character/EquipmentTab.tsx` (split by file if over ~200 lines: slots, catalog), `tabs.ts`, `pages/CharacterBuilderPages.tsx`, `OverviewTab.tsx` (line "Equipamento: N itens" linking to the tab), `ExportButtons.tsx`, `cards/IdentityCard.tsx` callers of `computeStats`, `test/fixtures.ts` (behind `builder: true`: a martial and a basic armor, a shield, a one-handed and a two-handed weapon, a rare accessory), tests.

Content, top to bottom: "Gasto X z de Y z" (warning "Acima do orçamento" when over); four slot selects (options: owned items that `canEquip` there, plus "—"); each equipped weapon shows "Precisão (…) +N · Dano RA + N <tipo> · uma/duas mãos · corpo a corpo/à distância"; martial warning "Nenhuma classe permite este item marcial"; "Mochila" list with price and Remover; "Adicionar item": kind filter, name search, results with price and "Adicionar" (rare only when level > 5).

- [ ] Write failing UI tests: add an armor and equip it → Defesa on the first card changes; two-handed weapon disables the off hand; Review Focus 2 and 4; rare item not offered at level 5 and offered at level 6; budget warning.
- [ ] Implement; `npm run test`, `npm run lint`, `npm run build`; add the Equipment tab to the CLAUDE.md Character Builder bullet; commit `feat(web): Equipamento tab in the Character Builder`.

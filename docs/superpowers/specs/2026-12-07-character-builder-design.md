# Character Builder ("Criador de Personagem") — design

Status: approved by the user in conversation, 2026-12-07. Terms: `GLOSSARY.md` (Character Builder, Character Feature). Decision record: `docs/adr/0006-character-features-as-entries.md`.

## Intent

A Reader builds a Player's character of any level, keeps it in the browser, and copies or exports it. Picking a Class applies what the Class gives, and the page says how many Skills, Heroic Skills, Spells and Features are still to choose.

## Rules the builder enforces (Livro Básico p. 154-157, 227-229)

- Level 1 to 50, default 5. Each character level is one Skill Level in one Class; the Class's level is the sum of its Skill Levels.
- A Class has at most 10 levels; at 10 it is mastered and gives one Heroic Skill. At most 3 Classes not yet mastered.
- A level, Class or Heroic Skill that would break a rule cannot be added (the button is disabled). A level lowered below what is assigned shows a warning and disables every add; nothing is deleted.
- A Class gives its free benefits once it has at least one level: +5 PV (`hp`), +5 PM (`mp`), +2 PI (`ip`); five Classes give "+5 PV or +5 PM, your choice" (`hpOrMp`), chosen per character. Martial equipment, Rituals and Projects are listed.
- Heroic Skills: one per mastered Class, chosen only after a Class reaches level 10. Requirements are checked (Classes mastered, `alsoRequires` held); `note` is shown, not checked. Not repeatable means once.
- Attributes start at d8/d8/d8/d8; the base set may be any of d8/d8/d8/d8, d10/d8/d8/d6, d10/d10/d6/d6 (another combination warns). At levels 20 and 40 the player picks one Attribute to rise one die step, up to d12.
- PV = level + 5 × VIG + benefits; PM = level + 5 × VON + benefits; PI = 6 + benefits; Crise = PV ÷ 2 rounded down; Defesa = DES die; Def.M = AST die; Iniciativa = 0. Skill effects are not automated: the player adds manual adjustments ("+3 PV – Fortaleza").
- Equipment budget: 500z, or 500 + 50 × level above level 5; basic items only up to level 5, rare items too above it; over budget only warns.

## Layout

- `/criador-de-personagem`: "Meus personagens" (new, open, duplicate, delete, import). `/criador-de-personagem/:id`: the editor.
- Always visible (desktop: side panel; phone: a one-line strip with level, PV, PM, Defesa, Def.M, Iniciativa that opens): name, pronouns, level, Traits, Attributes, the numbers, Bonds (up to 6, folded by default).
- Tabs: **Classes e Poderes · Feitiços · Características · Equipamento** (tab in `?aba=`).
- Características starts empty; "Adicionar" opens a modal of kinds: those the character's Classes give plus Peculiaridade, Atividade de Acampamento and Habilidade diversa, with "mostrar todos".
- Equipamento: "Equipado" (main hand, off hand, armor, accessory; two-handed and shield rules) and "Mochila". Only equipped items change the numbers.

## Saving

- localStorage, auto-saved on every change; a character stores each Entry by `slug` plus a copy of its name, so a slug the database no longer has shows as "Entrada não encontrada: <name>" and can be removed.
- JSON export/import with a `format` and `version`. Markdown copy. Foundry projectfu PC export (slice 5).

## Links

Guide "Criar um personagem" (banner + the steps Classes, Atributos, Valores iniciais, and later Equipamento), Home (hero and Ferramentas row), the Ferramentas menu group, `/classes` ("Criar personagem" button), the Rule "Classes e Poderes".

## Slices

1. Core: page, level, Classes, Skills, Heroic Skills, Attributes, Traits, Bonds, numbers, saving, JSON, Markdown, links.
2. Spells: `grants` on Skill `details`, Feitiços tab.
3. Equipment tab.
4. Features tab with free text, Peculiarity, kinds filtered by Class.
5. Foundry export (check the projectfu PC JSON first).
6. Feature data, one kind per slice: the `feature` Entry Type (ADR 0006).

## Slice 1.5 (cards and tabs): decisions (2026-12-07, supersede "Layout" above where they differ)

- **Free benefits arrive when a Class is added**, before any Skill is taken (no level needed), and go away when the Class is removed. A "PV or PM" Class asks for the choice in the add step.
- **Three cards above the tabs**, full width, replacing the side panel and the phone strip; not pinned. On a phone they stack 1, 2, 3, and once Card 1 scrolls away a thin pinned strip shows Nv, PV, PM, PI.
  1. Name, pronouns, Nv, EXP, PV, PM, PI (each **current / maximum**: current editable, starts full; a broken-heart icon with the tooltip "Em Crise" beside PV when current PV ≤ Crise), zênites, Pontos de Fabula, Defesa, Def.M, Iniciativa. EXP starts 0, Pontos de Fabula 3, zênites 0.
  2. DES, AST, VIG, VON (current dice); an "Editar" toggle opens the base set and the level 20/40 raises.
  3. Affinities: the nine damage types, each with an icon, a tooltip and an accessible name ("fogo: Resistente"), set by hand to –, RS, IM, AB or VU (later slices may fill them from equipment and Features).
- **Tabs:** Visão geral (default) · Classes e Poderes · Feitiços · Características · Equipamento · Laços. Each tab appears with its slice; Visão geral and Laços come in slice 1.5.
  - Visão geral: the Traits (editable), the manual adjustments, and a summary of the other tabs, each line linking to its tab.
  - Laços: the existing form (up to 6, three emotion pairs).
- **Page header:** Copiar Markdown, Exportar arquivo and the save notice sit next to the character's name.
- The Markdown copy adds EXP, Pontos de Fabula, zênites and the Affinities. Saved characters without the new fields load with the defaults (file `version` stays 1).

## Slice 2 (Spells): decisions

Where Spells come from in our data (every Spell Entry belongs to Elementalista, Entropista or Espiritualista):

- **Magia Elemental, Magia Entrópica, Magia Espiritual** (Livro Básico p. 187, 191, 197): one Spell of that Class's list per Skill Level. These are *known* Spells.
- **Imitação Mágica** (Quimerista, p. 219): up to Skill Level + 2 Spells copied from a fera, monstro or planta. There is no list to pick from, so the player types each one (name, PM, target, duration, offensive, the creature's Species). They are *known*. The Heroic Skill **Domínio Quimérico** (p. 235, taken up to twice) adds 2 to that limit per take.
- **Forjar Feitiço** (Forjador de Almas, Codex Extra p. 53): one *offensive* Elementalista Spell per Skill Level. These are imbued, not learned, so they are not *known*.
- **Feitiços Extras** (Heroic Skill, p. 237): two *known* Spells, both from the same list (Elementalista, Entropista or Espiritualista).
- **Cometa, Esperança, Vulcão** (Heroic Skills, p. 236-241): each one *is* a supreme Spell of a Class. The tab lists them read-only; there is nothing to pick.
- The Inventor's magisferas belong to the Magitech Character Feature and wait for slice 6.

Rules:

- A Skill's or Heroic Skill's `details.grants` holds this in data. The count is per granting Skill: perLevel × Skill Level (+ base), or per take for a Heroic Skill. The add button is disabled at the limit, a Spell already known in that group cannot be picked twice, and a lowered Skill Level shows "Remova N feitiços" without deleting anything. Spells whose granting Skill was removed show under "Feitiços sem Poder" with a remove button.
- "Two from the same list": a pick is allowed while the sum, over lists, of ⌈picks from that list ÷ 2⌉ stays ≤ the number of takes.
- *Known* Spells count for a Heroic Skill's `alsoRequires` (Drenar Espírito and Drenar Vigor are Spells).
- Old saved characters and files have no `spells`: they load with none (the file `version` stays 1).

## Slice 2.5 (play state on the cards): decisions (2026-12-07, supersede slice 1.5 where they differ)

- **Each card is one full-width row**, stacked (character, Attributes, Affinities), its groups side by side and wrapping when they do not fit.
- **Attribute dice are dropdowns** (d6 to d12), no "Editar" button and no separate level 20/40 raise pickers: the dropdown sets the base die. A warning shows when the dice do not fit the level (below 20, not one of the three starting sets; from 20, the four sizes do not add to 34; from 40, to 36). Characters saved with raises keep the raised dice.
- **Conditions** (Livro Básico p. 94) are toggles on the Attributes card: Abalado (VON), Atordoado (AST), Enfurecido (DES, AST), Envenenado (VIG, VON), Fraco (VIG), Lento (DES), each one die step down, cumulative, never below d6.
- **Increase / decrease:** one up and one down toggle per Attribute, one step each, on or off. The current die is capped at d12 and floored at d6, and shown beside the dropdown when it differs ("d8 → d6"). Defesa and Def.M follow the current die; maximum PV and PM follow the base die (p. 227).
- **Crise** lights by itself on the same row (not clickable; the broken heart beside PV stays). **Guarda** is a toggle there and changes the Affinities shown, by the book's rule (p. 92): none → RS, VU → none, RS, IM and AB unchanged. The stored Affinity does not change.
- **Icons with tooltips** (name and one short sentence) on hover and keyboard focus; after a tap or click, the same text shows under the row.
- **Affinities show only the damage icon**, with the code as a small badge; clicking it opens a menu (–, RS, IM, AB, VU) whose entries explain each one.
- PV, PM and PI get an icon beside the label. Conditions, Guarda and increases/decreases are saved with the character and appear in the Markdown copy.

## Slice 3 (Equipment): decisions (2026-12-08)

- **Owned items and slots.** The character owns a list of items (the same item may be owned twice). "Equipado" has four slots: mão principal, mão secundária, armadura, acessório; "Mochila" is every owned item not in a slot. Artefatos stay in the Mochila.
- **Slot rules.** A one-handed weapon goes in either hand; a two-handed weapon goes in the main hand and keeps the off hand empty (what was there returns to the Mochila); a shield goes in the off hand, and in the main hand only with the Skill Duplo Escudeiro; armor and accessory each have their slot.
- **Numbers.** Armor "Dado de DES +N" / "Dado de AST +N" use the **current** die plus N; a plain number replaces the die. Shields add their "+N" to Defesa and Def.M (both shields with two). Armor Iniciativa is added. Manual adjustments still add on top. An unreadable value is ignored with a warning.
- **Martial items:** melee weapon, ranged weapon, armor and shield need the matching Class free benefit. Without it the shop's "Adicionar" is disabled, with a tooltip saying why (changed 2026-12-08; before, it only warned). Items already owned stay and their slot warns.
- **Money (changed 2026-12-08):** items are bought with the zênites field, which a new character starts at 500 z. Adding takes the price (no price takes 0), removing gives back what was paid, and "Adicionar" is disabled when the zênites are not enough. Above level 5 the tab shows the book's suggested starting money (500 + 50 × level); the player edits the field. There is no separate budget.
- **Catalog:** basic items and the Atlas custom weapon examples at any level; rare items only above level 5 (owned ones stay if the level drops).

## Slice 4 (Features, free text): decisions (2026-12-08)

- The Características tab starts empty; "Adicionar característica" opens a dialog of kinds: those the character's Classes give, plus Peculiaridade, Atividade de acampamento and Habilidade diversa; "Mostrar todos" lists every kind.
- Every kind is typed in (nome, descrição) except Peculiaridade, which is picked from its Entries; a character has at most one.
- No counts or limits until slice 6. Removing a Class keeps its features. A feature can be edited and removed.
- Kinds and the Class that gives each: Alquimia, Infusão, Tecnomagia (Inventor); Projeto (Classes with Projetos); Arcano (Arcanista); Veículo, Módulo de armadura, Módulo de arma, Módulo de suporte (Piloto); Receita, Ingrediente (Gourmet); Dança (Dançarino); Jardim, Magissemente (Floralista); Invocação (Invocador); Escala, Tom, Verso (Virtuoso); Dom (Esper); Símbolo (Simbolista); Terioforma (Mutante).

## Level changes (2026-12-08)

- Maximum PV and PM rise 1 per level. A current PV or PM below the maximum also moves by the levels gained or lost (never below 0); a full one stays full. This departs from the book (p. 227: current values unchanged) at the user's request.

## Non-goals

No server storage, accounts or write endpoints. No automation of Skill effects. No Forge weapons in the Equipment tab yet.

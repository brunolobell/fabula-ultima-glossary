# Character Builder, slice 5 (Foundry export) Implementation Plan

> One implementer builds this plan end to end, in task order, committing after each task. Answer the Open questions (end of file) with the user first.

**Goal:** From the character editor, copy or download the character as a Fultimator player JSON that a Fultimator importer turns into a Project FU (`projectfu`) character in Foundry VTT, saying what will not arrive.

**Architecture:** One pure converter in `apps/web/src/lib/character/foundry.ts` (same idea as `lib/creatureFoundry.ts`), one panel component that loads the Entry texts and offers the two buttons. No API, seed, database or saved-character change.

**Spec:** `docs/superpowers/specs/2026-12-07-character-builder-design.md` (slice 5: "check the projectfu PC JSON first").

## The target format (checked in source, 2026-12-08)

The file is Fultimator's player record plus `dataType: "pc"`. **The official `projectfu` system has no importer of its own**: the file is read by the `fu-parser` module, or by a v14 fork of the system. No live Foundry import has been tried yet (Task 4). No local player export was available (only NPC ones).

| Source | Commit | Files |
|---|---|---|
| Producer: https://github.com/fultimator/fultimator | `e18f124` | `src/components/Export.tsx` (adds `dataType`), `src/routes/player-gallery/player-gallery.jsx` (new-player shape: `name`, `lvl`, `info`, `attributes.willpower`, `stats`, `weapons[]`; `dataType="pc"`), `src/libs/classes.js` (`benefits`, `skillName`, `currentLvl`, `maxLvl`), `src/components/player/classes/EditPlayerClasses.jsx` (class record), `src/components/player/spells/EditPlayerSpells.jsx` (`spellType: "default"` record), `src/components/player/informations/EditPlayerQuirk.jsx` (`quirk`) |
| Main consumer: https://github.com/xeqi/fu-parser (module) | `096318c` (tag 1.0.0) | `src/apps/import-fultimator.ts` (`detectDataType`, `importFultimatorPC`, `STAT_MAPPING`, `CATEGORY_MAPPING`, `AFF_MAPPING`, `parseMpCost`, `getTargetingFromFultimatorTarget`), `src/external/fultimator.ts` (`Player`, `PC*` types: every key in the mapping below) |
| Same format: https://github.com/Dlico23/fu-parser | `390e9f9` | `src/apps/import-fultimator.ts` |
| Fork consumer: https://github.com/HugeFanboy/Foundry-v14-Fabula-Ultima | `95bb41d` | `module/integration/fultimator/fultimator-mapper.mjs` (`mapCharacter`), `fultimator-importer.mjs` (`planEquipment`) |
| System limits: https://github.com/League-of-Fabulous-Developers/FoundryVTT-Fabula-Ultima | `4d4f098` | `module/documents/actors/character/character-data-model.mjs` (level 5 to 50; PV/PM/PI `bonus` min 0; maximum formulas), `.../character-skill-tracker.mjs` (Class level = Skills linked by `system.class.value`), `module/documents/actors/actor.mjs` (`rest`), `.../common/bond-data-model.mjs`, `module/documents/items/armor/armor-data-model.mjs` (martial armor drops the DES die), `.../spell/spell-data-model.mjs` and `.../common/targeting-data-model.mjs` |

Do **not** follow `fultimator/src/types/Players.ts`: it is out of date (`will`, `currentSL`).

What the `fu-parser` module does that no file can change: it calls `rest(true)` (current PV, PM, PI arrive full), ignores `isEquipped`, and creates non-compendium Skills with no Class (Class levels show 0).

## Global Constraints

- PT-BR copy, with the book's terms (GLOSSARY.md). Names and texts in the file are our PT-BR ones; only the keys and enum values the importers match are English.
- Warn, never block (as the Laboratório Oroboros export does). Nothing is deleted or saved; `Character` and the builder's own file (`FILE_FORMAT`, version 1) do not change.
- The output never holds a value the system rejects, since one bad value fails the whole import: `lvl` 5 to 50, `modifiers.hp/mp/ip` >= 0, integers, `maxTargets` 0 to 5.
- `src/api/client.ts` stays the only place that talks to the backend. No write endpoints.
- Style per CLAUDE.md / DESIGN.md (`chip`, `text-meta`, `tap`, CSS-variable colours, no `dark:`). No Prettier config in `apps/web`: `--single-quote --trailing-comma all`, only on files you wrote.
- No `any`. `lib/character/` stays free of React.

## Review Focus

1. A level 1 to 4 character, or a negative PV adjustment: the file still imports (values clamped) and says what changed.
2. Clipboard after loading: Safari refuses `writeText` after an `await`, so texts load when the panel opens and the click copies synchronously. A refused clipboard points to the download.
3. The two JSON files get mixed up: the Foundry one is `<name>-foundry.json`, the builder's stays `<name>.json`.
4. A slug gone from the data, or a text request that fails: the export still works, with the stored name.
5. The Foundry sheet shows other numbers than ours with no explanation: every such difference is in `warnings` or `afterImport`.

## Mapping

Top level: `{ dataType: 'pc', name, lvl, info, attributes, stats, modifiers, affinities, classes, weapons, customWeapons: [], armor, shields, accessories, items, consumables: [], notes, quirk? }`. No `id`/`uid` (no importer reads them).

| Character | Target | Notes |
|---|---|---|
| `name` | `name` | `displayName(ch)` |
| `level` | `lvl` | `max(5, level)`; below 5 warns |
| `pronouns`, `identity`, `theme`, `origin` | `info.*` | `info.description: ''`, `info.imgurl: ''` |
| `exp`, `fabulaPoints`, `zenit` | `info.exp`, `info.fabulapoints`, `info.zenit` | |
| `attributes` des/ast/vig/von | `attributes.dexterity/insight/might/willpower` | base dice. Here `willpower`; in weapons and spells `will` |
| current and max PV, PM, PI | `stats.hp/mp/ip.{current,max}` | `currentValue` and `computeStats` |
| `adjustments` | `modifiers.hp/mp/ip/def/mdef/init` | summed per stat; hp/mp/ip floored at 0 (warns). `meleePrec`, `rangedPrec`, `magicPrec`: 0. All nine keys present. Notes of adjustments are lost, no warning |
| `bonds` | `info.bonds[]` `{name, admiration, inferiority, loyality, mistrust, affection, hatred}` | `loyality` is spelled so |
| `affinities` | `affinities.{physical, wind, bolt, dark, earth, fire, ice, light, poison}` | `'rs' \| 'im' \| 'ab' \| 'vu' \| ''`; `air` is `wind`; stored value, not the Guarda one |
| `conditions`, `guard`, `increased`, `decreased` | none | warning |
| `classes[]` | `classes[]` `{name, lvl, benefits, skills, heroic?, spells}` | `lvl = classLevel`. `benefits {hpplus, mpplus, ipplus, martials {melee, ranged, armor, shields}, rituals {ritualism}}` from `classBenefits` rules and `classTraitsOf`; a pending PV/PM choice gives 0 and warns |
| Skills | `skills[]` `{skillName, currentLvl, maxLvl, description}` | `maxLvl` from `SkillDetails.maxLevel`, else the level |
| `heroicSkills` | `classes[].heroic {name, description}` | one per Class of level 10: first free one listed in `requirements.classes`, else first free. Omit the key when none (an empty one creates "Unnamed Heroic Skill"). Left over: a note and a warning |
| `spells` | `classes[].spells[]` `{spellType: 'default', name, mp, maxTargets, targetDesc, duration, description, isOffensive, attr1?, attr2?}` | in the granting Skill's Class; for a Heroic Skill source, the Class that holds it, else the first. `orphanSpells` are left out with a warning. Supreme Spells go only as Heroic Skills |
| `features` (not Peculiaridade) | `notes[]` `{name: '<kind label>: <name>', description}` | the module makes one ability per note |
| Peculiaridade | `quirk {name, description, effect: ''}` | |
| owned weapons (all rarities) | `weapons[]` `{name, category, melee, ranged, type, hands, att1, att2, prec, damage, martial, cost, quality, isEquipped, damageBonus: false, damageReworkBonus: false, precBonus: false}` | main-hand weapon listed first (the fork fills hands in order) |
| armor | `armor[]` `{name, def, mdef, init, martial, cost, quality, isEquipped}` | common: the `N` of "Dado de DES/AST +N" (0 without). Martial: `def` is the printed number, `mdef` the AST `N` |
| shields | `shields[]` same keys | the `N` of "+N", 0 when absent; `init` 0 |
| accessories | `accessories[]` `{name, cost, quality, isEquipped}` | |
| artifacts, and items gone from the data | `items[]` `{name, description, value, quantity: 1}` | gone ones warn |
| slots | `isEquipped` | true only when `fitsSlot`; otherwise false and warns |

Value tables:

- Weapon categories: Adagas `Dagger`, Armas Arcanas `Arcane`, Arcos `Bow`, Armas de Arremesso `Thrown`, Armas de Fogo `Firearm`, Luta `Brawling`, Malhos `Flail`, Armas Pesadas `Heavy`, Espadas `Sword`, Lanças `Spear`.
- Damage: físico `physical`, ar `wind`, raio `bolt`, trevas `dark`, terra `earth`, fogo `fire`, gelo `ice`, luz `light`, veneno `poison`.
- Attributes in items: DES `dexterity`, AST `insight`, VIG `might`, VON `will`.
- Targets (`targetDesc`, `maxTargets`): Uma criatura `One creature`,1 · Até três criaturas `Up to three creatures`,3 · Pessoal `Self`,0 · Uma arma, Uma arma equipada `One equipped weapon`,1 · Especial `Special`,0 · anything else: kept as typed, 1.
- Duration: Cena `Scene`, Instantânea `Instantaneous`, anything else `Special` (the typed text goes into the description).
- PM: "10 × A" becomes "10 × T"; "até 20" becomes "20" and warns; otherwise `costOnly(text)`.
- Offensive Spells: `attr1: 'insight', attr2: 'will'`. A typed one warns (Quimerista may have chosen VIG + VON, which we do not store).
- A typed Spell's `description` lists its Species.
- Unknown category or damage type: `Brawling` / `physical` and a warning.

Warnings (this character differs), exact copy:

- `O Foundry não aceita nível abaixo de 5: o JSON usa nível 5.`
- `Ajuste negativo de {PV|PM|PI} não cabe no Foundry: o máximo ficará {n} acima.`
- `Condições, Guarda, aumentos e reduções não vão no JSON: ligue-os no Foundry.`
- `{Classe}: falta escolher PV ou PM; a Classe vai sem os +5.`
- `{Poder Heroico}: sem Classe dominada para recebê-lo; vai como anotação.`
- `{Feitiço}: sem Poder que o conceda; ficou de fora.`
- `{Feitiço}: o teste de Magia vai como AST + VON.`
- `{Feitiço}: o custo "até 20" vai como 20 PM.`
- `{Item}: não pode ficar em {espaço}; vai na mochila.`
- `Entrada não encontrada: {nome}; vai só com o nome.`
- `{Item}: categoria ou tipo de dano desconhecido; confira no Foundry.`

`afterImport` (importer limits, only the lines that apply):

- current below max: `No FU Parser, PV, PM e PI chegam cheios: ajuste para {pv}, {pm} e {pi}.`
- any Skill: `No FU Parser, os Poderes chegam sem Classe: escolha a Classe em cada um para o nível dela aparecer.`
- any equipped item: `No FU Parser, equipe à mão: {Mão principal: X, Armadura: Y…}.`
- shield in the main hand: `Confira os dois escudos: nenhum importador equipa os dois.`

## Task 1: The converter, without Classes and texts

**Files:** new `apps/web/src/lib/character/foundry.ts`, `foundry.test.ts`.

**Produces:**
```ts
export interface FoundryPc { /* the top-level keys above, each record typed */ }
export interface FoundryPcExport { pc: FoundryPc; warnings: string[]; afterImport: string[] }
/** `text` is an Entry's plain text; undefined falls back to its summary. */
export function characterToFoundry(
  ch: Character,
  lookup: Lookup,
  text: (slug: string) => string | undefined,
): FoundryPcExport;
```
Covers: identity, resources, attributes, stats, modifiers, bonds, affinities, state, equipment, and their warnings. `classes`, `notes` empty until Task 2.

- [ ] Write failing tests (inline fixture Entries, `newCharacter` as base):
  - empty character: `pc.dataType === 'pc'`, `lvl 5`, `info.fabulapoints 3`, `info.zenit 500`, nine `modifiers` all 0, `warnings` and `afterImport` `[]`.
  - level 12, dice des 10 / ast 8 / vig 8 / von 6, `current.pv 20`: `attributes` equals `{dexterity:10, insight:8, might:8, willpower:6}`; `stats.hp` equals `{current:20, max:52}`; one `afterImport` line naming 20.
  - level 3: `lvl 5`, the level warning. PV adjustments -5 and +2: `modifiers.hp 0`, warning says 3. Defesa -1: `modifiers.def -1`, no warning.
  - bond `['admiracao','desconfianca','odio']`: `{admiration:true, inferiority:false, loyality:false, mistrust:true, affection:false, hatred:true}`.
  - `{air:'RS', fire:'VU'}` with `guard: true`: `wind 'rs'`, `fire 'vu'`, `physical ''`; the state warning once.
  - sword (Espadas, "DES + VIG", +1, 6, físico, 1 hand, melee, martial, 200 z) equipped: `{category:'Sword', melee:true, ranged:false, type:'physical', hands:1, att1:'dexterity', att2:'might', prec:1, damage:6, martial:true, cost:200, isEquipped:true}`; a "AST + VON" weapon of `ar`: `att2 'will'`, `type 'wind'`.
  - armor common "Dado de DES +1" / "dado de AST +2": `def 1, mdef 2`; martial "11" / "Dado de AST": `def 11, mdef 0`; shield "+2" without Def.M: `def 2, mdef 0`.
  - two copies of one item give two records; an artifact lands in `items`; a gone slug lands in `items` with its warning; a shield in the main hand without `duplo-escudeiro`: `isEquipped false` and its warning.
- [ ] Implement; web tests, lint, build; commit `feat(web): Foundry player export, sheet and equipment`.

## Task 2: Classes, Skills, Spells, Features and texts

**Files:** `foundry.ts`, `foundry.test.ts`, new `apps/web/src/lib/plainText.ts`, `plainText.test.ts`.

**Produces:**
```ts
/** Slugs whose full text the file carries: Skills, Heroic Skills, Spells, equipment, Peculiaridade; unique, only those in the data. */
export function foundryTextSlugs(ch: Character, lookup: Lookup): string[];
/** Entry Markdown as text the importers can show: keeps **bold**, *italic*, line breaks and "- " lists. */
export function plainText(markdown: string, nameOf: (slug: string) => string | undefined): string;
```
`plainText`: `[[slug]]` becomes the name (else the slug with spaces), `[label](url)` the label, `## Título` becomes `**Título**`, `> ` is dropped, a table row becomes its cells joined by " | " and the separator row is dropped.

- [ ] Write failing tests:
  - `plainText('## A\n> Veja [[guarda-acao]] e [x](/y)', () => 'Guarda')` equals `'**A**\nVeja Guarda e x'`.
  - Guardião with NP 3 + NP 2: `lvl 5`, `benefits.hpplus 5`, `martials.armor true`, `skills[0].currentLvl 3`, no `heroic` key; `afterImport` has the Class line.
  - an `hpOrMp` Class: `'mp'` gives `mpplus 5, hpplus 0`; `null` gives both 0 and warns.
  - one Class at 10 and two Heroic Skills: first in `heroic`, second in `notes` with its warning.
  - Spell "10 × A", "Até três criaturas", "Instantânea", offensive: `{spellType:'default', mp:'10 × T', targetDesc:'Up to three creatures', maxTargets:3, duration:'Instantaneous', attr1:'insight', attr2:'will'}`, under the granting Skill's Class.
  - typed Spell, duration "1 rodada", offensive: `duration 'Special'`, description holds "1 rodada", the test warning. "até 20": `mp '20'`. Orphan Spell: absent, warned.
  - Feature `dance`: `notes` `{name:'Dança: Valsa'}`; Peculiaridade: `quirk.name`, not in `notes`; none: no `quirk` key.
  - `text` returning undefined: description is the Entry summary.
  - data coverage, over `seedEntries` from `apps/api/src/database/seed-data` (as `weaponForge.test.ts` imports seed files): a character owning every weapon, armor and shield gets no "desconhecido" warning; every Spell's target maps to an English `targetDesc` and its duration to `Scene` or `Instantaneous`. If the whole index does not type-check under the web tsconfig, import the equipment and Class files instead.
- [ ] Implement (reuse `spellGroups`, `orphanSpells`, `classLevel`, `FEATURE_KINDS`, `costOnly`); web tests, lint, build; commit `feat(web): Foundry player export, Classes, Feitiços and Características`.

## Task 3: The button

**Files:** new `components/character/FoundryExport.tsx` and test; `ExportButtons.tsx`; CLAUDE.md (Character Builder bullet: replace "The Foundry export ... come in later slices" with the export, the format and its source repos; keep the `feature` Entry Type as later); spec (a "Slice 5" decisions section).

**Where:** a third chip "Foundry" beside "Copiar Markdown" and "Exportar arquivo" in the editor header, `aria-expanded`, disabled while `stats` is null. It opens a panel below the row.

**Interface:**
```ts
export function FoundryExport(props: { character: Character; bySlug: ReadonlyMap<string, EntrySummary> }): JSX.Element;
```
Texts come from `useQueries` over `foundryTextSlugs` with `queryKey: ['entry', slug]` and `fetchEntry` (as `useAssemblyRules`), then `plainText(body, …)`. The converter runs on render.

Panel: title "Exportar para o Foundry"; line `No Foundry, use o módulo FU Parser ("Import Fultimator"), cole o JSON e desmarque "Prefer Compendium?".`; "Copiar JSON do Foundry" and "Baixar JSON do Foundry", disabled with "Carregando os textos…" until every request settles; `warnings` as a list under "Atenção"; `afterImport` under "Depois de importar"; polite status "JSON para o Foundry copiado." / "JSON para o Foundry baixado." / `Não foi possível copiar. Use "Baixar JSON do Foundry".` A failed request adds `Não foi possível carregar {n} texto(s); vai o resumo.` and does not disable the buttons.

- [ ] Write failing UI tests (`mockApi({ builder: true })`): panel closed by default; buttons disabled until texts load; copy writes a string whose parsed JSON has `dataType: 'pc'` and a Skill description from the Entry body; download name `nyx-foundry.json` (`personagem-foundry.json` when unnamed); rejected clipboard shows the fallback; one text request failing still enables copy and shows the line; "Exportar arquivo" is unchanged.
- [ ] Implement; `npm run test`, `npm run lint`, `npm run build`; commit `feat(web): export the character to Foundry from the editor`.

## Task 4: A real import (needs the user's Foundry)

- [ ] Ask the user to import a test character: level 12 or more, one mastered Class with a Heroic Skill, a "PV or PM" Class, a class Spell and a typed one, martial armor, shield, weapon, a bond, a Feature, a Peculiaridade. "Prefer Compendium?" unchecked (the compendium is in English; "Esper" and "Gourmet" would match by name and replace ours).
- [ ] Check on the sheet: name and Traits, dice, maximum PV/PM/PI, zênites, EXP, Pontos de Fabula, Affinities, bonds, every item, Defesa and Def.M after equipping. Record importer, module and system versions in the spec.
- [ ] If anything differs: add a failing test, fix, and correct the warnings; commit.

## Open questions

1. **Which importer do you use: the `fu-parser` module on the official system, or the v14 fork with its own "Import from Fultimator"?** Recommendation: the module (official system). The file is the same for both; with the fork only, drop `afterImport` except the two-shields line, and the panel instruction changes.
2. **Are the module's limits acceptable (Skills without Class, nothing equipped, PV/PM/PI full)?** The alternative is writing a Foundry actor JSON for "Import Data" straight from the system's data models: everything arrives linked and equipped, but it is more code and tied to the system version. Recommendation: ship the Fultimator file, and decide after Task 4.
3. **PT-BR names, or English names so the compendium's automation applies?** Recommendation: PT-BR. English names would be a data slice of its own (the Entries have none).
4. **Full Entry text on each item, or only the one-line summary?** Recommendation: full text (without it the sheet has no rules), at the cost of one request per distinct Entry when the panel opens. Summary only would remove `plainText`, `foundryTextSlugs` and the loading state.

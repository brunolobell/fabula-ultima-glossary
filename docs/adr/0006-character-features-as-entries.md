---
status: accepted
---

# Character Features are their own Entry Type, and Skills say what they grant

The Character Builder ("Criador de Personagem") has a Características tab, where a character adds the options of Class sub-systems that are not Skills or Spells: Dances, Verses (with their Keys and Tones), Symbols, Arcana, Therioforms, Magiseeds, Psychic Gifts, Piloto vehicles and modules, Inventor alchemy, infusions, magitech and projects, Gourmet ingredients and cookbook, Invocador invocations, Camp Activities and other abilities. The tab also says how many of each kind are left. Until now those options lived only as Markdown tables in each Class's `body` (and the Camp Activities as `##` sections of one Rule), so nothing could be picked from a list or counted.

Decision:

- A new Entry Type `feature` (shown "Característica", list `/caracteristicas` in the "Criação de Personagem" menu group, filters "Tipo", "Classe" and "Livro"). Its `details` are `{ kind, classSlug | null }`, plus `tier` (1 básica to 3 superior) for the Inventor's alchemy, infusions and magitech. `kind` is one of `dance`, `verse`, `key`, `tone`, `symbol`, `arcanum`, `therioform`, `magiseed`, `garden`, `psychic-gift`, `alchemy`, `infusion`, `magitech`, `project`, `armor-module`, `weapon-module`, `support-module`, `vehicle`, `cookbook`, `ingredient`, `invocation`, `camp-activity`, `misc`. The set matches the Foundry projectfu class-feature types, so the Foundry export maps them one to one.
- The Class's Markdown tables of those options are generated from the `feature` Entries (as the Transport tables are), and the Class page links to them. The Camp Activities Rule links to its `feature` Entries.
- A Skill's or Heroic Skill's `details` gain an optional `grants` (for example `{ spells: { lists: ['elementalista'], perLevel: 1, known: true } }`, where `spells` is a `SkillSpellGrant`, or, on a Skill only, `{ features: [{ kinds: ['dance'], perLevel: 1 }] }`, where each item is a `FeatureGrant`, one pool over one or more kinds), written by hand and checked by the seed validator. The Builder computes "N left" from it and disables the add button at zero. A kind is in at most one grant, so a character's features need no source. A kind without data, and `misc`, has no limit; Camp Activities have a fixed one (2, or 3 with the Peculiarity Irmãozão).
- The kinds are extracted one slice at a time. Until a kind has Entries, the modal falls back to free text (kind, name, description) with a link to the Class section.
- A Peculiarity stays its own Entry Type. The modal offers it as one more kind of Character Feature, but it is not a `feature` Entry.

## Considered options

- **Free text only.** Cheap, but it cannot count anything or offer a list, and the options would never be searchable or linkable.
- **The options inside the Class's `details`.** No new type or migration, but the options would get no page, search or `[[slug]]` link, and the Class list response would grow.

## Consequences

Adding the type needs a migration of `entries_type_enum` on every database, then `db:seed`, and the seed must wait until the new web is deployed: a web bundle from before the type crashes on a `feature` Entry (it has no `TYPE_INFO` for it). Order: deploy the web and API code, build, `migration:run`, `db:seed`. `src/api/types.ts` and `lib/entryTypes.ts` must mirror the new type.

import type {
  AdjustableStat,
  AttributeKey,
  Character,
  Die,
  Emotion,
  EntryRef,
  OwnedItem,
  SpellPick,
} from './model';
import { customSummary } from './customWeapon';
import { SLOT_LABEL, itemIn } from './equipment';
import { classLevel } from './levels';
import { DEFAULT_CUSTOM_NAME, displayName, SLOT_IDS } from './model';
import { ATTRIBUTE_LABEL, currentValue } from './stats';
import { CONDITIONS, GUARD } from '../conditions';
import { DAMAGE_LABEL, DAMAGE_ORDER, SPECIES_LABEL } from '../creatures';
import { groupFeatures } from '../features';
import { flavorLabel, recipeLine } from './cookbook';
import { costOnly, type SpellGroup } from './spells';
import type { Stats } from './stats';

const ATTRIBUTE_ORDER: AttributeKey[] = ['des', 'vig', 'ast', 'von'];

const EMOTION_LABEL: Record<Emotion, string> = {
  admiracao: 'admiração',
  inferioridade: 'inferioridade',
  lealdade: 'lealdade',
  desconfianca: 'desconfiança',
  afeto: 'afeto',
  odio: 'ódio',
};

const ADJUSTMENT_LABEL: Record<AdjustableStat, string> = {
  pv: 'PV',
  pm: 'PM',
  pi: 'PI',
  defesa: 'Defesa',
  defesaMagica: 'Def.M',
  iniciativa: 'Iniciativa',
};

function signed(n: number): string {
  return n >= 0 ? `+${n}` : `${n}`;
}

function section(title: string, lines: string[]): string[] {
  return lines.length > 0 ? [`## ${title}`, ...lines] : [];
}

/** A Spell Entry reads as its name; a typed Spell adds what was written. */
function spellText({ name, typed }: SpellPick): string {
  if (!typed) return name;
  const cost = costOnly(typed.mpCost);
  const facts = [
    cost && `${cost} PM`,
    typed.offensive && 'ofensivo',
    typed.species && SPECIES_LABEL[typed.species].toLowerCase(),
  ]
    .filter(Boolean)
    .join(', ');
  return facts ? `${name} (${facts})` : name;
}

/** What is on right now: Guarda, the Conditions, the increases and decreases. */
function stateText(ch: Character): string {
  const arrows = (keys: AttributeKey[], arrow: string) =>
    ATTRIBUTE_ORDER.filter((k) => keys.includes(k)).map(
      (k) => `${ATTRIBUTE_LABEL[k]} ${arrow}`,
    );
  return [
    ...(ch.guard ? [GUARD.label] : []),
    ...CONDITIONS.filter((c) => ch.conditions.includes(c.id)).map(
      (c) => c.label,
    ),
    ...arrows(ch.increased, '▲'),
    ...arrows(ch.decreased, '▼'),
  ].join(' · ');
}

/** A forged weapon: its name, then a line per Form, indented under it. */
function itemLines(prefix: string, item: OwnedItem): string[] {
  if (!item.custom) return [`- **${prefix}:** ${item.name}`];
  const name =
    item.name === DEFAULT_CUSTOM_NAME
      ? item.name
      : `${item.name} (arma personalizada)`;
  return [
    `- **${prefix}:** ${name}`,
    ...customSummary(item.custom).map((line) => `  - ${line}`),
  ];
}

/** A line per filled slot, then the Mochila (a forged weapon on its own line). */
function equipmentLines(ch: Character): string[] {
  const worn = SLOT_IDS.flatMap((slot) => {
    const item = itemIn(ch, slot);
    return item ? itemLines(SLOT_LABEL[slot], item) : [];
  });
  const equipped = new Set(Object.values(ch.equipment.slots));
  const loose = ch.equipment.items.filter((i) => !equipped.has(i.id));
  const bag = loose.filter((i) => !i.custom).map((i) => i.name);
  return [
    ...worn,
    ...(bag.length > 0 ? [`- **Mochila:** ${bag.join(', ')}`] : []),
    ...loose.filter((i) => i.custom).flatMap((i) => itemLines('Mochila', i)),
  ];
}

/**
 * The character as a Markdown sheet; empty sections and Traits are left out.
 * `dice` are the current ones, shown after the base die when they differ.
 */
export function characterMarkdown(
  ch: Character,
  stats: Stats,
  dice: Record<AttributeKey, Die>,
  spells?: { groups: SpellGroup[]; supreme: EntryRef[] },
): string {
  const head = [
    `# ${displayName(ch)}`,
    `Nível ${ch.level}${ch.pronouns.trim() ? ` · ${ch.pronouns.trim()}` : ''}`,
  ];

  const traits = (
    [
      ['Identidade', ch.identity],
      ['Tema', ch.theme],
      ['Origem', ch.origin],
    ] as const
  )
    .filter(([, value]) => value.trim())
    .map(([label, value]) => `**${label}:** ${value.trim()}`)
    .join(' · ');

  const table = [
    `| ${ATTRIBUTE_ORDER.map((k) => ATTRIBUTE_LABEL[k]).join(' | ')} |`,
    `| ${ATTRIBUTE_ORDER.map(() => '---').join(' | ')} |`,
    `| ${ATTRIBUTE_ORDER.map((k) =>
      dice[k] === ch.attributes[k]
        ? `d${dice[k]}`
        : `d${ch.attributes[k]} → d${dice[k]}`,
    ).join(' | ')} |`,
  ];

  const numbers = [
    `PV ${currentValue(ch, 'pv', stats)}/${stats.pv}`,
    `PM ${currentValue(ch, 'pm', stats)}/${stats.pm}`,
    `PI ${currentValue(ch, 'pi', stats)}/${stats.pi}`,
    `Crise ${stats.crise}`,
    `Defesa ${stats.defesa}`,
    `Def.M ${stats.defesaMagica}`,
    `Iniciativa ${stats.iniciativa}`,
  ].join(' · ');

  const resources = `EXP ${ch.exp} · Pontos de Fabula ${ch.fabulaPoints} · ${ch.zenit} z`;

  const affinities = DAMAGE_ORDER.filter((t) => ch.affinities[t])
    .map((t) => `${ch.affinities[t]} ${DAMAGE_LABEL[t]}`)
    .join(' · ');

  const classes = ch.classes.map((c) => {
    const skills = c.skills
      .map((s) => (s.level >= 2 ? `${s.name} (NP ${s.level})` : s.name))
      .join(', ');
    const line = `- **${c.name}** (nível ${classLevel(c)})`;
    return skills ? `${line}: ${skills}` : line;
  });

  const heroic = ch.heroicSkills.map((h) => `- ${h.name}`);

  const spellLines = (spells?.groups ?? [])
    .filter((g) => g.picks.length > 0)
    .map((g) => `- **${g.label}:** ${g.picks.map(spellText).join(', ')}`);
  if (spells && spells.supreme.length > 0) {
    const names = spells.supreme.map((s) => s.name).join(', ');
    const label =
      spells.supreme.length > 1 ? 'Feitiços supremos' : 'Feitiço supremo';
    spellLines.push(`- **${label}:** ${names}`);
  }

  const features = groupFeatures(ch.features).flatMap((g) =>
    g.features.map((f) => {
      const text = f.description.trim().replace(/\s*[\r\n]\s*/g, ' ');
      if (f.kind === 'ingredient' && f.flavor) {
        // A name left blank is the flavor's own: it adds nothing to the line.
        const named = f.name !== flavorLabel(f.flavor) ? f.name : '';
        const note = [named, text].filter(Boolean).join(': ');
        const line = `- **${g.kind.label}:** ${flavorLabel(f.flavor)} ×${f.quantity ?? 1}`;
        return note ? `${line} (${note})` : line;
      }
      const line = `- **${g.kind.label}:** ${f.kind === 'cookbook' ? recipeLine(f) : f.name}`;
      return text ? `${line} (${text})` : line;
    }),
  );

  const bonds = ch.bonds.map((b) => {
    const emotions = b.emotions.map((e) => EMOTION_LABEL[e]).join(', ');
    return emotions ? `- ${b.name}: ${emotions}` : `- ${b.name}`;
  });

  const adjustments = ch.adjustments.map((a) => {
    const line = `- ${signed(a.value)} ${ADJUSTMENT_LABEL[a.stat]}`;
    return a.note.trim() ? `${line}: ${a.note.trim()}` : line;
  });

  const blocks: string[][] = [head];
  if (traits) blocks.push([traits]);
  blocks.push(table, [numbers], [resources]);
  if (affinities) blocks.push([`**Afinidades:** ${affinities}`]);
  const state = stateText(ch);
  if (state) blocks.push([`**Estado:** ${state}`]);

  const sections = [
    ...section('Classes', classes),
    ...section('Poderes Heroicos', heroic),
    ...section('Feitiços', spellLines),
    ...section('Características', features),
    ...section('Equipamento', equipmentLines(ch)),
    ...section('Laços', bonds),
    ...section('Ajustes', adjustments),
  ];
  if (sections.length > 0) blocks.push(sections);

  return blocks.map((b) => b.join('\n')).join('\n\n');
}

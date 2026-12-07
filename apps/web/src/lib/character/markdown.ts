import type {
  AdjustableStat,
  AttributeKey,
  Character,
  Die,
  Emotion,
} from './model';
import { classLevel } from './levels';
import { displayName } from './model';
import { ATTRIBUTE_LABEL, currentValue } from './stats';
import { DAMAGE_LABEL, DAMAGE_ORDER } from '../creatures';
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

/** The character as a Markdown sheet; empty sections and Traits are left out. */
export function characterMarkdown(
  ch: Character,
  stats: Stats,
  dice: Record<AttributeKey, Die>,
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
    `| ${ATTRIBUTE_ORDER.map((k) => `d${dice[k]}`).join(' | ')} |`,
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

  const sections = [
    ...section('Classes', classes),
    ...section('Poderes Heroicos', heroic),
    ...section('Laços', bonds),
    ...section('Ajustes', adjustments),
  ];
  if (sections.length > 0) blocks.push(sections);

  return blocks.map((b) => b.join('\n')).join('\n\n');
}

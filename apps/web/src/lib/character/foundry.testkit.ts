import type { EntrySummary, EquipmentDetails } from '../../api/types';
import { characterToFoundry } from './foundry';
import { newCharacter, type Character, type OwnedItem } from './model';

export const T = '2026-01-01T00:00:00.000Z';

export function equipment(
  slug: string,
  name: string,
  details: Partial<EquipmentDetails> & { kind: EquipmentDetails['kind'] },
  summary = `Resumo de ${name}.`,
): EntrySummary {
  return {
    id: slug,
    slug,
    name,
    type: 'equipment',
    summary,
    source: 'livro-basico',
    page: 1,
    tags: [],
    details: { rarity: 'basic', martial: false, cost: 100, ...details },
  };
}

export const ENTRIES: EntrySummary[] = [
  equipment('espada', 'Espada', {
    kind: 'weapon',
    category: 'Espadas',
    accuracy: 'DES + VIG',
    accuracyBonus: 1,
    damage: 6,
    damageType: 'físico',
    hands: 1,
    range: 'melee',
    martial: true,
    cost: 200,
  }),
  equipment('cajado', 'Cajado', {
    kind: 'weapon',
    category: 'Armas Arcanas',
    accuracy: 'AST + VON',
    damage: 8,
    damageType: 'ar',
    hands: 2,
    range: 'ranged',
    notes: 'Sopra o vento.',
  }),
  equipment('esquisita', 'Arma esquisita', {
    kind: 'weapon',
    category: 'Armas Místicas',
    accuracy: 'DES + VIG',
    damage: 5,
    damageType: 'sombra',
    hands: 1,
    range: 'melee',
  }),
  equipment('tunica', 'Túnica', {
    kind: 'armor',
    defense: 'Dado de DES +1',
    magicDefense: 'dado de AST +2',
    initiative: -1,
  }),
  equipment('placa', 'Placa', {
    kind: 'armor',
    martial: true,
    defense: '11',
    magicDefense: 'Dado de AST',
    initiative: -3,
  }),
  equipment('escudo', 'Escudo', { kind: 'shield', defense: '+2' }),
  equipment('escudo-runico', 'Escudo rúnico', {
    kind: 'shield',
    martial: true,
    defense: '+2',
    magicDefense: '+2',
  }),
  equipment('anel', 'Anel', { kind: 'accessory', rarity: 'rare', cost: 500 }),
  equipment('reliquia', 'Relíquia', {
    kind: 'artifact',
    rarity: 'rare',
    cost: null,
  }),
];

export const bySlug = new Map(ENTRIES.map((e) => [e.slug, e]));

export const lookup = (slug: string) => bySlug.get(slug);

export const noText = () => undefined;

export const base = (over: Partial<Character> = {}): Character => ({
  ...newCharacter('c1', T),
  ...over,
});

/** Owns the slugs (item id = `<slug>#<n>`) and wears `slots`. */
export function owning(
  slugs: string[],
  slots: Partial<
    Record<'mainHand' | 'offHand' | 'armor' | 'accessory', string>
  > = {},
  over: Partial<Character> = {},
): Character {
  const items: OwnedItem[] = slugs.map((slug, i) => ({
    id: `${slug}#${i}`,
    slug,
    name: bySlug.get(slug)?.name ?? slug,
  }));
  const ch = base(over);
  return {
    ...ch,
    equipment: {
      items,
      slots: {
        mainHand: null,
        offHand: null,
        armor: null,
        accessory: null,
        ...slots,
      },
    },
  };
}

export const convert = (ch: Character) =>
  characterToFoundry(ch, lookup, noText);

export function entry(
  slug: string,
  name: string,
  type: EntrySummary['type'],
  details: unknown,
  summary = `Resumo de ${name}.`,
): EntrySummary {
  return {
    id: slug,
    slug,
    name,
    type,
    summary,
    source: 'livro-basico',
    page: 1,
    tags: [],
    details: details as EntrySummary['details'],
  };
}

export const classDetails = (traits: string[], hpOrMp?: true) => ({
  otherNames: [],
  freeBenefits: [],
  traits,
  ...(hpOrMp ? { hpOrMp } : {}),
  quote: null,
});

export const heroicDetails = (classes: string[]) => ({
  requirements: {
    classes,
    required: classes.length > 0 ? 1 : 0,
    alsoRequires: [],
    note: null,
  },
  repeatable: false,
});

export const spellDetails = (
  mpCost: string,
  target: string,
  duration: string,
  offensive: boolean,
) => ({ classSlug: 'elementalista', mpCost, target, duration, offensive });

export const MORE: EntrySummary[] = [
  entry(
    'guardiao',
    'Guardião',
    'class',
    classDetails(['hp', 'armor', 'shield', 'melee-weapon', 'rituals']),
  ),
  entry('dancarino', 'Dançarino', 'class', classDetails(['hp', 'mp'], true)),
  entry('elementalista', 'Elementalista', 'class', classDetails(['mp'])),
  entry('quimerista', 'Quimerista', 'class', classDetails(['mp'])),
  entry(
    'fortaleza',
    'Fortaleza',
    'skill',
    { classSlug: 'guardiao', maxLevel: 5 },
    'Sobe os PV.',
  ),
  entry('escudeiro', 'Escudeiro', 'skill', {
    classSlug: 'guardiao',
    maxLevel: 4,
  }),
  entry('danca', 'Dança', 'skill', { classSlug: 'dancarino', maxLevel: 4 }),
  entry('magia-elemental', 'Magia Elemental', 'skill', {
    classSlug: 'elementalista',
    maxLevel: 10,
    grants: { spells: { lists: ['elementalista'], perLevel: 1, known: true } },
  }),
  entry('imitacao-magica', 'Imitação Mágica', 'skill', {
    classSlug: 'quimerista',
    maxLevel: 1,
    grants: { spells: { lists: [], perLevel: 0, base: 2, known: false } },
  }),
  entry(
    'golpe-heroico',
    'Golpe Heroico',
    'heroic-skill',
    heroicDetails(['guardiao']),
  ),
  entry('bravura', 'Bravura', 'heroic-skill', heroicDetails(['dancarino'])),
  entry('livre', 'Livre', 'heroic-skill', heroicDetails([])),
  entry('feitico-extra', 'Feitiço Extra', 'heroic-skill', {
    ...heroicDetails(['elementalista']),
    grants: { spells: { lists: ['elementalista'], perLevel: 1, known: true } },
  }),
  entry(
    'raio',
    'Raio',
    'spell',
    spellDetails('10 × A', 'Até três criaturas', 'Instantânea', true),
  ),
  entry(
    'chama',
    'Chama',
    'spell',
    spellDetails('até 20', 'Uma criatura', 'Cena', false),
  ),
  entry(
    'escudo-magico',
    'Escudo Mágico',
    'spell',
    spellDetails('15', 'Pessoal', 'Cena', false),
  ),
  entry('voo', 'Voo', 'peculiarity', { requirement: null }, 'Você voa.'),
  entry(
    'valsa',
    'Valsa',
    'feature',
    { kind: 'dance', classSlug: 'dancarino' },
    'Gira.',
  ),
];
for (const e of MORE) bySlug.set(e.slug, e);

export const klass = (
  slug: string,
  name: string,
  skills: [string, string, number][],
  benefit: 'hp' | 'mp' | null = null,
) => ({
  slug,
  name,
  benefit,
  skills: skills.map(([s, n, level]) => ({ slug: s, name: n, level })),
});

export const GUARDIAO = (a: number, b: number) =>
  klass('guardiao', 'Guardião', [
    ['fortaleza', 'Fortaleza', a],
    ['escudeiro', 'Escudeiro', b],
  ]);

export const MASTERED = GUARDIAO(5, 4);

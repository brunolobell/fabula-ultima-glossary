import { vi } from 'vitest';
import type {
  CreatureDetails,
  Entry,
  EntryWithChildren,
  EquipmentDetails,
  FeatureKind,
  Role,
  SpellDetails,
} from '../api/types';
import { customWeaponRules } from '../../../api/src/database/seed-data/weapon-forge-data';
import { npcSpells } from '../../../api/src/database/seed-data/npc-spells-data';
import {
  quickAssemblyRoles,
  quickAssemblyRules,
} from '../../../api/src/database/seed-data/quick-assembly-data';

const base = {
  createdAt: '',
  updatedAt: '',
  tags: [] as string[],
  source: 'livro-basico' as const,
};

const tracos: Entry = {
  ...base,
  id: '1',
  slug: 'tracos',
  name: 'Traços',
  type: 'rule',
  summary: 'Todo personagem tem três Traços.',
  body: '## Os três Traços\n\n- **Identidade.** Uma frase curta.\n\nVeja [[como-lancar-um-feitico]].\n\n## Identidade\n\nTexto.\n\n## Tema\n\nTexto.\n\n## Origem\n\nTexto.',
  page: 34,
  details: {},
};

const comoLancar: Entry = {
  ...base,
  id: '2',
  slug: 'como-lancar-um-feitico',
  name: 'Como lançar um feitiço',
  type: 'rule',
  summary: 'Requisitos e seis passos para lançar um feitiço.',
  body: 'Teste de Magia: **(AST + VON)**.\n\n> **Exemplo:** o Raio exige teste.',
  page: 115,
  details: {},
};

const magiaElemental: Entry = {
  ...base,
  id: '3',
  slug: 'magia-elemental',
  name: 'Magia Elemental',
  type: 'skill',
  summary: 'Aprende um feitiço de Elementalista.',
  body: '',
  page: 187,
  details: { classSlug: 'elementalista', maxLevel: 10 },
};

// Three more Skills, so Elementalista can reach level 10 in the Character Builder.
const elementalSkill = (
  id: string,
  slug: string,
  name: string,
  maxLevel: number,
  page: number,
): Entry => ({
  ...magiaElemental,
  id,
  slug,
  name,
  summary: `${name}, Poder de Elementalista.`,
  page,
  details: { classSlug: 'elementalista', maxLevel },
});

const magiaRitualistica = elementalSkill(
  '60',
  'magia-ritualistica-elementalista',
  'Magia Ritualística',
  1,
  187,
);
const cataclismo = elementalSkill('61', 'cataclismo', 'Cataclismo', 5, 186);
const conjuracaoAstuta = elementalSkill(
  '62',
  'conjuracao-astuta',
  'Conjuração Astuta',
  5,
  186,
);

/** A Class whose free benefit is "+5 PV or +5 PM, your choice". */
const dancarino: Entry = {
  ...base,
  id: '63',
  slug: 'dancarino',
  name: 'Dançarino',
  type: 'class',
  source: 'high-fantasy',
  summary: 'Acrobata que dirige forças espirituais.',
  body: '',
  page: 138,
  details: {
    otherNames: ['Acrobata'],
    quote: null,
    freeBenefits: [
      'Aumenta permanentemente seus PV ou PM máximos em 5 (à sua escolha).',
    ],
    traits: ['hp', 'mp'],
    hpOrMp: true,
  },
};

const danca: Entry = {
  ...magiaElemental,
  id: '64',
  slug: 'danca',
  name: 'Dança',
  summary: 'Aprende uma Dança.',
  page: 139,
  source: 'high-fantasy',
  details: {
    classSlug: 'dancarino',
    maxLevel: 10,
    grants: { features: [{ kinds: ['dance'], perLevel: 1 }] },
  },
};

/** The Skills, Spell and Heroic Skill the Character Builder's Feitiços tab needs. */
const magiaElementalGranting: Entry = {
  ...magiaElemental,
  details: {
    classSlug: 'elementalista',
    maxLevel: 10,
    grants: {
      spells: { lists: ['elementalista'], perLevel: 1, known: true },
    },
  },
};

const refugioElemental: Entry = {
  ...base,
  id: '65',
  slug: 'refugio-elemental',
  name: 'Refúgio Elemental',
  type: 'spell',
  summary: 'Protege as criaturas de um tipo de dano.',
  body: '',
  page: 189,
  details: {
    classSlug: 'elementalista',
    mpCost: '5 × A',
    target: 'Até três criaturas',
    duration: 'Cena',
    offensive: false,
  },
};

const quimerista: Entry = {
  ...base,
  id: '66',
  slug: 'quimerista',
  name: 'Quimerista',
  type: 'class',
  summary: 'Imita os feitiços das criaturas.',
  body: '',
  page: 218,
  details: {
    otherNames: ['Druida'],
    quote: null,
    freeBenefits: ['Aumenta seus PM máximos em 5.'],
    traits: ['mp'],
  },
};

const imitacaoMagica: Entry = {
  ...base,
  id: '67',
  slug: 'imitacao-magica',
  name: 'Imitação Mágica',
  type: 'skill',
  summary: 'Aprende os feitiços de feras, monstros e plantas.',
  body: '',
  page: 219,
  details: {
    classSlug: 'quimerista',
    maxLevel: 10,
    grants: { spells: { lists: [], perLevel: 1, base: 2, known: true } },
  },
};

const vulcao: Entry = {
  ...base,
  id: '68',
  slug: 'vulcao',
  name: 'Vulcão',
  type: 'heroic-skill',
  summary: 'O feitiço supremo de Elementalista.',
  body: '',
  page: 241,
  details: {
    requirements: {
      classes: ['elementalista'],
      required: 1,
      alsoRequires: [],
      note: null,
    },
    repeatable: false,
    grants: { supremeSpell: { classSlug: 'elementalista' } },
  },
};

const raio: Entry = {
  ...base,
  id: '4',
  slug: 'raio',
  name: 'Raio',
  type: 'spell',
  summary: 'Um relâmpago contra o adversário.',
  body: 'Causa **(RA + 25)** pontos de dano de raio.',
  page: 189,
  details: {
    classSlug: 'elementalista',
    mpCost: '20',
    target: 'Uma criatura',
    duration: 'Instantânea',
    offensive: true,
  },
};

const elementalista: EntryWithChildren = {
  ...base,
  id: '5',
  slug: 'elementalista',
  name: 'Elementalista',
  type: 'class',
  summary: 'Conjurador que canaliza os elementos.',
  body: 'Siga as regras de [[como-lancar-um-feitico]].',
  page: 186,
  details: {
    otherNames: ['Feiticeiro'],
    quote: 'Ignore os avisos.',
    freeBenefits: ['Aumenta seus PM máximos em 5.'],
    traits: ['mp'],
  },
  children: [magiaElemental, raio],
};

const katana: Entry = {
  ...base,
  id: '6',
  slug: 'katana',
  name: 'Katana',
  type: 'equipment',
  summary: 'Arma básica marcial.',
  body: '',
  tags: ['equipamento', 'arma', 'espadas'],
  page: 131,
  details: {
    kind: 'weapon',
    rarity: 'basic',
    martial: true,
    cost: 200,
    category: 'Espadas',
    accuracy: 'DES + AST',
    accuracyBonus: 1,
    damage: 10,
    damageType: 'físico',
    hands: 2,
    range: 'melee',
    notes: null,
  },
};

// A second kind, so the "Tipo de item" filter row has a real choice.
const anel: Entry = {
  ...base,
  id: '8',
  slug: 'anel-de-prata',
  name: 'Anel de Prata',
  type: 'equipment',
  summary: 'Acessório simples.',
  body: '',
  tags: ['equipamento', 'acessório'],
  page: 140,
  details: {
    kind: 'accessory',
    rarity: 'basic',
    martial: false,
    cost: 100,
    notes: null,
  },
};

const criar: Entry = {
  ...base,
  id: '7',
  slug: 'criar-um-personagem',
  name: 'Criar um personagem',
  type: 'guide',
  summary: 'Os oito passos para criar um personagem.',
  body: 'Crie junto com o grupo.',
  page: 154,
  details: {
    order: 3,
    steps: [
      {
        title: 'Identidade',
        intro: 'Crie uma frase curta.',
        entries: ['tracos'],
      },
      { title: 'Tema', intro: 'Crie um ideal.', entries: ['tracos'] },
      {
        title: 'Classes',
        intro: 'Escolha duas ou três.',
        entries: ['elementalista'],
      },
    ],
  },
};

const feiticoPoderoso: Entry = {
  ...base,
  id: '20',
  slug: 'feitico-poderoso',
  name: 'Feitiço Poderoso',
  type: 'heroic-skill',
  summary: 'Seus feitiços causam 5 de dano adicional.',
  body: 'Seus feitiços causam **5 pontos de dano adicional**.',
  page: 236,
  details: {
    requirements: {
      classes: ['elementalista'],
      required: 1,
      alsoRequires: ['raio'],
      note: null,
    },
    repeatable: false,
  },
};

const pvExtras: Entry = {
  ...base,
  id: '21',
  slug: 'pv-extras',
  name: 'PV Extras',
  type: 'heroic-skill',
  summary: 'Aumenta permanentemente seus PV máximos em 10.',
  body: 'Aumente seus **PV máximos em 10**.',
  page: 239,
  details: {
    requirements: { classes: [], required: 0, alsoRequires: [], note: null },
    repeatable: false,
  },
};

const grilhoes: Entry = {
  ...base,
  id: '50',
  slug: 'grilhoes-do-coracao',
  name: 'Grilhões do Coração',
  type: 'peculiarity',
  source: 'high-fantasy',
  summary: 'Você segue os mandamentos de uma instituição que começa a questionar.',
  body: 'Crie um [[lacos]] com a instituição e **três mandamentos**.',
  page: 118,
  details: {
    requirement: 'Só com o Tema Dúvida; o Tema não pode mudar.',
  },
};

const voo: Entry = {
  ...base,
  id: '51',
  slug: 'voo',
  name: 'Voo',
  type: 'peculiarity',
  source: 'natural-fantasy',
  summary: 'Você sabe voar ou levitar.',
  body: 'Você sabe voar.',
  page: 122,
  details: { requirement: null },
};

const montariaTerrestre: Entry = {
  ...base,
  id: '30',
  slug: 'montaria-terrestre',
  name: 'Montaria terrestre',
  type: 'transport',
  summary: 'Cavalgadura genérica de terra.',
  body: 'Leva uma ou duas pessoas.',
  tags: ['transporte', 'montaria'],
  page: 125,
  details: {
    transportClass: 'mount',
    medium: 'land',
    cost: 200,
    passengers: 2,
    distance: { planetary: 2, interplanetary: null, interstellar: null },
  },
};

const veiculoPlanetario: Entry = {
  ...base,
  id: '31',
  slug: 'veiculo-planetario',
  name: 'Veículo planetário',
  type: 'transport',
  summary: 'Nave grande para viagens espaciais.',
  body: 'Leva muita gente.',
  tags: ['transporte', 'veículo'],
  source: 'techno-fantasy',
  page: 79,
  details: {
    transportClass: 'vehicle',
    medium: 'planetary',
    cost: 20000,
    passengers: 50,
    approximate: true,
    distance: { planetary: 4, interplanetary: 2, interstellar: 1 },
  },
};

const viagemAerea: Entry = {
  ...base,
  id: '32',
  slug: 'viagem-aerea',
  name: 'Viagem aérea',
  type: 'service',
  summary: 'Passagem de um dia pelo ar.',
  body: 'Pague para uma pessoa voar.',
  tags: ['serviço', 'viagem'],
  page: 125,
  details: { group: 'travel', medium: 'air', cost: 40 },
};

const descansoVila: Entry = {
  ...base,
  id: '33',
  slug: 'descanso-vila',
  name: 'Descanso (vila)',
  type: 'service',
  summary: 'Uma noite de descanso.',
  body: 'Pague para dormir uma noite.',
  tags: ['serviço', 'assentamento'],
  page: 125,
  details: { group: 'settlement', cost: 10 },
};

const cactonto: Entry = {
  ...base,
  id: '20',
  slug: 'cactonto',
  name: 'Cactonto',
  type: 'creature',
  summary: 'Cacto imponente do deserto que drena a água das vítimas.',
  body: '',
  tags: ['criatura'],
  page: 352,
  details: {
    level: 15,
    species: 'plant',
    rank: 'soldier',
    villain: false,
    traits: ['assustador', 'enorme', 'sensível à água', 'territorial'],
    attributes: { DES: 8, AST: 6, VIG: 12, VON: 6 },
    hp: 90,
    crisis: 45,
    mp: 55,
    initiative: 7,
    defense: { value: 0, fixed: false },
    magicDefense: 0,
    hasSpells: true,
    affinities: {
      air: 'resistant',
      earth: 'resistant',
      fire: 'resistant',
      ice: 'vulnerable',
      light: 'resistant',
    },
    attacks: [
      {
        name: 'Abraço Perfurador',
        range: 'melee',
        accuracy: 'VIG + VIG',
        accuracyBonus: 1,
        damage: 10,
        damageType: 'physical',
      },
      {
        name: 'Barragem de Espinhos',
        range: 'ranged',
        accuracy: 'DES + VIG',
        accuracyBonus: 1,
        damage: 5,
        damageType: 'physical',
      },
    ],
    spells: [
      {
        name: 'Drenar Umidade',
        mpCost: '10',
        target: 'Uma criatura',
        duration: 'Instantânea',
        offensive: true,
        accuracy: 'VIG + VON',
        accuracyBonus: 1,
        effect:
          'Causa (RA + 15) de dano de veneno e recupera metade dos PV perdidos pelo alvo.',
      },
    ],
    otherActions: [
      {
        name: 'Seiva de Cactonto',
        effect:
          'Se recupera de fraco e lento e ataca com Barragem de Espinhos.',
      },
    ],
    specialRules: [
      { name: 'Planta', effect: 'É imune a abalado, atordoado e enfurecido.' },
    ],
  },
};

/** A Creature Group of the Livro Básico shape, for `mockApi({ groups: true })`. */
const ghost = (
  id: string,
  slug: string,
  name: string,
  level: number,
  species: 'undead' | 'beast',
  hp: number,
): Entry => ({
  ...cactonto,
  id,
  slug,
  name,
  summary: `${name} assombra as ruínas.`,
  page: 340,
  details: {
    ...(cactonto.details as CreatureDetails),
    level,
    species,
    hp,
    crisis: Math.floor(hp / 2),
    groupSlug: 'fantasmas',
  },
});

const espectro = ghost('30', 'espectro', 'Espectro', 20, 'undead', 100);
const aparicao = ghost('31', 'aparicao', 'Aparição', 25, 'undead', 130);

const fantasmas: EntryWithChildren = {
  ...base,
  id: '32',
  slug: 'fantasmas',
  name: 'Fantasmas',
  type: 'creature',
  summary: 'Almas que não encontraram descanso.',
  body: 'Os fantasmas **sempre** aparecem em bando. [[tracos]]',
  tags: ['criatura'],
  page: 340,
  details: { group: true },
  children: [espectro, aparicao],
};

/** A Bestiary Vol. I champion, for `mockApi({ vol1: true })`. */
const dragaoArboreo: Entry = {
  ...cactonto,
  id: '40',
  slug: 'dragao-arboreo',
  name: 'Dragão Arbóreo',
  source: 'bestiary-vol-1',
  summary: 'Dragão ancestral cujas escamas seguem as estações.',
  page: 95,
  details: {
    ...(cactonto.details as CreatureDetails),
    level: 40,
    rank: 'champion',
    championX: 3,
    role: 'support',
    flags: ['solo', 'unique'],
    villain: true,
    originalName: 'Arboreal Dragon',
    hp: 360,
    crisis: 180,
  },
};

const ROLE_SLUG: Record<Role, [string, string]> = {
  brute: ['montagem-rapida-bruto', 'Montagem Rápida: Bruto'],
  hunter: ['montagem-rapida-cacador', 'Montagem Rápida: Caçador'],
  mage: ['montagem-rapida-mago', 'Montagem Rápida: Mago'],
  saboteur: ['montagem-rapida-sabotador', 'Montagem Rápida: Sabotador'],
  sentinel: ['montagem-rapida-sentinela', 'Montagem Rápida: Sentinela'],
  support: ['montagem-rapida-apoio', 'Montagem Rápida: Apoio'],
};

const quickAssembly: Entry = {
  ...base,
  id: '30',
  slug: 'montagem-rapida',
  name: 'Montagem Rápida',
  type: 'rule',
  source: 'bestiary-vol-1',
  summary: 'Método para montar um NPC depressa.',
  body: 'Escolha uma função e copie o perfil.',
  page: 25,
  details: quickAssemblyRules,
};

const quickAssemblyRoleRules: Entry[] = (Object.keys(ROLE_SLUG) as Role[]).map(
  (role, i) => ({
    ...base,
    id: String(31 + i),
    slug: ROLE_SLUG[role][0],
    name: ROLE_SLUG[role][1],
    type: 'rule' as const,
    source: 'bestiary-vol-1' as const,
    summary: `Perfil da função ${role}.`,
    body: '',
    page: 30 + i * 4,
    details: quickAssemblyRoles[role],
  }),
);

const npcSpellsRule: Entry = {
  ...base,
  id: '40',
  slug: 'feiticos-de-npc',
  name: 'Feitiços de NPC',
  type: 'rule',
  summary: 'Os feitiços que um NPC pode aprender.',
  body: '',
  page: 310,
  details: { forge: 'npc-spells', spells: npcSpells },
};

const fulgur: Entry = {
  ...base,
  id: '41',
  slug: 'fulgur',
  name: 'Fulgur',
  type: 'spell',
  summary:
    'Uma onda elétrica: causa (RA + 15) pontos de dano a cada alvo atingido.',
  body: '',
  page: 188,
  details: {
    classSlug: 'elementalista',
    mpCost: '10 × A',
    target: 'Até três criaturas',
    duration: 'Instantânea',
    offensive: true,
  },
};

/** A Dança, as the seed writes it: a `feature` Entry of the Dançarino. */
const dance = (
  id: string,
  slug: string,
  name: string,
  summary: string,
  page: number,
): Entry => ({
  ...base,
  id,
  slug,
  name,
  type: 'feature',
  source: 'high-fantasy',
  summary,
  body: '**Duração:** instantânea',
  page,
  tags: ['característica', 'dança', 'dançarino'],
  details: { kind: 'dance', classSlug: 'dancarino' },
});
const dancaDoAnjo = dance(
  '90',
  'danca-do-anjo',
  'Dança do Anjo',
  'Resistência ou dano de luz.',
  140,
);
const dancaDoLeao = dance(
  '91',
  'danca-do-leao',
  'Dança do Leão',
  'Recupera uma condição.',
  140,
);

const DETAILS: Record<string, Entry | EntryWithChildren> = Object.fromEntries(
  [
    tracos,
    comoLancar,
    magiaElemental,
    raio,
    elementalista,
    katana,
    anel,
    feiticoPoderoso,
    pvExtras,
    montariaTerrestre,
    veiculoPlanetario,
    viagemAerea,
    descansoVila,
    cactonto,
    quickAssembly,
    ...quickAssemblyRoleRules,
    npcSpellsRule,
    fulgur,
    criar,
    dancaDoAnjo,
    dancaDoLeao,
  ].map((e) => [e.slug, 'children' in e ? e : { ...e, children: [] }]),
);

/** Feitiços Extras and the two other Spell lists it picks from. */
const spellListClass = (id: string, slug: string, name: string): Entry => ({
  ...quimerista,
  id,
  slug,
  name,
});
const spellOfList = (
  id: string,
  slug: string,
  name: string,
  classSlug: string,
): Entry => ({
  ...refugioElemental,
  id,
  slug,
  name,
  details: { ...(refugioElemental.details as SpellDetails), classSlug },
});
const feiticosExtras: Entry = {
  ...pvExtras,
  id: '69',
  slug: 'feiticos-extras',
  name: 'Feitiços Extras',
  details: {
    requirements: { classes: [], required: 0, alsoRequires: [], note: null },
    repeatable: false,
    grants: {
      spells: {
        lists: ['elementalista', 'entropista', 'espiritualista'],
        perLevel: 2,
        sameList: true,
        known: true,
      },
    },
  },
};
const spellListEntries: Entry[] = [
  feiticosExtras,
  spellListClass('70', 'entropista', 'Entropista'),
  spellListClass('71', 'espiritualista', 'Espiritualista'),
  spellOfList('72', 'acelerar', 'Acelerar', 'entropista'),
  spellOfList('73', 'aura', 'Aura', 'espiritualista'),
];

/** The Character Builder's Equipamento tab (Katana and Anel are always served). */
const item = (
  id: string,
  slug: string,
  name: string,
  details: EquipmentDetails,
): Entry => ({
  ...katana,
  id,
  slug,
  name,
  summary: `${name}.`,
  tags: ['equipamento'],
  details,
});
const equipmentEntries: Entry[] = [
  item('80', 'camisa-de-seda', 'Camisa de seda', {
    kind: 'armor',
    rarity: 'basic',
    martial: false,
    cost: 100,
    defense: 'Dado de DES +1',
    magicDefense: 'dado de AST +2',
    initiative: -1,
  }),
  item('81', 'cota-de-placas', 'Cota de placas', {
    kind: 'armor',
    rarity: 'basic',
    martial: true,
    cost: 400,
    defense: '12',
    magicDefense: 'Dado de AST',
    initiative: -4,
  }),
  item('82', 'escudo-de-bronze', 'Escudo de bronze', {
    kind: 'shield',
    rarity: 'basic',
    martial: false,
    cost: 100,
    defense: '+2',
  }),
  item('83', 'adaga-de-aco', 'Adaga de aço', {
    kind: 'weapon',
    rarity: 'basic',
    martial: false,
    cost: 150,
    category: 'Adagas',
    accuracy: 'DES + AST',
    accuracyBonus: 1,
    damage: 4,
    damageType: 'físico',
    hands: 1,
    range: 'melee',
  }),
  item('84', 'anel-de-fogo', 'Anel de Fogo', {
    kind: 'accessory',
    rarity: 'rare',
    martial: false,
    cost: 800,
  }),
];

/** The Rule whose numbers the Custom Weapon forge of the Equipamento tab reads. */
const armasPersonalizadas: Entry = {
  ...base,
  id: '86',
  slug: 'armas-personalizadas',
  name: 'Armas Personalizadas',
  type: 'rule',
  summary: 'Monte uma arma personalizada.',
  body: '',
  page: 106,
  details: customWeaponRules,
};

/** The Class and Skill that put a shield in the main hand. */
const guardiao: Entry = {
  ...quimerista,
  id: '85',
  slug: 'guardiao',
  name: 'Guardião',
  summary: 'Protetor de armadura.',
  page: 202,
  details: {
    otherNames: [],
    quote: null,
    freeBenefits: ['Pode equipar armaduras e escudos marciais.'],
    traits: ['hp', 'armor', 'shield'],
  },
};
const duploEscudeiro: Entry = {
  ...magiaElemental,
  id: '86',
  slug: 'duplo-escudeiro',
  name: 'Duplo Escudeiro',
  summary: 'Um escudo também na mão dominante.',
  page: 203,
  details: { classSlug: 'guardiao', maxLevel: 1 },
};

/** The Character Builder's Características tab: what is picked, and who grants it. */
const option = (
  id: string,
  slug: string,
  name: string,
  kind: FeatureKind,
  classSlug: string | null,
  tier?: 1 | 2 | 3,
): Entry => ({
  ...dancaDoAnjo,
  id,
  slug,
  name,
  summary: `${name}, em resumo.`,
  details: { kind, classSlug, ...(tier && { tier }) },
});
const virtuoso: Entry = {
  ...dancarino,
  id: '92',
  slug: 'virtuoso',
  name: 'Virtuoso',
  summary: 'Músico mágico.',
  page: 148,
  details: {
    otherNames: [],
    quote: null,
    freeBenefits: ['Aumenta permanentemente seus PM máximos em 5.'],
    traits: ['mp'],
  },
};
const magicanto: Entry = {
  ...danca,
  id: '93',
  slug: 'magicanto',
  name: 'Magicanto',
  page: 149,
  details: {
    classSlug: 'virtuoso',
    maxLevel: 10,
    grants: {
      features: [
        {
          kinds: ['key', 'tone'],
          perLevel: 1,
          base: 1,
          atLeastOne: ['key', 'tone'],
        },
      ],
    },
  },
};
const irmaozao: Entry = {
  ...voo,
  id: '94',
  slug: 'irmaozao',
  name: 'Irmãozão',
  summary: 'Cuida do grupo no acampamento.',
  page: 125,
};
/** The Gourmet, its Poder Culinária (a carry limit, no grant) and four recipe effects. */
const gourmet: Entry = {
  ...dancarino,
  id: '110',
  slug: 'gourmet',
  name: 'Gourmet',
  source: 'natural-fantasy',
  summary: 'Cozinha iguarias de efeitos sorteados.',
  page: 148,
  details: {
    otherNames: [],
    quote: null,
    freeBenefits: ['Aumenta permanentemente seus Pontos de Inventário em 2.'],
    traits: ['ip', 'projects'],
  },
};
const culinaria: Entry = {
  ...danca,
  id: '111',
  slug: 'culinaria',
  name: 'Culinária',
  source: 'natural-fantasy',
  summary: 'Combina ingredientes em iguarias.',
  page: 149,
  details: { classSlug: 'gourmet', maxLevel: 5 },
};
const recipeEffect = (
  id: string,
  slug: string,
  name: string,
  choice?: 'condition' | 'damage-type' | 'attribute',
): Entry => ({
  ...option(id, slug, name, 'cookbook', 'gourmet'),
  source: 'natural-fantasy',
  page: 152,
  details: { kind: 'cookbook', classSlug: 'gourmet', ...(choice && { choice }) },
});
const gourmetEntries: Entry[] = [
  gourmet,
  culinaria,
  recipeEffect('112', 'causar-condicao', 'Causar condição', 'condition'),
  recipeEffect('113', 'causar-dano', 'Causar dano', 'damage-type'),
  recipeEffect('114', 'dado-maior', 'Dado maior', 'attribute'),
  recipeEffect('115', 'recuperar-pv', 'Recuperar PV'),
];

const featureEntries: Entry[] = [
  option('95', 'danca-do-unicornio', 'Dança do Unicórnio', 'dance', 'dancarino'),
  virtuoso,
  magicanto,
  option('96', 'escala-da-chama', 'Escala da Chama', 'key', 'virtuoso'),
  option('97', 'escala-da-geada', 'Escala da Geada', 'key', 'virtuoso'),
  option('98', 'tom-agitado', 'Tom Agitado', 'tone', 'virtuoso'),
  irmaozao,
  option('99', 'colheita', 'Colheita', 'camp-activity', null),
  option('100', 'porcao-dupla', 'Porção Dupla', 'camp-activity', null),
  option('101', 'sono-profundo', 'Sono Profundo', 'camp-activity', null),
  {
    ...danca,
    id: '102',
    slug: 'invocacao',
    name: 'Invocação',
    page: 155,
    source: 'natural-fantasy',
    details: { classSlug: 'invocador', maxLevel: 3 },
  },
  option(
    '103',
    'aero-explosao',
    'Aero Explosão',
    'invocation',
    'invocador',
    1,
  ),
  option(
    '104',
    'aero-praga',
    'Aero Praga',
    'invocation',
    'invocador',
    2,
  ),
  option(
    '105',
    'brisa',
    'Brisa',
    'invocation',
    'invocador',
    3,
  ),
];

const HEAVY_FORGES = ['quick-assembly', 'quick-assembly-role', 'npc-spells'];

const summaryOf = ({
  id,
  slug,
  name,
  type,
  summary,
  source,
  page,
  tags,
  details,
}: Entry) => ({
  id,
  slug,
  name,
  type,
  summary,
  source,
  page,
  tags,
  // Like the API: the big assembler Rules reach the list as their marker only.
  details: HEAVY_FORGES.includes((details as { forge?: string }).forge ?? '')
    ? { forge: (details as { forge: string }).forge }
    : details,
});

const fold = (s: string) =>
  s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Stubs fetch with the fixtures; returns the mock to assert on. */
/**
 * `stale`: serve the Quick Assembly Rules as an older seed wrote them (no Negative
 * Skills), as a browser can when it holds a cached response from before a re-seed.
 * `groups`: also serve the Creature Group "Fantasmas" and its two members.
 * `builder`: also serve three more Elementalista Skills (max NP 1, 5 and 5),
 * the "PV or PM" Class Dançarino with one Skill, and what grants Spells (Magia
 * Elemental, a Quimerista with Imitação Mágica, a non-offensive Spell and the
 * supreme Heroic Skill Vulcão), two armors, a shield, a one-handed weapon, the
 * Rule "Armas Personalizadas" (the forge of the Equipamento tab), a
 * rare accessory, the Guardião with Duplo Escudeiro and the two
 * Peculiarities, for the Character Builder. Also what its Características tab
 * picks: a third Dança, the Virtuoso with Magicanto (two Escalas, one Tom),
 * the Peculiaridade Irmãozão and three camp activities, and what it lists
 * read-only: the Poder Invocação and three Invocações (Explosão, Praga, Brisa),
 * and the Gourmet with Culinária and four recipe effects (a condition, a damage
 * type and an Attribute to choose, and one with no choice).
 * `spellLists`: also serve Feitiços Extras, with the Entropista and
 * Espiritualista Classes and one Spell of each.
 */
export function mockApi({
  stale = false,
  groups = false,
  vol1 = false,
  peculiarities = false,
  builder = false,
  spellLists = false,
}: {
  stale?: boolean;
  groups?: boolean;
  vol1?: boolean;
  peculiarities?: boolean;
  builder?: boolean;
  spellLists?: boolean;
} = {}) {
  const extra: Entry[] = [
    ...(peculiarities || builder ? [grilhoes, voo] : []),
    ...(builder
      ? [
          magiaElementalGranting,
          magiaRitualistica,
          cataclismo,
          conjuracaoAstuta,
          dancarino,
          danca,
          refugioElemental,
          quimerista,
          imitacaoMagica,
          vulcao,
          ...equipmentEntries,
          armasPersonalizadas,
          guardiao,
          duploEscudeiro,
          ...featureEntries,
          ...gourmetEntries,
        ]
      : []),
    ...(spellLists ? spellListEntries : []),
    ...(vol1 ? [dragaoArboreo] : []),
    ...(groups ? [fantasmas, espectro, aparicao] : []),
  ];
  const table: Record<string, Entry | EntryWithChildren> = {
    ...DETAILS,
    ...Object.fromEntries(
      extra.map((e) => [e.slug, 'children' in e ? e : { ...e, children: [] }]),
    ),
  };
  const older = <T extends { slug: string; details: unknown }>(entry: T): T =>
    stale && entry.slug === 'montagem-rapida'
      ? {
          ...entry,
          details: { ...(entry.details as object), negativeSkills: undefined },
        }
      : entry;
  const fetchMock = vi.fn(async (input: string) => {
    const url = new URL(input, 'http://localhost');
    if (url.pathname === '/api/entries') {
      const q = fold(url.searchParams.get('search') ?? '');
      const list = Object.values(table)
        .filter((e) => fold(`${e.name} ${e.summary} ${e.body}`).includes(q))
        .map(summaryOf);
      return { ok: true, status: 200, json: async () => list };
    }
    const entry = table[url.pathname.replace('/api/entries/', '')];
    return entry
      ? { ok: true, status: 200, json: async () => older(entry) }
      : { ok: false, status: 404, json: async () => ({}) };
  });
  vi.stubGlobal('fetch', fetchMock);
  return fetchMock;
}

import { SkillSpellGrant } from '../../../entries/entry-types';
import { slugify } from '../../../entries/slug';
import { feature, featureTable, Of } from '../helpers';

/**
 * The Inventor's engenhocas (Livro Básico p. 208-211): three kinds, each with
 * a basic, an advanced and a superior tier, in the book's order. The Poder
 * Engenhocas gives one tier step per Skill Level, and a tier needs the one
 * below it. The Class file appends the entries to its array. The numbers live
 * here only: the Class tables are generated from them.
 */

const CLASS = 'Inventor';

const TIER_NAME = ['básica', 'avançada', 'superior'] as const;
const NEEDS = (what: string, tier: 1 | 2 | 3) =>
  tier === 1
    ? `É o primeiro degrau de ${what}: as versões avançada e superior exigem esta.`
    : `Exige ter a versão ${TIER_NAME[tier - 2]} de ${what}.`;

// ---- Alquimia (p. 208) -------------------------------------------------------

interface Mixture {
  entry: Of<'feature'>;
  cost: number;
  dice: number;
}

const mixture = (tier: 1 | 2 | 3, cost: number, dice: number): Mixture => ({
  cost,
  dice,
  entry: feature('alchemy', CLASS, {
    name: `Alquimia ${TIER_NAME[tier - 1]}`,
    page: 208,
    tier,
    summary: `Mistura que custa ${cost} PI e rola ${dice}d20: um dado define o alvo, outro o efeito.`,
    body: `**Custo:** ${cost} PI

**Dados:** ${dice}d20

Com a ação [[inventario]] você prepara uma poção, gastando esses PI. Role ${dice}d20, use um dado na tabela de alvo e outro na tabela de efeito, e descarte os demais. Depois descreva como a mistura se parece. As duas tabelas estão na página da classe [[inventor]].

${NEEDS('alquimia', tier)} Veja o Poder [[engenhocas]].`,
  }),
});

const mixtures: Mixture[] = [
  mixture(1, 3, 2),
  mixture(2, 4, 3),
  mixture(3, 5, 4),
];

export const alchemyTable = featureTable(
  ['Mistura', 'Custo de PI', 'Dados'],
  mixtures,
  (m) => m.entry,
  (m) => [`${m.cost}`, `${m.dice}d20`],
);

// ---- Infusões (p. 210) -------------------------------------------------------

interface Infusion {
  name: string;
  /** One line: it is the Class table cell and the line in the Entry body. */
  effect: string;
}

interface InfusionTier {
  entry: Of<'feature'>;
  infusions: Infusion[];
}

const extra = (type: string): string =>
  `+5 de dano, e o dano do ataque passa a ser de ${type}.`;

const infusionTier = (
  tier: 1 | 2 | 3,
  name: string,
  summary: string,
  infusions: Infusion[],
): InfusionTier => ({
  infusions,
  entry: feature('infusion', CLASS, {
    name,
    page: 210,
    tier,
    summary,
    body: `**Custo:** 2 PI por infusão

Ao atingir um ou mais alvos com um ataque, você pode gastar 2 PI para criar uma infusão e aplicar o efeito dela a esse ataque (se o ataque tem a propriedade multi, o efeito vale para cada alvo atingido). Só cabe uma infusão por ataque, e criá-la e usá-la fazem parte da ação de atacar com a arma.

${infusions.map((i) => `- **${i.name}:** ${i.effect}`).join('\n')}

${NEEDS('infusões', tier)} Veja o Poder [[engenhocas]] e a classe [[inventor]].`,
  }),
});

const infusionTiers: InfusionTier[] = [
  infusionTier(
    1,
    'Infusões básicas',
    'Crio, Piro e Volt: cada uma soma 5 de dano e muda o dano do ataque para gelo, fogo ou raio.',
    [
      { name: 'Crio', effect: extra('gelo') },
      { name: 'Piro', effect: extra('fogo') },
      { name: 'Volt', effect: extra('raio') },
    ],
  ),
  infusionTier(
    2,
    'Infusões avançadas',
    'Ciclone, Exorcismo, Sísmico e Sombra: cada uma soma 5 de dano e muda o dano para ar, luz, terra ou trevas.',
    [
      { name: 'Ciclone', effect: extra('ar') },
      { name: 'Exorcismo', effect: extra('luz') },
      { name: 'Sísmico', effect: extra('terra') },
      { name: 'Sombra', effect: extra('trevas') },
    ],
  ),
  infusionTier(
    3,
    'Infusões superiores',
    'Vampiro devolve PV ou PM a você e Peçonha envenena quem for atingido.',
    [
      {
        name: 'Vampiro',
        effect:
          'Escolha um: você recupera PV, ou PM, igual à metade dos PV que o alvo perdeu. Só vale se o ataque tem uma única criatura como alvo.',
      },
      {
        name: 'Peçonha',
        effect:
          '+5 de dano, o dano passa a ser de veneno e cada criatura atingida fica envenenada.',
      },
    ],
  ),
];

/** The tier rows link the Entries; the infusions under each are the book's. */
export const infusionTable = [
  '| Infusão | Efeito |',
  '| --- | --- |',
  ...infusionTiers.flatMap(({ entry, infusions }) => [
    `| [[${entry.slug ?? slugify(entry.name)}]] | |`,
    ...infusions.map((i) => `| ${i.name} | ${i.effect} |`),
  ]),
].join('\n');

// ---- Tecnomagia (p. 211) -----------------------------------------------------

const MAGISFERAS_SPELLS: SkillSpellGrant = {
  lists: ['elementalista', 'entropista', 'espiritualista'],
  perLevel: 0,
  base: 3,
  atLevels: [20, 40],
  // The book says choosing a magisfera is not "learning" or "knowing" the Spell.
  known: false,
};

const magitechEntry = (
  tier: 1 | 2 | 3,
  name: string,
  summary: string,
  body: string,
): Of<'feature'> =>
  feature('magitech', CLASS, {
    name,
    page: 211,
    tier,
    summary,
    body: `${body}\n\n${NEEDS('tecnomagia', tier)} Veja o Poder [[engenhocas]] e a classe [[inventor]].`,
  });

const overlay = magitechEntry(
  1,
  'Sobreposição Tecnomágica',
  'Com uma ação e 10 PM, livra um construto ou elemental não senciente de todas as condições, mas o Mestre mostra a ficha dele e você escolhe a ação que ele faz.',
  `**Custo:** uma ação e 10 PM

Só em conflito. Escolha um inimigo que você veja, que seja **construto** ou **elemental não senciente** e que esteja sofrendo ao menos uma condição. Ele se recupera de todas elas. Em troca, o Mestre precisa **revelar a ficha inteira** da criatura e você decide uma ação para ela fazer. Durante essa ação, a criatura conta como **aliada** do seu grupo.`,
);

const cannon = magitechEntry(
  2,
  'Magicanhão',
  'Com Inventário e 2 PI, cria uma arma de fogo de duas mãos, à distância, com Precisão (DES + AST) +1 e dano (RA + 10), no tipo de dano que você escolher.',
  `**Custo:** 2 PI, com a ação [[inventario]]

Você cria uma arma de fogo chamada **magicanhão**. Qualquer magicanhão que você tenha criado antes é destruído. Se as suas duas mãos estiverem vazias, você o equipa na hora e faz um **ataque livre** com ele. A cada magicanhão criado, escolha o tipo de dano: ar, físico, fogo, gelo, raio ou terra.

**Precisão:** (DES + AST) +1

**Dano:** (RA + 10)

Duas mãos, à distância. Não pode ter características especiais.`,
);

const spheres = magitechEntry(
  3,
  'Magisferas',
  'Cria 3 magisferas, cada uma ligada a um feitiço de Elementalista, Entropista ou Espiritualista (mais uma no 20º nível e outra no 40º); lançar um deles custa 2 PI e não gasta ação.',
  `**Magisferas:** 3, mais 1 no 20º nível e mais 1 no 40º (vale também se você recebe este benefício já nesses níveis)

Você cria três magisferas. Cada uma representa um feitiço das listas de [[elementalista]], [[entropista]] e [[espiritualista]], da mesma lista ou de listas diferentes. Escolher esses feitiços não é "aprender" nem "conhecer" os feitiços.

Com a ação [[inventario]] e 2 PI, você faz a ação Feitiço na hora, sem gastar uma ação, lançando um dos feitiços de uma das suas magisferas. O feitiço segue as regras normais, inclusive o custo em PM e o teste de Magia. O Poder [[formula-secreta]] também vale para as magisferas.`,
);

/** The Magisferas give Spells (Feitiços tab); the other options give none. */
const magisferas: Of<'feature'> = {
  ...spheres,
  details: { ...spheres.details, grants: { spells: MAGISFERAS_SPELLS } },
};

const magitech: { entry: Of<'feature'>; tier: string }[] = [
  { entry: overlay, tier: 'básica' },
  { entry: cannon, tier: 'avançada' },
  { entry: magisferas, tier: 'superior' },
];

export const magitechTable = featureTable(
  ['Tecnomagia', 'Nível', 'Efeito'],
  magitech,
  (m) => m.entry,
  (m) => [m.tier, m.entry.summary],
);

/** All nine, in the book's order. */
export const inventorFeatures: Of<'feature'>[] = [
  ...mixtures.map((m) => m.entry),
  ...infusionTiers.map((t) => t.entry),
  ...magitech.map((m) => m.entry),
];

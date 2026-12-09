import { feature, featureTable, Of } from '../helpers';

/**
 * The Floralista's 20 magissementes (Atlas Natural Fantasy p. 141-147), in the
 * book's order. The Class file appends them to its array, so `inBook()` sets
 * their source. The garden, the germination clock and the effect rules stay in
 * the Class body; the T column of the book is the number of filled sections.
 */

/** One row of a seed's table: the section numbers it covers and its effect. */
type Row = [sections: string, effect: string];

const NP = 'seu NP em Cloromancia';

const RULES =
  'Só vale o efeito do número **exato** de seções preenchidas no relógio de germinação, e só enquanto a magissemente está enraizada no jardim. NP é o seu NP em [[cloromancia]]; veja o jardim e o relógio de germinação em [[floralista]].';

interface Seed {
  name: string;
  /** Set it only to resolve a slug collision. */
  slug?: string;
  page: number;
  summary: string;
  rows: Row[];
}

const seed = ({ rows, ...rest }: Seed): Of<'feature'> =>
  feature('magiseed', 'Floralista', {
    ...rest,
    body: `**Seções preenchidas (T):**\n\n${rows
      .map(([sections, effect]) => `- **${sections}:** ${effect}`)
      .join('\n')}\n\n${RULES}`,
  });

/** A Resistance to two damage types: yours at first, then the whole party's. */
const resistance = (
  name: string,
  page: number,
  first: string,
  second: string,
): Seed => ({
  name,
  page,
  summary: `Você fica Resistente a dano de ${first} e de ${second}; com 2 ou 3 seções, os aliados presentes também.`,
  rows: [
    [
      '0–1',
      `você tem **Resistência** a dano de **${first}** e de **${second}**.`,
    ],
    [
      '2–3',
      `você e os aliados presentes na cena têm **Resistência** a dano de **${first}** e de **${second}**.`,
    ],
  ],
});

/** At the end of the turn, pick one of two types: all damage of the party becomes it. */
const retype = (
  name: string,
  page: number,
  first: string,
  second: string,
): Seed => ({
  name,
  page,
  summary: `No fim do turno, escolha ${first} ou ${second}: todo o dano seu e dos aliados presentes vira desse tipo, ignorando Resistências.`,
  rows: [
    [
      '1–3',
      `no fim do seu turno, escolha **${first}** ou **${second}**. Até usar esse efeito de novo ou a magissemente sair do jardim, todo o dano causado por você e por cada aliado presente na cena vira do tipo escolhido (esse tipo não pode ser mudado e ignora Resistências).`,
    ],
  ],
});

/** A Condition on the enemies you see: one (optional), then all, then damage to each so afflicted. */
const afflict = (
  name: string,
  page: number,
  one: string,
  all: string,
  condition: string,
  damageType: string,
  summary: string,
): Seed => ({
  name,
  page,
  summary,
  rows: [
    [
      '1',
      `no fim do seu turno, você pode escolher um inimigo que veja; se o fizer, ele fica **${one}**.`,
    ],
    [
      '2',
      `no fim do seu turno, todos os inimigos que você veja ficam **${all}**.`,
    ],
    [
      '3',
      `no fim do seu turno, você causa dano de **${damageType}** igual a **15 + ${NP}** a cada inimigo **${condition}** que veja.`,
    ],
  ],
});

/** Immunity to two Conditions, then a die step for Attributes (you, then the allies you see). */
const steady = (
  name: string,
  page: number,
  conditions: [string, string],
  dice: [string, string],
  summary: string,
): Seed => ({
  name,
  page,
  summary,
  rows: [
    [
      '0–1',
      `você é imune às condições **${conditions[0]}** e **${conditions[1]}**.`,
    ],
    [
      '2',
      `seus dados de **${dice[0]}** e **${dice[1]}** contam como um passo maior (máximo d12).`,
    ],
    [
      '3',
      `você e todos os aliados que veja contam seus dados de **${dice[0]}** e **${dice[1]}** como um passo maior (máximo d12).`,
    ],
  ],
});

const seeds: Seed[] = [
  afflict(
    'Asfódelo-do-Cemitério',
    141,
    'abalado',
    'abalados',
    'abalado',
    'trevas',
    'Abala um inimigo e depois todos no fim do turno; com 3 seções, causa dano de trevas a cada inimigo abalado.',
  ),
  {
    name: 'Beladona-de-Folha-Curva',
    page: 141,
    summary:
      'Transforma o seu dano em veneno, ignorando Imunidades e Resistências; com 2 ou 3 seções, o primeiro dano de veneno do turno causa dano extra e envenena.',
    rows: [
      [
        '0–1',
        'todo o dano que você causa vira de **veneno** (esse tipo não pode ser mudado e ignora Imunidades e Resistências).',
      ],
      [
        '2–3',
        `o dano de todos os seus ataques vira de **veneno** (esse tipo não pode ser mudado e ignora Imunidades e Resistências). Além disso, na primeira vez em cada turno que você causar dano de veneno, causa dano adicional igual a **${NP}**, e cada criatura que perder PV dessa forma fica **envenenada**.`,
      ],
    ],
  },
  {
    name: 'Cravo-Furioso',
    page: 142,
    summary:
      'Ao sair do jardim, força um inimigo a incluir você entre os alvos de seus ataques e feitiços ofensivos até o fim do seu próximo turno; você pode removê-la e apagar o relógio.',
    rows: [
      [
        '0–1',
        'quando esta magissemente deixar o jardim, escolha um inimigo que você veja. Até o fim do seu próximo turno, quando ele fizer um ataque ou lançar um feitiço ofensivo, deve incluir você entre os alvos, se possível. Até o fim do seu turno, você pode remover esta magissemente do jardim; se o fizer, apague todas as seções do relógio de germinação.',
      ],
    ],
  },
  retype('Crisântemo-Ardente', 142, 'terra', 'fogo'),
  resistance('Dália-do-Deserto', 142, 'ar', 'fogo'),
  retype('Dente-de-Leão-Saltitante', 143, 'ar', 'raio'),
  resistance('Espinheiro-Chifrudo', 143, 'trevas', 'veneno'),
  resistance('Estrelícia-Prateada', 143, 'raio', 'luz'),
  {
    name: 'Gazânia Peregrina',
    page: 143,
    summary:
      'No fim do turno, você ou outro personagem recupera 2 Pontos de Inventário; com 3 seções, todos os outros que você veja recuperam 1.',
    rows: [
      [
        '1–2',
        'no fim do seu turno, escolha você ou outro personagem que puder ver; o escolhido recupera **2 Pontos de Inventário**.',
      ],
      [
        '3',
        'no fim do seu turno, você e todos os outros personagens que puder ver recuperam **1 Ponto de Inventário**.',
      ],
    ],
  },
  {
    name: 'Ginkgo-Dourado',
    page: 144,
    summary:
      'No fim do turno, você e os aliados que veja se recuperam de abalado, atordoado e enfurecido; com 2 ou 3 seções, recuperam PM.',
    rows: [
      [
        '1',
        'no fim do seu turno, você e todos os aliados que puder ver se recuperam das condições **abalado**, **atordoado** e/ou **enfurecido**.',
      ],
      [
        '2–3',
        `no fim do seu turno, você e todos os aliados que puder ver recuperam PM igual a **5 + ${NP}**.`,
      ],
    ],
  },
  {
    name: 'Íris-Eremita',
    page: 144,
    summary:
      'No fim do turno, o Mestre revela dados de um inimigo que você veja; com 2 ou 3 seções, revela também as Afinidades.',
    rows: [
      [
        '1',
        'no fim do seu turno, escolha um inimigo que você possa ver. O Mestre deve revelar o **nível**, a **patente**, a **espécie**, os **Pontos de Vida máximos**, os **Pontos de Mana máximos**, os **Traços**, os **Atributos**, a **Defesa** e a **Defesa Mágica** dele.',
      ],
      [
        '2–3',
        'no fim do seu turno, escolha um inimigo que você possa ver. O Mestre deve revelar tudo o que revelaria com 1 seção e também as **Afinidades** dele.',
      ],
    ],
  },
  {
    name: 'Lírio-Medicinal',
    page: 144,
    summary:
      'No fim do turno, você e os aliados que veja se recuperam de envenenado, fraco e lento; com 2 ou 3 seções, recuperam PV.',
    rows: [
      [
        '0–1',
        'no fim do seu turno, você e todos os aliados que puder ver se recuperam das condições **envenenado**, **fraco** e **lento**.',
      ],
      [
        '2–3',
        `no fim do seu turno, você e todos os aliados que puder ver recuperam PV igual a **15 + ${NP}**.`,
      ],
    ],
  },
  steady(
    'Lótus-Oceânica',
    145,
    ['atordoado', 'lento'],
    ['Destreza', 'Astúcia'],
    'Imuniza você a atordoado e lento; com 2 seções, seus dados de Destreza e Astúcia sobem um passo, e com 3, os dos aliados que veja também.',
  ),
  retype('Magnólia-Lunar', 145, 'gelo', 'luz'),
  {
    name: 'Muralha-de-Espinhos',
    slug: 'muralha-de-espinhos-magissemente',
    page: 145,
    summary:
      'Dá Resistência a dano físico; com 2 seções, devolve dano físico a quem o atinge corpo a corpo, e com 3, o devolve duas vezes.',
    rows: [
      ['0–1', 'você tem **Resistência** a dano **físico**.'],
      [
        '2',
        `você tem **Resistência** a dano **físico**. Além disso, depois de ser atingido por um ataque **corpo a corpo** de uma criatura, você causa a ela dano **físico** igual a **5 + ${NP}** (depois que o ataque for resolvido).`,
      ],
      [
        '3',
        `você tem **Resistência** a dano **físico**. Além disso, depois de ser atingido por um ataque **corpo a corpo** de uma criatura, você causa a ela dano **físico** igual a **5 + ${NP}** e, em seguida, causa o mesmo dano de novo (os dois danos acontecem depois que o ataque for resolvido).`,
      ],
    ],
  },
  resistance('Narciso-do-Ártico', 146, 'terra', 'gelo'),
  afflict(
    'Orquídea-Listrada',
    146,
    'fraco',
    'fracos',
    'fraco',
    'veneno',
    'Enfraquece um inimigo e depois todos no fim do turno; com 3 seções, causa dano de veneno a cada inimigo fraco.',
  ),
  afflict(
    'Peônia-Estrelada',
    146,
    'atordoado',
    'atordoados',
    'atordoado',
    'luz',
    'Atordoa um inimigo e depois todos no fim do turno; com 3 seções, causa dano de luz a cada inimigo atordoado.',
  ),
  steady(
    'Protea-Real',
    147,
    ['abalado', 'fraco'],
    ['Vigor', 'Vontade'],
    'Imuniza você a abalado e fraco; com 2 seções, seus dados de Vigor e Vontade sobem um passo, e com 3, os dos aliados que veja também.',
  ),
  // The book prints "luz" in the 3 section of the Rosa-Serrilhada (not veneno, as the Orquídea).
  afflict(
    'Rosa-Serrilhada',
    147,
    'lento',
    'lentos',
    'lento',
    'luz',
    'Deixa lento um inimigo e depois todos no fim do turno; com 3 seções, causa dano de luz a cada inimigo lento.',
  ),
];

export const magiseeds: Of<'feature'>[] = seeds.map(seed);

export const magiseedTable: string = featureTable(
  ['Magissemente', 'Efeitos'],
  magiseeds,
  (entry) => entry,
  (entry) => [entry.summary],
);

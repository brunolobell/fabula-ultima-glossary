import { feature, featureTable, Of } from '../helpers';

/**
 * The Esper's Dons (Atlas Techno Fantasy p. 152-153), in the book's order.
 * The Class file appends them to its array, so `inBook()` sets their source.
 * In the formulas S is the number of sections filled in the Relógio Mental.
 */

const HOW_TO_USE =
  'Nas fórmulas, **S** é o número de seções preenchidas no Relógio Mental. Um dom só é usado em reação ao evento acima, por **5 × (seções preenchidas no Relógio Mental)** PM (mínimo 5 PM), e só um dom por evento. Depois de resolvê-lo, preencha 1 seção do Relógio Mental. Veja o Poder [[dons-psiquicos]] e a classe [[esper]].';

const SCALES =
  'A quantidade aumenta em **+10** a partir do 20º nível e em **+20** a partir do 40º.';

interface Gift {
  event: string;
  entry: Of<'feature'>;
}

const gift = (
  name: string,
  page: number,
  event: string,
  summary: string,
  effect: string,
  scales = false,
): Gift => ({
  event,
  entry: feature('psychic-gift', 'Esper', {
    name,
    page,
    summary,
    body: `**Evento:** ${event}\n\n${effect}${scales ? `\n\n${SCALES}` : ''}\n\n${HOW_TO_USE}`,
  }),
});

/** The four damage Dons differ only in the two damage types. */
const damage = (
  name: string,
  page: number,
  first: string,
  second: string,
  extra?: { summary: string; effect: string },
): Gift =>
  gift(
    name,
    page,
    'Quando você causa dano',
    `O dano vira de ${first} ou ${second} e a fonte causa 2 + S de dano adicional${extra ? `, ${extra.summary}` : ''}.`,
    `O dano passa a ser de **${first}** ou **${second}** (à sua escolha) e a fonte causa **2 + S** pontos de dano adicional do mesmo tipo.${extra ? ` ${extra.effect}` : ''}`,
  );

const rows: Gift[] = [
  damage('Atmocinese', 152, 'ar', 'raio'),
  gift(
    'Clarividência',
    152,
    'Quando um NPC vira seu foco, ou você cria um Laço com um NPC',
    'Faça uma pergunta ao Mestre sobre esse NPC; a resposta deve ser verdadeira. Descreva a sensação que revelou a informação. Uma vez por NPC.',
    'Faça **uma** pergunta ao Mestre sobre esse NPC; ele deve responder com informações verdadeiras. Depois, descreva a sensação que revelou a informação a você. Este dom só pode ser usado **uma vez para cada NPC**.',
  ),
  gift(
    'Escudo Psíquico',
    153,
    'Depois que um inimigo que você veja faz um teste de Precisão ou de Magia',
    'Para esse teste, sua Def. e Def.M valem seu dado atual de Vontade + 2 × S (se seus valores atuais forem melhores, use-os).',
    'Para esse teste, você pode considerar sua **Defesa** e sua **Defesa Mágica** iguais ao seu **dado atual de Vontade + (2 × S)**. Se os seus valores atuais forem melhores, você ainda pode usá-los.',
  ),
  damage('Fotocinese', 153, 'trevas', 'luz'),
  damage('Gravitocinese', 153, 'terra', 'físico', {
    summary: 'e criaturas voadoras atingidas são forçadas a aterrissar na hora',
    effect:
      'Se o dano atingir uma ou mais criaturas **voadoras**, elas são forçadas a aterrissar imediatamente.',
  }),
  gift(
    'Presença Reconfortante',
    153,
    'Depois de dar cobertura a um aliado com a ação [[guarda-acao]]',
    'O aliado recupera 10 + 5 × S PM. Se for seu foco, também se recupera de uma condição à sua escolha entre abalado, atordoado e enfurecido.',
    'Esse aliado recupera **10 + (5 × S)** PM. Se ele for o seu **foco**, também se recupera de **uma** condição à sua escolha entre **abalado**, **atordoado** e **enfurecido**.',
    true,
  ),
  gift(
    'Retaliação Psíquica',
    153,
    'Depois que um inimigo vence um teste oposto contra você ou faz você perder PV',
    'O inimigo perde 5 + 5 × S PM e depois fica abalado ou atordoado (à sua escolha).',
    'Esse inimigo perde **5 + (5 × S)** PM. Depois, ele fica **abalado** ou **atordoado** (à sua escolha).',
    true,
  ),
  damage('Termocinese', 153, 'fogo', 'gelo'),
  gift(
    'Transferência de Vida',
    153,
    'Quando você faz um ou mais inimigos perderem PV',
    'Escolha você ou um aliado que seja seu foco: se estiver em crise, a criatura recupera 5 + 5 × S PV.',
    'Escolha entre você **ou** um aliado que seja seu **foco**. Se a criatura escolhida estiver em **crise**, ela recupera **5 + (5 × S)** PV.',
    true,
  ),
];

export const psychicGifts: Of<'feature'>[] = rows.map((row) => row.entry);

export const psychicGiftTable: string = featureTable(
  ['Dom', 'Evento', 'Efeito'],
  rows,
  (row) => row.entry,
  (row) => [row.event, row.entry.summary],
);

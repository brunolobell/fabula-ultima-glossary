import { feature, featureTable, Of } from '../helpers';

/**
 * The Dançarino's dances (Atlas High Fantasy p. 140-141), in the book's order.
 * The Class file appends them to its array, so `inBook()` sets their source.
 */

const INSTANT = 'instantânea';
const UNTIL_NEXT_TURN = 'até o início do seu próximo turno';

const HOW_TO_PERFORM =
  'No seu turno em conflito, sem armadura marcial, você pode apresentá-la antes ou depois da sua ação, sem usar ação, por **10 PM** (**5 PM** se no turno anterior da mesma cena você apresentou uma dança diferente). Só uma dança por turno; veja o Poder [[danca]].';

interface Dance {
  duration: string;
  entry: Of<'feature'>;
}

const dance = (
  name: string,
  page: number,
  duration: string,
  summary: string,
  effect: string,
): Dance => ({
  duration,
  entry: feature('dance', 'Dançarino', {
    name,
    page,
    summary,
    body: `**Duração:** ${duration}\n\n${effect}\n\n${HOW_TO_PERFORM}`,
  }),
});

/** The seven elemental dances differ only in the damage type. */
const elemental = (name: string, page: number, type: string): Dance =>
  dance(
    name,
    page,
    UNTIL_NEXT_TURN,
    `Elemental: fique Resistente a dano de ${type} ou transforme em ${type} todo o dano dos seus ataques e feitiços.`,
    `**Escolha um:** você fica **Resistente** a dano de **${type}**, ou todo o dano causado pelos seus ataques e feitiços vira dano de **${type}**.`,
  );

/** "Escolha uma criatura que o veja": a Condition it already has brings another. */
const chain = (name: string, page: number, has: string, gets: string): Dance =>
  dance(
    name,
    page,
    INSTANT,
    `Uma criatura que o veja e já esteja ${has} fica ${gets}.`,
    `Escolha uma criatura que possa ver você. Se ela já estiver **${has}**, fica **${gets}** imediatamente.`,
  );

const rows: Dance[] = [
  elemental('Dança do Anjo', 140, 'luz'),
  chain('Dança da Banshee', 140, 'lenta', 'abalada'),
  elemental('Dança da Fênix', 140, 'fogo'),
  elemental('Dança do Golem', 140, 'raio'),
  elemental('Dança do Grifo', 140, 'ar'),
  dance(
    'Dança da Hidra',
    140,
    UNTIL_NEXT_TURN,
    'Depois de sofrer dano, recupere 5 PV ou 5 PM.',
    'Depois de sofrer dano, escolha um: você recupera **5 PV** ou **5 PM**.',
  ),
  elemental('Dança do Ieti', 140, 'gelo'),
  chain('Dança do Kraken', 140, 'atordoada', 'lenta'),
  dance(
    'Dança do Leão',
    140,
    INSTANT,
    'Você se recupera de uma condição à sua escolha.',
    'Você se recupera imediatamente de **uma** condição à sua escolha.',
  ),
  dance(
    'Dança da Mênade',
    141,
    INSTANT,
    'Uma criatura que o veja perde PM igual ao seu dado atual de Destreza.',
    'Escolha uma criatura que possa ver você. Ela perde uma quantidade de **PM** igual ao seu **dado atual de Destreza**.',
  ),
  elemental('Dança do Mirmidão', 141, 'terra'),
  elemental('Dança do Morcego', 141, 'trevas'),
  dance(
    'Dança do Ouroboros',
    141,
    INSTANT,
    'Um aliado que ainda não agiu na rodada joga logo depois de você.',
    'Escolha um aliado que você possa ver e que ainda não teve o turno nesta rodada. O turno dele acontece **imediatamente depois do seu**.',
  ),
  dance(
    'Dança do Pavão',
    141,
    INSTANT,
    'O próximo ataque ou feitiço ofensivo de uma criatura que o veja precisa incluir você entre os alvos, se possível.',
    'Escolha uma criatura que possa ver você. Na próxima vez nesta cena em que ela fizer um ataque ou lançar um feitiço ofensivo, **você precisa estar entre os alvos**, se possível.',
  ),
  chain('Dança do Pesadelo', 141, 'abalada', 'fraca'),
  chain('Dança do Sátiro', 141, 'fraca', 'atordoada'),
  dance(
    'Dança do Unicórnio',
    141,
    INSTANT,
    'Você e um aliado com Laço recuperam PV igual ao seu dado atual de Destreza (+5 no 20º nível, +10 no 40º).',
    'Escolha um aliado que possa ver você e que tenha um **Laço** com você: os dois recuperam **PV** igual ao seu **dado atual de Destreza**. A quantidade aumenta em **+5** a partir do 20º nível, ou em **+10** a partir do 40º.',
  ),
];

export const dances: Of<'feature'>[] = rows.map((row) => row.entry);

export const danceTable: string = featureTable(
  ['Dança', 'Duração', 'Efeito'],
  rows,
  (row) => row.entry,
  (row) => [row.duration, row.entry.summary],
);

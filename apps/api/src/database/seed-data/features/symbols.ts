import { feature, featureTable, Of } from '../helpers';

/**
 * The Simbolista's symbols (Atlas High Fantasy p. 145-147), in the book's order.
 * The Class file appends them to its array, so `inBook()` sets their source.
 */

const DAMAGE_TYPES = 'ar, fogo, gelo, luz, raio, terra, trevas ou veneno';

const SEE_RULES =
  'Regras gerais dos símbolos (um por criatura, destruição, limite ativo): veja a classe [[simbolista]] e o Poder [[simbolismo]].';

interface Row {
  entry: Of<'feature'>;
}

const symbol = (
  name: string,
  page: number,
  summary: string,
  effect: string,
  choice?: string,
): Row => ({
  entry: feature('symbol', 'Simbolista', {
    name,
    page,
    summary,
    body: `${choice ? `**Ao criar:** ${choice}\n\n` : ''}${effect}\n\n${SEE_RULES}`,
  }),
});

const rows: Row[] = [
  symbol(
    'Símbolo das Amarras',
    145,
    'Os dados atuais de Atributo da criatura nunca passam dos dados básicos.',
    'O dado atual de cada Atributo da criatura com este símbolo nunca pode ser maior que o respectivo dado básico. Isso não encerra nenhum efeito ou feitiço; só impede que ele influencie os Atributos da criatura.',
  ),
  symbol(
    'Símbolo do Crescimento',
    145,
    'Feitiços da criatura com "até três criaturas" como alvo passam a "até quatro".',
    'Os feitiços lançados pela criatura com este símbolo que têm "até três criaturas" como alvo passam a ter "até quatro criaturas". Ela ainda precisa gastar o PM necessário para atingir o quarto alvo.',
  ),
  symbol(
    'Símbolo da Criação',
    145,
    'A criatura pode destruir o símbolo para não gastar Pontos de Inventário em conflito.',
    'Quando a criatura com este símbolo precisar gastar Pontos de Inventário num conflito, ela pode **destruir o símbolo** para não gastá-los.',
  ),
  symbol(
    'Símbolo do Desespero',
    145,
    'A criatura recupera só metade do PV e do PM em conflitos.',
    'Quando a criatura com este símbolo recupera PV e/ou PM durante um conflito, ela recupera apenas **metade** da quantidade normal.',
  ),
  symbol(
    'Símbolo do Destino',
    145,
    'Se você a vê, pode gastar 1 Ponto de Fabula para ela rolar os dois dados de novo.',
    'Depois que a criatura com este símbolo rolar os dados de um teste, se você puder vê-la, pode gastar **1 Ponto de Fabula** para forçá-la a rolar **ambos os dados** de novo. Isso vale uma vez por teste e só se o resultado não for sucesso crítico nem falha crítica.',
  ),
  symbol(
    'Símbolo dos Elementos',
    145,
    'Você pode gastar PM igual a um terço do dano que ela causa para converter todo ele no tipo escolhido.',
    'Quando a criatura com este símbolo causar dano a uma ou mais criaturas e você puder vê-la, pode gastar PM igual a **um terço do dano total causado** (contando qualquer dano adicional). Se o fizer, todo o dano causado dessa forma vira dano do tipo escolhido na criação.',
    `escolha um tipo de dano: ${DAMAGE_TYPES}.`,
  ),
  symbol(
    'Símbolo da Feitiçaria',
    145,
    'Feitiços que a têm como alvo custam 5 PM a menos (mínimo 5 PM), somando por criatura marcada.',
    'O custo total em PM dos feitiços que têm a criatura com este símbolo como alvo é reduzido em **5 PM**, até o mínimo de 5 PM. Se o feitiço tiver mais de uma criatura com este símbolo entre os alvos, a redução se acumula.',
  ),
  symbol(
    'Símbolo do Fluxo',
    146,
    'A criatura fica Imune à condição escolhida, ou perde a Imunidade a ela e não a recupera.',
    'Escolha um: a criatura com este símbolo fica **Imune** à condição escolhida, ou **perde a Imunidade** a ela e não pode recuperá-la.',
    'escolha uma condição: abalado, atordoado, lento ou fraco.',
  ),
  symbol(
    'Símbolo da Fraqueza',
    146,
    'A criatura sofre 5 pontos de dano adicional de fontes do tipo escolhido.',
    'A criatura com este símbolo sofre **5 pontos de dano adicional** de fontes que causam dano do tipo escolhido.',
    `escolha um tipo de dano: ${DAMAGE_TYPES}.`,
  ),
  symbol(
    'Símbolo da Inimizade',
    146,
    'Em crise, os inimigos que a veem precisam incluí-la entre os alvos de ataques e feitiços ofensivos, se possível.',
    'Enquanto a criatura com este símbolo estiver **em crise**, qualquer inimigo dela que possa vê-la deve incluí-la entre os alvos dos seus ataques e feitiços ofensivos, se possível.',
  ),
  symbol(
    'Símbolo da Metamorfose',
    146,
    'Para efeitos e poderes, a criatura conta como a espécie escolhida. Não vale para PJs.',
    'A criatura com este símbolo é considerada da espécie escolhida, em vez da original, para efeitos e poderes. O símbolo não muda mais nada na ficha dela, como Afinidades ou regras especiais. Ele **não pode ser aplicado a PJs**.',
    'escolha uma espécie: fera, construto, demônio, elemental, monstro, planta ou morto-vivo.',
  ),
  symbol(
    'Símbolo da Proibição',
    146,
    'Ao fazer a ação escolhida, a criatura perde antes 5 PV e 5 PM (mais a partir dos níveis 20 e 40).',
    'Quando a criatura com este símbolo fizer a ação escolhida, ela perde **5 PV** e **5 PM** antes de agir. Os dois valores aumentam em **+10** a partir do 20º nível e em **+20** a partir do 40º, conforme o nível do Simbolista.',
    'escolha uma ação: Ataque, Guarda, Feitiço, Objetivo ou Poder.',
  ),
  symbol(
    'Símbolo da Prosperidade',
    146,
    'Cada vez que a criatura marcada paga 1 Ponto de Fabula para evocar um Traço ou um Laço, ela ganha 100 zênites de bônus.',
    'Sempre que a criatura marcada por este símbolo **paga 1 Ponto de Fabula** para evocar um Traço ou um Laço, ela ganha **100 zênites** de bônus.',
  ),
  symbol(
    'Símbolo da Proteção',
    147,
    'A criatura fica Resistente ao tipo de dano escolhido.',
    'A criatura com este símbolo fica **Resistente** ao tipo de dano escolhido.',
    `escolha um tipo de dano: ${DAMAGE_TYPES}.`,
  ),
  symbol(
    'Símbolo da Rebelião',
    147,
    'Com um vilão na cena, seus testes opostos têm sucesso crítico quando os dois dados saem iguais.',
    'Se houver um vilão na cena, os testes opostos feitos pela criatura com este símbolo têm **sucesso crítico** quando os dois dados mostram o mesmo número, desde que o resultado não seja uma falha crítica.',
  ),
  symbol(
    'Símbolo do Renascimento',
    147,
    'Prestes a chegar a 0 PV, a criatura pode destruir o símbolo para ficar com exatamente 1 PV.',
    'Se a criatura com este símbolo estiver prestes a chegar a 0 PV, ela pode **destruir o símbolo**: se o fizer, seus PV passam a ser exatamente **1**.',
  ),
  symbol(
    'Símbolo do Sacrifício',
    147,
    'Quando ela sofre dano e você a vê, pode destruir o símbolo para sofrer o dano no lugar dela.',
    'Quando a criatura com este símbolo sofrer dano e você puder vê-la, pode **destruir o símbolo**: se o fizer, você sofre a mesma quantidade de dano que ela receberia, e ela não sofre nada.',
  ),
  symbol(
    'Símbolo da Verdade',
    147,
    'Testes para examiná-la ou localizá-la, e de Precisão e Magia contra ela, recebem +2.',
    'Testes feitos para **examinar ou localizar** a criatura com este símbolo, e testes de **Precisão** e de **Magia** de ataques e feitiços ofensivos que a tenham entre os alvos, recebem **+2**. Se o ataque ou feitiço tiver mais de uma criatura com este símbolo como alvo, o bônus se acumula.',
  ),
  symbol(
    'Símbolo da Vingança',
    147,
    'Quando uma criatura em crise a atinge com ataque ou feitiço ofensivo, essa criatura recupera 5 PV e 5 PM.',
    'Quando uma criatura **em crise** atingir a criatura com este símbolo com um ataque ou feitiço ofensivo, a criatura em crise recupera **5 PV** e **5 PM**.',
  ),
];

export const symbols: Of<'feature'>[] = rows.map((row) => row.entry);

export const symbolTable: string = featureTable(
  ['Símbolo', 'Efeito'],
  rows,
  (row) => row.entry,
  (row) => [row.entry.summary],
);

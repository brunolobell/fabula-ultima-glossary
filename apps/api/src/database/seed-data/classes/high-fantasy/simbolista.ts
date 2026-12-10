import { symbolTable, symbols } from '../../features/symbols';
import { classEntry, skill, withGrants } from '../../helpers';
import { SeedEntry } from '../../types';

const CLASS = 'Simbolista';

export const simbolista: SeedEntry[] = [
  classEntry({
    name: CLASS,
    page: 142,
    summary:
      'Tece energia sobrenatural em runas, pinturas e talismãs: marca criaturas com símbolos de efeito contínuo, que reforçam aliados ou enfraquecem inimigos.',
    body: `Símbolos e imagens portam imenso poder, e ninguém sabe disso melhor que um Simbolista. Mais que uma disciplina mágica, o simbolismo é o estudo de como tecer energias sobrenaturais em sigilos e ícones: runas, pinturas, talismãs etc.

A maioria desenvolve a habilidade com prática constante e estudo meticuloso. Muitos, porém, enxergam a disciplina como uma forma de expressar sua visão artística sem restrições.

## Para pensar no personagem

- Quem ou o quê lhe ensinou a tecer a magia em símbolos?
- Você se vê mais como um conjurador ou como um artista?
- Muitas pessoas praticam sua arte, ou você é uma exceção?
- Qual é a aparência de seus símbolos e como você os usa nas criaturas?

## Regras dos símbolos

- Uma criatura só pode estar com **um símbolo por vez**: ao receber outro, de qualquer fonte, o anterior é destruído.
- Símbolos têm efeito e duração **ilimitados** até serem destruídos.
- Se o Simbolista morre, todos os símbolos que criou são destruídos na hora. Se a criatura marcada morre, o símbolo também some (mas um NPC que só mudou de forma ao chegar a 0 PV mantém o símbolo: eles se ligam à pessoa na narrativa, não aos parâmetros).
- Numa cena do Mestre, um vilão pode gastar **1 Ponto de Ultima** para destruir qualquer quantidade de símbolos ligados a ele e a seus aliados presentes. É a única forma de remover um símbolo contra a vontade do Simbolista, além de uma oportunidade adequada à cena ou de um poder de NPC (e isso não deve acontecer mais de duas ou três vezes por campanha).
- O Simbolista pode destruir quantos símbolos quiser, a qualquer momento, sem usar ação.
- Se um símbolo exige uma escolha ao ser criado, ela vale para **todas as cópias** criadas na mesma ação, mas não afeta cópias criadas em outras ações.
- O máximo de símbolos ativos ao mesmo tempo é definido pelo NP em [[simbolismo]].

## Os Símbolos

Cada vez que adquire o Poder [[simbolismo]], você aprende dois dos símbolos abaixo (páginas 145 a 147 do Atlas). Quando um símbolo pede para escolher um tipo de dano, as opções são ar, fogo, gelo, luz, raio, terra, trevas ou veneno.

${symbolTable}`,
    otherNames: ['Calígrafo', 'Pintor', 'Runomante'],
    quote:
      'Para que serve um pincel se o seu coração é guiado pela motivação errada?',
    traits: ['ip'],
    freeBenefits: [
      'Aumenta permanentemente seus Pontos de Inventário (PI) máximos em 2.',
    ],
  }),

  skill(
    CLASS,
    'Conexão Simbólica',
    143,
    1,
    'Você sempre sabe a direção exata de qualquer criatura que tenha um símbolo seu, se ela estiver a até 2 dias de viagem.',
    `Você sempre sabe a **direção exata** de qualquer criatura que esteja com um de seus símbolos, desde que ela esteja a até **2 dias de viagem** da sua posição.`,
  ),

  skill(
    CLASS,
    'Miragem',
    143,
    1,
    'Permite fazer rituais de ritualismo e usar ritualismo para criar ilusões visuais.',
    `Você pode fazer rituais da disciplina **ritualismo**. Além disso, também pode usar ritualismo para criar **ilusões visuais**.

Veja [[rituais]].`,
  ),

  withGrants(
    skill(
      CLASS,
      'Simbolismo',
      143,
      5,
      'Aprende dois símbolos por nível e pode manter NP + 1 ativos. Por ação Inventário e 2 PI, cria um símbolo em você, num aliado ou em inimigos atingidos por um ataque livre.',
      `Sempre que adquirir este poder, aprenda **dois símbolos** (veja a lista no corpo da classe [[simbolista]]).

Você pode ter até **(NP + 1)** símbolos ativos ao mesmo tempo. Se criar mais que isso, antes precisa escolher um símbolo ativo seu para destruir.

Você pode fazer a ação [[inventario]] e gastar **2 PI** para criar um dos símbolos que aprendeu e escolher uma opção:

- aplicá-lo em **você mesmo**;
- aplicá-lo num **aliado** que você veja; **ou**
- fazer um **ataque livre** com uma arma equipada. Esse ataque não causa dano, mas você aplica uma cópia do símbolo a cada inimigo atingido (cada cópia conta como um símbolo individual no limite de NP + 1).`,
    ),
    { features: [{ kinds: ['symbol'], perLevel: 2 }] },
  ),

  skill(
    CLASS,
    'Símbolos Mágicos',
    143,
    3,
    'Um aliado com símbolo seu pode usar a ação Feitiço para destruí-lo e lançar um feitiço que você conhece, com custo total de até NP × 10 PM (ele paga o PM).',
    `Se um aliado estiver com um de seus símbolos, ele pode fazer a ação **Feitiço** para **destruir o símbolo** e lançar um único feitiço entre aqueles que **você** conhece.

O custo total em PM do feitiço deve ser igual ou menor que **(NP × 10)**, e o aliado ainda deve pagar esse custo em PM.`,
  ),

  skill(
    CLASS,
    'Toque Pessoal',
    143,
    5,
    'Quando uma criatura com símbolo seu sofre dano ou recupera PV/PM, você pode fazê-la sofrer ou recuperar NP a mais.',
    `Quando uma criatura que você veja e que esteja com um de seus símbolos sofrer dano ou recuperar PV e/ou PM, você pode fazer essa criatura sofrer **(NP)** de dano adicional ou recuperar **(NP)** PV e/ou PM, respectivamente.`,
  ),

  ...symbols,
];

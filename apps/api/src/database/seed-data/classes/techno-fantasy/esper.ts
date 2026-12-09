import { psychicGiftTable, psychicGifts } from '../../features/psychic-gifts';
import { classEntry, skill, withGrants } from '../../helpers';
import { SeedEntry } from '../../types';

const CLASS = 'Esper';

export const esper: SeedEntry[] = [
  classEntry({
    name: CLASS,
    page: 150,
    summary:
      'Conecta-se à rede de almas para turbinar corpo e mente: escolhe um foco, ganha bônus contra ele e usa dons psíquicos em reação, regidos por um Relógio Mental.',
    body: `Desejos, emoções e pensamentos são forças poderosas que influenciam o rio das almas que flui pelo mundo. Espers cultivaram a habilidade de se conectar a essa rede espiritual de sensações, que os cientistas chamam de **rede de almas**, e a usam para transmitir informações e aumentar suas habilidades físicas e mentais. Por isso, cada esper usa seus poderes de um jeito nitidamente diferente.

## Para pensar no personagem

- Como você desenvolveu suas habilidades psíquicas? Alguém o treinou?
- Suas habilidades são comuns ou você é uma exceção?
- Quais atributos ou poderes você pode fortalecer com suas artes psíquicas?
- Que qualidade incomum ou preocupante seus poderes têm?

## Usando um dom

Dons só podem ser usados **em reação a eventos específicos**. Quando o evento acontece, você pode gastar **5 × (seções preenchidas no Relógio Mental)** PM (mínimo 5 PM) para aplicar os efeitos do dom ao evento.

- Você só pode usar **um dom por evento**.
- Se um dom recupera PV ou PM, ou causa perda de PM, a quantidade aumenta em 10 a partir do 20º nível e em 20 a partir do 40º.

## Relógio Mental

Ao adquirir [[dons-psiquicos]], você recebe um **Relógio Mental**.

- Tem **4 seções** e começa vazio em cada cena.
- Depois de usar um dom, preencha **1 seção** (após resolver os efeitos do dom).
- Ele define o **custo em PM** do dom e a **efetividade** dele. Ainda é possível usar dons com o relógio cheio.
- Só pode ser preenchido como descrito acima, e só pode ser apagado pelo poder heroico Descarga de Ondas Mentais (página 172 do Atlas) ou por efeitos que citem o Relógio Mental.

## Os Dons

Nas fórmulas, **S** é o número de seções preenchidas no seu Relógio Mental. Os dons de dano mudam o tipo de dano de uma fonte e somam dano adicional **2 + S** (mesmo valor). O dado de Vontade é o atual.

${psychicGiftTable}`,
    otherNames: ['Empata', 'Psiônico', 'Hacker de Almas'],
    quote:
      'Paz ditada por uma vontade única não é paz; é apenas uma forma diferente de submissão.',
    traits: ['mp'],
    freeBenefits: ['Aumenta permanentemente seus PM máximos em 5.'],
  }),

  withGrants(
    skill(
      CLASS,
      'Dons Psíquicos',
      151,
      5,
      'Cada nível dá um dom psíquico; também dá o Relógio Mental, que regula custo e força dos dons.',
      `Sempre que adquirir este poder, você recebe um **dom**. As regras de dons e do Relógio Mental estão no corpo da classe [[esper]].`,
    ),
    { features: [{ kinds: ['psychic-gift'], perLevel: 1 }] },
  ),

  skill(
    CLASS,
    'Foco Cognitivo',
    151,
    5,
    'No início do turno em conflito, escolhe um foco (aliado que o ouça ou inimigo abalado/atordoado/enfurecido que veja): bônus de NP para examinar e atacar o foco, e NP × 2 de cura extra nele.',
    `No início do seu turno durante um conflito, você pode escolher um **aliado que possa ouvi-lo** ou um **inimigo que veja** e que esteja abalado, atordoado e/ou enfurecido. Até o início do próximo turno, essa criatura é seu **foco**.

- Você recebe bônus de **(NP)** em testes para examinar seu foco e em testes de Precisão e de Magia de ataques e feitiços ofensivos que o tenham entre os alvos.
- Quando você faz seu foco recuperar PV e/ou PM, ele recupera **(NP × 2)** PV e/ou PM adicionais.`,
  ),

  skill(
    CLASS,
    'Hipercognição',
    151,
    5,
    'Feitiços e versos que têm seu foco entre os alvos custam NP a menos em PM (NP × 2 se o foco for o único alvo; mínimo 0).',
    `O custo total em PM dos seus feitiços e versos (Atlas High Fantasy, página 150) que têm seu foco entre os alvos é reduzido em **(NP)**; ou em **(NP × 2)** se o foco for o **único** alvo (mínimo de 0 PM).`,
  ),

  skill(
    CLASS,
    'Navegador',
    151,
    1,
    'Telepatia com qualquer aliado consciente a 1 dia de viagem; rituais de ritualismo e uso de ritualismo para transportar criaturas para dentro e fora da rede de almas, reunir informações e rastrear entidades nela.',
    `Você se comunica **telepaticamente** com qualquer aliado consciente a até **1 dia de viagem**; para poderes e condições, vocês podem ouvir um ao outro.

Você pode fazer rituais da disciplina **ritualismo**. Além disso, pode usar ritualismo para **transportar criaturas para dentro e fora da rede de almas**, reunir informações e rastrear entidades enquanto estiverem na rede.

Veja [[rituais]] e, para ideias de uso da rede de almas, [[magia-e-rituais-atlas]].`,
  ),

  skill(
    CLASS,
    'Psicocinese',
    151,
    1,
    'Nos testes de Precisão, pode trocar um dado de atributo por Vontade; ataques corpo a corpo com espadas ou armas arcanas podem atingir criaturas voadoras.',
    `Ao fazer um teste de Precisão, você pode substituir um dos dados de atributo por **Vontade** (por exemplo, (DES + VON) para um arco curto).

Além disso, seus ataques corpo a corpo com **espadas** ou **armas arcanas** podem atingir criaturas voadoras.`,
  ),

  ...psychicGifts,
];

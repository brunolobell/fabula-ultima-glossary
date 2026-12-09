import { classEntry, skill } from '../helpers';
import {
  arcana,
  arcanaTable,
  exampleArcanaLinks,
  vol1ArcanaTable,
} from '../features/arcana';
import { SeedEntry } from '../types';

const CLASS = 'Arcanista';

export const arcanista: SeedEntry[] = [
  classEntry({
    name: CLASS,
    page: 178,
    summary:
      'Entra em transe e projeta parte da própria alma para fora do corpo, fundindo-se a um Arcano (uma manifestação de almas ancestrais) para ganhar poderes sobrenaturais.',
    body: `Arcanistas podem entrar em um transe profundo e projetar temporariamente uma porção considerável da alma para fora do corpo, dando-lhe forma física. Envolto por essa névoa mágica, o Arcanista ganha várias habilidades sobrenaturais. Dizem que essas formas invocadas são manifestações das almas ancestrais de entidades mitológicas chamadas **Arcanos**. Em alguns mundos, os Arcanos são cultuados como divindades.

## Para pensar no personagem

- De onde vêm seus poderes? São um presente da sua linhagem?
- Você já se comunicou com um Arcano, ou eles são quietos e distantes?
- As pessoas consideram você alguém misterioso, poderoso ou sobrenatural?
- Há muitos praticando a sua magia, ou você é uma exceção?

## Fundir-se a um Arcano

Ao invocar um Arcano, você recebe seus **benefícios de fundição**, que duram até ele ser dispensado. Você não pode invocar um Arcano enquanto está fundido a outro: é preciso dispensar o atual antes. Veja o Poder [[vincular-e-invocar]].

## Dispensar um Arcano

Um Arcano é dispensado de várias formas:

- Quando a cena acaba, todos os Arcanos são dispensados automaticamente.
- Quando você morre ou fica inconsciente fundido a um Arcano, ele é dispensado.
- Quando você sai de cena fundido a um Arcano, ele é dispensado.
- Você pode dispensá-lo **voluntariamente**, sem gastar uma ação. Em um conflito, deve fazê-lo no seu turno e enquanto nenhum outro efeito estiver sendo resolvido.

## Efeitos de dispensar

A maioria dos Arcanos tem um poderoso **efeito de dispensar**, ativado só quando você o dispensa voluntariamente. Em qualquer outro caso, o efeito não é acionado. Você também pode ignorá-lo, se preferir.

Se você está no 20º nível ou acima e o efeito causa dano, esse dano aumenta em **+10**; no 40º nível ou acima, aumenta em **+20**.

## Domínios

Cada Arcano se associa a alguns conceitos-chave, os **domínios**. O Mestre os usa para criar as provações de vinculação e para definir quais rituais o Poder [[arcanismo-ritualista]] permite. Ao criar Arcanos novos para o seu mundo, associe-os a domínios que permitam bons rituais (dicas e exemplos em [[magia-e-rituais-atlas]]).

## Os Arcanos

Cada Arcano tem a sua página, com domínios, benefício de fundição e efeito de dispensar. Os nove do Livro Básico:

${arcanaTable}

## Arcanos do Bestiary Vol. I

Seis criaturas do Compêndio do Bestiary Vol. I (inglês, não oficial; tradução nossa) listam um Arcano entre as recompensas: a [[gorgona]], a [[harpia]], a [[fenix]], a [[ondina]], o [[unicornio]] e a [[zirnitra]]. As regras completas deles estão nas p. 338 a 343 desse livro, resumidas abaixo. Não é preciso enfrentar essas criaturas para vincular o Arcano delas; os perfis existem para o caso de elas estarem corrompidas, aliadas a um antagonista ou testando os heróis.

Estes Arcanos são mais complexos e têm mais personalidade que os do Livro Básico. Se o grupo achar demais, pode simplificá-los: por exemplo, uma Harpia cujo efeito de fundir só dá Resistência a ar e aumenta a Destreza, e cujo efeito de dispensar causa direto 40 de dano, sem acúmulo de pontos. Quem joga o Arcanista tem a palavra final.

Se o grupo concordar, a Górgona, a Harpia, a Fênix, a Ondina e o Unicórnio podem ser o Arcano inicial do Poder [[vincular-e-invocar]]. Zirnitra não é boa escolha inicial: sua natureza e seu poder combinam mais com o ápice da jornada de um Arcanista, talvez como um Arcano esquecido descoberto pelo Poder Heroico [[revelacao]].

${vol1ArcanaTable}

## Arcanos de exemplo do Atlas

O Atlas High Fantasy dá dois exemplos de Arcanos novos: ${exampleArcanaLinks}. Para criar os seus, veja [[magia-e-rituais-atlas]].`,
    otherNames: ['Avatar', 'Escolhido', 'Invocador'],
    quote: 'Alguns destinos não podem ser evitados.',
    traits: ['mp'],
    freeBenefits: ['Aumenta permanentemente seus PM máximos em 5.'],
  }),

  skill(
    CLASS,
    'Arcanismo Ritualista',
    179,
    1,
    'Você pode fazer rituais da disciplina arcanismo, desde que seus efeitos estejam nos domínios de um ou mais Arcanos vinculados; eles usam (VON + VON) no teste de Magia.',
    `Você pode fazer rituais da disciplina **arcanismo**, desde que seus efeitos estejam entre os domínios de um ou mais Arcanos que você vinculou (veja as páginas 180 a 183).

Os rituais de arcanismo usam **(VON + VON)** no teste de Magia.

Veja [[rituais]]. Para criar Arcanos novos e ver dois exemplos prontos, veja [[magia-e-rituais-atlas]].`,
  ),

  skill(
    CLASS,
    'Arcano Emergencial',
    179,
    6,
    'Enquanto você está em crise, o custo de invocar seu Arcano diminui em (NP × 5).',
  ),

  skill(
    CLASS,
    'Círculo Arcano',
    179,
    4,
    'No seu turno, depois de dispensar um Arcano voluntariamente, você pode fazer a ação Feitiço sem gastar uma ação, desde que o feitiço custe no máximo (NP × 5) PM.',
    `No seu turno, depois de **dispensar voluntariamente** um Arcano durante um conflito, você pode fazer a ação **Feitiço sem gastar uma ação** (depois de resolver o efeito gerado por dispensar), se:

- esse Arcano não foi invocado nesse mesmo turno; e
- você tem uma **arma arcana** equipada.

O feitiço lançado assim deve ter custo total de PM igual ou inferior a **(NP × 5)**, e você ainda paga o custo em PM.`,
  ),

  skill(
    CLASS,
    'Regeneração Arcana',
    179,
    2,
    'Ao invocar um Arcano, você recupera (NP × 5) PV.',
  ),

  skill(
    CLASS,
    'Vincular e Invocar',
    179,
    1,
    'Você vincula Arcanos à sua alma para invocá-los depois, gastando uma ação e 40 PM; na criação, você já começa vinculado a um Arcano à sua escolha.',
    `Você pode **vincular** Arcanos à sua alma para **invocá-los** depois. Na primeira vez que encontrar um Arcano, o Mestre dirá os detalhes do processo de vinculação.

Para invocar um Arcano que você já vinculou, use uma **ação** e gaste **40 PM**.

Se escolher este Poder na criação do personagem, você já começa vinculado a um Arcano, à sua escolha. Além disso, novos Arcanos só se obtêm explorando e avançando na história.

Os Arcanos, o que é fundir-se a eles e como dispensá-los estão na página da classe [[arcanista]].`,
  ),

  ...arcana,
];

import { magiseedTable, magiseeds } from '../../features/magiseeds';
import { classEntry, skill, withGrants } from '../../helpers';
import { SeedEntry } from '../../types';

const CLASS = 'Floralista';

export const floralista: SeedEntry[] = [
  classEntry({
    name: CLASS,
    page: 138,
    summary:
      'Cultiva magissementes num jardim abstrato: cada uma floresce ao longo de um relógio de germinação, dando resistências, condições, dano ou apoio até murchar.',
    body: `Floralistas têm uma conexão direta com a terra. Dela brotam as **magissementes**, sementes capazes de se nutrir de energia espiritual e florescer num majestoso e efêmero triunfo mágico.

Eles identificam e cultivam essas sementes, obtendo uma imensa variedade de benefícios que combinam com qualquer disciplina mágica ou marcial.

## Para pensar no personagem

- Quando e onde você descobriu sua primeira magissemente?
- Quem te ensinou a cuidar de plantas e flores?
- Como você implementou as magissementes em seu estilo de combate?
- Há muitos praticando a sua arte ou você é uma exceção?

## O jardim

Ao plantar uma magissemente, ela **enraíza no seu jardim** até ser removida. O jardim é um espaço abstrato (um vaso nas costas, uma fenda na lâmina, o chão sob seus pés). Ele comporta **uma magissemente por vez**, e qualquer uma que esteja nele é removida no fim de cada cena.

## Relógio de germinação

Ao adquirir [[cloromancia]], você recebe um **relógio de germinação**, presente só em cenas de conflito. Ele representa o ciclo da vida no seu jardim.

- Tem **4 seções** e começa toda cena vazio.
- No fim do seu turno, se houver uma magissemente no jardim, **preencha 1 seção**; depois, se ainda houver magissemente e o efeito dela for "No fim do seu turno", você deve ativá-lo.
- Ao preencher a quarta seção, **remova a magissemente** e apague todas as seções.
- Só é possível preencher ou apagar seções dessa forma, com os poderes heroicos Dedo Verde ou Muralha de Espinhos, ou com efeitos que citem relógios de germinação.

## Efeitos de magissementes

Os efeitos são passivos ou ativados no fim do seu turno, e variam conforme o número de seções preenchidas (coluna **T**).

- Só se aplicam enquanto a magissemente estiver enraizada.
- Aplica-se **apenas** o efeito do número exato de seções preenchidas, nunca o de outros números.
- A partir do **30º nível**, efeitos que causam dano causam 5 a mais, e efeitos que fazem perder ou recuperar PV e/ou PM aumentam em 10.

## Lista de magissementes

Lista padrão de 20 magissementes (páginas 141 a 147 do Atlas). Seu grupo pode criar outras; o Mestre pode dá-las como recompensa, e cada uma vale cerca de **1.000z**, com poder parecido com o das listadas. A página de cada magissemente traz o efeito de cada número de seções preenchidas; "NP" nelas é o NP em Cloromancia.

${magiseedTable}`,
    otherNames: ['Lâmina do Florescer', 'Jardineiro', 'Herbalista'],
    quote: 'Não há rosas sem espinhos.',
    traits: ['hp', 'mp'],
    hpOrMp: true,
    freeBenefits: [
      'Aumenta permanentemente seus PV ou PM máximos em 5 (à sua escolha).',
    ],
  }),

  skill(
    CLASS,
    'Árvore da Vida',
    139,
    5,
    'Ao remover uma magissemente do jardim, uma criatura que você veja e que esteja em crise recupera 5 + NP × 5 PV.',
    `Ao remover uma magissemente do seu jardim, você pode escolher uma criatura que veja: se ela estiver **em crise**, recupera **(5 + (NP × 5))** PV.`,
  ),

  withGrants(
    skill(
      CLASS,
      'Cloromancia',
      139,
      10,
      'Cada nível ensina um tipo de magissemente. Em conflito, sem magissemente no jardim, por uma ação e 20 PM você planta uma que conheça.',
      `Sempre que adquirir este poder, você conhece um **tipo diferente de magissemente** da lista da classe [[floralista]].

Durante um conflito, se não houver magissementes no seu jardim, você pode usar uma ação e gastar **20 PM** para plantar uma magissemente de um tipo que conheça. As regras do jardim e do relógio de germinação estão no corpo da classe.`,
    ),
    { features: [{ kinds: ['magiseed'], perLevel: 1 }] },
  ),

  skill(
    CLASS,
    'Enxerto',
    139,
    1,
    'Com uma magissemente no jardim e ao menos 1 seção do relógio preenchida, por uma ação você a troca por outra que conheça, sem alterar o relógio.',
    `Enquanto houver uma magissemente no seu jardim e **1 ou mais seções** do relógio de germinação estiverem preenchidas, você pode usar uma ação para removê-la e plantar **outra** magissemente que você conheça. Isso **não altera** as seções preenchidas do relógio.`,
  ),

  skill(
    CLASS,
    'Influência Verdejante',
    139,
    1,
    'Permite fazer rituais de ritualismo e usar ritualismo para criar, animar e controlar vegetação, pólen, esporos e toxinas (exceto NPCs da espécie planta).',
    `Você pode fazer rituais da disciplina **ritualismo**. Além disso, pode usar ritualismo para **criar, animar e/ou controlar** vegetação, pólen, esporos e toxinas, mas não pode criar nem controlar NPCs da espécie planta dessa forma.

Veja [[rituais]] e, sobre o papel da magia no Natural Fantasy, [[magia-e-rituais-atlas]].`,
  ),

  skill(
    CLASS,
    'Jardinagem Marcial',
    139,
    3,
    'Depois de plantar com Cloromancia (não com Enxerto): um ataque livre ou um feitiço de até 5 + NP × 5 PM, sem gastar ação, com RA 0 no dano.',
    `Depois de plantar uma magissemente com [[cloromancia]] (mas **não** com [[enxerto]]), escolha um efeito:

- fazer um **ataque livre** com uma arma equipada; **ou**
- fazer a ação **Feitiço** sem usar ação, lançando um feitiço com custo total de até **(5 + (NP × 5))** PM (você ainda paga o custo).

Sua RA no teste de Precisão ou de Magia conta como **0** para calcular o dano desse ataque ou feitiço.`,
  ),

  ...magiseeds,
];

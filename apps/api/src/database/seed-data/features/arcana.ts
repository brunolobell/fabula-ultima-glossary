import { EntrySource } from '../../../entries/entry-types';
import { slugify } from '../../../entries/slug';
import { feature, featureTable, Of } from '../helpers';

/**
 * The Arcanista's Arcana: the 9 of the Livro Básico (p. 181-183), the 6 of the
 * Bestiary Vol. I (p. 338-343, English, translated by us and unofficial, see ADR 0004)
 * and the 2 examples of the Atlas High Fantasy (p. 69 and 70).
 * The Livro Básico's Arcanista file is not wrapped by `inBook()`, so every Entry
 * names its own `source`.
 */

const SEE_RULES =
  'Regras gerais (fundir-se, dispensar, domínios): veja a classe [[arcanista]] e o Poder [[vincular-e-invocar]].';

const DISMISS_SCALING =
  'Como esse efeito causa dano, ele aumenta em +10 a partir do 20º nível e em +20 a partir do 40º (regra geral dos Arcanos, na classe [[arcanista]]).';

interface Row {
  domains: string;
  entry: Of<'feature'>;
}

interface ArcanumInput {
  name: string;
  source: EntrySource;
  page: number;
  domains: string;
  summary: string;
  /** Markdown of the Fundir section (with its own bold label). */
  merge: string;
  /** Markdown of the Dispensar section (with its own bold label). */
  dismiss: string;
  /** Lines before the Domínios (the Vol. I's title and its translation note). */
  intro?: string;
}

const arcanum = ({
  name,
  source,
  page,
  domains,
  summary,
  merge,
  dismiss,
  intro,
}: ArcanumInput): Row => ({
  domains,
  entry: feature('arcanum', 'Arcanista', {
    name,
    source,
    page,
    summary,
    body: `${intro ? `${intro}\n\n` : ''}**Domínios:** ${domains}.\n\n${merge}\n\n${dismiss}\n\n${SEE_RULES}`,
  }),
});

/** The note on a Vol. I Arcanum: its source, the unofficial translation and the English names. */
const vol1Note = (
  page: number,
  title: string,
  original: string,
  mergeName: string,
  dismissName: string,
): string =>
  `*${title}*\n\n*Arcano do Bestiary Vol. I (inglês, não oficial; tradução nossa), p. ${page}. Nome original: ${original}. Fundir: ${mergeName}. Dispensar: ${dismissName}.*`;

const baseRows: Row[] = [
  arcanum({
    name: 'Arcano da Espada',
    source: 'livro-basico',
    page: 181,
    domains: 'conquista, heroísmo, liderança',
    summary:
      'Fundir: ataques com 5 de dano adicional, sem tipo, e a opção de dar multi ao ataque. Não tem efeito de dispensar.',
    merge:
      '**Fundir.** Seus ataques causam 5 pontos de dano adicionais. Enquanto você estiver fundido, o dano dos seus ataques fica sem tipo e não pode receber um (por isso Afinidades a dano não o afetam). Ao atacar, você pode dar ao ataque a propriedade **multi** com qualquer quantidade de alvos; se fizer isso, o Arcano é dispensado sozinho quando o ataque termina de ser resolvido, o que não vale como dispensa voluntária.',
    dismiss: '**Dispensar.** Este Arcano não tem efeito de dispensar.',
  }),
  arcanum({
    name: 'Arcano da Forja',
    source: 'livro-basico',
    page: 181,
    domains: 'calor, fogo, metal',
    summary:
      'Fundir: Resistência a fogo e dano de fogo que ignora Resistências. Dispensar: Forja (cria arma, armadura ou escudo básicos) ou Inferno (30 de dano de fogo).',
    merge:
      '**Fundir.** Você tem Resistência a dano de fogo, e todo dano de fogo que você causa ignora Resistências.',
    dismiss: `**Dispensar.** Escolha Forja ou Inferno:

- **Forja.** Você cria uma arma, uma armadura ou um escudo básicos, à sua escolha (veja as páginas 130 a 133). O item criado por esta opção antes desaparece quando você a usa de novo. Uma arma criada assim causa dano de fogo no lugar de dano físico.
- **Inferno.** Cada criatura que você veja e escolha sofre 30 pontos de dano de fogo, que ignora Resistências. ${DISMISS_SCALING}`,
  }),
  arcanum({
    name: 'Arcano da Geada',
    source: 'livro-basico',
    page: 181,
    domains: 'frio, gelo, silêncio',
    summary:
      'Fundir: Resistência a gelo, imunidade a enfurecido e dano de gelo que ignora Resistências. Dispensar: Era do Gelo (30 de dano de gelo).',
    merge:
      '**Fundir.** Você tem Resistência a dano de gelo e é imune a enfurecido. Todo dano de gelo que você causa ignora Resistências.',
    dismiss: `**Dispensar (Era do Gelo).** Cada criatura que você veja e escolha sofre 30 pontos de dano de gelo, que ignora Resistências. ${DISMISS_SCALING}`,
  }),
  arcanum({
    name: 'Arcano da Roda',
    source: 'livro-basico',
    page: 182,
    domains: 'destino, tempo, velocidade',
    summary:
      'Fundir: imunidade a lento e Defesa +1. Dispensar: Congelar o Tempo (deixa criaturas lentas ou tira uma ação de quem já está lento).',
    merge: '**Fundir.** Você é imune a lento, e sua Defesa sobe em +1.',
    dismiss:
      '**Dispensar (Congelar o Tempo).** As criaturas que você veja e escolha ficam lentas. Quem já estava lento faz, em vez disso, uma ação a menos no próximo turno (no mínimo zero ações).',
  }),
  arcanum({
    name: 'Arcano da Torre',
    source: 'livro-basico',
    page: 182,
    domains: 'julgamento, proteção, sacrifício',
    summary:
      'Fundir: aliados em cena ganham Resistência a um tipo de dano escolhido. Dispensar: Julgamento (30 de dano de luz).',
    merge:
      '**Fundir.** Ao invocar o Arcano, escolha um tipo de dano entre ar, fogo, gelo, raio, terra e trevas. Até ele ser dispensado, cada aliado seu em cena tem Resistência ao tipo escolhido; você não recebe essa Resistência.',
    dismiss: `**Dispensar (Julgamento).** Cada criatura que você veja e escolha sofre 30 pontos de dano de luz, que ignora Resistências. ${DISMISS_SCALING}`,
  }),
  arcanum({
    name: 'Arcano do Carvalho',
    source: 'livro-basico',
    page: 182,
    domains: 'plantas, terra, veneno',
    summary:
      'Fundir: Resistência a terra e veneno, imunidade a envenenado e 5 PV a mais ao recuperar PV. Dispensar: Florescer (cura envenenado e recupera 40 PV).',
    merge:
      '**Fundir.** Você tem Resistência a dano de terra e de veneno e é imune a envenenado. Toda vez que recupera PV, você recupera 5 PV adicionais.',
    dismiss:
      '**Dispensar (Florescer).** As criaturas que você veja e escolha, você incluída, deixam de estar envenenadas e recuperam 40 PV. A cura sobe para 50 PV a partir do 20º nível e para 60 PV a partir do 40º.',
  }),
  arcanum({
    name: 'Arcano do Céu',
    source: 'livro-basico',
    page: 183,
    domains: 'chuva, névoa, tempestades',
    summary:
      'Fundir: Resistência a ar e raio e previsão do tempo do dia seguinte. Dispensar: Tempestade (30 de dano de raio).',
    merge:
      '**Fundir.** Você tem Resistência a dano de ar e de raio. Com uma ação, você descobre o clima do dia seguinte numa área de raio de dois dias de Viagem, e o Mestre responde com a verdade.',
    dismiss: `**Dispensar (Tempestade).** Cada criatura que você veja e escolha sofre 30 pontos de dano de raio, que ignora Resistências. ${DISMISS_SCALING}`,
  }),
  arcanum({
    name: 'Arcano do Grimório',
    source: 'livro-basico',
    page: 183,
    domains: 'compreensão, conhecimento, revelações',
    summary:
      'Fundir: domina todos os idiomas e Astúcia um passo maior. Dispensar: Oráculo (uma pergunta respondida com sinceridade pelo Mestre).',
    merge:
      '**Fundir.** Você sabe ler, escrever, falar e entender todos os idiomas, e seu dado de Astúcia conta como um passo maior (no máximo d12).',
    dismiss:
      '**Dispensar (Oráculo).** Você faz uma única pergunta ao Mestre, que responde com sinceridade ao descrever a visão que o Grimório lhe mostra. Depois de usado, esse efeito só fica disponível de novo na manhã seguinte, e a mesma pergunta nunca pode ser feita duas vezes. O Mestre decide quais perguntas são parecidas demais.',
  }),
  arcanum({
    name: 'Arcano do Portão',
    source: 'livro-basico',
    page: 183,
    domains: 'espaço, vazio, viagens',
    summary:
      'Fundir: Resistência a trevas e Defesa Mágica +1. Dispensar: Oblívio (30 de dano de trevas) ou Translocar (teletransporte para até 1 dia de Viagem).',
    merge:
      '**Fundir.** Você tem Resistência a dano de trevas, e sua Defesa Mágica sobe em +1.',
    dismiss: `**Dispensar.** Escolha Oblívio ou Translocar:

- **Oblívio.** Cada criatura que você veja e escolha sofre 30 pontos de dano de trevas, que ignora Resistências. ${DISMISS_SCALING}
- **Translocar.** Você e até cinco outras criaturas voluntárias são teletransportadas para um local que você já visitou, a até 1 dia de Viagem.`,
  }),
];

const vol1Rows: Row[] = [
  arcanum({
    name: 'Arcano da Górgona',
    source: 'bestiary-vol-1',
    page: 338,
    domains: 'terra, meditação, compreensão',
    summary:
      'Fundir: Resistência a terra, dano que pode virar de terra (+5) e uma vantagem por turno ao atacar com arma. Dispensar: Força Emergente (Vigor e Vontade um passo maior, ou 30 de dano de terra).',
    intro: vol1Note(
      338,
      'Guardiã Cardeal do Deserto Ocidental.',
      'Gorgon',
      'Titanic Embrace',
      'Strength Emergent',
    ),
    merge: `**Fundir (Abraço Titânico).**

- Você tem Resistência a dano de terra.
- Ao causar dano, você pode fazer o tipo dele virar terra.
- Enquanto o dano que você causa for de terra, ele causa 5 pontos adicionais.
- Uma vez por turno em conflito, ao atacar com uma arma equipada, escolha uma opção: o ataque ganha **multi (2)**; ou, sendo corpo a corpo, ele pode mirar criaturas que um ataque corpo a corpo normalmente não alcançaria; ou todo inimigo que perder PV por esse ataque fica atordoado.`,
    dismiss: `**Dispensar (Força Emergente).** Escolha uma opção:

- Você e cada aliado em cena tratam Vigor e Vontade como um passo maior (no máximo d12) até o fim do seu próximo turno.
- Você causa 30 pontos de dano de terra a cada inimigo que veja e que não esteja voando, flutuando, caindo ou de outro modo no ar. Esse dano ignora as Resistências e as Imunidades de criaturas atordoadas. ${DISMISS_SCALING}`,
  }),
  arcanum({
    name: 'Arcano da Harpia',
    source: 'bestiary-vol-1',
    page: 339,
    domains: 'determinação, velocidade, vento',
    summary:
      'Fundir: Resistência a ar, Destreza maior sem armadura marcial e uma ação de dano de ar que acumula Pontos de Turbulência. Dispensar: Golpe de Furacão (dano pelos pontos perdidos).',
    intro: vol1Note(
      339,
      'Guardiã Cardeal do Oceano Oriental.',
      'Harpy',
      'Turbulent Updraft',
      'Hurricane Slash',
    ),
    merge: `**Fundir (Corrente Ascendente Turbulenta).**

- Você tem Resistência a dano de ar.
- Sem armadura marcial equipada, trate a Destreza como um passo maior (no máximo d12).
- Uma vez por turno em conflito, você pode fazer a ação Poder para causar dano de ar igual a **(10 + o número de faces do seu dado de Destreza atual)** em até dois inimigos que veja; os que perderem PV assim também ficam fracos. Depois, você ganha 1 **Ponto de Turbulência**, ou 2 se escolheu atingir um só inimigo. O dano sobe 5 a partir do 20º nível e 10 a partir do 40º.
- Ao dispensar o Arcano, você perde todos os Pontos de Turbulência.`,
    dismiss: `**Dispensar (Golpe de Furacão).** Escolha ar ou físico: você causa, em um inimigo que veja, dano desse tipo igual a **(10 + 10 × os Pontos de Turbulência que perdeu ao dispensar)**. Com 2 ou mais pontos perdidos, esse dano ignora Resistências. Um inimigo voador que perder PV por ele é obrigado a pousar na hora. ${DISMISS_SCALING}`,
  }),
  arcanum({
    name: 'Arcano da Fênix',
    source: 'bestiary-vol-1',
    page: 340,
    domains: 'purificação, fogo, renascimento',
    summary:
      'Fundir: Resistência a fogo, uma ação por turno de dano de fogo ou cura de condições, e volta com 1 PV ao chegar a 0. Dispensar: Bênçãos do Fogo (cura em grupo ou chuva de fogo).',
    intro: vol1Note(
      340,
      'Guardiã Cardeal do Vulcão do Norte.',
      'Phoenix',
      'Blazing Corona',
      'Blessings of Fire',
    ),
    merge: `**Fundir (Coroa Flamejante).**

- Você tem Resistência a dano de fogo.
- Uma vez por turno em conflito, você pode fazer a ação Poder e escolher uma opção: causar dano de fogo igual a **(10 + 5 × a maior força entre os seus Laços)** em até dois inimigos que veja; ou fazer uma criatura que veja se recuperar de todas as condições e, se você estiver em chamas, recuperar também 20 PV. O dano sobe 5 a partir do 20º nível e 10 a partir do 40º.
- Se você chegaria a 0 PV sem estar em chamas, fica de pé com exatamente 1 PV e passa a estar em chamas.
- Ao dispensar o Arcano, você deixa de estar em chamas, se estava.`,
    dismiss: `**Dispensar (Bênçãos do Fogo).** Escolha uma opção:

- **Calor purificador.** Você e cada aliado em cena recuperam 30 PV e se recuperam de todas as condições. A cura sobe para 40 PV a partir do 30º nível e ganha mais 10 PV se você estava em chamas ao dispensar.
- **Chuva de plumas em brasa.** Você causa 20 pontos de dano de fogo, que ignora Resistências, a cada inimigo que veja, e mais 10 de dano adicional se estava em chamas ao dispensar. ${DISMISS_SCALING}`,
  }),
  arcanum({
    name: 'Arcano da Ondina',
    source: 'bestiary-vol-1',
    page: 341,
    domains: 'gelo, percepção, proteção',
    summary:
      'Fundir: Resistência a gelo, 5 Pontos de Permafrost que reduzem o dano sofrido e alimentam um ataque de gelo. Dispensar: Decreto Abaixo de Zero (avalanche ou barreira de Resistências).',
    intro: vol1Note(
      341,
      'Guardiã Cardeal das Montanhas do Sul.',
      'Undine',
      'Empress of Everlasting Snow',
      'Subzero Decree',
    ),
    merge: `**Fundir (Imperatriz da Neve Eterna).**

- Você tem Resistência a dano de gelo.
- Ao se fundir, você ganha 5 **Pontos de Permafrost**. Nunca pode ter mais de 5 e perde os que restarem ao dispensar o Arcano.
- Uma vez por turno em conflito, você pode fazer a ação Poder para causar dano de gelo igual a **(20 + seus Pontos de Permafrost atuais)** em um inimigo que veja; depois disso, perde 1 Ponto de Permafrost. O dano sobe 5 a partir do 20º nível e 10 a partir do 40º.
- Quando você e/ou aliados em cena sofrem dano, ele é reduzido em tantos pontos quanto os seus Pontos de Permafrost atuais (antes das Afinidades); em seguida você perde 1 Ponto de Permafrost.`,
    dismiss: `**Dispensar (Decreto Abaixo de Zero).** Escolha uma opção:

- **Fenda de avalanche.** Você causa 30 pontos de dano de gelo a cada inimigo que veja. Esse dano ignora Resistências e diminui em 5 por Ponto de Permafrost perdido ao dispensar. ${DISMISS_SCALING}
- **Barreira da alma de inverno.** Para cada Ponto de Permafrost perdido ao dispensar, escolha um tipo entre trevas, gelo, luz, físico e veneno. Até o fim do seu próximo turno, você e cada aliado em cena têm Resistência a cada tipo escolhido. Se perdeu menos de 2 pontos, escolha um único tipo, e o efeito dura até o fim da cena ou até você usar a Barreira da alma de inverno de novo.`,
  }),
  arcanum({
    name: 'Arcano do Unicórnio',
    source: 'bestiary-vol-1',
    page: 342,
    domains: 'adivinhação, raios, punição',
    summary:
      'Fundir: Resistência a raio, todo dano vira de raio e ignora Resistências, e Pontos de Raio acumulados ao sofrer dano. Dispensar: Descarga Trovejante (40 de dano de raio).',
    intro: vol1Note(
      342,
      'Guardião Cardeal das Planícies Centrais.',
      'Unicorn',
      'Crackling Aura',
      'Thundering Discharge',
    ),
    merge: `**Fundir (Aura Crepitante).**

- Você tem Resistência a dano de raio.
- Ao sofrer dano de um tipo diferente de terra, você ganha 1 **Ponto de Raio**, ou 2 se estiver em crise.
- Todo dano que você causa vira de raio, o tipo não pode mudar e o dano ignora Resistências.
- Ao causar dano de raio estando hipercondutor, você causa dano adicional igual aos seus Pontos de Raio.
- Ao dispensar o Arcano, você perde todos os Pontos de Raio.`,
    dismiss: `**Dispensar (Descarga Trovejante).** Você causa 40 pontos de dano de raio em um inimigo que veja; o dano ignora Resistências se você estiver hipercondutor. Uma criatura que perder PV por ele deixa de ser afetada por todos os feitiços de duração Cena que a afetem. Depois, se você perdeu 5 ou mais Pontos de Raio ao dispensar e não está hipercondutor, pode invocar este Arcano de novo na hora, sem ação e sem PM. Se o fizer, você fica hipercondutor e não pode dispensá-lo por vontade própria até o início do seu próximo turno. ${DISMISS_SCALING}`,
  }),
  arcanum({
    name: 'Arcano de Zirnitra',
    source: 'bestiary-vol-1',
    page: 343,
    domains: 'energia, magia, renovação',
    summary:
      'Fundir: Resistência a trevas e luz, cinco feitiços sem aprendê-los e lançamentos sem custo de PM duas vezes. Dispensar: cura total, grande ritual ou Nitraclismo (30 de dano).',
    intro: vol1Note(
      343,
      'A antiga deusa-dragão das almas e da feitiçaria.',
      'Zirnitra',
      'Shadowlight Halo',
      'Truths of Destruction and Creation',
    ),
    merge: `**Fundir (Halo de Luz e Sombra).**

- Você tem Resistência a dano de trevas e de luz.
- Você pode lançar [[dissipar]], [[fulgur]], [[glacies]], [[ignis]] e [[reforcar]] sem os ter aprendido (listas do Elementalista, do Entropista e do Espiritualista do Livro Básico).
- Ao lançar um feitiço ofensivo, você pode usar **(VON + VON)** no teste de Magia; se o fizer, ganha também um bônus nesse teste igual ao dobro do número de criaturas alvo.
- Ao lançar um feitiço, você pode ignorar o custo em PM. Depois de ignorar dois custos assim, o Arcano é dispensado automaticamente, depois de resolvido o feitiço (isso não vale como dispensa voluntária).`,
    dismiss: `**Dispensar (Verdades da Destruição e da Criação).** Escolha uma opção:

- **Favor da Deusa-Dragão.** Uma criatura que você veja recupera 999 PV e se recupera de todas as condições.
- **Guardiã do Grande Ritual.** Até o fim da cena, você pode fazer rituais das disciplinas elementalismo, entropismo, ritualismo e espiritualismo. O primeiro ritual da cena custa metade dos PM, e nenhum outro efeito altera esse custo. Só pode ser escolhida uma vez por cena e nunca numa cena de conflito.
- **Nitraclismo.** Você causa 30 pontos de dano a cada inimigo que veja: de luz se você não está em crise, de trevas se está. O dano ignora Resistências e também as Imunidades e Absorções de inimigos de patente campeã. ${DISMISS_SCALING}`,
  }),
];

const exampleRows: Row[] = [
  arcanum({
    name: 'Arcano do Touro',
    source: 'high-fantasy',
    page: 69,
    domains: 'paciência, tenacidade, terra',
    summary:
      'Exemplo do Atlas High Fantasy. Fundir: imunidade a fraco e enfurecido e 5 PM a mais ao recuperar PM. Dispensar: Terremoto (30 de dano de terra).',
    intro:
      '*Exemplo de Arcano novo do Atlas High Fantasy (p. 69), feito para um mundo cujos Arcanos seguem os doze signos do zodíaco.*',
    merge:
      '**Fundir.** Você é imune às condições fraco e enfurecido. Toda vez que recupera PM, você recupera 5 PM adicionais.',
    dismiss: `**Dispensar (Terremoto).** Cada criatura que você veja e escolha sofre 30 pontos de dano de terra, que ignora Resistências. ${DISMISS_SCALING}`,
  }),
  arcanum({
    name: 'Boudicca, a Lança Rebelde',
    source: 'high-fantasy',
    page: 70,
    domains: 'batalha, independência, rebelião',
    summary:
      'Exemplo do Atlas High Fantasy, mais forte que a média por nascer de uma Revelação. Fundir: 5 de dano adicional e todo dano vira de luz. Dispensar (só em crise): Segunda Chance (30 PV e todas as condições).',
    intro:
      '*Exemplo de Arcano novo do Atlas High Fantasy (p. 70), nascido do Poder Heroico [[revelacao]]; por isso é mais forte que a média.*',
    merge:
      '**Fundir.** Seus ataques causam 5 pontos de dano adicionais, e todo dano que você causa passa a ser de luz, sem que esse tipo possa ser mudado.',
    dismiss:
      '**Dispensar (Segunda Chance).** Só pode ser usado se você estiver em crise. As criaturas que você veja e escolha recuperam 30 PV e se recuperam de todas as condições. A cura sobe para 40 PV a partir do 20º nível e para 50 PV a partir do 40º.',
  }),
];

const rows: Row[] = [...baseRows, ...vol1Rows, ...exampleRows];

export const arcana: Of<'feature'>[] = rows.map((row) => row.entry);

const tableOf = (list: Row[]): string =>
  featureTable(
    ['Arcano', 'Domínios', 'Efeitos'],
    list,
    (row) => row.entry,
    (row) => [row.domains, row.entry.summary],
  );

/** The nine of the Livro Básico, for the section "Os Arcanos" of the Class. */
export const arcanaTable: string = tableOf(baseRows);

/** The six of the Bestiary Vol. I, for the section "Arcanos do Bestiary Vol. I". */
export const vol1ArcanaTable: string = tableOf(vol1Rows);

/** The two Atlas High Fantasy examples, as links for a sentence of the Class. */
export const exampleArcanaLinks: string = exampleRows
  .map(({ entry }) => `[[${slugify(entry.name)}]]`)
  .join(' e ');

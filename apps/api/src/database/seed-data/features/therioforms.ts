import { feature, featureTable, Of } from '../helpers';

/**
 * The Mutante's terioformas (Atlas Techno Fantasy p. 156-157), in the book's order.
 * The Class file appends them to its array, so `inBook()` sets their source.
 */

const HOW_IT_WORKS =
  'Você a manifesta com o Poder [[teriomorfose]] (ou, pelas sugestões do Mestre, com [[genoclepse]]); os efeitos duram até o fim da cena.';

interface Therioform {
  /** Which NPCs the Genoclepse of the Mestre may pair with it. */
  suggestions: string;
  entry: Of<'feature'>;
}

const therioform = (
  name: string,
  page: number,
  suggestions: string,
  summary: string,
  effect: string,
): Therioform => ({
  suggestions,
  entry: feature('therioform', 'Mutante', {
    name,
    page,
    summary,
    body: `**Sugestões de Genoclepse:** ${suggestions}\n\n${effect}\n\n${HOW_IT_WORKS}`,
  }),
});

/** Four terioformas turn all the damage of attacks and spells into one type and add a rider to unarmed attacks. */
const damage = (
  name: string,
  page: number,
  suggestions: string,
  type: string,
  rider: string,
): Therioform =>
  therioform(
    name,
    page,
    suggestions,
    `Todo dano dos seus ataques e feitiços vira de ${type}; com ataques desarmados desse tipo, inimigos que percam 20 PV ou mais por eles ficam ${rider}.`,
    `Todo dano causado por seus ataques e feitiços vira dano de **${type}**. Enquanto seus **ataques desarmados** causarem dano de ${type}, os inimigos que perderem **20 PV ou mais** por esses ataques também ficam **${rider}**.`,
  );

const rows: Therioform[] = [
  therioform(
    'Anfíbia',
    156,
    'anfíbios, criaturas com regeneração, monstros aquáticos.',
    'Respira debaixo d’água e enxerga bem na penumbra; ao recuperar PV, recupera 5 a mais e pode se recuperar na hora de uma condição à sua escolha.',
    'Você respira debaixo d’água e enxerga com perfeição em luz fraca. Quando recupera **PV**, recupera **5 PV adicionais** e pode se recuperar imediatamente de **uma única condição** à sua escolha.',
  ),
  therioform(
    'Arpátida',
    156,
    'lobos, aves de rapina, criaturas com sentidos de caça aguçados.',
    'Astúcia conta como um tipo de dado maior (máx. d12); ao causar dano pela primeira vez no turno, se alguma criatura estiver em crise, causa 5 de dano adicional a cada uma.',
    'Sua **Astúcia** conta como um tipo de dado maior (até o máximo de **d12**). Ao causar dano a uma ou mais criaturas pela primeira vez no seu turno, se ao menos uma delas estiver **em crise**, você causa **5 pontos de dano adicional** a cada uma dessas criaturas.',
  ),
  therioform(
    'Dinamotéria',
    156,
    'ursos, dinossauros, criaturas de tamanho e força descomunais.',
    'Dado atual de Vigor conta como um passo maior (máx. d12); em teste de relógio que inclua Vigor, preenche ou apaga 1 seção a mais.',
    'Seu **dado atual de Vigor** conta como um passo maior (máximo de **d12**). Ao ter sucesso em um teste para avançar ou retroceder um relógio, se o teste incluir **Vigor**, você pode preencher ou apagar **1 seção adicional** desse relógio.',
  ),
  damage(
    'Eletrófora',
    156,
    'criaturas elétricas, elementais do raio, robôs.',
    'raio',
    'lentos',
  ),
  therioform(
    'Neurofagoida',
    156,
    'parasitas, mortos-vivos, criaturas que se alimentam de almas.',
    'Ao usar Biofagia, também recupera PM igual a 4 + seu NP em Teriomorfose.',
    'Quando usa [[biofagia]], você também recupera uma quantidade de **PM** igual a **(4 + seu NP em Teriomorfose)**.',
  ),
  damage(
    'Pirófora',
    157,
    'besouros-bombardeiros, camarões-de-estalo, elementais de fogo.',
    'fogo',
    'atordoados',
  ),
  therioform(
    'Placófora',
    157,
    'crustáceos, tartarugas, criaturas blindadas e veículos.',
    'Sua Defesa vale 13 + metade do seu NP em Teriomorfose (se o valor atual for melhor, use-o).',
    'Sua **Defesa** é considerada igual a **(13 + (metade do seu NP em Teriomorfose))**. Se o valor atual for melhor, você ainda pode usá-lo.',
  ),
  damage(
    'Pneumófora',
    157,
    'moluscos com propulsão a jato, grandes feras aladas, foguetes.',
    'ar',
    'fracos',
  ),
  therioform(
    'Polípoda',
    157,
    'lulas, polvos, criaturas com tentáculos ou vinhas.',
    'Seus ataques desarmados recebem a propriedade multi (3).',
    'Seus **ataques desarmados** recebem a propriedade **multi (3)**.',
  ),
  therioform(
    'Pterotéria',
    157,
    'morcegos, pássaros, insetos alados, criaturas voadoras.',
    'Você voa: seus ataques corpo a corpo atingem voadores e só voadores (ou quem alcance voadores) o atingem em corpo a corpo; sem efeito se não puder voar livremente, e dano de ar, raio ou gelo em conflito o suspende até o próximo turno.',
    'Você **voa**: seus ataques corpo a corpo podem atingir criaturas voadoras e você só pode ser atingido por ataques corpo a corpo de **voadores** ou de quem alcance alvos voadores. Esses benefícios não valem se você não puder voar livremente (dentro de um veículo feito para criaturas de tamanho humano, num corredor estreito). Além disso, ao sofrer dano de **ar, raio ou gelo** em uma cena de conflito, você os perde até o início do seu próximo turno.',
  ),
  therioform(
    'Taquitéria',
    157,
    'gatos, gazelas, lebres, criaturas ágeis e rápidas.',
    'Dado atual de Destreza conta como um passo maior (máx. d12); em teste de relógio que inclua Destreza, preenche ou apaga 1 seção a mais.',
    'Seu **dado atual de Destreza** conta como um passo maior (máximo de **d12**). Ao ter sucesso em um teste para avançar ou retroceder um relógio, se o teste incluir **Destreza**, você pode preencher ou apagar **1 seção adicional** desse relógio.',
  ),
  damage(
    'Toxicófora',
    157,
    'aranhas, cobras, gosmas tóxicas e outras criaturas venenosas.',
    'veneno',
    'envenenados',
  ),
];

export const therioforms: Of<'feature'>[] = rows.map((row) => row.entry);

export const therioformTable: string = featureTable(
  ['Terioforma', 'Sugestões de Genoclepse', 'Efeito'],
  rows,
  (row) => row.entry,
  (row) => [row.suggestions, row.entry.summary],
);

import { FeatureChoice } from '../../../entries/entry-types';
import { feature, featureTable, Of } from '../helpers';

/**
 * The effects of the Gourmet's recipes (Atlas Natural Fantasy p. 152): one Entry
 * per row of the d12 table. The book numbers the rows and gives them no name, so
 * the names are ours. A recipe is a pair of flavors, one of these effects and,
 * when the effect asks for it, a choice (`details.choice`). The flavors are not
 * Entries: they are a constant of the web app. The Class file appends the
 * effects to its array, so `inBook()` sets their source.
 */

const CHOICE: Record<FeatureChoice, string> = {
  condition:
    'uma condição, entre atordoado, furioso, envenenado, abalado, lento ou fraco',
  'damage-type': 'um tipo de dano, entre fogo, gelo, raio, terra ou veneno',
  attribute: 'um dado de Atributo, entre Destreza, Astúcia, Vigor ou Vontade',
};

const PAGE = 152;
const CONFLICT = 'só funciona em cenas de conflito';
const ONLY_ONE =
  'Uma iguaria só aplica um efeito deste tipo: se a combinação de sabores trouxer dois ou mais, fica um e os outros são deixados de lado.';

interface Row {
  d12: number;
  name: string;
  choice?: FeatureChoice;
  /** The effect column of the Class table; plain text. */
  summary: string;
  /** What the effect does, in the body. */
  effect: string;
  /** More rules that apply to it. */
  extra?: string;
  entry: Of<'feature'>;
}

const effect = (
  d12: number,
  name: string,
  summary: string,
  text: string,
  choice?: FeatureChoice,
  extra?: string,
): Row => {
  const asks = choice
    ? `**Escolha:** ${CHOICE[choice]}. A escolha é feita ao registrar a combinação de sabores e vale dali em diante.\n\n`
    : '';
  const scene =
    d12 >= 5 ? `**Cena:** ${CONFLICT}.` : '**Cena:** sem restrição de cena.';
  return {
    d12,
    name,
    choice,
    summary,
    effect: text,
    extra,
    entry: feature('cookbook', 'Gourmet', {
      name,
      page: PAGE,
      summary,
      choice,
      body: `**d12:** ${d12}\n\n${asks}${scene}\n\n${text}${extra ? `\n\n${extra}` : ''}\n\nO livro numera este efeito e não lhe dá nome; o nome é nosso. Regras da iguaria: veja a classe [[gourmet]] e o Poder [[culinaria]].`,
    }),
  };
};

const rows: Row[] = [
  effect(
    1,
    'Recuperar condição',
    'Cada alvo é curado de uma condição, a que foi registrada na receita.',
    'Cada alvo da iguaria se livra da condição registrada.',
    'condition',
  ),
  effect(
    2,
    'Causar condição',
    'Cada alvo fica com uma condição, a que foi registrada na receita.',
    'Cada alvo da iguaria passa a ter a condição registrada.',
    'condition',
  ),
  effect(
    3,
    'Recuperar PV',
    'Cada alvo recupera 40 PV (50 a partir do 30º nível).',
    'Cada alvo da iguaria recupera 40 PV. A partir do 30º nível, são 50.',
  ),
  effect(
    4,
    'Recuperar PM',
    'Cada alvo recupera 40 PM (50 a partir do 30º nível).',
    'Cada alvo da iguaria recupera 40 PM. A partir do 30º nível, são 50.',
  ),
  effect(
    5,
    'Causar dano',
    'Causa 20 pontos de dano do tipo registrado a cada alvo (30 a partir do 30º nível).',
    'A iguaria causa 20 pontos de dano do tipo registrado a cada alvo. A partir do 30º nível, são 30.',
    'damage-type',
    ONLY_ONE,
  ),
  effect(
    6,
    'Dano adicional',
    'Até o fim do seu próximo turno, o dano do tipo registrado ganha 5 pontos adicionais em cada alvo.',
    'Até o fim do seu próximo turno, cada fonte de dano do tipo registrado causa 5 pontos de dano adicional em cada alvo da iguaria.',
    'damage-type',
  ),
  effect(
    7,
    'Impedir Guarda',
    'Cada alvo não pode fazer a ação Guarda no próximo turno dele.',
    'Cada alvo da iguaria fica impedido de fazer a ação [[guarda-acao]] no próximo turno dele.',
  ),
  effect(
    8,
    'Impedir Feitiço',
    'Cada alvo não pode fazer a ação Feitiço no próximo turno dele.',
    'Cada alvo da iguaria fica impedido de fazer a ação Feitiço no próximo turno dele.',
  ),
  effect(
    9,
    'Impedir Poder',
    'Cada alvo não pode fazer a ação Poder no próximo turno dele.',
    'Cada alvo da iguaria fica impedido de fazer a ação Poder no próximo turno dele.',
  ),
  effect(
    10,
    'Resistência',
    'Até o fim do seu próximo turno, cada alvo fica Resistente ao tipo de dano registrado.',
    'Até o fim do seu próximo turno, cada alvo da iguaria fica Resistente ao tipo de dano registrado.',
    'damage-type',
  ),
  effect(
    11,
    'Dado maior',
    'Até o fim do seu próximo turno, cada alvo conta o dado de Atributo registrado como um passo maior (máximo d12).',
    'Até o fim do seu próximo turno, cada alvo da iguaria considera o dado do Atributo registrado como um passo maior, sem passar de d12.',
    'attribute',
  ),
  effect(
    12,
    'Tipo de dano fixo',
    'No próximo turno de cada alvo, todo dano que ele causar passa a ser do tipo registrado, e esse tipo não pode mudar.',
    'No próximo turno de cada alvo da iguaria, todo dano que ele causar passa a ser do tipo registrado, e nada muda esse tipo.',
    'damage-type',
    ONLY_ONE,
  ),
];

export const cookbook: Of<'feature'>[] = rows.map((row) => row.entry);

export const cookbookTable: string = featureTable(
  ['Efeito', 'd12', 'O que faz'],
  rows,
  (row) => row.entry,
  (row) => [String(row.d12), row.summary],
);

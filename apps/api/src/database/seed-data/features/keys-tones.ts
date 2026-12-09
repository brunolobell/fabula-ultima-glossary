import { feature, featureTable, Of } from '../helpers';

/**
 * The Virtuoso's Escalas (Atlas High Fantasy p. 150) and Tons (p. 151), in the
 * book's order. The Class file appends them to its array, so `inBook()` sets
 * their source.
 */

const SING =
  'Um verso combina um volume, uma escala e um tom que você aprendeu; veja o Poder [[magicanto]].';

interface Key {
  type: string;
  condition: string;
  attribute: string;
  recovery: 'PV' | 'PM';
  entry: Of<'feature'>;
}

const key = (
  name: string,
  type: string,
  condition: string,
  attribute: string,
  recovery: 'PV' | 'PM',
): Key => ({
  type,
  condition,
  attribute,
  recovery,
  entry: feature('key', 'Virtuoso', {
    name: `Escala ${name}`,
    page: 150,
    summary: `Dano de ${type}, condição ${condition}, ${attribute}, recupera ${recovery}.`,
    body: `**Tipo de dano:** ${type}\n\n**Condição:** ${condition}\n\n**Atributo:** ${attribute}\n\n**Recuperação:** ${recovery}\n\nO tom do verso usa estes quatro valores: o tipo de dano, a condição, o Atributo e a recuperação da escala.\n\n${SING}`,
  }),
});

const keyRows: Key[] = [
  key('da Chama', 'fogo', 'abalado', 'Vigor', 'PV'),
  key('da Geada', 'gelo', 'fraco', 'Vontade', 'PM'),
  key('do Ferro', 'físico', 'lento', 'Vontade', 'PM'),
  key('do Resplendor', 'luz', 'atordoado', 'Astúcia', 'PV'),
  key('da Sombra', 'trevas', 'fraco', 'Destreza', 'PM'),
  key('da Pedra', 'terra', 'atordoado', 'Vigor', 'PV'),
  key('do Trovão', 'raio', 'abalado', 'Destreza', 'PV'),
  key('do Vento', 'ar', 'lento', 'Astúcia', 'PM'),
];

const tone = (name: string, summary: string, effect: string) =>
  feature('tone', 'Virtuoso', {
    name: `Tom ${name}`,
    page: 151,
    summary,
    body: `${effect}\n\n${SING}`,
  });

const toneRows: Of<'feature'>[] = [
  tone(
    'Agitado',
    'Cada alvo sofre dano do tipo da escala igual ao dobro do seu dado atual de Vontade, mais 10 no 20º nível e 20 no 40º.',
    'Cada alvo sofre dano do **tipo da escala** igual ao **dobro do seu dado atual de Vontade**. O dano aumenta em **+10** a partir do 20º nível, ou em **+20** a partir do 40º.',
  ),
  tone(
    'Ameaçador',
    'A primeira vez que o alvo sofrer dano antes do seu próximo turno, esse dano passa a ser do tipo da escala.',
    'Na primeira vez que o alvo sofrer dano antes do início do seu próximo turno, esse dano passa a ser do **tipo da escala**. O efeito vale separadamente, uma vez para cada alvo do verso.',
  ),
  tone(
    'Animado',
    'Até o seu próximo turno, um alvo que passe num teste com o Atributo da escala que mexa num Relógio preenche ou apaga uma seção a mais.',
    'Até o início do seu próximo turno, quando um alvo passar num teste com o **Atributo da escala** que permita avançar ou recuar um Relógio, ele pode preencher ou apagar **uma seção adicional** desse Relógio.',
  ),
  tone(
    'Calmo',
    'Cada alvo recupera PV ou PM, conforme a escala, igual a 10 mais o dobro do dado de Vontade, mais 10 no 20º nível e 20 no 40º.',
    'Cada alvo recupera a **recuperação da escala** (PV ou PM) em quantidade igual a **10 + o dobro do seu dado de Vontade**. A quantidade aumenta em **+10** a partir do 20º nível, ou em **+20** a partir do 40º.\n\nSe o tom recuperar PM, ele **não afeta** quem cantou o verso.',
  ),
  tone(
    'Mórbido',
    'Cada alvo sofre a condição da escala e perde a Resistência ao tipo de dano da escala, sem poder ganhá-la, até o seu próximo turno.',
    'Cada alvo sofre a **condição da escala** e também perde a sua Resistência a dano do **tipo da escala** (se tiver), até o início do seu próximo turno. Nesse período, ele não pode se tornar Resistente a esse tipo de dano.',
  ),
  tone(
    'Solene',
    'Cada alvo se recupera da condição da escala e fica Resistente ao tipo de dano da escala até o seu próximo turno.',
    'Cada alvo se recupera da **condição da escala** e também fica **Resistente** a dano do **tipo da escala** até o início do seu próximo turno.',
  ),
  tone(
    'Vibrante',
    'Cada alvo trata o Atributo da escala como um dado de tipo maior, até d12, até o seu próximo turno.',
    'Cada alvo trata o **Atributo da escala** como se fosse de um **tipo de dado maior** (até o máximo de d12) até o início do seu próximo turno.',
  ),
];

export const keys: Of<'feature'>[] = keyRows.map((row) => row.entry);
export const tones: Of<'feature'>[] = toneRows;

export const keyTable: string = featureTable(
  ['Escala', 'Tipo', 'Condição', 'Atributo', 'Recuperação'],
  keyRows,
  (row) => row.entry,
  (row) => [row.type, row.condition, row.attribute, row.recovery],
);

export const toneTable: string = featureTable(
  ['Tom', 'Efeito'],
  toneRows,
  (entry) => entry,
  (entry) => [entry.summary],
);

import { feature, featureTable, Of } from '../helpers';

/**
 * The Invocador's Invocações (Atlas Natural Fantasy p. 156-157), in the book's
 * order: the five Mananciais, four each. Nothing is picked: the NP of the Poder
 * Invocação opens them (Explosão 1, Praga 2, the others 3), which the body says.
 * The web reads the NP from the name ("... Explosão", "... Praga"), because the
 * validator keeps `details.tier` for the Inventor's tiered kinds. The Class file
 * appends them to its array, so `inBook()` sets their source.
 */

type Kind = 'explosão' | 'praga' | 'outra';

interface Manancial {
  name: string;
  /** The damage type of the Manancial, as the book prints it. */
  damage: string;
  page: number;
}

const NP_OF: Record<Kind, 1 | 2 | 3> = { explosão: 1, praga: 2, outra: 3 };

const ACCESS: Record<Kind, string> = {
  explosão: 'NP 1 ou mais (invocação do tipo explosão)',
  praga: 'NP 2 ou mais (invocação do tipo praga)',
  outra: 'NP 3',
};

const SEE_RULES =
  'Só pode ser feita com o manancial na cena. Regras gerais das invocações: veja a classe [[invocador]] e o Poder [[invocacao]].';

const SCALING = {
  damage:
    'A partir do 20º nível, o dano desta invocação aumenta em 5 pontos (10 a partir do 40º).',
  recovery:
    'A partir do 20º nível, a recuperação desta invocação aumenta em 10 PV (20 a partir do 40º).',
  loss: 'A partir do 20º nível, a perda desta invocação aumenta em 10 PM (20 a partir do 40º).',
} as const;

interface Row {
  manancial: Manancial;
  kind: Kind;
  entry: Of<'feature'>;
}

const invocation = (
  manancial: Manancial,
  kind: Kind,
  name: string,
  summary: string,
  effect: string,
  scaling?: keyof typeof SCALING,
): Row => ({
  manancial,
  kind,
  entry: feature('invocation', 'Invocador', {
    name,
    page: manancial.page,
    summary,
    body: `**Manancial:** ${manancial.name} (dano de ${manancial.damage})\n\n**Acesso:** ${ACCESS[kind]}\n\n${effect}${scaling ? `\n\n${SCALING[scaling]}` : ''}\n\n${SEE_RULES}`,
  }),
});

const explosion = (m: Manancial, name: string): Row =>
  invocation(
    m,
    'explosão',
    name,
    `Dano direto de ${m.damage}: 20 pontos.`,
    `O alvo sofre 20 pontos de dano de ${m.damage}, causado por você.`,
    'damage',
  );

const plague = (m: Manancial, name: string, types: string): Row =>
  invocation(
    m,
    'praga',
    name,
    `Marca o alvo até o início do seu próximo turno: dano de ${types} nele aumenta em 5.`,
    `Até o início do seu próximo turno, cada fonte de dano de ${types} causa ao alvo 5 pontos de dano adicional.`,
  );

const heal = (m: Manancial, name: string): Row =>
  invocation(
    m,
    'outra',
    name,
    'Cura 30 PV do alvo.',
    'O alvo recupera 30 PV.',
    'recovery',
  );

const strike = (
  m: Manancial,
  name: string,
  condition: string,
  mpLoss = false,
): Row =>
  mpLoss
    ? invocation(
        m,
        'outra',
        name,
        `Drena 20 PM do alvo e o deixa ${condition}.`,
        `O alvo tem 20 PM drenados e passa a ficar ${condition}.`,
        'loss',
      )
    : invocation(
        m,
        'outra',
        name,
        `Dano de ${m.damage}: 10 pontos, e o alvo fica ${condition}.`,
        `O alvo sofre 10 pontos de dano de ${m.damage} e fica ${condition}.`,
        'damage',
      );

const ar: Manancial = { name: 'Ar', damage: 'ar', page: 156 };
const terra: Manancial = { name: 'Terra', damage: 'terra', page: 157 };
const fogo: Manancial = { name: 'Fogo', damage: 'fogo', page: 157 };
const raio: Manancial = { name: 'Raio', damage: 'raio', page: 157 };
const agua: Manancial = { name: 'Água', damage: 'gelo', page: 157 };

const rows: Row[] = [
  explosion(ar, 'Aero Explosão'),
  plague(ar, 'Aero Praga', 'raio e fogo'),
  heal(ar, 'Brisa'),
  strike(ar, 'Tornado', 'atordoado'),

  explosion(terra, 'Geo Explosão'),
  plague(terra, 'Geo Praga', 'ar e gelo'),
  heal(terra, 'Germinar'),
  strike(terra, 'Areia Movediça', 'lento'),

  explosion(fogo, 'Pyro Explosão'),
  plague(fogo, 'Pyro Praga', 'terra e gelo'),
  strike(fogo, 'Centelha', 'abalado'),
  strike(fogo, 'Fumaça', 'fraco', true),

  explosion(raio, 'Electro Explosão'),
  plague(raio, 'Electro Praga', 'terra e fogo'),
  strike(raio, 'Estática', 'lento'),
  strike(raio, 'Trovão', 'atordoado', true),

  explosion(agua, 'Hidro Explosão'),
  plague(agua, 'Hidro Praga', 'ar e raio'),
  strike(agua, 'Calafrio', 'atordoado', true),
  strike(agua, 'Congelamento', 'fraco'),
];

export const invocations: Of<'feature'>[] = rows.map((row) => row.entry);

export const invocationTable: string = featureTable(
  ['Invocação', 'Manancial', 'Acesso', 'Efeito'],
  rows,
  (row) => row.entry,
  (row) => [
    `${row.manancial.name} (${row.manancial.damage})`,
    `NP ${NP_OF[row.kind]}`,
    row.entry.summary,
  ],
);

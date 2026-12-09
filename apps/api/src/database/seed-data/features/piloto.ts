import { slugify } from '../../../entries/slug';
import { feature, featureTable, Of } from '../helpers';

/**
 * The Piloto's Estruturas (Atlas Techno Fantasy p. 165) and basic modules:
 * armor (p. 165), weapon (p. 166-167) and support (p. 168-169), in the book's
 * order. The Class file appends them to its array, so `inBook()` sets their
 * source. The numbers live here only: the Class tables are generated from them.
 * The rare modules (equipment tagged "módulo") are other Entries.
 *
 * Slugs are explicit because bare names such as "Escudo", "Poder" or "Arcano"
 * would read as other things under /caracteristicas.
 */

const CLASS = 'Piloto';

const SEE_RULES =
  'Regras gerais do veículo pessoal (módulos ativos, passageiros, conserto): veja a classe [[piloto]] e o Poder [[veiculo-pessoal]].';

// ---- Estruturas ------------------------------------------------------------

interface Structure {
  entry: Of<'feature'>;
  passengers: string;
  distance: string;
  modules: string;
}

const structure = (
  name: string,
  summary: string,
  passengers: string,
  distance: string,
  weaponSlots: number,
  extra: string,
  shown: string,
): Structure => {
  const modules = `Até ${weaponSlots} de arma, 1 de armadura, qualquer número de suporte.${extra ? ` ${extra}` : ''}`;
  return {
    passengers,
    distance,
    modules,
    entry: feature('vehicle', CLASS, {
      name,
      slug: `estrutura-${slugify(name)}`,
      page: 165,
      summary,
      body: `${shown}

**Passageiros:** ${passengers} (criaturas de tamanho humano, além do piloto)

**Distância num dia de viagem:** ${distance}

**Módulos ativos ao mesmo tempo:** ${modules}

${SEE_RULES}`,
    }),
  };
};

const structures: Structure[] = [
  structure(
    'Exoesqueleto',
    'Armadura energizada, sem passageiros, distância sem modificador, até 2 módulos de arma.',
    'Nenhum',
    'sem modificador',
    2,
    'Com Compressão Tecnológica, ignore o custo em PI.',
    'Armaduras energizadas e membros mecânicos: o veículo veste o piloto.',
  ),
  structure(
    'Mecha',
    'Robô pilotado por dentro, sem passageiros, distância × 2, até 2 módulos de arma.',
    'Nenhum',
    '× 2',
    2,
    '',
    'Grandes robôs que o piloto comanda por dentro.',
  ),
  structure(
    'Montaria',
    'Animal, moto ou caça pequeno, até um passageiro, distância × 2, até 1 módulo de arma.',
    'Até um',
    '× 2',
    1,
    'Com Coração no Motor, ignore o custo em PM.',
    'Animais de montaria, motos, caças pequenos e skates voadores.',
  ),
];

export const structureTable = featureTable(
  ['Estrutura', 'Passageiros', 'Distância (1 dia de viagem)', 'Módulos'],
  structures,
  (s) => s.entry,
  (s) => [s.passengers, s.distance, s.modules],
);

// ---- Módulos de armadura ----------------------------------------------------

interface ArmorModule {
  entry: Of<'feature'>;
  defense: string;
  magicDefense: string;
  martial: boolean;
}

const armorModule = (
  name: string,
  defense: string,
  magicDefense: string,
  martial: boolean,
  note: string,
): ArmorModule => ({
  defense,
  magicDefense,
  martial,
  entry: feature('armor-module', CLASS, {
    name,
    slug: `modulo-${slugify(name)}`,
    page: 165,
    summary: martial
      ? `Armadura marcial: Defesa ${defense}, Def.M ${magicDefense}.`
      : `Armadura não marcial: Defesa ${defense}, Def.M ${magicDefense}.`,
    body: `**Defesa:** ${defense}

**Def.M:** ${magicDefense}

**Marcial:** ${martial ? 'sim' : 'não'}

${note}

Enquanto o módulo estiver ativo, ele ocupa o espaço de armadura do piloto, e os valores valem só para quem pilota. ${martial ? 'Conta como armadura marcial e fixa a Defesa e a Def.M; bônus de escudo e outros efeitos ainda se somam, e o piloto pode ativá-lo mesmo sem poder equipar armadura marcial.' : 'Não é marcial.'}

${SEE_RULES}`,
  }),
});

const armorModules: ArmorModule[] = [
  armorModule(
    'Cobertura Flexível',
    'dado de DES + 2',
    'dado de AST + 1',
    false,
    'Segue o dado atual de Destreza e de Astúcia, como uma armadura sem valor fixo.',
  ),
  armorModule(
    'Cobertura Pesada',
    '12',
    '8',
    true,
    'A mais resistente à violência física e a mais fraca contra magia.',
  ),
  armorModule(
    'Cobertura Rúnica',
    '10',
    '11',
    true,
    'Protege mais contra magia do que contra golpes.',
  ),
  armorModule(
    'Cobertura Padrão',
    '11',
    '10',
    true,
    'Equilíbrio entre a proteção física e a mágica.',
  ),
];

export const armorModuleTable = featureTable(
  ['Módulo', 'Defesa', 'Def.M', 'Marcial'],
  armorModules,
  (m) => m.entry,
  (m) => [m.defense, m.magicDefense, m.martial ? 'sim' : 'não'],
);

// ---- Módulos de arma --------------------------------------------------------

interface WeaponModule {
  entry: Of<'feature'>;
  accuracy: string;
  damage: string;
  category: string;
  range: string;
  note: string;
}

const EXCLUSIVE = 'Exclusivo: sem outro módulo de arma ativo.';

const weaponModule = (
  name: string,
  page: 166 | 167,
  accuracy: string,
  damage: string,
  category: string,
  range: string,
  note = '',
  extra = '',
): WeaponModule => ({
  accuracy,
  damage,
  category,
  range,
  note: note || '—',
  entry: feature('weapon-module', CLASS, {
    name,
    slug: `modulo-${slugify(name)}`,
    page,
    summary:
      accuracy === '—'
        ? 'Conta como escudo: +2 em Def. e Def.M ao dirigir. Só Exoesqueleto e Mecha.'
        : `${category}, ${range.replace(' (assim impresso)', '')}: Precisão ${accuracy}, dano ${damage}.${note.startsWith('Exclusivo') ? ' Exclusivo.' : ''}`,
    body: `**Precisão:** ${accuracy}

**Dano:** ${damage}

**Categoria:** ${category}

**Alcance:** ${range}

${note ? `**Observação:** ${note}\n\n` : ''}${extra ? `${extra}\n\n` : ''}${accuracy === '—' ? 'Conta como escudo, não como arma, enquanto estiver ativo.' : 'Conta como arma de uma mão, não marcial, nos espaços de mão do piloto enquanto estiver ativo; não tem características, e as regras especiais dele não são características. Os exemplos de veículos do livro mostram módulos de arma repetidos (como a Lâmina × 2).'}

${SEE_RULES}`,
  }),
});

const PRINTED_RANGE = 'corpo a corpo (assim impresso)';

const weaponModules: WeaponModule[] = [
  weaponModule(
    'Arcano',
    166,
    '(DES + VON)',
    '(RA + 8) físico',
    'Arcana',
    'corpo a corpo',
  ),
  weaponModule(
    'Machado',
    166,
    '(DES + AST)',
    '(RA + 12) físico',
    'Pesada',
    'corpo a corpo',
  ),
  weaponModule(
    'Lâmina',
    166,
    '(DES + AST) + 1',
    '(RA + 6) físico',
    'Adaga',
    'corpo a corpo',
  ),
  weaponModule(
    'Arco',
    166,
    '(DES + AST) + 1',
    '(RA + 12) físico',
    'Arco',
    'à distância',
    EXCLUSIVE,
  ),
  weaponModule(
    'Canhão',
    166,
    '(DES + AST)',
    '(RA + 14) físico',
    'Arma de fogo',
    'à distância',
    'Exclusivo.',
  ),
  weaponModule(
    'Garra',
    166,
    '(DES + AST)',
    '(RA + 8) físico',
    'Luta',
    'corpo a corpo',
    'Pode interagir na cena como se fosse uma mão livre.',
  ),
  weaponModule(
    'Claymore',
    166,
    '(DES + AST) + 1',
    '(RA + 14) físico',
    'Luta',
    'corpo a corpo',
    'Exclusivo.',
  ),
  weaponModule(
    'Esotérico',
    166,
    '(DES + VON)',
    '(RA + 12) físico',
    'Arcana',
    'corpo a corpo',
    'Exclusivo.',
  ),
  weaponModule(
    'Malho',
    166,
    '(DES + AST)',
    '(RA + 10) físico',
    'Luta',
    'corpo a corpo',
  ),
  weaponModule(
    'Lança-chamas',
    166,
    '(DES + AST)',
    '(RA + 8) fogo',
    'Arma de fogo',
    PRINTED_RANGE,
    '',
    'O livro imprime "corpo a corpo" para este módulo, embora a categoria seja de arma de fogo.',
  ),
  weaponModule(
    'Metralhadora',
    167,
    '(DES + AST)',
    '(RA + 10) físico',
    'Arma de fogo',
    PRINTED_RANGE,
    'Exclusivo. Na ação Ataque, pode fazer dois ataques separados (mesmo alvo ou alvos diferentes), seguindo as regras de duas armas: perdem a propriedade multi e a RA de cada teste conta como 0 no dano.',
    'O livro imprime "corpo a corpo" para este módulo, embora a categoria seja de arma de fogo.',
  ),
  weaponModule(
    'Rifle',
    167,
    '(DES + AST)',
    '(RA + 10) físico',
    'Arma de fogo',
    'à distância',
  ),
  weaponModule(
    'Foice',
    167,
    '(DES + AST)',
    '(RA + 16) físico',
    'Pesada',
    'corpo a corpo',
    'Exclusivo.',
  ),
  weaponModule(
    'Escudo',
    167,
    '—',
    '—',
    'escudo',
    '—',
    'Só Exoesqueleto e Mecha. Ao dirigir, +2 em Def. e Def.M. Conta como escudo equipado, não como arma. Só vai na mão dominante com Duplo Escudeiro; nesse caso os Escudos Gêmeos causam 2 de dano adicional (acumula com dois módulos Escudo ativos).',
  ),
  weaponModule(
    'Lança',
    167,
    '(DES + AST)',
    '(RA + 10) físico',
    'Lança',
    'corpo a corpo',
  ),
  weaponModule(
    'Espada',
    167,
    '(DES + AST) + 1',
    '(RA + 8) físico',
    'Espada',
    'corpo a corpo',
  ),
  weaponModule(
    'Tridente',
    167,
    '(DES + AST) + 1',
    '(RA + 14) físico',
    'Lança',
    'corpo a corpo',
    'Exclusivo.',
  ),
];

export const weaponModuleTable = featureTable(
  ['Módulo', 'Precisão', 'Dano', 'Categoria', 'Alcance', 'Observação'],
  weaponModules,
  (m) => m.entry,
  (m) => [m.accuracy, m.damage, m.category, m.range, m.note],
);

// ---- Módulos de suporte -----------------------------------------------------

const support = (
  name: string,
  page: 168 | 169,
  summary: string,
  body: string,
): Of<'feature'> =>
  feature('support-module', CLASS, {
    name,
    slug: `modulo-${slugify(name)}`,
    page,
    summary,
    body: `${body}\n\nSó um módulo de suporte de cada nome pode estar ativo. ${SEE_RULES}`,
  });

const supportModules: Of<'feature'>[] = [
  support(
    'Aéreo',
    168,
    'Conta como dois módulos. O veículo voa e a distância vira × 3; seus ataques corpo a corpo atingem voadores e ninguém a bordo sofre corpo a corpo de quem não voa.',
    `Este módulo **conta como dois módulos** no limite de módulos ativos. O veículo passa a voar e a distância de viagem vira **× 3**.

Enquanto você pilota, seus ataques corpo a corpo alcançam criaturas voadoras e ninguém a bordo pode ser atingido por ataque corpo a corpo, a menos que o atacante voe ou consiga alcançar voadores.

Nada disso vale com o veículo desligado ou em terra, com você em crise ou dando cobertura com a ação Guarda. Se alguém a bordo sofrer dano de ar, raio ou gelo durante um conflito, os benefícios cessam até o início do seu próximo turno.`,
  ),
  support(
    'Antielemento',
    168,
    'A cada ativação, escolha ar, fogo, gelo, raio ou terra: quem está a bordo fica Resistente a esse dano enquanto o módulo durar.',
    `Toda vez que ativar este módulo, escolha um tipo de dano: ar, fogo, gelo, raio ou terra. As criaturas a bordo ficam **Resistentes** a esse dano enquanto o módulo estiver ativo.`,
  ),
  support(
    'Assento',
    168,
    'Só Mecha e Montaria. Cabe um passageiro humano a mais.',
    `Só pode ser usado em estruturas de Mecha e Montaria. O veículo leva um passageiro extra, de tamanho humano.`,
  ),
  support(
    'Cobertura Expandida',
    168,
    'Só Mecha e Montaria. Com Cobertura Pesada, Rúnica ou Padrão ativa, os passageiros usam a Defesa e a Def.M do módulo, se forem melhores que as suas.',
    `Só pode ser usado em estruturas de Mecha e Montaria. Enquanto você pilota com um módulo de Cobertura Pesada, Rúnica ou Padrão ativo, todos os passageiros a bordo podem adotar a Defesa e a Def.M desse módulo de armadura. Eles continuam livres para usar os próprios valores quando forem melhores.`,
  ),
  support(
    'Contragolpe',
    168,
    'Quando alguém a bordo é atingido por ataque à distância, gaste 1 PI: o atacante sofre 10 de dano físico (+5 a partir do nível 20, +10 a partir do 40).',
    `Se você estiver pilotando e uma criatura a bordo for atingida por um ataque à distância, pode gastar **1 Ponto de Inventário**. Depois que o ataque for resolvido, o atacante sofre **10 de dano físico**. O dano sobe **+5** a partir do 20º nível e **+10** a partir do 40º.`,
  ),
  support(
    'Escavação',
    168,
    'Luzes potentes e capacidade de escavar o solo.',
    `O veículo ganha luzes potentes e meios de escavar o solo.`,
  ),
  support(
    'Interface Rápida',
    169,
    'Ao entrar no veículo no seu turno em conflito, você faz uma ação adicional.',
    `Ao embarcar no veículo durante o seu turno num conflito, você pode fazer uma ação adicional.`,
  ),
  support(
    'Magistático',
    169,
    'Pilotando com arma arcana equipada, depois de pagar o PM de arcano, feitiço ou verso você recupera 5 PM (10 se o custo era 30 PM ou mais).',
    `Depois de pagar o custo em PM de um arcano, um feitiço ou um verso, se estiver pilotando e tiver uma arma arcana equipada, você recupera **5 PM**, ou **10 PM** se o custo pago foi de **30 PM ou mais**.

Os versos são os do Virtuoso (veja [[magicanto]]).`,
  ),
  support(
    'Mira Avançada',
    169,
    'Pilotando, +2 nos testes de Precisão e nos testes de Magia de feitiços ofensivos.',
    `Enquanto pilota, você recebe **+2** nos testes de Precisão e nos testes de Magia dos feitiços ofensivos que lançar.`,
  ),
  support(
    'Navegante',
    169,
    'O veículo viaja na água e debaixo dela.',
    `O veículo pode viajar sobre a água e debaixo dela.`,
  ),
  support(
    'Ofensiva Secundária',
    169,
    'Só Exoesqueleto e Mecha. A cada ativação, escolha um módulo de arma inativo: uma ação permite um ataque livre com ele.',
    `Só pode ser usado em estruturas de Exoesqueleto e Mecha. A cada ativação, escolha um dos seus módulos de arma inativos. Enquanto o módulo escolhido estiver inativo e este estiver ativo, você pode usar uma ação para fazer um ataque livre com o módulo escolhido.`,
  ),
  support(
    'Poder',
    169,
    'Só Exoesqueleto e Mecha. Pilotando, +2 nos testes opostos de força bruta ou resistência física.',
    `Só pode ser usado em estruturas de Exoesqueleto e Mecha. Enquanto pilota, você recebe **+2** em todos os testes opostos baseados em força bruta ou resistência física.`,
  ),
  support(
    'Sensor',
    169,
    'Pilotando, +2 nos testes abertos para examinar criaturas, itens e locais próximos.',
    `Enquanto pilota, você recebe **+2** nos testes abertos feitos para examinar criaturas, itens e locais por perto.`,
  ),
  support(
    'Turbo',
    169,
    'Pilotando, +2 nos testes opostos de velocidade e manobras rápidas.',
    `Enquanto pilota, você recebe **+2** em todos os testes opostos baseados em velocidade e manobras rápidas.`,
  ),
];

export const supportModuleTable = featureTable(
  ['Módulo', 'Efeito'],
  supportModules,
  (m) => m,
  (m) => [m.summary],
);

export const pilotoFeatures: Of<'feature'>[] = [
  ...structures.map((s) => s.entry),
  ...armorModules.map((m) => m.entry),
  ...weaponModules.map((m) => m.entry),
  ...supportModules,
];

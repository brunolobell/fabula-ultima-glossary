import { feature, featureTable, Of } from '../helpers';

/**
 * The 15 Atividades de acampamento of the optional rule of the Atlas Natural
 * Fantasy (p. 131-133), in the book's order. `rest-and-travel.ts` appends them
 * inside its `inBook('natural-fantasy', …)`, so that wrapper sets their source.
 * They belong to no Class; the limit per character (2, or 3 with the
 * Peculiaridade Irmãozão) is code in the web app, not a grant.
 */

const RULE_LINE =
  'Regra opcional de descanso: veja [[atividades-de-acampamento]].';

interface Activity {
  target: string;
  entry: Of<'feature'>;
}

const activity = (
  name: string,
  page: number,
  target: string,
  summary: string,
  text: string,
): Activity => ({
  target,
  entry: feature('camp-activity', null, {
    name,
    page,
    summary,
    body: `**Alvo:** ${target}\n\n${text}\n\n${RULE_LINE}`,
  }),
});

const rows: Activity[] = [
  activity(
    'Aulas de Combate',
    131,
    'um aliado',
    'Uma vez até o próximo descanso, o alvo soma +4 a um teste de Precisão ou a um teste de Magia de feitiço ofensivo, depois de rolar.',
    'Uma vez antes do próximo descanso, depois de fazer um teste de Precisão ou um teste de Magia para um feitiço ofensivo, o alvo pode somar **+4** ao resultado.',
  ),
  activity(
    'Aulas de Magia',
    131,
    'um aliado',
    'Você escolhe um feitiço que conhece e, uma vez até o próximo descanso, o alvo pode lançá-lo com a ação Feitiço, pagando o custo em PM.',
    'Escolha **um** feitiço que você conhece. Uma vez antes do próximo descanso, o alvo pode fazer a ação Feitiço para lançar esse feitiço (ele ainda paga o custo em PM e faz os testes de Magia necessários).',
  ),
  activity(
    'Cartografia',
    131,
    'você',
    'Uma vez até o próximo descanso, depois de um teste de Viagem do grupo, você pode rolar o dado de novo, mas fica com o novo resultado.',
    'Uma vez antes do próximo descanso, depois de o grupo fazer um teste de Viagem (veja [[jornadas-e-viagens]]), você pode rolar o dado de novo, mas **deve manter o novo resultado**.',
  ),
  activity(
    'Colheita',
    132,
    'um personagem da classe Gourmet',
    'Role 1d6 em busca de ingredientes: 1 traz um conflito fácil para o grupo, 2 dá 2 ingredientes aleatórios, 3 a 5 dão 3 aleatórios e 6 dá 3 à escolha do alvo.',
    `Você busca ingredientes na área: descreva como e role **1d6**.

- **1.** O grupo todo se envolve, no fim deste descanso, num conflito fácil contra uma ameaça de nível igual ao do grupo.
- **2.** O alvo recebe **2** ingredientes de sabores aleatórios.
- **3 a 5.** O alvo recebe **3** ingredientes de sabores aleatórios.
- **6.** O alvo recebe **3** ingredientes de sabores à escolha dele.`,
  ),
  activity(
    'Corujão',
    132,
    'você',
    'Você gera 3 pontos de progresso para um projeto à sua escolha.',
    'Você gera **3 pontos de progresso** para um único projeto à sua escolha (veja [[projetos]]).',
  ),
  activity(
    'Devaneio',
    132,
    'você',
    'Uma vez até o próximo descanso, ao perder PV você pode reduzir essa perda pela metade.',
    'Uma vez antes do próximo descanso, quando você perder PV por qualquer motivo, pode reduzir essa perda de PV à **metade**.',
  ),
  activity(
    'Exercícios',
    132,
    'você',
    'Uma vez até o próximo descanso, você pode evitar todas as condições que viriam da mesma fonte.',
    'Uma vez antes do próximo descanso, se estiver prestes a sofrer uma ou mais [[condicoes]] vindas da mesma fonte, você pode escolher **não sofrer nenhuma** delas.',
  ),
  activity(
    'Exploração',
    132,
    'você ou um aliado',
    'Role 1d6 em busca de itens: 1 reduz à metade os PV e PM que você recupera, 2 dá 2 PI ao alvo, 3 a 5 dão 3 PI e 6 dá 3 PI e 50 zênites por nível seu.',
    `Você procura itens úteis: descreva como e role **1d6**.

- **1.** Você recupera só **metade** dos PV e PM normais neste descanso.
- **2.** O alvo recupera **2 PI**.
- **3 a 5.** O alvo recupera **3 PI**.
- **6.** O alvo recupera **3 PI** e você encontra zênites iguais a (**50 × seu nível**).

Veja [[pontos-de-inventario]].`,
  ),
  activity(
    'Forja de Acampamento',
    132,
    'você',
    'Escolha uma: consertar um item do grupo, criar de graça uma arma, armadura ou escudo básico, ou destruir um equipamento do grupo e obter material de igual valor.',
    'Escolha **um**: consertar um item danificado do grupo; ou criar uma única arma, armadura ou escudo **básico** à sua escolha, sem pagar o custo em zênites (veja [[equipamento]]); ou destruir um equipamento do grupo e obter um **material** de valor igual ao custo do item destruído (os materiais são detalhados na p. 74 do Atlas Natural Fantasy).',
  ),
  activity(
    'Massagem',
    133,
    'um aliado',
    'Uma vez até o próximo descanso, o custo em PM que o alvo for gastar cai pela metade, exceto o de um ritual.',
    'Uma vez antes do próximo descanso, se o alvo precisar gastar PM, o custo cai pela **metade**. Isto não vale para o custo de um ritual (veja [[rituais]]).',
  ),
  activity(
    'Mensagem Motivacional',
    133,
    'um aliado',
    'Uma vez até o próximo descanso, o alvo pode dobrar os PM que estiver prestes a recuperar.',
    'Uma vez antes do próximo descanso, se o alvo estiver prestes a recuperar PM, ele pode **dobrar** o número de PM recuperados.',
  ),
  activity(
    'Planejamento',
    133,
    'um aliado',
    'Uma vez até o próximo descanso, o alvo soma +4 a um teste em grupo que liderou ou a um teste para examinar algo ou alguém.',
    'Uma vez antes do próximo descanso, depois de o alvo ser o líder de um teste em grupo (veja [[testes-em-grupo]]) ou de fazer um teste para examinar algo ou alguém, ele recebe **+4** no resultado do teste.',
  ),
  activity(
    'Porção Dupla',
    133,
    'um aliado',
    'Uma vez até o próximo descanso, o alvo pode dobrar os PV que estiver prestes a recuperar.',
    'Uma vez antes do próximo descanso, se o alvo estiver prestes a recuperar PV, ele pode **dobrar** a quantidade de PV recuperados.',
  ),
  activity(
    'Sono Profundo',
    133,
    'você',
    'Uma vez até o próximo descanso, você faz uma ação adicional num conflito, que deve ser Equipamento, Impedimento ou Inventário.',
    'Uma vez antes do próximo descanso, você pode fazer uma **ação adicional** no seu turno durante um conflito. Ela deve ser [[equipamento-acao]], [[impedimento]] ou [[inventario]].',
  ),
  activity(
    'Treinamento Marcial',
    133,
    'você',
    'Uma vez até o próximo descanso, um ataque seu ganha multi (2) ou aumenta em 1 a propriedade multi que já tem.',
    'Uma vez antes do próximo descanso, quando faz um ataque, você pode dar a ele a propriedade **multi (2)** ou aumentar a propriedade multi dele em **1**.\n\n> **Nota:** o livro diz "antes do próximo descanso *longo*", mas o jogo só tem um tipo de descanso. Tratamos como "próximo descanso", como nas outras atividades.',
  ),
];

export const campActivities: Of<'feature'>[] = rows.map((row) => row.entry);

export const campActivityTable: string = featureTable(
  ['Atividade', 'Alvo', 'Efeito'],
  rows,
  (row) => row.entry,
  (row) => [row.target, row.entry.summary],
);

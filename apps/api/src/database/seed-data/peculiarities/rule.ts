import { slugify } from '../../../entries/slug';
import { rule } from '../helpers';
import { SeedEntry } from '../types';
import { peculiaridadesHighFantasy } from './high-fantasy';
import { peculiaridadesNaturalFantasy } from './natural-fantasy';
import { peculiaridadesTechnoFantasy } from './techno-fantasy';

/** Links to the Peculiarities of one book's seed file. */
const links = (entries: SeedEntry[]) =>
  entries.map((e) => `[[${e.slug ?? slugify(e.name)}]]`).join(', ');

/**
 * The optional rule itself. High Fantasy p. 113; reprinted in Natural Fantasy and
 * Techno Fantasy (both p. 119), with other example names.
 */
export const peculiaritiesRule: SeedEntry = rule(
  'Peculiaridades',
  113,
  'Regra opcional avançada dos Atlas: cada PJ pode ter uma peculiaridade, uma marca mecânica e temática do que o torna único; ninguém no grupo repete a mesma.',
  `As peculiaridades são uma **regra opcional avançada** dos três Atlas. Cada uma dá a um PJ uma característica marcante, com efeito em regras e na história. Foram escritas com o High Fantasy em mente (o Techno Fantasy traz a sua versão, adaptada ao gênero), mas valem em qualquer campanha. A [lista completa](/peculiaridades) reúne as de cada livro.

## Como funciona

- Um PJ só pode ter **uma** peculiaridade.
- Se a mesa usar a regra, recomenda-se **fortemente** que cada PJ escolha uma ao começar.
- **Nenhuma peculiaridade pode ser compartilhada** por dois PJs do mesmo grupo.
- Em média, um grupo com peculiaridades enfrenta situações **mais desafiadoras que o normal** para o nível.
- Se fizer sentido para a história, um PJ pode **perder** a peculiaridade e receber outra; combine com o grupo.
- Para criar peculiaridades próprias, use as do livro como referência, mas só se **todo o grupo** concordar.

## Peculiaridades em jogo

- **Elas moldam o jogo.** Até as mais discretas são declarações fortes sobre o personagem e seu papel na história: quem escolhe uma herança recebe um item com consequências, e uma profecia precisa virar parte central da campanha. Elas elevam ainda mais heróis que já são heroicos, o que pode passar do ponto: pense bem antes de usá-las.
- **Liberdade de escolha.** Você não precisa de uma peculiaridade para validar o conceito do personagem; uma Identidade pode ser relevante sem ela.
- **Como usar.** Para trazer situações interessantes, dar características únicas e problemas a enfrentar, e apoiar mecanicamente os Traços do personagem ([[tracos]]).
- **Como não usar.** Nunca para deixar um PJ mais forte que o resto do grupo, roubar a cena ou tratar de assuntos sensíveis que incomodem alguém.

## Tópicos sensíveis

Peculiaridades costumam trazer temas pesados à mesa: perda, trauma, opressão, pressão familiar, ser visto como "anomalia" ou ameaça. Ao escolher e personalizar uma, respeite os limites dos outros jogadores, use linhas e véus ([[antes-de-comecar-sessao-zero]]) e esteja pronto para pausar o jogo se uma cena incomodar alguém.

> **Exemplo:** [[grilhoes-do-coracao]] pode levar a abuso psicológico e repressão; [[de-um-mundo-distante]], a xenofobia; [[glorioso-destino]], a expectativas sociais; [[amaldicoado]] e [[portador-da-ruina]], a tragédia. Até as mais simples, como [[cerne-elemental]] ou [[voo]], podem fazer o personagem ser tratado como "não exatamente humano".

## Onde estão

Cada peculiaridade aparece abaixo no primeiro Atlas que a traz; algumas são reimpressas nos seguintes, como indica a página de cada uma. Para ver o resumo de cada uma, abra a [lista de peculiaridades](/peculiaridades).

- **Atlas High Fantasy** (p. 113-123): ${links(peculiaridadesHighFantasy)}.
- **Atlas Natural Fantasy** (p. 119-128): ${links(peculiaridadesNaturalFantasy)}.
- **Atlas Techno Fantasy** (p. 119-128): ${links(peculiaridadesTechnoFantasy)}.`,
  ['peculiaridade', 'regra opcional', 'atlas'],
);

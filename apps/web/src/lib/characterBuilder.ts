/** The page of the Criador de Personagem: the list of saved characters. */
export const BUILDER_PATH = '/criador-de-personagem';

/** The editor of one saved character. */
export function characterPath(id: string): string {
  return `${BUILDER_PATH}/${encodeURIComponent(id)}`;
}

/** The steps of the guide "Criar um personagem" that the builder does for you. */
export const BUILDER_STEPS: readonly string[] = [
  'Classes',
  'Atributos',
  'Valores iniciais',
];

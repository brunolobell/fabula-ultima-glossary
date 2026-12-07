/** The page of the Criador de Personagem: the list of saved characters. */
export const BUILDER_PATH = '/criador-de-personagem';

/** The editor of one saved character. */
export function characterPath(id: string): string {
  return `${BUILDER_PATH}/${encodeURIComponent(id)}`;
}

/**
 * What the undo notice says after a "Remover": "Removido: <nome>". One shape
 * for every kind, so it needs no gender agreement. A long name is cut so the
 * line (and the button's accessible name) stays one thought.
 */
const MAX_NAME = 60;

function short(name: string): string {
  const text = name.trim().replace(/\s+/g, ' ');
  return text.length > MAX_NAME ? `${text.slice(0, MAX_NAME - 1).trimEnd()}…` : text;
}

/** "Removido: Elementalista". */
export function removedLabel(name: string): string {
  return `Removido: ${short(name)}`;
}

/** "Excluído: Lyra": a whole character taken out of the list. */
export function deletedLabel(name: string): string {
  return `Excluído: ${short(name)}`;
}

/** "Removido: ajuste de PV": an adjustment has no name, only its stat. */
export function removedAdjustmentLabel(statLabel: string): string {
  return `Removido: ajuste de ${statLabel}`;
}

/** "Removido: laço Mira", or "Removido: laço 2" when the bond has no name. */
export function removedBondLabel(name: string, position: number): string {
  const who = short(name);
  return `Removido: laço ${who || position}`;
}

import { equipmentRowSpecs, type RowSpec } from './listFilters';

// The filters of the character builder's shop ("Adicionar item"): the rows of
// the Equipamento list without "Tipo de arma". The list hides its "Tipo de
// item" button on wide screens because the side menu offers it; the shop has
// no side menu, so `menuRow` is switched off.
export const shopSpecs: RowSpec[] = equipmentRowSpecs
  .filter((spec) => spec.param !== 'categoria')
  .map((spec) => ({ ...spec, menuRow: undefined }));

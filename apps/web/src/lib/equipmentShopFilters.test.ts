import { describe, expect, it } from 'vitest';
import { shopSpecs } from './equipmentShopFilters';

describe('shopSpecs', () => {
  it('has the four rows of the shop, without the weapon category', () => {
    expect(shopSpecs.map((s) => s.param)).toEqual([
      'item',
      'raridade',
      'marcial',
      'livro',
    ]);
  });

  it('is not tied to a side menu or to another row', () => {
    expect(shopSpecs.some((s) => s.menuRow)).toBe(false);
    expect(shopSpecs.some((s) => s.appliesTo)).toBe(false);
  });
});

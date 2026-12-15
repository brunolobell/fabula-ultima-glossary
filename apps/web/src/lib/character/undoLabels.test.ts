import { describe, expect, it } from 'vitest';
import {
  removedAdjustmentLabel,
  removedBondLabel,
  removedLabel,
} from './undoLabels';

describe('undo labels', () => {
  it('says Removido: and the name', () => {
    expect(removedLabel('Elementalista')).toBe('Removido: Elementalista');
  });

  it('collapses spaces and cuts a very long name with an ellipsis', () => {
    expect(removedLabel('  Magia   Elemental ')).toBe(
      'Removido: Magia Elemental',
    );
    const label = removedLabel('x'.repeat(200));
    expect(label.length).toBeLessThan(80);
    expect(label.endsWith('…')).toBe(true);
  });

  it('names an adjustment by its stat', () => {
    expect(removedAdjustmentLabel('PV')).toBe('Removido: ajuste de PV');
  });

  it('names a bond by its name, or by its position when it has none', () => {
    expect(removedBondLabel('Mira', 1)).toBe('Removido: laço Mira');
    expect(removedBondLabel('   ', 2)).toBe('Removido: laço 2');
  });

  it('uses no em dash', () => {
    expect(removedLabel('a')).not.toContain('—');
  });
});

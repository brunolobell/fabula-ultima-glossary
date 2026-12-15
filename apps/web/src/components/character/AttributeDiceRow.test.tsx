import { fireEvent, render, screen, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { newCharacter, type Character } from '../../lib/character/model';
import { AttributeDiceRow } from './AttributeDiceRow';

const base = (): Character => newCharacter('a', '2026-01-01T00:00:00.000Z');
const row = (character: Character, update = vi.fn()) => {
  render(<AttributeDiceRow character={character} update={update} />);
  return { update, list: within(screen.getByLabelText('Atributos')) };
};

describe('AttributeDiceRow: the base dice in the sheet header', () => {
  it('has a dropdown per Attribute holding its base die', () => {
    const { list } = row(base());
    for (const name of ['DES', 'AST', 'VIG', 'VON'])
      expect(list.getByLabelText(`${name}: dado básico`)).toHaveValue(
        String(base().attributes[name.toLowerCase() as 'des']),
      );
  });

  it('writes the chosen die through update', () => {
    const { update, list } = row(base());
    fireEvent.change(list.getByLabelText('DES: dado básico'), {
      target: { value: '12' },
    });
    const next = (update.mock.calls[0][0] as (c: Character) => Character)(
      base(),
    );
    expect(next.attributes.des).toBe(12);
  });

  it('shows the current die beside the label, and says so to a screen reader', () => {
    const { list } = row({ ...base(), conditions: ['lento'] });
    const label = list.getByText('DES').closest('.dice-label')!;
    expect(label.querySelector('[aria-hidden="true"]')?.textContent).toMatch(
      /^→ d\d+$/,
    );
    expect(label.querySelector('.sr-only')?.textContent).toMatch(
      /^dado atual d\d+$/,
    );
  });

  it('shows nothing extra for a die that no Condition changes', () => {
    const { list } = row({ ...base(), conditions: ['lento'] });
    expect(list.getByText('VIG').closest('.dice-label')!.children).toHaveLength(1);
  });
});

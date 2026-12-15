import { fireEvent, render, screen } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { EntrySummary } from '../../api/types';
import { ClassPicker } from './ClassPicker';

const cls = (slug: string, name: string) =>
  ({ slug, name, type: 'class', source: 'livro-basico' }) as EntrySummary;

const GROUPS = [
  {
    source: 'livro-basico' as const,
    classes: [
      cls('dancarino', 'Dançarino'),
      cls('elementalista', 'Elementalista'),
      cls('guardiao', 'Guardião'),
    ],
  },
  {
    source: 'high-fantasy' as const,
    classes: [cls('arcanista', 'Arcanista'), cls('guerreiro', 'Guerreiro')],
  },
];

function Harness({ taken = [] as string[] }) {
  const [value, setValue] = useState('');
  return (
    <>
      <ClassPicker
        groups={GROUPS}
        taken={new Set(taken)}
        value={value}
        onChange={setValue}
      />
      <span data-testid="value">{value}</span>
      <button type="button" onClick={() => setValue('')}>
        reset
      </button>
    </>
  );
}

const box = () => screen.getByRole('combobox', { name: 'Classe' });
const type = (text: string) =>
  fireEvent.change(box(), { target: { value: text } });
const options = () =>
  screen.queryAllByRole('option').map((o) => o.textContent);

describe('ClassPicker', () => {
  it('lists every Class by book when focused', () => {
    render(<Harness />);
    fireEvent.focus(box());
    expect(options()).toEqual([
      'Dançarino',
      'Elementalista',
      'Guardião',
      'Arcanista',
      'Guerreiro',
    ]);
  });

  it('filters by name ignoring case and accents', () => {
    render(<Harness />);
    type('GUA');
    expect(options()).toEqual(['Guardião']);
    type('danc');
    expect(options()).toEqual(['Dançarino']);
    type('xyz');
    expect(options()).toEqual([]);
    expect(screen.getByRole('status')).toHaveTextContent(
      'Nenhuma classe encontrada para “xyz”.',
    );
  });

  it('picks with a click and shows the name', () => {
    render(<Harness />);
    type('gu');
    fireEvent.click(screen.getByRole('option', { name: 'Guerreiro' }));
    expect(screen.getByTestId('value').textContent).toBe(
      'guerreiro',
    );
    expect(box()).toHaveValue('Guerreiro');
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('picks with the arrow keys and Enter, and Escape closes', () => {
    render(<Harness />);
    fireEvent.focus(box());
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    fireEvent.keyDown(box(), { key: 'ArrowDown' });
    expect(box()).toHaveAttribute(
      'aria-activedescendant',
      screen.getByRole('option', { name: 'Elementalista' }).id,
    );
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(screen.getByTestId('value').textContent).toBe(
      'elementalista',
    );
    fireEvent.change(box(), { target: { value: 'a' } });
    fireEvent.keyDown(box(), { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
  });

  it('takes the only match with Enter', () => {
    render(<Harness />);
    type('arcan');
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(box()).toHaveValue('Arcanista');
  });

  it('does not pick a Class the character already has', () => {
    render(<Harness taken={['guardiao']} />);
    type('guard');
    const option = screen.getByRole('option', { name: /Guardião/ });
    expect(option).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(option);
    expect(screen.getByTestId('value').textContent).toBe('');
    fireEvent.keyDown(box(), { key: 'Enter' });
    expect(screen.getByTestId('value').textContent).toBe('');
  });

  it('forgets the pick when the text is edited, and clears on a reset', () => {
    render(<Harness />);
    type('dança');
    fireEvent.click(screen.getByRole('option', { name: 'Dançarino' }));
    type('Dançar');
    expect(screen.getByTestId('value').textContent).toBe('');
    fireEvent.click(screen.getByRole('option', { name: 'Dançarino' }));
    fireEvent.click(screen.getByRole('button', { name: 'reset' }));
    expect(box()).toHaveValue('');
  });
});

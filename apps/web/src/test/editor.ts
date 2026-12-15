import { fireEvent, screen, waitFor } from '@testing-library/react';
import { expect } from 'vitest';

/**
 * Waits for the Character Builder editor: the sheet header is there at once,
 * the numbers and the tab come with the entry index (`aria-busy` goes away).
 */
export async function findEditor() {
  const header = await screen.findByRole('region', { name: 'Personagem' });
  await waitFor(() => expect(header).not.toHaveAttribute('aria-busy', 'true'));
  return header;
}

/**
 * Waits for the pinned strip of Jogar. It is never in the first commit of the
 * editor: `useScrolledPast` sets it from an effect, once the observer reports,
 * so a test that has just found the editor must wait for it. Reading it at
 * once only works when React happens to flush that effect before the test
 * resumes, which a busy machine breaks.
 */
export const findPinnedToolbar = () =>
  screen.findByRole('toolbar', { name: 'Pontos atuais' });

/** Picks a Class in the add form of "Classes e Poderes": types its name, clicks the option. */
export function chooseClass(name: string) {
  fireEvent.change(screen.getByLabelText('Classe'), { target: { value: name } });
  fireEvent.click(
    screen.getByRole('option', { name: (label) => label.startsWith(name) }),
  );
}

/** Picks a Spell in a group's add form (Feitiços tab): types its name, clicks the option. */
export function chooseSpell(group: string, name: string) {
  fireEvent.change(
    screen.getByRole('combobox', { name: `Adicionar feitiço a ${group}` }),
    { target: { value: name } },
  );
  fireEvent.click(
    screen.getByRole('option', { name: (label) => label.startsWith(name) }),
  );
}

/** Opens the "Ajustes" menu of the sheet header and picks an item: its modal opens. */
export function openAdjust(item: 'Efeitos dos Poderes' | 'Valores iniciais') {
  fireEvent.click(screen.getByRole('button', { name: 'Ajustes' }));
  fireEvent.click(screen.getByRole('menuitem', { name: item }));
  return screen.getByRole('dialog', { name: item });
}

/** The <details> that explains the short names of the sheet (Visão geral and Mesa). */
export const playLegend = () =>
  screen
    .getByText('O que significam as siglas e os estados')
    .closest('details')!;

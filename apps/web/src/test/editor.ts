import { screen, waitFor } from '@testing-library/react';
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

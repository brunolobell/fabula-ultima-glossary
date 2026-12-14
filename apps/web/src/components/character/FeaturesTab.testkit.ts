import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { createElement, StrictMode } from 'react';
import { MemoryRouter } from 'react-router-dom';
import { expect } from 'vitest';
import { App } from '../../App';
import { newCharacter, type Character } from '../../lib/character/model';
import { loadCharacter, saveCharacter } from '../../lib/character/storage';
import type { CharacterFeature } from '../../lib/features';
import { mockApi } from '../../test/fixtures';
import { findEditor } from '../../test/editor';

export function seed(patch: Partial<Character>) {
  saveCharacter({
    ...newCharacter('a', '2026-01-01T00:00:00.000Z'),
    name: 'Lyra',
    ...patch,
  });
}

export async function renderEditor(
  query = '?aba=caracteristicas',
  strict = false,
) {
  mockApi({ builder: true });
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const app = createElement(
    QueryClientProvider,
    { client },
    createElement(
      MemoryRouter,
      { initialEntries: [`/criador-de-personagem/a${query}`] },
      createElement(App),
    ),
  );
  render(strict ? createElement(StrictMode, null, app) : app);
  await findEditor();
}

export async function openEditor(
  patch: Partial<Character> = {},
  query?: string,
) {
  seed(patch);
  await renderEditor(query);
}

export const DANCER = {
  slug: 'dancarino',
  name: 'Dançarino',
  benefit: 'hp' as const,
  skills: [],
};

/** The Dançarino with the Poder Dança at this level. */
export const dancer = (level: number) => ({
  ...DANCER,
  skills: [{ slug: 'danca', name: 'Dança', level }],
});

export const BARD = {
  slug: 'virtuoso',
  name: 'Virtuoso',
  benefit: null,
  skills: [{ slug: 'magicanto', name: 'Magicanto', level: 1 }],
};

/** The Invocador with the Poder Invocação at this level. */
export const summoner = (level: number) => ({
  slug: 'invocador',
  name: 'Invocador',
  benefit: 'hp' as const,
  skills: [{ slug: 'invocacao', name: 'Invocação', level }],
});

export const DANCE: CharacterFeature = {
  id: 'f1',
  kind: 'dance',
  name: 'Dança do Leão',
  description: 'Golpeia com força.',
  slug: null,
};

export const FLIGHT: CharacterFeature = {
  id: 'f2',
  kind: 'peculiarity',
  name: 'Voo',
  description: '',
  slug: 'voo',
};

export const saved = () => loadCharacter('a')!.features;

export const panel = () => within(screen.getByRole('tabpanel'));

export const addButton = () =>
  panel().getByRole('button', { name: 'Adicionar característica' });

export const dialog = () => screen.getByRole('dialog');

export const inDialog = () => within(dialog());

export const noDialog = () => expect(screen.queryByRole('dialog')).toBeNull();

/** A keyboard user's activation: the button has focus when it is used. */
export const press = (button: HTMLElement) => {
  button.focus();
  fireEvent.click(button);
};

export const click = (name: string) =>
  press(inDialog().getByRole('button', { name }));

export const open = () => press(addButton());

export const type = (label: string, value: string) =>
  fireEvent.change(inDialog().getByLabelText(label), { target: { value } });

export const escape = () =>
  fireEvent.keyDown(document.activeElement!, { key: 'Escape' });

export const kind = (name: string) =>
  inDialog().getByRole('button', { name: new RegExp(`^${name}( \\(|$)`) });

export const choose = (name: string) => press(kind(name));

export const pick = (label: string, value: string) =>
  fireEvent.change(inDialog().getByLabelText(label), { target: { value } });

export const submit = () =>
  inDialog().getByRole('button', { name: 'Adicionar' });

export const headings = () =>
  panel()
    .getAllByRole('heading', { level: 3 })
    .map((h) => h.textContent);

export const kindNames = () =>
  Array.from(dialog().querySelectorAll('[data-kind]'), (b) => b.textContent);

export const linkedDance = (
  id: string,
  slug: string,
  name: string,
): CharacterFeature => ({
  id,
  kind: 'dance',
  name,
  description: '',
  slug,
});

export const ANJO = linkedDance('a1', 'danca-do-anjo', 'Dança do Anjo');

export const UNICORNIO = linkedDance(
  'a2',
  'danca-do-unicornio',
  'Dança do Unicórnio',
);

export const options = (label: string) =>
  Array.from(
    (inDialog().getByLabelText(label) as HTMLSelectElement).options,
    (o) => o.textContent,
  );

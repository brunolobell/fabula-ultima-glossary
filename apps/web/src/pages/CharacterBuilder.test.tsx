import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import { listCharacters, saveCharacter } from '../lib/character/storage';
import { newCharacter } from '../lib/character/model';
import { mockApi } from '../test/fixtures';

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

function Where() {
  const { pathname } = useLocation();
  return <output data-testid="where">{pathname}</output>;
}

function renderAt(path: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
        <Where />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const seed = (id: string, name: string, now = '2026-01-01T00:00:00.000Z') => {
  const ch = { ...newCharacter(id, now), name };
  saveCharacter(ch);
  return ch;
};

describe('Criador de Personagem: list of saved characters', () => {
  it('shows the heading and an empty message', async () => {
    mockApi();
    renderAt('/criador-de-personagem');
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Criador de Personagem',
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Nenhum personagem salvo ainda.'),
    ).toBeInTheDocument();
  });

  it('creates a character and opens its editor', async () => {
    mockApi();
    vi.stubGlobal('crypto', { randomUUID: () => 'abc-123' });
    renderAt('/criador-de-personagem');
    fireEvent.click(
      await screen.findByRole('button', { name: 'Novo personagem' }),
    );
    await waitFor(() =>
      expect(screen.getByTestId('where')).toHaveTextContent(
        '/criador-de-personagem/abc-123',
      ),
    );
    expect(listCharacters().map((c) => c.id)).toEqual(['abc-123']);
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Personagem sem nome',
      }),
    ).toBeInTheDocument();
  });

  it('lists saved characters with their level and links to them', async () => {
    mockApi();
    seed('a', 'Lyra');
    renderAt('/criador-de-personagem');
    const main = within(screen.getByRole('main'));
    expect(await main.findByText('Lyra')).toBeInTheDocument();
    expect(main.getByText(/Nível 5/)).toBeInTheDocument();
    expect(main.getByRole('link', { name: /Abrir/ })).toHaveAttribute(
      'href',
      '/criador-de-personagem/a',
    );
  });

  it('shows "Personagem sem nome" for an unnamed character', async () => {
    mockApi();
    seed('a', '');
    renderAt('/criador-de-personagem');
    expect(
      await within(screen.getByRole('main')).findByText('Personagem sem nome'),
    ).toBeInTheDocument();
  });

  it('shows each Class with its level', async () => {
    mockApi();
    const ch = seed('a', 'Lyra');
    saveCharacter({
      ...ch,
      level: 5,
      classes: [
        {
          slug: 'a',
          name: 'Arcanista',
          benefit: null,
          skills: [{ slug: 'x', name: 'X', level: 3 }],
        },
        {
          slug: 'b',
          name: 'Atirador',
          benefit: null,
          skills: [{ slug: 'y', name: 'Y', level: 2 }],
        },
      ],
    });
    renderAt('/criador-de-personagem');
    expect(
      await screen.findByText('Nível 5 · Arcanista 3 / Atirador 2'),
    ).toBeInTheDocument();
  });

  it('deletes a character after confirming', async () => {
    mockApi();
    seed('a', 'Lyra');
    const confirm = vi.fn(() => true);
    vi.stubGlobal('confirm', confirm);
    renderAt('/criador-de-personagem');
    fireEvent.click(await screen.findByRole('button', { name: /Excluir/ }));
    expect(confirm).toHaveBeenCalled();
    await waitFor(() => expect(listCharacters()).toEqual([]));
    expect(
      await screen.findByText('Nenhum personagem salvo ainda.'),
    ).toBeInTheDocument();
  });

  it('keeps the character when the confirmation is refused', async () => {
    mockApi();
    seed('a', 'Lyra');
    vi.stubGlobal('confirm', () => false);
    renderAt('/criador-de-personagem');
    fireEvent.click(await screen.findByRole('button', { name: /Excluir/ }));
    expect(listCharacters()).toHaveLength(1);
  });

  it('duplicates a character', async () => {
    mockApi();
    seed('a', 'Lyra');
    renderAt('/criador-de-personagem');
    fireEvent.click(await screen.findByRole('button', { name: /Duplicar/ }));
    await waitFor(() => expect(listCharacters()).toHaveLength(2));
    expect(await screen.findByText('Lyra (cópia)')).toBeInTheDocument();
  });

  it('shows an alert for a file that is not a character', async () => {
    mockApi();
    renderAt('/criador-de-personagem');
    const input = (await screen.findByLabelText(
      'Importar arquivo',
    )) as HTMLInputElement;
    const file = new File(['{"nope":1}'], 'x.json', {
      type: 'application/json',
    });
    fireEvent.change(input, { target: { files: [file] } });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'não é um personagem',
    );
    expect(listCharacters()).toEqual([]);
  });

  it('imports a valid file as a new character', async () => {
    mockApi();
    const { exportFile } = await import('../lib/character/storage');
    const text = exportFile({
      ...newCharacter('old', '2026-01-01T00:00:00.000Z'),
      name: 'Zed',
    });
    vi.stubGlobal('crypto', { randomUUID: () => 'new-id' });
    renderAt('/criador-de-personagem');
    const input = (await screen.findByLabelText(
      'Importar arquivo',
    )) as HTMLInputElement;
    fireEvent.change(input, {
      target: {
        files: [new File([text], 'x.json', { type: 'application/json' })],
      },
    });
    await waitFor(() =>
      expect(screen.getByTestId('where')).toHaveTextContent(
        '/criador-de-personagem/new-id',
      ),
    );
    expect(listCharacters().map((c) => c.name)).toEqual(['Zed']);
  });
});

describe('Criador de Personagem: editor page', () => {
  it('shows the name of a saved character', async () => {
    mockApi();
    seed('a', 'Lyra');
    renderAt('/criador-de-personagem/a');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lyra' }),
    ).toBeInTheDocument();
  });

  it('says so when the character does not exist', async () => {
    mockApi();
    renderAt('/criador-de-personagem/nao-existe');
    expect(
      await screen.findByText('Personagem não encontrado'),
    ).toBeInTheDocument();
    expect(
      within(screen.getByRole('main')).getByRole('link', {
        name: /Meus personagens|Voltar/,
      }),
    ).toHaveAttribute('href', '/criador-de-personagem');
  });
});

describe('Criador de Personagem: tool registration', () => {
  it('is in the Ferramentas group of the menu', async () => {
    mockApi();
    renderAt('/');
    const menu = within(screen.getByRole('complementary'));
    fireEvent.click(await menu.findByRole('button', { name: /Ferramentas/ }));
    const link = await menu.findByRole('link', {
      name: /Criador de Personagem/,
    });
    expect(link).toHaveAttribute('href', '/criador-de-personagem');
  });

  it('opens the Ferramentas group on the editor page too', async () => {
    mockApi();
    seed('a', 'Lyra');
    renderAt('/criador-de-personagem/a');
    const menu = within(screen.getByRole('complementary'));
    expect(
      await menu.findByRole('link', { name: /Criador de Personagem/ }),
    ).toBeVisible();
  });

  it('is on Home with its summary', async () => {
    mockApi();
    renderAt('/');
    const main = within(screen.getByRole('main'));
    expect(
      await main.findByText(
        'Monte a ficha de um personagem de qualquer nível e guarde no seu navegador.',
      ),
    ).toBeInTheDocument();
    expect(
      main.getByRole('link', { name: /Criador de Personagem/ }),
    ).toHaveAttribute('href', '/criador-de-personagem');
  });
});

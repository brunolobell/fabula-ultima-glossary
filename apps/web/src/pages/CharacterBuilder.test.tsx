import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../App';
import {
  listCharacters,
  saveCharacter,
  STORAGE_KEY,
} from '../lib/character/storage';
import { newCharacter } from '../lib/character/model';
import { mockApi } from '../test/fixtures';

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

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

  it('refreshes when another tab changes the saved characters', async () => {
    mockApi();
    seed('a', 'Lyra');
    renderAt('/criador-de-personagem');
    const main = within(screen.getByRole('main'));
    expect(await main.findByText('Lyra')).toBeInTheDocument();
    seed('b', 'Bram');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
    });
    expect(main.getByText('Bram')).toBeInTheDocument();
  });

  it('says so when the browser does not save a copy', async () => {
    mockApi();
    seed('a', 'Lyra');
    renderAt('/criador-de-personagem');
    const duplicate = await screen.findByRole('button', {
      name: 'Duplicar Lyra',
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    fireEvent.click(duplicate);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Não foi possível salvar neste navegador',
    );
  });

  it('deletes a character at once, with no native confirmation', async () => {
    mockApi();
    seed('a', 'Lyra');
    const confirm = vi.fn(() => false);
    vi.stubGlobal('confirm', confirm);
    renderAt('/criador-de-personagem');
    fireEvent.click(await screen.findByRole('button', { name: /Excluir/ }));
    expect(confirm).not.toHaveBeenCalled();
    expect(listCharacters()).toEqual([]);
    expect(
      await screen.findByText('Nenhum personagem salvo ainda.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Excluído: Lyra')).toBeInTheDocument();
  });

  it('puts the focus on Desfazer after deleting, and brings the character back as it was', async () => {
    mockApi();
    const ch = { ...seed('a', 'Lyra', '2026-01-05T00:00:00.000Z'), level: 7 };
    saveCharacter(ch);
    seed('b', 'Bram', '2026-01-09T00:00:00.000Z');
    renderAt('/criador-de-personagem');
    fireEvent.click(await screen.findByRole('button', { name: 'Excluir Lyra' }));
    const undo = screen.getByRole('button', { name: 'Desfazer. Excluído: Lyra' });
    await waitFor(() => expect(undo).toHaveFocus());
    expect(listCharacters().map((c) => c.id)).toEqual(['b']);

    fireEvent.click(undo);
    expect(screen.queryByText('Excluído: Lyra')).not.toBeInTheDocument();
    expect(listCharacters().find((c) => c.id === 'a')).toEqual(ch);
    const open = screen.getByRole('link', { name: 'Abrir Lyra' });
    await waitFor(() => expect(open).toHaveFocus());
  });

  it('dismisses the offer with Dispensar or Escape and the character stays gone', async () => {
    mockApi();
    seed('a', 'Lyra');
    renderAt('/criador-de-personagem');
    fireEvent.click(await screen.findByRole('button', { name: /Excluir/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Dispensar' }));
    expect(screen.queryByText('Excluído: Lyra')).not.toBeInTheDocument();
    const heading = screen.getByRole('heading', {
      level: 1,
      name: 'Criador de Personagem',
    });
    await waitFor(() => expect(heading).toHaveFocus());
    expect(listCharacters()).toEqual([]);

    seed('b', 'Bram');
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
    });
    fireEvent.click(screen.getByRole('button', { name: 'Excluir Bram' }));
    const undo = screen.getByRole('button', { name: /Desfazer/ });
    fireEvent.keyDown(undo, { key: 'Escape' });
    expect(screen.queryByText('Excluído: Bram')).not.toBeInTheDocument();
    await waitFor(() => expect(heading).toHaveFocus());
    expect(listCharacters()).toEqual([]);
  });

  it('offers one step: deleting a second character replaces the offer', async () => {
    mockApi();
    seed('a', 'Lyra', '2026-01-02T00:00:00.000Z');
    seed('b', 'Bram', '2026-01-01T00:00:00.000Z');
    renderAt('/criador-de-personagem');
    fireEvent.click(await screen.findByRole('button', { name: 'Excluir Lyra' }));
    fireEvent.click(screen.getByRole('button', { name: 'Excluir Bram' }));
    expect(screen.queryByText('Excluído: Lyra')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /Desfazer/ }));
    expect(listCharacters().map((c) => c.id)).toEqual(['b']);
  });

  it('drops the offer when a copy is made', async () => {
    mockApi();
    seed('a', 'Lyra', '2026-01-02T00:00:00.000Z');
    seed('b', 'Bram', '2026-01-01T00:00:00.000Z');
    renderAt('/criador-de-personagem');
    fireEvent.click(await screen.findByRole('button', { name: 'Excluir Lyra' }));
    fireEvent.click(screen.getByRole('button', { name: 'Duplicar Bram' }));
    expect(screen.queryByText('Excluído: Lyra')).not.toBeInTheDocument();
  });

  it('says so when the character cannot be brought back', async () => {
    mockApi();
    seed('a', 'Lyra');
    renderAt('/criador-de-personagem');
    fireEvent.click(await screen.findByRole('button', { name: /Excluir/ }));
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    fireEvent.click(screen.getByRole('button', { name: /Desfazer/ }));
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Não foi possível restaurar',
    );
    // The offer stays, so the Reader can try again.
    expect(screen.getByText('Excluído: Lyra')).toBeInTheDocument();
  });

  it('says so when the character cannot be deleted', async () => {
    mockApi();
    seed('a', 'Lyra');
    renderAt('/criador-de-personagem');
    const del = await screen.findByRole('button', { name: /Excluir/ });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    fireEvent.click(del);
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Não foi possível excluir',
    );
    expect(screen.queryByText(/Excluído:/)).not.toBeInTheDocument();
    expect(screen.getByText('Lyra')).toBeInTheDocument();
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
    expect(document.title).toBe('Personagem não encontrado · Códice do Cristal');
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
    const links = main.getAllByRole('link', { name: /Criador de Personagem/ });
    expect(links.length).toBeGreaterThan(0);
    links.forEach((l) =>
      expect(l).toHaveAttribute('href', '/criador-de-personagem'),
    );
  });
});

describe('Criador de Personagem: links from the places that talk about creating a character', () => {
  it('Home invites to start with the builder under the hero line', async () => {
    mockApi();
    renderAt('/');
    const main = within(screen.getByRole('main'));
    const link = await main.findByRole('link', {
      name: 'Comece pelo Criador de Personagem.',
    });
    expect(link).toHaveAttribute('href', '/criador-de-personagem');
    expect(link).toHaveClass('tap');
  });

  it('the Classes list has a "Criar personagem" button', async () => {
    mockApi();
    renderAt('/classes');
    const link = await screen.findByRole('link', { name: 'Criar personagem' });
    expect(link).toHaveAttribute('href', '/criador-de-personagem');
  });

  it('other type lists do not', async () => {
    mockApi();
    renderAt('/feiticos');
    await screen.findByRole('link', { name: /raio/i });
    expect(
      screen.queryByRole('link', { name: 'Criar personagem' }),
    ).not.toBeInTheDocument();
  });

  it('the guide "Criar um personagem" has a banner and a link on the Classes, Atributos and Valores iniciais steps', async () => {
    const fetchMock = mockApi();
    const base = fetchMock.getMockImplementation()!;
    vi.stubGlobal(
      'fetch',
      vi.fn(async (input: string) => {
        const res = await base(input);
        if (!input.endsWith('/criar-um-personagem')) return res;
        const guide = (await res.json()) as { details: object };
        const step = (title: string) => ({
          title,
          intro: 'Passo.',
          entries: [],
        });
        return {
          ...res,
          json: async () => ({
            ...guide,
            details: {
              ...guide.details,
              steps: [
                step('Identidade'),
                step('Classes'),
                step('Atributos'),
                step('Valores iniciais'),
                step('Equipamento e dinheiro'),
              ],
            },
          }),
        };
      }),
    );
    renderAt('/guias/criar-um-personagem');
    const main = within(await screen.findByRole('main'));
    const banner = await main.findByRole('link', {
      name: 'Criador de Personagem',
    });
    expect(banner).toHaveAttribute('href', '/criador-de-personagem');
    expect(banner).toHaveClass('tap');
    expect(banner.closest('p')).toHaveTextContent(
      'Prefere montar a ficha direto? Use o Criador de Personagem.',
    );
    const stepLinks = main.getAllByRole('link', {
      name: 'Fazer este passo no Criador de Personagem',
    });
    expect(stepLinks).toHaveLength(3);
    stepLinks.forEach((l) => expect(l).toHaveClass('tap'));
    // The step "Identidade" carries none.
    const first = main
      .getByRole('heading', { name: 'Identidade' })
      .closest('li')!;
    expect(
      within(first).queryByRole('link', {
        name: 'Fazer este passo no Criador de Personagem',
      }),
    ).not.toBeInTheDocument();
  });

  it('a guide with only the Classes step gets one step link', async () => {
    mockApi();
    renderAt('/guias/criar-um-personagem');
    await screen.findByRole('heading', {
      level: 1,
      name: 'Criar um personagem',
    });
    // The fixture has only Identidade, Tema and Classes: one step link, one banner.
    expect(
      screen.getAllByRole('link', {
        name: 'Fazer este passo no Criador de Personagem',
      }),
    ).toHaveLength(1);
  });
});

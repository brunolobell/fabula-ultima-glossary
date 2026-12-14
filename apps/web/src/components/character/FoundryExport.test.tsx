import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { newCharacter, type Character } from '../../lib/character/model';
import { saveCharacter } from '../../lib/character/storage';
import { mockApi } from '../../test/fixtures';
import { findEditor } from '../../test/editor';

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const ELEMENTALISTA = {
  slug: 'elementalista',
  name: 'Elementalista',
  benefit: null,
  skills: [{ slug: 'magia-elemental', name: 'Magia Elemental', level: 2 }],
};

function seed(patch: Partial<Character> = {}) {
  saveCharacter({
    ...newCharacter('a', '2026-01-01T00:00:00.000Z'),
    name: 'Nyx',
    classes: [ELEMENTALISTA],
    ...patch,
  });
}

type Reply = () => Promise<{
  ok: boolean;
  status: number;
  json: () => unknown;
}>;

/** Answers the request for one Entry itself and leaves the rest to the mock API. */
function answer(slug: string, reply: Reply) {
  const original = globalThis.fetch;
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string, init?: RequestInit) =>
      input === `/api/entries/${slug}` ? reply() : original(input, init),
    ),
  );
}

const skillText =
  (body: string): Reply =>
  async () => ({
    ok: true,
    status: 200,
    json: () => ({
      slug: 'magia-elemental',
      name: 'Magia Elemental',
      type: 'skill',
      summary: 'Aprende um feitiço de Elementalista.',
      body,
      details: {},
      children: [],
    }),
  });

/** `intercept` runs once the mock API is in, to answer one request itself. */
async function openEditor(
  patch: Partial<Character> = {},
  intercept: () => void = () => {},
) {
  mockApi({ builder: true });
  intercept();
  seed(patch);
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={['/criador-de-personagem/a']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await findEditor();
  fireEvent.click(screen.getByRole('button', { name: 'Exportar' }));
}

const foundryChip = () => screen.getByRole('button', { name: 'Foundry' });
const copyButton = () =>
  screen.getByRole('button', { name: 'Copiar JSON do Foundry' });

async function openPanel() {
  await waitFor(() => expect(foundryChip()).toBeEnabled());
  fireEvent.click(foundryChip());
  await screen.findByRole('heading', { name: 'Exportar para o Foundry' });
}

function clipboard(writeText = vi.fn().mockResolvedValue(undefined)) {
  Object.defineProperty(navigator, 'clipboard', {
    value: { writeText },
    configurable: true,
  });
  return writeText;
}

describe('Foundry export', () => {
  it('keeps the panel closed until the chip is pressed', async () => {
    await openEditor();
    await waitFor(() => expect(foundryChip()).toBeEnabled());
    expect(foundryChip()).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByRole('heading', { name: 'Exportar para o Foundry' }),
    ).toBeNull();
    fireEvent.click(foundryChip());
    expect(foundryChip()).toHaveAttribute('aria-expanded', 'true');
    expect(
      screen.getByText(/módulo "Fabula Ultima PDF Parser"/),
    ).toBeInTheDocument();
    fireEvent.click(foundryChip());
    expect(
      screen.queryByRole('heading', { name: 'Exportar para o Foundry' }),
    ).toBeNull();
  });

  it('waits for the texts before it copies or downloads', async () => {
    let release: () => void = () => {};
    const gate = new Promise<void>((resolve) => {
      release = resolve;
    });
    await openEditor({}, () =>
      answer('magia-elemental', async () => {
        await gate;
        return skillText('Texto.')();
      }),
    );
    await openPanel();
    expect(screen.getByText('Carregando os textos…')).toBeInTheDocument();
    expect(copyButton()).toBeDisabled();
    expect(
      screen.getByRole('button', { name: 'Baixar JSON do Foundry' }),
    ).toBeDisabled();
    release();
    await waitFor(() => expect(copyButton()).toBeEnabled());
    expect(screen.queryByText('Carregando os textos…')).toBeNull();
  });

  it('copies the JSON with the full text of each Skill', async () => {
    const writeText = clipboard();
    await openEditor({}, () =>
      answer(
        'magia-elemental',
        skillText('## Efeito\n\nVeja [[magia-elemental]] e **grife**.'),
      ),
    );
    await openPanel();
    await waitFor(() => expect(copyButton()).toBeEnabled());
    fireEvent.click(copyButton());
    await waitFor(() => expect(writeText).toHaveBeenCalledTimes(1));
    const pc = JSON.parse(String(writeText.mock.calls[0][0]));
    expect(pc.dataType).toBe('pc');
    expect(pc.name).toBe('Nyx');
    expect(pc.classes[0].skills[0].description).toBe(
      '**Efeito**\n\nVeja Magia Elemental e **grife**.',
    );
    expect(
      await screen.findByText('JSON para o Foundry copiado.'),
    ).toBeInTheDocument();
  });

  it('lists what differs and what to do after the import', async () => {
    await openEditor({ level: 3, current: { pv: 10, pm: null, pi: null } });
    await openPanel();
    expect(
      screen.getByRole('heading', { name: 'Atenção' }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/O Foundry não aceita nível abaixo de 5/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Depois de importar' }),
    ).toBeInTheDocument();
    expect(screen.getByText(/PV, PM e PI chegam cheios/)).toBeInTheDocument();
  });

  describe('downloading', () => {
    let download = '';
    beforeEach(() => {
      Object.assign(URL, {
        createObjectURL: vi.fn(() => 'blob:x'),
        revokeObjectURL: vi.fn(),
      });
      vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(
        function (this: HTMLAnchorElement) {
          download = this.download;
        },
      );
    });

    it('names the file after the character, with -foundry', async () => {
      await openEditor({ name: 'Nyx' });
      await openPanel();
      await waitFor(() => expect(copyButton()).toBeEnabled());
      fireEvent.click(
        screen.getByRole('button', { name: 'Baixar JSON do Foundry' }),
      );
      expect(download).toBe('nyx-foundry.json');
      expect(
        screen.getByText('JSON para o Foundry baixado.'),
      ).toBeInTheDocument();
    });

    it('names an unnamed character "personagem"', async () => {
      await openEditor({ name: '' });
      await openPanel();
      await waitFor(() => expect(copyButton()).toBeEnabled());
      fireEvent.click(
        screen.getByRole('button', { name: 'Baixar JSON do Foundry' }),
      );
      expect(download).toBe('personagem-foundry.json');
    });

    it('leaves Exportar arquivo as it was', async () => {
      await openEditor({ name: 'Nyx' });
      fireEvent.click(screen.getByRole('button', { name: 'Exportar arquivo' }));
      expect(download).toBe('nyx.json');
    });
  });

  it('points to the download when the clipboard refuses', async () => {
    clipboard(vi.fn().mockRejectedValue(new Error('negado')));
    await openEditor();
    await openPanel();
    await waitFor(() => expect(copyButton()).toBeEnabled());
    fireEvent.click(copyButton());
    expect(
      await screen.findByText(
        'Não foi possível copiar. Baixe o JSON, abra o arquivo e copie o texto.',
      ),
    ).toBeInTheDocument();
  });

  it('points to the download when there is no clipboard', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: undefined,
      configurable: true,
    });
    await openEditor();
    await openPanel();
    await waitFor(() => expect(copyButton()).toBeEnabled());
    fireEvent.click(copyButton());
    expect(
      await screen.findByText(
        'Não foi possível copiar. Baixe o JSON, abra o arquivo e copie o texto.',
      ),
    ).toBeInTheDocument();
  });

  it('still exports, with the summary, when a text fails to load', async () => {
    const writeText = clipboard();
    await openEditor({}, () =>
      answer('magia-elemental', async () => ({
        ok: false,
        status: 500,
        json: () => ({}),
      })),
    );
    await openPanel();
    expect(
      await screen.findByText(
        'Não foi possível carregar 1 texto; vai o resumo.',
      ),
    ).toBeInTheDocument();
    expect(copyButton()).toBeEnabled();
    fireEvent.click(copyButton());
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    const pc = JSON.parse(String(writeText.mock.calls[0][0]));
    expect(pc.classes[0].skills[0].description).toBe(
      'Aprende um feitiço de Elementalista.',
    );
  });
});

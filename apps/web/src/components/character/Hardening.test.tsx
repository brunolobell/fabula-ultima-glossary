import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { newCharacter, type Character } from '../../lib/character/model';
import {
  deleteCharacter,
  loadCharacter,
  saveCharacter,
  STORAGE_KEY,
} from '../../lib/character/storage';
import { chooseClass, findPinnedToolbar } from '../../test/editor';
import { mockApi } from '../../test/fixtures';

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function renderAt(path: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[path]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

const ELEMENTALISTA = {
  slug: 'elementalista',
  name: 'Elementalista',
  benefit: null,
  skills: [{ slug: 'magia-elemental', name: 'Magia Elemental', level: 2 }],
};
const QUIMERISTA = {
  slug: 'quimerista',
  name: 'Quimerista',
  benefit: null,
  skills: [],
};

function seed(patch: Partial<Character> = {}) {
  saveCharacter({
    ...newCharacter('a', '2026-01-01T00:00:00.000Z'),
    name: 'Lyra',
    ...patch,
  });
}

async function openEditor(
  patch: Partial<Character> = {},
  query = '?aba=classes',
) {
  mockApi({ builder: true });
  seed(patch);
  const view = renderAt(`/criador-de-personagem/a${query}`);
  await screen.findByRole('region', { name: 'Personagem' });
  await waitFor(() =>
    expect(
      screen.getByRole('region', { name: 'Personagem' }),
    ).not.toHaveAttribute('aria-busy', 'true'),
  );
  return view;
}

const remove = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name: `Remover ${name}` }));
const desfazer = () => screen.getByRole('button', { name: /^Desfazer/ });
const otherTabWrote = () =>
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
  });
const slugs = () => loadCharacter('a')!.classes.map((c) => c.slug);

describe('Remover Classe: one step of undo', () => {
  it('says what was removed, moves the focus to Desfazer and puts the notice in a live region', async () => {
    await openEditor({ classes: [ELEMENTALISTA, QUIMERISTA] });
    const regions = screen.getAllByRole('status');
    remove('Elementalista');
    expect(slugs()).toEqual(['quimerista']);
    const notice = screen.getByText('Removido: Elementalista');
    // The region was already in the page: what is put in it is announced.
    expect(regions.some((r) => r.contains(notice))).toBe(true);
    expect(desfazer()).toHaveFocus();
    expect(
      screen.getByRole('button', { name: 'Dispensar' }),
    ).toBeInTheDocument();
  });

  it('brings the Class and its Skill Levels back, saved, with the focus on its heading', async () => {
    const { unmount } = await openEditor({
      classes: [ELEMENTALISTA, QUIMERISTA],
    });
    const before = loadCharacter('a')!.classes;
    remove('Elementalista');
    expect(screen.queryByRole('link', { name: 'Elementalista' })).toBeNull();
    fireEvent.click(desfazer());
    expect(loadCharacter('a')!.classes).toEqual(before);
    expect(screen.queryByText('Removido: Elementalista')).toBeNull();
    expect(screen.getByRole('link', { name: 'Elementalista' })).toHaveFocus();
    expect(screen.getByText(/^NP 2 \//)).toBeInTheDocument();
    // Still there after a reload, and no notice.
    unmount();
    renderAt('/criador-de-personagem/a?aba=classes');
    expect(
      await screen.findByRole('link', { name: 'Elementalista' }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Removido: Elementalista')).toBeNull();
  });

  it('can be taken back for a Class whose entry is gone', async () => {
    await openEditor({
      classes: [{ ...QUIMERISTA, slug: 'classe-apagada', name: 'Classe Apagada' }],
    });
    remove('Classe Apagada');
    fireEvent.click(desfazer());
    expect(slugs()).toEqual(['classe-apagada']);
  });

  it('goes away with the next edit', async () => {
    await openEditor({ classes: [ELEMENTALISTA, QUIMERISTA] });
    remove('Elementalista');
    remove('Quimerista');
    expect(screen.getByText('Removido: Quimerista')).toBeInTheDocument();
    expect(screen.queryByText('Removido: Elementalista')).toBeNull();
    chooseClass('Dançarino');
    fireEvent.click(screen.getByRole('radio', { name: '+5 PV' }));
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar classe' }));
    expect(screen.queryByText('Removido: Quimerista')).toBeNull();
    expect(screen.queryByRole('button', { name: /^Desfazer/ })).toBeNull();
  });

  it('goes away on Dispensar, with the focus back on the Class field', async () => {
    await openEditor({ classes: [ELEMENTALISTA, QUIMERISTA] });
    remove('Elementalista');
    fireEvent.click(screen.getByRole('button', { name: 'Dispensar' }));
    expect(screen.queryByText('Removido: Elementalista')).toBeNull();
    expect(screen.getByLabelText('Classe')).toHaveFocus();
    expect(slugs()).toEqual(['quimerista']);
  });

  it('goes away when the tab changes', async () => {
    await openEditor({ classes: [ELEMENTALISTA, QUIMERISTA] });
    remove('Elementalista');
    fireEvent.click(screen.getByRole('tab', { name: 'Laços' }));
    fireEvent.click(screen.getByRole('tab', { name: 'Classes e Poderes' }));
    expect(screen.queryByText('Removido: Elementalista')).toBeNull();
  });

  it('goes away when another tab saves a newer copy, and that copy stays', async () => {
    await openEditor({ classes: [ELEMENTALISTA, QUIMERISTA] });
    remove('Elementalista');
    saveCharacter({
      ...loadCharacter('a')!,
      name: 'Da outra aba',
      updatedAt: '2099-01-01T00:00:00.000Z',
    });
    otherTabWrote();
    expect(screen.queryByText('Removido: Elementalista')).toBeNull();
    expect(loadCharacter('a')!.name).toBe('Da outra aba');
    expect(slugs()).toEqual(['quimerista']);
  });

  it('goes away when another tab deletes the character, which stays deleted', async () => {
    await openEditor({ classes: [ELEMENTALISTA, QUIMERISTA] });
    remove('Elementalista');
    deleteCharacter('a');
    otherTabWrote();
    expect(screen.queryByText('Removido: Elementalista')).toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'excluído em outra aba',
    );
    expect(loadCharacter('a')).toBeNull();
  });
});

describe('Warnings that appear while editing are live regions', () => {
  it('announces the Class count warning when a removal causes it', async () => {
    await openEditor({ classes: [ELEMENTALISTA, QUIMERISTA] });
    const warning = /Escolha pelo menos 2 classes/;
    expect(screen.queryByText(warning)).toBeNull();
    const regions = screen.getAllByRole('status');
    remove('Quimerista');
    const text = screen.getByText(warning);
    expect(regions.some((r) => r.contains(text))).toBe(true);
  });

  it('puts the Remova N níveis note in a region that was there before it', async () => {
    await openEditor({ classes: [ELEMENTALISTA, QUIMERISTA], level: 5 }, '?aba=geral');
    fireEvent.change(screen.getByLabelText('Nv'), { target: { value: '1' } });
    fireEvent.click(screen.getByRole('tab', { name: 'Classes e Poderes' }));
    expect(screen.getByText(/^Remova \d+ (nível|níveis)$/).closest('[role="status"]')).not.toBeNull();
  });

  it('takes no space while the regions are empty', async () => {
    await openEditor({ classes: [ELEMENTALISTA, QUIMERISTA] });
    const region = document.querySelector('.sheet-alerts [role="status"]')!;
    expect(region).toBeEmptyDOMElement();
  });
});

const slot = () =>
  document.querySelector<HTMLElement>('[data-autosave-slot]')!;

describe('The autosave status in the header', () => {
  it('says Salvo, and is not a live region', async () => {
    await openEditor({ classes: [ELEMENTALISTA] }, '?aba=geral');
    expect(slot()).toHaveTextContent('Salvo');
    expect(
      slot().closest('[role="status"], [role="alert"], [aria-live]'),
    ).toBeNull();
    fireEvent.change(screen.getByLabelText('Pronomes'), {
      target: { value: 'ela' },
    });
    expect(slot()).toHaveTextContent('Salvo');
  });

  it('says Não salvo, with a triangle and the reason, when the browser refuses; the alert speaks it', async () => {
    await openEditor({ classes: [ELEMENTALISTA] }, '?aba=geral');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('cheio');
    });
    fireEvent.change(screen.getByLabelText('Pronomes'), {
      target: { value: 'ela' },
    });
    expect(slot()).toHaveTextContent('Não salvo');
    expect(slot()).toHaveTextContent('o navegador recusou a gravação');
    expect(slot().querySelector('svg')).not.toBeNull();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Não foi possível salvar neste navegador',
    );
  });

  it('says Não salvo once another tab deletes the character', async () => {
    await openEditor({ classes: [ELEMENTALISTA] }, '?aba=geral');
    deleteCharacter('a');
    otherTabWrote();
    expect(slot()).toHaveTextContent('Não salvo');
    expect(slot()).toHaveTextContent('excluído em outra aba');
  });
});

describe('The sheet on touch and keyboard', () => {
  it('has a skip link that is the first stop of the sheet and focuses the open tab', async () => {
    await openEditor({ classes: [ELEMENTALISTA] }, '?modo=jogar&aba=mesa');
    const skip = screen.getByRole('link', { name: 'Ir para as abas' });
    const header = screen.getByRole('region', { name: 'Personagem' });
    expect(
      skip.compareDocumentPosition(header) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    skip.focus();
    fireEvent.click(skip);
    expect(screen.getByRole('tab', { name: 'Mesa' })).toHaveFocus();
    // It follows the tab that is open.
    fireEvent.click(screen.getByRole('tab', { name: 'Poderes' }));
    fireEvent.click(skip);
    expect(screen.getByRole('tab', { name: 'Poderes' })).toHaveFocus();
  });

  it('keeps the autosave word for a screen reader and the tick for the phone', async () => {
    await openEditor({ classes: [ELEMENTALISTA] }, '?aba=geral');
    expect(slot().querySelector('.sheet-saved-mark')).not.toBeNull();
    expect(slot().querySelector('.sheet-autosave-word')).toHaveTextContent(
      'Salvo',
    );
  });

  it('names the way back the same at every width', async () => {
    await openEditor({ classes: [ELEMENTALISTA] }, '?aba=geral');
    expect(
      screen.getByRole('link', { name: '← Meus personagens' }),
    ).toHaveAttribute('href', '/criador-de-personagem');
  });
});

describe('A very long name', () => {
  const LONG =
    'Sir Bartholomeu Wolfgang Maximilianus Ferdinando de Alcântara-Montenegro Terceiro';

  it('stays whole in the heading, which carries it as its title for a mouse', async () => {
    await openEditor({ name: LONG }, '?aba=geral');
    const heading = screen.getByRole('heading', { level: 1 });
    // The clamp to two lines is CSS; the text itself is never cut.
    expect(heading).toHaveTextContent(LONG);
    expect(heading).toHaveAttribute('title', LONG);
    expect(heading).toHaveAccessibleName(LONG);
    expect(screen.getByLabelText('Nome')).toHaveValue(LONG);
  });
});

describe('The Exportar panel', () => {
  it('ends at its buttons until there is a status to show', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
    await openEditor({}, '?aba=geral');
    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }));
    const panel = document.getElementById('painel-exportar')!;
    const status = panel.querySelector('[aria-live="polite"]')!;
    // The live region is in the page, but holds no height while empty.
    expect(status).toHaveTextContent('');
    expect(status).toHaveClass('sr-only');
    fireEvent.click(screen.getByRole('button', { name: 'Copiar Markdown' }));
    await waitFor(() => expect(status).not.toHaveTextContent(''));
    expect(status).not.toHaveClass('sr-only');
  });
});

describe('The mode switch', () => {
  const radio = (name: 'Montar' | 'Jogar') =>
    screen.getByRole('radio', { name });
  const status = (text: string) =>
    screen.getAllByRole('status').find((el) => el.textContent === text);

  it('goes to the first and the last with Home and End, and keeps one in the tab order', async () => {
    await openEditor({ classes: [ELEMENTALISTA] }, '');
    radio('Montar').focus();
    fireEvent.keyDown(radio('Montar'), { key: 'End' });
    expect(radio('Jogar')).toHaveAttribute('aria-checked', 'true');
    expect(radio('Jogar')).toHaveFocus();
    expect(radio('Jogar')).toHaveAttribute('tabindex', '0');
    expect(radio('Montar')).toHaveAttribute('tabindex', '-1');
    fireEvent.keyDown(radio('Jogar'), { key: 'Home' });
    expect(radio('Montar')).toHaveAttribute('aria-checked', 'true');
    expect(radio('Montar')).toHaveFocus();
    fireEvent.keyDown(radio('Montar'), { key: 'ArrowLeft' });
    expect(radio('Jogar')).toHaveAttribute('aria-checked', 'true');
    // A key it does not use is left to the browser (Tab leaves the group).
    expect(fireEvent.keyDown(radio('Jogar'), { key: 'Tab' })).toBe(true);
  });

  it('is silent on load and says the mode when another control changes it', async () => {
    await openEditor({}, '?modo=jogar');
    expect(status('Modo Jogar')).toBeUndefined();
    fireEvent.click(screen.getByRole('button', { name: 'Ir para Montar' }));
    expect(radio('Montar')).toHaveAttribute('aria-checked', 'true');
    expect(status('Modo Montar')).toBeDefined();
  });

  it('opens in Montar when the stored mode is not one', async () => {
    localStorage.setItem('codice:personagens:modo:v1', '{"a":"voar"}');
    await openEditor({ classes: [ELEMENTALISTA] }, '');
    expect(radio('Montar')).toHaveAttribute('aria-checked', 'true');
  });
});

describe('The pinned strip in Jogar: keyboard and speech', () => {
  class ScrolledPast {
    constructor(private readonly callback: IntersectionObserverCallback) {}
    observe(target: Element) {
      this.callback(
        [
          {
            target,
            isIntersecting: false,
            boundingClientRect: { top: -300 } as DOMRectReadOnly,
          } as IntersectionObserverEntry,
        ],
        this as unknown as IntersectionObserver,
      );
    }
    unobserve() {}
    disconnect() {}
    takeRecords() {
      return [];
    }
  }
  const toolbar = () => screen.getByRole('toolbar', { name: 'Pontos atuais' });
  const strip = () => toolbar().closest<HTMLElement>('[data-pinned-play]')!;
  const vital = (name: string) =>
    within(toolbar()).getByRole('button', { name });
  const spoken = () => within(strip()).getByRole('status');

  async function open() {
    vi.stubGlobal('IntersectionObserver', ScrolledPast);
    await openEditor({ classes: [ELEMENTALISTA] }, '?modo=jogar');
    await findPinnedToolbar();
  }

  it('moves among the numbers with the arrows, Home and End', async () => {
    await open();
    vital('PV 45/45').focus();
    fireEvent.keyDown(vital('PV 45/45'), { key: 'ArrowRight' });
    expect(vital('PM 50/50')).toHaveFocus();
    fireEvent.keyDown(vital('PM 50/50'), { key: 'End' });
    expect(vital('PI 6/6')).toHaveFocus();
    fireEvent.keyDown(vital('PI 6/6'), { key: 'ArrowRight' });
    expect(vital('PV 45/45')).toHaveFocus();
    fireEvent.keyDown(vital('PV 45/45'), { key: 'ArrowLeft' });
    expect(vital('PI 6/6')).toHaveFocus();
  });

  it('says nothing on opening, one concise line after a tap, and nothing on closing', async () => {
    await open();
    expect(spoken()).toBeEmptyDOMElement();
    fireEvent.click(vital('PV 45/45'));
    expect(spoken()).toBeEmptyDOMElement();
    fireEvent.click(screen.getByRole('button', { name: 'Diminuir PV em 5' }));
    expect(spoken()).toHaveTextContent('PV 40/45');
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(spoken()).toBeEmptyDOMElement();
  });

  it('gives the focus back to the number that opened the row, on Fechar and on Escape', async () => {
    await open();
    fireEvent.click(vital('PM 50/50'));
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('group', { name: 'Ajustar PM' })).toBeNull();
    expect(vital('PM 50/50')).toHaveFocus();
    fireEvent.click(vital('PM 50/50'));
    fireEvent.keyDown(
      screen.getByRole('button', { name: 'Aumentar PM em 1' }),
      { key: 'Escape' },
    );
    expect(screen.queryByRole('group', { name: 'Ajustar PM' })).toBeNull();
    expect(vital('PM 50/50')).toHaveFocus();
  });

  it('keeps a field from scrolling under the strip, row included', async () => {
    await open();
    await waitFor(() =>
      expect(
        document.documentElement.style.getPropertyValue('--pinned-strip-h'),
      ).not.toBe(''),
    );
  });
});

describe('The index cannot be fetched', () => {
  it('keeps the header and the mode switch usable and offers to retry', async () => {
    seed({ classes: [ELEMENTALISTA] });
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 500, json: async () => ({}) })),
    );
    renderAt('/criador-de-personagem/a');
    expect(
      await screen.findByRole('button', { name: 'Tentar de novo' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Lyra' }),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: 'Jogar' }));
    expect(screen.getByRole('radio', { name: 'Jogar' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(
      screen.getByRole('button', { name: 'Tentar de novo' }),
    ).toBeInTheDocument();
  });
});

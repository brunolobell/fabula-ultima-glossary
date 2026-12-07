import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import {
  newCharacter,
  type Character,
  type SpellPick,
} from '../../lib/character/model';
import { loadCharacter, saveCharacter } from '../../lib/character/storage';
import { mockApi } from '../../test/fixtures';

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function seed(patch: Partial<Character>) {
  saveCharacter({
    ...newCharacter('a', '2026-01-01T00:00:00.000Z'),
    name: 'Lyra',
    ...patch,
  });
}

function renderEditor(query: string) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter initialEntries={[`/criador-de-personagem/a${query}`]}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

async function openEditor(
  patch: Partial<Character> = {},
  query = '?aba=feiticos',
) {
  mockApi({ builder: true });
  seed(patch);
  renderEditor(query);
  await screen.findByRole('region', { name: 'Personagem' });
}

const elementalist = (level: number) => ({
  slug: 'elementalista',
  name: 'Elementalista',
  benefit: null,
  skills: [{ slug: 'magia-elemental', name: 'Magia Elemental', level }],
});

const chimerist = (level: number) => ({
  slug: 'quimerista',
  name: 'Quimerista',
  benefit: null,
  skills: [{ slug: 'imitacao-magica', name: 'Imitação Mágica', level }],
});

const picked = (slug: string, name: string): SpellPick => ({
  source: 'magia-elemental',
  slug,
  name,
  typed: null,
});

const RAIO = picked('raio', 'Raio');

const VULCAO = { slug: 'vulcao', name: 'Vulcão' };

const group = (name: RegExp) => within(screen.getByRole('region', { name }));
const elemental = () => group(/^Magia Elemental ·/);
const imitation = () => group(/^Imitação Mágica ·/);

const addSpellButton = () =>
  elemental().getByRole('button', { name: 'Adicionar a Magia Elemental' });

const choose = (slug: string) =>
  fireEvent.change(elemental().getByLabelText('Adicionar feitiço'), {
    target: { value: slug },
  });

const openTab = (name: string) =>
  fireEvent.click(screen.getByRole('tab', { name }));

describe('Feitiços tab: where it is', () => {
  it('sits after Classes e Poderes and opens from ?aba=feiticos', async () => {
    await openEditor();
    const names = screen.getAllByRole('tab').map((t) => t.textContent);
    expect(names.indexOf('Feitiços')).toBe(
      names.indexOf('Classes e Poderes') + 1,
    );
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Feitiços');
  });

  it('counts picked and supreme Spells on Visão geral, not orphans', async () => {
    await openEditor(
      {
        level: 10,
        classes: [elementalist(10)],
        heroicSkills: [VULCAO],
        spells: [
          RAIO,
          { ...picked('fulgur', 'Fulgur'), source: 'poder-sumido' },
        ],
      },
      '',
    );
    fireEvent.click(screen.getByRole('link', { name: 'Feitiços: 2' }));
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Feitiços');
  });

  it('shows nothing about Spells while the entries load', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => {})),
    );
    seed({ classes: [elementalist(1)], spells: [RAIO] });
    renderEditor('?aba=feiticos');
    expect(screen.queryByText(/Feitiços sem Poder/)).toBeNull();
    expect(screen.queryByText(/Magia Elemental/)).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Copiar Markdown' }),
    ).toBeDisabled();
  });
});

describe('Feitiços tab: picking from a list', () => {
  it('adds a Spell, shows its facts and stops at the limit', async () => {
    await openEditor({ classes: [elementalist(1)] });
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Magia Elemental · 0 de 1 feitiços',
      }),
    ).toBeInTheDocument();
    expect(addSpellButton()).toBeDisabled();
    choose('raio');
    expect(addSpellButton()).toBeEnabled();
    fireEvent.click(addSpellButton());

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Magia Elemental · 1 de 1 feitiços',
      }),
    ).toBeInTheDocument();
    const row = within(elemental().getByRole('listitem'));
    expect(row.getByRole('link', { name: 'Raio' })).toHaveAttribute(
      'href',
      '/feiticos/raio',
    );
    expect(
      row.getByText(
        'PM 20 · Alvo: Uma criatura · Duração: Instantânea · ofensivo',
      ),
    ).toBeInTheDocument();
    expect(addSpellButton()).toBeDisabled();
    choose('fulgur');
    expect(addSpellButton()).toBeDisabled();
    expect(loadCharacter('a')?.spells).toEqual([RAIO]);
  });

  it('offers the Spells of the list by name, without the ones picked', async () => {
    await openEditor({ classes: [elementalist(2)], spells: [RAIO] });
    expect(
      elemental()
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['Escolha um feitiço', 'Fulgur', 'Refúgio Elemental']);
  });

  it('removes a picked Spell', async () => {
    await openEditor({
      classes: [elementalist(2)],
      spells: [RAIO, picked('fulgur', 'Fulgur')],
    });
    fireEvent.click(elemental().getByRole('button', { name: 'Remover Raio' }));
    expect(elemental().queryByRole('link', { name: 'Raio' })).toBeNull();
    expect(loadCharacter('a')?.spells).toEqual([picked('fulgur', 'Fulgur')]);
  });

  it('asks to remove the Spells over the limit and keeps them', async () => {
    await openEditor({
      classes: [elementalist(1)],
      spells: [RAIO, picked('fulgur', 'Fulgur')],
    });
    expect(elemental().getByText('Remova 1 feitiço')).toBeInTheDocument();
    expect(elemental().getAllByRole('listitem')).toHaveLength(2);
    choose('refugio-elemental');
    expect(addSpellButton()).toBeDisabled();
  });

  it('shows a Spell the data no longer has by its saved name', async () => {
    await openEditor({
      classes: [elementalist(1)],
      spells: [picked('feitico-sumido', 'Feitiço Sumido')],
    });
    expect(
      elemental().getByText('Entrada não encontrada: Feitiço Sumido'),
    ).toBeInTheDocument();
    fireEvent.click(
      elemental().getByRole('button', { name: 'Remover Feitiço Sumido' }),
    );
    expect(loadCharacter('a')?.spells).toEqual([]);
  });
});

describe('Feitiços tab: Spells without their Skill', () => {
  it('moves them to "Feitiços sem Poder" when the Class is removed', async () => {
    await openEditor({ classes: [elementalist(1)], spells: [RAIO] });
    openTab('Classes e Poderes');
    fireEvent.click(
      screen.getByRole('button', { name: 'Remover Elementalista' }),
    );
    openTab('Feitiços');
    expect(
      screen.queryByRole('region', { name: /^Magia Elemental/ }),
    ).toBeNull();
    const orphans = group(/^Feitiços sem Poder$/);
    expect(orphans.getByRole('link', { name: 'Raio' })).toBeInTheDocument();
    fireEvent.click(orphans.getByRole('button', { name: 'Remover Raio' }));
    expect(
      screen.queryByRole('region', { name: 'Feitiços sem Poder' }),
    ).toBeNull();
    expect(loadCharacter('a')?.spells).toEqual([]);
  });
});

describe('Feitiços tab: typed Spells', () => {
  const field = (label: string, value: string) =>
    fireEvent.change(imitation().getByLabelText(label), {
      target: { value },
    });
  const add = () =>
    imitation().getByRole('button', { name: 'Adicionar a Imitação Mágica' });

  it('asks for Nome, PM, Alvo and Duração before adding', async () => {
    await openEditor({ classes: [chimerist(1)] });
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Imitação Mágica · 0 de 3 feitiços',
      }),
    ).toBeInTheDocument();
    expect(add()).toBeDisabled();
    field('Nome', 'Sopro Ácido');
    field('PM', '10 PM');
    field('Alvo', 'Uma criatura');
    expect(add()).toBeDisabled();
    field('Duração', '   ');
    expect(add()).toBeDisabled();
    field('Duração', 'Instantânea');
    expect(add()).toBeEnabled();
    fireEvent.click(imitation().getByLabelText('Ofensivo'));
    field('Espécie', 'beast');
    fireEvent.click(add());

    expect(
      imitation().getByText(
        'PM 10 · Alvo: Uma criatura · Duração: Instantânea · ofensivo · Fera',
      ),
    ).toBeInTheDocument();
    expect(imitation().getByText('Sopro Ácido')).toBeInTheDocument();
    expect(imitation().queryByRole('link', { name: 'Sopro Ácido' })).toBeNull();
    expect(imitation().getByLabelText('Nome')).toHaveValue('');
    expect(add()).toBeDisabled();
    expect(loadCharacter('a')?.spells).toEqual([
      {
        source: 'imitacao-magica',
        slug: null,
        name: 'Sopro Ácido',
        typed: {
          mpCost: '10',
          target: 'Uma criatura',
          duration: 'Instantânea',
          offensive: true,
          species: 'beast',
        },
      },
    ]);
  });

  it.each([
    ['10PM', '10'],
    ['10 × A pm', '10 × A'],
    ['até 20 PM PM', 'até 20'],
  ])('keeps PM "%s" as "%s"', async (typed, kept) => {
    await openEditor({ classes: [chimerist(1)] });
    field('Nome', 'Uivo');
    field('PM', typed);
    field('Alvo', 'Você');
    field('Duração', 'Cena');
    fireEvent.click(add());
    expect(loadCharacter('a')?.spells[0].typed?.mpCost).toBe(kept);
  });

  it('does not take "PM" alone as a cost', async () => {
    await openEditor({ classes: [chimerist(1)] });
    field('Nome', 'Uivo');
    field('PM', ' PM ');
    field('Alvo', 'Você');
    field('Duração', 'Cena');
    expect(add()).toBeDisabled();
  });
});

describe('Feitiços tab: supreme Spells and the empty state', () => {
  it('lists a supreme Heroic Skill with no controls', async () => {
    await openEditor({
      level: 10,
      classes: [elementalist(10)],
      heroicSkills: [VULCAO],
    });
    const supreme = group(/^Feitiços supremos$/);
    expect(supreme.getByRole('link', { name: 'Vulcão' })).toHaveAttribute(
      'href',
      '/poderes-heroicos/vulcao',
    );
    expect(supreme.queryByRole('button')).toBeNull();
  });

  it('says which Skills grant Spells when none does', async () => {
    await openEditor();
    expect(screen.getByRole('tabpanel')).toHaveTextContent(
      'Nenhum Poder deste personagem concede feitiços. Magia Elemental, Magia Entrópica, Magia Espiritual, Imitação Mágica e Forjar Feitiço concedem.',
    );
    const panel = within(screen.getByRole('tabpanel'));
    expect(
      panel.getAllByRole('link').map((l) => l.getAttribute('href')),
    ).toEqual([
      '/poderes/magia-elemental',
      '/poderes/magia-entropica',
      '/poderes/magia-espiritual',
      '/poderes/imitacao-magica',
      '/poderes/forjar-feitico',
    ]);
  });
});

describe('Feitiços tab: what the picks count for', () => {
  const heroic = () =>
    screen.getByRole('button', { name: 'Adicionar Feitiço Poderoso' });

  it('opens a Heroic Skill that requires the picked Spell', async () => {
    await openEditor(
      { level: 10, classes: [elementalist(10)] },
      '?aba=classes',
    );
    expect(heroic()).toBeDisabled();
    openTab('Feitiços');
    choose('raio');
    fireEvent.click(addSpellButton());
    openTab('Classes e Poderes');
    expect(heroic()).toBeEnabled();
    fireEvent.click(heroic());
    expect(loadCharacter('a')?.heroicSkills).toEqual([
      { slug: 'feitico-poderoso', name: 'Feitiço Poderoso' },
    ]);
    expect(screen.queryByText('Requisito não cumprido')).toBeNull();
  });

  it('copies the Spells with the sheet', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    await openEditor({
      level: 10,
      classes: [elementalist(10)],
      heroicSkills: [VULCAO],
      spells: [RAIO],
    });
    fireEvent.click(screen.getByRole('button', { name: 'Copiar Markdown' }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(String(writeText.mock.calls[0][0])).toContain(
      '## Feitiços\n- **Magia Elemental:** Raio\n- **Feitiço supremo:** Vulcão',
    );
  });
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { EntrySummary } from '../../api/types';
import { newCharacter, type Character } from '../../lib/character/model';
import { PoderesTab } from './PoderesTab';

afterEach(() => vi.unstubAllGlobals());

const entry = (
  slug: string,
  name: string,
  type: EntrySummary['type'],
  page: number | null,
  details: unknown,
): EntrySummary =>
  ({
    id: slug,
    slug,
    name,
    type,
    summary: `Resumo de ${name}.`,
    source: 'livro-basico',
    page,
    tags: [],
    details,
  }) as EntrySummary;

const skill = (slug: string, name: string, page: number, maxLevel: number) =>
  entry(slug, name, 'skill', page, { classSlug: 'x', maxLevel });
const heroic = (slug: string, name: string) =>
  entry(slug, name, 'heroic-skill', 232, {
    requirements: { classes: [], required: 0, alsoRequires: [], note: null },
    repeatable: true,
  });

const BASE: EntrySummary[] = [
  entry('elementalista', 'Elementalista', 'class', 100, {}),
  entry('guardiao', 'Guardião', 'class', 110, {}),
  skill('magia', 'Magia Elemental', 120, 10),
  skill('ritual', 'Magia Ritualística', 121, 10),
  skill('cataclismo', 'Cataclismo', 119, 1),
  skill('escudo', 'Escudo', 130, 5),
  heroic('vulcao', 'Vulcão'),
  heroic('cometa', 'Cometa'),
];
const asMap = (list: EntrySummary[]) =>
  new Map(list.map((e) => [e.slug, e]));

const pick = (
  slug: string,
  name: string,
  skills: [string, string, number][] = [],
) => ({
  slug,
  name,
  benefit: null,
  skills: skills.map(([s, n, level]) => ({ slug: s, name: n, level })),
});

const character = (patch: Partial<Character>): Character => ({
  ...newCharacter('a', '2026-01-01T00:00:00.000Z'),
  ...patch,
});

const TWO_CLASSES = character({
  classes: [
    pick('guardiao', 'Guardião', [['escudo', 'Escudo', 2]]),
    pick('elementalista', 'Elementalista', [
      ['ritual', 'Magia Ritualística', 3],
      ['magia', 'Magia Elemental', 5],
      ['cataclismo', 'Cataclismo', 1],
    ]),
  ],
  heroicSkills: [
    { slug: 'vulcao', name: 'Vulcão' },
    { slug: 'cometa', name: 'Cometa' },
    { slug: 'vulcao', name: 'Vulcão' },
  ],
});

function fetchStub(handler: (slug: string) => Promise<unknown>) {
  const mock = vi.fn(async (input: string) => {
    const slug = input.replace('/api/entries/', '');
    return handler(slug);
  });
  vi.stubGlobal('fetch', mock);
  return mock;
}

const okBody = (slug: string, body: string) => ({
  ok: true,
  status: 200,
  json: async () => ({ slug, body, children: [] }),
});

function show(
  ch: Character,
  index: EntrySummary[] = BASE,
  onBuild = vi.fn(),
) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  const view = render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <PoderesTab character={ch} bySlug={asMap(index)} onBuild={onBuild} />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  return { ...view, onBuild };
}

const section = (name: string) =>
  within(screen.getByRole('region', { name: new RegExp(`^${name}`) }));
const openText = (row: HTMLElement) =>
  fireEvent.click(within(row).getByText('Texto completo'));
const rowOf = (name: string) =>
  screen.getByRole('link', { name }).closest('li') as HTMLElement;

describe('PoderesTab: grouping and order', () => {
  it('lists each Class in the character order, then Poderes Heroicos last', () => {
    show(TWO_CLASSES);
    const headings = screen
      .getAllByRole('heading', { level: 2 })
      .map((h) => h.textContent);
    expect(headings).toEqual([
      'GuardiãoNível 2',
      'ElementalistaNível 9',
      'Poderes Heroicos',
    ]);
  });

  it('puts the Skills of a Class in book order and links each to its Entry', () => {
    show(TWO_CLASSES);
    const names = within(
      screen.getByRole('region', { name: /^Elementalista/ }),
    )
      .getAllByRole('link')
      .map((a) => a.textContent);
    expect(names).toEqual([
      'Cataclismo',
      'Magia Elemental',
      'Magia Ritualística',
    ]);
    expect(screen.getByRole('link', { name: 'Escudo' })).toHaveAttribute(
      'href',
      '/poderes/escudo',
    );
  });

  it('says Dominada for a Class at level 10', () => {
    show(
      character({
        classes: [
          pick('elementalista', 'Elementalista', [['magia', 'Magia Elemental', 10]]),
          pick('guardiao', 'Guardião', [['escudo', 'Escudo', 1]]),
        ],
      }),
    );
    expect(
      screen.getByRole('heading', { level: 2, name: /Elementalista/ }),
    ).toHaveTextContent('Dominada');
  });

  it('shows the NP of a multi-level Skill as NP n / max, and none for a flat one', () => {
    show(TWO_CLASSES);
    expect(screen.getByLabelText('NP 5 de 10')).toHaveTextContent('NP 5 / 10');
    expect(screen.getByLabelText('NP 2 de 5')).toBeInTheDocument();
    expect(within(rowOf('Cataclismo')).queryByText(/NP/)).toBeNull();
  });

  it('shows the summary as it is, and collapses a repeated Heroic Skill into one row with ×2', () => {
    show(TWO_CLASSES);
    expect(screen.getByText('Resumo de Magia Elemental.')).toBeInTheDocument();
    expect(screen.getAllByRole('link', { name: 'Vulcão' })).toHaveLength(1);
    expect(within(rowOf('Vulcão')).getByLabelText('Tomado 2 vezes')).toHaveTextContent(
      '×2',
    );
    expect(within(rowOf('Cometa')).queryByText(/×/)).toBeNull();
    // A Heroic Skill has no NP.
    expect(within(rowOf('Vulcão')).queryByText(/NP/)).toBeNull();
  });

  it('explains how to read NP once, only while a multi-level Skill is listed', () => {
    const { unmount } = show(TWO_CLASSES);
    expect(
      screen.getAllByText(
        'NP é o nível de poder. Onde o texto diz NP, use o número ao lado do nome.',
      ),
    ).toHaveLength(1);
    unmount();
    show(
      character({
        classes: [pick('elementalista', 'Elementalista', [['cataclismo', 'Cataclismo', 1]])],
      }),
    );
    expect(screen.queryByText(/Onde o texto diz NP/)).toBeNull();
  });
});

describe('PoderesTab: empty and missing', () => {
  it('asks to choose a Class in Montar when the sheet has none', () => {
    const { onBuild } = show(character({}));
    expect(screen.getByText('Esta ficha ainda não tem classe.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Ir para Montar' }));
    expect(onBuild).toHaveBeenCalledWith('classes');
  });

  it('keeps the Class headings and says what to do when nothing is held yet', () => {
    const { onBuild } = show(
      character({
        classes: [pick('elementalista', 'Elementalista'), pick('guardiao', 'Guardião')],
      }),
    );
    expect(
      screen.getByText('Nenhum poder ainda. Escolha poderes em Montar.'),
    ).toBeInTheDocument();
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2);
    expect(screen.getAllByText('Nenhum poder ainda.')).toHaveLength(2);
    fireEvent.click(screen.getByRole('button', { name: 'Ir para Montar' }));
    expect(onBuild).toHaveBeenCalledWith('classes');
  });

  it('marks one Class with no Skill while another holds some', () => {
    show(
      character({
        classes: [
          pick('elementalista', 'Elementalista', [['magia', 'Magia Elemental', 1]]),
          pick('guardiao', 'Guardião'),
        ],
      }),
    );
    expect(section('Guardião').getByText('Nenhum poder ainda.')).toBeInTheDocument();
    expect(screen.queryByText(/Escolha poderes em Montar/)).toBeNull();
  });

  it('shows a pick whose Entry is gone as muted text with no link, no body and no Remover', () => {
    show(
      character({
        classes: [
          pick('elementalista', 'Elementalista', [['sumiu', 'Poder Antigo', 2]]),
          pick('guardiao', 'Guardião'),
        ],
        heroicSkills: [{ slug: 'perdido', name: 'Perdido' }],
      }),
    );
    expect(screen.getByText('Poder Antigo')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Poder Antigo' })).toBeNull();
    expect(screen.getAllByText('Entrada não encontrada')).toHaveLength(2);
    expect(screen.queryByText('Texto completo')).toBeNull();
    expect(screen.queryByRole('button', { name: /Remover/ })).toBeNull();
  });
});

describe('PoderesTab: the full text', () => {
  it('asks for nothing until a row is opened, then renders the body', async () => {
    const fetchMock = fetchStub(async (slug) =>
      okBody(slug, 'O **texto** do livro, com NP como variável.'),
    );
    show(TWO_CLASSES);
    expect(fetchMock).not.toHaveBeenCalled();
    openText(rowOf('Magia Elemental'));
    expect(await screen.findByText('texto')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(fetchMock.mock.calls[0][0]).toBe('/api/entries/magia');
    // The summary stays on screen next to it.
    expect(screen.getByText('Resumo de Magia Elemental.')).toBeInTheDocument();
  });

  it('shows two skeleton lines while it loads', async () => {
    let resolve!: (value: unknown) => void;
    fetchStub(() => new Promise((r) => (resolve = r)));
    const { container } = show(TWO_CLASSES);
    openText(rowOf('Escudo'));
    const loading = await screen.findByRole('status', { name: 'Carregando o texto' });
    expect(loading.querySelectorAll('.skeleton')).toHaveLength(2);
    expect(container.querySelectorAll('.skeleton')).toHaveLength(2);
    resolve(okBody('escudo', 'Texto do escudo.'));
    expect(await screen.findByText('Texto do escudo.')).toBeInTheDocument();
  });

  it('may keep several rows open at once, each with its own request', async () => {
    const fetchMock = fetchStub(async (slug) => okBody(slug, `Texto de ${slug}.`));
    show(TWO_CLASSES);
    openText(rowOf('Escudo'));
    openText(rowOf('Cataclismo'));
    expect(await screen.findByText('Texto de escudo.')).toBeInTheDocument();
    expect(await screen.findByText('Texto de cataclismo.')).toBeInTheDocument();
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('says it failed, keeps the summary, and tries again on request', async () => {
    let calls = 0;
    fetchStub(async (slug) =>
      ++calls === 1
        ? { ok: false, status: 500, json: async () => ({}) }
        : okBody(slug, 'Agora veio.'),
    );
    show(TWO_CLASSES);
    openText(rowOf('Escudo'));
    expect(
      await screen.findByText('Não foi possível carregar o texto.'),
    ).toBeInTheDocument();
    expect(screen.getByText('Resumo de Escudo.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText('Agora veio.')).toBeInTheDocument();
    expect(
      screen.queryByText('Não foi possível carregar o texto.'),
    ).toBeNull();
  });
});

describe('PoderesTab: the filter', () => {
  const many = (n: number) => {
    const skills = Array.from({ length: n }, (_, i) =>
      skill(`s${i}`, `Poder ${String.fromCharCode(65 + i)}`, 200 + i, 1),
    );
    const index = [...BASE.slice(0, 2), ...skills];
    const ch = character({
      classes: [
        pick(
          'elementalista',
          'Elementalista',
          skills.slice(0, 8).map((s): [string, string, number] => [s.slug, s.name, 1]),
        ),
        pick(
          'guardiao',
          'Guardião',
          skills.slice(8).map((s): [string, string, number] => [s.slug, s.name, 1]),
        ),
      ],
    });
    return { index, ch };
  };

  it('is not offered at 12 rows', () => {
    const { index, ch } = many(12);
    show(ch, index);
    expect(screen.queryByRole('searchbox', { name: 'Filtrar poderes' })).toBeNull();
  });

  it('is offered above 12 rows, hides a Class with no match, and says when nothing matches', () => {
    const { index, ch } = many(13);
    show(ch, index);
    const field = screen.getByRole('searchbox', { name: 'Filtrar poderes' });
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(2);
    // "Poder L" is the 12th: the second Class (8 rows start at index 8).
    fireEvent.change(field, { target: { value: 'poder l' } });
    expect(screen.getAllByRole('link').map((a) => a.textContent)).toEqual([
      'Poder L',
    ]);
    expect(screen.getAllByRole('heading', { level: 2 })).toHaveLength(1);
    fireEvent.change(field, { target: { value: 'zzz' } });
    expect(screen.getByText('Nenhum poder com esse nome.')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { level: 2 })).toBeNull();
  });

  it('counts a Heroic Skill as a row', () => {
    const { index, ch } = many(12);
    show(
      { ...ch, heroicSkills: [{ slug: 'vulcao', name: 'Vulcão' }] },
      [...index, heroic('vulcao', 'Vulcão')],
    );
    expect(
      screen.getByRole('searchbox', { name: 'Filtrar poderes' }),
    ).toBeInTheDocument();
  });
});

describe('PoderesTab: read-only', () => {
  it('has no way to raise, lower or remove', () => {
    show(TWO_CLASSES);
    expect(screen.queryByRole('button', { name: /Remover|Aumentar|Diminuir/ })).toBeNull();
  });
});

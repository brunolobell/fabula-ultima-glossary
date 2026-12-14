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

const ELEMENTALISTA = { slug: 'elementalista', name: 'Elementalista' };

function seed(patch: Partial<Character> = {}): Character {
  const ch = {
    ...newCharacter('a', '2026-01-01T00:00:00.000Z'),
    name: 'Lyra',
    ...patch,
  };
  saveCharacter(ch);
  return ch;
}

/** Elementalista with Magia Elemental at `level`. */
const elementalistAt = (level: number) => ({
  ...ELEMENTALISTA,
  benefit: null,
  skills: [{ slug: 'magia-elemental', name: 'Magia Elemental', level }],
});

/** Opens the editor once the entries are in, on the tab of `query`. */
async function openEditor(
  patch: Partial<Character> = {},
  query = '?aba=classes',
) {
  mockApi({ builder: true });
  seed(patch);
  const view = renderAt(`/criador-de-personagem/a${query}`);
  await screen.findByRole('region', { name: 'Personagem' });
  return view;
}

const card = (name: string) => within(screen.getByRole('region', { name }));

/** Card 1. */
const identity = () => card('Personagem');

/** A maximum of Card 1 ("PV" → "45" from "/ 45"), or a derived number. */
const stat = (label: string) => {
  const vital = screen.queryByRole('group', { name: label });
  if (vital) return within(vital).getByText(/^\/ /).textContent?.slice(2);
  return screen.getByRole('definition', { name: label }).textContent;
};

const pickClass = (slug: string) =>
  fireEvent.change(screen.getByLabelText('Classe'), {
    target: { value: slug },
  });

const addButton = () =>
  screen.getByRole('button', { name: 'Adicionar classe' });

const addClass = (slug: string) => {
  pickClass(slug);
  fireEvent.click(addButton());
};

describe('Character Builder editor: the PV or PM choice of a Class', () => {
  /** The chooser of the add form, outside every Class card. */
  const initial = () =>
    within(screen.getByRole('group', { name: 'Benefício inicial' }));

  const radio = (scope: ReturnType<typeof within>, name: '+5 PV' | '+5 PM') =>
    scope.getByRole('radio', { name });

  it('asks when the Class is picked and gives it on adding, with no Skill', async () => {
    await openEditor();
    expect(
      screen.queryByRole('group', { name: 'Benefício inicial' }),
    ).toBeNull();
    pickClass('dancarino');
    expect(radio(initial(), '+5 PV')).not.toBeChecked();
    expect(radio(initial(), '+5 PM')).not.toBeChecked();
    expect(addButton()).toBeDisabled();
    fireEvent.click(radio(initial(), '+5 PM'));
    expect(addButton()).toBeEnabled();
    expect(stat('PM')).toBe('45');
    fireEvent.click(addButton());
    expect(stat('PM')).toBe('50');
    expect(stat('PV')).toBe('45');
    expect(screen.getByText('Níveis: 0 de 5')).toBeInTheDocument();
    expect(loadCharacter('a')?.classes).toEqual([
      { slug: 'dancarino', name: 'Dançarino', skills: [], benefit: 'mp' },
    ]);
  });

  it('takes the benefit away with the Class and asks again', async () => {
    await openEditor();
    pickClass('dancarino');
    fireEvent.click(radio(initial(), '+5 PM'));
    fireEvent.click(addButton());
    fireEvent.click(screen.getByRole('button', { name: 'Remover Dançarino' }));
    expect(stat('PM')).toBe('45');
    pickClass('dancarino');
    expect(radio(initial(), '+5 PM')).not.toBeChecked();
    expect(addButton()).toBeDisabled();
  });

  it('forgets the choice when another Class is picked', async () => {
    await openEditor();
    pickClass('dancarino');
    fireEvent.click(radio(initial(), '+5 PV'));
    pickClass('elementalista');
    expect(
      screen.queryByRole('group', { name: 'Benefício inicial' }),
    ).toBeNull();
    expect(addButton()).toBeEnabled();
    pickClass('dancarino');
    expect(radio(initial(), '+5 PV')).not.toBeChecked();
    expect(addButton()).toBeDisabled();
  });

  it('shows the choice on the Class and changes it there and on Card 1', async () => {
    await openEditor({
      classes: [
        { slug: 'dancarino', name: 'Dançarino', benefit: 'mp', skills: [] },
      ],
    });
    const onClass = card('Dançarino');
    const onCard = within(
      identity().getByRole('group', { name: 'Dançarino: +5 PV ou PM' }),
    );
    expect(radio(onClass, '+5 PM')).toBeChecked();
    expect(radio(onCard, '+5 PM')).toBeChecked();

    fireEvent.click(radio(onClass, '+5 PV'));
    expect(stat('PV')).toBe('50');
    expect(stat('PM')).toBe('45');
    expect(radio(onClass, '+5 PV')).toBeChecked();
    expect(radio(onCard, '+5 PV')).toBeChecked();

    fireEvent.click(radio(onCard, '+5 PM'));
    expect(radio(onClass, '+5 PM')).toBeChecked();
    expect(radio(onCard, '+5 PM')).toBeChecked();
    expect(loadCharacter('a')?.classes[0].benefit).toBe('mp');
  });

  it('keeps an open choice visible for a saved Class with no Skill', async () => {
    await openEditor({
      classes: [
        { slug: 'dancarino', name: 'Dançarino', benefit: null, skills: [] },
      ],
    });
    expect(
      card('Dançarino').getByText('Escolha pendente.'),
    ).toBeInTheDocument();
    expect(identity().getByText('Escolha pendente.')).toBeInTheDocument();
    fireEvent.click(radio(identity(), '+5 PV'));
    expect(screen.queryByText('Escolha pendente.')).toBeNull();
    expect(stat('PV')).toBe('50');
  });
});

describe('Character Builder editor: Classes and Skills', () => {
  it('adds a Class, raises a Skill and counts the levels and the benefit', async () => {
    await openEditor();
    expect(screen.getByText('Níveis: 0 de 5')).toBeInTheDocument();
    addClass('elementalista');
    const cls = card('Elementalista');
    fireEvent.click(
      cls.getByRole('button', { name: 'Aumentar Magia Elemental' }),
    );
    fireEvent.click(
      cls.getByRole('button', { name: 'Aumentar Magia Elemental' }),
    );
    expect(screen.getByText('Níveis: 2 de 5')).toBeInTheDocument();
    expect(cls.getByText('NP 2 / 10')).toBeInTheDocument();
    expect(cls.getByText('Nível 2')).toBeInTheDocument();
    expect(stat('PM')).toBe('50');
    expect(cls.getByRole('link', { name: 'Magia Elemental' })).toHaveAttribute(
      'href',
      '/poderes/magia-elemental',
    );
  });

  it('lists the Skills by page, then name', async () => {
    await openEditor({ classes: [elementalistAt(1)] });
    const names = card('Elementalista')
      .getAllByRole('link')
      .map((l) => l.textContent);
    expect(names).toEqual([
      'Elementalista',
      'Cataclismo',
      'Conjuração Astuta',
      'Magia Elemental',
      'Magia Ritualística',
    ]);
  });

  it('shows what a Skill gives on mouse hover and keyboard focus', async () => {
    await openEditor({ classes: [elementalistAt(1)] });
    const link = card('Elementalista').getByRole('link', {
      name: 'Magia Elemental',
    });
    expect(link).toHaveAccessibleDescription(
      'Aprende um feitiço de Elementalista.',
    );
    expect(screen.queryByRole('tooltip')).toBeNull();
    fireEvent.pointerEnter(link.parentElement!, { pointerType: 'mouse' });
    expect(screen.getByRole('tooltip')).toHaveTextContent(
      'Magia ElementalAprende um feitiço de Elementalista.',
    );
    fireEvent.pointerLeave(link.parentElement!);
    expect(screen.queryByRole('tooltip')).toBeNull();
    act(() => link.focus());
    expect(screen.getByRole('tooltip')).toHaveTextContent(
      'Aprende um feitiço de Elementalista.',
    );
  });

  it('disables + for a Skill at its highest NP', async () => {
    await openEditor({ classes: [elementalistAt(1)] });
    const cls = card('Elementalista');
    const raise = cls.getByRole('button', {
      name: 'Aumentar Magia Ritualística',
    });
    fireEvent.click(raise);
    expect(cls.getByText('NP 1 / 1')).toBeInTheDocument();
    expect(raise).toBeDisabled();
  });

  it('disables adding a Class when there are no free levels, and says why', async () => {
    await openEditor({ classes: [elementalistAt(5)] });
    expect(
      screen.getByRole('button', { name: 'Adicionar classe' }),
    ).toBeDisabled();
    expect(screen.getByText('Não há níveis livres')).toBeInTheDocument();
  });

  it('disables a Class already taken in the picker', async () => {
    await openEditor({ classes: [elementalistAt(1)] });
    expect(
      screen.getByRole('option', { name: 'Elementalista' }),
    ).toBeDisabled();
    expect(screen.getByRole('option', { name: 'Dançarino' })).toBeEnabled();
  });

  it('warns when the level drops below the assigned levels and disables every +', async () => {
    await openEditor({ classes: [elementalistAt(5)] });
    fireEvent.change(identity().getByLabelText('Nv'), {
      target: { value: '3' },
    });
    expect(screen.getByText('Remova 2 níveis')).toBeInTheDocument();
    for (const button of within(screen.getByRole('tabpanel')).getAllByRole(
      'button',
      { name: /^Aumentar / },
    )) {
      expect(button).toBeDisabled();
    }
    expect(loadCharacter('a')?.classes[0].skills[0].level).toBe(5);
  });

  it('keeps the last valid level when the field is emptied', async () => {
    await openEditor();
    const level = identity().getByLabelText('Nv');
    fireEvent.change(level, { target: { value: '' } });
    expect(loadCharacter('a')?.level).toBe(5);
    expect(screen.getByText('Níveis: 0 de 5')).toBeInTheDocument();
    fireEvent.change(level, { target: { value: '12' } });
    expect(loadCharacter('a')?.level).toBe(12);
  });

  it('removes a Class', async () => {
    await openEditor({ classes: [elementalistAt(2)] });
    fireEvent.click(
      screen.getByRole('button', { name: 'Remover Elementalista' }),
    );
    expect(screen.queryByRole('region', { name: 'Elementalista' })).toBeNull();
    expect(loadCharacter('a')?.classes).toEqual([]);
  });
});

describe('Character Builder editor: tabs', () => {
  it('opens Visão geral by default and for an unknown ?aba=', async () => {
    mockApi({ builder: true });
    seed();
    renderAt('/criador-de-personagem/a?aba=desconhecida');
    const tab = await screen.findByRole('tab', { name: 'Visão geral' });
    expect(tab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Visão geral');
    expect(screen.getAllByRole('tab').map((t) => t.textContent)).toEqual([
      'Visão geral',
      'Classes e Poderes',
      'Feitiços',
      'Características',
      'Equipamento',
      'Laços',
    ]);
  });

  it('edits the Traits on Visão geral and sums up the Classes', async () => {
    await openEditor(
      {
        classes: [elementalistAt(2)],
        heroicSkills: [{ slug: 'pv-extras', name: 'PV Extras' }],
      },
      '',
    );
    const overview = within(screen.getByRole('tabpanel'));
    fireEvent.change(overview.getByLabelText('Identidade'), {
      target: { value: 'Maga errante' },
    });
    fireEvent.change(overview.getByLabelText('Tema'), {
      target: { value: 'Esperança' },
    });
    fireEvent.change(overview.getByLabelText('Origem'), {
      target: { value: 'Vale Cinzento' },
    });
    expect(loadCharacter('a')).toMatchObject({
      identity: 'Maga errante',
      theme: 'Esperança',
      origin: 'Vale Cinzento',
    });
    expect(
      overview.getByRole('link', { name: 'Poderes Heroicos: 1' }),
    ).toBeInTheDocument();
    fireEvent.click(
      overview.getByRole('link', { name: 'Classes: Elementalista 2' }),
    );
    expect(
      screen.getByRole('tab', { name: 'Classes e Poderes' }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Classes' }),
    ).toBeInTheDocument();
  });

  it.each([
    ['Classes: nenhuma', 'Classes e Poderes'],
    ['Poderes Heroicos: 0', 'Classes e Poderes'],
    ['Feitiços: 0', 'Feitiços'],
    ['Equipamento: 0 itens', 'Equipamento'],
    ['Laços: 0 de 6', 'Laços'],
  ])(
    'moves focus to the tab after the summary link "%s"',
    async (link, tab) => {
      await openEditor({}, '');
      const summary = screen.getByRole('link', { name: link });
      summary.focus();
      fireEvent.click(summary);
      const selected = screen.getByRole('tab', { name: tab });
      expect(selected).toHaveAttribute('aria-selected', 'true');
      expect(document.activeElement).toBe(selected);
    },
  );

  it('shows the Laços form on ?aba=lacos and saves a new Laço', async () => {
    await openEditor({}, '?aba=lacos');
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Laços');
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar laço' }));
    fireEvent.change(screen.getByLabelText('Laço 1'), {
      target: { value: 'Mestra Ilse' },
    });
    expect(loadCharacter('a')?.bonds).toEqual([
      { name: 'Mestra Ilse', emotions: [] },
    ]);
  });
});

describe('Character Builder editor: layout', () => {
  it('puts Copiar Markdown and Exportar arquivo in the header, before the cards', async () => {
    await openEditor();
    const first = screen.getByRole('region', { name: 'Personagem' });
    for (const name of ['Copiar Markdown', 'Exportar arquivo']) {
      const button = screen.getByRole('button', { name });
      expect(
        button.compareDocumentPosition(first) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
    expect(
      screen
        .getByRole('heading', { level: 1, name: 'Lyra' })
        .compareDocumentPosition(
          screen.getByRole('button', { name: 'Copiar Markdown' }),
        ) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('stacks the three cards in one column', async () => {
    await openEditor();
    const regions = ['Personagem', 'Atributos', 'Afinidades'].map((name) =>
      screen.getByRole('region', { name }),
    );
    // The first one sits in the wrapper the phone strip watches.
    const column = regions[1].parentElement!;
    expect(regions[0].parentElement!.parentElement).toBe(column);
    expect(regions[2].parentElement).toBe(column);
    expect(column.className).not.toMatch(/grid-cols-[23]/);
  });

  it('shows the three cards and no side panel', async () => {
    await openEditor();
    for (const name of ['Personagem', 'Atributos', 'Afinidades']) {
      expect(screen.getByRole('region', { name })).toBeInTheDocument();
    }
    expect(screen.queryByLabelText('Ficha do personagem')).toBeNull();
    expect(
      screen.queryByRole('complementary', { name: 'Ficha do personagem' }),
    ).toBeNull();
  });

  it('has no pinned strip without IntersectionObserver', async () => {
    vi.stubGlobal('IntersectionObserver', undefined);
    await openEditor();
    expect(screen.queryByText(/^Nv 5 · PV/)).toBeNull();
  });

  it('pins a strip of the numbers once Card 1 scrolls away', async () => {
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
    vi.stubGlobal('IntersectionObserver', ScrolledPast);
    await openEditor();
    const strip = await screen.findByText(/^Nv 5 · PV/);
    expect(strip).toHaveTextContent('Nv 5 · PV 45/45 · PM 45/45 · PI 6/6');
    expect(strip.closest('.lg\\:hidden')).not.toBeNull();
  });

  it('pads the scroll for the strip only while it shows', async () => {
    let scrollPast: (past: boolean) => void = () => {};
    class Controlled {
      constructor(callback: IntersectionObserverCallback) {
        scrollPast = (past) =>
          callback(
            [
              {
                isIntersecting: !past,
                boundingClientRect: {
                  top: past ? -300 : 0,
                } as DOMRectReadOnly,
              } as IntersectionObserverEntry,
            ],
            this as unknown as IntersectionObserver,
          );
      }
      observe() {}
      unobserve() {}
      disconnect() {}
      takeRecords() {
        return [];
      }
    }
    vi.stubGlobal('IntersectionObserver', Controlled);
    const view = await openEditor();
    const root = document.documentElement;
    expect(root).not.toHaveAttribute('data-pinned-strip');
    act(() => scrollPast(true));
    expect(root).toHaveAttribute('data-pinned-strip');
    act(() => scrollPast(false));
    expect(root).not.toHaveAttribute('data-pinned-strip');
    act(() => scrollPast(true));
    view.unmount();
    expect(root).not.toHaveAttribute('data-pinned-strip');
  });
});

describe('Character Builder editor: Heroic Skills', () => {
  it('hides the list until a Class is mastered', async () => {
    await openEditor({ classes: [elementalistAt(5)] });
    expect(
      screen.getByText(
        'Domine uma classe (nível 10) para escolher um Poder Heroico.',
      ),
    ).toBeInTheDocument();
    expect(screen.queryByLabelText('Filtrar Poderes Heroicos')).toBeNull();
  });

  it('offers only the Heroic Skills the character can add', async () => {
    await openEditor({ level: 10, classes: [elementalistAt(10)] });
    expect(card('Elementalista').getByText('Dominada')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Poderes Heroicos (0 de 1)',
      }),
    ).toBeInTheDocument();
    // Feitiço Poderoso also requires the Spell Raio, which is not picked.
    expect(
      screen.queryByRole('button', { name: 'Adicionar Feitiço Poderoso' }),
    ).toBeNull();
    expect(screen.queryByText(/Também exige: Raio/)).toBeNull();
    fireEvent.click(
      screen.getByRole('button', { name: 'Adicionar PV Extras' }),
    );
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Poderes Heroicos (1 de 1)',
      }),
    ).toBeInTheDocument();
    expect(loadCharacter('a')?.heroicSkills).toEqual([
      { slug: 'pv-extras', name: 'PV Extras' },
    ]);
    // The budget is spent, so nothing is offered any more.
    expect(
      screen.queryByRole('button', { name: 'Adicionar PV Extras' }),
    ).toBeNull();
    expect(
      screen.getByText(/Nenhum Poder Heroico disponível agora/),
    ).toBeInTheDocument();
  });

  it('offers none when the level drops below the assigned levels', async () => {
    await openEditor({ level: 10, classes: [elementalistAt(10)] });
    fireEvent.change(identity().getByLabelText('Nv'), {
      target: { value: '8' },
    });
    expect(screen.getByText('Remova 2 níveis')).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Adicionar PV Extras' }),
    ).toBeNull();
  });

  it('filters the Heroic Skills by name', async () => {
    await openEditor({ level: 10, classes: [elementalistAt(10)] });
    fireEvent.change(screen.getByLabelText('Filtrar Poderes Heroicos'), {
      target: { value: 'feitico' },
    });
    expect(
      screen.queryByRole('button', { name: 'Adicionar PV Extras' }),
    ).toBeNull();
    expect(
      screen.getByText('Nenhum Poder Heroico com esse nome.'),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('Filtrar Poderes Heroicos'), {
      target: { value: 'pv' },
    });
    expect(
      screen.getByRole('button', { name: 'Adicionar PV Extras' }),
    ).toBeInTheDocument();
  });

  it('shows what a Heroic Skill gives, offered or taken', async () => {
    const PHRASE = 'Aumenta permanentemente seus PV máximos em 10.';
    await openEditor({ level: 10, classes: [elementalistAt(10)] });
    const offered = screen.getByRole('link', { name: 'PV Extras' });
    expect(offered).toHaveAccessibleDescription(PHRASE);
    fireEvent.pointerEnter(offered.parentElement!, { pointerType: 'mouse' });
    expect(screen.getByRole('tooltip')).toHaveTextContent(PHRASE);
    fireEvent.pointerLeave(offered.parentElement!);
    fireEvent.click(
      screen.getByRole('button', { name: 'Adicionar PV Extras' }),
    );
    expect(
      screen.getByRole('link', { name: 'PV Extras' }),
    ).toHaveAccessibleDescription(PHRASE);
  });

  it('flags a taken Heroic Skill whose requirement is no longer met', async () => {
    await openEditor({
      level: 10,
      classes: [elementalistAt(10)],
      heroicSkills: [{ slug: 'feitico-poderoso', name: 'Feitiço Poderoso' }],
    });
    expect(screen.getByText('Requisito não cumprido')).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Remover Feitiço Poderoso' }),
    );
    expect(loadCharacter('a')?.heroicSkills).toEqual([]);
  });
});

describe('Character Builder editor: entries the data no longer has', () => {
  it('shows a missing Class by its saved name and removes it', async () => {
    await openEditor({
      classes: [
        {
          slug: 'classe-apagada',
          name: 'Classe Apagada',
          benefit: null,
          skills: [{ slug: 'poder-x', name: 'Poder X', level: 1 }],
        },
      ],
    });
    expect(
      screen.getByText('Entrada não encontrada: Classe Apagada'),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Remover Classe Apagada' }),
    );
    expect(screen.queryByText(/Classe Apagada/)).toBeNull();
    expect(loadCharacter('a')?.classes).toEqual([]);
  });

  it('shows a missing Skill and a missing Heroic Skill and removes them', async () => {
    await openEditor({
      level: 12,
      classes: [
        {
          ...elementalistAt(10),
          skills: [
            ...elementalistAt(10).skills,
            { slug: 'poder-sumido', name: 'Poder Sumido', level: 2 },
          ],
        },
      ],
      heroicSkills: [{ slug: 'heroico-sumido', name: 'Heroico Sumido' }],
    });
    expect(
      screen.getByText('Entrada não encontrada: Poder Sumido'),
    ).toBeInTheDocument();
    expect(
      screen.getByText('Entrada não encontrada: Heroico Sumido'),
    ).toBeInTheDocument();
    fireEvent.click(
      screen.getByRole('button', { name: 'Remover Poder Sumido' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Remover Heroico Sumido' }),
    );
    const saved = loadCharacter('a');
    expect(saved?.classes[0].skills.map((s) => s.slug)).toEqual([
      'magia-elemental',
    ]);
    expect(saved?.heroicSkills).toEqual([]);
  });
});

describe('Character Builder editor: cards and header', () => {
  it('saves every change, so the page shows it again after a reload', async () => {
    const view = await openEditor();
    fireEvent.change(identity().getByLabelText('Nome'), {
      target: { value: 'Lyra Vento' },
    });
    expect(
      screen.getByRole('heading', { level: 1, name: 'Lyra Vento' }),
    ).toBeInTheDocument();
    expect(loadCharacter('a')?.updatedAt).not.toBe('2026-01-01T00:00:00.000Z');
    view.unmount();
    renderAt('/criador-de-personagem/a');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lyra Vento' }),
    ).toBeInTheDocument();
  });

  it('says so when the browser does not save, and keeps editing', async () => {
    await openEditor();
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    fireEvent.change(identity().getByLabelText('Nome'), {
      target: { value: 'Lyra Vento' },
    });
    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Não foi possível salvar neste navegador',
    );
    expect(
      screen.getByRole('heading', { level: 1, name: 'Lyra Vento' }),
    ).toBeInTheDocument();
  });

  it('applies the PV or PM choice of a Class that offers both', async () => {
    await openEditor({
      classes: [
        {
          slug: 'dancarino',
          name: 'Dançarino',
          benefit: null,
          skills: [{ slug: 'danca', name: 'Dança', level: 1 }],
        },
      ],
    });
    expect(stat('PV')).toBe('45');
    expect(stat('PM')).toBe('45');
    const choice = within(
      identity().getByRole('group', { name: 'Dançarino: +5 PV ou PM' }),
    );
    fireEvent.click(choice.getByRole('radio', { name: '+5 PM' }));
    expect(stat('PM')).toBe('50');
    expect(loadCharacter('a')?.classes[0].benefit).toBe('mp');
  });

  it('warns about a base set of Attributes the rules do not allow', async () => {
    await openEditor();
    const attributes = card('Atributos');
    fireEvent.change(attributes.getByLabelText('DES: dado básico'), {
      target: { value: '10' },
    });
    expect(
      attributes.getByText(/Os dados não combinam com o nível\./),
    ).toBeInTheDocument();
    expect(stat('Defesa')).toBe('10');
  });

  it('adds a manual adjustment to a number', async () => {
    await openEditor({}, '');
    fireEvent.click(screen.getByRole('button', { name: 'Adicionar ajuste' }));
    fireEvent.change(screen.getByLabelText('Valor do ajuste 1'), {
      target: { value: '3' },
    });
    expect(stat('PV')).toBe('48');
  });

  it('keeps up to six Bonds, with one emotion of each pair', async () => {
    await openEditor({}, '?aba=lacos');
    const add = screen.getByRole('button', { name: 'Adicionar laço' });
    for (let i = 0; i < 6; i++) fireEvent.click(add);
    expect(add).toBeDisabled();
    fireEvent.change(screen.getByLabelText('Laço 1'), {
      target: { value: 'Mestra Ilse' },
    });
    const pair = within(
      screen.getByRole('radiogroup', {
        name: 'Laço 1: Admiração ou Inferioridade',
      }),
    );
    fireEvent.click(pair.getByRole('radio', { name: 'Admiração' }));
    expect(loadCharacter('a')?.bonds[0]).toEqual({
      name: 'Mestra Ilse',
      emotions: ['admiracao'],
    });
    fireEvent.click(pair.getByRole('radio', { name: 'Nenhuma' }));
    expect(loadCharacter('a')?.bonds[0].emotions).toEqual([]);
  });

  it('copies the sheet as Markdown', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined);
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    });
    await openEditor();
    fireEvent.click(screen.getByRole('button', { name: 'Copiar Markdown' }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(String(writeText.mock.calls[0][0])).toMatch(/^# Lyra/);
  });

  it('exports the character as a JSON file named after it', async () => {
    // jsdom has no object URLs.
    const createObjectURL = vi.fn(() => 'blob:x');
    Object.assign(URL, { createObjectURL, revokeObjectURL: vi.fn() });
    let download = '';
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function (
      this: HTMLAnchorElement,
    ) {
      download = this.download;
    });
    await openEditor({ name: 'Lyra Vento' });
    fireEvent.click(screen.getByRole('button', { name: 'Exportar arquivo' }));
    expect(createObjectURL).toHaveBeenCalledWith(expect.any(Blob));
    expect(download).toBe('lyra-vento.json');
  });
});

describe('Character Builder editor: another tab', () => {
  /** What the browser fires in this tab when another one writes storage. */
  const otherTabWrote = (key: string | null = STORAGE_KEY) =>
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key }));
    });

  it('reloads the character when another tab saves a newer copy', async () => {
    await openEditor();
    saveCharacter({
      ...loadCharacter('a')!,
      name: 'Lyra da Outra Aba',
      updatedAt: '2099-01-01T00:00:00.000Z',
    });
    otherTabWrote();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Lyra da Outra Aba' }),
    ).toBeInTheDocument();
    fireEvent.change(identity().getByLabelText('Pronomes'), {
      target: { value: 'ela' },
    });
    expect(loadCharacter('a')).toMatchObject({
      name: 'Lyra da Outra Aba',
      pronouns: 'ela',
    });
  });

  it('ignores a write that does not make this character newer', async () => {
    await openEditor();
    saveCharacter({ ...loadCharacter('a')!, name: 'Velha' });
    otherTabWrote('outra-chave');
    otherTabWrote();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Lyra' }),
    ).toBeInTheDocument();
  });

  it('stops saving once another tab deletes the character', async () => {
    await openEditor();
    deleteCharacter('a');
    otherTabWrote();
    expect(screen.getByRole('alert')).toHaveTextContent(
      'Este personagem foi excluído em outra aba',
    );
    fireEvent.change(identity().getByLabelText('Nome'), {
      target: { value: 'Lyra Vento' },
    });
    expect(loadCharacter('a')).toBeNull();
  });
});

describe('Character editor: a record this build cannot read', () => {
  it('does not call it deleted and keeps saving', async () => {
    await openEditor();
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    all.a.features = [
      { id: 'f', kind: 'kind-from-a-newer-build', name: 'x', slug: null },
    ];
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    act(() => {
      window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
    });
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });
});

describe('Character editor: at least 2 Classes', () => {
  const warning = () => screen.queryByText(/Escolha pelo menos 2 classes/);
  const hint = () => screen.queryByText(/remova um nível de um Poder/i);

  it('warns until a second Class is chosen', async () => {
    await openEditor();
    expect(warning()).toBeInTheDocument();
    addClass('elementalista');
    expect(warning()).toBeInTheDocument();
    addClass('quimerista');
    expect(warning()).not.toBeInTheDocument();
  });

  it('says how to make room when one Class holds every level', async () => {
    await openEditor({ classes: [elementalistAt(5)] });
    expect(warning()).toBeInTheDocument();
    expect(hint()).toBeInTheDocument();
  });

  it('does not ask for room while a level is free', async () => {
    await openEditor({ classes: [elementalistAt(2)] });
    expect(warning()).toBeInTheDocument();
    expect(hint()).not.toBeInTheDocument();
  });

  it('warns on the Visão geral tab too', async () => {
    await openEditor({ classes: [elementalistAt(2)] }, '');
    expect(warning()).toBeInTheDocument();
  });
});

describe('Character editor: current PV and PM when the level changes', () => {
  it('rises them by the levels gained, however the number is typed', async () => {
    await openEditor({ level: 7, current: { pv: 2, pm: 30, pi: null } });
    const level = identity().getByLabelText('Nv');
    fireEvent.focus(level);
    fireEvent.change(level, { target: { value: '1' } });
    fireEvent.change(level, { target: { value: '12' } });
    fireEvent.blur(level);
    expect(identity().getByLabelText('PV atual')).toHaveValue(7);
    expect(identity().getByLabelText('PM atual')).toHaveValue(35);
  });
});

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
import {
  chooseClass,
  findPinnedToolbar,
  openAdjust,
  playLegend,
} from '../../test/editor';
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
  // The header is there at once; the numbers come with the entry index.
  await waitFor(() =>
    expect(screen.getByRole('region', { name: 'Personagem' })).not.toHaveAttribute(
      'aria-busy',
      'true',
    ),
  );
  return view;
}

const card = (name: string) => within(screen.getByRole('region', { name }));

/** The sheet header: the name, the mode switch, the vitals. */
const header = () => card('Personagem');

const openTab = (name: string) =>
  fireEvent.click(screen.getByRole('tab', { name }));

/** Opens Visão geral: the Traços and the Class benefits. */
const overview = () => {
  openTab('Visão geral');
  return within(screen.getByRole('tabpanel'));
};

/** Types `value` in the Nv field of the header, then opens Classes e Poderes. */
const setLevel = (value: string) => {
  fireEvent.change(header().getByLabelText('Nv'), { target: { value } });
  openTab('Classes e Poderes');
};

/** The Exportar panel of the header, opened. */
const openExport = () => {
  const toggle = screen.getByRole('button', { name: 'Exportar' });
  if (toggle.getAttribute('aria-expanded') !== 'true') fireEvent.click(toggle);
  return toggle;
};

/** A maximum in the header ("PV" → "45" from "/ 45" or the chip), or a derived number. */
const stat = (label: string) => {
  const vital = header().queryByRole('group', { name: label });
  if (vital) return within(vital).getByText(/^\/ /).textContent?.slice(2);
  return header().getByRole('definition', { name: label }).textContent;
};

const CLASS_NAMES: Record<string, string> = {
  dancarino: 'Dançarino',
  elementalista: 'Elementalista',
  quimerista: 'Quimerista',
};

const pickClass = (slug: string) => chooseClass(CLASS_NAMES[slug]);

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

  it('shows the choice on the Class and changes it there and on Visão geral', async () => {
    await openEditor({
      classes: [
        { slug: 'dancarino', name: 'Dançarino', benefit: 'mp', skills: [] },
      ],
    });
    const onClass = () => card('Dançarino');
    const onOverview = () =>
      within(
        overview().getByRole('group', { name: 'Dançarino: +5 PV ou PM' }),
      );
    expect(radio(onClass(), '+5 PM')).toBeChecked();
    expect(radio(onOverview(), '+5 PM')).toBeChecked();

    openTab('Classes e Poderes');
    fireEvent.click(radio(onClass(), '+5 PV'));
    expect(stat('PV')).toBe('50');
    expect(stat('PM')).toBe('45');
    expect(radio(onOverview(), '+5 PV')).toBeChecked();

    fireEvent.click(radio(onOverview(), '+5 PM'));
    openTab('Classes e Poderes');
    expect(radio(onClass(), '+5 PM')).toBeChecked();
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
    expect(overview().getByText('Escolha pendente.')).toBeInTheDocument();
    fireEvent.click(radio(overview(), '+5 PV'));
    expect(screen.queryByText('Escolha pendente.')).toBeNull();
    expect(stat('PV')).toBe('50');
  });
});

describe('Character Builder editor: Classes and Skills', () => {
  it('adds a Class, raises a Skill and counts the levels and the benefit', async () => {
    await openEditor();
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

  it('shows what a Skill gives as text, and as a tooltip on hover and focus', async () => {
    const SUMMARY = 'Aprende um feitiço de Elementalista.';
    await openEditor({ classes: [elementalistAt(1)] });
    const link = card('Elementalista').getByRole('link', {
      name: 'Magia Elemental',
    });
    // Visible with no hover, inside the row, and the link is not described
    // by it a second time.
    const row = link.closest('li')!;
    expect(within(row).getByText(SUMMARY, { selector: 'p' })).toBeVisible();
    expect(link).not.toHaveAttribute('aria-describedby');
    const tip = within(row).getByRole('tooltip', { hidden: true });
    expect(tip).toHaveAttribute('aria-hidden', 'true');
    expect(tip).toHaveAttribute('hidden');
    fireEvent.pointerEnter(link.parentElement!, { pointerType: 'mouse' });
    expect(tip).not.toHaveAttribute('hidden');
    expect(tip).toHaveTextContent(`Magia Elemental${SUMMARY}`);
    fireEvent.pointerLeave(link.parentElement!);
    expect(tip).toHaveAttribute('hidden');
    act(() => link.focus());
    expect(tip).not.toHaveAttribute('hidden');
  });

  it('keeps the NP buttons on the name line and the summary under them', async () => {
    await openEditor({ classes: [elementalistAt(1)] });
    const cls = card('Elementalista');
    const row = cls
      .getByRole('link', { name: 'Magia Elemental' })
      .closest('li')!;
    const line = cls
      .getByRole('button', { name: 'Aumentar Magia Elemental' })
      .closest('li > div')!;
    expect(line).toContainElement(
      cls.getByRole('button', { name: 'Diminuir Magia Elemental' }),
    );
    expect(line).toContainElement(
      cls.getByRole('link', { name: 'Magia Elemental' }),
    );
    const summary = within(row).getByText(
      'Aprende um feitiço de Elementalista.',
      { selector: 'p' },
    );
    expect(line).not.toContainElement(summary);
    expect(summary).toHaveClass('line-clamp-2');
    expect(within(row).getByText('Texto completo')).toBeInTheDocument();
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
    fireEvent.focus(screen.getByLabelText('Classe'));
    expect(
      screen.getByRole('option', { name: /^Elementalista/ }),
    ).toHaveAttribute('aria-disabled', 'true');
    expect(
      screen.getByRole('option', { name: 'Dançarino' }),
    ).not.toHaveAttribute('aria-disabled');
  });

  it('filters the Classes by name as you type', async () => {
    await openEditor();
    fireEvent.change(screen.getByLabelText('Classe'), {
      target: { value: 'danc' },
    });
    expect(
      within(screen.getByRole('listbox', { name: 'Classes' }))
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual([
      'Dançarino',
    ]);
  });

  it('warns when the level drops below the assigned levels and disables every +', async () => {
    await openEditor({ classes: [elementalistAt(5)] });
    setLevel('3');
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
    await openEditor({}, '?aba=geral');
    const level = header().getByLabelText('Nv');
    fireEvent.change(level, { target: { value: '' } });
    expect(loadCharacter('a')?.level).toBe(5);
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
  const labels = () => screen.getAllByRole('tab').map((t) => t.textContent);

  it('opens Visão geral for a character with a Class, also for an unknown ?aba=', async () => {
    mockApi({ builder: true });
    seed({ classes: [elementalistAt(1)] });
    renderAt('/criador-de-personagem/a?aba=desconhecida');
    const tab = await screen.findByRole('tab', { name: 'Visão geral' });
    expect(tab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Visão geral');
    expect(labels()).toEqual([
      'Visão geral',
      'Classes e Poderes',
      'Feitiços',
      'Características',
      'Equipamento',
      'Laços',
    ]);
  });

  it('opens Classes e Poderes for a character with no Class', async () => {
    mockApi({ builder: true });
    seed();
    renderAt('/criador-de-personagem/a');
    const tab = await screen.findByRole('tab', { name: 'Classes e Poderes' });
    expect(tab).toHaveAttribute('aria-selected', 'true');
  });

  it('shows the tabs of Jogar: Mesa, Poderes, Feitiços, Equipamento, Laços', async () => {
    mockApi({ builder: true });
    seed({ classes: [elementalistAt(1)] });
    renderAt('/criador-de-personagem/a?modo=jogar');
    await screen.findByRole('tab', { name: 'Mesa' });
    expect(labels()).toEqual([
      'Mesa',
      'Poderes',
      'Feitiços',
      'Equipamento',
      'Laços',
    ]);
    expect(screen.getByRole('tab', { name: 'Mesa' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('opens Jogar on Poderes for ?aba=poderes alone, and lists what is held', async () => {
    mockApi({ builder: true });
    seed({ classes: [elementalistAt(2)] });
    renderAt('/criador-de-personagem/a?aba=poderes');
    const tab = await screen.findByRole('tab', { name: 'Poderes' });
    expect(tab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('radio', { name: 'Jogar' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    const panel = within(screen.getByRole('tabpanel'));
    expect(await panel.findByRole('link', { name: 'Magia Elemental' })).toBeInTheDocument();
    expect(panel.getByLabelText(/^NP 2 de /)).toBeInTheDocument();
    // Montar has no Poderes tab: it opens on its own default.
    fireEvent.click(screen.getByRole('radio', { name: 'Montar' }));
    expect(screen.getByRole('tab', { name: 'Visão geral' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('falls back to the default tab of the mode for a tab it does not have', async () => {
    mockApi({ builder: true });
    seed({ classes: [elementalistAt(1)] });
    renderAt('/criador-de-personagem/a?modo=jogar&aba=classes');
    expect(
      await screen.findByRole('tab', { name: 'Mesa' }),
    ).toHaveAttribute('aria-selected', 'true');
  });

  it('moves between the tabs with the arrow keys, wrapping', async () => {
    await openEditor({ classes: [elementalistAt(1)] }, '?aba=lacos');
    const last = screen.getByRole('tab', { name: 'Laços' });
    last.focus();
    fireEvent.keyDown(last, { key: 'ArrowRight' });
    const first = screen.getByRole('tab', { name: 'Visão geral' });
    expect(first).toHaveAttribute('aria-selected', 'true');
    expect(document.activeElement).toBe(first);
    fireEvent.keyDown(first, { key: 'ArrowLeft' });
    expect(screen.getByRole('tab', { name: 'Laços' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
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
      overview.getByRole('link', { name: /Poderes Heroicos: 1 de 0/ }),
    ).toBeInTheDocument();
    fireEvent.click(
      overview.getByRole('link', { name: /Classes: 1 de 2 \(Elementalista 2\)/ }),
    );
    expect(
      screen.getByRole('tab', { name: 'Classes e Poderes' }),
    ).toHaveAttribute('aria-selected', 'true');
    expect(
      screen.getByRole('heading', { level: 2, name: 'Classes' }),
    ).toBeInTheDocument();
  });

  it.each([
    ['Classes: 0 de 2', 'Classes e Poderes'],
    ['Níveis em Poderes: 0 de 5', 'Classes e Poderes'],
    ['Características: 0 características', 'Características'],
    ['Equipamento: nenhum item', 'Equipamento'],
    ['Laços: 0 de 6', 'Laços'],
  ])(
    'moves focus to the tab after the summary link "%s"',
    async (link, tab) => {
      await openEditor({}, '?aba=geral');
      const summary = screen.getByRole('link', { name: new RegExp(link) });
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

describe('Character Builder editor: what each tab is for', () => {
  const purposeOf = (tab: string) => {
    const panel = screen.getByRole('tabpanel');
    const id = panel.getAttribute('aria-describedby');
    expect(id).toBe(`proposito-${tab}`);
    return document.getElementById(id!)!;
  };

  it('describes the open tab by one line outside the panel, in both modes', async () => {
    await openEditor({ classes: [elementalistAt(1)] }, '?modo=montar');
    expect(purposeOf('geral')).toHaveTextContent(/resumo da ficha/);
    expect(screen.getByRole('tabpanel')).not.toContainElement(purposeOf('geral'));
    openTab('Classes e Poderes');
    expect(purposeOf('classes')).toHaveTextContent(
      'Escolha as classes e os níveis dos Poderes; os níveis somam o nível do personagem.',
    );
    openTab('Laços');
    expect(purposeOf('lacos')).toHaveTextContent(/^Até 6 Laços;/);
    fireEvent.click(screen.getByRole('radio', { name: 'Jogar' }));
    // Laços is in both modes, so the Reader stays on it.
    expect(purposeOf('lacos')).toHaveTextContent(/^Até 6 Laços;/);
    openTab('Mesa');
    expect(purposeOf('mesa')).toHaveTextContent(/O que muda durante o jogo/);
    openTab('Poderes');
    expect(purposeOf('poderes')).toHaveTextContent(/Só para ler à mesa/);
  });

  it('follows the Laços maximum of Valores iniciais', async () => {
    await openEditor(
      {
        classes: [elementalistAt(1)],
        initial: { pv: 0, pm: 0, pi: 0, bonds: 4 },
      },
      '?aba=lacos',
    );
    expect(purposeOf('lacos')).toHaveTextContent(/^Até 4 Laços;/);
  });

  it('links the guide with the book page on Montar tabs, once, and not in Jogar', async () => {
    await openEditor({ classes: [elementalistAt(1)] }, '?modo=montar');
    const link = await screen.findByRole('link', {
      name: 'Guia Criar um personagem (p. 154 do livro)',
    });
    expect(link).toHaveAttribute('href', '/guias/criar-um-personagem');
    openTab('Equipamento');
    expect(screen.getAllByRole('link', { name: /Guia Criar um personagem/ })).toHaveLength(1);
    fireEvent.click(screen.getByRole('radio', { name: 'Jogar' }));
    expect(screen.queryByRole('link', { name: /Guia Criar um personagem/ })).toBeNull();
  });

  it('leaves the guide to the first-run link on Classes, so it is not offered twice', async () => {
    await openEditor({}, '');
    expect(screen.getAllByRole('link', { name: /guia Criar um personagem/i })).toHaveLength(1);
  });
});

describe('Character Builder editor: layout', () => {
  it('puts the name, the mode switch and Exportar in the header, before the tabs', async () => {
    await openEditor({ classes: [elementalistAt(1)] });
    const tabs = screen.getByRole('tablist', { name: 'Partes da ficha' });
    const inHeader = [
      header().getByRole('heading', { level: 1, name: 'Lyra' }),
      header().getByRole('radiogroup', { name: 'Modo da ficha' }),
      header().getByRole('button', { name: 'Exportar' }),
      header().getByRole('link', { name: '← Meus personagens' }),
    ];
    for (const el of inHeader) {
      expect(
        el.compareDocumentPosition(tabs) & Node.DOCUMENT_POSITION_FOLLOWING,
      ).toBeTruthy();
    }
  });

  it('holds the name, the pronouns and the level as fields in the header, on every tab', async () => {
    await openEditor({ name: 'Lyra', pronouns: 'ela', level: 7 }, '?aba=equipamento');
    expect(header().getByLabelText('Nome')).toHaveValue('Lyra');
    expect(header().getByLabelText('Pronomes')).toHaveValue('ela');
    expect(header().getByLabelText('Nv')).toHaveValue(7);
    expect(
      header().getByRole('heading', { level: 1, name: 'Lyra' }),
    ).toBeInTheDocument();
  });

  it('has no name, pronouns or level fields in the header in Jogar: the name is the title and the level is read', async () => {
    await openEditor(
      { name: 'Lyra', pronouns: 'ela', level: 7, classes: [elementalistAt(1)] },
      '?modo=jogar&aba=mesa',
    );
    for (const name of ['Nome', 'Pronomes', 'Nv'])
      expect(header().queryByLabelText(name)).toBeNull();
    expect(
      header().getByRole('heading', { level: 1, name: 'Lyra' }),
    ).toBeInTheDocument();
    expect(header().getByText('Nv').parentElement).toHaveTextContent('Nv 7');
  });

  it('folds the base dice behind a closed "Dados básicos" disclosure in Jogar', async () => {
    await openEditor({ classes: [elementalistAt(1)] }, '?modo=jogar&aba=mesa');
    const toggle = header().getByRole('button', { name: 'Dados básicos' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(header().queryByRole('list', { name: 'Atributos' })).toBeNull();
    // Defesa and the rest stay on show beside it.
    expect(stat('Defesa')).toBe('8');
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveAttribute(
      'aria-controls',
      header().getByRole('list', { name: 'Atributos' }).id,
    );
    expect(header().getByLabelText('DES: dado básico')).toBeInTheDocument();
    fireEvent.click(toggle);
    expect(header().queryByRole('list', { name: 'Atributos' })).toBeNull();
  });

  it('keeps the base dice open in Montar, with no disclosure', async () => {
    await openEditor({}, '?modo=montar&aba=geral');
    expect(header().queryByRole('button', { name: 'Dados básicos' })).toBeNull();
    expect(header().getByRole('list', { name: 'Atributos' })).toBeInTheDocument();
    expect(header().getByLabelText('Nome')).toBeInTheDocument();
  });

  it('keeps the numbers in the header and out of the cards that are gone', async () => {
    await openEditor({}, '?aba=geral');
    expect(stat('PV')).toBe('45');
    expect(stat('Defesa')).toBe('8');
    expect(header().getByRole('list', { name: 'Atributos' })).toBeInTheDocument();
    for (const name of ['Estado', 'Afinidades'])
      expect(screen.queryByRole('region', { name })).toBeNull();
    expect(screen.queryByRole('region', { name: 'Ficha do personagem' })).toBeNull();
    expect(
      screen.queryByRole('complementary', { name: 'Ficha do personagem' }),
    ).toBeNull();
  });

  it('keeps the name, the level and the dice out of Visão geral: they are in the header', async () => {
    await openEditor({}, '?aba=geral');
    const panel = within(screen.getByRole('tabpanel'));
    for (const name of ['Nome', 'Pronomes', 'Nv'])
      expect(panel.queryByLabelText(name)).toBeNull();
    expect(panel.queryByRole('combobox', { name: /dado básico/ })).toBeNull();
    expect(header().getByLabelText('Nome')).toBeInTheDocument();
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
    let observing = false;
    class Controlled {
      constructor(callback: IntersectionObserverCallback) {
        observing = true;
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
    // The observer is made by an effect: wait for it before driving it.
    await waitFor(() => expect(observing).toBe(true));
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
      screen.getByRole('heading', {
        level: 2,
        name: 'Poderes Heroicos (nenhum ainda)',
      }),
    ).toBeInTheDocument();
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
    setLevel('8');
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

  it('shows what a Heroic Skill gives as text, offered or taken', async () => {
    const PHRASE = 'Aumenta permanentemente seus PV máximos em 10.';
    await openEditor({ level: 10, classes: [elementalistAt(10)] });
    const offered = screen.getByRole('link', { name: 'PV Extras' });
    const offeredRow = offered.closest('li')!;
    expect(
      within(offeredRow).getByText(PHRASE, { selector: 'p' }),
    ).toBeVisible();
    expect(offered).not.toHaveAttribute('aria-describedby');
    // The Adicionar button is on the name's line, not under the summary.
    expect(
      within(offeredRow).getByRole('button', { name: 'Adicionar PV Extras' })
        .parentElement,
    ).toBe(offered.closest('li > div'));
    expect(within(offeredRow).getByText('Texto completo')).toBeInTheDocument();
    fireEvent.pointerEnter(offered.parentElement!, { pointerType: 'mouse' });
    expect(
      within(offeredRow).getByRole('tooltip', { hidden: true }),
    ).toHaveTextContent(PHRASE);
    fireEvent.pointerLeave(offered.parentElement!);
    fireEvent.click(
      screen.getByRole('button', { name: 'Adicionar PV Extras' }),
    );
    const taken = screen
      .getByRole('link', { name: 'PV Extras' })
      .closest('li')!;
    expect(within(taken).getByText(PHRASE, { selector: 'p' })).toBeVisible();
    expect(
      within(taken).getByRole('link', { name: 'PV Extras' }),
    ).not.toHaveAttribute('aria-describedby');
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
    expect(screen.queryByText(/Entrada não encontrada/)).toBeNull();
    expect(screen.getByText('Removido: Classe Apagada')).toBeInTheDocument();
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
    const view = await openEditor({}, '?aba=geral');
    fireEvent.change(header().getByLabelText('Nome'), {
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
    await openEditor({}, '?aba=geral');
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    fireEvent.change(header().getByLabelText('Nome'), {
      target: { value: 'Lyra Vento' },
    });
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Não foi possível salvar neste navegador');
    expect(
      within(alert).getByRole('button', { name: 'Exportar arquivo' }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Lyra Vento' }),
    ).toBeInTheDocument();
  });

  it('applies the PV or PM choice of a Class that offers both', async () => {
    await openEditor(
      {
        classes: [
          {
            slug: 'dancarino',
            name: 'Dançarino',
            benefit: null,
            skills: [{ slug: 'danca', name: 'Dança', level: 1 }],
          },
        ],
      },
      '?aba=geral',
    );
    expect(stat('PV')).toBe('45');
    expect(stat('PM')).toBe('45');
    const choice = within(
      overview().getByRole('group', { name: 'Dançarino: +5 PV ou PM' }),
    );
    fireEvent.click(choice.getByRole('radio', { name: '+5 PM' }));
    expect(stat('PM')).toBe('50');
    expect(loadCharacter('a')?.classes[0].benefit).toBe('mp');
  });

  it('warns about a base set of Attributes the rules do not allow', async () => {
    await openEditor({}, '?aba=geral');
    const attributes = header();
    fireEvent.change(attributes.getByLabelText('DES: dado básico'), {
      target: { value: '10' },
    });
    expect(
      attributes.getByText(/Os dados não combinam com o nível\./),
    ).toBeInTheDocument();
    expect(stat('Defesa')).toBe('10');
  });

  it('adds a manual adjustment to a number', async () => {
    await openEditor({}, '?aba=geral');
    openAdjust('Efeitos dos Poderes');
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
    openExport();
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
    openExport();
    fireEvent.click(screen.getByRole('button', { name: 'Exportar arquivo' }));
    expect(screen.getByText('Arquivo baixado.')).toBeInTheDocument();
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
    await openEditor({}, '?aba=geral');
    saveCharacter({
      ...loadCharacter('a')!,
      name: 'Lyra da Outra Aba',
      updatedAt: '2099-01-01T00:00:00.000Z',
    });
    otherTabWrote();
    expect(
      screen.getByRole('heading', { level: 1, name: 'Lyra da Outra Aba' }),
    ).toBeInTheDocument();
    fireEvent.change(header().getByLabelText('Pronomes'), {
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
    await openEditor({}, '?aba=geral');
    deleteCharacter('a');
    otherTabWrote();
    const alert = screen.getByRole('alert');
    expect(alert).toHaveTextContent('Este personagem foi excluído em outra aba');
    expect(
      within(alert).getByRole('button', { name: 'Exportar arquivo' }),
    ).toBeInTheDocument();
    fireEvent.change(header().getByLabelText('Nome'), {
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
  const cue = () => screen.queryByText(/Classe 1 de 2 no mínimo/);
  const hint = () => screen.queryByText(/remova um nível de um Poder/i);

  it('says nothing until a first Class is chosen, then shows the progress cue until a second', async () => {
    await openEditor();
    expect(cue()).not.toBeInTheDocument();
    expect(screen.queryByText(/Escolha pelo menos/)).not.toBeInTheDocument();
    addClass('elementalista');
    expect(cue()).toBeInTheDocument();
    addClass('quimerista');
    expect(cue()).not.toBeInTheDocument();
  });

  it('says how to make room when one Class holds every level', async () => {
    await openEditor({ classes: [elementalistAt(5)] });
    expect(cue()).toBeInTheDocument();
    expect(hint()).toBeInTheDocument();
  });

  it('does not ask for room while a level is free', async () => {
    await openEditor({ classes: [elementalistAt(2)] });
    expect(cue()).toBeInTheDocument();
    expect(hint()).not.toBeInTheDocument();
  });

  it('shows on the Visão geral tab too, and says nothing there with no Class', async () => {
    await openEditor({ classes: [elementalistAt(2)] }, '?aba=geral');
    expect(cue()).toBeInTheDocument();
  });

  it('is a calm info Notice, not a warning', async () => {
    await openEditor({ classes: [elementalistAt(2)] });
    expect(cue()!.closest('.notice')).toHaveAttribute('data-tone', 'info');
  });

  it('says nothing on Visão geral for a character with no Class', async () => {
    await openEditor({}, '?aba=geral');
    expect(cue()).not.toBeInTheDocument();
    expect(screen.queryByText(/Escolha pelo menos/)).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: 'Pendente. Classes: 0 de 2' }),
    ).toBeInTheDocument();
  });
});

describe('Character editor: current PV and PM when the level changes', () => {
  it('rises them by the levels gained, however the number is typed', async () => {
    await openEditor(
      { level: 7, current: { pv: 2, pm: 30, pi: null } },
      '?aba=geral',
    );
    const level = header().getByLabelText('Nv');
    fireEvent.focus(level);
    fireEvent.change(level, { target: { value: '1' } });
    fireEvent.change(level, { target: { value: '12' } });
    fireEvent.blur(level);
    fireEvent.click(screen.getByRole('radio', { name: 'Jogar' }));
    expect(header().getByLabelText('PV atual')).toHaveValue(7);
    expect(header().getByLabelText('PM atual')).toHaveValue(35);
  });
});

describe('Character Builder editor: Montar and Jogar', () => {
  const radio = (name: 'Montar' | 'Jogar') =>
    screen.getByRole('radio', { name });
  const withClass = { classes: [elementalistAt(1)] };

  it('opens in Montar by default and says which mode is on', async () => {
    await openEditor(withClass, '');
    expect(radio('Montar')).toHaveAttribute('aria-checked', 'true');
    expect(radio('Jogar')).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('radiogroup', { name: 'Modo da ficha' })).toBeInTheDocument();
    // Only the chosen segment is in the tab order.
    expect(radio('Montar')).toHaveAttribute('tabindex', '0');
    expect(radio('Jogar')).toHaveAttribute('tabindex', '-1');
  });

  it('switches with a click: the tabs change, the focus stays, a polite line says the mode', async () => {
    await openEditor(withClass, '');
    radio('Jogar').focus();
    fireEvent.click(radio('Jogar'));
    expect(radio('Jogar')).toHaveAttribute('aria-checked', 'true');
    expect(
      screen.getAllByRole('tab').map((t) => t.textContent),
    ).toEqual(['Mesa', 'Poderes', 'Feitiços', 'Equipamento', 'Laços']);
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Mesa');
    expect(document.activeElement).toBe(radio('Jogar'));
    const status = screen.getAllByRole('status').find((el) => el.textContent === 'Modo Jogar');
    expect(status).toBeInTheDocument();
    fireEvent.click(radio('Montar'));
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Visão geral');
    expect(
      screen.getAllByRole('status').find((el) => el.textContent === 'Modo Montar'),
    ).toBeInTheDocument();
  });

  it('moves and chooses with the arrow keys', async () => {
    await openEditor(withClass, '');
    radio('Montar').focus();
    fireEvent.keyDown(radio('Montar'), { key: 'ArrowRight' });
    expect(radio('Jogar')).toHaveAttribute('aria-checked', 'true');
    expect(document.activeElement).toBe(radio('Jogar'));
    fireEvent.keyDown(radio('Jogar'), { key: 'ArrowRight' });
    expect(radio('Montar')).toHaveAttribute('aria-checked', 'true');
    fireEvent.keyDown(radio('Montar'), { key: 'ArrowLeft' });
    expect(radio('Jogar')).toHaveAttribute('aria-checked', 'true');
  });

  it('keeps Feitiços, Equipamento or Laços when the mode changes', async () => {
    await openEditor(withClass, '?aba=feiticos');
    fireEvent.click(radio('Jogar'));
    expect(screen.getByRole('tab', { name: 'Feitiços' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('reopens in the last mode used for that character, and remembers a switch', async () => {
    localStorage.setItem(
      'codice:personagens:modo:v1',
      JSON.stringify({ a: 'jogar' }),
    );
    await openEditor(withClass, '');
    expect(radio('Jogar')).toHaveAttribute('aria-checked', 'true');
    fireEvent.click(radio('Montar'));
    expect(
      JSON.parse(localStorage.getItem('codice:personagens:modo:v1')!),
    ).toEqual({ a: 'montar' });
    // The character record itself is untouched by the mode.
    expect(JSON.stringify(loadCharacter('a'))).not.toMatch(/jogar|montar/);
  });

  it('opens a character with no Class in Montar, whatever was stored', async () => {
    localStorage.setItem(
      'codice:personagens:modo:v1',
      JSON.stringify({ a: 'jogar' }),
    );
    await openEditor({}, '');
    expect(radio('Montar')).toHaveAttribute('aria-checked', 'true');
  });

  it('ignores an unreadable stored mode', async () => {
    localStorage.setItem('codice:personagens:modo:v1', '{nope');
    await openEditor(withClass, '');
    expect(radio('Montar')).toHaveAttribute('aria-checked', 'true');
  });

  it('shows the maxima in Montar and the editable current values in Jogar', async () => {
    await openEditor(withClass, '');
    expect(header().queryByLabelText('PV atual')).toBeNull();
    expect(stat('PV')).toBe('45');
    fireEvent.click(radio('Jogar'));
    expect(header().getByLabelText('PV atual')).toHaveValue(45);
    expect(stat('PV')).toBe('45');
    expect(stat('Defesa')).toBe('8');
  });

  it('lowers and raises PV with the buttons and saves "full" as null', async () => {
    await openEditor(withClass, '?modo=jogar');
    fireEvent.click(header().getByRole('button', { name: 'Diminuir PV' }));
    expect(header().getByLabelText('PV atual')).toHaveValue(44);
    expect(loadCharacter('a')?.current.pv).toBe(44);
    fireEvent.click(header().getByRole('button', { name: 'Aumentar PV' }));
    expect(loadCharacter('a')?.current.pv).toBeNull();
  });

  it('puts Estado, Recursos, Dados em jogo and Afinidades on the Mesa, in that order', async () => {
    await openEditor(withClass, '?modo=jogar');
    const panel = within(screen.getByRole('tabpanel'));
    expect(
      panel.getAllByRole('heading', { level: 2 }).map((h) => h.textContent),
    ).toEqual(['Estado', 'Recursos', 'Dados em jogo', 'Afinidades']);
    expect(panel.getByLabelText('Pontos de Fabula')).toHaveValue(3);
    expect(panel.getByLabelText('EXP')).toHaveValue(0);
    expect(panel.queryByLabelText('Zênites')).toBeNull();
    expect(panel.getByRole('button', { name: 'Guarda' })).toBeInTheDocument();
    expect(panel.queryByRole('combobox', { name: /dado básico/ })).toBeNull();
    expect(
      panel.getByRole('button', { name: 'Aumentar o dado de DES' }),
    ).toBeInTheDocument();
  });

  it('keeps Defesa, Def.M and Iniciativa in the header in Jogar, and Defesa follows a Condition', async () => {
    await openEditor(withClass, '?modo=jogar');
    expect(stat('Defesa')).toBe('8');
    expect(stat('Def.M')).toBeDefined();
    expect(stat('Iniciativa')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Lento' }));
    expect(stat('Defesa')).toBe('6');
  });

  it('toggles a Condition and changes the die in Mesa, and the number follows', async () => {
    await openEditor(withClass, '?modo=jogar');
    expect(stat('Defesa')).toBe('8');
    fireEvent.click(screen.getByRole('button', { name: 'Lento' }));
    expect(loadCharacter('a')?.conditions).toEqual(['lento']);
    expect(stat('Defesa')).toBe('6');
  });

  it('offers the level-up chip in Mesa from 10 EXP', async () => {
    await openEditor({ ...withClass, exp: 10 }, '?modo=jogar');
    fireEvent.click(
      screen.getByRole('button', { name: 'Subir de nível (10 EXP)' }),
    );
    expect(loadCharacter('a')).toMatchObject({ level: 6, exp: 0 });
  });

  it('warns on the Mesa of a character with one Class, with a way to Montar', async () => {
    await openEditor(withClass, '?modo=jogar');
    expect(
      screen.getByText('A ficha tem 1 classe; o livro pede pelo menos 2.'),
    ).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ir para Montar' }));
    expect(radio('Montar')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByRole('tab', { name: 'Classes e Poderes' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('says so, without forcing the mode, when Jogar is open with no Class', async () => {
    await openEditor({}, '?modo=jogar');
    expect(radio('Jogar')).toHaveAttribute('aria-checked', 'true');
    expect(screen.getByText('Esta ficha ainda não tem classe.')).toBeInTheDocument();
    // The sections are still there.
    expect(screen.getByRole('heading', { level: 2, name: 'Estado' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ir para Montar' }));
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Classes e Poderes');
  });

  it('opens the legend of the short names in Mesa, and remembers once it is closed', async () => {
    const first = await openEditor(withClass, '?modo=jogar');
    const legend = playLegend;
    expect(legend()).toHaveAttribute('open');
    legend().open = false;
    fireEvent(legend(), new Event('toggle'));
    first.unmount();
    await openEditor(withClass, '?modo=jogar');
    expect(legend()).not.toHaveAttribute('open');
  });

  it('puts the same key to PV, PM, PI and Iniciativa in Visão geral', async () => {
    await openEditor(withClass, '?modo=montar&aba=geral');
    const legend = playLegend();
    expect(legend).toHaveAttribute('open');
    for (const sigla of ['PV', 'PM', 'PI', 'Def.M', 'Iniciativa']) {
      expect(within(legend).getByText(sigla, { selector: 'dt' })).toBeInTheDocument();
    }
  });

  it('glosses Níveis and NP on the Classes tab', async () => {
    await openEditor(withClass, '?modo=montar&aba=classes');
    expect(screen.getByText(/NP é o nível de poder: quantas vezes/)).toBeVisible();
  });

  it('shows the word Ajustes beside the icon, from sm up', async () => {
    await openEditor(withClass, '?modo=jogar');
    const button = screen.getByRole('button', { name: 'Ajustes' });
    expect(within(button).getByText('Ajustes')).toHaveClass('hidden', 'sm:inline');
  });

  it('shows Zênites in Equipamento in both modes', async () => {
    await openEditor(withClass, '?modo=jogar&aba=equipamento');
    expect(screen.getByLabelText('Zênites')).toHaveValue(500);
  });
});

describe('Character Builder editor: the first run', () => {
  it('puts the Class picker right under the heading, with one calm line and no warning', async () => {
    await openEditor({}, '');
    const panel = screen.getByRole('tabpanel');
    const heading = within(panel).getByRole('heading', { name: 'Classes' });
    const picker = within(panel).getByRole('combobox', { name: 'Classe' });
    const line = within(panel).getByText('Escolha a primeira classe para começar.');
    expect(
      heading.compareDocumentPosition(line) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(
      line.compareDocumentPosition(picker) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    // Nothing between the heading and the picker but the one line.
    expect(within(panel).queryByText(/Níveis: 0 de/)).toBeNull();
    expect(within(panel).queryByText(/Escolha pelo menos/)).toBeNull();
    expect(within(panel).queryByText(/Nome e atributos ficam/)).toBeNull();
    expect(within(panel).queryAllByRole('status').filter((r) => r.textContent)).toHaveLength(0);
  });

  it('offers the guide as its own link, after the picker, in one place', async () => {
    await openEditor({}, '');
    const panel = within(screen.getByRole('tabpanel'));
    const links = panel.getAllByRole('link', {
      name: 'Ver o guia Criar um personagem',
    });
    expect(links).toHaveLength(1);
    expect(links[0]).toHaveAttribute('href', '/guias/criar-um-personagem');
    expect(links[0]).toHaveClass('tap');
    expect(
      panel
        .getByRole('combobox', { name: 'Classe' })
        .compareDocumentPosition(links[0]) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('invites the name with a placeholder, without taking the focus', async () => {
    await openEditor({ name: '' }, '');
    const name = screen.getByLabelText('Nome');
    expect(name).toHaveAttribute('placeholder', 'Como se chama?');
    expect(name).toHaveValue('');
    expect(document.activeElement).not.toBe(name);
  });

  it('goes away with the first Class, which brings the progress cue', async () => {
    await openEditor({}, '');
    addClass('elementalista');
    expect(screen.queryByText(/Escolha a primeira classe/)).toBeNull();
    expect(screen.queryByRole('link', { name: 'Ver o guia Criar um personagem' })).toBeNull();
    expect(screen.getByText(/Classe 1 de 2 no mínimo/)).toBeInTheDocument();
    // And the Reader stays on the tab they were on.
    expect(screen.getByRole('tab', { name: 'Classes e Poderes' })).toHaveAttribute(
      'aria-selected',
      'true',
    );
  });

  it('does not show for a character with a Class', async () => {
    await openEditor({ classes: [elementalistAt(1)] }, '?aba=classes');
    expect(screen.queryByText(/Escolha a primeira classe/)).toBeNull();
    expect(screen.getByText(/Níveis: 1 de 5/)).toBeInTheDocument();
  });
});

describe('Character Builder editor: Exportar', () => {
  it('is closed until the button is pressed, and says what it controls', async () => {
    await openEditor();
    const toggle = screen.getByRole('button', { name: 'Exportar' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('button', { name: 'Copiar Markdown' })).toBeNull();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(toggle).toHaveAttribute(
      'aria-controls',
      document.getElementById(toggle.getAttribute('aria-controls')!)!.id,
    );
    for (const name of ['Copiar Markdown', 'Exportar arquivo', 'Foundry'])
      expect(screen.getByRole('button', { name })).toBeEnabled();
  });

  it('closes with Escape and gives the focus back to the button', async () => {
    await openEditor();
    const toggle = openExport();
    const copy = screen.getByRole('button', { name: 'Copiar Markdown' });
    copy.focus();
    fireEvent.keyDown(copy, { key: 'Escape' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(document.activeElement).toBe(toggle);
    fireEvent.click(toggle);
    fireEvent.keyDown(toggle, { key: 'Escape' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('closes when the mode or the tab changes', async () => {
    await openEditor({ classes: [elementalistAt(1)] }, '');
    const toggle = openExport();
    fireEvent.click(screen.getByRole('radio', { name: 'Jogar' }));
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    openExport();
    openTab('Equipamento');
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
  });

  it('stays open after an action, so the status can be read, and it is a polite line', async () => {
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: vi.fn().mockResolvedValue(undefined) },
      configurable: true,
    });
    await openEditor();
    const toggle = openExport();
    fireEvent.click(screen.getByRole('button', { name: 'Copiar Markdown' }));
    const line = await screen.findByText('Ficha copiada.');
    expect(line).toHaveAttribute('aria-live', 'polite');
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    // Closed, the same line is still in the page for a screen reader.
    fireEvent.click(toggle);
    expect(screen.getByText('Ficha copiada.')).toHaveClass('sr-only');
  });
});

describe('Character Builder editor: the dice notice', () => {
  const badDice: Partial<Character> = {
    attributes: { des: 12, ast: 6, vig: 8, von: 6 },
  };

  it.each(['?aba=equipamento', '?aba=geral'])(
    'shows in the header whichever the view (%s), next to the dice',
    async (search) => {
      await openEditor(badDice, search);
      expect(
        header().getByText(/Os dados não combinam com o nível\./),
      ).toBeInTheDocument();
      expect(header().getByLabelText('DES: dado básico')).toHaveValue('12');
    },
  );

  it('shows in the header in Jogar too, with the dice behind their disclosure', async () => {
    await openEditor(badDice, '?modo=jogar');
    expect(
      header().getByText(/Os dados não combinam com o nível\./),
    ).toBeInTheDocument();
    fireEvent.click(header().getByRole('button', { name: 'Dados básicos' }));
    expect(header().getByLabelText('DES: dado básico')).toHaveValue('12');
  });
});

describe('Character Builder editor: the pinned strip in Jogar', () => {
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
  const opened = { classes: [elementalistAt(1)] };

  it('is a toolbar of three buttons, not hidden from assistive technology', async () => {
    vi.stubGlobal('IntersectionObserver', ScrolledPast);
    await openEditor(opened, '?modo=jogar');
    await findPinnedToolbar();
    const bar = within(toolbar());
    expect(
      bar.getAllByRole('button').map((b) => b.textContent),
    ).toEqual(['PV 45/45', 'PM 50/50', 'PI 6/6']);
    expect(toolbar().closest('[aria-hidden="true"]')).toBeNull();
    // Sticky in the column from lg, fixed below it.
    expect(toolbar().closest('[data-pinned-play]')).toHaveClass('fixed', 'lg:sticky');
    // The read-only strip of Montar is not there.
    expect(screen.queryByText(/^Nv 5 · PV/)).toBeNull();
    await waitFor(() =>
      expect(document.documentElement).toHaveAttribute(
        'data-pinned-strip',
        'jogar',
      ),
    );
  });

  it('opens a quick row for one number at a time and changes it by 1 or 5', async () => {
    vi.stubGlobal('IntersectionObserver', ScrolledPast);
    await openEditor(opened, '?modo=jogar');
    await findPinnedToolbar();
    const pv = within(toolbar()).getByRole('button', { name: 'PV 45/45' });
    expect(pv).toHaveAttribute('aria-expanded', 'false');
    fireEvent.click(pv);
    expect(pv).toHaveAttribute('aria-expanded', 'true');
    const quick = () => within(screen.getByRole('group', { name: 'Ajustar PV' }));
    fireEvent.click(quick().getByRole('button', { name: 'Diminuir PV em 5' }));
    expect(loadCharacter('a')?.current.pv).toBe(40);
    fireEvent.click(quick().getByRole('button', { name: 'Diminuir PV em 1' }));
    fireEvent.click(quick().getByRole('button', { name: 'Aumentar PV em 1' }));
    expect(loadCharacter('a')?.current.pv).toBe(40);
    expect(within(toolbar()).getByRole('button', { name: 'PV 40/45' })).toBeInTheDocument();
    // Never above the maximum or below 0: +5 from 40 is full again.
    fireEvent.click(quick().getByRole('button', { name: 'Aumentar PV em 5' }));
    expect(loadCharacter('a')?.current.pv).toBeNull();
    // An amount in one go: 17 of damage, then 5 of healing.
    fireEvent.change(quick().getByLabelText('Valor'), { target: { value: '17' } });
    fireEvent.click(quick().getByRole('button', { name: 'Dano' }));
    expect(loadCharacter('a')?.current.pv).toBe(28);
    fireEvent.change(quick().getByLabelText('Valor'), { target: { value: '5' } });
    fireEvent.click(quick().getByRole('button', { name: 'Cura' }));
    expect(loadCharacter('a')?.current.pv).toBe(33);
    fireEvent.change(quick().getByLabelText('Valor'), { target: { value: '99' } });
    fireEvent.click(quick().getByRole('button', { name: 'Cura' }));
    expect(loadCharacter('a')?.current.pv).toBeNull();
    // One polite line says the new number, and only after a tap on a delta.
    const spoken = within(
      toolbar().closest<HTMLElement>('[data-pinned-play]')!,
    ).getByRole('status');
    expect(spoken).toHaveTextContent('PV 45/45');
    // Another number replaces it.
    fireEvent.click(within(toolbar()).getByRole('button', { name: 'PM 50/50' }));
    expect(screen.queryByRole('group', { name: 'Ajustar PV' })).toBeNull();
    expect(screen.getByRole('group', { name: 'Ajustar PM' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('group', { name: 'Ajustar PM' })).toBeNull();
  });

  it('is the read-only line in Montar and goes away when the mode changes', async () => {
    vi.stubGlobal('IntersectionObserver', ScrolledPast);
    await openEditor(opened, '?modo=montar');
    expect(
      (await screen.findByText(/^Nv 5 · PV/)).closest('[aria-hidden="true"]'),
    ).not.toBeNull();
    expect(screen.queryByRole('toolbar')).toBeNull();
    fireEvent.click(screen.getByRole('radio', { name: 'Jogar' }));
    expect(toolbar()).toBeInTheDocument();
    expect(screen.queryByText(/^Nv 5 · PV/)).toBeNull();
  });
});

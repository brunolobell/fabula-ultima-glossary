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
import {
  newCharacter,
  type Character,
  type SpellPick,
} from '../../lib/character/model';
import { loadCharacter, saveCharacter } from '../../lib/character/storage';
import { mockApi } from '../../test/fixtures';
import { chooseSpell, findEditor } from '../../test/editor';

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
  await findEditor();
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

const choose = (name: string) => chooseSpell('Magia Elemental', name);

/** A keyboard user's removal: the button has focus when it is activated. */
const press = (button: HTMLElement) => {
  button.focus();
  fireEvent.click(button);
};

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
    fireEvent.click(screen.getByRole('link', { name: /Feitiços: / }));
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
    // The header is there, but the copy waits for the entries.
    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }));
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
        name: 'Magia Elemental · 0 de 1 feitiço',
      }),
    ).toBeInTheDocument();
    expect(addSpellButton()).toBeDisabled();
    choose('Raio');
    expect(addSpellButton()).toBeEnabled();
    fireEvent.click(addSpellButton());

    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Magia Elemental · 1 de 1 feitiço',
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
    choose('Fulgur');
    expect(addSpellButton()).toBeDisabled();
    expect(loadCharacter('a')?.spells).toEqual([RAIO]);
  });

  it('offers the Spells of the list by name, without the ones picked', async () => {
    await openEditor({ classes: [elementalist(2)], spells: [RAIO] });
    const box = elemental().getByRole('combobox', {
      name: 'Adicionar feitiço a Magia Elemental',
    });
    fireEvent.focus(box);
    expect(
      elemental()
        .getAllByRole('option')
        .map((o) => o.getAttribute('aria-label')),
    ).toEqual(['Fulgur', 'Refúgio Elemental']);
  });

  it('filters the Spells by name as you type, accents and case ignored', async () => {
    await openEditor({ classes: [elementalist(2)] });
    const box = elemental().getByRole('combobox', {
      name: 'Adicionar feitiço a Magia Elemental',
    });
    fireEvent.change(box, { target: { value: 'refugio' } });
    expect(
      elemental()
        .getAllByRole('option')
        .map((o) => o.getAttribute('aria-label')),
    ).toEqual(['Refúgio Elemental']);
    fireEvent.change(box, { target: { value: 'zzz' } });
    expect(
      elemental().getByText('Nenhum feitiço encontrado para “zzz”.'),
    ).toBeInTheDocument();
  });

  it.each([
    ['Montar', '?aba=feiticos&modo=montar'],
    ['Jogar', '?aba=feiticos&modo=jogar'],
  ])(
    'shows a picked Spell summary as text, and as a tooltip on hover, in %s',
    async (_mode, query) => {
      await openEditor({ classes: [elementalist(1)], spells: [RAIO] }, query);
      const SUMMARY = 'Um relâmpago contra o adversário.';
      const link = elemental().getByRole('link', { name: 'Raio' });
      // Visible with no hover, under the name, and not read a second time.
      const row = link.closest('li')!;
      expect(within(row).getByText(SUMMARY, { selector: 'p' })).toBeVisible();
      expect(link).not.toHaveAttribute('aria-describedby');
      expect(link).toHaveAccessibleDescription('');
      const tip = within(row).getByRole('tooltip', { hidden: true });
      expect(tip).toHaveAttribute('aria-hidden', 'true');
      expect(tip).toHaveAttribute('hidden');
      fireEvent.pointerEnter(link.parentElement!, { pointerType: 'mouse' });
      expect(tip).not.toHaveAttribute('hidden');
      expect(tip).toHaveTextContent(`Raio${SUMMARY}`);
      fireEvent.pointerLeave(link.parentElement!);
      expect(tip).toHaveAttribute('hidden');
      act(() => link.focus());
      expect(tip).not.toHaveAttribute('hidden');
      expect(link).toHaveAttribute('href', '/feiticos/raio');
    },
  );

  it('offers the full text of a picked Spell, loaded only when opened', async () => {
    await openEditor({ classes: [elementalist(1)], spells: [RAIO] });
    const row = elemental().getByRole('link', { name: 'Raio' }).closest('li')!;
    const disclosure = within(row)
      .getByText('Texto completo')
      .closest('details')!;
    expect(disclosure).not.toHaveAttribute('open');
    expect(within(row).queryByText(/pontos de dano de raio/)).toBeNull();
    fireEvent.click(within(row).getByText('Texto completo'));
    expect(
      await within(row).findByText(/pontos de dano de raio/),
    ).toBeInTheDocument();
    // The Remover button stays beside the name, above the summary.
    const remove = within(row).getByRole('button', { name: 'Remover Raio' });
    expect(remove.parentElement).toBe(
      within(row).getByRole('link', { name: 'Raio' }).closest('li > div'),
    );
  });

  it('shows each Spell summary in the list, before one is chosen', async () => {
    await openEditor({ classes: [elementalist(1)] });
    const box = elemental().getByRole('combobox', {
      name: 'Adicionar feitiço a Magia Elemental',
    });
    fireEvent.focus(box);
    const option = elemental().getByRole('option', { name: 'Raio' });
    expect(option).toHaveTextContent('Um relâmpago contra o adversário.');
    expect(option).toHaveAccessibleDescription(
      'Um relâmpago contra o adversário.',
    );
  });

  it('keeps the chosen Spell summary under the box', async () => {
    await openEditor({ classes: [elementalist(1)] });
    const select = elemental().getByRole('combobox', {
      name: 'Adicionar feitiço a Magia Elemental',
    });
    expect(
      elemental().queryByText(/Um relâmpago contra o adversário\./),
    ).toBeNull();
    choose('Raio');
    // The list is closed after a pick, so only the preview shows the summary.
    const preview = elemental().getByText(/Um relâmpago contra o adversário\./);
    expect(preview).toHaveTextContent('Raio Um relâmpago');
    expect(select).toHaveAccessibleDescription(
      'Raio Um relâmpago contra o adversário.',
    );
    fireEvent.change(select, { target: { value: '' } });
    expect(select).not.toHaveAttribute('aria-describedby');
  });

  it('has no tooltip for a Spell whose Entry is gone', async () => {
    await openEditor({
      classes: [elementalist(1)],
      spells: [picked('sumido', 'Sumido')],
    });
    expect(
      elemental().getByText('Entrada não encontrada: Sumido'),
    ).toBeInTheDocument();
    expect(elemental().queryByRole('link', { name: 'Sumido' })).toBeNull();
    expect(screen.queryByRole('tooltip')).toBeNull();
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

  it('moves focus to Desfazer, not the next Remover', async () => {
    await openEditor({
      classes: [elementalist(2)],
      spells: [RAIO, picked('fulgur', 'Fulgur')],
    });
    press(elemental().getByRole('button', { name: 'Remover Raio' }));
    expect(
      screen.getByRole('button', { name: 'Desfazer. Removido: Raio' }),
    ).toHaveFocus();
    expect(
      elemental().getByRole('button', { name: 'Remover Fulgur' }),
    ).not.toHaveFocus();
    expect(loadCharacter('a')?.spells).toEqual([picked('fulgur', 'Fulgur')]);
  });

  it('asks to remove the Spells over the limit and keeps them', async () => {
    await openEditor({
      classes: [elementalist(1)],
      spells: [RAIO, picked('fulgur', 'Fulgur')],
    });
    expect(elemental().getByText('Remova 1 feitiço')).toBeInTheDocument();
    expect(elemental().getAllByRole('listitem')).toHaveLength(2);
    choose('Refúgio Elemental');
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

describe('Feitiços tab: removing orphans', () => {
  const orphan = (slug: string, name: string): SpellPick => ({
    ...picked(slug, name),
    source: 'poder-sumido',
  });
  const orphans = () => group(/^Feitiços sem Poder$/);

  it('removes the orphan itself when a group pick comes before it', async () => {
    await openEditor({
      classes: [elementalist(1)],
      spells: [RAIO, orphan('fulgur', 'Fulgur')],
    });
    press(orphans().getByRole('button', { name: 'Remover Fulgur' }));
    expect(loadCharacter('a')?.spells).toEqual([RAIO]);
    expect(screen.getByRole('tabpanel')).toContainElement(
      document.activeElement as HTMLElement,
    );
  });

  it('moves focus to Desfazer while orphans remain', async () => {
    await openEditor({
      spells: [orphan('raio', 'Raio'), orphan('fulgur', 'Fulgur')],
    });
    press(orphans().getByRole('button', { name: 'Remover Raio' }));
    expect(
      screen.getByRole('button', { name: 'Desfazer. Removido: Raio' }),
    ).toHaveFocus();
    expect(loadCharacter('a')?.spells).toEqual([orphan('fulgur', 'Fulgur')]);
  });

  it('keeps focus in the tab panel after the last one', async () => {
    await openEditor({ spells: [orphan('raio', 'Raio')] });
    press(orphans().getByRole('button', { name: 'Remover Raio' }));
    expect(screen.getByRole('tabpanel')).toContainElement(
      document.activeElement as HTMLElement,
    );
  });
});

describe('Feitiços tab: data seeded before the grants', () => {
  const STALE =
    'Os dados dos feitiços deste site estão desatualizados. Os feitiços escolhidos continuam salvos.';

  async function openStale(patch: Partial<Character>) {
    // Without `builder`, Magia Elemental has no `details.grants`.
    mockApi();
    seed(patch);
    renderEditor('?aba=feiticos');
    await findEditor();
  }

  it('says the data is old instead of the empty state', async () => {
    await openStale({ classes: [elementalist(1)] });
    expect(screen.getByRole('tabpanel')).toHaveTextContent(STALE);
    expect(screen.queryByText(/Nenhum Poder deste personagem/)).toBeNull();
  });

  it('says so above the picks it cannot place', async () => {
    await openStale({ classes: [elementalist(1)], spells: [RAIO] });
    expect(screen.getByRole('tabpanel')).toHaveTextContent(STALE);
    expect(
      group(/^Feitiços sem Poder$/).getByRole('link', { name: 'Raio' }),
    ).toBeInTheDocument();
  });
});

describe('Feitiços tab: Feitiços Extras', () => {
  it('offers three lists and keeps both Spells in one', async () => {
    mockApi({ builder: true, spellLists: true });
    seed({
      level: 10,
      classes: [elementalist(10)],
      heroicSkills: [{ slug: 'feiticos-extras', name: 'Feitiços Extras' }],
    });
    renderEditor('?aba=feiticos');
    await findEditor();

    const extras = () => group(/^Feitiços Extras ·/);
    const box = () =>
      extras().getByRole('combobox', {
        name: 'Adicionar feitiço a Feitiços Extras',
      });
    fireEvent.focus(box());
    expect(
      within(extras().getByRole('listbox'))
        .getAllByRole('group')
        .map((g) => g.textContent?.split('\n')[0].slice(0, 12)),
    ).toHaveLength(3);
    const option = (name: string) =>
      extras().getByRole('option', { name: (label) => label.startsWith(name) });
    expect(option('Acelerar')).not.toHaveAttribute('aria-disabled');

    chooseSpell('Feitiços Extras', 'Raio');
    fireEvent.focus(box());
    fireEvent.click(
      extras().getByRole('button', { name: 'Adicionar a Feitiços Extras' }),
    );

    expect(option('Fulgur')).not.toHaveAttribute('aria-disabled');
    expect(option('Acelerar')).toHaveAttribute('aria-disabled', 'true');
    expect(option('Aura')).toHaveAttribute('aria-disabled', 'true');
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
    expect(screen.queryByRole('tooltip')).toBeNull();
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

  it('does not double the unit of an imported cost', async () => {
    await openEditor({
      classes: [chimerist(1)],
      spells: [
        {
          source: 'imitacao-magica',
          slug: null,
          name: 'Uivo',
          typed: {
            mpCost: '10 PM',
            target: 'Você',
            duration: 'Cena',
            offensive: false,
            species: 'humanoid',
          },
        },
      ],
    });
    // A stored Species the form no longer offers still shows.
    expect(
      imitation().getByText('PM 10 · Alvo: Você · Duração: Cena · Humanoide'),
    ).toBeInTheDocument();
  });

  const speciesOptions = () =>
    within(imitation().getByLabelText('Espécie'))
      .getAllByRole('option')
      .map((o) => o.textContent);

  it('offers only the Species Imitação Mágica copies from', async () => {
    await openEditor({ classes: [chimerist(1)] });
    expect(speciesOptions()).toEqual(['Nenhuma', 'Fera', 'Monstro', 'Planta']);
  });

  it('offers four more with Domínio Quimérico, never Humanoide', async () => {
    await openEditor({
      level: 10,
      classes: [chimerist(10)],
      heroicSkills: [{ slug: 'dominio-quimerico', name: 'Domínio Quimérico' }],
    });
    expect(speciesOptions()).toEqual([
      'Nenhuma',
      'Construto',
      'Demônio',
      'Elemental',
      'Fera',
      'Monstro',
      'Morto-vivo',
      'Planta',
    ]);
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
    const link = supreme.getByRole('link', { name: 'Vulcão' });
    // The summary is on the row, so the link is not described a second time.
    expect(link).not.toHaveAttribute('aria-describedby');
    expect(
      supreme.getByText('O feitiço supremo de Elementalista.', {
        selector: 'p',
      }),
    ).toBeVisible();
    fireEvent.pointerEnter(link.parentElement!, { pointerType: 'mouse' });
    expect(supreme.getByRole('tooltip', { hidden: true })).toHaveTextContent(
      'Vulcão',
    );
  });

  it('says which Skills grant Spells when none does', async () => {
    await openEditor();
    expect(screen.getByRole('tabpanel')).toHaveTextContent(
      'Nenhum Poder deste personagem concede feitiços. Magia Elemental, Magia Entrópica, Magia Espiritual, Imitação Mágica, Forjar Feitiço e Magisferas concedem.',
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
      '/caracteristicas/magisferas',
    ]);
    // `tap` is for standalone links, not ones inside a sentence.
    for (const link of panel.getAllByRole('link')) {
      expect(link).not.toHaveClass('tap');
    }
  });
});

describe('Feitiços tab: what the picks count for', () => {
  const heroic = () =>
    screen.getByRole('button', { name: 'Adicionar Feitiço Poderoso' });
  const heroicOffered = () =>
    screen.queryByRole('button', { name: 'Adicionar Feitiço Poderoso' });

  it('opens a Heroic Skill that requires the picked Spell', async () => {
    await openEditor(
      { level: 10, classes: [elementalist(10)] },
      '?aba=classes',
    );
    expect(heroicOffered()).toBeNull();
    openTab('Feitiços');
    choose('Raio');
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
    fireEvent.click(screen.getByRole('button', { name: 'Exportar' }));
    fireEvent.click(screen.getByRole('button', { name: 'Copiar Markdown' }));
    await waitFor(() => expect(writeText).toHaveBeenCalled());
    expect(String(writeText.mock.calls[0][0])).toContain(
      '## Feitiços\n- **Magia Elemental:** Raio\n- **Feitiço supremo:** Vulcão',
    );
  });
});

describe('Feitiços tab: the Magisferas, a Tecnomagia option', () => {
  const MAGISFERAS = {
    id: '200',
    slug: 'magisferas',
    name: 'Magisferas',
    type: 'feature',
    summary: 'Três magisferas, cada uma ligada a um feitiço.',
    body: '',
    source: 'livro-basico',
    page: 211,
    tags: ['característica'],
    details: {
      kind: 'magitech',
      classSlug: 'inventor',
      tier: 3,
      grants: {
        spells: {
          lists: ['elementalista', 'entropista', 'espiritualista'],
          perLevel: 0,
          base: 3,
          atLevels: [20, 40],
          known: false,
        },
      },
    },
  };

  /** The fixtures serve no Magisferas yet: add it to the index and the entry. */
  function serveMagisferas(entry: object = MAGISFERAS) {
    const inner = global.fetch as unknown as (
      input: string,
    ) => Promise<{ ok: boolean; status: number; json: () => Promise<unknown> }>;
    vi.stubGlobal('fetch', async (input: string) => {
      const url = new URL(input, 'http://localhost');
      if (url.pathname === '/api/entries/magisferas') {
        return { ok: true, status: 200, json: async () => entry };
      }
      const res = await inner(input);
      if (url.pathname !== '/api/entries') return res;
      const list = (await res.json()) as unknown[];
      return { ...res, json: async () => [...list, entry] };
    });
  }

  const owned = (slug: string | null) => ({
    id: 'f1',
    kind: 'magitech' as const,
    name: 'Magisferas',
    description: '',
    slug,
  });

  async function openMagisferas(
    patch: Partial<Character>,
    entry: object = MAGISFERAS,
  ) {
    mockApi({ builder: true, spellLists: true });
    serveMagisferas(entry);
    seed(patch);
    renderEditor('?aba=feiticos');
    await findEditor();
  }

  const magisferas = () => group(/^Magisferas ·/);

  it('shows 3 Spells at level 1, 4 at level 20 and 5 at level 40', async () => {
    await openMagisferas({ features: [owned('magisferas')] });
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Magisferas · 0 de 3 feitiços',
      }),
    ).toBeInTheDocument();
    expect(screen.queryByText(/Nenhum Poder deste personagem/)).toBeNull();
  });

  it.each([
    [20, 'Magisferas · 0 de 4 feitiços'],
    [40, 'Magisferas · 0 de 5 feitiços'],
  ])('shows the extra magisferas at level %s', async (level, heading) => {
    await openMagisferas({ level, features: [owned('magisferas')] });
    expect(
      screen.getByRole('heading', { level: 2, name: heading }),
    ).toBeInTheDocument();
  });

  it('picks a Spell from the three lists and keeps it out of the known ones', async () => {
    await openMagisferas({ level: 20, features: [owned('magisferas')] });
    const box = magisferas().getByRole('combobox', {
      name: 'Adicionar feitiço a Magisferas',
    });
    fireEvent.focus(box);
    expect(
      within(magisferas().getByRole('listbox'))
        .getAllByRole('group')
        .map((g) => g.firstElementChild?.textContent),
    ).toEqual(['Elementalista', 'Entropista', 'Espiritualista']);
    chooseSpell('Magisferas', 'Raio');
    fireEvent.click(
      magisferas().getByRole('button', { name: 'Adicionar a Magisferas' }),
    );
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Magisferas · 1 de 4 feitiços',
      }),
    ).toBeInTheDocument();
    expect(loadCharacter('a')?.spells).toEqual([
      { source: 'magisferas', slug: 'raio', name: 'Raio', typed: null },
    ]);
  });

  it('does not open a Heroic Skill that requires the Spell', async () => {
    await openMagisferas(
      {
        level: 10,
        classes: [elementalist(10)],
        features: [owned('magisferas')],
        spells: [{ ...RAIO, source: 'magisferas' }],
      },
      MAGISFERAS,
    );
    openTab('Classes e Poderes');
    expect(
      screen.queryByRole('button', { name: 'Adicionar Feitiço Poderoso' }),
    ).toBeNull();
  });

  it('leaves a Magisferas typed in by name as it is', async () => {
    await openMagisferas({ features: [owned(null)] });
    expect(screen.queryByRole('region', { name: /^Magisferas ·/ })).toBeNull();
    expect(screen.getByRole('tabpanel')).toHaveTextContent(
      'Nenhum Poder deste personagem concede feitiços.',
    );
    expect(screen.getByRole('tabpanel')).not.toHaveTextContent(
      'desatualizados',
    );
  });

  it('says the data is old when the Magisferas entry grants nothing yet', async () => {
    const details = { ...MAGISFERAS.details, grants: undefined };
    await openMagisferas(
      { features: [owned('magisferas')] },
      { ...MAGISFERAS, details },
    );
    expect(screen.getByRole('tabpanel')).toHaveTextContent(
      'Os dados dos feitiços deste site estão desatualizados.',
    );
  });
});

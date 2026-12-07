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

async function openEditor(patch: Partial<Character> = {}) {
  mockApi({ builder: true });
  seed(patch);
  const view = renderAt('/criador-de-personagem/a');
  await screen.findByRole('heading', { level: 2, name: 'Classes' });
  return view;
}

const panel = () =>
  within(screen.getByRole('complementary', { name: 'Ficha do personagem' }));

const stat = (label: string) =>
  panel().getByText(label, { selector: 'dt' }).nextElementSibling?.textContent;

const card = (name: string) => within(screen.getByRole('region', { name }));

const addClass = (slug: string) => {
  fireEvent.change(screen.getByLabelText('Classe'), {
    target: { value: slug },
  });
  fireEvent.click(screen.getByRole('button', { name: 'Adicionar classe' }));
};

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
    fireEvent.change(panel().getByLabelText('Nível'), {
      target: { value: '3' },
    });
    expect(screen.getByText('Remova 2 níveis')).toBeInTheDocument();
    for (const button of screen.getAllByRole('button', {
      name: /^Aumentar /,
    })) {
      expect(button).toBeDisabled();
    }
    expect(loadCharacter('a')?.classes[0].skills[0].level).toBe(5);
  });

  it('keeps the last valid level when the field is emptied', async () => {
    await openEditor();
    const level = panel().getByLabelText('Nível');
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
  it('opens Classes e Poderes by default and for an unknown ?aba=', async () => {
    mockApi({ builder: true });
    seed();
    renderAt('/criador-de-personagem/a?aba=desconhecida');
    const tab = await screen.findByRole('tab', { name: 'Classes e Poderes' });
    expect(tab).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName(
      'Classes e Poderes',
    );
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

  it('offers a Heroic Skill once a Class is mastered, gated by its status', async () => {
    await openEditor({ level: 10, classes: [elementalistAt(10)] });
    expect(card('Elementalista').getByText('Dominada')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', {
        level: 2,
        name: 'Poderes Heroicos (0 de 1)',
      }),
    ).toBeInTheDocument();
    // Feitiço Poderoso also requires the Spell Raio, which slice 1 never holds.
    expect(
      screen.getByRole('button', { name: 'Adicionar Feitiço Poderoso' }),
    ).toBeDisabled();
    expect(
      screen.getByText('Dominar Elementalista · Também exige: Raio'),
    ).toBeInTheDocument();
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
    expect(
      screen.getByRole('button', { name: 'Adicionar PV Extras' }),
    ).toBeDisabled();
  });

  it('disables every Adicionar when the level drops below the assigned levels', async () => {
    await openEditor({ level: 10, classes: [elementalistAt(10)] });
    fireEvent.change(panel().getByLabelText('Nível'), {
      target: { value: '8' },
    });
    expect(screen.getByText('Remova 2 níveis')).toBeInTheDocument();
    expect(
      screen.getByRole('button', { name: 'Adicionar PV Extras' }),
    ).toBeDisabled();
  });

  it('filters the Heroic Skills by name', async () => {
    await openEditor({ level: 10, classes: [elementalistAt(10)] });
    fireEvent.change(screen.getByLabelText('Filtrar Poderes Heroicos'), {
      target: { value: 'feitico' },
    });
    expect(
      screen.getByRole('button', { name: 'Adicionar Feitiço Poderoso' }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole('button', { name: 'Adicionar PV Extras' }),
    ).toBeNull();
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

describe('Character Builder editor: the panel', () => {
  it('folds to a one-line summary of the numbers', async () => {
    await openEditor();
    const line = panel().getByText(/^Nv 5/);
    expect(line).toHaveTextContent(
      'Nv 5 · PV 45 · PM 45 · Def 8 · Def.M 8 · Ini 0',
    );
    // One line: cut with an ellipsis rather than wrapped.
    expect(line).toHaveClass('truncate');
    expect(line.closest('summary')).not.toBeNull();
    expect(line.closest('details')).toHaveClass('panel-fold');
  });

  it('shares its parent with the tabs, so sticky has room to move', async () => {
    await openEditor();
    const aside = screen.getByRole('complementary', {
      name: 'Ficha do personagem',
    });
    expect(aside).toHaveClass('sticky');
    expect(aside.parentElement).toContainElement(screen.getByRole('tablist'));
  });

  it('saves every change, so the page shows it again after a reload', async () => {
    const view = await openEditor();
    fireEvent.change(panel().getByLabelText('Nome'), {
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
    fireEvent.change(panel().getByLabelText('Nome'), {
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
      panel().getByRole('group', { name: 'Dançarino: +5 PV ou PM' }),
    );
    fireEvent.click(choice.getByRole('radio', { name: 'PM' }));
    expect(stat('PM')).toBe('50');
    expect(loadCharacter('a')?.classes[0].benefit).toBe('mp');
  });

  it('warns about a base set of Attributes the rules do not allow', async () => {
    await openEditor();
    fireEvent.change(panel().getByLabelText('DES'), {
      target: { value: '10' },
    });
    expect(
      panel().getByText(/não é um dos três conjuntos/),
    ).toBeInTheDocument();
    expect(stat('Defesa')).toBe('10');
  });

  it('adds a manual adjustment to a number', async () => {
    await openEditor();
    fireEvent.click(panel().getByRole('button', { name: 'Adicionar ajuste' }));
    fireEvent.change(panel().getByLabelText('Valor do ajuste 1'), {
      target: { value: '3' },
    });
    expect(stat('PV')).toBe('48');
  });

  it('keeps up to six Bonds, with one emotion of each pair', async () => {
    await openEditor();
    const add = panel().getByRole('button', { name: 'Adicionar laço' });
    for (let i = 0; i < 6; i++) fireEvent.click(add);
    expect(add).toBeDisabled();
    fireEvent.change(panel().getByLabelText('Laço 1'), {
      target: { value: 'Mestra Ilse' },
    });
    const pair = within(
      panel().getByRole('radiogroup', {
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
    fireEvent.click(panel().getByRole('button', { name: 'Copiar Markdown' }));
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
    fireEvent.click(panel().getByRole('button', { name: 'Exportar arquivo' }));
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
    fireEvent.change(panel().getByLabelText('Pronomes'), {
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
    fireEvent.change(panel().getByLabelText('Nome'), {
      target: { value: 'Lyra Vento' },
    });
    expect(loadCharacter('a')).toBeNull();
  });
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import {
  act,
  fireEvent,
  render,
  screen,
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
import {
  deleteCharacter,
  loadCharacter,
  saveCharacter,
  STORAGE_KEY,
} from '../../lib/character/storage';
import { mockApi } from '../../test/fixtures';
import {
  chooseClass,
  chooseSpell,
  findEditor,
  openAdjust,
} from '../../test/editor';
import { DANCE } from './FeaturesTab.testkit';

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

async function openEditor(
  patch: Partial<Character>,
  query: string,
  open?: () => void,
) {
  mockApi({ builder: true });
  saveCharacter({
    ...newCharacter('a', '2026-01-01T00:00:00.000Z'),
    name: 'Lyra',
    ...patch,
  });
  const view = renderAt(`/criador-de-personagem/a${query}`);
  await findEditor();
  open?.();
  return view;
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
const RAIO: SpellPick = {
  source: 'magia-elemental',
  slug: 'raio',
  name: 'Raio',
  typed: null,
};
const ORPHAN: SpellPick = { ...RAIO, source: 'poder-sumido' };
const MISSING_FEATURE = { ...DANCE, slug: 'danca-antiga', name: 'Dança Antiga' };

/** Owned items with ids "0", "1", …; a slot names the position of its item. */
function gear(
  items: { slug: string; name: string; paid?: number }[],
  slots: Partial<Record<'mainHand' | 'offHand' | 'armor' | 'accessory', number>> = {},
) {
  const equipment = newCharacter('', '').equipment;
  equipment.items = items.map((item, i) => ({ id: String(i), ...item }));
  for (const [slot, i] of Object.entries(slots)) {
    equipment.slots[slot as keyof typeof slots] = String(i);
  }
  return equipment;
}
const ADAGA = { slug: 'adaga-de-aco', name: 'Adaga de aço', paid: 150 };
const CAMISA = { slug: 'camisa-de-seda', name: 'Camisa de seda', paid: 120 };

interface Case {
  /** What is being removed. */
  name: string;
  patch: Partial<Character>;
  query: string;
  /** The accessible name of its "Remover". */
  button: string;
  label: string;
  /** The control that gets the focus again once it is back. */
  restored: () => HTMLElement;
  /** Opens what holds the row, when it is not in the tab (a modal). */
  open?: () => void;
  /** Another edit of the same tab (not a removal), where the tab has one. */
  edit?: () => void;
}

const CASES: Case[] = [
  {
    name: 'a Class',
    patch: { classes: [ELEMENTALISTA, QUIMERISTA] },
    query: '?aba=classes',
    button: 'Remover Elementalista',
    label: 'Removido: Elementalista',
    edit: () => {
      chooseClass('Dançarino');
      fireEvent.click(screen.getByRole('radio', { name: '+5 PV' }));
      fireEvent.click(screen.getByRole('button', { name: 'Adicionar classe' }));
    },
    restored: () => screen.getByRole('link', { name: 'Elementalista' }),
  },
  {
    name: 'a Class the data no longer has',
    patch: {
      classes: [{ ...QUIMERISTA, slug: 'classe-apagada', name: 'Classe Apagada' }],
    },
    query: '?aba=classes',
    button: 'Remover Classe Apagada',
    label: 'Removido: Classe Apagada',
    restored: () =>
      screen.getByRole('button', { name: 'Remover Classe Apagada' }),
  },
  {
    name: 'a Skill the data no longer has',
    patch: {
      classes: [
        {
          ...ELEMENTALISTA,
          skills: [
            ...ELEMENTALISTA.skills,
            { slug: 'poder-sumido', name: 'Poder Sumido', level: 2 },
          ],
        },
      ],
    },
    query: '?aba=classes',
    button: 'Remover Poder Sumido',
    label: 'Removido: Poder Sumido',
    restored: () => screen.getByRole('button', { name: 'Remover Poder Sumido' }),
  },
  {
    name: 'a Heroic Skill',
    patch: {
      level: 12,
      classes: [{ ...ELEMENTALISTA, skills: [{ ...ELEMENTALISTA.skills[0], level: 10 }] }],
      heroicSkills: [{ slug: 'feitico-poderoso', name: 'Feitiço Poderoso' }],
    },
    query: '?aba=classes',
    button: 'Remover Feitiço Poderoso',
    label: 'Removido: Feitiço Poderoso',
    restored: () => screen.getByRole('link', { name: 'Feitiço Poderoso' }),
  },
  {
    name: 'a Heroic Skill the data no longer has',
    patch: {
      level: 12,
      heroicSkills: [{ slug: 'heroico-sumido', name: 'Heroico Sumido' }],
    },
    query: '?aba=classes',
    button: 'Remover Heroico Sumido',
    label: 'Removido: Heroico Sumido',
    restored: () => screen.getByRole('button', { name: 'Remover Heroico Sumido' }),
  },
  {
    name: 'a Spell',
    patch: { classes: [ELEMENTALISTA], spells: [RAIO] },
    query: '?aba=feiticos',
    button: 'Remover Raio',
    label: 'Removido: Raio',
    edit: () => {
      chooseSpell('Magia Elemental', 'Fulgur');
      fireEvent.click(
        screen.getByRole('button', { name: 'Adicionar a Magia Elemental' }),
      );
    },
    restored: () => screen.getByRole('link', { name: 'Raio' }),
  },
  {
    name: 'a Spell without its Skill',
    patch: { spells: [ORPHAN] },
    query: '?aba=feiticos',
    button: 'Remover Raio',
    label: 'Removido: Raio',
    restored: () => screen.getByRole('link', { name: 'Raio' }),
  },
  {
    name: 'a feature',
    patch: { features: [DANCE] },
    query: '?aba=caracteristicas',
    button: 'Remover Dança do Leão',
    label: 'Removido: Dança do Leão',
    // The first control of the row: it offers to link the typed feature.
    restored: () => screen.getByRole('button', { name: /^Vincular a/ }),
  },
  {
    name: 'a feature the data no longer has',
    patch: { features: [MISSING_FEATURE] },
    query: '?aba=caracteristicas',
    button: 'Remover Dança Antiga',
    label: 'Removido: Dança Antiga',
    restored: () => screen.getByRole('button', { name: 'Remover Dança Antiga' }),
  },
  {
    name: 'an item in the Mochila',
    patch: { zenit: 350, equipment: gear([ADAGA]) },
    query: '?aba=equipamento',
    button: 'Remover Adaga de aço',
    label: 'Removido: Adaga de aço',
    edit: () =>
      fireEvent.change(screen.getByLabelText('Zênites'), {
        target: { value: '10' },
      }),
    restored: () =>
      within(screen.getByRole('region', { name: 'Mochila' })).getByRole('link', {
        name: 'Adaga de aço',
      }),
  },
  {
    name: 'an equipped item',
    patch: { zenit: 380, equipment: gear([CAMISA], { armor: 0 }) },
    query: '?aba=equipamento',
    button: 'Remover Camisa de seda',
    label: 'Removido: Camisa de seda',
    restored: () =>
      within(screen.getByRole('region', { name: 'Equipado' })).getByRole(
        'combobox',
        { name: 'Armadura' },
      ),
  },
  {
    name: 'an adjustment',
    patch: { adjustments: [{ stat: 'pv', value: 3, note: 'Fortaleza' }] },
    query: '?aba=geral',
    open: () => openAdjust('Efeitos dos Poderes'),
    button: 'Remover ajuste 1',
    label: 'Removido: ajuste de PV',
    edit: () =>
      fireEvent.click(screen.getByRole('button', { name: 'Adicionar ajuste' })),
    restored: () => screen.getByRole('combobox', { name: 'Valor ajustado 1' }),
  },
  {
    name: 'a bond',
    patch: { bonds: [{ name: 'Mira', emotions: ['afeto'] }] },
    query: '?aba=lacos',
    button: 'Remover laço 1',
    label: 'Removido: laço Mira',
    edit: () =>
      fireEvent.click(screen.getByRole('button', { name: 'Adicionar laço' })),
    restored: () => screen.getByRole('textbox', { name: 'Laço 1' }),
  },
  {
    name: 'a bond with no name',
    patch: { bonds: [{ name: '', emotions: [] }] },
    query: '?aba=lacos',
    button: 'Remover laço 1',
    label: 'Removido: laço 1',
    restored: () => screen.getByRole('textbox', { name: 'Laço 1' }),
  },
];

const remove = (name: string) =>
  fireEvent.click(screen.getByRole('button', { name }));
const desfazer = () => screen.getByRole('button', { name: /^Desfazer/ });
const noNotice = () =>
  expect(screen.queryByRole('button', { name: /^Desfazer/ })).toBeNull();
const stored = () => ({ ...loadCharacter('a')!, updatedAt: '' });
const otherTabWrote = () =>
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
  });

describe.each(CASES)('Remover $name', (c) => {
  it('says what went in the live region, and moves the focus to Desfazer', async () => {
    await openEditor(c.patch, c.query, c.open);
    // The one region is in the page before the removal, so it is announced.
    // (In a modal, the last one is the modal's own; the page's stays empty.)
    const bar = () => [...document.querySelectorAll<HTMLElement>('.undo-bar')].at(-1)!;
    const region = bar();
    expect(region).toHaveAttribute('role', 'status');
    expect(region).toBeEmptyDOMElement();
    remove(c.button);
    expect(bar()).toBe(region);
    expect(within(region).getByText(c.label)).toBeInTheDocument();
    expect(desfazer()).toHaveAccessibleName(`Desfazer. ${c.label}`);
    expect(region).toContainElement(desfazer());
    expect(desfazer()).toHaveFocus();
    expect(screen.getByRole('button', { name: 'Dispensar' })).toBeInTheDocument();
  });

  it('puts the exact character back, saved, with the focus on the restored row', async () => {
    const { unmount } = await openEditor(c.patch, c.query, c.open);
    const before = stored();
    remove(c.button);
    expect(stored()).not.toEqual(before);
    fireEvent.click(desfazer());
    expect(stored()).toEqual(before);
    noNotice();
    expect(c.restored()).toHaveFocus();
    // Still there after a reload, and no notice.
    unmount();
    renderAt(`/criador-de-personagem/a${c.query}`);
    await findEditor();
    expect(stored()).toEqual(before);
    noNotice();
  });
});

describe.each(CASES.filter((c) => c.edit))(
  'The offer to take back $name: the next edit',
  (c) => {
    it('drops it, and the edit stays', async () => {
      await openEditor(c.patch, c.query, c.open);
      remove(c.button);
      const removed = stored();
      c.edit!();
      noNotice();
      expect(stored()).not.toEqual(removed);
    });
  },
);

describe.each([CASES[0], CASES[5], CASES[7], CASES[9], CASES[12]])(
  'The offer to take back $name',
  (c) => {

    it('goes away when another tab saves a newer copy, and that copy stays', async () => {
      await openEditor(c.patch, c.query, c.open);
      remove(c.button);
      saveCharacter({
        ...loadCharacter('a')!,
        name: 'Da outra aba',
        updatedAt: '2099-01-01T00:00:00.000Z',
      });
      otherTabWrote();
      noNotice();
      expect(loadCharacter('a')!.name).toBe('Da outra aba');
    });

    it('goes away when another tab deletes the character', async () => {
      await openEditor(c.patch, c.query, c.open);
      remove(c.button);
      deleteCharacter('a');
      otherTabWrote();
      noNotice();
      expect(loadCharacter('a')).toBeNull();
    });

    it('goes away on Dispensar, with the focus on a control of the tab and the removal kept', async () => {
      await openEditor(c.patch, c.query, c.open);
      const before = stored();
      remove(c.button);
      fireEvent.click(screen.getByRole('button', { name: 'Dispensar' }));
      noNotice();
      expect(document.activeElement).not.toBe(document.body);
      expect(screen.getByRole('tabpanel')).toContainElement(
        document.activeElement as HTMLElement,
      );
      expect(stored()).not.toEqual(before);
    });

    it('goes away on Escape, with the focus kept in the tab', async () => {
      await openEditor(c.patch, c.query, c.open);
      remove(c.button);
      fireEvent.keyDown(desfazer(), { key: 'Escape' });
      noNotice();
      expect(screen.getByRole('tabpanel')).toContainElement(
        document.activeElement as HTMLElement,
      );
    });
  },
);

describe('Undo: where it shows and when it goes', () => {
  it('has its live region above the content of every tab, in both modes', async () => {
    await openEditor({ classes: [ELEMENTALISTA] }, '?aba=geral');
    const tabs = [
      ['Visão geral', 'Montar'],
      ['Classes e Poderes', 'Montar'],
      ['Feitiços', 'Montar'],
      ['Características', 'Montar'],
      ['Equipamento', 'Montar'],
      ['Laços', 'Montar'],
      ['Mesa', 'Jogar'],
      ['Poderes', 'Jogar'],
      ['Feitiços', 'Jogar'],
      ['Equipamento', 'Jogar'],
      ['Laços', 'Jogar'],
    ];
    let mode = 'Montar';
    for (const [tab, wanted] of tabs) {
      if (wanted !== mode) {
        fireEvent.click(screen.getByRole('radio', { name: wanted }));
        mode = wanted;
      }
      fireEvent.click(screen.getByRole('tab', { name: tab }));
      const panel = screen.getByRole('tabpanel');
      const first = panel.firstElementChild!;
      expect(first).toHaveClass('undo-bar');
      expect(first).toHaveAttribute('role', 'status');
    }
  });

  it('goes away when the tab or the mode changes', async () => {
    await openEditor({ bonds: [{ name: 'Mira', emotions: [] }] }, '?aba=lacos');
    remove('Remover laço 1');
    fireEvent.click(screen.getByRole('tab', { name: 'Equipamento' }));
    noNotice();
    fireEvent.click(screen.getByRole('tab', { name: 'Laços' }));
    noNotice();
    // Not offered again on coming back: the step was dropped, not hidden.
    expect(loadCharacter('a')!.bonds).toEqual([]);
  });

  it('goes away when the mode changes', async () => {
    await openEditor(
      { bonds: [{ name: 'Mira', emotions: [] }, { name: 'Rui', emotions: [] }] },
      '?aba=lacos',
    );
    remove('Remover laço 2');
    fireEvent.click(screen.getByRole('radio', { name: 'Jogar' }));
    noNotice();
  });

  it('keeps one step: a second removal replaces the first, and Desfazer brings back only that one', async () => {
    await openEditor(
      {
        bonds: [
          { name: 'Mira', emotions: [] },
          { name: 'Rui', emotions: [] },
        ],
      },
      '?aba=lacos',
    );
    remove('Remover laço 2');
    remove('Remover laço 1');
    expect(screen.getAllByText(/^Removido:/)).toHaveLength(1);
    expect(screen.getByText('Removido: laço Mira')).toBeInTheDocument();
    fireEvent.click(desfazer());
    expect(loadCharacter('a')!.bonds.map((b) => b.name)).toEqual(['Mira']);
    noNotice();
  });

  it('gives the zênites of a bought item back, and takes them again on Desfazer', async () => {
    await openEditor({ zenit: 350, equipment: gear([ADAGA]) }, '?aba=equipamento');
    const wallet = () => (screen.getByLabelText('Zênites') as HTMLInputElement).value;
    expect(wallet()).toBe('350');
    remove('Remover Adaga de aço');
    expect(wallet()).toBe('500');
    expect(loadCharacter('a')!.zenit).toBe(500);
    fireEvent.click(desfazer());
    expect(wallet()).toBe('350');
    expect(loadCharacter('a')!.zenit).toBe(350);
    expect(loadCharacter('a')!.equipment.items).toEqual([
      { id: '0', ...ADAGA },
    ]);
  });

  it('gives back the zênites and the slot of a bought, equipped item, and puts both back', async () => {
    await openEditor(
      { zenit: 380, equipment: gear([CAMISA], { armor: 0 }) },
      '?aba=equipamento',
    );
    remove('Remover Camisa de seda');
    expect(loadCharacter('a')!.zenit).toBe(500);
    expect(loadCharacter('a')!.equipment.slots.armor).toBeNull();
    fireEvent.click(desfazer());
    expect(loadCharacter('a')!.zenit).toBe(380);
    expect(loadCharacter('a')!.equipment.slots.armor).toBe('0');
  });

  it('brings back a Class with every Skill Level, and leaves the Spells and features as they were', async () => {
    await openEditor(
      {
        classes: [ELEMENTALISTA, QUIMERISTA],
        spells: [RAIO],
        features: [DANCE],
        heroicSkills: [{ slug: 'feitico-poderoso', name: 'Feitiço Poderoso' }],
      },
      '?aba=classes',
    );
    const before = stored();
    remove('Remover Elementalista');
    const during = loadCharacter('a')!;
    // The Spell and the feature are not touched by the removal (they show as
    // "Feitiços sem Poder" and as a warning until the Class is back).
    expect(during.spells).toEqual(before.spells);
    expect(during.features).toEqual(before.features);
    fireEvent.click(desfazer());
    expect(stored()).toEqual(before);
    expect(screen.getByText(/^NP 2 \//)).toBeInTheDocument();
  });

  it('does not offer to undo what a plain edit did', async () => {
    await openEditor({ classes: [ELEMENTALISTA, QUIMERISTA] }, '?aba=classes');
    fireEvent.click(
      screen.getByRole('button', { name: 'Diminuir Magia Elemental' }),
    );
    noNotice();
  });
});

import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { EntrySummary } from '../../api/types';
import { App } from '../../App';
import {
  newCharacter,
  type Character,
  type CharacterEquipment,
  type SlotId,
} from '../../lib/character/model';
import { loadCharacter, saveCharacter } from '../../lib/character/storage';
import { mockApi } from '../../test/fixtures';
import { findEditor } from '../../test/editor';
import { EquipmentCatalog } from './EquipmentCatalog';

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

const NAMES: Record<string, string> = {
  'camisa-de-seda': 'Camisa de seda',
  'cota-de-placas': 'Cota de placas',
  'escudo-de-bronze': 'Escudo de bronze',
  'adaga-de-aco': 'Adaga de aço',
  'anel-de-fogo': 'Anel de Fogo',
  katana: 'Katana',
  sumiu: 'Lâmina Perdida',
};

/** Owned items with ids "0", "1", …; a slot names the position of its item. */
function equipment(
  slugs: string[],
  slots: Partial<Record<SlotId, number>> = {},
): CharacterEquipment {
  const out = newCharacter('', '').equipment;
  out.items = slugs.map((slug, i) => ({
    id: String(i),
    slug,
    name: NAMES[slug],
  }));
  for (const [slot, i] of Object.entries(slots)) {
    out.slots[slot as SlotId] = String(i);
  }
  return out;
}

async function openTab(
  patch: Partial<Character> = {},
  query = '?aba=equipamento',
) {
  mockApi({ builder: true });
  saveCharacter({
    ...newCharacter('a', '2026-01-01T00:00:00.000Z'),
    name: 'Lyra',
    ...patch,
  });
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
  await findEditor();
}

const region = (name: string) => within(screen.getByRole('region', { name }));
const slot = (name: string) =>
  region('Equipado').getByRole('combobox', { name }) as HTMLSelectElement;
const optionNames = (name: string) =>
  [...slot(name).options].map((o) => o.textContent);
const equipIn = (name: string, item: string) => {
  const option = [...slot(name).options].find((o) => o.textContent === item)!;
  fireEvent.change(slot(name), { target: { value: option.value } });
};
/** A number on the first card. */
const derived = (name: string) =>
  region('Personagem').getByRole('definition', { name }).textContent;
const add = (name: string) =>
  fireEvent.click(
    region('Adicionar item').getByRole('button', { name: `Adicionar ${name}` }),
  );
const offered = (name: string) =>
  region('Adicionar item').queryByRole('button', { name: `Adicionar ${name}` });
const saved = () => loadCharacter('a')!.equipment;
/** The text of the Equipado block, where a formula spans several elements. */
const equipped = () =>
  screen.getByRole('region', { name: 'Equipado' }).textContent;

describe('Equipamento tab', () => {
  it('adds an armor and equips it, changing the numbers of the first card', async () => {
    await openTab();
    expect(derived('Defesa')).toBe('8');
    add('Camisa de seda');
    expect(region('Mochila').getByText('Camisa de seda')).toBeInTheDocument();
    expect(region('Mochila').getByText('100z')).toBeInTheDocument();
    equipIn('Armadura', 'Camisa de seda');
    expect(derived('Defesa')).toBe('9');
    expect(derived('Def.M')).toBe('10');
    expect(derived('Iniciativa')).toBe('-1');
    expect(region('Mochila').queryByText('Camisa de seda')).toBeNull();
    expect(saved().slots.armor).toBe(saved().items[0].id);

    equipIn('Armadura', '—');
    expect(derived('Defesa')).toBe('8');
    expect(region('Mochila').getByText('Camisa de seda')).toBeInTheDocument();
  });

  it('adds the same item twice', async () => {
    await openTab();
    add('Adaga de aço');
    add('Adaga de aço');
    equipIn('Mão principal', 'Adaga de aço');
    expect(optionNames('Mão secundária')).toEqual([
      '—',
      'Adaga de aço (mão principal)',
      'Adaga de aço',
    ]);
    expect(saved().items).toHaveLength(2);
  });

  it('shows the attack of an equipped weapon', async () => {
    await openTab({ equipment: equipment(['adaga-de-aco'], { mainHand: 0 }) });
    expect(equipped()).toContain(
      'Precisão DES + AST +1 · Dano RA + 4 físico · uma mão · corpo a corpo',
    );
  });

  it('empties and disables the off hand for a two-handed weapon', async () => {
    await openTab({
      equipment: equipment(['escudo-de-bronze', 'katana'], { offHand: 0 }),
    });
    expect(derived('Defesa')).toBe('10');
    equipIn('Mão principal', 'Katana');
    expect(slot('Mão secundária')).toBeDisabled();
    expect(slot('Mão secundária')).toHaveValue('');
    expect(slot('Mão secundária')).toHaveAccessibleDescription(
      'Ocupada pela arma de duas mãos',
    );
    expect(derived('Defesa')).toBe('8');
    expect(region('Mochila').getByText('Escudo de bronze')).toBeInTheDocument();
    expect(saved().items).toHaveLength(2);
  });

  it('warns about a martial item no Class allows', async () => {
    await openTab({
      equipment: equipment(['cota-de-placas'], { armor: 0 }),
    });
    expect(
      region('Equipado').getByText('Nenhuma classe permite este item marcial.'),
    ).toBeInTheDocument();
    expect(derived('Defesa')).toBe('12');
  });

  it('does not warn with the matching Class benefit', async () => {
    await openTab({
      classes: [
        { slug: 'guardiao', name: 'Guardião', benefit: null, skills: [] },
      ],
      equipment: equipment(['cota-de-placas'], { armor: 0 }),
    });
    expect(region('Equipado').queryByText(/item marcial/)).toBeNull();
  });

  it('removes an equipped item', async () => {
    await openTab({
      equipment: equipment(['camisa-de-seda'], { armor: 0 }),
    });
    fireEvent.click(
      region('Equipado').getByRole('button', {
        name: 'Remover Camisa de seda',
      }),
    );
    expect(derived('Defesa')).toBe('8');
    expect(saved()).toEqual(equipment([]));
    expect(document.activeElement).toBe(
      screen.getByRole('button', {
        name: 'Desfazer. Removido: Camisa de seda',
      }),
    );
  });

  it('keeps the second shield, with a warning, when Duplo Escudeiro goes', async () => {
    await openTab({
      classes: [
        {
          slug: 'guardiao',
          name: 'Guardião',
          benefit: null,
          skills: [
            { slug: 'duplo-escudeiro', name: 'Duplo Escudeiro', level: 1 },
          ],
        },
      ],
      equipment: equipment(['escudo-de-bronze', 'escudo-de-bronze'], {
        mainHand: 0,
        offHand: 1,
      }),
    });
    expect(derived('Defesa')).toBe('12');
    expect(region('Equipado').queryByText(/Duplo Escudeiro/)).toBeNull();

    fireEvent.click(screen.getByRole('tab', { name: 'Classes e Poderes' }));
    fireEvent.click(
      screen.getByRole('button', { name: 'Diminuir Duplo Escudeiro' }),
    );
    fireEvent.click(screen.getByRole('tab', { name: 'Equipamento' }));

    expect(
      region('Equipado').getByText(
        'Um escudo só vai na mão principal com o Poder Duplo Escudeiro. Ele não conta nos números.',
      ),
    ).toBeInTheDocument();
    expect(slot('Mão principal')).toHaveValue('0');
    expect(derived('Defesa')).toBe('10');
    expect(saved().items).toHaveLength(2);
    expect(saved().slots.mainHand).toBe('0');
  });

  it('shows a saved item the data no longer has, and removes it', async () => {
    await openTab({
      equipment: equipment(['sumiu', 'sumiu'], { mainHand: 0 }),
    });
    const missing = 'Entrada não encontrada: Lâmina Perdida';
    expect(
      region('Equipado').getByText(missing, { selector: 'p' }),
    ).toBeInTheDocument();
    expect(region('Mochila').getByText(missing)).toBeInTheDocument();
    expect(derived('Defesa')).toBe('8');
    for (const where of ['Equipado', 'Mochila']) {
      fireEvent.click(
        region(where).getByRole('button', {
          name: 'Remover Lâmina Perdida',
        }),
      );
    }
    expect(saved()).toEqual(equipment([]));
  });

  /** The Zênites field of the tab: the only place the money is edited. */
  const field = () => screen.getByLabelText('Zênites') as HTMLInputElement;
  const wallet = () => `Zênites: ${field().value} z`;

  it('edits the Zênites in the tab, once, and saves them', async () => {
    await openTab();
    expect(screen.getAllByLabelText('Zênites')).toHaveLength(1);
    expect(field()).toHaveValue(500);
    fireEvent.change(field(), { target: { value: '1200' } });
    expect(loadCharacter('a')!.zenit).toBe(1200);
    // Empty or negative keeps the last valid value; a huge one is cut.
    fireEvent.change(field(), { target: { value: '' } });
    fireEvent.change(field(), { target: { value: '-4' } });
    expect(loadCharacter('a')!.zenit).toBe(1200);
    fireEvent.change(field(), { target: { value: '1e17' } });
    expect(field()).toHaveValue(9999999);
    // It is not in Visão geral, nor in Jogar's Mesa.
    fireEvent.click(screen.getByRole('tab', { name: 'Visão geral' }));
    expect(screen.queryByLabelText('Zênites')).toBeNull();
  });

  it('takes the price from the Zênites and gives it back on removal', async () => {
    await openTab();
    expect(wallet()).toBe('Zênites: 500 z');
    add('Adaga de aço');
    expect(wallet()).toBe('Zênites: 350 z');
    expect(loadCharacter('a')!.zenit).toBe(350);
    fireEvent.click(
      region('Mochila').getByRole('button', { name: 'Remover Adaga de aço' }),
    );
    expect(wallet()).toBe('Zênites: 500 z');
  });

  it('gives nothing back for an item that was never paid for', async () => {
    await openTab({ equipment: equipment(['adaga-de-aco']) });
    fireEvent.click(
      region('Mochila').getByRole('button', { name: 'Remover Adaga de aço' }),
    );
    expect(wallet()).toBe('Zênites: 500 z');
  });

  it('disables "Adicionar" when the Zênites are not enough, and says why', async () => {
    await openTab({ zenit: 100 });
    const button = region('Adicionar item').getByRole('button', {
      name: 'Adicionar Adaga de aço',
    });
    expect(button).toHaveAttribute('aria-disabled', 'true');
    expect(button).toHaveAccessibleDescription(
      'Zênites insuficientes: custa 150 z.',
    );
    fireEvent.click(button);
    expect(saved().items).toHaveLength(0);
    expect(loadCharacter('a')!.zenit).toBe(100);
  });

  it('does not offer a rare item at level 5, and keeps an owned one', async () => {
    await openTab({
      level: 5,
      equipment: equipment(['anel-de-fogo'], { accessory: 0 }),
    });
    expect(offered('Anel de Fogo')).toBeNull();
    expect(offered('Anel de Prata')).toBeInTheDocument();
    expect(slot('Acessório')).toHaveValue('0');
  });

  it('offers a rare item from level 6', async () => {
    await openTab({ level: 6 });
    expect(offered('Anel de Fogo')).toBeInTheDocument();
    expect(
      screen.getByText(/o livro sugere 800 z de dinheiro inicial/),
    ).toBeInTheDocument();
  });

  it('filters the catalog by kind and by name, ignoring accents', async () => {
    await openTab();
    const catalog = region('Adicionar item');
    fireEvent.change(catalog.getByRole('combobox', { name: 'Tipo' }), {
      target: { value: 'armor' },
    });
    expect(offered('Camisa de seda')).toBeInTheDocument();
    expect(offered('Adaga de aço')).toBeNull();
    fireEvent.change(catalog.getByRole('combobox', { name: 'Tipo' }), {
      target: { value: '' },
    });
    fireEvent.change(catalog.getByRole('searchbox', { name: 'Nome' }), {
      target: { value: 'ACO' },
    });
    expect(offered('Adaga de aço')).toBeInTheDocument();
    expect(offered('Camisa de seda')).toBeNull();
    fireEvent.change(catalog.getByRole('searchbox', { name: 'Nome' }), {
      target: { value: 'zzz' },
    });
    expect(catalog.getByText('Nenhum item encontrado.')).toBeInTheDocument();
  });

  it('counts the items on Visão geral', async () => {
    await openTab({ equipment: equipment(['katana']) }, '?aba=geral');
    fireEvent.click(screen.getByRole('link', { name: 'Equipamento: 1 item' }));
    expect(screen.getByRole('tabpanel')).toHaveAccessibleName('Equipamento');
  });
});

describe('Equipamento catalog', () => {
  it('shows 20 results at a time', () => {
    const entries = Array.from(
      { length: 25 },
      (_, i) =>
        ({
          slug: `item-${i}`,
          name: `Item ${i}`,
          type: 'equipment',
          details: {
            kind: 'accessory',
            rarity: 'basic',
            martial: false,
            cost: 10,
          },
        }) as EntrySummary,
    );
    render(
      <MemoryRouter>
        <EquipmentCatalog
          character={newCharacter('a', '')}
          update={() => {}}
          entries={entries}
        />
      </MemoryRouter>,
    );
    const shown = () =>
      screen.getAllByRole('button', { name: /^Adicionar Item/ }).length;
    expect(shown()).toBe(20);
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar mais (5)' }));
    expect(shown()).toBe(25);
    expect(screen.queryByRole('button', { name: /Mostrar mais/ })).toBeNull();
  });
});

describe('Equipamento catalog: the unarmed attack', () => {
  it('is not sold: it has no price and fills every empty hand', () => {
    const weapon = (slug: string, name: string, cost: number | null) =>
      ({
        slug,
        name,
        type: 'equipment',
        details: {
          kind: 'weapon',
          rarity: 'basic',
          martial: false,
          cost,
          range: 'melee',
        },
      }) as unknown as EntrySummary;
    render(
      <MemoryRouter>
        <EquipmentCatalog
          character={newCharacter('a', '')}
          update={() => {}}
          entries={[
            weapon('ataque-desarmado', 'Ataque desarmado', null),
            weapon('adaga', 'Adaga', 100),
          ]}
        />
      </MemoryRouter>,
    );
    expect(
      screen.queryByRole('button', { name: 'Adicionar Ataque desarmado' }),
    ).toBeNull();
    expect(
      screen.getByRole('button', { name: 'Adicionar Adaga' }),
    ).toBeInTheDocument();
  });
});

describe('Equipamento tab: martial items in the shop', () => {
  const shop = () => region('Adicionar item');
  const button = (name: string) =>
    shop().getByRole('button', { name: `Adicionar ${name}` });
  const WHY = 'Nenhuma classe selecionada permite armaduras marciais.';

  it('disables "Adicionar" when no Class allows the item, and says why', async () => {
    await openTab();
    const add = button('Cota de placas');
    expect(add).toHaveAttribute('aria-disabled', 'true');
    expect(add).toHaveAccessibleDescription(WHY);
    fireEvent.click(add);
    expect(saved().items).toHaveLength(0);
  });

  it('writes the reason in the row, so a phone needs no hover', async () => {
    await openTab();
    const add = button('Cota de placas');
    const row = add.closest('li')!;
    expect(within(row).getByText(WHY)).toBeVisible();
    // Other rows say nothing.
    const free = button('Camisa de seda').closest('li')!;
    expect(within(free).queryByText(/Nenhuma classe/)).toBeNull();
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('hides what cannot be added on request, and says how many', async () => {
    await openTab();
    expect(button('Cota de placas')).toBeInTheDocument();
    const toggle = shop().getByRole('checkbox', {
      name: 'Ocultar o que não posso adicionar',
    });
    fireEvent.click(toggle);
    expect(shop().queryByRole('button', { name: 'Adicionar Cota de placas' }))
      .toBeNull();
    expect(button('Camisa de seda')).toBeInTheDocument();
    expect(shop().getByText(/\(\d+ ocultos?\)/)).toBeInTheDocument();
    fireEvent.click(toggle);
    expect(button('Cota de placas')).toBeInTheDocument();
  });

  it('leaves it enabled with the matching Class', async () => {
    await openTab({
      classes: [
        { slug: 'guardiao', name: 'Guardião', benefit: null, skills: [] },
      ],
    });
    const add = button('Cota de placas');
    expect(add).not.toHaveAttribute('aria-disabled');
    fireEvent.click(add);
    expect(saved().items).toHaveLength(1);
  });

  it('never blocks an item that is not martial', async () => {
    await openTab();
    expect(button('Camisa de seda')).not.toHaveAttribute('aria-disabled');
  });
});

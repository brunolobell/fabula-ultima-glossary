import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { CUSTOM_WEAPON_SLUG, newCharacter, type Character } from '../../lib/character/model';
import { loadCharacter, saveCharacter } from '../../lib/character/storage';
import { findEditor } from '../../test/editor';
import { mockApi } from '../../test/fixtures';

beforeEach(() => localStorage.clear());
afterEach(() => vi.unstubAllGlobals());

async function openTab(patch: Partial<Character> = {}) {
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
      <MemoryRouter initialEntries={['/criador-de-personagem/a?aba=equipamento']}>
        <App />
      </MemoryRouter>
    </QueryClientProvider>,
  );
  await findEditor();
}

const region = (name: string) => within(screen.getByRole('region', { name }));
const saved = () => loadCharacter('a')!;
const dialog = () => within(screen.getByRole('dialog'));
const openForge = () =>
  fireEvent.click(
    region('Adicionar item').getByRole('button', {
      name: 'Forjar arma personalizada',
    }),
  );
const pick = (name: RegExp) =>
  fireEvent.click(dialog().getByRole('checkbox', { name }));
const save = () => dialog().getByRole('button', { name: /^(Forjar e adicionar|Salvar alterações)$/ });

/** Three customizations that need no Class benefit: 300z, Defesa +2, fire. */
function pickPlain() {
  pick(/^Certeira/);
  pick(DEFESA);
  pick(/^Elemental/);
  fireEvent.change(dialog().getByRole('combobox', { name: 'Tipo de dano' }), {
    target: { value: 'fogo' },
  });
}
const DEFESA = /^Aumento na Defesa(?! Mágica)/;

describe('Forjar arma personalizada (Equipamento tab)', () => {
  it('puts the button below the Nome field, at the end of the filter bar', async () => {
    await openTab();
    const section = screen.getByRole('region', { name: 'Adicionar item' });
    const button = within(section).getByRole('button', {
      name: 'Forjar arma personalizada',
    });
    const nome = within(section).getByRole('searchbox', { name: 'Nome' });
    const filter = within(section).getByRole('button', { name: /^Preço/ });
    const after = (a: Node, b: Node) =>
      a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING;
    expect(after(nome, button)).toBeTruthy();
    expect(after(filter, button)).toBeTruthy();
    expect(button.parentElement?.parentElement).toBe(
      filter.parentElement,
    );
  });

  it('forges a weapon: named, in the Mochila, price taken from the zênites', async () => {
    await openTab();
    openForge();
    expect(dialog().getByLabelText('Nome da arma')).toHaveValue('Arma personalizada');
    expect(save()).toHaveAttribute('aria-disabled', 'true');
    pickPlain();
    expect(save()).not.toHaveAttribute('aria-disabled');
    fireEvent.change(dialog().getByLabelText('Nome da arma'), {
      target: { value: 'Lâmina da Aurora' },
    });
    fireEvent.click(save());

    expect(screen.queryByRole('dialog')).toBeNull();
    const item = saved().equipment.items[0];
    expect(item).toMatchObject({
      slug: CUSTOM_WEAPON_SLUG,
      name: 'Lâmina da Aurora',
      paid: 300,
    });
    expect(item.custom?.stats[0]).toMatchObject({
      defense: 2,
      damageType: 'fogo',
    });
    expect(saved().zenit).toBe(200);
    expect(screen.getByLabelText('Zênites')).toHaveValue(200);
    expect(region('Mochila').getByText('Lâmina da Aurora')).toBeInTheDocument();
    expect(region('Mochila').getByText(/Personalizada/)).toBeInTheDocument();
    expect(region('Mochila').getByRole('listitem')).toHaveTextContent(
      /dano RA \+ 7 fogo/,
    );
    expect(
      screen.getByText('Forjada e adicionada à Mochila: Lâmina da Aurora.'),
    ).toBeInTheDocument();
  });

  it('uses "Arma personalizada" when the name is blank', async () => {
    await openTab();
    openForge();
    pickPlain();
    fireEvent.change(dialog().getByLabelText('Nome da arma'), {
      target: { value: '  ' },
    });
    fireEvent.click(save());
    expect(saved().equipment.items[0].name).toBe('Arma personalizada');
  });

  it('is blocked while the zênites are not enough, and says why', async () => {
    await openTab({ zenit: 299 });
    openForge();
    pickPlain();
    expect(save()).toHaveAttribute('aria-disabled', 'true');
    expect(save()).toHaveAccessibleDescription('Zênites insuficientes: custa 300 z.');
    fireEvent.click(save());
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(saved().equipment.items).toHaveLength(0);
    expect(saved().zenit).toBe(299);
  });

  it('is blocked for a martial weapon no Class allows', async () => {
    await openTab();
    openForge();
    // Poderosa does not work on Adagas, the first category.
    fireEvent.change(dialog().getByRole('combobox', { name: 'Categoria' }), {
      target: { value: 'Espadas' },
    });
    pick(/^Poderosa/);
    pick(/^Certeira/);
    pick(DEFESA);
    expect(save()).toHaveAttribute('aria-disabled', 'true');
    expect(save()).toHaveAccessibleDescription(
      'Nenhuma classe selecionada permite armas corpo a corpo marciais.',
    );
  });

  it('is blocked while the weapon is incomplete', async () => {
    await openTab();
    openForge();
    pick(/^Certeira/);
    expect(save()).toHaveAttribute('aria-disabled', 'true');
    expect(save()).toHaveAccessibleDescription(
      'Complete a arma: faltam escolhas (veja o resultado).',
    );
  });

  it('cancelling forges nothing', async () => {
    await openTab();
    openForge();
    pickPlain();
    fireEvent.click(dialog().getByRole('button', { name: 'Cancelar' }));
    expect(saved().equipment.items).toHaveLength(0);
    expect(saved().zenit).toBe(500);
  });

  it('equips the weapon in the main hand, with its Defesa bonuses', async () => {
    await openTab();
    openForge();
    pickPlain();
    fireEvent.click(save());
    const select = region('Equipado').getByRole('combobox', {
      name: 'Mão principal',
    }) as HTMLSelectElement;
    const option = [...select.options].find(
      (o) => o.textContent === 'Arma personalizada',
    )!;
    fireEvent.change(select, { target: { value: option.value } });
    expect(
      region('Personagem').getByRole('definition', { name: 'Defesa' }),
    ).toHaveTextContent('10');
    expect(
      region('Equipado').getByRole('combobox', { name: 'Mão secundária' }),
    ).toBeDisabled();
  });

  it('removes the weapon and refunds what it cost', async () => {
    await openTab();
    openForge();
    pickPlain();
    fireEvent.click(save());
    expect(saved().zenit).toBe(200);
    fireEvent.click(
      region('Mochila').getByRole('button', { name: 'Remover Arma personalizada' }),
    );
    expect(saved().equipment.items).toHaveLength(0);
    expect(saved().zenit).toBe(500);
  });

  it('edits the weapon: prefilled, and only the price difference is charged', async () => {
    await openTab();
    openForge();
    pickPlain();
    fireEvent.click(save());
    expect(saved().zenit).toBe(200);

    fireEvent.click(
      region('Mochila').getByRole('button', { name: 'Editar Arma personalizada' }),
    );
    expect(screen.getByRole('dialog', { name: 'Editar arma personalizada' })).toBeInTheDocument();
    expect(dialog().getByLabelText('Nome da arma')).toHaveValue('Arma personalizada');
    expect(dialog().getByRole('checkbox', { name: /^Certeira/ })).toBeChecked();
    expect(dialog().getByText(/Já pago: 300 z/)).toBeInTheDocument();

    // Mutável costs 100z more: it takes a slot, so drop one and add it.
    pick(/^Certeira/);
    pick(/^Mutável/);
    expect(dialog().getByText(/Cobra mais 100z/)).toBeInTheDocument();
    fireEvent.change(dialog().getByLabelText('Nome da arma'), {
      target: { value: 'Lâmina' },
    });
    // Form II still needs its customizations.
    expect(save()).toHaveAttribute('aria-disabled', 'true');
  });

  it('edits the weapon and keeps it in its slot', async () => {
    const forms = (await import('../../lib/weaponForge')).emptyForms;
    const rules = (await import('../../../../api/src/database/seed-data/weapon-forge-data')).customWeaponRules;
    const { computeCustom } = await import('../../lib/weaponForge');
    const { weaponFromForms } = await import('../../lib/character/customWeapon');
    const f = forms(rules);
    f[0] = {
      ...f[0],
      category: 'Espadas',
      customizations: ['certeira', 'aumento-na-defesa', 'elemental'],
      damageType: 'gelo',
    };
    const weapon = weaponFromForms(computeCustom(rules, f), f);
    const base = newCharacter('a', '2026-01-01T00:00:00.000Z');
    await openTab({
      zenit: 200,
      equipment: {
        items: [
          { id: 'w1', slug: CUSTOM_WEAPON_SLUG, name: 'Lâmina', paid: 300, custom: weapon },
        ],
        slots: { ...base.equipment.slots, mainHand: 'w1' },
      },
    });
    // In its slot: name, Personalizada tag, numbers and an Editar button.
    expect(
      region('Equipado').getByRole('button', { name: 'Editar Lâmina' }),
    ).toBeInTheDocument();
    fireEvent.click(region('Equipado').getByRole('button', { name: 'Editar Lâmina' }));
    // Change the damage type: same price, so nothing is charged.
    fireEvent.change(dialog().getByRole('combobox', { name: 'Tipo de dano' }), {
      target: { value: 'fogo' },
    });
    expect(dialog().getByText(/Sem diferença de preço/)).toBeInTheDocument();
    fireEvent.click(save());
    expect(saved().zenit).toBe(200);
    expect(saved().equipment.slots.mainHand).toBe('w1');
    expect(saved().equipment.items[0].custom?.stats[0].damageType).toBe('fogo');
    expect(
      screen.getByText('Arma atualizada: Lâmina.'),
    ).toBeInTheDocument();
  });
});

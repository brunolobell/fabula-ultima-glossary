import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { App } from '../../App';
import { newCharacter, type Character } from '../../lib/character/model';
import { loadCharacter, saveCharacter } from '../../lib/character/storage';
import { mockApi } from '../../test/fixtures';
import { findEditor, findPinnedToolbar } from '../../test/editor';

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

const PHONE = '(max-width: 639px)';

/** A `matchMedia` that says whether the viewport is below `sm`. */
function viewport(phone: boolean) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: query === PHONE && phone,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
    dispatchEvent: () => false,
  }));
}

const ELEMENTALISTA = {
  slug: 'elementalista',
  name: 'Elementalista',
  benefit: null,
  skills: [{ slug: 'magia-elemental', name: 'Magia Elemental', level: 1 }],
};

async function open(patch: Partial<Character> = {}, query = '?modo=jogar') {
  mockApi({ builder: true });
  saveCharacter({
    ...newCharacter('a', '2026-01-01T00:00:00.000Z'),
    name: 'Lyra',
    classes: [ELEMENTALISTA],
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
  return findEditor();
}

const readout = (name: string) =>
  within(screen.getByRole('region', { name: 'Personagem' })).getByRole('button', {
    name,
  });
const stored = () => loadCharacter('a')!.current;

describe('Jogar vitals on a phone: three columns', () => {
  it('shows a readout and a decrease and increase per number, and no field', async () => {
    viewport(true);
    await open();
    expect(readout('PV 45/45')).toHaveAttribute('aria-expanded', 'false');
    expect(readout('PM 50/50')).toBeInTheDocument();
    expect(readout('PI 6/6')).toBeInTheDocument();
    for (const label of ['PV', 'PM', 'PI']) {
      expect(screen.getByRole('button', { name: `Diminuir ${label}` })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: `Aumentar ${label}` })).toBeInTheDocument();
    }
    expect(screen.queryByLabelText('PV atual')).toBeNull();
    expect(screen.getAllByRole('group', { name: /^P[VMI]$/ })).toHaveLength(3);
  });

  it('keeps the blocks with their own field from sm up (and where matchMedia is missing)', async () => {
    viewport(false);
    await open();
    expect(screen.getByLabelText('PV atual')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'PV 45/45' })).toBeNull();
  });

  it('steps by one, stops at 0 and at the maximum, and stores the maximum as full', async () => {
    viewport(true);
    await open();
    const down = () => screen.getByRole('button', { name: 'Diminuir PV' });
    const up = () => screen.getByRole('button', { name: 'Aumentar PV' });
    // Full: increasing is a no-op and stores nothing.
    expect(up()).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(up());
    expect(stored().pv).toBeNull();
    fireEvent.click(down());
    expect(stored().pv).toBe(44);
    expect(readout('PV 44/45')).toBeInTheDocument();
    fireEvent.click(up());
    expect(stored().pv).toBeNull();
    // Down to 0 and no further.
    fireEvent.click(readout('PV 45/45'));
    fireEvent.click(screen.getByRole('button', { name: 'Diminuir PV em 5' }));
    for (let i = 0; i < 9; i++)
      fireEvent.click(screen.getByRole('button', { name: 'Diminuir PV em 5' }));
    expect(stored().pv).toBe(0);
    expect(down()).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(down());
    expect(stored().pv).toBe(0);
  });

  it('opens the quick panel for one number, with -5, -1, the field, +1, +5 and Fechar', async () => {
    viewport(true);
    await open();
    fireEvent.click(readout('PV 45/45'));
    expect(readout('PV 45/45')).toHaveAttribute('aria-expanded', 'true');
    const panel = within(screen.getByRole('group', { name: 'Ajustar PV' }));
    expect(
      panel.getAllByRole('button').map((b) => b.getAttribute('aria-label') ?? b.textContent),
    ).toEqual([
      'Diminuir PV em 5',
      'Diminuir PV em 1',
      'Aumentar PV em 1',
      'Aumentar PV em 5',
      'Fechar',
      'Dano',
      'Cura',
    ]);
    expect(panel.getByLabelText('PV atual')).toHaveValue(45);
    // One number at a time.
    fireEvent.click(readout('PM 50/50'));
    expect(screen.queryByRole('group', { name: 'Ajustar PV' })).toBeNull();
    expect(screen.getByRole('group', { name: 'Ajustar PM' })).toBeInTheDocument();
    expect(screen.getAllByLabelText(/ atual$/)).toHaveLength(1);
  });

  it('types an exact value, cut to the maximum, and stores full as null', async () => {
    viewport(true);
    await open();
    fireEvent.click(readout('PM 50/50'));
    const field = screen.getByLabelText('PM atual');
    fireEvent.change(field, { target: { value: '12' } });
    expect(stored().pm).toBe(12);
    expect(readout('PM 12/50')).toBeInTheDocument();
    fireEvent.change(field, { target: { value: '900' } });
    expect(stored().pm).toBeNull();
    expect(field).toHaveValue(50);
    fireEvent.click(screen.getByRole('button', { name: 'Diminuir PM em 5' }));
    fireEvent.click(screen.getByRole('button', { name: 'Diminuir PM em 5' }));
    expect(stored().pm).toBe(40);
    for (let i = 0; i < 12; i++)
      fireEvent.click(screen.getByRole('button', { name: 'Diminuir PM em 5' }));
    expect(stored().pm).toBe(0);
  });

  it('describes the field by its maximum, and the PV field by Crise too', async () => {
    viewport(true);
    await open();
    fireEvent.click(readout('PV 45/45'));
    expect(screen.getByLabelText('PV atual')).toHaveAccessibleDescription(
      'Máximo 45 Crise em 22 PV',
    );
    fireEvent.click(readout('PI 6/6'));
    expect(screen.getByLabelText('PI atual')).toHaveAccessibleDescription('Máximo 6');
  });

  it('applies an amount as Dano or Cura (PV) and Gastar or Recuperar (PM, PI), then clears the field', async () => {
    viewport(true);
    await open();
    fireEvent.click(readout('PV 45/45'));
    const value = () => screen.getByLabelText('Valor');
    fireEvent.change(value(), { target: { value: '17' } });
    fireEvent.click(screen.getByRole('button', { name: 'Dano' }));
    expect(stored().pv).toBe(28);
    expect(readout('PV 28/45')).toBeInTheDocument();
    expect(value()).toHaveValue(null);
    fireEvent.change(value(), { target: { value: '10' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cura' }));
    expect(stored().pv).toBe(38);
    // Past the maximum it is full again.
    fireEvent.change(value(), { target: { value: '99' } });
    fireEvent.click(screen.getByRole('button', { name: 'Cura' }));
    expect(stored().pv).toBeNull();
    fireEvent.click(readout('PM 50/50'));
    expect(screen.queryByRole('button', { name: 'Dano' })).toBeNull();
    fireEvent.change(value(), { target: { value: '8' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gastar' }));
    expect(stored().pm).toBe(42);
    fireEvent.change(value(), { target: { value: '3' } });
    fireEvent.click(screen.getByRole('button', { name: 'Recuperar' }));
    expect(stored().pm).toBe(45);
    fireEvent.click(readout('PI 6/6'));
    expect(value()).toHaveValue(null);
    fireEvent.change(value(), { target: { value: '9' } });
    fireEvent.click(screen.getByRole('button', { name: 'Gastar' }));
    expect(stored().pi).toBe(0);
  });

  it('applies Dano on Enter, keeps the focus in the field, and ignores a blank or zero amount', async () => {
    viewport(true);
    await open();
    fireEvent.click(readout('PV 45/45'));
    const field = screen.getByLabelText('Valor');
    field.focus();
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(stored().pv).toBeNull();
    expect(screen.getByRole('button', { name: 'Dano' })).toHaveAttribute('aria-disabled', 'true');
    fireEvent.change(field, { target: { value: '0' } });
    fireEvent.click(screen.getByRole('button', { name: 'Dano' }));
    expect(stored().pv).toBeNull();
    fireEvent.change(field, { target: { value: '12' } });
    expect(screen.getByRole('button', { name: 'Dano' })).toHaveAttribute('aria-disabled', 'false');
    fireEvent.keyDown(field, { key: 'Enter' });
    expect(stored().pv).toBe(33);
    expect(field).toHaveValue(null);
    expect(field).toHaveFocus();
    // Escape in the field still closes the panel and returns the focus.
    fireEvent.keyDown(field, { key: 'Escape' });
    expect(screen.queryByRole('group', { name: 'Ajustar PV' })).toBeNull();
    expect(readout('PV 33/45')).toHaveFocus();
  });

  it('says the new number after an amount, not after typing it', async () => {
    viewport(true);
    await open();
    const strip = () =>
      screen
        .getByRole('region', { name: 'Personagem' })
        .querySelector('.vital-compact [role="status"]')!;
    fireEvent.click(readout('PV 45/45'));
    fireEvent.change(screen.getByLabelText('Valor'), { target: { value: '17' } });
    expect(strip()).toBeEmptyDOMElement();
    fireEvent.click(screen.getByRole('button', { name: 'Dano' }));
    expect(strip()).toHaveTextContent('PV 28/45');
  });

  it('closes on Fechar and on Escape, and gives the focus back to the readout', async () => {
    viewport(true);
    await open();
    fireEvent.click(readout('PM 50/50'));
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(screen.queryByRole('group', { name: 'Ajustar PM' })).toBeNull();
    expect(readout('PM 50/50')).toHaveFocus();
    fireEvent.click(readout('PM 50/50'));
    fireEvent.keyDown(screen.getByLabelText('PM atual'), { key: 'Escape' });
    expect(screen.queryByRole('group', { name: 'Ajustar PM' })).toBeNull();
    expect(readout('PM 50/50')).toHaveFocus();
  });

  it('says the new number after a tap on a step, and nothing on opening or closing', async () => {
    viewport(true);
    await open();
    const strip = () =>
      screen
        .getByRole('region', { name: 'Personagem' })
        .querySelector('.vital-compact [role="status"]')!;
    expect(strip()).toBeEmptyDOMElement();
    fireEvent.click(readout('PV 45/45'));
    expect(strip()).toBeEmptyDOMElement();
    fireEvent.click(screen.getByRole('button', { name: 'Diminuir PV em 5' }));
    expect(strip()).toHaveTextContent('PV 40/45');
    fireEvent.click(screen.getByRole('button', { name: 'Fechar' }));
    expect(strip()).toBeEmptyDOMElement();
  });

  it('holds a slot for Crise on PV and fills it at half the PV or less', async () => {
    viewport(true);
    await open();
    const slot = () =>
      screen.getByRole('group', { name: 'PV' }).querySelector('[data-crisis-slot]')!;
    expect(slot()).toBeEmptyDOMElement();
    expect(
      screen.getByRole('group', { name: 'PM' }).querySelector('[data-crisis-slot]'),
    ).toBeNull();
    fireEvent.click(readout('PV 45/45'));
    fireEvent.change(screen.getByLabelText('PV atual'), { target: { value: '22' } });
    expect(slot().querySelector('svg')).not.toBeNull();
    expect(readout('PV 22/45, Crise')).toBeInTheDocument();
    expect(slot()).toHaveAttribute('title', 'Crise em 22 PV');
  });

  it('shows three-digit numbers whole', async () => {
    viewport(true);
    await open({ adjustments: [{ stat: 'pv', value: 255, note: '' }] });
    expect(readout('PV 300/300')).toHaveTextContent('300/300');
  });

  it('leaves Montar as the read-only chips', async () => {
    viewport(true);
    await open({}, '?modo=montar');
    expect(screen.queryByRole('button', { name: 'PV 45/45' })).toBeNull();
    expect(screen.queryByLabelText('PV atual')).toBeNull();
  });
});

describe('The pinned strip on a phone', () => {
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

  it('gives its quick row the exact number too, the header having none', async () => {
    viewport(true);
    vi.stubGlobal('IntersectionObserver', ScrolledPast);
    await open();
    await findPinnedToolbar();
    fireEvent.click(within(toolbar()).getByRole('button', { name: 'PV 45/45' }));
    const panel = within(screen.getByRole('group', { name: 'Ajustar PV' }));
    fireEvent.change(panel.getByLabelText('PV atual'), { target: { value: '30' } });
    expect(stored().pv).toBe(30);
    // One field in the page: the header's columns are out of sight and closed.
    expect(screen.getAllByLabelText('PV atual')).toHaveLength(1);
  });

  it('applies an amount from the quick row, and says the new number', async () => {
    viewport(true);
    vi.stubGlobal('IntersectionObserver', ScrolledPast);
    await open();
    await findPinnedToolbar();
    fireEvent.click(within(toolbar()).getByRole('button', { name: 'PV 45/45' }));
    const panel = within(screen.getByRole('group', { name: 'Ajustar PV' }));
    fireEvent.change(panel.getByLabelText('Valor'), { target: { value: '17' } });
    fireEvent.click(panel.getByRole('button', { name: 'Dano' }));
    expect(stored().pv).toBe(28);
    const spoken = within(
      toolbar().closest<HTMLElement>('[data-pinned-play]')!,
    ).getByRole('status');
    expect(spoken).toHaveTextContent('PV 28/45');
    expect(panel.getByLabelText('Valor')).toHaveValue(null);
  });

  it('keeps the quick row without a field from sm up, where the header has one', async () => {
    viewport(false);
    vi.stubGlobal('IntersectionObserver', ScrolledPast);
    await open();
    await findPinnedToolbar();
    fireEvent.click(within(toolbar()).getByRole('button', { name: 'PV 45/45' }));
    const panel = within(screen.getByRole('group', { name: 'Ajustar PV' }));
    expect(panel.queryByLabelText('PV atual')).toBeNull();
    expect(screen.getAllByLabelText('PV atual')).toHaveLength(1);
  });
});

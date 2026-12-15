import { act, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { newCharacter, type Character } from '../../lib/character/model';
import {
  implicitView,
  MODE_STORAGE_KEY,
  readStoredMode,
  resolveView,
  TABS,
  tabSearch,
  tabsFor,
  useBuilderView,
  writeStoredMode,
} from './tabs';

beforeEach(() => localStorage.clear());

const withClass = (patch: Partial<Character> = {}): Character => ({
  ...newCharacter('a', '2026-01-01T00:00:00.000Z'),
  classes: [{ slug: 'elementalista', name: 'Elementalista', benefit: null, skills: [] }],
  ...patch,
});
const noClass = () => newCharacter('a', '2026-01-01T00:00:00.000Z');

const resolve = (query: string, character: Character) =>
  resolveView(new URLSearchParams(query), implicitView(character));

describe('the stored mode', () => {
  it('is read per character from its own key', () => {
    writeStoredMode('a', 'jogar');
    writeStoredMode('b', 'montar');
    expect(readStoredMode('a')).toBe('jogar');
    expect(readStoredMode('b')).toBe('montar');
    expect(readStoredMode('c')).toBeNull();
    expect(JSON.parse(localStorage.getItem(MODE_STORAGE_KEY)!)).toEqual({
      a: 'jogar',
      b: 'montar',
    });
  });

  it.each(['not json', '[1]', '"jogar"', '{"a":"flutuar"}', 'null'])(
    'ignores an unreadable value (%s) without throwing',
    (raw) => {
      localStorage.setItem(MODE_STORAGE_KEY, raw);
      expect(readStoredMode('a')).toBeNull();
      // And a write replaces it.
      writeStoredMode('a', 'jogar');
      expect(readStoredMode('a')).toBe('jogar');
    },
  );

  it('survives a storage that throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(readStoredMode('a')).toBeNull();
    expect(() => writeStoredMode('a', 'jogar')).not.toThrow();
    vi.restoreAllMocks();
  });
});

describe('resolveView: the order of the five rules', () => {
  it('1. takes a valid ?modo= first, even against the tab and the stored mode', () => {
    writeStoredMode('a', 'montar');
    expect(resolve('modo=jogar&aba=classes', withClass())).toEqual({
      mode: 'jogar',
      tab: 'mesa',
    });
    expect(resolve('modo=montar&aba=mesa', withClass())).toEqual({
      mode: 'montar',
      tab: 'geral',
    });
  });

  it('2. takes the mode a tab implies when ?modo= is missing or invalid', () => {
    writeStoredMode('a', 'jogar');
    for (const aba of ['geral', 'classes', 'caracteristicas'])
      expect(resolve(`aba=${aba}`, withClass()).mode).toBe('montar');
    expect(resolve('aba=mesa', withClass())).toEqual({
      mode: 'jogar',
      tab: 'mesa',
    });
    expect(resolve('modo=tudo&aba=classes', withClass()).mode).toBe('montar');
  });

  it('2. opens Jogar on Poderes for ?aba=poderes alone, whatever the stored mode', () => {
    writeStoredMode('a', 'montar');
    expect(resolve('aba=poderes', withClass())).toEqual({
      mode: 'jogar',
      tab: 'poderes',
    });
    expect(resolve('modo=jogar&aba=poderes', withClass())).toEqual({
      mode: 'jogar',
      tab: 'poderes',
    });
  });

  it('1. gives Montar its default tab for ?modo=montar&aba=poderes', () => {
    expect(resolve('modo=montar&aba=poderes', withClass())).toEqual({
      mode: 'montar',
      tab: 'geral',
    });
    expect(resolve('modo=montar&aba=poderes', noClass())).toEqual({
      mode: 'montar',
      tab: 'classes',
    });
  });

  it('2. leaves the mode alone for the tabs both modes have', () => {
    writeStoredMode('a', 'jogar');
    for (const aba of ['feiticos', 'equipamento', 'lacos'])
      expect(resolve(`aba=${aba}`, withClass())).toEqual({
        mode: 'jogar',
        tab: aba,
      });
    writeStoredMode('a', 'montar');
    expect(resolve('aba=lacos', withClass())).toEqual({
      mode: 'montar',
      tab: 'lacos',
    });
  });

  it('3. builds a character with no Class, whatever was stored', () => {
    writeStoredMode('a', 'jogar');
    expect(resolve('', noClass())).toEqual({ mode: 'montar', tab: 'classes' });
    expect(resolve('aba=feiticos', noClass()).mode).toBe('montar');
  });

  it('4. reopens a character with a Class in the last mode used on this device', () => {
    writeStoredMode('a', 'jogar');
    expect(resolve('', withClass())).toEqual({ mode: 'jogar', tab: 'mesa' });
  });

  it('5. defaults to Montar, on Visão geral for a character with a Class', () => {
    expect(resolve('', withClass())).toEqual({ mode: 'montar', tab: 'geral' });
  });

  it('falls back to the default tab of the mode for an unknown or foreign tab', () => {
    expect(resolve('aba=nada', withClass()).tab).toBe('geral');
    expect(resolve('modo=jogar&aba=caracteristicas', withClass()).tab).toBe(
      'mesa',
    );
    expect(resolve('modo=montar&aba=mesa', noClass()).tab).toBe('classes');
  });
});

describe('the purpose line of each tab', () => {
  it('exists for every tab, short and without an em dash', () => {
    for (const t of TABS) {
      const text = t.purpose(noClass());
      expect(text.length, t.id).toBeGreaterThan(10);
      expect(text.length, t.id).toBeLessThanOrEqual(100);
      expect(text, t.id).not.toContain('\u2014');
    }
  });

  it('takes the Laços maximum from the character, never from the copy', () => {
    const lacos = TABS.find((t) => t.id === 'lacos')!;
    const at = (bonds: number) =>
      lacos.purpose({ ...noClass(), initial: { pv: 0, pm: 0, pi: 0, bonds } });
    expect(at(6)).toMatch(/^Até 6 Laços;/);
    expect(at(3)).toMatch(/^Até 3 Laços;/);
    expect(at(1)).toMatch(/^Até 1 Laço;/);
  });
});

describe('tabs of each mode and tabSearch', () => {
  it('lists the tabs of Montar and of Jogar in order', () => {
    expect(tabsFor('montar').map((t) => t.label)).toEqual([
      'Visão geral',
      'Classes e Poderes',
      'Feitiços',
      'Características',
      'Equipamento',
      'Laços',
    ]);
    expect(tabsFor('jogar').map((t) => t.label)).toEqual([
      'Mesa',
      'Poderes',
      'Feitiços',
      'Equipamento',
      'Laços',
    ]);
  });

  it('writes the mode when given, and the tab unless it is Mesa in Jogar', () => {
    expect(tabSearch('classes')).toBe('?aba=classes');
    expect(tabSearch('geral')).toBe('?aba=geral');
    expect(tabSearch('feiticos', 'montar')).toBe('?modo=montar&aba=feiticos');
    expect(tabSearch('mesa', 'jogar')).toBe('?modo=jogar');
    expect(tabSearch('lacos', 'jogar')).toBe('?modo=jogar&aba=lacos');
    expect(tabSearch('poderes', 'jogar')).toBe('?modo=jogar&aba=poderes');
  });
});

describe('useBuilderView', () => {
  function Probe({ character }: { character: Character }) {
    const view = useBuilderView(character);
    const { search } = useLocation();
    return (
      <div>
        <p data-testid="view">
          {view.mode}:{view.tab}
        </p>
        <p data-testid="search">{search}</p>
        <button onClick={() => view.selectMode('jogar')}>jogar</button>
        <button onClick={() => view.selectMode('montar')}>montar</button>
        <button onClick={() => view.selectMode('montar', 'classes')}>
          montar-classes
        </button>
        <button onClick={() => view.selectTab('feiticos')}>feiticos</button>
        <button onClick={() => view.selectTab('geral')}>geral</button>
      </div>
    );
  }
  const show = (path: string, character: Character) =>
    render(
      <MemoryRouter initialEntries={[path]}>
        <Probe character={character} />
      </MemoryRouter>,
    );
  const view = () => screen.getByTestId('view').textContent;
  const search = () => screen.getByTestId('search').textContent;

  it('writes ?modo= explicitly and the stored mode on a switch', () => {
    show('/x', withClass());
    expect(view()).toBe('montar:geral');
    fireEvent.click(screen.getByText('jogar'));
    expect(view()).toBe('jogar:mesa');
    expect(search()).toBe('?modo=jogar');
    expect(readStoredMode('a')).toBe('jogar');
  });

  it('keeps the tab the new mode also has, and drops the one it lacks', () => {
    show('/x?aba=feiticos', withClass());
    fireEvent.click(screen.getByText('jogar'));
    expect(view()).toBe('jogar:feiticos');
    expect(Object.fromEntries(new URLSearchParams(search()!))).toEqual({
      modo: 'jogar',
      aba: 'feiticos',
    });
    fireEvent.click(screen.getByText('montar'));
    expect(view()).toBe('montar:feiticos');
  });

  it('goes to the default tab of the new mode when the tab is not there', () => {
    show('/x?modo=montar&aba=classes', withClass());
    fireEvent.click(screen.getByText('jogar'));
    expect(search()).toBe('?modo=jogar');
    expect(view()).toBe('jogar:mesa');
  });

  it('keeps Jogar when a tab both modes have is picked after a link with only ?aba=poderes', () => {
    show('/x?aba=poderes', withClass());
    expect(view()).toBe('jogar:poderes');
    fireEvent.click(screen.getByText('feiticos'));
    expect(view()).toBe('jogar:feiticos');
    expect(Object.fromEntries(new URLSearchParams(search()!))).toEqual({
      modo: 'jogar',
      aba: 'feiticos',
    });
  });

  it('writes no ?modo= when the mode is the implicit one', () => {
    show('/x', withClass());
    fireEvent.click(screen.getByText('feiticos'));
    expect(search()).toBe('?aba=feiticos');
  });

  it('can switch to Montar on a given tab', () => {
    show('/x?modo=jogar', withClass());
    fireEvent.click(screen.getByText('montar-classes'));
    expect(view()).toBe('montar:classes');
  });

  it('leaves the default tab out of the URL', () => {
    show('/x?aba=feiticos', withClass());
    fireEvent.click(screen.getByText('geral'));
    expect(search()).toBe('');
    expect(view()).toBe('montar:geral');
  });

  it('does not move the Reader when the character gets its first Class', () => {
    writeStoredMode('a', 'jogar');
    const { rerender } = show('/x', noClass());
    expect(view()).toBe('montar:classes');
    act(() => {
      rerender(
        <MemoryRouter initialEntries={['/x']}>
          <Probe character={withClass()} />
        </MemoryRouter>,
      );
    });
    expect(view()).toBe('montar:classes');
  });
});

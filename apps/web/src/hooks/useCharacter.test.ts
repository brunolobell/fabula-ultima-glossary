import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  newCharacter,
  type Character,
} from '../lib/character/model';
import {
  deleteCharacter,
  loadCharacter,
  saveCharacter,
  STORAGE_KEY,
} from '../lib/character/storage';
import { useCharacter } from './useCharacter';

beforeEach(() => localStorage.clear());

const CLASS = {
  slug: 'elementalista',
  name: 'Elementalista',
  benefit: null,
  skills: [{ slug: 'magia-elemental', name: 'Magia Elemental', level: 2 }],
};

function seed(patch: Partial<Character> = {}) {
  saveCharacter({
    ...newCharacter('a', '2026-01-01T00:00:00.000Z'),
    name: 'Lyra',
    classes: [CLASS],
    ...patch,
  });
}

const drop = (c: Character): Character => ({ ...c, classes: [] });
const rename = (name: string) => (c: Character) => ({ ...c, name });

const otherTabWrote = () =>
  act(() => {
    window.dispatchEvent(new StorageEvent('storage', { key: STORAGE_KEY }));
  });

describe('useCharacter: one step of undo', () => {
  it('offers the step an edit asks for and brings the exact character back', () => {
    seed();
    const { result } = renderHook(() => useCharacter('a'));
    const before = result.current.character!;
    expect(result.current.undo).toBeNull();

    act(() => result.current.update(drop, { undo: 'Removido: Elementalista' }));
    expect(result.current.character!.classes).toEqual([]);
    expect(result.current.undo).toEqual({ label: 'Removido: Elementalista' });
    expect(loadCharacter('a')!.classes).toEqual([]);

    act(() => result.current.undoLast());
    const { updatedAt, ...restored } = result.current.character!;
    const original = { ...before, updatedAt: undefined };
    delete original.updatedAt;
    expect(restored).toEqual(original);
    expect(updatedAt >= before.updatedAt).toBe(true);
    expect(result.current.undo).toBeNull();
    // Saved like any edit.
    expect(loadCharacter('a')!.classes).toEqual([CLASS]);
  });

  it('carries the row of the removed thing, for the focus after Desfazer', () => {
    seed();
    const { result } = renderHook(() => useCharacter('a'));
    act(() =>
      result.current.update(drop, {
        undo: 'Removido: Elementalista',
        row: 'class:elementalista',
      }),
    );
    expect(result.current.undo).toEqual({
      label: 'Removido: Elementalista',
      row: 'class:elementalista',
    });
    act(() => result.current.dismissUndo());
    expect(result.current.undo).toBeNull();
  });

  it('does not offer a step for an edit that asks for none', () => {
    seed();
    const { result } = renderHook(() => useCharacter('a'));
    act(() => result.current.update(rename('Nova')));
    expect(result.current.undo).toBeNull();
    act(() => result.current.undoLast());
    expect(result.current.character!.name).toBe('Nova');
  });

  it('drops the step on any other edit', () => {
    seed();
    const { result } = renderHook(() => useCharacter('a'));
    act(() => result.current.update(drop, { undo: 'x' }));
    act(() => result.current.update(rename('Outra')));
    expect(result.current.undo).toBeNull();
    act(() => result.current.undoLast());
    expect(result.current.character).toMatchObject({ name: 'Outra', classes: [] });
  });

  it('keeps the step when the edit changes nothing', () => {
    seed();
    const { result } = renderHook(() => useCharacter('a'));
    act(() => result.current.update(drop, { undo: 'x' }));
    act(() => result.current.update((c) => c));
    expect(result.current.undo).toEqual({ label: 'x' });
  });

  it('does not offer a step for a removal that changes nothing', () => {
    seed();
    const { result } = renderHook(() => useCharacter('a'));
    act(() => result.current.update((c) => c, { undo: 'x' }));
    expect(result.current.undo).toBeNull();
  });

  it('forgets the step on dismiss', () => {
    seed();
    const { result } = renderHook(() => useCharacter('a'));
    act(() => result.current.update(drop, { undo: 'x' }));
    act(() => result.current.dismissUndo());
    expect(result.current.undo).toBeNull();
    act(() => result.current.undoLast());
    expect(result.current.character!.classes).toEqual([]);
  });

  it('keeps one step: a second removal replaces the first', () => {
    seed();
    const { result } = renderHook(() => useCharacter('a'));
    act(() => {
      result.current.update(rename('Um'), { undo: 'um' });
      result.current.update(rename('Dois'), { undo: 'dois' });
    });
    expect(result.current.undo).toEqual({ label: 'dois' });
    act(() => result.current.undoLast());
    expect(result.current.character!.name).toBe('Um');
  });

  it('is forgotten when another tab saves a newer copy', () => {
    seed();
    const { result } = renderHook(() => useCharacter('a'));
    act(() => result.current.update(drop, { undo: 'x' }));
    saveCharacter({
      ...loadCharacter('a')!,
      name: 'Da outra aba',
      updatedAt: '2099-01-01T00:00:00.000Z',
    });
    otherTabWrote();
    expect(result.current.character!.name).toBe('Da outra aba');
    expect(result.current.undo).toBeNull();
    act(() => result.current.undoLast());
    expect(result.current.character!.name).toBe('Da outra aba');
    expect(loadCharacter('a')!.name).toBe('Da outra aba');
  });

  it('is kept when a storage event brings nothing newer', () => {
    seed();
    const { result } = renderHook(() => useCharacter('a'));
    act(() => result.current.update(drop, { undo: 'x' }));
    otherTabWrote();
    expect(result.current.undo).toEqual({ label: 'x' });
  });

  it('is forgotten when another tab deletes the character, and nothing is brought back', () => {
    seed();
    const { result } = renderHook(() => useCharacter('a'));
    act(() => result.current.update(drop, { undo: 'x' }));
    deleteCharacter('a');
    otherTabWrote();
    expect(result.current.deleted).toBe(true);
    expect(result.current.undo).toBeNull();
    act(() => result.current.undoLast());
    expect(loadCharacter('a')).toBeNull();
  });

  it('keeps fields a newer build wrote, like any save', () => {
    seed();
    const { result } = renderHook(() => useCharacter('a'));
    const all = JSON.parse(localStorage.getItem(STORAGE_KEY)!);
    all.a.futureField = { keep: true };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(all));
    act(() => result.current.update(drop, { undo: 'x' }));
    act(() => result.current.undoLast());
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).a.futureField).toEqual({
      keep: true,
    });
  });
});

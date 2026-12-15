import { useCallback, useEffect, useRef, useState } from 'react';
import type { Character } from '../lib/character/model';
import {
  hasStoredRecord,
  loadCharacter,
  saveCharacter,
  STORAGE_KEY,
} from '../lib/character/storage';

/** The one step that can be taken back: what it was, in words for the Reader. */
export interface Undo {
  label: string;
  /** Where the removed thing was, as `kind:key` (the `data-row` of its row). */
  row?: string;
}

/** What `update` may ask for besides the change itself. */
export interface UpdateOptions {
  /** Keep the character as it was, for one step, under this label. */
  undo?: string;
  /** The `data-row` of the row that goes away, so an undo can focus it again. */
  row?: string;
}

/**
 * One saved character, read from the browser. Every `update` stamps
 * `updatedAt` and writes it back; when the write fails the edit stays in memory
 * and `saveFailed` turns on. An update that returns the same object (a guarded
 * no-op) writes nothing.
 *
 * `update(fn, { undo: '…' })` also keeps the character as it was, for one
 * step: `undo` says what can be taken back and `undoLast()` brings the old
 * character back as one more edit (it is saved like any other, so a stale tab
 * and the stored record are handled by the same rules). Any other edit, a copy
 * from another tab, a deletion and `dismissUndo()` drop that step.
 *
 * Another tab may edit or delete the same character: on its `storage` event a
 * newer stored copy replaces the one in memory, and a deleted one turns
 * `deleted` on and stops the writes, so this tab never brings it back. Render
 * the editor with `key={id}`: the hook does not reload on a new id.
 */
export function useCharacter(id: string) {
  const [character, setCharacter] = useState(() => loadCharacter(id));
  const [saveFailed, setSaveFailed] = useState(false);
  const [deleted, setDeleted] = useState(false);
  const [undo, setUndo] = useState<Undo | null>(null);
  const saved = useRef(character);
  /** The newest character, so that two edits in one event build on each other. */
  const latest = useRef(character);
  const snapshot = useRef<Character | null>(null);

  const keepUndo = useCallback(
    (next: { label: string; row?: string; before: Character } | null) => {
      snapshot.current = next?.before ?? null;
      setUndo(next ? { label: next.label, row: next.row } : null);
    },
    [],
  );

  useEffect(() => {
    if (!character || deleted || character === saved.current) return;
    saved.current = character;
    setSaveFailed(!saveCharacter(character));
  }, [character, deleted]);

  useEffect(() => {
    if (deleted) keepUndo(null);
  }, [deleted, keepUndo]);

  useEffect(() => {
    const onStorage = (event: StorageEvent) => {
      // `key` is null when the other tab cleared the whole storage.
      if (event.key !== STORAGE_KEY && event.key !== null) return;
      if (!saved.current) return;
      const stored = loadCharacter(id);
      if (!stored) {
        // A record this build cannot read (a newer tab's field) is not a deletion.
        if (!hasStoredRecord(id)) setDeleted(true);
        return;
      }
      if (stored.updatedAt <= saved.current.updatedAt) return;
      saved.current = stored;
      latest.current = stored;
      // The step to take back belongs to a character that is gone.
      keepUndo(null);
      setCharacter(stored);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [id, keepUndo]);

  const update = useCallback(
    (fn: (c: Character) => Character, options?: UpdateOptions) => {
      const before = latest.current;
      if (!before) return;
      const next = fn(before);
      if (next === before) return;
      const stamped = { ...next, updatedAt: new Date().toISOString() };
      latest.current = stamped;
      keepUndo(
        options?.undo
          ? { label: options.undo, row: options.row, before }
          : null,
      );
      setCharacter(stamped);
    },
    [keepUndo],
  );

  const undoLast = useCallback(() => {
    const before = snapshot.current;
    if (!before) return;
    const restored = { ...before, updatedAt: new Date().toISOString() };
    latest.current = restored;
    keepUndo(null);
    setCharacter(restored);
  }, [keepUndo]);

  const dismissUndo = useCallback(() => keepUndo(null), [keepUndo]);

  return {
    character,
    update,
    undo,
    undoLast,
    dismissUndo,
    saveFailed,
    deleted,
  };
}

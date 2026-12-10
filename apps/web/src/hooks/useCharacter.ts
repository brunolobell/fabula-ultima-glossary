import { useCallback, useEffect, useRef, useState } from 'react';
import type { Character } from '../lib/character/model';
import {
  hasStoredRecord,
  loadCharacter,
  saveCharacter,
  STORAGE_KEY,
} from '../lib/character/storage';

/**
 * One saved character, read from the browser. Every `update` stamps
 * `updatedAt` and writes it back; when the write fails the edit stays in memory
 * and `saveFailed` turns on. An update that returns the same object (a guarded
 * no-op) writes nothing.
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
  const saved = useRef(character);

  useEffect(() => {
    if (!character || deleted || character === saved.current) return;
    saved.current = character;
    setSaveFailed(!saveCharacter(character));
  }, [character, deleted]);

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
      setCharacter(stored);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [id]);

  const update = useCallback((fn: (c: Character) => Character) => {
    setCharacter((prev) => {
      if (!prev) return prev;
      const next = fn(prev);
      return next === prev
        ? prev
        : { ...next, updatedAt: new Date().toISOString() };
    });
  }, []);

  return { character, update, saveFailed, deleted };
}

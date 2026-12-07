import { useCallback, useEffect, useRef, useState } from 'react';
import type { Character } from '../lib/character/model';
import { loadCharacter, saveCharacter } from '../lib/character/storage';

/**
 * One saved character, read once from the browser. Every `update` stamps
 * `updatedAt` and writes it back; when the write fails the edit stays in memory
 * and `saveFailed` turns on. An update that returns the same object (a guarded
 * no-op) writes nothing. Render the editor with `key={id}`: the hook does not
 * reload on a new id.
 */
export function useCharacter(id: string) {
  const [character, setCharacter] = useState(() => loadCharacter(id));
  const [saveFailed, setSaveFailed] = useState(false);
  const saved = useRef(character);

  useEffect(() => {
    if (!character || character === saved.current) return;
    saved.current = character;
    setSaveFailed(!saveCharacter(character));
  }, [character]);

  const update = useCallback((fn: (c: Character) => Character) => {
    setCharacter((prev) => {
      if (!prev) return prev;
      const next = fn(prev);
      return next === prev
        ? prev
        : { ...next, updatedAt: new Date().toISOString() };
    });
  }, []);

  return { character, update, saveFailed };
}

import { describe, expect, it } from 'vitest';
import { levelUp, setLevel } from './levels';
import { newCharacter, type Character } from './model';

const hurt = (patch: Partial<Character> = {}): Character => ({
  ...newCharacter('a', ''),
  level: 7,
  current: { pv: 20, pm: 30, pi: 3 },
  ...patch,
});

describe('current PV and PM follow the level', () => {
  it('rise by 1 per level gained; PI does not', () => {
    expect(setLevel(hurt(), 12).current).toEqual({ pv: 25, pm: 35, pi: 3 });
  });

  it('rise with the level-up button', () => {
    expect(levelUp(hurt({ exp: 10 })).current).toEqual({
      pv: 21,
      pm: 31,
      pi: 3,
    });
  });

  it('go down with the level, never below 0', () => {
    expect(setLevel(hurt(), 2).current).toEqual({ pv: 15, pm: 25, pi: 3 });
    const low = hurt({ current: { pv: 2, pm: null, pi: null } });
    expect(setLevel(low, 1).current.pv).toBe(0);
  });

  it('stay full when they were full', () => {
    const full = hurt({ current: { pv: null, pm: null, pi: null } });
    expect(setLevel(full, 12).current).toEqual(full.current);
  });

  it('are counted from where the typing started, not digit by digit', () => {
    const before = hurt({ current: { pv: 2, pm: 30, pi: null } });
    // Typing "12" passes through level 1.
    const typing = setLevel(before, 1, before);
    expect(setLevel(typing, 12, before).current.pv).toBe(7);
  });
});

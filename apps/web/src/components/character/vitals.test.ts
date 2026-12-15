import { describe, expect, it } from 'vitest';
import { newCharacter } from '../../lib/character/model';
import { computeStats } from '../../lib/character/stats';
import { AMOUNT_WORDS, applyAmount, parseAmount, withCurrent } from './vitals';

const ch = newCharacter('a', '2026-01-01T00:00:00.000Z');
const stats = computeStats(ch, () => undefined); // PV 45, PM 45, PI 6

describe('withCurrent', () => {
  it('stores a value below the maximum', () => {
    expect(withCurrent(ch, 'pv', 20, stats).current.pv).toBe(20);
  });

  it('stores the maximum, or more, as full (null)', () => {
    expect(withCurrent(ch, 'pv', 45, stats).current.pv).toBeNull();
    expect(withCurrent(ch, 'pv', 400, stats).current.pv).toBeNull();
  });

  it('cuts to 0 and to a whole number', () => {
    expect(withCurrent(ch, 'pm', -3, stats).current.pm).toBe(0);
    expect(withCurrent(ch, 'pm', 7.9, stats).current.pm).toBe(7);
  });

  it('changes only the one number', () => {
    const next = withCurrent({ ...ch, current: { pv: 5, pm: 6, pi: 1 } }, 'pi', 3, stats);
    expect(next.current).toEqual({ pv: 5, pm: 6, pi: 3 });
  });
});

describe('applyAmount', () => {
  const at = (pv: number | null) => ({ ...ch, current: { pv, pm: null, pi: null } });

  it('takes an amount off and puts it back', () => {
    expect(applyAmount(at(30), 'pv', 'subtract', 17, stats).current.pv).toBe(13);
    expect(applyAmount(at(13), 'pv', 'add', 17, stats).current.pv).toBe(30);
  });

  it('starts from the maximum when the current value is full (null)', () => {
    expect(applyAmount(at(null), 'pv', 'subtract', 17, stats).current.pv).toBe(28);
  });

  it('stops at 0 and at the maximum, and stores the maximum as full', () => {
    expect(applyAmount(at(5), 'pv', 'subtract', 99, stats).current.pv).toBe(0);
    expect(applyAmount(at(40), 'pv', 'add', 99, stats).current.pv).toBeNull();
  });

  it('changes only the one number', () => {
    const start = { ...ch, current: { pv: 5, pm: 6, pi: 1 } };
    expect(applyAmount(start, 'pm', 'subtract', 2, stats).current).toEqual({
      pv: 5,
      pm: 4,
      pi: 1,
    });
  });

  it('cuts a fraction and ignores a blank, zero, negative or non-numeric amount', () => {
    expect(applyAmount(at(30), 'pv', 'subtract', 2.9, stats).current.pv).toBe(28);
    for (const bad of [0, -4, 0.5, Number.NaN, Number.POSITIVE_INFINITY]) {
      const start = at(30);
      expect(applyAmount(start, 'pv', 'subtract', bad, stats)).toBe(start);
      expect(applyAmount(start, 'pv', 'add', bad, stats)).toBe(start);
    }
  });
});

describe('parseAmount', () => {
  it('reads a whole number of 1 or more', () => {
    expect(parseAmount('17')).toBe(17);
    expect(parseAmount(' 3 ')).toBe(3);
    expect(parseAmount('2.9')).toBe(2);
  });

  it('gives null for anything else', () => {
    for (const text of ['', ' ', '0', '-3', '0.4', 'abc', '1e999']) {
      expect(parseAmount(text)).toBeNull();
    }
  });
});

describe('AMOUNT_WORDS', () => {
  it('uses Dano and Cura for PV, Gastar and Recuperar for PM and PI', () => {
    expect(AMOUNT_WORDS.pv).toEqual({ subtract: 'Dano', add: 'Cura' });
    expect(AMOUNT_WORDS.pm).toEqual({ subtract: 'Gastar', add: 'Recuperar' });
    expect(AMOUNT_WORDS.pi).toEqual(AMOUNT_WORDS.pm);
  });
});

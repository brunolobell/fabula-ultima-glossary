import { describe, expect, it } from 'vitest';
import { newCharacter } from '../../lib/character/model';
import { computeStats } from '../../lib/character/stats';
import { withCurrent } from './vitals';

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

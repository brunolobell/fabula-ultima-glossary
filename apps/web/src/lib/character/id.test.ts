import { afterEach, describe, expect, it, vi } from 'vitest';
import { newId } from './id';

afterEach(() => vi.unstubAllGlobals());

const UUID =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

describe('newId', () => {
  it('uses crypto.randomUUID when the browser has it', () => {
    vi.stubGlobal('crypto', { randomUUID: () => 'from-random-uuid' });
    expect(newId()).toBe('from-random-uuid');
  });

  it('falls back to getRandomValues outside a secure context', () => {
    vi.stubGlobal('crypto', {
      getRandomValues: (bytes: Uint8Array) => bytes.fill(0xab),
    });
    const id = newId();
    expect(id).toMatch(UUID);
    expect(id).toBe('abababab-abab-4bab-abab-abababababab');
  });

  it('still makes distinct ids without any crypto', () => {
    vi.stubGlobal('crypto', undefined);
    const a = newId();
    expect(a).toMatch(UUID);
    expect(newId()).not.toBe(a);
  });
});

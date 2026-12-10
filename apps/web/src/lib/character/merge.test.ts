import { beforeEach, describe, expect, it } from 'vitest';
import { characterMarkdown } from './markdown';
import { newCharacter, type Character } from './model';
import { computeStats, currentDice } from './stats';
import {
  exportFile,
  loadCharacter,
  parseFile,
  saveCharacter,
  STORAGE_KEY,
} from './storage';

const NOW = '2026-12-08T00:00:00.000Z';
const stored = () => JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
const store = (record: object) =>
  localStorage.setItem(STORAGE_KEY, JSON.stringify({ a: record }));

const full = (): Character => ({
  ...newCharacter('a', NOW),
  equipment: {
    items: [{ id: 'i1', slug: 'placa-de-aco', name: 'Placa de aço' }],
    slots: { mainHand: null, offHand: null, armor: 'i1', accessory: null },
  },
  features: [
    { id: 'f1', kind: 'dance', name: 'Anjo', description: '', slug: null },
  ],
  bonds: [{ name: 'Safira', emotions: ['afeto'] }],
});

beforeEach(() => localStorage.clear());

describe('saving over a stored record', () => {
  it('keeps a field this version does not know', () => {
    store({ ...newCharacter('a', NOW), fromALaterVersion: [1] });
    saveCharacter({ ...loadCharacter('a')!, name: 'Lyra' });
    expect(stored().a).toMatchObject({ name: 'Lyra', fromALaterVersion: [1] });
  });

  it('drops the retired raises, so they are not applied twice', () => {
    store({
      ...newCharacter('a', NOW),
      level: 20,
      raises: { 20: 'vig', 40: null },
    });
    saveCharacter(loadCharacter('a')!);
    expect(stored().a).not.toHaveProperty('raises');
    expect(loadCharacter('a')!.attributes.vig).toBe(10);
  });
});

describe('equipment and features together', () => {
  it('survive the browser storage and a file', () => {
    saveCharacter(full());
    expect(loadCharacter('a')).toEqual(full());
    const file = parseFile(exportFile(full()), 'a', NOW);
    expect(file).toEqual({ ok: true, character: full() });
  });

  it('load empty from a record that has neither', () => {
    const record: Partial<Character> = newCharacter('a', NOW);
    delete record.equipment;
    delete record.features;
    store(record);
    expect(loadCharacter('a')).toEqual(newCharacter('a', NOW));
  });

  it('are copied as Markdown in the order of the tabs', () => {
    const ch = full();
    const stats = computeStats(ch, () => undefined);
    const md = characterMarkdown(ch, stats, currentDice(ch));
    const at = ['## Características', '## Equipamento', '## Laços'].map((h) =>
      md.indexOf(h),
    );
    expect(at.every((i) => i >= 0)).toBe(true);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
  });
});

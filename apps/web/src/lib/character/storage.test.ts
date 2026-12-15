import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { customWeaponRules } from '../../../../api/src/database/seed-data/weapon-forge-data';
import { computeCustom, emptyForms } from '../weaponForge';
import { weaponFromForms } from './customWeapon';
import { CUSTOM_WEAPON_SLUG, newCharacter, type Character } from './model';
import { addTypedSpell, type SpellGroup } from './spells';
import {
  FILE_FORMAT,
  FILE_VERSION,
  STORAGE_KEY,
  deleteCharacter,
  duplicateCharacter,
  exportFile,
  listCharacters,
  loadCharacter,
  parseFile,
  removeCharacter,
  restoreCharacter,
  saveCharacter,
} from './storage';

const T0 = '2026-01-01T00:00:00.000Z';
const T1 = '2026-02-01T00:00:00.000Z';
const T2 = '2026-03-01T00:00:00.000Z';

function full(id: string, now = T0): Character {
  return {
    ...newCharacter(id, now),
    name: 'Aria',
    pronouns: 'ela',
    level: 22,
    identity: 'Exploradora',
    theme: 'Busca',
    origin: 'Vila',
    attributes: { des: 10, vig: 8, ast: 12, von: 6 },
    conditions: ['lento', 'abalado'],
    guard: true,
    increased: ['des'],
    decreased: ['vig'],
    classes: [
      {
        slug: 'arcanista',
        name: 'Arcanista',
        benefit: 'mp',
        skills: [{ slug: 'bolt', name: 'Bolt', level: 3 }],
      },
      { slug: 'atirador', name: 'Atirador', benefit: null, skills: [] },
    ],
    heroicSkills: [{ slug: 'x', name: 'X' }],
    spells: [
      { source: 'magia-elemental', slug: 'raio', name: 'Raio', typed: null },
      {
        source: 'imitacao-magica',
        slug: null,
        name: 'Sopro Ácido',
        typed: {
          mpCost: '10',
          target: 'Uma criatura',
          duration: 'Instantânea',
          offensive: true,
          species: 'beast',
        },
      },
      {
        source: 'imitacao-magica',
        slug: null,
        name: 'Uivo',
        typed: {
          mpCost: '5',
          target: 'Você',
          duration: 'Cena',
          offensive: false,
          species: null,
        },
      },
    ],
    bonds: [{ name: 'Rei', emotions: ['admiracao', 'odio'] }],
    adjustments: [{ stat: 'pv', value: 5, note: 'item' }],
    exp: 12,
    fabulaPoints: 5,
    zenit: 340,
    current: { pv: 30, pm: null, pi: 2 },
    affinities: { fire: 'RS', physical: 'AB' },
  };
}

beforeEach(() => localStorage.clear());
afterEach(() => {
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('browser storage', () => {
  it('loads a stored slice 1 record with the defaults', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ old: { name: 'Antigo', level: 3, updatedAt: T0 } }),
    );
    expect(loadCharacter('old')).toMatchObject({
      name: 'Antigo',
      exp: 0,
      fabulaPoints: 3,
      zenit: 0,
      current: { pv: null, pm: null, pi: null },
      affinities: {},
      spells: [],
    });
  });

  it('saves a stored slice 1 record with no Spells normally', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ old: { name: 'Antigo', level: 3, updatedAt: T0 } }),
    );
    const ch = loadCharacter('old')!;
    expect(saveCharacter(ch)).toBe(true);
    expect(loadCharacter('old')).toEqual(ch);
  });

  it('saves and loads a character', () => {
    const ch = full('a');
    expect(saveCharacter(ch)).toBe(true);
    expect(loadCharacter('a')).toEqual(ch);
    expect(loadCharacter('missing')).toBeNull();
  });

  it('lists the newest updatedAt first', () => {
    saveCharacter(full('old', T0));
    saveCharacter(full('new', T2));
    saveCharacter(full('mid', T1));
    expect(listCharacters().map((c) => c.id)).toEqual(['new', 'mid', 'old']);
  });

  it('deletes a character', () => {
    saveCharacter(full('a'));
    saveCharacter(full('b'));
    deleteCharacter('a');
    expect(listCharacters().map((c) => c.id)).toEqual(['b']);
  });

  it('duplicates with a new id and "(cópia)"', () => {
    saveCharacter(full('a'));
    const copy = duplicateCharacter('a', 'b', T2);
    expect(copy).toMatchObject({
      id: 'b',
      name: 'Aria (cópia)',
      updatedAt: T2,
    });
    expect(loadCharacter('b')).toEqual(copy);
    expect(loadCharacter('a')?.name).toBe('Aria');
    expect(duplicateCharacter('nope', 'c', T2)).toBeNull();
  });

  it('names the copy of an unnamed character "Personagem sem nome (cópia)"', () => {
    saveCharacter({ ...full('a'), name: '  ' });
    expect(duplicateCharacter('a', 'b', T2)?.name).toBe(
      'Personagem sem nome (cópia)',
    );
  });

  it('returns false when setItem throws', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    expect(saveCharacter(full('a'))).toBe(false);
  });

  it('lists nothing when getItem throws', () => {
    saveCharacter(full('a'));
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked');
    });
    expect(listCharacters()).toEqual([]);
    expect(loadCharacter('a')).toBeNull();
  });

  it('lists nothing when storage holds junk', () => {
    localStorage.setItem(STORAGE_KEY, 'not json');
    expect(listCharacters()).toEqual([]);
    localStorage.setItem(STORAGE_KEY, '[1,2]');
    expect(listCharacters()).toEqual([]);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ a: 5, b: null }));
    expect(listCharacters()).toEqual([]);
  });

  it('keeps a malformed record when saving another character', () => {
    const odd = {
      name: 'Futuro',
      classes: [{ slug: 's', name: 'S', skills: [], benefit: 'novo' }],
      extra: 1,
    };
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ odd }));
    expect(saveCharacter(full('a'))).toBe(true);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).odd).toEqual(odd);
    expect(listCharacters().map((c) => c.id)).toEqual(['a']);
    deleteCharacter('a');
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).odd).toEqual(odd);
  });

  it('does not wipe the others when getItem throws', () => {
    saveCharacter(full('a'));
    const spy = vi
      .spyOn(Storage.prototype, 'getItem')
      .mockImplementation(() => {
        throw new Error('blocked');
      });
    expect(saveCharacter(full('b'))).toBe(false);
    deleteCharacter('a');
    spy.mockRestore();
    expect(listCharacters().map((c) => c.id)).toEqual(['a']);
  });

  it('does not overwrite unparseable storage', () => {
    localStorage.setItem(STORAGE_KEY, 'not json');
    expect(saveCharacter(full('a'))).toBe(false);
    deleteCharacter('a');
    expect(localStorage.getItem(STORAGE_KEY)).toBe('not json');
  });

  it('treats ids like __proto__ as plain keys', () => {
    expect(saveCharacter(full('__proto__'))).toBe(true);
    expect(saveCharacter(full('constructor'))).toBe(true);
    expect(loadCharacter('__proto__')?.id).toBe('__proto__');
    expect(loadCharacter('toString')).toBeNull();
    expect(
      listCharacters()
        .map((c) => c.id)
        .sort(),
    ).toEqual(['__proto__', 'constructor']);
    deleteCharacter('__proto__');
    expect(listCharacters().map((c) => c.id)).toEqual(['constructor']);
  });
});

describe('taking a deleted character back', () => {
  it('removes a character and restores it as it was, updatedAt included', () => {
    const ch = full('a', T1);
    saveCharacter(ch);
    saveCharacter(full('b', T2));
    const removed = removeCharacter('a');
    expect(removed?.id).toBe('a');
    expect(loadCharacter('a')).toBeNull();
    // Another character is saved meanwhile; it is not touched.
    expect(restoreCharacter(removed!)).toBe(true);
    expect(loadCharacter('a')).toEqual(ch);
    expect(listCharacters().map((c) => c.id)).toEqual(['b', 'a']);
  });

  it('keeps a field from a later version through remove and restore', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ a: { ...full('a'), future: { x: 1 } } }),
    );
    const removed = removeCharacter('a')!;
    expect(restoreCharacter(removed)).toBe(true);
    expect(JSON.parse(localStorage.getItem(STORAGE_KEY)!).a.future).toEqual({
      x: 1,
    });
  });

  it('returns null for a character that is not stored', () => {
    saveCharacter(full('a'));
    expect(removeCharacter('missing')).toBeNull();
    expect(listCharacters().map((c) => c.id)).toEqual(['a']);
  });

  it('does not replace a record stored under the id in the meantime', () => {
    saveCharacter(full('a', T0));
    const removed = removeCharacter('a')!;
    const newer = { ...full('a', T2), name: 'Outra aba' };
    saveCharacter(newer);
    expect(restoreCharacter(removed)).toBe(true);
    expect(loadCharacter('a')).toEqual(newer);
  });

  it('does not overwrite unparseable storage on remove or restore', () => {
    saveCharacter(full('a'));
    const removed = removeCharacter('a')!;
    localStorage.setItem(STORAGE_KEY, 'not json');
    expect(restoreCharacter(removed)).toBe(false);
    expect(removeCharacter('a')).toBeNull();
    expect(localStorage.getItem(STORAGE_KEY)).toBe('not json');
  });

  it('reports a failed write on restore and leaves storage alone', () => {
    saveCharacter(full('a'));
    saveCharacter(full('b'));
    const removed = removeCharacter('a')!;
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    expect(restoreCharacter(removed)).toBe(false);
    spy.mockRestore();
    expect(listCharacters().map((c) => c.id)).toEqual(['b']);
  });

  it('keeps the character when the write of a removal fails', () => {
    saveCharacter(full('a'));
    const spy = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full');
    });
    expect(removeCharacter('a')).toBeNull();
    spy.mockRestore();
    expect(listCharacters().map((c) => c.id)).toEqual(['a']);
  });

  it('treats ids like __proto__ as plain keys', () => {
    saveCharacter(full('__proto__'));
    const removed = removeCharacter('__proto__')!;
    expect(listCharacters()).toEqual([]);
    expect(restoreCharacter(removed)).toBe(true);
    expect(loadCharacter('__proto__')?.id).toBe('__proto__');
  });
});

describe('typed Spells with empty fields', () => {
  it('keeps one built by addTypedSpell through storage and the file', () => {
    const group: SpellGroup = {
      source: 'imitacao-magica',
      label: 'Imitação Mágica',
      grant: { lists: [], perLevel: 1, base: 2, known: true },
      size: 3,
      picks: [],
      over: 0,
      pickLists: {},
    };
    const ch = addTypedSpell(newCharacter('t', T0), group, 'Uivo', {
      mpCost: '',
      target: '',
      duration: '',
      offensive: false,
      species: null,
    });
    expect(ch.spells).toHaveLength(1);
    expect(saveCharacter(ch)).toBe(true);
    expect(loadCharacter('t')?.spells).toEqual(ch.spells);
    const result = parseFile(exportFile(ch), 'u', T1);
    expect(result.ok && result.character.spells).toEqual(ch.spells);
  });
});

describe('Valores iniciais', () => {
  it('load as no offsets and 6 Bonds from a record without them', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ old: { name: 'Antigo', level: 3, updatedAt: T0 } }),
    );
    expect(loadCharacter('old')!.initial).toEqual({
      pv: 0,
      pm: 0,
      pi: 0,
      bonds: 6,
    });
  });

  it('round-trip through storage and the file', () => {
    const ch = { ...full('a'), initial: { pv: 5, pm: -2, pi: 1, bonds: 8 } };
    expect(saveCharacter(ch)).toBe(true);
    expect(loadCharacter('a')!.initial).toEqual(ch.initial);
    expect(parseFile(exportFile(ch), 'n', T1)).toMatchObject({
      ok: true,
      character: { initial: ch.initial },
    });
  });

  it('fill a missing key from the default', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ a: { ...full('a'), initial: { pv: 3 } } }),
    );
    expect(loadCharacter('a')!.initial).toEqual({
      pv: 3,
      pm: 0,
      pi: 0,
      bonds: 6,
    });
  });

  it('reject a shape that is wrong, and Bonds beyond the limit', () => {
    const bad = (initial: unknown) =>
      parseFile(
        JSON.stringify({
          format: FILE_FORMAT,
          version: FILE_VERSION,
          character: { ...full('a'), initial },
        }),
        'n',
        T1,
      ).ok;
    expect(bad('x')).toBe(false);
    expect(bad({ pv: 1.5 })).toBe(false);
    expect(bad({ pm: '2' })).toBe(false);
    expect(bad({ bonds: 13 })).toBe(false);
    expect(bad({ bonds: -1 })).toBe(false);
    expect(bad({ pv: -5, bonds: 12 })).toBe(true);
  });
});

describe('numbers above the limit', () => {
  const huge = {
    ...full('a'),
    exp: 1e17,
    fabulaPoints: 10_000_000,
    zenit: 10_000_000.5,
    current: { pv: 1e17, pm: 1e300, pi: 2 },
    adjustments: [{ stat: 'pv', value: 1e17, note: '' }],
  };
  const clamped = {
    exp: 9_999_999,
    fabulaPoints: 9_999_999,
    zenit: 9_999_999,
    current: { pv: 9_999_999, pm: 9_999_999, pi: 2 },
    // Adjustments have no limit: any finite number loads as it is.
    adjustments: [{ stat: 'pv', value: 1e17, note: '' }],
  };

  it('loads a stored record, cut to the limit', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ a: huge }));
    expect(loadCharacter('a')).toMatchObject({ name: 'Aria', ...clamped });
  });

  it('imports a file, cut to the limit', () => {
    const text = JSON.stringify({
      format: FILE_FORMAT,
      version: FILE_VERSION,
      character: huge,
    });
    expect(parseFile(text, 'n', T1)).toMatchObject({
      ok: true,
      character: clamped,
    });
  });
});

describe('JSON file', () => {
  it('exports format and version', () => {
    const parsed = JSON.parse(exportFile(full('a')));
    expect(parsed.format).toBe(FILE_FORMAT);
    expect(parsed.version).toBe(FILE_VERSION);
    expect(parsed.character.id).toBe('a');
  });

  it('round-trips with a new id', () => {
    const ch = full('a');
    const r = parseFile(exportFile(ch), 'novo', T2);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.character).toEqual({ ...ch, id: 'novo', updatedAt: T2 });
  });

  it('fills missing fields from a new character', () => {
    const text = JSON.stringify({
      format: FILE_FORMAT,
      version: 1,
      character: { name: 'Só nome', level: 7 },
    });
    const r = parseFile(text, 'n', T1);
    expect(r).toEqual({
      ok: true,
      // A file without zênites predates the field: no money appears.
      character: {
        ...newCharacter('n', T1),
        name: 'Só nome',
        level: 7,
        zenit: 0,
      },
    });
  });

  it('loads a slice 1 file without the new fields with their defaults', () => {
    const slice1: Partial<Character> = full('a');
    for (const key of [
      'exp',
      'fabulaPoints',
      'zenit',
      'current',
      'affinities',
      'spells',
    ] as const) {
      delete slice1[key];
    }
    const text = JSON.stringify({
      format: FILE_FORMAT,
      version: 1,
      character: slice1,
    });
    const r = parseFile(text, 'n', T1);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.character).toMatchObject({
        exp: 0,
        fabulaPoints: 3,
        zenit: 0,
        current: { pv: null, pm: null, pi: null },
        affinities: {},
        spells: [],
      });
    }
  });

  it('rejects a Spell with a wrong shape', () => {
    const typed = {
      mpCost: '10',
      target: 'Uma criatura',
      duration: 'Instantânea',
      offensive: true,
      species: 'beast',
    };
    const pick = { source: 's', slug: null, name: 'N', typed };
    const bad = (spells: unknown) =>
      parseFile(
        JSON.stringify({
          format: FILE_FORMAT,
          version: 1,
          character: { ...full('a'), spells },
        }),
        'n',
        T1,
      );
    const NOT_OURS = {
      ok: false,
      error: 'Este arquivo não é um personagem do Códice do Cristal.',
    };
    expect(bad([pick]).ok).toBe(true);
    for (const spells of [
      {},
      ['raio'],
      [{ ...pick, typed: { ...typed, species: 'dragon' } }],
      [{ ...pick, typed: { ...typed, species: 5 } }],
      [{ ...pick, typed: { ...typed, mpCost: 10 } }],
      [{ ...pick, typed: { ...typed, target: undefined } }],
      [{ ...pick, typed: { ...typed, duration: null } }],
      [{ ...pick, typed: { ...typed, offensive: 'sim' } }],
      [{ ...pick, typed: 'x' }],
      [{ ...pick, source: undefined }],
      [{ ...pick, name: 1 }],
      [{ ...pick, slug: 1 }],
      // `slug` is null exactly when the Spell is typed.
      [{ ...pick, slug: 'raio' }],
      [{ ...pick, typed: null }],
    ]) {
      expect(bad(spells), JSON.stringify(spells)).toEqual(NOT_OURS);
    }
  });

  it('rejects an Affinity code, a damage type, a negative EXP or a bad current value', () => {
    const bad = (patch: object) =>
      parseFile(
        JSON.stringify({
          format: FILE_FORMAT,
          version: 1,
          character: { ...full('a'), ...patch },
        }),
        'n',
        T1,
      );
    const NOT_OURS = {
      ok: false,
      error: 'Este arquivo não é um personagem do Códice do Cristal.',
    };
    expect(bad({ affinities: { fire: 'XX' } })).toEqual(NOT_OURS);
    expect(bad({ affinities: { sound: 'RS' } })).toEqual(NOT_OURS);
    expect(bad({ affinities: [] })).toEqual(NOT_OURS);
    expect(bad({ exp: -1 })).toEqual(NOT_OURS);
    expect(bad({ fabulaPoints: -1 })).toEqual(NOT_OURS);
    expect(bad({ zenit: 1.5 })).toEqual(NOT_OURS);
    expect(bad({ current: { pv: -1, pm: null, pi: null } })).toEqual(NOT_OURS);
    expect(bad({ current: { pv: 'x' } })).toEqual(NOT_OURS);
  });

  it('rejects invalid JSON', () => {
    expect(parseFile('{', 'n', T1)).toEqual({
      ok: false,
      error: 'O arquivo não é um JSON válido.',
    });
  });

  it('rejects other formats', () => {
    const wrong = {
      ok: false,
      error: 'Este arquivo não é um personagem do Códice do Cristal.',
    };
    expect(parseFile(JSON.stringify({ dataType: 'npc' }), 'n', T1)).toEqual(
      wrong,
    );
    expect(parseFile('[]', 'n', T1)).toEqual(wrong);
    expect(parseFile('null', 'n', T1)).toEqual(wrong);
    expect(
      parseFile(JSON.stringify({ format: FILE_FORMAT, version: 1 }), 'n', T1),
    ).toEqual(wrong);
  });

  it('rejects a newer version', () => {
    const text = JSON.stringify({
      format: FILE_FORMAT,
      version: 2,
      character: full('a'),
    });
    expect(parseFile(text, 'n', T1)).toEqual({
      ok: false,
      error:
        'Este arquivo foi feito por uma versão mais nova do Criador de Personagem.',
    });
  });

  it('rejects a wrong-typed field', () => {
    const bad = (patch: object) =>
      parseFile(
        JSON.stringify({
          format: FILE_FORMAT,
          version: 1,
          character: { ...full('a'), ...patch },
        }),
        'n',
        T1,
      ).ok;
    expect(bad({ name: 5 })).toBe(false);
    expect(bad({ level: 'x' })).toBe(false);
    expect(bad({ attributes: { des: 7, vig: 8, ast: 8, von: 8 } })).toBe(false);
    expect(bad({ raises: { 20: 'foo', 40: null } })).toBe(false);
    expect(bad({ raises: 'vig' })).toBe(false);
    expect(bad({ conditions: 'lento' })).toBe(false);
    expect(bad({ guard: 'sim' })).toBe(false);
    expect(bad({ increased: ['foo'] })).toBe(false);
    expect(bad({ decreased: {} })).toBe(false);
    expect(
      bad({ classes: [{ slug: 'a', name: 'A', skills: [], benefit: 'x' }] }),
    ).toBe(false);
    expect(
      bad({
        classes: [
          { slug: 'a', name: 'A', skills: [{ slug: 's' }], benefit: null },
        ],
      }),
    ).toBe(false);
    expect(bad({ heroicSkills: ['x'] })).toBe(false);
    expect(bad({ bonds: [{ name: 'a', emotions: ['nope'] }] })).toBe(false);
    expect(bad({ adjustments: [{ stat: 'zzz', value: 1, note: '' }] })).toBe(
      false,
    );
  });
});

describe('level 20 and 40 raises saved by an earlier version', () => {
  const old = (level: number) => ({
    level,
    attributes: { des: 8, vig: 8, ast: 8, von: 8 },
    raises: { 20: 'vig', 40: 'vig' },
  });
  const file = (character: object) =>
    JSON.stringify({ format: FILE_FORMAT, version: 1, character });
  const imported = (character: object): Character => {
    const result = parseFile(file(character), 'n', T1);
    if (!result.ok) throw new Error(result.error);
    return result.character;
  };

  beforeEach(() => localStorage.clear());

  it('folds them into the dice once, however often it is saved', () => {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ a: old(40) }));
    const loaded = loadCharacter('a')!;
    expect(loaded.attributes).toEqual({ des: 8, vig: 12, ast: 8, von: 8 });
    expect(loaded).not.toHaveProperty('raises');

    expect(saveCharacter(loaded)).toBe(true);
    expect(loadCharacter('a')!.attributes.vig).toBe(12);
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY)!) as {
      a: object;
    };
    expect(stored.a).not.toHaveProperty('raises');
  });

  it('folds only the raises of the levels reached', () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ a: old(30), b: old(19) }),
    );
    expect(loadCharacter('a')!.attributes.vig).toBe(10);
    expect(loadCharacter('b')!.attributes.vig).toBe(8);
  });

  it('folds them from an imported file too', () => {
    expect(imported(old(40)).attributes.vig).toBe(12);
    expect(imported(old(40))).not.toHaveProperty('raises');
    expect(imported(old(30)).attributes.vig).toBe(10);
    const again = parseFile(exportFile(imported(old(30))), 'm', T1);
    expect(again.ok && again.character.attributes.vig).toBe(10);
  });

  it('stops at d12', () => {
    const ch = imported({
      ...old(40),
      attributes: { des: 8, vig: 12, ast: 8, von: 8 },
    });
    expect(ch.attributes.vig).toBe(12);
  });
});

describe('Conditions, Guarda, increases and decreases', () => {
  const file = (character: object) =>
    JSON.stringify({ format: FILE_FORMAT, version: 1, character });

  it('start off in a file that does not have them', () => {
    const result = parseFile(file({ name: 'Antiga' }), 'n', T1);
    expect(result.ok && result.character).toMatchObject({
      conditions: [],
      guard: false,
      increased: [],
      decreased: [],
    });
  });

  it('rejects an unknown Condition', () => {
    expect(parseFile(file({ conditions: ['cego'] }), 'n', T1)).toEqual({
      ok: false,
      error: 'Este arquivo não é um personagem do Códice do Cristal.',
    });
  });
});

describe('equipment', () => {
  const EMPTY = {
    items: [],
    slots: { mainHand: null, offHand: null, armor: null, accessory: null },
  };
  const OWNED = {
    items: [{ id: 'i1', slug: 'katana', name: 'Katana' }],
    slots: { ...EMPTY.slots, mainHand: 'i1' },
  };
  const file = (character: object) =>
    JSON.stringify({ format: FILE_FORMAT, version: 1, character });
  const parsed = (character: object) => {
    const result = parseFile(file(character), 'b', T1);
    return result.ok ? result.character.equipment : result.error;
  };

  it('round-trips through storage and the file, still version 1', () => {
    const ch = { ...newCharacter('a', T0), equipment: OWNED };
    saveCharacter(ch);
    expect(loadCharacter('a')?.equipment).toEqual(OWNED);
    expect(FILE_VERSION).toBe(1);
    expect(parsed(JSON.parse(exportFile(ch)).character)).toEqual(OWNED);
  });

  it('loads and saves a character from before this slice', () => {
    const { equipment, ...old } = newCharacter('a', T0);
    expect(equipment).toEqual(EMPTY);
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ a: old }));
    const loaded = loadCharacter('a')!;
    expect(loaded.equipment).toEqual(EMPTY);
    expect(saveCharacter(loaded)).toBe(true);
    expect(loadCharacter('a')?.equipment).toEqual(EMPTY);
    expect(parsed(old)).toEqual(EMPTY);
  });

  it('empties a slot that points at no owned item, or repeats one', () => {
    expect(
      parsed({
        equipment: {
          items: OWNED.items,
          slots: { mainHand: 'i1', offHand: 'i1', armor: 'gone' },
        },
      }),
    ).toEqual(OWNED);
  });

  it.each([
    ['not an object', []],
    ['an item without a slug', { items: [{ id: 'x', name: 'X' }] }],
    ['a slot that is not text', { slots: { armor: 3 } }],
    ['slots that are not an object', { slots: 'x' }],
  ])('refuses equipment that is %s', (_, equipment) => {
    expect(typeof parsed({ equipment })).toBe('string');
  });
});

describe('a forged weapon in the equipment', () => {
  beforeEach(() => localStorage.clear());

  const forms = emptyForms(customWeaponRules);
  forms[0] = {
    ...forms[0],
    category: 'Espadas',
    customizations: ['certeira', 'poderosa', 'aumento-na-defesa'],
  };
  const custom = weaponFromForms(computeCustom(customWeaponRules, forms), forms);
  const withWeapon = (patch: object = {}): Character => {
    const ch = newCharacter('a', T0);
    return {
      ...ch,
      equipment: {
        items: [
          {
            id: 'w1',
            slug: CUSTOM_WEAPON_SLUG,
            name: 'Lâmina',
            paid: 300,
            custom: { ...custom, ...patch },
          },
        ],
        slots: { ...ch.equipment.slots, mainHand: 'w1' },
      },
    };
  };
  const file = (character: object) =>
    JSON.stringify({ format: FILE_FORMAT, version: 1, character });

  it('round-trips through storage and the file, still version 1', () => {
    const ch = withWeapon();
    saveCharacter(ch);
    expect(loadCharacter('a')?.equipment).toEqual(ch.equipment);
    const parsed = parseFile(exportFile(ch), 'b', T1);
    expect(parsed.ok && parsed.character.equipment).toEqual(ch.equipment);
    expect(FILE_VERSION).toBe(1);
  });

  it.each([
    ['stats missing', { stats: [] }],
    ['one choice form only', { forms: [custom.forms[0]] }],
    ['a stat that is not a number', { stats: [{ ...custom.stats[0], damage: 'x' }] }],
    ['an unknown attribute', { stats: [{ ...custom.stats[0], attributes: ['DES', 'X'] }] }],
  ])('refuses a weapon with %s', (_, patch) => {
    const result = parseFile(file(withWeapon(patch)), 'b', T1);
    expect(result.ok).toBe(false);
  });
});

describe('Character Features and their Entries', () => {
  beforeEach(() => localStorage.clear());

  const TYPED = {
    id: 'f1',
    kind: 'dance' as const,
    name: 'Dança do Anjo',
    description: 'Escrita à mão.',
    slug: null,
  };
  const LINKED = { ...TYPED, id: 'f2', description: '', slug: 'danca-do-anjo' };
  const withFeatures = (features: Character['features']): Character => ({
    ...newCharacter('a', T0),
    features,
  });

  it('keeps a typed dance from before the Entries as it was', () => {
    saveCharacter(withFeatures([TYPED]));
    const loaded = loadCharacter('a')!;
    expect(loaded.features).toEqual([TYPED]);
    saveCharacter(loaded);
    expect(loadCharacter('a')!.features).toEqual([TYPED]);
    expect(JSON.parse(exportFile(loaded)).character.features).toEqual([TYPED]);
  });

  it('round-trips a linked dance through storage and the file', () => {
    const ch = withFeatures([LINKED]);
    saveCharacter(ch);
    expect(loadCharacter('a')!.features).toEqual([LINKED]);
    const result = parseFile(exportFile(ch), 'b', T1);
    expect(result.ok && result.character.features).toEqual([LINKED]);
    expect(JSON.parse(exportFile(ch)).version).toBe(1);
  });

  describe('the Gourmet recipes and ingredients', () => {
    const OLD_RECIPE = {
      id: 'g1',
      kind: 'cookbook' as const,
      name: 'Doce com umami',
      description: 'Cura 40 PV.',
      slug: null,
    };
    const OLD_INGREDIENT = {
      id: 'g2',
      kind: 'ingredient' as const,
      name: 'Mel Fossilizado',
      description: 'Âmbar.',
      slug: null,
    };
    const RECIPE = {
      id: 'g3',
      kind: 'cookbook' as const,
      name: 'Causar dano',
      description: '',
      slug: 'causar-dano',
      flavors: ['sweet', 'umami'] as ['sweet', 'umami'],
      choice: 'Fogo',
    };
    const INGREDIENT = {
      ...OLD_INGREDIENT,
      flavor: 'sweet' as const,
      quantity: 3,
    };
    const rejected = (feature: object) =>
      parseFile(exportFile(withFeatures([{ ...RECIPE, ...feature }])), 'b', T1)
        .ok;

    it('keeps a recipe and an ingredient typed in before the lists as they were', () => {
      saveCharacter(withFeatures([OLD_RECIPE, OLD_INGREDIENT]));
      const loaded = loadCharacter('a')!;
      expect(loaded.features).toEqual([OLD_RECIPE, OLD_INGREDIENT]);
      expect(loaded.features[0]).not.toHaveProperty('flavors');
      expect(loaded.features[1]).not.toHaveProperty('quantity');
    });

    it('round-trips the flavors, choice, flavor and quantity through storage and the file', () => {
      const ch = withFeatures([RECIPE, INGREDIENT]);
      saveCharacter(ch);
      expect(loadCharacter('a')!.features).toEqual([RECIPE, INGREDIENT]);
      const result = parseFile(exportFile(ch), 'b', T1);
      expect(result.ok && result.character.features).toEqual([
        RECIPE,
        INGREDIENT,
      ]);
      expect(JSON.parse(exportFile(ch)).version).toBe(1);
    });

    it.each([
      ['a pair of one flavor', { flavors: ['sweet'] }],
      ['a pair of three', { flavors: ['sweet', 'umami', 'sour'] }],
      ['an unknown flavor in a pair', { flavors: ['sweet', 'spicy'] }],
      ['a flavor that is not a pair', { flavors: 'sweet' }],
      ['an unknown flavor', { flavor: 'spicy' }],
      ['an empty choice', { choice: '' }],
      ['a choice that is not text', { choice: 3 }],
      ['a quantity of zero', { quantity: 0 }],
      ['a fractional quantity', { quantity: 1.5 }],
      ['a quantity that is not a number', { quantity: '3' }],
    ])('refuses %s', (_, feature) => {
      expect(rejected(feature)).toBe(false);
    });
  });

  it('still refuses a Peculiaridade without its Entry', () => {
    const ch = withFeatures([{ ...TYPED, kind: 'peculiarity' }]);
    expect(parseFile(exportFile(ch), 'b', T1)).toEqual({
      ok: false,
      error: 'Este arquivo não é um personagem do Códice do Cristal.',
    });
  });
});

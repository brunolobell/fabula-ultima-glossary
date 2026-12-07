import { describe, expect, it } from 'vitest';
import { characterMarkdown } from './markdown';
import { newCharacter } from './model';
import type { Character } from './model';
import type { Stats } from './stats';

const STATS: Stats = {
  pv: 50,
  pm: 45,
  pi: 6,
  crise: 25,
  defesa: 8,
  defesaMagica: 8,
  iniciativa: 0,
};
const DICE = { des: 8, vig: 10, ast: 8, von: 6 } as const;

const FULL: Character = {
  ...newCharacter('c1', '2026-01-01T00:00:00Z'),
  name: 'Aurora',
  pronouns: 'ela/dela',
  level: 5,
  identity: 'Guarda real',
  theme: 'Dever',
  origin: 'Capital',
  classes: [
    {
      slug: 'guardiao',
      name: 'Guardião',
      benefit: null,
      skills: [
        { slug: 'fortaleza', name: 'Fortaleza', level: 2 },
        { slug: 'duplo-escudeiro', name: 'Duplo Escudeiro', level: 1 },
      ],
    },
  ],
  spells: [],
  heroicSkills: [{ slug: 'feitico-poderoso', name: 'Feitiço Poderoso' }],
  bonds: [{ name: 'Safira', emotions: ['admiracao', 'lealdade'] }],
  adjustments: [{ stat: 'pv', value: 3, note: 'Fortaleza' }],
  exp: 12,
  fabulaPoints: 3,
  zenit: 150,
  current: { pv: 32, pm: null, pi: null },
  affinities: { ice: 'VU', fire: 'RS' },
};

describe('characterMarkdown', () => {
  it('writes every section', () => {
    expect(characterMarkdown(FULL, STATS, DICE)).toBe(
      [
        '# Aurora',
        'Nível 5 · ela/dela',
        '',
        '**Identidade:** Guarda real · **Tema:** Dever · **Origem:** Capital',
        '',
        '| DES | VIG | AST | VON |',
        '| --- | --- | --- | --- |',
        '| d8 | d10 | d8 | d6 |',
        '',
        'PV 32/50 · PM 45/45 · PI 6/6 · Crise 25 · Defesa 8 · Def.M 8 · Iniciativa 0',
        '',
        'EXP 12 · Pontos de Fabula 3 · 150 z',
        '',
        '**Afinidades:** RS fogo · VU gelo',
        '',
        '## Classes',
        '- **Guardião** (nível 3): Fortaleza (NP 2), Duplo Escudeiro',
        '## Poderes Heroicos',
        '- Feitiço Poderoso',
        '## Laços',
        '- Safira: admiração, lealdade',
        '## Ajustes',
        '- +3 PV: Fortaleza',
      ].join('\n'),
    );
  });

  it('leaves out empty sections and Traits', () => {
    const ch = newCharacter('c2', '2026-01-01T00:00:00Z');
    expect(characterMarkdown(ch, STATS, DICE)).toBe(
      [
        '# Personagem sem nome',
        'Nível 5',
        '',
        '| DES | VIG | AST | VON |',
        '| --- | --- | --- | --- |',
        '| d8 | d10 | d8 | d6 |',
        '',
        'PV 50/50 · PM 45/45 · PI 6/6 · Crise 25 · Defesa 8 · Def.M 8 · Iniciativa 0',
        '',
        'EXP 0 · Pontos de Fabula 3 · 0 z',
      ].join('\n'),
    );
  });

  it('clamps a stored current value to the maximum', () => {
    const ch = {
      ...newCharacter('c5', 'x'),
      current: { pv: 99, pm: 0, pi: null },
    };
    expect(characterMarkdown(ch, STATS, DICE)).toContain(
      'PV 50/50 · PM 0/45 · PI 6/6',
    );
  });

  it('keeps only the filled Traits', () => {
    const ch = { ...newCharacter('c3', 'x'), theme: 'Dever' };
    expect(characterMarkdown(ch, STATS, DICE)).toContain(
      '\n\n**Tema:** Dever\n\n',
    );
  });

  it('lists a Class with no Skills, a Bond with no Emotions and a negative adjustment', () => {
    const ch: Character = {
      ...newCharacter('c4', 'x'),
      classes: [{ slug: 'x', name: 'Ladino', benefit: null, skills: [] }],
      bonds: [{ name: 'Rex', emotions: [] }],
      adjustments: [{ stat: 'defesaMagica', value: -1, note: '' }],
    };
    const md = characterMarkdown(ch, STATS, DICE);
    expect(md).toContain('- **Ladino** (nível 0)\n');
    expect(md).toContain('- Rex\n');
    expect(md).toContain('- -1 Def.M');
  });
});

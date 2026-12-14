import { render, screen, within } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { CreatureDetails } from '../api/types';
import { ACTION_GLYPH } from '../lib/bookGlyphs';
import { StatBlock } from './StatBlock';

const base: CreatureDetails = {
  level: 5,
  species: 'construct',
  rank: 'soldier',
  villain: false,
  traits: ['brilhante'],
  attributes: { DES: 8, AST: 8, VIG: 6, VON: 10 },
  hp: 40,
  crisis: 20,
  mp: 55,
  initiative: 8,
  defense: { value: 1, fixed: false },
  magicDefense: 2,
  hasSpells: false,
  affinities: {},
  attacks: [],
  spells: [],
  otherActions: [],
  specialRules: [],
};

const show = (details: Partial<CreatureDetails>) =>
  render(
    <MemoryRouter>
      <StatBlock details={{ ...base, ...details }} />
    </MemoryRouter>,
  );

describe('StatBlock', () => {
  it('shows an attack whose damage type is set by a rule without naming one', () => {
    show({
      attacks: [
        {
          name: 'Descarga Elemental',
          range: 'ranged',
          accuracy: 'DES + AST',
          accuracyBonus: 0,
          damage: 5,
          damageType: null,
          effect: 'Um d6 define o tipo: 1-2 fogo, 3-4 gelo, 5-6 raio.',
        },
      ],
    });
    const attack = within(
      screen.getByRole('region', { name: 'Ataques básicos' }),
    );
    expect(attack.getByText('Descarga Elemental')).toBeInTheDocument();
    expect(attack.getByText(/de dano$/)).toBeInTheDocument();
    expect(attack.getByText(/Um d6 define o tipo/)).toBeInTheDocument();
  });

  it('shows a fixed Defesa without a sign and a bonus with one', () => {
    show({ defense: { value: 11, fixed: true }, magicDefense: -1 });
    const numbers = within(
      screen.getByRole('group', { name: 'Atributos e defesas' }),
    );
    const cell = (label: string) =>
      numbers.getByText(label, { selector: 'dt' }).nextElementSibling
        ?.textContent;
    expect(cell('Defesa')).toBe('11');
    expect(cell('Def. Mágica')).toBe('-1');
  });

  it('says so when a Creature has no Affinity', () => {
    show({});
    expect(screen.getByText('Nenhuma Afinidade a dano.')).toBeInTheDocument();
  });

  it('writes the damage type as the book does: "de dano de fogo", "de dano físico"', () => {
    const attack = (name: string, damageType: 'fire' | 'physical') => ({
      name,
      range: 'melee' as const,
      accuracy: 'DES + VIG',
      accuracyBonus: 0,
      damage: 5,
      damageType,
    });
    show({ attacks: [attack('Brasa', 'fire'), attack('Soco', 'physical')] });
    const region = within(
      screen.getByRole('region', { name: 'Ataques básicos' }),
    );
    expect(region.getByText(/de dano de fogo/)).toBeInTheDocument();
    expect(region.getByText(/de dano físico/)).toBeInTheDocument();
  });

  it("marks each attack and spell with the book's icon, hidden from screen readers", () => {
    const attack = (name: string, range: 'melee' | 'ranged') => ({
      name,
      range,
      accuracy: 'DES + VIG',
      accuracyBonus: 0,
      damage: 5,
      damageType: 'physical' as const,
    });
    show({
      attacks: [attack('Soco', 'melee'), attack('Flecha', 'ranged')],
      spells: [
        {
          name: 'Clarão',
          mpCost: '10',
          target: 'Uma criatura',
          duration: 'Instantâneo',
          offensive: true,
          effect: 'Causa dano.',
        },
      ],
    });
    const iconOf = (name: string) => {
      const svg = screen.getByText(name).closest('li')?.querySelector('svg');
      expect(svg).toHaveAttribute('aria-hidden', 'true');
      return svg?.querySelector('path')?.getAttribute('d');
    };
    expect(iconOf('Soco')).toBe(ACTION_GLYPH.melee.d);
    expect(iconOf('Flecha')).toBe(ACTION_GLYPH.ranged.d);
    expect(iconOf('Clarão')).toBe(ACTION_GLYPH.spell.d);
  });
});

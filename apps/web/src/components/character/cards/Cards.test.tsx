import { fireEvent, render, screen, within } from '@testing-library/react';
import { useState } from 'react';
import { describe, expect, it } from 'vitest';
import type { ClassDetails } from '../../../api/types';
import { newCharacter, type Character } from '../../../lib/character/model';
import { computeStats, type ClassLookup } from '../../../lib/character/stats';
import type { Edit } from '../shared';
import { AffinitiesCard } from './AffinitiesCard';
import { AttributesCard } from './AttributesCard';
import { IdentityCard } from './IdentityCard';

const base = (patch: Partial<Character> = {}): Character => ({
  ...newCharacter('a', '2026-01-01T00:00:00.000Z'),
  ...patch,
});

const none: ClassLookup = () => undefined;

/** Keeps the character in state so a card re-renders after an edit. */
function Harness({
  initial,
  classDetails = none,
  onChange,
  children,
}: {
  initial: Character;
  classDetails?: ClassLookup;
  onChange?: (c: Character) => void;
  children: (p: {
    character: Character;
    update: Edit;
    stats: ReturnType<typeof computeStats>;
    classDetails: ClassLookup;
  }) => React.ReactNode;
}) {
  const [character, set] = useState(initial);
  const update: Edit = (fn) =>
    set((c) => {
      const next = fn(c);
      onChange?.(next);
      return next;
    });
  const stats = computeStats(character, classDetails);
  return <>{children({ character, update, stats, classDetails })}</>;
}

const identity = (
  initial: Character,
  extra: { classDetails?: ClassLookup; onChange?: (c: Character) => void } = {},
) =>
  render(
    <Harness initial={initial} {...extra}>
      {(p) => <IdentityCard {...p} />}
    </Harness>,
  );

describe('IdentityCard', () => {
  it('shows current / maximum and the derived numbers', () => {
    // level 5, VIG d8: PV 45; VON d8: PM 45; PI 6
    identity(base());
    const pv = screen.getByRole('group', { name: 'PV' });
    expect(pv).toHaveTextContent('PV');
    expect(within(pv).getByLabelText('PV atual')).toHaveValue(45);
    expect(pv).toHaveTextContent('/ 45');
    expect(pv).toHaveAttribute('data-tone', 'hp');
    expect(screen.getByRole('group', { name: 'PM' })).toHaveAttribute(
      'data-tone',
      'mp',
    );
    expect(screen.getByLabelText('PI atual')).toHaveValue(6);
    expect(
      screen.getByRole('definition', { name: 'Defesa' }),
    ).toHaveTextContent('8');
    expect(screen.getByRole('definition', { name: 'Def.M' })).toHaveTextContent(
      '8',
    );
    expect(
      screen.getByRole('definition', { name: 'Iniciativa' }),
    ).toHaveTextContent('0');
    expect(screen.getByLabelText('Pontos de Fabula')).toHaveValue(3);
    expect(screen.getByLabelText('Zênites')).toHaveValue(0);
    expect(screen.getByLabelText('EXP')).toHaveValue(0);
  });

  it('stores the current PV and shows the Crise icon at or below the Crisis value', () => {
    let last = base();
    identity(base(), { onChange: (c) => (last = c) });
    expect(screen.queryByRole('img', { name: 'Em Crise' })).toBeNull();
    fireEvent.change(screen.getByLabelText('PV atual'), {
      target: { value: '20' },
    });
    expect(last.current.pv).toBe(20);
    expect(screen.getByRole('img', { name: 'Em Crise' })).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('PV atual'), {
      target: { value: '23' },
    });
    expect(last.current.pv).toBe(23);
    expect(screen.queryByRole('img', { name: 'Em Crise' })).toBeNull();
    fireEvent.change(screen.getByLabelText('PV atual'), {
      target: { value: '22' },
    });
    expect(screen.getByRole('img', { name: 'Em Crise' })).toBeInTheDocument();
  });

  it('keeps the last value for an empty or negative EXP and caps the current PV', () => {
    let last = base({ exp: 7 });
    identity(last, { onChange: (c) => (last = c) });
    fireEvent.change(screen.getByLabelText('EXP'), { target: { value: '' } });
    expect(last.exp).toBe(7);
    fireEvent.change(screen.getByLabelText('EXP'), { target: { value: '-5' } });
    expect(last.exp).toBe(7);
    fireEvent.change(screen.getByLabelText('EXP'), { target: { value: '12' } });
    expect(last.exp).toBe(12);
    fireEvent.change(screen.getByLabelText('PV atual'), {
      target: { value: '30' },
    });
    expect(last.current.pv).toBe(30);
    fireEvent.change(screen.getByLabelText('PV atual'), {
      target: { value: '-3' },
    });
    expect(last.current.pv).toBe(30);
    // At or above the maximum it is "full" again, so it follows the maximum.
    fireEvent.change(screen.getByLabelText('PV atual'), {
      target: { value: '99' },
    });
    expect(last.current.pv).toBeNull();
    expect(screen.getByLabelText('PV atual')).toHaveValue(45);
  });

  it('stores a current value typed equal to the maximum as full', () => {
    let last = base({ current: { pv: 20, pm: 10, pi: null } });
    identity(last, { onChange: (c) => (last = c) });
    fireEvent.change(screen.getByLabelText('PM atual'), {
      target: { value: '45' },
    });
    expect(last.current).toEqual({ pv: 20, pm: null, pi: null });
  });

  it('keeps a slot for the Crise icon, so the PV field does not move', () => {
    let last = base();
    identity(last, { onChange: (c) => (last = c) });
    const pv = screen.getByRole('group', { name: 'PV' });
    const slot = pv.querySelector('[data-crisis-slot]');
    expect(slot).not.toBeNull();
    expect(slot).toBeEmptyDOMElement();
    fireEvent.change(screen.getByLabelText('PV atual'), {
      target: { value: '10' },
    });
    expect(slot).toContainElement(
      screen.getByRole('img', { name: 'Em Crise' }),
    );
  });

  it('edits the level within its bounds', () => {
    let last = base();
    identity(last, { onChange: (c) => (last = c) });
    fireEvent.change(screen.getByLabelText('Nv'), { target: { value: '60' } });
    expect(last.level).toBe(50);
    fireEvent.change(screen.getByLabelText('Nv'), { target: { value: '' } });
    expect(last.level).toBe(50);
  });

  it('asks the +5 PV ou PM choice of a Class that needs it', () => {
    const details = { hpOrMp: true, traits: [] } as unknown as ClassDetails;
    let last = base({
      classes: [
        {
          slug: 'x',
          name: 'Xamã',
          skills: [{ slug: 's', name: 'S', level: 1 }],
          benefit: null,
        },
      ],
    });
    identity(last, {
      classDetails: () => details,
      onChange: (c) => (last = c),
    });
    expect(screen.getByText('Escolha pendente.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: '+5 PM' }));
    expect(last.classes[0].benefit).toBe('mp');
    expect(screen.queryByText('Escolha pendente.')).toBeNull();
  });
});

describe('IdentityCard: large counts and the maximums', () => {
  it('cuts a huge EXP, Pontos de Fabula or Zênites to 9999999', () => {
    let last = base();
    identity(last, { onChange: (c) => (last = c) });
    for (const name of ['EXP', 'Pontos de Fabula', 'Zênites']) {
      fireEvent.change(screen.getByLabelText(name), {
        target: { value: '1e17' },
      });
      expect(screen.getByLabelText(name)).toHaveValue(9999999);
    }
    expect(last).toMatchObject({
      exp: 9999999,
      fabulaPoints: 9999999,
      zenit: 9999999,
    });
  });

  it('describes each current field by its maximum, and PV by the Crise value too', () => {
    identity(base());
    expect(screen.getByLabelText('PV atual')).toHaveAccessibleDescription(
      '/ 45 Crise em 22 PV',
    );
    expect(screen.getByLabelText('PM atual')).toHaveAccessibleDescription(
      '/ 45',
    );
    expect(screen.getByLabelText('PI atual')).toHaveAccessibleDescription(
      '/ 6',
    );
    const pv = within(screen.getByRole('group', { name: 'PV' }));
    expect(pv.getByText('/ 45')).toHaveAttribute('title', 'Crise em 22 PV');
    // Only as a tooltip and description: no visible "Crise N".
    expect(pv.getByText('Crise em 22 PV')).not.toBeVisible();
    expect(
      within(screen.getByRole('group', { name: 'PM' })).getByText('/ 45'),
    ).not.toHaveAttribute('title');
  });

  it('keeps PV, PM and PI in one column, so a 3-digit value is readable', () => {
    identity(base());
    const grid = screen.getByRole('group', { name: 'PV' }).parentElement;
    expect(grid?.className).not.toMatch(/grid-cols-[23]/);
  });
});

describe('AttributesCard', () => {
  const attrs = (initial: Character) =>
    render(
      <Harness initial={initial}>{(p) => <AttributesCard {...p} />}</Harness>,
    );

  it('shows the four current dice', () => {
    attrs(
      base({
        attributes: { des: 8, vig: 8, ast: 8, von: 8 },
        increased: ['vig'],
      }),
    );
    const items = screen.getAllByRole('listitem');
    expect(items.map((i) => i.textContent)).toEqual([
      'DES d8',
      'AST d8',
      'VIG d10',
      'VON d8',
    ]);
  });

  it('opens the base set under "Editar"', () => {
    attrs(base());
    const toggle = screen.getByRole('button', { name: 'Editar' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByRole('combobox')).toBeNull();
    fireEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('combobox').length).toBeGreaterThanOrEqual(4);
    // One visible "Atributos" heading; the fieldset keeps its name.
    expect(
      screen.getByRole('group', { name: 'Atributos' }),
    ).toBeInTheDocument();
    expect(screen.getByText('Atributos', { selector: 'legend' })).toHaveClass(
      'sr-only',
    );
  });

  it('sets the base die in the editor, with no raise pickers', () => {
    attrs(
      base({
        level: 20,
        attributes: { des: 8, vig: 10, ast: 8, von: 8 },
      }),
    );
    fireEvent.click(screen.getByRole('button', { name: 'Editar' }));
    expect(screen.getAllByRole('combobox')).toHaveLength(4);
    // Raised dice are not a starting set, and that is not worth a warning.
    expect(screen.queryByText(/três conjuntos iniciais/)).toBeNull();
    fireEvent.change(screen.getByLabelText('VIG'), {
      target: { value: '12' },
    });
    expect(screen.getByRole('list')).toHaveTextContent('VIG d12');
  });
});

describe('AffinitiesCard', () => {
  const aff = (initial: Character, onChange?: (c: Character) => void) =>
    render(
      <Harness initial={initial} onChange={onChange}>
        {(p) => <AffinitiesCard {...p} />}
      </Harness>,
    );

  it('has nine cells with an icon title and a select named after the damage', () => {
    aff(base());
    expect(screen.getAllByRole('combobox')).toHaveLength(9);
    expect(screen.getByTitle('fogo')).toBeInTheDocument();
    const select = screen.getByRole('combobox', { name: 'fogo' });
    expect(
      within(select)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['–', 'RS', 'IM', 'AB', 'VU']);
    expect(
      screen.getByText('RS Resistente · IM Imune · AB Absorve · VU Vulnerável'),
    ).toHaveClass('text-meta');
  });

  it('stores a chosen Affinity, names the cell, and removes the key on –', () => {
    let last = base();
    aff(last, (c) => (last = c));
    fireEvent.change(screen.getByRole('combobox', { name: 'fogo' }), {
      target: { value: 'RS' },
    });
    expect(last.affinities).toEqual({ fire: 'RS' });
    expect(
      screen.getByRole('group', { name: 'fogo: Resistente' }),
    ).toBeInTheDocument();
    fireEvent.change(screen.getByRole('combobox', { name: 'fogo' }), {
      target: { value: '' },
    });
    expect(last.affinities).toEqual({});
    expect(
      screen.queryByRole('group', { name: 'fogo: Resistente' }),
    ).toBeNull();
  });
});

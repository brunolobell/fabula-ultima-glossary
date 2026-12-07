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
  const attrs = (initial: Character, onChange?: (c: Character) => void) =>
    render(
      <Harness initial={initial} onChange={onChange}>
        {(p) => (
          <>
            <IdentityCard {...p} />
            <AttributesCard {...p} />
          </>
        )}
      </Harness>,
    );
  const card = () =>
    within(screen.getByRole('region', { name: 'Atributos' }));
  const die = (attr: string) =>
    card().getByRole('combobox', { name: `${attr}: dado básico` });
  const row = (attr: string) => die(attr).closest('li')!;
  const button = (name: string) => card().getByRole('button', { name });

  it('has a dropdown per Attribute, in the order of the sheet, and no "Editar"', () => {
    attrs(base());
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
    const selects = card().getAllByRole('combobox');
    expect(selects.map((s) => s.getAttribute('aria-label'))).toEqual([
      'DES: dado básico',
      'AST: dado básico',
      'VIG: dado básico',
      'VON: dado básico',
    ]);
    expect(
      within(selects[0])
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual(['d6', 'd8', 'd10', 'd12']);
    expect(card().queryByText(/→/)).toBeNull();
  });

  it('stores the base die, and Defesa follows', () => {
    let last = base();
    attrs(last, (c) => (last = c));
    fireEvent.change(die('DES'), { target: { value: '10' } });
    expect(last.attributes.des).toBe(10);
    expect(
      screen.getByRole('definition', { name: 'Defesa' }),
    ).toHaveTextContent('10');
  });

  it('toggles a Condition, shows the current die and explains it', () => {
    let last = base();
    attrs(last, (c) => (last = c));
    const lento = button('Lento');
    expect(lento).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(lento);
    expect(last.conditions).toEqual(['lento']);
    expect(lento).toHaveAttribute('aria-pressed', 'true');
    expect(within(row('DES')).getByText('→ d6')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(within(row('DES')).getByText('dado atual d6')).toHaveClass(
      'sr-only',
    );
    expect(die('DES')).toHaveValue('8');
    expect(within(row('AST')).queryByText(/→/)).toBeNull();
    expect(
      card().getByText('Lento: Reduz o dado de Destreza em um.'),
    ).toBeInTheDocument();
    fireEvent.click(lento);
    expect(last.conditions).toEqual([]);
    expect(lento).toHaveAttribute('aria-pressed', 'false');
    expect(within(row('DES')).queryByText(/→/)).toBeNull();
  });

  it('has Guarda and the six Conditions as toggles', () => {
    let last = base();
    attrs(last, (c) => (last = c));
    const state = within(card().getByRole('group', { name: 'Estado' }));
    expect(
      state.getAllByRole('button').map((b) => b.getAttribute('aria-label')),
    ).toEqual([
      'Guarda',
      'Abalado',
      'Atordoado',
      'Enfurecido',
      'Envenenado',
      'Fraco',
      'Lento',
    ]);
    fireEvent.click(button('Guarda'));
    expect(last.guard).toBe(true);
    expect(button('Guarda')).toHaveAttribute('aria-pressed', 'true');
    expect(
      card().getByText(
        'Guarda: Resistente a todo dano e +2 em testes opostos, até o seu próximo turno.',
      ),
    ).toBeInTheDocument();
    fireEvent.click(button('Guarda'));
    expect(last.guard).toBe(false);
  });

  it('toggles the increase and the decrease of a die', () => {
    let last = base();
    attrs(last, (c) => (last = c));
    const up = button('Aumentar o dado de VIG');
    const down = button('Reduzir o dado de VIG');
    fireEvent.click(up);
    expect(last.increased).toEqual(['vig']);
    expect(up).toHaveAttribute('aria-pressed', 'true');
    expect(within(row('VIG')).getByText('→ d10')).toBeInTheDocument();
    fireEvent.click(down);
    expect(last.decreased).toEqual(['vig']);
    expect(down).toHaveAttribute('aria-pressed', 'true');
    expect(within(row('VIG')).queryByText(/→/)).toBeNull();
    fireEvent.click(up);
    expect(last.increased).toEqual([]);
    expect(within(row('VIG')).getByText('→ d6')).toBeInTheDocument();
    fireEvent.click(down);
    expect(last.decreased).toEqual([]);
  });

  it('lights Crise by itself at half PV, and it is not a button', () => {
    attrs(base());
    const off = card().getByRole('img', { name: 'Crise: inativa' });
    expect(off).toHaveAttribute('data-active', 'false');
    expect(card().queryByRole('button', { name: /Crise/ })).toBeNull();
    // level 5, VIG d8: PV 45, Crise at 22.
    fireEvent.change(screen.getByLabelText('PV atual'), {
      target: { value: '22' },
    });
    const on = card().getByRole('img', { name: 'Crise: ativa' });
    expect(on).toHaveAttribute('data-active', 'true');
    expect(on).toHaveAttribute('tabindex', '0');
    expect(on).not.toHaveAttribute('aria-pressed');
    fireEvent.click(on);
    expect(
      card().getByText('Crise: PV atuais na metade do máximo ou menos.'),
    ).toBeInTheDocument();
  });

  it('describes a toggle by its phrase and shows the tooltip on focus', () => {
    attrs(base());
    const lento = button('Lento');
    const tip = document.getElementById(
      lento.getAttribute('aria-describedby')!,
    )!;
    expect(tip).toHaveAttribute('role', 'tooltip');
    expect(tip).not.toBeVisible();
    fireEvent.focus(lento);
    expect(tip).toBeVisible();
    expect(tip).toHaveTextContent('Lento');
    expect(lento).toHaveAccessibleDescription(
      'Reduz o dado de Destreza em um.',
    );
    fireEvent.keyDown(lento, { key: 'Escape' });
    expect(tip).not.toBeVisible();
    fireEvent.blur(lento);
    fireEvent.focus(lento);
    expect(tip).toBeVisible();
    fireEvent.blur(lento);
    expect(tip).not.toBeVisible();
  });

  it('shows the tooltip on mouse hover, which Escape also hides', () => {
    attrs(base());
    const crisis = card().getByRole('img', { name: 'Crise: inativa' });
    const tip = document.getElementById(
      crisis.getAttribute('aria-describedby')!,
    )!;
    fireEvent.pointerEnter(crisis);
    expect(tip).toBeVisible();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(tip).not.toBeVisible();
    fireEvent.pointerLeave(crisis);
    fireEvent.pointerEnter(crisis);
    expect(tip).toBeVisible();
    fireEvent.pointerLeave(crisis);
    expect(tip).not.toBeVisible();
  });

  it('opens no tooltip for the focus a tap or click gives', () => {
    attrs(base());
    const lento = button('Lento');
    const tip = document.getElementById(
      lento.getAttribute('aria-describedby')!,
    )!;
    fireEvent.pointerDown(lento);
    fireEvent.focus(lento);
    fireEvent.click(lento);
    expect(tip).not.toBeVisible();
  });

  it.each([
    [
      5,
      { des: 12, vig: 8, ast: 6, von: 6 },
      'Os dados não combinam com o nível. Os conjuntos iniciais são d8/d8/d8/d8, d10/d8/d8/d6 e d10/d10/d6/d6.',
    ],
    [
      20,
      { des: 8, vig: 8, ast: 8, von: 8 },
      'Os dados não combinam com o nível. No nível 20 um dado básico sobe um passo; no 40, mais um.',
    ],
    [
      40,
      { des: 10, vig: 8, ast: 8, von: 8 },
      'Os dados não combinam com o nível. No nível 20 um dado básico sobe um passo; no 40, mais um.',
    ],
  ] as const)('warns at level %i about dice that do not fit', (level, attributes, text) => {
    attrs(base({ level, attributes }));
    expect(card().getByText(text)).toBeInTheDocument();
  });

  it('does not warn about dice that fit the level', () => {
    attrs(
      base({ level: 20, attributes: { des: 8, vig: 10, ast: 8, von: 8 } }),
    );
    expect(card().queryByText(/não combinam/)).toBeNull();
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

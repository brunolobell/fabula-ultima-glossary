import {
  act,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react';
import { useState } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { ClassDetails } from '../../../api/types';
import { newCharacter, type Character } from '../../../lib/character/model';
import { computeStats, type ClassLookup } from '../../../lib/character/stats';
import type { Edit } from '../shared';
import { VitalsStrip } from '../VitalsStrip';
import { AffinitiesCard } from './AffinitiesCard';
import { AttributeSteps, DiceFitNotice } from './AttributesCard';
import { ClassBenefits, IdentityInputs, ResourcesFields } from './IdentityCard';
import { StateRow } from './StateRow';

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

/** The vitals strip of the header, in `mode`. */
const vitals = (
  initial: Character,
  extra: {
    mode?: 'montar' | 'jogar';
    classDetails?: ClassLookup;
    onChange?: (c: Character) => void;
  } = {},
) =>
  render(
    <Harness initial={initial} {...extra}>
      {(p) => (
        <VitalsStrip
          character={p.character}
          update={p.update}
          stats={p.stats}
          mode={extra.mode ?? 'jogar'}
        />
      )}
    </Harness>,
  );

describe('VitalsStrip in Jogar', () => {
  it('shows current / maximum and the derived numbers', () => {
    // level 5, VIG d8: PV 45; VON d8: PM 45; PI 6
    vitals(base());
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
    expect(screen.getByRole('group', { name: 'PI' })).toHaveAttribute(
      'data-tone',
      'pi',
    );
    expect(
      screen.getByRole('definition', { name: 'Defesa' }),
    ).toHaveTextContent('8');
    expect(screen.getByRole('definition', { name: 'Def.M' })).toHaveTextContent(
      '8',
    );
    expect(
      screen.getByRole('definition', { name: 'Iniciativa' }),
    ).toHaveTextContent('0');
  });

  it('stores the current PV and says Crise at or below the Crisis value', () => {
    let last = base();
    vitals(base(), { onChange: (c) => (last = c) });
    const pv = () => within(screen.getByRole('group', { name: 'PV' }));
    expect(pv().queryByText('Crise')).toBeNull();
    fireEvent.change(screen.getByLabelText('PV atual'), {
      target: { value: '20' },
    });
    expect(last.current.pv).toBe(20);
    expect(pv().getByText('Crise')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('PV atual'), {
      target: { value: '23' },
    });
    expect(last.current.pv).toBe(23);
    expect(pv().queryByText('Crise')).toBeNull();
    fireEvent.change(screen.getByLabelText('PV atual'), {
      target: { value: '22' },
    });
    expect(pv().getByText('Crise')).toBeInTheDocument();
  });

  it('keeps the last value for an empty or negative number and caps the current PV', () => {
    let last = base();
    vitals(last, { onChange: (c) => (last = c) });
    fireEvent.change(screen.getByLabelText('PV atual'), {
      target: { value: '30' },
    });
    expect(last.current.pv).toBe(30);
    fireEvent.change(screen.getByLabelText('PV atual'), {
      target: { value: '' },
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
    vitals(last, { onChange: (c) => (last = c) });
    fireEvent.change(screen.getByLabelText('PM atual'), {
      target: { value: '45' },
    });
    expect(last.current).toEqual({ pv: 20, pm: null, pi: null });
  });

  it('steps by one with the buttons, between 0 and the maximum', () => {
    let last = base({ current: { pv: 1, pm: 44, pi: null } });
    vitals(last, { onChange: (c) => (last = c) });
    fireEvent.click(screen.getByRole('button', { name: 'Diminuir PV' }));
    expect(last.current.pv).toBe(0);
    // At 0 the button is aria-disabled and changes nothing.
    const down = screen.getByRole('button', { name: 'Diminuir PV' });
    expect(down).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(down);
    expect(last.current.pv).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar PV' }));
    expect(last.current.pv).toBe(1);
    // One below the maximum: "full" is stored as null, and + stops there.
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar PM' }));
    expect(last.current.pm).toBeNull();
    expect(screen.getByLabelText('PM atual')).toHaveValue(45);
    expect(screen.getByRole('button', { name: 'Aumentar PM' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar PM' }));
    expect(last.current.pm).toBeNull();
    expect(screen.getByRole('button', { name: 'Aumentar PI' })).toHaveAttribute(
      'aria-disabled',
      'true',
    );
  });

  it('keeps a slot for Crise, so the PV field does not move', () => {
    let last = base();
    vitals(last, { onChange: (c) => (last = c) });
    const pv = screen.getByRole('group', { name: 'PV' });
    const slot = pv.querySelector('[data-crisis-slot]');
    expect(slot).not.toBeNull();
    expect(slot).toBeEmptyDOMElement();
    fireEvent.change(screen.getByLabelText('PV atual'), {
      target: { value: '10' },
    });
    expect(slot).toHaveTextContent('Crise');
  });

  it.each(['PV', 'PM', 'PI'])('draws an icon beside the %s label', (label) => {
    vitals(base());
    const group = screen.getByRole('group', { name: label });
    expect(group.querySelectorAll('svg[aria-hidden="true"]')).toHaveLength(1);
  });

  it('describes each current field by its maximum, and PV by the Crise value too', () => {
    vitals(base());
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
    expect(pv.getByText('Crise em 22 PV')).not.toBeVisible();
    expect(
      within(screen.getByRole('group', { name: 'PM' })).getByText('/ 45'),
    ).not.toHaveAttribute('title');
  });

  it('has 44 px buttons named for the number they change', () => {
    vitals(base());
    for (const label of ['PV', 'PM', 'PI']) {
      expect(
        screen.getByRole('button', { name: `Diminuir ${label}` }),
      ).toHaveClass('nudge-btn');
      expect(
        screen.getByRole('button', { name: `Aumentar ${label}` }),
      ).toHaveClass('nudge-btn');
    }
  });
});

describe('VitalsStrip in Montar', () => {
  it('shows the maxima and the derived numbers, read-only', () => {
    vitals(base(), { mode: 'montar' });
    expect(screen.getByRole('definition', { name: 'PV' })).toHaveTextContent(
      '45',
    );
    expect(screen.getByRole('definition', { name: 'PM' })).toHaveTextContent(
      '45',
    );
    expect(screen.getByRole('definition', { name: 'PI' })).toHaveTextContent(
      '6',
    );
    expect(screen.getByRole('definition', { name: 'Defesa' })).toHaveTextContent(
      '8',
    );
    // The chips hold no field; the only ones in the bar are the identity
    // fields and the dice.
    const chips = screen.getByRole('definition', { name: 'PV' }).closest('dl')!;
    expect(within(chips).queryByRole('textbox')).toBeNull();
    expect(within(chips).queryByRole('spinbutton')).toBeNull();
    expect(within(chips).queryByRole('button')).toBeNull();
  });

  it('holds the name, pronouns and level fields', () => {
    vitals(base(), { mode: 'montar' });
    expect(screen.getByLabelText('Nome')).toBeInTheDocument();
    expect(screen.getByLabelText('Pronomes')).toBeInTheDocument();
    expect(screen.getByLabelText('Nv')).toBeInTheDocument();
  });

  it('tones the PV, PM and PI chips', () => {
    vitals(base(), { mode: 'montar' });
    const tone = (name: string) =>
      screen.getByRole('definition', { name }).parentElement;
    expect(tone('PV')).toHaveAttribute('data-tone', 'hp');
    expect(tone('PM')).toHaveAttribute('data-tone', 'mp');
    expect(tone('PI')).toHaveAttribute('data-tone', 'pi');
  });

  it('names Crise at the end of the strip once the PV are at or below it', () => {
    vitals(base({ current: { pv: 22, pm: null, pi: null } }), {
      mode: 'montar',
    });
    expect(screen.getByText('Crise')).toBeInTheDocument();
  });

  it('is one skeleton line while the entries load', () => {
    render(
      <VitalsStrip
        character={base()}
        update={() => {}}
        stats={null}
        mode="montar"
      />,
    );
    expect(screen.queryByRole('definition')).toBeNull();
  });
});

describe('IdentityInputs and ClassBenefits', () => {
  const fields = (
    initial: Character,
    extra: { classDetails?: ClassLookup; onChange?: (c: Character) => void } = {},
  ) =>
    render(
      <Harness initial={initial} {...extra}>
        {(p) => (
          <>
            <IdentityInputs character={p.character} update={p.update} />
            <ClassBenefits
              character={p.character}
              update={p.update}
              classDetails={p.classDetails}
            />
          </>
        )}
      </Harness>,
    );

  it('edits the name and the pronouns', () => {
    let last = base();
    fields(last, { onChange: (c) => (last = c) });
    fireEvent.change(screen.getByLabelText('Nome'), {
      target: { value: 'Lyra' },
    });
    fireEvent.change(screen.getByLabelText('Pronomes'), {
      target: { value: 'ela' },
    });
    expect(last).toMatchObject({ name: 'Lyra', pronouns: 'ela' });
  });

  it('edits the level within its bounds', () => {
    let last = base();
    fields(last, { onChange: (c) => (last = c) });
    fireEvent.change(screen.getByLabelText('Nv'), { target: { value: '60' } });
    expect(last.level).toBe(50);
    fireEvent.change(screen.getByLabelText('Nv'), { target: { value: '' } });
    expect(last.level).toBe(50);
  });

  it('has no EXP, Pontos de Fabula or Zênites: those are in Mesa and Equipamento', () => {
    fields(base());
    for (const name of ['EXP', 'Pontos de Fabula', 'Zênites'])
      expect(screen.queryByLabelText(name)).toBeNull();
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
    fields(last, {
      classDetails: () => details,
      onChange: (c) => (last = c),
    });
    expect(screen.getByText('Escolha pendente.')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('radio', { name: '+5 PM' }));
    expect(last.classes[0].benefit).toBe('mp');
    expect(screen.queryByText('Escolha pendente.')).toBeNull();
  });
});

describe('ResourcesFields', () => {
  const resources = (
    initial: Character,
    onChange?: (c: Character) => void,
  ) =>
    render(
      <Harness initial={initial} onChange={onChange}>
        {(p) => <ResourcesFields character={p.character} update={p.update} />}
      </Harness>,
    );

  it('shows Pontos de Fabula and EXP', () => {
    resources(base());
    expect(screen.getByLabelText('Pontos de Fabula')).toHaveValue(3);
    expect(screen.getByLabelText('EXP')).toHaveValue(0);
  });

  it('keeps the last value for an empty or negative EXP', () => {
    let last = base({ exp: 7 });
    resources(last, (c) => (last = c));
    fireEvent.change(screen.getByLabelText('EXP'), { target: { value: '' } });
    expect(last.exp).toBe(7);
    fireEvent.change(screen.getByLabelText('EXP'), { target: { value: '-5' } });
    expect(last.exp).toBe(7);
    fireEvent.change(screen.getByLabelText('EXP'), { target: { value: '12' } });
    expect(last.exp).toBe(12);
  });

  it('steps Pontos de Fabula and EXP by one, never below 0', () => {
    let last = base({ fabulaPoints: 1, exp: 0 });
    resources(last, (c) => (last = c));
    fireEvent.click(
      screen.getByRole('button', { name: 'Aumentar Pontos de Fabula' }),
    );
    expect(last.fabulaPoints).toBe(2);
    fireEvent.click(
      screen.getByRole('button', { name: 'Diminuir Pontos de Fabula' }),
    );
    fireEvent.click(
      screen.getByRole('button', { name: 'Diminuir Pontos de Fabula' }),
    );
    expect(last.fabulaPoints).toBe(0);
    fireEvent.click(
      screen.getByRole('button', { name: 'Diminuir Pontos de Fabula' }),
    );
    expect(last.fabulaPoints).toBe(0);
    fireEvent.click(screen.getByRole('button', { name: 'Aumentar EXP' }));
    expect(last.exp).toBe(1);
  });

  it('cuts a huge EXP or Pontos de Fabula to 9999999', () => {
    let last = base();
    resources(last, (c) => (last = c));
    for (const name of ['EXP', 'Pontos de Fabula']) {
      fireEvent.change(screen.getByLabelText(name), {
        target: { value: '1e17' },
      });
      expect(screen.getByLabelText(name)).toHaveValue(9999999);
    }
    expect(last).toMatchObject({ exp: 9999999, fabulaPoints: 9999999 });
  });
});

describe('Attribute dice and the state row', () => {
  afterEach(() => vi.restoreAllMocks());

  /** The vitals with the base dice (the header), then what Mesa shows: Estado, the steps. */
  const attrs = (initial: Character, onChange?: (c: Character) => void) =>
    render(
      <Harness initial={initial} onChange={onChange}>
        {(p) => (
          <div data-testid="sheet">
            <VitalsStrip
              character={p.character}
              update={p.update}
              stats={p.stats}
              mode="jogar"
            />
            <DiceFitNotice character={p.character} />
            <AttributeSteps character={p.character} update={p.update} />
            <StateRow
              character={p.character}
              update={p.update}
              stats={p.stats}
            />
          </div>
        )}
      </Harness>,
    );
  const card = () => within(screen.getByTestId('sheet'));
  /** A base die: the dropdowns sit behind the "Dados básicos" disclosure in Jogar. */
  const die = (attr: string) => {
    if (!card().queryByRole('combobox', { name: `${attr}: dado básico` }))
      fireEvent.click(card().getByRole('button', { name: 'Dados básicos' }));
    return card().getByRole('combobox', { name: `${attr}: dado básico` });
  };
  /** The column of an Attribute in "Dados em jogo". */
  const row = (attr: string) =>
    card().getByText(attr, { selector: 'p' }).closest('li')!;
  const button = (name: string) => card().getByRole('button', { name });

  it('has a dropdown per Attribute, in the order of the sheet, and no "Editar"', () => {
    attrs(base());
    expect(screen.queryByRole('button', { name: 'Editar' })).toBeNull();
    // Closed until asked for: Jogar keeps the dropdowns off the vitals.
    expect(card().queryAllByRole('combobox')).toHaveLength(0);
    fireEvent.click(card().getByRole('button', { name: 'Dados básicos' }));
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

  it('lays the base dice and the dice in play out as four columns from 360 px', () => {
    attrs(base());
    const steps = row('DES').closest('ul')!;
    die('DES');
    // The base dice are the header's third line, four across at any width.
    expect(die('DES').closest('ul')).toHaveClass('vitals-dice');
    expect(steps).toHaveClass('min-[360px]:grid-cols-4');
    // Label, the die in play, then the two toggles.
    expect([...row('DES').children].map((c) => c.tagName)).toEqual([
      'P',
      'P',
      'DIV',
    ]);
    expect(button('Reduzir o dado de DES')).toHaveClass('step-toggle');
    // The Estado icons wrap by the width of their names, not by breakpoint.
    expect(card().getByRole('group', { name: 'Estado' })).toHaveClass('grid');
  });

  it('puts a visible word on each die step, and keeps the long name for assistive tech', () => {
    attrs(base());
    const up = button('Aumentar o dado de DES');
    const down = button('Reduzir o dado de DES');
    expect(up).toHaveTextContent('Aumentar');
    expect(down).toHaveTextContent('Reduzir');
    // The visible word is the start of the accessible name (WCAG 2.5.3).
    expect(up).toHaveAccessibleName(/^Aumentar/);
    expect(down).toHaveAccessibleName(/^Reduzir/);
    expect(
      screen.getByText(/Aumentar e Reduzir movem o dado um passo, de d6 a d12/),
    ).toBeVisible();
    // One word on each of the four columns.
    expect(screen.getAllByText('Aumentar')).toHaveLength(4);
    expect(screen.getAllByText('Reduzir')).toHaveLength(4);
  });

  it('writes the name of every state under its icon and lists the active ones', () => {
    attrs(base());
    const state = within(card().getByRole('group', { name: 'Estado' }));
    for (const name of [
      'Crise',
      'Guarda',
      'Abalado',
      'Atordoado',
      'Enfurecido',
      'Envenenado',
      'Fraco',
      'Lento',
    ]) {
      expect(state.getByText(name, { selector: 'span' })).toBeVisible();
    }
    expect(card().queryByRole('list', { name: 'Estados ativos' })).toBeNull();
    fireEvent.click(button('Guarda'));
    fireEvent.click(button('Lento'));
    const active = within(card().getByRole('list', { name: 'Estados ativos' }));
    expect(active.getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Guarda: Resistente a todo dano e +2 em testes opostos, até o seu próximo turno.',
      'Lento: Reduz o dado de Destreza em um.',
    ]);
  });

  it('taps the name like the icon', () => {
    attrs(base());
    fireEvent.click(
      within(card().getByRole('group', { name: 'Estado' })).getByText('Fraco', {
        selector: 'span',
      }),
    );
    expect(button('Fraco')).toHaveAttribute('aria-pressed', 'true');
  });

  it('explains all eight states without toggling any', () => {
    attrs(base());
    const help = card().getByText('O que cada estado faz').closest('details')!;
    expect(help).not.toHaveAttribute('open');
    expect(within(help).getAllByRole('listitem')).toHaveLength(8);
    expect(help).toHaveTextContent('Enfurecido: Reduz os dados de Destreza');
    expect(button('Enfurecido')).toHaveAttribute('aria-pressed', 'false');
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
    // Dados em jogo says only the die in play; the base die is the header's.
    expect(within(row('DES')).getByText('d6')).toHaveAttribute(
      'aria-hidden',
      'true',
    );
    expect(within(row('DES')).queryByText(/→/)).toBeNull();
    expect(
      within(row('DES')).getByText('dado atual d6, dado básico d8'),
    ).toHaveClass('sr-only');
    // The header says it beside the label of the dropdown.
    expect(die('DES')).toHaveValue('8');
    expect(screen.getByText('→ d6')).toHaveAttribute('aria-hidden', 'true');
    expect(within(row('AST')).getByText('d8')).toBeInTheDocument();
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
    expect(within(row('VIG')).getByText('d10')).toBeInTheDocument();
    fireEvent.click(down);
    expect(last.decreased).toEqual(['vig']);
    expect(down).toHaveAttribute('aria-pressed', 'true');
    expect(within(row('VIG')).getByText('d8')).toBeInTheDocument();
    fireEvent.click(up);
    expect(last.increased).toEqual([]);
    expect(within(row('VIG')).getByText('d6')).toBeInTheDocument();
    fireEvent.click(down);
    expect(last.decreased).toEqual([]);
  });

  it.each([
    ['Aumentar o dado de DES', 'Um passo acima, até d12.'],
    ['Reduzir o dado de DES', 'Um passo abaixo, até d6.'],
  ])('has a tooltip on "%s"', (name, phrase) => {
    attrs(base());
    const step = button(name);
    expect(step).toHaveAccessibleName(name);
    expect(step).toHaveAccessibleDescription(phrase);
    const tip = tipOf(step);
    expect(tip).toHaveAttribute('role', 'tooltip');
    expect(tip).not.toBeVisible();
    fireEvent.pointerEnter(step);
    expect(tip).toBeVisible();
    expect(tip).toHaveTextContent(name);
    expect(tip).toHaveTextContent(phrase);
  });

  it('gives Guarda and each Condition an icon of its own colour', () => {
    attrs(base());
    const state = within(card().getByRole('group', { name: 'Estado' }));
    const colours = state
      .getAllByRole('button')
      .map((b) => b.querySelector('svg')!.getAttribute('class')!);
    for (const c of colours) expect(c).toMatch(/\btext-st-[a-z]+\b/);
    expect(new Set(colours).size).toBe(7);
    // Crise has its own too; lit, it is the on-stat colour on the fill.
    const off = card().getByRole('img', { name: 'Crise: inativa' });
    const crisis = off.querySelector('svg')!.getAttribute('class')!;
    expect(crisis).toMatch(/\btext-st-crisis\b/);
    expect(colours).not.toContain(crisis);
    fireEvent.change(screen.getByLabelText('PV atual'), {
      target: { value: '22' },
    });
    const on = card().getByRole('img', { name: 'Crise: ativa' });
    expect(on.querySelector('svg')!.getAttribute('class') ?? '').not.toMatch(
      /text-st-/,
    );
  });

  it('keeps a pressed toggle apart without colour: border, tint and crystal', () => {
    attrs(base());
    fireEvent.click(button('Lento'));
    const lento = button('Lento');
    expect(lento).toHaveAttribute('aria-pressed', 'true');
    expect(lento.className).toContain('state-toggle');
    expect(button('Fraco')).toHaveAttribute('aria-pressed', 'false');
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
    // Nothing to reach: it has no tooltip and no action.
    expect(on).not.toHaveAttribute('tabindex');
    expect(off).not.toHaveAttribute('tabindex');
    expect(on).not.toHaveAttribute('aria-pressed');
    fireEvent.click(on);
    expect(
      card().getByText('Crise: PV atuais na metade do máximo ou menos.'),
    ).toBeInTheDocument();
  });

  it('gives each state icon its name and its phrase for a screen reader, with no tooltip', () => {
    attrs(base());
    const state = card().getByRole('group', { name: 'Estado' });
    expect(within(state).queryByRole('tooltip')).toBeNull();
    const lento = button('Lento');
    expect(lento).toHaveAccessibleName('Lento');
    expect(lento).toHaveAccessibleDescription('Reduz o dado de Destreza em um.');
    expect(button('Guarda')).toHaveAccessibleDescription(
      'Resistente a todo dano e +2 em testes opostos, até o seu próximo turno.',
    );
    const crisis = within(state).getByRole('img', { name: 'Crise: inativa' });
    expect(crisis).toHaveAccessibleDescription(
      'PV atuais na metade do máximo ou menos.',
    );
    // Hover and focus open nothing, so nothing covers the heading.
    fireEvent.pointerEnter(lento);
    fireEvent.pointerEnter(crisis);
    act(() => lento.focus());
    expect(card().queryByRole('tooltip')).toBeNull();
    expect(
      document.getElementById(lento.getAttribute('aria-describedby')!),
    ).not.toHaveAttribute('role');
  });

  it('describes a die step by its phrase and shows the tooltip on focus', () => {
    attrs(base());
    const step = button('Reduzir o dado de DES');
    const tip = document.getElementById(
      step.getAttribute('aria-describedby')!,
    )!;
    expect(tip).toHaveAttribute('role', 'tooltip');
    expect(tip).not.toBeVisible();
    act(() => step.focus());
    expect(tip).toBeVisible();
    expect(tip).toHaveTextContent('Reduzir o dado de DES');
    expect(step).toHaveAccessibleDescription('Um passo abaixo, até d6.');
    fireEvent.keyDown(step, { key: 'Escape' });
    expect(tip).not.toBeVisible();
    act(() => step.blur());
    act(() => step.focus());
    expect(tip).toBeVisible();
    act(() => step.blur());
    expect(tip).not.toBeVisible();
  });

  it('shows the tooltip on mouse hover, which Escape also hides', () => {
    attrs(base());
    const step = button('Aumentar o dado de DES');
    const tip = document.getElementById(
      step.getAttribute('aria-describedby')!,
    )!;
    fireEvent.pointerEnter(step);
    expect(tip).toBeVisible();
    fireEvent.keyDown(document.body, { key: 'Escape' });
    expect(tip).not.toBeVisible();
    fireEvent.pointerLeave(step);
    fireEvent.pointerEnter(step);
    expect(tip).toBeVisible();
    fireEvent.pointerLeave(step);
    expect(tip).not.toBeVisible();
  });

  it('opens no tooltip for the focus a tap or click gives', () => {
    attrs(base());
    const step = button('Reduzir o dado de DES');
    const tip = document.getElementById(
      step.getAttribute('aria-describedby')!,
    )!;
    fireEvent.pointerDown(step);
    act(() => step.focus());
    fireEvent.click(step);
    expect(tip).not.toBeVisible();
  });

  const tipOf = (control: HTMLElement) =>
    document.getElementById(control.getAttribute('aria-describedby')!)!;

  /** Answers `:focus-visible` with `answer`; other selectors as usual. */
  const focusVisible = (answer: () => boolean) => {
    const matches = Element.prototype.matches;
    vi.spyOn(Element.prototype, 'matches').mockImplementation(function (
      this: Element,
      selector: string,
    ) {
      return selector === ':focus-visible'
        ? answer()
        : matches.call(this, selector);
    });
  };

  it('stays closed when a clicked button gets its focus back', () => {
    attrs(base());
    const step = button('Reduzir o dado de DES');
    // As when the window is focused again: no pointer, and not :focus-visible.
    focusVisible(() => false);
    act(() => step.focus());
    expect(tipOf(step)).not.toBeVisible();
  });

  it('opens on focus where :focus-visible is not a known selector', () => {
    attrs(base());
    const step = button('Reduzir o dado de DES');
    focusVisible(() => {
      throw new SyntaxError('unknown pseudo-class');
    });
    act(() => step.focus());
    expect(tipOf(step)).toBeVisible();
  });

  // A 200 px tooltip on a 1024 px screen, by where its 44 px icon is.
  it.each([
    ['in the middle', 378, 100, 300, false],
    ['by the left edge', 16, 100, 8, false],
    ['by the right edge', 960, 100, 816, false],
    ['at the top of the screen', 378, -10, 300, true],
  ])(
    'keeps the tooltip of an icon %s on screen, next to it',
    (_, icon, top, expected, below) => {
      // On the prototype that owns it: a spy on the inherited accessor of
      // `documentElement` is not undone cleanly.
      vi.spyOn(Element.prototype, 'clientWidth', 'get').mockReturnValue(1024);
      // Until it is moved, the right edge of the tooltip is the icon's.
      const unmoved = icon + 44 - 200;
      vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(
        function (this: Element) {
          return (
            this.getAttribute('role') === 'tooltip'
              ? { left: unmoved, width: 200, top }
              : { left: icon, right: icon + 44 }
          ) as unknown as DOMRect;
        },
      );
      attrs(base());
      const step = button('Reduzir o dado de DES');
      fireEvent.pointerEnter(step);
      const tip = tipOf(step);
      const shift = parseFloat(tip.style.getPropertyValue('--hint-shift'));
      expect(unmoved + shift).toBe(expected);
      expect(tip.hasAttribute('data-below')).toBe(below);
      // The wrapper of the control, not the row, is what it is placed by.
      expect(tip.parentElement).toHaveClass('relative');
      expect(tip.parentElement).toContainElement(step);
    },
  );

  it('draws every state icon without a background square', () => {
    attrs(base());
    const state = card().getByRole('group', { name: 'Estado' });
    expect(state.querySelector('path[d="M0 0h512v512H0z"]')).toBeNull();
  });

  it.each([
    [
      5,
      { des: 12, vig: 8, ast: 6, von: 6 },
      'Os conjuntos iniciais são d8/d8/d8/d8, d10/d8/d8/d6 e d10/d10/d6/d6.',
    ],
    [
      20,
      { des: 8, vig: 8, ast: 8, von: 8 },
      'No nível 20 um dado básico sobe um passo; no 40, mais um.',
    ],
    [
      40,
      { des: 10, vig: 8, ast: 8, von: 8 },
      'No nível 20 um dado básico sobe um passo; no 40, mais um.',
    ],
  ] as const)('warns at level %i about dice that do not fit', (level, attributes, text) => {
    attrs(base({ level, attributes }));
    expect(
      card().getByText('Os dados não combinam com o nível.'),
    ).toBeInTheDocument();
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
  const select = (name: string) => screen.getByRole('combobox', { name });
  const badge = (control: HTMLElement) =>
    control.parentElement!.querySelector('[data-badge]');
  const tip = (control: HTMLElement) =>
    document.getElementById(control.getAttribute('aria-describedby')!)!;
  /** Marked as changed by Guarda: dashed on the cell, and in the tooltip. */
  const cue = (control: HTMLElement) => ({
    cell: control.parentElement!.hasAttribute('data-guarded'),
    tooltip: /Guarda/.test(tip(control).textContent!),
  });
  const marked = { cell: true, tooltip: true };
  const unmarked = { cell: false, tooltip: false };

  it('is nine icons, each under a menu that explains the codes', () => {
    aff(base());
    const selects = screen.getAllByRole('combobox');
    expect(selects.map((s) => s.getAttribute('aria-label'))).toEqual(
      [
        'físico',
        'ar',
        'raio',
        'trevas',
        'terra',
        'fogo',
        'gelo',
        'luz',
        'veneno',
      ].map((name) => `${name}: sem afinidade`),
    );
    const fire = select('fogo: sem afinidade');
    expect(within(fire).getByRole('group', { name: 'fogo' })).toContainElement(
      within(fire).getAllByRole('option')[0],
    );
    expect(
      within(fire)
        .getAllByRole('option')
        .map((o) => o.textContent),
    ).toEqual([
      '– · Dano normal.',
      'RS · Perde metade dos PV desse tipo.',
      'IM · Não perde PV desse tipo.',
      'AB · Recupera PV em vez de perder.',
      'VU · Perde o dobro de PV desse tipo.',
    ]);
    for (const control of selects) {
      expect(
        control.parentElement!.querySelector('svg[aria-hidden="true"]'),
      ).not.toBeNull();
      expect(badge(control)).toBeNull();
    }
  });

  it('gives every damage type an icon of its own colour', () => {
    aff(base());
    const colours = screen
      .getAllByRole('combobox')
      .map((s) => s.parentElement!.querySelector('svg')!.getAttribute('class')!);
    for (const c of colours) expect(c).toMatch(/\btext-dmg-[a-z]+\b/);
    expect(new Set(colours).size).toBe(9);
  });

  it('spreads the cells across the card, keeping their size', () => {
    aff(base());
    const grid = screen.getAllByRole('combobox')[0].closest('.affinity-cell')!
      .parentElement!.parentElement!;
    expect(grid).toHaveClass('grid', 'justify-between');
  });

  it('writes the name of every damage type under its icon', () => {
    aff(base());
    const names = [
      'Físico',
      'Ar',
      'Raio',
      'Trevas',
      'Terra',
      'Fogo',
      'Gelo',
      'Luz',
      'Veneno',
    ];
    for (const name of names) {
      const label = screen.getByText(name, { selector: 'span' });
      expect(label).toBeVisible();
      // Beside the cell, not inside the menu.
      expect(label.previousElementSibling).toHaveClass('affinity-cell');
    }
  });

  it('keeps a visible key to the four badges, with Guarda on or off', () => {
    const { unmount } = render(
      <Harness initial={base()}>{(p) => <AffinitiesCard {...p} />}</Harness>,
    );
    const key = () => document.querySelector('[data-affinity-key]')!;
    expect(key()).toBeVisible();
    expect(key().textContent).toBe(
      'Toque num ícone para marcar. RS Resistente · IM Imune · AB Absorve · VU Vulnerável.',
    );
    unmount();
    aff(base({ guard: true }));
    expect(key()).toBeVisible();
  });

  it('explains Guarda in one line, only while it is on', () => {
    const { unmount } = render(
      <Harness initial={base()}>{(p) => <AffinitiesCard {...p} />}</Harness>,
    );
    expect(screen.queryByText(/Guarda ligada/)).toBeNull();
    unmount();
    aff(base({ guard: true }));
    expect(screen.getAllByText(/Guarda ligada/)).toHaveLength(1);
    expect(screen.getByText(/resistência a todo dano/)).toBeInTheDocument();
  });

  it('stores a chosen Affinity, badges it, and removes the key on –', () => {
    let last = base();
    aff(last, (c) => (last = c));
    fireEvent.change(select('fogo: sem afinidade'), {
      target: { value: 'RS' },
    });
    expect(last.affinities).toEqual({ fire: 'RS' });
    const fire = select('fogo: Resistente');
    expect(badge(fire)).toHaveTextContent('RS');
    expect(fire).toHaveValue('RS');
    fireEvent.change(fire, { target: { value: '' } });
    expect(last.affinities).toEqual({});
    expect(badge(select('fogo: sem afinidade'))).toBeNull();
  });

  it('shows what Guarda changes, without changing what is stored', () => {
    let last = base({
      guard: true,
      affinities: { fire: 'VU', ice: 'IM', air: 'RS' },
    });
    aff(last, (c) => (last = c));
    const bolt = select('raio: Resistente (Guarda)');
    expect(badge(bolt)).toHaveTextContent('RS');
    expect(bolt).toHaveValue('');
    const fire = select('fogo: sem afinidade (Guarda)');
    expect(badge(fire)).toHaveTextContent('–');
    expect(fire).toHaveValue('VU');
    // Not changed by Guarda.
    expect(badge(select('gelo: Imune'))).toHaveTextContent('IM');
    expect(badge(select('ar: Resistente'))).toHaveTextContent('RS');
    fireEvent.change(bolt, { target: { value: 'AB' } });
    expect(last.affinities).toEqual({
      fire: 'VU',
      ice: 'IM',
      air: 'RS',
      bolt: 'AB',
    });
  });

  it('marks on screen a Resistance that comes from Guarda', () => {
    aff(base({ guard: true }));
    const bolt = select('raio: Resistente (Guarda)');
    expect(cue(bolt)).toEqual(marked);
    expect(badge(bolt)).toHaveTextContent('RS');
  });

  it('marks on screen a Vulnerability that Guarda cancels', () => {
    aff(base({ guard: true, affinities: { fire: 'VU' } }));
    const fire = select('fogo: sem afinidade (Guarda)');
    expect(cue(fire)).toEqual(marked);
    expect(badge(fire)).toHaveTextContent('–');
  });

  it.each([
    ['RS', 'Resistente'],
    ['IM', 'Imune'],
    ['AB', 'Absorve'],
  ] as const)('marks nothing where Guarda leaves a stored %s', (code, effect) => {
    aff(base({ guard: true, affinities: { fire: code } }));
    const fire = select(`fogo: ${effect}`);
    expect(cue(fire)).toEqual(unmarked);
    expect(badge(fire)).toHaveTextContent(code);
  });

  it('marks nothing while Guarda is off', () => {
    aff(base({ affinities: { fire: 'VU', ice: 'RS' } }));
    expect(cue(select('fogo: Vulnerável'))).toEqual(unmarked);
    expect(cue(select('gelo: Resistente'))).toEqual(unmarked);
    expect(cue(select('raio: sem afinidade'))).toEqual(unmarked);
  });

  it('keeps a clicked menu quiet when its window gets focus again', () => {
    aff(base());
    const fire = select('fogo: sem afinidade');
    const tip = document.getElementById(
      fire.getAttribute('aria-describedby')!,
    )!;
    fireEvent.pointerDown(fire);
    act(() => fire.focus());
    fireEvent.click(fire);
    // A window switch: blur and focus, while it stays the active element. A
    // clicked select still matches :focus-visible.
    fireEvent.blur(fire);
    fireEvent.focus(fire);
    expect(tip).not.toBeVisible();
    // Once the focus has really left, the keyboard opens it again.
    act(() => fire.blur());
    act(() => fire.focus());
    expect(tip).toBeVisible();
  });

  it('names the damage and the effect in a tooltip', () => {
    aff(base({ guard: true }));
    const fire = select('fogo: Resistente (Guarda)');
    expect(fire).toHaveAccessibleDescription('Perde metade dos PV desse tipo.');
    const tip = document.getElementById(
      fire.getAttribute('aria-describedby')!,
    )!;
    expect(tip).not.toBeVisible();
    fireEvent.pointerEnter(fire);
    expect(tip).toBeVisible();
    expect(tip).toHaveTextContent('Fogo');
  });
});

describe('ResourcesFields level up', () => {
  const resources = (
    initial: Character,
    onChange?: (c: Character) => void,
  ) =>
    render(
      <Harness initial={initial} onChange={onChange}>
        {(p) => <ResourcesFields character={p.character} update={p.update} />}
      </Harness>,
    );
  const button = () =>
    screen.queryByRole('button', { name: 'Subir de nível (10 EXP)' });

  it('shows the chip from 10 EXP and not at 9, as visible text', () => {
    resources(base({ exp: 9 }));
    expect(button()).toBeNull();
    fireEvent.change(screen.getByLabelText('EXP'), { target: { value: '10' } });
    expect(button()).toBeInTheDocument();
    expect(button()).toHaveTextContent('Subir de nível (10 EXP)');
  });

  it('says what a level costs while the chip is hidden', () => {
    resources(base({ exp: 3 }));
    expect(screen.getByText('Cada nível custa 10 EXP.')).toBeInTheDocument();
    fireEvent.change(screen.getByLabelText('EXP'), { target: { value: '10' } });
    expect(screen.queryByText('Cada nível custa 10 EXP.')).toBeNull();
  });

  it('raises the level, spends 10 EXP and hides itself', () => {
    let last = base({ exp: 12 });
    resources(base({ exp: 12, level: 5 }), (c) => (last = c));
    fireEvent.click(button()!);
    expect(last.level).toBe(6);
    expect(last.exp).toBe(2);
    expect(screen.getByLabelText('EXP')).toHaveValue(2);
    expect(button()).toBeNull();
  });

  it('does not appear at level 50', () => {
    resources(base({ exp: 10, level: 50 }));
    expect(button()).toBeNull();
  });
});

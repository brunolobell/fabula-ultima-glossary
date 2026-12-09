import { resolveSlug, validateSeed } from '../../seed-validation';
import { seedEntries } from '..';

const effects = seedEntries.filter(
  (e) => e.type === 'feature' && e.details.kind === 'cookbook',
);
const bySlug = (slug: string) =>
  seedEntries.find((e) => resolveSlug(e) === slug);

/** The d12 row, the name we give it (the book only numbers the rows) and what it asks. */
const BOOK: [number, string, string | undefined][] = [
  [1, 'Recuperar condição', 'condition'],
  [2, 'Causar condição', 'condition'],
  [3, 'Recuperar PV', undefined],
  [4, 'Recuperar PM', undefined],
  [5, 'Causar dano', 'damage-type'],
  [6, 'Dano adicional', 'damage-type'],
  [7, 'Impedir Guarda', undefined],
  [8, 'Impedir Feitiço', undefined],
  [9, 'Impedir Poder', undefined],
  [10, 'Resistência', 'damage-type'],
  [11, 'Dado maior', 'attribute'],
  [12, 'Tipo de dano fixo', 'damage-type'],
];

describe('the effects of the Gourmet cookbook (Atlas Natural Fantasy, p. 152)', () => {
  it('seeds the 12 rows of the d12 table, in order', () => {
    expect(effects.map((e) => e.name)).toEqual(BOOK.map(([, name]) => name));
    for (const [d12, name] of BOOK) {
      expect(effects.find((e) => e.name === name)?.body).toContain(
        `**d12:** ${d12}`,
      );
    }
  });

  it('pins which effects ask for a condition, a damage type or an Attribute', () => {
    expect(
      effects.map((e) => (e.details as { choice?: string }).choice),
    ).toEqual(BOOK.map(([, , choice]) => choice));
  });

  it('belong to the Gourmet, on page 152, from the Natural Fantasy Atlas', () => {
    for (const effect of effects) {
      expect(effect.source).toBe('natural-fantasy');
      expect(effect.page).toBe(152);
      expect(effect.details).toMatchObject({
        kind: 'cookbook',
        classSlug: 'gourmet',
      });
      expect(effect.details).not.toHaveProperty('tier');
    }
  });

  it('list the options of each choice with the words the book prints', () => {
    const body = (name: string) =>
      effects.find((e) => e.name === name)?.body ?? '';
    for (const name of ['Recuperar condição', 'Causar condição']) {
      expect(body(name)).toContain(
        'atordoado, furioso, envenenado, abalado, lento ou fraco',
      );
    }
    for (const name of [
      'Causar dano',
      'Dano adicional',
      'Resistência',
      'Tipo de dano fixo',
    ]) {
      expect(body(name)).toContain('fogo, gelo, raio, terra ou veneno');
    }
    expect(body('Dado maior')).toContain('Destreza, Astúcia, Vigor ou Vontade');
  });

  it('keep the numbers of the book', () => {
    const text = (name: string) => {
      const e = effects.find((x) => x.name === name);
      return `${e?.summary} ${e?.body}`;
    };
    expect(text('Recuperar PV')).toContain('40 PV');
    expect(text('Recuperar PV')).toContain('50');
    expect(text('Recuperar PM')).toContain('40 PM');
    expect(text('Recuperar PM')).toContain('50');
    expect(text('Causar dano')).toContain('20 pontos de dano');
    expect(text('Causar dano')).toContain('30');
    expect(text('Dano adicional')).toContain('5 pontos de dano adicional');
    expect(text('Dado maior')).toContain('d12');
  });

  it('say which effects work only in conflict scenes (5 to 12)', () => {
    for (const [d12, name] of BOOK) {
      const body = effects.find((e) => e.name === name)?.body ?? '';
      if (d12 >= 5) expect(body).toContain('só funciona em cenas de conflito');
      else expect(body).not.toContain('só funciona em cenas de conflito');
    }
  });

  it('are linked once each by the generated table of the Gourmet', () => {
    const body = bySlug('gourmet')?.body ?? '';
    expect(body).toContain('| Efeito | d12 | O que faz |');
    for (const effect of effects) {
      expect(body.split(`[[${resolveSlug(effect)}]]`)).toHaveLength(2);
      expect(body).toContain(effect.summary);
    }
  });

  it('keep the special rules and the flavor table in the Class body', () => {
    const body = bySlug('gourmet')?.body ?? '';
    expect(body).toContain('### Regras especiais dos efeitos');
    expect(body).toContain('| d6 | Sabor |');
  });

  it('have no duplicate slugs and keep plain-text summaries', () => {
    expect(new Set(effects.map(resolveSlug)).size).toBe(12);
    for (const effect of effects) {
      expect(effect.summary).not.toMatch(/\*\*|\[\[|\|/);
      expect(effect.body?.length).toBeGreaterThan(0);
    }
  });

  it('leave the ingredients without Entries: the flavors are a constant of the web app', () => {
    expect(
      seedEntries.filter(
        (e) => e.type === 'feature' && e.details.kind === 'ingredient',
      ),
    ).toHaveLength(0);
  });

  it('pick nothing through a grant: Culinária carries a limit, not a count of picks', () => {
    expect(bySlug('culinaria')?.details).not.toHaveProperty('grants');
  });

  it('validate with the rest of the seed', () => {
    expect(validateSeed(seedEntries)).toEqual([]);
  });
});

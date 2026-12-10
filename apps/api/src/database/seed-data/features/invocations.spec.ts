import { resolveSlug, validateSeed } from '../../seed-validation';
import { seedEntries } from '..';

const invocations = seedEntries.filter(
  (e) => e.type === 'feature' && e.details.kind === 'invocation',
);
const bySlug = (slug: string) =>
  seedEntries.find((e) => resolveSlug(e) === slug);

/** Printed name, Manancial, page and the NP that opens it, in the book's order. */
const BOOK: [string, string, number, number][] = [
  ['Aero Explosão', 'Ar', 156, 1],
  ['Aero Praga', 'Ar', 156, 2],
  ['Brisa', 'Ar', 156, 3],
  ['Tornado', 'Ar', 156, 3],
  ['Geo Explosão', 'Terra', 157, 1],
  ['Geo Praga', 'Terra', 157, 2],
  ['Germinar', 'Terra', 157, 3],
  ['Areia Movediça', 'Terra', 157, 3],
  ['Pyro Explosão', 'Fogo', 157, 1],
  ['Pyro Praga', 'Fogo', 157, 2],
  ['Centelha', 'Fogo', 157, 3],
  ['Fumaça', 'Fogo', 157, 3],
  ['Electro Explosão', 'Raio', 157, 1],
  ['Electro Praga', 'Raio', 157, 2],
  ['Estática', 'Raio', 157, 3],
  ['Trovão', 'Raio', 157, 3],
  ['Hidro Explosão', 'Água', 157, 1],
  ['Hidro Praga', 'Água', 157, 2],
  ['Calafrio', 'Água', 157, 3],
  ['Congelamento', 'Água', 157, 3],
];

describe('the Invocações of the Atlas Natural Fantasy', () => {
  it('seeds the 20, in the book order, with the printed names', () => {
    expect(invocations.map((e) => e.name)).toEqual(BOOK.map(([name]) => name));
  });

  it('belong to the Invocador, on pages 156 (Ar) and 157 (the rest)', () => {
    for (const invocation of invocations) {
      expect(invocation.source).toBe('natural-fantasy');
      expect(invocation.details).toMatchObject({
        kind: 'invocation',
        classSlug: 'invocador',
      });
    }
    expect(invocations.map((e) => e.page)).toEqual(BOOK.map(([, , p]) => p));
  });

  it('record the NP that opens each in details.tier: Explosão 1, Praga 2, the others 3', () => {
    expect(
      invocations.map((e) => (e.details as { tier?: number }).tier),
    ).toEqual(BOOK.map(([, , , np]) => np));
  });

  it('say in the body the same NP as details.tier', () => {
    for (const [name, , , np] of BOOK) {
      const entry = invocations.find((e) => e.name === name);
      expect(entry?.body).toContain(`**Acesso:** NP ${np}`);
      expect((entry?.details as { tier?: number }).tier).toBe(np);
    }
  });

  it('name the Manancial in each body', () => {
    for (const [name, manancial] of BOOK) {
      const body = invocations.find((e) => e.name === name)?.body ?? '';
      expect(body).toContain(`**Manancial:** ${manancial} (dano de `);
    }
  });

  it('have no duplicate slugs and keep plain-text summaries', () => {
    const slugs = invocations.map(resolveSlug);
    expect(new Set(slugs).size).toBe(20);
    for (const invocation of invocations) {
      expect(invocation.summary).not.toMatch(/\*\*|\[\[|\|/);
      expect(invocation.body?.length).toBeGreaterThan(0);
    }
    // The Escala do Trovão has its own slug, so the Invocação may have the bare one.
    expect(bySlug('trovao')?.type).toBe('feature');
    expect(bySlug('escala-do-trovao')?.name).toBe('Escala do Trovão');
  });

  it('keep the numbers of the book', () => {
    for (const [name, , , np] of BOOK) {
      const entry = invocations.find((e) => e.name === name);
      const text = `${entry?.summary} ${entry?.body}`;
      if (np === 1) expect(text).toContain('20 pontos de dano');
      if (np === 2) expect(text).toContain('5 pontos de dano adicional');
    }
    const body = (slug: string) => bySlug(slug)?.body ?? '';
    expect(body('brisa')).toContain('30 PV');
    expect(body('germinar')).toContain('30 PV');
    expect(body('tornado')).toContain('10 pontos de dano de ar');
    expect(body('fumaca')).toContain('20 PM');
    expect(body('trovao')).toContain('20 PM');
    expect(body('calafrio')).toContain('20 PM');
    expect(body('congelamento')).toContain('10 pontos de dano de gelo');
    expect(body('aero-praga')).toContain('raio e fogo');
    expect(body('geo-praga')).toContain('ar e gelo');
    expect(body('pyro-praga')).toContain('terra e gelo');
    expect(body('electro-praga')).toContain('terra e fogo');
    expect(body('hidro-praga')).toContain('ar e raio');
  });

  it('are linked once each by the generated table of the Class', () => {
    const body = bySlug('invocador')?.body ?? '';
    expect(body).toContain('| Invocação | Manancial | Acesso | Efeito |');
    expect(body).toContain('## Como fazer uma invocação');
    for (const invocation of invocations) {
      const slug = resolveSlug(invocation);
      expect(body.split(`[[${slug}]]`)).toHaveLength(2);
      expect(body).toContain(invocation.summary);
    }
  });

  it('pick nothing: the Poder Invocação grants no features', () => {
    expect(bySlug('invocacao')?.details).not.toHaveProperty('grants');
  });

  it('validate with the rest of the seed', () => {
    expect(validateSeed(seedEntries)).toEqual([]);
  });
});

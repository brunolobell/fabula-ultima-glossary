import { resolveSlug, validateSeed } from '../../seed-validation';
import { seedEntries } from '..';

const gifts = seedEntries.filter(
  (e) => e.type === 'feature' && e.details.kind === 'psychic-gift',
);
const bySlug = (slug: string) =>
  seedEntries.find((e) => resolveSlug(e) === slug);

describe('the Dons of the Esper (Atlas Techno Fantasy)', () => {
  it('seeds the 9, in the book order, with the printed names', () => {
    expect(gifts.map((e) => e.name)).toEqual([
      'Atmocinese',
      'Clarividência',
      'Escudo Psíquico',
      'Fotocinese',
      'Gravitocinese',
      'Presença Reconfortante',
      'Retaliação Psíquica',
      'Termocinese',
      'Transferência de Vida',
    ]);
    expect(new Set(gifts.map(resolveSlug)).size).toBe(9);
  });

  it('belong to the Esper, on pages 152 (2) and 153 (7) of the Atlas', () => {
    for (const gift of gifts) {
      expect(gift.source).toBe('techno-fantasy');
      expect(gift.details).toEqual({
        kind: 'psychic-gift',
        classSlug: 'esper',
      });
    }
    expect(gifts.map((e) => e.page)).toEqual([
      ...Array<number>(2).fill(152),
      ...Array<number>(7).fill(153),
    ]);
  });

  it('start with the event and keep plain-text summaries', () => {
    for (const gift of gifts) {
      expect(gift.body).toMatch(/^\*\*Evento:\*\* .+\n/);
      expect(gift.summary).not.toMatch(/\*\*|\[\[|\|/);
    }
  });

  it('keep the formulas and the level bonuses of the book', () => {
    expect(bySlug('transferencia-de-vida')?.body).toContain('5 + (5 × S)');
    expect(bySlug('presenca-reconfortante')?.body).toContain('10 + (5 × S)');
    expect(bySlug('retaliacao-psiquica')?.body).toContain(
      '**+20** a partir do 40º',
    );
    expect(bySlug('atmocinese')?.body).toContain('2 + S');
  });

  it('are linked once each by the generated table of the Class', () => {
    const body = bySlug('esper')?.body ?? '';
    expect(body).toContain('| Dom | Evento | Efeito |');
    for (const gift of gifts) {
      const slug = resolveSlug(gift);
      expect(body.split(`[[${slug}]]`)).toHaveLength(2);
      expect(body).toContain(gift.summary);
    }
  });

  it('are granted one per level by the Poder Dons Psíquicos', () => {
    expect(bySlug('dons-psiquicos')?.details).toMatchObject({
      grants: { features: [{ kinds: ['psychic-gift'], perLevel: 1 }] },
    });
  });

  it('validate with the rest of the seed', () => {
    expect(validateSeed(seedEntries)).toEqual([]);
  });
});

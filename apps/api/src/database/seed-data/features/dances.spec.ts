import { resolveSlug, validateSeed } from '../../seed-validation';
import { seedEntries } from '..';

const dances = seedEntries.filter(
  (e) => e.type === 'feature' && e.details.kind === 'dance',
);
const bySlug = (slug: string) =>
  seedEntries.find((e) => resolveSlug(e) === slug);

describe('the Danças of the Atlas High Fantasy', () => {
  it('seeds the 17, in the book order, with the printed names', () => {
    expect(dances.map((e) => e.name)).toEqual(
      [
        'do Anjo',
        'da Banshee',
        'da Fênix',
        'do Golem',
        'do Grifo',
        'da Hidra',
        'do Ieti',
        'do Kraken',
        'do Leão',
        'da Mênade',
        'do Mirmidão',
        'do Morcego',
        'do Ouroboros',
        'do Pavão',
        'do Pesadelo',
        'do Sátiro',
        'do Unicórnio',
      ].map((of) => `Dança ${of}`),
    );
  });

  it('belong to the Dançarino, on pages 140 and 141 of the Atlas', () => {
    for (const dance of dances) {
      expect(dance.source).toBe('high-fantasy');
      expect(dance.details).toEqual({ kind: 'dance', classSlug: 'dancarino' });
    }
    expect(dances.map((e) => e.page)).toEqual([
      ...Array<number>(9).fill(140),
      ...Array<number>(8).fill(141),
    ]);
  });

  it('start with the duration and keep plain-text summaries', () => {
    for (const dance of dances) {
      expect(dance.body).toMatch(
        /^\*\*Duração:\*\* (instantânea|até o início do seu próximo turno)\n/,
      );
      expect(dance.summary).not.toMatch(/\*\*|\[\[/);
    }
  });

  it('give the elemental choice to the seven elemental dances', () => {
    const elemental = dances.filter((e) => e.body?.includes('**Escolha um:**'));
    expect(elemental.map(resolveSlug)).toEqual([
      'danca-do-anjo',
      'danca-da-fenix',
      'danca-do-golem',
      'danca-do-grifo',
      'danca-do-ieti',
      'danca-do-mirmidao',
      'danca-do-morcego',
    ]);
    for (const dance of elemental)
      expect(dance.body).toContain('ataques e feitiços');
  });

  it('keeps the level bonuses of the Unicórnio', () => {
    const body = bySlug('danca-do-unicornio')?.body;
    expect(body).toContain('**+5** a partir do 20º nível');
    expect(body).toContain('**+10** a partir do 40º');
  });

  it('are linked once each by the generated table of the Class', () => {
    const body = bySlug('dancarino')?.body ?? '';
    expect(body).toContain('| Dança | Duração | Efeito |');
    for (const dance of dances) {
      const slug = resolveSlug(dance);
      expect(body.split(`[[${slug}]]`)).toHaveLength(2);
      expect(body).toContain(dance.summary);
    }
  });

  it('are granted one per level by the Poder Dança', () => {
    expect(bySlug('danca')?.details).toMatchObject({
      grants: { features: [{ kinds: ['dance'], perLevel: 1 }] },
    });
  });

  it('validate with the rest of the seed', () => {
    expect(validateSeed(seedEntries)).toEqual([]);
  });
});

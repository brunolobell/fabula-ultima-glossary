import { resolveSlug, validateSeed } from '../../seed-validation';
import { seedEntries } from '..';

const seeds = seedEntries.filter(
  (e) => e.type === 'feature' && e.details.kind === 'magiseed',
);
const bySlug = (slug: string) =>
  seedEntries.find((e) => resolveSlug(e) === slug);

/** Printed name, page and the section labels of the book's effect table. */
const BOOK: [string, number, string[]][] = [
  ['Asfódelo-do-Cemitério', 141, ['1', '2', '3']],
  ['Beladona-de-Folha-Curva', 141, ['0–1', '2–3']],
  ['Cravo-Furioso', 142, ['0–1']],
  ['Crisântemo-Ardente', 142, ['1–3']],
  ['Dália-do-Deserto', 142, ['0–1', '2–3']],
  ['Dente-de-Leão-Saltitante', 143, ['1–3']],
  ['Espinheiro-Chifrudo', 143, ['0–1', '2–3']],
  ['Estrelícia-Prateada', 143, ['0–1', '2–3']],
  ['Gazânia Peregrina', 143, ['1–2', '3']],
  ['Ginkgo-Dourado', 144, ['1', '2–3']],
  ['Íris-Eremita', 144, ['1', '2–3']],
  ['Lírio-Medicinal', 144, ['0–1', '2–3']],
  ['Lótus-Oceânica', 145, ['0–1', '2', '3']],
  ['Magnólia-Lunar', 145, ['1–3']],
  ['Muralha-de-Espinhos', 145, ['0–1', '2', '3']],
  ['Narciso-do-Ártico', 146, ['0–1', '2–3']],
  ['Orquídea-Listrada', 146, ['1', '2', '3']],
  ['Peônia-Estrelada', 146, ['1', '2', '3']],
  ['Protea-Real', 147, ['0–1', '2', '3']],
  ['Rosa-Serrilhada', 147, ['1', '2', '3']],
];

const labelsOf = (body: string) =>
  [...body.matchAll(/^- \*\*([^:*]+):\*\*/gm)].map((m) => m[1]);

describe('the Magissementes of the Atlas Natural Fantasy', () => {
  it('seeds the 20, in the book order, with the printed names', () => {
    expect(seeds.map((e) => e.name)).toEqual(BOOK.map(([name]) => name));
  });

  it('belong to the Floralista, on pages 141 to 147 of the Atlas (2/3/4/3/3/3/2)', () => {
    for (const seed of seeds) {
      expect(seed.source).toBe('natural-fantasy');
      expect(seed.details).toEqual({
        kind: 'magiseed',
        classSlug: 'floralista',
      });
    }
    expect(seeds.map((e) => e.page)).toEqual(BOOK.map(([, page]) => page));
    const perPage = new Map<number, number>();
    for (const { page } of seeds) {
      const key = page ?? 0;
      perPage.set(key, (perPage.get(key) ?? 0) + 1);
    }
    expect([...perPage.values()]).toEqual([2, 3, 4, 3, 3, 3, 2]);
  });

  it('list the effect of each section number the book prints', () => {
    for (const [name, , labels] of BOOK) {
      const seed = seeds.find((e) => e.name === name);
      expect(labelsOf(seed?.body ?? '')).toEqual(labels);
    }
  });

  it('keep plain-text summaries and no pasted markup', () => {
    for (const seed of seeds) {
      expect(seed.summary.length).toBeGreaterThan(20);
      expect(seed.summary).not.toMatch(/\*\*|\[\[|\|/);
    }
  });

  it('have unique slugs, and the Muralha has its own', () => {
    const slugs = seeds.map(resolveSlug);
    expect(new Set(slugs).size).toBe(20);
    expect(resolveSlug(seeds[14])).toBe('muralha-de-espinhos-magissemente');
    expect(bySlug('muralha-de-espinhos')?.type).toBe('heroic-skill');
    expect(bySlug('muralha-de-espinhos-magissemente')?.type).toBe('feature');
  });

  it('keep the numbers of the book', () => {
    const body = (slug: string) => bySlug(slug)?.body ?? '';
    expect(body('asfodelo-do-cemiterio')).toContain('**15 + seu NP');
    expect(body('ginkgo-dourado')).toContain('**5 + seu NP');
    expect(body('lirio-medicinal')).toContain('**15 + seu NP');
    expect(body('gazania-peregrina')).toContain('**2 Pontos de Inventário**');
    expect(body('gazania-peregrina')).toContain('**1 Ponto de Inventário**');
    expect(body('muralha-de-espinhos-magissemente')).toContain('**5 + seu NP');
    expect(body('lotus-oceanica')).toContain('máximo d12');
    expect(body('protea-real')).toContain('máximo d12');
    expect(body('rosa-serrilhada')).toContain('dano de **luz**');
  });

  it('are linked once each by the generated table of the Class', () => {
    const body = bySlug('floralista')?.body ?? '';
    expect(body).toContain('| Magissemente | Efeitos |');
    for (const seed of seeds) {
      const slug = resolveSlug(seed);
      expect(body.split(`[[${slug}]]`)).toHaveLength(2);
      expect(body).toContain(seed.summary);
    }
    expect(body).not.toContain('### Asfódelo-do-Cemitério');
  });

  it('are granted one per level by the Poder Cloromancia', () => {
    expect(bySlug('cloromancia')?.details).toMatchObject({
      grants: { features: [{ kinds: ['magiseed'], perLevel: 1 }] },
    });
  });

  it('validate with the rest of the seed', () => {
    expect(validateSeed(seedEntries)).toEqual([]);
  });
});

import { resolveSlug, validateSeed } from '../../seed-validation';
import { seedEntries } from '..';

const therioforms = seedEntries.filter(
  (e) => e.type === 'feature' && e.details.kind === 'therioform',
);
const bySlug = (slug: string) =>
  seedEntries.find((e) => resolveSlug(e) === slug);

describe('the Terioformas of the Atlas Techno Fantasy', () => {
  it('seeds the 12, in the book order, with the printed names', () => {
    expect(therioforms.map((e) => e.name)).toEqual([
      'Anfíbia',
      'Arpátida',
      'Dinamotéria',
      'Eletrófora',
      'Neurofagoida',
      'Pirófora',
      'Placófora',
      'Pneumófora',
      'Polípoda',
      'Pterotéria',
      'Taquitéria',
      'Toxicófora',
    ]);
  });

  it('belong to the Mutante, on pages 156 and 157 of the Atlas', () => {
    for (const therioform of therioforms) {
      expect(therioform.source).toBe('techno-fantasy');
      expect(therioform.details).toEqual({
        kind: 'therioform',
        classSlug: 'mutante',
      });
    }
    expect(therioforms.map((e) => e.page)).toEqual([
      ...Array<number>(5).fill(156),
      ...Array<number>(7).fill(157),
    ]);
  });

  it('have unique slugs', () => {
    const slugs = therioforms.map(resolveSlug);
    expect(new Set(slugs).size).toBe(12);
  });

  it('start with the Genoclepse suggestion and keep plain-text summaries', () => {
    for (const therioform of therioforms) {
      expect(therioform.body).toMatch(/^\*\*Sugestões de Genoclepse:\*\* .+\n/);
      expect(therioform.summary).not.toMatch(/\*\*|\[\[|\|/);
    }
  });

  it('keeps the rules numbers of a few terioformas', () => {
    expect(bySlug('anfibia')?.body).toContain('5 PV adicionais');
    expect(bySlug('neurofagoida')?.body).toContain('[[biofagia]]');
    expect(bySlug('neurofagoida')?.body).toContain(
      '4 + seu NP em Teriomorfose',
    );
    expect(bySlug('placofora')?.body).toContain('13 + (metade do seu NP');
    expect(bySlug('polipoda')?.body).toContain('multi (3)');
  });

  it('are linked once each by the generated table of the Class', () => {
    const body = bySlug('mutante')?.body ?? '';
    expect(body).toContain('| Terioforma | Sugestões de Genoclepse | Efeito |');
    for (const therioform of therioforms) {
      const slug = resolveSlug(therioform);
      expect(body.split(`[[${slug}]]`)).toHaveLength(2);
      expect(body).toContain(therioform.summary);
    }
  });

  it('are granted one per level by the Poder Teriomorfose', () => {
    expect(bySlug('teriomorfose')?.details).toMatchObject({
      grants: { features: [{ kinds: ['therioform'], perLevel: 1 }] },
    });
  });

  it('validate with the rest of the seed', () => {
    expect(validateSeed(seedEntries)).toEqual([]);
  });
});

import { resolveSlug, validateSeed } from '../../seed-validation';
import { seedEntries } from '..';

const keys = seedEntries.filter(
  (e) => e.type === 'feature' && e.details.kind === 'key',
);
const tones = seedEntries.filter(
  (e) => e.type === 'feature' && e.details.kind === 'tone',
);
const bySlug = (slug: string) =>
  seedEntries.find((e) => resolveSlug(e) === slug);

describe('the Escalas and Tons of the Atlas High Fantasy', () => {
  it('seeds the 8 Escalas, in the book order, with the printed names', () => {
    expect(keys.map((e) => e.name)).toEqual([
      'Escala da Chama',
      'Escala da Geada',
      'Escala do Ferro',
      'Escala do Resplendor',
      'Escala da Sombra',
      'Escala da Pedra',
      'Escala do Trovão',
      'Escala do Vento',
    ]);
  });

  it('seeds the 7 Tons, in the book order', () => {
    expect(tones.map((e) => e.name)).toEqual(
      [
        'Agitado',
        'Ameaçador',
        'Animado',
        'Calmo',
        'Mórbido',
        'Solene',
        'Vibrante',
      ].map((name) => `Tom ${name}`),
    );
  });

  it('belong to the Virtuoso: Escalas on page 150, Tons on page 151', () => {
    for (const entry of [...keys, ...tones]) {
      expect(entry.source).toBe('high-fantasy');
      expect(entry.details).toMatchObject({ classSlug: 'virtuoso' });
    }
    expect(keys.map((e) => e.page)).toEqual(Array<number>(8).fill(150));
    expect(tones.map((e) => e.page)).toEqual(Array<number>(7).fill(151));
  });

  it('keep plain-text summaries', () => {
    for (const entry of [...keys, ...tones])
      expect(entry.summary).not.toMatch(/\*\*|\[\[|\|/);
  });

  it('give each Escala its four columns of the book', () => {
    const row = (slug: string) => bySlug(slug)?.summary;
    expect(row('escala-da-chama')).toBe(
      'Dano de fogo, condição abalado, Vigor, recupera PV.',
    );
    expect(row('escala-do-trovao')).toBe(
      'Dano de raio, condição abalado, Destreza, recupera PV.',
    );
    expect(row('escala-do-vento')).toBe(
      'Dano de ar, condição lento, Astúcia, recupera PM.',
    );
  });

  it('keep the level bonuses of the Agitado and the Calmo', () => {
    for (const slug of ['tom-agitado', 'tom-calmo']) {
      const body = bySlug(slug)?.body;
      expect(body).toContain('**+10** a partir do 20º nível');
      expect(body).toContain('**+20** a partir do 40º');
    }
  });

  it('are linked once each by the generated tables of the Class', () => {
    const body = bySlug('virtuoso')?.body ?? '';
    expect(body).toContain(
      '| Escala | Tipo | Condição | Atributo | Recuperação |',
    );
    expect(body).toContain('| Tom | Efeito |');
    for (const entry of [...keys, ...tones]) {
      const slug = resolveSlug(entry);
      expect(body.split(`[[${slug}]]`)).toHaveLength(2);
    }
    for (const tone of tones) expect(body).toContain(tone.summary);
    expect(body).toContain('| fogo | abalado | Vigor | PV |');
    expect(body).toContain('### Volumes');
  });

  it('have unique slugs', () => {
    const slugs = [...keys, ...tones].map(resolveSlug);
    expect(new Set(slugs).size).toBe(15);
    for (const slug of slugs)
      expect(seedEntries.filter((e) => resolveSlug(e) === slug)).toHaveLength(
        1,
      );
  });

  it('are granted by the Poder Magicanto: NP + 1, an Escala and a Tom at least', () => {
    expect(bySlug('magicanto')?.details).toMatchObject({
      grants: {
        features: [
          {
            kinds: ['key', 'tone'],
            perLevel: 1,
            base: 1,
            atLeastOne: ['key', 'tone'],
          },
        ],
      },
    });
  });

  it('validate with the rest of the seed', () => {
    expect(validateSeed(seedEntries)).toEqual([]);
  });
});

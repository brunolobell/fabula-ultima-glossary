import { resolveSlug, validateSeed } from '../../seed-validation';
import { seedEntries } from '..';

const ofKind = (kind: string) =>
  seedEntries.filter((e) => e.type === 'feature' && e.details.kind === kind);
const bySlug = (slug: string) =>
  seedEntries.find((e) => resolveSlug(e) === slug);

const alchemy = ofKind('alchemy');
const infusions = ofKind('infusion');
const magitech = ofKind('magitech');
const all = [...alchemy, ...infusions, ...magitech];

describe('the engenhocas of the Inventor (Livro Básico p. 208-211)', () => {
  it('seeds 9 tiered Entries, three per kind, with the printed names', () => {
    expect(alchemy.map((e) => e.name)).toEqual([
      'Alquimia básica',
      'Alquimia avançada',
      'Alquimia superior',
    ]);
    expect(infusions.map((e) => e.name)).toEqual([
      'Infusões básicas',
      'Infusões avançadas',
      'Infusões superiores',
    ]);
    expect(magitech.map((e) => e.name)).toEqual([
      'Sobreposição Tecnomágica',
      'Magicanhão',
      'Magisferas',
    ]);
    expect(all).toHaveLength(9);
  });

  it('belong to the Inventor in the Livro Básico, tier 1 to 3 in order', () => {
    for (const group of [alchemy, infusions, magitech]) {
      expect(group.map((e) => e.details)).toMatchObject(
        [1, 2, 3].map((tier) => ({ classSlug: 'inventor', tier })),
      );
    }
    for (const entry of all)
      expect(entry.source ?? 'livro-basico').toBe('livro-basico');
  });

  it('keep the printed pages (208, 210, 211)', () => {
    expect(alchemy.map((e) => e.page)).toEqual([208, 208, 208]);
    expect(infusions.map((e) => e.page)).toEqual([210, 210, 210]);
    expect(magitech.map((e) => e.page)).toEqual([211, 211, 211]);
  });

  it('give the cost and dice of each mixture', () => {
    const [basic, advanced, superior] = alchemy;
    expect(basic.body).toContain('**Custo:** 3 PI');
    expect(basic.body).toContain('2d20');
    expect(advanced.body).toContain('**Custo:** 4 PI');
    expect(advanced.body).toContain('3d20');
    expect(superior.body).toContain('**Custo:** 5 PI');
    expect(superior.body).toContain('4d20');
  });

  it('list the infusions of each tier, 3 + 4 + 2', () => {
    const names = [
      ['Crio', 'Piro', 'Volt'],
      ['Ciclone', 'Exorcismo', 'Sísmico', 'Sombra'],
      ['Vampiro', 'Peçonha'],
    ];
    infusions.forEach((entry, i) => {
      for (const name of names[i]) expect(entry.body).toContain(`**${name}:**`);
      expect(entry.body).toContain('**Custo:** 2 PI');
    });
  });

  it('keep plain summaries, because the Class table shows them', () => {
    for (const entry of all) {
      expect(entry.summary).not.toMatch(/\*\*|\[\[|\|/);
      expect(entry.summary.length).toBeGreaterThan(0);
    }
  });

  it('are linked once each by the generated tables of the Class', () => {
    const body = bySlug('inventor')?.body ?? '';
    expect(body).toContain('| Mistura | Custo de PI | Dados |');
    expect(body).toContain('| Tecnomagia | Nível | Efeito |');
    for (const entry of all) {
      const slug = resolveSlug(entry);
      expect(body.split(`[[${slug}]]`)).toHaveLength(2);
    }
  });

  it('keep the infusions of the book in the Class table', () => {
    const body = bySlug('inventor')?.body ?? '';
    for (const name of [
      'Crio',
      'Piro',
      'Volt',
      'Ciclone',
      'Exorcismo',
      'Sísmico',
      'Sombra',
      'Vampiro',
      'Peçonha',
    ])
      expect(body).toContain(`| ${name} |`);
  });

  it('are granted one tier step per level by Engenhocas, each needing the one below', () => {
    expect(bySlug('engenhocas')?.details).toMatchObject({
      grants: {
        features: [
          {
            kinds: ['alchemy', 'infusion', 'magitech'],
            perLevel: 1,
            tiered: true,
          },
        ],
      },
    });
  });

  it('give the Magisferas three Spells, and one more at level 20 and at 40', () => {
    const magisferas = bySlug('magisferas');
    expect(magisferas?.details).toEqual({
      kind: 'magitech',
      classSlug: 'inventor',
      tier: 3,
      grants: {
        spells: {
          lists: ['elementalista', 'entropista', 'espiritualista'],
          perLevel: 0,
          base: 3,
          atLevels: [20, 40],
          known: false,
        },
      },
    });
  });

  it('give no other Entry a Spell grant', () => {
    expect(
      all
        .filter((e) => e.type === 'feature' && e.details.grants)
        .map(resolveSlug),
    ).toEqual(['magisferas']);
  });

  it('validate with the rest of the seed', () => {
    expect(validateSeed(seedEntries)).toEqual([]);
  });
});

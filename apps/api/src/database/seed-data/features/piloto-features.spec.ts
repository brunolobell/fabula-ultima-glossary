import { resolveSlug, validateSeed } from '../../seed-validation';
import { seedEntries } from '..';
import { slugify } from '../../../entries/slug';

const ofKind = (kind: string) =>
  seedEntries.filter((e) => e.type === 'feature' && e.details.kind === kind);
const bySlug = (slug: string) =>
  seedEntries.find((e) => resolveSlug(e) === slug);

const vehicles = ofKind('vehicle');
const armor = ofKind('armor-module');
const weapons = ofKind('weapon-module');
const support = ofKind('support-module');
const all = [...vehicles, ...armor, ...weapons, ...support];

describe('the Estruturas and modules of the Piloto (Atlas Techno Fantasy)', () => {
  it('seeds 3, 4, 17 and 14, in the book order, with the printed names', () => {
    expect(vehicles.map((e) => e.name)).toEqual([
      'Exoesqueleto',
      'Mecha',
      'Montaria',
    ]);
    expect(armor.map((e) => e.name)).toEqual([
      'Cobertura Flexível',
      'Cobertura Pesada',
      'Cobertura Rúnica',
      'Cobertura Padrão',
    ]);
    expect(weapons.map((e) => e.name)).toEqual([
      'Arcano',
      'Machado',
      'Lâmina',
      'Arco',
      'Canhão',
      'Garra',
      'Claymore',
      'Esotérico',
      'Malho',
      'Lança-chamas',
      'Metralhadora',
      'Rifle',
      'Foice',
      'Escudo',
      'Lança',
      'Espada',
      'Tridente',
    ]);
    expect(support.map((e) => e.name)).toEqual([
      'Aéreo',
      'Antielemento',
      'Assento',
      'Cobertura Expandida',
      'Contragolpe',
      'Escavação',
      'Interface Rápida',
      'Magistático',
      'Mira Avançada',
      'Navegante',
      'Ofensiva Secundária',
      'Poder',
      'Sensor',
      'Turbo',
    ]);
    expect(all).toHaveLength(38);
  });

  it('belong to the Piloto, in the Atlas Techno Fantasy', () => {
    for (const entry of all) {
      expect(entry.source).toBe('techno-fantasy');
      expect(entry.details).toMatchObject({ classSlug: 'piloto' });
      expect(entry.details).not.toHaveProperty('tier');
      expect(Object.keys(entry.details).sort()).toEqual(['classSlug', 'kind']);
    }
  });

  it('keep the printed pages (165; 166 and 167; 168 and 169)', () => {
    expect(vehicles.map((e) => e.page)).toEqual([165, 165, 165]);
    expect(armor.map((e) => e.page)).toEqual([165, 165, 165, 165]);
    expect(weapons.map((e) => e.page)).toEqual([
      ...Array<number>(10).fill(166),
      ...Array<number>(7).fill(167),
    ]);
    expect(support.map((e) => e.page)).toEqual([
      ...Array<number>(6).fill(168),
      ...Array<number>(8).fill(169),
    ]);
  });

  it('have explicit slugs, modulo-<name> for the modules and estrutura-<name> for the Estruturas', () => {
    for (const entry of [...armor, ...weapons, ...support]) {
      expect(entry.slug).toBe(`modulo-${slugify(entry.name)}`);
    }
    for (const entry of vehicles) {
      expect(entry.slug).toBe(`estrutura-${slugify(entry.name)}`);
    }
    expect(bySlug('modulo-escudo')?.details).toMatchObject({
      kind: 'weapon-module',
    });
    expect(bySlug('modulo-poder')?.details).toMatchObject({
      kind: 'support-module',
    });
  });

  it('have unique slugs that no other Entry uses, and plain-text summaries', () => {
    const slugs = all.map(resolveSlug);
    expect(new Set(slugs).size).toBe(38);
    for (const slug of slugs) {
      expect(seedEntries.filter((e) => resolveSlug(e) === slug)).toHaveLength(
        1,
      );
    }
    for (const entry of all) {
      expect(entry.summary).not.toMatch(/\*\*|\[\[|\|/);
      expect(entry.summary.length).toBeGreaterThan(0);
      expect(entry.body?.length).toBeGreaterThan(0);
    }
  });

  it('keep the numbers of the book', () => {
    expect(bySlug('estrutura-montaria')?.body).toContain('Até um');
    expect(bySlug('estrutura-mecha')?.body).toContain('× 2');
    expect(bySlug('modulo-cobertura-pesada')?.body).toContain('12');
    expect(bySlug('modulo-cobertura-runica')?.body).toContain('11');
    expect(bySlug('modulo-foice')?.body).toContain('(RA + 16) físico');
    expect(bySlug('modulo-lamina')?.body).toContain('(DES + AST) + 1');
    expect(bySlug('modulo-escudo')?.body).toContain('+2');
    expect(bySlug('modulo-contragolpe')?.body).toContain('10 de dano');
    expect(bySlug('modulo-magistatico')?.body).toContain('30 PM');
    expect(bySlug('modulo-aereo')?.body).toContain('× 3');
  });

  it('generate the four tables of the Class, linking each Entry once', () => {
    const body = bySlug('piloto')?.body ?? '';
    expect(body).toContain('| Estrutura | Passageiros |');
    expect(body).toContain('| Módulo | Defesa | Def.M | Marcial |');
    expect(body).toContain(
      '| Módulo | Precisão | Dano | Categoria | Alcance | Observação |',
    );
    expect(body).toContain('| Módulo | Efeito |');
    for (const entry of all) {
      expect(body.split(`[[${resolveSlug(entry)}]]`)).toHaveLength(2);
    }
    expect(body).toContain('| [[modulo-cobertura-pesada]] | 12 | 8 | sim |');
    expect(body).toContain('## Exemplos de veículos pessoais');
  });

  it('are granted by Veículo Pessoal: one Estrutura and 2 × NP + 1 modules', () => {
    expect(bySlug('veiculo-pessoal')?.details).toMatchObject({
      grants: {
        features: [
          { kinds: ['vehicle'], perLevel: 0, base: 1 },
          {
            kinds: ['armor-module', 'weapon-module', 'support-module'],
            perLevel: 2,
            base: 1,
            repeatable: ['weapon-module'],
          },
        ],
      },
    });
  });

  it('leave the rare modules (equipment tagged módulo) alone', () => {
    const rare = seedEntries.filter(
      (e) => e.type === 'equipment' && e.tags?.includes('módulo'),
    );
    expect(rare.length).toBeGreaterThan(0);
    for (const entry of rare) {
      expect(entry.source).toBe('techno-fantasy');
      expect(all.map(resolveSlug)).not.toContain(resolveSlug(entry));
    }
  });

  it('validate with the rest of the seed', () => {
    expect(validateSeed(seedEntries)).toEqual([]);
  });
});

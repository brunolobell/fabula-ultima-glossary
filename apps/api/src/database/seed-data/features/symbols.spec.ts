import { resolveSlug, validateSeed } from '../../seed-validation';
import { seedEntries } from '..';

const symbols = seedEntries.filter(
  (e) => e.type === 'feature' && e.details.kind === 'symbol',
);
const bySlug = (slug: string) =>
  seedEntries.find((e) => resolveSlug(e) === slug);

describe('the Símbolos of the Atlas High Fantasy', () => {
  it('seeds the 19, in the book order, with the printed names', () => {
    expect(symbols.map((e) => e.name)).toEqual([
      'Símbolo das Amarras',
      'Símbolo do Crescimento',
      'Símbolo da Criação',
      'Símbolo do Desespero',
      'Símbolo do Destino',
      'Símbolo dos Elementos',
      'Símbolo da Feitiçaria',
      'Símbolo do Fluxo',
      'Símbolo da Fraqueza',
      'Símbolo da Inimizade',
      'Símbolo da Metamorfose',
      'Símbolo da Proibição',
      'Símbolo da Prosperidade',
      'Símbolo da Proteção',
      'Símbolo da Rebelião',
      'Símbolo do Renascimento',
      'Símbolo do Sacrifício',
      'Símbolo da Verdade',
      'Símbolo da Vingança',
    ]);
  });

  it('belong to the Simbolista, on pages 145 to 147 of the Atlas (7, 6, 6)', () => {
    for (const symbol of symbols) {
      expect(symbol.source).toBe('high-fantasy');
      expect(symbol.details).toEqual({
        kind: 'symbol',
        classSlug: 'simbolista',
      });
    }
    expect(symbols.map((e) => e.page)).toEqual([
      ...Array<number>(7).fill(145),
      ...Array<number>(6).fill(146),
      ...Array<number>(6).fill(147),
    ]);
  });

  it('have no duplicate slugs and keep plain-text summaries', () => {
    const slugs = symbols.map(resolveSlug);
    expect(new Set(slugs).size).toBe(19);
    for (const symbol of symbols) {
      expect(symbol.summary).not.toMatch(/\*\*|\[\[|\|/);
      expect(symbol.body?.length).toBeGreaterThan(0);
    }
  });

  it('ask for the choice at creation in the six symbols that have one', () => {
    const choosing = symbols.filter((e) => e.body?.includes('**Ao criar:**'));
    expect(choosing.map(resolveSlug)).toEqual([
      'simbolo-dos-elementos',
      'simbolo-do-fluxo',
      'simbolo-da-fraqueza',
      'simbolo-da-metamorfose',
      'simbolo-da-proibicao',
      'simbolo-da-protecao',
    ]);
  });

  it('keep the numbers of the book', () => {
    expect(bySlug('simbolo-da-proibicao')?.body).toContain(
      '**+10** a partir do 20º nível',
    );
    expect(bySlug('simbolo-da-proibicao')?.body).toContain(
      '**+20** a partir do 40º',
    );
    expect(bySlug('simbolo-da-fraqueza')?.body).toContain('5 pontos');
    expect(bySlug('simbolo-da-feiticaria')?.body).toContain('mínimo de 5 PM');
    expect(bySlug('simbolo-da-prosperidade')?.body).toContain('100 zênites');
    expect(bySlug('simbolo-da-verdade')?.body).toContain('+2');
  });

  it('are linked once each by the generated table of the Class', () => {
    const body = bySlug('simbolista')?.body ?? '';
    expect(body).toContain('| Símbolo | Efeito |');
    expect(body).toContain('## Regras dos símbolos');
    for (const symbol of symbols) {
      const slug = resolveSlug(symbol);
      expect(body.split(`[[${slug}]]`)).toHaveLength(2);
      expect(body).toContain(symbol.summary);
    }
  });

  it('are granted two per level by the Poder Simbolismo', () => {
    expect(bySlug('simbolismo')?.details).toMatchObject({
      grants: { features: [{ kinds: ['symbol'], perLevel: 2 }] },
    });
  });

  it('validate with the rest of the seed', () => {
    expect(validateSeed(seedEntries)).toEqual([]);
  });
});

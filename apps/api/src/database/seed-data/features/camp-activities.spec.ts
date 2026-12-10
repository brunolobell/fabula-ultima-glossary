import { resolveSlug, validateSeed } from '../../seed-validation';
import { seedEntries } from '..';

const activities = seedEntries.filter(
  (e) => e.type === 'feature' && e.details.kind === 'camp-activity',
);
const rule = seedEntries.find(
  (e) => resolveSlug(e) === 'atividades-de-acampamento',
);

describe('the Atividades de acampamento of the Atlas Natural Fantasy', () => {
  it('seeds the 15, in the book order, with the printed names', () => {
    expect(activities.map((e) => e.name)).toEqual([
      'Aulas de Combate',
      'Aulas de Magia',
      'Cartografia',
      'Colheita',
      'Corujão',
      'Devaneio',
      'Exercícios',
      'Exploração',
      'Forja de Acampamento',
      'Massagem',
      'Mensagem Motivacional',
      'Planejamento',
      'Porção Dupla',
      'Sono Profundo',
      'Treinamento Marcial',
    ]);
  });

  it('belong to no Class and sit on pages 131 to 133 of the Atlas', () => {
    for (const activity of activities) {
      expect(activity.source).toBe('natural-fantasy');
      expect(activity.details).toEqual({
        kind: 'camp-activity',
        classSlug: null,
      });
    }
    expect(activities.map((e) => e.page)).toEqual([
      ...Array<number>(3).fill(131),
      ...Array<number>(6).fill(132),
      ...Array<number>(6).fill(133),
    ]);
  });

  it('have unique slugs, a Target line and plain-text summaries', () => {
    const slugs = activities.map(resolveSlug);
    expect(new Set(slugs).size).toBe(15);
    for (const activity of activities) {
      expect(activity.body).toMatch(/^\*\*Alvo:\*\* [^\n]+\n\n/);
      expect(activity.summary).not.toMatch(/\*\*|\[\[|\|/);
      expect(activity.summary.length).toBeGreaterThan(20);
    }
  });

  it('keep the numbers of the book', () => {
    const body = (name: string) =>
      activities.find((e) => e.name === name)?.body ?? '';
    expect(body('Aulas de Combate')).toContain('**+4**');
    expect(body('Planejamento')).toContain('**+4**');
    expect(body('Corujão')).toContain('**3 pontos de progresso**');
    expect(body('Exploração')).toContain('**50 × seu nível**');
    expect(body('Colheita')).toContain('3 a 5.');
    expect(body('Treinamento Marcial')).toContain('próximo descanso *longo*');
  });

  it('are linked once each by the generated table of the Rule', () => {
    const body = rule?.body ?? '';
    expect(body).toContain('| Atividade | Alvo | Efeito |');
    for (const activity of activities) {
      const slug = resolveSlug(activity);
      expect(body.split(`[[${slug}]]`)).toHaveLength(2);
      expect(body).toContain(activity.summary);
    }
    expect(body).not.toMatch(/^## (Aulas|Colheita|Massagem)/m);
  });

  it('have no grant: the limit of two (three with Irmãozão) is code', () => {
    expect(rule?.details).not.toHaveProperty('grants');
  });

  it('validate with the rest of the seed', () => {
    expect(validateSeed(seedEntries)).toEqual([]);
  });
});

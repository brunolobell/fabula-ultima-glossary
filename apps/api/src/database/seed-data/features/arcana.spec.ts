import { resolveSlug, validateSeed } from '../../seed-validation';
import { seedEntries } from '..';

const arcana = seedEntries.filter(
  (e) => e.type === 'feature' && e.details.kind === 'arcanum',
);
const bySlug = (slug: string) =>
  seedEntries.find((e) => resolveSlug(e) === slug);
const bodyOf = (slug: string) => bySlug(slug)?.body ?? '';

const BASE = [
  'Arcano da Espada',
  'Arcano da Forja',
  'Arcano da Geada',
  'Arcano da Roda',
  'Arcano da Torre',
  'Arcano do Carvalho',
  'Arcano do Céu',
  'Arcano do Grimório',
  'Arcano do Portão',
];
const VOL_1 = [
  'Arcano da Górgona',
  'Arcano da Harpia',
  'Arcano da Fênix',
  'Arcano da Ondina',
  'Arcano do Unicórnio',
  'Arcano de Zirnitra',
];
const EXAMPLES = ['Arcano do Touro', 'Boudicca, a Lança Rebelde'];

describe('the Arcanos', () => {
  it('seeds the 17: 9 of the Livro Básico, 6 of the Bestiary Vol. I and 2 examples of the Atlas', () => {
    expect(arcana.map((e) => e.name)).toEqual([...BASE, ...VOL_1, ...EXAMPLES]);
  });

  it('belong to the Arcanista and carry the source of their own book', () => {
    for (const arcanum of arcana) {
      expect(arcanum.details).toEqual({
        kind: 'arcanum',
        classSlug: 'arcanista',
      });
    }
    expect(arcana.map((e) => e.source)).toEqual([
      ...BASE.map(() => 'livro-basico'),
      ...VOL_1.map(() => 'bestiary-vol-1'),
      ...EXAMPLES.map(() => 'high-fantasy'),
    ]);
  });

  it('cite the printed page of their book: LB 181-183, Vol. I 338-343, Atlas 69 and 70', () => {
    expect(arcana.map((e) => e.page)).toEqual([
      181, 181, 181, 182, 182, 182, 183, 183, 183, 338, 339, 340, 341, 342, 343,
      69, 70,
    ]);
  });

  it('have no duplicate slugs and keep plain-text summaries', () => {
    expect(new Set(arcana.map(resolveSlug)).size).toBe(17);
    expect(resolveSlug(arcana[16])).toBe('boudicca-a-lanca-rebelde');
    for (const arcanum of arcana) {
      expect(arcanum.summary).not.toMatch(/\*\*|\[\[|\|/);
      expect(arcanum.summary.length).toBeGreaterThan(20);
    }
  });

  it('give Domínios and Fundir to every Arcanum, and Dispensar to all but the Espada', () => {
    for (const arcanum of arcana) {
      expect(arcanum.body).toMatch(/\*\*Domínios:\*\* [^\n]+/);
      expect(arcanum.body).toContain('**Fundir');
      if (arcanum.name === 'Arcano da Espada') {
        expect(arcanum.body).toContain('não tem efeito de dispensar');
      } else {
        expect(arcanum.body).toContain('**Dispensar');
      }
    }
  });

  it('keep the Domínios of the books', () => {
    const domains = (slug: string) =>
      /\*\*Domínios:\*\* ([^\n]+)/.exec(bodyOf(slug))?.[1];
    expect(domains('arcano-da-espada')).toBe('conquista, heroísmo, liderança.');
    expect(domains('arcano-da-forja')).toBe('calor, fogo, metal.');
    expect(domains('arcano-da-geada')).toBe('frio, gelo, silêncio.');
    expect(domains('arcano-da-roda')).toBe('destino, tempo, velocidade.');
    expect(domains('arcano-da-torre')).toBe(
      'julgamento, proteção, sacrifício.',
    );
    expect(domains('arcano-do-carvalho')).toBe('plantas, terra, veneno.');
    expect(domains('arcano-do-ceu')).toBe('chuva, névoa, tempestades.');
    expect(domains('arcano-do-grimorio')).toBe(
      'compreensão, conhecimento, revelações.',
    );
    expect(domains('arcano-do-portao')).toBe('espaço, vazio, viagens.');
    expect(domains('arcano-da-gorgona')).toBe('terra, meditação, compreensão.');
    expect(domains('arcano-da-harpia')).toBe(
      'determinação, velocidade, vento.',
    );
    expect(domains('arcano-da-fenix')).toBe('purificação, fogo, renascimento.');
    expect(domains('arcano-da-ondina')).toBe('gelo, percepção, proteção.');
    expect(domains('arcano-do-unicornio')).toBe('adivinhação, raios, punição.');
    expect(domains('arcano-de-zirnitra')).toBe('energia, magia, renovação.');
    expect(domains('arcano-do-touro')).toBe('paciência, tenacidade, terra.');
    expect(domains('boudicca-a-lanca-rebelde')).toBe(
      'batalha, independência, rebelião.',
    );
  });

  it('keep the numbers of the Livro Básico', () => {
    expect(bodyOf('arcano-da-espada')).toContain('5 pontos de dano adicionais');
    expect(bodyOf('arcano-da-forja')).toContain('30 pontos de dano de fogo');
    expect(bodyOf('arcano-da-forja')).toContain('páginas 130 a 133');
    expect(bodyOf('arcano-da-geada')).toContain('30 pontos de dano de gelo');
    expect(bodyOf('arcano-da-roda')).toContain('+1');
    expect(bodyOf('arcano-da-torre')).toContain('30 pontos de dano de luz');
    const oak = bodyOf('arcano-do-carvalho');
    expect(oak).toContain('5 PV adicionais');
    expect(oak).toContain('40 PV');
    expect(oak).toContain('50 PV');
    expect(oak).toContain('60 PV');
    expect(bodyOf('arcano-do-ceu')).toContain('30 pontos de dano de raio');
    expect(bodyOf('arcano-do-ceu')).toContain('dois dias de Viagem');
    expect(bodyOf('arcano-do-grimorio')).toContain('máximo d12');
    const gate = bodyOf('arcano-do-portao');
    expect(gate).toContain('30 pontos de dano de trevas');
    expect(gate).toContain('até cinco outras criaturas');
    expect(gate).toContain('1 dia de Viagem');
  });

  it('say that a damaging dismiss grows by +10 at level 20 and +20 at level 40', () => {
    for (const slug of [
      'arcano-da-forja',
      'arcano-da-geada',
      'arcano-da-torre',
      'arcano-do-ceu',
      'arcano-do-portao',
    ]) {
      expect(bodyOf(slug)).toContain('+10 a partir do 20º nível');
      expect(bodyOf(slug)).toContain('+20 a partir do 40º');
    }
  });

  it('keep the English name of the Vol. I Arcana in the body, marked as unofficial', () => {
    const originals = [
      'Gorgon',
      'Harpy',
      'Phoenix',
      'Undine',
      'Unicorn',
      'Zirnitra',
    ];
    VOL_1.forEach((name, i) => {
      const body = bySlug(
        resolveSlug(arcana.find((e) => e.name === name) ?? arcana[0]),
      )?.body;
      expect(body).toContain(`Nome original: ${originals[i]}`);
      expect(body).toContain('não oficial');
    });
  });

  it('keep the numbers of the Bestiary Vol. I', () => {
    expect(bodyOf('arcano-da-harpia')).toContain('10 + o número de faces');
    expect(bodyOf('arcano-da-fenix')).toContain('20 PV');
    expect(bodyOf('arcano-da-fenix')).toContain('40 PV');
    expect(bodyOf('arcano-da-ondina')).toContain(
      'ganha 5 **Pontos de Permafrost**',
    );
    expect(bodyOf('arcano-da-ondina')).toContain('20 + seus Pontos');
    expect(bodyOf('arcano-do-unicornio')).toContain(
      '40 pontos de dano de raio',
    );
    expect(bodyOf('arcano-de-zirnitra')).toContain('999 PV');
    expect(bodyOf('arcano-da-gorgona')).toContain('30 pontos de dano de terra');
  });

  it('keep the Atlas examples as they are printed', () => {
    const bull = bodyOf('arcano-do-touro');
    expect(bull).toContain('fraco e enfurecido');
    expect(bull).toContain('5 PM adicionais');
    expect(bull).toContain('30 pontos de dano de terra');
    const boudicca = bodyOf('boudicca-a-lanca-rebelde');
    expect(boudicca).toContain('5 pontos de dano adicionais');
    expect(boudicca).toContain('luz');
    expect(boudicca).toContain('30 PV');
    expect(boudicca).toContain('40 PV');
    expect(boudicca).toContain('50 PV');
    expect(boudicca).toContain('em crise');
  });

  it('are listed by generated tables in the Class, each linked once', () => {
    const body = bySlug('arcanista')?.body ?? '';
    expect(body).toContain('| Arcano | Domínios | Efeitos |');
    for (const arcanum of arcana) {
      const slug = resolveSlug(arcanum);
      expect(body.split(`[[${slug}]]`)).toHaveLength(2);
    }
    for (const arcanum of arcana.slice(0, 15)) {
      expect(body).toContain(arcanum.summary);
    }
    expect(body).toContain('## Fundir-se a um Arcano');
    expect(body).toContain('## Dispensar um Arcano');
    expect(body).toContain('## Arcanos do Bestiary Vol. I');
  });

  it('are linked, not repeated, by the Atlas rule', () => {
    const body = bodyOf('magia-e-rituais-atlas');
    expect(body).toContain('[[arcano-do-touro]]');
    expect(body).toContain('[[boudicca-a-lanca-rebelde]]');
    expect(body).not.toContain('Terremoto');
    expect(body).not.toContain('Segunda Chance');
  });

  it('are not limited by any Skill (decided: no limit)', () => {
    const grants = seedEntries.flatMap((e) =>
      (e.type === 'skill' || e.type === 'heroic-skill') &&
      e.details.grants?.features
        ? e.details.grants.features.flatMap((f) => f.kinds)
        : [],
    );
    expect(grants).not.toContain('arcanum');
  });

  it('validate with the rest of the seed', () => {
    expect(validateSeed(seedEntries)).toEqual([]);
  });
});

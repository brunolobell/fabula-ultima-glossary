import { resolveSlug } from '../../seed-validation';
import { peculiarities, peculiaritiesRule } from './index';

const body = peculiaritiesRule.body ?? '';

const linksIn = (text: string) =>
  [...text.matchAll(/\[\[([^\]]+)\]\]/g)].map((match) => match[1]);

const lineStartingWith = (start: string) =>
  body.split('\n').find((line) => line.startsWith(start)) ?? '';

describe('the Rule "Peculiaridades"', () => {
  it.each([
    ['Atlas High Fantasy', 'high-fantasy', 15],
    ['Atlas Natural Fantasy', 'natural-fantasy', 10],
    ['Atlas Techno Fantasy', 'techno-fantasy', 12],
  ])('links every Peculiarity of the %s', (label, source, count) => {
    const links = linksIn(lineStartingWith(`- **${label}**`));

    expect(links).toHaveLength(count);
    expect(links).toEqual(
      peculiarities.filter((p) => p.source === source).map(resolveSlug),
    );
  });

  it('links the list page beside the Peculiarities by book', () => {
    const section = body.slice(body.indexOf('## Onde estão'));

    expect(section).toContain('](/peculiaridades)');
  });

  it('links the Peculiarities named in the example', () => {
    expect(linksIn(lineStartingWith('> **Exemplo:**'))).toEqual([
      'grilhoes-do-coracao',
      'de-um-mundo-distante',
      'glorioso-destino',
      'amaldicoado',
      'portador-da-ruina',
      'cerne-elemental',
      'voo',
    ]);
  });
});

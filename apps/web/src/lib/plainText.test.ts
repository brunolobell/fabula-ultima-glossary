import { describe, expect, it } from 'vitest';
import { plainText } from './plainText';

const name = (slug: string) => (slug === 'guarda-acao' ? 'Guarda' : undefined);

describe('plainText', () => {
  it('turns links, headings and quotes into text', () => {
    expect(
      plainText('## A\n> Veja [[guarda-acao]] e [x](/y)', () => 'Guarda'),
    ).toBe('**A**\nVeja Guarda e x');
  });

  it('names a slug the index lacks from the slug itself', () => {
    expect(plainText('Veja [[ataque-livre]].', name)).toBe(
      'Veja ataque livre.',
    );
  });

  it('keeps bold, italic, line breaks and lists', () => {
    const md = '**Efeito.** Um *grande* golpe.\n\n- um\n- dois\n\nFim.';
    expect(plainText(md, name)).toBe(md);
  });

  it('turns a table row into its cells and drops the separator', () => {
    const md = '| Nome | Custo |\n| --- | ---: |\n| [[guarda-acao]] | 10 PM |';
    expect(plainText(md, name)).toBe('Nome | Custo\nGuarda | 10 PM');
  });

  it('keeps the bold label of an example', () => {
    expect(plainText('> **Exemplo:** o Raio.', name)).toBe(
      '**Exemplo:** o Raio.',
    );
  });

  it('turns a deeper heading into bold and squeezes blank lines', () => {
    expect(plainText('### Passo\n\n\n\nTexto', name)).toBe(
      '**Passo**\n\nTexto',
    );
  });

  it('is empty for an empty body', () => {
    expect(plainText('  \n', name)).toBe('');
  });
});

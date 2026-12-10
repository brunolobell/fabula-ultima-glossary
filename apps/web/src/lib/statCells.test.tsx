import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import type { Entry, EntrySummary } from '../api/types';
import { statCells } from './statCells';

const peculiarity = (requirement: string | null): Entry => ({
  id: '1',
  slug: 'grilhoes-do-coracao',
  name: 'Grilhões do Coração',
  type: 'peculiarity',
  summary: '',
  body: '',
  source: 'high-fantasy',
  page: 118,
  tags: [],
  createdAt: '',
  updatedAt: '',
  details: { requirement },
});

describe('statCells for a Peculiarity', () => {
  it('shows the requirement when the Peculiarity has one', () => {
    expect(statCells(peculiarity('Só com o Tema Dúvida.'), new Map())).toEqual([
      { label: 'Requisito', value: 'Só com o Tema Dúvida.' },
    ]);
  });

  it('shows nothing when it is open to everyone', () => {
    expect(statCells(peculiarity(null), new Map())).toEqual([]);
  });
});

describe('statCells for a Character Feature', () => {
  const dancer: EntrySummary = {
    id: 'c',
    slug: 'dancarino',
    name: 'Dançarino',
    type: 'class',
    summary: '',
    source: 'high-fantasy',
    page: 138,
    tags: [],
    details: {} as EntrySummary['details'],
  };
  const index = new Map([[dancer.slug, dancer]]);
  const featureEntry = (details: Entry['details']): Entry => ({
    ...peculiarity(null),
    type: 'feature',
    details,
  });
  const labels = (details: Entry['details']) =>
    statCells(featureEntry(details), index).map((c) => c.label);

  it('shows the kind and links the Class', () => {
    const cells = statCells(
      featureEntry({ kind: 'dance', classSlug: 'dancarino' }),
      index,
    );
    expect(cells.map((c) => c.label)).toEqual(['Tipo', 'Classe']);
    expect(cells[0].value).toBe('Dança');
    render(<MemoryRouter>{cells[1].value}</MemoryRouter>);
    expect(screen.getByRole('link', { name: 'Dançarino' })).toHaveAttribute(
      'href',
      '/classes/dancarino',
    );
  });

  it('leaves the Class out for an option of everyone', () => {
    expect(labels({ kind: 'camp-activity', classSlug: null })).toEqual([
      'Tipo',
    ]);
  });

  it('names the tier of a tiered option', () => {
    const tier = (n: 1 | 2 | 3) =>
      statCells(
        featureEntry({ kind: 'alchemy', classSlug: 'inventor', tier: n }),
        index,
      ).find((c) => c.label === 'Nível')?.value;
    expect([tier(1), tier(2), tier(3)]).toEqual([
      'básica',
      'avançada',
      'superior',
    ]);
  });
});

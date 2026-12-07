import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it } from 'vitest';
import { seedEntries } from '../../../api/src/database/seed-data';
import { resolveSlug } from '../../../api/src/database/seed-validation';
import type { EntrySummary } from '../api/types';
import { RulesOverview } from './RulesOverview';

describe('RulesOverview', () => {
  it('links every seeded Rule', () => {
    const rules = seedEntries
      .filter((e) => e.type === 'rule')
      .map((e) => ({ id: resolveSlug(e), slug: resolveSlug(e), name: e.name, type: e.type }));
    const bySlug = new Map(rules.map((r) => [r.slug, r as unknown as EntrySummary]));

    render(
      <MemoryRouter>
        <RulesOverview bySlug={bySlug} />
      </MemoryRouter>,
    );

    const linked = screen.getAllByRole('link').map((a) => a.getAttribute('href'));
    const missing = rules.map((r) => r.slug).filter((slug) => !linked.includes(`/regras/${slug}`));
    expect(missing).toEqual([]);
  });
});

import { useMemo } from 'react';
import type { EntrySummary, EntrySource } from '../../api/types';
import { SOURCE_LABEL } from '../../lib/sources';
import { SearchPicker } from './SearchPicker';

export interface ClassGroup {
  source: EntrySource;
  classes: EntrySummary[];
}

/**
 * The Class field of the add form: a text box that filters the Classes by name
 * as you type, grouped by book. A Class the character already has is listed
 * but cannot be picked.
 */
export function ClassPicker({
  groups,
  taken,
  value,
  onChange,
}: {
  groups: ClassGroup[];
  taken: ReadonlySet<string>;
  /** The slug picked, '' for none. */
  value: string;
  onChange: (slug: string) => void;
}) {
  const pickerGroups = useMemo(
    () =>
      groups.map((g) => ({
        key: g.source,
        label: SOURCE_LABEL[g.source],
        items: g.classes.map((c) => ({
          slug: c.slug,
          name: c.name,
          blocked: taken.has(c.slug) ? 'já escolhida' : undefined,
        })),
      })),
    [groups, taken],
  );
  return (
    <SearchPicker
      label="Classe"
      placeholder="Escolha uma classe"
      listLabel="Classes"
      emptyMessage={(text) => `Nenhuma classe encontrada para “${text}”.`}
      groups={pickerGroups}
      value={value}
      onChange={onChange}
      undoFocus="class"
    />
  );
}

import { useState, useSyncExternalStore } from 'react';
import { classLevel, setLevel } from '../../lib/character/levels';
import { characterMarkdown } from '../../lib/character/markdown';
import {
  MAX_LEVEL,
  MIN_LEVEL,
  type Character,
} from '../../lib/character/model';
import {
  classBenefits,
  computeStats,
  currentDice,
  type ClassLookup,
} from '../../lib/character/stats';
import { exportFile } from '../../lib/character/storage';
import { headingSlug } from '../../lib/headings';
import { TextField } from '../assembler/Fields';
import { AdjustmentsFields } from './AdjustmentsFields';
import { AttributesFields } from './AttributesFields';
import { BondsFields } from './BondsFields';
import { NumberInput } from './NumberInput';
import { LABEL, type Edit } from './shared';

/** Tailwind's `lg`: from here the panel is a column and stays open. */
const WIDE = '(min-width: 1024px)';
const hasMatchMedia = () => typeof window.matchMedia === 'function';
const subscribe = (onChange: () => void) => {
  if (!hasMatchMedia()) return () => {};
  const query = window.matchMedia(WIDE);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
};
const isWide = () => hasMatchMedia() && window.matchMedia(WIDE).matches;

function fileName(name: string): string {
  return `${name.trim() ? headingSlug(name) : 'personagem'}.json`;
}

interface Props {
  character: Character;
  update: Edit;
  saveFailed: boolean;
  classDetails: ClassLookup;
}

/**
 * What stays in view while the tabs change: on a desktop a sticky column, on a
 * phone a sticky strip at the top folded to one line of numbers. It places
 * itself in column 2 of the editor grid, so render it as a direct child of that
 * grid: a sticky element only moves inside its parent.
 */
export function CharacterPanel({
  character,
  update,
  saveFailed,
  classDetails,
}: Props) {
  const wide = useSyncExternalStore(subscribe, isWide, () => false);
  const [open, setOpen] = useState(false);
  const [status, setStatus] = useState('');
  const stats = computeStats(character, classDetails);
  const pending = new Set(classBenefits(character, classDetails).pending);
  const choosers = character.classes.filter(
    (c) => classLevel(c) >= 1 && classDetails(c.slug)?.hpOrMp,
  );
  const text =
    (field: 'name' | 'pronouns' | 'identity' | 'theme' | 'origin') =>
    (value: string) =>
      update((c) => ({ ...c, [field]: value }));

  const numbers: [string, number][] = [
    ['PV', stats.pv],
    ['PM', stats.pm],
    ['PI', stats.pi],
    ['Crise', stats.crise],
    ['Defesa', stats.defesa],
    ['Def.M', stats.defesaMagica],
    ['Iniciativa', stats.iniciativa],
  ];

  const copy = async () => {
    const md = characterMarkdown(character, stats, currentDice(character));
    try {
      await navigator.clipboard.writeText(md);
      setStatus('Ficha copiada.');
    } catch {
      setStatus('Não foi possível copiar. Use "Exportar arquivo".');
    }
  };

  const download = () => {
    const url = URL.createObjectURL(
      new Blob([exportFile(character)], { type: 'application/json' }),
    );
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName(character.name);
    link.click();
    URL.revokeObjectURL(url);
    setStatus('Arquivo baixado.');
  };

  return (
    <aside
      aria-label="Ficha do personagem"
      className="sticky top-0 z-10 -mx-4 bg-bg px-4 sm:-mx-6 sm:px-6 lg:col-start-2 lg:row-start-1 lg:top-4 lg:-mx-1 lg:max-h-[calc(100vh-2rem)] lg:self-start lg:overflow-y-auto lg:px-1"
    >
      <details
        className="panel-fold"
        open={wide || open}
        onToggle={(event) => {
          if (!wide) setOpen(event.currentTarget.open);
        }}
      >
        <summary className="flex min-h-[44px] cursor-pointer items-center whitespace-nowrap border-b border-line text-meta font-bold tabular-nums lg:hidden">
          <span className="min-w-0 truncate">
            Nv {character.level} · PV {stats.pv} · PM {stats.pm} · Def{' '}
            {stats.defesa} · Def.M {stats.defesaMagica} · Ini{' '}
            {stats.iniciativa}
          </span>
        </summary>
        {/* 4 px each side inside the scrolling box, so a focus ring (2 px at
            2 px offset) on a full-width field is not clipped. */}
        <div className="-mx-1 max-h-[75vh] overflow-y-auto px-1 pb-4 lg:mx-0 lg:max-h-none lg:overflow-visible lg:px-0">
          {saveFailed && (
            <p role="alert" className="mt-3 text-primary">
              Não foi possível salvar neste navegador. As mudanças ficam só
              nesta aba: use "Exportar arquivo" para não perdê-las.
            </p>
          )}
          <div className="mt-3 grid gap-3">
            <TextField
              label="Nome"
              value={character.name}
              onChange={text('name')}
            />
            <TextField
              label="Pronomes"
              value={character.pronouns}
              onChange={text('pronouns')}
            />
            <label className="flex flex-col gap-1">
              <span className={LABEL}>Nível</span>
              <NumberInput
                min={MIN_LEVEL}
                max={MAX_LEVEL}
                value={character.level}
                onChange={(n) => update((c) => setLevel(c, n))}
              />
            </label>
          </div>

          <h2 className="h-minor">Traços</h2>
          <div className="grid gap-3">
            <TextField
              label="Identidade"
              value={character.identity}
              onChange={text('identity')}
            />
            <TextField
              label="Tema"
              value={character.theme}
              onChange={text('theme')}
            />
            <TextField
              label="Origem"
              value={character.origin}
              onChange={text('origin')}
            />
          </div>

          <AttributesFields character={character} update={update} />

          <h2 className="h-minor">Valores</h2>
          <dl className="grid grid-cols-2 gap-x-4 gap-y-1">
            {numbers.map(([label, value]) => (
              <div key={label} className="flex justify-between gap-2">
                <dt className={LABEL}>{label}</dt>
                <dd className="font-bold tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>

          {choosers.map((c) => (
            <fieldset key={c.slug} className="mt-3">
              <legend className="font-bold">{c.name}: +5 PV ou PM</legend>
              <div className="flex gap-4">
                {(['hp', 'mp'] as const).map((b) => (
                  <label
                    key={b}
                    className="inline-flex min-h-[44px] items-center gap-1"
                  >
                    <input
                      type="radio"
                      name={`beneficio-${c.slug}`}
                      checked={c.benefit === b}
                      onChange={() =>
                        update((ch) => ({
                          ...ch,
                          classes: ch.classes.map((p) =>
                            p.slug === c.slug ? { ...p, benefit: b } : p,
                          ),
                        }))
                      }
                    />
                    {b === 'hp' ? 'PV' : 'PM'}
                  </label>
                ))}
              </div>
              {pending.has(c.name) && (
                <p className="text-meta text-primary">Escolha pendente.</p>
              )}
            </fieldset>
          ))}

          <AdjustmentsFields character={character} update={update} />
          <BondsFields character={character} update={update} />

          <div className="mt-4 flex flex-wrap gap-2">
            <button type="button" className="chip" onClick={copy}>
              Copiar Markdown
            </button>
            <button type="button" className="chip" onClick={download}>
              Exportar arquivo
            </button>
          </div>
          <p className="mt-2 text-meta" aria-live="polite">
            {status}
          </p>
        </div>
      </details>
    </aside>
  );
}

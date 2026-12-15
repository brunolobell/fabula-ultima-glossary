import { useId, useState } from 'react';
import type { ClassTrait, CustomWeaponRuleDetails } from '../../api/types';
import {
  customMissingTrait,
  weaponFromForms,
} from '../../lib/character/customWeapon';
import {
  DEFAULT_CUSTOM_NAME,
  type CustomWeapon,
} from '../../lib/character/model';
import { CLASS_TRAIT_LABEL } from '../../lib/classTraits';
import { toggleSelection } from '../../lib/forgeFilters';
import type { Selection } from '../../lib/listFilters';
import {
  computeCustom,
  emptyForms,
  formatZ,
  type CustomForms,
} from '../../lib/weaponForge';
import { CustomTab } from '../forge/CustomTab';
import { ResultCard } from '../forge/ResultCard';
import { WeaponStatBlocks } from '../forge/WeaponStatBlocks';
import { SheetDialog } from './SheetDialog';
import { LABEL } from './shared';

const zenit = (n: number) => `${n.toLocaleString('pt-BR')} z`;

interface Props {
  rules: CustomWeaponRuleDetails;
  /** The weapon being edited; absent when a new one is forged. */
  editing?: { name: string; weapon: CustomWeapon; paid: number };
  /** The character's zênites now. */
  zenits: number;
  /** What the character's Classes allow (their free benefits). */
  classTraits: readonly ClassTrait[];
  onSave: (name: string, weapon: CustomWeapon, price: number) => void;
  onClose: () => void;
  returnFocus: () => void;
}

/**
 * "Forjar arma personalizada": the Weapon Forge's Custom Weapon tab in a dialog
 * of the sheet. Saving takes the price from the zênites (or, editing, the
 * difference from what was paid); it is blocked while the weapon is incomplete,
 * costs more than the character has, or is martial for no Class.
 */
export function CustomWeaponDialog({
  rules,
  editing,
  zenits,
  classTraits,
  onSave,
  onClose,
  returnFocus,
}: Props) {
  const nameId = useId();
  const reasonId = useId();
  const [name, setName] = useState(editing?.name ?? DEFAULT_CUSTOM_NAME);
  const [forms, setForms] = useState<CustomForms>(
    () => editing?.weapon.forms ?? emptyForms(rules),
  );
  const [filters, setFilters] = useState<Selection>({});

  const result = computeCustom(rules, forms);
  const weapon = weaponFromForms(result, forms);
  const paid = editing?.paid ?? 0;
  const difference = result.total - paid;
  const missing = customMissingTrait(weapon, classTraits);

  /** Why it cannot be saved yet; '' when it can. */
  const why = !result.complete
    ? 'Complete a arma: faltam escolhas (veja o resultado).'
    : missing
      ? `Nenhuma classe selecionada permite ${CLASS_TRAIT_LABEL[missing].toLowerCase()}.`
      : difference > zenits
        ? `Zênites insuficientes: ${editing ? 'faltam' : 'custa'} ${(editing ? difference - zenits : result.total).toLocaleString('pt-BR')} z${editing ? ' a mais' : ''}.`
        : '';

  return (
    <SheetDialog
      wide
      title={editing ? 'Editar arma personalizada' : 'Forjar arma personalizada'}
      onClose={onClose}
      returnFocus={returnFocus}
    >
      <label htmlFor={nameId} className="mt-3 flex flex-col gap-1">
        <span className={LABEL}>Nome da arma</span>
        <input
          id={nameId}
          type="text"
          className="field w-full"
          maxLength={60}
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
      </label>
      <CustomTab
        rules={rules}
        forms={forms}
        onChange={setForms}
        filters={filters}
        onToggleFilter={(param, value) =>
          setFilters((prev) => toggleSelection(prev, param, value))
        }
        onClearFilters={() => setFilters({})}
      />
      <div className="mt-4">
        <ResultCard
          cost={result.cost}
          total={result.total}
          problems={result.problems}
          notes={result.notes}
        >
          <WeaponStatBlocks kind="custom" forms={result.forms} />
        </ResultCard>
      </div>
      <p className="mt-3 tabular-nums">
        Você tem {zenit(zenits)}.
        {editing && (
          <>
            {' '}
            Já pago: {zenit(paid)}.{' '}
            {difference === 0
              ? 'Sem diferença de preço.'
              : difference > 0
                ? `Cobra mais ${formatZ(difference)}.`
                : `Devolve ${formatZ(-difference)}.`}
          </>
        )}
      </p>
      {why && (
        <p id={reasonId} className="mt-1 text-meta text-accent-ink">
          {why}
        </p>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        {/* `aria-disabled`, not `disabled`: it stays focusable and the reason
            above is its description. */}
        <button
          type="button"
          className="chip btn-primary"
          aria-disabled={why ? 'true' : undefined}
          aria-describedby={why ? reasonId : undefined}
          onClick={() => {
            if (why) return;
            onSave(name, weapon, result.total);
            onClose();
          }}
        >
          {editing ? 'Salvar alterações' : 'Forjar e adicionar'}
        </button>
        <button type="button" className="chip" onClick={onClose}>
          Cancelar
        </button>
      </div>
    </SheetDialog>
  );
}

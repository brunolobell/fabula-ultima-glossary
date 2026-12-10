import type { IconType } from 'react-icons';
import {
  GiBrokenHeart,
  GiDeathSkull,
  GiEnrage,
  GiKnockedOutStars,
  GiShield,
  GiSnail,
  GiTerror,
  GiWeight,
} from 'react-icons/gi';
import type { AffinityCode, AttributeKey } from './character/model';

export type ConditionId =
  'abalado' | 'atordoado' | 'enfurecido' | 'envenenado' | 'fraco' | 'lento';

/** Each one lowers the die of the Attributes in `lowers` by one step. */
export const CONDITIONS: readonly {
  id: ConditionId;
  label: string;
  phrase: string;
  lowers: AttributeKey[];
  icon: IconType;
  /** Tailwind class of the icon's own colour (`--st-*` in index.css). */
  color: string;
}[] = [
  {
    id: 'abalado',
    label: 'Abalado',
    phrase: 'Reduz o dado de Vontade em um.',
    lowers: ['von'],
    icon: GiTerror,
    color: 'text-st-abalado',
  },
  {
    id: 'atordoado',
    label: 'Atordoado',
    phrase: 'Reduz o dado de Astúcia em um.',
    lowers: ['ast'],
    icon: GiKnockedOutStars,
    color: 'text-st-atordoado',
  },
  {
    id: 'enfurecido',
    label: 'Enfurecido',
    phrase: 'Reduz os dados de Destreza e Astúcia em um.',
    lowers: ['des', 'ast'],
    icon: GiEnrage,
    color: 'text-st-enfurecido',
  },
  {
    id: 'envenenado',
    label: 'Envenenado',
    phrase: 'Reduz os dados de Vigor e Vontade em um.',
    lowers: ['vig', 'von'],
    icon: GiDeathSkull,
    color: 'text-st-envenenado',
  },
  {
    id: 'fraco',
    label: 'Fraco',
    phrase: 'Reduz o dado de Vigor em um.',
    lowers: ['vig'],
    icon: GiWeight,
    color: 'text-st-fraco',
  },
  {
    id: 'lento',
    label: 'Lento',
    phrase: 'Reduz o dado de Destreza em um.',
    lowers: ['des'],
    icon: GiSnail,
    color: 'text-st-lento',
  },
];

export const CRISIS = {
  label: 'Crise',
  phrase: 'PV atuais na metade do máximo ou menos.',
  icon: GiBrokenHeart,
  color: 'text-st-crisis',
};

export const GUARD = {
  label: 'Guarda',
  phrase:
    'Resistente a todo dano e +2 em testes opostos, até o seu próximo turno.',
  icon: GiShield,
  color: 'text-st-guarda',
};

/** The two toggles under an Attribute die. */
export const DIE_STEP_PHRASE = {
  increased: 'Um passo acima, até d12.',
  decreased: 'Um passo abaixo, até d6.',
};

export const AFFINITY_PHRASE: Record<AffinityCode | 'none', string> = {
  none: 'Dano normal.',
  RS: 'Perde metade dos PV desse tipo.',
  IM: 'Não perde PV desse tipo.',
  AB: 'Recupera PV em vez de perder.',
  VU: 'Perde o dobro de PV desse tipo.',
};

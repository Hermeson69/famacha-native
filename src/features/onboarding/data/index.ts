import { CameraIcon } from '@solar-icons/react-native/bold-duotone/camera';
import { CheckCircleIcon } from '@solar-icons/react-native/bold-duotone/check-circle';
import { HeartIcon } from '@solar-icons/react-native/bold-duotone/heart';
import { LeafIcon } from '@solar-icons/react-native/bold-duotone/leaf';
import { PulseIcon } from '@solar-icons/react-native/bold-duotone/pulse';
import { RefreshIcon } from '@solar-icons/react-native/bold-duotone/refresh';
import { StethoscopeIcon } from '@solar-icons/react-native/bold-duotone/stethoscope';
import type { Icon } from '@solar-icons/react-native/lib/types';

import { FIXED_COLORS } from '@/styles';

/**
 * Content of the onboarding, ported from the PWA `InfoPage` (`/info`): a
 * welcome slide, the three steps of the flow (capture → analyze → act) and the
 * field tips.
 */

export type StepTone = keyof typeof STEP_TONES;

export const STEP_TONES = {
  brand: null,
  blue: FIXED_COLORS.stepBlue,
  purple: FIXED_COLORS.stepPurple,
  green: FIXED_COLORS.stepGreen,
} as const;

export interface OnboardingSlideContent {
  id: string;
  badge?: string;
  title: string;
  description: string;
  icon: Icon;
  tone: StepTone;
  /** Number shown on the illustration for the flow steps. */
  number?: string;
}

export const ONBOARDING_SLIDES: OnboardingSlideContent[] = [
  {
    id: 'welcome',
    badge: 'Guia rápido',
    title: 'Bem-vindo ao FAMACHApp',
    description:
      'Diagnóstico FAMACHA on-device para ovinos e caprinos. O app avalia a mucosa ocular com visão computacional e ajuda a decidir a necessidade de vermifugação.',
    icon: LeafIcon,
    tone: 'brand',
  },
  {
    id: 'capture',
    badge: 'Passo 1',
    title: 'Capture ou selecione',
    description:
      'Tire uma foto ou escolha uma imagem da galeria mostrando a mucosa ocular do animal. Garanta que a imagem esteja bem iluminada e focada.',
    icon: CameraIcon,
    tone: 'blue',
    number: '1',
  },
  {
    id: 'analysis',
    badge: 'Passo 2',
    title: 'Análise automática',
    description:
      'O sistema processa a imagem com inteligência artificial e devolve uma avaliação FAMACHA em segundos, tudo no próprio aparelho.',
    icon: PulseIcon,
    tone: 'purple',
    number: '2',
  },
  {
    id: 'result',
    badge: 'Passo 3',
    title: 'Resultado e ação',
    description:
      'Receba a recomendação sobre a necessidade de vermifugação, salve no histórico e exporte para acompanhar a evolução do rebanho.',
    icon: CheckCircleIcon,
    tone: 'green',
    number: '3',
  },
];

export interface Tip {
  icon: Icon;
  text: string;
}

export const TIPS_SLIDE = {
  id: 'tips',
  badge: 'Dicas importantes',
  title: 'Antes de começar',
  description: 'Algumas práticas para resultados confiáveis no campo.',
} as const;

export const TIPS: Tip[] = [
  { icon: StethoscopeIcon, text: 'Sempre consulte um veterinário para confirmar diagnósticos.' },
  { icon: CameraIcon, text: 'Use imagens nítidas e bem iluminadas para resultados mais precisos.' },
  { icon: RefreshIcon, text: 'Mantenha o app atualizado para receber novos recursos.' },
  { icon: HeartIcon, text: 'Acompanhe o histórico de análises e identifique padrões no rebanho.' },
];

export const ONBOARDING_LABELS = {
  next: 'Próximo',
  back: 'Voltar',
  skip: 'Pular',
  finish: 'Começar agora',
} as const;

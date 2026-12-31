import type { ThemePreference } from 'tempest-react-native-sdk';

import type { UserType } from '@/shared/stores/appStore';

/**
 * Theme options shown in the profile screen, ordered with `Sistema` first so
 * users can easily revert to the OS default.
 */
export const THEME_OPTIONS: { value: ThemePreference; label: string }[] = [
  { value: 'system', label: 'Sistema' },
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
];

/**
 * User type options. `comum` is the default for producers; `analista` unlocks
 * veterinarian-only fields.
 */
export const USER_TYPE_OPTIONS: { value: UserType; label: string }[] = [
  { value: 'comum', label: 'Comum' },
  { value: 'analista', label: 'Analista' },
];

/** PT-BR copy for the Profile screen. */
export const PROFILE_TEXTS = {
  appBarTitle: 'Perfil',
  roles: {
    comum: 'Produtor Rural',
    analista: 'Laboratório Analista',
  },
  badges: {
    comum: 'COMUM',
    analista: 'ANALISTA',
  },
  settingsTitle: 'Configurações',
  themeLabel: 'Tema do App',
  themeAriaLabel: 'Tema do aplicativo',
  userTypeLabel: 'Tipo de Usuário',
  userTypeAriaLabel: 'Tipo de usuário',
  accountTitle: 'Conta',
  loginLabel: 'Entrar na conta',
  logoutLabel: 'Sair da conta',
  logoutHint: 'Encerrar sessão atual',
  logoutDialogTitle: 'Deseja sair?',
  logoutDialogDescription:
    'Você será desconectado da sua conta. Os dados da Gestão saem deste aparelho e voltam quando você entrar de novo. As análises salvas continuam aqui.',
  logoutPendingOne: '1 alteração da Gestão ainda não foi enviada e será perdida.',
  logoutPendingMany: (count: number) =>
    `${count} alterações da Gestão ainda não foram enviadas e serão perdidas.`,
  logoutConfirmLabel: 'Sair',
  logoutCancelLabel: 'Cancelar',
  aboutTitle: 'Sobre o App',
  versionLabel: 'Versão',
  guideLabel: 'Ver guia rápido',
  visionLabLabel: 'Teste da visão (dev)',
} as const;

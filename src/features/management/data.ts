/** PT-BR copy for the Management screen. */
export const MANAGEMENT_TEXTS = {
  appBarTitle: 'Gestão',
  loggedOutTitle: 'Entre para usar a Gestão',
  loggedOutDescription:
    'Propriedades, rebanhos, lotes, animais e medicamentos ficam ligados à sua conta.',
  loginAction: 'Entrar na conta',
  resources: {
    properties: 'Propriedades',
    herds: 'Rebanhos',
    batches: 'Lotes',
    animals: 'Animais',
    medicines: 'Medicamentos',
  },
  statusSyncing: 'Sincronizando…',
  statusSynced: 'Tudo sincronizado',
  statusOffline: 'Sem conexão. A sincronização continua quando a internet voltar.',
  statusPendingOne: '1 alteração pendente',
  statusPendingMany: (count: number) => `${count} alterações pendentes`,
  statusRejectedOne: '1 registro recusado pelo servidor',
  statusRejectedMany: (count: number) => `${count} registros recusados pelo servidor`,
  statusError: 'Não foi possível sincronizar. Tente novamente.',
  statusAccessibilityPrefix: 'Situação da sincronização',
  syncNowLabel: 'Sincronizar agora',
  comingSoonNote: 'Os cadastros chegam na próxima atualização.',
} as const;

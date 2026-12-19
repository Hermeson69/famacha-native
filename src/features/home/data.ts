/** Texts of the home, the same as the PWA `HomePage`. */
export const HOME_TEXTS = {
  appBarTitle: 'FAMACHApp',
  helpLabel: 'Ajuda',
  demoPill: 'VERSÃO DEMO',
  heroTitle: 'Diagnóstico FAMACHA',
  heroBadge: 'Análise por Inteligência Artificial',
  heroCopy:
    'Capture uma imagem na câmera ou selecione da galeria para inicializar a análise de classificação FAMACHA.',
  camera: { title: 'Câmera', subtitle: 'Capturar foto' },
  gallery: { title: 'Galeria', subtitle: 'Selecionar imagem' },
} as const;

/** Feedback while the camera and result flows are not migrated yet. */
export const HOME_PENDING_TEXTS = {
  camera: 'A câmera ainda está sendo migrada do PWA.',
  gallery: (count: number) =>
    `${count} ${count === 1 ? 'imagem selecionada' : 'imagens selecionadas'}. A análise ainda está sendo migrada do PWA.`,
} as const;

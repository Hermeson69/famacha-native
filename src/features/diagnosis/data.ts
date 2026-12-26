import type { AnalysisErrorCode } from './vision';

/** PT-BR copy and accessibility labels for the diagnosis capture flow. */
export const CAMERA_TEXTS = {
  permissionRationale:
    'Precisamos da câmera para fotografar a mucosa ocular do animal.',
  closeLabel: 'Fechar câmera',
  torchOnLabel: 'Ligar flash',
  torchOffLabel: 'Desligar flash',
  captureLabel: 'Capturar foto',
  notReady: 'Aguarde a câmera abrir e tente novamente.',
  captureError: 'Não foi possível capturar a foto. Tente novamente.',
  mountErrorTitle: 'Não foi possível abrir a câmera',
  mountErrorDescription:
    'Verifique se outro aplicativo está usando a câmera e tente novamente.',
  retryLabel: 'Tentar novamente',
} as const;

/** PT-BR copy for the photo preview screen. */
export const RESULT_TEXTS = {
  appBarTitle: 'Prévia',
  emptyTitle: 'Nenhuma foto selecionada',
  emptyActionLabel: 'Voltar ao início',
  retakeLabel: 'Refazer',
  confirmLabel: (count: number) => (count === 1 ? 'Usar foto' : `Usar ${count} fotos`),
  counter: (current: number, total: number) => `${current} de ${total}`,
} as const;

/** PT-BR copy for the development-only vision test screen. */
export const VISION_LAB_TEXTS = {
  title: 'Teste da visão',
  preparing: 'Preparando o motor e os modelos...',
  ready: (ms: number) => `Pronto. Modelos abertos em ${ms} ms.`,
  failed: (message: string) => `Falhou: ${message}`,
  pick: 'Escolher foto e analisar',
  detection: (confidence: string) => `Mucosa encontrada: ${confidence}`,
  timings: (ms: { prepareMs: number; detectMs: number; cropMs: number; classifyMs: number }) =>
    `Preparo ${ms.prepareMs} ms, detecção ${ms.detectMs} ms, recorte ${ms.cropMs} ms, classificação ${ms.classifyMs} ms`,
} as const;

/** PT-BR copy for the analysis of the confirmed photos. */
export const ANALYSIS_TEXTS = {
  title: 'Resultados da Análise',
  step: (current: number, total: number) => `Foto ${current} de ${total}`,
  preparing: 'Preparando a análise...',
  preparingHint: 'Na primeira vez, os modelos são baixados e isso pode demorar um pouco.',
  analyzing: 'Analisando a foto...',
  save: 'Salvar análise',
  saveAndNext: 'Salvar e ir para próxima',
  skip: 'Pular esta foto',
  retry: 'Tentar novamente',
  retake: 'Refazer',
  saved: 'Análise salva.',
  saveError: 'Não foi possível salvar a análise. Tente novamente.',
  lowResolution:
    'Foto de baixa resolução: o resultado pode ser menos confiável. Se puder, fotografe mais de perto com a câmera.',
  measuredSize: (width: number, height: number) => `Tamanho da foto: ${width} × ${height} px`,
  discardTitle: 'Descartar análise?',
  discardDescription: 'O resultado desta foto não foi salvo.',
  discardConfirm: 'Descartar',
  discardCancel: 'Cancelar',
} as const;

export type AnalysisFailure = AnalysisErrorCode | 'models';

/** What to tell the user for each way an analysis can fail. */
export const ANALYSIS_ERRORS: Readonly<
  Record<AnalysisFailure, { title: string; description: string; canRetry: boolean }>
> = {
  'too-small': {
    title: 'Foto muito pequena',
    description:
      'O maior lado precisa ter pelo menos 320 pixels. Escolha a foto original ou fotografe com a câmera do aparelho.',
    canRetry: false,
  },
  'too-dark': {
    title: 'Foto muito escura',
    description: 'Capture novamente em um ambiente mais iluminado.',
    canRetry: false,
  },
  'no-mucosa': {
    title: 'Mucosa não encontrada',
    description: 'Aproxime a câmera do olho do animal e mostre a parte interna da pálpebra.',
    canRetry: false,
  },
  models: {
    title: 'Não foi possível baixar os modelos',
    description:
      'Só a primeira análise precisa de internet. Verifique sua conexão e tente novamente.',
    canRetry: true,
  },
  unreadable: {
    title: 'Não foi possível abrir a foto',
    description: 'Fotografe novamente ou escolha outra imagem.',
    canRetry: false,
  },
  engine: {
    title: 'Não foi possível analisar',
    description: 'Tente novamente em instantes.',
    canRetry: true,
  },
};

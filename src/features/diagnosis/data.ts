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
  analysisPending: 'A análise ainda está sendo migrada do PWA.',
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

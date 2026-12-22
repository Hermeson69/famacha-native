/** PT-BR copy for the history screen, filter sheet, and analysis detail view. */
export const HISTORY_TEXTS = {
  appBarTitle: 'Histórico',
  stats: {
    total: 'Total',
    vermifugar: 'Vermifugar',
    naoVermifugar: 'Não Vermifugar',
    validated: 'Validados',
  },
  searchPlaceholder: 'Buscar ID do animal, rebanho…',
  searchLabel: 'Buscar histórico',
  filterButtonLabel: 'Filtrar histórico',
  emptyTitle: 'Nenhuma análise encontrada',
  emptyNoRecords: 'Capture uma imagem na Home para começar a registrar análises.',
  emptyNoMatch: 'Tente outro filtro ou termo de busca.',
  filterSheet: {
    title: 'Filtrar Histórico',
    periodLabel: 'Período',
    fromLabel: 'De',
    toLabel: 'Até',
    speciesLabel: 'Espécie Animal',
    minConfidenceLabel: 'Confiança Mínima',
    clearLabel: 'Limpar',
    applyLabel: 'Aplicar Filtros',
  },
  speciesOptions: [
    { value: 'ovino', label: 'Ovino' },
    { value: 'caprino', label: 'Caprino' },
  ],
} as const;

/** PT-BR copy for the read-only analysis detail screen. */
export const DETAIL_TEXTS = {
  appBarTitle: 'Resultados da Análise',
  notFoundTitle: 'Análise não encontrada',
  notFoundDescription: 'O registro solicitado não existe ou não está mais disponível.',
  backToHistoryLabel: 'Voltar ao histórico',
  imageViewLabel: 'Visualização',
  originalLabel: 'Original',
  cropLabel: 'Recorte',
  noImageLabel: 'Imagem indisponível',
  resultLabel: 'Resultado da Análise',
  confidenceLabel: 'Confiança do Modelo',
  additionalInfoTitle: 'Informações Adicionais',
  animalIdLabel: 'Identificação do Animal',
  speciesLabel: 'Espécie do Animal',
  vetScoreLabel: 'FAMACHA do analista',
  vetScorePending: 'Pendente',
  vetScoreValue: (score: number) => `FAMACHA ${score}`,
  analyzedAtLabel: 'Data da análise',
  notesLabel: 'Observações',
} as const;

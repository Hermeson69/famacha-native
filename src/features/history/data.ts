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
  famachaLevel: (level: number) => `FAMACHA ${level}`,
  noAnimalId: 'Sem Identificação',
  emptyTitle: 'Nenhuma análise encontrada',
  emptyNoRecords: 'Capture uma imagem na Home para começar a registrar análises.',
  emptyNoMatch: 'Tente outro filtro ou termo de busca.',
  filterSheet: {
    title: 'Filtrar Histórico',
    resetLabel: 'Redefinir',
    periodLabel: 'Período',
    fromLabel: 'De',
    toLabel: 'Até',
    recommendationLabel: 'Recomendação',
    speciesLabel: 'Espécie Animal',
    minConfidenceLabel: 'Confiança Mínima',
    clearLabel: 'Limpar',
    applyLabel: 'Aplicar Filtros',
  },
  recommendationOptions: [
    { kind: 'validation', value: 'validados', label: 'Validados' },
    { kind: 'recommendation', value: 'vermifugar', label: 'Vermifugar' },
    { kind: 'recommendation', value: 'nao_vermifugar', label: 'Não Vermifugar' },
    { kind: 'validation', value: 'pendentes', label: 'Pendentes' },
  ],
  speciesOptions: [
    { value: 'ovino', label: 'Ovino', emoji: '🐑' },
    { value: 'caprino', label: 'Caprino', emoji: '🐐' },
  ],
} as const;

/** PT-BR copy for the read-only analysis detail screen. */
export const DETAIL_TEXTS = {
  appBarTitle: 'Resultados da Análise',
  notFoundTitle: 'Análise não encontrada',
  notFoundDescription: 'O registro solicitado não existe ou não está mais disponível.',
  backToHistoryLabel: 'Voltar ao histórico',
  backToHomeLabel: 'Voltar ao Início',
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
  scaleTitle: 'OPINIÃO DO ANALISTA',
  scalePending: 'Pendente',
  scaleNonDeworm: 'Não Vermifugar',
  scaleDeworm: 'Vermifugar',
  scaleAccessibility: (score: number | null) =>
    score !== null
      ? `FAMACHA do analista: ${score} de 5`
      : 'FAMACHA do analista: pendente',
} as const;

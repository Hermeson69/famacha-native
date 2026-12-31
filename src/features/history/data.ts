/** PT-BR copy for the history screen, filter sheet, and analysis detail view. */
export const HISTORY_TEXTS = {
  appBarTitle: 'Histórico',
  searchPlaceholder: 'Buscar ID do animal, rebanho…',
  searchLabel: 'Buscar histórico',
  filterButtonLabel: 'Filtrar histórico',
  allLevels: 'Todos',
  famachaLevel: (level: number) => `FAMACHA ${level}`,
  noAnimalId: 'Sem Identificação',
  emptyTitle: 'Nenhuma análise encontrada',
  emptyNoRecords: 'Capture uma imagem na Home para começar a registrar análises.',
  emptyNoMatch: 'Tente outro filtro ou termo de busca.',
  errorTitle: 'Não foi possível abrir o histórico',
  errorRetryLabel: 'Tentar novamente',
  selectAnalysesLabel: 'Selecionar análises',
  exportHistoryLabel: 'Exportar histórico',
  cancelSelectionLabel: 'Cancelar seleção',
  exportSelectedLabel: 'Exportar selecionadas',
  selectionCount: (count: number) => {
    if (count === 0) return 'Nenhuma selecionada';
    if (count === 1) return '1 selecionada';
    return `${count} selecionadas`;
  },
  exportProgressLabel: 'Preparando exportação…',
  exportErrorTooLarge:
    'São fotos demais para um arquivo só. Filtre ou selecione menos análises.',
  exportErrorUnsupported: 'Este aparelho não permite compartilhar o arquivo.',
  exportErrorFailed: 'Não foi possível exportar as análises. Tente novamente.',
  syncFailedLabel: 'Não enviada',
  filterSheet: {
    title: 'Filtrar Histórico',
    resetLabel: 'Redefinir',
    periodLabel: 'Período',
    fromLabel: 'De',
    toLabel: 'Até',
    recommendationLabel: 'Recomendação',
    speciesLabel: 'Espécie Animal',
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
    { value: 'ovino', label: 'Ovino' },
    { value: 'caprino', label: 'Caprino' },
  ],
} as const;

/** PT-BR copy for the analysis detail screen. */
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
  animalIdMaxError: 'Máximo de 50 caracteres',
  speciesLabel: 'Espécie do Animal',
  saveButtonLabel: 'Salvar alterações',
  saveSuccessToast: 'Análise atualizada.',
  saveErrorToast: 'Não foi possível salvar a análise. Tente novamente.',
  deleteActionLabel: 'Excluir análise',
  deleteDialogTitle: 'Excluir análise?',
  deleteDialogDescription:
    'A análise e as fotos serão apagadas deste aparelho. Não é possível desfazer.',
  deleteDialogDescriptionSignedIn:
    'A análise e as fotos serão apagadas deste aparelho e da sua conta. Não é possível desfazer.',
  deleteConfirmLabel: 'Excluir',
  deleteCancelLabel: 'Cancelar',
  deleteSuccessToast: 'Análise excluída.',
  deleteErrorToast: 'Não foi possível excluir a análise. Tente novamente.',
  analyzedAtLabel: 'Data da análise',
  notesLabel: 'Observações',
  scaleTitle: 'OPINIÃO DO ANALISTA',
  scaleGroupLabel: 'Pontuação FAMACHA do analista',
  scalePending: 'Pendente',
  scaleNonDeworm: 'Não Vermifugar',
  scaleDeworm: 'Vermifugar',
  scaleAccessibility: (score: number | null) =>
    score !== null
      ? `FAMACHA do analista: ${score} de 5`
      : 'FAMACHA do analista: pendente',
  syncFailedReason: (reason: string) =>
    `Não foi possível enviar esta análise: ${reason}`,
  syncFailedFallbackReason: 'erro desconhecido.',
} as const;

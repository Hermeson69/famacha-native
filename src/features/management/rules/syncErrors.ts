export const UNKNOWN_SYNC_ERROR_MESSAGE =
  'O servidor recusou este cadastro. Revise os dados e salve de novo.';

const MESSAGES: Readonly<Record<string, string>> = {
  'Inform the FAMACHA score or the OPG exam': 'Informe o grau FAMACHA ou o OPG',
  'Event date cannot be in the future': 'A data do exame não pode ser no futuro',
  'Animal not found': 'O animal não existe mais no servidor',
  'Analysis not found': 'A análise não existe mais no servidor',
  'Property not found': 'A propriedade não existe no servidor',
  'Specie not found': 'A espécie não existe no servidor',
  'Race not found': 'A raça não existe no servidor',
  'Parent not found': 'O pai ou a mãe não existe no servidor',
  'Herd not found': 'O rebanho não existe no servidor',
  'Herd belongs to another property': 'O rebanho é de outra propriedade',
  'Batch not found': 'O lote não existe no servidor',
  'Batch belongs to another property': 'O lote é de outra propriedade',
  'Verminose event not found': 'O evento de verminose não existe no servidor',
  'Medicine not found': 'O medicamento não existe no servidor',
  'Weight event not found': 'A pesagem não existe no servidor',
  'Clinical occurrence not found': 'A ocorrência clínica não existe no servidor',
  'Animal movement not found': 'A movimentação não existe no servidor',
  'Vaccine not found': 'A vacinação não existe no servidor',
};

function translateSegment(segment: string): string | null {
  const message = segment.includes(': ')
    ? segment.slice(segment.indexOf(': ') + 2)
    : segment;
  return MESSAGES[message] ?? null;
}

/**
 * Translates a stored server rejection (`syncError`) to PT-BR, falling back to
 * a safe generic message so technical English errors never reach the UI.
 */
export function syncErrorLabel(syncError: string): string {
  const direct = translateSegment(syncError);
  if (direct) return direct;

  if (syncError.includes('; ')) {
    const translated = syncError
      .split('; ')
      .map(translateSegment)
      .filter((msg): msg is string => msg !== null);
    if (translated.length > 0) {
      return [...new Set(translated)].join('; ');
    }
  }

  return UNKNOWN_SYNC_ERROR_MESSAGE;
}

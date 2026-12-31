import type { AnalysisRecord, VetScore } from '@/features/history/types';

import type { VerminoseEventRecord, VerminoseEventType } from '../types';
import { eventDateError } from './eventForms';
import { baseFields, type FormErrors, isoDateOf, todayIso } from './forms';

/** Form state of a verminose event; numbers as text, `""` for "not informed". */
export interface VerminoseDraft {
  eventDate: string;
  eventType: VerminoseEventType;
  famachaScore: string;
  opgExam: string;
  hairsStanding: boolean;
  analysisId: string | null;
  localAnalysisId: string | null;
}

/** Initial draft for a manual verminose observation dated `today`. */
export function emptyVerminoseDraft(today: string = todayIso()): VerminoseDraft {
  return {
    eventDate: today,
    eventType: 'MANUAL',
    famachaScore: '',
    opgExam: '',
    hairsStanding: false,
    analysisId: null,
    localAnalysisId: null,
  };
}

/** Form draft populated from an existing verminose record. */
export function verminoseDraftOf(record: VerminoseEventRecord): VerminoseDraft {
  return {
    eventDate: record.eventDate,
    eventType: record.eventType,
    famachaScore: record.famachaScore?.toString() ?? '',
    opgExam: record.opgExam?.toString() ?? '',
    hairsStanding: record.hairsStanding,
    analysisId: record.analysisId,
    localAnalysisId: record.localAnalysisId,
  };
}

/** Grade suggested by an analysis: veterinarian score first, else classifier score. */
export function analysisScore(analysis: AnalysisRecord): VetScore | null {
  return analysis.vetScore ?? analysis.classification.famachaScore ?? null;
}

/**
 * Pre-filled draft for registering verminose from an analysis.
 * Links both `analysisId` (server FK) and `localAnalysisId` (local fallback).
 */
export function verminoseDraftFromAnalysis(analysis: AnalysisRecord): VerminoseDraft {
  return {
    eventDate: isoDateOf(analysis.createdAt),
    eventType: 'FAMACHAPP',
    famachaScore: analysisScore(analysis)?.toString() ?? '',
    opgExam: '',
    hairsStanding: false,
    analysisId: analysis.id,
    localAnalysisId: analysis.id,
  };
}

/** Validates date, 1-5 FAMACHA grade, integer >= 0 OPG, and presence of grade or OPG. */
export function validateVerminose(
  draft: VerminoseDraft,
  today: string = todayIso()
): FormErrors<'eventDate' | 'famachaScore' | 'opgExam'> {
  const errors: FormErrors<'eventDate' | 'famachaScore' | 'opgExam'> = {};
  const dateErr = eventDateError(draft.eventDate, today, 'Informe a data do exame');
  if (dateErr) errors.eventDate = dateErr;
  if (draft.famachaScore && !/^[1-5]$/.test(draft.famachaScore)) {
    errors.famachaScore = 'Grau de 1 a 5';
  }
  if (draft.opgExam.trim() && !/^\d+$/.test(draft.opgExam.trim())) {
    errors.opgExam = 'OPG é um número inteiro, 0 ou mais';
  }
  if (!draft.famachaScore && !draft.opgExam.trim()) {
    errors.opgExam = 'Informe o grau FAMACHA ou o OPG';
  }
  return errors;
}

/** Builds a {@link VerminoseEventRecord} from a validated draft, preserving server fields. */
export function verminoseFromDraft(
  draft: VerminoseDraft,
  animalId: string,
  base: VerminoseEventRecord | null
): VerminoseEventRecord {
  return {
    ...baseFields(base),
    animalId,
    eventDate: draft.eventDate,
    eventType: draft.eventType,
    famachaScore: draft.famachaScore ? (Number(draft.famachaScore) as VetScore) : null,
    opgExam: draft.opgExam.trim() ? Number(draft.opgExam.trim()) : null,
    hairsStanding: draft.hairsStanding,
    analysisId: draft.analysisId,
    localAnalysisId: draft.localAnalysisId,
  };
}

/** Finds the verminose event linked locally or remotely to `analysisId`. */
export function verminoseOfAnalysis(
  analysisId: string,
  events: readonly VerminoseEventRecord[]
): VerminoseEventRecord | null {
  return (
    events.find(
      (event) => event.localAnalysisId === analysisId || event.analysisId === analysisId
    ) ?? null
  );
}

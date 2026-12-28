import type { AnalysisFailure } from './data';
import { AnalysisError, ModelsUnavailableError } from './vision';

/** Maps any thrown analysis error to a user-facing failure key. */
export function toAnalysisFailure(error: unknown): AnalysisFailure {
  if (error instanceof AnalysisError) return error.code;
  if (error instanceof ModelsUnavailableError) return 'models';
  return 'unreadable';
}

/** Maps a vision engine initialization error to a user-facing failure key. */
export function engineFailure(error: Error): AnalysisFailure {
  if (error instanceof ModelsUnavailableError) return 'models';
  return 'engine';
}

/** Logs technical error details only in development builds; uses console.log so LogBox stays off screen. */
export function logAnalysisError(error: unknown): void {
  if (__DEV__) console.log('[vision]', error);
}

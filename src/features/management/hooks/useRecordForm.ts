import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { useAuthStore } from '@/core/auth';

import { MANAGEMENT_TEXTS } from '../data';
import { type FormErrors, isValid } from '../rules';
import type { SyncedRecord } from '../types';

export interface UseRecordFormOptions<
  TRecord extends SyncedRecord,
  TDraft extends object,
  TField extends string,
> {
  recordId?: string;
  initialDraft: TDraft;
  fieldOrder: readonly TField[];
  validate: (draft: TDraft) => FormErrors<TField>;
  checkBeforeSave?: () => string | null;
  getFreshRecord: (id: string) => TRecord | null;
  buildRecord: (draft: TDraft, base: TRecord | null) => TRecord;
  saveRecord: (record: TRecord, draft: TDraft) => Promise<TRecord>;
  onSaved: () => void;
  onValidationError?: (firstField: TField) => void;
  onAccountMismatch?: () => void;
}

export interface UseRecordFormResult<TDraft extends object, TField extends string> {
  draft: TDraft;
  patch: (changes: Partial<TDraft>) => void;
  errors: FormErrors<TField>;
  attempted: boolean;
  saving: boolean;
  submitError: string | null;
  isDirty: boolean;
  submit: () => Promise<void>;
}

function isDraftEqual<TDraft extends object>(a: TDraft, b: TDraft): boolean {
  const keys = Object.keys(a) as (keyof TDraft)[];
  return keys.every((key) => a[key] === b[key]);
}

/**
 * Form state machine shared across all five management cadastros:
 * reveals errors after first attempt, prevents double-tap via ref, reads the
 * freshest store record on save, detects remote deletion, and guards against
 * account switches while the form is open.
 */
export function useRecordForm<
  TRecord extends SyncedRecord,
  TDraft extends object,
  TField extends string,
>({
  recordId,
  initialDraft,
  fieldOrder,
  validate,
  checkBeforeSave,
  getFreshRecord,
  buildRecord,
  saveRecord,
  onSaved,
  onValidationError,
  onAccountMismatch,
}: UseRecordFormOptions<TRecord, TDraft, TField>): UseRecordFormResult<TDraft, TField> {
  const isAuthenticated = useAuthStore((state) => state.isAuthenticated);
  const userId = useAuthStore((state) => state.user?.id ?? null);
  const openedAccountIdRef = useRef<string | null>(isAuthenticated ? userId : null);

  const [baseline, setBaseline] = useState<TDraft>(initialDraft);
  const [draft, setDraft] = useState<TDraft>(initialDraft);
  const [attempted, setAttempted] = useState(false);
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const savingRef = useRef(false);

  // Sync initial draft when an async edit record finishes loading before user edits.
  const userEditedRef = useRef(false);
  useEffect(() => {
    if (userEditedRef.current) return;
    setBaseline(initialDraft);
    setDraft(initialDraft);
  }, [initialDraft]);

  useEffect(() => {
    const currentAccount = isAuthenticated ? userId : null;
    if (
      openedAccountIdRef.current !== null &&
      currentAccount !== openedAccountIdRef.current
    ) {
      onAccountMismatch?.();
    }
  }, [isAuthenticated, userId, onAccountMismatch]);

  const patch = useCallback((changes: Partial<TDraft>) => {
    userEditedRef.current = true;
    setSubmitError(null);
    setDraft((current) => ({ ...current, ...changes }));
  }, []);

  const allErrors = useMemo(() => validate(draft), [validate, draft]);
  const shownErrors = useMemo(
    () => (attempted ? allErrors : ({} as FormErrors<TField>)),
    [attempted, allErrors]
  );

  const isDirty = useMemo(() => !isDraftEqual(draft, baseline), [draft, baseline]);

  const submit = useCallback(async () => {
    setAttempted(true);
    const currentErrors = validate(draft);
    if (!isValid(currentErrors)) {
      const firstInvalid = fieldOrder.find((field) => Boolean(currentErrors[field]));
      if (firstInvalid) {
        onValidationError?.(firstInvalid);
      }
      return;
    }

    if (savingRef.current) return;

    const auth = useAuthStore.getState();
    const currentAccount = auth.isAuthenticated ? (auth.user?.id ?? null) : null;
    if (!currentAccount || currentAccount !== openedAccountIdRef.current) {
      onAccountMismatch?.();
      return;
    }

    const precheckError = checkBeforeSave?.();
    if (precheckError) {
      setSubmitError(precheckError);
      return;
    }

    let base: TRecord | null = null;
    if (recordId) {
      base = getFreshRecord(recordId);
      if (!base) {
        setSubmitError(MANAGEMENT_TEXTS.form.deletedElsewhereError);
        return;
      }
    }

    savingRef.current = true;
    setSaving(true);
    setSubmitError(null);
    try {
      const recordToSave = buildRecord(draft, base);
      await saveRecord(recordToSave, draft);
      onSaved();
    } catch {
      setSubmitError(MANAGEMENT_TEXTS.form.saveError);
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  }, [
    buildRecord,
    checkBeforeSave,
    draft,
    fieldOrder,
    getFreshRecord,
    onAccountMismatch,
    onSaved,
    onValidationError,
    recordId,
    saveRecord,
    validate,
  ]);

  return {
    draft,
    patch,
    errors: shownErrors,
    attempted,
    saving,
    submitError,
    isDirty,
    submit,
  };
}

import type { BriefDocument } from '../types/brief';

const STORAGE_KEY = 'briefready_workspace_v2';

export function isValidBriefDocument(data: unknown): data is BriefDocument {
  if (!data || typeof data !== 'object') return false;
  const doc = data as Partial<BriefDocument>;
  return (
    !!doc.meta &&
    typeof doc.meta.sourceText === 'string' &&
    typeof doc.meta.sourceHash === 'string' &&
    Array.isArray(doc.items) &&
    Array.isArray(doc.conflicts) &&
    Array.isArray(doc.questions) &&
    Array.isArray(doc.briefFields) &&
    Array.isArray(doc.checklist)
  );
}

export function loadBriefDocument(): {
  data: BriefDocument | null;
  error: string | null;
} {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return { data: null, error: null };

    const parsed: unknown = JSON.parse(raw);
    if (!isValidBriefDocument(parsed)) {
      return {
        data: null,
        error: 'Stored draft had an invalid format and was skipped.',
      };
    }
    return { data: parsed, error: null };
  } catch {
    return {
      data: null,
      error: 'Unable to read from browser localStorage.',
    };
  }
}

export function saveBriefDocument(doc: BriefDocument | null): {
  ok: boolean;
  error: string | null;
} {
  try {
    if (!doc) {
      window.localStorage.removeItem(STORAGE_KEY);
      return { ok: true, error: null };
    }
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(doc));
    return { ok: true, error: null };
  } catch {
    return {
      ok: false,
      error: 'Failed to save draft locally. Storage may be full or restricted.',
    };
  }
}

export function clearBriefDocument(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted environments
  }
}
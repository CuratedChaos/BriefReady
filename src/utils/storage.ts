import type { BriefDocument } from '../types/brief';

const STORAGE_KEY = 'briefready_workspace_v2';
const STORAGE_SCHEMA_VERSION = 2;

interface StoredBriefEnvelope {
  schemaVersion: number;
  document: BriefDocument;
}

const VALID_MODES = new Set(['ai_semantic', 'local_fallback']);
const VALID_CATEGORIES = new Set([
  'Deliverable',
  'Feature',
  'Timeline',
  'Content',
  'Budget',
  'DefinitionOfDone',
]);
const VALID_STATUSES = new Set(['Confirmed', 'Unclear', 'Missing']);
const VALID_CONFIDENCES = new Set(['High', 'Medium', 'Low']);
const VALID_PRIORITIES = new Set(['Conflict', 'Blocker', 'Clarifier']);
const VALID_PROVENANCES = new Set([
  'source',
  'user_provided',
  'ai_suggestion',
  'scope_change',
]);

function getLocalStorage(): Storage | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage;
  } catch {
    return null;
  }
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

function isNullableString(value: unknown): boolean {
  return value === null || typeof value === 'string';
}

function isOptionalNullableString(value: unknown): boolean {
  return value === undefined || value === null || typeof value === 'string';
}

function isValidOffsetPair(start: unknown, end: unknown): boolean {
  if (start === null && end === null) return true;
  return (
    typeof start === 'number' &&
    Number.isFinite(start) &&
    typeof end === 'number' &&
    Number.isFinite(end) &&
    start >= 0 &&
    end > start
  );
}

function isValidItem(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.category === 'string' &&
    VALID_CATEGORIES.has(value.category) &&
    typeof value.label === 'string' &&
    typeof value.status === 'string' &&
    VALID_STATUSES.has(value.status) &&
    typeof value.confidence === 'string' &&
    VALID_CONFIDENCES.has(value.confidence) &&
    isNullableString(value.quote) &&
    isValidOffsetPair(value.startOffset, value.endOffset) &&
    typeof value.reason === 'string'
  );
}

function isValidConflictStatement(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    typeof value.quote === 'string' &&
    isValidOffsetPair(value.startOffset, value.endOffset)
  );
}

function isValidConflict(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.summary === 'string' &&
    isOptionalNullableString(value.questionId) &&
    Array.isArray(value.statements) &&
    value.statements.length === 2 &&
    isValidConflictStatement(value.statements[0]) &&
    isValidConflictStatement(value.statements[1])
  );
}

function isValidQuestion(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.priority === 'string' &&
    VALID_PRIORITIES.has(value.priority) &&
    isOptionalNullableString(value.linkedId) &&
    typeof value.text === 'string' &&
    typeof value.selected === 'boolean'
  );
}

function isValidBriefField(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.label === 'string' &&
    typeof value.value === 'string' &&
    typeof value.isResolved === 'boolean' &&
    typeof value.provenance === 'string' &&
    VALID_PROVENANCES.has(value.provenance) &&
    isOptionalNullableString(value.scopeNote)
  );
}

function isValidChecklistItem(value: unknown): boolean {
  if (!isRecord(value)) return false;
  return (
    typeof value.id === 'string' &&
    typeof value.text === 'string' &&
    typeof value.completed === 'boolean' &&
    typeof value.isResolved === 'boolean' &&
    typeof value.provenance === 'string' &&
    VALID_PROVENANCES.has(value.provenance) &&
    isOptionalNullableString(value.linkedItemId) &&
    isOptionalNullableString(value.scopeNote)
  );
}

export function isValidBriefDocument(data: unknown): data is BriefDocument {
  if (!isRecord(data)) return false;
  if (!isRecord(data.meta)) return false;

  const { meta, items, conflicts, questions, briefFields, checklist } = data;

  return (
    typeof meta.sourceText === 'string' &&
    typeof meta.sourceHash === 'string' &&
    typeof meta.mode === 'string' &&
    VALID_MODES.has(meta.mode) &&
    typeof meta.analyzedAt === 'string' &&
    isOptionalNullableString(meta.fallbackReason) &&
    Array.isArray(items) &&
    items.every(isValidItem) &&
    Array.isArray(conflicts) &&
    conflicts.every(isValidConflict) &&
    Array.isArray(questions) &&
    questions.every(isValidQuestion) &&
    Array.isArray(briefFields) &&
    briefFields.every(isValidBriefField) &&
    Array.isArray(checklist) &&
    checklist.every(isValidChecklistItem)
  );
}

export function loadBriefDocument(): {
  data: BriefDocument | null;
  error: string | null;
} {
  const storage = getLocalStorage();
  if (!storage) return { data: null, error: null };

  try {
    const raw = storage.getItem(STORAGE_KEY);
    if (!raw) return { data: null, error: null };

    const parsed: unknown = JSON.parse(raw);

    if (isRecord(parsed) && 'schemaVersion' in parsed) {
      if (parsed.schemaVersion !== STORAGE_SCHEMA_VERSION) {
        return {
          data: null,
          error:
            'Stored draft used an incompatible schema version and was skipped.',
        };
      }
      if (!isValidBriefDocument(parsed.document)) {
        return {
          data: null,
          error: 'Stored draft had an invalid format and was skipped.',
        };
      }
      return { data: parsed.document, error: null };
    }

    // Backwards-compatible load for pre-envelope v2 drafts.
    if (isValidBriefDocument(parsed)) {
      return { data: parsed, error: null };
    }

    return {
      data: null,
      error: 'Stored draft had an invalid format and was skipped.',
    };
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
  const storage = getLocalStorage();
  if (!storage) return { ok: false, error: null };

  try {
    if (!doc) {
      storage.removeItem(STORAGE_KEY);
      return { ok: true, error: null };
    }
    const envelope: StoredBriefEnvelope = {
      schemaVersion: STORAGE_SCHEMA_VERSION,
      document: doc,
    };
    storage.setItem(STORAGE_KEY, JSON.stringify(envelope));
    return { ok: true, error: null };
  } catch {
    return {
      ok: false,
      error: 'Failed to save draft locally. Storage may be full or restricted.',
    };
  }
}

export function clearBriefDocument(): void {
  const storage = getLocalStorage();
  if (!storage) return;
  try {
    storage.removeItem(STORAGE_KEY);
  } catch {
    // Ignore storage removal errors in restricted environments
  }
}
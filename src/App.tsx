import { useEffect, useMemo, useRef, useState } from 'react';
import { Mail, X } from 'lucide-react';
import { AmbientBackground } from './components/AmbientBackground';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Header } from './components/Header';
import { ReviewPanel } from './components/ReviewPanel';
import { SourcePanel } from './components/SourcePanel';
import {
  consumeBriefFromHash,
  type ImportedEmailPayload,
} from './utils/extensionImport';
import type {
  ActiveTab,
  AnalysisMode,
  BriefDocument,
  BriefItem,
  ChecklistItem,
  ClientQuestion,
  EditableBriefField,
  HighlightRange,
  ItemCategory,
  QuestionPriority,
  RawLLMPayload,
} from './types/brief';
import { runLocalFallback } from './utils/localFallback';
import {
  computeSourceHash,
  validateAndResolveConflicts,
  validateAndResolveItems,
} from './utils/offsetResolver';
import {
  clearBriefDocument,
  loadBriefDocument,
  saveBriefDocument,
} from './utils/storage';

type ThemeMode = 'dark' | 'light';

const MAX_INPUT_CHARS = 8000;

function getInitialTheme(): ThemeMode {
  if (typeof window === 'undefined') return 'dark';
  try {
    return window.localStorage.getItem('briefready_theme') === 'light'
      ? 'light'
      : 'dark';
  } catch {
    return 'dark';
  }
}

function normalizeQuestionKey(text: string): string {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

function buildDocumentFromLLM(
  sourceText: string,
  payload: RawLLMPayload
): BriefDocument {
  const items: BriefItem[] = validateAndResolveItems(
    sourceText,
    Array.isArray(payload.items) ? payload.items : []
  );
  const { conflicts, conflictQuestions } = validateAndResolveConflicts(
    sourceText,
    Array.isArray(payload.conflicts) ? payload.conflicts : []
  );

  // Pair conflict questions by conflict ID rather than array index.
  const conflictQuestionIdByConflictId = new Map<string, string>();
  for (const conflict of conflicts) {
    if (conflict.questionId) {
      conflictQuestionIdByConflictId.set(conflict.id, conflict.questionId);
    }
  }

  const mappedConflictQuestions: ClientQuestion[] = conflictQuestions.map(
    (cq, idx): ClientQuestion => ({
      id:
        (cq.linkedId
          ? conflictQuestionIdByConflictId.get(cq.linkedId)
          : undefined) ?? `q-conflict-${idx + 1}`,
      priority: 'Conflict',
      linkedId: cq.linkedId,
      text: cq.text,
      selected: true,
    })
  );

  const rawQuestions = Array.isArray(payload.questions)
    ? payload.questions
    : [];
  const llmQuestions: ClientQuestion[] = rawQuestions
    .filter((q) => q && typeof q.text === 'string' && q.text.trim())
    .map((q, idx): ClientQuestion => {
      const priority: QuestionPriority =
        q.priority === 'Conflict' || q.priority === 'Blocker'
          ? q.priority
          : 'Clarifier';
      return {
        id: `q-llm-${idx + 1}`,
        priority,
        linkedId: null,
        text: q.text.trim(),
        selected: priority !== 'Clarifier',
      };
    });

  // Deduplicate questions, keeping linked Conflict questions first.
  const seenQuestionKeys = new Set<string>();
  const questions: ClientQuestion[] = [
    ...mappedConflictQuestions,
    ...llmQuestions,
  ].filter((q) => {
    const key = normalizeQuestionKey(q.text);
    if (!key || seenQuestionKeys.has(key)) return false;
    seenQuestionKeys.add(key);
    return true;
  });

  // Track which categories have unresolved conflicts (falls back safely if
  // offsetResolver does not copy `category` onto resolved conflicts).
  const conflictCategories = new Set<string>();
  let hasUntypedConflict = false;
  for (const conflict of conflicts) {
    const cat =
      'category' in conflict &&
      typeof (conflict as { category?: unknown }).category === 'string'
        ? (conflict as { category: string }).category
        : null;
    if (cat) {
      conflictCategories.add(cat);
    } else {
      hasUntypedConflict = true;
    }
  }
  const hasConflictIn = (cat: ItemCategory) =>
    conflictCategories.has(cat) ||
    (hasUntypedConflict && cat === 'Deliverable');

  const confirmedBy = (cat: ItemCategory) =>
    items
      .filter((i) => i.category === cat && i.status === 'Confirmed' && i.quote)
      .map((i) => i.quote as string);

  const obj = confirmedBy('Deliverable');
  const feats = confirmedBy('Feature');
  const time = confirmedBy('Timeline');
  const content = confirmedBy('Content');
  const budget = confirmedBy('Budget');
  const dod = confirmedBy('DefinitionOfDone');

  const rawObjective =
    'briefObjective' in payload &&
    typeof (payload as { briefObjective?: unknown }).briefObjective === 'string'
      ? (payload as { briefObjective: string }).briefObjective.trim()
      : '';
  const hasMeaningfulObjective =
    rawObjective.length > 0 && rawObjective.toLowerCase() !== 'to be confirmed';

  const briefFields: EditableBriefField[] = [
    {
      id: 'field-objective',
      label: 'Objective & Deliverable',
      value: hasMeaningfulObjective
        ? rawObjective
        : obj.length > 0
          ? obj.join('; ')
          : 'To be confirmed',
      isResolved: obj.length > 0 && !hasConflictIn('Deliverable'),
      provenance: 'source',
      scopeNote: null,
    },
    {
      id: 'field-features',
      label: 'Features & Scope',
      value: feats.length > 0 ? feats.join(', ') : 'To be confirmed',
      isResolved: feats.length > 0 && !hasConflictIn('Feature'),
      provenance: 'source',
      scopeNote: null,
    },
    {
      id: 'field-timeline',
      label: 'Target Deadline',
      value: time.length > 0 ? time.join('; ') : 'To be confirmed',
      isResolved: time.length > 0 && !hasConflictIn('Timeline'),
      provenance: 'source',
      scopeNote: null,
    },
    {
      id: 'field-content',
      label: 'Content & Assets',
      value: content.length > 0 ? content.join('; ') : 'To be confirmed',
      isResolved: content.length > 0 && !hasConflictIn('Content'),
      provenance: 'source',
      scopeNote: null,
    },
    {
      id: 'field-budget',
      label: 'Budget / Constraints',
      value: budget.length > 0 ? budget.join('; ') : 'To be confirmed',
      isResolved: budget.length > 0 && !hasConflictIn('Budget'),
      provenance: 'source',
      scopeNote: null,
    },
    {
      id: 'field-dod',
      label: 'Definition of Done',
      value: dod.length > 0 ? dod.join('; ') : 'To be confirmed',
      isResolved: dod.length > 0 && !hasConflictIn('DefinitionOfDone'),
      provenance: 'source',
      scopeNote: null,
    },
  ];

  const checklist: ChecklistItem[] = [
    ...conflicts.map(
      (c): ChecklistItem => ({
        id: `chk-${c.id}`,
        text: `Resolve conflict: ${c.summary}`,
        completed: false,
        isResolved: false,
        provenance: 'source',
        linkedItemId: c.id,
        scopeNote: null,
      })
    ),
    ...items
      .filter(
        (i) =>
          i.status === 'Confirmed' &&
          (i.category === 'Deliverable' || i.category === 'Feature')
      )
      .map(
        (i, idx): ChecklistItem => ({
          id: `chk-item-${idx + 1}`,
          text: i.quote ?? i.label,
          completed: false,
          isResolved: true,
          provenance: 'source',
          linkedItemId: i.id,
          scopeNote: null,
        })
      ),
  ];

  if (checklist.length === 0) {
    checklist.push({
      id: 'chk-fallback',
      text: 'Confirm deliverables and acceptance criteria',
      completed: false,
      isResolved: false,
      provenance: 'ai_suggestion',
      linkedItemId: null,
      scopeNote: null,
    });
  }

  return {
    meta: {
      sourceText,
      sourceHash: computeSourceHash(sourceText),
      mode: 'ai_semantic',
      analyzedAt: new Date().toISOString(),
      fallbackReason: null,
    },
    items,
    conflicts,
    questions,
    briefFields,
    checklist,
  };
}

export default function App() {
  const [theme, setTheme] = useState<ThemeMode>(() => getInitialTheme());
  const initialLoad = useMemo(() => loadBriefDocument(), []);
  const [storageError, setStorageError] = useState<string | null>(
    initialLoad.error
  );
  const [doc, setDoc] = useState<BriefDocument | null>(initialLoad.data);
  const [isEditingSource, setIsEditingSource] = useState(
    initialLoad.data === null
  );
  const [draftInput, setDraftInput] = useState(
    initialLoad.data?.meta.sourceText ?? ''
  );
  const [preferredMode, setPreferredMode] =
    useState<AnalysisMode>('ai_semantic');
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [inputError, setInputError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<ActiveTab>('audit');
  const [activeHighlight, setActiveHighlight] = useState<{
    startOffset: number;
    endOffset: number;
  } | null>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [showEditConfirm, setShowEditConfirm] = useState(false);
  const [importedEmail, setImportedEmail] =
    useState<ImportedEmailPayload | null>(null);
  const [importNeedsReplaceConfirm, setImportNeedsReplaceConfirm] =
    useState(false);
  const didConsumeHashRef = useRef(false);

  useEffect(() => {
    if (didConsumeHashRef.current) return;
    didConsumeHashRef.current = true;

    const imported = consumeBriefFromHash();
    if (!imported) return;

    if (initialLoad.data !== null) {
      setImportedEmail(imported);
      setImportNeedsReplaceConfirm(true);
      return;
    }

    setDraftInput(imported.text);
    setIsEditingSource(true);
    setActiveHighlight(null);
    setInputError(null);
    setImportedEmail(imported);
    setImportNeedsReplaceConfirm(false);
  }, [initialLoad.data]);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      const root = document.documentElement;
      if (theme === 'dark') {
        root.classList.add('dark');
      } else {
        root.classList.remove('dark');
      }
    }
    if (typeof window === 'undefined') return;
    try {
      window.localStorage.setItem('briefready_theme', theme);
    } catch {
      // ignore storage errors
    }
  }, [theme]);

  useEffect(() => {
    // Skip initial hydration write so a failed load never overwrites storage.
    if (doc === initialLoad.data) return;
    const { ok, error } = saveBriefDocument(doc);
    if (!ok && error) {
      setStorageError(error);
    } else if (ok) {
      setStorageError(null);
    }
  }, [doc, initialLoad.data]);

  const runAnalysis = async (rawText: string, modeToUse: AnalysisMode) => {
    const trimmed = rawText.trim();
    if (trimmed.length < 15) {
      setInputError(
        'Please paste at least 15 characters describing the project request.'
      );
      return;
    }
    if (trimmed.length > MAX_INPUT_CHARS) {
      setInputError(
        `Request exceeds ${MAX_INPUT_CHARS.toLocaleString()} characters. Please paste the core request summary.`
      );
      return;
    }

    setInputError(null);
    setActiveHighlight(null);
    setIsAnalyzing(true);

    if (modeToUse === 'local_fallback') {
      const result = runLocalFallback(trimmed, null);
      setDoc(result);
      setIsEditingSource(false);
      setActiveTab('audit');
      setIsAnalyzing(false);
      return;
    }

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'analyze', rawText: trimmed }),
      });

      let json: {
        ok?: boolean;
        data?: RawLLMPayload;
        reason?: string;
      } | null = null;

      try {
        const parsed: unknown = await res.json();
        if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
          json = parsed as {
            ok?: boolean;
            data?: RawLLMPayload;
            reason?: string;
          };
        }
      } catch {
        json = null;
      }

      if (!res.ok || !json?.ok || !json.data) {
        const fallbackReason =
          json?.reason ??
          (!res.ok
            ? `AI proxy returned HTTP ${res.status}.`
            : 'AI endpoint unavailable.');
        setDoc(runLocalFallback(trimmed, fallbackReason));
      } else {
        setDoc(buildDocumentFromLLM(trimmed, json.data));
      }
    } catch {
      setDoc(
        runLocalFallback(trimmed, 'AI proxy (/api/analyze) could not be reached.')
      );
    } finally {
      setIsEditingSource(false);
      setActiveTab('audit');
      setIsAnalyzing(false);
    }
  };

  const handleLoadImportedEmail = () => {
    if (!importedEmail) return;
    setDraftInput(importedEmail.text);
    setIsEditingSource(true);
    setActiveHighlight(null);
    setInputError(null);
    setImportNeedsReplaceConfirm(false);
  };

  const handleAnalyzeImportedEmail = () => {
    if (!importedEmail) return;
    const textToAnalyze = importedEmail.text;
    setDraftInput(textToAnalyze);
    setIsEditingSource(true);
    setImportNeedsReplaceConfirm(false);
    void runAnalysis(textToAnalyze, preferredMode);
  };

  const handleDismissImportedEmail = () => {
    setImportedEmail(null);
    setImportNeedsReplaceConfirm(false);
  };

  const highlightRanges = useMemo<HighlightRange[]>(() => {
    if (!doc) return [];
    const ranges: HighlightRange[] = [];

    for (const item of doc.items) {
      if (
        (item.status === 'Confirmed' || item.status === 'Unclear') &&
        item.startOffset !== null &&
        item.endOffset !== null
      ) {
        ranges.push({
          id: item.id,
          startOffset: item.startOffset,
          endOffset: item.endOffset,
          kind: item.status,
        });
      }
    }
    for (const conflict of doc.conflicts) {
      for (const stmt of conflict.statements) {
        if (stmt.startOffset !== null && stmt.endOffset !== null) {
          ranges.push({
            id: conflict.id,
            startOffset: stmt.startOffset,
            endOffset: stmt.endOffset,
            kind: 'Conflict',
          });
        }
      }
    }
    return ranges;
  }, [doc]);

  const metrics = useMemo(() => {
    if (!doc) return null;
    return {
      confirmed: doc.items.filter((i) => i.status === 'Confirmed').length,
      unclear: doc.items.filter((i) => i.status === 'Unclear').length,
      missing: doc.items.filter((i) => i.status === 'Missing').length,
      conflicts: doc.conflicts.length,
    };
  }, [doc]);

  const handleHighlight = (
    startOffset: number | null,
    endOffset: number | null
  ) => {
    if (!doc) return;
    if (
      startOffset === null ||
      endOffset === null ||
      startOffset < 0 ||
      endOffset <= startOffset ||
      endOffset > doc.meta.sourceText.length
    ) {
      return;
    }
    setActiveHighlight({ startOffset, endOffset });
  };

  const handleUpdateField = (id: string, value: string) => {
    setDoc((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        briefFields: prev.briefFields.map((f) => {
          if (f.id !== id) return f;
          const trimmed = value.trim();
          const isResolved =
            trimmed.length > 0 && trimmed.toLowerCase() !== 'to be confirmed';
          return {
            ...f,
            value,
            isResolved,
            provenance: isResolved ? 'user_provided' : 'source',
            scopeNote: isResolved ? f.scopeNote : null,
          };
        }),
      };
    });
  };

  const handleToggleChecklist = (id: string) => {
    setDoc((prev) =>
      prev
        ? {
            ...prev,
            checklist: prev.checklist.map((c) =>
              c.id === id ? { ...c, completed: !c.completed } : c
            ),
          }
        : prev
    );
  };

  const handleUpdateChecklistText = (id: string, text: string) => {
    setDoc((prev) =>
      prev
        ? {
            ...prev,
            checklist: prev.checklist.map((c) =>
              c.id === id
                ? {
                    ...c,
                    text,
                    provenance:
                      c.provenance === 'scope_change'
                        ? 'scope_change'
                        : 'user_provided',
                  }
                : c
            ),
          }
        : prev
    );
  };

  const handleAddChecklistItem = (text: string, scopeNote?: string) => {
    const trimmed = text.trim();
    if (!trimmed) return;
    const customNote = scopeNote?.trim() || null;
    const fromScopeDiff = Boolean(customNote);

    setDoc((prev) => {
      if (!prev) return prev;

      const normalizedItem = trimmed.toLowerCase();
      const duplicateInChecklist =
        fromScopeDiff &&
        prev.checklist.some(
          (c) =>
            c.provenance === 'scope_change' &&
            c.text.trim().toLowerCase() === normalizedItem
        );

      const nextChecklist: ChecklistItem[] = duplicateInChecklist
        ? prev.checklist
        : [
            ...prev.checklist,
            {
              id: `chk-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
              text: trimmed,
              completed: false,
              isResolved: true,
              provenance: 'scope_change',
              linkedItemId: null,
              scopeNote:
                customNote ?? 'Added manually — not in original request',
            },
          ];

      if (!fromScopeDiff) {
        return { ...prev, checklist: nextChecklist };
      }

      // Sync scope-diff additions into BriefTab ("Features & Scope") with scope_change provenance.
      const nextBriefFields: EditableBriefField[] = prev.briefFields.map(
        (f) => {
          if (f.id !== 'field-features') return f;
          const current = f.value.trim();
          const isPlaceholder =
            !current || current.toLowerCase() === 'to be confirmed';
          const alreadyPresent = current.toLowerCase().includes(normalizedItem);
          const nextValue = isPlaceholder
            ? trimmed
            : alreadyPresent
              ? current
              : `${current}, ${trimmed}`;
          const existingNote = f.scopeNote?.trim();
          const nextScopeNote = existingNote
            ? existingNote.includes(customNote!)
              ? existingNote
              : `${existingNote} • ${customNote}`
            : customNote;

          return {
            ...f,
            value: nextValue,
            isResolved: true,
            provenance: 'scope_change',
            scopeNote: nextScopeNote,
          };
        }
      );

      return {
        ...prev,
        checklist: nextChecklist,
        briefFields: nextBriefFields,
      };
    });
  };

  const handleDeleteChecklistItem = (id: string) => {
    setDoc((prev) =>
      prev
        ? {
            ...prev,
            checklist: prev.checklist.filter((c) => c.id !== id),
          }
        : prev
    );
  };

  const handleToggleQuestion = (id: string) => {
    setDoc((prev) =>
      prev
        ? {
            ...prev,
            questions: prev.questions.map((q) =>
              q.id === id ? { ...q, selected: !q.selected } : q
            ),
          }
        : prev
    );
  };

  const handleUpdateQuestionText = (id: string, text: string) => {
    setDoc((prev) =>
      prev
        ? {
            ...prev,
            questions: prev.questions.map((q) =>
              q.id === id ? { ...q, text } : q
            ),
          }
        : prev
    );
  };

  const handleConfirmEditSource = () => {
    if (doc) setDraftInput(doc.meta.sourceText);
    setIsEditingSource(true);
    setActiveHighlight(null);
    setShowEditConfirm(false);
  };

  const handleConfirmDeleteAll = () => {
    clearBriefDocument();
    setDoc(null);
    setDraftInput('');
    setIsEditingSource(true);
    setActiveHighlight(null);
    setStorageError(null);
    setInputError(null);
    setImportedEmail(null);
    setImportNeedsReplaceConfirm(false);
    setShowDeleteConfirm(false);
  };

  return (
    <div className="relative flex min-h-screen flex-col">
      <AmbientBackground />

      <Header
        mode={doc?.meta.mode ?? null}
        hasData={doc !== null || draftInput.length > 0}
        theme={theme}
        onToggleTheme={() =>
          setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'))
        }
        onRequestDeleteAll={() => setShowDeleteConfirm(true)}
      />

      {storageError && (
        <div
          role="alert"
          className="mx-auto mt-3 w-full max-w-7xl px-4 sm:px-6"
        >
          <div className="rounded-xl border border-amber-300 bg-amber-50 px-4 py-2 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/60 dark:text-amber-200">
            {storageError}
          </div>
        </div>
      )}

      {importedEmail && (
        <div
          role="status"
          className="mx-auto mt-3 w-full max-w-7xl px-4 sm:px-6"
        >
          <div
            className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 text-xs ${
              importNeedsReplaceConfirm
                ? 'border-amber-300 bg-amber-50 text-amber-950 dark:border-amber-500/35 dark:bg-amber-950/50 dark:text-amber-100'
                : 'border-sky-200 bg-sky-50/90 text-sky-950 dark:border-cyan-500/30 dark:bg-cyan-950/35 dark:text-cyan-100'
            }`}
          >
            <div className="flex min-w-0 items-start gap-2.5">
              <Mail
                className="mt-0.5 h-4 w-4 shrink-0 opacity-80"
                aria-hidden="true"
              />
              <div className="min-w-0">
                <span className="font-semibold">
                  {importNeedsReplaceConfirm
                    ? 'Gmail email ready to import: '
                    : 'Imported from Gmail: '}
                </span>
                <span className="font-medium">
                  {importedEmail.subject || '(No subject)'}
                </span>
                {importedEmail.sender && (
                  <span className="opacity-80">
                    {' '}
                    from {importedEmail.sender}
                  </span>
                )}
                {importedEmail.truncated && (
                  <span className="ml-1.5 font-mono text-[11px] opacity-80">
                    (capped at 8,000 chars)
                  </span>
                )}
                {importNeedsReplaceConfirm && (
                  <p className="mt-0.5 text-[11px] opacity-85">
                    Your saved brief is still intact. Load this email into the
                    editor or analyze it now.
                  </p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-2">
              {importNeedsReplaceConfirm && (
                <button
                  type="button"
                  onClick={handleLoadImportedEmail}
                  className="rounded-lg border border-amber-400/80 bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-950 transition hover:bg-amber-100 dark:border-amber-500/40 dark:bg-[#0B131C] dark:text-amber-200 dark:hover:bg-amber-900/40"
                >
                  Load into Editor
                </button>
              )}
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={handleAnalyzeImportedEmail}
                className="rounded-lg bg-[#0F172A] px-2.5 py-1 text-[11px] font-semibold text-white transition hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-cyan-500 dark:text-[#071018] dark:hover:bg-cyan-400"
              >
                {isAnalyzing ? 'Analyzing...' : 'Analyze Now'}
              </button>
              <button
                type="button"
                onClick={handleDismissImportedEmail}
                aria-label="Dismiss Gmail import notice"
                className="rounded-md p-1 opacity-70 transition hover:bg-black/5 hover:opacity-100 dark:hover:bg-white/10"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      )}

      <div className="mx-auto w-full max-w-7xl px-4 pt-6 sm:px-6">
        {!doc ? (
          <div className="mb-1">
            <h2 className="text-2xl font-extrabold tracking-tight text-[#0F172A] sm:text-3xl dark:text-white">
              Turn messy client asks into{' '}
              <span className="bg-gradient-to-r from-[#0369A1] to-[#0D9488] bg-clip-text text-transparent dark:from-cyan-300 dark:to-amber-300">
                verified briefs.
              </span>
            </h2>
            <p className="mt-1 font-mono text-xs tracking-wide text-slate-600 dark:text-slate-300/90">
              SOURCE-QUOTED AUDIT &middot; CONFLICT DETECTION &middot; EDITABLE
              CHECKLIST &amp; CLIENT QUESTIONS
            </p>
          </div>
        ) : (
          metrics && (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
              <div className="rounded-xl border border-emerald-200 bg-white/95 px-4 py-2.5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] backdrop-blur-md dark:border-emerald-500/25 dark:bg-[#0F1A24]/80">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-700 dark:text-emerald-300">
                  Confirmed
                </div>
                <div className="mt-0.5 text-xl font-bold text-[#0F172A] dark:text-white">
                  {metrics.confirmed}
                </div>
              </div>
              <div className="rounded-xl border border-amber-200 bg-white/95 px-4 py-2.5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] backdrop-blur-md dark:border-amber-500/25 dark:bg-[#0F1A24]/80">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-700 dark:text-amber-300">
                  Unclear
                </div>
                <div className="mt-0.5 text-xl font-bold text-[#0F172A] dark:text-white">
                  {metrics.unclear}
                </div>
              </div>
              <div className="rounded-xl border border-slate-200 bg-white/95 px-4 py-2.5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] backdrop-blur-md dark:border-[#2A3B50] dark:bg-[#0F1A24]/80">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-600 dark:text-slate-400">
                  Missing
                </div>
                <div className="mt-0.5 text-xl font-bold text-[#0F172A] dark:text-white">
                  {metrics.missing}
                </div>
              </div>
              <div className="rounded-xl border border-rose-200 bg-white/95 px-4 py-2.5 shadow-[0_2px_10px_-4px_rgba(15,23,42,0.06)] backdrop-blur-md dark:border-rose-500/25 dark:bg-[#0F1A24]/80">
                <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-rose-700 dark:text-rose-300">
                  Conflicts
                </div>
                <div className="mt-0.5 text-xl font-bold text-[#0F172A] dark:text-white">
                  {metrics.conflicts}
                </div>
              </div>
            </div>
          )
        )}
      </div>

      <main className="mx-auto grid w-full max-w-7xl flex-1 grid-cols-1 gap-4 p-4 sm:p-6 lg:grid-cols-2">
        <SourcePanel
          draftInput={draftInput}
          onDraftChange={setDraftInput}
          preferredMode={preferredMode}
          onPreferredModeChange={setPreferredMode}
          isAnalyzing={isAnalyzing}
          inputError={inputError}
          onAnalyze={() => void runAnalysis(draftInput, preferredMode)}
          lockedSourceText={
            isEditingSource || !doc ? null : doc.meta.sourceText
          }
          ranges={highlightRanges}
          activeHighlight={activeHighlight}
          onEditSource={() => setShowEditConfirm(true)}
        />
        <ReviewPanel
          doc={doc}
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onRetryAI={() => {
            if (doc) void runAnalysis(doc.meta.sourceText, 'ai_semantic');
          }}
          isAnalyzing={isAnalyzing}
          onHighlight={handleHighlight}
          onUpdateField={handleUpdateField}
          onToggleChecklist={handleToggleChecklist}
          onUpdateChecklistText={handleUpdateChecklistText}
          onAddChecklistItem={handleAddChecklistItem}
          onDeleteChecklistItem={handleDeleteChecklistItem}
          onToggleQuestion={handleToggleQuestion}
          onUpdateQuestionText={handleUpdateQuestionText}
        />
      </main>

      <ConfirmDialog
        open={showEditConfirm}
        title="Edit source request?"
        description="Re-analyzing the source text will replace the current Audit, Brief, and Checklist with a fresh analysis."
        confirmLabel="Edit Source"
        onConfirm={handleConfirmEditSource}
        onCancel={() => setShowEditConfirm(false)}
      />

      <ConfirmDialog
        open={showDeleteConfirm}
        title="Delete all local data?"
        description="This permanently removes your saved brief draft, edits, and checklist changes from browser storage and resets the workspace."
        confirmLabel="Delete Local Data"
        onConfirm={handleConfirmDeleteAll}
        onCancel={() => setShowDeleteConfirm(false)}
      />
    </div>
  );
}
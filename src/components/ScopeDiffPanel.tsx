import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  Check,
  GitCompareArrows,
  Info,
  Loader2,
  Plus,
  RotateCcw,
  Sparkles,
} from 'lucide-react';

const MAX_INPUT_CHARS = 8000;

interface DiffResult {
  summary?: string;
  added?: { item: string; quoteV2: string }[];
  dropped?: { item: string; quoteV1: string }[];
  changed?: {
    field: string;
    before: string;
    after: string;
    quoteV1: string;
    quoteV2: string;
  }[];
  contradictions?: {
    summary: string;
    quoteV1: string;
    quoteV2: string;
  }[];
}

interface ScopeDiffPanelProps {
  initialV1?: string;
  onAddChecklistItem?: (text: string, scopeNote?: string) => void;
  onDiffCountChange?: (count: number) => void;
}

type DiffSource = 'ai' | 'local' | null;

const STOP_WORDS = new Set([
  'a',
  'an',
  'and',
  'are',
  'as',
  'at',
  'be',
  'but',
  'by',
  'can',
  'for',
  'from',
  'have',
  'has',
  'i',
  'if',
  'in',
  'include',
  'includes',
  'including',
  'into',
  'is',
  'it',
  'its',
  'just',
  'me',
  'my',
  'need',
  'needs',
  'new',
  'of',
  'on',
  'or',
  'our',
  'please',
  'should',
  'so',
  'some',
  'that',
  'the',
  'their',
  'this',
  'to',
  'up',
  'update',
  'updated',
  'us',
  'want',
  'wants',
  'we',
  'will',
  'with',
  'would',
  'you',
  'your',
  'also',
  'actually',
  'instead',
]);

interface SignalRule {
  field: string;
  regex: RegExp;
  groupIndex?: number;
}

const SIGNAL_RULES: SignalRule[] = [
  {
    field: 'Budget',
    regex:
      /(?:budget\s*(?:is|of|:)?\s*)?((?:\$|₹|€|£)\s*\d[\d,]*(?:\.\d+)?(?:\s*[kKmM])?(?:\s*(?:usd|inr|eur|gbp|lakhs?|cr))?\b|\b(?:usd|inr|eur|gbp|rs\.?)\s*\d[\d,]*(?:\.\d+)?(?:\s*[kKmM])?(?:\s*(?:lakhs?|cr))?\b|\b\d[\d,]*(?:\.\d+)?\s*(?:k|m|usd|inr|eur|gbp|dollars?|rupees?|lakhs?)\b(?=\s|$|[.,;]))/i,
    groupIndex: 1,
  },
  {
    field: 'Timeline',
    regex:
      /\b(?:by|before|deadline(?:\s+is|\s*:)?|launch(?:ing)?(?:\s+by|\s+on)?|due(?:\s+by|\s+on)?|within|in)\s+((?:next\s+)?(?:monday|tuesday|wednesday|thursday|friday|saturday|sunday)|end\s+of\s+(?:the\s+)?(?:week|month|year)|(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+\d{1,2}(?:st|nd|rd|th)?(?:,?\s*\d{4})?|\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?|\d+\s*(?:days?|weeks?|months?|hours?))\b/i,
    groupIndex: 1,
  },
  {
    field: 'Pages',
    regex: /\b(\d+\s*[- ]?(?:web\s*)?pages?)\b/i,
    groupIndex: 1,
  },
  {
    field: 'Screens',
    regex: /\b(\d+\s*[- ]?(?:app\s*)?screens?)\b/i,
    groupIndex: 1,
  },
  {
    field: 'Revisions',
    regex: /\b(\d+\s*[- ]?(?:revision\s*rounds?|rounds?\s*of\s*revisions?|revisions?))\b/i,
    groupIndex: 1,
  },
];

interface ContradictionRule {
  summary: string;
  patternA: RegExp;
  patternB: RegExp;
}

const CONTRADICTION_RULES: ContradictionRule[] = [
  {
    summary: 'Static/no-backend scope conflicts with dynamic app features',
    patternA:
      /\b(?:static(?:\s+site|\s+website)?|no\s+backend|without\s+(?:a\s+)?backend|html\s+only|brochure\s+site)\b/i,
    patternB:
      /\b(?:user\s+login|auth(?:entication)?|accounts?|backend|database|db|stripe|razorpay|payments?|checkout|e-?commerce|admin\s+panel|dashboard)\b/i,
  },
  {
    summary: 'Guest/no-login access conflicts with mandatory login',
    patternA:
      /\b(?:guest\s+checkout|no\s+login|without\s+(?:creating\s+an\s+)?account|no\s+accounts?)\b/i,
    patternB:
      /\b(?:mandatory\s+login|login\s+required|must\s+(?:log\s*in|sign\s*in|create\s+an?\s+account)|require(?:d|s)?\s+(?:user\s+)?(?:login|accounts?|sign[\s-]?up))\b/i,
  },
  {
    summary: 'No-code/template platform conflicts with custom-coded build',
    patternA:
      /\b(?:wordpress|webflow|wix|squarespace|shopify\s+theme|no[\s-]?code|template\s+only)\b/i,
    patternB:
      /\b(?:custom[\s-]?coded?|from\s+scratch|react|next\.?js|custom\s+build|no\s+templates?)\b/i,
  },
  {
    summary: 'Fixed revision limit conflicts with unlimited/ongoing changes',
    patternA:
      /\b(?:fixed\s+scope|no\s+(?:extra|additional)\s+revisions?|single\s+revision|one\s+revision)\b/i,
    patternB:
      /\b(?:unlimited\s+revisions?|ongoing\s+changes|as\s+many\s+revisions\s+as\s+needed)\b/i,
  },
  {
    summary: 'Single-language requirement conflicts with multilingual scope',
    patternA: /\b(?:english[\s-]?only|single\s+language|one\s+language)\b/i,
    patternB: /\b(?:multi[\s-]?lingual|bilingual|multiple\s+languages)\b/i,
  },
  {
    summary: 'Original/unique design conflicts with exact copy/clone request',
    patternA: /\b(?:unique\s+design|original\s+design|brand[\s-]?new\s+look)\b/i,
    patternB:
      /\b(?:exact(?:ly)?\s+(?:like|copy|clone)|copy\s+of|clone\s+of|identical\s+to)\b/i,
  },
];

function normalizeForQuoteCheck(value: string): string {
  return value
    .normalize('NFC')
    .replace(/[\u00AD\u200B-\u200D\uFEFF]/g, '')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
}

function isGreetingOnly(normalized: string): boolean {
  return /^(?:hi|hello|hey|dear|good\s+(?:morning|afternoon|evening)|thanks?|thank\s+you|best(?:\s+regards)?|regards|cheers|let\s+me\s+know|please\s+let\s+me\s+know|sent\s+from\s+my\s+(?:iphone|android))[\s,!.]*$/i.test(
    normalized
  );
}

function splitIntoClauses(source: string): string[] {
  const normSource = normalizeForQuoteCheck(source);
  const rawSegments: string[] = [];
  for (const block of source.split(/\r?\n+|;+/)) {
    const sentences = block.match(/[^.!?]+[.!?]*/g);
    if (sentences) {
      rawSegments.push(...sentences);
    } else if (block.trim()) {
      rawSegments.push(block);
    }
  }

  const seen = new Set<string>();
  const clauses: string[] = [];
  for (const seg of rawSegments) {
    const stripped = seg
      .replace(/^[\s\-*•–—]+(?:\d+[.)]\s*)?/, '')
      .replace(/^\d+[.)]\s+/, '')
      .replace(/[.]+$/, '')
      .trim();
    if (stripped.length < 6) continue;
    const norm = normalizeForQuoteCheck(stripped);
    if (!norm || seen.has(norm) || isGreetingOnly(norm)) continue;
    if (!normSource.includes(norm)) continue;
    seen.add(norm);
    clauses.push(stripped);
  }
  return clauses;
}

function tokenizeClause(clause: string): Set<string> {
  const words = normalizeForQuoteCheck(clause)
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter((w) => w.length >= 2 && !STOP_WORDS.has(w));
  return new Set(words);
}

function jaccardSimilarity(a: Set<string>, b: Set<string>): number {
  if (a.size === 0 || b.size === 0) return 0;
  let intersection = 0;
  for (const token of a) {
    if (b.has(token)) intersection += 1;
  }
  const union = a.size + b.size - intersection;
  return union === 0 ? 0 : intersection / union;
}

function makeShortLabel(clause: string): string {
  const cleaned = clause
    .replace(
      /^(?:actually|also|additionally|please(?:\s+also)?|we\s+(?:also\s+)?(?:need|want)(?:\s+to)?|i\s+(?:also\s+)?(?:need|want)(?:\s+to)?|include|add)\s*[,:]?\s*/i,
      ''
    )
    .trim();
  const base = cleaned || clause.trim();
  const capped = base.charAt(0).toUpperCase() + base.slice(1);
  if (capped.length <= 64) return capped;
  const cut = capped.slice(0, 64);
  const lastSpace = cut.lastIndexOf(' ');
  return `${(lastSpace > 30 ? cut.slice(0, lastSpace) : cut).trim()}...`;
}

function findSignal(
  clauses: string[],
  rule: SignalRule
): { value: string; clause: string } | null {
  for (const clause of clauses) {
    const match = clause.match(rule.regex);
    if (!match) continue;
    const rawVal = (match[rule.groupIndex ?? 0] ?? match[0]).trim();
    if (rawVal) {
      return { value: rawVal, clause };
    }
  }
  return null;
}

function runLocalDiffFallback(v1: string, v2: string): DiffResult {
  const normV1 = normalizeForQuoteCheck(v1);
  const normV2 = normalizeForQuoteCheck(v2);

  if (normV1 === normV2) {
    return {
      summary: 'No scope changes detected — Version 1 and Version 2 are identical.',
      added: [],
      dropped: [],
      changed: [],
      contradictions: [],
    };
  }

  const clausesV1 = splitIntoClauses(v1);
  const clausesV2 = splitIntoClauses(v2);

  const usedV1Quotes = new Set<string>();
  const usedV2Quotes = new Set<string>();

  const changed: NonNullable<DiffResult['changed']> = [];
  for (const rule of SIGNAL_RULES) {
    const sig1 = findSignal(clausesV1, rule);
    const sig2 = findSignal(clausesV2, rule);
    if (!sig1 || !sig2) continue;
    if (
      normalizeForQuoteCheck(sig1.value) === normalizeForQuoteCheck(sig2.value)
    ) {
      continue;
    }
    changed.push({
      field: rule.field,
      before: sig1.value,
      after: sig2.value,
      quoteV1: sig1.clause,
      quoteV2: sig2.clause,
    });
    usedV1Quotes.add(normalizeForQuoteCheck(sig1.clause));
    usedV2Quotes.add(normalizeForQuoteCheck(sig2.clause));
  }

  const contradictions: NonNullable<DiffResult['contradictions']> = [];
  for (const rule of CONTRADICTION_RULES) {
    const v1A = clausesV1.find((c) => rule.patternA.test(c));
    const v1B = clausesV1.find((c) => rule.patternB.test(c));
    const v2A = clausesV2.find((c) => rule.patternA.test(c));
    const v2B = clausesV2.find((c) => rule.patternB.test(c));

    if (v1A && v2B && !v1B) {
      contradictions.push({
        summary: rule.summary,
        quoteV1: v1A,
        quoteV2: v2B,
      });
      usedV1Quotes.add(normalizeForQuoteCheck(v1A));
      usedV2Quotes.add(normalizeForQuoteCheck(v2B));
    } else if (v1B && v2A && !v1A) {
      contradictions.push({
        summary: rule.summary,
        quoteV1: v1B,
        quoteV2: v2A,
      });
      usedV1Quotes.add(normalizeForQuoteCheck(v1B));
      usedV2Quotes.add(normalizeForQuoteCheck(v2A));
    }
  }

  const tokensV1 = clausesV1.map((c) => tokenizeClause(c));
  const tokensV2 = clausesV2.map((c) => tokenizeClause(c));

  const added: NonNullable<DiffResult['added']> = [];
  clausesV2.forEach((clause, idx) => {
    const norm = normalizeForQuoteCheck(clause);
    if (usedV2Quotes.has(norm) || normV1.includes(norm)) return;
    const t2 = tokensV2[idx];
    const bestOverlap = tokensV1.reduce(
      (max, t1) => Math.max(max, jaccardSimilarity(t1, t2)),
      0
    );
    if (bestOverlap < 0.45) {
      added.push({ item: makeShortLabel(clause), quoteV2: clause });
    }
  });

  const dropped: NonNullable<DiffResult['dropped']> = [];
  clausesV1.forEach((clause, idx) => {
    const norm = normalizeForQuoteCheck(clause);
    if (usedV1Quotes.has(norm) || normV2.includes(norm)) return;
    const t1 = tokensV1[idx];
    const bestOverlap = tokensV2.reduce(
      (max, t2) => Math.max(max, jaccardSimilarity(t1, t2)),
      0
    );
    if (bestOverlap < 0.45) {
      dropped.push({ item: makeShortLabel(clause), quoteV1: clause });
    }
  });

  const parts: string[] = [];
  if (added.length) parts.push(`${added.length} added`);
  if (dropped.length) parts.push(`${dropped.length} dropped`);
  if (changed.length) parts.push(`${changed.length} changed`);
  if (contradictions.length) parts.push(`${contradictions.length} conflict(s)`);

  const summary =
    parts.length > 0
      ? `Local comparison detected ${parts.join(', ')} anchored to exact quotes.`
      : 'No meaningful scope changes detected between Version 1 and Version 2.';

  return { summary, added, dropped, changed, contradictions };
}

function countTotalChanges(data: DiffResult): number {
  return (
    (data.added?.length ?? 0) +
    (data.dropped?.length ?? 0) +
    (data.changed?.length ?? 0) +
    (data.contradictions?.length ?? 0)
  );
}

export function ScopeDiffPanel({
  initialV1 = '',
  onAddChecklistItem,
  onDiffCountChange,
}: ScopeDiffPanelProps) {
  const [v1, setV1] = useState(initialV1.slice(0, MAX_INPUT_CHARS));
  const [v2, setV2] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState<DiffResult | null>(null);
  const [diffSource, setDiffSource] = useState<DiffSource>(null);
  const [fallbackNotice, setFallbackNotice] = useState<string | null>(null);
  const [addedIndices, setAddedIndices] = useState<Set<number>>(
    () => new Set()
  );

  // Keep callback ref fresh so inline parent handlers never reset panel state.
  const onDiffCountChangeRef = useRef(onDiffCountChange);
  useEffect(() => {
    onDiffCountChangeRef.current = onDiffCountChange;
  }, [onDiffCountChange]);

  // Sync baseline only when the analyzed brief itself changes.
  useEffect(() => {
    setV1(initialV1.slice(0, MAX_INPUT_CHARS));
    setResult(null);
    setDiffSource(null);
    setFallbackNotice(null);
    setError('');
    setAddedIndices(new Set());
    onDiffCountChangeRef.current?.(0);
  }, [initialV1]);

  const v1TrimmedLen = v1.trim().length;
  const v2TrimmedLen = v2.trim().length;
  const canCompare =
    !loading &&
    v1TrimmedLen >= 15 &&
    v2TrimmedLen >= 15 &&
    v1TrimmedLen <= MAX_INPUT_CHARS &&
    v2TrimmedLen <= MAX_INPUT_CHARS;
  const clampedInitialV1 = initialV1.slice(0, MAX_INPUT_CHARS);
  const isV1Modified = Boolean(clampedInitialV1) && v1 !== clampedInitialV1;
  const atCharLimit =
    v1.length >= MAX_INPUT_CHARS || v2.length >= MAX_INPUT_CHARS;

  const counterClass = (len: number) => {
    if (len >= MAX_INPUT_CHARS) {
      return 'text-rose-600 dark:text-rose-400';
    }
    if (len >= MAX_INPUT_CHARS - 500) {
      return 'text-amber-600 dark:text-amber-400';
    }
    return 'text-slate-400 dark:text-slate-500';
  };

  const applyLocalFallback = (reason: string) => {
    const localData = runLocalDiffFallback(v1, v2);
    setResult(localData);
    setDiffSource('local');
    setFallbackNotice(reason);
    onDiffCountChangeRef.current?.(countTotalChanges(localData));
  };

  const runDiff = async () => {
    if (!canCompare) return;
    setError('');
    setFallbackNotice(null);
    setDiffSource(null);
    setLoading(true);
    setResult(null);
    setAddedIndices(new Set());

    try {
      const res = await fetch('/api/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: 'diff',
          previousText: v1,
          rawText: v2,
        }),
      });
      const raw = await res.text();
      let json: {
        ok?: boolean;
        fallback?: boolean;
        data?: DiffResult;
        reason?: string;
        error?: string;
      };
      try {
        json = JSON.parse(raw);
      } catch {
        applyLocalFallback(
          `AI diff endpoint returned an unreadable response (HTTP ${res.status}). Showing Basic Local Diff instead.`
        );
        return;
      }

      if (res.ok && json.ok && json.data) {
        setResult(json.data);
        setDiffSource('ai');
        setFallbackNotice(null);
        onDiffCountChangeRef.current?.(countTotalChanges(json.data));
        return;
      }

      const reason =
        json.reason || json.error || `Scope diff failed (HTTP ${res.status}).`;

      // Surface validation/CORS errors directly; fall back locally for server/provider outages.
      if (
        json.fallback === true ||
        res.status >= 500 ||
        res.status === 404
      ) {
        applyLocalFallback(`${reason} Showing Basic Local Diff instead.`);
        return;
      }

      setError(reason);
      onDiffCountChangeRef.current?.(0);
    } catch {
      applyLocalFallback(
        'AI proxy (/api/analyze) could not be reached. Showing Basic Local Diff instead.'
      );
    } finally {
      setLoading(false);
    }
  };

  const handleAddDeliverable = (
    index: number,
    itemText: string,
    quoteV2: string
  ) => {
    if (!onAddChecklistItem || addedIndices.has(index)) return;
    const scopeNote = `Added from scope diff (v2): “${quoteV2}”`;
    onAddChecklistItem(itemText, scopeNote);
    setAddedIndices((prev) => new Set(prev).add(index));
  };

  const termsCount =
    (result?.changed?.length ?? 0) + (result?.contradictions?.length ?? 0);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
            Semantic Scope Diff (v1 vs v2)
          </h3>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Detects added deliverables, silent drops, term changes, and
            contradictions — anchored to exact quotes.
          </p>
        </div>
        <button
          type="button"
          onClick={runDiff}
          disabled={!canCompare}
          className="inline-flex shrink-0 items-center gap-1.5 rounded-lg bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:opacity-50 dark:bg-cyan-500 dark:text-[#071018] dark:hover:bg-cyan-400"
        >
          {loading ? (
            <>
              <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
              Comparing...
            </>
          ) : (
            <>
              <GitCompareArrows className="h-3.5 w-3.5" aria-hidden="true" />
              Compare Briefs
            </>
          )}
        </button>
      </div>

      <div className="grid gap-3 md:grid-cols-2">
        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="scope-diff-v1"
              className="text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Version 1 — Original Brief
            </label>
            <div className="flex items-center gap-2">
              {isV1Modified && (
                <button
                  type="button"
                  onClick={() => setV1(clampedInitialV1)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-sky-700 transition hover:underline dark:text-cyan-400"
                >
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  Reset to original
                </button>
              )}
              <span
                className={`font-mono text-[11px] tabular-nums ${counterClass(v1.length)}`}
              >
                {v1.length.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()}
              </span>
            </div>
          </div>
          <textarea
            id="scope-diff-v1"
            value={v1}
            maxLength={MAX_INPUT_CHARS}
            onChange={(e) => setV1(e.target.value)}
            placeholder="Paste original client brief..."
            className="h-32 w-full resize-y rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-sm text-slate-900 placeholder-slate-400 transition focus:border-sky-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-[#2A3B50] dark:bg-[#0B131C] dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-cyan-400"
          />
        </div>

        <div className="space-y-1.5">
          <div className="flex items-center justify-between gap-2">
            <label
              htmlFor="scope-diff-v2"
              className="block text-xs font-semibold text-slate-700 dark:text-slate-300"
            >
              Version 2 — Updated Email / Follow-up
            </label>
            <span
              className={`font-mono text-[11px] tabular-nums ${counterClass(v2.length)}`}
            >
              {v2.length.toLocaleString()} / {MAX_INPUT_CHARS.toLocaleString()}
            </span>
          </div>
          <textarea
            id="scope-diff-v2"
            value={v2}
            maxLength={MAX_INPUT_CHARS}
            onChange={(e) => setV2(e.target.value)}
            placeholder="Paste follow-up message or revised brief..."
            className="h-32 w-full resize-y rounded-xl border border-slate-200 bg-[#F8FAFC] p-3 text-sm text-slate-900 placeholder-slate-400 transition focus:border-sky-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-[#2A3B50] dark:bg-[#0B131C] dark:text-slate-100 dark:placeholder-slate-500 dark:focus:border-cyan-400"
          />
        </div>
      </div>

      {!loading && (v1TrimmedLen < 15 || v2TrimmedLen < 15) && (
        <p className="text-[11px] text-slate-500 dark:text-slate-400">
          Enter at least 15 characters in both versions to enable comparison.
        </p>
      )}

      {atCharLimit && (
        <p className="text-[11px] text-amber-700 dark:text-amber-400">
          Character limit reached ({MAX_INPUT_CHARS.toLocaleString()} max per
          version). Trim to the core brief if needed.
        </p>
      )}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800 dark:border-rose-500/40 dark:bg-rose-950/30 dark:text-rose-300"
        >
          <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{error}</span>
        </div>
      )}

      {fallbackNotice && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/90 p-3 text-xs text-amber-900 dark:border-amber-500/35 dark:bg-amber-950/35 dark:text-amber-200"
        >
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          <span>{fallbackNotice}</span>
        </div>
      )}

      {result && (
        <div className="space-y-3">
          {result.summary && (
            <div className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-sky-200/90 bg-sky-50/80 p-3 text-sm text-sky-950 dark:border-cyan-500/30 dark:bg-cyan-950/25 dark:text-cyan-100">
              <span>{result.summary}</span>
              {diffSource && (
                <span
                  className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide ${
                    diffSource === 'ai'
                      ? 'bg-cyan-100 text-cyan-800 dark:bg-cyan-500/20 dark:text-cyan-200'
                      : 'bg-amber-100 text-amber-800 dark:bg-amber-500/20 dark:text-amber-200'
                  }`}
                >
                  {diffSource === 'ai' && (
                    <Sparkles className="h-2.5 w-2.5" aria-hidden="true" />
                  )}
                  {diffSource === 'ai' ? 'AI Semantic Diff' : 'Basic Local Diff'}
                </span>
              )}
            </div>
          )}

          <div className="grid gap-3 md:grid-cols-2">
            <div className="rounded-xl border border-emerald-200/90 bg-emerald-50/70 p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-emerald-500/30 dark:bg-emerald-950/25">
              <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-emerald-800 dark:text-emerald-400">
                Added Deliverables ({result.added?.length ?? 0})
              </h4>
              {result.added?.length ? (
                result.added.map((a, i) => {
                  const isAdded = addedIndices.has(i);
                  return (
                    <div
                      key={`${i}-${a.item}`}
                      className="mb-2.5 border-b border-emerald-200/70 pb-2.5 last:mb-0 last:border-0 last:pb-0 dark:border-emerald-500/15"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                          {a.item}
                        </p>
                        {onAddChecklistItem && (
                          <button
                            type="button"
                            disabled={isAdded}
                            title="Adds to Brief Features & Checklist with scope-change tag"
                            onClick={() =>
                              handleAddDeliverable(i, a.item, a.quoteV2)
                            }
                            className={`inline-flex shrink-0 items-center gap-1 rounded-md border px-2 py-0.5 text-[11px] font-medium transition ${
                              isAdded
                                ? 'border-emerald-300/80 bg-emerald-100 text-emerald-800 dark:border-emerald-500/30 dark:bg-emerald-900/40 dark:text-emerald-300'
                                : 'border-emerald-300 bg-white text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/30 dark:bg-[#0B131C] dark:text-emerald-300 dark:hover:bg-emerald-900/40'
                            }`}
                          >
                            {isAdded ? (
                              <>
                                <Check className="h-3 w-3" aria-hidden="true" />
                                Added
                              </>
                            ) : (
                              <>
                                <Plus className="h-3 w-3" aria-hidden="true" />
                                Add to brief
                              </>
                            )}
                          </button>
                        )}
                      </div>
                      <p className="mt-0.5 text-xs italic text-slate-600 dark:text-slate-400">
                        v2: “{a.quoteV2}”
                      </p>
                    </div>
                  );
                })
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  None detected.
                </p>
              )}
            </div>

            <div className="rounded-xl border border-rose-200/90 bg-rose-50/70 p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-rose-500/30 dark:bg-rose-950/25">
              <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-rose-800 dark:text-rose-400">
                Dropped Requirements ({result.dropped?.length ?? 0})
              </h4>
              {result.dropped?.length ? (
                result.dropped.map((d, i) => (
                  <div
                    key={`${i}-${d.item}`}
                    className="mb-2.5 border-b border-rose-200/70 pb-2.5 last:mb-0 last:border-0 last:pb-0 dark:border-rose-500/15"
                  >
                    <p className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {d.item}
                    </p>
                    <p className="mt-0.5 text-xs italic text-slate-600 dark:text-slate-400">
                      v1: “{d.quoteV1}”
                    </p>
                  </div>
                ))
              ) : (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  None detected.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-xl border border-amber-200/90 bg-amber-50/70 p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-amber-500/30 dark:bg-amber-950/25">
            <h4 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-amber-800 dark:text-amber-400">
              Changed Terms &amp; Contradictions ({termsCount})
            </h4>
            {termsCount === 0 && (
              <p className="text-xs text-slate-500 dark:text-slate-400">
                None detected.
              </p>
            )}
            {result.changed?.map((c, i) => (
              <div
                key={`c-${i}`}
                className="mb-2.5 border-b border-amber-200/70 pb-2.5 last:mb-0 last:border-0 last:pb-0 dark:border-amber-500/15"
              >
                <p className="flex flex-wrap items-center gap-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                  <span>{c.field}:</span>
                  <span className="text-slate-500 line-through dark:text-slate-400">
                    {c.before}
                  </span>
                  <ArrowRight
                    className="h-3.5 w-3.5 text-amber-700 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <span className="text-amber-900 dark:text-amber-300">
                    {c.after}
                  </span>
                </p>
                <p className="mt-0.5 text-xs italic text-slate-600 dark:text-slate-400">
                  v1: “{c.quoteV1}” | v2: “{c.quoteV2}”
                </p>
              </div>
            ))}
            {result.contradictions?.map((x, i) => (
              <div
                key={`x-${i}`}
                className="mb-2.5 border-b border-rose-200/80 pb-2.5 last:mb-0 last:border-0 last:pb-0 dark:border-rose-500/20"
              >
                <p className="text-sm font-medium text-rose-900 dark:text-rose-200">
                  Conflict: {x.summary}
                </p>
                <p className="mt-0.5 text-xs italic text-slate-600 dark:text-slate-400">
                  v1: “{x.quoteV1}” | v2: “{x.quoteV2}”
                </p>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
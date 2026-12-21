import { useEffect, useMemo, useRef } from 'react';
import { Edit3, Loader2, Lock, Play, Sparkles } from 'lucide-react';
import { SAMPLE_REQUESTS } from '../data/placeholderData';
import type { AnalysisMode, HighlightRange } from '../types/brief';

interface SourcePanelProps {
  draftInput: string;
  onDraftChange: (value: string) => void;
  preferredMode: AnalysisMode;
  onPreferredModeChange: (mode: AnalysisMode) => void;
  isAnalyzing: boolean;
  inputError: string | null;
  onAnalyze: () => void;
  lockedSourceText: string | null;
  ranges: HighlightRange[];
  activeHighlight: { startOffset: number; endOffset: number } | null;
  onEditSource: () => void;
}

interface TextSegment {
  text: string;
  kind: 'plain' | 'Confirmed' | 'Unclear' | 'Conflict';
  isActive: boolean;
  start: number;
}

export function SourcePanel({
  draftInput,
  onDraftChange,
  preferredMode,
  onPreferredModeChange,
  isAnalyzing,
  inputError,
  onAnalyze,
  lockedSourceText,
  ranges,
  activeHighlight,
  onEditSource,
}: SourcePanelProps) {
  const activeMarkRef = useRef<HTMLElement>(null);

  useEffect(() => {
    if (activeHighlight && activeMarkRef.current) {
      activeMarkRef.current.scrollIntoView({
        behavior: 'smooth',
        block: 'center',
      });
    }
  }, [activeHighlight]);

  const segments = useMemo<TextSegment[]>(() => {
    if (!lockedSourceText) return [];
    const validRanges = ranges.filter(
      (r) =>
        r.startOffset >= 0 &&
        r.endOffset > r.startOffset &&
        r.endOffset <= lockedSourceText.length
    );
    const priority: Record<HighlightRange['kind'], number> = {
      Conflict: 3,
      Unclear: 2,
      Confirmed: 1,
    };

    const points = new Set<number>([0, lockedSourceText.length]);
    for (const r of validRanges) {
      points.add(r.startOffset);
      points.add(r.endOffset);
    }
    if (
      activeHighlight &&
      activeHighlight.startOffset >= 0 &&
      activeHighlight.endOffset > activeHighlight.startOffset &&
      activeHighlight.endOffset <= lockedSourceText.length
    ) {
      points.add(activeHighlight.startOffset);
      points.add(activeHighlight.endOffset);
    }

    const sorted = Array.from(points).sort((a, b) => a - b);
    const out: TextSegment[] = [];

    for (let i = 0; i < sorted.length - 1; i++) {
      const start = sorted[i];
      const end = sorted[i + 1];
      if (start === end) continue;
      const covering = validRanges.filter(
        (r) => r.startOffset <= start && r.endOffset >= end
      );
      covering.sort((a, b) => priority[b.kind] - priority[a.kind]);

      const isActive = Boolean(
        activeHighlight &&
          activeHighlight.startOffset <= start &&
          activeHighlight.endOffset >= end
      );

      out.push({
        text: lockedSourceText.slice(start, end),
        kind: covering[0]?.kind ?? 'plain',
        isActive,
        start,
      });
    }
    return out;
  }, [lockedSourceText, ranges, activeHighlight]);

  if (lockedSourceText === null) {
    return (
      <section
        aria-label="Paste Project Request"
        className="flex flex-col rounded-2xl border border-slate-200/90 bg-white/95 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.1)] backdrop-blur-md transition-colors duration-300 dark:border-[#243447]/90 dark:bg-[#0F1823]/82 dark:shadow-black/30"
      >
        <div className="flex items-center justify-between border-b border-slate-200/80 px-5 py-3.5 dark:border-[#1E2D3D]">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Paste Project Request
          </h2>
          <span className="font-mono text-[11px] text-slate-500 dark:text-slate-400">
            {draftInput.length} / 8000
          </span>
        </div>

        <div className="flex flex-1 flex-col gap-3.5 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
              <Sparkles className="h-3 w-3 text-sky-600 dark:text-amber-400" aria-hidden="true" />
              Try a sample:
            </span>
            {SAMPLE_REQUESTS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onDraftChange(preset.text)}
                title={preset.description}
                className="rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] font-medium text-slate-700 transition hover:border-sky-400 hover:bg-sky-50 hover:text-sky-800 dark:border-[#2B3E54] dark:bg-[#162332]/90 dark:text-slate-200 dark:hover:border-cyan-400/60 dark:hover:bg-cyan-950/60 dark:hover:text-cyan-300"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <textarea
            value={draftInput}
            onChange={(e) => onDraftChange(e.target.value)}
            placeholder="Paste a raw client email, WhatsApp chat, or project brief here..."
            rows={11}
            aria-label="Project request text"
            className="min-h-[240px] flex-1 resize-y rounded-xl border border-slate-300/80 bg-[#F8FAFC] p-3.5 text-sm leading-6 text-slate-900 placeholder:text-slate-400 transition focus:border-sky-600 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500/20 dark:border-[#26374B] dark:bg-[#09111A]/80 dark:text-slate-100 dark:placeholder:text-slate-500 dark:focus:border-cyan-400 dark:focus:bg-[#0B141E]"
          />

          {inputError && (
            <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
              {inputError}
            </p>
          )}

          <div className="rounded-xl border border-slate-200 bg-slate-50/90 p-3.5 dark:border-[#223244] dark:bg-[#0B131C]/80">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-3 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-900 dark:text-slate-200">
                  <input
                    type="radio"
                    name="analysisMode"
                    checked={preferredMode === 'ai_semantic'}
                    onChange={() => onPreferredModeChange('ai_semantic')}
                    className="accent-sky-600 dark:accent-cyan-500"
                  />
                  AI Semantic Mode
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-slate-600 dark:text-slate-400">
                  <input
                    type="radio"
                    name="analysisMode"
                    checked={preferredMode === 'local_fallback'}
                    onChange={() => onPreferredModeChange('local_fallback')}
                    className="accent-amber-600 dark:accent-amber-500"
                  />
                  Basic Local Mode
                </label>
              </div>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={onAnalyze}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-[#1E293B] disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-sky-500 dark:bg-gradient-to-r dark:from-cyan-500 dark:to-teal-500 dark:text-[#071018] dark:hover:brightness-110"
              >
                {isAnalyzing ? (
                  <>
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    Analyzing...
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                    Analyze Request
                  </>
                )}
              </button>
            </div>
            <p className="mt-2 text-[11px] leading-snug text-slate-500 dark:text-slate-400">
              {preferredMode === 'ai_semantic'
                ? 'Sends only the pasted text to /api/analyze for semantic extraction; falls back locally if unavailable.'
                : 'Runs 100% locally in your browser with zero external requests (pattern, contradiction & vague-word matching).'}
            </p>
          </div>
        </div>
      </section>
    );
  }

  return (
    <section
      aria-label="Original Project Request"
      className="flex flex-col rounded-2xl border border-slate-200/90 bg-white/95 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.1)] backdrop-blur-md transition-colors duration-300 dark:border-[#243447]/90 dark:bg-[#0F1823]/82 dark:shadow-black/30"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-5 py-3.5 dark:border-[#1E2D3D]">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-white">
            Original Request
          </h2>
          <span className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600 dark:border-[#2B3E54] dark:bg-[#172433] dark:text-slate-300">
            <Lock className="h-2.5 w-2.5" aria-hidden="true" />
            Read-only
          </span>
        </div>
        <button
          type="button"
          onClick={onEditSource}
          className="inline-flex items-center gap-1 rounded-lg border border-slate-300/80 bg-white px-2.5 py-1 text-xs font-medium text-slate-700 transition hover:bg-slate-50 dark:border-[#2B3E54] dark:bg-[#152230] dark:text-slate-200 dark:hover:bg-[#1E3044]"
        >
          <Edit3 className="h-3 w-3" aria-hidden="true" />
          Edit &amp; Re-Analyze
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-5">
        <div className="whitespace-pre-wrap text-sm leading-7 text-slate-800 dark:text-slate-200">
          {segments.map((seg, idx) => {
            if (seg.kind === 'plain' && !seg.isActive) {
              return <span key={`${seg.start}-${idx}`}>{seg.text}</span>;
            }
            const underline =
              seg.kind === 'Conflict'
                ? 'decoration-rose-600 bg-rose-100/90 text-slate-950 dark:bg-[#4A1725]/85 dark:text-rose-100 dark:decoration-rose-400'
                : seg.kind === 'Unclear'
                  ? 'decoration-amber-600 bg-amber-100/90 text-slate-950 dark:bg-[#422C0B]/85 dark:text-amber-100 dark:decoration-amber-400'
                  : seg.kind === 'Confirmed'
                    ? 'decoration-emerald-600 bg-emerald-100/85 text-slate-950 dark:bg-[#0D3A2A]/85 dark:text-emerald-100 dark:decoration-emerald-400'
                    : 'bg-sky-100 text-slate-950 decoration-sky-600 dark:bg-cyan-900/50 dark:text-white dark:decoration-cyan-400';
            const activeRing = seg.isActive
              ? 'ring-2 ring-slate-900 dark:ring-cyan-400'
              : '';

            return (
              <mark
                key={`${seg.start}-${idx}`}
                ref={seg.isActive ? activeMarkRef : null}
                className={`rounded-sm px-0.5 underline decoration-2 underline-offset-2 transition-colors ${underline} ${activeRing}`}
              >
                {seg.text}
              </mark>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 border-t border-slate-200/80 px-5 py-2.5 text-[11px] font-medium text-slate-500 dark:border-[#1E2D3D] dark:text-slate-400">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-emerald-500 dark:bg-emerald-400" />
          Confirmed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-amber-500 dark:bg-amber-400" />
          Unclear
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-rose-500 dark:bg-rose-400" />
          Conflict
        </span>
        <span className="ml-auto font-mono">
          {lockedSourceText.length} chars
        </span>
      </div>
    </section>
  );
}
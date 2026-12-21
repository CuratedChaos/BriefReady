import { useEffect, useMemo, useRef } from 'react';
import { Edit3, Lock, Play, Loader2 } from 'lucide-react';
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
  /** When non-null, displays immutable annotated view */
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

  // Input Mode (Paste Request)
  if (lockedSourceText === null) {
    return (
      <section
        aria-label="Paste Project Request"
        className="flex flex-col rounded-xl border border-[#DAE0E9] bg-white shadow-sm"
      >
        <div className="flex items-center justify-between border-b border-[#E8ECF1] px-4 py-3">
          <h2 className="text-sm font-semibold text-[#172B4D]">
            Paste Project Request
          </h2>
          <span className="text-xs text-[#667085]">
            {draftInput.length} / 8000 chars
          </span>
        </div>

        <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-[11px] font-medium text-[#667085]">
              Try a sample:
            </span>
            {SAMPLE_REQUESTS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => onDraftChange(preset.text)}
                title={preset.description}
                className="rounded-full border border-[#DAE0E9] bg-[#F6F8FB] px-2.5 py-1 text-[11px] font-medium text-[#172B4D] hover:border-[#3976A8] hover:bg-[#EBF3FA]"
              >
                {preset.label}
              </button>
            ))}
          </div>

          <textarea
            value={draftInput}
            onChange={(e) => onDraftChange(e.target.value)}
            placeholder="Paste a client email, chat message, or project note here..."
            rows={10}
            aria-label="Project request text"
            className="min-h-[220px] flex-1 resize-y rounded-lg border border-[#DAE0E9] bg-[#F6F8FB] p-3 text-sm leading-6 text-[#172B4D] placeholder:text-[#667085] focus:border-[#3976A8] focus:bg-white focus:outline-none focus:ring-1 focus:ring-[#3976A8]"
          />

          {inputError && (
            <p role="alert" className="text-xs font-medium text-[#A52A3E]">
              {inputError}
            </p>
          )}

          <div className="rounded-lg border border-[#E8ECF1] bg-[#F6F8FB] p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs">
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[#172B4D]">
                  <input
                    type="radio"
                    name="analysisMode"
                    checked={preferredMode === 'ai_semantic'}
                    onChange={() => onPreferredModeChange('ai_semantic')}
                    className="accent-[#3976A8]"
                  />
                  AI Semantic Mode
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 font-medium text-[#344054]">
                  <input
                    type="radio"
                    name="analysisMode"
                    checked={preferredMode === 'local_fallback'}
                    onChange={() => onPreferredModeChange('local_fallback')}
                    className="accent-[#3A8C87]"
                  />
                  Basic Local Mode
                </label>
              </div>
              <button
                type="button"
                disabled={isAnalyzing}
                onClick={onAnalyze}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#172B4D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#10203A] disabled:cursor-not-allowed disabled:opacity-60 focus:outline-none focus:ring-2 focus:ring-[#3976A8]"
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
            <p className="mt-2 text-[11px] leading-snug text-[#667085]">
              {preferredMode === 'ai_semantic'
                ? 'In AI Semantic Mode, only the text above is sent through /api/analyze to an external LLM provider (falls back locally if unavailable).'
                : 'Basic Local Mode runs 100% in your browser with zero network calls. It extracts explicit keywords, dates, and vague terms only.'}
            </p>
          </div>
        </div>
      </section>
    );
  }

  // Immutable Annotated Review Mode
  return (
    <section
      aria-label="Original Project Request"
      className="flex flex-col rounded-xl border border-[#DAE0E9] bg-white shadow-sm"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E8ECF1] px-4 py-3">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-[#172B4D]">
            Original Request
          </h2>
          <span className="inline-flex items-center gap-1 rounded bg-[#F1F5F9] px-1.5 py-0.5 text-[11px] font-medium text-[#475467]">
            <Lock className="h-3 w-3" aria-hidden="true" />
            Read-only
          </span>
        </div>
        <button
          type="button"
          onClick={onEditSource}
          className="inline-flex items-center gap-1 rounded-md border border-[#DAE0E9] bg-white px-2.5 py-1 text-xs font-medium text-[#172B4D] hover:bg-[#F6F8FB]"
        >
          <Edit3 className="h-3 w-3" aria-hidden="true" />
          Edit Source &amp; Re-Analyze
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-4 sm:p-5">
        <div className="whitespace-pre-wrap text-sm leading-7 text-[#172B4D]">
          {segments.map((seg, idx) => {
            if (seg.kind === 'plain' && !seg.isActive) {
              return <span key={`${seg.start}-${idx}`}>{seg.text}</span>;
            }
            const underline =
              seg.kind === 'Conflict'
                ? 'decoration-[#A52A3E] bg-[#FDF0F2]'
                : seg.kind === 'Unclear'
                  ? 'decoration-[#C27803] bg-[#FEF7E6]'
                  : 'decoration-[#15704A] bg-[#ECFAF3]';
            const activeRing = seg.isActive ? 'ring-2 ring-[#172B4D]' : '';

            return (
              <mark
                key={`${seg.start}-${idx}`}
                ref={seg.isActive ? activeMarkRef : null}
                className={`rounded-sm px-0.5 text-[#172B4D] underline decoration-2 underline-offset-2 transition-colors ${underline} ${activeRing}`}
              >
                {seg.text}
              </mark>
            );
          })}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-4 border-t border-[#E8ECF1] px-4 py-2.5 text-[11px] text-[#667085]">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#15704A]" />
          Confirmed
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#C27803]" />
          Unclear
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2 w-2 rounded-full bg-[#A52A3E]" />
          Conflict
        </span>
        <span className="ml-auto">{lockedSourceText.length} chars</span>
      </div>
    </section>
  );
}
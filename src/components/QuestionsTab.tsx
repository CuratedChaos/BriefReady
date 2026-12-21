import { useState } from 'react';
import { Check, Copy } from 'lucide-react';
import type { ClientQuestion, QuestionPriority } from '../types/brief';
import { PriorityBadge } from './Badges';

interface QuestionsTabProps {
  questions: ClientQuestion[];
  onToggleQuestion: (id: string) => void;
  onUpdateQuestionText: (id: string, text: string) => void;
}

const PRIORITY_ORDER: Record<QuestionPriority, number> = {
  Conflict: 0,
  Blocker: 1,
  Clarifier: 2,
};

export function QuestionsTab({
  questions,
  onToggleQuestion,
  onUpdateQuestionText,
}: QuestionsTabProps) {
  const [copied, setCopied] = useState(false);

  const sorted = [...questions].sort(
    (a, b) => PRIORITY_ORDER[a.priority] - PRIORITY_ORDER[b.priority]
  );
  const selectedCount = sorted.filter((q) => q.selected).length;

  const handleCopy = async () => {
    const selected = sorted.filter((q) => q.selected);
    const body = selected.map((q, i) => `${i + 1}. ${q.text}`).join('\n');
    const message = `Hi! Before we get started, could you clarify a few quick details?\n\n${body}`;
    try {
      await navigator.clipboard.writeText(message);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard unavailable
    }
  };

  if (sorted.length === 0) {
    return (
      <div className="rounded-xl border border-[#A6E0C4] bg-[#ECFAF3] p-5 text-center text-sm text-[#15704A] dark:border-emerald-500/30 dark:bg-emerald-950/40 dark:text-emerald-300">
        No major gaps or conflicts detected—the brief looks ready to confirm!
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          <span className="font-mono font-medium text-slate-800 dark:text-slate-200">
            {selectedCount}
          </span>{' '}
          of {questions.length} selected (Conflicts &rarr; Blockers &rarr;
          Clarifiers)
        </p>
        <button
          type="button"
          disabled={selectedCount === 0}
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#172B4D] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-[#10203A] disabled:cursor-not-allowed disabled:opacity-40 dark:bg-cyan-500 dark:text-[#071018] dark:hover:bg-cyan-400"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5" />
              Copied Questions
            </>
          ) : (
            <>
              <Copy className="h-3.5 w-3.5" />
              Copy Selected
            </>
          )}
        </button>
      </div>

      <div className="space-y-2.5">
        {sorted.map((q) => (
          <div
            key={q.id}
            className={`rounded-xl border p-3 transition ${
              q.selected
                ? 'border-slate-200 bg-white/90 dark:border-[#243447] dark:bg-[#121D2A]/85'
                : 'border-slate-200/70 bg-slate-50/70 opacity-65 dark:border-[#1E2B3A] dark:bg-[#0D1621]/65'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <input
                type="checkbox"
                checked={q.selected}
                onChange={() => onToggleQuestion(q.id)}
                aria-label={`Include question: ${q.text}`}
                className="mt-1 h-4 w-4 accent-cyan-500"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <PriorityBadge priority={q.priority} />
                <textarea
                  rows={2}
                  value={q.text}
                  onChange={(e) => onUpdateQuestionText(q.id, e.target.value)}
                  aria-label="Edit client question"
                  className="w-full resize-y rounded-lg border border-slate-200 bg-slate-50/70 px-2.5 py-1.5 text-sm text-slate-900 focus:border-cyan-500 focus:bg-white focus:outline-none focus:ring-1 focus:ring-cyan-500 dark:border-[#2A3B50] dark:bg-[#0B131C] dark:text-slate-100 dark:focus:border-cyan-400"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
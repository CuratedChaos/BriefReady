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
      <div className="rounded-lg border border-[#A6E0C4] bg-[#ECFAF3] p-5 text-center text-sm text-[#15704A]">
        No major gaps or conflicts detected—the brief looks ready to confirm!
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[#667085]">
          {selectedCount} of {questions.length} selected (Conflicts &rarr;
          Blockers &rarr; Clarifiers)
        </p>
        <button
          type="button"
          disabled={selectedCount === 0}
          onClick={handleCopy}
          className="inline-flex items-center gap-1.5 rounded-lg bg-[#172B4D] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#10203A] disabled:cursor-not-allowed disabled:opacity-40"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#A6E0C4]" />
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
            className={`rounded-lg border p-3 transition-colors ${
              q.selected
                ? 'border-[#DAE0E9] bg-white'
                : 'border-[#E8ECF1] bg-[#F6F8FB] opacity-75'
            }`}
          >
            <div className="flex items-start gap-2.5">
              <input
                type="checkbox"
                checked={q.selected}
                onChange={() => onToggleQuestion(q.id)}
                aria-label={`Include question: ${q.text}`}
                className="mt-1 h-4 w-4 accent-[#172B4D]"
              />
              <div className="min-w-0 flex-1 space-y-1.5">
                <PriorityBadge priority={q.priority} />
                <textarea
                  rows={2}
                  value={q.text}
                  onChange={(e) => onUpdateQuestionText(q.id, e.target.value)}
                  aria-label="Edit client question"
                  className="w-full resize-y rounded-md border border-[#DAE0E9] px-2.5 py-1.5 text-sm text-[#172B4D] focus:border-[#3976A8] focus:outline-none focus:ring-1 focus:ring-[#3976A8]"
                />
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
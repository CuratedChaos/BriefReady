import {
  ClipboardCheck,
  FileText,
  MessageSquare,
  RotateCcw,
} from 'lucide-react';
import type { ActiveTab, BriefDocument } from '../types/brief';
import { AuditTab } from './AuditTab';
import { BriefTab } from './BriefTab';
import { QuestionsTab } from './QuestionsTab';

interface ReviewPanelProps {
  doc: BriefDocument | null;
  activeTab: ActiveTab;
  onTabChange: (tab: ActiveTab) => void;
  onRetryAI: () => void;
  isAnalyzing: boolean;
  onHighlight: (startOffset: number | null, endOffset: number | null) => void;
  onUpdateField: (id: string, value: string) => void;
  onToggleChecklist: (id: string) => void;
  onUpdateChecklistText: (id: string, text: string) => void;
  onAddChecklistItem: (text: string) => void;
  onDeleteChecklistItem: (id: string) => void;
  onToggleQuestion: (id: string) => void;
  onUpdateQuestionText: (id: string, text: string) => void;
}

const TABS: {
  id: ActiveTab;
  label: string;
  Icon: typeof ClipboardCheck;
}[] = [
  { id: 'audit', label: 'Audit', Icon: ClipboardCheck },
  { id: 'brief', label: 'Brief & Checklist', Icon: FileText },
  { id: 'questions', label: 'Client Questions', Icon: MessageSquare },
];

export function ReviewPanel({
  doc,
  activeTab,
  onTabChange,
  onRetryAI,
  isAnalyzing,
  onHighlight,
  onUpdateField,
  onToggleChecklist,
  onUpdateChecklistText,
  onAddChecklistItem,
  onDeleteChecklistItem,
  onToggleQuestion,
  onUpdateQuestionText,
}: ReviewPanelProps) {
  if (!doc) {
    return (
      <section
        aria-label="Brief Review Workspace"
        className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white/85 p-10 text-center shadow-[0_8px_30px_-12px_rgba(15,23,42,0.08)] backdrop-blur-md transition-colors duration-300 dark:border-[#2B3E54] dark:bg-[#0F1823]/72 dark:shadow-black/30"
      >
        <div className="flex h-12 w-12 items-center justify-center rounded-2xl border border-sky-200 bg-sky-50 text-sky-700 dark:border-cyan-400/25 dark:bg-cyan-950/60 dark:text-cyan-400">
          <ClipboardCheck className="h-6 w-6" aria-hidden="true" />
        </div>
        <h2 className="mt-4 text-base font-semibold text-slate-900 dark:text-white">
          Ready to audit a project request
        </h2>
        <p className="mt-1.5 max-w-sm text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          Paste a client email or chat message on the left — or click a sample
          preset — then hit{' '}
          <strong className="text-slate-900 dark:text-slate-200">
            Analyze Request
          </strong>{' '}
          to separate confirmed facts, vague wording, conflicts, and client
          questions.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="Brief Review Workspace"
      className="flex flex-col rounded-2xl border border-slate-200/90 bg-white/95 shadow-[0_8px_30px_-12px_rgba(15,23,42,0.1)] backdrop-blur-md transition-colors duration-300 dark:border-[#243447]/90 dark:bg-[#0F1823]/82 dark:shadow-black/30"
    >
      <div
        role="tablist"
        aria-label="Review sections"
        className="flex overflow-x-auto border-b border-slate-200/80 px-2 pt-2 dark:border-[#1E2D3D]"
      >
        {TABS.map(({ id, label, Icon }) => {
          const isSelected = activeTab === id;
          return (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={isSelected}
              onClick={() => onTabChange(id)}
              className={`inline-flex shrink-0 items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-sm font-medium transition ${
                isSelected
                  ? 'border-sky-600 text-slate-950 dark:border-cyan-400 dark:text-cyan-300'
                  : 'border-transparent text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>

      {doc.meta.mode === 'local_fallback' && doc.meta.fallbackReason && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-[11px] text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/45 dark:text-amber-200">
          <span>
            <strong>Basic Local Mode:</strong> {doc.meta.fallbackReason}{' '}
            Rule-based checks active; add Vercel LLM keys for AI Semantic Mode.
          </span>
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={onRetryAI}
            className="inline-flex items-center gap-1 rounded-md border border-amber-300 bg-white px-2 py-0.5 font-semibold text-amber-900 transition hover:bg-amber-100 disabled:opacity-50 dark:border-amber-400/30 dark:bg-[#231807] dark:text-amber-300 dark:hover:bg-amber-900/50"
          >
            <RotateCcw className="h-3 w-3" aria-hidden="true" />
            Retry AI
          </button>
        </div>
      )}

      <div className="flex-1 overflow-y-auto p-4 sm:p-5">
        {activeTab === 'audit' && (
          <AuditTab
            items={doc.items}
            conflicts={doc.conflicts}
            onHighlight={onHighlight}
          />
        )}
        {activeTab === 'brief' && (
          <BriefTab
            briefFields={doc.briefFields}
            checklist={doc.checklist}
            onUpdateField={onUpdateField}
            onToggleChecklist={onToggleChecklist}
            onUpdateChecklistText={onUpdateChecklistText}
            onAddChecklistItem={onAddChecklistItem}
            onDeleteChecklistItem={onDeleteChecklistItem}
          />
        )}
        {activeTab === 'questions' && (
          <QuestionsTab
            questions={doc.questions}
            onToggleQuestion={onToggleQuestion}
            onUpdateQuestionText={onUpdateQuestionText}
          />
        )}
      </div>
    </section>
  );
}
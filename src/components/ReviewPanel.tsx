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
        className="flex flex-col items-center justify-center rounded-xl border border-dashed border-[#DAE0E9] bg-white p-8 text-center shadow-sm"
      >
        <ClipboardCheck
          className="h-10 w-10 text-[#3976A8]/60"
          aria-hidden="true"
        />
        <h2 className="mt-3 text-base font-semibold text-[#172B4D]">
          Ready to review a project request
        </h2>
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-[#667085]">
          Paste a raw email or chat message on the left—or click a sample
          preset—then click <strong>Analyze Request</strong> to separate
          confirmed requirements, unclear wording, missing decisions, and
          prioritized client questions.
        </p>
      </section>
    );
  }

  return (
    <section
      aria-label="Brief Review Workspace"
      className="flex flex-col rounded-xl border border-[#DAE0E9] bg-white shadow-sm"
    >
      <div
        role="tablist"
        aria-label="Review sections"
        className="flex border-b border-[#E8ECF1] px-2 pt-2"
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
              className={`inline-flex items-center gap-1.5 border-b-2 px-3.5 py-2.5 text-sm font-medium transition-colors ${
                isSelected
                  ? 'border-[#172B4D] text-[#172B4D]'
                  : 'border-transparent text-[#667085] hover:text-[#172B4D]'
              }`}
            >
              <Icon className="h-4 w-4" aria-hidden="true" />
              {label}
            </button>
          );
        })}
      </div>

      {doc.meta.mode === 'local_fallback' && doc.meta.fallbackReason && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#F0CE84] bg-[#FEF7E6] px-4 py-2 text-[11px] text-[#945C0A]">
          <span>
            <strong>Basic Local Fallback:</strong> {doc.meta.fallbackReason}{' '}
            Rule-based checks only; nuanced context may be missed.
          </span>
          <button
            type="button"
            disabled={isAnalyzing}
            onClick={onRetryAI}
            className="inline-flex items-center gap-1 rounded border border-[#945C0A]/30 bg-white px-2 py-0.5 font-medium text-[#945C0A] hover:bg-[#FFFDF5] disabled:opacity-50"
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
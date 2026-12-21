import {
  CheckCircle2,
  AlertTriangle,
  HelpCircle,
  ShieldAlert,
  Sparkles,
  FileText,
  User,
  GitBranch,
} from 'lucide-react';
import type {
  ConfidenceLevel,
  ItemStatus,
  ProvenanceType,
  QuestionPriority,
} from '../types/brief';

export function StatusBadge({ status }: { status: ItemStatus }) {
  const styles: Record<ItemStatus, string> = {
    Confirmed: 'bg-[#ECFAF3] text-[#15704A] border-[#A6E0C4]',
    Unclear: 'bg-[#FEF7E6] text-[#945C0A] border-[#F0CE84]',
    Missing: 'bg-[#F1F5F9] text-[#475467] border-[#CBD5E1]',
  };
  const Icon =
    status === 'Confirmed'
      ? CheckCircle2
      : status === 'Unclear'
        ? AlertTriangle
        : HelpCircle;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${styles[status]}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {status}
    </span>
  );
}

export function ConfidenceBadge({ level }: { level: ConfidenceLevel }) {
  const styles: Record<ConfidenceLevel, string> = {
    High: 'bg-[#EBF3FA] text-[#172B4D] border-[#C6DCF0]',
    Medium: 'bg-[#EAF5F4] text-[#286662] border-[#B6DFDC]',
    Low: 'bg-[#FDF0F2] text-[#A52A3E] border-[#ECB4BD]',
  };

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2 py-0.5 text-xs font-medium ${styles[level]}`}
      title="Classification reliability (independent of requirement status)"
    >
      Confidence: {level}
    </span>
  );
}

export function ProvenanceBadge({ type }: { type: ProvenanceType }) {
  const config: Record<
    ProvenanceType,
    { label: string; className: string; Icon: typeof FileText }
  > = {
    source: {
      label: 'Source',
      className: 'bg-[#F1F5F9] text-[#475467] border-[#DAE0E9]',
      Icon: FileText,
    },
    ai_suggestion: {
      label: 'AI Suggestion',
      className: 'bg-[#EBF3FA] text-[#3976A8] border-[#C6DCF0]',
      Icon: Sparkles,
    },
    user_provided: {
      label: 'User Provided',
      className: 'bg-[#EAF5F4] text-[#3A8C87] border-[#B6DFDC]',
      Icon: User,
    },
    scope_change: {
      label: 'Scope Change',
      className: 'bg-[#FEF7E6] text-[#945C0A] border-[#F0CE84]',
      Icon: GitBranch,
    },
  };
  const { label, className, Icon } = config[type];

  return (
    <span
      className={`inline-flex items-center gap-1 rounded border px-1.5 py-0.5 text-[11px] font-medium ${className}`}
    >
      <Icon className="h-3 w-3" aria-hidden="true" />
      {label}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: QuestionPriority }) {
  const styles: Record<QuestionPriority, string> = {
    Conflict: 'bg-[#FDF0F2] text-[#A52A3E] border-[#ECB4BD]',
    Blocker: 'bg-[#FEF7E6] text-[#945C0A] border-[#F0CE84]',
    Clarifier: 'bg-[#F1F5F9] text-[#475467] border-[#DAE0E9]',
  };

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs font-semibold ${styles[priority]}`}
    >
      {priority === 'Conflict' && (
        <ShieldAlert className="h-3 w-3" aria-hidden="true" />
      )}
      {priority}
    </span>
  );
}
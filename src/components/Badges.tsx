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
    Confirmed:
      'bg-emerald-50 text-emerald-800 border-emerald-200 dark:bg-[#0D3024]/90 dark:text-[#6EE7B7] dark:border-[#1D5E45]',
    Unclear:
      'bg-amber-50 text-amber-800 border-amber-300/80 dark:bg-[#3A270B]/90 dark:text-[#FCD34D] dark:border-[#6E4912]',
    Missing:
      'bg-slate-100 text-slate-700 border-slate-300 dark:bg-[#1E2A38]/90 dark:text-[#CBD5E1] dark:border-[#334458]',
  };
  const Icon =
    status === 'Confirmed'
      ? CheckCircle2
      : status === 'Unclear'
        ? AlertTriangle
        : HelpCircle;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${styles[status]}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      {status}
    </span>
  );
}

export function ConfidenceBadge({ level }: { level: ConfidenceLevel }) {
  const styles: Record<ConfidenceLevel, string> = {
    High: 'bg-sky-50 text-sky-900 border-sky-200 dark:bg-[#10283D]/90 dark:text-[#7DD3FC] dark:border-[#1F4A6E]',
    Medium:
      'bg-teal-50 text-teal-900 border-teal-200 dark:bg-[#112D32]/90 dark:text-[#67E8F9] dark:border-[#1F535C]',
    Low: 'bg-rose-50 text-rose-800 border-rose-200 dark:bg-[#3B151F]/90 dark:text-[#FDA4AF] dark:border-[#6E2638]',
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
      className:
        'bg-slate-100 text-slate-700 border-slate-200 dark:bg-[#1B2634] dark:text-[#9BB0C5] dark:border-[#2C3D52]',
      Icon: FileText,
    },
    ai_suggestion: {
      label: 'AI Suggestion',
      className:
        'bg-sky-50 text-sky-800 border-sky-200 dark:bg-[#12263C] dark:text-[#7DD3FC] dark:border-[#1F4A6E]',
      Icon: Sparkles,
    },
    user_provided: {
      label: 'User Provided',
      className:
        'bg-teal-50 text-teal-800 border-teal-200 dark:bg-[#102B2D] dark:text-[#5EEAD4] dark:border-[#1D4E52]',
      Icon: User,
    },
    scope_change: {
      label: 'Scope Change',
      className:
        'bg-amber-50 text-amber-800 border-amber-300/80 dark:bg-[#38250A] dark:text-[#FCD34D] dark:border-[#694613]',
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
    Conflict:
      'bg-rose-50 text-rose-800 border-rose-300/80 dark:bg-[#3B151F]/90 dark:text-[#FDA4AF] dark:border-[#6E2638]',
    Blocker:
      'bg-amber-50 text-amber-800 border-amber-300/80 dark:bg-[#38250A]/90 dark:text-[#FCD34D] dark:border-[#694613]',
    Clarifier:
      'bg-slate-100 text-slate-700 border-slate-300/80 dark:bg-[#1B2634] dark:text-[#9BB0C5] dark:border-[#2C3D52]',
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
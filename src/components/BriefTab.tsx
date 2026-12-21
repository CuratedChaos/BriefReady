import { useState } from 'react';
import type { FormEvent } from 'react';
import { Check, Copy, Download, Plus, Trash2 } from 'lucide-react';
import type { ChecklistItem, EditableBriefField } from '../types/brief';
import { ProvenanceBadge } from './Badges';

interface BriefTabProps {
  briefFields: EditableBriefField[];
  checklist: ChecklistItem[];
  onUpdateField: (id: string, value: string) => void;
  onToggleChecklist: (id: string) => void;
  onUpdateChecklistText: (id: string, text: string) => void;
  onAddChecklistItem: (text: string) => void;
  onDeleteChecklistItem: (id: string) => void;
}

export function BriefTab({
  briefFields,
  checklist,
  onUpdateField,
  onToggleChecklist,
  onUpdateChecklistText,
  onAddChecklistItem,
  onDeleteChecklistItem,
}: BriefTabProps) {
  const [newItem, setNewItem] = useState('');
  const [copied, setCopied] = useState(false);

  const resolvedCount = briefFields.filter((f) => f.isResolved).length;
  const totalFields = briefFields.length || 1;
  const readinessPct = Math.round((resolvedCount / totalFields) * 100);

  const buildMarkdown = () => {
    const lines = [
      '# Project Brief',
      '',
      ...briefFields.map(
        (f) => `**${f.label}:** ${f.value.trim() || 'To be confirmed'}`
      ),
      '',
      '## Deliverables Checklist',
      ...checklist.map((c) => `- [${c.completed ? 'x' : ' '}] ${c.text}`),
    ];
    return lines.join('\n');
  };

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newItem.trim();
    if (!trimmed) return;
    onAddChecklistItem(trimmed);
    setNewItem('');
  };

  const handleCopyMarkdown = async () => {
    try {
      await navigator.clipboard.writeText(buildMarkdown());
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  const handleDownloadMarkdown = () => {
    const blob = new Blob([buildMarkdown()], {
      type: 'text/markdown;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'briefready-project-brief.md';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 dark:border-[#243447] dark:bg-[#0B131C]/80">
        <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            Brief Readiness:{' '}
            <span className="font-mono text-sky-700 dark:text-cyan-400">
              {resolvedCount}/{briefFields.length}
            </span>{' '}
            sections confirmed
          </span>
          <span className="font-mono text-[11px] font-semibold text-slate-700 dark:text-slate-300">
            {readinessPct}%
          </span>
        </div>
        <div className="mt-2 h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-[#1E2D3D]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 via-sky-500 to-emerald-500 transition-all duration-300"
            style={{ width: `${readinessPct}%` }}
          />
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Edits never mutate the original source text.
        </p>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/80 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 dark:border-[#2A3B50] dark:bg-[#152230] dark:text-slate-200 dark:hover:bg-[#1D2F42]"
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export .md
          </button>
          <button
            type="button"
            onClick={handleCopyMarkdown}
            className="inline-flex items-center gap-1.5 rounded-lg bg-[#0F172A] px-3 py-1.5 text-xs font-semibold text-white shadow-xs transition hover:bg-[#1E293B] dark:bg-cyan-500 dark:text-[#071018] dark:hover:bg-cyan-400"
          >
            {copied ? (
              <>
                <Check className="h-3.5 w-3.5" />
                Copied Brief
              </>
            ) : (
              <>
                <Copy className="h-3.5 w-3.5" />
                Copy Markdown
              </>
            )}
          </button>
        </div>
      </div>

      <div className="space-y-3">
        {briefFields.map((field) => (
          <div
            key={field.id}
            className="rounded-xl border border-slate-200/90 bg-white p-3 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-[#243447] dark:bg-[#121D2A]/85"
          >
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor={field.id}
                className="text-xs font-semibold text-slate-900 dark:text-slate-100"
              >
                {field.label}
              </label>
              <div className="flex items-center gap-1.5">
                {!field.isResolved && (
                  <span className="rounded border border-amber-300/80 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/50 dark:text-amber-300">
                    To be confirmed
                  </span>
                )}
                <ProvenanceBadge type={field.provenance} />
              </div>
            </div>
            <textarea
              id={field.id}
              rows={2}
              value={field.value}
              onChange={(e) => onUpdateField(field.id, e.target.value)}
              className="w-full resize-y rounded-lg border border-slate-200 bg-[#F8FAFC] px-2.5 py-1.5 text-sm text-slate-900 transition focus:border-sky-600 focus:bg-white focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-[#2A3B50] dark:bg-[#0B131C] dark:text-slate-100 dark:focus:border-cyan-400"
            />
            {field.scopeNote && (
              <p className="mt-1 text-[11px] font-medium text-amber-800 dark:text-amber-300">
                {field.scopeNote}
              </p>
            )}
          </div>
        ))}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-slate-900 dark:text-white">
          Deliverables Checklist
        </h3>
        <div className="space-y-2">
          {checklist.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-2 rounded-xl border border-slate-200/90 bg-white p-2.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-[#243447] dark:bg-[#121D2A]/85"
            >
              <input
                type="checkbox"
                checked={item.completed}
                onChange={() => onToggleChecklist(item.id)}
                aria-label={`Mark "${item.text}" complete`}
                className="mt-1 h-4 w-4 accent-sky-600 dark:accent-cyan-500"
              />
              <div className="min-w-0 flex-1">
                <input
                  type="text"
                  value={item.text}
                  onChange={(e) => onUpdateChecklistText(item.id, e.target.value)}
                  aria-label="Edit checklist item"
                  className={`w-full bg-transparent text-sm focus:outline-none ${
                    item.completed
                      ? 'text-slate-400 line-through dark:text-slate-500'
                      : 'text-slate-900 dark:text-slate-100'
                  }`}
                />
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {!item.isResolved && (
                    <span className="rounded border border-amber-300/80 bg-amber-50 px-1.5 py-0.5 text-[11px] font-medium text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/50 dark:text-amber-300">
                      To be confirmed
                    </span>
                  )}
                  <ProvenanceBadge type={item.provenance} />
                  {item.scopeNote && (
                    <span className="text-[11px] font-medium text-amber-800 dark:text-amber-300">
                      {item.scopeNote}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDeleteChecklistItem(item.id)}
                aria-label={`Delete "${item.text}"`}
                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-rose-600 dark:hover:bg-[#1E2E42] dark:hover:text-rose-400"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          ))}
        </div>

        <form onSubmit={handleAdd} className="mt-3 flex gap-2">
          <input
            type="text"
            value={newItem}
            onChange={(e) => setNewItem(e.target.value)}
            placeholder="Add a deliverable or checklist item..."
            className="flex-1 rounded-xl border border-slate-300/80 bg-white px-3 py-2 text-sm text-slate-900 focus:border-sky-600 focus:outline-none focus:ring-1 focus:ring-sky-500 dark:border-[#2A3B50] dark:bg-[#0B131C] dark:text-slate-100 dark:focus:border-cyan-400"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-xl bg-[#0F172A] px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-[#1E293B] dark:bg-cyan-500 dark:text-[#071018] dark:hover:bg-cyan-400"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </button>
        </form>
      </div>
    </div>
  );
}
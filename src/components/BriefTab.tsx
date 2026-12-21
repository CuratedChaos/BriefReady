import { useState } from 'react';
import type { FormEvent } from 'react';
import { Check, Copy, Plus, Trash2 } from 'lucide-react';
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

  const handleAdd = (e: FormEvent) => {
    e.preventDefault();
    const trimmed = newItem.trim();
    if (!trimmed) return;
    onAddChecklistItem(trimmed);
    setNewItem('');
  };

  const handleCopyMarkdown = async () => {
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
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard API unavailable
    }
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-xs text-[#667085]">
          Edits here never modify the immutable original request.
        </p>
        <button
          type="button"
          onClick={handleCopyMarkdown}
          className="inline-flex items-center gap-1.5 rounded-lg border border-[#DAE0E9] bg-white px-3 py-1.5 text-xs font-medium text-[#172B4D] hover:bg-[#F6F8FB]"
        >
          {copied ? (
            <>
              <Check className="h-3.5 w-3.5 text-[#15704A]" />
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

      <div className="space-y-3">
        {briefFields.map((field) => (
          <div
            key={field.id}
            className="rounded-lg border border-[#DAE0E9] bg-white p-3"
          >
            <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
              <label
                htmlFor={field.id}
                className="text-xs font-semibold text-[#172B4D]"
              >
                {field.label}
              </label>
              <div className="flex items-center gap-1.5">
                {!field.isResolved && (
                  <span className="rounded border border-[#F0CE84] bg-[#FEF7E6] px-1.5 py-0.5 text-[11px] font-medium text-[#945C0A]">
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
              className="w-full resize-y rounded-md border border-[#DAE0E9] px-2.5 py-1.5 text-sm text-[#172B4D] focus:border-[#3976A8] focus:outline-none focus:ring-1 focus:ring-[#3976A8]"
            />
            {field.scopeNote && (
              <p className="mt-1 text-[11px] text-[#945C0A]">{field.scopeNote}</p>
            )}
          </div>
        ))}
      </div>

      <div>
        <h3 className="mb-2 text-sm font-semibold text-[#172B4D]">
          Deliverables Checklist
        </h3>
        <div className="space-y-2">
          {checklist.map((item) => (
            <div
              key={item.id}
              className="flex items-start gap-2 rounded-lg border border-[#DAE0E9] bg-white p-2.5"
            >
              <input
                type="checkbox"
                checked={item.completed}
                onChange={() => onToggleChecklist(item.id)}
                aria-label={`Mark "${item.text}" complete`}
                className="mt-1 h-4 w-4 accent-[#172B4D]"
              />
              <div className="min-w-0 flex-1">
                <input
                  type="text"
                  value={item.text}
                  onChange={(e) => onUpdateChecklistText(item.id, e.target.value)}
                  aria-label="Edit checklist item"
                  className={`w-full bg-transparent text-sm focus:outline-none ${
                    item.completed ? 'text-[#667085] line-through' : 'text-[#172B4D]'
                  }`}
                />
                <div className="mt-1 flex flex-wrap items-center gap-1.5">
                  {!item.isResolved && (
                    <span className="rounded border border-[#F0CE84] bg-[#FEF7E6] px-1.5 py-0.5 text-[11px] font-medium text-[#945C0A]">
                      To be confirmed
                    </span>
                  )}
                  <ProvenanceBadge type={item.provenance} />
                  {item.scopeNote && (
                    <span className="text-[11px] text-[#945C0A]">
                      {item.scopeNote}
                    </span>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => onDeleteChecklistItem(item.id)}
                aria-label={`Delete "${item.text}"`}
                className="rounded p-1 text-[#667085] hover:bg-[#F6F8FB] hover:text-[#A52A3E]"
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
            className="flex-1 rounded-lg border border-[#DAE0E9] bg-white px-3 py-1.5 text-sm text-[#172B4D] focus:border-[#3976A8] focus:outline-none focus:ring-1 focus:ring-[#3976A8]"
          />
          <button
            type="submit"
            className="inline-flex items-center gap-1 rounded-lg bg-[#172B4D] px-3 py-1.5 text-xs font-medium text-white hover:bg-[#10203A]"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
            Add
          </button>
        </form>
      </div>
    </div>
  );
}
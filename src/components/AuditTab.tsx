import { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import type { BriefItem, Conflict, ItemStatus } from '../types/brief';
import { ConfidenceBadge, StatusBadge } from './Badges';

interface AuditTabProps {
  items: BriefItem[];
  conflicts: Conflict[];
  onHighlight: (startOffset: number | null, endOffset: number | null) => void;
}

export function AuditTab({ items, conflicts, onHighlight }: AuditTabProps) {
  const [filter, setFilter] = useState<'All' | 'Conflicts' | ItemStatus>('All');

  const counts = {
    Confirmed: items.filter((i) => i.status === 'Confirmed').length,
    Unclear: items.filter((i) => i.status === 'Unclear').length,
    Missing: items.filter((i) => i.status === 'Missing').length,
    Conflicts: conflicts.length,
  };

  const filteredItems =
    filter === 'All'
      ? items
      : filter === 'Conflicts'
        ? []
        : items.filter((i) => i.status === filter);

  const showConflicts = filter === 'All' || filter === 'Conflicts';

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        {(['All', 'Conflicts', 'Confirmed', 'Unclear', 'Missing'] as const).map(
          (key) => {
            const count =
              key === 'All' ? items.length + conflicts.length : counts[key];
            const active = filter === key;
            return (
              <button
                key={key}
                type="button"
                onClick={() => setFilter(key)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  active
                    ? 'border-[#172B4D] bg-[#172B4D] text-white'
                    : 'border-[#DAE0E9] bg-white text-[#344054] hover:bg-[#F6F8FB]'
                }`}
              >
                {key} ({count})
              </button>
            );
          }
        )}
      </div>

      {showConflicts && conflicts.length > 0 && (
        <div className="space-y-2">
          {conflicts.map((conflict) => (
            <div
              key={conflict.id}
              className="rounded-lg border border-[#ECB4BD] bg-[#FDF0F2] p-3.5"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-[#A52A3E]">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                Conflict &middot; {conflict.category}
              </div>
              <p className="mt-1 text-sm text-[#172B4D]">{conflict.summary}</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {conflict.statements.map((stmt, idx) => {
                  const hasOffsets =
                    stmt.startOffset !== null && stmt.endOffset !== null;
                  return (
                    <button
                      key={`${conflict.id}-${idx}`}
                      type="button"
                      disabled={!hasOffsets}
                      onClick={() => onHighlight(stmt.startOffset, stmt.endOffset)}
                      className={`rounded border px-2 py-1 text-xs ${
                        hasOffsets
                          ? 'border-[#ECB4BD] bg-white text-[#A52A3E] hover:bg-[#FADEE3]'
                          : 'cursor-default border-[#DAE0E9] bg-[#F1F5F9] text-[#667085]'
                      }`}
                    >
                      &ldquo;{stmt.quote ?? 'Unresolved statement'}&rdquo;
                    </button>
                  );
                })}
              </div>
            </div>
          ))}
        </div>
      )}

      {filteredItems.length === 0 && (!showConflicts || conflicts.length === 0) && (
        <p className="rounded-lg border border-[#E8ECF1] bg-[#F6F8FB] p-4 text-center text-xs text-[#667085]">
          No items match this filter.
        </p>
      )}

      <div className="space-y-2.5">
        {filteredItems.map((item) => {
          const canHighlight =
            item.startOffset !== null && item.endOffset !== null;
          return (
            <article
              key={item.id}
              className="rounded-lg border border-[#DAE0E9] bg-white p-3.5 transition-colors hover:border-[#3976A8]/50"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={item.status} />
                  <span className="text-xs font-medium text-[#667085]">
                    {item.category}
                  </span>
                </div>
                <ConfidenceBadge level={item.confidence} />
              </div>

              <h3 className="mt-2 text-sm font-semibold text-[#172B4D]">
                {item.label}
              </h3>

              {item.quote !== null && canHighlight ? (
                <button
                  type="button"
                  onClick={() => onHighlight(item.startOffset, item.endOffset)}
                  className="mt-2 block w-full rounded border border-[#DAE0E9] bg-[#F6F8FB] px-2.5 py-1.5 text-left text-xs text-[#172B4D] hover:border-[#3976A8] hover:bg-[#EBF3FA]"
                >
                  &ldquo;{item.quote}&rdquo;
                </button>
              ) : (
                <p className="mt-2 text-xs italic text-[#667085]">
                  No direct quote in source
                </p>
              )}

              <p className="mt-2 text-xs text-[#344054]">{item.reason}</p>
            </article>
          );
        })}
      </div>
    </div>
  );
}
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
                className={`rounded-full border px-3 py-1 text-xs font-semibold transition ${
                  active
                    ? 'border-[#0F172A] bg-[#0F172A] text-white dark:border-cyan-400 dark:bg-cyan-500/20 dark:text-cyan-300'
                    : 'border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-[#27384C] dark:bg-[#131F2C]/80 dark:text-slate-300 dark:hover:bg-[#1B2B3D]'
                }`}
              >
                {key} ({count})
              </button>
            );
          }
        )}
      </div>

      {showConflicts && conflicts.length > 0 && (
        <div className="space-y-2.5">
          {conflicts.map((conflict) => (
            <div
              key={conflict.id}
              className="rounded-xl border border-rose-200 bg-rose-50/90 p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] dark:border-rose-500/40 dark:bg-rose-950/35"
            >
              <div className="flex items-center gap-2 text-xs font-semibold text-rose-800 dark:text-rose-300">
                <ShieldAlert className="h-4 w-4" aria-hidden="true" />
                Conflict &middot; {conflict.category}
              </div>
              <p className="mt-1 text-sm font-medium text-slate-900 dark:text-slate-100">
                {conflict.summary}
              </p>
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
                      className={`rounded-lg border px-2.5 py-1 text-left text-xs transition ${
                        hasOffsets
                          ? 'border-rose-300 bg-white text-rose-900 hover:bg-rose-100 dark:border-rose-500/40 dark:bg-[#231018] dark:text-rose-200 dark:hover:bg-rose-900/50'
                          : 'cursor-default border-slate-200 bg-slate-100 text-slate-500 dark:border-[#2B3E54] dark:bg-[#162231] dark:text-slate-400'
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

      {filteredItems.length === 0 &&
        (!showConflicts || conflicts.length === 0) && (
          <p className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-center text-xs text-slate-500 dark:border-[#243447] dark:bg-[#101B27]/80 dark:text-slate-400">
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
              className="rounded-xl border border-slate-200/90 bg-white p-3.5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] transition hover:border-sky-300 dark:border-[#243447] dark:bg-[#121D2A]/85 dark:hover:border-cyan-400/40"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusBadge status={item.status} />
                  <span className="font-mono text-[11px] font-medium text-slate-500 dark:text-slate-400">
                    {item.category}
                  </span>
                </div>
                <ConfidenceBadge level={item.confidence} />
              </div>

              <h3 className="mt-2 text-sm font-semibold text-slate-900 dark:text-white">
                {item.label}
              </h3>

              {item.quote !== null && canHighlight ? (
                <button
                  type="button"
                  onClick={() => onHighlight(item.startOffset, item.endOffset)}
                  className="mt-2 block w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-left text-xs text-slate-800 transition hover:border-sky-300 hover:bg-sky-50 dark:border-[#2A3B50] dark:bg-[#0B131C] dark:text-slate-200 dark:hover:border-cyan-400/50 dark:hover:bg-cyan-950/40"
                >
                  &ldquo;{item.quote}&rdquo;
                </button>
              ) : (
                <p className="mt-2 text-xs italic text-slate-400 dark:text-slate-500">
                  No direct quote in source
                </p>
              )}

              <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                {item.reason}
              </p>
            </article>
          );
        })}
      </div>
    </div>
  );
}
import { useState } from 'react';
import { Cpu, FileCheck2, Info, Trash2, WifiOff } from 'lucide-react';
import type { AnalysisMode } from '../types/brief';

interface HeaderProps {
  mode: AnalysisMode | null;
  hasData: boolean;
  onRequestDeleteAll: () => void;
}

export function Header({ mode, hasData, onRequestDeleteAll }: HeaderProps) {
  const [showPrivacy, setShowPrivacy] = useState(false);

  return (
    <header className="sticky top-0 z-20 border-b border-[#DAE0E9] bg-white">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
        <div className="flex items-center gap-3">
          <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#172B4D] text-white">
            <FileCheck2 className="h-5 w-5" aria-hidden="true" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="text-lg font-bold tracking-tight text-[#172B4D]">
                BriefReady
              </h1>
              {mode === 'ai_semantic' && (
                <span className="inline-flex items-center gap-1 rounded-full border border-[#C6DCF0] bg-[#EBF3FA] px-2.5 py-0.5 text-[11px] font-medium text-[#172B4D]">
                  <Cpu className="h-3 w-3 text-[#3976A8]" aria-hidden="true" />
                  AI Semantic Mode
                </span>
              )}
              {mode === 'local_fallback' && (
                <span
                  className="inline-flex items-center gap-1 rounded-full border border-[#F0CE84] bg-[#FEF7E6] px-2.5 py-0.5 text-[11px] font-medium text-[#945C0A]"
                  title="Extracts explicit keywords, dates, and vague terms locally; may miss nuanced context."
                >
                  <WifiOff className="h-3 w-3" aria-hidden="true" />
                  Basic Local Fallback
                </span>
              )}
            </div>
            <p className="text-xs text-[#667085]">
              No Evidence, No Fact &middot; Project brief review workspace
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setShowPrivacy((prev) => !prev)}
            aria-expanded={showPrivacy}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#DAE0E9] bg-white px-3 py-1.5 text-xs font-medium text-[#344054] hover:bg-[#F6F8FB] focus:outline-none focus:ring-2 focus:ring-[#3976A8]"
          >
            <Info className="h-3.5 w-3.5" aria-hidden="true" />
            Privacy Info
          </button>
          <button
            type="button"
            disabled={!hasData}
            onClick={onRequestDeleteAll}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#ECB4BD] bg-[#FDF0F2] px-3 py-1.5 text-xs font-medium text-[#A52A3E] hover:bg-[#FADEE3] disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-[#A52A3E]"
          >
            <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
            Delete All Local Data
          </button>
        </div>
      </div>

      {showPrivacy && (
        <div className="border-t border-[#E8ECF1] bg-[#F6F8FB] px-4 py-2.5 text-xs text-[#344054] sm:px-6">
          <div className="mx-auto max-w-7xl leading-relaxed">
            <strong>Privacy &amp; Data Handling:</strong> Drafts are stored only
            in your browser&apos;s{' '}
            <code className="rounded bg-[#E8ECF1] px-1 py-0.5">localStorage</code>
            . In <strong>AI Semantic Mode</strong>, only the text you paste is
            sent through our stateless proxy (<code>/api/analyze</code>) to an
            external LLM provider. BriefReady does not store requests on its own
            server; external provider retention follows that provider&apos;s
            data policy. Choose <strong>Basic Local Mode</strong> if you do not
            want text sent externally.
          </div>
        </div>
      )}
    </header>
  );
}
import { useState } from 'react';
import {
  Cpu,
  Info,
  Moon,
  Puzzle,
  Sun,
  Trash2,
  WifiOff,
} from 'lucide-react';
import type { AnalysisMode } from '../types/brief';
import { ExtensionInstallModal } from './ExtensionInstallModal';

interface HeaderProps {
  mode: AnalysisMode | null;
  hasData: boolean;
  theme: 'dark' | 'light';
  onToggleTheme: () => void;
  onRequestDeleteAll: () => void;
}

export function Header({
  mode,
  hasData,
  theme,
  onToggleTheme,
  onRequestDeleteAll,
}: HeaderProps) {
  const [showPrivacy, setShowPrivacy] = useState(false);
  const [showExtensionModal, setShowExtensionModal] = useState(false);

  return (
    <>
      <header className="sticky top-0 z-20 border-b border-slate-200/90 bg-white/90 shadow-[0_1px_3px_rgba(15,23,42,0.04)] backdrop-blur-md transition-colors duration-300 dark:border-[#1E2D3D]/90 dark:bg-[#0B1219]/75 dark:shadow-none">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-300/80 bg-[#030D1B] shadow-sm dark:border-cyan-400/30">
              <img
                src="/logo-mark.png"
                alt="BriefReady logo"
                className="h-full w-full object-cover"
              />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-mono text-lg font-bold tracking-tight text-[#0F172A] dark:text-cyan-400">
                  BriefReady
                  <span className="text-sky-600 dark:text-slate-300">.</span>
                  <span className="animate-cursor text-indigo-600 dark:text-purple-400">
                    _
                  </span>
                </h1>
                {mode === 'ai_semantic' && (
                  <span className="inline-flex items-center gap-1 rounded-full border border-sky-200 bg-sky-50 px-2.5 py-0.5 text-[11px] font-semibold text-sky-800 dark:border-cyan-400/30 dark:bg-cyan-950/60 dark:text-cyan-300">
                    <Cpu className="h-3 w-3" aria-hidden="true" />
                    AI Semantic Mode
                  </span>
                )}
                {mode === 'local_fallback' && (
                  <span
                    className="inline-flex items-center gap-1 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 text-[11px] font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/50 dark:text-amber-300"
                    title="Extracts explicit facts, contradictions, deferred items & vague wording locally."
                  >
                    <WifiOff className="h-3 w-3" aria-hidden="true" />
                    Basic Local Mode
                  </span>
                )}
              </div>
              <p className="font-mono text-[10px] font-medium tracking-wide text-slate-500 dark:text-slate-400">
                NO EVIDENCE, NO FACT &middot; BRIEF REVIEW WORKSPACE
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setShowExtensionModal(true)}
              aria-haspopup="dialog"
              aria-expanded={showExtensionModal}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-900 shadow-xs transition hover:border-amber-400 hover:bg-amber-100 focus:outline-none focus:ring-2 focus:ring-amber-400 dark:border-amber-500/40 dark:bg-amber-950/40 dark:text-amber-300 dark:shadow-none dark:hover:border-amber-400/70 dark:hover:bg-amber-900/50"
            >
              <Puzzle className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Gmail Extension</span>
              <span className="sm:hidden">Extension</span>
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={
                theme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
              }
              title={
                theme === 'dark'
                  ? 'Switch to light mode'
                  : 'Switch to dark mode'
              }
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300/80 bg-white text-slate-700 shadow-xs transition hover:border-sky-500 hover:text-sky-700 focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-[#243447] dark:bg-[#131F2C]/90 dark:text-amber-300 dark:shadow-none dark:hover:border-amber-400/50 dark:hover:text-amber-200"
            >
              {theme === 'dark' ? (
                <Sun className="h-4 w-4" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4" aria-hidden="true" />
              )}
            </button>

            <button
              type="button"
              onClick={() => setShowPrivacy((prev) => !prev)}
              aria-expanded={showPrivacy}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300/80 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 shadow-xs transition hover:bg-slate-50 focus:outline-none focus:ring-2 focus:ring-sky-500 dark:border-[#243447] dark:bg-[#131F2C]/90 dark:text-slate-200 dark:shadow-none dark:hover:bg-[#1B2B3D]"
            >
              <Info className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Privacy</span>
            </button>

            <button
              type="button"
              disabled={!hasData}
              onClick={onRequestDeleteAll}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-1.5 text-xs font-semibold text-rose-700 transition hover:bg-rose-100 disabled:cursor-not-allowed disabled:opacity-40 focus:outline-none focus:ring-2 focus:ring-rose-400 dark:border-rose-500/30 dark:bg-rose-950/40 dark:text-rose-300 dark:hover:bg-rose-900/50"
            >
              <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span className="hidden sm:inline">Delete Local Data</span>
            </button>
          </div>
        </div>

        {showPrivacy && (
          <div className="border-t border-slate-200 bg-slate-50 px-4 py-2.5 text-xs text-slate-700 sm:px-6 dark:border-[#1E2D3D] dark:bg-[#0D1722]/95 dark:text-slate-300">
            <div className="mx-auto max-w-7xl leading-relaxed">
              <strong className="text-slate-900 dark:text-white">
                Privacy &amp; Data Handling:
              </strong>{' '}
              Drafts stay only in your browser&apos;s{' '}
              <code className="rounded bg-slate-200 px-1 py-0.5 font-mono text-[11px] dark:bg-[#1B2B3D]">
                localStorage
              </code>
              . In <strong>AI Semantic Mode</strong>, only the text you paste is
              sent through our stateless proxy (
              <code className="font-mono text-[11px]">/api/analyze</code>) to an
              external LLM provider. Nothing is saved on our server. Pick{' '}
              <strong>Basic Local Mode</strong> if you prefer 100% browser-only
              analysis.
            </div>
          </div>
        )}
      </header>

      <ExtensionInstallModal
        isOpen={showExtensionModal}
        onClose={() => setShowExtensionModal(false)}
      />
    </>
  );
}
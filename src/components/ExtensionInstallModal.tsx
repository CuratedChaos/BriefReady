import { useEffect, useState } from 'react';

const ZIP_URL = '/downloads/briefready-extension.zip';
const ZIP_NAME = 'briefready-extension.zip';

interface ExtensionInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ExtensionInstallModal({ isOpen, onClose }: ExtensionInstallModalProps) {
  const [browser, setBrowser] = useState<'chrome' | 'edge'>('chrome');
  const [copied, setCopied] = useState(false);

  const extensionsUrl = browser === 'chrome' ? 'chrome://extensions' : 'edge://extensions';

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(extensionsUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ext-modal-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl dark:border-slate-700/80 dark:bg-slate-900 dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="mb-1 inline-flex items-center gap-2 rounded-full bg-amber-500/10 px-2.5 py-0.5 text-xs font-medium text-amber-700 dark:text-amber-400">
              <span className="h-1.5 w-1.5 rounded-full bg-amber-500" />
              Gmail Extension · Developer Mode
            </div>
            <h2 id="ext-modal-title" className="text-lg font-semibold tracking-tight">
              Install BriefReady for Gmail
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-400">
              Send client emails straight into your BriefReady workspace in 30 seconds.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
              <path d="M18 6L6 18M6 6l12 12" />
            </svg>
          </button>
        </div>

        <a
          href={ZIP_URL}
          download={ZIP_NAME}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:ring-offset-2 dark:focus:ring-offset-slate-900"
        >
          <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
            <polyline points="7 10 12 15 17 10" />
            <line x1="12" y1="15" x2="12" y2="3" />
          </svg>
          Download {ZIP_NAME}
        </a>

        <div className="mt-5 flex gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
          {(['chrome', 'edge'] as const).map((b) => (
            <button
              key={b}
              type="button"
              onClick={() => {
                setBrowser(b);
                setCopied(false);
              }}
              className={`flex-1 rounded-md py-1.5 text-xs font-medium capitalize transition ${
                browser === b
                  ? 'bg-white text-slate-900 shadow-sm dark:bg-slate-700 dark:text-white'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
              }`}
            >
              {b === 'chrome' ? 'Google Chrome' : 'Microsoft Edge'}
            </button>
          ))}
        </div>

        <ol className="mt-4 space-y-3 text-sm text-slate-700 dark:text-slate-300">
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-900 dark:bg-slate-800 dark:text-slate-100">
              1
            </span>
            <span>
              <strong>Unzip</strong> <code className="rounded bg-slate-100 px-1 py-0.5 text-xs dark:bg-slate-800">{ZIP_NAME}</code> (Windows: right-click → <em>Extract All</em>; macOS: double-click).
            </span>
          </li>

          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-900 dark:bg-slate-800 dark:text-slate-100">
              2
            </span>
            <div className="flex-1">
              <span>Open a new tab and paste:</span>
              <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-slate-700 dark:bg-slate-950">
                <code className="flex-1 font-mono text-xs">{extensionsUrl}</code>
                <button
                  type="button"
                  onClick={handleCopyUrl}
                  className="rounded px-2 py-0.5 text-xs font-medium text-amber-700 transition hover:bg-amber-500/10 dark:text-amber-400"
                >
                  {copied ? 'Copied!' : 'Copy'}
                </button>
              </div>
            </div>
          </li>

          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-900 dark:bg-slate-800 dark:text-slate-100">
              3
            </span>
            <span>
              Turn on the <strong>Developer mode</strong> toggle.
            </span>
          </li>

          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-slate-200 text-xs font-semibold text-slate-900 dark:bg-slate-800 dark:text-slate-100">
              4
            </span>
            <span>
              Click <strong>Load unpacked</strong> and select the extracted folder that directly contains{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 text-xs dark:bg-slate-800">manifest.json</code>{' '}
              (do not pick the <code>.zip</code> file).
            </span>
          </li>
        </ol>

        <p className="mt-5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
          Open Gmail and refresh the tab once after loading. Keep the unzipped folder on disk while using the extension.
        </p>
      </div>
    </div>
  );
}
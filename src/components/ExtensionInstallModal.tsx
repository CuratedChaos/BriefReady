import { useEffect, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Puzzle,
  ShieldCheck,
  X,
} from 'lucide-react';

const ZIP_URL = '/downloads/briefready-extension.zip';
const ZIP_NAME = 'briefready-extension.zip';

interface ExtensionInstallModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function ExtensionInstallModal({
  isOpen,
  onClose,
}: ExtensionInstallModalProps) {
  const [browser, setBrowser] = useState<'chrome' | 'edge'>('chrome');
  const [copied, setCopied] = useState(false);

  const extensionsUrl =
    browser === 'chrome' ? 'chrome://extensions' : 'edge://extensions';
  const devToggleLocation =
    browser === 'chrome' ? 'top-right corner' : 'left sidebar';

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);

    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(extensionsUrl);
      setCopied(true);
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = extensionsUrl;
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(textarea);
      setCopied(ok);
    }
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-labelledby="ext-modal-title"
      onClick={onClose}
    >
      <div
        className="my-auto max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-2xl border border-slate-200 bg-white p-6 text-slate-900 shadow-2xl dark:border-[#243447] dark:bg-[#0F1A24] dark:text-slate-100"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="mb-1.5 inline-flex items-center gap-1.5 rounded-full border border-amber-300 bg-amber-50 px-2.5 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wide text-amber-800 dark:border-amber-500/35 dark:bg-amber-950/50 dark:text-amber-300">
              <Puzzle className="h-3 w-3" aria-hidden="true" />
              Manifest V3 &middot; Zero OAuth
            </div>
            <h2
              id="ext-modal-title"
              className="text-lg font-bold tracking-tight text-[#0F172A] dark:text-white"
            >
              Download &amp; Add the BriefReady Gmail Extension
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Send the currently open Gmail email straight into BriefReady in
              one click—no Gmail API, no OAuth, and no background inbox access.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close install guide"
            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-slate-100 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-sky-500 dark:text-slate-400 dark:hover:bg-[#1B2B3D] dark:hover:text-white"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/60 p-4 dark:border-amber-500/25 dark:bg-amber-950/20">
          <a
            href={ZIP_URL}
            download={ZIP_NAME}
            className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 shadow-xs transition hover:bg-amber-400 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:ring-offset-2 dark:focus:ring-offset-[#0F1A24]"
          >
            <Download className="h-4 w-4" aria-hidden="true" />
            Download {ZIP_NAME}
          </a>
          <p className="mt-2 text-center font-mono text-[11px] text-slate-600 dark:text-slate-400">
            Step 1 of 6 &middot; Direct download served from this site (takes ~1 sec)
          </p>
        </div>

        <div className="mt-5">
          <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500 dark:text-slate-400">
            Choose your browser
          </div>
          <div className="flex gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 dark:border-[#243447] dark:bg-[#0B1219]">
            {(['chrome', 'edge'] as const).map((b) => (
              <button
                key={b}
                type="button"
                onClick={() => {
                  setBrowser(b);
                  setCopied(false);
                }}
                className={`flex-1 rounded-md py-1.5 text-xs font-semibold transition ${
                  browser === b
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-[#1B2B3D] dark:text-cyan-300'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                }`}
              >
                {b === 'chrome' ? 'Google Chrome' : 'Microsoft Edge'}
              </button>
            ))}
          </div>
        </div>

        <ol className="mt-4 space-y-3 text-xs leading-relaxed text-slate-700 dark:text-slate-300">
          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-slate-100 font-mono text-[11px] font-bold text-slate-800 dark:border-[#2A3B50] dark:bg-[#131F2C] dark:text-cyan-300">
              1
            </span>
            <div>
              <strong className="text-slate-900 dark:text-white">
                Download the ZIP file:
              </strong>{' '}
              Click the yellow download button above and save{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] dark:bg-[#1B2B3D]">
                {ZIP_NAME}
              </code>{' '}
              somewhere permanent (e.g., Documents).
            </div>
          </li>

          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-slate-100 font-mono text-[11px] font-bold text-slate-800 dark:border-[#2A3B50] dark:bg-[#131F2C] dark:text-cyan-300">
              2
            </span>
            <div>
              <strong className="text-slate-900 dark:text-white">
                Unzip (extract) the file:
              </strong>{' '}
              On Windows, right-click the ZIP &rarr; <em>Extract All&hellip;</em>{' '}
              &rarr; <em>Extract</em>. On macOS, double-click it. Keep the
              extracted folder on disk—deleting or moving it turns off the
              extension.
            </div>
          </li>

          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-slate-100 font-mono text-[11px] font-bold text-slate-800 dark:border-[#2A3B50] dark:bg-[#131F2C] dark:text-cyan-300">
              3
            </span>
            <div className="min-w-0 flex-1">
              <strong className="text-slate-900 dark:text-white">
                Open your Extensions page:
              </strong>{' '}
              Browsers block direct clicks on internal URLs—copy and paste this
              into a new tab&apos;s address bar, then press Enter:
              <div className="mt-1.5 flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 dark:border-[#243447] dark:bg-[#0B1219]">
                <code className="flex-1 truncate font-mono text-[11px] text-sky-700 dark:text-cyan-300">
                  {extensionsUrl}
                </code>
                <button
                  type="button"
                  onClick={() => void handleCopyUrl()}
                  className="inline-flex shrink-0 items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-semibold text-slate-800 transition hover:bg-slate-100 dark:border-[#2A3B50] dark:bg-[#131F2C] dark:text-slate-200 dark:hover:bg-[#1B2B3D]"
                >
                  {copied ? (
                    <>
                      <Check
                        className="h-3 w-3 text-emerald-600 dark:text-emerald-400"
                        aria-hidden="true"
                      />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" aria-hidden="true" />
                      Copy
                    </>
                  )}
                </button>
              </div>
            </div>
          </li>

          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-slate-100 font-mono text-[11px] font-bold text-slate-800 dark:border-[#2A3B50] dark:bg-[#131F2C] dark:text-cyan-300">
              4
            </span>
            <div>
              <strong className="text-slate-900 dark:text-white">
                Turn on Developer mode:
              </strong>{' '}
              Switch the <strong>Developer mode</strong> toggle{' '}
              <strong>ON</strong> in the <strong>{devToggleLocation}</strong>.
            </div>
          </li>

          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-slate-100 font-mono text-[11px] font-bold text-slate-800 dark:border-[#2A3B50] dark:bg-[#131F2C] dark:text-cyan-300">
              5
            </span>
            <div>
              <strong className="text-slate-900 dark:text-white">
                Click Load unpacked:
              </strong>{' '}
              Select the <strong>extracted folder</strong> that directly
              contains{' '}
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] dark:bg-[#1B2B3D]">
                manifest.json
              </code>{' '}
              (do not pick the <code className="font-mono text-[11px]">.zip</code>{' '}
              file). Confirm <strong>BriefReady &mdash; Gmail to Brief</strong>{' '}
              appears with no red Errors badge.
            </div>
          </li>

          <li className="flex gap-3">
            <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-slate-300 bg-slate-100 font-mono text-[11px] font-bold text-slate-800 dark:border-[#2A3B50] dark:bg-[#131F2C] dark:text-cyan-300">
              6
            </span>
            <div>
              <strong className="text-slate-900 dark:text-white">
                Refresh Gmail &amp; send an email:
              </strong>{' '}
              Open or hard-refresh Gmail (
              <code className="rounded bg-slate-100 px-1 py-0.5 font-mono text-[11px] dark:bg-[#1B2B3D]">
                Ctrl + Shift + R
              </code>{' '}
              / <code className="font-mono text-[11px]">Cmd + Shift + R</code>),
              expand any email thread, and click{' '}
              <strong>Analyze in BriefReady</strong> inside the email—or click
              the puzzle-piece icon in your toolbar and press{' '}
              <strong>Send Open Email to BriefReady</strong>.
            </div>
          </li>
        </ol>

        <div className="mt-5 flex items-start gap-2.5 rounded-xl border border-sky-200 bg-sky-50/70 px-3.5 py-2.5 text-[11.5px] leading-relaxed text-sky-950 dark:border-cyan-500/25 dark:bg-cyan-950/25 dark:text-cyan-100">
          <ShieldCheck
            className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-cyan-300"
            aria-hidden="true"
          />
          <div>
            <strong>Privacy guarantee:</strong> The extension reads only the
            single email open on screen when you click send and transfers it via
            a client-side URL{' '}
            <code className="rounded bg-sky-100 px-1 py-0.5 font-mono text-[10.5px] dark:bg-cyan-900/50">
              #brief=...
            </code>{' '}
            hash (never sent to Vercel&apos;s servers and wiped from the address
            bar immediately on load).
          </div>
        </div>

        <details className="mt-3 rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2 text-[11.5px] text-slate-700 dark:border-[#1E2D3D] dark:bg-[#0B1219]/80 dark:text-slate-300">
          <summary className="cursor-pointer font-semibold text-slate-900 dark:text-slate-100">
            Troubleshooting (button not appearing or load error?)
          </summary>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-slate-600 dark:text-slate-400">
            <li>
              <strong>Button missing in Gmail:</strong> Refresh the Gmail tab
              after loading the extension and make sure an email message is
              expanded (not just the Inbox list).
            </li>
            <li>
              <strong>Manifest missing error:</strong> Select the unzipped
              folder directly containing{' '}
              <code className="font-mono text-[11px]">manifest.json</code>—if
              extraction created an extra outer folder, open it one level
              deeper.
            </li>
            <li>
              <strong>Keep Developer mode on:</strong> Turning Developer mode
              off disables unpacked extensions until re-enabled.
            </li>
          </ul>
        </details>

        <div className="mt-5 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-[#0F172A] px-4 py-2 text-xs font-semibold text-white transition hover:bg-[#1E293B] focus:outline-none focus:ring-2 focus:ring-sky-500 dark:bg-cyan-500 dark:text-[#071018] dark:hover:bg-cyan-400"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}
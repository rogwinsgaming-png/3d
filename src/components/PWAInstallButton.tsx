import { useState } from 'react';
import { Smartphone, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';

export function PWAInstallButton() {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="flex items-center gap-1.5 border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 sm:px-3"
      >
        <Smartphone className="h-3.5 w-3.5 shrink-0" />
        <span>Install</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="flex items-center gap-1.5 border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 sm:px-3"
        >
          <Smartphone className="h-3.5 w-3.5 shrink-0" />
          <span>Install</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Install CP2-350 on iPhone or iPad"
            onClick={() => setShowIOSGuide(false)}
          >
            <div
              className="w-full max-w-sm border border-slate-300 bg-white p-5 shadow-xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between border-b border-slate-200 pb-3">
                <h2 className="text-sm font-semibold text-slate-900">
                  Install on iPhone / iPad
                </h2>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label="Close install guide"
                  className="p-1 text-slate-500 hover:text-slate-900"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <ol className="mt-3 space-y-2 text-xs leading-relaxed text-slate-700">
                <li>
                  1. Open this app link in <strong>Safari</strong> (not an in-app browser).
                </li>
                <li>
                  2. Tap the <strong>Share</strong> button in Safari&apos;s toolbar.
                </li>
                <li>
                  3. Scroll down and tap <strong>Add to Home Screen</strong>.
                </li>
                <li>
                  4. Tap <strong>Add</strong> in the top-right corner to finish.
                </li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-4 w-full bg-slate-900 py-2 text-xs font-medium text-white hover:bg-slate-800"
              >
                Got it
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
}

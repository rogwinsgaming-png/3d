import { useMemo, useState } from 'react';
import { Download, FileCode2 } from 'lucide-react';
import { generateBlenderPythonScript } from './cad/blenderScript';
import { CadViewport } from './components/CadViewport';
import { DrawingsView } from './components/DrawingsView';
import { PWAInstallButton } from './components/PWAInstallButton';
import { ScriptView } from './components/ScriptView';

const IS_STANDALONE = typeof __CP2_STANDALONE__ !== 'undefined' && __CP2_STANDALONE__;

type TabId = 'preview' | 'script' | 'drawings';

const NAV_TABS: { id: TabId; label: string }[] = [
  { id: 'preview', label: '3D Preview' },
  { id: 'script', label: 'Skrip Blender' },
  { id: 'drawings', label: 'Gambar Kerja' },
];

export default function App() {
  const [activeTab, setActiveTab] = useState<TabId>('preview');
  const pythonScript = useMemo(() => generateBlenderPythonScript(), []);

  const handleDownloadPy = () => {
    const blob = new Blob([pythonScript], { type: 'text/x-python;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'phantom2_custom_frame_350mm.py';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[#eef1f5] text-slate-900">
      {/* Strict 3-zone Top Bar Contract on desktop; clean non-clipping tab strip on narrow mobile */}
      <header className="shrink-0 border-b border-slate-300 bg-white">
        <div className="flex items-center justify-between gap-4 px-4 py-3 sm:gap-8 sm:px-6">
          <a
            href="#preview"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('preview');
            }}
            className="text-base font-semibold tracking-tight text-slate-900 whitespace-nowrap shrink-0 sm:text-lg"
          >
            CP2-350 Studio
          </a>

          <nav className="hidden items-center gap-7 sm:flex" aria-label="Navigasi utama">
            {NAV_TABS.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  aria-current={active ? 'page' : undefined}
                  className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'border-[#9f1239] text-slate-950'
                      : 'border-transparent text-slate-600 hover:border-slate-300 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </nav>

          <div className="flex items-center gap-2 shrink-0">
            <PWAInstallButton />
            {!IS_STANDALONE && (
              <a
                href={`${import.meta.env.BASE_URL}CP2-350-Studio.html`}
                download="index.html"
                title="Unduh versi 1 file HTML siap buka langsung di Chrome / GitHub Pages"
                className="flex items-center gap-1.5 border border-slate-300 bg-white px-2.5 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0 sm:px-3"
              >
                <FileCode2 className="h-3.5 w-3.5 shrink-0" />
                <span className="hidden sm:inline">Unduh HTML</span>
                <span className="sm:hidden">HTML</span>
              </a>
            )}
            <button
              type="button"
              onClick={handleDownloadPy}
              className="flex items-center gap-1.5 bg-[#9f1239] px-3 py-2 text-xs font-medium text-white transition-colors hover:bg-[#881337] whitespace-nowrap shrink-0 sm:px-4"
            >
              <Download className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden sm:inline">Unduh .py</span>
              <span className="sm:hidden">.py</span>
            </button>
          </div>
        </div>

        {/* Mobile-only full-width nav strip so all 3 tabs fit without clipping */}
        <nav
          className="flex items-center justify-around border-t border-slate-200 px-2 sm:hidden"
          aria-label="Navigasi mobile"
        >
          {NAV_TABS.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                aria-current={active ? 'page' : undefined}
                className={`border-b-2 px-2 py-2.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-[#9f1239] text-slate-950'
                    : 'border-transparent text-slate-600'
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </nav>
      </header>

      {/* Main workspace */}
      <main className="relative min-h-0 flex-1 overflow-hidden">
        {activeTab === 'preview' && <CadViewport />}
        {activeTab === 'script' && (
          <ScriptView script={pythonScript} onDownload={handleDownloadPy} />
        )}
        {activeTab === 'drawings' && <DrawingsView />}
      </main>
    </div>
  );
}

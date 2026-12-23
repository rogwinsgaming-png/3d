import { useMemo, useRef, useState } from 'react';
import { Check, Copy, Download } from 'lucide-react';
import { SCRIPT_SECTIONS } from '../cad/blenderScript';
import { COMPONENT_CATALOG } from '../cad/frameSpec';

interface ScriptViewProps {
  script: string;
  onDownload: () => void;
}

const PY_KEYWORDS = new Set([
  'import',
  'from',
  'def',
  'return',
  'for',
  'in',
  'if',
  'else',
  'elif',
  'try',
  'except',
  'and',
  'or',
  'not',
  'None',
  'True',
  'False',
  'as',
  'with',
  'pass',
]);

function renderPythonLine(line: string) {
  const trimmed = line.trimStart();
  if (trimmed.startsWith('#')) {
    return <span className="text-slate-400">{line}</span>;
  }

  // Split inline comment outside quotes simply
  const commentIdx = line.indexOf('  # ');
  const codePart = commentIdx >= 0 ? line.slice(0, commentIdx) : line;
  const commentPart = commentIdx >= 0 ? line.slice(commentIdx) : '';

  const tokens = codePart.split(/(\s+|[()[\]{},:=.+\-*/]+|"[^"]*"|'[^']*'|f"[^"]*")/g);
  return (
    <>
      {tokens.map((tok, i) => {
        if (!tok) return null;
        if (tok.startsWith('"') || tok.startsWith("'") || tok.startsWith('f"')) {
          return (
            <span key={i} className="text-amber-300">
              {tok}
            </span>
          );
        }
        if (PY_KEYWORDS.has(tok)) {
          return (
            <span key={i} className="font-medium text-rose-300">
              {tok}
            </span>
          );
        }
        if (tok === 'bpy' || tok === 'bmesh' || tok === 'math' || tok === 'Vector' || tok === 'Matrix') {
          return (
            <span key={i} className="text-sky-300">
              {tok}
            </span>
          );
        }
        if (/^\d+(\.\d+)?$/.test(tok)) {
          return (
            <span key={i} className="text-emerald-300">
              {tok}
            </span>
          );
        }
        return <span key={i}>{tok}</span>;
      })}
      {commentPart && <span className="text-slate-400">{commentPart}</span>}
    </>
  );
}

export function ScriptView({ script, onDownload }: ScriptViewProps) {
  const [copied, setCopied] = useState(false);
  const [activeSection, setActiveSection] = useState<string>(SCRIPT_SECTIONS[0].id);
  const codeScrollRef = useRef<HTMLDivElement | null>(null);

  const lines = useMemo(() => script.split('\n'), [script]);

  const sectionLineMap = useMemo(() => {
    const map: Record<string, number> = {};
    lines.forEach((line, idx) => {
      for (const sec of SCRIPT_SECTIONS) {
        if (line.includes(sec.marker)) {
          map[sec.id] = idx;
        }
      }
    });
    return map;
  }, [lines]);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(script);
    } catch {
      const ta = document.createElement('textarea');
      ta.value = script;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 2000);
  };

  const jumpToSection = (sectionId: string) => {
    setActiveSection(sectionId);
    const lineIdx = sectionLineMap[sectionId];
    if (lineIdx === undefined || !codeScrollRef.current) return;
    const target = codeScrollRef.current.querySelector(`[data-line="${lineIdx + 1}"]`);
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className="cad-scroll h-full overflow-y-auto bg-[#eef1f5]">
      <div className="mx-auto max-w-[1320px] px-4 py-6 sm:px-8 sm:py-8">
        {/* Header row */}
        <div className="flex flex-col justify-between gap-4 border-b border-slate-300 pb-5 md:flex-row md:items-end">
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
              Skrip Python Blender
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              <span className="font-mono text-xs text-slate-800">phantom2_custom_frame_350mm.py</span>
              {' · '}
              {lines.length} baris · Kompatibel Blender 3.x / 4.x / 5.x · Skala 1 BU = 1 m (UI milimeter)
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopy}
              className="flex items-center gap-1.5 border border-slate-300 bg-white px-4 py-2 text-xs font-medium text-slate-800 transition-colors hover:bg-slate-50 whitespace-nowrap shrink-0"
            >
              {copied ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-700" />
                  <span>Tersalin</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin Skrip</span>
                </>
              )}
            </button>
            <button
              type="button"
              onClick={onDownload}
              className="flex items-center gap-1.5 bg-[#9f1239] px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-[#881337] whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Unduh .py</span>
            </button>
          </div>
        </div>

        {/* Main 2-column code workbench */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-[240px_1fr]">
          {/* Section navigation */}
          <aside className="space-y-6">
            <nav aria-label="Bagian skrip Python">
              <h2 className="mb-2 text-xs font-semibold text-slate-900">Navigasi Bagian</h2>
              <ul className="space-y-0.5">
                {SCRIPT_SECTIONS.map((sec) => {
                  const isActive = activeSection === sec.id;
                  const lineNo = sectionLineMap[sec.id];
                  return (
                    <li key={sec.id}>
                      <button
                        type="button"
                        onClick={() => jumpToSection(sec.id)}
                        className={`flex w-full items-center justify-between px-2.5 py-1.5 text-left text-xs transition-colors ${
                          isActive
                            ? 'bg-slate-900 font-medium text-white'
                            : 'text-slate-700 hover:bg-slate-200/70'
                        }`}
                      >
                        <span className="truncate">{sec.label}</span>
                        {lineNo !== undefined && (
                          <span
                            className={`ml-2 font-mono text-[10px] tabular-nums ${
                              isActive ? 'text-slate-300' : 'text-slate-400'
                            }`}
                          >
                            :{lineNo + 1}
                          </span>
                        )}
                      </button>
                    </li>
                  );
                })}
              </ul>
            </nav>

            <div className="border-t border-slate-300 pt-4 text-xs leading-relaxed text-slate-600">
              <p className="font-semibold text-slate-900">Catatan Kompatibilitas</p>
              <ul className="mt-2 space-y-1.5">
                <li>• Tanpa <span className="font-mono text-[11px]">mesh.use_auto_smooth</span> (dihapus di Blender 4.1+).</li>
                <li>• Pelat &amp; lengan dibangun dari kurva 2D + spline lubang dalam agar semua lubang M3, Ø12 mm, &amp; Ø9 mm tembus 100% rapi.</li>
                <li>• Socket <span className="font-mono text-[11px]">Principled BSDF</span> otomatis cocok untuk 3.x, 4.x, maupun 5.x.</li>
                <li>• Pencahayaan studio 3-point Area Light &amp; kamera 3/4 isometrik dibuat otomatis.</li>
              </ul>
            </div>
          </aside>

          {/* Code editor panel */}
          <div className="min-w-0 border border-slate-800 bg-[#0f172a]">
            <div className="flex items-center justify-between border-b border-slate-700/80 px-4 py-2 text-[11px] text-slate-400">
              <span className="font-mono">Blender Text Editor · Python (bpy + bmesh)</span>
              <span className="font-mono tabular-nums">{(script.length / 1024).toFixed(1)} KB</span>
            </div>
            <div
              ref={codeScrollRef}
              className="cad-scroll max-h-[600px] overflow-auto py-3 font-mono text-[12px] leading-[1.6] text-slate-100"
              data-testid="blender-script-code"
            >
              <table className="w-full border-collapse">
                <tbody>
                  {lines.map((line, i) => (
                    <tr key={i} data-line={i + 1} className="hover:bg-slate-800/60">
                      <td className="w-12 select-none px-3 text-right align-top text-[11px] text-slate-500 tabular-nums">
                        {i + 1}
                      </td>
                      <td className="whitespace-pre pr-4 align-top">{renderPythonLine(line)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Component hierarchy mapping table */}
        <section className="mt-10 border-t border-slate-300 pt-6">
          <h2 className="text-base font-semibold text-slate-900">
            Struktur Objek Collection <span className="font-mono text-sm text-[#9f1239]">Phantom2_Custom_Frame</span>
          </h2>
          <p className="mt-1 text-xs text-slate-600">
            Setiap komponen dipisahkan menjadi objek independen lengkap dengan material prosedural PBR.
          </p>
          <div className="mt-4 overflow-x-auto border border-slate-300 bg-white">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-slate-300 bg-slate-50 text-slate-700">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Nama Objek Blender</th>
                  <th className="px-4 py-2.5 font-semibold">Komponen</th>
                  <th className="px-4 py-2.5 font-semibold">Jml</th>
                  <th className="px-4 py-2.5 font-semibold">Dimensi Eksak</th>
                  <th className="px-4 py-2.5 font-semibold">Material PBR</th>
                  <th className="px-4 py-2.5 font-semibold">Detail Teknis</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {COMPONENT_CATALOG.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[#9f1239] whitespace-nowrap">
                      {row.blenderName}
                    </td>
                    <td className="px-4 py-2.5 font-medium text-slate-900 whitespace-nowrap">{row.label}</td>
                    <td className="px-4 py-2.5 font-mono text-slate-700 tabular-nums">{row.quantity}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-700 tabular-nums whitespace-nowrap">
                      {row.dimensions}
                    </td>
                    <td className="px-4 py-2.5 text-slate-700 whitespace-nowrap">
                      {row.material === 'carbon'
                        ? '3K Matte Carbon Fiber (0.45)'
                        : row.material === 'aluminum'
                        ? 'Red Anodized Aluminum (1.0 / 0.25)'
                        : 'Black Matte Rubber (0.85)'}
                    </td>
                    <td className="px-4 py-2.5 text-slate-600">{row.notes}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}

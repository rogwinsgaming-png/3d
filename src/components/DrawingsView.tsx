import { useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { TECHNICAL_SPECS } from '../cad/frameSpec';

const BASE = import.meta.env.BASE_URL;

const SHEETS = [
  {
    id: 'sheet1',
    code: 'CP2-CNC-01',
    title: 'Lembar 1: Pola Potong CNC Frame',
    scale: 'Skala 1:1 / mm',
    src: `${BASE}assets/aistudio/Gemini_Generated_Image_59ded01889683b08_80558e02.jpeg`,
    alt: 'Gambar kerja teknis Lembar 1 CP2-CNC-01 pola potong CNC frame karbon DJI Phantom 2',
    summary: 'Pelat atas 115×135×1.5 mm, pelat bawah 115×135×2.0 mm, 4 lengan 185×20×4.0 mm, dan pelat damper gimbal 45×60×1.5 mm.',
  },
  {
    id: 'sheet2',
    code: 'CP2-350-02',
    title: 'Lembar 2: Detail Perakitan & Skid',
    scale: 'Skala 1:2 / mm',
    src: `${BASE}assets/aistudio/Gemini_Generated_Image_59ded01889683b08__1__7f6d3c13.jpeg`,
    alt: 'Gambar kerja teknis Lembar 2 CP2-350-02 detail perakitan, standoff, slot baterai, dan landing skid',
    summary: 'Wheelbase diagonal 350 mm, tinggi skid 175 mm, bentang kaki 240 mm, standoff 35 mm, baterai 45×78×128 mm, dan tiang kompas.',
  },
] as const;

export function DrawingsView() {
  const [zoomed, setZoomed] = useState<(typeof SHEETS)[number] | null>(null);

  return (
    <div className="cad-scroll h-full overflow-y-auto bg-[#eef1f5]">
      <div className="mx-auto max-w-[1320px] px-4 py-6 sm:px-8 sm:py-8">
        <div className="border-b border-slate-300 pb-5">
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Gambar Kerja Referensi
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Semua koordinat pada model 3D dan skrip Python Blender diturunkan langsung dari lembar teknis berikut.
          </p>
        </div>

        {/* Side-by-side blueprint sheets */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
          {SHEETS.map((sheet) => (
            <figure
              key={sheet.id}
              className="flex flex-col border border-slate-300 bg-white"
            >
              <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
                <div>
                  <figcaption className="text-sm font-semibold text-slate-900">
                    {sheet.title}
                  </figcaption>
                  <p className="font-mono text-[11px] text-slate-500">
                    {sheet.code} · {sheet.scale}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setZoomed(sheet)}
                  aria-label={`Perbesar ${sheet.title}`}
                  className="flex items-center gap-1 border border-slate-300 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 whitespace-nowrap shrink-0"
                >
                  <Maximize2 className="h-3.5 w-3.5" />
                  <span>Perbesar</span>
                </button>
              </div>
              <div className="relative bg-white p-2">
                <img
                  src={sheet.src}
                  alt={sheet.alt}
                  referrerPolicy="no-referrer"
                  className="aspect-[16/9] w-full object-contain"
                  onClick={() => setZoomed(sheet)}
                />
              </div>
              <p className="border-t border-slate-200 px-4 py-3 text-xs leading-relaxed text-slate-600">
                {sheet.summary}
              </p>
            </figure>
          ))}
        </div>

        {/* Spec matrix */}
        <section className="mt-8 border-t border-slate-300 pt-6">
          <h2 className="text-base font-semibold text-slate-900">Ringkasan Dimensi Eksak (Milimeter)</h2>
          <div className="mt-4 overflow-x-auto border border-slate-300 bg-white">
            <table className="w-full border-collapse text-left text-xs">
              <thead className="border-b border-slate-300 bg-slate-50 text-slate-700">
                <tr>
                  <th className="px-4 py-2.5 font-semibold">Parameter Geometri</th>
                  <th className="px-4 py-2.5 font-semibold">Nilai Terimplementasi</th>
                  <th className="px-4 py-2.5 font-semibold">Sumber Gambar</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {TECHNICAL_SPECS.map((spec) => (
                  <tr key={spec.label} className="hover:bg-slate-50/70">
                    <td className="px-4 py-2.5 font-medium text-slate-900">{spec.label}</td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-[#9f1239] tabular-nums">
                      {spec.value}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-500">
                      {spec.source}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      {/* Lightbox modal */}
      {zoomed && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4"
          role="dialog"
          aria-modal="true"
          aria-label={zoomed.title}
          onClick={() => setZoomed(null)}
        >
          <div
            className="relative flex max-h-[92vh] w-full max-w-[1400px] flex-col bg-white"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between border-b border-slate-200 px-4 py-3">
              <div>
                <p className="text-sm font-semibold text-slate-900">{zoomed.title}</p>
                <p className="font-mono text-[11px] text-slate-500">
                  {zoomed.code} · {zoomed.scale}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setZoomed(null)}
                aria-label="Tutup pratinjau gambar"
                className="flex items-center gap-1 border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
              >
                <X className="h-4 w-4" />
                <span>Tutup</span>
              </button>
            </div>
            <div className="cad-scroll overflow-auto bg-white p-4">
              <img
                src={zoomed.src}
                alt={zoomed.alt}
                referrerPolicy="no-referrer"
                className="mx-auto w-full object-contain"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

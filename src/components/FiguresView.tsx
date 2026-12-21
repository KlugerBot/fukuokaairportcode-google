import React, { useState } from 'react';
import { Maximize2, X } from 'lucide-react';
import { FigureCategory, STUDY_FIGURES, StudyFigure } from '../sim/figuresCatalog';

const CATEGORIES: Array<'All' | FigureCategory> = [
  'All',
  'Delays',
  'Saturation & Wake',
  'Risk & Verification',
  'Hourly Profiles',
];

export const FiguresView: React.FC = () => {
  const [category, setCategory] = useState<'All' | FigureCategory>('All');
  const [lightbox, setLightbox] = useState<StudyFigure | null>(null);
  const [failedFiles, setFailedFiles] = useState<Record<string, boolean>>({});

  const visible =
    category === 'All'
      ? STUDY_FIGURES
      : STUDY_FIGURES.filter((f) => f.category === category);

  return (
    <div className="space-y-6">
      {/* Header & Category Tabs */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Published Study Figures Archive
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Pre-rendered high-resolution figures from the Fukuoka Airport (RJFF) dual-runway
            capacity &amp; BlueSky verification study
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                category === cat
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Figures Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {visible.map((fig) => (
          <article
            key={fig.file}
            className="bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col"
          >
            <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-[11px] font-mono text-slate-500">{fig.category}</div>
                <h2 className="text-sm font-semibold text-slate-900 truncate">{fig.title}</h2>
              </div>
              <button
                type="button"
                onClick={() => setLightbox(fig)}
                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded transition-colors shrink-0 cursor-pointer"
                aria-label={`Inspect ${fig.title} full size`}
              >
                <Maximize2 className="w-4 h-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setLightbox(fig)}
              className="block w-full bg-white p-3 text-left cursor-zoom-in"
            >
              {failedFiles[fig.file] ? (
                <div className="aspect-[16/10] w-full bg-slate-100 border border-slate-200 rounded flex flex-col items-center justify-center p-6 text-center">
                  <span className="text-xs font-mono text-slate-600">{fig.file}</span>
                  <span className="text-xs text-slate-500 mt-1">Figure asset unavailable</span>
                </div>
              ) : (
                <img
                  src={`/figures/${fig.file}`}
                  alt={fig.title}
                  referrerPolicy="no-referrer"
                  loading="lazy"
                  onError={() =>
                    setFailedFiles((prev) => ({ ...prev, [fig.file]: true }))
                  }
                  className="w-full h-auto max-h-[340px] object-contain mx-auto"
                />
              )}
            </button>

            <div className="px-4 py-3 border-t border-slate-100 text-xs text-slate-600 leading-relaxed mt-auto">
              {fig.caption}
            </div>
          </article>
        ))}
      </div>

      {/* Lightbox Modal */}
      {lightbox && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/80 flex items-center justify-center p-4 md:p-8"
          onClick={() => setLightbox(null)}
          role="dialog"
          aria-modal="true"
          aria-label={lightbox.title}
        >
          <div
            className="bg-white rounded-lg max-w-6xl w-full max-h-[92vh] flex flex-col overflow-hidden border border-slate-200"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-4">
              <div>
                <h3 className="text-sm font-semibold text-slate-900">{lightbox.title}</h3>
                <p className="text-xs text-slate-500 font-mono">{lightbox.file}</p>
              </div>
              <button
                type="button"
                onClick={() => setLightbox(null)}
                className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-100 rounded transition-colors cursor-pointer"
                aria-label="Close modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 overflow-auto bg-white flex-1 flex items-center justify-center">
              <img
                src={`/figures/${lightbox.file}`}
                alt={lightbox.title}
                referrerPolicy="no-referrer"
                className="max-w-full max-h-[74vh] object-contain"
              />
            </div>
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 text-xs text-slate-700">
              {lightbox.caption}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

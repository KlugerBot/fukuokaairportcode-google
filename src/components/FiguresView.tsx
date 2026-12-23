import React, { useState } from 'react';
import { Download, Maximize2, X } from 'lucide-react';
import {
  FigureCategory,
  HOURLY_PROFILE_FIGURES,
  STUDY_FIGURES,
  StudyFigure,
} from '../sim/figuresCatalog';
import { DemandCaseId, RawFlightRow, SimOptions } from '../sim/types';
import { InteractiveStudyFigures } from './InteractiveStudyFigures';

interface FiguresViewProps {
  baseFlights: RawFlightRow[];
  options: SimOptions;
}

type FiguresMode = 'interactive' | 'hourly' | 'archive';

const CATEGORIES: Array<'All' | FigureCategory> = [
  'All',
  'Delays',
  'Saturation & Wake',
  'Risk & Verification',
  'Hourly Profiles',
];

const HOURLY_CASE_TABS: Array<{ id: DemandCaseId; label: string }> = [
  { id: 'PRESENT', label: 'Present (Dec 2026)' },
  { id: 'FY2035_MID', label: 'FY2035 Mid (223k/yr)' },
  { id: 'FY2035_HIGH', label: 'FY2035 High (240k/yr)' },
];

export const FiguresView: React.FC<FiguresViewProps> = ({ baseFlights, options }) => {
  const [mode, setMode] = useState<FiguresMode>('interactive');
  const [hourlyCase, setHourlyCase] = useState<DemandCaseId>('PRESENT');
  const [category, setCategory] = useState<'All' | FigureCategory>('All');
  const [lightbox, setLightbox] = useState<StudyFigure | null>(null);
  const [failedFiles, setFailedFiles] = useState<Record<string, boolean>>({});

  const visibleArchive =
    category === 'All'
      ? STUDY_FIGURES
      : STUDY_FIGURES.filter((f) => f.category === category);

  const visibleHourly = HOURLY_PROFILE_FIGURES.filter((f) => f.demandCase === hourlyCase);
  const hourlyGrid = visibleHourly.find((f) => f.scenarioCode === 'GRID');
  const hourlyIndividuals = visibleHourly.filter((f) => f.scenarioCode !== 'GRID');

  const renderFigureCard = (fig: StudyFigure, spanFull = false) => (
    <article
      key={fig.file}
      className={`bg-white border border-slate-200 rounded-lg overflow-hidden flex flex-col ${
        spanFull ? 'md:col-span-2' : ''
      }`}
    >
      <div className="p-3 bg-slate-50 border-b border-slate-200 flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="text-[11px] font-mono text-slate-500">
            {fig.category}
            {fig.demandCase ? ` · ${fig.demandCase.replace('_', ' ')}` : ''}
          </div>
          <h2 className="text-sm font-semibold text-slate-900 truncate">{fig.title}</h2>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <a
            href={`/figures/${fig.file}`}
            download={fig.file}
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded transition-colors"
            aria-label={`Download ${fig.title} PNG`}
          >
            <Download className="w-4 h-4" />
          </a>
          <button
            type="button"
            onClick={() => setLightbox(fig)}
            className="p-1.5 text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 rounded transition-colors cursor-pointer"
            aria-label={`Inspect ${fig.title} full size`}
          >
            <Maximize2 className="w-4 h-4" />
          </button>
        </div>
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
            onError={() => setFailedFiles((prev) => ({ ...prev, [fig.file]: true }))}
            className={`w-full h-auto object-contain mx-auto ${
              spanFull ? 'max-h-[540px]' : 'max-h-[340px]'
            }`}
          />
        )}
      </button>

      <div className="px-4 py-3 border-t border-slate-100 text-xs text-slate-600 leading-relaxed mt-auto">
        {fig.caption}
      </div>
    </article>
  );

  return (
    <div className="space-y-6">
      {/* Top Mode Switch & Revised Word Documents Download Strip */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              Study Figures &amp; Documentation
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              Live simulated Fig 1, Fig 6 &amp; Fig 7 across all demand cases, all 24 Fig 4 hourly
              profiles, and revised Word study reports
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <a
              href="/docs/Fukuoka_Runway_Capacity_Study.docx"
              download="Fukuoka_Runway_Capacity_Study.docx"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Study Methodology (.docx)
            </a>
            <a
              href="/docs/Fukuoka_Findings.docx"
              download="Fukuoka_Findings.docx"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
            >
              <Download className="w-3.5 h-3.5" />
              Findings &amp; Table Guide (.docx)
            </a>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-200">
          <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
            <button
              type="button"
              onClick={() => setMode('interactive')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'interactive'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Interactive Fig 1 · Fig 6 · Fig 7
            </button>
            <button
              type="button"
              onClick={() => setMode('hourly')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'hourly'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Hourly Profiles (Fig 4 — All 24)
            </button>
            <button
              type="button"
              onClick={() => setMode('archive')}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                mode === 'archive'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              All Archived PNGs ({STUDY_FIGURES.length})
            </button>
          </div>

          {mode === 'hourly' && (
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
              {HOURLY_CASE_TABS.map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setHourlyCase(tab.id)}
                  className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    hourlyCase === tab.id
                      ? 'bg-slate-900 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          )}

          {mode === 'archive' && (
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
          )}
        </div>
      </div>

      {/* Mode 1: Interactive Fig 1, Fig 6, Fig 7 for Present / FY2035 Mid / FY2035 High */}
      {mode === 'interactive' && (
        <InteractiveStudyFigures
          baseFlights={baseFlights}
          rotFactor={options.rotFactor}
          csprMixedRule={options.csprMixedRule}
          cpsK={options.cpsK}
        />
      )}

      {/* Mode 2: All 24 Hourly Profiles (Fig 4) organized by Demand Case */}
      {mode === 'hourly' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {hourlyGrid && renderFigureCard(hourlyGrid, true)}
            {hourlyIndividuals.map((fig) => renderFigureCard(fig))}
          </div>
        </div>
      )}

      {/* Mode 3: Full 46-Figure PNG Archive */}
      {mode === 'archive' && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {visibleArchive.map((fig) =>
            renderFigureCard(fig, fig.scenarioCode === 'GRID')
          )}
        </div>
      )}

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

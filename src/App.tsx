import React, { useEffect, useMemo, useState } from 'react';
import { Download } from 'lucide-react';
import { parseFlightsCsv, runMonteCarlo, runSimulation } from './sim/engine';
import { generateBlueSkyScn, triggerDownload } from './sim/scnExporter';
import { MonteCarloMetrics, RawFlightRow, ScenarioId, SimOptions } from './sim/types';
import { SimulatorView } from './components/SimulatorView';
import { ComparisonView } from './components/ComparisonView';
import { FiguresView } from './components/FiguresView';
import { ScheduleView } from './components/ScheduleView';
import { GuideView } from './components/GuideView';

type TabId = 'simulator' | 'comparison' | 'figures' | 'schedule' | 'guide';

const NAV_ITEMS: Array<{ id: TabId; label: string }> = [
  { id: 'simulator', label: 'Simulator' },
  { id: 'comparison', label: 'Comparison' },
  { id: 'figures', label: 'Study Figures' },
  { id: 'schedule', label: 'Flight Schedule' },
  { id: 'guide', label: 'Guide' },
];

export const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabId>('simulator');
  const [baseFlights, setBaseFlights] = useState<RawFlightRow[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [options, setOptions] = useState<SimOptions>({
    scenario: 'S1_CURRENT_AIP',
    demandCase: 'FY2035_HIGH',
    wakeScheme: 'legacy',
    seqMode: 'fcfs',
    cpsK: 2,
    rotFactor: 1.0,
    csprMixedRule: 'strict',
  });

  const [mcReps, setMcReps] = useState<number>(50);
  const [mcResult, setMcResult] = useState<MonteCarloMetrics | null>(null);
  const [mcRunning, setMcRunning] = useState<boolean>(false);

  useEffect(() => {
    let cancelled = false;
    fetch('/fukuoka_flights.csv')
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status} loading flight schedule`);
        return res.text();
      })
      .then((csvText) => {
        if (cancelled) return;
        const parsed = parseFlightsCsv(csvText);
        setBaseFlights(parsed);
        setLoading(false);
      })
      .catch((err) => {
        if (cancelled) return;
        setLoadError(err instanceof Error ? err.message : 'Failed to load timetable CSV');
        setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  // Clear stale Monte Carlo results whenever simulation parameters change
  const handleChangeOptions = (next: Partial<SimOptions>) => {
    setOptions((prev) => ({ ...prev, ...next }));
    setMcResult(null);
  };

  const simRun = useMemo(() => {
    if (baseFlights.length === 0) return null;
    return runSimulation(baseFlights, options);
  }, [baseFlights, options]);

  const handleRunMonteCarlo = () => {
    if (baseFlights.length === 0 || mcRunning) return;
    setMcRunning(true);
    setTimeout(() => {
      const result = runMonteCarlo(baseFlights, options, mcReps);
      setMcResult(result);
      setMcRunning(false);
    }, 30);
  };

  const handleExportScn = () => {
    if (!simRun) return;
    const scn = generateBlueSkyScn(simRun.flights, options.scenario, options.demandCase);
    triggerDownload(
      `${options.scenario}_${options.demandCase}.scn`,
      scn,
      'text/plain;charset=utf-8'
    );
  };

  const handleInspectScenario = (scenario: ScenarioId) => {
    handleChangeOptions({ scenario });
    setActiveTab('simulator');
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
        <div className="max-w-[1440px] mx-auto px-6 h-14 flex items-center justify-between gap-8">
          <a
            href="#simulator"
            onClick={(e) => {
              e.preventDefault();
              setActiveTab('simulator');
            }}
            className="text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0"
          >
            RJFF Capacity Studio
          </a>

          <nav className="flex items-center gap-6 overflow-x-auto">
            {NAV_ITEMS.map((item) => {
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`py-4 text-sm font-medium border-b-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    active
                      ? 'border-blue-600 text-slate-900'
                      : 'border-transparent text-slate-500 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              );
            })}
          </nav>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleExportScn}
              disabled={!simRun}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:bg-slate-400 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Download className="w-3.5 h-3.5" />
              Export .scn
            </button>
          </div>
        </div>
      </header>

      {/* Main Content Container */}
      <main className="flex-1 max-w-[1440px] w-full mx-auto px-6 py-6">
        {loading ? (
          <div className="bg-white border border-slate-200 rounded-lg p-12 text-center">
            <p className="text-sm font-medium text-slate-700">
              Loading Fukuoka Airport December 2026 timetable…
            </p>
          </div>
        ) : loadError || !simRun ? (
          <div className="bg-white border border-rose-200 rounded-lg p-8 text-center">
            <p className="text-sm font-semibold text-rose-700">Unable to initialize simulation</p>
            <p className="text-xs text-slate-600 mt-1">{loadError ?? 'No flight records found.'}</p>
          </div>
        ) : (
          <>
            {activeTab === 'simulator' && (
              <SimulatorView
                options={options}
                onChangeOptions={handleChangeOptions}
                flights={simRun.flights}
                metrics={simRun.metrics}
                mcResult={mcResult}
                mcReps={mcReps}
                mcRunning={mcRunning}
                onChangeMcReps={setMcReps}
                onRunMonteCarlo={handleRunMonteCarlo}
              />
            )}
            {activeTab === 'comparison' && (
              <ComparisonView
                baseFlights={baseFlights}
                options={options}
                onChangeOptions={handleChangeOptions}
                onInspectScenario={handleInspectScenario}
              />
            )}
            {activeTab === 'figures' && (
              <FiguresView baseFlights={baseFlights} options={options} />
            )}
            {activeTab === 'schedule' && (
              <ScheduleView flights={simRun.flights} metrics={simRun.metrics} />
            )}
            {activeTab === 'guide' && <GuideView />}
          </>
        )}
      </main>

      {/* Quiet Editorial Footer */}
      <footer className="border-t border-slate-200 bg-white mt-8">
        <div className="max-w-[1440px] mx-auto px-6 py-4 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
          <span>
            Fukuoka Airport (RJFF) Dual Close-Parallel Runway Capacity Study · AIP Japan AD2.12 /
            AD2.20 (eff. 20 MAR 2025)
          </span>
          <span className="font-mono">
            Tee &amp; Zhong (2018) · ICAO Doc 4444 / eWTS · FAA JO 7110.308D
          </span>
        </div>
      </footer>
    </div>
  );
};

export default App;

import React from 'react';
import {
  Bar,
  CartesianGrid,
  ComposedChart,
  Legend,
  Line,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Play, AlertTriangle, CheckCircle2, SlidersHorizontal } from 'lucide-react';
import {
  DEMAND_CASES,
  GA_LIMIT,
  OP_END_S,
  SCENARIOS,
  SCENARIO_MAP,
} from '../sim/constants';
import { formatDuration, formatTimeHMS } from '../sim/engine';
import {
  CsprMixedRule,
  DemandCaseId,
  MonteCarloMetrics,
  ScenarioId,
  SequenceMode,
  SimFlight,
  SimMetrics,
  SimOptions,
  WakeScheme,
} from '../sim/types';
import { RunwaySchematic } from './RunwaySchematic';
import { InfoTip } from './InfoTip';
import { QUICK_TIPS } from '../sim/glossary';

interface SimulatorViewProps {
  options: SimOptions;
  onChangeOptions: (next: Partial<SimOptions>) => void;
  flights: SimFlight[];
  metrics: SimMetrics;
  mcResult: MonteCarloMetrics | null;
  mcReps: number;
  mcRunning: boolean;
  onChangeMcReps: (reps: number) => void;
  onRunMonteCarlo: () => void;
}

export const SimulatorView: React.FC<SimulatorViewProps> = ({
  options,
  onChangeOptions,
  flights,
  metrics,
  mcResult,
  mcReps,
  mcRunning,
  onChangeMcReps,
  onRunMonteCarlo,
}) => {
  const activeScenario = SCENARIO_MAP[options.scenario];

  const hourlyData = metrics.hourly.map((b) => ({
    label: b.label,
    demand: b.demand,
    served: b.served,
    avgDelayMin: Number((b.avgDelayS / 60).toFixed(2)),
    arrDelayMin: Number((b.avgArrDelayS / 60).toFixed(2)),
    depDelayMin: Number((b.avgDepDelayS / 60).toFixed(2)),
  }));

  const curfewBreached = metrics.curfew_total > 0;

  return (
    <div className="grid grid-cols-1 lg:grid-cols-[320px_1fr] gap-6 items-start">
      {/* Left Parameter & Calibration Column */}
      <aside className="bg-white border border-slate-200 rounded-lg p-4 space-y-5 lg:sticky lg:top-20">
        <div className="flex items-center justify-between pb-3 border-b border-slate-200">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-slate-600" />
            <h2 className="text-sm font-semibold text-slate-900">Simulation Parameters</h2>
          </div>
          <span className="text-xs font-mono text-slate-500">RJFF 16L/16R</span>
        </div>

        {/* Operating Policy / Scenario */}
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-700 inline-flex items-center">
              Operating Scenario
              <InfoTip text={QUICK_TIPS.scenario} align="left" />
            </label>
            <span className="text-[11px] font-mono text-slate-400">16R* = needs ALS</span>
          </div>
          <div className="space-y-1.5">
            {SCENARIOS.map((sc) => {
              const selected = options.scenario === sc.id;
              return (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => onChangeOptions({ scenario: sc.id as ScenarioId })}
                  className={`w-full text-left px-3 py-2 rounded-md border transition-colors cursor-pointer ${
                    selected
                      ? 'bg-blue-50/80 border-blue-600 text-slate-900'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold truncate">
                      {sc.code} · {sc.name}
                    </span>
                    {sc.requires16R && (
                      <span className="text-[11px] font-mono text-slate-500 shrink-0">16R*</span>
                    )}
                  </div>
                  <p className="text-[11px] text-slate-500 mt-0.5 leading-snug">
                    {sc.arrivalRule}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Demand Case */}
        <div className="space-y-2 pt-3 border-t border-slate-200">
          <label className="text-xs font-semibold text-slate-700 inline-flex items-center">
            Demand Forecast
            <InfoTip text={QUICK_TIPS.demandCase} align="left" />
          </label>
          <div className="grid grid-cols-1 gap-1.5">
            {DEMAND_CASES.map((dc) => {
              const active = options.demandCase === dc.id;
              return (
                <button
                  key={dc.id}
                  type="button"
                  onClick={() => onChangeOptions({ demandCase: dc.id as DemandCaseId })}
                  className={`flex items-center justify-between px-3 py-2 rounded-md border text-xs transition-colors cursor-pointer ${
                    active
                      ? 'bg-slate-900 border-slate-900 text-white'
                      : 'bg-white border-slate-200 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <span className="font-medium whitespace-nowrap">{dc.label}</span>
                  <span className="font-mono tabular-nums opacity-80 whitespace-nowrap">
                    {(dc.annualMovements / 1000).toFixed(0)}k/yr
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Wake Separation & Sequencing */}
        <div className="space-y-3 pt-3 border-t border-slate-200">
          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 inline-flex items-center">
              Wake Turbulence Scheme
              <InfoTip text={QUICK_TIPS.wakeScheme} align="left" />
            </label>
            <p className="text-[11px] text-slate-500 leading-snug">
              Legacy = 3-class ICAO (H/M/L) · eWTS = 7-group WTG spacing
            </p>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
              {(
                [
                  { id: 'legacy', label: 'Legacy ICAO' },
                  { id: 'wtg', label: '7-Group eWTS' },
                ] as { id: WakeScheme; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeOptions({ wakeScheme: item.id })}
                  className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    options.wakeScheme === item.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 inline-flex items-center">
              Arrival Sequencing
              <InfoTip text={QUICK_TIPS.seqMode} align="left" />
            </label>
            <p className="text-[11px] text-slate-500 leading-snug">
              FCFS = First Come, First Served · CPS = Constrained Position Shifting
            </p>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
              {(
                [
                  { id: 'fcfs', label: 'FCFS' },
                  { id: 'cps', label: `CPS (k=${options.cpsK})` },
                ] as { id: SequenceMode; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeOptions({ seqMode: item.id })}
                  className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    options.seqMode === item.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
            {options.seqMode === 'cps' && (
              <div className="flex items-center justify-between pt-1">
                <span className="text-xs text-slate-600">Max Position Shift (k)</span>
                <div className="flex items-center gap-1">
                  {[1, 2, 3].map((kVal) => (
                    <button
                      key={kVal}
                      type="button"
                      onClick={() => onChangeOptions({ cpsK: kVal })}
                      className={`w-7 h-7 text-xs font-mono rounded border transition-colors cursor-pointer ${
                        options.cpsK === kVal
                          ? 'bg-blue-600 text-white border-blue-600'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      {kVal}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label htmlFor="rot-slider" className="text-xs font-semibold text-slate-700 inline-flex items-center">
                ROT Sensitivity Factor
                <InfoTip text={QUICK_TIPS.rotFactor} align="left" />
              </label>
              <span className="text-xs font-mono tabular-nums font-semibold text-blue-700">
                {options.rotFactor.toFixed(2)}×
              </span>
            </div>
            <p className="text-[11px] text-slate-500 leading-snug">
              Scales Runway Occupancy Time (touchdown-to-vacate &amp; takeoff roll)
            </p>
            <input
              id="rot-slider"
              type="range"
              min={1.0}
              max={1.5}
              step={0.05}
              value={options.rotFactor}
              onChange={(e) => onChangeOptions({ rotFactor: parseFloat(e.target.value) })}
              className="w-full accent-blue-600 cursor-pointer"
            />
            <div className="flex justify-between text-[11px] font-mono text-slate-500">
              <span>1.00× Base</span>
              <span>1.25× (+25%)</span>
              <span>1.50× (+50%)</span>
            </div>
          </div>

          <div className="space-y-1.5">
            <label className="text-xs font-semibold text-slate-700 inline-flex items-center">
              CSPR Mixed Rule (ARR↔DEP)
              <InfoTip text={QUICK_TIPS.csprMixedRule} align="left" />
            </label>
            <p className="text-[11px] text-slate-500 leading-snug">
              Strict = no simultaneous takeoff &amp; landing across 16L/16R
            </p>
            <div className="grid grid-cols-2 gap-1 p-1 bg-slate-100 rounded-md">
              {(
                [
                  { id: 'strict', label: 'Strict (MLIT)' },
                  { id: 'relaxed', label: 'Relaxed (10s)' },
                ] as { id: CsprMixedRule; label: string }[]
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onChangeOptions({ csprMixedRule: item.id })}
                  className={`px-2 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    options.csprMixedRule === item.id
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Monte Carlo Runner */}
        <div className="space-y-2.5 pt-3 border-t border-slate-200">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-700">Monte Carlo Risk Analysis</span>
            <select
              value={mcReps}
              onChange={(e) => onChangeMcReps(Number(e.target.value))}
              aria-label="Monte Carlo replications"
              className="text-xs font-mono bg-slate-50 border border-slate-200 rounded px-2 py-1 text-slate-700"
            >
              <option value={25}>25 reps</option>
              <option value={50}>50 reps</option>
              <option value={100}>100 reps</option>
            </select>
          </div>
          <button
            type="button"
            onClick={onRunMonteCarlo}
            disabled={mcRunning}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 rounded-md transition-colors cursor-pointer"
          >
            <Play className="w-3.5 h-3.5" />
            {mcRunning ? 'Running Stochastic Replications…' : `Run Monte Carlo (${mcReps} reps)`}
          </button>
          <p className="text-[11px] text-slate-500 leading-relaxed">
            Samples log-normal ROT, readiness jitter (ARR ±300 s, DEP ±180 s), and 18 s IAT delivery
            variance.
          </p>
        </div>
      </aside>

      {/* Main Analytical Stage */}
      <div className="space-y-6 min-w-0">
        {/* Active scenario header summary */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-500">
              <span className="font-mono font-semibold text-blue-700">{activeScenario.code}</span>
              <span aria-hidden="true">·</span>
              <span>{activeScenario.changiOrigin}</span>
              <span aria-hidden="true">·</span>
              <span>{metrics.total} daily movements ({metrics.arr} ARR / {metrics.dep} DEP)</span>
            </div>
            <h1 className="text-lg font-semibold text-slate-900 mt-0.5 text-balance">
              {activeScenario.name}
            </h1>
            <p className="text-xs text-slate-600 mt-1 max-w-3xl">{activeScenario.summary}</p>
          </div>

          <div className="shrink-0 text-right font-mono tabular-nums text-xs text-slate-600 space-y-1">
            <div>
              16L Load: <span className="font-semibold text-slate-900">{metrics.load['16L']}</span>
            </div>
            <div>
              16R Load: <span className="font-semibold text-slate-900">{metrics.load['16R']}</span>
            </div>
          </div>
        </div>

        {/* 4-Column Headline KPI Strip */}
        <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
          {/* Curfew KPI */}
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="flex items-center justify-between text-xs text-slate-500">
              <span className="inline-flex items-center">
                22:00 JST Curfew Breaches
                <InfoTip text={QUICK_TIPS.curfew} align="left" />
              </span>
              {curfewBreached ? (
                <span className="inline-flex items-center gap-1 text-rose-700 font-medium">
                  <AlertTriangle className="w-3.5 h-3.5" /> Breach
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                  <CheckCircle2 className="w-3.5 h-3.5" /> Clear
                </span>
              )}
            </div>
            <div className="mt-2 flex items-baseline">
              <span
                className={`text-2xl font-mono font-bold tabular-nums ${
                  curfewBreached ? 'text-rose-700' : 'text-slate-900'
                }`}
              >
                {metrics.curfew_total}
              </span>
              <span className="text-xs font-mono text-slate-400 ml-1.5">movements</span>
            </div>
            <p className="mt-2 text-xs font-mono tabular-nums text-slate-500">
              ARR {metrics.curfew_arr} (divert) · DEP {metrics.curfew_dep} · Last{' '}
              {formatTimeHMS(metrics.last_movement).slice(0, 5)}
            </p>
          </div>

          {/* Throughput KPI */}
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500 inline-flex items-center">
              Busiest Served Hour
              <InfoTip text={QUICK_TIPS.throughput} />
            </div>
            <div className="mt-2 flex items-baseline">
              <span className="text-2xl font-mono font-bold tabular-nums text-slate-900">
                {metrics.peak_served}
              </span>
              <span className="text-xs font-mono text-slate-400 ml-1.5">mov / hr</span>
            </div>
            <p className="mt-2 text-xs font-mono tabular-nums text-slate-500">
              Peak demand {metrics.peak_cnt}/hr ({String(metrics.peak_hr).padStart(2, '0')}:00) ·
              Limit 40/hr
            </p>
          </div>

          {/* Delays KPI */}
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500 inline-flex items-center">
              Mean Arrival / Departure Delay
              <InfoTip text={QUICK_TIPS.delay} />
            </div>
            <div className="mt-2 flex items-baseline gap-2">
              <span className="text-2xl font-mono font-bold tabular-nums text-slate-900">
                {formatDuration(metrics.avg_arr)}
              </span>
              <span className="text-xs font-mono text-slate-400">/</span>
              <span className="text-lg font-mono font-semibold tabular-nums text-slate-700">
                {formatDuration(metrics.avg_dep)}
              </span>
            </div>
            <p className="mt-2 text-xs font-mono tabular-nums text-slate-500">
              P95: ARR {formatDuration(metrics.p95_arr)} · DEP {formatDuration(metrics.p95_dep)}
            </p>
          </div>

          {/* Crossings & CO2 KPI */}
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="text-xs text-slate-500 inline-flex items-center">
              Runway Crossings &amp; Delay CO₂
              <InfoTip text={QUICK_TIPS.crossingsCo2} align="right" />
            </div>
            <div className="mt-2 flex items-baseline">
              <span className="text-2xl font-mono font-bold tabular-nums text-slate-900">
                {metrics.co2_total_t.toFixed(1)}
              </span>
              <span className="text-xs font-mono text-slate-400 ml-1.5">t CO₂ / day</span>
            </div>
            <p className="mt-2 text-xs font-mono tabular-nums text-slate-500">
              {metrics.crossings} crossings (avg wait {Math.round(metrics.avg_xing_wait)}s) · 30%
              gnd: {metrics.co2_total_lo_t.toFixed(1)} t
            </p>
          </div>
        </div>

        {/* Live 2D Runway Schematic */}
        <RunwaySchematic flights={flights} metrics={metrics} />

        {/* Hourly Demand vs Served Throughput Chart */}
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900">
                Hourly Demand vs Served Movements &amp; Mean Delay
              </h2>
              <p className="text-xs text-slate-500">
                07:00–22:00 JST operating window · Official FUK slot limit (40/hr) and MLIT target
                (45/hr)
              </p>
            </div>
            <div className="text-xs font-mono tabular-nums text-slate-500">
              Curfew boundary: {formatTimeHMS(OP_END_S).slice(0, 5)} JST
            </div>
          </div>

          <div className="h-[300px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <ComposedChart data={hourlyData} margin={{ top: 10, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11, fill: '#64748b', fontFamily: 'Inter, sans-serif' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  yAxisId="left"
                  tick={{ fontSize: 11, fill: '#64748b', fontFamily: 'Inter, sans-serif' }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: 'Movements / hr',
                    angle: -90,
                    position: 'insideLeft',
                    style: { fontSize: 11, fill: '#64748b' },
                  }}
                />
                <YAxis
                  yAxisId="right"
                  orientation="right"
                  tick={{ fontSize: 11, fill: '#64748b', fontFamily: 'Inter, sans-serif' }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: 'Mean Delay (min)',
                    angle: 90,
                    position: 'insideRight',
                    style: { fontSize: 11, fill: '#64748b' },
                  }}
                />
                <Tooltip
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e2e8f0',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontFamily: 'Inter, sans-serif',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <ReferenceLine
                  yAxisId="left"
                  y={40}
                  stroke="#f59e0b"
                  strokeDasharray="4 4"
                  label={{ value: '40/hr Limit', position: 'insideTopRight', fill: '#b45309', fontSize: 10 }}
                />
                <ReferenceLine
                  yAxisId="left"
                  y={45}
                  stroke="#dc2626"
                  strokeDasharray="4 4"
                  label={{ value: '45/hr MLIT', position: 'insideTopLeft', fill: '#b91c1c', fontSize: 10 }}
                />
                <Bar
                  yAxisId="left"
                  dataKey="demand"
                  name="Scheduled Demand"
                  fill="#cbd5e1"
                  radius={[2, 2, 0, 0]}
                  barSize={14}
                />
                <Bar
                  yAxisId="left"
                  dataKey="served"
                  name="Served Movements"
                  fill="#2563eb"
                  radius={[2, 2, 0, 0]}
                  barSize={14}
                />
                <Line
                  yAxisId="right"
                  type="monotone"
                  dataKey="avgDelayMin"
                  name="Mean Delay (min)"
                  stroke="#dc2626"
                  strokeWidth={2}
                  dot={{ r: 2.5 }}
                />
              </ComposedChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Monte Carlo Stochastic Results */}
        {mcResult && (
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200">
              <div>
                <h2 className="text-sm font-semibold text-slate-900">
                  Monte Carlo Risk Assessment ({mcResult.mc_reps} Stochastic Replications)
                </h2>
                <p className="text-xs text-slate-500">
                  Evaluated with log-normal arrival/departure ROT, readiness jitter, and 18 s IAT
                  threshold delivery variance
                </p>
              </div>
              <span
                className={`text-xs font-mono font-semibold ${
                  mcResult.ga_prob > GA_LIMIT ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {mcResult.ga_prob > GA_LIMIT
                  ? '▲ Exceeds 0.5% Japan Go-Around Limit'
                  : '● Within 0.5% Japan Go-Around Limit'}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mt-4">
              <div className="p-3 bg-slate-50 rounded-md border border-slate-200/80">
                <div className="text-xs text-slate-500 inline-flex items-center">
                  P(Curfew Breach) / Mean
                  <InfoTip text={QUICK_TIPS.mcCurfew} align="left" />
                </div>
                <div className="mt-1 font-mono tabular-nums text-lg font-bold text-slate-900">
                  {(mcResult.curfew_prob * 100).toFixed(0)}%{' '}
                  <span className="text-xs font-normal text-slate-500">
                    ({mcResult.curfew_mean.toFixed(1)}/day)
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-500 mt-1">
                  Runway-induced: {(mcResult.curfew_rwy_prob * 100).toFixed(0)}% (
                  {mcResult.curfew_rwy_mean.toFixed(1)}/day)
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-md border border-slate-200/80">
                <div className="text-xs text-slate-500 inline-flex items-center">
                  P(Arrival Diversion &gt;22:00)
                  <InfoTip text={QUICK_TIPS.mcDivert} />
                </div>
                <div className="mt-1 font-mono tabular-nums text-lg font-bold text-slate-900">
                  {(mcResult.divert_prob * 100).toFixed(0)}%{' '}
                  <span className="text-xs font-normal text-slate-500">
                    ({mcResult.divert_mean.toFixed(1)} arr/day)
                  </span>
                </div>
                <div className="text-[11px] font-mono text-slate-500 mt-1">
                  Arrivals pushed past 22:00 curfew
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-md border border-slate-200/80">
                <div className="text-xs text-slate-500 inline-flex items-center">
                  ROT-Limited Go-Around Prob.
                  <InfoTip text={QUICK_TIPS.mcGoAround} />
                </div>
                <div
                  className={`mt-1 font-mono tabular-nums text-lg font-bold ${
                    mcResult.ga_prob > GA_LIMIT ? 'text-rose-700' : 'text-emerald-700'
                  }`}
                >
                  {(mcResult.ga_prob * 100).toFixed(3)}%
                </div>
                <div className="text-[11px] font-mono text-slate-500 mt-1">
                  {mcResult.ga_count} events / {mcResult.arr_pairs.toLocaleString()} pairs (Limit
                  0.500%)
                </div>
              </div>

              <div className="p-3 bg-slate-50 rounded-md border border-slate-200/80">
                <div className="text-xs text-slate-500 inline-flex items-center">
                  Pooled MC P95 Delay
                  <InfoTip text={QUICK_TIPS.mcP95} align="right" />
                </div>
                <div className="mt-1 font-mono tabular-nums text-lg font-bold text-slate-900">
                  {formatDuration(mcResult.mc_p95_arr)}{' '}
                  <span className="text-xs font-normal text-slate-400">/</span>{' '}
                  {formatDuration(mcResult.mc_p95_dep)}
                </div>
                <div className="text-[11px] font-mono text-slate-500 mt-1">
                  ARR P95 / DEP P95 · CO₂ {mcResult.mc_co2_total_t.toFixed(1)} t/day
                </div>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

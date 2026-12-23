import React, { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowUpRight } from 'lucide-react';
import { DEMAND_CASES, SCENARIOS, SCENARIO_MAP } from '../sim/constants';
import { formatDuration, runSaturationCapacity, runSimulation } from '../sim/engine';
import {
  DemandCaseId,
  RawFlightRow,
  ScenarioId,
  SequenceMode,
  SimOptions,
  WakeScheme,
} from '../sim/types';
import { InfoTip } from './InfoTip';
import { QUICK_TIPS } from '../sim/glossary';

interface ComparisonViewProps {
  baseFlights: RawFlightRow[];
  options: SimOptions;
  onChangeOptions: (next: Partial<SimOptions>) => void;
  onInspectScenario: (scenario: ScenarioId) => void;
}

export const ComparisonView: React.FC<ComparisonViewProps> = ({
  baseFlights,
  options,
  onChangeOptions,
  onInspectScenario,
}) => {
  const scenarioMetrics = useMemo(() => {
    return SCENARIOS.map((sc) => {
      const res = runSimulation(baseFlights, { ...options, scenario: sc.id });
      return res.metrics;
    });
  }, [
    baseFlights,
    options.demandCase,
    options.wakeScheme,
    options.seqMode,
    options.cpsK,
    options.rotFactor,
    options.csprMixedRule,
  ]);

  const saturationResults = useMemo(() => {
    return SCENARIOS.map((sc) =>
      runSaturationCapacity(baseFlights, sc.id, {
        wakeScheme: options.wakeScheme,
        seqMode: options.seqMode,
        cpsK: options.cpsK,
        rotFactor: options.rotFactor,
        csprMixedRule: options.csprMixedRule,
      })
    );
  }, [
    baseFlights,
    options.wakeScheme,
    options.seqMode,
    options.cpsK,
    options.rotFactor,
    options.csprMixedRule,
  ]);

  const delayChartData = scenarioMetrics.map((m) => ({
    code: SCENARIO_MAP[m.scenario].code + (m.requires16REquipped ? '*' : ''),
    name: SCENARIO_MAP[m.scenario].name,
    avgArrMin: Number((m.avg_arr / 60).toFixed(2)),
    avgDepMin: Number((m.avg_dep / 60).toFixed(2)),
    p95ArrMin: Number((m.p95_arr / 60).toFixed(2)),
  }));

  const satChartData = saturationResults.map((s) => ({
    code: SCENARIO_MAP[s.scenario].code + (SCENARIO_MAP[s.scenario].requires16R ? '*' : ''),
    total: s.total,
    arr: s.arr,
    dep: s.dep,
  }));

  const s3a = scenarioMetrics.find((m) => m.scenario === 'S3A_MIXED_RELAXEDAPRONRULES');
  const s3b = scenarioMetrics.find((m) => m.scenario === 'S3B_MIXED_CURRENTAPRONRULES');

  return (
    <div className="space-y-6">
      {/* Filter Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            All-Scenario Comparison &amp; Saturation Benchmarks
          </h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Live side-by-side evaluation of S0–S5 (* denotes 16R-equipped counterfactual requiring
            approach aids)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {DEMAND_CASES.map((dc) => (
              <button
                key={dc.id}
                type="button"
                onClick={() => onChangeOptions({ demandCase: dc.id as DemandCaseId })}
                className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  options.demandCase === dc.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {dc.id === 'PRESENT'
                  ? 'Present (175k)'
                  : dc.id === 'FY2035_MID'
                  ? 'FY2035 Mid (223k)'
                  : 'FY2035 High (240k)'}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(
              [
                { id: 'legacy', label: 'Legacy' },
                { id: 'wtg', label: 'eWTS (WTG)' },
              ] as { id: WakeScheme; label: string }[]
            ).map((w) => (
              <button
                key={w.id}
                type="button"
                onClick={() => onChangeOptions({ wakeScheme: w.id })}
                className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  options.wakeScheme === w.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {w.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
            {(
              [
                { id: 'fcfs', label: 'FCFS' },
                { id: 'cps', label: `CPS k=${options.cpsK}` },
              ] as { id: SequenceMode; label: string }[]
            ).map((seq) => (
              <button
                key={seq.id}
                type="button"
                onClick={() => onChangeOptions({ seqMode: seq.id })}
                className={`px-2.5 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                  options.seqMode === seq.id
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {seq.label}
              </button>
            ))}
          </div>
        </div>

        <div className="w-full pt-2.5 border-t border-slate-100 text-[11px] text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span><strong className="font-mono text-slate-700">Legacy</strong> = ICAO 3-class wake</span>
          <span aria-hidden="true">·</span>
          <span><strong className="font-mono text-slate-700">eWTS (WTG)</strong> = 7-group wake</span>
          <span aria-hidden="true">·</span>
          <span><strong className="font-mono text-slate-700">FCFS</strong> = First Come, First Served</span>
          <span aria-hidden="true">·</span>
          <span><strong className="font-mono text-slate-700">CPS</strong> = Constrained Position Shifting (max shift k)</span>
          <span aria-hidden="true">·</span>
          <span><strong className="font-mono text-slate-700">P95</strong> = worst-5% delay threshold</span>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* Delay Comparison Chart */}
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Mean Arrival Holding vs Departure Delay (All-Day)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Runway queue delay in minutes · ROT {options.rotFactor.toFixed(2)}× ·{' '}
            {options.wakeScheme.toUpperCase()} / {options.seqMode.toUpperCase()}
          </p>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={delayChartData} margin={{ top: 8, right: 12, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="code"
                  tick={{ fontSize: 11, fill: '#475569', fontFamily: 'Inter, sans-serif' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b', fontFamily: 'Inter, sans-serif' }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: 'Minutes',
                    angle: -90,
                    position: 'insideLeft',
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
                <Bar dataKey="avgArrMin" name="Mean Arrival Holding (min)" fill="#2563eb" radius={[2, 2, 0, 0]} />
                <Bar dataKey="avgDepMin" name="Mean Departure Delay (min)" fill="#0f766e" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Saturation Capacity Chart */}
        <div className="bg-white border border-slate-200 rounded-lg p-4">
          <h2 className="text-sm font-semibold text-slate-900">
            Steady-State Saturation Capacity vs Official FUK Benchmarks
          </h2>
          <p className="text-xs text-slate-500 mt-0.5 mb-4">
            Maximum hourly movements served under 90/hr alternating arrival/departure saturation stream
          </p>
          <div className="h-[290px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={satChartData} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="code"
                  tick={{ fontSize: 11, fill: '#475569', fontFamily: 'Inter, sans-serif' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  domain={[0, 60]}
                  tick={{ fontSize: 11, fill: '#64748b', fontFamily: 'Inter, sans-serif' }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: 'Max mov / hr',
                    angle: -90,
                    position: 'insideLeft',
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
                  y={35}
                  stroke="#94a3b8"
                  strokeDasharray="3 3"
                  label={{ value: '35 Pre-2019', position: 'insideTopRight', fill: '#64748b', fontSize: 10 }}
                />
                <ReferenceLine
                  y={40}
                  stroke="#d97706"
                  strokeDasharray="4 4"
                  label={{ value: '40 Current Slot', position: 'insideTopRight', fill: '#b45309', fontSize: 10 }}
                />
                <ReferenceLine
                  y={45}
                  stroke="#dc2626"
                  strokeDasharray="4 4"
                  label={{ value: '45 MLIT Target', position: 'insideTopLeft', fill: '#b91c1c', fontSize: 10 }}
                />
                <Bar dataKey="arr" stackId="a" name="Arrivals / hr" fill="#2563eb" />
                <Bar dataKey="dep" stackId="a" name="Departures / hr" fill="#64748b" radius={[2, 2, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Apron Convention Cost Insight (S3A vs S3B) */}
      {s3a && s3b && (
        <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <div className="text-xs font-semibold text-slate-900">
              Apron Convention Cost (S3A vs S3B)
            </div>
            <p className="text-xs text-slate-600 mt-1 leading-relaxed">
              Enforcing strict Domestic→16L / International→16R apron assignment (S3B) eliminates{' '}
              <span className="font-mono font-semibold text-slate-900">{s3a.crossings}</span> active
              runway crossings per day, trading off runway queue balancing.
            </p>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-md font-mono tabular-nums text-xs space-y-1">
            <div className="text-slate-500">S3A Mixed (Apron Relaxed)</div>
            <div className="text-sm font-semibold text-slate-900">
              ARR {formatDuration(s3a.avg_arr)} · DEP {formatDuration(s3a.avg_dep)}
            </div>
            <div className="text-slate-500">
              {s3a.crossings} crossings · Curfew breaches: {s3a.curfew_total}
            </div>
          </div>
          <div className="p-3 bg-slate-50 border border-slate-200/80 rounded-md font-mono tabular-nums text-xs space-y-1">
            <div className="text-slate-500">S3B Mixed (Apron Enforced)</div>
            <div className="text-sm font-semibold text-slate-900">
              ARR {formatDuration(s3b.avg_arr)} · DEP {formatDuration(s3b.avg_dep)}
            </div>
            <div className="text-slate-500">
              {s3b.crossings} crossings · Curfew breaches: {s3b.curfew_total}
            </div>
          </div>
        </div>
      )}

      {/* Full Comparison Matrix Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-200">
          <h2 className="text-sm font-semibold text-slate-900">
            Quantitative Performance Matrix — {options.demandCase.replace('_', ' ')}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-4 font-semibold">Scenario</th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Sat. Cap (/hr)
                  <InfoTip text={QUICK_TIPS.satCap} />
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Peak Served
                  <InfoTip text={QUICK_TIPS.throughput} />
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Mean ARR
                  <InfoTip text="Mean arrival airborne holding delay across the day." />
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  P95 ARR
                  <InfoTip text="95th-percentile arrival holding (worst 5% hold longer than this)." />
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Mean DEP
                  <InfoTip text="Mean departure runway queue delay across the day." />
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  P95 DEP
                  <InfoTip text="95th-percentile departure queue delay (worst 5% wait longer)." />
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Crossings
                  <InfoTip text="Cross-apron flights crossing the other active runway (40 s block each)." />
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Curfew (&gt;22:00)
                  <InfoTip text={QUICK_TIPS.curfew} />
                </th>
                <th className="py-2.5 px-3 font-semibold text-right">
                  Delay CO₂ (t)
                  <InfoTip text={QUICK_TIPS.crossingsCo2} align="right" />
                </th>
                <th className="py-2.5 px-4 font-semibold text-right">Inspect</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              {scenarioMetrics.map((m, idx) => {
                const meta = SCENARIO_MAP[m.scenario];
                const sat = saturationResults[idx];
                const isSelected = options.scenario === m.scenario;
                return (
                  <tr
                    key={m.scenario}
                    className={`transition-colors ${
                      isSelected ? 'bg-blue-50/50' : 'hover:bg-slate-50'
                    }`}
                  >
                    <td className="py-2.5 px-4 font-sans">
                      <div className="font-semibold text-slate-900">
                        {meta.code} · {meta.name}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {meta.changiOrigin}
                        {meta.requires16R ? ' · Requires 16R approach aids' : ''}
                      </div>
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-slate-900">
                      {sat.total}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-700">{m.peak_served}</td>
                    <td className="py-2.5 px-3 text-right text-slate-900">
                      {formatDuration(m.avg_arr)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-600">
                      {formatDuration(m.p95_arr)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-900">
                      {formatDuration(m.avg_dep)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-600">
                      {formatDuration(m.p95_dep)}
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-700">{m.crossings}</td>
                    <td
                      className={`py-2.5 px-3 text-right font-semibold ${
                        m.curfew_total > 0 ? 'text-rose-700' : 'text-emerald-700'
                      }`}
                    >
                      {m.curfew_total} ({m.curfew_arr} ARR)
                    </td>
                    <td className="py-2.5 px-3 text-right text-slate-700">
                      {m.co2_total_t.toFixed(1)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-sans">
                      <button
                        type="button"
                        onClick={() => onInspectScenario(m.scenario)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-blue-700 hover:text-blue-900 hover:bg-blue-50 rounded transition-colors whitespace-nowrap cursor-pointer"
                      >
                        Open <ArrowUpRight className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

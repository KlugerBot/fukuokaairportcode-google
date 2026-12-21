import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { DEMAND_CASES, SCENARIOS, SCENARIO_MAP } from '../sim/constants';
import { runSimulation } from '../sim/engine';
import {
  DemandCaseId,
  RawFlightRow,
  SequenceMode,
  SimOptions,
  WakeScheme,
} from '../sim/types';

interface InteractiveStudyFiguresProps {
  baseFlights: RawFlightRow[];
  rotFactor: number;
  csprMixedRule: SimOptions['csprMixedRule'];
  cpsK: number;
}

export const InteractiveStudyFigures: React.FC<InteractiveStudyFiguresProps> = ({
  baseFlights,
  rotFactor,
  csprMixedRule,
  cpsK,
}) => {
  const [demandCase, setDemandCase] = useState<DemandCaseId>('FY2035_MID');
  const [fig1Wake, setFig1Wake] = useState<WakeScheme>('legacy');
  const [fig1Seq, setFig1Seq] = useState<SequenceMode>('fcfs');
  const [fig6Seq, setFig6Seq] = useState<SequenceMode>('fcfs');
  const [fig7Wake, setFig7Wake] = useState<WakeScheme>('legacy');
  const [metricAxis, setMetricAxis] = useState<'arr' | 'dep'>('arr');

  // Identify present-day peak demand hour so Peak Hour matches make_charts.py exactly
  const presentPeakHour = useMemo(() => {
    const counts = new Map<number, number>();
    for (const f of baseFlights) {
      const h = Math.floor(f.sched_sec / 3600);
      counts.set(h, (counts.get(h) ?? 0) + 1);
    }
    let bestH = 17;
    let bestCnt = -1;
    for (const [h, cnt] of counts.entries()) {
      if (cnt > bestCnt) {
        bestCnt = cnt;
        bestH = h;
      }
    }
    return bestH;
  }, [baseFlights]);

  const peakLabel = `${String(presentPeakHour).padStart(2, '0')}:00`;

  // Helper to run all 7 scenarios for any (demandCase, wake, seq)
  const runBatch = (dc: DemandCaseId, wakeScheme: WakeScheme, seqMode: SequenceMode) => {
    return SCENARIOS.map((sc) => {
      const res = runSimulation(baseFlights, {
        scenario: sc.id,
        demandCase: dc,
        wakeScheme,
        seqMode,
        cpsK,
        rotFactor,
        csprMixedRule,
      });
      const peakBucket = res.metrics.hourly.find((b) => b.hour === presentPeakHour);
      return {
        scenario: sc.id,
        code: sc.code + (sc.requires16R ? '*' : ''),
        name: sc.name,
        avgDepS: Math.round(res.metrics.avg_dep),
        avgArrS: Math.round(res.metrics.avg_arr),
        peakDepS: Math.round(peakBucket?.avgDepDelayS ?? 0),
        peakArrS: Math.round(peakBucket?.avgArrDelayS ?? 0),
        p95DepS: Math.round(res.metrics.p95_dep),
        p95ArrS: Math.round(res.metrics.p95_arr),
        curfewTotal: res.metrics.curfew_total,
      };
    });
  };

  // Fig 1: Mean Delays (All-Day & Peak Hour) for active demandCase
  const fig1Data = useMemo(
    () => runBatch(demandCase, fig1Wake, fig1Seq),
    [baseFlights, demandCase, fig1Wake, fig1Seq, cpsK, rotFactor, csprMixedRule, presentPeakHour]
  );

  // Fig 6: Legacy ICAO vs 7-Group WTG (eWTS) for active demandCase
  const fig6Data = useMemo(() => {
    const legacyRows = runBatch(demandCase, 'legacy', fig6Seq);
    const wtgRows = runBatch(demandCase, 'wtg', fig6Seq);
    return legacyRows.map((leg, i) => {
      const wtg = wtgRows[i];
      return {
        scenario: leg.scenario,
        code: leg.code,
        name: leg.name,
        legacyArrS: leg.avgArrS,
        wtgArrS: wtg.avgArrS,
        deltaArrS: wtg.avgArrS - leg.avgArrS,
        deltaArrPct: leg.avgArrS > 0 ? ((wtg.avgArrS - leg.avgArrS) / leg.avgArrS) * 100 : 0,
        legacyDepS: leg.avgDepS,
        wtgDepS: wtg.avgDepS,
        deltaDepS: wtg.avgDepS - leg.avgDepS,
        deltaDepPct: leg.avgDepS > 0 ? ((wtg.avgDepS - leg.avgDepS) / leg.avgDepS) * 100 : 0,
      };
    });
  }, [baseFlights, demandCase, fig6Seq, cpsK, rotFactor, csprMixedRule, presentPeakHour]);

  // Fig 7: CPS vs FCFS Arrival Sequencing for active demandCase
  const fig7Data = useMemo(() => {
    const fcfsRows = runBatch(demandCase, fig7Wake, 'fcfs');
    const cpsRows = runBatch(demandCase, fig7Wake, 'cps');
    return fcfsRows.map((fcfs, i) => {
      const cps = cpsRows[i];
      return {
        scenario: fcfs.scenario,
        code: fcfs.code,
        name: fcfs.name,
        fcfsArrS: fcfs.avgArrS,
        cpsArrS: cps.avgArrS,
        deltaArrS: cps.avgArrS - fcfs.avgArrS,
        deltaArrPct: fcfs.avgArrS > 0 ? ((cps.avgArrS - fcfs.avgArrS) / fcfs.avgArrS) * 100 : 0,
        fcfsDepS: fcfs.avgDepS,
        cpsDepS: cps.avgDepS,
        deltaDepS: cps.avgDepS - fcfs.avgDepS,
        deltaDepPct: fcfs.avgDepS > 0 ? ((cps.avgDepS - fcfs.avgDepS) / fcfs.avgDepS) * 100 : 0,
      };
    });
  }, [baseFlights, demandCase, fig7Wake, cpsK, rotFactor, csprMixedRule, presentPeakHour]);

  const activeCaseMeta = DEMAND_CASES.find((d) => d.id === demandCase)!;

  return (
    <div className="space-y-6">
      {/* Shared Demand Case Selector */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Live Simulated Study Figures — All Demand Cases (Fig 1 · Fig 6 · Fig 7)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Active demand case: <span className="font-semibold text-slate-800">{activeCaseMeta.label}</span> ({(activeCaseMeta.annualMovements / 1000).toFixed(0)}k mov/yr) · Peak hour {peakLabel} JST · ROT {rotFactor.toFixed(2)}× · Delays in seconds
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
          {DEMAND_CASES.map((dc) => (
            <button
              key={dc.id}
              type="button"
              onClick={() => setDemandCase(dc.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                demandCase === dc.id
                  ? 'bg-slate-900 text-white shadow-xs'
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
      </div>

      {/* FIG 1: MEAN DELAYS (ALL-DAY & PEAK HOUR) */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <div className="text-xs font-mono text-blue-700 font-semibold">
              Fig 1 · {activeCaseMeta.label}
            </div>
            <h3 className="text-base font-semibold text-slate-900 mt-0.5">
              Mean Departure Delay &amp; Arrival Holding — All-Day vs Peak Hour ({peakLabel} JST)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Deterministic runway queue delays (seconds) across all seven scenarios (* denotes 16R-equipped counterfactual).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {(['legacy', 'wtg'] as WakeScheme[]).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setFig1Wake(w)}
                  className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
                    fig1Wake === w ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {w === 'legacy' ? 'Legacy ICAO' : '7-Group eWTS'}
                </button>
              ))}
            </div>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {(['fcfs', 'cps'] as SequenceMode[]).map((s) => (
                <button
                  key={s}
                  type="button"
                  onClick={() => setFig1Seq(s)}
                  className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
                    fig1Seq === s ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {s === 'fcfs' ? 'FCFS' : `CPS (k=${cpsK})`}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          {/* Fig 1A: All-Day */}
          <div>
            <h4 className="text-xs font-semibold text-slate-800 mb-2">
              Fig 1A. All-Day Mean Delays (07:00–22:00 JST)
            </h4>
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={fig1Data} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="code"
                    tick={{ fontSize: 11, fill: '#475569', fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b', fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                    label={{
                      value: 'Seconds',
                      angle: -90,
                      position: 'insideLeft',
                      style: { fontSize: 11, fill: '#64748b' },
                    }}
                  />
                  <Tooltip
                    formatter={(val: number) => `${val} s`}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e2e8f0',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="avgDepS" name="Avg Departure Delay (s)" fill="#0f766e" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="avgArrS" name="Avg Arrival Holding (s)" fill="#2563eb" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Fig 1B: Peak Hour */}
          <div>
            <h4 className="text-xs font-semibold text-slate-800 mb-2">
              Fig 1B. Peak-Hour Mean Delays (Scheduled in {peakLabel} JST)
            </h4>
            <div className="h-[270px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={fig1Data} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                  <XAxis
                    dataKey="code"
                    tick={{ fontSize: 11, fill: '#475569', fontFamily: 'JetBrains Mono' }}
                    axisLine={{ stroke: '#cbd5e1' }}
                    tickLine={false}
                  />
                  <YAxis
                    tick={{ fontSize: 11, fill: '#64748b', fontFamily: 'JetBrains Mono' }}
                    axisLine={false}
                    tickLine={false}
                    label={{
                      value: 'Seconds',
                      angle: -90,
                      position: 'insideLeft',
                      style: { fontSize: 11, fill: '#64748b' },
                    }}
                  />
                  <Tooltip
                    formatter={(val: number) => `${val} s`}
                    contentStyle={{
                      backgroundColor: '#ffffff',
                      borderColor: '#e2e8f0',
                      borderRadius: '6px',
                      fontSize: '12px',
                      fontFamily: 'JetBrains Mono, monospace',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Bar dataKey="peakDepS" name="Peak Departure Delay (s)" fill="#0f766e" radius={[2, 2, 0, 0]} />
                  <Bar dataKey="peakArrS" name="Peak Arrival Holding (s)" fill="#2563eb" radius={[2, 2, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>

        <div className="overflow-x-auto pt-2 border-t border-slate-100">
          <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-sans">
                <th className="py-2 px-3 font-semibold">Scenario</th>
                <th className="py-2 px-3 font-semibold text-right">All-Day DEP (s)</th>
                <th className="py-2 px-3 font-semibold text-right">All-Day ARR (s)</th>
                <th className="py-2 px-3 font-semibold text-right">Peak {peakLabel} DEP (s)</th>
                <th className="py-2 px-3 font-semibold text-right">Peak {peakLabel} ARR (s)</th>
                <th className="py-2 px-3 font-semibold text-right">P95 DEP (s)</th>
                <th className="py-2 px-3 font-semibold text-right">P95 ARR (s)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {fig1Data.map((r) => (
                <tr key={r.scenario} className="hover:bg-slate-50">
                  <td className="py-1.5 px-3 font-sans font-medium text-slate-900">
                    {r.code} · {r.name}
                  </td>
                  <td className="py-1.5 px-3 text-right text-slate-900">{r.avgDepS}</td>
                  <td className="py-1.5 px-3 text-right text-slate-900">{r.avgArrS}</td>
                  <td className="py-1.5 px-3 text-right text-teal-800 font-semibold">{r.peakDepS}</td>
                  <td className="py-1.5 px-3 text-right text-blue-700 font-semibold">{r.peakArrS}</td>
                  <td className="py-1.5 px-3 text-right text-slate-600">{r.p95DepS}</td>
                  <td className="py-1.5 px-3 text-right text-slate-600">{r.p95ArrS}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* FIG 6 & FIG 7 SIDE BY SIDE OR STACKED */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        {/* FIG 6: LEGACY ICAO VS 7-GROUP WTG (eWTS) */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <div className="text-xs font-mono text-blue-700 font-semibold">
                Fig 6 · {activeCaseMeta.label}
              </div>
              <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                Legacy ICAO vs 7-Group WTG (JCAB eWTS)
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Impact of replacing 3-class ICAO wake minima with 7-group eWTS across all scenarios.
              </p>
            </div>

            <div className="flex items-center gap-2">
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                {(['arr', 'dep'] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setMetricAxis(m)}
                    className={`px-2 py-1 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
                      metricAxis === m ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {m === 'arr' ? 'Arrivals' : 'Departures'}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
                {(['fcfs', 'cps'] as SequenceMode[]).map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setFig6Seq(s)}
                    className={`px-2 py-1 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
                      fig6Seq === s ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                    }`}
                  >
                    {s.toUpperCase()}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={fig6Data} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="code"
                  tick={{ fontSize: 11, fill: '#475569', fontFamily: 'JetBrains Mono' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b', fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: 'Seconds',
                    angle: -90,
                    position: 'insideLeft',
                    style: { fontSize: 11, fill: '#64748b' },
                  }}
                />
                <Tooltip
                  formatter={(val: number) => `${val} s`}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e2e8f0',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey={metricAxis === 'arr' ? 'legacyArrS' : 'legacyDepS'}
                  name={`Legacy ICAO (${metricAxis === 'arr' ? 'ARR' : 'DEP'} s)`}
                  fill="#64748b"
                  radius={[2, 2, 0, 0]}
                />
                <Bar
                  dataKey={metricAxis === 'arr' ? 'wtgArrS' : 'wtgDepS'}
                  name={`7-Group eWTS (${metricAxis === 'arr' ? 'ARR' : 'DEP'} s)`}
                  fill="#2563eb"
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto pt-2 border-t border-slate-100">
            <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-sans">
                  <th className="py-1.5 px-2.5 font-semibold">Scenario</th>
                  <th className="py-1.5 px-2.5 font-semibold text-right">Legacy ARR</th>
                  <th className="py-1.5 px-2.5 font-semibold text-right">eWTS ARR</th>
                  <th className="py-1.5 px-2.5 font-semibold text-right">Δ ARR</th>
                  <th className="py-1.5 px-2.5 font-semibold text-right">Legacy DEP</th>
                  <th className="py-1.5 px-2.5 font-semibold text-right">eWTS DEP</th>
                  <th className="py-1.5 px-2.5 font-semibold text-right">Δ DEP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {fig6Data.map((r) => (
                  <tr key={r.scenario} className="hover:bg-slate-50">
                    <td className="py-1.5 px-2.5 font-semibold text-slate-900">{r.code}</td>
                    <td className="py-1.5 px-2.5 text-right text-slate-600">{r.legacyArrS}s</td>
                    <td className="py-1.5 px-2.5 text-right text-slate-900">{r.wtgArrS}s</td>
                    <td
                      className={`py-1.5 px-2.5 text-right font-semibold ${
                        r.deltaArrS <= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {r.deltaArrS > 0 ? '+' : ''}
                      {r.deltaArrS}s ({r.deltaArrPct.toFixed(0)}%)
                    </td>
                    <td className="py-1.5 px-2.5 text-right text-slate-600">{r.legacyDepS}s</td>
                    <td className="py-1.5 px-2.5 text-right text-slate-900">{r.wtgDepS}s</td>
                    <td
                      className={`py-1.5 px-2.5 text-right font-semibold ${
                        r.deltaDepS <= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {r.deltaDepS > 0 ? '+' : ''}
                      {r.deltaDepS}s
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* FIG 7: CPS VS FCFS ARRIVAL SEQUENCING */}
        <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
            <div>
              <div className="text-xs font-mono text-blue-700 font-semibold">
                Fig 7 · {activeCaseMeta.label}
              </div>
              <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                CPS (k={cpsK}) vs FCFS Arrival Sequencing
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Arrival delay reduction via Constrained Position Shifting DP (Balakrishnan &amp; Chandran, 2010).
              </p>
            </div>

            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {(['legacy', 'wtg'] as WakeScheme[]).map((w) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => setFig7Wake(w)}
                  className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
                    fig7Wake === w ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {w === 'legacy' ? 'Legacy ICAO' : '7-Group eWTS'}
                </button>
              ))}
            </div>
          </div>

          <div className="h-[260px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={fig7Data} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                <XAxis
                  dataKey="code"
                  tick={{ fontSize: 11, fill: '#475569', fontFamily: 'JetBrains Mono' }}
                  axisLine={{ stroke: '#cbd5e1' }}
                  tickLine={false}
                />
                <YAxis
                  tick={{ fontSize: 11, fill: '#64748b', fontFamily: 'JetBrains Mono' }}
                  axisLine={false}
                  tickLine={false}
                  label={{
                    value: 'Seconds',
                    angle: -90,
                    position: 'insideLeft',
                    style: { fontSize: 11, fill: '#64748b' },
                  }}
                />
                <Tooltip
                  formatter={(val: number) => `${val} s`}
                  contentStyle={{
                    backgroundColor: '#ffffff',
                    borderColor: '#e2e8f0',
                    borderRadius: '6px',
                    fontSize: '12px',
                    fontFamily: 'JetBrains Mono, monospace',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey={metricAxis === 'arr' ? 'fcfsArrS' : 'fcfsDepS'}
                  name={`FCFS (${metricAxis === 'arr' ? 'ARR' : 'DEP'} s)`}
                  fill="#94a3b8"
                  radius={[2, 2, 0, 0]}
                />
                <Bar
                  dataKey={metricAxis === 'arr' ? 'cpsArrS' : 'cpsDepS'}
                  name={`CPS k=${cpsK} (${metricAxis === 'arr' ? 'ARR' : 'DEP'} s)`}
                  fill="#0f766e"
                  radius={[2, 2, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>

          <div className="overflow-x-auto pt-2 border-t border-slate-100">
            <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-sans">
                  <th className="py-1.5 px-2.5 font-semibold">Scenario</th>
                  <th className="py-1.5 px-2.5 font-semibold text-right">FCFS ARR</th>
                  <th className="py-1.5 px-2.5 font-semibold text-right">CPS ARR</th>
                  <th className="py-1.5 px-2.5 font-semibold text-right">Δ ARR</th>
                  <th className="py-1.5 px-2.5 font-semibold text-right">FCFS DEP</th>
                  <th className="py-1.5 px-2.5 font-semibold text-right">CPS DEP</th>
                  <th className="py-1.5 px-2.5 font-semibold text-right">Δ DEP</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {fig7Data.map((r) => (
                  <tr key={r.scenario} className="hover:bg-slate-50">
                    <td className="py-1.5 px-2.5 font-semibold text-slate-900">{r.code}</td>
                    <td className="py-1.5 px-2.5 text-right text-slate-600">{r.fcfsArrS}s</td>
                    <td className="py-1.5 px-2.5 text-right text-slate-900">{r.cpsArrS}s</td>
                    <td
                      className={`py-1.5 px-2.5 text-right font-semibold ${
                        r.deltaArrS <= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {r.deltaArrS > 0 ? '+' : ''}
                      {r.deltaArrS}s ({r.deltaArrPct.toFixed(0)}%)
                    </td>
                    <td className="py-1.5 px-2.5 text-right text-slate-600">{r.fcfsDepS}s</td>
                    <td className="py-1.5 px-2.5 text-right text-slate-900">{r.cpsDepS}s</td>
                    <td
                      className={`py-1.5 px-2.5 text-right font-semibold ${
                        r.deltaDepS <= 0 ? 'text-emerald-700' : 'text-rose-700'
                      }`}
                    >
                      {r.deltaDepS > 0 ? '+' : ''}
                      {r.deltaDepS}s
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
};

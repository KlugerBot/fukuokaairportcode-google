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
import { DEMAND_CASES, SCENARIOS } from '../sim/constants';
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

type DemandFilter = 'ALL' | DemandCaseId;

interface BatchRow {
  scenario: string;
  code: string;
  name: string;
  avgDepS: number;
  avgArrS: number;
  peakDepS: number;
  peakArrS: number;
  p95DepS: number;
  p95ArrS: number;
  curfewTotal: number;
}

interface Fig6Row {
  scenario: string;
  code: string;
  name: string;
  legacyArrS: number;
  wtgArrS: number;
  deltaArrS: number;
  deltaArrPct: number;
  legacyDepS: number;
  wtgDepS: number;
  deltaDepS: number;
  deltaDepPct: number;
}

interface Fig7Row {
  scenario: string;
  code: string;
  name: string;
  fcfsArrS: number;
  cpsArrS: number;
  deltaArrS: number;
  deltaArrPct: number;
  fcfsDepS: number;
  cpsDepS: number;
  deltaDepS: number;
  deltaDepPct: number;
}

const FIG1_LABELS: Record<DemandCaseId, { allDay: string; peak: string; short: string }> = {
  PRESENT: { allDay: 'Fig 1A', peak: 'Fig 1B', short: 'Present-Day (175k mov/yr)' },
  FY2035_MID: { allDay: 'Fig 1C', peak: 'Fig 1D', short: 'FY2035 Mid (223k mov/yr)' },
  FY2035_HIGH: { allDay: 'Fig 1E', peak: 'Fig 1F', short: 'FY2035 High (240k mov/yr)' },
};

const FIG6_LABELS: Record<DemandCaseId, string> = {
  PRESENT: 'Fig 6A · Present-Day (175k)',
  FY2035_MID: 'Fig 6B · FY2035 Mid (223k)',
  FY2035_HIGH: 'Fig 6C · FY2035 High (240k)',
};

const FIG7_LABELS: Record<DemandCaseId, string> = {
  PRESENT: 'Fig 7A · Present-Day (175k)',
  FY2035_MID: 'Fig 7B · FY2035 Mid (223k)',
  FY2035_HIGH: 'Fig 7C · FY2035 High (240k)',
};

export const InteractiveStudyFigures: React.FC<InteractiveStudyFiguresProps> = ({
  baseFlights,
  rotFactor,
  csprMixedRule,
  cpsK,
}) => {
  const [demandFilter, setDemandFilter] = useState<DemandFilter>('ALL');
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

  const visibleCaseIds: DemandCaseId[] = useMemo(
    () => (demandFilter === 'ALL' ? DEMAND_CASES.map((d) => d.id) : [demandFilter]),
    [demandFilter]
  );

  // Helper to run all 7 scenarios for any (demandCase, wake, seq)
  const runBatch = (
    dc: DemandCaseId,
    wakeScheme: WakeScheme,
    seqMode: SequenceMode
  ): BatchRow[] => {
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

  // Fig 1 data across visible demand cases
  const fig1ByCase = useMemo(() => {
    const map: Record<DemandCaseId, BatchRow[]> = {
      PRESENT: [],
      FY2035_MID: [],
      FY2035_HIGH: [],
    };
    for (const dc of visibleCaseIds) {
      map[dc] = runBatch(dc, fig1Wake, fig1Seq);
    }
    return map;
  }, [baseFlights, visibleCaseIds, fig1Wake, fig1Seq, cpsK, rotFactor, csprMixedRule, presentPeakHour]);

  // Fig 6 data across visible demand cases
  const fig6ByCase = useMemo(() => {
    const map: Record<DemandCaseId, Fig6Row[]> = {
      PRESENT: [],
      FY2035_MID: [],
      FY2035_HIGH: [],
    };
    for (const dc of visibleCaseIds) {
      const legacyRows = runBatch(dc, 'legacy', fig6Seq);
      const wtgRows = runBatch(dc, 'wtg', fig6Seq);
      map[dc] = legacyRows.map((leg, i) => {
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
    }
    return map;
  }, [baseFlights, visibleCaseIds, fig6Seq, cpsK, rotFactor, csprMixedRule, presentPeakHour]);

  // Fig 7 data across visible demand cases
  const fig7ByCase = useMemo(() => {
    const map: Record<DemandCaseId, Fig7Row[]> = {
      PRESENT: [],
      FY2035_MID: [],
      FY2035_HIGH: [],
    };
    for (const dc of visibleCaseIds) {
      const fcfsRows = runBatch(dc, fig7Wake, 'fcfs');
      const cpsRows = runBatch(dc, fig7Wake, 'cps');
      map[dc] = fcfsRows.map((fcfs, i) => {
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
    }
    return map;
  }, [baseFlights, visibleCaseIds, fig7Wake, cpsK, rotFactor, csprMixedRule, presentPeakHour]);

  const activeCaseSummary =
    demandFilter === 'ALL'
      ? 'All 3 Demand Cases (Present 175k · FY2035 Mid 223k · FY2035 High 240k)'
      : (() => {
          const meta = DEMAND_CASES.find((d) => d.id === demandFilter)!;
          return `${meta.label} (${(meta.annualMovements / 1000).toFixed(0)}k mov/yr)`;
        })();

  return (
    <div className="space-y-6">
      {/* Shared Demand Case Selector */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            Live Simulated Study Figures — Present, FY2035 Mid &amp; FY2035 High (Fig 1 · Fig 6 · Fig 7)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Showing: <span className="font-semibold text-slate-800">{activeCaseSummary}</span> · Peak hour {peakLabel} JST · ROT {rotFactor.toFixed(2)}× · Delays in seconds
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
          <button
            type="button"
            onClick={() => setDemandFilter('ALL')}
            className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              demandFilter === 'ALL'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            All 3 Cases
          </button>
          {DEMAND_CASES.map((dc) => (
            <button
              key={dc.id}
              type="button"
              onClick={() => setDemandFilter(dc.id)}
              className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                demandFilter === dc.id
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

      {/* FIG 1: MEAN DELAYS (ALL-DAY & PEAK HOUR) ACROSS SELECTED DEMAND CASES */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <div className="text-xs font-mono text-blue-700 font-semibold">
              Fig 1A–1F · Mean Delays (All-Day &amp; Peak Hour)
            </div>
            <h3 className="text-base font-semibold text-slate-900 mt-0.5">
              Mean Departure Delay &amp; Arrival Holding — All-Day vs Peak Hour ({peakLabel} JST)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Deterministic runway queue delays (seconds) across all seven scenarios for Present-Day, FY2035 Mid, and FY2035 High (* denotes 16R-equipped counterfactual; FCFS = First Come, First Served; CPS = Constrained Position Shifting).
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

        <div className="space-y-6">
          {visibleCaseIds.map((dc) => {
            const rows = fig1ByCase[dc];
            const lbl = FIG1_LABELS[dc];
            return (
              <div
                key={dc}
                className="border border-slate-200 rounded-lg p-4 bg-slate-50/40 space-y-4"
              >
                <div className="flex items-center justify-between gap-2 border-b border-slate-200 pb-2">
                  <div className="text-sm font-semibold text-slate-900">
                    {lbl.short}
                  </div>
                  <div className="text-xs font-mono text-slate-500">
                    {lbl.allDay} (All-Day) · {lbl.peak} (Peak {peakLabel})
                  </div>
                </div>

                <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
                  {/* All-Day */}
                  <div className="bg-white border border-slate-200 rounded-md p-3">
                    <h4 className="text-xs font-semibold text-slate-800 mb-2">
                      {lbl.allDay}. All-Day Mean Delays (07:00–22:00 JST)
                    </h4>
                    <div className="h-[245px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={rows} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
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
                              fontFamily: 'Inter, sans-serif',
                            }}
                          />
                          <Legend wrapperStyle={{ fontSize: '12px' }} />
                          <Bar dataKey="avgDepS" name="Avg Departure Delay (s)" fill="#0f766e" radius={[2, 2, 0, 0]} />
                          <Bar dataKey="avgArrS" name="Avg Arrival Holding (s)" fill="#2563eb" radius={[2, 2, 0, 0]} />
                        </BarChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  {/* Peak Hour */}
                  <div className="bg-white border border-slate-200 rounded-md p-3">
                    <h4 className="text-xs font-semibold text-slate-800 mb-2">
                      {lbl.peak}. Peak-Hour Mean Delays (Scheduled in {peakLabel} JST)
                    </h4>
                    <div className="h-[245px] w-full">
                      <ResponsiveContainer width="100%" height="100%">
                        <BarChart data={rows} margin={{ top: 8, right: 12, left: 4, bottom: 4 }}>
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
                              fontFamily: 'Inter, sans-serif',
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

                <div className="overflow-x-auto bg-white border border-slate-200 rounded-md">
                  <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-sans">
                        <th className="py-1.5 px-3 font-semibold">Scenario</th>
                        <th className="py-1.5 px-3 font-semibold text-right">All-Day DEP (s)</th>
                        <th className="py-1.5 px-3 font-semibold text-right">All-Day ARR (s)</th>
                        <th className="py-1.5 px-3 font-semibold text-right">Peak {peakLabel} DEP (s)</th>
                        <th className="py-1.5 px-3 font-semibold text-right">Peak {peakLabel} ARR (s)</th>
                        <th className="py-1.5 px-3 font-semibold text-right">P95 DEP (s)</th>
                        <th className="py-1.5 px-3 font-semibold text-right">P95 ARR (s)</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {rows.map((r) => (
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
              </div>
            );
          })}
        </div>
      </section>

      {/* FIG 6: LEGACY ICAO VS 7-GROUP WTG (eWTS) ACROSS ALL DEMAND CASES */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <div className="text-xs font-mono text-blue-700 font-semibold">
              Fig 6A–6C · Legacy ICAO vs 7-Group WTG (JCAB eWTS)
            </div>
            <h3 className="text-base font-semibold text-slate-900 mt-0.5">
              Wake-Turbulence Separation Scheme Comparison Across Demand Cases
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Legacy = ICAO 3-class (Heavy/Medium/Light) vs. eWTS = modern 7-group Wake Turbulence Groups (A–G) used at Haneda &amp; Narita.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {(['arr', 'dep'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMetricAxis(m)}
                  className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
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
                  className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
                    fig6Seq === s ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {s.toUpperCase()}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div
          className={`grid gap-5 ${
            visibleCaseIds.length === 3 ? 'grid-cols-1 xl:grid-cols-3' : 'grid-cols-1'
          }`}
        >
          {visibleCaseIds.map((dc) => {
            const rows = fig6ByCase[dc];
            return (
              <div
                key={dc}
                className="border border-slate-200 rounded-lg p-4 bg-slate-50/40 flex flex-col gap-3"
              >
                <div className="text-xs font-mono font-semibold text-slate-800 border-b border-slate-200 pb-2">
                  {FIG6_LABELS[dc]}
                </div>

                <div className="bg-white border border-slate-200 rounded-md p-2.5 h-[245px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="code"
                        tick={{ fontSize: 10, fill: '#475569', fontFamily: 'Inter, sans-serif' }}
                        axisLine={{ stroke: '#cbd5e1' }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: '#64748b', fontFamily: 'Inter, sans-serif' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(val: number) => `${val} s`}
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#e2e8f0',
                          borderRadius: '6px',
                          fontSize: '12px',
                          fontFamily: 'Inter, sans-serif',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar
                        dataKey={metricAxis === 'arr' ? 'legacyArrS' : 'legacyDepS'}
                        name={`Legacy (${metricAxis === 'arr' ? 'ARR' : 'DEP'})`}
                        fill="#64748b"
                        radius={[2, 2, 0, 0]}
                      />
                      <Bar
                        dataKey={metricAxis === 'arr' ? 'wtgArrS' : 'wtgDepS'}
                        name={`eWTS (${metricAxis === 'arr' ? 'ARR' : 'DEP'})`}
                        fill="#2563eb"
                        radius={[2, 2, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="overflow-x-auto bg-white border border-slate-200 rounded-md">
                  <table className="w-full text-left border-collapse text-[11px] font-mono tabular-nums">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-sans">
                        <th className="py-1.5 px-1.5 font-semibold whitespace-nowrap">Scen</th>
                        <th className="py-1.5 px-1.5 font-semibold text-right whitespace-nowrap">Leg ARR</th>
                        <th className="py-1.5 px-1.5 font-semibold text-right whitespace-nowrap">eWTS ARR</th>
                        <th className="py-1.5 px-1.5 font-semibold text-right whitespace-nowrap">Δ ARR</th>
                        <th className="py-1.5 px-1.5 font-semibold text-right whitespace-nowrap border-l border-slate-200">Leg DEP</th>
                        <th className="py-1.5 px-1.5 font-semibold text-right whitespace-nowrap">eWTS DEP</th>
                        <th className="py-1.5 px-1.5 font-semibold text-right whitespace-nowrap">Δ DEP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {rows.map((r) => (
                        <tr key={r.scenario} className="hover:bg-slate-50">
                          <td className="py-1 px-1.5 font-semibold text-slate-900 whitespace-nowrap">{r.code}</td>
                          <td className="py-1 px-1.5 text-right text-slate-600 whitespace-nowrap">{r.legacyArrS}s</td>
                          <td className="py-1 px-1.5 text-right text-slate-900 whitespace-nowrap">{r.wtgArrS}s</td>
                          <td
                            className={`py-1 px-1.5 text-right font-semibold whitespace-nowrap ${
                              r.deltaArrS <= 0 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {r.deltaArrS > 0 ? '+' : ''}
                            {r.deltaArrS}s
                          </td>
                          <td className="py-1 px-1.5 text-right text-slate-600 whitespace-nowrap border-l border-slate-200">{r.legacyDepS}s</td>
                          <td className="py-1 px-1.5 text-right text-slate-900 whitespace-nowrap">{r.wtgDepS}s</td>
                          <td
                            className={`py-1 px-1.5 text-right font-semibold whitespace-nowrap ${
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
              </div>
            );
          })}
        </div>
      </section>

      {/* FIG 7: CPS VS FCFS ARRIVAL SEQUENCING ACROSS ALL DEMAND CASES */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <div className="text-xs font-mono text-blue-700 font-semibold">
              Fig 7A–7C · CPS (k={cpsK}) vs FCFS Arrival Sequencing
            </div>
            <h3 className="text-base font-semibold text-slate-900 mt-0.5">
              Constrained Position Shifting vs First Come, First Served Across Demand Cases
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              FCFS (First Come, First Served) vs. CPS (Constrained Position Shifting, moving arrivals up to k={cpsK} places to pack wake gaps tighter).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {(['arr', 'dep'] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setMetricAxis(m)}
                  className={`px-2.5 py-1 text-xs font-medium rounded whitespace-nowrap cursor-pointer ${
                    metricAxis === m ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                  }`}
                >
                  {m === 'arr' ? 'Arrivals' : 'Departures'}
                </button>
              ))}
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
        </div>

        <div
          className={`grid gap-5 ${
            visibleCaseIds.length === 3 ? 'grid-cols-1 xl:grid-cols-3' : 'grid-cols-1'
          }`}
        >
          {visibleCaseIds.map((dc) => {
            const rows = fig7ByCase[dc];
            return (
              <div
                key={dc}
                className="border border-slate-200 rounded-lg p-4 bg-slate-50/40 flex flex-col gap-3"
              >
                <div className="text-xs font-mono font-semibold text-slate-800 border-b border-slate-200 pb-2">
                  {FIG7_LABELS[dc]}
                </div>

                <div className="bg-white border border-slate-200 rounded-md p-2.5 h-[245px] w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={rows} margin={{ top: 8, right: 8, left: 0, bottom: 4 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis
                        dataKey="code"
                        tick={{ fontSize: 10, fill: '#475569', fontFamily: 'Inter, sans-serif' }}
                        axisLine={{ stroke: '#cbd5e1' }}
                        tickLine={false}
                      />
                      <YAxis
                        tick={{ fontSize: 10, fill: '#64748b', fontFamily: 'Inter, sans-serif' }}
                        axisLine={false}
                        tickLine={false}
                      />
                      <Tooltip
                        formatter={(val: number) => `${val} s`}
                        contentStyle={{
                          backgroundColor: '#ffffff',
                          borderColor: '#e2e8f0',
                          borderRadius: '6px',
                          fontSize: '12px',
                          fontFamily: 'Inter, sans-serif',
                        }}
                      />
                      <Legend wrapperStyle={{ fontSize: '11px' }} />
                      <Bar
                        dataKey={metricAxis === 'arr' ? 'fcfsArrS' : 'fcfsDepS'}
                        name={`FCFS (${metricAxis === 'arr' ? 'ARR' : 'DEP'})`}
                        fill="#94a3b8"
                        radius={[2, 2, 0, 0]}
                      />
                      <Bar
                        dataKey={metricAxis === 'arr' ? 'cpsArrS' : 'cpsDepS'}
                        name={`CPS k=${cpsK} (${metricAxis === 'arr' ? 'ARR' : 'DEP'})`}
                        fill="#0f766e"
                        radius={[2, 2, 0, 0]}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                </div>

                <div className="overflow-x-auto bg-white border border-slate-200 rounded-md">
                  <table className="w-full text-left border-collapse text-[11px] font-mono tabular-nums">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-sans">
                        <th className="py-1.5 px-1.5 font-semibold whitespace-nowrap">Scen</th>
                        <th className="py-1.5 px-1.5 font-semibold text-right whitespace-nowrap">FCFS ARR</th>
                        <th className="py-1.5 px-1.5 font-semibold text-right whitespace-nowrap">CPS ARR</th>
                        <th className="py-1.5 px-1.5 font-semibold text-right whitespace-nowrap">Δ ARR</th>
                        <th className="py-1.5 px-1.5 font-semibold text-right whitespace-nowrap border-l border-slate-200">FCFS DEP</th>
                        <th className="py-1.5 px-1.5 font-semibold text-right whitespace-nowrap">CPS DEP</th>
                        <th className="py-1.5 px-1.5 font-semibold text-right whitespace-nowrap">Δ DEP</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {rows.map((r) => (
                        <tr key={r.scenario} className="hover:bg-slate-50">
                          <td className="py-1 px-1.5 font-semibold text-slate-900 whitespace-nowrap">{r.code}</td>
                          <td className="py-1 px-1.5 text-right text-slate-600 whitespace-nowrap">{r.fcfsArrS}s</td>
                          <td className="py-1 px-1.5 text-right text-slate-900 whitespace-nowrap">{r.cpsArrS}s</td>
                          <td
                            className={`py-1 px-1.5 text-right font-semibold whitespace-nowrap ${
                              r.deltaArrS <= 0 ? 'text-emerald-700' : 'text-rose-700'
                            }`}
                          >
                            {r.deltaArrS > 0 ? '+' : ''}
                            {r.deltaArrS}s
                          </td>
                          <td className="py-1 px-1.5 text-right text-slate-600 whitespace-nowrap border-l border-slate-200">{r.fcfsDepS}s</td>
                          <td className="py-1 px-1.5 text-right text-slate-900 whitespace-nowrap">{r.cpsDepS}s</td>
                          <td
                            className={`py-1 px-1.5 text-right font-semibold whitespace-nowrap ${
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
              </div>
            );
          })}
        </div>
      </section>
    </div>
  );
};

import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { OP_END_S, SCENARIO_MAP } from '../sim/constants';
import { formatDuration, formatTimeHMS } from '../sim/engine';
import { generateResultsCsv, triggerDownload } from '../sim/scnExporter';
import { buildArrivalSeparationMap } from '../sim/separation';
import { SimFlight, SimMetrics } from '../sim/types';

interface ScheduleViewProps {
  flights: SimFlight[];
  metrics: SimMetrics;
}

export const ScheduleView: React.FC<ScheduleViewProps> = ({ flights, metrics }) => {
  const [query, setQuery] = useState('');
  const [movFilter, setMovFilter] = useState<'ALL' | 'ARR' | 'DEP'>('ALL');
  const [sectorFilter, setSectorFilter] = useState<'ALL' | 'DOM' | 'INT'>('ALL');
  const [rwyFilter, setRwyFilter] = useState<'ALL' | '16L' | '16R'>('ALL');
  const [onlyFlagged, setOnlyFlagged] = useState<'NONE' | 'CURFEW' | 'XING'>('NONE');
  const [sortBy, setSortBy] = useState<'actual' | 'delay' | 'sched'>('actual');

  // Compute exact arrival-to-arrival separation from the full sequenced stream
  const arrivalSepMap = useMemo(
    () => buildArrivalSeparationMap(flights, metrics.wakeScheme),
    [flights, metrics.wakeScheme]
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = flights.filter((f) => {
      if (movFilter !== 'ALL' && f.movement !== movFilter) return false;
      if (sectorFilter !== 'ALL' && f.sector !== sectorFilter) return false;
      if (rwyFilter !== 'ALL' && f.runway !== rwyFilter) return false;
      if (onlyFlagged === 'CURFEW' && f.actual_sec <= OP_END_S) return false;
      if (onlyFlagged === 'XING' && f.xing_rwy === null) return false;
      if (q) {
        const hay = `${f.flight_no} ${f.route} ${f.iata} ${f.icao_type}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === 'delay') return b.delay_s - a.delay_s;
      if (sortBy === 'sched') return a.sched_sec - b.sched_sec;
      return a.actual_sec - b.actual_sec;
    });
  }, [flights, query, movFilter, sectorFilter, rwyFilter, onlyFlagged, sortBy]);

  const handleExportCsv = () => {
    const csv = generateResultsCsv(filtered, arrivalSepMap);
    triggerDownload(
      `results_${metrics.scenario}_${metrics.demandCase}.csv`,
      csv,
      'text/csv;charset=utf-8'
    );
  };

  return (
    <div className="space-y-4">
      {/* Header & Filters */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-lg font-semibold text-slate-900">
              Sequenced Flight Schedule &amp; Runway Assignment
            </h1>
            <p className="text-xs text-slate-500 mt-0.5">
              {SCENARIO_MAP[metrics.scenario].code} · {SCENARIO_MAP[metrics.scenario].name} ·{' '}
              {metrics.demandCase.replace('_', ' ')} · Showing {filtered.length} of {flights.length}{' '}
              movements
            </p>
          </div>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export Results CSV
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative flex-1 min-w-[220px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search callsign, route, IATA, or aircraft type…"
              className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-600 focus:bg-white"
            />
          </div>

          <select
            value={movFilter}
            onChange={(e) => setMovFilter(e.target.value as 'ALL' | 'ARR' | 'DEP')}
            aria-label="Filter movement type"
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-700"
          >
            <option value="ALL">All Movements</option>
            <option value="ARR">Arrivals Only</option>
            <option value="DEP">Departures Only</option>
          </select>

          <select
            value={sectorFilter}
            onChange={(e) => setSectorFilter(e.target.value as 'ALL' | 'DOM' | 'INT')}
            aria-label="Filter sector"
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-700"
          >
            <option value="ALL">All Sectors</option>
            <option value="DOM">Domestic (East Apron)</option>
            <option value="INT">International (West Apron)</option>
          </select>

          <select
            value={rwyFilter}
            onChange={(e) => setRwyFilter(e.target.value as 'ALL' | '16L' | '16R')}
            aria-label="Filter runway"
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-700"
          >
            <option value="ALL">Both Runways</option>
            <option value="16L">Runway 16L</option>
            <option value="16R">Runway 16R</option>
          </select>

          <select
            value={onlyFlagged}
            onChange={(e) => setOnlyFlagged(e.target.value as 'NONE' | 'CURFEW' | 'XING')}
            aria-label="Filter operational exceptions"
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-700"
          >
            <option value="NONE">All Flights</option>
            <option value="CURFEW">Curfew Breaches (&gt;22:00)</option>
            <option value="XING">Active Runway Crossings</option>
          </select>

          <select
            value={sortBy}
            onChange={(e) => setSortBy(e.target.value as 'actual' | 'delay' | 'sched')}
            aria-label="Sort flight rows"
            className="px-2.5 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md text-slate-700"
          >
            <option value="actual">Sort: Actual Runway Time</option>
            <option value="delay">Sort: Highest Delay First</option>
            <option value="sched">Sort: Scheduled Time</option>
          </select>
        </div>

        <div className="pt-2.5 border-t border-slate-100 text-[11px] text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
          <span>
            <strong className="font-mono text-slate-700">ARR / DEP</strong> = Arrival / Departure
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-mono text-slate-700">Prev ARR (NM)</strong> = Minimum final-approach
            distance behind immediate preceding arrival (in-trail if same RWY, diagonal across 210.6 m
            if staggered 16L/16R)
          </span>
          <span aria-hidden="true">·</span>
          <span>
            <strong className="font-mono text-slate-700">Same-RWY Lead</strong> = In-trail distance
            to previous arrival on the same runway when an opposite-runway arrival sits in between
          </span>
        </div>
      </div>

      {/* Data Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="overflow-x-auto max-h-[640px] overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10 text-slate-600">
              <tr>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Callsign</th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Mov</th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Sector</th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Route</th>
                <th className="py-2.5 px-3 font-semibold whitespace-nowrap">Type / Wake</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Sched</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Actual RWY</th>
                <th className="py-2.5 px-3 font-semibold text-center whitespace-nowrap">RWY</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Prev ARR (NM)</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Same-RWY Lead</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Queue Delay</th>
                <th className="py-2.5 px-3 font-semibold text-right whitespace-nowrap">Crossing / Extra</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={12} className="py-10 text-center font-sans text-slate-500">
                    No flights match the active filter criteria.
                  </td>
                </tr>
              ) : (
                filtered.map((f) => {
                  const isLate = f.actual_sec > OP_END_S;
                  const sp = f.movement === 'ARR' ? arrivalSepMap.get(f.id) : undefined;
                  const prevAny = sp?.prevAny ?? null;
                  const prevSame =
                    sp?.prevSameRwy && prevAny && !prevAny.sameRunway ? sp.prevSameRwy : null;

                  return (
                    <tr
                      key={f.id}
                      className={isLate ? 'bg-rose-50/50 hover:bg-rose-50' : 'hover:bg-slate-50'}
                    >
                      <td className="py-2 px-3 font-semibold text-slate-900 whitespace-nowrap">
                        {f.flight_no}
                      </td>
                      <td className="py-2 px-3 text-slate-700 whitespace-nowrap">{f.movement}</td>
                      <td className="py-2 px-3 text-slate-600 whitespace-nowrap">{f.sector}</td>
                      <td className="py-2 px-3 font-sans text-slate-700 whitespace-nowrap">
                        {f.route}{' '}
                        <span className="font-mono text-[11px] text-slate-400">({f.iata})</span>
                      </td>
                      <td className="py-2 px-3 text-slate-700 whitespace-nowrap">
                        {f.icao_type}{' '}
                        <span className="text-slate-400">
                          ({f.wake}/{f.wtg})
                        </span>
                      </td>
                      <td className="py-2 px-3 text-right text-slate-600 whitespace-nowrap">
                        {f.fuk_time}
                      </td>
                      <td
                        className={`py-2 px-3 text-right font-semibold whitespace-nowrap ${
                          isLate ? 'text-rose-700' : 'text-slate-900'
                        }`}
                      >
                        {formatTimeHMS(f.actual_sec)}
                      </td>
                      <td className="py-2 px-3 text-center font-semibold text-blue-700 whitespace-nowrap">
                        {f.runway}
                      </td>
                      <td
                        className="py-2 px-3 text-right whitespace-nowrap"
                        title={
                          prevAny
                            ? `Lead: ${prevAny.lead.flight_no} (${prevAny.lead.runway}, ${prevAny.lead.icao_type} ${prevAny.lead.vat_kt} kt) | Min on 6 NM final: ${prevAny.minDistNm.toFixed(2)} NM | At lead threshold: ${prevAny.thrDistNm.toFixed(2)} NM | Δt: ${Math.round(prevAny.deltaSec)}s | Min req: ${prevAny.requiredMinNm.toFixed(1)} NM`
                            : undefined
                        }
                      >
                        {prevAny ? (
                          <span
                            className={
                              prevAny.sameRunway
                                ? 'text-slate-800'
                                : 'text-amber-800 font-semibold'
                            }
                          >
                            ← {prevAny.lead.flight_no}
                            {!prevAny.sameRunway ? ` (${prevAny.lead.runway})` : ''} ·{' '}
                            {prevAny.minDistNm.toFixed(2)} NM
                            {!prevAny.sameRunway ? ' diag' : ''}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td
                        className="py-2 px-3 text-right whitespace-nowrap text-slate-700"
                        title={
                          prevSame
                            ? `Same-RWY lead on ${prevSame.lead.runway}: ${prevSame.lead.flight_no} | Min on 6 NM final: ${prevSame.minDistNm.toFixed(2)} NM | At lead threshold: ${prevSame.thrDistNm.toFixed(2)} NM | Δt: ${Math.round(prevSame.deltaSec)}s`
                            : undefined
                        }
                      >
                        {prevSame ? (
                          <span>
                            ← {prevSame.lead.flight_no} · {prevSame.minDistNm.toFixed(2)} NM
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td
                        className={`py-2 px-3 text-right whitespace-nowrap ${
                          f.delay_s > 600
                            ? 'text-rose-700 font-semibold'
                            : f.delay_s > 180
                            ? 'text-amber-700 font-medium'
                            : 'text-slate-700'
                        }`}
                      >
                        {formatDuration(f.delay_s)}
                      </td>
                      <td className="py-2 px-3 text-right text-slate-600 whitespace-nowrap">
                        {f.xing_rwy
                          ? `×${f.xing_rwy} (+${Math.round(f.ground_extra_s)}s)`
                          : '—'}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

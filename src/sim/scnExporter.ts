import {
  ARR_SPAWN_ALT_FT,
  ARR_SPAWN_NM,
  DEP_CLEAR_S,
  RWY_EAST,
  RWY_HEADING,
  THR,
  TYPE_INFO,
} from './constants';
import { formatTimeHMS } from './engine';
import type { FlightArrivalSpacing } from './separation';
import { DemandCaseId, ScenarioId, SimFlight } from './types';

function pointOnFinal(lat: number, lon: number, distNm: number, brg: number): [number, number] {
  const recip = (((brg + 180) % 360) * Math.PI) / 180;
  const d = distNm / 3440.065;
  const la = (lat * Math.PI) / 180;
  const lo = (lon * Math.PI) / 180;
  const la2 = Math.asin(Math.sin(la) * Math.cos(d) + Math.cos(la) * Math.sin(d) * Math.cos(recip));
  const lo2 =
    lo +
    Math.atan2(
      Math.sin(recip) * Math.sin(d) * Math.cos(la),
      Math.cos(d) - Math.sin(la) * Math.sin(la2)
    );
  return [(la2 * 180) / Math.PI, (lo2 * 180) / Math.PI];
}

function isaTasKt(casKt: number, altFt: number): number {
  const sigma = Math.pow(1.0 - 6.8756e-6 * altFt, 4.2559);
  return casKt / Math.sqrt(sigma);
}

function arrivalLeadS(icao: string): number {
  const vat = TYPE_INFO[icao]?.vat_kt ?? 140;
  return (ARR_SPAWN_NM / isaTasKt(vat, ARR_SPAWN_ALT_FT)) * 3600.0;
}

export function generateBlueSkyScn(
  flights: SimFlight[],
  scenario: ScenarioId,
  demandCase: DemandCaseId
): string {
  const lines: string[] = [
    `# Fukuoka Airport (RJFF) runway-capacity scenario: ${scenario} / ${demandCase}`,
    `# Times in JST; arrivals spawn ${ARR_SPAWN_NM} NM out on final to cross threshold at sequenced time`,
    '00:00:00.00>DT 1',
  ];

  const events: Array<{ sec: number; order: number; cmd: string }> = [];

  for (const f of flights) {
    const rwy = f.runway ?? RWY_EAST;
    const [tlat, tlon] = THR[rwy] ?? THR[RWY_EAST];
    const t = f.actual_sec;
    const typ = f.icao_type;

    if (f.movement === 'ARR') {
      const t0 = Math.max(0, t - arrivalLeadS(typ));
      const [la, lo] = pointOnFinal(tlat, tlon, ARR_SPAWN_NM, RWY_HEADING);
      const vat = TYPE_INFO[typ]?.vat_kt ?? 140;
      events.push({
        sec: t0,
        order: 0,
        cmd: `CRE ${f.flight_no} ${typ} ${la.toFixed(5)} ${lo.toFixed(5)} ${RWY_HEADING.toFixed(2)} ${ARR_SPAWN_ALT_FT} ${vat}`,
      });
      events.push({ sec: t, order: 2, cmd: `DEL ${f.flight_no}` });
    } else {
      events.push({
        sec: t,
        order: 0,
        cmd: `CRE ${f.flight_no} ${typ} ${tlat.toFixed(5)} ${tlon.toFixed(5)} ${RWY_HEADING.toFixed(2)} 0 0`,
      });
      events.push({ sec: t + 2, order: 1, cmd: `SPD ${f.flight_no} 250` });
      events.push({ sec: t + 2, order: 1, cmd: `ALT ${f.flight_no} 10000` });
      events.push({ sec: t + DEP_CLEAR_S, order: 2, cmd: `DEL ${f.flight_no}` });
    }
  }

  events.sort((a, b) => (a.sec !== b.sec ? a.sec - b.sec : a.order - b.order));
  for (const e of events) {
    lines.push(`${formatTimeHMS(e.sec)}.00>${e.cmd}`);
  }
  return lines.join('\n') + '\n';
}

export function generateResultsCsv(
  flights: SimFlight[],
  arrivalSepMap?: Map<number, FlightArrivalSpacing>
): string {
  const header = [
    'flight_no',
    'movement',
    'sector',
    'route',
    'iata',
    'icao_type',
    'wake',
    'wtg',
    'sched',
    'actual',
    'runway',
    'prev_arr_callsign',
    'prev_arr_rwy',
    'prev_arr_geometry',
    'prev_arr_min_nm',
    'prev_arr_thr_nm',
    'same_rwy_lead_callsign',
    'same_rwy_lead_min_nm',
    'delay_s',
    'xing_rwy',
    'xing_wait_s',
    'ground_extra_s',
  ].join(',');

  const rows = flights.map((f) => {
    const sp = arrivalSepMap?.get(f.id);
    const prevAny = sp?.prevAny ?? null;
    const prevSame = sp?.prevSameRwy ?? null;
    return [
      f.flight_no,
      f.movement,
      f.sector,
      `"${f.route.replace(/"/g, '""')}"`,
      f.iata,
      f.icao_type,
      f.wake,
      f.wtg,
      formatTimeHMS(f.sched_sec),
      formatTimeHMS(f.actual_sec),
      f.runway ?? '',
      prevAny ? prevAny.lead.flight_no : '',
      prevAny ? prevAny.lead.runway ?? '' : '',
      prevAny ? (prevAny.sameRunway ? 'in-trail' : 'diagonal') : '',
      prevAny ? prevAny.minDistNm.toFixed(2) : '',
      prevAny ? prevAny.thrDistNm.toFixed(2) : '',
      prevSame ? prevSame.lead.flight_no : '',
      prevSame ? prevSame.minDistNm.toFixed(2) : '',
      f.delay_s.toFixed(1),
      f.xing_rwy ?? '',
      f.xing_wait_s.toFixed(1),
      f.ground_extra_s.toFixed(1),
    ].join(',');
  });

  return [header, ...rows].join('\n') + '\n';
}

export function triggerDownload(filename: string, content: string, mime = 'text/plain'): void {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

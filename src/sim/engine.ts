import {
  ANNUAL_TARGET,
  APRON_RUNWAY,
  ARR_AFTER_DEP_NM,
  ARR_BUFFER_S,
  ARR_READY_SD_S,
  CO2_PER_KG_FUEL,
  COMMON_PATH_NM,
  CROSS_ARR_DEP_S,
  CROSS_DEP_BASE_S,
  DAYS_PER_YEAR,
  DELIVERY_SD_S,
  DEMAND_SEED,
  DEP_BASE_S,
  DEP_READY_SD_S,
  DEP_ROT_CV,
  DIAGONAL_NM,
  FALLBACK_TYPE,
  GROUND_ENGINES_ON_FRAC,
  GROUND_ENGINES_ON_LOW,
  KT_TO_MS,
  LEGACY_ARR_NM,
  LEGACY_DEP_S,
  MC_SEED,
  MRS_NM,
  OP_END_S,
  OP_START_S,
  READY_CLIP_SD,
  ROT_ARR_BY_RECAT_EU,
  RWY_EAST,
  RWY_WEST,
  SCENARIO_MAP,
  TAXI_AFTER_XING_S,
  TAXI_PENALTY_S,
  TAXI_TO_XING_S,
  TYPE_INFO,
  WAKE_GENERATORS_LEGACY,
  WAKE_GENERATORS_WTG,
  WTG_ARR_NM,
  WTG_DEP_S,
  XING_BLOCK_S,
} from './constants';
import {
  CsprMixedRule,
  DemandCaseId,
  FuelMetrics,
  HourlyBucket,
  MonteCarloMetrics,
  MovementKind,
  RawFlightRow,
  RunwayId,
  SaturationResult,
  ScenarioId,
  Sector,
  SimEvent,
  SimFlight,
  SimMetrics,
  SimOptions,
  SimRunResult,
  WakeScheme,
} from './types';

// Deterministic Mulberry32 PRNG + Box-Muller Gaussian sampler
class SeededRng {
  private state: number;
  private spare: number | null = null;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  random(): number {
    let t = (this.state += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  randrange(min: number, maxExclusive: number): number {
    return min + Math.floor(this.random() * (maxExclusive - min));
  }

  choice<T>(items: T[]): T {
    return items[Math.floor(this.random() * items.length)];
  }

  gauss(mean = 0, sd = 1): number {
    if (this.spare !== null) {
      const val = this.spare;
      this.spare = null;
      return mean + val * sd;
    }
    let u = 0;
    let v = 0;
    while (u <= 1e-12) u = this.random();
    v = this.random();
    const mag = Math.sqrt(-2.0 * Math.log(u));
    const z0 = mag * Math.cos(2.0 * Math.PI * v);
    const z1 = mag * Math.sin(2.0 * Math.PI * v);
    this.spare = z1;
    return mean + z0 * sd;
  }

  lognormvariate(mu: number, sigma: number): number {
    return Math.exp(this.gauss(mu, sigma));
  }
}

export function hhmmToSeconds(txt: string): number {
  const parts = txt.trim().split(':');
  const h = parseInt(parts[0] || '0', 10);
  const m = parseInt(parts[1] || '0', 10);
  return h * 3600 + m * 60;
}

export function formatTimeHMS(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600) % 24;
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
}

export function formatTimeHM(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}

export function formatDuration(sec: number): string {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const rem = s % 60;
  return `${m}m ${String(rem).padStart(2, '0')}s`;
}

export function parseFlightsCsv(csvText: string): RawFlightRow[] {
  const lines = csvText.replace(/\r/g, '').split('\n').filter((l) => l.trim().length > 0);
  if (lines.length < 2) return [];
  const headers = lines[0].split(',').map((h) => h.trim());
  const idx = (name: string) => headers.indexOf(name);

  const iFlight = idx('flight_no');
  const iMov = idx('movement');
  const iSec = idx('sector');
  const iRoute = idx('route');
  const iIata = idx('iata');
  const iTime = idx('fuk_time');
  const iWake = idx('wake');
  const iIcao = idx('icao_type');

  const rows: RawFlightRow[] = [];
  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim());
    const fukTime = cols[iTime] || '';
    const sched = hhmmToSeconds(fukTime);
    if (sched < OP_START_S || sched > OP_END_S) continue;
    rows.push({
      flight_no: cols[iFlight] || `FLT${i}`,
      movement: (cols[iMov] === 'ARR' ? 'ARR' : 'DEP') as MovementKind,
      sector: (cols[iSec] === 'INT' ? 'INT' : 'DOM') as Sector,
      route: cols[iRoute] || '',
      iata: cols[iIata] || '',
      fuk_time: fukTime,
      wake: cols[iWake] || 'M',
      icao_type: cols[iIcao] || '',
      sched_sec: sched,
    });
  }
  return rows;
}

function lognormalParams(mean: number, sd: number): [number, number] {
  const s2 = Math.log(1.0 + (sd / mean) ** 2);
  return [Math.log(mean) - s2 / 2.0, Math.sqrt(s2)];
}

function arrRotMeanSd(icao: string, rotFactor: number): [number, number] {
  const spec = TYPE_INFO[icao] ?? TYPE_INFO.B738;
  const [m, s] = ROT_ARR_BY_RECAT_EU[spec.recat_eu] ?? [45.0, 6.6];
  return [m * rotFactor, s * rotFactor];
}

function depRotMeanSd(icao: string, rotFactor: number): [number, number] {
  const spec = TYPE_INFO[icao] ?? TYPE_INFO.B738;
  const v2 = spec.v2_kt * KT_TO_MS;
  const m = ((2.0 * spec.tod_m) / v2) * rotFactor;
  return [m, m * DEP_ROT_CV];
}

function enrichFlight(raw: RawFlightRow, id: number, rotFactor: number): SimFlight {
  let icao = raw.icao_type || FALLBACK_TYPE[raw.wake] || 'B738';
  if (!TYPE_INFO[icao]) {
    icao = FALLBACK_TYPE[raw.wake] || 'B738';
  }
  const spec = TYPE_INFO[icao];
  const [rotMean, rotSd] =
    raw.movement === 'ARR' ? arrRotMeanSd(icao, rotFactor) : depRotMeanSd(icao, rotFactor);

  return {
    id,
    flight_no: raw.flight_no,
    movement: raw.movement,
    sector: raw.sector,
    route: raw.route,
    iata: raw.iata,
    fuk_time: formatTimeHM(raw.sched_sec),
    sched_sec: raw.sched_sec,
    icao_type: icao,
    wake: spec.legacy,
    wtg: spec.wtg,
    recat_eu: spec.recat_eu,
    vat_kt: spec.vat_kt,
    rot_mean: rotMean,
    rot_sd: rotSd,
    rot: rotMean,
    ready_sec: raw.sched_sec,
    delivery_err: 0,
    runway: null,
    actual_sec: raw.sched_sec,
    delay_s: 0,
    xing_rwy: null,
    xing_sec: null,
    xing_wait_s: 0,
    ground_extra_s: 0,
  };
}

export function buildDemand(
  base: RawFlightRow[],
  demandCase: DemandCaseId,
  rotFactor = 1.0,
  seed = DEMAND_SEED
): SimFlight[] {
  const target = ANNUAL_TARGET[demandCase];
  if (target === null) {
    return base.map((r, i) => enrichFlight(r, i, rotFactor));
  }

  const rng = new SeededRng(seed);
  const n = base.length;
  const nExtra = Math.round(target / DAYS_PER_YEAR - n);
  const strata = new Map<string, RawFlightRow[]>();

  for (const f of base) {
    const hour = Math.floor(f.sched_sec / 3600);
    const key = `${String(hour).padStart(2, '0')}|${f.movement}|${f.sector}`;
    const list = strata.get(key);
    if (list) list.push(f);
    else strata.set(key, [f]);
  }

  const keys = Array.from(strata.keys()).sort();
  const quotas = new Map<string, number>();
  const alloc = new Map<string, number>();
  let allocSum = 0;

  for (const k of keys) {
    const q = (nExtra * strata.get(k)!.length) / n;
    quotas.set(k, q);
    const floored = Math.floor(q);
    alloc.set(k, floored);
    allocSum += floored;
  }

  const rest = nExtra - allocSum;
  const byRemainder = [...keys].sort(
    (a, b) => (quotas.get(b)! - alloc.get(b)!) - (quotas.get(a)! - alloc.get(a)!)
  );
  for (let i = 0; i < rest && i < byRemainder.length; i++) {
    const k = byRemainder[i];
    alloc.set(k, alloc.get(k)! + 1);
  }

  const combined: RawFlightRow[] = [...base];
  for (const k of keys) {
    const count = alloc.get(k) || 0;
    const members = strata.get(k)!;
    const hour = parseInt(k.split('|')[0], 10);
    for (let i = 0; i < count; i++) {
      const src = rng.choice(members);
      const schedSec =
        hour * 3600 >= OP_END_S ? OP_END_S : hour * 3600 + rng.randrange(0, 60) * 60;
      combined.push({
        ...src,
        flight_no: `${src.flight_no}G${i + 1}`,
        sched_sec: schedSec,
        fuk_time: formatTimeHM(schedSec),
      });
    }
  }

  return combined.map((r, i) => enrichFlight(r, i, rotFactor));
}

// Separation engine
interface SepConfig {
  wakeScheme: WakeScheme;
  csprMixedRule: CsprMixedRule;
}

function arrSepNm(lead: SimFlight, follow: SimFlight, wakeScheme: WakeScheme): number {
  if (wakeScheme === 'wtg') {
    return Math.max(MRS_NM, WTG_ARR_NM[`${lead.wtg}-${follow.wtg}`] ?? 0);
  }
  return Math.max(MRS_NM, LEGACY_ARR_NM[`${lead.wake}-${follow.wake}`] ?? 0);
}

function depWakeS(lead: SimFlight, follow: SimFlight, wakeScheme: WakeScheme): number {
  if (wakeScheme === 'wtg') {
    return WTG_DEP_S[`${lead.wtg}-${follow.wtg}`] ?? 0;
  }
  return LEGACY_DEP_S[`${lead.wake}-${follow.wake}`] ?? 0;
}

function isWakeGenerator(f: SimFlight, wakeScheme: WakeScheme): boolean {
  return wakeScheme === 'wtg'
    ? WAKE_GENERATORS_WTG.has(f.wtg)
    : WAKE_GENERATORS_LEGACY.has(f.wake);
}

function nmToS(nm: number, f: SimFlight): number {
  return (nm / f.vat_kt) * 3600.0;
}

function arrPairS(sepNm: number, lead: SimFlight, follow: SimFlight): number {
  const vl = lead.vat_kt;
  const vf = follow.vat_kt;
  if (vl <= vf) {
    return (sepNm / vf) * 3600.0;
  }
  return (sepNm / vl + COMMON_PATH_NM * (1.0 / vf - 1.0 / vl)) * 3600.0;
}

function gapS(
  lead: { kind: 'ARR' | 'DEP' | 'XING'; f: SimFlight },
  follow: { kind: 'ARR' | 'DEP' | 'XING'; f: SimFlight },
  sameRwy: boolean,
  cfg: SepConfig
): number {
  const lk = lead.kind;
  const fk = follow.kind;
  const lf = lead.f;
  const ff = follow.f;

  if (sameRwy) {
    if (lk === 'ARR' && fk === 'ARR') {
      const sep = arrPairS(arrSepNm(lf, ff, cfg.wakeScheme), lf, ff) + ARR_BUFFER_S;
      return Math.max(sep, lf.rot_mean);
    }
    if (lk === 'ARR' && (fk === 'DEP' || fk === 'XING')) {
      return lf.rot;
    }
    if (lk === 'DEP' && fk === 'ARR') {
      return Math.max(lf.rot, nmToS(ARR_AFTER_DEP_NM, ff));
    }
    if (lk === 'DEP' && fk === 'DEP') {
      return Math.max(DEP_BASE_S, depWakeS(lf, ff, cfg.wakeScheme));
    }
    if (lk === 'DEP' && fk === 'XING') {
      return lf.rot;
    }
    if (lk === 'XING' && (fk === 'ARR' || fk === 'DEP')) {
      return XING_BLOCK_S;
    }
    return 0.0;
  }

  // Different (closely spaced parallel) runways
  if (lk === 'XING' || fk === 'XING') {
    return 0.0;
  }
  if (lk === 'ARR' && fk === 'ARR') {
    let sep = arrPairS(DIAGONAL_NM, lf, ff) + ARR_BUFFER_S;
    if (isWakeGenerator(lf, cfg.wakeScheme)) {
      sep = Math.max(sep, arrPairS(arrSepNm(lf, ff, cfg.wakeScheme), lf, ff) + ARR_BUFFER_S);
    }
    return sep;
  }
  if (lk === 'ARR' && fk === 'DEP') {
    let t = cfg.csprMixedRule === 'strict' ? lf.rot : CROSS_ARR_DEP_S;
    if (isWakeGenerator(lf, cfg.wakeScheme)) {
      t = Math.max(t, depWakeS(lf, ff, cfg.wakeScheme));
    }
    return t;
  }
  if (lk === 'DEP' && fk === 'ARR') {
    let t = nmToS(ARR_AFTER_DEP_NM, ff);
    if (cfg.csprMixedRule === 'strict') {
      t = Math.max(t, lf.rot);
    }
    return t;
  }
  return Math.max(CROSS_DEP_BASE_S, depWakeS(lf, ff, cfg.wakeScheme));
}

const MAX_GAP_S = 600.0;

function bisectLeft(arr: number[], target: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid] < target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

function bisectRight(arr: number[], target: number): number {
  let lo = 0;
  let hi = arr.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (arr[mid] <= target) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

class RunwaySystem {
  names: RunwayId[];
  times: Record<RunwayId, number[]>;
  evs: Record<RunwayId, SimEvent[]>;
  cfg: SepConfig;

  constructor(names: RunwayId[], cfg: SepConfig) {
    this.names = [...names];
    this.cfg = cfg;
    this.times = { '16L': [], '16R': [] };
    this.evs = { '16L': [], '16R': [] };
  }

  earliest(kind: 'ARR' | 'DEP' | 'XING', f: SimFlight, rwy: RunwayId, t0: number): number {
    const e = { kind, f };
    let t = t0;
    while (true) {
      let moved = false;
      for (const rw of this.names) {
        const same = rw === rwy;
        const ts = this.times[rw];
        const evList = this.evs[rw];
        const lo = bisectLeft(ts, t - MAX_GAP_S);
        const hi = bisectRight(ts, t + MAX_GAP_S);
        for (let idx = lo; idx < hi; idx++) {
          const c = evList[idx];
          if (c.t <= t) {
            const need = c.t + gapS(c, e, same, this.cfg);
            if (t < need - 1e-9) {
              t = need;
              moved = true;
              break;
            }
          } else if (c.t - t < gapS(e, c, same, this.cfg) - 1e-9) {
            t = c.t + gapS(c, e, same, this.cfg);
            moved = true;
            break;
          }
        }
        if (moved) break;
      }
      if (!moved) return t;
    }
  }

  commit(kind: 'ARR' | 'DEP' | 'XING', f: SimFlight, rwy: RunwayId, t: number): SimEvent {
    const e: SimEvent = { kind, f, rwy, t };
    const ts = this.times[rwy];
    const i = bisectRight(ts, t);
    ts.splice(i, 0, t);
    this.evs[rwy].splice(i, 0, e);
    return e;
  }
}

type PolicyFn = (f: SimFlight, probe: (r: RunwayId) => number) => RunwayId | null;

const POLICIES: Record<ScenarioId, PolicyFn> = {
  S0_SINGLE_PRE2025: () => RWY_EAST,
  S1_CURRENT_AIP: (f) => (f.movement === 'ARR' ? RWY_EAST : APRON_RUNWAY[f.sector]),
  S2_DEPENDENT_STAGGERED: (f) => (f.movement === 'DEP' ? APRON_RUNWAY[f.sector] : null),
  S3A_MIXED_RELAXEDAPRONRULES: () => null,
  S3B_MIXED_CURRENTAPRONRULES: (f) => APRON_RUNWAY[f.sector],
  S4_SEMI_MIXED: (f, probe) => {
    if (f.movement === 'DEP') return RWY_WEST;
    const e = probe(RWY_EAST);
    const w = probe(RWY_WEST);
    return w + 1 < e ? RWY_WEST : RWY_EAST;
  },
  S5_DEDICATED_MEDIUM: (f) => {
    if (f.movement === 'ARR') return f.wake === 'M' ? RWY_WEST : RWY_EAST;
    return RWY_EAST;
  },
};

function crosses(f: SimFlight, rwy: RunwayId, single: boolean): RunwayId | null {
  if (single) return null;
  const home = APRON_RUNWAY[f.sector];
  return rwy === home ? null : home;
}

function resetFlight(f: SimFlight): void {
  f.runway = null;
  f.actual_sec = f.sched_sec;
  f.delay_s = 0;
  f.xing_rwy = null;
  f.xing_sec = null;
  f.xing_wait_s = 0;
  f.ground_extra_s = 0;
}

function sortByReady(list: SimFlight[]): SimFlight[] {
  return [...list].sort((a, b) => {
    if (a.ready_sec !== b.ready_sec) return a.ready_sec - b.ready_sec;
    return a.flight_no.localeCompare(b.flight_no);
  });
}

function sequenceCore(
  flights: SimFlight[],
  scenario: ScenarioId,
  cfg: SepConfig,
  arrivalOrder?: SimFlight[]
): RunwaySystem {
  const single = scenario === 'S0_SINGLE_PRE2025';
  const names: RunwayId[] = single ? [RWY_EAST] : [RWY_EAST, RWY_WEST];
  const rs = new RunwaySystem(names, cfg);
  const policy = POLICIES[scenario];

  for (const f of flights) resetFlight(f);

  const choose = <T,>(
    f: SimFlight,
    readyFn: (r: RunwayId) => [number, T]
  ): [RunwayId, [number, T]] => {
    const cache = new Map<RunwayId, [number, T]>();
    const probe = (r: RunwayId): number => {
      if (!cache.has(r)) cache.set(r, readyFn(r));
      return cache.get(r)![0];
    };
    let choice = policy(f, probe);
    if (single || (choice !== null && !names.includes(choice))) {
      choice = RWY_EAST;
    }
    if (choice === null) {
      const home = APRON_RUNWAY[f.sector];
      choice = names.reduce((best, r) => {
        const tb = probe(best);
        const tr = probe(r);
        if (tr < tb - 1e-9) return r;
        if (Math.abs(tr - tb) <= 1e-9 && r === home && best !== home) return r;
        return best;
      }, names[0]);
    }
    probe(choice);
    return [choice, cache.get(choice)!];
  };

  // Phase A: Arrivals
  const arrivals = arrivalOrder ?? sortByReady(flights.filter((f) => f.movement === 'ARR'));
  for (const f of arrivals) {
    const [rwy, [t]] = choose(f, (r) => [rs.earliest('ARR', f, r, f.ready_sec), null]);
    rs.commit('ARR', f, rwy, t);
    f.runway = rwy;
    f.actual_sec = t;
    f.delay_s = t - f.ready_sec;
  }

  // Phase B: Arrival runway crossings
  for (const f of arrivals) {
    if (!f.runway) continue;
    const x = crosses(f, f.runway, single);
    if (!x) continue;
    const ready = f.actual_sec + f.rot + TAXI_TO_XING_S;
    const tx = rs.earliest('XING', f, x, ready);
    rs.commit('XING', f, x, tx);
    f.xing_rwy = x;
    f.xing_sec = tx;
    f.xing_wait_s = tx - ready;
    f.ground_extra_s = f.xing_wait_s + TAXI_PENALTY_S;
  }

  // Phase C: Departures
  const departures = sortByReady(flights.filter((f) => f.movement === 'DEP'));
  for (const f of departures) {
    const holdShort = f.ready_sec + TAXI_PENALTY_S - XING_BLOCK_S - TAXI_AFTER_XING_S;
    const plan = (r: RunwayId): [number, number | null] => {
      const x = crosses(f, r, single);
      if (!x) return [rs.earliest('DEP', f, r, f.ready_sec), null];
      const tx = rs.earliest('XING', f, x, holdShort);
      const atRwy = tx + XING_BLOCK_S + TAXI_AFTER_XING_S;
      return [rs.earliest('DEP', f, r, atRwy), tx];
    };

    const [rwy, [tInit, txInit]] = choose(f, plan);
    let t = tInit;
    let atRwy = f.ready_sec;

    if (txInit !== null) {
      const x = crosses(f, rwy, single)!;
      const tx = rs.earliest('XING', f, x, txInit);
      rs.commit('XING', f, x, tx);
      f.xing_rwy = x;
      f.xing_sec = tx;
      f.xing_wait_s = tx - holdShort;
      atRwy = tx + XING_BLOCK_S + TAXI_AFTER_XING_S;
      f.ground_extra_s = atRwy - f.ready_sec;
      t = rs.earliest('DEP', f, rwy, Math.max(t, atRwy));
    }

    rs.commit('DEP', f, rwy, t);
    f.runway = rwy;
    f.actual_sec = t;
    f.delay_s = t - atRwy;
  }

  return rs;
}

// Constrained Position Shifting DP (Balakrishnan & Chandran 2010)
interface CpsLabel {
  tot: number;
  mk: number;
  lastE: [number, number] | null; // [arrIdx, time]
  lastW: [number, number] | null;
  parent: CpsLabel | null;
  j: number;
}

function cpsOrder(
  flights: SimFlight[],
  scenario: ScenarioId,
  k: number,
  cfg: SepConfig
): SimFlight[] {
  const arr = sortByReady(flights.filter((f) => f.movement === 'ARR'));
  const n = arr.length;
  if (n === 0 || k <= 0) return arr;

  const single = scenario === 'S0_SINGLE_PRE2025';
  const names: RunwayId[] = single ? [RWY_EAST] : [RWY_EAST, RWY_WEST];
  const policy = POLICIES[scenario];
  const ev = arr.map((f) => ({ kind: 'ARR' as const, f }));

  const land = (
    j: number,
    lastE: [number, number] | null,
    lastW: [number, number] | null
  ): [RunwayId, number] => {
    const f = arr[j];
    const probe = (r: RunwayId): number => {
      let t = f.ready_sec;
      if (lastE) {
        t = Math.max(t, lastE[1] + gapS(ev[lastE[0]], ev[j], r === RWY_EAST, cfg));
      }
      if (lastW) {
        t = Math.max(t, lastW[1] + gapS(ev[lastW[0]], ev[j], r === RWY_WEST, cfg));
      }
      return t;
    };

    let choice = policy(f, probe);
    if (single || (choice !== null && !names.includes(choice))) {
      choice = RWY_EAST;
    }
    if (choice === null) {
      const home = APRON_RUNWAY[f.sector];
      const te = probe(RWY_EAST);
      const tw = probe(RWY_WEST);
      if (tw < te - 1e-9) choice = RWY_WEST;
      else if (te < tw - 1e-9) choice = RWY_EAST;
      else choice = home;
    }
    return [choice, probe(choice)];
  };

  const full = (1 << k) - 1;
  let layer = new Map<string, CpsLabel>();
  layer.set(`${full}|-1|-1`, {
    tot: 0,
    mk: 0,
    lastE: null,
    lastW: null,
    parent: null,
    j: -1,
  });

  for (let p = 0; p < n; p++) {
    const nxt = new Map<string, CpsLabel>();
    const base = p - k;
    for (const [keyStr, lab] of layer.entries()) {
      const mask = parseInt(keyStr.split('|')[0], 10);
      for (let m = 0; m <= 2 * k; m++) {
        const j = base + m;
        if (j < 0 || j >= n || (m < 2 * k && ((mask >> m) & 1))) continue;
        const nm = mask | (1 << m);
        if ((nm & 1) === 0) continue;

        const [rwy, t] = land(j, lab.lastE, lab.lastW);
        const newE: [number, number] | null = rwy === RWY_EAST ? [j, t] : lab.lastE;
        const newW: [number, number] | null = rwy === RWY_WEST ? [j, t] : lab.lastW;
        const nKey = `${nm >> 1}|${newE ? newE[0] : -1}|${newW ? newW[0] : -1}`;
        const tot = lab.tot + (t - arr[j].ready_sec);
        const mk = Math.max(lab.mk, t);

        const old = nxt.get(nKey);
        if (!old || tot < old.tot - 1e-9 || (Math.abs(tot - old.tot) <= 1e-9 && mk < old.mk)) {
          nxt.set(nKey, { tot, mk, lastE: newE, lastW: newW, parent: lab, j });
        }
      }
    }
    layer = nxt;
  }

  let best: CpsLabel | null = null;
  for (const lab of layer.values()) {
    if (!best || lab.tot < best.tot - 1e-9 || (Math.abs(lab.tot - best.tot) <= 1e-9 && lab.mk < best.mk)) {
      best = lab;
    }
  }

  const order: SimFlight[] = [];
  let cur = best;
  while (cur && cur.j >= 0) {
    order.push(arr[cur.j]);
    cur = cur.parent;
  }
  order.reverse();
  return order;
}

function sequenceFlights(
  flights: SimFlight[],
  scenario: ScenarioId,
  seqMode: 'fcfs' | 'cps',
  cpsK: number,
  cfg: SepConfig
): RunwaySystem {
  if (seqMode === 'fcfs') {
    return sequenceCore(flights, scenario, cfg);
  }
  const order = cpsOrder(flights, scenario, cpsK, cfg);
  const rsCps = sequenceCore(flights, scenario, cfg, order);
  const cpsDelay = flights.reduce((acc, f) => (f.movement === 'ARR' ? acc + f.delay_s : acc), 0);
  const snap = flights.map((f) => ({ ...f }));

  const rsFcfs = sequenceCore(flights, scenario, cfg);
  const fcfsDelay = flights.reduce((acc, f) => (f.movement === 'ARR' ? acc + f.delay_s : acc), 0);

  if (cpsDelay < fcfsDelay - 1e-6) {
    for (let i = 0; i < flights.length; i++) {
      Object.assign(flights[i], snap[i]);
    }
    return rsCps;
  }
  return rsFcfs;
}

function percentile(xs: number[], p: number): number {
  if (xs.length === 0) return 0;
  const s = [...xs].sort((a, b) => a - b);
  const k = ((s.length - 1) * p) / 100.0;
  const lo = Math.floor(k);
  const hi = Math.ceil(k);
  return s[lo] + (s[hi] - s[lo]) * (k - lo);
}

function avg(xs: number[]): number {
  if (xs.length === 0) return 0;
  return xs.reduce((a, b) => a + b, 0) / xs.length;
}

export function computeFuelMetrics(flights: SimFlight[]): FuelMetrics {
  let air = 0;
  let taxi = 0;
  let queue = 0;

  for (const f of flights) {
    const spec = TYPE_INFO[f.icao_type] ?? TYPE_INFO.B738;
    taxi += f.ground_extra_s * spec.idle_kg_s;
    if (f.movement === 'ARR') {
      air += Math.max(0, f.delay_s) * spec.hold_kg_s;
    } else {
      queue += Math.max(0, f.delay_s) * spec.idle_kg_s;
    }
  }

  const k = CO2_PER_KG_FUEL / 1000.0;
  const ground = taxi + queue * GROUND_ENGINES_ON_FRAC;
  const groundLo = taxi + queue * GROUND_ENGINES_ON_LOW;

  return {
    fuel_air_kg: air,
    fuel_ground_kg: ground,
    co2_air_t: air * k,
    co2_ground_t: ground * k,
    co2_total_t: (air + ground) * k,
    co2_ground_lo_t: groundLo * k,
    co2_total_lo_t: (air + groundLo) * k,
  };
}

function computeHourly(flights: SimFlight[]): HourlyBucket[] {
  const hours = new Set<number>();
  for (let h = 7; h <= 22; h++) hours.add(h);
  for (const f of flights) {
    hours.add(Math.floor(f.sched_sec / 3600));
    hours.add(Math.floor(f.actual_sec / 3600));
  }
  const sortedHours = Array.from(hours).sort((a, b) => a - b);
  return sortedHours.map((h) => {
    const dem = flights.filter((f) => Math.floor(f.sched_sec / 3600) === h);
    const srv = flights.filter((f) => Math.floor(f.actual_sec / 3600) === h);
    const demArr = dem.filter((f) => f.movement === 'ARR');
    const demDep = dem.filter((f) => f.movement === 'DEP');
    return {
      hour: h,
      label: `${String(h).padStart(2, '0')}:00`,
      demand: dem.length,
      served: srv.length,
      arrDemand: demArr.length,
      depDemand: demDep.length,
      arrServed: srv.filter((f) => f.movement === 'ARR').length,
      depServed: srv.filter((f) => f.movement === 'DEP').length,
      avgDelayS: avg(dem.map((f) => f.delay_s)),
      avgArrDelayS: avg(demArr.map((f) => f.delay_s)),
      avgDepDelayS: avg(demDep.map((f) => f.delay_s)),
    };
  });
}

export function runSimulation(base: RawFlightRow[], opts: SimOptions): SimRunResult {
  const flights = buildDemand(base, opts.demandCase, opts.rotFactor);
  const cfg: SepConfig = {
    wakeScheme: opts.wakeScheme,
    csprMixedRule: opts.csprMixedRule,
  };

  const rs = sequenceFlights(flights, opts.scenario, opts.seqMode, opts.cpsK, cfg);

  const arr = flights.filter((f) => f.movement === 'ARR');
  const dep = flights.filter((f) => f.movement === 'DEP');
  const hourly = computeHourly(flights);

  let peakBucket = hourly[0];
  let peakServed = 0;
  for (const b of hourly) {
    if (b.demand > (peakBucket?.demand ?? -1)) peakBucket = b;
    if (b.served > peakServed) peakServed = b.served;
  }

  const late = flights.filter((f) => f.actual_sec > OP_END_S);
  const xing = flights.filter((f) => f.xing_rwy !== null);
  const fuel = computeFuelMetrics(flights);

  const metrics: SimMetrics = {
    scenario: opts.scenario,
    demandCase: opts.demandCase,
    wakeScheme: opts.wakeScheme,
    seqMode: opts.seqMode,
    rotFactor: opts.rotFactor,
    csprMixedRule: opts.csprMixedRule,
    requires16REquipped: SCENARIO_MAP[opts.scenario].requires16R,
    total: flights.length,
    arr: arr.length,
    dep: dep.length,
    avg_dep: avg(dep.map((f) => f.delay_s)),
    avg_arr: avg(arr.map((f) => f.delay_s)),
    p95_dep: percentile(dep.map((f) => f.delay_s), 95),
    p95_arr: percentile(arr.map((f) => f.delay_s), 95),
    max_dep: dep.reduce((m, f) => Math.max(m, f.delay_s), 0),
    max_arr: arr.reduce((m, f) => Math.max(m, f.delay_s), 0),
    peak_hr: peakBucket?.hour ?? 18,
    peak_cnt: peakBucket?.demand ?? 0,
    peak_served: peakServed,
    peak_arr_delay: peakBucket?.avgArrDelayS ?? 0,
    peak_dep_delay: peakBucket?.avgDepDelayS ?? 0,
    load: {
      '16L': flights.filter((f) => f.runway === '16L').length,
      '16R': flights.filter((f) => f.runway === '16R').length,
    },
    crossings: xing.length,
    avg_xing_wait: avg(xing.map((f) => f.xing_wait_s)),
    avg_arr_ground_extra: avg(arr.map((f) => f.ground_extra_s)),
    avg_dep_ground_extra: avg(dep.map((f) => f.ground_extra_s)),
    curfew_total: late.length,
    curfew_arr: late.filter((f) => f.movement === 'ARR').length,
    curfew_dep: late.filter((f) => f.movement === 'DEP').length,
    last_movement: flights.reduce((m, f) => Math.max(m, f.actual_sec), OP_START_S),
    hourly,
    ...fuel,
  };

  return {
    flights,
    events: rs.evs,
    metrics,
  };
}

function drawStochastic(flights: SimFlight[], rng: SeededRng): void {
  for (const f of flights) {
    const [mu, sg] = lognormalParams(f.rot_mean, f.rot_sd);
    f.rot = rng.lognormvariate(mu, sg);
    const sd = f.movement === 'ARR' ? ARR_READY_SD_S : DEP_READY_SD_S;
    const z = Math.max(-READY_CLIP_SD, Math.min(READY_CLIP_SD, rng.gauss(0, 1)));
    f.ready_sec = Math.max(OP_START_S, f.sched_sec + z * sd);
    f.delivery_err = f.movement === 'ARR' ? rng.gauss(0, DELIVERY_SD_S) : 0;
  }
}

function countGoArounds(rs: RunwaySystem): [number, number] {
  let ga = 0;
  let pairs = 0;
  for (const r of rs.names) {
    const evs = rs.evs[r];
    for (let i = 0; i < evs.length - 1; i++) {
      const a = evs[i];
      const b = evs[i + 1];
      if (a.kind === 'ARR' && b.kind === 'ARR') {
        pairs++;
        const iat = (b.t + b.f.delivery_err) - (a.t + a.f.delivery_err);
        if (iat < a.f.rot) ga++;
      }
    }
  }
  return [ga, pairs];
}

export function runMonteCarlo(
  base: RawFlightRow[],
  opts: SimOptions,
  reps: number
): MonteCarloMetrics {
  const flights = buildDemand(base, opts.demandCase, opts.rotFactor);
  const cfg: SepConfig = {
    wakeScheme: opts.wakeScheme,
    csprMixedRule: opts.csprMixedRule,
  };

  const depAll: number[] = [];
  const arrAll: number[] = [];
  const avgDep: number[] = [];
  const avgArr: number[] = [];
  let ga = 0;
  let pairs = 0;
  const late: number[] = [];
  const lateArr: number[] = [];
  const lateRwy: number[] = [];
  const co2Air: number[] = [];
  const co2Ground: number[] = [];
  const co2GroundLo: number[] = [];

  for (let r = 0; r < reps; r++) {
    drawStochastic(flights, new SeededRng(MC_SEED + r));
    const rs = sequenceFlights(flights, opts.scenario, opts.seqMode, opts.cpsK, cfg);

    const d = flights.filter((f) => f.movement === 'DEP').map((f) => f.delay_s);
    const a = flights.filter((f) => f.movement === 'ARR').map((f) => f.delay_s);
    for (const v of d) depAll.push(v);
    for (const v of a) arrAll.push(v);
    avgDep.push(avg(d));
    avgArr.push(avg(a));

    const [g, p] = countGoArounds(rs);
    ga += g;
    pairs += p;

    const lt = flights.filter((f) => f.actual_sec > OP_END_S);
    late.push(lt.length);
    lateArr.push(lt.filter((f) => f.movement === 'ARR').length);
    lateRwy.push(lt.filter((f) => f.ready_sec <= OP_END_S).length);

    const fm = computeFuelMetrics(flights);
    co2Air.push(fm.co2_air_t);
    co2Ground.push(fm.co2_ground_t);
    co2GroundLo.push(fm.co2_ground_lo_t);
  }

  const mAir = avg(co2Air);
  const mGnd = avg(co2Ground);

  return {
    mc_reps: reps,
    mc_avg_dep: avg(avgDep),
    mc_avg_arr: avg(avgArr),
    mc_p95_dep: percentile(depAll, 95),
    mc_p95_arr: percentile(arrAll, 95),
    ga_prob: pairs > 0 ? ga / pairs : 0,
    ga_count: ga,
    arr_pairs: pairs,
    curfew_mean: avg(late),
    curfew_prob: late.filter((x) => x > 0).length / reps,
    divert_mean: avg(lateArr),
    divert_prob: lateArr.filter((x) => x > 0).length / reps,
    curfew_rwy_mean: avg(lateRwy),
    curfew_rwy_prob: lateRwy.filter((x) => x > 0).length / reps,
    mc_co2_air_t: mAir,
    mc_co2_ground_t: mGnd,
    mc_co2_ground_lo_t: avg(co2GroundLo),
    mc_co2_total_t: mAir + mGnd,
  };
}

export function runSaturationCapacity(
  base: RawFlightRow[],
  scenario: ScenarioId,
  opts: Pick<SimOptions, 'wakeScheme' | 'seqMode' | 'cpsK' | 'rotFactor' | 'csprMixedRule'>,
  rateHr = 90,
  hours = 3
): SaturationResult {
  const pres = buildDemand(base, 'PRESENT', opts.rotFactor);
  const arrs = pres.filter((f) => f.movement === 'ARR');
  const deps = pres.filter((f) => f.movement === 'DEP');
  const n = Math.floor(rateHr * hours);
  const stream: SimFlight[] = [];

  for (let i = 0; i < n; i++) {
    const isArr = i % 2 === 0;
    const pool = isArr ? arrs : deps;
    const src = pool[Math.floor(i / 2) % pool.length];
    const t = OP_START_S + Math.floor((i * 3600) / rateHr);
    stream.push({
      ...src,
      id: i,
      flight_no: `SAT${i}`,
      sched_sec: t,
      ready_sec: t,
      fuk_time: formatTimeHM(t),
    });
  }

  sequenceFlights(stream, scenario, opts.seqMode, opts.cpsK, {
    wakeScheme: opts.wakeScheme,
    csprMixedRule: opts.csprMixedRule,
  });

  const w0 = OP_START_S + 3600;
  const w1 = OP_START_S + 7200;
  const served = stream.filter((f) => f.actual_sec >= w0 && f.actual_sec < w1);

  return {
    scenario,
    total: served.length,
    arr: served.filter((f) => f.movement === 'ARR').length,
    dep: served.filter((f) => f.movement === 'DEP').length,
  };
}

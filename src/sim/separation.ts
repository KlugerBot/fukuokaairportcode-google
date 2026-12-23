import {
  COMMON_PATH_NM,
  DIAGONAL_NM,
  LEGACY_ARR_NM,
  MRS_NM,
  RWY_SPACING_M,
  WAKE_GENERATORS_LEGACY,
  WAKE_GENERATORS_WTG,
  WTG_ARR_NM,
} from './constants';
import { SimFlight, WakeScheme } from './types';

export const METERS_PER_NM = 1852.0;
export const RWY_LATERAL_NM = RWY_SPACING_M / METERS_PER_NM; // 210.6 m ≈ 0.1137 NM

export interface ArrivalPairSeparation {
  lead: SimFlight;
  follow: SimFlight;
  sameRunway: boolean;
  deltaSec: number;
  requiredMinNm: number;
  /** Exact 2D horizontal distance (NM) when the lead aircraft crosses the runway threshold */
  thrDistNm: number;
  /** Minimum 2D horizontal distance (NM) achieved along the 6 NM common final approach path */
  minDistNm: number;
  /** Live 2D horizontal distance (NM) at simTime if both aircraft are currently on final */
  liveDistNm: number | null;
  /** Live along-track longitudinal gap (NM) at simTime if both aircraft are currently on final */
  liveLongNm: number | null;
}

export interface FlightArrivalSpacing {
  /** Immediately preceding arrival across either runway (16L or 16R) */
  prevAny: ArrivalPairSeparation | null;
  /** Immediately preceding arrival on the SAME runway */
  prevSameRwy: ArrivalPairSeparation | null;
}

export function requiredWakeArrNm(
  lead: SimFlight,
  follow: SimFlight,
  wakeScheme: WakeScheme
): number {
  if (wakeScheme === 'wtg') {
    return Math.max(MRS_NM, WTG_ARR_NM[`${lead.wtg}-${follow.wtg}`] ?? 0);
  }
  return Math.max(MRS_NM, LEGACY_ARR_NM[`${lead.wake}-${follow.wake}`] ?? 0);
}

export function isArrivalWakeGenerator(f: SimFlight, wakeScheme: WakeScheme): boolean {
  return wakeScheme === 'wtg'
    ? WAKE_GENERATORS_WTG.has(f.wtg)
    : WAKE_GENERATORS_LEGACY.has(f.wake);
}

export function requiredPairArrNm(
  lead: SimFlight,
  follow: SimFlight,
  wakeScheme: WakeScheme
): number {
  const sameRunway = lead.runway === follow.runway;
  if (sameRunway) {
    return requiredWakeArrNm(lead, follow, wakeScheme);
  }
  if (isArrivalWakeGenerator(lead, wakeScheme)) {
    return Math.max(DIAGONAL_NM, requiredWakeArrNm(lead, follow, wakeScheme));
  }
  return DIAGONAL_NM;
}

/**
 * Exact distance to runway threshold (NM) for an arrival at simulation time `simTime`.
 * Returns `null` if the flight is not an arrival or outside the [0, COMMON_PATH_NM] approach window.
 */
export function arrivalDistToThrNm(f: SimFlight, simTime: number): number | null {
  if (f.movement !== 'ARR') return null;
  const approachS = (COMMON_PATH_NM / f.vat_kt) * 3600.0;
  const spawnT = f.actual_sec - approachS;
  if (simTime < spawnT || simTime > f.actual_sec) return null;
  return ((f.actual_sec - simTime) * f.vat_kt) / 3600.0;
}

/**
 * Computes exact in-trail (same runway) or diagonal (opposite parallel runways, 210.6 m apart)
 * separation in nautical miles between a leading and following arrival.
 */
export function computeArrivalPairSeparation(
  lead: SimFlight,
  follow: SimFlight,
  wakeScheme: WakeScheme,
  simTime?: number
): ArrivalPairSeparation {
  const sameRunway = lead.runway === follow.runway;
  const lateralNm = sameRunway ? 0 : RWY_LATERAL_NM;
  const deltaSec = Math.max(0, follow.actual_sec - lead.actual_sec);
  const vl = lead.vat_kt;
  const vf = follow.vat_kt;

  // Longitudinal separation at lead threshold crossing (t = lead.actual_sec)
  const longAtThrNm = (deltaSec * vf) / 3600.0;
  const thrDistNm = Math.hypot(longAtThrNm, lateralNm);

  // Minimum longitudinal separation along the 6 NM common path:
  // - If follower is faster or equal (vl <= vf), gap closes until lead crosses threshold.
  // - If lead is faster (vl > vf), gap opens from the moment follower enters the 6 NM final.
  let minLongNm = longAtThrNm;
  if (vl > vf) {
    const followSpawnT = follow.actual_sec - (COMMON_PATH_NM / vf) * 3600.0;
    if (followSpawnT < lead.actual_sec) {
      const leadDistAtSpawnNm = ((lead.actual_sec - followSpawnT) * vl) / 3600.0;
      minLongNm = Math.max(0, COMMON_PATH_NM - leadDistAtSpawnNm);
    }
  }
  const minDistNm = Math.hypot(minLongNm, lateralNm);

  let liveDistNm: number | null = null;
  let liveLongNm: number | null = null;
  if (simTime !== undefined) {
    const dLead = arrivalDistToThrNm(lead, simTime);
    const dFollow = arrivalDistToThrNm(follow, simTime);
    if (dLead !== null && dFollow !== null) {
      liveLongNm = Math.abs(dFollow - dLead);
      liveDistNm = Math.hypot(liveLongNm, lateralNm);
    }
  }

  return {
    lead,
    follow,
    sameRunway,
    deltaSec,
    requiredMinNm: requiredPairArrNm(lead, follow, wakeScheme),
    thrDistNm,
    minDistNm,
    liveDistNm,
    liveLongNm,
  };
}

/**
 * Builds an O(N) lookup map giving every arrival its preceding arrival across ANY runway
 * (diagonal if staggered on 16L/16R) and its preceding arrival on the SAME runway.
 */
export function buildArrivalSeparationMap(
  flights: SimFlight[],
  wakeScheme: WakeScheme
): Map<number, FlightArrivalSpacing> {
  const arrivals = flights
    .filter((f) => f.movement === 'ARR' && f.runway !== null)
    .sort((a, b) => a.actual_sec - b.actual_sec || a.id - b.id);

  const result = new Map<number, FlightArrivalSpacing>();
  let lastAny: SimFlight | null = null;
  const lastByRwy: Record<'16L' | '16R', SimFlight | null> = {
    '16L': null,
    '16R': null,
  };

  for (const f of arrivals) {
    const rwy = f.runway!;
    const prevAny = lastAny
      ? computeArrivalPairSeparation(lastAny, f, wakeScheme)
      : null;
    const prevSame = lastByRwy[rwy]
      ? computeArrivalPairSeparation(lastByRwy[rwy]!, f, wakeScheme)
      : null;

    result.set(f.id, {
      prevAny,
      prevSameRwy: prevSame,
    });

    lastAny = f;
    lastByRwy[rwy] = f;
  }

  return result;
}

/**
 * Finds a timestamp where multiple arrivals are simultaneously visible on the 6 NM final approach.
 * When `preferStaggered` is true, prioritizes a 16L <-> 16R interleaved triplet (e.g. 16L -> 16R -> 16L)
 * or opposite-runway staggered pair.
 */
export function findBestArrivalPairTime(
  flights: SimFlight[],
  preferStaggered: boolean,
  afterSec?: number
): number | null {
  const arrivals = flights
    .filter((f) => f.movement === 'ARR' && f.runway !== null)
    .sort((a, b) => a.actual_sec - b.actual_sec || a.id - b.id);

  if (arrivals.length < 2) return null;

  const candidates: Array<{ time: number; score: number }> = [];

  for (let i = 0; i < arrivals.length - 1; i++) {
    const a = arrivals[i];
    const b = arrivals[i + 1];
    const bApproachS = (COMMON_PATH_NM / b.vat_kt) * 3600.0;
    const bSpawnT = b.actual_sec - bApproachS;

    // Overlap window where both a and b are airborne on the 6 NM final
    const overlapStart = Math.max(a.actual_sec - (COMMON_PATH_NM / a.vat_kt) * 3600.0, bSpawnT);
    const overlapEnd = a.actual_sec - 12; // keep lead ~0.5 NM from threshold so it's clearly visible
    if (overlapEnd <= overlapStart + 8) continue;

    const sampleT = Math.round((overlapStart + overlapEnd) / 2);
    const isStaggeredPair = a.runway !== b.runway;

    // Bonus if a 3rd arrival is also on final at sampleT (e.g. 16L -> 16R -> 16L triplet!)
    let thirdBonus = 0;
    if (i + 2 < arrivals.length) {
      const c = arrivals[i + 2];
      const cDist = arrivalDistToThrNm(c, sampleT);
      if (cDist !== null && cDist <= COMMON_PATH_NM - 0.2) {
        thirdBonus = c.runway === a.runway && isStaggeredPair ? 50 : 20;
      }
    }

    const gapS = b.actual_sec - a.actual_sec;
    const tightnessScore = Math.max(0, 180 - gapS) / 10;
    const staggerScore = preferStaggered ? (isStaggeredPair ? 100 : 0) : 0;
    candidates.push({
      time: sampleT,
      score: staggerScore + thirdBonus + tightnessScore,
    });
  }

  if (candidates.length === 0) return null;

  // If cycling from current simTime, pick the next high-value match after `afterSec`
  if (afterSec !== undefined) {
    const minScore = preferStaggered ? 100 : 1;
    const upcoming = candidates.find((c) => c.score >= minScore && c.time > afterSec + 20);
    if (upcoming) return upcoming.time;
    const wrapped = candidates.find((c) => c.score >= minScore);
    if (wrapped) return wrapped.time;
  }

  candidates.sort((x, y) => y.score - x.score);
  return candidates[0].time;
}

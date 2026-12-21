export type MovementKind = 'ARR' | 'DEP';
export type Sector = 'DOM' | 'INT';
export type RunwayId = '16L' | '16R';
export type WakeScheme = 'legacy' | 'wtg';
export type SequenceMode = 'fcfs' | 'cps';
export type CsprMixedRule = 'strict' | 'relaxed';
export type DemandCaseId = 'PRESENT' | 'FY2035_MID' | 'FY2035_HIGH';

export type ScenarioId =
  | 'S0_SINGLE_PRE2025'
  | 'S1_CURRENT_AIP'
  | 'S2_DEPENDENT_STAGGERED'
  | 'S3A_MIXED_RELAXEDAPRONRULES'
  | 'S3B_MIXED_CURRENTAPRONRULES'
  | 'S4_SEMI_MIXED'
  | 'S5_DEDICATED_MEDIUM';

export interface RawFlightRow {
  flight_no: string;
  movement: MovementKind;
  sector: Sector;
  route: string;
  iata: string;
  fuk_time: string;
  wake: string;
  icao_type: string;
  sched_sec: number;
}

export interface AircraftTypeSpec {
  icao: string;
  legacy: 'H' | 'M' | 'L';
  wtg: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
  recat_eu: 'B' | 'C' | 'D' | 'E' | 'F';
  mtow_kg: number;
  span_m: number;
  vat_kt: number;
  v2_kt: number;
  tod_m: number;
  hold_kg_s: number;
  idle_kg_s: number;
}

export interface SimFlight {
  id: number;
  flight_no: string;
  movement: MovementKind;
  sector: Sector;
  route: string;
  iata: string;
  fuk_time: string;
  sched_sec: number;
  icao_type: string;
  wake: 'H' | 'M' | 'L';
  wtg: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
  recat_eu: 'B' | 'C' | 'D' | 'E' | 'F';
  vat_kt: number;
  rot_mean: number;
  rot_sd: number;
  rot: number;
  ready_sec: number;
  delivery_err: number;
  runway: RunwayId | null;
  actual_sec: number;
  delay_s: number;
  xing_rwy: RunwayId | null;
  xing_sec: number | null;
  xing_wait_s: number;
  ground_extra_s: number;
}

export interface SimEvent {
  kind: 'ARR' | 'DEP' | 'XING';
  f: SimFlight;
  rwy: RunwayId;
  t: number;
}

export interface SimOptions {
  scenario: ScenarioId;
  demandCase: DemandCaseId;
  wakeScheme: WakeScheme;
  seqMode: SequenceMode;
  cpsK: number;
  rotFactor: number;
  csprMixedRule: CsprMixedRule;
}

export interface HourlyBucket {
  hour: number;
  label: string;
  demand: number;
  served: number;
  arrDemand: number;
  depDemand: number;
  arrServed: number;
  depServed: number;
  avgDelayS: number;
  avgArrDelayS: number;
  avgDepDelayS: number;
}

export interface FuelMetrics {
  fuel_air_kg: number;
  fuel_ground_kg: number;
  co2_air_t: number;
  co2_ground_t: number;
  co2_total_t: number;
  co2_ground_lo_t: number;
  co2_total_lo_t: number;
}

export interface SimMetrics extends FuelMetrics {
  scenario: ScenarioId;
  demandCase: DemandCaseId;
  wakeScheme: WakeScheme;
  seqMode: SequenceMode;
  rotFactor: number;
  csprMixedRule: CsprMixedRule;
  requires16REquipped: boolean;
  total: number;
  arr: number;
  dep: number;
  avg_dep: number;
  avg_arr: number;
  p95_dep: number;
  p95_arr: number;
  max_dep: number;
  max_arr: number;
  peak_hr: number;
  peak_cnt: number;
  peak_served: number;
  peak_arr_delay: number;
  peak_dep_delay: number;
  load: Record<RunwayId, number>;
  crossings: number;
  avg_xing_wait: number;
  avg_arr_ground_extra: number;
  avg_dep_ground_extra: number;
  curfew_total: number;
  curfew_arr: number;
  curfew_dep: number;
  last_movement: number;
  hourly: HourlyBucket[];
}

export interface MonteCarloMetrics {
  mc_reps: number;
  mc_avg_dep: number;
  mc_avg_arr: number;
  mc_p95_dep: number;
  mc_p95_arr: number;
  ga_prob: number;
  ga_count: number;
  arr_pairs: number;
  curfew_mean: number;
  curfew_prob: number;
  divert_mean: number;
  divert_prob: number;
  curfew_rwy_mean: number;
  curfew_rwy_prob: number;
  mc_co2_air_t: number;
  mc_co2_ground_t: number;
  mc_co2_ground_lo_t: number;
  mc_co2_total_t: number;
}

export interface SaturationResult {
  scenario: ScenarioId;
  total: number;
  arr: number;
  dep: number;
}

export interface SimRunResult {
  flights: SimFlight[];
  events: Record<RunwayId, SimEvent[]>;
  metrics: SimMetrics;
}

export interface ScenarioMeta {
  id: ScenarioId;
  code: string;
  name: string;
  shortLabel: string;
  changiOrigin: string;
  requires16R: boolean;
  summary: string;
  arrivalRule: string;
  departureRule: string;
}

export interface DemandCaseMeta {
  id: DemandCaseId;
  label: string;
  annualMovements: number;
  scaleFactor: string;
  source: string;
}

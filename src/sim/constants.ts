import {
  AircraftTypeSpec,
  DemandCaseId,
  DemandCaseMeta,
  RunwayId,
  ScenarioId,
  ScenarioMeta,
  Sector,
} from './types';

// Airport geometry & operating window (AIP Japan RJFF AD2.12 / AD2.20, eff. 20 MAR 2025)
export const FUK_LAT = 33.585;
export const FUK_LON = 130.451;
export const FUK_ELEV_FT = 30;
export const RWY_HEADING = 150.24;
export const RWY_EAST: RunwayId = '16L'; // 2800m x 60m, east side, PALS CAT I
export const RWY_WEST: RunwayId = '16R'; // 2500m x 60m, west side, 210.6 m spacing, Nil approach lighting
export const RWY_SPACING_M = 210.6;

export const THR: Record<RunwayId, [number, number]> = {
  '16L': [33.59692, 130.44319],
  '16R': [33.59597, 130.44122],
};

export const APRON_RUNWAY: Record<Sector, RunwayId> = {
  DOM: RWY_EAST,
  INT: RWY_WEST,
};

export const OTHER_RWY: Record<RunwayId, RunwayId> = {
  '16L': '16R',
  '16R': '16L',
};

export const OP_START_S = 7 * 3600; // 07:00 JST
export const OP_END_S = 22 * 3600; // 22:00 JST curfew start

// Aircraft performance & wake parameters (EUROCONTROL APD + OpenAP calibrated fuel flows)
export const TYPE_INFO: Record<string, AircraftTypeSpec> = {
  B738: {
    icao: 'B738', legacy: 'M', wtg: 'D', recat_eu: 'D',
    mtow_kg: 70530, span_m: 34.30, vat_kt: 147, v2_kt: 145, tod_m: 2300,
    hold_kg_s: 0.56, idle_kg_s: 0.21,
  },
  A320: {
    icao: 'A320', legacy: 'M', wtg: 'D', recat_eu: 'D',
    mtow_kg: 73900, span_m: 34.10, vat_kt: 137, v2_kt: 145, tod_m: 2190,
    hold_kg_s: 0.55, idle_kg_s: 0.20,
  },
  B789: {
    icao: 'B789', legacy: 'H', wtg: 'B', recat_eu: 'B',
    mtow_kg: 254011, span_m: 60.12, vat_kt: 150, v2_kt: 165, tod_m: 2800,
    hold_kg_s: 1.32, idle_kg_s: 0.44,
  },
  A333: {
    icao: 'A333', legacy: 'H', wtg: 'B', recat_eu: 'B',
    mtow_kg: 230000, span_m: 60.30, vat_kt: 140, v2_kt: 145, tod_m: 2300,
    hold_kg_s: 1.41, idle_kg_s: 0.49,
  },
  B763: {
    icao: 'B763', legacy: 'H', wtg: 'C', recat_eu: 'C',
    mtow_kg: 186880, span_m: 47.60, vat_kt: 140, v2_kt: 160, tod_m: 2900,
    hold_kg_s: 1.15, idle_kg_s: 0.41,
  },
  E170: {
    icao: 'E170', legacy: 'M', wtg: 'F', recat_eu: 'E',
    mtow_kg: 35995, span_m: 26.00, vat_kt: 130, v2_kt: 138, tod_m: 1644,
    hold_kg_s: 0.34, idle_kg_s: 0.12,
  },
  CRJ7: {
    icao: 'CRJ7', legacy: 'M', wtg: 'F', recat_eu: 'E',
    mtow_kg: 33000, span_m: 23.24, vat_kt: 135, v2_kt: 135, tod_m: 1600,
    hold_kg_s: 0.32, idle_kg_s: 0.11,
  },
  AT45: {
    icao: 'AT45', legacy: 'M', wtg: 'G', recat_eu: 'E',
    mtow_kg: 18600, span_m: 24.60, vat_kt: 110, v2_kt: 110, tod_m: 1000,
    hold_kg_s: 0.26, idle_kg_s: 0.09,
  },
  AT46: {
    icao: 'AT46', legacy: 'M', wtg: 'G', recat_eu: 'E',
    mtow_kg: 18600, span_m: 24.60, vat_kt: 110, v2_kt: 110, tod_m: 1000,
    hold_kg_s: 0.26, idle_kg_s: 0.09,
  },
};

export const FALLBACK_TYPE: Record<string, string> = {
  H: 'B789',
  M: 'B738',
  L: 'AT46',
};

export const KT_TO_MS = 0.514444;

// ICAO Doc 4444 Legacy & 7-group WTG (JCAB eWTS) Separation Minima
export const LEGACY_ARR_NM: Record<string, number> = {
  'H-H': 4.0,
  'H-M': 5.0,
  'H-L': 6.0,
  'M-L': 5.0,
};

export const LEGACY_DEP_S: Record<string, number> = {
  'H-M': 120,
  'H-L': 120,
  'M-L': 120,
};

export const WTG_ARR_NM: Record<string, number> = {
  'A-B': 4.0, 'A-C': 5.0, 'A-D': 5.0, 'A-E': 6.0, 'A-F': 6.0, 'A-G': 8.0,
  'B-B': 3.0, 'B-C': 4.0, 'B-D': 4.0, 'B-E': 5.0, 'B-F': 5.0, 'B-G': 7.0,
  'C-D': 3.0, 'C-E': 3.5, 'C-F': 3.5, 'C-G': 6.0,
  'D-G': 4.0, 'E-G': 4.0,
};

export const WTG_DEP_S: Record<string, number> = {
  'A-B': 100, 'A-C': 120, 'A-D': 140, 'A-E': 160, 'A-F': 160, 'A-G': 180,
  'B-D': 100, 'B-E': 120, 'B-F': 120, 'B-G': 140,
  'C-D': 80,  'C-E': 100, 'C-F': 100, 'C-G': 120,
  'D-G': 120, 'E-G': 100,
};

export const WAKE_GENERATORS_LEGACY = new Set(['H', 'J']);
export const WAKE_GENERATORS_WTG = new Set(['A', 'B', 'C']);

export const MRS_NM = 3.0;
export const DEP_BASE_S = 90.0;
export const CROSS_DEP_BASE_S = 60.0;
export const ARR_BUFFER_S = 18.0; // Sekine et al. (2021) IAT sigma no-metering
export const COMMON_PATH_NM = 6.0;
export const DIAGONAL_NM = 1.5; // FAA JO 7110.308D / AIM 5-4-14(e)
export const ARR_AFTER_DEP_NM = 2.0;
export const CROSS_ARR_DEP_S = 10.0;

// Runway crossings (Domestic apron east of 16L, International apron west of 16R)
export const XING_BLOCK_S = 40.0;
export const TAXI_TO_XING_S = 30.0;
export const TAXI_AFTER_XING_S = 20.0;
export const TAXI_PENALTY_S = 60.0;

// Arrival ROT by RECAT-EU group (mean s, sd s) - Perez Maroto et al. (2026)
export const ROT_ARR_BY_RECAT_EU: Record<string, [number, number]> = {
  B: [52.5, 7.0],
  C: [55.5, 4.8],
  D: [44.9, 6.6],
  E: [44.6, 6.6],
  F: [45.5, 6.8],
};

export const DEP_ROT_CV = 0.10;

// Monte Carlo parameters
export const MC_SEED = 7;
export const ARR_READY_SD_S = 300.0;
export const DEP_READY_SD_S = 180.0;
export const READY_CLIP_SD = 3.0;
export const DELIVERY_SD_S = ARR_BUFFER_S / Math.SQRT2;
export const GA_LIMIT = 0.005; // 0.5% Japan simultaneous runway occupancy limit

// Fuel & CO2 constants
export const GROUND_ENGINES_ON_FRAC = 1.0;
export const GROUND_ENGINES_ON_LOW = 0.3;
export const CO2_PER_KG_FUEL = 3.16;

// Demand Cases
export const DAYS_PER_YEAR = 365;
export const DEMAND_SEED = 2026;
export const ANNUAL_TARGET: Record<DemandCaseId, number | null> = {
  PRESENT: null,
  FY2035_MID: 223000,
  FY2035_HIGH: 240000,
};

export const BENCHMARK_HR = [
  { value: 35, label: '35/hr Pre-2019 Single' },
  { value: 38, label: '38/hr 2019 Dual Taxiway' },
  { value: 40, label: '40/hr Current Slot Limit' },
  { value: 45, label: '45/hr MLIT Target' },
];

export const ARR_SPAWN_NM = COMMON_PATH_NM;
export const ARR_SPAWN_ALT_FT = 1900;
export const DEP_CLEAR_S = 300;

export const DEMAND_CASES: DemandCaseMeta[] = [
  {
    id: 'PRESENT',
    label: 'Present (Dec 2026)',
    annualMovements: 175200,
    scaleFactor: '1.00×',
    source: 'December 2026 daily timetable (480 mov/day)',
  },
  {
    id: 'FY2035_MID',
    label: 'FY2035 Mid Forecast',
    annualMovements: 223000,
    scaleFactor: '1.27×',
    source: 'Fukuoka Airport Function Improvement Committee (2025)',
  },
  {
    id: 'FY2035_HIGH',
    label: 'FY2035 High Forecast',
    annualMovements: 240000,
    scaleFactor: '1.37×',
    source: 'Committee high case / 45/hr theoretical annual ceiling',
  },
];

export const SCENARIOS: ScenarioMeta[] = [
  {
    id: 'S0_SINGLE_PRE2025',
    code: 'S0',
    name: 'Single Runway (Pre-2025)',
    shortLabel: 'S0 Single',
    changiOrigin: 'Pre-2025 Baseline',
    requires16R: false,
    summary: 'All arrivals and departures operate on runway 16L alone prior to 2nd runway opening.',
    arrivalRule: 'All arrivals → 16L',
    departureRule: 'All departures → 16L',
  },
  {
    id: 'S1_CURRENT_AIP',
    code: 'S1',
    name: 'Current AIP Published Mode',
    shortLabel: 'S1 Current AIP',
    changiOrigin: '2c-type (Published)',
    requires16R: false,
    summary: 'Current RJFF AIP AD2.20 operation: 16L handles all arrivals & domestic departures; 16R handles international departures only.',
    arrivalRule: 'All arrivals → 16L (INT crosses 16R to west apron)',
    departureRule: 'DOM → 16L · INT → 16R',
  },
  {
    id: 'S2_DEPENDENT_STAGGERED',
    code: 'S2',
    name: 'Dependent Staggered Arrivals',
    shortLabel: 'S2 Staggered*',
    changiOrigin: 'Dependent Parallel',
    requires16R: true,
    summary: 'Both 16L and 16R accept arrivals with 1.5 NM diagonal stagger (FAA JO 7110.308D); departures stay on apron side.',
    arrivalRule: 'Earliest of 16L / 16R (1.5 NM diagonal)',
    departureRule: 'DOM → 16L · INT → 16R',
  },
  {
    id: 'S3A_MIXED_RELAXEDAPRONRULES',
    code: 'S3A',
    name: 'Mixed Mode (Apron Relaxed)',
    shortLabel: 'S3A Mixed Free*',
    changiOrigin: 'Changi 1b (Free)',
    requires16R: true,
    summary: 'Both runways operate fully mixed; any flight uses the earliest available runway, paying cross-apron runway crossings when needed.',
    arrivalRule: 'Earliest available of 16L / 16R',
    departureRule: 'Earliest available of 16L / 16R',
  },
  {
    id: 'S3B_MIXED_CURRENTAPRONRULES',
    code: 'S3B',
    name: 'Mixed Mode (Apron Enforced)',
    shortLabel: 'S3B Mixed Apron*',
    changiOrigin: 'Changi 1b (Apron)',
    requires16R: true,
    summary: 'Both runways operate mixed strictly by apron side (Domestic on 16L, International on 16R), eliminating all active runway crossings.',
    arrivalRule: 'DOM → 16L · INT → 16R (zero crossings)',
    departureRule: 'DOM → 16L · INT → 16R (zero crossings)',
  },
  {
    id: 'S4_SEMI_MIXED',
    code: 'S4',
    name: 'Semi-Mixed Overflow',
    shortLabel: 'S4 Semi-Mixed*',
    changiOrigin: 'Changi 2c',
    requires16R: true,
    summary: 'Arrivals prioritize 16L with overflow onto 16R whenever 16R is >1 s earlier; all departures use 16R.',
    arrivalRule: '16L primary + overflow to 16R',
    departureRule: 'All departures → 16R (DOM crosses 16L)',
  },
  {
    id: 'S5_DEDICATED_MEDIUM',
    code: 'S5',
    name: 'Dedicated Medium Arrivals',
    shortLabel: 'S5 Ded-Medium*',
    changiOrigin: 'Changi 2f (Dep.)',
    requires16R: true,
    summary: '16R is dedicated exclusively to Medium arrivals; Heavy arrivals and all departures operate on 16L.',
    arrivalRule: 'Medium → 16R · Heavy → 16L',
    departureRule: 'All departures → 16L',
  },
];

export const SCENARIO_MAP: Record<ScenarioId, ScenarioMeta> = Object.fromEntries(
  SCENARIOS.map((s) => [s.id, s])
) as Record<ScenarioId, ScenarioMeta>;

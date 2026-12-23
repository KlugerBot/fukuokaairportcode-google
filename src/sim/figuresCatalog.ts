import { DemandCaseId } from './types';

export type FigureCategory =
  | 'Delays'
  | 'Saturation & Wake'
  | 'Risk & Verification'
  | 'Hourly Profiles';

export interface StudyFigure {
  file: string;
  title: string;
  category: FigureCategory;
  caption: string;
  demandCase?: DemandCaseId;
  scenarioCode?: string;
}

const CORE_FIGURES: StudyFigure[] = [
  // Fig 1: Mean Delays (All-Day & Peak Hour) — Present, FY2035 Mid, FY2035 High
  {
    file: 'fig1_present_day_delays_allday.png',
    title: 'Fig 1A. Present-Day Mean Delays (All-Day)',
    category: 'Delays',
    demandCase: 'PRESENT',
    caption:
      'Mean departure delay and arrival holding across all seven operating scenarios under December 2026 demand (07:00–22:00 JST).',
  },
  {
    file: 'fig1_present_day_delays_peak.png',
    title: 'Fig 1B. Present-Day Mean Delays (Peak Hour)',
    category: 'Delays',
    demandCase: 'PRESENT',
    caption:
      'Departure and arrival delays restricted to movements scheduled during the present-day peak demand hour (17:00 JST).',
  },
  {
    file: 'fig1_fy2035_mid_delays_allday.png',
    title: 'Fig 1C. FY2035 Mid Mean Delays (All-Day)',
    category: 'Delays',
    demandCase: 'FY2035_MID',
    caption:
      'Mean departure delay and arrival holding across all seven operating scenarios under FY2035 Mid demand (223,000 mov/yr, 07:00–22:00 JST).',
  },
  {
    file: 'fig1_fy2035_mid_delays_peak.png',
    title: 'Fig 1D. FY2035 Mid Mean Delays (Peak Hour)',
    category: 'Delays',
    demandCase: 'FY2035_MID',
    caption:
      'Peak-hour (17:00 JST) departure delay and arrival holding across all seven scenarios under FY2035 Mid demand (223,000 mov/yr).',
  },
  {
    file: 'fig1_fy2035_high_delays_allday.png',
    title: 'Fig 1E. FY2035 High Mean Delays (All-Day)',
    category: 'Delays',
    demandCase: 'FY2035_HIGH',
    caption:
      'Mean departure delay and arrival holding across all seven operating scenarios under FY2035 High demand (240,000 mov/yr, 07:00–22:00 JST).',
  },
  {
    file: 'fig1_fy2035_high_delays_peak.png',
    title: 'Fig 1F. FY2035 High Mean Delays (Peak Hour)',
    category: 'Delays',
    demandCase: 'FY2035_HIGH',
    caption:
      'Peak-hour (17:00 JST) departure delay and arrival holding across all seven scenarios under FY2035 High demand (240,000 mov/yr).',
  },
  // Fig 2 & Fig 3
  {
    file: 'fig2_delay_vs_demand_allday.png',
    title: 'Fig 2A. Delay vs Demand Growth (All-Day)',
    category: 'Delays',
    caption:
      'Trajectory of all-day delays from Present (175k/yr) through FY2035 Mid (223k/yr) and FY2035 High (240k/yr).',
  },
  {
    file: 'fig2_delay_vs_demand_peak.png',
    title: 'Fig 2B. Delay vs Demand Growth (Peak Hour)',
    category: 'Delays',
    caption:
      'Peak-hour delay growth curve comparing single-runway, current AIP, and 16R-equipped counterfactual scenarios.',
  },
  {
    file: 'fig3_apron_cost_allday.png',
    title: 'Fig 3A. Apron Convention Cost S3A vs S3B (All-Day)',
    category: 'Delays',
    caption:
      'Delay penalty of enforcing domestic/international apron separation (S3B) versus free runway assignment with crossings (S3A).',
  },
  {
    file: 'fig3_apron_cost_peak.png',
    title: 'Fig 3B. Apron Convention Cost S3A vs S3B (Peak Hour)',
    category: 'Delays',
    caption:
      'Peak-hour comparison of S3A (relaxed apron rules) against S3B (strict east/west apron assignment).',
  },
  // Fig 5, Fig 6 (all 3 demand cases), Fig 7 (all 3 demand cases)
  {
    file: 'fig5_saturation_capacity.png',
    title: 'Fig 5. Saturation Capacity vs Official Benchmarks',
    category: 'Saturation & Wake',
    caption:
      'Steady-state maximum hourly throughput per scenario benchmarked against 35, 38, 40, and 45 mov/hr official FUK targets.',
  },
  {
    file: 'fig6_wake_scheme_PRESENT.png',
    title: 'Fig 6A. Legacy ICAO vs 7-Group WTG (eWTS) — Present',
    category: 'Saturation & Wake',
    demandCase: 'PRESENT',
    caption:
      'Monte Carlo mean arrival holding and departure delay comparing Legacy ICAO 3-class vs. 7-group eWTS under Present demand (175k/yr, FCFS).',
  },
  {
    file: 'fig6_wake_scheme_FY2035_MID.png',
    title: 'Fig 6B. Legacy ICAO vs 7-Group WTG (eWTS) — FY2035 Mid',
    category: 'Saturation & Wake',
    demandCase: 'FY2035_MID',
    caption:
      'Monte Carlo mean arrival holding and departure delay comparing Legacy ICAO 3-class vs. 7-group eWTS under FY2035 Mid demand (223k/yr, FCFS).',
  },
  {
    file: 'fig6_wake_scheme_FY2035_HIGH.png',
    title: 'Fig 6C. Legacy ICAO vs 7-Group WTG (eWTS) — FY2035 High',
    category: 'Saturation & Wake',
    demandCase: 'FY2035_HIGH',
    caption:
      'Monte Carlo mean arrival holding and departure delay comparing Legacy ICAO 3-class vs. 7-group eWTS under FY2035 High demand (240k/yr, FCFS).',
  },
  {
    file: 'fig7_cps_vs_fcfs_PRESENT.png',
    title: 'Fig 7A. CPS vs FCFS Arrival Sequencing — Present',
    category: 'Saturation & Wake',
    demandCase: 'PRESENT',
    caption:
      'Monte Carlo mean arrival holding under FCFS vs. Constrained Position Shifting (k=2) for both Legacy and WTG wake under Present demand.',
  },
  {
    file: 'fig7_cps_vs_fcfs_FY2035_MID.png',
    title: 'Fig 7B. CPS vs FCFS Arrival Sequencing — FY2035 Mid',
    category: 'Saturation & Wake',
    demandCase: 'FY2035_MID',
    caption:
      'Monte Carlo mean arrival holding under FCFS vs. Constrained Position Shifting (k=2) for both Legacy and WTG wake under FY2035 Mid demand.',
  },
  {
    file: 'fig7_cps_vs_fcfs_FY2035_HIGH.png',
    title: 'Fig 7C. CPS vs FCFS Arrival Sequencing — FY2035 High',
    category: 'Saturation & Wake',
    demandCase: 'FY2035_HIGH',
    caption:
      'Monte Carlo mean arrival holding under FCFS vs. Constrained Position Shifting (k=2) for both Legacy and WTG wake under FY2035 High demand.',
  },
  // Fig 8–12
  {
    file: 'fig8_p95_delay.png',
    title: 'Fig 8. Monte Carlo P95 Delay Distribution',
    category: 'Risk & Verification',
    caption:
      '95th-percentile arrival and departure delays across 100 stochastic replications with log-normal ROT and readiness jitter.',
  },
  {
    file: 'fig9_go_around_risk.png',
    title: 'Fig 9. ROT-Limited Go-Around Probability',
    category: 'Risk & Verification',
    caption:
      'Simultaneous runway occupancy go-around risk evaluated against Japan’s 0.5% threshold (Sekine et al., 2021).',
  },
  {
    file: 'fig10_curfew_risk.png',
    title: 'Fig 10. 22:00 JST Curfew Breach & Diversion Risk',
    category: 'Risk & Verification',
    caption:
      'Probability and expected count of post-22:00 movements and arrival diversion candidates across scenarios.',
  },
  {
    file: 'fig11_delay_co2.png',
    title: 'Fig 11. Delay Fuel Burn & CO₂ Emissions (OpenAP)',
    category: 'Risk & Verification',
    caption:
      'Daily airborne holding and ground taxi/queue CO₂ emissions modeled via OpenAP fuel flow rates.',
  },
  {
    file: 'fig12_bluesky_verification.png',
    title: 'Fig 12. Closed-Loop BlueSky Verification',
    category: 'Risk & Verification',
    caption:
      'Headless BlueSky ASAS conflict-detection verification confirming threshold timing accuracy and zero separation infringements.',
  },
];

const HOURLY_CASES: Array<{ id: DemandCaseId; label: string; volume: string }> = [
  { id: 'PRESENT', label: 'Present (Dec 2026)', volume: '175k mov/yr' },
  { id: 'FY2035_MID', label: 'FY2035 Mid', volume: '223k mov/yr' },
  { id: 'FY2035_HIGH', label: 'FY2035 High', volume: '240k mov/yr' },
];

const HOURLY_SCENARIOS: Array<{ id: string; code: string; name: string }> = [
  { id: 'S0_SINGLE_PRE2025', code: 'S0', name: 'Single Runway (Pre-2025)' },
  { id: 'S1_CURRENT_AIP', code: 'S1', name: 'Current AIP Published Mode' },
  { id: 'S2_DEPENDENT_STAGGERED', code: 'S2', name: 'Dependent Staggered Arrivals*' },
  { id: 'S3A_MIXED_RELAXEDAPRONRULES', code: 'S3A', name: 'Mixed Mode (Apron Relaxed)*' },
  { id: 'S3B_MIXED_CURRENTAPRONRULES', code: 'S3B', name: 'Mixed Mode (Apron Enforced)*' },
  { id: 'S4_SEMI_MIXED', code: 'S4', name: 'Semi-Mixed Overflow*' },
  { id: 'S5_DEDICATED_MEDIUM', code: 'S5', name: 'Dedicated Medium Arrivals*' },
];

export const HOURLY_PROFILE_FIGURES: StudyFigure[] = HOURLY_CASES.flatMap((dc) => {
  const gridFig: StudyFigure = {
    file: `fig4_hourly_grid_${dc.id}.png`,
    title: `Fig 4 Grid. All Scenarios Hourly Profile — ${dc.label}`,
    category: 'Hourly Profiles',
    demandCase: dc.id,
    scenarioCode: 'GRID',
    caption: `All seven scenarios side-by-side showing scheduled hourly demand versus served runway movements for ${dc.label} (${dc.volume}).`,
  };

  const individualFigs: StudyFigure[] = HOURLY_SCENARIOS.map((sc) => ({
    file: `fig4_hourly_${sc.id}_${dc.id}.png`,
    title: `Fig 4. ${sc.code} ${sc.name} — ${dc.label}`,
    category: 'Hourly Profiles',
    demandCase: dc.id,
    scenarioCode: sc.code,
    caption: `Hourly demand versus served movements (07:00–22:00 JST) for ${sc.code} (${sc.name}) under ${dc.label} (${dc.volume}).`,
  }));

  return [gridFig, ...individualFigs];
});

export const STUDY_FIGURES: StudyFigure[] = [...CORE_FIGURES, ...HOURLY_PROFILE_FIGURES];

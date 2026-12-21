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
}

export const STUDY_FIGURES: StudyFigure[] = [
  {
    file: 'fig1_present_day_delays_allday.png',
    title: 'Fig 1A. Present-Day Mean Delays (All-Day)',
    category: 'Delays',
    caption: 'Mean departure delay and arrival holding across all seven operating scenarios under December 2026 demand (07:00–22:00 JST).',
  },
  {
    file: 'fig1_present_day_delays_peak.png',
    title: 'Fig 1B. Present-Day Mean Delays (Peak Hour)',
    category: 'Delays',
    caption: 'Departure and arrival delays restricted to movements scheduled during the present-day peak demand hour.',
  },
  {
    file: 'fig2_delay_vs_demand_allday.png',
    title: 'Fig 2A. Delay vs Demand Growth (All-Day)',
    category: 'Delays',
    caption: 'Trajectory of all-day delays from Present (175k/yr) through FY2035 Mid (223k/yr) and FY2035 High (240k/yr).',
  },
  {
    file: 'fig2_delay_vs_demand_peak.png',
    title: 'Fig 2B. Delay vs Demand Growth (Peak Hour)',
    category: 'Delays',
    caption: 'Peak-hour delay growth curve comparing single-runway, current AIP, and 16R-equipped counterfactual scenarios.',
  },
  {
    file: 'fig3_apron_cost_allday.png',
    title: 'Fig 3A. Apron Convention Cost S3A vs S3B (All-Day)',
    category: 'Delays',
    caption: 'Delay penalty of enforcing domestic/international apron separation (S3B) versus free runway assignment with crossings (S3A).',
  },
  {
    file: 'fig3_apron_cost_peak.png',
    title: 'Fig 3B. Apron Convention Cost S3A vs S3B (Peak Hour)',
    category: 'Delays',
    caption: 'Peak-hour comparison of S3A (relaxed apron rules) against S3B (strict east/west apron assignment).',
  },
  {
    file: 'fig5_saturation_capacity.png',
    title: 'Fig 5. Saturation Capacity vs Official Benchmarks',
    category: 'Saturation & Wake',
    caption: 'Steady-state maximum hourly throughput per scenario benchmarked against 35, 38, 40, and 45 mov/hr official FUK targets.',
  },
  {
    file: 'fig6_wake_scheme_FY2035_HIGH.png',
    title: 'Fig 6. Legacy ICAO vs 7-Group WTG (eWTS) — FY2035 High',
    category: 'Saturation & Wake',
    caption: 'Delay reduction achieved by transitioning from legacy 3-class ICAO wake separation to JCAB eWTS (7-group WTG).',
  },
  {
    file: 'fig7_cps_vs_fcfs_FY2035_HIGH.png',
    title: 'Fig 7. CPS vs FCFS Arrival Sequencing — FY2035 High',
    category: 'Saturation & Wake',
    caption: 'Impact of Constrained Position Shifting (k=2) dynamic-programming arrival sequencing versus first-come-first-served.',
  },
  {
    file: 'fig8_p95_delay.png',
    title: 'Fig 8. Monte Carlo P95 Delay Distribution',
    category: 'Risk & Verification',
    caption: '95th-percentile arrival and departure delays across 100 stochastic replications with log-normal ROT and readiness jitter.',
  },
  {
    file: 'fig9_go_around_risk.png',
    title: 'Fig 9. ROT-Limited Go-Around Probability',
    category: 'Risk & Verification',
    caption: 'Simultaneous runway occupancy go-around risk evaluated against Japan’s 0.5% threshold (Sekine et al., 2021).',
  },
  {
    file: 'fig10_curfew_risk.png',
    title: 'Fig 10. 22:00 JST Curfew Breach & Diversion Risk',
    category: 'Risk & Verification',
    caption: 'Probability and expected count of post-22:00 movements and arrival diversion candidates across scenarios.',
  },
  {
    file: 'fig11_delay_co2.png',
    title: 'Fig 11. Delay Fuel Burn & CO₂ Emissions (OpenAP)',
    category: 'Risk & Verification',
    caption: 'Daily airborne holding and ground taxi/queue CO₂ emissions modeled via OpenAP fuel flow rates.',
  },
  {
    file: 'fig12_bluesky_verification.png',
    title: 'Fig 12. Closed-Loop BlueSky Verification',
    category: 'Risk & Verification',
    caption: 'Headless BlueSky ASAS conflict-detection verification confirming threshold timing accuracy and zero separation infringements.',
  },
  {
    file: 'fig4_hourly_grid_PRESENT.png',
    title: 'Fig 4 Grid. Hourly Demand vs Served — Present',
    category: 'Hourly Profiles',
    caption: 'All seven scenarios side-by-side showing hourly scheduled demand vs served runway movements under present demand.',
  },
  {
    file: 'fig4_hourly_grid_FY2035_MID.png',
    title: 'Fig 4 Grid. Hourly Demand vs Served — FY2035 Mid',
    category: 'Hourly Profiles',
    caption: 'All seven scenarios side-by-side under FY2035 Mid forecast (223,000 mov/yr).',
  },
  {
    file: 'fig4_hourly_grid_FY2035_HIGH.png',
    title: 'Fig 4 Grid. Hourly Demand vs Served — FY2035 High',
    category: 'Hourly Profiles',
    caption: 'All seven scenarios side-by-side under FY2035 High forecast (240,000 mov/yr).',
  },
  {
    file: 'fig4_hourly_S1_CURRENT_AIP_PRESENT.png',
    title: 'Fig 4. S1 Current AIP — Present',
    category: 'Hourly Profiles',
    caption: 'Hourly throughput profile for S1 Current AIP under Present demand.',
  },
  {
    file: 'fig4_hourly_S1_CURRENT_AIP_FY2035_HIGH.png',
    title: 'Fig 4. S1 Current AIP — FY2035 High',
    category: 'Hourly Profiles',
    caption: 'Hourly throughput profile showing queue spill-over past 22:00 under S1 Current AIP at FY2035 High demand.',
  },
  {
    file: 'fig4_hourly_S2_DEPENDENT_STAGGERED_FY2035_HIGH.png',
    title: 'Fig 4. S2 Dependent Staggered — FY2035 High',
    category: 'Hourly Profiles',
    caption: 'Hourly throughput profile for S2 Dependent Staggered (1.5 NM diagonal) at FY2035 High demand.',
  },
  {
    file: 'fig4_hourly_S3A_MIXED_RELAXEDAPRONRULES_FY2035_HIGH.png',
    title: 'Fig 4. S3A Mixed Relaxed Apron — FY2035 High',
    category: 'Hourly Profiles',
    caption: 'Hourly throughput profile for S3A Mixed Mode (apron rules relaxed) at FY2035 High demand.',
  },
  {
    file: 'fig4_hourly_S3B_MIXED_CURRENTAPRONRULES_FY2035_HIGH.png',
    title: 'Fig 4. S3B Mixed Apron Enforced — FY2035 High',
    category: 'Hourly Profiles',
    caption: 'Hourly throughput profile for S3B Mixed Mode (strict apron assignment) at FY2035 High demand.',
  },
];

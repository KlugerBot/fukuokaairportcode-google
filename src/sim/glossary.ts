export interface GlossaryEntry {
  term: string;
  fullName: string;
  category: 'Sequencing & Wake' | 'Runway & Physics' | 'Metrics & Risk' | 'Study Conventions';
  shortDef: string;
  detail: string;
}

export const GLOSSARY_ENTRIES: GlossaryEntry[] = [
  {
    term: 'FCFS',
    fullName: 'First Come, First Served',
    category: 'Sequencing & Wake',
    shortDef: 'Arrivals land strictly in the order they become ready on approach.',
    detail:
      'Baseline arrival sequencing rule: aircraft are sequenced onto the runway strictly by their ready time with no reordering. Simple and equitable, though consecutive Heavy–Medium–Heavy alternations create larger wake gaps.',
  },
  {
    term: 'CPS (k=2)',
    fullName: 'Constrained Position Shifting (max shift k)',
    category: 'Sequencing & Wake',
    shortDef: 'Reorders arrivals by up to k places from FCFS to pack wake gaps tighter and cut delay.',
    detail:
      'Dynamic-programming arrival optimizer (Balakrishnan & Chandran, 2010). Each arriving aircraft may move at most k positions earlier or later than its FCFS rank (default k = 2) to group compatible wake classes and reduce total arrival holding. FCFS is automatically retained if CPS does not reduce delay.',
  },
  {
    term: 'Legacy ICAO',
    fullName: 'ICAO Doc 4444 3-Category Wake Separation',
    category: 'Sequencing & Wake',
    shortDef: 'Traditional Heavy / Medium / Light wake turbulence spacing (3–5 NM at FUK).',
    detail:
      'Conventional ICAO PANS-ATM Table 8-1 distance minima: Heavy→Heavy 4 NM, Heavy→Medium 5 NM, and 3 NM Minimum Radar Separation (MRS) for all other FUK pairs; 120 s departure wake behind a Heavy.',
  },
  {
    term: '7-Group eWTS (WTG)',
    fullName: 'ICAO 7-Group Wake Turbulence Groups / JCAB eWTS',
    category: 'Sequencing & Wake',
    shortDef: 'Modern 7-class wake matrix (A–G) used at Haneda & Narita for tighter safe spacing.',
    detail:
      'Refines Heavy and Medium aircraft into 7 MTOM/wingspan groups (B789/A333 = B, B763 = C, B738/A320 = D, E170/CRJ7 = F, ATR 42 = G). Cuts arrival gaps behind most widebodies (e.g., B→B 3 NM instead of 4 NM; B→D 4 NM instead of 5 NM), reducing delay but tightening runway-occupancy margins.',
  },
  {
    term: 'CSPR',
    fullName: 'Closely Spaced Parallel Runways (< 760 m / 2,500 ft)',
    category: 'Runway & Physics',
    shortDef: 'Parallel runways too close for independent operations; FUK runways are 210.6 m apart.',
    detail:
      'Because 16L and 16R are separated by only 210.6 m (691 ft)—far below the 4,300 ft floor for independent approaches—they act as one runway for wake turbulence and require a 1.5 NM diagonal stagger between dependent arrivals (FAA JO 7110.308D).',
  },
  {
    term: 'ROT',
    fullName: 'Runway Occupancy Time',
    category: 'Runway & Physics',
    shortDef: 'Seconds an aircraft occupies the runway (touchdown to vacate, or takeoff roll to airborne).',
    detail:
      'Arrival ROT is drawn from empirical log-normal distributions by RECAT-EU group (44.6–55.5 s mean, Pérez Maroto et al. 2026); departure ROT is derived from EUROCONTROL take-off distance and V2. In this model, ROT is an interior constraint inside the threshold-to-threshold separation gap, never stacked additively on top of wake spacing.',
  },
  {
    term: 'ROT Factor',
    fullName: 'Runway Occupancy Time Sensitivity Multiplier',
    category: 'Runway & Physics',
    shortDef: 'Scales all aircraft ROT means (1.00× baseline up to 1.50× slower runway exits).',
    detail:
      'Used for sensitivity testing (1.25× and 1.50×, following Sekine et al. 2021) because Barcelona ADS-B baseline ROT reflects High-Intensity Runway Operations (HIRO) and may act as a lower bound for Fukuoka.',
  },
  {
    term: 'CSPR Mixed Rule',
    fullName: 'Cross-Runway Arrival ↔ Departure Coupling',
    category: 'Runway & Physics',
    shortDef: 'Strict = no simultaneous takeoff and landing across 16L/16R (MLIT rule); Relaxed = 10 s allowance.',
    detail:
      'Under Strict mode (default, per MLIT and Fukuoka committee documentation), a departure on one runway waits until an arrival on the parallel runway has vacated, and an arrival must be ≥2 NM out and after liftoff. Relaxed mode tests a 10 s post-threshold departure roll allowance for sensitivity only.',
  },
  {
    term: 'Active Crossing (XING)',
    fullName: 'Cross-Apron Active Runway Crossing',
    category: 'Runway & Physics',
    shortDef: 'Taxiing across the parallel active runway (40 s block + 60 s base extra ground time).',
    detail:
      'Domestic aprons lie east of 16L and International aprons lie west of 16R. Any DOM flight using 16R or INT flight using 16L must cross the intermediate active runway, blocking it for 40 s and adding at least 60 s of extra ground time (tracked separately from runway queue delay).',
  },
  {
    term: '16R* (16R-Equipped)',
    fullName: '16R Approach-Aid Counterfactual Flag (*)',
    category: 'Study Conventions',
    shortDef: 'Marks scenarios that land aircraft on 16R, which today lacks approach lighting.',
    detail:
      'Per AIP Japan RJFF AD2.12, Runway 16R/34L currently has NIL approach lighting and is departures-only. Scenarios S2, S3A, S3B, S4, and S5 quantify the capacity benefit if 16R were equipped with instrument approach aids in the future.',
  },
  {
    term: 'AIP',
    fullName: 'Aeronautical Information Publication',
    category: 'Study Conventions',
    shortDef: 'Official aviation publication defining RJFF runway specs, curfew, and operating procedures.',
    detail:
      'AIP Japan RJFF AD 2 (effective 20 March 2025) establishes Runway 16L (2,800 m, PALS CAT I), Runway 16R (2,500 m, NIL ALS), the 07:00–22:00 JST operating window, and published Mode S1 runway assignments.',
  },
  {
    term: 'DOM / INT',
    fullName: 'Domestic (East Apron) / International (West Apron)',
    category: 'Study Conventions',
    shortDef: 'Sector identifying which terminal side a flight uses (DOM → 16L home; INT → 16R home).',
    detail:
      'Determines whether a flight incurs an active runway crossing when assigned to 16L or 16R.',
  },
  {
    term: 'P95 Delay',
    fullName: '95th-Percentile Delay',
    category: 'Metrics & Risk',
    shortDef: '95% of flights wait less than this value; captures the worst 5% congestion tail.',
    detail:
      'Averages can hide severe peak-period queues. P95 shows the delay experienced by the 95th percentile of arrivals or departures across the day (or pooled across all Monte Carlo replications).',
  },
  {
    term: 'Monte Carlo (MC)',
    fullName: 'Stochastic Multi-Day Replication',
    category: 'Metrics & Risk',
    shortDef: 'Runs many randomized days (log-normal ROT, readiness jitter, 18 s delivery variance).',
    detail:
      'Simulates realistic operational variability across 25–100 independent days to quantify tail delays (MC P95), go-around risk, and curfew diversion probability rather than relying on a single average day.',
  },
  {
    term: 'Curfew & P(div)',
    fullName: '22:00 JST Curfew Breaches & Diversion Probability',
    category: 'Metrics & Risk',
    shortDef: 'Movements pushed past 22:00 JST; P(div) is the share of MC days with an arrival after 22:00.',
    detail:
      'Fukuoka enforces a strict 22:00–07:00 JST curfew. In the deterministic run, "curfew" counts average-day breaches (often 0 in PRESENT), while Monte Carlo P(div) measures the percentage of days where random late-evening delays push at least one arrival past 22:00, forcing a diversion.',
  },
  {
    term: 'GA %',
    fullName: 'ROT-Limited Go-Around Probability',
    category: 'Metrics & Risk',
    shortDef: 'Share of consecutive arrivals where the leader has not cleared the runway (Japan limit 0.50%).',
    detail:
      'Computed across Monte Carlo runs whenever a following arrival’s realized threshold time (including delivery error) arrives before the leader finishes its realized ROT. Japan requires simultaneous runway occupancy risk to stay below 0.50% (Sekine et al., 2021).',
  },
  {
    term: 'Sat. Cap (/hr)',
    fullName: 'Steady-State Saturation Capacity',
    category: 'Metrics & Risk',
    shortDef: 'Maximum movements served per hour under unlimited queued demand (vs 40 / 45 official targets).',
    detail:
      'Measured by feeding a 90 mov/hr alternating ARR/DEP stream for 3 hours and counting Hour-2 steady-state throughput. Sits above declared slot limits (35/38/40/45/hr) because the model evaluates straight-in RWY 16 instrument flow without RWY 34 circling, weather, or scheduling buffers.',
  },
  {
    term: 'BlueSky .scn',
    fullName: 'BlueSky ATC Simulator Scenario File',
    category: 'Study Conventions',
    shortDef: 'Exportable 4D flight script (CRE/SPD/ALT/DEL) for closed-loop replay in TU Delft BlueSky.',
    detail:
      'Spawns every arrival 6 NM out on final so it crosses the threshold at its sequenced time, and spawns departures at the threshold at their roll time for visual replay or ASAS conflict-detection checks.',
  },
];

export const QUICK_TIPS = {
  scenario:
    'Runway allocation policy (S0–S5). Starred (*) scenarios land aircraft on 16R, which requires installing approach lighting.',
  demandCase:
    'Daily traffic volume: Present (Dec 2026, 480/day), FY2035 Mid (223k/yr), or FY2035 High (240k/yr) built by stratified sampling.',
  wakeScheme:
    'Legacy = ICAO 3-class (H/M/L). 7-Group eWTS = newer ICAO 7-class wake matrix (A–G) used at Haneda and Narita.',
  seqMode:
    'FCFS = First Come, First Served (arrival order). CPS = Constrained Position Shifting (reorders arrivals up to k slots to cut delay).',
  rotFactor:
    'Multiplier on aircraft Runway Occupancy Time (1.00× empirical baseline; 1.25×–1.50× tests slower exits).',
  csprMixedRule:
    'Strict = no simultaneous takeoff and landing across 16L/16R (MLIT rule). Relaxed = 10 s departure roll allowance after landing threshold.',
  curfew:
    'Deterministic count of flights pushed past the 22:00 JST noise curfew. Arrivals after 22:00 cannot land and become diversion candidates.',
  throughput:
    'Maximum movements served in a single clock hour compared against Fukuoka’s 40/hr slot limit and 45/hr MLIT target.',
  delay:
    'Runway queue wait beyond scheduled/ready time (Arrival = airborne holding; Departure = runway queue). P95 is the worst-5% threshold.',
  crossingsCo2:
    'Active runway crossings by cross-apron flights (40 s runway block each) and daily delay CO2 from OpenAP-calibrated holding & idle fuel flows.',
  mcCurfew:
    'Share of Monte Carlo days with ≥1 movement after 22:00 JST. Runway-induced counts only flights ready before 22:00 that the queue pushed late.',
  mcDivert:
    'P(div): percentage of Monte Carlo days with at least one arrival pushed past 22:00 JST (forcing diversion to another airport).',
  mcGoAround:
    'GA %: share of consecutive same-runway arrivals where realized spacing is shorter than leader ROT. Japan safety limit is 0.50%.',
  mcP95:
    '95th-percentile arrival holding and departure delay pooled across all flights and all Monte Carlo replications.',
  satCap:
    'Theoretical maximum movements/hr served under a 90/hr alternating queue (Hour-2 steady state). Compare to 35/38/40/45 official benchmarks.',
};

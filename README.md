# Fukuoka Airport (RJFF) Runway Capacity Studio

Interactive web workbench for Fukuoka Airport's dual close-parallel runway (16L/16R, 210.6 m centre-line spacing) capacity simulation study, migrated to React + TypeScript + Vite.

## Running Locally

```bash
npm install
npm run dev
```

The development server listens on `http://0.0.0.0:3000`.

## Key Features

- **Interactive Runway Capacity Simulator**: Run all seven operating scenarios (`S0_SINGLE_PRE2025` through `S5_DEDICATED_MEDIUM`) against Present (Dec 2026, 480 mov/day), FY2035 Mid (223k/yr), and FY2035 High (240k/yr) demand cases.
- **Separation & Sequencing Controls**: Switch between legacy ICAO Doc 4444 and ICAO 7-group WTG (JCAB eWTS) wake separation, FCFS vs Constrained Position Shifting (CPS) arrival sequencing, ROT sensitivity scaling (`1.00×`–`1.50×`), and strict vs relaxed CSPR mixed rules.
- **2D Runway Schematic & Playback**: Scrub or play back the 07:00–22:00 JST operating day on Runways 16L (2,800 m) and 16R (2,500 m) to inspect final approaches, departures, and active cross-apron runway crossings.
- **Monte Carlo Risk & Saturation Benchmarks**: Evaluate stochastic P95 delays, ROT-limited go-around probability against Japan's 0.5% limit, 22:00 JST curfew breach/diversion risk, and steady-state saturation throughput against official FUK benchmarks (35 / 38 / 40 / 45 mov/hr).
- **Study Figures & Exports**: Browse the archived study figures (`output/figures/`), search the full sequenced flight table, and download native BlueSky `.scn` scenarios or results CSVs directly from the browser.

## Reference Assets Preserved

- `fukuoka_flights.csv` (and `public/fukuoka_flights.csv`): December 2026 daily timetable (480 movements)
- `output/figures/` (and `public/figures/`): Pre-generated study figures (`fig1`–`fig12` and hourly grids)
- `docs/`: Regulatory references (`REFERENCES.md`) and AIP Japan RJFF extracts

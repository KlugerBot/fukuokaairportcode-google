import React, { useMemo, useState } from 'react';
import { Download, Search } from 'lucide-react';
import { SCENARIOS } from '../sim/constants';
import { GLOSSARY_ENTRIES, GlossaryEntry } from '../sim/glossary';

type CategoryFilter = 'All' | GlossaryEntry['category'];

const CATEGORIES: CategoryFilter[] = [
  'All',
  'Sequencing & Wake',
  'Runway & Physics',
  'Metrics & Risk',
  'Study Conventions',
];

const PIPELINE_STEPS = [
  {
    step: '01',
    title: 'Timetable & Fleet Enrichment',
    body: 'Starts from 480 daily-operating December 2026 movements (240 ARR / 240 DEP, 07:00–22:00 JST). Each flight is assigned one of 9 fleet aircraft types (EUROCONTROL APD speeds & take-off distances) plus empirical log-normal arrival ROT and derived departure ROT.',
  },
  {
    step: '02',
    title: 'Stratified Demand Growth',
    body: 'FY2035 Mid (223k/yr, 611/day) and FY2035 High (240k/yr, 658/day) add extra flights by largest-remainder stratified sampling across (hour × movement × sector) using a fixed seed (2026), keeping hourly peaks and fleet shares realistic.',
  },
  {
    step: '03',
    title: 'CSPR Separation & Blumstein Final Approach',
    body: '16L and 16R sit 210.6 m apart (< 760 m), so every pair type is coupled across both runways: 1.5 NM diagonal arrival stagger (full wake behind Heavies), 60 s cross-runway departure base, and no simultaneous landing and take-off under the MLIT strict rule. ROT acts inside the gap, never added on top.',
  },
  {
    step: '04',
    title: 'Three-Phase Sequencing & CPS Optimization',
    body: 'Phase A sequences arrivals first (FCFS or CPS dynamic program with max shift k = 2). Phase B schedules cross-apron arrival runway crossings (40 s block). Phase C inserts departures into remaining gaps without ever displacing an arrival.',
  },
  {
    step: '05',
    title: 'Monte Carlo Risk, Saturation & BlueSky Verification',
    body: '100 stochastic replications sample log-normal ROT, readiness jitter (±300 s ARR / ±180 s DEP), and 18 s IAT delivery error to evaluate P95 delays, ROT-limited go-around probability (0.50% Japan limit), and 22:00 curfew diversion probability P(div).',
  },
];

const TABLE_COLUMNS = [
  { col: 'scenario', meaning: 'Operating Scenario', desc: 'One of the 7 runway policies (S0 through S5).' },
  { col: 'wake', meaning: 'Wake Turbulence Scheme', desc: 'legacy = ICAO 3-class (H/M/L); wtg = ICAO 7-group Wake Turbulence Groups (JCAB eWTS).' },
  { col: 'seq', meaning: 'Arrival Sequencing', desc: 'fcfs = First Come, First Served; cps = Constrained Position Shifting (max shift k = 2).' },
  { col: 'avg dep', meaning: 'Avg Departure Delay (s)', desc: 'Mean departure runway queue wait beyond ready time (MC mean when Monte Carlo is active).' },
  { col: 'avg arr', meaning: 'Avg Arrival Holding (s)', desc: 'Mean airborne holding / delay on approach beyond ready time (MC mean when MC is active).' },
  { col: 'p95 dep / p95 arr', meaning: '95th-Percentile Delays (s)', desc: '95% of flights wait less than this; captures worst-5% congestion tails.' },
  { col: 'xings', meaning: 'Runway Crossings (/day)', desc: 'Count of cross-apron flights that must taxi across the parallel active runway (40 s block).' },
  { col: 'curfew', meaning: 'Deterministic Curfew Count', desc: 'Movements pushed past 22:00 JST in the single average-case (no-jitter) run.' },
  { col: 'P(div)', meaning: 'Diversion Probability (%)', desc: 'Share of Monte Carlo days with ≥1 arrival pushed past 22:00 JST (forced diversion).' },
  { col: 'GA %', meaning: 'Go-Around Probability (%)', desc: 'Consecutive arrivals whose realized spacing < leader ROT. Japan safety ceiling is 0.50%.' },
  { col: 'sat/hr', meaning: 'Saturation Capacity (/hr)', desc: 'Steady-state Hour-2 throughput under 90/hr queued demand vs 35 / 38 / 40 / 45 benchmarks.' },
  { col: '16R?', meaning: '16R Approach-Aid Flag (*)', desc: 'Marks counterfactual scenarios that land aircraft on Runway 16R (currently NIL approach lighting).' },
];

export const GuideView: React.FC = () => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<CategoryFilter>('All');

  const filteredGlossary = useMemo(() => {
    const q = query.trim().toLowerCase();
    return GLOSSARY_ENTRIES.filter((entry) => {
      if (category !== 'All' && entry.category !== category) return false;
      if (!q) return true;
      return `${entry.term} ${entry.fullName} ${entry.shortDef} ${entry.detail}`
        .toLowerCase()
        .includes(q);
    });
  }, [query, category]);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-lg font-semibold text-slate-900">
            Methodology Guide, Abbreviations &amp; Table Reference
          </h1>
          <p className="text-xs text-slate-600 mt-1 max-w-3xl leading-relaxed">
            Plain-language definitions for every control, acronym, scenario policy, metric column,
            and Monte Carlo risk statistic used in the Fukuoka Airport (RJFF) Runway Capacity Studio.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/docs/Fukuoka_Runway_Capacity_Study.docx"
            download="Fukuoka_Runway_Capacity_Study.docx"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Full A–Z Methodology (.docx)
          </a>
          <a
            href="/docs/Fukuoka_Findings.docx"
            download="Fukuoka_Findings.docx"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-800 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            Findings &amp; Table Guide (.docx)
          </a>
        </div>
      </div>

      {/* Section 1: Searchable Glossary of Abbreviations & Controls */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-slate-200">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              01. Definitions &amp; Abbreviations Glossary
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Quick lookup for simulator controls, aviation standards, and output statistics
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Filter terms (e.g. CPS, eWTS, ROT)…"
                className="pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-md focus:outline-none focus:border-blue-600 focus:bg-white w-56"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
              {CATEGORIES.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                    category === cat
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {filteredGlossary.map((item) => (
            <div
              key={item.term}
              className="p-4 bg-slate-50/70 border border-slate-200/90 rounded-md space-y-1.5"
            >
              <div className="flex items-baseline justify-between gap-2">
                <div className="flex items-baseline gap-2 flex-wrap">
                  <span className="font-mono text-sm font-bold text-blue-700">{item.term}</span>
                  <span className="text-xs font-semibold text-slate-900">{item.fullName}</span>
                </div>
                <span className="text-[11px] font-mono text-slate-400 shrink-0">
                  {item.category}
                </span>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">{item.detail}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 2: How the Revised Simulation Logic Works (A to Z) */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="pb-3 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            02. Research Logic &amp; Simulation Pipeline (A to Z)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Unified architecture from December 2026 timetable through Monte Carlo risk and closed-loop BlueSky verification
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
          {PIPELINE_STEPS.map((st) => (
            <div
              key={st.step}
              className="p-3.5 bg-slate-50 border border-slate-200 rounded-md flex flex-col gap-1.5"
            >
              <span className="font-mono text-xs font-bold text-blue-700">Step {st.step}</span>
              <h3 className="text-xs font-semibold text-slate-900">{st.title}</h3>
              <p className="text-xs text-slate-600 leading-relaxed">{st.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Section 3: Operating Scenarios (S0–S5) */}
      <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            03. Operating Scenarios Reference (S0–S5)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Independent simultaneous parallel approaches (Changi 2d/2e) are excluded because RJFF’s 210.6 m spacing is below the 4,300 ft regulatory floor.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2.5 px-4 font-semibold">Code &amp; Scenario</th>
                <th className="py-2.5 px-3 font-semibold">Changi Origin</th>
                <th className="py-2.5 px-3 font-semibold">Arrival Assignment</th>
                <th className="py-2.5 px-3 font-semibold">Departure Assignment</th>
                <th className="py-2.5 px-4 font-semibold">16R Equipment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {SCENARIOS.map((sc) => (
                <tr key={sc.id} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4">
                    <div className="font-mono font-semibold text-slate-900">
                      {sc.code} · {sc.name}
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">{sc.id}</div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600">{sc.changiOrigin}</td>
                  <td className="py-2.5 px-3 text-slate-700">{sc.arrivalRule}</td>
                  <td className="py-2.5 px-3 text-slate-700">{sc.departureRule}</td>
                  <td className="py-2.5 px-4 font-mono text-slate-700">
                    {sc.requires16R ? 'Required (*)' : 'As equipped today'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Section 4: Side-by-Side Table Columns & Monte Carlo Footnote */}
      <section className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
        <div className="pb-3 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            04. Reading the Side-by-Side Comparison Table &amp; Monte Carlo Footnote
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Exact interpretation of every column in the 28-row summary table (7 scenarios × 2 wake schemes × 2 sequencing modes)
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                <th className="py-2 px-3 font-semibold">Column</th>
                <th className="py-2 px-3 font-semibold">Full Name</th>
                <th className="py-2 px-3 font-semibold">How to Read It</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {TABLE_COLUMNS.map((row) => (
                <tr key={row.col} className="hover:bg-slate-50">
                  <td className="py-2 px-3 font-mono font-semibold text-blue-700 whitespace-nowrap">
                    {row.col}
                  </td>
                  <td className="py-2 px-3 font-medium text-slate-900 whitespace-nowrap">
                    {row.meaning}
                  </td>
                  <td className="py-2 px-3 text-slate-600 leading-relaxed">{row.desc}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Monte Carlo Footnote Explainer & Worked Row */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 pt-2">
          <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-2">
            <h3 className="text-xs font-semibold text-slate-900">
              Why the Monte Carlo Footnote Matters
            </h3>
            <p className="text-xs italic text-slate-700">
              “With Monte Carlo, delays are MC means/P95; ‘curfew’ is the deterministic count; P(div)
              = share of days with an arrival after 22:00.”
            </p>
            <p className="text-xs text-slate-600 leading-relaxed">
              In PRESENT demand, every row shows <span className="font-mono font-semibold">curfew = 0</span>{' '}
              because on a single average day with zero randomness, all 480 flights finish before
              22:00 JST. Yet <span className="font-mono font-semibold">P(div) = 32%</span> because
              across 100 randomized Monte Carlo days, late-evening schedule jitter pushes at least
              one arrival past 22:00 on roughly one-third of days, making it a diversion candidate.
            </p>
          </div>

          <div className="p-4 bg-slate-50 border border-slate-200 rounded-md space-y-2">
            <h3 className="text-xs font-semibold text-slate-900">
              Worked Example: Reading One Row (S3A · wtg · cps, PRESENT)
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Both runways operate fully mixed under 7-group eWTS wake rules with CPS arrival
              sequencing (k=2): mean departure delay is{' '}
              <span className="font-mono font-semibold text-slate-900">107 s</span>, mean arrival
              holding is <span className="font-mono font-semibold text-slate-900">18 s</span>,
              worst-5% delays are{' '}
              <span className="font-mono font-semibold text-slate-900">369 s / 95 s</span>, with{' '}
              <span className="font-mono font-semibold text-slate-900">130</span> active crossings,
              go-around probability{' '}
              <span className="font-mono font-semibold text-emerald-700">0.17%</span> (well under
              Japan’s 0.50% limit), and saturation capacity of{' '}
              <span className="font-mono font-semibold text-slate-900">56 mov/hr</span> (requiring
              16R approach lighting).
            </p>
          </div>
        </div>
      </section>
    </div>
  );
};

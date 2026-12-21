import React, { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw, FastForward } from 'lucide-react';
import { OP_END_S, OP_START_S, RWY_SPACING_M, SCENARIO_MAP, XING_BLOCK_S } from '../sim/constants';
import { formatDuration, formatTimeHMS } from '../sim/engine';
import { SimFlight, SimMetrics } from '../sim/types';

interface RunwaySchematicProps {
  flights: SimFlight[];
  metrics: SimMetrics;
}

interface ActiveCraft {
  flight: SimFlight;
  phase: 'FINAL' | 'LANDING' | 'TAKEOFF' | 'CROSSING';
  x: number; // SVG x (0..920)
  y: number; // SVG y (0..310)
  label: string;
}

const RWY_16L_Y = 108; // East runway (Domestic side = top)
const RWY_16R_Y = 202; // West runway (International side = bottom)
const THR_X = 360; // Runway threshold X
const END_16L_X = 820; // 2800m runway end
const END_16R_X = 771; // 2500m runway end (proportional)
const FINAL_START_X = 48; // 6 NM final start

export const RunwaySchematic: React.FC<RunwaySchematicProps> = ({ flights, metrics }) => {
  const [simTime, setSimTime] = useState<number>(metrics.peak_hr * 3600 + 600);
  const [playing, setPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(30);
  const [selectedId, setSelectedId] = useState<number | null>(null);

  const maxTime = Math.max(OP_END_S, Math.ceil(metrics.last_movement / 60) * 60);
  const scenarioMeta = SCENARIO_MAP[metrics.scenario];
  const isSingle = metrics.scenario === 'S0_SINGLE_PRE2025';

  useEffect(() => {
    setSimTime((prev) => Math.min(Math.max(prev, OP_START_S), maxTime));
  }, [maxTime]);

  useEffect(() => {
    if (!playing) return;
    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;
      setSimTime((prev) => {
        const next = prev + dt * speed;
        if (next >= maxTime) {
          setPlaying(false);
          return maxTime;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [playing, speed, maxTime]);

  const activeCraft = useMemo<ActiveCraft[]>(() => {
    const list: ActiveCraft[] = [];
    for (const f of flights) {
      if (!f.runway) continue;
      const rwyY = f.runway === '16L' ? RWY_16L_Y : RWY_16R_Y;
      const endX = f.runway === '16L' ? END_16L_X : END_16R_X;

      if (f.movement === 'ARR') {
        const approachS = (6.0 / f.vat_kt) * 3600;
        const spawnT = f.actual_sec - approachS;
        const vacateT = f.actual_sec + f.rot;

        if (simTime >= spawnT && simTime < f.actual_sec) {
          const frac = (simTime - spawnT) / approachS;
          list.push({
            flight: f,
            phase: 'FINAL',
            x: FINAL_START_X + frac * (THR_X - FINAL_START_X),
            y: rwyY,
            label: f.flight_no,
          });
        } else if (simTime >= f.actual_sec && simTime <= vacateT) {
          const frac = (simTime - f.actual_sec) / Math.max(1, f.rot);
          list.push({
            flight: f,
            phase: 'LANDING',
            x: THR_X + frac * (endX - THR_X) * 0.78,
            y: rwyY,
            label: f.flight_no,
          });
        }
      } else {
        const liftOffT = f.actual_sec + f.rot;
        if (simTime >= f.actual_sec && simTime <= liftOffT) {
          const frac = (simTime - f.actual_sec) / Math.max(1, f.rot);
          list.push({
            flight: f,
            phase: 'TAKEOFF',
            x: THR_X + frac * (endX - THR_X),
            y: rwyY,
            label: f.flight_no,
          });
        }
      }

      if (f.xing_rwy && f.xing_sec !== null) {
        if (simTime >= f.xing_sec && simTime <= f.xing_sec + XING_BLOCK_S) {
          const frac = (simTime - f.xing_sec) / XING_BLOCK_S;
          const xingY = f.xing_rwy === '16L' ? RWY_16L_Y : RWY_16R_Y;
          const dir = f.sector === 'INT' ? 1 : -1;
          const startY = xingY - dir * 24;
          const endY = xingY + dir * 24;
          list.push({
            flight: f,
            phase: 'CROSSING',
            x: THR_X + 260,
            y: startY + frac * (endY - startY),
            label: f.flight_no,
          });
        }
      }
    }
    return list;
  }, [flights, simTime]);

  const selectedFlight = useMemo(() => {
    if (selectedId !== null) {
      const found = flights.find((f) => f.id === selectedId);
      if (found) return found;
    }
    return activeCraft[0]?.flight ?? null;
  }, [flights, selectedId, activeCraft]);

  const activeCrossings = activeCraft.filter((c) => c.phase === 'CROSSING').length;
  const activeArr = activeCraft.filter((c) => c.phase === 'FINAL' || c.phase === 'LANDING').length;
  const activeDep = activeCraft.filter((c) => c.phase === 'TAKEOFF').length;

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      {/* Header bar */}
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            RJFF Dual Close-Parallel Runway Schematic (16L / 16R)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            True Bearing 150.24° · Centre-line spacing {RWY_SPACING_M} m (691 ft) ·{' '}
            {scenarioMeta.requires16R
              ? '16R-equipped counterfactual (requires approach lighting)'
              : 'As-equipped AIP configuration'}
          </p>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono tabular-nums text-slate-600">
          <span>JST {formatTimeHMS(simTime)}</span>
          <span className="text-slate-300">|</span>
          <span>ARR {activeArr}</span>
          <span className="text-slate-300">·</span>
          <span>DEP {activeDep}</span>
          <span className="text-slate-300">·</span>
          <span>XING {activeCrossings}</span>
        </div>
      </div>

      {/* SVG Airport Diagram */}
      <div className="bg-slate-950 relative select-none">
        <svg
          viewBox="0 0 920 310"
          className="w-full h-auto block cursor-crosshair"
          role="img"
          aria-label="Fukuoka Airport Runways 16L and 16R real-time movement schematic"
        >
          {/* Subtle coordinate grid */}
          <defs>
            <pattern id="rjff-grid" width="40" height="40" patternUnits="userSpaceOnUse">
              <path
                d="M 40 0 L 0 0 0 40"
                fill="none"
                stroke="#1e293b"
                strokeWidth="0.6"
              />
            </pattern>
          </defs>
          <rect width="920" height="310" fill="#0b1120" />
          <rect width="920" height="310" fill="url(#rjff-grid)" />

          {/* East Domestic Terminal & Apron */}
          <rect
            x="430"
            y="18"
            width="310"
            height="46"
            rx="3"
            fill="#111827"
            stroke="#334155"
            strokeWidth="1"
          />
          <text
            x="444"
            y="38"
            fill="#cbd5e1"
            fontSize="11"
            fontWeight="600"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            Domestic Terminal &amp; East Apron (DOM)
          </text>
          <text
            x="444"
            y="54"
            fill="#64748b"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            Home Runway: 16L · No crossing for DOM on 16L
          </text>

          {/* West International Terminal & Apron */}
          <rect
            x="430"
            y="248"
            width="310"
            height="46"
            rx="3"
            fill="#111827"
            stroke="#334155"
            strokeWidth="1"
          />
          <text
            x="444"
            y="268"
            fill="#cbd5e1"
            fontSize="11"
            fontWeight="600"
            fontFamily="Plus Jakarta Sans, sans-serif"
          >
            International Terminal &amp; West Apron (INT)
          </text>
          <text
            x="444"
            y="284"
            fill="#64748b"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            Home Runway: 16R · INT on 16L crosses 16R (40 s block)
          </text>

          {/* Final Approach 6 NM Corridor */}
          <line
            x1={FINAL_START_X}
            y1={RWY_16L_Y}
            x2={THR_X}
            y2={RWY_16L_Y}
            stroke="#38bdf8"
            strokeWidth="1.2"
            strokeDasharray="5 5"
            opacity="0.65"
          />
          {!isSingle && (
            <line
              x1={FINAL_START_X}
              y1={RWY_16R_Y}
              x2={THR_X}
              y2={RWY_16R_Y}
              stroke={scenarioMeta.requires16R ? '#38bdf8' : '#475569'}
              strokeWidth="1.2"
              strokeDasharray="5 5"
              opacity={scenarioMeta.requires16R ? '0.65' : '0.3'}
            />
          )}

          {/* Distance ticks along final */}
          {[6, 4, 2].map((nm) => {
            const x = THR_X - (nm / 6) * (THR_X - FINAL_START_X);
            return (
              <g key={nm}>
                <line x1={x} y1="78" x2={x} y2="232" stroke="#1e293b" strokeWidth="1" />
                <text
                  x={x}
                  y="70"
                  textAnchor="middle"
                  fill="#64748b"
                  fontSize="10"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {nm} NM
                </text>
              </g>
            );
          })}

          {/* Cross-apron taxiway crossing corridor */}
          {!isSingle && (
            <g>
              <line
                x1={THR_X + 260}
                y1="64"
                x2={THR_X + 260}
                y2="248"
                stroke="#f59e0b"
                strokeWidth="1.5"
                strokeDasharray="3 4"
                opacity="0.45"
              />
              <text
                x={THR_X + 270}
                y="158"
                fill="#f59e0b"
                fontSize="9.5"
                fontFamily="JetBrains Mono, monospace"
              >
                ACTIVE CROSSING TWY
              </text>
            </g>
          )}

          {/* Spacing dimension indicator (210.6 m) */}
          {!isSingle && (
            <g>
              <line x1="334" y1={RWY_16L_Y} x2="334" y2={RWY_16R_Y} stroke="#94a3b8" strokeWidth="1" />
              <line x1="329" y1={RWY_16L_Y} x2="339" y2={RWY_16L_Y} stroke="#94a3b8" strokeWidth="1" />
              <line x1="329" y1={RWY_16R_Y} x2="339" y2={RWY_16R_Y} stroke="#94a3b8" strokeWidth="1" />
              <text
                x="324"
                y="159"
                textAnchor="end"
                fill="#cbd5e1"
                fontSize="10"
                fontFamily="JetBrains Mono, monospace"
              >
                210.6 m
              </text>
            </g>
          )}

          {/* Runway 16L (2800m x 60m) */}
          <rect
            x={THR_X}
            y={RWY_16L_Y - 12}
            width={END_16L_X - THR_X}
            height="24"
            fill="#1e293b"
            stroke="#64748b"
            strokeWidth="1.2"
          />
          <line
            x1={THR_X + 28}
            y1={RWY_16L_Y}
            x2={END_16L_X - 24}
            y2={RWY_16L_Y}
            stroke="#94a3b8"
            strokeWidth="1.2"
            strokeDasharray="10 8"
          />
          <text
            x={THR_X + 12}
            y={RWY_16L_Y + 4}
            fill="#f8fafc"
            fontSize="10.5"
            fontWeight="700"
            fontFamily="JetBrains Mono, monospace"
          >
            16L
          </text>
          <text
            x={END_16L_X + 8}
            y={RWY_16L_Y - 2}
            fill="#cbd5e1"
            fontSize="10"
            fontFamily="JetBrains Mono, monospace"
          >
            2,800 m
          </text>
          <text
            x={END_16L_X + 8}
            y={RWY_16L_Y + 11}
            fill="#64748b"
            fontSize="9"
            fontFamily="JetBrains Mono, monospace"
          >
            PALS CAT I
          </text>

          {/* Runway 16R (2500m x 60m) */}
          <g opacity={isSingle ? 0.22 : 1}>
            <rect
              x={THR_X}
              y={RWY_16R_Y - 12}
              width={END_16R_X - THR_X}
              height="24"
              fill="#1e293b"
              stroke={scenarioMeta.requires16R ? '#38bdf8' : '#64748b'}
              strokeWidth="1.2"
            />
            <line
              x1={THR_X + 28}
              y1={RWY_16R_Y}
              x2={END_16R_X - 24}
              y2={RWY_16R_Y}
              stroke="#94a3b8"
              strokeWidth="1.2"
              strokeDasharray="10 8"
            />
            <text
              x={THR_X + 12}
              y={RWY_16R_Y + 4}
              fill="#f8fafc"
              fontSize="10.5"
              fontWeight="700"
              fontFamily="JetBrains Mono, monospace"
            >
              16R
            </text>
            <text
              x={END_16R_X + 8}
              y={RWY_16R_Y - 2}
              fill="#cbd5e1"
              fontSize="10"
              fontFamily="JetBrains Mono, monospace"
            >
              2,500 m
            </text>
            <text
              x={END_16R_X + 8}
              y={RWY_16R_Y + 11}
              fill={scenarioMeta.requires16R ? '#38bdf8' : '#64748b'}
              fontSize="9"
              fontFamily="JetBrains Mono, monospace"
            >
              {isSingle
                ? 'PRE-2025 N/A'
                : scenarioMeta.requires16R
                ? 'EQUIPPED (CF)'
                : 'DEP ONLY (NIL ALS)'}
            </text>
          </g>

          {/* Active Aircraft Markers */}
          {activeCraft.map((craft) => {
            const isSelected = selectedFlight?.id === craft.flight.id;
            const color =
              craft.phase === 'CROSSING'
                ? '#f59e0b'
                : craft.phase === 'TAKEOFF'
                ? '#34d399'
                : '#38bdf8';

            return (
              <g
                key={`${craft.flight.id}-${craft.phase}`}
                transform={`translate(${craft.x}, ${craft.y})`}
                onClick={() => setSelectedId(craft.flight.id)}
                className="cursor-pointer"
              >
                {isSelected && (
                  <circle r="13" fill="none" stroke="#ffffff" strokeWidth="1.2" opacity="0.8" />
                )}
                {craft.phase === 'CROSSING' ? (
                  <rect x="-5" y="-5" width="10" height="10" rx="1.5" fill={color} />
                ) : (
                  <polygon points="8,0 -5,-5 -2,0 -5,5" fill={color} />
                )}
                <text
                  x="0"
                  y="-10"
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="JetBrains Mono, monospace"
                >
                  {craft.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Playback controls & selected flight readout */}
      <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setPlaying((p) => !p)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              {playing ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
              {playing ? 'Pause' : 'Play'}
            </button>
            <button
              type="button"
              onClick={() => {
                setPlaying(false);
                setSimTime(metrics.peak_hr * 3600);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Jump to peak demand hour"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Peak ({String(metrics.peak_hr).padStart(2, '0')}:00)
            </button>
            <button
              type="button"
              onClick={() => setSpeed((s) => (s === 10 ? 30 : s === 30 ? 60 : 10))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-mono font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Cycle playback speed"
            >
              <FastForward className="w-3.5 h-3.5" />
              {speed}×
            </button>
          </div>

          <div className="flex-1 min-w-[200px] flex items-center gap-3">
            <span className="text-xs font-mono text-slate-500 whitespace-nowrap">07:00</span>
            <input
              type="range"
              min={OP_START_S}
              max={maxTime}
              step={5}
              value={simTime}
              onChange={(e) => setSimTime(Number(e.target.value))}
              aria-label="Simulation clock scrubber"
              className="w-full accent-blue-600 cursor-pointer"
            />
            <span className="text-xs font-mono text-slate-500 whitespace-nowrap">
              {formatTimeHMS(maxTime).slice(0, 5)}
            </span>
          </div>

          <div className="flex items-center gap-4 text-xs text-slate-600">
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="inline-block w-2.5 h-2.5 bg-sky-400 rotate-45" /> Arrival
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="inline-block w-2.5 h-2.5 bg-emerald-400 rotate-45" /> Departure
            </span>
            <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
              <span className="inline-block w-2.5 h-2.5 bg-amber-500" /> Runway Crossing
            </span>
          </div>
        </div>

        {/* Selected flight telemetry bar */}
        <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          {selectedFlight ? (
            <>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-700">
                <span className="font-mono font-semibold text-slate-900">
                  {selectedFlight.flight_no}
                </span>
                <span className="text-slate-400">·</span>
                <span>
                  {selectedFlight.movement} ({selectedFlight.sector})
                </span>
                <span className="text-slate-400">·</span>
                <span>{selectedFlight.route}</span>
                <span className="text-slate-400">·</span>
                <span className="font-mono">
                  {selectedFlight.icao_type} (Wake {selectedFlight.wake} / WTG {selectedFlight.wtg})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono tabular-nums text-slate-600">
                <span>RWY {selectedFlight.runway}</span>
                <span>Sched {selectedFlight.fuk_time}</span>
                <span>Actual {formatTimeHMS(selectedFlight.actual_sec)}</span>
                <span className={selectedFlight.delay_s > 300 ? 'text-amber-700 font-semibold' : ''}>
                  Delay {formatDuration(selectedFlight.delay_s)}
                </span>
                {selectedFlight.xing_rwy && (
                  <span className="text-amber-700">
                    Crosses {selectedFlight.xing_rwy} (+{Math.round(selectedFlight.ground_extra_s)}s ground)
                  </span>
                )}
              </div>
            </>
          ) : (
            <span className="text-slate-500">
              Scrub the timeline or click Play to inspect active runway movements and crossings.
            </span>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { Pause, Play, RotateCcw, FastForward, Ruler, SkipForward } from 'lucide-react';
import {
  COMMON_PATH_NM,
  OP_END_S,
  OP_START_S,
  RWY_SPACING_M,
  SCENARIO_MAP,
  XING_BLOCK_S,
} from '../sim/constants';
import { formatDuration, formatTimeHMS } from '../sim/engine';
import {
  ArrivalPairSeparation,
  arrivalDistToThrNm,
  buildArrivalSeparationMap,
  computeArrivalPairSeparation,
  findBestArrivalPairTime,
  RWY_LATERAL_NM,
} from '../sim/separation';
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
  distToThrNm: number | null;
}

interface VisualPair {
  sep: ArrivalPairSeparation;
  leadCraft: ActiveCraft;
  followCraft: ActiveCraft;
  isInterleavedSameRwy?: boolean;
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
  const [showDistances, setShowDistances] = useState<boolean>(true);

  const maxTime = Math.max(OP_END_S, Math.ceil(metrics.last_movement / 60) * 60);
  const scenarioMeta = SCENARIO_MAP[metrics.scenario];
  const isSingle = metrics.scenario === 'S0_SINGLE_PRE2025';
  const has16RArrivals = useMemo(
    () => flights.some((f) => f.movement === 'ARR' && f.runway === '16R'),
    [flights]
  );

  // Precompute arrival-to-arrival separation lookup for selected flight telemetry
  const arrivalSepMap = useMemo(
    () => buildArrivalSeparationMap(flights, metrics.wakeScheme),
    [flights, metrics.wakeScheme]
  );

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
        const approachS = (COMMON_PATH_NM / f.vat_kt) * 3600;
        const spawnT = f.actual_sec - approachS;
        const vacateT = f.actual_sec + f.rot;

        if (simTime >= spawnT && simTime < f.actual_sec) {
          const frac = (simTime - spawnT) / approachS;
          const distNm = arrivalDistToThrNm(f, simTime);
          list.push({
            flight: f,
            phase: 'FINAL',
            x: FINAL_START_X + frac * (THR_X - FINAL_START_X),
            y: rwyY,
            label: f.flight_no,
            distToThrNm: distNm,
          });
        } else if (simTime >= f.actual_sec && simTime <= vacateT) {
          const frac = (simTime - f.actual_sec) / Math.max(1, f.rot);
          list.push({
            flight: f,
            phase: 'LANDING',
            x: THR_X + frac * (endX - THR_X) * 0.78,
            y: rwyY,
            label: f.flight_no,
            distToThrNm: 0,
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
            distToThrNm: null,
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
            distToThrNm: null,
          });
        }
      }
    }
    return list;
  }, [flights, simTime]);

  // Active arrivals currently airborne on the 6 NM final approach, sorted front-to-back (closest to threshold first)
  const finalArrivals = useMemo(() => {
    return activeCraft
      .filter((c) => c.phase === 'FINAL' && c.distToThrNm !== null)
      .sort((a, b) => (a.distToThrNm ?? 99) - (b.distToThrNm ?? 99));
  }, [activeCraft]);

  // Live consecutive arrival pairs (in-trail OR diagonal across 16L/16R) + interleaved same-runway in-trail pairs
  const { consecutivePairs, interleavedSameRwyPairs } = useMemo(() => {
    const seq: VisualPair[] = [];
    for (let i = 0; i < finalArrivals.length - 1; i++) {
      const lead = finalArrivals[i];
      const follow = finalArrivals[i + 1];
      const sep = computeArrivalPairSeparation(
        lead.flight,
        follow.flight,
        metrics.wakeScheme,
        simTime
      );
      seq.push({ sep, leadCraft: lead, followCraft: follow });
    }

    // Also compute same-runway in-trail pairs whenever another runway's aircraft sits in between
    const interleaved: VisualPair[] = [];
    for (const rwy of ['16L', '16R'] as const) {
      const rwyArr = finalArrivals.filter((c) => c.flight.runway === rwy);
      for (let i = 0; i < rwyArr.length - 1; i++) {
        const lead = rwyArr[i];
        const follow = rwyArr[i + 1];
        const alreadyConsecutive = seq.some(
          (p) => p.leadCraft.flight.id === lead.flight.id && p.followCraft.flight.id === follow.flight.id
        );
        if (!alreadyConsecutive) {
          const sep = computeArrivalPairSeparation(
            lead.flight,
            follow.flight,
            metrics.wakeScheme,
            simTime
          );
          interleaved.push({
            sep,
            leadCraft: lead,
            followCraft: follow,
            isInterleavedSameRwy: true,
          });
        }
      }
    }

    return { consecutivePairs: seq, interleavedSameRwyPairs: interleaved };
  }, [finalArrivals, metrics.wakeScheme, simTime]);

  const selectedFlight = useMemo(() => {
    if (selectedId !== null) {
      const found = flights.find((f) => f.id === selectedId);
      if (found) return found;
    }
    return activeCraft[0]?.flight ?? null;
  }, [flights, selectedId, activeCraft]);

  const selectedSpacing =
    selectedFlight && selectedFlight.movement === 'ARR'
      ? arrivalSepMap.get(selectedFlight.id) ?? null
      : null;

  const activeCrossings = activeCraft.filter((c) => c.phase === 'CROSSING').length;
  const activeArr = activeCraft.filter((c) => c.phase === 'FINAL' || c.phase === 'LANDING').length;
  const activeDep = activeCraft.filter((c) => c.phase === 'TAKEOFF').length;

  const handleJumpToPair = () => {
    const t = findBestArrivalPairTime(flights, has16RArrivals, simTime);
    if (t !== null) {
      setPlaying(false);
      setSimTime(t);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
      {/* Header bar */}
      <div className="px-4 py-3 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-slate-900">
            RJFF Dual Close-Parallel Runway Schematic (16L / 16R)
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            True Bearing 150.24° · Centre-line spacing {RWY_SPACING_M} m ({RWY_LATERAL_NM.toFixed(3)}{' '}
            NM) ·{' '}
            {scenarioMeta.requires16R
              ? '16R-equipped counterfactual (requires approach lighting)'
              : 'As-equipped AIP configuration'}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 text-xs font-atc tabular-nums text-slate-600">
          <button
            type="button"
            onClick={() => setShowDistances((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-sans font-medium rounded border transition-colors whitespace-nowrap cursor-pointer ${
              showDistances
                ? 'bg-blue-50 border-blue-200 text-blue-800'
                : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
            title="Toggle live NM arrival distance overlay"
          >
            <Ruler className="w-3.5 h-3.5" />
            NM Distances: {showDistances ? 'ON' : 'OFF'}
          </button>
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
          aria-label="Fukuoka Airport Runways 16L and 16R real-time movement schematic with live arrival NM separation"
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
            fontFamily="B612 Mono, monospace"
          >
            Domestic Terminal &amp; East Apron (DOM)
          </text>
          <text
            x="444"
            y="54"
            fill="#64748b"
            fontSize="10"
            fontFamily="B612 Mono, monospace"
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
            fontFamily="B612 Mono, monospace"
          >
            International Terminal &amp; West Apron (INT)
          </text>
          <text
            x="444"
            y="284"
            fill="#64748b"
            fontSize="10"
            fontFamily="B612 Mono, monospace"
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
            opacity="0.55"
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
              opacity={scenarioMeta.requires16R ? '0.55' : '0.3'}
            />
          )}

          {/* Distance ticks along final */}
          {[6, 4, 2].map((nm) => {
            const x = THR_X - (nm / 6) * (THR_X - FINAL_START_X);
            return (
              <g key={nm}>
                <line x1={x} y1="74" x2={x} y2="236" stroke="#1e293b" strokeWidth="1" />
                <text
                  x={x}
                  y="64"
                  textAnchor="middle"
                  fill="#64748b"
                  fontSize="10"
                  fontFamily="B612 Mono, monospace"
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
                fontFamily="B612 Mono, monospace"
              >
                ACTIVE CROSSING TWY
              </text>
            </g>
          )}

          {/* Spacing dimension indicator (210.6 m) */}
          {!isSingle && (
            <g>
              <line x1="342" y1={RWY_16L_Y} x2="342" y2={RWY_16R_Y} stroke="#64748b" strokeWidth="1" />
              <line x1="337" y1={RWY_16L_Y} x2="347" y2={RWY_16L_Y} stroke="#64748b" strokeWidth="1" />
              <line x1="337" y1={RWY_16R_Y} x2="347" y2={RWY_16R_Y} stroke="#64748b" strokeWidth="1" />
              <text
                x="333"
                y="159"
                textAnchor="end"
                fill="#94a3b8"
                fontSize="9.5"
                fontFamily="B612 Mono, monospace"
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
            fontFamily="B612 Mono, monospace"
          >
            16L
          </text>
          <text
            x={END_16L_X + 8}
            y={RWY_16L_Y - 2}
            fill="#cbd5e1"
            fontSize="10"
            fontFamily="B612 Mono, monospace"
          >
            2,800 m
          </text>
          <text
            x={END_16L_X + 8}
            y={RWY_16L_Y + 11}
            fill="#64748b"
            fontSize="9"
            fontFamily="B612 Mono, monospace"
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
              fontFamily="B612 Mono, monospace"
            >
              16R
            </text>
            <text
              x={END_16R_X + 8}
              y={RWY_16R_Y - 2}
              fill="#cbd5e1"
              fontSize="10"
              fontFamily="B612 Mono, monospace"
            >
              2,500 m
            </text>
            <text
              x={END_16R_X + 8}
              y={RWY_16R_Y + 11}
              fill={scenarioMeta.requires16R ? '#38bdf8' : '#64748b'}
              fontSize="9"
              fontFamily="B612 Mono, monospace"
            >
              {isSingle
                ? 'PRE-2025 N/A'
                : scenarioMeta.requires16R
                ? 'EQUIPPED (CF)'
                : 'DEP ONLY (NIL ALS)'}
            </text>
          </g>

          {/* Live Arrival Separation Measurement Overlays (Same-RWY In-Trail & Cross-RWY Diagonal) */}
          {showDistances && (
            <g>
              {/* Interleaved Same-Runway In-Trail Brackets (e.g. SKY19 16L <-> ANA261G4 16L when ZE943 16R is in between) */}
              {interleavedSameRwyPairs.map(({ sep, leadCraft, followCraft }) => {
                if (sep.liveDistNm === null) return null;
                const is16L = leadCraft.flight.runway === '16L';
                const bracketY = is16L ? RWY_16L_Y - 29 : RWY_16R_Y + 29;
                const midX = (leadCraft.x + followCraft.x) / 2;
                const labelTxt = `${leadCraft.flight.runway} ${sep.liveDistNm.toFixed(2)} NM`;
                const boxW = labelTxt.length * 6.6 + 12;
                return (
                  <g key={`same-${leadCraft.flight.id}-${followCraft.flight.id}`}>
                    <line
                      x1={followCraft.x}
                      y1={leadCraft.y + (is16L ? -10 : 10)}
                      x2={followCraft.x}
                      y2={bracketY}
                      stroke="#38bdf8"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                      opacity="0.7"
                    />
                    <line
                      x1={leadCraft.x}
                      y1={leadCraft.y + (is16L ? -10 : 10)}
                      x2={leadCraft.x}
                      y2={bracketY}
                      stroke="#38bdf8"
                      strokeWidth="1"
                      strokeDasharray="2 2"
                      opacity="0.7"
                    />
                    <line
                      x1={followCraft.x}
                      y1={bracketY}
                      x2={leadCraft.x}
                      y2={bracketY}
                      stroke="#38bdf8"
                      strokeWidth="1.2"
                      opacity="0.85"
                    />
                    <rect
                      x={midX - boxW / 2}
                      y={bracketY - 8}
                      width={boxW}
                      height="15"
                      rx="3"
                      fill="#0f172a"
                      stroke="#38bdf8"
                      strokeWidth="0.9"
                    />
                    <text
                      x={midX}
                      y={bracketY + 2.5}
                      textAnchor="middle"
                      fill="#7dd3fc"
                      fontSize="9"
                      fontWeight="600"
                      fontFamily="B612 Mono, monospace"
                    >
                      {labelTxt}
                    </text>
                  </g>
                );
              })}

              {/* Consecutive Arrival Pairs (In-Trail on Same RWY OR Diagonal across 16L/16R) */}
              {consecutivePairs.map(({ sep, leadCraft, followCraft }, idx) => {
                if (sep.liveDistNm === null) return null;
                const isDiag = !sep.sameRunway;
                const midX = (leadCraft.x + followCraft.x) / 2;
                const midY = isDiag
                  ? (leadCraft.y + followCraft.y) / 2 + (idx % 2 === 0 ? -9 : 11)
                  : leadCraft.y + (leadCraft.flight.runway === '16L' ? 19 : -19);
                const labelTxt = isDiag
                  ? `${sep.liveDistNm.toFixed(2)} NM diag`
                  : `${sep.liveDistNm.toFixed(2)} NM`;
                const boxW = labelTxt.length * 6.5 + 12;
                const strokeColor = isDiag ? '#fbbf24' : '#38bdf8';
                const textColor = isDiag ? '#fde68a' : '#bae6fd';

                return (
                  <g key={`seq-${leadCraft.flight.id}-${followCraft.flight.id}`}>
                    <line
                      x1={followCraft.x}
                      y1={followCraft.y}
                      x2={leadCraft.x}
                      y2={leadCraft.y}
                      stroke={strokeColor}
                      strokeWidth={isDiag ? '1.6' : '1.4'}
                      strokeDasharray={isDiag ? '4 3' : '3 3'}
                      opacity="0.9"
                    />
                    <rect
                      x={midX - boxW / 2}
                      y={midY - 8}
                      width={boxW}
                      height="15"
                      rx="3"
                      fill="#0f172a"
                      stroke={strokeColor}
                      strokeWidth="0.9"
                    />
                    <text
                      x={midX}
                      y={midY + 2.5}
                      textAnchor="middle"
                      fill={textColor}
                      fontSize="9"
                      fontWeight="600"
                      fontFamily="B612 Mono, monospace"
                    >
                      {labelTxt}
                    </text>
                  </g>
                );
              })}
            </g>
          )}

          {/* Active Aircraft Markers */}
          {activeCraft.map((craft) => {
            const isSelected = selectedFlight?.id === craft.flight.id;
            const color =
              craft.phase === 'CROSSING'
                ? '#f59e0b'
                : craft.phase === 'TAKEOFF'
                ? '#34d399'
                : '#38bdf8';
            const is16RFinal = craft.phase === 'FINAL' && craft.flight.runway === '16R';
            const labelY = is16RFinal ? 18 : -10;

            return (
              <g
                key={`${craft.flight.id}-${craft.phase}`}
                transform={`translate(${craft.x}, ${craft.y})`}
                onClick={() => setSelectedId(craft.flight.id)}
                className="cursor-pointer"
              >
                {isSelected && (
                  <circle r="13" fill="none" stroke="#ffffff" strokeWidth="1.2" opacity="0.85" />
                )}
                {craft.phase === 'CROSSING' ? (
                  <rect x="-5" y="-5" width="10" height="10" rx="1.5" fill={color} />
                ) : (
                  <polygon points="8,0 -5,-5 -2,0 -5,5" fill={color} />
                )}
                <text
                  x="0"
                  y={labelY}
                  textAnchor="middle"
                  fill="#f8fafc"
                  fontSize="9.5"
                  fontWeight="600"
                  fontFamily="B612 Mono, monospace"
                >
                  {craft.label}
                </text>
                {showDistances && craft.phase === 'FINAL' && craft.distToThrNm !== null && (
                  <text
                    x="0"
                    y={is16RFinal ? 29 : -20}
                    textAnchor="middle"
                    fill="#94a3b8"
                    fontSize="8.5"
                    fontFamily="B612 Mono, monospace"
                  >
                    {craft.distToThrNm.toFixed(1)} NM
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>

      {/* Playback controls, Live Arrival Spacing Readout & Selected Flight Telemetry */}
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
              onClick={handleJumpToPair}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title={
                has16RArrivals
                  ? 'Jump to next staggered 16L/16R arrival sequence on final'
                  : 'Jump to next close arrival pair on 16L final'
              }
            >
              <SkipForward className="w-3.5 h-3.5" />
              {has16RArrivals ? 'Next Staggered Pair' : 'Next Close Pair'}
            </button>
            <button
              type="button"
              onClick={() => setSpeed((s) => (s === 10 ? 30 : s === 30 ? 60 : 10))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-atc font-medium text-slate-700 bg-white border border-slate-200 hover:bg-slate-100 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              title="Cycle playback speed"
            >
              <FastForward className="w-3.5 h-3.5" />
              {speed}×
            </button>
          </div>

          <div className="flex-1 min-w-[200px] flex items-center gap-3">
            <span className="text-xs font-atc text-slate-500 whitespace-nowrap">07:00</span>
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
            <span className="text-xs font-atc text-slate-500 whitespace-nowrap">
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
              <span className="inline-block w-2.5 h-2.5 bg-amber-500" /> Crossing / Diag
            </span>
          </div>
        </div>

        {/* Live Arrival-to-Arrival Separation Strip */}
        <div className="pt-2.5 border-t border-slate-200/80 space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-slate-800 inline-flex items-center gap-1.5">
              <Ruler className="w-3.5 h-3.5 text-blue-600" />
              Live Final-Approach Separation (6 NM Corridor)
            </span>
            {finalArrivals.length > 0 && (
              <span className="text-[11px] font-atc text-slate-500">
                Front → Back:{' '}
                {finalArrivals
                  .map(
                    (c) =>
                      `${c.flight.flight_no} (${c.flight.runway} · ${c.distToThrNm?.toFixed(2)} NM)`
                  )
                  .join(' → ')}
              </span>
            )}
          </div>

          {consecutivePairs.length === 0 ? (
            <p className="text-xs text-slate-500">
              {finalArrivals.length === 1
                ? `Only ${finalArrivals[0].flight.flight_no} (${finalArrivals[0].flight.runway}, ${finalArrivals[0].distToThrNm?.toFixed(2)} NM from threshold) is currently on 6 NM final. Click "${has16RArrivals ? 'Next Staggered Pair' : 'Next Close Pair'}" to inspect multi-aircraft spacing.`
                : `No arrival pair is currently within the 6 NM final corridor at ${formatTimeHMS(simTime)}. Click "${has16RArrivals ? 'Next Staggered Pair' : 'Next Close Pair'}" or press Play.`}
            </p>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
              {[...consecutivePairs, ...interleavedSameRwyPairs].map(
                ({ sep, isInterleavedSameRwy }) => {
                  const isDiag = !sep.sameRunway;
                  return (
                    <div
                      key={`${isInterleavedSameRwy ? 'int' : 'seq'}-${sep.lead.id}-${sep.follow.id}`}
                      className={`px-3 py-2 rounded-md border text-xs flex flex-wrap items-center justify-between gap-2 ${
                        isDiag
                          ? 'bg-amber-50/60 border-amber-200/80'
                          : 'bg-white border-slate-200'
                      }`}
                    >
                      <div className="flex items-center gap-1.5 font-atc text-slate-800">
                        <span className="font-semibold">{sep.lead.flight_no}</span>
                        <span className="text-[10px] text-slate-500">({sep.lead.runway})</span>
                        <span className="text-slate-400">→</span>
                        <span className="font-semibold">{sep.follow.flight_no}</span>
                        <span className="text-[10px] text-slate-500">({sep.follow.runway})</span>
                        {isInterleavedSameRwy && (
                          <span className="text-[10px] font-sans text-blue-700 font-medium">
                            same-RWY in-trail
                          </span>
                        )}
                      </div>
                      <div className="flex items-center gap-2 font-atc tabular-nums">
                        <span
                          className={`font-semibold ${
                            isDiag ? 'text-amber-800' : 'text-blue-700'
                          }`}
                        >
                          {sep.liveDistNm?.toFixed(2)} NM {isDiag ? 'diag' : 'in-trail'}
                        </span>
                        <span className="text-slate-400">·</span>
                        <span className="text-slate-600">{Math.round(sep.deltaSec)}s</span>
                        <span className="text-[10px] text-slate-500">
                          (min {sep.requiredMinNm.toFixed(1)} NM)
                        </span>
                      </div>
                    </div>
                  );
                }
              )}
            </div>
          )}
        </div>

        {/* Selected flight telemetry bar */}
        <div className="pt-2 border-t border-slate-200/80 flex flex-wrap items-center justify-between gap-2 text-xs">
          {selectedFlight ? (
            <>
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-slate-700">
                <span className="font-atc font-semibold text-slate-900">
                  {selectedFlight.flight_no}
                </span>
                <span className="text-slate-400">·</span>
                <span>
                  {selectedFlight.movement} ({selectedFlight.sector})
                </span>
                <span className="text-slate-400">·</span>
                <span>{selectedFlight.route}</span>
                <span className="text-slate-400">·</span>
                <span className="font-atc">
                  {selectedFlight.icao_type} ({selectedFlight.vat_kt} kt · Wake {selectedFlight.wake}{' '}
                  / WTG {selectedFlight.wtg})
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-atc tabular-nums text-slate-600">
                <span>RWY {selectedFlight.runway}</span>
                <span>Sched {selectedFlight.fuk_time}</span>
                <span>Actual {formatTimeHMS(selectedFlight.actual_sec)}</span>
                <span className={selectedFlight.delay_s > 300 ? 'text-amber-700 font-semibold' : ''}>
                  Delay {formatDuration(selectedFlight.delay_s)}
                </span>
                {selectedSpacing?.prevAny && (
                  <span className="text-blue-700">
                    Behind {selectedSpacing.prevAny.lead.flight_no} (
                    {selectedSpacing.prevAny.lead.runway}):{' '}
                    {selectedSpacing.prevAny.minDistNm.toFixed(2)} NM{' '}
                    {selectedSpacing.prevAny.sameRunway ? 'in-trail' : 'diag'}
                  </span>
                )}
                {selectedSpacing?.prevSameRwy &&
                  selectedSpacing.prevAny &&
                  !selectedSpacing.prevAny.sameRunway && (
                    <span className="text-slate-700">
                      Same-RWY {selectedSpacing.prevSameRwy.lead.flight_no}:{' '}
                      {selectedSpacing.prevSameRwy.minDistNm.toFixed(2)} NM
                    </span>
                  )}
                {selectedFlight.xing_rwy && (
                  <span className="text-amber-700">
                    Crosses {selectedFlight.xing_rwy} (+{Math.round(selectedFlight.ground_extra_s)}s
                    ground)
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

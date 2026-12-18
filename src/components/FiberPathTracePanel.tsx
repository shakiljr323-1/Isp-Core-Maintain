import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Cable,
  CheckCircle2,
  Maximize2,
  Route,
  Search,
  X,
} from 'lucide-react';
import type { Subscriber } from '../types';
import { formatDistanceMeters } from '../utils/geo';
import {
  type FiberPathTraceResult,
  type FiberTraceHop,
  type OpticalWavelengthNm,
  traceStatusColor,
  traceStatusLabel,
} from '../utils/fiberPathTrace';

interface FiberPathTracePanelProps {
  subscribers: Subscriber[];
  trace: FiberPathTraceResult | null;
  wavelengthNm: OpticalWavelengthNm;
  activeHopId: string | null;
  onChangeWavelength: (wl: OpticalWavelengthNm) => void;
  onSelectSubscriber: (subId: string) => void;
  onFocusHop: (hop: FiberTraceHop) => void;
  onFitPath: () => void;
  onOpenSplicingDiagram: () => void;
  onOpenOnuDiagnostics?: (sub: Subscriber) => void;
  onClose: () => void;
}

export const FiberPathTracePanel: React.FC<FiberPathTracePanelProps> = ({
  subscribers,
  trace,
  wavelengthNm,
  activeHopId,
  onChangeWavelength,
  onSelectSubscriber,
  onFocusHop,
  onFitPath,
  onOpenSplicingDiagram,
  onOpenOnuDiagnostics,
  onClose,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [filterMode, setFilterMode] = useState<'all' | 'degraded'>('all');

  const filteredSubs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return subscribers
      .filter((s) => {
        if (filterMode === 'degraded' && s.opticalHealth === 'Optimal') return false;
        if (!q) return true;
        return (
          s.userId.toLowerCase().includes(q) ||
          s.fullName.toLowerCase().includes(q) ||
          s.onuMac.toLowerCase().includes(q) ||
          s.ponPort.toLowerCase().includes(q)
        );
      })
      .sort((a, b) => a.onuRxDbm - b.onuRxDbm); // weakest signal first
  }, [subscribers, searchQuery, filterMode]);

  const degradedCount = useMemo(
    () => subscribers.filter((s) => s.opticalHealth !== 'Optimal').length,
    [subscribers]
  );

  // Build SVG Attenuation Waterfall coordinates
  const waterfallSvg = useMemo(() => {
    if (!trace || trace.hops.length < 2) return null;
    const width = 320;
    const height = 112;
    const padL = 34;
    const padR = 12;
    const padT = 14;
    const padB = 22;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const minDbm = -32;
    const maxDbm = 8;
    const totalDist = Math.max(100, trace.totalOtdrMeters);

    const xOf = (dist: number) => padL + (dist / totalDist) * plotW;
    const yOf = (dbm: number) => {
      const clamped = Math.max(minDbm, Math.min(maxDbm, dbm));
      return padT + ((maxDbm - clamped) / (maxDbm - minDbm)) * plotH;
    };

    const points: Array<{ x: number; y: number; hop?: FiberTraceHop; dbm: number }> = [];
    trace.hops.forEach((hop) => {
      const x = xOf(hop.cumulativeDistanceMeters);
      if (hop.stepNumber > 1 && Math.abs(hop.powerInDbm - hop.powerOutDbm) > 0.15) {
        points.push({ x, y: yOf(hop.powerInDbm), dbm: hop.powerInDbm });
      }
      points.push({ x, y: yOf(hop.powerOutDbm), hop, dbm: hop.powerOutDbm });
    });

    const polylineStr = points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const warnY = yOf(-25);
    const losY = yOf(-28);

    return { width, height, padL, padR, padT, padB, points, polylineStr, warnY, losY, xOf, yOf };
  }, [trace]);

  return (
    <div className="space-y-3">
      {/* Header */}
      <div className="flex items-start justify-between border-b border-slate-800 pb-3">
        <div className="flex items-center gap-2 min-w-0">
          <Route className="h-4 w-4 shrink-0 text-cyan-400" />
          <div className="min-w-0">
            <div className="text-[11px] font-semibold text-cyan-300">
              End-to-End Fiber Path Trace
            </div>
            <h4 className="truncate text-sm font-bold text-slate-100">
              OLT → Splitter → ONU Attenuation
            </h4>
          </div>
        </div>
        <button
          type="button"
          onClick={onClose}
          className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white cursor-pointer"
          aria-label="Exit fiber path trace"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Wavelength & Target ONU Picker */}
      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center rounded-lg border border-slate-800 bg-[#090f1d] p-0.5">
            {([1490, 1310] as const).map((wl) => (
              <button
                key={wl}
                type="button"
                onClick={() => onChangeWavelength(wl)}
                className={`rounded-md px-2 py-1 font-mono text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  wavelengthNm === wl
                    ? 'bg-cyan-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {wl}nm {wl === 1490 ? 'DS' : 'US'}
              </button>
            ))}
          </div>

          <div className="inline-flex items-center rounded-lg border border-slate-800 bg-[#090f1d] p-0.5">
            <button
              type="button"
              onClick={() => setFilterMode('all')}
              className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                filterMode === 'all'
                  ? 'bg-slate-700 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              All ({subscribers.length})
            </button>
            <button
              type="button"
              onClick={() => setFilterMode('degraded')}
              className={`rounded-md px-2 py-1 text-[11px] font-medium transition-colors whitespace-nowrap cursor-pointer ${
                filterMode === 'degraded'
                  ? 'bg-amber-600/80 text-white'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              Weak ({degradedCount})
            </button>
          </div>
        </div>

        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search ONU ID, name, MAC, or click ONU on map..."
            className="w-full rounded-lg border border-slate-800 bg-[#090f1d] py-1.5 pl-8 pr-2.5 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500/60 focus:outline-none"
          />
        </div>

        <select
          aria-label="Select target ONU to trace"
          value={trace?.subscriber.id || ''}
          onChange={(e) => {
            if (e.target.value) onSelectSubscriber(e.target.value);
          }}
          className="w-full rounded-lg border border-slate-800 bg-[#090f1d] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-cyan-500/60 focus:outline-none"
        >
          <option value="" className="bg-[#090f1d]">
            Select an ONU to trace ({filteredSubs.length} available)...
          </option>
          {filteredSubs.slice(0, 80).map((s) => (
            <option key={s.id} value={s.id} className="bg-[#090f1d]">
              {s.userId} · {s.fullName} ({s.onuRxDbm.toFixed(1)} dBm · {s.opticalHealth})
            </option>
          ))}
        </select>
      </div>

      {!trace ? (
        <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-4 text-center">
          <Route className="mx-auto mb-2 h-6 w-6 text-cyan-400" />
          <p className="text-xs font-semibold text-slate-200">
            Click any ONU on the map or pick one above
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            Highlights the exact OLT → TJ Closure → Splitter → ONU route with live hop-by-hop dB attenuation.
          </p>
        </div>
      ) : (
        <>
          {/* End-to-End Budget Summary Row */}
          <div className="grid grid-cols-3 gap-2 font-mono tabular-nums">
            <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-2">
              <div className="text-[10px] text-slate-400">OLT Launch</div>
              <div className="mt-0.5 text-xs font-bold text-cyan-300">
                +{trace.oltTxDbm.toFixed(2)} dBm
              </div>
              <div className="text-[10px] text-slate-500">
                {formatDistanceMeters(trace.totalOtdrMeters)}
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-2">
              <div className="text-[10px] text-slate-400">Total Loss</div>
              <div
                className={`mt-0.5 text-xs font-bold ${
                  trace.excessAnomalyLossDb >= 2.0
                    ? 'text-rose-400'
                    : trace.excessAnomalyLossDb >= 0.8
                      ? 'text-amber-300'
                      : 'text-slate-100'
                }`}
              >
                -{trace.totalAttenuationDb.toFixed(2)} dB
              </div>
              <div className="text-[10px] text-slate-500">
                {trace.excessAnomalyLossDb > 0.1
                  ? `+${trace.excessAnomalyLossDb.toFixed(1)} dB excess`
                  : 'Within budget'}
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-2">
              <div className="text-[10px] text-slate-400">ONU Rx</div>
              <div
                className={`mt-0.5 text-xs font-bold ${
                  trace.overallStatus === 'critical'
                    ? 'text-rose-400'
                    : trace.overallStatus === 'warning'
                      ? 'text-amber-300'
                      : 'text-emerald-400'
                }`}
              >
                {trace.measuredOnuRxDbm.toFixed(2)} dBm
              </div>
              <div className="text-[10px] text-slate-500">
                {trace.marginToLosDb >= 0
                  ? `+${trace.marginToLosDb.toFixed(1)} dB margin`
                  : `${trace.marginToLosDb.toFixed(1)} dB LOS`}
              </div>
            </div>
          </div>

          {/* Optical Attenuation Profile (SVG Waterfall) */}
          {waterfallSvg && (
            <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-2.5">
              <div className="mb-1 flex items-center justify-between text-[11px]">
                <span className="font-semibold text-slate-300">
                  Optical Attenuation Profile ({trace.wavelengthNm}nm)
                </span>
                <span
                  className={`font-mono text-[10.5px] font-semibold ${
                    trace.overallStatus === 'critical'
                      ? 'text-rose-400'
                      : trace.overallStatus === 'warning'
                        ? 'text-amber-300'
                        : 'text-emerald-400'
                  }`}
                >
                  {traceStatusLabel(trace.overallStatus)}
                </span>
              </div>

              <svg
                viewBox={`0 0 ${waterfallSvg.width} ${waterfallSvg.height}`}
                className="h-28 w-full"
                role="img"
                aria-label="End-to-end optical attenuation waterfall chart from OLT to ONU"
              >
                {/* Gridlines */}
                {[0, -10, -20].map((dbm) => {
                  const y = waterfallSvg.yOf(dbm);
                  return (
                    <g key={dbm}>
                      <line
                        x1={waterfallSvg.padL}
                        x2={waterfallSvg.width - waterfallSvg.padR}
                        y1={y}
                        y2={y}
                        stroke="#1e293b"
                        strokeWidth="1"
                      />
                      <text
                        x={waterfallSvg.padL - 4}
                        y={y + 3}
                        textAnchor="end"
                        fill="#64748b"
                        fontSize="8"
                        fontFamily="var(--font-mono)"
                      >
                        {dbm}
                      </text>
                    </g>
                  );
                })}

                {/* Warning (-25 dBm) & Critical LOS (-28 dBm) Threshold Lines */}
                <line
                  x1={waterfallSvg.padL}
                  x2={waterfallSvg.width - waterfallSvg.padR}
                  y1={waterfallSvg.warnY}
                  y2={waterfallSvg.warnY}
                  stroke="#f59e0b"
                  strokeOpacity="0.55"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <line
                  x1={waterfallSvg.padL}
                  x2={waterfallSvg.width - waterfallSvg.padR}
                  y1={waterfallSvg.losY}
                  y2={waterfallSvg.losY}
                  stroke="#ef4444"
                  strokeOpacity="0.7"
                  strokeDasharray="3 3"
                  strokeWidth="1"
                />
                <text
                  x={waterfallSvg.padL - 4}
                  y={waterfallSvg.losY + 3}
                  textAnchor="end"
                  fill="#f87171"
                  fontSize="8"
                  fontFamily="var(--font-mono)"
                >
                  -28
                </text>

                {/* Optical Power Trace Line */}
                <polyline
                  fill="none"
                  stroke={traceStatusColor(trace.overallStatus)}
                  strokeWidth="2.2"
                  strokeLinejoin="round"
                  points={waterfallSvg.polylineStr}
                />

                {/* Clickable Hop Nodes */}
                {waterfallSvg.points
                  .filter((p) => Boolean(p.hop))
                  .map((p) => {
                    const hop = p.hop!;
                    const isActive = activeHopId === hop.id;
                    const color = traceStatusColor(hop.status);
                    return (
                      <g
                        key={hop.id}
                        className="cursor-pointer"
                        onClick={() => onFocusHop(hop)}
                      >
                        <circle
                          cx={p.x}
                          cy={p.y}
                          r={isActive ? 5.5 : 4}
                          fill="#090f1d"
                          stroke={color}
                          strokeWidth={isActive ? 2.5 : 2}
                        />
                        <text
                          x={p.x}
                          y={waterfallSvg.height - 6}
                          textAnchor="middle"
                          fill={isActive ? '#67e8f9' : '#94a3b8'}
                          fontSize="8"
                          fontFamily="var(--font-mono)"
                        >
                          {hop.kind.toUpperCase()}
                        </text>
                      </g>
                    );
                  })}
              </svg>
            </div>
          )}

          {/* Diagnosis Callout (clean hairline border, zero border-l-4) */}
          <div
            className={`flex items-start gap-2 rounded-lg border px-2.5 py-2 text-[11px] ${
              trace.overallStatus === 'critical'
                ? 'border-rose-500/40 bg-rose-950/35 text-rose-100'
                : trace.overallStatus === 'warning'
                  ? 'border-amber-500/35 bg-amber-950/30 text-amber-100'
                  : 'border-emerald-500/30 bg-emerald-950/25 text-emerald-100'
            }`}
          >
            {trace.overallStatus === 'optimal' ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
            ) : (
              <AlertTriangle
                className={`mt-0.5 h-3.5 w-3.5 shrink-0 ${
                  trace.overallStatus === 'critical' ? 'text-rose-400' : 'text-amber-400'
                }`}
              />
            )}
            <span className="leading-relaxed">{trace.diagnosis}</span>
          </div>

          {/* Clickable Hop-by-Hop Attenuation Breakdown */}
          <div>
            <div className="mb-1.5 flex items-center justify-between text-[11px] text-slate-400">
              <span className="font-semibold text-slate-300">
                Hop-by-Hop Signal Budget ({trace.hops.length} nodes)
              </span>
              <span className="font-mono text-[10px]">Click hop to zoom</span>
            </div>

            <div className="max-h-52 space-y-1.5 overflow-y-auto pr-1">
              {trace.hops.map((hop, idx) => {
                const segAfter = trace.segments.find((s) => s.fromHopId === hop.id);
                const isActive = activeHopId === hop.id;
                return (
                  <React.Fragment key={hop.id}>
                    <button
                      type="button"
                      onClick={() => onFocusHop(hop)}
                      className={`w-full rounded-lg border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                        isActive
                          ? 'border-cyan-400/70 bg-cyan-950/35'
                          : 'border-slate-800 bg-[#090f1d] hover:border-slate-700'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="min-w-0">
                          <div className="truncate text-xs font-semibold text-slate-100">
                            <span className="mr-1.5 font-mono text-[10px] text-cyan-400">
                              0{idx + 1}.
                            </span>
                            {hop.label}
                          </div>
                          <div className="truncate text-[10.5px] text-slate-400">
                            {hop.sublabel}
                          </div>
                        </div>
                        <div className="shrink-0 text-right font-mono tabular-nums">
                          <div
                            className={`text-xs font-bold ${
                              hop.status === 'critical'
                                ? 'text-rose-400'
                                : hop.status === 'warning'
                                  ? 'text-amber-300'
                                  : 'text-emerald-400'
                            }`}
                          >
                            {hop.powerOutDbm >= 0 ? `+${hop.powerOutDbm.toFixed(2)}` : hop.powerOutDbm.toFixed(2)} dBm
                          </div>
                          <div className="text-[10px] text-slate-400">
                            -{hop.nodeLossDb.toFixed(2)} dB node
                          </div>
                        </div>
                      </div>
                    </button>

                    {segAfter && (
                      <div className="flex items-center justify-between px-3 py-0.5 font-mono text-[10px] text-slate-400 tabular-nums">
                        <span className="truncate">
                          ↓ {segAfter.label} ({formatDistanceMeters(segAfter.otdrMeters)})
                        </span>
                        <span
                          className={`shrink-0 font-semibold ${
                            segAfter.status === 'critical'
                              ? 'text-rose-400'
                              : segAfter.status === 'warning'
                                ? 'text-amber-300'
                                : 'text-cyan-300'
                          }`}
                        >
                          -{segAfter.totalSegmentLossDb.toFixed(2)} dB
                        </span>
                      </div>
                    )}
                  </React.Fragment>
                );
              })}
            </div>
          </div>

          {/* Action Bar */}
          <div className="grid grid-cols-2 gap-2 pt-1">
            <button
              type="button"
              onClick={onFitPath}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-2 text-xs font-semibold text-slate-100 hover:border-cyan-400/50 cursor-pointer whitespace-nowrap"
            >
              <Maximize2 className="h-3.5 w-3.5 text-cyan-400" />
              <span>Fit Path</span>
            </button>
            <button
              type="button"
              onClick={onOpenSplicingDiagram}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-500/45 bg-cyan-950/40 px-2.5 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/40 cursor-pointer whitespace-nowrap"
            >
              <Cable className="h-3.5 w-3.5 text-cyan-400" />
              <span>Splice Diagram</span>
            </button>
          </div>

          {onOpenOnuDiagnostics && (
            <button
              type="button"
              onClick={() => onOpenOnuDiagnostics(trace.subscriber)}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-2 text-xs font-semibold text-white hover:bg-cyan-500 cursor-pointer"
            >
              <Activity className="h-3.5 w-3.5" />
              <span>Open ONU Fiber Diagnostics</span>
            </button>
          )}
        </>
      )}
    </div>
  );
};

import React, { useEffect, useMemo, useRef, useState } from 'react';
import { BarChart3, Grid3X3, Server } from 'lucide-react';
import type { OltDevice, OpticalSplitter, Subscriber } from '../types';

export interface PonPortSlotDetail {
  portIndex: number;
  portLabel: string;
  status: 'active' | 'degraded' | 'spare';
  onuCount: number;
  splitterCount: number;
  degradedOnuCount: number;
}

export interface OltPortUtilizationRow {
  olt: OltDevice;
  totalPorts: number;
  activePorts: number;
  degradedPorts: number;
  healthyActivePorts: number;
  sparePorts: number;
  utilizationPct: number;
  capacityPerPort: number;
  spareOnuHeadroom: number;
  slots: PonPortSlotDetail[];
}

function parsePonPortIndex(ponPort: string | undefined, maxPorts: number): number | null {
  if (!ponPort) return null;
  const nums = ponPort.match(/\d+/g);
  if (!nums || nums.length === 0) return null;
  const last = Number(nums[nums.length - 1]);
  if (!Number.isFinite(last) || last < 1) return null;
  return Math.min(maxPorts, last);
}

export function computeOltPortUtilization(
  olts: OltDevice[],
  splitters: OpticalSplitter[],
  subscribers: Subscriber[]
): OltPortUtilizationRow[] {
  return olts.map((olt) => {
    const totalPorts = Math.max(1, olt.totalPonPorts || 8);
    const capacityPerPort =
      olt.ponPortCapacity ||
      (olt.ponType === 'EPON' ? 64 : olt.ponType === 'Switch/Router' ? 1 : 128);

    const oltSubs = subscribers.filter((s) => s.oltId === olt.id);
    const oltSplitters = splitters.filter((sp) => sp.oltId === olt.id);

    const slotMap = new Map<
      number,
      { label: string; onuCount: number; splitterCount: number; degradedOnuCount: number }
    >();

    oltSplitters.forEach((sp) => {
      const idx = parsePonPortIndex(sp.ponPort, totalPorts) ?? 1;
      const prev = slotMap.get(idx) || {
        label: sp.ponPort || `${olt.ponType} 0/${idx}`,
        onuCount: 0,
        splitterCount: 0,
        degradedOnuCount: 0,
      };
      prev.splitterCount += 1;
      slotMap.set(idx, prev);
    });

    oltSubs.forEach((sub) => {
      const idx = parsePonPortIndex(sub.ponPort, totalPorts) ?? 1;
      const prev = slotMap.get(idx) || {
        label: sub.ponPort || `${olt.ponType} 0/${idx}`,
        onuCount: 0,
        splitterCount: 0,
        degradedOnuCount: 0,
      };
      prev.onuCount += 1;
      if (sub.opticalHealth !== 'Optimal') {
        prev.degradedOnuCount += 1;
      }
      slotMap.set(idx, prev);
    });

    // Account for aggregate activeOnus reported by the OLT chassis beyond sample subscriber rows
    const avgOnusPerActivePon = olt.ponType === 'EPON' ? 28 : 42;
    const inferredActiveCount =
      olt.status === 'Offline'
        ? slotMap.size
        : Math.min(
            totalPorts,
            Math.max(slotMap.size, Math.ceil((olt.activeOnus || 0) / avgOnusPerActivePon))
          );

    // Fill additional active slots sequentially so slot matrix matches aggregate active port count
    let nextIdx = 1;
    while (slotMap.size < inferredActiveCount && nextIdx <= totalPorts) {
      if (!slotMap.has(nextIdx)) {
        const remainingOnus = Math.max(
          4,
          Math.round((olt.activeOnus || 0) / Math.max(1, inferredActiveCount))
        );
        slotMap.set(nextIdx, {
          label: `${olt.ponType} 0/${nextIdx}`,
          onuCount: remainingOnus,
          splitterCount: 1,
          degradedOnuCount: 0,
        });
      }
      nextIdx += 1;
    }

    const slots: PonPortSlotDetail[] = [];
    for (let i = 1; i <= totalPorts; i += 1) {
      const entry = slotMap.get(i);
      if (!entry) {
        slots.push({
          portIndex: i,
          portLabel: `${olt.ponType} 0/${i}`,
          status: 'spare',
          onuCount: 0,
          splitterCount: 0,
          degradedOnuCount: 0,
        });
      } else {
        slots.push({
          portIndex: i,
          portLabel: entry.label,
          status: entry.degradedOnuCount > 0 ? 'degraded' : 'active',
          onuCount: entry.onuCount,
          splitterCount: entry.splitterCount,
          degradedOnuCount: entry.degradedOnuCount,
        });
      }
    }

    const activePorts = slots.filter((s) => s.status !== 'spare').length;
    const degradedPorts = slots.filter((s) => s.status === 'degraded').length;
    const healthyActivePorts = activePorts - degradedPorts;
    const sparePorts = Math.max(0, totalPorts - activePorts);
    const utilizationPct = Math.round((activePorts / totalPorts) * 100);
    const spareOnuHeadroom = sparePorts * capacityPerPort;

    return {
      olt,
      totalPorts,
      activePorts,
      degradedPorts,
      healthyActivePorts,
      sparePorts,
      utilizationPct,
      capacityPerPort,
      spareOnuHeadroom,
      slots,
    };
  });
}

interface OltPortUtilizationChartProps {
  rows: OltPortUtilizationRow[];
  selectedOltName?: string;
  pollingOltId?: string | null;
  lastSampleAt?: string | null;
  onSelectOlt?: (olt: OltDevice, ponPortLabel?: string) => void;
}

export const OltPortUtilizationChart: React.FC<OltPortUtilizationChartProps> = ({
  rows,
  selectedOltName,
  pollingOltId = null,
  lastSampleAt = null,
  onSelectOlt,
}) => {
  const [chartMode, setChartMode] = useState<'bars' | 'matrix'>('bars');
  const [hoveredSlotKey, setHoveredSlotKey] = useState<string | null>(null);
  const [recentlyChangedSlots, setRecentlyChangedSlots] = useState<Set<string>>(new Set());
  const [recentlyChangedOlts, setRecentlyChangedOlts] = useState<Set<string>>(new Set());

  const prevSlotSignatureRef = useRef<Map<string, string>>(new Map());
  const prevOltSignatureRef = useRef<Map<string, string>>(new Map());

  // Detect real PON port status / ONU count transitions and trigger smooth pulse ripples
  useEffect(() => {
    const nextSlotMap = new Map<string, string>();
    const nextOltMap = new Map<string, string>();
    const changedSlots: string[] = [];
    const changedOlts: string[] = [];
    const hadPrevious = prevSlotSignatureRef.current.size > 0;

    rows.forEach((row) => {
      const oltSig = `${row.olt.status}:${row.activePorts}:${row.degradedPorts}:${row.olt.activeOnus}:${row.olt.lastPolledAt}`;
      nextOltMap.set(row.olt.id, oltSig);
      if (hadPrevious && prevOltSignatureRef.current.get(row.olt.id) !== oltSig) {
        changedOlts.push(row.olt.id);
      }

      row.slots.forEach((slot) => {
        const key = `${row.olt.id}:${slot.portIndex}`;
        const sig = `${slot.status}:${slot.onuCount}:${slot.degradedOnuCount}`;
        nextSlotMap.set(key, sig);
        if (hadPrevious && prevSlotSignatureRef.current.get(key) !== sig) {
          changedSlots.push(key);
        }
      });
    });

    prevSlotSignatureRef.current = nextSlotMap;
    prevOltSignatureRef.current = nextOltMap;

    if (changedSlots.length > 0 || changedOlts.length > 0) {
      if (changedSlots.length > 0) setRecentlyChangedSlots(new Set(changedSlots));
      if (changedOlts.length > 0) setRecentlyChangedOlts(new Set(changedOlts));
      const timer = window.setTimeout(() => {
        setRecentlyChangedSlots(new Set());
        setRecentlyChangedOlts(new Set());
      }, 2400);
      return () => window.clearTimeout(timer);
    }
  }, [rows, lastSampleAt]);

  // Trigger smooth pulse wave across active PON ports when an OLT is actively polled
  useEffect(() => {
    if (!pollingOltId) return;
    const targetRow = rows.find((r) => r.olt.id === pollingOltId);
    if (!targetRow) return;
    const activeKeys = targetRow.slots
      .filter((s) => s.status !== 'spare')
      .map((s) => `${targetRow.olt.id}:${s.portIndex}`);
    setRecentlyChangedOlts(new Set([pollingOltId]));
    setRecentlyChangedSlots(new Set(activeKeys));
    const timer = window.setTimeout(() => {
      setRecentlyChangedOlts(new Set());
      setRecentlyChangedSlots(new Set());
    }, 2400);
    return () => window.clearTimeout(timer);
  }, [pollingOltId, rows]);

  const fleet = useMemo(() => {
    const totalPorts = rows.reduce((sum, r) => sum + r.totalPorts, 0);
    const activePorts = rows.reduce((sum, r) => sum + r.activePorts, 0);
    const degradedPorts = rows.reduce((sum, r) => sum + r.degradedPorts, 0);
    const healthyPorts = activePorts - degradedPorts;
    const sparePorts = Math.max(0, totalPorts - activePorts);
    const utilizationPct = totalPorts > 0 ? Math.round((activePorts / totalPorts) * 100) : 0;
    const spareHeadroom = rows.reduce((sum, r) => sum + r.spareOnuHeadroom, 0);
    const highLoadOlts = rows.filter((r) => r.utilizationPct >= 80).length;

    return {
      totalPorts,
      activePorts,
      degradedPorts,
      healthyPorts,
      sparePorts,
      utilizationPct,
      spareHeadroom,
      highLoadOlts,
    };
  }, [rows]);

  // SVG Donut Geometry
  const radius = 52;
  const circumference = 2 * Math.PI * radius;
  const healthyRatio = fleet.totalPorts > 0 ? fleet.healthyPorts / fleet.totalPorts : 0;
  const degradedRatio = fleet.totalPorts > 0 ? fleet.degradedPorts / fleet.totalPorts : 0;
  const healthyStroke = healthyRatio * circumference;
  const degradedStroke = degradedRatio * circumference;

  if (rows.length === 0) {
    return (
      <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5 text-center text-xs text-slate-400">
        No OLT chassis available to chart PON port utilization.
      </div>
    );
  }

  return (
    <section
      aria-label="OLT PON Port Utilization Breakdown"
      className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-4 sm:p-5"
    >
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <span>OLT Capacity Telemetry</span>
            <span aria-hidden="true">·</span>
            <span className="font-mono tabular-nums text-cyan-300">
              {fleet.activePorts} Active / {fleet.sparePorts} Spare PON Ports
            </span>
            {recentlyChangedSlots.size > 0 && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums text-emerald-300">
                  {recentlyChangedSlots.size} PON updated
                </span>
              </>
            )}
          </div>
          <h3 className="mt-0.5 text-sm font-bold text-slate-100">
            OLT Port Utilization Breakdown (Active vs. Spare PON)
          </h3>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {/* Crisp Inline Legend (zero pills) */}
          <div className="flex items-center gap-3 text-[11px] text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs bg-cyan-400" />
              <span>Active PON</span>
            </span>
            {fleet.degradedPorts > 0 && (
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-amber-400" />
                <span>Degraded PON</span>
              </span>
            )}
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-xs border border-slate-600 bg-slate-800" />
              <span>Spare PON</span>
            </span>
          </div>

          {/* Interactive View Switcher */}
          <div className="inline-flex items-center rounded-lg border border-slate-800 bg-[#070c17] p-0.5">
            <button
              type="button"
              onClick={() => setChartMode('bars')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                chartMode === 'bars'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              <span>Utilization Bars</span>
            </button>
            <button
              type="button"
              onClick={() => setChartMode('matrix')}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                chartMode === 'matrix'
                  ? 'bg-cyan-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Grid3X3 className="h-3.5 w-3.5" />
              <span>PON Slot Matrix</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main 2-Column Content */}
      <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12 lg:items-center">
        {/* Left: Fleet-Wide Active vs Spare Donut + Key Numbers */}
        <div className="flex flex-col items-center justify-between gap-4 border-b border-slate-800/80 pb-4 sm:flex-row lg:col-span-4 lg:flex-col lg:border-b-0 lg:border-r lg:pb-0 lg:pr-5">
          <div className="relative flex h-36 w-36 shrink-0 items-center justify-center">
            <svg
              viewBox="0 0 132 132"
              className="h-full w-full -rotate-90"
              role="img"
              aria-label={`Fleet OLT PON port utilization: ${fleet.utilizationPct}% active (${fleet.activePorts} of ${fleet.totalPorts} ports)`}
            >
              {/* Spare Track */}
              <circle
                cx="66"
                cy="66"
                r={radius}
                fill="none"
                stroke="#1e293b"
                strokeWidth="14"
              />
              {/* Healthy Active PON Arc */}
              {healthyStroke > 0 && (
                <circle
                  cx="66"
                  cy="66"
                  r={radius}
                  fill="none"
                  stroke="#22d3ee"
                  strokeWidth="14"
                  strokeDasharray={`${healthyStroke} ${circumference}`}
                  strokeDashoffset={0}
                  strokeLinecap="butt"
                  className="transition-all duration-500 ease-out"
                />
              )}
              {/* Degraded Active PON Arc */}
              {degradedStroke > 0 && (
                <circle
                  cx="66"
                  cy="66"
                  r={radius}
                  fill="none"
                  stroke="#f59e0b"
                  strokeWidth="14"
                  strokeDasharray={`${degradedStroke} ${circumference}`}
                  strokeDashoffset={-healthyStroke}
                  strokeLinecap="butt"
                  className="transition-all duration-500 ease-out"
                />
              )}
            </svg>

            <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
              <span className="font-mono text-2xl font-bold text-white tabular-nums">
                {fleet.utilizationPct}%
              </span>
              <span className="font-mono text-[10.5px] text-slate-400 tabular-nums">
                {fleet.activePorts}/{fleet.totalPorts} PON
              </span>
            </div>
          </div>

          <div className="grid w-full grid-cols-2 gap-x-4 gap-y-2.5 text-xs">
            <div>
              <div className="text-[11px] text-slate-400">Active PON Ports</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-cyan-300 tabular-nums">
                {fleet.activePorts}
                {fleet.degradedPorts > 0 && (
                  <span className="ml-1 text-[10.5px] font-medium text-amber-300">
                    ({fleet.degradedPorts} warn)
                  </span>
                )}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Spare PON Ports</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-emerald-400 tabular-nums">
                {fleet.sparePorts}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Spare ONU Headroom</div>
              <div className="mt-0.5 font-mono text-sm font-bold text-slate-100 tabular-nums">
                +{fleet.spareHeadroom.toLocaleString()} ONUs
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">High-Load Chassis</div>
              <div
                className={`mt-0.5 font-mono text-sm font-bold tabular-nums ${
                  fleet.highLoadOlts > 0 ? 'text-amber-300' : 'text-emerald-400'
                }`}
              >
                {fleet.highLoadOlts} / {rows.length} OLTs
              </div>
            </div>
          </div>
        </div>

        {/* Right: Per-OLT Stacked Utilization Bars OR Interactive PON Slot Matrix */}
        <div className="lg:col-span-8">
          {chartMode === 'bars' ? (
            <div className="space-y-3">
              {rows.map((row) => {
                const healthyPct = (row.healthyActivePorts / row.totalPorts) * 100;
                const degradedPct = (row.degradedPorts / row.totalPorts) * 100;
                const isSelected = selectedOltName === row.olt.name;
                const loadTone =
                  row.utilizationPct >= 85
                    ? 'text-rose-400'
                    : row.utilizationPct >= 70
                      ? 'text-amber-300'
                      : 'text-emerald-400';

                return (
                  <button
                    key={row.olt.id}
                    type="button"
                    onClick={() => onSelectOlt?.(row.olt)}
                    className={`block w-full rounded-lg border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-cyan-500/60 bg-cyan-950/25'
                        : 'border-slate-800/90 bg-[#080d18] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                      <div className="flex min-w-0 items-center gap-2">
                        <Server className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                        <span className="truncate font-semibold text-slate-100">
                          {row.olt.name}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {row.olt.vendor} · {row.olt.ponType}
                        </span>
                      </div>

                      <div className="flex items-center gap-2.5 font-mono text-[11px] tabular-nums">
                        <span className="text-cyan-300 font-semibold">
                          {row.activePorts} Active
                        </span>
                        <span className="text-slate-600" aria-hidden="true">/</span>
                        <span className="text-emerald-400 font-semibold">
                          {row.sparePorts} Spare
                        </span>
                        <span className="text-slate-600" aria-hidden="true">·</span>
                        <span className={`font-bold ${loadTone}`}>
                          {row.utilizationPct}%
                        </span>
                      </div>
                    </div>

                    {/* Stacked Active (Healthy + Degraded) vs Spare Bar */}
                    <div
                      className="mt-2 flex h-3 w-full overflow-hidden rounded bg-slate-800/90"
                      role="progressbar"
                      aria-valuenow={row.utilizationPct}
                      aria-valuemin={0}
                      aria-valuemax={100}
                      aria-label={`${row.olt.name} PON port utilization ${row.utilizationPct}%`}
                    >
                      {healthyPct > 0 && (
                        <div
                          className={`pon-bar-segment h-full bg-cyan-400 ${
                            recentlyChangedOlts.has(row.olt.id) || pollingOltId === row.olt.id
                              ? 'pon-bar-segment-pulse'
                              : ''
                          }`}
                          style={{ width: `${healthyPct}%` }}
                          title={`${row.healthyActivePorts} optimal active PON ports`}
                        />
                      )}
                      {degradedPct > 0 && (
                        <div
                          className={`pon-bar-segment h-full bg-amber-400 ${
                            recentlyChangedOlts.has(row.olt.id) || pollingOltId === row.olt.id
                              ? 'pon-bar-segment-pulse'
                              : ''
                          }`}
                          style={{ width: `${degradedPct}%` }}
                          title={`${row.degradedPorts} active PON ports with weak/LOS ONUs`}
                        />
                      )}
                    </div>

                    <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10.5px] text-slate-400 tabular-nums">
                      <span>
                        {row.totalPorts} Total PON · {row.olt.activeOnus} Active ONUs
                      </span>
                      <span>
                        +{row.spareOnuHeadroom.toLocaleString()} ONU expansion capacity
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="space-y-3">
              {rows.map((row) => (
                <div
                  key={row.olt.id}
                  className="rounded-lg border border-slate-800/90 bg-[#080d18] p-3"
                >
                  <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
                    <div className="flex items-center gap-2 min-w-0">
                      <span className="truncate font-semibold text-slate-100">
                        {row.olt.name}
                      </span>
                      <span className="font-mono text-[10.5px] text-slate-400">
                        {row.olt.vendor} ({row.olt.model})
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-300 tabular-nums">
                      {row.activePorts} Active · {row.sparePorts} Spare
                    </span>
                  </div>

                  <div className="grid grid-cols-8 gap-1.5 sm:grid-cols-16">
                    {row.slots.map((slot) => {
                      const slotKey = `${row.olt.id}:${slot.portIndex}`;
                      const isHovered = hoveredSlotKey === slotKey;
                      const isActivePort = slot.status !== 'spare';
                      const justChanged = recentlyChangedSlots.has(slotKey);
                      const slotStyle =
                        slot.status === 'degraded'
                          ? 'border-amber-400/75 bg-amber-500/25 text-amber-200'
                          : slot.status === 'active'
                            ? 'border-cyan-400/65 bg-cyan-500/20 text-cyan-200'
                            : 'border-slate-700/80 bg-slate-900/90 text-slate-500 hover:border-emerald-500/50 hover:text-emerald-300';

                      return (
                        <button
                          key={slotKey}
                          type="button"
                          onMouseEnter={() => setHoveredSlotKey(slotKey)}
                          onMouseLeave={() => setHoveredSlotKey(null)}
                          onClick={() => onSelectOlt?.(row.olt, slot.portLabel)}
                          title={
                            slot.status === 'spare'
                              ? `${row.olt.name} · ${slot.portLabel} — Spare PON Port (Ready for expansion)`
                              : `${row.olt.name} · ${slot.portLabel} — Active (${slot.onuCount} ONUs${slot.degradedOnuCount > 0 ? `, ${slot.degradedOnuCount} weak/LOS` : ''})`
                          }
                          className={`flex h-8 flex-col items-center justify-center rounded border font-mono text-[10px] font-bold tabular-nums cursor-pointer ${slotStyle} ${
                            isActivePort ? 'pon-slot-active' : 'transition-colors duration-300'
                          } ${justChanged ? 'pon-slot-status-shift' : ''} ${
                            isHovered ? 'ring-1 ring-white/50' : ''
                          }`}
                        >
                          <span>P{slot.portIndex}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
};

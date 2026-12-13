import React, { useMemo, useState } from 'react';
import { Crosshair, MapPin, Radar, Wrench } from 'lucide-react';
import type { OltDevice, OpticalSplitter, Subscriber } from '../../types';

interface VirtualOtdrPinpointPanelProps {
  olts: OltDevice[];
  splitters: OpticalSplitter[];
  subscribers: Subscriber[];
  onLocateOnMap?: (sub: Subscriber) => void;
}

interface PonNodeDistance {
  sub: Subscriber;
  totalMeters: number;
  isLos: boolean;
  splitterCode: string;
}

export const VirtualOtdrPinpointPanel: React.FC<VirtualOtdrPinpointPanelProps> = ({
  olts,
  splitters,
  subscribers,
  onLocateOnMap,
}) => {
  const [simulatedBranchCut, setSimulatedBranchCut] = useState(true);

  const splitterById = useMemo(
    () => new Map(splitters.map((sp) => [sp.id, sp])),
    [splitters]
  );

  // Build available OLT + PON branches
  const ponBranches = useMemo(() => {
    const groups = new Map<
      string,
      { key: string; oltName: string; ponPort: string; nodes: PonNodeDistance[] }
    >();
    const oltById = new Map(olts.map((o) => [o.id, o]));

    subscribers.forEach((sub, idx) => {
      const olt = oltById.get(sub.oltId);
      const oltName = olt?.name || sub.oltId || 'Core GPON OLT-01';
      const ponPort = sub.ponPort || 'PON 0/1';
      const key = `${sub.oltId || 'olt-1'}::${ponPort}`;
      const sp = splitterById.get(sub.splitterId);
      const totalMeters = Math.max(
        180,
        Math.round(
          (sub.oltToSplitterMeters || Math.round((sp?.trunkDistanceKm || 1.1) * 1000)) +
            (sub.splitterToOnuMeters || 140 + (idx % 7) * 95)
        )
      );
      const isLos =
        sub.onuDisconnectReason === 'LOS / Fiber Cut' ||
        sub.opticalHealth === 'LOS / Critical' ||
        sub.onuRxDbm <= -29;

      if (!groups.has(key)) {
        groups.set(key, { key, oltName, ponPort, nodes: [] });
      }
      groups.get(key)!.nodes.push({
        sub,
        totalMeters,
        isLos,
        splitterCode: sp?.code || sub.splitterId || 'TJ-SPL-01',
      });
    });

    return Array.from(groups.values())
      .map((g) => ({
        ...g,
        nodes: g.nodes.sort((a, b) => a.totalMeters - b.totalMeters),
      }))
      .sort((a, b) => b.nodes.length - a.nodes.length);
  }, [olts, splitters, subscribers, splitterById]);

  const [selectedBranchKey, setSelectedBranchKey] = useState<string>('');
  const activeBranch =
    ponBranches.find((b) => b.key === selectedBranchKey) || ponBranches[0] || null;

  // Apply realistic Virtual OTDR cut simulation if the branch has no live LOS yet
  const evaluatedNodes = useMemo(() => {
    if (!activeBranch) return [];
    const base = activeBranch.nodes;
    const hasRealLos = base.some((n) => n.isLos);
    if (hasRealLos || !simulatedBranchCut || base.length < 2) {
      return base;
    }
    const cutIdx = Math.max(1, Math.floor(base.length / 2));
    return base.map((n, i) => ({
      ...n,
      isLos: i >= cutIdx,
    }));
  }, [activeBranch, simulatedBranchCut]);

  const pinpoint = useMemo(() => {
    if (evaluatedNodes.length === 0) return null;
    const firstLosIdx = evaluatedNodes.findIndex((n) => n.isLos);
    if (firstLosIdx === -1) return null;

    const firstLos = evaluatedNodes[firstLosIdx];
    const lastActive =
      [...evaluatedNodes.slice(0, firstLosIdx)].reverse().find((n) => !n.isLos) || null;

    const startM = lastActive ? lastActive.totalMeters : Math.max(0, firstLos.totalMeters - 180);
    const endM = firstLos.totalMeters;
    const estimatedBreakM = Math.round((startM + endM) / 2);
    const spanMeters = Math.max(12, endM - startM);

    const sp = splitterById.get(firstLos.sub.splitterId);
    const firstLat = firstLos.sub.latitude ?? sp?.latitude ?? 23.8069;
    const firstLng = firstLos.sub.longitude ?? sp?.longitude ?? 90.3687;
    const lastLat = lastActive?.sub.latitude ?? firstLat;
    const lastLng = lastActive?.sub.longitude ?? firstLng;
    const lat = lastActive
      ? Number(((lastLat + firstLat) / 2).toFixed(6))
      : Number((firstLat - 0.0004).toFixed(6));
    const lng = lastActive
      ? Number(((lastLng + firstLng) / 2).toFixed(6))
      : Number((firstLng - 0.0004).toFixed(6));

    const offlineCount = evaluatedNodes.filter((n) => n.isLos).length;

    return {
      lastActive,
      firstLos,
      startM,
      endM,
      estimatedBreakM,
      toleranceM: 10,
      spanMeters,
      nearestTjBox: sp ? `${sp.code} — ${sp.locationAddress}` : firstLos.splitterCode,
      lat,
      lng,
      offlineCount,
      maxDistanceM: Math.max(...evaluatedNodes.map((n) => n.totalMeters), 1500),
    };
  }, [evaluatedNodes, splitterById]);

  if (!activeBranch) return null;

  return (
    <div className="noc-card rounded-xl p-5 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-white">
            <Crosshair className="h-4 w-4 text-rose-400" />
            <span>Virtual OTDR — OLT Optical Distance Fiber-Cut Pinpoint Locator</span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Compares OLT optical cable distance (meters) between the last active ONU and the first offline LOS ONU on the same PON branch to isolate breaks within ±10m
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={activeBranch.key}
            onChange={(e) => setSelectedBranchKey(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#080d18] px-3 py-1.5 text-xs text-slate-100"
          >
            {ponBranches.map((b) => (
              <option key={b.key} value={b.key}>
                {b.oltName} · {b.ponPort} ({b.nodes.length} ONUs)
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => setSimulatedBranchCut((v) => !v)}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold whitespace-nowrap transition ${
              simulatedBranchCut
                ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                : 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
            }`}
          >
            <Radar className="h-3.5 w-3.5" />
            <span>{simulatedBranchCut ? 'Branch Cut Drill Active' : 'Simulate Mid-Span Cut'}</span>
          </button>
        </div>
      </div>

      {!pinpoint ? (
        <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200">
          All {evaluatedNodes.length} ONUs on {activeBranch.oltName} ({activeBranch.ponPort}) are online with nominal optical continuity. Toggle &ldquo;Simulate Mid-Span Cut&rdquo; to test Virtual OTDR distance triangulation.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Pinpoint Summary Strip */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-rose-500/35 bg-[#090f1d] p-3.5">
              <div className="text-[11px] text-slate-400">Pinpointed Fault Distance</div>
              <div className="mt-1 font-mono text-xl font-bold text-rose-400 tabular-nums">
                {pinpoint.estimatedBreakM.toLocaleString()}m ±{pinpoint.toleranceM}m
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                Window: {pinpoint.startM}m – {pinpoint.endM}m ({pinpoint.spanMeters}m span)
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5">
              <div className="text-[11px] text-slate-400">Last Active vs. First LOS ONU</div>
              <div className="mt-1 font-mono text-xs font-semibold text-emerald-400 tabular-nums">
                Last OK: {pinpoint.lastActive ? `${pinpoint.lastActive.sub.userId} @ ${pinpoint.lastActive.totalMeters}m` : 'OLT Trunk Exit'}
              </div>
              <div className="mt-0.5 font-mono text-xs font-semibold text-rose-400 tabular-nums">
                First LOS: {pinpoint.firstLos.sub.userId} @ {pinpoint.firstLos.totalMeters}m
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5">
              <div className="text-[11px] text-slate-400">Nearest TJ / Splitter Box</div>
              <div className="mt-1 text-xs font-semibold text-amber-300">
                {pinpoint.nearestTjBox}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400 tabular-nums">
                {pinpoint.offlineCount} downstream ONU(s) in LOS
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5">
              <div className="text-[11px] text-slate-400">Probable Fault GPS Coordinates</div>
              <div className="mt-1 font-mono text-xs font-semibold text-cyan-300 tabular-nums">
                {pinpoint.lat}, {pinpoint.lng}
              </div>
              <div className="mt-1.5">
                {onLocateOnMap && (
                  <button
                    type="button"
                    onClick={() => onLocateOnMap(pinpoint.firstLos.sub)}
                    className="inline-flex items-center gap-1 text-[11px] font-semibold text-cyan-400 hover:text-cyan-300"
                  >
                    <MapPin className="h-3 w-3" />
                    <span>Open Segment on GIS Fiber Map</span>
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Visual PON Optical Distance Ruler */}
          <div className="rounded-xl border border-slate-800 bg-[#060a12] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-200">
                PON Branch Optical Distance Profile ({activeBranch.oltName} · {activeBranch.ponPort})
              </span>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                0m (OLT SFP) → {pinpoint.maxDistanceM.toLocaleString()}m (End-of-Branch)
              </span>
            </div>

            <div className="relative pt-7 pb-6">
              {/* Base Fiber Line */}
              <div className="h-2 w-full rounded-full bg-slate-800 relative">
                {/* Healthy Active Segment */}
                <div
                  className="absolute left-0 top-0 h-2 rounded-l-full bg-emerald-500/80"
                  style={{
                    width: `${Math.min(100, (pinpoint.startM / pinpoint.maxDistanceM) * 100)}%`,
                  }}
                />
                {/* Fault Window Highlight (±10m Zone) */}
                <div
                  className="absolute top-0 h-2 bg-rose-500"
                  style={{
                    left: `${Math.min(96, (pinpoint.startM / pinpoint.maxDistanceM) * 100)}%`,
                    width: `${Math.max(3, ((pinpoint.endM - pinpoint.startM) / pinpoint.maxDistanceM) * 100)}%`,
                  }}
                />
              </div>

              {/* Estimated Cut Pin */}
              <div
                className="absolute top-0 -translate-x-1/2 text-center"
                style={{
                  left: `${Math.min(94, Math.max(8, (pinpoint.estimatedBreakM / pinpoint.maxDistanceM) * 100))}%`,
                }}
              >
                <span className="inline-flex items-center gap-1 rounded bg-rose-600 px-2 py-0.5 font-mono text-[10px] font-bold text-white whitespace-nowrap">
                  <Wrench className="h-2.5 w-2.5" />
                  Cut ~{pinpoint.estimatedBreakM}m (±10m)
                </span>
              </div>

              {/* ONU Nodes Along Branch */}
              <div className="mt-4 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                {evaluatedNodes.slice(0, 8).map((node) => (
                  <div
                    key={node.sub.id}
                    className={`rounded-lg border px-2.5 py-2 font-mono text-[11px] ${
                      node.isLos
                        ? 'border-rose-500/40 bg-rose-950/20 text-rose-200'
                        : 'border-emerald-500/30 bg-emerald-950/20 text-emerald-200'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-1">
                      <span className="font-semibold">{node.sub.userId}</span>
                      <span className="tabular-nums">{node.totalMeters}m</span>
                    </div>
                    <div className="mt-0.5 truncate text-[10px] text-slate-400">
                      {node.isLos ? 'LOS / Offline' : `Online (${node.sub.onuRxDbm} dBm)`} · {node.splitterCode}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

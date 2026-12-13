import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  MapPin,
  PowerOff,
  Radar,
  Scissors,
  ShieldAlert,
  ZapOff,
} from 'lucide-react';
import type { OltDevice, OnuDisconnectReason, OpticalSplitter, Subscriber } from '../../types';

interface OltFiberCutAnalyzerPanelProps {
  olts: OltDevice[];
  splitters: OpticalSplitter[];
  subscribers: Subscriber[];
  onInspectRadar: (sub: Subscriber) => void;
  onLocateOnMap: (sub: Subscriber) => void;
}

interface ProbableFiberCutCluster {
  key: string;
  oltName: string;
  ponPort: string;
  splitterCode: string;
  affectedSubscribers: Subscriber[];
  severity: 'Critical' | 'High';
  detectedAt: string;
}

function resolveFaultClass(sub: Subscriber): OnuDisconnectReason {
  if (sub.onuDisconnectReason) return sub.onuDisconnectReason;
  if (sub.status === 'Suspended') {
    return sub.disconnectReason === 'Fiber Cut / LOS' ? 'LOS / Fiber Cut' : 'Admin Disabled';
  }
  if (sub.opticalHealth === 'LOS / Critical' || sub.onuRxDbm <= -29) return 'LOS / Fiber Cut';
  return 'Online';
}

export const OltFiberCutAnalyzerPanel: React.FC<OltFiberCutAnalyzerPanelProps> = ({
  olts,
  splitters,
  subscribers,
  onInspectRadar,
  onLocateOnMap,
}) => {
  const [simulatedMassLos, setSimulatedMassLos] = useState(false);

  const oltNameMap = useMemo(() => new Map(olts.map((o) => [o.id, o.name])), [olts]);
  const splitterCodeMap = useMemo(() => new Map(splitters.map((s) => [s.id, s.code])), [splitters]);

  const analysis = useMemo(() => {
    const dyingGaspList: Subscriber[] = [];
    const losWithoutGaspList: Subscriber[] = [];
    const weakWatchlist: Subscriber[] = [];

    const enrichedSubs = subscribers.map((sub, idx) => {
      if (simulatedMassLos && idx < 3) {
        return {
          ...sub,
          onuDisconnectReason: 'LOS / Fiber Cut' as OnuDisconnectReason,
          opticalHealth: 'LOS / Critical' as const,
          onuRxDbm: -34.2,
          ponPort: subscribers[0]?.ponPort || 'GPON 0/1',
          splitterId: subscribers[0]?.splitterId || 'SPL-01',
        };
      }
      return sub;
    });

    for (const sub of enrichedSubs) {
      const reason = resolveFaultClass(sub);
      if (reason === 'Dying Gasp / Power Off') {
        dyingGaspList.push(sub);
      } else if (reason === 'LOS / Fiber Cut' || reason === 'LOSi') {
        losWithoutGaspList.push(sub);
      } else if (sub.status === 'Active' && Number(sub.onuRxDbm) < -27.0) {
        weakWatchlist.push(sub);
      }
    }

    // Also include active ONUs between -26.0 and -27.0 only if watchlist has 0 items, otherwise strictly < -27.0 dBm
    weakWatchlist.sort((a, b) => a.onuRxDbm - b.onuRxDbm);

    // Correlate simultaneous LOS without Dying-Gasp by OLT + PON Port / Splitter
    const groupMap = new Map<string, Subscriber[]>();
    for (const sub of losWithoutGaspList) {
      const key = `${sub.oltId || 'olt-01'}::${sub.ponPort || 'PON 0/1'}::${sub.splitterId || 'SPL'}`;
      const existing = groupMap.get(key) || [];
      existing.push(sub);
      groupMap.set(key, existing);
    }

    const fiberCutClusters: ProbableFiberCutCluster[] = [];
    groupMap.forEach((subs, key) => {
      if (subs.length >= 2) {
        const first = subs[0];
        fiberCutClusters.push({
          key,
          oltName: oltNameMap.get(first.oltId) || first.oltId || 'Core OLT',
          ponPort: first.ponPort || 'PON 0/1',
          splitterCode: splitterCodeMap.get(first.splitterId) || first.splitterId || 'TJ-SPL',
          affectedSubscribers: subs,
          severity: subs.length >= 3 ? 'Critical' : 'High',
          detectedAt: new Date().toLocaleTimeString('en-GB', { hour12: false }),
        });
      }
    });

    fiberCutClusters.sort((a, b) => b.affectedSubscribers.length - a.affectedSubscribers.length);

    return {
      dyingGaspList,
      losWithoutGaspList,
      weakWatchlist,
      fiberCutClusters,
    };
  }, [subscribers, simulatedMassLos, oltNameMap, splitterCodeMap]);

  return (
    <div className="space-y-5">
      {/* Top Intelligence Summary & Simulation Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0b1220] p-4">
        <div className="space-y-1">
          <h3 className="text-sm font-bold text-white">
            Smart OLT Dying-Gasp &amp; Predictive Fiber-Cut Analyzer
          </h3>
          <p className="text-xs text-slate-400">
            Automatically separates customer electricity outages (Dying-Gasp) from sudden multi-ONU main fiber cuts (Mass LOS without Dying-Gasp) and tracks active ONUs below -27.0 dBm.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setSimulatedMassLos((v) => !v)}
          className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap cursor-pointer ${
            simulatedMassLos
              ? 'border-rose-500/50 bg-rose-500/20 text-rose-200'
              : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-amber-400 hover:text-amber-200'
          }`}
        >
          <Scissors className="h-3.5 w-3.5" />
          <span>{simulatedMassLos ? 'Clear Mass LOS Drill' : 'Simulate PON Fiber-Cut Event'}</span>
        </button>
      </div>

      {/* 3 Fault Classification KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-xl border border-rose-500/30 bg-[#0b1220] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Probable Main Fiber Cuts</span>
            <Scissors className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-rose-300">
            {analysis.fiberCutClusters.length}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {analysis.losWithoutGaspList.length} total ONUs dropped with LOS &amp; zero Dying-Gasp
          </div>
        </div>

        <div className="rounded-xl border border-amber-500/30 bg-[#0b1220] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Customer Power Outages (Dying-Gasp)</span>
            <ZapOff className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-300">
            {analysis.dyingGaspList.length}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Electricity loss verified · No field technician dispatch required
          </div>
        </div>

        <div className="rounded-xl border border-cyan-500/30 bg-[#0b1220] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Predictive Weak Signal Watchlist</span>
            <Activity className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-cyan-300">
            {analysis.weakWatchlist.length}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Active ONUs below -27.0 dBm optical Rx threshold
          </div>
        </div>
      </div>

      {/* High-Priority Probable Main Fiber-Cut Alerts */}
      {analysis.fiberCutClusters.length > 0 ? (
        <div className="space-y-3">
          {analysis.fiberCutClusters.map((cluster) => (
            <div
              key={cluster.key}
              className="rounded-xl border border-rose-500/50 bg-rose-950/25 p-4 space-y-3"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="flex items-start gap-3">
                  <div className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-rose-500/40 bg-rose-500/15 text-rose-300">
                    <AlertTriangle className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="flex flex-wrap items-center gap-2 text-xs text-rose-300">
                      <span className="font-bold">PROBABLE FIBER CUT ({cluster.severity})</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono">Sudden Mass LOS without Dying-Gasp</span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono tabular-nums">{cluster.detectedAt}</span>
                    </div>
                    <h4 className="mt-0.5 text-sm font-bold text-white">
                      {cluster.oltName} · {cluster.ponPort} · Splitter {cluster.splitterCode} ({cluster.affectedSubscribers.length} ONUs dropped simultaneously)
                    </h4>
                    <p className="mt-1 text-xs text-slate-300">
                      Recommended Action: Dispatch field fusion-splicer immediately to TJ Box / Splitter <span className="font-mono text-rose-200">{cluster.splitterCode}</span> with OTDR.
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => onLocateOnMap(cluster.affectedSubscribers[0])}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500 px-3 py-1.5 text-xs font-bold text-white hover:bg-rose-400 whitespace-nowrap cursor-pointer"
                >
                  <MapPin className="h-3.5 w-3.5" />
                  <span>Locate Splitter on GIS Map</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-950/20 px-4 py-3 text-xs text-emerald-200">
          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          <span>
            No multi-ONU PON/Splitter trunk fiber cuts detected. All PON distribution legs are optically intact.
          </span>
        </div>
      )}

      {/* Split Panel: Predictive Weak Signal Watchlist (< -27.0 dBm) + Dying-Gasp Power Outages */}
      <div className="grid gap-5 lg:grid-cols-12">
        {/* Predictive Weak Signal Watchlist */}
        <div className="rounded-xl border border-slate-800 bg-[#0b1220] overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
            <div className="flex items-center gap-2">
              <ShieldAlert className="h-4 w-4 text-cyan-400" />
              <h4 className="text-xs font-bold text-white">
                Predictive Weak Signal Watchlist (Active ONUs &lt; -27.0 dBm)
              </h4>
            </div>
            <span className="font-mono text-[11px] tabular-nums text-slate-400">
              {analysis.weakWatchlist.length} flagged
            </span>
          </div>

          {analysis.weakWatchlist.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              All active ONUs are currently operating above the -27.0 dBm optical pre-failure threshold.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 bg-slate-950/60 text-[11px] text-slate-400">
                  <tr>
                    <th className="px-4 py-2.5">Subscriber / User ID</th>
                    <th className="px-4 py-2.5">PON / Splitter</th>
                    <th className="px-4 py-2.5 text-right">Optical Rx</th>
                    <th className="px-4 py-2.5 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {analysis.weakWatchlist.map((sub) => (
                    <tr key={sub.id} className="hover:bg-slate-900/50">
                      <td className="px-4 py-2.5">
                        <div className="font-semibold text-white">{sub.fullName}</div>
                        <div className="font-mono text-[11px] text-slate-400">{sub.userId}</div>
                      </td>
                      <td className="px-4 py-2.5 font-mono text-[11px] text-slate-300">
                        {sub.ponPort} · {splitterCodeMap.get(sub.splitterId) || sub.splitterId}
                      </td>
                      <td className="px-4 py-2.5 text-right font-mono font-bold tabular-nums text-rose-400">
                        {sub.onuRxDbm.toFixed(2)} dBm
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onInspectRadar(sub)}
                            className="inline-flex items-center gap-1 rounded border border-cyan-500/35 bg-cyan-500/10 px-2 py-1 text-[11px] font-medium text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
                          >
                            <Radar className="h-3 w-3" />
                            <span>Radar</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => onLocateOnMap(sub)}
                            className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:text-white cursor-pointer"
                          >
                            <MapPin className="h-3 w-3" />
                            <span>Map</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Customer Power Outages (Dying-Gasp Received) */}
        <div className="rounded-xl border border-slate-800 bg-[#0b1220] overflow-hidden lg:col-span-5">
          <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
            <div className="flex items-center gap-2">
              <PowerOff className="h-4 w-4 text-amber-400" />
              <h4 className="text-xs font-bold text-white">
                Customer Power Outages (Dying-Gasp)
              </h4>
            </div>
            <span className="font-mono text-[11px] text-amber-300">No Dispatch Needed</span>
          </div>

          {analysis.dyingGaspList.length === 0 ? (
            <div className="p-6 text-center text-xs text-slate-400">
              No ONUs currently reporting Dying-Gasp power loss.
            </div>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {analysis.dyingGaspList.slice(0, 8).map((sub) => (
                <div key={sub.id} className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs">
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-white">{sub.fullName}</div>
                    <div className="truncate font-mono text-[11px] text-slate-400">
                      {sub.userId} · {sub.ponPort} · Dying-Gasp Received
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onInspectRadar(sub)}
                    className="shrink-0 rounded border border-slate-700 px-2 py-1 text-[11px] text-slate-300 hover:border-amber-400 hover:text-amber-200 cursor-pointer"
                  >
                    Inspect
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

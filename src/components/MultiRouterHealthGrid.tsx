import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowDownLeft,
  ArrowUpRight,
  Globe,
  Pause,
  Play,
  RefreshCw,
  Router as RouterIcon,
  Shield,
  Users,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { ispApi } from '../api/client';
import type { MikrotikRouter, MikrotikThroughputSnapshot, PopStation } from '../types';

interface MultiRouterHealthGridProps {
  token: string;
  routers: MikrotikRouter[];
  popStations: PopStation[];
  onRefreshWorkspace: () => void;
  onNotify: (msg: string) => void;
  onOpenPoolManager?: () => void;
}

function formatRate(mbps: number): string {
  if (mbps >= 1000) return `${(mbps / 1000).toFixed(2)} Gbps`;
  return `${mbps.toFixed(1)} Mbps`;
}

export const MultiRouterHealthGrid: React.FC<MultiRouterHealthGridProps> = ({
  token,
  routers,
  popStations,
  onRefreshWorkspace,
  onNotify,
  onOpenPoolManager,
}) => {
  const [snapshot, setSnapshot] = useState<MikrotikThroughputSnapshot | null>(null);
  const [loading, setLoading] = useState(false);
  const [livePolling, setLivePolling] = useState(true);
  const [popFilter, setPopFilter] = useState<string>('ALL');
  const [testingId, setTestingId] = useState<string | null>(null);

  const pollNow = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const next = await ispApi.getMikrotikThroughput(token);
      setSnapshot(next);
    } catch {
      // Fall back smoothly to workspace router metrics if unauthenticated/offline
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void pollNow();
    if (!token || !livePolling) return;
    const timer = setInterval(() => {
      void pollNow();
    }, 5000);
    return () => clearInterval(timer);
  }, [pollNow, token, livePolling]);

  const popNameMap = useMemo(() => {
    const map = new Map<string, string>();
    popStations.forEach((p) => map.set(p.id, `${p.name} (${p.code})`));
    return map;
  }, [popStations]);

  const visibleRouters = useMemo(() => {
    if (popFilter === 'ALL') return routers;
    return routers.filter((r) => (r.popId || '') === popFilter);
  }, [routers, popFilter]);

  const summary = useMemo(() => {
    let rxMbps = 0;
    let txMbps = 0;
    let activeSessions = 0;
    let onlineCount = 0;

    for (const rt of visibleRouters) {
      const live = snapshot?.routers?.[rt.id];
      const rx = live ? live.rxMbps : (rt.liveRxGbps || 0) * 1000;
      const tx = live ? live.txMbps : (rt.liveTxGbps || 0) * 1000;
      rxMbps += rx;
      txMbps += tx;
      activeSessions += live ? live.activeSessions : rt.activePppoeSessions || 0;
      if (rt.status === 'Connected') onlineCount += 1;
    }

    return { rxMbps, txMbps, activeSessions, onlineCount };
  }, [visibleRouters, snapshot]);

  async function handleTestSync(rt: MikrotikRouter) {
    if (!token) {
      onNotify('Sign in to NOC / Admin to run RouterOS API test and profile sync.');
      return;
    }
    setTestingId(rt.id);
    try {
      const res = await ispApi.testRouter(token, rt.id);
      onNotify(
        `${res.router.name} synced · ROS v${res.router.rosVersion} · CPU ${res.router.cpuLoad}% · ${res.pppoeProfiles.length} PPPoE profiles.`
      );
      onRefreshWorkspace();
      void pollNow();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Router API sync failed.');
    } finally {
      setTestingId(null);
    }
  }

  return (
    <section className="noc-card rounded-xl p-5 space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
            <Activity className="h-4 w-4 text-cyan-400" />
            <span>Multi-Router Live Health Grid (All Connected MikroTiks)</span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Real-time Rx/Tx throughput, active PPPoE sessions, CPU utilization, and POP-zone routing health
            {snapshot?.sampledAt ? ` · Sampled ${new Date(snapshot.sampledAt).toLocaleTimeString()}` : ''}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={popFilter}
            onChange={(e) => setPopFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
          >
            <option value="ALL">All POP Zones ({routers.length})</option>
            {popStations.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setLivePolling((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
          >
            {livePolling ? <Pause className="h-3.5 w-3.5 text-amber-400" /> : <Play className="h-3.5 w-3.5 text-emerald-400" />}
            <span>{livePolling ? 'Pause Poll' : 'Resume Poll'}</span>
          </button>

          <button
            type="button"
            onClick={() => void pollNow()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>

          {onOpenPoolManager && (
            <button
              type="button"
              onClick={onOpenPoolManager}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 whitespace-nowrap"
            >
              <RouterIcon className="h-3.5 w-3.5" />
              <span>Manage Pool</span>
            </button>
          )}
        </div>
      </div>

      {/* Aggregate Telemetry Bar */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Aggregate Rx (Download)</span>
            <ArrowDownLeft className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-emerald-400 tabular-nums">
            {formatRate(summary.rxMbps)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Aggregate Tx (Upload)</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-cyan-400" />
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-cyan-300 tabular-nums">
            {formatRate(summary.txMbps)}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Total Active PPPoE</span>
            <Users className="h-3.5 w-3.5 text-slate-400" />
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-100 tabular-nums">
            {summary.activeSessions.toLocaleString()}
          </div>
        </div>
        <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5">
          <div className="flex items-center justify-between text-[11px] text-slate-400">
            <span>Connected MikroTiks</span>
            <Wifi className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-slate-100 tabular-nums">
            <span className="text-emerald-400">{summary.onlineCount}</span>
            <span className="text-slate-500"> / {visibleRouters.length}</span>
          </div>
        </div>
      </div>

      {/* Multi-Router Health Cards */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 2xl:grid-cols-3">
        {visibleRouters.map((rt) => {
          const live = snapshot?.routers?.[rt.id];
          const rxMbps = live ? live.rxMbps : (rt.liveRxGbps || 0) * 1000;
          const txMbps = live ? live.txMbps : (rt.liveTxGbps || 0) * 1000;
          const utilPct = live ? live.utilizationPct : Math.min(100, Math.round(((rxMbps + txMbps) / 4000) * 100));
          const cpuLoad = live ? live.cpuLoad : rt.cpuLoad;
          const sessions = live ? live.activeSessions : rt.activePppoeSessions;
          const isWg = rt.connectionMode === 'wireguard';
          const isOnline = rt.status === 'Connected';

          return (
            <div
              key={rt.id}
              className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#090f1d] p-4"
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <RouterIcon className={`h-4 w-4 shrink-0 ${isWg ? 'text-emerald-400' : 'text-cyan-400'}`} />
                      <span className="truncate text-xs font-bold text-slate-100">{rt.name}</span>
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-slate-400">
                      {(rt.popId && popNameMap.get(rt.popId)) || rt.zone} · ROS v{rt.rosVersion}
                    </div>
                  </div>
                  <span
                    className={`inline-flex shrink-0 items-center gap-1 text-[11px] font-semibold ${
                      isOnline ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {isOnline ? <Wifi className="h-3 w-3" /> : <WifiOff className="h-3 w-3" />}
                    <span>{isOnline ? 'Online' : 'Offline'}</span>
                  </span>
                </div>

                {/* Endpoint Line */}
                <div className="mt-2.5 flex items-center justify-between text-[11px] font-mono text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    {isWg ? (
                      <Shield className="h-3 w-3 text-emerald-400" />
                    ) : (
                      <Globe className="h-3 w-3 text-cyan-400" />
                    )}
                    <span>
                      {isWg ? `WG ${rt.wireguardTunnelIp || rt.host}` : `${rt.host}:${rt.apiPort}`}
                    </span>
                  </span>
                  <span className="text-slate-500">{rt.routerRole || 'PPPoE NAS'}</span>
                </div>

                {/* Live Rx / Tx Throughput */}
                <div className="mt-3 grid grid-cols-2 gap-2">
                  <div className="rounded-lg border border-slate-800/80 bg-[#0d1526] px-2.5 py-2">
                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <ArrowDownLeft className="h-3 w-3 text-emerald-400" />
                      <span>Live Rx</span>
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-emerald-400 tabular-nums">
                      {formatRate(rxMbps)}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800/80 bg-[#0d1526] px-2.5 py-2">
                    <div className="flex items-center gap-1 text-[10px] text-slate-400">
                      <ArrowUpRight className="h-3 w-3 text-cyan-400" />
                      <span>Live Tx</span>
                    </div>
                    <div className="mt-0.5 font-mono text-sm font-bold text-cyan-300 tabular-nums">
                      {formatRate(txMbps)}
                    </div>
                  </div>
                </div>

                {/* Utilization Bar */}
                <div className="mt-3">
                  <div className="flex items-center justify-between text-[10px] text-slate-400">
                    <span>Interface Capacity</span>
                    <span className="font-mono font-semibold text-slate-200 tabular-nums">{utilPct}%</span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className={`h-full transition-all duration-300 ${
                        utilPct >= 80 ? 'bg-rose-500' : utilPct >= 60 ? 'bg-amber-400' : 'bg-cyan-400'
                      }`}
                      style={{ width: `${Math.max(4, Math.min(100, utilPct))}%` }}
                    />
                  </div>
                </div>

                {/* Sessions & CPU */}
                <div className="mt-3 flex items-center justify-between text-xs">
                  <div className="font-mono text-slate-300 tabular-nums">
                    <span className="text-slate-500">Sessions:</span>{' '}
                    <span className="font-bold text-slate-100">{sessions}</span>
                  </div>
                  <div className="font-mono tabular-nums">
                    <span className="text-slate-500">CPU:</span>{' '}
                    <span
                      className={`font-bold ${
                        cpuLoad >= 75 ? 'text-rose-400' : cpuLoad >= 55 ? 'text-amber-400' : 'text-emerald-400'
                      }`}
                    >
                      {cpuLoad}%
                    </span>
                  </div>
                </div>
              </div>

              {/* Footer */}
              <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
                <span className="truncate font-mono text-[10px] text-slate-500">
                  {(rt.pppoeProfiles || []).length} PPPoE profiles
                </span>
                <button
                  type="button"
                  onClick={() => void handleTestSync(rt)}
                  disabled={testingId === rt.id}
                  className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/40 disabled:opacity-60 whitespace-nowrap"
                >
                  <RefreshCw className={`h-3 w-3 ${testingId === rt.id ? 'animate-spin' : ''}`} />
                  <span>{testingId === rt.id ? 'Testing...' : 'Test & Sync'}</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </section>
  );
};

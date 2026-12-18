import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  Activity,
  Ban,
  CheckCircle2,
  Flame,
  Gauge,
  Plus,
  RefreshCw,
  Save,
  Shield,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  Unlock,
  Zap,
} from 'lucide-react';
import {
  masterOwnerApi,
  type EdgeSecurityConfig,
  type EdgeSecurityOverviewPayload,
} from '../api/client';

interface EdgeCacheAndSecurityPanelProps {
  token: string;
  onNotify?: (message: string, isError?: boolean) => void;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

export const EdgeCacheAndSecurityPanel: React.FC<EdgeCacheAndSecurityPanelProps> = ({
  token,
  onNotify,
}) => {
  const [overview, setOverview] = useState<EdgeSecurityOverviewPayload | null>(null);
  const [draft, setDraft] = useState<EdgeSecurityConfig | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [actionBusy, setActionBusy] = useState<'purge' | 'warm' | 'clear' | null>(null);
  const [newBlockIp, setNewBlockIp] = useState('');
  const [newAllowIp, setNewAllowIp] = useState('');

  const onNotifyRef = useRef(onNotify);
  onNotifyRef.current = onNotify;

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const data = await masterOwnerApi.getEdgeSecurityOverview(token);
      setOverview(data);
      setDraft(data.config);
    } catch (err) {
      onNotifyRef.current?.(
        err instanceof Error ? err.message : 'Failed to load Edge Cache & Security status.',
        true
      );
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSaveConfig = async () => {
    if (!draft) return;
    setSaving(true);
    try {
      const res = await masterOwnerApi.updateEdgeSecurityConfig(token, draft);
      setOverview(res.overview);
      setDraft(res.overview.config);
      onNotifyRef.current?.(res.message);
    } catch (err) {
      onNotifyRef.current?.(
        err instanceof Error ? err.message : 'Failed to save Edge Security policy.',
        true
      );
    } finally {
      setSaving(false);
    }
  };

  const handlePurgeCache = async (prefix?: string) => {
    setActionBusy('purge');
    try {
      const res = await masterOwnerApi.purgeEdgeCache(token, prefix);
      setOverview(res.overview);
      onNotifyRef.current?.(res.message);
    } catch (err) {
      onNotifyRef.current?.(err instanceof Error ? err.message : 'Purge failed.', true);
    } finally {
      setActionBusy(null);
    }
  };

  const handleWarmCache = async () => {
    setActionBusy('warm');
    try {
      const res = await masterOwnerApi.warmEdgeCache(token);
      setOverview(res.overview);
      onNotifyRef.current?.(res.message);
    } catch (err) {
      onNotifyRef.current?.(err instanceof Error ? err.message : 'Cache warm failed.', true);
    } finally {
      setActionBusy(null);
    }
  };

  const handleUnbanIp = async (ip: string) => {
    try {
      const res = await masterOwnerApi.unbanEdgeIp(token, ip);
      setOverview(res.overview);
      onNotifyRef.current?.(res.message);
    } catch (err) {
      onNotifyRef.current?.(err instanceof Error ? err.message : 'Unban failed.', true);
    }
  };

  const handleClearEvents = async () => {
    setActionBusy('clear');
    try {
      const res = await masterOwnerApi.clearEdgeEvents(token);
      setOverview(res.overview);
      onNotifyRef.current?.(res.message);
    } catch (err) {
      onNotifyRef.current?.(err instanceof Error ? err.message : 'Failed to clear log.', true);
    } finally {
      setActionBusy(null);
    }
  };

  const addBlockedIp = () => {
    const ip = newBlockIp.trim();
    if (!ip || !draft) return;
    if (draft.blockedIps.includes(ip)) return;
    setDraft({
      ...draft,
      blockedIps: [...draft.blockedIps, ip],
      allowlistedIps: draft.allowlistedIps.filter((x) => x !== ip),
    });
    setNewBlockIp('');
  };

  const addAllowIp = () => {
    const ip = newAllowIp.trim();
    if (!ip || !draft) return;
    if (draft.allowlistedIps.includes(ip)) return;
    setDraft({
      ...draft,
      allowlistedIps: [...draft.allowlistedIps, ip],
      blockedIps: draft.blockedIps.filter((x) => x !== ip),
    });
    setNewAllowIp('');
  };

  if (loading && !overview) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#0d1424] p-8 text-center text-xs text-slate-400">
        Loading Edge Cache Server &amp; Anti-Bot WAF telemetry...
      </div>
    );
  }

  if (!overview || !draft) {
    return null;
  }

  const { telemetry, cacheEntries, activeQuarantines, recentEvents } = overview;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0d1424] p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-bold text-white">
              Edge Cache Server &amp; Anti-Bot WAF Shield
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            Instant zero-wait public page delivery (RAM Edge Cache + ETag + Gzip + Browser SWR) and
            automated protection against bots, brute-force logins, and injection probes.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => void loadData()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Telemetry</span>
          </button>

          <button
            type="button"
            onClick={() => void handleWarmCache()}
            disabled={actionBusy !== null}
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/40 bg-cyan-500/15 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
          >
            <Flame className="h-3.5 w-3.5" />
            <span>{actionBusy === 'warm' ? 'Warming...' : 'Warm Public Cache'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handlePurgeCache()}
            disabled={actionBusy !== null}
            className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/40 bg-amber-500/15 px-3 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 disabled:opacity-50"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>{actionBusy === 'purge' ? 'Purging...' : 'Purge All Cache'}</span>
          </button>

          <button
            type="button"
            onClick={() => void handleSaveConfig()}
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save Policy'}</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Edge Cache Hit Ratio</span>
            <Zap className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
            {telemetry.hitRatioPct}%
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {telemetry.cacheHits} hits · {telemetry.cache304Hits} 304s · {telemetry.gzipServed} gzip
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Warmed RAM Objects</span>
            <Gauge className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
            {telemetry.cachedCount}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {formatBytes(telemetry.totalCachedBytes)} in edge memory · {telemetry.cacheMisses} misses
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Blocked Bots &amp; Attacks</span>
            <ShieldAlert className="h-4 w-4 text-rose-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
            {telemetry.totalBlocked}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {telemetry.blockedBots} bots · {telemetry.blockedExploitProbes} probes ·{' '}
            {telemetry.blockedInjections} injections
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Rate Limits &amp; Quarantine</span>
            <Activity className="h-4 w-4 text-amber-400" />
          </div>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
            {telemetry.blockedRateLimits} / {activeQuarantines.length}
          </p>
          <p className="mt-1 text-[11px] text-slate-400">
            {telemetry.totalRequestsInspected.toLocaleString()} requests inspected
          </p>
        </div>
      </div>

      {/* Policy Grid: Edge Cache Config + Anti-Bot WAF Config */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Cache Server Settings */}
        <div className="space-y-4 rounded-2xl border border-slate-800 bg-[#0d1424] p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-white">Instant Edge Cache Server</h3>
              <p className="text-xs text-slate-400">
                Caches public catalog, brand, status &amp; IIG routes in RAM with automatic purge on updates.
              </p>
            </div>
            <span
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                draft.cacheEnabled
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {draft.cacheEnabled ? 'ACTIVE' : 'PAUSED'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#080d19] px-3.5 py-2.5 text-xs text-slate-200">
              <span>Enable Edge RAM Cache</span>
              <input
                type="checkbox"
                checked={draft.cacheEnabled}
                onChange={(e) => setDraft({ ...draft, cacheEnabled: e.target.checked })}
                className="h-4 w-4 accent-amber-400"
              />
            </label>

            <label className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#080d19] px-3.5 py-2.5 text-xs text-slate-200">
              <span>Enable Gzip Compression</span>
              <input
                type="checkbox"
                checked={draft.gzipEnabled}
                onChange={(e) => setDraft({ ...draft, gzipEnabled: e.target.checked })}
                className="h-4 w-4 accent-amber-400"
              />
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Cache TTL (Seconds)
              </label>
              <input
                type="number"
                min={5}
                max={3600}
                value={draft.defaultTtlSeconds}
                onChange={(e) =>
                  setDraft({ ...draft, defaultTtlSeconds: Number(e.target.value) || 60 })
                }
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#080d19] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Stale-While-Revalidate (Sec)
              </label>
              <input
                type="number"
                min={0}
                max={86400}
                value={draft.staleWhileRevalidateSeconds}
                onChange={(e) =>
                  setDraft({
                    ...draft,
                    staleWhileRevalidateSeconds: Number(e.target.value) || 0,
                  })
                }
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#080d19] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          {/* Cached Objects Table */}
          <div className="space-y-2 pt-2">
            <div className="flex items-center justify-between text-xs font-semibold text-slate-300">
              <span>Live Cached Public Endpoints ({cacheEntries.length})</span>
            </div>
            <div className="max-h-56 overflow-y-auto rounded-xl border border-slate-800 bg-[#080d19]">
              {cacheEntries.length === 0 ? (
                <p className="p-4 text-center text-xs text-slate-500">
                  No cached items right now. Click &ldquo;Warm Public Cache&rdquo; to pre-load.
                </p>
              ) : (
                <table className="w-full text-left text-[11px]">
                  <thead className="border-b border-slate-800 text-slate-400">
                    <tr>
                      <th className="px-3 py-2 font-semibold">Route</th>
                      <th className="px-3 py-2 font-semibold">Size</th>
                      <th className="px-3 py-2 font-semibold">Hits</th>
                      <th className="px-3 py-2 font-semibold">TTL Left</th>
                      <th className="px-3 py-2 text-right font-semibold">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {cacheEntries.map((item) => (
                      <tr key={item.key} className="text-slate-200">
                        <td className="px-3 py-2 font-mono">{item.key}</td>
                        <td className="px-3 py-2 font-mono text-slate-400">
                          {formatBytes(item.gzipBytes)}
                        </td>
                        <td className="px-3 py-2 font-mono text-emerald-300">{item.hits}</td>
                        <td className="px-3 py-2 font-mono text-slate-400">
                          {item.ttlRemainingSeconds}s
                        </td>
                        <td className="px-3 py-2 text-right">
                          <button
                            type="button"
                            onClick={() => void handlePurgeCache(item.key)}
                            className="text-amber-300 hover:text-amber-200 hover:underline"
                          >
                            Purge
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>

        {/* Anti-Hack & Bot Shield Settings */}
        <div className="space-y-4 rounded-2xl border border-slate-800 bg-[#0d1424] p-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-white">Anti-Hack &amp; Bot Attack WAF</h3>
              <p className="text-xs text-slate-400">
                Blocks vulnerability scanners, SQL/NoSQL/XSS payloads, `.env`/`.git` probes &amp; brute force.
              </p>
            </div>
            <span
              className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                draft.wafEnabled
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : 'bg-rose-500/15 text-rose-300'
              }`}
            >
              {draft.wafEnabled ? 'SHIELD ON' : 'DISABLED'}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(
              [
                ['wafEnabled', 'Master WAF Engine'],
                ['botShieldEnabled', 'Block Scanners & Bad Bots'],
                ['exploitPathShieldEnabled', 'Block .env / .git / WP Probes'],
                ['injectionGuardEnabled', 'SQLi / NoSQL / XSS Guard'],
                ['strictBotMode', 'Strict Headless POST Block'],
              ] as const
            ).map(([key, label]) => (
              <label
                key={key}
                className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#080d19] px-3.5 py-2.5 text-xs text-slate-200"
              >
                <span>{label}</span>
                <input
                  type="checkbox"
                  checked={Boolean(draft[key])}
                  onChange={(e) => setDraft({ ...draft, [key]: e.target.checked })}
                  className="h-4 w-4 accent-emerald-400"
                />
              </label>
            ))}
          </div>

          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                API Req / Min
              </label>
              <input
                type="number"
                min={20}
                max={10000}
                value={draft.apiRateLimitPerMin}
                onChange={(e) =>
                  setDraft({ ...draft, apiRateLimitPerMin: Number(e.target.value) || 600 })
                }
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#080d19] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Login / 5 Min
              </label>
              <input
                type="number"
                min={5}
                max={1000}
                value={draft.authRateLimitPer5Min}
                onChange={(e) =>
                  setDraft({ ...draft, authRateLimitPer5Min: Number(e.target.value) || 60 })
                }
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#080d19] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Auto-Ban (Min)
              </label>
              <input
                type="number"
                min={1}
                max={1440}
                value={draft.autoBanMinutes}
                onChange={(e) =>
                  setDraft({ ...draft, autoBanMinutes: Number(e.target.value) || 15 })
                }
                className="mt-1 w-full rounded-xl border border-slate-700 bg-[#080d19] px-3 py-2 font-mono text-xs text-white focus:border-amber-400 focus:outline-none"
              />
            </div>
          </div>

          {/* IP Firewall Lists */}
          <div className="grid grid-cols-1 gap-3 pt-1 sm:grid-cols-2">
            <div className="space-y-2 rounded-xl border border-slate-800 bg-[#080d19] p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-rose-300">
                <Ban className="h-3.5 w-3.5" />
                <span>Manual IP Blocklist ({draft.blockedIps.length})</span>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newBlockIp}
                  onChange={(e) => setNewBlockIp(e.target.value)}
                  placeholder="e.g. 185.220.101.4"
                  className="w-full rounded-lg border border-slate-700 bg-[#0d1424] px-2.5 py-1.5 font-mono text-[11px] text-white focus:border-rose-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addBlockedIp}
                  className="rounded-lg bg-rose-500/20 px-2.5 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/30"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                {draft.blockedIps.map((ip) => (
                  <button
                    key={ip}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        blockedIps: draft.blockedIps.filter((x) => x !== ip),
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/10 px-2 py-0.5 font-mono text-[10px] text-rose-200 hover:bg-rose-500/25"
                  >
                    <span>{ip}</span>
                    <span>×</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-2 rounded-xl border border-slate-800 bg-[#080d19] p-3">
              <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-300">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>Trusted Allowlist ({draft.allowlistedIps.length})</span>
              </div>
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={newAllowIp}
                  onChange={(e) => setNewAllowIp(e.target.value)}
                  placeholder="e.g. 103.145.20.10"
                  className="w-full rounded-lg border border-slate-700 bg-[#0d1424] px-2.5 py-1.5 font-mono text-[11px] text-white focus:border-emerald-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={addAllowIp}
                  className="rounded-lg bg-emerald-500/20 px-2.5 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30"
                >
                  <Plus className="h-3.5 w-3.5" />
                </button>
              </div>
              <div className="flex max-h-24 flex-wrap gap-1.5 overflow-y-auto">
                {draft.allowlistedIps.map((ip) => (
                  <button
                    key={ip}
                    type="button"
                    onClick={() =>
                      setDraft({
                        ...draft,
                        allowlistedIps: draft.allowlistedIps.filter((x) => x !== ip),
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-md border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-200 hover:bg-emerald-500/25"
                  >
                    <span>{ip}</span>
                    <span>×</span>
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Auto-Quarantined IPs + Recent Blocked Attacks Log */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#0d1424] p-5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Shield className="h-4 w-4 text-amber-400" />
              <span>Auto-Quarantined IPs ({activeQuarantines.length})</span>
            </div>
          </div>
          <div className="max-h-64 space-y-2 overflow-y-auto">
            {activeQuarantines.length === 0 ? (
              <p className="rounded-xl border border-slate-800 bg-[#080d19] p-4 text-center text-xs text-slate-500">
                No IPs currently quarantined.
              </p>
            ) : (
              activeQuarantines.map((q) => (
                <div
                  key={q.ip}
                  className="flex items-center justify-between gap-2 rounded-xl border border-rose-500/30 bg-rose-950/20 px-3 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-mono font-bold text-rose-200">{q.ip}</p>
                    <p className="text-[11px] text-slate-400">
                      {q.strikes} strikes · {q.remainingSeconds}s left · {q.lastReason}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleUnbanIp(q.ip)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-emerald-400 hover:text-emerald-300"
                  >
                    <Unlock className="h-3 w-3" />
                    <span>Unban</span>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-800 bg-[#0d1424] p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <ShieldAlert className="h-4 w-4 text-rose-400" />
              <span>Blocked Bot &amp; Intrusion Log ({recentEvents.length})</span>
            </div>
            {recentEvents.length > 0 && (
              <button
                type="button"
                onClick={() => void handleClearEvents()}
                disabled={actionBusy === 'clear'}
                className="text-xs font-semibold text-slate-400 hover:text-rose-300"
              >
                Clear Log
              </button>
            )}
          </div>

          <div className="max-h-64 overflow-x-auto overflow-y-auto rounded-xl border border-slate-800 bg-[#080d19]">
            {recentEvents.length === 0 ? (
              <p className="p-6 text-center text-xs text-slate-500">
                No suspicious bot or intrusion attempts recorded since boot.
              </p>
            ) : (
              <table className="w-full text-left text-[11px]">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="px-3 py-2 font-semibold">Time</th>
                    <th className="px-3 py-2 font-semibold">Source IP</th>
                    <th className="px-3 py-2 font-semibold">Category</th>
                    <th className="px-3 py-2 font-semibold">Path</th>
                    <th className="px-3 py-2 font-semibold">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {recentEvents.map((ev) => (
                    <tr key={ev.id} className="text-slate-200">
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-slate-400">
                        {new Date(ev.timestamp).toLocaleTimeString()}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-mono text-amber-300">
                        {ev.ip}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2">
                        <span className="rounded bg-rose-500/15 px-1.5 py-0.5 font-semibold text-rose-300">
                          {ev.category}
                        </span>
                      </td>
                      <td className="px-3 py-2 font-mono text-slate-300" title={ev.reason}>
                        {ev.method} {ev.path}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2 font-semibold text-rose-200">
                        {ev.action}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

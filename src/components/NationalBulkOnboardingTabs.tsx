import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Globe,
  HardDrive,
  Network,
  Pencil,
  Play,
  PlusCircle,
  Radio,
  RefreshCw,
  Router,
  Server,
  ShieldCheck,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import type { PopStation } from '../types';
import { resolveAutoPopName } from '../utils/autoPopNameEngine';
import {
  type BulkImportedRouter,
  type BulkSyncRunResult,
  type RadiusNasMapping,
  type RouterVendor,
  downloadSampleRouterCsv,
  loadLocalBulkRouters,
  loadLocalNasMappings,
  loadLocalSyncHistory,
  parseRouterCsv,
  saveLocalBulkRouters,
  saveLocalNasMappings,
  saveLocalSyncHistory,
  simulatePopRouterSyncMetrics,
} from '../utils/nationalOnboardingStore';

interface BulkRouterSyncPanelProps {
  token?: string;
  onNotify: (msg: string) => void;
}

export const BulkRouterSyncPanel: React.FC<BulkRouterSyncPanelProps> = ({
  token,
  onNotify,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [routers, setRouters] = useState<BulkImportedRouter[]>(() => loadLocalBulkRouters());
  const [history, setHistory] = useState<BulkSyncRunResult[]>(() => loadLocalSyncHistory());
  const [modeLabel, setModeLabel] = useState<'live-api' | 'demo-local'>('demo-local');
  const [csvErrors, setCsvErrors] = useState<string[]>([]);
  const [syncing, setSyncing] = useState(false);
  const [syncProgress, setSyncProgress] = useState(0);
  const [syncStatusText, setSyncStatusText] = useState('');
  const [lastRun, setLastRun] = useState<BulkSyncRunResult | null>(() => loadLocalSyncHistory()[0] || null);

  useEffect(() => {
    if (!token || token.startsWith('demo-local-token:')) return;
    let active = true;
    fetch('/api/routers/bulk-sync/history', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.routers)) return;
        setRouters(data.routers);
        saveLocalBulkRouters(data.routers);
        if (Array.isArray(data.history)) {
          setHistory(data.history);
          saveLocalSyncHistory(data.history);
          if (data.history[0]) setLastRun(data.history[0]);
        }
        setModeLabel('live-api');
      })
      .catch(() => {
        // Static hosting / offline demo fallback stays on localStorage cleanly
      });
    return () => {
      active = false;
    };
  }, [token]);

  const totals = useMemo(() => {
    return routers.reduce(
      (acc, r) => ({
        secrets: acc.secrets + (r.syncedSecrets || 0),
        active: acc.active + (r.activeSessions || 0),
        packages: acc.packages + (r.packagesCount || 0),
        syncedPops: acc.syncedPops + (r.status === 'Synced' ? 1 : 0),
      }),
      { secrets: 0, active: 0, packages: 0, syncedPops: 0 }
    );
  }, [routers]);

  const handleCsvUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const content = String(reader.result || '');
      const { drafts, errors } = parseRouterCsv(content);
      setCsvErrors(errors);
      if (drafts.length === 0) {
        onNotify(errors[0] || 'No valid routers found in the uploaded CSV.');
        return;
      }
      const next: BulkImportedRouter[] = [...routers];
      let added = 0;
      let updated = 0;
      for (const d of drafts) {
        const idx = next.findIndex(
          (existing) => existing.routerIp === d.routerIp || existing.routerName.toLowerCase() === d.routerName.toLowerCase()
        );
        const row: BulkImportedRouter = {
          id: idx >= 0 ? next[idx].id : `bimp-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          popName: d.popName,
          routerName: d.routerName,
          routerIp: d.routerIp,
          apiPort: d.apiPort,
          username: d.username,
          hasPassword: Boolean(d.password),
          vendor: d.vendor,
          status: 'Queued',
          syncedSecrets: idx >= 0 ? next[idx].syncedSecrets : 0,
          activeSessions: idx >= 0 ? next[idx].activeSessions : 0,
          packagesCount: idx >= 0 ? next[idx].packagesCount : 0,
          lastSyncedAt: idx >= 0 ? next[idx].lastSyncedAt : null,
          source: 'csv',
        };
        if (idx >= 0) {
          next[idx] = row;
          updated += 1;
        } else {
          next.unshift(row);
          added += 1;
        }
      }
      setRouters(next);
      saveLocalBulkRouters(next);
      onNotify(`Imported CSV: ${added} new router(s), ${updated} updated. Click "Sync All POPs" to pull PPPoE data.`);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleSyncAllPops = async () => {
    if (routers.length === 0 || syncing) return;
    setSyncing(true);
    setSyncProgress(8);
    setSyncStatusText(`Preparing ${routers.length} POP router(s)...`);

    const stepDelay = (ms: number) => new Promise((r) => window.setTimeout(r, ms));
    const working = [...routers];

    try {
      for (let i = 0; i < working.length; i++) {
        const rt = working[i];
        setSyncStatusText(`Syncing ${rt.popName} (${rt.routerName} · ${rt.vendor})...`);
        setSyncProgress(Math.min(82, Math.round(((i + 1) / working.length) * 78) + 8));
        await stepDelay(280);
      }

      if (token && !token.startsWith('demo-local-token:')) {
        const res = await fetch('/api/routers/bulk-sync', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            routers: working.map((r) => ({
              id: r.id,
              popName: r.popName,
              routerName: r.routerName,
              routerIp: r.routerIp,
              apiPort: r.apiPort,
              username: r.username,
              hasPassword: r.hasPassword,
              vendor: r.vendor,
              source: r.source,
            })),
          }),
        });
        if (res.ok) {
          const payload = await res.json();
          setRouters(payload.routers);
          saveLocalBulkRouters(payload.routers);
          setLastRun(payload.syncRun);
          const nextHistory = Array.isArray(payload.history) ? payload.history : [payload.syncRun, ...history];
          setHistory(nextHistory);
          saveLocalSyncHistory(nextHistory);
          setModeLabel('live-api');
          setSyncProgress(100);
          setSyncStatusText(
            `Synced ${payload.syncRun.routerCount} POP router(s) — ${payload.syncRun.totalSecrets.toLocaleString()} secrets, ${payload.syncRun.totalActiveSessions.toLocaleString()} active.`
          );
          onNotify(
            `Bulk Sync complete: ${payload.syncRun.totalSecrets.toLocaleString()} PPPoE secrets across ${payload.syncRun.routerCount} POPs.`
          );
          return;
        }
      }

      // Demo Mode (localStorage) fallback — works cleanly on static Cloudflare hosting
      const now = new Date().toISOString();
      const updatedRouters: BulkImportedRouter[] = working.map((rt, idx) => {
        const metrics = simulatePopRouterSyncMetrics(rt, idx);
        return {
          ...rt,
          status: 'Synced',
          syncedSecrets: metrics.syncedSecrets,
          activeSessions: metrics.activeSessions,
          packagesCount: metrics.packagesCount,
          lastSyncedAt: now,
        };
      });
      const run: BulkSyncRunResult = {
        id: `sync-${Date.now()}`,
        triggeredAt: now,
        routerCount: updatedRouters.length,
        totalSecrets: updatedRouters.reduce((s, r) => s + r.syncedSecrets, 0),
        totalActiveSessions: updatedRouters.reduce((s, r) => s + r.activeSessions, 0),
        totalPackages: updatedRouters.reduce((s, r) => s + r.packagesCount, 0),
        mode: 'simulation',
        perPop: updatedRouters.map((r) => ({
          popName: r.popName,
          routerName: r.routerName,
          vendor: r.vendor,
          syncedSecrets: r.syncedSecrets,
          activeSessions: r.activeSessions,
          packagesCount: r.packagesCount,
        })),
      };
      const nextHistory = [run, ...history].slice(0, 12);
      setRouters(updatedRouters);
      setHistory(nextHistory);
      setLastRun(run);
      saveLocalBulkRouters(updatedRouters);
      saveLocalSyncHistory(nextHistory);
      setModeLabel('demo-local');
      setSyncProgress(100);
      setSyncStatusText(
        `Demo Mode Sync Complete: ${run.totalSecrets.toLocaleString()} secrets, ${run.totalActiveSessions.toLocaleString()} active across ${run.routerCount} POPs.`
      );
      onNotify(`Demo Mode Bulk Sync pulled ${run.totalSecrets.toLocaleString()} PPPoE secrets across ${run.routerCount} POPs.`);
    } catch {
      onNotify('Bulk sync interrupted. Demo local cache remains intact.');
    } finally {
      window.setTimeout(() => setSyncing(false), 350);
    }
  };

  const handleRemoveRouter = (id: string) => {
    const next = routers.filter((r) => r.id !== id);
    setRouters(next);
    saveLocalBulkRouters(next);
    onNotify('Removed router from bulk import queue.');
  };

  const vendorStyle = (vendor: RouterVendor) =>
    vendor === 'Juniper'
      ? 'text-emerald-400 border-emerald-500/35 bg-emerald-500/10'
      : vendor === 'Huawei'
        ? 'text-amber-300 border-amber-500/35 bg-amber-500/10'
        : 'text-cyan-300 border-cyan-500/35 bg-cyan-500/10';

  return (
    <div className="space-y-5">
      <div className="noc-card rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div className="space-y-1">
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
              <FileSpreadsheet className="h-4 w-4" />
              <span>National ISP 1-Hour Onboarding · Bulk CSV &amp; Auto-Sync</span>
            </div>
            <h3 className="text-lg font-bold text-slate-100">
              Bulk Router CSV Import &amp; Multi-POP Sync Engine
            </h3>
            <p className="text-xs text-slate-400">
              Upload dozens of POP routers (MikroTik / Juniper / Huawei) via CSV and pull PPPoE secrets, active sessions, and package profiles in one click.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-lg border px-2.5 py-1.5 font-mono text-[11px] font-semibold ${
                modeLabel === 'live-api'
                  ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                  : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
              }`}
            >
              {modeLabel === 'live-api' ? 'VPS API Ready' : 'Demo Mode (localStorage)'}
            </span>
            <button
              type="button"
              onClick={downloadSampleRouterCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50 transition whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-cyan-400" />
              <span>Sample CSV</span>
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 transition whitespace-nowrap"
            >
              <Upload className="h-3.5 w-3.5" />
              <span>Upload CSV</span>
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept=".csv,text/csv"
              className="hidden"
              onChange={handleCsvUpload}
            />
            <button
              type="button"
              disabled={syncing || routers.length === 0}
              onClick={() => void handleSyncAllPops()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500 transition disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncing ? 'animate-spin' : ''}`} />
              <span>{syncing ? 'Syncing POPs...' : 'Sync All POPs'}</span>
            </button>
          </div>
        </div>

        {/* Summary KPI Tiles */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="glass-neu-3d-tile rounded-xl p-4">
            <div className="text-[11px] text-slate-400">Queued / Synced POPs</div>
            <div className="mt-1 font-mono text-2xl font-bold text-slate-100 tabular-nums">
              {totals.syncedPops} / {routers.length}
            </div>
          </div>
          <div className="glass-neu-3d-tile rounded-xl p-4">
            <div className="text-[11px] text-slate-400">Synced PPPoE Secrets</div>
            <div className="mt-1 font-mono text-2xl font-bold text-cyan-400 tabular-nums">
              {totals.secrets.toLocaleString()}
            </div>
          </div>
          <div className="glass-neu-3d-tile rounded-xl p-4">
            <div className="text-[11px] text-slate-400">Active Online Sessions</div>
            <div className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
              {totals.active.toLocaleString()}
            </div>
          </div>
          <div className="glass-neu-3d-tile rounded-xl p-4">
            <div className="text-[11px] text-slate-400">Pulled Package Profiles</div>
            <div className="mt-1 font-mono text-2xl font-bold text-amber-300 tabular-nums">
              {totals.packages}
            </div>
          </div>
        </div>

        {/* Live Progress Bar */}
        {(syncing || syncProgress > 0) && (
          <div className="rounded-xl border border-cyan-500/30 bg-[#080d18] p-4 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-cyan-200">{syncStatusText}</span>
              <span className="font-mono font-bold text-cyan-300 tabular-nums">{syncProgress}%</span>
            </div>
            <div className="h-2.5 w-full overflow-hidden rounded-full bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all duration-300"
                style={{ width: `${syncProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* CSV Validation Warnings */}
        {csvErrors.length > 0 && (
          <div className="rounded-xl border border-rose-500/35 bg-rose-950/25 px-4 py-3 text-xs text-rose-200 space-y-1">
            <div className="font-semibold">CSV Row Notes:</div>
            {csvErrors.slice(0, 5).map((err, i) => (
              <div key={i} className="font-mono text-[11px]">{err}</div>
            ))}
          </div>
        )}

        {/* Router Import Table */}
        <div className="overflow-x-auto rounded-xl border border-slate-800">
          <table className="w-full min-w-[780px] text-left text-xs">
            <thead className="bg-[#080d18] text-[11px] uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-4 py-3">POP &amp; Router</th>
                <th className="px-4 py-3">Endpoint &amp; User</th>
                <th className="px-4 py-3">Vendor</th>
                <th className="px-4 py-3 text-right">PPPoE Secrets</th>
                <th className="px-4 py-3 text-right">Active Sessions</th>
                <th className="px-4 py-3 text-right">Packages</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {routers.map((rt) => (
                <tr key={rt.id} className="hover:bg-slate-800/30">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-slate-100">{rt.popName}</div>
                    <div className="font-mono text-[11px] text-cyan-300">{rt.routerName}</div>
                  </td>
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-300">
                    <div>{rt.routerIp}:{rt.apiPort}</div>
                    <div className="text-slate-500">
                      {rt.username} · {rt.hasPassword ? 'Password saved' : 'No password'}
                    </div>
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded border px-2 py-0.5 font-mono text-[10px] font-semibold ${vendorStyle(rt.vendor)}`}>
                      {rt.vendor}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-100">
                    {rt.syncedSecrets.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-emerald-400">
                    {rt.activeSessions.toLocaleString()}
                  </td>
                  <td className="px-4 py-3 text-right font-mono tabular-nums text-amber-300">
                    {rt.packagesCount}
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`inline-flex items-center gap-1 font-mono text-[11px] font-semibold ${
                        rt.status === 'Synced'
                          ? 'text-emerald-400'
                          : rt.status === 'Error'
                            ? 'text-rose-400'
                            : 'text-amber-300'
                      }`}
                    >
                      {rt.status === 'Synced' && <CheckCircle2 className="h-3.5 w-3.5" />}
                      {rt.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => handleRemoveRouter(rt.id)}
                      aria-label={`Remove ${rt.routerName}`}
                      className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-950/50 hover:text-rose-300 transition"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        {/* Last Sync Run Per-POP Summary */}
        {lastRun && (
          <div className="rounded-xl border border-slate-800 bg-[#080d18] p-4 space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex items-center gap-2 font-semibold text-slate-200">
                <Database className="h-3.5 w-3.5 text-emerald-400" />
                <span>Latest Sync Run Summary ({lastRun.mode === 'live-api' ? 'VPS API' : 'Demo Simulation'})</span>
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                {new Date(lastRun.triggeredAt).toLocaleString()}
              </span>
            </div>
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
              {lastRun.perPop.slice(0, 8).map((p) => (
                <div
                  key={`${lastRun.id}-${p.routerName}`}
                  className="rounded-lg border border-slate-800 bg-[#0c111e] px-3 py-2 text-[11px]"
                >
                  <div className="truncate font-semibold text-slate-100">{p.popName}</div>
                  <div className="font-mono text-slate-400 tabular-nums">
                    {p.syncedSecrets.toLocaleString()} secrets · {p.activeSessions.toLocaleString()} active · {p.packagesCount} pkg
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

interface RadiusNasMappingPanelProps {
  token?: string;
  popStations: PopStation[];
  onNotify: (msg: string) => void;
}

export const RadiusNasMappingPanel: React.FC<RadiusNasMappingPanelProps> = ({
  token,
  popStations,
  onNotify,
}) => {
  const [mappings, setMappings] = useState<RadiusNasMapping[]>(() => loadLocalNasMappings());
  const [modeLabel, setModeLabel] = useState<'live-api' | 'demo-local'>('demo-local');
  const [nasIp, setNasIp] = useState('');
  const [nasIdentifier, setNasIdentifier] = useState('');
  const [selectedPopName, setSelectedPopName] = useState('AUTO');
  const [coaPort, setCoaPort] = useState(3799);
  const [notes, setNotes] = useState('');
  const [editingMappingId, setEditingMappingId] = useState<string | null>(null);
  const [editPopDraft, setEditPopDraft] = useState('');

  const popOptions = useMemo(() => {
    const names = new Set<string>(popStations.map((p) => p.name));
    ['Uttara Sector-7 POP', 'Banani Road-11 POP', 'Mirpur-10 Core POP', 'Chattogram Agrabad POP'].forEach((n) =>
      names.add(n)
    );
    return Array.from(names);
  }, [popStations]);

  useEffect(() => {
    if (!token || token.startsWith('demo-local-token:')) return;
    let active = true;
    fetch('/api/radius/nas-mappings', {
      headers: { Authorization: `Bearer ${token}` },
    })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!active || !data || !Array.isArray(data.mappings)) return;
        setMappings(data.mappings);
        saveLocalNasMappings(data.mappings);
        setModeLabel('live-api');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token]);

  const handleAddMapping = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!nasIp.trim() && !nasIdentifier.trim()) {
      onNotify('Enter at least a NAS-IP-Address or NAS-Identifier.');
      return;
    }
    const autoPop = resolveAutoPopName({
      nasIdentifier: nasIdentifier.trim(),
      ipAddress: nasIp.trim(),
      explicitPopName: selectedPopName === 'AUTO' ? undefined : selectedPopName,
      existingPops: popStations,
    });
    const resolvedPopName = autoPop.popName;
    const popId = autoPop.popId;

    if (token && !token.startsWith('demo-local-token:')) {
      try {
        const res = await fetch('/api/radius/nas-mappings', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${token}`,
          },
          body: JSON.stringify({
            nasIpAddress: nasIp.trim(),
            nasIdentifier: nasIdentifier.trim(),
            popId,
            popName: resolvedPopName,
            coaPort,
            notes: notes.trim(),
          }),
        });
        if (res.ok) {
          const payload = await res.json();
          setMappings(payload.mappings);
          saveLocalNasMappings(payload.mappings);
          setModeLabel('live-api');
          setNasIp('');
          setNasIdentifier('');
          setNotes('');
          onNotify(`Mapped ${payload.mapping.nasIdentifier || payload.mapping.nasIpAddress} → ${resolvedPopName}.`);
          return;
        }
      } catch {
        // Fallback cleanly to localStorage demo mode
      }
    }

    const row: RadiusNasMapping = {
      id: `nas-${Date.now()}`,
      nasIpAddress: nasIp.trim() || '103.145.12.99',
      nasIdentifier: nasIdentifier.trim().toUpperCase() || `${resolvedPopName.split(' ')[0].toUpperCase()}-NAS`,
      popId,
      popName: resolvedPopName,
      secretHint: '****' + String(Math.floor(1000 + Math.random() * 8999)),
      coaPort: Number(coaPort) || 3799,
      enabled: true,
      matchedSubscribers: 0,
      notes: notes.trim() || undefined,
      updatedAt: new Date().toISOString(),
    };
    const next = [row, ...mappings];
    setMappings(next);
    saveLocalNasMappings(next);
    setNasIp('');
    setNasIdentifier('');
    setNotes('');
    onNotify(`Saved NAS-to-POP mapping in Demo Mode: ${row.nasIdentifier} → ${row.popName}.`);
  };

  const handleDelete = async (id: string) => {
    if (token && !token.startsWith('demo-local-token:')) {
      try {
        const res = await fetch(`/api/radius/nas-mappings/${encodeURIComponent(id)}`, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.ok) {
          const payload = await res.json();
          setMappings(payload.mappings);
          saveLocalNasMappings(payload.mappings);
          onNotify('Removed RADIUS NAS mapping.');
          return;
        }
      } catch {
        // Fall through to local remove
      }
    }
    const next = mappings.filter((m) => m.id !== id);
    setMappings(next);
    saveLocalNasMappings(next);
    onNotify('Removed RADIUS NAS mapping.');
  };

  const totalMappedSubs = mappings.reduce((sum, m) => sum + (m.enabled ? m.matchedSubscribers : 0), 0);

  return (
    <div className="noc-card rounded-2xl p-5 sm:p-6 space-y-5">
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
            <Radio className="h-4 w-4" />
            <span>Central RADIUS (AAA) · Auto-Grouping</span>
          </div>
          <h3 className="text-lg font-bold text-slate-100">
            RADIUS NAS-to-POP Auto-Mapping
          </h3>
          <p className="text-xs text-slate-400">
            Map incoming <span className="font-mono text-cyan-300">NAS-IP-Address</span> or <span className="font-mono text-cyan-300">NAS-Identifier</span> (e.g. UTTARA-POP-01, BANANI-POP-02) to portal POPs so RADIUS-authenticated subscribers group automatically without manual entry.
          </p>
        </div>

        <div className="flex items-center gap-2 font-mono text-xs">
          <span className="rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 font-semibold text-emerald-300 tabular-nums">
            {totalMappedSubs.toLocaleString()} Auto-Grouped Subs
          </span>
          <span className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-[11px] text-slate-300">
            {modeLabel === 'live-api' ? 'Live VPS API' : 'Demo Mode'}
          </span>
        </div>
      </div>

      {/* Add NAS Mapping Form */}
      <form onSubmit={handleAddMapping} className="grid gap-3 rounded-xl border border-slate-800 bg-[#080d18] p-4 sm:grid-cols-12">
        <div className="sm:col-span-3">
          <label className="mb-1 block text-[11px] font-semibold text-slate-400">NAS-IP-Address</label>
          <input
            type="text"
            value={nasIp}
            onChange={(e) => setNasIp(e.target.value)}
            placeholder="103.145.12.40"
            className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 font-mono text-xs text-slate-100"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="mb-1 block text-[11px] font-semibold text-slate-400">NAS-Identifier</label>
          <input
            type="text"
            value={nasIdentifier}
            onChange={(e) => setNasIdentifier(e.target.value)}
            placeholder="UTTARA-POP-01"
            className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 font-mono text-xs uppercase text-slate-100"
          />
        </div>
        <div className="sm:col-span-3">
          <label className="mb-1 block text-[11px] font-semibold text-slate-400">Target POP Dashboard</label>
          <select
            value={selectedPopName}
            onChange={(e) => setSelectedPopName(e.target.value)}
            className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-2 text-xs text-slate-100"
          >
            <option value="AUTO">Auto-Create POP from NAS-Identifier / IP</option>
            {popOptions.map((name) => (
              <option key={name} value={name}>{name}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-1">
          <label className="mb-1 block text-[11px] font-semibold text-slate-400">CoA</label>
          <input
            type="number"
            min={1}
            max={65535}
            value={coaPort}
            onChange={(e) => setCoaPort(Number(e.target.value) || 3799)}
            className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-2 py-2 font-mono text-xs text-slate-100"
          />
        </div>
        <div className="sm:col-span-2 flex items-end">
          <button
            type="submit"
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500 transition whitespace-nowrap"
          >
            <PlusCircle className="h-3.5 w-3.5" />
            <span>Map NAS</span>
          </button>
        </div>
        <div className="sm:col-span-12">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional zone / BNG note (e.g. Primary PPPoE concentrator for Sector 1–14)"
            className="w-full rounded-lg border border-slate-800 bg-[#0c111e] px-3 py-1.5 text-xs text-slate-300"
          />
        </div>
      </form>

      {/* Mapping Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-800">
        <table className="w-full min-w-[700px] text-left text-xs">
          <thead className="bg-[#080d18] text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-4 py-3">NAS-Identifier</th>
              <th className="px-4 py-3">NAS-IP-Address</th>
              <th className="px-4 py-3">Mapped POP</th>
              <th className="px-4 py-3">CoA / Secret</th>
              <th className="px-4 py-3 text-right">Matched Subs</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {mappings.map((m) => (
              <tr key={m.id} className="hover:bg-slate-800/30">
                <td className="px-4 py-3">
                  <div className="font-mono font-bold text-cyan-300">{m.nasIdentifier}</div>
                  {m.notes && <div className="text-[11px] text-slate-500">{m.notes}</div>}
                </td>
                <td className="px-4 py-3 font-mono text-slate-200">{m.nasIpAddress}</td>
                <td className="px-4 py-3 font-semibold text-slate-100">
                  {editingMappingId === m.id ? (
                    <div className="flex items-center gap-1">
                      <input
                        type="text"
                        autoFocus
                        value={editPopDraft}
                        onChange={(e) => setEditPopDraft(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            const clean = editPopDraft.trim();
                            if (clean) {
                              const next = mappings.map((row) =>
                                row.id === m.id ? { ...row, popName: clean } : row
                              );
                              setMappings(next);
                              saveLocalNasMappings(next);
                              onNotify(`Renamed NAS POP "${m.popName}" → "${clean}".`);
                            }
                            setEditingMappingId(null);
                          }
                          if (e.key === 'Escape') setEditingMappingId(null);
                        }}
                        className="w-36 rounded border border-cyan-500 bg-[#090d16] px-2 py-1 text-[11px] text-slate-100 focus:outline-none"
                      />
                      <button
                        type="button"
                        aria-label="Save POP rename"
                        onClick={() => {
                          const clean = editPopDraft.trim();
                          if (clean) {
                            const next = mappings.map((row) =>
                              row.id === m.id ? { ...row, popName: clean } : row
                            );
                            setMappings(next);
                            saveLocalNasMappings(next);
                            onNotify(`Renamed NAS POP "${m.popName}" → "${clean}".`);
                          }
                          setEditingMappingId(null);
                        }}
                        className="rounded bg-emerald-600 p-1 text-white"
                      >
                        <Check className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        aria-label="Cancel rename"
                        onClick={() => setEditingMappingId(null)}
                        className="rounded bg-slate-700 p-1 text-slate-200"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </div>
                  ) : (
                    <div className="inline-flex items-center gap-1.5">
                      <span>{m.popName}</span>
                      <button
                        type="button"
                        title="Rename POP inline"
                        onClick={() => {
                          setEditingMappingId(m.id);
                          setEditPopDraft(m.popName);
                        }}
                        className="rounded p-1 text-slate-500 hover:bg-slate-800 hover:text-cyan-300"
                      >
                        <Pencil className="h-3 w-3" />
                      </button>
                    </div>
                  )}
                </td>
                <td className="px-4 py-3 font-mono text-[11px] text-slate-400">
                  UDP {m.coaPort} · {m.secretHint}
                </td>
                <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-emerald-400">
                  {m.matchedSubscribers.toLocaleString()}
                </td>
                <td className="px-4 py-3 text-right">
                  <button
                    type="button"
                    onClick={() => void handleDelete(m.id)}
                    aria-label={`Delete NAS mapping ${m.nasIdentifier}`}
                    className="rounded-lg p-1.5 text-slate-500 hover:bg-rose-950/50 hover:text-rose-300 transition"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

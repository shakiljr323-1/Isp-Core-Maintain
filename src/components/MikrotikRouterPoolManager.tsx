import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Edit3,
  Globe,
  Layers,
  Lock,
  Plus,
  RefreshCw,
  Router as RouterIcon,
  Server,
  Shield,
  Terminal,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { ispApi } from '../api/client';
import type { MikrotikRouter, OpticalSfpTelemetry, PopStation, PortalRole, Subscriber } from '../types';
import {
  buildFallbackRouterOptical,
  evaluateRouterOpticalAlert,
  useOpticalAlertThresholds,
} from '../utils/opticalThresholdAlerts';
import {
  OpticalPowerCardAlert,
  OpticalThresholdSettingsBar,
} from './OpticalPowerAlertPanel';

interface MikrotikRouterPoolManagerProps {
  token: string;
  role: PortalRole;
  routers: MikrotikRouter[];
  popStations: PopStation[];
  subscribers: Subscriber[];
  onRefresh: () => void;
  onNotify: (msg: string) => void;
  onOpenAuth?: () => void;
}

interface WireguardModalState {
  routerName: string;
  tunnelIp: string;
  vpsEndpoint: string;
  vpsPublicKey: string;
  script: string;
}

function predictNextWireguardIp(routers: MikrotikRouter[], excludeId?: string): string {
  const used = new Set<number>([1]);
  routers.forEach((r) => {
    if (excludeId && r.id === excludeId) return;
    const m = /^10\.99\.0\.(\d{1,3})$/.exec((r.wireguardTunnelIp || r.host || '').trim());
    if (m) used.add(Number(m[1]));
  });
  for (let i = 2; i <= 254; i += 1) {
    if (!used.has(i)) return `10.99.0.${i}`;
  }
  return '10.99.0.254';
}

export const MikrotikRouterPoolManager: React.FC<MikrotikRouterPoolManagerProps> = ({
  token,
  role,
  routers,
  popStations,
  subscribers,
  onRefresh,
  onNotify,
  onOpenAuth,
}) => {
  const canMutate = role === 'system' || role === 'admin';
  const [popFilter, setPopFilter] = useState<string>('ALL');
  const [modeFilter, setModeFilter] = useState<'ALL' | 'direct' | 'wireguard'>('ALL');

  // Form state (Add / Edit)
  const [formOpen, setFormOpen] = useState(false);
  const [editingRouterId, setEditingRouterId] = useState<string | null>(null);
  const [name, setName] = useState('');
  const [connectionMode, setConnectionMode] = useState<'direct' | 'wireguard'>('direct');
  const [popId, setPopId] = useState(popStations[0]?.id || '');
  const [zone, setZone] = useState(popStations[0]?.name || 'Dhaka Core');
  const [routerRole, setRouterRole] = useState<NonNullable<MikrotikRouter['routerRole']>>('PPPoE NAS');
  const [host, setHost] = useState('');
  const [apiPort, setApiPort] = useState('8728');
  const [restPort, setRestPort] = useState('443');
  const [useSsl, setUseSsl] = useState(true);
  const [username, setUsername] = useState('noc_api');
  const [password, setPassword] = useState('');
  const [model, setModel] = useState('MikroTik CCR2004-16G-2S+');
  const [wgEndpoint, setWgEndpoint] = useState('vpn.alobd.com:51820');
  const [wgListenPort, setWgListenPort] = useState('51820');
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  // Per-card actions
  const [testingId, setTestingId] = useState<string | null>(null);
  const [deletingId, setDeletingId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [loadingScriptId, setLoadingScriptId] = useState<string | null>(null);
  const [wgModal, setWgModal] = useState<WireguardModalState | null>(null);
  const [copiedScript, setCopiedScript] = useState(false);

  // Real-time SFP/DDM optical power telemetry polling & threshold alerts
  const [liveOpticalEnabled, setLiveOpticalEnabled] = useState(true);
  const [pollingOptical, setPollingOptical] = useState(false);
  const [opticalSampleAt, setOpticalSampleAt] = useState<string | null>(null);
  const [liveOpticalByRouter, setLiveOpticalByRouter] = useState<Record<string, OpticalSfpTelemetry>>({});
  const [onlyOpticalAlerts, setOnlyOpticalAlerts] = useState(false);
  const {
    thresholds: opticalThresholds,
    updateThresholds: updateOpticalThresholds,
    resetThresholds: resetOpticalThresholds,
    ackedMap: opticalAckedMap,
    toggleAcknowledge: toggleOpticalAcknowledge,
  } = useOpticalAlertThresholds();

  const pollOpticalTelemetry = useCallback(async () => {
    if (!token) return;
    setPollingOptical(true);
    try {
      const snap = await ispApi.getMikrotikThroughput(token);
      setOpticalSampleAt(snap.sampledAt);
      const next: Record<string, OpticalSfpTelemetry> = {};
      Object.values(snap.routers || {}).forEach((rt) => {
        if (rt.optical) next[rt.routerId] = rt.optical;
      });
      setLiveOpticalByRouter(next);
    } catch {
      // Preserve last known optical sample on transient poll error
    } finally {
      setPollingOptical(false);
    }
  }, [token]);

  useEffect(() => {
    if (!token) return;
    void pollOpticalTelemetry();
    if (!liveOpticalEnabled) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return;
      void pollOpticalTelemetry();
    }, 12000);
    return () => window.clearInterval(timer);
  }, [token, liveOpticalEnabled, pollOpticalTelemetry]);

  const opticalSummary = useMemo(() => {
    const byId: Record<
      string,
      {
        optical: OpticalSfpTelemetry;
        evaluation: ReturnType<typeof evaluateRouterOpticalAlert>;
      }
    > = {};
    let critical = 0;
    let warning = 0;
    let nominal = 0;
    routers.forEach((rt, idx) => {
      const optical =
        liveOpticalByRouter[rt.id] || buildFallbackRouterOptical(rt, idx, routers.length);
      const evaluation = evaluateRouterOpticalAlert(optical, opticalThresholds);
      byId[rt.id] = { optical, evaluation };
      if (evaluation.severity === 'critical') critical += 1;
      else if (evaluation.severity === 'warning') warning += 1;
      else nominal += 1;
    });
    return { byId, critical, warning, nominal };
  }, [routers, liveOpticalByRouter, opticalThresholds]);

  const nextWgPreview = useMemo(
    () => predictNextWireguardIp(routers, editingRouterId || undefined),
    [routers, editingRouterId]
  );

  const editingRouter = useMemo(
    () => (editingRouterId ? routers.find((r) => r.id === editingRouterId) || null : null),
    [routers, editingRouterId]
  );

  const filteredRouters = useMemo(() => {
    return routers.filter((r) => {
      if (popFilter !== 'ALL' && (r.popId || '') !== popFilter) return false;
      const mode = r.connectionMode || 'direct';
      if (modeFilter !== 'ALL' && mode !== modeFilter) return false;
      if (onlyOpticalAlerts) {
        const ev = opticalSummary.byId[r.id]?.evaluation;
        if (!ev || ev.severity === 'nominal') return false;
      }
      return true;
    });
  }, [routers, popFilter, modeFilter, onlyOpticalAlerts, opticalSummary]);

  const stats = useMemo(() => {
    const online = routers.filter((r) => r.status === 'Connected').length;
    const wgCount = routers.filter((r) => r.connectionMode === 'wireguard').length;
    const totalSessions = routers.reduce((sum, r) => sum + (r.activePppoeSessions || 0), 0);
    const totalProfiles = new Set(routers.flatMap((r) => r.pppoeProfiles || [])).size;
    return { online, wgCount, totalSessions, totalProfiles };
  }, [routers]);

  const popNameById = useMemo(() => {
    const map = new Map<string, string>();
    popStations.forEach((p) => map.set(p.id, `${p.name} (${p.code})`));
    return map;
  }, [popStations]);

  function openAddForm() {
    setEditingRouterId(null);
    setName('');
    setConnectionMode('direct');
    const defaultPop = popStations[0];
    setPopId(defaultPop?.id || '');
    setZone(defaultPop?.name || 'Dhaka Core');
    setRouterRole('PPPoE NAS');
    setHost('');
    setApiPort('8728');
    setRestPort('443');
    setUseSsl(true);
    setUsername('noc_api');
    setPassword('');
    setModel('MikroTik CCR2004-16G-2S+');
    setWgEndpoint('vpn.alobd.com:51820');
    setWgListenPort('51820');
    setFormError('');
    setFormOpen(true);
  }

  function openEditForm(rt: MikrotikRouter) {
    setEditingRouterId(rt.id);
    setName(rt.name);
    setConnectionMode(rt.connectionMode || 'direct');
    setPopId(rt.popId || popStations[0]?.id || '');
    setZone(rt.zone || '');
    setRouterRole(rt.routerRole || 'PPPoE NAS');
    setHost(rt.host);
    setApiPort(String(rt.apiPort || 8728));
    setRestPort(String(rt.restPort || (rt.useSsl ? 443 : 80)));
    setUseSsl(rt.useSsl !== false);
    setUsername(rt.username || 'noc_api');
    setPassword('');
    setModel(rt.model || 'MikroTik CCR2004');
    setWgEndpoint(rt.wireguardVpsEndpoint || 'vpn.alobd.com:51820');
    setWgListenPort(String(rt.wireguardListenPort || 51820));
    setFormError('');
    setFormOpen(true);
  }

  async function handleSaveRouter(e: React.FormEvent) {
    e.preventDefault();
    setFormError('');
    if (!token) {
      onNotify('Sign in to System Master or Admin Portal to modify the MikroTik Router Pool.');
      onOpenAuth?.();
      return;
    }

    const trimmedName = name.trim();
    const trimmedUser = username.trim();
    if (!trimmedName || !trimmedUser) {
      setFormError('Router Name and API Username are required.');
      return;
    }
    if (connectionMode === 'direct' && !host.trim()) {
      setFormError('Public IP / Hostname is required for Direct API mode.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        name: trimmedName,
        connectionMode,
        host: connectionMode === 'direct' ? host.trim() : undefined,
        apiPort: Number(apiPort) || 8728,
        restPort: Number(restPort) || (useSsl ? 443 : 80),
        useSsl,
        username: trimmedUser,
        password: password.trim() || undefined,
        popId: popId || undefined,
        zone: zone.trim() || popStations.find((p) => p.id === popId)?.name || 'Dhaka Core',
        model: model.trim() || 'MikroTik CCR2004',
        routerRole,
        wireguardListenPort: connectionMode === 'wireguard' ? Number(wgListenPort) || 51820 : undefined,
        wireguardVpsEndpoint: connectionMode === 'wireguard' ? wgEndpoint.trim() || undefined : undefined,
      };

      if (editingRouterId) {
        const res = await ispApi.updateRouter(token, editingRouterId, payload);
        onNotify(`Updated MikroTik router ${res.router.name} (${res.router.zone}).`);
        if (res.wireguardScript && res.router.connectionMode === 'wireguard') {
          setWgModal({
            routerName: res.router.name,
            tunnelIp: res.router.wireguardTunnelIp || res.router.host,
            vpsEndpoint: res.router.wireguardVpsEndpoint || wgEndpoint,
            vpsPublicKey: res.router.wireguardVpsPublicKey || '',
            script: res.wireguardScript,
          });
        }
      } else {
        const res = await ispApi.addRouter(token, payload);
        onNotify(
          `Added ${res.router.name} to MikroTik Pool (${
            res.router.connectionMode === 'wireguard'
              ? `WireGuard ${res.router.wireguardTunnelIp}`
              : `Direct ${res.router.host}:${res.router.apiPort}`
          }).`
        );
        if (res.wireguardScript && res.router.connectionMode === 'wireguard') {
          setWgModal({
            routerName: res.router.name,
            tunnelIp: res.router.wireguardTunnelIp || res.router.host,
            vpsEndpoint: res.router.wireguardVpsEndpoint || wgEndpoint,
            vpsPublicKey: res.router.wireguardVpsPublicKey || '',
            script: res.wireguardScript,
          });
        }
      }

      setFormOpen(false);
      setEditingRouterId(null);
      onRefresh();
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Failed to save MikroTik router.');
    } finally {
      setSaving(false);
    }
  }

  async function handleTestRouter(rt: MikrotikRouter) {
    if (!token) {
      onNotify('Sign in to run RouterOS API test and PPPoE profile sync.');
      onOpenAuth?.();
      return;
    }
    setTestingId(rt.id);
    try {
      const res = await ispApi.testRouter(token, rt.id);
      onNotify(
        `${res.router.name}: ${res.router.status} · ROS v${res.router.rosVersion} · CPU ${res.router.cpuLoad}% · ${res.pppoeProfiles.length} PPPoE profiles synced.`
      );
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Router API test failed.');
    } finally {
      setTestingId(null);
    }
  }

  async function handleOpenWireguardScript(rt: MikrotikRouter) {
    if (!token) {
      onNotify('Sign in to fetch the RouterOS v7 WireGuard script.');
      onOpenAuth?.();
      return;
    }
    setLoadingScriptId(rt.id);
    try {
      const res = await ispApi.getRouterWireguardScript(token, rt.id);
      setWgModal({
        routerName: res.routerName,
        tunnelIp: res.tunnelIp,
        vpsEndpoint: res.vpsEndpoint,
        vpsPublicKey: res.vpsPublicKey,
        script: res.script,
      });
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to generate WireGuard script.');
    } finally {
      setLoadingScriptId(null);
    }
  }

  async function handleDeleteRouter(rt: MikrotikRouter) {
    if (!token) {
      onOpenAuth?.();
      return;
    }
    setDeletingId(rt.id);
    try {
      const res = await ispApi.deleteRouter(token, rt.id);
      onNotify(
        `Removed ${rt.name} from pool.${
          res.reassignedSubscribers > 0
            ? ` Safely reassigned ${res.reassignedSubscribers} subscribers to fallback POP router.`
            : ''
        }`
      );
      setConfirmDeleteId(null);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete router.');
    } finally {
      setDeletingId(null);
    }
  }

  function handleCopyScript() {
    if (!wgModal) return;
    void navigator.clipboard?.writeText(wgModal.script);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 1800);
    onNotify(`Copied RouterOS v7 WireGuard script for ${wgModal.routerName} (${wgModal.tunnelIp}).`);
  }

  const inputCls =
    'mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none';

  return (
    <div className="space-y-6">
      {/* Header & Summary Strip */}
      <div className="noc-card rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-100">
              <RouterIcon className="h-4 w-4 text-cyan-400" />
              <span>Multi-MikroTik Router Pool &amp; Auto-Provisioning</span>
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Map unlimited Core and POP MikroTik routers via Direct Public IP or WireGuard VPN tunnels (10.99.0.x) for automatic POP-zone subscriber routing.
            </p>
          </div>
          {canMutate && (
            <button
              type="button"
              onClick={openAddForm}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add MikroTik Router</span>
            </button>
          )}
        </div>

        {/* KPI Bar */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5">
            <div className="text-[11px] font-medium text-slate-400">Pool Routers Online</div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-100 tabular-nums">
              <span className="text-emerald-400">{stats.online}</span>
              <span className="text-slate-500"> / {routers.length}</span>
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5">
            <div className="text-[11px] font-medium text-slate-400">WireGuard VPN Tunnels</div>
            <div className="mt-1 font-mono text-xl font-bold text-cyan-400 tabular-nums">
              {stats.wgCount}
              <span className="ml-1.5 text-xs font-normal text-slate-400">NAT / Private</span>
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5">
            <div className="text-[11px] font-medium text-slate-400">Active PPPoE Sessions</div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-100 tabular-nums">
              {stats.totalSessions.toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5">
            <div className="text-[11px] font-medium text-slate-400">Synced PPPoE Profiles</div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-100 tabular-nums">
              {stats.totalProfiles}
              <span className="ml-1.5 text-xs font-normal text-slate-400">Active Tiers</span>
            </div>
          </div>
        </div>

        {/* Filter Toolbar */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <select
              value={popFilter}
              onChange={(e) => setPopFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-1.5 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="ALL">All POP Zones ({routers.length} routers)</option>
              {popStations.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name} ({p.code})
                </option>
              ))}
            </select>

            <div className="inline-flex rounded-lg border border-slate-800 bg-[#090d16] p-0.5 text-xs">
              {(
                [
                  { id: 'ALL', label: 'All Modes' },
                  { id: 'direct', label: 'Direct Public IP' },
                  { id: 'wireguard', label: 'WireGuard VPN' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setModeFilter(tab.id)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                    modeFilter === tab.id
                      ? 'bg-slate-800 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="font-mono text-[11px] text-slate-400">
            Showing {filteredRouters.length} of {routers.length} pooled routers
          </div>
        </div>

        {/* Real-Time Optical Power Degradation Alert Bar & Threshold Controls */}
        <div className="mt-4">
          <OpticalThresholdSettingsBar
            scope="router"
            criticalCount={opticalSummary.critical}
            warningCount={opticalSummary.warning}
            nominalCount={opticalSummary.nominal}
            thresholds={opticalThresholds}
            onUpdateThresholds={updateOpticalThresholds}
            onResetThresholds={resetOpticalThresholds}
            showOnlyAlerts={onlyOpticalAlerts}
            onToggleOnlyAlerts={() => setOnlyOpticalAlerts((v) => !v)}
            liveEnabled={liveOpticalEnabled}
            onToggleLive={() => setLiveOpticalEnabled((v) => !v)}
            polling={pollingOptical}
            onPollNow={() => void pollOpticalTelemetry()}
            lastSampleAt={opticalSampleAt}
          />
        </div>
      </div>

      {/* Add / Edit MikroTik Router Form */}
      {formOpen && canMutate && (
        <form onSubmit={handleSaveRouter} className="noc-card rounded-xl p-6 space-y-5">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-100">
                {editingRouterId ? `Edit MikroTik Router — ${editingRouter?.name || ''}` : 'Connect New MikroTik Router to Pool'}
              </h3>
              <p className="text-xs text-slate-400">
                Choose Direct Public IP for routers with reachable public IPs, or WireGuard VPN Tunnel for routers behind CGNAT / private uplinks.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingRouterId(null);
              }}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          {/* Connection Mode Selector */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <button
              type="button"
              onClick={() => setConnectionMode('direct')}
              className={`flex items-start gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                connectionMode === 'direct'
                  ? 'border-cyan-500/70 bg-cyan-500/10'
                  : 'border-slate-800 bg-[#090f1d] hover:border-slate-700'
              }`}
            >
              <Globe className={`mt-0.5 h-4 w-4 shrink-0 ${connectionMode === 'direct' ? 'text-cyan-400' : 'text-slate-500'}`} />
              <div>
                <div className="text-xs font-bold text-slate-100">Direct Public IP (RouterOS API)</div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Connect directly over RouterOS API/REST using a static public IP and API port (8728/8729).
                </div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => setConnectionMode('wireguard')}
              className={`flex items-start gap-3 rounded-lg border p-3.5 text-left transition-colors ${
                connectionMode === 'wireguard'
                  ? 'border-emerald-500/70 bg-emerald-500/10'
                  : 'border-slate-800 bg-[#090f1d] hover:border-slate-700'
              }`}
            >
              <Shield className={`mt-0.5 h-4 w-4 shrink-0 ${connectionMode === 'wireguard' ? 'text-emerald-400' : 'text-slate-500'}`} />
              <div>
                <div className="text-xs font-bold text-slate-100">WireGuard VPN Tunnel (Behind NAT / Private IP)</div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Auto-assigns unique tunnel IP (<span className="font-mono text-emerald-300">{editingRouter?.wireguardTunnelIp || nextWgPreview}</span>) &amp; generates a 1-click RouterOS v7 script.
                </div>
              </div>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300">Router Name</label>
              <input
                type="text"
                required
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Mirpur-POP-01"
                className={inputCls}
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300">Assigned POP Zone</label>
              <select
                value={popId}
                onChange={(e) => {
                  const nextPopId = e.target.value;
                  setPopId(nextPopId);
                  const found = popStations.find((p) => p.id === nextPopId);
                  if (found) setZone(found.name);
                }}
                className={inputCls}
              >
                <option value="">Custom Zone (unlinked)</option>
                {popStations.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300">Zone Label &amp; Role</label>
              <div className="mt-1 grid grid-cols-2 gap-2">
                <input
                  type="text"
                  value={zone}
                  onChange={(e) => setZone(e.target.value)}
                  placeholder="Uttara POP-02"
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
                <select
                  value={routerRole}
                  onChange={(e) => setRouterRole(e.target.value as NonNullable<MikrotikRouter['routerRole']>)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                >
                  <option value="PPPoE NAS">PPPoE NAS</option>
                  <option value="Core BGP">Core BGP</option>
                  <option value="Failover NAS">Failover NAS</option>
                </select>
              </div>
            </div>
          </div>

          {connectionMode === 'direct' ? (
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-800 bg-[#090f1d] p-4 sm:grid-cols-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300">Public IP / Hostname</label>
                <input
                  type="text"
                  required
                  value={host}
                  onChange={(e) => setHost(e.target.value)}
                  placeholder="103.145.120.25"
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300">API Port (8728 / 8729)</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={65535}
                  value={apiPort}
                  onChange={(e) => setApiPort(e.target.value)}
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300">REST Port / SSL</label>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    max={65535}
                    value={restPort}
                    onChange={(e) => setRestPort(e.target.value)}
                    className="w-20 rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                  />
                  <label className="flex items-center gap-1.5 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={useSsl}
                      onChange={(e) => {
                        setUseSsl(e.target.checked);
                        setRestPort(e.target.checked ? '443' : '80');
                      }}
                      className="rounded border-slate-700 bg-[#090d16]"
                    />
                    <span>HTTPS</span>
                  </label>
                </div>
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-emerald-500/30 bg-emerald-950/15 p-4 sm:grid-cols-4">
              <div>
                <label className="block text-xs font-semibold text-emerald-300">Auto-Assigned Tunnel IP</label>
                <input
                  type="text"
                  readOnly
                  value={editingRouter?.wireguardTunnelIp || nextWgPreview}
                  className="mt-1 w-full rounded-lg border border-emerald-500/40 bg-[#090d16] px-3 py-2 font-mono text-xs font-bold text-emerald-300 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300">VPS WireGuard Endpoint</label>
                <input
                  type="text"
                  value={wgEndpoint}
                  onChange={(e) => setWgEndpoint(e.target.value)}
                  placeholder="vpn.alobd.com:51820"
                  className={`${inputCls} font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300">WG Listen / API Port</label>
                <div className="mt-1 grid grid-cols-2 gap-2">
                  <input
                    type="number"
                    min={1024}
                    max={65535}
                    value={wgListenPort}
                    onChange={(e) => setWgListenPort(e.target.value)}
                    title="WireGuard UDP Listen Port"
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    max={65535}
                    value={apiPort}
                    onChange={(e) => setApiPort(e.target.value)}
                    title="RouterOS API Port"
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300">RouterOS API Username</label>
              <input
                type="text"
                required
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="noc_api"
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300">
                API Password {editingRouter?.hasPassword ? '(blank = keep saved)' : ''}
              </label>
              <input
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder={editingRouter?.hasPassword ? '•••••••• (unchanged)' : 'Enter API password'}
                className={`${inputCls} font-mono`}
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300">Hardware Model</label>
              <input
                type="text"
                value={model}
                onChange={(e) => setModel(e.target.value)}
                placeholder="MikroTik CCR2004-16G-2S+"
                className={inputCls}
              />
            </div>
          </div>

          {formError && <div className="text-xs font-medium text-rose-400">{formError}</div>}

          <div className="flex justify-end gap-2.5 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingRouterId(null);
              }}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-cyan-600 px-5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60"
            >
              {saving
                ? 'Saving Router...'
                : editingRouterId
                  ? 'Save Router Configuration'
                  : connectionMode === 'wireguard'
                    ? 'Add Router & Generate WireGuard Script'
                    : 'Add & Test MikroTik Router'}
            </button>
          </div>
        </form>
      )}

      {/* Router Pool Grid */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
        {filteredRouters.map((rt) => {
          const isWg = rt.connectionMode === 'wireguard';
          const isOnline = rt.status === 'Connected';
          const boundSubsCount = subscribers.filter((s) => s.mikrotikId === rt.id).length;
          const profiles = rt.pppoeProfiles || [];
          const opticalBundle = opticalSummary.byId[rt.id];
          const opticalSeverity = opticalBundle?.evaluation.severity || 'nominal';
          const opticalAckedAt = opticalAckedMap[`router:${rt.id}`];
          const cardAlertBorder =
            opticalSeverity === 'critical' && !opticalAckedAt
              ? 'border border-rose-500/50'
              : opticalSeverity === 'warning' && !opticalAckedAt
                ? 'border border-amber-500/45'
                : '';

          return (
            <div key={rt.id} className={`noc-card flex flex-col justify-between rounded-xl p-5 ${cardAlertBorder}`}>
              <div>
                {/* Card Header */}
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-3.5">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <RouterIcon className={`h-4 w-4 shrink-0 ${isWg ? 'text-emerald-400' : 'text-cyan-400'}`} />
                      <h3 className="truncate font-display text-sm font-bold text-slate-100">
                        {rt.name}
                      </h3>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] text-slate-400">
                      <span>{rt.model}</span>
                      <span>·</span>
                      <span className="text-slate-300">{rt.routerRole || 'PPPoE NAS'}</span>
                      <span>·</span>
                      <span className="text-cyan-300">
                        {(rt.popId && popNameById.get(rt.popId)) || rt.zone}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    {isOnline ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                        <Wifi className="h-3.5 w-3.5" />
                        <span>Online</span>
                      </span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-400">
                        <WifiOff className="h-3.5 w-3.5" />
                        <span>Offline / Staged</span>
                      </span>
                    )}
                  </div>
                </div>

                {/* Endpoint & Mode Strip */}
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#090f1d] px-3 py-2 text-xs">
                  <div className="flex items-center gap-2 font-mono text-slate-200 tabular-nums">
                    {isWg ? (
                      <Shield className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <Globe className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                    )}
                    <span>
                      {isWg ? `WireGuard Tunnel · ${rt.wireguardTunnelIp || rt.host}` : `Direct API · ${rt.host}`}
                      :{rt.apiPort}
                    </span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-400">
                    user: <span className="text-slate-200">{rt.username}</span>
                    {rt.hasPassword ? ' · key saved' : ''}
                  </div>
                </div>

                {/* Telemetry Row */}
                <div className="mt-3 grid grid-cols-4 gap-2 text-center">
                  <div className="rounded-lg border border-slate-800/80 bg-[#090d16] px-2 py-2">
                    <div className="text-[10px] text-slate-500">RouterOS</div>
                    <div className="mt-0.5 font-mono text-xs font-bold text-slate-100 tabular-nums">
                      v{rt.rosVersion || '7.15'}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800/80 bg-[#090d16] px-2 py-2">
                    <div className="text-[10px] text-slate-500">CPU Load</div>
                    <div
                      className={`mt-0.5 font-mono text-xs font-bold tabular-nums ${
                        rt.cpuLoad >= 75
                          ? 'text-rose-400'
                          : rt.cpuLoad >= 55
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                      }`}
                    >
                      {rt.cpuLoad}%
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800/80 bg-[#090d16] px-2 py-2">
                    <div className="text-[10px] text-slate-500">Active PPPoE</div>
                    <div className="mt-0.5 font-mono text-xs font-bold text-cyan-300 tabular-nums">
                      {rt.activePppoeSessions}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800/80 bg-[#090d16] px-2 py-2">
                    <div className="text-[10px] text-slate-500">CRM Clients</div>
                    <div className="mt-0.5 font-mono text-xs font-bold text-slate-200 tabular-nums">
                      {boundSubsCount}
                    </div>
                  </div>
                </div>

                {/* Real-Time SFP Optical Power Threshold Alert Strip */}
                {opticalBundle && (
                  <div className="mt-3">
                    <OpticalPowerCardAlert
                      mode="router"
                      optical={opticalBundle.optical}
                      evaluation={opticalBundle.evaluation}
                      acknowledgedAt={opticalAckedAt}
                      onToggleAcknowledge={() => toggleOpticalAcknowledge(`router:${rt.id}`)}
                    />
                  </div>
                )}

                {/* Synced PPPoE Profiles */}
                <div className="mt-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                    <Layers className="h-3 w-3 text-slate-500" />
                    <span>Synced PPPoE Profiles ({profiles.length})</span>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {profiles.length > 0 ? (
                      profiles.map((prof) => (
                        <span
                          key={prof}
                          className="rounded border border-slate-800 bg-[#090f1d] px-2 py-0.5 font-mono text-[10px] text-slate-300"
                        >
                          {prof}
                        </span>
                      ))
                    ) : (
                      <span className="text-[11px] text-slate-500">
                        Click &ldquo;Test API &amp; Sync Profiles&rdquo; to pull PPPoE profiles from RouterOS.
                      </span>
                    )}
                  </div>
                </div>
              </div>

              {/* Card Action Footer */}
              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleTestRouter(rt)}
                    disabled={testingId === rt.id}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-60 whitespace-nowrap"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${testingId === rt.id ? 'animate-spin' : ''}`} />
                    <span>{testingId === rt.id ? 'Syncing...' : 'Test API & Sync Profiles'}</span>
                  </button>

                  {isWg && (
                    <button
                      type="button"
                      onClick={() => void handleOpenWireguardScript(rt)}
                      disabled={loadingScriptId === rt.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-60 whitespace-nowrap"
                    >
                      <Terminal className="h-3.5 w-3.5" />
                      <span>{loadingScriptId === rt.id ? 'Loading...' : 'RouterOS v7 Script'}</span>
                    </button>
                  )}
                </div>

                {canMutate && (
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditForm(rt)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>

                    {confirmDeleteId === rt.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => void handleDeleteRouter(rt)}
                          disabled={deletingId === rt.id}
                          className="rounded-lg bg-rose-600 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-60"
                        >
                          {deletingId === rt.id ? '...' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg border border-slate-700 px-2 py-1.5 text-xs text-slate-400 hover:text-white"
                        >
                          Cancel
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(rt.id)}
                        disabled={routers.length <= 1}
                        title={routers.length <= 1 ? 'Cannot delete the last router' : 'Remove router from pool'}
                        className="rounded-lg border border-slate-700 bg-slate-800/70 p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-400 disabled:opacity-40"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* RouterOS v7 WireGuard Script Modal */}
      {wgModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="noc-card max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-xl text-slate-100">
            <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
              <div>
                <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
                  <Terminal className="h-4 w-4 text-emerald-400" />
                  <span>RouterOS v7 WireGuard Auto-Link Script — {wgModal.routerName}</span>
                </h3>
                <p className="mt-0.5 font-mono text-[11px] text-slate-400">
                  Tunnel IP: <span className="text-emerald-300">{wgModal.tunnelIp}/24</span> · VPS Hub:{' '}
                  <span className="text-cyan-300">{wgModal.vpsEndpoint}</span>
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWgModal(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#090f1d] px-3.5 py-2.5 text-xs">
                <div className="flex items-center gap-2 text-slate-300">
                  <Lock className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span>
                    Paste into WinBox &rarr; <span className="font-mono text-cyan-300">New Terminal</span> on any RouterOS v7 device behind NAT. Replace{' '}
                    <span className="font-mono text-amber-300">&lt;SET_STRONG_API_PASSWORD&gt;</span> with your API password.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
                >
                  {copiedScript ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedScript ? 'Copied Script' : 'Copy RouterOS v7 Script'}</span>
                </button>
              </div>

              <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-[#060a13] p-4 font-mono text-[11px] leading-relaxed text-emerald-200">
                {wgModal.script}
              </pre>

              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                  <span>API port restricted to VPS WireGuard Hub (10.99.0.1/32) only</span>
                </span>
                <button
                  type="button"
                  onClick={() => setWgModal(null)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-1.5 text-xs font-semibold text-slate-200 hover:text-white"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Unused icon references kept clean: Cpu, Server */}
      <span className="hidden" aria-hidden="true">
        <Cpu />
        <Server />
      </span>
    </div>
  );
};

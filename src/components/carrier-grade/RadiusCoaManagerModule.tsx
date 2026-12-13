import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  Download,
  FileCode2,
  Gauge,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Terminal,
  Zap,
} from 'lucide-react';
import { ispApi } from '../../api/client';
import type { CoaPresetKey, RadiusCoaOverviewPayload } from './types';

interface RadiusCoaManagerModuleProps {
  token: string;
  onToast?: (msg: string) => void;
}

type CoaTab = 'turbo-boost' | 'walled-garden' | 'bng-scripts';

function downloadText(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const RadiusCoaManagerModule: React.FC<RadiusCoaManagerModuleProps> = ({
  token,
  onToast,
}) => {
  const [activeTab, setActiveTab] = useState<CoaTab>('turbo-boost');
  const [overview, setOverview] = useState<RadiusCoaOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Boost trigger form
  const [selectedSubId, setSelectedSubId] = useState('');
  const [presetKey, setPresetKey] = useState<CoaPresetKey>('gaming-2x-2h');
  const [customMultiplier, setCustomMultiplier] = useState('2');
  const [customDuration, setCustomDuration] = useState('120');
  const [subSearch, setSubSearch] = useState('');

  // Walled-garden config draft
  const [poolName, setPoolName] = useState('EXPIRED_POOL');
  const [poolCidr, setPoolCidr] = useState('100.64.250.0/23');
  const [addressListName, setAddressListName] = useState('WALLED_GARDEN_EXPIRED');
  const [portalDomain, setPortalDomain] = useState('pay.alofiber.com.bd');
  const [portalIp, setPortalIp] = useState('103.118.42.50');
  const [graceRate, setGraceRate] = useState('512k/512k');
  const [autoRestore, setAutoRestore] = useState(true);
  const [scriptVendor, setScriptVendor] = useState<'mikrotik' | 'juniper'>('mikrotik');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      const data = await ispApi.getRadiusCoaOverview(token);
      setOverview(data);
      if (!selectedSubId && data.subscribers[0]) {
        setSelectedSubId(data.subscribers[0].subscriberId);
      }
      setPoolName(data.walledGardenConfig.poolName);
      setPoolCidr(data.walledGardenConfig.poolCidr);
      setAddressListName(data.walledGardenConfig.addressListName);
      setPortalDomain(data.walledGardenConfig.portalRedirectDomain);
      setPortalIp(data.walledGardenConfig.portalServerIp);
      setGraceRate(data.walledGardenConfig.graceRateLimit);
      setAutoRestore(data.walledGardenConfig.autoCoaRestoreOnPayment);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load RADIUS CoA control panel.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleSendBoost = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedSubId) return;
    setBusyKey('send-boost');
    try {
      const res = await ispApi.triggerCoaTurboBoost(token, {
        subscriberId: selectedSubId,
        presetKey,
        multiplier: presetKey === 'custom-multiplier' ? Number(customMultiplier) : undefined,
        durationMinutes: presetKey === 'custom-multiplier' ? Number(customDuration) : undefined,
      });
      setOverview(res.overview);
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Failed to transmit RFC 5176 CoA-Request.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleRevertBoost = async (boostId: string) => {
    setBusyKey(`revert-${boostId}`);
    try {
      const res = await ispApi.revertCoaTurboBoost(token, boostId);
      setOverview(res.overview);
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Failed to revert CoA speed boost.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleWalledGardenAction = async (subscriberId: string, action: 'apply' | 'restore') => {
    setBusyKey(`wg-${subscriberId}`);
    try {
      const res = await ispApi.applyWalledGardenCoa(token, subscriberId, action);
      setOverview(res.overview);
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Walled-Garden CoA update failed.');
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveWgConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('save-wg');
    try {
      const res = await ispApi.updateWalledGardenCoaConfig(token, {
        poolName,
        poolCidr,
        addressListName,
        portalRedirectDomain: portalDomain,
        portalServerIp: portalIp,
        graceRateLimit: graceRate,
        autoCoaRestoreOnPayment: autoRestore,
      });
      setOverview(res.overview);
      onToast?.(res.message);
    } catch (err) {
      onToast?.(err instanceof Error ? err.message : 'Unable to save Walled-Garden settings.');
    } finally {
      setBusyKey(null);
    }
  };

  const filteredSubs = useMemo(() => {
    const q = subSearch.trim().toLowerCase();
    return (overview?.subscribers || []).filter((s) => {
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        s.userId.toLowerCase().includes(q) ||
        s.pppoeUsername.toLowerCase().includes(q)
      );
    });
  }, [overview?.subscribers, subSearch]);

  const generatedScripts = useMemo(() => {
    const gateways = overview?.walledGardenConfig.whitelistedGateways || [
      'checkout.pay.bka.sh',
      'bka.sh',
      'api.mynagad.com',
      'securepay.sslcommerz.com',
      portalDomain,
    ];
    const mikrotikScript = `# MikroTik RouterOS v7 — RFC 5176 RADIUS CoA + Smart Expired Walled-Garden
# 1. Enable RADIUS Incoming CoA (UDP Port 3799) without dropping PPPoE sessions
/radius incoming set accept=yes port=3799

# 2. Define Restricted EXPIRED_POOL & Payment Gateway Whitelist (bKash / Nagad / SSLCommerz)
/ip pool add name="${poolName}" ranges=${poolCidr.replace('/23', '').replace('.0', '.10')}-${poolCidr.replace('/23', '').replace('.0', '.250')}
/ip firewall address-list
${gateways.map((gw) => `add list=PAYMENT_WHITELIST address="${gw}" comment="MFS / Billing Portal"`).join('\n')}
add list=PAYMENT_WHITELIST address=${portalIp} comment="Billing Portal IP"

# 3. Allow DNS + Payment Gateways for ${addressListName}; redirect HTTP to Self-Pay Portal
/ip firewall filter
add chain=forward src-address-list="${addressListName}" protocol=udp dst-port=53 action=accept comment="Allow DNS for Expired Pool"
add chain=forward src-address-list="${addressListName}" dst-address-list=PAYMENT_WHITELIST action=accept comment="Allow bKash/Nagad/SSLCommerz"
add chain=forward src-address-list="${addressListName}" action=drop comment="Block Non-Payment Internet for Expired Users"

/ip firewall nat
add chain=dstnat src-address-list="${addressListName}" dst-address-list=!PAYMENT_WHITELIST protocol=tcp dst-port=80 action=dst-nat to-addresses=${portalIp} to-ports=8080 comment="Redirect Expired Users to ${portalDomain}"

# 4. Instant CoA Restore Command (Executed Automatically on bKash/Nagad Webhook):
# echo "User-Name=<pppoe_user>,Mikrotik-Address-List=ACTIVE_POOL,Mikrotik-Rate-Limit=50M/50M" | radclient -x <NAS_IP>:3799 coa <RADIUS_SECRET>`;

    const juniperScript = `# Juniper MX / BNG — Dynamic CoA (RFC 5176) & Walled-Garden Redirect Profile
set access radius-server 103.118.42.5 dynamic-request-port 3799
set access address-assignment pool ${poolName} family inet network ${poolCidr}

set firewall family inet filter WALLED-GARDEN-IN term allow-dns from protocol udp
set firewall family inet filter WALLED-GARDEN-IN term allow-dns from destination-port 53
set firewall family inet filter WALLED-GARDEN-IN term allow-dns then accept

set firewall family inet filter WALLED-GARDEN-IN term allow-billing from destination-address ${portalIp}/32
set firewall family inet filter WALLED-GARDEN-IN term allow-billing then accept

# Whitelisted Payment Gateways: ${gateways.join(', ')}
set firewall family inet filter WALLED-GARDEN-IN term redirect-http from protocol tcp
set firewall family inet filter WALLED-GARDEN-IN term redirect-http from destination-port 80
set firewall family inet filter WALLED-GARDEN-IN term redirect-http then routing-instance WALLED-PORTAL-RI
set firewall family inet filter WALLED-GARDEN-IN term drop-rest then discard`;

    return { mikrotikScript, juniperScript };
  }, [
    overview?.walledGardenConfig.whitelistedGateways,
    poolName,
    poolCidr,
    addressListName,
    portalDomain,
    portalIp,
  ]);

  const copyText = (id: string, text: string) => {
    void navigator.clipboard.writeText(text);
    setCopiedId(id);
    window.setTimeout(() => setCopiedId(null), 1800);
    onToast?.('Copied BNG / RouterOS configuration to clipboard.');
  };

  if (loading && !overview) {
    return (
      <div className="space-y-4">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[1, 2, 3, 4].map((i) => (
            <div key={i} className="h-24 animate-pulse rounded-xl border border-slate-800 bg-slate-900/60" />
          ))}
        </div>
        <div className="h-72 animate-pulse rounded-xl border border-slate-800 bg-slate-900/60" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-5 text-xs text-rose-200 flex items-center justify-between">
        <span>{loadError}</span>
        <button
          type="button"
          onClick={() => void loadData()}
          className="rounded-lg border border-rose-500/40 px-3 py-1.5 font-semibold"
        >
          Retry
        </button>
      </div>
    );
  }

  const summary = overview!.summary;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <h1 className="font-display text-lg font-bold text-white">
            RADIUS CoA (RFC 5176) — Dynamic Turbo Boost &amp; Walled-Garden
          </h1>
          <p className="mt-0.5 text-xs text-slate-400">
            Modify live PPPoE bandwidth profiles and expired billing redirects via UDP 3799 CoA-Request without disconnecting active subscribers
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800 whitespace-nowrap"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh CoA Telemetry
        </button>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="noc-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Active Turbo Boosts</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {summary.activeBoostsCount}
          </div>
          <div className="mt-1 text-xs text-slate-400">Zero PPPoE session drops</div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-xs text-slate-400">In Expired Walled-Garden</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            {summary.walledGardenCount}
          </div>
          <div className="mt-1 text-xs text-slate-400">Pool: {poolName} · bKash/Nagad open</div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-xs text-slate-400">CoA-ACK Success Rate</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {summary.coaAckRatePct}%
          </div>
          <div className="mt-1 text-xs text-slate-400 font-mono tabular-nums">
            Avg RTT {summary.avgCoaRttMs} ms (UDP 3799)
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-xs text-slate-400">CoA Packets Dispatched (24h)</div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {summary.totalCoaPackets24h}
          </div>
          <div className="mt-1 text-xs text-slate-400">Auto-restore on payment active</div>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#090d16] p-1 w-fit">
        {(
          [
            { id: 'turbo-boost', label: 'On-Demand Turbo Boost & CoA Log', icon: Zap },
            { id: 'walled-garden', label: 'Smart Expired Walled-Garden', icon: ShieldAlert },
            { id: 'bng-scripts', label: 'MikroTik / BNG Script Generator', icon: FileCode2 },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={`inline-flex items-center gap-1.5 rounded-md px-3.5 py-2 text-xs font-semibold whitespace-nowrap transition ${
                active ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Icon className={`h-3.5 w-3.5 ${active ? 'text-cyan-400' : 'text-slate-500'}`} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: DYNAMIC TURBO BOOST & COA LOG */}
      {activeTab === 'turbo-boost' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Boost Form */}
          <form
            onSubmit={handleSendBoost}
            className="noc-card rounded-xl p-5 lg:col-span-5 space-y-4"
          >
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3 text-sm font-semibold text-white">
              <Gauge className="h-4 w-4 text-cyan-400" />
              <span>Dispatch RFC 5176 Speed Boost</span>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-400">Active PPPoE Subscriber</label>
              <select
                value={selectedSubId}
                onChange={(e) => setSelectedSubId(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              >
                {overview!.subscribers.map((s) => (
                  <option key={s.subscriberId} value={s.subscriberId}>
                    {s.userId} — {s.fullName} ({s.baseSpeedMbps} Mbps · {s.pppoeUsername})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs text-slate-400">Dynamic Speed Multiplier Rule</label>
              <div className="space-y-2">
                {(
                  [
                    {
                      key: 'gaming-2x-2h' as CoaPresetKey,
                      title: '2x Gaming / Download Boost (2 Hours)',
                      desc: 'Doubles MikroTik-Rate-Limit immediately for 120 minutes',
                    },
                    {
                      key: 'night-owl-2x' as CoaPresetKey,
                      title: 'Night Owl Double Bandwidth (6 Hours)',
                      desc: 'Off-peak 01:00–07:00 2x speed policy via scheduled CoA',
                    },
                    {
                      key: 'download-3x-1h' as CoaPresetKey,
                      title: '3x Burst Download Window (1 Hour)',
                      desc: 'High-speed temporary burst for large OS/game updates',
                    },
                    {
                      key: 'custom-multiplier' as CoaPresetKey,
                      title: 'Custom Multiplier & Duration',
                      desc: 'Specify exact speed multiplier (1.25x–5x) and minutes',
                    },
                  ] as const
                ).map((preset) => (
                  <button
                    key={preset.key}
                    type="button"
                    onClick={() => setPresetKey(preset.key)}
                    className={`w-full text-left rounded-lg border p-3 transition ${
                      presetKey === preset.key
                        ? 'border-cyan-500/60 bg-cyan-500/10'
                        : 'border-slate-800 bg-[#080d18] hover:border-slate-700'
                    }`}
                  >
                    <div className="text-xs font-semibold text-slate-100">{preset.title}</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">{preset.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {presetKey === 'custom-multiplier' && (
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Multiplier (x)</label>
                  <input
                    type="number"
                    step="0.25"
                    min="1.25"
                    max="5"
                    value={customMultiplier}
                    onChange={(e) => setCustomMultiplier(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-slate-400">Duration (mins)</label>
                  <input
                    type="number"
                    min="15"
                    max="1440"
                    value={customDuration}
                    onChange={(e) => setCustomDuration(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-white"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={busyKey === 'send-boost'}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
            >
              <Zap className="h-3.5 w-3.5" />
              <span>
                {busyKey === 'send-boost'
                  ? 'Sending CoA-Request (UDP 3799)...'
                  : 'Execute Live CoA Speed Boost (No Drop)'}
              </span>
            </button>
          </form>

          {/* Active Boosts & Live Packet Log */}
          <div className="space-y-5 lg:col-span-7">
            <div className="noc-card rounded-xl p-5">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <h3 className="text-sm font-semibold text-white">Active Dynamic CoA Boosts</h3>
                <span className="font-mono text-xs text-cyan-300 tabular-nums">
                  {overview!.boosts.filter((b) => b.status === 'Active').length} live
                </span>
              </div>
              <div className="mt-3 space-y-2.5">
                {overview!.boosts.length === 0 ? (
                  <p className="text-xs text-slate-500">No CoA speed boosts have been dispatched yet.</p>
                ) : (
                  overview!.boosts.map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#080d18] p-3 text-xs"
                    >
                      <div>
                        <div className="font-semibold text-slate-100">
                          {b.fullName}{' '}
                          <span className="font-mono text-cyan-300">({b.userId})</span>
                        </div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                          {b.baseSpeedMbps}M → <span className="text-emerald-400 font-semibold">{b.boostedSpeedMbps}M</span>
                          <span className="mx-1.5 text-slate-600">·</span>
                          {b.presetLabel}
                          <span className="mx-1.5 text-slate-600">·</span>
                          NAS {b.nasIp}
                        </div>
                      </div>
                      {b.status === 'Active' ? (
                        <button
                          type="button"
                          disabled={busyKey === `revert-${b.id}`}
                          onClick={() => void handleRevertBoost(b.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20 whitespace-nowrap"
                        >
                          <RotateCcw className="h-3 w-3" />
                          Revert CoA
                        </button>
                      ) : (
                        <span className="font-mono text-[11px] text-slate-500">Reverted</span>
                      )}
                    </div>
                  ))
                )}
              </div>
            </div>

            {/* CoA Packet Inspector */}
            <div className="noc-card rounded-xl p-5">
              <div className="flex items-center gap-2 border-b border-slate-800 pb-3 text-sm font-semibold text-white">
                <Terminal className="h-4 w-4 text-emerald-400" />
                <span>RFC 5176 RADIUS CoA Packet Exchange Log</span>
              </div>
              <div className="mt-3 space-y-2 max-h-64 overflow-y-auto font-mono text-[11px]">
                {overview!.packetLogs.map((log) => (
                  <div
                    key={log.id}
                    className="rounded-lg border border-slate-800/80 bg-[#060a12] px-3 py-2"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-emerald-400 font-semibold">
                        {log.packetType} · {log.userId} ({log.pppoeUsername})
                      </span>
                      <span className="text-slate-400 tabular-nums">
                        NAS {log.nasIp} · {log.rttMs} ms · {new Date(log.timestamp).toLocaleTimeString()}
                      </span>
                    </div>
                    <div className="mt-1 text-slate-300">{log.avpSummary}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SMART EXPIRED WALLED-GARDEN */}
      {activeTab === 'walled-garden' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form
            onSubmit={handleSaveWgConfig}
            className="noc-card rounded-xl p-5 lg:col-span-4 space-y-3.5"
          >
            <h3 className="text-sm font-semibold text-white border-b border-slate-800 pb-3">
              EXPIRED_POOL &amp; Payment Whitelist
            </h3>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Restricted IP Pool Name</label>
              <input
                type="text"
                value={poolName}
                onChange={(e) => setPoolName(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Pool CIDR Block</label>
              <input
                type="text"
                value={poolCidr}
                onChange={(e) => setPoolCidr(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Firewall Address-List</label>
              <input
                type="text"
                value={addressListName}
                onChange={(e) => setAddressListName(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="mb-1 block text-xs text-slate-400">Portal Redirect Domain</label>
                <input
                  type="text"
                  value={portalDomain}
                  onChange={(e) => setPortalDomain(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 font-mono text-xs text-white"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-400">Portal Server IP</label>
                <input
                  type="text"
                  value={portalIp}
                  onChange={(e) => setPortalIp(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 font-mono text-xs text-white"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-400">Walled-Garden Grace Speed</label>
              <input
                type="text"
                value={graceRate}
                onChange={(e) => setGraceRate(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-white"
              />
            </div>
            <label className="flex items-center gap-2 text-xs text-slate-300 cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={autoRestore}
                onChange={(e) => setAutoRestore(e.target.checked)}
                className="rounded border-slate-600 bg-slate-900 text-cyan-500"
              />
              <span>Instant CoA Speed Restore on bKash / Nagad / SSLCommerz Webhook</span>
            </label>
            <button
              type="submit"
              disabled={busyKey === 'save-wg'}
              className="w-full rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
            >
              {busyKey === 'save-wg' ? 'Saving Policy...' : 'Save Walled-Garden Parameters'}
            </button>
          </form>

          <div className="noc-card rounded-xl p-5 lg:col-span-8 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-white">
                  Live Subscriber Walled-Garden &amp; Instant Payment CoA Restore
                </h3>
                <p className="text-xs text-slate-400">
                  Move overdue users into {poolName} (only payment gateways allowed) or verify payment to restore full speed via CoA
                </p>
              </div>
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
                <input
                  type="text"
                  value={subSearch}
                  onChange={(e) => setSubSearch(e.target.value)}
                  placeholder="Search user or PPPoE..."
                  className="rounded-lg border border-slate-700 bg-[#080d18] pl-8 pr-3 py-1.5 text-xs text-white"
                />
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 font-mono text-[10px] text-slate-500">
                    <th className="py-2 pr-3">Subscriber &amp; PPPoE</th>
                    <th className="py-2 px-2">Active IP &amp; NAS</th>
                    <th className="py-2 px-2 text-right">Due (৳)</th>
                    <th className="py-2 px-2">Access State</th>
                    <th className="py-2 pl-2 text-right">Live CoA Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredSubs.slice(0, 14).map((s) => (
                    <tr key={s.subscriberId} className="hover:bg-slate-800/30">
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-100">
                          {s.fullName} <span className="font-mono text-cyan-300">({s.userId})</span>
                        </div>
                        <div className="font-mono text-[11px] text-slate-400">{s.pppoeUsername}</div>
                      </td>
                      <td className="py-2.5 px-2 font-mono text-[11px] tabular-nums">
                        <div className="text-slate-200">{s.liveIp}</div>
                        <div className="text-slate-500">{s.nasName}</div>
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono tabular-nums text-amber-300">
                        ৳{s.dueAmount.toLocaleString()}
                      </td>
                      <td className="py-2.5 px-2 text-xs">
                        {s.inWalledGarden ? (
                          <span className="font-semibold text-amber-300">EXPIRED_POOL (512k)</span>
                        ) : (
                          <span className="font-semibold text-emerald-400">
                            Full Speed ({s.effectiveSpeedMbps}M)
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 pl-2 text-right">
                        {s.inWalledGarden ? (
                          <button
                            type="button"
                            disabled={busyKey === `wg-${s.subscriberId}`}
                            onClick={() => void handleWalledGardenAction(s.subscriberId, 'restore')}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            CoA Restore (Paid)
                          </button>
                        ) : (
                          <button
                            type="button"
                            disabled={busyKey === `wg-${s.subscriberId}`}
                            onClick={() => void handleWalledGardenAction(s.subscriberId, 'apply')}
                            className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20 whitespace-nowrap"
                          >
                            Move to Walled-Garden
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MIKROTIK / JUNIPER BNG SCRIPT GENERATOR */}
      {activeTab === 'bng-scripts' && (
        <div className="noc-card rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#080d18] p-1">
              <button
                type="button"
                onClick={() => setScriptVendor('mikrotik')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                  scriptVendor === 'mikrotik' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                MikroTik RouterOS v7
              </button>
              <button
                type="button"
                onClick={() => setScriptVendor('juniper')}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                  scriptVendor === 'juniper' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-white'
                }`}
              >
                Juniper MX / BNG Junos
              </button>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() =>
                  copyText(
                    scriptVendor,
                    scriptVendor === 'mikrotik'
                      ? generatedScripts.mikrotikScript
                      : generatedScripts.juniperScript
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                {copiedId === scriptVendor ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedId === scriptVendor ? 'Copied' : 'Copy Script'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadText(
                    scriptVendor === 'mikrotik'
                      ? 'mikrotik-coa-walled-garden.rsc'
                      : 'juniper-bng-walled-garden.conf',
                    scriptVendor === 'mikrotik'
                      ? generatedScripts.mikrotikScript
                      : generatedScripts.juniperScript
                  )
                }
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Config</span>
              </button>
            </div>
          </div>

          <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-[#05080f] p-4 font-mono text-xs leading-relaxed text-cyan-100">
            {scriptVendor === 'mikrotik'
              ? generatedScripts.mikrotikScript
              : generatedScripts.juniperScript}
          </pre>
        </div>
      )}
    </div>
  );
};

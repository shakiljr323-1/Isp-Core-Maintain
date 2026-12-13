import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Play,
  Radio,
  RefreshCw,
  ShieldCheck,
  Terminal,
  Zap,
} from 'lucide-react';
import { ispApi } from '../../api/client';
import type {
  ResellerZtpOverviewPayload,
  ZtpPartnerTier,
  ZtpPendingOrder,
  ZtpProvisioningRun,
} from './types';

interface ResellerZtpAutoOnuPanelProps {
  token: string | null;
  onRefreshWorkspace: () => void;
  onNotify: (msg: string) => void;
  onOpenAuth: () => void;
}

const PARTNER_TIERS: ZtpPartnerTier[] = ['MAC Reseller', 'Sub-Reseller', 'MAC User'];

export const ResellerZtpAutoOnuPanel: React.FC<ResellerZtpAutoOnuPanelProps> = ({
  token,
  onRefreshWorkspace,
  onNotify,
  onOpenAuth,
}) => {
  const [overview, setOverview] = useState<ResellerZtpOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [provisioningOnuId, setProvisioningOnuId] = useState<string | null>(null);

  // Selected ONU & order matching state
  const [selectedOnuId, setSelectedOnuId] = useState<string>('');
  const [selectedOrderId, setSelectedOrderId] = useState<string>('');
  const [partnerTier, setPartnerTier] = useState<ZtpPartnerTier>('MAC Reseller');
  const [customerName, setCustomerName] = useState('');
  const [phone, setPhone] = useState('017');
  const [address, setAddress] = useState('');
  const [serviceVlan, setServiceVlan] = useState('2110');
  const [packageId, setPackageId] = useState('');
  const [splitterId, setSplitterId] = useState('');
  const [pppoeHint, setPppoeHint] = useState('');

  // Active live step progression preview
  const [activeRun, setActiveRun] = useState<ZtpProvisioningRun | null>(null);
  const [revealedSteps, setRevealedSteps] = useState<number>(4);

  const loadZtp = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    setLoadError(null);
    try {
      const data = await ispApi.getResellerZtpOverview(token);
      setOverview(data);
      if (data.discoveredOnus[0] && !selectedOnuId) {
        setSelectedOnuId(data.discoveredOnus[0].id);
      }
      if (data.packages[0] && !packageId) {
        setPackageId(data.packages[1]?.id || data.packages[0].id);
      }
      if (data.splitters[0] && !splitterId) {
        setSplitterId(data.splitters[0].id);
      }
      if (data.resellerContext?.assignedVlan) {
        setServiceVlan(String(data.resellerContext.assignedVlan));
      }
      if (data.recentRuns[0] && !activeRun) {
        setActiveRun(data.recentRuns[0]);
        setRevealedSteps(4);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load Reseller ZTP Auto-ONU engine.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadZtp();
  }, [loadZtp]);

  const applyPendingOrder = (order: ZtpPendingOrder) => {
    setSelectedOrderId(order.id);
    setPartnerTier(order.partnerTier);
    setCustomerName(order.customerName);
    setPhone(order.phone);
    setAddress(order.address);
    setPackageId(order.packageId);
    setServiceVlan(String(order.serviceVlan));
    setPppoeHint(order.pppoeHint);
  };

  const handleTierChange = (tier: ZtpPartnerTier) => {
    setPartnerTier(tier);
    const rule = overview?.rules.find((r) => r.partnerTier === tier);
    if (rule) {
      setServiceVlan(String(rule.defaultServiceVlan));
    }
  };

  const handleScanUnconfigured = async () => {
    if (!token) {
      onOpenAuth();
      return;
    }
    setScanning(true);
    try {
      const res = await ispApi.scanUnconfiguredOnus(token);
      onNotify(
        `Auto-Find detected ${res.discovered.serialNumber} (${res.discovered.onuMac}) on ${res.discovered.oltName} ${res.discovered.ponPort}.`
      );
      setSelectedOnuId(res.discovered.id);
      await loadZtp();
      onRefreshWorkspace();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'OLT Auto-Find scan failed.');
    } finally {
      setScanning(false);
    }
  };

  const handleExecuteZtp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onOpenAuth();
      return;
    }
    const targetOnuId = selectedOnuId || overview?.discoveredOnus[0]?.id;
    if (!targetOnuId) {
      onNotify('Scan your OLT PON ports first to detect an unauthenticated ONU.');
      return;
    }
    setProvisioningOnuId(targetOnuId);
    try {
      const res = await ispApi.executeResellerZtpProvision(token, {
        onuId: targetOnuId,
        orderId: selectedOrderId || undefined,
        partnerTier,
        fullName: customerName.trim() || undefined,
        phone: phone.trim() || undefined,
        address: address.trim() || undefined,
        packageId: packageId || undefined,
        splitterId: splitterId || undefined,
        serviceVlan: Number(serviceVlan) || undefined,
        pppoeHint: pppoeHint.trim() || undefined,
      });
      setOverview(res.overview);
      setActiveRun(res.run);
      setRevealedSteps(1);
      [2, 3, 4].forEach((stepCount, idx) => {
        window.setTimeout(() => setRevealedSteps(stepCount), (idx + 1) * 320);
      });
      setSelectedOnuId(res.overview.discoveredOnus[0]?.id || '');
      setSelectedOrderId('');
      setCustomerName('');
      setPppoeHint('');
      onNotify(res.message);
      onRefreshWorkspace();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Zero-Touch ONU provisioning failed.');
    } finally {
      setProvisioningOnuId(null);
    }
  };

  if (!token) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-6 text-center space-y-3">
        <Cpu className="mx-auto h-7 w-7 text-cyan-400" />
        <h3 className="text-sm font-semibold text-white">
          Reseller / Sub-Reseller / MAC Auto-ONU ZTP Engine
        </h3>
        <p className="mx-auto max-w-md text-xs text-slate-400">
          Auto ONU Configure is exclusively reserved for authenticated Reseller, Sub-Reseller, and MAC User accounts. Sign in to your Reseller portal to detect and provision ONUs.
        </p>
        <button
          type="button"
          onClick={onOpenAuth}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
        >
          Sign In as Reseller / MAC User
        </button>
      </div>
    );
  }

  if (loading && !overview) {
    return (
      <div className="space-y-4">
        <div className="h-24 animate-pulse rounded-xl border border-slate-800 bg-slate-900/60" />
        <div className="h-64 animate-pulse rounded-xl border border-slate-800 bg-slate-900/60" />
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-5 text-xs text-rose-200 flex items-center justify-between">
        <span>{loadError}</span>
        <button
          type="button"
          onClick={() => void loadZtp()}
          className="rounded-lg border border-rose-500/40 px-3 py-1.5 font-semibold text-rose-100 hover:bg-rose-500/20"
        >
          Retry
        </button>
      </div>
    );
  }

  const discovered = overview?.discoveredOnus || [];
  const pendingOrders = overview?.pendingOrders || [];
  const rules = overview?.rules || [];
  const recentRuns = overview?.recentRuns || [];

  return (
    <div className="space-y-5">
      {/* Scope & Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div>
          <h3 className="flex items-center gap-2 font-display text-base font-bold text-slate-100">
            <Cpu className="h-4 w-4 text-cyan-400" />
            <span>Zero-Touch Auto-ONU Provisioning (Reseller · Sub-Reseller · MAC Exclusive)</span>
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Scoped strictly to <span className="text-slate-200 font-medium">{overview?.resellerContext.resellerName}</span>
            <span className="mx-1.5 text-slate-600">·</span>
            Zone: {overview?.resellerContext.zone}
            <span className="mx-1.5 text-slate-600">·</span>
            Default Service-VLAN <span className="font-mono text-cyan-300 tabular-nums">{overview?.resellerContext.assignedVlan}</span>
          </p>
        </div>

        <button
          type="button"
          disabled={scanning}
          onClick={() => void handleScanUnconfigured()}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60 whitespace-nowrap"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${scanning ? 'animate-spin' : ''}`} />
          <span>{scanning ? 'Scanning OLT Auto-Find...' : 'Poll Auto-Find Unauthenticated ONUs'}</span>
        </button>
      </div>

      {/* Main Split: Auto-Find Queue + Pending Orders Matcher vs. ZTP Form */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Unauthenticated ONU Auto-Find Queue & Pending Orders */}
        <div className="space-y-5 lg:col-span-6">
          {/* Unauthenticated ONUs */}
          <div className="rounded-xl border border-slate-800 bg-[#090f1d] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-slate-100">
                Unauthenticated ONUs (Auto-Find Queue)
              </h4>
              <span className="font-mono text-[11px] text-cyan-300 tabular-nums">
                {discovered.length} detected
              </span>
            </div>

            {discovered.length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-800 p-4 text-xs text-slate-400">
                No unauthenticated ONUs waiting on your assigned OLT ports. Click &ldquo;Poll Auto-Find Unauthenticated ONUs&rdquo; when a field technician plugs in a new router/ONU.
              </div>
            ) : (
              <div className="space-y-2">
                {discovered.map((onu) => {
                  const selected = (selectedOnuId || discovered[0]?.id) === onu.id;
                  return (
                    <button
                      key={onu.id}
                      type="button"
                      onClick={() => setSelectedOnuId(onu.id)}
                      className={`w-full text-left rounded-lg border p-3 transition ${
                        selected
                          ? 'border-cyan-500/60 bg-cyan-500/10'
                          : 'border-slate-800 bg-[#0d1526] hover:border-slate-700'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-xs">
                        <span className="font-semibold text-white">{onu.serialNumber}</span>
                        <span className="text-emerald-400 tabular-nums">{onu.detectedRxDbm} dBm</span>
                      </div>
                      <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 font-mono">
                        <span>{onu.onuMac}</span>
                        <span>·</span>
                        <span className="text-cyan-300">{onu.oltName} ({onu.ponPort})</span>
                        <span>·</span>
                        <span>{onu.vendorModel}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* Pending Reseller / Sub-Reseller / MAC Subscriber Orders */}
          <div className="rounded-xl border border-slate-800 bg-[#090f1d] p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="text-xs font-semibold text-slate-100">
                Pending Reseller / Sub-Reseller / MAC Orders
              </h4>
              <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                {pendingOrders.length} ready to match
              </span>
            </div>

            {pendingOrders.length === 0 ? (
              <p className="text-xs text-slate-500">
                All queued reseller orders have been provisioned. You can still enter customer details manually on the right.
              </p>
            ) : (
              <div className="space-y-2">
                {pendingOrders.map((ord) => {
                  const active = selectedOrderId === ord.id;
                  return (
                    <div
                      key={ord.id}
                      className={`flex flex-wrap items-center justify-between gap-3 rounded-lg border p-3 ${
                        active
                          ? 'border-emerald-500/50 bg-emerald-500/10'
                          : 'border-slate-800 bg-[#0d1526]'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100">
                          {ord.customerName}{' '}
                          <span className="font-mono text-[11px] text-cyan-300">({ord.orderCode})</span>
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {ord.partnerTier} · VLAN <span className="font-mono tabular-nums">{ord.serviceVlan}</span> · {ord.packageName}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => applyPendingOrder(ord)}
                        className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20 whitespace-nowrap"
                      >
                        {active ? 'Matched' : 'Match Order'}
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>

        {/* Right: ZTP Execution Engine & Step-by-Step Progress Console */}
        <div className="space-y-5 lg:col-span-6">
          <form
            onSubmit={handleExecuteZtp}
            className="rounded-xl border border-slate-800 bg-[#090f1d] p-4 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                <Zap className="h-4 w-4 text-emerald-400" />
                <span>OMCI / TR-069 Zero-Touch Execution</span>
              </div>
              <span className="text-[11px] text-slate-400">Reseller &amp; MAC Accounts Only</span>
            </div>

            {/* Partner Tier Segmented Selector */}
            <div>
              <label className="mb-1.5 block text-[11px] font-medium text-slate-400">
                Provisioning Account Scope
              </label>
              <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-slate-800 bg-[#070b14] p-1">
                {PARTNER_TIERS.map((tier) => (
                  <button
                    key={tier}
                    type="button"
                    onClick={() => handleTierChange(tier)}
                    className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition whitespace-nowrap ${
                      partnerTier === tier
                        ? 'bg-cyan-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tier}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Subscriber / MAC User Name</label>
                <input
                  type="text"
                  required
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="e.g. Tariqul Islam"
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Mobile Number</label>
                <input
                  type="text"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Service-VLAN (OMCI Push)</label>
                <input
                  type="number"
                  min={2}
                  max={4094}
                  value={serviceVlan}
                  onChange={(e) => setServiceVlan(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs tabular-nums text-cyan-300"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Bandwidth Package</label>
                <select
                  value={packageId}
                  onChange={(e) => setPackageId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100"
                >
                  {(overview?.packages || []).map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} ({p.speedMbps} Mbps · ৳{p.monthlyFee})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">Assigned Splitter Box</label>
                <select
                  value={splitterId}
                  onChange={(e) => setSplitterId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100"
                >
                  {(overview?.splitters || []).map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.code} ({sp.usedPorts}/{sp.totalPorts} ports)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] text-slate-400">PPPoE Username Prefix (Auto if blank)</label>
                <input
                  type="text"
                  value={pppoeHint}
                  onChange={(e) => setPppoeHint(e.target.value)}
                  placeholder="res_user1045"
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={Boolean(provisioningOnuId) || discovered.length === 0}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              <span>
                {provisioningOnuId
                  ? 'Executing ZTP Pipeline (OMCI -> RADIUS -> TR-069)...'
                  : 'Run Zero-Touch ONU Provisioning'}
              </span>
            </button>
          </form>

          {/* Live 4-Stage Pipeline Progress Console */}
          <div className="rounded-xl border border-slate-800 bg-[#070b14] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                <Terminal className="h-4 w-4 text-cyan-400" />
                <span>Real-Time ZTP Pipeline Log</span>
              </div>
              {activeRun && (
                <span className="font-mono text-[11px] text-emerald-400 tabular-nums">
                  {activeRun.onuSerial} → {activeRun.userId} · {(activeRun.durationMs / 1000).toFixed(2)}s
                </span>
              )}
            </div>

            {!activeRun ? (
              <p className="text-xs text-slate-500">
                Execute an Auto-ONU activation to stream real-time OMCI, VLAN, RADIUS, and TR-069 WAN logs.
              </p>
            ) : (
              <div className="space-y-2.5">
                {/* Pipeline Stage Header Track */}
                <div className="grid grid-cols-4 gap-2 text-center font-mono text-[10px]">
                  {(['SN Detected', 'VLAN Pushed', 'RADIUS Created', 'WAN Live'] as const).map(
                    (stage, idx) => {
                      const done = idx < revealedSteps;
                      return (
                        <div
                          key={stage}
                          className={`rounded-md border px-2 py-1.5 ${
                            done
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                              : 'border-slate-800 bg-slate-900/50 text-slate-500'
                          }`}
                        >
                          {stage}
                        </div>
                      );
                    }
                  )}
                </div>

                {/* Step Logs */}
                <div className="space-y-1.5 font-mono text-[11px]">
                  {activeRun.steps.slice(0, revealedSteps).map((step, idx) => (
                    <div
                      key={`${activeRun.id}-${idx}`}
                      className="flex items-start gap-2 rounded-lg border border-slate-800/80 bg-[#0b1220] px-3 py-2"
                    >
                      <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-cyan-300">{step.stage}</span>
                          <span className="text-[10px] text-slate-500 tabular-nums">
                            {new Date(step.timestamp).toLocaleTimeString()}
                          </span>
                        </div>
                        <p className="mt-0.5 text-slate-300">{step.detail}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ZTP Rule Templates & Recent Executions Table */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <div className="rounded-xl border border-slate-800 bg-[#090f1d] p-4 lg:col-span-5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-100 mb-3">
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
            <span>Active Reseller / MAC ZTP Rule Templates</span>
          </div>
          <div className="divide-y divide-slate-800/80 text-xs">
            {rules.map((rule) => (
              <div key={rule.id} className="py-2.5 flex items-center justify-between gap-2">
                <div>
                  <div className="font-semibold text-slate-100">{rule.partnerTier}</div>
                  <div className="text-[11px] text-slate-400 font-mono">
                    {rule.omciProfile} · Prefix {rule.pppoePrefix}
                  </div>
                </div>
                <div className="text-right font-mono text-[11px] tabular-nums">
                  <div className="text-cyan-300">VLAN {rule.defaultServiceVlan}</div>
                  <div className="text-emerald-400">TR-069 Auto-Push</div>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#090f1d] p-4 lg:col-span-7 overflow-x-auto">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-100 mb-3">
            <Radio className="h-4 w-4 text-emerald-400" />
            <span>Recent Auto-ONU ZTP Activations</span>
          </div>
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 font-mono text-[10px] text-slate-500">
                <th className="py-2 pr-3">ONU SN &amp; Port</th>
                <th className="py-2 px-2">Scope Tier</th>
                <th className="py-2 px-2">PPPoE &amp; User</th>
                <th className="py-2 pl-2 text-right">VLAN / Speed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {recentRuns.map((run) => (
                <tr
                  key={run.id}
                  onClick={() => {
                    setActiveRun(run);
                    setRevealedSteps(4);
                  }}
                  className="cursor-pointer hover:bg-slate-800/40"
                >
                  <td className="py-2.5 pr-3 font-mono">
                    <div className="text-slate-100 font-semibold">{run.onuSerial}</div>
                    <div className="text-[10px] text-slate-400">
                      {run.oltName} · {run.ponPort}
                    </div>
                  </td>
                  <td className="py-2.5 px-2 text-slate-300">{run.partnerTier}</td>
                  <td className="py-2.5 px-2 font-mono">
                    <div className="text-cyan-300">{run.pppoeUsername}</div>
                    <div className="text-[10px] text-slate-500">{run.userId}</div>
                  </td>
                  <td className="py-2.5 pl-2 text-right font-mono tabular-nums">
                    <div className="text-emerald-400">VLAN {run.serviceVlan}</div>
                    <div className="text-[10px] text-slate-400">{(run.durationMs / 1000).toFixed(2)}s</div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

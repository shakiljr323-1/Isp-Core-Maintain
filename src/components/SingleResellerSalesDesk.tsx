import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  CalendarPlus,
  Check,
  CheckCircle2,
  Copy,
  PauseCircle,
  PlayCircle,
  Plus,
  RefreshCw,
  ShieldAlert,
  Store,
  UserCheck,
  Users,
  Wallet,
  X,
  XCircle,
} from 'lucide-react';
import {
  ispApi,
  masterOwnerApi,
  SingleResellerDeskOrder,
  SingleResellerDeskPayload,
} from '../api/client';
import { MicroIspPlanTier } from '../types';

interface SingleResellerSalesDeskProps {
  mode: 'master-owner' | 'admin';
  token: string;
  onDataChanged?: () => void;
}

const PLAN_OPTIONS: Array<{
  tier: MicroIspPlanTier;
  monthlyFeeBdt: number;
  maxSubscribers: number;
  maxLinemen: number;
  defaultOverdraftBdt: number;
  summary: string;
}> = [
  {
    tier: 'Micro-ISP 100',
    monthlyFeeBdt: 1500,
    maxSubscribers: 100,
    maxLinemen: 1,
    defaultOverdraftBdt: 5000,
    summary: 'Up to 100 subscribers · 1 local lineman · Branded SMS & PDF bill',
  },
  {
    tier: 'Micro-ISP 300',
    monthlyFeeBdt: 2800,
    maxSubscribers: 300,
    maxLinemen: 3,
    defaultOverdraftBdt: 12000,
    summary: 'Up to 300 subscribers · 3 linemen · Bulk renewals & WireGuard MikroTik',
  },
  {
    tier: 'Micro-ISP 600',
    monthlyFeeBdt: 4500,
    maxSubscribers: 600,
    maxLinemen: 5,
    defaultOverdraftBdt: 25000,
    summary: 'Up to 600 subscribers · 5 linemen · Dedicated PON/VLAN & overdraft',
  },
];

function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-BD')}`;
}

export const SingleResellerSalesDesk: React.FC<SingleResellerSalesDeskProps> = ({
  mode,
  token,
  onDataChanged,
}) => {
  const [data, setData] = useState<SingleResellerDeskPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Per-pending-order POP / Router assignment selection
  const [approvalPopMap, setApprovalPopMap] = useState<Record<string, string>>({});
  const [approvalRouterMap, setApprovalRouterMap] = useState<Record<string, string>>({});

  // Upgrade selector per active order
  const [upgradePlanMap, setUpgradePlanMap] = useState<Record<string, MicroIspPlanTier>>({});

  // Direct Sell Drawer state
  const [sellOpen, setSellOpen] = useState(false);
  const [selling, setSelling] = useState(false);
  const [ispBrandName, setIspBrandName] = useState('');
  const [ownerName, setOwnerName] = useState('');
  const [phone, setPhone] = useState('');
  const [cityOrArea, setCityOrArea] = useState('');
  const [preferredUsername, setPreferredUsername] = useState('');
  const [password, setPassword] = useState('isp2026');
  const [plan, setPlan] = useState<MicroIspPlanTier>('Micro-ISP 100');
  const [initialWalletTopUpBdt, setInitialWalletTopUpBdt] = useState(2000);
  const [overdraftLimitBdt, setOverdraftLimitBdt] = useState(5000);
  const [paymentGateway, setPaymentGateway] = useState<'bKash' | 'Nagad' | 'Rocket' | 'Cash / Bank'>('bKash');
  const [paymentTrxId, setPaymentTrxId] = useState('');
  const [selectedPopId, setSelectedPopId] = useState('');
  const [selectedRouterId, setSelectedRouterId] = useState('');
  const [lastCreatedCredentials, setLastCreatedCredentials] = useState<{
    brand: string;
    username: string;
    password: string;
    plan: MicroIspPlanTier;
    expiresAt: string;
    phone: string;
  } | null>(null);

  const loadDesk = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const res =
        mode === 'master-owner'
          ? await masterOwnerApi.getSingleResellers(token)
          : await ispApi.getAdminSingleResellers(token);
      setData(res);
      if (!selectedPopId && res.popStations[0]?.id) {
        setSelectedPopId(res.popStations[0].id);
      }
      if (!selectedRouterId && res.routers[0]?.id) {
        setSelectedRouterId(res.routers[0].id);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load Single Reseller Sales Desk.');
    } finally {
      setLoading(false);
    }
  }, [mode, token, selectedPopId, selectedRouterId]);

  useEffect(() => {
    void loadDesk();
  }, [loadDesk]);

  const pendingOrders = useMemo(
    () => (data?.orders || []).filter((o) => o.status === 'Pending Verification'),
    [data]
  );

  const managedOrders = useMemo(
    () => (data?.orders || []).filter((o) => o.status !== 'Pending Verification'),
    [data]
  );

  const copyText = (key: string, text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedKey(key);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
  };

  const buildWhatsappHandover = (
    order: Pick<
      SingleResellerDeskOrder,
      'ispBrandName' | 'provisionedUsername' | 'preferredUsername' | 'plan' | 'maxSubscribers' | 'expiresAt'
    >,
    plainPassword?: string
  ) => {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const uname = order.provisionedUsername || order.preferredUsername;
    return [
      `Assalamu Alaikum! Your Micro-ISP Single Reseller Account for ${order.ispBrandName} is now ACTIVE.`,
      `Portal Login: ${origin}/reseller`,
      `Username: ${uname}`,
      plainPassword ? `Password: ${plainPassword}` : `Password: (Use the password you chose at checkout)`,
      `Plan: ${order.plan} (Up to ${order.maxSubscribers} Subscribers)`,
      `Valid Until: ${order.expiresAt || '+30 Days'}`,
    ].join('\n');
  };

  async function handleDirectSell(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg(null);
    setNotice(null);
    setSelling(true);
    try {
      const payload = {
        ispBrandName: ispBrandName.trim(),
        ownerName: ownerName.trim(),
        phone: phone.trim(),
        cityOrArea: cityOrArea.trim(),
        preferredUsername: preferredUsername.trim().toLowerCase(),
        password: password.trim(),
        plan,
        initialWalletTopUpBdt: Math.max(0, Number(initialWalletTopUpBdt) || 0),
        overdraftLimitBdt: Math.max(0, Number(overdraftLimitBdt) || 0),
        paymentGateway,
        paymentTrxId: paymentTrxId.trim() || undefined,
        popId: selectedPopId || undefined,
        routerId: selectedRouterId || undefined,
      };
      const res =
        mode === 'master-owner'
          ? await masterOwnerApi.directSellSingleReseller(token, payload)
          : await ispApi.directSellAdminSingleReseller(token, payload);

      setNotice(res.message);
      setLastCreatedCredentials({
        brand: res.order.ispBrandName,
        username: res.account.username,
        password: password.trim(),
        plan: res.order.plan,
        expiresAt: res.order.expiresAt || '+30 days',
        phone: res.order.phone,
      });
      setIspBrandName('');
      setOwnerName('');
      setPhone('');
      setCityOrArea('');
      setPreferredUsername('');
      setPaymentTrxId('');
      setSellOpen(false);
      await loadDesk();
      onDataChanged?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Direct sale failed.');
    } finally {
      setSelling(false);
    }
  }

  async function handleApproveOrder(order: SingleResellerDeskOrder) {
    setBusyId(order.id);
    setErrorMsg(null);
    setNotice(null);
    try {
      const popId = approvalPopMap[order.id] || data?.popStations[0]?.id;
      const routerId = approvalRouterMap[order.id] || data?.routers[0]?.id;
      const res =
        mode === 'master-owner'
          ? await masterOwnerApi.approveSingleResellerOrder(token, order.id, { popId, routerId })
          : await ispApi.approveAdminSingleResellerOrder(token, order.id, { popId, routerId });
      setNotice(res.message);
      await loadDesk();
      onDataChanged?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Approval failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleLifecycleAction(
    order: SingleResellerDeskOrder,
    action: 'renew_30d' | 'upgrade_plan' | 'suspend' | 'reactivate' | 'reject',
    nextPlan?: MicroIspPlanTier
  ) {
    setBusyId(order.id);
    setErrorMsg(null);
    setNotice(null);
    try {
      const res =
        mode === 'master-owner'
          ? await masterOwnerApi.actionSingleResellerOrder(token, order.id, { action, plan: nextPlan })
          : await ispApi.actionAdminSingleResellerOrder(token, order.id, { action, plan: nextPlan });
      setNotice(res.message);
      await loadDesk();
      onDataChanged?.();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  }

  const selectedPlanInfo = PLAN_OPTIONS.find((p) => p.tier === plan) || PLAN_OPTIONS[0];
  const publicStoreUrl = typeof window !== 'undefined' ? `${window.location.origin}/showcase#micro-isp-store` : '/showcase#micro-isp-store';

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800 bg-[#0d1424] p-5">
        <div className="space-y-1">
          <div className="flex items-center gap-2 text-xs font-mono uppercase tracking-wider text-cyan-400">
            <Store className="h-4 w-4" />
            <span>Micro-ISP Starter SaaS · Single Reseller Account Sales Desk</span>
          </div>
          <h2 className="text-base font-bold text-white">
            Sell Standalone Single Reseller Accounts Online &amp; Manage Micro-ISP Subscriptions
          </h2>
          <p className="text-xs text-slate-400">
            Small ISP entrepreneurs can order a standalone <span className="font-mono text-slate-200">/reseller</span> portal online (৳1,500–৳4,500/mo) with hard subscriber &amp; lineman limits, or you can sell &amp; activate one instantly here.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => copyText('store-link', publicStoreUrl)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50 transition"
          >
            {copiedKey === 'store-link' ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5 text-cyan-400" />
            )}
            <span>{copiedKey === 'store-link' ? 'Store Link Copied' : 'Copy Public Storefront Link'}</span>
          </button>

          <button
            type="button"
            onClick={() => void loadDesk()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500 transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>

          <button
            type="button"
            onClick={() => setSellOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 transition"
          >
            {sellOpen ? <X className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            <span>{sellOpen ? 'Close Sale Form' : 'Sell Single Reseller Account Now'}</span>
          </button>
        </div>
      </div>

      {/* Inline Feedback Banners */}
      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-3 text-xs text-emerald-100">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-mono text-[11px] text-emerald-300 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-rose-500/35 bg-rose-950/35 px-4 py-3 text-xs text-rose-100">
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{errorMsg}</span>
          </div>
          <button
            type="button"
            onClick={() => setErrorMsg(null)}
            className="font-mono text-[11px] text-rose-300 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Handover Banner right after Direct Sale */}
      {lastCreatedCredentials && (
        <div className="rounded-xl border border-cyan-500/40 bg-[#0b1829] p-4 flex flex-wrap items-center justify-between gap-4">
          <div className="space-y-1 text-xs">
            <div className="font-semibold text-cyan-300">
              Account Live &amp; Ready to Share — {lastCreatedCredentials.brand}
            </div>
            <div className="font-mono text-slate-200">
              Login: <span className="text-white">/reseller</span> · User:{' '}
              <span className="text-emerald-300">{lastCreatedCredentials.username}</span> · Pass:{' '}
              <span className="text-amber-300">{lastCreatedCredentials.password}</span> · Valid till{' '}
              <span>{lastCreatedCredentials.expiresAt}</span>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                copyText(
                  'latest-handover',
                  buildWhatsappHandover(
                    {
                      ispBrandName: lastCreatedCredentials.brand,
                      provisionedUsername: lastCreatedCredentials.username,
                      preferredUsername: lastCreatedCredentials.username,
                      plan: lastCreatedCredentials.plan,
                      maxSubscribers:
                        PLAN_OPTIONS.find((p) => p.tier === lastCreatedCredentials.plan)?.maxSubscribers || 100,
                      expiresAt: lastCreatedCredentials.expiresAt,
                    },
                    lastCreatedCredentials.password
                  )
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
            >
              {copiedKey === 'latest-handover' ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedKey === 'latest-handover' ? 'Copied WhatsApp Text' : 'Copy WhatsApp Credentials'}</span>
            </button>
            <button
              type="button"
              onClick={() => setLastCreatedCredentials(null)}
              className="rounded-lg border border-slate-700 px-2.5 py-2 text-xs text-slate-400 hover:text-white"
            >
              Close
            </button>
          </div>
        </div>
      )}

      {/* 4-KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Active Micro-ISP Accounts</span>
            <UserCheck className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
            {data?.summary.activeCount ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-400">Standalone /reseller portals live</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Pending Online Orders</span>
            <Store className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-amber-300">
            {data?.summary.pendingCount ?? 0}
          </div>
          <div className="mt-1 text-xs text-slate-400">Awaiting bKash / Nagad TrxID verify</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Single Reseller MRR</span>
            <Wallet className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-cyan-300">
            {formatBdt(data?.summary.mrrBdt ?? 0)}
          </div>
          <div className="mt-1 text-xs text-slate-400">Monthly recurring small-ISP SaaS fees</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Subscriber Capacity Sold</span>
            <Users className="h-4 w-4 text-slate-300" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
            {(data?.summary.totalSeatsSold ?? 0).toLocaleString('en-BD')}
          </div>
          <div className="mt-1 text-xs text-slate-400">Combined quota across Micro-ISP tiers</div>
        </div>
      </div>

      {/* Direct Instant Sale Form */}
      {sellOpen && (
        <form
          onSubmit={handleDirectSell}
          className="rounded-xl border border-cyan-500/35 bg-[#0b1426] p-5 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h3 className="text-sm font-bold text-white">
                Direct Sell &amp; Instant Activate Single Reseller Account
              </h3>
              <p className="text-xs text-slate-400">
                For phone, WhatsApp, or office walk-in buyers — provisions an isolated <span className="font-mono text-cyan-300">/reseller</span> account immediately for 30 days.
              </p>
            </div>
            <div className="font-mono text-xs text-emerald-300">
              Total Due: {formatBdt(selectedPlanInfo.monthlyFeeBdt + (Number(initialWalletTopUpBdt) || 0))}
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
            {PLAN_OPTIONS.map((opt) => {
              const active = plan === opt.tier;
              return (
                <button
                  key={opt.tier}
                  type="button"
                  onClick={() => {
                    setPlan(opt.tier);
                    setOverdraftLimitBdt(opt.defaultOverdraftBdt);
                  }}
                  className={`rounded-xl border p-3.5 text-left transition ${
                    active
                      ? 'border-cyan-400 bg-cyan-500/10'
                      : 'border-slate-800 bg-[#070d19] hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-white">{opt.tier}</span>
                    <span className="font-mono text-sm font-bold tabular-nums text-cyan-300">
                      {formatBdt(opt.monthlyFeeBdt)}/mo
                    </span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">{opt.summary}</div>
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                Buyer ISP / Shop Name *
              </label>
              <input
                type="text"
                required
                value={ispBrandName}
                onChange={(e) => setIspBrandName(e.target.value)}
                placeholder="e.g. Uttara FastNet"
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                Owner Full Name *
              </label>
              <input
                type="text"
                required
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                placeholder="e.g. Md. Jahangir Alam"
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                Mobile / WhatsApp *
              </label>
              <input
                type="text"
                required
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="017XXXXXXXX"
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                Coverage Zone / Area *
              </label>
              <input
                type="text"
                required
                value={cityOrArea}
                onChange={(e) => setCityOrArea(e.target.value)}
                placeholder="e.g. Tongi College Gate"
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                Reseller Login User ID *
              </label>
              <input
                type="text"
                required
                minLength={4}
                value={preferredUsername}
                onChange={(e) => setPreferredUsername(e.target.value)}
                placeholder="e.g. tongi_fastnet"
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                Login Password (min 6) *
              </label>
              <input
                type="text"
                required
                minLength={6}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                Assigned POP Zone
              </label>
              <select
                value={selectedPopId}
                onChange={(e) => setSelectedPopId(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
              >
                {(data?.popStations || []).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.code})
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                Assigned MikroTik Router
              </label>
              <select
                value={selectedRouterId}
                onChange={(e) => setSelectedRouterId(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
              >
                {(data?.routers || []).map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.host})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                Opening Wallet Deposit (BDT)
              </label>
              <input
                type="number"
                min={0}
                max={500000}
                value={initialWalletTopUpBdt}
                onChange={(e) => setInitialWalletTopUpBdt(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                Overdraft Limit (BDT)
              </label>
              <input
                type="number"
                min={0}
                max={200000}
                value={overdraftLimitBdt}
                onChange={(e) => setOverdraftLimitBdt(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                Payment Method
              </label>
              <select
                value={paymentGateway}
                onChange={(e) =>
                  setPaymentGateway(e.target.value as 'bKash' | 'Nagad' | 'Rocket' | 'Cash / Bank')
                }
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
              >
                <option value="bKash">bKash</option>
                <option value="Nagad">Nagad</option>
                <option value="Rocket">Rocket</option>
                <option value="Cash / Bank">Cash / Bank</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                TrxID / Cash Slip Ref
              </label>
              <input
                type="text"
                value={paymentTrxId}
                onChange={(e) => setPaymentTrxId(e.target.value)}
                placeholder="Auto-generated if empty"
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs uppercase text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSellOpen(false)}
              className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300 hover:text-white"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={selling}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <CheckCircle2 className="h-4 w-4" />
              <span>{selling ? 'Provisioning Account...' : 'Activate Single Reseller Account Now'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Pending Online Storefront Orders Queue */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 className="text-sm font-bold text-white">
              Pending Online Storefront Orders ({pendingOrders.length})
            </h3>
            <p className="text-xs text-slate-400">
              Verify buyer bKash/Nagad TrxID, pick their POP &amp; MikroTik router, and click Approve to provision their <span className="font-mono">/reseller</span> login immediately.
            </p>
          </div>
          <a
            href="/showcase#micro-isp-store"
            className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-400 hover:text-cyan-300"
          >
            <span>Open Public Storefront</span>
            <ArrowUpRight className="h-3.5 w-3.5" />
          </a>
        </div>

        {pendingOrders.length === 0 ? (
          <div className="rounded-lg border border-slate-800/80 bg-[#070b14] p-4 text-xs text-slate-400">
            No pending online orders right now. Share your public storefront link with small ISP entrepreneurs to accept self-service online orders.
          </div>
        ) : (
          <div className="space-y-3">
            {pendingOrders.map((ord) => {
              const isBusy = busyId === ord.id;
              return (
                <div
                  key={ord.id}
                  className="rounded-xl border border-amber-500/30 bg-[#080f1d] p-4 flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="font-mono font-bold text-amber-300">{ord.orderNo}</span>
                      <span className="font-bold text-white">{ord.ispBrandName}</span>
                      <span className="text-slate-400">({ord.ownerName})</span>
                      <span className="font-mono text-cyan-300">{ord.plan}</span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-400">
                      <span>User: @{ord.preferredUsername}</span>
                      <span>·</span>
                      <span>Phone: {ord.phone}</span>
                      <span>·</span>
                      <span>Area: {ord.cityOrArea}</span>
                      <span>·</span>
                      <span className="text-emerald-300">
                        {ord.paymentGateway} Trx: {ord.paymentTrxId} (Sender {ord.paymentSenderNumber})
                      </span>
                    </div>
                    <div className="text-xs text-slate-300 font-mono tabular-nums">
                      Plan {formatBdt(ord.monthlyFeeBdt)} + Opening Wallet {formatBdt(ord.initialWalletTopUpBdt)} ={' '}
                      <strong className="text-white">{formatBdt(ord.totalPayableBdt)} Paid</strong>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      value={approvalPopMap[ord.id] || data?.popStations[0]?.id || ''}
                      onChange={(e) =>
                        setApprovalPopMap((prev) => ({ ...prev, [ord.id]: e.target.value }))
                      }
                      className="rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-2 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
                    >
                      {(data?.popStations || []).map((p) => (
                        <option key={p.id} value={p.id}>
                          POP: {p.code}
                        </option>
                      ))}
                    </select>
                    <select
                      value={approvalRouterMap[ord.id] || data?.routers[0]?.id || ''}
                      onChange={(e) =>
                        setApprovalRouterMap((prev) => ({ ...prev, [ord.id]: e.target.value }))
                      }
                      className="rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-2 text-xs text-slate-200 focus:border-cyan-400 focus:outline-none"
                    >
                      {(data?.routers || []).map((r) => (
                        <option key={r.id} value={r.id}>
                          NAS: {r.name}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleApproveOrder(ord)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>{isBusy ? 'Activating...' : 'Approve & Activate'}</span>
                    </button>
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleLifecycleAction(ord, 'reject')}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/30 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-900/40 disabled:opacity-50"
                    >
                      <XCircle className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Managed Single Reseller Accounts Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0d1424]">
        <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
          <div>
            <h3 className="text-sm font-bold text-white">
              Active &amp; Managed Single Reseller Accounts ({managedOrders.length})
            </h3>
            <p className="text-xs text-slate-400">
              Monitor live subscriber quotas, renew subscriptions (+30d), upgrade Micro-ISP tiers, or suspend/reactivate logins.
            </p>
          </div>
        </div>

        <table className="w-full min-w-[980px] border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 bg-[#090e1a] text-[11px] uppercase tracking-wider text-slate-400">
              <th className="px-4 py-3 font-semibold">Micro-ISP Brand &amp; Login</th>
              <th className="px-4 py-3 font-semibold">Plan &amp; Monthly Fee</th>
              <th className="px-4 py-3 font-semibold">Quota Usage</th>
              <th className="px-4 py-3 font-semibold">Wallet &amp; Expiry</th>
              <th className="px-4 py-3 font-semibold">Status</th>
              <th className="px-4 py-3 text-right font-semibold">Subscription Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {managedOrders.map((ord) => {
              const isBusy = busyId === ord.id;
              const subPct = Math.min(
                100,
                Math.round((ord.liveSubscriberCount / Math.max(1, ord.maxSubscribers)) * 100)
              );
              const selectedUpgrade = upgradePlanMap[ord.id] || ord.plan;
              const statusColor =
                ord.status === 'Active'
                  ? 'text-emerald-400'
                  : ord.status === 'Suspended'
                    ? 'text-amber-400'
                    : 'text-rose-400';

              return (
                <tr key={ord.id} className="hover:bg-slate-900/40">
                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-white">{ord.ispBrandName}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                      @{ord.provisionedUsername || ord.preferredUsername} · {ord.ownerName} · {ord.phone}
                    </div>
                    <div className="text-[11px] text-slate-500">
                      {ord.orderNo} · {ord.cityOrArea}
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="font-semibold text-cyan-300">{ord.plan}</div>
                    <div className="mt-0.5 font-mono tabular-nums text-slate-200">
                      {formatBdt(ord.monthlyFeeBdt)} / mo
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="font-mono text-xs tabular-nums text-slate-200">
                      {ord.liveSubscriberCount} / {ord.maxSubscribers} Subs · {ord.liveLinemanCount}/{ord.maxLinemen} Linemen
                    </div>
                    <div className="mt-1.5 h-1.5 w-36 overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full ${subPct >= 90 ? 'bg-rose-400' : 'bg-cyan-400'}`}
                        style={{ width: `${Math.max(4, subPct)}%` }}
                      />
                    </div>
                  </td>

                  <td className="px-4 py-3.5 font-mono tabular-nums">
                    <div className="text-emerald-300">Wallet: {formatBdt(ord.liveWalletBalance)}</div>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Expires: {ord.expiresAt || '—'}
                    </div>
                  </td>

                  <td className="px-4 py-3.5">
                    <span className={`font-mono text-xs font-semibold ${statusColor}`}>
                      {ord.status}
                    </span>
                  </td>

                  <td className="px-4 py-3.5">
                    <div className="flex flex-wrap items-center justify-end gap-1.5">
                      {ord.status !== 'Rejected' && (
                        <>
                          <button
                            type="button"
                            onClick={() => copyText(`wa-${ord.id}`, buildWhatsappHandover(ord))}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-cyan-500/40"
                          >
                            {copiedKey === `wa-${ord.id}` ? (
                              <Check className="h-3 w-3 text-emerald-400" />
                            ) : (
                              <Copy className="h-3 w-3 text-cyan-400" />
                            )}
                            <span>{copiedKey === `wa-${ord.id}` ? 'Copied' : 'WhatsApp'}</span>
                          </button>

                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleLifecycleAction(ord, 'renew_30d')}
                            className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                          >
                            <CalendarPlus className="h-3 w-3" />
                            <span>+30d</span>
                          </button>

                          <select
                            value={selectedUpgrade}
                            onChange={(e) => {
                              const next = e.target.value as MicroIspPlanTier;
                              setUpgradePlanMap((prev) => ({ ...prev, [ord.id]: next }));
                              if (next !== ord.plan) {
                                void handleLifecycleAction(ord, 'upgrade_plan', next);
                              }
                            }}
                            disabled={isBusy}
                            className="rounded-md border border-slate-700 bg-[#070b14] px-2 py-1.5 text-[11px] text-slate-200 focus:border-cyan-400 focus:outline-none"
                          >
                            {PLAN_OPTIONS.map((p) => (
                              <option key={p.tier} value={p.tier}>
                                {p.tier}
                              </option>
                            ))}
                          </select>

                          {ord.status === 'Active' ? (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleLifecycleAction(ord, 'suspend')}
                              className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
                            >
                              <PauseCircle className="h-3 w-3" />
                              <span>Suspend</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              disabled={isBusy}
                              onClick={() => void handleLifecycleAction(ord, 'reactivate')}
                              className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-50"
                            >
                              <PlayCircle className="h-3 w-3" />
                              <span>Reactivate</span>
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
            {managedOrders.length === 0 && (
              <tr>
                <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-400">
                  No active or historical Single Reseller accounts yet. Click &ldquo;Sell Single Reseller Account Now&rdquo; above to create one.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

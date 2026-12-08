import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Download,
  Eye,
  EyeOff,
  Film,
  MessageSquare,
  QrCode,
  RefreshCw,
  Send,
  ShieldCheck,
  Ticket,
  Trash2,
  Wifi,
} from 'lucide-react';
import { phase3Api } from '../api/client';
import type {
  HotspotVoucherItem,
  OttAddonPlan,
  Phase3RevenueHubState,
  PortalRole,
  PortalSecretFieldStatus,
  SslCommerzSession,
} from '../types';

interface RevenueOmnichannelHubProps {
  token: string;
  role: PortalRole;
  onNotify?: (msg: string) => void;
}

type Phase3Tab = 'sslcommerz' | 'ott' | 'hotspot' | 'whatsapp';

function formatBdt(val: number): string {
  return `৳${Math.round(val).toLocaleString('en-US')}`;
}

function DeterministicQrSvg({ seed }: { seed: string }) {
  const size = 21;
  const cells = useMemo(() => {
    let hash = 2166136261;
    for (let i = 0; i < seed.length; i += 1) {
      hash ^= seed.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    const grid: boolean[][] = Array.from({ length: size }, () => Array(size).fill(false));

    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r += 1) {
        for (let c = 0; c < 7; c += 1) {
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          grid[r0 + r][c0 + c] = border || center;
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, size - 7);
    drawFinder(size - 7, 0);

    let state = hash >>> 0;
    for (let r = 0; r < size; r += 1) {
      for (let c = 0; c < size; c += 1) {
        const inFinder =
          (r < 8 && c < 8) || (r < 8 && c >= size - 8) || (r >= size - 8 && c < 8);
        if (inFinder) continue;
        state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
        grid[r][c] = (state & 1) === 1;
      }
    }
    return grid;
  }, [seed]);

  return (
    <svg
      viewBox={`0 0 ${size + 2} ${size + 2}`}
      className="h-44 w-44 rounded-lg bg-white p-2"
      role="img"
      aria-label="WhatsApp Linked Device Pairing QR Code"
    >
      <rect width={size + 2} height={size + 2} fill="#ffffff" />
      {cells.map((row, r) =>
        row.map((on, c) =>
          on ? <rect key={`${r}-${c}`} x={c + 1} y={r + 1} width={1} height={1} fill="#090d16" /> : null
        )
      )}
    </svg>
  );
}

export const RevenueOmnichannelHub: React.FC<RevenueOmnichannelHubProps> = ({
  token,
  role,
  onNotify,
}) => {
  const canConfigure = role === 'system' || role === 'admin';
  const [activeTab, setActiveTab] = useState<Phase3Tab>('sslcommerz');
  const [hub, setHub] = useState<Phase3RevenueHubState | null>(null);
  const [hasSslSecret, setHasSslSecret] = useState(false);
  const [sslSecretStatus, setSslSecretStatus] = useState<PortalSecretFieldStatus | null>(null);
  const [sslStorePassword, setSslStorePassword] = useState('');
  const [showSslPass, setShowSslPass] = useState(false);
  const [sslIpnBaseUrl, setSslIpnBaseUrl] = useState('');
  const [subscribers, setSubscribers] = useState<
    Array<{
      userId: string;
      fullName: string;
      phone: string;
      dueAmount: number;
      monthlyFee: number;
      status: string;
      nextBillingDate: string;
    }>
  >([]);
  const [hotspotCli, setHotspotCli] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [busyKey, setBusyKey] = useState('');
  const [copiedId, setCopiedId] = useState('');

  // SSLCommerz form states
  const [sslStoreId, setSslStoreId] = useState('');
  const [sslSandbox, setSslSandbox] = useState(true);
  const [sslAutoReconnect, setSslAutoReconnect] = useState(true);
  const [checkoutUserId, setCheckoutUserId] = useState('');
  const [checkoutAmount, setCheckoutAmount] = useState('1200');
  const [verifyChannel, setVerifyChannel] = useState<
    'Visa / Mastercard' | 'bKash Checkout' | 'Nagad Checkout' | 'DBBL NexusPay'
  >('bKash Checkout');

  // OTT form state
  const [ottPlanId, setOttPlanId] = useState('ott-chorki');
  const [ottUserId, setOttUserId] = useState('');

  // Hotspot form state
  const [hsCount, setHsCount] = useState('10');
  const [hsPrefix, setHsPrefix] = useState('WIFI');
  const [hsProfile, setHsProfile] = useState('24h-20Mbps-Unlimited');
  const [hsSpeed, setHsSpeed] = useState('20M/20M');
  const [hsValidity, setHsValidity] = useState('24 Hours');
  const [hsQuota, setHsQuota] = useState('Unlimited');
  const [hsPrice, setHsPrice] = useState('30');
  const [hsRouter, setHsRouter] = useState('MikroTik-Mirpur-Hotspot-01');
  const [hsFilter, setHsFilter] = useState<'All' | 'Unused' | 'Active' | 'Expired'>('All');

  // WhatsApp form state
  const [waTemplateId, setWaTemplateId] = useState('wa-tpl-1');
  const [waUserId, setWaUserId] = useState('');
  const [waPhoneOverride, setWaPhoneOverride] = useState('');
  const [waLinkedPhone, setWaLinkedPhone] = useState('+880 1711-009840');

  const loadData = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = await phase3Api.getOverview(token);
      setHub(res.hub);
      setHasSslSecret(res.hasSslStorePasswordConfigured);
      setSslSecretStatus(res.sslSecretStatus || null);
      setSubscribers(res.subscribers || []);
      setHotspotCli(res.hotspotCliPreview || '');
      setSslStoreId(res.hub.sslCommerz.storeId || '');
      setSslIpnBaseUrl(res.hub.sslCommerz.ipnBaseUrl || '');
      setSslSandbox(res.hub.sslCommerz.sandboxMode);
      setSslAutoReconnect(res.hub.sslCommerz.autoReactivateOnIpn);
      setWaLinkedPhone(res.hub.whatsappSession.linkedPhone);

      const firstSub = res.subscribers?.[0];
      if (firstSub) {
        setCheckoutUserId((prev) => prev || firstSub.userId);
        setCheckoutAmount((prev) =>
          prev === '1200' ? String(Math.max(firstSub.dueAmount, firstSub.monthlyFee)) : prev
        );
        setOttUserId((prev) => prev || firstSub.userId);
        setWaUserId((prev) => prev || firstSub.userId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load Revenue & Omnichannel Hub');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const kpis = useMemo(() => {
    if (!hub) return { sslSettled: 0, ottActive: 0, hsUnused: 0, waToday: 0 };
    const sslSettled = hub.sslSessions
      .filter((s) => s.status === 'Validated')
      .reduce((acc, s) => acc + s.amountBdt, 0);
    const ottActive = hub.ottPlans.reduce((acc, p) => acc + p.activeSubscribersCount, 0);
    const hsUnused = hub.hotspotVouchers.filter((v) => v.status === 'Unused').length;
    return {
      sslSettled,
      ottActive,
      hsUnused,
      waToday: hub.whatsappSession.messagesSentToday,
    };
  }, [hub]);

  const filteredHotspot = useMemo(() => {
    if (!hub) return [];
    if (hsFilter === 'All') return hub.hotspotVouchers;
    return hub.hotspotVouchers.filter((v) => v.status === hsFilter);
  }, [hub, hsFilter]);

  const copyText = async (key: string, text: string, label: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(key);
      onNotify?.(`Copied ${label} to clipboard.`);
      setTimeout(() => setCopiedId(''), 1800);
    } catch {
      onNotify?.('Clipboard permission denied.');
    }
  };

  const handleSaveSslConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!canConfigure) return;
    setBusyKey('ssl-cfg');
    try {
      const res = await phase3Api.updateSslConfig(token, {
        storeId: sslStoreId.trim(),
        ipnBaseUrl: sslIpnBaseUrl.trim(),
        storePassword: sslStorePassword.trim() || undefined,
        sandboxMode: sslSandbox,
        autoReactivateOnIpn: sslAutoReconnect,
      });
      setHub((prev) => (prev ? { ...prev, sslCommerz: res.sslCommerz } : prev));
      setHasSslSecret(res.hasSslStorePasswordConfigured);
      setSslSecretStatus(res.sslSecretStatus || null);
      setSslStorePassword('');
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to save SSLCommerz config');
    } finally {
      setBusyKey('');
    }
  };

  const handleClearSslPassword = async () => {
    if (!canConfigure) return;
    setBusyKey('ssl-clear');
    try {
      const res = await phase3Api.updateSslConfig(token, { clearStorePassword: true });
      setHub((prev) => (prev ? { ...prev, sslCommerz: res.sslCommerz } : prev));
      setHasSslSecret(res.hasSslStorePasswordConfigured);
      setSslSecretStatus(res.sslSecretStatus || null);
      onNotify?.('Cleared portal-saved SSLCOMMERZ_STORE_PASSWORD.');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to clear store password');
    } finally {
      setBusyKey('');
    }
  };

  const handleCreateCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('ssl-new');
    try {
      const res = await phase3Api.createSslCheckout(token, {
        userId: checkoutUserId.trim(),
        amountBdt: Number(checkoutAmount),
      });
      setHub((prev) => (prev ? { ...prev, sslSessions: res.sslSessions } : prev));
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to create checkout session');
    } finally {
      setBusyKey('');
    }
  };

  const handleVerifySsl = async (sess: SslCommerzSession) => {
    setBusyKey(sess.id);
    try {
      const res = await phase3Api.verifySslIpn(token, {
        sessionId: sess.id,
        channel: verifyChannel,
      });
      setHub((prev) => (prev ? { ...prev, sslSessions: res.sslSessions } : prev));
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to validate IPN');
    } finally {
      setBusyKey('');
    }
  };

  const handleToggleOttAuto = async (plan: OttAddonPlan) => {
    if (!canConfigure) return;
    setBusyKey(plan.id);
    try {
      const res = await phase3Api.updateOttPlan(token, plan.id, {
        autoIssueOnRenewal: !plan.autoIssueOnRenewal,
      });
      setHub((prev) => (prev ? { ...prev, ottPlans: res.ottPlans } : prev));
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to update OTT plan');
    } finally {
      setBusyKey('');
    }
  };

  const handleIssueOtt = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('ott-issue');
    try {
      const res = await phase3Api.issueOttVoucher(token, {
        planId: ottPlanId,
        userId: ottUserId.trim(),
        trigger: 'Manual Issue',
      });
      setHub((prev) =>
        prev
          ? {
              ...prev,
              ottPlans: res.ottPlans,
              ottVouchers: res.ottVouchers,
              whatsappLogs: res.whatsappLogs,
            }
          : prev
      );
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to issue OTT voucher');
    } finally {
      setBusyKey('');
    }
  };

  const handleGenerateHotspot = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('hs-gen');
    try {
      const res = await phase3Api.generateHotspotBatch(token, {
        count: Number(hsCount) || 5,
        prefix: hsPrefix.trim() || 'WIFI',
        profileName: hsProfile.trim(),
        speedLimit: hsSpeed.trim(),
        validityLabel: hsValidity.trim(),
        dataQuotaLabel: hsQuota.trim(),
        priceBdt: Number(hsPrice) || 30,
        routerTarget: hsRouter.trim(),
      });
      setHub((prev) => (prev ? { ...prev, hotspotVouchers: res.hotspotVouchers } : prev));
      setHotspotCli(res.hotspotCliPreview);
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to generate hotspot batch');
    } finally {
      setBusyKey('');
    }
  };

  const handleHotspotStatus = async (v: HotspotVoucherItem, status: 'Unused' | 'Active' | 'Expired') => {
    setBusyKey(v.id);
    try {
      const res = await phase3Api.updateHotspotVoucherStatus(token, v.id, status);
      setHub((prev) => (prev ? { ...prev, hotspotVouchers: res.hotspotVouchers } : prev));
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to update voucher status');
    } finally {
      setBusyKey('');
    }
  };

  const handleExportHotspotCsv = () => {
    if (!hub) return;
    const rows = [
      ['BatchID', 'Username', 'Password', 'Profile', 'Speed', 'Validity', 'Quota', 'PriceBDT', 'Status'],
      ...filteredHotspot.map((v) => [
        v.batchId,
        v.code,
        v.password,
        v.profileName,
        v.speedLimit,
        v.validityLabel,
        v.dataQuotaLabel,
        String(v.priceBdt),
        v.status,
      ]),
    ];
    const csv = rows.map((r) => r.map((cell) => `"${cell.replace(/"/g, '""')}"`).join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hotspot-vouchers-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify?.(`Exported ${filteredHotspot.length} hotspot vouchers to CSV.`);
  };

  const handleWaSessionAction = async (action: 'generate_qr' | 'confirm_pair' | 'disconnect') => {
    if (!canConfigure) return;
    setBusyKey(`wa-${action}`);
    try {
      const res = await phase3Api.updateWhatsappSession(token, {
        action,
        linkedPhone: waLinkedPhone.trim(),
      });
      setHub((prev) => (prev ? { ...prev, whatsappSession: res.whatsappSession } : prev));
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to update WhatsApp session');
    } finally {
      setBusyKey('');
    }
  };

  const handleSendWhatsapp = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('wa-send');
    try {
      const res = await phase3Api.sendWhatsappTemplate(token, {
        templateId: waTemplateId,
        userId: waPhoneOverride.trim() ? undefined : waUserId,
        recipientPhone: waPhoneOverride.trim() || undefined,
      });
      setHub((prev) =>
        prev
          ? {
              ...prev,
              whatsappLogs: res.whatsappLogs,
              whatsappSession: res.whatsappSession,
            }
          : prev
      );
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to dispatch WhatsApp template');
    } finally {
      setBusyKey('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="text-xs font-medium text-cyan-400">
            Monetization, Add-On Vouchers & Messaging Automation
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            SSLCommerz, OTT Add-Ons, Hotspot & WhatsApp Hub
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Run automated SSLCommerz checkout & IPN reconnects, issue Chorki/Bongo/Toffee/Bioscope+ renewal vouchers, print MikroTik Hotspot card batches, and pair WhatsApp Linked-Device templates.
          </p>
        </div>

        <button
          type="button"
          onClick={loadData}
          disabled={loading}
          className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#0d1526] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-600 hover:text-white disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Hub
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>SSLCommerz Settled</span>
            <CreditCard className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-100">
            {formatBdt(kpis.sslSettled)}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {hub?.sslCommerz.sandboxMode ? 'Sandbox Mode' : 'Live Production'} · Auto-Reconnect{' '}
            {hub?.sslCommerz.autoReactivateOnIpn ? 'ON' : 'OFF'}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Active OTT Add-Ons</span>
            <Film className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-100">
            {kpis.ottActive.toLocaleString('en-US')}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            Chorki · Bongo · Toffee · Bioscope+
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Hotspot Cards Ready</span>
            <Wifi className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-100">
            {kpis.hsUnused}
          </div>
          <div className="mt-1 text-xs text-slate-500">
            {hub?.hotspotVouchers.length || 0} total cards in stock
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>WhatsApp QR Bridge</span>
            <MessageSquare className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tabular-nums text-slate-100">
              {kpis.waToday}
            </span>
            <span className="text-xs text-slate-400">sent today</span>
          </div>
          <div className="mt-1 text-xs text-emerald-400">
            {hub?.whatsappSession.status || 'Checking...'} · {hub?.whatsappSession.linkedPhone || '—'}
          </div>
        </div>
      </div>

      {/* Module Segmented Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-[#080e1a] p-1.5">
        {(
          [
            { key: 'sslcommerz', label: 'SSLCommerz Live Checkout', icon: CreditCard },
            { key: 'ott', label: 'OTT Auto-Vouchers', icon: Film },
            { key: 'hotspot', label: 'Hotspot Voucher Engine', icon: Ticket },
            { key: 'whatsapp', label: 'WhatsApp Templates & QR Bridge', icon: QrCode },
          ] as const
        ).map((t) => {
          const Icon = t.icon;
          const active = activeTab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setActiveTab(t.key)}
              className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg px-3.5 py-2 text-xs font-medium transition-colors ${
                active
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-sm text-rose-200">
          {error}
        </div>
      )}

      {loading && !hub ? (
        <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-8 text-center text-sm text-slate-400">
          Loading Revenue & Omnichannel Hub...
        </div>
      ) : hub && activeTab === 'sslcommerz' ? (
        /* TAB 1: SSLCOMMERZ */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-5">
            {/* Merchant Gateway Config */}
            <form
              onSubmit={handleSaveSslConfig}
              className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    SSLCommerz Merchant Gateway
                  </h2>
                  <p className="text-xs text-slate-400">
                    Enter Store ID & Store Password manually below (saved write-only on server).
                  </p>
                </div>
                <span
                  className={`font-mono text-[11px] ${
                    hasSslSecret ? 'text-emerald-400' : 'text-amber-400'
                  }`}
                >
                  {sslSecretStatus?.configured
                    ? `Set (${sslSecretStatus.source}) ${sslSecretStatus.maskedPreview}`
                    : 'Not Set — Empty'}
                </span>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Store ID</label>
                <input
                  type="text"
                  disabled={!canConfigure}
                  value={sslStoreId}
                  onChange={(e) => setSslStoreId(e.target.value)}
                  placeholder="Enter SSLCommerz Store ID (leave blank until ready)"
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 disabled:opacity-60"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-300">
                    Store Password (SSLCOMMERZ_STORE_PASSWORD)
                  </label>
                  {canConfigure && sslSecretStatus?.source === 'Portal' && (
                    <button
                      type="button"
                      disabled={busyKey === 'ssl-clear'}
                      onClick={handleClearSslPassword}
                      className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:underline"
                    >
                      <Trash2 className="h-3 w-3" />
                      Clear
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={showSslPass ? 'text' : 'password'}
                    disabled={!canConfigure}
                    value={sslStorePassword}
                    onChange={(e) => setSslStorePassword(e.target.value)}
                    placeholder="Enter SSLCommerz Store Password manually..."
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] py-2 pl-3 pr-10 font-mono text-xs text-slate-100 placeholder:text-slate-600 disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSslPass((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  >
                    {showSslPass ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  IPN Callback Base URL (Optional)
                </label>
                <input
                  type="text"
                  disabled={!canConfigure}
                  value={sslIpnBaseUrl}
                  onChange={(e) => setSslIpnBaseUrl(e.target.value)}
                  placeholder="https://billing.yourisp.com"
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 disabled:opacity-60"
                />
              </div>

              <div className="flex flex-col gap-2.5 text-xs text-slate-300">
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canConfigure}
                    checked={sslSandbox}
                    onChange={(e) => setSslSandbox(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900"
                  />
                  Sandbox Testing Environment (sandbox.sslcommerz.com)
                </label>
                <label className="inline-flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    disabled={!canConfigure}
                    checked={sslAutoReconnect}
                    onChange={(e) => setSslAutoReconnect(e.target.checked)}
                    className="h-4 w-4 rounded border-slate-600 bg-slate-900"
                  />
                  Auto-Reconnect Suspended PPPoE Line on IPN Validation
                </label>
              </div>

              {canConfigure && (
                <button
                  type="submit"
                  disabled={busyKey === 'ssl-cfg'}
                  className="w-full rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
                >
                  {busyKey === 'ssl-cfg' ? 'Saving...' : 'Save Gateway Settings'}
                </button>
              )}
            </form>

            {/* Launch Live Checkout Session */}
            <form
              onSubmit={handleCreateCheckout}
              className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4"
            >
              <div className="border-b border-slate-800 pb-3">
                <h2 className="text-sm font-semibold text-slate-100">
                  Initiate Subscriber Checkout Link
                </h2>
                <p className="text-xs text-slate-400">
                  Generate an SSLCommerz payment session (Cards, bKash, Nagad, NexusPay).
                </p>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Subscriber</label>
                <select
                  value={checkoutUserId}
                  onChange={(e) => {
                    const uid = e.target.value;
                    setCheckoutUserId(uid);
                    const sub = subscribers.find((s) => s.userId === uid);
                    if (sub) setCheckoutAmount(String(Math.max(sub.dueAmount, sub.monthlyFee)));
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 text-xs text-slate-100"
                >
                  {subscribers.map((s) => (
                    <option key={s.userId} value={s.userId}>
                      {s.userId} — {s.fullName} (Due {formatBdt(s.dueAmount)} / Plan {formatBdt(s.monthlyFee)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Payable Amount (BDT)
                </label>
                <input
                  type="number"
                  min={10}
                  max={500000}
                  required
                  value={checkoutAmount}
                  onChange={(e) => setCheckoutAmount(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>

              <button
                type="submit"
                disabled={busyKey === 'ssl-new'}
                className="w-full rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                {busyKey === 'ssl-new' ? 'Creating Session...' : 'Create SSLCommerz Checkout Session'}
              </button>
            </form>
          </div>

          {/* Right: Live Checkout Sessions & IPN Verification Ledger */}
          <div className="lg:col-span-7 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-sm font-semibold text-slate-100">
                Checkout Sessions & IPN Verification ({hub.sslSessions.length})
              </h2>
              <div className="flex items-center gap-2 text-xs">
                <span className="text-slate-400">IPN Channel:</span>
                <select
                  value={verifyChannel}
                  onChange={(e) =>
                    setVerifyChannel(
                      e.target.value as
                        | 'Visa / Mastercard'
                        | 'bKash Checkout'
                        | 'Nagad Checkout'
                        | 'DBBL NexusPay'
                    )
                  }
                  className="rounded-lg border border-slate-700 bg-[#060912] px-2.5 py-1 text-xs text-slate-100"
                >
                  <option value="bKash Checkout">bKash Checkout</option>
                  <option value="Nagad Checkout">Nagad Checkout</option>
                  <option value="Visa / Mastercard">Visa / Mastercard</option>
                  <option value="DBBL NexusPay">DBBL NexusPay</option>
                </select>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0b1220]">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 bg-[#080e1a] text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Transaction / Subscriber</th>
                      <th className="px-4 py-3 text-right">Amount</th>
                      <th className="px-4 py-3">Channel & Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {hub.sslSessions.map((sess) => (
                      <tr key={sess.id} className="hover:bg-slate-800/30">
                        <td className="px-4 py-3">
                          <div className="font-mono font-semibold text-cyan-300">{sess.tranId}</div>
                          <div className="text-slate-200">
                            {sess.subscriberName} · <span className="font-mono text-slate-400">{sess.userId}</span>
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-slate-100">
                          {formatBdt(sess.amountBdt)}
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-200">{sess.channel}</div>
                          <div
                            className={`font-mono text-[11px] ${
                              sess.status === 'Validated'
                                ? 'text-emerald-400'
                                : sess.status === 'Initiated'
                                  ? 'text-amber-400'
                                  : 'text-rose-400'
                            }`}
                          >
                            {sess.status}
                            {sess.bankTranId ? ` · ${sess.bankTranId}` : ''}
                          </div>
                        </td>
                        <td className="px-4 py-3 text-right whitespace-nowrap">
                          {sess.status === 'Initiated' ? (
                            <button
                              type="button"
                              disabled={busyKey === sess.id}
                              onClick={() => handleVerifySsl(sess)}
                              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 px-3 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/30 disabled:opacity-40"
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              Verify IPN & Credit
                            </button>
                          ) : (
                            <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Settled
                            </span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : hub && activeTab === 'ott' ? (
        /* TAB 2: OTT ADD-ON AUTO-VOUCHERS */
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {hub.ottPlans.map((plan) => {
              const margin = plan.retailPriceBdt - plan.wholesaleCostBdt;
              return (
                <div
                  key={plan.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0b1220] p-4"
                >
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-display text-base font-bold text-slate-100">
                        {plan.provider}
                      </span>
                      <span className="font-mono text-sm font-bold text-cyan-300 tabular-nums">
                        {formatBdt(plan.retailPriceBdt)}/mo
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-slate-400">{plan.planName}</p>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-3 font-mono text-[11px] text-slate-400 tabular-nums">
                      <span>Margin: {formatBdt(margin)}</span>
                      <span>{plan.activeSubscribersCount} active</span>
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between border-t border-slate-800/80 pt-3">
                    <span className="text-[11px] text-slate-400">Auto-Issue on Renewal</span>
                    <button
                      type="button"
                      disabled={!canConfigure || busyKey === plan.id}
                      onClick={() => handleToggleOttAuto(plan)}
                      className={`font-mono text-xs font-semibold ${
                        plan.autoIssueOnRenewal ? 'text-emerald-400' : 'text-slate-500'
                      } disabled:opacity-50`}
                    >
                      {plan.autoIssueOnRenewal ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <form
              onSubmit={handleIssueOtt}
              className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4 lg:col-span-4"
            >
              <div className="border-b border-slate-800 pb-3">
                <h2 className="text-sm font-semibold text-slate-100">Issue OTT Voucher</h2>
                <p className="text-xs text-slate-400">
                  Generates a partner redemption code and sends via WhatsApp if paired.
                </p>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">OTT Partner Plan</label>
                <select
                  value={ottPlanId}
                  onChange={(e) => setOttPlanId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 text-xs text-slate-100"
                >
                  {hub.ottPlans.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.provider} — {formatBdt(p.retailPriceBdt)} ({p.validityDays}d)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">Subscriber</label>
                <select
                  value={ottUserId}
                  onChange={(e) => setOttUserId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 text-xs text-slate-100"
                >
                  {subscribers.map((s) => (
                    <option key={s.userId} value={s.userId}>
                      {s.userId} — {s.fullName} ({s.phone})
                    </option>
                  ))}
                </select>
              </div>
              <button
                type="submit"
                disabled={busyKey === 'ott-issue'}
                className="w-full rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
              >
                {busyKey === 'ott-issue' ? 'Issuing Voucher...' : 'Generate & Dispatch Voucher'}
              </button>
            </form>

            <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0b1220] lg:col-span-8">
              <div className="border-b border-slate-800 px-4 py-3 text-sm font-semibold text-slate-100">
                Issued OTT Vouchers ({hub.ottVouchers.length})
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 bg-[#080e1a] text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Provider & Code</th>
                      <th className="px-4 py-3">Subscriber</th>
                      <th className="px-4 py-3">Trigger / Expires</th>
                      <th className="px-4 py-3 text-right">Copy</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {hub.ottVouchers.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-800/30">
                        <td className="px-4 py-3">
                          <div className="font-semibold text-slate-100">{v.provider}</div>
                          <div className="font-mono text-cyan-300">{v.voucherCode}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-200">{v.subscriberName}</div>
                          <div className="font-mono text-[11px] text-slate-400">
                            {v.userId} · {v.phone}
                          </div>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-400 tabular-nums">
                          <div className="text-slate-200">{v.trigger}</div>
                          <div>Exp: {v.expiresAt}</div>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => copyText(v.id, v.voucherCode, v.voucherCode)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-xs text-slate-200 hover:border-cyan-500/60"
                          >
                            {copiedId === v.id ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            Copy
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : hub && activeTab === 'hotspot' ? (
        /* TAB 3: HOTSPOT VOUCHER ENGINE */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <form
            onSubmit={handleGenerateHotspot}
            className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-3.5 lg:col-span-4"
          >
            <div className="border-b border-slate-800 pb-3">
              <h2 className="text-sm font-semibold text-slate-100">Generate Hotspot Batch</h2>
              <p className="text-xs text-slate-400">
                Create prepaid Wi-Fi cards & RouterOS `/ip hotspot user` commands.
              </p>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-300">Quantity (1–50)</label>
                <input
                  type="number"
                  min={1}
                  max={50}
                  value={hsCount}
                  onChange={(e) => setHsCount(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Code Prefix</label>
                <input
                  type="text"
                  value={hsPrefix}
                  onChange={(e) => setHsPrefix(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">MikroTik Hotspot Profile</label>
              <input
                type="text"
                value={hsProfile}
                onChange={(e) => setHsProfile(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-300">Speed Limit</label>
                <input
                  type="text"
                  value={hsSpeed}
                  onChange={(e) => setHsSpeed(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Validity</label>
                <input
                  type="text"
                  value={hsValidity}
                  onChange={(e) => setHsValidity(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 text-xs text-slate-100"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs text-slate-300">Data Quota</label>
                <input
                  type="text"
                  value={hsQuota}
                  onChange={(e) => setHsQuota(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-slate-300">Card Price (BDT)</label>
                <input
                  type="number"
                  min={5}
                  value={hsPrice}
                  onChange={(e) => setHsPrice(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs text-slate-300">Target Hotspot Router</label>
              <input
                type="text"
                value={hsRouter}
                onChange={(e) => setHsRouter(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={busyKey === 'hs-gen'}
              className="w-full rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              {busyKey === 'hs-gen' ? 'Generating...' : 'Generate Voucher Batch'}
            </button>
          </form>

          <div className="space-y-4 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                {(['All', 'Unused', 'Active', 'Expired'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setHsFilter(st)}
                    className={`whitespace-nowrap shrink-0 rounded-lg border px-3 py-1.5 text-xs font-medium ${
                      hsFilter === st
                        ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                        : 'border-slate-800 bg-[#0b1220] text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => copyText('hs-cli', hotspotCli, 'MikroTik Hotspot CLI script')}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#0b1220] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/60"
                >
                  {copiedId === 'hs-cli' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                  Copy RouterOS CLI
                </button>
                <button
                  type="button"
                  onClick={handleExportHotspotCsv}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-100 hover:bg-slate-700"
                >
                  <Download className="h-3.5 w-3.5" />
                  Export CSV
                </button>
              </div>
            </div>

            <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0b1220]">
              <div className="max-h-[420px] overflow-auto">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 border-b border-slate-800 bg-[#080e1a] text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-3">Voucher / PIN</th>
                      <th className="px-4 py-3">Profile & Speed</th>
                      <th className="px-4 py-3 text-right">Price</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {filteredHotspot.map((v) => (
                      <tr key={v.id} className="hover:bg-slate-800/30">
                        <td className="px-4 py-2.5 font-mono">
                          <div className="font-semibold text-cyan-300">{v.code}</div>
                          <div className="text-[11px] text-slate-400">
                            PIN: {v.password} · {v.batchId}
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="text-slate-200">{v.profileName}</div>
                          <div className="font-mono text-[11px] text-slate-400">
                            {v.speedLimit} · {v.validityLabel} · {v.dataQuotaLabel}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono font-semibold tabular-nums text-slate-100">
                          {formatBdt(v.priceBdt)}
                        </td>
                        <td className="px-4 py-2.5 font-mono text-[11px]">
                          <span
                            className={
                              v.status === 'Unused'
                                ? 'text-cyan-300'
                                : v.status === 'Active'
                                  ? 'text-emerald-400'
                                  : 'text-slate-500'
                            }
                          >
                            {v.status}
                          </span>
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          {v.status === 'Unused' ? (
                            <button
                              type="button"
                              disabled={busyKey === v.id}
                              onClick={() => handleHotspotStatus(v, 'Active')}
                              className="rounded-md bg-emerald-500/20 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/30"
                            >
                              Mark Sold
                            </button>
                          ) : v.status === 'Active' ? (
                            <button
                              type="button"
                              disabled={busyKey === v.id}
                              onClick={() => handleHotspotStatus(v, 'Expired')}
                              className="rounded-md bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-slate-300 hover:bg-slate-700"
                            >
                              Expire
                            </button>
                          ) : (
                            <span className="text-slate-600">—</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      ) : hub ? (
        /* TAB 4: WHATSAPP BUSINESS TEMPLATES & QR LINKED-DEVICE BRIDGE */
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* QR Bridge Card */}
          <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4 lg:col-span-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  WhatsApp Linked-Device QR Bridge
                </h2>
                <p className="text-xs text-slate-400">{hub.whatsappSession.engineMode}</p>
              </div>
              <span
                className={`font-mono text-xs font-semibold ${
                  hub.whatsappSession.status === 'Connected'
                    ? 'text-emerald-400'
                    : hub.whatsappSession.status === 'Pairing QR Ready'
                      ? 'text-amber-300'
                      : 'text-rose-400'
                }`}
              >
                {hub.whatsappSession.status}
              </span>
            </div>

            <div className="flex flex-col items-center justify-center rounded-xl border border-slate-800 bg-[#060912] p-5">
              <DeterministicQrSvg seed={hub.whatsappSession.qrSeedToken} />
              <div className="mt-3 font-mono text-[11px] text-slate-400">
                Session Token: <span className="text-slate-200">{hub.whatsappSession.qrSeedToken}</span>
              </div>
              <div className="mt-1 text-xs text-slate-500">
                Open WhatsApp → Linked Devices → Scan QR to bind ISP billing alerts
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-slate-300">Linked ISP WhatsApp Number</label>
              <input
                type="text"
                disabled={!canConfigure}
                value={waLinkedPhone}
                onChange={(e) => setWaLinkedPhone(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100"
              />
            </div>

            {canConfigure && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  disabled={busyKey === 'wa-generate_qr'}
                  onClick={() => handleWaSessionAction('generate_qr')}
                  className="flex-1 whitespace-nowrap rounded-lg border border-slate-700 bg-[#0d1526] px-3 py-2 text-xs font-medium text-slate-200 hover:border-cyan-500/60"
                >
                  Refresh QR
                </button>
                <button
                  type="button"
                  disabled={busyKey === 'wa-confirm_pair'}
                  onClick={() => handleWaSessionAction('confirm_pair')}
                  className="flex-1 whitespace-nowrap rounded-lg bg-emerald-500 px-3 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400"
                >
                  Confirm Device Paired
                </button>
                {hub.whatsappSession.status !== 'Disconnected' && (
                  <button
                    type="button"
                    disabled={busyKey === 'wa-disconnect'}
                    onClick={() => handleWaSessionAction('disconnect')}
                    className="whitespace-nowrap rounded-lg border border-rose-500/40 px-3 py-2 text-xs font-medium text-rose-300 hover:bg-rose-500/10"
                  >
                    Unlink
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Template Dispatcher & Delivery Log */}
          <div className="space-y-4 lg:col-span-7">
            <form
              onSubmit={handleSendWhatsapp}
              className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4"
            >
              <div className="border-b border-slate-800 pb-3">
                <h2 className="text-sm font-semibold text-slate-100">
                  Approved WhatsApp Business Templates
                </h2>
                <p className="text-xs text-slate-400">
                  Auto-fills subscriber name, due amount, billing date, or OTT voucher code.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs text-slate-300">Message Template</label>
                  <select
                    value={waTemplateId}
                    onChange={(e) => setWaTemplateId(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 text-xs text-slate-100"
                  >
                    {hub.whatsappTemplates.map((t) => (
                      <option key={t.id} value={t.id}>
                        [{t.category}] {t.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-slate-300">Target Subscriber</label>
                  <select
                    value={waUserId}
                    onChange={(e) => setWaUserId(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 text-xs text-slate-100"
                  >
                    {subscribers.map((s) => (
                      <option key={s.userId} value={s.userId}>
                        {s.userId} — {s.fullName} ({s.phone})
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs text-slate-300">
                  Or Custom Phone Number Override (Optional)
                </label>
                <input
                  type="text"
                  value={waPhoneOverride}
                  onChange={(e) => setWaPhoneOverride(e.target.value)}
                  placeholder="+88017..."
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>

              <div className="rounded-lg border border-slate-800 bg-[#060912] p-3 text-xs text-slate-300">
                {hub.whatsappTemplates.find((t) => t.id === waTemplateId)?.body}
              </div>

              <button
                type="submit"
                disabled={busyKey === 'wa-send'}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {busyKey === 'wa-send' ? 'Sending...' : 'Send Template via WhatsApp Bridge'}
              </button>
            </form>

            <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#0b1220]">
              <div className="border-b border-slate-800 px-4 py-3 text-sm font-semibold text-slate-100">
                Recent WhatsApp Dispatch Log ({hub.whatsappLogs.length})
              </div>
              <div className="divide-y divide-slate-800/80 max-h-[280px] overflow-auto">
                {hub.whatsappLogs.map((log) => (
                  <div key={log.id} className="px-4 py-3 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-slate-100">
                        {log.recipientName}{' '}
                        <span className="font-mono text-slate-400">({log.recipientPhone})</span>
                      </span>
                      <span
                        className={`font-mono text-[11px] ${
                          log.status === 'Delivered' ? 'text-emerald-400' : 'text-amber-300'
                        }`}
                      >
                        {log.status} · {log.templateName}
                      </span>
                    </div>
                    <p className="mt-1 text-slate-400">{log.renderedPreview}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
};

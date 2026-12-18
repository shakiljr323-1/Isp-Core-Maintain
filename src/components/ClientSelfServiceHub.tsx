import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowUpRight,
  BarChart3,
  CalendarOff,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  Layers,
  Wifi,
} from 'lucide-react';
import {
  ClientSelfServiceRequestRecord,
  ClientWifiPrefRecord,
  portalOpsApi,
} from '../api/client';
import { useLanguage } from '../contexts/LanguageContext';
import type { PackagePlan, Subscriber } from '../types';

interface ClientSelfServiceHubProps {
  token: string;
  subscriber: Subscriber;
  packages: PackagePlan[];
  onRefresh: () => void | Promise<void>;
  onNotify: (msg: string) => void;
}

interface DailyGbPoint {
  dayLabel: string;
  downloadGb: number;
  uploadGb: number;
}

function buildMonthlyUsageSeries(sub: Subscriber): DailyGbPoint[] {
  const seedBase = sub.userId
    .split('')
    .reduce((acc, ch, idx) => acc + ch.charCodeAt(0) * (idx + 3), 0);
  const speedScale = Math.max(0.6, Math.min(3.2, (sub.speedMbps || 30) / 30));
  const now = new Date();
  const points: DailyGbPoint[] = [];

  for (let i = 13; i >= 0; i--) {
    const d = new Date(now.getTime() - i * 86400000);
    const wave = Math.sin((seedBase + i * 17) * 0.43) * 0.35 + 1;
    const weekendBoost = d.getDay() === 5 || d.getDay() === 6 ? 1.28 : 1;
    const dl = Number((11.5 * speedScale * wave * weekendBoost).toFixed(1));
    const ul = Number((dl * (0.21 + ((seedBase + i * 7) % 10) * 0.012)).toFixed(1));
    points.push({
      dayLabel: d.toLocaleDateString(undefined, { month: 'short', day: 'numeric' }),
      downloadGb: dl,
      uploadGb: ul,
    });
  }
  return points;
}

export const ClientSelfServiceHub: React.FC<ClientSelfServiceHubProps> = ({
  token,
  subscriber,
  packages,
  onRefresh,
  onNotify,
}) => {
  const { t } = useLanguage();
  const [subTab, setSubTab] = useState<'usage' | 'package' | 'wifi'>('usage');
  const [requests, setRequests] = useState<ClientSelfServiceRequestRecord[]>([]);
  const [wifiPref, setWifiPref] = useState<ClientWifiPrefRecord | null>(null);

  // Package Change & Vacation Pause Form State
  const [reqType, setReqType] = useState<'Package Change' | 'Vacation Pause'>('Package Change');
  const sortedPackages = useMemo(
    () => [...packages].sort((a, b) => a.speedMbps - b.speedMbps),
    [packages]
  );
  const [targetPkgId, setTargetPkgId] = useState<string>(
    sortedPackages.find((p) => p.speedMbps > subscriber.speedMbps)?.id || sortedPackages[0]?.id || ''
  );
  const [pauseDays, setPauseDays] = useState('15');
  const [effectiveDate, setEffectiveDate] = useState(() =>
    new Date(Date.now() + 86400000).toISOString().slice(0, 10)
  );
  const [reqNote, setReqNote] = useState('');
  const [submittingReq, setSubmittingReq] = useState(false);

  // Wi-Fi Form State
  const [ssid24, setSsid24] = useState(`${subscriber.fullName.split(' ')[0]}_Fiber_2.4G`);
  const [ssid5, setSsid5] = useState(`${subscriber.fullName.split(' ')[0]}_Fiber_5G`);
  const [guestEnabled, setGuestEnabled] = useState(false);
  const [guestSsid, setGuestSsid] = useState(`${subscriber.fullName.split(' ')[0]}_Guest`);
  const [newPassword, setNewPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [savingWifi, setSavingWifi] = useState(false);

  // Usage SVG hover index
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  useEffect(() => {
    if (!targetPkgId && sortedPackages[0]?.id) {
      setTargetPkgId(sortedPackages[0].id);
    }
  }, [sortedPackages, targetPkgId]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    portalOpsApi
      .getState(token)
      .then((res) => {
        if (!active) return;
        setRequests(res.clientRequests || []);
        if (res.clientWifi) {
          setWifiPref(res.clientWifi);
          setSsid24(res.clientWifi.ssid24);
          setSsid5(res.clientWifi.ssid5);
          setGuestEnabled(res.clientWifi.guestWifiEnabled);
          setGuestSsid(res.clientWifi.guestSsid);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token, subscriber.userId]);

  const usageSeries = useMemo(() => buildMonthlyUsageSeries(subscriber), [subscriber.userId, subscriber.speedMbps]);
  const totalDownloadGb = useMemo(
    () => Number(usageSeries.reduce((sum, p) => sum + p.downloadGb, 0).toFixed(1)),
    [usageSeries]
  );
  const totalUploadGb = useMemo(
    () => Number(usageSeries.reduce((sum, p) => sum + p.uploadGb, 0).toFixed(1)),
    [usageSeries]
  );
  const maxDailyGb = useMemo(
    () => Math.max(10, ...usageSeries.map((p) => p.downloadGb + p.uploadGb)),
    [usageSeries]
  );

  async function handleSubmitSelfService(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      const mockReq: ClientSelfServiceRequestRecord = {
        id: `csr-prev-${Date.now()}`,
        userId: subscriber.userId,
        subscriberName: subscriber.fullName,
        type: reqType,
        currentPackage: subscriber.packageName,
        requestedPackage:
          reqType === 'Package Change'
            ? sortedPackages.find((p) => p.id === targetPkgId)?.name
            : undefined,
        pauseDays: reqType === 'Vacation Pause' ? Number(pauseDays) || 15 : undefined,
        effectiveDate,
        note: reqNote.trim() || undefined,
        status: 'Pending',
        createdAt: new Date().toISOString(),
      };
      setRequests((prev) => [mockReq, ...prev]);
      setReqNote('');
      onNotify(`${reqType} request logged (preview).`);
      return;
    }

    setSubmittingReq(true);
    try {
      const res = await portalOpsApi.submitClientRequest(token, {
        userId: subscriber.userId,
        type: reqType,
        packageId: reqType === 'Package Change' ? targetPkgId : undefined,
        pauseDays: reqType === 'Vacation Pause' ? Math.max(7, Math.min(90, Number(pauseDays) || 15)) : undefined,
        effectiveDate,
        note: reqNote.trim() || undefined,
      });
      setRequests(res.clientRequests);
      setReqNote('');
      onNotify(res.message);
      await Promise.resolve(onRefresh());
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to submit request');
    } finally {
      setSubmittingReq(false);
    }
  }

  async function handleSaveWifi(e: React.FormEvent) {
    e.preventDefault();
    if (newPassword && newPassword.length < 8) {
      onNotify('Wi-Fi WPA2 password must be at least 8 characters.');
      return;
    }
    if (!token) {
      onNotify(`Wi-Fi SSID "${ssid24}" synced to ONU/Router (preview).`);
      setNewPassword('');
      return;
    }

    setSavingWifi(true);
    try {
      const res = await portalOpsApi.updateClientWifi(token, {
        userId: subscriber.userId,
        ssid24: ssid24.trim(),
        ssid5: ssid5.trim(),
        guestWifiEnabled: guestEnabled,
        guestSsid: guestSsid.trim(),
        newPassword: newPassword || undefined,
      });
      setWifiPref(res.clientWifi);
      setNewPassword('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update Home Wi-Fi');
    } finally {
      setSavingWifi(false);
    }
  }

  const activeHover = hoveredIdx !== null ? usageSeries[hoveredIdx] : null;

  return (
    <div className="noc-card rounded-xl p-5 space-y-5">
      {/* Header + Sub-Tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h3 className="text-sm font-bold text-slate-100">{t('cli.hubTitle')}</h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Track daily GB consumption, request instant plan upgrades or vacation pause, and manage Home Wi-Fi.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-slate-700 bg-[#080d18] p-1">
          <button
            type="button"
            onClick={() => setSubTab('usage')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'usage' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <BarChart3 className="h-3.5 w-3.5" />
            <span>GB Usage Chart</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('package')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'package' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Layers className="h-3.5 w-3.5" />
            <span>{t('cli.pkgTab')}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('wifi')}
            className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              subTab === 'wifi' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Wifi className="h-3.5 w-3.5" />
            <span>{t('cli.wifiTab')}</span>
          </button>
        </div>
      </div>

      {/* TAB 1: Monthly GB Usage Chart */}
      {subTab === 'usage' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3.5">
              <div className="text-[11px] text-slate-400">14-Day Download</div>
              <div className="mt-1 font-mono text-xl font-bold text-cyan-300 tabular-nums">
                {totalDownloadGb.toFixed(1)} GB
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                Avg {(totalDownloadGb / 14).toFixed(1)} GB / day
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3.5">
              <div className="text-[11px] text-slate-400">14-Day Upload</div>
              <div className="mt-1 font-mono text-xl font-bold text-emerald-300 tabular-nums">
                {totalUploadGb.toFixed(1)} GB
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                Avg {(totalUploadGb / 14).toFixed(1)} GB / day
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3.5">
              <div className="text-[11px] text-slate-400">Projected 30-Day Total</div>
              <div className="mt-1 font-mono text-xl font-bold text-slate-100 tabular-nums">
                {Math.round(((totalDownloadGb + totalUploadGb) / 14) * 30).toLocaleString()} GB
              </div>
              <div className="mt-0.5 text-[11px] text-emerald-400">Unlimited FUP · Zero Throttle</div>
            </div>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#080d18] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-slate-200">{t('cli.usageTitle')}</span>
              <div className="flex items-center gap-4 font-mono text-[11px] tabular-nums">
                {activeHover ? (
                  <span className="text-slate-200">
                    {activeHover.dayLabel}: <strong className="text-cyan-300">{activeHover.downloadGb} GB DL</strong> ·{' '}
                    <strong className="text-emerald-300">{activeHover.uploadGb} GB UL</strong>
                  </span>
                ) : (
                  <>
                    <span className="inline-flex items-center gap-1.5 text-slate-300">
                      <span className="h-2.5 w-2.5 rounded-sm bg-cyan-500" />
                      Download GB
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-slate-300">
                      <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                      Upload GB
                    </span>
                  </>
                )}
              </div>
            </div>

            <div className="w-full overflow-x-auto">
              <svg
                viewBox="0 0 700 185"
                className="h-44 w-full min-w-[460px]"
                role="img"
                aria-label="14-day Download and Upload GB usage chart"
              >
                {[0.25, 0.5, 0.75, 1].map((ratio) => {
                  const y = 152 - ratio * 132;
                  return (
                    <g key={ratio}>
                      <line x1="34" y1={y} x2="690" y2={y} stroke="#1e293b" strokeWidth="1" />
                      <text
                        x="28"
                        y={y + 3}
                        textAnchor="end"
                        fill="#64748b"
                        fontSize="9"
                        fontFamily="monospace"
                      >
                        {Math.round(maxDailyGb * ratio)}
                      </text>
                    </g>
                  );
                })}
                {usageSeries.map((pt, idx) => {
                  const slotW = (690 - 40) / usageSeries.length;
                  const x = 42 + idx * slotW;
                  const barW = Math.max(12, slotW - 14);
                  const dlH = Math.max(2, (pt.downloadGb / maxDailyGb) * 132);
                  const ulH = Math.max(2, (pt.uploadGb / maxDailyGb) * 132);
                  const isHover = hoveredIdx === idx;
                  return (
                    <g
                      key={pt.dayLabel}
                      onMouseEnter={() => setHoveredIdx(idx)}
                      onMouseLeave={() => setHoveredIdx(null)}
                      className="cursor-pointer"
                    >
                      <rect
                        x={x}
                        y={152 - dlH}
                        width={barW}
                        height={dlH}
                        rx="2"
                        fill={isHover ? '#22d3ee' : '#0891b2'}
                      />
                      <rect
                        x={x}
                        y={152 - dlH - ulH - 1}
                        width={barW}
                        height={ulH}
                        rx="2"
                        fill={isHover ? '#34d399' : '#10b981'}
                      />
                      {idx % 2 === 0 && (
                        <text
                          x={x + barW / 2}
                          y="170"
                          textAnchor="middle"
                          fill="#94a3b8"
                          fontSize="9"
                          fontFamily="monospace"
                        >
                          {pt.dayLabel}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: Package Upgrade / Downgrade & Vacation Pause */}
      {subTab === 'package' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form onSubmit={handleSubmitSelfService} className="space-y-3.5 lg:col-span-6">
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setReqType('Package Change')}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
                  reqType === 'Package Change'
                    ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-700 bg-[#080d18] text-slate-400 hover:text-slate-100'
                }`}
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
                <span>Upgrade / Downgrade</span>
              </button>
              <button
                type="button"
                onClick={() => setReqType('Vacation Pause')}
                className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
                  reqType === 'Vacation Pause'
                    ? 'border-amber-500/60 bg-amber-500/15 text-amber-200'
                    : 'border-slate-700 bg-[#080d18] text-slate-400 hover:text-slate-100'
                }`}
              >
                <CalendarOff className="h-3.5 w-3.5" />
                <span>Vacation Pause</span>
              </button>
            </div>

            {reqType === 'Package Change' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  Select Target Package (Current: {subscriber.packageName} · {subscriber.speedMbps} Mbps)
                </label>
                <select
                  value={targetPkgId}
                  onChange={(e) => setTargetPkgId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
                >
                  {sortedPackages.map((pkg) => (
                    <option key={pkg.id} value={pkg.id}>
                      {pkg.name} — {pkg.speedMbps} Mbps · ৳{pkg.monthlyFee.toLocaleString()}/mo
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  Pause Duration (7–90 Days, Billing Frozen During Pause)
                </label>
                <input
                  type="number"
                  min="7"
                  max="90"
                  value={pauseDays}
                  onChange={(e) => setPauseDays(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums"
                />
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-300">Effective Date</label>
                <input
                  type="date"
                  value={effectiveDate}
                  onChange={(e) => setEffectiveDate(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300">Note (Optional)</label>
                <input
                  type="text"
                  value={reqNote}
                  onChange={(e) => setReqNote(e.target.value)}
                  maxLength={240}
                  placeholder="e.g., Activate from 1st of next month"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={submittingReq}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>
                {submittingReq
                  ? 'Submitting...'
                  : reqType === 'Package Change'
                    ? 'Submit Package Change Request'
                    : 'Request Vacation Pause'}
              </span>
            </button>
          </form>

          <div className="rounded-lg border border-slate-800 bg-[#080d18] p-4 lg:col-span-6 space-y-2.5">
            <div className="text-xs font-bold text-slate-200">
              My Plan & Pause Requests ({requests.length})
            </div>
            {requests.length === 0 ? (
              <div className="py-6 text-center text-xs text-slate-500">
                No pending plan upgrades or vacation pause requests.
              </div>
            ) : (
              <div className="space-y-2">
                {requests.slice(0, 6).map((r) => (
                  <div
                    key={r.id}
                    className="flex items-start justify-between gap-3 rounded-md border border-slate-800 bg-[#0d1526] p-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-slate-100">
                        {r.type === 'Package Change'
                          ? `${r.currentPackage} → ${r.requestedPackage || 'New Plan'}`
                          : `Vacation Pause (${r.pauseDays} days)`}
                      </div>
                      <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                        Effective: {r.effectiveDate}
                        {r.requestedMonthlyFee ? ` · ৳${r.requestedMonthlyFee.toLocaleString()}/mo` : ''}
                      </div>
                    </div>
                    <span className="shrink-0 font-mono text-[11px] font-semibold text-amber-300">
                      {r.status}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Home Wi-Fi SSID & WPA2 Password Control */}
      {subTab === 'wifi' && (
        <form onSubmit={handleSaveWifi} className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-300">2.4 GHz Wi-Fi Name (SSID)</label>
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={32}
                  value={ssid24}
                  onChange={(e) => setSsid24(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300">5 GHz Wi-Fi Name (SSID)</label>
                <input
                  type="text"
                  maxLength={32}
                  value={ssid5}
                  onChange={(e) => setSsid5(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300">
                New WPA2-AES Wi-Fi Password (Leave blank to keep existing)
              </label>
              <div className="relative mt-1">
                <input
                  type={showPassword ? 'text' : 'password'}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  maxLength={63}
                  placeholder="Minimum 8 characters (letters + numbers)"
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 pr-10 font-mono text-xs text-slate-100"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-200"
                  aria-label="Toggle password visibility"
                >
                  {showPassword ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2.5">
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-200">
                <input
                  type="checkbox"
                  checked={guestEnabled}
                  onChange={(e) => setGuestEnabled(e.target.checked)}
                  className="h-3.5 w-3.5 accent-cyan-500"
                />
                <span>Enable Isolated Guest Wi-Fi Network</span>
              </label>
              {guestEnabled && (
                <input
                  type="text"
                  maxLength={32}
                  value={guestSsid}
                  onChange={(e) => setGuestSsid(e.target.value)}
                  placeholder="Guest SSID"
                  className="w-44 rounded border border-slate-700 bg-[#0d1526] px-2.5 py-1 font-mono text-[11px] text-slate-100"
                />
              )}
            </div>

            <button
              type="submit"
              disabled={savingWifi}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50"
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>{savingWifi ? 'Syncing via TR-069...' : 'Apply Wi-Fi Settings to Router'}</span>
            </button>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#080d18] p-4 lg:col-span-5 space-y-2.5 text-xs">
            <div className="font-bold text-slate-100">Active Router Sync Summary</div>
            <dl className="divide-y divide-slate-800/80">
              <div className="flex justify-between py-1.5">
                <dt className="text-slate-400">2.4GHz SSID</dt>
                <dd className="font-mono text-slate-200">{wifiPref?.ssid24 || ssid24}</dd>
              </div>
              <div className="flex justify-between py-1.5">
                <dt className="text-slate-400">5GHz SSID</dt>
                <dd className="font-mono text-slate-200">{wifiPref?.ssid5 || ssid5}</dd>
              </div>
              <div className="flex justify-between py-1.5">
                <dt className="text-slate-400">Guest Wi-Fi</dt>
                <dd className={guestEnabled ? 'font-mono text-emerald-400' : 'font-mono text-slate-500'}>
                  {guestEnabled ? `Enabled (${guestSsid})` : 'Disabled'}
                </dd>
              </div>
              <div className="flex justify-between py-1.5">
                <dt className="text-slate-400">WPA2 Password</dt>
                <dd className="font-mono text-slate-300">
                  {'•'.repeat(Math.min(12, wifiPref?.passwordLength || 10))} (Protected)
                </dd>
              </div>
              <div className="flex justify-between py-1.5">
                <dt className="text-slate-400">Last Updated</dt>
                <dd className="font-mono text-[11px] text-slate-400">
                  {wifiPref?.updatedAt ? new Date(wifiPref.updatedAt).toLocaleString() : 'Synced on ONU'}
                </dd>
              </div>
            </dl>
          </div>
        </form>
      )}
    </div>
  );
};

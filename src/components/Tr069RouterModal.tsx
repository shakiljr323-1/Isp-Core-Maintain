import React, { useEffect, useState } from 'react';
import {
  Activity,
  Cpu,
  Eye,
  EyeOff,
  Globe,
  Laptop,
  Power,
  RefreshCw,
  Router,
  Save,
  ShieldCheck,
  Smartphone,
  Tv,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { ispApi } from '../api/client';
import { Subscriber, Tr069RouterState } from '../types';

interface Tr069RouterModalProps {
  open: boolean;
  userId: string | null;
  subscriber?: Subscriber | null;
  initialRouter?: Tr069RouterState | null;
  token: string | null;
  onClose: () => void;
  onRequireAuth?: () => void;
  onUpdated?: () => void;
}

function formatUptime(sec: number): string {
  if (!sec || sec <= 0) return '0d 00h 00m';
  const days = Math.floor(sec / 86400);
  const hours = Math.floor((sec % 86400) / 3600);
  const mins = Math.floor((sec % 3600) / 60);
  return `${days}d ${String(hours).padStart(2, '0')}h ${String(mins).padStart(2, '0')}m`;
}

export const Tr069RouterModal: React.FC<Tr069RouterModalProps> = ({
  open,
  userId,
  subscriber,
  initialRouter,
  token,
  onClose,
  onRequireAuth,
  onUpdated,
}) => {
  const [router, setRouter] = useState<Tr069RouterState | null>(initialRouter || null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [rebooting, setRebooting] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const [showPass, setShowPass] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const [ssid24, setSsid24] = useState('');
  const [ssid5, setSsid5] = useState('');
  const [wifiPassword, setWifiPassword] = useState('');
  const [pppoeSecret, setPppoeSecret] = useState('');
  const [wifiEnabled, setWifiEnabled] = useState(true);

  const hydrateForm = (r: Tr069RouterState) => {
    setRouter(r);
    setSsid24(r.ssid24);
    setSsid5(r.ssid5);
    setWifiPassword(r.wifiPassword);
    setWifiEnabled(r.wifiEnabled);
  };

  useEffect(() => {
    if (!open || !userId) return;
    setNotice(null);
    setShowPass(false);
    if (initialRouter && initialRouter.userId.toUpperCase() === userId.toUpperCase()) {
      hydrateForm(initialRouter);
    }
    if (!token) return;

    let cancelled = false;
    setLoading(true);
    ispApi
      .getTr069Router(token, userId)
      .then((res) => {
        if (!cancelled) hydrateForm(res.router);
      })
      .catch((err) => {
        if (!cancelled) {
          setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Failed to load TR-069 CPE state.' });
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [open, userId, token]);

  if (!open || !userId) return null;

  const handleSaveWifi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onRequireAuth?.();
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const res = await ispApi.updateTr069Wifi(token, userId, {
        ssid24: ssid24.trim(),
        ssid5: ssid5.trim(),
        wifiPassword: wifiPassword.trim(),
        wifiEnabled,
        ...(pppoeSecret.trim() ? { pppoeSecret: pppoeSecret.trim() } : {}),
      });
      hydrateForm(res.router);
      setPppoeSecret('');
      setNotice({ type: 'ok', text: res.message });
      onUpdated?.();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Failed to push Wi-Fi settings.' });
    } finally {
      setSaving(false);
    }
  };

  const handleReboot = async () => {
    if (!token) {
      onRequireAuth?.();
      return;
    }
    setRebooting(true);
    setNotice(null);
    try {
      const res = await ispApi.rebootTr069Router(token, userId);
      hydrateForm(res.router);
      setNotice({ type: 'ok', text: res.message });
      onUpdated?.();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Failed to reboot CPE.' });
    } finally {
      setRebooting(false);
    }
  };

  const handleRefresh = async () => {
    if (!token) {
      onRequireAuth?.();
      return;
    }
    setRefreshing(true);
    setNotice(null);
    try {
      const res = await ispApi.refreshTr069Router(token, userId);
      hydrateForm(res.router);
      setNotice({ type: 'ok', text: res.message });
      onUpdated?.();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Inform poll failed.' });
    } finally {
      setRefreshing(false);
    }
  };

  const renderDeviceIcon = (hostname: string, band: string) => {
    const lower = hostname.toLowerCase();
    if (lower.includes('tv')) return <Tv className="h-3.5 w-3.5 text-amber-400" />;
    if (lower.includes('iphone') || lower.includes('phone') || lower.includes('android')) {
      return <Smartphone className="h-3.5 w-3.5 text-cyan-400" />;
    }
    if (band === 'LAN') return <Cpu className="h-3.5 w-3.5 text-emerald-400" />;
    return <Laptop className="h-3.5 w-3.5 text-sky-400" />;
  };

  return (
    <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
      <div className="relative flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#0b1222] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 bg-[#0d1526] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-400">
              <Router className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-base font-semibold text-white">
                  Remote Customer Router (TR-069 / ACS)
                </h3>
                {router && (
                  <span
                    className={`rounded px-2 py-0.5 text-[11px] font-medium whitespace-nowrap ${
                      router.acsStatus === 'Online'
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                        : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                    }`}
                  >
                    ACS {router.acsStatus}
                  </span>
                )}
              </div>
              <p className="truncate text-xs text-slate-400 font-mono">
                {userId} · {subscriber?.fullName || router?.subscriberName || 'Subscriber CPE'} ·{' '}
                {router ? `${router.manufacturer} ${router.model}` : 'Polling CWMP Inform...'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleRefresh}
              disabled={refreshing || loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-white disabled:opacity-50 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${refreshing ? 'animate-spin' : ''}`} />
              Poll Inform
            </button>
            <button
              type="button"
              onClick={handleReboot}
              disabled={rebooting || loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-1.5 text-xs font-medium text-rose-200 hover:bg-rose-500/25 disabled:opacity-50 whitespace-nowrap"
            >
              <Power className="h-3.5 w-3.5" />
              {rebooting ? 'Rebooting...' : 'Reboot Router'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Close TR-069 Panel"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {notice && (
            <div
              className={`rounded-lg border px-3.5 py-2.5 text-xs ${
                notice.type === 'ok'
                  ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                  : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
              }`}
            >
              {notice.text}
            </div>
          )}

          {loading && !router ? (
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              {[1, 2, 3, 4].map((i) => (
                <div key={i} className="h-20 animate-pulse rounded-lg border border-slate-800 bg-slate-900/60" />
              ))}
            </div>
          ) : router ? (
            <>
              {/* WAN & Hardware Telemetry Strip */}
              <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
                <div className="rounded-lg border border-slate-800 bg-[#0d1526] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-slate-400">
                    <Globe className="h-3.5 w-3.5 text-cyan-400" /> WAN IP / PPPoE
                  </div>
                  <div className="mt-1.5 font-mono text-sm font-semibold tabular-nums text-white">
                    {router.wanIp}
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[11px] text-slate-400">
                    GW {router.wanGateway} · {router.pppoeUsername}
                  </div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#0d1526] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-slate-400">
                    <Activity className="h-3.5 w-3.5 text-emerald-400" /> Uptime & Optical Rx
                  </div>
                  <div className="mt-1.5 font-mono text-sm font-semibold tabular-nums text-white">
                    {formatUptime(router.uptimeSeconds)}
                  </div>
                  <div
                    className={`mt-0.5 font-mono text-[11px] tabular-nums ${
                      router.rxPowerDbm <= -27
                        ? 'text-rose-400'
                        : router.rxPowerDbm <= -24
                          ? 'text-amber-400'
                          : 'text-emerald-400'
                    }`}
                  >
                    ONU Rx: {router.rxPowerDbm.toFixed(2)} dBm
                  </div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#0d1526] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-slate-400">
                    <Cpu className="h-3.5 w-3.5 text-amber-400" /> CPE Load (CPU / RAM)
                  </div>
                  <div className="mt-1.5 font-mono text-sm font-semibold tabular-nums text-white">
                    {router.cpuPct}% / {router.memoryPct}%
                  </div>
                  <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                    <div
                      className="h-full bg-cyan-500 transition-all"
                      style={{ width: `${Math.min(100, router.memoryPct)}%` }}
                    />
                  </div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#0d1526] p-3">
                  <div className="flex items-center gap-1.5 text-[11px] uppercase tracking-wider text-slate-400">
                    <ShieldCheck className="h-3.5 w-3.5 text-sky-400" /> Serial & Firmware
                  </div>
                  <div className="mt-1.5 truncate font-mono text-xs font-semibold text-white">
                    {router.serialNumber}
                  </div>
                  <div className="mt-0.5 truncate font-mono text-[11px] text-slate-400">
                    FW {router.firmwareVersion}
                  </div>
                </div>
              </div>

              {/* Remote Wi-Fi Settings Form */}
              <form
                onSubmit={handleSaveWifi}
                className="rounded-xl border border-slate-800 bg-[#0d1526] p-4 space-y-4"
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
                  <div className="flex items-center gap-2">
                    {wifiEnabled ? (
                      <Wifi className="h-4 w-4 text-cyan-400" />
                    ) : (
                      <WifiOff className="h-4 w-4 text-rose-400" />
                    )}
                    <h4 className="text-sm font-semibold text-white">
                      1-Click Remote Wi-Fi &amp; PPPoE Password Changer (TR-069 + MikroTik)
                    </h4>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={wifiEnabled}
                      onChange={(e) => setWifiEnabled(e.target.checked)}
                      className="h-4 w-4 rounded border-slate-700 bg-slate-900 accent-cyan-500"
                    />
                    Wi-Fi Radio Enabled
                  </label>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      2.4 GHz SSID ({router.channel24})
                    </label>
                    <input
                      type="text"
                      value={ssid24}
                      onChange={(e) => setSsid24(e.target.value)}
                      minLength={2}
                      maxLength={32}
                      required
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      5 GHz SSID ({router.channel5})
                    </label>
                    <input
                      type="text"
                      value={ssid5}
                      onChange={(e) => setSsid5(e.target.value)}
                      minLength={2}
                      maxLength={32}
                      required
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                      Wi-Fi WPA2/WPA3 Password
                    </label>
                    <div className="relative mt-1">
                      <input
                        type={showPass ? 'text' : 'password'}
                        value={wifiPassword}
                        onChange={(e) => setWifiPassword(e.target.value)}
                        minLength={8}
                        maxLength={63}
                        required
                        className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-3 pr-9 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPass((v) => !v)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                        aria-label="Toggle password visibility"
                      >
                        {showPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium uppercase tracking-wider text-amber-300">
                      New PPPoE Secret (Optional)
                    </label>
                    <input
                      type={showPass ? 'text' : 'password'}
                      value={pppoeSecret}
                      onChange={(e) => setPppoeSecret(e.target.value)}
                      minLength={6}
                      maxLength={48}
                      placeholder="Leave blank to keep current"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-white placeholder:text-slate-600 focus:border-amber-500 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                  <span className="font-mono text-[11px] text-slate-500">
                    Last ACS Inform: {new Date(router.lastInformAt).toLocaleString()}
                    {router.lastRebootAt ? ` · Last Reboot: ${new Date(router.lastRebootAt).toLocaleTimeString()}` : ''}
                  </span>
                  <button
                    type="submit"
                    disabled={saving}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 whitespace-nowrap"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? 'Pushing via TR-069...' : 'Push Wi-Fi & PPPoE Config'}
                  </button>
                </div>
              </form>

              {/* Connected Wi-Fi / LAN Devices Table */}
              <div className="rounded-xl border border-slate-800 bg-[#0d1526] overflow-hidden">
                <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
                  <h4 className="text-sm font-semibold text-white">
                    Connected Wi-Fi & LAN Clients ({router.connectedDevices.length})
                  </h4>
                  <span className="font-mono text-[11px] text-slate-400">
                    DHCP Lease & RSSI Live Table
                  </span>
                </div>

                {router.connectedDevices.length === 0 ? (
                  <div className="p-6 text-center text-xs text-slate-400">
                    No active Wi-Fi/LAN clients reported (router may be offline or customer line is suspended).
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-800 bg-slate-950/60 text-[11px] uppercase tracking-wider text-slate-400">
                        <tr>
                          <th className="px-4 py-2.5">Device Hostname</th>
                          <th className="px-4 py-2.5">MAC Address</th>
                          <th className="px-4 py-2.5">Local IP</th>
                          <th className="px-4 py-2.5">Band</th>
                          <th className="px-4 py-2.5 text-right">Signal (RSSI)</th>
                          <th className="px-4 py-2.5 text-right">PHY Rate</th>
                          <th className="px-4 py-2.5 text-right">Lease</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {router.connectedDevices.map((dev) => (
                          <tr key={dev.mac} className="hover:bg-slate-900/60">
                            <td className="px-4 py-2.5 font-medium text-white">
                              <div className="flex items-center gap-2">
                                {renderDeviceIcon(dev.hostname, dev.band)}
                                <span>{dev.hostname}</span>
                              </div>
                            </td>
                            <td className="px-4 py-2.5 font-mono text-slate-300">{dev.mac}</td>
                            <td className="px-4 py-2.5 font-mono tabular-nums text-slate-300">{dev.ipAddress}</td>
                            <td className="px-4 py-2.5">
                              <span
                                className={`rounded px-2 py-0.5 font-mono text-[10px] font-medium ${
                                  dev.band === '5GHz'
                                    ? 'bg-cyan-500/15 text-cyan-300'
                                    : dev.band === '2.4GHz'
                                      ? 'bg-amber-500/15 text-amber-300'
                                      : 'bg-emerald-500/15 text-emerald-300'
                                }`}
                              >
                                {dev.band}
                              </span>
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums">
                              {dev.band === 'LAN' ? (
                                <span className="text-emerald-400">Wired GbE</span>
                              ) : (
                                <span
                                  className={
                                    dev.signalDbm >= -55
                                      ? 'text-emerald-400'
                                      : dev.signalDbm >= -68
                                        ? 'text-amber-300'
                                        : 'text-rose-400'
                                  }
                                >
                                  {dev.signalDbm} dBm
                                </span>
                              )}
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-200">
                              {dev.rxRateMbps} Mbps
                            </td>
                            <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-400">
                              {dev.connectedSince}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="p-6 text-center text-xs text-slate-400">
              Unable to locate TR-069 CPE record for {userId}.
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

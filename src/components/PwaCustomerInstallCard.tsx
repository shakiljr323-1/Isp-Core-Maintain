import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Power,
  RefreshCw,
  Router,
  Save,
  Share,
  ShieldCheck,
  Smartphone,
  Wifi,
  WifiOff,
  X,
} from 'lucide-react';
import { ispApi } from '../api/client';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';
import type { Subscriber, Tr069RouterState } from '../types';

interface PwaCustomerInstallCardProps {
  token: string;
  subscriber: Subscriber;
  daysRemaining: number;
  onRefresh: () => void | Promise<void>;
  onNotify: (msg: string) => void;
}

export const PwaCustomerInstallCard: React.FC<PwaCustomerInstallCardProps> = ({
  token,
  subscriber,
  daysRemaining,
  onRefresh,
  onNotify,
}) => {
  const { canPromptNative, isIOS, isInstalled, promptInstall } = usePWAInstall();
  const isOnline = useOnlineStatus();
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [diagRunning, setDiagRunning] = useState(false);
  const [diagMessage, setDiagMessage] = useState<string | null>(null);

  // Inline 1-Click Customer Wi-Fi & PPPoE Password Changer
  const [cpe, setCpe] = useState<Tr069RouterState | null>(null);
  const [ssid24, setSsid24] = useState(`${subscriber.fullName.split(' ')[0] || 'MyFiber'}_2.4G`);
  const [ssid5, setSsid5] = useState(`${subscriber.fullName.split(' ')[0] || 'MyFiber'}_5G`);
  const [wifiPass, setWifiPass] = useState('');
  const [pppoeSecret, setPppoeSecret] = useState('');
  const [showSecrets, setShowSecrets] = useState(false);
  const [savingWifi, setSavingWifi] = useState(false);
  const [rebootingCpe, setRebootingCpe] = useState(false);

  useEffect(() => {
    if (!token || !subscriber.userId) return;
    let cancelled = false;
    ispApi
      .getTr069Router(token, subscriber.userId)
      .then((res) => {
        if (cancelled) return;
        setCpe(res.router);
        setSsid24(res.router.ssid24);
        setSsid5(res.router.ssid5);
        setWifiPass(res.router.wifiPassword);
      })
      .catch(() => {
        // Fallback preview values remain ready
      });
    return () => {
      cancelled = true;
    };
  }, [token, subscriber.userId]);

  const isLineOnline =
    subscriber.status !== 'Suspended' && subscriber.opticalHealth !== 'LOS / Critical';

  async function handleInstallClick() {
    if (canPromptNative) {
      const outcome = await promptInstall();
      if (outcome === 'accepted') {
        onNotify('FiberCore Customer App installed to your home screen.');
      }
      return;
    }
    setShowIosGuide(true);
  }

  async function handleRunSelfDiagnostic() {
    setDiagRunning(true);
    setDiagMessage(null);
    try {
      if (token) {
        const polled = await ispApi.pollSubscriberLaser(token, subscriber.id);
        const expiryNote =
          daysRemaining >= 0
            ? `${daysRemaining} day(s) left before ${subscriber.nextBillingDate}`
            : `Expired ${Math.abs(daysRemaining)} day(s) ago`;
        setDiagMessage(
          `PPPoE ${polled.status === 'Suspended' ? 'Suspended' : 'Online'} · Optical Rx ${polled.onuRxDbm.toFixed(2)} dBm (${polled.opticalHealth}) · ${expiryNote}`
        );
        await Promise.resolve(onRefresh());
      } else {
        setDiagMessage(
          `PPPoE ${isLineOnline ? 'Online' : 'Offline'} · Optical Rx ${subscriber.onuRxDbm.toFixed(2)} dBm (${subscriber.opticalHealth}) · Next bill ${subscriber.nextBillingDate}`
        );
      }
    } catch (err) {
      setDiagMessage(err instanceof Error ? err.message : 'Diagnostic check completed with warning.');
    } finally {
      setDiagRunning(false);
    }
  }

  async function handleSaveWifiAndPppoe(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onNotify('Sign in to your subscriber account to push Wi-Fi & PPPoE password changes.');
      return;
    }
    setSavingWifi(true);
    try {
      const res = await ispApi.updateTr069Wifi(token, subscriber.userId, {
        ssid24: ssid24.trim(),
        ssid5: ssid5.trim(),
        wifiPassword: wifiPass.trim(),
        wifiEnabled: true,
        ...(pppoeSecret.trim() ? { pppoeSecret: pppoeSecret.trim() } : {}),
      });
      setCpe(res.router);
      setPppoeSecret('');
      onNotify(res.message);
      await Promise.resolve(onRefresh());
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update Wi-Fi / PPPoE credentials');
    } finally {
      setSavingWifi(false);
    }
  }

  async function handleRebootRouter() {
    if (!token) {
      onNotify('Sign in to reboot your Wi-Fi router remotely.');
      return;
    }
    setRebootingCpe(true);
    try {
      const res = await ispApi.rebootTr069Router(token, subscriber.userId);
      setCpe(res.router);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Remote reboot failed');
    } finally {
      setRebootingCpe(false);
    }
  }

  return (
    <div className="space-y-5">
      {/* Offline Indicator */}
      {!isOnline && (
        <div
          role="status"
          className="flex items-center justify-between gap-3 rounded-xl border border-amber-500/40 bg-amber-950/40 px-4 py-3 text-xs text-amber-200"
        >
          <span className="inline-flex items-center gap-2 font-semibold">
            <WifiOff className="h-4 w-4 text-amber-400" />
            <span>Offline Mode — Showing cached subscriber diagnostics &amp; recent invoices.</span>
          </span>
          <span className="font-mono text-[11px] text-amber-300">PWA Cache Active</span>
        </div>
      )}

      {/* Top Strip: Install Customer App (PWA) + Self-Line Online/Expiry Diagnostics */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Installable Customer App (PWA) & Self-Line Diagnostic Card */}
        <div className="noc-card rounded-xl p-5 lg:col-span-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex items-start justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-500/35 bg-cyan-500/15 text-cyan-300">
                  <Smartphone className="h-4 w-4" />
                </div>
                <div>
                  <h3 className="font-display text-sm font-bold text-slate-100">
                    Install Customer App (PWA)
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    1-tap home screen app for bKash pay, line check &amp; Wi-Fi control
                  </p>
                </div>
              </div>
              {isInstalled ? (
                <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-400 whitespace-nowrap">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>Installed</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={() => void handleInstallClick()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-cyan-500 whitespace-nowrap"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{isIOS ? 'Add to Home' : 'Install App'}</span>
                </button>
              )}
            </div>

            {/* Self-Line Online / Expiry Diagnostics */}
            <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5 space-y-2.5">
              <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <span className="inline-flex items-center gap-1.5">
                  <Activity className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Self-Line Online &amp; Expiry Diagnostics</span>
                </span>
                <span
                  className={`font-mono font-bold ${
                    isLineOnline ? 'text-emerald-400' : 'text-rose-400'
                  }`}
                >
                  {isLineOnline ? 'LINE ONLINE' : 'LINE OFFLINE / DUE'}
                </span>
              </div>

              <div className="grid grid-cols-3 gap-2 font-mono text-xs tabular-nums">
                <div className="rounded border border-slate-800/80 bg-[#0d1526] p-2">
                  <div className="text-[10px] text-slate-500">Optical Rx</div>
                  <div
                    className={`font-bold ${
                      subscriber.opticalHealth === 'Optimal'
                        ? 'text-emerald-400'
                        : subscriber.opticalHealth === 'Weak Signal'
                          ? 'text-amber-400'
                          : 'text-rose-400'
                    }`}
                  >
                    {subscriber.onuRxDbm.toFixed(1)} dBm
                  </div>
                </div>
                <div className="rounded border border-slate-800/80 bg-[#0d1526] p-2">
                  <div className="text-[10px] text-slate-500">Expiry</div>
                  <div
                    className={`font-bold ${
                      daysRemaining <= 2 ? 'text-rose-400' : 'text-cyan-300'
                    }`}
                  >
                    {daysRemaining >= 0 ? `${daysRemaining}d left` : `${Math.abs(daysRemaining)}d over`}
                  </div>
                </div>
                <div className="rounded border border-slate-800/80 bg-[#0d1526] p-2">
                  <div className="text-[10px] text-slate-500">VIP Guard</div>
                  <div className="font-bold text-slate-200">
                    {subscriber.vipPostpaid ? 'Postpaid' : 'Prepaid'}
                  </div>
                </div>
              </div>

              {diagMessage && (
                <div className="rounded border border-cyan-500/30 bg-cyan-950/25 px-2.5 py-2 font-mono text-[11px] text-cyan-200">
                  {diagMessage}
                </div>
              )}
            </div>
          </div>

          <button
            type="button"
            disabled={diagRunning}
            onClick={() => void handleRunSelfDiagnostic()}
            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-60 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${diagRunning ? 'animate-spin' : ''}`} />
            <span>{diagRunning ? 'Checking OLT & PPPoE...' : 'Run Self-Line Online & Expiry Check'}</span>
          </button>
        </div>

        {/* 1-Click Customer Wi-Fi & PPPoE Password Changer Card */}
        <form
          onSubmit={handleSaveWifiAndPppoe}
          className="noc-card rounded-xl p-5 lg:col-span-7 space-y-4"
        >
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-500/35 bg-emerald-500/15 text-emerald-300">
                <Wifi className="h-4 w-4" />
              </div>
              <div>
                <h3 className="font-display text-sm font-bold text-slate-100">
                  1-Click Wi-Fi &amp; PPPoE Password Changer
                </h3>
                <p className="text-[11px] text-slate-400">
                  {cpe
                    ? `${cpe.manufacturer} ${cpe.model} · ACS ${cpe.acsStatus} · ${cpe.connectedDevices.length} devices connected`
                    : `Remote TR-069 / MikroTik CPE Control for ${subscriber.pppoeUsername}`}
                </p>
              </div>
            </div>

            <button
              type="button"
              disabled={rebootingCpe}
              onClick={() => void handleRebootRouter()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 whitespace-nowrap"
            >
              <Power className="h-3.5 w-3.5" />
              <span>{rebootingCpe ? 'Rebooting...' : 'Reboot Wi-Fi Router'}</span>
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300">
                2.4 GHz Wi-Fi Name (SSID)
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={32}
                value={ssid24}
                onChange={(e) => setSsid24(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300">
                5 GHz Wi-Fi Name (SSID)
              </label>
              <input
                type="text"
                required
                minLength={2}
                maxLength={32}
                value={ssid5}
                onChange={(e) => setSsid5(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300">
                Wi-Fi Password (min 8 chars)
              </label>
              <div className="relative mt-1">
                <input
                  type={showSecrets ? 'text' : 'password'}
                  required
                  minLength={8}
                  maxLength={63}
                  value={wifiPass}
                  onChange={(e) => setWifiPass(e.target.value)}
                  placeholder="Enter new Wi-Fi password"
                  className="w-full rounded-lg border border-slate-700 bg-[#090d16] py-2 pl-3 pr-9 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowSecrets((v) => !v)}
                  className="absolute right-2.5 top-2 text-slate-400 hover:text-white"
                  aria-label="Toggle password visibility"
                >
                  {showSecrets ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                </button>
              </div>
            </div>
            <div>
              <label className="flex items-center gap-1 text-[11px] font-semibold text-amber-300">
                <KeyRound className="h-3 w-3" />
                <span>New PPPoE Secret Password (Optional)</span>
              </label>
              <input
                type={showSecrets ? 'text' : 'password'}
                minLength={6}
                maxLength={48}
                value={pppoeSecret}
                onChange={(e) => setPppoeSecret(e.target.value)}
                placeholder={`PPPoE user: ${subscriber.pppoeUsername}`}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-400">
              <Router className="h-3.5 w-3.5 text-cyan-400" />
              <span>Changes sync remotely to ONU Wi-Fi &amp; MikroTik PPPoE secret</span>
            </span>
            <button
              type="submit"
              disabled={savingWifi}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{savingWifi ? 'Updating Router...' : 'Update Wi-Fi & PPPoE Now'}</span>
            </button>
          </div>
        </form>
      </div>

      {/* iOS / Manual Add-to-Home-Screen Guide Modal */}
      {showIosGuide && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="noc-card w-full max-w-sm rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-cyan-400" />
                <h4 className="font-display text-sm font-bold text-slate-100">
                  Install Customer Selfcare App
                </h4>
              </div>
              <button
                type="button"
                onClick={() => setShowIosGuide(false)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="space-y-2.5 text-xs text-slate-300 list-decimal pl-4">
              <li>
                Open this portal in <strong>Safari</strong> (iPhone/iPad) or <strong>Chrome</strong> (Android).
              </li>
              <li className="flex items-start gap-1.5">
                <span>
                  Tap the <Share className="inline h-3.5 w-3.5 text-cyan-400" /> <strong>Share</strong> or browser menu button.
                </span>
              </li>
              <li>
                Select <strong>Add to Home Screen</strong> and tap <strong>Add</strong> for instant 1-tap access to online bill pay, Wi-Fi controls, and line diagnostics.
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIosGuide(false)}
              className="w-full rounded-lg bg-cyan-600 py-2 text-xs font-bold text-white hover:bg-cyan-500"
            >
              Got It
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

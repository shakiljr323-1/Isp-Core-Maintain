import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  Gift,
  Power,
  RefreshCw,
  Send,
  ShieldCheck,
  Stethoscope,
  Ticket,
  Wifi,
  Zap,
} from 'lucide-react';
import { ispApi } from '../api/client';
import {
  ClientReferralRecord,
  FeatureFlagsConfig,
  Subscriber,
  TurboBoostRequest,
} from '../types';

interface ClientGrowthHubProps {
  token: string;
  subscriber: Subscriber;
  onOpenPayBill: (userId: string) => void;
  onRefresh: () => void | Promise<void>;
  onNotify: (msg: string) => void;
}

type ClientGrowthSubTab = 'diagnostics' | 'turbo' | 'referrals';

interface DiagnosisResult {
  headline: string;
  severity: 'ok' | 'warning' | 'critical';
  recommendedAction: string;
  onuRxDbm: number;
  accountStatus: string;
  speedMbps: number;
  activeOutage: string | null;
  ticketEligible: boolean;
  createdTicketId?: string;
}

const SYMPTOM_OPTIONS: Array<{
  id: string;
  title: string;
  ledHint: string;
  description: string;
}> = [
  {
    id: 'red_los',
    title: 'Red LOS LED Blinking',
    ledHint: 'LOS = Red',
    description: 'Fiber drop cable bend, break, or OLT optical loss detected on your ONU.',
  },
  {
    id: 'pon_blink',
    title: 'PON LED Blinking',
    ledHint: 'PON = Blinking',
    description: 'ONU is attempting to authenticate with the local POP OLT port.',
  },
  {
    id: 'green_no_net',
    title: 'Green PON, No Internet',
    ledHint: 'PON = Solid Green',
    description: 'Optical signal looks connected, but PPPoE session, DNS, or billing state needs check.',
  },
  {
    id: 'slow_wifi',
    title: 'Slow Speed / High Ping',
    ledHint: 'WAN = Normal',
    description: 'Checks optical attenuation, active line profile speed, and POP congestion.',
  },
];

export const ClientGrowthHub: React.FC<ClientGrowthHubProps> = ({
  token,
  subscriber,
  onOpenPayBill,
  onRefresh,
  onNotify,
}) => {
  const [loading, setLoading] = useState(true);
  const [flags, setFlags] = useState<FeatureFlagsConfig | null>(null);
  const [myReferralCode, setMyReferralCode] = useState<string>('');
  const [myReferrals, setMyReferrals] = useState<ClientReferralRecord[]>([]);
  const [myTurboBoosts, setMyTurboBoosts] = useState<TurboBoostRequest[]>([]);
  const [activeTab, setActiveTab] = useState<ClientGrowthSubTab>('diagnostics');

  // Self-Diagnostics state
  const [selectedSymptom, setSelectedSymptom] = useState<string>(SYMPTOM_OPTIONS[0].id);
  const [diagnosing, setDiagnosing] = useState(false);
  const [creatingTicket, setCreatingTicket] = useState(false);
  const [diagnosis, setDiagnosis] = useState<DiagnosisResult | null>(null);

  // Turbo Boost & Package Switcher state
  const [activatingBoost, setActivatingBoost] = useState(false);
  const [switchTargetMbps, setSwitchTargetMbps] = useState<number>(
    Math.max(subscriber.speedMbps + 25, 75)
  );

  // Referral state
  const [copiedCode, setCopiedCode] = useState(false);
  const [friendName, setFriendName] = useState('');
  const [friendPhone, setFriendPhone] = useState('');
  const [submittingReferral, setSubmittingReferral] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await ispApi.getGrowthOverview(token);
      setFlags(res.featureFlags);
      setMyReferralCode(res.myReferralCode || `REF-${subscriber.userId}`);
      setMyReferrals(res.myReferrals || []);
      setMyTurboBoosts(res.myTurboBoosts || []);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load smart self-care modules');
    } finally {
      setLoading(false);
    }
  }, [token, subscriber.userId, onNotify]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // Keep active sub-tab synchronized with enabled feature flags
  useEffect(() => {
    if (!flags) return;
    const isCurrentAllowed =
      (activeTab === 'diagnostics' && flags.clientSelfDiagnosticsEnabled) ||
      (activeTab === 'turbo' && flags.clientTurboBoostEnabled) ||
      (activeTab === 'referrals' && flags.clientReferralRewardsEnabled);
    if (!isCurrentAllowed) {
      if (flags.clientSelfDiagnosticsEnabled) setActiveTab('diagnostics');
      else if (flags.clientTurboBoostEnabled) setActiveTab('turbo');
      else if (flags.clientReferralRewardsEnabled) setActiveTab('referrals');
    }
  }, [flags, activeTab]);

  const handleRunDiagnosis = async (autoCreateTicket = false) => {
    if (autoCreateTicket) {
      setCreatingTicket(true);
    } else {
      setDiagnosing(true);
    }
    try {
      const res = await ispApi.runClientSelfDiagnosis(token, {
        symptom: selectedSymptom,
        autoCreateTicket,
      });
      setDiagnosis(res.diagnosis);
      if (res.diagnosis.createdTicketId) {
        onNotify(`Diagnostic ticket ${res.diagnosis.createdTicketId} automatically opened with NOC.`);
        await Promise.resolve(onRefresh());
      } else {
        onNotify('Live line diagnostic completed.');
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Diagnostic check failed');
    } finally {
      setDiagnosing(false);
      setCreatingTicket(false);
    }
  };

  const handleActivateBoost = async (
    requestType: '24h Turbo Boost' | 'Next-Month Package Switch',
    targetSpeedMbps: number
  ) => {
    setActivatingBoost(true);
    try {
      const res = await ispApi.activateClientTurboBoost(token, {
        requestType,
        targetSpeedMbps,
      });
      onNotify(res.message);
      await loadData();
      await Promise.resolve(onRefresh());
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to activate speed boost');
    } finally {
      setActivatingBoost(false);
    }
  };

  const handleSubmitReferral = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!friendName.trim() || !friendPhone.trim()) return;
    setSubmittingReferral(true);
    try {
      const res = await ispApi.submitClientReferral(token, {
        friendName: friendName.trim(),
        friendPhone: friendPhone.trim(),
      });
      onNotify(res.message);
      setFriendName('');
      setFriendPhone('');
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to submit referral');
    } finally {
      setSubmittingReferral(false);
    }
  };

  const handleCopyCode = () => {
    if (!myReferralCode) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(myReferralCode);
    }
    setCopiedCode(true);
    onNotify(`Referral code ${myReferralCode} copied to clipboard.`);
    setTimeout(() => setCopiedCode(false), 2000);
  };

  if (loading && !flags) {
    return (
      <div className="noc-card rounded-xl p-8 text-center text-sm text-slate-400">
        Loading smart self-care tools...
      </div>
    );
  }

  const enabledTabs: Array<{
    id: ClientGrowthSubTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }> = [];

  if (flags?.clientSelfDiagnosticsEnabled) {
    enabledTabs.push({ id: 'diagnostics', label: 'Fix My Line (Diagnostics)', icon: Stethoscope });
  }
  if (flags?.clientTurboBoostEnabled) {
    enabledTabs.push({ id: 'turbo', label: '24h Turbo Boost & Upgrade', icon: Zap });
  }
  if (flags?.clientReferralRewardsEnabled) {
    enabledTabs.push({ id: 'referrals', label: 'Refer & Earn ৳150', icon: Gift });
  }

  if (enabledTabs.length === 0) {
    return (
      <div className="noc-card rounded-xl border border-slate-800 p-8 text-center">
        <Power className="mx-auto h-8 w-8 text-slate-500" />
        <h3 className="mt-3 text-base font-semibold text-slate-200">
          Optional Self-Care Modules Currently Paused
        </h3>
        <p className="mx-auto mt-1.5 max-w-md text-xs text-slate-400">
          Self-Diagnostics, 24-Hour Turbo Speed Boost, and Referral Rewards are manually turned OFF by your ISP
          administrator right now. Your regular billing, optical meter, and support desk remain active.
        </p>
      </div>
    );
  }

  const isBillingRestricted = subscriber.status === 'Due' || subscriber.status === 'Suspended';
  const totalCreditedBdt = myReferrals
    .filter((r) => r.status === 'Credited')
    .reduce((acc, r) => acc + r.rewardBdt, 0);
  const pendingReferralsCount = myReferrals.filter((r) => r.status !== 'Credited').length;
  const activeTurbo = myTurboBoosts.find(
    (b) => b.requestType === '24h Turbo Boost' && b.status === 'Active'
  );

  return (
    <div className="space-y-6">
      {/* Header & Sub-tab Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-bold tracking-tight text-slate-100">
            Smart Line Care, Speed Boost & Rewards
          </h2>
          <p className="text-xs text-slate-400">
            Instant ONU optical diagnostics, 1-click 24-hour speed turbo, and neighbor referral bill credits.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#0b1222] p-1">
            {enabledTabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                    isActive
                      ? 'bg-cyan-500 font-semibold text-slate-950'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <button
            type="button"
            onClick={() => void loadData()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0d1526] px-3 py-2 text-xs font-medium text-slate-300 hover:text-white"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>
      </div>

      {/* PANEL 1: SELF-DIAGNOSTIC TROUBLESHOOTER */}
      {activeTab === 'diagnostics' && flags?.clientSelfDiagnosticsEnabled && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="noc-card rounded-xl p-5 lg:col-span-7">
            <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  Step 1 — Select What You See on Your ONU / Router
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  We inspect your live OLT optical Rx power, billing state, and POP outage monitor in real time.
                </p>
              </div>
              <span className="font-mono text-xs font-semibold text-cyan-300 tabular-nums">
                {subscriber.onuRxDbm.toFixed(2)} dBm
              </span>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              {SYMPTOM_OPTIONS.map((opt) => {
                const selected = selectedSymptom === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setSelectedSymptom(opt.id)}
                    className={`rounded-xl border p-4 text-left transition-colors ${
                      selected
                        ? 'border-cyan-500/70 bg-cyan-500/10 text-slate-100'
                        : 'border-slate-800 bg-[#0b1222] text-slate-300 hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-slate-100">{opt.title}</span>
                      <span className="font-mono text-[10px] text-slate-400">{opt.ledHint}</span>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                      {opt.description}
                    </p>
                  </button>
                );
              })}
            </div>

            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                disabled={diagnosing}
                onClick={() => void handleRunDiagnosis(false)}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
              >
                <Activity className="h-4 w-4" />
                <span>{diagnosing ? 'Scanning ONU & POP...' : 'Run Live Line Diagnostics'}</span>
              </button>

              <button
                type="button"
                disabled={creatingTicket}
                onClick={() => void handleRunDiagnosis(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-[#0d1526] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/50 hover:text-white disabled:opacity-60"
              >
                <Ticket className="h-4 w-4 text-amber-400" />
                <span>{creatingTicket ? 'Opening NOC Ticket...' : 'Diagnose & Auto-Open Ticket'}</span>
              </button>
            </div>
          </div>

          <div className="noc-card rounded-xl p-5 lg:col-span-5">
            <h3 className="border-b border-slate-800 pb-3 text-sm font-semibold text-slate-100">
              Step 2 — Live Diagnostic Verdict
            </h3>

            {!diagnosis ? (
              <div className="py-10 text-center">
                <Stethoscope className="mx-auto h-7 w-7 text-slate-600" />
                <p className="mt-3 text-xs text-slate-400">
                  Choose an ONU LED symptom on the left and click{' '}
                  <span className="font-semibold text-slate-200">Run Live Line Diagnostics</span> to inspect your
                  fiber path.
                </p>
              </div>
            ) : (
              <div className="mt-4 space-y-4">
                <div
                  className={`rounded-lg border p-4 ${
                    diagnosis.severity === 'critical'
                      ? 'border-rose-500/40 bg-rose-500/10'
                      : diagnosis.severity === 'warning'
                        ? 'border-amber-500/40 bg-amber-500/10'
                        : 'border-emerald-500/40 bg-emerald-500/10'
                  }`}
                >
                  <div className="flex items-start gap-2.5">
                    {diagnosis.severity === 'ok' ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <AlertTriangle
                        className={`mt-0.5 h-4 w-4 shrink-0 ${
                          diagnosis.severity === 'critical' ? 'text-rose-400' : 'text-amber-400'
                        }`}
                      />
                    )}
                    <div>
                      <div className="text-xs font-bold text-slate-100">{diagnosis.headline}</div>
                      <p className="mt-1 text-xs leading-relaxed text-slate-300">
                        {diagnosis.recommendedAction}
                      </p>
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 text-xs">
                  <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-3">
                    <div className="text-[11px] text-slate-400">Optical Rx Power</div>
                    <div
                      className={`mt-1 font-mono text-sm font-bold tabular-nums ${
                        diagnosis.onuRxDbm <= -28
                          ? 'text-rose-400'
                          : diagnosis.onuRxDbm <= -25
                            ? 'text-amber-400'
                            : 'text-emerald-400'
                      }`}
                    >
                      {diagnosis.onuRxDbm.toFixed(2)} dBm
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-3">
                    <div className="text-[11px] text-slate-400">Account & Profile</div>
                    <div className="mt-1 font-mono text-sm font-bold text-slate-100 tabular-nums">
                      {diagnosis.accountStatus} · {diagnosis.speedMbps}M
                    </div>
                  </div>
                </div>

                {diagnosis.activeOutage && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-3 py-2.5 text-xs text-amber-200">
                    <span className="font-semibold">Active POP Notice:</span> {diagnosis.activeOutage}
                  </div>
                )}

                {diagnosis.createdTicketId && (
                  <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-200">
                    NOC Ticket <span className="font-mono font-bold">{diagnosis.createdTicketId}</span> has been
                    dispatched with your live Rx dBm snapshot.
                  </div>
                )}

                {diagnosis.ticketEligible && !diagnosis.createdTicketId && (
                  <button
                    type="button"
                    disabled={creatingTicket}
                    onClick={() => void handleRunDiagnosis(true)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-60"
                  >
                    <Ticket className="h-4 w-4" />
                    <span>{creatingTicket ? 'Dispatching Ticket...' : 'Auto-Open Priority Fiber Ticket'}</span>
                  </button>
                )}

                {isBillingRestricted && (
                  <button
                    type="button"
                    onClick={() => onOpenPayBill(subscriber.userId)}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#E2136E] px-4 py-2.5 text-xs font-bold text-white hover:opacity-95"
                  >
                    <CreditCard className="h-4 w-4" />
                    <span>Clear Due Balance (৳{subscriber.dueAmount.toLocaleString()})</span>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      )}

      {/* PANEL 2: 24-HOUR TURBO SPEED BOOST & PACKAGE SWITCHER */}
      {activeTab === 'turbo' && flags?.clientTurboBoostEnabled && (
        <div className="space-y-6">
          {isBillingRestricted && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 p-4">
              <div className="flex items-start gap-3">
                <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
                <div>
                  <div className="text-xs font-bold text-rose-200">
                    Turbo Boost Locked — Account Status is {subscriber.status}
                  </div>
                  <p className="mt-0.5 text-xs text-rose-200/80">
                    Clear your due amount (৳{subscriber.dueAmount.toLocaleString()}) to unlock instant 24-hour
                    speed boosts or package upgrades.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => onOpenPayBill(subscriber.userId)}
                className="inline-flex items-center gap-2 rounded-lg bg-[#E2136E] px-4 py-2 text-xs font-bold text-white hover:opacity-95"
              >
                <CreditCard className="h-3.5 w-3.5" />
                <span>Pay Now</span>
              </button>
            </div>
          )}

          {activeTurbo && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-4">
              <div className="flex items-center gap-3">
                <Zap className="h-5 w-5 text-emerald-400" />
                <div>
                  <div className="text-xs font-bold text-emerald-200">
                    24-Hour Turbo Active: {activeTurbo.targetSpeedMbps} Mbps
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-emerald-200/80 tabular-nums">
                    Base {activeTurbo.fromSpeedMbps} Mbps → Boosted {activeTurbo.targetSpeedMbps} Mbps
                    {activeTurbo.expiresAt
                      ? ` · Expires ${new Date(activeTurbo.expiresAt).toLocaleString()}`
                      : ''}
                  </div>
                </div>
              </div>
              <span className="font-mono text-xs font-bold text-emerald-300 tabular-nums">
                +৳{activeTurbo.feeBdt} billed
              </span>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
            {/* Instant +50 Mbps 24h Boost */}
            <div className="noc-card flex flex-col justify-between rounded-xl p-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-cyan-300">24-Hour Turbo Add-On</span>
                  <span className="font-mono text-sm font-bold text-slate-100 tabular-nums">৳99</span>
                </div>
                <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
                  {subscriber.speedMbps + 50} Mbps
                </div>
                <p className="mt-1.5 text-xs text-slate-400">
                  Instant +50 Mbps boost on top of your current {subscriber.speedMbps} Mbps plan for 24 hours.
                  Ideal for large downloads, live matches, or video uploads.
                </p>
              </div>
              <button
                type="button"
                disabled={isBillingRestricted || activatingBoost}
                onClick={() => void handleActivateBoost('24h Turbo Boost', subscriber.speedMbps + 50)}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Zap className="h-4 w-4" />
                <span>{activatingBoost ? 'Applying MikroTik Profile...' : 'Activate +50 Mbps (24h)'}</span>
              </button>
            </div>

            {/* Instant 100+ Mbps Max Gaming/4K Boost */}
            <div className="noc-card flex flex-col justify-between rounded-xl p-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-amber-300">Max 4K / Gaming Turbo</span>
                  <span className="font-mono text-sm font-bold text-slate-100 tabular-nums">৳149</span>
                </div>
                <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
                  {Math.max(subscriber.speedMbps + 100, 150)} Mbps
                </div>
                <p className="mt-1.5 text-xs text-slate-400">
                  Priority low-latency queue burst up to {Math.max(subscriber.speedMbps + 100, 150)} Mbps for 24
                  hours, then automatically reverts to {subscriber.speedMbps} Mbps.
                </p>
              </div>
              <button
                type="button"
                disabled={isBillingRestricted || activatingBoost}
                onClick={() =>
                  void handleActivateBoost('24h Turbo Boost', Math.max(subscriber.speedMbps + 100, 150))
                }
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-amber-500/50 bg-amber-500/15 px-4 py-2.5 text-xs font-bold text-amber-300 hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <Zap className="h-4 w-4" />
                <span>Activate Max Turbo (24h)</span>
              </button>
            </div>

            {/* Next-Month Package Switcher */}
            <div className="noc-card flex flex-col justify-between rounded-xl p-5">
              <div>
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-emerald-300">Next-Month Package Upgrade</span>
                  <span className="font-mono text-xs text-slate-400">Effective next cycle</span>
                </div>
                <div className="mt-3">
                  <label className="block text-[11px] font-medium text-slate-400">
                    Target Monthly Speed (Mbps)
                  </label>
                  <select
                    value={switchTargetMbps}
                    onChange={(e) => setSwitchTargetMbps(Number(e.target.value))}
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    {[50, 75, 100, 150, 200, 300].map((sp) => (
                      <option key={sp} value={sp}>
                        {sp} Mbps Monthly Package
                      </option>
                    ))}
                  </select>
                </div>
                <p className="mt-2 text-xs text-slate-400">
                  Zero switching fee. NOC automatically updates your MikroTik PPPoE profile on your next renewal
                  date ({subscriber.nextBillingDate}).
                </p>
              </div>
              <button
                type="button"
                disabled={isBillingRestricted || activatingBoost}
                onClick={() => void handleActivateBoost('Next-Month Package Switch', switchTargetMbps)}
                className="mt-5 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/25 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <ArrowUpRight className="h-4 w-4" />
                <span>Schedule {switchTargetMbps} Mbps Switch</span>
              </button>
            </div>
          </div>

          {/* Boost & Switch History Table */}
          <div className="noc-card overflow-hidden rounded-xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-100">My Turbo Boost & Upgrade History</h3>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {myTurboBoosts.length} record{myTurboBoosts.length === 1 ? '' : 's'}
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 bg-[#0b1222] text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Type</th>
                    <th className="px-4 py-3">Speed Change</th>
                    <th className="px-4 py-3">Fee</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Activated / Expiry</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {myTurboBoosts.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-6 text-center text-slate-500">
                        No turbo boosts or package switches requested yet.
                      </td>
                    </tr>
                  ) : (
                    myTurboBoosts.map((b) => (
                      <tr key={b.id} className="hover:bg-slate-800/25">
                        <td className="px-4 py-3 font-medium text-slate-200">{b.requestType}</td>
                        <td className="px-4 py-3 font-mono text-cyan-300 tabular-nums">
                          {b.fromSpeedMbps}M → {b.targetSpeedMbps}M
                        </td>
                        <td className="px-4 py-3 font-mono text-slate-200 tabular-nums">
                          ৳{b.feeBdt.toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-mono text-[11px] font-semibold ${
                              b.status === 'Active'
                                ? 'text-emerald-400'
                                : b.status === 'Scheduled'
                                  ? 'text-cyan-300'
                                  : 'text-slate-400'
                            }`}
                          >
                            {b.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-400 tabular-nums">
                          {new Date(b.createdAt).toLocaleDateString()}
                          {b.expiresAt ? ` · exp ${new Date(b.expiresAt).toLocaleDateString()}` : ''}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* PANEL 3: SMART REFERRAL REWARDS */}
      {activeTab === 'referrals' && flags?.clientReferralRewardsEnabled && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div className="noc-card rounded-xl p-5">
              <div className="text-xs font-semibold text-cyan-300">Your Personal Referral Code</div>
              <div className="mt-2 flex items-center justify-between gap-2 rounded-lg border border-slate-700 bg-[#0b1222] px-4 py-3">
                <span className="font-mono text-lg font-bold tracking-wider text-white">
                  {myReferralCode}
                </span>
                <button
                  type="button"
                  onClick={handleCopyCode}
                  className="inline-flex items-center gap-1.5 rounded-md bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25"
                >
                  {copiedCode ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  <span>{copiedCode ? 'Copied' : 'Copy'}</span>
                </button>
              </div>
              <p className="mt-3 text-xs leading-relaxed text-slate-400">
                Invite a neighbor or office in your building. Once their fiber line is installed and activated,{' '}
                <span className="font-semibold text-emerald-300">৳150 bill credit</span> is automatically deducted
                from your next monthly invoice.
              </p>

              <div className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-800 pt-4">
                <div>
                  <div className="text-[11px] text-slate-400">Total Earned Credit</div>
                  <div className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
                    ৳{totalCreditedBdt.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-slate-400">Pending Installations</div>
                  <div className="mt-1 font-mono text-xl font-bold text-amber-300 tabular-nums">
                    {pendingReferralsCount}
                  </div>
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmitReferral} className="noc-card space-y-3 rounded-xl p-5">
              <h3 className="text-sm font-semibold text-slate-100">Refer a Neighbor / Friend</h3>
              <div>
                <label className="block text-[11px] font-medium text-slate-400">Friend Full Name</label>
                <input
                  type="text"
                  required
                  value={friendName}
                  onChange={(e) => setFriendName(e.target.value)}
                  placeholder="e.g., Tanvir Hossain (Flat 5B)"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-slate-400">Mobile Number</label>
                <input
                  type="text"
                  required
                  value={friendPhone}
                  onChange={(e) => setFriendPhone(e.target.value)}
                  placeholder="017XXXXXXXX"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={submittingReferral}
                className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
              >
                <Send className="h-3.5 w-3.5" />
                <span>{submittingReferral ? 'Submitting...' : 'Submit Referral for ৳150 Credit'}</span>
              </button>
            </form>
          </div>

          <div className="noc-card overflow-hidden rounded-xl lg:col-span-7">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <div className="flex items-center gap-2">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <h3 className="text-sm font-semibold text-slate-100">My Referral Tracker</h3>
              </div>
              <span className="font-mono text-xs text-slate-400 tabular-nums">
                {myReferrals.length} referred
              </span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 bg-[#0b1222] text-[11px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="px-4 py-3">Friend</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Reward</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {myReferrals.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                        <Wifi className="mx-auto mb-2 h-5 w-5 text-slate-600" />
                        No referrals submitted yet. Share your code or register a neighbor on the left.
                      </td>
                    </tr>
                  ) : (
                    myReferrals.map((ref) => (
                      <tr key={ref.id} className="hover:bg-slate-800/25">
                        <td className="px-4 py-3 font-medium text-slate-200">{ref.friendName}</td>
                        <td className="px-4 py-3 font-mono text-slate-300">{ref.friendPhone}</td>
                        <td className="px-4 py-3 font-mono font-semibold text-emerald-400 tabular-nums">
                          ৳{ref.rewardBdt}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`font-mono text-[11px] font-semibold ${
                              ref.status === 'Credited' ? 'text-emerald-400' : 'text-amber-300'
                            }`}
                          >
                            {ref.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-mono text-[11px] text-slate-400 tabular-nums">
                          {new Date(ref.createdAt).toLocaleDateString()}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

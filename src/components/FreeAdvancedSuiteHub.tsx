import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeftRight,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Flame,
  Gamepad2,
  Gauge,
  Globe,
  HeartHandshake,
  Lock,
  MessageCircle,
  Moon,
  Radio,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Sparkles,
  Terminal,
  Wrench,
  Zap,
} from 'lucide-react';
import { ispApi } from '../api/client';
import { FieldOpticalCalculatorsSuite } from './FieldOpticalCalculatorsSuite';
import {
  ChurnRiskRecord,
  IigUpstreamLink,
  LookingGlassProbeResult,
  PopStation,
  PortalRole,
  RetentionActionRecord,
  RogueSharingAlert,
  Subscriber,
  WalledGardenConfig,
  WhatsappReminderLog,
} from '../types';

export type FreeSuiteTab =
  | 'looking-glass'
  | 'anti-sharing'
  | 'whatsapp-grace'
  | 'optical-toolkit'
  | 'churn-winback';

interface FreeAdvancedSuiteHubProps {
  token: string;
  activeRole: PortalRole;
  initialTab?: FreeSuiteTab;
  selectedPopId: string;
  assignedPopId?: string;
  companyName: string;
  popStations: PopStation[];
  subscribers: Subscriber[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

const SPLITTER_LOSS_DB: Record<string, number> = {
  'None (0 dB)': 0,
  '1:2 (3.5 dB)': 3.5,
  '1:4 (7.2 dB)': 7.2,
  '1:8 (10.5 dB)': 10.5,
  '1:16 (13.8 dB)': 13.8,
  '1:32 (17.2 dB)': 17.2,
  '1:64 (20.5 dB)': 20.5,
};

const TIA_598_CORES = [
  { core: 1, name: 'Blue', hex: '#2563eb', text: 'text-white', usage: 'Primary OLT Uplink / Core 1' },
  { core: 2, name: 'Orange', hex: '#f97316', text: 'text-white', usage: 'Redundant Ring / Core 2' },
  { core: 3, name: 'Green', hex: '#16a34a', text: 'text-white', usage: 'PON Distribution 1' },
  { core: 4, name: 'Brown', hex: '#78350f', text: 'text-white', usage: 'PON Distribution 2' },
  { core: 5, name: 'Slate (Grey)', hex: '#64748b', text: 'text-white', usage: 'PON Distribution 3' },
  { core: 6, name: 'White', hex: '#f8fafc', text: 'text-slate-900', usage: 'PON Distribution 4' },
  { core: 7, name: 'Red', hex: '#dc2626', text: 'text-white', usage: 'Corporate DIA Dedicated' },
  { core: 8, name: 'Black', hex: '#0f172a', text: 'text-white', usage: 'Corporate / Dark Fiber' },
  { core: 9, name: 'Yellow', hex: '#eab308', text: 'text-slate-950', usage: 'Backhaul / NTTN' },
  { core: 10, name: 'Violet', hex: '#7c3aed', text: 'text-white', usage: 'Reseller Trunk' },
  { core: 11, name: 'Rose (Pink)', hex: '#f472b6', text: 'text-slate-950', usage: 'Spare / Monitoring' },
  { core: 12, name: 'Aqua', hex: '#06b6d4', text: 'text-slate-950', usage: 'OTDR Test / Spare' },
];

function decodeOnuPrefix(raw: string): { vendor: string; tech: string; note: string } | null {
  const clean = raw.trim().toUpperCase().replace(/[:-]/g, '');
  if (clean.length < 4) return null;
  if (clean.startsWith('HWTC') || clean.startsWith('48575443')) {
    return { vendor: 'Huawei Technologies', tech: 'GPON / XPON ONU', note: 'Supports OMCI Auto-Discovery & TR-069 CWMP.' };
  }
  if (clean.startsWith('ZTEG') || clean.startsWith('5A544547')) {
    return { vendor: 'ZTE Corporation', tech: 'GPON / EPON ONT', note: 'Compatible with ZTE C300/C320 & VSOL Multi-Vendor OLT.' };
  }
  if (clean.startsWith('VSO') || clean.startsWith('VSOL') || clean.startsWith('F42853')) {
    return { vendor: 'VSOL / V-Solution', tech: 'XPON Dual-Mode ONU', note: 'Auto-switches between EPON & GPON; native BD ISP standard.' };
  }
  if (clean.startsWith('BDCM') || clean.startsWith('00E00F')) {
    return { vendor: 'BDCOM Online', tech: 'EPON / GPON ONU', note: 'Supports BDCOM P3310 / GP3600 SNMP optical polling.' };
  }
  if (clean.startsWith('CDTC') || clean.startsWith('E067B3')) {
    return { vendor: 'C-Data Technology', tech: 'GPON / XPON ONT', note: 'High-compatibility budget ONT; check -26 dBm threshold.' };
  }
  if (clean.startsWith('D80D17') || clean.startsWith('50C7BF') || clean.startsWith('B09575')) {
    return { vendor: 'TP-Link Router (CPE)', tech: 'Wi-Fi Router MAC', note: 'Customer Wi-Fi router behind ONU; bind Caller-ID to prevent sharing.' };
  }
  if (clean.startsWith('D4CA6D') || clean.startsWith('488F5A') || clean.startsWith('CC2DE0')) {
    return { vendor: 'MikroTik RouterBOARD', tech: 'CPE / Core Router', note: 'RouterOS device detected; check for unauthorized sub-NAT routing.' };
  }
  return { vendor: 'Generic / OUI Unlisted', tech: 'Ethernet / XPON Device', note: 'Verify ONU serial label or PPPoE Caller-ID directly on OLT.' };
}

function normalizeWhatsappPhone(phone: string): string {
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('880')) return digits;
  if (digits.startsWith('0')) return `88${digits}`;
  return `880${digits}`;
}

export const FreeAdvancedSuiteHub: React.FC<FreeAdvancedSuiteHubProps> = ({
  token,
  activeRole,
  initialTab = 'looking-glass',
  selectedPopId,
  assignedPopId,
  companyName,
  popStations,
  subscribers,
  onRefresh,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<FreeSuiteTab>(initialTab);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Overview state from backend
  const [iigUpstreams, setIigUpstreams] = useState<IigUpstreamLink[]>([]);
  const [latencyMatrix, setLatencyMatrix] = useState<
    Array<{
      popId: string;
      popCode: string;
      popName: string;
      bdixMs: number;
      ggcMetaMs: number;
      singaporeIigMs: number;
      pubgValorantMs: number;
    }>
  >([]);
  const [lookingGlassTargets, setLookingGlassTargets] = useState<
    Array<{ key: string; label: string; host: string; asn: string }>
  >([]);
  const [rogueAlerts, setRogueAlerts] = useState<RogueSharingAlert[]>([]);
  const [walledConfig, setWalledConfig] = useState<WalledGardenConfig | null>(null);
  const [reminderLogs, setReminderLogs] = useState<WhatsappReminderLog[]>([]);
  const [churnRisks, setChurnRisks] = useState<ChurnRiskRecord[]>([]);
  const [retentionActions, setRetentionActions] = useState<RetentionActionRecord[]>([]);

  // Tab 1: Looking Glass controls
  const [lgPopId, setLgPopId] = useState<string>(
    assignedPopId || (selectedPopId !== 'ALL' ? selectedPopId : popStations[0]?.id || 'pop-mirpur-01')
  );
  const [lgTargetKey, setLgTargetKey] = useState<string>('pubg-sg');
  const [lgCustomTarget, setLgCustomTarget] = useState<string>('');
  const [lgProbeType, setLgProbeType] = useState<'ping' | 'traceroute' | 'mtr' | 'bgp'>('mtr');
  const [lgResult, setLgResult] = useState<LookingGlassProbeResult | null>(null);

  // Tab 3: WhatsApp & Walled Garden local edit state
  const [graceDaysInput, setGraceDaysInput] = useState<number>(3);
  const [graceSpeedInput, setGraceSpeedInput] = useState<string>('512k/512k');
  const [waLang, setWaLang] = useState<'bn' | 'en'>('bn');
  const [copiedUserId, setCopiedUserId] = useState<string | null>(null);

  // Tab 4: Optical Power Budget Calculator (100% Free Client-Side)
  const [oltTxDbm, setOltTxDbm] = useState<number>(5.0);
  const [fiberKm, setFiberKm] = useState<number>(3.2);
  const [budgetWavelength, setBudgetWavelength] = useState<1310 | 1490 | 1550 | 1625>(1490);
  const [stage1Splitter, setStage1Splitter] = useState<string>('1:8 (10.5 dB)');
  const [stage2Splitter, setStage2Splitter] = useState<string>('1:8 (10.5 dB)');
  const [fusionSplices, setFusionSplices] = useState<number>(4);
  const [connectors, setConnectors] = useState<number>(2);
  const [onuQuery, setOnuQuery] = useState<string>('VSOL9A44C102');

  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  useEffect(() => {
    if (assignedPopId) {
      setLgPopId(assignedPopId);
    } else if (selectedPopId && selectedPopId !== 'ALL') {
      setLgPopId(selectedPopId);
    }
  }, [assignedPopId, selectedPopId]);

  const loadOverview = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const data = await ispApi.getFreeSuiteOverview(token);
      setIigUpstreams(data.iigUpstreams);
      setLatencyMatrix(data.latencyMatrix);
      setLookingGlassTargets(data.lookingGlassTargets);
      setRogueAlerts(data.rogueAlerts);
      setWalledConfig(data.walledGardenConfig);
      setGraceDaysInput(data.walledGardenConfig.gracePeriodDays);
      setGraceSpeedInput(data.walledGardenConfig.graceSpeedLimit);
      setWaLang(data.walledGardenConfig.language);
      setReminderLogs(data.whatsappReminderLogs);
      setChurnRisks(data.churnRisks);
      setRetentionActions(data.retentionActions);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load Free Advanced Suite.');
    } finally {
      setLoading(false);
    }
  }, [token, onNotify]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const canManageBgp = activeRole === 'system' || activeRole === 'admin' || activeRole === 'noc';
  const canEditGraceConfig = activeRole === 'system' || activeRole === 'admin';
  const canRunGraceActions =
    activeRole === 'system' || activeRole === 'admin' || activeRole === 'noc' || activeRole === 'callcenter';
  const canRunRetention =
    activeRole === 'system' ||
    activeRole === 'admin' ||
    activeRole === 'noc' ||
    activeRole === 'callcenter' ||
    activeRole === 'marketing';

  const visibleRogueAlerts = useMemo(() => {
    if (selectedPopId === 'ALL') return rogueAlerts;
    return rogueAlerts.filter((r) => r.popId === selectedPopId);
  }, [rogueAlerts, selectedPopId]);

  const visibleChurnRisks = useMemo(() => {
    if (selectedPopId === 'ALL') return churnRisks;
    return churnRisks.filter((c) => c.popId === selectedPopId);
  }, [churnRisks, selectedPopId]);

  const overdueSubscribers = useMemo(() => {
    return subscribers.filter(
      (s) => s.dueAmount > 0 || s.status === 'Due' || s.status === 'Suspended'
    );
  }, [subscribers]);

  // Optical Power Budget Calculation (ITU-T SMF attenuation presets: 1310 / 1490 / 1550 / 1625 nm)
  const wavelengthLossMap: Record<1310 | 1490 | 1550 | 1625, number> = {
    1310: 0.35,
    1490: 0.25,
    1550: 0.20,
    1625: 0.22,
  };
  const activeAttnRate = wavelengthLossMap[budgetWavelength];
  const opticalBudget = useMemo(() => {
    const fiberLoss = Number((fiberKm * activeAttnRate).toFixed(2));
    const s1Loss = SPLITTER_LOSS_DB[stage1Splitter] ?? 0;
    const s2Loss = SPLITTER_LOSS_DB[stage2Splitter] ?? 0;
    const spliceLoss = Number((fusionSplices * 0.1).toFixed(2));
    const connLoss = Number((connectors * 0.5).toFixed(2));
    const totalLoss = Number((fiberLoss + s1Loss + s2Loss + spliceLoss + connLoss).toFixed(2));
    const expectedRx = Number((oltTxDbm - totalLoss).toFixed(2));
    const marginToFail = Number((expectedRx - -28).toFixed(2));
    const verdict =
      expectedRx >= -24
        ? { label: 'Optimal Field Signal', tone: 'text-emerald-300 border-emerald-500/40 bg-emerald-500/10' }
        : expectedRx >= -27
          ? { label: 'Marginal — Check Splices', tone: 'text-amber-300 border-amber-500/40 bg-amber-500/10' }
          : { label: 'Too Weak (LOS Risk < -27 dBm)', tone: 'text-rose-300 border-rose-500/40 bg-rose-500/10' };
    return { fiberLoss, s1Loss, s2Loss, spliceLoss, connLoss, totalLoss, expectedRx, marginToFail, verdict };
  }, [oltTxDbm, fiberKm, activeAttnRate, stage1Splitter, stage2Splitter, fusionSplices, connectors]);

  const decodedOnu = useMemo(() => decodeOnuPrefix(onuQuery), [onuQuery]);

  async function handleRunLookingGlass() {
    if (!token) {
      onNotify('Sign in to execute POP Looking Glass probes.');
      return;
    }
    setBusyId('lg-run');
    try {
      const res = await ispApi.runLookingGlassProbe(token, {
        popId: lgPopId,
        targetKey: lgTargetKey,
        customTarget: lgCustomTarget.trim() || undefined,
        probeType: lgProbeType,
      });
      setLgResult(res.result);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Looking Glass probe failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleSwitchIig(id: string) {
    if (!token) return;
    setBusyId(id);
    try {
      const res = await ispApi.switchIigUpstream(token, id);
      setIigUpstreams(res.iigUpstreams);
      onNotify(res.message);
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'IIG switch failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRogueAction(
    id: string,
    action: 'bind-mac' | 'apply-fup' | 'night-boost' | 'clear'
  ) {
    if (!token) return;
    setBusyId(`${id}-${action}`);
    try {
      const res = await ispApi.runRogueSharingAction(token, id, action);
      setRogueAlerts((prev) => prev.map((r) => (r.id === id ? res.alert : r)));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Action failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleSaveWalledConfig() {
    if (!token || !walledConfig) return;
    setBusyId('wg-save');
    try {
      const res = await ispApi.updateWalledGardenConfig(token, {
        enabled: walledConfig.enabled,
        gracePeriodDays: graceDaysInput,
        graceSpeedLimit: graceSpeedInput,
        language: waLang,
      });
      setWalledConfig(res.config);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save Walled-Garden settings.');
    } finally {
      setBusyId(null);
    }
  }

  function buildWhatsappMessage(sub: Subscriber): string {
    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const payLink = `${origin}/client?userId=${encodeURIComponent(sub.userId)}`;
    const template =
      waLang === 'bn'
        ? walledConfig?.whatsappTemplateBn ||
          'আসসালামু আলাইকুম {name}, আপনার {company} ইন্টারনেট আইডি ({userId}) এর {due} টাকা বিল বকেয়া রয়েছে। পেমেন্ট লিংক: {payLink}'
        : walledConfig?.whatsappTemplateEn ||
          'Hello {name}, your {company} account ({userId}) has BDT {due} due. Pay online: {payLink}';
    return template
      .replace(/\{name\}/g, sub.fullName)
      .replace(/\{company\}/g, companyName)
      .replace(/\{userId\}/g, sub.userId)
      .replace(/\{due\}/g, String(sub.dueAmount || sub.monthlyFee))
      .replace(/\{payLink\}/g, payLink);
  }

  async function handleCopyWhatsapp(sub: Subscriber) {
    const msg = buildWhatsappMessage(sub);
    try {
      await navigator.clipboard.writeText(msg);
      setCopiedUserId(sub.userId);
      setTimeout(() => setCopiedUserId(null), 2200);
      if (token && canRunGraceActions) {
        const res = await ispApi.runWalledGardenAction(token, {
          userId: sub.userId,
          actionType: 'WhatsApp Notice',
          language: waLang,
        });
        setReminderLogs((prev) => [res.log, ...prev]);
      }
      onNotify(`Copied zero-cost WhatsApp bill message for ${sub.userId}.`);
    } catch {
      onNotify('Copy failed — please copy manually from the message preview.');
    }
  }

  async function handleToggleGrace(sub: Subscriber) {
    if (!token) return;
    setBusyId(`grace-${sub.userId}`);
    try {
      const res = await ispApi.runWalledGardenAction(token, {
        userId: sub.userId,
        actionType: 'toggle-grace',
        language: waLang,
      });
      setWalledConfig(res.config);
      setReminderLogs((prev) => [res.log, ...prev]);
      onNotify(res.message);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to toggle Grace Mode.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleChurnOffer(
    userId: string,
    offerType: RetentionActionRecord['offerType']
  ) {
    if (!token) return;
    setBusyId(`${userId}-${offerType}`);
    try {
      const res = await ispApi.runChurnRetentionAction(token, { userId, offerType });
      setChurnRisks(res.churnRisks);
      setRetentionActions((prev) => [res.record, ...prev]);
      onNotify(res.message);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Retention action failed.');
    } finally {
      setBusyId(null);
    }
  }

  const tabs: Array<{
    key: FreeSuiteTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: number;
  }> = [
    { key: 'looking-glass', label: 'BGP Looking Glass & Gaming', icon: Gamepad2 },
    {
      key: 'anti-sharing',
      label: 'Anti-Sharing & FUP Guard',
      icon: ShieldAlert,
      badge: visibleRogueAlerts.filter((r) => r.status === 'Flagged').length,
    },
    {
      key: 'whatsapp-grace',
      label: 'Zero-Cost WhatsApp & Grace',
      icon: MessageCircle,
      badge: overdueSubscribers.length,
    },
    { key: 'optical-toolkit', label: 'Field Optical Toolkit', icon: Calculator },
    {
      key: 'churn-winback',
      label: 'Churn Prediction & Win-Back',
      icon: HeartHandshake,
      badge: visibleChurnRisks.filter((c) => c.riskTier === 'High').length,
    },
  ];

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="noc-card rounded-xl border border-cyan-500/25 bg-[#0b1220] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-cyan-400">
              <Sparkles className="h-3.5 w-3.5" />
              <span>100% Free Self-Hosted ISP Pro Toolkit · Zero External API Fees</span>
            </div>
            <h1 className="mt-1 font-display text-xl font-bold text-slate-100">
              Advanced NOC Diagnostics, Revenue Guard & Retention Suite
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              BGP Looking Glass, Rogue Router MAC-Lock, Zero-Cost WhatsApp Walled-Garden Billing, Optical Power Budget Calculator, and Local Churn Win-Back.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0d1526] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50 hover:text-cyan-300"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Live Telemetry</span>
          </button>
        </div>

        {/* Tab Bar */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-800/80 pt-4">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setActiveTab(t.key)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-[#080d18] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
                {typeof t.badge === 'number' && t.badge > 0 && (
                  <span className="rounded bg-amber-500/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300 tabular-nums">
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: BGP LOOKING GLASS & GAMING / BDIX LATENCY */}
      {activeTab === 'looking-glass' && (
        <div className="space-y-5">
          {/* IIG Upstream BGP Failover Cards */}
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {iigUpstreams.map((u) => {
              const pct = Math.min(100, Math.round((u.liveUtilizationGbps / Math.max(1, u.capacityGbps)) * 100));
              const isPrimaryOrBackup = u.circuitType === 'Primary IIG' || u.circuitType === 'Backup IIG';
              return (
                <div
                  key={u.id}
                  className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-4 flex flex-col justify-between gap-3"
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-[10px] uppercase tracking-wider text-slate-400">
                        {u.circuitType} · {u.asNumber}
                      </span>
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                          u.status === 'Active'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : u.status === 'Standby'
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {u.status}
                      </span>
                    </div>
                    <div className="mt-1.5 text-sm font-bold text-slate-100">{u.providerName}</div>
                    <div className="mt-2 grid grid-cols-3 gap-2 font-mono text-[11px]">
                      <div>
                        <div className="text-[10px] text-slate-500">Traffic</div>
                        <div className="font-bold text-cyan-300 tabular-nums">
                          {u.liveUtilizationGbps}/{u.capacityGbps}G
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">RTT</div>
                        <div className="font-bold text-slate-200 tabular-nums">{u.avgLatencyMs} ms</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">LocalPref</div>
                        <div className="font-bold text-emerald-300 tabular-nums">{u.bgpLocalPref}</div>
                      </div>
                    </div>
                    <div className="mt-2.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full ${pct > 80 ? 'bg-rose-500' : 'bg-cyan-400'}`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                  {canManageBgp && isPrimaryOrBackup && (
                    <button
                      type="button"
                      disabled={busyId === u.id || u.status === 'Active'}
                      onClick={() => void handleSwitchIig(u.id)}
                      className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                        u.status === 'Active'
                          ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300 cursor-default'
                          : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20'
                      }`}
                    >
                      <ArrowLeftRight className="h-3.5 w-3.5" />
                      <span>{u.status === 'Active' ? 'Preferred BGP Active' : 'Switch Active IIG (1-Click)'}</span>
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {/* Interactive Looking Glass Terminal + POP Latency Matrix */}
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5 lg:col-span-7">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <Terminal className="h-4 w-4 text-cyan-400" />
                <span>POP-Wise Free BGP Looking Glass & Gaming Probe</span>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                    Source POP
                  </label>
                  <select
                    value={lgPopId}
                    disabled={Boolean(assignedPopId)}
                    onChange={(e) => setLgPopId(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs text-slate-100"
                  >
                    {popStations.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.code} · {p.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                    Target (BDIX / Gaming / IIG)
                  </label>
                  <select
                    value={lgTargetKey}
                    onChange={(e) => setLgTargetKey(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs text-slate-100"
                  >
                    {(lookingGlassTargets.length > 0
                      ? lookingGlassTargets
                      : [
                          { key: 'bdix', label: 'BDIX Core Exchange', host: 'ix.bdix.net', asn: 'AS24389' },
                          { key: 'pubg-sg', label: 'PUBG Mobile Asia (SG)', host: 'sg-game.pubgmobile.com', asn: 'AS45102' },
                          { key: 'valorant-sg', label: 'Valorant Riot Direct (SG)', host: 'sg-riot.valorant.net', asn: 'AS6507' },
                          { key: 'mumbai-ix', label: 'Mumbai IX / Equinix MB2 (IN)', host: 'mb2.mumbai-ix.net', asn: 'AS55836' },
                          { key: 'ggc', label: 'Google GGC Local Cache', host: 'cache.google.com', asn: 'AS15169' },
                          { key: 'cf-dac', label: 'Cloudflare 1.1.1.1 (DAC)', host: '1.1.1.1', asn: 'AS13335' },
                        ]
                    ).map((t) => (
                      <option key={t.key} value={t.key}>
                        {t.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                    Diagnostic Mode
                  </label>
                  <div className="flex gap-1">
                    {(['mtr', 'ping', 'traceroute', 'bgp'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => setLgProbeType(m)}
                        className={`flex-1 rounded-lg border py-2 font-mono text-[10px] uppercase ${
                          lgProbeType === m
                            ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200 font-bold'
                            : 'border-slate-700 bg-[#080d18] text-slate-400'
                        }`}
                      >
                        {m === 'traceroute' ? 'Trace' : m}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={lgCustomTarget}
                  onChange={(e) => setLgCustomTarget(e.target.value)}
                  placeholder="Optional custom public IP or hostname (e.g. 1.1.1.1, 8.8.8.8, sg.riot.net)"
                  className="flex-1 min-w-[220px] rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-500"
                />
                <button
                  type="button"
                  onClick={() => void handleRunLookingGlass()}
                  disabled={busyId === 'lg-run'}
                  className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60 whitespace-nowrap"
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>{busyId === 'lg-run' ? 'Probing POP Router...' : 'Execute Looking Glass / MTR'}</span>
                </button>
              </div>

              {/* Terminal Output */}
              <div className="mt-4 rounded-xl border border-slate-800 bg-[#050911] p-4 font-mono text-xs text-slate-300">
                {!lgResult ? (
                  <div className="text-slate-500">
                    Select any POP &amp; Gaming / BDIX / Mumbai / Cloudflare destination (or enter a custom public IP) and click Execute for live MTR hop-by-hop latency, packet loss, and BGP AS-Path.
                  </div>
                ) : (
                  <div className="space-y-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2">
                      <span className="text-cyan-300">
                        $ {lgResult.probeType} {lgResult.targetHost} --source {lgResult.popName}
                      </span>
                      <span className="font-bold text-emerald-300 tabular-nums">
                        AVG {lgResult.avgRttMs} ms · Loss {lgResult.packetLossPct}%
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Active Upstream: <span className="text-slate-100">{lgResult.activeUpstream}</span> · AS-Path:{' '}
                      <span className="text-amber-300">{lgResult.asPath}</span>
                    </div>
                    {lgResult.probeType === 'mtr' ? (
                      <div className="overflow-x-auto pt-1">
                        <table className="w-full text-left text-[11px] tabular-nums">
                          <thead>
                            <tr className="border-b border-slate-800 text-[10px] text-slate-500">
                              <th className="py-1 pr-2">#</th>
                              <th className="py-1 pr-2">Router / Host (ASN)</th>
                              <th className="py-1 px-1.5 text-right">Loss%</th>
                              <th className="py-1 px-1.5 text-right">Snt</th>
                              <th className="py-1 px-1.5 text-right">Avg</th>
                              <th className="py-1 px-1.5 text-right">Best</th>
                              <th className="py-1 px-1.5 text-right">Wrst</th>
                              <th className="py-1 pl-1.5 text-right">StDev</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-800/60">
                            {lgResult.hops.map((h) => (
                              <tr key={h.hop}>
                                <td className="py-1.5 pr-2 text-slate-500">{h.hop}</td>
                                <td className="py-1.5 pr-2">
                                  <span className="text-slate-200">{h.router}</span>{' '}
                                  <span className="text-slate-500">({h.ip})</span>{' '}
                                  <span className="text-cyan-400">{h.asn}</span>
                                </td>
                                <td className={`py-1.5 px-1.5 text-right ${(h.lossPct ?? 0) > 0 ? 'text-amber-300' : 'text-emerald-400'}`}>
                                  {(h.lossPct ?? 0).toFixed(1)}%
                                </td>
                                <td className="py-1.5 px-1.5 text-right text-slate-400">{h.sent ?? 20}</td>
                                <td className="py-1.5 px-1.5 text-right font-semibold text-emerald-300">{h.rttMs}</td>
                                <td className="py-1.5 px-1.5 text-right text-slate-300">{h.bestMs ?? h.rttMs}</td>
                                <td className="py-1.5 px-1.5 text-right text-slate-300">{h.worstMs ?? h.rttMs}</td>
                                <td className="py-1.5 pl-1.5 text-right text-slate-400">{h.stDevMs ?? 0.3}</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="space-y-1 pt-1">
                        {lgResult.hops.map((h) => (
                          <div key={h.hop} className="grid grid-cols-12 gap-2 text-[11px] tabular-nums">
                            <span className="col-span-1 text-slate-500">{h.hop}.</span>
                            <span className="col-span-5 truncate text-slate-200">{h.router}</span>
                            <span className="col-span-3 text-slate-400">{h.ip}</span>
                            <span className="col-span-1 text-cyan-400">{h.asn}</span>
                            <span className="col-span-2 text-right font-bold text-emerald-300">{h.rttMs} ms</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </div>
            </div>

            {/* POP Latency Matrix */}
            <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5 lg:col-span-5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <Globe className="h-4 w-4 text-emerald-400" />
                <span>National POP BDIX & Gaming Latency Matrix</span>
              </div>
              <div className="mt-3 overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 font-mono text-[10px] uppercase text-slate-500">
                      <th className="py-2 pr-2">POP</th>
                      <th className="py-2 px-2 text-right">BDIX</th>
                      <th className="py-2 px-2 text-right">GGC/Meta</th>
                      <th className="py-2 px-2 text-right">SG IIG</th>
                      <th className="py-2 pl-2 text-right">PUBG/Val</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                    {latencyMatrix.map((row) => (
                      <tr key={row.popId} className="hover:bg-slate-800/30">
                        <td className="py-2.5 pr-2 font-sans font-semibold text-slate-200">
                          <div>{row.popCode}</div>
                          <div className="truncate text-[10px] font-normal text-slate-500 max-w-[140px]">
                            {row.popName}
                          </div>
                        </td>
                        <td className="py-2.5 px-2 text-right text-emerald-300">{row.bdixMs}ms</td>
                        <td className="py-2.5 px-2 text-right text-cyan-300">{row.ggcMetaMs}ms</td>
                        <td className="py-2.5 px-2 text-right text-slate-200">{row.singaporeIigMs}ms</td>
                        <td className="py-2.5 pl-2 text-right text-amber-300">{row.pubgValorantMs}ms</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ANTI-SHARING & ROGUE ROUTER / MAC-FLAP GUARD */}
      {activeTab === 'anti-sharing' && (
        <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-bold text-slate-100">
                Anti-Bandwidth Sharing, TTL Mismatch & MAC-Flap Detector
              </h2>
              <p className="text-xs text-slate-400">
                Flags home connections running unauthorized sub-routers or excessive NAT sessions. Apply 1-click PPPoE Caller-ID MAC Lock or Fair Usage (FUP) / Off-Peak Night Boost.
              </p>
            </div>
            <div className="flex items-center gap-3 font-mono text-xs">
              <span className="rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-rose-300 tabular-nums">
                Flagged: {visibleRogueAlerts.filter((r) => r.status === 'Flagged').length}
              </span>
              <span className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-emerald-300 tabular-nums">
                MAC Locked: {visibleRogueAlerts.filter((r) => r.macBound).length}
              </span>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 font-mono text-[10px] uppercase text-slate-500">
                  <th className="py-2.5 pr-3">Subscriber & POP</th>
                  <th className="py-2.5 px-2">MAC & Flaps (24h)</th>
                  <th className="py-2.5 px-2 text-right">NAT Sessions</th>
                  <th className="py-2.5 px-2">TTL / Sub-Routers</th>
                  <th className="py-2.5 px-2">Policy & Status</th>
                  <th className="py-2.5 pl-2 text-right">1-Click Mitigation</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {visibleRogueAlerts.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-800/30">
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-slate-100">
                        {item.subscriberName}{' '}
                        <span className="font-mono text-[11px] text-cyan-400">({item.userId})</span>
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {item.popName} · {item.packageName}
                      </div>
                      {item.actionNotes && (
                        <div className="mt-1 text-[11px] text-slate-400">{item.actionNotes}</div>
                      )}
                    </td>
                    <td className="py-3 px-2 font-mono">
                      <div className="text-slate-200">{item.detectedMac}</div>
                      <div className="text-[10px] text-amber-300 tabular-nums">
                        {item.macFlapCount24h} MAC flap(s)/24h
                      </div>
                    </td>
                    <td className="py-3 px-2 text-right font-mono font-bold tabular-nums text-slate-200">
                      {item.natSessionsCount.toLocaleString()}
                    </td>
                    <td className="py-3 px-2">
                      <div className="font-mono text-[11px] text-slate-200">
                        {item.ttlMismatchDetected ? (
                          <span className="text-rose-300 font-bold">TTL Mismatch</span>
                        ) : (
                          <span className="text-emerald-300">Normal TTL</span>
                        )}
                      </div>
                      <div className="text-[10px] text-slate-400 tabular-nums">
                        Est. {item.estimatedSubRouters} router(s)
                      </div>
                    </td>
                    <td className="py-3 px-2">
                      <span
                        className={`inline-block rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                          item.status === 'Flagged'
                            ? 'bg-rose-500/15 text-rose-300'
                            : item.status === 'FUP Throttled'
                              ? 'bg-amber-500/15 text-amber-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {item.status}
                      </span>
                      <div className="mt-1 text-[10px] text-slate-400">{item.fupPolicy}</div>
                    </td>
                    <td className="py-3 pl-2 text-right">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <button
                          type="button"
                          disabled={busyId === `${item.id}-bind-mac`}
                          onClick={() => void handleRogueAction(item.id, 'bind-mac')}
                          className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
                        >
                          <Lock className="h-3 w-3" />
                          <span>Bind MAC</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `${item.id}-apply-fup`}
                          onClick={() => void handleRogueAction(item.id, 'apply-fup')}
                          className="inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20"
                        >
                          <Gauge className="h-3 w-3" />
                          <span>FUP 50%</span>
                        </button>
                        <button
                          type="button"
                          disabled={busyId === `${item.id}-night-boost`}
                          onClick={() => void handleRogueAction(item.id, 'night-boost')}
                          className="inline-flex items-center gap-1 rounded border border-indigo-500/40 bg-indigo-500/10 px-2 py-1 text-[11px] font-semibold text-indigo-200 hover:bg-indigo-500/20"
                        >
                          <Moon className="h-3 w-3" />
                          <span>Night 2x</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ZERO-COST WHATSAPP BILL REMINDER & WALLED-GARDEN GRACE MODE */}
      {activeTab === 'whatsapp-grace' && (
        <div className="grid gap-5 lg:grid-cols-12">
          {/* Grace Policy Control Card */}
          <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5 lg:col-span-4 space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <span>Walled-Garden Grace Policy</span>
              </div>
              <span className="rounded bg-emerald-500/15 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                BDT 0 SMS Cost
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Instead of hard disconnection on expiry, place clients in a Soft Walled-Garden redirect (`{graceSpeedInput}`) and follow up via free WhatsApp Direct Bill Notices.
            </p>
            <div className="space-y-3">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  Grace Window (Days)
                </label>
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={graceDaysInput}
                  disabled={!canEditGraceConfig}
                  onChange={(e) => setGraceDaysInput(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  Walled-Garden Rate Limit
                </label>
                <input
                  type="text"
                  value={graceSpeedInput}
                  disabled={!canEditGraceConfig}
                  onChange={(e) => setGraceSpeedInput(e.target.value)}
                  placeholder="512k/512k"
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  WhatsApp Notice Language
                </label>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setWaLang('bn')}
                    className={`flex-1 rounded-lg border py-1.5 text-xs font-semibold ${
                      waLang === 'bn'
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                        : 'border-slate-700 bg-[#080d18] text-slate-400'
                    }`}
                  >
                    বাংলা (Bangla)
                  </button>
                  <button
                    type="button"
                    onClick={() => setWaLang('en')}
                    className={`flex-1 rounded-lg border py-1.5 text-xs font-semibold ${
                      waLang === 'en'
                        ? 'border-emerald-500/60 bg-emerald-500/15 text-emerald-200'
                        : 'border-slate-700 bg-[#080d18] text-slate-400'
                    }`}
                  >
                    English
                  </button>
                </div>
              </div>
              {canEditGraceConfig && (
                <button
                  type="button"
                  disabled={busyId === 'wg-save'}
                  onClick={() => void handleSaveWalledConfig()}
                  className="w-full rounded-lg bg-emerald-500 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  {busyId === 'wg-save' ? 'Saving...' : 'Save Grace Policy'}
                </button>
              )}
            </div>

            {/* Recent Reminder Activity */}
            <div className="border-t border-slate-800 pt-3">
              <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-slate-500">
                Recent Free WhatsApp & Grace Logs
              </div>
              <div className="space-y-2 max-h-48 overflow-y-auto">
                {reminderLogs.slice(0, 6).map((log) => (
                  <div key={log.id} className="rounded-lg border border-slate-800 bg-[#080d18] p-2.5 text-[11px]">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-slate-200">{log.userId}</span>
                      <span className="font-mono text-[10px] text-cyan-300">{log.actionType}</span>
                    </div>
                    <div className="mt-0.5 text-slate-500">
                      {log.subscriberName} · Due BDT {log.dueAmount} · {log.executedBy}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Overdue Queue with 1-Click Free WhatsApp Link + Copy + Grace Toggle */}
          <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5 lg:col-span-8">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-bold text-slate-100">
                Overdue Subscribers — Zero-Cost WhatsApp Dispatch & Soft Grace Mode
              </h2>
              <span className="font-mono text-xs text-amber-300 tabular-nums">
                {overdueSubscribers.length} Account(s) Eligible
              </span>
            </div>
            <div className="mt-4 space-y-3">
              {overdueSubscribers.length === 0 ? (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-6 text-center text-xs text-emerald-200">
                  All subscribers in the selected POP scope are fully paid!
                </div>
              ) : (
                overdueSubscribers.map((sub) => {
                  const inGrace = walledConfig?.graceUserIds.includes(sub.userId) ?? false;
                  const msg = buildWhatsappMessage(sub);
                  const waHref = `https://wa.me/${normalizeWhatsappPhone(sub.phone)}?text=${encodeURIComponent(msg)}`;
                  return (
                    <div
                      key={sub.id}
                      className="rounded-xl border border-slate-800 bg-[#080d18] p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-2">
                            <span className="font-semibold text-slate-100">{sub.fullName}</span>
                            <span className="font-mono text-xs text-cyan-400">{sub.userId}</span>
                            <span
                              className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                                inGrace
                                  ? 'bg-cyan-500/20 text-cyan-300'
                                  : sub.status === 'Suspended'
                                    ? 'bg-rose-500/15 text-rose-300'
                                    : 'bg-amber-500/15 text-amber-300'
                              }`}
                            >
                              {inGrace ? `Grace Mode (${graceSpeedInput})` : sub.status}
                            </span>
                          </div>
                          <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                            {sub.phone} · {sub.packageName} · Due:{' '}
                            <span className="font-bold text-amber-300">BDT {sub.dueAmount || sub.monthlyFee}</span>
                          </div>
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            onClick={() => void handleCopyWhatsapp(sub)}
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/50"
                          >
                            {copiedUserId === sub.userId ? (
                              <Check className="h-3.5 w-3.5 text-emerald-400" />
                            ) : (
                              <Copy className="h-3.5 w-3.5" />
                            )}
                            <span>{copiedUserId === sub.userId ? 'Copied!' : 'Copy Notice'}</span>
                          </button>

                          <a
                            href={waHref}
                            target="_blank"
                            rel="noopener noreferrer"
                            onClick={() => {
                              if (token && canRunGraceActions) {
                                void ispApi
                                  .runWalledGardenAction(token, {
                                    userId: sub.userId,
                                    actionType: 'WhatsApp Notice',
                                    language: waLang,
                                  })
                                  .then((res) => setReminderLogs((prev) => [res.log, ...prev]))
                                  .catch(() => undefined);
                              }
                            }}
                            className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                          >
                            <MessageCircle className="h-3.5 w-3.5" />
                            <span>WhatsApp Free</span>
                            <ExternalLink className="h-3 w-3" />
                          </a>

                          {canRunGraceActions && (
                            <button
                              type="button"
                              disabled={busyId === `grace-${sub.userId}`}
                              onClick={() => void handleToggleGrace(sub)}
                              className={`inline-flex items-center gap-1 rounded-lg border px-2.5 py-1.5 text-xs font-semibold ${
                                inGrace
                                  ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                                  : 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20'
                              }`}
                            >
                              <ShieldCheck className="h-3.5 w-3.5" />
                              <span>{inGrace ? 'End Grace' : 'Enable Grace'}</span>
                            </button>
                          )}
                        </div>
                      </div>
                      <div className="rounded-lg border border-slate-800/80 bg-[#050911] px-3 py-2 text-[11px] leading-relaxed text-slate-300">
                        {msg}
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: FIELD ENGINEER FREE OPTICAL TOOLKIT */}
      {activeTab === 'optical-toolkit' && (
        <div className="space-y-5">
          <FieldOpticalCalculatorsSuite />
          <div className="grid gap-5 lg:grid-cols-12">
          {/* Optical Power Budget Calculator */}
          <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5 lg:col-span-6 space-y-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <Calculator className="h-4 w-4 text-cyan-400" />
              <span>Optical Power Budget Calculator ({budgetWavelength}nm SMF)</span>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                Wavelength Presets
              </label>
              <div className="grid grid-cols-4 gap-1.5">
                {([1310, 1490, 1550, 1625] as const).map((wl) => (
                  <button
                    key={wl}
                    type="button"
                    onClick={() => setBudgetWavelength(wl)}
                    className={`rounded-lg border px-2 py-1.5 text-center font-mono text-[11px] tabular-nums transition ${
                      budgetWavelength === wl
                        ? 'border-cyan-400/60 bg-cyan-500/20 font-semibold text-cyan-200'
                        : 'border-slate-700 bg-[#080d18] text-slate-400 hover:border-slate-500 hover:text-slate-200'
                    }`}
                  >
                    <div>{wl}nm</div>
                    <div className="text-[9px] opacity-75">{wavelengthLossMap[wl].toFixed(2)} dB/km</div>
                  </button>
                ))}
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  OLT SFP Tx Power (dBm)
                </label>
                <input
                  type="number"
                  step={0.5}
                  value={oltTxDbm}
                  onChange={(e) => setOltTxDbm(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  Fiber Distance (km @ {activeAttnRate.toFixed(2)} dB/km)
                </label>
                <input
                  type="number"
                  step={0.2}
                  min={0}
                  max={40}
                  value={fiberKm}
                  onChange={(e) => setFiberKm(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  1st Stage Splitter (POP / Feeder)
                </label>
                <select
                  value={stage1Splitter}
                  onChange={(e) => setStage1Splitter(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                >
                  {Object.keys(SPLITTER_LOSS_DB).map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  2nd Stage Splitter (TJ / Sub-Box)
                </label>
                <select
                  value={stage2Splitter}
                  onChange={(e) => setStage2Splitter(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                >
                  {Object.keys(SPLITTER_LOSS_DB).map((k) => (
                    <option key={k} value={k}>
                      {k}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  Fusion Splices (0.1 dB each)
                </label>
                <input
                  type="number"
                  min={0}
                  max={40}
                  value={fusionSplices}
                  onChange={(e) => setFusionSplices(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">
                  SC/APC Connectors (0.5 dB each)
                </label>
                <input
                  type="number"
                  min={0}
                  max={12}
                  value={connectors}
                  onChange={(e) => setConnectors(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
            </div>

            {/* Live Budget Result */}
            <div className={`rounded-xl border p-4 ${opticalBudget.verdict.tone}`}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="font-mono text-[10px] uppercase opacity-80">Expected ONU Rx Power</div>
                  <div className="font-mono text-2xl font-bold tabular-nums">
                    {opticalBudget.expectedRx} dBm
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-xs font-bold">{opticalBudget.verdict.label}</div>
                  <div className="font-mono text-[11px] opacity-85 tabular-nums">
                    Total Link Loss: {opticalBudget.totalLoss} dB · Safety Margin: {opticalBudget.marginToFail} dB
                  </div>
                </div>
              </div>
              <div className="mt-3 grid grid-cols-4 gap-2 border-t border-current/20 pt-2.5 font-mono text-[10px] tabular-nums">
                <div>Fiber: -{opticalBudget.fiberLoss}dB</div>
                <div>Splitters: -{(opticalBudget.s1Loss + opticalBudget.s2Loss).toFixed(1)}dB</div>
                <div>Splices: -{opticalBudget.spliceLoss}dB</div>
                <div>Adapters: -{opticalBudget.connLoss}dB</div>
              </div>
            </div>

            {/* Offline ONU Serial / MAC Vendor Decoder */}
            <div className="rounded-xl border border-slate-800 bg-[#080d18] p-4 space-y-2.5">
              <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
                <Search className="h-3.5 w-3.5 text-cyan-400" />
                <span>Offline ONU Serial / Router MAC Vendor Decoder</span>
              </div>
              <input
                type="text"
                value={onuQuery}
                onChange={(e) => setOnuQuery(e.target.value)}
                placeholder="Enter ONU Serial (e.g. HWTC..., ZTEG..., VSOL...) or MAC (D8:0D:17...)"
                className="w-full rounded-lg border border-slate-700 bg-[#050911] px-3 py-2 font-mono text-xs text-cyan-200"
              />
              {decodedOnu && (
                <div className="rounded-lg border border-slate-800 bg-[#0b1220] p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-100">{decodedOnu.vendor}</span>
                    <span className="font-mono text-[11px] text-cyan-300">{decodedOnu.tech}</span>
                  </div>
                  <div className="mt-1 text-[11px] text-slate-400">{decodedOnu.note}</div>
                </div>
              )}
            </div>
          </div>

          {/* 12-Core TIA-598 Fiber Color Code Reference */}
          <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5 lg:col-span-6">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <Radio className="h-4 w-4 text-amber-400" />
                <span>TIA-598 Standard 12-Core Optical Fiber Color Code</span>
              </div>
              <span className="font-mono text-[10px] text-slate-400">Field Splicing Reference</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Standard Bangladesh FTTH & NTTN buffer tube / core identification guide for TJ Box splicing teams.
            </p>
            <div className="mt-4 grid gap-2 sm:grid-cols-2">
              {TIA_598_CORES.map((c) => (
                <div
                  key={c.core}
                  className="flex items-center gap-3 rounded-lg border border-slate-800 bg-[#080d18] p-2.5"
                >
                  <div
                    className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-white/20 font-mono text-xs font-bold ${c.text}`}
                    style={{ backgroundColor: c.hex }}
                  >
                    {c.core}
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-100">
                      Core #{c.core} — {c.name}
                    </div>
                    <div className="truncate text-[11px] text-slate-400">{c.usage}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
          </div>
        </div>
      )}

      {/* TAB 5: ZERO-COST CHURN PREDICTION & WIN-BACK ENGINE */}
      {activeTab === 'churn-winback' && (
        <div className="space-y-5">
          {/* Summary KPI Row */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="noc-card rounded-xl border border-rose-500/30 bg-[#0b1220] p-4">
              <div className="font-mono text-[10px] uppercase text-rose-300">High Churn Risk Clients</div>
              <div className="mt-1 font-mono text-2xl font-bold text-rose-300 tabular-nums">
                {visibleChurnRisks.filter((c) => c.riskTier === 'High').length}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                Recurring LOS drops, multiple tickets, or billing overdue
              </div>
            </div>
            <div className="noc-card rounded-xl border border-amber-500/30 bg-[#0b1220] p-4">
              <div className="font-mono text-[10px] uppercase text-amber-300">Monthly Revenue At Risk</div>
              <div className="mt-1 font-mono text-2xl font-bold text-amber-300 tabular-nums">
                BDT{' '}
                {visibleChurnRisks
                  .filter((c) => c.riskTier !== 'Low')
                  .reduce((sum, c) => sum + c.monthlyFee, 0)
                  .toLocaleString()}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">High & Medium risk recurring MRR</div>
            </div>
            <div className="noc-card rounded-xl border border-emerald-500/30 bg-[#0b1220] p-4">
              <div className="font-mono text-[10px] uppercase text-emerald-300">Win-Back Actions Executed</div>
              <div className="mt-1 font-mono text-2xl font-bold text-emerald-300 tabular-nums">
                {retentionActions.length}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">100% local rules — zero paid AI API calls</div>
            </div>
          </div>

          <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5">
            <h2 className="text-base font-bold text-slate-100">
              At-Risk Subscriber Priority Queue & 1-Click Win-Back Offers
            </h2>
            <div className="mt-4 space-y-3">
              {visibleChurnRisks.slice(0, 12).map((c) => (
                <div
                  key={c.userId}
                  className="rounded-xl border border-slate-800 bg-[#080d18] p-4 flex flex-wrap items-center justify-between gap-4"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-slate-100">{c.fullName}</span>
                      <span className="font-mono text-xs text-cyan-400">{c.userId}</span>
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold tabular-nums ${
                          c.riskTier === 'High'
                            ? 'bg-rose-500/20 text-rose-300'
                            : c.riskTier === 'Medium'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                        }`}
                      >
                        {c.riskTier} Risk · {c.riskScore}/100
                      </span>
                      {c.lastRetentionAction && (
                        <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-[10px] text-cyan-200">
                          Last: {c.lastRetentionAction}
                        </span>
                      )}
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      {c.popName} · {c.packageName} (BDT {c.monthlyFee}/mo) · Rx {c.rxPowerDbm} dBm · Tickets:{' '}
                      {c.recentTicketsCount}
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-1.5">
                      {c.reasons.map((r, idx) => (
                        <span
                          key={idx}
                          className="rounded border border-slate-700/80 bg-[#0b1220] px-2 py-0.5 text-[11px] text-slate-300"
                        >
                          {r}
                        </span>
                      ))}
                    </div>
                  </div>

                  {canRunRetention && (
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        type="button"
                        disabled={busyId === `${c.userId}-Free 7-Day Speed Boost`}
                        onClick={() => void handleChurnOffer(c.userId, 'Free 7-Day Speed Boost')}
                        className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
                      >
                        <Flame className="h-3.5 w-3.5" />
                        <span>+25M 7-Day Boost</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === `${c.userId}-Proactive Fiber Check`}
                        onClick={() => void handleChurnOffer(c.userId, 'Proactive Fiber Check')}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20"
                      >
                        <Wrench className="h-3.5 w-3.5" />
                        <span>Fiber Check</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === `${c.userId}-10% Loyalty Credit`}
                        onClick={() => void handleChurnOffer(c.userId, '10% Loyalty Credit')}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/20"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>10% Credit</span>
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

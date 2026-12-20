import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  CheckCircle2,
  Code2,
  Coins,
  Delete,
  FileAudio,
  Hash,
  Headphones,
  KeyRound,
  Lock,
  Mic,
  MicOff,
  Pause,
  PhoneCall,
  PhoneForwarded,
  PhoneOff,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldCheck,
  Unlock,
  Users,
  Wallet,
} from 'lucide-react';
import {
  addDidLocal,
  addIptspResellerLocal,
  addSipAccountLocal,
  classifyDestination,
  computeCallCharge,
  DidOwnerType,
  DidStatus,
  IptspState,
  loadIptspState,
  logCdrAndChargeLocal,
  RechargeMethod,
  rechargeWalletLocal,
  resetIptspDemoData,
  SipEngine,
  SipExtension,
  updateDidLocal,
  updateIptspResellerLocal,
  updatePbxLocal,
  updateRateCardRuleLocal,
  updateSipAccountLocal,
  BillingMode,
} from '../utils/iptspStore';
import { IptspSipTrunkTool } from './IptspSipTrunkTool';

interface IptspManagerPanelProps {
  token?: string | null;
  onNotify?: (msg: string) => void;
}

type IptspSubTab = 'did' | 'sip' | 'trunks' | 'billing' | 'dialer' | 'pbx' | 'resellers';

const DIALPAD_KEYS = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '*', '0', '#'];

const DTMF_FREQS: Record<string, [number, number]> = {
  '1': [697, 1209],
  '2': [697, 1336],
  '3': [697, 1477],
  '4': [770, 1209],
  '5': [770, 1336],
  '6': [770, 1477],
  '7': [852, 1209],
  '8': [852, 1336],
  '9': [852, 1477],
  '*': [941, 1209],
  '0': [941, 1336],
  '#': [941, 1477],
};

function formatDuration(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const mm = Math.floor(s / 60).toString().padStart(2, '0');
  const ss = (s % 60).toString().padStart(2, '0');
  return `${mm}:${ss}`;
}

function playDtmfTone(key: string) {
  const freqs = DTMF_FREQS[key];
  if (!freqs || typeof window === 'undefined') return;
  try {
    const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc1 = ctx.createOscillator();
    const osc2 = ctx.createOscillator();
    const gain = ctx.createGain();
    osc1.frequency.value = freqs[0];
    osc2.frequency.value = freqs[1];
    gain.gain.value = 0.04;
    osc1.connect(gain);
    osc2.connect(gain);
    gain.connect(ctx.destination);
    osc1.start();
    osc2.start();
    window.setTimeout(() => {
      osc1.stop();
      osc2.stop();
      void ctx.close();
    }, 110);
  } catch {
    // ignore autoplay blocks
  }
}

export const IptspManagerPanel: React.FC<IptspManagerPanelProps> = ({ token, onNotify }) => {
  const isDemoToken = !token || token.startsWith('demo-local-token:');
  const notify = (msg: string) => onNotify?.(msg);

  const [state, setState] = useState<IptspState>(() => loadIptspState());
  const [subTab, setSubTab] = useState<IptspSubTab>('did');
  const [syncSource, setSyncSource] = useState<'demo-local' | 'vps-api'>(isDemoToken ? 'demo-local' : 'vps-api');
  const [loading, setLoading] = useState(false);

  // DID Pool form state
  const [didNumber, setDidNumber] = useState('');
  const [didFee, setDidFee] = useState('150');
  const [didChannels, setDidChannels] = useState('4');
  const [didOwnerType, setDidOwnerType] = useState<DidOwnerType>('Unassigned');
  const [didAssignedTo, setDidAssignedTo] = useState('');
  const [didPop, setDidPop] = useState('Stock Pool');

  // SIP Account form state
  const [sipExt, setSipExt] = useState('');
  const [sipUser, setSipUser] = useState('');
  const [sipName, setSipName] = useState('');
  const [sipDomain, setSipDomain] = useState('sip.alobd.com');
  const [sipPassword, setSipPassword] = useState('');
  const [sipChannels, setSipChannels] = useState('2');
  const [sipDid, setSipDid] = useState('09612-700100');
  const [sipEngine, setSipEngine] = useState<SipEngine>('FreeSWITCH');
  const [sipOwner, setSipOwner] = useState('Internal');
  const [snippetExtId, setSnippetExtId] = useState<string | null>(null);

  // Billing / Recharge state
  const [selectedWalletId, setSelectedWalletId] = useState<string>(() => state.wallets[0]?.id || 'wal-main');
  const [rechargeAmount, setRechargeAmount] = useState('500');
  const [rechargeMethod, setRechargeMethod] = useState<RechargeMethod>('bKash');
  const [rechargeTrxId, setRechargeTrxId] = useState('');

  // WebRTC Dialer state
  const [callerExt, setCallerExt] = useState<string>(() => state.sipAccounts[0]?.extension || '1001');
  const [dialInput, setDialInput] = useState('01711223344');
  const [dialWalletId, setDialWalletId] = useState<string>(() => state.wallets[3]?.id || state.wallets[0]?.id || 'wal-main');
  const [callActive, setCallActive] = useState(false);
  const [callElapsed, setCallElapsed] = useState(0);
  const [callMuted, setCallMuted] = useState(false);
  const [callHold, setCallHold] = useState(false);
  const [autoCutBanner, setAutoCutBanner] = useState<string | null>(null);
  const timerRef = useRef<number | null>(null);
  const hangupRef = useRef<(reason?: 'Answered' | 'Auto-Cut (৳0)') => void>(() => {});

  // Cloud PBX form state
  const [ivrBn, setIvrBn] = useState(state.pbx.ivrGreetingBn);
  const [ivrEn, setIvrEn] = useState(state.pbx.ivrGreetingEn);

  // Reseller form state
  const [rsName, setRsName] = useState('');
  const [rsDomain, setRsDomain] = useState('');
  const [rsQuota, setRsQuota] = useState('50');
  const [rsMarkup, setRsMarkup] = useState('10');
  const [rsBalance, setRsBalance] = useState('2000');
  const [rsBilling, setRsBilling] = useState<BillingMode>('Prepaid');
  const [rsPhone, setRsPhone] = useState('');

  const apiCall = async <T,>(url: string, method: string, body?: unknown): Promise<T | null> => {
    if (isDemoToken) return null;
    try {
      const res = await fetch(url, {
        method,
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      });
      if (!res.ok) return null;
      setSyncSource('vps-api');
      return (await res.json()) as T;
    } catch {
      setSyncSource('demo-local');
      return null;
    }
  };

  const refreshOverview = async () => {
    setLoading(true);
    try {
      const remote = await apiCall<IptspState>('/api/iptsp/overview', 'GET');
      if (remote && Array.isArray(remote.didPool)) {
        setState(remote);
        setIvrBn(remote.pbx.ivrGreetingBn);
        setIvrEn(remote.pbx.ivrGreetingEn);
        setSyncSource('vps-api');
      } else {
        const local = loadIptspState();
        setState(local);
        setIvrBn(local.pbx.ivrGreetingBn);
        setIvrEn(local.pbx.ivrGreetingEn);
        setSyncSource('demo-local');
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void refreshOverview();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  const dialRate = useMemo(
    () => classifyDestination(dialInput, state.rateCard),
    [dialInput, state.rateCard]
  );

  const dialWallet = useMemo(
    () => state.wallets.find((w) => w.id === dialWalletId) || state.wallets[0],
    [state.wallets, dialWalletId]
  );

  const liveCallCharge = useMemo(
    () => computeCallCharge(dialRate, callElapsed),
    [dialRate, callElapsed]
  );

  const activeCallEstMinutes = useMemo(() => {
    if (!dialWallet) return 0;
    if (dialRate.ratePerMinBdt <= 0) return Infinity;
    const avail =
      dialWallet.billingMode === 'Postpaid'
        ? Math.max(0, dialWallet.balanceBdt + dialWallet.creditLimitBdt)
        : Math.max(0, dialWallet.balanceBdt);
    return avail / dialRate.ratePerMinBdt;
  }, [dialWallet, dialRate]);

  const zeroBalanceWallets = useMemo(
    () => state.wallets.filter((w) => w.billingMode === 'Prepaid' && w.balanceBdt <= 0),
    [state.wallets]
  );

  const finishCall = async (status: 'Answered' | 'Auto-Cut (৳0)' = 'Answered') => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const elapsed = callElapsed;
    const target = dialInput.trim();
    const wId = dialWallet?.id || state.wallets[0]?.id || 'wal-main';
    setCallActive(false);
    setCallHold(false);
    setCallMuted(false);
    setCallElapsed(0);

    if (!target || elapsed <= 0) return;

    const remote = await apiCall<{ state: IptspState; cdr: { callId: string; costBdt: number } }>(
      '/api/iptsp/cdr',
      'POST',
      {
        caller: callerExt,
        callee: target,
        durationSec: elapsed,
        walletId: wId,
        status,
        recorded: state.pbx.recordingEnabled,
      }
    );
    if (remote?.state) {
      setState(remote.state);
      notify(
        status === 'Auto-Cut (৳0)'
          ? `Call auto-cut at ৳0.00! CDR ${remote.cdr.callId} logged (৳${remote.cdr.costBdt.toFixed(2)}).`
          : `Call ended (${formatDuration(elapsed)}). CDR ${remote.cdr.callId} logged — ৳${remote.cdr.costBdt.toFixed(2)}.`
      );
      return;
    }
    const localRes = logCdrAndChargeLocal({
      caller: callerExt,
      callee: target,
      durationSec: elapsed,
      walletId: wId,
      status,
      recorded: state.pbx.recordingEnabled,
    });
    setState(localRes.state);
    notify(
      status === 'Auto-Cut (৳0)'
        ? `Call auto-cut at ৳0.00! CDR ${localRes.cdr.callId} logged (৳${localRes.cdr.costBdt.toFixed(2)}).`
        : `Call ended (${formatDuration(elapsed)}). CDR ${localRes.cdr.callId} logged — ৳${localRes.cdr.costBdt.toFixed(2)}.`
    );
  };

  hangupRef.current = (reason) => {
    void finishCall(reason || 'Answered');
  };

  useEffect(() => {
    if (!callActive || callHold) return;
    timerRef.current = window.setInterval(() => {
      setCallElapsed((prev) => prev + 1);
    }, 1000);
    return () => {
      if (timerRef.current !== null) {
        window.clearInterval(timerRef.current);
        timerRef.current = null;
      }
    };
  }, [callActive, callHold]);

  // Real-time prepaid auto-cut check when call charge hits wallet balance
  useEffect(() => {
    if (!callActive || !dialWallet || dialWallet.billingMode !== 'Prepaid') return;
    if (dialRate.ratePerMinBdt <= 0) return;
    if (liveCallCharge.costBdt >= dialWallet.balanceBdt) {
      setAutoCutBanner(`Auto-Cut triggered on ${dialWallet.accountName}: prepaid balance reached ৳0.00.`);
      hangupRef.current('Auto-Cut (৳0)');
    }
  }, [callActive, callElapsed, dialWallet, dialRate, liveCallCharge.costBdt]);

  const startSimulatedCall = () => {
    const clean = dialInput.trim();
    if (!clean) {
      notify('Enter a 096xx number, mobile number, or extension to dial.');
      return;
    }
    if (dialWallet && dialWallet.billingMode === 'Prepaid' && dialRate.ratePerMinBdt > 0 && dialWallet.balanceBdt <= 0) {
      setAutoCutBanner(`Cannot place paid call — ${dialWallet.accountName} prepaid balance is ৳0.00. Recharge first.`);
      notify('Prepaid balance is ৳0.00 — call blocked (Auto-Cut policy).');
      return;
    }
    setAutoCutBanner(null);
    setCallElapsed(0);
    setCallMuted(false);
    setCallHold(false);
    setCallActive(true);
    playDtmfTone('5');
    notify(`WebRTC call connected: Ext ${callerExt} → ${clean} (${dialRate.label}).`);
  };

  // KPI metrics
  const didAvailable = state.didPool.filter((d) => d.status === 'Available').length;
  const didAssigned = state.didPool.filter((d) => d.status === 'Assigned').length;
  const activeSipCount = state.sipAccounts.filter((s) => s.status === 'Active').length;
  const totalWalletBdt = state.wallets.reduce((sum, w) => sum + w.balanceBdt, 0);

  const handleAddDid = async (e: React.FormEvent) => {
    e.preventDefault();
    const num = didNumber.trim();
    if (!num) return;
    const payload = {
      number: num,
      monthlyFeeBdt: Number(didFee) || 150,
      channels: Number(didChannels) || 4,
      ownerType: didOwnerType,
      assignedTo: didAssignedTo.trim(),
      popOrZone: didPop.trim() || 'Stock Pool',
    };
    const remote = await apiCall<IptspState>('/api/iptsp/did', 'POST', payload);
    setState(remote || addDidLocal(payload));
    setDidNumber('');
    setDidAssignedTo('');
    notify(`Added DID ${num} to 096xx pool.`);
  };

  const handleDidStatus = async (id: string, status: DidStatus) => {
    const patch = {
      status,
      ...(status === 'Available' ? { ownerType: 'Unassigned' as DidOwnerType, assignedTo: '' } : {}),
    };
    const remote = await apiCall<IptspState>(`/api/iptsp/did/${encodeURIComponent(id)}`, 'PUT', patch);
    setState(remote || updateDidLocal(id, patch));
    notify(`DID status updated to ${status}.`);
  };

  const handleAddSip = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sipExt.trim() || !sipUser.trim()) return;
    const payload = {
      extension: sipExt.trim(),
      username: sipUser.trim(),
      displayName: sipName.trim() || sipUser.trim(),
      domain: sipDomain.trim() || 'sip.alobd.com',
      password: sipPassword,
      concurrentChannels: Number(sipChannels) || 2,
      assignedDid: sipDid.trim(),
      engine: sipEngine,
      ownerLabel: sipOwner.trim() || 'Internal',
    };
    const remote = await apiCall<IptspState>('/api/iptsp/sip-accounts', 'POST', payload);
    setState(remote || addSipAccountLocal(payload));
    setSipExt('');
    setSipUser('');
    setSipName('');
    setSipPassword('');
    notify(`Provisioned SIP Extension ${payload.extension} (secret masked).`);
  };

  const handleToggleSip = async (ext: SipExtension) => {
    const nextStatus = ext.status === 'Active' ? 'Suspended' : 'Active';
    const remote = await apiCall<IptspState>(`/api/iptsp/sip-accounts/${encodeURIComponent(ext.id)}`, 'PUT', {
      status: nextStatus,
    });
    setState(remote || updateSipAccountLocal(ext.id, { status: nextStatus }));
    notify(`Extension ${ext.extension} marked ${nextStatus}.`);
  };

  const handleRateUpdate = async (
    id: string,
    patch: { ratePerMinBdt?: number; pulseSec?: 1 | 60; billingMode?: BillingMode }
  ) => {
    const remote = await apiCall<IptspState>(`/api/iptsp/rate-card/${encodeURIComponent(id)}`, 'PUT', patch);
    setState(remote || updateRateCardRuleLocal(id, patch));
    notify('Rate card rule updated.');
  };

  const handleRecharge = async (e: React.FormEvent) => {
    e.preventDefault();
    const amount = Number(rechargeAmount) || 0;
    if (amount <= 0) return;
    const payload = {
      walletId: selectedWalletId,
      amountBdt: amount,
      method: rechargeMethod,
      trxId: rechargeTrxId.trim() || undefined,
    };
    const remote = await apiCall<IptspState>('/api/iptsp/recharge', 'POST', payload);
    setState(remote || rechargeWalletLocal(payload));
    setRechargeTrxId('');
    setAutoCutBanner(null);
    notify(`Recharged ৳${amount.toFixed(2)} via ${rechargeMethod}.`);
  };

  const handleSavePbx = async (recordingEnabled?: boolean) => {
    const patch = {
      ivrGreetingBn: ivrBn,
      ivrGreetingEn: ivrEn,
      recordingEnabled: recordingEnabled !== undefined ? recordingEnabled : state.pbx.recordingEnabled,
      ivrRoutes: state.pbx.ivrRoutes,
    };
    const remote = await apiCall<IptspState>('/api/iptsp/pbx', 'PUT', patch);
    setState(remote || updatePbxLocal(patch));
    notify('Cloud PBX & IVR configuration saved.');
  };

  const handleAddReseller = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rsName.trim() || !rsDomain.trim()) return;
    const payload = {
      companyName: rsName.trim(),
      brandedDomain: rsDomain.trim(),
      didQuota: Number(rsQuota) || 25,
      markupPct: Number(rsMarkup) || 10,
      walletBalanceBdt: Number(rsBalance) || 0,
      billingMode: rsBilling,
      contactPhone: rsPhone.trim(),
    };
    const remote = await apiCall<IptspState>('/api/iptsp/resellers', 'POST', payload);
    setState(remote || addIptspResellerLocal(payload));
    setRsName('');
    setRsDomain('');
    setRsPhone('');
    notify(`Added IPTSP reseller ${payload.companyName}.`);
  };

  const handleToggleReseller = async (id: string, curr: 'Active' | 'Suspended') => {
    const next = curr === 'Active' ? 'Suspended' : 'Active';
    const remote = await apiCall<IptspState>(`/api/iptsp/resellers/${encodeURIComponent(id)}`, 'PUT', {
      status: next,
    });
    setState(remote || updateIptspResellerLocal(id, { status: next }));
    notify(`IPTSP reseller marked ${next}.`);
  };

  const handleResetDemo = () => {
    const fresh = resetIptspDemoData();
    setState(fresh);
    setIvrBn(fresh.pbx.ivrGreetingBn);
    setIvrEn(fresh.pbx.ivrGreetingEn);
    setAutoCutBanner(null);
    notify('Reset IPTSP demo data to defaults.');
  };

  const renderProvisionSnippet = (ext: SipExtension) => {
    if (ext.engine === 'Asterisk') {
      return `; Asterisk PJSIP Provisioning (${ext.extension} @ ${ext.domain})
[${ext.username}]
type=endpoint
context=iptsp-outbound
disallow=all
allow=opus,ulaw,alaw
webrtc=yes
auth=${ext.username}_auth
aors=${ext.username}
callerid="${ext.displayName}" <${ext.assignedDid || ext.extension}>

[${ext.username}_auth]
type=auth
auth_type=userpass
username=${ext.username}
password=<REDACTED_SECRET>`;
    }
    return `<!-- FreeSWITCH Directory XML (${ext.extension} @ ${ext.domain}) -->
<include>
  <user id="${ext.extension}">
    <params>
      <param name="password" value="<REDACTED_SECRET>"/>
      <param name="vm-password" value="<REDACTED_PIN>"/>
    </params>
    <variables>
      <variable name="user_context" value="iptsp-default"/>
      <variable name="effective_caller_id_number" value="${ext.assignedDid || ext.extension}"/>
      <variable name="max_calls" value="${ext.concurrentChannels}"/>
      <variable name="webrtc_enabled" value="true"/>
    </variables>
  </user>
</include>`;
  };

  const navTabs: Array<{ key: IptspSubTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { key: 'did', label: 'DID Pool (096xx)', icon: Hash },
    { key: 'sip', label: 'SIP Extensions', icon: KeyRound },
    { key: 'trunks', label: 'SIP Trunks & Gateways', icon: Server },
    { key: 'billing', label: 'Billing, Rate Card & CDR', icon: Coins },
    { key: 'dialer', label: 'WebRTC Dialer', icon: PhoneForwarded },
    { key: 'pbx', label: 'Cloud PBX', icon: Headphones },
    { key: 'resellers', label: 'IPTSP Resellers', icon: Building2 },
  ];

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="noc-card rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
              <PhoneForwarded className="h-4 w-4" />
              <span>Commercial IPTSP &amp; 096xx IP Call Manager</span>
              <span
                className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                  syncSource === 'vps-api'
                    ? 'border border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    : 'border border-amber-500/40 bg-amber-500/10 text-amber-300'
                }`}
              >
                {syncSource === 'vps-api' ? 'VPS API Synced' : 'localStorage Demo Mode'}
              </span>
            </div>
            <h1 className="mt-1 font-display text-xl font-bold text-slate-100">
              AmberIT / Brilliant-Style Commercial Voice Platform
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Manage 096xx DID stock, FreeSWITCH/Asterisk SIP extensions (masked secrets), pulse billing &amp; CDR, WebRTC browser dialer, Cloud PBX, and multi-tenant ISP/IIG resellers.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshOverview()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080d18] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
            {syncSource === 'demo-local' && (
              <button
                type="button"
                onClick={handleResetDemo}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-200 hover:bg-amber-500/20"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Demo</span>
              </button>
            )}
          </div>
        </div>

        {/* KPI Strip */}
        <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-5">
          <div className="rounded-xl border border-slate-800 bg-[#080d18] p-3.5">
            <div className="text-[11px] text-slate-400">096xx DID Pool</div>
            <div className="mt-1 font-mono text-xl font-bold text-cyan-300 tabular-nums">
              {didAssigned} / {state.didPool.length}
            </div>
            <div className="font-mono text-[10px] text-emerald-400">{didAvailable} available</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#080d18] p-3.5">
            <div className="text-[11px] text-slate-400">Active SIP Extensions</div>
            <div className="mt-1 font-mono text-xl font-bold text-slate-100 tabular-nums">
              {activeSipCount}
            </div>
            <div className="font-mono text-[10px] text-slate-400">FreeSWITCH &amp; Asterisk</div>
          </div>
          <button
            type="button"
            onClick={() => setSubTab('trunks')}
            className="rounded-xl border border-cyan-500/35 bg-[#080d18] p-3.5 text-left transition hover:border-cyan-400"
          >
            <div className="text-[11px] text-cyan-300">Wholesale SIP Trunks</div>
            <div className="mt-1 font-mono text-xl font-bold text-cyan-200 tabular-nums">
              {(state.sipTrunks || []).filter((t) => t.status === 'Active').length} / {(state.sipTrunks || []).length}
            </div>
            <div className="font-mono text-[10px] text-slate-400">
              {(state.voiceGateways || []).length} voice gateways →
            </div>
          </button>
          <div className="rounded-xl border border-slate-800 bg-[#080d18] p-3.5">
            <div className="text-[11px] text-slate-400">Combined Voice Wallets</div>
            <div className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
              ৳{totalWalletBdt.toFixed(2)}
            </div>
            <div className="font-mono text-[10px] text-slate-400">{state.cdrLogs.length} CDR logs</div>
          </div>
          <div className="rounded-xl border border-slate-800 bg-[#080d18] p-3.5">
            <div className="text-[11px] text-slate-400">IPTSP Resellers</div>
            <div className="mt-1 font-mono text-xl font-bold text-violet-300 tabular-nums">
              {state.resellers.length}
            </div>
            <div className="font-mono text-[10px] text-slate-400">Multi-tenant domains</div>
          </div>
        </div>

        {/* Sub-tab Dock */}
        <div className="mt-4 flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-[#080d18] p-1.5">
          {navTabs.map((t) => {
            const Icon = t.icon;
            const active = subTab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setSubTab(t.key)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                  active
                    ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-500/40'
                    : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-100'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Zero Balance Auto-Cut Alert */}
      {(autoCutBanner || zeroBalanceWallets.length > 0) && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>
              {autoCutBanner ||
                `Prepaid Auto-Cut Alert: ${zeroBalanceWallets.map((w) => w.accountName).join(', ')} balance is ৳0.00. Outbound paid calls are blocked until recharged.`}
            </span>
          </div>
          <button
            type="button"
            onClick={() => setSubTab('billing')}
            className="rounded-lg border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 text-[11px] font-bold text-rose-100 hover:bg-rose-500/30"
          >
            Recharge Wallet
          </button>
        </div>
      )}

      {/* Wholesale SIP Trunks & Voice Gateway Selector */}
      {subTab === 'trunks' && (
        <IptspSipTrunkTool
          token={token}
          state={state}
          onStateChange={setState}
          onNotify={notify}
        />
      )}

      {/* 1. DID Pool (096xx) */}
      {subTab === 'did' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <form onSubmit={handleAddDid} className="noc-card space-y-3 rounded-2xl p-5 xl:col-span-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <Plus className="h-4 w-4 text-cyan-400" />
              <span>Add 096xx DID Number</span>
            </div>
            <input
              type="text"
              required
              value={didNumber}
              onChange={(e) => setDidNumber(e.target.value)}
              placeholder="09612-700110"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                value={didFee}
                onChange={(e) => setDidFee(e.target.value)}
                placeholder="Fee (BDT)"
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              />
              <input
                type="number"
                min={1}
                value={didChannels}
                onChange={(e) => setDidChannels(e.target.value)}
                placeholder="Channels"
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <select
              value={didOwnerType}
              onChange={(e) => setDidOwnerType(e.target.value as DidOwnerType)}
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
            >
              <option value="Unassigned">Unassigned (Stock)</option>
              <option value="Subscriber">Subscriber</option>
              <option value="ISP">ISP Partner</option>
              <option value="IIG">IIG Carrier</option>
              <option value="Internal">Internal Hotline</option>
            </select>
            <input
              type="text"
              value={didAssignedTo}
              onChange={(e) => setDidAssignedTo(e.target.value)}
              placeholder="Assigned entity / FC-1001 (optional)"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
            />
            <input
              type="text"
              value={didPop}
              onChange={(e) => setDidPop(e.target.value)}
              placeholder="POP / Zone"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-cyan-600 px-3 py-2 text-xs font-bold text-white hover:bg-cyan-500"
            >
              Add to DID Pool
            </button>
          </form>

          <div className="noc-card overflow-hidden rounded-2xl p-5 xl:col-span-8">
            <div className="mb-3 text-sm font-bold text-slate-100">
              096xx DID Inventory ({state.didPool.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 font-mono text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">DID Number</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 pr-3">Assigned To</th>
                    <th className="py-2 pr-3">Fee / Mo</th>
                    <th className="py-2 pr-3">Ch</th>
                    <th className="py-2 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {state.didPool.map((d) => (
                    <tr key={d.id} className="hover:bg-slate-800/30">
                      <td className="py-2.5 pr-3 font-mono font-bold text-cyan-300">{d.number}</td>
                      <td className="py-2.5 pr-3">
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                            d.status === 'Available'
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : d.status === 'Locked'
                                ? 'bg-amber-500/15 text-amber-300'
                                : 'bg-cyan-500/15 text-cyan-300'
                          }`}
                        >
                          {d.status}
                        </span>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-200">
                        {d.assignedTo || <span className="text-slate-500">Stock Pool</span>}
                        <div className="font-mono text-[10px] text-slate-500">{d.ownerType} · {d.popOrZone}</div>
                      </td>
                      <td className="py-2.5 pr-3 font-mono text-slate-200">৳{d.monthlyFeeBdt}</td>
                      <td className="py-2.5 pr-3 font-mono text-slate-300">{d.channels}</td>
                      <td className="py-2.5 text-right whitespace-nowrap">
                        {d.status !== 'Locked' ? (
                          <button
                            type="button"
                            onClick={() => void handleDidStatus(d.id, 'Locked')}
                            className="mr-1.5 inline-flex items-center gap-1 rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[10px] font-semibold text-amber-300 hover:bg-amber-500/20"
                          >
                            <Lock className="h-3 w-3" /> Lock
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => void handleDidStatus(d.id, 'Available')}
                            className="mr-1.5 inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                          >
                            <Unlock className="h-3 w-3" /> Release
                          </button>
                        )}
                        {d.status === 'Assigned' && (
                          <button
                            type="button"
                            onClick={() => void handleDidStatus(d.id, 'Available')}
                            className="rounded border border-slate-700 px-2 py-1 text-[10px] font-semibold text-slate-300 hover:bg-slate-800"
                          >
                            Free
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

      {/* 2. SIP Extensions */}
      {subTab === 'sip' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <form onSubmit={handleAddSip} className="noc-card space-y-3 rounded-2xl p-5 xl:col-span-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <Server className="h-4 w-4 text-cyan-400" />
              <span>Provision SIP Extension</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                required
                value={sipExt}
                onChange={(e) => setSipExt(e.target.value)}
                placeholder="Ext (e.g. 1006)"
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              />
              <input
                type="text"
                required
                value={sipUser}
                onChange={(e) => setSipUser(e.target.value)}
                placeholder="SIP username"
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <input
              type="text"
              value={sipName}
              onChange={(e) => setSipName(e.target.value)}
              placeholder="Display Name (e.g. Dhanmondi Desk)"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
            />
            <input
              type="password"
              autoComplete="new-password"
              value={sipPassword}
              onChange={(e) => setSipPassword(e.target.value)}
              placeholder="SIP Secret (masked after save)"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={sipDomain}
                onChange={(e) => setSipDomain(e.target.value)}
                placeholder="sip.alobd.com"
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              />
              <input
                type="number"
                min={1}
                value={sipChannels}
                onChange={(e) => setSipChannels(e.target.value)}
                placeholder="Channels"
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <select
                value={sipEngine}
                onChange={(e) => setSipEngine(e.target.value as SipEngine)}
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              >
                <option value="FreeSWITCH">FreeSWITCH XML</option>
                <option value="Asterisk">Asterisk PJSIP</option>
              </select>
              <input
                type="text"
                value={sipDid}
                onChange={(e) => setSipDid(e.target.value)}
                placeholder="CallerID DID"
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <input
              type="text"
              value={sipOwner}
              onChange={(e) => setSipOwner(e.target.value)}
              placeholder="Owner / ISP / Subscriber"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
            />
            <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-[10px] text-emerald-300">
              <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
              <span>Passwords are hashed server-side and never returned or saved raw in localStorage.</span>
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-cyan-600 px-3 py-2 text-xs font-bold text-white hover:bg-cyan-500"
            >
              Create Extension
            </button>
          </form>

          <div className="noc-card space-y-3 rounded-2xl p-5 xl:col-span-8">
            <div className="text-sm font-bold text-slate-100">
              SIP Accounts &amp; Extensions ({state.sipAccounts.length})
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 font-mono text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Ext / User</th>
                    <th className="py-2 pr-3">Domain &amp; DID</th>
                    <th className="py-2 pr-3">Engine</th>
                    <th className="py-2 pr-3">Secret</th>
                    <th className="py-2 pr-3">Status</th>
                    <th className="py-2 text-right">Controls</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {state.sipAccounts.map((s) => (
                    <React.Fragment key={s.id}>
                      <tr className="hover:bg-slate-800/30">
                        <td className="py-2.5 pr-3">
                          <div className="font-mono font-bold text-cyan-300">
                            {s.extension} <span className="text-slate-400">({s.username})</span>
                          </div>
                          <div className="text-[11px] text-slate-300">{s.displayName}</div>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[11px]">
                          <div className="text-slate-200">{s.domain}</div>
                          <div className="text-slate-500">{s.assignedDid || '—'} · {s.concurrentChannels} ch</div>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[11px] text-violet-300">{s.engine}</td>
                        <td className="py-2.5 pr-3 font-mono text-[11px]">
                          {s.hasPassword ? (
                            <span className="text-emerald-300">•••••••• (Set)</span>
                          ) : (
                            <span className="text-amber-300">Not set</span>
                          )}
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                              s.status === 'Active'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {s.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setSnippetExtId(snippetExtId === s.id ? null : s.id)}
                            className="mr-1.5 inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-[10px] font-semibold text-cyan-300 hover:bg-cyan-500/20"
                          >
                            <Code2 className="h-3 w-3" /> Config
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleSip(s)}
                            className="rounded border border-slate-700 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-slate-800"
                          >
                            {s.status === 'Active' ? 'Suspend' : 'Enable'}
                          </button>
                        </td>
                      </tr>
                      {snippetExtId === s.id && (
                        <tr>
                          <td colSpan={6} className="bg-[#050912] p-3">
                            <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-emerald-300">
                              {renderProvisionSnippet(s)}
                            </pre>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* 3. Billing, Rate Card & CDR */}
      {subTab === 'billing' && (
        <div className="space-y-5">
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Wallet & Recharge */}
            <form onSubmit={handleRecharge} className="noc-card space-y-3 rounded-2xl p-5 xl:col-span-5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <Wallet className="h-4 w-4 text-emerald-400" />
                <span>Voice Wallets &amp; Minute Recharge</span>
              </div>
              <div className="space-y-2">
                {state.wallets.map((w) => (
                  <div
                    key={w.id}
                    onClick={() => setSelectedWalletId(w.id)}
                    className={`flex cursor-pointer items-center justify-between rounded-lg border px-3 py-2 text-xs ${
                      selectedWalletId === w.id
                        ? 'border-cyan-500/60 bg-cyan-500/10'
                        : 'border-slate-800 bg-[#080d18]'
                    }`}
                  >
                    <div>
                      <div className="font-semibold text-slate-100">{w.accountName}</div>
                      <div className="font-mono text-[10px] text-slate-400">
                        {w.accountType} · {w.billingMode}
                        {w.billingMode === 'Postpaid' ? ` (Limit ৳${w.creditLimitBdt})` : ''}
                      </div>
                    </div>
                    <div
                      className={`font-mono text-sm font-bold tabular-nums ${
                        w.balanceBdt <= 0 ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      ৳{w.balanceBdt.toFixed(2)}
                    </div>
                  </div>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-2 pt-1">
                <input
                  type="number"
                  min={1}
                  required
                  value={rechargeAmount}
                  onChange={(e) => setRechargeAmount(e.target.value)}
                  placeholder="Amount (BDT)"
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
                />
                <select
                  value={rechargeMethod}
                  onChange={(e) => setRechargeMethod(e.target.value as RechargeMethod)}
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
                >
                  <option value="bKash">bKash</option>
                  <option value="Nagad">Nagad</option>
                  <option value="SSLCommerz">SSLCommerz</option>
                  <option value="Bank Transfer">Bank Transfer</option>
                </select>
              </div>
              <input
                type="text"
                value={rechargeTrxId}
                onChange={(e) => setRechargeTrxId(e.target.value)}
                placeholder="TrxID (optional — auto-generated in demo)"
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              />
              <button
                type="submit"
                className="w-full rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                Recharge Selected Wallet
              </button>
            </form>

            {/* Rate Card */}
            <div className="noc-card rounded-2xl p-5 xl:col-span-7">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                  <Coins className="h-4 w-4 text-amber-400" />
                  <span>Voice Rate Card &amp; Billing Pulse</span>
                </div>
                <span className="font-mono text-[10px] text-slate-400">Live edits affect WebRTC Dialer</span>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 font-mono text-[10px] uppercase text-slate-400">
                    <tr>
                      <th className="py-2 pr-3">Destination</th>
                      <th className="py-2 pr-3">Prefix</th>
                      <th className="py-2 pr-3">৳ / Min</th>
                      <th className="py-2 pr-3">Pulse</th>
                      <th className="py-2">Mode</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {state.rateCard.map((r) => (
                      <tr key={r.id}>
                        <td className="py-2 pr-3 font-semibold text-slate-200">{r.label}</td>
                        <td className="py-2 pr-3 font-mono text-[10px] text-slate-400">{r.prefixPattern}</td>
                        <td className="py-2 pr-3">
                          <input
                            type="number"
                            step="0.05"
                            min={0}
                            value={r.ratePerMinBdt}
                            onChange={(e) =>
                              void handleRateUpdate(r.id, { ratePerMinBdt: Math.max(0, Number(e.target.value) || 0) })
                            }
                            className="w-20 rounded border border-slate-700 bg-[#080d18] px-2 py-1 font-mono text-xs text-emerald-300"
                          />
                        </td>
                        <td className="py-2 pr-3">
                          <select
                            value={r.pulseSec}
                            onChange={(e) =>
                              void handleRateUpdate(r.id, { pulseSec: Number(e.target.value) === 60 ? 60 : 1 })
                            }
                            className="rounded border border-slate-700 bg-[#080d18] px-2 py-1 font-mono text-[11px] text-slate-200"
                          >
                            <option value={1}>1s Pulse</option>
                            <option value={60}>60s Pulse</option>
                          </select>
                        </td>
                        <td className="py-2">
                          <select
                            value={r.billingMode}
                            onChange={(e) =>
                              void handleRateUpdate(r.id, {
                                billingMode: e.target.value === 'Postpaid' ? 'Postpaid' : 'Prepaid',
                              })
                            }
                            className="rounded border border-slate-700 bg-[#080d18] px-2 py-1 font-mono text-[11px] text-slate-200"
                          >
                            <option value="Prepaid">Prepaid</option>
                            <option value="Postpaid">Postpaid</option>
                          </select>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* CDR History */}
          <div className="noc-card rounded-2xl p-5">
            <div className="mb-3 flex items-center justify-between">
              <div className="text-sm font-bold text-slate-100">
                Call Detail Records (CDR) — {state.cdrLogs.length} Calls
              </div>
              <span className="font-mono text-[10px] text-cyan-300">Auto-populated by WebRTC Dialer</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 font-mono text-[10px] uppercase text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Call ID</th>
                    <th className="py-2 pr-3">Caller → Callee</th>
                    <th className="py-2 pr-3">Destination</th>
                    <th className="py-2 pr-3">Dur / Billed</th>
                    <th className="py-2 pr-3">Charge</th>
                    <th className="py-2 pr-3">Wallet</th>
                    <th className="py-2">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {state.cdrLogs.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-800/30">
                      <td className="py-2 pr-3 font-mono text-[11px] text-cyan-300">{c.callId}</td>
                      <td className="py-2 pr-3 font-mono text-slate-100">
                        {c.caller} → {c.callee}
                      </td>
                      <td className="py-2 pr-3 text-slate-300">{c.destinationLabel}</td>
                      <td className="py-2 pr-3 font-mono text-slate-300">
                        {formatDuration(c.durationSec)} / {c.billedSec}s
                      </td>
                      <td className="py-2 pr-3 font-mono font-bold text-emerald-400">
                        ৳{c.costBdt.toFixed(2)}
                      </td>
                      <td className="py-2 pr-3 text-[11px] text-slate-400">{c.walletName}</td>
                      <td className="py-2">
                        <span
                          className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                            c.status === 'Auto-Cut (৳0)'
                              ? 'bg-rose-500/15 text-rose-300'
                              : 'bg-emerald-500/15 text-emerald-300'
                          }`}
                        >
                          {c.status}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Recharges */}
          <div className="noc-card rounded-2xl p-5">
            <div className="mb-2 text-sm font-bold text-slate-100">Recent Recharges ({state.recharges.length})</div>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {state.recharges.slice(0, 6).map((rc) => (
                <div key={rc.id} className="rounded-lg border border-slate-800 bg-[#080d18] p-3 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-slate-100">{rc.method}</span>
                    <span className="font-mono font-bold text-emerald-400">+৳{rc.amountBdt.toFixed(2)}</span>
                  </div>
                  <div className="mt-1 truncate text-[11px] text-slate-400">{rc.walletName}</div>
                  <div className="mt-0.5 font-mono text-[10px] text-slate-500">TrxID: {rc.trxId}</div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 4. WebRTC Browser Dialer */}
      {subTab === 'dialer' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="noc-card mx-auto w-full max-w-md space-y-4 rounded-2xl p-5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <PhoneCall className="h-4 w-4 text-emerald-400" />
                <span>WebRTC Softphone</span>
              </div>
              <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                SIP.js / JsSIP Hook Ready
              </span>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <select
                value={callerExt}
                disabled={callActive}
                onChange={(e) => setCallerExt(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 font-mono text-xs text-slate-100"
              >
                {state.sipAccounts.map((s) => (
                  <option key={s.id} value={s.extension}>
                    Ext {s.extension} ({s.displayName})
                  </option>
                ))}
              </select>
              <select
                value={dialWalletId}
                disabled={callActive}
                onChange={(e) => setDialWalletId(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 font-mono text-xs text-slate-100"
              >
                {state.wallets.map((w) => (
                  <option key={w.id} value={w.id}>
                    {w.accountName} (৳{w.balanceBdt.toFixed(2)})
                  </option>
                ))}
              </select>
            </div>

            {/* Display Screen */}
            <div className="rounded-xl border border-slate-700/80 bg-[#050912] p-4 text-center">
              <div className="flex items-center justify-center gap-1">
                <input
                  type="text"
                  value={dialInput}
                  disabled={callActive}
                  onChange={(e) => setDialInput(e.target.value)}
                  placeholder="Enter 096xx / 017xx / Ext"
                  className="w-full bg-transparent text-center font-mono text-xl font-bold tracking-wider text-slate-100 outline-none"
                />
                {!callActive && dialInput && (
                  <button
                    type="button"
                    onClick={() => setDialInput((p) => p.slice(0, -1))}
                    className="rounded p-1 text-slate-400 hover:text-slate-100"
                    title="Backspace"
                  >
                    <Delete className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="mt-1 font-mono text-[11px] text-cyan-300">{dialRate.label}</div>
              <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                Rate: ৳{dialRate.ratePerMinBdt.toFixed(2)}/min · {dialRate.pulseSec}s pulse
              </div>

              {callActive && (
                <div className="mt-3 flex items-center justify-center gap-4 border-t border-slate-800 pt-3 font-mono">
                  <span className="text-lg font-bold text-emerald-400 tabular-nums">
                    {formatDuration(callElapsed)}
                  </span>
                  <span className="text-xs text-amber-300">
                    Cost: ৳{liveCallCharge.costBdt.toFixed(2)}
                  </span>
                  {callHold && <span className="rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-200">HOLD</span>}
                </div>
              )}
            </div>

            {/* Keypad */}
            <div className="grid grid-cols-3 gap-2">
              {DIALPAD_KEYS.map((k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => {
                    playDtmfTone(k);
                    if (!callActive) setDialInput((p) => `${p}${k}`);
                    else notify(`Sent DTMF tone "${k}" on active call.`);
                  }}
                  className="rounded-xl border border-slate-800 bg-[#080d18] py-3 font-mono text-base font-bold text-slate-100 transition hover:border-cyan-500/50 hover:bg-slate-800"
                >
                  {k}
                </button>
              ))}
            </div>

            {/* Controls */}
            {!callActive ? (
              <button
                type="button"
                onClick={startSimulatedCall}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 py-3 text-sm font-bold text-white hover:bg-emerald-500"
              >
                <PhoneCall className="h-4 w-4" />
                <span>Call Now (Simulate WebRTC)</span>
              </button>
            ) : (
              <div className="grid grid-cols-3 gap-2">
                <button
                  type="button"
                  onClick={() => setCallMuted((m) => !m)}
                  className={`flex items-center justify-center gap-1 rounded-xl border py-2.5 text-xs font-bold ${
                    callMuted
                      ? 'border-amber-500/60 bg-amber-500/20 text-amber-200'
                      : 'border-slate-700 bg-[#080d18] text-slate-200'
                  }`}
                >
                  {callMuted ? <MicOff className="h-3.5 w-3.5" /> : <Mic className="h-3.5 w-3.5" />}
                  <span>{callMuted ? 'Muted' : 'Mute'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setCallHold((h) => !h)}
                  className={`flex items-center justify-center gap-1 rounded-xl border py-2.5 text-xs font-bold ${
                    callHold
                      ? 'border-cyan-500/60 bg-cyan-500/20 text-cyan-200'
                      : 'border-slate-700 bg-[#080d18] text-slate-200'
                  }`}
                >
                  {callHold ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
                  <span>{callHold ? 'Resume' : 'Hold'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => void finishCall('Answered')}
                  className="flex items-center justify-center gap-1 rounded-xl bg-rose-600 py-2.5 text-xs font-bold text-white hover:bg-rose-500"
                >
                  <PhoneOff className="h-3.5 w-3.5" />
                  <span>Hangup</span>
                </button>
              </div>
            )}
          </div>

          {/* Dialer Telemetry & Quick Targets */}
          <div className="space-y-4 lg:col-span-7">
            <div className="noc-card space-y-3 rounded-2xl p-5">
              <div className="text-sm font-bold text-slate-100">Quick Dial Presets &amp; Balance Guard</div>
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                {[
                  { label: 'App-to-App (Free)', num: '1002' },
                  { label: 'BD Mobile (GP)', num: '01711223344' },
                  { label: 'BTCL / PSTN', num: '029876543' },
                  { label: '09612 On-Net', num: '09612-700101' },
                  { label: 'India Mobile', num: '+919830011223' },
                  { label: 'USA / UK', num: '+12125550199' },
                ].map((q) => (
                  <button
                    key={q.num}
                    type="button"
                    disabled={callActive}
                    onClick={() => setDialInput(q.num)}
                    className="rounded-lg border border-slate-800 bg-[#080d18] p-2.5 text-left text-xs hover:border-cyan-500/50"
                  >
                    <div className="font-semibold text-slate-200">{q.label}</div>
                    <div className="font-mono text-[11px] text-cyan-300">{q.num}</div>
                  </button>
                ))}
              </div>
              <div className="grid grid-cols-2 gap-3 pt-1 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
                  <div className="text-[10px] text-slate-400">Wallet Balance</div>
                  <div className={`font-mono text-base font-bold ${dialWallet && dialWallet.balanceBdt <= 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
                    ৳{(dialWallet?.balanceBdt || 0).toFixed(2)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
                  <div className="text-[10px] text-slate-400">Talktime Left</div>
                  <div className="font-mono text-base font-bold text-cyan-300">
                    {activeCallEstMinutes === Infinity ? 'Unlimited' : `${Math.floor(activeCallEstMinutes)} min`}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
                  <div className="text-[10px] text-slate-400">Auto-Cut Guard</div>
                  <div className="font-mono text-base font-bold text-slate-100">
                    {dialWallet?.billingMode === 'Prepaid' ? 'At ৳0.00' : 'Postpaid'}
                  </div>
                </div>
              </div>
            </div>

            <div className="noc-card rounded-2xl p-5">
              <div className="mb-2 text-sm font-bold text-slate-100">Recent Dialed CDRs</div>
              <div className="space-y-2">
                {state.cdrLogs.slice(0, 5).map((c) => (
                  <div key={c.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2 text-xs">
                    <div>
                      <span className="font-mono font-bold text-cyan-300">{c.caller} → {c.callee}</span>
                      <span className="ml-2 text-[11px] text-slate-400">{c.destinationLabel}</span>
                    </div>
                    <div className="flex items-center gap-3 font-mono text-[11px]">
                      <span className="text-slate-300">{formatDuration(c.durationSec)}</span>
                      <span className="font-bold text-emerald-400">৳{c.costBdt.toFixed(2)}</span>
                      <span className={c.status === 'Auto-Cut (৳0)' ? 'text-rose-300' : 'text-emerald-300'}>{c.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 5. Cloud PBX */}
      {subTab === 'pbx' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <div className="noc-card space-y-4 rounded-2xl p-5 xl:col-span-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <Headphones className="h-4 w-4 text-cyan-400" />
                <span>IVR Greeting &amp; DTMF Menu</span>
              </div>
              <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-emerald-300">
                <input
                  type="checkbox"
                  checked={state.pbx.recordingEnabled}
                  onChange={(e) => void handleSavePbx(e.target.checked)}
                  className="h-3.5 w-3.5 accent-emerald-500"
                />
                <span>Call Recording</span>
              </label>
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-400">Bangla IVR Greeting</label>
              <textarea
                rows={2}
                value={ivrBn}
                onChange={(e) => setIvrBn(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-slate-400">English IVR Greeting</label>
              <textarea
                rows={2}
                value={ivrEn}
                onChange={(e) => setIvrEn(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <div className="space-y-2">
              {state.pbx.ivrRoutes.map((route) => (
                <div key={route.dtmf} className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2 text-xs">
                  <div className="flex items-center gap-2.5">
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded bg-cyan-500/20 font-mono text-xs font-bold text-cyan-300">
                      {route.dtmf}
                    </span>
                    <span className="font-semibold text-slate-200">{route.label}</span>
                  </div>
                  <span className="font-mono text-[11px] text-emerald-300">
                    {route.targetType}: {route.target}
                  </span>
                </div>
              ))}
            </div>
            <button
              type="button"
              onClick={() => void handleSavePbx()}
              className="w-full rounded-lg bg-cyan-600 px-3 py-2 text-xs font-bold text-white hover:bg-cyan-500"
            >
              Save IVR &amp; PBX Settings
            </button>
          </div>

          <div className="space-y-5 xl:col-span-6">
            <div className="noc-card space-y-3 rounded-2xl p-5">
              <div className="text-sm font-bold text-slate-100">Ring Groups &amp; Call Queues</div>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {state.pbx.ringGroups.map((rg) => (
                  <div key={rg.id} className="rounded-lg border border-slate-800 bg-[#080d18] p-3 text-xs">
                    <div className="font-bold text-cyan-300">{rg.name}</div>
                    <div className="mt-1 font-mono text-[10px] text-slate-400">
                      {rg.strategy} · Timeout {rg.timeoutSec}s
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-200">
                      Exts: {rg.extensions.join(', ')}
                    </div>
                  </div>
                ))}
                {state.pbx.queues.map((q) => (
                  <div key={q.id} className="rounded-lg border border-slate-800 bg-[#080d18] p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-bold text-emerald-300">{q.name}</span>
                      <span className="font-mono text-[10px] text-emerald-400">{q.slaPct}% SLA</span>
                    </div>
                    <div className="mt-1 font-mono text-[10px] text-slate-400">
                      {q.activeAgents} agents · Max Wait {q.maxWaitSec}s
                    </div>
                    <div className="mt-1 text-[11px] text-slate-300">MOH: {q.mohLabel}</div>
                  </div>
                ))}
              </div>
            </div>

            <div className="noc-card space-y-2.5 rounded-2xl p-5">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <FileAudio className="h-4 w-4 text-violet-400" />
                <span>Call Recording Archive ({state.pbx.recordings.length})</span>
              </div>
              <div className="max-h-56 space-y-2 overflow-y-auto pr-1">
                {state.pbx.recordings.map((rec) => (
                  <div key={rec.id} className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2 text-xs">
                    <div>
                      <span className="font-mono font-bold text-violet-300">{rec.callId}</span>
                      <span className="ml-2 font-mono text-slate-200">{rec.caller} → {rec.callee}</span>
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {formatDuration(rec.durationSec)} · {rec.sizeKb} KB
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* 6. Multi-Tenant IPTSP Resellers */}
      {subTab === 'resellers' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <form onSubmit={handleAddReseller} className="noc-card space-y-3 rounded-2xl p-5 xl:col-span-4">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <Users className="h-4 w-4 text-cyan-400" />
              <span>Add ISP / IIG IPTSP Reseller</span>
            </div>
            <input
              type="text"
              required
              value={rsName}
              onChange={(e) => setRsName(e.target.value)}
              placeholder="Company Name (e.g. Rajshahi Fiber ISP)"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
            />
            <input
              type="text"
              required
              value={rsDomain}
              onChange={(e) => setRsDomain(e.target.value)}
              placeholder="Branded SIP Domain (sip.example.net)"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
            />
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={1}
                value={rsQuota}
                onChange={(e) => setRsQuota(e.target.value)}
                placeholder="DID Quota"
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              />
              <input
                type="number"
                min={0}
                value={rsMarkup}
                onChange={(e) => setRsMarkup(e.target.value)}
                placeholder="Markup %"
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                min={0}
                value={rsBalance}
                onChange={(e) => setRsBalance(e.target.value)}
                placeholder="Opening Balance"
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              />
              <select
                value={rsBilling}
                onChange={(e) => setRsBilling(e.target.value as BillingMode)}
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              >
                <option value="Prepaid">Prepaid</option>
                <option value="Postpaid">Postpaid</option>
              </select>
            </div>
            <input
              type="text"
              value={rsPhone}
              onChange={(e) => setRsPhone(e.target.value)}
              placeholder="Contact Phone (017xx-xxxxxx)"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
            />
            <button
              type="submit"
              className="w-full rounded-lg bg-cyan-600 px-3 py-2 text-xs font-bold text-white hover:bg-cyan-500"
            >
              Provision Reseller Tenant
            </button>
          </form>

          <div className="noc-card space-y-3 rounded-2xl p-5 xl:col-span-8">
            <div className="text-sm font-bold text-slate-100">
              Multi-Tenant IPTSP Resellers ({state.resellers.length})
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              {state.resellers.map((r) => {
                const quotaPct = Math.min(100, Math.round((r.didUsed / Math.max(1, r.didQuota)) * 100));
                return (
                  <div key={r.id} className="rounded-xl border border-slate-800 bg-[#080d18] p-4 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="font-bold text-slate-100">{r.companyName}</div>
                        <div className="font-mono text-[11px] text-cyan-300">{r.brandedDomain}</div>
                      </div>
                      <span
                        className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                          r.status === 'Active'
                            ? 'bg-emerald-500/15 text-emerald-300'
                            : 'bg-rose-500/15 text-rose-300'
                        }`}
                      >
                        {r.status}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-[11px]">
                      <div>
                        <div className="text-[10px] text-slate-500">Wallet</div>
                        <div className={r.walletBalanceBdt <= 0 ? 'font-bold text-rose-400' : 'font-bold text-emerald-400'}>
                          ৳{r.walletBalanceBdt.toFixed(0)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">Markup</div>
                        <div className="font-bold text-amber-300">+{r.markupPct}%</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500">Exts</div>
                        <div className="font-bold text-slate-100">{r.activeExtensions}</div>
                      </div>
                    </div>
                    <div className="mt-3">
                      <div className="mb-1 flex justify-between font-mono text-[10px] text-slate-400">
                        <span>DID Quota</span>
                        <span>{r.didUsed} / {r.didQuota} ({quotaPct}%)</span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                        <div className="h-full rounded-full bg-cyan-500" style={{ width: `${quotaPct}%` }} />
                      </div>
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-slate-800/80 pt-2.5">
                      <span className="font-mono text-[10px] text-slate-500">
                        {r.billingMode} · {r.contactPhone || '—'}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleToggleReseller(r.id, r.status)}
                        className="inline-flex items-center gap-1 rounded border border-slate-700 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-slate-800"
                      >
                        <CheckCircle2 className="h-3 w-3" />
                        <span>{r.status === 'Active' ? 'Suspend' : 'Activate'}</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

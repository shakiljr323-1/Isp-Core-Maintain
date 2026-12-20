import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  Check,
  Code2,
  Copy,
  Download,
  Network,
  Plus,
  Router,
  Server,
  ShieldCheck,
  Sliders,
  Trash2,
} from 'lucide-react';
import {
  addSipTrunkLocal,
  deleteSipTrunkLocal,
  IptspState,
  updateSipTrunkLocal,
  updateVoiceGatewayLocal,
  VoiceGateway,
  WholesaleSipTrunk,
} from '../utils/iptspStore';

interface IptspSipTrunkToolProps {
  token?: string | null;
  state: IptspState;
  onStateChange: (next: IptspState) => void;
  onNotify: (msg: string) => void;
}

type TrunkConfigFormat = 'freeswitch' | 'asterisk';

function buildTrunkConfig(trunk: WholesaleSipTrunk, gw: VoiceGateway | undefined, fmt: TrunkConfigFormat): string {
  const host = gw?.hostIp || '103.145.120.20';
  const port = gw?.sipPort || 5060;
  const proto = (gw?.protocol || 'UDP').toLowerCase();
  const secretToken = trunk.authMode === 'Digest Auth' ? '<REDACTED_SECRET>' : '';
  const jbMode = gw?.jitterBufferMode || 'Adaptive';
  const jbMin = gw?.jitterMinMs ?? 20;
  const jbMax = gw?.jitterMaxMs ?? 120;
  const jbAlert = gw?.jitterAlertThresholdMs ?? 30;
  const priority = gw?.failoverPriority ?? 1;

  if (fmt === 'asterisk') {
    return `; Asterisk PJSIP Wholesale Trunk (${trunk.trunkName} — ${trunk.corporateClient})
; Failover Priority: P${priority} | Jitter Buffer: ${jbMode} ${jbMin}-${jbMax}ms (Alert >${jbAlert}ms)
[${trunk.trunkName.toLowerCase()}]
type=endpoint
transport=transport-${proto}
context=from-corporate-trunk
disallow=all
allow=${trunk.codecs.toLowerCase().replace(/pcma/g, 'alaw').replace(/pcmu/g, 'ulaw').replace(/g\.729/g, 'g729').replace(/\s+/g, '')}
dtmf_mode=${trunk.dtmfMode === 'RFC2833' ? 'rfc4733' : trunk.dtmfMode === 'SIP INFO' ? 'info' : 'inband'}
aors=${trunk.trunkName.toLowerCase()}_aor${trunk.authMode === 'Digest Auth' ? `\nauth=${trunk.trunkName.toLowerCase()}_auth` : ''}
device_state_busy_at=${trunk.allocatedChannels}
; Channel Jitter Buffer (chan_pjsip / func_jitterbuffer)
; Set(JITTERBUFFER(${jbMode.toLowerCase()})=${jbMax},${jbMin})

[${trunk.trunkName.toLowerCase()}_aor]
type=aor
contact=sip:${trunk.remoteIpOrDomain}:${port}
max_contacts=${trunk.allocatedChannels}

[${trunk.trunkName.toLowerCase()}_identify]
type=identify
endpoint=${trunk.trunkName.toLowerCase()}
match=${trunk.remoteIpOrDomain}${
      trunk.authMode === 'Digest Auth'
        ? `\n\n[${trunk.trunkName.toLowerCase()}_auth]\ntype=auth\nauth_type=userpass\nusername=${trunk.username}\npassword=${secretToken}`
        : ''
    }`;
  }

  return `<!-- FreeSWITCH Sofia Gateway Trunk (${trunk.trunkName} — ${trunk.corporateClient}) -->
<!-- Voice Gateway: ${trunk.gatewayName} (${host}:${port}/${gw?.protocol || 'UDP'}) | Failover P${priority} -->
<!-- Jitter Buffer: ${jbMode} ${jbMin}-${jbMax}ms (Alert >${jbAlert}ms) -->
<include>
  <gateway name="${trunk.trunkName}">
    <param name="realm" value="${trunk.remoteIpOrDomain}"/>
    <param name="proxy" value="${trunk.remoteIpOrDomain}:${port}"/>
    <param name="register" value="${trunk.authMode === 'Digest Auth' ? 'true' : 'false'}"/>${
      trunk.authMode === 'Digest Auth'
        ? `\n    <param name="username" value="${trunk.username}"/>\n    <param name="password" value="${secretToken}"/>`
        : ''
    }
    <param name="register-transport" value="${proto}"/>
    <param name="dtmf-type" value="${trunk.dtmfMode.toLowerCase().replace(/\s+/g, '-')}"/>
    <param name="codec-prefs" value="${trunk.codecs}"/>
    <param name="channels" value="${trunk.allocatedChannels}"/>
    <param name="caller-id-in-from" value="true"/>
    <param name="jitterbuffer_msec" value="${jbMin}:${jbMax}:20"/>
    <param name="rtp-autoflush-during-bridge" value="${jbMode === 'Adaptive' ? 'true' : 'false'}"/>
    <!-- DID Prefix Pool: ${trunk.didPrefix}x -->
  </gateway>
</include>`;
}

export const IptspSipTrunkTool: React.FC<IptspSipTrunkToolProps> = ({
  token,
  state,
  onStateChange,
  onNotify,
}) => {
  const isDemoToken = !token || token.startsWith('demo-local-token:');
  const gateways = useMemo(
    () =>
      [...(state.voiceGateways || [])].sort(
        (a, b) => (a.failoverPriority ?? 99) - (b.failoverPriority ?? 99)
      ),
    [state.voiceGateways]
  );
  const trunks = useMemo(() => state.sipTrunks || [], [state.sipTrunks]);
  const [showJitterDrawer, setShowJitterDrawer] = useState(true);

  const callTrunkApi = async (url: string, method: string, body?: unknown): Promise<IptspState | null> => {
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
      return (await res.json()) as IptspState;
    } catch {
      return null;
    }
  };

  const [selectedGatewayFilter, setSelectedGatewayFilter] = useState<string>('ALL');
  const [formGatewayId, setFormGatewayId] = useState<string>(() => gateways[0]?.id || 'vgw-1');
  const [trunkName, setTrunkName] = useState('');
  const [corporateClient, setCorporateClient] = useState('');
  const [remoteIp, setRemoteIp] = useState('');
  const [authMode, setAuthMode] = useState<'IP Auth' | 'Digest Auth'>('IP Auth');
  const [username, setUsername] = useState('');
  const [secret, setSecret] = useState('');
  const [allocatedChannels, setAllocatedChannels] = useState('30');
  const [codecs, setCodecs] = useState('PCMA, PCMU, G.729');
  const [didPrefix, setDidPrefix] = useState('09612-705');
  const [dtmfMode, setDtmfMode] = useState<'RFC2833' | 'SIP INFO' | 'Inband'>('RFC2833');
  const [monthlyFee, setMonthlyFee] = useState('9000');

  const [configTrunkId, setConfigTrunkId] = useState<string | null>(null);
  const [configFmt, setConfigFmt] = useState<TrunkConfigFormat>('freeswitch');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const gatewayUsageMap = useMemo(() => {
    const map: Record<string, { allocated: number; active: number; trunkCount: number }> = {};
    for (const gw of gateways) {
      map[gw.id] = { allocated: 0, active: 0, trunkCount: 0 };
    }
    for (const t of trunks) {
      if (!map[t.gatewayId]) map[t.gatewayId] = { allocated: 0, active: 0, trunkCount: 0 };
      if (t.status === 'Active') {
        map[t.gatewayId].allocated += t.allocatedChannels;
        map[t.gatewayId].active += t.activeCalls;
      }
      map[t.gatewayId].trunkCount += 1;
    }
    return map;
  }, [gateways, trunks]);

  const filteredTrunks = useMemo(
    () =>
      selectedGatewayFilter === 'ALL'
        ? trunks
        : trunks.filter((t) => t.gatewayId === selectedGatewayFilter),
    [trunks, selectedGatewayFilter]
  );

  const selectedFormGw = gateways.find((g) => g.id === formGatewayId) || gateways[0];
  const selectedFormGwUsed = selectedFormGw ? gatewayUsageMap[selectedFormGw.id]?.allocated || 0 : 0;
  const selectedFormGwAvail = selectedFormGw ? Math.max(0, selectedFormGw.maxChannels - selectedFormGwUsed) : 0;

  const handleSelectGatewayCard = (gwId: string) => {
    setFormGatewayId(gwId);
    setSelectedGatewayFilter((prev) => (prev === gwId ? 'ALL' : gwId));
  };

  const handleCreateTrunk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!trunkName.trim() || !corporateClient.trim() || !remoteIp.trim()) return;
    const reqCh = Math.max(1, Number(allocatedChannels) || 10);
    if (selectedFormGw && reqCh > selectedFormGwAvail) {
      onNotify(
        `Warning: ${selectedFormGw.name} has ${selectedFormGwAvail} free channels, allocating ${reqCh} (overcommit allowed in demo).`
      );
    }
    const payload = {
      trunkName: trunkName.trim(),
      corporateClient: corporateClient.trim(),
      gatewayId: formGatewayId,
      remoteIpOrDomain: remoteIp.trim(),
      authMode,
      username: username.trim() || trunkName.trim().toLowerCase(),
      secret: authMode === 'Digest Auth' ? secret : undefined,
      allocatedChannels: reqCh,
      codecs,
      didPrefix,
      dtmfMode,
      monthlyFeeBdt: Number(monthlyFee) || 0,
    };
    const remote = await callTrunkApi('/api/iptsp/trunks', 'POST', payload);
    onStateChange(remote || addSipTrunkLocal(payload));
    setTrunkName('');
    setCorporateClient('');
    setRemoteIp('');
    setUsername('');
    setSecret('');
    onNotify(`Wholesale SIP trunk provisioned on ${selectedFormGw?.name || 'gateway'} (${reqCh} channels).`);
  };

  const handleToggleStatus = async (trunk: WholesaleSipTrunk) => {
    const nextStatus = trunk.status === 'Active' ? 'Suspended' : 'Active';
    const remote = await callTrunkApi(`/api/iptsp/trunks/${encodeURIComponent(trunk.id)}`, 'PUT', {
      status: nextStatus,
    });
    onStateChange(remote || updateSipTrunkLocal(trunk.id, { status: nextStatus }));
    onNotify(`Trunk ${trunk.trunkName} set to ${nextStatus}.`);
  };

  const handleReassignGateway = async (trunkId: string, gatewayId: string) => {
    const remote = await callTrunkApi(`/api/iptsp/trunks/${encodeURIComponent(trunkId)}`, 'PUT', {
      gatewayId,
    });
    onStateChange(remote || updateSipTrunkLocal(trunkId, { gatewayId }));
    const gw = gateways.find((g) => g.id === gatewayId);
    onNotify(`Trunk reassigned to Voice Gateway: ${gw?.name || gatewayId}.`);
  };

  const handleDeleteTrunk = async (trunk: WholesaleSipTrunk) => {
    const remote = await callTrunkApi(`/api/iptsp/trunks/${encodeURIComponent(trunk.id)}`, 'DELETE');
    onStateChange(remote || deleteSipTrunkLocal(trunk.id));
    if (configTrunkId === trunk.id) setConfigTrunkId(null);
    onNotify(`Removed wholesale trunk ${trunk.trunkName}.`);
  };

  const handleCopy = (id: string, text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(text);
    }
    setCopiedId(id);
    onNotify('SIP Trunk configuration copied to clipboard.');
    window.setTimeout(() => setCopiedId(null), 1600);
  };

  const handleDownload = (trunkNameValue: string, text: string) => {
    const ext = configFmt === 'freeswitch' ? 'xml' : 'conf';
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${trunkNameValue}-${configFmt}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Downloaded ${trunkNameValue}-${configFmt}.${ext}.`);
  };

  const handleUpdateGateway = async (
    gwId: string,
    patch: Partial<
      Pick<
        VoiceGateway,
        | 'status'
        | 'failoverPriority'
        | 'jitterBufferMode'
        | 'jitterMinMs'
        | 'jitterMaxMs'
        | 'jitterAlertThresholdMs'
        | 'currentJitterMs'
        | 'packetLossThresholdPct'
      >
    >,
    toastMsg?: string
  ) => {
    const remote = await callTrunkApi(`/api/iptsp/gateways/${encodeURIComponent(gwId)}`, 'PUT', patch);
    onStateChange(remote || updateVoiceGatewayLocal(gwId, patch));
    if (toastMsg) onNotify(toastMsg);
  };

  const handleAdjustPriority = async (gw: VoiceGateway, delta: -1 | 1) => {
    const nextPriority = Math.max(1, Math.min(20, (gw.failoverPriority ?? 1) + delta));
    await handleUpdateGateway(
      gw.id,
      { failoverPriority: nextPriority },
      `${gw.name} failover priority updated to P${nextPriority}.`
    );
  };

  const activeFailoverRoute = useMemo(() => {
    const healthy = gateways.filter(
      (g) =>
        g.status === 'Online' &&
        (g.currentJitterMs ?? 0) <= (g.jitterAlertThresholdMs ?? 30)
    );
    return healthy[0] || gateways.find((g) => g.status === 'Online') || gateways[0];
  }, [gateways]);

  const handleSimulateFailover = async () => {
    if (!activeFailoverRoute) return;
    const backup = gateways.find(
      (g) => g.id !== activeFailoverRoute.id && g.status === 'Online'
    );
    await handleUpdateGateway(
      activeFailoverRoute.id,
      {
        status: 'Degraded',
        currentJitterMs: Math.max(42, (activeFailoverRoute.jitterAlertThresholdMs ?? 30) + 12),
      },
      backup
        ? `Failover triggered! ${activeFailoverRoute.name} exceeded jitter threshold → traffic shifted to ${backup.name} (P${backup.failoverPriority ?? 2}).`
        : `Marked ${activeFailoverRoute.name} Degraded (no healthy standby gateway available).`
    );
  };

  return (
    <div className="space-y-5">
      {/* Voice Gateway Trunk Selector + Failover Priority & Jitter Buffer Thresholds */}
      <div className="noc-card space-y-4 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <Router className="h-4 w-4 text-cyan-400" />
              <span>Voice Gateway Trunk Selector (Failover &amp; Jitter Guard)</span>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Click any gateway to filter trunks, pre-select it for new wholesale channels, reorder failover priority (P1 → P4), or tune jitter buffer thresholds.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleSimulateFailover()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20"
            >
              <AlertTriangle className="h-3.5 w-3.5" />
              <span>Test Failover</span>
            </button>
            <button
              type="button"
              onClick={() => setShowJitterDrawer((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
            >
              <Sliders className="h-3.5 w-3.5" />
              <span>{showJitterDrawer ? 'Hide Jitter Controls' : 'Tune Jitter Buffer'}</span>
            </button>
            {selectedGatewayFilter !== 'ALL' && (
              <button
                type="button"
                onClick={() => setSelectedGatewayFilter('ALL')}
                className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] font-semibold text-slate-300 hover:bg-slate-800"
              >
                Show All Gateways
              </button>
            )}
          </div>
        </div>

        {/* Live Failover Routing Chain */}
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-slate-800 bg-[#050912] px-3.5 py-2.5 text-[11px]">
          <span className="font-mono text-[10px] font-bold uppercase text-cyan-400">
            Failover Chain:
          </span>
          {gateways.map((gw, idx) => {
            const jitterHigh = (gw.currentJitterMs ?? 0) > (gw.jitterAlertThresholdMs ?? 30);
            const isPrimaryActive = activeFailoverRoute?.id === gw.id;
            return (
              <React.Fragment key={gw.id}>
                <span
                  className={`inline-flex items-center gap-1.5 rounded-md border px-2 py-0.5 font-mono text-[10px] ${
                    isPrimaryActive
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200'
                      : gw.status !== 'Online' || jitterHigh
                        ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                        : 'border-slate-700 bg-slate-900 text-slate-300'
                  }`}
                >
                  <strong className="text-cyan-300">P{gw.failoverPriority ?? idx + 1}</strong>
                  <span>{gw.name.split(' ')[0]}</span>
                  {isPrimaryActive && <span className="text-emerald-300">(ACTIVE)</span>}
                  {!isPrimaryActive && jitterHigh && <span className="text-amber-300">(JITTER)</span>}
                </span>
                {idx < gateways.length - 1 && <span className="text-slate-600">→</span>}
              </React.Fragment>
            );
          })}
        </div>

        <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-4">
          {gateways.map((gw) => {
            const usage = gatewayUsageMap[gw.id] || { allocated: 0, active: 0, trunkCount: 0 };
            const pct = Math.min(100, Math.round((usage.allocated / Math.max(1, gw.maxChannels)) * 100));
            const isActiveFilter = selectedGatewayFilter === gw.id;
            const isFormTarget = formGatewayId === gw.id;
            const jbThreshold = gw.jitterAlertThresholdMs ?? 30;
            const jbCurr = gw.currentJitterMs ?? 0;
            const jitterExceeded = jbCurr > jbThreshold;
            const isPrimaryRoute = activeFailoverRoute?.id === gw.id;
            return (
              <div
                key={gw.id}
                onClick={() => handleSelectGatewayCard(gw.id)}
                className={`cursor-pointer rounded-xl border p-3.5 text-left transition-all ${
                  isActiveFilter
                    ? 'border-cyan-400 bg-cyan-500/10 ring-1 ring-cyan-400/40'
                    : isFormTarget
                      ? 'border-emerald-500/50 bg-[#080d18]'
                      : jitterExceeded
                        ? 'border-amber-500/50 bg-[#080d18]'
                        : 'border-slate-800 bg-[#080d18] hover:border-slate-700'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="rounded bg-cyan-500/20 px-1.5 py-0.5 font-mono text-[9px] font-bold text-cyan-300">
                        P{gw.failoverPriority ?? 1}
                      </span>
                      <span className="truncate text-xs font-bold text-slate-100">{gw.name}</span>
                    </div>
                    <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                      {gw.hostIp}:{gw.sipPort} · {gw.protocol}
                      {isPrimaryRoute && <span className="ml-1 text-emerald-400">· PRIMARY</span>}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded px-1.5 py-0.5 font-mono text-[9px] font-bold ${
                      gw.status === 'Online'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : gw.status === 'Degraded'
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {gw.status}
                  </span>
                </div>

                {/* Jitter Buffer Telemetry */}
                <div className="mt-2.5 flex items-center justify-between rounded-lg border border-slate-800/80 bg-[#050912] px-2 py-1.5 font-mono text-[10px]">
                  <span className="inline-flex items-center gap-1 text-slate-400">
                    <Activity className={`h-3 w-3 ${jitterExceeded ? 'text-rose-400' : 'text-emerald-400'}`} />
                    Jitter
                  </span>
                  <span className={jitterExceeded ? 'font-bold text-rose-300' : 'text-emerald-300'}>
                    {jbCurr} ms / Max {jbThreshold} ms
                  </span>
                </div>
                <div className="mt-1 flex items-center justify-between font-mono text-[9px] text-slate-500">
                  <span>{gw.jitterBufferMode || 'Adaptive'} ({gw.jitterMinMs ?? 20}–{gw.jitterMaxMs ?? 120}ms)</span>
                  <span>Loss ≤ {gw.packetLossThresholdPct ?? 2}%</span>
                </div>

                <div className="mt-2.5 flex items-center justify-between font-mono text-[10px] text-slate-400">
                  <span>Channels: {usage.allocated}/{gw.maxChannels}</span>
                  <span>{gw.latencyMs} ms</span>
                </div>
                <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full rounded-full ${pct >= 85 ? 'bg-amber-400' : 'bg-cyan-500'}`}
                    style={{ width: `${pct}%` }}
                  />
                </div>

                <div
                  className="mt-2.5 flex items-center justify-between border-t border-slate-800/80 pt-2 font-mono text-[10px] text-slate-500"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span>{usage.trunkCount} trunks · {usage.active} live</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleAdjustPriority(gw, -1)}
                      className="rounded border border-slate-700 p-0.5 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200"
                      title="Raise failover priority"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleAdjustPriority(gw, 1)}
                      className="rounded border border-slate-700 p-0.5 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200"
                      title="Lower failover priority"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Inline Jitter Buffer & Failover Policy Editor for Selected Gateway */}
        {showJitterDrawer && selectedFormGw && (
          <div className="rounded-xl border border-cyan-500/30 bg-[#050912] p-4">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-bold text-cyan-200">
                <Sliders className="h-3.5 w-3.5 text-cyan-400" />
                <span>
                  Failover &amp; Jitter Buffer Policy — {selectedFormGw.name} (P{selectedFormGw.failoverPriority ?? 1})
                </span>
              </div>
              <div className="flex items-center gap-1.5">
                {(['Online', 'Degraded', 'Offline'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() =>
                      void handleUpdateGateway(
                        selectedFormGw.id,
                        {
                          status: st,
                          currentJitterMs: st === 'Online' ? 9.4 : st === 'Degraded' ? 38.6 : 0,
                        },
                        `${selectedFormGw.name} set to ${st}.`
                      )
                    }
                    className={`rounded px-2 py-1 font-mono text-[10px] font-bold transition ${
                      selectedFormGw.status === st
                        ? st === 'Online'
                          ? 'bg-emerald-500/25 text-emerald-200 ring-1 ring-emerald-500/50'
                          : st === 'Degraded'
                            ? 'bg-amber-500/25 text-amber-200 ring-1 ring-amber-500/50'
                            : 'bg-rose-500/25 text-rose-200 ring-1 ring-rose-500/50'
                        : 'border border-slate-700 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div>
                <label className="mb-1 block font-mono text-[10px] text-slate-400">Failover Priority</label>
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={selectedFormGw.failoverPriority ?? 1}
                  onChange={(e) =>
                    void handleUpdateGateway(selectedFormGw.id, {
                      failoverPriority: Math.max(1, Number(e.target.value) || 1),
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 font-mono text-xs text-cyan-300"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] text-slate-400">Jitter Mode</label>
                <select
                  value={selectedFormGw.jitterBufferMode || 'Adaptive'}
                  onChange={(e) =>
                    void handleUpdateGateway(selectedFormGw.id, {
                      jitterBufferMode: e.target.value === 'Fixed' ? 'Fixed' : 'Adaptive',
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-2 py-1.5 font-mono text-xs text-slate-100"
                >
                  <option value="Adaptive">Adaptive</option>
                  <option value="Fixed">Fixed</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] text-slate-400">Min Buffer (ms)</label>
                <input
                  type="number"
                  min={0}
                  max={500}
                  value={selectedFormGw.jitterMinMs ?? 20}
                  onChange={(e) =>
                    void handleUpdateGateway(selectedFormGw.id, {
                      jitterMinMs: Math.max(0, Number(e.target.value) || 0),
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] text-slate-400">Max Buffer (ms)</label>
                <input
                  type="number"
                  min={10}
                  max={1000}
                  value={selectedFormGw.jitterMaxMs ?? 120}
                  onChange={(e) =>
                    void handleUpdateGateway(selectedFormGw.id, {
                      jitterMaxMs: Math.max(10, Number(e.target.value) || 120),
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] text-slate-400">Alert Threshold (ms)</label>
                <input
                  type="number"
                  min={5}
                  max={500}
                  value={selectedFormGw.jitterAlertThresholdMs ?? 30}
                  onChange={(e) =>
                    void handleUpdateGateway(selectedFormGw.id, {
                      jitterAlertThresholdMs: Math.max(5, Number(e.target.value) || 30),
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 font-mono text-xs text-amber-300"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] text-slate-400">Packet Loss Max (%)</label>
                <input
                  type="number"
                  step="0.5"
                  min={0.1}
                  max={20}
                  value={selectedFormGw.packetLossThresholdPct ?? 2}
                  onChange={(e) =>
                    void handleUpdateGateway(selectedFormGw.id, {
                      packetLossThresholdPct: Math.max(0.1, Number(e.target.value) || 2),
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 font-mono text-xs text-emerald-300"
                />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Provisioning Form + Trunks Inventory */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <form onSubmit={handleCreateTrunk} className="noc-card space-y-3 rounded-2xl p-5 xl:col-span-4">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <Plus className="h-4 w-4 text-cyan-400" />
            <span>Assign Wholesale SIP Trunk</span>
          </div>
          <input
            type="text"
            required
            value={trunkName}
            onChange={(e) => setTrunkName(e.target.value)}
            placeholder="Trunk ID (e.g. TRK-ACME-HQ)"
            className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
          />
          <input
            type="text"
            required
            value={corporateClient}
            onChange={(e) => setCorporateClient(e.target.value)}
            placeholder="Corporate Client Name"
            className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
          />
          <div>
            <label className="mb-1 block text-[10px] font-semibold uppercase text-slate-400">
              Voice Gateway Trunk
            </label>
            <select
              value={formGatewayId}
              onChange={(e) => setFormGatewayId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
            >
              {gateways.map((gw) => {
                const used = gatewayUsageMap[gw.id]?.allocated || 0;
                const free = Math.max(0, gw.maxChannels - used);
                return (
                  <option key={gw.id} value={gw.id}>
                    {gw.name} ({free} ch free)
                  </option>
                );
              })}
            </select>
          </div>
          <input
            type="text"
            required
            value={remoteIp}
            onChange={(e) => setRemoteIp(e.target.value)}
            placeholder="Client PBX IP / Domain (e.g. 203.76.x.x)"
            className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
          />
          <div className="grid grid-cols-2 gap-2">
            <select
              value={authMode}
              onChange={(e) => setAuthMode(e.target.value as 'IP Auth' | 'Digest Auth')}
              className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs text-slate-100"
            >
              <option value="IP Auth">IP Authentication</option>
              <option value="Digest Auth">Digest Auth (User/Pass)</option>
            </select>
            <input
              type="number"
              min={1}
              value={allocatedChannels}
              onChange={(e) => setAllocatedChannels(e.target.value)}
              placeholder="Channels"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
            />
          </div>
          {authMode === 'Digest Auth' && (
            <div className="grid grid-cols-2 gap-2">
              <input
                type="text"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="SIP Auth User"
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
              />
              <input
                type="password"
                autoComplete="new-password"
                value={secret}
                onChange={(e) => setSecret(e.target.value)}
                placeholder="Secret (masked)"
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              />
            </div>
          )}
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={didPrefix}
              onChange={(e) => setDidPrefix(e.target.value)}
              placeholder="DID Prefix (09612-705)"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
            />
            <select
              value={dtmfMode}
              onChange={(e) => setDtmfMode(e.target.value as 'RFC2833' | 'SIP INFO' | 'Inband')}
              className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs text-slate-100"
            >
              <option value="RFC2833">RFC2833</option>
              <option value="SIP INFO">SIP INFO</option>
              <option value="Inband">Inband</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={codecs}
              onChange={(e) => setCodecs(e.target.value)}
              placeholder="PCMA, G.729"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
            />
            <input
              type="number"
              min={0}
              value={monthlyFee}
              onChange={(e) => setMonthlyFee(e.target.value)}
              placeholder="Fee (BDT/mo)"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
            />
          </div>
          <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-[10px] text-emerald-300">
            <ShieldCheck className="h-3.5 w-3.5 shrink-0" />
            <span>
              Available on selected gateway: <strong>{selectedFormGwAvail} ch</strong>. Secrets are masked in configs &amp; localStorage.
            </span>
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-cyan-600 px-3 py-2 text-xs font-bold text-white hover:bg-cyan-500"
          >
            Assign Wholesale SIP Trunk
          </button>
        </form>

        <div className="noc-card space-y-3 rounded-2xl p-5 xl:col-span-8">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <Network className="h-4 w-4 text-emerald-400" />
              <span>Corporate Wholesale SIP Trunks ({filteredTrunks.length})</span>
            </div>
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#080d18] p-1 text-[10px] font-semibold">
              <button
                type="button"
                onClick={() => setConfigFmt('freeswitch')}
                className={`rounded px-2 py-1 ${configFmt === 'freeswitch' ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400'}`}
              >
                FreeSWITCH XML
              </button>
              <button
                type="button"
                onClick={() => setConfigFmt('asterisk')}
                className={`rounded px-2 py-1 ${configFmt === 'asterisk' ? 'bg-cyan-500/20 text-cyan-200' : 'text-slate-400'}`}
              >
                Asterisk PJSIP
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-800 font-mono text-[10px] uppercase text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Trunk / Client</th>
                  <th className="py-2 pr-3">Voice Gateway</th>
                  <th className="py-2 pr-3">Auth &amp; Remote</th>
                  <th className="py-2 pr-3">Channels</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredTrunks.map((trk) => {
                  const gw = gateways.find((g) => g.id === trk.gatewayId);
                  const cfg = buildTrunkConfig(trk, gw, configFmt);
                  return (
                    <React.Fragment key={trk.id}>
                      <tr className="hover:bg-slate-800/30">
                        <td className="py-2.5 pr-3">
                          <div className="font-mono font-bold text-cyan-300">{trk.trunkName}</div>
                          <div className="text-[11px] text-slate-200">{trk.corporateClient}</div>
                          <div className="font-mono text-[10px] text-slate-500">
                            DID {trk.didPrefix}x · ৳{trk.monthlyFeeBdt.toLocaleString()}/mo
                          </div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <div className="flex items-center gap-1">
                            <Server className="h-3 w-3 shrink-0 text-slate-500" />
                            <select
                              value={trk.gatewayId}
                              onChange={(e) => void handleReassignGateway(trk.id, e.target.value)}
                              className="max-w-[160px] rounded border border-slate-700 bg-[#080d18] px-1.5 py-1 text-[10px] text-slate-200"
                            >
                              {gateways.map((g) => (
                                <option key={g.id} value={g.id}>
                                  {g.name}
                                </option>
                              ))}
                            </select>
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[10px]">
                          <div className="text-slate-200">{trk.remoteIpOrDomain}</div>
                          <div className="text-slate-400">
                            {trk.authMode} · {trk.dtmfMode}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 font-mono text-[11px]">
                          <div className="font-bold text-emerald-300">
                            {trk.activeCalls} / {trk.allocatedChannels}
                          </div>
                          <div className="text-[10px] text-slate-500">{trk.codecs}</div>
                        </td>
                        <td className="py-2.5 pr-3">
                          <span
                            className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                              trk.status === 'Active'
                                ? 'bg-emerald-500/15 text-emerald-300'
                                : 'bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {trk.status}
                          </span>
                        </td>
                        <td className="py-2.5 text-right whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setConfigTrunkId(configTrunkId === trk.id ? null : trk.id)}
                            className="mr-1 inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-[10px] font-semibold text-cyan-300 hover:bg-cyan-500/20"
                          >
                            <Code2 className="h-3 w-3" /> Config
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleToggleStatus(trk)}
                            className="mr-1 rounded border border-slate-700 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-slate-800"
                          >
                            {trk.status === 'Active' ? 'Suspend' : 'Enable'}
                          </button>
                          <button
                            type="button"
                            onClick={() => void handleDeleteTrunk(trk)}
                            className="rounded border border-rose-500/35 bg-rose-500/10 p-1 text-rose-300 hover:bg-rose-500/20"
                            title="Delete trunk"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </td>
                      </tr>
                      {configTrunkId === trk.id && (
                        <tr>
                          <td colSpan={6} className="bg-[#050912] p-3">
                            <div className="mb-2 flex items-center justify-between">
                              <span className="font-mono text-[10px] uppercase text-slate-400">
                                {configFmt === 'freeswitch' ? 'FreeSWITCH Sofia Gateway XML' : 'Asterisk PJSIP Trunk'}
                              </span>
                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => handleCopy(trk.id, cfg)}
                                  className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-[10px] font-semibold text-cyan-200"
                                >
                                  {copiedId === trk.id ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                                  <span>{copiedId === trk.id ? 'Copied' : 'Copy'}</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDownload(trk.trunkName, cfg)}
                                  className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-200"
                                >
                                  <Download className="h-3 w-3" />
                                  <span>Download</span>
                                </button>
                              </div>
                            </div>
                            <pre className="overflow-x-auto font-mono text-[11px] leading-relaxed text-emerald-300">
                              {cfg}
                            </pre>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
};

import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  MessageSquare,
  PhoneCall,
  Plus,
  Radio,
  Save,
  Send,
  Users,
  Volume2,
} from 'lucide-react';
import { specializedOpsApi } from '../api/client';
import type {
  BengaliNeuralVoice,
  SipAiCallCenterPublicState,
  Subscriber,
} from '../types';

interface SipCallCenterAiPanelProps {
  token: string;
  subscribers: Subscriber[];
  selectedSubscriber?: Subscriber;
  onNotify: (msg: string) => void;
  onRefresh?: () => void;
}

const BENGALI_VOICES: Array<{ id: BengaliNeuralVoice; label: string; tone: string }> = [
  { id: 'bn-BD-NabanitaNeural', label: 'Nabanita (bn-BD Female Neural)', tone: 'Warm Dhaka Bengali · Default Hotline' },
  { id: 'bn-BD-PradeepNeural', label: 'Pradeep (bn-BD Male Neural)', tone: 'Clear Technical Support Voice' },
  { id: 'bn-BD-AyeshaHD', label: 'Ayesha HD (bn-BD Conversational)', tone: 'Ultra-Low Latency AI Agent' },
  { id: 'bn-IN-TanishaaNeural', label: 'Tanishaa (bn-IN Female Neural)', tone: 'Crisp Formal Bengali' },
];

export const SipCallCenterAiPanel: React.FC<SipCallCenterAiPanelProps> = ({
  token,
  subscribers,
  selectedSubscriber,
  onNotify,
  onRefresh,
}) => {
  const [config, setConfig] = useState<SipAiCallCenterPublicState | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [dispatching, setDispatching] = useState(false);

  // SIP Trunk form
  const [enabled, setEnabled] = useState(true);
  const [sipServer, setSipServer] = useState('sip-gw1.btcl-iptsp.net.bd');
  const [sipPort, setSipPort] = useState('5060');
  const [transport, setTransport] = useState<'UDP' | 'TCP' | 'TLS'>('UDP');
  const [usernameHotline, setUsernameHotline] = useState('09611671500');
  const [sipPassword, setSipPassword] = useState('');
  const [bengaliVoice, setBengaliVoice] = useState<BengaliNeuralVoice>('bn-BD-NabanitaNeural');
  const [greetingPromptBn, setGreetingPromptBn] = useState('');
  const [autoCreateTicket, setAutoCreateTicket] = useState(true);
  const [autoDispatchWa, setAutoDispatchWa] = useState(true);
  const [selectedGroupId, setSelectedGroupId] = useState('');

  // Add WhatsApp group form
  const [showAddGroup, setShowAddGroup] = useState(false);
  const [newGrpName, setNewGrpName] = useState('');
  const [newGrpScope, setNewGrpScope] = useState('Dhanmondi / Mohammadpur POP');
  const [newGrpJid, setNewGrpJid] = useState('');

  // Test Bengali AI inbound / WhatsApp ticket dispatch state
  const [testUserId, setTestUserId] = useState(selectedSubscriber?.userId || subscribers[0]?.userId || '');
  const [testTranscriptBn, setTestTranscriptBn] = useState(
    'আমার ফাইবার রাউটারে লাল বাতি জ্বলছে, সকাল থেকে ইন্টারনেট বন্ধ।'
  );

  const loadConfig = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await specializedOpsApi.getSipAiConfig(token);
      const c = res.config;
      setConfig(c);
      setEnabled(c.enabled);
      setSipServer(c.sipServer);
      setSipPort(String(c.sipPort));
      setTransport(c.transport);
      setUsernameHotline(c.usernameHotline);
      setBengaliVoice(c.bengaliVoice);
      setGreetingPromptBn(c.greetingPromptBn);
      setAutoCreateTicket(c.autoCreateTicketOnLineDown);
      setAutoDispatchWa(c.autoDispatchWhatsapp);
      setSelectedGroupId(c.selectedWhatsappGroupId);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load SIP AI Call Center config.');
    } finally {
      setLoading(false);
    }
  }, [token, onNotify]);

  useEffect(() => {
    void loadConfig();
  }, [loadConfig]);

  useEffect(() => {
    if (selectedSubscriber?.userId) {
      setTestUserId(selectedSubscriber.userId);
    }
  }, [selectedSubscriber?.userId]);

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onNotify('Sign in to save SIP Trunk & WhatsApp Group configuration.');
      return;
    }
    setSaving(true);
    try {
      const res = await specializedOpsApi.updateSipAiConfig(token, {
        enabled,
        sipServer: sipServer.trim(),
        sipPort: Number(sipPort) || 5060,
        transport,
        usernameHotline: usernameHotline.trim(),
        sipPassword: sipPassword.trim() || undefined,
        bengaliVoice,
        greetingPromptBn: greetingPromptBn.trim(),
        autoCreateTicketOnLineDown: autoCreateTicket,
        autoDispatchWhatsapp: autoDispatchWa,
        selectedWhatsappGroupId: selectedGroupId,
      });
      setConfig(res.config);
      setSipPassword('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save SIP AI config.');
    } finally {
      setSaving(false);
    }
  }

  async function handleAddGroup(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !newGrpName.trim()) return;
    try {
      const res = await specializedOpsApi.addWhatsappNocGroup(token, {
        name: newGrpName.trim(),
        zoneScope: newGrpScope.trim(),
        groupJid: newGrpJid.trim() || undefined,
      });
      setConfig(res.config);
      setSelectedGroupId(res.group.id);
      setNewGrpName('');
      setNewGrpJid('');
      setShowAddGroup(false);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add WhatsApp group.');
    }
  }

  async function handleDispatchLineDown(source: 'Bengali AI Voice Call' | 'Call Center Desk') {
    if (!token) {
      onNotify('Sign in to dispatch formatted line-down tickets to WhatsApp.');
      return;
    }
    const sub = subscribers.find((s) => s.userId === testUserId) || subscribers[0];
    setDispatching(true);
    try {
      const res = await specializedOpsApi.dispatchWhatsappTicket(token, {
        groupId: selectedGroupId,
        userId: sub?.userId,
        pppoeId: sub?.pppoeUsername,
        mobile: sub?.phone,
        opticalDbm: sub?.onuRxDbm,
        callerTranscriptBn: source === 'Bengali AI Voice Call' ? testTranscriptBn : undefined,
        source,
      });
      setConfig(res.config);
      onNotify(res.message);
      onRefresh?.();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'WhatsApp auto-dispatch failed.');
    } finally {
      setDispatching(false);
    }
  }

  const activeGroup = config?.whatsappGroups.find((g) => g.id === selectedGroupId) || config?.whatsappGroups[0];
  const previewSub = subscribers.find((s) => s.userId === testUserId) || subscribers[0];

  if (loading) {
    return (
      <div className="noc-card rounded-xl p-6 text-xs text-slate-400">
        Loading SIP Trunk Bengali AI Call Center &amp; WhatsApp Group Auto-Dispatch...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12 items-start">
        {/* Left: SIP Trunk + Bengali Neural Voice Configuration */}
        <form onSubmit={handleSaveConfig} className="noc-card space-y-4 rounded-xl p-5 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3.5">
            <div>
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
                <PhoneCall className="h-4 w-4 text-cyan-400" />
                <span>SIP Trunk &amp; Bengali AI Call Center Engine</span>
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Connect BTCL / IPTSP SIP trunk with Bengali neural voice automation for 24/7 line-down intake.
              </p>
            </div>
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-200">
              <input
                type="checkbox"
                checked={enabled}
                onChange={(e) => setEnabled(e.target.checked)}
                className="h-4 w-4 accent-cyan-500"
              />
              <span>SIP AI Active</span>
            </label>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-medium text-slate-300">SIP Server / SBC Host</label>
              <input
                type="text"
                required
                value={sipServer}
                onChange={(e) => setSipServer(e.target.value)}
                placeholder="sip-gw1.btcl-iptsp.net.bd"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="block text-xs font-medium text-slate-300">Port</label>
                <input
                  type="number"
                  value={sipPort}
                  onChange={(e) => setSipPort(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100 tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-300">Proto</label>
                <select
                  value={transport}
                  onChange={(e) => setTransport(e.target.value as 'UDP' | 'TCP' | 'TLS')}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2 py-2 font-mono text-xs text-slate-100"
                >
                  <option value="UDP">UDP</option>
                  <option value="TCP">TCP</option>
                  <option value="TLS">TLS</option>
                </select>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-medium text-slate-300">Username / Hotline Number</label>
              <input
                type="text"
                required
                value={usernameHotline}
                onChange={(e) => setUsernameHotline(e.target.value)}
                placeholder="09611671500"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-300">
                SIP Auth Password{' '}
                <span className="font-mono text-[11px] text-slate-500">
                  ({config?.hasSipPassword ? `Saved: ${config.sipPasswordMasked}` : 'Leave blank or enter secret'})
                </span>
              </label>
              <input
                type="password"
                value={sipPassword}
                onChange={(e) => setSipPassword(e.target.value)}
                placeholder="Enter new SIP trunk secret"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">
              Bengali Neural Voice Selector
            </label>
            <div className="mt-1.5 grid grid-cols-1 gap-2 sm:grid-cols-2">
              {BENGALI_VOICES.map((v) => {
                const active = bengaliVoice === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setBengaliVoice(v.id)}
                    className={`rounded-lg border p-2.5 text-left transition-colors ${
                      active
                        ? 'border-cyan-500 bg-cyan-500/10'
                        : 'border-slate-800 bg-[#090f1d] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-100">
                      <Volume2 className={`h-3.5 w-3.5 ${active ? 'text-cyan-400' : 'text-slate-500'}`} />
                      <span className="truncate">{v.label}</span>
                    </div>
                    <div className="mt-0.5 text-[11px] text-slate-400">{v.tone}</div>
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-300">
              Bengali AI Greeting Script (IVR Prompt)
            </label>
            <textarea
              rows={2}
              value={greetingPromptBn}
              onChange={(e) => setGreetingPromptBn(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          {/* Connected WhatsApp Group Selector */}
          <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-4 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                <MessageSquare className="h-4 w-4" />
                <span>Connected NOC WhatsApp Group Selector</span>
              </div>
              <button
                type="button"
                onClick={() => setShowAddGroup((v) => !v)}
                className="inline-flex items-center gap-1 text-xs font-medium text-cyan-400 hover:text-cyan-300"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Connect Group</span>
              </button>
            </div>

            <select
              value={selectedGroupId}
              onChange={(e) => setSelectedGroupId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
            >
              {(config?.whatsappGroups || []).map((grp) => (
                <option key={grp.id} value={grp.id}>
                  {grp.name} ({grp.zoneScope} · {grp.memberCount} NOC staff)
                </option>
              ))}
            </select>

            <div className="flex flex-wrap items-center gap-5 pt-1 text-xs text-slate-300">
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={autoCreateTicket}
                  onChange={(e) => setAutoCreateTicket(e.target.checked)}
                  className="h-4 w-4 accent-cyan-500"
                />
                <span>Auto-Create Line-Down Ticket</span>
              </label>
              <label className="inline-flex cursor-pointer items-center gap-2">
                <input
                  type="checkbox"
                  checked={autoDispatchWa}
                  onChange={(e) => setAutoDispatchWa(e.target.checked)}
                  className="h-4 w-4 accent-emerald-500"
                />
                <span>Auto-Dispatch to WhatsApp Group</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Save SIP Trunk & WhatsApp Routing'}</span>
            </button>
          </div>
        </form>

        {/* Right: WhatsApp Group Add + Instant Bengali AI Call & Dispatch Tester */}
        <div className="space-y-5 xl:col-span-5">
          {showAddGroup && (
            <form onSubmit={handleAddGroup} className="noc-card space-y-3 rounded-xl p-5">
              <h4 className="flex items-center gap-2 text-xs font-bold text-slate-100">
                <Users className="h-4 w-4 text-emerald-400" />
                <span>Connect New NOC WhatsApp Group</span>
              </h4>
              <input
                type="text"
                required
                value={newGrpName}
                onChange={(e) => setNewGrpName(e.target.value)}
                placeholder="Group Name (e.g. Dhanmondi NOC Rapid Squad)"
                className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
              />
              <input
                type="text"
                value={newGrpScope}
                onChange={(e) => setNewGrpScope(e.target.value)}
                placeholder="Zone / OLT Scope"
                className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
              />
              <input
                type="text"
                value={newGrpJid}
                onChange={(e) => setNewGrpJid(e.target.value)}
                placeholder="Optional WhatsApp Group JID (auto-detected if blank)"
                className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowAddGroup(false)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500"
                >
                  Save Group
                </button>
              </div>
            </form>
          )}

          {/* Live Line-Down Ticket Preview & 1-Click Dispatch */}
          <div className="noc-card space-y-4 rounded-xl p-5">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <Radio className="h-4 w-4 text-emerald-400" />
                <span>Line-Down WhatsApp Auto-Dispatch</span>
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Formats <span className="font-mono text-slate-300">[TKT-ID]</span>, Zone/OLT, PPPoE ID, and Mobile directly to{' '}
                <span className="font-semibold text-emerald-300">{activeGroup?.name || 'selected NOC group'}</span>.
              </p>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">Subscriber Account</label>
              <select
                value={testUserId}
                onChange={(e) => setTestUserId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
              >
                {subscribers.slice(0, 30).map((s) => (
                  <option key={s.id} value={s.userId}>
                    {s.userId} · {s.fullName} ({s.pppoeUsername} · {s.onuRxDbm} dBm)
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-300">
                Caller Bengali Speech Transcript (AI Voice Test)
              </label>
              <input
                type="text"
                value={testTranscriptBn}
                onChange={(e) => setTestTranscriptBn(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
              />
            </div>

            {previewSub && (
              <pre className="overflow-x-auto rounded-lg border border-emerald-500/25 bg-[#07111a] p-3 font-mono text-[11px] leading-relaxed text-emerald-200">
{`🚨 LINE-DOWN AUTO-DISPATCH
[TKT-AUTO]
Zone/OLT: ${previewSub.ponPort} (${previewSub.oltId})
PPPoE ID: ${previewSub.pppoeUsername}
Mobile: ${previewSub.phone}
Optical: ${previewSub.onuRxDbm} dBm`}
              </pre>
            )}

            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                disabled={dispatching}
                onClick={() => void handleDispatchLineDown('Bengali AI Voice Call')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60 whitespace-nowrap"
              >
                <PhoneCall className="h-3.5 w-3.5" />
                <span>Simulate Bengali AI Call</span>
              </button>
              <button
                type="button"
                disabled={dispatching}
                onClick={() => void handleDispatchLineDown('Call Center Desk')}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-60 whitespace-nowrap"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Dispatch Ticket Now</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Live WhatsApp Group Dispatch History */}
      <div className="noc-card rounded-xl p-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3">
          <h3 className="text-sm font-bold text-slate-100">
            Recent WhatsApp NOC Group Auto-Dispatches ({config?.dispatchLogs.length || 0})
          </h3>
          <span className="font-mono text-[11px] text-slate-400">
            Active Voice: {config?.bengaliVoice || bengaliVoice}
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 lg:grid-cols-2">
          {(config?.dispatchLogs || []).map((item) => (
            <div
              key={item.id}
              className="rounded-lg border border-slate-800 bg-[#090f1d] p-4 space-y-2.5"
            >
              <div className="flex items-center justify-between gap-2 text-xs">
                <div className="flex items-center gap-2 font-mono font-semibold text-cyan-300">
                  <span>[{item.ticketId}]</span>
                  <span className="text-slate-600">·</span>
                  <span className="font-sans text-slate-200">{item.groupName}</span>
                </div>
                <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{item.status}</span>
                </span>
              </div>
              <pre className="whitespace-pre-wrap rounded-md border border-slate-800/80 bg-[#060b14] p-2.5 font-mono text-[11px] text-slate-300">
                {item.formattedMessage}
              </pre>
              <div className="flex items-center justify-between text-[11px] text-slate-500">
                <span>
                  {item.source} · {item.dispatchedBy}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    void navigator.clipboard.writeText(item.formattedMessage);
                    onNotify(`Copied WhatsApp payload for [${item.ticketId}].`);
                  }}
                  className="inline-flex items-center gap-1 text-cyan-400 hover:text-cyan-300"
                >
                  <Copy className="h-3 w-3" />
                  <span>Copy</span>
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

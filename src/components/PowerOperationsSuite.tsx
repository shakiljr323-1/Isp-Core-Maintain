import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  DatabaseBackup,
  Download,
  HardDrive,
  MessageSquare,
  Plus,
  RefreshCw,
  RotateCcw,
  Send,
  Upload,
  Zap,
} from 'lucide-react';
import { ispApi } from '../api/client';
import {
  AlertBotConfig,
  AlertLog,
  BackupSnapshotMeta,
  DiscoveredOnu,
  PortalRole,
  WorkspaceData,
} from '../types';
import { EnterpriseNavKey } from './EnterpriseSidebar';

interface PowerOperationsSuiteProps {
  activeNav: EnterpriseNavKey;
  role: PortalRole;
  token: string;
  data: WorkspaceData;
  onRefresh: () => void;
  onNotify: (msg: string) => void;
  onRequireAuth?: () => void;
}

export const PowerOperationsSuite: React.FC<PowerOperationsSuiteProps> = ({
  activeNav,
  role,
  token,
  data,
  onRefresh,
  onNotify,
  onRequireAuth,
}) => {
  const packages = data.packages || [];
  const splitters = data.splitters || [];
  const staff = data.staff || [];
  const discoveredOnus = data.discoveredOnus || [];
  const inventoryItems = data.inventoryItems || [];
  const fiberCoreLogs = data.fiberCoreLogs || [];

  // --- ONU Discovery State ---
  const [scanningOnu, setScanningOnu] = useState(false);
  const [provisioningOnu, setProvisioningOnu] = useState<DiscoveredOnu | null>(null);
  const [provName, setProvName] = useState('');
  const [provPhone, setProvPhone] = useState('');
  const [provAddress, setProvAddress] = useState('');
  const [provPkgId, setProvPkgId] = useState(packages[2]?.id || packages[0]?.id || 'pkg-40');
  const [provSplitterId, setProvSplitterId] = useState('');
  const [provDropMeters, setProvDropMeters] = useState('240');
  const [provBusy, setProvBusy] = useState(false);

  // --- Alert Bot State ---
  const [botConfig, setBotConfig] = useState<AlertBotConfig>(
    data.alertBotConfig || {
      telegramEnabled: true,
      telegramChatId: '',
      whatsappEnabled: false,
      whatsappWebhookUrl: '',
      notifyOnLos: true,
      notifyOnTicket: true,
      notifyOnDueSuspend: true,
    }
  );
  const [botTokenInput, setBotTokenInput] = useState('');
  const [alertLogs, setAlertLogs] = useState<AlertLog[]>(data.alertLogs || []);
  const [botBusy, setBotBusy] = useState(false);
  const [selectedTemplateId, setSelectedTemplateId] = useState<'due' | 'paid' | 'router' | 'olt-los'>('due');
  const [copiedAlertTpl, setCopiedAlertTpl] = useState(false);

  useEffect(() => {
    if (data.alertBotConfig) setBotConfig(data.alertBotConfig);
    if (data.alertLogs) setAlertLogs(data.alertLogs);
  }, [data.alertBotConfig, data.alertLogs]);

  // --- Inventory State ---
  const [invName, setInvName] = useState('');
  const [invCat, setInvCat] = useState<'ONU' | 'Router' | 'Fiber Cable' | 'Splitter' | 'Patch Cord'>('ONU');
  const [invQty, setInvQty] = useState('20');
  const [invCost, setInvCost] = useState('1450');
  const [invStaffId, setInvStaffId] = useState('');
  const [consumeItemId, setConsumeItemId] = useState(inventoryItems[0]?.id || '');
  const [consumeQty, setConsumeQty] = useState('1');
  const [consumeSplitterId, setConsumeSplitterId] = useState(splitters[0]?.id || '');
  const [consumeNotes, setConsumeNotes] = useState('');

  // --- Backup & Restore State ---
  const [snapshots, setSnapshots] = useState<BackupSnapshotMeta[]>([]);
  const [backupBusy, setBackupBusy] = useState(false);

  useEffect(() => {
    if (activeNav === 'backup-restore' && token && role === 'system') {
      void ispApi
        .listBackupSnapshots(token)
        .then((res) => setSnapshots(res.snapshots))
        .catch(() => {});
    }
  }, [activeNav, token, role]);

  function ensureAuth(): boolean {
    if (!token) {
      onNotify('Sign in to perform this operation.');
      onRequireAuth?.();
      return false;
    }
    return true;
  }

  // 1. AUTO ONU DISCOVERY & ZERO-TOUCH PROVISIONING (RESELLER / SUB-RESELLER / MAC ONLY)
  if (activeNav === 'onu-discovery') {
    if (role !== 'reseller') {
      return (
        <div className="noc-card rounded-xl p-6 text-center space-y-2">
          <Cpu className="mx-auto h-7 w-7 text-cyan-400" />
          <h2 className="font-display text-sm font-bold text-slate-100">
            Auto ONU Configure — Reseller, Sub-Reseller &amp; MAC User Exclusive
          </h2>
          <p className="mx-auto max-w-md text-xs text-slate-400">
            Per ISP access policy, Zero-Touch Auto-ONU Configuration is strictly restricted to Reseller, Sub-Reseller, and MAC User portals (/reseller).
          </p>
        </div>
      );
    }
    return (
      <div className="space-y-5">
        <div className="noc-card rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-100">
                <Cpu className="h-4 w-4 text-cyan-400" />
                <span>Auto ONU Discovery & Zero-Touch Provisioning ({discoveredOnus.length})</span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Detects newly plugged GPON/EPON ONUs across VSOL, BDCOM & TBS OLTs and provisions VLAN, PPPoE & Splitter port in one click
              </p>
            </div>
            <button
              type="button"
              disabled={scanningOnu}
              onClick={async () => {
                if (!ensureAuth()) return;
                setScanningOnu(true);
                try {
                  const res = await ispApi.scanUnconfiguredOnus(token);
                  onNotify(`Discovered unconfigured ONU ${res.discovered.onuMac} on ${res.discovered.oltName} (${res.discovered.ponPort})`);
                  onRefresh();
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'OLT scan failed');
                } finally {
                  setScanningOnu(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-60 whitespace-nowrap"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${scanningOnu ? 'animate-spin' : ''}`} />
              <span>{scanningOnu ? 'Scanning PON Ports...' : 'Scan OLT for New ONUs'}</span>
            </button>
          </div>

          {provisioningOnu && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!ensureAuth()) return;
                setProvBusy(true);
                try {
                  const res = await ispApi.provisionDiscoveredOnu(token, provisioningOnu.id, {
                    fullName: provName,
                    phone: provPhone,
                    address: provAddress,
                    packageId: provPkgId,
                    splitterId: provSplitterId || provisioningOnu.suggestedSplitterId,
                    dropMeters: Number(provDropMeters) || 240,
                  });
                  onNotify(res.message);
                  setProvisioningOnu(null);
                  setProvName('');
                  setProvPhone('');
                  setProvAddress('');
                  onRefresh();
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Provisioning failed');
                } finally {
                  setProvBusy(false);
                }
              }}
              className="rounded-xl border border-cyan-500/40 bg-[#090f1d] p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div className="text-xs font-bold text-cyan-300">
                  Zero-Touch Provision ONU: <span className="font-mono text-slate-100">{provisioningOnu.onuMac}</span> ({provisioningOnu.oltName} · {provisioningOnu.ponPort})
                </div>
                <button
                  type="button"
                  onClick={() => setProvisioningOnu(null)}
                  className="text-xs text-slate-400 hover:text-white"
                >
                  Cancel
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                <input
                  type="text"
                  required
                  value={provName}
                  onChange={(e) => setProvName(e.target.value)}
                  placeholder="Customer Full Name"
                  className="rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
                />
                <input
                  type="text"
                  required
                  value={provPhone}
                  onChange={(e) => setProvPhone(e.target.value)}
                  placeholder="Mobile (017XXXXXXXX)"
                  className="rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                />
                <input
                  type="text"
                  value={provAddress}
                  onChange={(e) => setProvAddress(e.target.value)}
                  placeholder="Installation Address"
                  className="rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
                />
                <select
                  value={provPkgId}
                  onChange={(e) => setProvPkgId(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
                >
                  {packages.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name} — ৳{p.monthlyFee}
                    </option>
                  ))}
                </select>
                <select
                  value={provSplitterId || provisioningOnu.suggestedSplitterId}
                  onChange={(e) => setProvSplitterId(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
                >
                  {splitters.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.code} ({sp.usedPorts}/{sp.totalPorts} used)
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={20}
                  max={5000}
                  value={provDropMeters}
                  onChange={(e) => setProvDropMeters(e.target.value)}
                  placeholder="Drop cable (m)"
                  className="rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div className="flex justify-end">
                <button
                  type="submit"
                  disabled={provBusy}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-60"
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>{provBusy ? 'Provisioning...' : 'Approve & Provision VLAN + PPPoE'}</span>
                </button>
              </div>
            </form>
          )}

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">ONU MAC / SN</th>
                  <th className="py-2 pr-3 font-medium">OLT & PON Port</th>
                  <th className="py-2 pr-3 font-medium">Vendor Model</th>
                  <th className="py-2 pr-3 font-medium">Detected Laser</th>
                  <th className="py-2 pr-3 font-medium">Auto VLAN / Trunk</th>
                  <th className="py-2 text-right font-medium">Provision</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {discoveredOnus.map((onu) => (
                  <tr key={onu.id} className="hover:bg-slate-800/35">
                    <td className="py-3 pr-3 font-mono">
                      <div className="font-bold text-cyan-300">{onu.onuMac}</div>
                      <div className="text-[11px] text-slate-400">{onu.serialNumber}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-slate-100">{onu.oltName}</div>
                      <div className="font-mono text-[11px] text-slate-400">{onu.ponPort}</div>
                    </td>
                    <td className="py-3 pr-3 text-slate-200">{onu.vendorModel}</td>
                    <td className="py-3 pr-3 font-mono font-bold text-emerald-400 tabular-nums">
                      {onu.detectedRxDbm.toFixed(2)} dBm
                    </td>
                    <td className="py-3 pr-3 font-mono text-slate-300 tabular-nums">
                      VLAN {onu.suggestedVlanId} · {onu.estimatedOltToSplitterMeters}m
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => {
                          setProvisioningOnu(onu);
                          setProvSplitterId(onu.suggestedSplitterId);
                        }}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500"
                      >
                        <Zap className="h-3 w-3" />
                        <span>Provision Now</span>
                      </button>
                    </td>
                  </tr>
                ))}
                {discoveredOnus.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      No pending unconfigured ONUs. Click "Scan OLT for New ONUs" to poll optical autofind.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // 2. TELEGRAM / WHATSAPP INSTANT NOC ALERT BOT
  if (activeNav === 'alert-bot') {
    return (
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!ensureAuth()) return;
            setBotBusy(true);
            try {
              const res = await ispApi.updateAlertBot(token, {
                ...botConfig,
                telegramBotToken: botTokenInput.trim() || undefined,
              });
              setBotConfig(res.config);
              setAlertLogs(res.logs);
              setBotTokenInput('');
              onNotify('NOC Alert Bot configuration saved.');
              onRefresh();
            } catch (err) {
              onNotify(err instanceof Error ? err.message : 'Save failed');
            } finally {
              setBotBusy(false);
            }
          }}
          className="noc-card rounded-xl p-6 space-y-4 xl:col-span-6"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div>
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-100">
                <MessageSquare className="h-4 w-4 text-cyan-400" />
                <span>Telegram & WhatsApp NOC Alert Bot</span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Instant GPS & fiber-distance notifications on Optical LOS cuts, new tickets & auto-suspends
              </p>
            </div>
          </div>

          <div className="space-y-3 rounded-lg border border-slate-800 bg-[#080d18] p-4">
            <label className="flex items-center justify-between text-xs font-semibold text-slate-200">
              <span>Enable Telegram Bot Alerts</span>
              <input
                type="checkbox"
                checked={botConfig.telegramEnabled}
                onChange={(e) => setBotConfig({ ...botConfig, telegramEnabled: e.target.checked })}
                className="h-4 w-4 accent-cyan-500"
              />
            </label>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400">
                Telegram Bot Token {botConfig.hasTelegramBotToken ? '(Saved on server — leave blank to keep)' : ''}
              </label>
              <input
                type="password"
                value={botTokenInput}
                onChange={(e) => setBotTokenInput(e.target.value)}
                placeholder="123456789:ABCdefGHIjklmNOP..."
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1220] px-3 py-2 font-mono text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400">Telegram Group / Chat ID</label>
              <input
                type="text"
                value={botConfig.telegramChatId}
                onChange={(e) => setBotConfig({ ...botConfig, telegramChatId: e.target.value })}
                placeholder="-100214598712"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1220] px-3 py-2 font-mono text-xs text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-3 rounded-lg border border-slate-800 bg-[#080d18] p-4">
            <label className="flex items-center justify-between text-xs font-semibold text-slate-200">
              <span>Enable WhatsApp Webhook Alerts</span>
              <input
                type="checkbox"
                checked={botConfig.whatsappEnabled}
                onChange={(e) => setBotConfig({ ...botConfig, whatsappEnabled: e.target.checked })}
                className="h-4 w-4 accent-emerald-500"
              />
            </label>
            <div>
              <label className="block text-[11px] font-semibold text-slate-400">Public WhatsApp Gateway Webhook URL</label>
              <input
                type="url"
                value={botConfig.whatsappWebhookUrl}
                onChange={(e) => setBotConfig({ ...botConfig, whatsappWebhookUrl: e.target.value })}
                placeholder="https://wa-gateway.yourdomain.com/send"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0b1220] px-3 py-2 font-mono text-xs text-slate-100"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3 text-xs">
            <label className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2 text-slate-300">
              <input
                type="checkbox"
                checked={botConfig.notifyOnLos}
                onChange={(e) => setBotConfig({ ...botConfig, notifyOnLos: e.target.checked })}
                className="accent-cyan-500"
              />
              <span>LOS / Fiber Cut</span>
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2 text-slate-300">
              <input
                type="checkbox"
                checked={botConfig.notifyOnTicket}
                onChange={(e) => setBotConfig({ ...botConfig, notifyOnTicket: e.target.checked })}
                className="accent-cyan-500"
              />
              <span>New Tickets</span>
            </label>
            <label className="flex items-center gap-2 rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2 text-slate-300">
              <input
                type="checkbox"
                checked={botConfig.notifyOnDueSuspend}
                onChange={(e) => setBotConfig({ ...botConfig, notifyOnDueSuspend: e.target.checked })}
                className="accent-cyan-500"
              />
              <span>Due Auto-Suspend</span>
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <button
              type="button"
              disabled={botBusy}
              onClick={async () => {
                if (!ensureAuth()) return;
                setBotBusy(true);
                try {
                  const res = await ispApi.sendTestAlertBot(token);
                  setAlertLogs(res.logs);
                  onNotify(`Test alert logged via ${res.log.channel}`);
                  onRefresh();
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Test failed');
                } finally {
                  setBotBusy(false);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50"
            >
              <Send className="h-3.5 w-3.5 text-cyan-400" />
              <span>Send Test Alert</span>
            </button>
            <button
              type="submit"
              disabled={botBusy}
              className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-60"
            >
              Save Alert Settings
            </button>
          </div>
        </form>

        <div className="noc-card rounded-xl p-6 space-y-4 xl:col-span-6">
          <h3 className="border-b border-slate-800 pb-3 font-display text-sm font-bold text-slate-100">
            Recent NOC Bot Alert Dispatches ({alertLogs.length})
          </h3>
          <div className="space-y-2.5 max-h-[520px] overflow-y-auto">
            {alertLogs.map((log) => (
              <div key={log.id} className="rounded-lg border border-slate-800 bg-[#080d18] p-3.5 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-semibold text-amber-300">{log.title}</span>
                  <span className="font-mono text-[11px] text-slate-400">{log.channel}</span>
                </div>
                <p className="mt-1 text-slate-300">{log.message}</p>
                <div className="mt-2 flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-slate-500">
                  <span>{new Date(log.createdAt).toLocaleString()}</span>
                  <div className="flex items-center gap-3">
                    {log.distanceMeters && <span>{log.distanceMeters}m fiber</span>}
                    {log.gpsPin && (
                      <a
                        href={`https://maps.google.com/?q=${log.gpsPin}`}
                        target="_blank"
                        rel="noreferrer"
                        className="text-cyan-400 hover:underline"
                      >
                        GPS Map Pin
                      </a>
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 1-Click Smart Telegram & WhatsApp Alert Templates */}
        <div className="noc-card rounded-xl p-6 space-y-4 xl:col-span-12">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-100">
                Smart Telegram &amp; WhatsApp Alert Templates (Bangla + English)
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Preview dynamic customer billing, router BGP flap, and OLT optical LOS alert messages before dispatching
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {([
                { id: 'due', label: 'Billing Due Reminder' },
                { id: 'paid', label: 'Payment Confirmation' },
                { id: 'router', label: 'Router Down / BGP Flap' },
                { id: 'olt-los', label: 'OLT High Temp / LOS Cut' },
              ] as const).map((tpl) => (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => setSelectedTemplateId(tpl.id)}
                  className={`rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    selectedTemplateId === tpl.id
                      ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-300'
                      : 'border-slate-700 bg-[#080d18] text-slate-300 hover:border-slate-500'
                  }`}
                >
                  {tpl.label}
                </button>
              ))}
            </div>
          </div>

          {(() => {
            const sampleUser = data.subscribers?.[0];
            const userId = sampleUser?.id || 'FC-1042';
            const subName = sampleUser?.fullName || 'Tanvir Hasan';
            const dueAmount = sampleUser?.monthlyFee || 1000;
            const origin = typeof window !== 'undefined' ? window.location.origin : 'https://portal.fibercore.net';

            const templates: Record<'due' | 'paid' | 'router' | 'olt-los', { channel: string; text: string }> = {
              due: {
                channel: 'WhatsApp + SMS Customer Reminder',
                text: `[FiberCore ISP] প্রিয় ${subName} (${userId}), আপনার এই মাসের ইন্টারনেট বিল ৳${dueAmount} বকেয়া রয়েছে। সংযোগ সচল রাখতে আজই অনলাইনে পেমেন্ট করুন: ${origin}/?userId=${encodeURIComponent(userId)}`,
              },
              paid: {
                channel: 'WhatsApp Instant Receipt',
                text: `[FiberCore Payment Confirmed] ধন্যবাদ ${subName}! আপনার ${userId} আইডিতে ৳${dueAmount} বিল পরিশোধ সম্পন্ন হয়েছে (TrxID: BK2609FC88)। আপনার স্পিড প্রোফাইল স্বয়ংক্রিয়ভাবে রিনিউ হয়েছে।`,
              },
              router: {
                channel: 'Telegram Critical NOC Group',
                text: `[CRITICAL NOC] Core MikroTik CCR2116 (103.145.120.1) BGP Peer 103.98.44.1 flapping detected! Packet loss: 18% | Active PPPoE: ${data.subscribers?.length || 140} | Action: Auto-failover to Secondary Uplink.`,
              },
              'olt-los': {
                channel: 'Telegram + Field Engineer Dispatch',
                text: `[OLT LOS / TEMP ALERT] VSOL-OLT-01 PON-3 High Temp (61°C) & Fiber LOS cut near Mirpur-10! Rx: -34.2 dBm | Distance: 840m | GPS: https://maps.google.com/?q=23.8069,90.3687`,
              },
            };

            const current = templates[selectedTemplateId];

            return (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12 items-start">
                <div className="lg:col-span-8 rounded-lg border border-slate-800 bg-[#050912] p-4 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-mono text-cyan-400">
                    <span>Channel: {current.channel}</span>
                    <span>Variables: {'{{userId}}, {{amount}}, {{dbm}}, {{gps}}'}</span>
                  </div>
                  <p className="text-xs leading-relaxed text-slate-200 whitespace-pre-wrap">{current.text}</p>
                </div>
                <div className="lg:col-span-4 flex flex-wrap lg:flex-col gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(current.text);
                      setCopiedAlertTpl(true);
                      setTimeout(() => setCopiedAlertTpl(false), 1800);
                      onNotify('Copied rendered alert template.');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
                  >
                    {copiedAlertTpl ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copiedAlertTpl ? 'Copied!' : 'Copy Rendered Message'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={botBusy}
                    onClick={async () => {
                      if (!token) {
                        onNotify(`Preview ready (${current.channel}). Sign in to dispatch live bot test.`);
                        return;
                      }
                      setBotBusy(true);
                      try {
                        const res = await ispApi.sendTestAlertBot(token);
                        setAlertLogs(res.logs);
                        onNotify(`Dispatched '${current.channel}' test via ${res.log.channel}.`);
                        onRefresh();
                      } catch (err) {
                        onNotify(err instanceof Error ? err.message : 'Test dispatch failed');
                      } finally {
                        setBotBusy(false);
                      }
                    }}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Send className="h-3.5 w-3.5" />
                    <span>Trigger Live Bot Dispatch</span>
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    );
  }

  // 3. FIBER CORE & HARDWARE INVENTORY TRACKER
  if (activeNav === 'inventory') {
    const totalOnusAvail = inventoryItems
      .filter((i) => i.category === 'ONU')
      .reduce((s, i) => s + (i.totalStock - i.usedQty), 0);
    const totalCableAvail = inventoryItems
      .filter((i) => i.category === 'Fiber Cable')
      .reduce((s, i) => s + (i.totalStock - i.usedQty), 0);
    const totalFreeCores = splitters.reduce((s, sp) => s + Math.max(0, sp.totalPorts - sp.usedPorts), 0);

    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="noc-card rounded-xl p-5">
            <div className="text-xs text-slate-400">Available ONUs in Stock</div>
            <div className="mt-2 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
              {totalOnusAvail} pcs
            </div>
          </div>
          <div className="noc-card rounded-xl p-5">
            <div className="text-xs text-slate-400">Drop Fiber Cable Remaining</div>
            <div className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
              {totalCableAvail.toLocaleString()} m
            </div>
          </div>
          <div className="noc-card rounded-xl p-5">
            <div className="text-xs text-slate-400">Free Splitter Cores (All Boxes)</div>
            <div className="mt-2 font-mono text-2xl font-bold text-amber-300 tabular-nums">
              {totalFreeCores} ports
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {(role === 'system' || role === 'admin') && (
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!ensureAuth()) return;
                try {
                  await ispApi.createInventoryItem(token, {
                    name: invName,
                    category: invCat,
                    totalStock: Number(invQty),
                    assignedToStaffId: invStaffId || undefined,
                    unitCostBdt: Number(invCost) || 0,
                  });
                  onNotify(`Added ${invName} to hardware stock.`);
                  setInvName('');
                  onRefresh();
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Stock add failed');
                }
              }}
              className="noc-card rounded-xl p-5 space-y-3 xl:col-span-6"
            >
              <h3 className="flex items-center gap-2 border-b border-slate-800 pb-2.5 text-sm font-bold text-slate-100">
                <Plus className="h-4 w-4 text-cyan-400" />
                <span>Add / Assign Hardware & Fiber Drum</span>
              </h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <input
                  type="text"
                  required
                  value={invName}
                  onChange={(e) => setInvName(e.target.value)}
                  placeholder="Item Name (e.g. VSOL 1GE ONU)"
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 sm:col-span-2"
                />
                <select
                  value={invCat}
                  onChange={(e) => setInvCat(e.target.value as typeof invCat)}
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                >
                  <option value="ONU">ONU (pcs)</option>
                  <option value="Router">Router (pcs)</option>
                  <option value="Fiber Cable">Fiber Cable (meters)</option>
                  <option value="Splitter">Optical Splitter (pcs)</option>
                  <option value="Patch Cord">Patch Cord (pcs)</option>
                </select>
                <select
                  value={invStaffId}
                  onChange={(e) => setInvStaffId(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                >
                  <option value="">Central NOC Warehouse</option>
                  {staff.map((st) => (
                    <option key={st.id} value={st.id}>
                      Assign to {st.fullName}
                    </option>
                  ))}
                </select>
                <input
                  type="number"
                  min={1}
                  required
                  value={invQty}
                  onChange={(e) => setInvQty(e.target.value)}
                  placeholder="Quantity / Meters"
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                />
                <input
                  type="number"
                  min={0}
                  value={invCost}
                  onChange={(e) => setInvCost(e.target.value)}
                  placeholder="Unit Cost (BDT)"
                  className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <button
                type="submit"
                className="w-full rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500"
              >
                Save Stock Entry
              </button>
            </form>
          )}

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!ensureAuth()) return;
              try {
                await ispApi.consumeInventory(token, {
                  itemId: consumeItemId || inventoryItems[0]?.id,
                  qty: Number(consumeQty),
                  splitterId: consumeSplitterId || undefined,
                  notes: consumeNotes,
                });
                onNotify('Field installation stock usage logged.');
                setConsumeNotes('');
                onRefresh();
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'Consume log failed');
              }
            }}
            className={`noc-card rounded-xl p-5 space-y-3 ${role === 'system' || role === 'admin' ? 'xl:col-span-6' : 'xl:col-span-12'}`}
          >
            <h3 className="flex items-center gap-2 border-b border-slate-800 pb-2.5 text-sm font-bold text-slate-100">
              <HardDrive className="h-4 w-4 text-emerald-400" />
              <span>Log Field Deployment / Fiber Meters Used</span>
            </h3>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              <select
                value={consumeItemId}
                onChange={(e) => setConsumeItemId(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 sm:col-span-2"
              >
                {inventoryItems.map((it) => (
                  <option key={it.id} value={it.id}>
                    {it.name} ({it.totalStock - it.usedQty} {it.unit} left)
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                required
                value={consumeQty}
                onChange={(e) => setConsumeQty(e.target.value)}
                placeholder="Qty / Meters Used"
                className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
              />
              <select
                value={consumeSplitterId}
                onChange={(e) => setConsumeSplitterId(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
              >
                {splitters.map((sp) => (
                  <option key={sp.id} value={sp.id}>
                    {sp.code} ({sp.totalPorts - sp.usedPorts}/{sp.totalPorts} cores free)
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={consumeNotes}
                onChange={(e) => setConsumeNotes(e.target.value)}
                placeholder="Installation User ID / Pole Notes"
                className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 sm:col-span-2"
              />
            </div>
            <button
              type="submit"
              className="w-full rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
            >
              Record Stock & Fiber Usage
            </button>
          </form>
        </div>

        {/* Stock Table & Splitter Core Utilization */}
        <div className="noc-card rounded-xl p-6 space-y-4">
          <h3 className="border-b border-slate-800 pb-3 font-display text-sm font-bold text-slate-100">
            Hardware & Cable Stock Ledger ({inventoryItems.length})
          </h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Item / Category</th>
                  <th className="py-2 pr-3 font-medium">Assigned Custodian</th>
                  <th className="py-2 pr-3 font-medium text-right">Total</th>
                  <th className="py-2 pr-3 font-medium text-right">Used</th>
                  <th className="py-2 text-right font-medium">Remaining</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {inventoryItems.map((it) => {
                  const rem = it.totalStock - it.usedQty;
                  return (
                    <tr key={it.id}>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold text-slate-100">{it.name}</div>
                        <div className="font-mono text-[11px] text-cyan-400">{it.category} · ৳{it.unitCostBdt}/{it.unit}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-300">{it.assignedToName || 'Central NOC Store'}</td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-300">
                        {it.totalStock.toLocaleString()} {it.unit}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-amber-400">
                        {it.usedQty.toLocaleString()} {it.unit}
                      </td>
                      <td className="py-2.5 text-right font-mono font-bold tabular-nums text-emerald-400">
                        {rem.toLocaleString()} {it.unit}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="noc-card rounded-xl p-6 space-y-4">
          <h3 className="border-b border-slate-800 pb-3 font-display text-sm font-bold text-slate-100">
            Recent Fiber Core & Cable Deployment Logs ({fiberCoreLogs.length})
          </h3>
          <div className="space-y-2">
            {fiberCoreLogs.map((lg) => (
              <div key={lg.id} className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#080d18] px-3.5 py-2.5 text-xs">
                <div>
                  <span className="font-mono font-bold text-cyan-300">{lg.splitterCode}</span>
                  <span className="mx-2 text-slate-600">·</span>
                  <span className="text-slate-200">{lg.notes}</span>
                </div>
                <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                  Cores: {lg.usedCores}/{lg.totalCores} · {lg.technicianName}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 4. 1-CLICK BACKUP & RESTORE
  if (activeNav === 'backup-restore') {
    return (
      <div className="space-y-6">
        <div className="noc-card rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-100">
                <DatabaseBackup className="h-4 w-4 text-cyan-400" />
                <span>1-Click Database & MikroTik Profile Backup / Restore</span>
              </h2>
              <p className="mt-0.5 text-xs text-slate-400">
                Create local PC server snapshots, download full JSON backups, or restore cleanly with automatic pre-restore safety snapshots
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                disabled={backupBusy}
                onClick={async () => {
                  if (!ensureAuth()) return;
                  setBackupBusy(true);
                  try {
                    const res = await ispApi.createBackupSnapshot(token);
                    setSnapshots(res.snapshots);
                    onNotify(`Local snapshot saved: ${res.snapshot.filename}`);
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'Snapshot creation failed');
                  } finally {
                    setBackupBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-cyan-500"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>1-Click Save Snapshot</span>
              </button>

              <button
                type="button"
                disabled={backupBusy}
                onClick={async () => {
                  if (!ensureAuth()) return;
                  setBackupBusy(true);
                  try {
                    const payload = await ispApi.exportBackup(token);
                    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
                    const url = URL.createObjectURL(blob);
                    const a = document.createElement('a');
                    a.href = url;
                    a.download = `isp-full-backup-${new Date().toISOString().slice(0, 10)}.json`;
                    a.click();
                    URL.revokeObjectURL(url);
                    onNotify('Full JSON backup downloaded.');
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'Export failed');
                  } finally {
                    setBackupBusy(false);
                  }
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-semibold text-slate-100 hover:border-cyan-500/50"
              >
                <Download className="h-3.5 w-3.5 text-emerald-400" />
                <span>Download JSON Backup</span>
              </button>

              <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20">
                <Upload className="h-3.5 w-3.5" />
                <span>Upload & Restore JSON</span>
                <input
                  type="file"
                  accept=".json,application/json"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file || !ensureAuth()) return;
                    setBackupBusy(true);
                    try {
                      const raw = await file.text();
                      const parsed = JSON.parse(raw) as Record<string, unknown>;
                      const res = await ispApi.restoreBackup(token, { backupPayload: parsed });
                      setSnapshots(res.snapshots);
                      onNotify(`Restored ${res.subscribers} subscribers & ${res.transactions} transactions.`);
                      onRefresh();
                    } catch (err) {
                      onNotify(err instanceof Error ? err.message : 'Restore failed');
                    } finally {
                      setBackupBusy(false);
                    }
                  }}
                />
              </label>
            </div>
          </div>

          <div className="rounded-lg border border-amber-500/25 bg-amber-950/20 p-3 text-xs text-amber-200 flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              Every restore operation automatically creates a pre-restore safety snapshot first so no subscriber or ledger record is ever lost.
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Snapshot Filename</th>
                  <th className="py-2 pr-3 font-medium">Created At</th>
                  <th className="py-2 pr-3 font-medium text-right">Records</th>
                  <th className="py-2 pr-3 font-medium text-right">Size</th>
                  <th className="py-2 text-right font-medium">Restore</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {snapshots.map((snap) => (
                  <tr key={snap.filename}>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-cyan-300">{snap.filename}</td>
                    <td className="py-2.5 pr-3 font-mono text-slate-300">
                      {new Date(snap.createdAt).toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-300">
                      {snap.subscriberCount} subs · {snap.transactionCount} tx
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-400">
                      {Math.max(1, Math.round(snap.sizeBytes / 1024))} KB
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        disabled={backupBusy}
                        onClick={async () => {
                          if (!ensureAuth()) return;
                          setBackupBusy(true);
                          try {
                            const res = await ispApi.restoreBackup(token, { snapshotFile: snap.filename });
                            setSnapshots(res.snapshots);
                            onNotify(`Restored snapshot ${snap.filename} (${res.subscribers} subscribers).`);
                            onRefresh();
                          } catch (err) {
                            onNotify(err instanceof Error ? err.message : 'Restore failed');
                          } finally {
                            setBackupBusy(false);
                          }
                        }}
                        className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>1-Click Restore</span>
                      </button>
                    </td>
                  </tr>
                ))}
                {snapshots.length === 0 && (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-slate-500">
                      No local snapshots created yet. Click "1-Click Save Snapshot" above to archive current ISP state.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return null;
};

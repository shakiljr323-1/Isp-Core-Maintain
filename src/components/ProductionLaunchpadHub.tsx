import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Download,
  FileSpreadsheet,
  Gift,
  Megaphone,
  Plus,
  RefreshCw,
  Send,
  ShieldCheck,
  ShoppingBag,
  Terminal,
  Trash2,
  Upload,
} from 'lucide-react';
import {
  BackupCheckpointRecord,
  MassBroadcastLogRecord,
  portalOpsApi,
  ReadinessAuditResponse,
  SaasLicenseOrderRecord,
  SaasOrderStatus,
  SmsTemplateRecord,
  SubscriberReferralRecord,
} from '../api/client';
import { OltDevice, OpticalSplitter, PackagePlan, Subscriber } from '../types';
import { RadiusSandboxTesterPanel } from './RadiusSandboxTesterPanel';

interface ProductionLaunchpadHubProps {
  token: string | null;
  companyName: string;
  subscribers: Subscriber[];
  olts: OltDevice[];
  splitters: OpticalSplitter[];
  packages: PackagePlan[];
  onRefresh: () => void;
  onNotify: (msg: string) => void;
}

type LaunchpadTab =
  | 'readiness'
  | 'radius-sandbox'
  | 'saas-orders'
  | 'broadcast'
  | 'csv-import'
  | 'referrals';

const SAMPLE_CSV = `userId,fullName,phone,address,packageName,monthlyFee,dueAmount,pppoeUsername
FC-3011,Ashraful Alam,01712345611,Mirpur-11 Block C Dhaka,Fiber Home 30M,1000,0,ashraful11
FC-3012,Sadia Afrin,01819345612,Uttara Sector-11 Dhaka,Fiber Pro 50M,1200,1200,sadia12
FC-3013,Nayeem Hossain,01911345613,Dhanmondi 27 Dhaka,Fiber Ultra 80M,1800,0,nayeem13`;

interface ParsedCsvRow {
  userId?: string;
  fullName: string;
  phone: string;
  address?: string;
  packageName?: string;
  monthlyFee?: number;
  dueAmount?: number;
  pppoeUsername?: string;
  valid: boolean;
  issue?: string;
}

function parseCsvText(raw: string): ParsedCsvRow[] {
  const lines = raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  if (lines.length === 0) return [];
  const hasHeader = lines[0].toLowerCase().includes('fullname') || lines[0].toLowerCase().includes('phone');
  const dataLines = hasHeader ? lines.slice(1) : lines;

  return dataLines.slice(0, 200).map((line) => {
    const cols = line.split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const [userId, fullName, phone, address, packageName, feeStr, dueStr, pppoeUsername] = cols;
    const cleanPhone = (phone || '').replace(/[^\d+]/g, '');
    const valid = Boolean(fullName && fullName.length >= 2 && cleanPhone.replace(/\D/g, '').length >= 8);
    return {
      userId: userId || undefined,
      fullName: fullName || '',
      phone: cleanPhone,
      address: address || 'Dhaka Service Zone',
      packageName: packageName || undefined,
      monthlyFee: feeStr && Number.isFinite(Number(feeStr)) ? Number(feeStr) : undefined,
      dueAmount: dueStr && Number.isFinite(Number(dueStr)) ? Number(dueStr) : 0,
      pppoeUsername: pppoeUsername || undefined,
      valid,
      issue: valid ? undefined : 'Missing full name or valid phone number',
    };
  });
}

export const ProductionLaunchpadHub: React.FC<ProductionLaunchpadHubProps> = ({
  token,
  companyName,
  subscribers,
  olts,
  splitters,
  packages,
  onRefresh,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<LaunchpadTab>('readiness');
  const [loading, setLoading] = useState(false);

  // Readiness & Backup state
  const [readiness, setReadiness] = useState<ReadinessAuditResponse | null>(null);
  const [checkpoints, setCheckpoints] = useState<BackupCheckpointRecord[]>([]);
  const [backingUp, setBackingUp] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const restoreInputRef = useRef<HTMLInputElement | null>(null);

  // Mass Broadcast & SMS Templates
  const [templates, setTemplates] = useState<SmsTemplateRecord[]>([]);
  const [broadcastLogs, setBroadcastLogs] = useState<MassBroadcastLogRecord[]>([]);
  const [scopeType, setScopeType] = useState<MassBroadcastLogRecord['scopeType']>('ZONE');
  const [scopeValue, setScopeValue] = useState('');
  const [channel, setChannel] = useState<'SMS' | 'WhatsApp'>('SMS');
  const [selectedTplId, setSelectedTplId] = useState('');
  const [broadcastMsg, setBroadcastMsg] = useState(
    'প্রিয় {name} ({userId}), আপনার এলাকায় মেইন ফাইবার কাটের কারণে ইন্টারনেট সাময়িক বন্ধ আছে। আনুমানিক {eta} এর মধ্যে লাইন চালু হবে। — {company}'
  );
  const [etaText, setEtaText] = useState('২ ঘণ্টা');
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [newTplName, setNewTplName] = useState('');
  const [newTplLang, setNewTplLang] = useState<'Bangla' | 'English'>('Bangla');
  const [newTplCat, setNewTplCat] = useState<SmsTemplateRecord['category']>('Fiber Cut / Outage');

  // Bulk CSV Migration Importer
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [importingCsv, setImportingCsv] = useState(false);
  const [importResult, setImportResult] = useState<{
    importedCount: number;
    skippedDuplicates: number;
    invalidRows: number;
  } | null>(null);

  // Referral Approvals & Incoming SaaS License Orders
  const [referrals, setReferrals] = useState<SubscriberReferralRecord[]>([]);
  const [decidingRefId, setDecidingRefId] = useState<string | null>(null);
  const [saasOrders, setSaasOrders] = useState<SaasLicenseOrderRecord[]>([]);
  const [updatingOrderId, setUpdatingOrderId] = useState<string | null>(null);

  const loadAll = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const [opsState, auditRes] = await Promise.all([
        portalOpsApi.getState(token),
        portalOpsApi.getReadinessAudit(token).catch(() => null),
      ]);
      if (opsState.smsTemplates) {
        setTemplates(opsState.smsTemplates);
        if (!selectedTplId && opsState.smsTemplates[0]) {
          setSelectedTplId(opsState.smsTemplates[0].id);
          setBroadcastMsg(opsState.smsTemplates[0].body);
        }
      }
      if (opsState.broadcastLogs) setBroadcastLogs(opsState.broadcastLogs);
      if (opsState.referrals) setReferrals(opsState.referrals);
      if (opsState.backupCheckpoints) setCheckpoints(opsState.backupCheckpoints);
      if (opsState.saasOrders) setSaasOrders(opsState.saasOrders);
      if (auditRes) {
        setReadiness(auditRes);
        setCheckpoints(auditRes.backupCheckpoints || []);
      }
    } catch {
      // Keep current state
    } finally {
      setLoading(false);
    }
  }, [token, selectedTplId]);

  useEffect(() => {
    void loadAll();
  }, [loadAll]);

  const zones = useMemo(() => {
    const set = new Set<string>();
    subscribers.forEach((s) => {
      const z = s.address?.split(',')[0]?.trim() || s.popId;
      if (z) set.add(z);
    });
    return Array.from(set).sort();
  }, [subscribers]);

  const estimatedRecipients = useMemo(() => {
    if (scopeType === 'ALL') return subscribers.length;
    if (scopeType === 'DUE_ONLY') {
      return subscribers.filter((s) => (s.dueAmount || 0) > 0 || s.status !== 'Active').length;
    }
    if (scopeType === 'OLT' && scopeValue) {
      return subscribers.filter((s) => s.oltId === scopeValue).length;
    }
    if (scopeType === 'SPLITTER' && scopeValue) {
      return subscribers.filter((s) => s.splitterId === scopeValue).length;
    }
    if (scopeType === 'ZONE' && scopeValue) {
      const lower = scopeValue.toLowerCase();
      return subscribers.filter(
        (s) =>
          (s.address || '').toLowerCase().includes(lower) ||
          (s.popId || '').toLowerCase() === lower
      ).length;
    }
    return 0;
  }, [scopeType, scopeValue, subscribers]);

  const parsedRows = useMemo(() => parseCsvText(csvText), [csvText]);
  const validCsvRows = useMemo(() => parsedRows.filter((r) => r.valid), [parsedRows]);

  const liveSmsPreview = useMemo(() => {
    const sample = subscribers[0];
    return broadcastMsg
      .replace(/\{name\}/g, sample?.fullName || 'Mahmudul Hasan')
      .replace(/\{userId\}/g, sample?.userId || 'FC-1001')
      .replace(/\{due\}/g, String(sample?.dueAmount || 1000))
      .replace(/\{eta\}/g, etaText || '2 hours')
      .replace(/\{company\}/g, companyName);
  }, [broadcastMsg, etaText, companyName, subscribers]);

  const smsEncoding = useMemo(() => {
    const hasUnicode = /[^\x00-\x7F]/.test(liveSmsPreview);
    const maxPerPart = hasUnicode ? 70 : 160;
    const parts = Math.max(1, Math.ceil(liveSmsPreview.length / maxPerPart));
    return { hasUnicode, parts, length: liveSmsPreview.length };
  }, [liveSmsPreview]);

  async function handleDownloadBackup() {
    if (!token) {
      onNotify('Sign in as Head Ops to export a sanitized production database snapshot.');
      return;
    }
    setBackingUp(true);
    try {
      const res = await portalOpsApi.exportBackupSnapshot(token);
      setCheckpoints(res.backupCheckpoints);
      const blob = new Blob([JSON.stringify(res.snapshot, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `fibercore-backup-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      onNotify(res.message);
      void loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Snapshot export failed');
    } finally {
      setBackingUp(false);
    }
  }

  async function handleRestoreFile(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || !token) return;
    setRestoring(true);
    try {
      const text = await file.text();
      const parsed = JSON.parse(text) as Record<string, unknown>;
      const res = await portalOpsApi.restoreBackupSnapshot(token, parsed);
      setCheckpoints(res.backupCheckpoints);
      onNotify(res.message);
      onRefresh();
      void loadAll();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Snapshot restore failed — check JSON format');
    } finally {
      setRestoring(false);
    }
  }

  async function handleSendBroadcast(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onNotify('Sign in as Head Ops or NOC to send targeted area broadcasts.');
      return;
    }
    if ((scopeType === 'OLT' || scopeType === 'SPLITTER' || scopeType === 'ZONE') && !scopeValue) {
      onNotify(`Select a target ${scopeType} before broadcasting.`);
      return;
    }
    setSendingBroadcast(true);
    try {
      const tpl = templates.find((t) => t.id === selectedTplId);
      const res = await portalOpsApi.sendMassBroadcast(token, {
        scopeType,
        scopeValue: scopeValue || undefined,
        channel,
        templateName: tpl?.name || 'Custom Alert',
        message: broadcastMsg,
        eta: etaText,
      });
      setBroadcastLogs(res.broadcastLogs);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Broadcast dispatch failed');
    } finally {
      setSendingBroadcast(false);
    }
  }

  async function handleSaveTemplate() {
    if (!token || newTplName.trim().length < 2 || broadcastMsg.trim().length < 8) {
      onNotify('Enter a template name and message body to save.');
      return;
    }
    try {
      const res = await portalOpsApi.createSmsTemplate(token, {
        name: newTplName.trim(),
        language: newTplLang,
        category: newTplCat,
        body: broadcastMsg.trim(),
      });
      setTemplates(res.smsTemplates);
      setNewTplName('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save template');
    }
  }

  async function handleDeleteTemplate(id: string) {
    if (!token) return;
    try {
      const res = await portalOpsApi.deleteSmsTemplate(token, id);
      setTemplates(res.smsTemplates);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete template');
    }
  }

  async function handleBulkImport() {
    if (!token) {
      onNotify('Sign in as Head Ops to import subscriber CSV rows.');
      return;
    }
    if (validCsvRows.length === 0) {
      onNotify('No valid subscriber rows found in CSV input.');
      return;
    }
    setImportingCsv(true);
    try {
      const res = await portalOpsApi.bulkImportSubscribers(
        token,
        validCsvRows.map((r) => ({
          userId: r.userId,
          fullName: r.fullName,
          phone: r.phone,
          address: r.address,
          packageName: r.packageName,
          monthlyFee: r.monthlyFee,
          dueAmount: r.dueAmount,
          pppoeUsername: r.pppoeUsername,
        }))
      );
      setImportResult({
        importedCount: res.importedCount,
        skippedDuplicates: res.skippedDuplicates,
        invalidRows: res.invalidRows,
      });
      onNotify(res.message);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Bulk CSV import failed');
    } finally {
      setImportingCsv(false);
    }
  }

  async function handleDecideReferral(id: string, decision: 'approve' | 'reject') {
    if (!token) return;
    setDecidingRefId(id);
    try {
      const res = await portalOpsApi.decideReferral(token, id, decision);
      setReferrals(res.referrals);
      onNotify(res.message);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Referral update failed');
    } finally {
      setDecidingRefId(null);
    }
  }

  async function handleUpdateSaasOrder(id: string, status: SaasOrderStatus) {
    if (!token) return;
    setUpdatingOrderId(id);
    try {
      const res = await portalOpsApi.updateSaasOrderStatus(token, id, status);
      setSaasOrders(res.saasOrders);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update order status');
    } finally {
      setUpdatingOrderId(null);
    }
  }

  const pendingReferralsCount = referrals.filter((r) => r.status === 'Pending').length;
  const pendingOrdersCount = saasOrders.filter((o) => o.status === 'Pending Verification').length;

  return (
    <section className="noc-card rounded-xl p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-4">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <ShieldCheck className="h-4 w-4 text-emerald-400" />
            <span>Production Launchpad: Backup &amp; Readiness, Area Broadcast, CSV Migration &amp; Referrals</span>
          </h3>
          <p className="mt-1 text-xs text-slate-400">
            Go-Live 8-point readiness check, sanitized JSON snapshot backup/restore, OLT/Splitter Bangla outage SMS blast, bulk CSV migration, and ৳200 referral rewards.
          </p>
        </div>
        <button
          type="button"
          onClick={() => void loadAll()}
          disabled={loading}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#0b1222] px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/40"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>Refresh Audit</span>
        </button>
      </div>

      {/* Tab Navigation */}
      <div className="mt-4 flex flex-wrap items-center gap-1.5 border-b border-slate-800/70 pb-3">
        {(
          [
            {
              key: 'readiness',
              label: `Go-Live & Backup${readiness ? ` (${readiness.scorePct}%)` : ''}`,
              icon: Database,
            },
            {
              key: 'radius-sandbox',
              label: 'RADIUS Live Sandbox (UDP 1812)',
              icon: Terminal,
            },
            {
              key: 'saas-orders',
              label: `License Orders${pendingOrdersCount > 0 ? ` (${pendingOrdersCount})` : ''}`,
              icon: ShoppingBag,
            },
            {
              key: 'broadcast',
              label: 'Area Outage & SMS Templates',
              icon: Megaphone,
            },
            {
              key: 'csv-import',
              label: 'Bulk CSV Migration',
              icon: FileSpreadsheet,
            },
            {
              key: 'referrals',
              label: `Referral Payouts${pendingReferralsCount > 0 ? ` (${pendingReferralsCount})` : ''}`,
              icon: Gift,
            },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.key;
          return (
            <button
              key={tab.key}
              type="button"
              onClick={() => setActiveTab(tab.key)}
              className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                active
                  ? 'bg-cyan-500 text-slate-950'
                  : 'border border-slate-800 bg-[#0b1222] text-slate-300 hover:text-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: GO-LIVE READINESS & BACKUP SNAPSHOT / RESTORE */}
      {activeTab === 'readiness' && (
        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0b1222] p-3.5">
              <div>
                <div className="text-xs font-semibold text-slate-300">Production Go-Live Readiness Score</div>
                <div className="mt-0.5 text-[11px] text-slate-400">
                  Live automated check across MikroTik, OLT, Payment Webhook, SMS Gateway, Auto-Billing &amp; Backups
                </div>
              </div>
              <div className="font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                {readiness ? `${readiness.scorePct}%` : '—'}
                {readiness && (
                  <span className="ml-1.5 text-xs font-normal text-slate-400">
                    ({readiness.passedCount}/{readiness.totalCount})
                  </span>
                )}
              </div>
            </div>

            <div className="divide-y divide-slate-800/70 rounded-lg border border-slate-800 bg-[#090d16]">
              {(readiness?.checks || []).map((chk) => (
                <div key={chk.id} className="flex items-start justify-between gap-3 px-3.5 py-2.5 text-xs">
                  <div className="flex items-start gap-2.5">
                    {chk.status === 'pass' ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    ) : (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    )}
                    <div>
                      <div className="font-semibold text-slate-100">{chk.label}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">{chk.detail}</div>
                    </div>
                  </div>
                  <span
                    className={`font-mono text-[11px] font-semibold uppercase whitespace-nowrap ${
                      chk.status === 'pass' ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {chk.status === 'pass' ? 'Ready' : 'Action'}
                  </span>
                </div>
              ))}
              {(!readiness || readiness.checks.length === 0) && (
                <div className="p-5 text-center text-xs text-slate-400">
                  Sign in as Head Ops to load live 8-point production readiness telemetry.
                </div>
              )}
            </div>
          </div>

          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-4">
              <div className="text-xs font-bold text-slate-100">Database Snapshot Backup &amp; Safe Restore</div>
              <p className="mt-1 text-[11px] text-slate-400">
                Downloads a sanitized JSON snapshot (passwords &amp; secret keys stripped automatically). Restoring always creates a pre-restore safety checkpoint first.
              </p>

              <div className="mt-3 flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadBackup()}
                  disabled={backingUp}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-60"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>{backingUp ? 'Exporting...' : 'Download JSON Snapshot'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => restoreInputRef.current?.click()}
                  disabled={restoring}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-60"
                >
                  <Upload className="h-3.5 w-3.5" />
                  <span>{restoring ? 'Restoring...' : 'Restore Snapshot JSON'}</span>
                </button>
                <input
                  ref={restoreInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => void handleRestoreFile(e)}
                  className="hidden"
                />
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#090d16] p-4">
              <div className="mb-2.5 text-xs font-bold text-slate-200">Recent Backup Checkpoints</div>
              <div className="divide-y divide-slate-800/70">
                {checkpoints.slice(0, 6).map((cp) => (
                  <div key={cp.id} className="flex items-center justify-between gap-2 py-2 text-xs">
                    <div className="min-w-0">
                      <div className="truncate font-medium text-slate-200">{cp.label}</div>
                      <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {cp.subscribersCount} subs · {cp.transactionsCount} trx · {cp.sizeKb} KB
                      </div>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap">
                      {new Date(cp.createdAt).toLocaleDateString()}
                    </span>
                  </div>
                ))}
                {checkpoints.length === 0 && (
                  <div className="py-4 text-center text-xs text-slate-500">No checkpoints logged yet.</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 1B: ISOLATED RADIUS LIVE AUTH SANDBOX */}
      {activeTab === 'radius-sandbox' && (
        <div className="mt-4">
          <RadiusSandboxTesterPanel token={token} onNotify={onNotify} />
        </div>
      )}

      {/* TAB 1C: INCOMING DEMO-TO-PAID SAAS LICENSE ORDERS */}
      {activeTab === 'saas-orders' && (
        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-800 bg-[#090d16]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-[#0b1222] text-[11px] text-slate-400">
              <tr>
                <th className="px-3.5 py-2.5">Order Ref &amp; ISP</th>
                <th className="px-3.5 py-2.5">Package &amp; Domain</th>
                <th className="px-3.5 py-2.5">Payment / TrxID</th>
                <th className="px-3.5 py-2.5 text-right">Amount</th>
                <th className="px-3.5 py-2.5">Status Control</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {saasOrders.map((ord) => (
                <tr key={ord.id} className="hover:bg-slate-900/40">
                  <td className="px-3.5 py-2.5">
                    <div className="font-mono font-bold text-cyan-300">{ord.orderNo}</div>
                    <div className="font-semibold text-slate-100">{ord.companyName}</div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {ord.ownerName} · {ord.phone}
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <div className="font-medium text-slate-200">{ord.planName}</div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {ord.billingCycle} · ~{ord.estimatedSubscribers} subs
                      {ord.desiredDomain ? ` · ${ord.desiredDomain}` : ''}
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <div className="font-semibold text-slate-200">{ord.paymentMethod}</div>
                    <div className="font-mono text-[11px] text-amber-300">
                      {ord.trxId || 'Callback Requested'}
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-mono font-bold text-emerald-400 tabular-nums">
                    ৳{ord.payableBdt.toLocaleString()}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <select
                      value={ord.status}
                      disabled={updatingOrderId === ord.id}
                      onChange={(e) =>
                        void handleUpdateSaasOrder(ord.id, e.target.value as SaasOrderStatus)
                      }
                      className={`rounded-md border border-slate-700 bg-[#0b1222] px-2 py-1 text-xs font-semibold ${
                        ord.status === 'Provisioned'
                          ? 'text-emerald-400'
                          : ord.status === 'Payment Verified'
                            ? 'text-cyan-300'
                            : ord.status === 'Cancelled'
                              ? 'text-rose-400'
                              : 'text-amber-400'
                      }`}
                    >
                      <option value="Pending Verification" className="text-slate-100">
                        Pending Verification
                      </option>
                      <option value="Payment Verified" className="text-slate-100">
                        Payment Verified
                      </option>
                      <option value="Provisioned" className="text-slate-100">
                        Provisioned (Live)
                      </option>
                      <option value="Cancelled" className="text-slate-100">
                        Cancelled
                      </option>
                    </select>
                  </td>
                </tr>
              ))}
              {saasOrders.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-6 text-center text-xs text-slate-500">
                    No incoming SaaS license orders yet. Orders placed via the topbar &quot;Order License&quot; button appear here immediately.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {/* TAB 2: AREA / OLT / SPLITTER MASS BROADCAST & BANGLA/ENGLISH SMS TEMPLATES */}
      {activeTab === 'broadcast' && (
        <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form onSubmit={(e) => void handleSendBroadcast(e)} className="space-y-3.5 lg:col-span-7">
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">Target Scope</label>
                <select
                  value={scopeType}
                  onChange={(e) => {
                    setScopeType(e.target.value as MassBroadcastLogRecord['scopeType']);
                    setScopeValue('');
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                >
                  <option value="ZONE">Area / Zone</option>
                  <option value="OLT">Affected OLT</option>
                  <option value="SPLITTER">Affected Splitter</option>
                  <option value="DUE_ONLY">Due &amp; Suspended Only</option>
                  <option value="ALL">All Subscribers</option>
                </select>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300">
                  {scopeType === 'OLT'
                    ? 'Select OLT'
                    : scopeType === 'SPLITTER'
                      ? 'Select Splitter'
                      : scopeType === 'ZONE'
                        ? 'Select Zone / Area'
                        : 'Target Filter'}
                </label>
                {scopeType === 'OLT' ? (
                  <select
                    value={scopeValue}
                    onChange={(e) => setScopeValue(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                  >
                    <option value="">-- Choose OLT --</option>
                    {olts.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.name} ({o.ipAddress})
                      </option>
                    ))}
                  </select>
                ) : scopeType === 'SPLITTER' ? (
                  <select
                    value={scopeValue}
                    onChange={(e) => setScopeValue(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                  >
                    <option value="">-- Choose Splitter --</option>
                    {splitters.map((sp) => (
                      <option key={sp.id} value={sp.id}>
                        {sp.code} — {sp.name}
                      </option>
                    ))}
                  </select>
                ) : scopeType === 'ZONE' ? (
                  <select
                    value={scopeValue}
                    onChange={(e) => setScopeValue(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                  >
                    <option value="">-- Choose Area --</option>
                    {zones.map((z) => (
                      <option key={z} value={z}>
                        {z}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="mt-1 rounded-lg border border-slate-800 bg-[#0b1222] px-3 py-2 font-mono text-xs text-slate-300 tabular-nums">
                    Auto-matched ({estimatedRecipients} users)
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-300">Channel &amp; ETA</label>
                <div className="mt-1 flex gap-1.5">
                  <select
                    value={channel}
                    onChange={(e) => setChannel(e.target.value as 'SMS' | 'WhatsApp')}
                    className="w-24 rounded-lg border border-slate-700 bg-[#090d16] px-2 py-2 text-xs text-slate-100"
                  >
                    <option value="SMS">SMS</option>
                    <option value="WhatsApp">WhatsApp</option>
                  </select>
                  <input
                    type="text"
                    value={etaText}
                    onChange={(e) => setEtaText(e.target.value)}
                    placeholder="ETA (e.g. 2h)"
                    className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-[11px] font-semibold text-slate-300">
                  Message Template (Variables: {'{name}'}, {'{userId}'}, {'{due}'}, {'{eta}'}, {'{company}'})
                </label>
                <span className="font-mono text-[11px] text-cyan-300 tabular-nums">
                  {smsEncoding.length} chars · {smsEncoding.parts} SMS part(s) ·{' '}
                  {smsEncoding.hasUnicode ? 'Bangla Unicode' : 'GSM-7'}
                </span>
              </div>
              <textarea
                rows={3}
                value={broadcastMsg}
                onChange={(e) => setBroadcastMsg(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] p-3 text-xs text-slate-100"
              />
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-3 text-xs">
              <div className="text-[11px] font-semibold text-slate-400">Live Customer Preview</div>
              <div className="mt-1 text-slate-200">{liveSmsPreview}</div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="font-mono text-xs text-slate-300 tabular-nums">
                Matched Recipients:{' '}
                <strong className="text-cyan-300">{estimatedRecipients}</strong> subscriber(s)
              </div>
              <button
                type="submit"
                disabled={sendingBroadcast || estimatedRecipients === 0}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>
                  {sendingBroadcast
                    ? 'Dispatching...'
                    : `Broadcast ${channel} (${estimatedRecipients})`}
                </span>
              </button>
            </div>
          </form>

          {/* Saved Templates & Recent Blasts */}
          <div className="space-y-4 lg:col-span-5">
            <div className="rounded-lg border border-slate-800 bg-[#090d16] p-3.5">
              <div className="text-xs font-bold text-slate-100">Saved Bangla / English Templates</div>
              <div className="mt-2 space-y-2 max-h-48 overflow-y-auto pr-1">
                {templates.map((tpl) => (
                  <div
                    key={tpl.id}
                    className={`flex items-start justify-between gap-2 rounded-lg border p-2.5 text-xs ${
                      selectedTplId === tpl.id
                        ? 'border-cyan-500/60 bg-cyan-500/10'
                        : 'border-slate-800 bg-[#0b1222]'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => {
                        setSelectedTplId(tpl.id);
                        setBroadcastMsg(tpl.body);
                      }}
                      className="min-w-0 flex-1 text-left"
                    >
                      <div className="font-semibold text-slate-100">
                        {tpl.name}{' '}
                        <span className="font-mono text-[10px] text-cyan-300">[{tpl.language}]</span>
                      </div>
                      <div className="mt-0.5 line-clamp-2 text-[11px] text-slate-400">{tpl.body}</div>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleDeleteTemplate(tpl.id)}
                      className="text-slate-500 hover:text-rose-400"
                      title="Delete template"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-800 pt-3 sm:grid-cols-3">
                <input
                  type="text"
                  value={newTplName}
                  onChange={(e) => setNewTplName(e.target.value)}
                  placeholder="Save current as..."
                  className="rounded-lg border border-slate-700 bg-[#0b1222] px-2.5 py-1.5 text-xs text-slate-100 sm:col-span-2"
                />
                <div className="flex gap-1">
                  <select
                    value={newTplLang}
                    onChange={(e) => setNewTplLang(e.target.value as 'Bangla' | 'English')}
                    className="w-full rounded-lg border border-slate-700 bg-[#0b1222] px-2 py-1.5 text-xs text-slate-100"
                  >
                    <option value="Bangla">বাংলা</option>
                    <option value="English">EN</option>
                  </select>
                  <button
                    type="button"
                    onClick={() => void handleSaveTemplate()}
                    className="inline-flex items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25"
                    title="Save template"
                  >
                    <Plus className="h-3.5 w-3.5" />
                  </button>
                </div>
                <select
                  value={newTplCat}
                  onChange={(e) => setNewTplCat(e.target.value as SmsTemplateRecord['category'])}
                  className="rounded-lg border border-slate-700 bg-[#0b1222] px-2.5 py-1.5 text-xs text-slate-300 sm:col-span-3"
                >
                  <option value="Fiber Cut / Outage">Category: Fiber Cut / Outage</option>
                  <option value="Due Bill Reminder">Category: Due Bill Reminder</option>
                  <option value="Line Restored">Category: Line Restored</option>
                  <option value="Promo / Notice">Category: Promo / Notice</option>
                </select>
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#090d16] p-3.5">
              <div className="mb-2 text-xs font-bold text-slate-200">Recent Broadcast History</div>
              <div className="divide-y divide-slate-800/70">
                {broadcastLogs.slice(0, 4).map((b) => (
                  <div key={b.id} className="py-2 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-semibold text-slate-200">{b.scopeLabel}</span>
                      <span className="font-mono text-[11px] text-emerald-400 tabular-nums">
                        {b.recipientCount} sent ({b.channel})
                      </span>
                    </div>
                    <div className="mt-0.5 truncate text-[11px] text-slate-400">{b.messagePreview}</div>
                  </div>
                ))}
                {broadcastLogs.length === 0 && (
                  <div className="py-3 text-center text-xs text-slate-500">No broadcasts sent yet.</div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: BULK SUBSCRIBER CSV MIGRATION IMPORTER */}
      {activeTab === 'csv-import' && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="space-y-2.5 lg:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-semibold text-slate-200">
                  Paste CSV Rows or Upload .CSV File (Max 200 rows per batch)
                </label>
                <label className="inline-flex cursor-pointer items-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-700 bg-[#0b1222] px-2.5 py-1 text-xs font-medium text-cyan-300 hover:border-cyan-500/40">
                  <Upload className="h-3.5 w-3.5" />
                  <span>Load .CSV</span>
                  <input
                    type="file"
                    accept=".csv,text/csv,text/plain"
                    className="hidden"
                    onChange={(e) => {
                      const f = e.target.files?.[0];
                      if (!f) return;
                      void f.text().then((txt) => setCsvText(txt));
                      e.target.value = '';
                    }}
                  />
                </label>
              </div>
              <textarea
                rows={7}
                value={csvText}
                onChange={(e) => setCsvText(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#090d16] p-3 font-mono text-[11px] text-slate-200"
              />
              <div className="text-[11px] text-slate-400">
                Columns: <span className="font-mono text-slate-300">userId, fullName, phone, address, packageName, monthlyFee, dueAmount, pppoeUsername</span> · Available plans: {packages.slice(0, 4).map((p) => p.name).join(', ')}
              </div>
            </div>

            <div className="space-y-3 lg:col-span-6">
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0b1222] p-3">
                <div className="font-mono text-xs text-slate-300 tabular-nums">
                  Parsed: <strong className="text-slate-100">{parsedRows.length}</strong> · Valid:{' '}
                  <strong className="text-emerald-400">{validCsvRows.length}</strong> · Invalid:{' '}
                  <strong className="text-rose-400">{parsedRows.length - validCsvRows.length}</strong>
                </div>
                <button
                  type="button"
                  onClick={() => void handleBulkImport()}
                  disabled={importingCsv || validCsvRows.length === 0}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-emerald-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  <FileSpreadsheet className="h-3.5 w-3.5" />
                  <span>{importingCsv ? 'Importing...' : `Import ${validCsvRows.length} Subscribers`}</span>
                </button>
              </div>

              {importResult && (
                <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-3 text-xs text-emerald-200">
                  Last Import Summary: <strong>{importResult.importedCount}</strong> added ·{' '}
                  <strong>{importResult.skippedDuplicates}</strong> duplicate ID/phone skipped ·{' '}
                  <strong>{importResult.invalidRows}</strong> invalid rows skipped.
                </div>
              )}

              <div className="max-h-52 overflow-auto rounded-lg border border-slate-800 bg-[#090d16]">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 bg-[#0b1222] text-[11px] text-slate-400">
                    <tr>
                      <th className="px-3 py-2">User ID</th>
                      <th className="px-3 py-2">Name &amp; Phone</th>
                      <th className="px-3 py-2">Package / Fee</th>
                      <th className="px-3 py-2">Check</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {parsedRows.slice(0, 12).map((row, idx) => (
                      <tr key={`${row.userId || 'r'}-${idx}`}>
                        <td className="px-3 py-1.5 font-mono text-cyan-300">{row.userId || 'AUTO'}</td>
                        <td className="px-3 py-1.5">
                          <div className="font-medium text-slate-100">{row.fullName || '—'}</div>
                          <div className="font-mono text-[11px] text-slate-400">{row.phone || '—'}</div>
                        </td>
                        <td className="px-3 py-1.5 font-mono text-[11px] text-slate-300 tabular-nums">
                          {row.packageName || 'Default'} · ৳{row.monthlyFee || 'Auto'}
                        </td>
                        <td className="px-3 py-1.5">
                          <span className={row.valid ? 'font-semibold text-emerald-400' : 'font-semibold text-rose-400'}>
                            {row.valid ? 'Valid' : 'Invalid'}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: REFER-A-FRIEND PAYOUT APPROVALS */}
      {activeTab === 'referrals' && (
        <div className="mt-4 overflow-x-auto rounded-lg border border-slate-800 bg-[#090d16]">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-800 bg-[#0b1222] text-[11px] text-slate-400">
              <tr>
                <th className="px-3.5 py-2.5">Referrer</th>
                <th className="px-3.5 py-2.5">Referred Friend</th>
                <th className="px-3.5 py-2.5">Code</th>
                <th className="px-3.5 py-2.5 text-right">Reward</th>
                <th className="px-3.5 py-2.5">Status</th>
                <th className="px-3.5 py-2.5 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {referrals.map((ref) => (
                <tr key={ref.id} className="hover:bg-slate-900/40">
                  <td className="px-3.5 py-2.5">
                    <div className="font-semibold text-slate-100">{ref.referrerName}</div>
                    <div className="font-mono text-[11px] text-cyan-300">{ref.referrerUserId}</div>
                  </td>
                  <td className="px-3.5 py-2.5">
                    <div className="font-medium text-slate-200">{ref.friendName}</div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {ref.friendPhone} · {ref.friendAddress}
                    </div>
                  </td>
                  <td className="px-3.5 py-2.5 font-mono text-slate-300">{ref.referralCode}</td>
                  <td className="px-3.5 py-2.5 text-right font-mono font-semibold text-emerald-400 tabular-nums">
                    ৳{ref.rewardBdt}
                  </td>
                  <td className="px-3.5 py-2.5">
                    <span
                      className={`font-semibold ${
                        ref.status === 'Approved & Credited'
                          ? 'text-emerald-400'
                          : ref.status === 'Rejected'
                            ? 'text-rose-400'
                            : 'text-amber-400'
                      }`}
                    >
                      {ref.status}
                    </span>
                  </td>
                  <td className="px-3.5 py-2.5 text-right">
                    {ref.status === 'Pending' ? (
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={decidingRefId === ref.id}
                          onClick={() => void handleDecideReferral(ref.id, 'approve')}
                          className="whitespace-nowrap rounded-md bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                        >
                          Approve &amp; Credit ৳{ref.rewardBdt}
                        </button>
                        <button
                          type="button"
                          disabled={decidingRefId === ref.id}
                          onClick={() => void handleDecideReferral(ref.id, 'reject')}
                          className="whitespace-nowrap rounded-md border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                        >
                          Reject
                        </button>
                      </div>
                    ) : (
                      <span className="text-[11px] text-slate-500">{ref.decidedBy || 'Done'}</span>
                    )}
                  </td>
                </tr>
              ))}
              {referrals.length === 0 && (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-xs text-slate-500">
                    No customer referrals recorded yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
};

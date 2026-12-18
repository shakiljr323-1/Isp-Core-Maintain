import React, { useCallback, useEffect, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Clock,
  FileText,
  Mail,
  MessageSquare,
  Play,
  PowerOff,
  RefreshCw,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import {
  billingSchedulerApi,
  opsFieldApi,
  type BillingSchedulerConfig,
  type BillingSchedulerPreviewSnapshot,
} from '../api/client';

interface BillingSchedulerPanelProps {
  token: string;
  onNotify: (msg: string) => void;
  onRefreshMain: () => void;
}

export const BillingSchedulerPanel: React.FC<BillingSchedulerPanelProps> = ({
  token,
  onNotify,
  onRefreshMain,
}) => {
  const [config, setConfig] = useState<BillingSchedulerConfig | null>(null);
  const [preview, setPreview] = useState<BillingSchedulerPreviewSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [runningMode, setRunningMode] = useState<'dry' | 'live' | null>(null);

  // Editable draft controls
  const [cronEnabled, setCronEnabled] = useState(true);
  const [autoInvoices, setAutoInvoices] = useState(true);
  const [autoSms, setAutoSms] = useState(true);
  const [autoDisconnect, setAutoDisconnect] = useState(true);
  const [graceDays, setGraceDays] = useState(3);
  const [runHourUtc, setRunHourUtc] = useState(18);
  const [leadDaysInput, setLeadDaysInput] = useState('3, 1');
  const [emailBillingMonth, setEmailBillingMonth] = useState(() =>
    new Date().toLocaleString('en-US', { month: 'long', year: 'numeric' })
  );
  const [dispatchingEmails, setDispatchingEmails] = useState(false);
  const [emailResults, setEmailResults] = useState<Array<{
    circuitId: string;
    companyName: string;
    contactEmail: string;
    invoiceNo: string;
    mushakNo: string;
    totalBdt: number;
    status: string;
  }> | null>(null);

  const loadStatus = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await billingSchedulerApi.getStatus(token);
      setConfig(res.config);
      setPreview(res.preview);
      setCronEnabled(res.config.cronEnabled);
      setAutoInvoices(res.config.autoGenerateMonthlyInvoices);
      setAutoSms(res.config.autoSendPreDueSms);
      setAutoDisconnect(res.config.autoDisconnectEnabled);
      setGraceDays(res.config.graceDays);
      setRunHourUtc(res.config.runHourUtc);
      setLeadDaysInput(res.config.preDueReminderDays.join(', '));
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load billing scheduler');
    } finally {
      setLoading(false);
    }
  }, [token, onNotify]);

  useEffect(() => {
    void loadStatus();
  }, [loadStatus]);

  async function handleSaveConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!token) return;
    setSaving(true);
    try {
      const parsedLeads = leadDaysInput
        .split(',')
        .map((s) => Number(s.trim()))
        .filter((n) => Number.isFinite(n) && n >= 1 && n <= 14);
      const res = await billingSchedulerApi.updateConfig(token, {
        cronEnabled,
        autoGenerateMonthlyInvoices: autoInvoices,
        autoSendPreDueSms: autoSms,
        autoDisconnectEnabled: autoDisconnect,
        graceDays: Number(graceDays),
        runHourUtc: Number(runHourUtc),
        preDueReminderDays: parsedLeads.length > 0 ? parsedLeads : [3, 1],
      });
      setConfig(res.config);
      setPreview(res.preview);
      onNotify(res.message);
      onRefreshMain();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save scheduler config');
    } finally {
      setSaving(false);
    }
  }

  async function handleExecute(dryRun: boolean) {
    if (!token) return;
    setRunningMode(dryRun ? 'dry' : 'live');
    try {
      const res = await billingSchedulerApi.execute(token, dryRun);
      setConfig(res.config);
      setPreview(res.preview);
      onNotify(res.run.summary);
      if (!dryRun) onRefreshMain();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Scheduler execution failed');
    } finally {
      setRunningMode(null);
    }
  }

  async function handleDispatchMushakEmails() {
    if (!token) return;
    setDispatchingEmails(true);
    try {
      const res = await opsFieldApi.dispatchMonthlyMushakEmails(token, {
        billingMonth: emailBillingMonth.trim() || undefined,
      });
      setEmailResults(res.results);
      onNotify(res.message);
      onRefreshMain();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Corporate Mushak email dispatch failed');
    } finally {
      setDispatchingEmails(false);
    }
  }

  const bdtHour = (runHourUtc + 6) % 24;

  return (
    <div className="space-y-6">
      {/* Header & Execution Controls */}
      <div className="noc-card rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
              <CalendarClock className="h-4 w-4 text-emerald-400" />
              <span>Automated Monthly Billing Cron, Pre-Due SMS &amp; Grace Auto-Suspend Scheduler</span>
            </h3>
            <p className="text-xs text-slate-400">
              Runs automatically once daily at{' '}
              <span className="font-mono font-semibold text-cyan-300">
                {String(bdtHour).padStart(2, '0')}:00 BDT ({String(runHourUtc).padStart(2, '0')}:00 UTC)
              </span>{' '}
              · Status:{' '}
              <span className={`font-mono font-semibold ${cronEnabled ? 'text-emerald-400' : 'text-amber-300'}`}>
                {cronEnabled ? 'Background Cron ACTIVE' : 'Manual Only'}
              </span>
              {config?.lastAutoRunDate && (
                <>
                  {' '}
                  · Last Auto Date: <span className="font-mono text-slate-300">{config.lastAutoRunDate}</span>
                </>
              )}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={runningMode !== null || loading}
              onClick={() => void handleExecute(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#090f1d] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/60 transition whitespace-nowrap disabled:opacity-50"
            >
              <Sparkles className="h-3.5 w-3.5 text-cyan-400" />
              <span>{runningMode === 'dry' ? 'Simulating...' : 'Run Dry-Run Preview'}</span>
            </button>
            <button
              type="button"
              disabled={runningMode !== null || loading}
              onClick={() => void handleExecute(false)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 transition whitespace-nowrap disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              <span>{runningMode === 'live' ? 'Executing Cycle...' : 'Execute Full Billing Cycle Now'}</span>
            </button>
            <button
              type="button"
              onClick={() => void loadStatus()}
              aria-label="Refresh scheduler preview"
              className="inline-flex items-center justify-center rounded-lg border border-slate-700 bg-[#090f1d] p-2 text-slate-300 hover:text-white"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        {/* 4-Column Live Impact KPI Strip */}
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-800 bg-[#090f1d] p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span>Invoices Queued</span>
              <FileText className="h-3.5 w-3.5 text-cyan-400" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-white">
              {preview?.counts.toInvoice ?? 0}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">Monthly MRC auto-bill</div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#090f1d] p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span>Pre-Due SMS</span>
              <MessageSquare className="h-3.5 w-3.5 text-amber-400" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-amber-300">
              {preview?.counts.toRemind ?? 0}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">Lead window ({leadDaysInput}d)</div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#090f1d] p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span>Grace Auto-Suspend</span>
              <PowerOff className="h-3.5 w-3.5 text-rose-400" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-rose-300">
              {preview?.counts.toSuspend ?? 0}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">MikroTik/RADIUS cutoff</div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#090f1d] p-4">
            <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span>VIP Protected</span>
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            </div>
            <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-emerald-300">
              {preview?.counts.vipProtected ?? 0}
            </div>
            <div className="mt-0.5 text-[11px] text-slate-500">Corporate postpaid SLA</div>
          </div>
        </div>

        {/* Cron Schedule Configuration Form */}
        <form onSubmit={handleSaveConfig} className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#090f1d] p-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Automated Pipeline Switches
            </div>
            <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
              <span>Enable Daily Background Cron Job (Auto-Run)</span>
              <input
                type="checkbox"
                checked={cronEnabled}
                onChange={(e) => setCronEnabled(e.target.checked)}
                className="h-4 w-4 accent-emerald-500"
              />
            </label>
            <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
              <span>Auto-Generate Monthly MRC Invoices on Billing Date</span>
              <input
                type="checkbox"
                checked={autoInvoices}
                onChange={(e) => setAutoInvoices(e.target.checked)}
                className="h-4 w-4 accent-cyan-500"
              />
            </label>
            <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
              <span>Auto-Send Pre-Due SMS Reminders (bKash/Nagad Pay Notice)</span>
              <input
                type="checkbox"
                checked={autoSms}
                onChange={(e) => setAutoSms(e.target.checked)}
                className="h-4 w-4 accent-amber-500"
              />
            </label>
            <label className="flex items-center justify-between text-xs text-slate-200 cursor-pointer">
              <span>Auto-Suspend Grace-Expired Unpaid PPPoE Lines</span>
              <input
                type="checkbox"
                checked={autoDisconnect}
                onChange={(e) => setAutoDisconnect(e.target.checked)}
                className="h-4 w-4 accent-rose-500"
              />
            </label>
          </div>

          <div className="lg:col-span-6 rounded-xl border border-slate-800 bg-[#090f1d] p-4 space-y-3">
            <div className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Timing, Grace &amp; Reminder Schedule
            </div>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-400">Grace Days</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={graceDays}
                  onChange={(e) => setGraceDays(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400">Run Hour (UTC)</label>
                <input
                  type="number"
                  min={0}
                  max={23}
                  value={runHourUtc}
                  onChange={(e) => setRunHourUtc(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-400">SMS Lead Days</label>
                <input
                  type="text"
                  value={leadDaysInput}
                  onChange={(e) => setLeadDaysInput(e.target.value)}
                  placeholder="3, 1"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>
            <div className="flex items-center justify-between pt-2">
              <span className="text-[11px] text-slate-400">
                18 UTC = 12:00 AM midnight Bangladesh Time (BDT)
              </span>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50 whitespace-nowrap"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{saving ? 'Saving...' : 'Save Cron Schedule'}</span>
              </button>
            </div>
          </div>
        </form>
      </div>

      {/* Corporate B2B Mushak 6.3 Monthly VAT Auto-Email Dispatch */}
      <div className="noc-card rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
          <div className="space-y-1">
            <h4 className="flex items-center gap-2 text-sm font-bold text-white">
              <Mail className="h-4 w-4 text-amber-400" />
              <span>Monthly Corporate Mushak 6.3 VAT Auto-Email Dispatch (বাংলা / EN)</span>
            </h4>
            <p className="text-xs text-slate-400">
              Automatically emails bilingual Mushak 6.3 tax invoices (Base MRC + 5% VAT + BIN + Circuit ID) to all active Corporate DIA / MPLS clients.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="text"
              value={emailBillingMonth}
              onChange={(e) => setEmailBillingMonth(e.target.value)}
              placeholder="e.g. December 2026"
              className="rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
            <button
              type="button"
              disabled={dispatchingEmails}
              onClick={() => void handleDispatchMushakEmails()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 transition disabled:opacity-50 whitespace-nowrap"
            >
              <Mail className="h-3.5 w-3.5" />
              <span>
                {dispatchingEmails ? 'Dispatching Emails...' : 'Auto-Email Mushak 6.3 Invoices'}
              </span>
            </button>
          </div>
        </div>

        {emailResults && emailResults.length > 0 && (
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full min-w-[640px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#070b14] text-[11px] text-slate-400">
                  <th className="px-4 py-2.5">Circuit / Corporate Client</th>
                  <th className="px-4 py-2.5">Recipient Email</th>
                  <th className="px-4 py-2.5">Invoice / Mushak #</th>
                  <th className="px-4 py-2.5 text-right">Total (Incl. 5% VAT)</th>
                  <th className="px-4 py-2.5">Delivery Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {emailResults.map((row) => (
                  <tr key={row.circuitId} className="hover:bg-slate-900/40">
                    <td className="px-4 py-2.5">
                      <div className="font-semibold text-white">{row.companyName}</div>
                      <div className="font-mono text-[11px] text-cyan-300">{row.circuitId}</div>
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-300">
                      {row.contactEmail}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-slate-300">
                      {row.invoiceNo} · {row.mushakNo}
                    </td>
                    <td className="px-4 py-2.5 text-right font-mono font-bold text-white tabular-nums">
                      ৳{row.totalBdt.toLocaleString('en-BD')}
                    </td>
                    <td className="px-4 py-2.5 font-mono text-[11px] text-emerald-300">
                      {row.status}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Upcoming Batch Target Preview Table */}
      <div className="noc-card rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h4 className="text-sm font-bold text-white">
              Live Dry-Run Queue Preview ({preview?.targets.length ?? 0} Account(s))
            </h4>
            <p className="text-xs text-slate-400">
              Exact accounts that will be invoiced, reminded via SMS, suspended, or VIP-protected on the next batch run.
            </p>
          </div>
          {preview?.evaluatedAt && (
            <span className="font-mono text-[11px] text-slate-400">
              Evaluated {new Date(preview.evaluatedAt).toLocaleTimeString()}
            </span>
          )}
        </div>

        {!preview || preview.targets.length === 0 ? (
          <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-5 text-center text-xs text-slate-400">
            All active subscribers are currently up to date — zero pending invoices, reminders, or overdue cutoffs right now.
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-slate-800">
            <table className="w-full min-w-[700px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#070b14] text-[11px] text-slate-400">
                  <th className="px-4 py-3 font-semibold">Subscriber</th>
                  <th className="px-4 py-3 font-semibold">Zone / Package</th>
                  <th className="px-4 py-3 font-semibold text-right">Due / MRC</th>
                  <th className="px-4 py-3 font-semibold">Action</th>
                  <th className="px-4 py-3 font-semibold">Rule Reason</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {preview.targets.slice(0, 25).map((t) => (
                  <tr key={`${t.subscriberId}-${t.action}`} className="hover:bg-slate-900/40">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-white">{t.fullName}</div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {t.userId} · {t.phone}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-slate-300">
                      <div>{t.zone}</div>
                      <div className="text-[11px] text-slate-500">{t.packageName}</div>
                    </td>
                    <td className="px-4 py-3 text-right font-mono tabular-nums text-white">
                      ৳{(t.dueAmount > 0 ? t.dueAmount : t.monthlyFee).toLocaleString('en-BD')}
                    </td>
                    <td className="px-4 py-3">
                      <span
                        className={`font-mono text-[11px] font-semibold ${
                          t.action === 'Grace Auto-Suspend'
                            ? 'text-rose-400'
                            : t.action === 'VIP Protected'
                              ? 'text-emerald-400'
                              : t.action === 'Generate Invoice'
                                ? 'text-cyan-300'
                                : 'text-amber-300'
                        }`}
                      >
                        {t.action}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-slate-400">{t.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Persistent Run History Audit */}
      <div className="noc-card rounded-xl p-6 space-y-4">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <Clock className="h-4 w-4 text-cyan-400" />
          <h4 className="text-sm font-bold text-white">Scheduler Execution Audit Log</h4>
        </div>

        {!config || config.runs.length === 0 ? (
          <p className="text-xs text-slate-400">No scheduler runs recorded yet. Click Dry-Run Preview or Execute Full Billing Cycle above.</p>
        ) : (
          <div className="space-y-2">
            {config.runs.slice(0, 10).map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#090f1d] px-4 py-3 text-xs"
              >
                <div className="space-y-0.5">
                  <div className="font-semibold text-slate-100">{r.summary}</div>
                  <div className="font-mono text-[11px] text-slate-500">
                    {new Date(r.executedAt).toLocaleString()} · Trigger: {r.trigger.toUpperCase()} · By {r.actorName}
                  </div>
                </div>
                <span
                  className={`font-mono text-[11px] font-semibold ${
                    r.dryRun ? 'text-cyan-300' : 'text-emerald-400'
                  }`}
                >
                  {r.dryRun ? 'DRY RUN' : 'EXECUTED'}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

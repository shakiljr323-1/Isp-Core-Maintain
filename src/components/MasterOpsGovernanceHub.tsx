import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  CalendarClock,
  CheckCircle2,
  Download,
  FileSearch,
  Plus,
  Printer,
  QrCode,
  RefreshCw,
  Save,
  ShieldAlert,
  Trash2,
} from 'lucide-react';
import {
  BillingAutomationRulesRecord,
  PortalAuditLogRecord,
  portalOpsApi,
  ThermalReceiptBrandingRecord,
} from '../api/client';

export const RECEIPT_BRANDING_STORAGE_KEY = 'fibercore_receipt_branding';

const DEFAULT_BILLING_RULES: BillingAutomationRulesRecord = {
  enabled: true,
  remind3DaysBefore: true,
  remind1DayBefore: true,
  remindOnDueDay: true,
  autoDisconnectEnabled: true,
  autoDisconnectTime: '23:55',
  skipFridays: true,
  skipPublicHolidays: true,
  holidayDates: ['2026-02-21', '2026-03-26', '2026-04-14', '2026-05-01', '2026-12-16'],
  dailyDigestEnabled: true,
  dailyDigestChannel: 'WhatsApp',
  dailyDigestRecipient: '01711-000100',
  updatedBy: 'System Default',
  updatedAt: '2026-04-19 09:00',
};

const DEFAULT_RECEIPT_BRANDING: ThermalReceiptBrandingRecord = {
  headerTitle: 'ALO COMMUNICATIONS LTD.',
  subtitle: 'Nationwide FTTx Broadband & Enterprise Fiber',
  hotline: '16715 / 09612-316715',
  addressLine: 'House 24, Road 11, Banani, Dhaka-1213',
  footerNote: 'Thank you for staying connected! Pay anytime via bKash/Nagad.',
  paperWidthMm: 80,
  showQrCode: true,
  updatedBy: 'System Default',
  updatedAt: '2026-04-19 09:00',
};

const PREVIEW_AUDIT_LOGS: PortalAuditLogRecord[] = [
  {
    id: 'aud-prev-1',
    actorName: 'Head Operations',
    actorRole: 'system',
    category: 'Governance',
    action: 'BILLING_RULES_UPDATED',
    target: 'Auto-Billing Policy',
    details: 'Enabled Skip Fridays & Bangladesh Public Holidays auto-disconnect guard',
    createdAt: '2026-04-19 09:10',
  },
  {
    id: 'aud-prev-2',
    actorName: 'Call Center Agent',
    actorRole: 'callcenter',
    category: 'Billing',
    action: 'GRACE_UNLOCK_24H',
    target: 'FC-1004',
    details: '24h temporary PPPoE unlock granted while bKash transfer clears',
    createdAt: '2026-04-19 09:42',
  },
];

function csvSafeCell(value: unknown): string {
  const raw = String(value ?? '');
  const guarded = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${guarded.replace(/"/g, '""')}"`;
}

interface MasterOpsGovernanceHubProps {
  token: string | null;
  onNotify: (msg: string) => void;
}

export const MasterOpsGovernanceHub: React.FC<MasterOpsGovernanceHubProps> = ({
  token,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<'audit' | 'billing' | 'receipt'>('audit');
  const [loading, setLoading] = useState(false);

  // Audit log state
  const [auditLogs, setAuditLogs] = useState<PortalAuditLogRecord[]>(PREVIEW_AUDIT_LOGS);
  const [auditSearch, setAuditSearch] = useState('');
  const [auditCategory, setAuditCategory] = useState<string>('ALL');

  // Billing rules state
  const [billingRules, setBillingRules] = useState<BillingAutomationRulesRecord>(DEFAULT_BILLING_RULES);
  const [newHolidayDate, setNewHolidayDate] = useState('');
  const [savingBilling, setSavingBilling] = useState(false);

  // Receipt branding state
  const [receiptBranding, setReceiptBranding] = useState<ThermalReceiptBrandingRecord>(() => {
    if (typeof window !== 'undefined') {
      try {
        const cached = window.localStorage.getItem(RECEIPT_BRANDING_STORAGE_KEY);
        if (cached) return { ...DEFAULT_RECEIPT_BRANDING, ...JSON.parse(cached) };
      } catch {
        // ignore invalid cache
      }
    }
    return DEFAULT_RECEIPT_BRANDING;
  });
  const [savingReceipt, setSavingReceipt] = useState(false);

  const loadGovernanceState = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const state = await portalOpsApi.getState(token);
      if (state.auditLogs) setAuditLogs(state.auditLogs);
      if (state.billingRules) setBillingRules(state.billingRules);
      if (state.receiptBranding) {
        setReceiptBranding(state.receiptBranding);
        try {
          window.localStorage.setItem(
            RECEIPT_BRANDING_STORAGE_KEY,
            JSON.stringify(state.receiptBranding)
          );
        } catch {
          // ignore storage failure
        }
      }
    } catch {
      // retain existing state
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadGovernanceState();
  }, [loadGovernanceState]);

  const filteredAuditLogs = useMemo(() => {
    const q = auditSearch.trim().toLowerCase();
    return auditLogs.filter((entry) => {
      if (auditCategory !== 'ALL' && entry.category !== auditCategory) return false;
      if (!q) return true;
      return (
        entry.actorName.toLowerCase().includes(q) ||
        entry.action.toLowerCase().includes(q) ||
        entry.target.toLowerCase().includes(q) ||
        entry.details.toLowerCase().includes(q) ||
        entry.category.toLowerCase().includes(q)
      );
    });
  }, [auditLogs, auditSearch, auditCategory]);

  function handleExportAuditCsv() {
    const headers = ['Timestamp', 'Category', 'Action', 'Actor', 'Role', 'Target', 'Details'];
    const lines = [
      headers.map(csvSafeCell).join(','),
      ...filteredAuditLogs.map((row) =>
        [
          row.createdAt,
          row.category,
          row.action,
          row.actorName,
          row.actorRole,
          row.target,
          row.details,
        ]
          .map(csvSafeCell)
          .join(',')
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `portal-audit-trail-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported ${filteredAuditLogs.length} audit log records to CSV.`);
  }

  function handleAddHolidayDate() {
    const d = newHolidayDate.trim();
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d)) {
      onNotify('Select a valid holiday date (YYYY-MM-DD).');
      return;
    }
    if (billingRules.holidayDates.includes(d)) {
      onNotify(`${d} is already in the public holiday calendar.`);
      return;
    }
    setBillingRules((prev) => ({
      ...prev,
      holidayDates: [...prev.holidayDates, d].sort(),
    }));
    setNewHolidayDate('');
  }

  async function handleSaveBillingRules(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onNotify('Holiday-aware auto-billing policy saved (preview mode).');
      return;
    }
    setSavingBilling(true);
    try {
      const res = await portalOpsApi.updateBillingRules(token, {
        enabled: billingRules.enabled,
        remind3DaysBefore: billingRules.remind3DaysBefore,
        remind1DayBefore: billingRules.remind1DayBefore,
        remindOnDueDay: billingRules.remindOnDueDay,
        autoDisconnectEnabled: billingRules.autoDisconnectEnabled,
        autoDisconnectTime: billingRules.autoDisconnectTime,
        skipFridays: billingRules.skipFridays,
        skipPublicHolidays: billingRules.skipPublicHolidays,
        holidayDates: billingRules.holidayDates,
        dailyDigestEnabled: billingRules.dailyDigestEnabled,
        dailyDigestChannel: billingRules.dailyDigestChannel,
        dailyDigestRecipient: billingRules.dailyDigestRecipient,
      });
      setBillingRules(res.billingRules);
      if (res.auditLogs) setAuditLogs(res.auditLogs);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save auto-billing rules');
    } finally {
      setSavingBilling(false);
    }
  }

  async function handleSaveReceiptBranding(e: React.FormEvent) {
    e.preventDefault();
    try {
      window.localStorage.setItem(RECEIPT_BRANDING_STORAGE_KEY, JSON.stringify(receiptBranding));
    } catch {
      // ignore storage errors
    }
    if (!token) {
      onNotify(
        `Saved ${receiptBranding.paperWidthMm}mm thermal receipt branding locally (preview mode).`
      );
      return;
    }
    setSavingReceipt(true);
    try {
      const res = await portalOpsApi.updateReceiptBranding(token, {
        headerTitle: receiptBranding.headerTitle,
        subtitle: receiptBranding.subtitle,
        hotline: receiptBranding.hotline,
        addressLine: receiptBranding.addressLine,
        footerNote: receiptBranding.footerNote,
        paperWidthMm: receiptBranding.paperWidthMm,
        showQrCode: receiptBranding.showQrCode,
      });
      setReceiptBranding(res.receiptBranding);
      if (res.auditLogs) setAuditLogs(res.auditLogs);
      try {
        window.localStorage.setItem(
          RECEIPT_BRANDING_STORAGE_KEY,
          JSON.stringify(res.receiptBranding)
        );
      } catch {
        // ignore storage errors
      }
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update thermal receipt branding');
    } finally {
      setSavingReceipt(false);
    }
  }

  return (
    <section className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100">
              Head Ops Governance: Audit Trail, Holiday Auto-Billing & POS Thermal Branding
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Track sensitive staff changes, prevent Friday/Holiday auto-cutoffs, and customize 80mm/58mm cash counter slips.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-700 bg-[#080d18] p-0.5 text-xs font-semibold">
            {(
              [
                { id: 'audit', label: `Audit Trail (${auditLogs.length})`, icon: FileSearch },
                { id: 'billing', label: 'Holiday Auto-Billing', icon: CalendarClock },
                { id: 'receipt', label: '80mm / 58mm POS Slip', icon: Printer },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    active ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadGovernanceState()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 whitespace-nowrap shrink-0"
            title="Refresh governance data"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* TAB 1: MASTER AUDIT TRAIL */}
      {activeTab === 'audit' && (
        <div className="mt-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
              <input
                type="text"
                value={auditSearch}
                onChange={(e) => setAuditSearch(e.target.value)}
                placeholder="Search actor, subscriber ID, action, or details..."
                className="w-full max-w-sm rounded-lg border border-slate-700 bg-[#080d18] px-3 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
              <select
                aria-label="Filter audit category"
                value={auditCategory}
                onChange={(e) => setAuditCategory(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs font-semibold text-slate-200 focus:border-cyan-500 focus:outline-none"
              >
                <option value="ALL">All Categories</option>
                <option value="Billing">Billing</option>
                <option value="Subscriber">Subscriber</option>
                <option value="Inventory">Inventory</option>
                <option value="Reseller">Reseller</option>
                <option value="Marketing">Marketing</option>
                <option value="Governance">Governance</option>
              </select>
            </div>
            <button
              type="button"
              onClick={handleExportAuditCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-950/40 px-3 py-1.5 text-xs font-bold text-cyan-300 hover:bg-cyan-900/50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV ({filteredAuditLogs.length})</span>
            </button>
          </div>

          <div className="overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#080d18] font-mono text-[11px] uppercase text-slate-400">
                  <th className="px-3 py-2">Timestamp</th>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Actor</th>
                  <th className="px-3 py-2">Action / Target</th>
                  <th className="px-3 py-2">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredAuditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                      No matching audit events found.
                    </td>
                  </tr>
                ) : (
                  filteredAuditLogs.slice(0, 25).map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-900/60">
                      <td className="px-3 py-2 font-mono text-[11px] text-slate-400 whitespace-nowrap tabular-nums">
                        {entry.createdAt}
                      </td>
                      <td className="px-3 py-2 font-mono text-[11px] font-bold text-cyan-300 whitespace-nowrap">
                        {entry.category}
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className="font-semibold text-slate-200">{entry.actorName}</span>
                        <span className="ml-1.5 font-mono text-[10px] uppercase text-slate-500">
                          ({entry.actorRole})
                        </span>
                      </td>
                      <td className="px-3 py-2 whitespace-nowrap">
                        <span className="font-mono text-[11px] font-bold text-amber-300">
                          {entry.action}
                        </span>
                        <span className="mx-1.5 text-slate-600">→</span>
                        <span className="font-mono text-[11px] text-slate-200">{entry.target}</span>
                      </td>
                      <td className="px-3 py-2 text-slate-300">{entry.details}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: HOLIDAY-AWARE AUTO-BILLING RULES */}
      {activeTab === 'billing' && (
        <form onSubmit={handleSaveBillingRules} className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Reminder & Cutoff Schedule */}
            <div className="space-y-3 rounded-lg border border-slate-800 bg-[#080d18] p-3.5">
              <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                1. Automated SMS Reminders & Disconnect Policy
              </div>

              <div className="space-y-2 text-xs">
                <label className="flex items-center justify-between gap-2 rounded-md border border-slate-800 bg-[#0d1526] px-3 py-2">
                  <span className="text-slate-200">T-3 Days Before Due Date Reminder (SMS)</span>
                  <input
                    type="checkbox"
                    checked={billingRules.remind3DaysBefore}
                    onChange={(e) =>
                      setBillingRules((p) => ({ ...p, remind3DaysBefore: e.target.checked }))
                    }
                    className="h-4 w-4 accent-cyan-500"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 rounded-md border border-slate-800 bg-[#0d1526] px-3 py-2">
                  <span className="text-slate-200">T-1 Day Final Reminder (SMS / WhatsApp)</span>
                  <input
                    type="checkbox"
                    checked={billingRules.remind1DayBefore}
                    onChange={(e) =>
                      setBillingRules((p) => ({ ...p, remind1DayBefore: e.target.checked }))
                    }
                    className="h-4 w-4 accent-cyan-500"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 rounded-md border border-slate-800 bg-[#0d1526] px-3 py-2">
                  <span className="text-slate-200">Due-Day Morning Payment Notice</span>
                  <input
                    type="checkbox"
                    checked={billingRules.remindOnDueDay}
                    onChange={(e) =>
                      setBillingRules((p) => ({ ...p, remindOnDueDay: e.target.checked }))
                    }
                    className="h-4 w-4 accent-cyan-500"
                  />
                </label>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-800 bg-[#0d1526] px-3 py-2">
                  <label className="inline-flex items-center gap-2 text-slate-200">
                    <input
                      type="checkbox"
                      checked={billingRules.autoDisconnectEnabled}
                      onChange={(e) =>
                        setBillingRules((p) => ({
                          ...p,
                          autoDisconnectEnabled: e.target.checked,
                        }))
                      }
                      className="h-4 w-4 accent-cyan-500"
                    />
                    <span>Auto-Disconnect Unpaid PPPoE At</span>
                  </label>
                  <input
                    type="time"
                    value={billingRules.autoDisconnectTime}
                    onChange={(e) =>
                      setBillingRules((p) => ({ ...p, autoDisconnectTime: e.target.value }))
                    }
                    className="rounded border border-slate-700 bg-[#080d18] px-2 py-1 font-mono text-xs text-cyan-300"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
                <label className="space-y-1 text-xs">
                  <span className="text-slate-400">Daily Collection Digest Channel</span>
                  <select
                    value={billingRules.dailyDigestChannel}
                    onChange={(e) =>
                      setBillingRules((p) => ({
                        ...p,
                        dailyDigestChannel: e.target.value as BillingAutomationRulesRecord['dailyDigestChannel'],
                      }))
                    }
                    className="w-full rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    <option value="WhatsApp">WhatsApp Business</option>
                    <option value="SMS">SMS Gateway</option>
                    <option value="Email">Email Report</option>
                  </select>
                </label>
                <label className="space-y-1 text-xs">
                  <span className="text-slate-400">Digest Recipient (Owner Phone/Email)</span>
                  <input
                    type="text"
                    value={billingRules.dailyDigestRecipient}
                    onChange={(e) =>
                      setBillingRules((p) => ({ ...p, dailyDigestRecipient: e.target.value }))
                    }
                    placeholder="01711-000100"
                    className="w-full rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 font-mono text-xs text-slate-200"
                  />
                </label>
              </div>
            </div>

            {/* Friday & Public Holiday Protection */}
            <div className="space-y-3 rounded-lg border border-slate-800 bg-[#080d18] p-3.5">
              <div className="text-xs font-bold uppercase tracking-wider text-emerald-300">
                2. Friday & Bangladesh Public Holiday Protection
              </div>

              <div className="space-y-2 text-xs">
                <label className="flex items-center justify-between gap-2 rounded-md border border-slate-800 bg-[#0d1526] px-3 py-2">
                  <div>
                    <div className="font-semibold text-slate-200">Skip Fridays (Weekly Holiday)</div>
                    <div className="text-[11px] text-slate-400">
                      Postpone automatic MikroTik disconnects scheduled on Fridays to Saturday.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={billingRules.skipFridays}
                    onChange={(e) =>
                      setBillingRules((p) => ({ ...p, skipFridays: e.target.checked }))
                    }
                    className="h-4 w-4 accent-emerald-500"
                  />
                </label>

                <label className="flex items-center justify-between gap-2 rounded-md border border-slate-800 bg-[#0d1526] px-3 py-2">
                  <div>
                    <div className="font-semibold text-slate-200">Skip Listed Public Holidays</div>
                    <div className="text-[11px] text-slate-400">
                      Never cut off customers during Eid, Pohela Boishakh, or Govt Holidays below.
                    </div>
                  </div>
                  <input
                    type="checkbox"
                    checked={billingRules.skipPublicHolidays}
                    onChange={(e) =>
                      setBillingRules((p) => ({ ...p, skipPublicHolidays: e.target.checked }))
                    }
                    className="h-4 w-4 accent-emerald-500"
                  />
                </label>
              </div>

              <div className="space-y-2 pt-1">
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={newHolidayDate}
                    onChange={(e) => setNewHolidayDate(e.target.value)}
                    className="flex-1 rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 font-mono text-xs text-slate-200"
                  />
                  <button
                    type="button"
                    onClick={handleAddHolidayDate}
                    className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-950/40 px-3 py-1.5 text-xs font-bold text-cyan-300 hover:bg-cyan-900/50 whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Add Date</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5 max-h-28 overflow-y-auto pt-1">
                  {billingRules.holidayDates.map((d) => (
                    <span
                      key={d}
                      className="inline-flex items-center gap-1.5 rounded border border-slate-700 bg-[#0d1526] px-2 py-1 font-mono text-[11px] text-slate-200"
                    >
                      <span>{d}</span>
                      <button
                        type="button"
                        onClick={() =>
                          setBillingRules((p) => ({
                            ...p,
                            holidayDates: p.holidayDates.filter((x) => x !== d),
                          }))
                        }
                        className="text-slate-400 hover:text-rose-400"
                        aria-label={`Remove holiday ${d}`}
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3">
            <span className="font-mono text-[11px] text-slate-500">
              Last updated by {billingRules.updatedBy} · {billingRules.updatedAt}
            </span>
            <button
              type="submit"
              disabled={savingBilling}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{savingBilling ? 'Saving Policy...' : 'Save Auto-Billing Policy'}</span>
            </button>
          </div>
        </form>
      )}

      {/* TAB 3: 80mm / 58mm THERMAL POS RECEIPT CUSTOMIZER */}
      {activeTab === 'receipt' && (
        <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-12">
          <form
            onSubmit={handleSaveReceiptBranding}
            className="space-y-3 rounded-lg border border-slate-800 bg-[#080d18] p-4 lg:col-span-7"
          >
            <div className="flex items-center justify-between gap-2">
              <div className="text-xs font-bold uppercase tracking-wider text-cyan-300">
                POS Thermal Slip Layout & Header Branding
              </div>
              <div className="inline-flex rounded-md border border-slate-700 bg-[#0d1526] p-0.5 font-mono text-[11px]">
                {([80, 58] as const).map((mm) => (
                  <button
                    key={mm}
                    type="button"
                    onClick={() => setReceiptBranding((p) => ({ ...p, paperWidthMm: mm }))}
                    className={`rounded px-2.5 py-1 font-bold whitespace-nowrap ${
                      receiptBranding.paperWidthMm === mm
                        ? 'bg-cyan-600 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {mm}mm Roll
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Receipt Header Title</span>
                <input
                  type="text"
                  maxLength={90}
                  value={receiptBranding.headerTitle}
                  onChange={(e) =>
                    setReceiptBranding((p) => ({ ...p, headerTitle: e.target.value }))
                  }
                  className="w-full rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-xs text-slate-200"
                />
              </label>

              <label className="space-y-1 text-xs">
                <span className="text-slate-400">Hotline / Support Line</span>
                <input
                  type="text"
                  maxLength={80}
                  value={receiptBranding.hotline}
                  onChange={(e) =>
                    setReceiptBranding((p) => ({ ...p, hotline: e.target.value }))
                  }
                  className="w-full rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 font-mono text-xs text-slate-200"
                />
              </label>
            </div>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">Subtitle / Tagline</span>
              <input
                type="text"
                maxLength={120}
                value={receiptBranding.subtitle}
                onChange={(e) =>
                  setReceiptBranding((p) => ({ ...p, subtitle: e.target.value }))
                }
                className="w-full rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-xs text-slate-200"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">Office / Billing Counter Address</span>
              <input
                type="text"
                maxLength={160}
                value={receiptBranding.addressLine}
                onChange={(e) =>
                  setReceiptBranding((p) => ({ ...p, addressLine: e.target.value }))
                }
                className="w-full rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-xs text-slate-200"
              />
            </label>

            <label className="block space-y-1 text-xs">
              <span className="text-slate-400">Footer Note / Payment Instructions</span>
              <textarea
                rows={2}
                maxLength={220}
                value={receiptBranding.footerNote}
                onChange={(e) =>
                  setReceiptBranding((p) => ({ ...p, footerNote: e.target.value }))
                }
                className="w-full rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-xs text-slate-200"
              />
            </label>

            <label className="flex items-center justify-between gap-2 rounded-md border border-slate-800 bg-[#0d1526] px-3 py-2 text-xs">
              <span className="text-slate-200">Print Verification QR Stamp on Thermal Slip</span>
              <input
                type="checkbox"
                checked={receiptBranding.showQrCode}
                onChange={(e) =>
                  setReceiptBranding((p) => ({ ...p, showQrCode: e.target.checked }))
                }
                className="h-4 w-4 accent-cyan-500"
              />
            </label>

            <div className="flex items-center justify-between gap-2 pt-2">
              <span className="font-mono text-[11px] text-slate-500">
                Applies instantly to all Billing Counter POS prints
              </span>
              <button
                type="submit"
                disabled={savingReceipt}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50 whitespace-nowrap shrink-0"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{savingReceipt ? 'Saving...' : 'Save Thermal Branding'}</span>
              </button>
            </div>
          </form>

          {/* Live Thermal Paper Preview */}
          <div className="flex flex-col items-center justify-center rounded-lg border border-slate-800 bg-[#080d18] p-4 lg:col-span-5">
            <div className="mb-2 font-mono text-[10px] uppercase tracking-wider text-slate-400">
              Live {receiptBranding.paperWidthMm}mm Thermal Slip Preview
            </div>
            <div
              className={`w-full rounded border border-slate-300 bg-white p-4 font-mono text-slate-900 shadow-lg transition-all ${
                receiptBranding.paperWidthMm === 58
                  ? 'max-w-[235px] text-[10px]'
                  : 'max-w-[305px] text-[11px]'
              }`}
            >
              <div className="border-b border-dashed border-slate-400 pb-2 text-center">
                <div className="text-xs font-bold uppercase tracking-wide text-slate-900">
                  {receiptBranding.headerTitle || 'ISP BRAND NAME'}
                </div>
                {receiptBranding.subtitle && (
                  <div className="text-[10px] text-slate-600">{receiptBranding.subtitle}</div>
                )}
                {receiptBranding.addressLine && (
                  <div className="text-[9px] text-slate-500">{receiptBranding.addressLine}</div>
                )}
                <div className="mt-0.5 text-[10px] font-semibold text-slate-800">
                  Hotline: {receiptBranding.hotline}
                </div>
              </div>

              <div className="space-y-0.5 border-b border-dashed border-slate-400 py-2 tabular-nums">
                <div className="flex justify-between">
                  <span>Receipt #:</span>
                  <span className="font-bold">TRX-88412</span>
                </div>
                <div className="flex justify-between">
                  <span>User ID:</span>
                  <span className="font-bold">FC-1001</span>
                </div>
                <div className="flex justify-between">
                  <span>Plan:</span>
                  <span>Gamer 50M</span>
                </div>
                <div className="flex justify-between font-bold">
                  <span>PAID:</span>
                  <span>BDT 1,200</span>
                </div>
              </div>

              <div className="pt-2 text-center">
                {receiptBranding.showQrCode && (
                  <div className="mx-auto mb-1.5 inline-flex flex-col items-center rounded border border-slate-300 p-1.5">
                    <QrCode className="h-10 w-10 text-slate-900" />
                    <span className="text-[8px] font-bold tracking-widest text-slate-700">
                      VERIFIED · FC-1001
                    </span>
                  </div>
                )}
                <div className="text-[9px] leading-snug text-slate-600">
                  {receiptBranding.footerNote}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

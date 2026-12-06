import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Ban,
  Building2,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Mail,
  MessageSquare,
  Phone,
  RefreshCw,
  Search,
  ShieldCheck,
  Terminal,
} from 'lucide-react';
import { masterOwnerApi } from '../api/client';
import { DemoAccessRequest, DemoServiceInterest } from '../types';

interface DemoLeadsDeskProps {
  token: string;
}

const SERVICE_OPTIONS: Array<'ALL' | DemoServiceInterest> = [
  'ALL',
  'Full Enterprise OSS/BSS Suite',
  'Custom FTTx Fiber GIS Mapping Service',
  'Standalone MAC/POP Reseller Portal',
  'Hybrid AI + Human 16xxx Cloud PBX',
  'Multi-MikroTik & Juniper Core Automation',
];

const STATUS_OPTIONS: Array<'ALL' | DemoAccessRequest['status']> = [
  'ALL',
  'Active Demo',
  'Contacted',
  'Converted',
  'Revoked',
];

function escapeCsvCell(val: unknown): string {
  const raw = String(val ?? '').replace(/\r?\n/g, ' ');
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function getExpiryState(expiresAt: string, status: DemoAccessRequest['status']): {
  label: string;
  tone: string;
} {
  if (status === 'Revoked') {
    return { label: 'Access Revoked', tone: 'text-rose-400' };
  }
  const ms = new Date(expiresAt).getTime() - Date.now();
  if (Number.isNaN(ms) || ms <= 0) {
    return { label: 'Expired (48h elapsed)', tone: 'text-slate-500' };
  }
  const hrs = Math.ceil(ms / 3600000);
  return {
    label: `${hrs}h remaining`,
    tone: hrs <= 12 ? 'text-amber-300' : 'text-emerald-400',
  };
}

export const DemoLeadsDesk: React.FC<DemoLeadsDeskProps> = ({ token }) => {
  const [requests, setRequests] = useState<DemoAccessRequest[]>([]);
  const [summary, setSummary] = useState({
    total: 0,
    activeDemos: 0,
    contacted: 0,
    converted: 0,
  });
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | DemoAccessRequest['status']>('ALL');
  const [serviceFilter, setServiceFilter] = useState<'ALL' | DemoServiceInterest>('ALL');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const loadLeads = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await masterOwnerApi.getDemoLeads(token);
      setRequests(data.requests || []);
      setSummary(
        data.summary || {
          total: (data.requests || []).length,
          activeDemos: 0,
          contacted: 0,
          converted: 0,
        }
      );
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load demo access leads.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadLeads();
  }, [loadLeads]);

  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(null), 4500);
    return () => clearTimeout(t);
  }, [notice]);

  const filteredRequests = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return requests.filter((req) => {
      if (statusFilter !== 'ALL' && req.status !== statusFilter) return false;
      if (serviceFilter !== 'ALL' && req.interestedService !== serviceFilter) return false;
      if (!q) return true;
      return (
        req.requestCode.toLowerCase().includes(q) ||
        req.fullName.toLowerCase().includes(q) ||
        req.ispCompanyName.toLowerCase().includes(q) ||
        req.email.toLowerCase().includes(q) ||
        req.phone.toLowerCase().includes(q) ||
        req.headDemoUserId.toLowerCase().includes(q) ||
        req.systemDemoUserId.toLowerCase().includes(q)
      );
    });
  }, [requests, searchQuery, statusFilter, serviceFilter]);

  function copyValue(key: string, value: string, label: string) {
    void navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    setNotice(`Copied ${label} to clipboard.`);
    setTimeout(() => setCopiedKey((prev) => (prev === key ? null : prev)), 2000);
  }

  async function handleStatusChange(
    req: DemoAccessRequest,
    nextStatus: DemoAccessRequest['status']
  ) {
    setBusyId(req.id);
    setErrorMsg(null);
    try {
      const res = await masterOwnerApi.updateDemoLead(token, req.id, { status: nextStatus });
      setRequests((prev) => prev.map((item) => (item.id === req.id ? res.request : item)));
      setNotice(res.message || `Updated ${req.requestCode} status to ${nextStatus}.`);
      void loadLeads();
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to update lead status.');
    } finally {
      setBusyId(null);
    }
  }

  function handleExportCsv() {
    const headers = [
      'Request Code',
      'Submitted At',
      'Full Name',
      'ISP / Company',
      'Mobile',
      'Official Email',
      'Interested Service',
      '/head Demo ID',
      '/system Demo ID',
      'Email Delivery Status',
      'Expires At',
      'Status',
      'Notes',
    ];
    const rows = filteredRequests.map((r) => [
      r.requestCode,
      r.createdAt,
      r.fullName,
      r.ispCompanyName,
      r.phone,
      r.email,
      r.interestedService,
      r.headDemoUserId,
      r.systemDemoUserId,
      r.emailDeliveryStatus,
      r.expiresAt,
      r.status,
      r.notes || '',
    ]);
    const csv = [headers, ...rows]
      .map((line) => line.map((cell) => escapeCsvCell(cell)).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `demo-leads-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    setNotice(`Exported ${filteredRequests.length} demo lead(s) to CSV.`);
  }

  return (
    <section className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-[0.18em] text-amber-400">
            Inbound SaaS Pipeline · Automated 48h Sandboxes
          </p>
          <h2 className="mt-1 text-lg font-bold tracking-tight text-white">
            Demo Leads &amp; Service Requests
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Every ISP prospect who requests `/head` and `/system` demo credentials from the root SaaS landing page is logged here with instant revocation and follow-up controls.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            disabled={filteredRequests.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-amber-400/50 hover:text-amber-300 disabled:opacity-40"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
          <button
            type="button"
            onClick={() => void loadLeads()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 transition hover:border-cyan-400/50 hover:text-cyan-300 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Leads</span>
          </button>
        </div>
      </div>

      {notice && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-950/35 px-4 py-3 text-xs text-emerald-100">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{notice}</span>
          </div>
          <button
            type="button"
            onClick={() => setNotice(null)}
            className="font-mono text-[11px] text-emerald-300 hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-950/35 px-4 py-3 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* 4 Tabular KPI Metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-slate-400">
            Total Demo Requests
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-white">
            {summary.total}
          </p>
          <p className="mt-1 text-xs text-slate-400">Inbound leads from `/` landing page</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-amber-400">
            Active 48h Sandboxes
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-300">
            {summary.activeDemos}
          </p>
          <p className="mt-1 text-xs text-slate-400">Live temporary `/head` &amp; `/system` sessions</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-cyan-400">
            Sales Contacted
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-cyan-300">
            {summary.contacted}
          </p>
          <p className="mt-1 text-xs text-slate-400">Qualified ISP prospects in follow-up</p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <p className="font-mono text-[11px] uppercase tracking-wider text-emerald-400">
            Converted Clients
          </p>
          <p className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-300">
            {summary.converted}
          </p>
          <p className="mt-1 text-xs text-slate-400">Closed into paid SaaS / GIS / Reseller deals</p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="flex flex-wrap items-center gap-3 rounded-xl border border-slate-800 bg-[#0d1424] p-3.5">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search by ISP name, applicant, email, phone, or DEMO code..."
            className="w-full rounded-lg border border-slate-800 bg-slate-950 py-2 pl-9 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-amber-400/60 focus:outline-none"
          />
        </div>

        <select
          value={serviceFilter}
          onChange={(e) => setServiceFilter(e.target.value as 'ALL' | DemoServiceInterest)}
          className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:border-amber-400/60 focus:outline-none"
        >
          {SERVICE_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt === 'ALL' ? 'All Services' : opt}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'ALL' | DemoAccessRequest['status'])}
          className="rounded-lg border border-slate-800 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:border-amber-400/60 focus:outline-none"
        >
          {STATUS_OPTIONS.map((opt) => (
            <option key={opt} value={opt}>
              {opt === 'ALL' ? 'All Statuses' : opt}
            </option>
          ))}
        </select>
      </div>

      {/* Leads Data Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#0d1424]">
        <table className="w-full min-w-[1060px] text-left text-xs">
          <thead className="border-b border-slate-800 bg-slate-950/70 font-mono text-[11px] uppercase tracking-wider text-slate-400">
            <tr>
              <th className="px-4 py-3">Request / Date</th>
              <th className="px-4 py-3">Prospect &amp; ISP Company</th>
              <th className="px-4 py-3">Interested Service</th>
              <th className="px-4 py-3">Issued 48h Demo IDs</th>
              <th className="px-4 py-3">Email &amp; Window</th>
              <th className="px-4 py-3">Pipeline Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {loading && requests.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                  Loading incoming demo access requests...
                </td>
              </tr>
            ) : filteredRequests.length === 0 ? (
              <tr>
                <td colSpan={7} className="px-4 py-12 text-center text-slate-400">
                  No demo access requests match the current filter. Submissions from the public SaaS landing page (`/`) will appear here automatically.
                </td>
              </tr>
            ) : (
              filteredRequests.map((req) => {
                const expiry = getExpiryState(req.expiresAt, req.status);
                const isUpdating = busyId === req.id;
                const isEmailSent = req.emailDeliveryStatus === 'Sent via Resend';
                const waText = [
                  `Hello ${req.fullName} (${req.ispCompanyName}),`,
                  `Thank you for requesting a live demo of ${req.interestedService}.`,
                  `Your 48-hour sandbox IDs are:`,
                  `- /head Portal ID: ${req.headDemoUserId}`,
                  `- /system Portal ID: ${req.systemDemoUserId}`,
                  `Let us know when you would like a guided walkthrough for your POPs, MikroTiks, and FTTx GIS mapping.`,
                ].join('\n');

                return (
                  <tr key={req.id} className="transition hover:bg-slate-900/45">
                    <td className="px-4 py-3.5 align-top">
                      <div className="font-mono font-semibold text-amber-300">
                        {req.requestCode}
                      </div>
                      <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-500">
                        {formatDateTime(req.createdAt)}
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <div className="font-semibold text-white">{req.fullName}</div>
                      <div className="mt-0.5 flex items-center gap-1.5 text-slate-300">
                        <Building2 className="h-3.5 w-3.5 shrink-0 text-amber-400/80" />
                        <span>{req.ispCompanyName}</span>
                      </div>
                      <div className="mt-1.5 space-y-0.5 font-mono text-[11px] text-slate-400">
                        <div className="flex items-center gap-1.5">
                          <Phone className="h-3 w-3 text-slate-500" />
                          <span>{req.phone}</span>
                        </div>
                        <div className="flex items-center gap-1.5">
                          <Mail className="h-3 w-3 text-slate-500" />
                          <span>{req.email}</span>
                        </div>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <div className="font-medium text-slate-100">{req.interestedService}</div>
                      {req.notes ? (
                        <p className="mt-1 max-w-[240px] text-[11px] leading-relaxed text-slate-400">
                          {req.notes}
                        </p>
                      ) : (
                        <p className="mt-1 text-[11px] text-slate-500">No extra notes submitted</p>
                      )}
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <div className="space-y-1.5 font-mono text-[11px]">
                        <button
                          type="button"
                          onClick={() =>
                            copyValue(`${req.id}-head`, req.headDemoUserId, '/head Demo ID')
                          }
                          className="flex items-center gap-1.5 text-cyan-300 hover:text-cyan-200"
                          title="Copy /head demo User ID"
                        >
                          <Terminal className="h-3 w-3 shrink-0" />
                          <span>/head: {req.headDemoUserId}</span>
                          {copiedKey === `${req.id}-head` ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3 opacity-60" />
                          )}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            copyValue(`${req.id}-sys`, req.systemDemoUserId, '/system Demo ID')
                          }
                          className="flex items-center gap-1.5 text-amber-300 hover:text-amber-200"
                          title="Copy /system demo User ID"
                        >
                          <ShieldCheck className="h-3 w-3 shrink-0" />
                          <span>/system: {req.systemDemoUserId}</span>
                          {copiedKey === `${req.id}-sys` ? (
                            <Check className="h-3 w-3 text-emerald-400" />
                          ) : (
                            <Copy className="h-3 w-3 opacity-60" />
                          )}
                        </button>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <div className="flex items-center gap-1.5 text-[11px] font-medium">
                        <Mail
                          className={`h-3.5 w-3.5 ${
                            isEmailSent ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        />
                        <span className={isEmailSent ? 'text-emerald-300' : 'text-slate-300'}>
                          {isEmailSent ? 'Email Delivered (Resend)' : 'Instant Sandbox Issued'}
                        </span>
                      </div>
                      <div
                        className={`mt-1 flex items-center gap-1.5 font-mono text-[11px] tabular-nums ${expiry.tone}`}
                      >
                        <Clock className="h-3 w-3" />
                        <span>{expiry.label}</span>
                      </div>
                    </td>

                    <td className="px-4 py-3.5 align-top">
                      <select
                        value={req.status}
                        disabled={isUpdating}
                        onChange={(e) =>
                          void handleStatusChange(
                            req,
                            e.target.value as DemoAccessRequest['status']
                          )
                        }
                        className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-medium text-slate-100 focus:border-amber-400/60 focus:outline-none disabled:opacity-50"
                      >
                        <option value="Active Demo">Active Demo</option>
                        <option value="Contacted">Contacted</option>
                        <option value="Converted">Converted</option>
                        <option value="Revoked">Revoked</option>
                      </select>
                    </td>

                    <td className="px-4 py-3.5 align-top text-right">
                      <div className="inline-flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() =>
                            copyValue(
                              `${req.id}-wa`,
                              waText,
                              `WhatsApp follow-up for ${req.ispCompanyName}`
                            )
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-[11px] font-medium text-slate-200 hover:border-emerald-400/50 hover:text-emerald-300"
                          title="Copy WhatsApp follow-up message"
                        >
                          {copiedKey === `${req.id}-wa` ? (
                            <Check className="h-3.5 w-3.5 text-emerald-400" />
                          ) : (
                            <MessageSquare className="h-3.5 w-3.5" />
                          )}
                          <span>WhatsApp</span>
                        </button>
                        {req.status !== 'Revoked' && (
                          <button
                            type="button"
                            disabled={isUpdating}
                            onClick={() => void handleStatusChange(req, 'Revoked')}
                            className="inline-flex items-center gap-1 rounded-lg border border-rose-500/35 bg-rose-950/30 px-2.5 py-1.5 text-[11px] font-medium text-rose-300 hover:bg-rose-950/60 disabled:opacity-50"
                            title="Revoke temporary demo credentials immediately"
                          >
                            <Ban className="h-3.5 w-3.5" />
                            <span>Revoke</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
};

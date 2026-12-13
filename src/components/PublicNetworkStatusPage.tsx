import React, { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  CalendarClock,
  Check,
  CheckCircle2,
  Copy,
  Globe,
  PlusCircle,
  RefreshCw,
  Server,
  ShieldCheck,
  Wrench,
} from 'lucide-react';
import { ispApi } from '../api/client';
import { PopStation, PortalRole, PublicNetworkStatusPayload, ScheduledMaintenanceWindow } from '../types';

interface PublicNetworkStatusPageProps {
  standalone?: boolean;
  token?: string;
  activeRole?: PortalRole;
  popStations?: PopStation[];
  onBackToLogin?: () => void;
  onNotify?: (msg: string) => void;
}

export const PublicNetworkStatusPage: React.FC<PublicNetworkStatusPageProps> = ({
  standalone = false,
  token = '',
  activeRole,
  popStations = [],
  onBackToLogin,
  onNotify,
}) => {
  const [statusData, setStatusData] = useState<PublicNetworkStatusPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [copiedLink, setCopiedLink] = useState(false);

  // NOC/Admin maintenance publisher state
  const [showPublishForm, setShowPublishForm] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [popId, setPopId] = useState(popStations[0]?.id || 'pop-mirpur-01');
  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<ScheduledMaintenanceWindow['category']>('Core Fiber Splicing');
  const [impactLevel, setImpactLevel] =
    useState<ScheduledMaintenanceWindow['impactLevel']>('Brief Disconnect (5-15m)');
  const [publicNote, setPublicNote] = useState('');

  const canPublish = !standalone && Boolean(token) && (activeRole === 'system' || activeRole === 'admin' || activeRole === 'noc');

  const fetchStatus = useCallback(async () => {
    setLoading(true);
    try {
      const data = await ispApi.getPublicNetworkStatus();
      setStatusData(data);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to load public network status.');
    } finally {
      setLoading(false);
    }
  }, [onNotify]);

  useEffect(() => {
    void fetchStatus();
  }, [fetchStatus]);

  useEffect(() => {
    if (popStations.length > 0 && !popStations.some((p) => p.id === popId)) {
      setPopId(popStations[0].id);
    }
  }, [popStations, popId]);

  async function handlePublishMaintenance(e: React.FormEvent) {
    e.preventDefault();
    if (!token || !title.trim() || !publicNote.trim()) return;
    setSubmitting(true);
    try {
      const start = new Date(Date.now() + 4 * 3600000).toISOString();
      const end = new Date(Date.now() + 6 * 3600000).toISOString();
      const res = await ispApi.createScheduledMaintenance(token, {
        popId,
        title: title.trim(),
        category,
        impactLevel,
        scheduledStart: start,
        scheduledEnd: end,
        publicNote: publicNote.trim(),
      });
      onNotify?.(res.message);
      setTitle('');
      setPublicNote('');
      setShowPublishForm(false);
      await fetchStatus();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to publish maintenance window.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleUpdateMaintStatus(id: string, nextStatus: ScheduledMaintenanceWindow['status']) {
    if (!token) return;
    try {
      const res = await ispApi.updateScheduledMaintenanceStatus(token, id, nextStatus);
      onNotify?.(res.message);
      await fetchStatus();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to update maintenance status.');
    }
  }

  async function handleCopyStatusUrl() {
    const url = `${window.location.origin}/status`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
      onNotify?.(`Copied public status link: ${url}`);
    } catch {
      onNotify?.(`Public Status URL: ${url}`);
    }
  }

  const overallTone =
    statusData?.overallStatus === 'All Systems Operational'
      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
      : statusData?.overallStatus === 'Scheduled Maintenance Active'
        ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-200'
        : 'border-amber-500/40 bg-amber-500/10 text-amber-200';

  const body = (
    <div className="space-y-6">
      {/* Top Status Banner */}
      <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-cyan-400">
              <Globe className="h-3.5 w-3.5" />
              <span>Public Zero-Login National ISP Status Portal</span>
            </div>
            <h1 className="mt-1 font-display text-2xl font-bold text-slate-100">
              {statusData?.companyName || 'Alo Communications'} — Live Network Status
            </h1>
            <p className="mt-1 text-xs text-slate-400">
              Real-time POP availability, major fiber cut transparency, and scheduled night-time splicing notices.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {standalone && onBackToLogin && (
              <button
                type="button"
                onClick={onBackToLogin}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Portal Login</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void handleCopyStatusUrl()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50"
            >
              {copiedLink ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedLink ? 'Copied /status' : 'Share /status URL'}</span>
            </button>
            {canPublish && (
              <button
                type="button"
                onClick={() => setShowPublishForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
              >
                <PlusCircle className="h-3.5 w-3.5" />
                <span>Schedule Maintenance</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => void fetchStatus()}
              disabled={loading}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Overall Health Bar */}
        {statusData && (
          <div className={`mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4 ${overallTone}`}>
            <div className="flex items-center gap-2.5">
              {statusData.overallStatus === 'All Systems Operational' ? (
                <CheckCircle2 className="h-5 w-5 shrink-0" />
              ) : (
                <AlertTriangle className="h-5 w-5 shrink-0" />
              )}
              <div>
                <div className="text-sm font-bold">{statusData.overallStatus}</div>
                <div className="text-[11px] opacity-80">
                  Last checked: {new Date(statusData.updatedAt).toLocaleTimeString()} · National 30-Day Uptime:{' '}
                  <strong className="font-mono">{statusData.uptimePct30d}%</strong>
                </div>
              </div>
            </div>
            <div className="font-mono text-xs tabular-nums">
              {statusData.pops.filter((p) => p.status === 'Operational').length}/{statusData.pops.length} POPs Operational
            </div>
          </div>
        )}
      </div>

      {/* Publish Maintenance Form (NOC / Admin / Head Ops only) */}
      {canPublish && showPublishForm && (
        <form
          onSubmit={(e) => void handlePublishMaintenance(e)}
          className="noc-card rounded-xl border border-cyan-500/40 bg-[#0b1220] p-5 space-y-4"
        >
          <div className="text-sm font-bold text-cyan-200">
            Publish Public POP Maintenance Notice (Visible Immediately on /status)
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Target POP</label>
              <select
                value={popId}
                onChange={(e) => setPopId(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              >
                {popStations.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.code} · {p.name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Category</label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as ScheduledMaintenanceWindow['category'])}
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              >
                <option value="Core Fiber Splicing">Core Fiber Splicing</option>
                <option value="OLT Firmware Upgrade">OLT Firmware Upgrade</option>
                <option value="UPS / Power Test">UPS / Power Test</option>
                <option value="BGP Upstream Cutover">BGP Upstream Cutover</option>
              </select>
            </div>
            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Expected Impact</label>
              <select
                value={impactLevel}
                onChange={(e) => setImpactLevel(e.target.value as ScheduledMaintenanceWindow['impactLevel'])}
                className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              >
                <option value="Minor Latency">Minor Latency</option>
                <option value="Brief Disconnect (5-15m)">Brief Disconnect (5-15m)</option>
                <option value="Full POP Maintenance">Full POP Maintenance</option>
              </select>
            </div>
          </div>
          <input
            type="text"
            required
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Maintenance title (e.g. Mirpur-10 Feeder Core Re-Splicing 2:00 AM - 4:00 AM)"
            className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
          />
          <textarea
            rows={2}
            required
            value={publicNote}
            onChange={(e) => setPublicNote(e.target.value)}
            placeholder="Clear public explanation for subscribers..."
            className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowPublishForm(false)}
              className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
            >
              {submitting ? 'Publishing...' : 'Publish to /status'}
            </button>
          </div>
        </form>
      )}

      {/* POP Status Matrix */}
      <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5">
        <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
          <Server className="h-4 w-4 text-cyan-400" />
          <span>National POP Availability Grid</span>
        </div>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {(statusData?.pops || []).map((pop) => {
            const badgeCls =
              pop.status === 'Operational'
                ? 'bg-emerald-500/15 text-emerald-300'
                : pop.status === 'Battery Backup'
                  ? 'bg-amber-500/15 text-amber-300'
                  : pop.status === 'Maintenance'
                    ? 'bg-cyan-500/15 text-cyan-300'
                    : 'bg-rose-500/15 text-rose-300';
            return (
              <div
                key={pop.popId}
                className="rounded-xl border border-slate-800 bg-[#080d18] p-3.5 flex items-center justify-between gap-3"
              >
                <div className="min-w-0">
                  <div className="font-mono text-[10px] text-slate-500">
                    {pop.popCode} · {pop.city}
                  </div>
                  <div className="truncate text-xs font-bold text-slate-100">{pop.popName}</div>
                  <div className="mt-1 font-mono text-[10px] text-slate-400 tabular-nums">
                    Uptime {pop.uptimePct}% · BDIX ~{pop.avgBdixMs}ms
                  </div>
                </div>
                <span className={`shrink-0 rounded px-2 py-1 font-mono text-[10px] font-bold ${badgeCls}`}>
                  {pop.status}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Active Outages & Scheduled Maintenance Split */}
      <div className="grid gap-5 lg:grid-cols-2">
        <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <Activity className="h-4 w-4 text-amber-400" />
            <span>Active Fiber / POP Incident Feed</span>
          </div>
          <div className="mt-3 space-y-3">
            {!statusData || statusData.activeOutages.length === 0 ? (
              <div className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4 text-xs text-emerald-200 flex items-center gap-2">
                <ShieldCheck className="h-4 w-4" />
                <span>No active trunk fiber cuts or POP outages reported right now.</span>
              </div>
            ) : (
              statusData.activeOutages.map((o) => (
                <div key={o.id} className="rounded-xl border border-rose-500/30 bg-rose-950/20 p-3.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-rose-200">{o.popName}</span>
                    <span className="rounded bg-rose-500/20 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-300">
                      {o.cause} · {o.status}
                    </span>
                  </div>
                  <p className="mt-1.5 text-xs text-slate-300">{o.summary}</p>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <CalendarClock className="h-4 w-4 text-cyan-400" />
            <span>Scheduled Maintenance & Splicing Windows</span>
          </div>
          <div className="mt-3 space-y-3">
            {(statusData?.maintenances || []).map((m) => (
              <div key={m.id} className="rounded-xl border border-slate-800 bg-[#080d18] p-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-bold text-slate-100">{m.title}</span>
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                      m.status === 'In Progress'
                        ? 'bg-cyan-500/20 text-cyan-300'
                        : m.status === 'Completed'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {m.status}
                  </span>
                </div>
                <div className="font-mono text-[10px] text-slate-400">
                  {m.popName} · {m.category} · Impact: {m.impactLevel}
                </div>
                <p className="text-xs text-slate-300">{m.publicNote}</p>
                {canPublish && m.status !== 'Completed' && (
                  <div className="flex gap-2 pt-1.5">
                    {m.status === 'Scheduled' && (
                      <button
                        type="button"
                        onClick={() => void handleUpdateMaintStatus(m.id, 'In Progress')}
                        className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-[11px] font-semibold text-cyan-200"
                      >
                        <Wrench className="h-3 w-3" />
                        <span>Mark In Progress</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleUpdateMaintStatus(m.id, 'Completed')}
                      className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-200"
                    >
                      <CheckCircle2 className="h-3 w-3" />
                      <span>Mark Completed</span>
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );

  if (standalone) {
    return (
      <div className="portal-glass-3d-canvas min-h-screen px-4 py-8 text-slate-100 lg:px-8">
        <div className="mx-auto max-w-6xl">{body}</div>
      </div>
    );
  }

  return body;
};

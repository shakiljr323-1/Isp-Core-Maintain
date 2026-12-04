import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertOctagon,
  AlertTriangle,
  CheckCircle2,
  Clock,
  PlusCircle,
  ShieldAlert,
  UserCheck,
} from 'lucide-react';
import { ispApi } from '../api/client';
import { PortalRole, Subscriber, SupportTicket } from '../types';

export type EscalationTier = 'EXECUTIVE_120' | 'SYS_ENGR_60' | 'NOC_LEAD_30' | 'WITHIN_SLA' | 'RESOLVED';

export interface TicketEscalationInfo {
  elapsedMinutes: number;
  tier: EscalationTier;
  label: string;
  targetPortal: string;
  nextThresholdLabel: string;
}

export function computeTicketEscalation(
  ticket: SupportTicket,
  nowMs: number
): TicketEscalationInfo {
  if (ticket.status === 'Resolved') {
    return {
      elapsedMinutes: 0,
      tier: 'RESOLVED',
      label: 'Resolved',
      targetPortal: 'Closed',
      nextThresholdLabel: 'SLA Completed',
    };
  }
  const createdMs = Date.parse(ticket.createdAt);
  const elapsedMinutes = Number.isFinite(createdMs)
    ? Math.max(0, Math.floor((nowMs - createdMs) / 60000))
    : 0;

  if (elapsedMinutes >= 120) {
    return {
      elapsedMinutes,
      tier: 'EXECUTIVE_120',
      label: 'L3 · Red Executive Alert (/head)',
      targetPortal: 'Head of Operations (/head)',
      nextThresholdLabel: `Breached 120m by +${elapsedMinutes - 120}m`,
    };
  }
  if (elapsedMinutes >= 60) {
    return {
      elapsedMinutes,
      tier: 'SYS_ENGR_60',
      label: 'L2 · Escalated to System Engineer',
      targetPortal: 'System Engineer (/system-engr)',
      nextThresholdLabel: `Head alert in ${120 - elapsedMinutes}m`,
    };
  }
  if (elapsedMinutes >= 30) {
    return {
      elapsedMinutes,
      tier: 'NOC_LEAD_30',
      label: 'L1 · NOC Lead Highlight',
      targetPortal: 'NOC Lead (/noc)',
      nextThresholdLabel: `System Engr escalation in ${60 - elapsedMinutes}m`,
    };
  }
  return {
    elapsedMinutes,
    tier: 'WITHIN_SLA',
    label: 'Within 30m Response SLA',
    targetPortal: 'Assigned Engineer',
    nextThresholdLabel: `NOC Lead highlight in ${30 - elapsedMinutes}m`,
  };
}

export function formatElapsedDuration(minutes: number): string {
  const hrs = Math.floor(minutes / 60);
  const mins = minutes % 60;
  if (hrs <= 0) return `${mins}m`;
  return `${hrs}h ${String(mins).padStart(2, '0')}m`;
}

interface ExecutiveSlaAlertBannerProps {
  tickets: SupportTicket[];
  onOpenMatrix: () => void;
}

export const ExecutiveSlaAlertBanner: React.FC<ExecutiveSlaAlertBannerProps> = ({
  tickets,
  onOpenMatrix,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const executiveBreaches = useMemo(
    () =>
      tickets
        .map((ticket) => ({ ticket, info: computeTicketEscalation(ticket, nowMs) }))
        .filter((item) => item.info.tier === 'EXECUTIVE_120'),
    [tickets, nowMs]
  );

  if (executiveBreaches.length === 0) return null;

  return (
    <div className="mb-5 rounded-xl border border-rose-500/60 bg-rose-950/60 px-4 py-3.5 text-rose-100">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <AlertOctagon className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold uppercase tracking-wider text-rose-300">
                Executive SLA Breach Alert (&gt;120 Mins Unresolved)
              </span>
              <span className="font-mono text-xs font-bold text-rose-200 tabular-nums">
                · {executiveBreaches.length} Critical/Corporate Ticket{executiveBreaches.length > 1 ? 's' : ''}
              </span>
            </div>
            <p className="mt-1 text-xs text-rose-200/90">
              {executiveBreaches
                .slice(0, 2)
                .map(
                  ({ ticket, info }) =>
                    `${ticket.ticketNo} (${ticket.subscriberName} · ${ticket.priority || 'Critical'} · ${formatElapsedDuration(info.elapsedMinutes)} elapsed)`
                )
                .join('  |  ')}
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={onOpenMatrix}
          className="rounded-lg bg-rose-500 px-3.5 py-1.5 text-xs font-bold text-white transition hover:bg-rose-400"
        >
          Open Escalation Matrix
        </button>
      </div>
    </div>
  );
};

interface TicketEscalationMatrixProps {
  token: string;
  activeRole: PortalRole;
  tickets: SupportTicket[];
  subscribers: Subscriber[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export const TicketEscalationMatrix: React.FC<TicketEscalationMatrixProps> = ({
  token,
  activeRole,
  tickets,
  subscribers,
  onRefresh,
  onNotify,
}) => {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [tierFilter, setTierFilter] = useState<'ALL_OPEN' | EscalationTier>('ALL_OPEN');
  const [busyId, setBusyId] = useState<string | null>(null);

  // New Critical/Corporate Ticket form
  const [showNewForm, setShowNewForm] = useState(false);
  const [selectedUserId, setSelectedUserId] = useState(subscribers[0]?.userId || '');
  const [priority, setPriority] = useState<NonNullable<SupportTicket['priority']>>('Critical');
  const [category, setCategory] = useState<SupportTicket['category']>('LOS / Fiber Cut');
  const [message, setMessage] = useState('');
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  const enriched = useMemo(() => {
    return tickets
      .map((ticket) => ({
        ticket,
        info: computeTicketEscalation(ticket, nowMs),
      }))
      .sort((a, b) => {
        if (a.ticket.status === 'Resolved' && b.ticket.status !== 'Resolved') return 1;
        if (b.ticket.status === 'Resolved' && a.ticket.status !== 'Resolved') return -1;
        return b.info.elapsedMinutes - a.info.elapsedMinutes;
      });
  }, [tickets, nowMs]);

  const counts = useMemo(() => {
    return {
      exec120: enriched.filter((x) => x.info.tier === 'EXECUTIVE_120').length,
      sys60: enriched.filter((x) => x.info.tier === 'SYS_ENGR_60').length,
      noc30: enriched.filter((x) => x.info.tier === 'NOC_LEAD_30').length,
      within: enriched.filter((x) => x.info.tier === 'WITHIN_SLA').length,
    };
  }, [enriched]);

  const visibleRows = useMemo(() => {
    if (tierFilter === 'ALL_OPEN') {
      return enriched.filter((x) => x.ticket.status !== 'Resolved');
    }
    return enriched.filter((x) => x.info.tier === tierFilter);
  }, [enriched, tierFilter]);

  const handleAcknowledge = async (ticketId: string) => {
    setBusyId(ticketId);
    try {
      const res = await ispApi.acknowledgeTicketEscalation(token, ticketId);
      onNotify(res.message, 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to acknowledge escalation.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleResolve = async (ticketId: string) => {
    setBusyId(ticketId);
    try {
      await ispApi.updateTicketStatus(token, ticketId, 'Resolved');
      onNotify('Ticket marked Resolved and cleared from SLA escalation queue.', 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to resolve ticket.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleCreatePriorityTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedUserId || !message.trim()) {
      onNotify('Select a subscriber and describe the incident.', 'error');
      return;
    }
    setCreating(true);
    try {
      await ispApi.createTicket(token, {
        userId: selectedUserId,
        category,
        priority,
        message: message.trim(),
      });
      onNotify(`${priority} SLA ticket created with live 30m/60m/120m auto-escalation timer.`, 'success');
      setMessage('');
      setShowNewForm(false);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not create ticket.', 'error');
    } finally {
      setCreating(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-rose-400">
            SLA Auto-Escalation Matrix · 30m / 60m / 120m Policy
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            Critical & Corporate Ticket Escalation Monitor
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            30m unresolved → NOC Lead highlight · 60m → System Engineer escalation · 120m → Red Executive Alert on Head of Operations (/head).
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowNewForm((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400"
        >
          <PlusCircle className="h-4 w-4" />
          Log Critical / Corporate Ticket
        </button>
      </div>

      {/* SLA Tier Summary Strip */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <button
          type="button"
          onClick={() => setTierFilter('EXECUTIVE_120')}
          className={`rounded-xl border p-4 text-left transition ${
            tierFilter === 'EXECUTIVE_120'
              ? 'border-rose-500 bg-rose-950/40'
              : 'border-slate-800 bg-[#0d1526] hover:border-rose-500/40'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-rose-300">
            <span>L3 · Head Executive Alert</span>
            <AlertOctagon className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-rose-400 tabular-nums">
            {counts.exec120}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400">&ge; 120 mins unresolved (/head)</div>
        </button>

        <button
          type="button"
          onClick={() => setTierFilter('SYS_ENGR_60')}
          className={`rounded-xl border p-4 text-left transition ${
            tierFilter === 'SYS_ENGR_60'
              ? 'border-orange-500 bg-orange-950/30'
              : 'border-slate-800 bg-[#0d1526] hover:border-orange-500/40'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-orange-300">
            <span>L2 · System Engineer</span>
            <ShieldAlert className="h-4 w-4 text-orange-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-orange-400 tabular-nums">
            {counts.sys60}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400">60–119 mins unresolved (/system)</div>
        </button>

        <button
          type="button"
          onClick={() => setTierFilter('NOC_LEAD_30')}
          className={`rounded-xl border p-4 text-left transition ${
            tierFilter === 'NOC_LEAD_30'
              ? 'border-amber-500 bg-amber-950/30'
              : 'border-slate-800 bg-[#0d1526] hover:border-amber-500/40'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-amber-300">
            <span>L1 · NOC Lead Highlight</span>
            <AlertTriangle className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            {counts.noc30}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400">30–59 mins unresolved (/noc)</div>
        </button>

        <button
          type="button"
          onClick={() => setTierFilter('ALL_OPEN')}
          className={`rounded-xl border p-4 text-left transition ${
            tierFilter === 'ALL_OPEN'
              ? 'border-cyan-500 bg-cyan-950/30'
              : 'border-slate-800 bg-[#0d1526] hover:border-cyan-500/40'
          }`}
        >
          <div className="flex items-center justify-between text-xs text-cyan-300">
            <span>Within 30m SLA / All Open</span>
            <Clock className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {counts.within} <span className="text-sm font-normal text-slate-400">/ {counts.exec120 + counts.sys60 + counts.noc30 + counts.within} open</span>
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400">&lt; 30 mins elapsed · Click for all</div>
        </button>
      </div>

      {/* Inline Create Priority Ticket Form */}
      {showNewForm && (
        <form
          onSubmit={handleCreatePriorityTicket}
          className="rounded-xl border border-slate-800 bg-[#0d1526] p-4 space-y-3"
        >
          <div className="text-sm font-semibold text-slate-100">
            Open Critical or Corporate SLA Ticket
          </div>
          <div className="grid gap-3 md:grid-cols-3">
            <label className="block space-y-1">
              <span className="text-xs text-slate-400">Subscriber / Corporate Account</span>
              <select
                value={selectedUserId}
                onChange={(e) => setSelectedUserId(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                {subscribers.map((s) => (
                  <option key={s.id} value={s.userId}>
                    {s.userId} · {s.fullName} ({s.packageName})
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-400">Priority Class</span>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as NonNullable<SupportTicket['priority']>)}
                className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                <option value="Critical">Critical (LOS / Backbone Down)</option>
                <option value="Corporate">Corporate / Bank SLA</option>
                <option value="Standard">Standard</option>
              </select>
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-400">Fault Category</span>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as SupportTicket['category'])}
                className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                <option value="LOS / Fiber Cut">LOS / Fiber Cut</option>
                <option value="Slow Speed">Slow Speed</option>
                <option value="Line Unblock">Line Unblock</option>
                <option value="ONU Installation">ONU Installation</option>
                <option value="Router Setup">Router Setup</option>
              </select>
            </label>
          </div>
          <label className="block space-y-1">
            <span className="text-xs text-slate-400">Incident Description *</span>
            <input
              type="text"
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder="e.g. Corporate DIA primary fiber cut near Gulshan-2 TJ box, auto-failover active"
              className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-sm text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowNewForm(false)}
              className="rounded-lg border border-slate-700 px-3.5 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={creating}
              className="rounded-lg bg-cyan-500 px-4 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              {creating ? 'Creating...' : 'Create SLA Ticket'}
            </button>
          </div>
        </form>
      )}

      {/* Escalation Table */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1526]">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3 text-xs">
          <span className="font-semibold text-slate-200">
            Live Escalation Queue · Portal View: {activeRole.toUpperCase()}
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setTierFilter('ALL_OPEN')}
              className={`rounded px-2.5 py-1 ${tierFilter === 'ALL_OPEN' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Open
            </button>
            <button
              type="button"
              onClick={() => setTierFilter('RESOLVED')}
              className={`rounded px-2.5 py-1 ${tierFilter === 'RESOLVED' ? 'bg-slate-700 text-white' : 'text-slate-400 hover:text-slate-200'}`}
            >
              Resolved
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 font-mono text-[11px] uppercase text-slate-400">
                <th className="px-4 py-3">Ticket & Priority</th>
                <th className="px-4 py-3">Subscriber & Fault</th>
                <th className="px-4 py-3">Elapsed SLA</th>
                <th className="px-4 py-3">Escalation Tier</th>
                <th className="px-4 py-3">Ack / Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {visibleRows.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                    No tickets match the selected escalation tier.
                  </td>
                </tr>
              ) : (
                visibleRows.map(({ ticket, info }) => {
                  const rowBg =
                    info.tier === 'EXECUTIVE_120'
                      ? 'bg-rose-950/30'
                      : info.tier === 'SYS_ENGR_60'
                        ? 'bg-orange-950/20'
                        : info.tier === 'NOC_LEAD_30'
                          ? 'bg-amber-950/15'
                          : '';
                  const tierColor =
                    info.tier === 'EXECUTIVE_120'
                      ? 'text-rose-400'
                      : info.tier === 'SYS_ENGR_60'
                        ? 'text-orange-400'
                        : info.tier === 'NOC_LEAD_30'
                          ? 'text-amber-400'
                          : info.tier === 'RESOLVED'
                            ? 'text-emerald-400'
                            : 'text-cyan-400';

                  return (
                    <tr key={ticket.id} className={`${rowBg} hover:bg-slate-800/30`}>
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-slate-100">{ticket.ticketNo}</div>
                        <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                          {ticket.priority || 'Standard'} · {ticket.category}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-100">
                          {ticket.subscriberName}{' '}
                          <span className="font-mono text-[11px] font-normal text-cyan-300">
                            ({ticket.userId})
                          </span>
                        </div>
                        <div className="mt-0.5 max-w-md text-slate-400">{ticket.message}</div>
                      </td>
                      <td className="px-4 py-3 font-mono tabular-nums">
                        <div className={`text-sm font-bold ${tierColor}`}>
                          {ticket.status === 'Resolved'
                            ? 'Closed'
                            : formatElapsedDuration(info.elapsedMinutes)}
                        </div>
                        <div className="text-[11px] text-slate-400">{info.nextThresholdLabel}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className={`font-semibold ${tierColor}`}>{info.label}</div>
                        <div className="font-mono text-[11px] text-slate-400">
                          Owner: {ticket.assignedTo}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-slate-300">
                        <div className="font-mono text-[11px] font-semibold">{ticket.status}</div>
                        {ticket.acknowledgedBy ? (
                          <div className="text-[11px] text-emerald-400">
                            Ack: {ticket.acknowledgedBy}
                          </div>
                        ) : (
                          <div className="text-[11px] text-slate-500">Unacknowledged</div>
                        )}
                      </td>
                      <td className="px-4 py-3 text-right">
                        {ticket.status !== 'Resolved' ? (
                          <div className="inline-flex items-center gap-1.5">
                            {!ticket.acknowledgedBy && (
                              <button
                                type="button"
                                disabled={busyId === ticket.id}
                                onClick={() => handleAcknowledge(ticket.id)}
                                className="inline-flex items-center gap-1 rounded-md border border-amber-500/40 bg-amber-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-50"
                              >
                                <UserCheck className="h-3.5 w-3.5" />
                                Ack
                              </button>
                            )}
                            <button
                              type="button"
                              disabled={busyId === ticket.id}
                              onClick={() => handleResolve(ticket.id)}
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50"
                            >
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Resolve
                            </button>
                          </div>
                        ) : (
                          <span className="font-mono text-[11px] text-emerald-400">Done</span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

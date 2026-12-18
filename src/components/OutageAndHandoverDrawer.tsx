import React, { useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  ClipboardList,
  Clock,
  Megaphone,
  MessageSquare,
  Plus,
  Radio,
  RotateCcw,
  ShieldAlert,
  X,
} from 'lucide-react';
import {
  opsControlApi,
  type PopOutageBroadcastRecord,
  type ShiftHandoverNoteRecord,
} from '../api/client';
import type { PopStation, PortalRole } from '../types';

/* -------------------------------------------------------------------------- */
/*  1. LIVE GLOBAL OUTAGE BANNER (Synced across NOC, Call Center & Client)    */
/* -------------------------------------------------------------------------- */

interface GlobalOutageBroadcastBannerProps {
  role: PortalRole;
  outages: PopOutageBroadcastRecord[];
  onManageOutage?: () => void;
}

export const GlobalOutageBroadcastBanner: React.FC<GlobalOutageBroadcastBannerProps> = ({
  role,
  outages,
  onManageOutage,
}) => {
  const active = outages.filter((o) => {
    if (o.status !== 'Active') return false;
    if (role === 'client') return o.showOnClientPortal;
    if (role === 'callcenter') return o.showOnCallCenter;
    return true;
  });

  if (active.length === 0) return null;
  const primary = active[0];
  const isCritical = primary.severity === 'Critical';
  const canManage = role === 'system' || role === 'admin' || role === 'noc';

  return (
    <div
      role="alert"
      className={`no-print border-b px-4 py-2 text-xs lg:px-6 ${
        isCritical
          ? 'border-rose-500/40 bg-rose-950/60 text-rose-100'
          : 'border-amber-500/35 bg-amber-950/50 text-amber-100'
      }`}
    >
      <div className="mx-auto flex max-w-[1440px] flex-wrap items-center justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2.5">
          {isCritical ? (
            <ShieldAlert className="h-4 w-4 shrink-0 text-rose-400" />
          ) : (
            <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
          )}
          <div className="min-w-0">
            <span className="font-semibold text-white">
              {role === 'callcenter'
                ? `CALL CENTER SCRIPT · ${primary.popName}: ${primary.title}`
                : `${primary.severity} Notice · ${primary.popName}: ${primary.title}`}
            </span>
            <span className="mx-2 opacity-60" aria-hidden="true">
              —
            </span>
            <span className="opacity-95">{primary.message}</span>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0 font-mono text-[11px] tabular-nums">
          <span>ETA ~{primary.etaMinutes}m</span>
          {role !== 'client' && (
            <>
              <span className="opacity-50" aria-hidden="true">
                ·
              </span>
              <span>
                {primary.affectedCount} subs · {primary.smsQueuedCount} SMS
              </span>
            </>
          )}
          {active.length > 1 && (
            <span className="font-semibold text-amber-200">+{active.length - 1} more</span>
          )}
          {canManage && onManageOutage && (
            <button
              type="button"
              onClick={onManageOutage}
              className="rounded-md border border-white/25 bg-white/10 px-2.5 py-1 font-sans text-[11px] font-semibold text-white hover:bg-white/20 whitespace-nowrap"
            >
              Manage / Resolve
            </button>
          )}
        </div>
      </div>
    </div>
  );
};

/* -------------------------------------------------------------------------- */
/*  2. GLOBAL OUTAGE BROADCAST & SHIFT HANDOVER LOG DRAWER                    */
/* -------------------------------------------------------------------------- */

interface OutageAndHandoverDrawerProps {
  open: boolean;
  initialTab?: 'outage' | 'handover';
  onClose: () => void;
  token: string | null;
  role: PortalRole;
  popStations: PopStation[];
  outages: PopOutageBroadcastRecord[];
  handovers: ShiftHandoverNoteRecord[];
  onUpdated: (next: {
    outages?: PopOutageBroadcastRecord[];
    handovers?: ShiftHandoverNoteRecord[];
  }) => void;
  onNotify: (msg: string) => void;
  onRequireAuth: () => void;
}

const OUTAGE_PRESETS = [
  {
    label: 'Fiber Cut (Backbone)',
    severity: 'Critical' as const,
    title: 'Backbone Fiber Cut Detected',
    message:
      'Emergency fiber splicing team has been dispatched on-site. Connectivity will auto-restore shortly.',
    etaMinutes: 45,
  },
  {
    label: 'POP Power / UPS',
    severity: 'Degraded' as const,
    title: 'POP Commercial Power Outage (Generator Backup)',
    message:
      'POP is running on backup generator/UPS during grid maintenance. Minor latency fluctuations may occur.',
    etaMinutes: 60,
  },
  {
    label: 'Planned Maintenance',
    severity: 'Maintenance' as const,
    title: 'Scheduled OLT / Core Router Upgrade',
    message:
      'Core capacity upgrade window in progress for faster BDIX & international routing.',
    etaMinutes: 30,
  },
];

export const OutageAndHandoverDrawer: React.FC<OutageAndHandoverDrawerProps> = ({
  open,
  initialTab = 'outage',
  onClose,
  token,
  role,
  popStations,
  outages,
  handovers,
  onUpdated,
  onNotify,
  onRequireAuth,
}) => {
  const canBroadcast = role === 'system' || role === 'admin' || role === 'noc';
  const [tab, setTab] = useState<'outage' | 'handover'>(initialTab);

  // Outage broadcast form
  const [popId, setPopId] = useState<string>(popStations[0]?.id || 'ALL');
  const [severity, setSeverity] = useState<'Critical' | 'Degraded' | 'Maintenance'>('Critical');
  const [outageTitle, setOutageTitle] = useState('');
  const [outageMessage, setOutageMessage] = useState('');
  const [etaMinutes, setEtaMinutes] = useState('45');
  const [showOnClientPortal, setShowOnClientPortal] = useState(true);
  const [showOnCallCenter, setShowOnCallCenter] = useState(true);
  const [queueSms, setQueueSms] = useState(true);
  const [submittingOutage, setSubmittingOutage] = useState(false);
  const [resolvingId, setResolvingId] = useState<string | null>(null);

  // Shift Handover form
  const [shift, setShift] = useState<ShiftHandoverNoteRecord['shift']>('Morning (08:00-16:00)');
  const [priority, setPriority] = useState<ShiftHandoverNoteRecord['priority']>('Urgent');
  const [handoverPop, setHandoverPop] = useState<string>(
    popStations[0]?.name || 'All POPs (National)'
  );
  const [handoverTitle, setHandoverTitle] = useState('');
  const [handoverDetails, setHandoverDetails] = useState('');
  const [submittingHandover, setSubmittingHandover] = useState(false);
  const [togglingNoteId, setTogglingNoteId] = useState<string | null>(null);

  if (!open) return null;

  const activeOutagesCount = outages.filter((o) => o.status === 'Active').length;
  const openHandoversCount = handovers.filter((h) => h.status === 'Open').length;

  async function handleBroadcastOutage(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onNotify('Sign in as NOC / Admin / Master to publish a live POP outage broadcast.');
      onRequireAuth();
      return;
    }
    setSubmittingOutage(true);
    try {
      const selectedPop = popStations.find((p) => p.id === popId);
      const res = await opsControlApi.createOutage(token, {
        popId,
        popName: selectedPop ? `${selectedPop.name} (${selectedPop.code})` : 'All POPs (National)',
        zone: selectedPop?.city || 'National',
        severity,
        title: outageTitle.trim(),
        message: outageMessage.trim(),
        etaMinutes: Number(etaMinutes) || 45,
        showOnClientPortal,
        showOnCallCenter,
        queueSms,
      });
      onUpdated({ outages: res.outages });
      setOutageTitle('');
      setOutageMessage('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to publish outage broadcast.');
    } finally {
      setSubmittingOutage(false);
    }
  }

  async function handleResolveOutage(id: string, sendRestoreSms: boolean) {
    if (!token) {
      onRequireAuth();
      return;
    }
    setResolvingId(id);
    try {
      const res = await opsControlApi.resolveOutage(token, id, sendRestoreSms);
      onUpdated({ outages: res.outages });
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to resolve outage.');
    } finally {
      setResolvingId(null);
    }
  }

  async function handleAddHandover(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onNotify('Sign in to post a Shift Handover sticky note.');
      onRequireAuth();
      return;
    }
    setSubmittingHandover(true);
    try {
      const res = await opsControlApi.createHandover(token, {
        shift,
        priority,
        title: handoverTitle.trim(),
        details: handoverDetails.trim(),
        popName: handoverPop,
      });
      onUpdated({ handovers: res.handovers });
      setHandoverTitle('');
      setHandoverDetails('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save shift handover note.');
    } finally {
      setSubmittingHandover(false);
    }
  }

  async function handleToggleHandoverStatus(note: ShiftHandoverNoteRecord) {
    if (!token) {
      onRequireAuth();
      return;
    }
    setTogglingNoteId(note.id);
    try {
      const next = note.status === 'Open' ? 'Done' : 'Open';
      const res = await opsControlApi.updateHandoverStatus(token, note.id, next);
      onUpdated({ handovers: res.handovers });
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update handover status.');
    } finally {
      setTogglingNoteId(null);
    }
  }

  return (
    <div
      className="noc-drawer-backdrop fixed inset-0 z-50 flex justify-end bg-slate-950/25 backdrop-blur-[6px]"
      role="dialog"
      aria-modal="true"
      aria-label="Global Outage Broadcast and Shift Handover Hub"
      onClick={onClose}
    >
      <div
        className="glass-neu-drawer-right flex h-full w-full max-w-xl flex-col border-l border-slate-800 bg-[#0b1220] text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Megaphone className="h-4 w-4 text-amber-400" />
              <h2 className="font-display text-sm font-bold text-white">
                Outage Broadcast &amp; Shift Handover Hub
              </h2>
            </div>
            <p className="mt-0.5 text-[11px] text-slate-400">
              Sync POP outage banners across NOC, Call Center &amp; Client Portal, plus keep shift handover notes visible across teams.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close Outage and Handover Hub"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Segmented Tabs */}
        <div className="flex items-center gap-1.5 border-b border-slate-800 px-5 py-3">
          <button
            type="button"
            onClick={() => setTab('outage')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'outage'
                ? 'border-rose-500/45 bg-rose-500/15 text-rose-200'
                : 'border-transparent text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
            }`}
          >
            <Radio className="h-3.5 w-3.5" />
            <span>POP Outage Broadcast ({activeOutagesCount} Active)</span>
          </button>
          <button
            type="button"
            onClick={() => setTab('handover')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
              tab === 'handover'
                ? 'border-cyan-500/45 bg-cyan-500/15 text-cyan-200'
                : 'border-transparent text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
            }`}
          >
            <ClipboardList className="h-3.5 w-3.5" />
            <span>Shift Handover Log ({openHandoversCount} Open)</span>
          </button>
        </div>

        {/* Content */}
        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-4">
          {tab === 'outage' ? (
            <>
              {canBroadcast ? (
                <form
                  onSubmit={handleBroadcastOutage}
                  className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/65 p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-white">1-Click POP Outage Broadcast</span>
                    <div className="flex flex-wrap gap-1.5">
                      {OUTAGE_PRESETS.map((preset) => (
                        <button
                          key={preset.label}
                          type="button"
                          onClick={() => {
                            setSeverity(preset.severity);
                            setOutageTitle(preset.title);
                            setOutageMessage(preset.message);
                            setEtaMinutes(String(preset.etaMinutes));
                          }}
                          className="rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[10px] font-medium text-slate-300 hover:border-cyan-500/50 hover:text-cyan-200"
                        >
                          {preset.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div>
                      <label className="block text-[11px] text-slate-400">Affected POP</label>
                      <select
                        value={popId}
                        onChange={(e) => setPopId(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                      >
                        <option value="ALL">All POPs (National)</option>
                        {popStations.map((pop) => (
                          <option key={pop.id} value={pop.id}>
                            {pop.name} ({pop.code})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400">Severity</label>
                      <select
                        value={severity}
                        onChange={(e) => setSeverity(e.target.value as typeof severity)}
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                      >
                        <option value="Critical">Critical (Fiber Cut / LOS)</option>
                        <option value="Degraded">Degraded (Power / High Ping)</option>
                        <option value="Maintenance">Planned Maintenance</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] text-slate-400">Restore ETA (mins)</label>
                      <input
                        type="number"
                        min={5}
                        max={1440}
                        value={etaMinutes}
                        onChange={(e) => setEtaMinutes(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400">Incident Headline</label>
                    <input
                      type="text"
                      required
                      value={outageTitle}
                      onChange={(e) => setOutageTitle(e.target.value)}
                      placeholder="e.g. Mirpur Ring Backbone Fiber Cut near Section-10"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-[11px] text-slate-400">
                      Customer &amp; Call Center Notice Message
                    </label>
                    <textarea
                      required
                      rows={2}
                      value={outageMessage}
                      onChange={(e) => setOutageMessage(e.target.value)}
                      placeholder="Splicing team is on site. Auto-reconnect will restore internet shortly."
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>

                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-[11px] text-slate-300">
                    <label className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={showOnCallCenter}
                        onChange={(e) => setShowOnCallCenter(e.target.checked)}
                        className="accent-cyan-500"
                      />
                      <span>Sync to Call Center</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={showOnClientPortal}
                        onChange={(e) => setShowOnClientPortal(e.target.checked)}
                        className="accent-cyan-500"
                      />
                      <span>Show on Client Portal</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={queueSms}
                        onChange={(e) => setQueueSms(e.target.checked)}
                        className="accent-cyan-500"
                      />
                      <span>Queue SMS to Affected Subscribers</span>
                    </label>
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      disabled={submittingOutage}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                    >
                      <Megaphone className="h-3.5 w-3.5" />
                      <span>{submittingOutage ? 'Broadcasting...' : 'Publish Outage Broadcast'}</span>
                    </button>
                  </div>
                </form>
              ) : (
                <div className="rounded-lg border border-slate-800 bg-slate-950/50 px-4 py-3 text-xs text-slate-400">
                  Live POP Outage notices published by NOC appear here automatically for your team.
                </div>
              )}

              {/* Active & Historical Outages */}
              <div className="space-y-3">
                <div className="text-xs font-semibold text-slate-300">
                  Active &amp; Recent POP Outages ({outages.length})
                </div>
                {outages.length === 0 ? (
                  <div className="rounded-lg border border-slate-800 bg-slate-950/50 px-4 py-8 text-center text-xs text-slate-400">
                    <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-400" />
                    <div className="mt-2 font-semibold text-slate-200">No POP outages recorded</div>
                    <p className="mt-0.5 text-[11px] text-slate-500">
                      All POP zones are currently operating normally.
                    </p>
                  </div>
                ) : (
                  outages.map((o) => {
                    const isActive = o.status === 'Active';
                    return (
                      <div
                        key={o.id}
                        className={`rounded-lg border p-3.5 text-xs ${
                          isActive
                            ? o.severity === 'Critical'
                              ? 'border-rose-500/50 bg-rose-950/20'
                              : 'border-amber-500/45 bg-amber-950/15'
                            : 'border-slate-800 bg-slate-950/50 opacity-75'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="font-semibold text-white">
                              {o.popName} · {o.title}
                            </div>
                            <p className="mt-1 text-[11px] text-slate-300">{o.message}</p>
                          </div>
                          <span
                            className={`font-mono text-[10px] font-semibold shrink-0 ${
                              isActive ? 'text-rose-300' : 'text-emerald-400'
                            }`}
                          >
                            {o.status}
                          </span>
                        </div>

                        <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-2 font-mono text-[10px] text-slate-400 tabular-nums">
                          <span>
                            ETA {o.etaMinutes}m · {o.affectedCount} subs · {o.smsQueuedCount} SMS · By {o.createdBy}
                          </span>
                          {isActive && canBroadcast && (
                            <div className="flex items-center gap-2 font-sans">
                              <button
                                type="button"
                                disabled={resolvingId === o.id}
                                onClick={() => void handleResolveOutage(o.id, true)}
                                className="inline-flex items-center gap-1 rounded-md border border-emerald-500/45 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-50"
                              >
                                <MessageSquare className="h-3 w-3" />
                                <span>Resolve + Send Restore SMS</span>
                              </button>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </>
          ) : (
            <>
              {/* Shift Handover Sticky Note Composer */}
              <form
                onSubmit={handleAddHandover}
                className="space-y-3 rounded-xl border border-slate-800 bg-slate-950/65 p-4 text-xs"
              >
                <div className="font-semibold text-white">Post Shift Handover Sticky Note</div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <label className="block text-[11px] text-slate-400">Shift Window</label>
                    <select
                      value={shift}
                      onChange={(e) => setShift(e.target.value as typeof shift)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    >
                      <option value="Morning (08:00-16:00)">Morning (08:00-16:00)</option>
                      <option value="Evening (16:00-00:00)">Evening (16:00-00:00)</option>
                      <option value="Night (00:00-08:00)">Night (00:00-08:00)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400">Priority</label>
                    <select
                      value={priority}
                      onChange={(e) => setPriority(e.target.value as typeof priority)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    >
                      <option value="Urgent">Urgent (Action Required)</option>
                      <option value="Normal">Normal Follow-Up</option>
                      <option value="FYI">FYI / Info</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[11px] text-slate-400">POP / Scope</label>
                    <select
                      value={handoverPop}
                      onChange={(e) => setHandoverPop(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    >
                      <option value="All POPs (National)">All POPs (National)</option>
                      {popStations.map((p) => (
                        <option key={p.id} value={p.name}>
                          {p.name} ({p.code})
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400">Handover Task / Issue</label>
                  <input
                    type="text"
                    required
                    value={handoverTitle}
                    onChange={(e) => setHandoverTitle(e.target.value)}
                    placeholder="e.g. Follow up on Uttara OLT-02 PON port 4 high attenuation"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="block text-[11px] text-slate-400">Details for Next Shift</label>
                  <textarea
                    rows={2}
                    value={handoverDetails}
                    onChange={(e) => setHandoverDetails(e.target.value)}
                    placeholder="Key ticket IDs, field technician phone, or pending MikroTik change..."
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div className="flex justify-end">
                  <button
                    type="submit"
                    disabled={submittingHandover}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>{submittingHandover ? 'Saving...' : 'Add Handover Note'}</span>
                  </button>
                </div>
              </form>

              {/* Handover Notes List */}
              <div className="space-y-2.5">
                <div className="text-xs font-semibold text-slate-300">
                  Team Shift Handover Log ({openHandoversCount} Open · {handovers.length} Total)
                </div>
                {handovers.map((note) => {
                  const isDone = note.status === 'Done';
                  const priorityTone =
                    note.priority === 'Urgent'
                      ? 'text-rose-300'
                      : note.priority === 'Normal'
                        ? 'text-amber-300'
                        : 'text-cyan-300';
                  return (
                    <div
                      key={note.id}
                      className={`rounded-lg border p-3.5 text-xs transition-colors ${
                        isDone
                          ? 'border-slate-800/70 bg-slate-950/40 opacity-70'
                          : note.priority === 'Urgent'
                            ? 'border-amber-500/40 bg-amber-950/15'
                            : 'border-slate-800 bg-slate-950/70'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[10px] font-mono">
                            <span className={`font-semibold ${priorityTone}`}>{note.priority}</span>
                            <span className="text-slate-600">·</span>
                            <span className="text-slate-400">{note.shift}</span>
                            <span className="text-slate-600">·</span>
                            <span className="text-cyan-300">{note.popName}</span>
                          </div>
                          <div
                            className={`mt-1 text-xs font-semibold ${
                              isDone ? 'text-slate-400 line-through' : 'text-slate-100'
                            }`}
                          >
                            {note.title}
                          </div>
                          <p className="mt-1 text-[11px] text-slate-300 leading-relaxed">
                            {note.details}
                          </p>
                        </div>
                      </div>

                      <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/70 pt-2 text-[11px]">
                        <span className="inline-flex items-center gap-1 font-mono text-[10px] text-slate-500 tabular-nums">
                          <Clock className="h-3 w-3" />
                          <span>
                            {note.authorName} · {new Date(note.createdAt).toLocaleString()}
                          </span>
                        </span>

                        <button
                          type="button"
                          disabled={togglingNoteId === note.id}
                          onClick={() => void handleToggleHandoverStatus(note)}
                          className={`inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                            isDone
                              ? 'border-slate-700 bg-slate-900 text-slate-300 hover:text-white'
                              : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                          }`}
                        >
                          {isDone ? (
                            <>
                              <RotateCcw className="h-3 w-3" />
                              <span>Reopen</span>
                            </>
                          ) : (
                            <>
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Mark Done</span>
                            </>
                          )}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

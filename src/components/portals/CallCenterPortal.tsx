import React, { useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  CreditCard,
  Headphones,
  MessageSquare,
  PhoneCall,
  PhoneForwarded,
  PlusCircle,
  Power,
  Radio,
  RotateCw,
  Search,
  ShieldCheck,
  Ticket,
  UserPlus,
} from 'lucide-react';
import { ispApi, specializedOpsApi } from '../../api/client';
import { StaffPermission, Subscriber, SupportTicket, WorkspaceData } from '../../types';
import { CallCenterGraceAndReplyPanel } from '../CallCenterGraceAndReplyPanel';
import { ClientRequestApprovalDesk } from '../ClientRequestApprovalDesk';
import { IptspManagerPanel } from '../IptspManagerPanel';
import { OpticalMeter } from '../OpticalMeter';
import { SipCallCenterAiPanel } from '../SipCallCenterAiPanel';
import { SubscriberTelemetryAndTr069Panel } from '../SubscriberTelemetryAndTr069Panel';

interface CallCenterPortalProps {
  data: WorkspaceData;
  token: string;
  permissions: StaffPermission[];
  actorName: string;
  employeeCode: string;
  onRefresh: () => void;
  onNotify: (msg: string) => void;
  onOpenAddCustomer?: () => void;
  onPreviewMutate?: (updater: (prev: WorkspaceData) => WorkspaceData) => void;
}

export const CallCenterPortal: React.FC<CallCenterPortalProps> = ({
  data,
  token,
  permissions,
  actorName,
  employeeCode,
  onRefresh,
  onNotify,
  onOpenAddCustomer,
  onPreviewMutate,
}) => {
  const canViewOltDbm = permissions.includes('view_olt_dbm');
  const canRebootOnu = permissions.includes('reboot_onu');
  const canTogglePppoe = permissions.includes('toggle_pppoe');
  const canViewBilling = permissions.includes('view_billing');
  const canManageTickets = permissions.includes('manage_tickets');
  const canCreateCustomer = permissions.includes('create_customer');

  const subscribersList = data.subscribers || [];
  const ticketsList = data.tickets || [];

  const [activeTab, setActiveTab] = useState<'desk' | 'sip-ai' | 'iptsp-manager'>('desk');
  const [query, setQuery] = useState('');
  const [selectedUserId, setSelectedUserId] = useState<string>(subscribersList[0]?.userId || '');
  const [ticketCategory, setTicketCategory] = useState<SupportTicket['category']>('Slow Speed');
  const [ticketMessage, setTicketMessage] = useState('');
  const [autoDispatchWa, setAutoDispatchWa] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  const filteredSubs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return subscribersList.slice(0, 12);
    return subscribersList
      .filter(
        (s) =>
          s.userId.toLowerCase().includes(q) ||
          s.fullName.toLowerCase().includes(q) ||
          s.phone.toLowerCase().includes(q) ||
          s.pppoeUsername.toLowerCase().includes(q) ||
          s.onuMac.toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [subscribersList, query]);

  const selectedSub: Subscriber | undefined = useMemo(
    () =>
      subscribersList.find((s) => s.userId === selectedUserId) ||
      filteredSubs[0] ||
      subscribersList[0],
    [subscribersList, filteredSubs, selectedUserId]
  );

  const subTickets = useMemo(
    () => (selectedSub ? ticketsList.filter((t) => t.userId === selectedSub.userId) : []),
    [ticketsList, selectedSub]
  );

  const openTickets = useMemo(
    () => ticketsList.filter((t) => t.status !== 'Resolved'),
    [ticketsList]
  );

  async function handlePollLaser(sub: Subscriber) {
    if (!canViewOltDbm) return;
    if (!token) {
      onNotify(`Optical laser polled for ${sub.userId}: ${sub.onuRxDbm} dBm (preview).`);
      return;
    }
    setBusyId(`laser-${sub.id}`);
    try {
      const updated = await ispApi.pollSubscriberLaser(token, sub.id);
      onNotify(`Polled ${updated.userId}: Rx ${updated.onuRxDbm} dBm (${updated.opticalHealth}).`);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Optical poll failed');
    } finally {
      setBusyId(null);
    }
  }

  async function handleRebootOnu(sub: Subscriber) {
    if (!canRebootOnu) return;
    if (!token) {
      onNotify(`ONU reboot command queued for ${sub.onuMac} (preview).`);
      return;
    }
    setBusyId(`reboot-${sub.id}`);
    try {
      const res = await ispApi.rebootOnu(token, sub.id);
      onNotify(res.message);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'ONU reboot denied');
    } finally {
      setBusyId(null);
    }
  }

  async function handleTogglePppoe(sub: Subscriber) {
    if (!canTogglePppoe) return;
    if (!token && onPreviewMutate) {
      onPreviewMutate((prev) => ({
        ...prev,
        subscribers: (prev.subscribers || []).map((s) =>
          s.id === sub.id
            ? {
                ...s,
                status: s.status === 'Suspended' ? 'Active' : 'Suspended',
              }
            : s
        ),
      }));
      onNotify(`Toggled PPPoE for ${sub.userId} in preview.`);
      return;
    }
    setBusyId(`pppoe-${sub.id}`);
    try {
      const res = await ispApi.toggleSubscriberStatus(token, sub.id);
      onNotify(res.syncMessage);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'PPPoE action denied');
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!canManageTickets || !selectedSub || !ticketMessage.trim()) return;
    if (!token && onPreviewMutate) {
      const code = `TK-${Date.now().toString().slice(-4)}`;
      const newTk: SupportTicket = {
        id: code,
        ticketNo: code,
        userId: selectedSub.userId,
        subscriberName: selectedSub.fullName,
        category: ticketCategory,
        message: ticketMessage.trim(),
        status: 'Open',
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
        assignedTo: 'Field Team',
      };
      onPreviewMutate((prev) => ({ ...prev, tickets: [newTk, ...(prev.tickets || [])] }));
      setTicketMessage('');
      onNotify(`Logged ticket ${newTk.ticketNo} for ${selectedSub.userId} (preview).`);
      return;
    }
    setBusyId('ticket-create');
    try {
      const created = await ispApi.createTicket(token, {
        userId: selectedSub.userId,
        category: ticketCategory,
        message: ticketMessage.trim(),
      });
      if (autoDispatchWa) {
        try {
          await specializedOpsApi.dispatchWhatsappTicket(token, {
            ticketId: created.ticketNo,
            userId: selectedSub.userId,
            zoneOlt: `${selectedSub.address || selectedSub.oltId || 'Core Zone'} / PON ${selectedSub.ponPort || '1/1'}`,
            pppoeId: selectedSub.pppoeUsername,
            mobile: selectedSub.phone,
            opticalDbm: selectedSub.onuRxDbm,
            callerTranscriptBn: ticketMessage.trim(),
            source: 'Call Center Desk',
          });
          onNotify(`Ticket ${created.ticketNo} logged & dispatched to NOC WhatsApp group.`);
        } catch {
          onNotify(`Ticket ${created.ticketNo} created for ${selectedSub.userId}.`);
        }
      } else {
        onNotify(`Ticket ${created.ticketNo} created for ${selectedSub.userId}.`);
      }
      setTicketMessage('');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create ticket');
    } finally {
      setBusyId(null);
    }
  }

  async function handleResolveTicket(tk: SupportTicket) {
    if (!canManageTickets) return;
    if (!token && onPreviewMutate) {
      onPreviewMutate((prev) => ({
        ...prev,
        tickets: (prev.tickets || []).map((t) => (t.id === tk.id ? { ...t, status: 'Resolved' } : t)),
      }));
      onNotify(`Ticket ${tk.ticketNo} marked Resolved (preview).`);
      return;
    }
    setBusyId(`tk-${tk.id}`);
    try {
      await ispApi.updateTicketStatus(token, tk.id, 'Resolved');
      onNotify(`Ticket ${tk.ticketNo} marked Resolved.`);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update ticket');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="noc-card flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
        <div>
          <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
            <Headphones className="h-4 w-4" />
            <span>Call Center & Subscriber Helpdesk (/callcenter)</span>
          </div>
          <h1 className="mt-1 font-display text-xl font-bold text-slate-100">
            Agent Console — {actorName}{' '}
            <span className="ml-1 rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-xs text-cyan-300">
              {employeeCode}
            </span>
          </h1>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="font-mono text-[10px] uppercase text-slate-500">Active Grants:</span>
            {permissions.map((perm) => (
              <span
                key={perm}
                className="rounded border border-emerald-500/25 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-300"
              >
                {perm}
              </span>
            ))}
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="glass-neu-dock inline-flex rounded-xl p-1">
            <button
              type="button"
              onClick={() => setActiveTab('desk')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                activeTab === 'desk'
                  ? 'glass-neu-key-active text-cyan-200'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <Headphones className="h-3.5 w-3.5" />
              <span>Agent Helpdesk</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('sip-ai')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                activeTab === 'sip-ai'
                  ? 'glass-neu-key-active text-cyan-200'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <PhoneCall className="h-3.5 w-3.5" />
              <span>SIP Bengali AI &amp; WhatsApp Dispatch</span>
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('iptsp-manager')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap ${
                activeTab === 'iptsp-manager'
                  ? 'glass-neu-key-active text-cyan-200'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              <PhoneForwarded className="h-3.5 w-3.5" />
              <span>IPTSP / IP Call Manager</span>
            </button>
          </div>

          {canCreateCustomer && onOpenAddCustomer && (
            <button
              type="button"
              onClick={onOpenAddCustomer}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-cyan-500 whitespace-nowrap"
            >
              <UserPlus className="h-4 w-4" />
              <span>New Subscriber</span>
            </button>
          )}
        </div>
      </div>

      {activeTab === 'iptsp-manager' ? (
        <IptspManagerPanel token={token} onNotify={onNotify} />
      ) : activeTab === 'sip-ai' ? (
        <SipCallCenterAiPanel
          token={token}
          subscribers={subscribersList}
          selectedSubscriber={selectedSub}
          onNotify={onNotify}
          onRefresh={onRefresh}
        />
      ) : (
        <>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="glass-neu-3d-tile rounded-xl p-4">
          <div className="text-[11px] text-slate-400">Active Subscribers</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {subscribersList.length}
          </div>
        </div>
        <div className="glass-neu-3d-tile rounded-xl p-4">
          <div className="text-[11px] text-slate-400">Open Support Queue</div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            {openTickets.length}
          </div>
        </div>
        {canViewOltDbm && (
          <div className="glass-neu-3d-tile rounded-xl p-4">
            <div className="text-[11px] text-slate-400">LOS / Weak Laser Alerts</div>
            <div className="mt-1 font-mono text-2xl font-bold text-rose-400 tabular-nums">
              {subscribersList.filter((s) => s.opticalHealth !== 'Optimal').length}
            </div>
          </div>
        )}
        {canViewBilling && (
          <div className="glass-neu-3d-tile rounded-xl p-4">
            <div className="text-[11px] text-slate-400">Accounts With Due</div>
            <div className="mt-1 font-mono text-2xl font-bold text-cyan-400 tabular-nums">
              {subscribersList.filter((s) => s.dueAmount > 0).length}
            </div>
          </div>
        )}
      </div>

      {/* Main Split: Subscriber Finder (Left) + Diagnostics & Tickets (Right) */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
        {/* Left: Instant Caller Lookup */}
        <div className="noc-card space-y-3 rounded-2xl p-5 xl:col-span-5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <Search className="h-4 w-4 text-cyan-400" />
            <span>Caller & Subscriber Lookup</span>
          </div>
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search by Phone, FC-1001, Name, PPPoE, or ONU MAC..."
            className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
          />

          <div className="max-h-[460px] space-y-2 overflow-y-auto pr-1">
            {filteredSubs.map((sub) => {
              const active = selectedSub?.userId === sub.userId;
              return (
                <button
                  key={sub.id}
                  type="button"
                  onClick={() => setSelectedUserId(sub.userId)}
                  className={`flex w-full items-center justify-between gap-2 rounded-lg border px-3 py-2.5 text-left transition-colors ${
                    active
                      ? 'border-cyan-500/60 bg-cyan-500/15'
                      : 'border-slate-800 bg-[#080d18] hover:border-slate-700'
                  }`}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-cyan-300">{sub.userId}</span>
                      <span className="truncate text-xs font-semibold text-slate-100">
                        {sub.fullName}
                      </span>
                    </div>
                    <div className="mt-0.5 truncate font-mono text-[10px] text-slate-400">
                      {sub.phone} · {sub.address}
                    </div>
                  </div>
                  <div className="text-right font-mono text-[10px] shrink-0">
                    <div
                      className={
                        sub.status === 'Active'
                          ? 'text-emerald-400'
                          : sub.status === 'Suspended'
                            ? 'text-rose-400'
                            : 'text-amber-400'
                      }
                    >
                      {sub.status}
                    </div>
                    {canViewBilling && sub.dueAmount > 0 && (
                      <div className="text-rose-300">Due ৳{sub.dueAmount}</div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right: Selected Caller 360 Panel (Permission-Gated) */}
        <div className="space-y-4 xl:col-span-7">
          {selectedSub ? (
            <>
              <div className="noc-card rounded-2xl p-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="rounded bg-cyan-500/15 px-2 py-0.5 font-mono text-xs font-bold text-cyan-300">
                        {selectedSub.userId}
                      </span>
                      <h2 className="text-base font-bold text-slate-100">{selectedSub.fullName}</h2>
                    </div>
                    <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-slate-400">
                      <span>Phone: {selectedSub.phone}</span>
                      <span>PPPoE: {selectedSub.pppoeUsername}</span>
                      <span>Plan: {selectedSub.packageName} ({selectedSub.speedMbps} Mbps)</span>
                    </div>
                    <div className="mt-1 text-xs text-slate-400">{selectedSub.address}</div>
                  </div>

                  {/* Permission-gated action buttons */}
                  <div className="flex flex-wrap items-center gap-2">
                    {canViewOltDbm && (
                      <button
                        type="button"
                        disabled={busyId === `laser-${selectedSub.id}`}
                        onClick={() => void handlePollLaser(selectedSub)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 whitespace-nowrap"
                      >
                        <Radio className="h-3.5 w-3.5" />
                        <span>Poll dBm</span>
                      </button>
                    )}
                    {canRebootOnu && (
                      <button
                        type="button"
                        disabled={busyId === `reboot-${selectedSub.id}`}
                        onClick={() => void handleRebootOnu(selectedSub)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
                      >
                        <RotateCw className="h-3.5 w-3.5" />
                        <span>Reboot ONU</span>
                      </button>
                    )}
                    {canTogglePppoe && (
                      <button
                        type="button"
                        disabled={busyId === `pppoe-${selectedSub.id}`}
                        onClick={() => void handleTogglePppoe(selectedSub)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 whitespace-nowrap"
                      >
                        <Power className="h-3.5 w-3.5" />
                        <span>{selectedSub.status === 'Suspended' ? 'Reconnect PPPoE' : 'Suspend PPPoE'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Diagnostics Grid */}
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {canViewOltDbm && (
                    <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3.5">
                      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <Activity className="h-3.5 w-3.5 text-cyan-400" />
                        <span>Optical Fiber Health (PON {selectedSub.ponPort})</span>
                      </div>
                      <OpticalMeter
                        rxDbm={selectedSub.onuRxDbm}
                        txDbm={selectedSub.onuTxDbm}
                        oltTxDbm={selectedSub.oltTxDbm}
                        fiberDistanceKm={selectedSub.fiberDistanceKm}
                        health={selectedSub.opticalHealth}
                        compact
                      />
                      <div className="mt-2 font-mono text-[10px] text-slate-400">
                        ONU MAC: {selectedSub.onuMac} · Distance: {selectedSub.fiberDistanceKm} km
                      </div>
                    </div>
                  )}

                  {canViewBilling && (
                    <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3.5">
                      <div className="mb-2 flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                        <CreditCard className="h-3.5 w-3.5 text-emerald-400" />
                        <span>Billing & Account Standing</span>
                      </div>
                      <div className="grid grid-cols-2 gap-2 font-mono">
                        <div>
                          <div className="text-[10px] text-slate-500">Monthly Fee</div>
                          <div className="text-sm font-bold text-slate-100 tabular-nums">
                            ৳{selectedSub.monthlyFee}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">Current Due</div>
                          <div
                            className={`text-sm font-bold tabular-nums ${
                              selectedSub.dueAmount > 0 ? 'text-rose-400' : 'text-emerald-400'
                            }`}
                          >
                            ৳{selectedSub.dueAmount}
                          </div>
                        </div>
                      </div>
                      <div className="mt-2 font-mono text-[10px] text-slate-400">
                        Next Billing: {selectedSub.nextBillingDate} · Wallet: ৳{selectedSub.walletBalance}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {/* Ticket Logging & Queue (Only if manage_tickets permission granted) */}
              {canManageTickets && (
                <div className="noc-card space-y-4 rounded-2xl p-5">
                  <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                    <Ticket className="h-4 w-4 text-amber-400" />
                    <span>Log Support Ticket for {selectedSub.userId}</span>
                  </div>
                  <form onSubmit={handleCreateTicket} className="grid grid-cols-1 gap-3 sm:grid-cols-12">
                    <select
                      value={ticketCategory}
                      onChange={(e) => setTicketCategory(e.target.value as SupportTicket['category'])}
                      className="rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100 sm:col-span-4"
                    >
                      <option value="Slow Speed">Slow Speed</option>
                      <option value="LOS / Fiber Cut">LOS / Fiber Cut</option>
                      <option value="Line Unblock">Line Unblock</option>
                      <option value="Billing Query">Billing Query</option>
                      <option value="Router Setup">Router Setup</option>
                      <option value="ONU Installation">ONU Installation</option>
                    </select>
                    <input
                      type="text"
                      required
                      value={ticketMessage}
                      onChange={(e) => setTicketMessage(e.target.value)}
                      placeholder="Describe caller issue & troubleshooting notes..."
                      className="rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100 sm:col-span-6"
                    />
                    <button
                      type="submit"
                      disabled={busyId === 'ticket-create'}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-2 text-xs font-bold text-white hover:bg-cyan-500 sm:col-span-2 whitespace-nowrap"
                    >
                      <PlusCircle className="h-3.5 w-3.5" />
                      <span>Log Ticket</span>
                    </button>
                    <label className="sm:col-span-12 inline-flex items-center gap-2 text-[11px] text-emerald-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={autoDispatchWa}
                        onChange={(e) => setAutoDispatchWa(e.target.checked)}
                        className="h-3.5 w-3.5 accent-emerald-500"
                      />
                      <MessageSquare className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Auto-dispatch formatted ticket alert ([TKT-ID], Zone/OLT, PPPoE, Mobile) to NOC WhatsApp Group</span>
                    </label>
                  </form>

                  <div className="space-y-2 border-t border-slate-800 pt-3">
                    <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      Ticket History ({subTickets.length})
                    </div>
                    {subTickets.length === 0 ? (
                      <div className="text-xs text-slate-500">No tickets logged for this subscriber yet.</div>
                    ) : (
                      subTickets.map((tk) => (
                        <div
                          key={tk.id}
                          className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <span className="font-mono font-bold text-cyan-300">{tk.ticketNo}</span>
                            <span className="mx-2 text-slate-500">·</span>
                            <span className="font-semibold text-slate-200">{tk.category}</span>
                            <div className="mt-0.5 text-slate-400">{tk.message}</div>
                          </div>
                          <div className="flex items-center gap-2 shrink-0">
                            <span
                              className={`font-mono text-[10px] font-bold ${
                                tk.status === 'Resolved' ? 'text-emerald-400' : 'text-amber-400'
                              }`}
                            >
                              {tk.status}
                            </span>
                            {tk.status !== 'Resolved' && (
                              <button
                                type="button"
                                disabled={busyId === `tk-${tk.id}`}
                                onClick={() => void handleResolveTicket(tk)}
                                className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-1 text-[10px] font-bold text-emerald-300 hover:bg-emerald-500/20"
                              >
                                <CheckCircle2 className="h-3 w-3" />
                                <span>Resolve</span>
                              </button>
                            )}
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              )}

              <CallCenterGraceAndReplyPanel
                token={token}
                subscriber={selectedSub}
                brandName={data.ispProfile?.companyName}
                onRefresh={onRefresh}
                onNotify={onNotify}
              />

              <SubscriberTelemetryAndTr069Panel
                token={token || null}
                subscriber={selectedSub}
                onNotify={onNotify}
              />
            </>
          ) : (
            <div className="noc-card rounded-2xl p-8 text-center text-xs text-slate-500">
              <ShieldCheck className="mx-auto mb-2 h-6 w-6 text-slate-600" />
              Select a subscriber on the left to open their support profile.
            </div>
          )}
        </div>
      </div>

      <ClientRequestApprovalDesk
        token={token || null}
        onRefresh={onRefresh}
        onNotify={onNotify}
      />
        </>
      )}
    </div>
  );
};

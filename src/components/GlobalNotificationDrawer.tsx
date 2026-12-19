import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Bell,
  BellRing,
  Check,
  CheckCheck,
  ClipboardPlus,
  Copy,
  CreditCard,
  MapPinOff,
  Radio,
  Send,
  ShieldAlert,
  Ticket,
  X,
} from 'lucide-react';
import { opsFieldApi, type PopOutageBroadcastRecord } from '../api/client';
import type {
  ConnectionOrder,
  MikrotikRouter,
  OltDevice,
  PortalRole,
  StaffGpsOffAlert,
  Subscriber,
  SupportTicket,
} from '../types';
import {
  buildFallbackOltOptical,
  buildFallbackRouterOptical,
  evaluateOltOpticalAlert,
  evaluateRouterOpticalAlert,
  loadOpticalThresholds,
} from '../utils/opticalThresholdAlerts';
import type { EnterpriseNavKey } from './EnterpriseSidebar';

export type UnifiedAlertCategory =
  | 'all'
  | 'optical'
  | 'outage'
  | 'tickets'
  | 'billing'
  | 'orders'
  | 'gps';

export interface UnifiedNotificationItem {
  id: string;
  category: Exclude<UnifiedAlertCategory, 'all'>;
  severity: 'critical' | 'warning' | 'info';
  title: string;
  detail: string;
  timestamp: string;
  targetNav: EnterpriseNavKey;
  targetLabel: string;
  allowedRoles: PortalRole[];
}

export function buildUnifiedNotifications(params: {
  role: PortalRole;
  routers: MikrotikRouter[];
  olts: OltDevice[];
  subscribers: Subscriber[];
  tickets: SupportTicket[];
  connectionOrders: ConnectionOrder[];
  gpsOffAlerts: StaffGpsOffAlert[];
  outages: PopOutageBroadcastRecord[];
  previewUserId?: string;
}): UnifiedNotificationItem[] {
  const {
    role,
    routers,
    olts,
    subscribers,
    tickets,
    connectionOrders,
    gpsOffAlerts,
    outages,
    previewUserId,
  } = params;

  const items: UnifiedNotificationItem[] = [];
  const thresholds = loadOpticalThresholds();
  const nowIso = new Date().toISOString();

  // 1. Active POP Outage Broadcasts (visible to relevant roles & clients)
  outages
    .filter((o) => o.status === 'Active')
    .forEach((o) => {
      if (role === 'client' && !o.showOnClientPortal) return;
      if (role === 'callcenter' && !o.showOnCallCenter) return;
      items.push({
        id: `outage:${o.id}`,
        category: 'outage',
        severity: o.severity === 'Critical' ? 'critical' : 'warning',
        title: `POP Outage · ${o.popName}: ${o.title}`,
        detail: `${o.message} (ETA ~${o.etaMinutes} min · ${o.affectedCount} subscribers)`,
        timestamp: o.createdAt,
        targetNav: role === 'client' ? 'client-overview' : 'network-status',
        targetLabel: role === 'client' ? 'Client Status' : 'Live POP Status',
        allowedRoles: ['system', 'admin', 'noc', 'engineer', 'callcenter', 'reseller', 'marketing', 'client'],
      });
    });

  // 2. MikroTik SFP & OLT PON Optical Laser Degradation Alerts
  if (role === 'system' || role === 'admin' || role === 'noc' || role === 'engineer') {
    routers.forEach((rt, idx) => {
      const opt = buildFallbackRouterOptical(rt, idx, routers.length);
      const ev = evaluateRouterOpticalAlert(opt, thresholds);
      if (ev.severity !== 'nominal') {
        items.push({
          id: `opt-rt:${rt.id}:${ev.severity}`,
          category: 'optical',
          severity: ev.severity,
          title: `MikroTik SFP Alert · ${rt.name}`,
          detail: ev.reasons[0] || `SFP Rx ${opt.rxPowerDbm.toFixed(1)} dBm`,
          timestamp: rt.lastSyncedAt || nowIso,
          targetNav: 'mikrotik-router-pool',
          targetLabel: 'Router Pool',
          allowedRoles: ['system', 'admin', 'noc', 'engineer'],
        });
      }
    });

    olts.forEach((olt, idx) => {
      const oltSubs = subscribers.filter((s) => s.oltId === olt.id);
      const opt = buildFallbackOltOptical(olt, oltSubs, idx);
      const ev = evaluateOltOpticalAlert(olt, oltSubs, opt, thresholds);
      if (ev.severity !== 'nominal') {
        items.push({
          id: `opt-olt:${olt.id}:${ev.severity}`,
          category: 'optical',
          severity: ev.severity,
          title: `OLT Laser Alert · ${olt.name} (${olt.vendor})`,
          detail: ev.reasons[0] || `PON Tx +${opt.txPowerDbm.toFixed(1)} dBm`,
          timestamp: olt.lastPolledAt || nowIso,
          targetNav: 'optical',
          targetLabel: 'OLT & ONU Monitor',
          allowedRoles: ['system', 'admin', 'noc', 'engineer'],
        });
      }
    });
  }

  // 3. Field Technician GPS-Off Red Alerts (Head Ops / System Engr)
  if (role === 'system' || role === 'admin') {
    gpsOffAlerts.forEach((alert) => {
      items.push({
        id: `gps:${alert.id}`,
        category: 'gps',
        severity: 'critical',
        title: `GPS-Off Duty Alert · ${alert.employeeName}`,
        detail: `${alert.reason || 'GPS disabled during duty hours'} (${alert.employeeCode})`,
        timestamp: alert.disabledAt || nowIso,
        targetNav: 'staff-erp',
        targetLabel: 'Staff ERP',
        allowedRoles: ['system', 'admin'],
      });
    });
  }

  // 4. Open / Escalated Support Tickets
  const activeTickets = tickets.filter((t) => {
    if (t.status === 'Resolved') return false;
    if (role === 'client' && previewUserId) {
      return t.userId.toUpperCase() === previewUserId.toUpperCase();
    }
    return true;
  });
  activeTickets.slice(0, 8).forEach((t) => {
    const isHigh = t.priority === 'Critical' || t.priority === 'Corporate';
    items.push({
      id: `ticket:${t.id}`,
      category: 'tickets',
      severity: isHigh ? 'critical' : 'warning',
      title: `Ticket #${t.ticketNo || t.id.slice(-4)} · ${t.category}`,
      detail: `${t.subscriberName || t.userId} · Priority: ${t.priority || 'Standard'} · Status: ${t.status}`,
      timestamp: t.createdAt || nowIso,
      targetNav:
        role === 'client'
          ? 'client-overview'
          : role === 'callcenter'
            ? 'callcenter-desk'
            : 'tickets-all',
      targetLabel: role === 'callcenter' ? 'Call Center Desk' : 'Tickets',
      allowedRoles: ['system', 'admin', 'noc', 'engineer', 'callcenter', 'reseller', 'client'],
    });
  });

  // 5. Pending Connection / Installation Orders
  if (
    role === 'system' ||
    role === 'admin' ||
    role === 'noc' ||
    role === 'engineer' ||
    role === 'marketing'
  ) {
    connectionOrders
      .filter((o) => o.status === 'Pending Technical Setup')
      .slice(0, 6)
      .forEach((order) => {
        items.push({
          id: `order:${order.id}`,
          category: 'orders',
          severity: 'info',
          title: `Pending Install · ${order.fullName}`,
          detail: `${order.packageName} · ${order.targetPopName || order.fullAddress} · Phone: ${order.phone}`,
          timestamp: order.createdAt || nowIso,
          targetNav: 'pending-installs',
          targetLabel: 'Pending Installs',
          allowedRoles: ['system', 'admin', 'noc', 'engineer', 'marketing'],
        });
      });
  }

  // 6. Billing & Overdue Alerts
  if (
    role === 'system' ||
    role === 'admin' ||
    role === 'callcenter' ||
    role === 'reseller' ||
    role === 'client'
  ) {
    const dueSubs = subscribers.filter((s) => {
      if (s.dueAmount <= 0) return false;
      if (role === 'client' && previewUserId) {
        return s.userId.toUpperCase() === previewUserId.toUpperCase();
      }
      return true;
    });
    if (role === 'client') {
      dueSubs.slice(0, 2).forEach((sub) => {
        items.push({
          id: `due:${sub.id}`,
          category: 'billing',
          severity: sub.status === 'Suspended' ? 'critical' : 'warning',
          title: `Monthly Bill Due · BDT ${sub.dueAmount.toLocaleString()}`,
          detail: `Account ${sub.userId} (${sub.packageName}) — pay instantly via bKash/Nagad to stay online.`,
          timestamp: sub.nextBillingDate || nowIso,
          targetNav: 'client-invoices',
          targetLabel: 'Pay / Invoices',
          allowedRoles: ['client'],
        });
      });
    } else if (dueSubs.length > 0) {
      const totalDue = dueSubs.reduce((sum, s) => sum + s.dueAmount, 0);
      const suspendedCount = dueSubs.filter((s) => s.status === 'Suspended').length;
      items.push({
        id: `due-summary:${dueSubs.length}:${totalDue}`,
        category: 'billing',
        severity: suspendedCount > 0 ? 'warning' : 'info',
        title: `${dueSubs.length} Overdue Subscriber${dueSubs.length === 1 ? '' : 's'} · BDT ${totalDue.toLocaleString()}`,
        detail: `${suspendedCount} suspended for non-payment. Open Due Report or send bulk reminder SMS.`,
        timestamp: nowIso,
        targetNav: role === 'reseller' ? 'reseller-list' : 'due-report',
        targetLabel: role === 'reseller' ? 'Zone Clients' : 'Due Report',
        allowedRoles: ['system', 'admin', 'callcenter', 'reseller'],
      });
    }
  }

  // Filter strictly by role and sort Critical -> Warning -> Info
  const weight = { critical: 0, warning: 1, info: 2 };
  return items
    .filter((i) => i.allowedRoles.includes(role))
    .sort((a, b) => weight[a.severity] - weight[b.severity]);
}

interface GlobalNotificationDrawerProps {
  open: boolean;
  onClose: () => void;
  role: PortalRole;
  token?: string;
  notifications: UnifiedNotificationItem[];
  readIds: Set<string>;
  onMarkRead: (id: string) => void;
  onMarkAllRead: () => void;
  onResetRead: () => void;
  onJumpToModule: (nav: EnterpriseNavKey) => void;
  onOpenOutageHub?: () => void;
  onNotify?: (msg: string) => void;
}

const CATEGORY_TABS: Array<{ id: UnifiedAlertCategory; label: string }> = [
  { id: 'all', label: 'All' },
  { id: 'optical', label: 'Optical' },
  { id: 'outage', label: 'Outage' },
  { id: 'tickets', label: 'Tickets' },
  { id: 'billing', label: 'Billing' },
  { id: 'orders', label: 'Orders' },
  { id: 'gps', label: 'GPS' },
];

function categoryIcon(cat: Exclude<UnifiedAlertCategory, 'all'>) {
  switch (cat) {
    case 'optical':
      return Radio;
    case 'outage':
      return ShieldAlert;
    case 'tickets':
      return Ticket;
    case 'billing':
      return CreditCard;
    case 'orders':
      return ClipboardPlus;
    case 'gps':
      return MapPinOff;
  }
}

export const GlobalNotificationDrawer: React.FC<GlobalNotificationDrawerProps> = ({
  open,
  onClose,
  role,
  token,
  notifications,
  readIds,
  onMarkRead,
  onMarkAllRead,
  onResetRead,
  onJumpToModule,
  onOpenOutageHub,
  onNotify,
}) => {
  const [category, setCategory] = useState<UnifiedAlertCategory>('all');
  const [hideRead, setHideRead] = useState(false);
  const [pushPerm, setPushPerm] = useState<NotificationPermission | 'unsupported'>(() =>
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );
  const [dispatchOpen, setDispatchOpen] = useState(false);
  const [targetGroup, setTargetGroup] = useState<'field-engineers' | 'resellers' | 'all-ops'>(
    'field-engineers'
  );
  const [eventPreset, setEventPreset] = useState<
    'ONU LOS Cut' | 'New Install Assigned' | 'Reseller Wallet / Due Alert'
  >('ONU LOS Cut');
  const [dispatchMsg, setDispatchMsg] = useState(
    'PON-02 Splitter-B showing LOS drop (-32 dBm). Field Engr check TJ-04 immediately.'
  );
  const [dispatchBusy, setDispatchBusy] = useState(false);
  const [waPreview, setWaPreview] = useState<string | null>(null);
  const [copiedWa, setCopiedWa] = useState(false);

  const canDispatchFieldPush =
    role === 'system' || role === 'admin' || role === 'noc' || role === 'engineer';

  async function handleEnablePush() {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      setPushPerm('unsupported');
      onNotify?.('Browser Notification API is not available in this context.');
      return;
    }
    try {
      const perm = await Notification.requestPermission();
      setPushPerm(perm);
      if (perm === 'granted') {
        new Notification('ALOBD Ltd NOC Push Alerts Enabled', {
          body: 'You will receive real-time ONU LOS cuts, new installs & wallet alerts.',
        });
        onNotify?.('Desktop/Mobile Browser Push Alerts enabled.');
      } else {
        onNotify?.('Browser notification permission was not granted.');
      }
    } catch {
      onNotify?.('Could not request browser push permission.');
    }
  }

  async function handleDispatchAlert(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onNotify?.('Sign in first to dispatch live Field / Reseller alerts.');
      return;
    }
    setDispatchBusy(true);
    setWaPreview(null);
    try {
      const res = await opsFieldApi.dispatchPushAlert(token, {
        targetGroup,
        eventPreset,
        message: dispatchMsg.trim(),
      });
      setWaPreview(res.whatsappShareText);
      if (pushPerm === 'granted' && typeof window !== 'undefined' && 'Notification' in window) {
        new Notification(`${eventPreset} Dispatched`, {
          body: dispatchMsg.trim(),
        });
      }
      onNotify?.(res.message);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Push dispatch failed.');
    } finally {
      setDispatchBusy(false);
    }
  }

  const unreadCount = useMemo(
    () => notifications.filter((n) => !readIds.has(n.id)).length,
    [notifications, readIds]
  );

  const visibleTabs = useMemo(() => {
    const present = new Set(notifications.map((n) => n.category));
    return CATEGORY_TABS.filter((t) => t.id === 'all' || present.has(t.id));
  }, [notifications]);

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (category !== 'all' && n.category !== category) return false;
      if (hideRead && readIds.has(n.id)) return false;
      return true;
    });
  }, [notifications, category, hideRead, readIds]);

  if (!open) return null;

  return (
    <div
      className="noc-drawer-backdrop fixed inset-0 z-50 flex justify-end bg-slate-950/25 backdrop-blur-[6px]"
      role="dialog"
      aria-modal="true"
      aria-label="Global Notification and Alert Center"
      onClick={onClose}
    >
      <div
        className="glass-neu-drawer-right flex h-full w-full max-w-md flex-col border-l border-slate-800 bg-[#0b1220] text-slate-100 shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800 px-5 py-4">
          <div>
            <div className="flex items-center gap-2">
              <Bell className="h-4 w-4 text-cyan-400" />
              <h2 className="font-display text-sm font-bold text-white">
                Unified Notification &amp; Alert Center
              </h2>
            </div>
            <div className="mt-1 flex items-center gap-2 font-mono text-[11px] text-slate-400 tabular-nums">
              <span className="text-cyan-300">{unreadCount} Unread</span>
              <span aria-hidden="true">·</span>
              <span>{notifications.length} Total</span>
              <span aria-hidden="true">·</span>
              <span className="capitalize">Scope: {role}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close notifications"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Category Filter Tabs + Mark All Read */}
        <div className="space-y-2.5 border-b border-slate-800 px-5 py-3">
          <div className="flex flex-wrap items-center gap-1">
            {visibleTabs.map((tab) => {
              const count =
                tab.id === 'all'
                  ? notifications.length
                  : notifications.filter((n) => n.category === tab.id).length;
              const active = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setCategory(tab.id)}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold transition-colors ${
                    active
                      ? 'bg-cyan-500/20 text-cyan-200 border border-cyan-500/40'
                      : 'border border-transparent text-slate-400 hover:bg-slate-800/70 hover:text-slate-200'
                  }`}
                >
                  {tab.label} ({count})
                </button>
              );
            })}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
            <label className="flex cursor-pointer items-center gap-1.5 text-slate-400 hover:text-slate-200">
              <input
                type="checkbox"
                checked={hideRead}
                onChange={(e) => setHideRead(e.target.checked)}
                className="rounded border-slate-700 bg-slate-900 accent-cyan-500"
              />
              <span>Hide acknowledged</span>
            </label>

            <div className="flex items-center gap-3">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={onMarkAllRead}
                  className="inline-flex items-center gap-1 font-semibold text-cyan-300 hover:text-cyan-200"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>Mark All Read</span>
                </button>
              )}
              {readIds.size > 0 && (
                <button
                  type="button"
                  onClick={onResetRead}
                  className="text-slate-400 hover:text-slate-200"
                >
                  Reset
                </button>
              )}
            </div>
          </div>
          {/* Browser Push Opt-In & 1-Click Field/Reseller WhatsApp Dispatch */}
          {canDispatchFieldPush && (
            <div className="space-y-2 rounded-xl border border-slate-800 bg-[#070b14] p-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <button
                  type="button"
                  onClick={() => void handleEnablePush()}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold transition ${
                    pushPerm === 'granted'
                      ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border border-cyan-500/40 bg-cyan-500/10 text-cyan-200 hover:bg-cyan-500/20'
                  }`}
                >
                  <BellRing className="h-3.5 w-3.5" />
                  <span>
                    {pushPerm === 'granted'
                      ? 'Browser Push Active'
                      : pushPerm === 'unsupported'
                        ? 'Push Unavailable'
                        : 'Enable Push Alerts'}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setDispatchOpen((prev) => !prev)}
                  className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25"
                >
                  <Send className="h-3 w-3" />
                  <span>{dispatchOpen ? 'Hide Dispatch' : '1-Click WhatsApp/Push'}</span>
                </button>
              </div>

              {dispatchOpen && (
                <form onSubmit={handleDispatchAlert} className="space-y-2 border-t border-slate-800 pt-2">
                  <div className="grid grid-cols-2 gap-1.5">
                    <select
                      value={targetGroup}
                      onChange={(e) =>
                        setTargetGroup(
                          e.target.value as 'field-engineers' | 'resellers' | 'all-ops'
                        )
                      }
                      className="rounded-lg border border-slate-700 bg-[#0b1220] px-2 py-1.5 text-[11px] text-white"
                    >
                      <option value="field-engineers">Field Engineers &amp; NOC</option>
                      <option value="resellers">Reseller Partners</option>
                      <option value="all-ops">All Ops Teams</option>
                    </select>
                    <select
                      value={eventPreset}
                      onChange={(e) => {
                        const val = e.target.value as
                          | 'ONU LOS Cut'
                          | 'New Install Assigned'
                          | 'Reseller Wallet / Due Alert';
                        setEventPreset(val);
                        if (val === 'New Install Assigned') {
                          setDispatchMsg(
                            'New FTTx subscriber install assigned — check Pending Installs queue & GPS pin.'
                          );
                        } else if (val === 'Reseller Wallet / Due Alert') {
                          setDispatchMsg(
                            'Zone reseller wallet threshold low — top up via bKash/Nagad before midnight auto-cutoff.'
                          );
                        } else {
                          setDispatchMsg(
                            'PON-02 Splitter-B showing LOS drop (-32 dBm). Field Engr check TJ-04 immediately.'
                          );
                        }
                      }}
                      className="rounded-lg border border-slate-700 bg-[#0b1220] px-2 py-1.5 text-[11px] text-white"
                    >
                      <option value="ONU LOS Cut">ONU LOS Cut</option>
                      <option value="New Install Assigned">New Install Assigned</option>
                      <option value="Reseller Wallet / Due Alert">Reseller Wallet / Due</option>
                    </select>
                  </div>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      required
                      minLength={5}
                      value={dispatchMsg}
                      onChange={(e) => setDispatchMsg(e.target.value)}
                      className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#0b1220] px-2.5 py-1.5 text-[11px] text-white"
                    />
                    <button
                      type="submit"
                      disabled={dispatchBusy}
                      className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-bold text-white hover:bg-emerald-500 disabled:opacity-50 whitespace-nowrap"
                    >
                      <Send className="h-3 w-3" />
                      <span>{dispatchBusy ? 'Sending...' : 'Dispatch'}</span>
                    </button>
                  </div>
                  {waPreview && (
                    <div className="rounded-lg border border-emerald-500/35 bg-emerald-950/30 p-2 text-[11px] text-emerald-100 space-y-1">
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-emerald-300">WhatsApp Ready Text</span>
                        <button
                          type="button"
                          onClick={() => {
                            void navigator.clipboard.writeText(waPreview);
                            setCopiedWa(true);
                            setTimeout(() => setCopiedWa(false), 1800);
                          }}
                          className="inline-flex items-center gap-1 text-cyan-300 hover:text-white"
                        >
                          <Copy className="h-3 w-3" />
                          <span>{copiedWa ? 'Copied' : 'Copy'}</span>
                        </button>
                      </div>
                      <pre className="whitespace-pre-wrap font-mono text-[10px] text-slate-200">
                        {waPreview}
                      </pre>
                    </div>
                  )}
                </form>
              )}
            </div>
          )}
        </div>

        {/* Alert List */}
        <div className="flex-1 space-y-2.5 overflow-y-auto px-5 py-4">
          {filtered.length === 0 ? (
            <div className="rounded-lg border border-slate-800 bg-slate-950/60 px-4 py-10 text-center text-xs text-slate-400">
              <Check className="mx-auto h-6 w-6 text-emerald-400" />
              <div className="mt-2 font-semibold text-slate-200">All clear in this scope</div>
              <p className="mt-1 text-[11px] text-slate-500">
                No active unread alerts match your current filter.
              </p>
            </div>
          ) : (
            filtered.map((item) => {
              const Icon = categoryIcon(item.category);
              const isRead = readIds.has(item.id);
              const borderTone = isRead
                ? 'border-slate-800/70 bg-slate-950/40 opacity-75'
                : item.severity === 'critical'
                  ? 'border-rose-500/45 bg-rose-950/20'
                  : item.severity === 'warning'
                    ? 'border-amber-500/40 bg-amber-950/15'
                    : 'border-slate-800 bg-slate-950/70';

              const iconTone =
                item.severity === 'critical'
                  ? 'text-rose-400'
                  : item.severity === 'warning'
                    ? 'text-amber-400'
                    : 'text-cyan-400';

              return (
                <div
                  key={item.id}
                  className={`rounded-lg border p-3.5 transition-colors ${borderTone}`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex min-w-0 items-start gap-2.5">
                      <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${iconTone}`} />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-slate-100 leading-snug">
                          {item.title}
                        </div>
                        <p className="mt-1 text-[11px] text-slate-300 leading-relaxed">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  </div>

                  <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-slate-800/70 pt-2 text-[11px]">
                    <span className="font-mono text-[10px] text-slate-500 tabular-nums">
                      {item.severity === 'critical'
                        ? 'Critical'
                        : item.severity === 'warning'
                          ? 'Warning'
                          : 'Notice'}{' '}
                      · {new Date(item.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>

                    <div className="flex items-center gap-3">
                      {!isRead && (
                        <button
                          type="button"
                          onClick={() => onMarkRead(item.id)}
                          className="text-[11px] font-medium text-slate-400 hover:text-emerald-300"
                        >
                          Acknowledge
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          onMarkRead(item.id);
                          if (item.category === 'outage' && onOpenOutageHub && role !== 'client') {
                            onClose();
                            onOpenOutageHub();
                            return;
                          }
                          onJumpToModule(item.targetNav);
                          onClose();
                        }}
                        className="inline-flex items-center gap-1 font-semibold text-cyan-300 hover:text-cyan-200 whitespace-nowrap"
                      >
                        <span>{item.targetLabel}</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer quick link to Outage Broadcast for NOC/Admin/System */}
        {(role === 'system' || role === 'admin' || role === 'noc') && onOpenOutageHub && (
          <div className="flex items-center justify-between border-t border-slate-800 px-5 py-3 text-xs">
            <span className="flex items-center gap-1.5 text-[11px] text-slate-400">
              <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
              <span>Fiber cut or POP incident?</span>
            </span>
            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenOutageHub();
              }}
              className="rounded-lg border border-amber-500/40 bg-amber-500/15 px-3 py-1.5 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap"
            >
              Broadcast Outage
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

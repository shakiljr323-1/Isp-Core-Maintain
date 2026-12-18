import React, { useEffect, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  Activity,
  ArrowLeftRight,
  Bell,
  Box,
  CalendarClock,
  CheckCircle2,
  Copy,
  CreditCard,
  Crosshair,
  Download,
  Edit3,
  ExternalLink,
  KeyRound,
  MapPin,
  MessageSquare,
  Package,
  Plus,
  Power,
  PowerOff,
  QrCode,
  Receipt,
  RefreshCw,
  Search,
  Send,
  Server,
  ShieldCheck,
  Tags,
  Ticket,
  UserCheck,
  UserPlus,
  Users,
  Wallet,
  Wifi,
} from 'lucide-react';
import { ispApi } from '../api/client';
import {
  BillingTransaction,
  ConnectionRequest,
  ConnectionType,
  FieldAsset,
  PackagePlan,
  PopStation,
  PortalRole,
  StaffAccount,
  Subscriber,
  SupportTicket,
  TodoTask,
  WorkspaceData,
} from '../types';
import { EnterpriseNavKey } from './EnterpriseSidebar';
import { BillingAutomationReversalPanel } from './BillingAutomationReversalPanel';
import { BillingSchedulerPanel } from './BillingSchedulerPanel';
import { MiniGpsMapPicker } from './MiniGpsMapPicker';
import { SplitterBoxManager } from './SplitterBoxManager';
import { ConnectionMixChart, RevenueCollectionChart } from './TelemetryCharts';
import { DHAKA_DEFAULT_CENTER, isValidLatLng } from '../utils/geo';

interface EnterpriseModuleProps {
  nav: EnterpriseNavKey;
  token: string;
  role: PortalRole;
  actorName: string;
  data: WorkspaceData;
  onRefresh: () => void;
  onNotify: (msg: string) => void;
  onOpenNewSubscriber: () => void;
  onEditSubscriber: (sub: Subscriber) => void;
  onOpenPayBill: (userId?: string) => void;
  onOpenAdjustBill: (userId?: string) => void;
  onOpenTransfer: () => void;
  onOpenInvoice: (sub: Subscriber | null, tx?: BillingTransaction | null) => void;
  onProvisionRequest?: (req: ConnectionRequest) => void;
  onOpenAuth?: () => void;
  onLocateOnMap?: (splitterId: string) => void;
  onLocateAssetOnMap?: (assetId: string) => void;
  onCreateFieldAsset?: (payload: Omit<FieldAsset, 'id' | 'updatedAt'>) => Promise<void> | void;
  onUpdateFieldAsset?: (id: string, payload: Partial<FieldAsset>) => Promise<void> | void;
  onDeleteFieldAsset?: (id: string) => Promise<void> | void;
  onOpenTr069?: (userId: string) => void;
  onOpenTjSplice?: (asset: FieldAsset) => void;
}

const inputCls =
  'w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none';

export const EnterpriseModules: React.FC<EnterpriseModuleProps> = ({
  nav,
  token,
  role,
  actorName,
  data,
  onRefresh,
  onNotify,
  onOpenNewSubscriber,
  onEditSubscriber,
  onOpenPayBill,
  onOpenAdjustBill,
  onOpenTransfer,
  onOpenInvoice,
  onProvisionRequest,
  onOpenAuth,
  onLocateOnMap,
  onLocateAssetOnMap,
  onCreateFieldAsset,
  onUpdateFieldAsset,
  onDeleteFieldAsset,
  onOpenTr069,
  onOpenTjSplice,
}) => {
  const subscribers = data.subscribers || [];
  const routers = data.routers || [];
  const splitters = data.splitters || [];
  const olts = data.olts || [];
  const packages = data.packages || [];
  const transactions = data.transactions || [];
  const tickets = data.tickets || [];
  const staff = data.staff || [];
  const popStations = data.popStations || [];
  const radiusSessions = data.radiusSessions || [];
  const smsLogs = data.smsLogs || [];
  const todoTasks = data.todoTasks || [];
  const ticketTopics = data.ticketTopics || [];
  const connectionRequests = data.connectionRequests || [];
  const fieldAssets = data.fieldAssets || [];

  // Login Banner state
  const [bannerEnabled, setBannerEnabled] = useState(data.loginBanner?.enabled ?? true);
  const [bannerTitle, setBannerTitle] = useState(data.loginBanner?.title || '');
  const [bannerMsg, setBannerMsg] = useState(data.loginBanner?.message || '');
  const [bannerSeverity, setBannerSeverity] = useState<'info' | 'warning' | 'critical'>(
    data.loginBanner?.severity || 'info'
  );

  // Interface filter state
  const [selectedIface, setSelectedIface] = useState<string>('ALL');

  // CRM Search & Bulk Actions state
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Due' | 'Suspended'>('All');
  const [selectedSubIds, setSelectedSubIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  // Package create/edit state
  const [pkgName, setPkgName] = useState('');
  const [pkgSpeed, setPkgSpeed] = useState('60');
  const [pkgFee, setPkgFee] = useState('900');
  const [pkgType, setPkgType] = useState<ConnectionType>('PPPoE');
  const [pkgRatio, setPkgRatio] = useState('1:8');
  const [editingPkg, setEditingPkg] = useState<PackagePlan | null>(null);

  // POP create / edit state with GPS
  const [editingPop, setEditingPop] = useState<PopStation | null>(null);
  const [popCode, setPopCode] = useState('');
  const [popName, setPopName] = useState('');
  const [popZone, setPopZone] = useState('');
  const [popAddress, setPopAddress] = useState('');
  const [popUps, setPopUps] = useState('10');
  const [popStatus, setPopStatus] = useState<PopStation['status']>('Online');
  const [popLat, setPopLat] = useState(String(DHAKA_DEFAULT_CENTER.lat));
  const [popLng, setPopLng] = useState(String(DHAKA_DEFAULT_CENTER.lng));
  const [showPopMap, setShowPopMap] = useState(false);

  // Session Log filter
  const [radFilter, setRadFilter] = useState<string>('ALL');

  // Billing Cycle state
  const [autoDisc, setAutoDisc] = useState(data.billingCycleConfig?.autoDisconnectEnabled ?? true);
  const [graceDays, setGraceDays] = useState(String(data.billingCycleConfig?.graceDays ?? 3));
  const [reminderDays, setReminderDays] = useState(String(data.billingCycleConfig?.reminderDaysBefore ?? 2));
  const [autoReact, setAutoReact] = useState(data.billingCycleConfig?.autoReactivateOnPay ?? true);

  // Ticket create & topic create state
  const [tktUserId, setTktUserId] = useState(subscribers[0]?.userId || 'FC-1001');
  const [tktCategory, setTktCategory] = useState<SupportTicket['category']>('LOS / Fiber Cut');
  const [tktAssign, setTktAssign] = useState('engr_mirpur');
  const [tktMsg, setTktMsg] = useState('');
  const [topicName, setTopicName] = useState('');
  const [topicSla, setTopicSla] = useState('6');
  const [topicRole, setTopicRole] = useState<'engineer' | 'admin'>('engineer');

  // SMS state
  const [smsTarget, setSmsTarget] = useState('DUE_ALL');
  const [smsChannel, setSmsChannel] = useState<'SMS' | 'WhatsApp'>('SMS');
  const [smsText, setSmsText] = useState(
    'Dear {NAME} ({USER_ID}), your Alo Fiber due is ৳{DUE}. Pay instantly via bKash/Nagad using User ID {USER_ID}.'
  );

  // Staff create/edit state
  const [stUsername, setStUsername] = useState('');
  const [stFullName, setStFullName] = useState('');
  const [stRole, setStRole] = useState<'reseller' | 'engineer' | 'admin'>('reseller');
  const [stZone, setStZone] = useState('Mirpur-10');
  const [stPhone, setStPhone] = useState('017');
  const [stPass, setStPass] = useState('isp2026');
  const [stWallet, setStWallet] = useState('15000');
  const [stComm, setStComm] = useState('15');

  // Todo / Schedule state
  const [todoTitle, setTodoTitle] = useState('');
  const [todoType, setTodoType] = useState<TodoTask['type']>('Task');
  const [todoUserId, setTodoUserId] = useState('FC-1003');
  const [todoSpeed, setTodoSpeed] = useState('70');
  const [todoDueAt, setTodoDueAt] = useState('2026-12-10T00:00');
  const [todoAssignee, setTodoAssignee] = useState('engr_mirpur');

  // Payment search state
  const [paySearch, setPaySearch] = useState('');
  const [payGatewayFilter, setPayGatewayFilter] = useState('ALL');

  // Security / Change Password / 2FA state
  const [curPass, setCurPass] = useState('');
  const [newPass, setNewPass] = useState('');
  const [confirmPass, setConfirmPass] = useState('');
  const [twoFaSecret, setTwoFaSecret] = useState('');
  const [twoFaUri, setTwoFaUri] = useState('');
  const [twoFaEnabled, setTwoFaEnabled] = useState(data.twoFactor?.enabled ?? false);
  const [twoFaCode, setTwoFaCode] = useState('');
  const qrCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (nav === 'authenticator-app' && token) {
      void ispApi
        .setup2fa(token)
        .then((res) => {
          setTwoFaSecret(res.secret);
          setTwoFaUri(res.otpauthUri);
          setTwoFaEnabled(res.enabled);
        })
        .catch(() => {});
    }
  }, [nav, token]);

  useEffect(() => {
    if (nav === 'authenticator-app' && twoFaUri && qrCanvasRef.current) {
      void QRCode.toCanvas(qrCanvasRef.current, twoFaUri, {
        width: 176,
        margin: 2,
        color: { dark: '#0f172a', light: '#f8fafc' },
      });
    }
  }, [nav, twoFaUri]);

  const requireTokenOrNotify = () => {
    if (!token) {
      onNotify('Preview mode active — sign in to persist configuration changes.');
      onOpenAuth?.();
      return false;
    }
    return true;
  };

  // 1. LOGIN MSG
  if (nav === 'login-msg') {
    return (
      <div className="noc-card rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h2 className="flex items-center gap-2 font-display text-base font-bold text-slate-100">
              <Bell className="h-4 w-4 text-cyan-400" />
              <span>Login Message & NOC Broadcast Banner</span>
            </h2>
            <p className="text-xs text-slate-400">
              Displayed across the portal login gates and top bar for staff, resellers, and subscribers
            </p>
          </div>
          <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
            <input
              type="checkbox"
              checked={bannerEnabled}
              onChange={(e) => setBannerEnabled(e.target.checked)}
              className="h-4 w-4 accent-cyan-500"
            />
            <span>Banner Active</span>
          </label>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!requireTokenOrNotify()) return;
            try {
              await ispApi.updateLoginBanner(token, {
                enabled: bannerEnabled,
                title: bannerTitle,
                message: bannerMsg,
                severity: bannerSeverity,
              });
              onNotify('Login broadcast notice updated across all portals.');
              onRefresh();
            } catch (err) {
              onNotify(err instanceof Error ? err.message : 'Failed to update notice');
            }
          }}
          className="grid grid-cols-1 gap-4 md:grid-cols-2"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-300">Notice Title</label>
            <input
              type="text"
              required
              value={bannerTitle}
              onChange={(e) => setBannerTitle(e.target.value)}
              className={`${inputCls} mt-1`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300">Severity Level</label>
            <select
              value={bannerSeverity}
              onChange={(e) => setBannerSeverity(e.target.value as 'info' | 'warning' | 'critical')}
              className={`${inputCls} mt-1`}
            >
              <option value="info">Info (Maintenance / General)</option>
              <option value="warning">Warning (Degraded Fiber / Cutover)</option>
              <option value="critical">Critical (Major Outage Alert)</option>
            </select>
          </div>
          <div className="md:col-span-2">
            <label className="block text-xs font-semibold text-slate-300">Notice Body</label>
            <textarea
              rows={3}
              required
              value={bannerMsg}
              onChange={(e) => setBannerMsg(e.target.value)}
              className={`${inputCls} mt-1`}
            />
          </div>
          <div className="md:col-span-2 flex justify-end">
            <button
              type="submit"
              className="rounded-lg bg-cyan-600 px-5 py-2 text-xs font-bold text-white hover:bg-cyan-500"
            >
              Save & Publish Login Message
            </button>
          </div>
        </form>
      </div>
    );
  }

  // 2. ONLINE USERS & USERS BY INTERFACE
  if (nav === 'online-users' || nav === 'users-interface') {
    const interfaces = Array.from(
      new Set(subscribers.map((s) => s.interfaceName || 'sfp-plus1-OLT'))
    );
    const list =
      nav === 'online-users'
        ? subscribers.filter((s) => s.status !== 'Suspended' && s.opticalHealth !== 'LOS / Critical')
        : subscribers.filter(
            (s) => selectedIface === 'ALL' || (s.interfaceName || 'sfp-plus1-OLT') === selectedIface
          );

    return (
      <div className="space-y-5">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
          {interfaces.map((iface) => {
            const groupSubs = subscribers.filter(
              (s) => (s.interfaceName || 'sfp-plus1-OLT') === iface
            );
            const totalRx = groupSubs.reduce((sum, s) => sum + s.currentRxMbps, 0);
            return (
              <button
                key={iface}
                type="button"
                onClick={() => setSelectedIface(selectedIface === iface ? 'ALL' : iface)}
                className={`noc-card rounded-xl p-4 text-left transition-colors ${
                  selectedIface === iface ? 'border-cyan-500/60 bg-cyan-500/10' : ''
                }`}
              >
                <div className="font-mono text-xs font-bold text-cyan-300">{iface}</div>
                <div className="mt-1.5 font-mono text-xl font-bold text-slate-100 tabular-nums">
                  {groupSubs.length} Users
                </div>
                <div className="mt-0.5 font-mono text-[11px] text-emerald-400 tabular-nums">
                  {totalRx.toFixed(1)} Mbps Rx
                </div>
              </button>
            );
          })}
        </div>

        <div className="glass-sheet-frame overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 px-4 py-3">
            <div>
              <h3 className="font-display text-sm font-bold text-emerald-400">
                {nav === 'online-users'
                  ? `Active PPPoE & Static Sessions (${list.length})`
                  : `Subscribers by Router Interface (${selectedIface})`}
              </h3>
              <p className="text-[11px] text-slate-400">
                Live VLAN ID, Framed IP, ONU MAC binding, Uptime, and optical signal
              </p>
            </div>
            {nav === 'users-interface' && (
              <select
                value={selectedIface}
                onChange={(e) => setSelectedIface(e.target.value)}
                className="rounded-md border border-slate-700 bg-[#090d16] px-3 py-1.5 font-mono text-xs text-slate-100"
              >
                <option value="ALL">All Interfaces</option>
                {interfaces.map((i) => (
                  <option key={i} value={i}>
                    {i}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="max-h-[600px] overflow-auto">
            <table className="glass-sheet-table min-w-[960px] text-left">
              <thead className="sticky top-0 z-20">
                <tr>
                  <th className="w-11 text-center">SN</th>
                  <th className="whitespace-nowrap">User ID</th>
                  <th className="whitespace-nowrap">Customer / PPPoE</th>
                  <th className="whitespace-nowrap">Interface / VLAN</th>
                  <th className="whitespace-nowrap">Live IP / ONU MAC</th>
                  <th className="whitespace-nowrap">Uptime</th>
                  <th className="whitespace-nowrap text-right">Rx / Tx Mbps</th>
                  <th className="whitespace-nowrap text-right">Optical (dBm)</th>
                </tr>
              </thead>
              <tbody className="font-mono tabular-nums">
                {list.map((s, idx) => (
                  <tr key={s.id} className="glass-sheet-row">
                    <td className="text-center text-[11px] text-slate-400">{idx + 1}</td>
                    <td className="whitespace-nowrap font-bold text-sky-300">{s.userId}</td>
                    <td className="whitespace-nowrap font-sans">
                      <div className="font-semibold text-slate-100">{s.fullName}</div>
                      <div className="font-mono text-[11px] text-cyan-300">{s.pppoeUsername}</div>
                    </td>
                    <td className="whitespace-nowrap text-slate-300">
                      <div>{s.interfaceName || 'sfp-plus1-OLT'}</div>
                      <div className="text-[11px] text-slate-400">VLAN {s.vlanId}</div>
                    </td>
                    <td className="whitespace-nowrap text-slate-300">
                      <div>{s.liveIp}</div>
                      <div className="text-[11px] text-slate-400">{s.onuMac}</div>
                    </td>
                    <td className="whitespace-nowrap text-slate-300">{s.uptime}</td>
                    <td className="whitespace-nowrap text-right">
                      <span className="text-emerald-400">{s.currentRxMbps}</span>
                      <span className="text-slate-500"> / </span>
                      <span className="text-cyan-400">{s.currentTxMbps}</span>
                    </td>
                    <td
                      className={`whitespace-nowrap text-right font-semibold ${
                        s.opticalHealth === 'Optimal'
                          ? 'text-emerald-400'
                          : s.opticalHealth === 'Weak Signal'
                            ? 'text-amber-400'
                            : 'text-rose-400'
                      }`}
                    >
                      {s.onuRxDbm.toFixed(2)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // 3. CRM & CUSTOMER REPORTS
  if (
    nav === 'search-customer' ||
    nav === 'due-report' ||
    nav === 'reconnect-report' ||
    nav === 'cust-summ' ||
    nav === 'disconnect-analysis' ||
    nav === 'new-customer-list' ||
    nav === 'new-customer-count' ||
    nav === 'inactive-customer-count' ||
    nav === 'pop-inactive' ||
    nav === 'customer-payments'
  ) {
    let list = subscribers;
    let heading = 'Customer Directory & Advanced Filter';
    if (nav === 'due-report') {
      list = subscribers.filter((s) => s.dueAmount > 0);
      heading = `Due Balance Report (${list.length} Accounts · ৳${list.reduce((a, b) => a + b.dueAmount, 0).toLocaleString()})`;
    } else if (nav === 'reconnect-report') {
      list = subscribers.filter((s) => Boolean(s.reconnectedAt));
      heading = `Reconnect Report (${list.length} Restored Connections)`;
    } else if (nav === 'disconnect-analysis') {
      list = subscribers.filter((s) => s.status === 'Suspended' || s.opticalHealth === 'LOS / Critical' || Boolean(s.disconnectReason));
      heading = 'Disconnect & LOS Root-Cause Analysis';
    } else if (nav === 'new-customer-list' || nav === 'new-customer-count') {
      list = [...subscribers].sort((a, b) => b.createdAt.localeCompare(a.createdAt));
      heading = nav === 'new-customer-count' ? 'New Customer Acquisition Count (2026)' : 'New Customer Activation List';
    } else if (nav === 'inactive-customer-count' || nav === 'pop-inactive') {
      list = subscribers.filter((s) => s.status === 'Suspended' || s.opticalHealth === 'LOS / Critical');
      heading = nav === 'pop-inactive' ? 'POP-Wise Inactive & LOS Breakdown' : 'Inactive / Suspended Customer Count';
    } else if (nav === 'customer-payments') {
      heading = 'Customer Payments & Manual Invoice Adjustments';
    }

    const filtered = list.filter((s) => {
      if (statusFilter !== 'All' && s.status !== statusFilter) return false;
      const q = searchQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        s.userId.toLowerCase().includes(q) ||
        s.fullName.toLowerCase().includes(q) ||
        s.phone.includes(q) ||
        s.pppoeUsername.toLowerCase().includes(q) ||
        s.onuMac.toLowerCase().includes(q)
      );
    });

    const totalDueAmt = subscribers.reduce((sum, s) => sum + s.dueAmount, 0);
    const dueDisconnectCount = subscribers.filter((s) => s.disconnectReason === 'Payment Due').length;
    const fiberLosCount = subscribers.filter((s) => s.opticalHealth === 'LOS / Critical').length;

    return (
      <div className="space-y-5">
        {(nav === 'cust-summ' || nav === 'new-customer-count' || nav === 'inactive-customer-count' || nav === 'disconnect-analysis') && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <div className="noc-card rounded-xl p-5">
              <div className="text-xs text-slate-400">Total Subscribers</div>
              <div className="mt-1.5 font-mono text-2xl font-bold text-slate-100 tabular-nums">
                {subscribers.length}
              </div>
              <div className="mt-1 text-xs text-emerald-400">
                {subscribers.filter((s) => s.status === 'Active').length} Active Paid
              </div>
            </div>
            <div className="noc-card rounded-xl p-5">
              <div className="text-xs text-slate-400">Outstanding Receivables</div>
              <div className="mt-1.5 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                ৳{totalDueAmt.toLocaleString()}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {subscribers.filter((s) => s.dueAmount > 0).length} Due accounts
              </div>
            </div>
            <div className="noc-card rounded-xl p-5">
              <div className="text-xs text-slate-400">Payment-Due Suspended</div>
              <div className="mt-1.5 font-mono text-2xl font-bold text-rose-400 tabular-nums">
                {dueDisconnectCount}
              </div>
              <div className="mt-1 text-xs text-slate-400">Auto-suspended after grace period</div>
            </div>
            <div className="noc-card rounded-xl p-5">
              <div className="text-xs text-slate-400">Optical LOS / Fiber Cut</div>
              <div className="mt-1.5 font-mono text-2xl font-bold text-rose-400 tabular-nums">
                {fiberLosCount}
              </div>
              <div className="mt-1 text-xs text-slate-400">Rx &le; -28 dBm dispatch alerts</div>
            </div>
          </div>
        )}

        {nav === 'cust-summ' && (
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <ConnectionMixChart subscribers={subscribers} />
            </div>
            <div className="lg:col-span-7">
              <RevenueCollectionChart transactions={transactions} subscribers={subscribers} />
            </div>
          </div>
        )}

        {nav === 'pop-inactive' && (
          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {popStations.map((pop) => {
              const popSubs = subscribers.filter((s) => s.popId === pop.id);
              const inactive = popSubs.filter((s) => s.status === 'Suspended' || s.opticalHealth === 'LOS / Critical');
              return (
                <div key={pop.id} className="noc-card rounded-xl p-5">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-xs font-bold text-cyan-300">{pop.code}</span>
                    <span className="font-mono text-xs text-slate-400">{pop.status}</span>
                  </div>
                  <div className="mt-1 text-sm font-bold text-slate-100">{pop.name}</div>
                  <div className="mt-3 flex items-baseline justify-between font-mono text-xs tabular-nums">
                    <span className="text-slate-400">Total: {popSubs.length}</span>
                    <span className="font-bold text-rose-400">Inactive / LOS: {inactive.length}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="noc-card rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <h3 className="font-display text-sm font-bold text-slate-100">{heading}</h3>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search ID, phone, MAC, PPPoE..."
                className="w-56 rounded-lg border border-slate-700 bg-[#090d16] px-3 py-1.5 text-xs text-slate-100"
              />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as 'All' | 'Active' | 'Due' | 'Suspended')}
                className="rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-1.5 text-xs text-slate-100"
              >
                <option value="All">All Status</option>
                <option value="Active">Active</option>
                <option value="Due">Due</option>
                <option value="Suspended">Suspended</option>
              </select>
              {(role === 'system' || role === 'admin' || role === 'engineer' || role === 'reseller') && (
                <button
                  type="button"
                  onClick={onOpenNewSubscriber}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  <UserPlus className="h-3.5 w-3.5" />
                  <span>Add Customer</span>
                </button>
              )}
            </div>
          </div>

          {selectedSubIds.length > 0 && (
            <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-500/35 bg-cyan-950/25 px-3.5 py-2.5 text-xs">
              <span className="font-mono font-semibold text-cyan-300">
                {selectedSubIds.length} customer(s) selected
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                {(['sms', 'whatsapp', 'suspend', 'activate', 'invoice'] as const).map((act) => (
                  <button
                    key={act}
                    type="button"
                    disabled={bulkBusy}
                    onClick={async () => {
                      if (!requireTokenOrNotify()) return;
                      setBulkBusy(true);
                      try {
                        const res = await ispApi.bulkAction(token, { action: act, subscriberIds: selectedSubIds });
                        onNotify(res.message);
                        setSelectedSubIds([]);
                        onRefresh();
                      } catch (err) {
                        onNotify(err instanceof Error ? err.message : 'Bulk action failed');
                      } finally {
                        setBulkBusy(false);
                      }
                    }}
                    className={`rounded px-2.5 py-1 text-[11px] font-bold transition-colors ${
                      act === 'suspend'
                        ? 'border border-rose-500/40 bg-rose-500/15 text-rose-300 hover:bg-rose-500/25'
                        : act === 'activate'
                          ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                          : 'border border-cyan-500/40 bg-cyan-500/15 text-cyan-200 hover:bg-cyan-500/25'
                    }`}
                  >
                    {act === 'sms'
                      ? 'Bulk SMS'
                      : act === 'whatsapp'
                        ? 'Bulk WhatsApp'
                        : act === 'suspend'
                          ? 'Bulk Suspend'
                          : act === 'activate'
                            ? 'Bulk Reactivate'
                            : 'Bulk Monthly Invoice'}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={() => setSelectedSubIds([])}
                  className="px-2 py-1 text-[11px] text-slate-400 hover:text-white"
                >
                  Clear
                </button>
              </div>
            </div>
          )}

          <div className="glass-sheet-frame mt-4 overflow-hidden">
            <div className="max-h-[600px] overflow-auto">
              <table className="glass-sheet-table min-w-[1040px] text-left">
                <thead className="sticky top-0 z-20">
                  <tr>
                    <th className="w-9 text-center">
                      <input
                        type="checkbox"
                        aria-label="Select all filtered subscribers"
                        checked={filtered.length > 0 && filtered.every((s) => selectedSubIds.includes(s.id))}
                        onChange={(e) => {
                          if (e.target.checked) {
                            setSelectedSubIds(filtered.map((s) => s.id));
                          } else {
                            setSelectedSubIds([]);
                          }
                        }}
                        className="accent-cyan-300"
                      />
                    </th>
                    <th className="w-11 text-center">SN</th>
                    <th className="whitespace-nowrap">User ID</th>
                    <th className="whitespace-nowrap">Customer / Mobile</th>
                    <th className="whitespace-nowrap">Package / PPPoE</th>
                    <th className="whitespace-nowrap text-right">Due (BDT)</th>
                    <th className="whitespace-nowrap">Bill Date</th>
                    <th className="whitespace-nowrap text-center">Status / Cause</th>
                    <th className="whitespace-nowrap text-center">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((s, idx) => (
                    <tr
                      key={s.id}
                      className={`glass-sheet-row ${selectedSubIds.includes(s.id) ? 'glass-sheet-row-selected' : ''}`}
                    >
                      <td className="text-center">
                        <input
                          type="checkbox"
                          checked={selectedSubIds.includes(s.id)}
                          onChange={(e) => {
                            setSelectedSubIds((prev) =>
                              e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id)
                            );
                          }}
                          className="accent-cyan-400"
                        />
                      </td>
                      <td className="text-center font-mono text-[11px] tabular-nums text-slate-400">
                        {idx + 1}
                      </td>
                      <td className="whitespace-nowrap font-mono font-bold text-sky-300">
                        <button
                          type="button"
                          onClick={() => onEditSubscriber(s)}
                          className="underline decoration-sky-400/65 underline-offset-2 hover:text-cyan-200 cursor-pointer"
                        >
                          {s.userId}
                        </button>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="font-medium text-slate-100">{s.fullName}</div>
                        <div className="font-mono text-[11px] text-slate-400">{s.phone}</div>
                      </td>
                      <td className="whitespace-nowrap">
                        <div className="text-slate-200">{s.packageName}</div>
                        <div className="font-mono text-[11px] text-cyan-300">
                          {s.connectionType} · {s.pppoeUsername}
                        </div>
                      </td>
                      <td
                        className={`whitespace-nowrap text-right font-mono font-bold tabular-nums ${
                          s.dueAmount > 0 ? 'text-amber-400' : 'text-emerald-400'
                        }`}
                      >
                        ৳{s.dueAmount.toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap font-mono text-slate-300 tabular-nums">
                        {s.nextBillingDate}
                      </td>
                      <td className="whitespace-nowrap text-center">
                        <div
                          className={`font-semibold ${
                            s.status === 'Active'
                              ? 'text-emerald-400'
                              : s.status === 'Due'
                                ? 'text-amber-400'
                                : 'text-rose-400'
                          }`}
                        >
                          {s.status}
                        </div>
                        {s.disconnectReason && (
                          <div className="text-[11px] text-rose-300">{s.disconnectReason}</div>
                        )}
                        {s.reconnectedAt && (
                          <div className="font-mono text-[10px] text-cyan-400">
                            Reconnected {new Date(s.reconnectedAt).toLocaleDateString()}
                          </div>
                        )}
                      </td>
                      <td className="whitespace-nowrap text-center">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => onOpenPayBill(s.userId)}
                            className="rounded border border-pink-500/40 bg-pink-500/12 px-2 py-1 text-[11px] font-semibold text-pink-300 hover:bg-pink-500/22"
                          >
                            Pay
                          </button>
                          {(role === 'system' || role === 'admin') && (
                            <button
                              type="button"
                              onClick={() => onOpenAdjustBill(s.userId)}
                              className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/40"
                            >
                              Adjust
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onOpenInvoice(s, transactions.find((t) => t.userId === s.userId) || null)}
                            className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-cyan-300 hover:border-cyan-500/40"
                          >
                            Invoice
                          </button>
                          <button
                            type="button"
                            onClick={() => onEditSubscriber(s)}
                            className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/40"
                          >
                            Edit
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // 4. INFRASTRUCTURE: PACKAGES, POP, BOX / SQ LOCATION
  if (nav === 'packages' || nav === 'pop' || nav === 'box' || nav === 'sq-location') {
    if (nav === 'packages') {
      return (
        <div className="space-y-6">
          <div className="noc-card rounded-xl p-6">
            <h3 className="flex items-center gap-2 border-b border-slate-800 pb-3 font-display text-sm font-bold text-slate-100">
              <Package className="h-4 w-4 text-cyan-400" />
              <span>{editingPkg ? `Edit Package: ${editingPkg.name}` : 'Create New Internet Package Plan'}</span>
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!requireTokenOrNotify()) return;
                try {
                  if (editingPkg) {
                    await ispApi.updatePackage(token, editingPkg.id, {
                      name: pkgName,
                      speedMbps: Number(pkgSpeed),
                      monthlyFee: Number(pkgFee),
                      connectionType: pkgType,
                      contentionRatio: pkgRatio,
                    });
                    onNotify(`Package "${pkgName}" updated.`);
                    setEditingPkg(null);
                  } else {
                    await ispApi.createPackage(token, {
                      name: pkgName,
                      speedMbps: Number(pkgSpeed),
                      monthlyFee: Number(pkgFee),
                      connectionType: pkgType,
                      contentionRatio: pkgRatio,
                    });
                    onNotify(`Package "${pkgName}" added to catalog.`);
                  }
                  setPkgName('');
                  onRefresh();
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Package save failed');
                }
              }}
              className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-5"
            >
              <input
                type="text"
                required
                placeholder="Package Name"
                value={pkgName}
                onChange={(e) => setPkgName(e.target.value)}
                className={`${inputCls} sm:col-span-2`}
              />
              <input
                type="number"
                required
                min={5}
                placeholder="Mbps"
                value={pkgSpeed}
                onChange={(e) => setPkgSpeed(e.target.value)}
                className={`${inputCls} font-mono`}
              />
              <input
                type="number"
                required
                min={100}
                placeholder="Fee (৳)"
                value={pkgFee}
                onChange={(e) => setPkgFee(e.target.value)}
                className={`${inputCls} font-mono`}
              />
              <div className="flex gap-2">
                <select
                  value={pkgType}
                  onChange={(e) => setPkgType(e.target.value as ConnectionType)}
                  className={inputCls}
                >
                  <option value="PPPoE">PPPoE</option>
                  <option value="Home">Home</option>
                  <option value="Static">Static</option>
                  <option value="Corporate">Corporate</option>
                </select>
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-cyan-500 whitespace-nowrap"
                >
                  {editingPkg ? 'Update' : 'Add'}
                </button>
              </div>
            </form>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {packages.map((p) => (
              <div key={p.id} className="noc-card rounded-xl p-5 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>{p.connectionType}</span>
                    <span className="font-mono">CIR {p.contentionRatio}</span>
                  </div>
                  <div className="mt-1.5 text-sm font-bold text-slate-100">{p.name}</div>
                  <div className="mt-2 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
                    {p.speedMbps} Mbps
                  </div>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3">
                  <span className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
                    ৳{p.monthlyFee}/mo
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setEditingPkg(p);
                      setPkgName(p.name);
                      setPkgSpeed(String(p.speedMbps));
                      setPkgFee(String(p.monthlyFee));
                      setPkgType(p.connectionType);
                      setPkgRatio(p.contentionRatio);
                    }}
                    className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:underline"
                  >
                    <Edit3 className="h-3 w-3" />
                    <span>Edit</span>
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (nav === 'pop') {
      const popLatNum = Number(popLat);
      const popLngNum = Number(popLng);
      const canManagePop = role === 'system' || role === 'admin' || role === 'engineer';

      const resetPopForm = () => {
        setEditingPop(null);
        setPopCode('');
        setPopName('');
        setPopZone('');
        setPopAddress('');
        setPopUps('10');
        setPopStatus('Online');
        setPopLat(String(DHAKA_DEFAULT_CENTER.lat));
        setPopLng(String(DHAKA_DEFAULT_CENTER.lng));
      };

      const handleDetectPopGps = () => {
        if (typeof navigator === 'undefined' || !navigator.geolocation) {
          onNotify('Browser geolocation is unavailable.');
          return;
        }
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            setPopLat(pos.coords.latitude.toFixed(6));
            setPopLng(pos.coords.longitude.toFixed(6));
            onNotify(`POP GPS captured (±${Math.round(pos.coords.accuracy)}m).`);
          },
          () => onNotify('Could not read browser GPS. Drop a pin on the POP map instead.'),
          { enableHighAccuracy: true, timeout: 10000 }
        );
      };

      return (
        <div className="space-y-6">
          {canManagePop && (
            <div className="noc-card rounded-xl p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
                  <Server className="h-4 w-4 text-cyan-400" />
                  <span>
                    {editingPop
                      ? `Edit POP Station: ${editingPop.code}`
                      : 'Register POP Station, GPS Pin & UPS Backup Node'}
                  </span>
                </h3>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleDetectPopGps}
                    className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20"
                  >
                    <Crosshair className="h-3 w-3" />
                    <span>Detect GPS</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowPopMap((v) => !v)}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/50"
                  >
                    <MapPin className="h-3 w-3 text-cyan-400" />
                    <span>{showPopMap ? 'Hide Map Picker' : 'Pick GPS on Map'}</span>
                  </button>
                  {editingPop && (
                    <button
                      type="button"
                      onClick={resetPopForm}
                      className="rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] text-slate-300 hover:bg-slate-800"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
              </div>

              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!requireTokenOrNotify()) return;
                  if (!isValidLatLng(popLatNum, popLngNum)) {
                    onNotify('Enter valid POP GPS Latitude and Longitude.');
                    return;
                  }
                  try {
                    if (editingPop) {
                      await ispApi.updatePop(token, editingPop.id, {
                        code: popCode.trim().toUpperCase(),
                        name: popName.trim(),
                        zone: popZone.trim(),
                        address: popAddress.trim(),
                        upsBackupHours: Number(popUps),
                        status: popStatus,
                        latitude: Number(popLatNum.toFixed(6)),
                        longitude: Number(popLngNum.toFixed(6)),
                      });
                      onNotify(`POP Station ${popCode} updated with GPS coordinates.`);
                    } else {
                      await ispApi.createPop(token, {
                        code: popCode.trim().toUpperCase(),
                        name: popName.trim(),
                        zone: popZone.trim(),
                        address: popAddress.trim(),
                        upsBackupHours: Number(popUps),
                        routerId: routers[0]?.id || '',
                        oltCount: 1,
                        status: popStatus,
                        latitude: Number(popLatNum.toFixed(6)),
                        longitude: Number(popLngNum.toFixed(6)),
                      });
                      onNotify(`POP Station ${popCode} added with GPS coordinates.`);
                    }
                    resetPopForm();
                    onRefresh();
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : 'Failed to save POP station');
                  }
                }}
                className="space-y-4"
              >
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <input
                    type="text"
                    required
                    placeholder="Code (POP-BAN)"
                    value={popCode}
                    onChange={(e) => setPopCode(e.target.value.toUpperCase())}
                    className={`${inputCls} font-mono`}
                  />
                  <input
                    type="text"
                    required
                    placeholder="POP Station Name"
                    value={popName}
                    onChange={(e) => setPopName(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="Coverage Zone"
                    value={popZone}
                    onChange={(e) => setPopZone(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    type="text"
                    placeholder="Street Address"
                    value={popAddress}
                    onChange={(e) => setPopAddress(e.target.value)}
                    className={inputCls}
                  />
                  <input
                    type="number"
                    step="0.000001"
                    required
                    placeholder="GPS Latitude"
                    value={popLat}
                    onChange={(e) => setPopLat(e.target.value)}
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                  <input
                    type="number"
                    step="0.000001"
                    required
                    placeholder="GPS Longitude"
                    value={popLng}
                    onChange={(e) => setPopLng(e.target.value)}
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                  <select
                    value={popStatus}
                    onChange={(e) => setPopStatus(e.target.value as PopStation['status'])}
                    className={inputCls}
                  >
                    <option value="Online">Online (AC + UPS)</option>
                    <option value="Battery Backup">Battery Backup</option>
                    <option value="Maintenance">Maintenance</option>
                  </select>
                  <div className="flex gap-2">
                    <input
                      type="number"
                      min={1}
                      placeholder="UPS Hrs"
                      value={popUps}
                      onChange={(e) => setPopUps(e.target.value)}
                      className={`${inputCls} font-mono`}
                    />
                    <button
                      type="submit"
                      className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500 whitespace-nowrap"
                    >
                      {editingPop ? 'Update' : 'Add POP'}
                    </button>
                  </div>
                </div>

                {showPopMap && (
                  <MiniGpsMapPicker
                    latitude={popLatNum}
                    longitude={popLngNum}
                    onChange={(lat, lng) => {
                      setPopLat(lat.toFixed(6));
                      setPopLng(lng.toFixed(6));
                    }}
                    pinLabel={popCode || 'POP Station'}
                    pinColor="#38bdf8"
                    heightClass="h-56"
                  />
                )}
              </form>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {popStations.map((p) => {
              const popUsers = subscribers.filter((s) => s.popId === p.id);
              const hasGps = isValidLatLng(p.latitude, p.longitude);
              return (
                <div key={p.id} className="noc-card rounded-xl p-5 flex flex-col justify-between">
                  <div>
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold text-cyan-300">{p.code}</span>
                      <span
                        className={`text-xs font-semibold ${
                          p.status === 'Online'
                            ? 'text-emerald-400'
                            : p.status === 'Battery Backup'
                              ? 'text-amber-400'
                              : 'text-rose-400'
                        }`}
                      >
                        {p.status}
                      </span>
                    </div>
                    <div className="mt-1.5 text-sm font-bold text-slate-100">{p.name}</div>
                    <div className="mt-1 text-xs text-slate-400">{p.address}</div>
                    <dl className="mt-4 space-y-1.5 border-t border-slate-800 pt-3 text-xs">
                      <div className="flex justify-between">
                        <dt className="text-slate-400">Zone</dt>
                        <dd className="text-slate-200">{p.zone}</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-slate-400">GPS Coordinates</dt>
                        <dd className="font-mono text-cyan-300 tabular-nums">
                          {hasGps ? `${p.latitude!.toFixed(5)}, ${p.longitude!.toFixed(5)}` : 'Unassigned'}
                        </dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-slate-400">UPS Autonomy</dt>
                        <dd className="font-mono text-emerald-400">{p.upsBackupHours} Hours</dd>
                      </div>
                      <div className="flex justify-between">
                        <dt className="text-slate-400">Subscribers / OLTs</dt>
                        <dd className="font-mono text-slate-200 tabular-nums">
                          {popUsers.length} Users · {p.oltCount} OLT
                        </dd>
                      </div>
                    </dl>
                  </div>
                  {canManagePop && (
                    <div className="mt-4 flex items-center justify-between border-t border-slate-800 pt-3">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingPop(p);
                          setPopCode(p.code);
                          setPopName(p.name);
                          setPopZone(p.zone);
                          setPopAddress(p.address);
                          setPopUps(String(p.upsBackupHours));
                          setPopStatus(p.status);
                          setPopLat(String(p.latitude ?? DHAKA_DEFAULT_CENTER.lat));
                          setPopLng(String(p.longitude ?? DHAKA_DEFAULT_CENTER.lng));
                          setShowPopMap(true);
                        }}
                        className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:underline"
                      >
                        <Edit3 className="h-3 w-3" />
                        <span>Edit POP & GPS</span>
                      </button>
                      {hasGps && (
                        <a
                          href={`https://maps.google.com/?q=${p.latitude},${p.longitude}`}
                          target="_blank"
                          rel="noreferrer"
                          className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-cyan-300"
                        >
                          <MapPin className="h-3 w-3" />
                          <span>Map</span>
                        </a>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    // BOX & SQ LOCATION FINDER (Unified GPS Splitter Box + TJ Box & Pole Manager)
    return (
      <SplitterBoxManager
        mode={nav === 'sq-location' ? 'sq-location' : 'box'}
        token={token}
        role={role}
        olts={olts}
        splitters={splitters}
        subscribers={subscribers}
        fieldAssets={fieldAssets}
        onRefresh={onRefresh}
        onNotify={onNotify}
        onOpenAuth={onOpenAuth}
        onEditSubscriber={onEditSubscriber}
        onOpenNewSubscriber={onOpenNewSubscriber}
        onLocateOnMap={onLocateOnMap}
        onLocateAssetOnMap={onLocateAssetOnMap}
        onCreateFieldAsset={onCreateFieldAsset}
        onUpdateFieldAsset={onUpdateFieldAsset}
        onDeleteFieldAsset={onDeleteFieldAsset}
        onOpenTjSplice={onOpenTjSplice}
      />
    );
  }

  // 5. RADIUS SESSION LOG
  if (nav === 'session-log') {
    const filteredRad = radiusSessions.filter(
      (r) => radFilter === 'ALL' || r.terminateCause === radFilter
    );
    return (
      <div className="noc-card rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
              <Activity className="h-4 w-4 text-cyan-400" />
              <span>FreeRADIUS Accounting Session Logs (radacct)</span>
            </h3>
            <p className="text-xs text-slate-400">
              PPP authentication history, NAS IP, Calling-Station MAC, VLAN, and Acct-Terminate-Cause
            </p>
          </div>
          <select
            value={radFilter}
            onChange={(e) => setRadFilter(e.target.value)}
            className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-1.5 text-xs text-slate-100"
          >
            <option value="ALL">All Terminate Causes</option>
            <option value="Online">Online (Active)</option>
            <option value="Lost-Carrier">Lost-Carrier (Fiber Cut)</option>
            <option value="Admin-Reset">Admin-Reset (Due Suspend)</option>
            <option value="User-Request">User-Request (ONU Off)</option>
          </select>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-3 font-medium">Acct-Session-ID</th>
                <th className="py-2.5 pr-3 font-medium">PPPoE User</th>
                <th className="py-2.5 pr-3 font-medium">NAS / Interface</th>
                <th className="py-2.5 pr-3 font-medium">Calling MAC / Framed IP</th>
                <th className="py-2.5 pr-3 font-medium text-right">Down / Up GB</th>
                <th className="py-2.5 text-right font-medium">Terminate Cause</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
              {filteredRad.map((r) => (
                <tr key={r.id} className="hover:bg-slate-800/35">
                  <td className="py-2.5 pr-3 text-cyan-300">{r.acctSessionId}</td>
                  <td className="py-2.5 pr-3">
                    <div className="font-bold text-slate-100">{r.pppoeUsername}</div>
                    <div className="text-[11px] text-slate-400">{r.userId}</div>
                  </td>
                  <td className="py-2.5 pr-3 text-slate-300">
                    <div>{r.nasIpAddress}</div>
                    <div className="text-[11px] text-slate-500">
                      {r.interfaceName} · VLAN {r.vlanId}
                    </div>
                  </td>
                  <td className="py-2.5 pr-3 text-slate-300">
                    <div>{r.framedIpAddress}</div>
                    <div className="text-[11px] text-slate-500">{r.callingStationId}</div>
                  </td>
                  <td className="py-2.5 pr-3 text-right text-slate-200">
                    {(r.outputOctetsMb / 1024).toFixed(1)} / {(r.inputOctetsMb / 1024).toFixed(1)} GB
                  </td>
                  <td
                    className={`py-2.5 text-right font-semibold ${
                      r.terminateCause === 'Online'
                        ? 'text-emerald-400'
                        : r.terminateCause === 'Lost-Carrier'
                          ? 'text-rose-400'
                          : 'text-amber-400'
                    }`}
                  >
                    {r.terminateCause}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // 6. BILLING CYCLE
  if (nav === 'billing-cycle') {
    return (
      <div className="space-y-6">
        <div className="noc-card rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div>
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
                <RefreshCw className="h-4 w-4 text-cyan-400" />
                <span>Automated Billing Cycle, Grace Days &amp; MikroTik Auto-Disconnect</span>
              </h3>
              <p className="text-xs text-slate-400">
                Last batch executed:{' '}
                <span className="font-mono text-slate-200">
                  {data.billingCycleConfig?.lastRunAt
                    ? new Date(data.billingCycleConfig.lastRunAt).toLocaleString()
                    : 'N/A'}
                </span>{' '}
                · VIP Postpaid corporate accounts are automatically protected from cutoff
              </p>
            </div>
            <button
              type="button"
              onClick={async () => {
                if (!requireTokenOrNotify()) return;
                try {
                  const res = await ispApi.runBillingCycle(token);
                  onNotify(res.message);
                  onRefresh();
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Failed to run billing cycle');
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-bold text-white hover:bg-amber-500 whitespace-nowrap"
            >
              <Power className="h-3.5 w-3.5" />
              <span>Run Overdue Auto-Disconnect Now</span>
            </button>
          </div>

          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!requireTokenOrNotify()) return;
              try {
                await ispApi.updateBillingCycle(token, {
                  autoDisconnectEnabled: autoDisc,
                  graceDays: Number(graceDays),
                  reminderDaysBefore: Number(reminderDays),
                  autoReactivateOnPay: autoReact,
                });
                onNotify('Billing cycle automation policy saved.');
                onRefresh();
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'Failed to update billing cycle');
              }
            }}
            className="grid grid-cols-1 gap-4 md:grid-cols-2"
          >
            <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-4 space-y-3">
              <label className="flex items-center justify-between text-xs font-semibold text-slate-200 cursor-pointer">
                <span>Auto-Suspend Unpaid PPPoE on MikroTik</span>
                <input
                  type="checkbox"
                  checked={autoDisc}
                  onChange={(e) => setAutoDisc(e.target.checked)}
                  className="h-4 w-4 accent-cyan-500"
                />
              </label>
              <label className="flex items-center justify-between text-xs font-semibold text-slate-200 cursor-pointer">
                <span>Auto-Reactivate Within 5s on bKash / Nagad Pay</span>
                <input
                  type="checkbox"
                  checked={autoReact}
                  onChange={(e) => setAutoReact(e.target.checked)}
                  className="h-4 w-4 accent-cyan-500"
                />
              </label>
            </div>
            <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-[#090f1d] p-4">
              <div>
                <label className="block text-xs font-semibold text-slate-300">Grace Days After Due</label>
                <input
                  type="number"
                  min={0}
                  max={30}
                  value={graceDays}
                  onChange={(e) => setGraceDays(e.target.value)}
                  className={`${inputCls} mt-1 font-mono`}
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300">SMS Reminder Lead Days</label>
                <input
                  type="number"
                  min={0}
                  max={14}
                  value={reminderDays}
                  onChange={(e) => setReminderDays(e.target.value)}
                  className={`${inputCls} mt-1 font-mono`}
                />
              </div>
            </div>
            <div className="md:col-span-2 flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-cyan-600 px-5 py-2 text-xs font-bold text-white hover:bg-cyan-500"
              >
                Save Automation Rules
              </button>
            </div>
          </form>
        </div>

        <BillingSchedulerPanel
          token={token}
          onNotify={onNotify}
          onRefreshMain={onRefresh}
        />

        <BillingAutomationReversalPanel
          token={token}
          subscribers={subscribers}
          transactions={transactions}
          onNotify={onNotify}
          onRefresh={onRefresh}
          onOpenInvoice={onOpenInvoice}
        />
      </div>
    );
  }

  // 7. TICKETS SUITE & SALES QUERY
  if (
    nav === 'tickets-all' ||
    nav === 'tickets-my' ||
    nav === 'ticket-create' ||
    nav === 'ticket-summary' ||
    nav === 'ticket-topics' ||
    nav === 'sales-query'
  ) {
    if (nav === 'sales-query') {
      return (
        <div className="noc-card rounded-xl p-6 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-4">
            <div>
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
                <UserPlus className="h-4 w-4 text-cyan-400" />
                <span>Sales Query & New Connection Applications ({connectionRequests.length})</span>
              </h3>
              <p className="text-xs text-slate-400">
                New fiber connection leads submitted from Selfcare Portal — 1-click convert to PPPoE user
              </p>
            </div>
          </div>
          {connectionRequests.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-400">No pending sales inquiries.</div>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {connectionRequests.map((req) => (
                <div key={req.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
                  <div>
                    <div className="font-bold text-slate-100">
                      {req.fullName} · <span className="font-mono text-cyan-300">{req.phone}</span>
                    </div>
                    <div className="mt-0.5 text-slate-400">
                      {req.address} · {req.packageName} (৳{req.monthlyFee}/mo)
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <span
                      className={`font-semibold ${
                        req.status === 'Provisioned' ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {req.status}
                    </span>
                    {req.status === 'Pending' && onProvisionRequest && (
                      <button
                        type="button"
                        onClick={() => onProvisionRequest(req)}
                        className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
                      >
                        Convert to Subscriber
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      );
    }

    if (nav === 'ticket-topics') {
      return (
        <div className="space-y-6">
          <div className="noc-card rounded-xl p-6">
            <h3 className="flex items-center gap-2 border-b border-slate-800 pb-3 font-display text-sm font-bold text-slate-100">
              <Tags className="h-4 w-4 text-cyan-400" />
              <span>Ticket Categories & SLA Routing Rules</span>
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!requireTokenOrNotify()) return;
                try {
                  await ispApi.createTicketTopic(token, {
                    name: topicName,
                    slaHours: Number(topicSla),
                    defaultAssigneeRole: topicRole,
                  });
                  onNotify(`Ticket topic "${topicName}" added.`);
                  setTopicName('');
                  onRefresh();
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Failed to create topic');
                }
              }}
              className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4"
            >
              <input
                type="text"
                required
                placeholder="Topic Name (e.g. ONU Replace)"
                value={topicName}
                onChange={(e) => setTopicName(e.target.value)}
                className={inputCls}
              />
              <input
                type="number"
                required
                min={1}
                placeholder="SLA Hours"
                value={topicSla}
                onChange={(e) => setTopicSla(e.target.value)}
                className={`${inputCls} font-mono`}
              />
              <select
                value={topicRole}
                onChange={(e) => setTopicRole(e.target.value as 'engineer' | 'admin')}
                className={inputCls}
              >
                <option value="engineer">Auto-Assign Field Engineer</option>
                <option value="admin">Auto-Assign Billing Admin</option>
              </select>
              <button
                type="submit"
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500"
              >
                Add Topic
              </button>
            </form>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {ticketTopics.map((tp) => (
              <div key={tp.id} className="noc-card rounded-xl p-4">
                <div className="text-sm font-bold text-slate-100">{tp.name}</div>
                <div className="mt-1.5 flex justify-between font-mono text-xs text-slate-400">
                  <span>SLA: {tp.slaHours}h</span>
                  <span className="text-cyan-300">Default: {tp.defaultAssigneeRole}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      );
    }

    if (nav === 'ticket-create') {
      return (
        <div className="noc-card rounded-xl p-6 max-w-2xl">
          <h3 className="flex items-center gap-2 border-b border-slate-800 pb-3 font-display text-sm font-bold text-slate-100">
            <Ticket className="h-4 w-4 text-cyan-400" />
            <span>Create & Dispatch Support Ticket</span>
          </h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!requireTokenOrNotify()) return;
              try {
                const created = await ispApi.createTicket(token, {
                  userId: role === 'client' ? undefined : tktUserId,
                  category: tktCategory,
                  assignedTo: role === 'client' ? undefined : tktAssign,
                  message: tktMsg,
                });
                onNotify(`Ticket ${created.ticketNo} dispatched to ${created.assignedTo}.`);
                setTktMsg('');
                onRefresh();
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'Ticket submission failed');
              }
            }}
            className="mt-4 space-y-4"
          >
            {role !== 'client' && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Subscriber User ID</label>
                  <select
                    value={tktUserId}
                    onChange={(e) => setTktUserId(e.target.value)}
                    className={`${inputCls} mt-1 font-mono`}
                  >
                    {subscribers.map((s) => (
                      <option key={s.id} value={s.userId}>
                        {s.userId} — {s.fullName}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Assign To Staff</label>
                  <select
                    value={tktAssign}
                    onChange={(e) => setTktAssign(e.target.value)}
                    className={`${inputCls} mt-1 font-mono`}
                  >
                    {staff.map((st) => (
                      <option key={st.id} value={st.username}>
                        {st.username} ({st.role})
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            )}
            <div>
              <label className="block text-xs font-semibold text-slate-300">Issue Category</label>
              <select
                value={tktCategory}
                onChange={(e) => setTktCategory(e.target.value as SupportTicket['category'])}
                className={`${inputCls} mt-1`}
              >
                <option value="LOS / Fiber Cut">LOS / Fiber Cut</option>
                <option value="Slow Speed">Slow Speed</option>
                <option value="ONU Installation">ONU Installation</option>
                <option value="Line Unblock">Line Unblock</option>
                <option value="Router Setup">Router Setup</option>
                <option value="Billing Query">Billing Query</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300">Description & Location Notes</label>
              <textarea
                rows={3}
                required
                value={tktMsg}
                onChange={(e) => setTktMsg(e.target.value)}
                placeholder="Include optical dBm symptoms, splitter pole ID, or customer request..."
                className={`${inputCls} mt-1`}
              />
            </div>
            <button
              type="submit"
              className="rounded-lg bg-cyan-600 px-5 py-2 text-xs font-bold text-white hover:bg-cyan-500"
            >
              Submit & Dispatch Ticket
            </button>
          </form>
        </div>
      );
    }

    const actorStaff = staff.find((s) => s.fullName === actorName || s.id === data.actorId);
    const displayedTickets =
      nav === 'tickets-my' && actorStaff
        ? tickets.filter((t) => t.assignedTo.toLowerCase() === actorStaff.username.toLowerCase())
        : tickets;

    return (
      <div className="space-y-5">
        {nav === 'ticket-summary' && (
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div className="noc-card rounded-xl p-5">
              <div className="text-xs text-slate-400">Open Queue</div>
              <div className="mt-1 font-mono text-2xl font-bold text-amber-400 tabular-nums">
                {tickets.filter((t) => t.status === 'Open').length}
              </div>
            </div>
            <div className="noc-card rounded-xl p-5">
              <div className="text-xs text-slate-400">In Progress</div>
              <div className="mt-1 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
                {tickets.filter((t) => t.status === 'In Progress').length}
              </div>
            </div>
            <div className="noc-card rounded-xl p-5">
              <div className="text-xs text-slate-400">Resolved</div>
              <div className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                {tickets.filter((t) => t.status === 'Resolved').length}
              </div>
            </div>
          </div>
        )}

        <div className="noc-card rounded-xl p-6">
          <h3 className="border-b border-slate-800 pb-3 font-display text-sm font-bold text-slate-100">
            {nav === 'tickets-my'
              ? `My Assigned Tickets (${displayedTickets.length})`
              : `Support & Field Dispatch Tickets (${displayedTickets.length})`}
          </h3>
          <div className="mt-3 divide-y divide-slate-800/70">
            {displayedTickets.map((t) => (
              <div key={t.id} className="flex flex-wrap items-center justify-between gap-4 py-3 text-xs">
                <div>
                  <div className="font-semibold text-slate-100">
                    <span className="font-mono text-cyan-300">{t.ticketNo}</span> · {t.userId} ({t.subscriberName}) ·{' '}
                    <span className="text-amber-300">{t.category}</span>
                  </div>
                  <div className="mt-0.5 text-slate-400">{t.message}</div>
                  <div className="mt-1 font-mono text-[11px] text-slate-500">
                    Assigned: {t.assignedTo}
                    {t.splitterCode ? ` · Splitter ${t.splitterCode} (${t.splitterLocation || ''})` : ''}
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className={`font-semibold ${
                      t.status === 'Resolved'
                        ? 'text-emerald-400'
                        : t.status === 'In Progress'
                          ? 'text-cyan-300'
                          : 'text-amber-400'
                    }`}
                  >
                    {t.status}
                  </span>
                  {onOpenTr069 && (
                    <button
                      type="button"
                      onClick={() => onOpenTr069(t.userId)}
                      title="Open Remote Customer Wi-Fi Router (TR-069 ACS)"
                      className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 font-semibold text-cyan-300 hover:bg-cyan-500/20 whitespace-nowrap"
                    >
                      <Wifi className="h-3 w-3" />
                      <span>TR-069 Router</span>
                    </button>
                  )}
                  {t.status !== 'Resolved' && (
                    <button
                      type="button"
                      onClick={async () => {
                        if (!requireTokenOrNotify()) return;
                        await ispApi.updateTicketStatus(token, t.id, 'Resolved');
                        onNotify(`Ticket ${t.ticketNo} resolved.`);
                        onRefresh();
                      }}
                      className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1 font-semibold text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
                    >
                      Mark Resolved
                    </button>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  // 8. SMS SUITE
  if (nav === 'sms-send' || nav === 'sms-report') {
    return (
      <div className="space-y-6">
        {nav === 'sms-send' && (
          <div className="noc-card rounded-xl p-6">
            <h3 className="flex items-center gap-2 border-b border-slate-800 pb-3 font-display text-sm font-bold text-slate-100">
              <Send className="h-4 w-4 text-cyan-400" />
              <span>Send Billing Reminder / Renewal SMS</span>
            </h3>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!requireTokenOrNotify()) return;
                try {
                  const res = await ispApi.sendSms(token, {
                    userId: smsTarget,
                    message: smsText,
                    channel: smsChannel,
                  });
                  onNotify(`Dispatched ${res.count} ${smsChannel} message(s) via configured gateway.`);
                  onRefresh();
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'SMS dispatch failed');
                }
              }}
              className="mt-4 space-y-3"
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Target Audience</label>
                  <select
                    value={smsTarget}
                    onChange={(e) => setSmsTarget(e.target.value)}
                    className={`${inputCls} mt-1 font-mono`}
                  >
                    <option value="DUE_ALL">All Subscribers With Unpaid Due (Permitted Zone)</option>
                    {subscribers.map((s) => (
                      <option key={s.id} value={s.userId}>
                        {s.userId} — {s.fullName} ({s.phone})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Delivery Channel</label>
                  <select
                    value={smsChannel}
                    onChange={(e) => setSmsChannel(e.target.value as 'SMS' | 'WhatsApp')}
                    className={`${inputCls} mt-1`}
                  >
                    <option value="SMS">Bulk SMS Gateway</option>
                    <option value="WhatsApp">WhatsApp Business Notice</option>
                  </select>
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  Message Template (supports {'{NAME}'}, {'{USER_ID}'}, {'{DUE}'})
                </label>
                <textarea
                  rows={3}
                  required
                  value={smsText}
                  onChange={(e) => setSmsText(e.target.value)}
                  className={`${inputCls} mt-1`}
                />
              </div>
              <button
                type="submit"
                className="rounded-lg bg-cyan-600 px-5 py-2 text-xs font-bold text-white hover:bg-cyan-500"
              >
                Send Message Batch
              </button>
            </form>
          </div>
        )}

        <div className="noc-card rounded-xl p-6">
          <h3 className="flex items-center gap-2 border-b border-slate-800 pb-3 font-display text-sm font-bold text-slate-100">
            <MessageSquare className="h-4 w-4 text-cyan-400" />
            <span>SMS & Notification Delivery Log ({smsLogs.length})</span>
          </h3>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">User / Phone</th>
                  <th className="py-2 pr-3 font-medium">Channel</th>
                  <th className="py-2 pr-3 font-medium">Message</th>
                  <th className="py-2 pr-3 font-medium">Sent By</th>
                  <th className="py-2 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {smsLogs.map((l) => (
                  <tr key={l.id}>
                    <td className="py-2.5 pr-3 font-mono">
                      <span className="font-bold text-cyan-300">{l.userId}</span>
                      <div className="text-[11px] text-slate-400">{l.phone}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">{l.channel}</td>
                    <td className="py-2.5 pr-3 max-w-md text-slate-300">{l.message}</td>
                    <td className="py-2.5 pr-3 text-slate-400">{l.sentBy}</td>
                    <td className="py-2.5 text-right font-semibold text-emerald-400">{l.gatewayStatus}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // 9. STAFF & ROLE MANAGER / TO DO LIST / SCHEDULE ACTIONS
  if (nav === 'staff-roles' || nav === 'todo-list' || nav === 'schedule-actions') {
    if (nav === 'staff-roles') {
      return (
        <div className="space-y-6">
          <div className="noc-card rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div>
                <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
                  <ShieldCheck className="h-4 w-4 text-cyan-400" />
                  <span>Staff, Engineer & Sub-Reseller RBAC Manager</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Create accounts, assign zone permissions, suspend/activate access, or transfer wallet credit
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenTransfer}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>Transfer Wallet Balance</span>
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!requireTokenOrNotify()) return;
                try {
                  await ispApi.createStaff(token, {
                    username: stUsername,
                    fullName: stFullName,
                    role: stRole,
                    password: stPass,
                    zone: stZone,
                    phone: stPhone,
                    walletBalance: Number(stWallet),
                    commissionPct: stRole === 'reseller' ? Number(stComm) : undefined,
                  });
                  onNotify(`Created ${stRole} account "${stUsername}".`);
                  setStUsername('');
                  setStFullName('');
                  onRefresh();
                } catch (err) {
                  onNotify(err instanceof Error ? err.message : 'Failed to create staff account');
                }
              }}
              className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-4"
            >
              <input
                type="text"
                required
                placeholder="Username (e.g. reseller_banani)"
                value={stUsername}
                onChange={(e) => setStUsername(e.target.value.toLowerCase())}
                className={`${inputCls} font-mono`}
              />
              <input
                type="text"
                required
                placeholder="Full Name / Zone Company"
                value={stFullName}
                onChange={(e) => setStFullName(e.target.value)}
                className={inputCls}
              />
              <select
                value={stRole}
                onChange={(e) => setStRole(e.target.value as 'reseller' | 'engineer' | 'admin')}
                className={inputCls}
              >
                <option value="reseller">SDT / Zone Reseller</option>
                <option value="engineer">Field & Support Engineer</option>
                <option value="admin">NOC / Billing Admin</option>
              </select>
              <input
                type="text"
                required
                placeholder="Assigned Zone"
                value={stZone}
                onChange={(e) => setStZone(e.target.value)}
                className={inputCls}
              />
              <input
                type="text"
                required
                placeholder="Phone"
                value={stPhone}
                onChange={(e) => setStPhone(e.target.value)}
                className={`${inputCls} font-mono`}
              />
              <input
                type="password"
                required
                placeholder="Initial Passcode"
                value={stPass}
                onChange={(e) => setStPass(e.target.value)}
                className={`${inputCls} font-mono`}
              />
              <input
                type="number"
                placeholder="Wallet (৳) / Comm %"
                value={stWallet}
                onChange={(e) => setStWallet(e.target.value)}
                className={`${inputCls} font-mono`}
              />
              <div className="flex gap-2">
                {stRole === 'reseller' && (
                  <input
                    type="number"
                    placeholder="Comm %"
                    value={stComm}
                    onChange={(e) => setStComm(e.target.value)}
                    className={`${inputCls} w-20 font-mono`}
                  />
                )}
                <button
                  type="submit"
                  className="flex-1 rounded-lg bg-cyan-600 px-3 py-2 text-xs font-bold text-white hover:bg-cyan-500"
                >
                  Create Account
                </button>
              </div>
            </form>
          </div>

          <div className="noc-card rounded-xl p-6 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">Account</th>
                  <th className="py-2 pr-3 font-medium">Role</th>
                  <th className="py-2 pr-3 font-medium">Zone</th>
                  <th className="py-2 pr-3 font-medium text-right">Wallet / Comm</th>
                  <th className="py-2 pr-3 font-medium">State</th>
                  <th className="py-2 text-right font-medium">Control</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {staff.map((st) => (
                  <tr key={st.id}>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-slate-100">{st.fullName}</div>
                      <div className="font-mono text-[11px] text-cyan-300">
                        {st.username} · {st.phone}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 uppercase font-mono text-slate-300">{st.role}</td>
                    <td className="py-2.5 pr-3 text-slate-400">{st.zone}</td>
                    <td className="py-2.5 pr-3 text-right font-mono text-emerald-400 tabular-nums">
                      ৳{st.walletBalance.toLocaleString()}
                      {st.commissionPct !== undefined ? ` (${st.commissionPct}%)` : ''}
                    </td>
                    <td className="py-2.5 pr-3">
                      <span className={`font-semibold ${st.active ? 'text-emerald-400' : 'text-rose-400'}`}>
                        {st.active ? 'Active' : 'Suspended'}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={async () => {
                          if (!requireTokenOrNotify()) return;
                          const updated = await ispApi.toggleStaffActive(token, st.id);
                          onNotify(
                            `${updated.username} is now ${updated.active ? 'Active' : 'Suspended'}.`
                          );
                          onRefresh();
                        }}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold ${
                          st.active
                            ? 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                            : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                        }`}
                      >
                        {st.active ? 'Suspend' : 'Activate'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      );
    }

    const filteredTodos =
      nav === 'schedule-actions'
        ? todoTasks.filter((t) => t.type !== 'Task')
        : todoTasks;

    return (
      <div className="space-y-6">
        <div className="noc-card rounded-xl p-6">
          <h3 className="flex items-center gap-2 border-b border-slate-800 pb-3 font-display text-sm font-bold text-slate-100">
            <CalendarClock className="h-4 w-4 text-cyan-400" />
            <span>
              {nav === 'schedule-actions'
                ? 'Schedule Future Disconnects & Package Changes'
                : 'NOC / Field Team To-Do Queue'}
            </span>
          </h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!requireTokenOrNotify()) return;
              try {
                await ispApi.createTodo(token, {
                  title: todoTitle,
                  type: nav === 'schedule-actions' && todoType === 'Task' ? 'Scheduled Disconnect' : todoType,
                  targetUserId: todoUserId,
                  targetSpeedMbps: todoType === 'Scheduled Package Change' ? Number(todoSpeed) : undefined,
                  dueAt: new Date(todoDueAt).toISOString(),
                  assignedTo: todoAssignee,
                });
                onNotify('Task / scheduled action saved.');
                setTodoTitle('');
                onRefresh();
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'Failed to create task');
              }
            }}
            className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-3"
          >
            <input
              type="text"
              required
              placeholder="Action description (e.g. Upgrade FC-1003 to 70 Mbps)"
              value={todoTitle}
              onChange={(e) => setTodoTitle(e.target.value)}
              className={`${inputCls} sm:col-span-2`}
            />
            <select
              value={todoType}
              onChange={(e) => setTodoType(e.target.value as TodoTask['type'])}
              className={inputCls}
            >
              <option value="Task">Field / NOC Task</option>
              <option value="Scheduled Disconnect">Scheduled Disconnect</option>
              <option value="Scheduled Package Change">Scheduled Package Change</option>
            </select>
            <input
              type="text"
              placeholder="Target User ID (FC-1003)"
              value={todoUserId}
              onChange={(e) => setTodoUserId(e.target.value.toUpperCase())}
              className={`${inputCls} font-mono`}
            />
            <input
              type="datetime-local"
              value={todoDueAt}
              onChange={(e) => setTodoDueAt(e.target.value)}
              className={`${inputCls} font-mono`}
            />
            <div className="flex gap-2">
              {todoType === 'Scheduled Package Change' && (
                <input
                  type="number"
                  placeholder="Mbps"
                  value={todoSpeed}
                  onChange={(e) => setTodoSpeed(e.target.value)}
                  className={`${inputCls} w-20 font-mono`}
                />
              )}
              <button
                type="submit"
                className="flex-1 rounded-lg bg-cyan-600 px-3 py-2 text-xs font-bold text-white hover:bg-cyan-500"
              >
                Add Action
              </button>
            </div>
          </form>
        </div>

        <div className="noc-card rounded-xl p-6 divide-y divide-slate-800/70">
          {filteredTodos.map((t) => (
            <div key={t.id} className="flex flex-wrap items-center justify-between gap-3 py-3 text-xs">
              <label className="flex items-start gap-3 cursor-pointer">
                <input
                  type="checkbox"
                  checked={t.completed}
                  onChange={async () => {
                    if (!requireTokenOrNotify()) return;
                    await ispApi.toggleTodo(token, t.id);
                    onRefresh();
                  }}
                  className="mt-0.5 h-4 w-4 accent-cyan-500"
                />
                <div>
                  <div className={`font-semibold ${t.completed ? 'line-through text-slate-500' : 'text-slate-100'}`}>
                    {t.title}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-400">
                    {t.type} {t.targetUserId ? `· ${t.targetUserId}` : ''} · Due {new Date(t.dueAt).toLocaleString()} · Assigned: {t.assignedTo}
                  </div>
                </div>
              </label>
              <span className={`font-semibold ${t.completed ? 'text-emerald-400' : 'text-amber-400'}`}>
                {t.completed ? 'Completed' : 'Pending'}
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  }

  // 10. PAYMENT SEARCH
  if (nav === 'payment-search') {
    const filteredTx = transactions.filter((t) => {
      if (payGatewayFilter !== 'ALL' && t.gateway !== payGatewayFilter) return false;
      const q = paySearch.trim().toLowerCase();
      if (!q) return true;
      return (
        t.trxId.toLowerCase().includes(q) ||
        t.userId.toLowerCase().includes(q) ||
        t.subscriberName.toLowerCase().includes(q) ||
        (t.mobileNumber || '').includes(q)
      );
    });

    return (
      <div className="noc-card rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
              <Search className="h-4 w-4 text-cyan-400" />
              <span>Payment Search & Printable Invoice Export ({filteredTx.length})</span>
            </h3>
            <p className="text-xs text-slate-400">
              Search bKash / Nagad / Rocket TrxID, User ID, mobile number, or adjustment reason
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={paySearch}
              onChange={(e) => setPaySearch(e.target.value)}
              placeholder="TrxID, FC-1001, phone..."
              className="w-56 rounded-lg border border-slate-700 bg-[#090d16] px-3 py-1.5 text-xs text-slate-100"
            />
            <select
              value={payGatewayFilter}
              onChange={(e) => setPayGatewayFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-1.5 text-xs text-slate-100"
            >
              <option value="ALL">All Gateways</option>
              <option value="bKash">bKash</option>
              <option value="Nagad">Nagad</option>
              <option value="Rocket">Rocket</option>
              <option value="Cash">Cash / Reseller</option>
              <option value="System Adjustment">System Adjustment</option>
              <option value="Wallet Transfer">Wallet Transfer</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3 font-medium">TrxID</th>
                <th className="py-2 pr-3 font-medium">User / Customer</th>
                <th className="py-2 pr-3 font-medium">Gateway</th>
                <th className="py-2 pr-3 font-medium">Notes</th>
                <th className="py-2 pr-3 font-medium text-right">Amount</th>
                <th className="py-2 text-right font-medium">Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredTx.map((tx) => {
                const sub = subscribers.find((s) => s.userId === tx.userId) || null;
                return (
                  <tr key={tx.id}>
                    <td className="py-2.5 pr-3 font-mono font-bold text-cyan-300">{tx.trxId}</td>
                    <td className="py-2.5 pr-3">
                      <span className="font-mono font-semibold text-slate-200">{tx.userId}</span> ·{' '}
                      <span className="text-slate-300">{tx.subscriberName}</span>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">{tx.gateway}</td>
                    <td className="py-2.5 pr-3 text-slate-400">{tx.reason}</td>
                    <td className="py-2.5 pr-3 text-right font-mono font-bold text-emerald-400 tabular-nums">
                      ৳{tx.amount.toLocaleString()}
                    </td>
                    <td className="py-2.5 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenInvoice(sub, tx)}
                        className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:border-cyan-500/40"
                      >
                        <Receipt className="h-3 w-3" />
                        <span>PDF / Print</span>
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // 11. CHANGE PASS
  if (nav === 'change-pass') {
    return (
      <div className="noc-card rounded-xl p-6 max-w-lg space-y-4">
        <div className="border-b border-slate-800 pb-3">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
            <KeyRound className="h-4 w-4 text-cyan-400" />
            <span>Change Account Passcode / PIN</span>
          </h3>
          <p className="text-xs text-slate-400">
            Signed in as <strong className="text-slate-200">{actorName}</strong> ({role})
          </p>
        </div>

        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!requireTokenOrNotify()) return;
            if (newPass !== confirmPass) {
              onNotify('New passcode and confirmation do not match.');
              return;
            }
            try {
              const res = await ispApi.changePassword(token, curPass, newPass);
              onNotify(res.message);
              setCurPass('');
              setNewPass('');
              setConfirmPass('');
            } catch (err) {
              onNotify(err instanceof Error ? err.message : 'Passcode update failed');
            }
          }}
          className="space-y-3"
        >
          <div>
            <label className="block text-xs font-semibold text-slate-300">Current Passcode / PIN</label>
            <input
              type="password"
              required
              value={curPass}
              onChange={(e) => setCurPass(e.target.value)}
              className={`${inputCls} mt-1 font-mono`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300">New Passcode / PIN</label>
            <input
              type="password"
              required
              minLength={4}
              value={newPass}
              onChange={(e) => setNewPass(e.target.value)}
              className={`${inputCls} mt-1 font-mono`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300">Confirm New Passcode</label>
            <input
              type="password"
              required
              minLength={4}
              value={confirmPass}
              onChange={(e) => setConfirmPass(e.target.value)}
              className={`${inputCls} mt-1 font-mono`}
            />
          </div>
          <button
            type="submit"
            className="rounded-lg bg-cyan-600 px-5 py-2 text-xs font-bold text-white hover:bg-cyan-500"
          >
            Update Passcode
          </button>
        </form>
      </div>
    );
  }

  // 12. AUTHENTICATOR APP (2FA TOTP QR)
  if (nav === 'authenticator-app') {
    return (
      <div className="noc-card rounded-xl p-6 max-w-2xl space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
              <QrCode className="h-4 w-4 text-cyan-400" />
              <span>Authenticator App Two-Factor Security (TOTP)</span>
            </h3>
            <p className="text-xs text-slate-400">
              Scan with Google Authenticator, Authy, or Microsoft Authenticator to protect Head Ops master login
            </p>
          </div>
          <span
            className={`font-mono text-xs font-bold ${
              twoFaEnabled ? 'text-emerald-400' : 'text-amber-400'
            }`}
          >
            {twoFaEnabled ? '2FA ACTIVE' : '2FA INACTIVE'}
          </span>
        </div>

        {!token ? (
          <div className="rounded-lg border border-amber-500/30 bg-amber-950/20 p-4 text-xs text-amber-200 flex items-center justify-between gap-3">
            <span>Sign in to view your live TOTP QR enrollment secret.</span>
            <button
              type="button"
              onClick={onOpenAuth}
              className="rounded-lg bg-cyan-600 px-3 py-1.5 font-semibold text-white"
            >
              Sign In
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-6 sm:grid-cols-12 items-center">
            <div className="sm:col-span-5 flex flex-col items-center rounded-xl border border-slate-800 bg-[#090f1d] p-4">
              <canvas ref={qrCanvasRef} className="rounded-lg border border-slate-700" />
              <div className="mt-3 flex items-center gap-1.5 font-mono text-[11px] text-slate-300">
                <span>{twoFaSecret || 'Loading...'}</span>
                {twoFaSecret && (
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard.writeText(twoFaSecret);
                      onNotify('TOTP secret key copied to clipboard.');
                    }}
                    className="text-cyan-400 hover:text-cyan-300"
                    title="Copy secret key"
                  >
                    <Copy className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>

            <div className="sm:col-span-7 space-y-4">
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  try {
                    const res = await ispApi.verify2fa(token, {
                      action: 'enable',
                      code: twoFaCode,
                    });
                    setTwoFaEnabled(res.enabled);
                    onNotify(res.message);
                    setTwoFaCode('');
                    onRefresh();
                  } catch (err) {
                    onNotify(err instanceof Error ? err.message : '2FA verification failed');
                  }
                }}
                className="space-y-3"
              >
                <label className="block text-xs font-semibold text-slate-300">
                  Enter 6-Digit Verification Code from App
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  required
                  maxLength={6}
                  placeholder="123456"
                  value={twoFaCode}
                  onChange={(e) => setTwoFaCode(e.target.value)}
                  className={`${inputCls} font-mono text-base tracking-widest`}
                />
                <div className="flex flex-wrap gap-2">
                  <button
                    type="submit"
                    className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500"
                  >
                    Verify & Enable 2FA
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      const res = await ispApi.verify2fa(token, { action: 'rotate' });
                      if (res.secret) setTwoFaSecret(res.secret);
                      if (res.otpauthUri) setTwoFaUri(res.otpauthUri);
                      setTwoFaEnabled(false);
                      onNotify(res.message);
                    }}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
                  >
                    Rotate Key
                  </button>
                  {twoFaEnabled && (
                    <button
                      type="button"
                      onClick={async () => {
                        const res = await ispApi.verify2fa(token, { action: 'disable' });
                        setTwoFaEnabled(false);
                        onNotify(res.message);
                        onRefresh();
                      }}
                      className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300"
                    >
                      Disable 2FA
                    </button>
                  )}
                </div>
              </form>
            </div>
          </div>
        )}
      </div>
    );
  }

  // 13. DOWNLOAD RUSTDESK (BDIX)
  if (nav === 'rustdesk-bdix') {
    const bdixRelay = 'bdix-relay.alobd.com';
    return (
      <div className="noc-card rounded-xl p-6 max-w-2xl space-y-5">
        <div className="border-b border-slate-800 pb-4">
          <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
            <Download className="h-4 w-4 text-cyan-400" />
            <span>Download RustDesk Remote Support Client (BDIX Local Speed)</span>
          </h3>
          <p className="text-xs text-slate-400">
            Low-latency BDIX-peered remote desktop utility for engineer router troubleshooting & ONU Wi-Fi setup
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-4 space-y-2">
            <div className="text-xs font-bold text-slate-100">Windows x64 Portable (BDIX Mirror)</div>
            <div className="font-mono text-[11px] text-slate-400">v1.3.2 · 18.4 MB · Zero-Config</div>
            <a
              href="https://github.com/rustdesk/rustdesk/releases/latest"
              target="_blank"
              rel="noreferrer"
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-cyan-500"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download RustDesk Installer</span>
              <ExternalLink className="h-3 w-3" />
            </a>
          </div>

          <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-4 space-y-2">
            <div className="text-xs font-bold text-slate-100">BDIX Relay Server Configuration</div>
            <div className="font-mono text-xs text-cyan-300">{bdixRelay}:21116</div>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard.writeText(bdixRelay);
                onNotify(`Copied BDIX RustDesk ID/Relay server (${bdixRelay}).`);
              }}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
            >
              <Copy className="h-3.5 w-3.5" />
              <span>Copy BDIX Relay Host</span>
            </button>
          </div>
        </div>
      </div>
    );
  }

  return null;
};

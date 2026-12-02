import React, { useState } from 'react';
import {
  ArrowLeftRight,
  Check,
  Copy,
  Cpu,
  CreditCard,
  ExternalLink,
  Globe,
  Plus,
  RefreshCw,
  Router as RouterIcon,
  Server,
  ShieldCheck,
  SlidersHorizontal,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { ispApi } from '../../api/client';
import {
  BillingTransaction,
  ConnectionType,
  MikrotikRouter,
  OltDevice,
  OpticalSplitter,
  PackagePlan,
  PortalRole,
  StaffAccount,
  Subscriber,
  WorkspaceData,
} from '../../types';
import { buildPortalPath, getAbsolutePortalUrl, PORTAL_META } from '../../utils/portalRouting';
import {
  ConnectionMixChart,
  NetworkThroughputChart,
  OpticalLaserChart,
  RevenueCollectionChart,
} from '../TelemetryCharts';
import { SystemSettingsPanel } from '../SystemSettingsPanel';

interface SystemPortalProps {
  token: string;
  activeTab: 'overview' | 'network' | 'subscribers' | 'staff' | 'ledger' | 'settings';
  data: WorkspaceData;
  onRefresh: () => void;
  onNotify: (msg: string) => void;
  onOpenNewSubscriber: () => void;
  onEditSubscriber: (sub: Subscriber) => void;
  onOpenAdjustBill: (userId?: string) => void;
  onOpenTransfer: () => void;
  onOpenPayBill: (userId?: string) => void;
  onSwitchPortal: (role: PortalRole, userId?: string) => void;
  onOpenAuth?: () => void;
  onSecretPathChange?: (newPath: string, enforceSecretPath: boolean) => void;
}

export const SystemPortal: React.FC<SystemPortalProps> = ({
  token,
  activeTab,
  data,
  onRefresh,
  onNotify,
  onOpenNewSubscriber,
  onEditSubscriber,
  onOpenAdjustBill,
  onOpenTransfer,
  onOpenPayBill,
  onSwitchPortal,
  onOpenAuth,
  onSecretPathChange,
}) => {
  const routers: MikrotikRouter[] = data.routers || [];
  const olts: OltDevice[] = data.olts || [];
  const splitters: OpticalSplitter[] = data.splitters || [];
  const subscribers: Subscriber[] = data.subscribers || [];
  const staff: StaffAccount[] = data.staff || [];
  const transactions: BillingTransaction[] = data.transactions || [];
  const speedTests = data.speedTests || [];
  const packages: PackagePlan[] = data.packages || [];
  const ispProfile = data.ispProfile;
  const systemWallet = data.systemWalletBalance ?? 0;

  const [copiedRole, setCopiedRole] = useState<PortalRole | null>(null);
  const [testingRouterId, setTestingRouterId] = useState<string | null>(null);
  const [pollingOltId, setPollingOltId] = useState<string | null>(null);
  const [checkingAlobd, setCheckingAlobd] = useState(false);
  const [editingProfile, setEditingProfile] = useState(false);
  const [profCompany, setProfCompany] = useState(ispProfile?.companyName || 'Alo Communications Limited');
  const [profPortalUrl, setProfPortalUrl] = useState(ispProfile?.portalUrl || 'https://portal.alobd.com');
  const [profSelfcareUrl, setProfSelfcareUrl] = useState(ispProfile?.selfcareUrl || 'https://selfcare.alobd.com');
  const [profHotline, setProfHotline] = useState(ispProfile?.hotline || '16715 / 09699 666 999');
  const [profEmail, setProfEmail] = useState(ispProfile?.supportEmail || 'info@alobd.com');
  const [profRadiusIp, setProfRadiusIp] = useState(ispProfile?.radiusServerIp || '103.145.120.10');
  const [profAutoSuspend, setProfAutoSuspend] = useState(ispProfile?.autoSuspendOnDue ?? true);

  // Add Package state
  const [showPkgForm, setShowPkgForm] = useState(false);
  const [pkgName, setPkgName] = useState('');
  const [pkgMbps, setPkgMbps] = useState('50');
  const [pkgFee, setPkgFee] = useState('900');
  const [pkgType, setPkgType] = useState<ConnectionType>('PPPoE');

  // Add MikroTik form state
  const [showRouterForm, setShowRouterForm] = useState(false);
  const [rtName, setRtName] = useState('');
  const [rtHost, setRtHost] = useState('');
  const [rtUser, setRtUser] = useState('admin');
  const [rtPass, setRtPass] = useState('');
  const [rtModel, setRtModel] = useState('MikroTik CCR2004');
  const [rtZone, setRtZone] = useState('Dhaka Core');

  // Add OLT form state
  const [showOltForm, setShowOltForm] = useState(false);
  const [oltName, setOltName] = useState('');
  const [oltVendor, setOltVendor] = useState<OltDevice['vendor']>('VSOL');
  const [oltPonType, setOltPonType] = useState<'GPON' | 'EPON'>('GPON');
  const [oltIp, setOltIp] = useState('172.16.30.2');
  const [oltPorts, setOltPorts] = useState('8');
  const [oltLocation, setOltLocation] = useState('Uttara POP Room');

  // Add Staff form state
  const [showStaffForm, setShowStaffForm] = useState(false);
  const [stUsername, setStUsername] = useState('');
  const [stName, setStName] = useState('');
  const [stRole, setStRole] = useState<'admin' | 'engineer' | 'reseller'>('admin');
  const [stPass, setStPass] = useState('');
  const [stZone, setStZone] = useState('Dhaka');
  const [stPhone, setStPhone] = useState('017');
  const [stWallet, setStWallet] = useState('5000');
  const [stCommission, setStCommission] = useState('15');

  const [subFilter, setSubFilter] = useState<'All' | 'PPPoE' | 'Static' | 'Corporate' | 'Home'>('All');
  const [search, setSearch] = useState('');

  const totalDue = subscribers.reduce((sum, s) => sum + s.dueAmount, 0);
  const monthlyMrr = subscribers.reduce((sum, s) => sum + s.monthlyFee, 0);
  const weakOrLosCount = subscribers.filter((s) => s.opticalHealth !== 'Optimal').length;

  const inputCls =
    'rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none';

  async function handleCheckAlobd() {
    setCheckingAlobd(true);
    try {
      const res = await ispApi.checkAlobdPortal(token);
      onNotify(res.message);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Portal check failed');
    } finally {
      setCheckingAlobd(false);
    }
  }

  async function handleSaveProfile(e: React.FormEvent) {
    e.preventDefault();
    try {
      await ispApi.updateIspProfile(token, {
        companyName: profCompany,
        portalUrl: profPortalUrl,
        selfcareUrl: profSelfcareUrl,
        hotline: profHotline,
        supportEmail: profEmail,
        radiusServerIp: profRadiusIp,
        autoSuspendOnDue: profAutoSuspend,
      });
      onNotify('AloBD Portal & RADIUS configuration updated.');
      setEditingProfile(false);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save profile');
    }
  }

  async function handleCreatePackage(e: React.FormEvent) {
    e.preventDefault();
    try {
      const created = await ispApi.createPackage(token, {
        name: pkgName,
        speedMbps: Number(pkgMbps),
        monthlyFee: Number(pkgFee),
        connectionType: pkgType,
        contentionRatio: pkgType === 'Corporate' ? '1:1' : '1:8',
      });
      onNotify(`Package '${created.name}' (${created.speedMbps} Mbps · ৳${created.monthlyFee}) added.`);
      setShowPkgForm(false);
      setPkgName('');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create package');
    }
  }

  async function handleTestRouter(id: string) {
    setTestingRouterId(id);
    try {
      const res = await ispApi.testRouter(token, id);
      onNotify(res.sync.message);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Router test failed');
    } finally {
      setTestingRouterId(null);
    }
  }

  async function handlePollOlt(id: string) {
    setPollingOltId(id);
    try {
      const res = await ispApi.pollOlt(token, id);
      onNotify(`Polled ${res.olt.name}: refreshed optical laser readings for ${res.updatedCount} ONUs.`);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'OLT poll failed');
    } finally {
      setPollingOltId(null);
    }
  }

  async function handleCreateRouter(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await ispApi.addRouter(token, {
        name: rtName,
        host: rtHost,
        apiPort: 8728,
        restPort: 443,
        useSsl: true,
        username: rtUser,
        password: rtPass,
        zone: rtZone,
        model: rtModel,
      });
      onNotify(`Router ${res.router.name} saved. ${res.sync.message}`);
      setShowRouterForm(false);
      setRtName('');
      setRtHost('');
      setRtPass('');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add router');
    }
  }

  async function handleCreateOlt(e: React.FormEvent) {
    e.preventDefault();
    try {
      const olt = await ispApi.addOlt(token, {
        name: oltName,
        vendor: oltVendor,
        model: `${oltVendor} ${oltPorts}-PON ${oltPonType}`,
        ponType: oltPonType,
        ipAddress: oltIp,
        totalPonPorts: Number(oltPorts),
        uplinkRouterId: routers[0]?.id || '',
        txPowerDbm: 4.8,
        location: oltLocation,
      });
      onNotify(`OLT ${olt.name} added to network inventory.`);
      setShowOltForm(false);
      setOltName('');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add OLT');
    }
  }

  async function handleCreateStaff(e: React.FormEvent) {
    e.preventDefault();
    try {
      const created = await ispApi.createStaff(token, {
        username: stUsername,
        fullName: stName,
        role: stRole,
        password: stPass,
        zone: stZone,
        phone: stPhone,
        walletBalance: Number(stWallet),
        commissionPct: stRole === 'reseller' ? Number(stCommission) : undefined,
      });
      onNotify(`Created ${created.role} account '${created.username}'.`);
      setShowStaffForm(false);
      setStUsername('');
      setStName('');
      setStPass('');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create staff');
    }
  }

  const filteredSubs = subscribers.filter((s) => {
    const matchesType = subFilter === 'All' || s.connectionType === subFilter;
    const q = search.trim().toLowerCase();
    const matchesQ =
      !q ||
      s.userId.toLowerCase().includes(q) ||
      s.fullName.toLowerCase().includes(q) ||
      s.pppoeUsername.toLowerCase().includes(q) ||
      s.staticIp.toLowerCase().includes(q);
    return matchesType && matchesQ;
  });

  if (activeTab === 'settings') {
    return (
      <SystemSettingsPanel
        token={token}
        role={data.role}
        onNotify={onNotify}
        onRefresh={onRefresh}
        onOpenAuth={onOpenAuth}
        onSecretPathChange={onSecretPathChange}
      />
    );
  }

  if (activeTab === 'overview') {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <div className="noc-card rounded-xl p-5">
            <div className="text-xs font-medium text-slate-400">System Master Wallet</div>
            <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
              ৳{systemWallet.toLocaleString()}
            </div>
            <div className="mt-2 flex items-center justify-between text-xs text-slate-400">
              <span>Master Reserve</span>
              <button
                type="button"
                onClick={onOpenTransfer}
                className="font-semibold text-cyan-400 hover:underline"
              >
                Transfer Funds
              </button>
            </div>
          </div>

          <div className="noc-card rounded-xl p-5">
            <div className="text-xs font-medium text-slate-400">Provisioned Subscribers</div>
            <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
              {subscribers.length}
            </div>
            <div className="mt-2 text-xs text-slate-400 tabular-nums">
              PPPoE {subscribers.filter((s) => s.connectionType === 'PPPoE').length} · Static{' '}
              {subscribers.filter((s) => s.connectionType === 'Static').length} · Corp{' '}
              {subscribers.filter((s) => s.connectionType === 'Corporate').length} · Home{' '}
              {subscribers.filter((s) => s.connectionType === 'Home').length}
            </div>
          </div>

          <div className="noc-card rounded-xl p-5">
            <div className="text-xs font-medium text-slate-400">Monthly Billing & Outstanding</div>
            <div className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
              ৳{monthlyMrr.toLocaleString()}
            </div>
            <div className="mt-2 text-xs font-medium text-amber-400 tabular-nums">
              Pending Due: ৳{totalDue.toLocaleString()}
            </div>
          </div>

          <div className="noc-card rounded-xl p-5">
            <div className="text-xs font-medium text-slate-400">MikroTik & OLT Optical Health</div>
            <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
              {routers.length} Routers · {olts.length} OLTs
            </div>
            <div className="mt-2 text-xs text-slate-400 tabular-nums">
              {splitters.length} Splitters ·{' '}
              <span className={weakOrLosCount > 0 ? 'font-semibold text-amber-400' : 'text-emerald-400'}>
                {weakOrLosCount} Optical Alerts
              </span>
            </div>
          </div>
        </div>

        {/* Telemetry & Analytics Charts */}
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <NetworkThroughputChart
              subscribers={subscribers}
              routers={routers}
              speedTests={speedTests}
            />
          </div>
          <div className="lg:col-span-5">
            <ConnectionMixChart subscribers={subscribers} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <RevenueCollectionChart transactions={transactions} subscribers={subscribers} />
          </div>
          <div className="lg:col-span-5">
            <OpticalLaserChart
              subscribers={subscribers}
              onSelectSubscriber={(sub) => onEditSubscriber(sub)}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="noc-card rounded-xl p-6 lg:col-span-7">
            <div className="flex items-center justify-between border-b border-slate-800 pb-4">
              <div>
                <h3 className="text-base font-semibold text-slate-100">
                  Core MikroTik & OLT Infrastructure
                </h3>
                <p className="text-xs text-slate-400">
                  Live RouterOS API & PON optical uplink status
                </p>
              </div>
              <button
                type="button"
                onClick={onOpenNewSubscriber}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
              >
                <UserPlus className="h-3.5 w-3.5" />
                <span>Provision User</span>
              </button>
            </div>

            <div className="mt-4 divide-y divide-slate-800/80">
              {routers.map((r) => (
                <div key={r.id} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                      <RouterIcon className="h-4 w-4 text-cyan-400" />
                      <span>{r.name}</span>
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-slate-400 tabular-nums">
                      {r.host}:{r.apiPort} · {r.model} · CPU {r.cpuLoad}% · {r.activePppoeSessions} sessions
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span
                      className={`text-xs font-semibold ${
                        r.status === 'Connected' ? 'text-emerald-400' : 'text-amber-400'
                      }`}
                    >
                      {r.status}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleTestRouter(r.id)}
                      disabled={testingRouterId === r.id}
                      className="rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
                    >
                      {testingRouterId === r.id ? 'Testing...' : 'Sync API'}
                    </button>
                  </div>
                </div>
              ))}

              {olts.map((o) => (
                <div key={o.id} className="flex flex-wrap items-center justify-between gap-4 py-3.5">
                  <div>
                    <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
                      <Server className="h-4 w-4 text-sky-400" />
                      <span>{o.name}</span>
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-slate-400 tabular-nums">
                      {o.ipAddress} · {o.vendor} {o.ponType} · {o.activeOnus} ONUs · Tx +{o.txPowerDbm} dBm
                    </div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-xs font-semibold text-emerald-400">{o.status}</span>
                    <button
                      type="button"
                      onClick={() => handlePollOlt(o.id)}
                      disabled={pollingOltId === o.id}
                      className="rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
                    >
                      {pollingOltId === o.id ? 'Polling...' : 'Poll Lasers'}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="noc-card rounded-xl p-6 lg:col-span-5">
            <h3 className="text-base font-semibold text-slate-100">Direct Portal Links & Master Control</h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Click any portal link to open it directly, open in a new tab, or copy its URL for staff/clients
            </p>

            <div className="mt-4 grid grid-cols-1 gap-2.5">
              {(
                [
                  {
                    role: 'admin' as PortalRole,
                    title: 'Open Admin Portal',
                    desc: 'Subscribers, manual billing & transfers',
                    icon: <Users className="h-4 w-4 text-cyan-400" />,
                  },
                  {
                    role: 'engineer' as PortalRole,
                    title: 'Open Engineer Portal',
                    desc: 'ONU laser dBm, splitters & fiber km',
                    icon: <Cpu className="h-4 w-4 text-amber-400" />,
                  },
                  {
                    role: 'client' as PortalRole,
                    title: 'Open Client Portal',
                    desc: `bKash/Nagad selfcare & speed check (${subscribers[0]?.userId || 'FC-1001'})`,
                    userId: subscribers[0]?.userId,
                    icon: <CreditCard className="h-4 w-4 text-[#f43f8e]" />,
                  },
                ] as Array<{
                  role: PortalRole;
                  title: string;
                  desc: string;
                  userId?: string;
                  icon: React.ReactNode;
                }>
              ).map((item) => {
                const href = buildPortalPath(item.role, item.userId);
                return (
                  <div
                    key={item.role}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#090f1d] px-3.5 py-2.5 hover:border-slate-700"
                  >
                    <a
                      href={href}
                      onClick={(e) => {
                        if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                          e.preventDefault();
                          onSwitchPortal(item.role, item.userId);
                        }
                      }}
                      className="flex min-w-0 flex-1 items-center gap-3 text-left"
                    >
                      {item.icon}
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="text-sm font-semibold text-slate-100">{item.title}</span>
                          <span className="font-mono text-[11px] text-cyan-400">{PORTAL_META[item.role].path}</span>
                        </div>
                        <div className="truncate text-xs text-slate-400">{item.desc}</div>
                      </div>
                    </a>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        title={`Copy ${PORTAL_META[item.role].title} link`}
                        onClick={() => {
                          const url = getAbsolutePortalUrl(item.role, item.userId);
                          void navigator.clipboard?.writeText(url);
                          setCopiedRole(item.role);
                          setTimeout(() => setCopiedRole(null), 1800);
                          onNotify(`Copied ${PORTAL_META[item.role].title} link: ${url}`);
                        }}
                        className="rounded-md border border-slate-700 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        {copiedRole === item.role ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                      <a
                        href={href}
                        target="_blank"
                        rel="noopener noreferrer"
                        title={`Open ${PORTAL_META[item.role].title} in new tab`}
                        className="rounded-md border border-slate-700 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                      >
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-4 grid grid-cols-2 gap-2.5 border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={() => onOpenAdjustBill()}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
              >
                <SlidersHorizontal className="h-3.5 w-3.5" />
                <span>Adjust Bill</span>
              </button>
              <button
                type="button"
                onClick={onOpenTransfer}
                className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>Transfer Balance</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'network') {
    return (
      <div className="space-y-6">
        <div className="noc-card rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-100">MikroTik RouterOS Gateways</h3>
              <p className="text-xs text-slate-400">
                Manage RouterOS API/REST endpoints for PPPoE, Static, Corporate, and Home queues
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowRouterForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Connect MikroTik Router</span>
            </button>
          </div>

          {showRouterForm && (
            <form
              onSubmit={handleCreateRouter}
              className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-800 bg-[#090f1d] p-4 sm:grid-cols-3"
            >
              <input
                type="text"
                required
                placeholder="Router Name (e.g. CCR-Uttara-01)"
                value={rtName}
                onChange={(e) => setRtName(e.target.value)}
                className={inputCls}
              />
              <input
                type="text"
                required
                placeholder="Router Public/VPN IP"
                value={rtHost}
                onChange={(e) => setRtHost(e.target.value)}
                className={`${inputCls} font-mono`}
              />
              <input
                type="text"
                placeholder="Zone (e.g. Uttara Sector 7)"
                value={rtZone}
                onChange={(e) => setRtZone(e.target.value)}
                className={inputCls}
              />
              <input
                type="text"
                required
                placeholder="API Username"
                value={rtUser}
                onChange={(e) => setRtUser(e.target.value)}
                className={`${inputCls} font-mono`}
              />
              <input
                type="password"
                placeholder="API Password"
                value={rtPass}
                onChange={(e) => setRtPass(e.target.value)}
                className={inputCls}
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Model"
                  value={rtModel}
                  onChange={(e) => setRtModel(e.target.value)}
                  className={`flex-1 ${inputCls}`}
                />
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Router Identity</th>
                  <th className="py-2.5 pr-4 font-medium">Host / API</th>
                  <th className="py-2.5 pr-4 font-medium">Zone</th>
                  <th className="py-2.5 pr-4 font-medium text-right">CPU</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Active Sessions</th>
                  <th className="py-2.5 pr-4 font-medium">Status</th>
                  <th className="py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {routers.map((r) => (
                  <tr key={r.id} className="hover:bg-slate-800/35">
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-slate-100">{r.name}</div>
                      <div className="text-slate-400">
                        {r.model} · ROS {r.rosVersion}
                      </div>
                    </td>
                    <td className="py-3 pr-4 font-mono text-slate-300 tabular-nums">
                      {r.host}:{r.apiPort}
                    </td>
                    <td className="py-3 pr-4 text-slate-400">{r.zone}</td>
                    <td className="py-3 pr-4 text-right font-mono text-slate-200 tabular-nums">{r.cpuLoad}%</td>
                    <td className="py-3 pr-4 text-right font-mono text-cyan-300 tabular-nums">
                      {r.activePppoeSessions}
                    </td>
                    <td className="py-3 pr-4">
                      <span
                        className={`font-semibold ${
                          r.status === 'Connected' ? 'text-emerald-400' : 'text-amber-400'
                        }`}
                      >
                        {r.status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleTestRouter(r.id)}
                        disabled={testingRouterId === r.id}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
                      >
                        <RefreshCw
                          className={`h-3 w-3 ${testingRouterId === r.id ? 'animate-spin' : ''}`}
                        />
                        <span>Test & Sync</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="noc-card rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-100">GPON / EPON OLT Devices</h3>
              <p className="text-xs text-slate-400">
                Optical Line Terminals connected to field splitters and customer ONUs (VSOL, BDCOM, TBS)
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowOltForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/25"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add OLT Device</span>
            </button>
          </div>

          {showOltForm && (
            <form
              onSubmit={handleCreateOlt}
              className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-800 bg-[#090f1d] p-4 sm:grid-cols-3"
            >
              <input
                type="text"
                required
                placeholder="OLT Name (e.g. OLT-Uttara-01)"
                value={oltName}
                onChange={(e) => setOltName(e.target.value)}
                className={inputCls}
              />
              <select
                value={oltVendor}
                onChange={(e) => setOltVendor(e.target.value as OltDevice['vendor'])}
                className={inputCls}
              >
                <option value="VSOL">VSOL</option>
                <option value="BDCOM">BDCOM</option>
                <option value="TBS">TBS</option>
                <option value="Huawei">Huawei</option>
                <option value="ZTE">ZTE</option>
                <option value="C-Data">C-Data</option>
              </select>
              <select
                value={oltPonType}
                onChange={(e) => setOltPonType(e.target.value as 'GPON' | 'EPON')}
                className={inputCls}
              >
                <option value="GPON">GPON</option>
                <option value="EPON">EPON</option>
              </select>
              <input
                type="text"
                required
                placeholder="Management IP"
                value={oltIp}
                onChange={(e) => setOltIp(e.target.value)}
                className={`${inputCls} font-mono`}
              />
              <input
                type="number"
                min={2}
                max={16}
                placeholder="PON Ports"
                value={oltPorts}
                onChange={(e) => setOltPorts(e.target.value)}
                className={`${inputCls} font-mono`}
              />
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="POP Location"
                  value={oltLocation}
                  onChange={(e) => setOltLocation(e.target.value)}
                  className={`flex-1 ${inputCls}`}
                />
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  Save
                </button>
              </div>
            </form>
          )}

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">OLT Name</th>
                  <th className="py-2.5 pr-4 font-medium">Vendor / PON</th>
                  <th className="py-2.5 pr-4 font-medium">Management IP</th>
                  <th className="py-2.5 pr-4 font-medium text-right">PON Tx</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Active ONUs</th>
                  <th className="py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {olts.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-800/35">
                    <td className="py-3 pr-4">
                      <div className="font-semibold text-slate-100">{o.name}</div>
                      <div className="text-slate-400">{o.location}</div>
                    </td>
                    <td className="py-3 pr-4 text-slate-300">
                      {o.vendor} · {o.ponType} ({o.totalPonPorts} PON)
                    </td>
                    <td className="py-3 pr-4 font-mono text-slate-300">{o.ipAddress}</td>
                    <td className="py-3 pr-4 text-right font-mono text-emerald-400 tabular-nums">
                      +{o.txPowerDbm.toFixed(1)} dBm
                    </td>
                    <td className="py-3 pr-4 text-right font-mono text-slate-200 tabular-nums">{o.activeOnus}</td>
                    <td className="py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handlePollOlt(o.id)}
                        disabled={pollingOltId === o.id}
                        className="rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
                      >
                        {pollingOltId === o.id ? 'Polling ONUs...' : 'Poll ONU Lasers'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* AloBD Portal & RADIUS Bridge Configuration */}
        {ispProfile && (
          <div className="noc-card rounded-xl p-6">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <h3 className="flex items-center gap-2 text-base font-semibold text-slate-100">
                  <Globe className="h-4 w-4 text-cyan-400" />
                  <span>AloBD Portal & RADIUS Sync ({ispProfile.portalUrl.replace('https://', '')})</span>
                </h3>
                <p className="text-xs text-slate-400">
                  Linked billing & customer self-care endpoints ({ispProfile.companyName})
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingProfile((v) => !v)}
                  className="rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
                >
                  {editingProfile ? 'Cancel Edit' : 'Configure Portal'}
                </button>
                <button
                  type="button"
                  onClick={handleCheckAlobd}
                  disabled={checkingAlobd}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${checkingAlobd ? 'animate-spin' : ''}`} />
                  <span>{checkingAlobd ? 'Checking...' : 'Verify portal.alobd.com'}</span>
                </button>
              </div>
            </div>

            {editingProfile ? (
              <form
                onSubmit={handleSaveProfile}
                className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-800 bg-[#090f1d] p-4 sm:grid-cols-3"
              >
                <input
                  type="text"
                  required
                  value={profCompany}
                  onChange={(e) => setProfCompany(e.target.value)}
                  placeholder="ISP Company Name"
                  className={inputCls}
                />
                <input
                  type="url"
                  required
                  value={profPortalUrl}
                  onChange={(e) => setProfPortalUrl(e.target.value)}
                  placeholder="https://portal.alobd.com"
                  className={`${inputCls} font-mono`}
                />
                <input
                  type="url"
                  required
                  value={profSelfcareUrl}
                  onChange={(e) => setProfSelfcareUrl(e.target.value)}
                  placeholder="https://selfcare.alobd.com"
                  className={`${inputCls} font-mono`}
                />
                <input
                  type="text"
                  value={profHotline}
                  onChange={(e) => setProfHotline(e.target.value)}
                  placeholder="Support Hotline"
                  className={`${inputCls} font-mono`}
                />
                <input
                  type="email"
                  value={profEmail}
                  onChange={(e) => setProfEmail(e.target.value)}
                  placeholder="Support Email"
                  className={`${inputCls} font-mono`}
                />
                <input
                  type="text"
                  value={profRadiusIp}
                  onChange={(e) => setProfRadiusIp(e.target.value)}
                  placeholder="RADIUS Server IP"
                  className={`${inputCls} font-mono`}
                />
                <label className="flex items-center gap-2 text-xs font-medium text-slate-300 sm:col-span-2">
                  <input
                    type="checkbox"
                    checked={profAutoSuspend}
                    onChange={(e) => setProfAutoSuspend(e.target.checked)}
                    className="rounded border-slate-700 bg-[#090d16]"
                  />
                  <span>Auto-suspend unpaid PPPoE/Static lines on MikroTik past billing date</span>
                </label>
                <div className="flex justify-end">
                  <button
                    type="submit"
                    className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
                  >
                    Save Config
                  </button>
                </div>
              </form>
            ) : (
              <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5 text-xs">
                  <div className="text-slate-400">Admin Billing Portal</div>
                  <div className="mt-1 font-mono font-semibold text-slate-100">{ispProfile.portalUrl}</div>
                  <div
                    className={`mt-1 font-semibold ${
                      ispProfile.portalReachable ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {ispProfile.portalReachable
                      ? `Live (${ispProfile.portalLatencyMs} ms)`
                      : 'Check Pending'}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5 text-xs">
                  <div className="text-slate-400">Customer Selfcare Portal</div>
                  <div className="mt-1 font-mono font-semibold text-slate-100">{ispProfile.selfcareUrl}</div>
                  <div
                    className={`mt-1 font-semibold ${
                      ispProfile.selfcareReachable ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {ispProfile.selfcareReachable ? 'Selfcare Synced' : 'Offline'}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5 text-xs">
                  <div className="text-slate-400">RADIUS / NAS Policy</div>
                  <div className="mt-1 font-mono font-semibold text-slate-100">{ispProfile.radiusServerIp}</div>
                  <div className="mt-1 text-slate-400">
                    Auto-Suspend: {ispProfile.autoSuspendOnDue ? 'Enabled' : 'Manual'}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5 text-xs">
                  <div className="text-slate-400">Support Desk</div>
                  <div className="mt-1 font-mono font-semibold text-slate-100">{ispProfile.hotline}</div>
                  <div className="mt-1 text-slate-400">{ispProfile.supportEmail}</div>
                </div>
              </div>
            )}
          </div>
        )}

        {/* AloBD Package Plans */}
        <div className="noc-card rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-100">
                AloBD Bandwidth Packages ({packages.length} Tiers)
              </h3>
              <p className="text-xs text-slate-400">
                Standardized Mbps profiles synced across MikroTik queues and client self-care
              </p>
            </div>
            <button
              type="button"
              onClick={() => setShowPkgForm((v) => !v)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add Package Tier</span>
            </button>
          </div>

          {showPkgForm && (
            <form
              onSubmit={handleCreatePackage}
              className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-800 bg-[#090f1d] p-4 sm:grid-cols-5"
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
                value={pkgMbps}
                onChange={(e) => setPkgMbps(e.target.value)}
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
                  className={`flex-1 ${inputCls}`}
                >
                  <option value="Home">Home</option>
                  <option value="PPPoE">PPPoE</option>
                  <option value="Static">Static</option>
                  <option value="Corporate">Corporate</option>
                </select>
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-600 px-3 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  Add
                </button>
              </div>
            </form>
          )}

          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {packages.map((p) => (
              <div key={p.id} className="rounded-lg border border-slate-800 bg-[#090f1d] p-3.5 text-xs">
                <div className="font-semibold text-slate-100">{p.name}</div>
                <div className="mt-1 font-mono text-lg font-bold text-cyan-400 tabular-nums">
                  {p.speedMbps} Mbps
                </div>
                <div className="mt-0.5 font-mono text-slate-400 tabular-nums">
                  ৳{p.monthlyFee.toLocaleString()}/mo · {p.connectionType} · {p.contentionRatio}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (activeTab === 'staff') {
    return (
      <div className="space-y-6">
        <div className="noc-card rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-100">
                Admin, Engineer & Sub-Reseller Accounts
              </h3>
              <p className="text-xs text-slate-400">
                Manage portal credentials, zones, commission splits, and staff wallet balances
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onOpenTransfer}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/70 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
              >
                <Wallet className="h-3.5 w-3.5" />
                <span>Transfer Wallet</span>
              </button>
              <button
                type="button"
                onClick={() => setShowStaffForm((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Staff / Reseller</span>
              </button>
            </div>
          </div>

          {showStaffForm && (
            <form
              onSubmit={handleCreateStaff}
              className="mt-4 grid grid-cols-1 gap-3 rounded-lg border border-slate-800 bg-[#090f1d] p-4 sm:grid-cols-3"
            >
              <input
                type="text"
                required
                placeholder="Username (e.g. reseller_banani)"
                value={stUsername}
                onChange={(e) => setStUsername(e.target.value)}
                className={`${inputCls} font-mono`}
              />
              <input
                type="text"
                required
                placeholder="Full Name"
                value={stName}
                onChange={(e) => setStName(e.target.value)}
                className={inputCls}
              />
              <select
                value={stRole}
                onChange={(e) => setStRole(e.target.value as 'admin' | 'engineer' | 'reseller')}
                className={inputCls}
              >
                <option value="admin">Admin Portal Role</option>
                <option value="engineer">Engineer Portal Role</option>
                <option value="reseller">Sub-Reseller</option>
              </select>
              <input
                type="password"
                required
                placeholder="Passcode (min 4 chars)"
                value={stPass}
                onChange={(e) => setStPass(e.target.value)}
                className={inputCls}
              />
              <input
                type="text"
                placeholder="Assigned Zone"
                value={stZone}
                onChange={(e) => setStZone(e.target.value)}
                className={inputCls}
              />
              <div className="flex gap-2">
                <input
                  type="number"
                  placeholder="Initial Wallet ৳"
                  value={stWallet}
                  onChange={(e) => setStWallet(e.target.value)}
                  className={`flex-1 ${inputCls} font-mono`}
                />
                {stRole === 'reseller' && (
                  <input
                    type="number"
                    min={1}
                    max={50}
                    placeholder="Comm %"
                    value={stCommission}
                    onChange={(e) => setStCommission(e.target.value)}
                    className={`w-20 ${inputCls} font-mono`}
                  />
                )}
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  Create
                </button>
              </div>
            </form>
          )}

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Staff / Reseller</th>
                  <th className="py-2.5 pr-4 font-medium">Username</th>
                  <th className="py-2.5 pr-4 font-medium">Role & Split</th>
                  <th className="py-2.5 pr-4 font-medium">Zone</th>
                  <th className="py-2.5 pr-4 font-medium text-right">Wallet Balance</th>
                  <th className="py-2.5 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {staff.map((st) => (
                  <tr key={st.id} className="hover:bg-slate-800/35">
                    <td className="py-3 pr-4 font-semibold text-slate-100">{st.fullName}</td>
                    <td className="py-3 pr-4 font-mono text-cyan-300">{st.username}</td>
                    <td className="py-3 pr-4 capitalize text-slate-300">
                      {st.role === 'reseller'
                        ? `Sub-Reseller (${st.commissionPct ?? 15}%)`
                        : `${st.role} Portal`}
                    </td>
                    <td className="py-3 pr-4 text-slate-400">{st.zone}</td>
                    <td className="py-3 pr-4 text-right font-mono font-semibold text-emerald-400 tabular-nums">
                      ৳{st.walletBalance.toLocaleString()}
                    </td>
                    <td className="py-3 text-right font-semibold text-emerald-400">
                      <span className="inline-flex items-center gap-1">
                        <ShieldCheck className="h-3.5 w-3.5" />
                        <span>{st.active ? 'Active' : 'Disabled'}</span>
                      </span>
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

  if (activeTab === 'ledger') {
    return (
      <div className="space-y-6">
        <RevenueCollectionChart transactions={transactions} subscribers={subscribers} />

        <div className="noc-card rounded-xl p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <h3 className="text-base font-semibold text-slate-100">
                System Financial Ledger (bKash, Nagad, Rocket, Adjustments & Transfers)
              </h3>
              <p className="text-xs text-slate-400">
                Complete audit log across online payments, webhook renewals, manual edits, and wallet transfers
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => onOpenAdjustBill()}
                className="rounded-lg border border-slate-700 bg-slate-800/70 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
              >
                Manual Bill Adjust
              </button>
              <button
                type="button"
                onClick={() => onOpenPayBill()}
                className="rounded-lg bg-[#E2136E] px-3.5 py-2 text-xs font-semibold text-white hover:opacity-95"
              >
                Pay Bill (bKash/Nagad/Rocket)
              </button>
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">TrxID</th>
                  <th className="py-2.5 pr-3 font-medium">Type / Gateway</th>
                  <th className="py-2.5 pr-3 font-medium">User ID / Target</th>
                  <th className="py-2.5 pr-3 font-medium">Reason / Route</th>
                  <th className="py-2.5 pr-3 font-medium text-right">Amount</th>
                  <th className="py-2.5 text-right font-medium">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-800/35">
                    <td className="py-3 pr-3 font-mono font-semibold text-cyan-300">{tx.trxId}</td>
                    <td className="py-3 pr-3 text-slate-300">
                      {tx.type} · <span className="font-semibold text-slate-100">{tx.gateway}</span>
                    </td>
                    <td className="py-3 pr-3">
                      <span className="font-mono font-semibold text-slate-100">{tx.userId}</span>
                      <span className="ml-1.5 text-slate-400">· {tx.subscriberName}</span>
                    </td>
                    <td className="py-3 pr-3 text-slate-400">
                      {tx.senderWallet && tx.receiverWallet
                        ? `${tx.senderWallet} → ${tx.receiverWallet}`
                        : tx.reason}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono font-bold text-emerald-400 tabular-nums">
                      ৳{tx.amount.toLocaleString()}
                    </td>
                    <td className="py-3 text-right font-mono text-slate-400 tabular-nums">
                      {new Date(tx.createdAt).toLocaleDateString()}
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

  // Subscribers Tab in System Portal
  return (
    <div className="noc-card rounded-xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex flex-wrap items-center gap-2">
          <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#090d16] p-1">
            {(['All', 'PPPoE', 'Static', 'Corporate', 'Home'] as const).map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => setSubFilter(t)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                  subFilter === t ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {t}
              </button>
            ))}
          </div>
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search User ID, name, PPPoE, IP..."
            className={inputCls}
          />
        </div>

        <button
          type="button"
          onClick={onOpenNewSubscriber}
          className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
        >
          <UserPlus className="h-3.5 w-3.5" />
          <span>New Subscriber</span>
        </button>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 text-slate-400">
              <th className="py-2.5 pr-3 font-medium">User ID / Name</th>
              <th className="py-2.5 pr-3 font-medium">Type & Speed</th>
              <th className="py-2.5 pr-3 font-medium">MikroTik Secret / IP</th>
              <th className="py-2.5 pr-3 font-medium">ONU Laser & Km</th>
              <th className="py-2.5 pr-3 font-medium text-right">Due / Bill Date</th>
              <th className="py-2.5 text-right font-medium">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/70">
            {filteredSubs.map((s) => (
              <tr key={s.id} className="hover:bg-slate-800/35">
                <td className="py-3 pr-3">
                  <div className="font-mono font-bold text-cyan-300">{s.userId}</div>
                  <div className="text-slate-200">{s.fullName}</div>
                </td>
                <td className="py-3 pr-3">
                  <div className="font-semibold text-slate-100">
                    {s.connectionType} · {s.speedMbps} Mbps
                  </div>
                  <div className="font-mono text-slate-400 tabular-nums">৳{s.monthlyFee}/mo</div>
                </td>
                <td className="py-3 pr-3 font-mono text-slate-300">
                  {s.staticIp || s.pppoeUsername}
                </td>
                <td className="py-3 pr-3 font-mono tabular-nums">
                  <span
                    className={
                      s.opticalHealth === 'Optimal'
                        ? 'font-semibold text-emerald-400'
                        : s.opticalHealth === 'Weak Signal'
                          ? 'font-semibold text-amber-400'
                          : 'font-semibold text-rose-400'
                    }
                  >
                    {s.onuRxDbm.toFixed(1)} dBm
                  </span>
                  <span className="text-slate-400"> · {s.fiberDistanceKm.toFixed(2)} km</span>
                </td>
                <td className="py-3 pr-3 text-right font-mono tabular-nums">
                  <div className={s.dueAmount > 0 ? 'font-bold text-amber-400' : 'font-semibold text-emerald-400'}>
                    ৳{s.dueAmount.toLocaleString()}
                  </div>
                  <div className="text-slate-400">{s.nextBillingDate}</div>
                </td>
                <td className="py-3 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onEditSubscriber(s)}
                      className="text-xs font-semibold text-cyan-400 hover:underline"
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenAdjustBill(s.userId)}
                      className="text-xs font-semibold text-slate-300 hover:underline"
                    >
                      Adjust
                    </button>
                    <button
                      type="button"
                      onClick={() => onSwitchPortal('client', s.userId)}
                      className="text-xs font-semibold text-emerald-400 hover:underline"
                    >
                      Portal
                    </button>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

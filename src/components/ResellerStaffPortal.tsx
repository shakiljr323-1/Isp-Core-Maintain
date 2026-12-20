import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Building2,
  CheckCircle2,
  Cpu,
  Gauge,
  KeyRound,
  MapPin,
  MessageSquareText,
  Network,
  Plus,
  Power,
  Receipt,
  Router,
  Server,
  Settings2,
  ShieldCheck,
  Store,
  UserCheck,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { MacResellerAutoMappingPanel } from './MacResellerAutoMappingPanel';
import { SingleResellerSalesDesk } from './SingleResellerSalesDesk';
import {
  BackboneRoute,
  MikrotikRouter,
  OltDevice,
  OpticalSplitter,
  PackagePlan,
  PopStation,
  ResellerTopUpRequest,
  StaffAccount,
  Subscriber,
  SupportTicket,
  TransmissionCarrier,
} from '../types';

export interface ResellerCreatePayload {
  employeeCode?: string;
  username: string;
  fullName: string;
  role: 'admin' | 'engineer' | 'reseller';
  password: string;
  zone: string;
  phone: string;
  walletBalance: number;
  commissionPct?: number;
  popId?: string;
  cityPop?: string;
  nttnLinkId?: string;
  nttnCarrier?: TransmissionCarrier;
  vlanId?: number;
  vlanStatus?: 'Active' | 'Suspended';
  bandwidthPoolMbps?: number;
  assignedRouterId?: string;
  assignedOltId?: string;
  assignedOltPorts?: string[];
  assignedSplitterIds?: string[];
  wholesaleRates?: Record<string, number>;
  overdraftLimitBdt?: number;
  smsSellingPriceBdt?: number;
  resellerBrandName?: string;
  smsSenderId?: string;
}

export interface ResellerUpdatePayload {
  fullName?: string;
  zone?: string;
  phone?: string;
  walletBalance?: number;
  popId?: string;
  cityPop?: string;
  nttnLinkId?: string;
  nttnCarrier?: TransmissionCarrier;
  vlanId?: number;
  vlanStatus?: 'Active' | 'Suspended';
  bandwidthPoolMbps?: number;
  commissionPct?: number;
  assignedRouterId?: string;
  assignedOltId?: string;
  assignedOltPorts?: string[];
  assignedSplitterIds?: string[];
  wholesaleRates?: Record<string, number>;
  overdraftLimitBdt?: number;
  smsSellingPriceBdt?: number;
  resellerBrandName?: string;
  smsSenderId?: string;
}

interface ResellerStaffPortalProps {
  staff: StaffAccount[];
  subscribers: Subscriber[];
  tickets: SupportTicket[];
  packages?: PackagePlan[];
  routers?: MikrotikRouter[];
  olts?: OltDevice[];
  splitters?: OpticalSplitter[];
  popStations?: PopStation[];
  backboneRoutes?: BackboneRoute[];
  topUpRequests?: ResellerTopUpRequest[];
  isAuthenticatedSystem: boolean;
  authToken?: string;
  onRefresh?: () => void;
  onCreateStaff?: (payload: ResellerCreatePayload) => Promise<void> | void;
  onUpdateStaff?: (staffId: string, payload: ResellerUpdatePayload) => Promise<void> | void;
  onResolveTicket?: (ticket: SupportTicket) => Promise<void> | void;
  onDecideTopUp?: (requestId: string, decision: 'approve' | 'reject') => Promise<void> | void;
  onOpenTransfer?: () => void;
  onOpenAuth?: () => void;
  onNotify?: (msg: string) => void;
}

type WizardStep = 1 | 2 | 3 | 4;

function buildDefaultWholesaleRates(packages: PackagePlan[], marginPct = 20): Record<string, number> {
  const rates: Record<string, number> = {};
  packages.forEach((p) => {
    rates[p.id] = Math.max(50, Math.round(p.monthlyFee * (1 - marginPct / 100)));
  });
  return rates;
}

export const ResellerStaffPortal: React.FC<ResellerStaffPortalProps> = ({
  staff,
  subscribers,
  tickets,
  packages = [],
  routers = [],
  olts = [],
  splitters = [],
  popStations = [],
  backboneRoutes = [],
  topUpRequests = [],
  isAuthenticatedSystem,
  authToken,
  onRefresh,
  onCreateStaff,
  onUpdateStaff,
  onResolveTicket,
  onDecideTopUp,
  onOpenTransfer,
  onOpenAuth,
  onNotify,
}) => {
  const [roleView, setRoleView] = useState<'resellers' | 'auto-mapping' | 'single-store' | 'technicians'>('resellers');
  const [wizardOpen, setWizardOpen] = useState(false);
  const [wizardMode, setWizardMode] = useState<'create' | 'edit'>('create');
  const [editingResellerId, setEditingResellerId] = useState<string | null>(null);
  const [wizardStep, setWizardStep] = useState<WizardStep>(1);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [wizardSubmitting, setWizardSubmitting] = useState(false);
  const [wizardError, setWizardError] = useState('');

  // Step 1: Credentials & Strict Hardware Scope
  const [employeeCode, setEmployeeCode] = useState('');
  const [username, setUsername] = useState('');
  const [fullName, setFullName] = useState('');
  const [password, setPassword] = useState('isp2026');
  const [zone, setZone] = useState('Mirpur-10 / Pallabi');
  const [phone, setPhone] = useState('017');
  const [popId, setPopId] = useState(popStations[0]?.id || 'pop-mirpur-01');
  const [assignedRouterId, setAssignedRouterId] = useState(routers[0]?.id || '');
  const [assignedOltId, setAssignedOltId] = useState(olts[0]?.id || '');
  const [assignedOltPortsText, setAssignedOltPortsText] = useState('GPON 0/1, GPON 0/2');
  const [assignedSplitterIds, setAssignedSplitterIds] = useState<string[]>([]);
  const [nttnLinkId, setNttnLinkId] = useState(backboneRoutes[0]?.linkId || 'SUMMIT-LMD-NRTH-100G');
  const [nttnCarrier, setNttnCarrier] = useState<TransmissionCarrier>('Summit Communications (NTTN)');
  const [vlanId, setVlanId] = useState('2150');
  const [bandwidthPoolMbps, setBandwidthPoolMbps] = useState('1000');

  // Step 2: Custom Wholesale Rate Card
  const [wholesaleRates, setWholesaleRates] = useState<Record<string, number>>(() =>
    buildDefaultWholesaleRates(packages, 20)
  );

  // Step 3: Wallet, Overdraft & SMS Controls
  const [walletBalance, setWalletBalance] = useState('25000');
  const [overdraftLimitBdt, setOverdraftLimitBdt] = useState('15000');
  const [commissionPct, setCommissionPct] = useState('15');
  const [smsSellingPriceBdt, setSmsSellingPriceBdt] = useState('0.45');

  // Step 4: White-Label Reseller Branding
  const [resellerBrandName, setResellerBrandName] = useState('');
  const [smsSenderId, setSmsSenderId] = useState('');

  const resellers = staff.filter((s) => s.role === 'reseller');
  const techniciansAndAdmins = staff.filter((s) => s.role === 'engineer' || s.role === 'admin');
  const openTickets = tickets.filter((t) => t.status !== 'Resolved');

  const totalPoolMbps = resellers.reduce((sum, r) => sum + (r.bandwidthPoolMbps || 0), 0);
  const totalUsageMbps = resellers.reduce((sum, r) => sum + (r.currentUsageMbps || 0), 0);
  const totalFloatBdt = resellers.reduce((sum, r) => sum + r.walletBalance, 0);
  const totalOverdraftBdt = resellers.reduce((sum, r) => sum + (r.overdraftLimitBdt ?? 0), 0);

  const sortedPackages = useMemo(
    () => [...packages].sort((a, b) => a.speedMbps - b.speedMbps),
    [packages]
  );

  function openCreateWizard() {
    const nextIdx = resellers.length + 1;
    const defaultPop = popStations[0]?.id || 'pop-mirpur-01';
    const defaultRouter = routers.find((r) => r.popId === defaultPop)?.id || routers[0]?.id || '';
    const defaultOlt = olts.find((o) => o.popId === defaultPop)?.id || olts[0]?.id || '';
    const defaultSplitters = splitters
      .filter((sp) => sp.oltId === defaultOlt || sp.popId === defaultPop)
      .slice(0, 2)
      .map((sp) => sp.id);

    setWizardMode('create');
    setEditingResellerId(null);
    setWizardStep(1);
    setWizardError('');
    setEmployeeCode(`RES-${String(nextIdx).padStart(2, '0')}`);
    setUsername('');
    setFullName('');
    setPassword('isp2026');
    setZone('Mirpur-10 / Pallabi');
    setPhone('017');
    setPopId(defaultPop);
    setAssignedRouterId(defaultRouter);
    setAssignedOltId(defaultOlt);
    setAssignedOltPortsText('GPON 0/1, GPON 0/2');
    setAssignedSplitterIds(defaultSplitters);
    setNttnLinkId(backboneRoutes[0]?.linkId || 'SUMMIT-LMD-NRTH-100G');
    setNttnCarrier(popStations[0]?.carrierHost || 'Summit Communications (NTTN)');
    setVlanId(String(2050 + nextIdx * 10));
    setBandwidthPoolMbps('1000');
    setWholesaleRates(buildDefaultWholesaleRates(sortedPackages, 20));
    setWalletBalance('25000');
    setOverdraftLimitBdt('15000');
    setCommissionPct('15');
    setSmsSellingPriceBdt('0.45');
    setResellerBrandName('');
    setSmsSenderId(`RES${String(nextIdx).padStart(2, '0')}FIBER`);
    setWizardOpen(true);
  }

  function openEditWizard(r: StaffAccount) {
    const mergedRates = buildDefaultWholesaleRates(sortedPackages, r.commissionPct ?? 15);
    if (r.wholesaleRates) {
      Object.entries(r.wholesaleRates).forEach(([k, v]) => {
        if (typeof v === 'number' && Number.isFinite(v)) mergedRates[k] = v;
      });
    }
    setWizardMode('edit');
    setEditingResellerId(r.id);
    setWizardStep(1);
    setWizardError('');
    setEmployeeCode(r.employeeCode || '');
    setUsername(r.username);
    setFullName(r.fullName);
    setPassword('');
    setZone(r.zone);
    setPhone(r.phone);
    setPopId(r.popId || popStations[0]?.id || 'pop-mirpur-01');
    setAssignedRouterId(r.assignedRouterId || routers[0]?.id || '');
    setAssignedOltId(r.assignedOltId || olts[0]?.id || '');
    setAssignedOltPortsText((r.assignedOltPorts || ['GPON 0/1']).join(', '));
    setAssignedSplitterIds(r.assignedSplitterIds || []);
    setNttnLinkId(r.nttnLinkId || backboneRoutes[0]?.linkId || 'ALO-CORE-RING-40G');
    setNttnCarrier(r.nttnCarrier || 'Summit Communications (NTTN)');
    setVlanId(String(r.vlanId ?? 2010));
    setBandwidthPoolMbps(String(r.bandwidthPoolMbps ?? 1000));
    setWholesaleRates(mergedRates);
    setWalletBalance(String(r.walletBalance ?? 0));
    setOverdraftLimitBdt(String(r.overdraftLimitBdt ?? 10000));
    setCommissionPct(String(r.commissionPct ?? 15));
    setSmsSellingPriceBdt(String(r.smsSellingPriceBdt ?? 0.45));
    setResellerBrandName(r.resellerBrandName || r.fullName.split('(')[0].trim());
    setSmsSenderId(r.smsSenderId || 'FIBERNETBD');
    setWizardOpen(true);
  }

  function toggleSplitterSelection(splitterId: string) {
    setAssignedSplitterIds((prev) =>
      prev.includes(splitterId) ? prev.filter((id) => id !== splitterId) : [...prev, splitterId]
    );
  }

  function applyUniformMargin(marginPct: number) {
    setWholesaleRates(buildDefaultWholesaleRates(sortedPackages, marginPct));
  }

  async function handleWizardSubmit(e: React.FormEvent) {
    e.preventDefault();
    setWizardError('');
    const cleanPorts = assignedOltPortsText
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const matchedPop = popStations.find((p) => p.id === popId);
    const cityPop = matchedPop ? `${matchedPop.city || matchedPop.code} — ${matchedPop.name}` : zone;
    const brandName = resellerBrandName.trim() || fullName.trim().split('(')[0].trim();
    const senderId = smsSenderId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16) || 'FIBERNET';

    setWizardSubmitting(true);
    try {
      if (wizardMode === 'create') {
        if (!onCreateStaff) return;
        if (!username.trim() || !fullName.trim() || password.trim().length < 4) {
          setWizardError('Login username, agency full name, and password (min 4 chars) are required.');
          setWizardStep(1);
          return;
        }
        await onCreateStaff({
          employeeCode: employeeCode.trim().toUpperCase() || undefined,
          username: username.trim().toLowerCase(),
          fullName: fullName.trim(),
          role: 'reseller',
          password: password.trim(),
          zone: zone.trim(),
          phone: phone.trim(),
          walletBalance: Math.max(0, Number(walletBalance) || 0),
          commissionPct: Math.min(80, Math.max(0, Number(commissionPct) || 15)),
          popId,
          cityPop,
          nttnLinkId: nttnLinkId.trim() || 'ALO-CORE-RING-40G',
          nttnCarrier,
          vlanId: Number(vlanId) || 2050,
          vlanStatus: 'Active',
          bandwidthPoolMbps: Math.max(50, Number(bandwidthPoolMbps) || 500),
          assignedRouterId: assignedRouterId || undefined,
          assignedOltId: assignedOltId || undefined,
          assignedOltPorts: cleanPorts.length > 0 ? cleanPorts : ['GPON 0/1'],
          assignedSplitterIds,
          wholesaleRates,
          overdraftLimitBdt: Math.max(0, Number(overdraftLimitBdt) || 0),
          smsSellingPriceBdt: Math.max(0.05, Number(smsSellingPriceBdt) || 0.45),
          resellerBrandName: brandName,
          smsSenderId: senderId,
        });
      } else if (editingResellerId && onUpdateStaff) {
        await onUpdateStaff(editingResellerId, {
          fullName: fullName.trim(),
          zone: zone.trim(),
          phone: phone.trim(),
          walletBalance: Number(walletBalance),
          commissionPct: Math.min(80, Math.max(0, Number(commissionPct) || 15)),
          popId,
          cityPop,
          nttnLinkId: nttnLinkId.trim() || undefined,
          nttnCarrier,
          vlanId: Number(vlanId) || 2010,
          bandwidthPoolMbps: Math.max(50, Number(bandwidthPoolMbps) || 500),
          assignedRouterId: assignedRouterId || undefined,
          assignedOltId: assignedOltId || undefined,
          assignedOltPorts: cleanPorts,
          assignedSplitterIds,
          wholesaleRates,
          overdraftLimitBdt: Math.max(0, Number(overdraftLimitBdt) || 0),
          smsSellingPriceBdt: Math.max(0.05, Number(smsSellingPriceBdt) || 0.45),
          resellerBrandName: brandName,
          smsSenderId: senderId,
        });
      }
      setWizardOpen(false);
    } catch (err) {
      setWizardError(err instanceof Error ? err.message : 'Failed to save reseller configuration.');
    } finally {
      setWizardSubmitting(false);
    }
  }

  async function quickUpdateReseller(
    reseller: StaffAccount,
    patch: { vlanStatus?: 'Active' | 'Suspended'; bandwidthPoolMbps?: number }
  ) {
    if (!onUpdateStaff) return;
    setSavingId(reseller.id);
    try {
      await onUpdateStaff(reseller.id, patch);
    } finally {
      setSavingId(null);
    }
  }

  return (
    <div className="space-y-5">
      {/* 4-KPI Summary Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            POP / MAC Resellers
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {resellers.length}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            {resellers.filter((r) => (r.vlanStatus || 'Active') === 'Active').length} VLANs Active · Zone-Isolated
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Combined Prepaid Float
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            ৳{totalFloatBdt.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Live wholesale wallets across all POPs
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Active Overdraft Credit Pool
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            ৳{totalOverdraftBdt.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Authorized credit ceilings for renewals
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            Allocated MAC Bandwidth
          </div>
          <div className="mt-1 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {totalUsageMbps.toLocaleString()} / {totalPoolMbps.toLocaleString()} Mbps
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Summit &amp; Fiber@Home NTTN VLAN trunks
          </div>
        </div>
      </div>

      {/* Main Controller Card */}
      <div className="noc-card rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-cyan-400" />
              <h3 className="font-display text-sm font-bold text-slate-100">
                National ISP POP / MAC Reseller Onboarding &amp; Automated Billing Engine
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Provision isolated /reseller credentials, assign POP MikroTik/OLT ports, customize wholesale rate cards, overdraft limits &amp; white-label branding
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center rounded-lg border border-slate-800 bg-[#090d16] p-1">
              <button
                type="button"
                onClick={() => setRoleView('resellers')}
                className={`rounded-md px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                  roleView === 'resellers'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                POP / MAC Resellers ({resellers.length})
              </button>
              <button
                type="button"
                onClick={() => setRoleView('auto-mapping')}
                className={`rounded-md px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                  roleView === 'auto-mapping'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Auto-Mapping Rules
              </button>
              <button
                type="button"
                onClick={() => setRoleView('single-store')}
                className={`inline-flex items-center gap-1 rounded-md px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                  roleView === 'single-store'
                    ? 'bg-emerald-500/20 text-emerald-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <Store className="h-3 w-3" />
                <span>Sell Single Reseller Accounts</span>
              </button>
              <button
                type="button"
                onClick={() => setRoleView('technicians')}
                className={`rounded-md px-3 py-1 text-xs font-semibold whitespace-nowrap ${
                  roleView === 'technicians'
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                Field Engineers &amp; Escalations ({openTickets.length})
              </button>
            </div>

            {onOpenTransfer && (
              <button
                type="button"
                onClick={onOpenTransfer}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-emerald-400" />
                <span>Transfer Wallet</span>
              </button>
            )}

            {isAuthenticatedSystem ? (
              <button
                type="button"
                onClick={openCreateWizard}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Onboard POP/MAC Reseller</span>
              </button>
            ) : (
              onOpenAuth && (
                <button
                  type="button"
                  onClick={onOpenAuth}
                  className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
                >
                  Sign In to Manage Resellers
                </button>
              )
            )}
          </div>
        </div>

        {/* 4-Step Reseller Onboarding & Configuration Wizard */}
        {wizardOpen && isAuthenticatedSystem && (
          <form
            onSubmit={handleWizardSubmit}
            className="mt-5 rounded-xl border border-cyan-500/35 bg-[#080d18] p-5 space-y-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3.5">
              <div>
                <h4 className="font-display text-sm font-bold text-slate-100">
                  {wizardMode === 'create'
                    ? 'POP / MAC Reseller Onboarding Wizard'
                    : `Configure Reseller — ${fullName || username}`}
                </h4>
                <p className="mt-0.5 text-xs text-slate-400">
                  Strictly restricted to /reseller portal and assigned POP Zone, MikroTik Router, OLT PON Ports &amp; Splitters
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWizardOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Wizard Stepper Bar */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              {(
                [
                  { step: 1 as WizardStep, label: '1. Credentials & Scope', icon: KeyRound },
                  { step: 2 as WizardStep, label: '2. Wholesale Rate Card', icon: Receipt },
                  { step: 3 as WizardStep, label: '3. Wallet & Overdraft', icon: Wallet },
                  { step: 4 as WizardStep, label: '4. White-Label Brand', icon: Building2 },
                ] as const
              ).map((item) => {
                const Icon = item.icon;
                const active = wizardStep === item.step;
                return (
                  <button
                    key={item.step}
                    type="button"
                    onClick={() => setWizardStep(item.step)}
                    className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs font-semibold transition ${
                      active
                        ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                        : 'border-slate-800 bg-[#0b1222] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                    }`}
                  >
                    <Icon className={`h-3.5 w-3.5 shrink-0 ${active ? 'text-cyan-400' : 'text-slate-500'}`} />
                    <span className="truncate">{item.label}</span>
                  </button>
                );
              })}
            </div>

            {wizardError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-950/30 px-3.5 py-2.5 text-xs text-rose-300">
                {wizardError}
              </div>
            )}

            {/* STEP 1: Credentials & POP / MikroTik / OLT / Splitter Scope */}
            {wizardStep === 1 && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                      Unique Reseller User ID
                    </label>
                    <input
                      type="text"
                      required
                      disabled={wizardMode === 'edit'}
                      placeholder="RES-05"
                      value={employeeCode}
                      onChange={(e) => setEmployeeCode(e.target.value.toUpperCase())}
                      className="w-full rounded-lg border border-slate-700 bg-[#0c1324] px-3 py-2 font-mono text-xs text-slate-100 disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                      Login Username (/reseller only)
                    </label>
                    <input
                      type="text"
                      required
                      disabled={wizardMode === 'edit'}
                      placeholder="mac_sylhet_01"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#0c1324] px-3 py-2 font-mono text-xs text-slate-100 disabled:opacity-60"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                      {wizardMode === 'create' ? 'Login Password *' : 'Password (managed via RBAC)'}
                    </label>
                    <input
                      type="password"
                      required={wizardMode === 'create'}
                      disabled={wizardMode === 'edit'}
                      minLength={4}
                      placeholder={wizardMode === 'create' ? 'Min 4 chars' : 'Unchanged'}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#0c1324] px-3 py-2 font-mono text-xs text-slate-100 disabled:opacity-50"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                      Reseller Contact Phone
                    </label>
                    <input
                      type="tel"
                      required
                      placeholder="01711XXXXXX"
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#0c1324] px-3 py-2 font-mono text-xs text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                      Partner / Agency Full Name
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Sylhet Metro Fiber MAC Partner"
                      value={fullName}
                      onChange={(e) => setFullName(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#0c1324] px-3 py-2 text-xs text-slate-100"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                      Coverage Zone / Area
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Zindabazar / Ambarkhana, Sylhet"
                      value={zone}
                      onChange={(e) => setZone(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#0c1324] px-3 py-2 text-xs text-slate-100"
                    />
                  </div>
                </div>

                {/* Hardware & POP Assignment */}
                <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-3.5 space-y-3">
                  <div className="text-[11px] font-semibold uppercase tracking-wider text-cyan-400">
                    Assigned POP Zone, MikroTik NAS, OLT &amp; Splitter Scope
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Assigned POP Station</label>
                      <select
                        value={popId}
                        onChange={(e) => {
                          const nextPop = e.target.value;
                          setPopId(nextPop);
                          const p = popStations.find((x) => x.id === nextPop);
                          if (p?.carrierHost) setNttnCarrier(p.carrierHost);
                          const popRouter = routers.find((r) => r.popId === nextPop);
                          if (popRouter) setAssignedRouterId(popRouter.id);
                          const popOlt = olts.find((o) => o.popId === nextPop);
                          if (popOlt) setAssignedOltId(popOlt.id);
                        }}
                        className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                      >
                        {popStations.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.code} — {p.city || p.name}
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Assigned MikroTik Router</label>
                      <select
                        value={assignedRouterId}
                        onChange={(e) => setAssignedRouterId(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                      >
                        {routers.map((r) => (
                          <option key={r.id} value={r.id}>
                            {r.name} ({r.host})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Assigned OLT Chassis</label>
                      <select
                        value={assignedOltId}
                        onChange={(e) => setAssignedOltId(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                      >
                        {olts.map((o) => (
                          <option key={o.id} value={o.id}>
                            {o.name} ({o.vendor} {o.ponType})
                          </option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Assigned OLT PON Ports</label>
                      <input
                        type="text"
                        placeholder="GPON 0/1, GPON 0/2"
                        value={assignedOltPortsText}
                        onChange={(e) => setAssignedOltPortsText(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">NTTN Carrier</label>
                      <select
                        value={nttnCarrier}
                        onChange={(e) => setNttnCarrier(e.target.value as TransmissionCarrier)}
                        className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs text-slate-100"
                      >
                        <option value="Summit Communications (NTTN)">Summit Communications (NTTN)</option>
                        <option value="Fiber@Home (NTTN)">Fiber@Home (NTTN)</option>
                        <option value="Own Overhead/Underground Core">Own Overhead/Underground Core</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">NTTN Link ID</label>
                      <input
                        type="text"
                        value={nttnLinkId}
                        onChange={(e) => setNttnLinkId(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Isolated VLAN ID</label>
                      <input
                        type="number"
                        min={1}
                        max={4094}
                        value={vlanId}
                        onChange={(e) => setVlanId(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] text-slate-400">Bandwidth Pool Cap (Mbps)</label>
                      <input
                        type="number"
                        min={50}
                        value={bandwidthPoolMbps}
                        onChange={(e) => setBandwidthPoolMbps(e.target.value)}
                        className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
                      />
                    </div>
                  </div>

                  {/* Assigned Splitter Boxes Multi-Select */}
                  <div className="pt-1">
                    <div className="mb-1.5 text-[11px] text-slate-400">
                      Assigned Distribution Splitter Boxes ({assignedSplitterIds.length} selected — reseller can only provision ONUs on selected boxes)
                    </div>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                      {splitters.map((sp) => {
                        const checked = assignedSplitterIds.includes(sp.id);
                        const matchesSelectedOlt = sp.oltId === assignedOltId;
                        return (
                          <label
                            key={sp.id}
                            className={`flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                              checked
                                ? 'border-cyan-500/60 bg-cyan-500/10 text-slate-100'
                                : 'border-slate-800 bg-[#090d16] text-slate-400 hover:border-slate-700'
                            }`}
                          >
                            <div className="flex items-center gap-2 min-w-0">
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={() => toggleSplitterSelection(sp.id)}
                                className="h-3.5 w-3.5 accent-cyan-500"
                              />
                              <div className="truncate">
                                <span className="font-mono font-bold text-cyan-300">{sp.code}</span>
                                <span className="ml-1.5 text-[11px] text-slate-400">{sp.ponPort}</span>
                                <div className="truncate text-[10px] text-slate-500">{sp.locationAddress}</div>
                              </div>
                            </div>
                            <span className="shrink-0 font-mono text-[10px] tabular-nums text-slate-400">
                              {sp.usedPorts}/{sp.totalPorts}
                              {matchesSelectedOlt ? ' · OLT' : ''}
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: Custom Wholesale Rate Card */}
            {wizardStep === 2 && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs text-slate-300">
                    Set custom wholesale buy-rates per bandwidth tier. Wallet deductions automatically use these rates upon subscriber activation &amp; bulk renewal.
                  </div>
                  <div className="flex items-center gap-1.5">
                    {[15, 20, 25, 30].map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        onClick={() => applyUniformMargin(pct)}
                        className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1 font-mono text-[11px] font-semibold text-cyan-300 hover:border-cyan-500/50"
                      >
                        Auto {pct}% Margin
                      </button>
                    ))}
                  </div>
                </div>

                <div className="overflow-x-auto rounded-lg border border-slate-800">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 bg-[#0b1222] text-[11px] uppercase tracking-wider text-slate-400">
                        <th className="px-3.5 py-2.5 font-semibold">Bandwidth Package</th>
                        <th className="px-3.5 py-2.5 font-semibold">Speed</th>
                        <th className="px-3.5 py-2.5 text-right font-semibold">Retail MRP</th>
                        <th className="px-3.5 py-2.5 text-right font-semibold">Wholesale Buy-Rate (৳)</th>
                        <th className="px-3.5 py-2.5 text-right font-semibold">Reseller Profit / Sub</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {sortedPackages.map((pkg) => {
                        const buyRate = wholesaleRates[pkg.id] ?? Math.round(pkg.monthlyFee * 0.8);
                        const marginBdt = pkg.monthlyFee - buyRate;
                        const marginPct = pkg.monthlyFee > 0 ? Math.round((marginBdt / pkg.monthlyFee) * 100) : 0;
                        return (
                          <tr key={pkg.id} className="hover:bg-slate-900/40">
                            <td className="px-3.5 py-2 font-medium text-slate-100">
                              {pkg.name}
                              <span className="ml-2 font-mono text-[10px] text-slate-500">{pkg.connectionType}</span>
                            </td>
                            <td className="px-3.5 py-2 font-mono font-bold text-cyan-300 tabular-nums">
                              {pkg.speedMbps} Mbps
                            </td>
                            <td className="px-3.5 py-2 text-right font-mono text-slate-300 tabular-nums">
                              ৳{pkg.monthlyFee.toLocaleString()}
                            </td>
                            <td className="px-3.5 py-2 text-right">
                              <input
                                type="number"
                                min={10}
                                max={200000}
                                value={buyRate}
                                onChange={(e) => {
                                  const val = Number(e.target.value);
                                  setWholesaleRates((prev) => ({
                                    ...prev,
                                    [pkg.id]: Number.isFinite(val) ? val : 0,
                                  }));
                                }}
                                className="w-24 rounded border border-slate-700 bg-[#0c1324] px-2.5 py-1 text-right font-mono text-xs font-bold text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                              />
                            </td>
                            <td
                              className={`px-3.5 py-2 text-right font-mono font-bold tabular-nums ${
                                marginBdt >= 0 ? 'text-emerald-400' : 'text-rose-400'
                              }`}
                            >
                              {marginBdt >= 0 ? '+' : ''}৳{marginBdt.toLocaleString()} ({marginPct}%)
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}

            {/* STEP 3: Wallet, Credit/Overdraft Limit & Wholesale SMS Pricing */}
            {wizardStep === 3 && (
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-3.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    {wizardMode === 'create' ? 'Initial Wallet Balance (৳)' : 'Current Wallet Balance (৳)'}
                  </label>
                  <input
                    type="number"
                    value={walletBalance}
                    onChange={(e) => setWalletBalance(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-sm font-bold text-emerald-400 tabular-nums"
                  />
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Prepaid deposit used for automated wholesale billing
                  </p>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-3.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Credit / Overdraft Limit (৳)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={5000000}
                    value={overdraftLimitBdt}
                    onChange={(e) => setOverdraftLimitBdt(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-sm font-bold text-amber-300 tabular-nums"
                  />
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Allows provisioning &amp; renewals down to -৳{Number(overdraftLimitBdt || 0).toLocaleString()}
                  </p>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-3.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Wholesale SMS Selling Price (৳)
                  </label>
                  <input
                    type="number"
                    step="0.01"
                    min={0.05}
                    max={20}
                    value={smsSellingPriceBdt}
                    onChange={(e) => setSmsSellingPriceBdt(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-sm font-bold text-cyan-300 tabular-nums"
                  />
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Deducted per SMS dispatched via reseller&apos;s Sender ID
                  </p>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-3.5">
                  <label className="block text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    Collection Commission (%)
                  </label>
                  <input
                    type="number"
                    min={0}
                    max={80}
                    value={commissionPct}
                    onChange={(e) => setCommissionPct(e.target.value)}
                    className="mt-2 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-sm font-bold text-slate-100 tabular-nums"
                  />
                  <p className="mt-1.5 text-[11px] text-slate-500">
                    Fallback margin &amp; direct retail bill collection split
                  </p>
                </div>
              </div>
            )}

            {/* STEP 4: White-Label Reseller Branding */}
            {wizardStep === 4 && (
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
                <div className="space-y-3 lg:col-span-6">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                      White-Label Shop / ISP Brand Name
                    </label>
                    <input
                      type="text"
                      placeholder="e.g. Al-Amin Metro Fiber"
                      value={resellerBrandName}
                      onChange={(e) => setResellerBrandName(e.target.value)}
                      className="w-full rounded-lg border border-slate-700 bg-[#0c1324] px-3 py-2 text-xs text-slate-100"
                    />
                    <p className="mt-1 text-[11px] text-slate-500">
                      Replaces the master ISP brand on this reseller&apos;s customer invoices and automated welcome alerts.
                    </p>
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-400">
                      Branded SMS Sender ID (Max 16 chars, A-Z / 0-9)
                    </label>
                    <input
                      type="text"
                      maxLength={16}
                      placeholder="e.g. ALAMINFIBER"
                      value={smsSenderId}
                      onChange={(e) =>
                        setSmsSenderId(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#0c1324] px-3 py-2 font-mono text-xs font-bold text-cyan-300"
                    />
                  </div>
                </div>

                {/* Live White-Label Preview */}
                <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-4 space-y-3 lg:col-span-6">
                  <div className="flex items-center gap-2 text-[11px] font-semibold uppercase tracking-wider text-emerald-400">
                    <MessageSquareText className="h-3.5 w-3.5" />
                    <span>Live White-Label SMS &amp; Invoice Preview</span>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#070b14] p-3 text-xs space-y-1">
                    <div className="flex items-center justify-between font-mono text-[11px]">
                      <span className="font-bold text-cyan-300">
                        FROM: {smsSenderId || 'FIBERNET'}
                      </span>
                      <span className="text-slate-500">৳{Number(smsSellingPriceBdt || 0.45).toFixed(2)} / SMS</span>
                    </div>
                    <p className="text-slate-300 leading-relaxed">
                      Welcome to <strong className="text-slate-100">{resellerBrandName || fullName || 'Your Reseller Brand'}</strong>! Your broadband line is active. Pay bills via bKash or call {phone || '017XXXXXXXX'}.
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#070b14] p-3 text-xs flex items-center justify-between">
                    <div>
                      <div className="font-display text-sm font-bold text-cyan-300">
                        {resellerBrandName || fullName || 'Your Reseller Brand'}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Authorized Broadband Partner · {zone || 'Assigned POP Zone'}
                      </div>
                    </div>
                    <div className="text-right font-mono text-[11px] text-emerald-400">
                      INVOICE HEADER
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* Wizard Navigation Footer */}
            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800 pt-3.5">
              <div className="flex items-center gap-2">
                {wizardStep > 1 && (
                  <button
                    type="button"
                    onClick={() => setWizardStep((s) => (s - 1) as WizardStep)}
                    className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-600"
                  >
                    Previous Step
                  </button>
                )}
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setWizardOpen(false)}
                  className="rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                {wizardStep < 4 ? (
                  <button
                    type="button"
                    onClick={() => setWizardStep((s) => (s + 1) as WizardStep)}
                    className="rounded-lg bg-slate-700 px-4 py-1.5 text-xs font-semibold text-white hover:bg-slate-600"
                  >
                    Next Step
                  </button>
                ) : null}
                <button
                  type="submit"
                  disabled={wizardSubmitting}
                  className="rounded-lg bg-cyan-600 px-4 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60"
                >
                  {wizardSubmitting
                    ? 'Saving...'
                    : wizardMode === 'create'
                      ? 'Provision POP/MAC Reseller'
                      : 'Save Reseller Configuration'}
                </button>
              </div>
            </div>
          </form>
        )}

        {roleView === 'auto-mapping' ? (
          <MacResellerAutoMappingPanel
            token={authToken}
            resellers={resellers}
            onNotify={(msg) => onNotify?.(msg)}
          />
        ) : roleView === 'single-store' ? (
          <div className="mt-5">
            {authToken && isAuthenticatedSystem ? (
              <SingleResellerSalesDesk
                mode="admin"
                token={authToken}
                onDataChanged={onRefresh}
              />
            ) : (
              <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 p-5 text-xs text-amber-100 flex flex-wrap items-center justify-between gap-3">
                <span>
                  Sign in as Head Ops (/head) or System Admin (/system) to approve online Micro-ISP orders and sell standalone Single Reseller accounts.
                </span>
                {onOpenAuth && (
                  <button
                    type="button"
                    onClick={onOpenAuth}
                    className="rounded-lg bg-amber-500 px-3.5 py-2 font-semibold text-slate-950 hover:bg-amber-400"
                  >
                    Sign In Now
                  </button>
                )}
              </div>
            )}
          </div>
        ) : roleView === 'resellers' ? (
          <div className="mt-5 space-y-4">
            {/* Pending / Recent Top-Up Requests */}
            {topUpRequests.length > 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-950/15 p-4 space-y-2.5">
                <div className="flex items-center justify-between text-xs font-bold text-amber-300">
                  <span>
                    Reseller Wallet Top-Up Ledger (
                    {topUpRequests.filter((r) => r.status === 'Pending').length} Pending Approval)
                  </span>
                </div>
                <div className="space-y-2">
                  {topUpRequests.slice(0, 8).map((reqItem) => (
                    <div
                      key={reqItem.id}
                      className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2 text-xs"
                    >
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-semibold text-slate-100">{reqItem.resellerName}</span>
                        <span className="text-slate-600">·</span>
                        <span className="font-mono font-bold text-emerald-400 tabular-nums">
                          ৳{reqItem.amount.toLocaleString()}
                        </span>
                        <span className="text-slate-600">·</span>
                        <span className="font-mono text-cyan-300">
                          {reqItem.gateway} ({reqItem.trxId})
                        </span>
                      </div>
                      <div className="flex items-center gap-2">
                        {reqItem.status === 'Pending' && onDecideTopUp ? (
                          <>
                            <button
                              type="button"
                              onClick={() => void onDecideTopUp(reqItem.id, 'approve')}
                              className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500"
                            >
                              Approve &amp; Credit
                            </button>
                            <button
                              type="button"
                              onClick={() => void onDecideTopUp(reqItem.id, 'reject')}
                              className="rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20"
                            >
                              Reject
                            </button>
                          </>
                        ) : (
                          <span
                            className={`font-mono text-[11px] font-bold ${
                              reqItem.status === 'Approved'
                                ? 'text-emerald-400'
                                : reqItem.status === 'Rejected'
                                  ? 'text-rose-400'
                                  : 'text-amber-400'
                            }`}
                          >
                            {reqItem.status}
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* POP-Wise MAC Resellers Grid */}
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {resellers.map((reseller) => {
                const assignedSubs = subscribers.filter((s) => s.resellerId === reseller.id);
                const poolMbps = reseller.bandwidthPoolMbps ?? 1000;
                const usageMbps = reseller.currentUsageMbps ?? 0;
                const usagePct = Math.min(100, Math.round((usageMbps / Math.max(1, poolMbps)) * 100));
                const vlanActive = (reseller.vlanStatus || 'Active') === 'Active';
                const routerObj = routers.find((r) => r.id === reseller.assignedRouterId);
                const oltObj = olts.find((o) => o.id === reseller.assignedOltId);
                const assignedSplCodes = (reseller.assignedSplitterIds || [])
                  .map((id) => splitters.find((sp) => sp.id === id)?.code)
                  .filter(Boolean);
                const overdraftLimit = reseller.overdraftLimitBdt ?? 0;
                const keyPackages = sortedPackages.filter((p) => [10, 20, 50].includes(p.speedMbps));
                const previewPackages = keyPackages.length > 0 ? keyPackages : sortedPackages.slice(0, 3);

                return (
                  <div
                    key={reseller.id}
                    className="rounded-xl border border-slate-800 bg-[#090f1d] p-4 space-y-3"
                  >
                    {/* Header Row */}
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10">
                          <Building2 className="h-4 w-4 text-cyan-400" />
                        </div>
                        <div className="min-w-0">
                          <div className="truncate text-sm font-bold text-slate-100">
                            {reseller.resellerBrandName || reseller.fullName}
                          </div>
                          <div className="font-mono text-[11px] text-slate-400 truncate">
                            {reseller.employeeCode} · @{reseller.username} · Sender:{' '}
                            <span className="text-cyan-300">{reseller.smsSenderId || 'FIBERNET'}</span>
                          </div>
                        </div>
                      </div>
                      <span
                        className={`font-mono text-[11px] font-bold ${
                          vlanActive ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        VLAN {reseller.vlanId ?? 2010} · {vlanActive ? 'ACTIVE' : 'SUSPENDED'}
                      </span>
                    </div>

                    {/* Hardware & Zone Scope Panel */}
                    <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3 text-xs space-y-1.5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-slate-400">
                          <Server className="h-3.5 w-3.5 text-sky-400" />
                          <span>POP &amp; MikroTik NAS</span>
                        </span>
                        <span className="font-mono text-[11px] text-slate-100 text-right truncate">
                          {reseller.cityPop || 'Dhaka Core'} · {routerObj?.name || 'Auto POP NAS'}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-slate-400">
                          <Cpu className="h-3.5 w-3.5 text-cyan-400" />
                          <span>OLT Ports &amp; Splitters</span>
                        </span>
                        <span className="font-mono text-[11px] text-cyan-300 text-right truncate">
                          {oltObj?.name || 'OLT'} ({(reseller.assignedOltPorts || ['GPON 0/1']).join(', ')})
                          {assignedSplCodes.length > 0 ? ` · ${assignedSplCodes.join(', ')}` : ''}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-slate-400">
                          <Network className="h-3.5 w-3.5 text-purple-400" />
                          <span>Wholesale Rates</span>
                        </span>
                        <span className="font-mono text-[11px] text-emerald-300 tabular-nums text-right">
                          {previewPackages
                            .map((p) => {
                              const rate =
                                reseller.wholesaleRates?.[p.id] ??
                                Math.round(p.monthlyFee * (1 - (reseller.commissionPct ?? 15) / 100));
                              return `${p.speedMbps}M: ৳${rate}`;
                            })
                            .join(' · ')}
                        </span>
                      </div>
                      <div className="pt-1">
                        <div className="flex justify-between text-[11px]">
                          <span className="inline-flex items-center gap-1 text-slate-400">
                            <Gauge className="h-3 w-3 text-cyan-400" />
                            <span>Bandwidth Pool</span>
                          </span>
                          <span className="font-mono font-bold text-cyan-300 tabular-nums">
                            {usageMbps} / {poolMbps} Mbps ({usagePct}%)
                          </span>
                        </div>
                        <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full ${
                              !vlanActive
                                ? 'bg-rose-500'
                                : usagePct > 85
                                  ? 'bg-amber-400'
                                  : 'bg-cyan-400'
                            }`}
                            style={{ width: `${usagePct}%` }}
                          />
                        </div>
                      </div>
                    </div>

                    {/* Financial Strip */}
                    <div className="grid grid-cols-4 gap-2 border-t border-slate-800 pt-3 text-xs">
                      <div>
                        <div className="text-[11px] text-slate-400">Wallet</div>
                        <div
                          className={`font-mono text-sm font-bold tabular-nums ${
                            reseller.walletBalance < 0 ? 'text-amber-300' : 'text-slate-100'
                          }`}
                        >
                          ৳{reseller.walletBalance.toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">Overdraft Cap</div>
                        <div className="font-mono text-sm font-bold text-amber-300 tabular-nums">
                          ৳{overdraftLimit.toLocaleString()}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">SMS Price</div>
                        <div className="font-mono text-sm font-bold text-cyan-300 tabular-nums">
                          ৳{(reseller.smsSellingPriceBdt ?? 0.45).toFixed(2)}
                        </div>
                      </div>
                      <div>
                        <div className="text-[11px] text-slate-400">Zone Subs</div>
                        <div className="font-mono text-sm font-bold text-emerald-400 tabular-nums">
                          {assignedSubs.length} users
                        </div>
                      </div>
                    </div>

                    {/* Control Actions */}
                    {isAuthenticatedSystem && onUpdateStaff && (
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEditWizard(reseller)}
                            className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20 whitespace-nowrap"
                          >
                            <Settings2 className="h-3 w-3 text-cyan-400" />
                            <span>Configure Wizard</span>
                          </button>
                          <button
                            type="button"
                            disabled={savingId === reseller.id}
                            onClick={() =>
                              void quickUpdateReseller(reseller, {
                                bandwidthPoolMbps: Math.max(100, poolMbps - 200),
                              })
                            }
                            className="rounded border border-slate-700 bg-slate-800/80 px-2 py-1 font-mono text-[10px] font-bold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
                          >
                            -200M
                          </button>
                          <button
                            type="button"
                            disabled={savingId === reseller.id}
                            onClick={() =>
                              void quickUpdateReseller(reseller, {
                                bandwidthPoolMbps: poolMbps + 200,
                              })
                            }
                            className="rounded border border-slate-700 bg-slate-800/80 px-2 py-1 font-mono text-[10px] font-bold text-cyan-300 hover:border-cyan-500/40 whitespace-nowrap"
                          >
                            +200M
                          </button>
                        </div>

                        <button
                          type="button"
                          disabled={savingId === reseller.id}
                          onClick={() =>
                            void quickUpdateReseller(reseller, {
                              vlanStatus: vlanActive ? 'Suspended' : 'Active',
                            })
                          }
                          className={`inline-flex items-center gap-1 rounded border px-2.5 py-1 text-[10px] font-bold whitespace-nowrap ${
                            vlanActive
                              ? 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                          }`}
                        >
                          <Power className="h-3 w-3" />
                          <span>{vlanActive ? 'Suspend VLAN' : 'Activate VLAN'}</span>
                        </button>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        ) : (
          <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Field Technicians Roster */}
            <div className="space-y-3 lg:col-span-5">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Field Engineers &amp; System Admins
              </div>
              {techniciansAndAdmins.map((member) => (
                <div key={member.id} className="rounded-xl border border-slate-800 bg-[#090f1d] p-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <UserCheck className="h-4 w-4 text-cyan-400" />
                      <div>
                        <div className="text-sm font-bold text-slate-100">{member.fullName}</div>
                        <div className="font-mono text-[11px] text-slate-400">
                          @{member.username} · {member.zone} · {member.phone}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono text-xs font-semibold uppercase text-amber-400">
                      {member.role}
                    </span>
                  </div>
                </div>
              ))}
            </div>

            {/* Assigned Fiber Cut & Reseller Escalated Tickets */}
            <div className="space-y-3 lg:col-span-7">
              <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
                Fiber Cut &amp; Reseller Escalated Tickets ({tickets.length})
              </div>
              {tickets.map((t) => (
                <div key={t.id} className="rounded-xl border border-slate-800 bg-[#090f1d] p-4">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <div className="flex items-center gap-2 font-mono text-xs">
                        <span className="font-bold text-cyan-400">{t.ticketNo}</span>
                        <span
                          className={`font-semibold ${
                            t.category === 'LOS / Fiber Cut' ? 'text-rose-400' : 'text-amber-300'
                          }`}
                        >
                          {t.category}
                        </span>
                        <span className="text-slate-500">· {t.userId}</span>
                      </div>
                      <div className="mt-1 text-xs text-slate-200">{t.message}</div>
                      {t.splitterCode && (
                        <div className="mt-1.5 inline-flex items-center gap-1.5 font-mono text-[11px] text-emerald-400">
                          <MapPin className="h-3 w-3" />
                          <span>
                            {t.splitterCode} — {t.splitterLocation}
                          </span>
                        </div>
                      )}
                      <div className="mt-1 font-mono text-[10px] text-slate-500">
                        Assigned: {t.assignedTo}
                      </div>
                    </div>

                    {t.status !== 'Resolved' ? (
                      <button
                        type="button"
                        onClick={() => onResolveTicket?.(t)}
                        className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 whitespace-nowrap"
                      >
                        <Wrench className="h-3 w-3" />
                        <span>Resolve Dispatch</span>
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-mono text-xs font-semibold text-emerald-400">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Resolved</span>
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

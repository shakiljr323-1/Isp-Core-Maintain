import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import L from 'leaflet';
import {
  Activity,
  AlertTriangle,
  Anchor,
  ArrowLeft,
  Building2,
  Check,
  CheckCircle2,
  Compass,
  CreditCard,
  FileText,
  Globe,
  KeyRound,
  Lock,
  LogOut,
  Network,
  Plus,
  RefreshCw,
  Search,
  Send,
  ShieldAlert,
  ShieldCheck,
  Ship,
  Trash2,
  Unlock,
  UserCheck,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import { iigPortalApi, type IigDirectoryAccountOption } from '../api/client';
import type {
  IigCompanyProfile,
  IigCurrency,
  IigPermissionKey,
  IigPortalWorkspaceData,
  IigRoleDefinition,
  IigRoleKey,
  IigStaffPublicView,
} from '../types';
import { IigLoaBgpModal } from './IigLoaBgpModal';
import {
  IigHeadAccessBridgeModal,
  type IigHeadBridgeSessionPayload,
} from './IigHeadAccessBridgeModal';
import { MultinationalEnterprisePanel } from './MultinationalEnterprisePanel';

interface MultinationalIigPortalProps {
  onBackHome: () => void;
  onOpenIspApp?: () => void;
  onEnterHeadPortalSession?: (session: IigHeadBridgeSessionPayload) => void;
  initialBridgeToken?: string;
  onBackToMasterOwner?: () => void;
}

type IigNavTab =
  | 'overview'
  | 'subsea-map'
  | 'bgp-rfo'
  | 'wholesale'
  | 'swift-treasury'
  | 'regulatory'
  | 'enterprise-ops'
  | 'role-management';

const FX_TABLE: Record<IigCurrency, { symbol: string; multFromUsd: number }> = {
  USD: { symbol: '$', multFromUsd: 1 },
  SGD: { symbol: 'S$', multFromUsd: 1.34 },
  EUR: { symbol: '€', multFromUsd: 0.92 },
  AED: { symbol: 'AED ', multFromUsd: 3.67 },
  BDT: { symbol: '৳', multFromUsd: 119.5 },
};

const CLS_POINTS: Array<{
  name: string;
  code: string;
  lat: number;
  lng: number;
  role: string;
}> = [
  { name: 'Kuakata CLS (SMW-5)', code: 'KUA-CLS', lat: 21.8167, lng: 90.1167, role: 'Subsea Landing' },
  { name: "Cox's Bazar CLS (SMW-4/6)", code: 'CXB-CLS', lat: 21.4272, lng: 92.0058, role: 'Subsea Landing' },
  { name: 'Dhaka Core IIG PoP', code: 'DAC-CORE', lat: 23.7808, lng: 90.4158, role: 'National Core / BDIX' },
  { name: 'Benapole Terrestrial ITC', code: 'BEN-ITC', lat: 23.0422, lng: 88.8986, role: 'Cross-Border ITC' },
  { name: 'Kolkata Transit PoP', code: 'CCU-POP', lat: 22.5726, lng: 88.3639, role: 'Terrestrial Hand-off' },
  { name: 'Singapore Equinix SG1', code: 'SIN-SG1', lat: 1.3208, lng: 103.658, role: 'APAC Tier-1 Hub' },
  { name: 'Fujairah CLS (MENA)', code: 'FJR-CLS', lat: 25.1288, lng: 56.3265, role: 'Middle East Gateway' },
  { name: 'Marseille Interxion MRS2', code: 'MRS-EU', lat: 43.314, lng: 5.367, role: 'European Gateway' },
];

const CABLE_ARCS: Array<{
  id: string;
  name: string;
  color: string;
  coords: [number, number][];
}> = [
  {
    id: 'sub-smw5',
    name: 'SEA-ME-WE-5',
    color: '#06b6d4',
    coords: [
      [21.8167, 90.1167],
      [14.5, 95.8],
      [5.5, 99.6],
      [1.3208, 103.658],
    ],
  },
  {
    id: 'sub-smw6',
    name: 'SEA-ME-WE-6 Express',
    color: '#10b981',
    coords: [
      [21.4272, 92.0058],
      [12.0, 82.0],
      [8.2, 74.5],
      [25.1288, 56.3265],
      [30.0, 32.5],
      [43.314, 5.367],
    ],
  },
  {
    id: 'sub-itc',
    name: 'Benapole Terrestrial ITC',
    color: '#f59e0b',
    coords: [
      [23.7808, 90.4158],
      [23.0422, 88.8986],
      [22.5726, 88.3639],
    ],
  },
];

function formatCurrencyAmount(amountUsd: number, currency: IigCurrency): string {
  const fx = FX_TABLE[currency];
  return `${fx.symbol}${Math.round(amountUsd * fx.multFromUsd).toLocaleString('en-US')}`;
}

export const MultinationalIigPortal: React.FC<MultinationalIigPortalProps> = ({
  onBackHome,
  onOpenIspApp,
  onEnterHeadPortalSession,
  initialBridgeToken,
  onBackToMasterOwner,
}) => {
  // Security: Keep Bearer token exclusively in React memory (never localStorage)
  const [token, setToken] = useState<string>('');
  const [directoryAccounts, setDirectoryAccounts] = useState<IigDirectoryAccountOption[]>([]);
  const [directoryRoles, setDirectoryRoles] = useState<IigRoleDefinition[]>([]);
  const [companyBanner, setCompanyBanner] = useState<IigCompanyProfile | null>(null);

  const [loginCode, setLoginCode] = useState('IIG-CEO-01');
  const [loginPass, setLoginPass] = useState('');
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  const [workspace, setWorkspace] = useState<IigPortalWorkspaceData | null>(null);
  const [loadingWorkspace, setLoadingWorkspace] = useState(false);
  const [activeTab, setActiveTab] = useState<IigNavTab>('overview');
  const [currency, setCurrency] = useState<IigCurrency>('USD');
  const [notice, setNotice] = useState<string | null>(null);
  const [errorNotice, setErrorNotice] = useState<string | null>(null);
  const [circuitSearch, setCircuitSearch] = useState('');

  // Modal states
  const [showCircuitModal, setShowCircuitModal] = useState(false);
  const [circuitForm, setCircuitForm] = useState({
    customerName: '',
    country: 'Singapore',
    corridor: 'Dhaka Core -> Cox Bazar CLS -> Tuas SG1',
    serviceType: 'IPLC / IEPL' as 'IP Transit' | 'IPLC / IEPL' | 'Subsea Wavelength' | 'Cross-Border ITC',
    capacityGbps: 100 as 10 | 40 | 100 | 400,
    protectionMode: 'Protected 1+1' as 'Protected 1+1' | 'Diversity Trio (Wet+Dry)' | 'Unprotected Wet',
    contractType: '3-Yr Lease' as '15-Yr IRU' | '3-Yr Lease' | 'Annual Commit',
    monthlyUsd: 16500,
  });

  const [showSwiftModal, setShowSwiftModal] = useState(false);
  const [swiftForm, setSwiftForm] = useState({
    counterparty: '',
    country: 'Singapore',
    direction: 'Receivable' as 'Receivable' | 'Payable',
    amount: 15000,
    currency: 'USD' as IigCurrency,
    dueDate: '2026-12-30',
  });

  const [showRfoModal, setShowRfoModal] = useState(false);
  const [rfoForm, setRfoForm] = useState({
    title: '',
    affectedSystem: 'SEA-ME-WE-5 Eastbound',
    outageMinutes: 0,
    protectionSwitchMs: 38,
    rootCause: '',
    remediation: 'Shifted Eastbound prefixes cleanly to SEA-ME-WE-6 & Benapole ITC.',
    slaCreditPct: 0,
  });

  // Role Management states
  const [selectedRoleKey, setSelectedRoleKey] = useState<IigRoleKey>('iig_noc_head');
  const [draftRolePerms, setDraftRolePerms] = useState<IigPermissionKey[]>([]);
  const [draftRoleSummary, setDraftRoleSummary] = useState('');
  const [roleSaveBusy, setRoleSaveBusy] = useState(false);

  const [showNewRoleModal, setShowNewRoleModal] = useState(false);
  const [creatingCustomRole, setCreatingCustomRole] = useState(false);
  const [newRoleForm, setNewRoleForm] = useState({
    title: '',
    key: '',
    department: 'IIG International Carrier Ops',
    clearanceLevel: 'L2 Operations' as 'L4 Executive' | 'L3 Management' | 'L2 Operations' | 'L1 Partner',
    summary: '',
    defaultPermissions: ['view_global_map', 'view_wholesale_circuits'] as IigPermissionKey[],
  });

  const [showAddStaffModal, setShowAddStaffModal] = useState(false);
  const [newStaffForm, setNewStaffForm] = useState({
    employeeCode: '',
    fullName: '',
    email: '',
    designation: '',
    popRegion: 'Singapore Equinix SG1',
    roleKey: 'iig_noc_engineer' as IigRoleKey,
    passcode: 'iig2026',
    mfaRequired: true,
  });
  const [editingStaff, setEditingStaff] = useState<IigStaffPublicView | null>(null);
  const [staffEditForm, setStaffEditForm] = useState({
    roleKey: 'iig_noc_engineer' as IigRoleKey,
    status: 'Active' as 'Active' | 'Suspended',
    popRegion: '',
    mfaRequired: false,
    newPasscode: '',
    customPermissions: [] as IigPermissionKey[],
    deniedPermissions: [] as IigPermissionKey[],
  });

  // Self-Service RTBH / FlowSpec Anti-DDoS State
  const [rtbhForm, setRtbhForm] = useState({
    prefix: '',
    mode: 'RTBH Blackhole (65535:666)' as 'RTBH Blackhole (65535:666)' | 'FlowSpec Scrubbing (138901:999)',
    reason: '',
    customerName: '',
  });
  const [rtbhBusy, setRtbhBusy] = useState(false);

  // LOA / BGP Script Modal State
  const [loaModalTarget, setLoaModalTarget] = useState<{
    referenceId: string;
    companyName: string;
    contactName: string;
    asnNumber?: string;
    serviceType: string;
    capacityGbps: number;
    preferredPop: string;
  } | null>(null);
  const [headBridgeModalOpen, setHeadBridgeModalOpen] = useState(false);

  const mapContainerRef = useRef<HTMLDivElement | null>(null);
  const mapInstanceRef = useRef<L.Map | null>(null);

  const notifyOk = (msg: string) => {
    setErrorNotice(null);
    setNotice(msg);
  };
  const notifyErr = (msg: string) => {
    setNotice(null);
    setErrorNotice(msg);
  };

  useEffect(() => {
    if (!notice) return;
    const t = window.setTimeout(() => setNotice(null), 5000);
    return () => window.clearTimeout(t);
  }, [notice]);

  useEffect(() => {
    void iigPortalApi
      .getDirectory()
      .then((res) => {
        setCompanyBanner(res.companyProfile);
        setDirectoryRoles(res.roles);
        setDirectoryAccounts(res.accounts);
      })
      .catch(() => {
        // Ignore directory fetch error before backend comes up
      });
  }, []);

  const loadWorkspace = useCallback(async (bearer: string) => {
    setLoadingWorkspace(true);
    try {
      const data = await iigPortalApi.getWorkspace(bearer);
      setWorkspace(data);
    } catch (err) {
      notifyErr(err instanceof Error ? err.message : 'Unable to refresh IIG workspace.');
    } finally {
      setLoadingWorkspace(false);
    }
  }, []);

  useEffect(() => {
    if (!initialBridgeToken) return;
    setToken(initialBridgeToken);
    void loadWorkspace(initialBridgeToken);
  }, [initialBridgeToken, loadWorkspace]);

  // Keep Role Matrix editor synced when selectedRoleKey or workspace updates
  useEffect(() => {
    if (!workspace) return;
    const found = workspace.roles.find((r) => r.key === selectedRoleKey);
    if (found) {
      setDraftRolePerms([...found.defaultPermissions]);
      setDraftRoleSummary(found.summary);
    }
  }, [workspace, selectedRoleKey]);

  const activePerms = useMemo(() => {
    return new Set<IigPermissionKey>(workspace?.currentStaff.effectivePermissions || []);
  }, [workspace]);

  const hasPerm = useCallback(
    (perm: IigPermissionKey) => activePerms.has(perm),
    [activePerms]
  );

  // Initialize Keyless Leaflet Subsea & CLS Map when tab is active
  useEffect(() => {
    if (activeTab !== 'subsea-map' || !workspace || !mapContainerRef.current) return;
    if (mapInstanceRef.current) {
      mapInstanceRef.current.remove();
      mapInstanceRef.current = null;
    }

    const map = L.map(mapContainerRef.current, {
      center: [18.5, 84.0],
      zoom: 4,
      zoomControl: true,
      attributionControl: false,
    });
    mapInstanceRef.current = map;

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18,
      className: 'iig-osm-glass-tiles',
    }).addTo(map);

    for (const arc of CABLE_ARCS) {
      const cableState = workspace.subseaSystems.find((s) => s.id === arc.id);
      const isFault = cableState?.status === 'Shunt Fault';
      L.polyline(arc.coords, {
        color: isFault ? '#e11d48' : arc.color,
        weight: isFault ? 3.5 : 3,
        dashArray: isFault ? '6 6' : undefined,
        opacity: 0.94,
      })
        .bindTooltip(`${arc.name} · ${cableState?.status || 'Operational'}`, {
          className: 'iig-leaflet-tooltip',
        })
        .addTo(map);
    }

    for (const pt of CLS_POINTS) {
      L.circleMarker([pt.lat, pt.lng], {
        radius: 6.5,
        color: '#ffffff',
        weight: 2.5,
        fillColor: pt.code.includes('CLS') ? '#0284c7' : pt.code.includes('ITC') ? '#d97706' : '#059669',
        fillOpacity: 1,
      })
        .bindTooltip(`${pt.code} · ${pt.name} (${pt.role})`, {
          className: 'iig-leaflet-tooltip',
        })
        .addTo(map);
    }

    return () => {
      map.remove();
      mapInstanceRef.current = null;
    };
  }, [activeTab, workspace]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoginBusy(true);
    setLoginError(null);
    try {
      const res = await iigPortalApi.login(loginCode.trim().toUpperCase(), loginPass.trim());
      setToken(res.token);
      setActiveTab('overview');
      await loadWorkspace(res.token);
      notifyOk(`Signed in as ${res.staff.fullName} (${res.staff.designation}).`);
    } catch (err) {
      setLoginError(err instanceof Error ? err.message : 'IIG authentication failed.');
    } finally {
      setLoginBusy(false);
    }
  }

  function handleLogout() {
    setToken('');
    setWorkspace(null);
    setNotice(null);
    setErrorNotice(null);
  }

  const visibleNavItems = useMemo(() => {
    const all: Array<{
      id: IigNavTab;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      visible: boolean;
    }> = [
      { id: 'overview', label: 'Executive Overview', icon: Activity, visible: true },
      {
        id: 'subsea-map',
        label: 'Subsea & CLS Map',
        icon: Compass,
        visible: hasPerm('view_global_map'),
      },
      {
        id: 'bgp-rfo',
        label: 'Tier-1 BGP, RTBH & RFO',
        icon: Network,
        visible:
          hasPerm('view_global_map') ||
          hasPerm('manage_bgp_peering') ||
          hasPerm('issue_rfo_reports') ||
          workspace?.currentStaff.roleKey === 'iig_partner_client',
      },
      {
        id: 'wholesale',
        label: 'Wholesale Circuits',
        icon: Globe,
        visible: hasPerm('view_wholesale_circuits'),
      },
      {
        id: 'swift-treasury',
        label: 'SWIFT Treasury',
        icon: CreditCard,
        visible: hasPerm('view_swift_billing'),
      },
      {
        id: 'regulatory',
        label: 'BTRC & Audit Log',
        icon: ShieldCheck,
        visible: hasPerm('view_regulatory_audit'),
      },
      {
        id: 'enterprise-ops',
        label: 'Enterprise Suite',
        icon: Building2,
        visible:
          hasPerm('view_regulatory_audit') ||
          hasPerm('view_swift_billing') ||
          hasPerm('manage_iig_roles'),
      },
      {
        id: 'role-management',
        label: 'Role Management',
        icon: Users,
        visible: hasPerm('manage_iig_roles'),
      },
    ];
    return all.filter((i) => i.visible);
  }, [hasPerm, workspace]);

  const filteredCircuits = useMemo(() => {
    if (!workspace) return [];
    const q = circuitSearch.trim().toLowerCase();
    if (!q) return workspace.circuits;
    return workspace.circuits.filter(
      (c) =>
        c.circuitCode.toLowerCase().includes(q) ||
        c.customerName.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q) ||
        c.corridor.toLowerCase().includes(q)
    );
  }, [workspace, circuitSearch]);

  const stats = useMemo(() => {
    if (!workspace) {
      return { totalLitGbps: 0, bgpGbps: 0, monthlyRevUsd: 0, pendingSwiftUsd: 0 };
    }
    const totalLitGbps = workspace.subseaSystems.reduce((sum, s) => sum + s.litGbps, 0);
    const bgpGbps = workspace.bgpSessions.reduce((sum, b) => sum + b.utilizationGbps, 0);
    const monthlyRevUsd = workspace.circuits.reduce((sum, c) => sum + c.monthlyUsd, 0);
    const pendingSwiftUsd = workspace.settlements
      .filter((s) => s.status === 'Pending SWIFT')
      .reduce((sum, s) => sum + s.usdEquivalent, 0);
    return { totalLitGbps, bgpGbps, monthlyRevUsd, pendingSwiftUsd };
  }, [workspace]);

  // ============================================================================
  // UNAUTHENTICATED STANDALONE MULTINATIONAL IIG SIGN-IN GATE
  // ============================================================================
  if (!workspace || !token) {
    return (
      <div className="iig-glass-white-3d min-h-screen text-slate-900">
        {/* Strict 3-Zone Top Header */}
        <header className="iig-neu-topbar px-6 py-4">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-8">
            <span className="font-display text-base font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0">
              {companyBanner?.brandName || 'ALOBD Ltd IIG Carrier Portal'}
            </span>
            <nav className="hidden items-center gap-6 text-xs font-medium text-slate-400 md:flex">
              <span className="whitespace-nowrap shrink-0">Route: /iig-portal</span>
              <span className="whitespace-nowrap shrink-0">{companyBanner?.asn || 'AS58715'}</span>
              <span className="whitespace-nowrap shrink-0">
                SWIFT: {companyBanner?.swiftBic || 'ALOBDDHXXX'}
              </span>
              <span className="whitespace-nowrap shrink-0">8-Tier RBAC</span>
            </nav>
            <div className="flex items-center gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setHeadBridgeModalOpen(true)}
                className="inline-flex items-center gap-2 rounded-lg border border-cyan-500/45 bg-cyan-500/15 px-3.5 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 whitespace-nowrap shrink-0"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                <span>Head Portal Access</span>
              </button>
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-2 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500 hover:text-white whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Back to Platform</span>
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-7xl px-6 py-10">
          <div className="grid gap-8 lg:grid-cols-12 items-start">
            {/* Left: Sign-in Panel */}
            <section className="iig-neu-card rounded-2xl border p-7 lg:col-span-5">
              <p className="text-xs font-semibold text-sky-700">
                Standalone Multinational IIG Portal
              </p>
              <h1 className="mt-2 font-display text-2xl font-bold tracking-tight text-white">
                Executive, Subsea NOC &amp; Carrier Role Sign In
              </h1>
              <p className="mt-2 text-sm leading-relaxed text-slate-400">
                Dedicated gateway for international transit, SEA-ME-WE landing ops, multi-currency SWIFT settlements, and granular RBAC across every IIG department.
              </p>

              {loginError && (
                <div className="mt-4 flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                  <span>{loginError}</span>
                </div>
              )}

              <form onSubmit={handleLogin} className="mt-6 space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-300">
                    IIG Employee Code / Partner ID
                  </label>
                  <input
                    type="text"
                    value={loginCode}
                    onChange={(e) => setLoginCode(e.target.value)}
                    placeholder="e.g. IIG-CEO-01"
                    required
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3.5 py-2.5 font-mono text-sm text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">
                    Passcode
                  </label>
                  <input
                    type="password"
                    value={loginPass}
                    onChange={(e) => setLoginPass(e.target.value)}
                    placeholder="Enter your IIG passcode (demo: iig2026)"
                    required
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3.5 py-2.5 font-mono text-sm text-white focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    disabled={loginBusy}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-cyan-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-cyan-500 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Lock className="h-4 w-4" />
                    <span>{loginBusy ? 'Authenticating…' : 'Sign In to IIG Portal'}</span>
                  </button>
                  {onOpenIspApp && (
                    <button
                      type="button"
                      onClick={onOpenIspApp}
                      className="rounded-lg border border-slate-700 bg-[#0B1120] px-4 py-2.5 text-xs font-semibold text-slate-300 hover:border-slate-500 whitespace-nowrap shrink-0"
                    >
                      Open Retail ISP Portal
                    </button>
                  )}
                </div>
              </form>

              <div className="mt-6 border-t border-slate-800 pt-4 text-xs text-slate-400 space-y-1">
                <div>
                  License: <span className="font-mono text-slate-200">{companyBanner?.btrcIigLicenseNo || 'BTRC/LL/IIG-2026-009'}</span>
                </div>
                <div>
                  HQ &amp; PoP: <span className="text-slate-200">{companyBanner?.headquarters || 'Dhaka Gulshan-2 · Singapore Equinix SG1'}</span>
                </div>
                <div>
                  24/7 Carrier NOC: <span className="font-mono text-slate-200">{companyBanner?.nocHotline || '+880 9612-880900'}</span>
                </div>
              </div>
            </section>

            {/* Right: 8 Organizational Position Quick-Test Cards */}
            <section className="iig-neu-card rounded-2xl border p-7 lg:col-span-7">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4">
                <div>
                  <h2 className="font-display text-lg font-bold text-white">
                    Multinational IIG Organizational Positions (8 Roles)
                  </h2>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Click any executive, engineering, financial, or regulatory position below to pre-fill credentials (sandbox passcode: <span className="font-mono text-cyan-300">iig2026</span>) and inspect strict RBAC isolation.
                  </p>
                </div>
                <span className="font-mono text-xs text-slate-400 tabular-nums">
                  {directoryAccounts.length || 8} Positions Active
                </span>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                {directoryAccounts.map((acc) => {
                  const roleDef = directoryRoles.find((r) => r.key === acc.roleKey);
                  const selected = loginCode.toUpperCase() === acc.employeeCode.toUpperCase();
                  return (
                    <button
                      key={acc.id}
                      type="button"
                      onClick={() => {
                        setLoginCode(acc.employeeCode);
                        setLoginPass('iig2026');
                        setLoginError(null);
                      }}
                      className={`rounded-xl border p-3.5 text-left transition ${
                        selected
                          ? 'iig-neu-nav-active'
                          : 'iig-neu-tile border-white/90 bg-white/75'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-mono text-xs font-bold text-cyan-300">
                          {acc.employeeCode}
                        </span>
                        <span className="text-[11px] font-medium text-slate-400">
                          {roleDef?.clearanceLevel || 'Role'} · {roleDef?.defaultPermissions.length || 0} Perms
                        </span>
                      </div>
                      <div className="mt-1 text-sm font-semibold text-white">{acc.designation}</div>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-slate-400">
                        <span>{acc.fullName}</span>
                        <span aria-hidden="true">·</span>
                        <span className="truncate">{acc.popRegion}</span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </section>
          </div>
        </main>
        <IigHeadAccessBridgeModal
          open={headBridgeModalOpen}
          onClose={() => setHeadBridgeModalOpen(false)}
          defaultCompanyName={companyBanner?.legalEntity || companyBanner?.brandName}
          onEnterHeadPortalSession={onEnterHeadPortalSession}
          onOpenHeadLogin={onOpenIspApp}
          onNotify={notifyOk}
        />
      </div>
    );
  }

  // ============================================================================
  // AUTHENTICATED MULTINATIONAL IIG PORTAL SHELL
  // ============================================================================
  const currentRoleDef = workspace.roles.find((r) => r.key === workspace.currentStaff.roleKey);

  return (
    <div className="iig-glass-white-3d flex min-h-screen text-slate-900">
      {/* Left 256px Navigation Sidebar */}
      <aside className="iig-neu-sidebar hidden w-64 shrink-0 flex-col lg:flex">
        <div className="border-b border-slate-300/45 px-5 py-4">
          <div className="font-display text-sm font-bold text-slate-900">
            {workspace.companyProfile.brandName}
          </div>
          <div className="mt-1 flex items-center gap-1.5 font-mono text-[11px] text-slate-600">
            <span>{workspace.companyProfile.asn}</span>
            <span aria-hidden="true">·</span>
            <span>{workspace.companyProfile.swiftBic}</span>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5 p-3" aria-label="IIG Portal Navigation">
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`flex w-full items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-left text-xs font-semibold transition whitespace-nowrap ${
                  active
                    ? 'iig-neu-nav-active'
                    : 'text-slate-600 border border-transparent hover:bg-white/75 hover:text-sky-700'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-800 p-4 space-y-2.5">
          <div className="text-xs">
            <div className="font-semibold text-white">{workspace.currentStaff.fullName}</div>
            <div className="text-[11px] text-cyan-300">{workspace.currentStaff.designation}</div>
            <div className="mt-1 font-mono text-[11px] text-slate-400">
              {workspace.currentStaff.employeeCode} · {currentRoleDef?.clearanceLevel}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-semibold text-slate-300 hover:border-rose-500/50 hover:text-rose-200 whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Bar Contract: Breadcrumb on left, concise controls on right */}
        <header className="iig-neu-topbar sticky top-0 z-20 flex flex-wrap items-center justify-between gap-4 px-6 py-3">
          <div className="flex items-center gap-2 text-xs text-slate-600">
            <span className="font-semibold text-slate-900">Multinational IIG</span>
            <span aria-hidden="true">/</span>
            <span className="text-slate-700">{workspace.currentStaff.designation}</span>
            <span aria-hidden="true">/</span>
            <span className="font-semibold text-sky-700">
              {visibleNavItems.find((n) => n.id === activeTab)?.label || 'Overview'}
            </span>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <label className="iig-neu-dock inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1.5 text-xs">
              <span>Currency:</span>
              <select
                value={currency}
                onChange={(e) => setCurrency(e.target.value as IigCurrency)}
                className="iig-bare-select bg-transparent font-mono font-semibold text-sky-700 focus:outline-none"
              >
                {(['USD', 'SGD', 'EUR', 'AED', 'BDT'] as IigCurrency[]).map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </label>

            <button
              type="button"
              onClick={() => void loadWorkspace(token)}
              disabled={loadingWorkspace}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingWorkspace ? 'animate-spin' : ''}`} />
              <span>Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white lg:hidden whitespace-nowrap shrink-0"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>

            <button
              type="button"
              onClick={() => setHeadBridgeModalOpen(true)}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/45 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 whitespace-nowrap shrink-0"
            >
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Head Portal Access</span>
            </button>

            {onBackToMasterOwner && (
              <button
                type="button"
                onClick={onBackToMasterOwner}
                className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/50 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="h-3.5 w-3.5" />
                <span>Master Owner</span>
              </button>
            )}

            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-slate-500 whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Platform Home</span>
            </button>
          </div>
        </header>

        {/* Mobile Tab Switcher */}
        <div className="iig-neu-topbar flex items-center gap-1.5 overflow-x-auto px-4 py-2 lg:hidden">
          {visibleNavItems.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setActiveTab(item.id)}
              className={`rounded-xl px-3 py-1.5 text-xs font-semibold whitespace-nowrap shrink-0 ${
                activeTab === item.id
                  ? 'iig-neu-nav-active'
                  : 'text-slate-600 hover:text-sky-700'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Toast Banners */}
        {(notice || errorNotice) && (
          <div className="px-6 pt-4">
            {notice && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-4 py-2.5 text-xs text-emerald-200">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{notice}</span>
                </div>
                <button type="button" onClick={() => setNotice(null)} aria-label="Dismiss notice">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
            {errorNotice && (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-rose-500/40 bg-rose-950/40 px-4 py-2.5 text-xs text-rose-200">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                  <span>{errorNotice}</span>
                </div>
                <button type="button" onClick={() => setErrorNotice(null)} aria-label="Dismiss error">
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
        )}

        <main className="mx-auto w-full max-w-[1440px] flex-1 space-y-6 p-6">
          {/* ============================================================== */}
          {/* TAB 1: EXECUTIVE OVERVIEW & ACTIVE POSITION CAPABILITIES        */}
          {/* ============================================================== */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
                <div>
                  <p className="text-xs font-medium text-slate-400">
                    {workspace.companyProfile.legalEntity} · {workspace.companyProfile.btrcIigLicenseNo}
                  </p>
                  <h1 className="mt-1 font-display text-2xl font-bold text-white">
                    Welcome, {workspace.currentStaff.fullName}
                  </h1>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
                    <span className="font-semibold text-cyan-300">
                      {workspace.currentStaff.designation}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{workspace.currentStaff.department}</span>
                    <span aria-hidden="true">·</span>
                    <span>{workspace.currentStaff.popRegion}</span>
                  </div>
                </div>
                {hasPerm('manage_iig_roles') && (
                  <button
                    type="button"
                    onClick={() => setActiveTab('role-management')}
                    className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap shrink-0"
                  >
                    <Users className="h-3.5 w-3.5" />
                    <span>Open Role Management ({workspace.roles.length} Positions)</span>
                  </button>
                )}
              </div>

              {/* 4-Column Sculpted 3D Glassy White KPI Strip */}
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <div className="iig-neu-tile rounded-2xl border p-5">
                  <div className="text-xs font-medium text-slate-600">Lit Subsea &amp; ITC Capacity</div>
                  <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-slate-900">
                    {hasPerm('view_global_map') ? `${(stats.totalLitGbps / 1000).toFixed(2)} Tbps` : 'Restricted'}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {hasPerm('view_global_map')
                      ? `${workspace.subseaSystems.length} International Corridors`
                      : 'Requires view_global_map'}
                  </div>
                </div>

                <div className="iig-neu-tile rounded-2xl border p-5">
                  <div className="text-xs font-medium text-slate-600">Tier-1 BGP Utilization</div>
                  <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-emerald-700">
                    {hasPerm('view_global_map') ? `${stats.bgpGbps.toLocaleString()} Gbps` : 'Restricted'}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {hasPerm('view_global_map')
                      ? `${workspace.bgpSessions.length} Peering / Transit Peers`
                      : 'Requires view_global_map'}
                  </div>
                </div>

                <div className="iig-neu-tile rounded-2xl border p-5">
                  <div className="text-xs font-medium text-slate-600">Active Wholesale MRC</div>
                  <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-sky-700">
                    {hasPerm('view_wholesale_circuits')
                      ? formatCurrencyAmount(stats.monthlyRevUsd, currency)
                      : 'Restricted'}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {hasPerm('view_wholesale_circuits')
                      ? `${workspace.circuits.length} MNC / Carrier Circuits`
                      : 'Requires view_wholesale_circuits'}
                  </div>
                </div>

                <div className="iig-neu-tile rounded-2xl border p-5">
                  <div className="text-xs font-medium text-slate-600">Pending SWIFT Settlements</div>
                  <div className="mt-2 font-mono text-2xl font-bold tabular-nums text-amber-700">
                    {hasPerm('view_swift_billing')
                      ? formatCurrencyAmount(stats.pendingSwiftUsd, currency)
                      : 'Restricted'}
                  </div>
                  <div className="mt-1 text-xs text-slate-500">
                    {hasPerm('view_swift_billing')
                      ? `${workspace.settlements.filter((s) => s.status === 'Pending SWIFT').length} Open SWIFT Invoices`
                      : 'Requires view_swift_billing'}
                  </div>
                </div>
              </div>

              {/* Active Position RBAC Capability Matrix */}
              <div className="rounded-xl border border-slate-800 bg-[#11192C] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-white">
                      Your Active Role Clearance &amp; Permissions ({workspace.currentStaff.effectivePermissions.length}/{workspace.permissionsCatalog.length})
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      {currentRoleDef?.summary} Enforced identically on server API endpoints and navigation.
                    </p>
                  </div>
                  <span className="font-mono text-xs font-semibold text-cyan-300">
                    {currentRoleDef?.clearanceLevel}
                  </span>
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
                  {workspace.permissionsCatalog.map((perm) => {
                    const allowed = hasPerm(perm.key);
                    return (
                      <div
                        key={perm.key}
                        className={`rounded-lg border p-3 text-xs ${
                          allowed
                            ? 'border-emerald-500/35 bg-emerald-950/20 text-slate-100'
                            : 'border-slate-800 bg-[#0B1120] text-slate-500'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold">{perm.label}</span>
                          {allowed ? (
                            <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                          )}
                        </div>
                        <div className="mt-1 text-[11px] opacity-80">
                          {allowed ? 'Authorized' : 'Locked for Position'} · {perm.category}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Quick Organization Roster Summary */}
              <div className="rounded-xl border border-slate-800 bg-[#11192C] p-5">
                <h2 className="font-display text-base font-bold text-white">
                  Multinational IIG Organizational Hierarchy (8 Positions)
                </h2>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="py-2.5 pr-4 font-semibold">Position Title</th>
                        <th className="py-2.5 pr-4 font-semibold">Department</th>
                        <th className="py-2.5 pr-4 font-semibold">Clearance</th>
                        <th className="py-2.5 pr-4 font-semibold">Mandate</th>
                        <th className="py-2.5 text-right font-semibold tabular-nums">Capabilities</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {workspace.roles.map((r) => {
                        const isMine = r.key === workspace.currentStaff.roleKey;
                        return (
                          <tr key={r.key} className={isMine ? 'bg-cyan-950/20' : 'hover:bg-slate-800/30'}>
                            <td className="py-2.5 pr-4 font-semibold text-white">
                              {r.title}
                              {isMine && <span className="ml-2 text-cyan-300">(Current Session)</span>}
                            </td>
                            <td className="py-2.5 pr-4 text-slate-300">{r.department}</td>
                            <td className="py-2.5 pr-4 font-mono text-slate-300">{r.clearanceLevel}</td>
                            <td className="py-2.5 pr-4 text-slate-400 max-w-md">{r.summary}</td>
                            <td className="py-2.5 text-right font-mono tabular-nums text-cyan-300">
                              {r.defaultPermissions.length}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 2: GLOBAL SUBSEA CLS MAP & COTDR TELEMETRY                  */}
          {/* ============================================================== */}
          {activeTab === 'subsea-map' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-xl font-bold text-white">
                    Global Submarine Cable &amp; Cross-Border ITC Telemetry
                  </h1>
                  <p className="mt-1 text-xs text-slate-400">
                    Keyless NOC GIS corridor tracking Kuakata CLS, Cox&apos;s Bazar CLS, Singapore SG1, Fujairah, Marseille &amp; Benapole ITC.
                  </p>
                </div>
                {!hasPerm('manage_subsea_faults') && (
                  <span className="text-xs font-medium text-amber-300">
                    Read-Only Optical View · Fault Controls require NOC Engineering clearance
                  </span>
                )}
              </div>

              <div className="overflow-hidden rounded-xl border border-slate-800 bg-[#11192C]">
                <div ref={mapContainerRef} className="h-[380px] w-full bg-[#090d16]" />
              </div>

              <div className="grid gap-4 lg:grid-cols-3">
                {workspace.subseaSystems.map((sys) => {
                  const isFault = sys.status === 'Shunt Fault';
                  return (
                    <div
                      key={sys.id}
                      className="rounded-xl border border-slate-800 bg-[#11192C] p-4 flex flex-col justify-between gap-3"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-bold text-white">{sys.name}</h3>
                          <span
                            className={`inline-flex items-center gap-1 text-xs font-semibold ${
                              isFault ? 'text-rose-400' : 'text-emerald-400'
                            }`}
                          >
                            {isFault ? (
                              <AlertTriangle className="h-3.5 w-3.5" />
                            ) : (
                              <CheckCircle2 className="h-3.5 w-3.5" />
                            )}
                            <span>{sys.status}</span>
                          </span>
                        </div>
                        <div className="mt-1 text-xs text-slate-400">{sys.clsPair}</div>

                        <div className="mt-3 grid grid-cols-3 gap-2 border-t border-slate-800 pt-3 font-mono text-xs tabular-nums">
                          <div>
                            <div className="text-[11px] text-slate-400">Owned MIU</div>
                            <div className="font-bold text-white">{sys.ownedMiu}</div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-400">Lit / Cap</div>
                            <div className="font-bold text-cyan-300">
                              {sys.litGbps}G / {sys.capacityTbps}T
                            </div>
                          </div>
                          <div>
                            <div className="text-[11px] text-slate-400">OSNR / PFE</div>
                            <div className="font-bold text-emerald-300">
                              {sys.osnrDb}dB · {sys.pfeKv}kV
                            </div>
                          </div>
                        </div>

                        {isFault && (
                          <div className="mt-3 rounded-lg border border-rose-500/35 bg-rose-950/30 p-2.5 text-xs text-rose-200">
                            <div className="flex items-center gap-1.5 font-semibold">
                              <Ship className="h-3.5 w-3.5 text-rose-400" />
                              <span>
                                COTDR Fault @ {sys.faultKm}km · {sys.repairShip} (ETA {sys.etaHours}h)
                              </span>
                            </div>
                          </div>
                        )}
                      </div>

                      {hasPerm('manage_subsea_faults') && (
                        <button
                          type="button"
                          onClick={async () => {
                            try {
                              const res = await iigPortalApi.toggleSubseaFault(token, sys.id, {
                                mode: isFault ? 'restore' : 'fault',
                              });
                              notifyOk(res.message);
                              await loadWorkspace(token);
                            } catch (err) {
                              notifyErr(err instanceof Error ? err.message : 'Action failed.');
                            }
                          }}
                          className={`inline-flex w-full items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                            isFault
                              ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                              : 'border-amber-500/40 bg-amber-500/10 text-amber-200 hover:bg-amber-500/20'
                          }`}
                        >
                          <Anchor className="h-3.5 w-3.5" />
                          <span>
                            {isFault ? 'Clear Fault & Restore Nominal' : 'Simulate Shunt Fault & Ship ETA'}
                          </span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 3: TIER-1 BGP PEERING & CARRIER RFO DESK                   */}
          {/* ============================================================== */}
          {activeTab === 'bgp-rfo' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-xl font-bold text-white">
                    Tier-1 IP Transit, IXP Peering &amp; Formal Carrier RFO Desk
                  </h1>
                  <p className="mt-1 text-xs text-slate-400">
                    Real-time wet-to-dry BGP traffic engineering across Telia/Arelion, NTT, TATA, SGIX/DE-CIX with RPKI Strict ROA verification.
                  </p>
                </div>
                {hasPerm('issue_rfo_reports') && (
                  <button
                    type="button"
                    onClick={() => setShowRfoModal(true)}
                    className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap shrink-0"
                  >
                    <FileText className="h-3.5 w-3.5" />
                    <span>Issue Formal RFO Report</span>
                  </button>
                )}
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#11192C] p-5">
                <h2 className="font-display text-base font-bold text-white">
                  Global BGP Sessions &amp; Path Controls
                </h2>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="py-2.5 pr-4 font-semibold">Tier-1 / IXP Peer</th>
                        <th className="py-2.5 pr-4 font-semibold">ASN · PoP</th>
                        <th className="py-2.5 pr-4 font-semibold">Corridor Path</th>
                        <th className="py-2.5 pr-4 font-semibold text-right">Traffic / Cap</th>
                        <th className="py-2.5 pr-4 font-semibold text-right">RTT · RPKI</th>
                        <th className="py-2.5 pr-4 font-semibold">State</th>
                        <th className="py-2.5 text-right font-semibold">Controls &amp; LOA</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {workspace.bgpSessions.map((bgp) => (
                        <tr key={bgp.id} className="hover:bg-slate-800/30">
                          <td className="py-3 pr-4 font-semibold text-white">{bgp.peerName}</td>
                          <td className="py-3 pr-4 font-mono text-slate-300">
                            {bgp.asn} · {bgp.popLocation}
                          </td>
                          <td className="py-3 pr-4 text-slate-300">{bgp.pathType}</td>
                          <td className="py-3 pr-4 text-right font-mono tabular-nums text-cyan-300">
                            {bgp.utilizationGbps} / {bgp.capacityGbps}G
                          </td>
                          <td className="py-3 pr-4 text-right font-mono tabular-nums text-slate-300">
                            {bgp.rttMs}ms · {bgp.rpkiStatus}
                          </td>
                          <td className="py-3 pr-4 font-semibold">
                            <span
                              className={
                                bgp.state === 'Established'
                                  ? 'text-emerald-400'
                                  : bgp.state === 'Failover Active'
                                    ? 'text-cyan-300'
                                    : 'text-amber-300'
                              }
                            >
                              {bgp.state}
                            </span>
                          </td>
                          <td className="py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() =>
                                  setLoaModalTarget({
                                    referenceId: `BGP-${bgp.asn}`,
                                    companyName: bgp.peerName,
                                    contactName: workspace.currentStaff.fullName,
                                    asnNumber: bgp.asn,
                                    serviceType: 'IP Transit / Peering',
                                    capacityGbps: bgp.capacityGbps,
                                    preferredPop: bgp.popLocation,
                                  })
                                }
                                className="rounded border border-amber-500/40 bg-amber-500/10 px-2 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20 whitespace-nowrap shrink-0"
                              >
                                LOA &amp; BGP
                              </button>
                              {hasPerm('manage_bgp_peering') &&
                                (['Established', 'Failover Active', 'Drain / Backup'] as const).map(
                                  (st) => (
                                    <button
                                      key={st}
                                      type="button"
                                      disabled={bgp.state === st}
                                      onClick={async () => {
                                        try {
                                          const res = await iigPortalApi.switchBgpSession(
                                            token,
                                            bgp.id,
                                            st
                                          );
                                          notifyOk(res.message);
                                          await loadWorkspace(token);
                                        } catch (err) {
                                          notifyErr(
                                            err instanceof Error ? err.message : 'BGP switch failed.'
                                          );
                                        }
                                      }}
                                      className={`rounded border px-2 py-1 text-[11px] font-medium whitespace-nowrap shrink-0 ${
                                        bgp.state === st
                                          ? 'border-cyan-500/60 bg-cyan-500/15 text-cyan-200'
                                          : 'border-slate-700 bg-[#0B1120] text-slate-300 hover:border-slate-500'
                                      }`}
                                    >
                                      {st === 'Drain / Backup' ? 'Drain' : st === 'Failover Active' ? 'Failover' : 'Nominal'}
                                    </button>
                                  )
                                )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Self-Service Anti-DDoS Mitigation (RTBH 65535:666 & FlowSpec) */}
              <div className="rounded-xl border border-rose-500/30 bg-[#11192C] p-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                      <ShieldAlert className="h-4 w-4 text-rose-400" />
                      <span>Self-Service Anti-DDoS Mitigation (RTBH 65535:666 &amp; FlowSpec)</span>
                    </h2>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Inject BGP Blackhole (<span className="font-mono text-amber-300">65535:666</span>) or Scrubbing Redirect (<span className="font-mono text-cyan-300">138901:999</span>) on public prefixes (/24–/32 IPv4, /48–/128 IPv6). RFC1918 &amp; reserved blocks are rejected.
                    </p>
                  </div>
                </div>

                {(hasPerm('manage_bgp_peering') ||
                  workspace.currentStaff.roleKey === 'iig_partner_client') && (
                  <form
                    onSubmit={async (e) => {
                      e.preventDefault();
                      setRtbhBusy(true);
                      try {
                        const res = await iigPortalApi.announceRtbh(token, {
                          prefix: rtbhForm.prefix.trim(),
                          mode: rtbhForm.mode,
                          reason: rtbhForm.reason.trim(),
                          customerName: rtbhForm.customerName.trim() || undefined,
                        });
                        setRtbhForm({
                          prefix: '',
                          mode: 'RTBH Blackhole (65535:666)',
                          reason: '',
                          customerName: '',
                        });
                        notifyOk(res.message);
                        await loadWorkspace(token);
                      } catch (err) {
                        notifyErr(
                          err instanceof Error ? err.message : 'RTBH announcement rejected.'
                        );
                      } finally {
                        setRtbhBusy(false);
                      }
                    }}
                    className="grid gap-3 rounded-lg border border-slate-800 bg-[#0B1120] p-4 sm:grid-cols-2 lg:grid-cols-5 text-xs"
                  >
                    <input
                      type="text"
                      required
                      value={rtbhForm.prefix}
                      onChange={(e) => setRtbhForm({ ...rtbhForm, prefix: e.target.value })}
                      placeholder="103.133.204.55/32"
                      aria-label="Target Public CIDR Prefix"
                      className="rounded-lg border border-slate-700 bg-[#11192C] px-3 py-2 font-mono text-white focus:border-cyan-500 focus:outline-none"
                    />
                    <select
                      value={rtbhForm.mode}
                      onChange={(e) =>
                        setRtbhForm({
                          ...rtbhForm,
                          mode: e.target.value as typeof rtbhForm.mode,
                        })
                      }
                      aria-label="Mitigation Community Mode"
                      className="rounded-lg border border-slate-700 bg-[#11192C] px-3 py-2 text-white focus:border-cyan-500 focus:outline-none"
                    >
                      <option value="RTBH Blackhole (65535:666)">RTBH Blackhole (65535:666)</option>
                      <option value="FlowSpec Scrubbing (138901:999)">FlowSpec Scrubbing (138901:999)</option>
                    </select>
                    <input
                      type="text"
                      value={rtbhForm.customerName}
                      onChange={(e) => setRtbhForm({ ...rtbhForm, customerName: e.target.value })}
                      placeholder="ISP / Buyer (Optional)"
                      className="rounded-lg border border-slate-700 bg-[#11192C] px-3 py-2 text-white focus:border-cyan-500 focus:outline-none"
                    />
                    <input
                      type="text"
                      required
                      value={rtbhForm.reason}
                      onChange={(e) => setRtbhForm({ ...rtbhForm, reason: e.target.value })}
                      placeholder="SYN/UDP Flood vector"
                      className="rounded-lg border border-slate-700 bg-[#11192C] px-3 py-2 text-white focus:border-cyan-500 focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={rtbhBusy}
                      className="rounded-lg bg-rose-600 px-3 py-2 font-bold text-white hover:bg-rose-500 disabled:opacity-60 whitespace-nowrap"
                    >
                      {rtbhBusy ? 'Announcing...' : 'Announce Mitigation'}
                    </button>
                  </form>
                )}

                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="py-2 pr-3 font-semibold">Prefix</th>
                        <th className="py-2 pr-3 font-semibold">Community Mode</th>
                        <th className="py-2 pr-3 font-semibold">Buyer · Reason</th>
                        <th className="py-2 pr-3 font-semibold">Triggered By</th>
                        <th className="py-2 pr-3 font-semibold">Status</th>
                        <th className="py-2 text-right font-semibold">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {(workspace.rtbhRules || []).length === 0 ? (
                        <tr>
                          <td colSpan={6} className="py-4 text-center text-slate-400">
                            No active or historical RTBH/FlowSpec announcements.
                          </td>
                        </tr>
                      ) : (
                        (workspace.rtbhRules || []).map((rule) => (
                          <tr key={rule.id} className="hover:bg-slate-800/30">
                            <td className="py-2.5 pr-3 font-mono font-bold text-cyan-300">
                              {rule.prefix}
                            </td>
                            <td className="py-2.5 pr-3 font-mono text-amber-300">
                              {rule.mode}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-300">
                              <span className="font-semibold text-white">{rule.customerName}</span> — {rule.reason}
                            </td>
                            <td className="py-2.5 pr-3 text-slate-400">
                              {rule.announcedBy}
                            </td>
                            <td className="py-2.5 pr-3">
                              <span
                                className={`inline-block rounded px-2 py-0.5 text-[11px] font-semibold ${
                                  rule.status === 'Active'
                                    ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                                    : 'bg-slate-800 text-slate-400 border border-slate-700'
                                }`}
                              >
                                {rule.status}
                              </span>
                            </td>
                            <td className="py-2.5 text-right">
                              {rule.status === 'Active' &&
                              (hasPerm('manage_bgp_peering') ||
                                workspace.currentStaff.roleKey === 'iig_partner_client') ? (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      const res = await iigPortalApi.withdrawRtbh(token, rule.id);
                                      notifyOk(res.message);
                                      await loadWorkspace(token);
                                    } catch (err) {
                                      notifyErr(
                                        err instanceof Error ? err.message : 'Unable to withdraw RTBH rule.'
                                      );
                                    }
                                  }}
                                  className="rounded border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/25"
                                >
                                  Withdraw Rule
                                </button>
                              ) : (
                                <span className="text-[11px] text-slate-500">—</span>
                              )}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* RFO Archive */}
              <div className="rounded-xl border border-slate-800 bg-[#11192C] p-5">
                <h2 className="font-display text-base font-bold text-white">
                  Issued Carrier Reason-for-Outage (RFO) Archive ({workspace.rfoReports.length})
                </h2>
                <div className="mt-3 space-y-3">
                  {workspace.rfoReports.map((rfo) => (
                    <div
                      key={rfo.id}
                      className="rounded-lg border border-slate-800 bg-[#0B1120] p-4 space-y-2"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="font-semibold text-white">
                          <span className="font-mono text-cyan-300 mr-2">{rfo.rfoCode}</span>
                          {rfo.title}
                        </div>
                        <div className="font-mono text-xs tabular-nums text-slate-400">
                          {rfo.affectedSystem} · Switch: {rfo.protectionSwitchMs}ms · Credit: {rfo.slaCreditPct}%
                        </div>
                      </div>
                      <p className="text-xs text-slate-300">
                        <strong className="text-slate-200">Root Cause:</strong> {rfo.rootCause}
                      </p>
                      <p className="text-xs text-slate-400">
                        <strong className="text-slate-300">Remediation:</strong> {rfo.remediation} · Issued by {rfo.issuedBy}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 4: WHOLESALE CIRCUITS & MNC LEASES                         */}
          {/* ============================================================== */}
          {activeTab === 'wholesale' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-xl font-bold text-white">
                    Wholesale Carrier, IPLC &amp; MNC Capacity Ledger
                  </h1>
                  <p className="mt-1 text-xs text-slate-400">
                    Manage 10G–400G IRU leases, protected wavelengths, and cross-border ITC routes across multinational buyers.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={circuitSearch}
                      onChange={(e) => setCircuitSearch(e.target.value)}
                      placeholder="Filter circuit or buyer…"
                      className="rounded-lg border border-slate-700 bg-[#11192C] pl-8 pr-3 py-1.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  {hasPerm('provision_wholesale_circuits') && (
                    <button
                      type="button"
                      onClick={() => setShowCircuitModal(true)}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap shrink-0"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Provision MNC Circuit</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#11192C] p-5">
                {filteredCircuits.length === 0 ? (
                  <div className="py-10 text-center text-xs text-slate-400">
                    No circuits match your filter criteria.
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-xs">
                      <thead className="border-b border-slate-800 text-slate-400">
                        <tr>
                          <th className="py-2.5 pr-4 font-semibold">Circuit ID</th>
                          <th className="py-2.5 pr-4 font-semibold">Buyer / Carrier</th>
                          <th className="py-2.5 pr-4 font-semibold">Corridor &amp; Protection</th>
                          <th className="py-2.5 pr-4 font-semibold text-right">Speed · RTT</th>
                          <th className="py-2.5 pr-4 font-semibold text-right">MRC ({currency})</th>
                          <th className="py-2.5 pr-4 font-semibold text-right">Status</th>
                          <th className="py-2.5 text-right font-semibold">LOA &amp; BGP</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/70">
                        {filteredCircuits.map((c) => (
                          <tr key={c.id} className="hover:bg-slate-800/30">
                            <td className="py-3 pr-4 font-mono font-bold text-cyan-300">
                              {c.circuitCode}
                              <div className="text-[11px] font-normal text-slate-400">{c.contractType}</div>
                            </td>
                            <td className="py-3 pr-4 font-semibold text-white">
                              {c.customerName}
                              <div className="text-[11px] font-normal text-slate-400">
                                {c.country} · {c.serviceType}
                              </div>
                            </td>
                            <td className="py-3 pr-4 text-slate-300">
                              {c.corridor}
                              <div className="text-[11px] text-slate-400">{c.protectionMode}</div>
                            </td>
                            <td className="py-3 pr-4 text-right font-mono tabular-nums text-white">
                              {c.capacityGbps}G · {c.rttMs}ms
                            </td>
                            <td className="py-3 pr-4 text-right font-mono font-bold tabular-nums text-emerald-300">
                              {formatCurrencyAmount(c.monthlyUsd, currency)}/mo
                            </td>
                            <td className="py-3 pr-4 text-right font-semibold text-emerald-400">
                              {c.status}
                            </td>
                            <td className="py-3 text-right">
                              <button
                                type="button"
                                onClick={() =>
                                  setLoaModalTarget({
                                    referenceId: c.circuitCode,
                                    companyName: c.customerName,
                                    contactName: workspace.currentStaff.fullName,
                                    asnNumber: workspace.companyProfile.asn,
                                    serviceType: c.serviceType,
                                    capacityGbps: c.capacityGbps,
                                    preferredPop: c.corridor,
                                  })
                                }
                                className="rounded border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
                              >
                                LOA &amp; BGP
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 5: MULTI-CURRENCY SWIFT & BILATERAL TREASURY               */}
          {/* ============================================================== */}
          {activeTab === 'swift-treasury' && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-xl font-bold text-white">
                    International SWIFT Treasury &amp; Bilateral Carrier Netting
                  </h1>
                  <p className="mt-1 text-xs text-slate-400">
                    Multi-currency receivables and transit payables across USD, SGD, EUR, AED &amp; BDT with MT103 reconciliation.
                  </p>
                </div>
                {hasPerm('approve_swift_settlements') && (
                  <button
                    type="button"
                    onClick={() => setShowSwiftModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>Issue SWIFT Invoice</span>
                  </button>
                )}
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#11192C] p-5">
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="py-2.5 pr-4 font-semibold">Invoice &amp; MT103 Ref</th>
                        <th className="py-2.5 pr-4 font-semibold">Counterparty</th>
                        <th className="py-2.5 pr-4 font-semibold">Direction</th>
                        <th className="py-2.5 pr-4 font-semibold text-right">Billed Amount</th>
                        <th className="py-2.5 pr-4 font-semibold text-right">USD Equiv ({currency})</th>
                        <th className="py-2.5 pr-4 font-semibold">Status</th>
                        {hasPerm('approve_swift_settlements') && (
                          <th className="py-2.5 text-right font-semibold">Reconciliation</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {workspace.settlements.map((stl) => (
                        <tr key={stl.id} className="hover:bg-slate-800/30">
                          <td className="py-3 pr-4 font-mono">
                            <div className="font-bold text-white">{stl.invoiceNo}</div>
                            <div className="text-[11px] text-slate-400">{stl.swiftRef}</div>
                          </td>
                          <td className="py-3 pr-4">
                            <div className="font-semibold text-white">{stl.counterparty}</div>
                            <div className="text-[11px] text-slate-400">
                              {stl.country} · Due {stl.dueDate}
                            </div>
                          </td>
                          <td className="py-3 pr-4 font-medium text-slate-300">{stl.direction}</td>
                          <td className="py-3 pr-4 text-right font-mono tabular-nums text-white">
                            {stl.currency} {stl.amount.toLocaleString()}
                          </td>
                          <td className="py-3 pr-4 text-right font-mono tabular-nums text-cyan-300">
                            {formatCurrencyAmount(stl.usdEquivalent, currency)}
                          </td>
                          <td className="py-3 pr-4 font-semibold">
                            <span
                              className={
                                stl.status === 'Pending SWIFT' ? 'text-amber-300' : 'text-emerald-400'
                              }
                            >
                              {stl.status}
                            </span>
                          </td>
                          {hasPerm('approve_swift_settlements') && (
                            <td className="py-3 text-right">
                              {stl.status === 'Pending SWIFT' ? (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    try {
                                      const res = await iigPortalApi.reconcileSettlement(
                                        token,
                                        stl.id,
                                        { mode: 'Settled' }
                                      );
                                      notifyOk(res.message);
                                      await loadWorkspace(token);
                                    } catch (err) {
                                      notifyErr(
                                        err instanceof Error ? err.message : 'Settlement failed.'
                                      );
                                    }
                                  }}
                                  className="inline-flex items-center gap-1 rounded border border-emerald-500/50 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 whitespace-nowrap shrink-0"
                                >
                                  <Check className="h-3 w-3" />
                                  <span>Verify SWIFT</span>
                                </button>
                              ) : (
                                <span className="font-mono text-[11px] text-slate-400">
                                  By {stl.settledBy || 'Treasury'}
                                </span>
                              )}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 6: BTRC REGULATORY & IMMUTABLE AUDIT LOG                   */}
          {/* ============================================================== */}
          {activeTab === 'regulatory' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-xl font-bold text-white">
                  BTRC Compliance, Cross-Border ITC Customs &amp; RBAC Audit Vault
                </h1>
                <p className="mt-1 text-xs text-slate-400">
                  Regulatory capacity utilization compliance and immutable security trail across all IIG staff desks.
                </p>
              </div>

              <div className="grid gap-4 md:grid-cols-3">
                {workspace.regulatoryRecords.map((rec) => (
                  <div key={rec.id} className="rounded-xl border border-slate-800 bg-[#11192C] p-4 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-cyan-300">{rec.authority}</span>
                      <span className="font-semibold text-emerald-400">{rec.status}</span>
                    </div>
                    <div className="text-sm font-bold text-white">{rec.title}</div>
                    <div className="font-mono text-[11px] text-slate-400">Ref: {rec.referenceNo}</div>
                    <div className="pt-2 border-t border-slate-800 flex items-center justify-between text-xs">
                      <span className="text-slate-400">Auditor: {rec.auditor}</span>
                      <span className="font-mono font-bold tabular-nums text-white">
                        {rec.quotaUtilizedPct}%
                      </span>
                    </div>
                  </div>
                ))}
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#11192C] p-5">
                <h2 className="font-display text-base font-bold text-white">
                  Immutable IIG Governance &amp; Access Audit Log
                </h2>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="py-2 pr-4 font-semibold">Timestamp</th>
                        <th className="py-2 pr-4 font-semibold">Actor</th>
                        <th className="py-2 pr-4 font-semibold">Action</th>
                        <th className="py-2 pr-4 font-semibold">Target</th>
                        <th className="py-2 font-semibold">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {workspace.auditLogs.map((log) => (
                        <tr key={log.id} className="hover:bg-slate-800/30">
                          <td className="py-2.5 pr-4 font-mono text-[11px] tabular-nums text-slate-400 whitespace-nowrap">
                            {new Date(log.createdAt).toLocaleString()}
                          </td>
                          <td className="py-2.5 pr-4 font-semibold text-white whitespace-nowrap">
                            {log.actorCode} · {log.actorName}
                          </td>
                          <td className="py-2.5 pr-4 text-cyan-300">{log.action}</td>
                          <td className="py-2.5 pr-4 font-mono text-slate-300">{log.target}</td>
                          <td className="py-2.5 text-slate-400">{log.details}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 7: IIG ROLE MANAGEMENT & STAFF RBAC ADMINISTRATION         */}
          {/* ============================================================== */}
          {activeTab === 'role-management' && hasPerm('manage_iig_roles') && (
            <div className="space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-xl font-bold text-white">
                    Multinational IIG Role Management &amp; Staff Access Matrix
                  </h1>
                  <p className="mt-1 text-xs text-slate-400">
                    Configure capability matrices for all 8 IIG executive, carrier, NOC, commercial, treasury &amp; regulatory positions, or provision staff accounts with custom permission overrides.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowNewRoleModal(true)}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-500/15 px-3.5 py-2 text-xs font-semibold text-amber-200 hover:bg-amber-500/25 whitespace-nowrap shrink-0"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span>New Custom IIG Role</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowAddStaffModal(true)}
                    className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap shrink-0"
                  >
                    <UserPlus className="h-3.5 w-3.5" />
                    <span>Provision IIG Staff</span>
                  </button>
                </div>
              </div>

              {/* Part A: 2-Column Position Role Matrix Builder */}
              <div className="grid gap-6 lg:grid-cols-12">
                <div className="rounded-xl border border-slate-800 bg-[#11192C] p-4 space-y-2 lg:col-span-5">
                  <div className="text-xs font-bold uppercase tracking-wide text-slate-400 px-1 pb-1">
                    IIG Organizational Positions ({workspace.roles.length})
                  </div>
                  {workspace.roles.map((r) => {
                    const selected = r.key === selectedRoleKey;
                    const countInRole = workspace.staff.filter((s) => s.roleKey === r.key).length;
                    return (
                      <div
                        key={r.key}
                        className={`flex items-center justify-between gap-2 rounded-lg border p-3 transition ${
                          selected
                            ? 'border-cyan-500/70 bg-cyan-950/30'
                            : 'border-slate-800 bg-[#0B1120] hover:border-slate-700'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedRoleKey(r.key)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-1.5">
                              <span className="text-xs font-bold text-white">{r.title}</span>
                              {r.isCustom && (
                                <span className="rounded border border-amber-500/40 bg-amber-500/10 px-1.5 py-0.5 font-mono text-[10px] text-amber-300">
                                  Custom
                                </span>
                              )}
                              {r.lockedByMasterOwner && (
                                <span className="rounded border border-rose-500/40 bg-rose-500/10 px-1.5 py-0.5 font-mono text-[10px] text-rose-300">
                                  Locked
                                </span>
                              )}
                            </div>
                            <span className="font-mono text-[11px] tabular-nums text-cyan-300">
                              {r.defaultPermissions.length} Perms · {countInRole} Staff
                            </span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-400">
                            {r.department} · {r.clearanceLevel}
                          </div>
                        </button>
                        {(() => {
                          const rankMap: Record<string, number> = {
                            'L1 Partner': 1,
                            'L2 Operations': 2,
                            'L3 Management': 3,
                            'L4 Executive': 4,
                          };
                          const actorIsCeo = workspace.currentStaff.roleKey === 'iig_ceo';
                          const actorRank = rankMap[currentRoleDef?.clearanceLevel || ''] || 1;
                          const targetRank = rankMap[r.clearanceLevel] || 1;
                          const canDelete = r.isCustom && !r.lockedByMasterOwner && (actorIsCeo || actorRank > targetRank);
                          if (!canDelete) return null;
                          return (
                          <button
                            type="button"
                            onClick={async () => {
                              try {
                                const res = await iigPortalApi.deleteCustomRole(token, r.key);
                                notifyOk(res.message);
                                if (selectedRoleKey === r.key) setSelectedRoleKey('iig_ceo');
                                await loadWorkspace(token);
                              } catch (err) {
                                notifyErr(
                                  err instanceof Error ? err.message : 'Unable to delete custom IIG role.'
                                );
                              }
                            }}
                            className="rounded border border-rose-500/35 bg-rose-500/10 p-1.5 text-rose-300 hover:bg-rose-500/20"
                            title="Delete Custom Role"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                          );
                        })()}
                      </div>
                    );
                  })}
                </div>

                <div className="rounded-xl border border-slate-800 bg-[#11192C] p-5 space-y-4 lg:col-span-7">
                  {(() => {
                    const roleDef = workspace.roles.find((r) => r.key === selectedRoleKey);
                    if (!roleDef) return null;
                    const rankMap: Record<string, number> = {
                      'L1 Partner': 1,
                      'L2 Operations': 2,
                      'L3 Management': 3,
                      'L4 Executive': 4,
                    };
                    const actorIsCeo = workspace.currentStaff.roleKey === 'iig_ceo';
                    const actorRank = rankMap[currentRoleDef?.clearanceLevel || ''] || 1;
                    const targetRank = rankMap[roleDef.clearanceLevel] || 1;
                    const roleChainLocked = Boolean(roleDef.lockedByMasterOwner) || (!actorIsCeo && targetRank >= actorRank);
                    return (
                      <>
                        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
                          <div>
                            <h2 className="font-display text-base font-bold text-white">
                              {roleDef.title}
                            </h2>
                            <div className="mt-0.5 text-xs text-slate-400">
                              {roleDef.department} · {roleDef.clearanceLevel}
                              {roleChainLocked && (
                                <span className="ml-2 text-amber-300">
                                  ({roleDef.lockedByMasterOwner ? 'Locked by Master Owner' : 'Chain Locked'})
                                </span>
                              )}
                            </div>
                          </div>
                          <button
                            type="button"
                            disabled={roleSaveBusy || roleChainLocked}
                            onClick={async () => {
                              setRoleSaveBusy(true);
                              try {
                                const res = await iigPortalApi.updateRolePermissions(
                                  token,
                                  roleDef.key,
                                  {
                                    defaultPermissions: draftRolePerms,
                                    summary: draftRoleSummary,
                                  }
                                );
                                notifyOk(res.message);
                                await loadWorkspace(token);
                              } catch (err) {
                                notifyErr(
                                  err instanceof Error ? err.message : 'Unable to save role matrix.'
                                );
                              } finally {
                                setRoleSaveBusy(false);
                              }
                            }}
                            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50 whitespace-nowrap shrink-0"
                          >
                            <ShieldCheck className="h-3.5 w-3.5" />
                            <span>{roleSaveBusy ? 'Saving…' : roleChainLocked ? 'Chain Locked' : 'Save Role Matrix'}</span>
                          </button>
                        </div>

                        <div>
                          <label className="block text-xs font-semibold text-slate-300">
                            Position Responsibility Mandate
                          </label>
                          <input
                            type="text"
                            value={draftRoleSummary}
                            onChange={(e) => setDraftRoleSummary(e.target.value)}
                            className="mt-1.5 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
                          />
                        </div>

                        <div className="grid gap-2.5 sm:grid-cols-2">
                          {workspace.permissionsCatalog.map((perm) => {
                            const checked = draftRolePerms.includes(perm.key);
                            const isCeoLocked =
                              roleDef.key === 'iig_ceo' && perm.key === 'manage_iig_roles';
                            return (
                              <button
                                key={perm.key}
                                type="button"
                                disabled={isCeoLocked}
                                onClick={() => {
                                  if (isCeoLocked) return;
                                  setDraftRolePerms((prev) =>
                                    prev.includes(perm.key)
                                      ? prev.filter((k) => k !== perm.key)
                                      : [...prev, perm.key]
                                  );
                                }}
                                className={`rounded-lg border p-3 text-left transition ${
                                  checked
                                    ? 'border-emerald-500/45 bg-emerald-950/20'
                                    : 'border-slate-800 bg-[#0B1120] opacity-75 hover:opacity-100'
                                } ${isCeoLocked ? 'cursor-not-allowed' : ''}`}
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="text-xs font-semibold text-white">
                                    {perm.label}
                                  </span>
                                  {checked ? (
                                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                                  ) : (
                                    <Lock className="h-4 w-4 shrink-0 text-slate-600" />
                                  )}
                                </div>
                                <div className="mt-1 text-[11px] text-slate-400">
                                  {perm.description}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      </>
                    );
                  })()}
                </div>
              </div>

              {/* Part B: Staff Directory & Per-User RBAC Assignment */}
              <div className="rounded-xl border border-slate-800 bg-[#11192C] p-5">
                <h2 className="font-display text-base font-bold text-white">
                  Multinational IIG Staff Roster &amp; Credential Governance ({workspace.staff.length})
                </h2>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-slate-800 text-slate-400">
                      <tr>
                        <th className="py-2.5 pr-4 font-semibold">Employee ID</th>
                        <th className="py-2.5 pr-4 font-semibold">Name &amp; Designation</th>
                        <th className="py-2.5 pr-4 font-semibold">Position Role</th>
                        <th className="py-2.5 pr-4 font-semibold">PoP Region</th>
                        <th className="py-2.5 pr-4 font-semibold text-right">Perms</th>
                        <th className="py-2.5 pr-4 font-semibold">Status</th>
                        <th className="py-2.5 text-right font-semibold">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {workspace.staff.map((stf) => {
                        const rDef = workspace.roles.find((r) => r.key === stf.roleKey);
                        const isSelf = stf.id === workspace.currentStaff.id;
                        const rankMap: Record<string, number> = {
                          'L1 Partner': 1,
                          'L2 Operations': 2,
                          'L3 Management': 3,
                          'L4 Executive': 4,
                        };
                        const actorIsCeo = workspace.currentStaff.roleKey === 'iig_ceo';
                        const actorRank = rankMap[currentRoleDef?.clearanceLevel || ''] || 1;
                        const targetRank = rankMap[rDef?.clearanceLevel || ''] || 1;
                        const staffChainLocked =
                          !actorIsCeo && !isSelf && (stf.roleKey === 'iig_ceo' || targetRank >= actorRank);
                        return (
                          <tr key={stf.id} className="hover:bg-slate-800/30">
                            <td className="py-3 pr-4 font-mono font-bold text-cyan-300">
                              {stf.employeeCode}
                              <div className="text-[11px] font-normal text-slate-400">
                                {stf.mfaRequired ? 'MFA Enforced' : 'Standard'}
                              </div>
                            </td>
                            <td className="py-3 pr-4">
                              <div className="font-semibold text-white">
                                {stf.fullName} {isSelf && <span className="text-cyan-300">(You)</span>}
                              </div>
                              <div className="text-[11px] text-slate-400">{stf.email}</div>
                            </td>
                            <td className="py-3 pr-4 text-slate-200">{rDef?.title || stf.designation}</td>
                            <td className="py-3 pr-4 text-slate-300">{stf.popRegion}</td>
                            <td className="py-3 pr-4 text-right font-mono tabular-nums text-cyan-300">
                              {stf.effectivePermissions.length}
                            </td>
                            <td className="py-3 pr-4 font-semibold">
                              <span
                                className={
                                  stf.status === 'Active' ? 'text-emerald-400' : 'text-rose-400'
                                }
                              >
                                {stf.status}
                              </span>
                            </td>
                            <td className="py-3 text-right">
                              <div className="inline-flex items-center gap-1.5">
                                {staffChainLocked ? (
                                  <span className="font-mono text-[11px] text-amber-300 whitespace-nowrap shrink-0">
                                    Chain Locked ({rDef?.clearanceLevel || 'Higher'})
                                  </span>
                                ) : (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setEditingStaff(stf);
                                        setStaffEditForm({
                                          roleKey: stf.roleKey,
                                          status: stf.status,
                                          popRegion: stf.popRegion,
                                          mfaRequired: stf.mfaRequired,
                                          newPasscode: '',
                                          customPermissions: [...stf.customPermissions],
                                          deniedPermissions: [...stf.deniedPermissions],
                                        });
                                      }}
                                      className="rounded border border-slate-700 bg-[#0B1120] px-2.5 py-1 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/60 whitespace-nowrap shrink-0"
                                    >
                                      Edit Role / Perms
                                    </button>
                                    {!isSelf && (
                                      <button
                                        type="button"
                                        onClick={async () => {
                                          try {
                                            const nextStatus =
                                              stf.status === 'Active' ? 'Suspended' : 'Active';
                                            const res = await iigPortalApi.updateStaffMember(
                                              token,
                                              stf.id,
                                              { status: nextStatus }
                                            );
                                            notifyOk(res.message);
                                            await loadWorkspace(token);
                                          } catch (err) {
                                            notifyErr(
                                              err instanceof Error ? err.message : 'Status update failed.'
                                            );
                                          }
                                        }}
                                        className={`rounded border px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap shrink-0 ${
                                          stf.status === 'Active'
                                            ? 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
                                            : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                                        }`}
                                      >
                                        {stf.status === 'Active' ? 'Suspend' : 'Activate'}
                                      </button>
                                    )}
                                  </>
                                )}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ============================================================== */}
          {/* TAB 8: MULTINATIONAL ENTERPRISE SUITE (STRIPE, SSO, MSA, AUDIT)*/}
          {/* ============================================================== */}
          {activeTab === 'enterprise-ops' && token && (
            <MultinationalEnterprisePanel
              token={token}
              onNotify={(msg, isError) => {
                if (isError) notifyErr(msg);
                else notifyOk(msg);
              }}
            />
          )}
        </main>
      </div>

      {/* ================================================================== */}
      {/* MODAL 1: PROVISION NEW WHOLESALE MNC CIRCUIT                        */}
      {/* ================================================================== */}
      {showCircuitModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const res = await iigPortalApi.createCircuit(token, circuitForm);
                notifyOk(res.message);
                setShowCircuitModal(false);
                setCircuitForm((p) => ({ ...p, customerName: '' }));
                await loadWorkspace(token);
              } catch (err) {
                notifyErr(err instanceof Error ? err.message : 'Circuit provision failed.');
              }
            }}
            className="w-full max-w-lg rounded-xl border border-slate-700 bg-[#0F172A] p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-base font-bold text-white">
                Provision Multinational Wholesale Circuit
              </h3>
              <button type="button" onClick={() => setShowCircuitModal(false)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs text-slate-300">
                Buyer / MNC Company
                <input
                  required
                  value={circuitForm.customerName}
                  onChange={(e) => setCircuitForm({ ...circuitForm, customerName: e.target.value })}
                  placeholder="e.g. HSBC APAC Backhaul"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Destination Country
                <input
                  required
                  value={circuitForm.country}
                  onChange={(e) => setCircuitForm({ ...circuitForm, country: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block text-xs text-slate-300 sm:col-span-2">
                Route Corridor
                <input
                  required
                  value={circuitForm.corridor}
                  onChange={(e) => setCircuitForm({ ...circuitForm, corridor: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Service Type
                <select
                  value={circuitForm.serviceType}
                  onChange={(e) =>
                    setCircuitForm({
                      ...circuitForm,
                      serviceType: e.target.value as typeof circuitForm.serviceType,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                >
                  <option value="IPLC / IEPL">IPLC / IEPL</option>
                  <option value="IP Transit">IP Transit</option>
                  <option value="Subsea Wavelength">Subsea Wavelength</option>
                  <option value="Cross-Border ITC">Cross-Border ITC</option>
                </select>
              </label>
              <label className="block text-xs text-slate-300">
                Capacity (Gbps)
                <select
                  value={circuitForm.capacityGbps}
                  onChange={(e) =>
                    setCircuitForm({
                      ...circuitForm,
                      capacityGbps: Number(e.target.value) as 10 | 40 | 100 | 400,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                >
                  <option value={10}>10 Gbps</option>
                  <option value={40}>40 Gbps</option>
                  <option value={100}>100 Gbps</option>
                  <option value={400}>400 Gbps</option>
                </select>
              </label>
              <label className="block text-xs text-slate-300">
                Protection Mode
                <select
                  value={circuitForm.protectionMode}
                  onChange={(e) =>
                    setCircuitForm({
                      ...circuitForm,
                      protectionMode: e.target.value as typeof circuitForm.protectionMode,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                >
                  <option value="Protected 1+1">Protected 1+1</option>
                  <option value="Diversity Trio (Wet+Dry)">Diversity Trio (Wet+Dry)</option>
                  <option value="Unprotected Wet">Unprotected Wet</option>
                </select>
              </label>
              <label className="block text-xs text-slate-300">
                Monthly Recurring (USD)
                <input
                  type="number"
                  min={500}
                  value={circuitForm.monthlyUsd}
                  onChange={(e) =>
                    setCircuitForm({ ...circuitForm, monthlyUsd: Number(e.target.value) || 0 })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono text-xs text-white"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCircuitModal(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
              >
                Provision Circuit
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL 2: ISSUE MULTI-CURRENCY SWIFT INVOICE                        */}
      {/* ================================================================== */}
      {showSwiftModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const res = await iigPortalApi.createSettlement(token, swiftForm);
                notifyOk(res.message);
                setShowSwiftModal(false);
                setSwiftForm((p) => ({ ...p, counterparty: '' }));
                await loadWorkspace(token);
              } catch (err) {
                notifyErr(err instanceof Error ? err.message : 'Unable to issue SWIFT invoice.');
              }
            }}
            className="w-full max-w-md rounded-xl border border-slate-700 bg-[#0F172A] p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-base font-bold text-white">
                Issue Multi-Currency SWIFT Invoice
              </h3>
              <button type="button" onClick={() => setShowSwiftModal(false)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <label className="block text-xs text-slate-300">
                Carrier / MNC Counterparty
                <input
                  required
                  value={swiftForm.counterparty}
                  onChange={(e) => setSwiftForm({ ...swiftForm, counterparty: e.target.value })}
                  placeholder="e.g. Singtel Global Carrier Pte"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs text-slate-300">
                  Direction
                  <select
                    value={swiftForm.direction}
                    onChange={(e) =>
                      setSwiftForm({
                        ...swiftForm,
                        direction: e.target.value as 'Receivable' | 'Payable',
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                  >
                    <option value="Receivable">Receivable</option>
                    <option value="Payable">Payable</option>
                  </select>
                </label>
                <label className="block text-xs text-slate-300">
                  Currency
                  <select
                    value={swiftForm.currency}
                    onChange={(e) =>
                      setSwiftForm({ ...swiftForm, currency: e.target.value as IigCurrency })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono text-xs text-white"
                  >
                    {(['USD', 'SGD', 'EUR', 'AED', 'BDT'] as IigCurrency[]).map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-xs text-slate-300">
                  Amount
                  <input
                    type="number"
                    min={100}
                    required
                    value={swiftForm.amount}
                    onChange={(e) =>
                      setSwiftForm({ ...swiftForm, amount: Number(e.target.value) || 0 })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono text-xs text-white"
                  />
                </label>
                <label className="block text-xs text-slate-300">
                  Due Date
                  <input
                    type="date"
                    required
                    value={swiftForm.dueDate}
                    onChange={(e) => setSwiftForm({ ...swiftForm, dueDate: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono text-xs text-white"
                  />
                </label>
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSwiftModal(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
              >
                Issue Invoice
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL 3: PUBLISH FORMAL CARRIER RFO                                */}
      {/* ================================================================== */}
      {showRfoModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const res = await iigPortalApi.issueRfo(token, rfoForm);
                notifyOk(res.message);
                setShowRfoModal(false);
                setRfoForm((p) => ({ ...p, title: '', rootCause: '' }));
                await loadWorkspace(token);
              } catch (err) {
                notifyErr(err instanceof Error ? err.message : 'Unable to publish RFO.');
              }
            }}
            className="w-full max-w-lg rounded-xl border border-slate-700 bg-[#0F172A] p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-base font-bold text-white">
                Issue Formal Carrier Reason-for-Outage (RFO)
              </h3>
              <button type="button" onClick={() => setShowRfoModal(false)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-3">
              <label className="block text-xs text-slate-300">
                Incident Title
                <input
                  required
                  value={rfoForm.title}
                  onChange={(e) => setRfoForm({ ...rfoForm, title: e.target.value })}
                  placeholder="e.g. Subsea Repeater Shunt Re-route"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                />
              </label>
              <div className="grid grid-cols-3 gap-3">
                <label className="block text-xs text-slate-300">
                  Affected System
                  <input
                    required
                    value={rfoForm.affectedSystem}
                    onChange={(e) => setRfoForm({ ...rfoForm, affectedSystem: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                  />
                </label>
                <label className="block text-xs text-slate-300">
                  ASON Switch (ms)
                  <input
                    type="number"
                    min={0}
                    value={rfoForm.protectionSwitchMs}
                    onChange={(e) =>
                      setRfoForm({ ...rfoForm, protectionSwitchMs: Number(e.target.value) || 0 })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono text-xs text-white"
                  />
                </label>
                <label className="block text-xs text-slate-300">
                  SLA Credit (%)
                  <input
                    type="number"
                    min={0}
                    max={100}
                    value={rfoForm.slaCreditPct}
                    onChange={(e) =>
                      setRfoForm({ ...rfoForm, slaCreditPct: Number(e.target.value) || 0 })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono text-xs text-white"
                  />
                </label>
              </div>
              <label className="block text-xs text-slate-300">
                Root Cause Summary
                <textarea
                  required
                  rows={2}
                  value={rfoForm.rootCause}
                  onChange={(e) => setRfoForm({ ...rfoForm, rootCause: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Remediation / Protection Action
                <textarea
                  rows={2}
                  value={rfoForm.remediation}
                  onChange={(e) => setRfoForm({ ...rfoForm, remediation: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                />
              </label>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowRfoModal(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
              >
                Publish Formal RFO
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL 4: PROVISION NEW IIG STAFF POSITION ACCOUNT                  */}
      {/* ================================================================== */}
      {showAddStaffModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const res = await iigPortalApi.createStaffMember(token, newStaffForm);
                notifyOk(res.message);
                setShowAddStaffModal(false);
                setNewStaffForm({
                  employeeCode: '',
                  fullName: '',
                  email: '',
                  designation: '',
                  popRegion: 'Singapore Equinix SG1',
                  roleKey: 'iig_noc_engineer',
                  passcode: 'iig2026',
                  mfaRequired: true,
                });
                await loadWorkspace(token);
              } catch (err) {
                notifyErr(err instanceof Error ? err.message : 'Unable to create IIG staff.');
              }
            }}
            className="w-full max-w-lg rounded-xl border border-slate-700 bg-[#0F172A] p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-base font-bold text-white">
                Provision New IIG Staff Position Account
              </h3>
              <button type="button" onClick={() => setShowAddStaffModal(false)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs text-slate-300">
                Employee Code
                <input
                  required
                  value={newStaffForm.employeeCode}
                  onChange={(e) =>
                    setNewStaffForm({ ...newStaffForm, employeeCode: e.target.value })
                  }
                  placeholder="e.g. IIG-NOC-02"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono text-xs text-white"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Full Name
                <input
                  required
                  value={newStaffForm.fullName}
                  onChange={(e) => setNewStaffForm({ ...newStaffForm, fullName: e.target.value })}
                  placeholder="Staff Full Name"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Assigned IIG Position
                <select
                  value={newStaffForm.roleKey}
                  onChange={(e) =>
                    setNewStaffForm({ ...newStaffForm, roleKey: e.target.value as IigRoleKey })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                >
                  {workspace.roles.map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs text-slate-300">
                PoP / Desk Region
                <input
                  required
                  value={newStaffForm.popRegion}
                  onChange={(e) => setNewStaffForm({ ...newStaffForm, popRegion: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Corporate Email
                <input
                  type="email"
                  value={newStaffForm.email}
                  onChange={(e) => setNewStaffForm({ ...newStaffForm, email: e.target.value })}
                  placeholder="name@apexiig.global"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Initial Passcode (min 6 chars)
                <input
                  type="password"
                  minLength={6}
                  required
                  value={newStaffForm.passcode}
                  onChange={(e) => setNewStaffForm({ ...newStaffForm, passcode: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono text-xs text-white"
                />
              </label>
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={newStaffForm.mfaRequired}
                onChange={(e) => setNewStaffForm({ ...newStaffForm, mfaRequired: e.target.checked })}
              />
              <span>Require hardware/OTP MFA policy for this IIG desk</span>
            </label>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddStaffModal(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
              >
                Create Staff Account
              </button>
            </div>
          </form>
        </div>
      )}

      {/* ================================================================== */}
      {/* MODAL 5: EDIT STAFF POSITION & PER-USER PERMISSION OVERRIDES       */}
      {/* ================================================================== */}
      {editingStaff && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              try {
                const res = await iigPortalApi.updateStaffMember(token, editingStaff.id, {
                  roleKey: staffEditForm.roleKey,
                  status: staffEditForm.status,
                  popRegion: staffEditForm.popRegion,
                  mfaRequired: staffEditForm.mfaRequired,
                  customPermissions: staffEditForm.customPermissions,
                  deniedPermissions: staffEditForm.deniedPermissions,
                  ...(staffEditForm.newPasscode.trim().length >= 6
                    ? { newPasscode: staffEditForm.newPasscode.trim() }
                    : {}),
                });
                notifyOk(res.message);
                setEditingStaff(null);
                await loadWorkspace(token);
              } catch (err) {
                notifyErr(err instanceof Error ? err.message : 'Unable to update staff RBAC.');
              }
            }}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-700 bg-[#0F172A] p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-white">
                  Edit RBAC &amp; Overrides · {editingStaff.employeeCode} ({editingStaff.fullName})
                </h3>
                <p className="text-xs text-slate-400">
                  Reassign IIG position or grant/deny individual capabilities for this employee.
                </p>
              </div>
              <button type="button" onClick={() => setEditingStaff(null)} className="text-slate-400 hover:text-white">
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs text-slate-300">
                Position Role
                <select
                  value={staffEditForm.roleKey}
                  onChange={(e) =>
                    setStaffEditForm({ ...staffEditForm, roleKey: e.target.value as IigRoleKey })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                >
                  {workspace.roles.map((r) => (
                    <option key={r.key} value={r.key}>
                      {r.title}
                    </option>
                  ))}
                </select>
              </label>
              <label className="block text-xs text-slate-300">
                PoP / Office Region
                <input
                  value={staffEditForm.popRegion}
                  onChange={(e) => setStaffEditForm({ ...staffEditForm, popRegion: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Reset Passcode (Optional)
                <input
                  type="password"
                  placeholder="Min 6 chars to change"
                  value={staffEditForm.newPasscode}
                  onChange={(e) =>
                    setStaffEditForm({ ...staffEditForm, newPasscode: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono text-xs text-white"
                />
              </label>
              <label className="flex items-center gap-2 pt-5 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={staffEditForm.mfaRequired}
                  onChange={(e) =>
                    setStaffEditForm({ ...staffEditForm, mfaRequired: e.target.checked })
                  }
                />
                <span>MFA Policy Enforced</span>
              </label>
            </div>

            <div className="border-t border-slate-800 pt-3">
              <div className="text-xs font-bold text-slate-300 mb-2">
                Per-Employee Capability Overrides (Inherit from Role vs Force Grant / Force Deny)
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {workspace.permissionsCatalog.map((perm) => {
                  const isCustomGranted = staffEditForm.customPermissions.includes(perm.key);
                  const isDenied = staffEditForm.deniedPermissions.includes(perm.key);
                  const mode = isCustomGranted ? 'grant' : isDenied ? 'deny' : 'inherit';
                  return (
                    <div
                      key={perm.key}
                      className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0B1120] px-3 py-2 text-xs"
                    >
                      <span className="truncate text-slate-200">{perm.label}</span>
                      <select
                        value={mode}
                        onChange={(e) => {
                          const v = e.target.value;
                          setStaffEditForm((prev) => ({
                            ...prev,
                            customPermissions:
                              v === 'grant'
                                ? Array.from(new Set([...prev.customPermissions, perm.key]))
                                : prev.customPermissions.filter((k) => k !== perm.key),
                            deniedPermissions:
                              v === 'deny'
                                ? Array.from(new Set([...prev.deniedPermissions, perm.key]))
                                : prev.deniedPermissions.filter((k) => k !== perm.key),
                          }));
                        }}
                        className="rounded border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-cyan-300"
                      >
                        <option value="inherit">Role Default</option>
                        <option value="grant">Force Allow</option>
                        <option value="deny">Force Deny</option>
                      </select>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingStaff(null)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
              >
                Save Staff RBAC
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Automated Cross-Connect LOA & BGP Script Generator Modal */}
      {loaModalTarget && (
        <IigLoaBgpModal
          open={Boolean(loaModalTarget)}
          onClose={() => setLoaModalTarget(null)}
          referenceId={loaModalTarget.referenceId}
          companyName={loaModalTarget.companyName}
          contactName={loaModalTarget.contactName}
          asnNumber={loaModalTarget.asnNumber}
          serviceType={loaModalTarget.serviceType}
          capacityGbps={loaModalTarget.capacityGbps}
          preferredPop={loaModalTarget.preferredPop}
          carrierEntity={workspace.companyProfile.legalEntity}
          carrierAsn={workspace.companyProfile.asn}
        />
      )}
      {/* MODAL 6: CREATE NEW CUSTOM IIG ORGANIZATIONAL ROLE */}
      {showNewRoleModal && workspace && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              setCreatingCustomRole(true);
              try {
                const res = await iigPortalApi.createCustomRole(token, newRoleForm);
                notifyOk(res.message);
                setShowNewRoleModal(false);
                setNewRoleForm({
                  title: '',
                  key: '',
                  department: 'IIG International Carrier Ops',
                  clearanceLevel: 'L2 Operations',
                  summary: '',
                  defaultPermissions: ['view_global_map', 'view_wholesale_circuits'],
                });
                setSelectedRoleKey(res.role.key);
                await loadWorkspace(token);
              } catch (err) {
                notifyErr(err instanceof Error ? err.message : 'Unable to create custom IIG role.');
              } finally {
                setCreatingCustomRole(false);
              }
            }}
            className="max-h-[90vh] w-full max-w-xl overflow-y-auto rounded-xl border border-amber-500/40 bg-[#0F172A] p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-base font-bold text-white">
                Create Custom IIG Organizational Position
              </h3>
              <button
                type="button"
                onClick={() => setShowNewRoleModal(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block text-xs text-slate-300">
                Position Title *
                <input
                  required
                  value={newRoleForm.title}
                  onChange={(e) => setNewRoleForm({ ...newRoleForm, title: e.target.value })}
                  placeholder="e.g. Subsea Security Director"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Role Key Slug (Optional)
                <input
                  value={newRoleForm.key}
                  onChange={(e) => setNewRoleForm({ ...newRoleForm, key: e.target.value })}
                  placeholder="e.g. iig_subsea_sec"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 font-mono text-xs text-cyan-300"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Department
                <input
                  value={newRoleForm.department}
                  onChange={(e) => setNewRoleForm({ ...newRoleForm, department: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="block text-xs text-slate-300">
                Clearance Level
                <select
                  value={newRoleForm.clearanceLevel}
                  onChange={(e) =>
                    setNewRoleForm({
                      ...newRoleForm,
                      clearanceLevel: e.target.value as typeof newRoleForm.clearanceLevel,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
                >
                  <option value="L4 Executive">L4 Executive</option>
                  <option value="L3 Management">L3 Management</option>
                  <option value="L2 Operations">L2 Operations</option>
                  <option value="L1 Partner">L1 Partner</option>
                </select>
              </label>
            </div>
            <label className="block text-xs text-slate-300">
              Position Mandate Summary
              <input
                value={newRoleForm.summary}
                onChange={(e) => setNewRoleForm({ ...newRoleForm, summary: e.target.value })}
                placeholder="Responsibilities & SLA scope"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#0B1120] px-3 py-2 text-xs text-white"
              />
            </label>
            <div className="rounded-lg border border-slate-800 bg-[#0B1120] p-3">
              <div className="mb-2 text-xs font-bold text-cyan-300">
                Default Capabilities ({newRoleForm.defaultPermissions.length})
              </div>
              <div className="grid gap-2 sm:grid-cols-2">
                {workspace.permissionsCatalog.map((perm) => {
                  const checked = newRoleForm.defaultPermissions.includes(perm.key);
                  return (
                    <label
                      key={perm.key}
                      className={`flex cursor-pointer items-center gap-2 rounded-lg border px-2.5 py-2 text-xs ${
                        checked
                          ? 'border-emerald-500/45 bg-emerald-950/20 text-white'
                          : 'border-slate-800 text-slate-400'
                      }`}
                    >
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() =>
                          setNewRoleForm((prev) => ({
                            ...prev,
                            defaultPermissions: prev.defaultPermissions.includes(perm.key)
                              ? prev.defaultPermissions.filter((k) => k !== perm.key)
                              : [...prev.defaultPermissions, perm.key],
                          }))
                        }
                        className="accent-cyan-400"
                      />
                      <span>{perm.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewRoleModal(false)}
                className="rounded-lg border border-slate-700 px-4 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={creatingCustomRole}
                className="rounded-lg bg-amber-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-400 disabled:opacity-50"
              >
                {creatingCustomRole ? 'Creating...' : 'Create IIG Role'}
              </button>
            </div>
          </form>
        </div>
      )}

      <IigHeadAccessBridgeModal
        open={headBridgeModalOpen}
        onClose={() => setHeadBridgeModalOpen(false)}
        authToken={token}
        defaultCompanyName={workspace.companyProfile.legalEntity || workspace.companyProfile.brandName}
        defaultOperatorName={workspace.currentStaff.fullName}
        defaultEmail={workspace.currentStaff.email}
        onEnterHeadPortalSession={onEnterHeadPortalSession}
        onOpenHeadLogin={onOpenIspApp}
        onNotify={notifyOk}
      />
    </div>
  );
};

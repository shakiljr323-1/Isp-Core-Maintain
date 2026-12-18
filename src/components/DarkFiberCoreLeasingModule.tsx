import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Cable,
  CheckCircle2,
  Download,
  Edit3,
  Filter,
  Plus,
  RefreshCw,
  Search,
  Trash2,
  Unlock,
  X,
} from 'lucide-react';
import { downloadTextFile, TIA_598_COLORS } from '../utils/fttxGeoExport';

export type CoreMatrixStatus = 'vacant' | 'leased' | 'backbone' | 'faulty';
export type CableCapacityOption = 24 | 48 | 96 | 144;
export type FiberCableType =
  | 'Single-Mode G.652D'
  | 'Bend-Insensitive G.657.A1'
  | 'Ultra Low-Loss G.654E'
  | 'Armored Underground G.652D';

export interface DarkFiberRoute {
  id: string;
  name: string;
  startLocation: string;
  endLocation: string;
  totalDistanceKm: number;
  capacity: CableCapacityOption;
  fiberType: FiberCableType;
  /** Manual status overrides for non-leased cores ('backbone' | 'faulty') */
  coreOverrides: Record<number, 'backbone' | 'faulty'>;
  createdAt: string;
}

export interface DarkFiberCoreLease {
  id: string;
  routeId: string;
  coreNumbers: number[];
  clientName: string;
  startPop: string;
  endPop: string;
  leasedDistanceKm: number;
  ratePerKmCoreBdt: number;
  otdrLossDb: number;
  contractStart: string;
  contractEnd: string;
  monthlyRentBdt: number;
  notes?: string;
}

interface DarkFiberStorageState {
  routes: DarkFiberRoute[];
  leases: DarkFiberCoreLease[];
}

const STORAGE_KEY = 'fibercore_dark_fiber_leasing_v1';

function createInitialState(): DarkFiberStorageState {
  const routes: DarkFiberRoute[] = [
    {
      id: 'dfr-1',
      name: 'Dhaka Mohakhali → Uttara Ring Trunk',
      startLocation: 'Mohakhali Core POP-01',
      endLocation: 'Uttara Sector-7 POP',
      totalDistanceKm: 18.4,
      capacity: 48,
      fiberType: 'Single-Mode G.652D',
      coreOverrides: {
        1: 'backbone',
        2: 'backbone',
        3: 'backbone',
        4: 'backbone',
        11: 'faulty',
        24: 'backbone',
        25: 'backbone',
      },
      createdAt: '2026-01-12',
    },
    {
      id: 'dfr-2',
      name: 'Motijheel → Gazipur Industrial Corridor',
      startLocation: 'Motijheel Exchange POP',
      endLocation: 'Gazipur Board Bazar POP',
      totalDistanceKm: 32.5,
      capacity: 96,
      fiberType: 'Armored Underground G.652D',
      coreOverrides: {
        1: 'backbone',
        2: 'backbone',
        13: 'backbone',
        14: 'backbone',
        37: 'faulty',
      },
      createdAt: '2026-02-04',
    },
    {
      id: 'dfr-3',
      name: 'Dhanmondi → Mirpur Metro Access',
      startLocation: 'Dhanmondi 27 POP',
      endLocation: 'Mirpur-10 Hub POP',
      totalDistanceKm: 11.2,
      capacity: 24,
      fiberType: 'Bend-Insensitive G.657.A1',
      coreOverrides: {
        1: 'backbone',
        2: 'backbone',
      },
      createdAt: '2026-03-01',
    },
  ];

  const leases: DarkFiberCoreLease[] = [
    {
      id: 'dfl-1',
      routeId: 'dfr-1',
      coreNumbers: [5, 6],
      clientName: 'Summit Cloud Edge BD Ltd.',
      startPop: 'Mohakhali Core POP-01',
      endPop: 'Banani → Uttara Sector-7 POP',
      leasedDistanceKm: 14.5,
      ratePerKmCoreBdt: 1650,
      otdrLossDb: 3.9,
      contractStart: '2026-01-15',
      contractEnd: '2027-01-15',
      monthlyRentBdt: Math.round(14.5 * 2 * 1650),
      notes: '100G DWDM Lambda Pair — SLA 99.95%',
    },
    {
      id: 'dfl-2',
      routeId: 'dfr-1',
      coreNumbers: [7, 8, 9, 10],
      clientName: 'BRAC Bank Primary DC Interconnect',
      startPop: 'Mohakhali Core POP-01',
      endPop: 'Airport Road → Uttara DC',
      leasedDistanceKm: 18.4,
      ratePerKmCoreBdt: 1800,
      otdrLossDb: 4.6,
      contractStart: '2025-06-01',
      contractEnd: '2027-06-01',
      monthlyRentBdt: Math.round(18.4 * 4 * 1800),
      notes: 'Quad-core protected ring',
    },
    {
      id: 'dfl-3',
      routeId: 'dfr-2',
      coreNumbers: [3, 4],
      clientName: 'Apex Garments Group HQ-Factory Link',
      startPop: 'Motijheel Exchange POP',
      endPop: 'Gazipur Board Bazar POP',
      leasedDistanceKm: 28.0,
      ratePerKmCoreBdt: 1400,
      otdrLossDb: 7.4,
      contractStart: '2026-04-01',
      contractEnd: '2027-04-01',
      monthlyRentBdt: Math.round(28.0 * 2 * 1400),
    },
  ];

  return { routes, leases };
}

function loadState(): DarkFiberStorageState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as DarkFiberStorageState;
    if (Array.isArray(parsed.routes) && Array.isArray(parsed.leases) && parsed.routes.length > 0) {
      return parsed;
    }
  } catch {
    // ignore corrupt storage
  }
  return createInitialState();
}

function addOneYear(iso: string): string {
  const d = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) {
    const fallback = new Date();
    fallback.setUTCFullYear(fallback.getUTCFullYear() + 1);
    return fallback.toISOString().slice(0, 10);
  }
  d.setUTCFullYear(d.getUTCFullYear() + 1);
  return d.toISOString().slice(0, 10);
}

interface DarkFiberCoreLeasingModuleProps {
  onNotify?: (msg: string) => void;
}

export const DarkFiberCoreLeasingModule: React.FC<DarkFiberCoreLeasingModuleProps> = ({
  onNotify,
}) => {
  const [state, setState] = useState<DarkFiberStorageState>(() => loadState());
  const [selectedRouteId, setSelectedRouteId] = useState<string>(() => loadState().routes[0]?.id || '');
  const [statusFilter, setStatusFilter] = useState<'all' | CoreMatrixStatus>('all');
  const [coreMatrixSearch, setCoreMatrixSearch] = useState('');
  const [leaseSearch, setLeaseSearch] = useState('');
  const [inspectCoreNum, setInspectCoreNum] = useState<number | null>(null);
  const [confirmReleaseId, setConfirmReleaseId] = useState<string | null>(null);

  // Add / Edit Route Modal
  const [routeModalOpen, setRouteModalOpen] = useState(false);
  const [routeName, setRouteName] = useState('');
  const [routeStart, setRouteStart] = useState('');
  const [routeEnd, setRouteEnd] = useState('');
  const [routeDistanceKm, setRouteDistanceKm] = useState('15.0');
  const [routeCapacity, setRouteCapacity] = useState<CableCapacityOption>(48);
  const [routeFiberType, setRouteFiberType] = useState<FiberCableType>('Single-Mode G.652D');
  const [routeError, setRouteError] = useState('');

  // Add / Edit Core Lease Modal
  const [leaseModalOpen, setLeaseModalOpen] = useState(false);
  const [editingLeaseId, setEditingLeaseId] = useState<string | null>(null);
  const [leaseRouteId, setLeaseRouteId] = useState<string>('');
  const [leaseSelectedCores, setLeaseSelectedCores] = useState<number[]>([]);
  const [leaseClientName, setLeaseClientName] = useState('');
  const [leaseStartPop, setLeaseStartPop] = useState('');
  const [leaseEndPop, setLeaseEndPop] = useState('');
  const [leaseDistanceKm, setLeaseDistanceKm] = useState('10.0');
  const [leaseRateBdt, setLeaseRateBdt] = useState('1600');
  const [leaseOtdrDb, setLeaseOtdrDb] = useState('3.2');
  const [leaseStartDate, setLeaseStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [leaseEndDate, setLeaseEndDate] = useState(addOneYear(new Date().toISOString().slice(0, 10)));
  const [leaseNotes, setLeaseNotes] = useState('');
  const [leaseError, setLeaseError] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota
    }
  }, [state]);

  const activeRoute =
    state.routes.find((r) => r.id === selectedRouteId) || state.routes[0] || null;

  useEffect(() => {
    if (!activeRoute && state.routes[0]) {
      setSelectedRouteId(state.routes[0].id);
    }
  }, [activeRoute, state.routes]);

  // Build core status lookup for any route
  const getRouteCoreMap = (route: DarkFiberRoute, excludeLeaseId?: string | null) => {
    const map = new Map<
      number,
      { status: CoreMatrixStatus; lease?: DarkFiberCoreLease }
    >();
    const routeLeases = state.leases.filter(
      (l) => l.routeId === route.id && l.id !== excludeLeaseId
    );
    const leasedCoreToLease = new Map<number, DarkFiberCoreLease>();
    routeLeases.forEach((l) => {
      l.coreNumbers.forEach((num) => leasedCoreToLease.set(num, l));
    });

    for (let c = 1; c <= route.capacity; c++) {
      const lease = leasedCoreToLease.get(c);
      if (lease) {
        map.set(c, { status: 'leased', lease });
      } else if (route.coreOverrides[c] === 'backbone') {
        map.set(c, { status: 'backbone' });
      } else if (route.coreOverrides[c] === 'faulty') {
        map.set(c, { status: 'faulty' });
      } else {
        map.set(c, { status: 'vacant' });
      }
    }
    return map;
  };

  const activeCoreMap = useMemo(() => {
    if (!activeRoute) return new Map<number, { status: CoreMatrixStatus; lease?: DarkFiberCoreLease }>();
    return getRouteCoreMap(activeRoute);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeRoute, state.leases]);

  const activeRouteStats = useMemo(() => {
    let vacant = 0;
    let leased = 0;
    let backbone = 0;
    let faulty = 0;
    activeCoreMap.forEach((v) => {
      if (v.status === 'vacant') vacant++;
      else if (v.status === 'leased') leased++;
      else if (v.status === 'backbone') backbone++;
      else faulty++;
    });
    return { vacant, leased, backbone, faulty };
  }, [activeCoreMap]);

  const globalMetrics = useMemo(() => {
    const totalKm = state.routes.reduce((s, r) => s + r.totalDistanceKm, 0);
    const totalCapacity = state.routes.reduce((s, r) => s + r.capacity, 0);
    const totalLeasedCores = state.leases.reduce((s, l) => s + l.coreNumbers.length, 0);
    const totalMonthlyRent = state.leases.reduce((s, l) => s + l.monthlyRentBdt, 0);
    return { totalKm, totalCapacity, totalLeasedCores, totalMonthlyRent };
  }, [state]);

  // Modal vacant core picker map
  const modalRoute = useMemo(
    () => state.routes.find((r) => r.id === leaseRouteId) || activeRoute,
    [state.routes, leaseRouteId, activeRoute]
  );

  const modalCoreMap = useMemo(() => {
    if (!modalRoute) return new Map<number, { status: CoreMatrixStatus; lease?: DarkFiberCoreLease }>();
    return getRouteCoreMap(modalRoute, editingLeaseId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modalRoute, editingLeaseId, state.leases]);

  const computedMonthlyRent = useMemo(() => {
    const dist = Math.max(0, Number(leaseDistanceKm) || 0);
    const rate = Math.max(0, Number(leaseRateBdt) || 0);
    return Math.round(dist * leaseSelectedCores.length * rate);
  }, [leaseDistanceKm, leaseRateBdt, leaseSelectedCores.length]);

  const openAddRouteModal = () => {
    setRouteName('');
    setRouteStart('');
    setRouteEnd('');
    setRouteDistanceKm('15.0');
    setRouteCapacity(48);
    setRouteFiberType('Single-Mode G.652D');
    setRouteError('');
    setRouteModalOpen(true);
  };

  const handleCreateRoute = (e: React.FormEvent) => {
    e.preventDefault();
    if (!routeName.trim() || !routeStart.trim() || !routeEnd.trim()) {
      setRouteError('Route Name, Start Location, and End Location are required.');
      return;
    }
    const dist = Number(routeDistanceKm);
    if (!Number.isFinite(dist) || dist <= 0) {
      setRouteError('Enter a valid total distance in km greater than 0.');
      return;
    }
    const newRoute: DarkFiberRoute = {
      id: `dfr-${Date.now()}`,
      name: routeName.trim(),
      startLocation: routeStart.trim(),
      endLocation: routeEnd.trim(),
      totalDistanceKm: Number(dist.toFixed(2)),
      capacity: routeCapacity,
      fiberType: routeFiberType,
      coreOverrides: {},
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({ ...prev, routes: [newRoute, ...prev.routes] }));
    setSelectedRouteId(newRoute.id);
    setRouteModalOpen(false);
    onNotify?.(`Added ${newRoute.capacity}C Fiber Route "${newRoute.name}" (${newRoute.totalDistanceKm} km).`);
  };

  const handleDeleteRoute = (routeId: string) => {
    const target = state.routes.find((r) => r.id === routeId);
    if (!target) return;
    setState((prev) => ({
      routes: prev.routes.filter((r) => r.id !== routeId),
      leases: prev.leases.filter((l) => l.routeId !== routeId),
    }));
    onNotify?.(`Removed fiber route "${target.name}" and released its core leases.`);
  };

  const openLeaseModal = (options?: { preselectCore?: number; editLease?: DarkFiberCoreLease }) => {
    setLeaseError('');
    if (options?.editLease) {
      const l = options.editLease;
      setEditingLeaseId(l.id);
      setLeaseRouteId(l.routeId);
      setLeaseSelectedCores([...l.coreNumbers].sort((a, b) => a - b));
      setLeaseClientName(l.clientName);
      setLeaseStartPop(l.startPop);
      setLeaseEndPop(l.endPop);
      setLeaseDistanceKm(String(l.leasedDistanceKm));
      setLeaseRateBdt(String(l.ratePerKmCoreBdt));
      setLeaseOtdrDb(String(l.otdrLossDb));
      setLeaseStartDate(l.contractStart);
      setLeaseEndDate(l.contractEnd);
      setLeaseNotes(l.notes || '');
    } else {
      const targetRoute = activeRoute || state.routes[0];
      setEditingLeaseId(null);
      setLeaseRouteId(targetRoute?.id || '');
      setLeaseSelectedCores(options?.preselectCore ? [options.preselectCore] : []);
      setLeaseClientName('');
      setLeaseStartPop(targetRoute?.startLocation || '');
      setLeaseEndPop(targetRoute?.endLocation || '');
      setLeaseDistanceKm(targetRoute ? String(targetRoute.totalDistanceKm) : '12.0');
      setLeaseRateBdt('1650');
      setLeaseOtdrDb(targetRoute ? (targetRoute.totalDistanceKm * 0.25 + 0.6).toFixed(2) : '3.5');
      const today = new Date().toISOString().slice(0, 10);
      setLeaseStartDate(today);
      setLeaseEndDate(addOneYear(today));
      setLeaseNotes('');
    }
    setLeaseModalOpen(true);
  };

  const handleToggleModalCore = (coreNum: number) => {
    const info = modalCoreMap.get(coreNum);
    if (!info || info.status !== 'vacant') return;
    setLeaseSelectedCores((prev) =>
      prev.includes(coreNum) ? prev.filter((n) => n !== coreNum) : [...prev, coreNum].sort((a, b) => a - b)
    );
  };

  const handleQuickSelectVacantCores = (count: number) => {
    if (!modalRoute) return;
    const picked: number[] = [];
    for (let c = 1; c <= modalRoute.capacity && picked.length < count; c++) {
      if (modalCoreMap.get(c)?.status === 'vacant') {
        picked.push(c);
      }
    }
    setLeaseSelectedCores(picked);
  };

  const handleSaveLease = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalRoute) {
      setLeaseError('Please add or select a Fiber Route first.');
      return;
    }
    if (leaseSelectedCores.length === 0) {
      setLeaseError('Select at least one vacant core number from the matrix.');
      return;
    }
    if (!leaseClientName.trim() || !leaseStartPop.trim() || !leaseEndPop.trim()) {
      setLeaseError('Client Name, Start PoP, and End PoP are required.');
      return;
    }
    const dist = Number(leaseDistanceKm);
    const rate = Number(leaseRateBdt);
    const otdr = Number(leaseOtdrDb);
    if (!Number.isFinite(dist) || dist <= 0 || !Number.isFinite(rate) || rate <= 0) {
      setLeaseError('Enter valid Leased Distance (km) and Rate per km/core (BDT).');
      return;
    }

    const monthlyRentBdt = Math.round(dist * leaseSelectedCores.length * rate);
    const payload: DarkFiberCoreLease = {
      id: editingLeaseId || `dfl-${Date.now()}`,
      routeId: modalRoute.id,
      coreNumbers: [...leaseSelectedCores].sort((a, b) => a - b),
      clientName: leaseClientName.trim(),
      startPop: leaseStartPop.trim(),
      endPop: leaseEndPop.trim(),
      leasedDistanceKm: Number(dist.toFixed(2)),
      ratePerKmCoreBdt: Math.round(rate),
      otdrLossDb: Number.isFinite(otdr) ? Number(otdr.toFixed(2)) : 0,
      contractStart: leaseStartDate,
      contractEnd: leaseEndDate,
      monthlyRentBdt,
      notes: leaseNotes.trim() || undefined,
    };

    setState((prev) => ({
      ...prev,
      leases: editingLeaseId
        ? prev.leases.map((l) => (l.id === editingLeaseId ? payload : l))
        : [payload, ...prev.leases],
    }));
    setSelectedRouteId(modalRoute.id);
    setLeaseModalOpen(false);
    setInspectCoreNum(null);
    onNotify?.(
      editingLeaseId
        ? `Updated lease for ${payload.clientName} (Cores ${payload.coreNumbers.join(', ')} · ৳${monthlyRentBdt.toLocaleString()}/mo).`
        : `Leased ${payload.coreNumbers.length} core(s) to ${payload.clientName} — ৳${monthlyRentBdt.toLocaleString()}/month.`
    );
  };

  const handleRenewLease = (lease: DarkFiberCoreLease) => {
    const newEnd = addOneYear(lease.contractEnd);
    setState((prev) => ({
      ...prev,
      leases: prev.leases.map((l) => (l.id === lease.id ? { ...l, contractEnd: newEnd } : l)),
    }));
    onNotify?.(`Renewed dark fiber contract for ${lease.clientName} through ${newEnd}.`);
  };

  const handleReleaseLease = (lease: DarkFiberCoreLease) => {
    setState((prev) => ({
      ...prev,
      leases: prev.leases.filter((l) => l.id !== lease.id),
    }));
    setConfirmReleaseId(null);
    setInspectCoreNum(null);
    onNotify?.(`Released core(s) ${lease.coreNumbers.join(', ')} from ${lease.clientName} back to Vacant pool.`);
  };

  const handleSetCoreOverride = (coreNum: number, mode: 'vacant' | 'backbone' | 'faulty') => {
    if (!activeRoute) return;
    setState((prev) => ({
      ...prev,
      routes: prev.routes.map((r) => {
        if (r.id !== activeRoute.id) return r;
        const nextOverrides = { ...r.coreOverrides };
        if (mode === 'vacant') {
          delete nextOverrides[coreNum];
        } else {
          nextOverrides[coreNum] = mode;
        }
        return { ...r, coreOverrides: nextOverrides };
      }),
    }));
    onNotify?.(`Core #${coreNum} on ${activeRoute.name} marked as ${mode.toUpperCase()}.`);
  };

  const filteredLeases = useMemo(() => {
    const q = leaseSearch.trim().toLowerCase();
    return state.leases.filter((l) => {
      if (!q) return true;
      const route = state.routes.find((r) => r.id === l.routeId);
      return (
        l.clientName.toLowerCase().includes(q) ||
        l.startPop.toLowerCase().includes(q) ||
        l.endPop.toLowerCase().includes(q) ||
        (route?.name.toLowerCase().includes(q) ?? false) ||
        l.coreNumbers.join(',').includes(q)
      );
    });
  }, [state.leases, state.routes, leaseSearch]);

  const handleExportLeasesCsv = () => {
    const hdr =
      'Route,Client,Cores,CoreCount,StartPoP,EndPoP,DistanceKm,RatePerKmCoreBDT,MonthlyRentBDT,OTDRLoss_dB,ContractStart,ContractEnd\n';
    const rows = state.leases
      .map((l) => {
        const rName = state.routes.find((r) => r.id === l.routeId)?.name || l.routeId;
        return [
          `"${rName.replace(/"/g, '""')}"`,
          `"${l.clientName.replace(/"/g, '""')}"`,
          `"${l.coreNumbers.join(' ')}"`,
          l.coreNumbers.length,
          `"${l.startPop}"`,
          `"${l.endPop}"`,
          l.leasedDistanceKm,
          l.ratePerKmCoreBdt,
          l.monthlyRentBdt,
          l.otdrLossDb,
          l.contractStart,
          l.contractEnd,
        ].join(',');
      })
      .join('\n');
    downloadTextFile('DarkFiber_Core_Leases.csv', hdr + rows, 'text/csv;charset=utf-8;');
    onNotify?.('Exported Dark Fiber Core Leases CSV.');
  };

  const inspectedCoreInfo =
    inspectCoreNum && activeRoute ? activeCoreMap.get(inspectCoreNum) : null;

  return (
    <div className="space-y-5">
      {/* Header + Primary Actions */}
      <div className="neu-obsidian-frame rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-400">
            <Cable className="h-4 w-4" />
            <span>FTTx Infrastructure Leasing · /dark-fiber</span>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold text-slate-100">
            Dark Fiber &amp; Core Leasing Manager
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Manage 24C–144C TIA-598 fiber routes, inspect live core allocation badges, and lease vacant dark cores with auto-calculated monthly rent.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openAddRouteModal}
            className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-cyan-400" />
            <span>Add Fiber Route</span>
          </button>
          <button
            type="button"
            onClick={() => openLeaseModal()}
            disabled={state.routes.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Lease Core</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="glass-noc-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Fiber Routes &amp; Span</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {state.routes.length}{' '}
            <span className="text-sm font-semibold text-cyan-300">
              ({globalMetrics.totalKm.toFixed(1)} km)
            </span>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {globalMetrics.totalCapacity} total fiber cores registered
          </div>
        </div>
        <div className="glass-noc-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Active Leased Cores</div>
          <div className="mt-1 font-mono text-2xl font-bold text-sky-400 tabular-nums">
            {globalMetrics.totalLeasedCores}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            Across {state.leases.length} active B2B/Carrier contracts
          </div>
        </div>
        <div className="glass-noc-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Selected Route Vacant</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {activeRouteStats.vacant}
            <span className="text-sm text-slate-400">/{activeRoute?.capacity || 0}</span>
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            Ready for immediate core assignment
          </div>
        </div>
        <div className="glass-noc-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Monthly Dark Fiber MRR</div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            ৳{globalMetrics.totalMonthlyRent.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            Auto-calculated from km × cores × rate
          </div>
        </div>
      </div>

      {/* Route Selector + Interactive TIA-598 Core Matrix */}
      <div className="neu-obsidian-frame rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3.5">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="df-route-select" className="text-xs font-semibold text-slate-300">
              Fiber Route:
            </label>
            <select
              id="df-route-select"
              value={activeRoute?.id || ''}
              onChange={(e) => {
                setSelectedRouteId(e.target.value);
                setInspectCoreNum(null);
              }}
              className="rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-1.5 text-xs font-semibold text-slate-100 focus:border-cyan-400 focus:outline-none"
            >
              {state.routes.map((r) => (
                <option key={r.id} value={r.id}>
                  {r.name} ({r.capacity}C · {r.totalDistanceKm} km)
                </option>
              ))}
            </select>
            {activeRoute && state.routes.length > 1 && (
              <button
                type="button"
                onClick={() => handleDeleteRoute(activeRoute.id)}
                title="Delete selected route"
                className="rounded-lg border border-slate-800 bg-[#080f1f] p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-400 cursor-pointer"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Quick-Filter Dropdown + Synchronized Status Counters */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <div className="inline-flex items-center gap-1.5">
              <label
                htmlFor="df-core-status-filter"
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-300 whitespace-nowrap"
              >
                <Filter className="h-3.5 w-3.5 text-cyan-400" />
                <span>Isolate Status:</span>
              </label>
              <select
                id="df-core-status-filter"
                value={statusFilter}
                onChange={(e) =>
                  setStatusFilter(e.target.value as 'all' | CoreMatrixStatus)
                }
                className="rounded-lg border border-cyan-500/50 bg-[#080f1f] px-2.5 py-1.5 text-xs font-semibold text-slate-100 focus:border-cyan-400 focus:outline-none cursor-pointer"
              >
                <option value="all">
                  All Statuses ({activeRoute?.capacity || 0} Cores)
                </option>
                <option value="vacant">
                  Vacant — Green ({activeRouteStats.vacant})
                </option>
                <option value="leased">
                  Leased — Blue ({activeRouteStats.leased})
                </option>
                <option value="backbone">
                  Own Backbone — Gold ({activeRouteStats.backbone})
                </option>
                <option value="faulty">
                  Faulty — Red ({activeRouteStats.faulty})
                </option>
              </select>
              {statusFilter !== 'all' && (
                <button
                  type="button"
                  onClick={() => setStatusFilter('all')}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800/80 px-2 py-1.5 text-[11px] font-semibold text-slate-300 hover:border-cyan-500/40 hover:text-white cursor-pointer"
                >
                  <X className="h-3 w-3" />
                  <span>Reset</span>
                </button>
              )}
            </div>

            <div className="hidden xl:flex items-center gap-1.5">
              {(
                [
                  ['vacant', `Vacant (${activeRouteStats.vacant})`, 'text-emerald-400'],
                  ['leased', `Leased (${activeRouteStats.leased})`, 'text-sky-400'],
                  ['backbone', `Own Backbone (${activeRouteStats.backbone})`, 'text-amber-300'],
                  ['faulty', `Faulty (${activeRouteStats.faulty})`, 'text-rose-400'],
                ] as const
              ).map(([key, label, tone]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(statusFilter === key ? 'all' : key)}
                  className={`rounded-lg px-2 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                    statusFilter === key
                      ? 'bg-slate-800 border border-cyan-400/60 ' + tone
                      : 'bg-[#080f1f] border border-slate-800 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {activeRoute && (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
              <span>
                <strong className="text-slate-200">{activeRoute.startLocation}</strong> →{' '}
                <strong className="text-slate-200">{activeRoute.endLocation}</strong> ·{' '}
                <span className="font-mono text-cyan-300">{activeRoute.totalDistanceKm} km</span> ·{' '}
                <span>{activeRoute.fiberType}</span>
              </span>
              <span className="text-[11px]">
                Click any core badge (1–{activeRoute.capacity}) to lease, inspect, or update core state
              </span>
            </div>

            {/* Real-Time Core Matrix Search Input Bar */}
            {(() => {
              const normalizedSearch = coreMatrixSearch.trim().toLowerCase();
              const matchedCount = Array.from({ length: activeRoute.capacity }, (_, i) => i + 1).filter((num) => {
                const info = activeCoreMap.get(num) || { status: 'vacant' as CoreMatrixStatus };
                if (statusFilter !== 'all' && info.status !== statusFilter) return false;
                if (!normalizedSearch) return true;
                const tubeNum = Math.floor((num - 1) / 12) + 1;
                const tubeColor = TIA_598_COLORS[(tubeNum - 1) % 12].name;
                const coreColor = TIA_598_COLORS[(num - 1) % 12].name;
                const statusText =
                  info.status === 'backbone' ? 'own backbone' : info.status;
                const haystack = [
                  String(num),
                  `c${num}`,
                  `#${num}`,
                  `core ${num}`,
                  `tube ${tubeNum}`,
                  tubeColor,
                  coreColor,
                  statusText,
                  info.lease?.clientName || '',
                  info.lease?.startPop || '',
                  info.lease?.endPop || '',
                  info.lease?.notes || '',
                ]
                  .join(' ')
                  .toLowerCase();
                return haystack.includes(normalizedSearch);
              }).length;

              return (
                <div className="flex flex-wrap items-center gap-2.5 rounded-xl border border-slate-800 bg-[#080f1f] px-3 py-2">
                  <div className="relative flex-1 min-w-[240px]">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-cyan-400" />
                    <input
                      type="text"
                      value={coreMatrixSearch}
                      onChange={(e) => setCoreMatrixSearch(e.target.value)}
                      placeholder="Real-time search: client name, status (Vacant / Leased / Own Backbone / Faulty), core #, tube, color, or PoP..."
                      className="w-full rounded-lg border border-slate-700/80 bg-[#0c1528] py-1.5 pl-8 pr-8 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                    {coreMatrixSearch && (
                      <button
                        type="button"
                        onClick={() => setCoreMatrixSearch('')}
                        aria-label="Clear core matrix search"
                        className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-0.5 text-slate-400 hover:text-white cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    <span
                      className={`rounded-md border px-2 py-1 font-semibold tabular-nums ${
                        normalizedSearch || statusFilter !== 'all'
                          ? 'border-cyan-500/45 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-800 bg-[#0c1528] text-slate-400'
                      }`}
                    >
                      {matchedCount} / {activeRoute.capacity} cores
                      {normalizedSearch ? ' highlighted' : ''}
                    </span>
                    {(normalizedSearch || statusFilter !== 'all') && (
                      <button
                        type="button"
                        onClick={() => {
                          setCoreMatrixSearch('');
                          setStatusFilter('all');
                        }}
                        className="rounded-md border border-slate-700 bg-slate-800/80 px-2 py-1 text-[10.5px] font-semibold text-slate-300 hover:border-cyan-500/40 hover:text-white cursor-pointer"
                      >
                        Clear All
                      </button>
                    )}
                  </div>
                </div>
              );
            })()}

            {/* Clicked Core Quick Inspector Bar */}
            {inspectCoreNum !== null && inspectedCoreInfo && (
              <div className="rounded-xl border border-cyan-500/35 bg-[#080f1f] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div
                    className="h-9 w-9 rounded-lg border border-white/20 flex items-center justify-center font-mono text-xs font-bold shrink-0"
                    style={{
                      backgroundColor: TIA_598_COLORS[(inspectCoreNum - 1) % 12].hex,
                      color: TIA_598_COLORS[(inspectCoreNum - 1) % 12].textHex,
                    }}
                  >
                    C{inspectCoreNum}
                  </div>
                  <div className="text-xs">
                    <div className="font-bold text-slate-100">
                      Core #{inspectCoreNum} · Tube {Math.floor((inspectCoreNum - 1) / 12) + 1} (
                      {TIA_598_COLORS[Math.floor((inspectCoreNum - 1) / 12) % 12].name}) /{' '}
                      {TIA_598_COLORS[(inspectCoreNum - 1) % 12].name}
                    </div>
                    <div className="text-slate-400 mt-0.5">
                      {inspectedCoreInfo.status === 'leased' && inspectedCoreInfo.lease
                        ? `Leased to ${inspectedCoreInfo.lease.clientName} (${inspectedCoreInfo.lease.startPop} → ${inspectedCoreInfo.lease.endPop}) · ৳${inspectedCoreInfo.lease.monthlyRentBdt.toLocaleString()}/mo · OTDR ${inspectedCoreInfo.lease.otdrLossDb} dB`
                        : `Current State: ${inspectedCoreInfo.status.toUpperCase()}`}
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-1.5">
                  {inspectedCoreInfo.status === 'leased' && inspectedCoreInfo.lease ? (
                    <>
                      <button
                        type="button"
                        onClick={() => openLeaseModal({ editLease: inspectedCoreInfo.lease })}
                        className="glass-sheet-export-btn !text-[11px] text-cyan-200 cursor-pointer"
                      >
                        Edit Lease
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRenewLease(inspectedCoreInfo.lease!)}
                        className="glass-sheet-export-btn !text-[11px] text-emerald-300 cursor-pointer"
                      >
                        Renew +12m
                      </button>
                      <button
                        type="button"
                        onClick={() => handleReleaseLease(inspectedCoreInfo.lease!)}
                        className="glass-sheet-export-btn !text-[11px] text-rose-300 cursor-pointer"
                      >
                        Release Core
                      </button>
                    </>
                  ) : (
                    <>
                      {inspectedCoreInfo.status === 'vacant' && (
                        <button
                          type="button"
                          onClick={() => openLeaseModal({ preselectCore: inspectCoreNum })}
                          className="rounded-lg bg-cyan-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-cyan-500 cursor-pointer"
                        >
                          Lease Core #{inspectCoreNum}
                        </button>
                      )}
                      {inspectedCoreInfo.status !== 'vacant' && (
                        <button
                          type="button"
                          onClick={() => handleSetCoreOverride(inspectCoreNum, 'vacant')}
                          className="glass-sheet-export-btn !text-[11px] text-emerald-300 cursor-pointer"
                        >
                          Mark Vacant
                        </button>
                      )}
                      {inspectedCoreInfo.status !== 'backbone' && (
                        <button
                          type="button"
                          onClick={() => handleSetCoreOverride(inspectCoreNum, 'backbone')}
                          className="glass-sheet-export-btn !text-[11px] text-amber-300 cursor-pointer"
                        >
                          Mark Own Backbone
                        </button>
                      )}
                      {inspectedCoreInfo.status !== 'faulty' && (
                        <button
                          type="button"
                          onClick={() => handleSetCoreOverride(inspectCoreNum, 'faulty')}
                          className="glass-sheet-export-btn !text-[11px] text-rose-300 cursor-pointer"
                        >
                          Mark Faulty
                        </button>
                      )}
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setInspectCoreNum(null)}
                    className="p-1 text-slate-400 hover:text-white cursor-pointer"
                    aria-label="Close core inspector"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}

            {/* TIA-598 Tube-Grouped Clickable Core Badge Grid */}
            {(() => {
              const normalizedSearch = coreMatrixSearch.trim().toLowerCase();
              const isFiltering = statusFilter !== 'all' || normalizedSearch.length > 0;

              const matchesSearch = (num: number, info: { status: CoreMatrixStatus; lease?: DarkFiberCoreLease }) => {
                if (!normalizedSearch) return true;
                const tubeNum = Math.floor((num - 1) / 12) + 1;
                const tubeColor = TIA_598_COLORS[(tubeNum - 1) % 12].name;
                const coreColor = TIA_598_COLORS[(num - 1) % 12].name;
                const statusText =
                  info.status === 'backbone' ? 'own backbone' : info.status;
                const haystack = [
                  String(num),
                  `c${num}`,
                  `#${num}`,
                  `core ${num}`,
                  `tube ${tubeNum}`,
                  tubeColor,
                  coreColor,
                  statusText,
                  info.lease?.clientName || '',
                  info.lease?.startPop || '',
                  info.lease?.endPop || '',
                  info.lease?.notes || '',
                ]
                  .join(' ')
                  .toLowerCase();
                return haystack.includes(normalizedSearch);
              };

              const tubes = Array.from({ length: activeRoute.capacity / 12 }, (_, tubeIdx) => {
                const tubeNum = tubeIdx + 1;
                const tubeColor = TIA_598_COLORS[tubeIdx % 12];
                const allCoreNums = Array.from({ length: 12 }, (_, k) => tubeIdx * 12 + k + 1);
                const visibleCoreNums = allCoreNums.filter((num) => {
                  const info = activeCoreMap.get(num) || {
                    status: 'vacant' as CoreMatrixStatus,
                  };
                  if (statusFilter !== 'all' && info.status !== statusFilter) return false;
                  return matchesSearch(num, info);
                });
                return { tubeIdx, tubeNum, tubeColor, visibleCoreNums };
              }).filter((t) => t.visibleCoreNums.length > 0);

              if (tubes.length === 0) {
                const statusLabel =
                  statusFilter === 'vacant'
                    ? 'Vacant'
                    : statusFilter === 'leased'
                      ? 'Leased'
                      : statusFilter === 'backbone'
                        ? 'Own Backbone'
                        : statusFilter === 'faulty'
                          ? 'Faulty'
                          : '';
                return (
                  <div className="rounded-xl border border-slate-800 bg-[#080f1f] py-8 text-center text-xs text-slate-400">
                    <div>
                      No{statusLabel ? ` ${statusLabel}` : ''} cores matched
                      {normalizedSearch ? (
                        <>
                          {' '}
                          <strong className="text-cyan-300">“{coreMatrixSearch.trim()}”</strong>
                        </>
                      ) : null}{' '}
                      on <strong className="text-slate-200">{activeRoute.name}</strong>.
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setStatusFilter('all');
                        setCoreMatrixSearch('');
                      }}
                      className="mt-2.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 cursor-pointer"
                    >
                      Show All {activeRoute.capacity} Cores
                    </button>
                  </div>
                );
              }

              return (
                <div className="grid grid-cols-1 gap-3.5 xl:grid-cols-2">
                  {tubes.map(({ tubeIdx, tubeNum, tubeColor, visibleCoreNums }) => (
                    <div
                      key={tubeNum}
                      className="rounded-xl border border-slate-800 bg-[#080f1f] overflow-hidden"
                    >
                      <div className="flex items-center justify-between border-b border-slate-800 bg-[#0c1528] px-3 py-1.5 text-xs">
                        <span className="inline-flex items-center gap-2 font-bold text-slate-200">
                          <span
                            className="inline-block h-3 w-3 rounded-sm border border-white/25"
                            style={{ backgroundColor: tubeColor.hex }}
                          />
                          Tube {tubeNum} ({tubeColor.name})
                        </span>
                        <span className="font-mono text-[10.5px] text-slate-400">
                          {!isFiltering
                            ? `Cores ${tubeIdx * 12 + 1}–${tubeIdx * 12 + 12}`
                            : `${visibleCoreNums.length} of 12 matched`}
                        </span>
                      </div>

                      <div className="grid grid-cols-3 gap-1.5 p-2.5 sm:grid-cols-4 md:grid-cols-6">
                        {visibleCoreNums.map((num) => {
                          const info = activeCoreMap.get(num) || {
                            status: 'vacant' as CoreMatrixStatus,
                          };
                          const cColor = TIA_598_COLORS[(num - 1) % 12];
                          const isInspected = inspectCoreNum === num;
                          const isSearchHighlighted = normalizedSearch.length > 0;

                          const badgeStyles =
                            info.status === 'vacant'
                              ? 'border-emerald-500/45 bg-emerald-950/35 text-emerald-300 hover:border-emerald-400'
                              : info.status === 'leased'
                                ? 'border-sky-500/50 bg-sky-950/45 text-sky-300 hover:border-sky-400'
                                : info.status === 'backbone'
                                  ? 'border-amber-500/50 bg-amber-950/40 text-amber-300 hover:border-amber-400'
                                  : 'border-rose-500/55 bg-rose-950/45 text-rose-300 hover:border-rose-400';

                          const displayLabel =
                            info.status === 'vacant'
                              ? 'Vacant'
                              : info.status === 'leased'
                                ? info.lease?.clientName || 'Leased'
                                : info.status === 'backbone'
                                  ? 'Backbone'
                                  : 'Faulty';

                          return (
                            <button
                              key={num}
                              type="button"
                              onClick={() => setInspectCoreNum(num)}
                              title={`Core #${num} (${cColor.name}) — ${
                                info.lease
                                  ? `Leased: ${info.lease.clientName}`
                                  : info.status.toUpperCase()
                              }`}
                              className={`rounded-lg border px-2 py-1.5 text-left transition-all cursor-pointer ${badgeStyles} ${
                                isInspected
                                  ? 'ring-2 ring-cyan-400'
                                  : isSearchHighlighted
                                    ? 'ring-1 ring-cyan-400/80 shadow-[0_0_12px_rgba(34,211,238,0.22)]'
                                    : ''
                              }`}
                            >
                              <div className="flex items-center justify-between gap-1 font-mono text-[11px] font-bold">
                                <span className="inline-flex items-center gap-1">
                                  <span
                                    className="inline-block h-2.5 w-2.5 rounded-sm border border-white/30 shrink-0"
                                    style={{ backgroundColor: cColor.hex }}
                                  />
                                  {num}
                                </span>
                                {isSearchHighlighted && (
                                  <span className="h-1.5 w-1.5 rounded-full bg-cyan-300 shrink-0" />
                                )}
                              </div>
                              <div
                                className={`mt-0.5 truncate text-[9.5px] font-semibold ${
                                  isSearchHighlighted ? 'text-white' : ''
                                }`}
                              >
                                {isSearchHighlighted
                                  ? displayLabel
                                  : info.status === 'leased'
                                    ? info.lease?.clientName.split(' ')[0] || 'Leased'
                                    : displayLabel}
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              );
            })()}
          </>
        )}
      </div>

      {/* Active Core Leases Ledger Table */}
      <div className="neu-obsidian-frame rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-100">
              Active Dark Fiber Core Lease Contracts ({filteredLeases.length})
            </h3>
            <p className="text-xs text-slate-400">
              Full CRUD lease registry with OTDR attenuation tracking and instant core release.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={leaseSearch}
                onChange={(e) => setLeaseSearch(e.target.value)}
                placeholder="Search client, route, core#..."
                className="w-56 rounded-lg border border-slate-700 bg-[#080f1f] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleExportLeasesCsv}
              className="glass-sheet-export-btn inline-flex items-center gap-1.5 !text-xs text-cyan-200 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="glass-sheet-frame overflow-x-auto">
          <table className="glass-sheet-table min-w-[940px]">
            <thead>
              <tr>
                <th>Client &amp; Route</th>
                <th>Leased Cores</th>
                <th>PoP Span</th>
                <th className="text-right">Distance</th>
                <th className="text-right">Rate/km/core</th>
                <th className="text-right">OTDR Loss</th>
                <th className="text-right">Monthly Rent</th>
                <th>Contract Term</th>
                <th className="text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredLeases.map((lease) => {
                const route = state.routes.find((r) => r.id === lease.routeId);
                return (
                  <tr key={lease.id}>
                    <td>
                      <div className="font-semibold text-slate-100">{lease.clientName}</div>
                      <div className="text-[11px] text-slate-400">{route?.name || 'Deleted Route'}</div>
                    </td>
                    <td className="font-mono text-xs text-sky-300 font-bold">
                      {lease.coreNumbers.map((n) => `C${n}`).join(', ')} ({lease.coreNumbers.length}C)
                    </td>
                    <td className="text-xs text-slate-300">
                      {lease.startPop} → {lease.endPop}
                    </td>
                    <td className="text-right font-mono tabular-nums text-slate-200">
                      {lease.leasedDistanceKm.toFixed(1)} km
                    </td>
                    <td className="text-right font-mono tabular-nums text-slate-300">
                      ৳{lease.ratePerKmCoreBdt.toLocaleString()}
                    </td>
                    <td className="text-right font-mono tabular-nums text-cyan-300">
                      -{lease.otdrLossDb.toFixed(2)} dB
                    </td>
                    <td className="text-right font-mono font-bold tabular-nums text-amber-300">
                      ৳{lease.monthlyRentBdt.toLocaleString()}
                    </td>
                    <td className="font-mono text-[11px] text-slate-300 whitespace-nowrap">
                      {lease.contractStart} → {lease.contractEnd}
                    </td>
                    <td>
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => openLeaseModal({ editLease: lease })}
                          title="Edit Lease"
                          className="rounded border border-slate-700 bg-[#080f1f] p-1.5 text-cyan-300 hover:border-cyan-400 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleRenewLease(lease)}
                          title="Renew +12 Months"
                          className="rounded border border-slate-700 bg-[#080f1f] p-1.5 text-emerald-400 hover:border-emerald-400 cursor-pointer"
                        >
                          <RefreshCw className="h-3.5 w-3.5" />
                        </button>
                        {confirmReleaseId === lease.id ? (
                          <button
                            type="button"
                            onClick={() => handleReleaseLease(lease)}
                            className="rounded bg-rose-600 px-2 py-1 text-[10.5px] font-bold text-white hover:bg-rose-500 cursor-pointer"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmReleaseId(lease.id)}
                            title="Release Core(s) back to Vacant"
                            className="rounded border border-slate-700 bg-[#080f1f] p-1.5 text-rose-400 hover:border-rose-400 cursor-pointer"
                          >
                            <Unlock className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredLeases.length === 0 && (
                <tr>
                  <td colSpan={9} className="py-8 text-center text-xs text-slate-400">
                    No dark fiber core leases match your filter. Click “Lease Core” to create a contract.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* =================================================================== */}
      {/* MODAL 1: + ADD FIBER ROUTE                                          */}
      {/* =================================================================== */}
      {routeModalOpen && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Add Fiber Route"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRouteModalOpen(false);
          }}
        >
          <form
            onSubmit={handleCreateRoute}
            className="neu-obsidian-canvas w-full max-w-lg rounded-2xl border border-cyan-400/30 p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-100">
                  Add Dark Fiber Route
                </h3>
                <p className="text-xs text-slate-400">
                  Register a new physical fiber corridor with TIA-598 core capacity.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRouteModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {routeError && (
              <div className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{routeError}</span>
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">Route Name</label>
                <input
                  type="text"
                  required
                  value={routeName}
                  onChange={(e) => setRouteName(e.target.value)}
                  placeholder="e.g. Banani → Gulshan-2 Underground Ring"
                  className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 text-slate-100 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Start Location</label>
                  <input
                    type="text"
                    required
                    value={routeStart}
                    onChange={(e) => setRouteStart(e.target.value)}
                    placeholder="e.g. Mohakhali Core POP"
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">End Location</label>
                  <input
                    type="text"
                    required
                    value={routeEnd}
                    onChange={(e) => setRouteEnd(e.target.value)}
                    placeholder="e.g. Gulshan-2 Exchange POP"
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Total Distance (km)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    required
                    value={routeDistanceKm}
                    onChange={(e) => setRouteDistanceKm(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 font-mono text-slate-100 focus:border-cyan-400 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Cable Capacity</label>
                  <select
                    value={routeCapacity}
                    onChange={(e) => setRouteCapacity(Number(e.target.value) as CableCapacityOption)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 font-mono text-slate-100 focus:border-cyan-400 focus:outline-none"
                  >
                    <option value={24}>24C (2 Tubes)</option>
                    <option value={48}>48C (4 Tubes)</option>
                    <option value={96}>96C (8 Tubes)</option>
                    <option value={144}>144C (12 Tubes)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Fiber Type</label>
                  <select
                    value={routeFiberType}
                    onChange={(e) => setRouteFiberType(e.target.value as FiberCableType)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 text-slate-100 focus:border-cyan-400 focus:outline-none"
                  >
                    <option value="Single-Mode G.652D">Single-Mode G.652D</option>
                    <option value="Bend-Insensitive G.657.A1">Bend-Insensitive G.657.A1</option>
                    <option value="Ultra Low-Loss G.654E">Ultra Low-Loss G.654E</option>
                    <option value="Armored Underground G.652D">Armored Underground G.652D</option>
                  </select>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => setRouteModalOpen(false)}
                className="glass-sheet-export-btn !px-4 !py-2 !text-xs text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 cursor-pointer"
              >
                Save Fiber Route
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 2: + LEASE CORE (MANUAL ENTRY / EDIT)                         */}
      {/* =================================================================== */}
      {leaseModalOpen && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Lease Fiber Core"
          onClick={(e) => {
            if (e.target === e.currentTarget) setLeaseModalOpen(false);
          }}
        >
          <form
            onSubmit={handleSaveLease}
            className="neu-obsidian-canvas w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-cyan-400/30 p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-100">
                  {editingLeaseId ? 'Edit Dark Fiber Core Lease' : 'Lease Dark Fiber Core(s)'}
                </h3>
                <p className="text-xs text-slate-400">
                  Select vacant cores on a route, enter client &amp; OTDR metrics, and auto-calculate monthly rent.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setLeaseModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {leaseError && (
              <div className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{leaseError}</span>
              </div>
            )}

            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Select Fiber Route</label>
                  <select
                    value={leaseRouteId}
                    onChange={(e) => {
                      const nextId = e.target.value;
                      setLeaseRouteId(nextId);
                      setLeaseSelectedCores([]);
                      const r = state.routes.find((rt) => rt.id === nextId);
                      if (r) {
                        setLeaseStartPop(r.startLocation);
                        setLeaseEndPop(r.endLocation);
                        setLeaseDistanceKm(String(r.totalDistanceKm));
                      }
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 text-slate-100"
                  >
                    {state.routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.name} ({r.capacity}C · {r.totalDistanceKm} km)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Client / Carrier Name</label>
                  <input
                    type="text"
                    required
                    value={leaseClientName}
                    onChange={(e) => setLeaseClientName(e.target.value)}
                    placeholder="e.g. City Bank DC / Partner ISP Ltd."
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 text-slate-100"
                  />
                </div>
              </div>

              {/* Interactive Vacant Core Multi-Selector */}
              {modalRoute && (
                <div className="rounded-xl border border-slate-800 bg-[#080f1f] p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-semibold text-slate-200">
                      Select Specific Vacant Core Numbers ({leaseSelectedCores.length} selected:{' '}
                      <span className="font-mono text-cyan-300">
                        {leaseSelectedCores.length > 0 ? leaseSelectedCores.join(', ') : 'None'}
                      </span>
                      )
                    </span>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleQuickSelectVacantCores(2)}
                        className="glass-sheet-export-btn !text-[10.5px] text-emerald-300 cursor-pointer"
                      >
                        Pick 2 Vacant
                      </button>
                      <button
                        type="button"
                        onClick={() => handleQuickSelectVacantCores(4)}
                        className="glass-sheet-export-btn !text-[10.5px] text-cyan-300 cursor-pointer"
                      >
                        Pick 4 Vacant
                      </button>
                    </div>
                  </div>
                  <div className="max-h-36 overflow-y-auto grid grid-cols-6 gap-1 sm:grid-cols-12">
                    {Array.from({ length: modalRoute.capacity }, (_, i) => i + 1).map((num) => {
                      const info = modalCoreMap.get(num);
                      const vacant = info?.status === 'vacant';
                      const picked = leaseSelectedCores.includes(num);
                      return (
                        <button
                          key={num}
                          type="button"
                          disabled={!vacant}
                          onClick={() => handleToggleModalCore(num)}
                          className={`rounded py-1 font-mono text-[10.5px] font-bold transition-colors ${
                            picked
                              ? 'bg-cyan-500 text-slate-950 ring-1 ring-white cursor-pointer'
                              : vacant
                                ? 'border border-emerald-500/40 bg-emerald-950/35 text-emerald-300 hover:bg-emerald-900/50 cursor-pointer'
                                : 'border border-slate-800 bg-slate-900/70 text-slate-600 cursor-not-allowed'
                          }`}
                        >
                          {num}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Start PoP</label>
                  <input
                    type="text"
                    required
                    value={leaseStartPop}
                    onChange={(e) => setLeaseStartPop(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">End PoP</label>
                  <input
                    type="text"
                    required
                    value={leaseEndPop}
                    onChange={(e) => setLeaseEndPop(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Leased Distance (km)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    required
                    value={leaseDistanceKm}
                    onChange={(e) => setLeaseDistanceKm(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Rate per km/core (BDT)</label>
                  <input
                    type="number"
                    min="100"
                    step="50"
                    required
                    value={leaseRateBdt}
                    onChange={(e) => setLeaseRateBdt(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">OTDR Loss (dB)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    value={leaseOtdrDb}
                    onChange={(e) => setLeaseOtdrDb(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 font-mono text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Contract Start Date</label>
                  <input
                    type="date"
                    required
                    value={leaseStartDate}
                    onChange={(e) => setLeaseStartDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Contract End Date</label>
                  <input
                    type="date"
                    required
                    value={leaseEndDate}
                    onChange={(e) => setLeaseEndDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 font-mono text-slate-100"
                  />
                </div>
              </div>

              {/* Live Auto-Calculated Monthly Rent Box */}
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/25 p-3.5 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span className="font-semibold">
                    Auto-Calculated Monthly Lease Rent ({leaseDistanceKm || 0} km × {leaseSelectedCores.length} cores × ৳
                    {Number(leaseRateBdt || 0).toLocaleString()})
                  </span>
                </div>
                <div className="font-mono text-xl font-bold text-amber-300 tabular-nums">
                  ৳{computedMonthlyRent.toLocaleString()} / mo
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => setLeaseModalOpen(false)}
                className="glass-sheet-export-btn !px-4 !py-2 !text-xs text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 cursor-pointer"
              >
                {editingLeaseId ? 'Update Lease Contract' : 'Confirm Core Lease'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

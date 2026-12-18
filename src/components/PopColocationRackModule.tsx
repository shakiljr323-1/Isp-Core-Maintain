import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Edit3,
  Plus,
  Search,
  Server,
  Trash2,
  Unlock,
  X,
  Zap,
} from 'lucide-react';
import type { PopStation } from '../types';
import { downloadTextFile } from '../utils/fttxGeoExport';

export type ColocationPowerType = 'AC' | '-48V DC';

export interface PopRack {
  id: string;
  popName: string;
  rackId: string;
  totalU: number;
  maxPowerKw: number;
  createdAt: string;
}

export interface RackColocationAssignment {
  id: string;
  rackRecordId: string;
  startU: number;
  endU: number;
  clientName: string;
  equipmentNote: string;
  powerType: ColocationPowerType;
  powerLoadKw: number;
  crossConnectPorts: number;
  ratePerUBdt: number;
  ratePerKwBdt: number;
  ratePerCrossConnectBdt: number;
  monthlyInvoiceBdt: number;
  createdAt: string;
}

interface ColocationStorageState {
  racks: PopRack[];
  assignments: RackColocationAssignment[];
}

const STORAGE_KEY = 'fibercore_pop_colocation_racks_v1';

function computeColocationInvoice(params: {
  startU: number;
  endU: number;
  powerLoadKw: number;
  crossConnectPorts: number;
  ratePerUBdt: number;
  ratePerKwBdt: number;
  ratePerCrossConnectBdt: number;
}): { uCount: number; spaceBdt: number; powerBdt: number; crossConnectBdt: number; totalBdt: number } {
  const uCount = Math.max(1, Math.abs(params.endU - params.startU) + 1);
  const spaceBdt = Math.round(uCount * params.ratePerUBdt);
  const powerBdt = Math.round(params.powerLoadKw * params.ratePerKwBdt);
  const crossConnectBdt = Math.round(params.crossConnectPorts * params.ratePerCrossConnectBdt);
  return {
    uCount,
    spaceBdt,
    powerBdt,
    crossConnectBdt,
    totalBdt: spaceBdt + powerBdt + crossConnectBdt,
  };
}

function createInitialColocationState(): ColocationStorageState {
  const racks: PopRack[] = [
    {
      id: 'rack-1',
      popName: 'Dhaka Mohakhali Core POP-01',
      rackId: 'DHK-MHK-R01',
      totalU: 42,
      maxPowerKw: 10.0,
      createdAt: '2026-01-10',
    },
    {
      id: 'rack-2',
      popName: 'Uttara Sector-7 Aggregation POP',
      rackId: 'DHK-UTR-R02',
      totalU: 42,
      maxPowerKw: 8.0,
      createdAt: '2026-02-01',
    },
    {
      id: 'rack-3',
      popName: 'Chattogram Agrabad POP',
      rackId: 'CTG-AGR-R01',
      totalU: 42,
      maxPowerKw: 12.0,
      createdAt: '2026-02-18',
    },
  ];

  const a1Calc = computeColocationInvoice({
    startU: 35,
    endU: 42,
    powerLoadKw: 1.8,
    crossConnectPorts: 4,
    ratePerUBdt: 3500,
    ratePerKwBdt: 14500,
    ratePerCrossConnectBdt: 2500,
  });
  const a2Calc = computeColocationInvoice({
    startU: 24,
    endU: 29,
    powerLoadKw: 1.4,
    crossConnectPorts: 2,
    ratePerUBdt: 3500,
    ratePerKwBdt: 14500,
    ratePerCrossConnectBdt: 2500,
  });
  const a3Calc = computeColocationInvoice({
    startU: 12,
    endU: 16,
    powerLoadKw: 1.1,
    crossConnectPorts: 3,
    ratePerUBdt: 3200,
    ratePerKwBdt: 14000,
    ratePerCrossConnectBdt: 2000,
  });
  const a4Calc = computeColocationInvoice({
    startU: 30,
    endU: 37,
    powerLoadKw: 2.2,
    crossConnectPorts: 4,
    ratePerUBdt: 3000,
    ratePerKwBdt: 13500,
    ratePerCrossConnectBdt: 2200,
  });

  const assignments: RackColocationAssignment[] = [
    {
      id: 'colo-1',
      rackRecordId: 'rack-1',
      startU: 35,
      endU: 42,
      clientName: 'Cloudflare / Edge CDN Cache Node',
      equipmentNote: '2× 2U Cache Servers + 1U ToR Switch + ODF',
      powerType: 'AC',
      powerLoadKw: 1.8,
      crossConnectPorts: 4,
      ratePerUBdt: 3500,
      ratePerKwBdt: 14500,
      ratePerCrossConnectBdt: 2500,
      monthlyInvoiceBdt: a1Calc.totalBdt,
      createdAt: '2026-01-15',
    },
    {
      id: 'colo-2',
      rackRecordId: 'rack-1',
      startU: 24,
      endU: 29,
      clientName: 'BDIX Peering Partner (Link3 / Amber)',
      equipmentNote: 'Cisco ASR-9006 + DWDM Mux Chassis',
      powerType: '-48V DC',
      powerLoadKw: 1.4,
      crossConnectPorts: 2,
      ratePerUBdt: 3500,
      ratePerKwBdt: 14500,
      ratePerCrossConnectBdt: 2500,
      monthlyInvoiceBdt: a2Calc.totalBdt,
      createdAt: '2026-02-02',
    },
    {
      id: 'colo-3',
      rackRecordId: 'rack-1',
      startU: 12,
      endU: 16,
      clientName: 'bKash Payment Gateway Edge POP',
      equipmentNote: 'HA Firewall Pair + Redundant Core Switch',
      powerType: '-48V DC',
      powerLoadKw: 1.1,
      crossConnectPorts: 3,
      ratePerUBdt: 3200,
      ratePerKwBdt: 14000,
      ratePerCrossConnectBdt: 2000,
      monthlyInvoiceBdt: a3Calc.totalBdt,
      createdAt: '2026-03-04',
    },
    {
      id: 'colo-4',
      rackRecordId: 'rack-2',
      startU: 30,
      endU: 37,
      clientName: 'Regional IIG / Transit Carrier Shelf',
      equipmentNote: 'Juniper MX204 + 100G Optical Amplifier',
      powerType: '-48V DC',
      powerLoadKw: 2.2,
      crossConnectPorts: 4,
      ratePerUBdt: 3000,
      ratePerKwBdt: 13500,
      ratePerCrossConnectBdt: 2200,
      monthlyInvoiceBdt: a4Calc.totalBdt,
      createdAt: '2026-03-10',
    },
  ];

  return { racks, assignments };
}

function loadColocationState(): ColocationStorageState {
  if (typeof window === 'undefined') return createInitialColocationState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialColocationState();
    const parsed = JSON.parse(raw) as ColocationStorageState;
    if (Array.isArray(parsed.racks) && Array.isArray(parsed.assignments) && parsed.racks.length > 0) {
      return parsed;
    }
  } catch {
    // ignore corrupt storage
  }
  return createInitialColocationState();
}

interface PopColocationRackModuleProps {
  popStations?: PopStation[];
  onNotify?: (msg: string) => void;
}

export const PopColocationRackModule: React.FC<PopColocationRackModuleProps> = ({
  popStations = [],
  onNotify,
}) => {
  const [state, setState] = useState<ColocationStorageState>(() => loadColocationState());
  const [selectedRackId, setSelectedRackId] = useState<string>(() => loadColocationState().racks[0]?.id || '');
  const [selectedAssignmentId, setSelectedAssignmentId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [confirmVacateId, setConfirmVacateId] = useState<string | null>(null);

  // Add PoP Rack Modal state
  const [rackModalOpen, setRackModalOpen] = useState(false);
  const [rackPopName, setRackPopName] = useState('');
  const [rackCode, setRackCode] = useState('');
  const [rackTotalU, setRackTotalU] = useState<number>(42);
  const [rackMaxKw, setRackMaxKw] = useState<string>('10.0');
  const [rackError, setRackError] = useState('');

  // Assign / Edit Colocation Modal state
  const [assignModalOpen, setAssignModalOpen] = useState(false);
  const [editingAssignId, setEditingAssignId] = useState<string | null>(null);
  const [assignRackId, setAssignRackId] = useState<string>('');
  const [assignStartU, setAssignStartU] = useState<string>('12');
  const [assignEndU, setAssignEndU] = useState<string>('16');
  const [assignClientName, setAssignClientName] = useState('');
  const [assignEquipmentNote, setAssignEquipmentNote] = useState('');
  const [assignPowerType, setAssignPowerType] = useState<ColocationPowerType>('-48V DC');
  const [assignPowerKw, setAssignPowerKw] = useState<string>('1.2');
  const [assignCrossConnects, setAssignCrossConnects] = useState<string>('2');
  const [assignRatePerU, setAssignRatePerU] = useState<string>('3500');
  const [assignRatePerKw, setAssignRatePerKw] = useState<string>('14500');
  const [assignRatePerXc, setAssignRatePerXc] = useState<string>('2500');
  const [assignError, setAssignError] = useState('');

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota error
    }
  }, [state]);

  const activeRack =
    state.racks.find((r) => r.id === selectedRackId) || state.racks[0] || null;

  useEffect(() => {
    if (!activeRack && state.racks[0]) {
      setSelectedRackId(state.racks[0].id);
    }
  }, [activeRack, state.racks]);

  const activeRackAssignments = useMemo(() => {
    if (!activeRack) return [];
    return state.assignments
      .filter((a) => a.rackRecordId === activeRack.id)
      .sort((a, b) => b.endU - a.endU);
  }, [activeRack, state.assignments]);

  // Map each U (1..totalU) to its occupying assignment on activeRack
  const activeRackSlotLookup = useMemo(() => {
    const map = new Map<number, RackColocationAssignment>();
    activeRackAssignments.forEach((a) => {
      const low = Math.min(a.startU, a.endU);
      const high = Math.max(a.startU, a.endU);
      for (let u = low; u <= high; u++) {
        map.set(u, a);
      }
    });
    return map;
  }, [activeRackAssignments]);

  const activeRackStats = useMemo(() => {
    if (!activeRack) return { usedU: 0, freeU: 0, usedKw: 0, rackMrr: 0 };
    const usedU = activeRackSlotLookup.size;
    const freeU = Math.max(0, activeRack.totalU - usedU);
    const usedKw = Number(
      activeRackAssignments.reduce((s, a) => s + a.powerLoadKw, 0).toFixed(2)
    );
    const rackMrr = activeRackAssignments.reduce((s, a) => s + a.monthlyInvoiceBdt, 0);
    return { usedU, freeU, usedKw, rackMrr };
  }, [activeRack, activeRackSlotLookup, activeRackAssignments]);

  const globalMetrics = useMemo(() => {
    const totalU = state.racks.reduce((s, r) => s + r.totalU, 0);
    const usedU = state.assignments.reduce(
      (s, a) => s + (Math.abs(a.endU - a.startU) + 1),
      0
    );
    const totalPowerKw = Number(
      state.assignments.reduce((s, a) => s + a.powerLoadKw, 0).toFixed(2)
    );
    const totalMrr = state.assignments.reduce((s, a) => s + a.monthlyInvoiceBdt, 0);
    return { totalU, usedU, totalPowerKw, totalMrr };
  }, [state]);

  // Modal live invoice & slot conflict validation
  const modalRack = useMemo(
    () => state.racks.find((r) => r.id === assignRackId) || activeRack,
    [state.racks, assignRackId, activeRack]
  );

  const modalConflict = useMemo(() => {
    if (!modalRack) return null;
    const s = Number(assignStartU);
    const e = Number(assignEndU);
    if (!Number.isInteger(s) || !Number.isInteger(e) || s < 1 || e < 1 || s > modalRack.totalU || e > modalRack.totalU) {
      return `U-slots must be whole numbers between U1 and U${modalRack.totalU}.`;
    }
    const low = Math.min(s, e);
    const high = Math.max(s, e);
    const overlapping = state.assignments.find((a) => {
      if (a.rackRecordId !== modalRack.id || a.id === editingAssignId) return false;
      const aLow = Math.min(a.startU, a.endU);
      const aHigh = Math.max(a.startU, a.endU);
      return low <= aHigh && high >= aLow;
    });
    if (overlapping) {
      return `Conflict: U${overlapping.startU}–U${overlapping.endU} is already occupied by ${overlapping.clientName}.`;
    }
    return null;
  }, [modalRack, assignStartU, assignEndU, state.assignments, editingAssignId]);

  const modalInvoiceBreakdown = useMemo(() => {
    return computeColocationInvoice({
      startU: Number(assignStartU) || 1,
      endU: Number(assignEndU) || 1,
      powerLoadKw: Math.max(0, Number(assignPowerKw) || 0),
      crossConnectPorts: Math.max(0, Number(assignCrossConnects) || 0),
      ratePerUBdt: Math.max(0, Number(assignRatePerU) || 0),
      ratePerKwBdt: Math.max(0, Number(assignRatePerKw) || 0),
      ratePerCrossConnectBdt: Math.max(0, Number(assignRatePerXc) || 0),
    });
  }, [
    assignStartU,
    assignEndU,
    assignPowerKw,
    assignCrossConnects,
    assignRatePerU,
    assignRatePerKw,
    assignRatePerXc,
  ]);

  const openAddRackModal = () => {
    setRackPopName(popStations[0]?.name || '');
    setRackCode(`POP-R0${state.racks.length + 1}`);
    setRackTotalU(42);
    setRackMaxKw('10.0');
    setRackError('');
    setRackModalOpen(true);
  };

  const handleCreateRack = (e: React.FormEvent) => {
    e.preventDefault();
    if (!rackPopName.trim() || !rackCode.trim()) {
      setRackError('PoP Name and Rack ID are required.');
      return;
    }
    const maxKw = Number(rackMaxKw);
    if (!Number.isFinite(maxKw) || maxKw <= 0) {
      setRackError('Enter a valid maximum power capacity (kW).');
      return;
    }
    const newRack: PopRack = {
      id: `rack-${Date.now()}`,
      popName: rackPopName.trim(),
      rackId: rackCode.trim().toUpperCase(),
      totalU: rackTotalU,
      maxPowerKw: Number(maxKw.toFixed(1)),
      createdAt: new Date().toISOString().slice(0, 10),
    };
    setState((prev) => ({ ...prev, racks: [newRack, ...prev.racks] }));
    setSelectedRackId(newRack.id);
    setRackModalOpen(false);
    onNotify?.(`Added ${newRack.totalU}U Rack ${newRack.rackId} at ${newRack.popName}.`);
  };

  const handleDeleteRack = (rackId: string) => {
    const target = state.racks.find((r) => r.id === rackId);
    if (!target) return;
    setState((prev) => ({
      racks: prev.racks.filter((r) => r.id !== rackId),
      assignments: prev.assignments.filter((a) => a.rackRecordId !== rackId),
    }));
    onNotify?.(`Deleted rack ${target.rackId} and cleared its U-slot assignments.`);
  };

  const openAssignModal = (options?: { prefillU?: number; editAssignment?: RackColocationAssignment }) => {
    setAssignError('');
    if (options?.editAssignment) {
      const a = options.editAssignment;
      setEditingAssignId(a.id);
      setAssignRackId(a.rackRecordId);
      setAssignStartU(String(a.startU));
      setAssignEndU(String(a.endU));
      setAssignClientName(a.clientName);
      setAssignEquipmentNote(a.equipmentNote);
      setAssignPowerType(a.powerType);
      setAssignPowerKw(String(a.powerLoadKw));
      setAssignCrossConnects(String(a.crossConnectPorts));
      setAssignRatePerU(String(a.ratePerUBdt));
      setAssignRatePerKw(String(a.ratePerKwBdt));
      setAssignRatePerXc(String(a.ratePerCrossConnectBdt));
    } else {
      const targetRack = activeRack || state.racks[0];
      const baseU = options?.prefillU ?? 1;
      const defaultEnd = Math.min(targetRack?.totalU || 42, baseU + 3);
      setEditingAssignId(null);
      setAssignRackId(targetRack?.id || '');
      setAssignStartU(String(baseU));
      setAssignEndU(String(defaultEnd));
      setAssignClientName('');
      setAssignEquipmentNote('Edge Router + Fiber Patch Panel');
      setAssignPowerType('-48V DC');
      setAssignPowerKw('1.0');
      setAssignCrossConnects('2');
      setAssignRatePerU('3500');
      setAssignRatePerKw('14500');
      setAssignRatePerXc('2500');
    }
    setAssignModalOpen(true);
  };

  const handleSaveAssignment = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modalRack) {
      setAssignError('Create or select a PoP Rack first.');
      return;
    }
    if (modalConflict) {
      setAssignError(modalConflict);
      return;
    }
    if (!assignClientName.trim()) {
      setAssignError('Client Name is required.');
      return;
    }

    const low = Math.min(Number(assignStartU), Number(assignEndU));
    const high = Math.max(Number(assignStartU), Number(assignEndU));
    const calc = computeColocationInvoice({
      startU: low,
      endU: high,
      powerLoadKw: Math.max(0, Number(assignPowerKw) || 0),
      crossConnectPorts: Math.max(0, Number(assignCrossConnects) || 0),
      ratePerUBdt: Math.max(0, Number(assignRatePerU) || 0),
      ratePerKwBdt: Math.max(0, Number(assignRatePerKw) || 0),
      ratePerCrossConnectBdt: Math.max(0, Number(assignRatePerXc) || 0),
    });

    const record: RackColocationAssignment = {
      id: editingAssignId || `colo-${Date.now()}`,
      rackRecordId: modalRack.id,
      startU: low,
      endU: high,
      clientName: assignClientName.trim(),
      equipmentNote: assignEquipmentNote.trim() || 'Colocated Network Hardware',
      powerType: assignPowerType,
      powerLoadKw: Number(Math.max(0, Number(assignPowerKw) || 0).toFixed(2)),
      crossConnectPorts: Math.max(0, Math.round(Number(assignCrossConnects) || 0)),
      ratePerUBdt: Math.max(0, Math.round(Number(assignRatePerU) || 0)),
      ratePerKwBdt: Math.max(0, Math.round(Number(assignRatePerKw) || 0)),
      ratePerCrossConnectBdt: Math.max(0, Math.round(Number(assignRatePerXc) || 0)),
      monthlyInvoiceBdt: calc.totalBdt,
      createdAt: new Date().toISOString().slice(0, 10),
    };

    setState((prev) => ({
      ...prev,
      assignments: editingAssignId
        ? prev.assignments.map((a) => (a.id === editingAssignId ? record : a))
        : [record, ...prev.assignments],
    }));
    setSelectedRackId(modalRack.id);
    setSelectedAssignmentId(record.id);
    setAssignModalOpen(false);
    onNotify?.(
      editingAssignId
        ? `Updated colocation ${record.clientName} (U${low}–U${high} · ৳${calc.totalBdt.toLocaleString()}/mo).`
        : `Assigned U${low}–U${high} on ${modalRack.rackId} to ${record.clientName} (৳${calc.totalBdt.toLocaleString()}/mo).`
    );
  };

  const handleVacateAssignment = (a: RackColocationAssignment) => {
    setState((prev) => ({
      ...prev,
      assignments: prev.assignments.filter((item) => item.id !== a.id),
    }));
    setConfirmVacateId(null);
    if (selectedAssignmentId === a.id) setSelectedAssignmentId(null);
    onNotify?.(`Vacated U${a.startU}–U${a.endU} (${a.clientName}) — slots are now free.`);
  };

  const filteredAssignments = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.assignments.filter((a) => {
      if (!q) return true;
      const rack = state.racks.find((r) => r.id === a.rackRecordId);
      return (
        a.clientName.toLowerCase().includes(q) ||
        a.equipmentNote.toLowerCase().includes(q) ||
        a.powerType.toLowerCase().includes(q) ||
        (rack?.rackId.toLowerCase().includes(q) ?? false) ||
        (rack?.popName.toLowerCase().includes(q) ?? false)
      );
    });
  }, [state.assignments, state.racks, searchQuery]);

  // Build ordered top-to-bottom 42U visual rows (collapsing contiguous occupied ranges into single multi-U chassis blocks)
  const rackVisualRows = useMemo(() => {
    if (!activeRack) return [];
    const rows: Array<
      | { kind: 'vacant'; u: number }
      | { kind: 'occupied'; topU: number; bottomU: number; uCount: number; assignment: RackColocationAssignment }
    > = [];

    let u = activeRack.totalU;
    while (u >= 1) {
      const a = activeRackSlotLookup.get(u);
      if (a) {
        const high = Math.max(a.startU, a.endU);
        const low = Math.min(a.startU, a.endU);
        rows.push({
          kind: 'occupied',
          topU: high,
          bottomU: low,
          uCount: high - low + 1,
          assignment: a,
        });
        u = low - 1;
      } else {
        rows.push({ kind: 'vacant', u });
        u -= 1;
      }
    }
    return rows;
  }, [activeRack, activeRackSlotLookup]);

  const handleExportColocationCsv = () => {
    const hdr =
      'PoPName,RackID,Slots,UCount,ClientName,PowerType,PowerLoad_kW,CrossConnects,RatePerU,RatePerKW,RatePerXC,MonthlyInvoiceBDT\n';
    const rows = state.assignments
      .map((a) => {
        const r = state.racks.find((rk) => rk.id === a.rackRecordId);
        const uCount = Math.abs(a.endU - a.startU) + 1;
        return [
          `"${(r?.popName || '').replace(/"/g, '""')}"`,
          r?.rackId || a.rackRecordId,
          `U${a.startU}-U${a.endU}`,
          uCount,
          `"${a.clientName.replace(/"/g, '""')}"`,
          a.powerType,
          a.powerLoadKw,
          a.crossConnectPorts,
          a.ratePerUBdt,
          a.ratePerKwBdt,
          a.ratePerCrossConnectBdt,
          a.monthlyInvoiceBdt,
        ].join(',');
      })
      .join('\n');
    downloadTextFile('PoP_Colocation_Rack_Invoices.csv', hdr + rows, 'text/csv;charset=utf-8;');
    onNotify?.('Exported PoP Colocation & Rack Rental Invoice CSV.');
  };

  const inspectedAssignment =
    activeRackAssignments.find((a) => a.id === selectedAssignmentId) || activeRackAssignments[0] || null;

  return (
    <div className="space-y-5">
      {/* Header + Primary Actions */}
      <div className="neu-obsidian-frame rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold text-cyan-400">
            <Server className="h-4 w-4" />
            <span>FTTx Infrastructure Leasing · /colocation</span>
          </div>
          <h2 className="mt-1 font-display text-lg font-bold text-slate-100">
            PoP Colocation &amp; 42U Rack Rental Manager
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Visual 42U cabinet elevation map, AC / -48V DC power metering, cross-connect allocation, and automated monthly colocation billing.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openAddRackModal}
            className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:text-white whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5 text-cyan-400" />
            <span>Add PoP Rack</span>
          </button>
          <button
            type="button"
            onClick={() => openAssignModal()}
            disabled={state.racks.length === 0}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-40 whitespace-nowrap cursor-pointer"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Assign Colocation</span>
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        <div className="glass-noc-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Managed PoP Racks</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {state.racks.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            {globalMetrics.usedU}/{globalMetrics.totalU} U-slots occupied
          </div>
        </div>
        <div className="glass-noc-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Active Colocation Tenants</div>
          <div className="mt-1 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {state.assignments.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            CDNs, Banks, IIGs &amp; Partner ISPs
          </div>
        </div>
        <div className="glass-noc-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Total Committed Power</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {globalMetrics.totalPowerKw.toFixed(2)} kW
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            Combined AC 230V &amp; -48V DC loads
          </div>
        </div>
        <div className="glass-noc-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Monthly Colocation MRR</div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            ৳{globalMetrics.totalMrr.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            Space + Power + Cross-Connect invoices
          </div>
        </div>
      </div>

      {/* Interactive 42U Cabinet Slot Map + Side Inspector */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Left: Visual 42U Rack Cabinet Elevation */}
        <div className="lg:col-span-7 neu-obsidian-frame rounded-2xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
            <div className="flex flex-wrap items-center gap-2">
              <label htmlFor="colo-rack-select" className="text-xs font-semibold text-slate-300">
                PoP Rack:
              </label>
              <select
                id="colo-rack-select"
                value={activeRack?.id || ''}
                onChange={(e) => {
                  setSelectedRackId(e.target.value);
                  setSelectedAssignmentId(null);
                }}
                className="rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-1.5 text-xs font-semibold text-slate-100 focus:border-cyan-400 focus:outline-none"
              >
                {state.racks.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.rackId} — {r.popName} ({r.totalU}U)
                  </option>
                ))}
              </select>
              {activeRack && state.racks.length > 1 && (
                <button
                  type="button"
                  onClick={() => handleDeleteRack(activeRack.id)}
                  title="Delete selected rack"
                  className="rounded-lg border border-slate-800 bg-[#080f1f] p-1.5 text-slate-400 hover:border-rose-500/40 hover:text-rose-400 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            {activeRack && (
              <div className="font-mono text-[11px] text-slate-300 tabular-nums">
                Used: <span className="font-bold text-cyan-300">{activeRackStats.usedU}U</span> /{' '}
                {activeRack.totalU}U · Free:{' '}
                <span className="font-bold text-emerald-400">{activeRackStats.freeU}U</span>
              </div>
            )}
          </div>

          {activeRack && (
            <>
              {/* Rack Power & U-Space Utilization Bars */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div className="rounded-xl border border-slate-800 bg-[#080f1f] p-3 space-y-1.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Rack U-Space Occupancy</span>
                    <span className="font-mono font-bold text-cyan-300 tabular-nums">
                      {Math.round((activeRackStats.usedU / activeRack.totalU) * 100)}%
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className="h-full rounded-full bg-cyan-400"
                      style={{ width: `${Math.min(100, (activeRackStats.usedU / activeRack.totalU) * 100)}%` }}
                    />
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#080f1f] p-3 space-y-1.5">
                  <div className="flex justify-between text-[11px]">
                    <span className="text-slate-400">Power Budget Load</span>
                    <span className="font-mono font-bold text-amber-300 tabular-nums">
                      {activeRackStats.usedKw.toFixed(1)} / {activeRack.maxPowerKw.toFixed(1)} kW
                    </span>
                  </div>
                  <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        activeRackStats.usedKw / activeRack.maxPowerKw >= 0.85
                          ? 'bg-rose-500'
                          : 'bg-emerald-400'
                      }`}
                      style={{
                        width: `${Math.min(100, (activeRackStats.usedKw / Math.max(0.1, activeRack.maxPowerKw)) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              </div>

              {/* 42U Cabinet Chassis Rail Map */}
              <div className="rounded-xl border-2 border-slate-700/80 bg-[#060a14] p-2.5 max-h-[540px] overflow-y-auto space-y-1">
                <div className="flex items-center justify-between px-2 pb-1.5 border-b border-slate-800 font-mono text-[10px] text-slate-400">
                  <span>CABINET TOP (U{activeRack.totalU}) · {activeRack.rackId}</span>
                  <span>Click any vacant U to assign · Click block to edit</span>
                </div>

                {rackVisualRows.map((row) => {
                  if (row.kind === 'occupied') {
                    const a = row.assignment;
                    const isSelected = inspectedAssignment?.id === a.id;
                    const isDc = a.powerType === '-48V DC';
                    return (
                      <button
                        key={`occ-${a.id}`}
                        type="button"
                        onClick={() => setSelectedAssignmentId(a.id)}
                        style={{ minHeight: `${Math.max(46, Math.min(120, row.uCount * 22))}px` }}
                        className={`w-full rounded-lg border px-3 py-2 text-left transition-all flex items-center justify-between gap-3 cursor-pointer ${
                          isSelected
                            ? 'border-cyan-400 bg-sky-950/60 ring-1 ring-cyan-400/60'
                            : 'border-sky-500/45 bg-sky-950/35 hover:border-sky-400'
                        }`}
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <div className="font-mono text-[11px] font-bold text-cyan-300 shrink-0 w-16 tabular-nums">
                            U{row.bottomU}–U{row.topU}
                            <div className="text-[9.5px] text-slate-400">{row.uCount}U Slot</div>
                          </div>
                          <div className="min-w-0">
                            <div className="text-xs font-bold text-slate-100 truncate">
                              {a.clientName}
                            </div>
                            <div className="text-[10.5px] text-slate-400 truncate">
                              {a.equipmentNote}
                            </div>
                          </div>
                        </div>

                        <div className="text-right font-mono text-[11px] shrink-0 tabular-nums">
                          <div className={isDc ? 'text-amber-300 font-bold' : 'text-emerald-300 font-bold'}>
                            {a.powerType} · {a.powerLoadKw.toFixed(1)} kW
                          </div>
                          <div className="text-[10px] text-slate-300">
                            {a.crossConnectPorts} XC · ৳{a.monthlyInvoiceBdt.toLocaleString()}/mo
                          </div>
                        </div>
                      </button>
                    );
                  }

                  return (
                    <button
                      key={`vac-${row.u}`}
                      type="button"
                      onClick={() => openAssignModal({ prefillU: row.u })}
                      className="w-full h-6 rounded border border-slate-800/80 bg-[#090f1d] hover:border-emerald-400/60 hover:bg-emerald-950/25 px-3 flex items-center justify-between font-mono text-[10px] text-slate-500 hover:text-emerald-300 transition-colors cursor-pointer"
                    >
                      <span className="tabular-nums font-semibold">U{String(row.u).padStart(2, '0')}</span>
                      <span>Vacant 1U — Click to Assign Colocation</span>
                      <span className="tabular-nums">U{String(row.u).padStart(2, '0')}</span>
                    </button>
                  );
                })}
              </div>
            </>
          )}
        </div>

        {/* Right: Selected Colocation Block Inspector + Rack Invoice Summary */}
        <div className="lg:col-span-5 space-y-5">
          <div className="neu-obsidian-frame rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800/80 pb-3">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-100">
                  Selected Rack Tenant &amp; Invoice Breakdown
                </h3>
                <p className="text-xs text-slate-400">
                  Inspect power type, cross-connects, and line-item monthly billing.
                </p>
              </div>
              {inspectedAssignment && (
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => openAssignModal({ editAssignment: inspectedAssignment })}
                    className="glass-sheet-export-btn !text-[11px] text-cyan-200 cursor-pointer"
                  >
                    Edit
                  </button>
                  <button
                    type="button"
                    onClick={() => handleVacateAssignment(inspectedAssignment)}
                    className="glass-sheet-export-btn !text-[11px] text-rose-300 cursor-pointer"
                  >
                    Vacate
                  </button>
                </div>
              )}
            </div>

            {inspectedAssignment ? (
              (() => {
                const inv = computeColocationInvoice({
                  startU: inspectedAssignment.startU,
                  endU: inspectedAssignment.endU,
                  powerLoadKw: inspectedAssignment.powerLoadKw,
                  crossConnectPorts: inspectedAssignment.crossConnectPorts,
                  ratePerUBdt: inspectedAssignment.ratePerUBdt,
                  ratePerKwBdt: inspectedAssignment.ratePerKwBdt,
                  ratePerCrossConnectBdt: inspectedAssignment.ratePerCrossConnectBdt,
                });
                return (
                  <div className="space-y-3.5">
                    <div>
                      <div className="font-mono text-xs font-bold text-cyan-300">
                        Slots U{inspectedAssignment.startU}–U{inspectedAssignment.endU} ({inv.uCount}U)
                      </div>
                      <h4 className="mt-0.5 font-display text-base font-bold text-slate-100">
                        {inspectedAssignment.clientName}
                      </h4>
                      <p className="text-xs text-slate-400">{inspectedAssignment.equipmentNote}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-2.5 font-mono text-xs tabular-nums">
                      <div className="glass-noc-card rounded-xl p-3">
                        <div className="text-[10.5px] text-slate-400">Power Feed &amp; Load</div>
                        <div className="mt-1 font-bold text-amber-300 flex items-center gap-1">
                          <Zap className="h-3.5 w-3.5" />
                          <span>
                            {inspectedAssignment.powerType} · {inspectedAssignment.powerLoadKw.toFixed(2)} kW
                          </span>
                        </div>
                      </div>
                      <div className="glass-noc-card rounded-xl p-3">
                        <div className="text-[10.5px] text-slate-400">Cross-Connect Ports</div>
                        <div className="mt-1 font-bold text-cyan-300">
                          {inspectedAssignment.crossConnectPorts} Fiber Ports
                        </div>
                      </div>
                    </div>

                    <div className="rounded-xl border border-slate-800 bg-[#080f1f] p-3.5 space-y-2 font-mono text-xs tabular-nums">
                      <div className="flex justify-between text-slate-300">
                        <span>
                          Rack Space ({inv.uCount}U × ৳{inspectedAssignment.ratePerUBdt.toLocaleString()})
                        </span>
                        <span className="font-semibold text-slate-100">৳{inv.spaceBdt.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-slate-300">
                        <span>
                          Power ({inspectedAssignment.powerLoadKw} kW × ৳
                          {inspectedAssignment.ratePerKwBdt.toLocaleString()})
                        </span>
                        <span className="font-semibold text-slate-100">৳{inv.powerBdt.toLocaleString()}</span>
                      </div>
                      <div className="flex justify-between text-slate-300">
                        <span>
                          Cross-Connects ({inspectedAssignment.crossConnectPorts} × ৳
                          {inspectedAssignment.ratePerCrossConnectBdt.toLocaleString()})
                        </span>
                        <span className="font-semibold text-slate-100">
                          ৳{inv.crossConnectBdt.toLocaleString()}
                        </span>
                      </div>
                      <div className="flex justify-between border-t border-slate-700 pt-2 text-sm font-bold text-amber-300">
                        <span>Monthly Colocation Invoice</span>
                        <span>৳{inv.totalBdt.toLocaleString()}</span>
                      </div>
                    </div>
                  </div>
                );
              })()
            ) : (
              <div className="py-10 text-center text-xs text-slate-400">
                No tenants assigned on this rack yet. Click any vacant U-slot on the cabinet map or click “Assign Colocation”.
              </div>
            )}
          </div>

          {activeRack && (
            <div className="glass-noc-card rounded-2xl p-4 space-y-2">
              <div className="text-xs font-semibold text-slate-300">
                Rack Revenue Summary — {activeRack.rackId}
              </div>
              <div className="font-mono text-2xl font-bold text-emerald-400 tabular-nums">
                ৳{activeRackStats.rackMrr.toLocaleString()}{' '}
                <span className="text-xs font-normal text-slate-400">/ month</span>
              </div>
              <div className="text-[11px] text-slate-400">
                {activeRack.popName} · {activeRackAssignments.length} tenant block(s) active
              </div>
            </div>
          )}
        </div>
      </div>

      {/* All Colocation Assignments Billing Table */}
      <div className="neu-obsidian-frame rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-100">
              All PoP Colocation &amp; Rack Billing Ledger ({filteredAssignments.length})
            </h3>
            <p className="text-xs text-slate-400">
              Full CRUD registry across all PoP cabinets with live monthly invoice totals.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search client, PoP, rack ID..."
                className="w-56 rounded-lg border border-slate-700 bg-[#080f1f] pl-8 pr-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleExportColocationCsv}
              className="glass-sheet-export-btn inline-flex items-center gap-1.5 !text-xs text-cyan-200 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export CSV</span>
            </button>
          </div>
        </div>

        <div className="glass-sheet-frame overflow-x-auto">
          <table className="glass-sheet-table min-w-[900px]">
            <thead>
              <tr>
                <th>Client &amp; Equipment</th>
                <th>PoP &amp; Rack ID</th>
                <th>U-Slots</th>
                <th>Power Feed</th>
                <th className="text-right">Load (kW)</th>
                <th className="text-right">Cross-Connects</th>
                <th className="text-right">Monthly Invoice</th>
                <th className="text-center">Actions</th>
              </tr>
            </thead>
            <tbody>
              {filteredAssignments.map((a) => {
                const rack = state.racks.find((r) => r.id === a.rackRecordId);
                const uCount = Math.abs(a.endU - a.startU) + 1;
                return (
                  <tr key={a.id}>
                    <td>
                      <div className="font-semibold text-slate-100">{a.clientName}</div>
                      <div className="text-[11px] text-slate-400">{a.equipmentNote}</div>
                    </td>
                    <td>
                      <div className="font-mono text-xs font-bold text-cyan-300">
                        {rack?.rackId || a.rackRecordId}
                      </div>
                      <div className="text-[11px] text-slate-400">{rack?.popName || 'PoP'}</div>
                    </td>
                    <td className="font-mono text-xs font-bold text-slate-100 tabular-nums">
                      U{a.startU}–U{a.endU} ({uCount}U)
                    </td>
                    <td
                      className={`font-mono text-xs font-semibold ${
                        a.powerType === '-48V DC' ? 'text-amber-300' : 'text-emerald-400'
                      }`}
                    >
                      {a.powerType}
                    </td>
                    <td className="text-right font-mono tabular-nums text-slate-200">
                      {a.powerLoadKw.toFixed(2)} kW
                    </td>
                    <td className="text-right font-mono tabular-nums text-cyan-200">
                      {a.crossConnectPorts} ports
                    </td>
                    <td className="text-right font-mono font-bold tabular-nums text-amber-300">
                      ৳{a.monthlyInvoiceBdt.toLocaleString()}
                    </td>
                    <td>
                      <div className="flex items-center justify-center gap-1">
                        <button
                          type="button"
                          onClick={() => openAssignModal({ editAssignment: a })}
                          title="Edit Assignment"
                          className="rounded border border-slate-700 bg-[#080f1f] p-1.5 text-cyan-300 hover:border-cyan-400 cursor-pointer"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        {confirmVacateId === a.id ? (
                          <button
                            type="button"
                            onClick={() => handleVacateAssignment(a)}
                            className="rounded bg-rose-600 px-2 py-1 text-[10.5px] font-bold text-white hover:bg-rose-500 cursor-pointer"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmVacateId(a.id)}
                            title="Vacate U-Slots"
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
              {filteredAssignments.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-xs text-slate-400">
                    No colocation rack assignments found. Click “Assign Colocation” to allocate U-slots.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* =================================================================== */}
      {/* MODAL 1: + ADD POP RACK                                             */}
      {/* =================================================================== */}
      {rackModalOpen && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Add PoP Rack"
          onClick={(e) => {
            if (e.target === e.currentTarget) setRackModalOpen(false);
          }}
        >
          <form
            onSubmit={handleCreateRack}
            className="neu-obsidian-canvas w-full max-w-md rounded-2xl border border-cyan-400/30 p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-100">Add PoP Rack</h3>
                <p className="text-xs text-slate-400">
                  Register a new server/telecom cabinet inside any PoP facility.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setRackModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {rackError && (
              <div className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{rackError}</span>
              </div>
            )}

            <div className="space-y-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-300 mb-1">PoP Name</label>
                <input
                  type="text"
                  list="pop-station-suggestions"
                  required
                  value={rackPopName}
                  onChange={(e) => setRackPopName(e.target.value)}
                  placeholder="e.g. Dhaka Mohakhali Core POP-01"
                  className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 text-slate-100 focus:border-cyan-400 focus:outline-none"
                />
                <datalist id="pop-station-suggestions">
                  {popStations.map((p) => (
                    <option key={p.id} value={p.name} />
                  ))}
                </datalist>
              </div>

              <div>
                <label className="block font-semibold text-slate-300 mb-1">Rack ID</label>
                <input
                  type="text"
                  required
                  value={rackCode}
                  onChange={(e) => setRackCode(e.target.value)}
                  placeholder="e.g. DHK-MHK-R04"
                  className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 font-mono text-slate-100 focus:border-cyan-400 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Total U-Height</label>
                  <select
                    value={rackTotalU}
                    onChange={(e) => setRackTotalU(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 font-mono text-slate-100"
                  >
                    <option value={24}>24U Half Rack</option>
                    <option value={42}>42U Standard (Default)</option>
                    <option value={45}>45U Carrier Rack</option>
                    <option value={47}>47U Tall Cabinet</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Max Power Feed (kW)</label>
                  <input
                    type="number"
                    step="0.5"
                    min="1"
                    required
                    value={rackMaxKw}
                    onChange={(e) => setRackMaxKw(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 font-mono text-slate-100"
                  />
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => setRackModalOpen(false)}
                className="glass-sheet-export-btn !px-4 !py-2 !text-xs text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 cursor-pointer"
              >
                Save PoP Rack
              </button>
            </div>
          </form>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 2: + ASSIGN COLOCATION (MANUAL FORM + AUTO INVOICE)           */}
      {/* =================================================================== */}
      {assignModalOpen && (
        <div
          className="fixed inset-0 z-[75] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-label="Assign Colocation"
          onClick={(e) => {
            if (e.target === e.currentTarget) setAssignModalOpen(false);
          }}
        >
          <form
            onSubmit={handleSaveAssignment}
            className="neu-obsidian-canvas w-full max-w-2xl max-h-[90vh] overflow-y-auto rounded-2xl border border-cyan-400/30 p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-display text-base font-bold text-slate-100">
                  {editingAssignId ? 'Edit Colocation Rack Assignment' : 'Assign PoP Colocation U-Slots'}
                </h3>
                <p className="text-xs text-slate-400">
                  Allocate contiguous rack U-slots, AC / -48V DC power load, and cross-connects with live monthly invoice computation.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {(assignError || modalConflict) && (
              <div className="flex items-center gap-2 rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>{assignError || modalConflict}</span>
              </div>
            )}

            <div className="space-y-3.5 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">PoP Rack Cabinet</label>
                  <select
                    value={assignRackId}
                    onChange={(e) => setAssignRackId(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 text-slate-100"
                  >
                    {state.racks.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.rackId} — {r.popName} ({r.totalU}U)
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Client Name</label>
                  <input
                    type="text"
                    required
                    value={assignClientName}
                    onChange={(e) => setAssignClientName(e.target.value)}
                    placeholder="e.g. Akamai Edge / Dutch-Bangla Bank DC"
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Start U-Slot</label>
                  <input
                    type="number"
                    min={1}
                    max={modalRack?.totalU || 42}
                    required
                    value={assignStartU}
                    onChange={(e) => setAssignStartU(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">End U-Slot</label>
                  <input
                    type="number"
                    min={1}
                    max={modalRack?.totalU || 42}
                    required
                    value={assignEndU}
                    onChange={(e) => setAssignEndU(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Power Type</label>
                  <select
                    value={assignPowerType}
                    onChange={(e) => setAssignPowerType(e.target.value as ColocationPowerType)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 font-mono text-slate-100"
                  >
                    <option value="-48V DC">-48V DC (Rectifier)</option>
                    <option value="AC">AC (230V UPS/Gen)</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Power Load (kW)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.1"
                    required
                    value={assignPowerKw}
                    onChange={(e) => setAssignPowerKw(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 font-mono text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Equipment Description</label>
                  <input
                    type="text"
                    value={assignEquipmentNote}
                    onChange={(e) => setAssignEquipmentNote(e.target.value)}
                    placeholder="e.g. Juniper MX204 + Patch Panel"
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Cross-Connect Port Count</label>
                  <input
                    type="number"
                    min={0}
                    step={1}
                    required
                    value={assignCrossConnects}
                    onChange={(e) => setAssignCrossConnects(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 font-mono text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Monthly Rate / U (BDT)</label>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={assignRatePerU}
                    onChange={(e) => setAssignRatePerU(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Monthly Rate / kW (BDT)</label>
                  <input
                    type="number"
                    min={0}
                    step={500}
                    value={assignRatePerKw}
                    onChange={(e) => setAssignRatePerKw(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 font-mono text-slate-100"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-slate-300 mb-1">Rate / Cross-Connect (BDT)</label>
                  <input
                    type="number"
                    min={0}
                    step={100}
                    value={assignRatePerXc}
                    onChange={(e) => setAssignRatePerXc(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 font-mono text-slate-100"
                  />
                </div>
              </div>

              {/* Live Auto-Calculated Colocation Monthly Invoice */}
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/25 p-3.5 space-y-1.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                    <CheckCircle2 className="h-4 w-4 shrink-0" />
                    <span>Auto-Calculated Total Monthly Colocation Invoice</span>
                  </span>
                  <span className="font-mono text-xl font-bold text-amber-300 tabular-nums">
                    ৳{modalInvoiceBreakdown.totalBdt.toLocaleString()} / mo
                  </span>
                </div>
                <div className="font-mono text-[11px] text-slate-300 flex flex-wrap gap-x-4 gap-y-1 tabular-nums">
                  <span>Space ({modalInvoiceBreakdown.uCount}U): ৳{modalInvoiceBreakdown.spaceBdt.toLocaleString()}</span>
                  <span>Power ({assignPowerKw || 0}kW): ৳{modalInvoiceBreakdown.powerBdt.toLocaleString()}</span>
                  <span>Cross-Connects ({assignCrossConnects || 0}): ৳{modalInvoiceBreakdown.crossConnectBdt.toLocaleString()}</span>
                </div>
              </div>
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-800 pt-3">
              <button
                type="button"
                onClick={() => setAssignModalOpen(false)}
                className="glass-sheet-export-btn !px-4 !py-2 !text-xs text-slate-300 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={Boolean(modalConflict)}
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-40 cursor-pointer"
              >
                {editingAssignId ? 'Update Colocation' : 'Confirm Colocation Assignment'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

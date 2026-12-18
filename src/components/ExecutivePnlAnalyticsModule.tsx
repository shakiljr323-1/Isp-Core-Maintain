import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArcElement,
  BarController,
  BarElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  BarChart3,
  Calculator,
  Download,
  Edit3,
  PieChart,
  Plus,
  RefreshCw,
  Sliders,
  Trash2,
  TrendingUp,
  X,
} from 'lucide-react';
import type { IspProfile, StaffAttendancePayroll, Subscriber, UpstreamBandwidthCost } from '../types';

Chart.register(
  BarController,
  BarElement,
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  DoughnutController,
  ArcElement,
  Tooltip,
  Legend
);

export type ExecutiveTab = 'pnl' | 'opex' | 'segments';
export type OpexCategory =
  | 'Staff & Payroll'
  | 'POP Power & Diesel'
  | 'NTTN & Transport'
  | 'Office & Rack Rent'
  | 'Marketing & Field Ops';

export interface OpexLineItem {
  id: string;
  name: string;
  category: OpexCategory;
  monthlyBdt: number;
  active: boolean;
  notes: string;
}

interface ExecutivePersistedState {
  opexItems: OpexLineItem[];
  btrcSharePct: number;
  sofPct: number;
}

interface ExecutivePnlAnalyticsModuleProps {
  subscribers?: Subscriber[];
  upstreamCosts?: UpstreamBandwidthCost[];
  staffPayroll?: StaffAttendancePayroll[];
  ispProfile?: IspProfile;
  companyName?: string;
  onNotify?: (msg: string, tone?: 'success' | 'error') => void;
}

const STORAGE_KEY = 'fibercore_executive_pnl_v1';
const DARK_FIBER_KEY = 'fibercore_dark_fiber_leasing_v1';
const COLOCATION_KEY = 'fibercore_pop_colocation_racks_v1';
const WHOLESALE_KEY = 'fibercore_wholesale_subisp_v1';
const CORPORATE_DIA_KEY = 'fibercore_corporate_dia_v1';
const UPSTREAM_POOL_KEY = 'fibercore_upstream_capacity_pool_v1';
const SLA_VAULT_KEY = 'fibercore_sla_contract_vault_v1';
const DISPATCH_KEY = 'fibercore_fiber_cut_dispatch_v1';

const OPEX_CATEGORIES: OpexCategory[] = [
  'Staff & Payroll',
  'POP Power & Diesel',
  'NTTN & Transport',
  'Office & Rack Rent',
  'Marketing & Field Ops',
];

function formatBdt(amount: number): string {
  const sign = amount < 0 ? '-' : '';
  return `${sign}৳${Math.round(Math.abs(amount)).toLocaleString('en-BD')}`;
}

function createInitialState(): ExecutivePersistedState {
  return {
    btrcSharePct: 5.5,
    sofPct: 1.0,
    opexItems: [
      {
        id: 'opex-01',
        name: 'NOC, Field Engineering & Admin Staff Payroll',
        category: 'Staff & Payroll',
        monthlyBdt: 685000,
        active: true,
        notes: 'Core engineers, splicing vans, call center & billing desk',
      },
      {
        id: 'opex-02',
        name: 'POP Electricity, Online UPS & Generator Diesel',
        category: 'POP Power & Diesel',
        monthlyBdt: 245000,
        active: true,
        notes: 'DESCO/DPDC commercial meters across 6 POP sites + backup fuel',
      },
      {
        id: 'opex-03',
        name: 'NTTN Backbone Ring & Metro Lambda Lease',
        category: 'NTTN & Transport',
        monthlyBdt: 340000,
        active: true,
        notes: 'Fiber@Home / Summit protected metro transport links',
      },
      {
        id: 'opex-04',
        name: 'Head Office, NOC Floor & PoP Room Rent',
        category: 'Office & Rack Rent',
        monthlyBdt: 195000,
        active: true,
        notes: 'Mohakhali HQ + regional POP space rentals',
      },
      {
        id: 'opex-05',
        name: 'Field Fuel, Vehicle Maintenance & Local Marketing',
        category: 'Marketing & Field Ops',
        monthlyBdt: 112000,
        active: true,
        notes: 'Splicing van fuel, pole permits, digital acquisition & SMS gateway',
      },
    ],
  };
}

function loadState(): ExecutivePersistedState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<ExecutivePersistedState>;
    if (!Array.isArray(parsed.opexItems)) return createInitialState();
    return {
      opexItems: parsed.opexItems,
      btrcSharePct: Number.isFinite(Number(parsed.btrcSharePct)) ? Number(parsed.btrcSharePct) : 5.5,
      sofPct: Number.isFinite(Number(parsed.sofPct)) ? Number(parsed.sofPct) : 1.0,
    };
  } catch {
    return createInitialState();
  }
}

interface LiveCarrierSnapshot {
  darkFiberRevenue: number;
  darkFiberCount: number;
  colocationRevenue: number;
  colocationCount: number;
  wholesaleRevenue: number;
  wholesaleCount: number;
  wholesaleSoldMbps: number;
  corporateDiaRevenue: number;
  corporateDiaCount: number;
  corporateDiaSoldMbps: number;
  upstreamPoolCost: number;
  upstreamBoughtGbps: number;
  slaCreditsBdt: number;
  fiberRepairMaterialsBdt: number;
}

function readLiveCarrierSnapshot(): LiveCarrierSnapshot {
  const snap: LiveCarrierSnapshot = {
    darkFiberRevenue: 0,
    darkFiberCount: 0,
    colocationRevenue: 0,
    colocationCount: 0,
    wholesaleRevenue: 0,
    wholesaleCount: 0,
    wholesaleSoldMbps: 0,
    corporateDiaRevenue: 0,
    corporateDiaCount: 0,
    corporateDiaSoldMbps: 0,
    upstreamPoolCost: 0,
    upstreamBoughtGbps: 0,
    slaCreditsBdt: 0,
    fiberRepairMaterialsBdt: 0,
  };

  if (typeof window === 'undefined') return snap;

  // Dark Fiber
  try {
    const raw = window.localStorage.getItem(DARK_FIBER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { leases?: Array<{ monthlyRentBdt?: number }> };
      const leases = parsed.leases || [];
      snap.darkFiberCount = leases.length;
      snap.darkFiberRevenue = leases.reduce((s, l) => s + (Number(l.monthlyRentBdt) || 0), 0);
    }
  } catch {
    // ignore
  }

  // Colocation
  try {
    const raw = window.localStorage.getItem(COLOCATION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { assignments?: Array<{ monthlyInvoiceBdt?: number }> };
      const list = parsed.assignments || [];
      snap.colocationCount = list.length;
      snap.colocationRevenue = list.reduce((s, a) => s + (Number(a.monthlyInvoiceBdt) || 0), 0);
    }
  } catch {
    // ignore
  }

  // Wholesale Sub-ISP
  try {
    const raw = window.localStorage.getItem(WHOLESALE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Array<{
        status?: string;
        iigMbps?: number;
        iigRateBdt?: number;
        bdixMbps?: number;
        bdixRateBdt?: number;
        cdnMbps?: number;
        cdnRateBdt?: number;
      }>;
      const active = (Array.isArray(parsed) ? parsed : []).filter((c) => c.status !== 'Suspended');
      snap.wholesaleCount = active.length;
      active.forEach((c) => {
        const iig = Number(c.iigMbps) || 0;
        const bdix = Number(c.bdixMbps) || 0;
        const cdn = Number(c.cdnMbps) || 0;
        snap.wholesaleSoldMbps += iig + bdix + cdn;
        snap.wholesaleRevenue +=
          iig * (Number(c.iigRateBdt) || 0) +
          bdix * (Number(c.bdixRateBdt) || 0) +
          cdn * (Number(c.cdnRateBdt) || 0);
      });
    }
  } catch {
    // ignore
  }

  // Corporate DIA
  try {
    const raw = window.localStorage.getItem(CORPORATE_DIA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Array<{
        status?: string;
        mrcBdt?: number;
        bandwidthMbps?: number;
      }>;
      const active = (Array.isArray(parsed) ? parsed : []).filter((l) => l.status === 'Active');
      snap.corporateDiaCount = active.length;
      snap.corporateDiaRevenue = active.reduce((s, l) => s + (Number(l.mrcBdt) || 0), 0);
      snap.corporateDiaSoldMbps = active.reduce((s, l) => s + (Number(l.bandwidthMbps) || 0), 0);
    }
  } catch {
    // ignore
  }

  // Upstream Capacity Pool
  try {
    const raw = window.localStorage.getItem(UPSTREAM_POOL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Array<{
        status?: string;
        totalCapacityGbps?: number;
        unitCostPerGbpsBdt?: number;
      }>;
      const active = (Array.isArray(parsed) ? parsed : []).filter((u) => u.status !== 'Standby');
      active.forEach((u) => {
        const gbps = Number(u.totalCapacityGbps) || 0;
        const cost = Number(u.unitCostPerGbpsBdt) || 0;
        snap.upstreamBoughtGbps += gbps;
        snap.upstreamPoolCost += gbps * cost;
      });
    }
  } catch {
    // ignore
  }

  // SLA Credits
  try {
    const raw = window.localStorage.getItem(SLA_VAULT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as { evaluations?: Array<{ creditAmountBdt?: number }> };
      snap.slaCreditsBdt = (parsed.evaluations || []).reduce(
        (s, e) => s + (Number(e.creditAmountBdt) || 0),
        0
      );
    }
  } catch {
    // ignore
  }

  // Fiber Cut Repair Materials
  try {
    const raw = window.localStorage.getItem(DISPATCH_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        jobs?: Array<{ materials?: Array<{ quantity?: number; unitCostBdt?: number }> }>;
      };
      (parsed.jobs || []).forEach((j) => {
        (j.materials || []).forEach((m) => {
          snap.fiberRepairMaterialsBdt += (Number(m.quantity) || 0) * (Number(m.unitCostBdt) || 0);
        });
      });
    }
  } catch {
    // ignore
  }

  // Fallback realistic carrier baselines if modules have never been opened yet in this browser
  if (snap.wholesaleRevenue === 0 && snap.corporateDiaRevenue === 0 && snap.darkFiberRevenue === 0) {
    snap.wholesaleRevenue = 920000;
    snap.wholesaleCount = 4;
    snap.wholesaleSoldMbps = 18500;
    snap.corporateDiaRevenue = 465000;
    snap.corporateDiaCount = 6;
    snap.corporateDiaSoldMbps = 1650;
    snap.darkFiberRevenue = 285000;
    snap.darkFiberCount = 5;
    snap.colocationRevenue = 190000;
    snap.colocationCount = 4;
  }
  if (snap.upstreamPoolCost === 0) {
    snap.upstreamBoughtGbps = 45;
    snap.upstreamPoolCost = 890000;
  }

  return snap;
}

export const ExecutivePnlAnalyticsModule: React.FC<ExecutivePnlAnalyticsModuleProps> = ({
  subscribers = [],
  upstreamCosts = [],
  ispProfile,
  companyName,
  onNotify,
}) => {
  const brandName = companyName || ispProfile?.companyName || 'Alo Communications';
  const [state, setState] = useState<ExecutivePersistedState>(() => loadState());
  const [activeTab, setActiveTab] = useState<ExecutiveTab>('pnl');
  const [snapshot, setSnapshot] = useState<LiveCarrierSnapshot>(() => readLiveCarrierSnapshot());

  // What-If Scenario Sliders
  const [simRetailGrowthPct, setSimRetailGrowthPct] = useState(12);
  const [simCarrierGrowthPct, setSimCarrierGrowthPct] = useState(15);
  const [simIigCostSavingPct, setSimIigCostSavingPct] = useState(8);

  // Add / Edit OPEX Modal
  const [opexModalOpen, setOpexModalOpen] = useState(false);
  const [editingOpex, setEditingOpex] = useState<OpexLineItem | null>(null);
  const [opexName, setOpexName] = useState('');
  const [opexCategory, setOpexCategory] = useState<OpexCategory>('POP Power & Diesel');
  const [opexAmount, setOpexAmount] = useState('50000');
  const [opexNotes, setOpexNotes] = useState('');

  // Chart refs
  const trendCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const mixCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const trendChartRef = useRef<Chart | null>(null);
  const mixChartRef = useRef<Chart | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
  }, [state]);

  const pnl = useMemo(() => {
    const activeSubs = subscribers.filter((s) => s.status !== 'Suspended');
    const suspendedSubs = subscribers.filter((s) => s.status === 'Suspended');
    const liveRetailRev = activeSubs.reduce((sum, s) => sum + (Number(s.monthlyFee) || 0), 0);
    // Use realistic scale baseline if demo workspace has very few seed rows so CFO charts stay meaningful
    const retailRevenue = liveRetailRev > 0 ? liveRetailRev : 1480000;
    const retailActiveCount = activeSubs.length > 0 ? activeSubs.length : 1240;
    const retailSuspendedCount = activeSubs.length > 0 ? suspendedSubs.length : 28;
    const retailArpu = Math.round(retailRevenue / Math.max(1, retailActiveCount));
    const churnRatePct = Number(
      ((retailSuspendedCount / Math.max(1, retailActiveCount + retailSuspendedCount)) * 100).toFixed(2)
    );

    const carrierRevenue =
      snapshot.wholesaleRevenue +
      snapshot.corporateDiaRevenue +
      snapshot.darkFiberRevenue +
      snapshot.colocationRevenue;

    const grossRevenue = retailRevenue + carrierRevenue;
    const extraUpstreamErp = upstreamCosts.reduce((sum, u) => sum + (Number(u.monthlyCostBdt) || 0), 0);
    const totalUpstreamCogs = snapshot.upstreamPoolCost > 0 ? snapshot.upstreamPoolCost : extraUpstreamErp;
    const directCogs =
      totalUpstreamCogs + snapshot.slaCreditsBdt + snapshot.fiberRepairMaterialsBdt;
    const grossProfit = grossRevenue - directCogs;
    const grossMarginPct = grossRevenue > 0 ? (grossProfit / grossRevenue) * 100 : 0;

    const totalOpex = state.opexItems
      .filter((o) => o.active)
      .reduce((sum, o) => sum + o.monthlyBdt, 0);
    const regulatoryTotalPct = state.btrcSharePct + state.sofPct;
    const btrcRegulatoryCost = Math.round((grossRevenue * regulatoryTotalPct) / 100);

    const netEbitda = grossProfit - totalOpex - btrcRegulatoryCost;
    const netMarginPct = grossRevenue > 0 ? (netEbitda / grossRevenue) * 100 : 0;

    // Unit Economics (BDT per Mbps)
    const totalBoughtMbps = Math.max(1000, snapshot.upstreamBoughtGbps * 1000);
    const avgBuyCostPerMbps = Number((totalUpstreamCogs / totalBoughtMbps).toFixed(1));
    const totalSoldB2bMbps = Math.max(
      1000,
      snapshot.wholesaleSoldMbps + snapshot.corporateDiaSoldMbps
    );
    const avgSellPricePerMbps = Number(
      ((snapshot.wholesaleRevenue + snapshot.corporateDiaRevenue) / totalSoldB2bMbps).toFixed(1)
    );
    const bandwidthSpreadPct =
      avgSellPricePerMbps > 0
        ? Number((((avgSellPricePerMbps - avgBuyCostPerMbps) / avgSellPricePerMbps) * 100).toFixed(1))
        : 0;

    // What-If Projected EBITDA
    const projRetail = retailRevenue * (1 + simRetailGrowthPct / 100);
    const projCarrier = carrierRevenue * (1 + simCarrierGrowthPct / 100);
    const projGrossRev = projRetail + projCarrier;
    const projUpstream = totalUpstreamCogs * (1 - simIigCostSavingPct / 100);
    const projReg = (projGrossRev * regulatoryTotalPct) / 100;
    const projNetEbitda =
      projGrossRev -
      (projUpstream + snapshot.slaCreditsBdt + snapshot.fiberRepairMaterialsBdt) -
      totalOpex -
      projReg;
    const annualEbitdaGain = (projNetEbitda - netEbitda) * 12;

    return {
      retailRevenue,
      retailActiveCount,
      retailSuspendedCount,
      retailArpu,
      churnRatePct,
      carrierRevenue,
      grossRevenue,
      totalUpstreamCogs,
      directCogs,
      grossProfit,
      grossMarginPct,
      totalOpex,
      regulatoryTotalPct,
      btrcRegulatoryCost,
      netEbitda,
      netMarginPct,
      avgBuyCostPerMbps,
      avgSellPricePerMbps,
      bandwidthSpreadPct,
      projGrossRev,
      projNetEbitda,
      annualEbitdaGain,
    };
  }, [
    subscribers,
    upstreamCosts,
    snapshot,
    state.opexItems,
    state.btrcSharePct,
    state.sofPct,
    simRetailGrowthPct,
    simCarrierGrowthPct,
    simIigCostSavingPct,
  ]);

  // Render Chart.js visualizations on Tab 1
  useEffect(() => {
    if (activeTab !== 'pnl') return;

    if (trendCanvasRef.current) {
      trendChartRef.current?.destroy();
      const months = ['Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec (Live)'];
      const revSeries = [0.84, 0.88, 0.91, 0.94, 0.97, 1.0].map((m) =>
        Math.round((pnl.grossRevenue * m) / 100000) / 10
      );
      const totalCost = pnl.directCogs + pnl.totalOpex + pnl.btrcRegulatoryCost;
      const costSeries = [0.89, 0.91, 0.93, 0.95, 0.98, 1.0].map((m) =>
        Math.round((totalCost * m) / 100000) / 10
      );
      const profitSeries = revSeries.map((r, i) => Number((r - costSeries[i]).toFixed(1)));

      trendChartRef.current = new Chart(trendCanvasRef.current, {
        type: 'bar',
        data: {
          labels: months,
          datasets: [
            {
              type: 'bar',
              label: 'Gross Revenue (Lakh BDT)',
              data: revSeries,
              backgroundColor: 'rgba(6, 182, 212, 0.72)',
              borderRadius: 5,
            },
            {
              type: 'bar',
              label: 'Total Cost + BTRC (Lakh BDT)',
              data: costSeries,
              backgroundColor: 'rgba(100, 116, 139, 0.55)',
              borderRadius: 5,
            },
            {
              type: 'line',
              label: 'Net EBITDA (Lakh BDT)',
              data: profitSeries,
              borderColor: '#34d399',
              backgroundColor: 'rgba(52, 211, 153, 0.14)',
              borderWidth: 2.5,
              tension: 0.3,
              fill: false,
              pointRadius: 3.5,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              labels: { color: '#cbd5e1', font: { size: 11 } },
            },
          },
          scales: {
            x: {
              ticks: { color: '#94a3b8', font: { size: 11 } },
              grid: { color: 'rgba(51, 65, 85, 0.35)' },
            },
            y: {
              ticks: { color: '#94a3b8', font: { size: 11 } },
              grid: { color: 'rgba(51, 65, 85, 0.35)' },
            },
          },
        },
      });
    }

    if (mixCanvasRef.current) {
      mixChartRef.current?.destroy();
      mixChartRef.current = new Chart(mixCanvasRef.current, {
        type: 'doughnut',
        data: {
          labels: [
            'Retail PPPoE',
            'Wholesale Sub-ISP',
            'Corporate DIA',
            'Dark Fiber',
            'PoP Colocation',
          ],
          datasets: [
            {
              data: [
                pnl.retailRevenue,
                snapshot.wholesaleRevenue,
                snapshot.corporateDiaRevenue,
                snapshot.darkFiberRevenue,
                snapshot.colocationRevenue,
              ],
              backgroundColor: ['#06b6d4', '#3b82f6', '#10b981', '#f59e0b', '#8b5cf6'],
              borderColor: '#0f172a',
              borderWidth: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '64%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: { color: '#cbd5e1', boxWidth: 10, padding: 12, font: { size: 11 } },
            },
          },
        },
      });
    }

    return () => {
      trendChartRef.current?.destroy();
      mixChartRef.current?.destroy();
    };
  }, [activeTab, pnl, snapshot]);

  const handleRefreshLiveSync = () => {
    setSnapshot(readLiveCarrierSnapshot());
    onNotify?.('Refreshed live revenue & cost metrics from all carrier and FTTx modules.', 'success');
  };

  const openAddOpex = () => {
    setEditingOpex(null);
    setOpexName('');
    setOpexCategory('POP Power & Diesel');
    setOpexAmount('50000');
    setOpexNotes('');
    setOpexModalOpen(true);
  };

  const openEditOpex = (item: OpexLineItem) => {
    setEditingOpex(item);
    setOpexName(item.name);
    setOpexCategory(item.category);
    setOpexAmount(String(item.monthlyBdt));
    setOpexNotes(item.notes);
    setOpexModalOpen(true);
  };

  const handleSaveOpex = (e: React.FormEvent) => {
    e.preventDefault();
    if (!opexName.trim()) {
      onNotify?.('OPEX line item name is required.', 'error');
      return;
    }
    const amt = Math.max(0, Number(opexAmount) || 0);
    if (editingOpex) {
      setState((prev) => ({
        ...prev,
        opexItems: prev.opexItems.map((o) =>
          o.id === editingOpex.id
            ? {
                ...o,
                name: opexName.trim(),
                category: opexCategory,
                monthlyBdt: amt,
                notes: opexNotes.trim(),
              }
            : o
        ),
      }));
      onNotify?.(`Updated OPEX line "${opexName.trim()}".`, 'success');
    } else {
      const created: OpexLineItem = {
        id: `opex-${Date.now()}`,
        name: opexName.trim(),
        category: opexCategory,
        monthlyBdt: amt,
        active: true,
        notes: opexNotes.trim(),
      };
      setState((prev) => ({ ...prev, opexItems: [created, ...prev.opexItems] }));
      onNotify?.(`Added OPEX cost line "${created.name}".`, 'success');
    }
    setOpexModalOpen(false);
  };

  const handleToggleOpex = (id: string) => {
    setState((prev) => ({
      ...prev,
      opexItems: prev.opexItems.map((o) => (o.id === id ? { ...o, active: !o.active } : o)),
    }));
  };

  const handleDeleteOpex = (id: string) => {
    setState((prev) => ({
      ...prev,
      opexItems: prev.opexItems.filter((o) => o.id !== id),
    }));
    onNotify?.('Removed OPEX item.', 'success');
  };

  const handleDownloadBoardroomPdf = () => {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 32, 'F');

    doc.setTextColor(248, 250, 252);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text(`${brandName.toUpperCase()} — EXECUTIVE P&L & MARGIN REPORT`, 14, 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `Consolidated Retail + Carrier B2B Monthly Financial Statement  |  Issued: ${new Date().toISOString().slice(0, 10)}`,
      14,
      22
    );

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('1. Consolidated Monthly Income Statement (BDT)', 14, 42);

    autoTable(doc, {
      startY: 45,
      theme: 'grid',
      styles: { fontSize: 8.8, cellPadding: 2.5 },
      headStyles: { fillColor: [30, 41, 59], textColor: [248, 250, 252] },
      head: [['Line Item', 'Amount (BDT)', '% of Gross Revenue']],
      body: [
        [
          `Retail PPPoE & Home/SOHO (${pnl.retailActiveCount} active · ARPU BDT ${pnl.retailArpu})`,
          `BDT ${Math.round(pnl.retailRevenue).toLocaleString()}`,
          `${((pnl.retailRevenue / Math.max(1, pnl.grossRevenue)) * 100).toFixed(1)}%`,
        ],
        [
          `Wholesale Sub-ISP Bandwidth (${snapshot.wholesaleCount} clients)`,
          `BDT ${Math.round(snapshot.wholesaleRevenue).toLocaleString()}`,
          `${((snapshot.wholesaleRevenue / Math.max(1, pnl.grossRevenue)) * 100).toFixed(1)}%`,
        ],
        [
          `Corporate DIA Circuits (${snapshot.corporateDiaCount} active)`,
          `BDT ${Math.round(snapshot.corporateDiaRevenue).toLocaleString()}`,
          `${((snapshot.corporateDiaRevenue / Math.max(1, pnl.grossRevenue)) * 100).toFixed(1)}%`,
        ],
        [
          `Dark Fiber Core Leasing (${snapshot.darkFiberCount} leases)`,
          `BDT ${Math.round(snapshot.darkFiberRevenue).toLocaleString()}`,
          `${((snapshot.darkFiberRevenue / Math.max(1, pnl.grossRevenue)) * 100).toFixed(1)}%`,
        ],
        [
          `PoP Colocation & 42U Racks (${snapshot.colocationCount} tenants)`,
          `BDT ${Math.round(snapshot.colocationRevenue).toLocaleString()}`,
          `${((snapshot.colocationRevenue / Math.max(1, pnl.grossRevenue)) * 100).toFixed(1)}%`,
        ],
        ['TOTAL GROSS MONTHLY REVENUE', `BDT ${Math.round(pnl.grossRevenue).toLocaleString()}`, '100.0%'],
        [
          'Less: Direct Carrier COGS (Upstream IIG + SLA Credits + Fiber Repair)',
          `-BDT ${Math.round(pnl.directCogs).toLocaleString()}`,
          `${((pnl.directCogs / Math.max(1, pnl.grossRevenue)) * 100).toFixed(1)}%`,
        ],
        [
          'GROSS PROFIT',
          `BDT ${Math.round(pnl.grossProfit).toLocaleString()}`,
          `${pnl.grossMarginPct.toFixed(1)}%`,
        ],
        [
          `Less: Operating Expenses (OPEX — ${state.opexItems.filter((o) => o.active).length} active cost centers)`,
          `-BDT ${Math.round(pnl.totalOpex).toLocaleString()}`,
          `${((pnl.totalOpex / Math.max(1, pnl.grossRevenue)) * 100).toFixed(1)}%`,
        ],
        [
          `Less: BTRC Revenue Share (${state.btrcSharePct}%) + SOF (${state.sofPct}%)`,
          `-BDT ${Math.round(pnl.btrcRegulatoryCost).toLocaleString()}`,
          `${pnl.regulatoryTotalPct.toFixed(1)}%`,
        ],
        [
          'NET OPERATING PROFIT (EBITDA)',
          `BDT ${Math.round(pnl.netEbitda).toLocaleString()}`,
          `${pnl.netMarginPct.toFixed(1)}%`,
        ],
      ],
    });

    const nextY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 165) + 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('2. Unit Economics & KPI Summary', 14, nextY);

    autoTable(doc, {
      startY: nextY + 3,
      theme: 'striped',
      styles: { fontSize: 8.8, cellPadding: 2.5 },
      headStyles: { fillColor: [30, 41, 59], textColor: [248, 250, 252] },
      head: [['Executive Metric', 'Current Value']],
      body: [
        ['Blended Retail ARPU', `BDT ${pnl.retailArpu.toLocaleString()} / subscriber`],
        ['Monthly Retail Churn Rate', `${pnl.churnRatePct}% (${pnl.retailSuspendedCount} suspended)`],
        ['Upstream Purchase Cost / Mbps', `BDT ${pnl.avgBuyCostPerMbps} / Mbps`],
        ['B2B Wholesale & DIA Avg Selling / Mbps', `BDT ${pnl.avgSellPricePerMbps} / Mbps`],
        ['Bandwidth Gross Spread Margin', `${pnl.bandwidthSpreadPct}%`],
        [
          'Annualized EBITDA Run-Rate',
          `BDT ${Math.round(pnl.netEbitda * 12).toLocaleString()} / year`,
        ],
      ],
    });

    doc.save(`Executive_PnL_Report_${new Date().toISOString().slice(0, 10)}.pdf`);
    onNotify?.('Downloaded Boardroom Executive P&L PDF report.', 'success');
  };

  const handleExportCsv = () => {
    const rows = [
      ['Section', 'Line Item', 'Monthly BDT'],
      ['Revenue', 'Retail PPPoE & Home/SOHO', String(Math.round(pnl.retailRevenue))],
      ['Revenue', 'Wholesale Sub-ISP Bandwidth', String(Math.round(snapshot.wholesaleRevenue))],
      ['Revenue', 'Corporate DIA Circuits', String(Math.round(snapshot.corporateDiaRevenue))],
      ['Revenue', 'Dark Fiber Core Leasing', String(Math.round(snapshot.darkFiberRevenue))],
      ['Revenue', 'PoP Colocation & 42U Racks', String(Math.round(snapshot.colocationRevenue))],
      ['COGS', 'Upstream IIG & Cache Pool', String(Math.round(pnl.totalUpstreamCogs))],
      ['COGS', 'SLA Penalty Credits', String(Math.round(snapshot.slaCreditsBdt))],
      ['COGS', 'Emergency Fiber Cut Materials', String(Math.round(snapshot.fiberRepairMaterialsBdt))],
      ...state.opexItems
        .filter((o) => o.active)
        .map((o) => ['OPEX', `${o.category}: ${o.name}`, String(Math.round(o.monthlyBdt))]),
      ['Regulatory', `BTRC + SOF (${pnl.regulatoryTotalPct}%)`, String(Math.round(pnl.btrcRegulatoryCost))],
      ['Summary', 'Net Operating Profit (EBITDA)', String(Math.round(pnl.netEbitda))],
    ];
    const csv = rows
      .map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `executive_pnl_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('Exported Executive P&L CSV.', 'success');
  };

  const segmentRows = useMemo(() => {
    const rev = Math.max(1, pnl.grossRevenue);
    return [
      {
        name: 'Retail PPPoE & Home/SOHO',
        units: `${pnl.retailActiveCount.toLocaleString()} active users`,
        revenue: pnl.retailRevenue,
        sharePct: (pnl.retailRevenue / rev) * 100,
        yieldLabel: `ARPU ${formatBdt(pnl.retailArpu)}`,
        estMarginPct: 54,
      },
      {
        name: 'Wholesale & Sub-ISP Bandwidth',
        units: `${snapshot.wholesaleCount} sub-ISPs · ${(snapshot.wholesaleSoldMbps / 1000).toFixed(1)} Gbps`,
        revenue: snapshot.wholesaleRevenue,
        sharePct: (snapshot.wholesaleRevenue / rev) * 100,
        yieldLabel: `${formatBdt(snapshot.wholesaleRevenue / Math.max(1, snapshot.wholesaleCount))} / client`,
        estMarginPct: 41,
      },
      {
        name: 'Corporate DIA & Leased Lines',
        units: `${snapshot.corporateDiaCount} circuits · ${snapshot.corporateDiaSoldMbps.toLocaleString()} Mbps`,
        revenue: snapshot.corporateDiaRevenue,
        sharePct: (snapshot.corporateDiaRevenue / rev) * 100,
        yieldLabel: `${formatBdt(snapshot.corporateDiaRevenue / Math.max(1, snapshot.corporateDiaCount))} / link`,
        estMarginPct: 68,
      },
      {
        name: 'Dark Fiber Core Leasing',
        units: `${snapshot.darkFiberCount} active core leases`,
        revenue: snapshot.darkFiberRevenue,
        sharePct: (snapshot.darkFiberRevenue / rev) * 100,
        yieldLabel: `${formatBdt(snapshot.darkFiberRevenue / Math.max(1, snapshot.darkFiberCount))} / lease`,
        estMarginPct: 86,
      },
      {
        name: 'PoP Colocation & 42U Racks',
        units: `${snapshot.colocationCount} rack tenants`,
        revenue: snapshot.colocationRevenue,
        sharePct: (snapshot.colocationRevenue / rev) * 100,
        yieldLabel: `${formatBdt(snapshot.colocationRevenue / Math.max(1, snapshot.colocationCount))} / tenant`,
        estMarginPct: 72,
      },
    ];
  }, [pnl, snapshot]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-400">
            Executive Finance ERP · Consolidated Retail &amp; Carrier P&amp;L
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            Executive CFO P&amp;L, ARPU &amp; Bandwidth Margin Analytics
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Real-time consolidated financial command center aggregating Retail PPPoE, Wholesale
            Sub-ISP, Corporate DIA, Dark Fiber, and Colocation revenue against Upstream IIG costs,
            OPEX, SLA credits, and BTRC regulatory levies.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleRefreshLiveSync}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-cyan-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sync Live Data
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={handleDownloadBoardroomPdf}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            <Download className="h-4 w-4" />
            Boardroom P&amp;L PDF
          </button>
        </div>
      </div>

      {/* 4-Column Executive KPI Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-900/75 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Consolidated Monthly Revenue</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {formatBdt(pnl.grossRevenue)}
          </div>
          <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
            Retail {((pnl.retailRevenue / Math.max(1, pnl.grossRevenue)) * 100).toFixed(0)}% ·
            Carrier B2B {((pnl.carrierRevenue / Math.max(1, pnl.grossRevenue)) * 100).toFixed(0)}%
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Net Operating Profit (EBITDA)</div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              pnl.netEbitda >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {formatBdt(pnl.netEbitda)}
          </div>
          <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
            Net Margin {pnl.netMarginPct.toFixed(1)}% · Run-Rate {formatBdt(pnl.netEbitda * 12)}/yr
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Retail ARPU &amp; Monthly Churn</div>
          <div className="mt-2 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {formatBdt(pnl.retailArpu)}
          </div>
          <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
            Churn {pnl.churnRatePct}% ({pnl.retailSuspendedCount} suspended / {pnl.retailActiveCount} active)
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Bandwidth Unit Margin (/ Mbps)</div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            {pnl.bandwidthSpreadPct}% Spread
          </div>
          <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
            Buy ৳{pnl.avgBuyCostPerMbps}/M · Sell ৳{pnl.avgSellPricePerMbps}/M
          </div>
        </div>
      </div>

      {/* Segmented Navigation Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('pnl')}
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'pnl'
              ? 'bg-slate-800 text-cyan-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <BarChart3 className="h-3.5 w-3.5" />
          Consolidated P&amp;L &amp; Forecast
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('opex')}
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'opex'
              ? 'bg-slate-800 text-cyan-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Calculator className="h-3.5 w-3.5" />
          OPEX &amp; Regulatory Cost Centers ({state.opexItems.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('segments')}
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'segments'
              ? 'bg-slate-800 text-cyan-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <PieChart className="h-3.5 w-3.5" />
          Segment Profitability Matrix
        </button>
      </div>

      {/* TAB 1: P&L, CHARTS & WHAT-IF SIMULATOR */}
      {activeTab === 'pnl' && (
        <div className="space-y-6">
          {/* Charts Grid */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5 xl:col-span-8">
              <div className="mb-4 flex items-center justify-between">
                <div>
                  <h2 className="text-sm font-semibold text-slate-100">
                    6-Month Revenue, Total Cost &amp; Net EBITDA Trajectory
                  </h2>
                  <p className="text-xs text-slate-400">Amounts in Lakh BDT (1 Lakh = ৳100,000)</p>
                </div>
              </div>
              <div className="h-[270px]">
                <canvas ref={trendCanvasRef} />
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5 xl:col-span-4">
              <div className="mb-4">
                <h2 className="text-sm font-semibold text-slate-100">Revenue Stream Mix</h2>
                <p className="text-xs text-slate-400">Live consolidated split across 5 units</p>
              </div>
              <div className="h-[270px]">
                <canvas ref={mixCanvasRef} />
              </div>
            </div>
          </div>

          {/* P&L Statement + What-If Growth Simulator */}
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* P&L Table */}
            <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/75 xl:col-span-7">
              <div className="border-b border-slate-800 px-5 py-3.5">
                <h2 className="text-sm font-semibold text-slate-100">
                  Monthly Consolidated Income Statement (P&amp;L)
                </h2>
              </div>
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                    <th className="px-5 py-2.5">Account / Line Item</th>
                    <th className="px-5 py-2.5 text-right">Monthly (BDT)</th>
                    <th className="px-5 py-2.5 text-right">Share %</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 font-mono tabular-nums">
                  <tr>
                    <td className="px-5 py-2.5 font-sans text-slate-200">
                      Retail PPPoE &amp; Home/SOHO Subscriptions
                    </td>
                    <td className="px-5 py-2.5 text-right text-slate-100">
                      {formatBdt(pnl.retailRevenue)}
                    </td>
                    <td className="px-5 py-2.5 text-right text-slate-400">
                      {((pnl.retailRevenue / Math.max(1, pnl.grossRevenue)) * 100).toFixed(1)}%
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-2.5 font-sans text-slate-200">
                      Wholesale &amp; Sub-ISP Bandwidth
                    </td>
                    <td className="px-5 py-2.5 text-right text-slate-100">
                      {formatBdt(snapshot.wholesaleRevenue)}
                    </td>
                    <td className="px-5 py-2.5 text-right text-slate-400">
                      {((snapshot.wholesaleRevenue / Math.max(1, pnl.grossRevenue)) * 100).toFixed(1)}%
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-2.5 font-sans text-slate-200">Corporate DIA Circuits</td>
                    <td className="px-5 py-2.5 text-right text-slate-100">
                      {formatBdt(snapshot.corporateDiaRevenue)}
                    </td>
                    <td className="px-5 py-2.5 text-right text-slate-400">
                      {((snapshot.corporateDiaRevenue / Math.max(1, pnl.grossRevenue)) * 100).toFixed(1)}%
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-2.5 font-sans text-slate-200">
                      Dark Fiber Core Leasing &amp; PoP Colocation
                    </td>
                    <td className="px-5 py-2.5 text-right text-slate-100">
                      {formatBdt(snapshot.darkFiberRevenue + snapshot.colocationRevenue)}
                    </td>
                    <td className="px-5 py-2.5 text-right text-slate-400">
                      {(
                        ((snapshot.darkFiberRevenue + snapshot.colocationRevenue) /
                          Math.max(1, pnl.grossRevenue)) *
                        100
                      ).toFixed(1)}
                      %
                    </td>
                  </tr>
                  <tr className="bg-slate-800/40 font-semibold">
                    <td className="px-5 py-3 font-sans text-slate-100">Gross Monthly Revenue</td>
                    <td className="px-5 py-3 text-right text-cyan-300">
                      {formatBdt(pnl.grossRevenue)}
                    </td>
                    <td className="px-5 py-3 text-right text-slate-300">100.0%</td>
                  </tr>
                  <tr>
                    <td className="px-5 py-2.5 font-sans text-slate-300">
                      Less: Upstream IIG / Cache Bandwidth COGS
                    </td>
                    <td className="px-5 py-2.5 text-right text-rose-300">
                      -{formatBdt(pnl.totalUpstreamCogs)}
                    </td>
                    <td className="px-5 py-2.5 text-right text-slate-400">
                      {((pnl.totalUpstreamCogs / Math.max(1, pnl.grossRevenue)) * 100).toFixed(1)}%
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-2.5 font-sans text-slate-300">
                      Less: SLA Rebate Credits &amp; Fiber Cut Materials
                    </td>
                    <td className="px-5 py-2.5 text-right text-rose-300">
                      -{formatBdt(snapshot.slaCreditsBdt + snapshot.fiberRepairMaterialsBdt)}
                    </td>
                    <td className="px-5 py-2.5 text-right text-slate-400">
                      {(
                        ((snapshot.slaCreditsBdt + snapshot.fiberRepairMaterialsBdt) /
                          Math.max(1, pnl.grossRevenue)) *
                        100
                      ).toFixed(1)}
                      %
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-2.5 font-sans text-slate-300">
                      Less: Operating Expenses (Payroll, Power, NTTN, Rent)
                    </td>
                    <td className="px-5 py-2.5 text-right text-rose-300">
                      -{formatBdt(pnl.totalOpex)}
                    </td>
                    <td className="px-5 py-2.5 text-right text-slate-400">
                      {((pnl.totalOpex / Math.max(1, pnl.grossRevenue)) * 100).toFixed(1)}%
                    </td>
                  </tr>
                  <tr>
                    <td className="px-5 py-2.5 font-sans text-slate-300">
                      Less: BTRC Revenue Share ({state.btrcSharePct}%) + SOF ({state.sofPct}%)
                    </td>
                    <td className="px-5 py-2.5 text-right text-amber-300">
                      -{formatBdt(pnl.btrcRegulatoryCost)}
                    </td>
                    <td className="px-5 py-2.5 text-right text-slate-400">
                      {pnl.regulatoryTotalPct.toFixed(1)}%
                    </td>
                  </tr>
                  <tr className="bg-slate-800/50 text-sm font-bold">
                    <td className="px-5 py-3.5 font-sans text-slate-100">
                      Net Operating Profit (EBITDA)
                    </td>
                    <td
                      className={`px-5 py-3.5 text-right ${
                        pnl.netEbitda >= 0 ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {formatBdt(pnl.netEbitda)}
                    </td>
                    <td className="px-5 py-3.5 text-right text-emerald-300">
                      {pnl.netMarginPct.toFixed(1)}%
                    </td>
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Interactive What-If Growth Simulator */}
            <div className="flex flex-col justify-between space-y-5 rounded-xl border border-slate-800 bg-slate-900/75 p-5 xl:col-span-5">
              <div className="space-y-4">
                <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
                  <Sliders className="h-4 w-4 text-cyan-400" />
                  <div>
                    <h2 className="text-sm font-semibold text-slate-100">
                      CFO 12-Month Growth &amp; Margin Simulator
                    </h2>
                    <p className="text-xs text-slate-400">
                      Model subscriber growth, B2B expansion &amp; IIG cost negotiation
                    </p>
                  </div>
                </div>

                <div className="space-y-4 text-xs">
                  <div>
                    <div className="flex justify-between">
                      <span className="text-slate-300">Retail Subscriber Expansion</span>
                      <span className="font-mono font-semibold text-cyan-300 tabular-nums">
                        +{simRetailGrowthPct}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={60}
                      value={simRetailGrowthPct}
                      onChange={(e) => setSimRetailGrowthPct(Number(e.target.value))}
                      className="mt-1.5 w-full accent-cyan-400"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between">
                      <span className="text-slate-300">Wholesale / DIA / Dark Fiber Growth</span>
                      <span className="font-mono font-semibold text-cyan-300 tabular-nums">
                        +{simCarrierGrowthPct}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={60}
                      value={simCarrierGrowthPct}
                      onChange={(e) => setSimCarrierGrowthPct(Number(e.target.value))}
                      className="mt-1.5 w-full accent-cyan-400"
                    />
                  </div>

                  <div>
                    <div className="flex justify-between">
                      <span className="text-slate-300">Upstream IIG Cost Optimization (Cache Offload)</span>
                      <span className="font-mono font-semibold text-emerald-400 tabular-nums">
                        -{simIigCostSavingPct}%
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={35}
                      value={simIigCostSavingPct}
                      onChange={(e) => setSimIigCostSavingPct(Number(e.target.value))}
                      className="mt-1.5 w-full accent-emerald-400"
                    />
                  </div>
                </div>

                <dl className="divide-y divide-slate-800 rounded-lg border border-slate-800 bg-slate-950/70 px-4 py-1 font-mono text-xs tabular-nums">
                  <div className="flex justify-between py-2.5">
                    <dt className="font-sans text-slate-400">Projected Monthly Revenue</dt>
                    <dd className="font-semibold text-slate-100">{formatBdt(pnl.projGrossRev)}</dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="font-sans text-slate-400">Projected Monthly EBITDA</dt>
                    <dd className="font-semibold text-emerald-400">
                      {formatBdt(pnl.projNetEbitda)}
                    </dd>
                  </div>
                  <div className="flex justify-between py-2.5">
                    <dt className="font-sans text-slate-400">Incremental Annual Profit Gain</dt>
                    <dd className="font-bold text-cyan-300">+{formatBdt(pnl.annualEbitdaGain)}/yr</dd>
                  </div>
                </dl>
              </div>

              <div className="flex items-center justify-between border-t border-slate-800 pt-3 text-xs text-slate-400">
                <span>BTRC Share {state.btrcSharePct}% + SOF {state.sofPct}% applied automatically</span>
                <button
                  type="button"
                  onClick={() => {
                    setSimRetailGrowthPct(0);
                    setSimCarrierGrowthPct(0);
                    setSimIigCostSavingPct(0);
                  }}
                  className="text-cyan-300 hover:underline"
                >
                  Reset
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: OPEX & REGULATORY COST CENTERS */}
      {activeTab === 'opex' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-4 text-xs">
              <div className="flex items-center gap-2">
                <label className="text-slate-400">BTRC Share (%)</label>
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  max={25}
                  value={state.btrcSharePct}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      btrcSharePct: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="text-slate-400">SOF (%)</label>
                <input
                  type="number"
                  step={0.1}
                  min={0}
                  max={10}
                  value={state.sofPct}
                  onChange={(e) =>
                    setState((prev) => ({
                      ...prev,
                      sofPct: Math.max(0, Number(e.target.value) || 0),
                    }))
                  }
                  className="w-20 rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="button"
              onClick={openAddOpex}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
            >
              <Plus className="h-3.5 w-3.5" />
              Add OPEX Cost Line
            </button>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/75">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                  <th className="px-4 py-3">Cost Center Line Item</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3 text-right">Monthly Budget (BDT)</th>
                  <th className="px-4 py-3 text-right">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {state.opexItems.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-800/40">
                    <td className="px-4 py-3.5">
                      <div className="font-semibold text-slate-100">{item.name}</div>
                      {item.notes && (
                        <div className="mt-0.5 text-[11px] text-slate-400">{item.notes}</div>
                      )}
                    </td>
                    <td className="px-4 py-3.5 text-slate-300">{item.category}</td>
                    <td className="px-4 py-3.5 text-right font-mono font-semibold text-slate-100 tabular-nums">
                      {formatBdt(item.monthlyBdt)}
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => handleToggleOpex(item.id)}
                        className={`text-xs font-semibold ${
                          item.active ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        {item.active ? 'Included' : 'Excluded'}
                      </button>
                    </td>
                    <td className="px-4 py-3.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditOpex(item)}
                          className="rounded border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:border-slate-500 hover:text-white"
                        >
                          <Edit3 className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteOpex(item.id)}
                          className="rounded border border-slate-800 bg-slate-900 p-1.5 text-slate-400 hover:border-rose-500/50 hover:text-rose-400"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: SEGMENT PROFITABILITY MATRIX */}
      {activeTab === 'segments' && (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/75">
          <table className="w-full min-w-[820px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                <th className="px-5 py-3">Business Unit / Revenue Segment</th>
                <th className="px-5 py-3">Active Footprint</th>
                <th className="px-5 py-3 text-right">Monthly Revenue</th>
                <th className="px-5 py-3 text-right">Revenue Share</th>
                <th className="px-5 py-3 text-right">Unit Yield</th>
                <th className="px-5 py-3 text-right">Gross Margin Est.</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 tabular-nums">
              {segmentRows.map((seg) => (
                <tr key={seg.name} className="hover:bg-slate-800/40">
                  <td className="px-5 py-3.5 font-semibold text-slate-100">{seg.name}</td>
                  <td className="px-5 py-3.5 text-slate-400">{seg.units}</td>
                  <td className="px-5 py-3.5 text-right font-mono font-semibold text-cyan-300">
                    {formatBdt(seg.revenue)}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-slate-200">
                    {seg.sharePct.toFixed(1)}%
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono text-slate-300">
                    {seg.yieldLabel}
                  </td>
                  <td className="px-5 py-3.5 text-right font-mono font-semibold text-emerald-400">
                    {seg.estMarginPct}%
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ADD / EDIT OPEX MODAL */}
      {opexModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-100">
                {editingOpex ? 'Edit OPEX Cost Line' : 'Add Monthly OPEX Cost Line'}
              </h2>
              <button
                type="button"
                onClick={() => setOpexModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleSaveOpex} className="space-y-4 p-5 text-xs">
              <div>
                <label className="block font-medium text-slate-300">Line Item Name *</label>
                <input
                  type="text"
                  required
                  value={opexName}
                  onChange={(e) => setOpexName(e.target.value)}
                  placeholder="e.g. Uttara POP Generator Fuel & Maintenance"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-300">Category</label>
                  <select
                    value={opexCategory}
                    onChange={(e) => setOpexCategory(e.target.value as OpexCategory)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    {OPEX_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Monthly Amount (BDT)</label>
                  <input
                    type="number"
                    min={0}
                    required
                    value={opexAmount}
                    onChange={(e) => setOpexAmount(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block font-medium text-slate-300">Notes</label>
                <input
                  type="text"
                  value={opexNotes}
                  onChange={(e) => setOpexNotes(e.target.value)}
                  placeholder="Vendor, invoice cycle, POP site..."
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setOpexModalOpen(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  {editingOpex ? 'Save Changes' : 'Add Cost Line'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

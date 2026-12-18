import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  Database,
  Download,
  Edit3,
  Gauge,
  Globe,
  Layers,
  Plus,
  RefreshCw,
  Search,
  Server,
  Trash2,
  X,
  Zap,
} from 'lucide-react';

export type CapacityCategory = 'IIG Transit' | 'BDIX' | 'CDN Cache';
export type SourceStatus = 'Active' | 'Standby';

export interface UpstreamCapacitySource {
  id: string;
  sourceCode: string;
  sourceName: string;
  category: CapacityCategory;
  totalCapacityGbps: number;
  unitCostPerGbpsBdt: number;
  interfacePort: string;
  status: SourceStatus;
  notes: string;
  updatedAt: string;
}

interface UpstreamCapacityPoolModuleProps {
  onNotify?: (msg: string, tone?: 'success' | 'error') => void;
}

const STORAGE_KEY = 'fibercore_upstream_capacity_pool_v1';
const WHOLESALE_KEY = 'fibercore_wholesale_subisp_v1';
const CORPORATE_DIA_KEY = 'fibercore_corporate_dia_v1';

const SEED_SOURCES: UpstreamCapacitySource[] = [
  {
    id: 'cap-01',
    sourceCode: 'UP-IIG-01',
    sourceName: 'BSCCL SEA-ME-WE-5 Submarine IIG Primary',
    category: 'IIG Transit',
    totalCapacityGbps: 10,
    unitCostPerGbpsBdt: 62000,
    interfacePort: 'Core-CCR2216 · 100G-QSFP28-1/1',
    status: 'Active',
    notes: 'Primary international submarine gateway (Coxs Bazar / Kuakata)',
    updatedAt: '2026-12-01T08:00:00.000Z',
  },
  {
    id: 'cap-02',
    sourceCode: 'UP-IIG-02',
    sourceName: 'ITC Benapole — Fiber@Home / Summit Transit',
    category: 'IIG Transit',
    totalCapacityGbps: 6,
    unitCostPerGbpsBdt: 58000,
    interfacePort: 'Core-CCR2216 · 100G-QSFP28-1/2',
    status: 'Active',
    notes: 'Terrestrial ITC diversity path via Kolkata / Singapore',
    updatedAt: '2026-12-02T09:15:00.000Z',
  },
  {
    id: 'cap-03',
    sourceCode: 'UP-BDIX-01',
    sourceName: 'BDIX Core Peering Exchange (Khawaja Tower)',
    category: 'BDIX',
    totalCapacityGbps: 20,
    unitCostPerGbpsBdt: 8500,
    interfacePort: 'Edge-Sw01 · 40G-LAG-BDIX',
    status: 'Active',
    notes: 'Domestic Bangladesh Internet Exchange bilateral & route-server peering',
    updatedAt: '2026-11-28T10:30:00.000Z',
  },
  {
    id: 'cap-04',
    sourceCode: 'UP-CDN-01',
    sourceName: 'Google Global Cache (GGC) On-Net Cluster',
    category: 'CDN Cache',
    totalCapacityGbps: 20,
    unitCostPerGbpsBdt: 11000,
    interfacePort: 'Cache-Spine · 2x10G-LACP-GGC',
    status: 'Active',
    notes: 'On-net YouTube, Google Play & Android CDN edge servers',
    updatedAt: '2026-12-03T11:00:00.000Z',
  },
  {
    id: 'cap-05',
    sourceCode: 'UP-CDN-02',
    sourceName: 'Meta FNA + Akamai + Netflix OpenConnect',
    category: 'CDN Cache',
    totalCapacityGbps: 14,
    unitCostPerGbpsBdt: 12500,
    interfacePort: 'Cache-Spine · 2x10G-LACP-FNA',
    status: 'Active',
    notes: 'Facebook/Instagram FNA, Akamai & Netflix OCA local offload',
    updatedAt: '2026-12-04T14:00:00.000Z',
  },
];

interface SourceFormState {
  sourceName: string;
  category: CapacityCategory;
  totalCapacityGbps: string;
  unitCostPerGbpsBdt: string;
  interfacePort: string;
  status: SourceStatus;
  notes: string;
}

const EMPTY_FORM: SourceFormState = {
  sourceName: '',
  category: 'IIG Transit',
  totalCapacityGbps: '10',
  unitCostPerGbpsBdt: '60000',
  interfacePort: '',
  status: 'Active',
  notes: '',
};

interface SoldBreakdown {
  wholesaleIigGbps: number;
  wholesaleBdixGbps: number;
  wholesaleCdnGbps: number;
  corporateDiaGbps: number;
  totalSoldGbps: number;
  wholesaleClientsCount: number;
  corporateActiveCount: number;
}

function readSoldBandwidthFromModules(): SoldBreakdown {
  let wholesaleIigMbps = 0;
  let wholesaleBdixMbps = 0;
  let wholesaleCdnMbps = 0;
  let wholesaleClientsCount = 0;

  try {
    const rawWhl = window.localStorage.getItem(WHOLESALE_KEY);
    if (rawWhl) {
      const parsed = JSON.parse(rawWhl);
      if (Array.isArray(parsed)) {
        for (const c of parsed) {
          if (c && c.status === 'Active') {
            wholesaleClientsCount++;
            wholesaleIigMbps += Number(c.iigMbps) || 0;
            wholesaleBdixMbps += Number(c.bdixMbps) || 0;
            wholesaleCdnMbps += Number(c.cdnMbps) || 0;
          }
        }
      }
    } else {
      // Match seeded active wholesale clients if user hasn't opened /wholesale-isp yet
      wholesaleClientsCount = 3;
      wholesaleIigMbps = 2500 + 1200 + 4000;
      wholesaleBdixMbps = 4000 + 2500 + 6000;
      wholesaleCdnMbps = 6000 + 3500 + 8000;
    }
  } catch {
    // ignore read error
  }

  let corporateDiaMbps = 0;
  let corporateActiveCount = 0;
  try {
    const rawCorp = window.localStorage.getItem(CORPORATE_DIA_KEY);
    if (rawCorp) {
      const parsed = JSON.parse(rawCorp);
      if (Array.isArray(parsed)) {
        for (const lead of parsed) {
          if (lead && lead.status === 'Active') {
            corporateActiveCount++;
            corporateDiaMbps += Number(lead.bandwidthMbps) || 0;
          }
        }
      }
    } else {
      // Match seeded active corporate DIA records if user hasn't opened /corporate-dia yet
      corporateActiveCount = 2;
      corporateDiaMbps = 500 + 300;
    }
  } catch {
    // ignore read error
  }

  const wholesaleIigGbps = Number((wholesaleIigMbps / 1000).toFixed(2));
  const wholesaleBdixGbps = Number((wholesaleBdixMbps / 1000).toFixed(2));
  const wholesaleCdnGbps = Number((wholesaleCdnMbps / 1000).toFixed(2));
  const corporateDiaGbps = Number((corporateDiaMbps / 1000).toFixed(2));
  const totalSoldGbps = Number(
    (wholesaleIigGbps + wholesaleBdixGbps + wholesaleCdnGbps + corporateDiaGbps).toFixed(2)
  );

  return {
    wholesaleIigGbps,
    wholesaleBdixGbps,
    wholesaleCdnGbps,
    corporateDiaGbps,
    totalSoldGbps,
    wholesaleClientsCount,
    corporateActiveCount,
  };
}

function loadSources(): UpstreamCapacitySource[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_SOURCES;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore
  }
  return SEED_SOURCES;
}

function formatBdt(val: number): string {
  return `৳${Math.round(val).toLocaleString('en-US')}`;
}

export const UpstreamCapacityPoolModule: React.FC<UpstreamCapacityPoolModuleProps> = ({
  onNotify,
}) => {
  const [sources, setSources] = useState<UpstreamCapacitySource[]>(() => loadSources());
  const [sold, setSold] = useState<SoldBreakdown>(() => readSoldBandwidthFromModules());
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'ALL' | CapacityCategory>('ALL');

  const [modalOpen, setModalOpen] = useState(false);
  const [editingSource, setEditingSource] = useState<UpstreamCapacitySource | null>(null);
  const [form, setForm] = useState<SourceFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(sources));
    } catch {
      // ignore
    }
  }, [sources]);

  function refreshSoldMetrics() {
    setSold(readSoldBandwidthFromModules());
    onNotify?.('Synchronized sold bandwidth totals from Wholesale & Corporate DIA modules.', 'success');
  }

  const metrics = useMemo(() => {
    let iigOwnGbps = 0;
    let bdixOwnGbps = 0;
    let cdnOwnGbps = 0;
    let totalMonthlyCostBdt = 0;

    for (const s of sources) {
      if (s.status !== 'Active') continue;
      if (s.category === 'IIG Transit') iigOwnGbps += s.totalCapacityGbps;
      else if (s.category === 'BDIX') bdixOwnGbps += s.totalCapacityGbps;
      else cdnOwnGbps += s.totalCapacityGbps;
      totalMonthlyCostBdt += s.totalCapacityGbps * s.unitCostPerGbpsBdt;
    }

    const totalOwnGbps = Number((iigOwnGbps + bdixOwnGbps + cdnOwnGbps).toFixed(2));
    const remainingFreeGbps = Number((totalOwnGbps - sold.totalSoldGbps).toFixed(2));
    const utilizationPct =
      totalOwnGbps > 0 ? Math.min(999, Number(((sold.totalSoldGbps / totalOwnGbps) * 100).toFixed(1))) : 0;

    // Cache Offload Percentage = (CDN Cache + BDIX local offload) / Total Own Capacity
    const localOffloadGbps = cdnOwnGbps + bdixOwnGbps;
    const cacheOffloadPct =
      totalOwnGbps > 0 ? Number(((localOffloadGbps / totalOwnGbps) * 100).toFixed(1)) : 0;
    const cdnOnlyOffloadPct =
      totalOwnGbps > 0 ? Number(((cdnOwnGbps / totalOwnGbps) * 100).toFixed(1)) : 0;

    const soldIigTotalGbps = Number((sold.wholesaleIigGbps + sold.corporateDiaGbps).toFixed(2));

    return {
      iigOwnGbps: Number(iigOwnGbps.toFixed(2)),
      bdixOwnGbps: Number(bdixOwnGbps.toFixed(2)),
      cdnOwnGbps: Number(cdnOwnGbps.toFixed(2)),
      totalOwnGbps,
      remainingFreeGbps,
      utilizationPct,
      cacheOffloadPct,
      cdnOnlyOffloadPct,
      totalMonthlyCostBdt: Math.round(totalMonthlyCostBdt),
      soldIigTotalGbps,
    };
  }, [sources, sold]);

  const filteredSources = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return sources.filter((s) => {
      if (categoryFilter !== 'ALL' && s.category !== categoryFilter) return false;
      if (!q) return true;
      return `${s.sourceCode} ${s.sourceName} ${s.category} ${s.interfacePort} ${s.notes}`
        .toLowerCase()
        .includes(q);
    });
  }, [sources, searchQuery, categoryFilter]);

  function openAddModal() {
    setEditingSource(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  }

  function openEditModal(source: UpstreamCapacitySource) {
    setEditingSource(source);
    setForm({
      sourceName: source.sourceName,
      category: source.category,
      totalCapacityGbps: String(source.totalCapacityGbps),
      unitCostPerGbpsBdt: String(source.unitCostPerGbpsBdt),
      interfacePort: source.interfacePort,
      status: source.status,
      notes: source.notes,
    });
    setFormError(null);
    setModalOpen(true);
  }

  function handleSaveSource(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const name = form.sourceName.trim();
    const cap = Number(form.totalCapacityGbps);
    const cost = Number(form.unitCostPerGbpsBdt);

    if (!name) {
      setFormError('Upstream / Cache Source Name is required.');
      return;
    }
    if (!Number.isFinite(cap) || cap <= 0) {
      setFormError('Total Capacity (Gbps) must be greater than 0.');
      return;
    }
    if (!Number.isFinite(cost) || cost < 0) {
      setFormError('Unit Cost cannot be negative.');
      return;
    }

    const nowIso = new Date().toISOString();

    if (editingSource) {
      setSources((prev) =>
        prev.map((s) =>
          s.id === editingSource.id
            ? {
                ...s,
                sourceName: name,
                category: form.category,
                totalCapacityGbps: cap,
                unitCostPerGbpsBdt: cost,
                interfacePort: form.interfacePort.trim() || 'Core-Edge · 10G/100G Port',
                status: form.status,
                notes: form.notes.trim(),
                updatedAt: nowIso,
              }
            : s
        )
      );
      onNotify?.(`Updated capacity source "${name}" (${cap} Gbps).`, 'success');
    } else {
      const prefix =
        form.category === 'IIG Transit'
          ? 'UP-IIG'
          : form.category === 'BDIX'
            ? 'UP-BDIX'
            : 'UP-CDN';
      const newSource: UpstreamCapacitySource = {
        id: `cap-${Date.now()}`,
        sourceCode: `${prefix}-${String(sources.length + 1).padStart(2, '0')}`,
        sourceName: name,
        category: form.category,
        totalCapacityGbps: cap,
        unitCostPerGbpsBdt: cost,
        interfacePort: form.interfacePort.trim() || 'Core-Edge · 10G/100G Port',
        status: form.status,
        notes: form.notes.trim(),
        updatedAt: nowIso,
      };
      setSources((prev) => [newSource, ...prev]);
      onNotify?.(`Added "${name}" (+${cap} Gbps ${form.category}) to capacity pool.`, 'success');
    }

    setModalOpen(false);
    setEditingSource(null);
  }

  function handleToggleStatus(source: UpstreamCapacitySource) {
    const next: SourceStatus = source.status === 'Active' ? 'Standby' : 'Active';
    setSources((prev) =>
      prev.map((s) =>
        s.id === source.id ? { ...s, status: next, updatedAt: new Date().toISOString() } : s
      )
    );
    onNotify?.(`${source.sourceName} marked ${next}.`, 'success');
  }

  function handleDelete(id: string) {
    const target = sources.find((s) => s.id === id);
    setSources((prev) => prev.filter((s) => s.id !== id));
    setConfirmDeleteId(null);
    if (target) onNotify?.(`Removed upstream source "${target.sourceName}".`, 'success');
  }

  function handleExportCsv() {
    const headers = [
      'Source Code',
      'Source Name',
      'Category',
      'Status',
      'Capacity (Gbps)',
      'Unit Cost (BDT/Gbps)',
      'Unit Cost (BDT/Mbps)',
      'Monthly Cost (BDT)',
      'Interface Port',
      'Notes',
    ];
    const rows = filteredSources.map((s) =>
      [
        s.sourceCode,
        s.sourceName,
        s.category,
        s.status,
        s.totalCapacityGbps,
        s.unitCostPerGbpsBdt,
        (s.unitCostPerGbpsBdt / 1000).toFixed(2),
        Math.round(s.totalCapacityGbps * s.unitCostPerGbpsBdt),
        s.interfacePort,
        s.notes,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',')
    );
    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Upstream_Capacity_Pool_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify?.(`Exported ${filteredSources.length} upstream capacity sources to CSV.`, 'success');
  }

  const modalPreviewMonthlyCost = Math.round(
    (Number(form.totalCapacityGbps) || 0) * (Number(form.unitCostPerGbpsBdt) || 0)
  );
  const modalPreviewPerMbps = ((Number(form.unitCostPerGbpsBdt) || 0) / 1000).toFixed(2);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="neu-obsidian-frame rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-cyan-400">
              <Database className="h-3.5 w-3.5" />
              <span>Carrier Upstream Inventory &amp; Headroom · /capacity-pool</span>
            </div>
            <h2 className="mt-1 font-display text-lg font-bold text-slate-100">
              Upstream IIG &amp; Cache Capacity Pool
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Track Submarine/ITC IIG transit, BDIX peering, and GGC/FNA/Akamai/Netflix cache capacity against live sold Wholesale Sub-ISP &amp; Corporate DIA commitments.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={refreshSoldMetrics}
              className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <RefreshCw className="h-3.5 w-3.5 text-emerald-400" />
              <span>Sync Sold Load</span>
            </button>
            <button
              type="button"
              onClick={handleExportCsv}
              className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-cyan-400" />
              <span>Export CSV</span>
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>+ Add Upstream / Cache Source</span>
            </button>
          </div>
        </div>
      </div>

      {/* Live Summary Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Total Own Capacity</span>
            <Globe className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {metrics.totalOwnGbps} Gbps
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
            IIG {metrics.iigOwnGbps}G · BDIX {metrics.bdixOwnGbps}G · CDN {metrics.cdnOwnGbps}G
          </div>
        </div>

        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Total Sold (Whl + Corp)</span>
            <Activity className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            {sold.totalSoldGbps} Gbps
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
            Wholesale {(sold.totalSoldGbps - sold.corporateDiaGbps).toFixed(2)}G ({sold.wholesaleClientsCount}) · Corp DIA {sold.corporateDiaGbps}G ({sold.corporateActiveCount})
          </div>
        </div>

        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Remaining Free Capacity</span>
            <Gauge className="h-4 w-4 text-emerald-400" />
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              metrics.remainingFreeGbps < 0
                ? 'text-rose-400'
                : metrics.utilizationPct >= 80
                  ? 'text-amber-300'
                  : 'text-emerald-300'
            }`}
          >
            {metrics.remainingFreeGbps >= 0 ? '+' : ''}
            {metrics.remainingFreeGbps} Gbps
          </div>
          <div className="mt-1.5 flex items-center gap-2">
            <div className="h-1.5 flex-1 overflow-hidden rounded bg-slate-800">
              <div
                className={`h-full rounded ${
                  metrics.utilizationPct > 100
                    ? 'bg-rose-500'
                    : metrics.utilizationPct >= 80
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                }`}
                style={{ width: `${Math.min(100, metrics.utilizationPct)}%` }}
              />
            </div>
            <span className="font-mono text-[10px] font-bold text-slate-300 tabular-nums">
              {metrics.utilizationPct}% Util
            </span>
          </div>
        </div>

        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Cache Offload Ratio</span>
            <Zap className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {metrics.cacheOffloadPct}%
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
            CDN Only: {metrics.cdnOnlyOffloadPct}% · Cost: {formatBdt(metrics.totalMonthlyCostBdt)}/mo
          </div>
        </div>
      </div>

      {/* Category Pool Utilization Breakdown */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          {
            label: 'IIG Transit Pool (Submarine / ITC)',
            ownGbps: metrics.iigOwnGbps,
            soldGbps: metrics.soldIigTotalGbps,
            accent: 'bg-cyan-500',
            textAccent: 'text-cyan-300',
            note: `Includes ${sold.wholesaleIigGbps}G Wholesale + ${sold.corporateDiaGbps}G Corporate DIA`,
          },
          {
            label: 'BDIX Peering Exchange Pool',
            ownGbps: metrics.bdixOwnGbps,
            soldGbps: sold.wholesaleBdixGbps,
            accent: 'bg-emerald-500',
            textAccent: 'text-emerald-300',
            note: `Local peering commitments across ${sold.wholesaleClientsCount} active Sub-ISPs`,
          },
          {
            label: 'CDN Cache Offload (GGC / FNA / Akamai / NF)',
            ownGbps: metrics.cdnOwnGbps,
            soldGbps: sold.wholesaleCdnGbps,
            accent: 'bg-amber-500',
            textAccent: 'text-amber-300',
            note: `Local edge cache serving ${sold.wholesaleCdnGbps}G sold wholesale CDN pools`,
          },
        ].map((pool) => {
          const pct = pool.ownGbps > 0 ? Math.round((pool.soldGbps / pool.ownGbps) * 100) : 0;
          const free = Number((pool.ownGbps - pool.soldGbps).toFixed(2));
          return (
            <div key={pool.label} className="noc-card rounded-xl p-4 space-y-2.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold text-slate-100">{pool.label}</span>
                <span className={`font-mono text-xs font-bold tabular-nums ${pool.textAccent}`}>
                  {pool.soldGbps}G / {pool.ownGbps}G
                </span>
              </div>
              <div className="h-2 w-full overflow-hidden rounded bg-slate-800">
                <div
                  className={`h-full rounded ${pct > 95 ? 'bg-rose-500' : pool.accent}`}
                  style={{ width: `${Math.min(100, pct)}%` }}
                />
              </div>
              <div className="flex items-center justify-between font-mono text-[10px] text-slate-400">
                <span>{pct}% allocated</span>
                <span className={free < 0 ? 'font-bold text-rose-400' : 'text-emerald-400'}>
                  Free: {free >= 0 ? '+' : ''}
                  {free} Gbps
                </span>
              </div>
              <div className="text-[11px] text-slate-500">{pool.note}</div>
            </div>
          );
        })}
      </div>

      {/* Sources Table */}
      <div className="noc-card rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="relative min-w-[240px] flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Submarine, ITC, IIG, GGC, FNA, interface port..."
              className="w-full rounded-lg border border-slate-700/80 bg-[#080e1c] py-2 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(['ALL', 'IIG Transit', 'BDIX', 'CDN Cache'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold cursor-pointer ${
                  categoryFilter === cat
                    ? 'bg-cyan-600 text-white'
                    : 'border border-slate-700/80 bg-[#080e1c] text-slate-300 hover:border-cyan-500/40'
                }`}
              >
                {cat === 'ALL' ? 'All Categories' : cat}
              </button>
            ))}
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-3">Source Name &amp; Code</th>
                <th className="py-2.5 px-3">Category</th>
                <th className="py-2.5 px-3">Core Port / Media</th>
                <th className="py-2.5 px-3 text-right">Capacity (Gbps)</th>
                <th className="py-2.5 px-3 text-right">Unit Cost / Gbps</th>
                <th className="py-2.5 px-3 text-right">Monthly OPEX</th>
                <th className="py-2.5 pl-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredSources.map((src) => {
                const monthlyCost = Math.round(src.totalCapacityGbps * src.unitCostPerGbpsBdt);
                const perMbps = (src.unitCostPerGbpsBdt / 1000).toFixed(2);
                return (
                  <tr key={src.id} className="transition-colors hover:bg-slate-800/30">
                    <td className="py-3.5 pr-3 align-top">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-slate-100">{src.sourceName}</span>
                        <button
                          type="button"
                          onClick={() => handleToggleStatus(src)}
                          className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase cursor-pointer ${
                            src.status === 'Active'
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                              : 'border-slate-600 bg-slate-800 text-slate-400'
                          }`}
                        >
                          {src.status}
                        </button>
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                        {src.sourceCode} {src.notes ? `· ${src.notes}` : ''}
                      </div>
                    </td>

                    <td className="py-3.5 px-3 align-top">
                      <span
                        className={`inline-block rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                          src.category === 'IIG Transit'
                            ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                            : src.category === 'BDIX'
                              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                              : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                        }`}
                      >
                        {src.category}
                      </span>
                    </td>

                    <td className="py-3.5 px-3 align-top font-mono text-[11px] text-slate-300">
                      {src.interfacePort}
                    </td>

                    <td className="py-3.5 px-3 align-top text-right font-mono text-sm font-bold text-slate-100 tabular-nums">
                      {src.totalCapacityGbps} Gbps
                    </td>

                    <td className="py-3.5 px-3 align-top text-right font-mono tabular-nums">
                      <div className="text-slate-200">{formatBdt(src.unitCostPerGbpsBdt)}</div>
                      <div className="text-[10px] text-slate-500">৳{perMbps}/Mbps</div>
                    </td>

                    <td className="py-3.5 px-3 align-top text-right font-mono font-bold text-amber-300 tabular-nums">
                      {formatBdt(monthlyCost)}
                    </td>

                    <td className="py-3.5 pl-3 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditModal(src)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:border-cyan-500/50 cursor-pointer"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                        {confirmDeleteId === src.id ? (
                          <button
                            type="button"
                            onClick={() => handleDelete(src.id)}
                            className="rounded-md bg-rose-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-rose-500 cursor-pointer"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(src.id)}
                            className="rounded-md border border-slate-700 bg-slate-800/80 p-1.5 text-slate-400 hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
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

      {/* Add / Edit Source Modal */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="relative w-full max-w-xl rounded-2xl border border-slate-700/80 bg-[#0b1222] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-cyan-400">
                  <Server className="h-3.5 w-3.5" />
                  <span>Upstream / Cache Pool Entry</span>
                </div>
                <h3 className="mt-0.5 font-display text-base font-bold text-slate-100">
                  {editingSource ? `Edit ${editingSource.sourceName}` : '+ Add Upstream / Cache Source'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveSource} className="mt-5 space-y-4">
              {formError && (
                <div className="rounded-lg border border-rose-500/50 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                  {formError}
                </div>
              )}

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Source Name * (Submarine / ITC / IIG / GGC / FNA / Akamai)
                </label>
                <input
                  type="text"
                  required
                  value={form.sourceName}
                  onChange={(e) => setForm((f) => ({ ...f, sourceName: e.target.value }))}
                  placeholder="e.g. Mango Teleservices IIG / Google Global Cache (GGC)"
                  className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Category
                  </label>
                  <select
                    value={form.category}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, category: e.target.value as CapacityCategory }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="IIG Transit">IIG Transit</option>
                    <option value="BDIX">BDIX</option>
                    <option value="CDN Cache">CDN Cache</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Operational Status
                  </label>
                  <select
                    value={form.status}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, status: e.target.value as SourceStatus }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="Active">Active (Counted in Live Pool)</option>
                    <option value="Standby">Standby / Backup</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Total Capacity (Gbps) *
                  </label>
                  <input
                    type="number"
                    min="0.1"
                    step="0.5"
                    required
                    value={form.totalCapacityGbps}
                    onChange={(e) => setForm((f) => ({ ...f, totalCapacityGbps: e.target.value }))}
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Unit Cost (BDT per Gbps / month) *
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="500"
                    required
                    value={form.unitCostPerGbpsBdt}
                    onChange={(e) => setForm((f) => ({ ...f, unitCostPerGbpsBdt: e.target.value }))}
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Core Router Port / Cross-Connect Interface
                </label>
                <input
                  type="text"
                  value={form.interfacePort}
                  onChange={(e) => setForm((f) => ({ ...f, interfacePort: e.target.value }))}
                  placeholder="e.g. Core-CCR2216 · 100G-QSFP28-1/3"
                  className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Engineering Notes
                </label>
                <input
                  type="text"
                  value={form.notes}
                  onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
                  placeholder="Optional peering / submarine cable landing note"
                  className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              {/* Live Cost Preview */}
              <div className="flex items-center justify-between rounded-xl border border-cyan-500/30 bg-cyan-950/20 px-4 py-3">
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <Layers className="h-4 w-4 text-cyan-400" />
                  <span>Effective Cost: ৳{modalPreviewPerMbps}/Mbps</span>
                </div>
                <div className="text-right">
                  <div className="text-[10px] uppercase tracking-wider text-slate-400">
                    Monthly Source Cost
                  </div>
                  <div className="font-mono text-base font-bold text-cyan-300 tabular-nums">
                    {formatBdt(modalPreviewMonthlyCost)}
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{editingSource ? 'Update Source' : 'Add to Capacity Pool'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

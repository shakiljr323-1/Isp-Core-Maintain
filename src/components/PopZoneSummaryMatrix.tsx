import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowUpDown,
  BatteryCharging,
  ChevronRight,
  Cpu,
  Minus,
  Plus,
  Radio,
  Router,
  Search,
  Server,
  UserCheck,
  Users,
} from 'lucide-react';
import type {
  BillingCycleConfig,
  MikrotikRouter,
  OltDevice,
  PopStation,
  RadiusSessionLog,
  StaffAccount,
  Subscriber,
} from '../types';
import {
  buildEnrichedSubscribers,
  buildPopZoneMatrixRows,
  type PopZoneMatrixRow,
  type SubscriberDirectoryDrilldown,
  type SubscriberMatrixStatusFilter,
} from '../utils/popSubscriberMetrics';
import type { ExportColumnDef } from '../utils/enterpriseExport';
import { EnterpriseExportBar } from './EnterpriseExportBar';

interface PopZoneSummaryMatrixProps {
  companyName: string;
  subscribers: Subscriber[];
  popStations: PopStation[];
  routers: MikrotikRouter[];
  olts: OltDevice[];
  staff: StaffAccount[];
  sessionLogs: RadiusSessionLog[];
  billingCycle?: BillingCycleConfig;
  onDrillDown: (drilldown: SubscriberDirectoryDrilldown) => void;
  onOpenDirectory: () => void;
  onNotify?: (msg: string) => void;
}

type SortKey =
  | 'popName'
  | 'billCycleLabel'
  | 'total'
  | 'okActive'
  | 'online'
  | 'unpaid'
  | 'expired'
  | 'expiredUnlocked'
  | 'free'
  | 'locked'
  | 'noNidBlocked'
  | 'grace'
  | 'unverified'
  | 'disabled';

type QuickPopFilter = 'all' | 'fttx' | 'high-unpaid';

interface CounterPillProps {
  count: number;
  tone: 'neutral' | 'emerald' | 'cyan' | 'amber' | 'rose' | 'violet' | 'sky' | 'slate';
  pulse?: boolean;
  onClick: () => void;
  title: string;
}

const CounterPill: React.FC<CounterPillProps> = ({ count, tone, pulse, onClick, title }) => {
  const styles: Record<CounterPillProps['tone'], string> = {
    neutral:
      count > 0
        ? 'border-slate-500/35 bg-slate-700/30 text-slate-100 hover:border-cyan-400/60 hover:text-cyan-200'
        : 'border-slate-800/70 bg-slate-900/40 text-slate-600',
    emerald:
      count > 0
        ? 'border-emerald-400/35 bg-emerald-500/15 text-emerald-300 shadow-[0_0_12px_rgba(16,185,129,0.18)] hover:border-emerald-300/65'
        : 'border-slate-800/70 bg-slate-900/40 text-slate-600',
    cyan:
      count > 0
        ? 'border-cyan-400/40 bg-cyan-500/15 text-cyan-200 shadow-[0_0_14px_rgba(34,211,238,0.24)] hover:border-cyan-300/75'
        : 'border-slate-800/70 bg-slate-900/40 text-slate-600',
    amber:
      count > 0
        ? 'border-amber-400/40 bg-amber-500/15 text-amber-300 shadow-[0_0_12px_rgba(245,158,11,0.2)] hover:border-amber-300/70'
        : 'border-slate-800/70 bg-slate-900/40 text-slate-600',
    rose:
      count > 0
        ? 'border-rose-400/40 bg-rose-500/15 text-rose-300 shadow-[0_0_12px_rgba(244,63,94,0.22)] hover:border-rose-300/70'
        : 'border-slate-800/70 bg-slate-900/40 text-slate-600',
    violet:
      count > 0
        ? 'border-violet-400/35 bg-violet-500/15 text-violet-300 shadow-[0_0_10px_rgba(139,92,246,0.18)] hover:border-violet-300/65'
        : 'border-slate-800/70 bg-slate-900/40 text-slate-600',
    sky:
      count > 0
        ? 'border-sky-400/35 bg-sky-500/15 text-sky-300 shadow-[0_0_10px_rgba(56,189,248,0.18)] hover:border-sky-300/65'
        : 'border-slate-800/70 bg-slate-900/40 text-slate-600',
    slate:
      count > 0
        ? 'border-slate-500/40 bg-slate-600/25 text-slate-200 hover:border-slate-400/60'
        : 'border-slate-800/70 bg-slate-900/40 text-slate-600',
  };

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`inline-flex min-w-[38px] items-center justify-center gap-1.5 rounded-full border px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums transition-all cursor-pointer ${styles[tone]}`}
    >
      {pulse && count > 0 && (
        <span className="relative flex h-1.5 w-1.5 shrink-0">
          <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400 opacity-75" />
          <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-cyan-300" />
        </span>
      )}
      <span>{count}</span>
    </button>
  );
};

export const PopZoneSummaryMatrix: React.FC<PopZoneSummaryMatrixProps> = ({
  companyName,
  subscribers,
  popStations,
  routers,
  olts,
  staff,
  sessionLogs,
  billingCycle,
  onDrillDown,
  onOpenDirectory,
  onNotify,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [quickFilter, setQuickFilter] = useState<QuickPopFilter>('all');
  const [sortKey, setSortKey] = useState<SortKey>('total');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');
  const [expandedIds, setExpandedIds] = useState<Record<string, boolean>>({});
  const [selectedPopIds, setSelectedPopIds] = useState<Set<string>>(new Set());

  const enrichedSubscribers = useMemo(
    () => buildEnrichedSubscribers(subscribers, popStations, sessionLogs),
    [subscribers, popStations, sessionLogs]
  );

  const allRows = useMemo(
    () => buildPopZoneMatrixRows(enrichedSubscribers, popStations, routers, olts, staff, billingCycle),
    [enrichedSubscribers, popStations, routers, olts, staff, billingCycle]
  );

  const filteredRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = allRows.filter((row) => {
      if (quickFilter === 'fttx' && !row.isFttx) return false;
      if (quickFilter === 'high-unpaid' && !row.highUnpaidAlert) return false;
      if (!q) return true;
      return (
        row.popName.toLowerCase().includes(q) ||
        row.zone.toLowerCase().includes(q) ||
        row.code.toLowerCase().includes(q) ||
        row.city.toLowerCase().includes(q) ||
        row.routerName.toLowerCase().includes(q) ||
        row.zoneLeadName.toLowerCase().includes(q)
      );
    });

    return [...filtered].sort((a, b) => {
      const av = a[sortKey];
      const bv = b[sortKey];
      if (typeof av === 'number' && typeof bv === 'number') {
        return sortDir === 'asc' ? av - bv : bv - av;
      }
      return sortDir === 'asc'
        ? String(av).localeCompare(String(bv))
        : String(bv).localeCompare(String(av));
    });
  }, [allRows, quickFilter, searchQuery, sortDir, sortKey]);

  const selectedRows = useMemo(
    () => allRows.filter((r) => selectedPopIds.has(r.popId)),
    [allRows, selectedPopIds]
  );

  const grandTotals = useMemo(() => {
    return allRows.reduce(
      (acc, r) => ({
        total: acc.total + r.total,
        okActive: acc.okActive + r.okActive,
        online: acc.online + r.online,
        unpaid: acc.unpaid + r.unpaid,
        expired: acc.expired + r.expired,
        expiredUnlocked: acc.expiredUnlocked + r.expiredUnlocked,
        free: acc.free + r.free,
        locked: acc.locked + r.locked,
        noNidBlocked: acc.noNidBlocked + r.noNidBlocked,
        grace: acc.grace + r.grace,
        unverified: acc.unverified + r.unverified,
        disabled: acc.disabled + r.disabled,
        totalDueBdt: acc.totalDueBdt + r.totalDueBdt,
      }),
      {
        total: 0,
        okActive: 0,
        online: 0,
        unpaid: 0,
        expired: 0,
        expiredUnlocked: 0,
        free: 0,
        locked: 0,
        noNidBlocked: 0,
        grace: 0,
        unverified: 0,
        disabled: 0,
        totalDueBdt: 0,
      }
    );
  }, [allRows]);

  const visibleTotals = useMemo(() => {
    return filteredRows.reduce(
      (acc, r) => ({
        total: acc.total + r.total,
        okActive: acc.okActive + r.okActive,
        online: acc.online + r.online,
        unpaid: acc.unpaid + r.unpaid,
        expired: acc.expired + r.expired,
        expiredUnlocked: acc.expiredUnlocked + r.expiredUnlocked,
        free: acc.free + r.free,
        locked: acc.locked + r.locked,
        noNidBlocked: acc.noNidBlocked + r.noNidBlocked,
        grace: acc.grace + r.grace,
        unverified: acc.unverified + r.unverified,
        disabled: acc.disabled + r.disabled,
      }),
      {
        total: 0,
        okActive: 0,
        online: 0,
        unpaid: 0,
        expired: 0,
        expiredUnlocked: 0,
        free: 0,
        locked: 0,
        noNidBlocked: 0,
        grace: 0,
        unverified: 0,
        disabled: 0,
      }
    );
  }, [filteredRows]);

  const toggleSort = (key: SortKey) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'popName' || key === 'billCycleLabel' ? 'asc' : 'desc');
    }
  };

  const toggleExpand = (popId: string) =>
    setExpandedIds((prev) => ({ ...prev, [popId]: !prev[popId] }));

  const toggleRowSelect = (popId: string) => {
    setSelectedPopIds((prev) => {
      const next = new Set(prev);
      if (next.has(popId)) next.delete(popId);
      else next.add(popId);
      return next;
    });
  };

  const allVisibleSelected =
    filteredRows.length > 0 && filteredRows.every((r) => selectedPopIds.has(r.popId));

  const toggleSelectAllVisible = () => {
    setSelectedPopIds((prev) => {
      const next = new Set(prev);
      if (allVisibleSelected) {
        filteredRows.forEach((r) => next.delete(r.popId));
      } else {
        filteredRows.forEach((r) => next.add(r.popId));
      }
      return next;
    });
  };

  const triggerDrill = (row: PopZoneMatrixRow, statusFilter: SubscriberMatrixStatusFilter) => {
    onDrillDown({
      popId: row.popId,
      popName: row.popName,
      statusFilter,
      sourceLabel: `${row.popName} (${row.zone})`,
    });
  };

  const exportColumns: ExportColumnDef<PopZoneMatrixRow>[] = useMemo(
    () => [
      { header: 'POP / Area Name', accessor: (r) => `${r.popName} (${r.zone})`, width: 28 },
      { header: 'Bill Cycle', accessor: (r) => r.billCycleLabel, width: 15 },
      { header: 'Total', accessor: (r) => r.total, numeric: true },
      { header: 'OK (Active)', accessor: (r) => r.okActive, numeric: true },
      { header: 'Online', accessor: (r) => r.online, numeric: true },
      { header: 'Unpaid', accessor: (r) => r.unpaid, numeric: true },
      { header: 'Expired', accessor: (r) => r.expired, numeric: true },
      { header: 'Exp (Unlocked)', accessor: (r) => r.expiredUnlocked, numeric: true },
      { header: 'Free', accessor: (r) => r.free, numeric: true },
      { header: 'Locked', accessor: (r) => r.locked, numeric: true },
      { header: 'No NID', accessor: (r) => r.noNidBlocked, numeric: true },
      { header: 'Grace', accessor: (r) => r.grace, numeric: true },
      { header: 'Unverified', accessor: (r) => r.unverified, numeric: true },
      { header: 'Disabled', accessor: (r) => r.disabled, numeric: true },
    ],
    []
  );

  const buildExportSummary = (rows: PopZoneMatrixRow[]) => [
    { label: 'POPs', value: rows.length },
    { label: 'Grand Total', value: rows.reduce((s, r) => s + r.total, 0) },
    { label: 'Live Online', value: rows.reduce((s, r) => s + r.online, 0) },
    { label: 'Unpaid', value: rows.reduce((s, r) => s + r.unpaid, 0) },
    { label: 'Expired / Locked', value: rows.reduce((s, r) => s + r.expired + r.locked, 0) },
  ];

  const buildTotalsRow = (rows: PopZoneMatrixRow[]): Array<string | number> => [
    `TOTAL (${rows.length} POPs)`,
    'All Cycles',
    rows.reduce((s, r) => s + r.total, 0),
    rows.reduce((s, r) => s + r.okActive, 0),
    rows.reduce((s, r) => s + r.online, 0),
    rows.reduce((s, r) => s + r.unpaid, 0),
    rows.reduce((s, r) => s + r.expired, 0),
    rows.reduce((s, r) => s + r.expiredUnlocked, 0),
    rows.reduce((s, r) => s + r.free, 0),
    rows.reduce((s, r) => s + r.locked, 0),
    rows.reduce((s, r) => s + r.noNidBlocked, 0),
    rows.reduce((s, r) => s + r.grace, 0),
    rows.reduce((s, r) => s + r.unverified, 0),
    rows.reduce((s, r) => s + r.disabled, 0),
  ];

  const headerCols: Array<{ key: SortKey; label: string; align?: 'left' | 'center' }> = [
    { key: 'popName', label: 'POP / Area Name', align: 'left' },
    { key: 'billCycleLabel', label: 'Bill Cycle', align: 'left' },
    { key: 'total', label: 'Total', align: 'center' },
    { key: 'okActive', label: 'OK (Active)', align: 'center' },
    { key: 'online', label: 'Online', align: 'center' },
    { key: 'unpaid', label: 'Unpaid', align: 'center' },
    { key: 'expired', label: 'Expired', align: 'center' },
    { key: 'expiredUnlocked', label: 'Exp (Unlocked)', align: 'center' },
    { key: 'free', label: 'Free', align: 'center' },
    { key: 'locked', label: 'Locked', align: 'center' },
    { key: 'noNidBlocked', label: 'No NID', align: 'center' },
    { key: 'grace', label: 'Grace', align: 'center' },
    { key: 'unverified', label: 'Unverified', align: 'center' },
    { key: 'disabled', label: 'Disabled', align: 'center' },
  ];

  return (
    <div className="neu-obsidian-canvas rounded-2xl p-5 sm:p-6 space-y-6">
      {/* Header Row */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
            <Server className="h-3.5 w-3.5" />
            <span>NOC Operations Command · Multi-POP Matrix</span>
          </div>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            POP &amp; Zone Summary Matrix
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Click any POP/Area name or glowing status badge to drill directly into the Subscriber Directory pre-filtered for that exact segment.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenDirectory}
          className="glass-noc-btn inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-xl px-4 py-2 text-xs font-semibold text-cyan-300"
        >
          <Users className="h-3.5 w-3.5" />
          <span>Open Subscriber Directory</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Top KPI Ribbon — 5 Frosted Glass Summary Cards */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
        <button
          type="button"
          onClick={() => onDrillDown({ statusFilter: 'all', sourceLabel: 'All POPs' })}
          className="glass-noc-card rounded-xl p-4 text-left"
        >
          <div className="text-[11px] font-medium text-slate-400">Grand Total Subscribers</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-slate-100">
            {grandTotals.total.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-500">
            Across {allRows.length} POP / Area zones
          </div>
        </button>

        <button
          type="button"
          onClick={() => onDrillDown({ statusFilter: 'online', sourceLabel: 'All POPs' })}
          className="glass-noc-card rounded-xl p-4 text-left"
        >
          <div className="flex items-center justify-between text-[11px] font-medium text-cyan-300">
            <span>Live Online Sessions</span>
            <span className="relative flex h-2 w-2">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-cyan-400 opacity-75" />
              <span className="relative inline-flex h-2 w-2 rounded-full bg-cyan-300" />
            </span>
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-cyan-300">
            {grandTotals.online.toLocaleString()}
          </div>
          <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
            {grandTotals.total > 0
              ? `${Math.round((grandTotals.online / grandTotals.total) * 100)}% PPPoE active`
              : '0% online'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onDrillDown({ statusFilter: 'ok', sourceLabel: 'All POPs' })}
          className="glass-noc-card rounded-xl p-4 text-left"
        >
          <div className="text-[11px] font-medium text-emerald-300">Active / OK Accounts</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-emerald-400">
            {grandTotals.okActive.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Zero dues · Healthy billing status
          </div>
        </button>

        <button
          type="button"
          onClick={() => onDrillDown({ statusFilter: 'unpaid', sourceLabel: 'All POPs' })}
          className="glass-noc-card rounded-xl p-4 text-left"
        >
          <div className="text-[11px] font-medium text-amber-300">Unpaid Dues</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-amber-300">
            {grandTotals.unpaid.toLocaleString()}
          </div>
          <div className="mt-1 font-mono text-[11px] tabular-nums text-amber-400/80">
            ৳{grandTotals.totalDueBdt.toLocaleString()} outstanding
          </div>
        </button>

        <button
          type="button"
          onClick={() => onDrillDown({ statusFilter: 'locked', sourceLabel: 'All POPs' })}
          className="glass-noc-card col-span-2 rounded-xl p-4 text-left lg:col-span-1"
        >
          <div className="text-[11px] font-medium text-rose-300">Expired &amp; Locked</div>
          <div className="mt-1.5 font-mono text-2xl font-bold tabular-nums text-rose-400">
            {(grandTotals.expired + grandTotals.locked).toLocaleString()}
          </div>
          <div className="mt-1 font-mono text-[11px] tabular-nums text-slate-400">
            {grandTotals.expired} Expired · {grandTotals.locked} Locked
          </div>
        </button>
      </div>

      {/* Universal Multi-Format Export Toolbar */}
      <EnterpriseExportBar
        fileNamePrefix="pop_zone_summary_matrix"
        reportTitle="POP & Zone Summary Matrix"
        companyName={companyName}
        columns={exportColumns}
        selectedRows={selectedRows}
        filteredRows={filteredRows}
        allRows={allRows}
        buildSummary={buildExportSummary}
        buildTotalsRow={buildTotalsRow}
        onNotify={onNotify}
      />

      {/* Smart Controls: Recessed Neumorphic Search + Quick Filter Pills */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="neu-obsidian-well flex min-w-[260px] flex-1 max-w-md items-center gap-2.5 rounded-xl px-3.5 py-2">
          <Search className="h-4 w-4 text-slate-500 shrink-0" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Filter POP name, zone, core router, or duty engineer..."
            className="w-full bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              className="text-[11px] text-slate-400 hover:text-slate-200"
            >
              Clear
            </button>
          )}
        </div>

        <div className="neu-obsidian-well inline-flex flex-wrap items-center gap-1 rounded-xl p-1 text-xs">
          <button
            type="button"
            onClick={() => setQuickFilter('all')}
            className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 font-medium transition-colors ${
              quickFilter === 'all'
                ? 'bg-cyan-500/20 text-cyan-200'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            All POPs ({allRows.length})
          </button>
          <button
            type="button"
            onClick={() => setQuickFilter('fttx')}
            className={`whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 font-medium transition-colors ${
              quickFilter === 'fttx'
                ? 'bg-emerald-500/20 text-emerald-200'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            FTTx Zones ({allRows.filter((r) => r.isFttx).length})
          </button>
          <button
            type="button"
            onClick={() => setQuickFilter('high-unpaid')}
            className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 font-medium transition-colors ${
              quickFilter === 'high-unpaid'
                ? 'bg-amber-500/20 text-amber-200'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
            <span>High Unpaid Alert ({allRows.filter((r) => r.highUnpaidAlert).length})</span>
          </button>
        </div>
      </div>

      {/* Interactive POP Matrix Table inside Neumorphic Elevated Frame */}
      <div className="neu-obsidian-frame overflow-hidden rounded-2xl">
        <div className="max-h-[620px] overflow-auto">
          <table className="w-full min-w-[1260px] border-collapse text-left text-xs">
            <thead className="glass-noc-thead sticky top-0 z-20 text-[11px] font-semibold text-slate-300">
              <tr>
                <th className="w-10 px-3 py-3.5 text-center">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    aria-label="Select all visible POPs"
                    className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-900 accent-cyan-400"
                  />
                </th>
                <th className="w-9 px-1 py-3.5 text-center text-slate-500">+</th>
                {headerCols.map((col) => (
                  <th
                    key={col.key}
                    className={`px-2.5 py-3.5 whitespace-nowrap ${
                      col.align === 'center' ? 'text-center' : 'text-left'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className={`inline-flex items-center gap-1 transition-colors hover:text-cyan-300 ${
                        sortKey === col.key ? 'text-cyan-300' : 'text-slate-300'
                      }`}
                    >
                      <span>{col.label}</span>
                      <ArrowUpDown className="h-3 w-3 opacity-65" />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-800/70">
              {filteredRows.length === 0 ? (
                <tr>
                  <td colSpan={16} className="px-6 py-12 text-center">
                    <div className="text-sm font-medium text-slate-300">
                      No POPs match your current filter criteria.
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setSearchQuery('');
                        setQuickFilter('all');
                      }}
                      className="glass-noc-btn mt-3 rounded-lg px-4 py-1.5 text-xs font-medium text-cyan-300"
                    >
                      Reset POP Filters
                    </button>
                  </td>
                </tr>
              ) : (
                filteredRows.map((row) => {
                  const isExpanded = Boolean(expandedIds[row.popId]);
                  const isChecked = selectedPopIds.has(row.popId);
                  return (
                    <React.Fragment key={row.popId}>
                      <tr
                        className={`transition-colors ${
                          isChecked
                            ? 'bg-cyan-500/[0.08]'
                            : 'hover:bg-slate-800/35'
                        }`}
                      >
                        <td className="px-3 py-3 text-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleRowSelect(row.popId)}
                            aria-label={`Select ${row.popName}`}
                            className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-900 accent-cyan-400"
                          />
                        </td>
                        <td className="px-1 py-3 text-center">
                          <button
                            type="button"
                            onClick={() => toggleExpand(row.popId)}
                            title="Toggle POP router/OLT health & zone lead preview"
                            className="glass-noc-btn inline-flex h-6 w-6 items-center justify-center rounded-md text-slate-300 hover:text-cyan-300"
                          >
                            {isExpanded ? <Minus className="h-3.5 w-3.5" /> : <Plus className="h-3.5 w-3.5" />}
                          </button>
                        </td>

                        {/* POP / Area Name */}
                        <td className="px-2.5 py-3">
                          <button
                            type="button"
                            onClick={() => triggerDrill(row, 'all')}
                            className="group text-left"
                          >
                            <div className="flex items-center gap-2 font-semibold text-slate-100 group-hover:text-cyan-300">
                              <span>{row.popName}</span>
                              {row.highUnpaidAlert && (
                                <span className="rounded-full border border-amber-400/35 bg-amber-500/15 px-2 py-0.5 text-[10px] font-medium text-amber-300">
                                  Due Alert
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 text-[11px] text-slate-400">
                              {row.zone} · {row.city} · <span className="font-mono text-slate-500">{row.code}</span>
                            </div>
                          </button>
                        </td>

                        {/* Bill Cycle */}
                        <td className="px-2.5 py-3 whitespace-nowrap font-mono text-[11px] text-slate-300">
                          {row.billCycleLabel}
                        </td>

                        {/* Interactive Status Counter Badges */}
                        <td className="px-2 py-3 text-center">
                          <CounterPill
                            count={row.total}
                            tone="neutral"
                            title={`Inspect all ${row.total} subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'all')}
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <CounterPill
                            count={row.okActive}
                            tone="emerald"
                            title={`Inspect ${row.okActive} OK (Active) subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'ok')}
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <CounterPill
                            count={row.online}
                            tone="cyan"
                            pulse
                            title={`Inspect ${row.online} Live Online PPPoE sessions in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'online')}
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <CounterPill
                            count={row.unpaid}
                            tone="amber"
                            title={`Inspect ${row.unpaid} Unpaid subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'unpaid')}
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <CounterPill
                            count={row.expired}
                            tone="rose"
                            title={`Inspect ${row.expired} Expired subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'expired')}
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <CounterPill
                            count={row.expiredUnlocked}
                            tone="violet"
                            title={`Inspect ${row.expiredUnlocked} Expired (Unlocked) subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'expired-unlocked')}
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <CounterPill
                            count={row.free}
                            tone="sky"
                            title={`Inspect ${row.free} Free subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'free')}
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <CounterPill
                            count={row.locked}
                            tone="rose"
                            title={`Inspect ${row.locked} Locked subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'locked')}
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <CounterPill
                            count={row.noNidBlocked}
                            tone="amber"
                            title={`Inspect ${row.noNidBlocked} No-NID Blocked subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'no-nid')}
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <CounterPill
                            count={row.grace}
                            tone="violet"
                            title={`Inspect ${row.grace} Grace period subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'grace')}
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <CounterPill
                            count={row.unverified}
                            tone="slate"
                            title={`Inspect ${row.unverified} Unverified subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'unverified')}
                          />
                        </td>
                        <td className="px-2 py-3 text-center">
                          <CounterPill
                            count={row.disabled}
                            tone="slate"
                            title={`Inspect ${row.disabled} Disabled subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'disabled')}
                          />
                        </td>
                      </tr>

                      {/* Expandable POP Router/OLT Health & Zone Lead Quick-Preview Drawer */}
                      {isExpanded && (
                        <tr className="bg-[#060a14]/90">
                          <td colSpan={16} className="px-5 py-4">
                            <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                              {/* Router & Power Health */}
                              <div className="glass-noc-card rounded-xl p-3.5 space-y-2">
                                <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
                                  <span className="inline-flex items-center gap-1.5">
                                    <Router className="h-3.5 w-3.5 text-cyan-400" />
                                    Core BNG / NAS Router
                                  </span>
                                  <span className="font-mono text-[11px] text-emerald-400">
                                    {row.routerStatus}
                                  </span>
                                </div>
                                <div className="text-xs text-slate-300">
                                  {row.routerName} · <span className="font-mono text-slate-400">{row.routerIp}</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-400">
                                  <span className="inline-flex items-center gap-1">
                                    <Cpu className="h-3 w-3 text-cyan-400" />
                                    CPU {row.routerCpuLoad}%
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <Activity className="h-3 w-3 text-emerald-400" />
                                    {row.latencyMs}ms · {row.capacityLabel}
                                  </span>
                                  <span className="inline-flex items-center gap-1">
                                    <BatteryCharging className="h-3 w-3 text-amber-400" />
                                    UPS {row.upsBackupHours}h ({row.status})
                                  </span>
                                </div>
                              </div>

                              {/* Attached OLTs */}
                              <div className="glass-noc-card rounded-xl p-3.5 space-y-2">
                                <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
                                  <span className="inline-flex items-center gap-1.5">
                                    <Radio className="h-3.5 w-3.5 text-emerald-400" />
                                    OLT Optical Nodes ({row.olts.length})
                                  </span>
                                  <span className="text-[11px] text-slate-400">
                                    {row.isFttx ? 'FTTx PON Ready' : 'Metro Ethernet'}
                                  </span>
                                </div>
                                {row.olts.length === 0 ? (
                                  <div className="text-[11px] text-slate-500">
                                    No dedicated PON OLT bound to this POP yet.
                                  </div>
                                ) : (
                                  <div className="space-y-1.5">
                                    {row.olts.slice(0, 3).map((o) => (
                                      <div
                                        key={o.id}
                                        className="flex items-center justify-between text-[11px] text-slate-300"
                                      >
                                        <span className="truncate">
                                          {o.name} <span className="text-slate-500">({o.vendor})</span>
                                        </span>
                                        <span className="font-mono text-cyan-300 shrink-0">
                                          {o.activeOnus} ONUs · {o.totalPonPorts}P
                                        </span>
                                      </div>
                                    ))}
                                  </div>
                                )}
                              </div>

                              {/* Zone Lead & Action */}
                              <div className="glass-noc-card flex flex-col justify-between rounded-xl p-3.5 gap-3">
                                <div className="space-y-1">
                                  <div className="flex items-center justify-between text-xs font-semibold text-slate-200">
                                    <span className="inline-flex items-center gap-1.5">
                                      <UserCheck className="h-3.5 w-3.5 text-amber-400" />
                                      Zone Lead &amp; Collections
                                    </span>
                                    <span className="font-mono text-[11px] text-slate-400">
                                      {row.zoneLeadCode}
                                    </span>
                                  </div>
                                  <div className="text-xs text-slate-300">
                                    {row.zoneLeadName} · <span className="font-mono text-slate-400">{row.zoneLeadPhone}</span>
                                  </div>
                                  <div className="font-mono text-[11px] text-amber-300">
                                    Pending Zone Dues: ৳{row.totalDueBdt.toLocaleString()}
                                  </div>
                                </div>

                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    onClick={() => triggerDrill(row, 'all')}
                                    className="glass-noc-btn flex-1 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-cyan-300"
                                  >
                                    Inspect All ({row.total})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => triggerDrill(row, 'unpaid')}
                                    className="glass-noc-btn flex-1 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-amber-300"
                                  >
                                    Unpaid ({row.unpaid})
                                  </button>
                                </div>
                              </div>
                            </div>
                          </td>
                        </tr>
                      )}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>

            {/* Sticky Grand Total Footer */}
            {filteredRows.length > 0 && (
              <tfoot className="border-t border-cyan-500/25 bg-[#0b1326]/95 font-mono text-xs font-bold tabular-nums text-slate-100">
                <tr>
                  <td colSpan={3} className="px-3 py-3 text-left font-sans">
                    Grand Total ({filteredRows.length} POPs)
                  </td>
                  <td className="px-2.5 py-3 text-slate-400">All Cycles</td>
                  <td className="px-2 py-3 text-center text-slate-100">{visibleTotals.total}</td>
                  <td className="px-2 py-3 text-center text-emerald-300">{visibleTotals.okActive}</td>
                  <td className="px-2 py-3 text-center text-cyan-300">{visibleTotals.online}</td>
                  <td className="px-2 py-3 text-center text-amber-300">{visibleTotals.unpaid}</td>
                  <td className="px-2 py-3 text-center text-rose-300">{visibleTotals.expired}</td>
                  <td className="px-2 py-3 text-center text-violet-300">{visibleTotals.expiredUnlocked}</td>
                  <td className="px-2 py-3 text-center text-sky-300">{visibleTotals.free}</td>
                  <td className="px-2 py-3 text-center text-rose-300">{visibleTotals.locked}</td>
                  <td className="px-2 py-3 text-center text-amber-300">{visibleTotals.noNidBlocked}</td>
                  <td className="px-2 py-3 text-center text-violet-300">{visibleTotals.grace}</td>
                  <td className="px-2 py-3 text-center text-slate-300">{visibleTotals.unverified}</td>
                  <td className="px-2 py-3 text-center text-slate-400">{visibleTotals.disabled}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>
    </div>
  );
};

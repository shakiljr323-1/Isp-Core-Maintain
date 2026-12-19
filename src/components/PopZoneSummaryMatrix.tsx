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
  PortalRole,
  RadiusSessionLog,
  StaffAccount,
  Subscriber,
} from '../types';
import { PopDetailSummaryDrawer } from './PopDetailSummaryDrawer';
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
  token?: string | null;
  activeRole?: PortalRole;
  onRefreshParent?: () => void;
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

interface SheetMetricLinkProps {
  count: number;
  variant?: 'plain' | 'link' | 'underline' | 'amber' | 'rose';
  onClick: () => void;
  title: string;
}

const SheetMetricLink: React.FC<SheetMetricLinkProps> = ({
  count,
  variant = 'link',
  onClick,
  title,
}) => {
  const colorClass =
    count === 0
      ? variant === 'underline'
        ? 'text-sky-400/55 underline decoration-sky-400/40 underline-offset-2 hover:text-cyan-300'
        : variant === 'plain'
          ? 'text-slate-500 hover:text-slate-300'
          : 'text-sky-400/55 hover:text-cyan-300'
      : variant === 'plain'
        ? 'font-semibold text-slate-100 hover:text-cyan-300'
        : variant === 'underline'
          ? 'font-semibold text-sky-300 underline decoration-sky-400/75 underline-offset-2 hover:text-cyan-200'
          : variant === 'amber'
            ? 'font-semibold text-sky-300 hover:text-amber-300 hover:underline'
            : variant === 'rose'
              ? 'font-semibold text-sky-300 hover:text-rose-300 hover:underline'
              : 'font-semibold text-sky-300 hover:text-cyan-200 hover:underline';

  return (
    <button
      type="button"
      onClick={onClick}
      title={title}
      className={`inline-block w-full text-right font-mono text-[12px] tabular-nums transition-colors cursor-pointer ${colorClass}`}
    >
      {count}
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
  token,
  activeRole = 'system',
  onRefreshParent,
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
  const [active360PopId, setActive360PopId] = useState<string | null>(null);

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

  const numericHeaderCols: Array<{ key: SortKey; label: string; align?: 'left' | 'center' | 'right' }> = [
    { key: 'billCycleLabel', label: 'Bill Cycle', align: 'center' },
    { key: 'total', label: 'Total', align: 'center' },
    { key: 'okActive', label: '_ OK _', align: 'center' },
    { key: 'online', label: 'Online', align: 'center' },
    { key: 'unpaid', label: 'Unpaid', align: 'center' },
    { key: 'expired', label: 'Expired', align: 'center' },
    { key: 'expiredUnlocked', label: 'Expired (unlocked)', align: 'center' },
    { key: 'free', label: 'FREE', align: 'center' },
    { key: 'locked', label: 'Locked', align: 'center' },
    { key: 'noNidBlocked', label: 'NO NID Blocked', align: 'center' },
    { key: 'grace', label: 'Grace', align: 'center' },
    { key: 'unverified', label: 'Unverified', align: 'center' },
    { key: 'disabled', label: 'Disabled', align: 'center' },
  ];

  return (
    <div className="neu-obsidian-canvas rounded-2xl p-4 sm:p-5 space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
            <Server className="h-3.5 w-3.5" />
            <span>NOC Operations Command · POP / Area Matrix</span>
          </div>
          <h2 className="mt-0.5 font-display text-xl font-bold tracking-tight text-slate-100">
            POP &amp; Area Summary List
          </h2>
        </div>

        <button
          type="button"
          onClick={onOpenDirectory}
          className="glass-noc-btn inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-xl px-4 py-2 text-xs font-semibold text-cyan-300"
        >
          <Users className="h-3.5 w-3.5" />
          <span>Open User List</span>
          <ChevronRight className="h-3.5 w-3.5" />
        </button>
      </div>

      {/* Top KPI Ribbon — 5 Frosted Glass Summary Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <button
          type="button"
          onClick={() => onDrillDown({ statusFilter: 'all', sourceLabel: 'All POPs' })}
          className="glass-noc-card rounded-xl p-3.5 text-left"
        >
          <div className="text-[11px] font-medium text-slate-400">Grand Total Subscribers</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-100">
            {grandTotals.total.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            Across {allRows.length} POP / Area zones
          </div>
        </button>

        <button
          type="button"
          onClick={() => onDrillDown({ statusFilter: 'online', sourceLabel: 'All POPs' })}
          className="glass-noc-card rounded-xl p-3.5 text-left"
        >
          <div className="flex items-center justify-between text-[11px] font-medium text-cyan-300">
            <span>Live Online Sessions</span>
            <span className="h-2 w-2 rounded-full bg-cyan-400" />
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-cyan-300">
            {grandTotals.online.toLocaleString()}
          </div>
          <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
            {grandTotals.total > 0
              ? `${Math.round((grandTotals.online / grandTotals.total) * 100)}% PPPoE active`
              : '0% online'}
          </div>
        </button>

        <button
          type="button"
          onClick={() => onDrillDown({ statusFilter: 'ok', sourceLabel: 'All POPs' })}
          className="glass-noc-card rounded-xl p-3.5 text-left"
        >
          <div className="text-[11px] font-medium text-emerald-300">_ OK _ Active Accounts</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-400">
            {grandTotals.okActive.toLocaleString()}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            Zero dues · Healthy billing
          </div>
        </button>

        <button
          type="button"
          onClick={() => onDrillDown({ statusFilter: 'unpaid', sourceLabel: 'All POPs' })}
          className="glass-noc-card rounded-xl p-3.5 text-left"
        >
          <div className="text-[11px] font-medium text-amber-300">Unpaid Dues</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-300">
            {grandTotals.unpaid.toLocaleString()}
          </div>
          <div className="mt-0.5 font-mono text-[11px] tabular-nums text-amber-400/80">
            ৳{grandTotals.totalDueBdt.toLocaleString()} outstanding
          </div>
        </button>

        <button
          type="button"
          onClick={() => onDrillDown({ statusFilter: 'locked', sourceLabel: 'All POPs' })}
          className="glass-noc-card col-span-2 rounded-xl p-3.5 text-left lg:col-span-1"
        >
          <div className="text-[11px] font-medium text-rose-300">Expired &amp; Locked</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-rose-400">
            {(grandTotals.expired + grandTotals.locked).toLocaleString()}
          </div>
          <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
            {grandTotals.expired} Expired · {grandTotals.locked} Locked
          </div>
        </button>
      </div>

      {/* Spreadsheet Container: Centered Company Name + Copy/Excel/CSV/PDF + Search + Row & Column Grid */}
      <div className="glass-sheet-frame overflow-hidden">
        <div className="border-b border-slate-800/80 px-4 pt-3.5 pb-3 space-y-2.5">
          {/* Centered Company Title + Compact Export Buttons */}
          <EnterpriseExportBar
            layout="sheet"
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

          {/* Filter Strip (Left) + Inline Search: Input (Right) */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="neu-obsidian-well inline-flex flex-wrap items-center gap-1 rounded-lg p-0.5 text-[11.5px]">
              <button
                type="button"
                onClick={() => setQuickFilter('all')}
                className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 font-medium transition-colors ${
                  quickFilter === 'all'
                    ? 'bg-cyan-500/25 text-cyan-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                All POPs ({allRows.length})
              </button>
              <button
                type="button"
                onClick={() => setQuickFilter('fttx')}
                className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 font-medium transition-colors ${
                  quickFilter === 'fttx'
                    ? 'bg-emerald-500/25 text-emerald-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                FTTx Zones ({allRows.filter((r) => r.isFttx).length})
              </button>
              <button
                type="button"
                onClick={() => setQuickFilter('high-unpaid')}
                className={`inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 font-medium transition-colors ${
                  quickFilter === 'high-unpaid'
                    ? 'bg-amber-500/25 text-amber-200'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <AlertTriangle className="h-3 w-3 text-amber-400" />
                <span>High Unpaid ({allRows.filter((r) => r.highUnpaidAlert).length})</span>
              </button>
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <label
                htmlFor="pop-matrix-search"
                className="text-xs font-semibold text-slate-300 whitespace-nowrap"
              >
                Search:
              </label>
              <div className="neu-obsidian-well flex w-56 sm:w-64 items-center gap-1.5 rounded-md px-2.5 py-1.5">
                <Search className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                <input
                  id="pop-matrix-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="POP, area, router..."
                  className="w-full bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => setSearchQuery('')}
                    className="text-[10.5px] text-slate-400 hover:text-slate-200"
                  >
                    Clear
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Crisp Vertical & Horizontal Bordered Row/Column Matrix Table */}
        <div className="max-h-[640px] overflow-auto">
          <table className="glass-sheet-table min-w-[1260px] text-left">
            <thead className="sticky top-0 z-20">
              <tr>
                <th className="w-9 text-center">
                  <input
                    type="checkbox"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    aria-label="Select all visible POPs"
                    className="h-3.5 w-3.5 rounded border-slate-300 bg-slate-900 accent-cyan-300"
                  />
                </th>

                {/* POP/AREA Column */}
                <th className="min-w-[230px] text-center">
                  <button
                    type="button"
                    onClick={() => toggleSort('popName')}
                    className="inline-flex w-full items-center justify-between gap-1.5 text-white hover:text-cyan-100"
                  >
                    <span className="mx-auto">POP/AREA</span>
                    <ArrowUpDown className={`h-3 w-3 shrink-0 ${sortKey === 'popName' ? 'opacity-100 text-cyan-200' : 'opacity-65'}`} />
                  </button>
                </th>

                {/* Expand + Column directly beside POP/AREA */}
                <th className="w-9 text-center">
                  <span className="sr-only">Expand</span>
                  <ArrowUpDown className="mx-auto h-3 w-3 opacity-55" />
                </th>

                {numericHeaderCols.map((col) => (
                  <th
                    key={col.key}
                    className="text-center whitespace-nowrap"
                  >
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className="inline-flex w-full items-center justify-between gap-1 text-white hover:text-cyan-100"
                    >
                      <span className="mx-auto">{col.label}</span>
                      <ArrowUpDown
                        className={`h-3 w-3 shrink-0 ${
                          sortKey === col.key ? 'opacity-100 text-cyan-200' : 'opacity-60'
                        }`}
                      />
                    </button>
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {filteredRows.length === 0 ? (
                <tr className="glass-sheet-row">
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
                        className={`glass-sheet-row ${isChecked ? 'glass-sheet-row-selected' : ''}`}
                      >
                        <td className="text-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleRowSelect(row.popId)}
                            aria-label={`Select ${row.popName}`}
                            className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-900 accent-cyan-400"
                          />
                        </td>

                        {/* POP/AREA Clickable Underlined Link -> Opens POP 360° Live Summary (Camera, Stock, Staff GPS, Leads & IP Live) */}
                        <td className="whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => (token ? setActive360PopId(row.popId) : triggerDrill(row, 'all'))}
                            title={`Open POP 360° Live Summary for ${row.popName} (Camera, Stock, Staff Tracking, Sales Queries & IP Activation)`}
                            className="text-left font-medium text-sky-300 underline decoration-sky-400/70 underline-offset-2 hover:text-cyan-200 cursor-pointer"
                          >
                            {row.popName}
                          </button>
                          {row.highUnpaidAlert && (
                            <span
                              title="High unpaid ratio alert"
                              className="ml-2 font-mono text-[10px] font-semibold text-amber-400"
                            >
                              [Due Alert]
                            </span>
                          )}
                        </td>

                        {/* Square Blue/Cyan + / - Expand Button */}
                        <td className="text-center">
                          <button
                            type="button"
                            data-open={isExpanded ? 'true' : 'false'}
                            onClick={() => toggleExpand(row.popId)}
                            title="Toggle POP router/OLT health & zone lead details"
                            className="glass-sheet-plus-btn cursor-pointer"
                          >
                            {isExpanded ? <Minus className="h-3 w-3 stroke-[3]" /> : <Plus className="h-3 w-3 stroke-[3]" />}
                          </button>
                        </td>

                        {/* Bill Cycle */}
                        <td className="whitespace-nowrap text-center font-mono text-[11px] text-slate-300">
                          {row.billCycleLabel}
                        </td>

                        {/* Total */}
                        <td>
                          <SheetMetricLink
                            count={row.total}
                            variant="plain"
                            title={`Inspect all ${row.total} subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'all')}
                          />
                        </td>

                        {/* _ OK _ */}
                        <td>
                          <SheetMetricLink
                            count={row.okActive}
                            variant="link"
                            title={`Inspect ${row.okActive} OK (Active) subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'ok')}
                          />
                        </td>

                        {/* Online */}
                        <td>
                          <SheetMetricLink
                            count={row.online}
                            variant="plain"
                            title={`Inspect ${row.online} Live Online PPPoE sessions in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'online')}
                          />
                        </td>

                        {/* Unpaid */}
                        <td>
                          <SheetMetricLink
                            count={row.unpaid}
                            variant="amber"
                            title={`Inspect ${row.unpaid} Unpaid subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'unpaid')}
                          />
                        </td>

                        {/* Expired */}
                        <td>
                          <SheetMetricLink
                            count={row.expired}
                            variant="rose"
                            title={`Inspect ${row.expired} Expired subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'expired')}
                          />
                        </td>

                        {/* Expired (unlocked) */}
                        <td>
                          <SheetMetricLink
                            count={row.expiredUnlocked}
                            variant="link"
                            title={`Inspect ${row.expiredUnlocked} Expired (Unlocked) subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'expired-unlocked')}
                          />
                        </td>

                        {/* FREE */}
                        <td>
                          <SheetMetricLink
                            count={row.free}
                            variant="link"
                            title={`Inspect ${row.free} Free subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'free')}
                          />
                        </td>

                        {/* Locked (underlined like reference screenshot) */}
                        <td>
                          <SheetMetricLink
                            count={row.locked}
                            variant="underline"
                            title={`Inspect ${row.locked} Locked subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'locked')}
                          />
                        </td>

                        {/* NO NID Blocked */}
                        <td>
                          <SheetMetricLink
                            count={row.noNidBlocked}
                            variant="amber"
                            title={`Inspect ${row.noNidBlocked} No-NID Blocked subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'no-nid')}
                          />
                        </td>

                        {/* Grace */}
                        <td>
                          <SheetMetricLink
                            count={row.grace}
                            variant="link"
                            title={`Inspect ${row.grace} Grace period subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'grace')}
                          />
                        </td>

                        {/* Unverified */}
                        <td>
                          <SheetMetricLink
                            count={row.unverified}
                            variant="link"
                            title={`Inspect ${row.unverified} Unverified subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'unverified')}
                          />
                        </td>

                        {/* Disabled */}
                        <td>
                          <SheetMetricLink
                            count={row.disabled}
                            variant="link"
                            title={`Inspect ${row.disabled} Disabled subscribers in ${row.popName}`}
                            onClick={() => triggerDrill(row, 'disabled')}
                          />
                        </td>
                      </tr>

                      {/* Expandable POP Router/OLT Health & Zone Lead Quick-Preview Drawer */}
                      {isExpanded && (
                        <tr className="bg-[#060b16]/95">
                          <td colSpan={16} className="!p-4">
                            <div className="grid grid-cols-1 gap-3.5 lg:grid-cols-3">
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
                                    Zone: {row.zone} ({row.city}) · Pending Dues: ৳{row.totalDueBdt.toLocaleString()}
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
              <tfoot className="font-mono text-xs tabular-nums text-slate-100">
                <tr>
                  <td colSpan={3} className="text-left font-sans text-cyan-200">
                    Grand Total ({filteredRows.length} POPs)
                  </td>
                  <td className="text-center text-slate-400">All</td>
                  <td className="text-right text-slate-100">{visibleTotals.total}</td>
                  <td className="text-right text-emerald-300">{visibleTotals.okActive}</td>
                  <td className="text-right text-cyan-300">{visibleTotals.online}</td>
                  <td className="text-right text-amber-300">{visibleTotals.unpaid}</td>
                  <td className="text-right text-rose-300">{visibleTotals.expired}</td>
                  <td className="text-right text-violet-300">{visibleTotals.expiredUnlocked}</td>
                  <td className="text-right text-sky-300">{visibleTotals.free}</td>
                  <td className="text-right text-rose-300 underline decoration-rose-400/70 underline-offset-2">{visibleTotals.locked}</td>
                  <td className="text-right text-amber-300">{visibleTotals.noNidBlocked}</td>
                  <td className="text-right text-violet-300">{visibleTotals.grace}</td>
                  <td className="text-right text-slate-300">{visibleTotals.unverified}</td>
                  <td className="text-right text-slate-400">{visibleTotals.disabled}</td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {token && (
        <PopDetailSummaryDrawer
          popId={active360PopId}
          token={token}
          activeRole={activeRole}
          onClose={() => setActive360PopId(null)}
          onDrillSubscribers={(pid) => {
            const targetRow = allRows.find((r) => r.popId === pid);
            if (targetRow) triggerDrill(targetRow, 'all');
          }}
          onRefreshParent={onRefreshParent}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};

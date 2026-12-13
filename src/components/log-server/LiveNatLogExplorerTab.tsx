import React from 'react';
import {
  Activity,
  ChevronLeft,
  ChevronRight,
  Clock,
  Crosshair,
  Database,
  HardDrive,
  RefreshCw,
  Search,
  Server,
} from 'lucide-react';
import type { NatLogEntry, NatLogStorageHealth } from './types';
import { formatTimestampForZone } from './policeReportExport';

interface LiveNatLogExplorerTabProps {
  health: NatLogStorageHealth | null;
  logs: NatLogEntry[];
  total: number;
  page: number;
  totalPages: number;
  loading: boolean;
  search: string;
  onChangeSearch: (v: string) => void;
  protocolFilter: string;
  onChangeProtocolFilter: (v: string) => void;
  onPageChange: (nextPage: number) => void;
  onRefresh: () => void;
  onPingBridge: () => void;
  testingBridge: boolean;
  onQuickTraceRow: (row: NatLogEntry) => void;
}

export const LiveNatLogExplorerTab: React.FC<LiveNatLogExplorerTabProps> = ({
  health,
  logs,
  total,
  page,
  totalPages,
  loading,
  search,
  onChangeSearch,
  protocolFilter,
  onChangeProtocolFilter,
  onPageChange,
  onRefresh,
  onPingBridge,
  testingBridge,
  onQuickTraceRow,
}) => {
  const usagePct = health
    ? Math.min(100, Math.round((health.estimatedDiskUsageGb / Math.max(1, health.allocatedDiskGb)) * 100))
    : 0;

  return (
    <div className="space-y-6">
      {/* 1. Storage Health & Collector Status KPI Cards */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="glass-noc-card rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Collector Status</span>
            <Activity className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="flex items-baseline justify-between gap-2">
            <span
              className={`font-mono text-xl font-bold ${
                health?.collectorStatus === 'Online'
                  ? 'text-emerald-300'
                  : health?.collectorStatus === 'Offline'
                    ? 'text-rose-300'
                    : 'text-amber-300'
              }`}
            >
              {health?.collectorStatus || 'Sandbox'}
            </span>
            <button
              type="button"
              disabled={testingBridge}
              onClick={onPingBridge}
              className="text-[11px] font-semibold text-cyan-300 hover:text-cyan-200 disabled:opacity-50 cursor-pointer"
            >
              {testingBridge ? 'Testing...' : 'Ping Bridge'}
            </button>
          </div>
          <div className="text-[11px] text-slate-400">
            {health?.activeRoutersStreaming || 2} MikroTik BNG router(s) streaming
          </div>
        </div>

        <div className="glass-noc-card rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Logs Indexed Today</span>
            <Database className="h-4 w-4 text-amber-400" />
          </div>
          <div className="font-mono text-xl font-bold tabular-nums text-white">
            {(health?.logsIndexedToday || 0).toLocaleString('en-BD')}
          </div>
          <div className="font-mono text-[11px] text-slate-400 tabular-nums">
            Total Archive: {((health?.totalLogsStored || 0) / 1_000_000).toFixed(1)}M entries
          </div>
        </div>

        <div className="glass-noc-card rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>BTRC Retention Policy</span>
            <Clock className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="font-mono text-xl font-bold tabular-nums text-white">
            {health?.retentionDays || 180} Days
          </div>
          <div className="text-[11px] text-slate-400">
            Auto-prune daily · {health?.compressionRatio || '8.4:1 gzip'}
          </div>
        </div>

        <div className="glass-noc-card rounded-2xl p-4 space-y-2">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Estimated Disk Usage</span>
            <HardDrive className="h-4 w-4 text-violet-400" />
          </div>
          <div className="flex items-baseline justify-between">
            <span className="font-mono text-xl font-bold tabular-nums text-white">
              {health?.estimatedDiskUsageGb ?? 38.4} GB
            </span>
            <span className="font-mono text-[11px] text-slate-400 tabular-nums">
              / {health?.allocatedDiskGb ?? 120} GB ({usagePct}%)
            </span>
          </div>
          <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-cyan-400 to-amber-400"
              style={{ width: `${usagePct}%` }}
            />
          </div>
        </div>
      </div>

      {/* 2. Searchable, Filterable, Paginated Live NAT Logs Table */}
      <div className="neu-obsidian-frame rounded-2xl overflow-hidden">
        {/* Toolbar */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 p-4">
          <div className="flex flex-1 min-w-[240px] items-center gap-2 neu-obsidian-well rounded-xl px-3 py-2">
            <Search className="h-4 w-4 shrink-0 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => onChangeSearch(e.target.value)}
              placeholder="Search Private IP, Public IP, Port, Destination IP, or PPPoE user..."
              className="w-full bg-transparent text-xs text-white placeholder:text-slate-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div
              className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-[#060a14] p-1"
              role="group"
              aria-label="Filter protocol"
            >
              {(['ALL', 'TCP', 'UDP', 'ICMP'] as const).map((proto) => (
                <button
                  key={proto}
                  type="button"
                  onClick={() => onChangeProtocolFilter(proto)}
                  className={`rounded-lg px-2.5 py-1 text-[11px] font-semibold transition cursor-pointer ${
                    protocolFilter === proto
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {proto}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={onRefresh}
              className="glass-noc-btn inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-200 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin text-cyan-300' : ''}`} />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[880px] border-collapse text-left text-xs">
            <thead className="glass-noc-thead text-[11px] text-slate-400">
              <tr>
                <th className="px-4 py-3 font-semibold">Timestamp (BST)</th>
                <th className="px-4 py-3 font-semibold">Protocol</th>
                <th className="px-4 py-3 font-semibold">Private IP : Port</th>
                <th className="px-4 py-3 font-semibold">Public IP : Port</th>
                <th className="px-4 py-3 font-semibold">Destination IP : Port</th>
                <th className="px-4 py-3 font-semibold">Matched PPPoE User</th>
                <th className="px-4 py-3 font-semibold text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {loading && logs.length === 0 ? (
                Array.from({ length: 6 }).map((_, i) => (
                  <tr key={i}>
                    <td colSpan={7} className="px-4 py-3">
                      <div className="h-4 w-full animate-pulse rounded bg-slate-800/60" />
                    </td>
                  </tr>
                ))
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-slate-400">
                    No NAT log records match your search filters. Clear search or check your MikroTik Syslog stream.
                  </td>
                </tr>
              ) : (
                logs.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-800/35 transition-colors">
                    <td className="px-4 py-3 font-mono text-[11px] text-slate-300 tabular-nums whitespace-nowrap">
                      {formatTimestampForZone(row.timestampUtc, 'Asia/Dhaka')}
                    </td>
                    <td className="px-4 py-3 font-mono text-[11px] font-semibold">
                      <span
                        className={
                          row.protocol === 'TCP'
                            ? 'text-cyan-300'
                            : row.protocol === 'UDP'
                              ? 'text-amber-300'
                              : 'text-violet-300'
                        }
                      >
                        {row.protocol}
                      </span>
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-200 tabular-nums whitespace-nowrap">
                      {row.privateIp}:{row.privatePort}
                    </td>
                    <td className="px-4 py-3 font-mono font-semibold text-amber-300 tabular-nums whitespace-nowrap">
                      {row.publicIp}:{row.publicPort}
                    </td>
                    <td className="px-4 py-3 font-mono text-slate-300 tabular-nums whitespace-nowrap">
                      {row.destinationIp}:{row.destinationPort}
                    </td>
                    <td className="px-4 py-3">
                      <div className="font-mono font-semibold text-emerald-300">
                        {row.matchedPppoeUsername || 'Unmatched'}
                      </div>
                      <div className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                        <Server className="h-3 w-3 text-slate-500" />
                        <span>{row.routerName}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => onQuickTraceRow(row)}
                        className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200 hover:text-white whitespace-nowrap cursor-pointer"
                      >
                        <Crosshair className="h-3 w-3 text-amber-300" />
                        <span>Trace Notice</span>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 px-4 py-3 text-xs text-slate-400">
          <div className="font-mono tabular-nums">
            Showing {logs.length} of {total} indexed records · Page {page} of {totalPages}
          </div>
          <div className="inline-flex items-center gap-1.5">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="glass-noc-btn inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-200 disabled:opacity-40 cursor-pointer"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Prev</span>
            </button>
            <button
              type="button"
              disabled={page >= totalPages}
              onClick={() => onPageChange(page + 1)}
              className="glass-noc-btn inline-flex items-center gap-1 rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-200 disabled:opacity-40 cursor-pointer"
            >
              <span>Next</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

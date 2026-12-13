import React, { useMemo, useState } from 'react';
import {
  Ban,
  CheckCircle2,
  Clock,
  Search,
  ShieldAlert,
  Trash2,
  XCircle,
} from 'lucide-react';
import type {
  BlacklistDuration,
  BlacklistReason,
  FirewallBlacklistEntry,
  FirewallDevice,
} from './types';

interface BlacklistManagerTabProps {
  devices: FirewallDevice[];
  entries: FirewallBlacklistEntry[];
  busy: boolean;
  onRequestBlockIp: (payload: {
    cidr: string;
    targetScope: 'ALL' | string;
    duration: BlacklistDuration;
    reason: BlacklistReason;
  }) => void;
  onExtendEntry: (entryId: string, duration: BlacklistDuration) => Promise<void>;
  onUnblockEntry: (entryId: string) => Promise<void>;
}

const DURATION_OPTIONS: BlacklistDuration[] = ['1 Hour', '24 Hours', '7 Days', 'Permanent'];
const REASON_OPTIONS: BlacklistReason[] = [
  'DDoS SYN Flood',
  'Port Scanning',
  'Brute Force',
  'Abuse Notice',
  'UDP Amplification',
  'Manual NOC Block',
];

function formatRelativeOrDate(iso: string | null): string {
  if (!iso) return 'Never (Permanent)';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
}

export const BlacklistManagerTab: React.FC<BlacklistManagerTabProps> = ({
  devices,
  entries,
  busy,
  onRequestBlockIp,
  onExtendEntry,
  onUnblockEntry,
}) => {
  const [cidr, setCidr] = useState('');
  const [targetScope, setTargetScope] = useState<'ALL' | string>('ALL');
  const [duration, setDuration] = useState<BlacklistDuration>('24 Hours');
  const [reason, setReason] = useState<BlacklistReason>('DDoS SYN Flood');
  const [search, setSearch] = useState('');
  const [reasonFilter, setReasonFilter] = useState<string>('ALL');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cidr.trim()) return;
    onRequestBlockIp({
      cidr: cidr.trim(),
      targetScope,
      duration,
      reason,
    });
    setCidr('');
  };

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((entry) => {
      if (reasonFilter !== 'ALL' && entry.reason !== reasonFilter) return false;
      if (!q) return true;
      return (
        entry.cidr.toLowerCase().includes(q) ||
        entry.reason.toLowerCase().includes(q) ||
        entry.targetLabel.toLowerCase().includes(q) ||
        entry.addedBy.toLowerCase().includes(q)
      );
    });
  }, [entries, search, reasonFilter]);

  return (
    <div className="space-y-5">
      {/* Quick Block IP / Subnet Action Bar */}
      <form
        onSubmit={handleSubmit}
        className="rounded-2xl border border-slate-800/90 bg-[#090f1d] p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h3 className="text-sm font-semibold text-white">Quick Block IP / CIDR Subnet</h3>
            <p className="text-xs text-slate-400">
              Dispatch an immediate drop rule globally across all active firewalls or to a single edge appliance.
            </p>
          </div>
          <span className="font-mono text-[11px] text-slate-400">
            Format: 45.133.1.84 or 185.220.101.0/24
          </span>
        </div>

        <div className="grid gap-3 md:grid-cols-12">
          <div className="md:col-span-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-400">IP Address / CIDR</span>
              <input
                type="text"
                required
                value={cidr}
                onChange={(e) => setCidr(e.target.value)}
                placeholder="45.133.1.84 or /24"
                className="w-full rounded-xl border border-slate-800 bg-[#060a14] px-3 py-2.5 font-mono text-xs text-white placeholder-slate-500 focus:border-rose-400 focus:outline-none"
              />
            </label>
          </div>

          <div className="md:col-span-3">
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-400">Target Firewall</span>
              <select
                value={targetScope}
                onChange={(e) => setTargetScope(e.target.value)}
                className="w-full rounded-xl border border-slate-800 bg-[#060a14] px-3 py-2.5 text-xs text-white focus:border-amber-400 focus:outline-none"
              >
                <option value="ALL">All Active Firewalls ({devices.filter((d) => d.status !== 'Offline').length})</option>
                {devices.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.name} ({d.host})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="md:col-span-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-400">Duration</span>
              <select
                value={duration}
                onChange={(e) => setDuration(e.target.value as BlacklistDuration)}
                className="w-full rounded-xl border border-slate-800 bg-[#060a14] px-3 py-2.5 text-xs text-white focus:border-amber-400 focus:outline-none"
              >
                {DURATION_OPTIONS.map((opt) => (
                  <option key={opt} value={opt}>
                    {opt}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="md:col-span-2">
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-slate-400">Reason</span>
              <select
                value={reason}
                onChange={(e) => setReason(e.target.value as BlacklistReason)}
                className="w-full rounded-xl border border-slate-800 bg-[#060a14] px-3 py-2.5 text-xs text-white focus:border-amber-400 focus:outline-none"
              >
                {REASON_OPTIONS.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex items-end md:col-span-2">
            <button
              type="submit"
              disabled={busy || !cidr.trim()}
              className="inline-flex w-full items-center justify-center gap-1.5 rounded-xl bg-rose-500 px-3.5 py-2.5 text-xs font-bold text-white transition hover:bg-rose-400 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <Ban className="h-3.5 w-3.5" />
              <span>Block IP</span>
            </button>
          </div>
        </div>
      </form>

      {/* Search & Filter Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-md">
          <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search blocked IP, CIDR, reason, or operator..."
            className="w-full rounded-xl border border-slate-800 bg-[#090f1d] py-2 pl-9 pr-3 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={reasonFilter}
            onChange={(e) => setReasonFilter(e.target.value)}
            aria-label="Filter by block reason"
            className="rounded-xl border border-slate-800 bg-[#090f1d] px-3 py-2 text-xs text-slate-200 focus:border-amber-400 focus:outline-none"
          >
            <option value="ALL">All Reasons</option>
            {REASON_OPTIONS.map((r) => (
              <option key={r} value={r}>
                {r}
              </option>
            ))}
          </select>
          <span className="font-mono text-xs tabular-nums text-slate-400">
            {filtered.length} active {filtered.length === 1 ? 'rule' : 'rules'}
          </span>
        </div>
      </div>

      {/* Active Blocked IPs Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-800/90 bg-[#090f1d]">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800/90 bg-[#060a14] text-[11px] font-semibold text-slate-400">
                <th className="px-4 py-3">IP / CIDR</th>
                <th className="px-4 py-3">Reason &amp; Operator</th>
                <th className="px-4 py-3">Expiry / Duration</th>
                <th className="px-4 py-3 text-right">Matched Hits</th>
                <th className="px-4 py-3">Firewall Sync Status</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-10 text-center text-slate-400">
                    No active blocked IPs match your current filter.
                  </td>
                </tr>
              ) : (
                filtered.map((entry) => (
                  <tr key={entry.id} className="transition hover:bg-slate-800/30">
                    <td className="px-4 py-3 align-top">
                      <div className="font-mono text-sm font-semibold tabular-nums text-rose-300">
                        {entry.cidr}
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-400">{entry.targetLabel}</div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="font-medium text-white">{entry.reason}</div>
                      <div className="mt-0.5 text-[11px] text-slate-400">By {entry.addedBy}</div>
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="font-medium text-slate-200">{entry.duration}</div>
                      <div className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
                        {formatRelativeOrDate(entry.expiresAt)}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top text-right font-mono tabular-nums text-slate-200">
                      {entry.hitCount.toLocaleString()}
                    </td>
                    <td className="px-4 py-3 align-top">
                      <div className="space-y-1">
                        {entry.deviceSyncs.map((sync) => (
                          <div
                            key={sync.deviceId}
                            className="flex items-center gap-1.5 text-[11px]"
                            title={sync.detail || sync.state}
                          >
                            {sync.state === 'Synced' ? (
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                            ) : sync.state === 'Pending' ? (
                              <Clock className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                            ) : (
                              <XCircle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                            )}
                            <span className="truncate font-medium text-slate-200">{sync.deviceName}</span>
                            <span className="text-slate-500">·</span>
                            <span
                              className={
                                sync.state === 'Synced'
                                  ? 'text-emerald-400'
                                  : sync.state === 'Pending'
                                    ? 'text-amber-300'
                                    : 'text-rose-400'
                              }
                            >
                              {sync.state}
                            </span>
                          </div>
                        ))}
                      </div>
                    </td>
                    <td className="px-4 py-3 align-top text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {entry.duration !== 'Permanent' && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              void onExtendEntry(
                                entry.id,
                                entry.duration === '7 Days' ? 'Permanent' : '7 Days'
                              )
                            }
                            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition hover:border-amber-400 hover:text-amber-200 whitespace-nowrap cursor-pointer"
                          >
                            <ShieldAlert className="h-3 w-3" />
                            <span>{entry.duration === '7 Days' ? 'Make Perm' : 'Extend 7d'}</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => void onUnblockEntry(entry.id)}
                          className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 transition hover:bg-emerald-500/20 whitespace-nowrap cursor-pointer"
                        >
                          <Trash2 className="h-3 w-3" />
                          <span>Unblock</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

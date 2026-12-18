import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowLeft,
  ArrowUpDown,
  Check,
  Copy,
  Hash,
  KeyRound,
  MessageSquare,
  Minus,
  Plus,
  Power,
  RefreshCw,
  Search,
  Send,
  Server,
  ShieldCheck,
  User,
  Users,
  X,
} from 'lucide-react';
import { ispApi } from '../api/client';
import type {
  PackagePlan,
  PopStation,
  RadiusSessionLog,
  Subscriber,
} from '../types';
import {
  buildEnrichedSubscribers,
  matchesMatrixStatusFilter,
  MATRIX_STATUS_LABELS,
  type EnrichedSubscriberRecord,
  type SubscriberDirectoryDrilldown,
  type SubscriberMatrixStatusFilter,
} from '../utils/popSubscriberMetrics';
import type { ExportColumnDef } from '../utils/enterpriseExport';
import { EnterpriseExportBar } from './EnterpriseExportBar';

interface SubscriberDirectoryModuleProps {
  token: string | null;
  companyName: string;
  subscribers: Subscriber[];
  popStations: PopStation[];
  packages: PackagePlan[];
  sessionLogs: RadiusSessionLog[];
  initialDrilldown?: SubscriberDirectoryDrilldown | null;
  onClearDrilldown?: () => void;
  onBackToPopMatrix: () => void;
  onNotify?: (msg: string) => void;
  onRefresh?: () => void;
}

const STATUS_FILTER_OPTIONS: Array<{ key: SubscriberMatrixStatusFilter; label: string }> = [
  { key: 'ok', label: 'Active' },
  { key: 'online', label: 'Online' },
  { key: 'unpaid', label: 'Unpaid' },
  { key: 'expired', label: 'Expired' },
  { key: 'expired-unlocked', label: 'Exp (Unlocked)' },
  { key: 'locked', label: 'Locked' },
  { key: 'grace', label: 'Grace' },
  { key: 'no-nid', label: 'No NID' },
  { key: 'disabled', label: 'Disabled' },
];

function formatShortDate(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return d.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' });
}

function formatDateTime(iso?: string): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 16);
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export const SubscriberDirectoryModule: React.FC<SubscriberDirectoryModuleProps> = ({
  token,
  companyName,
  subscribers,
  popStations,
  packages,
  sessionLogs,
  initialDrilldown,
  onClearDrilldown,
  onBackToPopMatrix,
  onNotify,
  onRefresh,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [nameLookupQuery, setNameLookupQuery] = useState('');
  const [userIdLookupQuery, setUserIdLookupQuery] = useState('');
  const [pageSize, setPageSize] = useState<number | 'all'>(25);
  const [page, setPage] = useState(1);
  const [sortKey, setSortKey] = useState<
    'userId' | 'pppoeUsername' | 'fullName' | 'popName' | 'packageName' | 'balance' | 'nextBillingDate' | 'displayStatus'
  >('userId');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('asc');
  const [expandedSubIds, setExpandedSubIds] = useState<Record<string, boolean>>({});

  // Multi-select filter sets
  const [selectedPopIds, setSelectedPopIds] = useState<Set<string>>(new Set());
  const [selectedPackages, setSelectedPackages] = useState<Set<string>>(new Set());
  const [selectedStatuses, setSelectedStatuses] = useState<Set<SubscriberMatrixStatusFilter>>(new Set());

  // Multi-row table selection
  const [selectedSubIds, setSelectedSubIds] = useState<Set<string>>(new Set());

  // Inline quick action states
  const [copiedPhoneId, setCopiedPhoneId] = useState<string | null>(null);
  const [rebootingId, setRebootingId] = useState<string | null>(null);
  const [trafficModalSub, setTrafficModalSub] = useState<EnrichedSubscriberRecord | null>(null);
  const [trafficSamples, setTrafficSamples] = useState<Array<{ rx: number; tx: number }>>([]);
  const [resetModalSub, setResetModalSub] = useState<EnrichedSubscriberRecord | null>(null);
  const [resetPppoeSecret, setResetPppoeSecret] = useState('');
  const [resetWifiPassword, setResetWifiPassword] = useState('');
  const [resetOnuMac, setResetOnuMac] = useState('');
  const [resetBusy, setResetBusy] = useState(false);

  const [msgModalSub, setMsgModalSub] = useState<EnrichedSubscriberRecord | null>(null);
  const [msgChannel, setMsgChannel] = useState<'WhatsApp' | 'SMS'>('WhatsApp');
  const [msgText, setMsgText] = useState('');
  const [msgBusy, setMsgBusy] = useState(false);

  // Sync drill-down from POP Summary Matrix
  useEffect(() => {
    if (!initialDrilldown) return;
    if (initialDrilldown.popId) {
      setSelectedPopIds(new Set([initialDrilldown.popId]));
    } else {
      setSelectedPopIds(new Set());
    }
    if (initialDrilldown.statusFilter && initialDrilldown.statusFilter !== 'all') {
      setSelectedStatuses(new Set([initialDrilldown.statusFilter]));
    } else {
      setSelectedStatuses(new Set());
    }
    setPage(1);
  }, [initialDrilldown]);

  // Live traffic graph tick when traffic inspector modal is open
  useEffect(() => {
    if (!trafficModalSub) return;
    const baseRx = Math.max(2, trafficModalSub.subscriber.currentRxMbps || 18);
    const baseTx = Math.max(1, trafficModalSub.subscriber.currentTxMbps || 6);
    const seed = Array.from({ length: 18 }, (_, i) => ({
      rx: Number((baseRx * (0.72 + Math.sin(i * 0.65) * 0.22 + Math.random() * 0.14)).toFixed(1)),
      tx: Number((baseTx * (0.7 + Math.cos(i * 0.55) * 0.2 + Math.random() * 0.14)).toFixed(1)),
    }));
    setTrafficSamples(seed);

    const timer = window.setInterval(() => {
      setTrafficSamples((prev) => [
        ...prev.slice(1),
        {
          rx: Number((baseRx * (0.75 + Math.random() * 0.42)).toFixed(1)),
          tx: Number((baseTx * (0.72 + Math.random() * 0.4)).toFixed(1)),
        },
      ]);
    }, 1100);
    return () => window.clearInterval(timer);
  }, [trafficModalSub]);

  const allRecords = useMemo(
    () => buildEnrichedSubscribers(subscribers, popStations, sessionLogs),
    [subscribers, popStations, sessionLogs]
  );

  const availablePops = useMemo(() => {
    const map = new Map<string, string>();
    for (const r of allRecords) map.set(r.popId, r.popName);
    return Array.from(map.entries()).map(([id, name]) => ({ id, name }));
  }, [allRecords]);

  const availablePackages = useMemo(() => {
    const names = new Set<string>();
    packages.forEach((p) => names.add(p.name));
    allRecords.forEach((r) => names.add(r.subscriber.packageName));
    return Array.from(names).sort();
  }, [allRecords, packages]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const nameQ = nameLookupQuery.trim().toLowerCase();
    const uidQ = userIdLookupQuery.trim().toLowerCase();
    const matched = allRecords.filter((rec) => {
      const s = rec.subscriber;
      if (selectedPopIds.size > 0 && !selectedPopIds.has(rec.popId)) return false;
      if (selectedPackages.size > 0 && !selectedPackages.has(s.packageName)) return false;
      if (selectedStatuses.size > 0) {
        const matchesAny = Array.from(selectedStatuses).some((st) =>
          matchesMatrixStatusFilter(rec, st)
        );
        if (!matchesAny) return false;
      }
      if (nameQ && !s.fullName.toLowerCase().includes(nameQ)) return false;
      if (uidQ && !s.userId.toLowerCase().includes(uidQ)) return false;
      if (!q) return true;
      return (
        s.userId.toLowerCase().includes(q) ||
        s.pppoeUsername.toLowerCase().includes(q) ||
        s.fullName.toLowerCase().includes(q) ||
        s.phone.toLowerCase().includes(q) ||
        s.address.toLowerCase().includes(q) ||
        rec.popName.toLowerCase().includes(q) ||
        rec.flatLevel.toLowerCase().includes(q) ||
        rec.houseSector.toLowerCase().includes(q)
      );
    });

    return [...matched].sort((a, b) => {
      const dir = sortDir === 'asc' ? 1 : -1;
      if (sortKey === 'balance') {
        const ab = a.subscriber.walletBalance - a.subscriber.dueAmount;
        const bb = b.subscriber.walletBalance - b.subscriber.dueAmount;
        return (ab - bb) * dir;
      }
      const getVal = (r: EnrichedSubscriberRecord): string => {
        switch (sortKey) {
          case 'userId':
            return r.subscriber.userId;
          case 'pppoeUsername':
            return r.subscriber.pppoeUsername;
          case 'fullName':
            return r.subscriber.fullName;
          case 'popName':
            return r.popName;
          case 'packageName':
            return r.subscriber.packageName;
          case 'nextBillingDate':
            return r.subscriber.nextBillingDate || '';
          case 'displayStatus':
            return r.displayStatus;
          default:
            return r.subscriber.userId;
        }
      };
      return getVal(a).localeCompare(getVal(b)) * dir;
    });
  }, [
    allRecords,
    searchQuery,
    nameLookupQuery,
    userIdLookupQuery,
    selectedPackages,
    selectedPopIds,
    selectedStatuses,
    sortKey,
    sortDir,
  ]);

  const toggleSort = (
    key: 'userId' | 'pppoeUsername' | 'fullName' | 'popName' | 'packageName' | 'balance' | 'nextBillingDate' | 'displayStatus'
  ) => {
    if (sortKey === key) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortKey(key);
      setSortDir(key === 'balance' ? 'desc' : 'asc');
    }
  };

  const toggleExpandSub = (subId: string) =>
    setExpandedSubIds((prev) => ({ ...prev, [subId]: !prev[subId] }));

  const totalPages =
    pageSize === 'all' ? 1 : Math.max(1, Math.ceil(filteredRecords.length / pageSize));
  const safePage = Math.min(page, totalPages);

  const pagedRecords = useMemo(() => {
    if (pageSize === 'all') return filteredRecords;
    const start = (safePage - 1) * pageSize;
    return filteredRecords.slice(start, start + pageSize);
  }, [filteredRecords, pageSize, safePage]);

  const selectedRecords = useMemo(
    () => allRecords.filter((r) => selectedSubIds.has(r.subscriber.id)),
    [allRecords, selectedSubIds]
  );

  const toggleSetValue = <V,>(
    setter: React.Dispatch<React.SetStateAction<Set<V>>>,
    val: V
  ) => {
    setter((prev) => {
      const next = new Set(prev);
      if (next.has(val)) next.delete(val);
      else next.add(val);
      return next;
    });
    setPage(1);
  };

  const resetAllFilters = () => {
    setSearchQuery('');
    setNameLookupQuery('');
    setUserIdLookupQuery('');
    setSelectedPopIds(new Set());
    setSelectedPackages(new Set());
    setSelectedStatuses(new Set());
    setPage(1);
    onClearDrilldown?.();
  };

  const allPagedSelected =
    pagedRecords.length > 0 && pagedRecords.every((r) => selectedSubIds.has(r.subscriber.id));

  const toggleSelectAllPaged = () => {
    setSelectedSubIds((prev) => {
      const next = new Set(prev);
      if (allPagedSelected) {
        pagedRecords.forEach((r) => next.delete(r.subscriber.id));
      } else {
        pagedRecords.forEach((r) => next.add(r.subscriber.id));
      }
      return next;
    });
  };

  const handleCopyPhone = async (sub: Subscriber) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(sub.phone);
      }
      setCopiedPhoneId(sub.id);
      onNotify?.(`Copied ${sub.fullName}'s mobile (${sub.phone}) to clipboard.`);
      window.setTimeout(() => setCopiedPhoneId(null), 1600);
    } catch {
      onNotify?.(`Mobile: ${sub.phone}`);
    }
  };

  const handleRemoteCpeReboot = async (sub: Subscriber) => {
    if (!token) {
      onNotify?.('Sign in to send a remote CPE / ONU reboot command.');
      return;
    }
    setRebootingId(sub.id);
    try {
      const res = await ispApi.rebootTr069Router(token, sub.userId);
      onNotify?.(res.message || `Sent remote CPE reboot to ${sub.pppoeUsername}.`);
    } catch {
      try {
        const res = await ispApi.rebootOnu(token, sub.id);
        onNotify?.(res.message || `Sent OMCI ONU reboot to ${sub.pppoeUsername}.`);
      } catch (err) {
        onNotify?.(err instanceof Error ? err.message : 'Remote CPE reboot failed.');
      }
    } finally {
      setRebootingId(null);
    }
  };

  const openResetModal = (rec: EnrichedSubscriberRecord) => {
    setResetModalSub(rec);
    setResetPppoeSecret('');
    setResetWifiPassword('');
    setResetOnuMac(rec.subscriber.onuMac || '');
  };

  const handleApplyReset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetModalSub) return;
    if (!token) {
      onNotify?.('Sign in to apply PPPoE secret / Wi-Fi / MAC updates.');
      return;
    }
    setResetBusy(true);
    try {
      const sub = resetModalSub.subscriber;
      const updates: string[] = [];
      if (resetWifiPassword.trim()) {
        await ispApi.updateTr069Wifi(token, sub.userId, {
          ssid24: `${sub.pppoeUsername}-2.4G`,
          ssid5: `${sub.pppoeUsername}-5G`,
          wifiPassword: resetWifiPassword.trim(),
          wifiEnabled: true,
          pppoeSecret: resetPppoeSecret.trim() || undefined,
        });
        updates.push('Wi-Fi Password');
        if (resetPppoeSecret.trim()) updates.push('PPPoE Secret');
      } else if (resetPppoeSecret.trim()) {
        await ispApi.updateSubscriber(token, sub.id, { pppoeSecret: resetPppoeSecret.trim() });
        updates.push('PPPoE Secret');
      }
      if (resetOnuMac.trim() && resetOnuMac.trim() !== sub.onuMac) {
        await ispApi.updateSubscriber(token, sub.id, { onuMac: resetOnuMac.trim().toUpperCase() });
        updates.push('ONU/CPE MAC Binding');
      }
      if (updates.length === 0) {
        onNotify?.('Enter a new PPPoE secret, Wi-Fi password, or MAC address to update.');
      } else {
        onNotify?.(`Updated ${updates.join(' & ')} for ${sub.pppoeUsername}.`);
        setResetModalSub(null);
        onRefresh?.();
      }
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to update credentials/MAC.');
    } finally {
      setResetBusy(false);
    }
  };

  const openMsgModal = (rec: EnrichedSubscriberRecord) => {
    const sub = rec.subscriber;
    setMsgModalSub(rec);
    setMsgChannel('WhatsApp');
    setMsgText(
      sub.dueAmount > 0
        ? `Dear ${sub.fullName} (${sub.pppoeUsername}), your ${sub.packageName} due is ৳${sub.dueAmount}. Please clear payment before ${sub.nextBillingDate} to keep uninterrupted speed.`
        : `Hello ${sub.fullName} (${sub.pppoeUsername}), greetings from ${companyName} NOC. Your ${sub.packageName} connection is active.`
    );
  };

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!msgModalSub || !msgText.trim()) return;
    if (!token) {
      onNotify?.('Sign in to dispatch WhatsApp / SMS notifications.');
      return;
    }
    setMsgBusy(true);
    try {
      const res = await ispApi.sendSms(token, {
        userId: msgModalSub.subscriber.userId,
        message: msgText.trim(),
        channel: msgChannel,
      });
      onNotify?.(`Dispatched ${msgChannel} notification (${res.count} queued) to ${msgModalSub.subscriber.phone}.`);
      setMsgModalSub(null);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : `Failed to send ${msgChannel} message.`);
    } finally {
      setMsgBusy(false);
    }
  };

  const exportColumns: ExportColumnDef<EnrichedSubscriberRecord>[] = useMemo(
    () => [
      { header: 'SN', accessor: (_r, idx) => idx + 1, numeric: true, width: 6 },
      { header: 'Cust ID', accessor: (r) => r.subscriber.userId, width: 14 },
      { header: 'Username', accessor: (r) => r.subscriber.pppoeUsername, width: 18 },
      { header: 'Online', accessor: (r) => (r.isOnline ? 'Online' : 'Offline'), width: 10 },
      { header: 'Customer Name', accessor: (r) => r.subscriber.fullName, width: 22 },
      { header: 'POP / Area', accessor: (r) => r.popName, width: 20 },
      { header: 'Package', accessor: (r) => `${r.subscriber.packageName} (${r.subscriber.speedMbps}M)`, width: 20 },
      { header: 'Balance (BDT)', accessor: (r) => r.subscriber.walletBalance - r.subscriber.dueAmount, numeric: true, width: 14 },
      { header: 'Exp Date', accessor: (r) => r.subscriber.nextBillingDate, width: 13 },
      { header: 'Last Logout', accessor: (r) => formatDateTime(r.lastLogoutAt), width: 16 },
      { header: 'Created', accessor: (r) => formatShortDate(r.subscriber.createdAt), width: 13 },
      { header: 'Mobile', accessor: (r) => r.subscriber.phone, width: 15 },
      { header: 'Status', accessor: (r) => r.displayStatus, width: 11 },
      { header: 'Address', accessor: (r) => `${r.flatLevel} — ${r.houseSector}`, width: 28 },
    ],
    []
  );

  const buildExportSummary = (rows: EnrichedSubscriberRecord[]) => [
    { label: 'Subscribers', value: rows.length },
    { label: 'Live Online', value: rows.filter((r) => r.isOnline).length },
    { label: 'Active', value: rows.filter((r) => r.displayStatus === 'Active').length },
    {
      label: 'Total Dues',
      value: `BDT ${rows.reduce((s, r) => s + Math.max(0, r.subscriber.dueAmount), 0).toLocaleString()}`,
    },
  ];

  const hasActiveFilters =
    Boolean(searchQuery.trim()) ||
    Boolean(nameLookupQuery.trim()) ||
    Boolean(userIdLookupQuery.trim()) ||
    selectedPopIds.size > 0 ||
    selectedPackages.size > 0 ||
    selectedStatuses.size > 0;

  return (
    <div className="neu-obsidian-canvas rounded-2xl p-4 sm:p-5 space-y-4">
      {/* Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
            <Users className="h-3.5 w-3.5" />
            <span>Subscriber Operations · Live User List</span>
          </div>
          <h2 className="mt-0.5 font-display text-xl font-bold tracking-tight text-slate-100">
            User &amp; Subscriber List
          </h2>
        </div>

        <button
          type="button"
          onClick={onBackToPopMatrix}
          className="glass-noc-btn inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-xl px-4 py-2 text-xs font-semibold text-slate-200 hover:text-cyan-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Back to POP List</span>
        </button>
      </div>

      {/* Active Drill-Down Context Banner */}
      {initialDrilldown && (selectedPopIds.size > 0 || selectedStatuses.size > 0) && (
        <div className="glass-noc-card flex flex-wrap items-center justify-between gap-3 rounded-xl border-cyan-400/35 px-4 py-2 text-xs">
          <div className="flex flex-wrap items-center gap-2 text-slate-200">
            <Server className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
            <span className="font-semibold text-cyan-300">POP Filter Active:</span>
            {initialDrilldown.popName && (
              <span className="font-semibold text-sky-300">
                {initialDrilldown.popName}
              </span>
            )}
            {initialDrilldown.statusFilter && initialDrilldown.statusFilter !== 'all' && (
              <span className="font-semibold text-emerald-300">
                · {MATRIX_STATUS_LABELS[initialDrilldown.statusFilter]}
              </span>
            )}
            <span className="font-mono text-slate-400">
              ({filteredRecords.length} users)
            </span>
          </div>
          <button
            type="button"
            onClick={resetAllFilters}
            className="text-[11px] font-semibold text-cyan-300 hover:underline"
          >
            Clear Drill-Down
          </button>
        </div>
      )}

      {/* Spreadsheet Container: Centered Company Name + Copy/Excel/CSV/PDF + Filters + Search + Row & Column Grid */}
      <div className="glass-sheet-frame overflow-hidden">
        <div className="border-b border-slate-800/80 px-4 pt-3.5 pb-3 space-y-3">
          {/* Centered Company Title + Compact Export Buttons */}
          <EnterpriseExportBar
            layout="sheet"
            subtitle={`User & Subscriber Directory (${filteredRecords.length} matched)`}
            fileNamePrefix="subscriber_client_directory"
            reportTitle="Subscriber & Client Directory"
            companyName={companyName}
            columns={exportColumns}
            selectedRows={selectedRecords}
            filteredRows={filteredRecords}
            allRows={allRecords}
            buildSummary={buildExportSummary}
            onNotify={onNotify}
          />

          {/* Compact Filter Controls + Right-Aligned Search: Box */}
          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            {/* Entries-per-page Selector + Reset */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="text-slate-400 whitespace-nowrap">Show:</span>
              <div className="neu-obsidian-well inline-flex items-center rounded-md p-0.5 text-[11px] font-mono">
                {([25, 50, 100, 'all'] as const).map((opt) => (
                  <button
                    key={String(opt)}
                    type="button"
                    onClick={() => {
                      setPageSize(opt);
                      setPage(1);
                    }}
                    className={`rounded px-2 py-0.5 font-medium transition-colors ${
                      pageSize === opt
                        ? 'bg-cyan-500/25 text-cyan-200'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt === 'all' ? 'All' : opt}
                  </button>
                ))}
              </div>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="glass-sheet-export-btn text-rose-300"
                >
                  Reset Filters
                </button>
              )}
            </div>

            {/* Right-Aligned Search: Input */}
            <div className="flex items-center gap-2 ml-auto">
              <label
                htmlFor="user-directory-search"
                className="text-xs font-semibold text-slate-300 whitespace-nowrap"
              >
                Search:
              </label>
              <div className="neu-obsidian-well flex w-56 sm:w-72 items-center gap-1.5 rounded-md px-2.5 py-1.5">
                <Search className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                <input
                  id="user-directory-search"
                  type="text"
                  value={searchQuery}
                  onChange={(e) => {
                    setSearchQuery(e.target.value);
                    setPage(1);
                  }}
                  placeholder="ID, PPPoE, name, mobile, POP..."
                  className="w-full bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery('');
                      setPage(1);
                    }}
                    className="text-slate-400 hover:text-slate-200"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>

          {/* Interactive Filter Toggles: Status, POP/Area, Package */}
          <div className="space-y-2 border-t border-slate-800/70 pt-2.5 text-[11px]">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="mr-1 font-semibold text-slate-400">Status:</span>
              {STATUS_FILTER_OPTIONS.map((opt) => {
                const active = selectedStatuses.has(opt.key);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    onClick={() => toggleSetValue(setSelectedStatuses, opt.key)}
                    className={`whitespace-nowrap shrink-0 rounded border px-2 py-0.5 font-medium transition-colors ${
                      active
                        ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-200'
                        : 'border-slate-700/70 bg-slate-900/60 text-slate-400 hover:border-slate-500 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>

            <div className="grid grid-cols-1 gap-2 lg:grid-cols-2">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 font-semibold text-slate-400">POP/Area:</span>
                {availablePops.map((pop) => {
                  const active = selectedPopIds.has(pop.id);
                  return (
                    <button
                      key={pop.id}
                      type="button"
                      onClick={() => toggleSetValue(setSelectedPopIds, pop.id)}
                      className={`whitespace-nowrap shrink-0 rounded border px-2 py-0.5 font-medium transition-colors ${
                        active
                          ? 'border-emerald-400/60 bg-emerald-500/20 text-emerald-200'
                          : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                      }`}
                    >
                      {pop.name}
                    </button>
                  );
                })}
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="mr-1 font-semibold text-slate-400">Package:</span>
                {availablePackages.slice(0, 10).map((pkgName) => {
                  const active = selectedPackages.has(pkgName);
                  return (
                    <button
                      key={pkgName}
                      type="button"
                      onClick={() => toggleSetValue(setSelectedPackages, pkgName)}
                      className={`whitespace-nowrap shrink-0 rounded border px-2 py-0.5 font-medium transition-colors ${
                        active
                          ? 'border-sky-400/60 bg-sky-500/20 text-sky-200'
                          : 'border-slate-800 bg-slate-900/50 text-slate-400 hover:border-slate-600 hover:text-slate-200'
                      }`}
                    >
                      {pkgName}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        </div>

        {/* Quick Search Filter Bar — Real-Time Name & User ID Lookup */}
        <div className="flex flex-wrap items-center gap-2.5 border-b border-cyan-500/20 bg-[#070d1b]/90 px-4 py-2.5">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-cyan-300 whitespace-nowrap">
            <Search className="h-3.5 w-3.5 text-cyan-400" />
            <span>Quick Lookup</span>
          </span>

          <div className="neu-obsidian-well flex min-w-[185px] flex-1 max-w-xs items-center gap-1.5 rounded-md px-2.5 py-1.5">
            <Hash className="h-3.5 w-3.5 text-sky-400 shrink-0" />
            <input
              type="text"
              aria-label="Filter by User ID"
              value={userIdLookupQuery}
              onChange={(e) => {
                setUserIdLookupQuery(e.target.value);
                setPage(1);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setUserIdLookupQuery('');
                  setPage(1);
                }
              }}
              placeholder="Lookup User ID (e.g. ISP-1001)..."
              className="w-full bg-transparent font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
            />
            {userIdLookupQuery && (
              <button
                type="button"
                aria-label="Clear User ID filter"
                onClick={() => {
                  setUserIdLookupQuery('');
                  setPage(1);
                }}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="neu-obsidian-well flex min-w-[205px] flex-1 max-w-sm items-center gap-1.5 rounded-md px-2.5 py-1.5">
            <User className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
            <input
              type="text"
              aria-label="Filter by Customer Name"
              value={nameLookupQuery}
              onChange={(e) => {
                setNameLookupQuery(e.target.value);
                setPage(1);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setNameLookupQuery('');
                  setPage(1);
                }
              }}
              placeholder="Lookup Customer Name..."
              className="w-full bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
            />
            {nameLookupQuery && (
              <button
                type="button"
                aria-label="Clear Customer Name filter"
                onClick={() => {
                  setNameLookupQuery('');
                  setPage(1);
                }}
                className="text-slate-400 hover:text-slate-200"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          <div className="ml-auto flex items-center gap-2 text-[11px] font-mono tabular-nums text-slate-400">
            <span>
              Matched: <strong className="text-cyan-300">{filteredRecords.length}</strong> / {allRecords.length}
            </span>
            {(userIdLookupQuery || nameLookupQuery) && (
              <button
                type="button"
                onClick={() => {
                  setUserIdLookupQuery('');
                  setNameLookupQuery('');
                  setPage(1);
                }}
                className="glass-sheet-export-btn !py-0.5 !px-2 !text-[11px] text-amber-300"
              >
                Clear Lookup
              </button>
            )}
          </div>
        </div>

        {/* Crisp Row & Column Bordered Spreadsheet Table */}
        <div className="max-h-[640px] overflow-auto">
          <table className="glass-sheet-table min-w-[1440px] text-left">
            <thead className="sticky top-0 z-20">
              <tr>
                <th className="w-9 text-center">
                  <input
                    type="checkbox"
                    checked={allPagedSelected}
                    onChange={toggleSelectAllPaged}
                    aria-label="Select all visible subscribers"
                    className="h-3.5 w-3.5 rounded border-slate-300 bg-slate-900 accent-cyan-300"
                  />
                </th>
                <th className="w-11 text-center">SN</th>
                <th className="whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('userId')}
                    className="inline-flex w-full items-center justify-between gap-1 text-white hover:text-cyan-100"
                  >
                    <span>Cust ID</span>
                    <ArrowUpDown className={`h-3 w-3 ${sortKey === 'userId' ? 'opacity-100 text-cyan-200' : 'opacity-60'}`} />
                  </button>
                </th>
                <th className="w-9 text-center">+</th>
                <th className="whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('pppoeUsername')}
                    className="inline-flex w-full items-center justify-between gap-1 text-white hover:text-cyan-100"
                  >
                    <span>Username / CPE</span>
                    <ArrowUpDown className={`h-3 w-3 ${sortKey === 'pppoeUsername' ? 'opacity-100 text-cyan-200' : 'opacity-60'}`} />
                  </button>
                </th>
                <th className="whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('fullName')}
                    className="inline-flex w-full items-center justify-between gap-1 text-white hover:text-cyan-100"
                  >
                    <span>Customer Name</span>
                    <ArrowUpDown className={`h-3 w-3 ${sortKey === 'fullName' ? 'opacity-100 text-cyan-200' : 'opacity-60'}`} />
                  </button>
                </th>
                <th className="whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('popName')}
                    className="inline-flex w-full items-center justify-between gap-1 text-white hover:text-cyan-100"
                  >
                    <span>POP / Area</span>
                    <ArrowUpDown className={`h-3 w-3 ${sortKey === 'popName' ? 'opacity-100 text-cyan-200' : 'opacity-60'}`} />
                  </button>
                </th>
                <th className="whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('packageName')}
                    className="inline-flex w-full items-center justify-between gap-1 text-white hover:text-cyan-100"
                  >
                    <span>Package</span>
                    <ArrowUpDown className={`h-3 w-3 ${sortKey === 'packageName' ? 'opacity-100 text-cyan-200' : 'opacity-60'}`} />
                  </button>
                </th>
                <th className="whitespace-nowrap text-right">
                  <button
                    type="button"
                    onClick={() => toggleSort('balance')}
                    className="inline-flex w-full items-center justify-between gap-1 text-white hover:text-cyan-100"
                  >
                    <span className="ml-auto">Balance</span>
                    <ArrowUpDown className={`h-3 w-3 ${sortKey === 'balance' ? 'opacity-100 text-cyan-200' : 'opacity-60'}`} />
                  </button>
                </th>
                <th className="whitespace-nowrap">
                  <button
                    type="button"
                    onClick={() => toggleSort('nextBillingDate')}
                    className="inline-flex w-full items-center justify-between gap-1 text-white hover:text-cyan-100"
                  >
                    <span>Exp Date</span>
                    <ArrowUpDown className={`h-3 w-3 ${sortKey === 'nextBillingDate' ? 'opacity-100 text-cyan-200' : 'opacity-60'}`} />
                  </button>
                </th>
                <th className="whitespace-nowrap text-center">Mobile</th>
                <th className="whitespace-nowrap text-center">
                  <button
                    type="button"
                    onClick={() => toggleSort('displayStatus')}
                    className="inline-flex w-full items-center justify-between gap-1 text-white hover:text-cyan-100"
                  >
                    <span className="mx-auto">Status</span>
                    <ArrowUpDown className={`h-3 w-3 ${sortKey === 'displayStatus' ? 'opacity-100 text-cyan-200' : 'opacity-60'}`} />
                  </button>
                </th>
                <th className="whitespace-nowrap">Address</th>
                <th className="whitespace-nowrap text-center">Actions</th>
              </tr>
            </thead>

            <tbody>
              {pagedRecords.length === 0 ? (
                <tr className="glass-sheet-row">
                  <td colSpan={14} className="px-6 py-12 text-center">
                    <div className="text-sm font-medium text-slate-300">
                      No subscribers match the selected POP, package, or status filters.
                    </div>
                    <button
                      type="button"
                      onClick={resetAllFilters}
                      className="glass-noc-btn mt-3 rounded-lg px-4 py-1.5 text-xs font-medium text-cyan-300"
                    >
                      Show All Subscribers
                    </button>
                  </td>
                </tr>
              ) : (
                pagedRecords.map((rec, idx) => {
                  const sub = rec.subscriber;
                  const sn = (pageSize === 'all' ? 0 : (safePage - 1) * pageSize) + idx + 1;
                  const isChecked = selectedSubIds.has(sub.id);
                  const isExpanded = Boolean(expandedSubIds[sub.id]);
                  const netBalance = sub.walletBalance - sub.dueAmount;

                  const expTextClass =
                    rec.expiryState === 'expired'
                      ? 'text-rose-400'
                      : rec.expiryState === 'expiring'
                        ? 'text-amber-300'
                        : 'text-emerald-300';

                  const statusTextClass =
                    rec.displayStatus === 'Active'
                      ? 'text-emerald-400'
                      : rec.displayStatus === 'Grace'
                        ? 'text-amber-300'
                        : rec.displayStatus === 'Expired'
                          ? 'text-rose-400'
                          : rec.displayStatus === 'Locked'
                            ? 'text-rose-400 underline decoration-rose-400/70 underline-offset-2'
                            : 'text-slate-400';

                  return (
                    <React.Fragment key={sub.id}>
                      <tr
                        className={`glass-sheet-row ${isChecked ? 'glass-sheet-row-selected' : ''}`}
                      >
                        {/* Checkbox */}
                        <td className="text-center">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={() => toggleSetValue(setSelectedSubIds, sub.id)}
                            aria-label={`Select ${sub.fullName}`}
                            className="h-3.5 w-3.5 rounded border-slate-600 bg-slate-900 accent-cyan-400"
                          />
                        </td>

                        {/* SN */}
                        <td className="text-center font-mono text-[11px] tabular-nums text-slate-400">
                          {sn}
                        </td>

                        {/* Cust ID */}
                        <td className="whitespace-nowrap font-mono text-[12px] font-semibold text-sky-300">
                          <button
                            type="button"
                            onClick={() => toggleExpandSub(sub.id)}
                            className="underline decoration-sky-400/65 underline-offset-2 hover:text-cyan-200 cursor-pointer"
                          >
                            {sub.userId}
                          </button>
                        </td>

                        {/* + Expand Button */}
                        <td className="text-center">
                          <button
                            type="button"
                            data-open={isExpanded ? 'true' : 'false'}
                            onClick={() => toggleExpandSub(sub.id)}
                            title="Show live optical, IP, MAC, and billing details"
                            className="glass-sheet-plus-btn cursor-pointer"
                          >
                            {isExpanded ? <Minus className="h-3 w-3 stroke-[3]" /> : <Plus className="h-3 w-3 stroke-[3]" />}
                          </button>
                        </td>

                        {/* Username + Online indicator */}
                        <td className="whitespace-nowrap font-mono">
                          <div className="flex items-center gap-1.5">
                            <span
                              title={rec.isOnline ? 'PPPoE Online' : 'PPPoE Offline'}
                              className={`inline-block h-2 w-2 rounded-full shrink-0 ${
                                rec.isOnline ? 'bg-emerald-400' : 'bg-slate-600'
                              }`}
                            />
                            <span className="font-semibold text-slate-100">{sub.pppoeUsername}</span>
                          </div>
                        </td>

                        {/* Customer Name */}
                        <td className="whitespace-nowrap font-medium text-slate-100">
                          <span>{sub.fullName}</span>
                          {sub.vipPostpaid && (
                            <span className="ml-1.5 font-mono text-[10px] font-bold text-amber-300">
                              [VIP]
                            </span>
                          )}
                        </td>

                        {/* POP / Area */}
                        <td className="whitespace-nowrap text-sky-300">
                          {rec.popName}
                        </td>

                        {/* Package */}
                        <td className="whitespace-nowrap">
                          <span className="font-medium text-slate-200">{sub.packageName}</span>{' '}
                          <span className="font-mono text-[11px] text-cyan-300">({sub.speedMbps}M)</span>
                        </td>

                        {/* Balance */}
                        <td className="whitespace-nowrap text-right font-mono tabular-nums">
                          <span
                            className={`font-semibold ${
                              netBalance < 0
                                ? 'text-rose-400'
                                : netBalance > 0
                                  ? 'text-emerald-400'
                                  : 'text-slate-200'
                            }`}
                          >
                            {netBalance < 0
                              ? `-৳${Math.abs(netBalance).toLocaleString()}`
                              : `৳${netBalance.toLocaleString()}`}
                          </span>
                        </td>

                        {/* Exp Date */}
                        <td className={`whitespace-nowrap font-mono text-[11.5px] tabular-nums font-medium ${expTextClass}`}>
                          {formatShortDate(sub.nextBillingDate)}
                        </td>

                        {/* Mobile + Copy + WhatsApp/SMS */}
                        <td className="whitespace-nowrap">
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="font-mono text-[11.5px] text-slate-200">{sub.phone}</span>
                            <div className="inline-flex items-center gap-1">
                              <button
                                type="button"
                                onClick={() => handleCopyPhone(sub)}
                                title="Copy mobile number"
                                className="text-slate-400 hover:text-cyan-300"
                              >
                                {copiedPhoneId === sub.id ? (
                                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => openMsgModal(rec)}
                                title="Quick WhatsApp / SMS Trigger"
                                className="text-emerald-400 hover:text-emerald-300"
                              >
                                <MessageSquare className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </div>
                        </td>

                        {/* Status */}
                        <td className={`text-center whitespace-nowrap font-semibold ${statusTextClass}`}>
                          {rec.displayStatus}
                        </td>

                        {/* Address */}
                        <td className="max-w-[200px] truncate text-slate-300" title={`${rec.flatLevel} — ${rec.houseSector}`}>
                          {rec.flatLevel}, {rec.houseSector}
                        </td>

                        {/* Compact Inline CPE Actions */}
                        <td className="whitespace-nowrap text-center">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setTrafficModalSub(rec)}
                              title="Live PPPoE Traffic Graph"
                              className="glass-noc-btn inline-flex h-6 w-6 items-center justify-center rounded text-cyan-300 hover:text-cyan-200"
                            >
                              <Activity className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleRemoteCpeReboot(sub)}
                              disabled={rebootingId === sub.id}
                              title="Remote CPE / ONU Reboot"
                              className="glass-noc-btn inline-flex h-6 w-6 items-center justify-center rounded text-amber-300 hover:text-amber-200 disabled:opacity-40"
                            >
                              {rebootingId === sub.id ? (
                                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <Power className="h-3.5 w-3.5" />
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => openResetModal(rec)}
                              title="Reset PPPoE Secret / Wi-Fi Password / MAC"
                              className="glass-noc-btn inline-flex h-6 w-6 items-center justify-center rounded text-violet-300 hover:text-violet-200"
                            >
                              <KeyRound className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>

                      {/* Expandable Subscriber Telemetry & Session Details Drawer */}
                      {isExpanded && (
                        <tr className="bg-[#060b16]/95">
                          <td colSpan={14} className="!p-3.5">
                            <div className="grid grid-cols-1 gap-3 md:grid-cols-4 text-[11.5px]">
                              <div className="glass-noc-card rounded-lg p-3 space-y-1">
                                <div className="font-semibold text-cyan-300">Live PPPoE &amp; IP</div>
                                <div className="font-mono text-slate-200">IP: {sub.realPublicIp || sub.liveIp}</div>
                                <div className="font-mono text-slate-400">MAC: {sub.onuMac} · VLAN {sub.vlanId}</div>
                                <div className="font-mono text-emerald-400">
                                  {rec.isOnline
                                    ? `↓ ${sub.currentRxMbps.toFixed(1)} Mbps / ↑ ${sub.currentTxMbps.toFixed(1)} Mbps`
                                    : 'Session Offline'}
                                </div>
                              </div>

                              <div className="glass-noc-card rounded-lg p-3 space-y-1">
                                <div className="font-semibold text-emerald-300">Optical &amp; Session</div>
                                <div className="font-mono text-slate-200">ONU Rx: {sub.onuRxDbm.toFixed(2)} dBm ({sub.opticalHealth})</div>
                                <div className="font-mono text-slate-400">Last Logout: {formatDateTime(rec.lastLogoutAt)}</div>
                                <div className="font-mono text-slate-400">Joined: {formatShortDate(sub.createdAt)}</div>
                              </div>

                              <div className="glass-noc-card rounded-lg p-3 space-y-1">
                                <div className="font-semibold text-amber-300">Billing &amp; Expiry</div>
                                <div className="font-mono text-slate-200">Monthly Fee: ৳{sub.monthlyFee.toLocaleString()}</div>
                                <div className="font-mono text-slate-400">
                                  Due: ৳{sub.dueAmount.toLocaleString()} · Wallet: ৳{sub.walletBalance.toLocaleString()}
                                </div>
                                <div className={`font-mono ${expTextClass}`}>
                                  {rec.daysUntilExpiry < 0
                                    ? `${Math.abs(rec.daysUntilExpiry)} days overdue`
                                    : rec.daysUntilExpiry === 0
                                      ? 'Expires today'
                                      : `${rec.daysUntilExpiry} days remaining`}
                                </div>
                              </div>

                              <div className="glass-noc-card rounded-lg p-3 flex flex-col justify-between gap-2">
                                <div className="font-semibold text-slate-200">Full Installation Address</div>
                                <div className="text-slate-300">{rec.flatLevel} — {rec.houseSector}</div>
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => setTrafficModalSub(rec)}
                                    className="glass-noc-btn flex-1 rounded px-2 py-1 text-[11px] font-semibold text-cyan-300"
                                  >
                                    Traffic
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => openMsgModal(rec)}
                                    className="glass-noc-btn flex-1 rounded px-2 py-1 text-[11px] font-semibold text-emerald-300"
                                  >
                                    WhatsApp/SMS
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
          </table>
        </div>

        {/* Pagination Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 bg-[#080d1a] px-4 py-3 text-xs text-slate-400">
          <div className="font-mono tabular-nums">
            Showing{' '}
            <span className="text-slate-200">
              {filteredRecords.length === 0
                ? 0
                : pageSize === 'all'
                  ? 1
                  : (safePage - 1) * pageSize + 1}
              –
              {pageSize === 'all'
                ? filteredRecords.length
                : Math.min(safePage * pageSize, filteredRecords.length)}
            </span>{' '}
            of <span className="text-slate-200">{filteredRecords.length}</span> filtered subscribers
            {selectedSubIds.size > 0 && (
              <span className="ml-2 text-cyan-300">· {selectedSubIds.size} selected</span>
            )}
          </div>

          {pageSize !== 'all' && totalPages > 1 && (
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safePage <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="glass-noc-btn rounded-lg px-3 py-1 text-[11px] font-medium text-slate-200 disabled:opacity-40"
              >
                Prev
              </button>
              <span className="px-2 font-mono text-[11px] text-slate-300">
                Page {safePage} / {totalPages}
              </span>
              <button
                type="button"
                disabled={safePage >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="glass-noc-btn rounded-lg px-3 py-1 text-[11px] font-medium text-slate-200 disabled:opacity-40"
              >
                Next
              </button>
            </div>
          )}
        </div>
      </div>

      {/* MODAL 1: Live PPPoE Traffic Graph */}
      {trafficModalSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <div className="neu-obsidian-frame w-full max-w-xl rounded-2xl p-5 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <div className="text-[11px] font-medium text-cyan-400">Live PPPoE Queue Telemetry</div>
                <h3 className="mt-0.5 text-base font-bold text-slate-100">
                  {trafficModalSub.subscriber.fullName}{' '}
                  <span className="font-mono text-xs text-cyan-300">
                    ({trafficModalSub.subscriber.pppoeUsername})
                  </span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTrafficModalSub(null)}
                className="glass-noc-btn rounded-lg p-1.5 text-slate-400 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-3 gap-3 text-center">
              <div className="glass-noc-card rounded-xl p-3">
                <div className="text-[10px] text-slate-400">Live Download (Rx)</div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-cyan-300">
                  {(trafficSamples[trafficSamples.length - 1]?.rx ?? trafficModalSub.subscriber.currentRxMbps).toFixed(1)} Mbps
                </div>
              </div>
              <div className="glass-noc-card rounded-xl p-3">
                <div className="text-[10px] text-slate-400">Live Upload (Tx)</div>
                <div className="mt-1 font-mono text-lg font-bold tabular-nums text-emerald-300">
                  {(trafficSamples[trafficSamples.length - 1]?.tx ?? trafficModalSub.subscriber.currentTxMbps).toFixed(1)} Mbps
                </div>
              </div>
              <div className="glass-noc-card rounded-xl p-3">
                <div className="text-[10px] text-slate-400">Optical Rx / IP</div>
                <div className="mt-1 font-mono text-sm font-semibold tabular-nums text-amber-300">
                  {trafficModalSub.subscriber.onuRxDbm} dBm
                </div>
                <div className="font-mono text-[10px] text-slate-400">
                  {trafficModalSub.subscriber.liveIp} · VLAN {trafficModalSub.subscriber.vlanId}
                </div>
              </div>
            </div>

            {/* Real-time SVG Rx/Tx Graph */}
            <div className="neu-obsidian-well rounded-xl p-3">
              <svg viewBox="0 0 420 130" className="h-32 w-full">
                {[25, 55, 85, 115].map((y) => (
                  <line
                    key={y}
                    x1="0"
                    y1={y}
                    x2="420"
                    y2={y}
                    stroke="rgba(148,163,184,0.12)"
                    strokeDasharray="3 3"
                  />
                ))}
                {trafficSamples.length > 1 && (() => {
                  const maxVal = Math.max(
                    10,
                    ...trafficSamples.map((s) => Math.max(s.rx, s.tx))
                  );
                  const step = 420 / (trafficSamples.length - 1);
                  const rxPts = trafficSamples
                    .map((s, i) => `${(i * step).toFixed(1)},${(120 - (s.rx / maxVal) * 102).toFixed(1)}`)
                    .join(' ');
                  const txPts = trafficSamples
                    .map((s, i) => `${(i * step).toFixed(1)},${(120 - (s.tx / maxVal) * 102).toFixed(1)}`)
                    .join(' ');
                  return (
                    <>
                      <polyline
                        fill="none"
                        stroke="#22d3ee"
                        strokeWidth="2.2"
                        strokeLinejoin="round"
                        points={rxPts}
                      />
                      <polyline
                        fill="none"
                        stroke="#34d399"
                        strokeWidth="2"
                        strokeLinejoin="round"
                        points={txPts}
                      />
                    </>
                  );
                })()}
              </svg>
              <div className="mt-2 flex items-center justify-between text-[11px] font-mono text-slate-400">
                <span className="text-cyan-300">Cyan: Rx Download</span>
                <span className="text-emerald-300">Emerald: Tx Upload</span>
                <span>Uptime: {trafficModalSub.subscriber.uptime || 'Active'}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODAL 2: Password / MAC Reset */}
      {resetModalSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleApplyReset}
            className="neu-obsidian-frame w-full max-w-md rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <div className="text-[11px] font-medium text-violet-300">Remote Credential &amp; MAC Reset</div>
                <h3 className="mt-0.5 text-base font-bold text-slate-100">
                  {resetModalSub.subscriber.pppoeUsername} ({resetModalSub.subscriber.userId})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setResetModalSub(null)}
                className="glass-noc-btn rounded-lg p-1.5 text-slate-400 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-3">
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  New PPPoE Secret (Optional)
                </label>
                <input
                  type="text"
                  value={resetPppoeSecret}
                  onChange={(e) => setResetPppoeSecret(e.target.value)}
                  placeholder="Leave blank to keep current PPPoE secret"
                  className="neu-obsidian-well w-full rounded-xl px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  New CPE Wi-Fi Password (Optional, min 8 chars)
                </label>
                <input
                  type="text"
                  value={resetWifiPassword}
                  onChange={(e) => setResetWifiPassword(e.target.value)}
                  placeholder="Push new Wi-Fi password via TR-069 / ACS"
                  className="neu-obsidian-well w-full rounded-xl px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  ONU / CPE MAC Binding
                </label>
                <input
                  type="text"
                  value={resetOnuMac}
                  onChange={(e) => setResetOnuMac(e.target.value)}
                  placeholder="AA:BB:CC:DD:EE:FF"
                  className="neu-obsidian-well w-full rounded-xl px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setResetModalSub(null)}
                className="glass-noc-btn rounded-lg px-3.5 py-2 text-xs font-medium text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={resetBusy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {resetBusy ? 'Applying...' : 'Push Remote Update'}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL 3: Quick WhatsApp / SMS Trigger */}
      {msgModalSub && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSendMessage}
            className="neu-obsidian-frame w-full max-w-md rounded-2xl p-5 space-y-4"
          >
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <div className="text-[11px] font-medium text-emerald-400">Direct Subscriber Dispatch</div>
                <h3 className="mt-0.5 text-base font-bold text-slate-100">
                  {msgModalSub.subscriber.fullName} ·{' '}
                  <span className="font-mono text-xs text-slate-300">{msgModalSub.subscriber.phone}</span>
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setMsgModalSub(null)}
                className="glass-noc-btn rounded-lg p-1.5 text-slate-400 hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="neu-obsidian-well inline-flex rounded-lg p-0.5 text-xs">
              {(['WhatsApp', 'SMS'] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setMsgChannel(ch)}
                  className={`rounded-md px-3.5 py-1.5 font-medium transition-colors ${
                    msgChannel === ch
                      ? 'bg-emerald-500/20 text-emerald-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>

            <textarea
              rows={4}
              value={msgText}
              onChange={(e) => setMsgText(e.target.value)}
              className="neu-obsidian-well w-full rounded-xl p-3 text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
            />

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setMsgModalSub(null)}
                className="glass-noc-btn rounded-lg px-3.5 py-2 text-xs font-medium text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={msgBusy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                {msgBusy ? 'Sending...' : `Send ${msgChannel}`}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

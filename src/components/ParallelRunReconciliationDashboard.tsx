import React, { useMemo, useState } from 'react';
import {
  CheckCircle2,
  CreditCard,
  Download,
  GitCompare,
  RefreshCw,
  Search,
  Server,
  Upload,
  Wifi,
  Wrench,
} from 'lucide-react';
import { migrationApi } from '../api/client';
import {
  ExpressMigrationState,
  MigrationMfsTransactionRecord,
  MigrationPppoeSessionRecord,
} from '../types';

interface ParallelRunReconciliationDashboardProps {
  token: string;
  state: ExpressMigrationState;
  onStateUpdated: (next: ExpressMigrationState) => void;
  onNotifySuccess: (msg: string) => void;
  onNotifyError: (err: unknown) => void;
}

function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-BD')}`;
}

function formatTime(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' });
}

function formatDateLabel(dateStr: string): string {
  const today = new Date().toISOString().slice(0, 10);
  const yesterday = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
  if (dateStr === today) return `Today (${dateStr})`;
  if (dateStr === yesterday) return `Yesterday (${dateStr})`;
  return dateStr;
}

export const ParallelRunReconciliationDashboard: React.FC<ParallelRunReconciliationDashboardProps> = ({
  token,
  state,
  onStateUpdated,
  onNotifySuccess,
  onNotifyError,
}) => {
  const [sectionView, setSectionView] = useState<'both' | 'pppoe' | 'mfs'>('both');
  const [busyKey, setBusyKey] = useState<string | null>(null);

  // Side-by-side PPPoE filters
  const [pppoeSearch, setPppoeSearch] = useState('');
  const [pppoeRouterFilter, setPppoeRouterFilter] = useState('ALL');
  const [pppoeMatchFilter, setPppoeMatchFilter] = useState<'all' | 'mismatches' | 'matched'>('all');

  // Daily bKash / Nagad collection filters
  const [mfsChannelFilter, setMfsChannelFilter] = useState<'All' | 'bKash' | 'Nagad'>('All');
  const [mfsDateFilter, setMfsDateFilter] = useState<string>('ALL');
  const [mfsStatusFilter, setMfsStatusFilter] = useState<'all' | 'unreconciled' | 'matched'>('all');
  const [mfsSearch, setMfsSearch] = useState('');

  // Legacy MFS CSV import drawer
  const [showMfsImport, setShowMfsImport] = useState(false);
  const [mfsCsvText, setMfsCsvText] = useState('');
  const [mfsImportDate, setMfsImportDate] = useState(() => new Date().toISOString().slice(0, 10));

  const sessions: MigrationPppoeSessionRecord[] = state.pppoeSessions || [];
  const transactions: MigrationMfsTransactionRecord[] = state.mfsTransactions || [];

  const routerNames = useMemo(() => {
    const unique = Array.from(new Set(sessions.map((s) => s.routerName)));
    return unique.sort();
  }, [sessions]);

  const availableDates = useMemo(() => {
    const unique = Array.from(new Set(transactions.map((t) => t.date)));
    return unique.sort((a, b) => (a < b ? 1 : -1));
  }, [transactions]);

  const filteredSessions = useMemo(() => {
    const q = pppoeSearch.trim().toLowerCase();
    return sessions.filter((s) => {
      if (pppoeRouterFilter !== 'ALL' && s.routerName !== pppoeRouterFilter) return false;
      if (pppoeMatchFilter === 'mismatches' && s.matchState === 'Matched') return false;
      if (pppoeMatchFilter === 'matched' && s.matchState !== 'Matched') return false;
      if (!q) return true;
      return (
        s.pppoeUsername.toLowerCase().includes(q) ||
        s.userId.toLowerCase().includes(q) ||
        s.subscriberName.toLowerCase().includes(q) ||
        s.legacyIp.toLowerCase().includes(q) ||
        (s.portalIp || '').toLowerCase().includes(q) ||
        s.legacyMac.toLowerCase().includes(q) ||
        s.legacyProfile.toLowerCase().includes(q)
      );
    });
  }, [sessions, pppoeRouterFilter, pppoeMatchFilter, pppoeSearch]);

  const sessionStats = useMemo(() => {
    const total = sessions.length;
    const matched = sessions.filter((s) => s.matchState === 'Matched').length;
    const missing = sessions.filter((s) => s.matchState === 'Missing in Portal').length;
    const profileDiff = sessions.filter((s) => s.matchState === 'Profile Mismatch').length;
    const ipDiff = sessions.filter((s) => s.matchState === 'IP Mismatch').length;
    const mismatches = total - matched;
    const parityPct = total > 0 ? ((matched / total) * 100).toFixed(1) : '100.0';
    return { total, matched, missing, profileDiff, ipDiff, mismatches, parityPct };
  }, [sessions]);

  const filteredTransactions = useMemo(() => {
    const q = mfsSearch.trim().toLowerCase();
    return transactions.filter((t) => {
      if (mfsChannelFilter !== 'All' && t.channel !== mfsChannelFilter) return false;
      if (mfsDateFilter !== 'ALL' && t.date !== mfsDateFilter) return false;
      if (mfsStatusFilter === 'unreconciled' && t.status === 'Matched') return false;
      if (mfsStatusFilter === 'matched' && t.status !== 'Matched') return false;
      if (!q) return true;
      return (
        t.trxId.toLowerCase().includes(q) ||
        t.userId.toLowerCase().includes(q) ||
        t.subscriberName.toLowerCase().includes(q) ||
        t.msisdn.toLowerCase().includes(q)
      );
    });
  }, [transactions, mfsChannelFilter, mfsDateFilter, mfsStatusFilter, mfsSearch]);

  const mfsStats = useMemo(() => {
    const bKashTx = transactions.filter((t) => t.channel === 'bKash');
    const nagadTx = transactions.filter((t) => t.channel === 'Nagad');
    const unreconciledCount = transactions.filter((t) => t.status !== 'Matched').length;
    const matchedCount = transactions.length - unreconciledCount;

    const bKashVariance = Math.max(
      0,
      state.reconciliation.bKashLegacyBdt - state.reconciliation.bKashPortalBdt
    );
    const nagadVariance = Math.max(
      0,
      state.reconciliation.nagadLegacyBdt - state.reconciliation.nagadPortalBdt
    );
    const combinedVariance = bKashVariance + nagadVariance;

    const visibleLegacySum = filteredTransactions.reduce((sum, t) => sum + t.legacyAmountBdt, 0);
    const visiblePortalSum = filteredTransactions.reduce((sum, t) => sum + t.portalAmountBdt, 0);
    const visibleVarianceSum = filteredTransactions.reduce((sum, t) => sum + t.varianceBdt, 0);

    return {
      bKashCount: bKashTx.length,
      nagadCount: nagadTx.length,
      unreconciledCount,
      matchedCount,
      bKashVariance,
      nagadVariance,
      combinedVariance,
      visibleLegacySum,
      visiblePortalSum,
      visibleVarianceSum,
    };
  }, [transactions, filteredTransactions, state.reconciliation]);

  const handleSyncPppoe = async (sessionId?: string, syncAll = false) => {
    setBusyKey(syncAll ? 'pppoe-all' : `pppoe-${sessionId}`);
    try {
      const res = await migrationApi.syncPppoeSessions(token, {
        sessionId,
        syncAll,
        routerName: syncAll && pppoeRouterFilter !== 'ALL' ? pppoeRouterFilter : undefined,
      });
      onStateUpdated(res.state);
      onNotifySuccess(res.message);
    } catch (err) {
      onNotifyError(err);
    } finally {
      setBusyKey(null);
    }
  };

  const handleReconcileMfs = async (transactionId?: string, syncAll = false) => {
    setBusyKey(syncAll ? 'mfs-all' : `mfs-${transactionId}`);
    try {
      const res = await migrationApi.reconcileMfsTransactions(token, {
        transactionId,
        syncAll,
        channel: syncAll && mfsChannelFilter !== 'All' ? mfsChannelFilter : undefined,
      });
      onStateUpdated(res.state);
      onNotifySuccess(res.message);
    } catch (err) {
      onNotifyError(err);
    } finally {
      setBusyKey(null);
    }
  };

  const handleImportMfsCsv = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('mfs-import');
    try {
      const res = await migrationApi.importLegacyMfsCsv(token, {
        csvText: mfsCsvText,
        date: mfsImportDate,
      });
      onStateUpdated(res.state);
      setMfsCsvText('');
      setShowMfsImport(false);
      onNotifySuccess(res.message);
    } catch (err) {
      onNotifyError(err);
    } finally {
      setBusyKey(null);
    }
  };

  const handleExportMfsCsv = () => {
    const header = [
      'Date',
      'Time',
      'Channel',
      'TrxID',
      'UserID',
      'Subscriber',
      'MSISDN',
      'LegacyAmountBDT',
      'PortalAmountBDT',
      'VarianceBDT',
      'Status',
    ];
    const rows = filteredTransactions.map((t) =>
      [
        t.date,
        formatTime(t.paidAt),
        t.channel,
        t.trxId,
        t.userId,
        `"${t.subscriberName.replace(/"/g, '""')}"`,
        t.msisdn,
        t.legacyAmountBdt,
        t.portalAmountBdt,
        t.varianceBdt,
        t.status,
      ].join(',')
    );
    const csv = [header.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `parallel-run-mfs-reconciliation-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotifySuccess(`Exported ${filteredTransactions.length} bKash/Nagad reconciliation rows to CSV.`);
  };

  const statusTextTone = (matchState: MigrationPppoeSessionRecord['matchState']) => {
    if (matchState === 'Matched') return 'text-emerald-400';
    if (matchState === 'Missing in Portal') return 'text-rose-400';
    return 'text-amber-300';
  };

  return (
    <div className="mt-6 space-y-6 border-t border-slate-800 pt-5">
      {/* Dashboard Sub-Header & View Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
            <GitCompare className="h-4 w-4" />
            <span>Parallel Run Reconciliation Dashboard</span>
          </div>
          <h4 className="mt-0.5 text-sm font-semibold text-white">
            Live Session Parity &amp; Daily bKash / Nagad Settlement Verification
          </h4>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#060912] p-1 text-xs">
          {(
            [
              { key: 'both', label: 'Full Dashboard' },
              { key: 'pppoe', label: `PPPoE Sessions (${sessionStats.mismatches} diff)` },
              { key: 'mfs', label: `bKash / Nagad (${mfsStats.unreconciledCount} open)` },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setSectionView(tab.key)}
              className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1.5 font-medium transition-colors ${
                sectionView === tab.key
                  ? 'bg-cyan-500/20 text-cyan-300'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      {/* ===================================================================== */}
      {/* MODULE A: SIDE-BY-SIDE ACTIVE PPPoE SESSIONS COMPARISON TABLES        */}
      {/* ===================================================================== */}
      {(sectionView === 'both' || sectionView === 'pppoe') && (
        <div className="space-y-3">
          {/* Toolbar */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <Wifi className="h-4 w-4 text-cyan-400" />
                <span>Side-by-Side Active PPPoE Sessions (Legacy vs. Our Portal)</span>
              </div>
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-slate-400 font-mono tabular-nums">
                <span className="text-emerald-400">{sessionStats.matched} Matched</span>
                <span aria-hidden="true">·</span>
                <span className={sessionStats.missing > 0 ? 'text-rose-400' : 'text-slate-400'}>
                  {sessionStats.missing} Missing in Portal
                </span>
                <span aria-hidden="true">·</span>
                <span className={sessionStats.profileDiff > 0 ? 'text-amber-300' : 'text-slate-400'}>
                  {sessionStats.profileDiff} Profile Diff
                </span>
                <span aria-hidden="true">·</span>
                <span className={sessionStats.ipDiff > 0 ? 'text-amber-300' : 'text-slate-400'}>
                  {sessionStats.ipDiff} IP Diff
                </span>
                <span aria-hidden="true">·</span>
                <span className="text-cyan-300">{sessionStats.parityPct}% Sample Parity</span>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={pppoeSearch}
                  onChange={(e) => setPppoeSearch(e.target.value)}
                  placeholder="Search PPPoE, IP, MAC..."
                  className="w-48 rounded-lg border border-slate-800 bg-[#060912] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <select
                value={pppoeRouterFilter}
                onChange={(e) => setPppoeRouterFilter(e.target.value)}
                aria-label="Filter by BNG router"
                className="rounded-lg border border-slate-800 bg-[#060912] px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
              >
                <option value="ALL">All BNG Routers ({routerNames.length})</option>
                {routerNames.map((r) => (
                  <option key={r} value={r}>
                    {r}
                  </option>
                ))}
              </select>

              <div className="flex items-center rounded-lg border border-slate-800 bg-[#060912] p-0.5 text-xs">
                {(
                  [
                    { key: 'all', label: 'All' },
                    { key: 'mismatches', label: 'Mismatches' },
                    { key: 'matched', label: 'Matched' },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.key}
                    type="button"
                    onClick={() => setPppoeMatchFilter(tab.key)}
                    className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 transition-colors ${
                      pppoeMatchFilter === tab.key
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              {sessionStats.mismatches > 0 && (
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={() => void handleSyncPppoe(undefined, true)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${busyKey === 'pppoe-all' ? 'animate-spin' : ''}`} />
                  {busyKey === 'pppoe-all'
                    ? 'Syncing...'
                    : `Sync All Mismatched (${sessionStats.mismatches})`}
                </button>
              )}
            </div>
          </div>

          {/* Side-by-Side Split Tables */}
          {filteredSessions.length === 0 ? (
            <div className="rounded-lg border border-slate-800 bg-[#060912] p-6 text-center text-xs text-slate-400">
              <p>No active PPPoE sessions match the current search or router filter.</p>
              <button
                type="button"
                onClick={() => {
                  setPppoeSearch('');
                  setPppoeRouterFilter('ALL');
                  setPppoeMatchFilter('all');
                }}
                className="mt-2.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                Reset Session Filters
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
              {/* LEFT TABLE: LEGACY SYSTEM ACTIVE PPPoE SESSIONS */}
              <div className="overflow-hidden rounded-lg border border-slate-800 bg-[#060912]">
                <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/80 px-4 py-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-slate-100">
                    <Server className="h-3.5 w-3.5 text-slate-400" />
                    <span>Legacy Router / RADIUS Sessions</span>
                  </div>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                    {state.preCutoverSnapshot.legacyRadiusIp} · {filteredSessions.length} shown
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                    <thead className="border-b border-slate-800/90 bg-slate-950/80 text-[11px] text-slate-400">
                      <tr>
                        <th className="px-3.5 py-2.5 font-medium">PPPoE User / BNG</th>
                        <th className="px-3.5 py-2.5 font-medium">Framed IP &amp; MAC</th>
                        <th className="px-3.5 py-2.5 font-medium">Legacy Profile</th>
                        <th className="px-3.5 py-2.5 text-right font-medium">Uptime / Live</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {filteredSessions.map((sess) => {
                        const hasDiff = sess.matchState !== 'Matched';
                        return (
                          <tr
                            key={`legacy-${sess.id}`}
                            className={`transition-colors ${
                              hasDiff ? 'bg-amber-950/15 hover:bg-amber-950/25' : 'hover:bg-slate-900/40'
                            }`}
                          >
                            <td className="px-3.5 py-2.5">
                              <div className="font-mono font-medium text-slate-100">
                                {sess.pppoeUsername}
                              </div>
                              <div className="text-[11px] text-slate-400">
                                {sess.userId} · {sess.routerName}
                              </div>
                            </td>
                            <td className="px-3.5 py-2.5 font-mono tabular-nums">
                              <div className="text-slate-200">{sess.legacyIp}</div>
                              <div className="text-[11px] text-slate-500">{sess.legacyMac}</div>
                            </td>
                            <td className="px-3.5 py-2.5 font-mono text-[11px] text-emerald-300">
                              {sess.legacyProfile}
                            </td>
                            <td className="px-3.5 py-2.5 text-right font-mono tabular-nums">
                              <div className="text-slate-200">{sess.legacyUptime}</div>
                              <div className="text-[11px] text-slate-500">
                                {sess.rxMbps.toFixed(1)}↓ / {sess.txMbps.toFixed(1)}↑ Mbps
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* RIGHT TABLE: OUR PORTAL ACTIVE PPPoE SESSIONS */}
              <div className="overflow-hidden rounded-lg border border-slate-800 bg-[#060912]">
                <div className="flex items-center justify-between border-b border-slate-800 bg-slate-900/80 px-4 py-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-cyan-300">
                    <Wifi className="h-3.5 w-3.5 text-cyan-400" />
                    <span>Our Portal RADIUS Sessions</span>
                  </div>
                  <span className="font-mono text-[11px] text-cyan-300/80 tabular-nums">
                    {state.preCutoverSnapshot.portalRadiusIp} · {filteredSessions.length} shown
                  </span>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full min-w-[540px] border-collapse text-left text-xs">
                    <thead className="border-b border-slate-800/90 bg-slate-950/80 text-[11px] text-slate-400">
                      <tr>
                        <th className="px-3.5 py-2.5 font-medium">Portal Session &amp; Parity</th>
                        <th className="px-3.5 py-2.5 font-medium">Portal IP &amp; MAC</th>
                        <th className="px-3.5 py-2.5 font-medium">Portal Profile</th>
                        <th className="px-3.5 py-2.5 text-right font-medium">Sync Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {filteredSessions.map((sess) => {
                        const isMatched = sess.matchState === 'Matched';
                        const ipDiffers = sess.portalIp !== sess.legacyIp;
                        const profileDiffers = sess.portalProfile !== sess.legacyProfile;
                        return (
                          <tr
                            key={`portal-${sess.id}`}
                            className={`transition-colors ${
                              !isMatched ? 'bg-amber-950/15 hover:bg-amber-950/25' : 'hover:bg-slate-900/40'
                            }`}
                          >
                            <td className="px-3.5 py-2.5">
                              <div className="font-mono font-medium text-slate-100">
                                {sess.pppoeUsername}
                              </div>
                              <div className={`text-[11px] font-medium ${statusTextTone(sess.matchState)}`}>
                                {sess.matchState}
                              </div>
                            </td>
                            <td className="px-3.5 py-2.5 font-mono tabular-nums">
                              <div className={ipDiffers ? 'text-amber-300' : 'text-cyan-300'}>
                                {sess.portalIp || 'Not synced'}
                              </div>
                              <div className="text-[11px] text-slate-500">
                                {sess.portalMac || '—'}
                              </div>
                            </td>
                            <td
                              className={`px-3.5 py-2.5 font-mono text-[11px] ${
                                profileDiffers ? 'text-amber-300' : 'text-cyan-300'
                              }`}
                            >
                              {sess.portalProfile || 'Not mapped'}
                            </td>
                            <td className="px-3.5 py-2.5 text-right">
                              {isMatched ? (
                                <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Matched
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  disabled={busyKey !== null}
                                  onClick={() => void handleSyncPppoe(sess.id, false)}
                                  className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md border border-cyan-500/40 bg-cyan-950/40 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-900/50 disabled:opacity-50"
                                >
                                  <Wrench className="h-3 w-3" />
                                  {busyKey === `pppoe-${sess.id}` ? 'Syncing...' : 'Sync Session'}
                                </button>
                              )}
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
        </div>
      )}

      {/* ===================================================================== */}
      {/* MODULE B: DAILY COLLECTION RECONCILIATION (bKash & Nagad LEDGER)      */}
      {/* ===================================================================== */}
      {(sectionView === 'both' || sectionView === 'mfs') && (
        <div className="space-y-4 border-t border-slate-800/80 pt-5">
          {/* Header & Primary Controls */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div>
              <div className="flex items-center gap-2 text-sm font-semibold text-white">
                <CreditCard className="h-4 w-4 text-cyan-400" />
                <span>Daily Collection Reconciliation Module (bKash &amp; Nagad Transactions)</span>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                Line-by-line TrxID settlement matching between legacy merchant exports and your live portal ledger.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowMfsImport((v) => !v)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                <Upload className="h-3.5 w-3.5" />
                {showMfsImport ? 'Close Import' : 'Import Legacy CSV'}
              </button>
              <button
                type="button"
                onClick={handleExportMfsCsv}
                disabled={filteredTransactions.length === 0}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-40"
              >
                <Download className="h-3.5 w-3.5" />
                Export CSV
              </button>
              {mfsStats.unreconciledCount > 0 && (
                <button
                  type="button"
                  disabled={busyKey !== null}
                  onClick={() => void handleReconcileMfs(undefined, true)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-cyan-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${busyKey === 'mfs-all' ? 'animate-spin' : ''}`} />
                  {busyKey === 'mfs-all'
                    ? 'Reconciling...'
                    : `Reconcile All MFS (${mfsStats.unreconciledCount})`}
                </button>
              )}
            </div>
          </div>

          {/* Flat 4-Column Settlement Strip (Single Elevation, Hairline Dividers) */}
          <div className="grid grid-cols-1 divide-y divide-slate-800 rounded-lg border border-slate-800 bg-[#060912] sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
            <div className="p-3.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>bKash Settlement</span>
                <span className="font-mono text-[11px]">{mfsStats.bKashCount} Trx</span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between font-mono tabular-nums">
                <span className="text-sm font-semibold text-white">
                  {formatBdt(state.reconciliation.bKashPortalBdt)}
                </span>
                <span
                  className={`text-xs font-medium ${
                    mfsStats.bKashVariance === 0 ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {mfsStats.bKashVariance === 0
                    ? 'Balanced'
                    : `-${formatBdt(mfsStats.bKashVariance)}`}
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                Legacy Export: {formatBdt(state.reconciliation.bKashLegacyBdt)}
              </div>
            </div>

            <div className="p-3.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span>Nagad Settlement</span>
                <span className="font-mono text-[11px]">{mfsStats.nagadCount} Trx</span>
              </div>
              <div className="mt-1.5 flex items-baseline justify-between font-mono tabular-nums">
                <span className="text-sm font-semibold text-white">
                  {formatBdt(state.reconciliation.nagadPortalBdt)}
                </span>
                <span
                  className={`text-xs font-medium ${
                    mfsStats.nagadVariance === 0 ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {mfsStats.nagadVariance === 0
                    ? 'Balanced'
                    : `-${formatBdt(mfsStats.nagadVariance)}`}
                </span>
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                Legacy Export: {formatBdt(state.reconciliation.nagadLegacyBdt)}
              </div>
            </div>

            <div className="p-3.5">
              <div className="text-xs text-slate-400">Combined MFS Variance</div>
              <div
                className={`mt-1.5 font-mono text-sm font-semibold tabular-nums ${
                  mfsStats.combinedVariance === 0 ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {mfsStats.combinedVariance === 0
                  ? '৳0 (100% Balanced)'
                  : `-${formatBdt(mfsStats.combinedVariance)} Unmatched`}
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-slate-500 tabular-nums">
                bKash + Nagad live daily gap
              </div>
            </div>

            <div className="p-3.5">
              <div className="text-xs text-slate-400">TrxID Reconciliation Status</div>
              <div className="mt-1.5 font-mono text-sm font-semibold tabular-nums text-white">
                {mfsStats.matchedCount} / {transactions.length} Matched
              </div>
              <div
                className={`mt-0.5 font-mono text-[11px] tabular-nums ${
                  mfsStats.unreconciledCount === 0 ? 'text-emerald-400' : 'text-amber-300'
                }`}
              >
                {mfsStats.unreconciledCount === 0
                  ? 'Zero open MFS exceptions'
                  : `${mfsStats.unreconciledCount} transaction(s) pending sync`}
              </div>
            </div>
          </div>

          {/* Optional Legacy MFS Settlement CSV Importer */}
          {showMfsImport && (
            <form
              onSubmit={handleImportMfsCsv}
              className="space-y-3 rounded-lg border border-cyan-500/35 bg-[#08101f] p-4"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <div className="text-xs font-semibold text-white">
                    Import Legacy bKash / Nagad Statement CSV
                  </div>
                  <div className="text-[11px] text-slate-400">
                    Format: <code className="font-mono text-cyan-300">channel,trxId,userId,subscriberName,msisdn,amountBdt</code> (duplicate TrxIDs are automatically skipped)
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setMfsCsvText(
                      [
                        'bKash,BKS9Z77M10A,AMB-44801,Nabila Enterprise,01712-901234,1500',
                        'Nagad,NGD77881234Z,AMB-44819,Tarequl Islam,01914-552011,1000',
                      ].join('\n')
                    )
                  }
                  className="rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:bg-slate-800"
                >
                  Load Sample Rows
                </button>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-4">
                <label className="block space-y-1 sm:col-span-1">
                  <span className="text-[11px] text-slate-300">Settlement Date</span>
                  <input
                    type="date"
                    value={mfsImportDate}
                    onChange={(e) => setMfsImportDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-2.5 py-1.5 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
                  />
                </label>
                <div className="sm:col-span-3">
                  <label className="block space-y-1">
                    <span className="text-[11px] text-slate-300">Legacy MFS CSV Rows</span>
                    <textarea
                      rows={3}
                      required
                      value={mfsCsvText}
                      onChange={(e) => setMfsCsvText(e.target.value)}
                      placeholder="bKash,BKS9Z77M10A,AMB-44801,Nabila Enterprise,01712-901234,1500"
                      className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
                    />
                  </label>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setShowMfsImport(false)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={busyKey === 'mfs-import'}
                  className="rounded-lg bg-cyan-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                >
                  {busyKey === 'mfs-import' ? 'Importing...' : 'Import & Compare Against Portal'}
                </button>
              </div>
            </form>
          )}

          {/* Filter Row */}
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-lg border border-slate-800 bg-[#060912] p-0.5 text-xs">
                {(['All', 'bKash', 'Nagad'] as const).map((ch) => (
                  <button
                    key={ch}
                    type="button"
                    onClick={() => setMfsChannelFilter(ch)}
                    className={`whitespace-nowrap shrink-0 rounded-md px-3 py-1 font-medium transition-colors ${
                      mfsChannelFilter === ch
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {ch === 'All' ? 'All MFS' : ch}
                  </button>
                ))}
              </div>

              <select
                value={mfsDateFilter}
                onChange={(e) => setMfsDateFilter(e.target.value)}
                aria-label="Filter by collection date"
                className="rounded-lg border border-slate-800 bg-[#060912] px-2.5 py-1.5 font-mono text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
              >
                <option value="ALL">All Dates ({availableDates.length})</option>
                {availableDates.map((d) => (
                  <option key={d} value={d}>
                    {formatDateLabel(d)}
                  </option>
                ))}
              </select>

              <div className="flex items-center rounded-lg border border-slate-800 bg-[#060912] p-0.5 text-xs">
                {(
                  [
                    { key: 'all', label: 'All' },
                    { key: 'unreconciled', label: 'Unreconciled' },
                    { key: 'matched', label: 'Matched' },
                  ] as const
                ).map((st) => (
                  <button
                    key={st.key}
                    type="button"
                    onClick={() => setMfsStatusFilter(st.key)}
                    className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 transition-colors ${
                      mfsStatusFilter === st.key
                        ? 'bg-slate-800 text-white'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {st.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={mfsSearch}
                onChange={(e) => setMfsSearch(e.target.value)}
                placeholder="Search TrxID, User, MSISDN..."
                className="w-56 rounded-lg border border-slate-800 bg-[#060912] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Daily bKash & Nagad Transaction Reconciliation Table */}
          <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#060912]">
            <table className="w-full min-w-[820px] border-collapse text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-900/90 text-[11px] text-slate-400">
                <tr>
                  <th className="px-4 py-2.5 font-medium">Date &amp; Time</th>
                  <th className="px-4 py-2.5 font-medium">Channel &amp; TrxID</th>
                  <th className="px-4 py-2.5 font-medium">Subscriber / MSISDN</th>
                  <th className="px-4 py-2.5 text-right font-medium">Legacy Export</th>
                  <th className="px-4 py-2.5 text-right font-medium">Portal Ledger</th>
                  <th className="px-4 py-2.5 text-right font-medium">Variance</th>
                  <th className="px-4 py-2.5 font-medium">Status</th>
                  <th className="px-4 py-2.5 text-right font-medium">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/75">
                {filteredTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-6 text-center text-slate-400">
                      <div>No bKash or Nagad transactions match the selected filters.</div>
                      <button
                        type="button"
                        onClick={() => {
                          setMfsChannelFilter('All');
                          setMfsDateFilter('ALL');
                          setMfsStatusFilter('all');
                          setMfsSearch('');
                        }}
                        className="mt-2 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-200 hover:bg-slate-800"
                      >
                        Reset Filters
                      </button>
                    </td>
                  </tr>
                ) : (
                  filteredTransactions.map((tx) => {
                    const isMatched = tx.status === 'Matched';
                    return (
                      <tr
                        key={tx.id}
                        className={`transition-colors ${
                          !isMatched ? 'bg-amber-950/15 hover:bg-amber-950/25' : 'hover:bg-slate-900/40'
                        }`}
                      >
                        <td className="px-4 py-2.5 font-mono tabular-nums whitespace-nowrap">
                          <div className="text-slate-200">{tx.date}</div>
                          <div className="text-[11px] text-slate-500">{formatTime(tx.paidAt)}</div>
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <div className="font-mono font-medium text-slate-100">{tx.trxId}</div>
                          <div
                            className={`text-[11px] font-medium ${
                              tx.channel === 'bKash' ? 'text-rose-300' : 'text-amber-300'
                            }`}
                          >
                            {tx.channel} Merchant
                          </div>
                        </td>
                        <td className="px-4 py-2.5">
                          <div className="font-medium text-slate-100">{tx.subscriberName}</div>
                          <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                            {tx.userId} · {tx.msisdn}
                          </div>
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-slate-200">
                          {formatBdt(tx.legacyAmountBdt)}
                        </td>
                        <td className="px-4 py-2.5 text-right font-mono tabular-nums text-cyan-300">
                          {formatBdt(tx.portalAmountBdt)}
                        </td>
                        <td
                          className={`px-4 py-2.5 text-right font-mono tabular-nums ${
                            tx.varianceBdt === 0 ? 'text-emerald-400' : 'text-amber-300'
                          }`}
                        >
                          {tx.varianceBdt === 0 ? '৳0' : `-${formatBdt(tx.varianceBdt)}`}
                        </td>
                        <td className="px-4 py-2.5 whitespace-nowrap">
                          <span
                            className={`font-medium ${
                              isMatched
                                ? 'text-emerald-400'
                                : tx.status === 'Missing in Portal'
                                  ? 'text-rose-400'
                                  : 'text-amber-300'
                            }`}
                          >
                            {tx.status}
                          </span>
                          {tx.reconciledBy && (
                            <div className="text-[11px] text-slate-500">{tx.reconciledBy}</div>
                          )}
                        </td>
                        <td className="px-4 py-2.5 text-right whitespace-nowrap">
                          {isMatched ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Reconciled
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={busyKey !== null}
                              onClick={() => void handleReconcileMfs(tx.id, false)}
                              className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md border border-cyan-500/40 bg-cyan-950/40 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-900/50 disabled:opacity-50"
                            >
                              <Wrench className="h-3 w-3" />
                              {busyKey === `mfs-${tx.id}` ? 'Syncing...' : 'Reconcile'}
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              {filteredTransactions.length > 0 && (
                <tfoot className="border-t border-slate-800 bg-slate-900/70 font-mono text-xs tabular-nums">
                  <tr>
                    <td colSpan={3} className="px-4 py-2.5 font-sans font-semibold text-slate-300">
                      Filtered Totals ({filteredTransactions.length} transactions)
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-white">
                      {formatBdt(mfsStats.visibleLegacySum)}
                    </td>
                    <td className="px-4 py-2.5 text-right font-semibold text-cyan-300">
                      {formatBdt(mfsStats.visiblePortalSum)}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right font-semibold ${
                        mfsStats.visibleVarianceSum === 0 ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {mfsStats.visibleVarianceSum === 0
                        ? '৳0'
                        : `-${formatBdt(mfsStats.visibleVarianceSum)}`}
                    </td>
                    <td colSpan={2} className="px-4 py-2.5 text-right font-sans text-[11px] text-slate-400">
                      {mfsStats.visibleVarianceSum === 0 ? 'Filtered view balanced' : 'Click Reconcile to post gap'}
                    </td>
                  </tr>
                </tfoot>
              )}
            </table>
          </div>
        </div>
      )}
    </div>
  );
};

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  ClipboardCheck,
  Clock,
  Copy,
  CreditCard,
  Database,
  Download,
  FileCode2,
  GitCompare,
  History,
  Layers,
  Lock,
  Play,
  RefreshCw,
  RotateCcw,
  Server,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Upload,
  Wifi,
  Wrench,
  X,
} from 'lucide-react';
import { migrationApi } from '../api/client';
import { ParallelRunReconciliationDashboard as ParallelRunDrilldownPanel } from './ParallelRunReconciliationDashboard';
import {
  ExpressMigrationState,
  MigrationVendorType,
} from '../types';

interface ExpressMigrationWizardProps {
  token: string;
  portalContext: 'system' | 'master-owner';
  onNotify?: (message: string) => void;
}

const VENDOR_OPTIONS: MigrationVendorType[] = [
  'SoftifyBD / ISP Billing',
  'MikroTik UserManager',
  'FreeRADIUS / Daloradius',
  'Splynx / RadiusManager',
  'Custom PHP / Excel Export',
];

const WIZARD_STEPS: Array<{ step: 1 | 2 | 3 | 4; label: string; shortTitle: string }> = [
  { step: 1, label: 'Step 1', shortTitle: 'Discovery & NAS Snapshot' },
  { step: 2, label: 'Step 2', shortTitle: 'Bulk Import' },
  { step: 3, label: 'Step 3', shortTitle: 'Cutover Pre-Flight' },
  { step: 4, label: 'Step 4', shortTitle: 'Parallel Run, Delta Sync & Rollback' },
];

function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-BD')}`;
}

function formatDateTime(iso?: string): string {
  if (!iso) return 'Not yet recorded';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

interface ParallelRunDashboardProps {
  token: string;
  state: ExpressMigrationState;
  onStateUpdated: (next: ExpressMigrationState) => void;
  onNotifySuccess: (msg: string) => void;
  onNotifyError: (err: unknown) => void;
}

export const ParallelRunReconciliationDashboard: React.FC<ParallelRunDashboardProps> = ({
  token,
  state,
  onStateUpdated,
  onNotifySuccess,
  onNotifyError,
}) => {
  const [ledgerChannel, setLedgerChannel] = useState<'All' | 'bKash' | 'Nagad'>('All');
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [showDetailedInspector, setShowDetailedInspector] = useState(false);

  const sessions = state.pppoeSessions || [];
  const transactions = state.mfsTransactions || [];

  // Build per-BNG router "Legacy vs. Portal" PPPoE session count rows
  const routerRows = useMemo(() => {
    const mismatchByRouter = new Map<string, number>();
    for (const sess of sessions) {
      if (sess.matchState !== 'Matched') {
        mismatchByRouter.set(sess.routerName, (mismatchByRouter.get(sess.routerName) || 0) + 1);
      }
    }

    const totalSnapshotLegacy = state.preCutoverSnapshot.routers.reduce(
      (sum, r) => sum + r.activePppoeCount,
      0
    );
    const totalMismatchTracked = Array.from(mismatchByRouter.values()).reduce((s, n) => s + n, 0);
    const globalDiff = Math.max(
      0,
      state.reconciliation.legacyActivePppoe - state.reconciliation.portalActivePppoe
    );
    const unallocatedDiff = Math.max(0, globalDiff - totalMismatchTracked);

    return state.preCutoverSnapshot.routers.map((router, idx) => {
      const routerMismatches =
        (mismatchByRouter.get(router.routerName) || 0) + (idx === 0 ? unallocatedDiff : 0);
      const legacyCount =
        totalSnapshotLegacy > 0
          ? router.activePppoeCount
          : Math.round(state.reconciliation.legacyActivePppoe / Math.max(1, state.preCutoverSnapshot.routers.length));
      const portalCount = Math.max(0, legacyCount - routerMismatches);
      const variance = legacyCount - portalCount;
      const status: 'Synced' | 'Variance' | 'Critical' =
        variance === 0 ? 'Synced' : variance >= 3 ? 'Critical' : 'Variance';

      return {
        routerName: router.routerName,
        popName: router.popName,
        vendor: router.vendor,
        legacyCount,
        portalCount,
        variance,
        status,
        hasDirectSessionsToSync: (mismatchByRouter.get(router.routerName) || 0) > 0,
      };
    });
  }, [state.preCutoverSnapshot.routers, state.reconciliation, sessions]);

  const filteredMfsTransactions = useMemo(() => {
    if (ledgerChannel === 'All') return transactions;
    return transactions.filter((t) => t.channel === ledgerChannel);
  }, [transactions, ledgerChannel]);

  // Daily Discrepancy Alert metrics
  const totalPppoeVariance = Math.max(
    0,
    state.reconciliation.legacyActivePppoe - state.reconciliation.portalActivePppoe
  );
  const bKashVarianceBdt = Math.max(
    0,
    state.reconciliation.bKashLegacyBdt - state.reconciliation.bKashPortalBdt
  );
  const nagadVarianceBdt = Math.max(
    0,
    state.reconciliation.nagadLegacyBdt - state.reconciliation.nagadPortalBdt
  );
  const dailyMfsVarianceBdt = bKashVarianceBdt + nagadVarianceBdt;
  const openSessionMismatches = sessions.filter((s) => s.matchState !== 'Matched').length;
  const openMfsCount = transactions.filter((t) => t.status !== 'Matched').length;
  const affectedRoutersCount = routerRows.filter((r) => r.variance > 0).length;
  const hasDailyDiscrepancy =
    totalPppoeVariance > 0 || dailyMfsVarianceBdt > 0 || openMfsCount > 0 || openSessionMismatches > 0;

  const handleSyncRouterSessions = async (routerName?: string) => {
    const key = routerName ? `sync-${routerName}` : 'sync-all-pppoe';
    setBusyKey(key);
    try {
      const res = await migrationApi.syncPppoeSessions(token, {
        syncAll: true,
        routerName: routerName || undefined,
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
    const key = syncAll ? 'reconcile-all-mfs' : `reconcile-${transactionId}`;
    setBusyKey(key);
    try {
      const res = await migrationApi.reconcileMfsTransactions(token, {
        transactionId,
        syncAll,
        channel: syncAll && ledgerChannel !== 'All' ? ledgerChannel : undefined,
      });
      onStateUpdated(res.state);
      onNotifySuccess(res.message);
    } catch (err) {
      onNotifyError(err);
    } finally {
      setBusyKey(null);
    }
  };

  return (
    <div className="mt-5 space-y-4 border-t border-slate-800 pt-5">
      {/* Header Row */}
      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <div className="text-xs font-medium text-cyan-400">
            Parallel Run Reconciliation Dashboard
          </div>
          <h4 className="mt-0.5 text-sm font-semibold text-white">
            Legacy vs. Portal PPPoE Sessions &amp; Daily bKash / Nagad Billing Ledger
          </h4>
        </div>
        <div className="font-mono text-[11px] text-slate-400 tabular-nums">
          Last Check: {formatDateTime(state.reconciliation.lastSyncedAt)}
        </div>
      </div>

      {/* Daily Discrepancy Alert Indicator */}
      <div
        role="status"
        aria-live="polite"
        className={`flex flex-col gap-3 rounded-lg border px-4 py-3.5 lg:flex-row lg:items-center lg:justify-between ${
          hasDailyDiscrepancy
            ? 'border-amber-500/45 bg-amber-950/20'
            : 'border-emerald-500/40 bg-emerald-950/20'
        }`}
      >
        <div className="flex items-start gap-3">
          {hasDailyDiscrepancy ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          ) : (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          )}
          <div>
            <div
              className={`text-xs font-semibold ${
                hasDailyDiscrepancy ? 'text-amber-200' : 'text-emerald-200'
              }`}
            >
              {hasDailyDiscrepancy
                ? 'Daily Discrepancy Alert — Action Required Before Cutover Sign-Off'
                : 'Daily Discrepancy Alert — All Clear (100% Daily Parity Verified)'}
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2.5 gap-y-1 font-mono text-[11px] tabular-nums text-slate-300">
              <span>
                PPPoE Variance:{' '}
                <strong className={totalPppoeVariance > 0 ? 'text-amber-300' : 'text-emerald-400'}>
                  {totalPppoeVariance > 0 ? `-${totalPppoeVariance} sessions (${affectedRoutersCount} BNG)` : '0 sessions'}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>
                bKash / Nagad Gap:{' '}
                <strong className={dailyMfsVarianceBdt > 0 ? 'text-amber-300' : 'text-emerald-400'}>
                  {dailyMfsVarianceBdt > 0
                    ? `-${formatBdt(dailyMfsVarianceBdt)} (${openMfsCount} tx)`
                    : '৳0 balanced'}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>
                bKash: <strong className={bKashVarianceBdt > 0 ? 'text-amber-300' : 'text-emerald-400'}>{bKashVarianceBdt > 0 ? `-${formatBdt(bKashVarianceBdt)}` : 'Matched'}</strong>
              </span>
              <span aria-hidden="true" className="text-slate-600">·</span>
              <span>
                Nagad: <strong className={nagadVarianceBdt > 0 ? 'text-amber-300' : 'text-emerald-400'}>{nagadVarianceBdt > 0 ? `-${formatBdt(nagadVarianceBdt)}` : 'Matched'}</strong>
              </span>
            </div>
          </div>
        </div>

        {hasDailyDiscrepancy && (
          <div className="flex flex-wrap items-center gap-2 shrink-0">
            {openSessionMismatches > 0 && (
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() => void handleSyncRouterSessions()}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-cyan-500/45 bg-cyan-950/50 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-900/60 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busyKey === 'sync-all-pppoe' ? 'animate-spin' : ''}`} />
                {busyKey === 'sync-all-pppoe' ? 'Syncing PPPoE...' : `Sync PPPoE (${openSessionMismatches})`}
              </button>
            )}
            {openMfsCount > 0 && (
              <button
                type="button"
                disabled={busyKey !== null}
                onClick={() => void handleReconcileMfs(undefined, true)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
              >
                <Wrench className="h-3.5 w-3.5" />
                {busyKey === 'reconcile-all-mfs' ? 'Reconciling...' : `Reconcile MFS (${openMfsCount})`}
              </button>
            )}
          </div>
        )}
      </div>

      {/* Two Side-by-Side Comparison Tables */}
      <div className="grid grid-cols-1 gap-4 xl:grid-cols-2 items-stretch">
        {/* LEFT TABLE: Legacy vs. Portal PPPoE Session Counts with Status Column */}
        <div className="flex flex-col overflow-hidden rounded-lg border border-slate-800 bg-[#060912]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/80 px-4 py-3">
            <div className="flex items-center gap-2">
              <Wifi className="h-4 w-4 text-cyan-400" />
              <div>
                <h5 className="text-xs font-semibold text-white">
                  Legacy vs. Portal PPPoE Session Counts
                </h5>
                <div className="text-[11px] text-slate-400 font-mono tabular-nums">
                  {state.preCutoverSnapshot.legacyRadiusIp} vs. {state.preCutoverSnapshot.portalRadiusIp}
                </div>
              </div>
            </div>
            {openSessionMismatches > 0 ? (
              <span className="font-mono text-[11px] font-semibold text-amber-300 tabular-nums">
                {totalPppoeVariance} variance
              </span>
            ) : (
              <span className="font-mono text-[11px] font-semibold text-emerald-400">
                100% Synced
              </span>
            )}
          </div>

          <div className="flex-1 overflow-x-auto">
            <table className="w-full min-w-[520px] border-collapse text-left text-xs">
              <thead className="border-b border-slate-800 bg-slate-950/80 text-[11px] text-slate-400">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">BNG Router / POP</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Legacy</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Portal</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Diff</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/75">
                {routerRows.map((row) => (
                  <tr
                    key={row.routerName}
                    className={`transition-colors ${
                      row.variance > 0 ? 'bg-amber-950/10 hover:bg-amber-950/20' : 'hover:bg-slate-900/40'
                    }`}
                  >
                    <td className="px-3.5 py-3">
                      <div className="font-mono font-medium text-slate-100">{row.routerName}</div>
                      <div className="text-[11px] text-slate-400">
                        {row.popName} · {row.vendor}
                      </div>
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono tabular-nums text-slate-200">
                      {row.legacyCount.toLocaleString()}
                    </td>
                    <td className="px-3.5 py-3 text-right font-mono tabular-nums text-cyan-300">
                      {row.portalCount.toLocaleString()}
                    </td>
                    <td
                      className={`px-3.5 py-3 text-right font-mono tabular-nums ${
                        row.variance === 0 ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {row.variance === 0 ? '0' : `-${row.variance}`}
                    </td>
                    <td className="px-3.5 py-3 text-right whitespace-nowrap">
                      {row.variance === 0 ? (
                        <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Synced
                        </span>
                      ) : (
                        <div className="inline-flex items-center justify-end gap-2">
                          <span
                            className={`text-xs font-medium ${
                              row.status === 'Critical' ? 'text-rose-400' : 'text-amber-300'
                            }`}
                          >
                            {row.status}
                          </span>
                          {row.hasDirectSessionsToSync && (
                            <button
                              type="button"
                              disabled={busyKey !== null}
                              onClick={() => void handleSyncRouterSessions(row.routerName)}
                              className="rounded border border-cyan-500/40 bg-cyan-950/40 px-2 py-0.5 text-[11px] font-medium text-cyan-300 hover:bg-cyan-900/50 disabled:opacity-50"
                            >
                              {busyKey === `sync-${row.routerName}` ? '...' : 'Sync'}
                            </button>
                          )}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="border-t border-slate-800 bg-slate-900/75 font-mono text-xs tabular-nums">
                <tr>
                  <td className="px-3.5 py-2.5 font-sans font-semibold text-slate-200">
                    Total Active PPPoE ({routerRows.length} BNGs)
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-semibold text-white">
                    {state.reconciliation.legacyActivePppoe.toLocaleString()}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-semibold text-cyan-300">
                    {state.reconciliation.portalActivePppoe.toLocaleString()}
                  </td>
                  <td
                    className={`px-3.5 py-2.5 text-right font-semibold ${
                      totalPppoeVariance === 0 ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {totalPppoeVariance === 0 ? '0' : `-${totalPppoeVariance}`}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-sans font-semibold">
                    <span className={totalPppoeVariance === 0 ? 'text-emerald-400' : 'text-amber-300'}>
                      {totalPppoeVariance === 0 ? 'Parity OK' : 'Action Needed'}
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* RIGHT TABLE: Billing Ledger (bKash & Nagad — Legacy Export vs. Local Portal Ledger) */}
        <div className="flex flex-col overflow-hidden rounded-lg border border-slate-800 bg-[#060912]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 bg-slate-900/80 px-4 py-3">
            <div className="flex items-center gap-2">
              <CreditCard className="h-4 w-4 text-cyan-400" />
              <div>
                <h5 className="text-xs font-semibold text-white">
                  Billing Ledger (bKash &amp; Nagad Transactions)
                </h5>
                <div className="text-[11px] text-slate-400">
                  Legacy Export vs. Local Portal Ledger
                </div>
              </div>
            </div>

            <div className="flex items-center gap-1 rounded-md border border-slate-800 bg-[#060912] p-0.5 text-[11px]">
              {(['All', 'bKash', 'Nagad'] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setLedgerChannel(ch)}
                  className={`whitespace-nowrap shrink-0 rounded px-2 py-1 font-medium transition-colors ${
                    ledgerChannel === ch
                      ? 'bg-slate-800 text-white'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {ch}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-x-auto max-h-[340px]">
            <table className="w-full min-w-[540px] border-collapse text-left text-xs">
              <thead className="sticky top-0 z-10 border-b border-slate-800 bg-slate-950 text-[11px] text-slate-400">
                <tr>
                  <th className="px-3.5 py-2.5 font-medium">Channel / TrxID</th>
                  <th className="px-3.5 py-2.5 font-medium">Subscriber</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Legacy Export</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Local Portal</th>
                  <th className="px-3.5 py-2.5 text-right font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/75">
                {filteredMfsTransactions.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                      No {ledgerChannel} transactions recorded in the current parallel run ledger.
                    </td>
                  </tr>
                ) : (
                  filteredMfsTransactions.slice(0, 8).map((tx) => {
                    const matched = tx.status === 'Matched';
                    return (
                      <tr
                        key={tx.id}
                        className={`transition-colors ${
                          !matched ? 'bg-amber-950/10 hover:bg-amber-950/20' : 'hover:bg-slate-900/40'
                        }`}
                      >
                        <td className="px-3.5 py-2.5 whitespace-nowrap">
                          <div className="font-mono font-medium text-slate-100">{tx.trxId}</div>
                          <div
                            className={`text-[11px] font-medium ${
                              tx.channel === 'bKash' ? 'text-rose-300' : 'text-amber-300'
                            }`}
                          >
                            {tx.channel} · {tx.date}
                          </div>
                        </td>
                        <td className="px-3.5 py-2.5">
                          <div className="max-w-[140px] truncate font-medium text-slate-200">
                            {tx.subscriberName}
                          </div>
                          <div className="font-mono text-[11px] text-slate-500">{tx.userId}</div>
                        </td>
                        <td className="px-3.5 py-2.5 text-right font-mono tabular-nums text-slate-200">
                          {formatBdt(tx.legacyAmountBdt)}
                        </td>
                        <td
                          className={`px-3.5 py-2.5 text-right font-mono tabular-nums ${
                            matched ? 'text-cyan-300' : 'text-amber-300'
                          }`}
                        >
                          {formatBdt(tx.portalAmountBdt)}
                        </td>
                        <td className="px-3.5 py-2.5 text-right whitespace-nowrap">
                          {matched ? (
                            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                              <CheckCircle2 className="h-3.5 w-3.5" />
                              Matched
                            </span>
                          ) : (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <span
                                className={`text-[11px] font-medium ${
                                  tx.status === 'Missing in Portal' ? 'text-rose-400' : 'text-amber-300'
                                }`}
                              >
                                {tx.status === 'Missing in Portal' ? 'Missing' : `Δ ${formatBdt(tx.varianceBdt)}`}
                              </span>
                              <button
                                type="button"
                                disabled={busyKey !== null}
                                onClick={() => void handleReconcileMfs(tx.id, false)}
                                className="rounded border border-cyan-500/40 bg-cyan-950/40 px-2 py-0.5 text-[11px] font-medium text-cyan-300 hover:bg-cyan-900/50 disabled:opacity-50"
                              >
                                {busyKey === `reconcile-${tx.id}` ? '...' : 'Fix'}
                              </button>
                            </div>
                          )}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
              <tfoot className="border-t border-slate-800 bg-slate-900/75 font-mono text-xs tabular-nums">
                <tr>
                  <td colSpan={2} className="px-3.5 py-2.5 font-sans font-semibold text-slate-200">
                    Daily MFS Totals (bKash + Nagad)
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-semibold text-white">
                    {formatBdt(
                      state.reconciliation.bKashLegacyBdt + state.reconciliation.nagadLegacyBdt
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-semibold text-cyan-300">
                    {formatBdt(
                      state.reconciliation.bKashPortalBdt + state.reconciliation.nagadPortalBdt
                    )}
                  </td>
                  <td className="px-3.5 py-2.5 text-right font-semibold">
                    <span className={dailyMfsVarianceBdt === 0 ? 'text-emerald-400' : 'text-amber-300'}>
                      {dailyMfsVarianceBdt === 0 ? 'Balanced' : `-${formatBdt(dailyMfsVarianceBdt)}`}
                    </span>
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      </div>

      {/* Expandable Deep-Dive Inspector (Individual PPPoE Sessions + MFS CSV Import/Export) */}
      <div className="flex justify-end">
        <button
          type="button"
          onClick={() => setShowDetailedInspector((v) => !v)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
        >
          {showDetailedInspector ? (
            <>
              <ChevronUp className="h-3.5 w-3.5 text-cyan-400" />
              Hide Individual PPPoE Session Inspector &amp; MFS CSV Tools
            </>
          ) : (
            <>
              <ChevronDown className="h-3.5 w-3.5 text-cyan-400" />
              Open Individual PPPoE Session Inspector &amp; Legacy MFS CSV Import/Export
            </>
          )}
        </button>
      </div>

      {showDetailedInspector && (
        <ParallelRunDrilldownPanel
          token={token}
          state={state}
          onStateUpdated={onStateUpdated}
          onNotifySuccess={onNotifySuccess}
          onNotifyError={onNotifyError}
        />
      )}
    </div>
  );
};

export const ExpressMigrationWizard: React.FC<ExpressMigrationWizardProps> = ({
  token,
  portalContext,
  onNotify,
}) => {
  const [state, setState] = useState<ExpressMigrationState | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [bannerNotice, setBannerNotice] = useState<string | null>(null);
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [activeStep, setActiveStep] = useState<1 | 2 | 3 | 4>(4);

  // Step 1 editable config form
  const [ispNameInput, setIspNameInput] = useState('');
  const [vendorInput, setVendorInput] = useState<MigrationVendorType>('SoftifyBD / ISP Billing');
  const [legacyRadiusIpInput, setLegacyRadiusIpInput] = useState('');
  const [portalRadiusIpInput, setPortalRadiusIpInput] = useState('');
  const [legacyAuthPortInput, setLegacyAuthPortInput] = useState('1812');
  const [legacyAcctPortInput, setLegacyAcctPortInput] = useState('1813');

  // Step 2 bulk import form
  const [bulkSourceFormat, setBulkSourceFormat] = useState('Legacy MySQL + RouterOS PPPoE Secrets Export');
  const [bulkCsvText, setBulkCsvText] = useState('');

  // Step 4 filters & interactive state
  const [discrepancyFilter, setDiscrepancyFilter] = useState<'all' | 'open' | 'resolved'>('all');
  const [showCustomDeltaInput, setShowCustomDeltaInput] = useState(false);
  const [deltaCsvText, setDeltaCsvText] = useState('');
  const [deltaSourceLabel, setDeltaSourceLabel] = useState('');
  const [scriptTab, setScriptTab] = useState<'routeros' | 'junos'>('routeros');
  const [copiedScript, setCopiedScript] = useState<string | null>(null);

  // Protected modals
  const [rollbackModalOpen, setRollbackModalOpen] = useState(false);
  const [rollbackConfirmPhrase, setRollbackConfirmPhrase] = useState('');
  const [rollbackReason, setRollbackReason] = useState('');
  const [decommissionModalOpen, setDecommissionModalOpen] = useState(false);

  const notifySuccess = useCallback(
    (msg: string) => {
      setBannerError(null);
      setBannerNotice(msg);
      onNotify?.(msg);
    },
    [onNotify]
  );

  const notifyError = useCallback((err: unknown) => {
    const msg = err instanceof Error ? err.message : 'Operation failed.';
    setBannerNotice(null);
    setBannerError(msg);
  }, []);

  const hydrateFromState = useCallback((next: ExpressMigrationState) => {
    setState(next);
    setIspNameInput(next.ispName);
    setVendorInput(next.legacyVendor);
    setLegacyRadiusIpInput(next.preCutoverSnapshot.legacyRadiusIp);
    setPortalRadiusIpInput(next.preCutoverSnapshot.portalRadiusIp);
    setLegacyAuthPortInput(String(next.preCutoverSnapshot.legacyRadiusAuthPort));
    setLegacyAcctPortInput(String(next.preCutoverSnapshot.legacyRadiusAcctPort));
    setBulkSourceFormat(next.bulkImportStats.sourceFormat);
  }, []);

  const loadState = useCallback(async () => {
    setLoading(true);
    setBannerError(null);
    try {
      const res = await migrationApi.getState(token);
      hydrateFromState(res.state);
      setActiveStep(res.state.currentStep || 4);
    } catch (err) {
      notifyError(err);
    } finally {
      setLoading(false);
    }
  }, [token, hydrateFromState, notifyError]);

  useEffect(() => {
    void loadState();
  }, [loadState]);

  const openDiscrepancies = useMemo(
    () => (state ? state.discrepancies.filter((d) => !d.resolved) : []),
    [state]
  );

  const filteredDiscrepancies = useMemo(() => {
    if (!state) return [];
    if (discrepancyFilter === 'open') return state.discrepancies.filter((d) => !d.resolved);
    if (discrepancyFilter === 'resolved') return state.discrepancies.filter((d) => d.resolved);
    return state.discrepancies;
  }, [state, discrepancyFilter]);

  const unverifiedChecklistCount = useMemo(
    () => (state ? state.preflightChecklist.filter((c) => !c.verified).length : 0),
    [state]
  );

  const canDecommission = Boolean(
    state &&
      openDiscrepancies.length === 0 &&
      unverifiedChecklistCount === 0 &&
      state.status !== 'Rolled Back' &&
      state.status !== 'Legacy Decommissioned'
  );

  const handleSaveStep1 = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('save-config');
    try {
      const res = await migrationApi.updateConfig(token, {
        ispName: ispNameInput.trim(),
        legacyVendor: vendorInput,
        legacyRadiusIp: legacyRadiusIpInput.trim(),
        portalRadiusIp: portalRadiusIpInput.trim(),
        legacyRadiusAuthPort: Number(legacyAuthPortInput) || 1812,
        legacyRadiusAcctPort: Number(legacyAcctPortInput) || 1813,
      });
      hydrateFromState(res.state);
      notifySuccess(res.message);
    } catch (err) {
      notifyError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleCaptureSnapshot = async () => {
    setBusyAction('snapshot');
    try {
      const res = await migrationApi.captureSnapshot(token);
      hydrateFromState(res.state);
      notifySuccess(res.message);
    } catch (err) {
      notifyError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleBulkImport = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('bulk-import');
    try {
      const res = await migrationApi.runBulkImport(token, {
        sourceFormat: bulkSourceFormat,
        csvText: bulkCsvText,
      });
      hydrateFromState(res.state);
      setBulkCsvText('');
      notifySuccess(res.message);
    } catch (err) {
      notifyError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleChecklist = async (key: string) => {
    setBusyAction(`check-${key}`);
    try {
      const res = await migrationApi.updateConfig(token, { toggleChecklistKey: key });
      hydrateFromState(res.state);
    } catch (err) {
      notifyError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleParallelRun = async (enabled: boolean, windowDays?: number) => {
    setBusyAction('parallel-run');
    try {
      const res = await migrationApi.setParallelRun(token, {
        enabled,
        windowDays: windowDays ?? state?.parallelRunWindowDays ?? 5,
      });
      hydrateFromState(res.state);
      notifySuccess(res.message);
    } catch (err) {
      notifyError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleFixDiscrepancy = async (discrepancyId?: string, fixAll = false) => {
    setBusyAction(fixAll ? 'fix-all' : `fix-${discrepancyId}`);
    try {
      const res = await migrationApi.fixDiscrepancy(token, { discrepancyId, fixAll });
      hydrateFromState(res.state);
      notifySuccess(res.message);
    } catch (err) {
      notifyError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleRunDeltaSync = async () => {
    setBusyAction('delta-sync');
    try {
      const res = await migrationApi.runDeltaSync(token, {
        sourceLabel: deltaSourceLabel.trim() || undefined,
        deltaCsv: deltaCsvText.trim() || undefined,
      });
      hydrateFromState(res.state);
      setDeltaCsvText('');
      setDeltaSourceLabel('');
      notifySuccess(res.message);
    } catch (err) {
      notifyError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleDecommission = async () => {
    setBusyAction('decommission');
    try {
      const res = await migrationApi.decommissionLegacy(token);
      hydrateFromState(res.state);
      setDecommissionModalOpen(false);
      notifySuccess(res.message);
    } catch (err) {
      notifyError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleConfirmRollback = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('rollback');
    try {
      const res = await migrationApi.triggerRollback(token, {
        confirmPhrase: rollbackConfirmPhrase,
        reason: rollbackReason,
      });
      hydrateFromState(res.state);
      setRollbackModalOpen(false);
      setRollbackConfirmPhrase('');
      setRollbackReason('');
      notifySuccess(res.message);
    } catch (err) {
      notifyError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleResumeCutover = async () => {
    setBusyAction('resume');
    try {
      const res = await migrationApi.resumeCutover(token);
      hydrateFromState(res.state);
      notifySuccess(res.message);
    } catch (err) {
      notifyError(err);
    } finally {
      setBusyAction(null);
    }
  };

  const handleCopyScript = async (kind: 'routeros' | 'junos', content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedScript(kind);
      window.setTimeout(() => setCopiedScript(null), 2000);
    } catch {
      notifyError(new Error('Clipboard access unavailable in this browser context.'));
    }
  };

  const handleDownloadScript = (kind: 'routeros' | 'junos', content: string, snapshotId: string) => {
    const ext = kind === 'routeros' ? 'rsc' : 'conf';
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rollback-${kind}-${snapshotId.toLowerCase()}.${ext}`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (loading || !state) {
    return (
      <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-8 text-center">
        <RefreshCw className="mx-auto h-6 w-6 animate-spin text-cyan-400" />
        <p className="mt-3 text-sm text-slate-300">Loading Express ISP Migration Wizard state...</p>
      </div>
    );
  }

  const pppoeDiff = state.reconciliation.legacyActivePppoe - state.reconciliation.portalActivePppoe;
  const pppoeMatchPct =
    state.reconciliation.legacyActivePppoe > 0
      ? ((state.reconciliation.portalActivePppoe / state.reconciliation.legacyActivePppoe) * 100).toFixed(2)
      : '100.00';

  const collectionsDiff =
    state.reconciliation.legacyDailyCollectionsBdt - state.reconciliation.portalDailyCollectionsBdt;
  const latestDelta = state.deltaLogs[0];
  const totalSnapshotSessions = state.preCutoverSnapshot.routers.reduce((s, r) => s + r.activePppoeCount, 0);

  const statusTone =
    state.status === 'Rolled Back'
      ? 'text-rose-400 border-rose-500/40 bg-rose-950/30'
      : state.status === 'Legacy Decommissioned'
        ? 'text-emerald-400 border-emerald-500/40 bg-emerald-950/30'
        : state.status === 'Parallel Run Active'
          ? 'text-cyan-300 border-cyan-500/40 bg-cyan-950/30'
          : 'text-amber-300 border-amber-500/40 bg-amber-950/30';

  return (
    <div className="space-y-5 text-slate-100">
      {/* Top Executive Command Bar */}
      <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="font-semibold uppercase tracking-wider text-cyan-400">
                1-Hour Zero-Downtime Express ISP Migration Wizard
              </span>
              <span>·</span>
              <span>{portalContext === 'master-owner' ? 'Master-Owner Onboarding Desk' : 'System NOC Cutover Control'}</span>
              <span>·</span>
              <span className="font-mono text-slate-300">Snapshot {state.preCutoverSnapshot.id}</span>
            </div>
            <h2 className="mt-1.5 text-xl font-semibold tracking-tight text-white">
              {state.ispName}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Legacy Source: <span className="text-slate-200">{state.legacyVendor}</span>
              {' · '}
              Legacy RADIUS: <span className="font-mono text-slate-200">{state.preCutoverSnapshot.legacyRadiusIp}</span>
              {' · '}
              Portal RADIUS: <span className="font-mono text-cyan-300">{state.preCutoverSnapshot.portalRadiusIp}</span>
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${statusTone}`}>
              Status: {state.status}
            </div>
            <button
              type="button"
              onClick={() => void loadState()}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Refresh
            </button>
            {state.status === 'Rolled Back' ? (
              <button
                type="button"
                onClick={() => void handleResumeCutover()}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-emerald-500/40 bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <Play className="h-3.5 w-3.5" />
                Resume Parallel Run
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setRollbackModalOpen(true)}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-rose-500/50 bg-rose-600/90 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-rose-500"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Instant Rollback Switch
              </button>
            )}
          </div>
        </div>

        {/* 4-Step Segmented Wizard Bar */}
        <div className="mt-5 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
          {WIZARD_STEPS.map((item) => {
            const isActive = activeStep === item.step;
            const isComplete =
              (item.step === 1 && Boolean(state.preCutoverSnapshot.id)) ||
              (item.step === 2 && state.bulkImportStats.totalImportedSubscribers > 0) ||
              (item.step === 3 && unverifiedChecklistCount === 0) ||
              (item.step === 4 && state.status === 'Legacy Decommissioned');

            return (
              <button
                key={item.step}
                type="button"
                onClick={() => setActiveStep(item.step)}
                className={`flex items-center justify-between rounded-lg border px-3.5 py-2.5 text-left transition-colors ${
                  isActive
                    ? 'border-cyan-500/60 bg-cyan-950/35 text-white'
                    : 'border-slate-800 bg-slate-900/50 text-slate-300 hover:border-slate-700 hover:bg-slate-900'
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[11px] font-medium text-slate-400">{item.label}</div>
                  <div className="truncate text-xs font-semibold">{item.shortTitle}</div>
                </div>
                {isComplete ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                ) : (
                  <ArrowRight className={`h-4 w-4 shrink-0 ${isActive ? 'text-cyan-400' : 'text-slate-600'}`} />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* Feedback Alerts */}
      {bannerNotice && (
        <div className="flex items-center justify-between rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-4 py-2.5 text-xs text-emerald-200">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{bannerNotice}</span>
          </div>
          <button type="button" onClick={() => setBannerNotice(null)} className="text-emerald-300 hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {bannerError && (
        <div className="flex items-center justify-between rounded-lg border border-rose-500/40 bg-rose-950/30 px-4 py-2.5 text-xs text-rose-200">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
            <span>{bannerError}</span>
          </div>
          <button type="button" onClick={() => setBannerError(null)} className="text-rose-300 hover:text-white">
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}

      {state.status === 'Rolled Back' && (
        <div className="rounded-xl border border-rose-500/50 bg-rose-950/25 p-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-start gap-3">
              <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-rose-400" />
              <div>
                <h3 className="text-sm font-semibold text-rose-200">
                  Fail-Safe Rollback Active — Legacy RADIUS ({state.preCutoverSnapshot.legacyRadiusIp}) Restored as Primary
                </h3>
                <p className="mt-0.5 text-xs text-rose-200/80">
                  All {totalSnapshotSessions.toLocaleString()} active PPPoE tunnels remained connected with zero disconnect interruption. Apply the RouterOS/Junos scripts below on your BNGs if not already pushed via API.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => void handleResumeCutover()}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              Resume Parallel Run
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STEP 1: DISCOVERY & PRE-CUTOVER NAS SNAPSHOT                          */}
      {/* ===================================================================== */}
      {activeStep === 1 && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form onSubmit={handleSaveStep1} className="space-y-4 rounded-xl border border-slate-800 bg-[#0b1220] p-5 lg:col-span-7">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">Legacy ISP & RADIUS Discovery</h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Configure the client ISP’s current billing platform and RADIUS endpoints to generate exact zero-downtime rollback scripts.
                </p>
              </div>
              <Server className="h-4 w-4 text-cyan-400" />
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Target ISP Name</span>
                <input
                  type="text"
                  value={ispNameInput}
                  onChange={(e) => setIspNameInput(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Legacy Billing / RADIUS Software</span>
                <select
                  value={vendorInput}
                  onChange={(e) => setVendorInput(e.target.value as MigrationVendorType)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
                >
                  {VENDOR_OPTIONS.map((v) => (
                    <option key={v} value={v}>
                      {v}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Legacy RADIUS IP (Rollback Target)</span>
                <input
                  type="text"
                  value={legacyRadiusIpInput}
                  onChange={(e) => setLegacyRadiusIpInput(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white focus:border-cyan-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">New Portal RADIUS IP</span>
                <input
                  type="text"
                  value={portalRadiusIpInput}
                  onChange={(e) => setPortalRadiusIpInput(e.target.value)}
                  required
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-cyan-300 focus:border-cyan-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Legacy Auth Port (UDP)</span>
                <input
                  type="number"
                  min={1}
                  max={65535}
                  value={legacyAuthPortInput}
                  onChange={(e) => setLegacyAuthPortInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white focus:border-cyan-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Legacy Accounting Port (UDP)</span>
                <input
                  type="number"
                  min={1}
                  max={65535}
                  value={legacyAcctPortInput}
                  onChange={(e) => setLegacyAcctPortInput(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm text-white focus:border-cyan-500 focus:outline-none"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
              <button
                type="submit"
                disabled={busyAction !== null}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
              >
                <Check className="h-3.5 w-3.5" />
                Save Discovery & Regenerate Rollback Scripts
              </button>
              <button
                type="button"
                onClick={() => setActiveStep(2)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                Continue to Step 2
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>

          <div className="space-y-4 rounded-xl border border-slate-800 bg-[#0b1220] p-5 lg:col-span-5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">Pre-Cutover NAS Snapshot</h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Captured automatically before any RADIUS change.
                </p>
              </div>
              <button
                type="button"
                onClick={() => void handleCaptureSnapshot()}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-cyan-500/40 bg-cyan-950/40 px-3 py-1.5 text-xs font-medium text-cyan-300 hover:bg-cyan-900/40 disabled:opacity-50"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${busyAction === 'snapshot' ? 'animate-spin' : ''}`} />
                Refresh Snapshot
              </button>
            </div>

            <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/70 p-3.5 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Snapshot ID</span>
                <span className="font-mono text-white">{state.preCutoverSnapshot.id}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Checksum</span>
                <span className="font-mono text-cyan-300">{state.preCutoverSnapshot.snapshotChecksum}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">Captured At</span>
                <span className="font-mono text-slate-200">{formatDateTime(state.preCutoverSnapshot.capturedAt)}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-400">BNG Routers Protected</span>
                <span className="font-mono text-emerald-400">
                  {state.preCutoverSnapshot.routers.length} routers · {totalSnapshotSessions.toLocaleString()} sessions
                </span>
              </div>
            </div>

            <div className="space-y-2">
              {state.preCutoverSnapshot.routers.map((r) => (
                <div
                  key={r.routerName}
                  className="flex items-center justify-between rounded-lg border border-slate-800/80 bg-slate-900/40 px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-medium text-slate-100">{r.routerName}</div>
                    <div className="text-[11px] text-slate-400">
                      {r.vendor} · <span className="font-mono">{r.mgmtIp}</span>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="text-cyan-300">{r.activePppoeCount.toLocaleString()}</div>
                    <div className="text-[11px] text-slate-500">PPPoE active</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STEP 2: BULK SUBSCRIBER, PACKAGE & OPTICAL DATA IMPORT                */}
      {/* ===================================================================== */}
      {activeStep === 2 && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          <form onSubmit={handleBulkImport} className="space-y-4 rounded-xl border border-slate-800 bg-[#0b1220] p-5 lg:col-span-7">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-white">Bulk Subscriber, Package & Optical Import</h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Import baseline PPPoE secrets, billing packages, and OLT/splitter mappings. Any changes made afterward are caught by the Step 4 Delta Sync Engine.
                </p>
              </div>
              <Upload className="h-4 w-4 text-cyan-400" />
            </div>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-300">Source Export Format</span>
              <input
                type="text"
                value={bulkSourceFormat}
                onChange={(e) => setBulkSourceFormat(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-cyan-500 focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs font-medium text-slate-300">
                Optional Legacy CSV Paste (Leave blank to run live connector pull)
              </span>
              <textarea
                rows={5}
                value={bulkCsvText}
                onChange={(e) => setBulkCsvText(e.target.value)}
                placeholder="userId,pppoeUsername,packageName,monthlyFeeBdt,expiryDate,oltPonPort"
                className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
              />
            </label>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
              <button
                type="submit"
                disabled={busyAction !== null}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
              >
                <Database className="h-3.5 w-3.5" />
                {busyAction === 'bulk-import' ? 'Importing Baseline...' : 'Run Baseline Bulk Import & Snapshot'}
              </button>
              <button
                type="button"
                onClick={() => setActiveStep(3)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                Continue to Step 3
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </form>

          <div className="space-y-4 rounded-xl border border-slate-800 bg-[#0b1220] p-5 lg:col-span-5">
            <h3 className="text-sm font-semibold text-white">Baseline Import Summary</h3>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="text-[11px] text-slate-400">Subscribers Imported</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-white">
                  {state.bulkImportStats.totalImportedSubscribers.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="text-[11px] text-slate-400">Packages Mapped</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-cyan-300">
                  {state.bulkImportStats.totalPackagesMapped}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="text-[11px] text-slate-400">OLT Chassis Linked</div>
                <div className="mt-1 font-mono text-2xl font-semibold tabular-nums text-emerald-400">
                  {state.bulkImportStats.totalOltsLinked}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
                <div className="text-[11px] text-slate-400">Last Baseline Sync</div>
                <div className="mt-1 font-mono text-xs text-slate-200">
                  {formatDateTime(state.bulkImportStats.initialImportedAt)}
                </div>
              </div>
            </div>
            <p className="text-xs text-slate-400">
              After baseline import, proceed to Step 3 to confirm RADIUS CoA & MFS webhook readiness, then activate Step 4 Parallel Run for zero-risk dual-portal verification.
            </p>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STEP 3: CUTOVER & PRE-FLIGHT HEALTH CHECKLIST                         */}
      {/* ===================================================================== */}
      {activeStep === 3 && (
        <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <h3 className="text-sm font-semibold text-white">Cutover Pre-Flight Verification Checklist</h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Verify every network, RADIUS, and billing safeguard before switching subscribers or entering Parallel Run verification.
              </p>
            </div>
            <div className="text-xs font-mono text-slate-300">
              {state.preflightChecklist.filter((c) => c.verified).length} / {state.preflightChecklist.length} Verified
            </div>
          </div>

          <div className="mt-4 divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-slate-950/60">
            {state.preflightChecklist.map((item) => (
              <div key={item.key} className="flex items-start justify-between gap-4 p-4">
                <div className="flex items-start gap-3">
                  <button
                    type="button"
                    onClick={() => void handleToggleChecklist(item.key)}
                    disabled={busyAction !== null}
                    className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors ${
                      item.verified
                        ? 'border-emerald-500 bg-emerald-600 text-white'
                        : 'border-slate-600 bg-slate-900 text-transparent hover:border-slate-400'
                    }`}
                    aria-label={`Toggle ${item.label}`}
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                  <div>
                    <div className="text-sm font-medium text-white">{item.label}</div>
                    <div className="mt-0.5 text-xs text-slate-400">{item.detail}</div>
                  </div>
                </div>
                <span
                  className={`shrink-0 text-xs font-medium ${
                    item.verified ? 'text-emerald-400' : 'text-amber-300'
                  }`}
                >
                  {item.verified ? 'Verified' : 'Pending'}
                </span>
              </div>
            ))}
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => void handleCaptureSnapshot()}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
            >
              <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
              Re-Capture Pre-Cutover NAS Snapshot
            </button>
            <button
              type="button"
              onClick={() => setActiveStep(4)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
            >
              Open Step 4: Parallel Run, Delta Sync & Rollback
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* STEP 4: PARALLEL RUN, DELTA SYNC & INSTANT ROLLBACK SAFETY CONTROLS   */}
      {/* ===================================================================== */}
      {activeStep === 4 && (
        <div className="space-y-5">
          {/* ------------------------------------------------------------------- */}
          {/* 1. PARALLEL RUN & DUAL-PORTAL VERIFICATION MODE                     */}
          {/* ------------------------------------------------------------------- */}
          <section className="rounded-xl border border-slate-800 bg-[#0b1220] p-5">
            <div className="flex flex-col gap-4 border-b border-slate-800 pb-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
                  <GitCompare className="h-4 w-4" />
                  1. Parallel Run & Dual-Portal Verification Mode
                </div>
                <h3 className="mt-1 text-base font-semibold text-white">
                  Side-by-Side Reconciliation Dashboard (Legacy vs. SkilCoreOSS Portal)
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Run both systems in parallel for 3–7 days to verify active PPPoE counts, daily MFS collections, and package/expiry parity before decommissioning the legacy portal.
                </p>
              </div>

              {/* Parallel Run Toggle & 3-7 Day Window Selector */}
              <div className="flex flex-wrap items-center gap-3">
                <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1">
                  {[3, 5, 7].map((days) => (
                    <button
                      key={days}
                      type="button"
                      disabled={busyAction !== null || state.status === 'Legacy Decommissioned'}
                      onClick={() => void handleToggleParallelRun(true, days)}
                      className={`whitespace-nowrap shrink-0 rounded-md px-2.5 py-1 text-xs font-medium transition-colors ${
                        state.parallelRunWindowDays === days
                          ? 'bg-cyan-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {days} Days
                    </button>
                  ))}
                </div>

                <button
                  type="button"
                  disabled={busyAction !== null || state.status === 'Legacy Decommissioned'}
                  onClick={() => void handleToggleParallelRun(!state.parallelRunEnabled)}
                  className={`inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border px-3.5 py-1.5 text-xs font-semibold transition-colors disabled:opacity-50 ${
                    state.parallelRunEnabled
                      ? 'border-cyan-500/50 bg-cyan-600 text-white hover:bg-cyan-500'
                      : 'border-slate-700 bg-slate-900 text-slate-200 hover:bg-slate-800'
                  }`}
                >
                  <span>Parallel Run Mode: {state.parallelRunEnabled ? 'ON' : 'OFF'}</span>
                </button>
              </div>
            </div>

            {/* Side-by-Side Reconciliation KPI Strip */}
            <div className="mt-4 grid grid-cols-1 gap-4 lg:grid-cols-3">
              {/* Active PPPoE Comparison */}
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Total Active PPPoE Sessions</span>
                  <span className={`font-mono font-semibold ${pppoeDiff === 0 ? 'text-emerald-400' : 'text-amber-300'}`}>
                    {pppoeMatchPct}% Match
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-800/80 pt-3">
                  <div>
                    <div className="text-[11px] text-slate-500">Legacy Router</div>
                    <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-white">
                      {state.reconciliation.legacyActivePppoe.toLocaleString()}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Our Portal</div>
                    <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-cyan-300">
                      {state.reconciliation.portalActivePppoe.toLocaleString()}
                    </div>
                  </div>
                </div>
                <div className="mt-2.5 text-xs">
                  {pppoeDiff === 0 ? (
                    <span className="text-emerald-400">Exact session parity across all BNGs</span>
                  ) : (
                    <span className="text-amber-300 font-mono">
                      Variance: {pppoeDiff > 0 ? `-${pppoeDiff}` : `+${Math.abs(pppoeDiff)}`} session(s) pending sync
                    </span>
                  )}
                </div>
              </div>

              {/* Daily Collections Comparison */}
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-4">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Daily bKash / Nagad / Cash Collections</span>
                  <span
                    className={`font-mono font-semibold ${
                      collectionsDiff === 0 ? 'text-emerald-400' : 'text-amber-300'
                    }`}
                  >
                    {collectionsDiff === 0 ? 'Balanced' : `Δ ${formatBdt(Math.abs(collectionsDiff))}`}
                  </span>
                </div>
                <div className="mt-3 grid grid-cols-2 gap-3 border-t border-slate-800/80 pt-3">
                  <div>
                    <div className="text-[11px] text-slate-500">Legacy Export</div>
                    <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-white">
                      {formatBdt(state.reconciliation.legacyDailyCollectionsBdt)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[11px] text-slate-500">Our Portal Ledger</div>
                    <div className="mt-0.5 font-mono text-xl font-semibold tabular-nums text-cyan-300">
                      {formatBdt(state.reconciliation.portalDailyCollectionsBdt)}
                    </div>
                  </div>
                </div>
                <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 font-mono text-[11px] text-slate-400">
                  <span>bKash: {formatBdt(state.reconciliation.bKashPortalBdt)}</span>
                  <span>Nagad: {formatBdt(state.reconciliation.nagadPortalBdt)}</span>
                  <span>Cash: {formatBdt(state.reconciliation.cashPortalBdt)}</span>
                </div>
              </div>

              {/* Discrepancy & Sign-Off Readiness */}
              <div className="flex flex-col justify-between rounded-lg border border-slate-800 bg-slate-950/70 p-4">
                <div>
                  <div className="flex items-center justify-between text-xs text-slate-400">
                    <span>Verification Health & Cutover Sign-Off</span>
                    <span className="font-mono text-slate-300">
                      {state.parallelRunWindowDays}d Window
                    </span>
                  </div>
                  <div className="mt-2.5 flex items-baseline gap-2">
                    <span
                      className={`font-mono text-2xl font-semibold tabular-nums ${
                        openDiscrepancies.length === 0 ? 'text-emerald-400' : 'text-amber-300'
                      }`}
                    >
                      {openDiscrepancies.length}
                    </span>
                    <span className="text-xs text-slate-300">
                      open package / expiry discrepancies
                    </span>
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    Last reconciled: <span className="font-mono">{formatDateTime(state.reconciliation.lastSyncedAt)}</span>
                  </p>
                </div>

                <div className="mt-3 pt-2 border-t border-slate-800/80">
                  {state.status === 'Legacy Decommissioned' ? (
                    <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
                      <ShieldCheck className="h-4 w-4 shrink-0" />
                      <span>
                        Signed off by {state.decommissionedBy} ({formatDateTime(state.decommissionedAt)})
                      </span>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={!canDecommission || busyAction !== null}
                      onClick={() => setDecommissionModalOpen(true)}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                    >
                      <ClipboardCheck className="h-4 w-4" />
                      Sign-Off & Decommission Legacy Portal
                    </button>
                  )}
                  {!canDecommission && state.status !== 'Legacy Decommissioned' && (
                    <p className="mt-1.5 text-[11px] text-slate-500">
                      {openDiscrepancies.length > 0
                        ? `Resolve all ${openDiscrepancies.length} discrepancy row(s) below to unlock sign-off.`
                        : unverifiedChecklistCount > 0
                          ? `Complete ${unverifiedChecklistCount} pre-flight check(s) in Step 3 to unlock sign-off.`
                          : 'Resume live cutover before final sign-off.'}
                    </p>
                  )}
                </div>
              </div>
            </div>

            {/* Parallel Run Reconciliation Dashboard: Daily Discrepancy Alert + Side-by-Side PPPoE Counts & bKash/Nagad Billing Ledger */}
            <ParallelRunReconciliationDashboard
              token={token}
              state={state}
              onStateUpdated={hydrateFromState}
              onNotifySuccess={notifySuccess}
              onNotifyError={notifyError}
            />

            {/* Package & Expiry Date Discrepancy Checker */}
            <div className="mt-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h4 className="text-sm font-semibold text-white">
                    Package & Expiry Date Discrepancy Checker
                  </h4>
                  <p className="text-xs text-slate-400">
                    Highlights any subscriber package, expiry date, or billing status mismatch between the legacy portal and our portal for 1-click reconciliation.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex items-center rounded-lg border border-slate-800 bg-slate-950 p-0.5 text-xs">
                    {(['all', 'open', 'resolved'] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setDiscrepancyFilter(tab)}
                        className={`rounded-md px-2.5 py-1 capitalize transition-colors ${
                          discrepancyFilter === tab
                            ? 'bg-slate-800 text-white'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {tab}
                      </button>
                    ))}
                  </div>

                  {openDiscrepancies.length > 0 && (
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() => void handleFixDiscrepancy(undefined, true)}
                      className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                    >
                      <Wrench className="h-3.5 w-3.5" />
                      {busyAction === 'fix-all'
                        ? 'Fixing All...'
                        : `1-Click Fix All (${openDiscrepancies.length})`}
                    </button>
                  )}
                </div>
              </div>

              <div className="mt-3 overflow-x-auto rounded-lg border border-slate-800">
                <table className="w-full min-w-[740px] border-collapse text-left text-xs">
                  <thead className="bg-slate-900/90 text-[11px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="px-4 py-2.5 font-medium">Subscriber / PPPoE</th>
                      <th className="px-4 py-2.5 font-medium">Mismatch Type</th>
                      <th className="px-4 py-2.5 font-medium">Legacy Value</th>
                      <th className="px-4 py-2.5 font-medium">Our Portal Value</th>
                      <th className="px-4 py-2.5 text-right font-medium">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80 bg-slate-950/40">
                    {filteredDiscrepancies.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-6 text-center text-slate-400">
                          No discrepancy items match this filter.
                        </td>
                      </tr>
                    ) : (
                      filteredDiscrepancies.map((item) => (
                        <tr key={item.id} className="hover:bg-slate-900/40">
                          <td className="px-4 py-2.5">
                            <div className="font-medium text-white">{item.subscriberName}</div>
                            <div className="font-mono text-[11px] text-slate-400">
                              {item.userId} · {item.pppoeUsername} · {item.popName}
                            </div>
                          </td>
                          <td className="px-4 py-2.5">
                            <span className="font-medium text-slate-200">{item.field}</span>
                            {item.monthlyDiffBdt > 0 && !item.resolved && (
                              <div className="font-mono text-[11px] text-amber-300">
                                Δ {formatBdt(item.monthlyDiffBdt)}/mo
                              </div>
                            )}
                          </td>
                          <td className="px-4 py-2.5 font-mono text-emerald-300">{item.legacyValue}</td>
                          <td
                            className={`px-4 py-2.5 font-mono ${
                              item.resolved ? 'text-emerald-300' : 'text-amber-300'
                            }`}
                          >
                            {item.portalValue}
                          </td>
                          <td className="px-4 py-2.5 text-right">
                            {item.resolved ? (
                              <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-400">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                Fixed
                              </span>
                            ) : (
                              <button
                                type="button"
                                disabled={busyAction !== null}
                                onClick={() => void handleFixDiscrepancy(item.id, false)}
                                className="inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-md border border-cyan-500/40 bg-cyan-950/40 px-2.5 py-1 text-xs font-medium text-cyan-300 hover:bg-cyan-900/50 disabled:opacity-50"
                              >
                                <Wrench className="h-3 w-3" />
                                {busyAction === `fix-${item.id}` ? 'Fixing...' : '1-Click Fix'}
                              </button>
                            )}
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </section>

          {/* ------------------------------------------------------------------- */}
          {/* 2. 1-CLICK DELTA SYNC ENGINE (CATCH-UP SYNC BEFORE FINAL CUTOVER)   */}
          {/* ------------------------------------------------------------------- */}
          <section className="rounded-xl border border-slate-800 bg-[#0b1220] p-5">
            <div className="flex flex-col gap-4 border-b border-slate-800 pb-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
                  <Layers className="h-4 w-4" />
                  2. 1-Click Delta Sync Engine (Catch-Up Sync Before Final Cutover)
                </div>
                <h3 className="mt-1 text-base font-semibold text-white">
                  Incremental Legacy Catch-Up Without Duplicates or Overwrites
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Imports only changes recorded in {state.legacyVendor} after the initial bulk import — new subscribers, recent MFS payments, package upgrades, and extended expiry dates — preserving every already-verified account.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => setShowCustomDeltaInput((v) => !v)}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  <Upload className="h-3.5 w-3.5" />
                  {showCustomDeltaInput ? 'Hide Custom CSV Batch' : 'Optional Delta CSV'}
                </button>
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleRunDeltaSync()}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${busyAction === 'delta-sync' ? 'animate-spin' : ''}`} />
                  {busyAction === 'delta-sync'
                    ? 'Running Incremental Sync...'
                    : 'Run Delta Sync (Incremental Update)'}
                </button>
              </div>
            </div>

            {showCustomDeltaInput && (
              <div className="mt-4 space-y-3 rounded-lg border border-slate-800 bg-slate-950/70 p-4">
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-slate-300">Delta Batch Label</span>
                    <input
                      type="text"
                      value={deltaSourceLabel}
                      onChange={(e) => setDeltaSourceLabel(e.target.value)}
                      placeholder="e.g., Pre-Cutover Final 4-Hour Legacy Export"
                      className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs text-white focus:border-cyan-500 focus:outline-none"
                    />
                  </label>
                  <div className="flex items-end text-[11px] text-slate-400">
                    Format per line: <code className="ml-1 font-mono text-cyan-300">type,userId,name,amountOrValue</code> (types: new, payment, upgrade, expiry)
                  </div>
                </div>
                <textarea
                  rows={4}
                  value={deltaCsvText}
                  onChange={(e) => setDeltaCsvText(e.target.value)}
                  placeholder={'new,AMB-50112,Karim Telecom,100Mbps\npayment,AMB-41200,bKash-Trx8821,1500\nexpiry,AMB-43105,Extended,2027-01-15'}
                  className="w-full rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 font-mono text-xs text-slate-200 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            )}

            {/* Latest Delta Audit KPI Callout Row */}
            {latestDelta && (
              <div className="mt-4 grid grid-cols-2 gap-3 lg:grid-cols-5">
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
                  <div className="text-[11px] text-slate-400">New Customers</div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-400">
                    +{latestDelta.newCustomersAdded}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
                  <div className="text-[11px] text-slate-400">Payments Updated</div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-cyan-300">
                    {latestDelta.paymentsUpdated}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                    {formatBdt(latestDelta.paymentsTotalBdt)}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
                  <div className="text-[11px] text-slate-400">Expiry Dates Extended</div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-white">
                    {latestDelta.expiryDatesExtended}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
                  <div className="text-[11px] text-slate-400">Package Upgrades</div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-white">
                    {latestDelta.packagesUpgraded}
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3.5">
                  <div className="text-[11px] text-slate-400">Duplicates Created</div>
                  <div className="mt-1 font-mono text-xl font-semibold tabular-nums text-emerald-400">
                    {latestDelta.duplicatesSkipped}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-slate-500">
                    {latestDelta.verifiedRecordsPreserved.toLocaleString()} preserved
                  </div>
                </div>
              </div>
            )}

            {/* Delta Audit Log History */}
            <div className="mt-4 space-y-2.5">
              <div className="flex items-center justify-between text-xs text-slate-400">
                <span className="flex items-center gap-1.5 font-medium text-slate-200">
                  <History className="h-3.5 w-3.5 text-cyan-400" />
                  Delta Audit Log ({state.deltaLogs.length} runs)
                </span>
                <span>Idempotent deduplication enforced on every sync</span>
              </div>

              <div className="divide-y divide-slate-800/80 rounded-lg border border-slate-800 bg-slate-950/50">
                {state.deltaLogs.map((log) => (
                  <div key={log.id} className="p-3.5">
                    <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:justify-between">
                      <div className="text-xs font-medium text-white">
                        {log.sourceLabel}
                        <span className="ml-2 font-normal text-slate-400">by {log.triggeredBy}</span>
                      </div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {formatDateTime(log.runAt)}
                      </div>
                    </div>
                    <div className="mt-1.5 flex flex-wrap gap-x-3 gap-y-1 font-mono text-xs">
                      <span className="text-emerald-400">+{log.newCustomersAdded} New Customers</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-cyan-300">{log.paymentsUpdated} Payments Updated</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-200">{log.expiryDatesExtended} Expiry Dates Extended</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-emerald-400">{log.duplicatesSkipped} Duplicates</span>
                    </div>
                    <ul className="mt-2 space-y-0.5 text-xs text-slate-400">
                      {log.changesSummary.map((line, idx) => (
                        <li key={idx}>• {line}</li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          </section>

          {/* ------------------------------------------------------------------- */}
          {/* 3. INSTANT ROLLBACK SAFETY SWITCH & ROUTEROS / JUNOS SCRIPT VAULT   */}
          {/* ------------------------------------------------------------------- */}
          <section className="rounded-xl border border-rose-500/30 bg-[#0b1220] p-5">
            <div className="flex flex-col gap-4 border-b border-slate-800 pb-4 lg:flex-row lg:items-center lg:justify-between">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-rose-400">
                  <ShieldAlert className="h-4 w-4" />
                  3. Instant Rollback Safety Switch (Fail-Safe Cutover Protection)
                </div>
                <h3 className="mt-1 text-base font-semibold text-white">
                  Zero-Drop Revert to Legacy RADIUS + Pre-Cutover NAS Snapshot Vault
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Automatically snapshots pre-cutover NAS/RADIUS settings so your NOC can revert primary authentication back to{' '}
                  <span className="font-mono text-slate-200">{state.preCutoverSnapshot.legacyRadiusIp}</span>{' '}
                  in seconds without disconnecting any active PPPoE session during the first 24 hours of live cutover.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={busyAction !== null}
                  onClick={() => void handleCaptureSnapshot()}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800 disabled:opacity-50"
                >
                  <RefreshCw className={`h-3.5 w-3.5 ${busyAction === 'snapshot' ? 'animate-spin' : ''}`} />
                  Refresh Pre-Cutover Snapshot
                </button>
                <button
                  type="button"
                  onClick={() => setRollbackModalOpen(true)}
                  disabled={busyAction !== null}
                  className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-rose-500/60 bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  Instant Rollback to Legacy RADIUS
                </button>
              </div>
            </div>

            <div className="mt-4 grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Left: 1-Click RouterOS & Junos Rollback Script Vault */}
              <div className="space-y-3 lg:col-span-7">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1 text-xs">
                    <button
                      type="button"
                      onClick={() => setScriptTab('routeros')}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-1 font-medium transition-colors ${
                        scriptTab === 'routeros'
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <Terminal className="h-3.5 w-3.5 text-cyan-400" />
                      MikroTik RouterOS (.rsc)
                    </button>
                    <button
                      type="button"
                      onClick={() => setScriptTab('junos')}
                      className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md px-3 py-1 font-medium transition-colors ${
                        scriptTab === 'junos'
                          ? 'bg-slate-800 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      <FileCode2 className="h-3.5 w-3.5 text-amber-400" />
                      Juniper Junos (.conf)
                    </button>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        void handleCopyScript(
                          scriptTab,
                          scriptTab === 'routeros'
                            ? state.preCutoverSnapshot.routerOsRollbackScript
                            : state.preCutoverSnapshot.junosRollbackScript
                        )
                      }
                      className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                    >
                      {copiedScript === scriptTab ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                          Copied
                        </>
                      ) : (
                        <>
                          <Copy className="h-3.5 w-3.5" />
                          Copy 1-Click Script
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleDownloadScript(
                          scriptTab,
                          scriptTab === 'routeros'
                            ? state.preCutoverSnapshot.routerOsRollbackScript
                            : state.preCutoverSnapshot.junosRollbackScript,
                          state.preCutoverSnapshot.id
                        )
                      }
                      className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:bg-slate-800"
                    >
                      <Download className="h-3.5 w-3.5" />
                      Download
                    </button>
                  </div>
                </div>

                <pre className="max-h-72 overflow-auto rounded-lg border border-slate-800 bg-[#060912] p-4 font-mono text-[11px] leading-relaxed text-slate-200">
                  {scriptTab === 'routeros'
                    ? state.preCutoverSnapshot.routerOsRollbackScript
                    : state.preCutoverSnapshot.junosRollbackScript}
                </pre>
              </div>

              {/* Right: Automatic Pre-Cutover NAS Snapshot & Rollback History */}
              <div className="space-y-3 lg:col-span-5">
                <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-4 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">Pre-Cutover NAS / RADIUS Snapshot</span>
                    <span className="font-mono text-[11px] text-emerald-400">
                      <Clock className="mr-1 inline h-3 w-3" />
                      24h Fail-Safe Armed
                    </span>
                  </div>
                  <div className="mt-3 space-y-1.5 font-mono text-[11px]">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Snapshot ID</span>
                      <span className="text-slate-200">{state.preCutoverSnapshot.id}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Legacy RADIUS</span>
                      <span className="text-emerald-300">
                        {state.preCutoverSnapshot.legacyRadiusIp}:{state.preCutoverSnapshot.legacyRadiusAuthPort}/
                        {state.preCutoverSnapshot.legacyRadiusAcctPort}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Shared Secret</span>
                      <span className="text-slate-300">{state.preCutoverSnapshot.legacyRadiusSecretMasked}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Integrity Hash</span>
                      <span className="text-cyan-300">{state.preCutoverSnapshot.snapshotChecksum}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Captured</span>
                      <span className="text-slate-300">{formatDateTime(state.preCutoverSnapshot.capturedAt)}</span>
                    </div>
                  </div>
                </div>

                {/* Protected Router Inventory */}
                <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3.5">
                  <div className="text-xs font-semibold text-slate-200">
                    Protected BNG Routers ({state.preCutoverSnapshot.routers.length})
                  </div>
                  <div className="mt-2 space-y-1.5">
                    {state.preCutoverSnapshot.routers.map((router) => (
                      <div
                        key={router.routerName}
                        className="flex items-center justify-between text-xs border-b border-slate-800/60 pb-1.5 last:border-b-0 last:pb-0"
                      >
                        <div>
                          <div className="font-medium text-slate-200">{router.routerName}</div>
                          <div className="font-mono text-[11px] text-slate-500">
                            {router.vendor} · {router.mgmtIp}
                          </div>
                        </div>
                        <div className="text-right font-mono text-[11px] text-cyan-300 tabular-nums">
                          {router.activePppoeCount.toLocaleString()} PPPoE
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Rollback Audit History */}
                {state.rollbackHistory.length > 0 && (
                  <div className="rounded-lg border border-slate-800 bg-slate-950/50 p-3.5">
                    <div className="text-xs font-semibold text-slate-200">Rollback & Resume Audit Trail</div>
                    <div className="mt-2 space-y-2">
                      {state.rollbackHistory.slice(0, 4).map((ev) => (
                        <div key={ev.id} className="rounded border border-slate-800/80 bg-slate-900/50 p-2 text-[11px]">
                          <div className="flex items-center justify-between">
                            <span
                              className={
                                ev.status === 'Rolled Back to Legacy'
                                  ? 'font-semibold text-rose-400'
                                  : 'font-semibold text-emerald-400'
                              }
                            >
                              {ev.status}
                            </span>
                            <span className="font-mono text-slate-500">{formatDateTime(ev.triggeredAt)}</span>
                          </div>
                          <div className="mt-1 text-slate-300">{ev.reason}</div>
                          <div className="mt-0.5 font-mono text-slate-500">
                            Target: {ev.targetRadiusIp} · {ev.activeSessionsPreserved.toLocaleString()} sessions preserved · by {ev.triggeredBy}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </section>
        </div>
      )}

      {/* ===================================================================== */}
      {/* PROTECTED MODAL: INSTANT ROLLBACK TO LEGACY RADIUS                    */}
      {/* ===================================================================== */}
      {rollbackModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-xl border border-rose-500/40 bg-[#0b1220] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <div className="rounded-lg border border-rose-500/40 bg-rose-950/50 p-2 text-rose-400">
                  <ShieldAlert className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-base font-semibold text-white">
                    Confirm Instant Rollback to Legacy RADIUS
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Protected fail-safe action. Reverts primary AAA back to{' '}
                    <span className="font-mono text-rose-300">{state.preCutoverSnapshot.legacyRadiusIp}</span>{' '}
                    using snapshot <span className="font-mono text-slate-200">{state.preCutoverSnapshot.id}</span> with zero active PPPoE session drops.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setRollbackModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmRollback} className="mt-5 space-y-4">
              <div className="rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300">
                <div>
                  Routers Reverted: <span className="font-mono text-white">{state.preCutoverSnapshot.routers.length} BNGs</span>
                </div>
                <div className="mt-1">
                  Active PPPoE Sessions Preserved:{' '}
                  <span className="font-mono text-emerald-400">{totalSnapshotSessions.toLocaleString()} (0 drops)</span>
                </div>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">Audit / Incident Reason</span>
                <input
                  type="text"
                  required
                  minLength={3}
                  value={rollbackReason}
                  onChange={(e) => setRollbackReason(e.target.value)}
                  placeholder="e.g., Observed CoA timeout on Uttara BNG during peak traffic"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:border-rose-500 focus:outline-none"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-300">
                  Type <code className="font-mono font-semibold text-rose-400">ROLLBACK</code> to unlock emergency switch
                </span>
                <input
                  type="text"
                  required
                  value={rollbackConfirmPhrase}
                  onChange={(e) => setRollbackConfirmPhrase(e.target.value)}
                  placeholder="ROLLBACK"
                  className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-sm uppercase text-white focus:border-rose-500 focus:outline-none"
                />
              </label>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setRollbackModalOpen(false)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={
                    busyAction !== null ||
                    rollbackConfirmPhrase.trim().toUpperCase() !== 'ROLLBACK' ||
                    rollbackReason.trim().length < 3
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-500 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
                >
                  <Lock className="h-3.5 w-3.5" />
                  {busyAction === 'rollback' ? 'Executing Rollback...' : 'Execute Instant Rollback'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* FINAL SIGN-OFF MODAL: DECOMMISSION LEGACY PORTAL                      */}
      {/* ===================================================================== */}
      {decommissionModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-emerald-500/40 bg-[#0b1220] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-semibold text-white">
                  Sign-Off & Decommission Legacy Portal
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  All active PPPoE sessions ({state.reconciliation.portalActivePppoe.toLocaleString()}), daily collections ({formatBdt(state.reconciliation.portalDailyCollectionsBdt)}), and pre-flight checks are 100% reconciled.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDecommissionModalOpen(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 rounded-lg border border-emerald-500/30 bg-emerald-950/20 p-3.5 text-xs text-emerald-200">
              Confirming sign-off will conclude the Parallel Run window, archive the pre-cutover snapshot for audit compliance, and mark{' '}
              <strong>{state.legacyVendor}</strong> as officially decommissioned.
            </div>

            <div className="mt-5 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDecommissionModalOpen(false)}
                className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 hover:bg-slate-800"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busyAction !== null}
                onClick={() => void handleDecommission()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-50"
              >
                <ShieldCheck className="h-3.5 w-3.5" />
                {busyAction === 'decommission' ? 'Signing Off...' : 'Confirm Final Sign-Off'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

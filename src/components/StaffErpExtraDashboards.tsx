import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Banknote,
  BarChart3,
  CheckCheck,
  CheckCircle2,
  ClipboardCheck,
  DollarSign,
  Lock,
  RotateCcw,
  Router,
  Server,
  Shield,
  ShieldAlert,
  TrendingUp,
  Users,
  Wallet,
} from 'lucide-react';
import {
  ErpApprovalRequest,
  ErpDisbursementChannel,
  StaffErpWorkspacePayload,
} from '../types';
import { formatBdt, SequentialApprovalStepper } from './StaffErpWidgets';

interface ExtraDashboardSharedProps {
  workspace: StaffErpWorkspacePayload;
  busyId: string | null;
  onDecideRequest: (
    requestId: string,
    payload: {
      stepIndex?: number;
      action: 'approve' | 'return' | 'override';
      approverName: string;
      remarks?: string;
      adjustedAmountBdt?: number;
    }
  ) => Promise<void>;
  onVerifyWorkLog: (workLogId: string, remarks: string) => Promise<void>;
  onBulkApproveDgm: () => Promise<void>;
  onDisburseRequest: (requestId: string, channel: ErpDisbursementChannel) => Promise<void>;
  onDecideLeave: (leaveId: string, status: 'Approved' | 'Declined') => Promise<void>;
}

const ROLE_PERMISSION_MATRIX = [
  { role: 'Field / POP Engineer', physicalInstall: true, cbasSubmit: true, step1Audit: false, step2Accounts: false, step3Dgm: false, disburse: false },
  { role: 'System Admin (Step 1)', physicalInstall: true, cbasSubmit: true, step1Audit: true, step2Accounts: false, step3Dgm: false, disburse: false },
  { role: 'Accounts Officer (Step 2)', physicalInstall: false, cbasSubmit: true, step1Audit: false, step2Accounts: true, step3Dgm: false, disburse: true },
  { role: 'Head of Operations (Final)', physicalInstall: false, cbasSubmit: false, step1Audit: false, step2Accounts: false, step3Dgm: true, disburse: false },
];

/* ============================================================================
   1. SYSTEM ADMIN EXTRA-FACILITY DASHBOARD (Step 1 Technical Audit)
   ============================================================================ */
export const SystemAdminExtraDashboard: React.FC<ExtraDashboardSharedProps> = ({
  workspace,
  busyId,
  onDecideRequest,
  onVerifyWorkLog,
}) => {
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [logRemarksMap, setLogRemarksMap] = useState<Record<string, string>>({});

  const step1Queue = useMemo(() => {
    return workspace.approvalRequests.filter((req) => {
      if (req.overallStatus !== 'In Review') return false;
      const idx = req.steps.findIndex((s) => s.status === 'Pending');
      if (idx < 0) return false;
      const step = req.steps[idx];
      return step.roleKey === 'system_admin';
    });
  }, [workspace.approvalRequests]);
  const approverLabel = workspace.myApprovalContext?.actorName || 'System Engineer';

  const unverifiedLogs = useMemo(
    () => workspace.workLogs.filter((w) => !w.verifiedByAdmin),
    [workspace.workLogs]
  );

  return (
    <div className="space-y-6">
      {/* KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="text-xs text-slate-400">Pending Technical Queue (Step 1)</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-300">
            {step1Queue.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Requires System Admin verification</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="text-xs text-slate-400">Unverified Field Work Logs</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-cyan-300">
            {unverifiedLogs.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Engineer daily task logs awaiting audit</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="text-xs text-slate-400">OLT &amp; MikroTik Fleet Online</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-400">
            {workspace.networkSummary.activeOlts} OLT · {workspace.networkSummary.connectedRouters} NAS
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {workspace.networkSummary.onlineSubscribers}/{workspace.networkSummary.totalSubscribers} subscribers live
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="text-xs text-slate-400">Optical LOS Alerts</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-rose-400">
            {workspace.networkSummary.losAlerts}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">
            {workspace.networkSummary.openTickets} active field tickets
          </div>
        </div>
      </div>

      {/* Pending Technical & Device Requisitions Queue */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <ClipboardCheck className="h-4 w-4 text-cyan-400" />
              <span>Pending Technical &amp; Device Requisitions Queue (Step 1)</span>
            </h3>
            <p className="text-xs text-slate-400">
              Verify fiber/device usage and field logs to unlock Step 2 (Accounts Audit).
            </p>
          </div>
          <span className="rounded border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-cyan-300">
            {step1Queue.length} Waiting
          </span>
        </div>

        {step1Queue.length === 0 ? (
          <div className="rounded-lg border border-slate-800 bg-[#070c17] p-6 text-center text-xs text-slate-400">
            All Step 1 technical requisitions and installation sign-offs have been processed.
          </div>
        ) : (
          <div className="space-y-3">
            {step1Queue.map((item) => {
              const pendingIdx = item.steps.findIndex((s) => s.status === 'Pending');
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-800 bg-[#070c17] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-cyan-300">{item.refNo}</span>
                        <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-slate-300">
                          {item.voucherType}
                        </span>
                        <span className="text-xs text-slate-400">
                          by <strong className="text-slate-200">{item.employeeName}</strong> ({item.employeeCode})
                        </span>
                      </div>
                      <h4 className="text-sm font-semibold text-white">{item.title}</h4>
                      <p className="text-xs text-slate-400">{item.description}</p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-[10px] uppercase text-slate-500">Requested</div>
                      <div className="text-base font-bold text-amber-300">
                        {formatBdt(item.requestedAmountBdt)}
                      </div>
                    </div>
                  </div>

                  <SequentialApprovalStepper request={item} />

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                    <input
                      type="text"
                      value={remarksMap[item.id] || ''}
                      onChange={(e) => setRemarksMap((m) => ({ ...m, [item.id]: e.target.value }))}
                      placeholder="Technical verification remarks (e.g. OLT serial & GIS drop verified)..."
                      className="flex-1 min-w-[220px] rounded-lg border border-slate-700 bg-[#0d1424] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() =>
                        void onDecideRequest(item.id, {
                          stepIndex: pendingIdx,
                          action: 'approve',
                          approverName: approverLabel,
                          remarks: remarksMap[item.id] || 'Technical completion & device usage verified.',
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Verify &amp; Forward to Next Tier</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() =>
                        void onDecideRequest(item.id, {
                          stepIndex: pendingIdx,
                          action: 'return',
                          approverName: approverLabel,
                          remarks: remarksMap[item.id] || 'Returned by System for technical proof.',
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Return</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Engineer Work Log Auditor + OLT/MikroTik Provisioning Status */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <Activity className="h-4 w-4 text-emerald-400" />
            <span>Engineer Daily Work Log Auditor</span>
          </h3>
          <div className="space-y-2.5">
            {workspace.workLogs.slice(0, 6).map((log) => (
              <div key={log.id} className="rounded-lg border border-slate-800 bg-[#070c17] p-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="text-xs font-bold text-white">{log.employeeName}</span>
                    <span className="ml-2 font-mono text-[11px] text-slate-400">
                      {log.employeeCode} · {log.date} · {log.hoursSpent}h
                    </span>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      log.verifiedByAdmin
                        ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/35'
                        : 'bg-amber-500/15 text-amber-300 border border-amber-500/35'
                    }`}
                  >
                    {log.verifiedByAdmin ? `Verified (${log.adminVerifiedBy})` : 'Pending Audit'}
                  </span>
                </div>
                <p className="text-xs text-slate-300">{log.summary}</p>
                {!log.verifiedByAdmin && (
                  <div className="flex items-center gap-2 pt-1">
                    <input
                      type="text"
                      value={logRemarksMap[log.id] || ''}
                      onChange={(e) => setLogRemarksMap((m) => ({ ...m, [log.id]: e.target.value }))}
                      placeholder="Audit note..."
                      className="flex-1 rounded-lg border border-slate-700 bg-[#0d1424] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-cyan-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={busyId === log.id}
                      onClick={() =>
                        void onVerifyWorkLog(
                          log.id,
                          logRemarksMap[log.id] || 'Field work verified against OLT & GIS records.'
                        )
                      }
                      className="rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                    >
                      Verify Log
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* OLT / MikroTik Provisioning Status & Role Permission Matrix */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <Router className="h-4 w-4 text-amber-300" />
              <span>OLT &amp; MikroTik Provisioning Checklist</span>
            </h3>
            <div className="space-y-2">
              {workspace.installations.map((inst) => (
                <div
                  key={inst.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#070c17] px-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-semibold text-white">{inst.subscriberName}</div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {inst.mikrotikRouter} · VLAN {inst.vlanId} · {inst.opticalRxDbm} dBm
                    </div>
                  </div>
                  <span
                    className={`shrink-0 rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      inst.logicalCompleted
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {inst.status}
                  </span>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <Shield className="h-4 w-4 text-cyan-400" />
              <span>ERP Role Permission Matrix</span>
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-[11px]">
                <thead>
                  <tr className="border-b border-slate-800 text-slate-400">
                    <th className="py-1.5 pr-2">Role</th>
                    <th className="py-1.5 px-1 text-center">Install</th>
                    <th className="py-1.5 px-1 text-center">Step 1</th>
                    <th className="py-1.5 px-1 text-center">Step 2</th>
                    <th className="py-1.5 px-1 text-center">Step 3</th>
                    <th className="py-1.5 pl-1 text-center">Pay</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {ROLE_PERMISSION_MATRIX.map((row) => (
                    <tr key={row.role}>
                      <td className="py-1.5 pr-2 font-medium text-slate-200">{row.role}</td>
                      {[row.physicalInstall, row.step1Audit, row.step2Accounts, row.step3Dgm, row.disburse].map(
                        (ok, idx) => (
                          <td key={idx} className="py-1.5 px-1 text-center font-mono">
                            {ok ? (
                              <span className="text-emerald-400">✓</span>
                            ) : (
                              <span className="text-slate-600">—</span>
                            )}
                          </td>
                        )
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   2. ACCOUNTS EXTRA-FACILITY DASHBOARD (Step 2 Audit, Ledgers & Disbursement)
   ============================================================================ */
export const AccountsExtraDashboard: React.FC<ExtraDashboardSharedProps> = ({
  workspace,
  busyId,
  onDecideRequest,
  onDisburseRequest,
}) => {
  const [adjustedMap, setAdjustedMap] = useState<Record<string, string>>({});
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [channelMap, setChannelMap] = useState<Record<string, ErpDisbursementChannel>>({});

  const step2Queue = useMemo(() => {
    return workspace.approvalRequests.filter((req) => {
      if (req.overallStatus !== 'In Review') return false;
      const pendingIdx = req.steps.findIndex((s) => s.status === 'Pending');
      if (pendingIdx < 0) return false;
      const step = req.steps[pendingIdx];
      return step.roleKey === 'accounts' || step.roleKey === 'finance_controller';
    });
  }, [workspace.approvalRequests]);
  const approverLabel = workspace.myApprovalContext?.actorName || 'Account Team';

  const disbursementQueue = useMemo(() => {
    return workspace.approvalRequests.filter((req) => req.overallStatus === 'Approved');
  }, [workspace.approvalRequests]);

  const pendingPayoutTotal = disbursementQueue
    .filter((r) => r.disbursementStatus === 'Pending')
    .reduce((sum, r) => sum + r.approvedAmountBdt, 0);

  const disbursedTotal = disbursementQueue
    .filter((r) => r.disbursementStatus === 'Disbursed')
    .reduce((sum, r) => sum + r.approvedAmountBdt, 0);

  const totalAdvances = workspace.employees.reduce((sum, e) => sum + e.advanceBalanceBdt, 0);

  return (
    <div className="space-y-6">
      {/* Accounts KPI Strip */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="text-xs text-slate-400">Voucher Audit Queue (Step 2)</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-300">
            {step2Queue.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">System Admin verified, ready for audit</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="text-xs text-slate-400">Approved Payout Pending</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-cyan-300">
            {formatBdt(pendingPayoutTotal)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Ready for Cash / bKash / Bank release</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="text-xs text-slate-400">Disbursed This Period</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-400">
            {formatBdt(disbursedTotal)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Posted to Employee-Wise Ledger</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="text-xs text-slate-400">Staff Unsettled Advances</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
            {formatBdt(totalAdvances)}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Across {workspace.employees.length} staff ledgers</div>
        </div>
      </div>

      {/* Step 2 Voucher Audit Queue with Amount Adjustment */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <DollarSign className="h-4 w-4 text-emerald-400" />
              <span>Accounts Voucher Audit Queue (Step 2 — Amount Adjustment Enabled)</span>
            </h3>
            <p className="text-xs text-slate-400">
              Audit receipts against employee advance ledger, adjust approved amount if needed, and unlock Head final sign-off.
            </p>
          </div>
          <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-emerald-300">
            {step2Queue.length} Ready for Audit
          </span>
        </div>

        {step2Queue.length === 0 ? (
          <div className="rounded-lg border border-slate-800 bg-[#070c17] p-6 text-center text-xs text-slate-400">
            No vouchers currently waiting at the Accounts audit tier.
          </div>
        ) : (
          <div className="space-y-3">
            {step2Queue.map((item) => {
              const pendingIdx = item.steps.findIndex((s) => s.status === 'Pending');
              const emp = workspace.employees.find((e) => e.id === item.employeeId);
              const adjVal = adjustedMap[item.id] ?? String(item.approvedAmountBdt);
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-800 bg-[#070c17] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-emerald-300">{item.refNo}</span>
                        <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-slate-300">
                          {item.voucherType}
                        </span>
                        <span className="font-mono text-[11px] text-slate-400">
                          {item.employeeName} · Advance Bal: <strong className="text-amber-300">{formatBdt(emp?.advanceBalanceBdt || 0)}</strong>
                        </span>
                      </div>
                      <h4 className="text-sm font-semibold text-white">{item.title}</h4>
                      <p className="text-xs text-slate-400">{item.description}</p>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-[10px] uppercase text-slate-500">Claimed</div>
                      <div className="text-base font-bold text-white">{formatBdt(item.requestedAmountBdt)}</div>
                    </div>
                  </div>

                  <SequentialApprovalStepper request={item} />

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                    <div className="w-36">
                      <label className="mb-0.5 block font-mono text-[10px] text-slate-400">
                        Approved Amt (BDT)
                      </label>
                      <input
                        type="number"
                        min={0}
                        value={adjVal}
                        onChange={(e) => setAdjustedMap((m) => ({ ...m, [item.id]: e.target.value }))}
                        className="w-full rounded-lg border border-slate-700 bg-[#0d1424] px-2.5 py-1.5 font-mono text-xs font-bold text-emerald-300 tabular-nums focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                    <div className="flex-1 min-w-[200px]">
                      <label className="mb-0.5 block font-mono text-[10px] text-slate-400">
                        Accounts Audit Remarks
                      </label>
                      <input
                        type="text"
                        value={remarksMap[item.id] || ''}
                        onChange={(e) => setRemarksMap((m) => ({ ...m, [item.id]: e.target.value }))}
                        placeholder="Voucher receipt & Mushak 6.3 audited..."
                        className="w-full rounded-lg border border-slate-700 bg-[#0d1424] px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                    <div className="flex items-end gap-2 pt-4">
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() =>
                          void onDecideRequest(item.id, {
                            stepIndex: pendingIdx,
                            action: 'approve',
                            approverName: approverLabel,
                            adjustedAmountBdt: Number(adjVal),
                            remarks: remarksMap[item.id] || 'Voucher & employee ledger audited.',
                          })
                        }
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approve &amp; Send to Head</span>
                      </button>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() =>
                          void onDecideRequest(item.id, {
                            stepIndex: pendingIdx,
                            action: 'return',
                            approverName: approverLabel,
                            remarks: remarksMap[item.id] || 'Returned by Accounts: missing receipt proof.',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Return</span>
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Payout Disbursement Manager + Budget vs Actual Chart */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
          <h3 className="flex items-center gap-2 text-sm font-bold text-white">
            <Banknote className="h-4 w-4 text-amber-300" />
            <span>Payout Disbursement Manager (Cash / bKash / Bank)</span>
          </h3>
          <div className="space-y-2.5">
            {disbursementQueue.map((item) => {
              const selectedChannel = channelMap[item.id] || 'bKash';
              return (
                <div
                  key={item.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#070c17] p-3.5"
                >
                  <div className="min-w-0 space-y-0.5">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-xs font-bold text-white">{item.refNo}</span>
                      <span className="text-xs text-slate-300">{item.employeeName}</span>
                    </div>
                    <p className="truncate text-xs text-slate-400 max-w-md">{item.title}</p>
                    <div className="font-mono text-xs font-bold text-emerald-400 tabular-nums">
                      Approved: {formatBdt(item.approvedAmountBdt)}
                    </div>
                  </div>

                  {item.disbursementStatus === 'Disbursed' ? (
                    <div className="text-right font-mono text-[11px]">
                      <span className="inline-flex items-center gap-1 rounded border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-300">
                        <CheckCircle2 className="h-3 w-3" />
                        Disbursed via {item.disbursementChannel}
                      </span>
                      <div className="mt-0.5 text-[10px] text-slate-500">
                        {item.disbursedAt?.slice(0, 16).replace('T', ' ')}
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <select
                        value={selectedChannel}
                        onChange={(e) =>
                          setChannelMap((m) => ({
                            ...m,
                            [item.id]: e.target.value as ErpDisbursementChannel,
                          }))
                        }
                        className="rounded-lg border border-slate-700 bg-[#0d1424] px-2.5 py-1.5 text-xs text-white"
                      >
                        <option value="bKash">bKash</option>
                        <option value="Cash">Cash</option>
                        <option value="Bank">Bank Transfer</option>
                      </select>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() => void onDisburseRequest(item.id, selectedChannel)}
                        className="rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
                      >
                        Disburse Now
                      </button>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Budget vs Actual Expense Chart & Employee Advances */}
        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <BarChart3 className="h-4 w-4 text-cyan-400" />
              <span>Department Budget vs. Actual Expense</span>
            </h3>
            <div className="space-y-3">
              {workspace.departmentBudgets.map((b) => {
                const pct = Math.min(100, Math.round((b.spentBdt / Math.max(1, b.monthlyBudgetBdt)) * 100));
                return (
                  <div key={b.department} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-slate-200">{b.department}</span>
                      <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                        {formatBdt(b.spentBdt)} / {formatBdt(b.monthlyBudgetBdt)} ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div
                        className={`h-full rounded-full ${
                          pct >= 85 ? 'bg-rose-400' : pct >= 65 ? 'bg-amber-400' : 'bg-emerald-400'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <Wallet className="h-4 w-4 text-emerald-400" />
              <span>Employee-Wise Advance Balance Tracker</span>
            </h3>
            <div className="space-y-2">
              {workspace.employees.map((emp) => (
                <div
                  key={emp.id}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#070c17] px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-semibold text-white">{emp.fullName}</div>
                    <div className="font-mono text-[10px] text-slate-500">
                      {emp.employeeCode} · {emp.department}
                    </div>
                  </div>
                  <div className="font-mono font-bold tabular-nums text-amber-300">
                    {formatBdt(emp.advanceBalanceBdt)}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   1B. ADMIN OPERATIONS EXTRA-FACILITY DASHBOARD (Step 2 Policy & Leave Queue)
   ============================================================================ */
export const AdminExtraDashboard: React.FC<ExtraDashboardSharedProps> = ({
  workspace,
  busyId,
  onDecideRequest,
  onDecideLeave,
}) => {
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const approverLabel = workspace.myApprovalContext?.actorName || 'Admin Operations';

  const adminQueue = useMemo(() => {
    return workspace.approvalRequests.filter((req) => {
      if (req.overallStatus !== 'In Review') return false;
      const idx = req.steps.findIndex((s) => s.status === 'Pending');
      if (idx < 0) return false;
      const step = req.steps[idx];
      return step.roleKey === 'admin_ops' || step.roleKey === 'pop_manager';
    });
  }, [workspace.approvalRequests]);

  const pendingLeaves = useMemo(
    () => workspace.leaves.filter((lv) => lv.status === 'Pending'),
    [workspace.leaves]
  );

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <div className="rounded-xl border border-amber-400/35 bg-[#0d1424] p-4">
          <div className="text-xs text-slate-400">Admin Approval Queue (Step 2)</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-300">
            {adminQueue.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Policy &amp; budget fit review</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="text-xs text-slate-400">Pending Staff Leaves</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-cyan-300">
            {pendingLeaves.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Self-approval locked by server</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="text-xs text-slate-400">Active Employees</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-400">
            {workspace.employees.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Under Admin / HR governance</div>
        </div>
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <ClipboardCheck className="h-4 w-4 text-amber-400" />
              <span>Admin Policy &amp; Requisition Queue (Step 2)</span>
            </h3>
            <p className="text-xs text-slate-400">
              Approve policy-compliant claims to unlock Account Team verification.
            </p>
          </div>
          <span className="rounded border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 font-mono text-[11px] font-semibold text-amber-300">
            {adminQueue.length} Pending Admin
          </span>
        </div>

        {adminQueue.length === 0 ? (
          <div className="rounded-lg border border-slate-800 bg-[#070c17] p-6 text-center text-xs text-slate-400">
            No requisitions currently awaiting Admin approval.
          </div>
        ) : (
          <div className="space-y-3">
            {adminQueue.map((item) => {
              const pendingIdx = item.steps.findIndex((s) => s.status === 'Pending');
              return (
                <div key={item.id} className="rounded-xl border border-slate-800 bg-[#070c17] p-4 space-y-3">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-amber-300">{item.refNo}</span>
                        <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-slate-300">
                          {item.voucherType}
                        </span>
                        <span className="text-xs text-slate-400">
                          {item.employeeName} · {item.department}
                        </span>
                      </div>
                      <h4 className="text-sm font-semibold text-white">{item.title}</h4>
                      <p className="text-xs text-slate-400">{item.description}</p>
                    </div>
                    <div className="text-right font-mono tabular-nums text-base font-bold text-white">
                      {formatBdt(item.requestedAmountBdt)}
                    </div>
                  </div>
                  <SequentialApprovalStepper request={item} />
                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                    <input
                      type="text"
                      value={remarksMap[item.id] || ''}
                      onChange={(e) => setRemarksMap((m) => ({ ...m, [item.id]: e.target.value }))}
                      placeholder="Admin policy & budget verification remarks..."
                      className="flex-1 min-w-[200px] rounded-lg border border-slate-700 bg-[#0d1424] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() =>
                        void onDecideRequest(item.id, {
                          stepIndex: pendingIdx,
                          action: 'approve',
                          approverName: approverLabel,
                          remarks: remarksMap[item.id] || 'Policy & budget fit verified by Admin.',
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Approve &amp; Send to Account</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() =>
                        void onDecideRequest(item.id, {
                          stepIndex: pendingIdx,
                          action: 'return',
                          approverName: approverLabel,
                          remarks: remarksMap[item.id] || 'Returned by Admin for clarification.',
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 disabled:opacity-50"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Return</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
        <h3 className="flex items-center gap-2 text-sm font-bold text-white">
          <Users className="h-4 w-4 text-cyan-400" />
          <span>Staff Leave Approvals</span>
        </h3>
        <div className="grid gap-3 md:grid-cols-2">
          {workspace.leaves.map((lv) => {
            const isOwnLeave =
              Boolean(approverLabel && lv.employeeName.trim().toLowerCase() === approverLabel.trim().toLowerCase());
            return (
              <div key={lv.id} className="rounded-lg border border-slate-800 bg-[#070c17] p-3 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-white">
                    {lv.employeeName} · {lv.leaveType} ({lv.days}d)
                  </span>
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                      lv.status === 'Approved'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : lv.status === 'Declined'
                          ? 'bg-rose-500/15 text-rose-300'
                          : 'bg-amber-500/15 text-amber-300'
                    }`}
                  >
                    {lv.status}
                  </span>
                </div>
                <div className="font-mono text-[10px] text-slate-400">
                  {lv.fromDate} → {lv.toDate} — {lv.reason}
                </div>
                {lv.status === 'Pending' && !isOwnLeave && (
                  <div className="flex items-center gap-2 pt-1">
                    <button
                      type="button"
                      disabled={busyId === lv.id}
                      onClick={() => void onDecideLeave(lv.id, 'Approved')}
                      className="rounded bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-400"
                    >
                      Approve Leave
                    </button>
                    <button
                      type="button"
                      disabled={busyId === lv.id}
                      onClick={() => void onDecideLeave(lv.id, 'Declined')}
                      className="rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300"
                    >
                      Decline
                    </button>
                  </div>
                )}
                {lv.status === 'Pending' && isOwnLeave && (
                  <div className="text-[10px] text-amber-300/80">Own leave — awaiting Head decision.</div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

/* ============================================================================
   3. HEAD EXECUTIVE EXTRA-FACILITY DASHBOARD (Final Auth, Bulk Approve & Override)
   ============================================================================ */
export const DgmExecutiveExtraDashboard: React.FC<ExtraDashboardSharedProps> = ({
  workspace,
  busyId,
  onDecideRequest,
  onBulkApproveDgm,
  onDecideLeave,
}) => {
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [overrideUnlocked, setOverrideUnlocked] = useState(false);

  const readyForDgm = useMemo(() => {
    return workspace.approvalRequests.filter((req) => {
      if (req.overallStatus !== 'In Review') return false;
      const lastIdx = req.steps.length - 1;
      return req.steps[lastIdx]?.status === 'Pending';
    });
  }, [workspace.approvalRequests]);

  const lockedEarlier = useMemo(() => {
    return workspace.approvalRequests.filter((req) => {
      if (req.overallStatus !== 'In Review') return false;
      const lastIdx = req.steps.length - 1;
      return req.steps[lastIdx]?.status === 'Locked';
    });
  }, [workspace.approvalRequests]);

  const totalSpent = workspace.departmentBudgets.reduce((s, b) => s + b.spentBdt, 0);
  const totalBudget = workspace.departmentBudgets.reduce((s, b) => s + b.monthlyBudgetBdt, 0);
  const totalReadyAmount = readyForDgm.reduce((s, r) => s + r.approvedAmountBdt, 0);
  const todayStr = new Date().toISOString().slice(0, 10);
  const todayCheckedIn = workspace.attendance.filter((a) => a.date === todayStr).length;

  return (
    <div className="space-y-6">
      {/* Executive KPI Row */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-amber-400/35 bg-[#0d1424] p-4">
          <div className="text-xs text-slate-400">Accounts-Verified Ready for Head</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-300">
            {readyForDgm.length} ({formatBdt(totalReadyAmount)})
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Cleared Step 1 &amp; Step 2 sequentially</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="text-xs text-slate-400">Company Monthly OPEX Burn</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
            {formatBdt(totalSpent)}
          </div>
          <div className="mt-0.5 font-mono text-[11px] text-emerald-400 tabular-nums">
            {Math.round((totalSpent / Math.max(1, totalBudget)) * 100)}% of {formatBdt(totalBudget)} budget
          </div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="text-xs text-slate-400">Staff Attendance Today</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-cyan-300">
            {todayCheckedIn} / {workspace.employees.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">GPS WebAttendance verified</div>
        </div>
        <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-4">
          <div className="text-xs text-slate-400">Locked at Earlier Tiers</div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-slate-300">
            {lockedEarlier.length}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-500">Enforced serial lock (override optional)</div>
        </div>
      </div>

      {/* 1-Click Bulk Approve Banner & Accounts-Verified Queue */}
      <div className="rounded-xl border border-amber-400/35 bg-[#0d1424] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <CheckCheck className="h-4 w-4 text-amber-300" />
              <span>Head Final Authorization Queue (Accounts-Verified)</span>
            </h3>
            <p className="text-xs text-slate-400">
              All items below passed System Admin technical verification and Accounts voucher audit.
            </p>
          </div>
          <button
            type="button"
            disabled={readyForDgm.length === 0 || busyId === 'bulk-dgm'}
            onClick={() => void onBulkApproveDgm()}
            className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-45 cursor-pointer"
          >
            <CheckCheck className="h-4 w-4" />
            <span>
              {busyId === 'bulk-dgm'
                ? 'Approving All...'
                : `1-Click Bulk Approve (${readyForDgm.length} Bills · ${formatBdt(totalReadyAmount)})`}
            </span>
          </button>
        </div>

        {readyForDgm.length === 0 ? (
          <div className="rounded-lg border border-slate-800 bg-[#070c17] p-6 text-center text-xs text-slate-400">
            No Accounts-verified vouchers awaiting Head sign-off.
          </div>
        ) : (
          <div className="space-y-3">
            {readyForDgm.map((item) => {
              const lastIdx = item.steps.length - 1;
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-800 bg-[#070c17] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-amber-300">{item.refNo}</span>
                        <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] text-slate-300">
                          {item.voucherType}
                        </span>
                        <span className="text-xs text-slate-400">
                          {item.employeeName} · {item.department}
                        </span>
                      </div>
                      <h4 className="text-sm font-semibold text-white">{item.title}</h4>
                    </div>
                    <div className="text-right font-mono tabular-nums">
                      <div className="text-[10px] text-slate-500">
                        Requested {formatBdt(item.requestedAmountBdt)}
                      </div>
                      <div className="text-base font-bold text-emerald-400">
                        Audited {formatBdt(item.approvedAmountBdt)}
                      </div>
                    </div>
                  </div>

                  <SequentialApprovalStepper request={item} showAuditTrail={true} />

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
                    <input
                      type="text"
                      value={remarksMap[item.id] || ''}
                      onChange={(e) => setRemarksMap((m) => ({ ...m, [item.id]: e.target.value }))}
                      placeholder="Head executive sign-off remarks..."
                      className="flex-1 min-w-[200px] rounded-lg border border-slate-700 bg-[#0d1424] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() =>
                        void onDecideRequest(item.id, {
                          stepIndex: lastIdx,
                          action: 'approve',
                          approverName: workspace.myApprovalContext?.actorName || 'Head of Operations',
                          remarks: remarksMap[item.id] || 'Final executive authorization granted.',
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Authorize &amp; Release Payout</span>
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() =>
                        void onDecideRequest(item.id, {
                          stepIndex: lastIdx,
                          action: 'return',
                          approverName: workspace.myApprovalContext?.actorName || 'Head of Operations',
                          remarks: remarksMap[item.id] || 'Returned by Head for executive clarification.',
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs font-semibold text-rose-300 hover:bg-rose-500/20"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Return</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Locked Earlier-Tier Requests + Emergency DGM Override Toggle + Leave Approvals */}
      <div className="grid gap-5 lg:grid-cols-12">
        <div className="lg:col-span-7 rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-white">
                <Lock className="h-4 w-4 text-purple-400" />
                <span>In-Flight Locked Requests (Strict Serial Lock)</span>
              </h3>
              <p className="text-xs text-slate-400">
                Final approval is locked until preceding tiers sign off — unless Emergency Head Override is toggled ON.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setOverrideUnlocked((v) => !v)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
                overrideUnlocked
                  ? 'border-purple-400 bg-purple-500/20 text-purple-200'
                  : 'border-slate-700 bg-[#070c17] text-slate-400 hover:text-white'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Emergency Override: {overrideUnlocked ? 'ARMED' : 'OFF'}</span>
            </button>
          </div>

          {lockedEarlier.length === 0 ? (
            <div className="rounded-lg border border-slate-800 bg-[#070c17] p-5 text-center text-xs text-slate-400">
              No requests currently locked at earlier tiers.
            </div>
          ) : (
            <div className="space-y-2.5">
              {lockedEarlier.map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-slate-800 bg-[#070c17] p-3.5 space-y-2.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="font-mono text-xs font-bold text-slate-200">
                        {item.refNo} · {item.voucherType}
                      </div>
                      <div className="text-xs text-slate-300">{item.title}</div>
                    </div>
                    <div className="font-mono text-xs font-bold text-amber-300 tabular-nums">
                      {formatBdt(item.requestedAmountBdt)}
                    </div>
                  </div>
                  <SequentialApprovalStepper request={item} />
                  {overrideUnlocked && (
                    <div className="flex items-center justify-between gap-2 rounded-lg border border-purple-500/35 bg-purple-500/10 px-3 py-2">
                      <span className="flex items-center gap-1.5 text-[11px] text-purple-200">
                        <AlertTriangle className="h-3.5 w-3.5 shrink-0" />
                        Bypass pending tiers with logged audit trail
                      </span>
                      <button
                        type="button"
                        disabled={busyId === item.id}
                        onClick={() =>
                          void onDecideRequest(item.id, {
                            action: 'override',
                            approverName: workspace.myApprovalContext?.actorName || 'Head of Operations',
                            remarks: 'Emergency Head Override authorized for urgent field operations.',
                          })
                        }
                        className="rounded-md bg-purple-500 px-3 py-1 text-[11px] font-bold text-white hover:bg-purple-400"
                      >
                        Execute Head Override
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="lg:col-span-5 space-y-5">
          <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <TrendingUp className="h-4 w-4 text-amber-300" />
              <span>Department Spend &amp; Pending Pipeline</span>
            </h3>
            <div className="space-y-2.5">
              {workspace.departmentBudgets.map((d) => (
                <div
                  key={d.department}
                  className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#070c17] px-3 py-2 text-xs"
                >
                  <div className="min-w-0">
                    <div className="truncate font-medium text-slate-200">{d.department}</div>
                    <div className="font-mono text-[10px] text-slate-500">
                      Pending: {formatBdt(d.pendingBdt)}
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div className="font-bold text-white">{formatBdt(d.spentBdt)}</div>
                    <div className="text-[10px] text-slate-500">of {formatBdt(d.monthlyBudgetBdt)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#0d1424] p-5 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <Users className="h-4 w-4 text-cyan-400" />
              <span>Staff Leave Requests (Executive Sign-Off)</span>
            </h3>
            <div className="space-y-2">
              {workspace.leaves.map((lv) => (
                <div
                  key={lv.id}
                  className="rounded-lg border border-slate-800 bg-[#070c17] p-3 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-white">
                      {lv.employeeName} · {lv.leaveType} ({lv.days}d)
                    </span>
                    <span
                      className={`rounded px-2 py-0.5 font-mono text-[10px] font-semibold ${
                        lv.status === 'Approved'
                          ? 'bg-emerald-500/15 text-emerald-300'
                          : lv.status === 'Declined'
                            ? 'bg-rose-500/15 text-rose-300'
                            : 'bg-amber-500/15 text-amber-300'
                      }`}
                    >
                      {lv.status}
                    </span>
                  </div>
                  <div className="font-mono text-[10px] text-slate-400">
                    {lv.fromDate} to {lv.toDate} — {lv.reason}
                  </div>
                  {lv.status === 'Pending' && (
                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        disabled={busyId === lv.id}
                        onClick={() => void onDecideLeave(lv.id, 'Approved')}
                        className="rounded bg-emerald-500 px-2.5 py-1 text-[11px] font-bold text-slate-950 hover:bg-emerald-400"
                      >
                        Approve Leave
                      </button>
                      <button
                        type="button"
                        disabled={busyId === lv.id}
                        onClick={() => void onDecideLeave(lv.id, 'Declined')}
                        className="rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300"
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

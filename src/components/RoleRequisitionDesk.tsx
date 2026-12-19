import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  ShieldCheck,
  Send,
  Truck,
  Wallet,
} from 'lucide-react';
import { staffErpApi } from '../api/client';
import type {
  ErpApprovalRequest,
  ErpApprovalStepRecord,
  ErpVoucherType,
  PortalRole,
  StaffErpWorkspacePayload,
  StaffTier,
} from '../types';
import { formatBdt, SequentialApprovalStepper } from './StaffErpWidgets';

interface RoleRequisitionDeskProps {
  token: string;
  activeRole: PortalRole;
  staffTier?: StaffTier;
  actorName: string;
  employeeCode?: string;
  onNotify?: (msg: string) => void;
}

const VOUCHER_TYPES: Array<{ value: ErpVoucherType; label: string; desc: string }> = [
  { value: 'Conveyance Bill', label: 'Conveyance Bill', desc: 'Field / site / POP travel & transport reimbursement' },
  { value: 'Bill Entry', label: 'Bill Entry (Vendor / Ops)', desc: 'Hardware, utility, courier or vendor invoice claim' },
  { value: 'General Requisition', label: 'General Requisition', desc: 'Equipment, splitters, tools, cables or office supplies' },
  { value: 'Cash Requisition', label: 'Cash Requisition', desc: 'Advance cash / petty float requisition' },
  { value: 'Salary Requisition', label: 'Salary Requisition', desc: 'Advance salary, OT or payroll adjustment request' },
];

const CHAIN_MATRIX = [
  {
    tier: 'employee' as const,
    label: 'Staff / Engineer / NOC / Support / Mkt / MAC',
    steps: ['System', 'Admin', 'Account', 'Head'],
  },
  {
    tier: 'system' as const,
    label: 'System Engineer (SYS-01)',
    steps: ['Admin', 'Account', 'Head'],
  },
  {
    tier: 'admin' as const,
    label: 'Admin / HR Ops (HR-01)',
    steps: ['Account', 'Head'],
  },
  {
    tier: 'accounts' as const,
    label: 'Account Team (ACC-01)',
    steps: ['Head'],
  },
];

function canRoleApproveStep(
  role: PortalRole,
  staffTier: StaffTier | undefined,
  actorId: string | undefined,
  request: ErpApprovalRequest,
  step: ErpApprovalStepRecord | undefined
): boolean {
  if (!step || step.status !== 'Pending' || request.overallStatus !== 'In Review') return false;
  if (role === 'system') return true;
  if (actorId && request.submittedByActorId && request.submittedByActorId === actorId) return false;
  if (step.roleKey === 'head_ops' || step.roleKey === 'dgm') return false;
  if (step.roleKey === 'accounts' || step.roleKey === 'finance_controller') {
    return role === 'accounts';
  }
  if (step.roleKey === 'system_admin') {
    return role === 'admin' && staffTier !== 'hr-payroll-admin';
  }
  if (step.roleKey === 'admin_ops' || step.roleKey === 'pop_manager') {
    if (role !== 'admin') return false;
    if (staffTier === 'hr-payroll-admin') return true;
    return request.submitterTier !== 'system';
  }
  return false;
}

export const RoleRequisitionDesk: React.FC<RoleRequisitionDeskProps> = ({
  token,
  activeRole,
  staffTier,
  actorName,
  employeeCode,
  onNotify,
}) => {
  const [workspace, setWorkspace] = useState<StaffErpWorkspacePayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [tab, setTab] = useState<'inbox' | 'submit' | 'tracking'>('inbox');
  const [trackFilter, setTrackFilter] = useState<'mine' | 'all' | 'approved' | 'returned'>('all');

  // Form states
  const [voucherType, setVoucherType] = useState<ErpVoucherType>('Conveyance Bill');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [attachmentRef, setAttachmentRef] = useState('');
  const [travelFrom, setTravelFrom] = useState('');
  const [travelTo, setTravelTo] = useState('');
  const [distanceKm, setDistanceKm] = useState('');

  // Decision inputs keyed by request id
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [adjustMap, setAdjustMap] = useState<Record<string, string>>({});

  const loadWorkspace = useCallback(async () => {
    setLoading(true);
    setErrorMsg(null);
    try {
      const data = await staffErpApi.getWorkspace(token);
      setWorkspace(data);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Unable to load requisition workspace.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadWorkspace();
  }, [loadWorkspace]);

  const myContext = workspace?.myApprovalContext;
  const actorId = myContext?.actorId;
  const myTier = myContext?.submitterTier || (
    activeRole === 'system'
      ? 'head'
      : activeRole === 'accounts'
        ? 'accounts'
        : activeRole === 'admin'
          ? staffTier === 'hr-payroll-admin'
            ? 'admin'
            : 'system'
          : 'employee'
  );
  const myChainLabel = myContext?.chainLabel || (
    myTier === 'head'
      ? 'Head'
      : myTier === 'accounts'
        ? 'Head'
        : myTier === 'admin'
          ? 'Account → Head'
          : myTier === 'system'
            ? 'Admin → Account → Head'
            : 'System → Admin → Account → Head'
  );
  const myChainSteps = myChainLabel.split(' → ');

  const isApproverRole = activeRole === 'system' || activeRole === 'admin' || activeRole === 'accounts';

  const allRequests = useMemo(() => workspace?.approvalRequests || [], [workspace]);

  const actionableRequests = useMemo(() => {
    return allRequests.filter((req) => {
      const currentStep = req.steps[req.currentStepIndex];
      return canRoleApproveStep(activeRole, staffTier, actorId, req, currentStep);
    });
  }, [allRequests, activeRole, staffTier, actorId]);

  const mySubmittedRequests = useMemo(() => {
    return allRequests.filter(
      (req) =>
        (actorId && req.submittedByActorId === actorId) ||
        (employeeCode && req.employeeCode === employeeCode)
    );
  }, [allRequests, actorId, employeeCode]);

  const filteredTrackList = useMemo(() => {
    if (trackFilter === 'mine') return mySubmittedRequests;
    if (trackFilter === 'approved') return allRequests.filter((r) => r.overallStatus === 'Approved');
    if (trackFilter === 'returned') return allRequests.filter((r) => r.overallStatus === 'Returned');
    return allRequests;
  }, [trackFilter, mySubmittedRequests, allRequests]);

  // Default to Submit tab for non-approver roles with empty inbox
  useEffect(() => {
    if (!loading && !isApproverRole && tab === 'inbox' && actionableRequests.length === 0) {
      setTab('submit');
    }
  }, [loading, isApproverRole, tab, actionableRequests.length]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numericAmount = Number(amount);
    if (!title.trim() || !Number.isFinite(numericAmount) || numericAmount <= 0) {
      onNotify?.('Please enter a title and a positive BDT amount.');
      return;
    }
    setBusyId('submit-req');
    try {
      const res = await staffErpApi.createApprovalRequest(token, {
        voucherType,
        title: title.trim(),
        description: description.trim() || `${voucherType} submitted by ${actorName}.`,
        employeeId: workspace?.employees?.[0]?.id || 'emp-01',
        requestedAmountBdt: numericAmount,
        attachmentRef: attachmentRef.trim() || undefined,
        travelFrom: voucherType === 'Conveyance Bill' ? travelFrom.trim() || undefined : undefined,
        travelTo: voucherType === 'Conveyance Bill' ? travelTo.trim() || undefined : undefined,
        distanceKm: voucherType === 'Conveyance Bill' && distanceKm ? Number(distanceKm) : undefined,
      });
      setTitle('');
      setDescription('');
      setAmount('');
      setAttachmentRef('');
      setTravelFrom('');
      setTravelTo('');
      setDistanceKm('');
      onNotify?.(res.message);
      await loadWorkspace();
      setTab('tracking');
      setTrackFilter('mine');
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Failed to submit requisition.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDecide(
    req: ErpApprovalRequest,
    action: 'approve' | 'return' | 'override'
  ) {
    const stepIndex = req.currentStepIndex;
    const remarks = (remarksMap[req.id] || '').trim();
    const adjRaw = adjustMap[req.id];
    const adjustedAmountBdt =
      action === 'approve' &&
      (activeRole === 'accounts' || activeRole === 'system') &&
      adjRaw !== undefined &&
      adjRaw.trim() !== ''
        ? Number(adjRaw)
        : undefined;

    setBusyId(req.id);
    try {
      const res = await staffErpApi.decideApprovalRequest(token, req.id, {
        stepIndex,
        action,
        approverName: actorName || employeeCode || 'Authorized Approver',
        remarks: remarks || undefined,
        adjustedAmountBdt,
      });
      setRemarksMap((prev) => ({ ...prev, [req.id]: '' }));
      onNotify?.(res.message);
      await loadWorkspace();
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Approval decision failed.');
    } finally {
      setBusyId(null);
    }
  }

  const awaitingHeadCount = allRequests.filter(
    (r) => r.overallStatus === 'In Review' && r.steps[r.currentStepIndex]?.roleKey === 'head_ops'
  ).length;
  const awaitingAccountCount = allRequests.filter(
    (r) => r.overallStatus === 'In Review' && r.steps[r.currentStepIndex]?.roleKey === 'accounts'
  ).length;
  const awaitingAdminCount = allRequests.filter(
    (r) => r.overallStatus === 'In Review' && r.steps[r.currentStepIndex]?.roleKey === 'admin_ops'
  ).length;
  const awaitingSystemCount = allRequests.filter(
    (r) => r.overallStatus === 'In Review' && r.steps[r.currentStepIndex]?.roleKey === 'system_admin'
  ).length;

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-[#0c1424] via-[#0b1322] to-[#0e1a2f] p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex items-center gap-2 font-mono text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
              <ClipboardCheck className="h-4 w-4" />
              <span>ABX / CBAS Role-Wise Requisition &amp; Approval Desk</span>
            </div>
            <h2 className="text-xl font-bold text-white">
              {actorName}
              {employeeCode ? <span className="ml-2 font-mono text-sm text-amber-300">({employeeCode})</span> : null}
            </h2>
            <p className="text-xs text-slate-400">
              Submit conveyance bills, vendor bills, cash, general or salary requisitions. Approval steps automatically match your role.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadWorkspace()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080d18] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400/50 hover:text-white disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh</span>
          </button>
        </div>

        {/* Dynamic Approval Chain Matrix */}
        <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {CHAIN_MATRIX.map((row) => {
            const isMine =
              row.tier === myTier || (myTier === 'head' && row.tier === 'accounts');
            return (
              <div
                key={row.tier}
                className={`rounded-xl border p-3 transition ${
                  isMine
                    ? 'border-amber-400/60 bg-amber-400/10'
                    : 'border-slate-800 bg-[#070c17]/90'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-semibold text-white">{row.label}</span>
                  {row.tier === myTier && (
                    <span className="rounded bg-amber-400 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-slate-950">
                      Your Chain
                    </span>
                  )}
                </div>
                <div className="mt-2 flex flex-wrap items-center gap-1 font-mono text-[10px]">
                  {row.steps.map((s, idx) => (
                    <React.Fragment key={s}>
                      <span className="rounded border border-slate-700 bg-slate-900 px-1.5 py-0.5 text-cyan-200">
                        {idx + 1}. {s}
                      </span>
                      {idx < row.steps.length - 1 && (
                        <ArrowRight className="h-3 w-3 text-slate-500" />
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>
            );
          })}
        </div>

        {/* Queue Status Summary */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-5">
          <div className="rounded-lg border border-slate-800 bg-[#070c17] px-3 py-2">
            <div className="font-mono text-[10px] uppercase text-slate-400">My Action Queue</div>
            <div className="mt-0.5 font-mono text-lg font-bold text-amber-300 tabular-nums">
              {actionableRequests.length}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#070c17] px-3 py-2">
            <div className="font-mono text-[10px] uppercase text-slate-400">At System</div>
            <div className="mt-0.5 font-mono text-lg font-bold text-cyan-300 tabular-nums">
              {awaitingSystemCount}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#070c17] px-3 py-2">
            <div className="font-mono text-[10px] uppercase text-slate-400">At Admin</div>
            <div className="mt-0.5 font-mono text-lg font-bold text-indigo-300 tabular-nums">
              {awaitingAdminCount}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#070c17] px-3 py-2">
            <div className="font-mono text-[10px] uppercase text-slate-400">At Account</div>
            <div className="mt-0.5 font-mono text-lg font-bold text-emerald-300 tabular-nums">
              {awaitingAccountCount}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#070c17] px-3 py-2">
            <div className="font-mono text-[10px] uppercase text-slate-400">At Head</div>
            <div className="mt-0.5 font-mono text-lg font-bold text-purple-300 tabular-nums">
              {awaitingHeadCount}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-800 pb-2">
        <button
          type="button"
          onClick={() => setTab('inbox')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
            tab === 'inbox'
              ? 'bg-amber-400 text-slate-950'
              : 'border border-slate-800 bg-[#0c1424] text-slate-300 hover:border-slate-700 hover:text-white'
          }`}
        >
          <ShieldCheck className="h-3.5 w-3.5" />
          <span>Pending My Approval</span>
          <span className={`ml-1 rounded px-1.5 py-0.5 font-mono text-[10px] ${tab === 'inbox' ? 'bg-slate-950/20 text-slate-950' : 'bg-amber-500/20 text-amber-300'}`}>
            {actionableRequests.length}
          </span>
        </button>

        <button
          type="button"
          onClick={() => setTab('submit')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
            tab === 'submit'
              ? 'bg-cyan-500 text-slate-950'
              : 'border border-slate-800 bg-[#0c1424] text-slate-300 hover:border-slate-700 hover:text-white'
          }`}
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Submit New Bill / Requisition</span>
        </button>

        <button
          type="button"
          onClick={() => setTab('tracking')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition ${
            tab === 'tracking'
              ? 'bg-emerald-500 text-slate-950'
              : 'border border-slate-800 bg-[#0c1424] text-slate-300 hover:border-slate-700 hover:text-white'
          }`}
        >
          <FileText className="h-3.5 w-3.5" />
          <span>My Requests &amp; All Steps</span>
          <span className={`ml-1 rounded px-1.5 py-0.5 font-mono text-[10px] ${tab === 'tracking' ? 'bg-slate-950/20 text-slate-950' : 'bg-slate-800 text-slate-300'}`}>
            {allRequests.length}
          </span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
          {errorMsg}
        </div>
      )}

      {/* TAB 1: PENDING MY APPROVAL */}
      {tab === 'inbox' && (
        <div className="space-y-3">
          {!isApproverRole ? (
            <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-6 text-center space-y-2">
              <Lock className="mx-auto h-7 w-7 text-slate-500" />
              <div className="text-sm font-semibold text-white">Submitter Role View</div>
              <p className="mx-auto max-w-md text-xs text-slate-400">
                Your bills follow <span className="font-mono text-cyan-300">{myChainLabel}</span>. Only System, Admin, Account Team, and Head can approve stages. Use the Submit tab to raise a new conveyance or bill requisition.
              </p>
              <button
                type="button"
                onClick={() => setTab('submit')}
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Submit Bill / Requisition</span>
              </button>
            </div>
          ) : actionableRequests.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-6 text-center space-y-1.5">
              <CheckCircle2 className="mx-auto h-7 w-7 text-emerald-400" />
              <div className="text-sm font-semibold text-white">No Pending Items for Your Role</div>
              <p className="text-xs text-slate-400">
                All bills currently awaiting your approval step have been cleared.
              </p>
            </div>
          ) : (
            actionableRequests.map((req) => {
              const step = req.steps[req.currentStepIndex];
              const isBusy = busyId === req.id;
              return (
                <div
                  key={req.id}
                  className="rounded-xl border border-slate-800 bg-[#0c1424] p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-bold text-cyan-300">{req.refNo}</span>
                        <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                          {req.voucherType}
                        </span>
                        <span className="text-xs text-slate-300">
                          {req.employeeName} <span className="font-mono text-[10px] text-slate-500">({req.employeeCode})</span>
                        </span>
                      </div>
                      <h3 className="text-sm font-bold text-white">{req.title}</h3>
                      <p className="text-xs text-slate-400">{req.description}</p>
                      {req.travelFrom && req.travelTo && (
                        <div className="inline-flex items-center gap-1.5 font-mono text-[11px] text-cyan-300">
                          <Truck className="h-3.5 w-3.5" />
                          <span>
                            {req.travelFrom} → {req.travelTo}
                            {req.distanceKm ? ` (${req.distanceKm} km)` : ''}
                          </span>
                        </div>
                      )}
                    </div>

                    <div className="text-right space-y-0.5">
                      <div className="font-mono text-lg font-bold text-emerald-300 tabular-nums">
                        {formatBdt(req.approvedAmountBdt)}
                      </div>
                      {req.approvedAmountBdt !== req.requestedAmountBdt && (
                        <div className="font-mono text-[10px] text-slate-500 line-through">
                          Req: {formatBdt(req.requestedAmountBdt)}
                        </div>
                      )}
                      <div className="inline-flex items-center gap-1 rounded bg-amber-400/15 px-2 py-0.5 font-mono text-[10px] font-semibold text-amber-300">
                        <Clock className="h-3 w-3" />
                        <span>Action: Step {step?.stepOrder} ({step?.label})</span>
                      </div>
                    </div>
                  </div>

                  <SequentialApprovalStepper request={req} />

                  <div className="grid gap-2.5 border-t border-slate-800/80 pt-3 sm:grid-cols-12">
                    <div className={activeRole === 'accounts' || activeRole === 'system' ? 'sm:col-span-5' : 'sm:col-span-7'}>
                      <input
                        type="text"
                        value={remarksMap[req.id] || ''}
                        onChange={(e) => setRemarksMap((prev) => ({ ...prev, [req.id]: e.target.value }))}
                        placeholder={`Remarks for ${step?.label || 'approval'} step (optional)…`}
                        className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                      />
                    </div>
                    {(activeRole === 'accounts' || activeRole === 'system') && (
                      <div className="sm:col-span-2">
                        <input
                          type="number"
                          min={0}
                          value={adjustMap[req.id] ?? ''}
                          onChange={(e) => setAdjustMap((prev) => ({ ...prev, [req.id]: e.target.value }))}
                          placeholder={`Adj BDT`}
                          title="Account Team can adjust approved BDT amount"
                          className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-2.5 py-2 font-mono text-xs text-emerald-300 placeholder-slate-500 focus:border-emerald-400 focus:outline-none"
                        />
                      </div>
                    )}
                    <div className="flex flex-wrap items-center justify-end gap-2 sm:col-span-5">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDecide(req, 'approve')}
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>Approve ({step?.label})</span>
                      </button>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDecide(req, 'return')}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 py-2 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-50"
                      >
                        <RotateCcw className="h-3.5 w-3.5" />
                        <span>Return</span>
                      </button>
                      {activeRole === 'system' && step?.roleKey !== 'head_ops' && (
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDecide(req, 'override')}
                          className="inline-flex items-center gap-1 rounded-lg border border-purple-500/40 bg-purple-500/15 px-2.5 py-2 text-xs font-semibold text-purple-200 hover:bg-purple-500/25 disabled:opacity-50"
                        >
                          <ShieldAlert className="h-3.5 w-3.5" />
                          <span>Override</span>
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      )}

      {/* TAB 2: SUBMIT NEW BILL / REQUISITION */}
      {tab === 'submit' && (
        <div className="grid gap-5 lg:grid-cols-12">
          <form
            onSubmit={(e) => void handleSubmit(e)}
            className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#0c1424] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white">Submit Conveyance Bill or Requisition</h3>
                <p className="text-[11px] text-slate-400">
                  Submitted automatically as <span className="font-mono text-amber-300">{actorName}</span>
                </p>
              </div>
              <div className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 font-mono text-[10px] font-semibold text-cyan-200">
                <span>Chain: {myChainLabel}</span>
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Voucher Type</label>
                <select
                  value={voucherType}
                  onChange={(e) => setVoucherType(e.target.value as ErpVoucherType)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                >
                  {VOUCHER_TYPES.map((vt) => (
                    <option key={vt.value} value={vt.value}>
                      {vt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Amount (BDT)</label>
                <input
                  type="number"
                  required
                  min={1}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="e.g. 1250"
                  className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Title / Subject</label>
              <input
                type="text"
                required
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  voucherType === 'Conveyance Bill'
                    ? 'e.g. POP Fiber Restoration Travel (Mirpur to Banani)'
                    : 'e.g. 4x Patch Cord & SFP Module Purchase'
                }
                className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
              />
            </div>

            {voucherType === 'Conveyance Bill' && (
              <div className="grid gap-3 rounded-lg border border-slate-800 bg-[#070c17] p-3 sm:grid-cols-3">
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">From Location</label>
                  <input
                    type="text"
                    value={travelFrom}
                    onChange={(e) => setTravelFrom(e.target.value)}
                    placeholder="e.g. Mirpur-10 POP"
                    className="w-full rounded-lg border border-slate-700 bg-[#0c1424] px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">To Location</label>
                  <input
                    type="text"
                    value={travelTo}
                    onChange={(e) => setTravelTo(e.target.value)}
                    placeholder="e.g. Banani DC"
                    className="w-full rounded-lg border border-slate-700 bg-[#0c1424] px-2.5 py-1.5 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Distance (km)</label>
                  <input
                    type="number"
                    min={0}
                    value={distanceKm}
                    onChange={(e) => setDistanceKm(e.target.value)}
                    placeholder="e.g. 16"
                    className="w-full rounded-lg border border-slate-700 bg-[#0c1424] px-2.5 py-1.5 font-mono text-xs text-white"
                  />
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Details / Justification</label>
                <textarea
                  rows={2}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Describe purpose, ticket/site reference, or invoice details…"
                  className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block font-mono text-[10px] uppercase text-slate-400">Receipt / Ref #</label>
                <input
                  type="text"
                  value={attachmentRef}
                  onChange={(e) => setAttachmentRef(e.target.value)}
                  placeholder="e.g. REC-2026-88.jpg"
                  className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white focus:border-cyan-400 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={busyId === 'submit-req'}
              className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{busyId === 'submit-req' ? 'Submitting…' : `Submit ${voucherType} (${myChainLabel})`}</span>
            </button>
          </form>

          {/* Right Live Preview Card */}
          <div className="lg:col-span-4 rounded-xl border border-slate-800 bg-[#0c1424] p-5 space-y-4">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-300">
              <Wallet className="h-4 w-4" />
              <span>Approval Path Preview</span>
            </div>
            <p className="text-xs text-slate-400">
              Based on your logged-in role, the server automatically attaches this exact approval chain:
            </p>
            <div className="space-y-2">
              {myChainSteps.map((stepLabel, idx) => (
                <div
                  key={stepLabel}
                  className="flex items-center gap-3 rounded-lg border border-slate-800 bg-[#070c17] px-3 py-2.5"
                >
                  <div className={`flex h-6 w-6 items-center justify-center rounded-full font-mono text-xs font-bold ${
                    idx === 0 ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-400'
                  }`}>
                    {idx + 1}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="text-xs font-semibold text-white">{stepLabel} Approval</div>
                    <div className="text-[10px] text-slate-400">
                      {idx === 0 ? 'Starts here immediately upon submit' : 'Locked until previous step approves'}
                    </div>
                  </div>
                  {idx === 0 ? (
                    <Clock className="h-3.5 w-3.5 text-amber-300" />
                  ) : (
                    <Lock className="h-3.5 w-3.5 text-slate-600" />
                  )}
                </div>
              ))}
              <div className="flex items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2.5">
                <div className="flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500 font-mono text-xs font-bold text-slate-950">
                  ✓
                </div>
                <div>
                  <div className="text-xs font-semibold text-emerald-200">Account Team Payout</div>
                  <div className="text-[10px] text-emerald-300/80">Cash / bKash / Bank + Auto Cash Book</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: MY REQUESTS & ALL PIPELINE */}
      {tab === 'tracking' && (
        <div className="space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            {([
              { id: 'all', label: `All (${allRequests.length})` },
              { id: 'mine', label: `My Submitted (${mySubmittedRequests.length})` },
              { id: 'approved', label: 'Head Approved' },
              { id: 'returned', label: 'Returned' },
            ] as const).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setTrackFilter(f.id)}
                className={`rounded-lg px-3 py-1.5 font-mono text-[11px] font-semibold transition ${
                  trackFilter === f.id
                    ? 'bg-slate-200 text-slate-950'
                    : 'border border-slate-800 bg-[#0c1424] text-slate-400 hover:text-white'
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          {filteredTrackList.length === 0 ? (
            <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-6 text-center text-xs text-slate-400">
              No requisitions match this filter yet.
            </div>
          ) : (
            filteredTrackList.map((req) => (
              <div
                key={req.id}
                className="rounded-xl border border-slate-800 bg-[#0c1424] p-4 space-y-2.5"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="space-y-0.5">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-cyan-300">{req.refNo}</span>
                      <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-amber-300">
                        {req.voucherType}
                      </span>
                      <span className="text-xs text-slate-300">{req.employeeName}</span>
                      {req.chainLabel && (
                        <span className="font-mono text-[10px] text-slate-500">
                          [{req.chainLabel}]
                        </span>
                      )}
                    </div>
                    <h4 className="text-sm font-semibold text-white">{req.title}</h4>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-sm font-bold text-white tabular-nums">
                      {formatBdt(req.approvedAmountBdt)}
                    </div>
                    <div className={`font-mono text-[10px] font-semibold ${
                      req.disbursementStatus === 'Disbursed'
                        ? 'text-emerald-400'
                        : req.overallStatus === 'Approved'
                          ? 'text-cyan-300'
                          : req.overallStatus === 'Returned'
                            ? 'text-rose-400'
                            : 'text-amber-300'
                    }`}>
                      {req.disbursementStatus === 'Disbursed'
                        ? `Paid (${req.disbursementChannel || 'Cash'})`
                        : req.overallStatus}
                    </div>
                  </div>
                </div>
                <SequentialApprovalStepper request={req} />
              </div>
            ))
          )}
        </div>
      )}
    </div>
  );
};

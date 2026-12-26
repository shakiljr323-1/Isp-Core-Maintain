import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  Banknote,
  Calculator,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  CreditCard,
  DollarSign,
  FileSpreadsheet,
  Landmark,
  Lock,
  Plus,
  Receipt,
  RefreshCw,
  RotateCcw,
  Send,
  ShieldCheck,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import {
  accountsApi,
  AccountsOverviewPayload,
  ispApi,
  smartAttendanceApi,
  staffErpApi,
} from '../../api/client';
import type {
  ErpApprovalRequest,
  ErpCashBookEntry,
  ErpDisbursementChannel,
  ErpVoucherType,
  IspProfile,
  MushakInvoice,
  StaffAttendancePayroll,
  Subscriber,
  UpstreamBandwidthCost,
} from '../../types';
import { AccountantPayrollControlView } from '../hrms/HrmsCommandDashboards';
import { PayrollStudioSuite } from '../hrms/PayrollStudioSuite';
import { ComplianceAuditSuite } from '../hrms/ComplianceAuditSuite';

interface AccountsPortalProps {
  token: string;
  actorName: string;
  activeRole: 'accounts' | 'system';
  subscribers: Subscriber[];
  mushakInvoices: MushakInvoice[];
  upstreamCosts: UpstreamBandwidthCost[];
  staffPayroll: StaffAttendancePayroll[];
  ispProfile?: IspProfile;
  companyName?: string;
  onRefreshWorkspace: () => void;
  onOpenPayBill: (userId?: string) => void;
  onNotify: (msg: string) => void;
}

type AccountsTab = 'overview' | 'approvals' | 'billing' | 'salary' | 'payroll-studio' | 'compliance' | 'cashbook';
type ApprovalFilter = 'awaiting-account' | 'ready-disburse' | 'in-review' | 'disbursed' | 'returned' | 'all';

const CHAIN_BADGE_LABELS: Record<string, string> = {
  system_admin: '1. System',
  admin_ops: '2. Admin',
  pop_manager: '2. Admin',
  accounts: '3. Account',
  finance_controller: '3. Account',
  head_ops: '4. Head',
  dgm: '4. Head',
};

function fmtBdt(amount: number): string {
  return `৳${Math.round(amount || 0).toLocaleString('en-BD')}`;
}

export const AccountsPortal: React.FC<AccountsPortalProps> = ({
  token,
  actorName,
  activeRole,
  subscribers,
  mushakInvoices,
  upstreamCosts,
  staffPayroll,
  companyName,
  onRefreshWorkspace,
  onOpenPayBill,
  onNotify,
}) => {
  const [tab, setTab] = useState<AccountsTab>('overview');
  const [overview, setOverview] = useState<AccountsOverviewPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Approvals state
  const [approvalFilter, setApprovalFilter] = useState<ApprovalFilter>('awaiting-account');
  const [remarksMap, setRemarksMap] = useState<Record<string, string>>({});
  const [adjustMap, setAdjustMap] = useState<Record<string, string>>({});
  const [channelMap, setChannelMap] = useState<Record<string, ErpDisbursementChannel>>({});

  // New Requisition modal
  const [showNewReqModal, setShowNewReqModal] = useState(false);
  const [reqType, setReqType] = useState<ErpVoucherType>('Bill Entry');
  const [reqTitle, setReqTitle] = useState('');
  const [reqDesc, setReqDesc] = useState('');
  const [reqAmount, setReqAmount] = useState('');
  const [reqEmployeeId, setReqEmployeeId] = useState('emp-01');
  const [reqRef, setReqRef] = useState('');

  // Cash book entry form
  const [cbType, setCbType] = useState<'Cash In' | 'Cash Out'>('Cash In');
  const [cbCategory, setCbCategory] = useState<ErpCashBookEntry['category']>('Subscriber Collection');
  const [cbChannel, setCbChannel] = useState<ErpCashBookEntry['channel']>('Cash');
  const [cbAmount, setCbAmount] = useState('');
  const [cbRef, setCbRef] = useState('');
  const [cbParticulars, setCbParticulars] = useState('');
  const [cbSearch, setCbSearch] = useState('');

  // Billing Mushak quick form
  const [mClient, setMClient] = useState('');
  const [mBin, setMBin] = useState('001248590-0101');
  const [mBase, setMBase] = useState('');
  const [mVat, setMVat] = useState('5');
  const [mAit, setMAit] = useState('5');

  // Payroll disbursement channel
  const [salaryChannelMap, setSalaryChannelMap] = useState<Record<string, 'Cash' | 'bKash' | 'Nagad' | 'Bank'>>({});
  const [salaryEditMap, setSalaryEditMap] = useState<Record<string, { allow: string; ot: string; ded: string }>>({});
  const [payrollMonth, setPayrollMonth] = useState<string>(() => {
    const n = new Date();
    return `${n.getFullYear()}-${String(n.getMonth() + 1).padStart(2, '0')}`;
  });
  const [autoPayrollRows, setAutoPayrollRows] = useState<StaffAttendancePayroll[] | null>(null);
  const [runningAutoPayroll, setRunningAutoPayroll] = useState(false);

  const displayedPayroll = autoPayrollRows || staffPayroll;

  const handleRunAutoPayroll = async () => {
    setRunningAutoPayroll(true);
    try {
      const res = await smartAttendanceApi.runAutoPayroll(token, payrollMonth);
      setAutoPayrollRows(res.staffPayroll);
      const nextEdits: Record<string, { allow: string; ot: string; ded: string }> = {};
      for (const p of res.staffPayroll) {
        nextEdits[p.id] = {
          allow: String(p.fieldAllowanceBdt || 0),
          ot: String(p.overtimeBdt || 0),
          ded: String(p.attendanceDeductionBdt ?? p.deductionsBdt ?? 0),
        };
      }
      setSalaryEditMap(nextEdits);
      onNotify(res.message);
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Auto-salary calculation failed.');
    } finally {
      setRunningAutoPayroll(false);
    }
  };

  const brand = companyName || 'ALOBD Ltd';

  const loadOverview = useCallback(async () => {
    if (!token) {
      setLoading(false);
      return;
    }
    try {
      const data = await accountsApi.getOverview(token);
      setOverview(data);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not load Account Team workspace.');
    } finally {
      setLoading(false);
    }
  }, [token, onNotify]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const requests = overview?.approvalRequests || [];
  const cashBook = overview?.cashBook || [];
  const ledgerEntries = overview?.ledgerEntries || [];
  const employees = overview?.employees || [];
  const budgets = overview?.departmentBudgets || [];

  const isAwaitingAccount = (r: ErpApprovalRequest) => {
    const active = r.steps[r.currentStepIndex];
    return (
      r.overallStatus === 'In Review' &&
      active &&
      (active.roleKey === 'accounts' || active.roleKey === 'finance_controller') &&
      active.status === 'Pending'
    );
  };

  const isReadyToDisburse = (r: ErpApprovalRequest) =>
    r.overallStatus === 'Approved' && r.disbursementStatus === 'Pending';

  const filteredRequests = useMemo(() => {
    switch (approvalFilter) {
      case 'awaiting-account':
        return requests.filter(isAwaitingAccount);
      case 'ready-disburse':
        return requests.filter(isReadyToDisburse);
      case 'in-review':
        return requests.filter((r) => r.overallStatus === 'In Review');
      case 'disbursed':
        return requests.filter((r) => r.disbursementStatus === 'Disbursed');
      case 'returned':
        return requests.filter((r) => r.overallStatus === 'Returned');
      default:
        return requests;
    }
  }, [requests, approvalFilter]);

  const dueSubscribers = useMemo(
    () => subscribers.filter((s) => (s.dueAmount || 0) > 0 || s.status === 'Due'),
    [subscribers]
  );

  const filteredCashBook = useMemo(() => {
    const q = cbSearch.trim().toLowerCase();
    if (!q) return cashBook;
    return cashBook.filter(
      (c) =>
        c.particulars.toLowerCase().includes(q) ||
        c.refNo.toLowerCase().includes(q) ||
        c.category.toLowerCase().includes(q) ||
        c.channel.toLowerCase().includes(q)
    );
  }, [cashBook, cbSearch]);

  const kpis = overview?.kpis || {
    cashBalanceBdt: 0,
    todayCashInBdt: 0,
    todayCashOutBdt: 0,
    awaitingAccountApproval: 0,
    readyToDisburse: 0,
    totalUnpaidDueBdt: dueSubscribers.reduce((s, x) => s + (x.dueAmount || 0), 0),
    totalPayrollPendingBdt: staffPayroll
      .filter((p) => p.payrollStatus !== 'Disbursed')
      .reduce((s, p) => s + (p.netPayableBdt || 0), 0),
    totalUpstreamPendingBdt: upstreamCosts
      .filter((u) => u.status !== 'Paid')
      .reduce((s, u) => s + (u.monthlyCostBdt || 0), 0),
  };

  async function handleStepDecision(
    reqItem: ErpApprovalRequest,
    stepIndex: number,
    action: 'approve' | 'return'
  ) {
    setBusyId(`${reqItem.id}-${action}`);
    try {
      const adjRaw = adjustMap[reqItem.id];
      const adjustedAmountBdt =
        adjRaw !== undefined && adjRaw.trim() !== '' && Number.isFinite(Number(adjRaw))
          ? Number(adjRaw)
          : undefined;
      const res = await staffErpApi.decideApprovalRequest(token, reqItem.id, {
        stepIndex,
        action,
        approverName: actorName,
        remarks: remarksMap[reqItem.id]?.trim() || undefined,
        adjustedAmountBdt,
      });
      onNotify(res.message);
      setRemarksMap((prev) => ({ ...prev, [reqItem.id]: '' }));
      setAdjustMap((prev) => ({ ...prev, [reqItem.id]: '' }));
      await loadOverview();
      onRefreshWorkspace();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Approval action failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDisburseRequest(reqItem: ErpApprovalRequest) {
    const channel = channelMap[reqItem.id] || 'bKash';
    setBusyId(`${reqItem.id}-disburse`);
    try {
      const res = await staffErpApi.disburseRequest(token, reqItem.id, channel, actorName);
      onNotify(res.message);
      await loadOverview();
      onRefreshWorkspace();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Disbursement failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleSubmitRequisition(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(reqAmount);
    if (!reqTitle.trim() || !Number.isFinite(amount) || amount <= 0) {
      onNotify('Enter requisition title and a valid positive BDT amount.');
      return;
    }
    setBusyId('new-req');
    try {
      const res = await staffErpApi.createApprovalRequest(token, {
        voucherType: reqType,
        title: reqTitle.trim(),
        description: reqDesc.trim() || `${reqType} submitted from Account Team Portal.`,
        employeeId: reqEmployeeId,
        requestedAmountBdt: amount,
        attachmentRef: reqRef.trim() || undefined,
      });
      onNotify(res.message);
      setShowNewReqModal(false);
      setReqTitle('');
      setReqDesc('');
      setReqAmount('');
      setReqRef('');
      setApprovalFilter('in-review');
      setTab('approvals');
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not submit requisition.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleAddCashEntry(e: React.FormEvent) {
    e.preventDefault();
    const amount = Number(cbAmount);
    if (!cbParticulars.trim() || !Number.isFinite(amount) || amount <= 0) {
      onNotify('Enter cash particulars and positive BDT amount.');
      return;
    }
    setBusyId('cash-entry');
    try {
      const res = await accountsApi.addCashEntry(token, {
        type: cbType,
        category: cbCategory,
        channel: cbChannel,
        amountBdt: amount,
        refNo: cbRef.trim() || undefined,
        particulars: cbParticulars.trim(),
      });
      onNotify(`${cbType} ${fmtBdt(amount)} recorded. New balance: ${fmtBdt(res.cashBalanceBdt)}.`);
      setCbAmount('');
      setCbRef('');
      setCbParticulars('');
      await loadOverview();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Could not record cash entry.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleDisburseSalary(p: StaffAttendancePayroll) {
    const channel = salaryChannelMap[p.id] || 'Bank';
    const edits = salaryEditMap[p.id];
    setBusyId(`sal-${p.id}`);
    try {
      await ispApi.disburseStaffPayroll(token, p.id, {
        fieldAllowanceBdt: edits?.allow !== undefined ? Number(edits.allow) : p.fieldAllowanceBdt,
        overtimeBdt: edits?.ot !== undefined ? Number(edits.ot) : p.overtimeBdt,
        deductionsBdt: edits?.ded !== undefined ? Number(edits.ded) : p.deductionsBdt,
        channel,
      });
      onNotify(`Salary disbursed for ${p.staffName} via ${channel} & posted to Cash Book.`);
      await loadOverview();
      onRefreshWorkspace();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Salary disbursement failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleCreateMushak(e: React.FormEvent) {
    e.preventDefault();
    const base = Number(mBase);
    if (!mClient.trim() || !Number.isFinite(base) || base <= 0) {
      onNotify('Enter client name and positive base amount.');
      return;
    }
    setBusyId('mushak');
    try {
      await ispApi.createMushakInvoice(token, {
        clientName: mClient.trim(),
        clientBin: mBin.trim(),
        serviceDescription: 'Dedicated Corporate Connectivity & Managed Billing',
        billingMonth: new Date().toISOString().slice(0, 7),
        baseAmountBdt: base,
        vatRatePct: Number(mVat) || 5,
        aitRatePct: Number(mAit) || 5,
      });
      onNotify(`Mushak 6.3 invoice issued for ${mClient.trim()}.`);
      setMClient('');
      setMBase('');
      onRefreshWorkspace();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to issue Mushak invoice.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleMushakStatus(inv: MushakInvoice) {
    const nextStatus = inv.status === 'Paid' ? 'Issued' : 'Paid';
    setBusyId(`msh-${inv.id}`);
    try {
      await ispApi.updateMushakStatus(token, inv.id, nextStatus);
      onNotify(`Invoice ${inv.mushakNo} marked ${nextStatus}.`);
      onRefreshWorkspace();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleUpstreamStatus(cost: UpstreamBandwidthCost) {
    const nextStatus = cost.status === 'Paid' ? 'Pending' : 'Paid';
    setBusyId(`up-${cost.id}`);
    try {
      await ispApi.updateUpstreamCostStatus(token, cost.id, nextStatus);
      onNotify(`Vendor bill ${cost.vendorName} marked ${nextStatus}.`);
      onRefreshWorkspace();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Status update failed.');
    } finally {
      setBusyId(null);
    }
  }

  const renderApprovalCard = (item: ErpApprovalRequest) => {
    const activeStep = item.steps[item.currentStepIndex];
    const canAccountAct =
      item.overallStatus === 'In Review' &&
      activeStep &&
      activeStep.status === 'Pending' &&
      (activeStep.roleKey === 'accounts' || activeStep.roleKey === 'finance_controller');
    const canHeadAct =
      activeRole === 'system' &&
      item.overallStatus === 'In Review' &&
      activeStep &&
      activeStep.status === 'Pending' &&
      (activeStep.roleKey === 'head_ops' || activeStep.roleKey === 'dgm');
    const readyPayout = isReadyToDisburse(item);

    return (
      <div
        key={item.id}
        className="rounded-xl border border-slate-800 bg-[#070c17] p-4 space-y-3 transition-colors hover:border-slate-700"
      >
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-1 min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-xs font-bold text-cyan-300">{item.refNo}</span>
              <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 text-[10px] font-semibold text-amber-200">
                {item.voucherType}
              </span>
              <span className="text-[11px] text-slate-400">
                {item.employeeName} ({item.employeeCode}) · {item.department}
              </span>
            </div>
            <h4 className="text-sm font-semibold text-white">{item.title}</h4>
            <p className="text-xs text-slate-400">{item.description}</p>
            {item.attachmentRef && (
              <div className="font-mono text-[10px] text-slate-500">Ref: {item.attachmentRef}</div>
            )}
          </div>
          <div className="text-right font-mono tabular-nums shrink-0">
            <div className="text-base font-bold text-white">{fmtBdt(item.approvedAmountBdt)}</div>
            {item.approvedAmountBdt !== item.requestedAmountBdt && (
              <div className="text-[10px] text-slate-500 line-through">
                Req: {fmtBdt(item.requestedAmountBdt)}
              </div>
            )}
            <div
              className={`mt-1 inline-flex rounded px-2 py-0.5 text-[10px] font-bold ${
                item.disbursementStatus === 'Disbursed'
                  ? 'bg-emerald-500/15 text-emerald-300'
                  : readyPayout
                    ? 'bg-cyan-500/15 text-cyan-300'
                    : item.overallStatus === 'Returned'
                      ? 'bg-rose-500/15 text-rose-300'
                      : 'bg-amber-500/15 text-amber-300'
              }`}
            >
              {item.disbursementStatus === 'Disbursed'
                ? `Disbursed · ${item.disbursementChannel}`
                : readyPayout
                  ? 'Head Approved · Ready Payout'
                  : item.overallStatus}
            </div>
          </div>
        </div>

        {/* 4-Stage Sequential Chain Visualizer: System -> Admin -> Account -> Head */}
        <div className="grid grid-cols-2 gap-2 md:grid-cols-4">
          {item.steps.map((st) => {
            const label = CHAIN_BADGE_LABELS[st.roleKey] || `${st.stepOrder}. ${st.label}`;
            const tone =
              st.status === 'Approved'
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                : st.status === 'Pending'
                  ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                  : st.status === 'Returned'
                    ? 'border-rose-500/50 bg-rose-500/15 text-rose-200'
                    : st.status === 'Overridden'
                      ? 'border-purple-500/40 bg-purple-500/10 text-purple-200'
                      : 'border-slate-800 bg-slate-900/60 text-slate-500';
            return (
              <div key={st.stepOrder} className={`rounded-lg border px-2.5 py-2 text-[11px] ${tone}`}>
                <div className="flex items-center justify-between gap-1 font-bold">
                  <span>{label}</span>
                  {st.status === 'Approved' && <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />}
                  {st.status === 'Pending' && <Clock className="h-3.5 w-3.5 shrink-0" />}
                  {st.status === 'Locked' && <Lock className="h-3 w-3 shrink-0" />}
                </div>
                <div className="mt-0.5 truncate text-[10px] opacity-80">
                  {st.approverName ? `${st.approverName}` : st.status}
                </div>
                {st.remarks && (
                  <div className="mt-0.5 truncate text-[10px] italic opacity-75" title={st.remarks}>
                    “{st.remarks}”
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Account Team / Head Action Bar */}
        {(canAccountAct || canHeadAct) && activeStep && (
          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-500/25 bg-amber-500/5 p-3">
            {canAccountAct && (
              <input
                type="number"
                min={0}
                value={adjustMap[item.id] ?? ''}
                onChange={(e) => setAdjustMap((prev) => ({ ...prev, [item.id]: e.target.value }))}
                placeholder={`Adjust BDT (${item.approvedAmountBdt})`}
                className="w-40 rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 font-mono text-xs text-white"
              />
            )}
            <input
              type="text"
              value={remarksMap[item.id] ?? ''}
              onChange={(e) => setRemarksMap((prev) => ({ ...prev, [item.id]: e.target.value }))}
              placeholder={
                canAccountAct
                  ? 'Account audit remarks (voucher, Mushak 6.3, advance check)...'
                  : 'Head final authorization remarks...'
              }
              className="min-w-[200px] flex-1 rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs text-white"
            />
            <button
              type="button"
              disabled={busyId !== null}
              onClick={() => void handleStepDecision(item, item.currentStepIndex, 'approve')}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
            >
              <CheckCircle2 className="h-3.5 w-3.5" />
              <span>{canAccountAct ? 'Approve (Account)' : 'Approve (Head)'}</span>
            </button>
            <button
              type="button"
              disabled={busyId !== null}
              onClick={() => void handleStepDecision(item, item.currentStepIndex, 'return')}
              className="inline-flex items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-1.5 text-xs font-semibold text-rose-200 hover:bg-rose-500/20 disabled:opacity-50"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Return</span>
            </button>
          </div>
        )}

        {/* Payout Disbursement Bar (Strictly after Head approves all 4 stages) */}
        {readyPayout && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-500/30 bg-cyan-500/10 p-3">
            <div className="text-xs font-semibold text-cyan-200">
              All required approvals complete ({item.chainLabel || item.steps.map((s) => s.label).join(' → ')}). Ready for payout release.
            </div>
            <div className="flex items-center gap-2">
              <select
                value={channelMap[item.id] || 'bKash'}
                onChange={(e) =>
                  setChannelMap((prev) => ({
                    ...prev,
                    [item.id]: e.target.value as ErpDisbursementChannel,
                  }))
                }
                className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs text-white"
              >
                <option value="Cash">Cash</option>
                <option value="bKash">bKash</option>
                <option value="Bank">Bank Transfer</option>
              </select>
              <button
                type="button"
                disabled={busyId !== null}
                onClick={() => void handleDisburseRequest(item)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50"
              >
                <Banknote className="h-3.5 w-3.5" />
                <span>Disburse {fmtBdt(item.approvedAmountBdt)}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    );
  };

  const TABS: { key: AccountsTab; label: string; icon: React.ComponentType<{ className?: string }>; badge?: number }[] = [
    { key: 'overview', label: 'Overview & Cash Pulse', icon: DollarSign },
    {
      key: 'approvals',
      label: 'Requisition Approvals',
      icon: ClipboardCheck,
      badge: kpis.awaitingAccountApproval + kpis.readyToDisburse,
    },
    { key: 'billing', label: 'Billing & Collections', icon: Receipt, badge: dueSubscribers.length },
    {
      key: 'salary',
      label: 'Salary & Payroll',
      icon: Users,
      badge: staffPayroll.filter((p) => p.payrollStatus !== 'Disbursed').length,
    },
    { key: 'payroll-studio', label: 'Payroll Studio & Tax', icon: Calculator },
    { key: 'compliance', label: 'Compliance & Audit', icon: ShieldCheck },
    { key: 'cashbook', label: 'Cash Book & Ledger', icon: Wallet },
  ];

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="noc-card rounded-2xl border border-emerald-500/20 bg-gradient-to-br from-[#0b1622] via-[#09121e] to-[#0a1a1d] p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-emerald-300">
              <ShieldCheck className="h-3 w-3" />
              <span>{brand} · Dedicated Account Team Portal (/accounts)</span>
            </div>
            <h2 className="mt-2 text-xl font-bold tracking-tight text-white">
              Billing, Salary, Cash Book &amp; Requisition Control
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Mandatory 4-stage sequential approval enforced across every requisition &amp; voucher:
              <span className="ml-1.5 font-mono font-bold text-amber-300">
                1. System → 2. Admin → 3. Account → 4. Head
              </span>
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowNewReqModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>New Requisition</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenPayBill()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-emerald-500"
            >
              <CreditCard className="h-3.5 w-3.5" />
              <span>Collect Bill</span>
            </button>
            <button
              type="button"
              onClick={() => void loadOverview()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-800"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Sync</span>
            </button>
          </div>
        </div>

        {/* Navigation Pills */}
        <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-800/80 pt-3.5">
          {TABS.map((t) => {
            const Icon = t.icon;
            const active = tab === t.key;
            return (
              <button
                key={t.key}
                type="button"
                onClick={() => setTab(t.key)}
                className={`inline-flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? 'border-emerald-400/60 bg-emerald-500/15 text-emerald-200'
                    : 'border-slate-800 bg-[#080d18] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
                {t.badge !== undefined && t.badge > 0 && (
                  <span className="rounded-full bg-amber-400/20 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-300">
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* KPI Strip (Always visible) */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Central Cash Balance</span>
            <Landmark className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-300 tabular-nums">
            {fmtBdt(kpis.cashBalanceBdt)}
          </div>
          <div className="mt-1 flex items-center gap-3 font-mono text-[11px] text-slate-400">
            <span className="text-emerald-400">+{fmtBdt(kpis.todayCashInBdt)}</span>
            <span className="text-rose-400">-{fmtBdt(kpis.todayCashOutBdt)}</span>
          </div>
        </div>

        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Awaiting Account</span>
            <ClipboardCheck className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            {kpis.awaitingAccountApproval}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {kpis.readyToDisburse} Head-approved ready to disburse
          </div>
        </div>

        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Unpaid Subscriber Dues</span>
            <Receipt className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {fmtBdt(kpis.totalUnpaidDueBdt)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">{dueSubscribers.length} due accounts</div>
        </div>

        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Pending Salary &amp; Vendors</span>
            <Banknote className="h-4 w-4 text-purple-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
            {fmtBdt(kpis.totalPayrollPendingBdt + kpis.totalUpstreamPendingBdt)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Payroll {fmtBdt(kpis.totalPayrollPendingBdt)} · Vendor {fmtBdt(kpis.totalUpstreamPendingBdt)}
          </div>
        </div>
      </div>

      {/* TAB 1: OVERVIEW */}
      {tab === 'overview' && (
        <div className="space-y-4">
          <AccountantPayrollControlView
            token={token}
            month={payrollMonth}
            onNotify={onNotify}
            onTriggerPayrollRun={() => {
              setTab('salary');
              void handleRunAutoPayroll();
            }}
            onOpenPayrollStudio={() => setTab('payroll-studio')}
          />
          <div className="noc-card rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-bold text-white">Action Required — Account Team Queue</h3>
                <p className="text-xs text-slate-400">
                  Every requisition passes System → Admin → <strong className="text-amber-300">Account</strong> → Head before payout.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setApprovalFilter('awaiting-account');
                  setTab('approvals');
                }}
                className="text-xs font-semibold text-cyan-400 hover:underline"
              >
                Open Full Approval Desk →
              </button>
            </div>
            {requests.filter((r) => isAwaitingAccount(r) || isReadyToDisburse(r)).length === 0 ? (
              <div className="rounded-lg border border-dashed border-slate-700 py-8 text-center text-xs text-slate-400">
                All Account-stage approvals and Head-approved disbursements are clear.
              </div>
            ) : (
              <div className="space-y-3">
                {requests
                  .filter((r) => isAwaitingAccount(r) || isReadyToDisburse(r))
                  .map(renderApprovalCard)}
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            <div className="noc-card rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">Department Budget Utilization</h3>
              <div className="space-y-2.5">
                {budgets.map((b) => {
                  const pct = Math.min(100, Math.round(((b.spentBdt + b.pendingBdt) / Math.max(1, b.monthlyBudgetBdt)) * 100));
                  return (
                    <div key={b.department} className="space-y-1">
                      <div className="flex justify-between text-xs">
                        <span className="font-semibold text-slate-200">{b.department}</span>
                        <span className="font-mono text-slate-400">
                          {fmtBdt(b.spentBdt)} / {fmtBdt(b.monthlyBudgetBdt)}
                        </span>
                      </div>
                      <div className="h-2 overflow-hidden rounded-full bg-slate-800">
                        <div
                          className={`h-full rounded-full ${pct > 85 ? 'bg-amber-400' : 'bg-emerald-500'}`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="noc-card rounded-xl p-5 space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-white">Latest Cash Book Entries</h3>
                <button
                  type="button"
                  onClick={() => setTab('cashbook')}
                  className="text-xs font-semibold text-cyan-400 hover:underline"
                >
                  View Cash Book →
                </button>
              </div>
              <div className="space-y-2">
                {cashBook.slice(0, 5).map((entry) => (
                  <div
                    key={entry.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2 text-xs"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      {entry.type === 'Cash In' ? (
                        <ArrowDownLeft className="h-4 w-4 shrink-0 text-emerald-400" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4 shrink-0 text-rose-400" />
                      )}
                      <div className="min-w-0">
                        <div className="truncate font-semibold text-slate-200">{entry.particulars}</div>
                        <div className="font-mono text-[10px] text-slate-500">
                          {entry.refNo} · {entry.channel} · {entry.date}
                        </div>
                      </div>
                    </div>
                    <div className={`font-mono font-bold shrink-0 ${entry.type === 'Cash In' ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {entry.type === 'Cash In' ? '+' : '-'}{fmtBdt(entry.amountBdt)}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: REQUISITION APPROVALS */}
      {tab === 'approvals' && (
        <div className="noc-card rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  { key: 'awaiting-account', label: `Awaiting Account (${requests.filter(isAwaitingAccount).length})` },
                  { key: 'ready-disburse', label: `Ready Payout (${requests.filter(isReadyToDisburse).length})` },
                  { key: 'in-review', label: `In Pipeline (${requests.filter((r) => r.overallStatus === 'In Review').length})` },
                  { key: 'disbursed', label: `Disbursed (${requests.filter((r) => r.disbursementStatus === 'Disbursed').length})` },
                  { key: 'returned', label: `Returned (${requests.filter((r) => r.overallStatus === 'Returned').length})` },
                  { key: 'all', label: `All (${requests.length})` },
                ] as { key: ApprovalFilter; label: string }[]
              ).map((f) => (
                <button
                  key={f.key}
                  type="button"
                  onClick={() => setApprovalFilter(f.key)}
                  className={`rounded-lg border px-2.5 py-1 text-[11px] font-semibold ${
                    approvalFilter === f.key
                      ? 'border-amber-400/60 bg-amber-500/15 text-amber-200'
                      : 'border-slate-800 bg-[#080d18] text-slate-400 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>
            <button
              type="button"
              onClick={() => setShowNewReqModal(true)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Submit Requisition</span>
            </button>
          </div>
          {filteredRequests.length === 0 ? (
            <div className="rounded-lg border border-dashed border-slate-700 py-10 text-center text-xs text-slate-400">
              No requisitions match this filter.
            </div>
          ) : (
            <div className="space-y-3">{filteredRequests.map(renderApprovalCard)}</div>
          )}
        </div>
      )}

      {/* TAB 3: BILLING & COLLECTIONS */}
      {tab === 'billing' && (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <div className="noc-card rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white">Subscriber Due Collection ({dueSubscribers.length})</h3>
              <button
                type="button"
                onClick={() => onOpenPayBill()}
                className="rounded-lg bg-emerald-600 px-3 py-1 text-xs font-bold text-white hover:bg-emerald-500"
              >
                + Collect Bill
              </button>
            </div>
            <div className="max-h-96 overflow-y-auto space-y-2">
              {dueSubscribers.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-400">Zero overdue subscribers right now.</div>
              ) : (
                dueSubscribers.slice(0, 40).map((s) => (
                  <div
                    key={s.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-semibold text-white truncate">
                        {s.userId} — {s.fullName}
                      </div>
                      <div className="text-[11px] text-slate-400">
                        {s.packageName} · Due: {s.nextBillingDate}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-amber-300">{fmtBdt(s.dueAmount)}</span>
                      <button
                        type="button"
                        onClick={() => onOpenPayBill(s.userId)}
                        className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500"
                      >
                        Pay
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          <div className="space-y-4">
            <div className="noc-card rounded-xl p-5 space-y-3">
              <h3 className="text-sm font-bold text-white">Mushak 6.3 Corporate Billing &amp; VAT/AIT</h3>
              <form onSubmit={handleCreateMushak} className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <input
                  type="text"
                  value={mClient}
                  onChange={(e) => setMClient(e.target.value)}
                  placeholder="Corporate client name"
                  className="col-span-2 rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs text-white"
                />
                <input
                  type="text"
                  value={mBin}
                  onChange={(e) => setMBin(e.target.value)}
                  placeholder="BIN"
                  className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 font-mono text-xs text-white"
                />
                <input
                  type="number"
                  min={1}
                  value={mBase}
                  onChange={(e) => setMBase(e.target.value)}
                  placeholder="Base BDT"
                  className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 font-mono text-xs text-white"
                />
                <div className="flex gap-1">
                  <input
                    type="number"
                    value={mVat}
                    onChange={(e) => setMVat(e.target.value)}
                    placeholder="VAT%"
                    className="w-1/2 rounded-lg border border-slate-700 bg-[#080d18] px-2 py-1.5 font-mono text-xs text-white"
                  />
                  <input
                    type="number"
                    value={mAit}
                    onChange={(e) => setMAit(e.target.value)}
                    placeholder="AIT%"
                    className="w-1/2 rounded-lg border border-slate-700 bg-[#080d18] px-2 py-1.5 font-mono text-xs text-white"
                  />
                </div>
                <button
                  type="submit"
                  disabled={busyId === 'mushak'}
                  className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50"
                >
                  Issue Invoice
                </button>
              </form>
              <div className="max-h-48 overflow-y-auto space-y-1.5">
                {mushakInvoices.slice(0, 12).map((inv) => (
                  <div
                    key={inv.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-white">{inv.clientName}</div>
                      <div className="font-mono text-[10px] text-slate-400">
                        {inv.mushakNo} · VAT {inv.vatRatePct}% / AIT {inv.aitRatePct}%
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-white">{fmtBdt(inv.totalPayableBdt)}</span>
                      <button
                        type="button"
                        disabled={busyId === `msh-${inv.id}`}
                        onClick={() => void handleToggleMushakStatus(inv)}
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          inv.status === 'Paid'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-amber-500/20 text-amber-300 hover:bg-amber-500/30'
                        }`}
                      >
                        {inv.status}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="noc-card rounded-xl p-5 space-y-2.5">
              <h3 className="text-sm font-bold text-white">Upstream / IIG / NTTN Vendor Bills</h3>
              <div className="max-h-48 overflow-y-auto space-y-1.5">
                {upstreamCosts.map((u) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="truncate font-semibold text-white">{u.vendorName}</div>
                      <div className="text-[10px] text-slate-400">
                        {u.category} · {u.capacityLabel}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-mono font-bold text-white">{fmtBdt(u.monthlyCostBdt)}</span>
                      <button
                        type="button"
                        disabled={busyId === `up-${u.id}`}
                        onClick={() => void handleToggleUpstreamStatus(u)}
                        className={`rounded px-2 py-0.5 text-[10px] font-bold ${
                          u.status === 'Paid'
                            ? 'bg-emerald-500/20 text-emerald-300'
                            : 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
                        }`}
                      >
                        {u.status}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: SALARY & PAYROLL */}
      {tab === 'salary' && (
        <div className="noc-card rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-white">Staff Salary &amp; Payroll Disbursement</h3>
              <p className="text-xs text-slate-400">
                Auto-calculate monthly salaries from attendance Salaryable days (3 Late = 1 day deduction, Absent/LWP), adjust allowances, or disburse directly to Cash Book.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <input
                type="month"
                value={payrollMonth}
                onChange={(e) => setPayrollMonth(e.target.value)}
                className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 font-mono text-xs text-cyan-200 outline-none"
              />
              <button
                type="button"
                disabled={runningAutoPayroll}
                onClick={() => void handleRunAutoPayroll()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50"
              >
                <Calculator className="h-3.5 w-3.5" />
                <span>{runningAutoPayroll ? 'Calculating…' : 'Auto-Calculate Attendance'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setReqType('Salary Requisition');
                  setShowNewReqModal(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>New Salary Requisition</span>
              </button>
            </div>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-left text-xs">
              <thead className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Employee</th>
                  <th className="py-2 pr-3">Salaryable</th>
                  <th className="py-2 pr-3 text-right">Att. Ded.</th>
                  <th className="py-2 pr-3 text-right">Base Salary</th>
                  <th className="py-2 pr-3 text-right">Allowance</th>
                  <th className="py-2 pr-3 text-right">Overtime</th>
                  <th className="py-2 pr-3 text-right">Deduction</th>
                  <th className="py-2 pr-3 text-right">Net Payable</th>
                  <th className="py-2 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {displayedPayroll.map((p) => {
                  const edits = salaryEditMap[p.id] || {
                    allow: String(p.fieldAllowanceBdt || 0),
                    ot: String(p.overtimeBdt || 0),
                    ded: String(p.deductionsBdt || 0),
                  };
                  const liveNet = Math.max(
                    0,
                    p.baseSalaryBdt + (Number(edits.allow) || 0) + (Number(edits.ot) || 0) - (Number(edits.ded) || 0)
                  );
                  return (
                    <tr key={p.id} className="hover:bg-slate-900/40">
                      <td className="py-3 pr-3">
                        <div className="font-semibold text-white">{p.staffName}</div>
                        <div className="font-mono text-[10px] text-slate-400">
                          {p.staffId} · {p.role} · {p.zone}
                        </div>
                      </td>
                      <td className="py-3 pr-3 font-mono tabular-nums">
                        <div className="font-semibold text-emerald-300">
                          {p.salaryableDays ?? p.daysPresent}/{p.daysInMonth ?? p.daysTotal ?? 30} d
                        </div>
                        {(p.lateCount !== undefined || p.absentCount !== undefined) && (
                          <div className="text-[10px] text-slate-400">
                            {p.lateCount ?? 0}L · {p.absentCount ?? 0}A
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono tabular-nums text-rose-300">
                        {p.attendanceDeductionBdt ? `-${fmtBdt(p.attendanceDeductionBdt)}` : '—'}
                      </td>
                      <td className="py-3 pr-3 text-right font-mono text-slate-200">{fmtBdt(p.baseSalaryBdt)}</td>
                      <td className="py-3 pr-3 text-right">
                        <input
                          type="number"
                          disabled={p.payrollStatus === 'Disbursed'}
                          value={edits.allow}
                          onChange={(e) =>
                            setSalaryEditMap((prev) => ({
                              ...prev,
                              [p.id]: { ...edits, allow: e.target.value },
                            }))
                          }
                          className="w-20 rounded border border-slate-700 bg-[#080d18] px-2 py-1 text-right font-mono text-[11px] text-white disabled:opacity-50"
                        />
                      </td>
                      <td className="py-3 pr-3 text-right">
                        <input
                          type="number"
                          disabled={p.payrollStatus === 'Disbursed'}
                          value={edits.ot}
                          onChange={(e) =>
                            setSalaryEditMap((prev) => ({
                              ...prev,
                              [p.id]: { ...edits, ot: e.target.value },
                            }))
                          }
                          className="w-20 rounded border border-slate-700 bg-[#080d18] px-2 py-1 text-right font-mono text-[11px] text-white disabled:opacity-50"
                        />
                      </td>
                      <td className="py-3 pr-3 text-right">
                        <input
                          type="number"
                          disabled={p.payrollStatus === 'Disbursed'}
                          value={edits.ded}
                          onChange={(e) =>
                            setSalaryEditMap((prev) => ({
                              ...prev,
                              [p.id]: { ...edits, ded: e.target.value },
                            }))
                          }
                          className="w-20 rounded border border-slate-700 bg-[#080d18] px-2 py-1 text-right font-mono text-[11px] text-white disabled:opacity-50"
                        />
                      </td>
                      <td className="py-3 pr-3 text-right font-mono font-bold text-emerald-300">
                        {fmtBdt(p.payrollStatus === 'Disbursed' ? p.netPayableBdt : liveNet)}
                      </td>
                      <td className="py-3 text-right">
                        {p.payrollStatus === 'Disbursed' ? (
                          <span className="inline-flex items-center gap-1 rounded bg-emerald-500/15 px-2.5 py-1 text-[10px] font-bold text-emerald-300">
                            <CheckCircle2 className="h-3 w-3" /> Paid
                          </span>
                        ) : (
                          <div className="inline-flex items-center gap-1.5">
                            <select
                              value={salaryChannelMap[p.id] || 'Bank'}
                              onChange={(e) =>
                                setSalaryChannelMap((prev) => ({
                                  ...prev,
                                  [p.id]: e.target.value as 'Cash' | 'bKash' | 'Nagad' | 'Bank',
                                }))
                              }
                              className="rounded border border-slate-700 bg-[#080d18] px-1.5 py-1 text-[10px] text-white"
                            >
                              <option value="Bank">Bank</option>
                              <option value="bKash">bKash</option>
                              <option value="Nagad">Nagad</option>
                              <option value="Cash">Cash</option>
                            </select>
                            <button
                              type="button"
                              disabled={busyId === `sal-${p.id}`}
                              onClick={() => void handleDisburseSalary(p)}
                              className="rounded bg-emerald-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-emerald-500 disabled:opacity-50"
                            >
                              Disburse
                            </button>
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 4B: ENTERPRISE PAYROLL STUDIO & TAX RULES */}
      {tab === 'payroll-studio' && (
        <PayrollStudioSuite
          token={token}
          month={payrollMonth}
          onMonthChange={setPayrollMonth}
          onRunAutoPayroll={() => void handleRunAutoPayroll()}
          onNotify={onNotify}
        />
      )}

      {/* TAB 4C: COMPLIANCE & IMMUTABLE AUDIT TRAIL */}
      {tab === 'compliance' && (
        <ComplianceAuditSuite token={token} onNotify={onNotify} />
      )}

      {/* TAB 5: CASH BOOK & EMPLOYEE LEDGER */}
      {tab === 'cashbook' && (
        <div className="space-y-4">
          <form onSubmit={handleAddCashEntry} className="noc-card rounded-xl p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">Record Cash Book Entry (Cash In / Cash Out / Petty Cash)</h3>
            <div className="grid grid-cols-2 gap-2.5 md:grid-cols-6">
              <select
                value={cbType}
                onChange={(e) => setCbType(e.target.value as 'Cash In' | 'Cash Out')}
                className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs font-semibold text-white"
              >
                <option value="Cash In">Cash In (+)</option>
                <option value="Cash Out">Cash Out (-)</option>
              </select>
              <select
                value={cbCategory}
                onChange={(e) => setCbCategory(e.target.value as ErpCashBookEntry['category'])}
                className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs text-white"
              >
                <option value="Subscriber Collection">Subscriber Collection</option>
                <option value="Corporate / Mushak">Corporate / Mushak</option>
                <option value="Petty Cash / Expense">Petty Cash / Expense</option>
                <option value="Vendor / Upstream">Vendor / Upstream</option>
                <option value="Salary Payout">Salary Payout</option>
                <option value="Cash Advance">Cash Advance</option>
                <option value="Bank Transfer">Bank Transfer</option>
              </select>
              <select
                value={cbChannel}
                onChange={(e) => setCbChannel(e.target.value as ErpCashBookEntry['channel'])}
                className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs text-white"
              >
                <option value="Cash">Cash</option>
                <option value="bKash">bKash</option>
                <option value="Nagad">Nagad</option>
                <option value="Bank">Bank</option>
              </select>
              <input
                type="number"
                min={1}
                value={cbAmount}
                onChange={(e) => setCbAmount(e.target.value)}
                placeholder="Amount BDT *"
                className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 font-mono text-xs text-white"
              />
              <input
                type="text"
                value={cbRef}
                onChange={(e) => setCbRef(e.target.value)}
                placeholder="Voucher / Ref No"
                className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 font-mono text-xs text-white"
              />
              <button
                type="submit"
                disabled={busyId === 'cash-entry'}
                className={`rounded-lg px-3 py-2 text-xs font-bold text-white disabled:opacity-50 ${
                  cbType === 'Cash In' ? 'bg-emerald-600 hover:bg-emerald-500' : 'bg-rose-600 hover:bg-rose-500'
                }`}
              >
                Post {cbType}
              </button>
            </div>
            <input
              type="text"
              value={cbParticulars}
              onChange={(e) => setCbParticulars(e.target.value)}
              placeholder="Particulars / description (e.g. Daily cash deposit, office rent, diesel voucher)..."
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-white"
            />
          </form>

          <div className="noc-card rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="text-sm font-bold text-white">Central Cash Book ({filteredCashBook.length})</h3>
              <input
                type="text"
                value={cbSearch}
                onChange={(e) => setCbSearch(e.target.value)}
                placeholder="Search ref, particulars, channel..."
                className="w-60 rounded-lg border border-slate-700 bg-[#080d18] px-3 py-1.5 text-xs text-white"
              />
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-left text-xs">
                <thead className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                  <tr>
                    <th className="py-2 pr-3">Date / Ref</th>
                    <th className="py-2 pr-3">Category / Channel</th>
                    <th className="py-2 pr-3">Particulars</th>
                    <th className="py-2 pr-3 text-right">Cash In</th>
                    <th className="py-2 pr-3 text-right">Cash Out</th>
                    <th className="py-2 text-right">Balance</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {filteredCashBook.map((c) => (
                    <tr key={c.id} className="hover:bg-slate-900/40">
                      <td className="py-2.5 pr-3 font-mono text-[11px]">
                        <div className="text-slate-200">{c.refNo}</div>
                        <div className="text-slate-500">{c.date}</div>
                      </td>
                      <td className="py-2.5 pr-3">
                        <div className="text-slate-200">{c.category}</div>
                        <div className="font-mono text-[10px] text-cyan-300">{c.channel}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-slate-300">
                        {c.particulars}
                        <div className="text-[10px] text-slate-500">By: {c.recordedBy}</div>
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold text-emerald-400">
                        {c.type === 'Cash In' ? fmtBdt(c.amountBdt) : '—'}
                      </td>
                      <td className="py-2.5 pr-3 text-right font-mono font-semibold text-rose-400">
                        {c.type === 'Cash Out' ? fmtBdt(c.amountBdt) : '—'}
                      </td>
                      <td className="py-2.5 text-right font-mono font-bold text-white">
                        {fmtBdt(c.runningBalanceBdt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          <div className="noc-card rounded-xl p-5 space-y-3">
            <h3 className="flex items-center gap-2 text-sm font-bold text-white">
              <FileSpreadsheet className="h-4 w-4 text-cyan-400" />
              Employee-Wise Advance &amp; Settlement Ledger ({ledgerEntries.length})
            </h3>
            <div className="max-h-64 overflow-y-auto space-y-1.5">
              {ledgerEntries.map((l) => (
                <div
                  key={l.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2 text-xs"
                >
                  <div>
                    <span className="font-mono text-[10px] text-cyan-300">{l.refNo}</span> ·{' '}
                    <strong className="text-white">{l.employeeName}</strong>{' '}
                    <span className="text-slate-400">({l.category})</span>
                    <div className="text-[11px] text-slate-400">{l.particulars}</div>
                  </div>
                  <div className="font-mono text-right">
                    {l.debitBdt > 0 && <span className="text-amber-300">Dr {fmtBdt(l.debitBdt)} </span>}
                    {l.creditBdt > 0 && <span className="text-emerald-300">Cr {fmtBdt(l.creditBdt)} </span>}
                    <div className="text-[10px] text-slate-500">Bal: {fmtBdt(l.runningBalanceBdt)}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* NEW REQUISITION MODAL */}
      {showNewReqModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSubmitRequisition}
            className="w-full max-w-lg space-y-3.5 rounded-2xl border border-slate-700 bg-[#0d1526] p-5 text-slate-100 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white">Submit New Requisition</h3>
                <p className="font-mono text-[10px] text-amber-300">
                  Sequential Chain: 1. System → 2. Admin → 3. Account → 4. Head
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowNewReqModal(false)}
                className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="text-xs text-slate-300">
                Requisition Type
                <select
                  value={reqType}
                  onChange={(e) => setReqType(e.target.value as ErpVoucherType)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs text-white"
                >
                  <option value="Bill Entry">Bill Entry</option>
                  <option value="General Requisition">General Requisition</option>
                  <option value="Cash Requisition">Cash Requisition</option>
                  <option value="Salary Requisition">Salary Requisition</option>
                  <option value="Conveyance Bill">Conveyance Bill</option>
                </select>
              </label>
              <label className="text-xs text-slate-300">
                Requested Amount (BDT) *
                <input
                  type="number"
                  min={1}
                  required
                  value={reqAmount}
                  onChange={(e) => setReqAmount(e.target.value)}
                  placeholder="5000"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 font-mono text-xs text-white"
                />
              </label>
            </div>

            <label className="block text-xs text-slate-300">
              Employee / Beneficiary
              <select
                value={reqEmployeeId}
                onChange={(e) => setReqEmployeeId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs text-white"
              >
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.employeeCode} — {emp.fullName} ({emp.department})
                  </option>
                ))}
              </select>
            </label>

            <label className="block text-xs text-slate-300">
              Title *
              <input
                type="text"
                required
                value={reqTitle}
                onChange={(e) => setReqTitle(e.target.value)}
                placeholder="e.g. Monthly office rent, fiber diesel advance, staff salary advance"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-white"
              />
            </label>

            <label className="block text-xs text-slate-300">
              Description / Justification
              <textarea
                rows={2}
                value={reqDesc}
                onChange={(e) => setReqDesc(e.target.value)}
                placeholder="Include invoice #, POP zone, or payroll month..."
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-white"
              />
            </label>

            <label className="block text-xs text-slate-300">
              Voucher / Receipt Reference
              <input
                type="text"
                value={reqRef}
                onChange={(e) => setReqRef(e.target.value)}
                placeholder="VCH-2026-101.pdf"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-white"
              />
            </label>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowNewReqModal(false)}
                className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busyId === 'new-req'}
                className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50"
              >
                <Send className="h-3.5 w-3.5" />
                <span>Submit to System → Admin → Account → Head</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

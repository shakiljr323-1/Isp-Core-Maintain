import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Banknote,
  Briefcase,
  Calculator,
  CheckCircle2,
  ClipboardList,
  Download,
  FileSpreadsheet,
  GitBranch,
  Landmark,
  RefreshCw,
  ShieldCheck,
  UserPlus,
  Users,
} from 'lucide-react';
import {
  HrmsAccountantDashboardPayload,
  HrmsAdminDashboardPayload,
  hrmsEnterpriseApi,
} from '../../api/client';
import { BarSeriesChart, DistributionDonutChart, TrendLineChart } from './HrmsCharts';

function fmtMoney(n: number, sym = '৳'): string {
  return `${sym}${Math.round(n || 0).toLocaleString('en-BD')}`;
}

export const AdminHrCommandCenter: React.FC<{
  token: string;
  onQuickNavigate?: (tab: 'directory' | 'org-chart' | 'payroll' | 'compliance' | 'roster') => void;
  onNotify?: (msg: string) => void;
}> = ({ token, onQuickNavigate, onNotify }) => {
  const [data, setData] = useState<HrmsAdminDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await hrmsEnterpriseApi.getAdminDashboard(token);
      setData(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load HR Command Center.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void load();
  }, [load]);

  function exportSummaryCsv() {
    if (!data) return;
    const lines = [
      'Month,Headcount,Attrition,Attendance Rate %,Leave Days,Gross Payroll',
      ...data.history.map(
        (h) => `${h.month},${h.headcount},${h.attritionCount},${h.attendanceRatePct},${h.leaveDaysCount},${h.grossBdt}`
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hr-command-report-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('Exported HR workforce & attendance summary CSV.');
  }

  if (loading && !data) {
    return (
      <div className="noc-card rounded-xl p-6 text-xs text-slate-400">
        Loading Admin HR Command Center…
      </div>
    );
  }
  if (error || !data) {
    return (
      <div className="noc-card rounded-xl p-5 text-xs text-rose-300 flex items-center justify-between gap-3">
        <span>{error || 'HR metrics unavailable.'}</span>
        <button
          type="button"
          onClick={() => void load()}
          className="rounded-lg border border-slate-700 px-3 py-1.5 text-slate-200 hover:bg-slate-800"
        >
          Retry
        </button>
      </div>
    );
  }

  const { kpis, history, openPositions, expiringDocs, departmentBreakdown } = data;
  const labels = history.map((h) => h.label);

  return (
    <div className="space-y-4">
      <div className="noc-card rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white">Admin HR Command Center</h3>
          <p className="text-xs text-slate-400">
            Live workforce telemetry, attendance trends, open hiring requisitions, and policy compliance.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => onQuickNavigate?.('directory')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/40 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/30"
          >
            <UserPlus className="h-3.5 w-3.5" />
            Add Employee
          </button>
          <button
            type="button"
            onClick={() => onQuickNavigate?.('payroll')}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/40 px-3 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/25"
          >
            <Calculator className="h-3.5 w-3.5" />
            Run Payroll
          </button>
          <button
            type="button"
            onClick={() => onQuickNavigate?.('org-chart')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070c17] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-400/40"
          >
            <GitBranch className="h-3.5 w-3.5" />
            Org Chart
          </button>
          <button
            type="button"
            onClick={exportSummaryCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#070c17] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400/40"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Export Report
          </button>
          <button
            type="button"
            onClick={() => void load()}
            className="rounded-lg border border-slate-700 p-1.5 text-slate-300 hover:text-white"
            title="Refresh metrics"
          >
            <RefreshCw className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* 5 Executive HR KPI Cards */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Total Workforce</span>
            <Users className="h-3.5 w-3.5 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">{kpis.totalWorkforce}</div>
          <div className="mt-1 text-[11px] text-slate-400">{departmentBreakdown.length} active departments</div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Present Today</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-300 tabular-nums">{kpis.presentToday}</div>
          <div className="mt-1 text-[11px] text-slate-400">
            {kpis.totalWorkforce > 0 ? Math.round((kpis.presentToday / kpis.totalWorkforce) * 100) : 0}% attendance · {kpis.exceptionsCount} flagged
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Pending Approvals</span>
            <ClipboardList className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-300 tabular-nums">{kpis.pendingApprovals}</div>
          <div className="mt-1 text-[11px] text-slate-400">
            {kpis.pendingBreakdown.leaves} leave · {kpis.pendingBreakdown.swaps} swap · {kpis.pendingBreakdown.cbas} CBAS
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Open Positions</span>
            <Briefcase className="h-3.5 w-3.5 text-violet-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">{kpis.openPositions}</div>
          <div className="mt-1 text-[11px] text-slate-400">{openPositions.length} active requisitions</div>
        </div>
        <div className="noc-card rounded-xl p-4 col-span-2 lg:col-span-1">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Policy Compliance</span>
            <ShieldCheck className="h-3.5 w-3.5 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-cyan-300 tabular-nums">{kpis.policyCompliancePct}%</div>
          <div className="mt-1 text-[11px] text-slate-400">{kpis.expiringDocsCount} docs expiring ≤30d</div>
        </div>
      </div>

      {/* Charts */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="noc-card rounded-xl p-5 space-y-3">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Attendance Rate &amp; Leave Trends (6M)
            </h4>
            <p className="text-[11px] text-slate-400">Monthly attendance reliability vs leave utilization days</p>
          </div>
          <TrendLineChart
            labels={labels}
            series={[
              { label: 'Attendance %', data: history.map((h) => h.attendanceRatePct), color: '#22d3ee', fill: true },
              { label: 'Leave Days', data: history.map((h) => h.leaveDaysCount), color: '#f59e0b' },
            ]}
          />
        </div>
        <div className="noc-card rounded-xl p-5 space-y-3">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              Headcount Growth &amp; Attrition (6M)
            </h4>
            <p className="text-[11px] text-slate-400">Active staff count against monthly exits</p>
          </div>
          <BarSeriesChart
            labels={labels}
            series={[
              { label: 'Headcount', data: history.map((h) => h.headcount), color: '#34d399' },
              { label: 'Attrition', data: history.map((h) => h.attritionCount), color: '#fb7185' },
            ]}
          />
        </div>
      </div>

      {/* Hiring & Expiring Documents Row */}
      <div className="grid gap-4 lg:grid-cols-2">
        <div className="noc-card rounded-xl p-5 space-y-2.5">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">Open Positions</h4>
          <div className="divide-y divide-slate-800/70">
            {openPositions.map((p) => (
              <div key={p.id} className="flex items-center justify-between py-2 text-xs">
                <div>
                  <div className="font-semibold text-white">{p.title}</div>
                  <div className="text-[11px] text-slate-400">
                    {p.department} · {p.branchName}
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="font-bold text-cyan-300">{p.openings} seat{p.openings > 1 ? 's' : ''}</div>
                  <div className={`text-[10px] ${p.priority === 'Urgent' ? 'text-rose-300' : 'text-slate-400'}`}>
                    {p.priority}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
        <div className="noc-card rounded-xl p-5 space-y-2.5">
          <div className="flex items-center justify-between">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">Document Expiry Alerts (≤30d)</h4>
            <AlertTriangle className="h-3.5 w-3.5 text-amber-400" />
          </div>
          {expiringDocs.length === 0 ? (
            <p className="text-xs text-slate-400">All employee vault documents are valid beyond 30 days.</p>
          ) : (
            <div className="divide-y divide-slate-800/70">
              {expiringDocs.map((d) => (
                <div key={d.id} className="flex items-center justify-between py-2 text-xs">
                  <div>
                    <div className="font-semibold text-white">{d.title}</div>
                    <div className="text-[11px] text-slate-400">{d.category} · {d.fileName}</div>
                  </div>
                  <div className="font-mono text-[11px] font-bold text-amber-300 tabular-nums">
                    Exp {d.expiresAt}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

export const AccountantPayrollControlView: React.FC<{
  token: string;
  month: string;
  onTriggerPayrollRun?: () => void;
  onOpenPayrollStudio?: () => void;
  onNotify?: (msg: string) => void;
}> = ({ token, month, onTriggerPayrollRun, onOpenPayrollStudio, onNotify }) => {
  const [data, setData] = useState<HrmsAccountantDashboardPayload | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await hrmsEnterpriseApi.getAccountantDashboard(token);
      setData(res);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to load payroll control metrics.');
    } finally {
      setLoading(false);
    }
  }, [token, onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  async function handleBankExport() {
    try {
      await hrmsEnterpriseApi.downloadBankExportCsv(token, month);
      onNotify?.(`Downloaded bank transfer sheet (${month}).`);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Bank export failed.');
    }
  }

  if (loading && !data) {
    return (
      <div className="noc-card rounded-xl p-5 text-xs text-slate-400">
        Loading Accountant Financial &amp; Payroll Control metrics…
      </div>
    );
  }
  if (!data) return null;

  const { kpis, history, costDistribution, currencySymbol } = data;

  return (
    <div className="space-y-4">
      <div className="noc-card rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white">Accountant Payroll &amp; Statutory Control</h3>
          <p className="text-xs text-slate-400">
            6-month payroll trajectory, tax/PF withholdings, active loans, and direct bank transfer triggers.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onTriggerPayrollRun && (
            <button
              type="button"
              onClick={onTriggerPayrollRun}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/20 border border-emerald-400/40 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/30"
            >
              <Calculator className="h-3.5 w-3.5" />
              Run Payroll ({month})
            </button>
          )}
          <button
            type="button"
            onClick={() => void handleBankExport()}
            className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
          >
            <Download className="h-3.5 w-3.5" />
            Bank Transfer CSV
          </button>
          {onOpenPayrollStudio && (
            <button
              type="button"
              onClick={onOpenPayrollStudio}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200 hover:bg-amber-500/25"
            >
              <Banknote className="h-3.5 w-3.5" />
              Open Payroll Studio
            </button>
          )}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Gross Payroll MTD</span>
            <Landmark className="h-3.5 w-3.5 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
            {fmtMoney(kpis.grossPayrollMtd, currencySymbol)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Includes base, allowance &amp; OT</div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Net Disbursed</span>
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-300 tabular-nums">
            {fmtMoney(kpis.netDisbursed, currencySymbol)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Confirmed paid to staff</div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Tax / Statutory Ded.</span>
            <ShieldCheck className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-300 tabular-nums">
            {fmtMoney(kpis.statutoryDeducted, currencySymbol)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            TDS {fmtMoney(kpis.taxDeducted, currencySymbol)} · PF {fmtMoney(kpis.pfDeducted, currencySymbol)}
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Pending Settlements</span>
            <Banknote className="h-3.5 w-3.5 text-violet-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-white tabular-nums">
            {fmtMoney(kpis.pendingSettlementsBdt, currencySymbol)}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            {kpis.pendingSettlementsCount} F&amp;F · Loans {fmtMoney(kpis.activeLoansBalanceBdt, currencySymbol)}
          </div>
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="noc-card rounded-xl p-5 lg:col-span-2 space-y-3">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">
              6-Month Payroll Cost Trajectory
            </h4>
            <p className="text-[11px] text-slate-400">Gross obligation vs net disbursed &amp; statutory deductions</p>
          </div>
          <TrendLineChart
            labels={history.map((h) => h.label)}
            series={[
              { label: 'Gross Cost', data: history.map((h) => h.grossBdt), color: '#22d3ee', fill: true },
              { label: 'Net Disbursed', data: history.map((h) => h.netDisbursedBdt), color: '#34d399' },
              { label: 'TDS + PF', data: history.map((h) => h.taxDeductedBdt + h.pfDeductedBdt), color: '#f59e0b' },
            ]}
          />
        </div>
        <div className="noc-card rounded-xl p-5 space-y-3">
          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">Cost Distribution</h4>
            <p className="text-[11px] text-slate-400">Current cycle breakdown</p>
          </div>
          <DistributionDonutChart
            labels={costDistribution.map((c) => c.label)}
            values={costDistribution.map((c) => c.amountBdt)}
          />
        </div>
      </div>
    </div>
  );
};

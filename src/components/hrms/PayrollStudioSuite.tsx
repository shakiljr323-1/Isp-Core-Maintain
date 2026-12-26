import React, { useCallback, useEffect, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import * as XLSX from 'xlsx';
import {
  AlertTriangle,
  Banknote,
  Calculator,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  FileText,
  Lock,
  Plus,
  Settings2,
} from 'lucide-react';
import { HrmsPayrollStudioPayload, hrmsEnterpriseApi } from '../../api/client';

type StudioTab = 'pre-run' | 'revisions' | 'loans' | 'fnf' | 'tax';

function fmtCur(n: number, sym = '৳'): string {
  return `${sym}${Math.round(n || 0).toLocaleString('en-BD')}`;
}

export const PayrollStudioSuite: React.FC<{
  token: string;
  month: string;
  onMonthChange?: (m: string) => void;
  onRunAutoPayroll?: () => void;
  onNotify?: (msg: string) => void;
}> = ({ token, month, onMonthChange, onRunAutoPayroll, onNotify }) => {
  const [tab, setTab] = useState<StudioTab>('pre-run');
  const [data, setData] = useState<HrmsPayrollStudioPayload | null>(null);
  const [busy, setBusy] = useState(false);

  // Forms
  const [revEmpId, setRevEmpId] = useState('');
  const [revNewBase, setRevNewBase] = useState('');
  const [revReason, setRevReason] = useState('Annual performance revision');

  const [loanEmpId, setLoanEmpId] = useState('');
  const [loanKind, setLoanKind] = useState<'Salary Advance' | 'Festival Loan' | 'Emergency Loan' | 'Arrear Adjustment'>('Salary Advance');
  const [loanAmount, setLoanAmount] = useState('10000');
  const [loanInst, setLoanInst] = useState('2500');
  const [loanRemarks, setLoanRemarks] = useState('');

  const [fnfEmpId, setFnfEmpId] = useState('');
  const [fnfDate, setFnfDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [fnfUnpaidDays, setFnfUnpaidDays] = useState('12');
  const [fnfShortfall, setFnfShortfall] = useState('0');

  const [pfEmpPct, setPfEmpPct] = useState('5');
  const [pfOrgPct, setPfOrgPct] = useState('5');
  const [stampFee, setStampFee] = useState('10');
  const [profTax, setProfTax] = useState('0');
  const [countryProfile, setCountryProfile] = useState<'Bangladesh' | 'Global Standard' | 'India' | 'UAE (Tax-Free)'>('Bangladesh');

  const load = useCallback(async () => {
    try {
      const res = await hrmsEnterpriseApi.getPayrollStudio(token, month);
      setData(res);
      setCountryProfile(res.taxConfig.countryProfile);
      setPfEmpPct(String(res.taxConfig.pfEmployeePct));
      setPfOrgPct(String(res.taxConfig.pfEmployerPct));
      setStampFee(String(res.taxConfig.stampFeeBdt));
      setProfTax(String(res.taxConfig.professionalTaxBdt));
      const firstId = res.statutoryPreview[0]?.employeeId || '';
      setRevEmpId((p) => p || firstId);
      setLoanEmpId((p) => p || firstId);
      setFnfEmpId((p) => p || firstId);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Unable to load Payroll Studio.');
    }
  }, [token, month, onNotify]);

  useEffect(() => {
    void load();
  }, [load]);

  function generateBatchPdfPayslips() {
    if (!data) return;
    const doc = new jsPDF({ unit: 'pt', format: 'a4' });
    const brand = data.whiteLabel?.appName || 'FiberCore ISP ERP';
    const sym = data.taxConfig.currencyCode === 'BDT' ? 'BDT ' : `${data.taxConfig.currencySymbol}`;

    data.statutoryPreview.forEach((emp, index) => {
      if (index > 0) doc.addPage();
      doc.setFillColor(13, 20, 36);
      doc.rect(0, 0, 595, 76, 'F');
      doc.setTextColor(255, 255, 255);
      doc.setFontSize(16);
      doc.text(brand, 40, 36);
      doc.setFontSize(10);
      doc.setTextColor(148, 163, 184);
      doc.text(`Official Branded Payslip · Cycle ${data.month}`, 40, 54);
      doc.setTextColor(34, 211, 238);
      doc.text(emp.employeeCode, 500, 42);

      doc.setTextColor(15, 23, 42);
      doc.setFontSize(11);
      doc.text(`Employee: ${emp.fullName}`, 40, 106);
      doc.text(`Department: ${emp.department}`, 40, 124);
      doc.text(`Branch: ${emp.branchName}`, 40, 142);
      doc.text(`Bank: ${emp.bankName} (${emp.bankAccountNo || 'N/A'})`, 320, 106);
      doc.text(`Salaryable Days: ${emp.salaryableDays} / ${emp.daysInMonth}`, 320, 124);
      doc.text(`Status: ${emp.payrollStatus}`, 320, 142);

      autoTable(doc, {
        startY: 165,
        head: [['Earnings Component', 'Amount', 'Deductions Component', 'Amount']],
        body: [
          ['Base Salary', `${sym}${emp.baseSalaryBdt.toLocaleString()}`, 'Attendance Deduction', `${sym}${emp.attendanceDeductionBdt.toLocaleString()}`],
          ['Field Allowances', `${sym}${emp.allowanceBdt.toLocaleString()}`, 'Income Tax / TDS', `${sym}${emp.monthlyTaxBdt.toLocaleString()}`],
          ['Overtime Payout', `${sym}${emp.overtimeBdt.toLocaleString()}`, 'Provident Fund (Emp)', `${sym}${emp.monthlyPfEmployeeBdt.toLocaleString()}`],
          ['', '', 'Stamp / Prof. Tax', `${sym}${(emp.stampFeeBdt + emp.professionalTaxBdt).toLocaleString()}`],
          ['', '', 'Loan / Advance Recovery', `${sym}${emp.loanDeductionBdt.toLocaleString()}`],
        ],
        headStyles: { fillColor: [15, 23, 42] },
      });

      const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || 320;
      doc.setFontSize(13);
      doc.setTextColor(5, 150, 105);
      doc.text(`NET TAKE-HOME PAYABLE: ${sym}${emp.netTakeHomeBdt.toLocaleString()}`, 40, finalY + 34);
      doc.setFontSize(8);
      doc.setTextColor(100, 116, 139);
      doc.text(`Generated by ${brand} HRMS Payroll Studio · ${new Date().toLocaleString()}`, 40, finalY + 58);
    });

    doc.save(`payslips-batch-${data.month}.pdf`);
    onNotify?.(`Generated branded PDF batch payslips for ${data.statutoryPreview.length} employees.`);
  }

  function exportBankExcel() {
    if (!data) return;
    const rows = data.statutoryPreview.map((e) => ({
      'Employee Code': e.employeeCode,
      'Employee Name': e.fullName,
      Bank: e.bankName,
      'Account No': e.bankAccountNo,
      Routing: e.bankRoutingNo,
      MFS: e.mfsWallet,
      'Base Salary': e.baseSalaryBdt,
      Allowance: e.allowanceBdt,
      Overtime: e.overtimeBdt,
      'Att. Deduction': e.attendanceDeductionBdt,
      'Tax / TDS': e.monthlyTaxBdt,
      'PF Employee': e.monthlyPfEmployeeBdt,
      'Loan Recovery': e.loanDeductionBdt,
      'Net Transfer': e.netTakeHomeBdt,
      Currency: data.taxConfig.currencyCode,
      Month: data.month,
    }));
    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'BankTransfer');
    XLSX.writeFile(wb, `bank-transfer-${data.month}.xlsx`);
    onNotify?.(`Exported bank transfer workbook (${data.month}.xlsx).`);
  }

  async function handleBankCsv() {
    try {
      await hrmsEnterpriseApi.downloadBankExportCsv(token, month);
      onNotify?.(`Downloaded bank transfer CSV (${month}).`);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'Bank CSV export failed.');
    }
  }

  async function handleLockAttendance() {
    if (!data) return;
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.setAttendanceLock(token, month, !data.preRun.attendanceLocked);
      onNotify?.(res.message);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateRevision(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.createSalaryRevision(token, {
        employeeId: revEmpId,
        newBaseBdt: Number(revNewBase),
        reason: revReason,
      });
      onNotify?.(res.message);
      setRevNewBase('');
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateLoan(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.createLoan(token, {
        employeeId: loanEmpId,
        kind: loanKind,
        principalBdt: Number(loanAmount),
        monthlyInstallmentBdt: Number(loanInst),
        remarks: loanRemarks,
      });
      onNotify?.(res.message);
      setLoanRemarks('');
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function handleSettleLoan(id: string) {
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.updateLoan(token, id, { status: 'Settled' });
      onNotify?.(res.message);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function handleCreateFnf(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.createFnfSettlement(token, {
        employeeId: fnfEmpId,
        lastWorkingDate: fnfDate,
        unpaidDays: Number(fnfUnpaidDays) || 0,
        noticeShortfallDays: Number(fnfShortfall) || 0,
      });
      onNotify?.(res.message);
      await load();
    } finally {
      setBusy(false);
    }
  }

  async function handleSaveTax(applyPreset = false) {
    setBusy(true);
    try {
      const res = await hrmsEnterpriseApi.saveTaxRules(token, {
        countryProfile,
        pfEmployeePct: Number(pfEmpPct),
        pfEmployerPct: Number(pfOrgPct),
        stampFeeBdt: Number(stampFee),
        professionalTaxBdt: Number(profTax),
        applyPreset,
      });
      onNotify?.(res.message);
      await load();
    } finally {
      setBusy(false);
    }
  }

  if (!data) {
    return <div className="noc-card rounded-xl p-5 text-xs text-slate-400">Loading Automated Payroll Studio…</div>;
  }

  const sym = data.taxConfig.currencySymbol || '৳';

  return (
    <div className="space-y-4">
      <div className="noc-card rounded-xl p-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-bold text-white">Enterprise Payroll Engine &amp; Payslip Studio</h3>
          <p className="text-xs text-slate-400">
            Pre-run gates, salary revisions, loans/advances, F&amp;F settlements, branded PDF batch payslips, bank CSV/Excel &amp; statutory tax slabs.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {onMonthChange && (
            <input
              type="month"
              value={month}
              onChange={(e) => onMonthChange(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#070c17] px-2.5 py-1.5 font-mono text-xs text-cyan-200"
            />
          )}
          <button
            type="button"
            onClick={generateBatchPdfPayslips}
            className="inline-flex items-center gap-1.5 rounded-lg bg-rose-500/15 border border-rose-400/40 px-3 py-1.5 text-xs font-bold text-rose-200 hover:bg-rose-500/25"
          >
            <FileText className="h-3.5 w-3.5" />
            Batch PDF Payslips
          </button>
          <button
            type="button"
            onClick={exportBankExcel}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500/15 border border-emerald-400/40 px-3 py-1.5 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Bank Excel
          </button>
          <button
            type="button"
            onClick={() => void handleBankCsv()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500/15 border border-cyan-400/40 px-3 py-1.5 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25"
          >
            <Download className="h-3.5 w-3.5" />
            Bank CSV
          </button>
        </div>
      </div>

      {/* Sub-Tabs */}
      <div className="flex flex-wrap gap-1.5">
        {([
          { k: 'pre-run', label: 'Pre-Run Validation & Net Sheet', icon: CheckCircle2 },
          { k: 'revisions', label: 'Salary Revisions', icon: Calculator },
          { k: 'loans', label: 'Loans & Advances', icon: Banknote },
          { k: 'fnf', label: 'F&F Settlement', icon: FileText },
          { k: 'tax', label: 'Tax & Statutory Rules', icon: Settings2 },
        ] as const).map((t) => {
          const Icon = t.icon;
          return (
            <button
              key={t.k}
              type="button"
              onClick={() => setTab(t.k)}
              className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold ${
                tab === t.k
                  ? 'border-cyan-400/60 bg-cyan-500/15 text-cyan-200'
                  : 'border-slate-800 bg-[#070c17] text-slate-400 hover:text-slate-200'
              }`}
            >
              <Icon className="h-3.5 w-3.5" />
              {t.label}
            </button>
          );
        })}
      </div>

      {tab === 'pre-run' && (
        <div className="space-y-4">
          <div className="noc-card rounded-xl p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                {data.preRun.readyToRun ? (
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                ) : (
                  <AlertTriangle className="h-4 w-4 text-amber-400" />
                )}
                <span className="text-xs font-bold text-white">
                  Pre-Run Checklist ({month}): {data.preRun.readyToRun ? 'Ready to Run' : 'Action Recommended'}
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleLockAttendance()}
                  className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#070c17] px-3 py-1.5 text-xs font-semibold text-slate-200"
                >
                  <Lock className="h-3 w-3" />
                  {data.preRun.attendanceLocked ? 'Unlock Attendance' : 'Lock Attendance'}
                </button>
                {onRunAutoPayroll && (
                  <button
                    type="button"
                    onClick={onRunAutoPayroll}
                    className="rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500"
                  >
                    Execute Auto-Payroll
                  </button>
                )}
              </div>
            </div>
            {(data.preRun.blockers.length > 0 || data.preRun.warnings.length > 0) && (
              <div className="space-y-1 text-xs">
                {data.preRun.blockers.map((b, i) => (
                  <div key={i} className="text-rose-300">• Blocker: {b}</div>
                ))}
                {data.preRun.warnings.map((w, i) => (
                  <div key={i} className="text-amber-300">• Warning: {w}</div>
                ))}
              </div>
            )}
          </div>

          <div className="noc-card rounded-xl p-5 overflow-x-auto">
            <table className="w-full min-w-[920px] text-left text-xs">
              <thead className="border-b border-slate-800 text-[10px] uppercase text-slate-400">
                <tr>
                  <th className="py-2 pr-3">Employee</th>
                  <th className="py-2 pr-3 text-right">Base</th>
                  <th className="py-2 pr-3 text-right">Allow+OT</th>
                  <th className="py-2 pr-3 text-right">Att. Ded</th>
                  <th className="py-2 pr-3 text-right">TDS / Tax</th>
                  <th className="py-2 pr-3 text-right">PF (Emp)</th>
                  <th className="py-2 pr-3 text-right">Loan Rec.</th>
                  <th className="py-2 text-right">Net Take-Home</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {data.statutoryPreview.map((r) => (
                  <tr key={r.employeeId}>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-white">{r.fullName}</div>
                      <div className="font-mono text-[10px] text-slate-400">{r.employeeCode} · {r.bankName}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-white">{fmtCur(r.baseSalaryBdt, sym)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-emerald-300">{fmtCur(r.allowanceBdt + r.overtimeBdt, sym)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-rose-300">-{fmtCur(r.attendanceDeductionBdt, sym)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-amber-300">-{fmtCur(r.monthlyTaxBdt, sym)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-amber-200">-{fmtCur(r.monthlyPfEmployeeBdt, sym)}</td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-orange-300">-{fmtCur(r.loanDeductionBdt, sym)}</td>
                    <td className="py-2.5 text-right font-mono font-bold tabular-nums text-cyan-300">{fmtCur(r.netTakeHomeBdt, sym)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'revisions' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <form onSubmit={(e) => void handleCreateRevision(e)} className="noc-card rounded-xl p-5 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">New Salary Revision</h4>
            <select value={revEmpId} onChange={(e) => setRevEmpId(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white">
              {data.statutoryPreview.map((e) => <option key={e.employeeId} value={e.employeeId}>{e.fullName} (Now {fmtCur(e.baseSalaryBdt, sym)})</option>)}
            </select>
            <input required type="number" min={1000} value={revNewBase} onChange={(e) => setRevNewBase(e.target.value)} placeholder="New Base Salary" className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white" />
            <input type="text" value={revReason} onChange={(e) => setRevReason(e.target.value)} placeholder="Reason for revision" className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white" />
            <button type="submit" disabled={busy} className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white">Apply Revision</button>
          </form>
          <div className="noc-card rounded-xl p-5 space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">Revision History</h4>
            {data.revisions.map((r) => (
              <div key={r.id} className="rounded-lg border border-slate-800 bg-[#070c17] p-3 text-xs">
                <div className="flex justify-between">
                  <span className="font-bold text-white">{r.employeeName}</span>
                  <span className="font-mono text-emerald-300">+{r.incrementPct}%</span>
                </div>
                <div className="font-mono text-[11px] text-cyan-300">
                  {fmtCur(r.previousBaseBdt, sym)} → {fmtCur(r.newBaseBdt, sym)} · {r.effectiveDate}
                </div>
                <div className="text-[10px] text-slate-400">{r.reason} · By {r.approvedBy}</div>
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'loans' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <form onSubmit={(e) => void handleCreateLoan(e)} className="noc-card rounded-xl p-5 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">Issue Loan / Advance / Arrear</h4>
            <select value={loanEmpId} onChange={(e) => setLoanEmpId(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white">
              {data.statutoryPreview.map((e) => <option key={e.employeeId} value={e.employeeId}>{e.fullName}</option>)}
            </select>
            <select value={loanKind} onChange={(e) => setLoanKind(e.target.value as typeof loanKind)} className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white">
              <option>Salary Advance</option><option>Festival Loan</option><option>Emergency Loan</option><option>Arrear Adjustment</option>
            </select>
            <div className="grid grid-cols-2 gap-2">
              <input type="number" value={loanAmount} onChange={(e) => setLoanAmount(e.target.value)} placeholder="Principal" className="rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white" />
              <input type="number" value={loanInst} onChange={(e) => setLoanInst(e.target.value)} placeholder="Monthly EMI" className="rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white" />
            </div>
            <input type="text" value={loanRemarks} onChange={(e) => setLoanRemarks(e.target.value)} placeholder="Remarks" className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white" />
            <button type="submit" disabled={busy} className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white"><Plus className="h-3.5 w-3.5" /> Record Loan</button>
          </form>
          <div className="noc-card rounded-xl p-5 space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">Active Loans &amp; Recoveries</h4>
            {data.loans.map((ln) => (
              <div key={ln.id} className="rounded-lg border border-slate-800 bg-[#070c17] p-3 text-xs space-y-1">
                <div className="flex justify-between">
                  <span className="font-bold text-white">{ln.employeeName} · {ln.kind}</span>
                  <span className="font-mono text-amber-300">Bal {fmtCur(ln.remainingBalanceBdt, sym)}</span>
                </div>
                <div className="text-[10px] text-slate-400">
                  Principal {fmtCur(ln.principalBdt, sym)} · EMI {fmtCur(ln.monthlyInstallmentBdt, sym)}/mo · {ln.status}
                </div>
                {ln.status === 'Active' && (
                  <button type="button" onClick={() => void handleSettleLoan(ln.id)} className="mt-1 rounded border border-emerald-500/40 px-2 py-0.5 text-[10px] font-bold text-emerald-300">
                    Mark Settled
                  </button>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      {tab === 'fnf' && (
        <div className="grid gap-4 lg:grid-cols-2">
          <form onSubmit={(e) => void handleCreateFnf(e)} className="noc-card rounded-xl p-5 space-y-3">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">Full &amp; Final (F&amp;F) Settlement Calculator</h4>
            <select value={fnfEmpId} onChange={(e) => setFnfEmpId(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white">
              {data.statutoryPreview.map((e) => <option key={e.employeeId} value={e.employeeId}>{e.fullName} ({e.employeeCode})</option>)}
            </select>
            <input type="date" value={fnfDate} onChange={(e) => setFnfDate(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white" />
            <div className="grid grid-cols-2 gap-2">
              <input type="number" min={0} value={fnfUnpaidDays} onChange={(e) => setFnfUnpaidDays(e.target.value)} placeholder="Unpaid Days" className="rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white" />
              <input type="number" min={0} value={fnfShortfall} onChange={(e) => setFnfShortfall(e.target.value)} placeholder="Notice Shortfall Days" className="rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 font-mono text-xs text-white" />
            </div>
            <button type="submit" disabled={busy} className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white">Calculate &amp; Save F&amp;F</button>
          </form>
          <div className="noc-card rounded-xl p-5 space-y-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">Saved F&amp;F Settlements</h4>
            {data.settlements.length === 0 ? (
              <p className="text-xs text-slate-400">No exit settlements calculated yet.</p>
            ) : (
              data.settlements.map((s) => (
                <div key={s.id} className="rounded-lg border border-slate-800 bg-[#070c17] p-3 text-xs space-y-1">
                  <div className="flex justify-between font-bold">
                    <span className="text-white">{s.employeeName} ({s.employeeCode})</span>
                    <span className="font-mono text-emerald-300">{fmtCur(s.netSettlementBdt, sym)}</span>
                  </div>
                  <div className="text-[10px] text-slate-400">
                    Unpaid {fmtCur(s.unpaidSalaryBdt, sym)} · Leave Enc. {fmtCur(s.leaveEncashmentBdt, sym)} · Gratuity {fmtCur(s.gratuityBdt, sym)} · PF {fmtCur(s.pfRefundBdt, sym)} · Recovery -{fmtCur(s.loanRecoveryBdt + s.noticeRecoveryBdt, sym)}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {tab === 'tax' && (
        <div className="noc-card rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-300">Configurable Tax &amp; Statutory Rules</h4>
            <div className="flex gap-2">
              <button type="button" disabled={busy} onClick={() => void handleSaveTax(true)} className="rounded-lg border border-amber-400/40 bg-amber-500/15 px-3 py-1.5 text-xs font-bold text-amber-200">
                Apply Country Preset
              </button>
              <button type="button" disabled={busy} onClick={() => void handleSaveTax(false)} className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white">
                Save Rules
              </button>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-5">
            <select value={countryProfile} onChange={(e) => setCountryProfile(e.target.value as typeof countryProfile)} className="rounded-lg border border-slate-700 bg-[#070c17] px-3 py-2 text-xs text-white sm:col-span-2">
              <option>Bangladesh</option>
              <option>Global Standard</option>
              <option>India</option>
              <option>UAE (Tax-Free)</option>
            </select>
            <div>
              <label className="block font-mono text-[10px] text-slate-400">PF Emp %</label>
              <input type="number" value={pfEmpPct} onChange={(e) => setPfEmpPct(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-2.5 py-1.5 font-mono text-xs text-white" />
            </div>
            <div>
              <label className="block font-mono text-[10px] text-slate-400">PF Employer %</label>
              <input type="number" value={pfOrgPct} onChange={(e) => setPfOrgPct(e.target.value)} className="w-full rounded-lg border border-slate-700 bg-[#070c17] px-2.5 py-1.5 font-mono text-xs text-white" />
            </div>
            <div>
              <label className="block font-mono text-[10px] text-slate-400">Stamp / Prof. Tax</label>
              <div className="flex gap-1">
                <input type="number" value={stampFee} onChange={(e) => setStampFee(e.target.value)} className="w-1/2 rounded-lg border border-slate-700 bg-[#070c17] px-2 py-1.5 font-mono text-xs text-white" />
                <input type="number" value={profTax} onChange={(e) => setProfTax(e.target.value)} className="w-1/2 rounded-lg border border-slate-700 bg-[#070c17] px-2 py-1.5 font-mono text-xs text-white" />
              </div>
            </div>
          </div>
          <div className="border-t border-slate-800 pt-3">
            <div className="mb-2 text-[11px] font-semibold text-slate-400">Active Tax Slabs ({data.taxConfig.currencyCode})</div>
            <div className="grid gap-2 sm:grid-cols-3">
              {data.taxConfig.slabs.map((sl) => (
                <div key={sl.id} className="rounded-lg border border-slate-800 bg-[#070c17] px-3 py-2 text-xs flex justify-between">
                  <span className="text-slate-200">{sl.label}</span>
                  <span className="font-mono font-bold text-cyan-300">{sl.ratePct}%</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

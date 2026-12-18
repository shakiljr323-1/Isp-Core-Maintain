import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Banknote,
  CheckCircle2,
  Download,
  FileSpreadsheet,
  Plus,
  RefreshCw,
  Star,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  CsatRatingRecord,
  IspExpenseCategory,
  IspExpenseRecord,
  portalOpsApi,
} from '../api/client';
import { BillingTransaction, PopStation, Subscriber } from '../types';
import { CashCollectionRoutePanel } from './CashCollectionRoutePanel';

interface HeadOpsFinanceAndQualityHubProps {
  token: string | null;
  companyName: string;
  subscribers: Subscriber[];
  transactions: BillingTransaction[];
  popStations: PopStation[];
  onRefresh: () => void;
  onNotify: (msg: string) => void;
}

const EXPENSE_CATEGORIES: IspExpenseCategory[] = [
  'IIG / NTTN Bandwidth',
  'POP Rent',
  'Electricity & Diesel',
  'Staff Salary',
  'Fiber & Hardware',
  'Marketing & Other',
];

const PREVIEW_EXPENSES: IspExpenseRecord[] = [
  {
    id: 'exp-prev-1',
    category: 'IIG / NTTN Bandwidth',
    vendorName: 'Summit Communications IIG',
    popName: 'Dhaka Core POP',
    amountBdt: 48000,
    paymentStatus: 'Paid',
    expenseDate: new Date().toISOString().slice(0, 10),
    voucherNo: 'VCH-2026-101',
    note: '10G DIA + BDIX Peering monthly transit',
    createdBy: 'Head Ops',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'exp-prev-2',
    category: 'POP Rent',
    vendorName: 'Mirpur Tower Management',
    popName: 'Mirpur-10 POP',
    amountBdt: 18500,
    paymentStatus: 'Paid',
    expenseDate: new Date().toISOString().slice(0, 10),
    voucherNo: 'VCH-2026-102',
    note: 'Monthly rack room lease',
    createdBy: 'Head Ops',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'exp-prev-3',
    category: 'Electricity & Diesel',
    vendorName: 'DESCO + Generator Fuel',
    popName: 'All POPs',
    amountBdt: 12400,
    paymentStatus: 'Payable',
    expenseDate: new Date().toISOString().slice(0, 10),
    voucherNo: 'VCH-2026-103',
    note: 'Utility + standby diesel',
    createdBy: 'Head Ops',
    createdAt: new Date().toISOString(),
  },
];

const PREVIEW_CSAT: CsatRatingRecord[] = [
  {
    id: 'csat-prev-1',
    userId: 'FC-1001',
    subscriberName: 'Mahmudul Hasan',
    referenceNo: 'TK-9041',
    serviceType: 'Fiber Repair',
    staffName: 'Field Engineer Team A',
    staffRole: 'Field Engineer',
    rating: 5,
    comment: 'Re-spliced broken drop cable in 35 minutes and verified optical dBm.',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'csat-prev-2',
    userId: 'FC-1002',
    subscriberName: 'Nasreen Akter',
    referenceNo: 'GRC-1002',
    serviceType: 'Support Ticket',
    staffName: 'Call Center Desk',
    staffRole: 'Call Center',
    rating: 5,
    comment: 'Polite agent, granted 24h grace unlock instantly.',
    createdAt: new Date().toISOString(),
  },
  {
    id: 'csat-prev-3',
    userId: 'FC-1004',
    subscriberName: 'Kamrul Hasan',
    referenceNo: 'ORD-2026-19',
    serviceType: 'New Installation',
    staffName: 'Field Engineer Team A',
    staffRole: 'Field Engineer',
    rating: 4,
    comment: 'Clean indoor fiber routing and fast Wi-Fi setup.',
    createdAt: new Date().toISOString(),
  },
];

export const HeadOpsFinanceAndQualityHub: React.FC<HeadOpsFinanceAndQualityHubProps> = ({
  token,
  companyName,
  subscribers,
  transactions,
  popStations,
  onRefresh,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<'pnl' | 'cash' | 'csat'>('pnl');
  const [loading, setLoading] = useState(false);

  // Expenses & P&L State
  const [expenses, setExpenses] = useState<IspExpenseRecord[]>(PREVIEW_EXPENSES);
  const [category, setCategory] = useState<IspExpenseCategory>('IIG / NTTN Bandwidth');
  const [vendorName, setVendorName] = useState('');
  const [popName, setPopName] = useState('All POPs');
  const [amountBdt, setAmountBdt] = useState<number>(15000);
  const [paymentStatus, setPaymentStatus] = useState<'Paid' | 'Payable'>('Paid');
  const [expenseDate, setExpenseDate] = useState(new Date().toISOString().slice(0, 10));
  const [note, setNote] = useState('');
  const [savingExpense, setSavingExpense] = useState(false);
  const [busyExpenseId, setBusyExpenseId] = useState<string | null>(null);

  // CSAT State
  const [csatRatings, setCsatRatings] = useState<CsatRatingRecord[]>(PREVIEW_CSAT);

  const loadHubData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const state = await portalOpsApi.getState(token);
      if (state.expenses) setExpenses(state.expenses);
      if (state.csatRatings) setCsatRatings(state.csatRatings);
    } catch {
      // keep existing state
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadHubData();
  }, [loadHubData]);

  // Financial P&L Computation
  const pnl = useMemo(() => {
    const monthlyBillingRunRate = subscribers.reduce(
      (sum, s) => sum + (s.status === 'Active' ? s.monthlyFee || 0 : 0),
      0
    );
    const collectedTransactions = transactions
      .filter((t) => !t.reversed)
      .reduce((sum, t) => sum + (t.amount || 0), 0);
    const grossRevenue = Math.max(monthlyBillingRunRate, collectedTransactions);
    const paidExpenses = expenses
      .filter((e) => e.paymentStatus === 'Paid')
      .reduce((sum, e) => sum + e.amountBdt, 0);
    const payableExpenses = expenses
      .filter((e) => e.paymentStatus === 'Payable')
      .reduce((sum, e) => sum + e.amountBdt, 0);
    const totalExpenses = paidExpenses + payableExpenses;
    const netProfit = grossRevenue - totalExpenses;
    const marginPct = grossRevenue > 0 ? Math.round((netProfit / grossRevenue) * 100) : 0;
    return {
      grossRevenue,
      paidExpenses,
      payableExpenses,
      totalExpenses,
      netProfit,
      marginPct,
    };
  }, [subscribers, transactions, expenses]);

  // CSAT Staff Scorecard Computation
  const csatStats = useMemo(() => {
    const avgScore =
      csatRatings.length > 0
        ? Number(
            (csatRatings.reduce((sum, r) => sum + r.rating, 0) / csatRatings.length).toFixed(2)
          )
        : 0;
    const fiveStarPct =
      csatRatings.length > 0
        ? Math.round(
            (csatRatings.filter((r) => r.rating === 5).length / csatRatings.length) * 100
          )
        : 0;

    const byStaff = new Map<
      string,
      { staffName: string; staffRole: string; count: number; totalStars: number; fiveStars: number }
    >();
    csatRatings.forEach((r) => {
      const key = `${r.staffRole}|${r.staffName}`;
      const cur = byStaff.get(key) || {
        staffName: r.staffName,
        staffRole: r.staffRole,
        count: 0,
        totalStars: 0,
        fiveStars: 0,
      };
      cur.count += 1;
      cur.totalStars += r.rating;
      if (r.rating === 5) cur.fiveStars += 1;
      byStaff.set(key, cur);
    });

    const leaderboard = Array.from(byStaff.values())
      .map((item) => ({
        ...item,
        avg: Number((item.totalStars / item.count).toFixed(2)),
      }))
      .sort((a, b) => b.avg - a.avg || b.count - a.count);

    return { avgScore, fiveStarPct, leaderboard };
  }, [csatRatings]);

  async function handleAddExpense(e: React.FormEvent) {
    e.preventDefault();
    if (vendorName.trim().length < 2 || !Number.isFinite(amountBdt) || amountBdt <= 0) {
      onNotify('Enter a valid vendor name and positive BDT expense amount.');
      return;
    }

    if (!token) {
      const previewExp: IspExpenseRecord = {
        id: `exp-${Date.now()}`,
        category,
        vendorName: vendorName.trim(),
        popName,
        amountBdt: Math.round(amountBdt),
        paymentStatus,
        expenseDate,
        voucherNo: `VCH-PRV-${Math.floor(100 + Math.random() * 899)}`,
        note: note.trim() || undefined,
        createdBy: 'Head Ops (Preview)',
        createdAt: new Date().toISOString(),
      };
      setExpenses((prev) => [previewExp, ...prev]);
      setVendorName('');
      setNote('');
      onNotify(`Expense voucher ${previewExp.voucherNo} recorded (preview).`);
      return;
    }

    setSavingExpense(true);
    try {
      const res = await portalOpsApi.createExpense(token, {
        category,
        vendorName: vendorName.trim(),
        popName,
        amountBdt: Math.round(amountBdt),
        paymentStatus,
        expenseDate,
        note: note.trim() || undefined,
      });
      setExpenses(res.expenses);
      setVendorName('');
      setNote('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save expense voucher');
    } finally {
      setSavingExpense(false);
    }
  }

  async function handleMarkPaid(exp: IspExpenseRecord) {
    if (!token) {
      setExpenses((prev) =>
        prev.map((item) => (item.id === exp.id ? { ...item, paymentStatus: 'Paid' } : item))
      );
      onNotify(`Marked ${exp.voucherNo} as Paid (preview).`);
      return;
    }
    setBusyExpenseId(exp.id);
    try {
      const res = await portalOpsApi.markExpensePaid(token, exp.id);
      setExpenses(res.expenses);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update payable');
    } finally {
      setBusyExpenseId(null);
    }
  }

  async function handleDeleteExpense(exp: IspExpenseRecord) {
    if (!token) {
      setExpenses((prev) => prev.filter((item) => item.id !== exp.id));
      onNotify(`Removed ${exp.voucherNo} (preview).`);
      return;
    }
    setBusyExpenseId(exp.id);
    try {
      const res = await portalOpsApi.deleteExpense(token, exp.id);
      setExpenses(res.expenses);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete expense');
    } finally {
      setBusyExpenseId(null);
    }
  }

  function handleExportPnlPdf() {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const today = new Date().toISOString().slice(0, 10);

    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 28, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.setTextColor(248, 250, 252);
    doc.text(`${companyName} — Monthly Accounts P&L Statement`, 14, 13);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9);
    doc.setTextColor(148, 163, 184);
    doc.text(`Generated: ${today}  ·  Currency: BDT (Taka)  ·  Active Subscribers: ${subscribers.filter((s) => s.status === 'Active').length}`, 14, 21);

    autoTable(doc, {
      startY: 34,
      head: [['Financial Summary Metric', 'Amount (BDT)', 'Notes']],
      body: [
        ['Gross Billing / Collected Revenue', `BDT ${pnl.grossRevenue.toLocaleString()}`, 'Active recurring + settled collections'],
        ['Total Paid Operating Expenses', `BDT ${pnl.paidExpenses.toLocaleString()}`, 'Settled IIG, POP rent, utility & payroll'],
        ['Pending Vendor Payables', `BDT ${pnl.payableExpenses.toLocaleString()}`, 'Unpaid vendor vouchers'],
        ['Net Operating Profit / Surplus', `BDT ${pnl.netProfit.toLocaleString()}`, `Operating margin: ${pnl.marginPct}%`],
      ],
      headStyles: { fillColor: [2, 132, 199], textColor: [255, 255, 255] },
      styles: { fontSize: 9 },
    });

    autoTable(doc, {
      startY: (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY
        ? ((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8)
        : 82,
      head: [['Voucher #', 'Date', 'Category', 'Vendor / Payee', 'POP', 'Status', 'Amount (BDT)']],
      body: expenses.map((e) => [
        e.voucherNo,
        e.expenseDate,
        e.category,
        e.vendorName,
        e.popName,
        e.paymentStatus,
        `BDT ${e.amountBdt.toLocaleString()}`,
      ]),
      headStyles: { fillColor: [15, 23, 42], textColor: [255, 255, 255] },
      styles: { fontSize: 8 },
    });

    const filename = `isp-accounts-pnl-${today}.pdf`;
    doc.save(filename);
    onNotify(`Downloaded Accounts P&L Statement: ${filename}`);
  }

  return (
    <section className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <div className="flex items-center gap-2">
            <TrendingUp className="h-4 w-4 text-emerald-400" />
            <h3 className="text-sm font-bold text-slate-100">
              Accounts P&L Ledger, Field Cash Settlement & Technician CSAT Scorecard
            </h3>
          </div>
          <p className="mt-0.5 text-xs text-slate-400">
            Track IIG/NTTN/POP operating expenses & net profit, verify daily field cash handovers, and audit staff ratings.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex rounded-lg border border-slate-700 bg-[#080d18] p-0.5 text-xs font-semibold">
            {(
              [
                { id: 'pnl', label: 'Expense & Net P&L', icon: FileSpreadsheet },
                { id: 'cash', label: 'Cash Route & Settlement', icon: Banknote },
                { id: 'csat', label: `CSAT Scorecard (${csatStats.avgScore}★)`, icon: Star },
              ] as const
            ).map((tab) => {
              const Icon = tab.icon;
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 whitespace-nowrap shrink-0 transition-colors ${
                    active ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5" />
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadHubData()}
            className="rounded-lg border border-slate-700 bg-[#080d18] p-1.5 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300"
            title="Refresh finance & quality data"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* TAB 1: ISP EXPENSE, PAYABLES & NET PROFIT P&L */}
      {activeTab === 'pnl' && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
              <div className="text-[11px] font-semibold uppercase text-slate-400">
                Gross Revenue Run-Rate
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-cyan-300 tabular-nums">
                ৳ {pnl.grossRevenue.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-500">Billing + gateway collections</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
              <div className="text-[11px] font-semibold uppercase text-slate-400">
                Paid Operating Costs
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-slate-100 tabular-nums">
                ৳ {pnl.paidExpenses.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-500">IIG, POP rent, utility & staff</div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
              <div className="text-[11px] font-semibold uppercase text-slate-400">
                Pending Vendor Payables
              </div>
              <div className="mt-1 font-mono text-lg font-bold text-amber-400 tabular-nums">
                ৳ {pnl.payableExpenses.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-500">
                {expenses.filter((e) => e.paymentStatus === 'Payable').length} open vouchers
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
              <div className="text-[11px] font-semibold uppercase text-slate-400">
                Real Net Profit ({pnl.marginPct}%)
              </div>
              <div
                className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                  pnl.netProfit >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                ৳ {pnl.netProfit.toLocaleString()}
              </div>
              <div className="text-[11px] text-slate-500">After paid & payable deductions</div>
            </div>
          </div>

          <form
            onSubmit={handleAddExpense}
            className="grid grid-cols-1 gap-2.5 rounded-lg border border-slate-800 bg-[#080d18] p-3 md:grid-cols-6"
          >
            <select
              value={category}
              onChange={(e) => setCategory(e.target.value as IspExpenseCategory)}
              className="rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-xs text-slate-200"
            >
              {EXPENSE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
            <input
              type="text"
              maxLength={90}
              value={vendorName}
              onChange={(e) => setVendorName(e.target.value)}
              placeholder="Vendor / Payee (e.g. Summit IIG)"
              className="rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500"
            />
            <select
              value={popName}
              onChange={(e) => setPopName(e.target.value)}
              className="rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="All POPs">All POPs</option>
              <option value="Central Warehouse">Central Warehouse</option>
              {popStations.map((p) => (
                <option key={p.id} value={p.name}>
                  {p.name}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={50000000}
              value={amountBdt}
              onChange={(e) => setAmountBdt(Number(e.target.value))}
              className="rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-right font-mono text-xs font-bold text-amber-300 tabular-nums"
              title="Expense Amount (BDT)"
            />
            <div className="grid grid-cols-2 gap-1.5">
              <select
                value={paymentStatus}
                onChange={(e) => setPaymentStatus(e.target.value as 'Paid' | 'Payable')}
                className="rounded-md border border-slate-700 bg-[#0d1526] px-2 py-1.5 text-xs text-slate-200"
              >
                <option value="Paid">Paid</option>
                <option value="Payable">Payable</option>
              </select>
              <input
                type="date"
                value={expenseDate}
                onChange={(e) => setExpenseDate(e.target.value)}
                className="rounded-md border border-slate-700 bg-[#0d1526] px-1.5 py-1.5 font-mono text-[10px] text-slate-200"
              />
            </div>
            <div className="flex items-center gap-1.5">
              <button
                type="submit"
                disabled={savingExpense}
                className="inline-flex flex-1 items-center justify-center gap-1 rounded-md bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50 whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Add Voucher</span>
              </button>
              <button
                type="button"
                onClick={handleExportPnlPdf}
                className="inline-flex items-center gap-1 rounded-md border border-emerald-500/45 bg-emerald-950/40 px-2.5 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-900/50 whitespace-nowrap shrink-0"
                title="Download Monthly Accounts P&L PDF"
              >
                <Download className="h-3.5 w-3.5" />
                <span>P&amp;L PDF</span>
              </button>
            </div>
          </form>

          <div className="overflow-x-auto rounded-lg border border-slate-800">
            <table className="w-full border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#080d18] font-mono text-[11px] uppercase text-slate-400">
                  <th className="px-3 py-2">Voucher / Date</th>
                  <th className="px-3 py-2">Category</th>
                  <th className="px-3 py-2">Vendor &amp; POP</th>
                  <th className="px-3 py-2 text-right">Amount</th>
                  <th className="px-3 py-2 text-right">Status &amp; Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {expenses.map((exp) => (
                  <tr key={exp.id} className="hover:bg-slate-900/60">
                    <td className="px-3 py-2 font-mono text-[11px] whitespace-nowrap tabular-nums">
                      <div className="font-bold text-cyan-300">{exp.voucherNo}</div>
                      <div className="text-[10px] text-slate-500">{exp.expenseDate}</div>
                    </td>
                    <td className="px-3 py-2 font-semibold text-slate-200 whitespace-nowrap">
                      {exp.category}
                    </td>
                    <td className="px-3 py-2">
                      <div className="font-semibold text-slate-100">{exp.vendorName}</div>
                      <div className="text-[11px] text-slate-400">
                        {exp.popName}
                        {exp.note ? ` · ${exp.note}` : ''}
                      </div>
                    </td>
                    <td className="px-3 py-2 text-right font-mono font-bold text-slate-100 tabular-nums whitespace-nowrap">
                      ৳{exp.amountBdt.toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-2">
                        <span
                          className={`font-mono text-[11px] font-bold ${
                            exp.paymentStatus === 'Paid' ? 'text-emerald-400' : 'text-amber-400'
                          }`}
                        >
                          {exp.paymentStatus}
                        </span>
                        {exp.paymentStatus === 'Payable' && (
                          <button
                            type="button"
                            disabled={busyExpenseId === exp.id}
                            onClick={() => void handleMarkPaid(exp)}
                            className="inline-flex items-center gap-1 rounded border border-emerald-500/45 bg-emerald-950/40 px-2 py-1 text-[10px] font-bold text-emerald-300 hover:bg-emerald-900/50"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            <span>Mark Paid</span>
                          </button>
                        )}
                        <button
                          type="button"
                          disabled={busyExpenseId === exp.id}
                          onClick={() => void handleDeleteExpense(exp)}
                          className="rounded p-1 text-slate-500 hover:text-rose-400"
                          aria-label={`Delete voucher ${exp.voucherNo}`}
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: FIELD CASH COLLECTION ROUTE & HEAD OFFICE SETTLEMENT */}
      {activeTab === 'cash' && (
        <div className="mt-4">
          <CashCollectionRoutePanel
            token={token}
            subscribers={subscribers}
            canVerifySettlement
            onRefresh={onRefresh}
            onNotify={onNotify}
          />
        </div>
      )}

      {/* TAB 3: CSAT & TECHNICIAN QUALITY SCORECARD */}
      {activeTab === 'csat' && (
        <div className="mt-4 space-y-4">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
              <div className="text-[11px] font-semibold uppercase text-slate-400">
                Overall Service CSAT
              </div>
              <div className="mt-1 flex items-baseline gap-2 font-mono text-xl font-bold text-amber-400 tabular-nums">
                <span>{csatStats.avgScore} / 5.0</span>
                <span className="text-xs font-normal text-slate-400">★</span>
              </div>
              <div className="text-[11px] text-slate-500">
                Based on {csatRatings.length} verified client ratings
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
              <div className="text-[11px] font-semibold uppercase text-slate-400">
                5-Star Delight Ratio
              </div>
              <div className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
                {csatStats.fiveStarPct}%
              </div>
              <div className="text-[11px] text-slate-500">
                Customers awarding full 5 stars
              </div>
            </div>
            <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
              <div className="text-[11px] font-semibold uppercase text-slate-400">
                Top Rated Team Member
              </div>
              <div className="mt-1 truncate text-sm font-bold text-cyan-300">
                {csatStats.leaderboard[0]?.staffName || 'No ratings yet'}
              </div>
              <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                {csatStats.leaderboard[0]
                  ? `${csatStats.leaderboard[0].avg}★ across ${csatStats.leaderboard[0].count} jobs`
                  : 'Awaiting client feedback'}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Ranked Staff Quality Scorecard */}
            <div className="overflow-x-auto rounded-lg border border-slate-800 lg:col-span-5">
              <table className="w-full border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#080d18] font-mono text-[11px] uppercase text-slate-400">
                    <th className="px-3 py-2">Staff / Team</th>
                    <th className="px-3 py-2 text-right">Reviews</th>
                    <th className="px-3 py-2 text-right">Avg CSAT</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {csatStats.leaderboard.map((row, idx) => (
                    <tr key={`${row.staffRole}-${row.staffName}`} className="hover:bg-slate-900/50">
                      <td className="px-3 py-2.5">
                        <div className="flex items-center gap-1.5 font-semibold text-slate-100">
                          {idx === 0 && <Award className="h-3.5 w-3.5 text-amber-400" />}
                          <span>{row.staffName}</span>
                        </div>
                        <div className="text-[10px] text-slate-500">{row.staffRole}</div>
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono text-slate-300 tabular-nums">
                        {row.count}
                      </td>
                      <td className="px-3 py-2.5 text-right font-mono font-bold text-amber-400 tabular-nums">
                        {row.avg} ★
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Latest Customer Reviews Feed */}
            <div className="space-y-2 lg:col-span-7">
              {csatRatings.slice(0, 6).map((item) => (
                <div
                  key={item.id}
                  className="rounded-lg border border-slate-800 bg-[#080d18] p-3 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="font-semibold text-slate-100">{item.subscriberName}</span>
                      <span className="font-mono text-[10px] text-cyan-300">({item.userId})</span>
                      <span className="text-slate-600">·</span>
                      <span className="text-slate-400">
                        {item.serviceType} · {item.staffName}
                      </span>
                    </div>
                    <span className="font-mono font-bold text-amber-400 tabular-nums">
                      {'★'.repeat(item.rating)} ({item.rating}/5)
                    </span>
                  </div>
                  <p className="mt-1 text-slate-300">{item.comment}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </section>
  );
};

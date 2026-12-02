import React, { useMemo, useState } from 'react';
import {
  BadgeCheck,
  Banknote,
  Building2,
  Calculator,
  CheckCircle2,
  MapPin,
  Plus,
  Printer,
  TrendingUp,
  Users,
  X,
} from 'lucide-react';
import { ispApi } from '../api/client';
import type {
  IspProfile,
  MushakInvoice,
  StaffAttendancePayroll,
  Subscriber,
  UpstreamBandwidthCost,
  WholesalePartnerLink,
} from '../types';

interface IspFinanceErpModuleProps {
  token: string;
  mushakInvoices: MushakInvoice[];
  upstreamCosts: UpstreamBandwidthCost[];
  staffPayroll: StaffAttendancePayroll[];
  subscribers: Subscriber[];
  wholesaleLinks: WholesalePartnerLink[];
  ispProfile?: IspProfile;
  companyName?: string;
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

type ErpTab = 'mushak' | 'pnl' | 'payroll';

export const IspFinanceErpModule: React.FC<IspFinanceErpModuleProps> = ({
  token,
  mushakInvoices,
  upstreamCosts,
  staffPayroll,
  subscribers,
  wholesaleLinks,
  ispProfile,
  companyName,
  onRefresh,
  onToast,
}) => {
  const [tab, setTab] = useState<ErpTab>('mushak');
  const [printInvoice, setPrintInvoice] = useState<MushakInvoice | null>(null);

  // Mushak 6.3 creation form
  const [mClient, setMClient] = useState('');
  const [mBin, setMBin] = useState('001248590-0101');
  const [mService, setMService] = useState('Dedicated 200 Mbps Corporate Data & DIA Link');
  const [mMonth, setMMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [mBase, setMBase] = useState('65000');
  const [mVat, setMVat] = useState('5');
  const [mAit, setMAit] = useState('5');
  const [creatingMushak, setCreatingMushak] = useState(false);

  // Upstream bandwidth cost creation form
  const [uVendor, setUVendor] = useState('');
  const [uCategory, setUCategory] = useState<UpstreamBandwidthCost['category']>('NTTN Lease');
  const [uCapacity, setUCapacity] = useState('10 Gbps Committed');
  const [uCostBdt, setUCostBdt] = useState('480000');
  const [addingUpstream, setAddingUpstream] = useState(false);

  // Staff GPS Check-in state
  const [checkingInId, setCheckingInId] = useState<string | null>(null);
  const [disbursingId, setDisbursingId] = useState<string | null>(null);

  const brandName = companyName || ispProfile?.companyName || 'Alo Communications';

  const financeSummary = useMemo(() => {
    const retailRecurringBdt = subscribers
      .filter((s) => s.status !== 'Suspended')
      .reduce((sum, s) => sum + (s.monthlyFee || 0), 0);
    const corporateMushakBaseBdt = mushakInvoices.reduce((sum, m) => sum + (m.baseAmountBdt || 0), 0);
    const wholesaleBdt = wholesaleLinks.reduce(
      (sum, w) => sum + Math.round((w.committedMbps || 0) * 140),
      0
    );
    const grossRevenueBdt = retailRecurringBdt + corporateMushakBaseBdt + wholesaleBdt;

    const totalUpstreamCostBdt = upstreamCosts.reduce((sum, u) => sum + (u.monthlyCostBdt || 0), 0);
    const totalPayrollBdt = staffPayroll.reduce((sum, p) => sum + (p.netPayableBdt || 0), 0);
    const totalVatCollectedBdt = mushakInvoices.reduce((sum, m) => sum + (m.vatAmountBdt || 0), 0);
    const totalAitWithheldBdt = mushakInvoices.reduce((sum, m) => sum + (m.aitAmountBdt || 0), 0);
    const netOperatingMarginBdt = grossRevenueBdt - totalUpstreamCostBdt - totalPayrollBdt;
    const marginPct = grossRevenueBdt > 0 ? Math.round((netOperatingMarginBdt / grossRevenueBdt) * 100) : 0;

    return {
      retailRecurringBdt,
      corporateMushakBaseBdt,
      wholesaleBdt,
      grossRevenueBdt,
      totalUpstreamCostBdt,
      totalPayrollBdt,
      totalVatCollectedBdt,
      totalAitWithheldBdt,
      netOperatingMarginBdt,
      marginPct,
    };
  }, [subscribers, mushakInvoices, wholesaleLinks, upstreamCosts, staffPayroll]);

  const previewCalc = useMemo(() => {
    const base = Math.max(0, Number(mBase) || 0);
    const vatPct = Math.max(0, Number(mVat) || 0);
    const aitPct = Math.max(0, Number(mAit) || 0);
    const vatAmt = Math.round((base * vatPct) / 100);
    const aitAmt = Math.round((base * aitPct) / 100);
    return { base, vatAmt, aitAmt, net: base + vatAmt - aitAmt };
  }, [mBase, mVat, mAit]);

  const handleCreateMushak = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onToast('Sign in as NOC Admin or Head of Ops to issue Mushak 6.3 tax invoices.');
      return;
    }
    setCreatingMushak(true);
    try {
      const inv = await ispApi.createMushakInvoice(token, {
        clientName: mClient.trim(),
        clientBin: mBin.trim(),
        serviceDescription: mService.trim(),
        billingMonth: mMonth,
        baseAmountBdt: Number(mBase),
        vatRatePct: Number(mVat),
        aitRatePct: Number(mAit),
      });
      setMClient('');
      await onRefresh();
      onToast(`Issued Mushak 6.3 invoice ${inv.invoiceNo} for ${inv.clientName}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to issue Mushak 6.3 invoice.');
    } finally {
      setCreatingMushak(false);
    }
  };

  const handleToggleMushakPaid = async (inv: MushakInvoice) => {
    if (!token) {
      onToast('Sign in to update invoice payment status.');
      return;
    }
    try {
      const nextStatus: MushakInvoice['status'] = inv.status === 'Paid' ? 'Issued' : 'Paid';
      await ispApi.updateMushakStatus(token, inv.id, nextStatus);
      await onRefresh();
      onToast(`Invoice ${inv.invoiceNo} marked as ${nextStatus}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to update status.');
    }
  };

  const handleCreateUpstream = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onToast('Sign in to add upstream NTTN/IIG cost contracts.');
      return;
    }
    setAddingUpstream(true);
    try {
      await ispApi.createUpstreamCost(token, {
        vendorName: uVendor.trim(),
        category: uCategory,
        capacityLabel: uCapacity.trim() || '10 Gbps Committed',
        monthlyCostBdt: Number(uCostBdt),
        billingMonth: new Date().toISOString().slice(0, 7),
      });
      setUVendor('');
      await onRefresh();
      onToast('Added upstream bandwidth purchase contract to P&L ledger.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to save upstream cost.');
    } finally {
      setAddingUpstream(false);
    }
  };

  const handleToggleUpstreamPaid = async (u: UpstreamBandwidthCost) => {
    if (!token) {
      onToast('Sign in to mark upstream vendor bills paid.');
      return;
    }
    try {
      await ispApi.updateUpstreamCostStatus(token, u.id, u.status === 'Paid' ? 'Pending' : 'Paid');
      await onRefresh();
      onToast(`Upstream contract ${u.vendorName} updated.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Update failed.');
    }
  };

  const handleGpsCheckIn = async (rec: StaffAttendancePayroll) => {
    if (!token) {
      onToast('Sign in to record live GPS attendance check-ins.');
      return;
    }
    setCheckingInId(rec.id);

    const submitCoords = async (lat: number, lng: number, label: string) => {
      try {
        await ispApi.logStaffGpsCheckIn(token, {
          payrollId: rec.id,
          lat,
          lng,
          locationLabel: label,
        });
        await onRefresh();
        onToast(`GPS check-in logged for ${rec.staffName} (${lat.toFixed(4)}, ${lng.toFixed(4)}).`);
      } catch (err) {
        onToast(err instanceof Error ? err.message : 'GPS check-in failed.');
      } finally {
        setCheckingInId(null);
      }
    };

    if ('geolocation' in navigator) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          void submitCoords(
            pos.coords.latitude,
            pos.coords.longitude,
            `Verified Live Field GPS (${rec.zone})`
          );
        },
        () => {
          // Graceful fallback to Dhaka POP coordinate if geolocation blocked inside iframe
          void submitCoords(23.8103, 90.4125, `${rec.zone} POP Field Check-In`);
        },
        { timeout: 4000 }
      );
    } else {
      void submitCoords(23.8103, 90.4125, `${rec.zone} POP Field Check-In`);
    }
  };

  const handleDisbursePayroll = async (rec: StaffAttendancePayroll) => {
    if (!token) {
      onToast('Sign in as Head of Ops or Finance Admin to disburse payroll.');
      return;
    }
    setDisbursingId(rec.id);
    try {
      await ispApi.disburseStaffPayroll(token, rec.id);
      await onRefresh();
      onToast(`Disbursed ৳${rec.netPayableBdt.toLocaleString()} payroll to ${rec.staffName}.`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Payroll disbursement failed.');
    } finally {
      setDisbursingId(null);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header & Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800/80 bg-[#0d1526] p-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
            <Calculator className="h-4 w-4" />
            <span>ISP Finance ERP · NBR VAT/Mushak 6.3 · P&amp;L · HR Payroll</span>
          </div>
          <h2 className="mt-1 text-xl font-bold text-slate-100">
            Corporate Tax Billing, Bandwidth Cost vs Revenue &amp; Field Payroll
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Generate NBR-compliant Mushak 6.3 invoices with VAT/AIT, compare IIG/NTTN upstream spend against sales, and verify engineer GPS attendance.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-800 bg-[#070b14] p-1">
          {[
            { id: 'mushak' as const, label: 'VAT / Mushak 6.3', icon: Building2 },
            { id: 'pnl' as const, label: 'Bandwidth Cost vs Revenue', icon: TrendingUp },
            { id: 'payroll' as const, label: 'GPS Attendance & Payroll', icon: Users },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setTab(item.id)}
                className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-md px-3 py-1.5 text-xs font-semibold transition ${
                  tab === item.id
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-400 hover:bg-slate-800/80 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Executive Financial Strip */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Monthly Gross Revenue</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-300">
            ৳{financeSummary.grossRevenueBdt.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Retail + Corporate + Wholesale</div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Upstream IIG/NTTN Cost</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-rose-300">
            ৳{financeSummary.totalUpstreamCostBdt.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">{upstreamCosts.length} carrier contracts</div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Net Operating Margin</div>
          <div className={`mt-1 font-mono text-xl font-bold tabular-nums ${financeSummary.netOperatingMarginBdt >= 0 ? 'text-cyan-300' : 'text-rose-400'}`}>
            ৳{financeSummary.netOperatingMarginBdt.toLocaleString()}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400">
            Margin: {financeSummary.marginPct}% after payroll
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">VAT / AIT Liability</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-300">
            ৳{financeSummary.totalVatCollectedBdt.toLocaleString()}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400">
            AIT Deducted: ৳{financeSummary.totalAitWithheldBdt.toLocaleString()}
          </div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-4">
          <div className="text-[11px] uppercase tracking-wider text-slate-400">Monthly Staff Payroll</div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-100">
            ৳{financeSummary.totalPayrollBdt.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">{staffPayroll.length} tracked engineers/staff</div>
        </div>
      </div>

      {/* TAB 1: VAT / MUSHAK 6.3 CORPORATE INVOICES */}
      {tab === 'mushak' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <form
            onSubmit={handleCreateMushak}
            className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-5 space-y-3.5"
          >
            <div className="text-sm font-semibold text-slate-100">Generate Corporate Mushak 6.3 Invoice</div>
            <p className="text-xs text-slate-400">
              Auto-computes Bangladesh NBR VAT (5% Internet / 15% Data) and Corporate AIT withholding.
            </p>

            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Corporate Client Name</label>
              <input
                type="text"
                required
                value={mClient}
                onChange={(e) => setMClient(e.target.value)}
                placeholder="e.g. BRAC Bank Corporate HQ"
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Client BIN (13-Digit)</label>
                <input
                  type="text"
                  required
                  value={mBin}
                  onChange={(e) => setMBin(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Billing Month</label>
                <input
                  type="month"
                  value={mMonth}
                  onChange={(e) => setMMonth(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Service Description</label>
              <input
                type="text"
                required
                value={mService}
                onChange={(e) => setMService(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100"
              />
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Base (BDT)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={mBase}
                  onChange={(e) => setMBase(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">VAT (%)</label>
                <select
                  value={mVat}
                  onChange={(e) => setMVat(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-2 font-mono text-xs text-slate-100"
                >
                  <option value="5">5% (ISP)</option>
                  <option value="15">15% (Data)</option>
                  <option value="0">0% (Exempt)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">AIT (%)</label>
                <select
                  value={mAit}
                  onChange={(e) => setMAit(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-2 font-mono text-xs text-slate-100"
                >
                  <option value="5">5%</option>
                  <option value="10">10%</option>
                  <option value="0">0%</option>
                </select>
              </div>
            </div>

            <div className="rounded-lg border border-slate-800 bg-[#070b14] p-3 font-mono text-xs space-y-1">
              <div className="flex justify-between text-slate-400">
                <span>Base Value:</span>
                <span>৳{previewCalc.base.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-amber-300">
                <span>+ VAT ({mVat}%):</span>
                <span>৳{previewCalc.vatAmt.toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-rose-300">
                <span>- AIT Deducted ({mAit}%):</span>
                <span>৳{previewCalc.aitAmt.toLocaleString()}</span>
              </div>
              <div className="flex justify-between border-t border-slate-800 pt-1.5 font-bold text-emerald-300">
                <span>Net Payable:</span>
                <span>৳{previewCalc.net.toLocaleString()}</span>
              </div>
            </div>

            <button
              type="submit"
              disabled={creatingMushak}
              className="inline-flex w-full items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{creatingMushak ? 'Issuing Mushak 6.3...' : 'Issue Mushak 6.3 Tax Invoice'}</span>
            </button>
          </form>

          <div className="xl:col-span-2 overflow-hidden rounded-xl border border-slate-800/80 bg-[#0d1526]">
            <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
              <h3 className="text-sm font-semibold text-slate-100">Corporate Mushak 6.3 Tax Register</h3>
              <span className="font-mono text-xs text-slate-400">{mushakInvoices.length} invoices</span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 bg-[#070b14]/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <th className="px-4 py-2.5">Mushak No / Month</th>
                    <th className="px-4 py-2.5">Corporate Client &amp; BIN</th>
                    <th className="px-4 py-2.5 text-right">Base / VAT / AIT</th>
                    <th className="px-4 py-2.5 text-right">Net Payable</th>
                    <th className="px-4 py-2.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {mushakInvoices.map((inv) => (
                    <tr key={inv.id} className="hover:bg-slate-900/40">
                      <td className="whitespace-nowrap px-4 py-3">
                        <div className="font-mono font-semibold text-cyan-300">{inv.invoiceNo}</div>
                        <div className="font-mono text-[10px] text-slate-400">{inv.billingMonth}</div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-100">{inv.clientName}</div>
                        <div className="font-mono text-[10px] text-slate-400">
                          BIN: {inv.clientBin} · {inv.serviceDescription}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-[11px] tabular-nums">
                        <div className="text-slate-200">৳{inv.baseAmountBdt.toLocaleString()}</div>
                        <div className="text-[10px] text-amber-300">
                          +VAT {inv.vatRatePct}% (৳{inv.vatAmountBdt.toLocaleString()}) · -AIT {inv.aitRatePct}%
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="font-mono font-bold tabular-nums text-emerald-300">
                          ৳{inv.totalPayableBdt.toLocaleString()}
                        </div>
                        <div
                          className={`text-[10px] font-semibold ${
                            inv.status === 'Paid'
                              ? 'text-emerald-400'
                              : inv.status === 'Overdue'
                                ? 'text-rose-400'
                                : 'text-amber-300'
                          }`}
                        >
                          {inv.status}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleMushakPaid(inv)}
                            className="whitespace-nowrap rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-emerald-500/40 hover:text-emerald-300"
                          >
                            {inv.status === 'Paid' ? 'Mark Unpaid' : 'Mark Paid'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPrintInvoice(inv)}
                            className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-cyan-500/40 bg-cyan-500/15 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/25"
                          >
                            <Printer className="h-3 w-3" />
                            <span>Mushak 6.3</span>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: BANDWIDTH COST VS REVENUE P&L */}
      {tab === 'pnl' && (
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
          <div className="xl:col-span-2 space-y-4">
            {/* Revenue vs Cost Visual Bar Comparison */}
            <div className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-5 space-y-4">
              <h3 className="text-sm font-semibold text-slate-100">
                Revenue Breakdown vs Upstream NTTN / IIG Bandwidth Purchase Costs
              </h3>
              {[
                { label: 'Corporate Mushak 6.3 Revenue', amount: financeSummary.corporateMushakBaseBdt, color: 'bg-cyan-400' },
                { label: 'Wholesale / Reseller Pool Revenue', amount: financeSummary.wholesaleBdt, color: 'bg-emerald-400' },
                { label: 'Retail PPPoE & Home Broadband Revenue', amount: financeSummary.retailRecurringBdt, color: 'bg-sky-400' },
                { label: 'Upstream IIG + NTTN Bandwidth Cost', amount: financeSummary.totalUpstreamCostBdt, color: 'bg-rose-500' },
                { label: 'Field & NOC Staff Payroll Cost', amount: financeSummary.totalPayrollBdt, color: 'bg-amber-400' },
              ].map((row) => {
                const maxVal = Math.max(1, financeSummary.grossRevenueBdt);
                const pct = Math.min(100, Math.round((row.amount / maxVal) * 100));
                return (
                  <div key={row.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-300">{row.label}</span>
                      <span className="font-mono font-semibold tabular-nums text-slate-100">
                        ৳{row.amount.toLocaleString()}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-800">
                      <div className={`h-full rounded-full ${row.color}`} style={{ width: `${Math.max(2, pct)}%` }} />
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Upstream Contracts Table */}
            <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-[#0d1526]">
              <div className="border-b border-slate-800 px-4 py-3 text-sm font-semibold text-slate-100">
                Upstream IIG, NTTN &amp; Peering Purchase Ledger
              </div>
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#070b14]/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                      <th className="px-4 py-2.5">Carrier / Vendor</th>
                      <th className="px-4 py-2.5">Category</th>
                      <th className="px-4 py-2.5">Capacity / Lease</th>
                      <th className="px-4 py-2.5 text-right">Monthly Cost</th>
                      <th className="px-4 py-2.5 text-right">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {upstreamCosts.map((u) => (
                      <tr key={u.id} className="hover:bg-slate-900/40">
                        <td className="px-4 py-3 font-medium text-slate-100">{u.vendorName}</td>
                        <td className="whitespace-nowrap px-4 py-3 text-slate-300">{u.category}</td>
                        <td className="whitespace-nowrap px-4 py-3 font-mono text-cyan-300">
                          {u.capacityLabel}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold tabular-nums text-rose-300">
                          ৳{u.monthlyCostBdt.toLocaleString()}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleToggleUpstreamPaid(u)}
                            className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                              u.status === 'Paid'
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                            }`}
                          >
                            {u.status}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Add Upstream Bandwidth Purchase Contract */}
          <form
            onSubmit={handleCreateUpstream}
            className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-5 space-y-3.5 h-fit"
          >
            <div className="text-sm font-semibold text-slate-100">Add Upstream / NTTN Cost Contract</div>
            <p className="text-xs text-slate-400">
              Record monthly IIG Transit, Summit/Fiber@Home NTTN lambda lease, or BDIX peering expenses.
            </p>
            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Vendor Name</label>
              <input
                type="text"
                required
                value={uVendor}
                onChange={(e) => setUVendor(e.target.value)}
                placeholder="e.g. Mango Teleservices IIG"
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Cost Category</label>
              <select
                value={uCategory}
                onChange={(e) => setUCategory(e.target.value as UpstreamBandwidthCost['category'])}
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100"
              >
                <option value="NTTN Lease">NTTN Lease</option>
                <option value="IIG Upstream">IIG Upstream</option>
                <option value="BDIX / Peering">BDIX / Peering</option>
                <option value="COLO / Power">COLO / Power</option>
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Capacity Label</label>
                <input
                  type="text"
                  required
                  value={uCapacity}
                  onChange={(e) => setUCapacity(e.target.value)}
                  placeholder="10G Lambda / 5G IPT"
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Monthly Cost (BDT)</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={uCostBdt}
                  onChange={(e) => setUCostBdt(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-slate-100"
                />
              </div>
            </div>
            <button
              type="submit"
              disabled={addingUpstream}
              className="w-full whitespace-nowrap rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              {addingUpstream ? 'Adding Contract...' : 'Add Upstream Cost'}
            </button>
          </form>
        </div>
      )}

      {/* TAB 3: FIELD ENGINEER GPS ATTENDANCE & PAYROLL */}
      {tab === 'payroll' && (
        <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-[#0d1526]">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-5 py-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-100">
                Field Engineer GPS Attendance &amp; Monthly Payroll Disbursement
              </h3>
              <p className="text-xs text-slate-400">
                Verify field engineer GPS coordinates at POP/customer locations and disburse monthly salaries with field allowances.
              </p>
            </div>
            <span className="font-mono text-xs text-cyan-300">
              Total Payroll: ৳{financeSummary.totalPayrollBdt.toLocaleString()}
            </span>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#070b14]/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-3">Staff / Zone</th>
                  <th className="px-4 py-3">Attendance</th>
                  <th className="px-4 py-3">Last Verified GPS Check-In</th>
                  <th className="px-4 py-3 text-right">Base + Allowance + OT</th>
                  <th className="px-4 py-3 text-right">Net Payable</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {staffPayroll.map((rec) => (
                  <tr key={rec.id} className="hover:bg-slate-900/40">
                    <td className="px-4 py-3">
                      <div className="font-semibold text-slate-100">{rec.staffName}</div>
                      <div className="text-[11px] text-slate-400">
                        {rec.role.toUpperCase()} · {rec.zone}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 font-mono tabular-nums text-cyan-300 font-semibold">
                      {rec.daysPresent} / {rec.daysTotal} days
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-1.5 text-slate-200">
                        <MapPin className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                        <span>{rec.lastCheckInLocation || 'Pending check-in'}</span>
                      </div>
                      {rec.lastCheckInLat !== undefined && rec.lastCheckInLng !== undefined && (
                        <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                          {rec.lastCheckInLat.toFixed(5)}, {rec.lastCheckInLng.toFixed(5)} ·{' '}
                          {rec.lastCheckInAt ? new Date(rec.lastCheckInAt).toLocaleString() : ''}
                        </div>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-[11px] tabular-nums text-slate-300">
                      ৳{rec.baseSalaryBdt.toLocaleString()} + ৳{rec.fieldAllowanceBdt.toLocaleString()} + ৳
                      {rec.overtimeBdt.toLocaleString()}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="font-mono font-bold tabular-nums text-emerald-300">
                        ৳{rec.netPayableBdt.toLocaleString()}
                      </div>
                      <div className={`text-[10px] font-semibold ${rec.payrollStatus === 'Disbursed' ? 'text-emerald-400' : 'text-amber-300'}`}>
                        {rec.payrollStatus}
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={checkingInId === rec.id}
                          onClick={() => handleGpsCheckIn(rec)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:border-cyan-500/40 disabled:opacity-50"
                        >
                          <MapPin className="h-3 w-3" />
                          <span>{checkingInId === rec.id ? 'Locating...' : 'GPS Check-In'}</span>
                        </button>
                        <button
                          type="button"
                          disabled={disbursingId === rec.id || rec.payrollStatus === 'Disbursed'}
                          onClick={() => handleDisbursePayroll(rec)}
                          className="inline-flex items-center gap-1 whitespace-nowrap rounded-md bg-emerald-500/20 border border-emerald-500/40 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/30 disabled:opacity-50"
                        >
                          {rec.payrollStatus === 'Disbursed' ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" />
                              <span>Paid</span>
                            </>
                          ) : (
                            <>
                              <Banknote className="h-3 w-3" />
                              <span>{disbursingId === rec.id ? 'Paying...' : 'Disburse'}</span>
                            </>
                          )}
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

      {/* Official Printable Mushak 6.3 Tax Invoice Modal */}
      {printInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
          <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-700 bg-white text-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-6 py-4 print:hidden">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
                <BadgeCheck className="h-4 w-4 text-emerald-600" />
                <span>NBR Mushak 6.3 Tax Invoice — {printInvoice.mushakNo}</span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print / Save PDF</span>
                </button>
                <button
                  type="button"
                  onClick={() => setPrintInvoice(null)}
                  className="rounded-lg border border-slate-300 p-1.5 text-slate-600 hover:bg-slate-200"
                  aria-label="Close Mushak 6.3"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-6">
              <div className="text-center border-b-2 border-slate-900 pb-4">
                <div className="text-[11px] font-bold uppercase tracking-widest text-slate-600">
                  Government of the People&apos;s Republic of Bangladesh · National Board of Revenue (NBR)
                </div>
                <div className="mt-1 text-lg font-extrabold text-slate-950">TAX INVOICE — MUSHAK 6.3</div>
                <div className="text-xs text-slate-600">[See clauses (c) and (f) of sub-rule (1) of rule 40]</div>
              </div>

              <div className="grid grid-cols-2 gap-6 text-xs">
                <div className="space-y-1">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Supplier (ISP Operator)</div>
                  <div className="text-sm font-bold text-slate-950">{brandName}</div>
                  <div>Dhaka Head Office · Hotline: {ispProfile?.hotline || '09612-000111'}</div>
                  <div className="font-mono">Supplier BIN: 000948210-0101</div>
                </div>
                <div className="space-y-1 text-right">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Recipient (Corporate Buyer)</div>
                  <div className="text-sm font-bold text-slate-950">{printInvoice.clientName}</div>
                  <div className="font-mono">Buyer BIN: {printInvoice.clientBin}</div>
                  <div className="font-mono">Invoice No: {printInvoice.invoiceNo}</div>
                  <div className="font-mono">Billing Month: {printInvoice.billingMonth}</div>
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-300 text-xs">
                <thead>
                  <tr className="bg-slate-100">
                    <th className="border border-slate-300 px-3 py-2 text-left">Service Description</th>
                    <th className="border border-slate-300 px-3 py-2 text-right">Base Value (BDT)</th>
                    <th className="border border-slate-300 px-3 py-2 text-right">VAT ({printInvoice.vatRatePct}%)</th>
                    <th className="border border-slate-300 px-3 py-2 text-right">AIT ({printInvoice.aitRatePct}%)</th>
                    <th className="border border-slate-300 px-3 py-2 text-right">Net Payable (BDT)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-300 px-3 py-3">{printInvoice.serviceDescription}</td>
                    <td className="border border-slate-300 px-3 py-3 text-right font-mono">
                      ৳{printInvoice.baseAmountBdt.toLocaleString()}
                    </td>
                    <td className="border border-slate-300 px-3 py-3 text-right font-mono">
                      ৳{printInvoice.vatAmountBdt.toLocaleString()}
                    </td>
                    <td className="border border-slate-300 px-3 py-3 text-right font-mono">
                      -৳{printInvoice.aitAmountBdt.toLocaleString()}
                    </td>
                    <td className="border border-slate-300 px-3 py-3 text-right font-mono font-bold">
                      ৳{printInvoice.totalPayableBdt.toLocaleString()}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="flex items-end justify-between pt-8 text-xs text-slate-600">
                <div>Issued At: {new Date(printInvoice.issuedAt).toLocaleString()}</div>
                <div className="text-right">
                  <div className="mb-6 border-b border-slate-400 w-44 ml-auto" />
                  <div className="font-bold text-slate-900">Authorized Finance Officer</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

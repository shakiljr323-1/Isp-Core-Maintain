import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Calculator,
  CalendarDays,
  CheckCircle2,
  Printer,
  RotateCcw,
  Save,
  ShieldCheck,
  X,
} from 'lucide-react';
import { specializedOpsApi } from '../api/client';
import type {
  BillingCycleConfig,
  BillingTransaction,
  RechargeReversalAuditEntry,
  Subscriber,
} from '../types';

interface BillingAutomationReversalPanelProps {
  token: string;
  subscribers: Subscriber[];
  transactions: BillingTransaction[];
  onNotify: (msg: string) => void;
  onRefresh: () => void;
  onOpenInvoice?: (sub: Subscriber | null, tx?: BillingTransaction | null) => void;
}

export const BillingAutomationReversalPanel: React.FC<BillingAutomationReversalPanelProps> = ({
  token,
  subscribers,
  transactions,
  onNotify,
  onRefresh,
  onOpenInvoice,
}) => {
  const [config, setConfig] = useState<BillingCycleConfig | null>(null);
  const [recentRecharges, setRecentRecharges] = useState<BillingTransaction[]>([]);
  const [reversals, setReversals] = useState<RechargeReversalAuditEntry[]>([]);
  const [loading, setLoading] = useState(true);

  // Fixed billing date policy (1-28)
  const [fixedDay, setFixedDay] = useState(10);
  const [policyScope, setPolicyScope] = useState<'admin' | 'reseller'>('admin');
  const [proRataAuto, setProRataAuto] = useState(true);
  const [applyExisting, setApplyExisting] = useState(false);
  const [savingPolicy, setSavingPolicy] = useState(false);

  // Pro-rata live calculator
  const [calcMonthlyFee, setCalcMonthlyFee] = useState(1200);
  const [calcFixedDay, setCalcFixedDay] = useState(10);
  const [calcActivationDate, setCalcActivationDate] = useState(
    () => new Date().toISOString().slice(0, 10)
  );
  const [calcResult, setCalcResult] = useState<{
    nextBillingDate: string;
    daysInMonth: number;
    billableDays: number;
    dailyRateBdt: number;
    proRataAmountBdt: number;
    savingsComparedToFullMonthBdt: number;
  } | null>(null);
  const [calcBusy, setCalcBusy] = useState(false);

  // Safe 1-Click Recharge Reversal modal
  const [reverseTarget, setReverseTarget] = useState<BillingTransaction | null>(null);
  const [reverseReason, setReverseReason] = useState('Duplicate bKash recharge posted in error');
  const [reversing, setReversing] = useState(false);

  const loadOverview = useCallback(async () => {
    if (!token) {
      setRecentRecharges(transactions.slice(0, 20));
      setLoading(false);
      return;
    }
    try {
      const res = await specializedOpsApi.getBillingAutomation(token);
      setConfig(res.billingCycleConfig);
      setRecentRecharges(res.recentRecharges);
      setReversals(res.reversals);
      setFixedDay(res.billingCycleConfig.defaultFixedBillingDay ?? 10);
      setCalcFixedDay(res.billingCycleConfig.defaultFixedBillingDay ?? 10);
      setProRataAuto(res.billingCycleConfig.proRataAutoEnabled ?? true);
    } catch {
      setRecentRecharges(transactions.slice(0, 20));
    } finally {
      setLoading(false);
    }
  }, [token, transactions]);

  useEffect(() => {
    void loadOverview();
  }, [loadOverview]);

  const computeLocalProRata = (monthlyFee: number, day: number, dateIso: string) => {
    const start = new Date(`${dateIso}T00:00:00`);
    const safeStart = Number.isNaN(start.getTime()) ? new Date() : start;
    const clampedDay = Math.min(28, Math.max(1, Math.round(day)));
    const daysInMonth = new Date(safeStart.getFullYear(), safeStart.getMonth() + 1, 0).getDate();
    let nextDate = new Date(safeStart.getFullYear(), safeStart.getMonth(), clampedDay);
    if (nextDate.getTime() <= safeStart.getTime()) {
      nextDate = new Date(safeStart.getFullYear(), safeStart.getMonth() + 1, clampedDay);
    }
    const diffDays = Math.max(
      1,
      Math.round((nextDate.getTime() - safeStart.getTime()) / (24 * 3600 * 1000))
    );
    const dailyRateBdt = Number((monthlyFee / daysInMonth).toFixed(2));
    const proRataAmountBdt = Math.min(monthlyFee, Math.max(1, Math.round(dailyRateBdt * diffDays)));
    return {
      nextBillingDate: nextDate.toISOString().slice(0, 10),
      daysInMonth,
      billableDays: diffDays,
      dailyRateBdt,
      proRataAmountBdt,
      savingsComparedToFullMonthBdt: Math.max(0, monthlyFee - proRataAmountBdt),
    };
  };

  useEffect(() => {
    setCalcResult(computeLocalProRata(calcMonthlyFee, calcFixedDay, calcActivationDate));
  }, [calcMonthlyFee, calcFixedDay, calcActivationDate]);

  async function handleRunServerProRata(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      setCalcResult(computeLocalProRata(calcMonthlyFee, calcFixedDay, calcActivationDate));
      onNotify('Pro-rata invoice preview calculated.');
      return;
    }
    setCalcBusy(true);
    try {
      const res = await specializedOpsApi.previewProRata(token, {
        monthlyFee: Number(calcMonthlyFee),
        fixedBillingDay: Number(calcFixedDay),
        activationDate: calcActivationDate,
      });
      setCalcResult({
        nextBillingDate: res.nextBillingDate,
        daysInMonth: res.daysInMonth,
        billableDays: res.billableDays,
        dailyRateBdt: res.dailyRateBdt,
        proRataAmountBdt: res.proRataAmountBdt,
        savingsComparedToFullMonthBdt: res.savingsComparedToFullMonthBdt,
      });
      onNotify(`Pro-rata invoice calculated: ৳${res.proRataAmountBdt} for ${res.billableDays} billable days.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Pro-rata calculation failed');
    } finally {
      setCalcBusy(false);
    }
  }

  async function handleSaveFixedDatePolicy(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onNotify('Sign in as Head/System Admin to persist billing date policy.');
      return;
    }
    setSavingPolicy(true);
    try {
      const res = await specializedOpsApi.saveFixedDatePolicy(token, {
        fixedBillingDay: Number(fixedDay),
        scope: policyScope,
        applyToExisting: applyExisting,
        proRataAutoEnabled: proRataAuto,
      });
      setConfig(res.billingCycleConfig);
      setApplyExisting(false);
      onNotify(res.message);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save fixed billing date');
    } finally {
      setSavingPolicy(false);
    }
  }

  async function handleConfirmReversal(e: React.FormEvent) {
    e.preventDefault();
    if (!reverseTarget) return;
    if (!token) {
      onNotify('Sign in to reverse a billing transaction.');
      return;
    }
    setReversing(true);
    try {
      const res = await specializedOpsApi.reverseRecharge(token, {
        txId: reverseTarget.id,
        reason: reverseReason.trim(),
      });
      setReversals(res.reversals);
      setRecentRecharges((prev) =>
        prev.map((tx) => (tx.id === res.transaction.id ? res.transaction : tx))
      );
      setReverseTarget(null);
      onNotify(res.message);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Recharge reversal failed');
    } finally {
      setReversing(false);
    }
  }

  const displayRecharges = recentRecharges.length > 0 ? recentRecharges : transactions.slice(0, 20);

  return (
    <div className="space-y-6">
      {/* Top Split: Pro-Rata Calculator + Fixed Billing Date (1-28) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Pro-Rata Calculator */}
        <div className="noc-card rounded-xl p-6 lg:col-span-7 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
            <div>
              <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
                <Calculator className="h-4 w-4 text-cyan-400" />
                <span>Mid-Month Pro-Rata Billing Calculator</span>
              </h3>
              <p className="text-xs text-slate-400">
                Automatically bills only remaining days until the fixed billing cycle date (1–28)
              </p>
            </div>
            <span className="font-mono text-[11px] font-semibold text-emerald-400">
              {proRataAuto ? 'Auto Pro-Rata ON' : 'Manual Mode'}
            </span>
          </div>

          <form onSubmit={handleRunServerProRata} className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-[11px] font-semibold text-slate-300">
                Package Monthly Fee (৳)
              </label>
              <input
                type="number"
                min={100}
                max={250000}
                required
                value={calcMonthlyFee}
                onChange={(e) => setCalcMonthlyFee(Number(e.target.value) || 0)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300">
                Fixed Billing Day (1–28)
              </label>
              <select
                value={calcFixedDay}
                onChange={(e) => setCalcFixedDay(Number(e.target.value))}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
              >
                {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                  <option key={day} value={day}>
                    Day {String(day).padStart(2, '0')} of month
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300">
                Activation Date
              </label>
              <input
                type="date"
                required
                value={calcActivationDate}
                onChange={(e) => setCalcActivationDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
              />
            </div>

            {calcResult && (
              <div className="sm:col-span-3 grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-[#090f1d] p-4 sm:grid-cols-4">
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">
                    Billable Days
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-slate-100 tabular-nums">
                    {calcResult.billableDays} / {calcResult.daysInMonth}d
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">
                    Daily Rate
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-cyan-300 tabular-nums">
                    ৳{calcResult.dailyRateBdt}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">
                    Pro-Rata Invoice
                  </div>
                  <div className="mt-1 font-mono text-lg font-bold text-emerald-400 tabular-nums">
                    ৳{calcResult.proRataAmountBdt.toLocaleString()}
                  </div>
                </div>
                <div>
                  <div className="text-[10px] uppercase tracking-wider text-slate-500">
                    Next Cycle Date
                  </div>
                  <div className="mt-1 font-mono text-sm font-bold text-amber-300 tabular-nums">
                    {calcResult.nextBillingDate}
                  </div>
                  <div className="font-mono text-[10px] text-slate-500 tabular-nums">
                    Saves ৳{calcResult.savingsComparedToFullMonthBdt.toLocaleString()}
                  </div>
                </div>
              </div>
            )}

            <div className="sm:col-span-3 flex justify-end">
              <button
                type="submit"
                disabled={calcBusy}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 whitespace-nowrap"
              >
                <Calculator className="h-3.5 w-3.5" />
                <span>{calcBusy ? 'Verifying...' : 'Verify Server Pro-Rata Formula'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Fixed Date Policy (1-28) for Admin & Reseller */}
        <div className="noc-card rounded-xl p-6 lg:col-span-5 space-y-4">
          <div className="border-b border-slate-800 pb-3">
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
              <CalendarDays className="h-4 w-4 text-amber-400" />
              <span>Fixed Billing Date Policy (1–28)</span>
            </h3>
            <p className="text-xs text-slate-400">
              Lock standard monthly expiry date for Head/Admin or Zone Reseller subscribers
            </p>
          </div>

          <form onSubmit={handleSaveFixedDatePolicy} className="space-y-3.5">
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">Scope</label>
                <select
                  value={policyScope}
                  onChange={(e) => {
                    const nextScope = e.target.value as 'admin' | 'reseller';
                    setPolicyScope(nextScope);
                    if (config) {
                      setFixedDay(
                        nextScope === 'reseller'
                          ? (config.resellerFixedBillingDay ?? 5)
                          : (config.defaultFixedBillingDay ?? 10)
                      );
                    }
                  }}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                >
                  <option value="admin">Core ISP / Admin Default</option>
                  <option value="reseller">MAC / Zone Resellers</option>
                </select>
              </div>
              <div>
                <label className="block text-[11px] font-semibold text-slate-300">
                  Fixed Cycle Day (1–28)
                </label>
                <select
                  value={fixedDay}
                  onChange={(e) => setFixedDay(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                >
                  {Array.from({ length: 28 }, (_, i) => i + 1).map((day) => (
                    <option key={day} value={day}>
                      Every Month Day {String(day).padStart(2, '0')}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#090f1d] px-3.5 py-2.5 text-xs text-slate-200 cursor-pointer">
              <span>Auto Pro-Rata for New Mid-Month Signups</span>
              <input
                type="checkbox"
                checked={proRataAuto}
                onChange={(e) => setProRataAuto(e.target.checked)}
                className="h-4 w-4 accent-cyan-500"
              />
            </label>

            <label className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#090f1d] px-3.5 py-2.5 text-xs text-slate-200 cursor-pointer">
              <span>Align Existing {policyScope === 'reseller' ? 'Reseller' : 'Direct'} Subscribers Now</span>
              <input
                type="checkbox"
                checked={applyExisting}
                onChange={(e) => setApplyExisting(e.target.checked)}
                className="h-4 w-4 accent-amber-500"
              />
            </label>

            <div className="flex items-center justify-between pt-1 text-[11px] text-slate-400">
              <span>
                Active: Admin Day{' '}
                <strong className="font-mono text-slate-200">
                  {config?.defaultFixedBillingDay ?? 10}
                </strong>{' '}
                · Reseller Day{' '}
                <strong className="font-mono text-slate-200">
                  {config?.resellerFixedBillingDay ?? 5}
                </strong>
              </span>
              <button
                type="submit"
                disabled={savingPolicy}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-bold text-white hover:bg-cyan-500 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{savingPolicy ? 'Saving...' : 'Save Fixed Date'}</span>
              </button>
            </div>
          </form>
        </div>
      </div>

      {/* Recent Recharges & 1-Click Safe Recharge Reversal */}
      <div className="noc-card rounded-xl p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
              <RotateCcw className="h-4 w-4 text-rose-400" />
              <span>Recent Recharges, 80mm POS Print &amp; 1-Click Recharge Reversal</span>
            </h3>
            <p className="text-xs text-slate-400">
              Safely reverse wrong Cash/bKash/Nagad recharges with mandatory reason and immutable audit entry
            </p>
          </div>
          <span className="font-mono text-xs text-slate-400 tabular-nums">
            {loading ? 'Loading...' : `${displayRecharges.length} Recent · ${reversals.length} Reversals`}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-3 font-medium">TrxID / Date</th>
                <th className="py-2.5 pr-3 font-medium">Subscriber</th>
                <th className="py-2.5 pr-3 font-medium">Gateway</th>
                <th className="py-2.5 pr-3 text-right font-medium">Amount</th>
                <th className="py-2.5 pr-3 font-medium">State</th>
                <th className="py-2.5 text-right font-medium">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {displayRecharges.map((tx) => {
                const sub = subscribers.find((s) => s.userId === tx.userId) || null;
                return (
                  <tr key={tx.id} className="hover:bg-slate-800/35">
                    <td className="py-2.5 pr-3 font-mono tabular-nums">
                      <div className="font-bold text-cyan-300">{tx.trxId}</div>
                      <div className="text-[10px] text-slate-500">
                        {new Date(tx.createdAt).toLocaleString()}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-slate-100">{tx.subscriberName}</div>
                      <div className="font-mono text-[11px] text-slate-400">{tx.userId}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-300">
                      <div>{tx.gateway}</div>
                      <div className="text-[10px] text-slate-500">{tx.type}</div>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono font-bold text-emerald-400 tabular-nums">
                      ৳{tx.amount.toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-3">
                      {tx.reversed ? (
                        <div>
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] font-bold text-rose-400">
                            <RotateCcw className="h-3 w-3" />
                            <span>Reversed</span>
                          </span>
                          {tx.reversalReason && (
                            <div className="max-w-[200px] truncate text-[10px] text-slate-500">
                              {tx.reversalReason}
                            </div>
                          )}
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] font-semibold text-emerald-400">
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Posted</span>
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        {onOpenInvoice && (
                          <button
                            type="button"
                            onClick={() => onOpenInvoice(sub, tx)}
                            className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-cyan-300 hover:border-cyan-500/40 whitespace-nowrap"
                          >
                            <Printer className="h-3 w-3" />
                            <span>80mm POS</span>
                          </button>
                        )}
                        {!tx.reversed && (
                          <button
                            type="button"
                            onClick={() => {
                              setReverseTarget(tx);
                              setReverseReason('Wrong subscriber ID or duplicate bKash posting');
                            }}
                            className="inline-flex items-center gap-1 rounded border border-rose-500/40 bg-rose-500/10 px-2.5 py-1 text-[11px] font-semibold text-rose-300 hover:bg-rose-500/20 whitespace-nowrap"
                          >
                            <RotateCcw className="h-3 w-3" />
                            <span>Reverse</span>
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Reversal Audit Log */}
        <div className="border-t border-slate-800 pt-4">
          <div className="mb-2 flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-400">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
            <span>Recharge Reversal Audit Log ({reversals.length})</span>
          </div>
          {reversals.length === 0 ? (
            <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-4 text-xs text-slate-500">
              No recharge reversals recorded yet. Every reversal restores subscriber due balance and writes an immutable entry here.
            </div>
          ) : (
            <div className="space-y-2">
              {reversals.map((rev) => (
                <div
                  key={rev.id}
                  className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#090f1d] px-3.5 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-mono font-bold text-rose-300">{rev.originalTrxId}</span>
                    <span className="mx-2 text-slate-600">·</span>
                    <span className="font-semibold text-slate-100">
                      {rev.userId} ({rev.subscriberName})
                    </span>
                    <span className="mx-2 text-slate-600">·</span>
                    <span className="font-mono font-bold text-amber-300 tabular-nums">
                      -৳{rev.amountBdt.toLocaleString()}
                    </span>
                    <div className="mt-0.5 text-[11px] text-slate-400">
                      Reason: {rev.reason} · By {rev.reversedBy} ({rev.reversedByRole})
                    </div>
                  </div>
                  <div className="text-right font-mono text-[10px] text-slate-400 tabular-nums">
                    <div>
                      Due: ৳{rev.previousDueBdt} → ৳{rev.restoredDueBdt}
                    </div>
                    <div>{new Date(rev.reversedAt).toLocaleString()}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Confirmation Modal for Safe 1-Click Recharge Reversal */}
      {reverseTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
          <div className="noc-card w-full max-w-md rounded-xl p-6 space-y-4">
            <div className="flex items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="h-5 w-5 text-rose-400" />
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-100">
                    Confirm Safe Recharge Reversal
                  </h4>
                  <p className="font-mono text-[11px] text-slate-400">
                    {reverseTarget.trxId} · ৳{reverseTarget.amount.toLocaleString()} ({reverseTarget.gateway})
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setReverseTarget(null)}
                className="rounded p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleConfirmReversal} className="space-y-3">
              <div className="rounded-lg border border-rose-500/30 bg-rose-950/20 p-3 text-xs text-rose-200">
                Reversing this recharge will add <strong>৳{reverseTarget.amount.toLocaleString()}</strong> back to{' '}
                <strong>{reverseTarget.userId} ({reverseTarget.subscriberName})</strong> due balance and create an immutable audit entry.
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  Mandatory Reversal Reason
                </label>
                <textarea
                  rows={2}
                  required
                  minLength={4}
                  value={reverseReason}
                  onChange={(e) => setReverseReason(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
                />
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReverseTarget(null)}
                  className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={reversing}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-rose-600 px-4 py-2 text-xs font-bold text-white hover:bg-rose-500 whitespace-nowrap"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{reversing ? 'Reversing...' : 'Confirm 1-Click Reversal'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

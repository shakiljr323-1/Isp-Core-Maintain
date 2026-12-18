import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Award,
  Check,
  Copy,
  Download,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Tag,
  Wallet,
} from 'lucide-react';
import { MarketingPromoCouponRecord, portalOpsApi } from '../api/client';

export interface MarketingCommissionLeaderRow {
  id: string;
  name: string;
  collected: number;
  hot: number;
  converted: number;
  convRate: number;
}

interface MarketingPromoCommissionPanelProps {
  token: string;
  leaderboard: MarketingCommissionLeaderRow[];
  isSupervisor: boolean;
  onNotify: (msg: string) => void;
}

const PREVIEW_PROMOS: MarketingPromoCouponRecord[] = [
  {
    id: 'promo-prev-1',
    code: 'FREEINSTALL',
    title: 'Zero OTC Installation Offer',
    discountType: 'Free Install',
    value: 1500,
    validUntil: '2026-06-30',
    maxUses: 100,
    usedCount: 18,
    status: 'Active',
    createdBy: 'Marketing Lead',
    createdAt: '2026-04-01 10:00',
  },
  {
    id: 'promo-prev-2',
    code: 'SPEED20',
    title: 'First Month 20% Off New Fiber',
    discountType: 'Percent',
    value: 20,
    validUntil: '2026-05-31',
    maxUses: 50,
    usedCount: 9,
    status: 'Active',
    createdBy: 'Marketing Lead',
    createdAt: '2026-04-05 14:20',
  },
];

function csvSafeCell(value: unknown): string {
  const raw = String(value ?? '');
  const guarded = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${guarded.replace(/"/g, '""')}"`;
}

export const MarketingPromoCommissionPanel: React.FC<MarketingPromoCommissionPanelProps> = ({
  token,
  leaderboard,
  isSupervisor,
  onNotify,
}) => {
  const [promos, setPromos] = useState<MarketingPromoCouponRecord[]>(PREVIEW_PROMOS);
  const [loading, setLoading] = useState(false);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<string | null>(null);

  // New Promo Form State
  const [code, setCode] = useState('');
  const [title, setTitle] = useState('');
  const [discountType, setDiscountType] = useState<'Free Install' | 'Percent' | 'Flat BDT'>(
    'Free Install'
  );
  const [value, setValue] = useState<number>(1500);
  const [validUntil, setValidUntil] = useState('2026-06-30');
  const [maxUses, setMaxUses] = useState<number>(100);
  const [creating, setCreating] = useState(false);

  // Commission Calculator State
  const [bdtPerActivation, setBdtPerActivation] = useState<number>(250);
  const [bdtPerHotLead, setBdtPerHotLead] = useState<number>(25);

  const loadPromos = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const state = await portalOpsApi.getState(token);
      if (state.promoCoupons) setPromos(state.promoCoupons);
    } catch {
      // keep fallback state
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadPromos();
  }, [loadPromos]);

  const commissionLedger = useMemo(() => {
    return leaderboard.map((row) => {
      const activationPay = row.converted * Math.max(0, bdtPerActivation);
      const hotBonus = row.hot * Math.max(0, bdtPerHotLead);
      const totalCommission = activationPay + hotBonus;
      return {
        ...row,
        activationPay,
        hotBonus,
        totalCommission,
      };
    });
  }, [leaderboard, bdtPerActivation, bdtPerHotLead]);

  const totalPayoutBdt = useMemo(
    () => commissionLedger.reduce((sum, r) => sum + r.totalCommission, 0),
    [commissionLedger]
  );

  const totalConverted = useMemo(
    () => commissionLedger.reduce((sum, r) => sum + r.converted, 0),
    [commissionLedger]
  );

  function handleCopyPromo(promoCode: string) {
    void navigator.clipboard.writeText(promoCode);
    setCopiedCode(promoCode);
    onNotify(`Copied promo code "${promoCode}" to clipboard.`);
    setTimeout(() => setCopiedCode(null), 1800);
  }

  async function handleCreatePromo(e: React.FormEvent) {
    e.preventDefault();
    const cleaned = code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
    if (cleaned.length < 3 || !title.trim()) {
      onNotify('Enter a valid promo code (3+ letters/numbers) and campaign title.');
      return;
    }

    if (!token) {
      const previewItem: MarketingPromoCouponRecord = {
        id: `promo-${Date.now()}`,
        code: cleaned,
        title: title.trim(),
        discountType,
        value: Math.max(0, Number(value) || 0),
        validUntil,
        maxUses: Math.max(1, Number(maxUses) || 50),
        usedCount: 0,
        status: 'Active',
        createdBy: 'Marketing Preview',
        createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
      };
      setPromos((prev) => [previewItem, ...prev]);
      setCode('');
      setTitle('');
      onNotify(`Promo coupon "${cleaned}" launched (preview mode).`);
      return;
    }

    setCreating(true);
    try {
      const res = await portalOpsApi.createPromoCoupon(token, {
        code: cleaned,
        title: title.trim(),
        discountType,
        value: Math.max(0, Number(value) || 0),
        validUntil,
        maxUses: Math.max(1, Number(maxUses) || 50),
      });
      setPromos(res.promoCoupons || [res.promo, ...promos]);
      setCode('');
      setTitle('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create promo coupon');
    } finally {
      setCreating(false);
    }
  }

  async function handleTogglePromo(item: MarketingPromoCouponRecord) {
    if (!token) {
      setPromos((prev) =>
        prev.map((p) =>
          p.id === item.id ? { ...p, status: p.status === 'Active' ? 'Paused' : 'Active' } : p
        )
      );
      onNotify(
        `Promo "${item.code}" ${item.status === 'Active' ? 'paused' : 'activated'} (preview).`
      );
      return;
    }
    setBusyId(item.id);
    try {
      const res = await portalOpsApi.togglePromoCoupon(token, item.id);
      setPromos(res.promoCoupons || promos.map((p) => (p.id === item.id ? res.promo : p)));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update promo status');
    } finally {
      setBusyId(null);
    }
  }

  function handleExportCommissionCsv() {
    const headers = [
      'Executive',
      'Collected Leads',
      'Hot Prospects',
      'Activated Sales',
      'Conversion %',
      'Activation Commission (BDT)',
      'Hot Lead Bonus (BDT)',
      'Total Payout (BDT)',
    ];
    const lines = [
      headers.map(csvSafeCell).join(','),
      ...commissionLedger.map((r) =>
        [
          r.name,
          r.collected,
          r.hot,
          r.converted,
          `${r.convRate}%`,
          r.activationPay,
          r.hotBonus,
          r.totalCommission,
        ]
          .map(csvSafeCell)
          .join(',')
      ),
    ];
    const blob = new Blob([`\uFEFF${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `marketing-commission-sheet-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
    onNotify(`Exported commission ledger for ${commissionLedger.length} executives.`);
  }

  return (
    <div className="space-y-5">
      {/* SECTION 1: PROMO COUPON CAMPAIGN DESK */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Tag className="h-4 w-4 text-cyan-400" />
              <h3 className="text-sm font-bold text-slate-100">
                Promo Coupon & Referral Offer Manager
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Launch area promo codes (Zero OTC, % discount, or flat BDT off) for field sales teams & client onboarding.
            </p>
          </div>
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadPromos()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs font-semibold text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Sync</span>
          </button>
        </div>

        <form
          onSubmit={handleCreatePromo}
          className="mt-3 grid grid-cols-1 gap-2.5 rounded-lg border border-slate-800 bg-[#080d18] p-3 md:grid-cols-6"
        >
          <input
            type="text"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="Code (e.g. EIDFREE)"
            maxLength={24}
            className="rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 font-mono text-xs font-bold uppercase text-cyan-300 placeholder-slate-500"
          />
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Campaign title (e.g. Eid Free Install)"
            maxLength={90}
            className="rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 md:col-span-2"
          />
          <select
            value={discountType}
            onChange={(e) =>
              setDiscountType(e.target.value as 'Free Install' | 'Percent' | 'Flat BDT')
            }
            className="rounded-md border border-slate-700 bg-[#0d1526] px-2 py-1.5 text-xs text-slate-200"
          >
            <option value="Free Install">Free Install (OTC)</option>
            <option value="Percent">% Discount</option>
            <option value="Flat BDT">Flat BDT Off</option>
          </select>
          <div className="grid grid-cols-2 gap-1.5">
            <input
              type="number"
              min={0}
              max={50000}
              value={value}
              onChange={(e) => setValue(Number(e.target.value))}
              title="Discount value"
              className="rounded-md border border-slate-700 bg-[#0d1526] px-2 py-1.5 font-mono text-xs text-slate-200"
            />
            <input
              type="number"
              min={1}
              max={10000}
              value={maxUses}
              onChange={(e) => setMaxUses(Number(e.target.value))}
              title="Max redemptions"
              className="rounded-md border border-slate-700 bg-[#0d1526] px-2 py-1.5 font-mono text-xs text-slate-200"
            />
          </div>
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={validUntil}
              onChange={(e) => setValidUntil(e.target.value)}
              className="w-full rounded-md border border-slate-700 bg-[#0d1526] px-2 py-1.5 font-mono text-[11px] text-slate-200"
            />
            <button
              type="submit"
              disabled={creating}
              className="inline-flex items-center gap-1 rounded-md bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Launch</span>
            </button>
          </div>
        </form>

        <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
          {promos.map((item) => {
            const isActive = item.status === 'Active';
            const pct = Math.min(100, Math.round((item.usedCount / Math.max(1, item.maxUses)) * 100));
            return (
              <div
                key={item.id}
                className="rounded-lg border border-slate-800 bg-[#080d18] p-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold tracking-wider text-cyan-300">
                        {item.code}
                      </span>
                      <span
                        className={`font-mono text-[10px] font-bold uppercase ${
                          isActive ? 'text-emerald-400' : 'text-slate-500'
                        }`}
                      >
                        {item.status}
                      </span>
                    </div>
                    <div className="mt-0.5 text-xs font-medium text-slate-200">{item.title}</div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleCopyPromo(item.code)}
                      className="rounded border border-slate-700 bg-[#0d1526] p-1.5 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300"
                      title="Copy promo code"
                    >
                      {copiedCode === item.code ? (
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                      ) : (
                        <Copy className="h-3.5 w-3.5" />
                      )}
                    </button>
                    <button
                      type="button"
                      disabled={busyId === item.id}
                      onClick={() => void handleTogglePromo(item)}
                      className="rounded border border-slate-700 bg-[#0d1526] p-1.5 text-slate-300 hover:border-amber-500/50 hover:text-amber-300"
                      title={isActive ? 'Pause promo' : 'Resume promo'}
                    >
                      {isActive ? (
                        <Pause className="h-3.5 w-3.5" />
                      ) : (
                        <Play className="h-3.5 w-3.5" />
                      )}
                    </button>
                  </div>
                </div>

                <div className="mt-2.5 flex items-center justify-between font-mono text-[11px] text-slate-400 tabular-nums">
                  <span className="font-semibold text-emerald-300">
                    {item.discountType === 'Free Install'
                      ? `Free OTC (৳${item.value.toLocaleString()})`
                      : item.discountType === 'Percent'
                        ? `${item.value}% Off`
                        : `৳${item.value.toLocaleString()} Off`}
                  </span>
                  <span>Expires: {item.validUntil}</span>
                </div>

                <div className="mt-2">
                  <div className="flex justify-between font-mono text-[10px] text-slate-500 tabular-nums">
                    <span>Redemptions</span>
                    <span>
                      {item.usedCount} / {item.maxUses} ({pct}%)
                    </span>
                  </div>
                  <div className="mt-1 h-1.5 w-full overflow-hidden rounded bg-slate-800">
                    <div
                      className={`h-full ${isActive ? 'bg-cyan-500' : 'bg-slate-600'}`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* SECTION 2: MARKETING EXECUTIVE COMMISSION & PAYOUT LEDGER */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Wallet className="h-4 w-4 text-emerald-400" />
              <h3 className="text-sm font-bold text-slate-100">
                Field Executive Sales Commission & Payout Sheet
              </h3>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Auto-calculated from verified activated fiber sales and hot lead captures.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1 text-xs text-slate-300">
              <span>Per Activation (৳)</span>
              <input
                type="number"
                min={0}
                max={5000}
                disabled={!isSupervisor}
                value={bdtPerActivation}
                onChange={(e) => setBdtPerActivation(Number(e.target.value) || 0)}
                className="w-16 rounded border border-slate-700 bg-[#0d1526] px-1.5 py-0.5 font-mono text-xs font-bold text-emerald-300 text-right tabular-nums"
              />
            </label>
            <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1 text-xs text-slate-300">
              <span>Hot Lead Bonus (৳)</span>
              <input
                type="number"
                min={0}
                max={1000}
                disabled={!isSupervisor}
                value={bdtPerHotLead}
                onChange={(e) => setBdtPerHotLead(Number(e.target.value) || 0)}
                className="w-14 rounded border border-slate-700 bg-[#0d1526] px-1.5 py-0.5 font-mono text-xs font-bold text-amber-300 text-right tabular-nums"
              />
            </label>
            <button
              type="button"
              onClick={handleExportCommissionCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/40 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-900/50 whitespace-nowrap shrink-0"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Export Payout CSV</span>
            </button>
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
          <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
            <div className="text-[11px] font-semibold uppercase text-slate-400">
              Total Commission Payable
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-emerald-400 tabular-nums">
              ৳ {totalPayoutBdt.toLocaleString()}
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
            <div className="text-[11px] font-semibold uppercase text-slate-400">
              Verified Activated Sales
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-cyan-300 tabular-nums">
              {totalConverted} IDs
            </div>
          </div>
          <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
            <div className="text-[11px] font-semibold uppercase text-slate-400">
              Active Field Executives
            </div>
            <div className="mt-1 font-mono text-lg font-bold text-slate-100 tabular-nums">
              {commissionLedger.length} Staff
            </div>
          </div>
        </div>

        <div className="mt-3 overflow-x-auto rounded-lg border border-slate-800">
          <table className="w-full border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#080d18] font-mono text-[11px] uppercase text-slate-400">
                <th className="px-3 py-2">Executive</th>
                <th className="px-3 py-2 text-right">Leads</th>
                <th className="px-3 py-2 text-right">Hot</th>
                <th className="px-3 py-2 text-right">Activated</th>
                <th className="px-3 py-2 text-right">Conv. Rate</th>
                <th className="px-3 py-2 text-right">Sales Pay</th>
                <th className="px-3 py-2 text-right">Hot Bonus</th>
                <th className="px-3 py-2 text-right">Total Payout</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80 font-mono tabular-nums">
              {commissionLedger.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-3 py-6 text-center font-sans text-slate-500">
                    No executive lead activity recorded yet.
                  </td>
                </tr>
              ) : (
                commissionLedger.map((row, idx) => (
                  <tr key={row.id} className="hover:bg-slate-900/60">
                    <td className="px-3 py-2 font-sans font-semibold text-slate-100">
                      <span className="inline-flex items-center gap-1.5">
                        {idx === 0 && <Award className="h-3.5 w-3.5 text-amber-400" />}
                        <span>{row.name}</span>
                      </span>
                    </td>
                    <td className="px-3 py-2 text-right text-slate-300">{row.collected}</td>
                    <td className="px-3 py-2 text-right text-amber-300">{row.hot}</td>
                    <td className="px-3 py-2 text-right font-bold text-cyan-300">{row.converted}</td>
                    <td className="px-3 py-2 text-right text-slate-300">{row.convRate}%</td>
                    <td className="px-3 py-2 text-right text-slate-200">
                      ৳{row.activationPay.toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-right text-slate-300">
                      ৳{row.hotBonus.toLocaleString()}
                    </td>
                    <td className="px-3 py-2 text-right font-bold text-emerald-400">
                      ৳{row.totalCommission.toLocaleString()}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Download,
  Percent,
  Save,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react';
import { portalOpsApi, ResellerCreditPolicyRecord } from '../api/client';
import { useLanguage } from '../contexts/LanguageContext';
import type { BillingTransaction, PackagePlan, Subscriber } from '../types';

interface ResellerCreditAndStatementPanelProps {
  token: string | null;
  resellerId: string;
  brandName: string;
  zone: string;
  walletBalance: number;
  overdraftLimit: number;
  totalProfitEarned: number;
  subscribers: Subscriber[];
  packages: PackagePlan[];
  transactions: BillingTransaction[];
  onNotify: (msg: string) => void;
  onAutoFreezeChange?: (frozen: boolean, reason: string) => void;
}

export const ResellerCreditAndStatementPanel: React.FC<ResellerCreditAndStatementPanelProps> = ({
  token,
  resellerId,
  brandName,
  zone,
  walletBalance,
  overdraftLimit,
  totalProfitEarned,
  subscribers,
  packages,
  transactions,
  onNotify,
  onAutoFreezeChange,
}) => {
  const { t } = useLanguage();
  const [policy, setPolicy] = useState<ResellerCreditPolicyRecord>({
    resellerId,
    creditLimitBdt: Math.max(overdraftLimit || 15000, 15000),
    autoFreezeEnabled: true,
    customRetailMarginPct: 18,
    updatedBy: 'Head Ops',
    updatedAt: new Date().toISOString(),
  });
  const [marginDraft, setMarginDraft] = useState('18');
  const [saving, setSaving] = useState(false);
  const [exportingPdf, setExportingPdf] = useState(false);

  useEffect(() => {
    if (!token) return;
    let active = true;
    portalOpsApi
      .getState(token)
      .then((res) => {
        if (!active) return;
        const found = res.resellerPolicy || res.resellerPolicies?.[resellerId];
        if (found) {
          setPolicy(found);
          setMarginDraft(String(found.customRetailMarginPct));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token, resellerId]);

  // Credit exposure = negative wallet deficit + pending wholesale due exposure
  const creditLimit = Math.max(1000, policy.creditLimitBdt || overdraftLimit || 25000);
  const currentDeficit = Math.max(0, -walletBalance);
  const remainingCreditHeadroom = Math.max(0, creditLimit - currentDeficit);
  const creditUtilizationPct = Math.min(100, Math.round((currentDeficit / creditLimit) * 100));
  const isAutoFrozen = policy.autoFreezeEnabled && currentDeficit >= creditLimit;

  useEffect(() => {
    onAutoFreezeChange?.(
      isAutoFrozen,
      isAutoFrozen
        ? `Credit ceiling (৳${creditLimit.toLocaleString()}) reached — Auto-Freeze active. Top up wallet to unlock activations.`
        : ''
    );
  }, [isAutoFrozen, creditLimit, onAutoFreezeChange]);

  const activeMarginPct = Math.max(5, Math.min(45, Number(marginDraft) || policy.customRetailMarginPct));

  const projectedPlanRows = useMemo(
    () =>
      packages.slice(0, 4).map((pkg) => {
        const wholesale = Math.max(50, Math.round(pkg.monthlyFee * (1 - activeMarginPct / 100)));
        const profit = Math.max(0, pkg.monthlyFee - wholesale);
        return {
          id: pkg.id,
          name: pkg.name,
          speedMbps: pkg.speedMbps,
          retailFee: pkg.monthlyFee,
          wholesale,
          profit,
        };
      }),
    [packages, activeMarginPct]
  );

  async function handleSaveMargin(e: React.FormEvent) {
    e.preventDefault();
    const clamped = Math.max(5, Math.min(45, Math.round(Number(marginDraft) || 18)));
    if (!token) {
      setPolicy((prev) => ({ ...prev, customRetailMarginPct: clamped }));
      onNotify(`Retail package margin updated to ${clamped}% (preview).`);
      return;
    }
    setSaving(true);
    try {
      const res = await portalOpsApi.updateResellerPolicy(token, {
        resellerId,
        customRetailMarginPct: clamped,
      });
      setPolicy(res.resellerPolicy);
      setMarginDraft(String(res.resellerPolicy.customRetailMarginPct));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save retail margin');
    } finally {
      setSaving(false);
    }
  }

  async function handleDownloadStatementPdf() {
    setExportingPdf(true);
    try {
      const { jsPDF } = await import('jspdf');
      const autoTableMod = await import('jspdf-autotable');
      const autoTable = autoTableMod.default;

      const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });
      const monthLabel = new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' });
      const activeSubsCount = subscribers.filter((s) => s.status === 'Active').length;
      const totalMonthlyRetail = subscribers.reduce((sum, s) => sum + (s.monthlyFee || 0), 0);
      const estMonthlyCommission = Math.round(totalMonthlyRetail * (policy.customRetailMarginPct / 100));

      // Header bar
      doc.setFillColor(13, 21, 38);
      doc.rect(0, 0, 595, 84, 'F');
      doc.setTextColor(240, 249, 255);
      doc.setFontSize(16);
      doc.text(`${brandName} — Monthly Commission & Wallet Statement`, 36, 36);
      doc.setFontSize(10);
      doc.setTextColor(148, 163, 184);
      doc.text(
        `Zone: ${zone || 'Assigned POP'}  |  Period: ${monthLabel}  |  Generated: ${new Date().toLocaleString()}`,
        36,
        58
      );

      // Summary KPIs
      doc.setTextColor(15, 23, 42);
      doc.setFontSize(11);
      doc.text('Account Summary', 36, 112);

      autoTable(doc, {
        startY: 120,
        head: [['Metric', 'Value', 'Policy / Status']],
        body: [
          ['Current Wallet Balance', `BDT ${walletBalance.toLocaleString()}`, isAutoFrozen ? 'AUTO-FROZEN' : 'Active'],
          ['Credit Ceiling & Headroom', `Limit BDT ${creditLimit.toLocaleString()}`, `Remaining BDT ${remainingCreditHeadroom.toLocaleString()}`],
          ['Active Zone Subscribers', `${activeSubsCount} / ${subscribers.length}`, `Retail Margin ${policy.customRetailMarginPct}%`],
          ['Projected Monthly Commission', `BDT ${estMonthlyCommission.toLocaleString()}`, `Lifetime Profit BDT ${totalProfitEarned.toLocaleString()}`],
        ],
        theme: 'grid',
        headStyles: { fillColor: [8, 145, 178], textColor: 255, fontSize: 9 },
        bodyStyles: { fontSize: 9, textColor: [30, 41, 59] },
        margin: { left: 36, right: 36 },
      });

      const afterSummaryY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 240;

      doc.setFontSize(11);
      doc.setTextColor(15, 23, 42);
      doc.text('Subscriber Billing & Margin Breakdown (Top 25)', 36, afterSummaryY + 24);

      autoTable(doc, {
        startY: afterSummaryY + 32,
        head: [['User ID', 'Subscriber', 'Package', 'Status', 'Retail (BDT)', 'Est. Profit']],
        body: subscribers.slice(0, 25).map((s) => {
          const margin = Math.round((s.monthlyFee || 0) * (policy.customRetailMarginPct / 100));
          return [
            s.userId,
            s.fullName,
            `${s.packageName} (${s.speedMbps}M)`,
            s.status,
            (s.monthlyFee || 0).toLocaleString(),
            margin.toLocaleString(),
          ];
        }),
        theme: 'striped',
        headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
        bodyStyles: { fontSize: 8, textColor: [30, 41, 59] },
        margin: { left: 36, right: 36 },
      });

      if (transactions.length > 0) {
        const afterSubsY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 460;
        if (afterSubsY < 680) {
          doc.setFontSize(11);
          doc.text('Recent Wallet / Collection Ledger', 36, afterSubsY + 24);
          autoTable(doc, {
            startY: afterSubsY + 32,
            head: [['Date', 'Subscriber', 'Gateway', 'Amount (BDT)', 'Trx ID']],
            body: transactions.slice(0, 10).map((tx) => [
              new Date(tx.createdAt).toLocaleDateString(),
              tx.subscriberName || tx.userId,
              tx.gateway,
              tx.amount.toLocaleString(),
              tx.trxId,
            ]),
            theme: 'grid',
            headStyles: { fillColor: [8, 145, 178], textColor: 255, fontSize: 8.5 },
            bodyStyles: { fontSize: 8 },
            margin: { left: 36, right: 36 },
          });
        }
      }

      const safeFile = brandName.toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '');
      doc.save(`${safeFile || 'reseller'}_monthly_statement_${new Date().toISOString().slice(0, 7)}.pdf`);
      onNotify(`Downloaded ${monthLabel} Commission & Wallet Statement PDF.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'PDF generation failed');
    } finally {
      setExportingPdf(false);
    }
  }

  return (
    <div className="noc-card rounded-xl p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
        <div>
          <h3 className="flex items-center gap-2 text-sm font-bold text-slate-100">
            {isAutoFrozen ? (
              <ShieldAlert className="h-4 w-4 text-rose-400" />
            ) : (
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
            )}
            <span>{t('res.creditTitle')}</span>
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Real-time credit ceiling protection, custom retail margin simulator, and 1-click PDF commission statement.
          </p>
        </div>

        <button
          type="button"
          disabled={exportingPdf}
          onClick={() => void handleDownloadStatementPdf()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/15 px-3.5 py-2 text-xs font-bold text-cyan-200 hover:bg-cyan-500/25 disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          <Download className="h-3.5 w-3.5" />
          <span>{exportingPdf ? 'Generating PDF...' : t('res.downloadPdf')}</span>
        </button>
      </div>

      {isAutoFrozen && (
        <div className="flex items-start gap-2.5 rounded-lg border border-rose-500/45 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
          <div>
            <strong className="font-bold">Credit Limit Auto-Freeze Active:</strong> Your negative wallet deficit has reached the ৳{creditLimit.toLocaleString()} ceiling. New customer activations are paused until balance is recharged.
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Left: Credit Headroom Meter */}
        <div className="rounded-lg border border-slate-800 bg-[#080d18] p-4 lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-semibold text-slate-200">Credit Limit Auto-Freeze Guard</span>
            <span
              className={`font-mono text-[11px] font-bold ${
                isAutoFrozen ? 'text-rose-400' : 'text-emerald-400'
              }`}
            >
              {isAutoFrozen ? 'FROZEN' : policy.autoFreezeEnabled ? 'GUARD ARMED' : 'MANUAL'}
            </span>
          </div>

          <div className="grid grid-cols-2 gap-3 font-mono text-xs tabular-nums">
            <div>
              <div className="text-[11px] text-slate-400">Credit Limit</div>
              <div className="mt-0.5 text-base font-bold text-slate-100">
                ৳{creditLimit.toLocaleString()}
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-400">Available Headroom</div>
              <div className="mt-0.5 text-base font-bold text-emerald-400">
                ৳{remainingCreditHeadroom.toLocaleString()}
              </div>
            </div>
          </div>

          <div className="space-y-1">
            <div className="flex justify-between font-mono text-[11px] text-slate-400 tabular-nums">
              <span>Credit Used: ৳{currentDeficit.toLocaleString()}</span>
              <span>{creditUtilizationPct}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded bg-slate-800">
              <div
                className={`h-full transition-all duration-300 ${
                  creditUtilizationPct >= 85
                    ? 'bg-rose-500'
                    : creditUtilizationPct >= 60
                      ? 'bg-amber-400'
                      : 'bg-emerald-400'
                }`}
                style={{ width: `${Math.max(4, creditUtilizationPct)}%` }}
              />
            </div>
          </div>
        </div>

        {/* Right: Custom Retail Margin Control */}
        <form
          onSubmit={handleSaveMargin}
          className="rounded-lg border border-slate-800 bg-[#080d18] p-4 lg:col-span-7 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 text-xs font-semibold text-slate-200">
              <Percent className="h-3.5 w-3.5 text-cyan-400" />
              <span>Custom Retail Margin ({activeMarginPct}%)</span>
            </div>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="5"
                max="45"
                value={marginDraft}
                onChange={(e) => setMarginDraft(e.target.value)}
                className="w-20 rounded border border-slate-700 bg-[#0d1526] px-2.5 py-1 font-mono text-xs text-slate-100 tabular-nums"
              />
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-1 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50 whitespace-nowrap"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? 'Saving...' : 'Save Margin'}</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
            {projectedPlanRows.map((row) => (
              <div
                key={row.id}
                className="rounded border border-slate-800 bg-[#0d1526] p-2.5 font-mono text-[11px] tabular-nums"
              >
                <div className="truncate font-sans text-xs font-semibold text-slate-200">{row.name}</div>
                <div className="mt-1 text-slate-400">Retail: ৳{row.retailFee}</div>
                <div className="text-emerald-400">Profit: +৳{row.profit}</div>
              </div>
            ))}
          </div>
        </form>
      </div>
    </div>
  );
};

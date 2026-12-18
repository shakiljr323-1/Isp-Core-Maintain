import React, { useMemo, useState } from 'react';
import { CheckCircle2, FileText, Printer, QrCode, Receipt, X } from 'lucide-react';
import { ThermalReceiptBrandingRecord } from '../api/client';
import { BillingTransaction, IspProfile, Subscriber } from '../types';
import { RECEIPT_BRANDING_STORAGE_KEY } from './MasterOpsGovernanceHub';

interface InvoiceModalProps {
  open: boolean;
  subscriber?: Subscriber | null;
  transaction?: BillingTransaction | null;
  allTransactions: BillingTransaction[];
  ispProfile?: IspProfile;
  resellerBrand?: {
    brandName?: string;
    phone?: string;
    senderId?: string;
    zone?: string;
  } | null;
  receiptBranding?: ThermalReceiptBrandingRecord | null;
  onClose: () => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  open,
  subscriber,
  transaction,
  allTransactions,
  ispProfile,
  resellerBrand,
  receiptBranding: propReceiptBranding,
  onClose,
}) => {
  const [printMode, setPrintMode] = useState<'a4' | 'pos80'>('a4');

  const customBranding = useMemo<ThermalReceiptBrandingRecord | null>(() => {
    if (propReceiptBranding) return propReceiptBranding;
    if (!open || typeof window === 'undefined') return null;
    try {
      const raw = window.localStorage.getItem(RECEIPT_BRANDING_STORAGE_KEY);
      if (raw) return JSON.parse(raw) as ThermalReceiptBrandingRecord;
    } catch {
      // ignore invalid cache
    }
    return null;
  }, [open, propReceiptBranding]);

  if (!open) return null;

  const targetUid = transaction?.userId || subscriber?.userId || '';
  const history = allTransactions.filter((t) => t.userId === targetUid).slice(0, 6);
  const isWhiteLabelReseller = Boolean(resellerBrand?.brandName || subscriber?.resellerBrandName);
  const effectiveBrandName = isWhiteLabelReseller
    ? resellerBrand?.brandName || subscriber?.resellerBrandName || ispProfile?.companyName || 'Alo Communications Limited'
    : customBranding?.headerTitle || ispProfile?.companyName || 'Alo Communications Limited';
  const paperWidthMm: 80 | 58 = customBranding?.paperWidthMm === 58 ? 58 : 80;
  const receiptDateStr = new Date(transaction?.createdAt || Date.now()).toLocaleString();
  const paidAmt = transaction?.amount ?? subscriber?.monthlyFee ?? 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
      <div
        className={`print-only-sheet max-h-[92vh] w-full overflow-y-auto rounded-xl border border-slate-700 bg-[#0d1526] text-slate-100 shadow-2xl ${
          printMode === 'pos80'
            ? paperWidthMm === 58
              ? 'max-w-[270px] thermal-58mm-receipt'
              : 'max-w-[360px] thermal-80mm-receipt'
            : 'max-w-2xl'
        }`}
      >
        <div className="no-print flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-5 py-3.5">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100">
              {printMode === 'pos80'
                ? `${paperWidthMm}mm POS Receipt — ${targetUid}`
                : `Printable Invoice — ${targetUid}`}
            </h3>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex rounded-lg border border-slate-700 bg-[#080d18] p-0.5 text-[11px]">
              <button
                type="button"
                onClick={() => setPrintMode('a4')}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 font-semibold whitespace-nowrap ${
                  printMode === 'a4' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <FileText className="h-3 w-3" />
                <span>A4</span>
              </button>
              <button
                type="button"
                onClick={() => setPrintMode('pos80')}
                className={`inline-flex items-center gap-1 rounded px-2 py-1 font-semibold whitespace-nowrap ${
                  printMode === 'pos80' ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                <Receipt className="h-3 w-3" />
                <span>{paperWidthMm}mm POS</span>
              </button>
            </div>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>{printMode === 'pos80' ? `Print ${paperWidthMm}mm` : 'Print / PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {printMode === 'pos80' ? (
          <div
            className={`bg-white font-mono leading-relaxed text-slate-900 ${
              paperWidthMm === 58 ? 'p-3.5 text-[10px]' : 'p-5 text-[11px]'
            }`}
          >
            <div className="border-b border-dashed border-slate-400 pb-3 text-center">
              <div className="text-sm font-bold uppercase tracking-wide">{effectiveBrandName}</div>
              {!isWhiteLabelReseller && customBranding?.subtitle && (
                <div className="text-[10px] text-slate-600">{customBranding.subtitle}</div>
              )}
              {!isWhiteLabelReseller && customBranding?.addressLine && (
                <div className="text-[9px] text-slate-500">{customBranding.addressLine}</div>
              )}
              <div className="text-[10px] text-slate-600">
                {isWhiteLabelReseller
                  ? `${resellerBrand?.zone || 'Authorized Zone Partner'}${resellerBrand?.phone ? ` · ${resellerBrand.phone}` : ''}`
                  : `Hotline: ${customBranding?.hotline || ispProfile?.hotline || '16715'} · ${ispProfile?.portalUrl || 'portal.alobd.com'}`}
              </div>
              <div className="mt-1 text-[10px] font-bold uppercase">
                *** BROADBAND PAYMENT RECEIPT ***
              </div>
            </div>

            <div className="space-y-1 border-b border-dashed border-slate-400 py-3">
              <div className="flex justify-between">
                <span>Receipt #:</span>
                <span className="font-bold">{transaction?.trxId || `POS-${targetUid}`}</span>
              </div>
              <div className="flex justify-between">
                <span>Date:</span>
                <span>{receiptDateStr}</span>
              </div>
              <div className="flex justify-between">
                <span>User ID:</span>
                <span className="font-bold">{targetUid}</span>
              </div>
              {subscriber && (
                <>
                  <div className="flex justify-between">
                    <span>Name:</span>
                    <span className="max-w-[175px] truncate text-right font-semibold">
                      {subscriber.fullName}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span>PPPoE:</span>
                    <span>{subscriber.pppoeUsername}</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Package:</span>
                    <span>
                      {subscriber.packageName} ({subscriber.speedMbps}M)
                    </span>
                  </div>
                </>
              )}
              <div className="flex justify-between">
                <span>Method:</span>
                <span className="font-bold">{transaction?.gateway || 'Cash / Counter'}</span>
              </div>
            </div>

            <div className="space-y-1 border-b border-dashed border-slate-400 py-3 tabular-nums">
              <div className="flex justify-between">
                <span>Monthly Plan Fee</span>
                <span>BDT {(subscriber?.monthlyFee ?? paidAmt).toLocaleString()}</span>
              </div>
              <div className="flex justify-between text-xs font-bold">
                <span>PAID AMOUNT</span>
                <span>BDT {paidAmt.toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>Remaining Due</span>
                <span>BDT {(subscriber?.dueAmount ?? 0).toLocaleString()}</span>
              </div>
              <div className="flex justify-between">
                <span>Next Expiry</span>
                <span className="font-bold">{subscriber?.nextBillingDate || 'Updated'}</span>
              </div>
            </div>

            <div className="pt-3 text-center text-[10px] text-slate-600">
              <div className="font-bold text-slate-900">
                STATUS: {transaction?.reversed ? 'REVERSED' : 'PAID & VERIFIED'}
              </div>
              {(customBranding ? customBranding.showQrCode : true) && (
                <div className="mx-auto my-2 inline-flex flex-col items-center rounded border border-slate-300 px-2.5 py-1.5">
                  <QrCode className="h-11 w-11 text-slate-900" />
                  <span className="mt-0.5 text-[8px] font-bold tracking-wider text-slate-800">
                    VERIFY: {transaction?.trxId || targetUid}
                  </span>
                </div>
              )}
              <div className="mt-1">
                {customBranding?.footerNote ||
                  'MikroTik PPPoE auto-sync active. Thank you for staying connected!'}
              </div>
            </div>
          </div>
        ) : (
        <div className="space-y-6 p-6">
          {/* Invoice Header */}
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-5">
            <div>
              <div className="font-display text-xl font-bold text-cyan-300">{effectiveBrandName}</div>
              {isWhiteLabelReseller ? (
                <>
                  <div className="mt-1 text-xs text-slate-400">
                    Authorized Broadband Partner
                    {resellerBrand?.zone ? ` · ${resellerBrand.zone}` : ''}
                    {resellerBrand?.phone ? ` · Hotline: ${resellerBrand.phone}` : ''}
                  </div>
                  {resellerBrand?.senderId && (
                    <div className="font-mono text-[11px] text-slate-500">
                      SMS Sender ID: {resellerBrand.senderId}
                    </div>
                  )}
                </>
              ) : (
                <>
                  <div className="mt-1 text-xs text-slate-400">
                    {ispProfile?.portalUrl || 'https://portal.alobd.com'} · Hotline:{' '}
                    {ispProfile?.hotline || '16715'}
                  </div>
                  <div className="text-xs text-slate-400">
                    Support: {ispProfile?.supportEmail || 'info@alobd.com'}
                  </div>
                </>
              )}
            </div>
            <div className="text-right font-mono text-xs">
              <div className="text-sm font-bold text-slate-100">
                INVOICE #{transaction?.trxId || `INV-${targetUid}`}
              </div>
              <div className="mt-1 text-slate-400">
                Issued: {new Date(transaction?.createdAt || Date.now()).toLocaleDateString()}
              </div>
              <div className="mt-1 inline-flex items-center gap-1 font-semibold text-emerald-400">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>{subscriber?.dueAmount === 0 ? 'PAID / ACTIVE' : 'STATEMENT'}</span>
              </div>
            </div>
          </div>

          {/* Subscriber Billing Metadata */}
          {subscriber && (
            <div className="grid grid-cols-1 gap-4 rounded-lg border border-slate-800 bg-[#090f1d] p-4 text-xs sm:grid-cols-2">
              <div className="space-y-1">
                <div className="text-slate-400">Billed To</div>
                <div className="text-sm font-bold text-slate-100">{subscriber.fullName}</div>
                <div className="font-mono text-cyan-400">
                  ID: {subscriber.userId} · {subscriber.phone}
                </div>
                <div className="text-slate-400">{subscriber.address}</div>
              </div>
              <div className="space-y-1 sm:text-right">
                <div className="text-slate-400">Service Specification</div>
                <div className="font-semibold text-slate-100">
                  {subscriber.packageName} ({subscriber.speedMbps} Mbps)
                </div>
                <div className="font-mono text-slate-400">
                  PPPoE: {subscriber.pppoeUsername} · VLAN {subscriber.vlanId}
                </div>
                <div className="font-mono text-slate-400">
                  Next Billing Date: {subscriber.nextBillingDate}
                </div>
              </div>
            </div>
          )}

          {/* Line Items */}
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 font-medium">Description</th>
                <th className="py-2 font-medium">Gateway / Reference</th>
                <th className="py-2 text-right font-medium">Amount (BDT)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              <tr>
                <td className="py-3 font-medium text-slate-100">
                  {transaction?.reason || `${subscriber?.packageName || 'Broadband'} Monthly Fiber Subscription`}
                </td>
                <td className="py-3 font-mono text-slate-400">
                  {transaction?.gateway || 'Monthly Billing'} · {transaction?.trxId || targetUid}
                </td>
                <td className="py-3 text-right font-mono font-bold text-cyan-300 tabular-nums">
                  ৳{(transaction?.amount ?? subscriber?.monthlyFee ?? 0).toLocaleString()}
                </td>
              </tr>
            </tbody>
          </table>

          {/* Summary Totals */}
          <div className="flex justify-end">
            <div className="w-64 space-y-1.5 rounded-lg border border-slate-800 bg-[#090f1d] p-3.5 text-xs">
              <div className="flex justify-between">
                <span className="text-slate-400">Monthly Plan Fee</span>
                <span className="font-mono tabular-nums">
                  ৳{(subscriber?.monthlyFee ?? transaction?.amount ?? 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Wallet Advance</span>
                <span className="font-mono text-emerald-400 tabular-nums">
                  ৳{(subscriber?.walletBalance ?? 0).toLocaleString()}
                </span>
              </div>
              <div className="flex justify-between border-t border-slate-800 pt-1.5 font-bold">
                <span className="text-slate-200">Current Due Balance</span>
                <span className="font-mono text-amber-400 tabular-nums">
                  ৳{(subscriber?.dueAmount ?? 0).toLocaleString()}
                </span>
              </div>
            </div>
          </div>

          {/* Payment History */}
          {history.length > 0 && (
            <div>
              <div className="mb-2 text-xs font-semibold uppercase tracking-wider text-slate-400">
                Recent Payment History ({targetUid})
              </div>
              <div className="overflow-x-auto rounded-lg border border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#090f1d] text-slate-400">
                      <th className="px-3 py-2 font-medium">TrxID</th>
                      <th className="px-3 py-2 font-medium">Gateway</th>
                      <th className="px-3 py-2 font-medium">Date</th>
                      <th className="px-3 py-2 text-right font-medium">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70 font-mono tabular-nums">
                    {history.map((h) => (
                      <tr key={h.id}>
                        <td className="px-3 py-2 text-slate-200">{h.trxId}</td>
                        <td className="px-3 py-2 font-sans text-slate-300">
                          {h.gateway} · {h.type}
                        </td>
                        <td className="px-3 py-2 text-slate-400">
                          {new Date(h.createdAt).toLocaleDateString()}
                        </td>
                        <td className="px-3 py-2 text-right font-semibold text-emerald-400">
                          ৳{h.amount.toLocaleString()}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
        )}
      </div>
    </div>
  );
};

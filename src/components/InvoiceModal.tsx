import React from 'react';
import { CheckCircle2, Printer, Receipt, X } from 'lucide-react';
import { BillingTransaction, IspProfile, Subscriber } from '../types';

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
  onClose: () => void;
}

export const InvoiceModal: React.FC<InvoiceModalProps> = ({
  open,
  subscriber,
  transaction,
  allTransactions,
  ispProfile,
  resellerBrand,
  onClose,
}) => {
  if (!open) return null;

  const targetUid = transaction?.userId || subscriber?.userId || '';
  const history = allTransactions.filter((t) => t.userId === targetUid).slice(0, 6);
  const effectiveBrandName =
    resellerBrand?.brandName || subscriber?.resellerBrandName || ispProfile?.companyName || 'Alo Communications Limited';
  const isWhiteLabelReseller = Boolean(resellerBrand?.brandName || subscriber?.resellerBrandName);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4">
      <div className="print-only-sheet max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-xl border border-slate-700 bg-[#0d1526] text-slate-100 shadow-2xl">
        <div className="no-print flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2">
            <Receipt className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100">
              Printable Invoice & Payment History — {targetUid}
            </h3>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
            >
              <Printer className="h-3.5 w-3.5" />
              <span>Print / Save PDF</span>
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
      </div>
    </div>
  );
};

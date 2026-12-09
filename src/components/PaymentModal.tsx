import React, { useEffect, useState } from 'react';
import { CheckCircle2, CreditCard, Printer, Search, Smartphone, X } from 'lucide-react';
import { ispApi } from '../api/client';
import { BillingTransaction, PublicBillLookup } from '../types';

interface PaymentModalProps {
  open: boolean;
  initialUserId?: string;
  onClose: () => void;
  onSuccess?: () => void;
}

export const PaymentModal: React.FC<PaymentModalProps> = ({
  open,
  initialUserId = '',
  onClose,
  onSuccess,
}) => {
  const [userIdInput, setUserIdInput] = useState(initialUserId);
  const [lookup, setLookup] = useState<PublicBillLookup | null>(null);
  const [lookupError, setLookupError] = useState('');
  const [lookingUp, setLookingUp] = useState(false);

  const [gateway, setGateway] = useState<'bKash' | 'Nagad' | 'Rocket'>('bKash');
  const [mobileNumber, setMobileNumber] = useState('017');
  const [amount, setAmount] = useState<string>('');
  const [walletPin, setWalletPin] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [payError, setPayError] = useState('');
  const [receipt, setReceipt] = useState<{
    transaction: BillingTransaction;
    nextBillingDate: string;
    remainingDue: number;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setReceipt(null);
    setPayError('');
    setLookupError('');
    if (initialUserId) {
      setUserIdInput(initialUserId);
      void handleLookup(initialUserId);
    }
  }, [open, initialUserId]);

  if (!open) return null;

  async function handleLookup(targetId?: string) {
    const queryId = (targetId ?? userIdInput).trim().toUpperCase();
    if (!queryId) return;
    setLookingUp(true);
    setLookupError('');
    setLookup(null);
    try {
      const data = await ispApi.lookupBillByUserId(queryId);
      setLookup(data);
      setAmount(String(data.dueAmount > 0 ? data.dueAmount : data.monthlyFee));
    } catch (err) {
      setLookupError(err instanceof Error ? err.message : 'Lookup failed');
    } finally {
      setLookingUp(false);
    }
  }

  async function handlePay(e: React.FormEvent) {
    e.preventDefault();
    if (!lookup) return;
    setPayError('');
    if (!/^01[3-9]\d{8}$/.test(mobileNumber.trim())) {
      setPayError('Enter a valid 11-digit bKash/Nagad/Rocket number (01XXXXXXXXX).');
      return;
    }
    if (walletPin.trim().length < 4) {
      setPayError(`Enter your 4–5 digit ${gateway} PIN to authorize payment.`);
      return;
    }
    setSubmitting(true);
    try {
      const res = await ispApi.payBillOnline({
        userId: lookup.userId,
        gateway,
        mobileNumber: mobileNumber.trim(),
        amount: Number(amount),
      });
      setReceipt({
        transaction: res.transaction,
        nextBillingDate: res.subscriber.nextBillingDate,
        remainingDue: res.subscriber.dueAmount,
      });
      onSuccess?.();
    } catch (err) {
      setPayError(err instanceof Error ? err.message : 'Payment failed');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="noc-card w-full max-w-lg rounded-xl text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2">
            <CreditCard className="h-4 w-4 text-cyan-400" />
            <h3 className="text-base font-bold text-slate-100">
              Online Bill Pay (bKash / Nagad / Rocket)
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close payment modal"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="p-6">
          {receipt ? (
            <div className="space-y-4">
              <div className="flex items-center gap-3 rounded-lg border border-emerald-500/30 bg-emerald-500/10 p-4">
                <CheckCircle2 className="h-6 w-6 shrink-0 text-emerald-400" />
                <div>
                  <div className="text-sm font-semibold text-emerald-200">
                    Payment Confirmed via {receipt.transaction.gateway}
                  </div>
                  <div className="text-xs text-emerald-300/80">
                    Subscriber line automatically verified & active on MikroTik.
                  </div>
                </div>
              </div>

              <div className="print-only-sheet thermal-80mm-receipt divide-y divide-slate-800 rounded-lg border border-slate-800 bg-[#090f1d] px-4 py-2 text-sm">
                <div className="hidden print:block py-2 text-center font-mono text-xs font-bold text-black">
                  BROADBAND 80mm POS RECEIPT
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-400">Transaction ID (TrxID)</span>
                  <span className="font-mono font-bold text-cyan-300">{receipt.transaction.trxId}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-400">Subscriber User ID</span>
                  <span className="font-mono font-semibold text-slate-100">{receipt.transaction.userId}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-400">Gateway</span>
                  <span className="font-mono font-semibold text-slate-100">{receipt.transaction.gateway}</span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-400">Paid Amount</span>
                  <span className="font-mono font-bold text-emerald-400 tabular-nums">
                    ৳{receipt.transaction.amount.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-400">Remaining Due</span>
                  <span className="font-mono font-semibold text-slate-100 tabular-nums">
                    ৳{receipt.remainingDue.toLocaleString()}
                  </span>
                </div>
                <div className="flex justify-between py-2">
                  <span className="text-slate-400">Next Billing Date</span>
                  <span className="font-mono font-semibold text-slate-100 tabular-nums">
                    {receipt.nextBillingDate}
                  </span>
                </div>
              </div>

              <div className="no-print grid grid-cols-2 gap-2.5">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2.5 text-xs font-semibold text-cyan-300 hover:border-cyan-500/40 whitespace-nowrap"
                >
                  <Printer className="h-3.5 w-3.5" />
                  <span>Print 80mm POS</span>
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="rounded-lg bg-cyan-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-cyan-500"
                >
                  Done
                </button>
              </div>
            </div>
          ) : (
            <div className="space-y-5">
              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  Subscriber User ID
                </label>
                <div className="mt-1.5 flex gap-2">
                  <input
                    type="text"
                    value={userIdInput}
                    onChange={(e) => setUserIdInput(e.target.value.toUpperCase())}
                    placeholder="e.g. FC-1001"
                    className="flex-1 rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-sm uppercase text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => handleLookup()}
                    disabled={lookingUp}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50"
                  >
                    <Search className="h-3.5 w-3.5" />
                    <span>{lookingUp ? 'Checking...' : 'Check Bill'}</span>
                  </button>
                </div>
                {lookupError && <p className="mt-1.5 text-xs text-rose-400">{lookupError}</p>}
              </div>

              {lookup && (
                <form onSubmit={handlePay} className="space-y-4 border-t border-slate-800 pt-4">
                  <div className="grid grid-cols-2 gap-3 rounded-lg border border-slate-800 bg-[#090f1d] p-3.5 text-xs">
                    <div>
                      <div className="text-slate-400">Subscriber</div>
                      <div className="mt-0.5 font-semibold text-slate-100">{lookup.maskedName}</div>
                      <div className="mt-0.5 text-slate-400">
                        {lookup.connectionType} · {lookup.speedMbps} Mbps
                      </div>
                    </div>
                    <div className="text-right">
                      <div className="text-slate-400">Current Due</div>
                      <div className="mt-0.5 font-mono text-lg font-bold text-amber-400 tabular-nums">
                        ৳{lookup.dueAmount.toLocaleString()}
                      </div>
                      <div className="text-slate-400">Bill Date: {lookup.nextBillingDate}</div>
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300">
                      Select Payment Gateway
                    </label>
                    <div className="mt-1.5 grid grid-cols-3 gap-2.5">
                      {(
                        [
                          { id: 'bKash', activeCls: 'border-[#E2136E] bg-[#E2136E] text-white' },
                          { id: 'Nagad', activeCls: 'border-[#F7941D] bg-[#F7941D] text-white' },
                          { id: 'Rocket', activeCls: 'border-[#8C3494] bg-[#8C3494] text-white' },
                        ] as const
                      ).map((gw) => (
                        <button
                          key={gw.id}
                          type="button"
                          onClick={() => setGateway(gw.id)}
                          className={`flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                            gateway === gw.id
                              ? gw.activeCls
                              : 'border-slate-700 bg-[#090f1d] text-slate-300 hover:border-slate-500'
                          }`}
                        >
                          <Smartphone className="h-3.5 w-3.5" />
                          <span>{gw.id}</span>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                    <div className="sm:col-span-2">
                      <label className="block text-xs font-semibold text-slate-300">
                        {gateway} Account Number
                      </label>
                      <input
                        type="tel"
                        required
                        value={mobileNumber}
                        onChange={(e) => setMobileNumber(e.target.value)}
                        placeholder="017XXXXXXXX"
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-slate-300">Amount (৳)</label>
                      <input
                        type="number"
                        min={50}
                        required
                        value={amount}
                        onChange={(e) => setAmount(e.target.value)}
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-sm text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-300">
                      {gateway} Wallet PIN / OTP Confirmation
                    </label>
                    <input
                      type="password"
                      required
                      maxLength={6}
                      value={walletPin}
                      onChange={(e) => setWalletPin(e.target.value)}
                      placeholder="•••••"
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-sm text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>

                  {payError && <p className="text-xs text-rose-400">{payError}</p>}

                  <button
                    type="submit"
                    disabled={submitting}
                    className={`w-full rounded-lg px-4 py-2.5 text-sm font-bold text-white transition-opacity disabled:opacity-60 ${
                      gateway === 'bKash'
                        ? 'bg-[#E2136E] hover:opacity-95'
                        : gateway === 'Nagad'
                          ? 'bg-[#F7941D] hover:opacity-95'
                          : 'bg-[#8C3494] hover:opacity-95'
                    }`}
                  >
                    {submitting
                      ? `Processing ${gateway} Payment...`
                      : `Pay ৳${Number(amount || 0).toLocaleString()} with ${gateway}`}
                  </button>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

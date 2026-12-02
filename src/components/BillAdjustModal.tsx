import React, { useEffect, useState } from 'react';
import { SlidersHorizontal, X } from 'lucide-react';
import { ispApi } from '../api/client';
import { Subscriber } from '../types';

interface BillAdjustModalProps {
  open: boolean;
  token: string;
  subscribers: Subscriber[];
  initialUserId?: string;
  onClose: () => void;
  onAdjusted: (message: string) => void;
  onPreviewAdjust?: (payload: {
    userId: string;
    direction: 'credit' | 'debit' | 'override';
    amount: number;
    nextBillingDate?: string;
    reason: string;
  }) => string;
}

export const BillAdjustModal: React.FC<BillAdjustModalProps> = ({
  open,
  token,
  subscribers,
  initialUserId = '',
  onClose,
  onAdjusted,
  onPreviewAdjust,
}) => {
  const [userId, setUserId] = useState(initialUserId || subscribers[0]?.userId || '');
  const [direction, setDirection] = useState<'credit' | 'debit' | 'override'>('credit');
  const [amount, setAmount] = useState('200');
  const [nextBillingDate, setNextBillingDate] = useState('');
  const [reason, setReason] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setReason('');
    const targetId = initialUserId || subscribers[0]?.userId || '';
    setUserId(targetId);
    const sub = subscribers.find((s) => s.userId === targetId);
    setNextBillingDate(sub?.nextBillingDate || '');
  }, [open, initialUserId, subscribers]);

  if (!open) return null;

  const selectedSub = subscribers.find((s) => s.userId === userId);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        userId,
        direction,
        amount: Number(amount),
        nextBillingDate: nextBillingDate || undefined,
        reason: reason.trim(),
      };
      if (!token && onPreviewAdjust) {
        const msg = onPreviewAdjust(payload);
        onAdjusted(msg);
      } else {
        await ispApi.adjustBill(token, payload);
        onAdjusted(`Manual bill adjustment applied to ${userId}.`);
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Adjustment failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="noc-card w-full max-w-md rounded-xl text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2">
            <SlidersHorizontal className="h-4 w-4 text-cyan-400" />
            <h3 className="text-base font-bold text-slate-100">Manual Bill Adjustment</h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-6">
          <div>
            <label className="block text-xs font-semibold text-slate-300">Subscriber User ID</label>
            <select
              value={userId}
              onChange={(e) => {
                setUserId(e.target.value);
                const sub = subscribers.find((s) => s.userId === e.target.value);
                if (sub) setNextBillingDate(sub.nextBillingDate);
              }}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-sm text-slate-100"
            >
              {subscribers.map((s) => (
                <option key={s.id} value={s.userId}>
                  {s.userId} · {s.fullName} (Due: ৳{s.dueAmount})
                </option>
              ))}
            </select>
          </div>

          {selectedSub && (
            <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#090f1d] px-3.5 py-2.5 text-xs">
              <span className="text-slate-400">Current Due / Wallet</span>
              <span className="font-mono font-semibold text-cyan-300 tabular-nums">
                Due ৳{selectedSub.dueAmount.toLocaleString()} · Wallet ৳
                {selectedSub.walletBalance.toLocaleString()}
              </span>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300">Adjustment Type</label>
            <div className="mt-1.5 grid grid-cols-3 gap-2 rounded-lg border border-slate-800 bg-[#090d16] p-1">
              {(
                [
                  { id: 'credit', label: 'Credit (-Due)' },
                  { id: 'debit', label: 'Add Charge' },
                  { id: 'override', label: 'Set Exact Due' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setDirection(item.id)}
                  className={`rounded-md px-2 py-1.5 text-xs font-semibold transition-colors ${
                    direction === item.id
                      ? 'bg-cyan-500/20 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300">Amount (৳)</label>
              <input
                type="number"
                min={0}
                required
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-sm text-slate-100 tabular-nums"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300">
                Billing Date (Optional)
              </label>
              <input
                type="date"
                value={nextBillingDate}
                onChange={(e) => setNextBillingDate(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300">
              Adjustment Reason (Audit Log)
            </label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Downtime rebate / Router installation fee"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-sm text-slate-100"
            />
          </div>

          {error && <p className="text-xs font-medium text-rose-400">{error}</p>}

          <div className="flex justify-end gap-3 border-t border-slate-800 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-300"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-cyan-600 px-5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60"
            >
              {saving ? 'Applying...' : 'Apply Adjustment'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

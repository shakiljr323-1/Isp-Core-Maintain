import React, { useEffect, useState } from 'react';
import { ArrowLeftRight, X } from 'lucide-react';
import { ispApi } from '../api/client';
import { PortalRole, StaffAccount, Subscriber } from '../types';

interface BalanceTransferModalProps {
  open: boolean;
  token: string;
  role: PortalRole;
  actorId?: string;
  systemWalletBalance?: number;
  staff: StaffAccount[];
  subscribers: Subscriber[];
  onClose: () => void;
  onTransferred: (message: string) => void;
  onPreviewTransfer?: (payload: {
    fromType: 'system' | 'staff';
    fromId: string;
    toType: 'system' | 'staff' | 'subscriber';
    toId: string;
    amount: number;
    reason: string;
  }) => string;
}

export const BalanceTransferModal: React.FC<BalanceTransferModalProps> = ({
  open,
  token,
  role,
  actorId,
  systemWalletBalance = 0,
  staff,
  subscribers,
  onClose,
  onTransferred,
  onPreviewTransfer,
}) => {
  const [fromType, setFromType] = useState<'system' | 'staff'>(
    role === 'system' ? 'system' : 'staff'
  );
  const [fromId, setFromId] = useState<string>(actorId || staff[0]?.id || '');
  const [toType, setToType] = useState<'staff' | 'subscriber' | 'system'>('subscriber');
  const [toId, setToId] = useState<string>(subscribers[0]?.userId || '');
  const [amount, setAmount] = useState('1000');
  const [reason, setReason] = useState('Wallet balance transfer');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setFromType(role === 'system' ? 'system' : 'staff');
    setFromId(role === 'system' ? 'system' : actorId || staff.find((s) => s.role === 'admin')?.id || '');
    setToType('subscriber');
    setToId(subscribers[0]?.userId || '');
  }, [open, role, actorId, staff, subscribers]);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError('');
    setSaving(true);
    try {
      const payload = {
        fromType,
        fromId: fromType === 'system' ? 'system' : fromId,
        toType,
        toId: toType === 'system' ? 'system' : toId,
        amount: Number(amount),
        reason: reason.trim(),
      };
      if (!token && onPreviewTransfer) {
        const msg = onPreviewTransfer(payload);
        onTransferred(msg);
      } else {
        const res = await ispApi.transferBalance(token, payload);
        onTransferred(
          `Transferred ৳${res.transaction.amount.toLocaleString()} (${res.transaction.trxId}).`
        );
      }
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Balance transfer failed');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 p-4">
      <div className="noc-card w-full max-w-md rounded-xl text-slate-100">
        <div className="flex items-center justify-between border-b border-slate-800 px-6 py-4">
          <div className="flex items-center gap-2">
            <ArrowLeftRight className="h-4 w-4 text-cyan-400" />
            <h3 className="text-base font-bold text-slate-100">Balance Transfer</h3>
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
            <label className="block text-xs font-semibold text-slate-300">Source Wallet</label>
            {role === 'system' ? (
              <select
                value={fromType === 'system' ? 'system' : fromId}
                onChange={(e) => {
                  if (e.target.value === 'system') {
                    setFromType('system');
                    setFromId('system');
                  } else {
                    setFromType('staff');
                    setFromId(e.target.value);
                  }
                }}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-sm text-slate-100"
              >
                <option value="system">
                  System Master Wallet (৳{systemWalletBalance.toLocaleString()})
                </option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.role}) · ৳{s.walletBalance.toLocaleString()}
                  </option>
                ))}
              </select>
            ) : (
              <div className="mt-1 rounded-lg border border-slate-800 bg-[#090f1d] px-3 py-2 text-sm font-medium text-slate-100">
                {staff.find((s) => s.id === fromId)?.fullName || 'My Admin Wallet'} · ৳
                {(staff.find((s) => s.id === fromId)?.walletBalance ?? 0).toLocaleString()}
              </div>
            )}
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300">Recipient Type</label>
            <div className="mt-1.5 grid grid-cols-3 gap-2 rounded-lg border border-slate-800 bg-[#090d16] p-1">
              <button
                type="button"
                onClick={() => {
                  setToType('subscriber');
                  setToId(subscribers[0]?.userId || '');
                }}
                className={`rounded-md px-2 py-1.5 text-xs font-semibold ${
                  toType === 'subscriber' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'
                }`}
              >
                Subscriber
              </button>
              <button
                type="button"
                onClick={() => {
                  setToType('staff');
                  setToId(staff[0]?.id || '');
                }}
                className={`rounded-md px-2 py-1.5 text-xs font-semibold ${
                  toType === 'staff' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'
                }`}
              >
                Reseller / Staff
              </button>
              <button
                type="button"
                onClick={() => {
                  setToType('system');
                  setToId('system');
                }}
                className={`rounded-md px-2 py-1.5 text-xs font-semibold ${
                  toType === 'system' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'
                }`}
              >
                System Wallet
              </button>
            </div>
          </div>

          {toType !== 'system' && (
            <div>
              <label className="block text-xs font-semibold text-slate-300">
                {toType === 'subscriber' ? 'Target Subscriber User ID' : 'Target Reseller / Staff Account'}
              </label>
              <select
                value={toId}
                onChange={(e) => setToId(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-sm text-slate-100"
              >
                {toType === 'subscriber'
                  ? subscribers.map((s) => (
                      <option key={s.id} value={s.userId}>
                        {s.userId} · {s.fullName} (Due: ৳{s.dueAmount})
                      </option>
                    ))
                  : staff.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.fullName} ({st.role}) · ৳{st.walletBalance.toLocaleString()}
                      </option>
                    ))}
              </select>
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-slate-300">Transfer Amount (৳)</label>
            <input
              type="number"
              min={10}
              required
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-sm text-slate-100 tabular-nums"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300">Transfer Note</label>
            <input
              type="text"
              required
              value={reason}
              onChange={(e) => setReason(e.target.value)}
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
              {saving ? 'Transferring...' : 'Confirm Transfer'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

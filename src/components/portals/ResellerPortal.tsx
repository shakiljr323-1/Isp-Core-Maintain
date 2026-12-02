import React, { useState } from 'react';
import {
  CreditCard,
  Power,
  Receipt,
  Send,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import { ispApi } from '../../api/client';
import {
  BillingTransaction,
  Subscriber,
  WorkspaceData,
} from '../../types';
import { EnterpriseNavKey } from '../EnterpriseSidebar';

interface ResellerPortalProps {
  token: string;
  activeNav: EnterpriseNavKey;
  data: WorkspaceData;
  onRefresh: () => void;
  onNotify: (msg: string) => void;
  onOpenNewSubscriber: () => void;
  onEditSubscriber: (sub: Subscriber) => void;
  onOpenInvoice: (sub: Subscriber | null, tx?: BillingTransaction | null) => void;
  onOpenAuth?: () => void;
}

export const ResellerPortal: React.FC<ResellerPortalProps> = ({
  token,
  activeNav,
  data,
  onRefresh,
  onNotify,
  onOpenNewSubscriber,
  onEditSubscriber,
  onOpenInvoice,
  onOpenAuth,
}) => {
  const reseller = data.reseller;
  const zoneSubs = data.subscribers || [];
  const transactions = data.transactions || [];
  const smsLogs = data.smsLogs || [];
  const topUpRequests = data.resellerTopUpRequests || [];

  const [query, setQuery] = useState('');
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [bulkBusy, setBulkBusy] = useState(false);

  const [topUpAmt, setTopUpAmt] = useState('10000');
  const [topUpGateway, setTopUpGateway] = useState<'bKash' | 'Nagad' | 'Bank Transfer'>('bKash');
  const [topUpTrxId, setTopUpTrxId] = useState('');
  const [topUpNote, setTopUpNote] = useState('');
  const [topUpBusy, setTopUpBusy] = useState(false);

  const [collectingSub, setCollectingSub] = useState<Subscriber | null>(null);
  const [collectAmount, setCollectAmount] = useState('');
  const [collectGateway, setCollectGateway] = useState<'Cash' | 'bKash' | 'Nagad'>('Cash');
  const [busyId, setBusyId] = useState<string | null>(null);

  const [smsTarget, setSmsTarget] = useState('DUE_ALL');
  const [smsText, setSmsText] = useState(
    'Dear {NAME} ({USER_ID}), your zone bill due is ৳{DUE}. Please clear via bKash/Nagad or zone desk.'
  );

  const dueSubs = zoneSubs.filter((s) => s.dueAmount > 0);
  const totalZoneDue = dueSubs.reduce((sum, s) => sum + s.dueAmount, 0);
  const totalZoneCollected = transactions.reduce((sum, t) => sum + t.amount, 0);
  const commissionPct = reseller?.commissionPct ?? 15;

  const filteredSubs = zoneSubs.filter((s) => {
    if (activeNav === 'due-report' && s.dueAmount <= 0) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      s.userId.toLowerCase().includes(q) ||
      s.fullName.toLowerCase().includes(q) ||
      s.phone.includes(q)
    );
  });

  async function handleCollectPayment(e: React.FormEvent) {
    e.preventDefault();
    if (!collectingSub) return;
    if (!token) {
      onNotify('Sign in as Zone Reseller to process collections.');
      onOpenAuth?.();
      return;
    }
    setBusyId(collectingSub.id);
    try {
      const res = await ispApi.resellerCollectPayment(token, {
        userId: collectingSub.userId,
        amount: Number(collectAmount),
        gateway: collectGateway,
      });
      onNotify(
        `Collected ৳${res.transaction.amount} from ${res.subscriber.userId}. Commission earned: ৳${res.commissionEarned}.`
      );
      setCollectingSub(null);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Collection failed');
    } finally {
      setBusyId(null);
    }
  }

  async function handleToggleZoneSub(sub: Subscriber) {
    if (!token) {
      onNotify('Sign in as Zone Reseller to toggle subscriber status.');
      onOpenAuth?.();
      return;
    }
    setBusyId(sub.id);
    try {
      const res = await ispApi.toggleSubscriberStatus(token, sub.id);
      onNotify(res.syncMessage);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Status toggle failed');
    } finally {
      setBusyId(null);
    }
  }

  return (
    <div className="space-y-6">
      {/* Zone Wallet & Commission KPIs */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="noc-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Reseller Credit Wallet</span>
            <Wallet className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            ৳{(reseller?.walletBalance ?? 28500).toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Commission Split: <strong className="text-emerald-400">{commissionPct}%</strong>
          </div>
        </div>

        <div className="noc-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>My Zone Customers</span>
            <Users className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {zoneSubs.length}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Zone: {reseller?.zone || 'Isolated Zone View'}
          </div>
        </div>

        <div className="noc-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Zone Due Receivables</span>
            <CreditCard className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            ৳{totalZoneDue.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-400">{dueSubs.length} customers unpaid</div>
        </div>

        <div className="noc-card rounded-xl p-5">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Zone Collections Logged</span>
            <Receipt className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            ৳{totalZoneCollected.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Est. Commission: ৳{Math.round((totalZoneCollected * commissionPct) / 100).toLocaleString()}
          </div>
        </div>
      </div>

      {/* Reseller Wallet Top-Up Request Flow */}
      <div className="noc-card rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
              <Wallet className="h-4 w-4 text-emerald-400" />
              <span>Request Reseller Wallet Balance Top-Up</span>
            </h3>
            <p className="text-xs text-slate-400">
              Submit bKash / Nagad / Bank TrxID for 1-click Head Ops approval & instant float credit
            </p>
          </div>
        </div>
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (!token) {
              onNotify('Sign in as Zone Reseller to submit a top-up request.');
              onOpenAuth?.();
              return;
            }
            setTopUpBusy(true);
            try {
              const reqItem = await ispApi.createResellerTopUpRequest(token, {
                amount: Number(topUpAmt),
                gateway: topUpGateway,
                trxId: topUpTrxId,
                note: topUpNote,
              });
              onNotify(`Top-up request ৳${reqItem.amount.toLocaleString()} (${reqItem.trxId}) sent for approval.`);
              setTopUpTrxId('');
              setTopUpNote('');
              onRefresh();
            } catch (err) {
              onNotify(err instanceof Error ? err.message : 'Top-up request failed');
            } finally {
              setTopUpBusy(false);
            }
          }}
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5"
        >
          <input
            type="number"
            min={500}
            required
            value={topUpAmt}
            onChange={(e) => setTopUpAmt(e.target.value)}
            placeholder="Amount (৳)"
            className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
          />
          <select
            value={topUpGateway}
            onChange={(e) => setTopUpGateway(e.target.value as typeof topUpGateway)}
            className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
          >
            <option value="bKash">bKash Merchant</option>
            <option value="Nagad">Nagad Merchant</option>
            <option value="Bank Transfer">Bank Deposit</option>
          </select>
          <input
            type="text"
            required
            value={topUpTrxId}
            onChange={(e) => setTopUpTrxId(e.target.value)}
            placeholder="TrxID / Slip No."
            className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
          />
          <input
            type="text"
            value={topUpNote}
            onChange={(e) => setTopUpNote(e.target.value)}
            placeholder="Reference note"
            className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
          />
          <button
            type="submit"
            disabled={topUpBusy}
            className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-60"
          >
            {topUpBusy ? 'Submitting...' : 'Submit Top-Up Request'}
          </button>
        </form>

        {topUpRequests.length > 0 && (
          <div className="space-y-1.5 border-t border-slate-800 pt-3">
            {topUpRequests.slice(0, 4).map((r) => (
              <div
                key={r.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2 text-xs"
              >
                <span className="font-mono text-slate-200">
                  {r.trxId} · {r.gateway} · ৳{r.amount.toLocaleString()}
                </span>
                <span
                  className={`font-mono font-bold ${
                    r.status === 'Approved'
                      ? 'text-emerald-400'
                      : r.status === 'Rejected'
                        ? 'text-rose-400'
                        : 'text-amber-400'
                  }`}
                >
                  {r.status}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Collect Payment Modal Inline Panel */}
      {collectingSub && (
        <form
          onSubmit={handleCollectPayment}
          className="noc-card rounded-xl border-cyan-500/40 p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="text-sm font-bold text-slate-100">
              Collect Zone Payment — <span className="font-mono text-cyan-300">{collectingSub.userId}</span> ({collectingSub.fullName})
            </div>
            <button
              type="button"
              onClick={() => setCollectingSub(null)}
              className="text-xs text-slate-400 hover:text-white"
            >
              Cancel
            </button>
          </div>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300">Collection Amount (৳)</label>
              <input
                type="number"
                required
                min={50}
                value={collectAmount}
                onChange={(e) => setCollectAmount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300">Method</label>
              <select
                value={collectGateway}
                onChange={(e) => setCollectGateway(e.target.value as 'Cash' | 'bKash' | 'Nagad')}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
              >
                <option value="Cash">Cash Desk</option>
                <option value="bKash">bKash Merchant</option>
                <option value="Nagad">Nagad Merchant</option>
              </select>
            </div>
            <div className="flex items-end">
              <button
                type="submit"
                disabled={busyId === collectingSub.id}
                className="w-full rounded-lg bg-emerald-600 px-4 py-2 text-xs font-bold text-white hover:bg-emerald-500"
              >
                Confirm & Earn {commissionPct}% Commission
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Reseller Renewal SMS Dispatch */}
      {(activeNav === 'sms-send' || activeNav === 'sms-report' || activeNav === 'reseller-list') && (
        <div className="noc-card rounded-xl p-6 space-y-4">
          <h3 className="flex items-center gap-2 border-b border-slate-800 pb-3 font-display text-sm font-bold text-slate-100">
            <Send className="h-4 w-4 text-cyan-400" />
            <span>Zone Renewal SMS Dispatch ({smsLogs.length} Sent)</span>
          </h3>
          <form
            onSubmit={async (e) => {
              e.preventDefault();
              if (!token) {
                onNotify('Sign in as Zone Reseller to send renewal SMS.');
                onOpenAuth?.();
                return;
              }
              try {
                const res = await ispApi.sendSms(token, { userId: smsTarget, message: smsText, channel: 'SMS' });
                onNotify(`Sent ${res.count} renewal SMS to your zone subscribers.`);
                onRefresh();
              } catch (err) {
                onNotify(err instanceof Error ? err.message : 'SMS send failed');
              }
            }}
            className="grid grid-cols-1 gap-3 md:grid-cols-3"
          >
            <select
              value={smsTarget}
              onChange={(e) => setSmsTarget(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
            >
              <option value="DUE_ALL">All Zone Unpaid Customers ({dueSubs.length})</option>
              {zoneSubs.map((s) => (
                <option key={s.id} value={s.userId}>
                  {s.userId} — {s.fullName}
                </option>
              ))}
            </select>
            <input
              type="text"
              required
              value={smsText}
              onChange={(e) => setSmsText(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 md:col-span-2"
            />
            <div className="md:col-span-3 flex justify-end">
              <button
                type="submit"
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-bold text-white hover:bg-cyan-500"
              >
                Send Renewal SMS
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Zone Customers Table */}
      <div className="noc-card rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-100">
              {activeNav === 'due-report'
                ? `Zone Due Customers (${filteredSubs.length})`
                : `Isolated Zone Subscribers (${filteredSubs.length})`}
            </h3>
            <p className="text-xs text-slate-400">
              Strictly scoped to your reseller zone — core OLT & other zones remain isolated
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search zone customer..."
              className="w-52 rounded-lg border border-slate-700 bg-[#090d16] px-3 py-1.5 text-xs text-slate-100"
            />
            <button
              type="button"
              onClick={onOpenNewSubscriber}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500"
            >
              <UserPlus className="h-3.5 w-3.5" />
              <span>Add Zone Customer</span>
            </button>
          </div>
        </div>

        {selectedIds.length > 0 && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-cyan-500/35 bg-cyan-950/25 px-3.5 py-2.5 text-xs">
            <span className="font-mono font-semibold text-cyan-300">
              {selectedIds.length} zone customer(s) selected
            </span>
            <div className="flex flex-wrap items-center gap-1.5">
              {(['sms', 'whatsapp', 'suspend', 'activate'] as const).map((act) => (
                <button
                  key={act}
                  type="button"
                  disabled={bulkBusy}
                  onClick={async () => {
                    if (!token) {
                      onNotify('Sign in as Zone Reseller for bulk actions.');
                      onOpenAuth?.();
                      return;
                    }
                    setBulkBusy(true);
                    try {
                      const res = await ispApi.bulkAction(token, { action: act, subscriberIds: selectedIds });
                      onNotify(res.message);
                      setSelectedIds([]);
                      onRefresh();
                    } catch (err) {
                      onNotify(err instanceof Error ? err.message : 'Bulk action failed');
                    } finally {
                      setBulkBusy(false);
                    }
                  }}
                  className={`rounded px-2.5 py-1 text-[11px] font-bold ${
                    act === 'suspend'
                      ? 'border border-rose-500/40 bg-rose-500/15 text-rose-300'
                      : act === 'activate'
                        ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border border-cyan-500/40 bg-cyan-500/15 text-cyan-200'
                  }`}
                >
                  {act === 'sms'
                    ? 'Bulk SMS'
                    : act === 'whatsapp'
                      ? 'Bulk WhatsApp'
                      : act === 'suspend'
                        ? 'Bulk Suspend'
                        : 'Bulk Reactivate'}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setSelectedIds([])}
                className="px-2 py-1 text-[11px] text-slate-400 hover:text-white"
              >
                Clear
              </button>
            </div>
          </div>
        )}

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-2 w-7">
                  <input
                    type="checkbox"
                    aria-label="Select all zone customers"
                    checked={filteredSubs.length > 0 && filteredSubs.every((s) => selectedIds.includes(s.id))}
                    onChange={(e) => setSelectedIds(e.target.checked ? filteredSubs.map((s) => s.id) : [])}
                    className="accent-cyan-500"
                  />
                </th>
                <th className="py-2 pr-3 font-medium">User ID / Name</th>
                <th className="py-2 pr-3 font-medium">Plan / PPPoE</th>
                <th className="py-2 pr-3 font-medium text-right">Due</th>
                <th className="py-2 pr-3 font-medium">Next Bill</th>
                <th className="py-2 pr-3 font-medium">Status</th>
                <th className="py-2 text-right font-medium">Zone Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredSubs.map((s) => (
                <tr key={s.id} className="hover:bg-slate-800/35">
                  <td className="py-2.5 pr-2">
                    <input
                      type="checkbox"
                      checked={selectedIds.includes(s.id)}
                      onChange={(e) =>
                        setSelectedIds((prev) =>
                          e.target.checked ? [...prev, s.id] : prev.filter((id) => id !== s.id)
                        )
                      }
                      className="accent-cyan-500"
                    />
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="font-mono font-bold text-cyan-300">{s.userId}</div>
                    <div className="font-medium text-slate-100">{s.fullName}</div>
                    <div className="font-mono text-[11px] text-slate-400">{s.phone}</div>
                  </td>
                  <td className="py-2.5 pr-3">
                    <div className="text-slate-200">{s.packageName}</div>
                    <div className="font-mono text-[11px] text-slate-400">{s.pppoeUsername}</div>
                  </td>
                  <td
                    className={`py-2.5 pr-3 text-right font-mono font-bold tabular-nums ${
                      s.dueAmount > 0 ? 'text-amber-400' : 'text-emerald-400'
                    }`}
                  >
                    ৳{s.dueAmount.toLocaleString()}
                  </td>
                  <td className="py-2.5 pr-3 font-mono text-slate-300">{s.nextBillingDate}</td>
                  <td className="py-2.5 pr-3">
                    <span
                      className={`font-semibold ${
                        s.status === 'Active'
                          ? 'text-emerald-400'
                          : s.status === 'Due'
                            ? 'text-amber-400'
                            : 'text-rose-400'
                      }`}
                    >
                      {s.status}
                    </span>
                  </td>
                  <td className="py-2.5 text-right">
                    <div className="inline-flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => {
                          setCollectingSub(s);
                          setCollectAmount(String(s.dueAmount > 0 ? s.dueAmount : s.monthlyFee));
                        }}
                        className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                      >
                        Collect
                      </button>
                      <button
                        type="button"
                        disabled={busyId === s.id}
                        onClick={() => handleToggleZoneSub(s)}
                        className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200"
                        title="Toggle MikroTik Status"
                      >
                        <Power className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onEditSubscriber(s)}
                        className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200"
                      >
                        Edit
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Zone Payment Ledger */}
      <div className="noc-card rounded-xl p-6">
        <h3 className="border-b border-slate-800 pb-3 font-display text-sm font-bold text-slate-100">
          Zone Customer Payments Ledger ({transactions.length})
        </h3>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3 font-medium">TrxID</th>
                <th className="py-2 pr-3 font-medium">User ID</th>
                <th className="py-2 pr-3 font-medium">Method / Notes</th>
                <th className="py-2 pr-3 font-medium text-right">Amount</th>
                <th className="py-2 text-right font-medium">Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {transactions.map((tx) => {
                const sub = zoneSubs.find((s) => s.userId === tx.userId) || null;
                return (
                  <tr key={tx.id}>
                    <td className="py-2 pr-3 font-mono font-bold text-cyan-300">{tx.trxId}</td>
                    <td className="py-2 pr-3 font-mono text-slate-200">{tx.userId}</td>
                    <td className="py-2 pr-3 text-slate-400">
                      {tx.gateway} · {tx.reason}
                    </td>
                    <td className="py-2 pr-3 text-right font-mono font-bold text-emerald-400 tabular-nums">
                      ৳{tx.amount.toLocaleString()}
                    </td>
                    <td className="py-2 text-right">
                      <button
                        type="button"
                        onClick={() => onOpenInvoice(sub, tx)}
                        className="rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-cyan-300"
                      >
                        PDF
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

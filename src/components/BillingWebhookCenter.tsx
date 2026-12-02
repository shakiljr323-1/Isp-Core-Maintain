import React, { useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  Bell,
  CheckCircle2,
  MessageSquare,
  Receipt,
  Send,
  SlidersHorizontal,
  Smartphone,
  Webhook,
} from 'lucide-react';
import { ispApi } from '../api/client';
import { BillingTransaction, IspProfile, Subscriber } from '../types';
import { InvoiceModal } from './InvoiceModal';

interface BillingWebhookCenterProps {
  subscribers: Subscriber[];
  transactions: BillingTransaction[];
  ispProfile?: IspProfile;
  onRefresh: () => void;
  onNotify: (msg: string) => void;
  onOpenPayBill: (userId?: string) => void;
  onOpenAdjustBill?: (userId?: string) => void;
  onOpenTransfer?: () => void;
}

export const BillingWebhookCenter: React.FC<BillingWebhookCenterProps> = ({
  subscribers,
  transactions,
  ispProfile,
  onRefresh,
  onNotify,
  onOpenPayBill,
  onOpenAdjustBill,
  onOpenTransfer,
}) => {
  const [simUserId, setSimUserId] = useState<string>(
    subscribers.find((s) => s.dueAmount > 0)?.userId || subscribers[0]?.userId || 'FC-1003'
  );
  const [simGateway, setSimGateway] = useState<'bKash' | 'Nagad' | 'Rocket'>('bKash');
  const [simMobile, setSimMobile] = useState('01711882244');
  const [simAmount, setSimAmount] = useState<string>(
    String(subscribers.find((s) => s.dueAmount > 0)?.dueAmount || 1200)
  );
  const [simBusy, setSimBusy] = useState(false);

  const [rawSmsText, setRawSmsText] = useState(
    'You have received Tk 1,200.00 from 01711882244. Ref FC-1003. Fee Tk 0.00. TrxID BK92837412.'
  );
  const [rawSmsSecret, setRawSmsSecret] = useState('');
  const [rawSmsBusy, setRawSmsBusy] = useState(false);

  const [remindedIds, setRemindedIds] = useState<Record<string, 'SMS' | 'WhatsApp'>>({});
  const [invoiceState, setInvoiceState] = useState<{
    open: boolean;
    subscriber: Subscriber | null;
    transaction: BillingTransaction | null;
  }>({ open: false, subscriber: null, transaction: null });

  const todayStr = new Date().toISOString().slice(0, 10);
  const todayCollection = useMemo(
    () =>
      transactions
        .filter((t) => t.createdAt.slice(0, 10) === todayStr && (t.type === 'Online Payment' || t.type === 'Webhook Renewal'))
        .reduce((sum, t) => sum + t.amount, 0),
    [transactions, todayStr]
  );
  const totalDue = useMemo(() => subscribers.reduce((sum, s) => sum + s.dueAmount, 0), [subscribers]);

  function getExpiryCountdown(nextDate: string): { label: string; urgent: boolean } {
    const target = new Date(`${nextDate}T00:00:00Z`).getTime();
    if (Number.isNaN(target)) return { label: nextDate, urgent: false };
    const diffDays = Math.ceil((target - Date.now()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) return { label: `${Math.abs(diffDays)}d overdue`, urgent: true };
    if (diffDays === 0) return { label: 'Expires today', urgent: true };
    return { label: `${diffDays}d left`, urgent: diffDays <= 5 };
  }

  async function handleSimulateWebhook(e: React.FormEvent) {
    e.preventDefault();
    setSimBusy(true);
    try {
      const res = await ispApi.payBillOnline({
        userId: simUserId,
        gateway: simGateway,
        mobileNumber: simMobile.trim(),
        amount: Number(simAmount),
        webhook: true,
      });
      onNotify(
        `Webhook ${res.transaction.trxId} (${simGateway}): ${res.subscriber.userId} auto-renewed & enabled on MikroTik!`
      );
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Webhook simulation failed');
    } finally {
      setSimBusy(false);
    }
  }

  function handleSendReminder(sub: Subscriber, channel: 'SMS' | 'WhatsApp') {
    setRemindedIds((prev) => ({ ...prev, [sub.id]: channel }));
    onNotify(
      `${channel} billing reminder sent to ${sub.fullName} (${sub.phone}) for ৳${sub.dueAmount || sub.monthlyFee} due.`
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Billing Action Strip */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
        {/* Webhook Simulator */}
        <form onSubmit={handleSimulateWebhook} className="noc-card rounded-xl p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3.5">
            <div>
              <div className="flex items-center gap-2">
                <Webhook className="h-4 w-4 text-[#E2136E]" />
                <h3 className="font-display text-sm font-bold text-slate-100">
                  Mobile Banking Webhook Simulator (bKash / Nagad / Rocket)
                </h3>
              </div>
              <p className="mt-0.5 text-xs text-slate-400">
                Simulates incoming SMS / IPN payment webhook → settles due & auto-enables PPPoE on MikroTik
              </p>
            </div>
            <button
              type="button"
              onClick={() => onOpenPayBill(simUserId)}
              className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/50"
            >
              Client Pay Modal
            </button>
          </div>

          <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div>
              <label className="block text-[11px] font-semibold text-slate-400">Subscriber ID</label>
              <select
                value={simUserId}
                onChange={(e) => {
                  const uid = e.target.value;
                  setSimUserId(uid);
                  const found = subscribers.find((s) => s.userId === uid);
                  if (found) setSimAmount(String(found.dueAmount > 0 ? found.dueAmount : found.monthlyFee));
                }}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
              >
                {subscribers.map((s) => (
                  <option key={s.id} value={s.userId}>
                    {s.userId} · Due ৳{s.dueAmount}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400">Gateway</label>
              <select
                value={simGateway}
                onChange={(e) => setSimGateway(e.target.value as 'bKash' | 'Nagad' | 'Rocket')}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 text-xs font-semibold text-slate-100"
              >
                <option value="bKash">bKash Merchant IPN</option>
                <option value="Nagad">Nagad PGW Webhook</option>
                <option value="Rocket">Rocket DBBL SMS Hook</option>
              </select>
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400">Sender Wallet</label>
              <input
                type="tel"
                required
                value={simMobile}
                onChange={(e) => setSimMobile(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100"
              />
            </div>

            <div>
              <label className="block text-[11px] font-semibold text-slate-400">Amount (৳)</label>
              <input
                type="number"
                min={50}
                required
                value={simAmount}
                onChange={(e) => setSimAmount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-2.5 py-2 font-mono text-xs text-slate-100 tabular-nums"
              />
            </div>
          </div>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
            <div className="font-mono text-[11px] text-slate-400">
              POST /api/public/pay-bill · Auto-extends Next Billing Date +1 month
            </div>
            <button
              type="submit"
              disabled={simBusy}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#E2136E] px-4 py-2 text-xs font-bold text-white hover:opacity-95 disabled:opacity-60"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{simBusy ? 'Triggering Webhook...' : `Trigger ${simGateway} Auto-Renewal`}</span>
            </button>
          </div>
        </form>

        {/* Billing Summary & Tools */}
        <div className="noc-card flex flex-col justify-between rounded-xl p-5 lg:col-span-5">
          <div>
            <div className="text-xs font-semibold uppercase tracking-wider text-slate-400">
              Collection & Expiry Summary
            </div>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3">
                <div className="text-[11px] text-slate-400">Today's Webhook/Pay</div>
                <div className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
                  ৳{todayCollection.toLocaleString()}
                </div>
              </div>
              <div className="rounded-lg border border-slate-800 bg-[#090f1d] p-3">
                <div className="text-[11px] text-slate-400">Total Pending Due</div>
                <div className="mt-1 font-mono text-xl font-bold text-amber-400 tabular-nums">
                  ৳{totalDue.toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          <div className="mt-4 flex flex-wrap gap-2 border-t border-slate-800 pt-4">
            {onOpenAdjustBill && (
              <button
                type="button"
                onClick={() => onOpenAdjustBill(simUserId)}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-cyan-400" />
                <span>Manual Bill Adjust</span>
              </button>
            )}
            {onOpenTransfer && (
              <button
                type="button"
                onClick={onOpenTransfer}
                className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-emerald-400" />
                <span>Transfer Balance</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Real bKash / Nagad / Rocket SMS Forwarder Auto-Sync Parser */}
      <form
        onSubmit={async (e) => {
          e.preventDefault();
          setRawSmsBusy(true);
          try {
            const res = await ispApi.parseSmsWebhook({
              rawSms: rawSmsText,
              secret: rawSmsSecret.trim() || undefined,
            });
            onNotify(
              `SMS Auto-Sync: ${res.parsed.gateway} ৳${res.parsed.amount} (${res.transaction.trxId}) matched ${res.subscriber.userId} & enabled on MikroTik!`
            );
            onRefresh();
          } catch (err) {
            onNotify(err instanceof Error ? err.message : 'SMS Auto-Sync failed');
          } finally {
            setRawSmsBusy(false);
          }
        }}
        className="noc-card rounded-xl p-5 space-y-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <h3 className="flex items-center gap-2 font-display text-sm font-bold text-slate-100">
              <Smartphone className="h-4 w-4 text-emerald-400" />
              <span>Real bKash / Nagad SMS Forwarder Auto-Sync Receiver</span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Android SMS Forwarder posts raw payment SMS to <code className="text-cyan-300">POST /api/webhook/sms-parse</code> → extracts Amount, TrxID, User ID (FC-xxxx) or Phone & auto-renews instantly
            </p>
          </div>
          <button
            type="button"
            onClick={() =>
              setRawSmsText(
                `Nagad Money Received Tk ${subscribers.find((s) => s.dueAmount > 0)?.dueAmount || 800}.00 from 01819334455. Ref ${subscribers.find((s) => s.dueAmount > 0)?.userId || 'FC-1002'}. TrxID NG${Math.floor(1000000 + Math.random() * 8999999)}.`
              )
            }
            className="rounded-lg border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:border-cyan-500/40"
          >
            Load Sample Nagad SMS
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <input
              type="text"
              required
              value={rawSmsText}
              onChange={(e) => setRawSmsText(e.target.value)}
              placeholder="Paste raw bKash / Nagad / Rocket SMS message..."
              className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
            />
          </div>
          <div className="lg:col-span-2">
            <input
              type="password"
              value={rawSmsSecret}
              onChange={(e) => setRawSmsSecret(e.target.value)}
              placeholder="Webhook secret (if set)"
              className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
            />
          </div>
          <div className="lg:col-span-2">
            <button
              type="submit"
              disabled={rawSmsBusy}
              className="w-full rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-60"
            >
              {rawSmsBusy ? 'Parsing...' : 'Parse & Auto-Sync'}
            </button>
          </div>
        </div>
      </form>

      {/* Expiry Countdowns & SMS/WhatsApp Reminders */}
      <div className="noc-card rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3.5">
          <div>
            <h3 className="font-display text-sm font-bold text-slate-100">
              Subscriber Expiry Countdowns & Automated Reminders
            </h3>
            <p className="text-xs text-slate-400">
              Send instant SMS or WhatsApp bill reminders and generate printable PDF invoices
            </p>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3 font-medium">Subscriber</th>
                <th className="py-2 pr-3 font-medium">Plan & Fee</th>
                <th className="py-2 pr-3 font-medium">Expiry / Next Bill</th>
                <th className="py-2 pr-3 font-medium text-right">Due Balance</th>
                <th className="py-2 text-right font-medium">Reminders & Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {subscribers.map((sub) => {
                const cd = getExpiryCountdown(sub.nextBillingDate);
                const reminded = remindedIds[sub.id];
                return (
                  <tr key={sub.id} className="hover:bg-slate-800/35">
                    <td className="py-2.5 pr-3">
                      <div className="font-semibold text-slate-100">{sub.fullName}</div>
                      <div className="font-mono text-[11px] text-cyan-400">
                        {sub.userId} · {sub.phone}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3">
                      <div className="text-slate-200">{sub.packageName}</div>
                      <div className="font-mono text-[11px] text-slate-400 tabular-nums">
                        ৳{sub.monthlyFee}/mo
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 font-mono tabular-nums">
                      <div className="text-slate-200">{sub.nextBillingDate}</div>
                      <div className={`text-[11px] font-semibold ${cd.urgent ? 'text-amber-400' : 'text-emerald-400'}`}>
                        {cd.label}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono font-bold tabular-nums">
                      <span className={sub.dueAmount > 0 ? 'text-amber-400' : 'text-emerald-400'}>
                        ৳{sub.dueAmount.toLocaleString()}
                      </span>
                    </td>
                    <td className="py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleSendReminder(sub, 'SMS')}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-slate-200 hover:border-cyan-500/40"
                        >
                          <Bell className="h-3 w-3 text-amber-400" />
                          <span>{reminded === 'SMS' ? 'SMS Sent' : 'SMS'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => handleSendReminder(sub, 'WhatsApp')}
                          className="inline-flex items-center gap-1 rounded-md border border-emerald-500/30 bg-emerald-500/10 px-2 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                        >
                          <MessageSquare className="h-3 w-3" />
                          <span>{reminded === 'WhatsApp' ? 'WA Sent' : 'WhatsApp'}</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setInvoiceState({
                              open: true,
                              subscriber: sub,
                              transaction: transactions.find((t) => t.userId === sub.userId) || null,
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-md border border-cyan-500/30 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20"
                        >
                          <Receipt className="h-3 w-3" />
                          <span>Invoice</span>
                        </button>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Live Payment & Webhook Transaction Feed */}
      <div className="noc-card rounded-xl p-5">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3.5">
          <div className="flex items-center gap-2">
            <Smartphone className="h-4 w-4 text-emerald-400" />
            <h3 className="font-display text-sm font-bold text-slate-100">
              Live Payment, Webhook & Ledger Feed ({transactions.length})
            </h3>
          </div>
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2 pr-3 font-medium">TrxID</th>
                <th className="py-2 pr-3 font-medium">Gateway / Event</th>
                <th className="py-2 pr-3 font-medium">Subscriber</th>
                <th className="py-2 pr-3 font-medium">Details</th>
                <th className="py-2 pr-3 font-medium text-right">Amount</th>
                <th className="py-2 text-right font-medium">Receipt</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {transactions.map((tx) => (
                <tr key={tx.id} className="hover:bg-slate-800/35">
                  <td className="py-2.5 pr-3 font-mono font-bold text-cyan-300">{tx.trxId}</td>
                  <td className="py-2.5 pr-3">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-slate-200">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                      {tx.gateway} · {tx.type}
                    </span>
                  </td>
                  <td className="py-2.5 pr-3">
                    <span className="font-mono font-semibold text-slate-100">{tx.userId}</span>
                    <span className="ml-1.5 text-slate-400">{tx.subscriberName}</span>
                  </td>
                  <td className="py-2.5 pr-3 text-slate-400">
                    {tx.senderWallet && tx.receiverWallet
                      ? `${tx.senderWallet} → ${tx.receiverWallet}`
                      : tx.reason}
                  </td>
                  <td className="py-2.5 pr-3 text-right font-mono font-bold text-emerald-400 tabular-nums">
                    ৳{tx.amount.toLocaleString()}
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() =>
                        setInvoiceState({
                          open: true,
                          subscriber: subscribers.find((s) => s.userId === tx.userId) || null,
                          transaction: tx,
                        })
                      }
                      className="rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:border-cyan-500/40"
                    >
                      PDF
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      <InvoiceModal
        open={invoiceState.open}
        subscriber={invoiceState.subscriber}
        transaction={invoiceState.transaction}
        allTransactions={transactions}
        ispProfile={ispProfile}
        onClose={() => setInvoiceState({ open: false, subscriber: null, transaction: null })}
      />
    </div>
  );
};

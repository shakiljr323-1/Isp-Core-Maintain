import React, { useState } from 'react';
import { CreditCard, LifeBuoy, MapPin, Receipt, RefreshCw, Wifi } from 'lucide-react';
import { ispApi } from '../../api/client';
import { BillingTransaction, Subscriber, SupportTicket, WorkspaceData } from '../../types';
import { OpticalMeter } from '../OpticalMeter';
import { SpeedTestWidget } from '../SpeedTestWidget';
import { NetworkThroughputChart } from '../TelemetryCharts';

interface ClientPortalProps {
  token: string;
  data: WorkspaceData;
  onRefresh: () => void;
  onNotify: (msg: string) => void;
  onOpenPayBill: (userId: string) => void;
  onOpenInvoice?: (sub: Subscriber, tx?: BillingTransaction | null) => void;
}

export const ClientPortal: React.FC<ClientPortalProps> = ({
  token,
  data,
  onRefresh,
  onNotify,
  onOpenPayBill,
  onOpenInvoice,
}) => {
  const sub = data.subscriber;
  const splitter = data.splitter;
  const transactions = data.transactions || [];
  const speedTests = data.speedTests || [];
  const tickets: SupportTicket[] = data.tickets || [];
  const ispProfile = data.ispProfile;
  const [polling, setPolling] = useState(false);
  const [ticketCategory, setTicketCategory] = useState<SupportTicket['category']>('Line Unblock');
  const [ticketMessage, setTicketMessage] = useState('');
  const [sendingTicket, setSendingTicket] = useState(false);

  if (!sub) {
    return (
      <div className="noc-card rounded-xl p-8 text-center text-sm text-slate-400">
        Loading subscriber portal...
      </div>
    );
  }

  async function handlePollMyLaser() {
    if (!sub) return;
    setPolling(true);
    try {
      const updated = await ispApi.pollSubscriberLaser(token, sub.id);
      onNotify(`Live ONU laser check: ${updated.onuRxDbm.toFixed(2)} dBm (${updated.opticalHealth})`);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to poll ONU laser');
    } finally {
      setPolling(false);
    }
  }

  async function handleSubmitTicket(e: React.FormEvent) {
    e.preventDefault();
    if (!ticketMessage.trim()) return;
    setSendingTicket(true);
    try {
      const created = await ispApi.createTicket(token, {
        category: ticketCategory,
        message: ticketMessage.trim(),
      });
      onNotify(`Support ticket ${created.ticketNo} submitted to ${ispProfile?.companyName || 'AloBD NOC'}.`);
      setTicketMessage('');
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to submit ticket');
    } finally {
      setSendingTicket(false);
    }
  }

  const daysRemaining = (() => {
    const dueTime = new Date(`${sub.nextBillingDate}T00:00:00Z`).getTime();
    if (Number.isNaN(dueTime)) return 0;
    return Math.ceil((dueTime - Date.now()) / 86400000);
  })();

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="noc-card rounded-xl p-5">
          <div className="text-xs font-medium text-slate-400">Subscriber User ID</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100">{sub.userId}</div>
          <div className="mt-1 text-xs text-slate-400">
            {sub.connectionType} · <span className={sub.status === 'Active' ? 'text-emerald-400' : 'text-amber-400'}>{sub.status}</span> · Uptime {sub.uptime}
          </div>
        </div>

        <div className="noc-card rounded-xl p-5">
          <div className="text-xs font-medium text-slate-400">Subscribed Speed & Live Traffic</div>
          <div className="mt-2 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {sub.speedMbps} Mbps
          </div>
          <div className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
            {sub.packageName} · Live {sub.currentRxMbps}/{sub.currentTxMbps} Mbps
          </div>
        </div>

        <div className="noc-card rounded-xl p-5">
          <div className="text-xs font-medium text-slate-400">Due & Expiry Countdown</div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              sub.dueAmount > 0 ? 'text-amber-400' : 'text-emerald-400'
            }`}
          >
            ৳{sub.dueAmount.toLocaleString()}
          </div>
          <div className="mt-1 font-mono text-xs text-slate-400 tabular-nums">
            {daysRemaining >= 0 ? `${daysRemaining}d left (${sub.nextBillingDate})` : `Overdue ${Math.abs(daysRemaining)}d (${sub.nextBillingDate})`}
          </div>
        </div>

        <div className="noc-card flex flex-col justify-between rounded-xl p-5">
          <div className="text-xs font-medium text-slate-400">Online Bill Payment</div>
          <button
            type="button"
            onClick={() => onOpenPayBill(sub.userId)}
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-[#E2136E] px-4 py-2.5 text-xs font-bold text-white transition-opacity hover:opacity-95"
          >
            <CreditCard className="h-4 w-4" />
            <span>Pay with bKash / Nagad / Rocket</span>
          </button>
          <div className="mt-1.5 text-center text-[11px] text-slate-400">
            Instant MikroTik auto-renewal
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-5">
          <OpticalMeter
            rxDbm={sub.onuRxDbm}
            txDbm={sub.onuTxDbm}
            oltTxDbm={sub.oltTxDbm}
            fiberDistanceKm={sub.fiberDistanceKm}
            health={sub.opticalHealth}
          />

          <div className="noc-card rounded-xl p-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2">
                <MapPin className="h-4 w-4 text-cyan-400" />
                <span className="text-sm font-bold text-slate-100">
                  Fiber Route & Connection Details
                </span>
              </div>
              <button
                type="button"
                onClick={handlePollMyLaser}
                disabled={polling}
                className="inline-flex items-center gap-1 text-xs font-semibold text-cyan-300 hover:underline"
              >
                <RefreshCw className={`h-3 w-3 ${polling ? 'animate-spin' : ''}`} />
                <span>Refresh Laser</span>
              </button>
            </div>
            <dl className="mt-3 divide-y divide-slate-800/70 text-xs">
              <div className="flex justify-between py-2">
                <dt className="text-slate-400">MikroTik Gateway</dt>
                <dd className="font-mono font-semibold text-slate-100">{data.routerName}</dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-400">PPPoE / Static IP</dt>
                <dd className="font-mono font-semibold text-slate-100">
                  {sub.staticIp || sub.pppoeUsername}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-400">Splitter Box & Port</dt>
                <dd className="font-mono font-semibold text-slate-100">
                  {splitter ? `${splitter.code} · Port #${sub.splitterPort}` : `Port #${sub.splitterPort}`}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-400">Splitter Location</dt>
                <dd className="max-w-[220px] text-right text-slate-300">
                  {splitter?.locationAddress || sub.address}
                </dd>
              </div>
              <div className="flex justify-between py-2">
                <dt className="text-slate-400">Total Fiber Length</dt>
                <dd className="font-mono font-bold text-cyan-300 tabular-nums">
                  {(sub.oltToSplitterMeters + sub.splitterToOnuMeters).toLocaleString()}m ({sub.fiberDistanceKm.toFixed(2)} km)
                </dd>
              </div>
            </dl>
          </div>
        </div>

        <div className="space-y-6 lg:col-span-7">
          <SpeedTestWidget
            token={token}
            fixedSubscriber={sub}
            recentTests={speedTests}
            onTestRecorded={onRefresh}
          />
          <NetworkThroughputChart
            subscribers={[sub]}
            speedTests={speedTests}
            planCeilingMbps={sub.speedMbps}
            title="My Fiber Speed & Throughput Trend"
            subtitle={`Comparing live speed probes against your ${sub.speedMbps} Mbps plan ceiling`}
          />
        </div>
      </div>

      <div className="noc-card rounded-xl p-6">
        <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
          <Wifi className="h-4 w-4 text-cyan-400" />
          <h3 className="text-sm font-bold text-slate-100">My Payment & Billing Ledger</h3>
        </div>
        {transactions.length === 0 ? (
          <p className="py-6 text-center text-xs text-slate-400">
            No transactions recorded yet for {sub.userId}.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2 pr-3 font-medium">TrxID</th>
                  <th className="py-2 pr-3 font-medium">Gateway / Type</th>
                  <th className="py-2 pr-3 font-medium">Description</th>
                  <th className="py-2 pr-3 font-medium text-right">Amount</th>
                  <th className="py-2 pr-3 font-medium text-right">Date</th>
                  <th className="py-2 text-right font-medium">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {transactions.map((tx) => (
                  <tr key={tx.id}>
                    <td className="py-2.5 pr-3 font-mono font-semibold text-cyan-300">{tx.trxId}</td>
                    <td className="py-2.5 pr-3 text-slate-200">
                      {tx.gateway} · {tx.type}
                    </td>
                    <td className="py-2.5 pr-3 text-slate-400">{tx.reason}</td>
                    <td className="py-2.5 pr-3 text-right font-mono font-bold text-emerald-400 tabular-nums">
                      ৳{tx.amount.toLocaleString()}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono text-slate-400 tabular-nums">
                      {new Date(tx.createdAt).toLocaleDateString()}
                    </td>
                    <td className="py-2.5 text-right">
                      {onOpenInvoice && (
                        <button
                          type="button"
                          onClick={() => onOpenInvoice(sub, tx)}
                          className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-semibold text-cyan-300 hover:border-cyan-500/40"
                        >
                          <Receipt className="h-3 w-3" />
                          <span>PDF</span>
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <form
          onSubmit={handleSubmitTicket}
          className="noc-card rounded-xl p-6 lg:col-span-5"
        >
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <LifeBuoy className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100">
              Selfcare Ticket / Line Unblock
            </h3>
          </div>
          <div className="mt-4 space-y-3">
            <div>
              <label className="block text-xs font-semibold text-slate-300">Request Category</label>
              <select
                value={ticketCategory}
                onChange={(e) => setTicketCategory(e.target.value as SupportTicket['category'])}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs font-medium text-slate-100"
              >
                <option value="Line Unblock">Request Temporary Line Unblock</option>
                <option value="Slow Speed">Slow Speed / Latency Issue</option>
                <option value="LOS / Fiber Cut">Red LOS / Fiber Cut</option>
                <option value="Billing Query">Billing / Package Upgrade Query</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-300">Message</label>
              <textarea
                rows={3}
                required
                value={ticketMessage}
                onChange={(e) => setTicketMessage(e.target.value)}
                placeholder="Describe your request or issue..."
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={sendingTicket}
              className="w-full rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60"
            >
              {sendingTicket ? 'Submitting...' : 'Submit Support Request'}
            </button>
            {ispProfile && (
              <div className="pt-1 text-center text-[11px] text-slate-400">
                24/7 Hotline: <span className="font-mono font-semibold text-slate-200">{ispProfile.hotline}</span> ·{' '}
                {ispProfile.supportEmail}
              </div>
            )}
          </div>
        </form>

        <div className="noc-card rounded-xl p-6 lg:col-span-7">
          <h3 className="border-b border-slate-800 pb-3 text-sm font-bold text-slate-100">
            My Support Tickets
          </h3>
          {tickets.length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">No support tickets submitted.</p>
          ) : (
            <div className="mt-3 divide-y divide-slate-800/70">
              {tickets.map((t) => (
                <div key={t.id} className="flex items-start justify-between gap-4 py-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-100">
                      <span className="font-mono text-cyan-300">{t.ticketNo}</span> · {t.category}
                    </div>
                    <div className="mt-0.5 text-slate-400">{t.message}</div>
                  </div>
                  <span
                    className={`font-semibold whitespace-nowrap ${
                      t.status === 'Resolved' ? 'text-emerald-400' : 'text-amber-400'
                    }`}
                  >
                    {t.status}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

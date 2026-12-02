import React, { useState } from 'react';
import {
  ArrowLeftRight,
  CreditCard,
  Power,
  SlidersHorizontal,
  UserPlus,
} from 'lucide-react';
import { ispApi } from '../../api/client';
import {
  BillingTransaction,
  ConnectionRequest,
  ConnectionType,
  Subscriber,
  SupportTicket,
  WorkspaceData,
} from '../../types';
import { ConnectionMixChart, RevenueCollectionChart } from '../TelemetryCharts';
import { SystemSettingsPanel } from '../SystemSettingsPanel';

interface AdminPortalProps {
  token: string;
  activeTab: 'subscribers' | 'billing' | 'settings';
  data: WorkspaceData;
  onRefresh: () => void;
  onNotify: (msg: string) => void;
  onOpenNewSubscriber: () => void;
  onProvisionRequest?: (req: ConnectionRequest) => void;
  onEditSubscriber: (sub: Subscriber) => void;
  onOpenAdjustBill: (userId?: string) => void;
  onOpenTransfer: () => void;
  onOpenPayBill: (userId?: string) => void;
  onOpenAuth?: () => void;
  onSecretPathChange?: (newPath: string, enforceSecretPath: boolean) => void;
}

export const AdminPortal: React.FC<AdminPortalProps> = ({
  token,
  activeTab,
  data,
  onRefresh,
  onNotify,
  onOpenNewSubscriber,
  onProvisionRequest,
  onEditSubscriber,
  onOpenAdjustBill,
  onOpenTransfer,
  onOpenPayBill,
  onOpenAuth,
  onSecretPathChange,
}) => {
  const subscribers = data.subscribers || [];
  const transactions: BillingTransaction[] = data.transactions || [];
  const splitters = data.splitters || [];
  const tickets: SupportTicket[] = data.tickets || [];
  const connectionRequests: ConnectionRequest[] = data.connectionRequests || [];

  const [typeFilter, setTypeFilter] = useState<'All' | ConnectionType>('All');
  const [statusFilter, setStatusFilter] = useState<'All' | 'Active' | 'Due' | 'Suspended'>('All');
  const [query, setQuery] = useState('');
  const [togglingId, setTogglingId] = useState<string | null>(null);

  const adminWallet =
    data.staff?.find((s) => s.id === data.actorId)?.walletBalance ??
    data.staff?.find((s) => s.role === 'admin')?.walletBalance ??
    0;

  const totalDue = subscribers.reduce((sum, s) => sum + s.dueAmount, 0);
  const activeCount = subscribers.filter((s) => s.status === 'Active').length;
  const dueCount = subscribers.filter((s) => s.status === 'Due').length;

  async function handleToggle(sub: Subscriber) {
    setTogglingId(sub.id);
    try {
      const res = await ispApi.toggleSubscriberStatus(token, sub.id);
      onNotify(res.syncMessage);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Status update failed');
    } finally {
      setTogglingId(null);
    }
  }

  async function handleResolveTicket(ticket: SupportTicket) {
    try {
      await ispApi.updateTicketStatus(token, ticket.id, 'Resolved');
      onNotify(
        ticket.category === 'Line Unblock'
          ? `Ticket ${ticket.ticketNo} resolved & line unblocked on MikroTik.`
          : `Ticket ${ticket.ticketNo} marked as Resolved.`
      );
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update ticket');
    }
  }

  const filtered = subscribers.filter((s) => {
    if (typeFilter !== 'All' && s.connectionType !== typeFilter) return false;
    if (statusFilter !== 'All' && s.status !== statusFilter) return false;
    const q = query.trim().toLowerCase();
    if (!q) return true;
    return (
      s.userId.toLowerCase().includes(q) ||
      s.fullName.toLowerCase().includes(q) ||
      s.phone.toLowerCase().includes(q) ||
      s.pppoeUsername.toLowerCase().includes(q)
    );
  });

  if (activeTab === 'settings') {
    return (
      <SystemSettingsPanel
        token={token}
        role={data.role}
        onNotify={onNotify}
        onRefresh={onRefresh}
        onOpenAuth={onOpenAuth}
        onSecretPathChange={onSecretPathChange}
      />
    );
  }

  if (activeTab === 'billing') {
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="noc-card rounded-xl p-5">
            <div className="text-xs font-medium text-slate-400">Admin Wallet Balance</div>
            <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
              ৳{adminWallet.toLocaleString()}
            </div>
            <button
              type="button"
              onClick={onOpenTransfer}
              className="mt-2 text-xs font-semibold text-cyan-300 hover:underline"
            >
              Transfer to Subscriber / Staff
            </button>
          </div>
          <div className="noc-card rounded-xl p-5">
            <div className="text-xs font-medium text-slate-400">Total Receivable Due</div>
            <div className="mt-2 font-mono text-2xl font-bold text-amber-400 tabular-nums">
              ৳{totalDue.toLocaleString()}
            </div>
            <div className="mt-2 text-xs text-slate-400">{dueCount} accounts pending payment</div>
          </div>
          <div className="noc-card rounded-xl p-5">
            <div className="text-xs font-medium text-slate-400">Quick Billing Actions</div>
            <div className="mt-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => onOpenAdjustBill()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-cyan-400" />
                <span>Manual Adjust</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenPayBill()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-[#E2136E] px-3 py-1.5 text-xs font-semibold text-white hover:opacity-95"
              >
                <CreditCard className="h-3.5 w-3.5" />
                <span>bKash / Nagad / Rocket</span>
              </button>
            </div>
          </div>
        </div>

        <RevenueCollectionChart transactions={transactions} subscribers={subscribers} />

        <div className="noc-card rounded-xl p-6">
          <h3 className="text-sm font-bold text-slate-100">
            Payments, Manual Adjustments & Balance Transfers
          </h3>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">TrxID</th>
                  <th className="py-2.5 pr-3 font-medium">Gateway / Type</th>
                  <th className="py-2.5 pr-3 font-medium">User ID</th>
                  <th className="py-2.5 pr-3 font-medium">Details</th>
                  <th className="py-2.5 pr-3 font-medium text-right">Amount</th>
                  <th className="py-2.5 text-right font-medium">Date</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {transactions.map((tx) => (
                  <tr key={tx.id} className="hover:bg-slate-800/35">
                    <td className="py-3 pr-3 font-mono font-semibold text-cyan-300">{tx.trxId}</td>
                    <td className="py-3 pr-3 text-slate-200">
                      {tx.gateway} · {tx.type}
                    </td>
                    <td className="py-3 pr-3 font-mono font-semibold text-slate-100">{tx.userId}</td>
                    <td className="py-3 pr-3 text-slate-400">
                      {tx.senderWallet && tx.receiverWallet
                        ? `${tx.senderWallet} → ${tx.receiverWallet}`
                        : tx.reason}
                    </td>
                    <td className="py-3 pr-3 text-right font-mono font-bold text-emerald-400 tabular-nums">
                      ৳{tx.amount.toLocaleString()}
                    </td>
                    <td className="py-3 text-right font-mono text-slate-400 tabular-nums">
                      {new Date(tx.createdAt).toLocaleDateString()}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="noc-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Active Lines</div>
          <div className="mt-1 font-mono text-xl font-bold text-emerald-400 tabular-nums">
            {activeCount} / {subscribers.length}
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Due Accounts</div>
          <div className="mt-1 font-mono text-xl font-bold text-amber-400 tabular-nums">
            {dueCount} (৳{totalDue.toLocaleString()})
          </div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-xs text-slate-400">Admin Wallet</div>
          <div className="mt-1 font-mono text-xl font-bold text-slate-100 tabular-nums">
            ৳{adminWallet.toLocaleString()}
          </div>
        </div>
        <div className="noc-card flex items-center justify-end gap-2 rounded-xl p-4">
          <button
            type="button"
            onClick={onOpenTransfer}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40"
          >
            <ArrowLeftRight className="h-3.5 w-3.5 text-cyan-400" />
            <span>Transfer</span>
          </button>
          <button
            type="button"
            onClick={onOpenNewSubscriber}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500"
          >
            <UserPlus className="h-3.5 w-3.5" />
            <span>Add User</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="lg:col-span-5">
          <ConnectionMixChart subscribers={subscribers} />
        </div>
        <div className="lg:col-span-7">
          <RevenueCollectionChart transactions={transactions} subscribers={subscribers} />
        </div>
      </div>

      <div className="noc-card rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#090d16] p-1">
              {(['All', 'PPPoE', 'Static', 'Corporate', 'Home'] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  onClick={() => setTypeFilter(t)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    typeFilter === t ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400'
                  }`}
                >
                  {t}
                </button>
              ))}
            </div>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as typeof statusFilter)}
              className="rounded-lg border border-slate-700 bg-[#090d16] px-3 py-1.5 text-xs font-medium text-slate-200"
            >
              <option value="All">All Statuses</option>
              <option value="Active">Active</option>
              <option value="Due">Due</option>
              <option value="Suspended">Suspended</option>
            </select>
          </div>

          <input
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Filter User ID, Name, Phone..."
            className="w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-1.5 text-xs text-slate-100 sm:w-64 focus:border-cyan-500 focus:outline-none"
          />
        </div>

        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-slate-400">
                <th className="py-2.5 pr-3 font-medium">User ID & Subscriber</th>
                <th className="py-2.5 pr-3 font-medium">Profile / Mbps</th>
                <th className="py-2.5 pr-3 font-medium">Splitter & Meters</th>
                <th className="py-2.5 pr-3 font-medium">Status</th>
                <th className="py-2.5 pr-3 font-medium text-right">Due / Bill Date</th>
                <th className="py-2.5 text-right font-medium">Operations</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filtered.map((s) => {
                const sp = splitters.find((item) => item.id === s.splitterId);
                return (
                  <tr key={s.id} className="hover:bg-slate-800/35">
                    <td className="py-3 pr-3">
                      <div className="font-mono font-bold text-cyan-300">{s.userId}</div>
                      <div className="font-medium text-slate-100">{s.fullName}</div>
                      <div className="font-mono text-slate-400">{s.phone}</div>
                    </td>
                    <td className="py-3 pr-3">
                      <div className="font-semibold text-slate-100">
                        {s.connectionType} · {s.speedMbps} Mbps
                      </div>
                      <div className="font-mono text-slate-400">
                        {s.staticIp || s.pppoeUsername} · ৳{s.monthlyFee}
                      </div>
                    </td>
                    <td className="py-3 pr-3 text-slate-300">
                      <div>
                        {sp?.code || 'SPL'} · Port {s.splitterPort}
                      </div>
                      <div className="font-mono text-slate-400 tabular-nums">
                        {(s.oltToSplitterMeters + s.splitterToOnuMeters).toLocaleString()}m · {s.onuRxDbm.toFixed(1)} dBm
                      </div>
                    </td>
                    <td className="py-3 pr-3">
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
                    <td className="py-3 pr-3 text-right font-mono tabular-nums">
                      <div className="font-bold text-slate-100">৳{s.dueAmount.toLocaleString()}</div>
                      <div className="text-slate-400">{s.nextBillingDate}</div>
                    </td>
                    <td className="py-3 text-right">
                      <div className="inline-flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenPayBill(s.userId)}
                          className="font-semibold text-[#E2136E] hover:underline"
                        >
                          Pay
                        </button>
                        <button
                          type="button"
                          onClick={() => onOpenAdjustBill(s.userId)}
                          className="font-semibold text-cyan-300 hover:underline"
                        >
                          Adjust
                        </button>
                        <button
                          type="button"
                          onClick={() => onEditSubscriber(s)}
                          className="font-semibold text-slate-300 hover:underline"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={togglingId === s.id}
                          onClick={() => handleToggle(s)}
                          title={s.status === 'Suspended' ? 'Enable on MikroTik' : 'Disable on MikroTik'}
                          className="rounded border border-slate-700 bg-slate-800 p-1 text-slate-300 hover:border-cyan-500/40"
                        >
                          <Power className="h-3.5 w-3.5" />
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

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <div className="noc-card rounded-xl p-6">
          <h3 className="text-sm font-bold text-slate-100">
            New Connection Requests ({connectionRequests.filter((r) => r.status === 'Pending').length} Pending)
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Submitted via AloBD Selfcare / Public New Connection portal
          </p>
          <div className="mt-4 divide-y divide-slate-800/70">
            {connectionRequests.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No connection requests yet.</p>
            ) : (
              connectionRequests.map((reqItem) => (
                <div key={reqItem.id} className="flex items-center justify-between gap-4 py-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-100">{reqItem.fullName}</div>
                    <div className="font-mono text-cyan-300">
                      {reqItem.phone} · {reqItem.packageName} (৳{reqItem.monthlyFee})
                    </div>
                    <div className="text-slate-400">{reqItem.address}</div>
                  </div>
                  {reqItem.status === 'Pending' ? (
                    <button
                      type="button"
                      onClick={() => onProvisionRequest?.(reqItem)}
                      className="rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
                    >
                      Provision
                    </button>
                  ) : (
                    <span className="font-semibold text-emerald-400">Provisioned</span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>

        <div className="noc-card rounded-xl p-6">
          <h3 className="text-sm font-bold text-slate-100">
            Support & Line Unblock Tickets ({tickets.filter((t) => t.status !== 'Resolved').length} Open)
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Subscriber requests from Client Selfcare Portal
          </p>
          <div className="mt-4 divide-y divide-slate-800/70">
            {tickets.length === 0 ? (
              <p className="py-6 text-center text-xs text-slate-400">No active support tickets.</p>
            ) : (
              tickets.map((t) => (
                <div key={t.id} className="flex items-start justify-between gap-4 py-3 text-xs">
                  <div>
                    <div className="font-semibold text-slate-100">
                      <span className="font-mono text-cyan-300">{t.ticketNo}</span> · {t.userId} ({t.category})
                    </div>
                    <div className="mt-0.5 text-slate-400">{t.message}</div>
                  </div>
                  {t.status !== 'Resolved' ? (
                    <button
                      type="button"
                      onClick={() => handleResolveTicket(t)}
                      className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
                    >
                      {t.category === 'Line Unblock' ? 'Unblock & Resolve' : 'Mark Resolved'}
                    </button>
                  ) : (
                    <span className="font-semibold text-emerald-400">Resolved</span>
                  )}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

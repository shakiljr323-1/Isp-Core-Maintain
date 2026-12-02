import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  CreditCard,
  Edit3,
  MapPin,
  Power,
  Receipt,
  RefreshCw,
  Search,
  SlidersHorizontal,
  Wifi,
  X,
} from 'lucide-react';
import { ispApi } from '../api/client';
import {
  BillingTransaction,
  OltDevice,
  OpticalSplitter,
  PortalRole,
  Subscriber,
} from '../types';

interface GlobalQuickSearchDrawerProps {
  open: boolean;
  onClose: () => void;
  role: PortalRole;
  token: string;
  subscribers: Subscriber[];
  olts: OltDevice[];
  splitters: OpticalSplitter[];
  transactions: BillingTransaction[];
  onRefresh: () => void;
  onNotify: (msg: string) => void;
  onOpenPayBill: (userId: string) => void;
  onOpenAdjustBill: (userId: string) => void;
  onOpenInvoice: (sub: Subscriber, tx?: BillingTransaction | null) => void;
  onLocateInGis: (sub: Subscriber) => void;
  onEditSubscriber: (sub: Subscriber) => void;
  onRequireAuth?: () => void;
}

export const GlobalQuickSearchDrawer: React.FC<GlobalQuickSearchDrawerProps> = ({
  open,
  onClose,
  role,
  token,
  subscribers,
  olts,
  splitters,
  transactions,
  onRefresh,
  onNotify,
  onOpenPayBill,
  onOpenAdjustBill,
  onOpenInvoice,
  onLocateInGis,
  onEditSubscriber,
  onRequireAuth,
}) => {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
    }
  }, [open]);

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return subscribers.slice(0, 12);
    return subscribers
      .filter(
        (s) =>
          s.userId.toLowerCase().includes(q) ||
          s.fullName.toLowerCase().includes(q) ||
          s.phone.toLowerCase().includes(q) ||
          s.onuMac.toLowerCase().includes(q) ||
          s.pppoeUsername.toLowerCase().includes(q) ||
          s.address.toLowerCase().includes(q)
      )
      .slice(0, 20);
  }, [subscribers, query]);

  const activeSub = useMemo(() => {
    if (selectedId) {
      const found = subscribers.find((s) => s.id === selectedId);
      if (found) return found;
    }
    return matches[0] || null;
  }, [selectedId, subscribers, matches]);

  if (!open) return null;

  const olt = activeSub ? olts.find((o) => o.id === activeSub.oltId) : null;
  const splitter = activeSub ? splitters.find((sp) => sp.id === activeSub.splitterId) : null;
  const latestTx = activeSub
    ? transactions.find((t) => t.userId.toUpperCase() === activeSub.userId.toUpperCase()) || null
    : null;
  const totalMeters = activeSub ? activeSub.oltToSplitterMeters + activeSub.splitterToOnuMeters : 0;

  async function runAction(label: string, fn: () => Promise<void>) {
    if (!token) {
      onNotify(`Sign in to run ${label}.`);
      onRequireAuth?.();
      return;
    }
    setBusyAction(label);
    try {
      await fn();
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : `${label} failed`);
    } finally {
      setBusyAction(null);
    }
  }

  return (
    <div
      className="no-print fixed inset-0 z-50 flex items-start justify-center bg-slate-950/80 p-4 pt-12 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex w-full max-w-5xl flex-col overflow-hidden rounded-xl border border-slate-700/80 bg-[#0b1120] text-slate-100 shadow-2xl max-h-[85vh]">
        {/* Search Header */}
        <div className="flex items-center gap-3 border-b border-slate-800 px-4 py-3">
          <Search className="h-4 w-4 shrink-0 text-cyan-400" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedId(null);
            }}
            placeholder="Quick Search by User ID (FC-1001), Name, Phone, PPPoE, or ONU MAC..."
            className="flex-1 bg-transparent text-sm text-slate-100 placeholder:text-slate-500 focus:outline-none"
          />
          <span className="hidden font-mono text-[11px] text-slate-500 sm:inline">ESC to close</span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
            aria-label="Close Quick Search"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Split Drawer Body */}
        <div className="grid flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12">
          {/* Results List */}
          <div className="border-b border-slate-800 overflow-y-auto lg:col-span-5 lg:border-b-0 lg:border-r max-h-[36vh] lg:max-h-full">
            <div className="px-4 py-2 text-[11px] font-semibold text-slate-500 border-b border-slate-800/70">
              {matches.length} matching subscriber(s)
            </div>
            {matches.length === 0 ? (
              <div className="p-6 text-center text-xs text-slate-500">
                No matching customer found for "{query}".
              </div>
            ) : (
              <div className="divide-y divide-slate-800/60">
                {matches.map((s) => {
                  const selected = activeSub?.id === s.id;
                  return (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => setSelectedId(s.id)}
                      className={`flex w-full items-center justify-between gap-3 px-4 py-3 text-left transition-colors ${
                        selected ? 'bg-cyan-500/15' : 'hover:bg-slate-800/40'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-mono text-xs font-bold text-cyan-300">{s.userId}</span>
                          <span className="truncate text-xs font-semibold text-slate-100">{s.fullName}</span>
                        </div>
                        <div className="mt-0.5 truncate font-mono text-[11px] text-slate-400">
                          {s.phone} · {s.onuMac}
                        </div>
                      </div>
                      <div className="text-right font-mono text-[11px] shrink-0 tabular-nums">
                        <div
                          className={
                            s.status === 'Active'
                              ? 'text-emerald-400'
                              : s.status === 'Due'
                                ? 'text-amber-400'
                                : 'text-rose-400'
                          }
                        >
                          {s.status}
                        </div>
                        <div className="text-slate-400">৳{s.dueAmount.toLocaleString()}</div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>

          {/* 1-Click Customer Control Drawer */}
          <div className="overflow-y-auto p-5 lg:col-span-7">
            {!activeSub ? (
              <div className="py-12 text-center text-xs text-slate-500">
                Select a customer from the left list to inspect & control.
              </div>
            ) : (
              <div className="space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                  <div>
                    <div className="flex items-center gap-2 font-mono text-xs text-cyan-300">
                      <span className="font-bold">{activeSub.userId}</span>
                      <span className="text-slate-600">/</span>
                      <span>{activeSub.pppoeUsername}</span>
                    </div>
                    <h3 className="mt-1 font-display text-lg font-bold text-slate-100">
                      {activeSub.fullName}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {activeSub.phone} · {activeSub.address}
                    </p>
                  </div>
                  <div className="text-right font-mono tabular-nums">
                    <div
                      className={`text-xs font-bold ${
                        activeSub.status === 'Active'
                          ? 'text-emerald-400'
                          : activeSub.status === 'Due'
                            ? 'text-amber-400'
                            : 'text-rose-400'
                      }`}
                    >
                      {activeSub.status}
                    </div>
                    <div className="mt-0.5 text-sm font-bold text-slate-100">
                      Due: ৳{activeSub.dueAmount.toLocaleString()}
                    </div>
                    <div className="text-[11px] text-slate-400">
                      Wallet: ৳{activeSub.walletBalance.toLocaleString()}
                    </div>
                  </div>
                </div>

                {/* Telemetry & Billing Specs */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 text-xs">
                  <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
                    <div className="text-slate-400">Plan & Speed</div>
                    <div className="mt-1 font-semibold text-slate-100">{activeSub.packageName}</div>
                    <div className="font-mono text-[11px] text-cyan-400 tabular-nums">
                      {activeSub.speedMbps} Mbps · ৳{activeSub.monthlyFee}/mo
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
                    <div className="text-slate-400">Optical Laser (Rx/Tx)</div>
                    <div
                      className={`mt-1 font-mono font-bold tabular-nums ${
                        activeSub.opticalHealth === 'Optimal'
                          ? 'text-emerald-400'
                          : activeSub.opticalHealth === 'Weak Signal'
                            ? 'text-amber-400'
                            : 'text-rose-400'
                      }`}
                    >
                      {activeSub.onuRxDbm.toFixed(2)} dBm
                    </div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {activeSub.opticalHealth}
                    </div>
                  </div>
                  <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3 col-span-2 sm:col-span-1">
                    <div className="text-slate-400">Fiber & Splitter</div>
                    <div className="mt-1 font-mono font-semibold text-slate-100 tabular-nums">
                      {totalMeters.toLocaleString()}m total
                    </div>
                    <div className="truncate font-mono text-[11px] text-slate-400">
                      {splitter?.code || activeSub.splitterId} · {olt?.vendor || 'OLT'} {activeSub.ponPort}
                    </div>
                  </div>
                </div>

                {/* 1-Click Action Grid */}
                <div className="space-y-2">
                  <div className="text-xs font-semibold text-slate-400">
                    1-Click Instant Controls
                  </div>
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    <button
                      type="button"
                      disabled={busyAction !== null}
                      onClick={() =>
                        void runAction('Poll Laser', async () => {
                          const updated = await ispApi.pollSubscriberLaser(token, activeSub.id);
                          onNotify(
                            `${updated.userId} Laser: ${updated.onuRxDbm.toFixed(2)} dBm (${updated.opticalHealth})`
                          );
                        })
                      }
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-100 hover:border-cyan-500/50"
                    >
                      <Activity className="h-3.5 w-3.5 text-cyan-400" />
                      <span>{busyAction === 'Poll Laser' ? 'Polling...' : 'Check Laser'}</span>
                    </button>

                    {(role === 'system' || role === 'admin' || role === 'engineer') && (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() =>
                          void runAction('ONU Reboot', async () => {
                            const res = await ispApi.rebootOnu(token, activeSub.id);
                            onNotify(res.message);
                          })
                        }
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-3 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20"
                      >
                        <RefreshCw className="h-3.5 w-3.5" />
                        <span>{busyAction === 'ONU Reboot' ? 'Rebooting...' : 'ONU Reboot'}</span>
                      </button>
                    )}

                    {(role === 'system' || role === 'admin' || role === 'reseller') && (
                      <button
                        type="button"
                        disabled={busyAction !== null}
                        onClick={() =>
                          void runAction('MikroTik Toggle', async () => {
                            const res = await ispApi.toggleSubscriberStatus(token, activeSub.id);
                            onNotify(res.syncMessage);
                          })
                        }
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold ${
                          activeSub.status === 'Suspended'
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                            : 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                        }`}
                      >
                        <Power className="h-3.5 w-3.5" />
                        <span>
                          {activeSub.status === 'Suspended' ? 'Reconnect Line' : 'Disconnect Line'}
                        </span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onOpenPayBill(activeSub.userId);
                        onClose();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-[#E2136E] px-3 py-2 text-xs font-bold text-white hover:opacity-95"
                    >
                      <CreditCard className="h-3.5 w-3.5" />
                      <span>Pay / Collect Bill</span>
                    </button>

                    {(role === 'system' || role === 'admin') && (
                      <button
                        type="button"
                        onClick={() => {
                          onOpenAdjustBill(activeSub.userId);
                          onClose();
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-100 hover:border-cyan-500/40"
                      >
                        <SlidersHorizontal className="h-3.5 w-3.5 text-cyan-400" />
                        <span>Adjust Bill</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        onOpenInvoice(activeSub, latestTx);
                        onClose();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-100 hover:border-cyan-500/40"
                    >
                      <Receipt className="h-3.5 w-3.5 text-emerald-400" />
                      <span>PDF Invoice</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onLocateInGis(activeSub);
                        onClose();
                      }}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20"
                    >
                      <MapPin className="h-3.5 w-3.5" />
                      <span>GIS Map Pin</span>
                    </button>

                    {(role === 'system' || role === 'admin' || role === 'reseller') && (
                      <button
                        type="button"
                        onClick={() => {
                          onEditSubscriber(activeSub);
                          onClose();
                        }}
                        className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                        <span>Edit Profile</span>
                      </button>
                    )}
                  </div>
                </div>

                {/* Live Session Details */}
                <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3 font-mono text-[11px] text-slate-400 flex flex-wrap items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1.5">
                    <Wifi className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Live IP: {activeSub.liveIp}</span>
                    <span>·</span>
                    <span>VLAN {activeSub.vlanId}</span>
                  </span>
                  <span>
                    MAC: {activeSub.onuMac} · Uptime: {activeSub.uptime}
                  </span>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

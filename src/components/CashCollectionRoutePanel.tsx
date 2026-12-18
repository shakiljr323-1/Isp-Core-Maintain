import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Banknote,
  CheckCircle2,
  Copy,
  MapPin,
  MessageSquare,
  Printer,
  Receipt,
  RefreshCw,
  Search,
  Wallet,
  X,
} from 'lucide-react';
import {
  CashCollectionRecord,
  CashSettlementRecord,
  portalOpsApi,
} from '../api/client';
import { Subscriber } from '../types';

interface CashCollectionRoutePanelProps {
  token: string | null;
  subscribers: Subscriber[];
  canVerifySettlement?: boolean;
  onRefresh: () => void;
  onNotify: (msg: string) => void;
}

const PREVIEW_COLLECTIONS: CashCollectionRecord[] = [
  {
    id: 'csh-prev-1',
    userId: 'FC-1001',
    subscriberName: 'Mahmudul Hasan',
    phone: '01711223344',
    zone: 'Mirpur-10',
    amountBdt: 1000,
    collectorId: 'eng-1',
    collectorName: 'Field Engineer Team A',
    receiptNo: 'CSH-2026-881',
    settled: false,
    note: 'Monthly cash bill collected at home',
    collectedAt: new Date().toISOString(),
  },
];

const PREVIEW_SETTLEMENTS: CashSettlementRecord[] = [
  {
    id: 'stl-prev-1',
    collectorId: 'eng-1',
    collectorName: 'Field Engineer Team A',
    collectionsCount: 6,
    collectedTotalBdt: 7200,
    handedOverBdt: 7200,
    varianceBdt: 0,
    verifiedBy: 'Head Ops',
    note: 'Matched 100% at evening counter',
    settledAt: new Date(Date.now() - 86400000).toISOString(),
  },
];

export const CashCollectionRoutePanel: React.FC<CashCollectionRoutePanelProps> = ({
  token,
  subscribers,
  canVerifySettlement = false,
  onRefresh,
  onNotify,
}) => {
  const [collections, setCollections] = useState<CashCollectionRecord[]>(PREVIEW_COLLECTIONS);
  const [settlements, setSettlements] = useState<CashSettlementRecord[]>(PREVIEW_SETTLEMENTS);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');
  const [zoneFilter, setZoneFilter] = useState('ALL');
  const [customAmounts, setCustomAmounts] = useState<Record<string, string>>({});
  const [busySubId, setBusySubId] = useState<string | null>(null);

  // Settlement verification form (Head Ops)
  const [settleHandover, setSettleHandover] = useState<Record<string, string>>({});
  const [settleNote, setSettleNote] = useState<Record<string, string>>({});
  const [settlingCollectorId, setSettlingCollectorId] = useState<string | null>(null);
  const [receiptPreview, setReceiptPreview] = useState<CashCollectionRecord | null>(null);

  function buildReceiptText(c: CashCollectionRecord): string {
    return [
      `Payment Receipt: ${c.receiptNo}`,
      `Subscriber: ${c.subscriberName} (${c.userId})`,
      `Zone: ${c.zone}`,
      `Amount Paid: BDT ${c.amountBdt.toLocaleString()} (Cash)`,
      `Collected By: ${c.collectorName}`,
      `Status: ${c.settled ? 'Settled to Accounts' : 'Verified Field Cash Receipt'}`,
      `Date: ${new Date(c.collectedAt).toLocaleString()}`,
    ].join('\n');
  }

  function handleCopyReceipt(c: CashCollectionRecord) {
    void navigator.clipboard.writeText(buildReceiptText(c));
    onNotify(`Digital receipt ${c.receiptNo} copied to clipboard for SMS/WhatsApp.`);
  }

  function buildWhatsappUrl(c: CashCollectionRecord): string {
    const cleanDigits = (c.phone || '').replace(/\D/g, '');
    const bdPhone = cleanDigits.startsWith('88')
      ? cleanDigits
      : cleanDigits.startsWith('0')
        ? `88${cleanDigits}`
        : cleanDigits;
    const text = encodeURIComponent(buildReceiptText(c));
    return bdPhone ? `https://wa.me/${bdPhone}?text=${text}` : `https://wa.me/?text=${text}`;
  }

  const loadCashState = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const state = await portalOpsApi.getState(token);
      if (state.cashCollections) setCollections(state.cashCollections);
      if (state.cashSettlements) setSettlements(state.cashSettlements);
    } catch {
      // keep existing state
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadCashState();
  }, [loadCashState]);

  const zones = useMemo(() => {
    const set = new Set<string>();
    subscribers.forEach((s) => {
      const z = s.address?.split(',')[0]?.trim() || s.popId;
      if (z) set.add(z);
    });
    return Array.from(set).sort();
  }, [subscribers]);

  const dueRouteSubscribers = useMemo(() => {
    const q = search.trim().toLowerCase();
    return subscribers
      .filter((s) => {
        const hasDue = (s.dueAmount || 0) > 0 || s.status === 'Suspended';
        if (!hasDue && !q) return false;
        const z = s.address?.split(',')[0]?.trim() || s.popId || '';
        if (zoneFilter !== 'ALL' && z !== zoneFilter) return false;
        if (!q) return true;
        return (
          s.userId.toLowerCase().includes(q) ||
          s.fullName.toLowerCase().includes(q) ||
          s.phone.toLowerCase().includes(q) ||
          (s.address || '').toLowerCase().includes(q)
        );
      })
      .slice(0, 10);
  }, [subscribers, search, zoneFilter]);

  const unsettledByCollector = useMemo(() => {
    const map = new Map<
      string,
      { collectorId: string; collectorName: string; count: number; totalBdt: number }
    >();
    collections
      .filter((c) => !c.settled)
      .forEach((c) => {
        const cur = map.get(c.collectorId) || {
          collectorId: c.collectorId,
          collectorName: c.collectorName,
          count: 0,
          totalBdt: 0,
        };
        cur.count += 1;
        cur.totalBdt += c.amountBdt;
        map.set(c.collectorId, cur);
      });
    return Array.from(map.values());
  }, [collections]);

  const totalCashInHand = useMemo(
    () => collections.filter((c) => !c.settled).reduce((sum, c) => sum + c.amountBdt, 0),
    [collections]
  );

  const totalSettledBdt = useMemo(
    () => settlements.reduce((sum, s) => sum + s.handedOverBdt, 0),
    [settlements]
  );

  async function handleCollectCash(sub: Subscriber) {
    const rawAmt = customAmounts[sub.userId];
    const amountBdt = Math.round(
      Number(rawAmt !== undefined && rawAmt !== '' ? rawAmt : sub.dueAmount || sub.monthlyFee || 1000)
    );
    if (!Number.isFinite(amountBdt) || amountBdt <= 0) {
      onNotify('Enter a valid positive BDT amount to collect.');
      return;
    }

    if (!token) {
      const receiptNo = `CSH-PRV-${Math.floor(1000 + Math.random() * 8999)}`;
      const previewRec: CashCollectionRecord = {
        id: `csh-${Date.now()}`,
        userId: sub.userId,
        subscriberName: sub.fullName,
        phone: sub.phone,
        zone: sub.address?.split(',')[0]?.trim() || sub.popId || 'Field Zone',
        amountBdt,
        collectorId: 'preview-staff',
        collectorName: 'Field Collector (Preview)',
        receiptNo,
        settled: false,
        collectedAt: new Date().toISOString(),
      };
      setCollections((prev) => [previewRec, ...prev]);
      onNotify(`Cash BDT ${amountBdt.toLocaleString()} collected (${receiptNo}) in preview mode.`);
      return;
    }

    setBusySubId(sub.userId);
    try {
      const res = await portalOpsApi.collectFieldCash(token, {
        userId: sub.userId,
        amountBdt,
        note: `Field route cash collection (${sub.address?.split(',')[0]?.trim() || sub.popId || 'Area'})`,
      });
      setCollections(res.cashCollections);
      setCustomAmounts((prev) => {
        const next = { ...prev };
        delete next[sub.userId];
        return next;
      });
      onNotify(res.message);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Cash collection failed');
    } finally {
      setBusySubId(null);
    }
  }

  async function handleSettleCollector(collectorId: string, expectedTotalBdt: number) {
    const rawHandover = settleHandover[collectorId];
    const handedOverBdt = Math.round(
      Number(rawHandover !== undefined && rawHandover !== '' ? rawHandover : expectedTotalBdt)
    );
    if (!Number.isFinite(handedOverBdt) || handedOverBdt < 0) {
      onNotify('Enter a valid cash handover amount.');
      return;
    }

    if (!token) {
      const varianceBdt = handedOverBdt - expectedTotalBdt;
      const group = unsettledByCollector.find((g) => g.collectorId === collectorId);
      const previewStl: CashSettlementRecord = {
        id: `stl-${Date.now()}`,
        collectorId,
        collectorName: group?.collectorName || collectorId,
        collectionsCount: group?.count || 1,
        collectedTotalBdt: expectedTotalBdt,
        handedOverBdt,
        varianceBdt,
        verifiedBy: 'Head Ops (Preview)',
        note: settleNote[collectorId] || undefined,
        settledAt: new Date().toISOString(),
      };
      setSettlements((prev) => [previewStl, ...prev]);
      setCollections((prev) =>
        prev.map((c) => (c.collectorId === collectorId ? { ...c, settled: true } : c))
      );
      onNotify(`Verified cash handover for ${previewStl.collectorName} (Variance: BDT ${varianceBdt}).`);
      return;
    }

    setSettlingCollectorId(collectorId);
    try {
      const res = await portalOpsApi.settleCollectorCash(token, {
        collectorId,
        handedOverBdt,
        note: (settleNote[collectorId] || '').trim() || undefined,
      });
      setCollections(res.cashCollections);
      setSettlements(res.cashSettlements);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Cash settlement verification failed');
    } finally {
      setSettlingCollectorId(null);
    }
  }

  return (
    <div className="space-y-4">
      {/* Top KPI Strip */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-slate-400">
            <Wallet className="h-3.5 w-3.5 text-amber-400" />
            <span>Unsettled Cash-in-Hand</span>
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-amber-300 tabular-nums">
            ৳ {totalCashInHand.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500">
            {collections.filter((c) => !c.settled).length} pending receipts awaiting office handover
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-slate-400">
            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
            <span>Verified Cash Settled</span>
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-emerald-400 tabular-nums">
            ৳ {totalSettledBdt.toLocaleString()}
          </div>
          <div className="text-[11px] text-slate-500">
            {settlements.length} audited collector handovers
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#080d18] p-3">
          <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase text-slate-400">
            <MapPin className="h-3.5 w-3.5 text-cyan-400" />
            <span>Due Route Stops</span>
          </div>
          <div className="mt-1 font-mono text-lg font-bold text-cyan-300 tabular-nums">
            {dueRouteSubscribers.length} Subscribers
          </div>
          <div className="text-[11px] text-slate-500">
            Auto-syncs MikroTik PPPoE & queues SMS receipt
          </div>
        </div>
      </div>

      {/* Today's Due Cash Collection Route */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <div className="flex items-center gap-2">
              <Banknote className="h-4 w-4 text-emerald-400" />
              <h4 className="text-sm font-bold text-slate-100">
                Today&apos;s Field Cash Collection Route
              </h4>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Collect cash bills at customer doorstep — immediately updates balance, reactivates suspended lines, and sends SMS receipt.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-2.5 top-2 h-3.5 w-3.5 text-slate-500" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search ID, name, phone..."
                className="rounded-lg border border-slate-700 bg-[#080d18] py-1.5 pl-8 pr-3 text-xs text-slate-200 placeholder-slate-500"
              />
            </div>
            <select
              aria-label="Filter collection zone"
              value={zoneFilter}
              onChange={(e) => setZoneFilter(e.target.value)}
              className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-1.5 text-xs text-slate-200"
            >
              <option value="ALL">All Zones</option>
              {zones.map((z) => (
                <option key={z} value={z}>
                  {z}
                </option>
              ))}
            </select>
            <button
              type="button"
              disabled={loading}
              onClick={() => void loadCashState()}
              className="rounded-lg border border-slate-700 bg-[#080d18] p-1.5 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300"
              title="Refresh cash ledger"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            </button>
          </div>
        </div>

        <div className="mt-3 space-y-2">
          {dueRouteSubscribers.length === 0 ? (
            <div className="py-6 text-center text-xs text-slate-500">
              All subscribers in this zone are cleared. Type any User ID above to record an advance cash payment.
            </div>
          ) : (
            dueRouteSubscribers.map((sub) => (
              <div
                key={sub.id}
                className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2.5 text-xs"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono font-bold text-cyan-300">{sub.userId}</span>
                    <span className="font-semibold text-slate-100">{sub.fullName}</span>
                    <span className="font-mono text-[11px] text-slate-400">{sub.phone}</span>
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {sub.address} · Plan: {sub.packageName} · Due:{' '}
                    <span className="font-mono font-bold text-amber-300 tabular-nums">
                      ৳{(sub.dueAmount || 0).toLocaleString()}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <input
                    type="number"
                    min={1}
                    max={500000}
                    value={
                      customAmounts[sub.userId] ??
                      String(sub.dueAmount > 0 ? sub.dueAmount : sub.monthlyFee || 1000)
                    }
                    onChange={(e) =>
                      setCustomAmounts((prev) => ({ ...prev, [sub.userId]: e.target.value }))
                    }
                    className="w-24 rounded-md border border-slate-700 bg-[#0d1526] px-2 py-1.5 text-right font-mono text-xs font-bold text-emerald-300 tabular-nums"
                    aria-label={`Cash amount for ${sub.userId}`}
                  />
                  <button
                    type="button"
                    disabled={busySubId === sub.userId}
                    onClick={() => void handleCollectCash(sub)}
                    className="inline-flex items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50 whitespace-nowrap shrink-0"
                  >
                    <Receipt className="h-3.5 w-3.5" />
                    <span>{busySubId === sub.userId ? 'Saving...' : 'Collect Cash'}</span>
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Head Ops Daily Cash Settlement Verification */}
      {canVerifySettlement && unsettledByCollector.length > 0 && (
        <div className="rounded-xl border border-amber-500/35 bg-[#0d1526] p-4">
          <h4 className="text-sm font-bold text-amber-300">
            Daily Cash-in-Hand Handover Verification (Head Office Drawer)
          </h4>
          <p className="mt-0.5 text-xs text-slate-400">
            Verify exact physical cash handed over by each field collector. Any shortage or surplus variance is automatically logged.
          </p>
          <div className="mt-3 space-y-2.5">
            {unsettledByCollector.map((group) => {
              const typedAmt = Number(settleHandover[group.collectorId] ?? group.totalBdt);
              const liveVariance = Number.isFinite(typedAmt) ? typedAmt - group.totalBdt : 0;
              return (
                <div
                  key={group.collectorId}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#080d18] p-3 text-xs"
                >
                  <div>
                    <div className="font-bold text-slate-100">{group.collectorName}</div>
                    <div className="mt-0.5 font-mono text-[11px] text-slate-400 tabular-nums">
                      {group.count} unsettled receipts · Expected Cash:{' '}
                      <span className="font-bold text-amber-300">
                        ৳{group.totalBdt.toLocaleString()}
                      </span>
                      {liveVariance !== 0 && (
                        <span
                          className={`ml-2 font-bold ${
                            liveVariance < 0 ? 'text-rose-400' : 'text-emerald-400'
                          }`}
                        >
                          (Variance: {liveVariance > 0 ? '+' : ''}৳{liveVariance.toLocaleString()})
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="number"
                      min={0}
                      value={settleHandover[group.collectorId] ?? String(group.totalBdt)}
                      onChange={(e) =>
                        setSettleHandover((p) => ({ ...p, [group.collectorId]: e.target.value }))
                      }
                      className="w-28 rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-right font-mono text-xs font-bold text-slate-100 tabular-nums"
                      title="Actual BDT cash received"
                    />
                    <input
                      type="text"
                      value={settleNote[group.collectorId] || ''}
                      onChange={(e) =>
                        setSettleNote((p) => ({ ...p, [group.collectorId]: e.target.value }))
                      }
                      placeholder="Handover note..."
                      className="w-36 rounded-md border border-slate-700 bg-[#0d1526] px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500"
                    />
                    <button
                      type="button"
                      disabled={settlingCollectorId === group.collectorId}
                      onClick={() => void handleSettleCollector(group.collectorId, group.totalBdt)}
                      className="inline-flex items-center gap-1.5 rounded-md bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50 whitespace-nowrap shrink-0"
                    >
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      <span>Verify & Settle</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Recent Cash Receipts & Settlements Table */}
      <div className="overflow-x-auto rounded-lg border border-slate-800 bg-[#0d1526]">
        <table className="w-full border-collapse text-left text-xs">
          <thead>
            <tr className="border-b border-slate-800 bg-[#080d18] font-mono text-[11px] uppercase text-slate-400">
              <th className="px-3 py-2">Receipt #</th>
              <th className="px-3 py-2">Subscriber</th>
              <th className="px-3 py-2">Collector</th>
              <th className="px-3 py-2 text-right">Amount</th>
              <th className="px-3 py-2 text-right">Drawer Status</th>
              <th className="px-3 py-2 text-right">Digital Receipt</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-800/80">
            {collections.slice(0, 10).map((c) => (
              <tr key={c.id} className="hover:bg-slate-900/50">
                <td className="px-3 py-2 font-mono text-[11px] font-bold text-cyan-300 whitespace-nowrap">
                  {c.receiptNo}
                </td>
                <td className="px-3 py-2">
                  <span className="font-semibold text-slate-100">{c.subscriberName}</span>
                  <span className="ml-1.5 font-mono text-[10px] text-slate-500">({c.userId})</span>
                </td>
                <td className="px-3 py-2 text-slate-300">{c.collectorName}</td>
                <td className="px-3 py-2 text-right font-mono font-bold text-emerald-400 tabular-nums whitespace-nowrap">
                  ৳{c.amountBdt.toLocaleString()}
                </td>
                <td className="px-3 py-2 text-right font-mono text-[11px] font-bold whitespace-nowrap">
                  <span className={c.settled ? 'text-emerald-400' : 'text-amber-400'}>
                    {c.settled ? 'SETTLED' : 'CASH IN HAND'}
                  </span>
                </td>
                <td className="px-3 py-2 text-right whitespace-nowrap">
                  <div className="inline-flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setReceiptPreview(c)}
                      className="inline-flex items-center gap-1 rounded border border-cyan-500/35 bg-cyan-500/10 px-2 py-1 text-[10px] font-semibold text-cyan-300 hover:bg-cyan-500/20"
                      title="Open Digital / Thermal Receipt"
                    >
                      <Printer className="h-3 w-3" />
                      <span>Slip</span>
                    </button>
                    <a
                      href={buildWhatsappUrl(c)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-1 text-[10px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                      title="Send WhatsApp Receipt"
                    >
                      <MessageSquare className="h-3 w-3" />
                      <span>WA</span>
                    </a>
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {receiptPreview && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0b1220] p-5 text-xs text-slate-200 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h4 className="font-display text-sm font-bold text-slate-100">
                  Digital Field Cash Receipt
                </h4>
                <p className="font-mono text-[11px] text-cyan-300">{receiptPreview.receiptNo}</p>
              </div>
              <button
                type="button"
                onClick={() => setReceiptPreview(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
                aria-label="Close receipt modal"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-2 rounded-xl border border-slate-800 bg-[#070b14] p-4 font-mono text-[11px]">
              <div className="flex justify-between">
                <span className="text-slate-400">Subscriber:</span>
                <span className="font-bold text-slate-100">
                  {receiptPreview.subscriberName} ({receiptPreview.userId})
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Phone:</span>
                <span>{receiptPreview.phone}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Zone:</span>
                <span>{receiptPreview.zone}</span>
              </div>
              <div className="flex justify-between border-t border-slate-800 pt-2">
                <span className="text-slate-400">Amount Received:</span>
                <span className="text-sm font-bold text-emerald-400 tabular-nums">
                  ৳{receiptPreview.amountBdt.toLocaleString()} BDT
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Collector:</span>
                <span>{receiptPreview.collectorName}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-400">Timestamp:</span>
                <span>{new Date(receiptPreview.collectedAt).toLocaleString()}</span>
              </div>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => handleCopyReceipt(receiptPreview)}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-800"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>Copy SMS Text</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-1.5 text-xs font-bold text-white hover:bg-cyan-500"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print Receipt</span>
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

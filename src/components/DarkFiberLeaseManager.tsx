import React, { useMemo, useState } from 'react';
import {
  ArrowDownLeft,
  ArrowUpRight,
  CalendarClock,
  Cable,
  PlusCircle,
  Search,
  Trash2,
  Wrench,
} from 'lucide-react';
import { ispApi } from '../api/client';
import { DarkFiberDirection, DarkFiberLease, FiberCoreColor } from '../types';
import { FIBER_CORE_OPTIONS, getFiberCoreHex } from './OnboardingWorkflowPanel';

interface DarkFiberLeaseManagerProps {
  token: string;
  leases: DarkFiberLease[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string, tone?: 'success' | 'error') => void;
}

export const DarkFiberLeaseManager: React.FC<DarkFiberLeaseManagerProps> = ({
  token,
  leases,
  onRefresh,
  onNotify,
}) => {
  const [filter, setFilter] = useState<'ALL' | DarkFiberDirection | 'EXPIRING'>('ALL');
  const [query, setQuery] = useState('');
  const [showAddForm, setShowAddForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);

  // Add Lease Form State
  const [direction, setDirection] = useState<DarkFiberDirection>('Leased-In');
  const [partnerCarrier, setPartnerCarrier] = useState('');
  const [fromPopOrCity, setFromPopOrCity] = useState('Dhaka Core POP (Mohakhali)');
  const [toPopOrCity, setToPopOrCity] = useState('');
  const [cableId, setCableId] = useState('');
  const [coreNumber, setCoreNumber] = useState('1');
  const [coreColor, setCoreColor] = useState<FiberCoreColor>('Blue (Core 1)');
  const [coreCount, setCoreCount] = useState('2');
  const [distanceKm, setDistanceKm] = useState('18.5');
  const [monthlyRateBdt, setMonthlyRateBdt] = useState('45000');
  const [contractStartDate, setContractStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [contractExpiryDate, setContractExpiryDate] = useState(
    new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10)
  );
  const [otdrLossDb, setOtdrLossDb] = useState('4.2');
  const [notes, setNotes] = useState('');

  const metrics = useMemo(() => {
    const leasedIn = leases.filter((l) => l.direction === 'Leased-In');
    const leasedOut = leases.filter((l) => l.direction === 'Leased-Out');
    const leasedInCores = leasedIn.reduce((acc, l) => acc + l.coreCount, 0);
    const leasedOutCores = leasedOut.reduce((acc, l) => acc + l.coreCount, 0);
    const monthlyCost = leasedIn.reduce((acc, l) => acc + l.monthlyRateBdt, 0);
    const monthlyRev = leasedOut.reduce((acc, l) => acc + l.monthlyRateBdt, 0);
    const expiringCount = leases.filter(
      (l) => l.status === 'Expiring Soon' || l.status === 'Expired'
    ).length;
    return {
      leasedInCores,
      leasedOutCores,
      monthlyCost,
      monthlyRev,
      netBalance: monthlyRev - monthlyCost,
      expiringCount,
    };
  }, [leases]);

  const filteredLeases = useMemo(() => {
    const q = query.trim().toLowerCase();
    return leases.filter((l) => {
      if (filter === 'Leased-In' && l.direction !== 'Leased-In') return false;
      if (filter === 'Leased-Out' && l.direction !== 'Leased-Out') return false;
      if (filter === 'EXPIRING' && l.status !== 'Expiring Soon' && l.status !== 'Expired') return false;
      if (!q) return true;
      return (
        l.leaseCode.toLowerCase().includes(q) ||
        l.partnerCarrier.toLowerCase().includes(q) ||
        l.cableId.toLowerCase().includes(q) ||
        l.fromPopOrCity.toLowerCase().includes(q) ||
        l.toPopOrCity.toLowerCase().includes(q) ||
        l.coreColor.toLowerCase().includes(q)
      );
    });
  }, [leases, filter, query]);

  const handleCreateLease = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!partnerCarrier.trim() || !fromPopOrCity.trim() || !toPopOrCity.trim() || !cableId.trim()) {
      onNotify('Complete Partner Carrier, Route POPs/Cities, and Cable ID.', 'error');
      return;
    }
    setSaving(true);
    try {
      const res = await ispApi.createDarkFiberLease(token, {
        direction,
        partnerCarrier: partnerCarrier.trim(),
        fromPopOrCity: fromPopOrCity.trim(),
        toPopOrCity: toPopOrCity.trim(),
        cableId: cableId.trim().toUpperCase(),
        coreNumber: Number(coreNumber) || 1,
        coreColor,
        coreCount: Number(coreCount) || 2,
        distanceKm: Number(distanceKm) || 1,
        monthlyRateBdt: Number(monthlyRateBdt) || 0,
        contractStartDate,
        contractExpiryDate,
        otdrLossDb: otdrLossDb.trim() ? Number(otdrLossDb) : undefined,
        notes: notes.trim() || undefined,
      });
      onNotify(res.message, 'success');
      setPartnerCarrier('');
      setToPopOrCity('');
      setCableId('');
      setNotes('');
      setShowAddForm(false);
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to add dark fiber lease.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleMaintenance = async (lease: DarkFiberLease) => {
    setBusyId(lease.id);
    try {
      const nextStatus: DarkFiberLease['status'] =
        lease.status === 'Maintenance' ? 'Active' : 'Maintenance';
      const res = await ispApi.updateDarkFiberLease(token, lease.id, { status: nextStatus });
      onNotify(res.message, 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update lease status.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  const handleDeleteLease = async (lease: DarkFiberLease) => {
    setBusyId(lease.id);
    try {
      await ispApi.deleteDarkFiberLease(token, lease.id);
      onNotify(`Removed dark fiber lease ${lease.leaseCode}.`, 'success');
      await onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete lease.', 'error');
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <p className="font-mono text-[11px] uppercase tracking-widest text-cyan-400">
            Carrier Transmission & Optical Core Inventory
          </p>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            Dark Fiber Core Lease Manager
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Track Leased-In and Leased-Out inter-POP and inter-city dark fiber cores, cable IDs, TIA-598 core colors, monthly rates, and contract expiries.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((v) => !v)}
          className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-cyan-400"
        >
          <PlusCircle className="h-4 w-4" />
          Add Dark Fiber Core Lease
        </button>
      </div>

      {/* Summary KPI Row */}
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Leased-In Dark Cores</span>
            <ArrowDownLeft className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {metrics.leasedInCores} <span className="text-xs font-normal text-slate-400">cores</span>
          </div>
          <div className="mt-1 font-mono text-xs text-amber-400 tabular-nums">
            ৳{metrics.monthlyCost.toLocaleString()}/mo OpEx
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Leased-Out Dark Cores</span>
            <ArrowUpRight className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {metrics.leasedOutCores} <span className="text-xs font-normal text-slate-400">cores</span>
          </div>
          <div className="mt-1 font-mono text-xs text-emerald-400 tabular-nums">
            ৳{metrics.monthlyRev.toLocaleString()}/mo Revenue
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Net Monthly Fiber Balance</span>
            <Cable className="h-4 w-4 text-cyan-400" />
          </div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              metrics.netBalance >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {metrics.netBalance >= 0 ? '+' : '-'}৳{Math.abs(metrics.netBalance).toLocaleString()}
          </div>
          <div className="mt-1 font-mono text-xs text-slate-400">
            {leases.length} active carrier agreements
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>Renewals & Expiring (&le;45d)</span>
            <CalendarClock className="h-4 w-4 text-rose-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-rose-400 tabular-nums">
            {metrics.expiringCount}
          </div>
          <div className="mt-1 font-mono text-xs text-slate-400">Contracts needing review</div>
        </div>
      </div>

      {/* Add Dark Fiber Lease Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateLease}
          className="rounded-xl border border-slate-800 bg-[#0d1526] p-5 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-sm font-semibold text-slate-100">Record Dark Fiber Core Lease</h3>
            <div className="flex items-center gap-1 rounded-lg border border-slate-700 bg-[#090f1d] p-1 text-xs">
              {(['Leased-In', 'Leased-Out'] as const).map((dir) => (
                <button
                  key={dir}
                  type="button"
                  onClick={() => setDirection(dir)}
                  className={`rounded-md px-3 py-1 font-mono font-semibold ${
                    direction === dir
                      ? dir === 'Leased-In'
                        ? 'bg-amber-500 text-slate-950'
                        : 'bg-emerald-500 text-slate-950'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {dir}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-3.5 md:grid-cols-4">
            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Partner Carrier / ISP *</span>
              <input
                type="text"
                required
                value={partnerCarrier}
                onChange={(e) => setPartnerCarrier(e.target.value)}
                placeholder="e.g. Summit Communications / Fiber@Home"
                className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-300">From POP / City *</span>
              <input
                type="text"
                required
                value={fromPopOrCity}
                onChange={(e) => setFromPopOrCity(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-300">To POP / City *</span>
              <input
                type="text"
                required
                value={toPopOrCity}
                onChange={(e) => setToPopOrCity(e.target.value)}
                placeholder="e.g. Chattogram Agrabad POP"
                className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </label>
            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Cable ID *</span>
              <input
                type="text"
                required
                value={cableId}
                onChange={(e) => setCableId(e.target.value)}
                placeholder="SC-DHK-CTG-48C-09"
                className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs uppercase text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Fiber Core Color *</span>
              <div className="flex items-center gap-2">
                <span
                  className="h-4 w-4 shrink-0 rounded-full border border-slate-600"
                  style={{ backgroundColor: getFiberCoreHex(coreColor) }}
                />
                <select
                  value={coreColor}
                  onChange={(e) => setCoreColor(e.target.value as FiberCoreColor)}
                  className="min-w-0 flex-1 rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                >
                  {FIBER_CORE_OPTIONS.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.value}
                    </option>
                  ))}
                </select>
              </div>
            </label>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Core #</span>
                <input
                  type="number"
                  min={1}
                  value={coreNumber}
                  onChange={(e) => setCoreNumber(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Core Qty</span>
                <input
                  type="number"
                  min={1}
                  value={coreCount}
                  onChange={(e) => setCoreCount(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                />
              </label>
            </div>

            <div className="grid grid-cols-2 gap-2">
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">Distance (km) *</span>
                <input
                  type="number"
                  step="0.1"
                  min={0.1}
                  required
                  value={distanceKm}
                  onChange={(e) => setDistanceKm(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs text-slate-300">OTDR Loss (dB)</span>
                <input
                  type="number"
                  step="0.1"
                  value={otdrLossDb}
                  onChange={(e) => setOtdrLossDb(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-2.5 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                />
              </label>
            </div>

            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Monthly Lease Rate (BDT) *</span>
              <input
                type="number"
                min={0}
                required
                value={monthlyRateBdt}
                onChange={(e) => setMonthlyRateBdt(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Contract Start Date</span>
              <input
                type="date"
                value={contractStartDate}
                onChange={(e) => setContractStartDate(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </label>

            <label className="block space-y-1">
              <span className="text-xs text-slate-300">Contract Expiry Date *</span>
              <input
                type="date"
                required
                value={contractExpiryDate}
                onChange={(e) => setContractExpiryDate(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </label>

            <label className="block space-y-1 md:col-span-2">
              <span className="text-xs text-slate-300">Link Notes / DWDM Wavelength</span>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. 100G DWDM Mux primary ring, IRU renewal clause 30d"
                className="w-full rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </label>
          </div>

          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowAddForm(false)}
              className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs text-slate-300 hover:bg-slate-800"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Dark Fiber Lease'}
            </button>
          </div>
        </form>
      )}

      {/* Filter + Table */}
      <div className="rounded-xl border border-slate-800 bg-[#0d1526]">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-4 py-3">
          <div className="flex items-center gap-1.5 text-xs">
            {(
              [
                { id: 'ALL', label: `All (${leases.length})` },
                { id: 'Leased-In', label: 'Leased-In' },
                { id: 'Leased-Out', label: 'Leased-Out' },
                { id: 'EXPIRING', label: `Expiring (${metrics.expiringCount})` },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilter(tab.id)}
                className={`rounded-md px-3 py-1.5 font-medium transition ${
                  filter === tab.id
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-500" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search carrier, cable ID, route..."
              className="w-full rounded-lg border border-slate-700 bg-[#090f1d] py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 font-mono text-[11px] uppercase text-slate-400">
                <th className="px-4 py-3">Lease & Direction</th>
                <th className="px-4 py-3">Partner Carrier & Route</th>
                <th className="px-4 py-3">Cable ID & Core Color</th>
                <th className="px-4 py-3 text-right">Distance / OTDR</th>
                <th className="px-4 py-3 text-right">Monthly Rate</th>
                <th className="px-4 py-3">Contract Expiry</th>
                <th className="px-4 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredLeases.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                    No dark fiber core leases match the current filter.
                  </td>
                </tr>
              ) : (
                filteredLeases.map((lease) => {
                  const statusColor =
                    lease.status === 'Active'
                      ? 'text-emerald-400'
                      : lease.status === 'Expiring Soon'
                        ? 'text-amber-400'
                        : lease.status === 'Expired'
                          ? 'text-rose-400'
                          : 'text-cyan-400';

                  return (
                    <tr key={lease.id} className="hover:bg-slate-800/25">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-slate-100">{lease.leaseCode}</div>
                        <div
                          className={`mt-0.5 font-mono text-[11px] font-semibold ${
                            lease.direction === 'Leased-In' ? 'text-amber-400' : 'text-emerald-400'
                          }`}
                        >
                          {lease.direction}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-semibold text-slate-100">{lease.partnerCarrier}</div>
                        <div className="mt-0.5 text-slate-400">
                          {lease.fromPopOrCity} → {lease.toPopOrCity}
                        </div>
                        {lease.notes && (
                          <div className="mt-0.5 text-[11px] text-slate-500">{lease.notes}</div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-mono text-cyan-300">{lease.cableId}</div>
                        <div className="mt-1 inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-300">
                          <span
                            className="h-2.5 w-2.5 rounded-full border border-slate-500"
                            style={{ backgroundColor: getFiberCoreHex(lease.coreColor) }}
                          />
                          {lease.coreColor} · {lease.coreCount}C
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums text-slate-200">
                        <div>{lease.distanceKm} km</div>
                        <div className="text-[11px] text-slate-400">
                          {lease.otdrLossDb !== undefined ? `${lease.otdrLossDb} dB` : '—'}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-slate-100">
                        ৳{lease.monthlyRateBdt.toLocaleString()}
                        <div className="text-[10px] font-normal text-slate-400">/month</div>
                      </td>
                      <td className="px-4 py-3 font-mono">
                        <div className="text-slate-200">{lease.contractExpiryDate}</div>
                        <div className={`mt-0.5 text-[11px] font-semibold ${statusColor}`}>
                          {lease.status}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            disabled={busyId === lease.id}
                            onClick={() => handleToggleMaintenance(lease)}
                            title={
                              lease.status === 'Maintenance'
                                ? 'Return to Active'
                                : 'Mark Maintenance'
                            }
                            className="rounded-md border border-slate-700 p-1.5 text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300 disabled:opacity-50"
                          >
                            <Wrench className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            disabled={busyId === lease.id}
                            onClick={() => handleDeleteLease(lease)}
                            title="Delete Lease"
                            className="rounded-md border border-slate-700 p-1.5 text-slate-400 hover:border-rose-500/50 hover:text-rose-400 disabled:opacity-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

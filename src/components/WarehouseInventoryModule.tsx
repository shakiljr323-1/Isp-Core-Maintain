import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowUpRight,
  Box,
  Cable,
  Cpu,
  HardDrive,
  PackagePlus,
  Plus,
  Wrench,
} from 'lucide-react';
import { ispApi } from '../api/client';
import type {
  InventoryItem,
  OpticalSplitter,
  StaffAccount,
  StockLedgerEntry,
  Subscriber,
  SupportTicket,
} from '../types';

interface WarehouseInventoryModuleProps {
  token: string;
  inventoryItems: InventoryItem[];
  stockLedger: StockLedgerEntry[];
  staff: StaffAccount[];
  splitters: OpticalSplitter[];
  subscribers: Subscriber[];
  tickets: SupportTicket[];
  onRefresh: () => Promise<void>;
  onToast: (msg: string) => void;
}

const CATEGORIES: InventoryItem['category'][] = [
  'Fiber Cable',
  'ONU',
  'SFP Module',
  'TJ Box',
  'Splitter',
  'Patch Cord',
  'Router',
];

export const WarehouseInventoryModule: React.FC<WarehouseInventoryModuleProps> = ({
  token,
  inventoryItems,
  stockLedger,
  staff,
  splitters,
  subscribers,
  tickets,
  onRefresh,
  onToast,
}) => {
  const [catFilter, setCatFilter] = useState<'ALL' | InventoryItem['category']>('ALL');
  const [showAddForm, setShowAddForm] = useState(false);

  // Add item form state
  const [newName, setNewName] = useState('');
  const [newSku, setNewSku] = useState('');
  const [newDrumCode, setNewDrumCode] = useState('');
  const [newCategory, setNewCategory] = useState<InventoryItem['category']>('Fiber Cable');
  const [newStock, setNewStock] = useState('2000');
  const [newMinThreshold, setNewMinThreshold] = useState('300');
  const [newCost, setNewCost] = useState('22');
  const [adding, setAdding] = useState(false);

  // Engineer dispatch / auto-deduct form state
  const [deductItemId, setDeductItemId] = useState(inventoryItems[0]?.id || '');
  const [deductQty, setDeductQty] = useState('1');
  const [deductEngineerId, setDeductEngineerId] = useState('');
  const [deductAction, setDeductAction] = useState<StockLedgerEntry['action']>('Customer Install Auto-Deduct');
  const [deductRefSub, setDeductRefSub] = useState('');
  const [deductTicketId, setDeductTicketId] = useState('');
  const [resolveSelectedTicket, setResolveSelectedTicket] = useState(true);
  const [deductSplitterId, setDeductSplitterId] = useState('');
  const [deductNotes, setDeductNotes] = useState('');
  const [deducting, setDeducting] = useState(false);

  const engineers = useMemo(
    () => staff.filter((s) => s.role === 'engineer' || s.role === 'admin'),
    [staff]
  );

  const openTickets = useMemo(
    () => tickets.filter((t) => t.status !== 'Resolved'),
    [tickets]
  );

  const stats = useMemo(() => {
    const fiberMetersLeft = inventoryItems
      .filter((i) => i.category === 'Fiber Cable')
      .reduce((sum, i) => sum + Math.max(0, i.totalStock - i.usedQty), 0);
    const onusLeft = inventoryItems
      .filter((i) => i.category === 'ONU')
      .reduce((sum, i) => sum + Math.max(0, i.totalStock - i.usedQty), 0);
    const sfpLeft = inventoryItems
      .filter((i) => i.category === 'SFP Module')
      .reduce((sum, i) => sum + Math.max(0, i.totalStock - i.usedQty), 0);
    const tjBoxLeft = inventoryItems
      .filter((i) => i.category === 'TJ Box')
      .reduce((sum, i) => sum + Math.max(0, i.totalStock - i.usedQty), 0);
    const lowStockCount = inventoryItems.filter((i) => {
      const rem = i.totalStock - i.usedQty;
      const threshold = i.minThreshold ?? Math.max(5, Math.round(i.totalStock * 0.15));
      return rem <= threshold;
    }).length;
    const totalValuationBdt = inventoryItems.reduce(
      (sum, i) => sum + Math.max(0, i.totalStock - i.usedQty) * (i.unitCostBdt || 0),
      0
    );
    return { fiberMetersLeft, onusLeft, sfpLeft, tjBoxLeft, lowStockCount, totalValuationBdt };
  }, [inventoryItems]);

  const visibleItems = useMemo(
    () => (catFilter === 'ALL' ? inventoryItems : inventoryItems.filter((i) => i.category === catFilter)),
    [inventoryItems, catFilter]
  );

  const handleCreateItem = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onToast('Sign in as NOC Admin or Head of Ops to add warehouse stock.');
      return;
    }
    setAdding(true);
    try {
      await ispApi.createInventoryItem(token, {
        name: newName.trim(),
        sku: newSku.trim() || undefined,
        drumCode: newCategory === 'Fiber Cable' ? newDrumCode.trim() || undefined : undefined,
        minThreshold: Number(newMinThreshold) || undefined,
        category: newCategory,
        totalStock: Number(newStock),
        unitCostBdt: Number(newCost) || 0,
      });
      setNewName('');
      setNewSku('');
      setNewDrumCode('');
      setShowAddForm(false);
      await onRefresh();
      onToast('Added warehouse stock batch and recorded ledger entry.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Failed to add inventory item.');
    } finally {
      setAdding(false);
    }
  };

  const handleRestockQuick = async (item: InventoryItem) => {
    if (!token) {
      onToast('Sign in as NOC Admin or Head of Ops to restock warehouse items.');
      return;
    }
    const addQty = item.category === 'Fiber Cable' ? 1000 : 10;
    try {
      await ispApi.restockInventory(token, {
        itemId: item.id,
        qty: addQty,
        notes: `Quick warehouse replenishment (+${addQty} ${item.unit})`,
      });
      await onRefresh();
      onToast(`Restocked ${item.name} (+${addQty} ${item.unit}).`);
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Restock failed.');
    }
  };

  const handleDeductSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!token) {
      onToast('Sign in to assign materials and auto-deduct warehouse stock.');
      return;
    }
    const targetItemId = deductItemId || inventoryItems[0]?.id;
    if (!targetItemId) return;
    setDeducting(true);
    try {
      const refId =
        deductAction === 'Ticket Resolution Auto-Deduct'
          ? deductTicketId || undefined
          : deductRefSub || undefined;
      await ispApi.consumeInventory(token, {
        itemId: targetItemId,
        qty: Number(deductQty),
        engineerId: deductEngineerId || undefined,
        action: deductAction,
        referenceId: refId,
        resolveTicketId:
          deductAction === 'Ticket Resolution Auto-Deduct' && resolveSelectedTicket && deductTicketId
            ? deductTicketId
            : undefined,
        splitterId: deductSplitterId || undefined,
        notes: deductNotes.trim() || `${deductAction}${refId ? ` (${refId})` : ''}`,
      });
      setDeductNotes('');
      await onRefresh();
      onToast('Stock auto-deducted and logged to Engineer Stock Ledger.');
    } catch (err) {
      onToast(err instanceof Error ? err.message : 'Stock deduction failed.');
    } finally {
      setDeducting(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-slate-800/80 bg-[#0d1526] p-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-400">
            <HardDrive className="h-4 w-4" />
            <span>Optical Warehouse & Field Stock Ledger</span>
          </div>
          <h2 className="mt-1 text-xl font-bold text-slate-100">
            Fiber Cable Drums, ONUs, SFP Modules & TJ Box Inventory
          </h2>
          <p className="mt-1 text-xs text-slate-400">
            Track drum lengths (meters), active stock levels, and auto-deduct hardware during customer installs or ticket resolution.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowAddForm((prev) => !prev)}
          className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400"
        >
          <PackagePlus className="h-3.5 w-3.5" />
          <span>{showAddForm ? 'Close Form' : 'Add Stock / Fiber Drum'}</span>
        </button>
      </div>

      {/* Category KPIs */}
      <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-4">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400">
            <span>Fiber Drums</span>
            <Cable className="h-3.5 w-3.5 text-cyan-400" />
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-cyan-300">
            {stats.fiberMetersLeft.toLocaleString()} m
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Available armored & drop cable</div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-4">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400">
            <span>ONU Stock</span>
            <Cpu className="h-3.5 w-3.5 text-emerald-400" />
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-300">
            {stats.onusLeft} pcs
          </div>
          <div className="mt-1 text-[11px] text-slate-400">GPON / XPON CPE units</div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-4">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400">
            <span>SFP+ Modules</span>
            <Cpu className="h-3.5 w-3.5 text-violet-400" />
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-violet-300">
            {stats.sfpLeft} pcs
          </div>
          <div className="mt-1 text-[11px] text-slate-400">10G LR / GPON C++ transceivers</div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-4">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400">
            <span>TJ Boxes</span>
            <Box className="h-3.5 w-3.5 text-amber-400" />
          </div>
          <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-amber-300">
            {stats.tjBoxLeft} pcs
          </div>
          <div className="mt-1 text-[11px] text-slate-400">Splice closures ready for pole</div>
        </div>

        <div className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-4">
          <div className="flex items-center justify-between text-[11px] uppercase tracking-wider text-slate-400">
            <span>Valuation / Alerts</span>
            <AlertTriangle className={`h-3.5 w-3.5 ${stats.lowStockCount > 0 ? 'text-rose-400' : 'text-slate-500'}`} />
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-slate-100">
            ৳{stats.totalValuationBdt.toLocaleString()}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            <span className={stats.lowStockCount > 0 ? 'font-semibold text-rose-400' : 'text-emerald-400'}>
              {stats.lowStockCount} low-stock SKU(s)
            </span>
          </div>
        </div>
      </div>

      {/* Collapsible Add New Warehouse Batch / Fiber Drum Form */}
      {showAddForm && (
        <form
          onSubmit={handleCreateItem}
          className="rounded-xl border border-cyan-500/30 bg-[#0d1526] p-5 space-y-4"
        >
          <div className="text-sm font-semibold text-cyan-300">Register New Warehouse SKU or Fiber Cable Drum</div>
          <div className="grid grid-cols-1 gap-3 md:grid-cols-3 lg:grid-cols-6">
            <div className="lg:col-span-2">
              <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Item / Drum Name</label>
              <input
                type="text"
                required
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder="e.g. 12-Core Armored Fiber Drum (4km)"
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Category</label>
              <select
                value={newCategory}
                onChange={(e) => setNewCategory(e.target.value as InventoryItem['category'])}
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">SKU / Drum ID</label>
              <input
                type="text"
                value={newCategory === 'Fiber Cable' ? newDrumCode : newSku}
                onChange={(e) =>
                  newCategory === 'Fiber Cable' ? setNewDrumCode(e.target.value) : setNewSku(e.target.value)
                }
                placeholder={newCategory === 'Fiber Cable' ? 'DRM-2026-09' : 'SFP-10G-LR'}
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">
                Stock ({newCategory === 'Fiber Cable' ? 'Meters' : 'Pcs'})
              </label>
              <input
                type="number"
                min={1}
                required
                value={newStock}
                onChange={(e) => setNewStock(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Unit Cost (BDT)</label>
              <input
                type="number"
                min={0}
                value={newCost}
                onChange={(e) => setNewCost(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-400">
              <span>Low-Stock Alert Threshold:</span>
              <input
                type="number"
                min={1}
                value={newMinThreshold}
                onChange={(e) => setNewMinThreshold(e.target.value)}
                className="w-24 rounded-md border border-slate-700 bg-[#070b14] px-2 py-1 font-mono text-xs text-slate-100"
              />
            </div>
            <button
              type="submit"
              disabled={adding}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{adding ? 'Saving...' : 'Save Warehouse Batch'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Main Split: Inventory Grid + Auto-Deduct Assignment Panel */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-3">
        {/* Warehouse Stock Table (2 cols) */}
        <div className="xl:col-span-2 rounded-xl border border-slate-800/80 bg-[#0d1526] overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-3">
            <h3 className="text-sm font-semibold text-slate-100">Warehouse Stock Register</h3>
            <div className="flex flex-wrap items-center gap-1">
              {(['ALL', 'Fiber Cable', 'ONU', 'SFP Module', 'TJ Box', 'Splitter', 'Patch Cord'] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCatFilter(cat)}
                  className={`whitespace-nowrap rounded-md px-2.5 py-1 text-[11px] font-medium transition ${
                    catFilter === cat
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'text-slate-400 hover:bg-slate-800/70 hover:text-slate-200 border border-transparent'
                  }`}
                >
                  {cat === 'ALL' ? 'All Stock' : cat}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-[#070b14]/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="px-4 py-2.5">Material / Drum SKU</th>
                  <th className="px-4 py-2.5">Category</th>
                  <th className="px-4 py-2.5">Remaining / Total</th>
                  <th className="px-4 py-2.5 text-right">Unit Cost</th>
                  <th className="px-4 py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {visibleItems.map((item) => {
                  const remaining = Math.max(0, item.totalStock - item.usedQty);
                  const pct = item.totalStock > 0 ? Math.round((remaining / item.totalStock) * 100) : 0;
                  const threshold = item.minThreshold ?? Math.max(5, Math.round(item.totalStock * 0.15));
                  const isLow = remaining <= threshold;
                  return (
                    <tr key={item.id} className="hover:bg-slate-900/40">
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-100">{item.name}</div>
                        <div className="mt-0.5 font-mono text-[10px] text-slate-400">
                          {item.drumCode ? `DRUM: ${item.drumCode}` : item.sku ? `SKU: ${item.sku}` : item.id}
                          {item.assignedToName ? ` · Custodian: ${item.assignedToName}` : ''}
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="rounded bg-slate-800/90 px-2 py-0.5 text-[11px] font-medium text-slate-300">
                          {item.category}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center justify-between font-mono text-xs tabular-nums">
                          <span className={isLow ? 'font-bold text-rose-400' : 'font-semibold text-emerald-300'}>
                            {remaining.toLocaleString()} {item.unit}
                          </span>
                          <span className="text-[10px] text-slate-500">
                            / {item.totalStock.toLocaleString()}
                          </span>
                        </div>
                        <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full ${
                              isLow ? 'bg-rose-500' : pct < 40 ? 'bg-amber-400' : 'bg-cyan-400'
                            }`}
                            style={{ width: `${Math.min(100, Math.max(4, pct))}%` }}
                          />
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono tabular-nums text-slate-300">
                        ৳{(item.unitCostBdt || 0).toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleRestockQuick(item)}
                          className="whitespace-nowrap rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-cyan-300 transition hover:border-cyan-500/50 hover:bg-cyan-500/10"
                        >
                          +{item.category === 'Fiber Cable' ? '1,000m' : '10 pcs'}
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Field Engineer Dispatch & Auto-Deduct Console */}
        <form
          onSubmit={handleDeductSubmit}
          className="rounded-xl border border-slate-800/80 bg-[#0d1526] p-5 space-y-3.5"
        >
          <div className="flex items-center gap-2 text-sm font-semibold text-slate-100">
            <Wrench className="h-4 w-4 text-cyan-400" />
            <span>Assign & Auto-Deduct Stock</span>
          </div>
          <p className="text-xs text-slate-400">
            Issue hardware to a field engineer or auto-deduct fiber/ONUs directly against a customer installation or ticket resolution.
          </p>

          <div>
            <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Material / Drum</label>
            <select
              value={deductItemId}
              onChange={(e) => setDeductItemId(e.target.value)}
              className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            >
              {inventoryItems.map((i) => (
                <option key={i.id} value={i.id}>
                  {i.name} ({Math.max(0, i.totalStock - i.usedQty)} {i.unit} free)
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Quantity</label>
              <input
                type="number"
                min={1}
                required
                value={deductQty}
                onChange={(e) => setDeductQty(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Field Engineer</label>
              <select
                value={deductEngineerId}
                onChange={(e) => setDeductEngineerId(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                <option value="">Current Operator</option>
                {engineers.map((eng) => (
                  <option key={eng.id} value={eng.id}>
                    {eng.fullName} ({eng.zone})
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Deduction Trigger</label>
            <select
              value={deductAction}
              onChange={(e) => setDeductAction(e.target.value as StockLedgerEntry['action'])}
              className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
            >
              <option value="Customer Install Auto-Deduct">Customer Install Auto-Deduct</option>
              <option value="Ticket Resolution Auto-Deduct">Ticket Resolution Auto-Deduct</option>
              <option value="Issue to Engineer">Issue to Field Engineer Van</option>
              <option value="Manual Deduct">Backbone Splice / Maintenance</option>
            </select>
          </div>

          {deductAction === 'Ticket Resolution Auto-Deduct' ? (
            <div className="space-y-2 rounded-lg border border-slate-800 bg-[#070b14]/70 p-3">
              <label className="block text-[11px] uppercase tracking-wider text-slate-400">Link Support Ticket</label>
              <select
                value={deductTicketId}
                onChange={(e) => setDeductTicketId(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-slate-100"
              >
                <option value="">Select open ticket...</option>
                {openTickets.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.id} · {t.userId} ({t.category})
                  </option>
                ))}
              </select>
              <label className="flex items-center gap-2 text-xs text-slate-300">
                <input
                  type="checkbox"
                  checked={resolveSelectedTicket}
                  onChange={(e) => setResolveSelectedTicket(e.target.checked)}
                  className="rounded border-slate-600 bg-slate-900 text-cyan-500"
                />
                <span>Mark selected ticket as Resolved</span>
              </label>
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Subscriber (Opt.)</label>
                <select
                  value={deductRefSub}
                  onChange={(e) => setDeductRefSub(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-2 text-xs text-slate-100"
                >
                  <option value="">None</option>
                  {subscribers.slice(0, 25).map((s) => (
                    <option key={s.id} value={s.userId}>
                      {s.userId} — {s.fullName}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Splitter Box (Opt.)</label>
                <select
                  value={deductSplitterId}
                  onChange={(e) => setDeductSplitterId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-2.5 py-2 text-xs text-slate-100"
                >
                  <option value="">None</option>
                  {splitters.map((sp) => (
                    <option key={sp.id} value={sp.id}>
                      {sp.code} ({sp.name})
                    </option>
                  ))}
                </select>
              </div>
            </div>
          )}

          <div>
            <label className="mb-1 block text-[11px] uppercase tracking-wider text-slate-400">Work Order Note</label>
            <input
              type="text"
              value={deductNotes}
              onChange={(e) => setDeductNotes(e.target.value)}
              placeholder="e.g. Replaced burnt SFP on Mirpur POP-01"
              className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-600 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <button
            type="submit"
            disabled={deducting}
            className="w-full whitespace-nowrap rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition hover:bg-cyan-400 disabled:opacity-50"
          >
            {deducting ? 'Updating Stock Ledger...' : 'Deduct Stock & Log to Engineer Ledger'}
          </button>
        </form>
      </div>

      {/* Engineer Stock Ledger Table */}
      <div className="overflow-hidden rounded-xl border border-slate-800/80 bg-[#0d1526]">
        <div className="flex items-center justify-between border-b border-slate-800 px-4 py-3">
          <div>
            <h3 className="text-sm font-semibold text-slate-100">Engineer Stock Ledger (Audit Trail)</h3>
            <p className="text-[11px] text-slate-400">
              Chronological stock movements across customer installs, ticket resolutions, and warehouse restocks.
            </p>
          </div>
          <span className="font-mono text-xs text-slate-400">{stockLedger.length} entries</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 bg-[#070b14]/80 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="px-4 py-2.5">Timestamp</th>
                <th className="px-4 py-2.5">Engineer / Operator</th>
                <th className="px-4 py-2.5">Item</th>
                <th className="px-4 py-2.5">Delta</th>
                <th className="px-4 py-2.5">Reason / Ref</th>
                <th className="px-4 py-2.5">Notes</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {stockLedger.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-4 py-6 text-center text-slate-400">
                    No stock ledger movements recorded yet.
                  </td>
                </tr>
              ) : (
                stockLedger.map((entry) => {
                  const isAddition = entry.action === 'Restock';
                  return (
                    <tr key={entry.id} className="hover:bg-slate-900/40">
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono text-[11px] tabular-nums text-slate-400">
                        {new Date(entry.createdAt).toLocaleString()}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-medium text-slate-200">
                        {entry.engineerName}
                      </td>
                      <td className="px-4 py-2.5">
                        <div className="text-slate-100">{entry.itemName}</div>
                        <div className="text-[10px] text-slate-500">{entry.category}</div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 font-mono font-bold tabular-nums">
                        <span className={`inline-flex items-center gap-0.5 ${isAddition ? 'text-emerald-400' : 'text-rose-400'}`}>
                          {isAddition ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
                          {isAddition ? `+${entry.qty}` : `-${entry.qty}`} {entry.unit}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5">
                        <div className="text-slate-200">{entry.action}</div>
                        {entry.referenceId && (
                          <div className="font-mono text-[10px] text-cyan-400">Ref: {entry.referenceId}</div>
                        )}
                      </td>
                      <td className="px-4 py-2.5 text-slate-400">{entry.notes}</td>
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

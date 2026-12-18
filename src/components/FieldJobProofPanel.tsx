import React, { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  CheckCircle2,
  ClipboardCheck,
  PackageMinus,
  Radio,
  Wrench,
} from 'lucide-react';
import { FieldJobProofRecord, portalOpsApi } from '../api/client';
import { useLanguage } from '../contexts/LanguageContext';
import type { InventoryItem, Subscriber, SupportTicket } from '../types';

interface FieldJobProofPanelProps {
  token: string;
  subscribers: Subscriber[];
  tickets: SupportTicket[];
  inventory: InventoryItem[];
  onRefresh: () => void;
  onNotify: (msg: string) => void;
  onOpenAuth?: () => void;
}

export const FieldJobProofPanel: React.FC<FieldJobProofPanelProps> = ({
  token,
  subscribers,
  tickets,
  inventory,
  onRefresh,
  onNotify,
  onOpenAuth,
}) => {
  const { t } = useLanguage();
  const [proofs, setProofs] = useState<FieldJobProofRecord[]>([]);
  const [selectedUserId, setSelectedUserId] = useState(subscribers[0]?.userId || '');
  const [selectedTicketNo, setSelectedTicketNo] = useState('');
  const [jobType, setJobType] = useState<FieldJobProofRecord['jobType']>('Fiber Splice Repair');
  const [dropCableMeters, setDropCableMeters] = useState('40');
  const [patchCordCount, setPatchCordCount] = useState('1');
  const [onuReplaced, setOnuReplaced] = useState(false);
  const [onuSerial, setOnuSerial] = useState('');
  const [liveRxDbm, setLiveRxDbm] = useState('-19.4');
  const [customerSignName, setCustomerSignName] = useState('');
  const [photoLabel, setPhotoLabel] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const selectedSub = useMemo(
    () => subscribers.find((s) => s.userId === selectedUserId) || subscribers[0],
    [subscribers, selectedUserId]
  );

  const openTicketsForSub = useMemo(
    () =>
      tickets.filter(
        (tk) => tk.status !== 'Resolved' && (!selectedSub || tk.userId === selectedSub.userId)
      ),
    [tickets, selectedSub]
  );

  useEffect(() => {
    if (selectedSub) {
      setLiveRxDbm(selectedSub.onuRxDbm.toFixed(1));
      setOnuSerial(selectedSub.onuMac || '');
      if (!customerSignName) setCustomerSignName(selectedSub.fullName);
    }
  }, [selectedSub?.id]);

  useEffect(() => {
    if (!token) return;
    let active = true;
    portalOpsApi
      .getState(token)
      .then((res) => {
        if (active) setProofs(res.jobProofs || []);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [token]);

  const stockPreview = useMemo(() => {
    const cable = inventory.find((i) => i.category === 'Fiber Cable');
    const patch = inventory.find((i) => i.category === 'Patch Cord');
    const onu = inventory.find((i) => i.category === 'ONU');
    return {
      cableRemaining: cable ? Math.max(0, cable.totalStock - cable.usedQty) : 0,
      cableName: cable?.name || 'Drop Fiber Cable',
      patchRemaining: patch ? Math.max(0, patch.totalStock - patch.usedQty) : 0,
      patchName: patch?.name || 'SC/APC Patch Cord',
      onuRemaining: onu ? Math.max(0, onu.totalStock - onu.usedQty) : 0,
      onuName: onu?.name || 'GPON ONU Unit',
    };
  }, [inventory]);

  function handlePhotoPick(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const safeName = file.name.replace(/[^\w.\- ]+/g, '').slice(0, 100);
    const sizeKb = Math.max(1, Math.round(file.size / 1024));
    setPhotoLabel(`${safeName} (${sizeKb} KB)`);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedSub) return;
    if (!token) {
      onNotify('Sign in as Field Engineer / NOC to submit job completion proof & deduct warehouse stock.');
      onOpenAuth?.();
      return;
    }
    setSubmitting(true);
    try {
      const res = await portalOpsApi.submitJobProof(token, {
        userId: selectedSub.userId,
        ticketNo: selectedTicketNo || undefined,
        jobType,
        dropCableMeters: Math.max(0, Number(dropCableMeters) || 0),
        patchCordCount: Math.max(0, Number(patchCordCount) || 0),
        onuReplaced,
        onuSerial: onuSerial.trim() || undefined,
        liveRxDbm: Number(liveRxDbm) || -19.5,
        customerSignName: customerSignName.trim() || selectedSub.fullName,
        photoLabel: photoLabel.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setProofs(res.jobProofs);
      setNotes('');
      setPhotoLabel('');
      setSelectedTicketNo('');
      onNotify(res.message);
      onRefresh();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to save job proof');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Warehouse Auto-Deduct Stock Snapshot */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{stockPreview.cableName}</span>
            <PackageMinus className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {stockPreview.cableRemaining.toLocaleString()} m
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">Auto-deducted on proof submit</div>
        </div>

        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{stockPreview.patchName}</span>
            <Wrench className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {stockPreview.patchRemaining.toLocaleString()} pcs
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">Live warehouse balance</div>
        </div>

        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-xs text-slate-400">
            <span>{stockPreview.onuName}</span>
            <Radio className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-1.5 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {stockPreview.onuRemaining.toLocaleString()} pcs
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">Deducted when ONU replaced</div>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Form */}
        <form onSubmit={handleSubmit} className="noc-card rounded-xl p-5 lg:col-span-6 space-y-4">
          <div className="border-b border-slate-800 pb-3">
            <h3 className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <ClipboardCheck className="h-4 w-4 text-cyan-400" />
              <span>{t('eng.proofTitle')}</span>
            </h3>
            <p className="mt-0.5 text-xs text-slate-400">
              Logs verified optical dBm, updates subscriber laser telemetry, resolves linked ticket, and deducts materials from inventory.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-300">Subscriber</label>
              <select
                value={selectedUserId}
                onChange={(e) => {
                  setSelectedUserId(e.target.value);
                  const nextSub = subscribers.find((s) => s.userId === e.target.value);
                  if (nextSub) setCustomerSignName(nextSub.fullName);
                }}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              >
                {subscribers.slice(0, 40).map((s) => (
                  <option key={s.id} value={s.userId}>
                    {s.userId} — {s.fullName}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300">Job Type</label>
              <select
                value={jobType}
                onChange={(e) => setJobType(e.target.value as FieldJobProofRecord['jobType'])}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              >
                <option value="New Installation">New Installation</option>
                <option value="Fiber Splice Repair">Fiber Splice Repair</option>
                <option value="ONU Replacement">ONU Replacement</option>
                <option value="Drop Relocate">Drop Relocate</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300">
                Link Open Ticket (Optional Auto-Resolve)
              </label>
              <select
                value={selectedTicketNo}
                onChange={(e) => setSelectedTicketNo(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              >
                <option value="">No linked ticket</option>
                {openTicketsForSub.map((tk) => (
                  <option key={tk.id} value={tk.ticketNo}>
                    {tk.ticketNo} · {tk.category}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300">
                Verified Live ONU Rx (dBm)
              </label>
              <input
                type="number"
                step="0.1"
                min="-40"
                max="-5"
                required
                value={liveRxDbm}
                onChange={(e) => setLiveRxDbm(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300">
                Drop Fiber Cable Used (Meters)
              </label>
              <input
                type="number"
                min="0"
                max="2000"
                value={dropCableMeters}
                onChange={(e) => setDropCableMeters(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300">
                SC/APC Patch Cords Used
              </label>
              <input
                type="number"
                min="0"
                max="50"
                value={patchCordCount}
                onChange={(e) => setPatchCordCount(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100 tabular-nums"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#080d18] px-3 py-2.5">
            <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={onuReplaced}
                onChange={(e) => setOnuReplaced(e.target.checked)}
                className="h-3.5 w-3.5 accent-cyan-500"
              />
              <span>ONU Unit Replaced / Installed (-1 ONU Stock)</span>
            </label>
            <input
              type="text"
              value={onuSerial}
              onChange={(e) => setOnuSerial(e.target.value)}
              placeholder="ONU MAC / Serial"
              className="w-44 rounded border border-slate-700 bg-[#0d1526] px-2.5 py-1 font-mono text-[11px] text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="block text-xs font-semibold text-slate-300">
                Customer Sign-Off Name
              </label>
              <input
                type="text"
                required
                value={customerSignName}
                onChange={(e) => setCustomerSignName(e.target.value)}
                placeholder="Name of person verifying completion"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300">
                Site / Power Meter Photo Proof
              </label>
              <label className="mt-1 flex cursor-pointer items-center justify-between gap-2 rounded-lg border border-dashed border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-300 hover:border-cyan-500/50">
                <span className="inline-flex min-w-0 items-center gap-1.5 truncate">
                  <Camera className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                  <span className="truncate">{photoLabel || 'Attach meter / TJ photo'}</span>
                </span>
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoPick}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-300">Field Notes</label>
            <textarea
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Splice box number, pole tag, or router verification note..."
              className="mt-1 w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
            />
          </div>

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-cyan-500 disabled:opacity-50"
          >
            <CheckCircle2 className="h-4 w-4" />
            <span>{submitting ? 'Saving & Deducting Stock...' : t('eng.submitProof')}</span>
          </button>
        </form>

        {/* Recent Completed Proofs Log */}
        <div className="noc-card rounded-xl p-5 lg:col-span-6 space-y-3">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <h3 className="text-sm font-bold text-slate-100">
              Recent Field Job Proofs ({proofs.length})
            </h3>
            <span className="font-mono text-[11px] text-slate-400">Synced with Warehouse Ledger</span>
          </div>

          {proofs.length === 0 ? (
            <div className="py-10 text-center text-xs text-slate-500">
              No field job proofs recorded yet.
            </div>
          ) : (
            <div className="max-h-[520px] space-y-2.5 overflow-y-auto pr-1">
              {proofs.map((p) => (
                <div
                  key={p.id}
                  className="rounded-lg border border-slate-800 bg-[#080d18] p-3.5 text-xs space-y-2"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="font-semibold text-slate-100">
                      <span className="font-mono text-cyan-300">{p.userId}</span> · {p.subscriberName}
                      {p.ticketNo && (
                        <span className="ml-2 font-mono text-[11px] text-emerald-400">
                          {p.ticketNo} Resolved
                        </span>
                      )}
                    </div>
                    <span
                      className={`font-mono text-xs font-bold tabular-nums ${
                        p.liveRxDbm >= -24
                          ? 'text-emerald-400'
                          : p.liveRxDbm >= -27.5
                            ? 'text-amber-400'
                            : 'text-rose-400'
                      }`}
                    >
                      {p.liveRxDbm.toFixed(1)} dBm
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[11px] text-slate-400">
                    <span className="text-slate-200">{p.jobType}</span>
                    <span>Sign-off: {p.customerSignName}</span>
                    {p.photoLabel && <span className="text-cyan-300">Photo: {p.photoLabel}</span>}
                  </div>

                  <p className="text-slate-400">{p.notes}</p>

                  <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2 font-mono text-[11px]">
                    <span className="text-amber-300">
                      Stock: {p.stockDeductedSummary.join(' · ')}
                    </span>
                    <span className="text-slate-500">
                      {p.completedBy} · {new Date(p.createdAt).toLocaleString()}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, Cable, CheckCircle2, Plus, Save, Trash2, X } from 'lucide-react';
import { ispApi } from '../api/client';
import { FieldAsset, OpticalSplitter, TjSpliceConnection } from '../types';

export const TIA_598_CORES = [
  { core: 1, name: 'Blue', hex: '#2563eb', text: '#ffffff' },
  { core: 2, name: 'Orange', hex: '#f97316', text: '#0f172a' },
  { core: 3, name: 'Green', hex: '#16a34a', text: '#ffffff' },
  { core: 4, name: 'Brown', hex: '#92400e', text: '#ffffff' },
  { core: 5, name: 'Slate', hex: '#64748b', text: '#ffffff' },
  { core: 6, name: 'White', hex: '#f8fafc', text: '#0f172a' },
  { core: 7, name: 'Red', hex: '#dc2626', text: '#ffffff' },
  { core: 8, name: 'Black', hex: '#1e293b', text: '#e2e8f0' },
  { core: 9, name: 'Yellow', hex: '#eab308', text: '#0f172a' },
  { core: 10, name: 'Violet', hex: '#9333ea', text: '#ffffff' },
  { core: 11, name: 'Rose', hex: '#f472b6', text: '#0f172a' },
  { core: 12, name: 'Aqua', hex: '#06b6d4', text: '#0f172a' },
] as const;

interface TjBoxSpliceDiagramModalProps {
  open: boolean;
  asset: FieldAsset | null;
  splitters?: OpticalSplitter[];
  token: string | null;
  onClose: () => void;
  onRequireAuth?: () => void;
  onSaved?: () => void;
}

export const TjBoxSpliceDiagramModal: React.FC<TjBoxSpliceDiagramModalProps> = ({
  open,
  asset,
  splitters = [],
  token,
  onClose,
  onRequireAuth,
  onSaved,
}) => {
  const [splices, setSplices] = useState<TjSpliceConnection[]>([]);
  const [pendingInCore, setPendingInCore] = useState<number | null>(null);
  const [selectedSpliceId, setSelectedSpliceId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  useEffect(() => {
    if (!open || !asset) return;
    const initial = asset.splices && asset.splices.length > 0 ? asset.splices : [];
    setSplices(initial);
    setSelectedSpliceId(initial[0]?.id || null);
    setPendingInCore(null);
    setNotice(null);
  }, [open, asset]);

  const selectedSplice = useMemo(
    () => splices.find((s) => s.id === selectedSpliceId) || null,
    [splices, selectedSpliceId]
  );

  if (!open || !asset) return null;

  const coreColor = (num: number) => TIA_598_CORES[(num - 1) % 12] || TIA_598_CORES[0];

  const handleClickIncomingCore = (coreNum: number) => {
    setPendingInCore((prev) => (prev === coreNum ? null : coreNum));
    const existing = splices.find((s) => s.inCore === coreNum);
    if (existing) setSelectedSpliceId(existing.id);
  };

  const handleClickOutgoingCore = (outCoreNum: number) => {
    if (pendingInCore !== null) {
      const existingIdx = splices.findIndex((s) => s.inCore === pendingInCore);
      const defaultSplitter = splitters.find((sp) => sp.id === asset.splitterId) || splitters[0];
      const nextId = `${asset.code}-sp-${pendingInCore}-${outCoreNum}-${Date.now().toString(36).slice(-3)}`;
      const newSplice: TjSpliceConnection = {
        id: existingIdx >= 0 ? splices[existingIdx].id : nextId,
        inCore: pendingInCore,
        outCore: outCoreNum,
        targetType: existingIdx >= 0 ? splices[existingIdx].targetType : 'Splitter',
        targetLabel:
          existingIdx >= 0
            ? splices[existingIdx].targetLabel
            : `${defaultSplitter?.code || 'SPL-Box'} Core #${outCoreNum}`,
        spliceLossDb: existingIdx >= 0 ? splices[existingIdx].spliceLossDb : 0.05,
        status: existingIdx >= 0 ? splices[existingIdx].status : 'Active',
      };
      setSplices((prev) => {
        const filtered = prev.filter((s) => s.inCore !== pendingInCore && s.outCore !== outCoreNum);
        return [...filtered, newSplice].sort((a, b) => a.inCore - b.inCore);
      });
      setSelectedSpliceId(newSplice.id);
      setPendingInCore(null);
      return;
    }
    const existing = splices.find((s) => s.outCore === outCoreNum);
    if (existing) setSelectedSpliceId(existing.id);
  };

  const updateSelected = (patch: Partial<TjSpliceConnection>) => {
    if (!selectedSpliceId) return;
    setSplices((prev) =>
      prev.map((s) => {
        if (s.id !== selectedSpliceId) return s;
        const merged = { ...s, ...patch };
        if (patch.spliceLossDb !== undefined) {
          merged.status = patch.spliceLossDb >= 0.2 ? 'High Loss' : merged.status === 'High Loss' ? 'Active' : merged.status;
        }
        return merged;
      })
    );
  };

  const removeSelected = () => {
    if (!selectedSpliceId) return;
    setSplices((prev) => prev.filter((s) => s.id !== selectedSpliceId));
    setSelectedSpliceId(null);
  };

  const addQuickNextSplice = () => {
    const usedIn = new Set(splices.map((s) => s.inCore));
    const usedOut = new Set(splices.map((s) => s.outCore));
    const freeIn = TIA_598_CORES.find((c) => !usedIn.has(c.core))?.core;
    const freeOut = TIA_598_CORES.find((c) => !usedOut.has(c.core))?.core;
    if (!freeIn || !freeOut) {
      setNotice({ type: 'err', text: 'All 12 cores on Tray #1 are already spliced. Select a splice to edit or remove.' });
      return;
    }
    const item: TjSpliceConnection = {
      id: `${asset.code}-sp-${freeIn}-${freeOut}-${Date.now().toString(36).slice(-3)}`,
      inCore: freeIn,
      outCore: freeOut,
      targetType: 'Drop',
      targetLabel: `Distribution Core #${freeOut}`,
      spliceLossDb: 0.05,
      status: 'Active',
    };
    setSplices((prev) => [...prev, item].sort((a, b) => a.inCore - b.inCore));
    setSelectedSpliceId(item.id);
  };

  const handleSave = async () => {
    if (!token) {
      onRequireAuth?.();
      return;
    }
    setSaving(true);
    setNotice(null);
    try {
      const res = await ispApi.saveTjBoxSplices(token, asset.id, splices);
      setNotice({ type: 'ok', text: res.message });
      onSaved?.();
    } catch (err) {
      setNotice({ type: 'err', text: err instanceof Error ? err.message : 'Failed to save TJ Box splices.' });
    } finally {
      setSaving(false);
    }
  };

  const activeCount = splices.filter((s) => s.status !== 'Spare').length;
  const highLossCount = splices.filter((s) => s.status === 'High Loss' || s.spliceLossDb >= 0.2).length;
  const avgLoss =
    splices.length > 0
      ? (splices.reduce((acc, s) => acc + s.spliceLossDb, 0) / splices.length).toFixed(2)
      : '0.00';

  const rowHeight = 36;
  const svgHeight = 12 * rowHeight + 24;
  const leftX = 160;
  const rightX = 520;
  const midX = 340;

  return (
    <div className="fixed inset-0 z-[1300] flex items-center justify-center bg-slate-950/85 p-4 backdrop-blur-sm">
      <div className="flex max-h-[94vh] w-full max-w-6xl flex-col overflow-hidden rounded-xl border border-slate-800 bg-[#070b14] text-slate-100 shadow-2xl">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 bg-[#0d1526] px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-amber-500/30 bg-amber-500/10 text-amber-400">
              <Cable className="h-5 w-5" />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <h3 className="truncate text-base font-semibold text-white">
                  TJ Box Optical Splice Diagram — {asset.code}
                </h3>
                <span className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[11px] text-cyan-300 whitespace-nowrap">
                  TIA-598 12-Core Tray
                </span>
              </div>
              <p className="truncate text-xs text-slate-400">
                {asset.name} · {asset.address}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={addQuickNextSplice}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50 hover:text-white whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Free Core Splice
            </button>
            <button
              type="button"
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 whitespace-nowrap"
            >
              <Save className="h-3.5 w-3.5" />
              {saving ? 'Saving Tray...' : 'Save Splice Map'}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-800 p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Close Splice Diagram"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Summary Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 bg-[#0a1020] px-5 py-2.5 text-xs">
          <div className="flex flex-wrap items-center gap-4 font-mono tabular-nums">
            <span className="text-slate-300">
              Active Splices: <strong className="text-cyan-300">{activeCount}</strong>/{splices.length}
            </span>
            <span className="text-slate-300">
              Avg Fusion Loss: <strong className="text-emerald-300">{avgLoss} dB</strong>
            </span>
            <span className="text-slate-300">
              High Loss (&ge;0.20 dB):{' '}
              <strong className={highLossCount > 0 ? 'text-rose-400' : 'text-emerald-400'}>
                {highLossCount}
              </strong>
            </span>
          </div>
          <div className="text-[11px] text-slate-400">
            {pendingInCore !== null ? (
              <span className="font-medium text-amber-300">
                Incoming Core #{pendingInCore} ({coreColor(pendingInCore).name}) selected — click any Outgoing Core (right) to fusion-splice.
              </span>
            ) : (
              <span>Click an Incoming Core (left), then click an Outgoing Core (right) to route or re-splice fibers.</span>
            )}
          </div>
        </div>

        {notice && (
          <div
            className={`mx-5 mt-3 rounded-lg border px-3.5 py-2 text-xs ${
              notice.type === 'ok'
                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-200'
                : 'border-rose-500/30 bg-rose-500/10 text-rose-200'
            }`}
          >
            {notice.text}
          </div>
        )}

        {/* Interactive SVG Tray + Inspector */}
        <div className="grid flex-1 grid-cols-1 gap-4 overflow-y-auto p-5 lg:grid-cols-12">
          <div className="lg:col-span-8 rounded-xl border border-slate-800 bg-[#0b1222] p-3 overflow-x-auto">
            <div className="mb-2 flex items-center justify-between px-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              <span>Incoming OLT Trunk (12C)</span>
              <span>Fusion Splice Tray #1</span>
              <span>Outgoing Splitters / Drops</span>
            </div>

            <svg
              viewBox={`0 0 680 ${svgHeight}`}
              className="w-full min-w-[620px] select-none"
              role="img"
              aria-label={`Interactive TIA-598 optical fiber splice diagram for ${asset.code}`}
            >
              {/* Fusion Tray Backdrop */}
              <rect
                x={midX - 52}
                y={8}
                width={104}
                height={svgHeight - 16}
                rx={10}
                fill="#0f172a"
                stroke="#1e293b"
                strokeWidth={1.5}
              />

              {/* Bezier Optical Fibers */}
              {splices.map((sp) => {
                const c = coreColor(sp.inCore);
                const y1 = 24 + (sp.inCore - 1) * rowHeight;
                const y2 = 24 + (sp.outCore - 1) * rowHeight;
                const midY = (y1 + y2) / 2;
                const isSelected = sp.id === selectedSpliceId;
                const isHighLoss = sp.status === 'High Loss' || sp.spliceLossDb >= 0.2;
                const strokeColor = c.core === 8 ? '#94a3b8' : c.hex;

                return (
                  <g
                    key={sp.id}
                    onClick={() => setSelectedSpliceId(sp.id)}
                    className="cursor-pointer"
                  >
                    <path
                      d={`M ${leftX} ${y1} C ${leftX + 95} ${y1}, ${rightX - 95} ${y2}, ${rightX} ${y2}`}
                      fill="none"
                      stroke={strokeColor}
                      strokeWidth={isSelected ? 4.5 : 2.8}
                      strokeDasharray={sp.status === 'Spare' ? '6 4' : undefined}
                      opacity={isSelected ? 1 : 0.85}
                    />
                    {/* Fusion Sleeve Node */}
                    <rect
                      x={midX - 36}
                      y={midY - 11}
                      width={72}
                      height={22}
                      rx={5}
                      fill={isSelected ? '#164e63' : isHighLoss ? '#450a0a' : '#0b1222'}
                      stroke={isSelected ? '#22d3ee' : isHighLoss ? '#f43f5e' : '#334155'}
                      strokeWidth={isSelected ? 1.8 : 1}
                    />
                    <text
                      x={midX}
                      y={midY + 3.5}
                      textAnchor="middle"
                      fontSize="10"
                      fontFamily="monospace"
                      fill={isHighLoss ? '#fda4af' : '#e2e8f0'}
                    >
                      {sp.spliceLossDb.toFixed(2)} dB
                    </text>
                  </g>
                );
              })}

              {/* Left Incoming TIA-598 Cores */}
              {TIA_598_CORES.map((c, idx) => {
                const y = 24 + idx * rowHeight;
                const isPending = pendingInCore === c.core;
                const linked = splices.find((s) => s.inCore === c.core);
                return (
                  <g
                    key={`in-${c.core}`}
                    onClick={() => handleClickIncomingCore(c.core)}
                    className="cursor-pointer"
                  >
                    <rect
                      x={10}
                      y={y - 13}
                      width={136}
                      height={26}
                      rx={6}
                      fill={isPending ? '#164e63' : '#0f172a'}
                      stroke={isPending ? '#22d3ee' : linked ? '#334155' : '#1e293b'}
                      strokeWidth={isPending ? 2 : 1}
                    />
                    <circle
                      cx={26}
                      cy={y}
                      r={6.5}
                      fill={c.hex}
                      stroke={c.core === 8 ? '#94a3b8' : '#0f172a'}
                      strokeWidth={1.2}
                    />
                    <text x={39} y={y + 4} fontSize="11" fontFamily="monospace" fill="#f1f5f9">
                      #{String(c.core).padStart(2, '0')} {c.name}
                    </text>
                    <circle
                      cx={leftX}
                      cy={y}
                      r={5}
                      fill={linked ? c.hex : '#1e293b'}
                      stroke={isPending ? '#22d3ee' : '#64748b'}
                      strokeWidth={1.5}
                    />
                  </g>
                );
              })}

              {/* Right Outgoing Cores */}
              {TIA_598_CORES.map((c, idx) => {
                const y = 24 + idx * rowHeight;
                const linked = splices.find((s) => s.outCore === c.core);
                return (
                  <g
                    key={`out-${c.core}`}
                    onClick={() => handleClickOutgoingCore(c.core)}
                    className="cursor-pointer"
                  >
                    <circle
                      cx={rightX}
                      cy={y}
                      r={5}
                      fill={linked ? coreColor(linked.inCore).hex : '#1e293b'}
                      stroke={pendingInCore !== null ? '#22d3ee' : '#64748b'}
                      strokeWidth={1.5}
                    />
                    <rect
                      x={rightX + 12}
                      y={y - 13}
                      width={142}
                      height={26}
                      rx={6}
                      fill={linked ? '#0f172a' : '#090e1a'}
                      stroke={pendingInCore !== null ? '#0891b2' : linked ? '#334155' : '#1e293b'}
                      strokeWidth={1}
                    />
                    <text x={rightX + 20} y={y + 3.5} fontSize="10" fontFamily="monospace" fill={linked ? '#e2e8f0' : '#64748b'}>
                      #{String(c.core).padStart(2, '0')}{' '}
                      {linked
                        ? linked.targetLabel.slice(0, 16)
                        : 'Free Core'}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Right Splice Inspector */}
          <div className="lg:col-span-4 flex flex-col gap-3">
            <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4 space-y-3">
              <h4 className="text-sm font-semibold text-white">Selected Fusion Splice</h4>
              {selectedSplice ? (
                <>
                  <div className="flex items-center justify-between rounded-lg border border-slate-800 bg-slate-950/70 px-3 py-2 text-xs font-mono">
                    <span className="flex items-center gap-2">
                      <span
                        className="inline-block h-3 w-3 rounded-full border border-slate-500"
                        style={{ backgroundColor: coreColor(selectedSplice.inCore).hex }}
                      />
                      IN #{selectedSplice.inCore} ({coreColor(selectedSplice.inCore).name})
                    </span>
                    <span className="text-slate-500">&rarr;</span>
                    <span className="text-cyan-300">OUT #{selectedSplice.outCore}</span>
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-slate-400">
                      Outgoing Target Type
                    </label>
                    <select
                      value={selectedSplice.targetType}
                      onChange={(e) =>
                        updateSelected({ targetType: e.target.value as TjSpliceConnection['targetType'] })
                      }
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    >
                      <option value="Splitter">Optical Splitter Feed</option>
                      <option value="Trunk">Inter-POP / Ring Trunk</option>
                      <option value="Drop">Corporate / Dedicated Drop</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] uppercase tracking-wider text-slate-400">
                      Destination Label / Splitter Box
                    </label>
                    <input
                      type="text"
                      value={selectedSplice.targetLabel}
                      onChange={(e) => updateSelected({ targetLabel: e.target.value })}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                    />
                    {splitters.length > 0 && (
                      <div className="mt-1.5 flex flex-wrap gap-1">
                        {splitters.slice(0, 4).map((sp) => (
                          <button
                            key={sp.id}
                            type="button"
                            onClick={() => updateSelected({ targetType: 'Splitter', targetLabel: `${sp.code} (${sp.ratio})` })}
                            className="rounded border border-slate-700 bg-slate-900 px-2 py-0.5 font-mono text-[10px] text-slate-300 hover:border-cyan-500/50 hover:text-cyan-300"
                          >
                            {sp.code}
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-slate-400">
                        Splice Loss (dB)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.01"
                        max="3.00"
                        value={selectedSplice.spliceLossDb}
                        onChange={(e) => updateSelected({ spliceLossDb: Number(e.target.value) || 0.05 })}
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs tabular-nums text-white"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] uppercase tracking-wider text-slate-400">
                        Core Status
                      </label>
                      <select
                        value={selectedSplice.status}
                        onChange={(e) =>
                          updateSelected({ status: e.target.value as TjSpliceConnection['status'] })
                        }
                        className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                      >
                        <option value="Active">Active</option>
                        <option value="Spare">Spare (Dark)</option>
                        <option value="High Loss">High Loss</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                    <span className="inline-flex items-center gap-1.5 text-[11px]">
                      {selectedSplice.spliceLossDb >= 0.2 ? (
                        <>
                          <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
                          <span className="text-rose-300">Re-splice recommended (&ge;0.20 dB)</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                          <span className="text-emerald-300">Within ITU-T fusion loss budget</span>
                        </>
                      )}
                    </span>
                    <button
                      type="button"
                      onClick={removeSelected}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/30 bg-rose-500/10 px-2.5 py-1 text-[11px] font-medium text-rose-300 hover:bg-rose-500/20"
                    >
                      <Trash2 className="h-3 w-3" />
                      Cut Splice
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-xs text-slate-400">
                  Click any colored fiber strand or fusion sleeve on the diagram to inspect or edit its optical splice loss and destination.
                </p>
              )}
            </div>

            {/* TIA-598 Color Legend */}
            <div className="rounded-xl border border-slate-800 bg-[#0d1526] p-4">
              <div className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                TIA-598 12-Core Reference
              </div>
              <div className="grid grid-cols-3 gap-1.5 text-[11px] font-mono">
                {TIA_598_CORES.map((c) => (
                  <div key={c.core} className="flex items-center gap-1.5 rounded bg-slate-950/70 px-2 py-1">
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-slate-600"
                      style={{ backgroundColor: c.hex }}
                    />
                    <span className="truncate text-slate-300">
                      {c.core}.{c.name}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

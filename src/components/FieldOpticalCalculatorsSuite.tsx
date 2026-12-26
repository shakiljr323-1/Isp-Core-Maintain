import React, { useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Calculator,
  GitFork,
  Plus,
  RotateCcw,
  Trash2,
} from 'lucide-react';

type WavelengthKey = '1310nm' | '1490nm' | '1550nm' | '1625nm';

const WAVELENGTH_ATTENUATION: Record<
  WavelengthKey,
  { lossPerKm: number; band: string; usageLabel: string }
> = {
  '1310nm': { lossPerKm: 0.35, band: 'O-Band', usageLabel: 'Upstream (ONU → OLT)' },
  '1490nm': { lossPerKm: 0.25, band: 'S-Band', usageLabel: 'Downstream Data (OLT → ONU)' },
  '1550nm': { lossPerKm: 0.20, band: 'C-Band', usageLabel: 'CATV / RF Overlay / Long-Haul' },
  '1625nm': { lossPerKm: 0.22, band: 'L-Band', usageLabel: 'OTDR / Live Fiber Monitoring' },
};

const PLC_EVEN_SPLITTERS: Array<{ ratio: string; ports: number; lossDb: number }> = [
  { ratio: '1:2', ports: 2, lossDb: 3.5 },
  { ratio: '1:4', ports: 4, lossDb: 7.2 },
  { ratio: '1:8', ports: 8, lossDb: 10.5 },
  { ratio: '1:16', ports: 16, lossDb: 13.8 },
  { ratio: '1:32', ports: 32, lossDb: 17.1 },
  { ratio: '1:64', ports: 64, lossDb: 20.4 },
];

const FBT_UNEVEN_SPLITTERS: Array<{
  ratio: string;
  tapPct: number;
  throughPct: number;
  tapLossDb: number;
  throughLossDb: number;
}> = [
  { ratio: '5/95', tapPct: 5, throughPct: 95, tapLossDb: 13.7, throughLossDb: 0.45 },
  { ratio: '10/90', tapPct: 10, throughPct: 90, tapLossDb: 10.5, throughLossDb: 0.7 },
  { ratio: '15/85', tapPct: 15, throughPct: 85, tapLossDb: 8.6, throughLossDb: 0.95 },
  { ratio: '20/80', tapPct: 20, throughPct: 80, tapLossDb: 7.3, throughLossDb: 1.25 },
  { ratio: '30/70', tapPct: 30, throughPct: 70, tapLossDb: 5.5, throughLossDb: 1.85 },
  { ratio: '40/60', tapPct: 40, throughPct: 60, tapLossDb: 4.3, throughLossDb: 2.5 },
  { ratio: '50/50', tapPct: 50, throughPct: 50, tapLossDb: 3.4, throughLossDb: 3.4 },
];

interface CascadeStage {
  id: string;
  type: 'PLC' | 'FBT';
  ratio: string;
  feedBranch: 'through' | 'tap'; // which branch feeds the NEXT stage (for FBT)
  interStageFiberKm: number;
}

function classifyRxDbm(rx: number): { label: string; textClass: string; boxClass: string } {
  if (rx > -8) {
    return {
      label: 'Receiver Overload Risk (> -8 dBm)',
      textClass: 'text-amber-300',
      boxClass: 'border-amber-500/40 bg-amber-950/25 text-amber-200',
    };
  }
  if (rx >= -23.5) {
    return {
      label: 'Optimal FTTH Signal (-8 to -23.5 dBm)',
      textClass: 'text-emerald-400',
      boxClass: 'border-emerald-500/40 bg-emerald-950/25 text-emerald-200',
    };
  }
  if (rx >= -27.0) {
    return {
      label: 'Marginal / Warning (-23.6 to -27.0 dBm)',
      textClass: 'text-amber-400',
      boxClass: 'border-amber-500/40 bg-amber-950/25 text-amber-200',
    };
  }
  return {
    label: 'Critical LOS Risk (< -27.0 dBm)',
    textClass: 'text-rose-400',
    boxClass: 'border-rose-500/40 bg-rose-950/25 text-rose-200',
  };
}

export const FieldOpticalCalculatorsSuite: React.FC = () => {
  // 1. Optical Power Budget Calculator state
  const [oltTxDbm, setOltTxDbm] = useState<number>(5.0);
  const [wavelength, setWavelength] = useState<WavelengthKey>('1490nm');
  const [fiberKm, setFiberKm] = useState<number>(3.4);
  const [spliceCount, setSpliceCount] = useState<number>(6);
  const [connectorCount, setConnectorCount] = useState<number>(4);
  const [budgetSplitterMode, setBudgetSplitterMode] = useState<'none' | 'plc' | 'cascade'>('plc');
  const [budgetPlcRatio, setBudgetPlcRatio] = useState<string>('1:16');

  // 2. PON Splitter Loss Calculator (Cascading PLC + FBT) state
  const [splitterInputDbm, setSplitterInputDbm] = useState<number>(5.0);
  const [stages, setStages] = useState<CascadeStage[]>([
    { id: 'st-1', type: 'FBT', ratio: '10/90', feedBranch: 'through', interStageFiberKm: 0.6 },
    { id: 'st-2', type: 'FBT', ratio: '20/80', feedBranch: 'through', interStageFiberKm: 0.5 },
    { id: 'st-3', type: 'PLC', ratio: '1:8', feedBranch: 'through', interStageFiberKm: 0 },
  ]);

  // Compute Cascading Splitter Results first so Budget Calculator can optionally link it
  const cascadeBreakdown = useMemo(() => {
    const attenPerKm = WAVELENGTH_ATTENUATION[wavelength].lossPerKm;
    let currentInDbm = splitterInputDbm;
    let totalCascadeLossDb = 0;

    const rows = stages.map((st, idx) => {
      const stageIn = currentInDbm;
      if (st.type === 'PLC') {
        const spec = PLC_EVEN_SPLITTERS.find((p) => p.ratio === st.ratio) || PLC_EVEN_SPLITTERS[2];
        const portOut = Number((stageIn - spec.lossDb).toFixed(2));
        const fiberHopLoss = Number((st.interStageFiberKm * attenPerKm).toFixed(2));
        totalCascadeLossDb += spec.lossDb + fiberHopLoss;
        currentInDbm = Number((portOut - fiberHopLoss).toFixed(2));
        return {
          stageNumber: idx + 1,
          stage: st,
          inputDbm: Number(stageIn.toFixed(2)),
          splitterLossSummary: `Even ${spec.ratio} (-${spec.lossDb} dB across ${spec.ports} ports)`,
          tapOutputDbm: portOut,
          throughOutputDbm: portOut,
          tapLabel: `All ${spec.ports} Ports`,
          throughLabel: `Next Hop (-${fiberHopLoss} dB fiber)`,
          nextInputDbm: currentInDbm,
          verdict: classifyRxDbm(portOut),
        };
      }

      const spec = FBT_UNEVEN_SPLITTERS.find((f) => f.ratio === st.ratio) || FBT_UNEVEN_SPLITTERS[1];
      const tapOut = Number((stageIn - spec.tapLossDb).toFixed(2));
      const throughOut = Number((stageIn - spec.throughLossDb).toFixed(2));
      const fiberHopLoss = Number((st.interStageFiberKm * attenPerKm).toFixed(2));
      const chosenBranchOut = st.feedBranch === 'tap' ? tapOut : throughOut;
      const chosenLoss = st.feedBranch === 'tap' ? spec.tapLossDb : spec.throughLossDb;
      totalCascadeLossDb += chosenLoss + fiberHopLoss;
      currentInDbm = Number((chosenBranchOut - fiberHopLoss).toFixed(2));
      return {
        stageNumber: idx + 1,
        stage: st,
        inputDbm: Number(stageIn.toFixed(2)),
        splitterLossSummary: `FBT ${spec.ratio} (Tap -${spec.tapLossDb} dB / Thru -${spec.throughLossDb} dB)`,
        tapOutputDbm: tapOut,
        throughOutputDbm: throughOut,
        tapLabel: `Tap (${spec.tapPct}%)`,
        throughLabel: `Through (${spec.throughPct}%)`,
        nextInputDbm: currentInDbm,
        verdict: classifyRxDbm(tapOut),
      };
    });

    return {
      rows,
      finalOutputDbm: rows.length > 0 ? rows[rows.length - 1].tapOutputDbm : splitterInputDbm,
      totalCascadeLossDb: Number(totalCascadeLossDb.toFixed(2)),
    };
  }, [splitterInputDbm, stages, wavelength]);

  // Optical Power Budget Calculation
  const budgetResult = useMemo(() => {
    const rate = WAVELENGTH_ATTENUATION[wavelength].lossPerKm;
    const fiberLoss = Number((fiberKm * rate).toFixed(2));
    const spliceLoss = Number((spliceCount * 0.1).toFixed(2));
    const connectorLoss = Number((connectorCount * 0.5).toFixed(2));
    const plcSpec = PLC_EVEN_SPLITTERS.find((p) => p.ratio === budgetPlcRatio);
    const splitterLoss =
      budgetSplitterMode === 'none'
        ? 0
        : budgetSplitterMode === 'plc'
          ? plcSpec?.lossDb || 13.8
          : cascadeBreakdown.totalCascadeLossDb;

    const totalLoss = Number((fiberLoss + spliceLoss + connectorLoss + splitterLoss).toFixed(2));
    const expectedRx = Number((oltTxDbm - totalLoss).toFixed(2));
    const safetyMarginDb = Number((expectedRx - -27.5).toFixed(2));
    const verdict = classifyRxDbm(expectedRx);
    return {
      rate,
      fiberLoss,
      spliceLoss,
      connectorLoss,
      splitterLoss: Number(splitterLoss.toFixed(2)),
      totalLoss,
      expectedRx,
      safetyMarginDb,
      verdict,
    };
  }, [
    oltTxDbm,
    wavelength,
    fiberKm,
    spliceCount,
    connectorCount,
    budgetSplitterMode,
    budgetPlcRatio,
    cascadeBreakdown.totalCascadeLossDb,
  ]);

  function addCascadeStage(type: 'PLC' | 'FBT') {
    if (stages.length >= 5) return;
    setStages((prev) => [
      ...prev,
      {
        id: `st-${Date.now()}`,
        type,
        ratio: type === 'PLC' ? '1:8' : '20/80',
        feedBranch: 'through',
        interStageFiberKm: 0.3,
      },
    ]);
  }

  function updateStage(id: string, patch: Partial<CascadeStage>) {
    setStages((prev) =>
      prev.map((s) => {
        if (s.id !== id) return s;
        const next = { ...s, ...patch };
        if (patch.type === 'PLC' && !PLC_EVEN_SPLITTERS.some((p) => p.ratio === next.ratio)) {
          next.ratio = '1:8';
        }
        if (patch.type === 'FBT' && !FBT_UNEVEN_SPLITTERS.some((f) => f.ratio === next.ratio)) {
          next.ratio = '10/90';
        }
        return next;
      })
    );
  }

  function removeStage(id: string) {
    setStages((prev) => prev.filter((s) => s.id !== id));
  }

  return (
    <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* LEFT 5 COLS: OPTICAL POWER BUDGET CALCULATOR */}
      <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5 xl:col-span-5 space-y-4">
        <div className="flex items-start justify-between gap-2 border-b border-slate-800 pb-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <Calculator className="h-4 w-4 text-cyan-400" />
              <span>Optical Power Budget Calculator</span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Calculate expected ONU Rx power (dBm) across 1310nm, 1490nm, 1550nm &amp; 1625nm wavelengths.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setOltTxDbm(5.0);
              setWavelength('1490nm');
              setFiberKm(3.4);
              setSpliceCount(6);
              setConnectorCount(4);
              setBudgetSplitterMode('plc');
              setBudgetPlcRatio('1:16');
            }}
            className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-900 px-2 py-1 text-[11px] font-semibold text-slate-300 hover:border-cyan-500/40"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset</span>
          </button>
        </div>

        {/* Wavelength Selector Presets */}
        <div>
          <label className="mb-1.5 block text-xs font-semibold text-slate-300">
            Operating Wavelength Presets
          </label>
          <div className="grid grid-cols-2 gap-1.5 rounded-lg border border-slate-800 bg-[#070b14] p-1 sm:grid-cols-4">
            {(['1310nm', '1490nm', '1550nm', '1625nm'] as WavelengthKey[]).map((wl) => (
              <button
                key={wl}
                type="button"
                onClick={() => setWavelength(wl)}
                title={WAVELENGTH_ATTENUATION[wl].usageLabel}
                className={`rounded-md px-2 py-1.5 text-center transition-colors ${
                  wavelength === wl
                    ? 'bg-cyan-500/20 text-cyan-200 font-bold ring-1 ring-cyan-400/40'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                <div className="font-mono text-xs">{wl}</div>
                <div className="text-[9px] uppercase tracking-wider opacity-70">
                  {WAVELENGTH_ATTENUATION[wl].band}
                </div>
                <div className="font-mono text-[10px] opacity-80">
                  {WAVELENGTH_ATTENUATION[wl].lossPerKm.toFixed(2)} dB/km
                </div>
              </button>
            ))}
          </div>
          <div className="mt-1 text-[11px] text-slate-400">
            Mode: {WAVELENGTH_ATTENUATION[wavelength].usageLabel}
          </div>
        </div>

        {/* OLT Tx Power + Quick SFP Presets */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label className="font-medium text-slate-300">OLT Tx Power (dBm)</label>
              <span className="font-mono font-bold text-emerald-400 tabular-nums">
                +{oltTxDbm.toFixed(1)} dBm
              </span>
            </div>
            <input
              type="number"
              step={0.5}
              min={0}
              max={10}
              value={oltTxDbm}
              onChange={(e) => setOltTxDbm(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
            <div className="mt-1.5 flex items-center gap-1.5">
              {[
                { label: 'B+ (+3)', val: 3.0 },
                { label: 'C+ (+5)', val: 5.0 },
                { label: 'C++ (+7)', val: 7.0 },
              ].map((p) => (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => {
                    setOltTxDbm(p.val);
                    setSplitterInputDbm(p.val);
                  }}
                  className="rounded border border-slate-800 bg-[#070b14] px-1.5 py-0.5 font-mono text-[10px] text-slate-300 hover:border-cyan-500/40"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div>
            <div className="mb-1 flex items-center justify-between text-xs">
              <label className="font-medium text-slate-300">Fiber Distance (km)</label>
              <span className="font-mono font-bold text-cyan-300 tabular-nums">
                {fiberKm.toFixed(1)} km
              </span>
            </div>
            <input
              type="number"
              step={0.1}
              min={0}
              max={40}
              value={fiberKm}
              onChange={(e) => setFiberKm(Math.max(0, Number(e.target.value)))}
              className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
            <input
              type="range"
              min={0}
              max={25}
              step={0.2}
              value={Math.min(25, fiberKm)}
              onChange={(e) => setFiberKm(Number(e.target.value))}
              className="mt-2 h-1.5 w-full accent-cyan-400"
            />
          </div>
        </div>

        {/* Splices & Connectors */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Fusion Splices <span className="font-mono text-[10px] text-slate-500">(0.10 dB ea)</span>
            </label>
            <input
              type="number"
              min={0}
              max={50}
              value={spliceCount}
              onChange={(e) => setSpliceCount(Math.max(0, Number(e.target.value)))}
              className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              SC/APC Connectors <span className="font-mono text-[10px] text-slate-500">(0.50 dB ea)</span>
            </label>
            <input
              type="number"
              min={0}
              max={20}
              value={connectorCount}
              onChange={(e) => setConnectorCount(Math.max(0, Number(e.target.value)))}
              className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Splitter Inclusion Selector */}
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              Splitter Loss Source
            </label>
            <select
              value={budgetSplitterMode}
              onChange={(e) => setBudgetSplitterMode(e.target.value as 'none' | 'plc' | 'cascade')}
              className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 text-xs text-white focus:border-cyan-500 focus:outline-none"
            >
              <option value="plc">Single PLC Splitter</option>
              <option value="cascade">Sync Right Cascade ({cascadeBreakdown.totalCascadeLossDb} dB)</option>
              <option value="none">No Splitter (P2P Fiber)</option>
            </select>
          </div>
          {budgetSplitterMode === 'plc' && (
            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">PLC Ratio</label>
              <select
                value={budgetPlcRatio}
                onChange={(e) => setBudgetPlcRatio(e.target.value)}
                className="w-full rounded-lg border border-slate-700 bg-[#070b14] px-3 py-2 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
              >
                {PLC_EVEN_SPLITTERS.map((p) => (
                  <option key={p.ratio} value={p.ratio}>
                    PLC {p.ratio} (-{p.lossDb} dB)
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        {/* Live Expected Rx Power Result */}
        <div className={`rounded-xl border p-4 ${budgetResult.verdict.boxClass}`}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="text-[11px] font-medium opacity-85">Expected ONU Rx Power</div>
              <div className="mt-0.5 font-mono text-3xl font-bold tabular-nums">
                {budgetResult.expectedRx.toFixed(2)} dBm
              </div>
            </div>
            <div className="text-right">
              <div className="text-xs font-bold">{budgetResult.verdict.label}</div>
              <div className="mt-1 font-mono text-[11px] tabular-nums opacity-90">
                Total Loss: -{budgetResult.totalLoss} dB · Margin: {budgetResult.safetyMarginDb >= 0 ? '+' : ''}
                {budgetResult.safetyMarginDb} dB
              </div>
            </div>
          </div>

          <div className="mt-3 grid grid-cols-4 gap-2 border-t border-current/20 pt-2.5 font-mono text-[11px] tabular-nums">
            <div>
              <span className="opacity-70">Fiber</span>
              <div className="font-bold">-{budgetResult.fiberLoss}dB</div>
            </div>
            <div>
              <span className="opacity-70">Split</span>
              <div className="font-bold">-{budgetResult.splitterLoss}dB</div>
            </div>
            <div>
              <span className="opacity-70">Splice</span>
              <div className="font-bold">-{budgetResult.spliceLoss}dB</div>
            </div>
            <div>
              <span className="opacity-70">Conn</span>
              <div className="font-bold">-{budgetResult.connectorLoss}dB</div>
            </div>
          </div>
        </div>
      </div>

      {/* RIGHT 7 COLS: PON SPLITTER LOSS CALCULATOR (PLC EVEN + FBT UNEVEN CASCADING) */}
      <div className="noc-card rounded-xl border border-slate-800 bg-[#0b1220] p-5 xl:col-span-7 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-white">
              <GitFork className="h-4 w-4 text-emerald-400" />
              <span>PON Splitter Loss Calculator (PLC Even &amp; FBT Ratio Cascade)</span>
            </div>
            <p className="mt-0.5 text-xs text-slate-400">
              Model multi-stage PLC (1:2–1:64) and FBT uneven (5/95–50/50) distribution chains with per-port dBm previews.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => addCascadeStage('FBT')}
              disabled={stages.length >= 5}
              className="inline-flex items-center gap-1 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1.5 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-40 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add FBT Ratio</span>
            </button>
            <button
              type="button"
              onClick={() => addCascadeStage('PLC')}
              disabled={stages.length >= 5}
              className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/35 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-40 whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add PLC Even</span>
            </button>
          </div>
        </div>

        {/* Input Power Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#070b14] px-4 py-3">
          <div className="flex items-center gap-3">
            <label className="text-xs font-semibold text-slate-300 whitespace-nowrap">
              Stage 1 Input Power (dBm):
            </label>
            <input
              type="number"
              step={0.5}
              min={-20}
              max={12}
              value={splitterInputDbm}
              onChange={(e) => setSplitterInputDbm(Number(e.target.value))}
              className="w-24 rounded-md border border-slate-700 bg-[#0b1220] px-2.5 py-1 font-mono text-xs font-bold text-emerald-300 focus:border-cyan-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => setSplitterInputDbm(oltTxDbm)}
              className="text-[11px] font-semibold text-cyan-400 underline hover:text-cyan-300 whitespace-nowrap"
            >
              Use OLT Tx (+{oltTxDbm.toFixed(1)} dBm)
            </button>
          </div>
          <div className="font-mono text-xs text-slate-400 tabular-nums">
            Total Cascade Loss:{' '}
            <strong className="text-amber-300">-{cascadeBreakdown.totalCascadeLossDb} dB</strong>
          </div>
        </div>

        {/* Cascading Stages */}
        <div className="space-y-3">
          {cascadeBreakdown.rows.map((row) => (
            <div
              key={row.stage.id}
              className="rounded-lg border border-slate-800 bg-[#080d18] p-3.5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-mono text-xs font-bold text-cyan-400">
                    Stage {row.stageNumber}
                  </span>
                  <div className="flex items-center rounded-md border border-slate-800 bg-[#050810] p-0.5">
                    {(['FBT', 'PLC'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => updateStage(row.stage.id, { type: t })}
                        className={`rounded px-2 py-0.5 text-[11px] font-semibold ${
                          row.stage.type === t
                            ? t === 'FBT'
                              ? 'bg-amber-500/20 text-amber-300'
                              : 'bg-cyan-500/20 text-cyan-300'
                            : 'text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        {t === 'FBT' ? 'FBT Ratio' : 'PLC Even'}
                      </button>
                    ))}
                  </div>

                  <select
                    value={row.stage.ratio}
                    onChange={(e) => updateStage(row.stage.id, { ratio: e.target.value })}
                    className="rounded-md border border-slate-700 bg-[#0b1220] px-2.5 py-1 font-mono text-xs text-white focus:border-cyan-500 focus:outline-none"
                  >
                    {row.stage.type === 'PLC'
                      ? PLC_EVEN_SPLITTERS.map((p) => (
                          <option key={p.ratio} value={p.ratio}>
                            {p.ratio} (-{p.lossDb} dB)
                          </option>
                        ))
                      : FBT_UNEVEN_SPLITTERS.map((f) => (
                          <option key={f.ratio} value={f.ratio}>
                            {f.ratio} (Tap -{f.tapLossDb} / Thru -{f.throughLossDb} dB)
                          </option>
                        ))}
                  </select>

                  {row.stage.type === 'FBT' && row.stageNumber < cascadeBreakdown.rows.length && (
                    <select
                      value={row.stage.feedBranch}
                      onChange={(e) =>
                        updateStage(row.stage.id, {
                          feedBranch: e.target.value as 'through' | 'tap',
                        })
                      }
                      className="rounded-md border border-slate-700 bg-[#0b1220] px-2 py-1 text-[11px] text-slate-200"
                    >
                      <option value="through">Feed Next via Through</option>
                      <option value="tap">Feed Next via Tap</option>
                    </select>
                  )}

                  {row.stageNumber < cascadeBreakdown.rows.length && (
                    <div className="flex items-center gap-1 text-[11px] text-slate-400">
                      <span>Hop:</span>
                      <input
                        type="number"
                        step={0.1}
                        min={0}
                        max={20}
                        value={row.stage.interStageFiberKm}
                        onChange={(e) =>
                          updateStage(row.stage.id, {
                            interStageFiberKm: Math.max(0, Number(e.target.value)),
                          })
                        }
                        className="w-14 rounded border border-slate-700 bg-[#0b1220] px-1.5 py-0.5 font-mono text-[11px] text-white"
                      />
                      <span>km</span>
                    </div>
                  )}
                </div>

                {stages.length > 1 && (
                  <button
                    type="button"
                    onClick={() => removeStage(row.stage.id)}
                    aria-label="Remove splitter stage"
                    className="rounded p-1 text-slate-500 hover:bg-rose-500/10 hover:text-rose-400"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Cascading Port Output Preview */}
              <div className="mt-3 grid grid-cols-1 gap-2 border-t border-slate-800/80 pt-2.5 sm:grid-cols-3 font-mono text-xs tabular-nums">
                <div className="flex items-center justify-between rounded-md bg-[#050810] px-3 py-1.5">
                  <span className="text-[11px] text-slate-400">Input</span>
                  <span className="font-bold text-slate-200">
                    {row.inputDbm > 0 ? '+' : ''}
                    {row.inputDbm.toFixed(2)} dBm
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-md bg-[#050810] px-3 py-1.5">
                  <span className="text-[11px] text-slate-400">{row.tapLabel}</span>
                  <span className={`font-bold ${row.verdict.textClass}`}>
                    {row.tapOutputDbm > 0 ? '+' : ''}
                    {row.tapOutputDbm.toFixed(2)} dBm
                  </span>
                </div>

                <div className="flex items-center justify-between rounded-md bg-[#050810] px-3 py-1.5">
                  <span className="text-[11px] text-slate-400 flex items-center gap-1">
                    {row.throughLabel}
                    {row.stageNumber < cascadeBreakdown.rows.length && (
                      <ArrowRight className="h-3 w-3 text-cyan-400" />
                    )}
                  </span>
                  <span className="font-bold text-cyan-300">
                    {row.throughOutputDbm > 0 ? '+' : ''}
                    {row.throughOutputDbm.toFixed(2)} dBm
                  </span>
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* Quick Reference Matrix (PLC Even & FBT Ratio Standards) */}
        <div className="grid grid-cols-1 gap-3 border-t border-slate-800 pt-3 md:grid-cols-2">
          <div>
            <div className="mb-1.5 text-[11px] font-semibold text-slate-300">
              PLC Even Splitter Reference (dB)
            </div>
            <div className="grid grid-cols-3 gap-1.5 font-mono text-[11px] tabular-nums">
              {PLC_EVEN_SPLITTERS.map((p) => (
                <div
                  key={p.ratio}
                  className="flex items-center justify-between rounded border border-slate-800 bg-[#070b14] px-2 py-1"
                >
                  <span className="text-cyan-300">{p.ratio}</span>
                  <span className="text-slate-300">-{p.lossDb}</span>
                </div>
              ))}
            </div>
          </div>
          <div>
            <div className="mb-1.5 text-[11px] font-semibold text-slate-300">
              FBT Ratio Reference (Tap / Thru dB)
            </div>
            <div className="grid grid-cols-2 gap-1.5 font-mono text-[11px] tabular-nums">
              {FBT_UNEVEN_SPLITTERS.map((f) => (
                <div
                  key={f.ratio}
                  className="flex items-center justify-between rounded border border-slate-800 bg-[#070b14] px-2 py-1"
                >
                  <span className="text-amber-300">{f.ratio}</span>
                  <span className="text-slate-300">
                    -{f.tapLossDb} / -{f.throughLossDb}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Final Drop Status Summary */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#070b14] px-4 py-2.5 text-xs">
          <div className="flex items-center gap-2 text-slate-300">
            <Activity className="h-4 w-4 text-cyan-400" />
            <span>End-of-Chain Drop Port Output:</span>
            <span
              className={`font-mono font-bold tabular-nums ${classifyRxDbm(cascadeBreakdown.finalOutputDbm).textClass}`}
            >
              {cascadeBreakdown.finalOutputDbm.toFixed(2)} dBm
            </span>
          </div>
          <span className={`text-[11px] font-semibold ${classifyRxDbm(cascadeBreakdown.finalOutputDbm).textClass}`}>
            {classifyRxDbm(cascadeBreakdown.finalOutputDbm).label}
          </span>
        </div>
      </div>
    </div>
  );
};

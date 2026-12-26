import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Cable,
  Calculator,
  CheckCircle2,
  Gauge,
  Radio,
  RotateCcw,
  Split,
  Wrench,
  X,
  Zap,
} from 'lucide-react';
import type { OltDevice, OpticalSplitter, Subscriber } from '../types';

export interface FiberSplicingStage {
  id: string;
  label: string;
  shortLabel: string;
  kind: 'olt' | 'connector' | 'trunk' | 'splice' | 'splitter' | 'drop' | 'onu';
  distanceMeters: number;
  lossDb: number;
  powerAfterDbm: number;
  spec: string;
  status: 'ok' | 'warn' | 'critical';
  note: string;
}

export interface FiberSplicingAnalysis {
  oltTxDbm: number;
  measuredOnuRxDbm: number;
  totalMeasuredLossDb: number;
  trunkMeters: number;
  trunkAttenuationDb: number;
  dropMeters: number;
  dropCableAttenuationDb: number;
  dropExcessBendLossDb: number;
  splitterRatio: string;
  splitterInsertionLossDb: number;
  connectorCount: number;
  connectorLossDb: number;
  fusionSpliceCount: number;
  fusionSpliceLossDb: number;
  excessAnomalyLossDb: number;
  rxMarginDb: number;
  healthState: 'optimal' | 'warning' | 'critical';
  diagnosis: string;
  stages: FiberSplicingStage[];
}

function getSplitterLossDb(ratio?: string): { ratio: string; lossDb: number } {
  const clean = (ratio || '1:16').trim();
  if (clean.includes('1:4')) return { ratio: '1:4', lossDb: 7.3 };
  if (clean.includes('1:8')) return { ratio: '1:8', lossDb: 10.5 };
  if (clean.includes('1:32')) return { ratio: '1:32', lossDb: 17.1 };
  if (clean.includes('1:64')) return { ratio: '1:64', lossDb: 20.5 };
  return { ratio: '1:16', lossDb: 13.8 };
}

export function computeFiberSplicingAnalysis(
  subscriber: Subscriber,
  splitter?: OpticalSplitter | null,
  olt?: OltDevice | null
): FiberSplicingAnalysis {
  const oltTxDbm = Number((olt?.txPowerDbm ?? subscriber.oltTxDbm ?? 5.0).toFixed(2));
  const measuredOnuRxDbm = Number((subscriber.onuRxDbm ?? -21.5).toFixed(2));
  const trunkMeters = Math.max(80, Math.round(subscriber.oltToSplitterMeters || 650));
  const dropMeters = Math.max(15, Math.round(subscriber.splitterToOnuMeters || 120));

  // ITU-T G.652D trunk @ 1490nm (~0.35 dB/km) & G.657.A1 drop @ 1490nm (~0.40 dB/km)
  const trunkAttenuationDb = Number(((trunkMeters / 1000) * 0.35).toFixed(2));
  const dropCableAttenuationDb = Number(((dropMeters / 1000) * 0.4).toFixed(2));

  const { ratio: splitterRatio, lossDb: splitterInsertionLossDb } = getSplitterLossDb(splitter?.ratio);

  const fusionSpliceCount = trunkMeters > 1200 ? 3 : 2;
  const baseFusionSpliceLossDb = Number((fusionSpliceCount * 0.08).toFixed(2));

  // Standard 4 connectors: OLT SFP/ODF (0.25) + Splitter IN (0.25) + Splitter OUT (0.30) + ONU Rosette SC/APC (0.35)
  const connectorCount = 4;
  const odfConnectorLoss = 0.25;
  const splitterInOutConnectorLoss = 0.55;
  const baseRosetteConnectorLoss = 0.35;

  const nominalTotalLoss =
    odfConnectorLoss +
    trunkAttenuationDb +
    baseFusionSpliceLossDb +
    splitterInOutConnectorLoss +
    splitterInsertionLossDb +
    dropCableAttenuationDb +
    baseRosetteConnectorLoss;

  const totalMeasuredLossDb = Number(Math.max(nominalTotalLoss, oltTxDbm - measuredOnuRxDbm).toFixed(2));
  const excessAnomalyLossDb = Number(Math.max(0, totalMeasuredLossDb - nominalTotalLoss).toFixed(2));

  // Attribute excess anomaly loss realistically between drop macro-bend and rosette connector ferrule
  const dropExcessBendLossDb = Number((excessAnomalyLossDb * 0.58).toFixed(2));
  const rosetteExcessLossDb = Number((excessAnomalyLossDb * 0.42).toFixed(2));

  const totalDropLossDb = Number((dropCableAttenuationDb + dropExcessBendLossDb).toFixed(2));
  const rosetteConnectorTotalDb = Number((baseRosetteConnectorLoss + rosetteExcessLossDb).toFixed(2));
  const connectorLossDb = Number(
    (odfConnectorLoss + splitterInOutConnectorLoss + rosetteConnectorTotalDb).toFixed(2)
  );
  const fusionSpliceLossDb = baseFusionSpliceLossDb;

  const isCritical = subscriber.opticalHealth === 'LOS / Critical' || measuredOnuRxDbm <= -28.0;
  const isWarning = !isCritical && (subscriber.opticalHealth === 'Weak Signal' || measuredOnuRxDbm <= -25.0 || excessAnomalyLossDb >= 2.2);
  const healthState: 'optimal' | 'warning' | 'critical' = isCritical
    ? 'critical'
    : isWarning
      ? 'warning'
      : 'optimal';

  // Power waterfall across 6 optical stages
  const p0 = oltTxDbm;
  const p1 = Number((p0 - odfConnectorLoss - trunkAttenuationDb - fusionSpliceLossDb).toFixed(2));
  const p2 = Number((p1 - splitterInsertionLossDb - splitterInOutConnectorLoss).toFixed(2));
  const p3 = Number((p2 - totalDropLossDb).toFixed(2));
  const p4 = Number((p3 - rosetteConnectorTotalDb).toFixed(2));

  const dropStageStatus: 'ok' | 'warn' | 'critical' = isCritical
    ? 'critical'
    : dropExcessBendLossDb > 1.2
      ? 'warn'
      : 'ok';
  const rosetteStageStatus: 'ok' | 'warn' | 'critical' = isCritical
    ? 'critical'
    : rosetteExcessLossDb > 0.8
      ? 'warn'
      : 'ok';

  const stages: FiberSplicingStage[] = [
    {
      id: 'olt',
      label: olt?.name || `OLT ${subscriber.ponPort}`,
      shortLabel: 'OLT PON',
      kind: 'olt',
      distanceMeters: 0,
      lossDb: odfConnectorLoss,
      powerAfterDbm: Number((p0 - odfConnectorLoss).toFixed(2)),
      spec: `SFP+ Class C+ · SC/UPC ODF (-${odfConnectorLoss.toFixed(2)} dB)`,
      status: 'ok',
      note: `Laser launch at +${p0.toFixed(2)} dBm on ${subscriber.ponPort}. ODF patch cord SC/UPC ferrule clean.`,
    },
    {
      id: 'trunk',
      label: 'Feeder Trunk & TJ Fusion',
      shortLabel: `Trunk ${trunkMeters}m`,
      kind: 'trunk',
      distanceMeters: trunkMeters,
      lossDb: Number((trunkAttenuationDb + fusionSpliceLossDb).toFixed(2)),
      powerAfterDbm: p1,
      spec: `G.652D · 0.35 dB/km + ${fusionSpliceCount}× Fusion (-${fusionSpliceLossDb.toFixed(2)} dB)`,
      status: 'ok',
      note: `${trunkMeters}m trunk cable attenuation (-${trunkAttenuationDb.toFixed(2)} dB) across ${fusionSpliceCount} TJ-Box arc fusion splices.`,
    },
    {
      id: 'splitter',
      label: splitter?.code || `PLC Splitter (${splitterRatio})`,
      shortLabel: `PLC ${splitterRatio}`,
      kind: 'splitter',
      distanceMeters: trunkMeters,
      lossDb: Number((splitterInsertionLossDb + splitterInOutConnectorLoss).toFixed(2)),
      powerAfterDbm: p2,
      spec: `PLC ${splitterRatio} (-${splitterInsertionLossDb.toFixed(1)} dB) + SC/APC (-${splitterInOutConnectorLoss.toFixed(2)} dB)`,
      status: 'ok',
      note: `Port #${subscriber.splitterPort} passive split loss plus IN/OUT SC/APC adapter coupling.`,
    },
    {
      id: 'drop',
      label: 'FTTH Drop Cable Span',
      shortLabel: `Drop ${dropMeters}m`,
      kind: 'drop',
      distanceMeters: trunkMeters + dropMeters,
      lossDb: totalDropLossDb,
      powerAfterDbm: p3,
      spec: `G.657.A1 2-Core · 0.40 dB/km${dropExcessBendLossDb > 0.2 ? ` (+${dropExcessBendLossDb.toFixed(2)} dB bend)` : ''}`,
      status: dropStageStatus,
      note:
        dropExcessBendLossDb > 1.2
          ? `Base drop cable loss is -${dropCableAttenuationDb.toFixed(2)} dB, plus -${dropExcessBendLossDb.toFixed(2)} dB macro-bend / tension loss along the ${dropMeters}m span.`
          : `Nominal ${dropMeters}m aerial/duct FTTH drop span attenuation (-${dropCableAttenuationDb.toFixed(2)} dB).`,
    },
    {
      id: 'rosette',
      label: 'Rosette SC/APC Connector',
      shortLabel: 'SC/APC Fast',
      kind: 'connector',
      distanceMeters: trunkMeters + dropMeters,
      lossDb: rosetteConnectorTotalDb,
      powerAfterDbm: p4,
      spec: `Fast Connector / Pigtail (-${baseRosetteConnectorLoss.toFixed(2)} dB${rosetteExcessLossDb > 0.2 ? ` + ${rosetteExcessLossDb.toFixed(2)} dB` : ''})`,
      status: rosetteStageStatus,
      note:
        rosetteExcessLossDb > 0.8
          ? `Elevated connector insertion loss (-${rosetteConnectorTotalDb.toFixed(2)} dB). Inspect ferrule contamination or re-cleave fast connector.`
          : `Clean SC/APC subscriber termination (-${rosetteConnectorTotalDb.toFixed(2)} dB insertion loss).`,
    },
    {
      id: 'onu',
      label: `${subscriber.onuModel || 'GPON ONU'} Receiver`,
      shortLabel: `ONU ${measuredOnuRxDbm.toFixed(1)}dBm`,
      kind: 'onu',
      distanceMeters: trunkMeters + dropMeters,
      lossDb: 0,
      powerAfterDbm: measuredOnuRxDbm,
      spec: `Sensitivity -28.0 dBm · MAC ${subscriber.onuMac}`,
      status: healthState === 'optimal' ? 'ok' : healthState === 'warning' ? 'warn' : 'critical',
      note: `Measured Rx ${measuredOnuRxDbm.toFixed(2)} dBm (${(measuredOnuRxDbm - -28.0).toFixed(2)} dB margin above LOS threshold).`,
    },
  ];

  const rxMarginDb = Number((measuredOnuRxDbm - -28.0).toFixed(2));

  const diagnosis =
    healthState === 'critical'
      ? `Optical LOS / severe attenuation (+${excessAnomalyLossDb.toFixed(2)} dB over budget). Dispatch splicer to inspect the ${dropMeters}m drop cable and SC/APC rosette fast connector.`
      : healthState === 'warning'
        ? `Elevated drop/connector loss detected (+${excessAnomalyLossDb.toFixed(2)} dB above nominal). Clean SC/APC connectors and check for tight bends on the ${dropMeters}m drop span.`
        : `All splices, SC/APC connectors, and the ${dropMeters}m G.657.A1 drop cable are within ITU-T G.984 optical budget (+${rxMarginDb.toFixed(2)} dB safety margin).`;

  return {
    oltTxDbm,
    measuredOnuRxDbm,
    totalMeasuredLossDb,
    trunkMeters,
    trunkAttenuationDb,
    dropMeters,
    dropCableAttenuationDb,
    dropExcessBendLossDb,
    splitterRatio,
    splitterInsertionLossDb,
    connectorCount,
    connectorLossDb,
    fusionSpliceCount,
    fusionSpliceLossDb,
    excessAnomalyLossDb,
    rxMarginDb,
    healthState,
    diagnosis,
    stages,
  };
}

interface FiberSplicingDiagramOverlayProps {
  subscriber: Subscriber;
  splitter?: OpticalSplitter | null;
  olt?: OltDevice | null;
  onClose: () => void;
}

export const FiberSplicingDiagramOverlay: React.FC<FiberSplicingDiagramOverlayProps> = ({
  subscriber,
  splitter,
  olt,
  onClose,
}) => {
  const analysis = useMemo(
    () => computeFiberSplicingAnalysis(subscriber, splitter, olt),
    [subscriber, splitter, olt]
  );

  const [activeStageId, setActiveStageId] = useState<string>('drop');
  const activeStage =
    analysis.stages.find((s) => s.id === activeStageId) || analysis.stages[3];

  // Interactive Splice Loss Calculator state (seeded from selected ONU link)
  const [calcFusionSplices, setCalcFusionSplices] = useState<number>(analysis.fusionSpliceCount);
  const [calcArcCurrentMa, setCalcArcCurrentMa] = useState<number>(15.5);
  const [calcArcDurationMs, setCalcArcDurationMs] = useState<number>(1800);
  const [calcCleaveAngleDeg, setCalcCleaveAngleDeg] = useState<number>(0.6);
  const [calcAlignmentMode, setCalcAlignmentMode] = useState<'core' | 'cladding'>('core');
  const [calcMechConnectors, setCalcMechConnectors] = useState<number>(analysis.connectorCount);
  const [calcConnectorGrade, setCalcConnectorGrade] = useState<'sc-apc' | 'sc-upc' | 'fast-mech'>('sc-apc');
  const [calcWavelengthNm, setCalcWavelengthNm] = useState<1310 | 1490 | 1550 | 1625>(1490);

  const resetCalculator = () => {
    setCalcFusionSplices(analysis.fusionSpliceCount);
    setCalcArcCurrentMa(15.5);
    setCalcArcDurationMs(1800);
    setCalcCleaveAngleDeg(0.6);
    setCalcAlignmentMode('core');
    setCalcMechConnectors(analysis.connectorCount);
    setCalcConnectorGrade('sc-apc');
    setCalcWavelengthNm(1490);
  };

  const calcResult = useMemo(() => {
    // Base fusion loss by alignment technology
    const baseSpliceDb = calcAlignmentMode === 'core' ? 0.02 : 0.06;

    // Arc current deviation penalty from optimal 15.5 mA (SMF G.652D/G.657.A1)
    const currentDelta = Math.abs(calcArcCurrentMa - 15.5);
    const currentPenaltyDb =
      currentDelta <= 0.8 ? 0 : Number((Math.pow(currentDelta - 0.8, 1.35) * 0.045).toFixed(3));

    // Arc duration deviation penalty from optimal 1800 ms
    const durationDeltaSec = Math.abs(calcArcDurationMs - 1800) / 1000;
    const durationPenaltyDb =
      durationDeltaSec <= 0.35 ? 0 : Number((Math.pow(durationDeltaSec - 0.35, 1.3) * 0.09).toFixed(3));

    // Cleave angle penalty (ideal <= 0.8 deg)
    const cleavePenaltyDb =
      calcCleaveAngleDeg <= 0.8
        ? Number((calcCleaveAngleDeg * 0.015).toFixed(3))
        : Number((0.012 + Math.pow(calcCleaveAngleDeg - 0.8, 1.45) * 0.095).toFixed(3));

    const lossPerFusionSpliceDb = Number(
      (baseSpliceDb + currentPenaltyDb + durationPenaltyDb + cleavePenaltyDb).toFixed(3)
    );
    const totalFusionLossDb = Number((lossPerFusionSpliceDb * calcFusionSplices).toFixed(2));

    // Mechanical connector insertion loss per unit
    const lossPerConnectorDb =
      calcConnectorGrade === 'sc-apc' ? 0.3 : calcConnectorGrade === 'sc-upc' ? 0.4 : 0.5;
    const totalConnectorLossDb = Number((lossPerConnectorDb * calcMechConnectors).toFixed(2));

    // Fiber attenuation by wavelength (dB/km)
    const trunkRateDbPerKm =
      calcWavelengthNm === 1310 ? 0.38 : calcWavelengthNm === 1550 ? 0.22 : calcWavelengthNm === 1625 ? 0.24 : 0.35;
    const dropRateDbPerKm =
      calcWavelengthNm === 1310 ? 0.45 : calcWavelengthNm === 1550 ? 0.25 : calcWavelengthNm === 1625 ? 0.28 : 0.4;
    const trunkFiberLossDb = Number(((analysis.trunkMeters / 1000) * trunkRateDbPerKm).toFixed(2));
    const dropFiberLossDb = Number(((analysis.dropMeters / 1000) * dropRateDbPerKm).toFixed(2));

    const spliceAndConnectorTotalDb = Number((totalFusionLossDb + totalConnectorLossDb).toFixed(2));
    const totalLinkAttenuationDb = Number(
      (
        trunkFiberLossDb +
        dropFiberLossDb +
        analysis.splitterInsertionLossDb +
        totalFusionLossDb +
        totalConnectorLossDb
      ).toFixed(2)
    );

    const predictedRxDbm = Number((analysis.oltTxDbm - totalLinkAttenuationDb).toFixed(2));
    const predictedMarginDb = Number((predictedRxDbm - -28.0).toFixed(2));
    const deltaVsMeasuredDb = Number((predictedRxDbm - analysis.measuredOnuRxDbm).toFixed(2));

    let arcVerdict = 'Optimal Arc Fusion';
    let arcTone: 'emerald' | 'amber' | 'rose' = 'emerald';
    if (calcCleaveAngleDeg > 1.8) {
      arcVerdict = 'Poor Cleave Angle — Re-Cleave';
      arcTone = 'rose';
    } else if (calcArcCurrentMa < 13.0 || calcArcDurationMs < 1100) {
      arcVerdict = 'Under-Arc (Cold Joint Risk)';
      arcTone = 'amber';
    } else if (calcArcCurrentMa > 18.5 || calcArcDurationMs > 2600) {
      arcVerdict = 'Over-Arc (Core Deformation)';
      arcTone = 'rose';
    } else if (lossPerFusionSpliceDb > 0.12) {
      arcVerdict = 'Marginal Splice Loss';
      arcTone = 'amber';
    }

    return {
      lossPerFusionSpliceDb,
      totalFusionLossDb,
      lossPerConnectorDb,
      totalConnectorLossDb,
      trunkFiberLossDb,
      dropFiberLossDb,
      spliceAndConnectorTotalDb,
      totalLinkAttenuationDb,
      predictedRxDbm,
      predictedMarginDb,
      deltaVsMeasuredDb,
      arcVerdict,
      arcTone,
    };
  }, [
    analysis.dropMeters,
    analysis.measuredOnuRxDbm,
    analysis.oltTxDbm,
    analysis.splitterInsertionLossDb,
    analysis.trunkMeters,
    calcAlignmentMode,
    calcArcCurrentMa,
    calcArcDurationMs,
    calcCleaveAngleDeg,
    calcConnectorGrade,
    calcFusionSplices,
    calcMechConnectors,
    calcWavelengthNm,
  ]);

  const lineStrokeColor =
    analysis.healthState === 'critical'
      ? '#fb7185'
      : analysis.healthState === 'warning'
        ? '#fbbf24'
        : '#22d3ee';

  const statusColor = (status: 'ok' | 'warn' | 'critical') =>
    status === 'critical'
      ? '#fb7185'
      : status === 'warn'
        ? '#fbbf24'
        : '#34d399';

  return (
    <div
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
      aria-label="Fiber Splicing Diagram Overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="neu-obsidian-canvas relative w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl p-5 sm:p-6 space-y-5 border border-cyan-400/30">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-slate-800/80 pb-3.5">
          <div className="min-w-0">
            <div className="flex items-center gap-2 text-xs font-semibold text-cyan-400">
              <Cable className="h-4 w-4 shrink-0" />
              <span>FTTH Optical Link Budget &amp; Fiber Splicing Diagram</span>
            </div>
            <h3 className="mt-1 font-display text-lg font-bold text-slate-100 truncate">
              {subscriber.fullName}{' '}
              <span className="font-mono text-sm font-semibold text-sky-300">
                ({subscriber.userId} · Port #{subscriber.splitterPort})
              </span>
            </h3>
            <p className="mt-0.5 font-mono text-[11px] text-slate-400">
              {olt?.name || subscriber.ponPort} → {splitter?.code || subscriber.splitterId} ({analysis.splitterRatio}) →{' '}
              {analysis.dropMeters}m Drop Cable → {subscriber.onuMac}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close Fiber Splicing Diagram"
            className="glass-noc-btn rounded-lg p-2 text-slate-300 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 4 Key Optical Attenuation Metrics */}
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          <div className="glass-noc-card rounded-xl p-3.5">
            <div className="text-[11px] font-medium text-slate-400">Drop Cable Attenuation</div>
            <div className="mt-1 font-mono text-lg font-bold tabular-nums text-cyan-300">
              -{(analysis.dropCableAttenuationDb + analysis.dropExcessBendLossDb).toFixed(2)} dB
            </div>
            <div className="mt-0.5 font-mono text-[10.5px] text-slate-400">
              {analysis.dropMeters}m G.657.A1 ({analysis.dropCableAttenuationDb.toFixed(2)} base
              {analysis.dropExcessBendLossDb > 0 ? ` + ${analysis.dropExcessBendLossDb.toFixed(2)} bend` : ''})
            </div>
          </div>

          <div className="glass-noc-card rounded-xl p-3.5">
            <div className="text-[11px] font-medium text-slate-400">Connector &amp; Splice Loss</div>
            <div className="mt-1 font-mono text-lg font-bold tabular-nums text-amber-300">
              -{(analysis.connectorLossDb + analysis.fusionSpliceLossDb).toFixed(2)} dB
            </div>
            <div className="mt-0.5 font-mono text-[10.5px] text-slate-400">
              {analysis.connectorCount} SC Connectors (-{analysis.connectorLossDb.toFixed(2)}) ·{' '}
              {analysis.fusionSpliceCount} Splices (-{analysis.fusionSpliceLossDb.toFixed(2)})
            </div>
          </div>

          <div className="glass-noc-card rounded-xl p-3.5">
            <div className="text-[11px] font-medium text-slate-400">PLC Splitter Loss ({analysis.splitterRatio})</div>
            <div className="mt-1 font-mono text-lg font-bold tabular-nums text-violet-300">
              -{analysis.splitterInsertionLossDb.toFixed(1)} dB
            </div>
            <div className="mt-0.5 font-mono text-[10.5px] text-slate-400">
              Trunk {analysis.trunkMeters}m (-{analysis.trunkAttenuationDb.toFixed(2)} dB)
            </div>
          </div>

          <div className="glass-noc-card rounded-xl p-3.5">
            <div className="text-[11px] font-medium text-slate-400">Measured ONU Rx Power</div>
            <div
              className={`mt-1 font-mono text-lg font-bold tabular-nums ${
                analysis.healthState === 'critical'
                  ? 'text-rose-400'
                  : analysis.healthState === 'warning'
                    ? 'text-amber-300'
                    : 'text-emerald-400'
              }`}
            >
              {analysis.measuredOnuRxDbm.toFixed(2)} dBm
            </div>
            <div className="mt-0.5 font-mono text-[10.5px] text-slate-400">
              Budget Margin: {analysis.rxMarginDb >= 0 ? `+${analysis.rxMarginDb.toFixed(2)}` : analysis.rxMarginDb.toFixed(2)} dB
            </div>
          </div>
        </div>

        {/* Interactive SVG Fiber Splicing Schematic */}
        <div className="neu-obsidian-frame rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
            <div className="flex items-center gap-2 font-semibold text-slate-200">
              <Split className="h-4 w-4 text-cyan-400" />
              <span>End-to-End Fiber Core Splicing Path (1490nm Downstream)</span>
            </div>
            <span className="font-mono text-[11px] text-slate-400">
              Click any node to inspect splice / connector attenuation
            </span>
          </div>

          <div className="overflow-x-auto pb-1">
            <svg
              viewBox="0 0 860 195"
              className="w-full min-w-[700px] h-auto select-none"
              role="img"
              aria-label="Fiber splicing optical power schematic from OLT to ONU"
            >
              <defs>
                <linearGradient id="fiberCoreGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                  <stop offset="0%" stopColor="#34d399" />
                  <stop offset="55%" stopColor="#22d3ee" />
                  <stop offset="100%" stopColor={lineStrokeColor} />
                </linearGradient>
                <filter id="fiberGlow">
                  <feGaussianBlur stdDeviation="2.5" result="blur" />
                  <feMerge>
                    <feMergeNode in="blur" />
                    <feMergeNode in="SourceGraphic" />
                  </feMerge>
                </filter>
              </defs>

              {/* Background measurement guide rail */}
              <line
                x1="60"
                y1="92"
                x2="800"
                y2="92"
                stroke="rgba(148,163,184,0.18)"
                strokeWidth="8"
                strokeLinecap="round"
              />

              {/* Glowing Fiber Core Path */}
              <line
                x1="60"
                y1="92"
                x2="800"
                y2="92"
                stroke="url(#fiberCoreGrad)"
                strokeWidth="3.2"
                strokeLinecap="round"
                filter="url(#fiberGlow)"
              />

              {/* Span Segment Labels above fiber line */}
              <text x="148" y="64" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                Trunk {analysis.trunkMeters}m
              </text>
              <text x="148" y="77" textAnchor="middle" fill="#38bdf8" fontSize="10" fontWeight="700" fontFamily="monospace">
                -{analysis.trunkAttenuationDb.toFixed(2)} dB
              </text>

              <text x="444" y="64" textAnchor="middle" fill="#94a3b8" fontSize="10" fontFamily="monospace">
                Drop Cable {analysis.dropMeters}m
              </text>
              <text
                x="444"
                y="77"
                textAnchor="middle"
                fill={analysis.dropExcessBendLossDb > 1.2 ? '#fbbf24' : '#38bdf8'}
                fontSize="10"
                fontWeight="700"
                fontFamily="monospace"
              >
                -{(analysis.dropCableAttenuationDb + analysis.dropExcessBendLossDb).toFixed(2)} dB
              </text>

              {/* Stage Nodes */}
              {analysis.stages.map((stage, i) => {
                const xPositions = [68, 214, 360, 506, 652, 792];
                const cx = xPositions[i];
                const isSelected = stage.id === activeStage.id;
                const accent = statusColor(stage.status);

                return (
                  <g
                    key={stage.id}
                    transform={`translate(${cx}, 92)`}
                    onClick={() => setActiveStageId(stage.id)}
                    style={{ cursor: 'pointer' }}
                  >
                    {/* Active halo */}
                    {isSelected && (
                      <circle
                        r="26"
                        fill="rgba(34,211,238,0.14)"
                        stroke="#22d3ee"
                        strokeWidth="1.5"
                        strokeDasharray="4 3"
                      />
                    )}

                    {/* Node body */}
                    {stage.kind === 'splitter' ? (
                      <polygon
                        points="-18,-16 18,0 -18,16"
                        fill="#0f172a"
                        stroke={accent}
                        strokeWidth="2.2"
                      />
                    ) : stage.kind === 'connector' ? (
                      <g>
                        <rect
                          x="-15"
                          y="-14"
                          width="30"
                          height="28"
                          rx="5"
                          fill="#0f172a"
                          stroke={accent}
                          strokeWidth="2.2"
                        />
                        <line x1="-3" y1="-10" x2="-3" y2="10" stroke={accent} strokeWidth="2" />
                        <line x1="3" y1="-10" x2="3" y2="10" stroke={accent} strokeWidth="2" />
                      </g>
                    ) : stage.kind === 'trunk' || stage.kind === 'drop' ? (
                      <g>
                        <circle r="15" fill="#0f172a" stroke={accent} strokeWidth="2.2" />
                        <line x1="-6" y1="-6" x2="6" y2="6" stroke={accent} strokeWidth="2" />
                        <line x1="6" y1="-6" x2="-6" y2="6" stroke={accent} strokeWidth="2" />
                      </g>
                    ) : (
                      <rect
                        x="-18"
                        y="-16"
                        width="36"
                        height="32"
                        rx="7"
                        fill="#0f172a"
                        stroke={accent}
                        strokeWidth="2.2"
                      />
                    )}

                    {/* Symbol inside OLT/ONU */}
                    {stage.kind === 'olt' && (
                      <text y="4" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="700" fontFamily="monospace">
                        OLT
                      </text>
                    )}
                    {stage.kind === 'onu' && (
                      <text y="4" textAnchor="middle" fill="#e2e8f0" fontSize="10" fontWeight="700" fontFamily="monospace">
                        ONU
                      </text>
                    )}

                    {/* Optical power readout above node */}
                    <text
                      y="-27"
                      textAnchor="middle"
                      fill={accent}
                      fontSize="10.5"
                      fontWeight="700"
                      fontFamily="monospace"
                    >
                      {stage.powerAfterDbm >= 0 ? `+${stage.powerAfterDbm.toFixed(1)}` : stage.powerAfterDbm.toFixed(1)} dBm
                    </text>

                    {/* Stage Name below node */}
                    <text
                      y="38"
                      textAnchor="middle"
                      fill={isSelected ? '#67e8f9' : '#e2e8f0'}
                      fontSize="11"
                      fontWeight="700"
                    >
                      {stage.shortLabel}
                    </text>

                    {/* Loss value below label */}
                    <text
                      y="54"
                      textAnchor="middle"
                      fill={stage.lossDb > 0 ? '#f8fafc' : '#94a3b8'}
                      fontSize="10"
                      fontFamily="monospace"
                    >
                      {stage.lossDb > 0 ? `Loss -${stage.lossDb.toFixed(2)} dB` : 'Rx Endpoint'}
                    </text>

                    {/* Cumulative distance */}
                    <text
                      y="69"
                      textAnchor="middle"
                      fill="#64748b"
                      fontSize="9.5"
                      fontFamily="monospace"
                    >
                      {stage.distanceMeters}m
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Selected Splice / Connector Node Inspector */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-cyan-500/25 bg-[#080f1f] px-3.5 py-2.5 text-xs">
            <div className="space-y-0.5">
              <div className="flex items-center gap-2 font-semibold text-cyan-200">
                <Radio className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                <span>{activeStage.label}</span>
                <span className="font-mono text-[11px] text-slate-400">({activeStage.spec})</span>
              </div>
              <p className="text-[11.5px] text-slate-300">{activeStage.note}</p>
            </div>
            <div className="font-mono text-right shrink-0">
              <div className="text-[10.5px] text-slate-400">Output Level</div>
              <div className="text-sm font-bold text-cyan-300 tabular-nums">
                {activeStage.powerAfterDbm >= 0 ? `+${activeStage.powerAfterDbm.toFixed(2)}` : activeStage.powerAfterDbm.toFixed(2)} dBm
              </div>
            </div>
          </div>
        </div>

        {/* Interactive Splice Loss Calculator (Fusion Arc Parameters + Mechanical Connectors) */}
        <div className="neu-obsidian-frame rounded-xl p-4 space-y-4 border border-cyan-500/25">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
                <Calculator className="h-4 w-4 text-cyan-400" />
                <span>Interactive Splice &amp; Connector Loss Calculator</span>
              </div>
              <p className="mt-0.5 text-[11px] text-slate-400">
                Tune fusion splicer arc current, duration, cleave angle, and mechanical connector count to simulate total dB attenuation.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  setCalcArcCurrentMa(15.5);
                  setCalcArcDurationMs(1800);
                  setCalcCleaveAngleDeg(0.5);
                  setCalcAlignmentMode('core');
                }}
                className="glass-sheet-export-btn !text-[11px] text-emerald-300 cursor-pointer"
              >
                Optimal Arc
              </button>
              <button
                type="button"
                onClick={() => {
                  setCalcArcCurrentMa(12.2);
                  setCalcArcDurationMs(950);
                  setCalcCleaveAngleDeg(1.5);
                  setCalcAlignmentMode('cladding');
                }}
                className="glass-sheet-export-btn !text-[11px] text-amber-300 cursor-pointer"
              >
                Cold Joint
              </button>
              <button
                type="button"
                onClick={resetCalculator}
                className="glass-sheet-export-btn inline-flex items-center gap-1 !text-[11px] text-slate-300 cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                <span>Reset</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            {/* Left: Fusion Splicer Arc Parameters & Mechanical Connector Controls */}
            <div className="lg:col-span-7 space-y-3.5 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {/* Fusion Splice Count */}
                <div className="rounded-lg border border-slate-800 bg-[#080f1f] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="calc-fusion-count" className="font-semibold text-slate-200">
                      Fusion Splices
                    </label>
                    <span className="font-mono font-bold text-cyan-300 tabular-nums">
                      {calcFusionSplices}× ({calcResult.lossPerFusionSpliceDb.toFixed(3)} dB/ea)
                    </span>
                  </div>
                  <input
                    id="calc-fusion-count"
                    type="range"
                    min={0}
                    max={12}
                    step={1}
                    value={calcFusionSplices}
                    onChange={(e) => setCalcFusionSplices(Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                  <div className="flex justify-between font-mono text-[10px] text-slate-500">
                    <span>0</span>
                    <span>6</span>
                    <span>12 splices</span>
                  </div>
                </div>

                {/* Mechanical Connector Count */}
                <div className="rounded-lg border border-slate-800 bg-[#080f1f] p-3 space-y-2">
                  <div className="flex items-center justify-between">
                    <label htmlFor="calc-connector-count" className="font-semibold text-slate-200">
                      Mechanical Connectors
                    </label>
                    <span className="font-mono font-bold text-amber-300 tabular-nums">
                      {calcMechConnectors}× ({calcResult.lossPerConnectorDb.toFixed(2)} dB/ea)
                    </span>
                  </div>
                  <input
                    id="calc-connector-count"
                    type="range"
                    min={0}
                    max={10}
                    step={1}
                    value={calcMechConnectors}
                    onChange={(e) => setCalcMechConnectors(Number(e.target.value))}
                    className="w-full accent-amber-400 cursor-pointer"
                  />
                  <div className="flex justify-between font-mono text-[10px] text-slate-500">
                    <span>0</span>
                    <span>5</span>
                    <span>10 connectors</span>
                  </div>
                </div>
              </div>

              {/* Arc Current, Arc Duration, Cleave Angle */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-lg border border-slate-800 bg-[#080f1f] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="calc-arc-current" className="inline-flex items-center gap-1 font-medium text-slate-300">
                      <Zap className="h-3 w-3 text-cyan-400" />
                      <span>Arc Current</span>
                    </label>
                    <span className="font-mono font-bold text-cyan-300 tabular-nums">
                      {calcArcCurrentMa.toFixed(1)} mA
                    </span>
                  </div>
                  <input
                    id="calc-arc-current"
                    type="range"
                    min={10}
                    max={22}
                    step={0.1}
                    value={calcArcCurrentMa}
                    onChange={(e) => setCalcArcCurrentMa(Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                  <div className="font-mono text-[9.5px] text-slate-500">Target: 14.7–16.3 mA</div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#080f1f] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="calc-arc-duration" className="font-medium text-slate-300">
                      Arc Time
                    </label>
                    <span className="font-mono font-bold text-cyan-300 tabular-nums">
                      {calcArcDurationMs} ms
                    </span>
                  </div>
                  <input
                    id="calc-arc-duration"
                    type="range"
                    min={600}
                    max={3500}
                    step={50}
                    value={calcArcDurationMs}
                    onChange={(e) => setCalcArcDurationMs(Number(e.target.value))}
                    className="w-full accent-cyan-400 cursor-pointer"
                  />
                  <div className="font-mono text-[9.5px] text-slate-500">Target: 1450–2150 ms</div>
                </div>

                <div className="rounded-lg border border-slate-800 bg-[#080f1f] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <label htmlFor="calc-cleave-angle" className="font-medium text-slate-300">
                      Cleave Angle
                    </label>
                    <span
                      className={`font-mono font-bold tabular-nums ${
                        calcCleaveAngleDeg > 1.8
                          ? 'text-rose-400'
                          : calcCleaveAngleDeg > 0.8
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                      }`}
                    >
                      {calcCleaveAngleDeg.toFixed(1)}°
                    </span>
                  </div>
                  <input
                    id="calc-cleave-angle"
                    type="range"
                    min={0.1}
                    max={3.0}
                    step={0.1}
                    value={calcCleaveAngleDeg}
                    onChange={(e) => setCalcCleaveAngleDeg(Number(e.target.value))}
                    className="w-full accent-emerald-400 cursor-pointer"
                  />
                  <div className="font-mono text-[9.5px] text-slate-500">Target: &le; 0.8°</div>
                </div>
              </div>

              {/* Alignment Mode, Connector Grade & Wavelength Selectors */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div>
                  <label htmlFor="calc-align-mode" className="block text-[10.5px] font-medium text-slate-400 mb-1">
                    Splicer Alignment
                  </label>
                  <select
                    id="calc-align-mode"
                    value={calcAlignmentMode}
                    onChange={(e) => setCalcAlignmentMode(e.target.value as 'core' | 'cladding')}
                    className="w-full rounded-md border border-slate-700 bg-[#080f1f] px-2.5 py-1.5 text-[11.5px] text-slate-100 focus:border-cyan-400 focus:outline-none"
                  >
                    <option value="core">Core-to-Core (0.02 dB)</option>
                    <option value="cladding">Cladding V-Groove (0.06 dB)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="calc-conn-grade" className="block text-[10.5px] font-medium text-slate-400 mb-1">
                    Connector Grade
                  </label>
                  <select
                    id="calc-conn-grade"
                    value={calcConnectorGrade}
                    onChange={(e) =>
                      setCalcConnectorGrade(e.target.value as 'sc-apc' | 'sc-upc' | 'fast-mech')
                    }
                    className="w-full rounded-md border border-slate-700 bg-[#080f1f] px-2.5 py-1.5 text-[11.5px] text-slate-100 focus:border-cyan-400 focus:outline-none"
                  >
                    <option value="sc-apc">SC/APC Pre-Polished (0.30 dB)</option>
                    <option value="sc-upc">SC/UPC Standard (0.40 dB)</option>
                    <option value="fast-mech">Field Fast-Connector (0.50 dB)</option>
                  </select>
                </div>

                <div>
                  <label htmlFor="calc-wavelength" className="block text-[10.5px] font-medium text-slate-400 mb-1">
                    Optical Wavelength
                  </label>
                  <select
                    id="calc-wavelength"
                    value={calcWavelengthNm}
                    onChange={(e) => setCalcWavelengthNm(Number(e.target.value) as 1310 | 1490 | 1550 | 1625)}
                    className="w-full rounded-md border border-slate-700 bg-[#080f1f] px-2.5 py-1.5 font-mono text-[11.5px] text-slate-100 focus:border-cyan-400 focus:outline-none"
                  >
                    <option value={1310}>1310 nm (GPON Up / O-Band)</option>
                    <option value={1490}>1490 nm (GPON Down / S-Band)</option>
                    <option value={1550}>1550 nm (RF / XGS / C-Band)</option>
                    <option value={1625}>1625 nm (OTDR / L-Band)</option>
                  </select>
                </div>
              </div>
            </div>

            {/* Right: Live Computed Decibel Attenuation Output Card */}
            <div className="lg:col-span-5 glass-noc-card rounded-xl p-4 flex flex-col justify-between gap-3">
              <div className="flex items-center justify-between border-b border-slate-800/80 pb-2.5">
                <div>
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                    Total Calculated Attenuation
                  </div>
                  <div className="mt-0.5 font-mono text-2xl font-bold tabular-nums text-cyan-300">
                    -{calcResult.totalLinkAttenuationDb.toFixed(2)} dB
                  </div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] text-slate-400">Arc Quality</div>
                  <div
                    className={`mt-0.5 text-[11px] font-bold ${
                      calcResult.arcTone === 'rose'
                        ? 'text-rose-400'
                        : calcResult.arcTone === 'amber'
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                    }`}
                  >
                    {calcResult.arcVerdict}
                  </div>
                </div>
              </div>

              <div className="space-y-1.5 font-mono text-[11.5px] tabular-nums">
                <div className="flex items-center justify-between text-slate-300">
                  <span>Fusion Splices ({calcFusionSplices}×)</span>
                  <span className="font-semibold text-cyan-300">-{calcResult.totalFusionLossDb.toFixed(2)} dB</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>Mechanical Connectors ({calcMechConnectors}×)</span>
                  <span className="font-semibold text-amber-300">-{calcResult.totalConnectorLossDb.toFixed(2)} dB</span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>Fiber Span ({analysis.trunkMeters + analysis.dropMeters}m @ {calcWavelengthNm}nm)</span>
                  <span className="text-slate-200">
                    -{(calcResult.trunkFiberLossDb + calcResult.dropFiberLossDb).toFixed(2)} dB
                  </span>
                </div>
                <div className="flex items-center justify-between text-slate-300">
                  <span>PLC Splitter ({analysis.splitterRatio})</span>
                  <span className="text-violet-300">-{analysis.splitterInsertionLossDb.toFixed(2)} dB</span>
                </div>
                <div className="flex items-center justify-between border-t border-slate-800 pt-1.5 text-slate-200 font-semibold">
                  <span>Splice + Connector Subtotal</span>
                  <span className="text-amber-200">-{calcResult.spliceAndConnectorTotalDb.toFixed(2)} dB</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 border-t border-slate-800/80 pt-2.5 font-mono text-[11px] tabular-nums">
                <div className="rounded-lg border border-slate-800 bg-[#080f1f] px-2.5 py-2">
                  <div className="text-[10px] text-slate-400">Predicted ONU Rx</div>
                  <div
                    className={`mt-0.5 text-sm font-bold ${
                      calcResult.predictedRxDbm <= -28
                        ? 'text-rose-400'
                        : calcResult.predictedRxDbm <= -25
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                    }`}
                  >
                    {calcResult.predictedRxDbm.toFixed(2)} dBm
                  </div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#080f1f] px-2.5 py-2">
                  <div className="text-[10px] text-slate-400">LOS Margin (-28 dBm)</div>
                  <div
                    className={`mt-0.5 text-sm font-bold ${
                      calcResult.predictedMarginDb < 0
                        ? 'text-rose-400'
                        : calcResult.predictedMarginDb < 3
                          ? 'text-amber-300'
                          : 'text-cyan-300'
                    }`}
                  >
                    {calcResult.predictedMarginDb >= 0
                      ? `+${calcResult.predictedMarginDb.toFixed(2)} dB`
                      : `${calcResult.predictedMarginDb.toFixed(2)} dB`}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Detailed Attenuation & Connector Loss Ledger Table */}
        <div className="glass-sheet-frame overflow-hidden">
          <div className="overflow-x-auto">
            <table className="glass-sheet-table text-left">
              <thead>
                <tr>
                  <th>Optical Segment / Splice Point</th>
                  <th>Cable / Connector Spec</th>
                  <th className="text-right">Distance</th>
                  <th className="text-right">Attenuation / Loss</th>
                  <th className="text-right">Power After Node</th>
                  <th className="text-center">Health</th>
                </tr>
              </thead>
              <tbody>
                {analysis.stages.map((stage) => (
                  <tr
                    key={stage.id}
                    onClick={() => setActiveStageId(stage.id)}
                    className={`glass-sheet-row cursor-pointer ${
                      stage.id === activeStage.id ? 'glass-sheet-row-selected' : ''
                    }`}
                  >
                    <td className="font-semibold text-slate-100 whitespace-nowrap">{stage.label}</td>
                    <td className="font-mono text-[11px] text-slate-300">{stage.spec}</td>
                    <td className="text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                      {stage.distanceMeters} m
                    </td>
                    <td className="text-right font-mono font-semibold tabular-nums text-amber-300 whitespace-nowrap">
                      {stage.lossDb > 0 ? `-${stage.lossDb.toFixed(2)} dB` : '0.00 dB'}
                    </td>
                    <td className="text-right font-mono font-bold tabular-nums text-cyan-300 whitespace-nowrap">
                      {stage.powerAfterDbm >= 0 ? `+${stage.powerAfterDbm.toFixed(2)}` : stage.powerAfterDbm.toFixed(2)} dBm
                    </td>
                    <td className="text-center whitespace-nowrap font-semibold">
                      <span
                        className={
                          stage.status === 'critical'
                            ? 'text-rose-400'
                            : stage.status === 'warn'
                              ? 'text-amber-300'
                              : 'text-emerald-400'
                        }
                      >
                        {stage.status === 'critical' ? 'Critical' : stage.status === 'warn' ? 'High Loss' : 'Optimal'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot className="font-mono text-xs tabular-nums">
                <tr>
                  <td colSpan={2} className="font-sans text-cyan-200">
                    Total End-to-End Link Budget ({analysis.oltTxDbm >= 0 ? `+${analysis.oltTxDbm}` : analysis.oltTxDbm} dBm → {analysis.measuredOnuRxDbm.toFixed(2)} dBm)
                  </td>
                  <td className="text-right text-slate-200">
                    {analysis.trunkMeters + analysis.dropMeters} m
                  </td>
                  <td className="text-right text-amber-300">
                    -{analysis.totalMeasuredLossDb.toFixed(2)} dB
                  </td>
                  <td className="text-right text-emerald-300">
                    {analysis.measuredOnuRxDbm.toFixed(2)} dBm
                  </td>
                  <td className="text-center text-cyan-300">
                    {analysis.rxMarginDb >= 0 ? `+${analysis.rxMarginDb.toFixed(1)} dB` : `${analysis.rxMarginDb.toFixed(1)} dB`}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>

        {/* Field Splicer Recommendation Strip */}
        <div
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 text-xs ${
            analysis.healthState === 'critical'
              ? 'border-rose-500/40 bg-rose-950/25 text-rose-200'
              : analysis.healthState === 'warning'
                ? 'border-amber-500/40 bg-amber-950/25 text-amber-200'
                : 'border-emerald-500/35 bg-emerald-950/20 text-emerald-200'
          }`}
        >
          <div className="flex items-start gap-2.5">
            {analysis.healthState === 'optimal' ? (
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
            ) : analysis.healthState === 'warning' ? (
              <Wrench className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
            ) : (
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
            )}
            <div>
              <div className="font-semibold">
                {analysis.healthState === 'optimal'
                  ? 'Optical Splice & Connector Budget Healthy'
                  : analysis.healthState === 'warning'
                    ? 'Connector / Drop Cable Attenuation Warning'
                    : 'Critical Fiber Attenuation / LOS Detected'}
              </div>
              <p className="mt-0.5 opacity-90">{analysis.diagnosis}</p>
            </div>
          </div>

          <div className="flex items-center gap-2 font-mono text-[11px] shrink-0">
            <Gauge className="h-3.5 w-3.5 opacity-80" />
            <span>Total Loss: -{analysis.totalMeasuredLossDb.toFixed(2)} dB</span>
          </div>
        </div>
      </div>
    </div>
  );
};

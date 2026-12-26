import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Calculator,
  Check,
  CheckCircle2,
  Copy,
  GitBranch,
  Layers,
  Plus,
  Radio,
  RotateCcw,
  Ruler,
  ShieldAlert,
  Sparkles,
  Trash2,
  Waypoints,
  Zap,
} from 'lucide-react';

export interface OpticalLinkBudgetCalculatorProps {
  standalone?: boolean;
  onBackHome?: () => void;
  onOpenPortal?: () => void;
  onNotify?: (message: string) => void;
}

type WavelengthNm = 1310 | 1490 | 1550 | 1625;
type FiberTypeId = 'g652d' | 'g657a' | 'om3_om4' | 'custom';
type SplitterRatio = 'none' | '1:2' | '1:4' | '1:8' | '1:16' | '1:32' | '1:64';

interface FiberStandard {
  id: FiberTypeId;
  label: string;
  shortLabel: string;
  note: string;
  attenuation: Record<WavelengthNm, number>; // dB/km per ITU-T typical max
}

interface TransceiverPreset {
  id: string;
  label: string;
  category: string;
  txDbm: number;
  rxSensitivityDbm: number;
  recommendedWavelength: WavelengthNm;
}

interface ScenarioPreset {
  id: string;
  label: string;
  summary: string;
  fiberType: FiberTypeId;
  wavelength: WavelengthNm;
  distanceKm: number;
  stage1Splitter: SplitterRatio;
  stage2Splitter: SplitterRatio;
  fusionSplices: number;
  fusionLossEach: number;
  mechanicalSplices: number;
  mechanicalLossEach: number;
  connectorPairs: number;
  connectorLossEach: number;
  safetyMarginDb: number;
  transceiverId: string;
}

interface CustomWavelengthPreset {
  id: string;
  name: string;
  wavelength: WavelengthNm;
  attenuationDbKm: number;
}

const CUSTOM_WL_STORAGE_KEY = 'optical_link_budget_custom_wl_presets_v1';

const WAVELENGTHS: WavelengthNm[] = [1310, 1490, 1550, 1625];

const WAVELENGTH_PRESETS: Record<
  WavelengthNm,
  { band: string; shortRole: string; description: string; badgeClass: string }
> = {
  1310: {
    band: 'O-Band',
    shortRole: 'US / 10G LR',
    description: 'GPON/EPON upstream (ONU → OLT) & 10GBASE-LR short metro links',
    badgeClass: 'text-sky-300',
  },
  1490: {
    band: 'S-Band',
    shortRole: 'GPON DS',
    description: 'FTTH downstream data channel (OLT → ONU) standard wavelength',
    badgeClass: 'text-cyan-300',
  },
  1550: {
    band: 'C-Band',
    shortRole: 'DWDM / Long',
    description: 'CATV/RF overlay, XGS-PON, ER/ZR metro & long-haul DWDM spans',
    badgeClass: 'text-emerald-300',
  },
  1625: {
    band: 'L-Band',
    shortRole: 'OTDR / Test',
    description: 'Out-of-band live fiber monitoring, OTDR testing & macro-bend checks',
    badgeClass: 'text-violet-300',
  },
};

function loadCustomWavelengthPresets(): CustomWavelengthPreset[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(CUSTOM_WL_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (item): item is CustomWavelengthPreset =>
        item &&
        typeof item.id === 'string' &&
        typeof item.name === 'string' &&
        WAVELENGTHS.includes(item.wavelength) &&
        typeof item.attenuationDbKm === 'number' &&
        Number.isFinite(item.attenuationDbKm)
    );
  } catch {
    return [];
  }
}

const FIBER_STANDARDS: FiberStandard[] = [
  {
    id: 'g652d',
    label: 'ITU-T G.652.D (Standard SMF)',
    shortLabel: 'G.652.D SMF',
    note: 'Core, metro & long-haul backbone single-mode fiber',
    attenuation: { 1310: 0.35, 1490: 0.25, 1550: 0.20, 1625: 0.22 },
  },
  {
    id: 'g657a',
    label: 'ITU-T G.657.A1/A2 (Bend-Insensitive FTTH)',
    shortLabel: 'G.657.A FTTH',
    note: 'Drop cables, riser ducts & tight-radius indoor routing',
    attenuation: { 1310: 0.36, 1490: 0.26, 1550: 0.22, 1625: 0.24 },
  },
  {
    id: 'om3_om4',
    label: 'OM3 / OM4 (Multimode Short-Reach)',
    shortLabel: 'OM3/OM4 MMF',
    note: 'Data-center intra-building links (high attenuation at SMF bands)',
    attenuation: { 1310: 1.50, 1490: 1.80, 1550: 2.20, 1625: 2.50 },
  },
  {
    id: 'custom',
    label: 'Custom Attenuation (Manual dB/km)',
    shortLabel: 'Custom dB/km',
    note: 'Override coefficient using live OTDR trace slope measurement',
    attenuation: { 1310: 0.35, 1490: 0.25, 1550: 0.20, 1625: 0.22 },
  },
];

const SPLITTER_OPTIONS: Array<{ ratio: SplitterRatio; label: string; lossDb: number }> = [
  { ratio: 'none', label: 'None (P2P / Direct)', lossDb: 0 },
  { ratio: '1:2', label: '1:2 (3.5 dB)', lossDb: 3.5 },
  { ratio: '1:4', label: '1:4 (7.2 dB)', lossDb: 7.2 },
  { ratio: '1:8', label: '1:8 (10.5 dB)', lossDb: 10.5 },
  { ratio: '1:16', label: '1:16 (13.8 dB)', lossDb: 13.8 },
  { ratio: '1:32', label: '1:32 (17.2 dB)', lossDb: 17.2 },
  { ratio: '1:64', label: '1:64 (20.5 dB)', lossDb: 20.5 },
];

const TRANSCEIVER_PRESETS: TransceiverPreset[] = [
  {
    id: 'gpon-bplus',
    label: 'GPON Class B+',
    category: 'FTTH OLT',
    txDbm: 3.0,
    rxSensitivityDbm: -28.0,
    recommendedWavelength: 1490,
  },
  {
    id: 'gpon-cplus',
    label: 'GPON Class C+',
    category: 'FTTH OLT',
    txDbm: 5.0,
    rxSensitivityDbm: -32.0,
    recommendedWavelength: 1490,
  },
  {
    id: 'xgs-pon-n1',
    label: 'XGS-PON N1',
    category: '10G PON',
    txDbm: 4.0,
    rxSensitivityDbm: -28.0,
    recommendedWavelength: 1550,
  },
  {
    id: 'sfp-10g-lr',
    label: '10G SFP+ LR (10km)',
    category: 'P2P Backhaul',
    txDbm: -2.0,
    rxSensitivityDbm: -14.4,
    recommendedWavelength: 1310,
  },
  {
    id: 'sfp-10g-er',
    label: '10G SFP+ ER (40km)',
    category: 'Metro Ring',
    txDbm: 2.0,
    rxSensitivityDbm: -16.0,
    recommendedWavelength: 1550,
  },
  {
    id: 'sfp-10g-zr',
    label: '10G SFP+ ZR (80km)',
    category: 'Long-Haul',
    txDbm: 2.0,
    rxSensitivityDbm: -24.0,
    recommendedWavelength: 1550,
  },
];

const SCENARIO_PRESETS: ScenarioPreset[] = [
  {
    id: 'urban-ftth',
    label: 'Urban FTTH 2.5 km',
    summary: 'GPON C+ • 1:32 • 1490 nm',
    fiberType: 'g657a',
    wavelength: 1490,
    distanceKm: 2.5,
    stage1Splitter: '1:4',
    stage2Splitter: '1:8',
    fusionSplices: 6,
    fusionLossEach: 0.08,
    mechanicalSplices: 0,
    mechanicalLossEach: 0.5,
    connectorPairs: 4,
    connectorLossEach: 0.25,
    safetyMarginDb: 3.0,
    transceiverId: 'gpon-cplus',
  },
  {
    id: 'rural-gpon',
    label: 'Rural GPON 12 km',
    summary: 'GPON C+ • 1:16 • 1490 nm',
    fiberType: 'g652d',
    wavelength: 1490,
    distanceKm: 12,
    stage1Splitter: '1:2',
    stage2Splitter: '1:8',
    fusionSplices: 14,
    fusionLossEach: 0.1,
    mechanicalSplices: 1,
    mechanicalLossEach: 0.5,
    connectorPairs: 4,
    connectorLossEach: 0.35,
    safetyMarginDb: 3.0,
    transceiverId: 'gpon-cplus',
  },
  {
    id: 'metro-10g',
    label: 'Metro 10G 28 km',
    summary: 'SFP+ ER • P2P • 1550 nm',
    fiberType: 'g652d',
    wavelength: 1550,
    distanceKm: 28,
    stage1Splitter: 'none',
    stage2Splitter: 'none',
    fusionSplices: 20,
    fusionLossEach: 0.1,
    mechanicalSplices: 0,
    mechanicalLossEach: 0.5,
    connectorPairs: 4,
    connectorLossEach: 0.35,
    safetyMarginDb: 3.0,
    transceiverId: 'sfp-10g-er',
  },
  {
    id: 'longhaul-dwdm',
    label: 'Long-Haul 65 km',
    summary: 'SFP+ ZR • P2P • 1550 nm',
    fiberType: 'g652d',
    wavelength: 1550,
    distanceKm: 65,
    stage1Splitter: 'none',
    stage2Splitter: 'none',
    fusionSplices: 38,
    fusionLossEach: 0.08,
    mechanicalSplices: 0,
    mechanicalLossEach: 0.5,
    connectorPairs: 6,
    connectorLossEach: 0.3,
    safetyMarginDb: 3.0,
    transceiverId: 'sfp-10g-zr',
  },
];

const DEFAULT_STATE = {
  fiberType: 'g652d' as FiberTypeId,
  customAttenuationDbKm: 0.35,
  wavelength: 1490 as WavelengthNm,
  distanceKm: 5.0,
  stage1Splitter: '1:4' as SplitterRatio,
  stage2Splitter: '1:8' as SplitterRatio,
  fusionSplices: 8,
  fusionLossEach: 0.1,
  mechanicalSplices: 0,
  mechanicalLossEach: 0.5,
  connectorPairs: 4,
  connectorLossEach: 0.35,
  safetyMarginDb: 3.0,
  transceiverId: 'gpon-cplus',
  txPowerDbm: 5.0,
  rxSensitivityDbm: -32.0,
};

function getSplitterLoss(ratio: SplitterRatio): number {
  return SPLITTER_OPTIONS.find((item) => item.ratio === ratio)?.lossDb ?? 0;
}

function getAttenuation(fiberType: FiberTypeId, wavelength: WavelengthNm, customDbKm: number): number {
  if (fiberType === 'custom') {
    return Number.isFinite(customDbKm) ? Math.max(0, customDbKm) : 0;
  }
  const std = FIBER_STANDARDS.find((f) => f.id === fiberType) || FIBER_STANDARDS[0];
  return std.attenuation[wavelength];
}

function clamp(val: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, val));
}

function round(val: number, digits = 2): number {
  const factor = 10 ** digits;
  return Math.round(val * factor) / factor;
}

export const OpticalLinkBudgetCalculator: React.FC<OpticalLinkBudgetCalculatorProps> = ({
  standalone = false,
  onBackHome,
  onOpenPortal,
  onNotify,
}) => {
  const [fiberType, setFiberType] = useState<FiberTypeId>(DEFAULT_STATE.fiberType);
  const [customAttenuationDbKm, setCustomAttenuationDbKm] = useState<number>(
    DEFAULT_STATE.customAttenuationDbKm
  );
  const [wavelength, setWavelength] = useState<WavelengthNm>(DEFAULT_STATE.wavelength);
  const [distanceKm, setDistanceKm] = useState<number>(DEFAULT_STATE.distanceKm);
  const [stage1Splitter, setStage1Splitter] = useState<SplitterRatio>(DEFAULT_STATE.stage1Splitter);
  const [stage2Splitter, setStage2Splitter] = useState<SplitterRatio>(DEFAULT_STATE.stage2Splitter);
  const [fusionSplices, setFusionSplices] = useState<number>(DEFAULT_STATE.fusionSplices);
  const [fusionLossEach, setFusionLossEach] = useState<number>(DEFAULT_STATE.fusionLossEach);
  const [mechanicalSplices, setMechanicalSplices] = useState<number>(DEFAULT_STATE.mechanicalSplices);
  const [mechanicalLossEach, setMechanicalLossEach] = useState<number>(DEFAULT_STATE.mechanicalLossEach);
  const [connectorPairs, setConnectorPairs] = useState<number>(DEFAULT_STATE.connectorPairs);
  const [connectorLossEach, setConnectorLossEach] = useState<number>(DEFAULT_STATE.connectorLossEach);
  const [safetyMarginDb, setSafetyMarginDb] = useState<number>(DEFAULT_STATE.safetyMarginDb);
  const [transceiverId, setTransceiverId] = useState<string>(DEFAULT_STATE.transceiverId);
  const [txPowerDbm, setTxPowerDbm] = useState<number>(DEFAULT_STATE.txPowerDbm);
  const [rxSensitivityDbm, setRxSensitivityDbm] = useState<number>(DEFAULT_STATE.rxSensitivityDbm);
  const [copied, setCopied] = useState<boolean>(false);
  const [customPresets, setCustomPresets] = useState<CustomWavelengthPreset[]>(() =>
    loadCustomWavelengthPresets()
  );
  const [activeCustomPresetId, setActiveCustomPresetId] = useState<string | null>(null);
  const [showAddCustomPreset, setShowAddCustomPreset] = useState<boolean>(false);
  const [newPresetName, setNewPresetName] = useState<string>('');
  const [newPresetWl, setNewPresetWl] = useState<WavelengthNm>(1490);
  const [newPresetAttn, setNewPresetAttn] = useState<number>(0.28);

  const persistCustomPresets = (next: CustomWavelengthPreset[]) => {
    setCustomPresets(next);
    try {
      window.localStorage.setItem(CUSTOM_WL_STORAGE_KEY, JSON.stringify(next));
    } catch {
      // Ignore storage quota errors
    }
  };

  const handleSelectStandardWavelength = (wl: WavelengthNm) => {
    setWavelength(wl);
    setActiveCustomPresetId(null);
    if (fiberType === 'custom') {
      const refStd = FIBER_STANDARDS[0];
      setCustomAttenuationDbKm(refStd.attenuation[wl]);
    }
  };

  const handleApplyCustomPreset = (preset: CustomWavelengthPreset) => {
    setWavelength(preset.wavelength);
    setFiberType('custom');
    setCustomAttenuationDbKm(preset.attenuationDbKm);
    setActiveCustomPresetId(preset.id);
    onNotify?.(
      `Applied preset "${preset.name}" (${preset.wavelength}nm @ ${preset.attenuationDbKm.toFixed(2)} dB/km)`
    );
  };

  const handleSaveCustomPreset = () => {
    const cleanName = newPresetName.trim() || `${newPresetWl}nm Custom`;
    const cleanAttn = clamp(Number.isFinite(newPresetAttn) ? newPresetAttn : 0.25, 0.01, 10);
    const created: CustomWavelengthPreset = {
      id: `wl-${Date.now()}`,
      name: cleanName,
      wavelength: newPresetWl,
      attenuationDbKm: round(cleanAttn, 2),
    };
    const next = [created, ...customPresets].slice(0, 12);
    persistCustomPresets(next);
    setWavelength(created.wavelength);
    setFiberType('custom');
    setCustomAttenuationDbKm(created.attenuationDbKm);
    setActiveCustomPresetId(created.id);
    setNewPresetName('');
    setShowAddCustomPreset(false);
    onNotify?.(`Saved wavelength preset "${created.name}".`);
  };

  const handleDeleteCustomPreset = (id: string) => {
    const next = customPresets.filter((p) => p.id !== id);
    persistCustomPresets(next);
    if (activeCustomPresetId === id) {
      setActiveCustomPresetId(null);
    }
    onNotify?.('Removed custom wavelength preset.');
  };

  const selectedFiber = useMemo(
    () => FIBER_STANDARDS.find((f) => f.id === fiberType) || FIBER_STANDARDS[0],
    [fiberType]
  );

  const applyTransceiverPreset = (presetId: string) => {
    setTransceiverId(presetId);
    const preset = TRANSCEIVER_PRESETS.find((p) => p.id === presetId);
    if (preset) {
      setTxPowerDbm(preset.txDbm);
      setRxSensitivityDbm(preset.rxSensitivityDbm);
      setWavelength(preset.recommendedWavelength);
    }
  };

  const applyScenario = (scenario: ScenarioPreset) => {
    setFiberType(scenario.fiberType);
    setWavelength(scenario.wavelength);
    setActiveCustomPresetId(null);
    setDistanceKm(scenario.distanceKm);
    setStage1Splitter(scenario.stage1Splitter);
    setStage2Splitter(scenario.stage2Splitter);
    setFusionSplices(scenario.fusionSplices);
    setFusionLossEach(scenario.fusionLossEach);
    setMechanicalSplices(scenario.mechanicalSplices);
    setMechanicalLossEach(scenario.mechanicalLossEach);
    setConnectorPairs(scenario.connectorPairs);
    setConnectorLossEach(scenario.connectorLossEach);
    setSafetyMarginDb(scenario.safetyMarginDb);
    const tx = TRANSCEIVER_PRESETS.find((p) => p.id === scenario.transceiverId);
    if (tx) {
      setTransceiverId(tx.id);
      setTxPowerDbm(tx.txDbm);
      setRxSensitivityDbm(tx.rxSensitivityDbm);
    }
    onNotify?.(`Loaded preset: ${scenario.label}`);
  };

  const handleReset = () => {
    setFiberType(DEFAULT_STATE.fiberType);
    setCustomAttenuationDbKm(DEFAULT_STATE.customAttenuationDbKm);
    setWavelength(DEFAULT_STATE.wavelength);
    setActiveCustomPresetId(null);
    setDistanceKm(DEFAULT_STATE.distanceKm);
    setStage1Splitter(DEFAULT_STATE.stage1Splitter);
    setStage2Splitter(DEFAULT_STATE.stage2Splitter);
    setFusionSplices(DEFAULT_STATE.fusionSplices);
    setFusionLossEach(DEFAULT_STATE.fusionLossEach);
    setMechanicalSplices(DEFAULT_STATE.mechanicalSplices);
    setMechanicalLossEach(DEFAULT_STATE.mechanicalLossEach);
    setConnectorPairs(DEFAULT_STATE.connectorPairs);
    setConnectorLossEach(DEFAULT_STATE.connectorLossEach);
    setSafetyMarginDb(DEFAULT_STATE.safetyMarginDb);
    setTransceiverId(DEFAULT_STATE.transceiverId);
    setTxPowerDbm(DEFAULT_STATE.txPowerDbm);
    setRxSensitivityDbm(DEFAULT_STATE.rxSensitivityDbm);
    onNotify?.('Optical link budget inputs reset to defaults.');
  };

  const calc = useMemo(() => {
    const safeDistance = Math.max(0, Number.isFinite(distanceKm) ? distanceKm : 0);
    const safeFusion = Math.max(0, Math.floor(Number.isFinite(fusionSplices) ? fusionSplices : 0));
    const safeMech = Math.max(0, Math.floor(Number.isFinite(mechanicalSplices) ? mechanicalSplices : 0));
    const safeConnectors = Math.max(0, Math.floor(Number.isFinite(connectorPairs) ? connectorPairs : 0));
    const safeMargin = Math.max(0, Number.isFinite(safetyMarginDb) ? safetyMarginDb : 0);

    const attnPerKm = getAttenuation(fiberType, wavelength, customAttenuationDbKm);
    const fiberLossDb = safeDistance * attnPerKm;
    const fusionLossDb = safeFusion * Math.max(0, fusionLossEach);
    const mechanicalLossDb = safeMech * Math.max(0, mechanicalLossEach);
    const connectorLossDb = safeConnectors * Math.max(0, connectorLossEach);
    const stage1LossDb = getSplitterLoss(stage1Splitter);
    const stage2LossDb = getSplitterLoss(stage2Splitter);
    const splitterLossDb = stage1LossDb + stage2LossDb;

    const rawInsertionLossDb =
      fiberLossDb + fusionLossDb + mechanicalLossDb + connectorLossDb + splitterLossDb;
    const totalLossWithMarginDb = rawInsertionLossDb + safeMargin;

    const opticalBudgetDb = txPowerDbm - rxSensitivityDbm;
    const estimatedRxRawDbm = txPowerDbm - rawInsertionLossDb;
    const estimatedRxWorstCaseDbm = txPowerDbm - totalLossWithMarginDb;
    const headroomDb = opticalBudgetDb - totalLossWithMarginDb;
    const rawHeadroomDb = opticalBudgetDb - rawInsertionLossDb;

    const nonFiberFixedLossDb =
      fusionLossDb + mechanicalLossDb + connectorLossDb + splitterLossDb + safeMargin;
    const maxAchievableKm =
      attnPerKm > 0 ? Math.max(0, (opticalBudgetDb - nonFiberFixedLossDb) / attnPerKm) : 0;

    // Status classification aligned with optical health thresholds
    let status: 'optimal' | 'tight' | 'critical' | 'fail' = 'optimal';
    let statusLabel = 'PASS • Optimal Headroom';
    if (headroomDb < 0) {
      status = 'fail';
      statusLabel = rawHeadroomDb < 0 ? 'FAIL • LOS / Exceeds Budget' : 'FAIL • Below Safety Margin';
    } else if (estimatedRxWorstCaseDbm <= -27 || headroomDb < 1.5) {
      status = 'critical';
      statusLabel = 'CRITICAL • Near Rx Sensitivity';
    } else if (estimatedRxWorstCaseDbm <= -24 || headroomDb < 3.0) {
      status = 'tight';
      statusLabel = 'PASS • Tight Margin';
    }

    const totalForShare = Math.max(0.001, totalLossWithMarginDb);
    const breakdown = [
      {
        id: 'fiber',
        label: `Fiber Attenuation (${safeDistance.toFixed(1)} km @ ${attnPerKm.toFixed(2)} dB/km)`,
        lossDb: fiberLossDb,
        sharePct: (fiberLossDb / totalForShare) * 100,
        barClass: 'bg-cyan-400',
        dotClass: 'bg-cyan-400',
      },
      {
        id: 'splitters',
        label: `Optical Splitters (${stage1Splitter === 'none' ? '—' : stage1Splitter}${
          stage2Splitter !== 'none' ? ` + ${stage2Splitter}` : ''
        })`,
        lossDb: splitterLossDb,
        sharePct: (splitterLossDb / totalForShare) * 100,
        barClass: 'bg-indigo-400',
        dotClass: 'bg-indigo-400',
      },
      {
        id: 'fusion',
        label: `Fusion Splices (${safeFusion} × ${fusionLossEach.toFixed(2)} dB)`,
        lossDb: fusionLossDb,
        sharePct: (fusionLossDb / totalForShare) * 100,
        barClass: 'bg-emerald-400',
        dotClass: 'bg-emerald-400',
      },
      {
        id: 'mechanical',
        label: `Mechanical Splices (${safeMech} × ${mechanicalLossEach.toFixed(2)} dB)`,
        lossDb: mechanicalLossDb,
        sharePct: (mechanicalLossDb / totalForShare) * 100,
        barClass: 'bg-amber-400',
        dotClass: 'bg-amber-400',
      },
      {
        id: 'connectors',
        label: `Mated Connectors (${safeConnectors} × ${connectorLossEach.toFixed(2)} dB)`,
        lossDb: connectorLossDb,
        sharePct: (connectorLossDb / totalForShare) * 100,
        barClass: 'bg-sky-400',
        dotClass: 'bg-sky-400',
      },
      {
        id: 'margin',
        label: `Aging & Repair Margin`,
        lossDb: safeMargin,
        sharePct: (safeMargin / totalForShare) * 100,
        barClass: 'bg-slate-400',
        dotClass: 'bg-slate-400',
      },
    ];

    const wavelengthComparison = WAVELENGTHS.map((wl) => {
      const wlAttn = getAttenuation(fiberType, wl, customAttenuationDbKm);
      const wlFiberLoss = safeDistance * wlAttn;
      const wlTotalLoss =
        wlFiberLoss + fusionLossDb + mechanicalLossDb + connectorLossDb + splitterLossDb + safeMargin;
      const wlRx = txPowerDbm - wlTotalLoss;
      const wlHeadroom = opticalBudgetDb - wlTotalLoss;
      const wlMaxKm = wlAttn > 0 ? Math.max(0, (opticalBudgetDb - nonFiberFixedLossDb) / wlAttn) : 0;
      return {
        wl,
        attnPerKm: wlAttn,
        fiberLoss: wlFiberLoss,
        totalLoss: wlTotalLoss,
        rxDbm: wlRx,
        headroomDb: wlHeadroom,
        maxKm: wlMaxKm,
        pass: wlHeadroom >= 0,
      };
    });

    const budgetUsagePct = opticalBudgetDb > 0 ? clamp((totalLossWithMarginDb / opticalBudgetDb) * 100, 0, 140) : 100;

    return {
      attnPerKm,
      fiberLossDb,
      fusionLossDb,
      mechanicalLossDb,
      connectorLossDb,
      stage1LossDb,
      stage2LossDb,
      splitterLossDb,
      rawInsertionLossDb,
      totalLossWithMarginDb,
      opticalBudgetDb,
      estimatedRxRawDbm,
      estimatedRxWorstCaseDbm,
      headroomDb,
      rawHeadroomDb,
      maxAchievableKm,
      status,
      statusLabel,
      breakdown,
      wavelengthComparison,
      budgetUsagePct,
    };
  }, [
    fiberType,
    customAttenuationDbKm,
    wavelength,
    distanceKm,
    stage1Splitter,
    stage2Splitter,
    fusionSplices,
    fusionLossEach,
    mechanicalSplices,
    mechanicalLossEach,
    connectorPairs,
    connectorLossEach,
    safetyMarginDb,
    txPowerDbm,
    rxSensitivityDbm,
  ]);

  const activeTransceiverLabel =
    TRANSCEIVER_PRESETS.find((p) => p.id === transceiverId)?.label || 'Custom Transceiver';

  const handleCopyReport = async () => {
    const lines = [
      `OPTICAL FIBER LINK BUDGET REPORT`,
      `────────────────────────────────────────────`,
      `Fiber Standard   : ${selectedFiber.label}`,
      `Wavelength       : ${wavelength} nm (${calc.attnPerKm.toFixed(2)} dB/km)`,
      `Span Distance    : ${distanceKm.toFixed(2)} km`,
      `Transceiver      : ${activeTransceiverLabel} (Tx ${txPowerDbm >= 0 ? '+' : ''}${txPowerDbm.toFixed(1)} dBm / Rx ${rxSensitivityDbm.toFixed(1)} dBm)`,
      `Available Budget : ${calc.opticalBudgetDb.toFixed(2)} dB`,
      `────────────────────────────────────────────`,
      `Fiber Loss       : ${calc.fiberLossDb.toFixed(2)} dB`,
      `Splitter Loss    : ${calc.splitterLossDb.toFixed(2)} dB (${stage1Splitter} / ${stage2Splitter})`,
      `Fusion Splices   : ${calc.fusionLossDb.toFixed(2)} dB (${fusionSplices} × ${fusionLossEach.toFixed(2)} dB)`,
      `Mech. Splices    : ${calc.mechanicalLossDb.toFixed(2)} dB (${mechanicalSplices} × ${mechanicalLossEach.toFixed(2)} dB)`,
      `Connector Pairs  : ${calc.connectorLossDb.toFixed(2)} dB (${connectorPairs} × ${connectorLossEach.toFixed(2)} dB)`,
      `Raw Insertion    : ${calc.rawInsertionLossDb.toFixed(2)} dB`,
      `Safety Margin    : ${safetyMarginDb.toFixed(2)} dB`,
      `Total Link Loss  : ${calc.totalLossWithMarginDb.toFixed(2)} dB`,
      `────────────────────────────────────────────`,
      `Est. Rx (Clean)  : ${calc.estimatedRxRawDbm >= 0 ? '+' : ''}${calc.estimatedRxRawDbm.toFixed(2)} dBm`,
      `Est. Rx (Design) : ${calc.estimatedRxWorstCaseDbm >= 0 ? '+' : ''}${calc.estimatedRxWorstCaseDbm.toFixed(2)} dBm`,
      `Power Headroom   : ${calc.headroomDb >= 0 ? '+' : ''}${calc.headroomDb.toFixed(2)} dB`,
      `Max Reach        : ${calc.maxAchievableKm.toFixed(2)} km`,
      `Status           : ${calc.statusLabel}`,
    ];
    try {
      await navigator.clipboard.writeText(lines.join('\n'));
      setCopied(true);
      onNotify?.('Link budget engineering report copied to clipboard.');
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      onNotify?.('Unable to access clipboard. Please copy manually.');
    }
  };

  const isAlertPulse = calc.status === 'critical' || calc.status === 'fail';

  const statusTone =
    calc.status === 'fail'
      ? {
          card: 'border-rose-500/40 bg-rose-500/10 shadow-[0_0_24px_rgba(244,63,94,0.20)]',
          badge: 'bg-rose-500/20 text-rose-200 border-rose-400/50',
          value: 'text-rose-300',
          dot: 'bg-rose-500',
          ping: 'bg-rose-400',
          meter: 'from-amber-400 via-rose-500 to-rose-400',
        }
      : calc.status === 'critical'
      ? {
          card: 'border-rose-400/35 bg-rose-500/8 shadow-[0_0_18px_rgba(244,63,94,0.14)]',
          badge: 'bg-rose-500/15 text-rose-200 border-rose-400/40',
          value: 'text-rose-300',
          dot: 'bg-rose-400',
          ping: 'bg-rose-400',
          meter: 'from-emerald-400 via-amber-400 to-rose-500',
        }
      : calc.status === 'tight'
      ? {
          card: 'border-amber-400/35 bg-amber-500/8',
          badge: 'bg-amber-500/15 text-amber-200 border-amber-400/40',
          value: 'text-amber-300',
          dot: 'bg-amber-400',
          ping: 'bg-amber-300',
          meter: 'from-cyan-400 via-emerald-400 to-amber-400',
        }
      : {
          card: 'border-emerald-400/30 bg-emerald-500/8',
          badge: 'bg-emerald-500/15 text-emerald-200 border-emerald-400/40',
          value: 'text-emerald-300',
          dot: 'bg-emerald-400',
          ping: 'bg-emerald-300',
          meter: 'from-cyan-400 to-emerald-400',
        };

  return (
    <div
      className={
        standalone
          ? 'min-h-screen w-full bg-[#060911] text-slate-100 antialiased selection:bg-cyan-500/30 selection:text-cyan-100'
          : 'w-full space-y-5 text-slate-100'
      }
    >
      {/* Ambient subtle grid glow on standalone mode */}
      {standalone && (
        <div
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 overflow-hidden"
        >
          <div className="absolute -top-40 left-1/4 h-96 w-96 rounded-full bg-cyan-500/10 blur-[120px]" />
          <div className="absolute right-0 top-1/3 h-80 w-80 rounded-full bg-emerald-500/8 blur-[120px]" />
          <div
            className="absolute inset-0 opacity-[0.03]"
            style={{
              backgroundImage:
                'linear-gradient(to right, #94a3b8 1px, transparent 1px), linear-gradient(to bottom, #94a3b8 1px, transparent 1px)',
              backgroundSize: '40px 40px',
            }}
          />
        </div>
      )}

      {/* Standalone Top Header */}
      {standalone && (
        <header className="sticky top-0 z-30 border-b border-white/10 bg-[#060911]/85 backdrop-blur-xl">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <div className="flex items-center gap-3">
              {onBackHome && (
                <button
                  type="button"
                  onClick={onBackHome}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-2.5 py-1.5 text-xs font-medium text-slate-200 transition hover:border-cyan-400/40 hover:bg-cyan-500/10 hover:text-cyan-200"
                >
                  <ArrowLeft className="h-3.5 w-3.5" />
                  <span className="hidden sm:inline">Back Home</span>
                </button>
              )}
              <div className="flex items-center gap-2.5">
                <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-cyan-400/30 bg-cyan-500/15 text-cyan-300">
                  <Calculator className="h-4 w-4" />
                </div>
                <div>
                  <h1 className="text-sm font-semibold tracking-tight text-white sm:text-base">
                    Optical Fiber Link Budget Calculator
                  </h1>
                  <p className="text-[11px] text-slate-400">
                    ITU-T attenuation, splice, connector &amp; splitter insertion-loss estimator
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-white/25 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Reset</span>
              </button>
              <button
                type="button"
                onClick={() => void handleCopyReport()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy Report'}</span>
              </button>
              {onOpenPortal && (
                <button
                  type="button"
                  onClick={onOpenPortal}
                  className="hidden items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-200 transition hover:bg-emerald-500/25 md:inline-flex"
                >
                  Open Portal
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      <main className={standalone ? 'relative mx-auto max-w-7xl px-4 py-6 sm:px-6' : 'space-y-5'}>
        {/* Embedded Header */}
        {!standalone && (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-white/10 bg-[#0b1120]/80 px-5 py-4 backdrop-blur-md">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-cyan-400/30 bg-cyan-500/15 text-cyan-300">
                <Calculator className="h-5 w-5" />
              </div>
              <div>
                <h2 className="text-lg font-semibold tracking-tight text-white">
                  Optical Fiber Attenuation &amp; Link Budget Calculator
                </h2>
                <p className="text-xs text-slate-400">
                  Estimate total insertion loss, expected ONU/SFP+ Rx optical power, margin headroom, and maximum span distance.
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleReset}
                className="inline-flex items-center gap-1.5 rounded-lg border border-white/10 bg-white/5 px-3 py-1.5 text-xs font-medium text-slate-300 transition hover:border-white/25 hover:text-white"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </button>
              <button
                type="button"
                onClick={() => void handleCopyReport()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/15 px-3 py-1.5 text-xs font-semibold text-cyan-200 transition hover:bg-cyan-500/25"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                {copied ? 'Copied' : 'Copy Report'}
              </button>
            </div>
          </div>
        )}

        {/* Quick Scenario Presets */}
        <section className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
          {SCENARIO_PRESETS.map((preset) => (
            <button
              key={preset.id}
              type="button"
              onClick={() => applyScenario(preset)}
              className="group flex flex-col items-start rounded-xl border border-white/10 bg-[#0b1120]/75 px-3.5 py-2.5 text-left transition hover:border-cyan-400/40 hover:bg-cyan-500/10"
            >
              <div className="flex w-full items-center justify-between gap-2">
                <span className="text-xs font-semibold text-slate-100 group-hover:text-cyan-200">
                  {preset.label}
                </span>
                <Sparkles className="h-3.5 w-3.5 text-slate-500 transition group-hover:text-cyan-300" />
              </div>
              <span className="mt-0.5 font-mono text-[11px] tabular-nums text-slate-400">
                {preset.summary}
              </span>
            </button>
          ))}
        </section>

        {/* Main 2-Column Workspace */}
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* LEFT: Inputs */}
          <div className="space-y-4 lg:col-span-5">
            {/* Fiber & Wavelength */}
            <section className="noc-card rounded-xl border border-white/10 bg-[#0b1120]/85 p-4 backdrop-blur-md">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-cyan-300">
                <Ruler className="h-3.5 w-3.5" />
                Fiber Span &amp; Wavelength
              </div>

              <div className="space-y-3.5">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Fiber Standard
                  </label>
                  <select
                    value={fiberType}
                    onChange={(e) => setFiberType(e.target.value as FiberTypeId)}
                    className="w-full rounded-lg border border-white/10 bg-[#060911] px-3 py-2 text-xs text-slate-100 outline-none transition focus:border-cyan-400/60"
                  >
                    {FIBER_STANDARDS.map((f) => (
                      <option key={f.id} value={f.id}>
                        {f.label}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-[11px] text-slate-400">{selectedFiber.note}</p>
                </div>

                {/* Wavelength Selector Presets (1310nm, 1490nm, 1550nm, 1625nm + Custom Saved Presets) */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-slate-300">
                      Wavelength Presets
                    </label>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[11px] tabular-nums text-cyan-300">
                        {calc.attnPerKm.toFixed(2)} dB/km
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          setNewPresetWl(wavelength);
                          setNewPresetAttn(round(calc.attnPerKm, 2));
                          setShowAddCustomPreset((prev) => !prev);
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-cyan-400/35 bg-cyan-500/10 px-2 py-0.5 text-[10px] font-semibold text-cyan-200 transition hover:bg-cyan-500/20"
                      >
                        <Plus className="h-3 w-3" />
                        Custom Preset
                      </button>
                    </div>
                  </div>
                  <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
                    {WAVELENGTHS.map((wl) => {
                      const active = wavelength === wl && !activeCustomPresetId;
                      const meta = WAVELENGTH_PRESETS[wl];
                      const wlAttn =
                        fiberType === 'custom'
                          ? selectedFiber.attenuation[wl]
                          : getAttenuation(fiberType, wl, customAttenuationDbKm);
                      return (
                        <button
                          key={wl}
                          type="button"
                          onClick={() => handleSelectStandardWavelength(wl)}
                          title={meta.description}
                          className={`rounded-lg border px-2 py-2 text-left transition ${
                            active
                              ? 'border-cyan-400/60 bg-cyan-500/20 text-cyan-100 shadow-[0_0_12px_rgba(34,211,238,0.18)]'
                              : 'border-white/10 bg-[#060911] text-slate-400 hover:border-white/25 hover:text-slate-200'
                          }`}
                        >
                          <div className="flex items-baseline justify-between gap-1">
                            <span className="font-mono text-xs font-semibold tabular-nums">
                              {wl}
                              <span className="ml-0.5 text-[10px] font-normal opacity-75">nm</span>
                            </span>
                            <span className={`text-[9px] font-semibold uppercase ${meta.badgeClass}`}>
                              {meta.band}
                            </span>
                          </div>
                          <div className="mt-0.5 flex items-center justify-between gap-1 font-mono text-[10px] tabular-nums opacity-80">
                            <span className="truncate font-sans">{meta.shortRole}</span>
                            <span>{wlAttn.toFixed(2)}</span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  <p className="mt-1 text-[11px] text-slate-400">
                    {WAVELENGTH_PRESETS[wavelength].description}
                  </p>

                  {/* Saved Custom Wavelength Presets */}
                  {customPresets.length > 0 && (
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {customPresets.map((preset) => {
                        const isSelected = activeCustomPresetId === preset.id;
                        return (
                          <div
                            key={preset.id}
                            className={`inline-flex items-center overflow-hidden rounded-md border text-[10px] transition ${
                              isSelected
                                ? 'border-emerald-400/50 bg-emerald-500/15 text-emerald-200'
                                : 'border-white/10 bg-white/5 text-slate-300 hover:border-cyan-400/35'
                            }`}
                          >
                            <button
                              type="button"
                              onClick={() => handleApplyCustomPreset(preset)}
                              className="inline-flex items-center gap-1.5 px-2 py-1 font-mono tabular-nums"
                              title={`Apply ${preset.name} (${preset.wavelength}nm @ ${preset.attenuationDbKm.toFixed(2)} dB/km)`}
                            >
                              <span className="font-sans font-medium">{preset.name}</span>
                              <span className="opacity-70">
                                {preset.wavelength}nm • {preset.attenuationDbKm.toFixed(2)} dB/km
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteCustomPreset(preset.id)}
                              className="border-l border-white/10 px-1.5 py-1 text-slate-500 transition hover:bg-rose-500/20 hover:text-rose-300"
                              aria-label={`Delete preset ${preset.name}`}
                            >
                              <Trash2 className="h-2.5 w-2.5" />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Inline Custom Preset Creator */}
                  {showAddCustomPreset && (
                    <div className="mt-2 rounded-lg border border-cyan-400/30 bg-[#060911]/90 p-2.5 space-y-2">
                      <div className="grid grid-cols-12 gap-2">
                        <div className="col-span-5">
                          <label className="mb-0.5 block text-[10px] text-slate-400">
                            Preset Label
                          </label>
                          <input
                            type="text"
                            placeholder="e.g. Field OTDR"
                            value={newPresetName}
                            onChange={(e) => setNewPresetName(e.target.value)}
                            className="w-full rounded-md border border-white/10 bg-[#0b1120] px-2 py-1 text-xs text-white outline-none focus:border-cyan-400/60"
                          />
                        </div>
                        <div className="col-span-4">
                          <label className="mb-0.5 block text-[10px] text-slate-400">
                            Wavelength
                          </label>
                          <select
                            value={newPresetWl}
                            onChange={(e) => {
                              const wl = Number(e.target.value) as WavelengthNm;
                              setNewPresetWl(wl);
                              setNewPresetAttn(FIBER_STANDARDS[0].attenuation[wl]);
                            }}
                            className="w-full rounded-md border border-white/10 bg-[#0b1120] px-2 py-1 font-mono text-xs text-white outline-none focus:border-cyan-400/60"
                          >
                            {WAVELENGTHS.map((wl) => (
                              <option key={wl} value={wl}>
                                {wl} nm ({WAVELENGTH_PRESETS[wl].band})
                              </option>
                            ))}
                          </select>
                        </div>
                        <div className="col-span-3">
                          <label className="mb-0.5 block text-[10px] text-slate-400">
                            dB/km
                          </label>
                          <input
                            type="number"
                            min={0.01}
                            max={10}
                            step={0.01}
                            value={newPresetAttn}
                            onChange={(e) => setNewPresetAttn(parseFloat(e.target.value) || 0)}
                            className="w-full rounded-md border border-white/10 bg-[#0b1120] px-2 py-1 font-mono text-xs tabular-nums text-white outline-none focus:border-cyan-400/60"
                          />
                        </div>
                      </div>
                      <div className="flex justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setShowAddCustomPreset(false)}
                          className="rounded-md border border-white/10 px-2.5 py-1 text-[11px] text-slate-400 hover:text-white"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={handleSaveCustomPreset}
                          className="rounded-md border border-cyan-400/50 bg-cyan-500/20 px-2.5 py-1 text-[11px] font-semibold text-cyan-100 hover:bg-cyan-500/30"
                        >
                          Save &amp; Apply
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {fiberType === 'custom' && (
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      Custom Attenuation Coefficient (dB/km)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={10}
                      step={0.01}
                      value={customAttenuationDbKm}
                      onChange={(e) => {
                        setActiveCustomPresetId(null);
                        setCustomAttenuationDbKm(parseFloat(e.target.value) || 0);
                      }}
                      className="w-full rounded-lg border border-white/10 bg-[#060911] px-3 py-2 font-mono text-xs tabular-nums text-white outline-none focus:border-cyan-400/60"
                    />
                  </div>
                )}

                {/* Span Distance */}
                <div>
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-slate-300">Fiber Distance (km)</label>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        min={0.1}
                        max={200}
                        step={0.1}
                        value={distanceKm}
                        onChange={(e) => setDistanceKm(clamp(parseFloat(e.target.value) || 0, 0, 200))}
                        className="w-20 rounded-md border border-white/10 bg-[#060911] px-2 py-1 text-right font-mono text-xs tabular-nums text-cyan-200 outline-none focus:border-cyan-400/60"
                      />
                      <span className="text-[11px] text-slate-400">km</span>
                    </div>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={120}
                    step={0.1}
                    value={clamp(distanceKm, 0.1, 120)}
                    onChange={(e) => setDistanceKm(parseFloat(e.target.value))}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-700/80 accent-cyan-400"
                  />
                  <div className="mt-1 flex justify-between font-mono text-[10px] tabular-nums text-slate-500">
                    <span>0.1 km</span>
                    <span>30 km</span>
                    <span>60 km</span>
                    <span>120 km</span>
                  </div>
                </div>
              </div>
            </section>

            {/* Splitters */}
            <section className="noc-card rounded-xl border border-white/10 bg-[#0b1120]/85 p-4 backdrop-blur-md">
              <div className="mb-3 flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-indigo-300">
                  <GitBranch className="h-3.5 w-3.5" />
                  Optical Splitters (PON / Distribution)
                </div>
                <span className="font-mono text-[11px] tabular-nums text-indigo-200">
                  -{calc.splitterLossDb.toFixed(2)} dB
                </span>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Stage 1 (Primary)
                  </label>
                  <select
                    value={stage1Splitter}
                    onChange={(e) => setStage1Splitter(e.target.value as SplitterRatio)}
                    className="w-full rounded-lg border border-white/10 bg-[#060911] px-2.5 py-2 font-mono text-xs tabular-nums text-slate-100 outline-none focus:border-indigo-400/60"
                  >
                    {SPLITTER_OPTIONS.map((opt) => (
                      <option key={opt.ratio} value={opt.ratio}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    Stage 2 (Secondary)
                  </label>
                  <select
                    value={stage2Splitter}
                    onChange={(e) => setStage2Splitter(e.target.value as SplitterRatio)}
                    className="w-full rounded-lg border border-white/10 bg-[#060911] px-2.5 py-2 font-mono text-xs tabular-nums text-slate-100 outline-none focus:border-indigo-400/60"
                  >
                    {SPLITTER_OPTIONS.map((opt) => (
                      <option key={opt.ratio} value={opt.ratio}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </section>

            {/* Splices & Connectors */}
            <section className="noc-card rounded-xl border border-white/10 bg-[#0b1120]/85 p-4 backdrop-blur-md">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-emerald-300">
                <Waypoints className="h-3.5 w-3.5" />
                Splices, Connectors &amp; Margin
              </div>

              <div className="space-y-3">
                {/* Fusion Splices */}
                <div className="grid grid-cols-12 items-end gap-2">
                  <div className="col-span-5">
                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                      Fusion Splices
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={200}
                      value={fusionSplices}
                      onChange={(e) => setFusionSplices(Math.max(0, parseInt(e.target.value || '0', 10)))}
                      className="w-full rounded-lg border border-white/10 bg-[#060911] px-2.5 py-1.5 font-mono text-xs tabular-nums text-white outline-none focus:border-emerald-400/60"
                    />
                  </div>
                  <div className="col-span-4">
                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                      Loss / ea (dB)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={2}
                      step={0.01}
                      value={fusionLossEach}
                      onChange={(e) => setFusionLossEach(Math.max(0, parseFloat(e.target.value) || 0))}
                      className="w-full rounded-lg border border-white/10 bg-[#060911] px-2.5 py-1.5 font-mono text-xs tabular-nums text-white outline-none focus:border-emerald-400/60"
                    />
                  </div>
                  <div className="col-span-3 flex gap-1 pb-0.5">
                    <button
                      type="button"
                      onClick={() => setFusionLossEach(0.05)}
                      className="flex-1 rounded border border-white/10 bg-white/5 py-1.5 font-mono text-[10px] text-slate-300 hover:border-emerald-400/40 hover:text-emerald-200"
                      title="Core-aligned splicer typical loss"
                    >
                      0.05
                    </button>
                    <button
                      type="button"
                      onClick={() => setFusionLossEach(0.1)}
                      className="flex-1 rounded border border-white/10 bg-white/5 py-1.5 font-mono text-[10px] text-slate-300 hover:border-emerald-400/40 hover:text-emerald-200"
                      title="TIA-568 standard max"
                    >
                      0.10
                    </button>
                  </div>
                </div>

                {/* Mechanical Splices */}
                <div className="grid grid-cols-12 items-end gap-2">
                  <div className="col-span-5">
                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                      Mechanical Splices
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={mechanicalSplices}
                      onChange={(e) =>
                        setMechanicalSplices(Math.max(0, parseInt(e.target.value || '0', 10)))
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#060911] px-2.5 py-1.5 font-mono text-xs tabular-nums text-white outline-none focus:border-amber-400/60"
                    />
                  </div>
                  <div className="col-span-4">
                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                      Loss / ea (dB)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={3}
                      step={0.05}
                      value={mechanicalLossEach}
                      onChange={(e) =>
                        setMechanicalLossEach(Math.max(0, parseFloat(e.target.value) || 0))
                      }
                      className="w-full rounded-lg border border-white/10 bg-[#060911] px-2.5 py-1.5 font-mono text-xs tabular-nums text-white outline-none focus:border-amber-400/60"
                    />
                  </div>
                  <div className="col-span-3 pb-2 text-right font-mono text-[11px] tabular-nums text-amber-300">
                    -{calc.mechanicalLossDb.toFixed(2)} dB
                  </div>
                </div>

                {/* Mated Connector Pairs */}
                <div>
                  <div className="grid grid-cols-12 items-end gap-2">
                    <div className="col-span-5">
                      <label className="mb-1 block text-[11px] font-medium text-slate-300">
                        Connector Pairs
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={40}
                        value={connectorPairs}
                        onChange={(e) =>
                          setConnectorPairs(Math.max(0, parseInt(e.target.value || '0', 10)))
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#060911] px-2.5 py-1.5 font-mono text-xs tabular-nums text-white outline-none focus:border-sky-400/60"
                      />
                    </div>
                    <div className="col-span-4">
                      <label className="mb-1 block text-[11px] font-medium text-slate-300">
                        Loss / pair (dB)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={3}
                        step={0.05}
                        value={connectorLossEach}
                        onChange={(e) =>
                          setConnectorLossEach(Math.max(0, parseFloat(e.target.value) || 0))
                        }
                        className="w-full rounded-lg border border-white/10 bg-[#060911] px-2.5 py-1.5 font-mono text-xs tabular-nums text-white outline-none focus:border-sky-400/60"
                      />
                    </div>
                    <div className="col-span-3 pb-2 text-right font-mono text-[11px] tabular-nums text-sky-300">
                      -{calc.connectorLossDb.toFixed(2)} dB
                    </div>
                  </div>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {[
                      { label: 'SC/APC 0.25', val: 0.25 },
                      { label: 'SC/UPC 0.35', val: 0.35 },
                      { label: 'TIA Max 0.50', val: 0.5 },
                      { label: 'Field/Dirty 0.75', val: 0.75 },
                    ].map((chip) => (
                      <button
                        key={chip.label}
                        type="button"
                        onClick={() => setConnectorLossEach(chip.val)}
                        className={`rounded-md border px-2 py-0.5 font-mono text-[10px] transition ${
                          Math.abs(connectorLossEach - chip.val) < 0.001
                            ? 'border-sky-400/50 bg-sky-500/20 text-sky-200'
                            : 'border-white/10 bg-white/5 text-slate-400 hover:border-white/25 hover:text-slate-200'
                        }`}
                      >
                        {chip.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Safety Margin */}
                <div className="border-t border-white/10 pt-3">
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-300">
                      Aging &amp; Maintenance Safety Margin
                    </label>
                    <span className="font-mono text-xs tabular-nums text-slate-200">
                      {safetyMarginDb.toFixed(1)} dB
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={8}
                    step={0.5}
                    value={clamp(safetyMarginDb, 0, 8)}
                    onChange={(e) => setSafetyMarginDb(parseFloat(e.target.value))}
                    className="h-1.5 w-full cursor-pointer appearance-none rounded-lg bg-slate-700/80 accent-slate-300"
                  />
                </div>
              </div>
            </section>

            {/* Transceiver / Power Budget */}
            <section className="noc-card rounded-xl border border-white/10 bg-[#0b1120]/85 p-4 backdrop-blur-md">
              <div className="mb-3 flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-amber-300">
                <Zap className="h-3.5 w-3.5" />
                Optical Transceiver Budget
              </div>

              <div className="space-y-3">
                <select
                  value={transceiverId}
                  onChange={(e) => applyTransceiverPreset(e.target.value)}
                  className="w-full rounded-lg border border-white/10 bg-[#060911] px-3 py-2 text-xs text-slate-100 outline-none focus:border-amber-400/60"
                >
                  {TRANSCEIVER_PRESETS.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} — {p.category} (Tx {p.txDbm >= 0 ? '+' : ''}
                      {p.txDbm} / Rx {p.rxSensitivityDbm} dBm)
                    </option>
                  ))}
                  <option value="custom">Custom Tx / Rx Values</option>
                </select>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                      Tx Launch Power (dBm)
                    </label>
                    <input
                      type="number"
                      step={0.1}
                      value={txPowerDbm}
                      onChange={(e) => {
                        setTransceiverId('custom');
                        setTxPowerDbm(parseFloat(e.target.value) || 0);
                      }}
                      className="w-full rounded-lg border border-white/10 bg-[#060911] px-2.5 py-1.5 font-mono text-xs tabular-nums text-white outline-none focus:border-amber-400/60"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                      Rx Sensitivity (dBm)
                    </label>
                    <input
                      type="number"
                      step={0.1}
                      value={rxSensitivityDbm}
                      onChange={(e) => {
                        setTransceiverId('custom');
                        setRxSensitivityDbm(parseFloat(e.target.value) || 0);
                      }}
                      className="w-full rounded-lg border border-white/10 bg-[#060911] px-2.5 py-1.5 font-mono text-xs tabular-nums text-white outline-none focus:border-amber-400/60"
                    />
                  </div>
                </div>
              </div>
            </section>
          </div>

          {/* RIGHT: Results & Analysis */}
          <div className="space-y-4 lg:col-span-7">
            {/* Hero Result Status Banner + KPIs */}
            <section className={`rounded-xl border p-4 backdrop-blur-md transition-colors ${statusTone.card}`}>
              <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2.5">
                  <span className="relative flex h-3 w-3 shrink-0 items-center justify-center">
                    {isAlertPulse && (
                      <span
                        className={`absolute inline-flex h-full w-full rounded-full opacity-75 motion-safe:animate-ping ${statusTone.ping}`}
                      />
                    )}
                    <span className={`relative inline-flex h-2.5 w-2.5 rounded-full ${statusTone.dot}`} />
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold tracking-wide ${statusTone.badge}`}
                  >
                    {calc.status === 'fail' ? (
                      <ShieldAlert className="h-3.5 w-3.5" />
                    ) : calc.status === 'critical' || calc.status === 'tight' ? (
                      <AlertTriangle className="h-3.5 w-3.5" />
                    ) : (
                      <CheckCircle2 className="h-3.5 w-3.5" />
                    )}
                    {calc.statusLabel}
                  </span>
                </div>
                <span className="font-mono text-[11px] tabular-nums text-slate-300">
                  Budget: {calc.opticalBudgetDb.toFixed(2)} dB ({activeTransceiverLabel})
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                <div className="rounded-lg border border-white/10 bg-[#060911]/70 p-3">
                  <div className="text-[11px] text-slate-400">Total Loss (Design)</div>
                  <div className="mt-1 font-mono text-xl font-bold tabular-nums text-white">
                    {calc.totalLossWithMarginDb.toFixed(2)}
                    <span className="ml-1 text-xs font-normal text-slate-400">dB</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] tabular-nums text-slate-500">
                    Raw: {calc.rawInsertionLossDb.toFixed(2)} dB
                  </div>
                </div>

                <div className="rounded-lg border border-white/10 bg-[#060911]/70 p-3">
                  <div className="text-[11px] text-slate-400">Est. Rx (Design)</div>
                  <div
                    className={`mt-1 font-mono text-xl font-bold tabular-nums ${statusTone.value} ${
                      isAlertPulse ? 'motion-safe:animate-pulse' : ''
                    }`}
                  >
                    {calc.estimatedRxWorstCaseDbm >= 0 ? '+' : ''}
                    {calc.estimatedRxWorstCaseDbm.toFixed(2)}
                    <span className="ml-1 text-xs font-normal opacity-75">dBm</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] tabular-nums text-slate-500">
                    Clean: {calc.estimatedRxRawDbm >= 0 ? '+' : ''}
                    {calc.estimatedRxRawDbm.toFixed(2)} dBm
                  </div>
                </div>

                <div className="rounded-lg border border-white/10 bg-[#060911]/70 p-3">
                  <div className="text-[11px] text-slate-400">Power Headroom</div>
                  <div className={`mt-1 font-mono text-xl font-bold tabular-nums ${statusTone.value}`}>
                    {calc.headroomDb >= 0 ? '+' : ''}
                    {calc.headroomDb.toFixed(2)}
                    <span className="ml-1 text-xs font-normal opacity-75">dB</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] tabular-nums text-slate-500">
                    Sens: {rxSensitivityDbm.toFixed(1)} dBm
                  </div>
                </div>

                <div className="rounded-lg border border-white/10 bg-[#060911]/70 p-3">
                  <div className="text-[11px] text-slate-400">Max Reach</div>
                  <div className="mt-1 font-mono text-xl font-bold tabular-nums text-cyan-300">
                    {round(calc.maxAchievableKm, 1).toFixed(1)}
                    <span className="ml-1 text-xs font-normal text-slate-400">km</span>
                  </div>
                  <div className="mt-0.5 font-mono text-[10px] tabular-nums text-slate-500">
                    Span: {distanceKm.toFixed(1)} km ({wavelength} nm)
                  </div>
                </div>
              </div>

              {/* Link Budget Utilization Bar */}
              <div className="mt-4">
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span className="font-medium text-slate-300">Optical Budget Utilization</span>
                  <span className="font-mono tabular-nums text-slate-200">
                    {calc.totalLossWithMarginDb.toFixed(2)} / {calc.opticalBudgetDb.toFixed(2)} dB (
                    {Math.round(calc.budgetUsagePct)}%)
                  </span>
                </div>
                <div className="relative h-3 w-full overflow-hidden rounded-full bg-slate-900/90 ring-1 ring-white/10">
                  <div
                    className={`h-full rounded-full bg-gradient-to-r transition-all duration-300 ${statusTone.meter}`}
                    style={{ width: `${Math.min(100, calc.budgetUsagePct)}%` }}
                  />
                  {/* Threshold tick at 100% */}
                  <div className="pointer-events-none absolute right-0 top-0 h-full w-0.5 bg-white/50" />
                </div>
                <div className="mt-1.5 flex flex-wrap items-center justify-between gap-2 font-mono text-[10px] tabular-nums text-slate-400">
                  <span>
                    Tx: {txPowerDbm >= 0 ? '+' : ''}
                    {txPowerDbm.toFixed(1)} dBm
                  </span>
                  <span>
                    Loss: -{calc.totalLossWithMarginDb.toFixed(2)} dB
                  </span>
                  <span>
                    Rx Limit: {rxSensitivityDbm.toFixed(1)} dBm
                  </span>
                </div>
              </div>
            </section>

            {/* Stacked Insertion Loss Breakdown */}
            <section className="noc-card rounded-xl border border-white/10 bg-[#0b1120]/85 p-4 backdrop-blur-md">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-200">
                  <Layers className="h-3.5 w-3.5 text-cyan-300" />
                  Insertion Loss Breakdown
                </div>
                <span className="font-mono text-xs tabular-nums text-slate-400">
                  100% = {calc.totalLossWithMarginDb.toFixed(2)} dB
                </span>
              </div>

              {/* Stacked proportional horizontal bar */}
              <div className="mb-4 flex h-3.5 w-full overflow-hidden rounded-full bg-slate-900 ring-1 ring-white/10">
                {calc.breakdown.map((item) =>
                  item.lossDb > 0 ? (
                    <div
                      key={item.id}
                      className={`h-full transition-all duration-300 ${item.barClass}`}
                      style={{ width: `${Math.max(0.5, item.sharePct)}%` }}
                      title={`${item.label}: ${item.lossDb.toFixed(2)} dB (${item.sharePct.toFixed(1)}%)`}
                    />
                  ) : null
                )}
              </div>

              <div className="divide-y divide-white/5">
                {calc.breakdown.map((item) => (
                  <div key={item.id} className="flex items-center justify-between gap-3 py-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <span className={`h-2.5 w-2.5 shrink-0 rounded-sm ${item.dotClass}`} />
                      <span className="truncate text-slate-300">{item.label}</span>
                    </div>
                    <div className="flex shrink-0 items-center gap-3 font-mono tabular-nums">
                      <span className="w-12 text-right text-[11px] text-slate-500">
                        {item.sharePct.toFixed(1)}%
                      </span>
                      <span className="w-16 text-right font-semibold text-white">
                        {item.lossDb.toFixed(2)} dB
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </section>

            {/* Wavelength Comparison Table */}
            <section className="noc-card rounded-xl border border-white/10 bg-[#0b1120]/85 p-4 backdrop-blur-md">
              <div className="mb-3 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-slate-200">
                  <Radio className="h-3.5 w-3.5 text-emerald-300" />
                  Wavelength Comparison ({selectedFiber.shortLabel} • {distanceKm.toFixed(1)} km)
                </div>
                <span className="text-[11px] text-slate-400">Click row to switch</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full min-w-[480px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-white/10 text-[11px] uppercase tracking-wider text-slate-400">
                      <th className="py-2 pr-3 font-medium">Band</th>
                      <th className="py-2 px-2 text-right font-medium">dB/km</th>
                      <th className="py-2 px-2 text-right font-medium">Fiber Loss</th>
                      <th className="py-2 px-2 text-right font-medium">Total Loss</th>
                      <th className="py-2 px-2 text-right font-medium">Est. Rx</th>
                      <th className="py-2 px-2 text-right font-medium">Max Reach</th>
                      <th className="py-2 pl-2 text-right font-medium">Result</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/5 font-mono tabular-nums">
                    {calc.wavelengthComparison.map((row) => {
                      const active = row.wl === wavelength;
                      return (
                        <tr
                          key={row.wl}
                          onClick={() => handleSelectStandardWavelength(row.wl)}
                          className={`cursor-pointer transition ${
                            active
                              ? 'bg-cyan-500/12 text-white'
                              : 'text-slate-300 hover:bg-white/5'
                          }`}
                        >
                          <td className="py-2.5 pr-3 font-semibold">
                            <span className="inline-flex items-center gap-1.5">
                              {active && <span className="h-1.5 w-1.5 rounded-full bg-cyan-400" />}
                              {row.wl} nm
                            </span>
                          </td>
                          <td className="py-2.5 px-2 text-right text-slate-400">
                            {row.attnPerKm.toFixed(2)}
                          </td>
                          <td className="py-2.5 px-2 text-right">{row.fiberLoss.toFixed(2)} dB</td>
                          <td className="py-2.5 px-2 text-right font-semibold">
                            {row.totalLoss.toFixed(2)} dB
                          </td>
                          <td
                            className={`py-2.5 px-2 text-right font-semibold ${
                              row.pass
                                ? row.rxDbm <= -27
                                  ? 'text-rose-300'
                                  : row.rxDbm <= -24
                                  ? 'text-amber-300'
                                  : 'text-emerald-300'
                                : 'text-rose-400'
                            }`}
                          >
                            {row.rxDbm >= 0 ? '+' : ''}
                            {row.rxDbm.toFixed(2)} dBm
                          </td>
                          <td className="py-2.5 px-2 text-right text-cyan-300">
                            {row.maxKm.toFixed(1)} km
                          </td>
                          <td className="py-2.5 pl-2 text-right">
                            <span
                              className={`inline-block rounded-full border px-2 py-0.5 font-sans text-[10px] font-semibold ${
                                row.pass
                                  ? 'border-emerald-400/40 bg-emerald-500/15 text-emerald-200'
                                  : 'border-rose-400/40 bg-rose-500/15 text-rose-200'
                              }`}
                            >
                              {row.pass ? 'PASS' : 'FAIL'}
                            </span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>

            {/* Formula Reference Footer */}
            <section className="rounded-xl border border-white/10 bg-[#0b1120]/60 px-4 py-3 text-[11px] text-slate-400">
              <div className="flex flex-wrap items-center gap-x-2 gap-y-1">
                <Activity className="h-3.5 w-3.5 shrink-0 text-cyan-400" />
                <span className="font-semibold text-slate-300">Formula:</span>
                <span className="font-mono text-slate-300">
                  Loss = (d × α) + (N_f × L_f) + (N_m × L_m) + (N_c × L_c) + L_split + M_safety
                </span>
                <span className="text-slate-500">•</span>
                <span className="font-mono text-slate-300">Rx = Tx − Loss</span>
              </div>
            </section>
          </div>
        </div>
      </main>
    </div>
  );
};

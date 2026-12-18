import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  Building2,
  Cable,
  Calculator,
  CheckCircle2,
  Compass,
  Database,
  Download,
  FileCode2,
  Layers,
  MapPin,
  Plus,
  Printer,
  QrCode,
  Radio,
  Search,
  Server,
  Share2,
  ShieldCheck,
  Split,
  Trash2,
  TrendingDown,
  Upload,
} from 'lucide-react';
import { DarkFiberCoreLeasingModule } from './DarkFiberCoreLeasingModule';
import { PopColocationRackModule } from './PopColocationRackModule';
import { WholesaleBandwidthModule } from './WholesaleBandwidthModule';
import { UpstreamCapacityPoolModule } from './UpstreamCapacityPoolModule';
import { CorporateDiaTrackerModule } from './CorporateDiaTrackerModule';
import { IpComplianceVaultModule } from './IpComplianceVaultModule';
import type {
  BackboneRoute,
  FieldAsset,
  OltDevice,
  OpticalSplitter,
  PopStation,
  Subscriber,
} from '../types';
import {
  buildNetworkGeoJson,
  buildNetworkKml,
  DEFAULT_FTTH_BOM_RATES,
  downloadTextFile,
  evaluateFtthFeasibility,
  type FtthBomRates,
  type ImportedGeoFeature,
  parseImportedGeoFile,
  TIA_598_COLORS,
} from '../utils/fttxGeoExport';
import { DHAKA_DEFAULT_CENTER, getSplitterPortStats, isValidLatLng } from '../utils/geo';

export type FttxSuiteTab =
  | 'cascade'
  | 'cores'
  | 'drift'
  | 'feasibility'
  | 'qr'
  | 'kml'
  | 'dark-fiber'
  | 'colocation'
  | 'wholesale-bandwidth'
  | 'capacity-pool'
  | 'corporate-dia'
  | 'ip-compliance';

interface FttxEngineeringSuiteProps {
  olts: OltDevice[];
  splitters: OpticalSplitter[];
  subscribers: Subscriber[];
  fieldAssets?: FieldAsset[];
  backboneRoutes?: BackboneRoute[];
  popStations?: PopStation[];
  initialTab?: FttxSuiteTab;
  importedGeoFeatures: ImportedGeoFeature[];
  onImportGeoFeatures: (features: ImportedGeoFeature[]) => void;
  onClearImportedGeoFeatures: () => void;
  feasibilityPin: { lat: number; lng: number } | null;
  onFeasibilityPinChange: (pin: { lat: number; lng: number } | null) => void;
  onLocateOnMap?: (sub: Subscriber) => void;
  onJumpToGisMap?: () => void;
  onNotify?: (msg: string) => void;
}

// --- 1. CASCADED & UNBALANCED TAP SPLITTER TYPES & LOSS TABLES ---
type TapSplitRatio =
  | '5/95'
  | '10/90'
  | '15/85'
  | '20/80'
  | '25/75'
  | '30/70'
  | '40/60'
  | '50/50'
  | '1:2'
  | '1:4'
  | '1:8'
  | '1:16'
  | '1:32';

type SecondaryPlc = 'None' | '1:2' | '1:4' | '1:8' | '1:16';

interface CascadeHop {
  id: string;
  boxLabel: string;
  spanFromPrevMeters: number;
  primaryRatio: TapSplitRatio;
  secondaryPlc: SecondaryPlc;
  avgDropMeters: number;
}

const TAP_RATIO_LOSS_MAP: Record<
  TapSplitRatio,
  { tapLossDb: number; passLossDb: number | null; kind: 'FBT Tap' | 'Balanced PLC' }
> = {
  '5/95': { tapLossDb: 13.7, passLossDb: 0.45, kind: 'FBT Tap' },
  '10/90': { tapLossDb: 10.6, passLossDb: 0.72, kind: 'FBT Tap' },
  '15/85': { tapLossDb: 8.7, passLossDb: 0.98, kind: 'FBT Tap' },
  '20/80': { tapLossDb: 7.4, passLossDb: 1.25, kind: 'FBT Tap' },
  '25/75': { tapLossDb: 6.4, passLossDb: 1.55, kind: 'FBT Tap' },
  '30/70': { tapLossDb: 5.6, passLossDb: 1.88, kind: 'FBT Tap' },
  '40/60': { tapLossDb: 4.4, passLossDb: 2.55, kind: 'FBT Tap' },
  '50/50': { tapLossDb: 3.4, passLossDb: 3.4, kind: 'FBT Tap' },
  '1:2': { tapLossDb: 3.8, passLossDb: 3.8, kind: 'Balanced PLC' },
  '1:4': { tapLossDb: 7.3, passLossDb: 7.3, kind: 'Balanced PLC' },
  '1:8': { tapLossDb: 10.5, passLossDb: null, kind: 'Balanced PLC' },
  '1:16': { tapLossDb: 13.8, passLossDb: null, kind: 'Balanced PLC' },
  '1:32': { tapLossDb: 17.1, passLossDb: null, kind: 'Balanced PLC' },
};

const SECONDARY_PLC_LOSS: Record<SecondaryPlc, number> = {
  None: 0,
  '1:2': 3.8,
  '1:4': 7.3,
  '1:8': 10.5,
  '1:16': 13.8,
};

// --- 2. TIA-598 CORE STATUS ---
type CoreStatus = 'Active' | 'Free' | 'Faulty' | 'Leased';

interface CoreRecord {
  coreNumber: number;
  tubeIndex: number;
  coreInTube: number;
  status: CoreStatus;
  circuitLabel: string;
  destination: string;
}

// --- 3. 30-DAY DRIFT COMPUTATION ---
interface OnuDriftRow {
  sub: Subscriber;
  baseline30dDbm: number;
  currentDbm: number;
  driftDb: number;
  sparkline: number[];
  severity: 'Critical / LOS' | 'Pre-Failure Drift' | 'Watch' | 'Stable';
  likelyCause: string;
}

function deterministicHash(str: string): number {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h);
}

export const FttxEngineeringSuite: React.FC<FttxEngineeringSuiteProps> = ({
  olts,
  splitters,
  subscribers,
  fieldAssets = [],
  backboneRoutes = [],
  popStations = [],
  initialTab = 'cascade',
  importedGeoFeatures,
  onImportGeoFeatures,
  onClearImportedGeoFeatures,
  feasibilityPin,
  onFeasibilityPinChange,
  onLocateOnMap,
  onJumpToGisMap,
  onNotify,
}) => {
  const [activeTab, setActiveTab] = useState<FttxSuiteTab>(initialTab);

  // Sync if user pinned a feasibility point on the GIS map and switched here
  useEffect(() => {
    setActiveTab(initialTab);
  }, [initialTab]);

  // =========================================================================
  // TAB 1 STATE: CASCADED & UNBALANCED TAP SPLITTER PLANNER
  // =========================================================================
  const [cascadeOltTxDbm, setCascadeOltTxDbm] = useState<number>(5.0);
  const [cascadeTrunkKm, setCascadeTrunkKm] = useState<number>(1.2);
  const [cascadeHops, setCascadeHops] = useState<CascadeHop[]>([
    {
      id: 'hop-1',
      boxLabel: 'TJ-01 Road Entry',
      spanFromPrevMeters: 0,
      primaryRatio: '10/90',
      secondaryPlc: '1:8',
      avgDropMeters: 95,
    },
    {
      id: 'hop-2',
      boxLabel: 'TJ-02 Mid Market',
      spanFromPrevMeters: 350,
      primaryRatio: '20/80',
      secondaryPlc: '1:8',
      avgDropMeters: 110,
    },
    {
      id: 'hop-3',
      boxLabel: 'TJ-03 South Lane',
      spanFromPrevMeters: 420,
      primaryRatio: '30/70',
      secondaryPlc: '1:8',
      avgDropMeters: 120,
    },
    {
      id: 'hop-4',
      boxLabel: 'TJ-04 Tail End',
      spanFromPrevMeters: 380,
      primaryRatio: '1:8',
      secondaryPlc: 'None',
      avgDropMeters: 140,
    },
  ]);

  const cascadeComputation = useMemo(() => {
    // OLT Tx minus ODF connector (0.25 dB) + Feeder trunk @ 0.35 dB/km + 2 trunk splices (0.16 dB)
    let runningBusDbm = cascadeOltTxDbm - 0.25 - cascadeTrunkKm * 0.35 - 0.16;
    let cumulativeMeters = Math.round(cascadeTrunkKm * 1000);

    return cascadeHops.map((hop, idx) => {
      const spanLossDb = idx === 0 ? 0 : Number(((hop.spanFromPrevMeters / 1000) * 0.35 + 0.08).toFixed(2));
      if (idx > 0) {
        runningBusDbm -= spanLossDb;
        cumulativeMeters += hop.spanFromPrevMeters;
      }
      const inputPowerDbm = Number(runningBusDbm.toFixed(2));
      const spec = TAP_RATIO_LOSS_MAP[hop.primaryRatio];
      const secondaryLoss = SECONDARY_PLC_LOSS[hop.secondaryPlc];
      const dropCableLoss = Number(((hop.avgDropMeters / 1000) * 0.4).toFixed(2));
      // 2 SC/APC connectors (box + ONU rosette) + 1 splice = 0.78 dB
      const terminationLoss = 0.78;
      const onuRxDbm = Number(
        (inputPowerDbm - spec.tapLossDb - secondaryLoss - dropCableLoss - terminationLoss).toFixed(2)
      );
      const marginDb = Number((onuRxDbm - -28.0).toFixed(2));
      const passPowerDbm =
        spec.passLossDb !== null ? Number((inputPowerDbm - spec.passLossDb - 0.08).toFixed(2)) : null;

      if (passPowerDbm !== null) {
        runningBusDbm = passPowerDbm;
      }

      const health: 'Optimal' | 'Marginal' | 'LOS Risk' =
        onuRxDbm <= -27.0 ? 'LOS Risk' : onuRxDbm <= -24.5 ? 'Marginal' : 'Optimal';

      return {
        hop,
        index: idx + 1,
        cumulativeMeters,
        inputPowerDbm,
        tapLossDb: spec.tapLossDb,
        secondaryLoss,
        passPowerDbm,
        onuRxDbm,
        marginDb,
        health,
      };
    });
  }, [cascadeOltTxDbm, cascadeTrunkKm, cascadeHops]);

  const applyCascadePreset = (preset: 'tap-road' | 'balanced-2stage' | 'rural-long') => {
    if (preset === 'tap-road') {
      setCascadeOltTxDbm(5.0);
      setCascadeTrunkKm(1.2);
      setCascadeHops([
        { id: 'h1', boxLabel: 'TJ-01 Road Entry', spanFromPrevMeters: 0, primaryRatio: '10/90', secondaryPlc: '1:8', avgDropMeters: 95 },
        { id: 'h2', boxLabel: 'TJ-02 Mid Market', spanFromPrevMeters: 350, primaryRatio: '20/80', secondaryPlc: '1:8', avgDropMeters: 110 },
        { id: 'h3', boxLabel: 'TJ-03 South Lane', spanFromPrevMeters: 420, primaryRatio: '30/70', secondaryPlc: '1:8', avgDropMeters: 120 },
        { id: 'h4', boxLabel: 'TJ-04 Tail End', spanFromPrevMeters: 380, primaryRatio: '1:8', secondaryPlc: 'None', avgDropMeters: 140 },
      ]);
    } else if (preset === 'balanced-2stage') {
      setCascadeOltTxDbm(5.5);
      setCascadeTrunkKm(1.8);
      setCascadeHops([
        { id: 'b1', boxLabel: 'Primary Cabinet 1:4', spanFromPrevMeters: 0, primaryRatio: '1:4', secondaryPlc: '1:16', avgDropMeters: 125 },
        { id: 'b2', boxLabel: 'Sub-Cabinet Branch', spanFromPrevMeters: 450, primaryRatio: '1:16', secondaryPlc: 'None', avgDropMeters: 150 },
      ]);
    } else {
      setCascadeOltTxDbm(6.5);
      setCascadeTrunkKm(4.5);
      setCascadeHops([
        { id: 'r1', boxLabel: 'Union Bazaar Box-1', spanFromPrevMeters: 0, primaryRatio: '5/95', secondaryPlc: '1:4', avgDropMeters: 180 },
        { id: 'r2', boxLabel: 'Bridge Mor Box-2', spanFromPrevMeters: 1200, primaryRatio: '10/90', secondaryPlc: '1:8', avgDropMeters: 160 },
        { id: 'r3', boxLabel: 'School Road Box-3', spanFromPrevMeters: 1400, primaryRatio: '20/80', secondaryPlc: '1:8', avgDropMeters: 150 },
        { id: 'r4', boxLabel: 'Terminal Village Box-4', spanFromPrevMeters: 1100, primaryRatio: '1:8', secondaryPlc: 'None', avgDropMeters: 210 },
      ]);
    }
  };

  // =========================================================================
  // TAB 2 STATE: TIA-598 FIBER CORE & BUFFER TUBE MATRIX
  // =========================================================================
  const routeChoices = useMemo(() => {
    const list: Array<{ id: string; label: string }> = [];
    olts.forEach((o, i) => {
      const pop = popStations[i]?.name || o.location;
      list.push({ id: `olt-${o.id}`, label: `${o.name} → ${pop} Distribution Trunk` });
    });
    backboneRoutes.forEach((r) => {
      list.push({ id: `bb-${r.id}`, label: `Backbone: ${r.name}` });
    });
    if (list.length === 0) {
      list.push({ id: 'default-trunk', label: 'Core POP-01 → Dhanmondi TJ-01 Trunk' });
    }
    return list;
  }, [olts, popStations, backboneRoutes]);

  const [selectedCoreRouteId, setSelectedCoreRouteId] = useState<string>(routeChoices[0]?.id || 'default-trunk');
  const [coreCapacity, setCoreCapacity] = useState<12 | 24 | 48 | 96>(24);
  const [coreOverrides, setCoreOverrides] = useState<Record<string, Partial<CoreRecord>>>({});
  const [selectedCoreNumber, setSelectedCoreNumber] = useState<number>(1);
  const [highlightedFreeCore, setHighlightedFreeCore] = useState<number | null>(null);

  const coreMatrix = useMemo<CoreRecord[]>(() => {
    const records: CoreRecord[] = [];
    const routeSeed = deterministicHash(selectedCoreRouteId);
    for (let i = 1; i <= coreCapacity; i++) {
      const tubeIndex = Math.floor((i - 1) / 12) + 1;
      const coreInTube = ((i - 1) % 12) + 1;
      const key = `${selectedCoreRouteId}:${i}`;
      const override = coreOverrides[key];

      const linkedSplitter = splitters[(i - 1) % Math.max(1, splitters.length)];
      let defaultStatus: CoreStatus = 'Free';
      let defaultCircuit = 'Dark / Spare Core';
      let defaultDest = `TJ-Box #${tubeIndex}`;

      if (i <= Math.min(splitters.length + 3, Math.floor(coreCapacity * 0.55))) {
        defaultStatus = 'Active';
        defaultCircuit = linkedSplitter
          ? `PON → ${linkedSplitter.code} (${linkedSplitter.ratio})`
          : `GPON Feeder PON-0/${i}`;
        defaultDest = linkedSplitter?.locationAddress || `Splitter Zone ${tubeIndex}`;
      } else if ((i + routeSeed) % 11 === 0) {
        defaultStatus = 'Leased';
        defaultCircuit = `Dark Fiber Lease #DF-${100 + i}`;
        defaultDest = 'Corporate B2B Pop';
      } else if ((i + routeSeed) % 17 === 0) {
        defaultStatus = 'Faulty';
        defaultCircuit = 'High Loss (>2.4 dB) — Re-Splice';
        defaultDest = `TJ-Box #${tubeIndex} Tray ${coreInTube}`;
      }

      records.push({
        coreNumber: i,
        tubeIndex,
        coreInTube,
        status: override?.status ?? defaultStatus,
        circuitLabel: override?.circuitLabel ?? defaultCircuit,
        destination: override?.destination ?? defaultDest,
      });
    }
    return records;
  }, [coreCapacity, selectedCoreRouteId, coreOverrides, splitters]);

  const activeCoreRecord =
    coreMatrix.find((c) => c.coreNumber === selectedCoreNumber) || coreMatrix[0];

  const updateCoreField = (coreNum: number, patch: Partial<CoreRecord>) => {
    const key = `${selectedCoreRouteId}:${coreNum}`;
    setCoreOverrides((prev) => ({
      ...prev,
      [key]: { ...prev[key], ...patch },
    }));
  };

  const coreStats = useMemo(() => {
    let active = 0;
    let free = 0;
    let leased = 0;
    let faulty = 0;
    coreMatrix.forEach((c) => {
      if (c.status === 'Active') active++;
      else if (c.status === 'Free') free++;
      else if (c.status === 'Leased') leased++;
      else faulty++;
    });
    return { active, free, leased, faulty };
  }, [coreMatrix]);

  const handleFindNextFreeCore = () => {
    const nextFree = coreMatrix.find((c) => c.status === 'Free');
    if (nextFree) {
      setSelectedCoreNumber(nextFree.coreNumber);
      setHighlightedFreeCore(nextFree.coreNumber);
      const tubeColor = TIA_598_COLORS[(nextFree.tubeIndex - 1) % 12].name;
      const coreColor = TIA_598_COLORS[(nextFree.coreInTube - 1) % 12].name;
      onNotify?.(`Next Free Core: Core #${nextFree.coreNumber} (Tube ${nextFree.tubeIndex} ${tubeColor} / ${coreColor})`);
    } else {
      setHighlightedFreeCore(null);
      onNotify?.('No spare free cores left on this trunk — upgrade cable capacity or re-assign.');
    }
  };

  const handleExportSpliceSheetCsv = () => {
    const header = 'Core#,Tube#,TubeColor,CoreColor,Status,Circuit/Assignment,Destination\n';
    const rows = coreMatrix
      .map((c) => {
        const tCol = TIA_598_COLORS[(c.tubeIndex - 1) % 12].name;
        const cCol = TIA_598_COLORS[(c.coreInTube - 1) % 12].name;
        return [
          c.coreNumber,
          c.tubeIndex,
          tCol,
          cCol,
          c.status,
          `"${c.circuitLabel.replace(/"/g, '""')}"`,
          `"${c.destination.replace(/"/g, '""')}"`,
        ].join(',');
      })
      .join('\n');
    downloadTextFile(`TIA598_SpliceSheet_${coreCapacity}Core.csv`, header + rows, 'text/csv;charset=utf-8;');
    onNotify?.(`Exported ${coreCapacity}-Core TIA-598 Splice Sheet CSV.`);
  };

  // =========================================================================
  // TAB 3 STATE: 30-DAY OPTICAL RX DRIFT & PON SATURATION MONITOR
  // =========================================================================
  const [driftFilter, setDriftFilter] = useState<'all' | 'drift' | 'critical' | 'stable'>('all');
  const [driftSearch, setDriftSearch] = useState('');

  const driftRows = useMemo<OnuDriftRow[]>(() => {
    return subscribers
      .map((sub) => {
        const h = deterministicHash(sub.id + sub.userId);
        const currentDbm = Number((sub.onuRxDbm ?? -21.0).toFixed(2));
        // Realistic 30-day attenuation drift model correlated with optical health
        let driftMagnitude = 0.2 + (h % 9) * 0.1; // 0.2 - 1.0 dB normal aging
        if (sub.opticalHealth === 'LOS / Critical' || currentDbm <= -28.0) {
          driftMagnitude = 4.5 + (h % 35) * 0.1;
        } else if (sub.opticalHealth === 'Weak Signal' || currentDbm <= -24.5) {
          driftMagnitude = 2.4 + (h % 26) * 0.1;
        } else if (h % 5 === 0) {
          // Catch proactive pre-failure drift even on currently-online ONUs!
          driftMagnitude = 2.1 + (h % 14) * 0.1;
        }

        const baseline30dDbm = Number(Math.min(-14.5, currentDbm + driftMagnitude).toFixed(2));
        const driftDb = Number((currentDbm - baseline30dDbm).toFixed(2)); // negative means signal worsened

        // 7-point 30-day sparkline
        const sparkline: number[] = [];
        for (let step = 0; step < 7; step++) {
          const t = step / 6;
          const curve = Math.pow(t, 1.45);
          const jitter = ((h + step * 17) % 5 - 2) * 0.08;
          sparkline.push(Number((baseline30dDbm + driftDb * curve + jitter).toFixed(2)));
        }
        sparkline[6] = currentDbm;

        let severity: OnuDriftRow['severity'] = 'Stable';
        let likelyCause = 'Healthy Link — Within ±1.0 dB Variance';
        if (sub.opticalHealth === 'LOS / Critical' || currentDbm <= -28.0) {
          severity = 'Critical / LOS';
          likelyCause = 'Fiber Cut / Severe Drop Break — Dispatch Splicer';
        } else if (driftDb <= -2.2) {
          severity = 'Pre-Failure Drift';
          likelyCause =
            h % 3 === 0
              ? 'TJ-Box Water Ingress / Moisture Attenuation'
              : h % 3 === 1
                ? 'Drop Cable Macro-Bend / Pole Tension Slip'
                : 'Contaminated SC/APC Rosette Ferrule';
        } else if (driftDb <= -1.2 || currentDbm <= -24.5) {
          severity = 'Watch';
          likelyCause = 'Gradual Connector Oxidation — Schedule Cleaning';
        }

        return {
          sub,
          baseline30dDbm,
          currentDbm,
          driftDb,
          sparkline,
          severity,
          likelyCause,
        };
      })
      .sort((a, b) => a.driftDb - b.driftDb);
  }, [subscribers]);

  const filteredDriftRows = useMemo(() => {
    const q = driftSearch.trim().toLowerCase();
    return driftRows.filter((row) => {
      if (driftFilter === 'drift' && row.severity !== 'Pre-Failure Drift') return false;
      if (driftFilter === 'critical' && row.severity !== 'Critical / LOS') return false;
      if (driftFilter === 'stable' && row.severity !== 'Stable') return false;
      if (!q) return true;
      return (
        row.sub.userId.toLowerCase().includes(q) ||
        row.sub.fullName.toLowerCase().includes(q) ||
        row.sub.ponPort.toLowerCase().includes(q) ||
        row.likelyCause.toLowerCase().includes(q)
      );
    });
  }, [driftRows, driftFilter, driftSearch]);

  const ponSaturationRows = useMemo(() => {
    const map = new Map<
      string,
      { oltName: string; ponPort: string; totalOnus: number; weakCount: number; maxCap: number }
    >();
    const oltById = new Map(olts.map((o) => [o.id, o]));
    subscribers.forEach((s) => {
      const olt = oltById.get(s.oltId);
      const oltName = olt?.name || 'GPON OLT-01';
      const key = `${oltName}::${s.ponPort}`;
      const existing = map.get(key) || {
        oltName,
        ponPort: s.ponPort || 'PON 0/1',
        totalOnus: 0,
        weakCount: 0,
        maxCap: 64,
      };
      existing.totalOnus += 1;
      if (s.opticalHealth !== 'Optimal') existing.weakCount += 1;
      map.set(key, existing);
    });
    return Array.from(map.values())
      .map((item) => {
        // Scale display utilization realistically for small demo datasets while showing exact live count
        const pct = Math.min(100, Math.round((item.totalOnus / item.maxCap) * 100));
        return { ...item, pct };
      })
      .sort((a, b) => b.totalOnus - a.totalOnus);
  }, [subscribers, olts]);

  // =========================================================================
  // TAB 4 STATE: FTTH FEASIBILITY & INSTALLATION BOM COST ESTIMATOR
  // =========================================================================
  const defaultPin = useMemo(() => {
    if (feasibilityPin) return feasibilityPin;
    const firstSp = splitters.find((s) => isValidLatLng(s.latitude, s.longitude));
    return firstSp
      ? { lat: Number((firstSp.latitude + 0.0012).toFixed(6)), lng: Number((firstSp.longitude + 0.0011).toFixed(6)) }
      : { lat: Number((DHAKA_DEFAULT_CENTER.lat + 0.0014).toFixed(6)), lng: Number((DHAKA_DEFAULT_CENTER.lng + 0.0012).toFixed(6)) };
  }, [feasibilityPin, splitters]);

  const [targetLatInput, setTargetLatInput] = useState<string>(String(defaultPin.lat));
  const [targetLngInput, setTargetLngInput] = useState<string>(String(defaultPin.lng));
  const [bomRates, setBomRates] = useState<FtthBomRates>(DEFAULT_FTTH_BOM_RATES);

  useEffect(() => {
    if (feasibilityPin) {
      setTargetLatInput(String(feasibilityPin.lat));
      setTargetLngInput(String(feasibilityPin.lng));
    }
  }, [feasibilityPin]);

  const feasibilityResult = useMemo(() => {
    const lat = Number(targetLatInput);
    const lng = Number(targetLngInput);
    const safeLat = isValidLatLng(lat, lng) ? lat : defaultPin.lat;
    const safeLng = isValidLatLng(lat, lng) ? lng : defaultPin.lng;
    return evaluateFtthFeasibility(safeLat, safeLng, splitters, subscribers, olts, bomRates);
  }, [targetLatInput, targetLngInput, defaultPin, splitters, subscribers, olts, bomRates]);

  const handleExportBomCsv = () => {
    if (!feasibilityResult.bestCandidate || !feasibilityResult.bom) return;
    const b = feasibilityResult.bom;
    const c = feasibilityResult.bestCandidate;
    const lines = [
      'Item,Quantity/Spec,Unit Rate (BDT),Line Total (BDT)',
      `"Nearest Splitter: ${c.splitter.code} (${c.splitter.ratio})","${c.freePorts}/${c.totalPorts} Free Ports",0,0`,
      `"Predicted ONU Rx Power","${c.predictedRxDbm.toFixed(2)} dBm (${c.verdict})",0,0`,
      `"2-Core G.657.A1 FTTH Drop Cable","${b.dropMeters} meters",${bomRates.dropCablePerMeterBdt},${b.dropCableCostBdt}`,
      `"SC/APC Fast Connectors","${b.fastConnectorCount} pcs",${bomRates.fastConnectorEachBdt},${b.fastConnectorCostBdt}`,
      `"S-Hook / Pole Tension Clamps","${b.clampCount} pcs",${bomRates.sHookClampEachBdt},${b.clampCostBdt}`,
      `"Heat-Shrink Fusion Splice Sleeves","${b.spliceSleeveCount} pcs",${bomRates.spliceSleeveEachBdt},${b.spliceSleeveCostBdt}`,
      `"GPON / XPON ONU Unit","1 unit",${bomRates.onuUnitBdt},${b.onuCostBdt}`,
      `"Field Technician Installation Labor","1 job",${bomRates.installLaborBdt},${b.installLaborBdt}`,
      `"TOTAL ESTIMATED INSTALLATION BOM","","",${b.totalBdt}`,
    ];
    downloadTextFile(`FTTH_Feasibility_BOM_${c.splitter.code}.csv`, lines.join('\n'), 'text/csv;charset=utf-8;');
    onNotify?.(`Exported FTTH Feasibility BOM CSV (৳${b.totalBdt.toLocaleString()}).`);
  };

  // =========================================================================
  // TAB 5 STATE: TJ-BOX & SPLITTER WATERPROOF QR LABEL GENERATOR
  // =========================================================================
  const qrAssetItems = useMemo(() => {
    const items: Array<{
      id: string;
      kind: 'Optical Splitter' | 'TJ Box / Field Asset';
      code: string;
      title: string;
      area: string;
      lat: number;
      lng: number;
      capacitySummary: string;
      freePorts: number;
      connectedSubs: Subscriber[];
      qrPayload: string;
    }> = [];

    splitters.forEach((sp, idx) => {
      const stats = getSplitterPortStats(sp, subscribers);
      const linked = subscribers
        .filter((s) => s.splitterId === sp.id)
        .sort((a, b) => a.splitterPort - b.splitterPort);
      const lat = isValidLatLng(sp.latitude, sp.longitude)
        ? sp.latitude
        : DHAKA_DEFAULT_CENTER.lat + idx * 0.004;
      const lng = isValidLatLng(sp.latitude, sp.longitude)
        ? sp.longitude
        : DHAKA_DEFAULT_CENTER.lng + idx * 0.004;
      const payload = [
        `FIBERCORE-FTTX|SPLITTER|${sp.code}`,
        `AREA:${sp.locationAddress}|RATIO:${sp.ratio}|TRUNK:${sp.trunkDistanceKm}km`,
        `PORTS:${stats.used}/${stats.total} (FREE:${stats.free})`,
        `GPS:${lat.toFixed(6)},${lng.toFixed(6)}`,
        `SUBS:${linked.slice(0, 8).map((s) => `P${s.splitterPort}:${s.userId}(${s.onuRxDbm}dBm)`).join(',') || 'NONE'}`,
      ].join('\n');

      items.push({
        id: `sp-${sp.id}`,
        kind: 'Optical Splitter',
        code: sp.code,
        title: `${sp.code} (${sp.ratio})`,
        area: sp.locationAddress,
        lat,
        lng,
        capacitySummary: `${stats.used}/${stats.total} Used · ${stats.free} Free`,
        freePorts: stats.free,
        connectedSubs: linked,
        qrPayload: payload,
      });
    });

    fieldAssets.forEach((asset) => {
      const payload = [
        `FIBERCORE-FTTX|${asset.kind.toUpperCase()}|${asset.code}`,
        `NAME:${asset.name}|CORES:${asset.coreCount}C|STATUS:${asset.status}`,
        `GPS:${asset.latitude.toFixed(6)},${asset.longitude.toFixed(6)}`,
      ].join('\n');
      items.push({
        id: `fa-${asset.id}`,
        kind: 'TJ Box / Field Asset',
        code: asset.code,
        title: `${asset.code} — ${asset.name}`,
        area: asset.address || asset.kind,
        lat: asset.latitude,
        lng: asset.longitude,
        capacitySummary: `${asset.coreCount}-Core · ${asset.status}`,
        freePorts: Math.max(0, asset.coreCount - asset.usedCores),
        connectedSubs: [],
        qrPayload: payload,
      });
    });

    return items;
  }, [splitters, fieldAssets, subscribers]);

  const [qrSearch, setQrSearch] = useState('');
  const [selectedQrId, setSelectedQrId] = useState<string>(qrAssetItems[0]?.id || '');
  const [qrDataUrlMap, setQrDataUrlMap] = useState<Record<string, string>>({});
  const [showPrintSheet, setShowPrintSheet] = useState(false);

  const filteredQrItems = useMemo(() => {
    const q = qrSearch.trim().toLowerCase();
    if (!q) return qrAssetItems;
    return qrAssetItems.filter(
      (i) =>
        i.code.toLowerCase().includes(q) ||
        i.title.toLowerCase().includes(q) ||
        i.area.toLowerCase().includes(q)
    );
  }, [qrAssetItems, qrSearch]);

  const activeQrItem =
    qrAssetItems.find((i) => i.id === selectedQrId) || filteredQrItems[0] || null;

  useEffect(() => {
    if (activeTab !== 'qr') return;
    let cancelled = false;
    import('qrcode')
      .then(async (QRCode) => {
        const targets = showPrintSheet ? filteredQrItems.slice(0, 12) : activeQrItem ? [activeQrItem] : [];
        const updates: Record<string, string> = {};
        for (const item of targets) {
          if (qrDataUrlMap[item.id]) continue;
          try {
            updates[item.id] = await QRCode.toDataURL(item.qrPayload, {
              width: 220,
              margin: 2,
              color: { dark: '#0f172a', light: '#ffffff' },
            });
          } catch {
            // ignore individual encoding errors
          }
        }
        if (!cancelled && Object.keys(updates).length > 0) {
          setQrDataUrlMap((prev) => ({ ...prev, ...updates }));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [activeTab, activeQrItem, filteredQrItems, showPrintSheet, qrDataUrlMap]);

  const handleDownloadQrPng = () => {
    if (!activeQrItem) return;
    const url = qrDataUrlMap[activeQrItem.id];
    if (!url) return;
    const a = document.createElement('a');
    a.href = url;
    a.download = `FTTx_QR_${activeQrItem.code}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    onNotify?.(`Downloaded waterproof QR tag PNG for ${activeQrItem.code}.`);
  };

  // =========================================================================
  // TAB 6 STATE: GOOGLE EARTH KML / GEOJSON IMPORT & EXPORT
  // =========================================================================
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [kmlStatusMsg, setKmlStatusMsg] = useState<string>('');

  const handleExportKml = () => {
    const kml = buildNetworkKml({ olts, splitters, subscribers, fieldAssets, backboneRoutes });
    downloadTextFile('FiberCore_FTTx_Network.kml', kml, 'application/vnd.google-earth.kml+xml');
    onNotify?.(`Exported Google Earth KML (${olts.length} OLTs, ${splitters.length} Splitters, ${subscribers.length} Drop Spans).`);
  };

  const handleExportGeoJson = () => {
    const geojson = buildNetworkGeoJson({ olts, splitters, subscribers, fieldAssets, backboneRoutes });
    downloadTextFile('FiberCore_FTTx_Network.geojson', geojson, 'application/geo+json');
    onNotify?.('Exported RFC 7946 GeoJSON fiber inventory for QGIS / GIS tools.');
  };

  const handleGeoFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseImportedGeoFile(file.name, text);
      if (parsed.length === 0) {
        setKmlStatusMsg(`No valid Point or LineString coordinates found inside "${file.name}".`);
        return;
      }
      onImportGeoFeatures(parsed);
      setKmlStatusMsg(`Imported ${parsed.length} survey feature(s) from "${file.name}" and projected onto the GIS Fiber Map.`);
      onNotify?.(`Imported ${parsed.length} KML/GeoJSON features onto GIS Fiber Map.`);
    } catch (err) {
      setKmlStatusMsg(
        `Failed to parse "${file.name}": ${err instanceof Error ? err.message : 'Invalid XML/JSON syntax.'}`
      );
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleLoadSampleSurveyKml = () => {
    const baseSp = splitters.find((s) => isValidLatLng(s.latitude, s.longitude));
    const lat0 = baseSp?.latitude ?? DHAKA_DEFAULT_CENTER.lat;
    const lng0 = baseSp?.longitude ?? DHAKA_DEFAULT_CENTER.lng;
    const sampleKml = `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>Field Survey Extension Route</name>
    <Placemark>
      <name>Proposed 24-Core Feeder Extension</name>
      <description>Surveyed pole route along Main Link Road (24-Core G.652D)</description>
      <LineString>
        <coordinates>
          ${lng0},${lat0},0
          ${(lng0 + 0.0032).toFixed(6)},${(lat0 + 0.0018).toFixed(6)},0
          ${(lng0 + 0.0068).toFixed(6)},${(lat0 + 0.0029).toFixed(6)},0
          ${(lng0 + 0.0095).toFixed(6)},${(lat0 + 0.0011).toFixed(6)},0
        </coordinates>
      </LineString>
    </Placemark>
    <Placemark>
      <name>Proposed TJ-EXT-01 Pole Box</name>
      <description>1:8 PLC Splitter Expansion Candidate</description>
      <Point><coordinates>${(lng0 + 0.0032).toFixed(6)},${(lat0 + 0.0018).toFixed(6)},0</coordinates></Point>
    </Placemark>
    <Placemark>
      <name>Proposed TJ-EXT-02 Market Junction</name>
      <description>20/80 FBT Tap Splitter Location</description>
      <Point><coordinates>${(lng0 + 0.0068).toFixed(6)},${(lat0 + 0.0029).toFixed(6)},0</coordinates></Point>
    </Placemark>
  </Document>
</kml>`;
    const parsed = parseImportedGeoFile('Dhaka_Expansion_Survey.kml', sampleKml);
    onImportGeoFeatures(parsed);
    setKmlStatusMsg(`Loaded ${parsed.length} sample field survey features — now overlaid on the GIS Fiber Map.`);
    onNotify?.('Sample KML survey route overlaid onto the live GIS Fiber Map.');
  };

  const tabs: Array<{ id: FttxSuiteTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'cascade', label: 'Cascaded & Tap Splitters', icon: Split },
    { id: 'cores', label: 'TIA-598 Fiber Cores', icon: Cable },
    { id: 'drift', label: '30-Day Rx Drift & PON', icon: TrendingDown },
    { id: 'feasibility', label: 'Feasibility & BOM', icon: Calculator },
    { id: 'qr', label: 'TJ/Splitter QR Labels', icon: QrCode },
    { id: 'kml', label: 'KML / GeoJSON Sync', icon: FileCode2 },
    { id: 'dark-fiber', label: 'Dark Fiber Leasing', icon: Cable },
    { id: 'colocation', label: 'PoP Colocation 42U', icon: Server },
    { id: 'wholesale-bandwidth', label: 'Wholesale Sub-ISP', icon: Share2 },
    { id: 'capacity-pool', label: 'IIG & Cache Pool', icon: Database },
    { id: 'corporate-dia', label: 'Corporate DIA', icon: Building2 },
    { id: 'ip-compliance', label: 'IP & BTRC Vault', icon: ShieldCheck },
  ];

  const driftPreFailCount = driftRows.filter((r) => r.severity === 'Pre-Failure Drift').length;
  const driftCritCount = driftRows.filter((r) => r.severity === 'Critical / LOS').length;

  return (
    <div className="space-y-5">
      {/* Header & Single-Row Segmented Navigation */}
      <div className="neu-obsidian-frame rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-100">
              FTTx Services, Optical Planning &amp; Infrastructure Leasing Suite
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Cascaded FBT tap budgets · TIA-598 core tracking · Dark Fiber leasing · PoP 42U colocation · Rx drift · BOM feasibility · QR tags · KML sync
            </p>
          </div>
          {onJumpToGisMap && (
            <button
              type="button"
              onClick={onJumpToGisMap}
              className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:text-white whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Compass className="h-3.5 w-3.5 text-cyan-400" />
              <span>Open Live GIS Map</span>
            </button>
          )}
        </div>

        {/* Interactive Tab Bar */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-3.5">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  active
                    ? 'bg-cyan-600 text-white shadow-sm'
                    : 'bg-[#090f1e] text-slate-300 border border-slate-800 hover:border-cyan-500/40 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: CASCADED & UNBALANCED TAP SPLITTER PLANNER                   */}
      {/* =================================================================== */}
      {activeTab === 'cascade' && (
        <div className="neu-obsidian-frame rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3.5">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-100">
                Multi-Stage Cascaded &amp; Unbalanced FBT Tap Splitter Planner
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Model roadside unbalanced tap ratios (10/90, 20/80, 30/70) and secondary PLC distribution boxes to guarantee every subscriber stays above -25 dBm.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => applyCascadePreset('tap-road')}
                className="glass-sheet-export-btn !text-[11px] text-cyan-300 whitespace-nowrap cursor-pointer"
              >
                Roadside 4-Box Tap
              </button>
              <button
                type="button"
                onClick={() => applyCascadePreset('balanced-2stage')}
                className="glass-sheet-export-btn !text-[11px] text-violet-300 whitespace-nowrap cursor-pointer"
              >
                Balanced 1:4 → 1:16
              </button>
              <button
                type="button"
                onClick={() => applyCascadePreset('rural-long')}
                className="glass-sheet-export-btn !text-[11px] text-emerald-300 whitespace-nowrap cursor-pointer"
              >
                Rural 8km Tap Trunk
              </button>
            </div>
          </div>

          {/* OLT Headend Inputs */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="glass-noc-card rounded-xl p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="cascade-olt-tx" className="font-semibold text-slate-200">
                  OLT SFP+ Launch Power
                </label>
                <span className="font-mono font-bold text-emerald-400 tabular-nums">
                  +{cascadeOltTxDbm.toFixed(1)} dBm
                </span>
              </div>
              <input
                id="cascade-olt-tx"
                type="range"
                min={3.0}
                max={7.5}
                step={0.5}
                value={cascadeOltTxDbm}
                onChange={(e) => setCascadeOltTxDbm(Number(e.target.value))}
                className="w-full accent-emerald-400 cursor-pointer"
              />
              <div className="font-mono text-[10px] text-slate-400">
                Class B+ (+3.5) · Class C+ (+5.0) · Class C++ (+7.0 dBm)
              </div>
            </div>

            <div className="glass-noc-card rounded-xl p-3.5 space-y-1.5">
              <div className="flex items-center justify-between text-xs">
                <label htmlFor="cascade-trunk-km" className="font-semibold text-slate-200">
                  Initial Feeder Trunk (OLT → Box 1)
                </label>
                <span className="font-mono font-bold text-cyan-300 tabular-nums">
                  {cascadeTrunkKm.toFixed(1)} km
                </span>
              </div>
              <input
                id="cascade-trunk-km"
                type="range"
                min={0.2}
                max={12.0}
                step={0.2}
                value={cascadeTrunkKm}
                onChange={(e) => setCascadeTrunkKm(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
              <div className="font-mono text-[10px] text-slate-400">
                G.652D @ 1490nm · -{(cascadeTrunkKm * 0.35).toFixed(2)} dB trunk loss
              </div>
            </div>

            <div className="glass-noc-card rounded-xl p-3.5 flex flex-col justify-between">
              <div className="text-xs font-semibold text-slate-200">Tail-End Worst ONU Rx</div>
              {(() => {
                const worst = cascadeComputation.reduce(
                  (min, row) => (row.onuRxDbm < min ? row.onuRxDbm : min),
                  0
                );
                return (
                  <div
                    className={`font-mono text-2xl font-bold tabular-nums ${
                      worst <= -27
                        ? 'text-rose-400'
                        : worst <= -24.5
                          ? 'text-amber-300'
                          : 'text-emerald-400'
                    }`}
                  >
                    {worst.toFixed(2)} dBm
                  </div>
                );
              })()}
              <div className="font-mono text-[10.5px] text-slate-400">
                {cascadeHops.length} cascade stage(s) · Target &ge; -25.0 dBm
              </div>
            </div>
          </div>

          {/* Interactive SVG Cascaded Optical Bus Schematic */}
          <div className="rounded-xl border border-slate-800 bg-[#070c18] p-4 overflow-x-auto">
            <svg
              viewBox={`0 0 ${Math.max(760, 170 + cascadeComputation.length * 185)} 210`}
              className="w-full min-w-[700px] h-auto select-none"
              role="img"
              aria-label="Cascaded FBT tap and PLC optical splitter schematic"
            >
              {/* OLT Headend Block */}
              <g transform="translate(52, 62)">
                <rect x="-36" y="-22" width="72" height="44" rx="8" fill="#0f172a" stroke="#34d399" strokeWidth="2" />
                <text y="-2" textAnchor="middle" fill="#e2e8f0" fontSize="11" fontWeight="700" fontFamily="monospace">
                  OLT TX
                </text>
                <text y="14" textAnchor="middle" fill="#34d399" fontSize="10.5" fontWeight="700" fontFamily="monospace">
                  +{cascadeOltTxDbm.toFixed(1)} dBm
                </text>
              </g>

              {cascadeComputation.map((stage, i) => {
                const x = 210 + i * 185;
                const prevX = i === 0 ? 88 : 210 + (i - 1) * 185 + 48;
                const strokeCol =
                  stage.health === 'LOS Risk'
                    ? '#fb7185'
                    : stage.health === 'Marginal'
                      ? '#fbbf24'
                      : '#22d3ee';

                return (
                  <g key={stage.hop.id}>
                    {/* Horizontal Feeder/Through Fiber */}
                    <line
                      x1={prevX}
                      y1="62"
                      x2={x - 48}
                      y2="62"
                      stroke="#38bdf8"
                      strokeWidth="3"
                    />
                    <text
                      x={(prevX + (x - 48)) / 2}
                      y="49"
                      textAnchor="middle"
                      fill="#94a3b8"
                      fontSize="9.5"
                      fontFamily="monospace"
                    >
                      {i === 0 ? `${cascadeTrunkKm.toFixed(1)}km` : `+${stage.hop.spanFromPrevMeters}m`}
                    </text>

                    {/* Box Node */}
                    <g transform={`translate(${x}, 62)`}>
                      <rect
                        x="-48"
                        y="-26"
                        width="96"
                        height="52"
                        rx="8"
                        fill="#0f172a"
                        stroke={strokeCol}
                        strokeWidth="2"
                      />
                      <text y="-8" textAnchor="middle" fill="#f1f5f9" fontSize="10" fontWeight="700">
                        {stage.hop.boxLabel.slice(0, 15)}
                      </text>
                      <text y="7" textAnchor="middle" fill="#38bdf8" fontSize="10.5" fontWeight="700" fontFamily="monospace">
                        {stage.hop.primaryRatio}
                        {stage.hop.secondaryPlc !== 'None' ? ` → ${stage.hop.secondaryPlc}` : ''}
                      </text>
                      <text y="20" textAnchor="middle" fill="#94a3b8" fontSize="9" fontFamily="monospace">
                        In: {stage.inputPowerDbm >= 0 ? `+${stage.inputPowerDbm}` : stage.inputPowerDbm} dBm
                      </text>

                      {/* Vertical Tap Drop Leg to ONU */}
                      <line x1="0" y1="26" x2="0" y2="80" stroke={strokeCol} strokeWidth="2.2" strokeDasharray="4 3" />
                      <rect x="-44" y="80" width="88" height="44" rx="7" fill="#080f1f" stroke={strokeCol} strokeWidth="1.6" />
                      <text y="97" textAnchor="middle" fill={strokeCol} fontSize="11.5" fontWeight="700" fontFamily="monospace">
                        {stage.onuRxDbm.toFixed(1)} dBm
                      </text>
                      <text y="113" textAnchor="middle" fill="#cbd5e1" fontSize="9.5" fontFamily="monospace">
                        {stage.health} ({stage.marginDb >= 0 ? `+${stage.marginDb.toFixed(1)}` : stage.marginDb.toFixed(1)}dB)
                      </text>
                    </g>
                  </g>
                );
              })}
            </svg>
          </div>

          {/* Editable Cascade Table */}
          <div className="glass-sheet-frame overflow-x-auto">
            <table className="glass-sheet-table min-w-[820px]">
              <thead>
                <tr>
                  <th>Stage</th>
                  <th>TJ / Splitter Box Name</th>
                  <th>Span From Prev (m)</th>
                  <th>Primary FBT / PLC</th>
                  <th>Secondary PLC</th>
                  <th>Avg Drop (m)</th>
                  <th className="text-right">Bus In (dBm)</th>
                  <th className="text-right">Through Out</th>
                  <th className="text-right">ONU Rx (dBm)</th>
                  <th>Verdict</th>
                  <th className="text-center">Action</th>
                </tr>
              </thead>
              <tbody>
                {cascadeComputation.map((row, idx) => (
                  <tr key={row.hop.id}>
                    <td className="font-mono font-bold text-cyan-300">#{row.index}</td>
                    <td>
                      <input
                        type="text"
                        value={row.hop.boxLabel}
                        onChange={(e) => {
                          const v = e.target.value;
                          setCascadeHops((prev) =>
                            prev.map((h) => (h.id === row.hop.id ? { ...h, boxLabel: v } : h))
                          );
                        }}
                        className="w-full rounded border border-slate-700 bg-[#080f1f] px-2 py-1 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
                      />
                    </td>
                    <td>
                      <input
                        type="number"
                        min={0}
                        max={5000}
                        step={50}
                        disabled={idx === 0}
                        value={row.hop.spanFromPrevMeters}
                        onChange={(e) => {
                          const v = Math.max(0, Number(e.target.value));
                          setCascadeHops((prev) =>
                            prev.map((h) => (h.id === row.hop.id ? { ...h, spanFromPrevMeters: v } : h))
                          );
                        }}
                        className="w-20 rounded border border-slate-700 bg-[#080f1f] px-2 py-1 font-mono text-xs text-slate-100 disabled:opacity-45"
                      />
                    </td>
                    <td>
                      <select
                        value={row.hop.primaryRatio}
                        onChange={(e) => {
                          const v = e.target.value as TapSplitRatio;
                          setCascadeHops((prev) =>
                            prev.map((h) => (h.id === row.hop.id ? { ...h, primaryRatio: v } : h))
                          );
                        }}
                        className="rounded border border-slate-700 bg-[#080f1f] px-2 py-1 font-mono text-xs text-slate-100"
                      >
                        {Object.keys(TAP_RATIO_LOSS_MAP).map((r) => (
                          <option key={r} value={r}>
                            {r} ({TAP_RATIO_LOSS_MAP[r as TapSplitRatio].kind})
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <select
                        value={row.hop.secondaryPlc}
                        onChange={(e) => {
                          const v = e.target.value as SecondaryPlc;
                          setCascadeHops((prev) =>
                            prev.map((h) => (h.id === row.hop.id ? { ...h, secondaryPlc: v } : h))
                          );
                        }}
                        className="rounded border border-slate-700 bg-[#080f1f] px-2 py-1 font-mono text-xs text-slate-100"
                      >
                        {(['None', '1:2', '1:4', '1:8', '1:16'] as SecondaryPlc[]).map((p) => (
                          <option key={p} value={p}>
                            {p}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <input
                        type="number"
                        min={15}
                        max={800}
                        step={10}
                        value={row.hop.avgDropMeters}
                        onChange={(e) => {
                          const v = Math.max(15, Number(e.target.value));
                          setCascadeHops((prev) =>
                            prev.map((h) => (h.id === row.hop.id ? { ...h, avgDropMeters: v } : h))
                          );
                        }}
                        className="w-20 rounded border border-slate-700 bg-[#080f1f] px-2 py-1 font-mono text-xs text-slate-100"
                      />
                    </td>
                    <td className="text-right font-mono tabular-nums text-slate-200">
                      {row.inputPowerDbm >= 0 ? `+${row.inputPowerDbm.toFixed(2)}` : row.inputPowerDbm.toFixed(2)}
                    </td>
                    <td className="text-right font-mono tabular-nums text-sky-300">
                      {row.passPowerDbm !== null
                        ? `${row.passPowerDbm >= 0 ? '+' : ''}${row.passPowerDbm.toFixed(2)}`
                        : 'Terminal'}
                    </td>
                    <td
                      className={`text-right font-mono font-bold tabular-nums ${
                        row.health === 'LOS Risk'
                          ? 'text-rose-400'
                          : row.health === 'Marginal'
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                      }`}
                    >
                      {row.onuRxDbm.toFixed(2)}
                    </td>
                    <td
                      className={`font-semibold text-xs ${
                        row.health === 'LOS Risk'
                          ? 'text-rose-400'
                          : row.health === 'Marginal'
                            ? 'text-amber-300'
                            : 'text-emerald-400'
                      }`}
                    >
                      {row.health}
                    </td>
                    <td className="text-center">
                      <button
                        type="button"
                        disabled={cascadeHops.length <= 1}
                        onClick={() =>
                          setCascadeHops((prev) => prev.filter((h) => h.id !== row.hop.id))
                        }
                        aria-label={`Remove stage ${row.index}`}
                        className="p-1 text-slate-400 hover:text-rose-400 disabled:opacity-30 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="flex justify-end">
            <button
              type="button"
              onClick={() =>
                setCascadeHops((prev) => [
                  ...prev,
                  {
                    id: `hop-${Date.now()}`,
                    boxLabel: `TJ-0${prev.length + 1} Extension`,
                    spanFromPrevMeters: 300,
                    primaryRatio: '30/70',
                    secondaryPlc: '1:8',
                    avgDropMeters: 120,
                  },
                ])
              }
              className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-cyan-200 hover:text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 text-cyan-400" />
              <span>Add Cascade Splitter Box</span>
            </button>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: TIA-598 FIBER CORE & BUFFER TUBE MATRIX                      */}
      {/* =================================================================== */}
      {activeTab === 'cores' && (
        <div className="neu-obsidian-frame rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3.5">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-100">
                TIA-598 Fiber Core &amp; Buffer Tube Allocation Matrix
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Standard 12-color buffer tubes (Blue → Aqua). Click any core to assign circuits, mark faulty cores, or locate the next spare core.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleFindNextFreeCore}
                className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-emerald-300 cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" />
                <span>Find Next Free Core</span>
              </button>
              <button
                type="button"
                onClick={handleExportSpliceSheetCsv}
                className="glass-sheet-export-btn inline-flex items-center gap-1.5 !text-xs text-cyan-200 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export Splice Sheet CSV</span>
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="glass-sheet-export-btn inline-flex items-center gap-1.5 !text-xs text-slate-200 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5" />
                <span>Print</span>
              </button>
            </div>
          </div>

          {/* Route + Cable Capacity Selector + Summary */}
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <label htmlFor="core-route-sel" className="block text-[11px] font-medium text-slate-400 mb-1">
                Distribution / Backbone Trunk Cable
              </label>
              <select
                id="core-route-sel"
                value={selectedCoreRouteId}
                onChange={(e) => {
                  setSelectedCoreRouteId(e.target.value);
                  setHighlightedFreeCore(null);
                }}
                className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 text-xs text-slate-100 focus:border-cyan-400 focus:outline-none"
              >
                {routeChoices.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="lg:col-span-3">
              <div className="text-[11px] font-medium text-slate-400 mb-1">Cable Core Count</div>
              <div className="inline-flex w-full rounded-lg border border-slate-700 bg-[#080f1f] p-0.5">
                {([12, 24, 48, 96] as const).map((cap) => (
                  <button
                    key={cap}
                    type="button"
                    onClick={() => {
                      setCoreCapacity(cap);
                      if (selectedCoreNumber > cap) setSelectedCoreNumber(1);
                    }}
                    className={`flex-1 rounded-md py-1.5 font-mono text-xs font-semibold transition-colors cursor-pointer ${
                      coreCapacity === cap ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    {cap}C
                  </button>
                ))}
              </div>
            </div>

            <div className="lg:col-span-4 grid grid-cols-4 gap-2 text-center font-mono text-xs tabular-nums">
              <div className="glass-noc-card rounded-lg p-2">
                <div className="text-[10px] text-slate-400">Active</div>
                <div className="text-sm font-bold text-emerald-400">{coreStats.active}</div>
              </div>
              <div className="glass-noc-card rounded-lg p-2">
                <div className="text-[10px] text-slate-400">Free</div>
                <div className="text-sm font-bold text-cyan-300">{coreStats.free}</div>
              </div>
              <div className="glass-noc-card rounded-lg p-2">
                <div className="text-[10px] text-slate-400">Leased</div>
                <div className="text-sm font-bold text-violet-300">{coreStats.leased}</div>
              </div>
              <div className="glass-noc-card rounded-lg p-2">
                <div className="text-[10px] text-slate-400">Faulty</div>
                <div className="text-sm font-bold text-rose-400">{coreStats.faulty}</div>
              </div>
            </div>
          </div>

          {/* Selected Core Inline Inspector / Editor */}
          {activeCoreRecord && (
            <div className="rounded-xl border border-cyan-500/30 bg-[#080f1f] p-4 grid grid-cols-1 gap-3 md:grid-cols-12 items-end">
              <div className="md:col-span-3 flex items-center gap-3">
                <div
                  className="h-10 w-10 rounded-lg border border-white/20 flex items-center justify-center font-mono text-xs font-bold shrink-0"
                  style={{
                    backgroundColor: TIA_598_COLORS[(activeCoreRecord.coreInTube - 1) % 12].hex,
                    color: TIA_598_COLORS[(activeCoreRecord.coreInTube - 1) % 12].textHex,
                  }}
                >
                  #{activeCoreRecord.coreNumber}
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-bold text-slate-100">
                    Tube {activeCoreRecord.tubeIndex} ({TIA_598_COLORS[(activeCoreRecord.tubeIndex - 1) % 12].name})
                  </div>
                  <div className="font-mono text-[11px] text-cyan-300">
                    Core {activeCoreRecord.coreInTube} · {TIA_598_COLORS[(activeCoreRecord.coreInTube - 1) % 12].name}
                  </div>
                </div>
              </div>

              <div className="md:col-span-2">
                <label className="block text-[10.5px] text-slate-400 mb-1">Core Status</label>
                <select
                  value={activeCoreRecord.status}
                  onChange={(e) =>
                    updateCoreField(activeCoreRecord.coreNumber, {
                      status: e.target.value as CoreStatus,
                    })
                  }
                  className="w-full rounded-md border border-slate-700 bg-[#0b1326] px-2.5 py-1.5 text-xs text-slate-100"
                >
                  <option value="Active">Active</option>
                  <option value="Free">Free / Spare</option>
                  <option value="Leased">Dark Fiber Leased</option>
                  <option value="Faulty">Faulty / High Loss</option>
                </select>
              </div>

              <div className="md:col-span-4">
                <label className="block text-[10.5px] text-slate-400 mb-1">Circuit / PON Assignment</label>
                <input
                  type="text"
                  value={activeCoreRecord.circuitLabel}
                  onChange={(e) =>
                    updateCoreField(activeCoreRecord.coreNumber, { circuitLabel: e.target.value })
                  }
                  className="w-full rounded-md border border-slate-700 bg-[#0b1326] px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>

              <div className="md:col-span-3">
                <label className="block text-[10.5px] text-slate-400 mb-1">Destination TJ / Splitter</label>
                <input
                  type="text"
                  value={activeCoreRecord.destination}
                  onChange={(e) =>
                    updateCoreField(activeCoreRecord.coreNumber, { destination: e.target.value })
                  }
                  className="w-full rounded-md border border-slate-700 bg-[#0b1326] px-2.5 py-1.5 text-xs text-slate-100"
                />
              </div>
            </div>
          )}

          {/* Grouped 12-Core Buffer Tube Grids */}
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
            {Array.from({ length: coreCapacity / 12 }, (_, tIdx) => {
              const tubeNum = tIdx + 1;
              const tubeColor = TIA_598_COLORS[tIdx % 12];
              const tubeCores = coreMatrix.slice(tIdx * 12, tIdx * 12 + 12);
              return (
                <div key={tubeNum} className="rounded-xl border border-slate-800 bg-[#080f1f] overflow-hidden">
                  <div className="flex items-center justify-between border-b border-slate-800 px-3.5 py-2 bg-[#0c1528]">
                    <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
                      <span
                        className="inline-block h-3.5 w-3.5 rounded-sm border border-white/25"
                        style={{ backgroundColor: tubeColor.hex }}
                      />
                      <span>
                        Buffer Tube {tubeNum} — {tubeColor.name}
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-400">
                      Cores {tIdx * 12 + 1}–{tIdx * 12 + 12}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-1.5 p-2.5 sm:grid-cols-3">
                    {tubeCores.map((core) => {
                      const cSpec = TIA_598_COLORS[(core.coreInTube - 1) % 12];
                      const isSelected = core.coreNumber === selectedCoreNumber;
                      const isHighlightedFree = core.coreNumber === highlightedFreeCore;
                      return (
                        <button
                          key={core.coreNumber}
                          type="button"
                          onClick={() => setSelectedCoreNumber(core.coreNumber)}
                          className={`text-left rounded-lg border px-2.5 py-2 transition-colors cursor-pointer ${
                            isHighlightedFree
                              ? 'border-emerald-400 bg-emerald-950/40'
                              : isSelected
                                ? 'border-cyan-400 bg-cyan-950/35'
                                : 'border-slate-800/90 bg-[#0a1222] hover:border-slate-600'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-bold text-slate-100">
                              <span
                                className="inline-block h-2.5 w-2.5 rounded-sm border border-white/25 shrink-0"
                                style={{ backgroundColor: cSpec.hex }}
                              />
                              C{core.coreNumber} {cSpec.name}
                            </span>
                            <span
                              className={`font-mono text-[10px] font-bold ${
                                core.status === 'Active'
                                  ? 'text-emerald-400'
                                  : core.status === 'Free'
                                    ? 'text-cyan-300'
                                    : core.status === 'Leased'
                                      ? 'text-violet-300'
                                      : 'text-rose-400'
                              }`}
                            >
                              {core.status}
                            </span>
                          </div>
                          <div className="mt-1 truncate text-[10.5px] text-slate-400">
                            {core.circuitLabel}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: 30-DAY OPTICAL RX DRIFT & PON PORT SATURATION                */}
      {/* =================================================================== */}
      {activeTab === 'drift' && (
        <div className="space-y-5">
          {/* Top KPI Row */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            <div className="glass-noc-card rounded-xl p-4">
              <div className="text-xs text-slate-400">Monitored ONUs</div>
              <div className="mt-1 font-mono text-2xl font-bold text-slate-100 tabular-nums">
                {driftRows.length}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">30-day rolling optical baseline</div>
            </div>
            <div className="glass-noc-card rounded-xl p-4">
              <div className="text-xs text-slate-400">Pre-Failure Drift Alerts</div>
              <div className="mt-1 font-mono text-2xl font-bold text-amber-300 tabular-nums">
                {driftPreFailCount}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">Dropped &ge; 2.2 dB before LOS</div>
            </div>
            <div className="glass-noc-card rounded-xl p-4">
              <div className="text-xs text-slate-400">Critical / Optical LOS</div>
              <div className="mt-1 font-mono text-2xl font-bold text-rose-400 tabular-nums">
                {driftCritCount}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">Immediate splicer dispatch</div>
            </div>
            <div className="glass-noc-card rounded-xl p-4">
              <div className="text-xs text-slate-400">Active PON Ports</div>
              <div className="mt-1 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
                {ponSaturationRows.length}
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">64-ONU GPON port capacity model</div>
            </div>
          </div>

          {/* PON Port Saturation Bars */}
          <div className="neu-obsidian-frame rounded-2xl p-5 space-y-3.5">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-100">
                  PON Port Capacity &amp; Saturation Heatmap
                </h3>
                <p className="text-xs text-slate-400">
                  Tracks ONU density per OLT PON port against 64-ONU ITU-T GPON limits (warns at &ge; 80% utilization).
                </p>
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-3">
              {ponSaturationRows.map((pon) => {
                const isHigh = pon.pct >= 80;
                const isMid = !isHigh && pon.pct >= 50;
                return (
                  <div key={`${pon.oltName}-${pon.ponPort}`} className="glass-noc-card rounded-xl p-3.5 space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-semibold text-slate-100 truncate">
                        {pon.oltName} · <span className="font-mono text-cyan-300">{pon.ponPort}</span>
                      </span>
                      <span className="font-mono font-bold tabular-nums text-slate-200">
                        {pon.totalOnus}/{pon.maxCap} ({pon.pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          isHigh ? 'bg-rose-500' : isMid ? 'bg-amber-400' : 'bg-cyan-400'
                        }`}
                        style={{ width: `${Math.max(4, pon.pct)}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
                      <span>Weak/LOS ONUs: {pon.weakCount}</span>
                      <span className={isHigh ? 'text-rose-400 font-semibold' : 'text-emerald-400'}>
                        {isHigh ? 'Split Recommended' : 'Healthy Headroom'}
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* 30-Day Rx Drift Table */}
          <div className="neu-obsidian-frame rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['all', 'All ONUs'],
                    ['drift', 'Pre-Failure Drift'],
                    ['critical', 'Critical / LOS'],
                    ['stable', 'Stable'],
                  ] as const
                ).map(([k, label]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setDriftFilter(k)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                      driftFilter === k
                        ? 'bg-cyan-600 text-white'
                        : 'border border-slate-700 bg-[#080f1f] text-slate-300 hover:text-white'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={driftSearch}
                  onChange={(e) => setDriftSearch(e.target.value)}
                  placeholder="Search User ID, Name, PON..."
                  className="w-56 rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-1.5 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => {
                    const hdr = 'UserID,Customer,PON,30dBaseline_dBm,Current_dBm,Drift_dB,Severity,LikelyCause\n';
                    const body = filteredDriftRows
                      .map((r) =>
                        [
                          r.sub.userId,
                          `"${r.sub.fullName}"`,
                          r.sub.ponPort,
                          r.baseline30dDbm,
                          r.currentDbm,
                          r.driftDb,
                          r.severity,
                          `"${r.likelyCause}"`,
                        ].join(',')
                      )
                      .join('\n');
                    downloadTextFile('FTTx_30Day_Optical_Drift.csv', hdr + body, 'text/csv;charset=utf-8;');
                    onNotify?.('Exported 30-Day Optical Rx Drift report CSV.');
                  }}
                  className="glass-sheet-export-btn inline-flex items-center gap-1.5 !text-xs text-cyan-200 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Export Drift CSV</span>
                </button>
              </div>
            </div>

            <div className="glass-sheet-frame overflow-x-auto">
              <table className="glass-sheet-table min-w-[840px]">
                <thead>
                  <tr>
                    <th>Subscriber</th>
                    <th>PON Port</th>
                    <th className="text-right">30d Baseline</th>
                    <th className="text-right">Current Rx</th>
                    <th className="text-right">30d Drift</th>
                    <th>30-Day Trend</th>
                    <th>Predictive Diagnosis</th>
                    <th className="text-center">Map</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredDriftRows.map((row) => {
                    const minVal = Math.min(...row.sparkline) - 1;
                    const maxVal = Math.max(...row.sparkline) + 1;
                    const range = Math.max(1, maxVal - minVal);
                    const points = row.sparkline
                      .map((v, i) => {
                        const px = 4 + (i / 6) * 84;
                        const py = 24 - ((v - minVal) / range) * 20;
                        return `${px.toFixed(1)},${py.toFixed(1)}`;
                      })
                      .join(' ');
                    const strokeCol =
                      row.severity === 'Critical / LOS'
                        ? '#fb7185'
                        : row.severity === 'Pre-Failure Drift'
                          ? '#fbbf24'
                          : '#34d399';
                    return (
                      <tr key={row.sub.id}>
                        <td>
                          <div className="font-semibold text-slate-100">{row.sub.fullName}</div>
                          <div className="font-mono text-[10.5px] text-sky-300">{row.sub.userId}</div>
                        </td>
                        <td className="font-mono text-xs text-slate-300">{row.sub.ponPort}</td>
                        <td className="text-right font-mono tabular-nums text-slate-300">
                          {row.baseline30dDbm.toFixed(2)} dBm
                        </td>
                        <td
                          className={`text-right font-mono font-bold tabular-nums ${
                            row.currentDbm <= -28
                              ? 'text-rose-400'
                              : row.currentDbm <= -24.5
                                ? 'text-amber-300'
                                : 'text-emerald-400'
                          }`}
                        >
                          {row.currentDbm.toFixed(2)} dBm
                        </td>
                        <td
                          className={`text-right font-mono font-bold tabular-nums ${
                            row.driftDb <= -2.2 ? 'text-rose-400' : row.driftDb <= -1.2 ? 'text-amber-300' : 'text-emerald-400'
                          }`}
                        >
                          {row.driftDb.toFixed(2)} dB
                        </td>
                        <td>
                          <svg width="92" height="28" viewBox="0 0 92 28" aria-label="30-day Rx trend sparkline">
                            <polyline
                              fill="none"
                              stroke={strokeCol}
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                              points={points}
                            />
                          </svg>
                        </td>
                        <td>
                          <div
                            className={`text-xs font-semibold ${
                              row.severity === 'Critical / LOS'
                                ? 'text-rose-400'
                                : row.severity === 'Pre-Failure Drift'
                                  ? 'text-amber-300'
                                  : row.severity === 'Watch'
                                    ? 'text-sky-300'
                                    : 'text-emerald-400'
                            }`}
                          >
                            {row.severity}
                          </div>
                          <div className="text-[11px] text-slate-400">{row.likelyCause}</div>
                        </td>
                        <td className="text-center">
                          {onLocateOnMap && (
                            <button
                              type="button"
                              onClick={() => onLocateOnMap(row.sub)}
                              className="glass-sheet-export-btn !px-2 !py-1 !text-[10.5px] text-cyan-300 cursor-pointer"
                            >
                              Locate
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                  {filteredDriftRows.length === 0 && (
                    <tr>
                      <td colSpan={8} className="text-center py-6 text-xs text-slate-400">
                        No ONUs match the active drift filter.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: NEW CONNECTION FTTH FEASIBILITY & BOM COST CHECKER           */}
      {/* =================================================================== */}
      {activeTab === 'feasibility' && (
        <div className="neu-obsidian-frame rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3.5">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-100">
                New Connection FTTH Feasibility &amp; Installation BOM Estimator
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Enter customer GPS coordinates (or drop a 1-click pin on the GIS Fiber Map) to locate the nearest free-port splitter, verify Rx power, and estimate installation BOM in BDT.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {onJumpToGisMap && (
                <button
                  type="button"
                  onClick={onJumpToGisMap}
                  className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-cyan-200 cursor-pointer"
                >
                  <MapPin className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Pick Location on GIS Map</span>
                </button>
              )}
              <button
                type="button"
                onClick={handleExportBomCsv}
                disabled={!feasibilityResult.bom}
                className="glass-sheet-export-btn inline-flex items-center gap-1.5 !text-xs text-emerald-300 disabled:opacity-40 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Export BOM CSV</span>
              </button>
            </div>
          </div>

          {/* Target Location + Unit Rates */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <div className="lg:col-span-5 glass-noc-card rounded-xl p-4 space-y-3.5">
              <div className="text-xs font-bold text-cyan-300">Prospective Subscriber Coordinates</div>
              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <label htmlFor="feas-lat" className="block text-[10.5px] text-slate-400 mb-1">
                    Latitude
                  </label>
                  <input
                    id="feas-lat"
                    type="text"
                    value={targetLatInput}
                    onChange={(e) => setTargetLatInput(e.target.value)}
                    className="w-full rounded-md border border-slate-700 bg-[#080f1f] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label htmlFor="feas-lng" className="block text-[10.5px] text-slate-400 mb-1">
                    Longitude
                  </label>
                  <input
                    id="feas-lng"
                    type="text"
                    value={targetLngInput}
                    onChange={(e) => setTargetLngInput(e.target.value)}
                    className="w-full rounded-md border border-slate-700 bg-[#080f1f] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  const lat = Number(targetLatInput);
                  const lng = Number(targetLngInput);
                  if (isValidLatLng(lat, lng)) {
                    onFeasibilityPinChange({ lat, lng });
                    onNotify?.(`Pinned feasibility point (${lat.toFixed(5)}, ${lng.toFixed(5)}) onto GIS Map.`);
                  }
                }}
                className="w-full glass-noc-btn rounded-lg py-2 text-xs font-semibold text-cyan-200 hover:text-white cursor-pointer"
              >
                Pin &amp; Draw Feasibility Line on GIS Map
              </button>

              <div className="border-t border-slate-800 pt-3 space-y-2">
                <div className="text-xs font-bold text-slate-200">Unit Material Pricing (BDT)</div>
                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <label className="space-y-1">
                    <span className="text-slate-400">Drop Cable (৳/m)</span>
                    <input
                      type="number"
                      min={5}
                      value={bomRates.dropCablePerMeterBdt}
                      onChange={(e) =>
                        setBomRates((r) => ({ ...r, dropCablePerMeterBdt: Math.max(0, Number(e.target.value)) }))
                      }
                      className="w-full rounded border border-slate-700 bg-[#080f1f] px-2 py-1 font-mono text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">ONU Unit (৳)</span>
                    <input
                      type="number"
                      min={0}
                      step={50}
                      value={bomRates.onuUnitBdt}
                      onChange={(e) =>
                        setBomRates((r) => ({ ...r, onuUnitBdt: Math.max(0, Number(e.target.value)) }))
                      }
                      className="w-full rounded border border-slate-700 bg-[#080f1f] px-2 py-1 font-mono text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">SC/APC Connector (৳)</span>
                    <input
                      type="number"
                      min={0}
                      value={bomRates.fastConnectorEachBdt}
                      onChange={(e) =>
                        setBomRates((r) => ({ ...r, fastConnectorEachBdt: Math.max(0, Number(e.target.value)) }))
                      }
                      className="w-full rounded border border-slate-700 bg-[#080f1f] px-2 py-1 font-mono text-slate-100"
                    />
                  </label>
                  <label className="space-y-1">
                    <span className="text-slate-400">Install Labor (৳)</span>
                    <input
                      type="number"
                      min={0}
                      step={50}
                      value={bomRates.installLaborBdt}
                      onChange={(e) =>
                        setBomRates((r) => ({ ...r, installLaborBdt: Math.max(0, Number(e.target.value)) }))
                      }
                      className="w-full rounded border border-slate-700 bg-[#080f1f] px-2 py-1 font-mono text-slate-100"
                    />
                  </label>
                </div>
              </div>
            </div>

            {/* Right: Best Splitter Match + Itemized BOM Breakdown */}
            <div className="lg:col-span-7 glass-noc-card rounded-xl p-4 flex flex-col justify-between gap-4">
              {feasibilityResult.bestCandidate && feasibilityResult.bom ? (
                <>
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
                    <div>
                      <div className="text-[11px] font-semibold text-slate-400">Recommended Nearest Free-Port Splitter</div>
                      <div className="mt-0.5 font-display text-base font-bold text-slate-100">
                        {feasibilityResult.bestCandidate.splitter.code}{' '}
                        <span className="font-mono text-xs text-cyan-300">
                          ({feasibilityResult.bestCandidate.splitter.ratio} · {feasibilityResult.bestCandidate.freePorts}/{feasibilityResult.bestCandidate.totalPorts} Free)
                        </span>
                      </div>
                      <div className="text-xs text-slate-400">
                        {feasibilityResult.bestCandidate.splitter.locationAddress} · Routed Drop ~{feasibilityResult.bestCandidate.routedDropMeters}m (GPS {feasibilityResult.bestCandidate.straightMeters}m × 1.25)
                      </div>
                    </div>
                    <div className="text-right">
                      <div
                        className={`inline-flex items-center gap-1 text-xs font-bold ${
                          feasibilityResult.bestCandidate.verdict === 'Feasible'
                            ? 'text-emerald-400'
                            : feasibilityResult.bestCandidate.verdict === 'Marginal Signal'
                              ? 'text-amber-300'
                              : 'text-rose-400'
                        }`}
                      >
                        {feasibilityResult.bestCandidate.verdict === 'Feasible' ? (
                          <CheckCircle2 className="h-4 w-4" />
                        ) : (
                          <AlertTriangle className="h-4 w-4" />
                        )}
                        <span>{feasibilityResult.bestCandidate.verdict}</span>
                      </div>
                      <div className="mt-0.5 font-mono text-lg font-bold text-cyan-300 tabular-nums">
                        {feasibilityResult.bestCandidate.predictedRxDbm.toFixed(2)} dBm
                      </div>
                    </div>
                  </div>

                  {/* BOM Line Items */}
                  <div className="space-y-1.5 font-mono text-xs tabular-nums">
                    <div className="flex justify-between text-slate-300">
                      <span>2-Core G.657.A1 Drop Cable ({feasibilityResult.bom.dropMeters}m × ৳{bomRates.dropCablePerMeterBdt})</span>
                      <span className="font-semibold text-slate-100">৳{feasibilityResult.bom.dropCableCostBdt.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>SC/APC Fast Connectors ({feasibilityResult.bom.fastConnectorCount} pcs)</span>
                      <span className="font-semibold text-slate-100">৳{feasibilityResult.bom.fastConnectorCostBdt.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>S-Hooks &amp; Pole Tension Clamps ({feasibilityResult.bom.clampCount} pcs)</span>
                      <span className="font-semibold text-slate-100">৳{feasibilityResult.bom.clampCostBdt.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>Heat-Shrink Splice Sleeves ({feasibilityResult.bom.spliceSleeveCount} pcs)</span>
                      <span className="font-semibold text-slate-100">৳{feasibilityResult.bom.spliceSleeveCostBdt.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>GPON / XPON ONU Device (1 unit)</span>
                      <span className="font-semibold text-slate-100">৳{feasibilityResult.bom.onuCostBdt.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between text-slate-300">
                      <span>Field Lineman Installation Labor</span>
                      <span className="font-semibold text-slate-100">৳{feasibilityResult.bom.installLaborBdt.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between border-t border-slate-700 pt-2 text-sm font-bold text-emerald-400">
                      <span>Total Estimated Installation Cost</span>
                      <span>৳{feasibilityResult.bom.totalBdt.toLocaleString()}</span>
                    </div>
                  </div>
                </>
              ) : (
                <div className="py-10 text-center text-xs text-slate-400">
                  No optical splitters registered yet. Add splitters to run automated feasibility checks.
                </div>
              )}
            </div>
          </div>

          {/* Top Nearest Splitter Candidates Comparison Table */}
          {feasibilityResult.candidates.length > 0 && (
            <div className="glass-sheet-frame overflow-x-auto">
              <table className="glass-sheet-table min-w-[720px]">
                <thead>
                  <tr>
                    <th>Rank</th>
                    <th>Splitter Box</th>
                    <th>Area</th>
                    <th className="text-right">GPS Dist.</th>
                    <th className="text-right">Routed Drop</th>
                    <th className="text-right">Free Ports</th>
                    <th className="text-right">Predicted Rx</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {feasibilityResult.candidates.slice(0, 6).map((c, idx) => (
                    <tr key={c.splitter.id}>
                      <td className="font-mono font-bold text-cyan-300">#{idx + 1}</td>
                      <td className="font-mono font-semibold text-slate-100">
                        {c.splitter.code} ({c.splitter.ratio})
                      </td>
                      <td className="text-slate-300">{c.splitter.locationAddress}</td>
                      <td className="text-right font-mono tabular-nums text-slate-300">{c.straightMeters}m</td>
                      <td className="text-right font-mono tabular-nums text-cyan-200">{c.routedDropMeters}m</td>
                      <td className="text-right font-mono tabular-nums">
                        <span className={c.freePorts > 0 ? 'text-emerald-400 font-bold' : 'text-rose-400 font-bold'}>
                          {c.freePorts}/{c.totalPorts}
                        </span>
                      </td>
                      <td className="text-right font-mono font-bold tabular-nums text-slate-100">
                        {c.predictedRxDbm.toFixed(2)} dBm
                      </td>
                      <td
                        className={`text-xs font-semibold ${
                          c.verdict === 'Feasible'
                            ? 'text-emerald-400'
                            : c.verdict === 'Marginal Signal'
                              ? 'text-amber-300'
                              : 'text-rose-400'
                        }`}
                      >
                        {c.verdict}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 5: TJ-BOX & SPLITTER WATERPROOF QR LABEL GENERATOR              */}
      {/* =================================================================== */}
      {activeTab === 'qr' && (
        <div className="neu-obsidian-frame rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3.5">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-100">
                TJ-Box &amp; Optical Splitter Waterproof QR Asset Labels
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Print laminated pole/TJ-box QR tags so field linemen can scan on site to inspect GPS, free ports, and connected subscriber Rx levels.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setShowPrintSheet((v) => !v)}
                className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-cyan-200 cursor-pointer"
              >
                <Printer className="h-3.5 w-3.5 text-cyan-400" />
                <span>{showPrintSheet ? 'Single Tag Inspector' : 'Multi-Tag Print Sheet'}</span>
              </button>
              {showPrintSheet && (
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="glass-sheet-export-btn !text-xs text-emerald-300 cursor-pointer"
                >
                  Print Now
                </button>
              )}
            </div>
          </div>

          {showPrintSheet ? (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {filteredQrItems.slice(0, 12).map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-700 bg-white p-4 text-slate-900 flex items-center gap-3.5"
                >
                  {qrDataUrlMap[item.id] ? (
                    <img
                      src={qrDataUrlMap[item.id]}
                      alt={`QR tag for ${item.code}`}
                      className="h-24 w-24 shrink-0 rounded border border-slate-300"
                    />
                  ) : (
                    <div className="h-24 w-24 shrink-0 rounded border border-slate-300 bg-slate-100 flex items-center justify-center text-[10px] text-slate-500">
                      Encoding...
                    </div>
                  )}
                  <div className="min-w-0 space-y-1">
                    <div className="font-mono text-[10px] font-bold uppercase tracking-wider text-cyan-700">
                      FiberCore FTTx Asset Tag
                    </div>
                    <div className="font-display text-sm font-extrabold text-slate-950 truncate">
                      {item.code}
                    </div>
                    <div className="text-[11px] font-semibold text-slate-700 truncate">{item.area}</div>
                    <div className="font-mono text-[10px] text-slate-600">{item.capacitySummary}</div>
                    <div className="font-mono text-[9.5px] text-slate-500">
                      {item.lat.toFixed(5)}, {item.lng.toFixed(5)}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
              {/* Left Asset List */}
              <div className="lg:col-span-5 space-y-2.5">
                <input
                  type="text"
                  value={qrSearch}
                  onChange={(e) => setQrSearch(e.target.value)}
                  placeholder="Filter by Splitter Code, TJ-Box, Area..."
                  className="w-full rounded-lg border border-slate-700 bg-[#080f1f] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                />
                <div className="max-h-[420px] overflow-y-auto space-y-1.5 pr-1">
                  {filteredQrItems.map((item) => {
                    const selected = activeQrItem?.id === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setSelectedQrId(item.id)}
                        className={`w-full text-left rounded-xl border p-3 transition-colors cursor-pointer ${
                          selected
                            ? 'border-cyan-400 bg-cyan-950/35'
                            : 'border-slate-800 bg-[#080f1f] hover:border-slate-600'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-xs font-bold text-slate-100">{item.code}</span>
                          <span className="text-[10.5px] text-cyan-300">{item.kind}</span>
                        </div>
                        <div className="mt-0.5 text-xs text-slate-300 truncate">{item.area}</div>
                        <div className="mt-0.5 font-mono text-[10.5px] text-slate-400">
                          {item.capacitySummary}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Right QR Card + Field Scan Preview */}
              <div className="lg:col-span-7 glass-noc-card rounded-xl p-5 space-y-4">
                {activeQrItem ? (
                  <>
                    <div className="flex flex-wrap items-center gap-5 border-b border-slate-800 pb-4">
                      <div className="rounded-xl bg-white p-3 shrink-0 shadow-md">
                        {qrDataUrlMap[activeQrItem.id] ? (
                          <img
                            src={qrDataUrlMap[activeQrItem.id]}
                            alt={`Scannable QR label for ${activeQrItem.code}`}
                            className="h-40 w-40"
                          />
                        ) : (
                          <div className="h-40 w-40 flex items-center justify-center text-xs text-slate-500">
                            Generating QR...
                          </div>
                        )}
                      </div>
                      <div className="min-w-0 flex-1 space-y-2">
                        <div className="text-[11px] font-semibold text-cyan-400">{activeQrItem.kind}</div>
                        <h4 className="font-display text-lg font-bold text-slate-100">
                          {activeQrItem.title}
                        </h4>
                        <div className="font-mono text-xs text-slate-300 space-y-1">
                          <div>Area: {activeQrItem.area}</div>
                          <div>Capacity: {activeQrItem.capacitySummary}</div>
                          <div>
                            GPS: {activeQrItem.lat.toFixed(6)}, {activeQrItem.lng.toFixed(6)}
                          </div>
                        </div>
                        <div className="pt-1 flex flex-wrap gap-2">
                          <button
                            type="button"
                            onClick={handleDownloadQrPng}
                            className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-cyan-200 cursor-pointer"
                          >
                            <Download className="h-3.5 w-3.5 text-cyan-400" />
                            <span>Download PNG Tag</span>
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Connected Subscriber Port List (Field Technician Scan Result) */}
                    <div className="space-y-2">
                      <div className="text-xs font-semibold text-slate-200">
                        Field Technician Mobile Scan Payload ({activeQrItem.connectedSubs.length} Linked ONUs)
                      </div>
                      {activeQrItem.connectedSubs.length > 0 ? (
                        <div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2 max-h-44 overflow-y-auto">
                          {activeQrItem.connectedSubs.map((s) => (
                            <div
                              key={s.id}
                              className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#080f1f] px-3 py-1.5 font-mono text-[11px]"
                            >
                              <span className="truncate text-slate-200">
                                P#{s.splitterPort} · {s.userId} ({s.fullName})
                              </span>
                              <span
                                className={`ml-2 shrink-0 font-bold ${
                                  s.onuRxDbm <= -27
                                    ? 'text-rose-400'
                                    : s.onuRxDbm <= -24.5
                                      ? 'text-amber-300'
                                      : 'text-emerald-400'
                                }`}
                              >
                                {s.onuRxDbm.toFixed(1)} dBm
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <pre className="rounded-lg border border-slate-800 bg-[#080f1f] p-3 font-mono text-[11px] text-slate-300 whitespace-pre-wrap">
                          {activeQrItem.qrPayload}
                        </pre>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="py-12 text-center text-xs text-slate-400">
                    No splitters or TJ boxes available to generate QR tags.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 6: GOOGLE EARTH KML & GEOJSON ROUTE SYNC                        */}
      {/* =================================================================== */}
      {activeTab === 'kml' && (
        <div className="neu-obsidian-frame rounded-2xl p-5 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/80 pb-3.5">
            <div>
              <h3 className="font-display text-sm font-bold text-slate-100">
                Google Earth KML &amp; QGIS GeoJSON Import / Export
              </h3>
              <p className="mt-0.5 text-xs text-slate-400">
                Export your complete FTTx topology for offline field GPS apps, or import surveyed `.kml` / `.geojson` pole routes directly onto the live GIS Fiber Map.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
            {/* Export Panel */}
            <div className="glass-noc-card rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-cyan-300">
                <Download className="h-4 w-4 text-cyan-400" />
                <span>Export Live Fiber Inventory</span>
              </div>
              <div className="grid grid-cols-2 gap-2.5 font-mono text-xs tabular-nums">
                <div className="rounded-lg border border-slate-800 bg-[#080f1f] p-2.5">
                  <div className="text-[10.5px] text-slate-400">OLT Headends</div>
                  <div className="text-base font-bold text-slate-100">{olts.length}</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#080f1f] p-2.5">
                  <div className="text-[10.5px] text-slate-400">Optical Splitters</div>
                  <div className="text-base font-bold text-cyan-300">{splitters.length}</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#080f1f] p-2.5">
                  <div className="text-[10.5px] text-slate-400">FTTH Drop Spans</div>
                  <div className="text-base font-bold text-emerald-400">{subscribers.length}</div>
                </div>
                <div className="rounded-lg border border-slate-800 bg-[#080f1f] p-2.5">
                  <div className="text-[10.5px] text-slate-400">TJ Boxes &amp; Backbone</div>
                  <div className="text-base font-bold text-violet-300">
                    {fieldAssets.length + backboneRoutes.length}
                  </div>
                </div>
              </div>
              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={handleExportKml}
                  className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-cyan-200 hover:text-white cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Download Google Earth (.kml)</span>
                </button>
                <button
                  type="button"
                  onClick={handleExportGeoJson}
                  className="glass-sheet-export-btn inline-flex items-center gap-1.5 !px-3.5 !py-2 !text-xs text-slate-200 cursor-pointer"
                >
                  <Layers className="h-3.5 w-3.5 text-indigo-300" />
                  <span>Download GeoJSON (.geojson)</span>
                </button>
              </div>
            </div>

            {/* Import Panel */}
            <div className="glass-noc-card rounded-xl p-5 space-y-4">
              <div className="flex items-center gap-2 text-xs font-bold text-amber-300">
                <Upload className="h-4 w-4 text-amber-400" />
                <span>Import Field Survey Routes (.kml / .geojson)</span>
              </div>
              <p className="text-xs text-slate-400">
                Upload routes drawn in Google Earth Pro, MyMaps, or mobile GPS logger apps. Parsed polylines &amp; pins automatically render as survey overlays on your live GIS Fiber Map.
              </p>
              <input
                ref={fileInputRef}
                type="file"
                accept=".kml,.geojson,.json,.xml"
                onChange={handleGeoFileUpload}
                className="hidden"
              />
              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-4 py-2 text-xs font-semibold text-amber-200 hover:text-white cursor-pointer"
                >
                  <Upload className="h-3.5 w-3.5 text-amber-400" />
                  <span>Upload .KML / .GeoJSON File</span>
                </button>
                <button
                  type="button"
                  onClick={handleLoadSampleSurveyKml}
                  className="glass-sheet-export-btn !px-3 !py-2 !text-xs text-cyan-200 cursor-pointer"
                >
                  Load Sample Survey KML
                </button>
              </div>
              {kmlStatusMsg && (
                <div className="rounded-lg border border-cyan-500/30 bg-[#080f1f] px-3 py-2 text-xs text-cyan-200">
                  {kmlStatusMsg}
                </div>
              )}
            </div>
          </div>

          {/* Imported Survey Features Table */}
          <div className="space-y-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="text-xs font-bold text-slate-200">
                Active Imported GIS Survey Overlays ({importedGeoFeatures.length})
              </div>
              <div className="flex items-center gap-2">
                {importedGeoFeatures.length > 0 && onJumpToGisMap && (
                  <button
                    type="button"
                    onClick={onJumpToGisMap}
                    className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-emerald-300 cursor-pointer"
                  >
                    <Radio className="h-3.5 w-3.5" />
                    <span>View Overlay on GIS Map</span>
                  </button>
                )}
                {importedGeoFeatures.length > 0 && (
                  <button
                    type="button"
                    onClick={() => {
                      onClearImportedGeoFeatures();
                      setKmlStatusMsg('Cleared imported survey overlay features.');
                    }}
                    className="glass-sheet-export-btn !text-xs text-rose-300 cursor-pointer"
                  >
                    Clear Overlays
                  </button>
                )}
              </div>
            </div>

            {importedGeoFeatures.length > 0 ? (
              <div className="glass-sheet-frame overflow-x-auto">
                <table className="glass-sheet-table min-w-[680px]">
                  <thead>
                    <tr>
                      <th>Feature Name</th>
                      <th>Geometry</th>
                      <th>Source File</th>
                      <th className="text-right">Points</th>
                      <th className="text-right">Surveyed Length</th>
                      <th>Description</th>
                    </tr>
                  </thead>
                  <tbody>
                    {importedGeoFeatures.map((feat) => (
                      <tr key={feat.id}>
                        <td className="font-semibold text-slate-100">{feat.name}</td>
                        <td className="font-mono text-xs text-amber-300">{feat.geometryType}</td>
                        <td className="font-mono text-xs text-slate-400">{feat.sourceFile}</td>
                        <td className="text-right font-mono tabular-nums text-slate-200">
                          {feat.coordinates.length}
                        </td>
                        <td className="text-right font-mono font-bold tabular-nums text-cyan-300">
                          {feat.geometryType === 'LineString' ? `${feat.lengthMeters}m` : 'Waypoint'}
                        </td>
                        <td className="text-xs text-slate-400">{feat.description || '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="rounded-xl border border-slate-800 bg-[#080f1f] py-8 text-center text-xs text-slate-400">
                No external KML or GeoJSON survey files imported yet. Upload a file or click “Load Sample Survey KML” to preview routes on the live map.
              </div>
            )}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 7: DARK FIBER & CORE LEASING (/dark-fiber)                      */}
      {/* =================================================================== */}
      {activeTab === 'dark-fiber' && (
        <DarkFiberCoreLeasingModule onNotify={onNotify} />
      )}

      {/* =================================================================== */}
      {/* TAB 8: POP COLOCATION & 42U RACK RENTAL (/colocation)               */}
      {/* =================================================================== */}
      {activeTab === 'colocation' && (
        <PopColocationRackModule popStations={popStations} onNotify={onNotify} />
      )}

      {/* =================================================================== */}
      {/* TAB 9: WHOLESALE & SUB-ISP BANDWIDTH (/wholesale-isp)               */}
      {/* =================================================================== */}
      {activeTab === 'wholesale-bandwidth' && (
        <WholesaleBandwidthModule onNotify={onNotify} />
      )}

      {/* =================================================================== */}
      {/* TAB 10: UPSTREAM IIG & CACHE CAPACITY POOL (/capacity-pool)         */}
      {/* =================================================================== */}
      {activeTab === 'capacity-pool' && (
        <UpstreamCapacityPoolModule onNotify={onNotify} />
      )}

      {/* =================================================================== */}
      {/* TAB 11: CORPORATE DIA & FEASIBILITY TRACKER (/corporate-dia)        */}
      {/* =================================================================== */}
      {activeTab === 'corporate-dia' && (
        <CorporateDiaTrackerModule
          popStations={popStations}
          splitters={splitters}
          onNotify={onNotify}
        />
      )}

      {/* =================================================================== */}
      {/* TAB 12: IP ALLOCATION & BTRC COMPLIANCE VAULT (/ip-compliance)      */}
      {/* =================================================================== */}
      {activeTab === 'ip-compliance' && (
        <IpComplianceVaultModule onNotify={onNotify} />
      )}
    </div>
  );
};

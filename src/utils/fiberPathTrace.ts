import type { FieldAsset, OltDevice, OpticalSplitter, Subscriber } from '../types';
import { computeFiberSplicingAnalysis, type FiberSplicingAnalysis } from '../components/FiberSplicingDiagramOverlay';
import { haversineMeters, isValidLatLng } from './geo';

export type OpticalWavelengthNm = 1490 | 1310;

export type TraceSeverity = 'optimal' | 'warning' | 'critical';

export interface FiberTraceHop {
  id: string;
  stepNumber: number;
  kind: 'olt' | 'tj' | 'splitter' | 'onu';
  label: string;
  sublabel: string;
  lat: number;
  lng: number;
  cumulativeDistanceMeters: number;
  nodeLossDb: number;
  powerInDbm: number;
  powerOutDbm: number;
  status: TraceSeverity;
  spec: string;
  entityId?: string;
}

export interface FiberTraceSegment {
  id: string;
  fromHopId: string;
  toHopId: string;
  label: string;
  cableSpec: string;
  from: [number, number];
  to: [number, number];
  midpoint: [number, number];
  otdrMeters: number;
  gpsMeters: number;
  fiberLossDb: number;
  anomalyLossDb: number;
  totalSegmentLossDb: number;
  powerStartDbm: number;
  powerEndDbm: number;
  status: TraceSeverity;
}

export interface FiberPathTraceResult {
  subscriber: Subscriber;
  olt: OltDevice | null;
  splitter: OpticalSplitter | null;
  tjClosure: FieldAsset | null;
  wavelengthNm: OpticalWavelengthNm;
  attenuationCoeffPerKm: number;
  oltTxDbm: number;
  measuredOnuRxDbm: number;
  theoreticalRxDbm: number;
  totalAttenuationDb: number;
  excessAnomalyLossDb: number;
  marginToLosDb: number;
  totalOtdrMeters: number;
  totalGpsMeters: number;
  overallStatus: TraceSeverity;
  diagnosis: string;
  hops: FiberTraceHop[];
  segments: FiberTraceSegment[];
  splicing: FiberSplicingAnalysis;
}

export function traceStatusColor(status: TraceSeverity): string {
  if (status === 'critical') return '#ef4444';
  if (status === 'warning') return '#f59e0b';
  return '#10b981';
}

export function traceStatusLabel(status: TraceSeverity): string {
  if (status === 'critical') return 'Critical / LOS';
  if (status === 'warning') return 'High Loss / Warn';
  return 'Optimal';
}

function getSplitterInsertionLoss(ratio?: string): { ratio: string; lossDb: number } {
  const clean = (ratio || '1:16').trim();
  if (clean.includes('1:4')) return { ratio: '1:4', lossDb: 7.3 };
  if (clean.includes('1:8')) return { ratio: '1:8', lossDb: 10.5 };
  if (clean.includes('1:32')) return { ratio: '1:32', lossDb: 17.1 };
  if (clean.includes('1:64')) return { ratio: '1:64', lossDb: 20.5 };
  return { ratio: '1:16', lossDb: 13.8 };
}

function round2(n: number): number {
  return Number(n.toFixed(2));
}

export function buildFiberPathTrace(params: {
  subscriber: Subscriber;
  subCoords: { lat: number; lng: number };
  splitter?: { splitter: OpticalSplitter; lat: number; lng: number } | null;
  olt?: { olt: OltDevice; lat: number; lng: number } | null;
  fieldAssets?: FieldAsset[];
  wavelengthNm?: OpticalWavelengthNm;
}): FiberPathTraceResult {
  const {
    subscriber,
    subCoords,
    splitter: spNode,
    olt: oltNode,
    fieldAssets = [],
    wavelengthNm = 1490,
  } = params;

  const splicing = computeFiberSplicingAnalysis(
    subscriber,
    spNode?.splitter || null,
    oltNode?.olt || null
  );

  // ITU-T G.652D attenuation coefficients: 1490nm DS (~0.25 dB/km) vs 1310nm US (~0.35 dB/km)
  const trunkCoeffPerKm = wavelengthNm === 1490 ? 0.25 : 0.35;
  const dropCoeffPerKm = wavelengthNm === 1490 ? 0.32 : 0.4;

  const oltTxDbm = round2(oltNode?.olt.txPowerDbm ?? subscriber.oltTxDbm ?? 5.0);
  const measuredOnuRxDbm = round2(subscriber.onuRxDbm ?? -21.5);
  const odfConnectorLoss = 0.25;
  const splitterConnectorLoss = 0.55;
  const baseRosetteLoss = 0.35;

  const trunkMeters = Math.max(80, Math.round(subscriber.oltToSplitterMeters || 650));
  const dropMeters = Math.max(15, Math.round(subscriber.splitterToOnuMeters || 120));
  const { ratio: splitterRatio, lossDb: splitterInsertionLoss } = getSplitterInsertionLoss(
    spNode?.splitter.ratio
  );

  // Locate a linked TJ Box splice closure along the OLT -> Splitter feeder if present
  const linkedTj =
    spNode && fieldAssets.length > 0
      ? fieldAssets.find(
          (fa) =>
            fa.kind === 'TJ Box' &&
            fa.splitterId === spNode.splitter.id &&
            isValidLatLng(fa.latitude, fa.longitude)
        ) || null
      : null;

  const oltLat = oltNode?.lat ?? (spNode ? spNode.lat - 0.005 : subCoords.lat - 0.007);
  const oltLng = oltNode?.lng ?? (spNode ? spNode.lng - 0.005 : subCoords.lng - 0.007);
  const spLat = spNode?.lat ?? (oltLat + subCoords.lat) / 2;
  const spLng = spNode?.lng ?? (oltLng + subCoords.lng) / 2;

  const fusionSpliceCount = trunkMeters > 1200 ? 3 : 2;
  const fusionSpliceLoss = round2(
    fusionSpliceCount * (linkedTj?.status === 'Damaged' ? 0.85 : linkedTj?.status === 'Needs Splice Check' ? 0.35 : 0.08)
  );

  const trunkFiberLoss = round2((trunkMeters / 1000) * trunkCoeffPerKm);
  const dropFiberLoss = round2((dropMeters / 1000) * dropCoeffPerKm);

  const nominalTotalLoss = round2(
    odfConnectorLoss +
      trunkFiberLoss +
      fusionSpliceLoss +
      splitterInsertionLoss +
      splitterConnectorLoss +
      dropFiberLoss +
      baseRosetteLoss
  );

  const theoreticalRxDbm = round2(oltTxDbm - nominalTotalLoss);
  const totalAttenuationDb = round2(Math.max(nominalTotalLoss, oltTxDbm - measuredOnuRxDbm));
  const excessAnomalyLossDb = round2(Math.max(0, totalAttenuationDb - nominalTotalLoss));

  // Distribute excess anomaly loss: if TJ is damaged/degraded assign part to feeder; otherwise drop bend + ONU ferrule
  const feederAnomalyDb =
    linkedTj && linkedTj.status !== 'Healthy'
      ? round2(excessAnomalyLossDb * 0.45)
      : round2(excessAnomalyLossDb * 0.12);
  const dropAnomalyDb = round2((excessAnomalyLossDb - feederAnomalyDb) * 0.65);
  const rosetteAnomalyDb = round2(Math.max(0, excessAnomalyLossDb - feederAnomalyDb - dropAnomalyDb));

  const hops: FiberTraceHop[] = [];
  const segments: FiberTraceSegment[] = [];

  // HOP 1: OLT PON Port
  const pAfterOlt = round2(oltTxDbm - odfConnectorLoss);
  const oltHopId = 'hop-olt';
  hops.push({
    id: oltHopId,
    stepNumber: 1,
    kind: 'olt',
    label: oltNode?.olt.name || `OLT ${subscriber.ponPort}`,
    sublabel: `${oltNode?.olt.vendor || 'GPON'} · ${subscriber.ponPort}`,
    lat: oltLat,
    lng: oltLng,
    cumulativeDistanceMeters: 0,
    nodeLossDb: odfConnectorLoss,
    powerInDbm: oltTxDbm,
    powerOutDbm: pAfterOlt,
    status: oltNode?.olt.status === 'Offline' ? 'critical' : oltNode?.olt.status === 'Degraded' ? 'warning' : 'optimal',
    spec: `Tx +${oltTxDbm.toFixed(2)} dBm · ODF SC/UPC (-${odfConnectorLoss.toFixed(2)} dB)`,
    entityId: oltNode?.olt.id,
  });

  let cursorLat = oltLat;
  let cursorLng = oltLng;
  let cursorHopId = oltHopId;
  let cursorPower = pAfterOlt;
  let cursorDist = 0;

  // OPTIONAL HOP 2: TJ Splice Closure
  if (linkedTj) {
    const leg1Meters = Math.max(40, Math.round(trunkMeters * 0.58));
    const leg1FiberLoss = round2((leg1Meters / 1000) * trunkCoeffPerKm);
    const leg1Gps = haversineMeters(cursorLat, cursorLng, linkedTj.latitude, linkedTj.longitude);
    const leg1EndPower = round2(cursorPower - leg1FiberLoss);

    segments.push({
      id: 'seg-olt-tj',
      fromHopId: cursorHopId,
      toHopId: 'hop-tj',
      label: 'Feeder Trunk (OLT → TJ)',
      cableSpec: `G.652D · ${wavelengthNm}nm (${trunkCoeffPerKm} dB/km)`,
      from: [cursorLat, cursorLng],
      to: [linkedTj.latitude, linkedTj.longitude],
      midpoint: [(cursorLat + linkedTj.latitude) / 2, (cursorLng + linkedTj.longitude) / 2],
      otdrMeters: leg1Meters,
      gpsMeters: leg1Gps,
      fiberLossDb: leg1FiberLoss,
      anomalyLossDb: 0,
      totalSegmentLossDb: leg1FiberLoss,
      powerStartDbm: cursorPower,
      powerEndDbm: leg1EndPower,
      status: 'optimal',
    });

    const tjNodeLoss = round2(fusionSpliceLoss + feederAnomalyDb);
    const pAfterTj = round2(leg1EndPower - tjNodeLoss);
    const tjStatus: TraceSeverity =
      linkedTj.status === 'Damaged' || tjNodeLoss >= 1.5
        ? 'critical'
        : linkedTj.status === 'Needs Splice Check' || tjNodeLoss >= 0.6
          ? 'warning'
          : 'optimal';

    cursorDist += leg1Meters;
    hops.push({
      id: 'hop-tj',
      stepNumber: hops.length + 1,
      kind: 'tj',
      label: `${linkedTj.code} (${linkedTj.name})`,
      sublabel: `TJ Splice Closure · ${linkedTj.usedCores}/${linkedTj.coreCount}C · ${linkedTj.status}`,
      lat: linkedTj.latitude,
      lng: linkedTj.longitude,
      cumulativeDistanceMeters: cursorDist,
      nodeLossDb: tjNodeLoss,
      powerInDbm: leg1EndPower,
      powerOutDbm: pAfterTj,
      status: tjStatus,
      spec: `${fusionSpliceCount}× Fusion Splices (-${tjNodeLoss.toFixed(2)} dB)`,
      entityId: linkedTj.id,
    });

    cursorLat = linkedTj.latitude;
    cursorLng = linkedTj.longitude;
    cursorHopId = 'hop-tj';
    cursorPower = pAfterTj;

    // Leg 2: TJ -> Splitter
    const leg2Meters = Math.max(40, trunkMeters - leg1Meters);
    const leg2FiberLoss = round2((leg2Meters / 1000) * trunkCoeffPerKm);
    const leg2Gps = haversineMeters(cursorLat, cursorLng, spLat, spLng);
    const leg2EndPower = round2(cursorPower - leg2FiberLoss);

    segments.push({
      id: 'seg-tj-splitter',
      fromHopId: cursorHopId,
      toHopId: 'hop-splitter',
      label: 'Distribution Feeder (TJ → Splitter)',
      cableSpec: `G.652D · ${wavelengthNm}nm`,
      from: [cursorLat, cursorLng],
      to: [spLat, spLng],
      midpoint: [(cursorLat + spLat) / 2, (cursorLng + spLng) / 2],
      otdrMeters: leg2Meters,
      gpsMeters: leg2Gps,
      fiberLossDb: leg2FiberLoss,
      anomalyLossDb: 0,
      totalSegmentLossDb: leg2FiberLoss,
      powerStartDbm: cursorPower,
      powerEndDbm: leg2EndPower,
      status: tjStatus === 'critical' ? 'warning' : 'optimal',
    });

    cursorPower = leg2EndPower;
    cursorDist = trunkMeters;
  } else {
    // Direct OLT -> Splitter trunk segment
    const trunkGps = haversineMeters(cursorLat, cursorLng, spLat, spLng);
    const trunkTotalLoss = round2(trunkFiberLoss + fusionSpliceLoss + feederAnomalyDb);
    const pBeforeSplitter = round2(cursorPower - trunkTotalLoss);
    const trunkStatus: TraceSeverity =
      feederAnomalyDb >= 1.5 ? 'critical' : feederAnomalyDb >= 0.5 ? 'warning' : 'optimal';

    segments.push({
      id: 'seg-olt-splitter',
      fromHopId: cursorHopId,
      toHopId: 'hop-splitter',
      label: 'Feeder Trunk (OLT → Splitter)',
      cableSpec: `G.652D · ${wavelengthNm}nm + ${fusionSpliceCount}× Splices`,
      from: [cursorLat, cursorLng],
      to: [spLat, spLng],
      midpoint: [(cursorLat + spLat) / 2, (cursorLng + spLng) / 2],
      otdrMeters: trunkMeters,
      gpsMeters: trunkGps,
      fiberLossDb: round2(trunkFiberLoss + fusionSpliceLoss),
      anomalyLossDb: feederAnomalyDb,
      totalSegmentLossDb: trunkTotalLoss,
      powerStartDbm: cursorPower,
      powerEndDbm: pBeforeSplitter,
      status: trunkStatus,
    });

    cursorPower = pBeforeSplitter;
    cursorDist = trunkMeters;
  }

  // HOP: Splitter Box
  const splitterTotalLoss = round2(splitterInsertionLoss + splitterConnectorLoss);
  const pAfterSplitter = round2(cursorPower - splitterTotalLoss);
  const splitterHopId = 'hop-splitter';

  hops.push({
    id: splitterHopId,
    stepNumber: hops.length + 1,
    kind: 'splitter',
    label: spNode ? `${spNode.splitter.code} · ${spNode.splitter.name}` : `Splitter ${splitterRatio}`,
    sublabel: `PLC ${splitterRatio} · Port #${subscriber.splitterPort}`,
    lat: spLat,
    lng: spLng,
    cumulativeDistanceMeters: cursorDist,
    nodeLossDb: splitterTotalLoss,
    powerInDbm: cursorPower,
    powerOutDbm: pAfterSplitter,
    status: pAfterSplitter <= -22 ? 'warning' : 'optimal',
    spec: `PLC ${splitterRatio} (-${splitterInsertionLoss.toFixed(1)} dB) + SC/APC IN/OUT (-${splitterConnectorLoss.toFixed(2)} dB)`,
    entityId: spNode?.splitter.id,
  });

  // SEGMENT: Splitter -> ONU Drop Cable
  const dropGps = haversineMeters(spLat, spLng, subCoords.lat, subCoords.lng);
  const dropTotalLoss = round2(dropFiberLoss + dropAnomalyDb);
  const pBeforeOnu = round2(pAfterSplitter - dropTotalLoss);
  const dropStatus: TraceSeverity =
    subscriber.opticalHealth === 'LOS / Critical' || dropAnomalyDb >= 2.2
      ? 'critical'
      : dropAnomalyDb >= 0.9 || pBeforeOnu <= -24.5
        ? 'warning'
        : 'optimal';

  segments.push({
    id: 'seg-splitter-onu',
    fromHopId: splitterHopId,
    toHopId: 'hop-onu',
    label: `Drop Cable (P#${subscriber.splitterPort} → ${subscriber.userId})`,
    cableSpec: `G.657.A1 FTTH Drop · ${wavelengthNm}nm`,
    from: [spLat, spLng],
    to: [subCoords.lat, subCoords.lng],
    midpoint: [(spLat + subCoords.lat) / 2, (spLng + subCoords.lng) / 2],
    otdrMeters: dropMeters,
    gpsMeters: dropGps,
    fiberLossDb: dropFiberLoss,
    anomalyLossDb: dropAnomalyDb,
    totalSegmentLossDb: dropTotalLoss,
    powerStartDbm: pAfterSplitter,
    powerEndDbm: pBeforeOnu,
    status: dropStatus,
  });

  // FINAL HOP: Customer ONU Rosette
  const rosetteLoss = round2(baseRosetteLoss + rosetteAnomalyDb);
  const finalRx = measuredOnuRxDbm;
  const marginToLosDb = round2(finalRx - -28.0);
  const overallStatus: TraceSeverity =
    subscriber.opticalHealth === 'LOS / Critical' || finalRx <= -28.0
      ? 'critical'
      : subscriber.opticalHealth === 'Weak Signal' || finalRx <= -25.0 || excessAnomalyLossDb >= 2.0
        ? 'warning'
        : 'optimal';

  hops.push({
    id: 'hop-onu',
    stepNumber: hops.length + 1,
    kind: 'onu',
    label: `${subscriber.userId} · ${subscriber.fullName}`,
    sublabel: `${subscriber.onuModel} · MAC ${subscriber.onuMac}`,
    lat: subCoords.lat,
    lng: subCoords.lng,
    cumulativeDistanceMeters: cursorDist + dropMeters,
    nodeLossDb: rosetteLoss,
    powerInDbm: pBeforeOnu,
    powerOutDbm: finalRx,
    status: overallStatus,
    spec: `Rosette SC/APC (-${rosetteLoss.toFixed(2)} dB) · Measured Rx ${finalRx.toFixed(2)} dBm`,
    entityId: subscriber.id,
  });

  const totalGpsMeters = segments.reduce((sum, seg) => sum + seg.gpsMeters, 0);

  let diagnosis = `Clean optical path (${totalAttenuationDb.toFixed(2)} dB total loss, +${marginToLosDb.toFixed(1)} dB margin above -28 dBm LOS floor).`;
  if (overallStatus === 'critical') {
    diagnosis =
      linkedTj && linkedTj.status === 'Damaged'
        ? `Critical attenuation (${excessAnomalyLossDb.toFixed(2)} dB excess) — inspect damaged closure ${linkedTj.code} and drop cable into ${subscriber.userId}.`
        : `Critical LOS / severe attenuation (${excessAnomalyLossDb.toFixed(2)} dB excess) — likely macro-bend or broken SC/APC connector on ${dropMeters}m drop cable.`;
  } else if (overallStatus === 'warning') {
    diagnosis = `Elevated attenuation (${excessAnomalyLossDb.toFixed(2)} dB above budget) — clean SC/APC ferrules at ${spNode?.splitter.code || 'splitter'} Port #${subscriber.splitterPort} and ONU rosette.`;
  }

  return {
    subscriber,
    olt: oltNode?.olt || null,
    splitter: spNode?.splitter || null,
    tjClosure: linkedTj,
    wavelengthNm,
    attenuationCoeffPerKm: trunkCoeffPerKm,
    oltTxDbm,
    measuredOnuRxDbm: finalRx,
    theoreticalRxDbm,
    totalAttenuationDb,
    excessAnomalyLossDb,
    marginToLosDb,
    totalOtdrMeters: trunkMeters + dropMeters,
    totalGpsMeters,
    overallStatus,
    diagnosis,
    hops,
    segments,
    splicing,
  };
}

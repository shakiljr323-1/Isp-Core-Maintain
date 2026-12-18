import type {
  BackboneRoute,
  FieldAsset,
  OltDevice,
  OpticalSplitter,
  Subscriber,
} from '../types';
import {
  DHAKA_DEFAULT_CENTER,
  getOltCoords,
  getSplitterPortStats,
  getSubscriberCoords,
  haversineMeters,
  isValidLatLng,
} from './geo';

export interface Tia598Color {
  index: number;
  name: string;
  hex: string;
  textHex: string;
}

export const TIA_598_COLORS: Tia598Color[] = [
  { index: 1, name: 'Blue', hex: '#2563eb', textHex: '#ffffff' },
  { index: 2, name: 'Orange', hex: '#f97316', textHex: '#ffffff' },
  { index: 3, name: 'Green', hex: '#16a34a', textHex: '#ffffff' },
  { index: 4, name: 'Brown', hex: '#92400e', textHex: '#ffffff' },
  { index: 5, name: 'Slate', hex: '#64748b', textHex: '#ffffff' },
  { index: 6, name: 'White', hex: '#f8fafc', textHex: '#0f172a' },
  { index: 7, name: 'Red', hex: '#dc2626', textHex: '#ffffff' },
  { index: 8, name: 'Black', hex: '#1e293b', textHex: '#f8fafc' },
  { index: 9, name: 'Yellow', hex: '#eab308', textHex: '#0f172a' },
  { index: 10, name: 'Violet', hex: '#9333ea', textHex: '#ffffff' },
  { index: 11, name: 'Rose', hex: '#ec4899', textHex: '#ffffff' },
  { index: 12, name: 'Aqua', hex: '#06b6d4', textHex: '#0f172a' },
];

export interface ImportedGeoFeature {
  id: string;
  name: string;
  description?: string;
  geometryType: 'Point' | 'LineString';
  coordinates: Array<{ lat: number; lng: number }>;
  lengthMeters: number;
  sourceFile: string;
}

export interface FtthBomRates {
  dropCablePerMeterBdt: number;
  fastConnectorEachBdt: number;
  sHookClampEachBdt: number;
  spliceSleeveEachBdt: number;
  onuUnitBdt: number;
  installLaborBdt: number;
  routeFactor: number;
}

export const DEFAULT_FTTH_BOM_RATES: FtthBomRates = {
  dropCablePerMeterBdt: 14,
  fastConnectorEachBdt: 95,
  sHookClampEachBdt: 35,
  spliceSleeveEachBdt: 15,
  onuUnitBdt: 1350,
  installLaborBdt: 400,
  routeFactor: 1.25,
};

export interface SplitterFeasibilityCandidate {
  splitter: OpticalSplitter;
  olt: OltDevice | null;
  lat: number;
  lng: number;
  straightMeters: number;
  routedDropMeters: number;
  usedPorts: number;
  totalPorts: number;
  freePorts: number;
  predictedRxDbm: number;
  marginAboveLosDb: number;
  feasible: boolean;
  verdict: 'Feasible' | 'Marginal Signal' | 'No Free Port' | 'Over Optical Budget';
}

export interface FtthFeasibilityResult {
  targetLat: number;
  targetLng: number;
  bestCandidate: SplitterFeasibilityCandidate | null;
  candidates: SplitterFeasibilityCandidate[];
  bom: {
    dropMeters: number;
    dropCableCostBdt: number;
    fastConnectorCount: number;
    fastConnectorCostBdt: number;
    clampCount: number;
    clampCostBdt: number;
    spliceSleeveCount: number;
    spliceSleeveCostBdt: number;
    onuCostBdt: number;
    installLaborBdt: number;
    totalBdt: number;
  } | null;
}

function getSplitterInsertionLoss(ratio?: string): number {
  const clean = (ratio || '1:16').trim();
  if (clean.includes('1:2')) return 3.8;
  if (clean.includes('1:4')) return 7.3;
  if (clean.includes('1:8')) return 10.5;
  if (clean.includes('1:32')) return 17.1;
  if (clean.includes('1:64')) return 20.5;
  return 13.8;
}

export function evaluateFtthFeasibility(
  targetLat: number,
  targetLng: number,
  splitters: OpticalSplitter[],
  subscribers: Subscriber[],
  olts: OltDevice[],
  rates: FtthBomRates = DEFAULT_FTTH_BOM_RATES
): FtthFeasibilityResult {
  const oltById = new Map<string, OltDevice>();
  olts.forEach((o) => oltById.set(o.id, o));

  const candidates: SplitterFeasibilityCandidate[] = splitters
    .map((sp, idx) => {
      const lat = isValidLatLng(sp.latitude, sp.longitude)
        ? sp.latitude
        : DHAKA_DEFAULT_CENTER.lat + idx * 0.004;
      const lng = isValidLatLng(sp.latitude, sp.longitude)
        ? sp.longitude
        : DHAKA_DEFAULT_CENTER.lng + idx * 0.004;

      const straightMeters = Math.max(10, Math.round(haversineMeters(targetLat, targetLng, lat, lng)));
      const routedDropMeters = Math.max(15, Math.round(straightMeters * rates.routeFactor));
      const stats = getSplitterPortStats(sp, subscribers);
      const olt = oltById.get(sp.oltId) || olts[0] || null;
      const oltTx = olt?.txPowerDbm ?? 5.0;
      const trunkKm = Math.max(0.15, sp.trunkDistanceKm || 0.65);

      // Standard GPON 1490nm budget: Trunk 0.35 dB/km + Splitter PLC + Drop 0.40 dB/km + 4 SC connectors (1.15 dB) + 2 splices (0.16 dB)
      const trunkLoss = trunkKm * 0.35;
      const splitterLoss = getSplitterInsertionLoss(sp.ratio);
      const dropLoss = (routedDropMeters / 1000) * 0.4;
      const passiveLoss = 1.15 + 0.16;
      const predictedRxDbm = Number((oltTx - trunkLoss - splitterLoss - dropLoss - passiveLoss).toFixed(2));
      const marginAboveLosDb = Number((predictedRxDbm - -28.0).toFixed(2));

      let verdict: SplitterFeasibilityCandidate['verdict'] = 'Feasible';
      if (stats.free <= 0) {
        verdict = 'No Free Port';
      } else if (predictedRxDbm <= -27.0 || routedDropMeters > 950) {
        verdict = 'Over Optical Budget';
      } else if (predictedRxDbm <= -25.0 || routedDropMeters > 450) {
        verdict = 'Marginal Signal';
      }

      return {
        splitter: sp,
        olt,
        lat,
        lng,
        straightMeters,
        routedDropMeters,
        usedPorts: stats.used,
        totalPorts: stats.total,
        freePorts: stats.free,
        predictedRxDbm,
        marginAboveLosDb,
        feasible: stats.free > 0 && predictedRxDbm > -27.0 && routedDropMeters <= 950,
        verdict,
      };
    })
    .sort((a, b) => {
      // Prioritize splitters with free ports, then nearest distance
      if (a.freePorts > 0 && b.freePorts === 0) return -1;
      if (a.freePorts === 0 && b.freePorts > 0) return 1;
      return a.straightMeters - b.straightMeters;
    });

  const bestCandidate = candidates[0] || null;
  if (!bestCandidate) {
    return { targetLat, targetLng, bestCandidate: null, candidates: [], bom: null };
  }

  const dropMeters = bestCandidate.routedDropMeters;
  const dropCableCostBdt = Math.round(dropMeters * rates.dropCablePerMeterBdt);
  const fastConnectorCount = 2;
  const fastConnectorCostBdt = fastConnectorCount * rates.fastConnectorEachBdt;
  const clampCount = Math.max(2, Math.ceil(dropMeters / 35) + 1);
  const clampCostBdt = clampCount * rates.sHookClampEachBdt;
  const spliceSleeveCount = 2;
  const spliceSleeveCostBdt = spliceSleeveCount * rates.spliceSleeveEachBdt;
  const onuCostBdt = rates.onuUnitBdt;
  const installLaborBdt = rates.installLaborBdt;
  const totalBdt =
    dropCableCostBdt +
    fastConnectorCostBdt +
    clampCostBdt +
    spliceSleeveCostBdt +
    onuCostBdt +
    installLaborBdt;

  return {
    targetLat,
    targetLng,
    bestCandidate,
    candidates,
    bom: {
      dropMeters,
      dropCableCostBdt,
      fastConnectorCount,
      fastConnectorCostBdt,
      clampCount,
      clampCostBdt,
      spliceSleeveCount,
      spliceSleeveCostBdt,
      onuCostBdt,
      installLaborBdt,
      totalBdt,
    },
  };
}

function escapeXml(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

export function buildNetworkKml(params: {
  olts: OltDevice[];
  splitters: OpticalSplitter[];
  subscribers: Subscriber[];
  fieldAssets?: FieldAsset[];
  backboneRoutes?: BackboneRoute[];
}): string {
  const { olts, splitters, subscribers, fieldAssets = [], backboneRoutes = [] } = params;
  const oltMap = new Map<string, { olt: OltDevice; lat: number; lng: number }>();
  olts.forEach((o, i) => {
    const c = getOltCoords(o, i);
    oltMap.set(o.id, { olt: o, lat: c.lat, lng: c.lng });
  });

  const spMap = new Map<string, { sp: OpticalSplitter; lat: number; lng: number }>();
  splitters.forEach((sp, i) => {
    const valid = isValidLatLng(sp.latitude, sp.longitude);
    spMap.set(sp.id, {
      sp,
      lat: valid ? sp.latitude : DHAKA_DEFAULT_CENTER.lat + i * 0.004,
      lng: valid ? sp.longitude : DHAKA_DEFAULT_CENTER.lng + i * 0.004,
    });
  });

  const oltPlacemarks = olts
    .map((o) => {
      const c = oltMap.get(o.id)!;
      return `      <Placemark>
        <name>${escapeXml(o.name)}</name>
        <description>${escapeXml(`${o.vendor} ${o.model} | IP ${o.ipAddress} | Tx +${o.txPowerDbm} dBm`)}</description>
        <styleUrl>#oltStyle</styleUrl>
        <Point><coordinates>${c.lng},${c.lat},0</coordinates></Point>
      </Placemark>`;
    })
    .join('\n');

  const splitterPlacemarks = splitters
    .map((sp) => {
      const c = spMap.get(sp.id)!;
      const stats = getSplitterPortStats(sp, subscribers);
      return `      <Placemark>
        <name>${escapeXml(sp.code)} (${escapeXml(sp.ratio)})</name>
        <description>${escapeXml(`${sp.locationAddress} | Ports ${stats.used}/${stats.total} (${stats.free} free) | Trunk ${sp.trunkDistanceKm} km`)}</description>
        <styleUrl>#splitterStyle</styleUrl>
        <Point><coordinates>${c.lng},${c.lat},0</coordinates></Point>
      </Placemark>`;
    })
    .join('\n');

  const tjPlacemarks = fieldAssets
    .filter((a) => isValidLatLng(a.latitude, a.longitude))
    .map(
      (a) => `      <Placemark>
        <name>${escapeXml(a.code)} (${escapeXml(a.kind)})</name>
        <description>${escapeXml(`${a.name} | ${a.coreCount}-Core | ${a.status}`)}</description>
        <styleUrl>#tjStyle</styleUrl>
        <Point><coordinates>${a.longitude},${a.latitude},0</coordinates></Point>
      </Placemark>`
    )
    .join('\n');

  const dropLines = subscribers
    .map((sub, idx) => {
      const sp = spMap.get(sub.splitterId);
      const subCoord = getSubscriberCoords(sub, sp?.sp, idx);
      if (!sp) return '';
      return `      <Placemark>
        <name>${escapeXml(`${sub.userId} - ${sub.fullName}`)}</name>
        <description>${escapeXml(`Port #${sub.splitterPort} | Rx ${sub.onuRxDbm} dBm (${sub.opticalHealth}) | Drop ${sub.splitterToOnuMeters}m`)}</description>
        <styleUrl>#dropLineStyle</styleUrl>
        <LineString>
          <tessellate>1</tessellate>
          <coordinates>${sp.lng},${sp.lat},0 ${subCoord.lng},${subCoord.lat},0</coordinates>
        </LineString>
      </Placemark>`;
    })
    .filter(Boolean)
    .join('\n');

  const backboneLines = backboneRoutes
    .filter((r) => Array.isArray(r.waypoints) && r.waypoints.length >= 2)
    .map((r) => {
      const coords = r.waypoints.map((w) => `${w.lng},${w.lat},0`).join(' ');
      return `      <Placemark>
        <name>${escapeXml(r.name)}</name>
        <description>${escapeXml(`${r.carrier} | ${r.capacityGbps} Gbps | ${r.distanceKm} km | ${r.status}`)}</description>
        <styleUrl>#backboneLineStyle</styleUrl>
        <LineString>
          <tessellate>1</tessellate>
          <coordinates>${coords}</coordinates>
        </LineString>
      </Placemark>`;
    })
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<kml xmlns="http://www.opengis.net/kml/2.2">
  <Document>
    <name>FiberCore FTTx &amp; Backbone GIS Export</name>
    <description>Generated ${new Date().toISOString()} — OLTs, Optical Splitters, TJ Boxes, FTTH Drop Spans &amp; Backbone Routes</description>
    <Style id="oltStyle"><IconStyle><color>ffefaa00</color><scale>1.2</scale></IconStyle></Style>
    <Style id="splitterStyle"><IconStyle><color>ff22d3ee</color><scale>1.1</scale></IconStyle></Style>
    <Style id="tjStyle"><IconStyle><color>ff818cf8</color><scale>1.0</scale></IconStyle></Style>
    <Style id="dropLineStyle"><LineStyle><color>ff10b981</color><width>2.5</width></LineStyle></Style>
    <Style id="backboneLineStyle"><LineStyle><color>ff06b6d4</color><width>4</width></LineStyle></Style>
    <Folder>
      <name>OLT Headends (${olts.length})</name>
${oltPlacemarks}
    </Folder>
    <Folder>
      <name>Optical Splitters (${splitters.length})</name>
${splitterPlacemarks}
    </Folder>
    <Folder>
      <name>TJ Boxes &amp; Field Assets (${fieldAssets.length})</name>
${tjPlacemarks}
    </Folder>
    <Folder>
      <name>FTTH Drop Spans (${subscribers.length})</name>
${dropLines}
    </Folder>
    <Folder>
      <name>Backbone Fiber Routes (${backboneRoutes.length})</name>
${backboneLines}
    </Folder>
  </Document>
</kml>`;
}

export function buildNetworkGeoJson(params: {
  olts: OltDevice[];
  splitters: OpticalSplitter[];
  subscribers: Subscriber[];
  fieldAssets?: FieldAsset[];
  backboneRoutes?: BackboneRoute[];
}): string {
  const { olts, splitters, subscribers, fieldAssets = [], backboneRoutes = [] } = params;
  const features: Array<Record<string, unknown>> = [];

  olts.forEach((o, i) => {
    const c = getOltCoords(o, i);
    features.push({
      type: 'Feature',
      properties: { kind: 'OLT', id: o.id, name: o.name, vendor: o.vendor, txPowerDbm: o.txPowerDbm },
      geometry: { type: 'Point', coordinates: [c.lng, c.lat] },
    });
  });

  const spMap = new Map<string, { sp: OpticalSplitter; lat: number; lng: number }>();
  splitters.forEach((sp, i) => {
    const valid = isValidLatLng(sp.latitude, sp.longitude);
    const lat = valid ? sp.latitude : DHAKA_DEFAULT_CENTER.lat + i * 0.004;
    const lng = valid ? sp.longitude : DHAKA_DEFAULT_CENTER.lng + i * 0.004;
    spMap.set(sp.id, { sp, lat, lng });
    const stats = getSplitterPortStats(sp, subscribers);
    features.push({
      type: 'Feature',
      properties: {
        kind: 'OpticalSplitter',
        id: sp.id,
        code: sp.code,
        ratio: sp.ratio,
        locationAddress: sp.locationAddress,
        usedPorts: stats.used,
        freePorts: stats.free,
      },
      geometry: { type: 'Point', coordinates: [lng, lat] },
    });
  });

  fieldAssets.forEach((a) => {
    if (!isValidLatLng(a.latitude, a.longitude)) return;
    features.push({
      type: 'Feature',
      properties: { kind: a.kind, id: a.id, code: a.code, name: a.name, coreCount: a.coreCount },
      geometry: { type: 'Point', coordinates: [a.longitude, a.latitude] },
    });
  });

  subscribers.forEach((sub, idx) => {
    const sp = spMap.get(sub.splitterId);
    const c = getSubscriberCoords(sub, sp?.sp, idx);
    features.push({
      type: 'Feature',
      properties: {
        kind: 'ONU',
        userId: sub.userId,
        fullName: sub.fullName,
        onuRxDbm: sub.onuRxDbm,
        opticalHealth: sub.opticalHealth,
        splitterPort: sub.splitterPort,
      },
      geometry: { type: 'Point', coordinates: [c.lng, c.lat] },
    });
    if (sp) {
      features.push({
        type: 'Feature',
        properties: { kind: 'DropCable', userId: sub.userId, dropMeters: sub.splitterToOnuMeters },
        geometry: {
          type: 'LineString',
          coordinates: [
            [sp.lng, sp.lat],
            [c.lng, c.lat],
          ],
        },
      });
    }
  });

  backboneRoutes.forEach((r) => {
    if (!Array.isArray(r.waypoints) || r.waypoints.length < 2) return;
    features.push({
      type: 'Feature',
      properties: {
        kind: 'BackboneRoute',
        id: r.id,
        name: r.name,
        carrier: r.carrier,
        capacityGbps: r.capacityGbps,
      },
      geometry: {
        type: 'LineString',
        coordinates: r.waypoints.map((w) => [w.lng, w.lat]),
      },
    });
  });

  return JSON.stringify(
    {
      type: 'FeatureCollection',
      name: 'FiberCore_FTTx_GIS_Export',
      generatedAt: new Date().toISOString(),
      features,
    },
    null,
    2
  );
}

function computePolylineMeters(coords: Array<{ lat: number; lng: number }>): number {
  let total = 0;
  for (let i = 1; i < coords.length; i++) {
    total += haversineMeters(coords[i - 1].lat, coords[i - 1].lng, coords[i].lat, coords[i].lng);
  }
  return Math.round(total);
}

export function parseImportedGeoFile(fileName: string, content: string): ImportedGeoFeature[] {
  const trimmed = content.trim();
  const features: ImportedGeoFeature[] = [];

  if (trimmed.startsWith('{') || fileName.toLowerCase().endsWith('.geojson') || fileName.toLowerCase().endsWith('.json')) {
    const parsed = JSON.parse(trimmed);
    const list =
      parsed?.type === 'FeatureCollection' && Array.isArray(parsed.features)
        ? parsed.features
        : parsed?.type === 'Feature'
          ? [parsed]
          : [];

    list.forEach((feat: Record<string, unknown>, idx: number) => {
      const props = (feat.properties as Record<string, unknown>) || {};
      const geom = (feat.geometry as Record<string, unknown>) || {};
      const name = String(props.name || props.code || props.title || `Survey Feature #${idx + 1}`);
      const description = props.description ? String(props.description) : undefined;

      if (geom.type === 'Point' && Array.isArray(geom.coordinates) && geom.coordinates.length >= 2) {
        const lng = Number(geom.coordinates[0]);
        const lat = Number(geom.coordinates[1]);
        if (isValidLatLng(lat, lng)) {
          features.push({
            id: `imp-pt-${Date.now()}-${idx}`,
            name,
            description,
            geometryType: 'Point',
            coordinates: [{ lat, lng }],
            lengthMeters: 0,
            sourceFile: fileName,
          });
        }
      } else if (geom.type === 'LineString' && Array.isArray(geom.coordinates)) {
        const coords = (geom.coordinates as unknown[])
          .map((pair) => {
            if (!Array.isArray(pair) || pair.length < 2) return null;
            const lng = Number(pair[0]);
            const lat = Number(pair[1]);
            return isValidLatLng(lat, lng) ? { lat, lng } : null;
          })
          .filter((c): c is { lat: number; lng: number } => Boolean(c));
        if (coords.length >= 2) {
          features.push({
            id: `imp-ln-${Date.now()}-${idx}`,
            name,
            description,
            geometryType: 'LineString',
            coordinates: coords,
            lengthMeters: computePolylineMeters(coords),
            sourceFile: fileName,
          });
        }
      }
    });

    return features;
  }

  // Parse Google Earth KML XML
  const parser = new DOMParser();
  const xml = parser.parseFromString(trimmed, 'text/xml');
  const placemarks = Array.from(xml.getElementsByTagName('Placemark'));

  placemarks.forEach((pm, idx) => {
    const name = pm.getElementsByTagName('name')[0]?.textContent?.trim() || `KML Feature #${idx + 1}`;
    const description = pm.getElementsByTagName('description')[0]?.textContent?.trim() || undefined;

    const lineNodes = Array.from(pm.getElementsByTagName('LineString'));
    if (lineNodes.length > 0) {
      const coordText = lineNodes[0].getElementsByTagName('coordinates')[0]?.textContent || '';
      const coords = coordText
        .trim()
        .split(/\s+/)
        .map((chunk) => {
          const [lngStr, latStr] = chunk.split(',');
          const lng = Number(lngStr);
          const lat = Number(latStr);
          return isValidLatLng(lat, lng) ? { lat, lng } : null;
        })
        .filter((c): c is { lat: number; lng: number } => Boolean(c));

      if (coords.length >= 2) {
        features.push({
          id: `imp-kml-ln-${Date.now()}-${idx}`,
          name,
          description,
          geometryType: 'LineString',
          coordinates: coords,
          lengthMeters: computePolylineMeters(coords),
          sourceFile: fileName,
        });
      }
      return;
    }

    const pointNodes = Array.from(pm.getElementsByTagName('Point'));
    if (pointNodes.length > 0) {
      const coordText = pointNodes[0].getElementsByTagName('coordinates')[0]?.textContent || '';
      const [lngStr, latStr] = coordText.trim().split(',');
      const lng = Number(lngStr);
      const lat = Number(latStr);
      if (isValidLatLng(lat, lng)) {
        features.push({
          id: `imp-kml-pt-${Date.now()}-${idx}`,
          name,
          description,
          geometryType: 'Point',
          coordinates: [{ lat, lng }],
          lengthMeters: 0,
          sourceFile: fileName,
        });
      }
    }
  });

  return features;
}

export function downloadTextFile(filename: string, content: string, mimeType: string): void {
  const blob = new Blob([content], { type: mimeType });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

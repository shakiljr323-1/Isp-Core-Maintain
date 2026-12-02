import { OltDevice, OpticalSplitter, Subscriber } from '../types';

export const DHAKA_DEFAULT_CENTER = { lat: 23.8103, lng: 90.4125 };

const EARTH_RADIUS_METERS = 6371000;

export function isValidLatLng(lat: unknown, lng: unknown): boolean {
  const la = Number(lat);
  const lo = Number(lng);
  return (
    Number.isFinite(la) &&
    Number.isFinite(lo) &&
    la >= -90 &&
    la <= 90 &&
    lo >= -180 &&
    lo <= 180 &&
    !(la === 0 && lo === 0)
  );
}

/**
 * Great-circle Haversine distance in meters between two WGS84 lat/lng coordinates.
 */
export function haversineMeters(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(EARTH_RADIUS_METERS * c);
}

export function formatDistanceMeters(meters: number): string {
  if (!Number.isFinite(meters) || meters < 0) return '0m';
  if (meters >= 1000) {
    return `${(meters / 1000).toFixed(2)} km`;
  }
  return `${Math.round(meters)}m`;
}

export interface SplitterPortStats {
  totalPorts: number;
  occupiedCount: number;
  freeCount: number;
  total: number;
  used: number;
  free: number;
  isFull: boolean;
  occupiedByPort: Map<number, Subscriber>;
  occupiedPorts: Map<number, Subscriber>;
  freePorts: number[];
  connectedSubscribers: Subscriber[];
}

export function getSplitterPortStats(
  splitter: OpticalSplitter,
  subscribers: Subscriber[],
  excludeSubscriberId?: string | null
): SplitterPortStats {
  const totalPorts =
    splitter.totalPorts ||
    (splitter.ratio === '1:8' ? 8 : splitter.ratio === '1:32' ? 32 : 16);
  const connectedSubscribers = subscribers.filter(
    (s) => s.splitterId === splitter.id && s.id !== excludeSubscriberId
  );

  const occupiedByPort = new Map<number, Subscriber>();
  connectedSubscribers.forEach((sub) => {
    let port = Math.max(1, Math.min(totalPorts, Math.round(sub.splitterPort || 1)));
    while (occupiedByPort.has(port) && port < totalPorts) {
      port += 1;
    }
    if (!occupiedByPort.has(port)) {
      occupiedByPort.set(port, sub);
    }
  });

  const freePorts: number[] = [];
  for (let p = 1; p <= totalPorts; p++) {
    if (!occupiedByPort.has(p)) freePorts.push(p);
  }

  const occupiedCount = connectedSubscribers.length;
  const freeCount = Math.max(0, totalPorts - occupiedCount);
  return {
    totalPorts,
    occupiedCount,
    freeCount,
    total: totalPorts,
    used: occupiedCount,
    free: freeCount,
    isFull: freeCount === 0,
    occupiedByPort,
    occupiedPorts: occupiedByPort,
    freePorts,
    connectedSubscribers,
  };
}

export interface RankedSplitter {
  splitter: OpticalSplitter;
  distanceMeters: number;
  stats: SplitterPortStats;
}

export function rankSplittersByDistance(
  splitters: OpticalSplitter[],
  subscribers: Subscriber[],
  lat: number,
  lng: number,
  excludeSubscriberId?: string | null
): RankedSplitter[] {
  const validCustomer = isValidLatLng(lat, lng);
  return splitters
    .map((splitter) => {
      const distanceMeters =
        validCustomer && isValidLatLng(splitter.latitude, splitter.longitude)
          ? haversineMeters(lat, lng, splitter.latitude, splitter.longitude)
          : Math.round((splitter.trunkDistanceKm || 1) * 1000);
      const stats = getSplitterPortStats(splitter, subscribers, excludeSubscriberId);
      return { splitter, distanceMeters, stats };
    })
    .sort((a, b) => a.distanceMeters - b.distanceMeters);
}

const DEFAULT_OLT_COORDS: Record<string, { lat: number; lng: number }> = {
  'olt-vsol-01': { lat: 23.8069, lng: 90.3687 },
  'olt-bdcom-02': { lat: 23.7937, lng: 90.4066 },
  'olt-tbs-03': { lat: 23.8721, lng: 90.3911 },
};

export function getOltCoords(olt: OltDevice, fallbackIdx = 0): { lat: number; lng: number } {
  if (isValidLatLng(olt.latitude, olt.longitude)) {
    return { lat: olt.latitude!, lng: olt.longitude! };
  }
  if (DEFAULT_OLT_COORDS[olt.id]) {
    return DEFAULT_OLT_COORDS[olt.id];
  }
  return {
    lat: 23.8103 + fallbackIdx * 0.014,
    lng: 90.4125 - fallbackIdx * 0.012,
  };
}

export function getSubscriberCoords(
  sub: Subscriber,
  splitter?: OpticalSplitter | null,
  fallbackIdx = 0
): { lat: number; lng: number; isEstimated: boolean } {
  if (isValidLatLng(sub.latitude, sub.longitude)) {
    return { lat: sub.latitude!, lng: sub.longitude!, isEstimated: false };
  }
  const baseLat = splitter?.latitude ?? DHAKA_DEFAULT_CENTER.lat;
  const baseLng = splitter?.longitude ?? DHAKA_DEFAULT_CENTER.lng;
  const angle = (sub.splitterPort || fallbackIdx + 1) * 1.15;
  const meters = Math.max(85, Math.min(900, sub.splitterToOnuMeters || 240));
  const dLat = (meters * Math.cos(angle)) / 111320;
  const dLng = (meters * Math.sin(angle)) / (111320 * Math.cos((baseLat * Math.PI) / 180));
  return {
    lat: Number((baseLat + dLat).toFixed(6)),
    lng: Number((baseLng + dLng).toFixed(6)),
    isEstimated: true,
  };
}

import type {
  BillingCycleConfig,
  MikrotikRouter,
  OltDevice,
  PopStation,
  RadiusSessionLog,
  StaffAccount,
  Subscriber,
} from '../types';

export type SubscriberMatrixStatusFilter =
  | 'all'
  | 'ok'
  | 'online'
  | 'unpaid'
  | 'expired'
  | 'expired-unlocked'
  | 'free'
  | 'locked'
  | 'no-nid'
  | 'grace'
  | 'unverified'
  | 'disabled';

export interface SubscriberDirectoryDrilldown {
  popId?: string;
  popName?: string;
  statusFilter?: SubscriberMatrixStatusFilter;
  sourceLabel?: string;
}

export interface EnrichedSubscriberRecord {
  subscriber: Subscriber;
  popId: string;
  popName: string;
  popZone: string;
  isOnline: boolean;
  isOkActive: boolean;
  isUnpaid: boolean;
  isExpired: boolean;
  isExpiredUnlocked: boolean;
  isFree: boolean;
  isLocked: boolean;
  isNoNidBlocked: boolean;
  isGrace: boolean;
  isUnverified: boolean;
  isDisabled: boolean;
  expiryState: 'valid' | 'expiring' | 'expired';
  daysUntilExpiry: number;
  displayStatus: 'Active' | 'Expired' | 'Locked' | 'Disabled' | 'Grace';
  lastLogoutAt: string;
  flatLevel: string;
  houseSector: string;
}

export interface PopZoneMatrixRow {
  popId: string;
  code: string;
  popName: string;
  zone: string;
  city: string;
  isFttx: boolean;
  billCycleLabel: string;
  status: PopStation['status'];
  upsBackupHours: number;
  capacityLabel: string;
  latencyMs: number;
  routerName: string;
  routerIp: string;
  routerStatus: string;
  routerCpuLoad: number;
  olts: Array<{ id: string; name: string; vendor: string; status: string; activeOnus: number; totalPonPorts: number }>;
  zoneLeadName: string;
  zoneLeadPhone: string;
  zoneLeadCode: string;
  total: number;
  okActive: number;
  online: number;
  unpaid: number;
  expired: number;
  expiredUnlocked: number;
  free: number;
  locked: number;
  noNidBlocked: number;
  grace: number;
  unverified: number;
  disabled: number;
  totalDueBdt: number;
  highUnpaidAlert: boolean;
}

export const MATRIX_STATUS_LABELS: Record<SubscriberMatrixStatusFilter, string> = {
  all: 'All Subscribers',
  ok: 'OK (Active)',
  online: 'Online (Live PPPoE)',
  unpaid: 'Unpaid Dues',
  expired: 'Expired',
  'expired-unlocked': 'Expired (Unlocked)',
  free: 'Free / Promo',
  locked: 'Locked (Due Cut)',
  'no-nid': 'No NID Blocked',
  grace: 'Grace Period',
  unverified: 'Unverified KYC',
  disabled: 'Disabled',
};

function startOfDayMs(dateStr?: string): number {
  if (!dateStr) return Date.now();
  const parsed = Date.parse(dateStr);
  if (!Number.isFinite(parsed)) return Date.now();
  const d = new Date(parsed);
  return new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
}

function splitSubscriberAddress(address: string): { flatLevel: string; houseSector: string } {
  const clean = (address || '').trim();
  if (!clean) return { flatLevel: 'Unit N/A', houseSector: 'Unassigned Sector' };
  const parts = clean.split(',').map((p) => p.trim()).filter(Boolean);
  if (parts.length >= 2) {
    return {
      flatLevel: parts[0],
      houseSector: parts.slice(1).join(', '),
    };
  }
  const flatMatch = clean.match(/((?:flat|apt|floor|level|suite)\s*[-#:]?\s*[a-z0-9]+)/i);
  if (flatMatch) {
    const rest = clean.replace(flatMatch[0], '').replace(/^[\s,-]+|[\s,-]+$/g, '');
    return {
      flatLevel: flatMatch[0],
      houseSector: rest || clean,
    };
  }
  return {
    flatLevel: 'Ground / Main',
    houseSector: clean,
  };
}

export function buildEnrichedSubscribers(
  subscribers: Subscriber[],
  popStations: PopStation[],
  sessionLogs: RadiusSessionLog[]
): EnrichedSubscriberRecord[] {
  const popById = new Map<string, PopStation>();
  for (const p of popStations) {
    popById.set(p.id, p);
  }

  // Index latest logout timestamp from RADIUS session logs
  const latestLogoutByUser = new Map<string, string>();
  for (const log of sessionLogs) {
    const key = log.userId || log.pppoeUsername;
    if (!key) continue;
    const candidate = log.stopTime || (log.terminateCause !== 'Online' ? log.startTime : '');
    if (!candidate) continue;
    const prev = latestLogoutByUser.get(key);
    if (!prev || Date.parse(candidate) > Date.parse(prev)) {
      latestLogoutByUser.set(key, candidate);
    }
  }

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

  return subscribers.map((sub, idx) => {
    const matchedPop =
      (sub.popId ? popById.get(sub.popId) : undefined) ||
      popStations.find((p) => p.routerId === sub.mikrotikId) ||
      popStations[idx % Math.max(1, popStations.length)];

    const popId = matchedPop?.id || sub.popId || 'pop-unassigned';
    const popName = matchedPop?.name || 'Core Distribution POP';
    const popZone = matchedPop?.zone || 'Central Zone';

    const expMs = startOfDayMs(sub.nextBillingDate);
    const daysUntilExpiry = Math.round((expMs - todayStart) / 86_400_000);
    const isFree = sub.monthlyFee <= 0 || /free|demo|complimentary/i.test(sub.packageName);
    const isExpired = !isFree && (daysUntilExpiry < 0 || sub.status === 'Due');
    const isOnline =
      sub.status === 'Active' &&
      (sub.currentRxMbps > 0 ||
        sub.currentTxMbps > 0 ||
        (Boolean(sub.uptime) && !/offline|0s|down/i.test(sub.uptime)));
    const isUnpaid = sub.dueAmount > 0;
    const isLocked =
      sub.status === 'Suspended' &&
      (sub.disconnectReason === 'Payment Due' || sub.dueAmount > 0);
    const isDisabled = sub.status === 'Suspended' && !isLocked;
    const isExpiredUnlocked = isExpired && (sub.status === 'Active' || Boolean(sub.vipPostpaid));
    const isGrace =
      !isLocked &&
      !isDisabled &&
      ((sub.dueAmount > 0 && sub.status === 'Active') || (daysUntilExpiry >= -3 && daysUntilExpiry <= 0 && sub.status === 'Active'));
    const isNoNidBlocked = !sub.nidNumber || sub.nidNumber.trim().length < 8;
    const isUnverified = isNoNidBlocked || !sub.phone || sub.phone.replace(/\D/g, '').length < 10;
    const isOkActive = sub.status === 'Active' && !isUnpaid && !isExpired;

    const expiryState: 'valid' | 'expiring' | 'expired' = isExpired
      ? 'expired'
      : daysUntilExpiry <= 3
        ? 'expiring'
        : 'valid';

    const displayStatus: EnrichedSubscriberRecord['displayStatus'] = isDisabled
      ? 'Disabled'
      : isLocked
        ? 'Locked'
        : isExpired && !isGrace
          ? 'Expired'
          : isGrace
            ? 'Grace'
            : 'Active';

    const loggedOut =
      latestLogoutByUser.get(sub.userId) ||
      latestLogoutByUser.get(sub.pppoeUsername) ||
      sub.reconnectedAt ||
      sub.lastLaserPollAt ||
      sub.createdAt;

    const { flatLevel, houseSector } = splitSubscriberAddress(sub.address);

    return {
      subscriber: sub,
      popId,
      popName,
      popZone,
      isOnline,
      isOkActive,
      isUnpaid,
      isExpired,
      isExpiredUnlocked,
      isFree,
      isLocked,
      isNoNidBlocked,
      isGrace,
      isUnverified,
      isDisabled,
      expiryState,
      daysUntilExpiry,
      displayStatus,
      lastLogoutAt: loggedOut,
      flatLevel,
      houseSector,
    };
  });
}

export function matchesMatrixStatusFilter(
  rec: EnrichedSubscriberRecord,
  filter: SubscriberMatrixStatusFilter
): boolean {
  switch (filter) {
    case 'all':
      return true;
    case 'ok':
      return rec.isOkActive;
    case 'online':
      return rec.isOnline;
    case 'unpaid':
      return rec.isUnpaid;
    case 'expired':
      return rec.isExpired;
    case 'expired-unlocked':
      return rec.isExpiredUnlocked;
    case 'free':
      return rec.isFree;
    case 'locked':
      return rec.isLocked;
    case 'no-nid':
      return rec.isNoNidBlocked;
    case 'grace':
      return rec.isGrace;
    case 'unverified':
      return rec.isUnverified;
    case 'disabled':
      return rec.isDisabled;
    default:
      return true;
  }
}

export function buildPopZoneMatrixRows(
  enriched: EnrichedSubscriberRecord[],
  popStations: PopStation[],
  routers: MikrotikRouter[],
  olts: OltDevice[],
  staff: StaffAccount[],
  billingCycle?: BillingCycleConfig
): PopZoneMatrixRow[] {
  const routerById = new Map(routers.map((r) => [r.id, r]));
  const grouped = new Map<string, EnrichedSubscriberRecord[]>();

  for (const pop of popStations) {
    grouped.set(pop.id, []);
  }
  for (const rec of enriched) {
    const list = grouped.get(rec.popId) || [];
    list.push(rec);
    grouped.set(rec.popId, list);
  }

  const rows: PopZoneMatrixRow[] = [];
  const defaultBillDay = billingCycle?.defaultFixedBillingDay || 7;

  for (const [popId, recs] of grouped.entries()) {
    const pop = popStations.find((p) => p.id === popId);
    const router = pop ? routerById.get(pop.routerId) : routers[0];
    const popOlts = olts.filter(
      (o) =>
        (router && o.uplinkRouterId === router.id) ||
        (pop && o.location?.toLowerCase().includes(pop.zone.toLowerCase())) ||
        recs.some((r) => r.subscriber.oltId === o.id)
    );

    const zoneLead =
      staff.find((s) => s.popId === popId && (s.role === 'engineer' || s.role === 'noc')) ||
      staff.find((s) => pop && s.zone?.toLowerCase().includes(pop.zone.toLowerCase())) ||
      staff.find((s) => s.role === 'engineer' || s.role === 'noc');

    // Compute predominant bill cycle day
    const dayFreq = new Map<number, number>();
    for (const r of recs) {
      const day = r.subscriber.fixedBillingDay || r.subscriber.billingDay || defaultBillDay;
      dayFreq.set(day, (dayFreq.get(day) || 0) + 1);
    }
    let topDay = defaultBillDay;
    let topCount = 0;
    for (const [d, c] of dayFreq.entries()) {
      if (c > topCount) {
        topDay = d;
        topCount = c;
      }
    }

    const total = recs.length;
    const okActive = recs.filter((r) => r.isOkActive).length;
    const online = recs.filter((r) => r.isOnline).length;
    const unpaid = recs.filter((r) => r.isUnpaid).length;
    const expired = recs.filter((r) => r.isExpired).length;
    const expiredUnlocked = recs.filter((r) => r.isExpiredUnlocked).length;
    const free = recs.filter((r) => r.isFree).length;
    const locked = recs.filter((r) => r.isLocked).length;
    const noNidBlocked = recs.filter((r) => r.isNoNidBlocked).length;
    const grace = recs.filter((r) => r.isGrace).length;
    const unverified = recs.filter((r) => r.isUnverified).length;
    const disabled = recs.filter((r) => r.isDisabled).length;
    const totalDueBdt = recs.reduce((sum, r) => sum + Math.max(0, r.subscriber.dueAmount), 0);
    const highUnpaidAlert = unpaid >= 2 || (total > 0 && unpaid / total >= 0.25);

    const isFttx =
      popOlts.length > 0 ||
      (pop?.oltCount || 0) > 0 ||
      recs.some((r) => r.subscriber.ponPort || r.subscriber.onuMac);

    rows.push({
      popId,
      code: pop?.code || popId.toUpperCase().slice(0, 8),
      popName: pop?.name || recs[0]?.popName || 'Core Distribution POP',
      zone: pop?.zone || recs[0]?.popZone || 'Central Zone',
      city: pop?.city || pop?.district || 'Dhaka Metro',
      isFttx,
      billCycleLabel: `Day ${String(topDay).padStart(2, '0')} Monthly`,
      status: pop?.status || 'Online',
      upsBackupHours: pop?.upsBackupHours ?? 8,
      capacityLabel: pop?.capacityLabel || '10G SFP+',
      latencyMs: pop?.latencyMs ?? 2.4,
      routerName: router?.name || pop?.coreRouterName || 'CCR-Core-BNG',
      routerIp: router?.host || '103.112.64.1',
      routerStatus: router?.status || 'Online',
      routerCpuLoad: router?.cpuLoad ?? 28,
      olts: popOlts.map((o) => ({
        id: o.id,
        name: o.name,
        vendor: o.vendor,
        status: o.status,
        activeOnus: o.activeOnus,
        totalPonPorts: o.totalPonPorts,
      })),
      zoneLeadName: zoneLead?.fullName || 'NOC Duty Engineer',
      zoneLeadPhone: zoneLead?.phone || '01700-000000',
      zoneLeadCode: zoneLead?.employeeCode || 'ENG-01',
      total,
      okActive,
      online,
      unpaid,
      expired,
      expiredUnlocked,
      free,
      locked,
      noNidBlocked,
      grace,
      unverified,
      disabled,
      totalDueBdt,
      highUnpaidAlert,
    });
  }

  return rows.sort((a, b) => b.total - a.total);
}

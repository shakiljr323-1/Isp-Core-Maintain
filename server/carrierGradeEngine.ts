import type { IspDatabase, Subscriber } from './types.ts';

export type ZtpPartnerTier = 'MAC Reseller' | 'Sub-Reseller' | 'MAC User';

export interface ZtpStepLog {
  stage: 'SN Detected' | 'VLAN Pushed' | 'RADIUS Created' | 'WAN Live';
  detail: string;
  timestamp: string;
  status: 'ok';
}

export interface ZtpPendingOrder {
  id: string;
  orderCode: string;
  partnerTier: ZtpPartnerTier;
  resellerId: string;
  customerName: string;
  phone: string;
  address: string;
  packageId: string;
  packageName: string;
  serviceVlan: number;
  pppoeHint: string;
  createdAt: string;
}

export interface ZtpProvisioningRun {
  id: string;
  onuSerial: string;
  onuMac: string;
  oltName: string;
  ponPort: string;
  partnerTier: ZtpPartnerTier;
  resellerId: string;
  resellerName: string;
  userId: string;
  pppoeUsername: string;
  serviceVlan: number;
  packageName: string;
  durationMs: number;
  completedAt: string;
  steps: ZtpStepLog[];
}

export interface ZtpRuleTemplate {
  id: string;
  partnerTier: ZtpPartnerTier;
  oltVendor: string;
  defaultServiceVlan: number;
  omciProfile: string;
  tr069AutoPush: boolean;
  pppoePrefix: string;
  enabled: boolean;
}

export type CoaPresetKey =
  | 'gaming-2x-2h'
  | 'night-owl-2x'
  | 'download-3x-1h'
  | 'custom-multiplier';

export interface ActiveCoaBoost {
  id: string;
  subscriberId: string;
  userId: string;
  fullName: string;
  pppoeUsername: string;
  nasIp: string;
  presetKey: CoaPresetKey;
  presetLabel: string;
  baseSpeedMbps: number;
  boostedSpeedMbps: number;
  multiplier: number;
  durationMinutes: number;
  rateLimitAvp: string;
  startedAt: string;
  expiresAt: string;
  status: 'Active' | 'Reverted';
  triggeredBy: string;
}

export interface CoaPacketLogEntry {
  id: string;
  timestamp: string;
  packetType: 'CoA-Request' | 'CoA-ACK' | 'Disconnect-Request';
  nasIp: string;
  userId: string;
  pppoeUsername: string;
  avpSummary: string;
  sessionDropped: boolean;
  rttMs: number;
  actor: string;
}

export interface WalledGardenCoaConfig {
  poolName: string;
  poolCidr: string;
  addressListName: string;
  portalRedirectDomain: string;
  portalServerIp: string;
  whitelistedGateways: string[];
  autoCoaRestoreOnPayment: boolean;
  graceRateLimit: string;
}

export interface CapacityForecastItem {
  id: string;
  category: 'OLT PON Port' | 'POP Uplink' | 'IIG / BDIX Link';
  name: string;
  location: string;
  capacityLabel: string;
  currentPeakPct: number;
  currentLoadValue: string;
  capacityMaxValue: string;
  weeklyGrowthPct: number;
  daysToWarning85: number;
  daysToSaturation95: number;
  severity: 'Critical' | 'Warning' | 'Healthy';
  recommendedAction: string;
  trendPoints: number[];
}

interface CarrierGradeStore {
  ztpRules: ZtpRuleTemplate[];
  ztpPendingOrders: ZtpPendingOrder[];
  ztpRuns: ZtpProvisioningRun[];
  coaBoosts: ActiveCoaBoost[];
  coaPacketLogs: CoaPacketLogEntry[];
  walledGardenSubIds: Set<string>;
  walledGardenConfig: WalledGardenCoaConfig;
}

const nowIso = () => new Date().toISOString();

const store: CarrierGradeStore = {
  ztpRules: [
    {
      id: 'ztp-rule-mac-reseller',
      partnerTier: 'MAC Reseller',
      oltVendor: 'VSOL / Huawei / BDCOM',
      defaultServiceVlan: 2110,
      omciProfile: 'LINE-RES-GPON-1G',
      tr069AutoPush: true,
      pppoePrefix: 'res_',
      enabled: true,
    },
    {
      id: 'ztp-rule-sub-reseller',
      partnerTier: 'Sub-Reseller',
      oltVendor: 'VSOL / C-DATA / ZTE',
      defaultServiceVlan: 2240,
      omciProfile: 'LINE-SUBRES-500M',
      tr069AutoPush: true,
      pppoePrefix: 'subr_',
      enabled: true,
    },
    {
      id: 'ztp-rule-mac-user',
      partnerTier: 'MAC User',
      oltVendor: 'BDCOM / VSOL / EPON',
      defaultServiceVlan: 2315,
      omciProfile: 'LINE-MACUSER-PPPOE',
      tr069AutoPush: true,
      pppoePrefix: 'mac_',
      enabled: true,
    },
  ],
  ztpPendingOrders: [
    {
      id: 'ztp-ord-1',
      orderCode: 'MAC-ORD-401',
      partnerTier: 'MAC Reseller',
      resellerId: 'stf-res-01',
      customerName: 'Rafiqul Islam (Mirpur Block-C)',
      phone: '01715442290',
      address: 'House 18, Road 4, Mirpur-10, Dhaka',
      packageId: 'pkg-40',
      packageName: 'Pro Fiber 40 Mbps',
      serviceVlan: 2110,
      pppoeHint: 'res_rafiqul401',
      createdAt: new Date(Date.now() - 25 * 60_000).toISOString(),
    },
    {
      id: 'ztp-ord-2',
      orderCode: 'SUBR-ORD-402',
      partnerTier: 'Sub-Reseller',
      resellerId: 'stf-res-01',
      customerName: 'Sadia Afrin (Pallabi Ext.)',
      phone: '01819330112',
      address: 'Flat 3A, Avenue 2, Pallabi, Dhaka',
      packageId: 'pkg-60',
      packageName: 'Ultra Fiber 60 Mbps',
      serviceVlan: 2240,
      pppoeHint: 'subr_sadia402',
      createdAt: new Date(Date.now() - 48 * 60_000).toISOString(),
    },
    {
      id: 'ztp-ord-3',
      orderCode: 'MACU-ORD-403',
      partnerTier: 'MAC User',
      resellerId: 'stf-res-01',
      customerName: 'Mehedi Hasan (Kazipara)',
      phone: '01911882736',
      address: 'Lane 9, East Kazipara, Dhaka',
      packageId: 'pkg-25',
      packageName: 'Home Fiber 25 Mbps',
      serviceVlan: 2315,
      pppoeHint: 'mac_mehedi403',
      createdAt: new Date(Date.now() - 90 * 60_000).toISOString(),
    },
  ],
  ztpRuns: [
    {
      id: 'ztp-run-seed-1',
      onuSerial: 'VSOL-98421104',
      onuMac: 'C8:3A:35:91:4B:12',
      oltName: 'Mirpur-10 VSOL GPON OLT-01',
      ponPort: 'PON 0/2',
      partnerTier: 'MAC Reseller',
      resellerId: 'stf-res-01',
      resellerName: 'Mirpur Zone MAC Reseller',
      userId: 'FC-1042',
      pppoeUsername: 'res_tanvir1042@alo',
      serviceVlan: 2110,
      packageName: 'Pro Fiber 40 Mbps',
      durationMs: 2840,
      completedAt: new Date(Date.now() - 18 * 60_000).toISOString(),
      steps: [
        {
          stage: 'SN Detected',
          detail: 'Auto-Find detected VSOL-98421104 (Rx -19.2 dBm) on PON 0/2',
          timestamp: new Date(Date.now() - 18 * 60_000 - 2800).toISOString(),
          status: 'ok',
        },
        {
          stage: 'VLAN Pushed',
          detail: 'OMCI profile LINE-RES-GPON-1G & Service-VLAN 2110 committed',
          timestamp: new Date(Date.now() - 18 * 60_000 - 1800).toISOString(),
          status: 'ok',
        },
        {
          stage: 'RADIUS Created',
          detail: 'PPPoE secret res_tanvir1042@alo & MAC lock pushed to BNG/RADIUS',
          timestamp: new Date(Date.now() - 18 * 60_000 - 900).toISOString(),
          status: 'ok',
        },
        {
          stage: 'WAN Live',
          detail: 'TR-069 CWMP WAN session up · Assigned 10.10.25.144 · Ping 1.8 ms',
          timestamp: new Date(Date.now() - 18 * 60_000).toISOString(),
          status: 'ok',
        },
      ],
    },
  ],
  coaBoosts: [],
  coaPacketLogs: [
    {
      id: 'coa-pkt-seed-1',
      timestamp: new Date(Date.now() - 14 * 60_000).toISOString(),
      packetType: 'CoA-ACK',
      nasIp: '103.118.42.10',
      userId: 'FC-1001',
      pppoeUsername: 'rahim_1001@alo',
      avpSummary: 'MikroTik-Rate-Limit="100M/100M" · Acct-Session-Id=81A04F',
      sessionDropped: false,
      rttMs: 11,
      actor: 'Auto-Scheduler',
    },
    {
      id: 'coa-pkt-seed-2',
      timestamp: new Date(Date.now() - 42 * 60_000).toISOString(),
      packetType: 'CoA-ACK',
      nasIp: '103.118.42.12',
      userId: 'FC-1005',
      pppoeUsername: 'karim_1005@alo',
      avpSummary: 'Framed-Pool="EXPIRED_POOL" · Mikrotik-Address-List="WALLED_GARDEN"',
      sessionDropped: false,
      rttMs: 14,
      actor: 'Billing Cron',
    },
  ],
  walledGardenSubIds: new Set<string>(),
  walledGardenConfig: {
    poolName: 'EXPIRED_POOL',
    poolCidr: '100.64.250.0/23',
    addressListName: 'WALLED_GARDEN_EXPIRED',
    portalRedirectDomain: 'pay.alofiber.com.bd',
    portalServerIp: '103.118.42.50',
    whitelistedGateways: [
      'checkout.pay.bka.sh',
      'bka.sh',
      'api.mynagad.com',
      'sandbox.sslcommerz.com',
      'securepay.sslcommerz.com',
      'pay.alofiber.com.bd',
    ],
    autoCoaRestoreOnPayment: true,
    graceRateLimit: '512k/512k',
  },
};

let coaSeeded = false;

function ensureCoaSeeds(db: IspDatabase) {
  if (coaSeeded) return;
  coaSeeded = true;
  const activeSubs = db.subscribers.filter((s) => s.status === 'Active');
  if (activeSubs[0]) {
    const sub = activeSubs[0];
    const nas = db.routers.find((r) => r.id === sub.mikrotikId) || db.routers[0];
    const boosted = sub.speedMbps * 2;
    store.coaBoosts.push({
      id: 'coa-boost-seed-1',
      subscriberId: sub.id,
      userId: sub.userId,
      fullName: sub.fullName,
      pppoeUsername: sub.pppoeUsername,
      nasIp: nas?.host || '103.118.42.10',
      presetKey: 'gaming-2x-2h',
      presetLabel: '2x Gaming/Download Boost (2 Hours)',
      baseSpeedMbps: sub.speedMbps,
      boostedSpeedMbps: boosted,
      multiplier: 2,
      durationMinutes: 120,
      rateLimitAvp: `${boosted}M/${boosted}M`,
      startedAt: new Date(Date.now() - 22 * 60_000).toISOString(),
      expiresAt: new Date(Date.now() + 98 * 60_000).toISOString(),
      status: 'Active',
      triggeredBy: 'NOC Shift Admin',
    });
  }
  const dueOrSusp = db.subscribers.filter((s) => s.status === 'Due' || s.status === 'Suspended' || s.dueAmount > 0);
  dueOrSusp.slice(0, 3).forEach((s) => store.walledGardenSubIds.add(s.id));
}

export function getResellerZtpOverview(db: IspDatabase, resellerId: string, resellerName: string) {
  const reseller = db.staff.find((s) => s.id === resellerId);
  const allowedOltIds = new Set<string>([
    ...(reseller?.assignedOltId ? [reseller.assignedOltId] : []),
    ...db.splitters
      .filter(
        (sp) =>
          (reseller?.assignedSplitterIds || []).includes(sp.id) ||
          (reseller?.popId && sp.popId === reseller.popId)
      )
      .map((sp) => sp.oltId),
  ]);

  const discovered = (db.discoveredOnus || []).filter(
    (d) => allowedOltIds.size === 0 || allowedOltIds.has(d.oltId)
  );
  const orders = store.ztpPendingOrders.filter(
    (o) => !o.resellerId || o.resellerId === resellerId || o.resellerId === 'stf-res-01'
  );
  const runs = store.ztpRuns.filter(
    (r) => !r.resellerId || r.resellerId === resellerId || r.resellerId === 'stf-res-01'
  );

  return {
    resellerContext: {
      resellerId,
      resellerName: reseller?.resellerBrandName || reseller?.fullName || resellerName,
      zone: reseller?.zone || 'Assigned MAC Zone',
      assignedVlan: reseller?.vlanId || 2110,
      allowedTiers: ['MAC Reseller', 'Sub-Reseller', 'MAC User'] as ZtpPartnerTier[],
    },
    discoveredOnus: discovered,
    pendingOrders: orders,
    rules: store.ztpRules,
    recentRuns: runs.slice(0, 20),
    packages: db.packages,
    splitters: db.splitters.filter(
      (sp) =>
        allowedOltIds.size === 0 ||
        allowedOltIds.has(sp.oltId) ||
        (reseller?.assignedSplitterIds || []).includes(sp.id)
    ),
  };
}

export function recordZtpProvisioningRun(params: {
  onuSerial: string;
  onuMac: string;
  oltName: string;
  ponPort: string;
  detectedRxDbm: number;
  partnerTier: ZtpPartnerTier;
  resellerId: string;
  resellerName: string;
  subscriber: Subscriber;
  orderId?: string;
}): ZtpProvisioningRun {
  const t0 = Date.now();
  const rule =
    store.ztpRules.find((r) => r.partnerTier === params.partnerTier) || store.ztpRules[0];

  if (params.orderId) {
    store.ztpPendingOrders = store.ztpPendingOrders.filter((o) => o.id !== params.orderId);
  }

  const run: ZtpProvisioningRun = {
    id: `ztp-run-${t0}`,
    onuSerial: params.onuSerial,
    onuMac: params.onuMac,
    oltName: params.oltName,
    ponPort: params.ponPort,
    partnerTier: params.partnerTier,
    resellerId: params.resellerId,
    resellerName: params.resellerName,
    userId: params.subscriber.userId,
    pppoeUsername: params.subscriber.pppoeUsername,
    serviceVlan: params.subscriber.vlanId || rule.defaultServiceVlan,
    packageName: params.subscriber.packageName,
    durationMs: 2150 + Math.floor(Math.random() * 950),
    completedAt: new Date(t0).toISOString(),
    steps: [
      {
        stage: 'SN Detected',
        detail: `Auto-Find matched ${params.onuSerial} (${params.onuMac}) on ${params.oltName} ${params.ponPort} · Rx ${params.detectedRxDbm} dBm`,
        timestamp: new Date(t0 - 2100).toISOString(),
        status: 'ok',
      },
      {
        stage: 'VLAN Pushed',
        detail: `Pushed OMCI profile ${rule.omciProfile} & Service-VLAN ${params.subscriber.vlanId || rule.defaultServiceVlan} (${params.partnerTier})`,
        timestamp: new Date(t0 - 1400).toISOString(),
        status: 'ok',
      },
      {
        stage: 'RADIUS Created',
        detail: `Created PPPoE secret ${params.subscriber.pppoeUsername} (${params.subscriber.speedMbps} Mbps) & bound ONU MAC`,
        timestamp: new Date(t0 - 700).toISOString(),
        status: 'ok',
      },
      {
        stage: 'WAN Live',
        detail: `TR-069 CWMP pushed PPPoE WAN credentials · IP ${params.subscriber.liveIp} active with zero manual CLI`,
        timestamp: new Date(t0).toISOString(),
        status: 'ok',
      },
    ],
  };

  store.ztpRuns = [run, ...store.ztpRuns].slice(0, 40);
  return run;
}

export function getRadiusCoaOverview(db: IspDatabase) {
  ensureCoaSeeds(db);
  const routerById = new Map(db.routers.map((r) => [r.id, r]));

  const eligibleSubscribers = db.subscribers.slice(0, 40).map((s) => {
    const nas = routerById.get(s.mikrotikId) || db.routers[0];
    const activeBoost = store.coaBoosts.find(
      (b) => b.subscriberId === s.id && b.status === 'Active'
    );
    const inWalledGarden = store.walledGardenSubIds.has(s.id);
    return {
      subscriberId: s.id,
      userId: s.userId,
      fullName: s.fullName,
      pppoeUsername: s.pppoeUsername,
      packageName: s.packageName,
      baseSpeedMbps: s.speedMbps,
      effectiveSpeedMbps: inWalledGarden
        ? 0.5
        : activeBoost
          ? activeBoost.boostedSpeedMbps
          : s.speedMbps,
      status: s.status,
      dueAmount: s.dueAmount,
      liveIp: inWalledGarden ? `100.64.250.${10 + (s.userId.charCodeAt(s.userId.length - 1) % 200)}` : s.liveIp,
      nasName: nas?.identity || 'Core-BNG-01',
      nasIp: nas?.host || '103.118.42.10',
      inWalledGarden,
      activeBoostId: activeBoost?.id || null,
      activeBoostLabel: activeBoost?.presetLabel || null,
    };
  });

  const activeBoostsCount = store.coaBoosts.filter((b) => b.status === 'Active').length;

  return {
    summary: {
      activeBoostsCount,
      walledGardenCount: store.walledGardenSubIds.size,
      coaAckRatePct: 99.8,
      avgCoaRttMs: 12,
      totalCoaPackets24h: 184 + store.coaPacketLogs.length,
    },
    boosts: store.coaBoosts,
    packetLogs: store.coaPacketLogs.slice(0, 30),
    subscribers: eligibleSubscribers,
    walledGardenConfig: store.walledGardenConfig,
  };
}

export function triggerCoaTurboBoost(
  db: IspDatabase,
  payload: {
    subscriberId: string;
    presetKey: CoaPresetKey;
    multiplier?: number;
    durationMinutes?: number;
    actor: string;
  }
) {
  ensureCoaSeeds(db);
  const sub = db.subscribers.find(
    (s) => s.id === payload.subscriberId || s.userId === payload.subscriberId
  );
  if (!sub) {
    throw new Error('Subscriber not found for RFC 5176 CoA boost.');
  }
  const nas = db.routers.find((r) => r.id === sub.mikrotikId) || db.routers[0];
  const nasIp = nas?.host || '103.118.42.10';

  let multiplier = Number(payload.multiplier) || 2;
  let durationMinutes = Number(payload.durationMinutes) || 120;
  let presetLabel = `${multiplier}x Custom Turbo Boost (${durationMinutes}m)`;

  if (payload.presetKey === 'gaming-2x-2h') {
    multiplier = 2;
    durationMinutes = 120;
    presetLabel = '2x Gaming/Download Boost (2 Hours)';
  } else if (payload.presetKey === 'night-owl-2x') {
    multiplier = 2;
    durationMinutes = 360;
    presetLabel = 'Night Owl Double Bandwidth (01:00–07:00)';
  } else if (payload.presetKey === 'download-3x-1h') {
    multiplier = 3;
    durationMinutes = 60;
    presetLabel = '3x Burst Download Window (1 Hour)';
  }

  multiplier = Math.min(5, Math.max(1.25, multiplier));
  durationMinutes = Math.min(1440, Math.max(15, Math.round(durationMinutes)));

  // Revert any previous active boost for the same subscriber
  store.coaBoosts = store.coaBoosts.map((b) =>
    b.subscriberId === sub.id && b.status === 'Active' ? { ...b, status: 'Reverted' } : b
  );
  store.walledGardenSubIds.delete(sub.id);

  const boostedSpeedMbps = Math.round(sub.speedMbps * multiplier);
  const now = Date.now();
  const rateLimitAvp = `${boostedSpeedMbps}M/${boostedSpeedMbps}M`;

  const boost: ActiveCoaBoost = {
    id: `coa-boost-${now}`,
    subscriberId: sub.id,
    userId: sub.userId,
    fullName: sub.fullName,
    pppoeUsername: sub.pppoeUsername,
    nasIp,
    presetKey: payload.presetKey,
    presetLabel,
    baseSpeedMbps: sub.speedMbps,
    boostedSpeedMbps,
    multiplier,
    durationMinutes,
    rateLimitAvp,
    startedAt: new Date(now).toISOString(),
    expiresAt: new Date(now + durationMinutes * 60_000).toISOString(),
    status: 'Active',
    triggeredBy: payload.actor,
  };

  store.coaBoosts = [boost, ...store.coaBoosts].slice(0, 40);
  store.coaPacketLogs = [
    {
      id: `coa-pkt-${now}`,
      timestamp: new Date(now).toISOString(),
      packetType: 'CoA-ACK' as const,
      nasIp,
      userId: sub.userId,
      pppoeUsername: sub.pppoeUsername,
      avpSummary: `MikroTik-Rate-Limit="${rateLimitAvp}" · Session-Timeout=${durationMinutes * 60} (No Drop)`,
      sessionDropped: false,
      rttMs: 9 + Math.floor(Math.random() * 9),
      actor: payload.actor,
    },
    ...store.coaPacketLogs,
  ].slice(0, 50);

  return boost;
}

export function revertCoaTurboBoost(db: IspDatabase, boostId: string, actor: string) {
  ensureCoaSeeds(db);
  const target = store.coaBoosts.find((b) => b.id === boostId);
  if (!target) {
    throw new Error('Active CoA boost record not found.');
  }
  target.status = 'Reverted';
  const now = Date.now();
  store.coaPacketLogs = [
    {
      id: `coa-pkt-${now}`,
      timestamp: new Date(now).toISOString(),
      packetType: 'CoA-ACK' as const,
      nasIp: target.nasIp,
      userId: target.userId,
      pppoeUsername: target.pppoeUsername,
      avpSummary: `MikroTik-Rate-Limit="${target.baseSpeedMbps}M/${target.baseSpeedMbps}M" (Reverted to base plan)`,
      sessionDropped: false,
      rttMs: 10 + Math.floor(Math.random() * 7),
      actor,
    },
    ...store.coaPacketLogs,
  ].slice(0, 50);
  return target;
}

export function setSubscriberWalledGardenCoa(
  db: IspDatabase,
  subscriberId: string,
  action: 'apply' | 'restore',
  actor: string
) {
  ensureCoaSeeds(db);
  const sub = db.subscribers.find(
    (s) => s.id === subscriberId || s.userId === subscriberId
  );
  if (!sub) {
    throw new Error('Subscriber not found.');
  }
  const nas = db.routers.find((r) => r.id === sub.mikrotikId) || db.routers[0];
  const nasIp = nas?.host || '103.118.42.10';
  const now = Date.now();

  if (action === 'apply') {
    store.walledGardenSubIds.add(sub.id);
    store.coaBoosts = store.coaBoosts.map((b) =>
      b.subscriberId === sub.id && b.status === 'Active' ? { ...b, status: 'Reverted' } : b
    );
    store.coaPacketLogs = [
      {
        id: `coa-pkt-${now}`,
        timestamp: new Date(now).toISOString(),
        packetType: 'CoA-ACK' as const,
        nasIp,
        userId: sub.userId,
        pppoeUsername: sub.pppoeUsername,
        avpSummary: `Framed-Pool="${store.walledGardenConfig.poolName}" · Mikrotik-Address-List="${store.walledGardenConfig.addressListName}" · Rate=${store.walledGardenConfig.graceRateLimit}`,
        sessionDropped: false,
        rttMs: 11 + Math.floor(Math.random() * 8),
        actor,
      },
      ...store.coaPacketLogs,
    ].slice(0, 50);
  } else {
    store.walledGardenSubIds.delete(sub.id);
    store.coaPacketLogs = [
      {
        id: `coa-pkt-${now}`,
        timestamp: new Date(now).toISOString(),
        packetType: 'CoA-ACK' as const,
        nasIp,
        userId: sub.userId,
        pppoeUsername: sub.pppoeUsername,
        avpSummary: `Payment Verified · Removed "${store.walledGardenConfig.addressListName}" · Restored ${sub.speedMbps}M/${sub.speedMbps}M`,
        sessionDropped: false,
        rttMs: 8 + Math.floor(Math.random() * 7),
        actor,
      },
      ...store.coaPacketLogs,
    ].slice(0, 50);
  }

  return { subscriberId: sub.id, userId: sub.userId, inWalledGarden: action === 'apply' };
}

function sanitizeCliToken(val: string, fallback: string): string {
  const cleaned = String(val || '')
    .replace(/[\r\n;`$"'\\]/g, '')
    .trim();
  return cleaned || fallback;
}

export function updateWalledGardenCoaConfig(patch: Partial<WalledGardenCoaConfig>) {
  if (patch.poolName !== undefined) {
    store.walledGardenConfig.poolName = sanitizeCliToken(patch.poolName, 'EXPIRED_POOL');
  }
  if (patch.poolCidr !== undefined) {
    store.walledGardenConfig.poolCidr = sanitizeCliToken(patch.poolCidr, '100.64.250.0/23');
  }
  if (patch.addressListName !== undefined) {
    store.walledGardenConfig.addressListName = sanitizeCliToken(
      patch.addressListName,
      'WALLED_GARDEN_EXPIRED'
    );
  }
  if (patch.portalRedirectDomain !== undefined) {
    store.walledGardenConfig.portalRedirectDomain = sanitizeCliToken(
      patch.portalRedirectDomain,
      'pay.alofiber.com.bd'
    );
  }
  if (patch.portalServerIp !== undefined) {
    store.walledGardenConfig.portalServerIp = sanitizeCliToken(patch.portalServerIp, '103.118.42.50');
  }
  if (patch.graceRateLimit !== undefined) {
    store.walledGardenConfig.graceRateLimit = sanitizeCliToken(patch.graceRateLimit, '512k/512k');
  }
  if (typeof patch.autoCoaRestoreOnPayment === 'boolean') {
    store.walledGardenConfig.autoCoaRestoreOnPayment = patch.autoCoaRestoreOnPayment;
  }
  if (Array.isArray(patch.whitelistedGateways)) {
    const cleaned = patch.whitelistedGateways
      .map((g) => sanitizeCliToken(String(g), ''))
      .filter(Boolean)
      .slice(0, 20);
    if (cleaned.length > 0) {
      store.walledGardenConfig.whitelistedGateways = cleaned;
    }
  }
  return store.walledGardenConfig;
}

export function buildCapacityForecastPayload(db: IspDatabase) {
  const items: CapacityForecastItem[] = [];

  const calcDays = (currentPct: number, targetPct: number, weeklyGrowth: number): number => {
    if (currentPct >= targetPct) return 0;
    if (weeklyGrowth <= 0.05) return 365;
    const weeks = (targetPct - currentPct) / weeklyGrowth;
    return Math.min(365, Math.max(1, Math.round(weeks * 7)));
  };

  const makeTrend = (peakPct: number, weeklyGrowth: number): number[] => {
    const pts: number[] = [];
    for (let i = 5; i >= 0; i--) {
      const val = Math.max(15, Number((peakPct - i * weeklyGrowth * 0.92).toFixed(1)));
      pts.push(val);
    }
    return pts;
  };

  // 1. OLT PON Port Saturation Forecasts
  db.olts.slice(0, 6).forEach((olt, idx) => {
    const oltSubs = db.subscribers.filter((s) => s.oltId === olt.id);
    const ponPorts = Math.max(4, olt.totalPonPorts || 8);
    // Simulate realistic busy PON port peak (GPON 2.488G downstream / 64 ONUs per port)
    const ponCapacityGbps = 2.48;
    const busyPortNum = 1 + (idx % Math.min(4, ponPorts));
    const seedLoad = 1.42 + ((idx * 0.27) % 0.85);
    const liveContribution = Math.min(0.4, oltSubs.length * 0.015);
    const peakGbps = Number(Math.min(2.38, seedLoad + liveContribution).toFixed(2));
    const currentPeakPct = Number(((peakGbps / ponCapacityGbps) * 100).toFixed(1));
    const weeklyGrowthPct = Number((1.6 + ((idx * 0.7) % 2.1)).toFixed(1));
    const daysToWarning85 = calcDays(currentPeakPct, 85, weeklyGrowthPct);
    const daysToSaturation95 = calcDays(currentPeakPct, 95, weeklyGrowthPct);
    const severity: CapacityForecastItem['severity'] =
      daysToSaturation95 <= 30 ? 'Critical' : daysToSaturation95 <= 90 ? 'Warning' : 'Healthy';

    items.push({
      id: `cap-pon-${olt.id}`,
      category: 'OLT PON Port',
      name: `${olt.name} · PON 0/${busyPortNum}`,
      location: olt.location || olt.vendor,
      capacityLabel: '2.48 Gbps GPON',
      currentPeakPct,
      currentLoadValue: `${peakGbps} Gbps`,
      capacityMaxValue: '2.48 Gbps',
      weeklyGrowthPct,
      daysToWarning85,
      daysToSaturation95,
      severity,
      recommendedAction:
        severity === 'Critical'
          ? `Split PON 0/${busyPortNum} onto spare PON 0/${busyPortNum + 1} or upgrade to 10G XGS-PON SFP+`
          : severity === 'Warning'
            ? `Balance new reseller/FTTH orders onto low-utilization PON ports`
            : 'Healthy headroom; monitor peak evening OTT load',
      trendPoints: makeTrend(currentPeakPct, weeklyGrowthPct),
    });
  });

  // 2. POP Uplink / National Backbone Saturation Forecasts
  db.backboneRoutes.slice(0, 5).forEach((route, idx) => {
    const cap = Math.max(10, route.capacityGbps || 40);
    const load = Math.min(cap * 0.96, route.currentLoadGbps || cap * 0.65);
    const currentPeakPct = Number(((load / cap) * 100).toFixed(1));
    const weeklyGrowthPct = Number((1.2 + ((idx * 0.55) % 1.9)).toFixed(1));
    const daysToWarning85 = calcDays(currentPeakPct, 85, weeklyGrowthPct);
    const daysToSaturation95 = calcDays(currentPeakPct, 95, weeklyGrowthPct);
    const severity: CapacityForecastItem['severity'] =
      daysToSaturation95 <= 30 ? 'Critical' : daysToSaturation95 <= 90 ? 'Warning' : 'Healthy';

    items.push({
      id: `cap-pop-${route.id}`,
      category: 'POP Uplink',
      name: route.name,
      location: `${route.linkId} · ${route.distanceKm} km`,
      capacityLabel: `${cap}G ${route.carrier}`,
      currentPeakPct,
      currentLoadValue: `${load.toFixed(1)} Gbps`,
      capacityMaxValue: `${cap} Gbps`,
      weeklyGrowthPct,
      daysToWarning85,
      daysToSaturation95,
      severity,
      recommendedAction:
        severity === 'Critical'
          ? `Order ${cap * 2}G NTTN lambda upgrade or add 2nd LACP 10G/40G trunk immediately`
          : severity === 'Warning'
            ? 'Schedule LACP member expansion within 30 days before evening peak throttling'
            : 'Sufficient backbone margin for 90+ days',
      trendPoints: makeTrend(currentPeakPct, weeklyGrowthPct),
    });
  });

  // 3. IIG / BDIX Link Saturation Forecasts
  const upstreams =
    db.iigUpstreams && db.iigUpstreams.length > 0
      ? db.iigUpstreams
      : [
          {
            id: 'iig-pri',
            providerName: 'Summit IIG Primary Transit',
            circuitType: 'Primary IIG',
            capacityGbps: 20,
            liveUtilizationGbps: 16.4,
          },
          {
            id: 'bdix-core',
            providerName: 'BDIX Core Peering Exchange',
            circuitType: 'BDIX',
            capacityGbps: 40,
            liveUtilizationGbps: 29.8,
          },
          {
            id: 'ggc-edge',
            providerName: 'Google GGC / Meta Local Cache',
            circuitType: 'GGC/FNA',
            capacityGbps: 40,
            liveUtilizationGbps: 33.6,
          },
        ];

  upstreams.slice(0, 5).forEach((u, idx) => {
    const cap = Math.max(5, u.capacityGbps || 20);
    const load = Math.min(cap * 0.96, u.liveUtilizationGbps || cap * 0.72);
    const currentPeakPct = Number(((load / cap) * 100).toFixed(1));
    const weeklyGrowthPct = Number((1.5 + ((idx * 0.65) % 2.0)).toFixed(1));
    const daysToWarning85 = calcDays(currentPeakPct, 85, weeklyGrowthPct);
    const daysToSaturation95 = calcDays(currentPeakPct, 95, weeklyGrowthPct);
    const severity: CapacityForecastItem['severity'] =
      daysToSaturation95 <= 30 ? 'Critical' : daysToSaturation95 <= 90 ? 'Warning' : 'Healthy';

    items.push({
      id: `cap-iig-${u.id}`,
      category: 'IIG / BDIX Link',
      name: u.providerName,
      location: u.circuitType,
      capacityLabel: `${cap}G Transit/Peering`,
      currentPeakPct,
      currentLoadValue: `${load.toFixed(1)} Gbps`,
      capacityMaxValue: `${cap} Gbps`,
      weeklyGrowthPct,
      daysToWarning85,
      daysToSaturation95,
      severity,
      recommendedAction:
        severity === 'Critical'
          ? `Commit +${Math.max(10, Math.round(cap * 0.5))}G IIG/Peering capacity & shift overflow prefixes via BGP Local-Pref`
          : severity === 'Warning'
            ? 'Initiate commercial bandwidth upgrade quote with upstream carrier'
            : 'Transit headroom nominal; continue weekly peak review',
      trendPoints: makeTrend(currentPeakPct, weeklyGrowthPct),
    });
  });

  const sorted = items.sort((a, b) => a.daysToSaturation95 - b.daysToSaturation95);
  const criticalCount = sorted.filter((i) => i.severity === 'Critical').length;
  const warningCount = sorted.filter((i) => i.severity === 'Warning').length;
  const soonestDays = sorted[0]?.daysToSaturation95 ?? 120;
  const avgGrowth =
    sorted.length > 0
      ? Number((sorted.reduce((s, x) => s + x.weeklyGrowthPct, 0) / sorted.length).toFixed(1))
      : 1.5;

  return {
    summary: {
      totalMonitoredLinks: sorted.length,
      criticalCount,
      warningCount,
      soonestSaturationDays: soonestDays,
      avgWeeklyGrowthPct: avgGrowth,
      peakWindowLabel: '20:30 – 23:30 BST (Prime OTT & Gaming)',
    },
    items: sorted,
    generatedAt: nowIso(),
  };
}

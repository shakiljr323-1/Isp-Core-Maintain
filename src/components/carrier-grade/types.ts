import type { DiscoveredOnu, OpticalSplitter, PackagePlan } from '../../types';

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

export interface ResellerZtpOverviewPayload {
  resellerContext: {
    resellerId: string;
    resellerName: string;
    zone: string;
    assignedVlan: number;
    allowedTiers: ZtpPartnerTier[];
  };
  discoveredOnus: DiscoveredOnu[];
  pendingOrders: ZtpPendingOrder[];
  rules: ZtpRuleTemplate[];
  recentRuns: ZtpProvisioningRun[];
  packages: PackagePlan[];
  splitters: OpticalSplitter[];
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

export interface CoaSubscriberRow {
  subscriberId: string;
  userId: string;
  fullName: string;
  pppoeUsername: string;
  packageName: string;
  baseSpeedMbps: number;
  effectiveSpeedMbps: number;
  status: string;
  dueAmount: number;
  liveIp: string;
  nasName: string;
  nasIp: string;
  inWalledGarden: boolean;
  activeBoostId: string | null;
  activeBoostLabel: string | null;
}

export interface RadiusCoaOverviewPayload {
  summary: {
    activeBoostsCount: number;
    walledGardenCount: number;
    coaAckRatePct: number;
    avgCoaRttMs: number;
    totalCoaPackets24h: number;
  };
  boosts: ActiveCoaBoost[];
  packetLogs: CoaPacketLogEntry[];
  subscribers: CoaSubscriberRow[];
  walledGardenConfig: WalledGardenCoaConfig;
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

export interface CapacityForecastPayload {
  summary: {
    totalMonitoredLinks: number;
    criticalCount: number;
    warningCount: number;
    soonestSaturationDays: number;
    avgWeeklyGrowthPct: number;
    peakWindowLabel: string;
  };
  items: CapacityForecastItem[];
  generatedAt: string;
}

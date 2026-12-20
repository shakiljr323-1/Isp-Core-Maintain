import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import {
  createDefaultInterviewAccessCodes,
  createDefaultInterviewAttempts,
  createDefaultInterviewQuestions,
  createDefaultInterviewStageConfigs,
} from './recruitmentSeed.ts';
import {
  createDefaultAcademyCertifications,
  createDefaultAcademyChecklistProgress,
  createDefaultAcademyGuides,
  createDefaultAcademyQuizQuestions,
} from './academySeed.ts';
import {
  createDefaultExpansionScenarios,
  createDefaultFeatureFlags,
  createDefaultNocHandoverLogs,
  createDefaultNocShiftRoster,
  createDefaultReferralRecords,
  createDefaultSlaCompensations,
  createDefaultTurboBoostRequests,
} from './growthSeed.ts';
import {
  createDefaultCgnatSessions,
  createDefaultDdosIncidents,
  createDefaultIpamSubnets,
  createDefaultIptvChannels,
  createDefaultPopEnergyUnits,
  createDefaultRouterDriftAudits,
  createDefaultVoipTrunks,
} from './carrierSeed.ts';
import {
  createDefaultChannelPartners,
  createDefaultSaasProspectLeads,
  createDefaultSaasSubscriptionInvoices,
  createDefaultTenantModuleMatrix,
  createDefaultTenantOnboardingPlans,
} from './masterSalesSeed.ts';
import {
  createDefaultBtrcSubmissionReports,
  createDefaultFranchiseAccounts,
  createDefaultHardwareRmaAssets,
  createDefaultOltFirmwareRollouts,
  createDefaultOtdrFaultEvents,
  createDefaultRpkiPrefixes,
  createDefaultTenantB2bTickets,
} from './telcoAdvancedSeed.ts';
import type {
  AlertBotConfig,
  AlertLog,
  AuditLogEntry,
  BackboneRoute,
  BackupSnapshotMeta,
  BillingCycleConfig,
  BillingTransaction,
  ConnectionOrder,
  ConnectionRequest,
  CorporateQuotation,
  CorporateTunnelLink,
  DarkFiberLease,
  DemoTrialLink,
  DiscoveredOnu,
  FiberCoreLog,
  FieldAsset,
  HardwareIntegrationSettings,
  IigUpstreamLink,
  InventoryItem,
  IpdrNatLog,
  IssuedLicenseKey,
  IspDatabase,
  IspProfile,
  LiveTvChannelItem,
  LiveTvServerConfig,
  LoginBanner,
  MarketingCheckIn,
  MarketingLead,
  MarketingSmsCampaign,
  MassOutageAlert,
  MediaCatalogItem,
  MediaServerConfig,
  MikrotikRouter,
  MushakInvoice,
  NetflowCategoryStat,
  OltDevice,
  OpticalSplitter,
  PackagePlan,
  PopBulkActionLog,
  PopPowerTelemetry,
  PopStation,
  PortalRole,
  RadiusSessionLog,
  ResellerLinemanAccount,
  ResellerTopUpRequest,
  RetentionActionRecord,
  RogueSharingAlert,
  SaasPlan,
  SaasVendorInfo,
  ScheduledMaintenanceWindow,
  SmsLog,
  StaffAccount,
  StaffAttendancePayroll,
  StaffPermission,
  StaffTier,
  StockLedgerEntry,
  Subscriber,
  SupportTicket,
  TenantAddonModuleKey,
  TenantBrandPublic,
  TenantOrganization,
  TicketTopic,
  TjSpliceConnection,
  TodoTask,
  Tr069RouterState,
  TwoFactorStatus,
  UpstreamBandwidthCost,
  WalledGardenConfig,
  WhatsappReminderLog,
  WholesalePartnerLink,
} from './types.ts';
import {
  getSecurityPolicy,
  isSessionTokenRevoked,
} from './securityGovernanceStore.ts';

const DATA_DIR = path.resolve(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'isp_state.json');
export const BACKUP_DIR = path.resolve(DATA_DIR, 'backups');

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');
function getSessionSecret(): string {
  return process.env.SESSION_SECRET && process.env.SESSION_SECRET.length >= 16
    ? process.env.SESSION_SECRET
    : EPHEMERAL_SECRET;
}

export function hashSecret(plain: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(plain, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifySecret(plain: string, storedHash: string | null | undefined): boolean {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derivedBuf = crypto.scryptSync(plain, salt, 64);
  if (keyBuf.length !== derivedBuf.length) return false;
  return crypto.timingSafeEqual(keyBuf, derivedBuf);
}

const EPHEMERAL_LICENSE_SECRET = crypto.randomBytes(32).toString('hex');
function getLicenseSigningSecret(): string {
  return process.env.LICENSE_SIGNING_SECRET && process.env.LICENSE_SIGNING_SECRET.length >= 16
    ? process.env.LICENSE_SIGNING_SECRET
    : EPHEMERAL_LICENSE_SECRET;
}

export function generateDomainLockedLicenseKey(input: {
  domain: string;
  serverIp: string;
  plan: SaasPlan;
  maxOnuLimit: number;
  expiresAt: string;
}): { licenseKey: string; signaturePreview: string } {
  const cleanDomain = input.domain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const cleanIp = input.serverIp.trim();
  const planCode =
    input.plan === 'NTTN Carrier Unlimited'
      ? 'NTTN'
      : input.plan === 'National ISP Pro'
        ? 'NISP'
        : 'STRT';
  const payload = `${planCode}|${cleanDomain}|${cleanIp}|${input.maxOnuLimit}|${input.expiresAt}`;
  const hmacHex = crypto
    .createHmac('sha256', getLicenseSigningSecret())
    .update(payload)
    .digest('hex')
    .toUpperCase();
  const g1 = hmacHex.slice(0, 4);
  const g2 = hmacHex.slice(4, 8);
  const g3 = hmacHex.slice(8, 12);
  const g4 = hmacHex.slice(12, 16);
  const licenseKey = `FC-${planCode}-${g1}-${g2}-${g3}-${g4}`;
  return {
    licenseKey,
    signaturePreview: `${hmacHex.slice(0, 12)}...${hmacHex.slice(-6)}`,
  };
}

export function verifyDomainLockedLicenseKey(
  record: IssuedLicenseKey,
  targetDomain: string,
  targetServerIp: string
): { valid: boolean; reason: string } {
  const cleanDomain = targetDomain.trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
  const cleanIp = targetServerIp.trim();
  if (record.revoked) {
    return { valid: false, reason: 'License key has been revoked by the software vendor.' };
  }
  const expMs = new Date(`${record.expiresAt}T23:59:59Z`).getTime();
  if (!Number.isNaN(expMs) && Date.now() > expMs) {
    return { valid: false, reason: `License expired on ${record.expiresAt}.` };
  }
  if (cleanDomain !== record.boundDomain.toLowerCase()) {
    return {
      valid: false,
      reason: `Domain lock mismatch: key is bound to ${record.boundDomain}, rejected for ${cleanDomain || '(empty)'}.`,
    };
  }
  if (cleanIp !== record.boundServerIp) {
    return {
      valid: false,
      reason: `Server IP lock mismatch: key is bound to ${record.boundServerIp}, rejected for ${cleanIp || '(empty)'}.`,
    };
  }
  return {
    valid: true,
    reason: `Verified authentic ${record.plan} license for ${record.tenantName} (up to ${record.maxOnuLimit.toLocaleString()} ONUs, valid through ${record.expiresAt}).`,
  };
}

export function getActiveTenantBrand(db: IspDatabase): TenantBrandPublic {
  const active =
    (db.tenants || []).find((t) => t.id === db.activeTenantId) ||
    (db.tenants || [])[0];
  const vendor = db.saasVendor || {
    vendorCompany: 'ALOBD Ltd',
    supportEmail: 'sales@alobd.com',
    supportHotline: '16715 / 09699 666 999',
    billingPortalLabel: 'ALOBD Ltd Cloud Licensing Desk',
  };
  const defaultModules: Record<TenantAddonModuleKey, boolean> = {
    ddosShield: true,
    ipamCgnat: true,
    iptvVoip: true,
    popEnergy: true,
    ispAcademy: true,
    recruitmentPortal: true,
    clientTurboBoost: true,
    mushakFinanceErp: true,
  };
  if (!active) {
    return {
      id: 'tnt-default',
      companyName: db.ispProfile?.companyName || 'ALOBD Ltd',
      customDomain: 'portal.alobd.com',
      logoUrl: '',
      logoMonogram: 'AL',
      primaryColor: '#06b6d4',
      plan: 'National ISP Pro',
      licenseStatus: 'Active',
      maxOnuLimit: 5000,
      activeOnuCount: db.subscribers?.length || 0,
      expiryDate: '2027-06-01',
      vendorCompany: vendor.vendorCompany,
      vendorSupportEmail: vendor.supportEmail,
      vendorHotline: vendor.supportHotline,
      licensedModules: defaultModules,
    };
  }
  const matrixEntry = db.tenantModuleMatrix?.[active.id];
  const licensedModules: Record<TenantAddonModuleKey, boolean> = {
    ddosShield: matrixEntry?.ddosShield ?? true,
    ipamCgnat: matrixEntry?.ipamCgnat ?? true,
    iptvVoip: matrixEntry?.iptvVoip ?? true,
    popEnergy: matrixEntry?.popEnergy ?? true,
    ispAcademy: matrixEntry?.ispAcademy ?? true,
    recruitmentPortal: matrixEntry?.recruitmentPortal ?? true,
    clientTurboBoost: matrixEntry?.clientTurboBoost ?? true,
    mushakFinanceErp: matrixEntry?.mushakFinanceErp ?? true,
  };
  return {
    id: active.id,
    companyName: active.companyName,
    customDomain: active.customDomain,
    logoUrl: active.logoUrl,
    logoMonogram: active.logoMonogram,
    primaryColor: active.primaryColor,
    plan: active.plan,
    licenseStatus: active.licenseStatus,
    maxOnuLimit: active.maxOnuLimit,
    activeOnuCount: Math.max(active.activeOnuCount || 0, db.subscribers?.length || 0),
    expiryDate: active.expiryDate,
    vendorCompany: vendor.vendorCompany,
    vendorSupportEmail: vendor.supportEmail,
    vendorHotline: vendor.supportHotline,
    licensedModules,
  };
}

export const TECH_PERMISSIONS: StaffPermission[] = [
  'view_olt_dbm',
  'reboot_onu',
  'create_customer',
  'edit_splitter_map',
  'toggle_pppoe',
  'view_billing',
  'manage_tickets',
];

export const MARKETING_PERMISSIONS: StaffPermission[] = [
  'mkt_add_leads',
  'mkt_upload_csv',
  'mkt_edit_remarks',
  'mkt_send_bulk_sms',
];

export const ALL_STAFF_PERMISSIONS: StaffPermission[] = [
  ...TECH_PERMISSIONS,
  ...MARKETING_PERMISSIONS,
];

export const DEFAULT_PERMISSIONS_BY_TIER: Record<StaffTier, StaffPermission[]> = {
  'head-ops': [...ALL_STAFF_PERMISSIONS],
  'system-engineer': [...TECH_PERMISSIONS],
  'marketing-leader': [...MARKETING_PERMISSIONS],
  'noc-operator': ['view_olt_dbm', 'reboot_onu', 'edit_splitter_map', 'toggle_pppoe', 'manage_tickets'],
  'field-engineer': ['view_olt_dbm', 'reboot_onu', 'create_customer', 'edit_splitter_map', 'manage_tickets'],
  'call-center': ['view_olt_dbm', 'view_billing', 'manage_tickets'],
  'marketing-executive': ['mkt_add_leads', 'mkt_upload_csv', 'mkt_edit_remarks'],
  'mac-marketing': ['mkt_add_leads', 'mkt_upload_csv', 'mkt_edit_remarks', 'view_billing'],
  'mac-engineer': ['view_olt_dbm', 'reboot_onu', 'edit_splitter_map', 'toggle_pppoe', 'manage_tickets'],
  'corporate-marketing': ['mkt_add_leads', 'mkt_upload_csv', 'mkt_edit_remarks', 'view_billing'],
  'corporate-engineer': ['view_olt_dbm', 'reboot_onu', 'edit_splitter_map', 'toggle_pppoe', 'manage_tickets'],
  'bill-collector': ['view_billing'],
  'accounts-officer': ['view_billing', 'toggle_pppoe'],
  'store-keeper': ['edit_splitter_map'],
  'media-operator': ['manage_tickets'],
  'compliance-auditor': ['view_olt_dbm', 'view_billing'],
  'hr-payroll-admin': ['view_billing', 'manage_tickets'],
  reseller: ['create_customer', 'view_billing', 'manage_tickets'],
  client: [],
};

export interface SessionPayload {
  role: PortalRole | 'master-owner';
  actorId: string;
  actorName: string;
  ownerTeamRole?: 'super-owner' | 'accounts' | 'marketing' | 'installer' | 'helpdesk';
  ownerUsername?: string;
  allowedMasterTabs?: string[];
  employeeCode?: string;
  staffTier?: StaffTier;
  customRoleId?: string;
  customRoleTitle?: string;
  permissions?: StaffPermission[];
  userId?: string;
  marketingLevel?: 'officer' | 'leader';
  jti?: string;
  sessionEpoch?: number;
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>, ttlHours?: number): string {
  const policy = getSecurityPolicy();
  const effectiveHours = ttlHours ?? policy.sessionTtlHours ?? 12;
  const fullPayload: SessionPayload = {
    ...payload,
    jti: payload.jti || `ses-${Date.now()}-${crypto.randomBytes(6).toString('hex')}`,
    sessionEpoch: payload.sessionEpoch ?? policy.globalSessionEpoch,
    exp: Date.now() + effectiveHours * 3600 * 1000,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload), 'utf8').toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token || !token.includes('.')) return null;
  const [encoded, sig] = token.split('.');
  if (!encoded || !sig) return null;
  const expectedSig = crypto
    .createHmac('sha256', getSessionSecret())
    .update(encoded)
    .digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    const isSuperOwner = parsed.role === 'master-owner' && (parsed.ownerTeamRole || 'super-owner') === 'super-owner';
    if (isSessionTokenRevoked(parsed.jti, parsed.sessionEpoch, isSuperOwner)) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

export function createDefaultProfile(): IspProfile {
  return {
    companyName: 'ALOBD Ltd',
    portalUrl: 'https://portal.alobd.com',
    selfcareUrl: 'https://selfcare.alobd.com',
    hotline: '16715 / 09699 666 999',
    supportEmail: 'info@alobd.com',
    radiusServerIp: '103.145.120.10',
    autoSuspendOnDue: true,
    portalReachable: true,
    selfcareReachable: true,
    portalLatencyMs: 28,
    lastPortalCheckAt: new Date().toISOString(),
  };
}

export function buildDefaultTjSplices(assetCode: string, splitterLabel = 'SPL-M10-A'): TjSpliceConnection[] {
  return [
    { id: `${assetCode}-sp-1`, inCore: 1, outCore: 1, targetType: 'Splitter', targetLabel: `${splitterLabel} Primary Feed`, spliceLossDb: 0.04, status: 'Active' },
    { id: `${assetCode}-sp-2`, inCore: 2, outCore: 2, targetType: 'Splitter', targetLabel: `${splitterLabel} Secondary Feed`, spliceLossDb: 0.06, status: 'Active' },
    { id: `${assetCode}-sp-3`, inCore: 3, outCore: 3, targetType: 'Trunk', targetLabel: 'North Ring Express Trunk', spliceLossDb: 0.05, status: 'Active' },
    { id: `${assetCode}-sp-4`, inCore: 4, outCore: 4, targetType: 'Trunk', targetLabel: 'South Ring Backup Core', spliceLossDb: 0.08, status: 'Active' },
    { id: `${assetCode}-sp-5`, inCore: 5, outCore: 5, targetType: 'Drop', targetLabel: 'Corporate DIA Drop #1', spliceLossDb: 0.07, status: 'Active' },
    { id: `${assetCode}-sp-6`, inCore: 6, outCore: 6, targetType: 'Drop', targetLabel: 'Corporate DIA Drop #2', spliceLossDb: 0.24, status: 'High Loss' },
    { id: `${assetCode}-sp-7`, inCore: 7, outCore: 7, targetType: 'Splitter', targetLabel: 'Sub-Box 1:8 Tap', spliceLossDb: 0.05, status: 'Active' },
    { id: `${assetCode}-sp-8`, inCore: 8, outCore: 8, targetType: 'Trunk', targetLabel: 'Spare Dark Fiber (OTDR Ready)', spliceLossDb: 0.03, status: 'Spare' },
    { id: `${assetCode}-sp-9`, inCore: 9, outCore: 9, targetType: 'Trunk', targetLabel: 'Spare Dark Fiber #2', spliceLossDb: 0.04, status: 'Spare' },
  ];
}

export function buildDefaultTr069Router(sub: Subscriber): Tr069RouterState {
  const now = new Date().toISOString();
  const numericSeed = parseInt(sub.userId.replace(/\D/g, ''), 10) || 1001;
  const models = [
    { manufacturer: 'TP-Link', model: 'Archer C6 v4 (AC1200)', fw: '1.14.2 Build 20260918' },
    { manufacturer: 'Huawei', model: 'EchoLife HG8145V5 (Dual-Band)', fw: 'V5R022C00S180' },
    { manufacturer: 'VSOL', model: 'HG323DAC Dual-Band GPON', fw: 'V2.1.08-260711' },
    { manufacturer: 'MikroTik', model: 'hAP ax2 (RouterOS 7.15)', fw: '7.15.3 (arm64)' },
  ];
  const pick = models[numericSeed % models.length];
  const shortName = sub.fullName.split(' ')[0].replace(/[^a-zA-Z0-9]/g, '') || 'FiberHome';
  const online = sub.status !== 'Suspended' && sub.opticalHealth !== 'LOS / Critical';
  const baseSubnet = `192.168.${(numericSeed % 50) + 1}`;
  const devices = online
    ? [
        {
          mac: `A4:83:E7:${String((numericSeed + 11) % 90 + 10)}:4F:1A`,
          hostname: `${shortName}-iPhone-15`,
          ipAddress: `${baseSubnet}.102`,
          band: '5GHz' as const,
          signalDbm: -48,
          rxRateMbps: 433,
          connectedSince: '6h 14m',
        },
        {
          mac: `3C:22:FB:${String((numericSeed + 23) % 90 + 10)}:9B:22`,
          hostname: `${shortName}-MacBookPro`,
          ipAddress: `${baseSubnet}.105`,
          band: '5GHz' as const,
          signalDbm: -52,
          rxRateMbps: 866,
          connectedSince: '3h 48m',
        },
        {
          mac: `B8:27:EB:${String((numericSeed + 37) % 90 + 10)}:12:8C`,
          hostname: 'Samsung-SmartTV-4K',
          ipAddress: `${baseSubnet}.109`,
          band: '2.4GHz' as const,
          signalDbm: -61,
          rxRateMbps: 144,
          connectedSince: '1d 04h',
        },
        {
          mac: `D8:5E:D3:${String((numericSeed + 41) % 90 + 10)}:77:04`,
          hostname: 'Workstation-LAN1',
          ipAddress: `${baseSubnet}.112`,
          band: 'LAN' as const,
          signalDbm: 0,
          rxRateMbps: 1000,
          connectedSince: '2d 11h',
        },
      ]
    : [];

  return {
    userId: sub.userId,
    subscriberName: sub.fullName,
    manufacturer: pick.manufacturer,
    model: pick.model,
    serialNumber: `ACS-${pick.manufacturer.slice(0, 3).toUpperCase()}-${numericSeed}984`,
    firmwareVersion: pick.fw,
    acsStatus: online ? 'Online' : 'Offline',
    wanIp: online ? sub.liveIp || `10.10.20.${(numericSeed % 200) + 10}` : '0.0.0.0',
    wanGateway: sub.connectionType === 'Corporate' ? '103.145.121.1' : '10.10.20.1',
    pppoeUsername: sub.pppoeUsername,
    uptimeSeconds: online ? 184200 + (numericSeed % 9) * 43200 : 0,
    ssid24: `${shortName}_Fiber_2.4G`,
    ssid5: `${shortName}_Fiber_5G`,
    wifiPassword: `Fiber@${numericSeed}`,
    wifiEnabled: true,
    channel24: 'Auto (Ch 6)',
    channel5: 'Auto (Ch 149)',
    cpuPct: online ? 14 + (numericSeed % 22) : 0,
    memoryPct: online ? 38 + (numericSeed % 18) : 0,
    rxPowerDbm: sub.onuRxDbm,
    connectedDevices: devices,
    lastInformAt: now,
  };
}

export function createDefaultNetflowStats(): NetflowCategoryStat[] {
  const now = new Date().toISOString();
  return [
    {
      category: 'YouTube',
      currentGbps: 14.8,
      peakGbps: 19.4,
      sharePct: 33.6,
      avgLatencyMs: 3.2,
      topAsn: 'AS15169 Google GGC (Dhaka Cache)',
      cacheHitPct: 94.2,
      updatedAt: now,
    },
    {
      category: 'Facebook',
      currentGbps: 10.6,
      peakGbps: 14.1,
      sharePct: 24.1,
      avgLatencyMs: 4.1,
      topAsn: 'AS32934 Meta FNA (Dhaka Edge)',
      cacheHitPct: 91.8,
      updatedAt: now,
    },
    {
      category: 'BDIX',
      currentGbps: 8.4,
      peakGbps: 11.8,
      sharePct: 19.1,
      avgLatencyMs: 1.4,
      topAsn: 'AS45163 BDIX Local Peering',
      cacheHitPct: 100,
      updatedAt: now,
    },
    {
      category: 'Gaming',
      currentGbps: 3.9,
      peakGbps: 6.2,
      sharePct: 8.9,
      avgLatencyMs: 28.4,
      topAsn: 'AS13335 / Valve / Riot SG Direct',
      updatedAt: now,
    },
    {
      category: 'International',
      currentGbps: 6.3,
      peakGbps: 8.9,
      sharePct: 14.3,
      avgLatencyMs: 44.6,
      topAsn: 'AS6453 / AS1299 IIG Upstream Transit',
      updatedAt: now,
    },
  ];
}

export function createDefaultPackages(): PackagePlan[] {
  return [
    {
      id: 'pkg-10',
      name: 'Alo 10 Mbps Starter',
      speedMbps: 10,
      monthlyFee: 400,
      connectionType: 'Home',
      contentionRatio: '1:8',
    },
    {
      id: 'pkg-20',
      name: 'Alo 20 Mbps Home',
      speedMbps: 20,
      monthlyFee: 500,
      connectionType: 'Home',
      contentionRatio: '1:8',
    },
    {
      id: 'pkg-30',
      name: 'Alo 30 Mbps Home Plus',
      speedMbps: 30,
      monthlyFee: 650,
      connectionType: 'Home',
      contentionRatio: '1:8',
    },
    {
      id: 'pkg-40',
      name: 'Alo 40 Mbps PPPoE',
      speedMbps: 40,
      monthlyFee: 800,
      connectionType: 'PPPoE',
      contentionRatio: '1:8',
    },
    {
      id: 'pkg-50',
      name: 'Alo 50 Mbps Fiber Pro',
      speedMbps: 50,
      monthlyFee: 900,
      connectionType: 'PPPoE',
      contentionRatio: '1:8',
    },
    {
      id: 'pkg-70',
      name: 'Alo 70 Mbps Fiber Ultra',
      speedMbps: 70,
      monthlyFee: 1000,
      connectionType: 'PPPoE',
      contentionRatio: '1:8',
    },
    {
      id: 'pkg-90',
      name: 'Alo 90 Mbps Turbo',
      speedMbps: 90,
      monthlyFee: 1200,
      connectionType: 'PPPoE',
      contentionRatio: '1:8',
    },
    {
      id: 'pkg-120',
      name: 'Alo 120 Mbps Gamer',
      speedMbps: 120,
      monthlyFee: 1500,
      connectionType: 'PPPoE',
      contentionRatio: '1:4',
    },
    {
      id: 'pkg-150',
      name: 'Alo 150 Mbps Static Public IP',
      speedMbps: 150,
      monthlyFee: 2000,
      connectionType: 'Static',
      contentionRatio: '1:2',
    },
    {
      id: 'pkg-200',
      name: 'Alo 200 Mbps Corporate DIA',
      speedMbps: 200,
      monthlyFee: 2500,
      connectionType: 'Corporate',
      contentionRatio: '1:1',
    },
  ];
}

function createSeedDatabase(): IspDatabase {
  const now = new Date().toISOString();
  const defaultClientPinHash = hashSecret('1234');
  const defaultStaffHash = hashSecret('isp2026');

  const routers: MikrotikRouter[] = [
    {
      id: 'rt-core-01',
      name: 'ALO-CCR2004-Core-Dhaka',
      host: '103.145.120.2',
      apiPort: 8728,
      restPort: 443,
      useSsl: true,
      username: 'noc_api',
      hasPassword: true,
      identity: 'ALO-CCR2004-CORE-01',
      model: 'MikroTik CCR2004-16G-2S+',
      rosVersion: '7.15.3',
      status: 'Connected',
      cpuLoad: 24,
      ramPct: 38,
      liveRxGbps: 14.8,
      liveTxGbps: 4.2,
      activePppoeSessions: 412,
      lastSyncedAt: now,
      lastConfigBackupAt: now,
      zone: 'Gulshan / Banani Core',
      popId: 'pop-gulshan-01',
      routerRole: 'Core BGP',
      connectionMode: 'direct',
      pppoeProfiles: ['10M-Home', '20M-Home', '40M-PPPoE', '50M-PPPoE', '100M-Corporate'],
      failoverPartnerId: 'rt-gul-nas-02',
      failoverActive: false,
    },
    {
      id: 'rt-gul-nas-02',
      name: 'ALO-CCR2116-Gulshan-NAS2',
      host: '103.145.120.6',
      apiPort: 8728,
      restPort: 443,
      useSsl: true,
      username: 'noc_api',
      hasPassword: true,
      identity: 'ALO-CCR2116-GUL-NAS2',
      model: 'MikroTik CCR2116-12G-4S+',
      rosVersion: '7.15.3',
      status: 'Connected',
      cpuLoad: 16,
      ramPct: 29,
      liveRxGbps: 6.4,
      liveTxGbps: 1.9,
      activePppoeSessions: 148,
      lastSyncedAt: now,
      lastConfigBackupAt: now,
      zone: 'Gulshan / Banani Core',
      popId: 'pop-gulshan-01',
      routerRole: 'Failover NAS',
      connectionMode: 'direct',
      pppoeProfiles: ['20M-Home', '40M-PPPoE', '50M-PPPoE', '100M-Corporate'],
      failoverPartnerId: 'rt-core-01',
      failoverActive: false,
    },
    {
      id: 'rt-pop-02',
      name: 'ALO-RB4011-Mirpur-POP',
      host: '103.145.120.18',
      apiPort: 8728,
      restPort: 443,
      useSsl: true,
      username: 'noc_api',
      hasPassword: true,
      identity: 'ALO-RB4011-MIRPUR-POP',
      model: 'MikroTik RB4011iGS+RM',
      rosVersion: '7.14.2',
      status: 'Connected',
      cpuLoad: 78,
      ramPct: 66,
      liveRxGbps: 9.2,
      liveTxGbps: 2.8,
      activePppoeSessions: 318,
      lastSyncedAt: now,
      lastConfigBackupAt: now,
      zone: 'Mirpur 10 / Pallabi',
      popId: 'pop-mirpur-01',
      routerRole: 'PPPoE NAS',
      connectionMode: 'direct',
      pppoeProfiles: ['10M-Home', '20M-Home', '30M-PPPoE', '50M-PPPoE'],
      failoverPartnerId: 'rt-m10-bkp-03',
      failoverActive: false,
    },
    {
      id: 'rt-m10-bkp-03',
      name: 'ALO-CCR2004-Mirpur-Failover',
      host: '10.99.0.2',
      apiPort: 8728,
      restPort: 443,
      useSsl: true,
      username: 'noc_api',
      hasPassword: true,
      identity: 'ALO-CCR2004-M10-BKP',
      model: 'MikroTik CCR2004-1G-12S+2XS',
      rosVersion: '7.15.3',
      status: 'Connected',
      cpuLoad: 12,
      ramPct: 22,
      liveRxGbps: 1.1,
      liveTxGbps: 0.4,
      activePppoeSessions: 34,
      lastSyncedAt: now,
      lastConfigBackupAt: now,
      zone: 'Mirpur 10 / Pallabi',
      popId: 'pop-mirpur-01',
      routerRole: 'Failover NAS',
      connectionMode: 'wireguard',
      wireguardTunnelIp: '10.99.0.2',
      wireguardListenPort: 51820,
      wireguardVpsEndpoint: process.env.WIREGUARD_VPS_ENDPOINT || 'vpn.alobd.com:51820',
      pppoeProfiles: ['10M-Home', '20M-Home', '50M-PPPoE'],
      failoverPartnerId: 'rt-pop-02',
      failoverActive: false,
    },
    {
      id: 'rt-utt-04',
      name: 'ALO-CCR2116-Uttara-NAS1',
      host: '103.145.121.4',
      apiPort: 8728,
      restPort: 443,
      useSsl: true,
      username: 'noc_api',
      hasPassword: true,
      identity: 'ALO-CCR2116-UTT-NAS1',
      model: 'MikroTik CCR2116-12G-4S+',
      rosVersion: '7.15.3',
      status: 'Connected',
      cpuLoad: 42,
      ramPct: 44,
      liveRxGbps: 7.6,
      liveTxGbps: 2.1,
      activePppoeSessions: 246,
      lastSyncedAt: now,
      lastConfigBackupAt: now,
      zone: 'Uttara Sector 7 & 11',
      popId: 'pop-uttara-01',
      routerRole: 'PPPoE NAS',
      connectionMode: 'direct',
      pppoeProfiles: ['10M-Home', '20M-Home', '40M-PPPoE', '50M-PPPoE', '100M-Fiber'],
    },
    {
      id: 'rt-ctg-05',
      name: 'ALO-CCR2216-Chattogram-Core',
      host: '103.145.122.2',
      apiPort: 8728,
      restPort: 443,
      useSsl: true,
      username: 'noc_api',
      hasPassword: true,
      identity: 'ALO-CCR2216-CTG-CORE',
      model: 'MikroTik CCR2216-1G-12XS-2XQ',
      rosVersion: '7.15.3',
      status: 'Connected',
      cpuLoad: 34,
      ramPct: 41,
      liveRxGbps: 11.4,
      liveTxGbps: 3.5,
      activePppoeSessions: 389,
      lastSyncedAt: now,
      lastConfigBackupAt: now,
      zone: 'Agrabad / GEC / Halishahar',
      popId: 'pop-chattogram-01',
      routerRole: 'Core BGP',
      connectionMode: 'direct',
      pppoeProfiles: ['10M-Home', '20M-Home', '50M-PPPoE', '100M-Corporate'],
    },
    {
      id: 'rt-bgr-06',
      name: 'ALO-CCR2004-Bogura-NorthNAS',
      host: '103.145.124.2',
      apiPort: 8728,
      restPort: 443,
      useSsl: true,
      username: 'noc_api',
      hasPassword: true,
      identity: 'ALO-CCR2004-BGR-NAS',
      model: 'MikroTik CCR2004-16G-2S+',
      rosVersion: '7.15.1',
      status: 'Connected',
      cpuLoad: 29,
      ramPct: 35,
      liveRxGbps: 4.8,
      liveTxGbps: 1.4,
      activePppoeSessions: 174,
      lastSyncedAt: now,
      lastConfigBackupAt: now,
      zone: 'Bogura Sadar / Sherpur Rd',
      popId: 'pop-bogura-01',
      routerRole: 'PPPoE NAS',
    },
  ];

  const olts: OltDevice[] = [
    {
      id: 'olt-vsol-01',
      name: 'OLT-Mirpur-VSOL-01',
      vendor: 'VSOL',
      model: 'V1600G1-B (8-PON GPON)',
      ponType: 'GPON',
      ipAddress: '172.16.10.2',
      totalPonPorts: 8,
      activeOnus: 348,
      uplinkRouterId: 'rt-pop-02',
      status: 'Online',
      txPowerDbm: 4.5,
      temperatureC: 41,
      ponPortCapacity: 64,
      lastPolledAt: now,
      location: 'Mirpur-10 NOC Rack B',
      popId: 'pop-mirpur-01',
      latitude: 23.8069,
      longitude: 90.3687,
    },
    {
      id: 'olt-bdcom-02',
      name: 'OLT-Gulshan-BDCOM-02',
      vendor: 'BDCOM',
      model: 'P3310D (4-PON EPON)',
      ponType: 'EPON',
      ipAddress: '172.16.20.2',
      totalPonPorts: 4,
      activeOnus: 196,
      uplinkRouterId: 'rt-core-01',
      status: 'Online',
      txPowerDbm: 5.1,
      temperatureC: 39,
      ponPortCapacity: 64,
      lastPolledAt: now,
      location: 'Banani Road-11 POP Room',
      popId: 'pop-gulshan-01',
      latitude: 23.7937,
      longitude: 90.4066,
    },
    {
      id: 'olt-tbs-03',
      name: 'OLT-Uttara-TBS-03',
      vendor: 'TBS',
      model: 'TBS-OLT-GPON-8P',
      ponType: 'GPON',
      ipAddress: '172.16.30.2',
      totalPonPorts: 8,
      activeOnus: 214,
      uplinkRouterId: 'rt-utt-04',
      status: 'Online',
      txPowerDbm: 4.8,
      temperatureC: 43,
      ponPortCapacity: 64,
      lastPolledAt: now,
      location: 'Uttara Sector-7 POP Rack A',
      popId: 'pop-uttara-01',
      latitude: 23.8721,
      longitude: 90.3911,
    },
    {
      id: 'olt-huawei-04',
      name: 'OLT-Chattogram-Huawei-MA5800',
      vendor: 'Huawei',
      model: 'SmartAX MA5800-X7 (16-PON)',
      ponType: 'GPON',
      ipAddress: '172.16.40.2',
      totalPonPorts: 16,
      activeOnus: 512,
      uplinkRouterId: 'rt-ctg-05',
      status: 'Online',
      txPowerDbm: 5.4,
      temperatureC: 38,
      ponPortCapacity: 128,
      lastPolledAt: now,
      location: 'Agrabad C/A Carrier Rack A2',
      popId: 'pop-chattogram-01',
      latitude: 22.3264,
      longitude: 91.8117,
    },
    {
      id: 'olt-zte-05',
      name: 'OLT-Bogura-ZTE-C320',
      vendor: 'ZTE',
      model: 'ZXA10 C320 (8-PON GPON)',
      ponType: 'GPON',
      ipAddress: '172.16.50.2',
      totalPonPorts: 8,
      activeOnus: 238,
      uplinkRouterId: 'rt-bgr-06',
      status: 'Online',
      txPowerDbm: 4.6,
      temperatureC: 40,
      ponPortCapacity: 64,
      lastPolledAt: now,
      location: 'Satmatha North-Hub Rack B4',
      popId: 'pop-bogura-01',
      latitude: 24.8481,
      longitude: 89.3729,
    },
  ];

  const splitters: OpticalSplitter[] = [
    {
      id: 'spl-01',
      code: 'SPL-M10-A',
      name: 'Mirpur 10 Block-C Main Box',
      oltId: 'olt-vsol-01',
      ponPort: 'GPON 0/1',
      ratio: '1:16',
      totalPorts: 16,
      usedPorts: 12,
      trunkDistanceKm: 1.25,
      locationAddress: 'House 18, Road 4, Block C, Mirpur 10, Dhaka',
      poleNumber: 'DESCO-P442',
      latitude: 23.8069,
      longitude: 90.3687,
      notes: '12-core armored trunk from Mirpur NOC',
    },
    {
      id: 'spl-02',
      code: 'SPL-PAL-B',
      name: 'Pallabi Metro Station Sub-Splitter',
      oltId: 'olt-vsol-01',
      ponPort: 'GPON 0/3',
      ratio: '1:16',
      totalPorts: 16,
      usedPorts: 9,
      trunkDistanceKm: 2.35,
      locationAddress: 'Ave 3, Section 11, Pallabi, Dhaka',
      poleNumber: 'BTCL-P118',
      latitude: 23.8223,
      longitude: 90.3642,
      notes: 'Secondary 1:16 PLC box on elevated pole',
    },
    {
      id: 'spl-03',
      code: 'SPL-BAN-C',
      name: 'Banani Road-11 Corporate Hub',
      oltId: 'olt-bdcom-02',
      ponPort: 'EPON 0/1',
      ratio: '1:8',
      totalPorts: 8,
      usedPorts: 6,
      trunkDistanceKm: 0.78,
      locationAddress: 'Plot 42, Road 11, Banani, Dhaka',
      poleNumber: 'UG-MH-19',
      latitude: 23.7937,
      longitude: 90.4066,
      notes: 'Underground duct corporate distribution box',
    },
    {
      id: 'spl-04',
      code: 'SPL-GUL-D',
      name: 'Gulshan-2 Circle Fiber Box',
      oltId: 'olt-bdcom-02',
      ponPort: 'EPON 0/2',
      ratio: '1:8',
      totalPorts: 8,
      usedPorts: 5,
      trunkDistanceKm: 1.92,
      locationAddress: 'Road 71, Gulshan-2, Dhaka',
      poleNumber: 'UG-MH-44',
      latitude: 23.7979,
      longitude: 90.4144,
      notes: 'Dedicated dual-core SLA fiber tray',
    },
    {
      id: 'spl-05',
      code: 'SPL-KAZ-E',
      name: 'Kazipara East Lane Distribution',
      oltId: 'olt-vsol-01',
      ponPort: 'GPON 0/5',
      ratio: '1:16',
      totalPorts: 16,
      usedPorts: 14,
      trunkDistanceKm: 3.15,
      locationAddress: 'East Kazipara Main Road, Mirpur, Dhaka',
      poleNumber: 'DESCO-P709',
      latitude: 23.7966,
      longitude: 90.3728,
      notes: 'High-density residential FTTH hub',
    },
    {
      id: 'spl-06',
      code: 'SPL-UTT-F',
      name: 'Uttara Sector-7 Lake Drive Box',
      oltId: 'olt-tbs-03',
      ponPort: 'GPON 0/2',
      ratio: '1:16',
      totalPorts: 16,
      usedPorts: 10,
      trunkDistanceKm: 1.62,
      locationAddress: 'Road 14, Sector 7, Uttara, Dhaka',
      poleNumber: 'DESCO-U214',
      latitude: 23.8685,
      longitude: 90.3982,
      notes: 'TBS OLT Sector-7 ring distribution enclosure',
    },
  ];

  const subscribers: Subscriber[] = [
    {
      id: 'sub-1001',
      userId: 'FC-1001',
      fullName: 'Tanvir Ahmed Chowdhury',
      phone: '01711223344',
      address: 'Flat 4B, House 22, Block C, Mirpur 10',
      connectionType: 'PPPoE',
      packageName: 'Alo 70 Mbps Fiber Pro',
      speedMbps: 70,
      monthlyFee: 1000,
      billingDay: 5,
      nextBillingDate: '2026-12-05',
      dueAmount: 1000,
      walletBalance: 0,
      status: 'Due',
      mikrotikId: 'rt-pop-02',
      pppoeUsername: 'alo_tanvir1001',
      staticIp: '',
      liveIp: '10.10.20.14',
      vlanId: 101,
      uptime: '14d 06h 22m',
      currentRxMbps: 48.6,
      currentTxMbps: 18.2,
      oltId: 'olt-vsol-01',
      ponPort: 'GPON 0/1',
      splitterId: 'spl-01',
      splitterPort: 2,
      onuMac: 'E0:67:B3:11:4A:01',
      onuModel: 'VSOL V2801SG',
      onuRxDbm: -18.45,
      onuTxDbm: 2.15,
      oltTxDbm: 4.5,
      oltToSplitterMeters: 1250,
      splitterToOnuMeters: 340,
      fiberDistanceKm: 1.59,
      opticalHealth: 'Optimal',
      resellerId: 'stf-res-01',
      lastLaserPollAt: now,
      createdAt: '2025-08-14T10:00:00.000Z',
      pinHash: defaultClientPinHash,
    },
    {
      id: 'sub-1002',
      userId: 'FC-1002',
      fullName: 'Apex Logistics Bangladesh Ltd',
      phone: '01819556677',
      address: 'Level 7, Tower 42, Road 11, Banani',
      connectionType: 'Corporate',
      packageName: 'Alo 200 Mbps Corporate DIA',
      speedMbps: 200,
      monthlyFee: 2500,
      billingDay: 1,
      nextBillingDate: '2026-12-08',
      dueAmount: 0,
      walletBalance: 1500,
      status: 'Active',
      mikrotikId: 'rt-core-01',
      pppoeUsername: 'corp_apex1002',
      staticIp: '103.145.121.14/30',
      liveIp: '103.145.121.14',
      vlanId: 205,
      uptime: '42d 11h 04m',
      currentRxMbps: 164.2,
      currentTxMbps: 88.4,
      oltId: 'olt-bdcom-02',
      ponPort: 'EPON 0/1',
      splitterId: 'spl-03',
      splitterPort: 1,
      onuMac: 'C4:70:0B:92:18:22',
      onuModel: 'BDCOM P1501D1',
      onuRxDbm: -16.1,
      onuTxDbm: 2.34,
      oltTxDbm: 5.1,
      oltToSplitterMeters: 780,
      splitterToOnuMeters: 160,
      fiberDistanceKm: 0.94,
      opticalHealth: 'Optimal',
      lastLaserPollAt: now,
      createdAt: '2025-03-02T09:30:00.000Z',
      pinHash: defaultClientPinHash,
    },
    {
      id: 'sub-1003',
      userId: 'FC-1003',
      fullName: 'Nusrat Jahan Mim',
      phone: '01912334455',
      address: 'House 7, Ave 3, Section 11, Pallabi',
      connectionType: 'Home',
      packageName: 'Alo 30 Mbps Home Plus',
      speedMbps: 30,
      monthlyFee: 650,
      billingDay: 10,
      nextBillingDate: '2026-12-10',
      dueAmount: 650,
      walletBalance: 200,
      status: 'Due',
      mikrotikId: 'rt-pop-02',
      pppoeUsername: 'alo_nusrat1003',
      staticIp: '',
      liveIp: '10.10.22.41',
      vlanId: 103,
      uptime: '2d 03h 18m',
      currentRxMbps: 19.4,
      currentTxMbps: 6.8,
      oltId: 'olt-vsol-01',
      ponPort: 'GPON 0/3',
      splitterId: 'spl-02',
      splitterPort: 5,
      onuMac: '48:8F:5A:30:9C:11',
      onuModel: 'Huawei HG8310M',
      onuRxDbm: -26.8,
      onuTxDbm: 1.98,
      oltTxDbm: 4.5,
      oltToSplitterMeters: 2350,
      splitterToOnuMeters: 620,
      fiberDistanceKm: 2.97,
      opticalHealth: 'Weak Signal',
      resellerId: 'stf-res-01',
      lastLaserPollAt: now,
      createdAt: '2025-11-01T14:20:00.000Z',
      pinHash: defaultClientPinHash,
    },
    {
      id: 'sub-1004',
      userId: 'FC-1004',
      fullName: 'MedCare Diagnostic Center',
      phone: '01755889900',
      address: 'Plot 15, Road 71, Gulshan-2',
      connectionType: 'Static',
      packageName: 'Alo 150 Mbps Static Public IP',
      speedMbps: 150,
      monthlyFee: 2000,
      billingDay: 15,
      nextBillingDate: '2026-12-15',
      dueAmount: 2000,
      walletBalance: 0,
      status: 'Due',
      mikrotikId: 'rt-core-01',
      pppoeUsername: 'static_medcare',
      staticIp: '103.145.121.38/29',
      liveIp: '103.145.121.38',
      vlanId: 210,
      uptime: '19d 18h 51m',
      currentRxMbps: 92.1,
      currentTxMbps: 41.5,
      oltId: 'olt-bdcom-02',
      ponPort: 'EPON 0/2',
      splitterId: 'spl-04',
      splitterPort: 3,
      onuMac: 'D8:49:0B:61:77:04',
      onuModel: 'C-Data FD511G',
      onuRxDbm: -19.2,
      onuTxDbm: 2.11,
      oltTxDbm: 5.1,
      oltToSplitterMeters: 1920,
      splitterToOnuMeters: 330,
      fiberDistanceKm: 2.25,
      opticalHealth: 'Optimal',
      lastLaserPollAt: now,
      createdAt: '2025-06-19T11:00:00.000Z',
      pinHash: defaultClientPinHash,
    },
    {
      id: 'sub-1005',
      userId: 'FC-1005',
      fullName: 'Mahmudul Hasan Shakib',
      phone: '01677441122',
      address: 'Lane 6, East Kazipara, Mirpur',
      connectionType: 'PPPoE',
      packageName: 'Alo 120 Mbps Gamer',
      speedMbps: 120,
      monthlyFee: 1500,
      billingDay: 3,
      nextBillingDate: '2026-12-18',
      dueAmount: 0,
      walletBalance: 0,
      status: 'Active',
      mikrotikId: 'rt-pop-02',
      pppoeUsername: 'alo_mahmud1005',
      staticIp: '',
      liveIp: '10.10.25.92',
      vlanId: 105,
      uptime: '0d 00h 00m (LOS)',
      currentRxMbps: 0,
      currentTxMbps: 0,
      oltId: 'olt-vsol-01',
      ponPort: 'GPON 0/5',
      splitterId: 'spl-05',
      splitterPort: 14,
      onuMac: 'E0:67:B3:99:12:88',
      onuModel: 'VSOL V2802RGWT',
      onuRxDbm: -31.2,
      onuTxDbm: 1.64,
      oltTxDbm: 4.5,
      oltToSplitterMeters: 3150,
      splitterToOnuMeters: 890,
      fiberDistanceKm: 4.04,
      opticalHealth: 'LOS / Critical',
      resellerId: 'stf-res-01',
      lastLaserPollAt: now,
      createdAt: '2026-01-12T16:40:00.000Z',
      pinHash: defaultClientPinHash,
    },
    {
      id: 'sub-1006',
      userId: 'FC-1006',
      fullName: 'Farhana Yasmin',
      phone: '01733998811',
      address: 'Flat 2A, House 9, Block C, Mirpur 10',
      connectionType: 'Home',
      packageName: 'Alo 20 Mbps Home',
      speedMbps: 20,
      monthlyFee: 500,
      billingDay: 20,
      nextBillingDate: '2026-12-03',
      dueAmount: 500,
      walletBalance: 0,
      status: 'Suspended',
      mikrotikId: 'rt-pop-02',
      pppoeUsername: 'alo_farhana1006',
      staticIp: '',
      liveIp: '0.0.0.0',
      vlanId: 101,
      uptime: 'Suspended',
      currentRxMbps: 0,
      currentTxMbps: 0,
      oltId: 'olt-vsol-01',
      ponPort: 'GPON 0/1',
      splitterId: 'spl-01',
      splitterPort: 9,
      onuMac: 'A4:2B:8C:14:22:70',
      onuModel: 'VSOL V2801SG',
      onuRxDbm: -20.8,
      onuTxDbm: 2.04,
      oltTxDbm: 4.5,
      oltToSplitterMeters: 1250,
      splitterToOnuMeters: 400,
      fiberDistanceKm: 1.65,
      opticalHealth: 'Optimal',
      resellerId: 'stf-res-01',
      lastLaserPollAt: now,
      createdAt: '2025-09-25T13:15:00.000Z',
      pinHash: defaultClientPinHash,
    },
    {
      id: 'sub-1007',
      userId: 'FC-1007',
      fullName: 'NorthStar Software Studio',
      phone: '01844776655',
      address: 'Floor 5, House 19, Road 11, Banani',
      connectionType: 'Corporate',
      packageName: 'Alo 200 Mbps Corporate DIA',
      speedMbps: 200,
      monthlyFee: 2500,
      billingDay: 1,
      nextBillingDate: '2026-12-22',
      dueAmount: 0,
      walletBalance: 3000,
      status: 'Active',
      mikrotikId: 'rt-core-01',
      pppoeUsername: 'corp_northstar',
      staticIp: '103.145.121.62/30',
      liveIp: '103.145.121.62',
      vlanId: 205,
      uptime: '28d 14h 10m',
      currentRxMbps: 142.8,
      currentTxMbps: 95.3,
      oltId: 'olt-bdcom-02',
      ponPort: 'EPON 0/1',
      splitterId: 'spl-03',
      splitterPort: 4,
      onuMac: 'C4:70:0B:45:81:99',
      onuModel: 'BDCOM P1702-4G',
      onuRxDbm: -15.4,
      onuTxDbm: 2.42,
      oltTxDbm: 5.1,
      oltToSplitterMeters: 780,
      splitterToOnuMeters: 80,
      fiberDistanceKm: 0.86,
      opticalHealth: 'Optimal',
      lastLaserPollAt: now,
      createdAt: '2025-02-11T08:00:00.000Z',
      pinHash: defaultClientPinHash,
    },
    {
      id: 'sub-1008',
      userId: 'FC-1008',
      fullName: 'Kamrul Islam Babu',
      phone: '01955112233',
      address: 'House 34, East Kazipara, Mirpur',
      connectionType: 'PPPoE',
      packageName: 'Alo 40 Mbps PPPoE',
      speedMbps: 40,
      monthlyFee: 800,
      billingDay: 12,
      nextBillingDate: '2026-12-12',
      dueAmount: 800,
      walletBalance: 100,
      status: 'Due',
      mikrotikId: 'rt-pop-02',
      pppoeUsername: 'alo_kamrul1008',
      staticIp: '',
      liveIp: '10.10.25.108',
      vlanId: 105,
      uptime: '7d 09h 44m',
      currentRxMbps: 31.2,
      currentTxMbps: 11.8,
      oltId: 'olt-vsol-01',
      ponPort: 'GPON 0/5',
      splitterId: 'spl-05',
      splitterPort: 11,
      onuMac: 'E0:67:B3:71:3C:55',
      onuModel: 'VSOL V2801SG',
      onuRxDbm: -22.1,
      onuTxDbm: 2.09,
      oltTxDbm: 4.5,
      oltToSplitterMeters: 3150,
      splitterToOnuMeters: 590,
      fiberDistanceKm: 3.74,
      opticalHealth: 'Optimal',
      lastLaserPollAt: now,
      createdAt: '2026-02-05T11:30:00.000Z',
      pinHash: defaultClientPinHash,
    },
    {
      id: 'sub-1009',
      userId: 'FC-1009',
      fullName: 'Tariqul Islam Rony',
      phone: '01788123456',
      address: 'House 11, Road 14, Sector 7, Uttara',
      connectionType: 'PPPoE',
      packageName: 'Alo 90 Mbps Turbo',
      speedMbps: 90,
      monthlyFee: 1200,
      billingDay: 7,
      nextBillingDate: '2026-12-27',
      dueAmount: 0,
      walletBalance: 0,
      status: 'Active',
      mikrotikId: 'rt-core-01',
      pppoeUsername: 'alo_tariq1009',
      staticIp: '',
      liveIp: '10.20.14.23',
      vlanId: 310,
      uptime: '11d 19h 02m',
      currentRxMbps: 74.5,
      currentTxMbps: 29.1,
      oltId: 'olt-tbs-03',
      ponPort: 'GPON 0/2',
      splitterId: 'spl-06',
      splitterPort: 3,
      onuMac: '70:A5:6A:22:91:0C',
      onuModel: 'TBS GPON-210AC',
      onuRxDbm: -19.8,
      onuTxDbm: 2.21,
      oltTxDbm: 4.8,
      oltToSplitterMeters: 1620,
      splitterToOnuMeters: 290,
      fiberDistanceKm: 1.91,
      opticalHealth: 'Optimal',
      resellerId: 'stf-res-02',
      lastLaserPollAt: now,
      createdAt: '2026-03-14T10:15:00.000Z',
      pinHash: defaultClientPinHash,
    },
    {
      id: 'sub-1010',
      userId: 'FC-1010',
      fullName: 'Sadia Afrin Khan',
      phone: '01855667788',
      address: 'Sector 7, Road 18, Uttara, Dhaka',
      connectionType: 'Home',
      packageName: 'Alo 30 Mbps Home Plus',
      speedMbps: 30,
      monthlyFee: 650,
      billingDay: 18,
      nextBillingDate: '2026-12-18',
      dueAmount: 650,
      walletBalance: 0,
      status: 'Due',
      mikrotikId: 'rt-core-01',
      pppoeUsername: 'alo_sadia1010',
      staticIp: '',
      liveIp: '10.20.14.67',
      vlanId: 310,
      uptime: '5d 04h 11m',
      currentRxMbps: 22.8,
      currentTxMbps: 8.4,
      oltId: 'olt-tbs-03',
      ponPort: 'GPON 0/2',
      splitterId: 'spl-06',
      splitterPort: 7,
      onuMac: '70:A5:6A:22:91:4F',
      onuModel: 'TBS GPON-110',
      onuRxDbm: -24.9,
      onuTxDbm: 1.91,
      oltTxDbm: 4.8,
      oltToSplitterMeters: 1620,
      splitterToOnuMeters: 540,
      fiberDistanceKm: 2.16,
      opticalHealth: 'Weak Signal',
      resellerId: 'stf-res-02',
      lastLaserPollAt: now,
      createdAt: '2026-04-20T09:10:00.000Z',
      pinHash: defaultClientPinHash,
    },
  ];

  const staff: StaffAccount[] = [
    {
      id: 'stf-admin-01',
      employeeCode: 'SYS-01',
      username: 'admin_dhaka',
      fullName: 'Engr. Rafiqul Islam (System Engineer)',
      role: 'admin',
      staffTier: 'system-engineer',
      permissions: [...TECH_PERMISSIONS],
      zone: 'All Dhaka POPs',
      popId: 'pop-mirpur-01',
      phone: '01711000111',
      walletBalance: 48500,
      active: true,
      createdById: 'system-master',
      createdByCode: 'HEAD-01',
      createdByName: 'Head of Operations',
      passwordHash: defaultStaffHash,
      createdAt: '2025-01-10T09:00:00.000Z',
    },
    {
      id: 'stf-noc-01',
      employeeCode: 'NOC-01',
      username: 'noc_tanvir',
      fullName: 'Tanvir Hasan (Senior NOC Operator)',
      role: 'noc',
      staffTier: 'noc-operator',
      permissions: ['view_olt_dbm', 'reboot_onu', 'edit_splitter_map', 'toggle_pppoe', 'manage_tickets'],
      zone: 'Dhaka Core NOC (Mirpur / Gulshan)',
      popId: 'pop-mirpur-01',
      phone: '01711000191',
      walletBalance: 0,
      active: true,
      createdById: 'stf-admin-01',
      createdByCode: 'SYS-01',
      createdByName: 'Engr. Rafiqul Islam (System Engineer)',
      supervisorId: 'stf-admin-01',
      passwordHash: defaultStaffHash,
      createdAt: '2025-01-12T09:00:00.000Z',
    },
    {
      id: 'stf-noc-02',
      employeeCode: 'NOC-02',
      username: 'noc_shafiq',
      fullName: 'Shafiqul Alam (Night Shift NOC Operator)',
      role: 'noc',
      staffTier: 'noc-operator',
      permissions: ['view_olt_dbm', 'reboot_onu', 'manage_tickets'],
      zone: 'Uttara / Gazipur Backbone NOC',
      popId: 'pop-uttara-01',
      phone: '01711000192',
      walletBalance: 0,
      active: true,
      createdById: 'stf-admin-01',
      createdByCode: 'SYS-01',
      createdByName: 'Engr. Rafiqul Islam (System Engineer)',
      supervisorId: 'stf-admin-01',
      passwordHash: defaultStaffHash,
      createdAt: '2025-02-14T09:00:00.000Z',
    },
    {
      id: 'stf-engr-01',
      employeeCode: 'ENG-04',
      username: 'engr_mirpur',
      fullName: 'Engr. Rashedul Islam (POP Field Engineer)',
      role: 'engineer',
      staffTier: 'field-engineer',
      permissions: ['view_olt_dbm', 'reboot_onu', 'create_customer', 'edit_splitter_map', 'manage_tickets'],
      zone: 'Mirpur / Pallabi / Kazipara',
      popId: 'pop-mirpur-01',
      phone: '01811000222',
      walletBalance: 4200,
      active: true,
      createdById: 'stf-admin-01',
      createdByCode: 'SYS-01',
      createdByName: 'Engr. Rafiqul Islam (System Engineer)',
      supervisorId: 'stf-admin-01',
      passwordHash: defaultStaffHash,
      createdAt: '2025-01-15T09:00:00.000Z',
    },
    {
      id: 'stf-engr-02',
      employeeCode: 'ENG-05',
      username: 'engr_uttara',
      fullName: 'Engr. Mizanur Rahman (FTTH Splicer)',
      role: 'engineer',
      staffTier: 'field-engineer',
      permissions: ['view_olt_dbm', 'edit_splitter_map', 'manage_tickets'],
      zone: 'Uttara / Banani / Gulshan',
      popId: 'pop-uttara-01',
      phone: '01711000333',
      walletBalance: 3800,
      active: true,
      createdById: 'stf-admin-01',
      createdByCode: 'SYS-01',
      createdByName: 'Engr. Rafiqul Islam (System Engineer)',
      supervisorId: 'stf-admin-01',
      passwordHash: defaultStaffHash,
      createdAt: '2025-02-01T09:00:00.000Z',
    },
    {
      id: 'stf-cc-01',
      employeeCode: 'CC-01',
      username: 'cc_farhana',
      fullName: 'Farhana Akter (Call Center Support Agent)',
      role: 'callcenter',
      staffTier: 'call-center',
      permissions: ['view_olt_dbm', 'view_billing', 'manage_tickets'],
      zone: 'Dhaka Central Hotline Desk',
      popId: 'pop-mirpur-01',
      phone: '01611000441',
      walletBalance: 0,
      active: true,
      createdById: 'stf-admin-01',
      createdByCode: 'SYS-01',
      createdByName: 'Engr. Rafiqul Islam (System Engineer)',
      supervisorId: 'stf-admin-01',
      passwordHash: defaultStaffHash,
      createdAt: '2025-03-04T09:00:00.000Z',
    },
    {
      id: 'stf-cc-02',
      employeeCode: 'CC-02',
      username: 'cc_hasan',
      fullName: 'Mahmudul Hasan (Call Center Billing & Unblock)',
      role: 'callcenter',
      staffTier: 'call-center',
      permissions: ['view_billing', 'manage_tickets', 'toggle_pppoe'],
      zone: 'Dhaka Central Hotline Desk',
      popId: 'pop-gulshan-01',
      phone: '01611000442',
      walletBalance: 0,
      active: true,
      createdById: 'stf-admin-01',
      createdByCode: 'SYS-01',
      createdByName: 'Engr. Rafiqul Islam (System Engineer)',
      supervisorId: 'stf-admin-01',
      passwordHash: defaultStaffHash,
      createdAt: '2025-04-11T09:00:00.000Z',
    },
    {
      id: 'stf-res-01',
      employeeCode: 'RES-01',
      username: 'reseller_mirpur',
      fullName: 'Al-Amin Telecom (Mirpur MAC Reseller)',
      role: 'reseller',
      staffTier: 'reseller',
      permissions: ['create_customer', 'view_billing', 'manage_tickets'],
      zone: 'Mirpur 10 / Pallabi / Kazipara',
      phone: '01911445566',
      walletBalance: 28500,
      commissionPct: 15,
      active: true,
      popId: 'pop-mirpur-01',
      cityPop: 'Dhaka — Mirpur-10 Core',
      nttnLinkId: 'ALO-CORE-RING-40G',
      nttnCarrier: 'Own Overhead/Underground Core',
      vlanId: 2010,
      vlanStatus: 'Active',
      bandwidthPoolMbps: 1200,
      currentUsageMbps: 840,
      assignedRouterId: 'rt-pop-02',
      assignedOltId: 'olt-vsol-01',
      assignedOltPorts: ['GPON 0/1', 'GPON 0/2'],
      assignedSplitterIds: ['spl-01', 'spl-02'],
      wholesaleRates: {
        'pkg-10': 280,
        'pkg-20': 360,
        'pkg-30': 480,
        'pkg-40': 600,
        'pkg-50': 680,
        'pkg-70': 780,
        'pkg-90': 940,
        'pkg-120': 1180,
        'pkg-150': 1600,
        'pkg-200': 2050,
      },
      overdraftLimitBdt: 15000,
      smsSellingPriceBdt: 0.45,
      resellerBrandName: 'Al-Amin Metro Fiber',
      smsSenderId: 'ALAMINFIBER',
      totalProfitEarnedBdt: 42850,
      createdById: 'system-master',
      createdByCode: 'HEAD-01',
      createdByName: 'Head of Operations',
      passwordHash: defaultStaffHash,
      createdAt: '2025-03-10T09:00:00.000Z',
    },
    {
      id: 'stf-res-02',
      employeeCode: 'RES-02',
      username: 'reseller_uttara',
      fullName: 'Northern Fiber Zone (Uttara MAC Reseller)',
      role: 'reseller',
      staffTier: 'reseller',
      permissions: ['create_customer', 'view_billing', 'manage_tickets'],
      zone: 'Uttara Sector 7 & 11',
      phone: '01711889922',
      walletBalance: 19200,
      commissionPct: 20,
      active: true,
      popId: 'pop-uttara-01',
      cityPop: 'Dhaka — Uttara Sector-7',
      nttnLinkId: 'SUMMIT-LMD-NRTH-100G',
      nttnCarrier: 'Summit Communications (NTTN)',
      vlanId: 2042,
      vlanStatus: 'Active',
      bandwidthPoolMbps: 800,
      currentUsageMbps: 535,
      assignedRouterId: 'rt-utt-04',
      assignedOltId: 'olt-bdcom-02',
      assignedOltPorts: ['EPON 0/1', 'EPON 0/2'],
      assignedSplitterIds: ['spl-03', 'spl-04'],
      wholesaleRates: {
        'pkg-10': 270,
        'pkg-20': 350,
        'pkg-30': 460,
        'pkg-40': 580,
        'pkg-50': 660,
        'pkg-70': 760,
        'pkg-90': 920,
        'pkg-120': 1150,
        'pkg-150': 1550,
        'pkg-200': 2000,
      },
      overdraftLimitBdt: 10000,
      smsSellingPriceBdt: 0.42,
      resellerBrandName: 'Northern Fiber Zone',
      smsSenderId: 'NORTHFIBER',
      totalProfitEarnedBdt: 31400,
      createdById: 'system-master',
      createdByCode: 'HEAD-01',
      createdByName: 'Head of Operations',
      passwordHash: defaultStaffHash,
      createdAt: '2025-04-05T09:00:00.000Z',
    },
    {
      id: 'stf-res-03',
      employeeCode: 'RES-03',
      username: 'mac_ctg_agrabad',
      fullName: 'PortCity Broadband MAC (Chattogram POP)',
      role: 'reseller',
      staffTier: 'reseller',
      permissions: ['create_customer', 'view_billing', 'manage_tickets'],
      zone: 'Agrabad / GEC / Nasirabad, Chattogram',
      phone: '01819334455',
      walletBalance: 64000,
      commissionPct: 18,
      active: true,
      popId: 'pop-chattogram-01',
      cityPop: 'Chattogram — Agrabad POP',
      nttnLinkId: 'FH-LMD-CTG-100G',
      nttnCarrier: 'Fiber@Home (NTTN)',
      vlanId: 2104,
      vlanStatus: 'Active',
      bandwidthPoolMbps: 2000,
      currentUsageMbps: 1490,
      assignedRouterId: 'rt-ctg-05',
      assignedOltId: 'olt-huawei-04',
      assignedOltPorts: ['GPON 0/1', 'GPON 0/2', 'GPON 0/3'],
      assignedSplitterIds: ['spl-05'],
      wholesaleRates: {
        'pkg-10': 265,
        'pkg-20': 345,
        'pkg-30': 450,
        'pkg-40': 570,
        'pkg-50': 650,
        'pkg-70': 740,
        'pkg-90': 900,
        'pkg-120': 1120,
        'pkg-150': 1520,
        'pkg-200': 1950,
      },
      overdraftLimitBdt: 25000,
      smsSellingPriceBdt: 0.40,
      resellerBrandName: 'PortCity Broadband',
      smsSenderId: 'PORTCITYBD',
      totalProfitEarnedBdt: 89200,
      createdById: 'system-master',
      createdByCode: 'HEAD-01',
      createdByName: 'Head of Operations',
      passwordHash: defaultStaffHash,
      createdAt: '2025-05-12T09:00:00.000Z',
    },
    {
      id: 'stf-res-04',
      employeeCode: 'RES-04',
      username: 'mac_bgr_satmatha',
      fullName: 'Barendra Link MAC (Bogura Summit POP)',
      role: 'reseller',
      staffTier: 'reseller',
      permissions: ['create_customer', 'view_billing', 'manage_tickets'],
      zone: 'Satmatha / Sherpur Rd, Bogura',
      phone: '01715667788',
      walletBalance: 38400,
      commissionPct: 16,
      active: true,
      popId: 'pop-bogura-01',
      cityPop: 'Bogura — Satmatha POP',
      nttnLinkId: 'SUMMIT-LMD-NRTH-100G',
      nttnCarrier: 'Summit Communications (NTTN)',
      vlanId: 2208,
      vlanStatus: 'Active',
      bandwidthPoolMbps: 1000,
      currentUsageMbps: 690,
      assignedRouterId: 'rt-core-01',
      assignedOltId: 'olt-zte-05',
      assignedOltPorts: ['GPON 0/1'],
      assignedSplitterIds: ['spl-06'],
      wholesaleRates: {
        'pkg-10': 275,
        'pkg-20': 355,
        'pkg-30': 470,
        'pkg-40': 590,
        'pkg-50': 670,
        'pkg-70': 770,
        'pkg-90': 930,
        'pkg-120': 1160,
        'pkg-150': 1580,
        'pkg-200': 2020,
      },
      overdraftLimitBdt: 12000,
      smsSellingPriceBdt: 0.45,
      resellerBrandName: 'Barendra Link ISP',
      smsSenderId: 'BARENDRA',
      totalProfitEarnedBdt: 51750,
      createdById: 'system-master',
      createdByCode: 'HEAD-01',
      createdByName: 'Head of Operations',
      passwordHash: defaultStaffHash,
      createdAt: '2025-06-18T09:00:00.000Z',
    },
    {
      id: 'stf-mkt-leader-01',
      employeeCode: 'MKT-TL-01',
      username: 'mkt_leader_dhaka',
      fullName: 'Tanvir Ahmed (Marketing Team Leader)',
      role: 'marketing',
      staffTier: 'marketing-leader',
      marketingLevel: 'leader',
      permissions: [...MARKETING_PERMISSIONS],
      zone: 'All Dhaka POPs (Mirpur / Uttara / Gulshan)',
      phone: '01712008811',
      walletBalance: 0,
      active: true,
      popId: 'pop-mirpur-01',
      cityPop: 'Dhaka — Central Marketing HQ',
      createdById: 'system-master',
      createdByCode: 'HEAD-01',
      createdByName: 'Head of Operations',
      passwordHash: defaultStaffHash,
      createdAt: '2025-07-01T09:00:00.000Z',
    },
    {
      id: 'stf-mkt-01',
      employeeCode: 'MKT-01',
      username: 'mkt_mirpur_rafi',
      fullName: 'Rafiul Karim (Field Sales — Mirpur POP)',
      role: 'marketing',
      staffTier: 'marketing-executive',
      marketingLevel: 'officer',
      permissions: ['mkt_add_leads', 'mkt_upload_csv', 'mkt_edit_remarks'],
      zone: 'Mirpur 10 / 11 / Pallabi / Kazipara',
      phone: '01814229901',
      walletBalance: 0,
      active: true,
      popId: 'pop-mirpur-01',
      cityPop: 'Dhaka — Mirpur-10 Core',
      createdById: 'stf-mkt-leader-01',
      createdByCode: 'MKT-TL-01',
      createdByName: 'Tanvir Ahmed (Marketing Team Leader)',
      supervisorId: 'stf-mkt-leader-01',
      passwordHash: defaultStaffHash,
      createdAt: '2025-07-12T09:00:00.000Z',
    },
    {
      id: 'stf-mkt-02',
      employeeCode: 'MKT-02',
      username: 'mkt_uttara_nadia',
      fullName: 'Nadia Sultana (Field Sales — Uttara POP)',
      role: 'marketing',
      staffTier: 'marketing-executive',
      marketingLevel: 'officer',
      permissions: ['mkt_add_leads', 'mkt_edit_remarks'],
      zone: 'Uttara Sector 7, 11 & 13',
      phone: '01916554422',
      walletBalance: 0,
      active: true,
      popId: 'pop-uttara-01',
      cityPop: 'Dhaka — Uttara Sector-7',
      createdById: 'stf-mkt-leader-01',
      createdByCode: 'MKT-TL-01',
      createdByName: 'Tanvir Ahmed (Marketing Team Leader)',
      supervisorId: 'stf-mkt-leader-01',
      passwordHash: defaultStaffHash,
      createdAt: '2025-08-03T09:00:00.000Z',
    },
    {
      id: 'stf-col-01',
      employeeCode: 'COL-01',
      username: 'collector_mirpur',
      fullName: 'Kamrul Hasan (Field Bill Collector)',
      role: 'engineer',
      staffTier: 'bill-collector',
      permissions: ['view_billing'],
      zone: 'Mirpur 10 / Kazipara / Shewrapara',
      popId: 'pop-mirpur-01',
      phone: '01755001122',
      walletBalance: 12500,
      active: true,
      createdById: 'stf-admin-01',
      createdByCode: 'SYS-01',
      createdByName: 'Engr. Rafiqul Islam (System Engineer)',
      supervisorId: 'stf-admin-01',
      passwordHash: defaultStaffHash,
      createdAt: '2025-08-12T09:00:00.000Z',
    },
    {
      id: 'stf-acc-01',
      employeeCode: 'ACC-01',
      username: 'accounts_dhaka',
      fullName: 'Sharmin Akter (Accounts & Billing Officer)',
      role: 'accounts',
      staffTier: 'accounts-officer',
      permissions: ['view_billing', 'toggle_pppoe', 'manage_tickets'],
      zone: 'Central Accounts & Revenue HQ',
      popId: 'pop-gulshan-01',
      phone: '01755002233',
      walletBalance: 0,
      active: true,
      createdById: 'system-master',
      createdByCode: 'HEAD-01',
      createdByName: 'Head of Operations',
      passwordHash: defaultStaffHash,
      createdAt: '2025-08-15T09:00:00.000Z',
    },
    {
      id: 'stf-str-01',
      employeeCode: 'STR-01',
      username: 'store_dhaka',
      fullName: 'Sohel Rana (Store & Inventory Keeper)',
      role: 'engineer',
      staffTier: 'store-keeper',
      permissions: ['edit_splitter_map'],
      zone: 'Central Fiber & CPE Warehouse',
      popId: 'pop-mirpur-01',
      phone: '01755003344',
      walletBalance: 0,
      active: true,
      createdById: 'stf-admin-01',
      createdByCode: 'SYS-01',
      createdByName: 'Engr. Rafiqul Islam (System Engineer)',
      supervisorId: 'stf-admin-01',
      passwordHash: defaultStaffHash,
      createdAt: '2025-08-18T09:00:00.000Z',
    },
    {
      id: 'stf-med-01',
      employeeCode: 'MED-01',
      username: 'media_iptv_noc',
      fullName: 'Ariful Islam (Media & IPTV Operator)',
      role: 'noc',
      staffTier: 'media-operator',
      permissions: ['manage_tickets'],
      zone: 'BDIX FTP Cinema & Live TV Cluster',
      popId: 'pop-mirpur-01',
      phone: '01755004455',
      walletBalance: 0,
      active: true,
      createdById: 'stf-admin-01',
      createdByCode: 'SYS-01',
      createdByName: 'Engr. Rafiqul Islam (System Engineer)',
      supervisorId: 'stf-admin-01',
      passwordHash: defaultStaffHash,
      createdAt: '2025-08-20T09:00:00.000Z',
    },
    {
      id: 'stf-aud-01',
      employeeCode: 'AUD-01',
      username: 'btrc_auditor',
      fullName: 'Zahir Uddin (BTRC & Security Auditor)',
      role: 'noc',
      staffTier: 'compliance-auditor',
      permissions: ['view_olt_dbm', 'view_billing'],
      zone: 'National BTRC IPDR & Audit Desk',
      popId: 'pop-gulshan-01',
      phone: '01755005566',
      walletBalance: 0,
      active: true,
      createdById: 'system-master',
      createdByCode: 'HEAD-01',
      createdByName: 'Head of Operations',
      passwordHash: defaultStaffHash,
      createdAt: '2025-08-22T09:00:00.000Z',
    },
    {
      id: 'stf-hr-01',
      employeeCode: 'HR-01',
      username: 'hr_payroll_dhaka',
      fullName: 'Nusrat Jahan (HR & Attendance Admin)',
      role: 'admin',
      staffTier: 'hr-payroll-admin',
      permissions: ['view_billing', 'manage_tickets'],
      zone: 'Corporate HR & Field Attendance HQ',
      popId: 'pop-gulshan-01',
      phone: '01755006677',
      walletBalance: 0,
      active: true,
      createdById: 'system-master',
      createdByCode: 'HEAD-01',
      createdByName: 'Head of Operations',
      passwordHash: defaultStaffHash,
      createdAt: '2025-08-25T09:00:00.000Z',
    },
  ];

  const transactions: BillingTransaction[] = [
    {
      id: 'tx-01',
      trxId: 'BK9X4M2810',
      type: 'Webhook Renewal',
      gateway: 'bKash',
      userId: 'FC-1002',
      subscriberName: 'Apex Logistics Bangladesh Ltd',
      amount: 2500,
      mobileNumber: '01819556677',
      reason: 'bKash Webhook Auto-Renewal (Alo 200 Mbps Corporate DIA)',
      performedBy: 'bKash Webhook Engine',
      createdAt: '2026-12-02T03:15:00.000Z',
    },
    {
      id: 'tx-02',
      trxId: 'NG7P2K9401',
      type: 'Online Payment',
      gateway: 'Nagad',
      userId: 'FC-1005',
      subscriberName: 'Mahmudul Hasan Shakib',
      amount: 1500,
      mobileNumber: '01677441122',
      reason: 'Alo 120 Mbps Gamer Renewal',
      performedBy: 'Client (Nagad Checkout)',
      createdAt: '2026-12-02T01:42:00.000Z',
    },
    {
      id: 'tx-03',
      trxId: 'RK5D8L3012',
      type: 'Webhook Renewal',
      gateway: 'Rocket',
      userId: 'FC-1009',
      subscriberName: 'Tariqul Islam Rony',
      amount: 1200,
      mobileNumber: '01788123456',
      reason: 'DBBL Rocket SMS Webhook Auto-Renewal',
      performedBy: 'Rocket SMS Parser',
      createdAt: '2026-12-01T18:20:00.000Z',
    },
    {
      id: 'tx-04',
      trxId: 'ADJ-20261201-01',
      type: 'Manual Adjustment',
      gateway: 'System Adjustment',
      userId: 'FC-1003',
      subscriberName: 'Nusrat Jahan Mim',
      amount: 200,
      adjustmentDirection: 'credit',
      reason: 'Optical splice downtime credit rebate',
      performedBy: 'admin_dhaka',
      createdAt: '2026-12-01T11:05:00.000Z',
    },
    {
      id: 'tx-05',
      trxId: 'TRF-20261201-02',
      type: 'Balance Transfer',
      gateway: 'Wallet Transfer',
      userId: 'FC-1007',
      subscriberName: 'NorthStar Software Studio',
      amount: 3000,
      senderWallet: 'System Master Wallet',
      receiverWallet: 'FC-1007 Wallet',
      reason: 'Advance SLA retainer credit',
      performedBy: 'System Master',
      createdAt: '2026-12-01T09:20:00.000Z',
    },
  ];

  const tickets: SupportTicket[] = [
    {
      id: 'tkt-01',
      ticketNo: 'ALO-TKT-401',
      userId: 'FC-1005',
      subscriberName: 'Mahmudul Hasan Shakib',
      category: 'LOS / Fiber Cut',
      priority: 'Critical',
      message: 'Red LOS light blinking on ONU (-31.20 dBm) after road construction near Kazipara Lane 6.',
      status: 'Open',
      assignedTo: 'engr_mirpur',
      splitterCode: 'SPL-KAZ-E',
      splitterLocation: 'East Kazipara Main Road (DESCO-P709)',
      createdAt: new Date(Date.now() - 142 * 60000).toISOString(),
    },
    {
      id: 'tkt-02',
      ticketNo: 'ALO-TKT-402',
      userId: 'FC-1002',
      subscriberName: 'Apex Logistics Bangladesh Ltd',
      category: 'Slow Speed',
      priority: 'Corporate',
      message: 'Corporate 200 Mbps DIA branch experiencing intermittent packet loss on secondary VLAN 205.',
      status: 'In Progress',
      assignedTo: 'admin_dhaka',
      splitterCode: 'SPL-GUL-C',
      splitterLocation: 'Tower 42, Road 11, Banani Corporate Hub',
      createdAt: new Date(Date.now() - 74 * 60000).toISOString(),
    },
    {
      id: 'tkt-03',
      ticketNo: 'ALO-TKT-403',
      userId: 'FC-1010',
      subscriberName: 'Sadia Afrin Khan',
      category: 'ONU Installation',
      priority: 'Critical',
      message: 'Drop fiber splice check requested on SPL-UTT-F Port #7 (-24.9 dBm attenuation).',
      status: 'Open',
      assignedTo: 'engr_uttara',
      splitterCode: 'SPL-UTT-F',
      splitterLocation: 'Road 14, Sector 7, Uttara (DESCO-U214)',
      createdAt: new Date(Date.now() - 38 * 60000).toISOString(),
    },
  ];

  const connectionRequests: ConnectionRequest[] = [
    {
      id: 'req-01',
      fullName: 'Shafiqul Alam',
      phone: '01722334499',
      address: 'House 14, Road 6, Block C, Mirpur 10',
      connectionType: 'PPPoE',
      packageName: 'Alo 70 Mbps Fiber Pro',
      speedMbps: 70,
      monthlyFee: 1000,
      status: 'Pending',
      createdAt: '2026-12-02T01:15:00.000Z',
    },
  ];

function createDefaultHardwareSettings(): HardwareIntegrationSettings {
  return {
    mikrotik: {
      host: '103.145.120.1',
      port: 8728,
      user: 'admin',
      wanInterface: 'sfp-plus1',
      status: 'Not Configured',
    },
    olt: {
      brand: 'VSOL',
      ip: '172.16.10.2',
      snmpPort: 161,
      pollIntervalSec: 60,
      customOidEnabled: false,
      rxPowerOid: '1.3.6.1.4.1.37950.1.1.5.12.2.1.8.1.7',
      fiberDistanceOid: '1.3.6.1.4.1.37950.1.1.5.12.2.1.8.1.11',
      status: 'Not Configured',
    },
    freeradiusDb: {
      host: '127.0.0.1',
      port: 3306,
      database: 'radius',
      user: 'radius',
      status: 'Not Configured',
    },
    webhookSms: {
      smsApiUrl: '',
      status: 'Not Configured',
    },
    security: {
      secretAdminPath: '/admin-vault',
      requireRoleLock: true,
      enforceSecretPath: false,
    },
  };
}

  const loginBanner: LoginBanner = {
    enabled: true,
    title: 'Scheduled Mirpur-10 Core Splicing Notice',
    message:
      'Brief 4-minute optical cutover on GPON 0/3 (SPL-PAL-B) tonight at 02:30 AM BST. bKash/Nagad auto-renewal remains active 24/7.',
    severity: 'info',
    updatedAt: now,
    updatedBy: 'Head of Operations',
  };

  const popStations: PopStation[] = [
    {
      id: 'pop-mirpur-01',
      code: 'POP-DHK-M10',
      name: 'Dhaka Core — Mirpur-10 NOC POP',
      zone: 'Mirpur 10 / Pallabi / Kazipara',
      address: 'Road 4, Block C, Mirpur-10, Dhaka 1216',
      upsBackupHours: 14,
      routerId: 'rt-pop-02',
      oltCount: 2,
      status: 'Online',
      latitude: 23.8069,
      longitude: 90.3687,
      city: 'Dhaka Core',
      district: 'Dhaka',
      carrierHost: 'Own Overhead/Underground Core',
      coreRouterName: 'CCR2216-DHK-CORE-01',
      bgpStatus: 'Established',
      ospfStatus: 'Full',
      capacityLabel: '100G QSFP28',
      activeMacUplinks: 14,
      latencyMs: 1.1,
      packetLossPct: 0.0,
    },
    {
      id: 'pop-gulshan-01',
      code: 'POP-DHK-GUL',
      name: 'Gulshan / Banani BDIX Core POP',
      zone: 'Gulshan / Banani Corporate',
      address: 'Tower 42, Road 11, Banani, Dhaka 1213',
      upsBackupHours: 18,
      routerId: 'rt-core-01',
      oltCount: 2,
      status: 'Online',
      latitude: 23.7937,
      longitude: 90.4066,
      city: 'Gulshan-2',
      district: 'Dhaka',
      carrierHost: 'Own Overhead/Underground Core',
      coreRouterName: 'CCR2216-GUL-IX-01',
      bgpStatus: 'Established',
      ospfStatus: 'Full',
      capacityLabel: '100G QSFP28',
      activeMacUplinks: 19,
      latencyMs: 0.9,
      packetLossPct: 0.0,
    },
    {
      id: 'pop-uttara-01',
      code: 'POP-DHK-UTT',
      name: 'Uttara Sector-7 North Gateway POP',
      zone: 'Uttara Sector 7 & 11',
      address: 'Sector 7 Lake Drive, Uttara, Dhaka 1230',
      upsBackupHours: 10,
      routerId: 'rt-core-01',
      oltCount: 1,
      status: 'Online',
      latitude: 23.8721,
      longitude: 90.3911,
      city: 'Uttara',
      district: 'Dhaka',
      carrierHost: 'Summit Communications (NTTN)',
      coreRouterName: 'CCR2116-UTT-AGG-01',
      bgpStatus: 'Established',
      ospfStatus: 'Full',
      capacityLabel: '40G QSFP+',
      activeMacUplinks: 9,
      latencyMs: 1.8,
      packetLossPct: 0.0,
    },
    {
      id: 'pop-gazipur-01',
      code: 'POP-GZP-01',
      name: 'Gazipur Chowrasta NTTN POP',
      zone: 'Gazipur / Tongi Industrial',
      address: 'Joydebpur Chowrasta Telecom Hub, Gazipur',
      upsBackupHours: 12,
      routerId: 'rt-core-01',
      oltCount: 2,
      status: 'Online',
      latitude: 23.9999,
      longitude: 90.4203,
      city: 'Gazipur',
      district: 'Gazipur',
      carrierHost: 'Summit Communications (NTTN)',
      coreRouterName: 'CCR2116-GZP-CORE',
      bgpStatus: 'Established',
      ospfStatus: 'Full',
      capacityLabel: '40G QSFP+',
      activeMacUplinks: 11,
      latencyMs: 3.4,
      packetLossPct: 0.0,
    },
    {
      id: 'pop-tangail-01',
      code: 'POP-TGL-01',
      name: 'Tangail Bypass Aggregation POP',
      zone: 'Tangail Sadar / Mirzapur',
      address: 'New Bus Stand Fiber Node, Tangail',
      upsBackupHours: 8,
      routerId: 'rt-core-01',
      oltCount: 1,
      status: 'Online',
      latitude: 24.2513,
      longitude: 89.9167,
      city: 'Tangail',
      district: 'Tangail',
      carrierHost: 'Summit Communications (NTTN)',
      coreRouterName: 'CCR2004-TGL-PE',
      bgpStatus: 'Established',
      ospfStatus: 'Full',
      capacityLabel: '10G SFP+',
      activeMacUplinks: 5,
      latencyMs: 6.2,
      packetLossPct: 0.0,
    },
    {
      id: 'pop-bogura-01',
      code: 'POP-BGR-01',
      name: 'Bogura Satmatha North-Hub POP',
      zone: 'Bogura Sadar / Sherpur Rd',
      address: 'Satmatha Summit Co-Location Rack B4, Bogura',
      upsBackupHours: 12,
      routerId: 'rt-core-01',
      oltCount: 2,
      status: 'Online',
      latitude: 24.8481,
      longitude: 89.3729,
      city: 'Bogura',
      district: 'Bogura',
      carrierHost: 'Summit Communications (NTTN)',
      coreRouterName: 'CCR2116-BGR-NISP',
      bgpStatus: 'Established',
      ospfStatus: 'Full',
      capacityLabel: '40G QSFP+',
      activeMacUplinks: 12,
      latencyMs: 9.8,
      packetLossPct: 0.02,
    },
    {
      id: 'pop-rangpur-01',
      code: 'POP-RNG-01',
      name: 'Rangpur Jahaj Company POP',
      zone: 'Rangpur City / Medical More',
      address: 'Station Road Summit POP, Rangpur',
      upsBackupHours: 10,
      routerId: 'rt-core-01',
      oltCount: 1,
      status: 'Battery Backup',
      latitude: 25.7439,
      longitude: 89.2752,
      city: 'Rangpur',
      district: 'Rangpur',
      carrierHost: 'Summit Communications (NTTN)',
      coreRouterName: 'CCR2004-RNG-PE',
      bgpStatus: 'Established',
      ospfStatus: 'Full',
      capacityLabel: '10G SFP+',
      activeMacUplinks: 7,
      latencyMs: 14.5,
      packetLossPct: 0.05,
    },
    {
      id: 'pop-cumilla-01',
      code: 'POP-CML-01',
      name: 'Cumilla Kandirpar F@H POP',
      zone: 'Cumilla Sadar / EPZ',
      address: 'Kandirpar Fiber@Home Co-Lo, Cumilla',
      upsBackupHours: 12,
      routerId: 'rt-core-01',
      oltCount: 1,
      status: 'Online',
      latitude: 23.4607,
      longitude: 91.1809,
      city: 'Cumilla',
      district: 'Cumilla',
      carrierHost: 'Fiber@Home (NTTN)',
      coreRouterName: 'CCR2116-CML-PE',
      bgpStatus: 'Established',
      ospfStatus: 'Full',
      capacityLabel: '40G QSFP+',
      activeMacUplinks: 8,
      latencyMs: 5.4,
      packetLossPct: 0.0,
    },
    {
      id: 'pop-chattogram-01',
      code: 'POP-CTG-01',
      name: 'Chattogram Agrabad IIG/NTTN POP',
      zone: 'Agrabad / GEC / Halishahar',
      address: 'Agrabad Commercial Area Fiber@Home Node, Chattogram',
      upsBackupHours: 16,
      routerId: 'rt-core-01',
      oltCount: 3,
      status: 'Online',
      latitude: 22.3351,
      longitude: 91.8127,
      city: 'Chattogram',
      district: 'Chattogram',
      carrierHost: 'Fiber@Home (NTTN)',
      coreRouterName: 'CCR2216-CTG-CORE',
      bgpStatus: 'Established',
      ospfStatus: 'Full',
      capacityLabel: '100G QSFP28',
      activeMacUplinks: 18,
      latencyMs: 8.6,
      packetLossPct: 0.0,
    },
    {
      id: 'pop-sylhet-01',
      code: 'POP-SYL-01',
      name: 'Sylhet Zindabazar East Core POP',
      zone: 'Zindabazar / Amberkhana',
      address: 'Zindabazar Summit Co-Location, Sylhet',
      upsBackupHours: 10,
      routerId: 'rt-core-01',
      oltCount: 1,
      status: 'Online',
      latitude: 24.8949,
      longitude: 91.8687,
      city: 'Sylhet',
      district: 'Sylhet',
      carrierHost: 'Summit Communications (NTTN)',
      coreRouterName: 'CCR2116-SYL-PE',
      bgpStatus: 'Established',
      ospfStatus: 'Full',
      capacityLabel: '40G QSFP+',
      activeMacUplinks: 6,
      latencyMs: 11.2,
      packetLossPct: 0.01,
    },
  ];

  const radiusSessions: RadiusSessionLog[] = [
    {
      id: 'rad-01',
      acctSessionId: '81a0041c',
      userId: 'FC-1001',
      pppoeUsername: 'alo_tanvir1001',
      nasIpAddress: '103.145.120.18',
      callingStationId: 'E0:67:B3:11:4A:01',
      framedIpAddress: '10.10.20.14',
      vlanId: 101,
      interfaceName: 'sfp-plus1-OLT',
      startTime: '2026-11-18T04:12:00.000Z',
      sessionTimeSec: 1232520,
      inputOctetsMb: 42810,
      outputOctetsMb: 192400,
      terminateCause: 'Online',
    },
    {
      id: 'rad-02',
      acctSessionId: '81a0042f',
      userId: 'FC-1002',
      pppoeUsername: 'corp_apex1002',
      nasIpAddress: '103.145.120.2',
      callingStationId: 'C4:70:0B:92:18:22',
      framedIpAddress: '103.145.121.14',
      vlanId: 205,
      interfaceName: 'ether2-CORP',
      startTime: '2026-10-21T09:00:00.000Z',
      sessionTimeSec: 3668640,
      inputOctetsMb: 184200,
      outputOctetsMb: 612900,
      terminateCause: 'Online',
    },
    {
      id: 'rad-03',
      acctSessionId: '81a0038d',
      userId: 'FC-1005',
      pppoeUsername: 'alo_mahmud1005',
      nasIpAddress: '103.145.120.18',
      callingStationId: 'E0:67:B3:99:12:88',
      framedIpAddress: '10.10.25.92',
      vlanId: 105,
      interfaceName: 'sfp-plus1-OLT',
      startTime: '2026-11-29T12:15:00.000Z',
      stopTime: '2026-12-02T02:05:00.000Z',
      sessionTimeSec: 222600,
      inputOctetsMb: 9810,
      outputOctetsMb: 84120,
      terminateCause: 'Lost-Carrier',
    },
    {
      id: 'rad-04',
      acctSessionId: '81a0031b',
      userId: 'FC-1006',
      pppoeUsername: 'alo_farhana1006',
      nasIpAddress: '103.145.120.18',
      callingStationId: 'A4:2B:8C:14:22:70',
      framedIpAddress: '10.10.20.49',
      vlanId: 101,
      interfaceName: 'sfp-plus1-OLT',
      startTime: '2026-11-22T06:00:00.000Z',
      stopTime: '2026-12-01T00:02:00.000Z',
      sessionTimeSec: 756120,
      inputOctetsMb: 3420,
      outputOctetsMb: 31200,
      terminateCause: 'Admin-Reset',
    },
    {
      id: 'rad-05',
      acctSessionId: '81a0049e',
      userId: 'FC-1007',
      pppoeUsername: 'corp_northstar',
      nasIpAddress: '103.145.120.2',
      callingStationId: 'C4:70:0B:45:81:99',
      framedIpAddress: '103.145.121.62',
      vlanId: 205,
      interfaceName: 'ether2-CORP',
      startTime: '2026-11-04T07:10:00.000Z',
      sessionTimeSec: 2470200,
      inputOctetsMb: 98400,
      outputOctetsMb: 441800,
      terminateCause: 'Online',
    },
    {
      id: 'rad-06',
      acctSessionId: '81a0051a',
      userId: 'FC-1009',
      pppoeUsername: 'alo_tariq1009',
      nasIpAddress: '103.145.120.2',
      callingStationId: '70:A5:6A:22:91:0C',
      framedIpAddress: '10.20.14.23',
      vlanId: 310,
      interfaceName: 'vlan310-UTTARA',
      startTime: '2026-11-20T14:20:00.000Z',
      sessionTimeSec: 1018920,
      inputOctetsMb: 31200,
      outputOctetsMb: 148500,
      terminateCause: 'Online',
    },
    {
      id: 'rad-07',
      acctSessionId: '81a00411',
      userId: 'FC-1003',
      pppoeUsername: 'alo_nusrat1003',
      nasIpAddress: '103.145.120.18',
      callingStationId: '48:8F:5A:30:9C:11',
      framedIpAddress: '10.10.22.41',
      vlanId: 103,
      interfaceName: 'sfp-plus1-OLT',
      startTime: '2026-11-30T03:00:00.000Z',
      sessionTimeSec: 184680,
      inputOctetsMb: 4210,
      outputOctetsMb: 28900,
      terminateCause: 'Online',
    },
    {
      id: 'rad-08',
      acctSessionId: '81a00399',
      userId: 'FC-1008',
      pppoeUsername: 'alo_kamrul1008',
      nasIpAddress: '103.145.120.18',
      callingStationId: 'E0:67:B3:71:3C:55',
      framedIpAddress: '10.10.25.108',
      vlanId: 105,
      interfaceName: 'sfp-plus1-OLT',
      startTime: '2026-11-24T19:40:00.000Z',
      stopTime: '2026-11-25T02:10:00.000Z',
      sessionTimeSec: 23400,
      inputOctetsMb: 640,
      outputOctetsMb: 5400,
      terminateCause: 'User-Request',
    },
  ];

  const billingCycleConfig: BillingCycleConfig = {
    autoDisconnectEnabled: true,
    graceDays: 3,
    billingHourUtc: 18,
    reminderDaysBefore: 2,
    autoReactivateOnPay: true,
    lastRunAt: '2026-12-01T18:00:00.000Z',
  };

  const smsLogs: SmsLog[] = [
    {
      id: 'sms-01',
      userId: 'FC-1001',
      recipientName: 'Tanvir Ahmed Chowdhury',
      phone: '01711223344',
      message: 'Dear Tanvir (FC-1001), your monthly internet bill ৳1,000 is due on 2026-12-05. Pay via bKash/Nagad using User ID FC-1001.',
      channel: 'SMS',
      gatewayStatus: 'Delivered',
      sentBy: 'System Auto-Billing',
      createdAt: '2026-12-02T01:00:00.000Z',
    },
    {
      id: 'sms-02',
      userId: 'FC-1006',
      recipientName: 'Farhana Yasmin',
      phone: '01733998811',
      message: 'Notice: Your connection FC-1006 has been suspended due to overdue invoice ৳500. Pay online to auto-reactivate within 5 sec.',
      channel: 'SMS',
      gatewayStatus: 'Delivered',
      sentBy: 'reseller_mirpur',
      createdAt: '2026-12-01T14:30:00.000Z',
    },
    {
      id: 'sms-03',
      userId: 'FC-1002',
      recipientName: 'Apex Logistics Bangladesh Ltd',
      phone: '01819556677',
      message: 'Payment Confirmed: ৳2,500 received via bKash (BK9X4M2810). Next bill date 2026-12-08. Thank you for choosing ALOBD Ltd.',
      channel: 'WhatsApp',
      gatewayStatus: 'Delivered',
      sentBy: 'Webhook Engine',
      createdAt: '2026-12-02T03:16:00.000Z',
    },
  ];

  const todoTasks: TodoTask[] = [
    {
      id: 'todo-01',
      title: 'Inspect optical splice tray at SPL-KAZ-E (East Kazipara DESCO-P709)',
      type: 'Task',
      targetUserId: 'FC-1005',
      dueAt: '2026-12-02T12:00:00.000Z',
      assignedTo: 'engr_mirpur',
      completed: false,
      createdAt: '2026-12-02T02:20:00.000Z',
    },
    {
      id: 'todo-02',
      title: 'Scheduled grace-period disconnect if unpaid (FC-1006)',
      type: 'Scheduled Disconnect',
      targetUserId: 'FC-1006',
      dueAt: '2026-12-03T18:00:00.000Z',
      assignedTo: 'admin_dhaka',
      completed: true,
      createdAt: '2026-12-01T09:00:00.000Z',
    },
    {
      id: 'todo-03',
      title: 'Upgrade FC-1003 from 30 Mbps Home Plus to 40 Mbps PPPoE on next cycle',
      type: 'Scheduled Package Change',
      targetUserId: 'FC-1003',
      targetSpeedMbps: 40,
      dueAt: '2026-12-10T00:00:00.000Z',
      assignedTo: 'admin_dhaka',
      completed: false,
      createdAt: '2026-12-01T15:45:00.000Z',
    },
  ];

  const ticketTopics: TicketTopic[] = [
    { id: 'top-01', name: 'LOS / Fiber Cut', slaHours: 4, defaultAssigneeRole: 'engineer', active: true },
    { id: 'top-02', name: 'Slow Speed', slaHours: 6, defaultAssigneeRole: 'engineer', active: true },
    { id: 'top-03', name: 'ONU Installation', slaHours: 12, defaultAssigneeRole: 'engineer', active: true },
    { id: 'top-04', name: 'Line Unblock', slaHours: 1, defaultAssigneeRole: 'admin', active: true },
    { id: 'top-05', name: 'Billing Query', slaHours: 8, defaultAssigneeRole: 'admin', active: true },
    { id: 'top-06', name: 'Router Setup', slaHours: 12, defaultAssigneeRole: 'engineer', active: true },
  ];

  const seedSubCoords: Record<string, { lat: number; lng: number }> = {
    'FC-1001': { lat: 23.8086, lng: 90.3712 },
    'FC-1002': { lat: 23.7945, lng: 90.4081 },
    'FC-1003': { lat: 23.8258, lng: 90.3679 },
    'FC-1004': { lat: 23.7998, lng: 90.4167 },
    'FC-1005': { lat: 23.7924, lng: 90.3768 },
    'FC-1006': { lat: 23.8047, lng: 90.3659 },
    'FC-1007': { lat: 23.7929, lng: 90.4054 },
    'FC-1008': { lat: 23.7995, lng: 90.3752 },
    'FC-1009': { lat: 23.8703, lng: 90.4004 },
    'FC-1010': { lat: 23.8654, lng: 90.4018 },
  };

  const enrichedSubscribers = subscribers.map((sub, idx) => {
    const popId =
      sub.oltId === 'olt-vsol-01'
        ? 'pop-mirpur-01'
        : sub.oltId === 'olt-tbs-03'
          ? 'pop-uttara-01'
          : 'pop-gulshan-01';
    const interfaceName =
      sub.connectionType === 'Corporate'
        ? 'ether2-CORP'
        : sub.oltId === 'olt-tbs-03'
          ? 'vlan310-UTTARA'
          : sub.oltId === 'olt-bdcom-02'
            ? 'ether3-BANANI-OLT'
            : 'sfp-plus1-OLT';
    const disconnectReason: Subscriber['disconnectReason'] =
      sub.status === 'Suspended'
        ? 'Payment Due'
        : sub.opticalHealth === 'LOS / Critical'
          ? 'Fiber Cut / LOS'
          : undefined;
    const reconnectedAt = idx === 4 || idx === 8 ? '2026-12-01T18:25:00.000Z' : undefined;
    const coord = seedSubCoords[sub.userId];
    return {
      ...sub,
      popId,
      interfaceName,
      disconnectReason,
      reconnectedAt,
      latitude: sub.latitude ?? coord?.lat ?? 23.8103,
      longitude: sub.longitude ?? coord?.lng ?? 90.4125,
    };
  });

  // Sync splitter usedPorts from real assigned subscriber counts
  splitters.forEach((sp) => {
    sp.usedPorts = enrichedSubscribers.filter((s) => s.splitterId === sp.id).length;
  });

  const discoveredOnus: DiscoveredOnu[] = [
    {
      id: 'onu-disc-01',
      onuMac: 'E0:67:B3:9A:11:4C',
      serialNumber: 'VSOL-98241104',
      vendorModel: 'VSOL V2801SG (1GE GPON)',
      oltId: 'olt-vsol-01',
      oltName: 'OLT-Mirpur-VSOL-01',
      ponPort: 'PON 0/2',
      detectedRxDbm: -18.6,
      estimatedOltToSplitterMeters: 1250,
      suggestedSplitterId: 'spl-01',
      suggestedVlanId: 102,
      detectedAt: now,
    },
    {
      id: 'onu-disc-02',
      onuMac: 'FC:4D:D4:7E:22:09',
      serialNumber: 'BDCM-77412098',
      vendorModel: 'BDCOM GP1704 (4GE WiFi)',
      oltId: 'olt-bdcom-02',
      oltName: 'OLT-Gulshan-BDCOM-02',
      ponPort: 'PON 0/3',
      detectedRxDbm: -20.4,
      estimatedOltToSplitterMeters: 1480,
      suggestedSplitterId: 'spl-03',
      suggestedVlanId: 105,
      detectedAt: now,
    },
  ];

  const alertBotConfig: AlertBotConfig = {
    telegramEnabled: true,
    telegramChatId: '-100214598712',
    whatsappEnabled: false,
    whatsappWebhookUrl: '',
    notifyOnLos: true,
    notifyOnTicket: true,
    notifyOnDueSuspend: true,
    lastAlertAt: now,
  };

  const alertLogs: AlertLog[] = [
    {
      id: 'alt-01',
      eventType: 'LOS / Fiber Cut',
      channel: 'System Log',
      title: 'LOS Alert: FC-1003 Optical Loss (-31.40 dBm)',
      message: 'Subscriber FC-1003 (Nusrat Jahan) dropped to -31.40 dBm on PON 0/1 · SPL-GUL-11 (2,190m).',
      gpsPin: '23.7925,90.4078',
      distanceMeters: 2190,
      delivered: true,
      createdAt: now,
    },
  ];

  const resellerTopUpRequests: ResellerTopUpRequest[] = [
    {
      id: 'topup-01',
      resellerId: 'stf-res-01',
      resellerName: 'Kamrul Hasan (Mirpur SDT)',
      resellerZone: 'Mirpur 10 / Pallabi / Kazipara',
      amount: 15000,
      gateway: 'bKash',
      trxId: 'BK89412055',
      note: 'Monthly Mirpur SDT float top-up',
      status: 'Pending',
      createdAt: now,
    },
  ];

  const inventoryItems: InventoryItem[] = [
    {
      id: 'inv-01',
      name: 'VSOL V2801SG GPON ONU',
      category: 'ONU',
      unit: 'pcs',
      totalStock: 42,
      usedQty: 14,
      assignedToStaffId: 'stf-eng-01',
      assignedToName: 'Mehedi Hasan (Field Eng)',
      unitCostBdt: 1450,
      updatedAt: now,
    },
    {
      id: 'inv-02',
      name: 'TP-Link Archer C6 Dual-Band Router',
      category: 'Router',
      unit: 'pcs',
      totalStock: 28,
      usedQty: 9,
      assignedToStaffId: 'stf-eng-02',
      assignedToName: 'Sajib Ahmed (Uttara Eng)',
      unitCostBdt: 2650,
      updatedAt: now,
    },
    {
      id: 'inv-03',
      name: 'FTTH 2-Core Drop Fiber Drum (2000m)',
      category: 'Fiber Cable',
      unit: 'meters',
      totalStock: 6000,
      usedQty: 1840,
      assignedToStaffId: 'stf-eng-01',
      assignedToName: 'Mehedi Hasan (Field Eng)',
      unitCostBdt: 9,
      updatedAt: now,
    },
    {
      id: 'inv-04',
      name: 'SC/APC Fast Patch Cord (3m)',
      category: 'Patch Cord',
      unit: 'pcs',
      totalStock: 120,
      usedQty: 38,
      unitCostBdt: 110,
      updatedAt: now,
    },
  ];

  const fiberCoreLogs: FiberCoreLog[] = [
    {
      id: 'fcl-01',
      splitterId: 'spl-01',
      splitterCode: 'SPL-M10-01',
      usedCores: 5,
      totalCores: 8,
      cableMetersUsed: 320,
      technicianName: 'Mehedi Hasan (Field Eng)',
      notes: 'New drop line to Mirpur Block-C customer FC-1001',
      createdAt: now,
    },
  ];

  const backboneRoutes: BackboneRoute[] = [
    {
      id: 'bb-north-01',
      name: 'North Bengal 100G Core',
      linkId: 'SUMMIT-LMD-NRTH-100G',
      lambdaId: 'DWDM-CH34 / 100G-LR4',
      carrier: 'Summit Communications (NTTN)',
      capacityGbps: 100,
      currentLoadGbps: 61.4,
      distanceKm: 312.4,
      latencyMs: 14.5,
      packetLossPct: 0.02,
      status: 'Operational',
      waypoints: [
        { city: 'Dhaka Core', district: 'Dhaka', lat: 23.8069, lng: 90.3687, popId: 'pop-mirpur-01' },
        { city: 'Gazipur', district: 'Gazipur', lat: 23.9999, lng: 90.4203, popId: 'pop-gazipur-01' },
        { city: 'Tangail', district: 'Tangail', lat: 24.2513, lng: 89.9167, popId: 'pop-tangail-01' },
        { city: 'Bogura', district: 'Bogura', lat: 24.8481, lng: 89.3729, popId: 'pop-bogura-01' },
        { city: 'Rangpur', district: 'Rangpur', lat: 25.7439, lng: 89.2752, popId: 'pop-rangpur-01' },
      ],
      notes: 'Primary Jamuna Bridge OPGW protected DWDM ring to North Bengal MAC & corporate POPs.',
      updatedAt: now,
    },
    {
      id: 'bb-ctg-02',
      name: 'Dhaka–Chattogram 100G Express',
      linkId: 'FH-LMD-CTG-100G',
      lambdaId: 'DWDM-CH18 / 100G-ER4',
      carrier: 'Fiber@Home (NTTN)',
      capacityGbps: 100,
      currentLoadGbps: 74.8,
      distanceKm: 248.6,
      latencyMs: 8.6,
      packetLossPct: 0.0,
      status: 'Operational',
      waypoints: [
        { city: 'Dhaka Core', district: 'Dhaka', lat: 23.7937, lng: 90.4066, popId: 'pop-gulshan-01' },
        { city: 'Narayanganj', district: 'Narayanganj', lat: 23.6238, lng: 90.5000 },
        { city: 'Cumilla', district: 'Cumilla', lat: 23.4607, lng: 91.1809, popId: 'pop-cumilla-01' },
        { city: 'Feni', district: 'Feni', lat: 23.0159, lng: 91.3976 },
        { city: 'Chattogram', district: 'Chattogram', lat: 22.3351, lng: 91.8127, popId: 'pop-chattogram-01' },
      ],
      notes: 'Submarine cable IIG backhaul & Chattogram Agrabad POP transit corridor.',
      updatedAt: now,
    },
    {
      id: 'bb-syl-03',
      name: 'Sylhet 40G East Corridor',
      linkId: 'SUMMIT-LMD-SYL-40G',
      lambdaId: 'DWDM-CH22 / 40G-LR4',
      carrier: 'Summit Communications (NTTN)',
      capacityGbps: 40,
      currentLoadGbps: 26.2,
      distanceKm: 238.1,
      latencyMs: 11.2,
      packetLossPct: 0.01,
      status: 'Degraded',
      waypoints: [
        { city: 'Dhaka Core', district: 'Dhaka', lat: 23.8721, lng: 90.3911, popId: 'pop-uttara-01' },
        { city: 'Bhairab', district: 'Kishoreganj', lat: 24.0524, lng: 90.9860 },
        { city: 'Brahmanbaria', district: 'Brahmanbaria', lat: 23.9571, lng: 91.1119 },
        { city: 'Habiganj', district: 'Habiganj', lat: 24.3745, lng: 91.4155 },
        { city: 'Sylhet', district: 'Sylhet', lat: 24.8949, lng: 91.8687, popId: 'pop-sylhet-01' },
      ],
      notes: 'Minor optical attenuation (+2.1 dB) near Habiganj repeater; protection path armed.',
      updatedAt: now,
    },
    {
      id: 'bb-dhk-04',
      name: 'Dhaka Metro Own Core Ring',
      linkId: 'ALO-CORE-RING-40G',
      lambdaId: 'DARK-FIBER-P1/P2 (40G)',
      carrier: 'Own Overhead/Underground Core',
      capacityGbps: 40,
      currentLoadGbps: 29.5,
      distanceKm: 42.3,
      latencyMs: 1.1,
      packetLossPct: 0.0,
      status: 'Operational',
      waypoints: [
        { city: 'Mirpur-10 Core', district: 'Dhaka', lat: 23.8069, lng: 90.3687, popId: 'pop-mirpur-01' },
        { city: 'Gulshan-2 BDIX', district: 'Dhaka', lat: 23.7937, lng: 90.4066, popId: 'pop-gulshan-01' },
        { city: 'Uttara Sector-7', district: 'Dhaka', lat: 23.8721, lng: 90.3911, popId: 'pop-uttara-01' },
        { city: 'Motijheel IX', district: 'Dhaka', lat: 23.7330, lng: 90.4172 },
      ],
      notes: '24-core underground duct + overhead ring owned directly by ALOBD Ltd.',
      updatedAt: now,
    },
  ];

  const corporateTunnels: CorporateTunnelLink[] = [
    {
      id: 'tun-01',
      clientName: 'Dutch-Bangla Bank — Bogura Branch',
      circuitId: 'CORP-DATA-BGR-01',
      branchCity: 'Bogura',
      localIspName: 'Bogura Net ISP (3rd-Party)',
      lastMileType: 'Static IP',
      lastMileEndpoint: '103.112.44.18/30',
      tunnelProtocol: 'VPLS/MPLS',
      coreMikrotikId: 'rt-core-01',
      tunnelInterfaceName: 'vpls-dbbl-bogura',
      vlanId: 3102,
      cirMbps: 50,
      mirMbps: 100,
      liveRxMbps: 42.6,
      liveTxMbps: 31.4,
      underlayStatus: 'Reachable',
      underlayPingMs: 11.4,
      underlayPacketLossPct: 0.0,
      overlayStatus: 'Tunnel Up',
      localIspPopLabel: 'Bogura Net Local POP (Sherpur Rd)',
      localIspPopLat: 24.8422,
      localIspPopLng: 89.3691,
      branchAddress: 'Satmatha Commercial Plaza, Bogura',
      branchLat: 24.8518,
      branchLng: 89.3768,
      monthlyFeeBdt: 18500,
      lastCheckedAt: now,
      notes: 'Core banking DC-DR encrypted MPLS/VPLS circuit over local ISP static underlay.',
    },
    {
      id: 'tun-02',
      clientName: 'Square Pharma Depot — Cumilla',
      circuitId: 'CORP-DATA-CML-02',
      branchCity: 'Cumilla',
      localIspName: 'Cumilla Fiber Broadband',
      lastMileType: 'PPPoE',
      lastMileEndpoint: 'pppoe_sq_cumilla@cfb.net',
      tunnelProtocol: 'EoIP',
      coreMikrotikId: 'rt-core-01',
      tunnelInterfaceName: 'eoip-square-cml',
      vlanId: 3205,
      cirMbps: 40,
      mirMbps: 80,
      liveRxMbps: 34.8,
      liveTxMbps: 19.2,
      underlayStatus: 'Reachable',
      underlayPingMs: 8.2,
      underlayPacketLossPct: 0.0,
      overlayStatus: 'Tunnel Up',
      localIspPopLabel: 'Cumilla Fiber Kandirpar POP',
      localIspPopLat: 23.4582,
      localIspPopLng: 91.1781,
      branchAddress: 'BSCIC Industrial Zone, Cumilla',
      branchLat: 23.4694,
      branchLng: 91.2015,
      monthlyFeeBdt: 14000,
      lastCheckedAt: now,
      notes: 'ERP L2 bridge via EoIP over local ISP PPPoE access with IPSec transport.',
    },
    {
      id: 'tun-03',
      clientName: 'BRAC Bank SME — Rangpur Hub',
      circuitId: 'CORP-DATA-RNG-03',
      branchCity: 'Rangpur',
      localIspName: 'Rangpur SpeedNet',
      lastMileType: 'Static IP',
      lastMileEndpoint: '103.89.152.62/30',
      tunnelProtocol: 'L2TP',
      coreMikrotikId: 'rt-core-01',
      tunnelInterfaceName: 'l2tp-brac-rng',
      vlanId: 3309,
      cirMbps: 30,
      mirMbps: 60,
      liveRxMbps: 14.2,
      liveTxMbps: 9.8,
      underlayStatus: 'High Latency',
      underlayPingMs: 48.6,
      underlayPacketLossPct: 1.4,
      overlayStatus: 'Degraded',
      localIspPopLabel: 'Rangpur SpeedNet Station POP',
      localIspPopLat: 25.7385,
      localIspPopLng: 89.2690,
      branchAddress: 'Jahaj Company More, Rangpur',
      branchLat: 25.7521,
      branchLng: 89.2544,
      monthlyFeeBdt: 12500,
      lastCheckedAt: now,
      notes: 'Local ISP last-mile showing elevated jitter; NOC escalated ticket to Rangpur SpeedNet.',
    },
    {
      id: 'tun-04',
      clientName: 'PRAN-RFL Industrial Park — Gazipur',
      circuitId: 'CORP-DATA-GZP-04',
      branchCity: 'Gazipur',
      localIspName: 'Gazipur Link ISP',
      lastMileType: 'Static IP',
      lastMileEndpoint: '103.145.88.10/30',
      tunnelProtocol: 'QinQ VLAN',
      coreMikrotikId: 'rt-core-01',
      tunnelInterfaceName: 'qinq-svlan410-pran',
      vlanId: 410,
      cirMbps: 100,
      mirMbps: 200,
      liveRxMbps: 88.5,
      liveTxMbps: 64.1,
      underlayStatus: 'Reachable',
      underlayPingMs: 4.1,
      underlayPacketLossPct: 0.0,
      overlayStatus: 'Tunnel Up',
      localIspPopLabel: 'Gazipur Link Chowrasta POP',
      localIspPopLat: 23.9942,
      localIspPopLng: 90.4152,
      branchAddress: 'Kaliganj Factory Complex, Gazipur',
      branchLat: 23.9380,
      branchLng: 90.5572,
      monthlyFeeBdt: 36000,
      lastCheckedAt: now,
      notes: 'Double-tagged QinQ VLAN L2 transport terminating directly on Dhaka Core CCR2216.',
    },
  ];

  const wholesaleLinks: WholesalePartnerLink[] = [
    {
      id: 'whl-01',
      partnerName: 'SpeedLink Chattogram ISP',
      circuitId: 'WHL-CTG-ONU-01',
      popId: 'pop-chattogram-01',
      city: 'Chattogram',
      deliveryType: 'ONU GPON/EPON',
      assignedOnuMac: 'E0:67:B3:CC:10:01',
      assignedOnuModel: 'VSOL V2801SG-10G Bridge',
      onuRxDbm: -17.8,
      fiberDistanceKm: 1.42,
      opticalHealth: 'Optimal',
      failoverRole: 'Secondary / Backup',
      primaryLinkStatus: 'Up',
      failoverActive: false,
      bgpAsn: 'AS139204',
      ipBlock: '103.145.122.0/29',
      vlanId: 2801,
      committedMbps: 500,
      burstMbps: 800,
      liveRxMbps: 46.2,
      liveTxMbps: 18.4,
      throttled: false,
      rxHistory: [42, 48, 45, 51, 44, 49, 47, 43, 46, 48, 45, 46],
      txHistory: [16, 19, 18, 21, 17, 20, 18, 17, 19, 18, 17, 18],
      latitude: 22.3475,
      longitude: 91.8258,
      lastUpdatedAt: now,
    },
    {
      id: 'whl-02',
      partnerName: 'NorthStar Broadband Bogura',
      circuitId: 'WHL-BGR-SFP-02',
      popId: 'pop-bogura-01',
      city: 'Bogura',
      deliveryType: 'Dedicated SFP/VLAN',
      assignedOnuMac: 'C4:70:0B:55:21:90',
      assignedOnuModel: 'MikroTik S+31DLC10D 10G SFP+',
      onuRxDbm: -14.2,
      fiberDistanceKm: 2.85,
      opticalHealth: 'Optimal',
      failoverRole: 'Primary',
      primaryLinkStatus: 'Up',
      failoverActive: false,
      bgpAsn: 'AS138412',
      ipBlock: '103.145.122.8/29',
      vlanId: 2802,
      committedMbps: 1000,
      burstMbps: 1500,
      liveRxMbps: 764.5,
      liveTxMbps: 298.0,
      throttled: false,
      rxHistory: [690, 710, 735, 750, 742, 768, 755, 772, 760, 748, 759, 765],
      txHistory: [245, 260, 272, 285, 278, 294, 288, 301, 292, 286, 294, 298],
      latitude: 24.8562,
      longitude: 89.3812,
      lastUpdatedAt: now,
    },
    {
      id: 'whl-03',
      partnerName: 'MetroWave Sylhet ISP',
      circuitId: 'WHL-SYL-ONU-03',
      popId: 'pop-sylhet-01',
      city: 'Sylhet',
      deliveryType: 'ONU GPON/EPON',
      assignedOnuMac: 'FC:4D:D4:88:40:12',
      assignedOnuModel: 'BDCOM GP1702-1G Bridge',
      onuRxDbm: -21.6,
      fiberDistanceKm: 2.18,
      opticalHealth: 'Optimal',
      failoverRole: 'Secondary / Backup',
      primaryLinkStatus: 'Down',
      failoverActive: true,
      bgpAsn: 'AS141098',
      ipBlock: '103.145.122.16/30',
      vlanId: 2803,
      committedMbps: 400,
      burstMbps: 600,
      liveRxMbps: 382.4,
      liveTxMbps: 141.6,
      throttled: false,
      rxHistory: [28, 31, 29, 34, 320, 355, 372, 368, 379, 385, 376, 382],
      txHistory: [12, 14, 13, 15, 118, 129, 136, 134, 139, 144, 138, 142],
      latitude: 24.9012,
      longitude: 91.8744,
      lastUpdatedAt: now,
    },
    {
      id: 'whl-04',
      partnerName: 'DeltaNet Gazipur ISP',
      circuitId: 'WHL-GZP-SFP-04',
      popId: 'pop-gazipur-01',
      city: 'Gazipur',
      deliveryType: 'Dedicated SFP/VLAN',
      assignedOnuMac: '70:A5:6A:99:11:3E',
      assignedOnuModel: 'Huawei 10G BiDi SFP+ Module',
      onuRxDbm: -16.4,
      fiberDistanceKm: 3.12,
      opticalHealth: 'Optimal',
      failoverRole: 'Load-Balanced',
      primaryLinkStatus: 'Up',
      failoverActive: false,
      bgpAsn: 'AS137750',
      ipBlock: '103.145.122.24/29',
      vlanId: 2804,
      committedMbps: 600,
      burstMbps: 900,
      liveRxMbps: 418.0,
      liveTxMbps: 174.5,
      throttled: false,
      rxHistory: [380, 395, 405, 412, 398, 422, 415, 408, 425, 419, 412, 418],
      txHistory: [152, 160, 166, 171, 164, 178, 172, 169, 179, 176, 171, 175],
      latitude: 24.0064,
      longitude: 90.4281,
      lastUpdatedAt: now,
    },
  ];

  return {
    systemMasterHash: null,
    systemWalletBalance: 245000,
    ispProfile: createDefaultProfile(),
    packages: createDefaultPackages(),
    routers,
    olts,
    splitters,
    subscribers: enrichedSubscribers,
    staff,
    transactions,
    speedTests: [],
    tickets,
    connectionRequests,
    hardwareSettings: createDefaultHardwareSettings(),
    loginBanner,
    popStations,
    radiusSessions,
    billingCycleConfig,
    smsLogs,
    todoTasks,
    ticketTopics,
    twoFactorSecret: null,
    twoFactorEnabled: false,
    discoveredOnus,
    alertBotConfig,
    alertLogs,
    resellerTopUpRequests,
    inventoryItems,
    fiberCoreLogs,
    backboneRoutes,
    corporateTunnels,
    wholesaleLinks,
    fieldAssets: [
      {
        id: 'fa-tj-01',
        code: 'TJ-M10-01',
        name: 'Mirpur-10 Golchattar 24C Splice Closure',
        kind: 'TJ Box',
        oltId: 'olt-vsol-01',
        splitterId: 'spl-01',
        coreCount: 24,
        usedCores: 18,
        poleOwner: 'DESCO',
        address: 'Mirpur-10 Circle, Road-4 North Corner, Dhaka',
        latitude: 23.8069,
        longitude: 90.3694,
        status: 'Healthy',
        notes: '24-core dome closure; tray #1 feeds SPL-M10-A, tray #2 spare trunk',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'fa-tj-02',
        code: 'TJ-BAN-02',
        name: 'Banani Road-11 48C Main Distribution TJ',
        kind: 'TJ Box',
        oltId: 'olt-bdcom-02',
        splitterId: 'spl-03',
        coreCount: 48,
        usedCores: 34,
        poleOwner: 'DPDC',
        address: 'Road-11, Block-D Junction, Banani, Dhaka',
        latitude: 23.7931,
        longitude: 90.4052,
        status: 'Healthy',
        notes: '48C armored underground-to-overhead splice joint for Gulshan/Banani ring',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'fa-tj-03',
        code: 'TJ-UTT-03',
        name: 'Uttara Sector-7 Lake Drive 24C TJ Box',
        kind: 'TJ Box',
        oltId: 'olt-tbs-03',
        splitterId: 'spl-06',
        coreCount: 24,
        usedCores: 14,
        poleOwner: 'DESCO',
        address: 'Sector-7, Road-18 & Lake Drive Crossing, Uttara',
        latitude: 23.8712,
        longitude: 90.3992,
        status: 'Healthy',
        notes: 'Waterproof horizontal splice box feeding Uttara TBS GPON splitters',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'fa-pole-01',
        code: 'POLE-DESCO-412',
        name: 'Mirpur-10 Block-C Overhead Steel Pole',
        kind: 'Pole',
        oltId: 'olt-vsol-01',
        splitterId: 'spl-01',
        coreCount: 12,
        usedCores: 8,
        poleOwner: 'DESCO',
        address: 'House-22 Front, Road-5, Mirpur-10, Dhaka',
        latitude: 23.8084,
        longitude: 90.3712,
        status: 'Healthy',
        notes: 'Figure-8 overhead 12C drop messenger wire; slack loop 25m stored',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'fa-pole-02',
        code: 'POLE-DPDC-808',
        name: 'Gulshan-2 Avenue Crossing Pole',
        kind: 'Pole',
        oltId: 'olt-bdcom-02',
        splitterId: 'spl-03',
        coreCount: 24,
        usedCores: 16,
        poleOwner: 'DPDC',
        address: 'Gulshan Avenue South, Road-45 Corner, Dhaka',
        latitude: 23.7905,
        longitude: 90.4114,
        status: 'Healthy',
        notes: 'Corporate drop riser pole with tension clamps and 1:8 bypass loop',
        updatedAt: new Date().toISOString(),
      },
      {
        id: 'fa-pole-03',
        code: 'POLE-DESCO-709',
        name: 'East Kazipara Bazar Overhead Pole',
        kind: 'Pole',
        oltId: 'olt-vsol-01',
        splitterId: 'spl-02',
        coreCount: 12,
        usedCores: 11,
        poleOwner: 'DESCO',
        address: 'East Kazipara Main Road, Near Metro Pillar 278',
        latitude: 23.7995,
        longitude: 90.3738,
        status: 'Needs Splice Check',
        notes: 'High bend attenuation noticed after road work — dispatch splicer',
        updatedAt: new Date().toISOString(),
      },
    ],
    masterOwnerHash: null,
    activeTenantId: 'tnt-alobd-01',
    saasVendor: {
      vendorCompany: 'ALOBD Ltd',
      supportEmail: 'sales@alobd.com',
      supportHotline: '16715 / 09699 666 999',
      billingPortalLabel: 'ALOBD Ltd Carrier Cloud Licensing',
    },
    tenants: [
      {
        id: 'tnt-alobd-01',
        companyName: 'ALOBD Ltd',
        slug: 'alobd-ltd',
        customDomain: 'portal.alobd.com',
        logoUrl: '',
        logoMonogram: 'AL',
        primaryColor: '#06b6d4',
        plan: 'NTTN Carrier Unlimited',
        monthlyFeeBdt: 0,
        billingCycle: 'Lifetime',
        maxOnuLimit: 500000,
        activeOnuCount: 2840,
        activeUsersCount: 2790,
        licenseStatus: 'Active',
        expiryDate: '2099-12-31',
        lastPaymentDate: '2026-11-30',
        serverIp: '103.145.120.44',
        serverCpuPct: 34,
        serverRamUsedGb: 11.4,
        serverRamTotalGb: 32,
        serverDiskPct: 48,
        contactName: 'Mahfuzur Rahman',
        contactEmail: 'cto@alobd.com',
        contactPhone: '01711-204400',
        notes: 'ALOBD Ltd flagship Dhaka + Gazipur FTTH & Corporate DIA main portal',
        createdAt: '2025-04-12T08:00:00.000Z',
        updatedAt: now,
      },
      {
        id: 'tnt-summit-02',
        companyName: 'Summit Backbone Ops',
        slug: 'summit-backbone-ops',
        customDomain: 'core.summitnttn.com.bd',
        logoUrl: '',
        logoMonogram: 'SB',
        primaryColor: '#8b5cf6',
        plan: 'NTTN Carrier Unlimited',
        monthlyFeeBdt: 120000,
        billingCycle: 'Annual',
        maxOnuLimit: 50000,
        activeOnuCount: 19420,
        activeUsersCount: 18910,
        licenseStatus: 'Active',
        expiryDate: '2026-12-20',
        lastPaymentDate: '2025-12-20',
        serverIp: '103.84.172.10',
        serverCpuPct: 58,
        serverRamUsedGb: 46.2,
        serverRamTotalGb: 64,
        serverDiskPct: 62,
        contactName: 'Engr. Tariqul Haque',
        contactEmail: 'noc-director@summitnttn.com.bd',
        contactPhone: '01819-900112',
        notes: '64-District NTTN DWDM & Wholesale Carrier cluster (renewal due in 18 days)',
        createdAt: '2025-01-18T10:00:00.000Z',
        updatedAt: now,
      },
      {
        id: 'tnt-metronet-03',
        companyName: 'MetroNet National ISP',
        slug: 'metronet-national-isp',
        customDomain: 'portal.metronetbd.net',
        logoUrl: '',
        logoMonogram: 'MN',
        primaryColor: '#10b981',
        plan: 'National ISP Pro',
        monthlyFeeBdt: 65000,
        billingCycle: 'Monthly',
        maxOnuLimit: 10000,
        activeOnuCount: 6150,
        activeUsersCount: 5980,
        licenseStatus: 'Grace Period',
        expiryDate: '2026-12-06',
        lastPaymentDate: '2026-10-30',
        serverIp: '202.53.168.92',
        serverCpuPct: 41,
        serverRamUsedGb: 18.8,
        serverRamTotalGb: 32,
        serverDiskPct: 54,
        contactName: 'Kamruzzaman Khan',
        contactEmail: 'ops@metronetbd.net',
        contactPhone: '01755-882100',
        notes: 'Invoice pending settlement — 4 days left in payment grace period',
        createdAt: '2025-06-04T09:15:00.000Z',
        updatedAt: now,
      },
      {
        id: 'tnt-sylhet-04',
        companyName: 'Sylhet FiberLink ISP',
        slug: 'sylhet-fiberlink',
        customDomain: 'my.sylhetfiber.net.bd',
        logoUrl: '',
        logoMonogram: 'SF',
        primaryColor: '#f59e0b',
        plan: 'Starter',
        monthlyFeeBdt: 18000,
        billingCycle: 'Monthly',
        maxOnuLimit: 1000,
        activeOnuCount: 680,
        activeUsersCount: 645,
        licenseStatus: 'Suspended',
        expiryDate: '2026-11-26',
        lastPaymentDate: '2026-10-25',
        serverIp: '103.112.54.21',
        serverCpuPct: 12,
        serverRamUsedGb: 3.1,
        serverRamTotalGb: 8,
        serverDiskPct: 29,
        contactName: 'Nayeem Ahmed',
        contactEmail: 'billing@sylhetfiber.net.bd',
        contactPhone: '01715-601900',
        notes: 'Auto-locked after 6-day overdue grace window; all subscriber data preserved intact',
        createdAt: '2025-09-20T11:30:00.000Z',
        updatedAt: now,
      },
    ],
    licenseKeys: [
      (() => {
        const gen = generateDomainLockedLicenseKey({
          domain: 'portal.alobd.com',
          serverIp: '103.145.120.44',
          plan: 'National ISP Pro',
          maxOnuLimit: 5000,
          expiresAt: '2027-05-30',
        });
        return {
          id: 'lic-seed-01',
          tenantId: 'tnt-alobd-01',
          tenantName: 'ALOBD Ltd',
          licenseKey: gen.licenseKey,
          boundDomain: 'portal.alobd.com',
          boundServerIp: '103.145.120.44',
          plan: 'National ISP Pro',
          maxOnuLimit: 5000,
          issuedAt: '2026-11-30T06:00:00.000Z',
          expiresAt: '2027-05-30',
          revoked: false,
          signaturePreview: gen.signaturePreview,
        };
      })(),
      (() => {
        const gen = generateDomainLockedLicenseKey({
          domain: 'core.summitnttn.com.bd',
          serverIp: '103.84.172.10',
          plan: 'NTTN Carrier Unlimited',
          maxOnuLimit: 50000,
          expiresAt: '2026-12-20',
        });
        return {
          id: 'lic-seed-02',
          tenantId: 'tnt-summit-02',
          tenantName: 'Summit Backbone Ops',
          licenseKey: gen.licenseKey,
          boundDomain: 'core.summitnttn.com.bd',
          boundServerIp: '103.84.172.10',
          plan: 'NTTN Carrier Unlimited',
          maxOnuLimit: 50000,
          issuedAt: '2025-12-20T09:00:00.000Z',
          expiresAt: '2026-12-20',
          revoked: false,
          signaturePreview: gen.signaturePreview,
        };
      })(),
      (() => {
        const gen = generateDomainLockedLicenseKey({
          domain: 'portal.metronetbd.net',
          serverIp: '202.53.168.92',
          plan: 'National ISP Pro',
          maxOnuLimit: 10000,
          expiresAt: '2026-12-06',
        });
        return {
          id: 'lic-seed-03',
          tenantId: 'tnt-metronet-03',
          tenantName: 'MetroNet National ISP',
          licenseKey: gen.licenseKey,
          boundDomain: 'portal.metronetbd.net',
          boundServerIp: '202.53.168.92',
          plan: 'National ISP Pro',
          maxOnuLimit: 10000,
          issuedAt: '2026-10-30T11:20:00.000Z',
          expiresAt: '2026-12-06',
          revoked: false,
          signaturePreview: gen.signaturePreview,
        };
      })(),
    ],
    ipdrLogs: [
      {
        id: 'ipdr-01',
        timestamp: '2026-12-02T14:22:18.000Z',
        publicIp: '103.145.120.14',
        publicPort: 51422,
        privateIp: '10.10.20.14',
        privatePort: 49210,
        protocol: 'TCP',
        destinationIp: '142.250.193.78',
        destinationPort: 443,
        pppoeUsername: 'alo_tanvir1001',
        userId: 'FC-1001',
        subscriberName: 'Tanvir Ahmed Chowdhury',
        onuMac: 'E0:67:B3:11:4A:01',
        nasIp: '103.145.120.18',
        popName: 'Dhaka Core — Mirpur-10 NOC POP',
        bytesTransferredMb: 184.6,
      },
      {
        id: 'ipdr-02',
        timestamp: '2026-12-02T13:58:44.000Z',
        publicIp: '103.145.121.14',
        publicPort: 443,
        privateIp: '103.145.121.14',
        privatePort: 443,
        protocol: 'TCP',
        destinationIp: '172.217.166.110',
        destinationPort: 443,
        pppoeUsername: 'corp_apex1002',
        userId: 'FC-1002',
        subscriberName: 'Apex Logistics Bangladesh Ltd',
        onuMac: 'C4:70:0B:92:18:22',
        nasIp: '103.145.120.2',
        popName: 'Gulshan / Banani BDIX Core POP',
        bytesTransferredMb: 942.3,
      },
      {
        id: 'ipdr-03',
        timestamp: '2026-12-02T13:15:09.000Z',
        publicIp: '103.145.120.14',
        publicPort: 38912,
        privateIp: '10.10.22.41',
        privatePort: 53002,
        protocol: 'UDP',
        destinationIp: '157.240.22.35',
        destinationPort: 3478,
        pppoeUsername: 'alo_nusrat1003',
        userId: 'FC-1003',
        subscriberName: 'Nusrat Jahan Mim',
        onuMac: '48:8F:5A:30:9C:11',
        nasIp: '103.145.120.18',
        popName: 'Dhaka Core — Mirpur-10 NOC POP',
        bytesTransferredMb: 64.2,
      },
      {
        id: 'ipdr-04',
        timestamp: '2026-12-02T12:41:33.000Z',
        publicIp: '103.145.121.38',
        publicPort: 60441,
        privateIp: '103.145.121.38',
        privatePort: 60441,
        protocol: 'TCP',
        destinationIp: '104.18.32.47',
        destinationPort: 443,
        pppoeUsername: 'static_medcare',
        userId: 'FC-1004',
        subscriberName: 'MedCare Diagnostic Center',
        onuMac: 'D8:49:0B:61:77:04',
        nasIp: '103.145.120.2',
        popName: 'Gulshan / Banani BDIX Core POP',
        bytesTransferredMb: 412.0,
      },
      {
        id: 'ipdr-05',
        timestamp: '2026-12-02T11:05:52.000Z',
        publicIp: '103.145.120.22',
        publicPort: 41890,
        privateIp: '10.10.25.108',
        privatePort: 41890,
        protocol: 'TCP',
        destinationIp: '52.94.236.248',
        destinationPort: 443,
        pppoeUsername: 'alo_kamrul1008',
        userId: 'FC-1008',
        subscriberName: 'Kamrul Islam Babu',
        onuMac: 'E0:67:B3:71:3C:55',
        nasIp: '103.145.120.18',
        popName: 'Dhaka Core — Mirpur-10 NOC POP',
        bytesTransferredMb: 129.4,
      },
      {
        id: 'ipdr-06',
        timestamp: '2026-12-02T09:44:10.000Z',
        publicIp: '103.145.120.30',
        publicPort: 55204,
        privateIp: '10.20.14.23',
        privatePort: 51190,
        protocol: 'UDP',
        destinationIp: '162.159.135.234',
        destinationPort: 443,
        pppoeUsername: 'alo_tariq1009',
        userId: 'FC-1009',
        subscriberName: 'Tariqul Islam Rony',
        onuMac: '70:A5:6A:22:91:0C',
        nasIp: '103.145.120.2',
        popName: 'Uttara Sector-7 North Gateway POP',
        bytesTransferredMb: 518.9,
      },
      {
        id: 'ipdr-07',
        timestamp: '2026-12-02T08:19:02.000Z',
        publicIp: '103.145.121.62',
        publicPort: 22410,
        privateIp: '103.145.121.62',
        privatePort: 22410,
        protocol: 'TCP',
        destinationIp: '140.82.121.4',
        destinationPort: 22,
        pppoeUsername: 'corp_northstar',
        userId: 'FC-1007',
        subscriberName: 'NorthStar Software Studio',
        onuMac: 'C4:70:0B:45:81:99',
        nasIp: '103.145.120.2',
        popName: 'Gulshan / Banani BDIX Core POP',
        bytesTransferredMb: 310.5,
      },
      {
        id: 'ipdr-08',
        timestamp: '2026-12-01T21:48:27.000Z',
        publicIp: '103.145.120.30',
        publicPort: 47718,
        privateIp: '10.20.14.67',
        privatePort: 54012,
        protocol: 'TCP',
        destinationIp: '151.101.1.69',
        destinationPort: 443,
        pppoeUsername: 'alo_sadia1010',
        userId: 'FC-1010',
        subscriberName: 'Sadia Afrin Khan',
        onuMac: '70:A5:6A:22:91:4F',
        nasIp: '103.145.120.2',
        popName: 'Uttara Sector-7 North Gateway POP',
        bytesTransferredMb: 87.3,
      },
      {
        id: 'ipdr-09',
        timestamp: '2026-12-01T19:12:55.000Z',
        publicIp: '103.145.120.14',
        publicPort: 62011,
        privateIp: '10.10.25.92',
        privatePort: 61882,
        protocol: 'UDP',
        destinationIp: '13.107.42.14',
        destinationPort: 3074,
        pppoeUsername: 'alo_mahmud1005',
        userId: 'FC-1005',
        subscriberName: 'Mahmudul Hasan Shakib',
        onuMac: 'E0:67:B3:99:12:88',
        nasIp: '103.145.120.18',
        popName: 'Dhaka Core — Mirpur-10 NOC POP',
        bytesTransferredMb: 740.2,
      },
    ],
    stockLedger: [
      {
        id: 'sl-01',
        itemId: 'inv-cable-01',
        itemName: '12-Core Armored Drop Fiber Drum (DRUM-DHK-04)',
        category: 'Fiber Cable',
        qty: 340,
        unit: 'meters',
        action: 'Customer Install Auto-Deduct',
        engineerName: 'Sajjad Hossain (Field Fiber Tech)',
        referenceType: 'Subscriber',
        referenceId: 'FC-1001',
        notes: 'Drop cable run from SPL-M10-A Pole DESCO-P442 to Mirpur-10 Block C',
        createdAt: '2026-12-01T10:15:00.000Z',
      },
      {
        id: 'sl-02',
        itemId: 'inv-onu-01',
        itemName: 'VSOL V2801SG GPON 1GE ONU',
        category: 'ONU',
        qty: 1,
        unit: 'pcs',
        action: 'Customer Install Auto-Deduct',
        engineerName: 'Mizanur Rahman (FTTH Splicer)',
        referenceType: 'Subscriber',
        referenceId: 'FC-1009',
        notes: 'Auto-deducted on GPON provisioning in Uttara Sector-7',
        createdAt: '2026-12-01T14:40:00.000Z',
      },
      {
        id: 'sl-03',
        itemId: 'inv-tj-01',
        itemName: '24-Core Waterproof Horizontal TJ Box (Splice Closure)',
        category: 'TJ Box',
        qty: 2,
        unit: 'pcs',
        action: 'Ticket Resolution Auto-Deduct',
        engineerName: 'Sajjad Hossain (Field Fiber Tech)',
        referenceType: 'Ticket',
        referenceId: 'ALO-TKT-401',
        notes: 'Replaced water-damaged splice joint near East Kazipara road work',
        createdAt: '2026-12-02T03:05:00.000Z',
      },
      {
        id: 'sl-04',
        itemId: 'inv-sfp-01',
        itemName: '10G SFP+ BiDi 20km Carrier Transceiver',
        category: 'SFP Module',
        qty: 4,
        unit: 'pcs',
        action: 'Issue to Engineer',
        engineerName: 'Mizanur Rahman (FTTH Splicer)',
        referenceType: 'Warehouse',
        referenceId: 'POP-DHK-UTT',
        notes: 'Issued for Uttara & Gazipur POP 10G uplink spares',
        createdAt: '2026-12-02T05:20:00.000Z',
      },
    ],
    popPowerTelemetry: [
      {
        popId: 'pop-mirpur-01',
        popCode: 'POP-DHK-M10',
        popName: 'Dhaka Core — Mirpur-10 NOC POP',
        city: 'Dhaka',
        acMainsStatus: 'Normal (220V AC)',
        acVoltageV: 228,
        dcBatteryVoltageV: 53.8,
        batteryChargePct: 99,
        loadWatts: 1420,
        estimatedBackupHours: 14.2,
        rectifierTempC: 34,
        updatedAt: now,
      },
      {
        popId: 'pop-gulshan-01',
        popCode: 'POP-DHK-GUL',
        popName: 'Gulshan / Banani BDIX Core POP',
        city: 'Dhaka',
        acMainsStatus: 'Normal (220V AC)',
        acVoltageV: 231,
        dcBatteryVoltageV: 54.0,
        batteryChargePct: 100,
        loadWatts: 1860,
        estimatedBackupHours: 18.0,
        rectifierTempC: 32,
        updatedAt: now,
      },
      {
        popId: 'pop-uttara-01',
        popCode: 'POP-DHK-UTT',
        popName: 'Uttara Sector-7 North Gateway POP',
        city: 'Dhaka',
        acMainsStatus: 'Normal (220V AC)',
        acVoltageV: 221,
        dcBatteryVoltageV: 53.4,
        batteryChargePct: 96,
        loadWatts: 940,
        estimatedBackupHours: 10.5,
        rectifierTempC: 35,
        updatedAt: now,
      },
      {
        popId: 'pop-gazipur-01',
        popCode: 'POP-GZP-01',
        popName: 'Gazipur Chowrasta NTTN POP',
        city: 'Gazipur',
        acMainsStatus: 'Generator Active',
        acVoltageV: 219,
        dcBatteryVoltageV: 52.6,
        batteryChargePct: 88,
        loadWatts: 1120,
        estimatedBackupHours: 11.4,
        rectifierTempC: 39,
        lastMainsFailAt: '2026-12-02T07:12:00.000Z',
        updatedAt: now,
      },
      {
        popId: 'pop-bogura-01',
        popCode: 'POP-BGR-01',
        popName: 'Bogura Satmatha North-Hub POP',
        city: 'Bogura',
        acMainsStatus: 'Normal (220V AC)',
        acVoltageV: 224,
        dcBatteryVoltageV: 53.5,
        batteryChargePct: 97,
        loadWatts: 1050,
        estimatedBackupHours: 12.0,
        rectifierTempC: 36,
        updatedAt: now,
      },
      {
        popId: 'pop-rangpur-01',
        popCode: 'POP-RNG-01',
        popName: 'Rangpur Jahaj Company POP',
        city: 'Rangpur',
        acMainsStatus: 'Mains Fail — On Battery',
        acVoltageV: 0,
        dcBatteryVoltageV: 47.4,
        batteryChargePct: 58,
        loadWatts: 820,
        estimatedBackupHours: 5.4,
        rectifierTempC: 41,
        lastMainsFailAt: '2026-12-02T08:40:00.000Z',
        updatedAt: now,
      },
      {
        popId: 'pop-chattogram-01',
        popCode: 'POP-CTG-01',
        popName: 'Chattogram Agrabad IIG/NTTN POP',
        city: 'Chattogram',
        acMainsStatus: 'Normal (220V AC)',
        acVoltageV: 229,
        dcBatteryVoltageV: 53.9,
        batteryChargePct: 100,
        loadWatts: 1640,
        estimatedBackupHours: 16.0,
        rectifierTempC: 33,
        updatedAt: now,
      },
      {
        popId: 'pop-sylhet-01',
        popCode: 'POP-SYL-01',
        popName: 'Sylhet Zindabazar East Core POP',
        city: 'Sylhet',
        acMainsStatus: 'Mains Fail — On Battery',
        acVoltageV: 0,
        dcBatteryVoltageV: 48.9,
        batteryChargePct: 74,
        loadWatts: 760,
        estimatedBackupHours: 7.8,
        rectifierTempC: 38,
        lastMainsFailAt: '2026-12-02T09:15:00.000Z',
        updatedAt: now,
      },
    ],
    mushakInvoices: [
      {
        id: 'msh-01',
        mushakNo: 'MUSHAK-6.3-2026-00841',
        invoiceNo: 'INV-CORP-202612-01',
        clientName: 'Apex Logistics Bangladesh Ltd',
        clientBin: '001948271-0102',
        clientAddress: 'Level 7, Tower 42, Road 11, Banani, Dhaka 1213',
        billingMonth: '2026-12',
        serviceDescription: '200 Mbps Dedicated Corporate DIA + Redundant BGP Transit',
        baseAmountBdt: 48000,
        vatRatePct: 5,
        vatAmountBdt: 2400,
        aitRatePct: 5,
        aitAmountBdt: 2400,
        totalPayableBdt: 50400,
        status: 'Paid',
        issuedAt: '2026-12-01T06:00:00.000Z',
      },
      {
        id: 'msh-02',
        mushakNo: 'MUSHAK-6.3-2026-00842',
        invoiceNo: 'INV-CORP-202612-02',
        clientName: 'MedCare Diagnostic Center',
        clientBin: '002410993-0101',
        clientAddress: 'Plot 15, Road 71, Gulshan-2, Dhaka 1212',
        billingMonth: '2026-12',
        serviceDescription: '150 Mbps Static Public IP (/29) + L2TP/VPLS Branch Data Link',
        baseAmountBdt: 36000,
        vatRatePct: 5,
        vatAmountBdt: 1800,
        aitRatePct: 5,
        aitAmountBdt: 1800,
        totalPayableBdt: 37800,
        status: 'Issued',
        issuedAt: '2026-12-01T08:30:00.000Z',
      },
      {
        id: 'msh-03',
        mushakNo: 'MUSHAK-6.3-2026-00843',
        invoiceNo: 'INV-CORP-202612-03',
        clientName: 'NorthStar Software Studio',
        clientBin: '003812440-0104',
        clientAddress: 'Floor 5, House 19, Road 11, Banani, Dhaka 1213',
        billingMonth: '2026-12',
        serviceDescription: '200 Mbps Corporate DIA + Cloud Direct Connect VLAN',
        baseAmountBdt: 52000,
        vatRatePct: 5,
        vatAmountBdt: 2600,
        aitRatePct: 0,
        aitAmountBdt: 0,
        totalPayableBdt: 54600,
        status: 'Paid',
        issuedAt: '2026-12-01T09:15:00.000Z',
      },
      {
        id: 'msh-04',
        mushakNo: 'MUSHAK-6.3-2026-00844',
        invoiceNo: 'INV-CORP-202612-04',
        clientName: 'Prime Knitwear EPZ (Chattogram Branch)',
        clientBin: '004192830-0501',
        clientAddress: 'CEPZ Sector 4, Halishahar, Chattogram',
        billingMonth: '2026-12',
        serviceDescription: '100 Mbps EoIP/MPLS Inter-District Data Circuit (Dhaka-CTG)',
        baseAmountBdt: 62000,
        vatRatePct: 15,
        vatAmountBdt: 9300,
        aitRatePct: 10,
        aitAmountBdt: 6200,
        totalPayableBdt: 71300,
        status: 'Overdue',
        issuedAt: '2026-11-25T10:00:00.000Z',
      },
    ],
    upstreamCosts: [
      {
        id: 'upc-01',
        vendorName: 'Summit Communications Ltd. (NTTN)',
        category: 'NTTN Lease',
        capacityLabel: '100G Lambda (Dhaka–Bogura–Rangpur + Sylhet)',
        monthlyCostBdt: 145000,
        billingMonth: '2026-12',
        status: 'Paid',
        updatedAt: now,
      },
      {
        id: 'upc-02',
        vendorName: 'Fiber@Home Ltd. (NTTN)',
        category: 'NTTN Lease',
        capacityLabel: '100G DWDM Core (Dhaka–Cumilla–Chattogram)',
        monthlyCostBdt: 132000,
        billingMonth: '2026-12',
        status: 'Paid',
        updatedAt: now,
      },
      {
        id: 'upc-03',
        vendorName: 'Level3 Carrier / Mango IIG',
        category: 'IIG Upstream',
        capacityLabel: '25 Gbps IPT + Akamai/Google GGC Cache',
        monthlyCostBdt: 215000,
        billingMonth: '2026-12',
        status: 'Pending',
        updatedAt: now,
      },
      {
        id: 'upc-04',
        vendorName: 'BDIX & Dhaka Colocation Rack',
        category: 'BDIX / Peering',
        capacityLabel: '40G BDIX Peering + 2 Core Racks',
        monthlyCostBdt: 48000,
        billingMonth: '2026-12',
        status: 'Paid',
        updatedAt: now,
      },
    ],
    staffPayroll: [
      {
        id: 'pay-01',
        staffId: 'stf-admin-01',
        staffName: 'Rafiqul Islam (Billing Admin)',
        role: 'admin',
        zone: 'All Dhaka POPs',
        month: '2026-12',
        baseSalaryBdt: 42000,
        fieldAllowanceBdt: 3000,
        overtimeBdt: 1500,
        deductionsBdt: 0,
        netPayableBdt: 46500,
        daysPresent: 26,
        daysTotal: 26,
        lastCheckInAt: '2026-12-02T03:02:00.000Z',
        lastCheckInLat: 23.7937,
        lastCheckInLng: 90.4066,
        lastCheckInLocation: 'Banani Head NOC Office',
        payrollStatus: 'Pending',
      },
      {
        id: 'pay-02',
        staffId: 'stf-engr-01',
        staffName: 'Sajjad Hossain (Field Fiber Tech)',
        role: 'engineer',
        zone: 'Mirpur / Pallabi / Kazipara',
        month: '2026-12',
        baseSalaryBdt: 28000,
        fieldAllowanceBdt: 4500,
        overtimeBdt: 3200,
        deductionsBdt: 0,
        netPayableBdt: 35700,
        daysPresent: 25,
        daysTotal: 26,
        lastCheckInAt: '2026-12-02T03:18:00.000Z',
        lastCheckInLat: 23.8069,
        lastCheckInLng: 90.3687,
        lastCheckInLocation: 'Mirpur-10 Block-C Splitter Zone',
        payrollStatus: 'Pending',
      },
      {
        id: 'pay-03',
        staffId: 'stf-engr-02',
        staffName: 'Mizanur Rahman (FTTH Splicer)',
        role: 'engineer',
        zone: 'Uttara / Banani / Gulshan',
        month: '2026-12',
        baseSalaryBdt: 30000,
        fieldAllowanceBdt: 4200,
        overtimeBdt: 2400,
        deductionsBdt: 500,
        netPayableBdt: 36100,
        daysPresent: 24,
        daysTotal: 26,
        lastCheckInAt: '2026-12-02T03:25:00.000Z',
        lastCheckInLat: 23.8721,
        lastCheckInLng: 90.3911,
        lastCheckInLocation: 'Uttara Sector-7 Lake Drive POP',
        payrollStatus: 'Disbursed',
      },
    ],
    demoTrials: [
      {
        id: 'demo-seed-01',
        token: 'trial-carnival-7d-2026',
        prospectCompany: 'Carnival National Broadband',
        contactName: 'Faisal Mahmud (CTO)',
        contactEmail: 'faisal@carnivalbd.net',
        customDomain: 'demo.carnivalbd.net',
        primaryColor: '#3b82f6',
        logoMonogram: 'CN',
        plan: 'NTTN Carrier Unlimited',
        createdAt: '2026-12-01T08:00:00.000Z',
        expiresAt: '2026-12-08T08:00:00.000Z',
        viewsCount: 14,
        revoked: false,
      },
      {
        id: 'demo-seed-02',
        token: 'trial-link3-eval-2026',
        prospectCompany: 'Link3 Carrier Evaluation',
        contactName: 'Engr. Hasanul Bari',
        contactEmail: 'noc-eval@link3.net',
        customDomain: 'eval.link3.net',
        primaryColor: '#10b981',
        logoMonogram: 'L3',
        plan: 'National ISP Pro',
        createdAt: '2026-11-29T10:00:00.000Z',
        expiresAt: '2026-12-06T10:00:00.000Z',
        viewsCount: 9,
        revoked: false,
      },
    ],
    tr069Routers: subscribers.map((sub) => buildDefaultTr069Router(sub)),
    netflowStats: createDefaultNetflowStats(),
    marketingCheckIns: createDefaultMarketingCheckIns(),
    marketingLeads: createDefaultMarketingLeads(subscribers),
    marketingCampaigns: createDefaultMarketingCampaigns(),
    auditLogs: createDefaultAuditLogs(),
    mediaServer: createDefaultMediaServerConfig(),
    mediaCatalog: createDefaultMediaCatalog(),
    liveTvServer: createDefaultLiveTvServerConfig(),
    liveTvChannels: createDefaultLiveTvChannels(),
    connectionOrders: createDefaultConnectionOrders(),
    corporateQuotations: createDefaultCorporateQuotations(),
    darkFiberLeases: createDefaultDarkFiberLeases(),
    popBulkLogs: createDefaultPopBulkLogs(),
    massOutageAlerts: createDefaultMassOutageAlerts(),
    iigUpstreams: createDefaultIigUpstreams(),
    rogueAlerts: createDefaultRogueAlerts(),
    walledGardenConfig: createDefaultWalledGardenConfig(),
    whatsappReminderLogs: createDefaultWhatsappReminderLogs(),
    retentionActions: createDefaultRetentionActions(),
    scheduledMaintenances: createDefaultScheduledMaintenances(),
    interviewStageConfigs: createDefaultInterviewStageConfigs(),
    interviewQuestions: createDefaultInterviewQuestions(),
    interviewAccessCodes: createDefaultInterviewAccessCodes(),
    interviewAttempts: createDefaultInterviewAttempts(),
    academyGuides: createDefaultAcademyGuides(),
    academyQuizQuestions: createDefaultAcademyQuizQuestions(),
    academyCertifications: createDefaultAcademyCertifications(),
    academyChecklistProgress: createDefaultAcademyChecklistProgress(),
    featureFlags: createDefaultFeatureFlags(),
    slaCompensations: createDefaultSlaCompensations(),
    nocShiftRoster: createDefaultNocShiftRoster(),
    nocHandoverLogs: createDefaultNocHandoverLogs(),
    referralRecords: createDefaultReferralRecords(),
    turboBoostRequests: createDefaultTurboBoostRequests(),
    expansionRoiScenarios: createDefaultExpansionScenarios(),
    ddosIncidents: createDefaultDdosIncidents(),
    ipamSubnets: createDefaultIpamSubnets(),
    cgnatSessions: createDefaultCgnatSessions(),
    iptvChannels: createDefaultIptvChannels(),
    voipTrunks: createDefaultVoipTrunks(),
    popEnergyUnits: createDefaultPopEnergyUnits(),
    routerDriftAudits: createDefaultRouterDriftAudits(),
    saasProspectLeads: createDefaultSaasProspectLeads(),
    tenantModuleMatrix: createDefaultTenantModuleMatrix(),
    saasSubscriptionInvoices: createDefaultSaasSubscriptionInvoices(),
    channelPartners: createDefaultChannelPartners(),
    tenantOnboardingPlans: createDefaultTenantOnboardingPlans(),
    btrcSubmissionReports: createDefaultBtrcSubmissionReports(),
    otdrFaultEvents: createDefaultOtdrFaultEvents(),
    rpkiPrefixes: createDefaultRpkiPrefixes(),
    oltFirmwareRollouts: createDefaultOltFirmwareRollouts(),
    franchiseAccounts: createDefaultFranchiseAccounts(),
    hardwareRmaAssets: createDefaultHardwareRmaAssets(),
    tenantB2bTickets: createDefaultTenantB2bTickets(),
    resellerLinemen: [
      {
        id: 'rlm-01',
        resellerId: 'stf-res-01',
        fullName: 'Sohel Rana (Mirpur-10 Field Tech)',
        username: 'lm_sohel_m10',
        phone: '01912008811',
        area: 'Mirpur 10 Block-A & Benaroshi Palli',
        active: true,
        passwordHash: defaultStaffHash,
        createdAt: '2025-06-14T09:00:00.000Z',
      },
      {
        id: 'rlm-02',
        resellerId: 'stf-res-01',
        fullName: 'Rubel Hossain (Pallabi Drop Cable)',
        username: 'lm_rubel_plb',
        phone: '01814559922',
        area: 'Pallabi Phase-2 & Kazipara Lane 4',
        active: true,
        passwordHash: defaultStaffHash,
        createdAt: '2025-07-02T09:00:00.000Z',
      },
      {
        id: 'rlm-03',
        resellerId: 'stf-res-02',
        fullName: 'Kamrul Hasan (Uttara Sec-7 Tech)',
        username: 'lm_kamrul_utt',
        phone: '01716223344',
        area: 'Uttara Sector 7 & 11',
        active: true,
        passwordHash: defaultStaffHash,
        createdAt: '2025-07-18T09:00:00.000Z',
      },
    ],
  };
}

export function createDefaultPopBulkLogs(): PopBulkActionLog[] {
  const now = Date.now();
  return [
    {
      id: 'pbl-01',
      actionType: 'Config Backup (.rsc)',
      targetPopId: 'ALL',
      targetPopName: 'All National POPs (7 Routers)',
      affectedRouters: [
        'ALO-CCR2004-Core-Dhaka',
        'ALO-RB4011-Mirpur-POP',
        'ALO-CCR2116-Uttara-NAS1',
        'ALO-CCR2216-Chattogram-Core',
      ],
      summary: 'Automated nightly .rsc export + binary backup archived to National NOC Vault.',
      executedBy: 'System Scheduler (SYS-01)',
      createdAt: new Date(now - 3 * 3600 * 1000).toISOString(),
    },
    {
      id: 'pbl-02',
      actionType: 'Profile & BDIX Queue Push',
      targetPopId: 'ALL',
      targetPopName: 'All National POPs',
      affectedRouters: ['ALO-CCR2004-Core-Dhaka', 'ALO-RB4011-Mirpur-POP', 'ALO-CCR2116-Uttara-NAS1'],
      summary: 'Pushed 100M BDIX/FTP Fast-Path Queue & 70M Fiber Pro PPPoE profile.',
      executedBy: 'Head of Operations (HEAD-01)',
      createdAt: new Date(now - 18 * 3600 * 1000).toISOString(),
    },
  ];
}

export function createDefaultMassOutageAlerts(): MassOutageAlert[] {
  return [
    {
      id: 'moa-01',
      popId: 'pop-mirpur-01',
      popName: 'POP-DHK-M10 · Dhaka Core — Mirpur-10 NOC POP',
      oltId: 'olt-vsol-01',
      oltName: 'OLT-Mirpur-VSOL-01',
      ponPort: 'GPON 0/2',
      affectedOnuCount: 14,
      cause: 'Trunk Fiber Cut (LOS)',
      severity: 'Critical',
      status: 'Active',
      detectedAt: new Date(Date.now() - 22 * 60 * 1000).toISOString(),
      summary:
        '14 ONUs dropped simultaneously with LOS on OLT-Mirpur-VSOL-01 (GPON 0/2 · SPL-M10-B). Consolidated into single trunk fiber cut alert instead of 14 separate tickets.',
    },
  ];
}

export function createDefaultIigUpstreams(): IigUpstreamLink[] {
  return [
    {
      id: 'iig-summit-01',
      providerName: 'Summit Communications IIG (Primary)',
      asNumber: 'AS58715',
      circuitType: 'Primary IIG',
      popId: 'pop-gulshan-01',
      capacityGbps: 40,
      liveUtilizationGbps: 24.6,
      avgLatencyMs: 37,
      packetLossPct: 0.0,
      bgpLocalPref: 220,
      status: 'Active',
    },
    {
      id: 'iig-fhl-02',
      providerName: 'Fiber@Home Global IIG (Backup)',
      asNumber: 'AS132602',
      circuitType: 'Backup IIG',
      popId: 'pop-gulshan-01',
      capacityGbps: 40,
      liveUtilizationGbps: 4.8,
      avgLatencyMs: 41,
      packetLossPct: 0.1,
      bgpLocalPref: 150,
      status: 'Standby',
    },
    {
      id: 'iig-bdix-03',
      providerName: 'BDIX Core Peering Exchange',
      asNumber: 'AS24389',
      circuitType: 'BDIX Peering',
      popId: 'pop-mirpur-01',
      capacityGbps: 100,
      liveUtilizationGbps: 38.4,
      avgLatencyMs: 2,
      packetLossPct: 0.0,
      bgpLocalPref: 300,
      status: 'Active',
    },
    {
      id: 'iig-ggc-04',
      providerName: 'Google GGC + Meta Local Edge Cache',
      asNumber: 'AS15169',
      circuitType: 'GGC / Meta Cache',
      popId: 'pop-mirpur-01',
      capacityGbps: 60,
      liveUtilizationGbps: 31.2,
      avgLatencyMs: 3,
      packetLossPct: 0.0,
      bgpLocalPref: 280,
      status: 'Active',
    },
  ];
}

export function createDefaultRogueAlerts(): RogueSharingAlert[] {
  const now = Date.now();
  return [
    {
      id: 'rog-01',
      userId: 'FC-1002',
      subscriberName: 'Farzana Yasmin',
      popId: 'pop-mirpur-01',
      popName: 'POP-DHK-M10 · Mirpur-10 NOC POP',
      packageName: 'Alo 70 Mbps Fiber Pro',
      detectedMac: 'D8:0D:17:4A:91:C2',
      macFlapCount24h: 7,
      natSessionsCount: 4120,
      ttlMismatchDetected: true,
      estimatedSubRouters: 3,
      macBound: false,
      fupPolicy: 'None',
      riskLevel: 'High',
      status: 'Flagged',
      lastDetectedAt: new Date(now - 18 * 60000).toISOString(),
      actionNotes: 'TTL=63 & 62 detected behind PPPoE session; possible multi-flat unauthorized sharing.',
    },
    {
      id: 'rog-02',
      userId: 'FC-1006',
      subscriberName: 'Nusrat Jahan',
      popId: 'pop-uttara-01',
      popName: 'POP-DHK-UTR · Uttara Sector-7 POP',
      packageName: 'Alo 50 Mbps Home Turbo',
      detectedMac: '50:C7:BF:22:18:F4',
      macFlapCount24h: 4,
      natSessionsCount: 2840,
      ttlMismatchDetected: true,
      estimatedSubRouters: 2,
      macBound: false,
      fupPolicy: 'None',
      riskLevel: 'Medium',
      status: 'Flagged',
      lastDetectedAt: new Date(now - 64 * 60000).toISOString(),
      actionNotes: 'Secondary Wi-Fi router NAT burst detected during evening peak hours.',
    },
    {
      id: 'rog-03',
      userId: 'FC-1004',
      subscriberName: 'Tanvir Ahmed',
      popId: 'pop-gulshan-01',
      popName: 'POP-DHK-GUL · Gulshan Core POP',
      packageName: 'Alo 100 Mbps Ultra',
      detectedMac: 'B0:95:75:6E:04:19',
      macFlapCount24h: 1,
      natSessionsCount: 1420,
      ttlMismatchDetected: false,
      estimatedSubRouters: 1,
      macBound: true,
      fupPolicy: 'Night Boost (2x 1AM-7AM)',
      riskLevel: 'Low',
      status: 'MAC Bound',
      lastDetectedAt: new Date(now - 190 * 60000).toISOString(),
      actionNotes: 'Verified primary home mesh router; MAC bound & Night Boost active.',
    },
  ];
}

export function createDefaultWalledGardenConfig(): WalledGardenConfig {
  return {
    enabled: true,
    gracePeriodDays: 3,
    graceSpeedLimit: '512k/512k',
    redirectPortalUrl: '/client',
    language: 'bn',
    whatsappTemplateBn:
      'আসসালামু আলাইকুম {name}, আপনার {company} ইন্টারনেট আইডি ({userId}) এর {due} টাকা বিল বকেয়া রয়েছে। সংযোগ নিরবচ্ছিন্ন রাখতে অনুগ্রহ করে দ্রুত বিল পরিশোধ করুন। পেমেন্ট লিংক: {payLink}',
    whatsappTemplateEn:
      'Hello {name}, your {company} broadband account ({userId}) has a due balance of BDT {due}. Please settle your invoice to keep full speed active. Pay online: {payLink}',
    graceUserIds: ['FC-1003'],
    updatedAt: new Date().toISOString(),
  };
}

export function createDefaultWhatsappReminderLogs(): WhatsappReminderLog[] {
  return [
    {
      id: 'wrl-01',
      userId: 'FC-1003',
      subscriberName: 'Mahmudul Hasan',
      phone: '01711-902311',
      dueAmount: 1000,
      language: 'bn',
      actionType: 'Grace Mode Enabled',
      executedBy: 'System Auto-Policy',
      createdAt: new Date(Date.now() - 4 * 3600000).toISOString(),
    },
  ];
}

export function createDefaultRetentionActions(): RetentionActionRecord[] {
  return [
    {
      id: 'ret-01',
      userId: 'FC-1005',
      subscriberName: 'Sadia Afrin',
      popId: 'pop-mirpur-01',
      offerType: 'Proactive Fiber Check',
      summary: 'Dispatched Mirpur-10 field technician for free drop patchcord & splice inspection after optical drop.',
      executedBy: 'Call Center Retention Desk',
      createdAt: new Date(Date.now() - 6 * 3600000).toISOString(),
    },
  ];
}

export function createDefaultScheduledMaintenances(): ScheduledMaintenanceWindow[] {
  const now = Date.now();
  return [
    {
      id: 'mnt-01',
      popId: 'pop-mirpur-01',
      popName: 'POP-DHK-M10 · Dhaka Core — Mirpur-10 NOC POP',
      title: '144-Core Trunk Re-Splicing & OTDR Loss Optimization',
      category: 'Core Fiber Splicing',
      impactLevel: 'Brief Disconnect (5-15m)',
      scheduledStart: new Date(now + 8 * 3600000).toISOString(),
      scheduledEnd: new Date(now + 10 * 3600000).toISOString(),
      status: 'Scheduled',
      publicNote:
        'Routine night-time core splice cleanup along Mirpur-10 to Rokeya Sarani feeder. Subscribers may notice a 5-10 minute reconnect window.',
      publishedBy: 'NOC Lead (NOC-01)',
      createdAt: new Date(now - 3 * 3600000).toISOString(),
    },
    {
      id: 'mnt-02',
      popId: 'pop-uttara-01',
      popName: 'POP-DHK-UTR · Uttara Sector-7 POP',
      title: 'BDCOM GPON OLT Firmware Security Patch v7.2',
      category: 'OLT Firmware Upgrade',
      impactLevel: 'Minor Latency',
      scheduledStart: new Date(now + 30 * 3600000).toISOString(),
      scheduledEnd: new Date(now + 31.5 * 3600000).toISOString(),
      status: 'Scheduled',
      publicNote:
        'Non-service-affecting control-plane firmware upgrade on Uttara Sector-7 OLT rack with redundant uplink active.',
      publishedBy: 'System Engineer (SYS-01)',
      createdAt: new Date(now - 12 * 3600000).toISOString(),
    },
    {
      id: 'mnt-03',
      popId: 'pop-chattogram-01',
      popName: 'POP-CTG-AGR · Chattogram Agrabad Regional POP',
      title: '48V LiFePO4 Rectifier Load-Bank Test',
      category: 'UPS / Power Test',
      impactLevel: 'Minor Latency',
      scheduledStart: new Date(now - 26 * 3600000).toISOString(),
      scheduledEnd: new Date(now - 24 * 3600000).toISOString(),
      status: 'Completed',
      publicNote: 'Completed zero-downtime battery bank autonomy verification (12h+ confirmed).',
      publishedBy: 'NOC Lead (NOC-01)',
      createdAt: new Date(now - 48 * 3600000).toISOString(),
    },
  ];
}

export function createDefaultConnectionOrders(): ConnectionOrder[] {
  return [
    {
      id: 'ord-01',
      orderNo: 'ORD-2026-1041',
      fullName: 'Mehedi Hasan Chowdhury',
      phone: '01715-884422',
      alternatePhone: '01911-332211',
      email: 'mehedi.chowdhury@gmail.com',
      fullAddress: 'Flat 4B, House 21, Road 6, Block C, Mirpur-10, Dhaka',
      targetPopId: 'pop-mirpur-01',
      targetPopName: 'Dhaka Core — Mirpur-10 NOC POP',
      packageId: 'pkg-70',
      packageName: 'Alo 70 Mbps Fiber Pro',
      speedMbps: 70,
      monthlyBillBdt: 1000,
      nidNumber: '19912694827100452',
      nidOcrVerified: true,
      latitude: 23.8094,
      longitude: 90.3708,
      remarks: 'Customer available after 4 PM; rooftop drop entry near Pole DESCO-P14.',
      submittedById: 'stf-mkt-01',
      submittedByCode: 'MKT-01',
      submittedByName: 'Rafiul Karim (Field Sales — Mirpur POP)',
      assignedEngineerId: 'stf-engr-01',
      assignedEngineerName: 'Engr. Rashedul Islam (POP Field Engineer)',
      status: 'Pending Technical Setup',
      createdAt: new Date(Date.now() - 48 * 60000).toISOString(),
    },
    {
      id: 'ord-02',
      orderNo: 'ORD-2026-1042',
      fullName: 'Skyline Architectural Studio',
      phone: '01819-774512',
      email: 'ops@skylinearch.com.bd',
      fullAddress: 'Level 6, House 14, Road 11, Sector 7, Uttara, Dhaka',
      targetPopId: 'pop-uttara-01',
      targetPopName: 'Uttara Sector-7 North Gateway POP',
      packageId: 'pkg-200',
      packageName: 'Alo 200 Mbps Corporate DIA',
      speedMbps: 200,
      monthlyBillBdt: 2500,
      nidNumber: '19862614900311288',
      nidOcrVerified: true,
      latitude: 23.8731,
      longitude: 90.3944,
      remarks: 'Requests Static IP (/30) for office VPN server and MikroTik bridge ONU.',
      submittedById: 'stf-mkt-02',
      submittedByCode: 'MKT-02',
      submittedByName: 'Nadia Sultana (Field Sales — Uttara POP)',
      assignedEngineerId: 'stf-engr-02',
      assignedEngineerName: 'Engr. Mizanur Rahman (FTTH Splicer)',
      status: 'Pending Technical Setup',
      createdAt: new Date(Date.now() - 95 * 60000).toISOString(),
    },
  ];
}

export function createDefaultCorporateQuotations(): CorporateQuotation[] {
  return [
    {
      id: 'qt-01',
      quoteNo: 'QT-2026-0812',
      clientName: 'Prime Commercial Bank PLC — Banani Branch',
      contactPerson: 'Sajjad Hossain (VP IT Infrastructure)',
      contactPhone: '01713-449900',
      contactEmail: 'it.network@primebank-bd.example',
      branchAddress: 'Tower 18, Kemal Ataturk Avenue, Banani, Dhaka 1213',
      branchCity: 'Dhaka',
      branchLat: 23.7942,
      branchLng: 90.4058,
      serviceType: 'Bank Branch Redundant',
      cirMbps: 100,
      mirMbps: 200,
      contractMonths: 24,
      otcSetupBdt: 15000,
      monthlyRateBdt: 38000,
      vatPct: 5,
      aitPct: 10,
      vatAmountBdt: 1900,
      aitAmountBdt: 3800,
      monthlyTotalBdt: 43700,
      firstMonthPayableBdt: 58700,
      nearestPopId: 'pop-gulshan-01',
      nearestPopCode: 'POP-DHK-GUL',
      nearestPopName: 'Gulshan / Banani BDIX Core POP',
      nearestPopDistanceKm: 0.12,
      recommendedCarrier: 'Own Overhead/Underground Core',
      feasibilityStatus: 'Feasible — Direct POP',
      estimatedLeadTimeDays: 3,
      slaUptimePct: '99.95% Dual-Path SLA',
      preparedByName: 'Tanvir Ahmed (Marketing Team Leader)',
      preparedByCode: 'MKT-TL-01',
      notes: 'Includes dual-core underground fiber drop + automatic Summit NTTN backup path.',
      createdAt: '2026-12-01T10:20:00.000Z',
    },
  ];
}

export function createDefaultDarkFiberLeases(): DarkFiberLease[] {
  return [
    {
      id: 'dfl-01',
      leaseCode: 'DF-IN-SUM-01',
      direction: 'Leased-In',
      partnerCarrier: 'Summit Communications (NTTN)',
      fromPopOrCity: 'Dhaka Mirpur-10 Core',
      toPopOrCity: 'Bogura Satmatha POP',
      cableId: 'SUM-UG-24C-NH05',
      coreNumber: 1,
      coreColor: 'Blue (Core 1)',
      coreCount: 2,
      distanceKm: 196.4,
      monthlyRateBdt: 145000,
      contractStartDate: '2025-01-01',
      contractExpiryDate: '2027-12-31',
      status: 'Active',
      otdrLossDb: 41.2,
      notes: 'Protected 100G DWDM pair across Jamuna Bridge OPGW corridor.',
      updatedAt: '2026-12-01T09:00:00.000Z',
    },
    {
      id: 'dfl-02',
      leaseCode: 'DF-IN-FAH-02',
      direction: 'Leased-In',
      partnerCarrier: 'Fiber@Home (NTTN)',
      fromPopOrCity: 'Dhaka Gulshan-2 POP',
      toPopOrCity: 'Chattogram Agrabad POP',
      cableId: 'FAH-DC-48C-CTG12',
      coreNumber: 2,
      coreColor: 'Orange (Core 2)',
      coreCount: 2,
      distanceKm: 248.6,
      monthlyRateBdt: 168000,
      contractStartDate: '2024-02-01',
      contractExpiryDate: '2026-12-28',
      status: 'Expiring Soon',
      otdrLossDb: 52.8,
      notes: 'Primary submarine cable IIG transit dark pair; renewal quote requested.',
      updatedAt: '2026-12-01T11:30:00.000Z',
    },
    {
      id: 'dfl-03',
      leaseCode: 'DF-OUT-L3-03',
      direction: 'Leased-Out',
      partnerCarrier: 'Link3 Enterprise Metro',
      fromPopOrCity: 'Mirpur-10 Core POP',
      toPopOrCity: 'Uttara Sector-7 POP',
      cableId: 'ALO-METRO-48C-R01',
      coreNumber: 3,
      coreColor: 'Green (Core 3)',
      coreCount: 4,
      distanceKm: 14.8,
      monthlyRateBdt: 64000,
      contractStartDate: '2025-06-01',
      contractExpiryDate: '2027-05-31',
      status: 'Active',
      otdrLossDb: 4.1,
      notes: '4-core metro underground lease on Alo owned ring; quarterly OTDR verified.',
      updatedAt: '2026-11-28T15:00:00.000Z',
    },
    {
      id: 'dfl-04',
      leaseCode: 'DF-OUT-BNK-04',
      direction: 'Leased-Out',
      partnerCarrier: 'Eastern Bank Data Center Link',
      fromPopOrCity: 'Gulshan-2 BDIX Core',
      toPopOrCity: 'Motijheel IX Hub',
      cableId: 'ALO-FIN-24C-MTJ',
      coreNumber: 7,
      coreColor: 'Red (Core 7)',
      coreCount: 2,
      distanceKm: 9.4,
      monthlyRateBdt: 82000,
      contractStartDate: '2025-03-15',
      contractExpiryDate: '2027-03-14',
      status: 'Active',
      otdrLossDb: 2.9,
      notes: 'Dedicated banking DC-to-DR dark fiber pair with zero active repeaters.',
      updatedAt: '2026-11-30T10:15:00.000Z',
    },
  ];
}

export function createDefaultMediaServerConfig(): MediaServerConfig {
  return {
    enabled: true,
    serverName: 'AloFlix BDIX Cinema & FTP',
    engine: 'Jellyfin',
    syncSourceType: 'Jellyfin API',
    serverUrl: 'https://media.alobd.net',
    ftpUrl: 'https://ftp.alobd.net/movies',
    status: 'Online',
    bdixBoostMbps: 200,
    bdixTagline: 'Up to 200 Mbps Buffer-Free Local Streaming',
    activeStreams: 142,
    latencyMs: 2,
    storageTb: 96,
    totalTitles: 4820,
    managedByTeam: 'NOC Operations Team',
    serverIpOrCidr: '103.133.200.10/32',
    mikrotikBypassListName: 'BDIX_FTP_MEDIA_SERVERS',
    hasApiKey: false,
    autoSyncIntervalMin: 30,
    lastCheckedAt: new Date().toISOString(),
  };
}

export function createDefaultLiveTvServerConfig(): LiveTvServerConfig {
  return {
    enabled: true,
    serverName: 'AloTV BDIX Live IPTV Hub',
    engine: 'HLS / M3U8 Playlist',
    playlistUrl: 'https://tv.alobd.net/hls/master.m3u8',
    xtreamHost: '',
    xtreamUsername: '',
    hasXtreamPassword: false,
    epgXmlUrl: 'https://tv.alobd.net/epg.xml',
    status: 'Online',
    bdixBoostMbps: 150,
    latencyMs: 2,
    activeViewers: 318,
    totalChannels: 8,
    managedByTeam: 'NOC Operations Team',
    serverIpOrCidr: '103.133.200.20/32',
    proxyEnabled: true,
    lastCheckedAt: new Date().toISOString(),
  };
}

export function createDefaultLiveTvChannels(): LiveTvChannelItem[] {
  const now = '2026-12-16T06:00:00.000Z';
  return [
    {
      id: 'tv-01',
      channelNo: 101,
      name: 'BTV National HD',
      category: 'Bangla',
      streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
      quality: 'FHD 1080p',
      currentProgram: 'National Evening Bulletin',
      nextProgram: 'Bangla Heritage Documentary',
      isOnline: true,
      language: 'Bangla',
      addedAt: now,
    },
    {
      id: 'tv-02',
      channelNo: 102,
      name: 'Somoy News 24',
      category: 'News',
      streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
      quality: 'FHD 1080p',
      currentProgram: 'Live Prime News Desk',
      nextProgram: 'Business & Market Report',
      isOnline: true,
      language: 'Bangla',
      addedAt: now,
    },
    {
      id: 'tv-03',
      channelNo: 103,
      name: 'T Sports BDIX HD',
      category: 'Sports',
      streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
      quality: 'FHD 1080p',
      currentProgram: 'BPL T20 Highlight Replay',
      nextProgram: 'European Football Studio',
      isOnline: true,
      language: 'Bangla · English',
      addedAt: now,
    },
    {
      id: 'tv-04',
      channelNo: 104,
      name: 'Alo Sports Arena 4K',
      category: 'Sports',
      streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
      quality: '4K',
      currentProgram: 'Champions Matchday Preview',
      nextProgram: 'MotoGP Qualifying Live',
      isOnline: true,
      language: 'English',
      addedAt: now,
    },
    {
      id: 'tv-05',
      channelNo: 105,
      name: 'CineMax BDIX Premiere',
      category: 'Movies',
      streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
      quality: 'FHD 1080p',
      currentProgram: 'Orbital Horizon (Director Cut)',
      nextProgram: 'Velvet Vault',
      isOnline: true,
      language: 'English · Dual Audio',
      addedAt: now,
    },
    {
      id: 'tv-06',
      channelNo: 106,
      name: 'Duronto Kids HD',
      category: 'Kids',
      streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
      quality: 'HD 720p',
      currentProgram: 'Science Wonder Lab',
      nextProgram: 'Animated Adventure Hour',
      isOnline: true,
      language: 'Bangla',
      addedAt: now,
    },
    {
      id: 'tv-07',
      channelNo: 107,
      name: 'Horizon Planet 4K',
      category: 'Documentary',
      streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
      quality: '4K',
      currentProgram: 'Peaks of Silence: Himalayas',
      nextProgram: 'Deep Ocean Telemetry',
      isOnline: true,
      language: 'English · BN Sub',
      addedAt: now,
    },
    {
      id: 'tv-08',
      channelNo: 108,
      name: 'Peace & Quran HD',
      category: 'Islamic',
      streamUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
      quality: 'HD 720p',
      currentProgram: 'Live Tilawat & Tafsir',
      nextProgram: 'Evening Dua & Lecture',
      isOnline: true,
      language: 'Arabic · Bangla',
      addedAt: now,
    },
    {
      id: 'tv-09',
      channelNo: 109,
      name: 'Al Jazeera English Live',
      category: 'News',
      streamUrl: 'https://www.youtube.com/embed/live_stream?channel=UCNye-wNBqNL5ZzHSJj3l8Bg',
      quality: 'FHD 1080p',
      currentProgram: 'Global Breaking News Live (YouTube)',
      nextProgram: 'Inside Story & Analysis',
      isOnline: true,
      language: 'English',
      addedAt: now,
    },
    {
      id: 'tv-10',
      channelNo: 110,
      name: 'DW News 24/7 Live',
      category: 'News',
      streamUrl: 'https://www.youtube.com/embed/live_stream?channel=UCknLrEdhRCp1aegoMqRaCZg',
      quality: 'FHD 1080p',
      currentProgram: 'World Business & Tech Live (YouTube)',
      nextProgram: 'Europe & Asia Briefing',
      isOnline: true,
      language: 'English',
      addedAt: now,
    },
    {
      id: 'tv-11',
      channelNo: 111,
      name: 'France 24 English Live',
      category: 'Entertainment',
      streamUrl: 'https://www.youtube.com/embed/live_stream?channel=UCQfwfsi5VrQ8yKZ-UWmAEFg',
      quality: 'FHD 1080p',
      currentProgram: 'Culture, Arts & World Desk (YouTube)',
      nextProgram: 'Cinema & Global Showbiz',
      isOnline: true,
      language: 'English',
      addedAt: now,
    },
  ];
}

export function createDefaultMediaCatalog(): MediaCatalogItem[] {
  return [
    {
      id: 'med-01',
      title: 'Orbital Horizon',
      type: 'Movie',
      year: 2026,
      genre: 'Sci-Fi · Thriller',
      rating: '8.7',
      quality: '4K UHD',
      fileSize: '14.2 GB',
      duration: '2h 18m',
      language: 'English · Dual Audio',
      posterUrl: '/media/poster_orbital_horizon.jpg',
      synopsis:
        'A deep-space telemetry officer stationed above a ringed exoplanet intercepts an anomalous optical relay that rewrites Earth’s first-contact timeline.',
      watchUrl: 'https://media.alobd.net/web/index.html#!/details?id=orbital-horizon-4k',
      downloadUrl: 'https://ftp.alobd.net/movies/4K/Orbital.Horizon.2026.2160p.UHD.mkv',
      featured: true,
      addedAt: '2026-12-01T14:00:00.000Z',
    },
    {
      id: 'med-02',
      title: 'Dhaka After Rain',
      type: 'Series',
      year: 2026,
      genre: 'Crime · Neo-Noir',
      rating: '8.9',
      quality: 'HDR10',
      fileSize: '9.8 GB (S01)',
      duration: '8 Episodes',
      language: 'Bangla · EN Sub',
      posterUrl: '/media/poster_dhaka_noir.jpg',
      synopsis:
        'During monsoon nights beneath the city flyovers, a retired cyber-forensics inspector unravels a syndicate laundering money through underground fiber exchanges.',
      watchUrl: 'https://media.alobd.net/web/index.html#!/details?id=dhaka-after-rain-s01',
      downloadUrl: 'https://ftp.alobd.net/series/Bangla/Dhaka.After.Rain.S01.1080p.HDR10/',
      featured: true,
      addedAt: '2026-11-30T19:30:00.000Z',
    },
    {
      id: 'med-03',
      title: 'Velvet Vault',
      type: 'Movie',
      year: 2026,
      genre: 'Action · Heist',
      rating: '8.2',
      quality: '1080p BluRay',
      fileSize: '4.6 GB',
      duration: '1h 56m',
      language: 'English · Hindi Dual',
      posterUrl: '/media/poster_crimson_heist.jpg',
      synopsis:
        'An acoustic engineer and a former vault architect have eleven silent minutes to lift an encrypted ledger from Europe’s most heavily guarded marble depository.',
      watchUrl: 'https://media.alobd.net/web/index.html#!/details?id=velvet-vault-2026',
      downloadUrl: 'https://ftp.alobd.net/movies/1080p/Velvet.Vault.2026.1080p.BluRay.mkv',
      featured: true,
      addedAt: '2026-11-28T11:15:00.000Z',
    },
    {
      id: 'med-04',
      title: 'Peaks of Silence',
      type: 'Movie',
      year: 2025,
      genre: 'Documentary · Nature',
      rating: '9.1',
      quality: '4K UHD',
      fileSize: '18.4 GB',
      duration: '1h 44m',
      language: 'English · 4K Atmos',
      posterUrl: '/media/poster_alpine_echo.jpg',
      synopsis:
        'Captured over three winter expeditions across the high Himalayan ridges in native 4K HDR, following glacial rivers from cloud-level summits to river deltas.',
      watchUrl: 'https://media.alobd.net/web/index.html#!/details?id=peaks-of-silence-4k',
      downloadUrl: 'https://ftp.alobd.net/movies/4K/Peaks.Of.Silence.2025.2160p.HDR.Atmos.mkv',
      featured: true,
      addedAt: '2026-11-25T08:00:00.000Z',
    },
    {
      id: 'med-05',
      title: 'Iron Dynasty',
      type: 'Series',
      year: 2026,
      genre: 'Historical · Drama',
      rating: '8.8',
      quality: '4K UHD',
      fileSize: '21.6 GB (S02)',
      duration: '10 Episodes',
      language: 'Japanese · EN/BN Sub',
      posterUrl: '/media/poster_shogun_blade.jpg',
      synopsis:
        'As rival mountain clans fracture at the dawn of the Edo frontier, a lone strategist guards a border cedar pass where diplomacy is sharper than steel.',
      watchUrl: 'https://media.alobd.net/web/index.html#!/details?id=iron-dynasty-s02',
      downloadUrl: 'https://ftp.alobd.net/series/4K/Iron.Dynasty.S02.2160p.WEB-DL/',
      featured: true,
      addedAt: '2026-11-22T17:45:00.000Z',
    },
    {
      id: 'med-06',
      title: 'Starlight Express',
      type: 'Movie',
      year: 2026,
      genre: 'Anime · Adventure',
      rating: '8.6',
      quality: '1080p WEB-DL',
      fileSize: '3.9 GB',
      duration: '1h 52m',
      language: 'Japanese · EN Dub/Sub',
      posterUrl: '/media/poster_starlight_drift.jpg',
      synopsis:
        'Two young cartographers board a nocturnal steam viaduct train crossing the cloud sea to deliver a final lantern letter before the constellation shifts.',
      watchUrl: 'https://media.alobd.net/web/index.html#!/details?id=starlight-express-anime',
      downloadUrl: 'https://ftp.alobd.net/movies/Anime/Starlight.Express.2026.1080p.WEB-DL.mkv',
      featured: true,
      addedAt: '2026-11-20T12:10:00.000Z',
    },
  ];
}

export function normalizeBdPhone(raw: string): string {
  const digits = String(raw || '').replace(/\D/g, '');
  if (digits.startsWith('880') && digits.length >= 13) {
    return `0${digits.slice(3, 13)}`;
  }
  if (digits.startsWith('88') && digits.length >= 12) {
    return digits.slice(2, 13);
  }
  return digits.slice(-11);
}

export function createDefaultMarketingCheckIns(): MarketingCheckIn[] {
  return [
    {
      id: 'mchk-01',
      executiveId: 'stf-mkt-01',
      executiveName: 'Rafiul Karim (Field Sales — Mirpur POP)',
      executiveUsername: 'mkt_mirpur_rafi',
      popId: 'pop-mirpur-01',
      popName: 'Mirpur-10 Core POP',
      areaName: 'Mirpur-10 Golchattar',
      buildingOrMarket: 'Shah Ali Plaza & Commercial Complex',
      latitude: 23.8069,
      longitude: 90.3687,
      timeSpentMinutes: 45,
      distanceFromPrevKm: 0,
      leadsCollectedHere: 4,
      notes: 'Met 4 shop owners on 2nd floor; rival local ISP frequent evening buffering.',
      checkInDate: '2026-12-02',
      createdAt: '2026-12-02T03:30:00.000Z',
    },
    {
      id: 'mchk-02',
      executiveId: 'stf-mkt-01',
      executiveName: 'Rafiul Karim (Field Sales — Mirpur POP)',
      executiveUsername: 'mkt_mirpur_rafi',
      popId: 'pop-mirpur-01',
      popName: 'Mirpur-10 Core POP',
      areaName: 'Mirpur-10 Block-C',
      buildingOrMarket: 'Green View Heights (12-Story Apartment)',
      latitude: 23.8112,
      longitude: 90.3718,
      timeSpentMinutes: 55,
      distanceFromPrevKm: 0.57,
      leadsCollectedHere: 5,
      notes: 'Dropped flyers with building caretaker; 3 flat tenants asked for 30 Mbps package.',
      checkInDate: '2026-12-02',
      createdAt: '2026-12-02T04:40:00.000Z',
    },
    {
      id: 'mchk-03',
      executiveId: 'stf-mkt-01',
      executiveName: 'Rafiul Karim (Field Sales — Mirpur POP)',
      executiveUsername: 'mkt_mirpur_rafi',
      popId: 'pop-mirpur-01',
      popName: 'Mirpur-10 Core POP',
      areaName: 'Mirpur-11 Kalshi Road',
      buildingOrMarket: 'Al-Baraka Super Market & Tailors Row',
      latitude: 23.8189,
      longitude: 90.3742,
      timeSpentMinutes: 40,
      distanceFromPrevKm: 0.89,
      leadsCollectedHere: 3,
      notes: 'Checked Box-M10-B proximity (~110m pole span); ready for same-day drop.',
      checkInDate: '2026-12-02',
      createdAt: '2026-12-02T06:05:00.000Z',
    },
    {
      id: 'mchk-04',
      executiveId: 'stf-mkt-01',
      executiveName: 'Rafiul Karim (Field Sales — Mirpur POP)',
      executiveUsername: 'mkt_mirpur_rafi',
      popId: 'pop-mirpur-01',
      popName: 'Mirpur-10 Core POP',
      areaName: 'Pallabi Block-D',
      buildingOrMarket: 'Swapno Chura Residential Tower',
      latitude: 23.8256,
      longitude: 90.3654,
      timeSpentMinutes: 50,
      distanceFromPrevKm: 1.16,
      leadsCollectedHere: 4,
      notes: 'New handover building — 18 flats moving in this week, zero fiber ISP present yet!',
      checkInDate: '2026-12-02',
      createdAt: '2026-12-02T07:35:00.000Z',
    },
    {
      id: 'mchk-05',
      executiveId: 'stf-mkt-02',
      executiveName: 'Nadia Sultana (Field Sales — Uttara POP)',
      executiveUsername: 'mkt_uttara_nadia',
      popId: 'pop-uttara-01',
      popName: 'Uttara Sector-7 POP',
      areaName: 'Uttara Sector-7',
      buildingOrMarket: 'Mascot Plaza & Sector-7 Lake Drive Offices',
      latitude: 23.8721,
      longitude: 90.3911,
      timeSpentMinutes: 50,
      distanceFromPrevKm: 0,
      leadsCollectedHere: 4,
      notes: 'Pitched 100 Mbps SOHO Static IP plan to 2 travel agencies.',
      checkInDate: '2026-12-02',
      createdAt: '2026-12-02T04:00:00.000Z',
    },
    {
      id: 'mchk-06',
      executiveId: 'stf-mkt-02',
      executiveName: 'Nadia Sultana (Field Sales — Uttara POP)',
      executiveUsername: 'mkt_uttara_nadia',
      popId: 'pop-uttara-01',
      popName: 'Uttara Sector-7 POP',
      areaName: 'Uttara Sector-11',
      buildingOrMarket: 'Garib-E-Newaz Avenue Commercial Strip',
      latitude: 23.8764,
      longitude: 90.3834,
      timeSpentMinutes: 45,
      distanceFromPrevKm: 0.92,
      leadsCollectedHere: 3,
      notes: 'Restaurant POS + Wi-Fi hotspot combo enquiry; follow-up on 25th.',
      checkInDate: '2026-12-02',
      createdAt: '2026-12-02T05:30:00.000Z',
    },
    {
      id: 'mchk-07',
      executiveId: 'stf-mkt-02',
      executiveName: 'Nadia Sultana (Field Sales — Uttara POP)',
      executiveUsername: 'mkt_uttara_nadia',
      popId: 'pop-uttara-01',
      popName: 'Uttara Sector-7 POP',
      areaName: 'Uttara Sector-13',
      buildingOrMarket: 'Lake View Residency (Road 9)',
      latitude: 23.8712,
      longitude: 90.3775,
      timeSpentMinutes: 35,
      distanceFromPrevKm: 0.83,
      leadsCollectedHere: 3,
      notes: 'Collected 3 family flat leads; high interest in BDIX + Gaming low-ping.',
      checkInDate: '2026-12-02',
      createdAt: '2026-12-02T07:10:00.000Z',
    },
    {
      id: 'mchk-08',
      executiveId: 'stf-mkt-leader-01',
      executiveName: 'Tanvir Ahmed (Marketing Team Leader)',
      executiveUsername: 'mkt_leader_dhaka',
      popId: 'pop-gulshan-01',
      popName: 'Gulshan-1 Corporate POP',
      areaName: 'Gulshan-1 Avenue',
      buildingOrMarket: 'Jabbar Tower & Corporate Software Suites',
      latitude: 23.7808,
      longitude: 90.4167,
      timeSpentMinutes: 60,
      distanceFromPrevKm: 0,
      leadsCollectedHere: 2,
      notes: 'Enterprise DIA presentation with IT Manager (200 Mbps dual-NTTN backup).',
      checkInDate: '2026-12-02',
      createdAt: '2026-12-02T05:00:00.000Z',
    },
    {
      id: 'mchk-09',
      executiveId: 'stf-mkt-leader-01',
      executiveName: 'Tanvir Ahmed (Marketing Team Leader)',
      executiveUsername: 'mkt_leader_dhaka',
      popId: 'pop-gulshan-01',
      popName: 'Gulshan-1 Corporate POP',
      areaName: 'Banani Road 11',
      buildingOrMarket: 'Banani Star Tower & Buying House Floor',
      latitude: 23.7937,
      longitude: 90.4066,
      timeSpentMinutes: 45,
      distanceFromPrevKm: 1.76,
      leadsCollectedHere: 2,
      notes: 'Verified splitter readiness & handed SLA uptime brochure to CFO.',
      checkInDate: '2026-12-02',
      createdAt: '2026-12-02T06:45:00.000Z',
    },
    {
      id: 'mchk-10',
      executiveId: 'stf-mkt-01',
      executiveName: 'Rafiul Karim (Field Sales — Mirpur POP)',
      executiveUsername: 'mkt_mirpur_rafi',
      popId: 'pop-mirpur-01',
      popName: 'Mirpur-10 Core POP',
      areaName: 'Kazipara Bus Stand',
      buildingOrMarket: 'Kazipara Electronics & Hardware Market',
      latitude: 23.7978,
      longitude: 90.3724,
      timeSpentMinutes: 65,
      distanceFromPrevKm: 0,
      leadsCollectedHere: 5,
      notes: 'Yesterday door-to-door sweep along Begum Rokeya Sarani.',
      checkInDate: '2026-12-01',
      createdAt: '2026-12-01T05:20:00.000Z',
    },
  ];
}

export function createDefaultMarketingLeads(subscribers: Subscriber[]): MarketingLead[] {
  const s1 = subscribers[0];
  const s2 = subscribers[1];
  const s4 = subscribers[3];
  const s5 = subscribers[4];
  return [
    {
      id: 'mlead-01',
      prospectName: 'Md. Tariqul Islam',
      phone: '01715-882341',
      normalizedPhone: normalizeBdPhone('01715-882341'),
      targetPopId: 'pop-mirpur-01',
      targetPopName: 'Mirpur-10 Core POP',
      splitterBoxId: 'spl-01',
      splitterBoxCode: 'SPL-M10-A',
      buildingAddress: 'Green View Heights, Flat 6B, Mirpur-10',
      currentIsp: 'AmberIT Local',
      desiredSpeedMbps: 30,
      status: 'Hot Lead — Ready to Take Line',
      remarks: 'Using rival ISP, contract ends 25th, wants 30 Mbps with free ONU installation.',
      collectedById: 'stf-mkt-01',
      collectedByName: 'Rafiul Karim (Field Sales — Mirpur POP)',
      collectedDate: '2026-12-02',
      createdAt: '2026-12-02T04:55:00.000Z',
      updatedAt: '2026-12-02T04:55:00.000Z',
    },
    {
      id: 'mlead-02',
      prospectName: 'Farzana Yasmin',
      phone: '01819-442190',
      normalizedPhone: normalizeBdPhone('01819-442190'),
      targetPopId: 'pop-mirpur-01',
      targetPopName: 'Mirpur-10 Core POP',
      splitterBoxId: 'spl-01',
      splitterBoxCode: 'SPL-M10-A',
      buildingAddress: 'Swapno Chura Tower, Flat 4A, Pallabi Block-D',
      currentIsp: 'None (New Flat)',
      desiredSpeedMbps: 20,
      status: 'Hot Lead — Ready to Take Line',
      remarks: 'Moving in this Friday; wants 20 Mbps Home FTTH activated immediately.',
      collectedById: 'stf-mkt-01',
      collectedByName: 'Rafiul Karim (Field Sales — Mirpur POP)',
      collectedDate: '2026-12-02',
      createdAt: '2026-12-02T07:45:00.000Z',
      updatedAt: '2026-12-02T07:45:00.000Z',
    },
    {
      id: 'mlead-03',
      prospectName: 'Shahriar Kabir (TechZone Shop)',
      phone: '01911-773412',
      normalizedPhone: normalizeBdPhone('01911-773412'),
      targetPopId: 'pop-mirpur-01',
      targetPopName: 'Mirpur-10 Core POP',
      splitterBoxId: 'spl-02',
      splitterBoxCode: 'SPL-M10-B',
      buildingAddress: 'Shah Ali Plaza, Shop 214, Mirpur-10',
      currentIsp: 'Dot Internet',
      desiredSpeedMbps: 50,
      status: 'Hot Lead — Ready to Take Line',
      remarks: 'Unhappy with evening packet loss; ready to switch if 1st month 50% off applies.',
      collectedById: 'stf-mkt-01',
      collectedByName: 'Rafiul Karim (Field Sales — Mirpur POP)',
      collectedDate: '2026-12-02',
      createdAt: '2026-12-02T03:50:00.000Z',
      updatedAt: '2026-12-02T03:50:00.000Z',
    },
    {
      id: 'mlead-04',
      prospectName: 'Mahmudul Hasan',
      phone: '01674-902311',
      normalizedPhone: normalizeBdPhone('01674-902311'),
      targetPopId: 'pop-mirpur-01',
      targetPopName: 'Mirpur-10 Core POP',
      splitterBoxId: 'spl-02',
      splitterBoxCode: 'SPL-M10-B',
      buildingAddress: 'Al-Baraka Market, Mirpur-11 Kalshi',
      currentIsp: 'Link3 Home',
      desiredSpeedMbps: 20,
      status: 'Warm — Next Month',
      remarks: 'Already paid current ISP for December; asked to send SMS offer on Dec 28.',
      collectedById: 'stf-mkt-01',
      collectedByName: 'Rafiul Karim (Field Sales — Mirpur POP)',
      collectedDate: '2026-12-01',
      createdAt: '2026-12-01T06:15:00.000Z',
      updatedAt: '2026-12-01T06:15:00.000Z',
    },
    {
      id: 'mlead-05',
      prospectName: 'Skyline Travel & Tours',
      phone: '01711-664523',
      normalizedPhone: normalizeBdPhone('01711-664523'),
      targetPopId: 'pop-uttara-01',
      targetPopName: 'Uttara Sector-7 POP',
      splitterBoxId: 'spl-03',
      splitterBoxCode: 'SPL-UTR-7A',
      buildingAddress: 'Mascot Plaza, Level 5, Uttara Sector-7',
      currentIsp: 'Carnival ISP',
      desiredSpeedMbps: 100,
      status: 'Hot Lead — Ready to Take Line',
      remarks: 'Needs 100 Mbps + 1 Real Static IP for GDS ticketing portal; decision by Sunday.',
      collectedById: 'stf-mkt-02',
      collectedByName: 'Nadia Sultana (Field Sales — Uttara POP)',
      collectedDate: '2026-12-02',
      createdAt: '2026-12-02T04:20:00.000Z',
      updatedAt: '2026-12-02T04:20:00.000Z',
    },
    {
      id: 'mlead-06',
      prospectName: 'Sadia Afrin',
      phone: '01972-331894',
      normalizedPhone: normalizeBdPhone('01972-331894'),
      targetPopId: 'pop-uttara-01',
      targetPopName: 'Uttara Sector-7 POP',
      splitterBoxId: 'spl-03',
      splitterBoxCode: 'SPL-UTR-7A',
      buildingAddress: 'Lake View Residency, Road 9, Uttara Sector-13',
      currentIsp: 'Triangle ISP',
      desiredSpeedMbps: 40,
      status: 'Hot Lead — Ready to Take Line',
      remarks: 'Son plays Valorant & needs low-ping BDIX/Singapore routing; wants 40 Mbps.',
      collectedById: 'stf-mkt-02',
      collectedByName: 'Nadia Sultana (Field Sales — Uttara POP)',
      collectedDate: '2026-12-02',
      createdAt: '2026-12-02T07:20:00.000Z',
      updatedAt: '2026-12-02T07:20:00.000Z',
    },
    {
      id: 'mlead-07',
      prospectName: 'Spice Garden Cafe',
      phone: '01841-998210',
      normalizedPhone: normalizeBdPhone('01841-998210'),
      targetPopId: 'pop-uttara-01',
      targetPopName: 'Uttara Sector-7 POP',
      splitterBoxId: 'spl-03',
      splitterBoxCode: 'SPL-UTR-7A',
      buildingAddress: 'Garib-E-Newaz Ave, Uttara Sector-11',
      currentIsp: 'Local Cable Net',
      desiredSpeedMbps: 50,
      status: 'Warm — Next Month',
      remarks: 'Renovating dining hall; will take dual-band Wi-Fi + 50 Mbps line next month.',
      collectedById: 'stf-mkt-02',
      collectedByName: 'Nadia Sultana (Field Sales — Uttara POP)',
      collectedDate: '2026-12-02',
      createdAt: '2026-12-02T05:50:00.000Z',
      updatedAt: '2026-12-02T05:50:00.000Z',
    },
    {
      id: 'mlead-08',
      prospectName: 'Delta Knitwear Buying House',
      phone: '01713-550912',
      normalizedPhone: normalizeBdPhone('01713-550912'),
      targetPopId: 'pop-gulshan-01',
      targetPopName: 'Gulshan-1 Corporate POP',
      splitterBoxId: 'spl-04',
      splitterBoxCode: 'SPL-GUL-1A',
      buildingAddress: 'Banani Star Tower, Road 11, Banani',
      currentIsp: 'Aamra Networks',
      desiredSpeedMbps: 200,
      status: 'Hot Lead — Ready to Take Line',
      remarks: 'Wants 200 Mbps Corporate DIA with 99.9% SLA Uptime Certificate & secondary NTTN.',
      collectedById: 'stf-mkt-leader-01',
      collectedByName: 'Tanvir Ahmed (Marketing Team Leader)',
      collectedDate: '2026-12-02',
      createdAt: '2026-12-02T07:00:00.000Z',
      updatedAt: '2026-12-02T07:00:00.000Z',
    },
    {
      id: 'mlead-09',
      prospectName: 'Kamrul Ahsan',
      phone: '01755-120844',
      normalizedPhone: normalizeBdPhone('01755-120844'),
      targetPopId: 'pop-mirpur-01',
      targetPopName: 'Mirpur-10 Core POP',
      splitterBoxId: 'spl-01',
      splitterBoxCode: 'SPL-M10-A',
      buildingAddress: 'Kazipara Road 4, Mirpur',
      currentIsp: 'BTCL GPON',
      desiredSpeedMbps: 15,
      status: 'Cold / Not Interested',
      remarks: 'Satisfied with annual BTCL plan; keep on SMS list for seasonal promo.',
      collectedById: 'stf-mkt-01',
      collectedByName: 'Rafiul Karim (Field Sales — Mirpur POP)',
      collectedDate: '2026-12-01',
      createdAt: '2026-12-01T06:00:00.000Z',
      updatedAt: '2026-12-01T06:00:00.000Z',
    },
    {
      id: 'mlead-10',
      prospectName: 'Nusrat Jahan',
      phone: '01822-761033',
      normalizedPhone: normalizeBdPhone('01822-761033'),
      targetPopId: 'pop-uttara-01',
      targetPopName: 'Uttara Sector-7 POP',
      splitterBoxId: 'spl-03',
      splitterBoxCode: 'SPL-UTR-7A',
      buildingAddress: 'Sector-11 Road 14, Uttara',
      currentIsp: 'MimNet Local',
      desiredSpeedMbps: 25,
      status: 'Warm — Next Month',
      remarks: 'Comparing router package pricing; interested in 1st month discount.',
      collectedById: 'stf-mkt-02',
      collectedByName: 'Nadia Sultana (Field Sales — Uttara POP)',
      collectedDate: '2026-12-01',
      createdAt: '2026-12-01T08:15:00.000Z',
      updatedAt: '2026-12-01T08:15:00.000Z',
    },
    // Auto-linked Converted Leads matching actual seeded subscribers!
    {
      id: 'mlead-11',
      prospectName: s1?.fullName || 'Ariful Islam',
      phone: s1?.phone || '01711223344',
      normalizedPhone: normalizeBdPhone(s1?.phone || '01711223344'),
      targetPopId: 'pop-mirpur-01',
      targetPopName: 'Mirpur-10 Core POP',
      splitterBoxId: s1?.splitterId || 'spl-01',
      splitterBoxCode: 'SPL-M10-A',
      buildingAddress: s1?.address || 'House 14, Road 6, Mirpur-10',
      currentIsp: 'Rival Local Cable',
      desiredSpeedMbps: s1?.speedMbps || 50,
      status: 'Converted',
      remarks: 'Converted from Mirpur-10 door-to-door drive; fiber installed same afternoon.',
      collectedById: 'stf-mkt-01',
      collectedByName: 'Rafiul Karim (Field Sales — Mirpur POP)',
      collectedDate: '2026-12-01',
      createdAt: '2026-12-01T04:10:00.000Z',
      updatedAt: '2026-12-01T10:30:00.000Z',
      convertedUserId: s1?.userId || 'FC-1001',
      convertedSubscriberName: s1?.fullName || 'Ariful Islam',
      convertedAt: '2026-12-01T10:30:00.000Z',
    },
    {
      id: 'mlead-12',
      prospectName: s2?.fullName || 'Apex Logistics Bangladesh Ltd',
      phone: s2?.phone || '01819556677',
      normalizedPhone: normalizeBdPhone(s2?.phone || '01819556677'),
      targetPopId: 'pop-gulshan-01',
      targetPopName: 'Gulshan-1 Corporate POP',
      splitterBoxId: s2?.splitterId || 'spl-04',
      splitterBoxCode: 'SPL-GUL-1A',
      buildingAddress: s2?.address || 'Level 9, Gulshan-1 Avenue',
      currentIsp: 'MetroNet DIA',
      desiredSpeedMbps: s2?.speedMbps || 200,
      status: 'Converted',
      remarks: 'Closed 200 Mbps Corporate DIA contract after live SLA presentation.',
      collectedById: 'stf-mkt-leader-01',
      collectedByName: 'Tanvir Ahmed (Marketing Team Leader)',
      collectedDate: '2026-12-01',
      createdAt: '2026-12-01T05:00:00.000Z',
      updatedAt: '2026-12-01T12:15:00.000Z',
      convertedUserId: s2?.userId || 'FC-1002',
      convertedSubscriberName: s2?.fullName || 'Apex Logistics Bangladesh Ltd',
      convertedAt: '2026-12-01T12:15:00.000Z',
    },
    {
      id: 'mlead-13',
      prospectName: s4?.fullName || 'Tanvir Hasan',
      phone: s4?.phone || '01715998877',
      normalizedPhone: normalizeBdPhone(s4?.phone || '01715998877'),
      targetPopId: 'pop-uttara-01',
      targetPopName: 'Uttara Sector-7 POP',
      splitterBoxId: s4?.splitterId || 'spl-03',
      splitterBoxCode: 'SPL-UTR-7A',
      buildingAddress: s4?.address || 'House 22, Road 14, Uttara Sector-7',
      currentIsp: 'Local Cable Net',
      desiredSpeedMbps: s4?.speedMbps || 30,
      status: 'Converted',
      remarks: 'Converted via Sector-7 apartment campaign; activated with Gigabit ONU.',
      collectedById: 'stf-mkt-02',
      collectedByName: 'Nadia Sultana (Field Sales — Uttara POP)',
      collectedDate: '2026-12-01',
      createdAt: '2026-12-01T06:20:00.000Z',
      updatedAt: '2026-12-01T14:40:00.000Z',
      convertedUserId: s4?.userId || 'FC-1004',
      convertedSubscriberName: s4?.fullName || 'Tanvir Hasan',
      convertedAt: '2026-12-01T14:40:00.000Z',
    },
    {
      id: 'mlead-14',
      prospectName: s5?.fullName || 'Farhana Rahman',
      phone: s5?.phone || '01912334455',
      normalizedPhone: normalizeBdPhone(s5?.phone || '01912334455'),
      targetPopId: 'pop-mirpur-01',
      targetPopName: 'Mirpur-10 Core POP',
      splitterBoxId: s5?.splitterId || 'spl-02',
      splitterBoxCode: 'SPL-M10-B',
      buildingAddress: s5?.address || 'Flat 5C, Mirpur-11 Pallabi',
      currentIsp: 'None',
      desiredSpeedMbps: s5?.speedMbps || 20,
      status: 'Converted',
      remarks: 'Responded to month-end 50% off SMS blast and installed within 3 hours.',
      collectedById: 'stf-mkt-01',
      collectedByName: 'Rafiul Karim (Field Sales — Mirpur POP)',
      collectedDate: '2026-12-02',
      createdAt: '2026-12-02T02:10:00.000Z',
      updatedAt: '2026-12-02T05:15:00.000Z',
      convertedUserId: s5?.userId || 'FC-1005',
      convertedSubscriberName: s5?.fullName || 'Farhana Rahman',
      convertedAt: '2026-12-02T05:15:00.000Z',
    },
  ];
}

export function createDefaultMarketingCampaigns(): MarketingSmsCampaign[] {
  return [
    {
      id: 'mcamp-01',
      campaignName: 'Mirpur POP Month-End 50% Off Flash Drive',
      template:
        'Dear {name}, switch to ALOBD Ltd in {pop_area}! Free Installation + 1st Month 50% Discount starting at {offer_price}. Call 16715 / 09699 666 999 today!',
      offerPrice: '৳500/mo (25 Mbps)',
      targetPopId: 'pop-mirpur-01',
      targetPopLabel: 'Mirpur-10 Core POP',
      targetStatusFilter: 'Hot Lead — Ready to Take Line',
      unconvertedOnly: true,
      monthScope: '2026-12',
      recipientCount: 38,
      deliveredCount: 37,
      failedCount: 1,
      samplePreview:
        'Dear Md. Tariqul Islam, switch to ALOBD Ltd in Mirpur-10 Core POP! Free Installation + 1st Month 50% Discount starting at ৳500/mo (25 Mbps). Call 16715 / 09699 666 999 today!',
      sentBy: 'Tanvir Ahmed (Marketing Team Leader)',
      sentByRole: 'marketing-leader',
      createdAt: '2026-12-01T11:30:00.000Z',
    },
    {
      id: 'mcamp-02',
      campaignName: 'Uttara BDIX & Low-Ping Fiber Push',
      template:
        'Hello {name}! Ultra-low ping FTTH fiber now live at {pop_area}. Free ONU setup & {offer_price} promo valid till month end!',
      offerPrice: '৳700/mo (40 Mbps)',
      targetPopId: 'pop-uttara-01',
      targetPopLabel: 'Uttara Sector-7 POP',
      targetStatusFilter: 'All Unconverted',
      unconvertedOnly: true,
      monthScope: '2026-12',
      recipientCount: 24,
      deliveredCount: 24,
      failedCount: 0,
      samplePreview:
        'Hello Skyline Travel & Tours! Ultra-low ping FTTH fiber now live at Uttara Sector-7 POP. Free ONU setup & ৳700/mo (40 Mbps) promo valid till month end!',
      sentBy: 'Head of Operations (Master)',
      sentByRole: 'system',
      createdAt: '2026-12-02T04:15:00.000Z',
    },
  ];
}

export function createDefaultAuditLogs(): AuditLogEntry[] {
  return [
    {
      id: 'aud-01',
      actorId: 'stf-engr-01',
      actorCode: 'ENG-04',
      actorName: 'Engr. Rashedul Islam',
      actorRole: 'engineer',
      category: 'Customer',
      action: 'Created Customer',
      target: "Karim (FC-1008) at Box-02 (SPL-M10-B)",
      summary: "Engr. Rashedul Islam (ID: ENG-04) created client 'Karim' at Box-02 (SPL-M10-B)",
      popZone: 'Mirpur / Pallabi / Kazipara',
      createdAt: '2026-12-02T10:42:00.000Z',
    },
    {
      id: 'aud-02',
      actorId: 'stf-noc-02',
      actorCode: 'NOC-02',
      actorName: 'Shafiqul Alam',
      actorRole: 'noc',
      category: 'Optical / OLT',
      action: 'Rebooted ONU',
      target: 'MAC E0:67:B3:71:3C:55 (FC-1008)',
      summary: 'Shafiqul Alam (ID: NOC-02) rebooted ONU MAC E0:67:B3:71:3C:55 on VSOL GPON 0/5',
      popZone: 'Uttara / Gazipur Backbone NOC',
      createdAt: '2026-12-02T10:18:00.000Z',
    },
    {
      id: 'aud-03',
      actorId: 'stf-admin-01',
      actorCode: 'SYS-01',
      actorName: 'Engr. Rafiqul Islam',
      actorRole: 'admin',
      category: 'Staff RBAC',
      action: 'Updated Permissions',
      target: 'Farhana Akter (CC-01)',
      summary: 'Engr. Rafiqul Islam (ID: SYS-01) granted View OLT dBm & View Billing permissions to CC-01',
      popZone: 'All Dhaka POPs',
      createdAt: '2026-12-02T09:50:00.000Z',
    },
    {
      id: 'aud-04',
      actorId: 'stf-cc-02',
      actorCode: 'CC-02',
      actorName: 'Mahmudul Hasan',
      actorRole: 'callcenter',
      category: 'Network / PPPoE',
      action: 'Reconnected PPPoE',
      target: 'FC-1004 (alo_sohel1004)',
      summary: 'Mahmudul Hasan (ID: CC-02) reconnected PPPoE line FC-1004 after bKash confirmation',
      popZone: 'Dhaka Central Hotline Desk',
      createdAt: '2026-12-02T09:15:00.000Z',
    },
    {
      id: 'aud-05',
      actorId: 'stf-mkt-leader-01',
      actorCode: 'MKT-TL-01',
      actorName: 'Tanvir Ahmed',
      actorRole: 'marketing',
      category: 'Marketing',
      action: 'Launched Bulk SMS',
      target: 'Mirpur-10 Core POP (38 prospects)',
      summary: 'Tanvir Ahmed (ID: MKT-TL-01) sent Month-End 50% Off Bulk SMS to 38 unconverted leads',
      popZone: 'All Dhaka POPs',
      createdAt: '2026-12-02T08:40:00.000Z',
    },
    {
      id: 'aud-06',
      actorId: 'stf-noc-01',
      actorCode: 'NOC-01',
      actorName: 'Tanvir Hasan',
      actorRole: 'noc',
      category: 'Optical / OLT',
      action: 'Updated Splitter GIS',
      target: 'SPL-M10-A (1:16 Pole #14)',
      summary: 'Tanvir Hasan (ID: NOC-01) calibrated GPS coordinates for Splitter Box SPL-M10-A',
      popZone: 'Dhaka Core NOC',
      createdAt: '2026-12-02T08:05:00.000Z',
    },
    {
      id: 'aud-07',
      actorId: 'system-master',
      actorCode: 'HEAD-01',
      actorName: 'Head of Operations',
      actorRole: 'system',
      category: 'Staff RBAC',
      action: 'Provisioned Dept Head',
      target: 'Tanvir Ahmed (MKT-TL-01)',
      summary: 'Head of Operations (ID: HEAD-01) created Marketing Team Leader account MKT-TL-01',
      popZone: 'Headquarters',
      createdAt: '2026-12-01T16:20:00.000Z',
    },
    {
      id: 'aud-08',
      actorId: 'stf-cc-01',
      actorCode: 'CC-01',
      actorName: 'Farhana Akter',
      actorRole: 'callcenter',
      category: 'Ticket',
      action: 'Logged Support Ticket',
      target: 'TKT-9041 (FC-1003 LOS / Fiber Cut)',
      summary: 'Farhana Akter (ID: CC-01) created priority LOS ticket TKT-9041 for FC-1003 and dispatched ENG-04',
      popZone: 'Dhaka Central Hotline Desk',
      createdAt: '2026-12-01T14:55:00.000Z',
    },
  ];
}

export function syncSplitterUsedPorts(db: IspDatabase): void {
  db.splitters.forEach((sp) => {
    const count = db.subscribers.filter((s) => s.splitterId === sp.id).length;
    sp.usedPorts = count;
  });
}

function migrateDatabase(rawDb: Partial<IspDatabase>): IspDatabase {
  const seed = createSeedDatabase();
  const seedRouterMap = new Map(seed.routers.map((r) => [r.id, r]));
  const routers: MikrotikRouter[] = (
    rawDb.routers && rawDb.routers.length > 0 ? [...rawDb.routers] : [...seed.routers]
  ).map((r) => {
    const ref = seedRouterMap.get(r.id);
    return {
      ...r,
      popId: r.popId ?? ref?.popId ?? (r.id === 'rt-pop-02' ? 'pop-mirpur-01' : 'pop-gulshan-01'),
      routerRole: r.routerRole ?? ref?.routerRole ?? 'PPPoE NAS',
      connectionMode: r.connectionMode ?? ref?.connectionMode ?? 'direct',
      wireguardTunnelIp: r.wireguardTunnelIp ?? ref?.wireguardTunnelIp,
      wireguardListenPort: r.wireguardListenPort ?? ref?.wireguardListenPort,
      wireguardVpsEndpoint: r.wireguardVpsEndpoint ?? ref?.wireguardVpsEndpoint,
      pppoeProfiles:
        Array.isArray(r.pppoeProfiles) && r.pppoeProfiles.length > 0
          ? r.pppoeProfiles
          : ref?.pppoeProfiles ?? ['10M-Home', '20M-Home', '50M-PPPoE'],
      ramPct: r.ramPct ?? ref?.ramPct ?? 36,
      liveRxGbps: r.liveRxGbps ?? ref?.liveRxGbps ?? 5.2,
      liveTxGbps: r.liveTxGbps ?? ref?.liveTxGbps ?? 1.6,
      failoverPartnerId: r.failoverPartnerId ?? ref?.failoverPartnerId,
      failoverActive: r.failoverActive ?? ref?.failoverActive ?? false,
      lastConfigBackupAt: r.lastConfigBackupAt ?? ref?.lastConfigBackupAt ?? new Date().toISOString(),
    };
  });
  seed.routers.forEach((sr) => {
    if (!routers.some((r) => r.id === sr.id)) {
      routers.push(sr);
    }
  });

  const seedOltMap = new Map(seed.olts.map((o) => [o.id, o]));
  const olts: OltDevice[] = (rawDb.olts && rawDb.olts.length > 0 ? [...rawDb.olts] : [...seed.olts]).map((o, idx) => {
    const ref = seedOltMap.get(o.id);
    const uplink = routers.find((r) => r.id === o.uplinkRouterId);
    return {
      ...o,
      popId: o.popId ?? ref?.popId ?? uplink?.popId ?? 'pop-gulshan-01',
      temperatureC: o.temperatureC ?? ref?.temperatureC ?? 40,
      ponPortCapacity: o.ponPortCapacity ?? ref?.ponPortCapacity ?? 64,
      latitude: o.latitude ?? ref?.latitude ?? Number((23.8103 + idx * 0.015).toFixed(6)),
      longitude: o.longitude ?? ref?.longitude ?? Number((90.4125 - idx * 0.012).toFixed(6)),
    };
  });
  seed.olts.forEach((so) => {
    if (!olts.some((o) => o.id === so.id)) {
      olts.push(so);
    }
  });

  const oltPopMap = new Map(olts.map((o) => [o.id, o.popId]));
  const splitters = (
    rawDb.splitters && rawDb.splitters.length > 0 ? [...rawDb.splitters] : [...seed.splitters]
  ).map((sp) => ({
    ...sp,
    popId: sp.popId ?? oltPopMap.get(sp.oltId) ?? 'pop-mirpur-01',
  }));
  if (!splitters.some((sp) => sp.id === 'spl-06')) {
    const spl6 = seed.splitters.find((sp) => sp.id === 'spl-06');
    if (spl6) splitters.push({ ...spl6, popId: spl6.popId ?? oltPopMap.get(spl6.oltId) ?? 'pop-mirpur-01' });
  }

  const seedStaffMap = new Map(seed.staff.map((s) => [s.username, s]));
  const inferTier = (s: StaffAccount): StaffTier => {
    if (s.staffTier) return s.staffTier;
    if (s.role === 'admin') return 'system-engineer';
    if (s.role === 'noc') return 'noc-operator';
    if (s.role === 'engineer') return 'field-engineer';
    if (s.role === 'callcenter') return 'call-center';
    if (s.role === 'marketing') return s.marketingLevel === 'leader' ? 'marketing-leader' : 'marketing-executive';
    return 'reseller';
  };
  const staff = (rawDb.staff && rawDb.staff.length > 0 ? [...rawDb.staff] : [...seed.staff]).map((s, idx) => {
    const ref = seedStaffMap.get(s.username);
    const tier = s.staffTier ?? ref?.staffTier ?? inferTier(s);
    const baseStaff: StaffAccount = {
      ...s,
      employeeCode:
        s.employeeCode ??
        ref?.employeeCode ??
        `${s.role.slice(0, 3).toUpperCase()}-${String(idx + 1).padStart(2, '0')}`,
      staffTier: tier,
      permissions:
        s.permissions && s.permissions.length > 0
          ? s.permissions
          : ref?.permissions || DEFAULT_PERMISSIONS_BY_TIER[tier],
      marketingLevel: s.marketingLevel ?? ref?.marketingLevel,
      popId: s.popId ?? ref?.popId,
      createdById: s.createdById ?? ref?.createdById,
      createdByCode: s.createdByCode ?? ref?.createdByCode,
      createdByName: s.createdByName ?? ref?.createdByName,
      supervisorId: s.supervisorId ?? ref?.supervisorId,
    };
    if (baseStaff.role !== 'reseller') return baseStaff;
    return {
      ...baseStaff,
      popId: baseStaff.popId ?? ref?.popId ?? 'pop-mirpur-01',
      cityPop: baseStaff.cityPop ?? ref?.cityPop ?? 'Dhaka — Mirpur-10 Core',
      nttnLinkId: baseStaff.nttnLinkId ?? ref?.nttnLinkId ?? 'ALO-CORE-RING-40G',
      nttnCarrier: baseStaff.nttnCarrier ?? ref?.nttnCarrier ?? 'Own Overhead/Underground Core',
      vlanId: baseStaff.vlanId ?? ref?.vlanId ?? 2010,
      vlanStatus: baseStaff.vlanStatus ?? ref?.vlanStatus ?? 'Active',
      bandwidthPoolMbps: baseStaff.bandwidthPoolMbps ?? ref?.bandwidthPoolMbps ?? 1000,
      currentUsageMbps: baseStaff.currentUsageMbps ?? ref?.currentUsageMbps ?? 620,
      assignedRouterId: baseStaff.assignedRouterId ?? ref?.assignedRouterId ?? 'rt-pop-02',
      assignedOltId: baseStaff.assignedOltId ?? ref?.assignedOltId ?? 'olt-vsol-01',
      assignedOltPorts: baseStaff.assignedOltPorts ?? ref?.assignedOltPorts ?? ['GPON 0/1', 'GPON 0/2'],
      assignedSplitterIds: baseStaff.assignedSplitterIds ?? ref?.assignedSplitterIds ?? ['spl-01', 'spl-02'],
      wholesaleRates: baseStaff.wholesaleRates ?? ref?.wholesaleRates ?? {
        'pkg-10': 280,
        'pkg-20': 360,
        'pkg-30': 480,
        'pkg-40': 600,
        'pkg-50': 680,
        'pkg-70': 780,
        'pkg-90': 940,
        'pkg-120': 1180,
        'pkg-150': 1600,
        'pkg-200': 2050,
      },
      overdraftLimitBdt: baseStaff.overdraftLimitBdt ?? ref?.overdraftLimitBdt ?? 15000,
      smsSellingPriceBdt: baseStaff.smsSellingPriceBdt ?? ref?.smsSellingPriceBdt ?? 0.45,
      resellerBrandName: baseStaff.resellerBrandName ?? ref?.resellerBrandName ?? baseStaff.fullName.split('(')[0].trim(),
      smsSenderId: baseStaff.smsSenderId ?? ref?.smsSenderId ?? 'FIBERNETBD',
      totalProfitEarnedBdt: baseStaff.totalProfitEarnedBdt ?? ref?.totalProfitEarnedBdt ?? 24500,
    };
  });
  seed.staff.forEach((s) => {
    if (!staff.some((existing) => existing.username === s.username)) {
      staff.push(s);
    }
  });

  const seedSubMap = new Map(seed.subscribers.map((s) => [s.userId, s]));
  const subscribers = (rawDb.subscribers && rawDb.subscribers.length > 0 ? rawDb.subscribers : seed.subscribers).map(
    (sub, idx) => {
      const sp = splitters.find((s) => s.id === sub.splitterId);
      const refSub = seedSubMap.get(sub.userId);
      const oltToSplitterMeters =
        sub.oltToSplitterMeters ?? Math.round((sp?.trunkDistanceKm ?? 1.25) * 1000);
      const totalMeters = Math.max(
        oltToSplitterMeters + 120,
        Math.round((sub.fiberDistanceKm ?? 1.6) * 1000)
      );
      const splitterToOnuMeters =
        sub.splitterToOnuMeters ?? Math.max(80, totalMeters - oltToSplitterMeters);
      const angle = (sub.splitterPort || idx + 1) * 1.15;
      const offsetMeters = Math.max(90, Math.min(850, splitterToOnuMeters || 240));
      const baseLat = sp?.latitude ?? 23.8103;
      const baseLng = sp?.longitude ?? 90.4125;
      const fallbackLat = Number((baseLat + (offsetMeters * Math.cos(angle)) / 111320).toFixed(6));
      const fallbackLng = Number(
        (baseLng + (offsetMeters * Math.sin(angle)) / (111320 * Math.cos((baseLat * Math.PI) / 180))).toFixed(6)
      );

      return {
        ...sub,
        liveIp:
          sub.liveIp ??
          (sub.status === 'Suspended'
            ? '0.0.0.0'
            : sub.staticIp
              ? sub.staticIp.split('/')[0]
              : `10.10.20.${14 + idx * 7}`),
        vlanId: sub.vlanId ?? (sub.connectionType === 'Corporate' ? 205 : 101 + (idx % 5)),
        uptime:
          sub.uptime ??
          (sub.status === 'Suspended'
            ? 'Suspended'
            : sub.opticalHealth === 'LOS / Critical'
              ? '0d 00h 00m (LOS)'
              : `${3 + idx}d 0${(idx * 3) % 9}h 22m`),
        currentRxMbps:
          sub.currentRxMbps ??
          (sub.status === 'Suspended' || sub.opticalHealth === 'LOS / Critical'
            ? 0
            : Number((sub.speedMbps * 0.68).toFixed(1))),
        currentTxMbps:
          sub.currentTxMbps ??
          (sub.status === 'Suspended' || sub.opticalHealth === 'LOS / Critical'
            ? 0
            : Number((sub.speedMbps * 0.26).toFixed(1))),
        oltToSplitterMeters,
        splitterToOnuMeters,
        fiberDistanceKm: Number(((oltToSplitterMeters + splitterToOnuMeters) / 1000).toFixed(2)),
        popId:
          sub.popId ||
          (sub.oltId === 'olt-vsol-01'
            ? 'pop-mirpur-01'
            : sub.oltId === 'olt-tbs-03'
              ? 'pop-uttara-01'
              : 'pop-gulshan-01'),
        interfaceName:
          sub.interfaceName ||
          (sub.connectionType === 'Corporate'
            ? 'ether2-CORP'
            : sub.oltId === 'olt-tbs-03'
              ? 'vlan310-UTTARA'
              : sub.oltId === 'olt-bdcom-02'
                ? 'ether3-BANANI-OLT'
                : 'sfp-plus1-OLT'),
        disconnectReason:
          sub.disconnectReason ??
          (sub.status === 'Suspended'
            ? 'Payment Due'
            : sub.opticalHealth === 'LOS / Critical'
              ? 'Fiber Cut / LOS'
              : undefined),
        latitude: sub.latitude ?? refSub?.latitude ?? fallbackLat,
        longitude: sub.longitude ?? refSub?.longitude ?? fallbackLng,
      };
    }
  );

  // Keep splitter port occupancy strictly synced to actual assigned clients
  splitters.forEach((sp) => {
    sp.usedPorts = subscribers.filter((s) => s.splitterId === sp.id).length;
  });

  const seedPopMap = new Map(seed.popStations.map((p) => [p.id, p]));
  const popStations: PopStation[] = (
    rawDb.popStations && rawDb.popStations.length > 0 ? [...rawDb.popStations] : [...seed.popStations]
  ).map((p, idx) => {
    const ref = seedPopMap.get(p.id);
    return {
      ...p,
      latitude: p.latitude ?? ref?.latitude ?? Number((23.8103 + idx * 0.015).toFixed(6)),
      longitude: p.longitude ?? ref?.longitude ?? Number((90.4125 - idx * 0.012).toFixed(6)),
      city: p.city ?? ref?.city ?? 'Dhaka',
      district: p.district ?? ref?.district ?? 'Dhaka',
      carrierHost: p.carrierHost ?? ref?.carrierHost ?? 'Own Overhead/Underground Core',
      coreRouterName: p.coreRouterName ?? ref?.coreRouterName ?? 'CCR2116-CORE',
      bgpStatus: p.bgpStatus ?? ref?.bgpStatus ?? 'Established',
      ospfStatus: p.ospfStatus ?? ref?.ospfStatus ?? 'Full',
      capacityLabel: p.capacityLabel ?? ref?.capacityLabel ?? '40G QSFP+',
      activeMacUplinks: p.activeMacUplinks ?? ref?.activeMacUplinks ?? 6,
      latencyMs: p.latencyMs ?? ref?.latencyMs ?? 2.0,
      packetLossPct: p.packetLossPct ?? ref?.packetLossPct ?? 0.0,
    };
  });
  // Ensure national district POPs exist in migrated state
  seed.popStations.forEach((spPop) => {
    if (!popStations.some((p) => p.id === spPop.id)) {
      popStations.push(spPop);
    }
  });

  return {
    systemMasterHash: rawDb.systemMasterHash ?? null,
    masterOwnerHash: rawDb.masterOwnerHash ?? null,
    activeTenantId: rawDb.activeTenantId || seed.activeTenantId,
    saasVendor: rawDb.saasVendor ?? seed.saasVendor,
    tenants: rawDb.tenants && rawDb.tenants.length > 0 ? rawDb.tenants : seed.tenants,
    licenseKeys: rawDb.licenseKeys && rawDb.licenseKeys.length > 0 ? rawDb.licenseKeys : seed.licenseKeys,
    systemWalletBalance: rawDb.systemWalletBalance ?? seed.systemWalletBalance,
    ispProfile: rawDb.ispProfile ?? seed.ispProfile,
    packages: (() => {
      const basePkgs = rawDb.packages && rawDb.packages.length > 0 ? [...rawDb.packages] : [...seed.packages];
      seed.packages.forEach((sp) => {
        if (!basePkgs.some((p) => p.id === sp.id)) {
          basePkgs.push(sp);
        }
      });
      return basePkgs.sort((a, b) => a.speedMbps - b.speedMbps);
    })(),
    routers,
    olts,
    splitters,
    subscribers,
    staff,
    transactions: rawDb.transactions ?? seed.transactions,
    speedTests: rawDb.speedTests ?? [],
    tickets: (rawDb.tickets ?? seed.tickets).map((t) => ({
      ...t,
      priority:
        t.priority ||
        (t.category === 'LOS / Fiber Cut'
          ? 'Critical'
          : t.subscriberName.toLowerCase().includes('ltd') || t.subscriberName.toLowerCase().includes('bank')
            ? 'Corporate'
            : 'Standard'),
    })),
    connectionRequests: rawDb.connectionRequests ?? seed.connectionRequests,
    hardwareSettings: {
      mikrotik: { ...seed.hardwareSettings.mikrotik, ...(rawDb.hardwareSettings?.mikrotik || {}) },
      olt: { ...seed.hardwareSettings.olt, ...(rawDb.hardwareSettings?.olt || {}) },
      freeradiusDb: { ...seed.hardwareSettings.freeradiusDb, ...(rawDb.hardwareSettings?.freeradiusDb || {}) },
      webhookSms: { ...seed.hardwareSettings.webhookSms, ...(rawDb.hardwareSettings?.webhookSms || {}) },
      security: { ...seed.hardwareSettings.security, ...(rawDb.hardwareSettings?.security || {}) },
    },
    loginBanner: rawDb.loginBanner ?? seed.loginBanner,
    popStations,
    radiusSessions: rawDb.radiusSessions && rawDb.radiusSessions.length > 0 ? rawDb.radiusSessions : seed.radiusSessions,
    billingCycleConfig: rawDb.billingCycleConfig ?? seed.billingCycleConfig,
    smsLogs: rawDb.smsLogs ?? seed.smsLogs,
    todoTasks: rawDb.todoTasks && rawDb.todoTasks.length > 0 ? rawDb.todoTasks : seed.todoTasks,
    ticketTopics: rawDb.ticketTopics && rawDb.ticketTopics.length > 0 ? rawDb.ticketTopics : seed.ticketTopics,
    twoFactorSecret: rawDb.twoFactorSecret ?? null,
    twoFactorEnabled: Boolean(rawDb.twoFactorEnabled),
    twoFactorUpdatedAt: rawDb.twoFactorUpdatedAt,
    discoveredOnus: rawDb.discoveredOnus ?? seed.discoveredOnus,
    alertBotConfig: { ...seed.alertBotConfig, ...(rawDb.alertBotConfig || {}) },
    alertLogs: rawDb.alertLogs ?? seed.alertLogs,
    resellerTopUpRequests: rawDb.resellerTopUpRequests ?? seed.resellerTopUpRequests,
    inventoryItems: (() => {
      const items =
        rawDb.inventoryItems && rawDb.inventoryItems.length > 0
          ? [...rawDb.inventoryItems]
          : [...seed.inventoryItems];
      if (!items.some((i) => i.category === 'SFP Module')) {
        items.push({
          id: 'inv-sfp-01',
          sku: 'SFP-10G-BIDI-20K',
          name: '10G SFP+ BiDi 20km Carrier Transceiver',
          category: 'SFP Module',
          unit: 'pcs',
          totalStock: 40,
          usedQty: 14,
          minThreshold: 8,
          assignedToStaffId: 'stf-engr-02',
          assignedToName: 'Mizanur Rahman (FTTH Splicer)',
          unitCostBdt: 3800,
          updatedAt: new Date().toISOString(),
        });
      }
      if (!items.some((i) => i.category === 'TJ Box')) {
        items.push({
          id: 'inv-tj-01',
          sku: 'TJ-24C-IP68',
          name: '24-Core Waterproof Horizontal TJ Box (Splice Closure)',
          category: 'TJ Box',
          unit: 'pcs',
          totalStock: 60,
          usedQty: 18,
          minThreshold: 10,
          assignedToStaffId: 'stf-engr-01',
          assignedToName: 'Sajjad Hossain (Field Fiber Tech)',
          unitCostBdt: 1150,
          updatedAt: new Date().toISOString(),
        });
      }
      return items;
    })(),
    fiberCoreLogs: rawDb.fiberCoreLogs && rawDb.fiberCoreLogs.length > 0 ? rawDb.fiberCoreLogs : seed.fiberCoreLogs,
    backboneRoutes:
      rawDb.backboneRoutes && rawDb.backboneRoutes.length > 0 ? rawDb.backboneRoutes : seed.backboneRoutes,
    corporateTunnels:
      rawDb.corporateTunnels && rawDb.corporateTunnels.length > 0
        ? rawDb.corporateTunnels
        : seed.corporateTunnels,
    wholesaleLinks:
      rawDb.wholesaleLinks && rawDb.wholesaleLinks.length > 0 ? rawDb.wholesaleLinks : seed.wholesaleLinks,
    fieldAssets: (rawDb.fieldAssets && rawDb.fieldAssets.length > 0 ? rawDb.fieldAssets : seed.fieldAssets).map(
      (asset) => {
        if (asset.kind !== 'TJ Box') return asset;
        if (asset.splices && asset.splices.length > 0) return asset;
        const linkedSplitter = splitters.find((s) => s.id === asset.splitterId);
        return {
          ...asset,
          splices: buildDefaultTjSplices(asset.code, linkedSplitter?.code || 'SPL-M10-A'),
        };
      }
    ),
    ipdrLogs: rawDb.ipdrLogs && rawDb.ipdrLogs.length > 0 ? rawDb.ipdrLogs : seed.ipdrLogs,
    stockLedger: rawDb.stockLedger && rawDb.stockLedger.length > 0 ? rawDb.stockLedger : seed.stockLedger,
    popPowerTelemetry:
      rawDb.popPowerTelemetry && rawDb.popPowerTelemetry.length > 0
        ? rawDb.popPowerTelemetry
        : seed.popPowerTelemetry,
    mushakInvoices:
      rawDb.mushakInvoices && rawDb.mushakInvoices.length > 0 ? rawDb.mushakInvoices : seed.mushakInvoices,
    upstreamCosts:
      rawDb.upstreamCosts && rawDb.upstreamCosts.length > 0 ? rawDb.upstreamCosts : seed.upstreamCosts,
    staffPayroll:
      rawDb.staffPayroll && rawDb.staffPayroll.length > 0 ? rawDb.staffPayroll : seed.staffPayroll,
    demoTrials: rawDb.demoTrials && rawDb.demoTrials.length > 0 ? rawDb.demoTrials : seed.demoTrials,
    tr069Routers: (() => {
      const existing = rawDb.tr069Routers && rawDb.tr069Routers.length > 0 ? [...rawDb.tr069Routers] : [];
      const existingMap = new Map(existing.map((r) => [r.userId, r]));
      return subscribers.map((sub) => existingMap.get(sub.userId) || buildDefaultTr069Router(sub));
    })(),
    netflowStats:
      rawDb.netflowStats && rawDb.netflowStats.length > 0 ? rawDb.netflowStats : seed.netflowStats,
    marketingCheckIns:
      rawDb.marketingCheckIns && rawDb.marketingCheckIns.length > 0
        ? rawDb.marketingCheckIns
        : seed.marketingCheckIns,
    marketingLeads:
      rawDb.marketingLeads && rawDb.marketingLeads.length > 0
        ? rawDb.marketingLeads
        : seed.marketingLeads,
    marketingCampaigns:
      rawDb.marketingCampaigns && rawDb.marketingCampaigns.length > 0
        ? rawDb.marketingCampaigns
        : seed.marketingCampaigns,
    auditLogs: rawDb.auditLogs && rawDb.auditLogs.length > 0 ? rawDb.auditLogs : seed.auditLogs,
    mediaServer: rawDb.mediaServer
      ? { ...seed.mediaServer, ...rawDb.mediaServer }
      : seed.mediaServer,
    mediaCatalog:
      rawDb.mediaCatalog && rawDb.mediaCatalog.length > 0 ? rawDb.mediaCatalog : seed.mediaCatalog,
    mediaServerApiKey: rawDb.mediaServerApiKey,
    liveTvServer: rawDb.liveTvServer
      ? { ...seed.liveTvServer!, ...rawDb.liveTvServer }
      : seed.liveTvServer,
    liveTvChannels:
      rawDb.liveTvChannels && rawDb.liveTvChannels.length > 0
        ? rawDb.liveTvChannels
        : seed.liveTvChannels,
    liveTvXtreamPassword: rawDb.liveTvXtreamPassword,
    connectionOrders:
      rawDb.connectionOrders && rawDb.connectionOrders.length > 0
        ? rawDb.connectionOrders
        : seed.connectionOrders,
    corporateQuotations:
      rawDb.corporateQuotations && rawDb.corporateQuotations.length > 0
        ? rawDb.corporateQuotations
        : seed.corporateQuotations,
    darkFiberLeases:
      rawDb.darkFiberLeases && rawDb.darkFiberLeases.length > 0
        ? rawDb.darkFiberLeases
        : seed.darkFiberLeases,
    popBulkLogs:
      rawDb.popBulkLogs && rawDb.popBulkLogs.length > 0
        ? rawDb.popBulkLogs
        : seed.popBulkLogs,
    massOutageAlerts:
      rawDb.massOutageAlerts && rawDb.massOutageAlerts.length > 0
        ? rawDb.massOutageAlerts
        : seed.massOutageAlerts,
    iigUpstreams:
      rawDb.iigUpstreams && rawDb.iigUpstreams.length > 0
        ? rawDb.iigUpstreams
        : seed.iigUpstreams,
    rogueAlerts:
      rawDb.rogueAlerts && rawDb.rogueAlerts.length > 0
        ? rawDb.rogueAlerts
        : seed.rogueAlerts,
    walledGardenConfig: rawDb.walledGardenConfig || seed.walledGardenConfig,
    whatsappReminderLogs:
      rawDb.whatsappReminderLogs && rawDb.whatsappReminderLogs.length > 0
        ? rawDb.whatsappReminderLogs
        : seed.whatsappReminderLogs,
    retentionActions:
      rawDb.retentionActions && rawDb.retentionActions.length > 0
        ? rawDb.retentionActions
        : seed.retentionActions,
    scheduledMaintenances:
      rawDb.scheduledMaintenances && rawDb.scheduledMaintenances.length > 0
        ? rawDb.scheduledMaintenances
        : seed.scheduledMaintenances,
    interviewStageConfigs:
      rawDb.interviewStageConfigs && rawDb.interviewStageConfigs.length > 0
        ? rawDb.interviewStageConfigs
        : seed.interviewStageConfigs,
    interviewQuestions:
      rawDb.interviewQuestions && rawDb.interviewQuestions.length > 0
        ? rawDb.interviewQuestions
        : seed.interviewQuestions,
    interviewAccessCodes:
      rawDb.interviewAccessCodes && rawDb.interviewAccessCodes.length > 0
        ? rawDb.interviewAccessCodes
        : seed.interviewAccessCodes,
    interviewAttempts:
      rawDb.interviewAttempts && rawDb.interviewAttempts.length > 0
        ? rawDb.interviewAttempts
        : seed.interviewAttempts,
    academyGuides:
      rawDb.academyGuides && rawDb.academyGuides.length > 0
        ? rawDb.academyGuides
        : seed.academyGuides,
    academyQuizQuestions:
      rawDb.academyQuizQuestions && rawDb.academyQuizQuestions.length > 0
        ? rawDb.academyQuizQuestions
        : seed.academyQuizQuestions,
    academyCertifications:
      Array.isArray(rawDb.academyCertifications) && rawDb.academyCertifications.length > 0
        ? rawDb.academyCertifications
        : seed.academyCertifications,
    academyChecklistProgress: Array.isArray(rawDb.academyChecklistProgress)
      ? rawDb.academyChecklistProgress
      : seed.academyChecklistProgress,
    featureFlags: rawDb.featureFlags
      ? { ...seed.featureFlags, ...rawDb.featureFlags }
      : seed.featureFlags,
    slaCompensations:
      Array.isArray(rawDb.slaCompensations) && rawDb.slaCompensations.length > 0
        ? rawDb.slaCompensations
        : seed.slaCompensations,
    nocShiftRoster:
      Array.isArray(rawDb.nocShiftRoster) && rawDb.nocShiftRoster.length > 0
        ? rawDb.nocShiftRoster
        : seed.nocShiftRoster,
    nocHandoverLogs:
      Array.isArray(rawDb.nocHandoverLogs) && rawDb.nocHandoverLogs.length > 0
        ? rawDb.nocHandoverLogs
        : seed.nocHandoverLogs,
    referralRecords:
      Array.isArray(rawDb.referralRecords) && rawDb.referralRecords.length > 0
        ? rawDb.referralRecords
        : seed.referralRecords,
    turboBoostRequests: Array.isArray(rawDb.turboBoostRequests)
      ? rawDb.turboBoostRequests
      : seed.turboBoostRequests,
    expansionRoiScenarios:
      Array.isArray(rawDb.expansionRoiScenarios) && rawDb.expansionRoiScenarios.length > 0
        ? rawDb.expansionRoiScenarios
        : seed.expansionRoiScenarios,
    ddosIncidents:
      Array.isArray(rawDb.ddosIncidents) && rawDb.ddosIncidents.length > 0
        ? rawDb.ddosIncidents
        : seed.ddosIncidents,
    ipamSubnets:
      Array.isArray(rawDb.ipamSubnets) && rawDb.ipamSubnets.length > 0
        ? rawDb.ipamSubnets
        : seed.ipamSubnets,
    cgnatSessions:
      Array.isArray(rawDb.cgnatSessions) && rawDb.cgnatSessions.length > 0
        ? rawDb.cgnatSessions
        : seed.cgnatSessions,
    iptvChannels:
      Array.isArray(rawDb.iptvChannels) && rawDb.iptvChannels.length > 0
        ? rawDb.iptvChannels
        : seed.iptvChannels,
    voipTrunks:
      Array.isArray(rawDb.voipTrunks) && rawDb.voipTrunks.length > 0
        ? rawDb.voipTrunks
        : seed.voipTrunks,
    popEnergyUnits:
      Array.isArray(rawDb.popEnergyUnits) && rawDb.popEnergyUnits.length > 0
        ? rawDb.popEnergyUnits
        : seed.popEnergyUnits,
    routerDriftAudits:
      Array.isArray(rawDb.routerDriftAudits) && rawDb.routerDriftAudits.length > 0
        ? rawDb.routerDriftAudits
        : seed.routerDriftAudits,
    saasProspectLeads:
      Array.isArray(rawDb.saasProspectLeads) && rawDb.saasProspectLeads.length > 0
        ? rawDb.saasProspectLeads
        : seed.saasProspectLeads,
    tenantModuleMatrix:
      rawDb.tenantModuleMatrix && typeof rawDb.tenantModuleMatrix === 'object'
        ? { ...seed.tenantModuleMatrix, ...rawDb.tenantModuleMatrix }
        : seed.tenantModuleMatrix,
    saasSubscriptionInvoices:
      Array.isArray(rawDb.saasSubscriptionInvoices) && rawDb.saasSubscriptionInvoices.length > 0
        ? rawDb.saasSubscriptionInvoices
        : seed.saasSubscriptionInvoices,
    channelPartners:
      Array.isArray(rawDb.channelPartners) && rawDb.channelPartners.length > 0
        ? rawDb.channelPartners
        : seed.channelPartners,
    tenantOnboardingPlans:
      Array.isArray(rawDb.tenantOnboardingPlans) && rawDb.tenantOnboardingPlans.length > 0
        ? rawDb.tenantOnboardingPlans
        : seed.tenantOnboardingPlans,
    btrcSubmissionReports:
      Array.isArray(rawDb.btrcSubmissionReports) && rawDb.btrcSubmissionReports.length > 0
        ? rawDb.btrcSubmissionReports
        : seed.btrcSubmissionReports,
    otdrFaultEvents:
      Array.isArray(rawDb.otdrFaultEvents) && rawDb.otdrFaultEvents.length > 0
        ? rawDb.otdrFaultEvents
        : seed.otdrFaultEvents,
    rpkiPrefixes:
      Array.isArray(rawDb.rpkiPrefixes) && rawDb.rpkiPrefixes.length > 0
        ? rawDb.rpkiPrefixes
        : seed.rpkiPrefixes,
    oltFirmwareRollouts:
      Array.isArray(rawDb.oltFirmwareRollouts) && rawDb.oltFirmwareRollouts.length > 0
        ? rawDb.oltFirmwareRollouts
        : seed.oltFirmwareRollouts,
    franchiseAccounts:
      Array.isArray(rawDb.franchiseAccounts) && rawDb.franchiseAccounts.length > 0
        ? rawDb.franchiseAccounts
        : seed.franchiseAccounts,
    hardwareRmaAssets:
      Array.isArray(rawDb.hardwareRmaAssets) && rawDb.hardwareRmaAssets.length > 0
        ? rawDb.hardwareRmaAssets
        : seed.hardwareRmaAssets,
    tenantB2bTickets:
      Array.isArray(rawDb.tenantB2bTickets) && rawDb.tenantB2bTickets.length > 0
        ? rawDb.tenantB2bTickets
        : seed.tenantB2bTickets,
    resellerLinemen:
      Array.isArray(rawDb.resellerLinemen)
        ? rawDb.resellerLinemen
        : seed.resellerLinemen,
  };
}

let dbCache: IspDatabase | null = null;

export function loadDatabase(): IspDatabase {
  if (dbCache) return dbCache;
  try {
    if (fs.existsSync(DB_FILE)) {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<IspDatabase>;
      dbCache = migrateDatabase(parsed);
      return dbCache;
    }
  } catch (err) {
    console.error('Failed to read database, re-seeding:', err);
  }
  dbCache = createSeedDatabase();
  saveDatabase(dbCache);
  return dbCache;
}

export function saveDatabase(db: IspDatabase): void {
  dbCache = db;
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    const tmpFile = `${DB_FILE}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
    fs.renameSync(tmpFile, DB_FILE);
  } catch (err) {
    console.warn('Database persisted in memory only (disk write skipped):', err);
  }
}

export function sanitizeRouter(r: MikrotikRouter): MikrotikRouter {
  const { password: _pw, ...rest } = r;
  return {
    ...rest,
    hasPassword: Boolean(r.password || r.hasPassword),
  };
}

export function sanitizeSubscriber(s: Subscriber): Subscriber {
  const { pinHash: _pin, ...rest } = s;
  return rest;
}

export function sanitizeStaff(st: StaffAccount): StaffAccount {
  const { passwordHash: _ph, ...rest } = st;
  return rest;
}

export function sanitizeLineman(lm: ResellerLinemanAccount): ResellerLinemanAccount {
  const { passwordHash: _ph, ...rest } = lm;
  return rest;
}

export function sanitizeHardwareSettings(cfg: HardwareIntegrationSettings): HardwareIntegrationSettings {
  const { pass: mPass, ...mikrotikRest } = cfg.mikrotik;
  const { community: oComm, ...oltRest } = cfg.olt;
  const { pass: dbPass, ...dbRest } = cfg.freeradiusDb;
  const { webhookSecret: wSec, smsApiKey: sKey, ...whRest } = cfg.webhookSms;
  return {
    mikrotik: {
      ...mikrotikRest,
      hasPass: Boolean(mPass || cfg.mikrotik.hasPass),
    },
    olt: {
      ...oltRest,
      hasCommunity: Boolean(oComm || cfg.olt.hasCommunity),
    },
    freeradiusDb: {
      ...dbRest,
      hasPass: Boolean(dbPass || cfg.freeradiusDb.hasPass),
    },
    webhookSms: {
      ...whRest,
      hasWebhookSecret: Boolean(wSec || cfg.webhookSms.hasWebhookSecret),
      hasSmsApiKey: Boolean(sKey || cfg.webhookSms.hasSmsApiKey),
    },
    security: { ...cfg.security },
  };
}

export function sanitizeTwoFactor(db: IspDatabase): TwoFactorStatus {
  return {
    enabled: Boolean(db.twoFactorEnabled && db.twoFactorSecret),
    issuer: db.ispProfile?.companyName || 'ALOBD Ltd',
    updatedAt: db.twoFactorUpdatedAt,
  };
}

export function sanitizeAlertBotConfig(cfg: AlertBotConfig): AlertBotConfig {
  const { telegramBotToken: tok, ...rest } = cfg;
  return {
    ...rest,
    hasTelegramBotToken: Boolean(tok || cfg.hasTelegramBotToken),
  };
}

export function createBackupSnapshot(db: IspDatabase, label = 'manual'): BackupSnapshotMeta {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true });
  }
  const safeLabel = label.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 24) || 'manual';
  const stamp = new Date().toISOString().replace(/[:.]/g, '-');
  const filename = `isp-backup-${safeLabel}-${stamp}.json`;
  const target = path.resolve(BACKUP_DIR, filename);
  if (!target.startsWith(BACKUP_DIR + path.sep)) {
    throw new Error('Invalid snapshot target path');
  }
  const payload = JSON.stringify(db, null, 2);
  fs.writeFileSync(target, payload, 'utf8');
  return {
    filename,
    sizeBytes: Buffer.byteLength(payload, 'utf8'),
    createdAt: new Date().toISOString(),
    subscriberCount: db.subscribers.length,
    transactionCount: db.transactions.length,
  };
}

export function listBackupSnapshots(): BackupSnapshotMeta[] {
  if (!fs.existsSync(BACKUP_DIR)) return [];
  const entries = fs.readdirSync(BACKUP_DIR).filter((f) => /^[a-zA-Z0-9._-]+\.json$/.test(f));
  return entries
    .map((filename) => {
      const fullPath = path.resolve(BACKUP_DIR, filename);
      if (!fullPath.startsWith(BACKUP_DIR + path.sep)) return null;
      const stat = fs.statSync(fullPath);
      let subscriberCount = 0;
      let transactionCount = 0;
      try {
        const parsed = JSON.parse(fs.readFileSync(fullPath, 'utf8')) as Partial<IspDatabase>;
        subscriberCount = parsed.subscribers?.length ?? 0;
        transactionCount = parsed.transactions?.length ?? 0;
      } catch {
        // ignore count parse error
      }
      return {
        filename,
        sizeBytes: stat.size,
        createdAt: stat.mtime.toISOString(),
        subscriberCount,
        transactionCount,
      } as BackupSnapshotMeta;
    })
    .filter((item): item is BackupSnapshotMeta => Boolean(item))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
}

export function readAndRestoreBackupSnapshot(filename: string): IspDatabase {
  if (!/^[a-zA-Z0-9._-]+\.json$/.test(filename)) {
    throw new Error('Invalid snapshot filename');
  }
  const target = path.resolve(BACKUP_DIR, filename);
  if (!target.startsWith(BACKUP_DIR + path.sep)) {
    throw new Error('Path traversal rejected');
  }
  if (!fs.existsSync(target)) {
    throw new Error('Snapshot file not found');
  }
  const parsed = JSON.parse(fs.readFileSync(target, 'utf8')) as Partial<IspDatabase>;
  const migrated = migrateDatabase(parsed);
  saveDatabase(migrated);
  return migrated;
}

export function restoreFromBackupPayload(rawPayload: Partial<IspDatabase>): IspDatabase {
  const migrated = migrateDatabase(rawPayload);
  saveDatabase(migrated);
  return migrated;
}


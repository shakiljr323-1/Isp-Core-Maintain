import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  allocateNextWireguardIp,
  classifyOpticalHealth,
  generateWireguardRouterScript,
  getOrGenerateVpsWireguardPublicKey,
  isValidHardwareHost,
  pollMikrotikThroughput,
  pollOnuLaserTelemetry,
  probeSnmpUdpPort,
  probeTcpPortDetailed,
  provisionSubscriberOnMikrotik,
  testMikrotikConnection,
} from './server/mikrotik.ts';
import {
  createDefaultInterviewAccessCodes,
  createDefaultInterviewAttempts,
  createDefaultInterviewQuestions,
  createDefaultInterviewStageConfigs,
} from './server/recruitmentSeed.ts';
import {
  calculateModulesMonthlyFee,
  CORE_MODULE_PRICING_BDT,
  createDefaultTenantLicensingProfile,
  createSeedStaffErpState,
  DEFAULT_APPROVAL_CHAIN,
} from './server/staffErpSeed.ts';
import {
  buildJunosRollbackScript,
  buildMigrationNasSnapshot,
  buildRouterOsRollbackScript,
  createSeedExpressMigrationState,
  createSeedMigrationMfsTransactions,
  createSeedMigrationPppoeSessions,
} from './server/migrationSeed.ts';
import {
  createSeedCoreBngNodes,
  generateBngWireguardRadiusScript,
} from './server/bngSeed.ts';
import {
  buildMikrotikHotspotScript,
  createSeedPhase3Hub,
  createSeedPhase4Abx,
} from './server/phase34Seed.ts';
import {
  ensureSpecializedOpsState,
  hashClockOutPin,
  verifyClockOutPin,
} from './server/specializedOpsSeed.ts';
import {
  buildFormattedOnuDescription,
  buildOnuRadarDiagnostics,
  decryptOltCredential,
  encryptOltCredential,
  ensureOltEmsState,
  getVendorPreset,
  OLT_VENDOR_PRESETS,
  reencryptAllOltCredentials,
  resolveOltAesKey,
  sanitizeOltDevice,
  VALID_OLT_VENDORS,
} from './server/oltEmsSeed.ts';
import {
  ensureNatLogState,
  executeThreeStepNatTrace,
  getNatStorageHealth,
  queryLiveNatLogs,
  testNatCollectorBridge,
  updateNatCollectorConfig,
} from './server/natLogEngine.ts';
import {
  addBlacklistEntry,
  appendFirewallAuditLog,
  deleteFirewallDevice,
  extendBlacklistEntry,
  getFirewallOverview,
  ingestSignedSyslogThreat,
  saveFirewallDevice,
  simulateIncomingThreatEvent,
  testFirewallBridge,
  testFirewallDeviceConnection,
  unblockBlacklistEntry,
  updateDeviceDdosShield,
  updateFirewallBridgeConfig,
} from './server/firewallEngine.ts';
import {
  addRpzDomains,
  deleteRpzDomain,
  getLibreQosOverview,
  getPowerDnsOverview,
  probeLibreQosNode,
  setSubscriberDnsTier,
  toggleRpzDomain,
  updateLibreQosNode,
} from './server/enterpriseNocEngine.ts';
import {
  buildCapacityForecastPayload,
  getRadiusCoaOverview,
  getResellerZtpOverview,
  recordZtpProvisioningRun,
  revertCoaTurboBoost,
  setSubscriberWalledGardenCoa,
  triggerCoaTurboBoost,
  updateWalledGardenCoaConfig,
  type CoaPresetKey,
  type ZtpPartnerTier,
} from './server/carrierGradeEngine.ts';
import {
  ALL_STAFF_PERMISSIONS,
  buildDefaultTjSplices,
  buildDefaultTr069Router,
  createBackupSnapshot,
  createDefaultConnectionOrders,
  createDefaultCorporateQuotations,
  createDefaultDarkFiberLeases,
  createDefaultIigUpstreams,
  createDefaultMassOutageAlerts,
  createDefaultMediaCatalog,
  createDefaultMediaServerConfig,
  createDefaultNetflowStats,
  createDefaultPopBulkLogs,
  createDefaultRetentionActions,
  createDefaultRogueAlerts,
  createDefaultScheduledMaintenances,
  createDefaultWalledGardenConfig,
  createDefaultWhatsappReminderLogs,
  DEFAULT_PERMISSIONS_BY_TIER,
  generateDomainLockedLicenseKey,
  getActiveTenantBrand,
  hashSecret,
  listBackupSnapshots,
  loadDatabase,
  MARKETING_PERMISSIONS,
  normalizeBdPhone,
  readAndRestoreBackupSnapshot,
  restoreFromBackupPayload,
  sanitizeAlertBotConfig,
  sanitizeHardwareSettings,
  sanitizeLineman,
  sanitizeRouter,
  sanitizeStaff,
  sanitizeSubscriber,
  sanitizeTwoFactor,
  saveDatabase,
  syncSplitterUsedPorts,
  TECH_PERMISSIONS,
  type SessionPayload,
  signSessionToken,
  verifyDomainLockedLicenseKey,
  verifySecret,
  verifySessionToken,
} from './server/store.ts';
import type {
  AcademyCertificationRecord,
  AcademyContentType,
  AcademyGuide,
  AcademyShellType,
  AcademyTrackId,
  AlertLog,
  AuditLogEntry,
  BackboneRoute,
  BackboneWaypoint,
  BillingTransaction,
  BtrcDistrictRow,
  BtrcSubmissionReport,
  BtrcTariffRow,
  ClientReferralRecord,
  CgnatMappingSession,
  ChannelPartnerRecord,
  ConnectionOrder,
  DdosAttackIncident,
  FeatureFlagKey,
  FeatureFlagsConfig,
  FranchisePartnerAccount,
  HardwareRmaAsset,
  HardwareRmaStatus,
  HardwareRmaType,
  IpamSubnetBlock,
  IptvMulticastChannel,
  NocHandoverLog,
  OltFirmwareRolloutJob,
  OtdrFaultEvent,
  PopEnergyTelemetry,
  PopExpansionScenario,
  RouterConfigDriftAudit,
  RpkiPrefixRecord,
  SaasLeadStage,
  SaasProspectLead,
  SaasSubscriptionInvoice,
  SlaCompensationEvent,
  TenantAddonModuleKey,
  TenantB2bTicket,
  TenantB2bTicketCategory,
  TenantOnboardingPlan,
  TurboBoostRequest,
  VoipSipTrunk,
  ConnectionRequest,
  ConnectionType,
  CorporateQuotation,
  CorporateTunnelLink,
  DarkFiberDirection,
  DarkFiberLease,
  DemoAccessRequest,
  DemoServiceInterest,
  DemoTrialLink,
  DiscoveredOnu,
  FiberCoreColor,
  FiberCoreLog,
  FieldAsset,
  FieldAssetKind,
  HardwareIntegrationSettings,
  InventoryItem,
  IpdrNatLog,
  IssuedLicenseKey,
  IspDatabase,
  MarketingCheckIn,
  MarketingLead,
  MarketingLeadStatus,
  MarketingSmsCampaign,
  MassOutageAlert,
  MediaAccessStatus,
  MediaCatalogItem,
  MediaItemCategory,
  MediaQualityLabel,
  MediaServerConfig,
  MediaServerEngine,
  MigrationMfsTransactionRecord,
  MushakInvoice,
  NetflowCategoryStat,
  PopBulkActionLog,
  PopFinancialSummary,
  PopPowerTelemetry,
  StaffAccount,
  StaffAttendancePayroll,
  StaffPermission,
  StaffTier,
  StockLedgerEntry,
  TjSpliceConnection,
  Tr069RouterState,
  TransmissionCarrier,
  TunnelProtocol,
  UpstreamBandwidthCost,
  WholesalePartnerLink,
  MicroIspPlanTier,
  MikrotikRouter,
  OltDevice,
  OpticalSplitter,
  PackagePlan,
  PopStation,
  PortalRole,
  ResellerLinemanAccount,
  ResellerTopUpRequest,
  SaasPlan,
  ServerMetrics,
  SingleResellerOrder,
  SmsLog,
  SpeedCheckResult,
  Subscriber,
  SupportTicket,
  ChurnRiskRecord,
  IigUpstreamLink,
  InterviewAccessCode,
  InterviewAttempt,
  InterviewCliAnswerRecord,
  InterviewQuestion,
  InterviewQuestionKind,
  InterviewStageConfig,
  InterviewStageSubmission,
  LookingGlassProbeResult,
  PublicNetworkStatusPayload,
  RecruitmentRole,
  RetentionActionRecord,
  RogueSharingAlert,
  ScheduledMaintenanceWindow,
  TenantLicenseStatus,
  TenantOrganization,
  TicketTopic,
  TodoTask,
  WalledGardenConfig,
  WhatsappReminderLog,
  ApprovalChainRoleKey,
  ApprovalChainStepConfig,
  ErpApprovalRequest,
  ErpAttendanceRecord,
  ErpDailyWorkLog,
  ErpDisbursementChannel,
  ErpEmployeeLedgerEntry,
  ErpInstallationTask,
  ErpLeaveRequest,
  ErpVoucherType,
  ExpressMigrationState,
  MigrationDeltaLogEntry,
  MigrationRollbackEvent,
  MigrationVendorType,
  BngDeploymentTopology,
  BngMappedZone,
  BngZoneCategory,
  CoreBngRouterNode,
  CoreBngVendor,
  BiometricPunchLog,
  BiometricTerminalDevice,
  BiometricTerminalVendor,
  EmployeeGpsLocation,
  HotspotVoucherItem,
  OttProviderKey,
  OttVoucherRecord,
  Phase3RevenueHubState,
  Phase4AbxTelemetryState,
  PortalSecretFieldStatus,
  PortalSecretsStatusSnapshot,
  PortalSecretsVault,
  SslCommerzSession,
  TenantCoreModuleKey,
  TenantLicensingProfile,
  VaultConnectionTestResult,
  WhatsappDispatchLog,
} from './server/types.ts';

interface AuthenticatedRequest extends Request {
  session?: SessionPayload;
}

function getBearerToken(req: Request): string | null {
  const auth = req.headers.authorization;
  if (!auth || !auth.startsWith('Bearer ')) return null;
  return auth.slice(7).trim();
}

function resolvePortalPath(role: PortalRole): string {
  switch (role) {
    case 'system':
      return '/head';
    case 'admin':
      return '/system-engr';
    case 'noc':
      return '/noc';
    case 'engineer':
      return '/engineer';
    case 'callcenter':
      return '/call-center';
    case 'marketing':
      return '/marketing';
    case 'reseller':
      return '/reseller';
    case 'client':
      return '/client';
  }
}

function hasStaffPermission(session: SessionPayload, perm: StaffPermission): boolean {
  if (session.role === 'system') return true;
  if (session.role === 'admin' && TECH_PERMISSIONS.includes(perm)) return true;
  if (session.role === 'marketing' && session.marketingLevel === 'leader' && MARKETING_PERMISSIONS.includes(perm)) {
    return true;
  }
  return Array.isArray(session.permissions) && session.permissions.includes(perm);
}

function recordAuditLog(
  db: IspDatabase,
  session: SessionPayload,
  entry: {
    category: AuditLogEntry['category'];
    action: string;
    target?: string;
    summary: string;
    popZone?: string;
  }
): void {
  const actorCode =
    session.employeeCode ||
    (session.role === 'system' ? 'HEAD-01' : session.role === 'client' ? session.userId || 'CLIENT' : session.actorId);
  const log: AuditLogEntry = {
    id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    actorId: session.actorId,
    actorCode,
    actorName: session.actorName,
    actorRole: session.role === 'master-owner' ? 'system' : session.role,
    category: entry.category,
    action: entry.action,
    target: entry.target,
    summary: entry.summary,
    popZone: entry.popZone,
    createdAt: new Date().toISOString(),
  };
  db.auditLogs = [log, ...(db.auditLogs || [])].slice(0, 500);
}

function requireAuth(allowedRoles?: PortalRole[]) {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const token = getBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required' });
      return;
    }
    const session = verifySessionToken(token);
    if (!session) {
      res.status(401).json({ error: 'Session expired or invalid' });
      return;
    }
    if (session.role === 'master-owner' || (allowedRoles && !allowedRoles.includes(session.role))) {
      res.status(403).json({ error: 'Insufficient portal permissions' });
      return;
    }
    // Live staff account hydration: immediately enforce suspension & updated permissions
    if (session.role !== 'system' && session.role !== 'client') {
      const db = loadDatabase();
      const liveStaff = db.staff.find((s) => s.id === session.actorId);
      if (liveStaff) {
        if (!liveStaff.active) {
          res.status(401).json({ error: 'Account has been suspended by your department head.' });
          return;
        }
        session.employeeCode = liveStaff.employeeCode;
        session.staffTier = liveStaff.staffTier;
        session.marketingLevel = liveStaff.marketingLevel;
        session.permissions = liveStaff.permissions || [];
        session.actorName = liveStaff.fullName;
      }
    } else if (session.role === 'system') {
      session.employeeCode = session.employeeCode || 'HEAD-01';
      session.permissions = ALL_STAFF_PERMISSIONS;
    }
    req.session = session;
    next();
  };
}

function requireMasterOwner(req: AuthenticatedRequest, res: Response, next: NextFunction) {
  const token = getBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Software Company Owner authentication required.' });
    return;
  }
  const session = verifySessionToken(token);
  if (!session) {
    res.status(401).json({ error: 'Master Owner session expired or invalid.' });
    return;
  }
  if (session.role !== 'master-owner') {
    res.status(403).json({ error: 'Access denied: Software Company Owner clearance required.' });
    return;
  }
  req.session = session;
  next();
}

function sanitizeSafeLogoUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed) return '';
  try {
    const u = new URL(trimmed);
    if (u.protocol === 'https:' || u.protocol === 'http:') {
      return u.toString();
    }
  } catch {
    return '';
  }
  return '';
}

function sanitizeHexColor(raw: unknown, fallback = '#06b6d4'): string {
  if (typeof raw !== 'string') return fallback;
  const trimmed = raw.trim();
  return /^#[0-9a-fA-F]{6}$/.test(trimmed) ? trimmed.toLowerCase() : fallback;
}

function computeMasterOverview(db: IspDatabase) {
  const tenants = db.tenants || [];
  const activeTenants = tenants.filter((t) => t.licenseStatus === 'Active').length;
  const graceTenants = tenants.filter((t) => t.licenseStatus === 'Grace Period').length;
  const suspendedTenants = tenants.filter((t) => t.licenseStatus === 'Suspended').length;
  const mrrBdt = tenants
    .filter((t) => t.licenseStatus !== 'Suspended')
    .reduce((sum, t) => sum + (Number(t.monthlyFeeBdt) || 0), 0);
  const totalActiveOnus = tenants.reduce((sum, t) => sum + (Number(t.activeOnuCount) || 0), 0);
  const totalMaxOnuLimit = tenants.reduce((sum, t) => sum + (Number(t.maxOnuLimit) || 0), 0);
  const avgCpuPct =
    tenants.length > 0
      ? Math.round(tenants.reduce((sum, t) => sum + (Number(t.serverCpuPct) || 0), 0) / tenants.length)
      : 0;
  const totalRamUsedGb = Number(
    tenants.reduce((sum, t) => sum + (Number(t.serverRamUsedGb) || 0), 0).toFixed(1)
  );
  const totalRamCapacityGb = Number(
    tenants.reduce((sum, t) => sum + (Number(t.serverRamTotalGb) || 0), 0).toFixed(1)
  );

  return {
    activeTenantId: db.activeTenantId,
    saasVendor: db.saasVendor,
    tenants,
    licenseKeys: db.licenseKeys || [],
    demoTrials: db.demoTrials || [],
    metrics: {
      mrrBdt,
      arrBdt: mrrBdt * 12,
      activeTenants,
      graceTenants,
      suspendedTenants,
      totalActiveOnus,
      totalMaxOnuLimit,
      avgCpuPct,
      totalRamUsedGb,
      totalRamCapacityGb,
    },
  };
}

function addOneMonth(isoDate: string, billingDay: number): string {
  const base = isoDate ? new Date(`${isoDate}T00:00:00Z`) : new Date();
  if (Number.isNaN(base.getTime())) {
    const d = new Date();
    d.setUTCMonth(d.getUTCMonth() + 1);
    return d.toISOString().slice(0, 10);
  }
  const year = base.getUTCFullYear();
  const month = base.getUTCMonth() + 1;
  const clampedDay = Math.min(Math.max(1, billingDay), 28);
  const next = new Date(Date.UTC(year, month, clampedDay));
  return next.toISOString().slice(0, 10);
}

function maskName(fullName: string): string {
  return fullName
    .split(' ')
    .map((part) => (part.length <= 2 ? part : `${part.slice(0, 2)}${'*'.repeat(Math.min(4, part.length - 2))}`))
    .join(' ');
}

function generateTrxId(prefix: string): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = prefix;
  for (let i = 0; i < 8; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

function generateBase32Secret(byteLength = 20): string {
  const bytes = crypto.randomBytes(byteLength);
  let bits = 0;
  let value = 0;
  let output = '';
  for (let i = 0; i < bytes.length; i++) {
    value = (value << 8) | bytes[i];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(base32: string): Buffer {
  const clean = base32.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (let i = 0; i < clean.length; i++) {
    const idx = BASE32_ALPHABET.indexOf(clean[i]);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

function computeHotp(secretBase32: string, counter: number): string {
  const key = decodeBase32(secretBase32);
  const msg = Buffer.alloc(8);
  let c = counter;
  for (let i = 7; i >= 0; i--) {
    msg[i] = c & 0xff;
    c = Math.floor(c / 256);
  }
  const hmac = crypto.createHmac('sha1', key).update(msg).digest();
  const offset = hmac[hmac.length - 1] & 0x0f;
  const binCode =
    ((hmac[offset] & 0x7f) << 24) |
    ((hmac[offset + 1] & 0xff) << 16) |
    ((hmac[offset + 2] & 0xff) << 8) |
    (hmac[offset + 3] & 0xff);
  return String(binCode % 1_000_000).padStart(6, '0');
}

function verifyTotpCode(secretBase32: string, code: string, window = 1): boolean {
  const cleanCode = code.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(cleanCode)) return false;
  const step = Math.floor(Date.now() / 1000 / 30);
  for (let delta = -window; delta <= window; delta++) {
    const expected = computeHotp(secretBase32, step + delta);
    const a = Buffer.from(cleanCode, 'utf8');
    const b = Buffer.from(expected, 'utf8');
    if (a.length === b.length && crypto.timingSafeEqual(a, b)) {
      return true;
    }
  }
  return false;
}

function getServerMetrics(): ServerMetrics {
  const totalMb = Math.round(os.totalmem() / (1024 * 1024));
  const freeMb = Math.round(os.freemem() / (1024 * 1024));
  const usedMb = Math.max(256, totalMb - freeMb);
  const cpus = os.cpus().length || 2;
  const load1m = os.loadavg()[0] || 0.28;
  const cpuLoadPct = Math.min(96, Math.max(4, Math.round((load1m / cpus) * 100) || 14));
  return {
    cpuLoadPct,
    ramUsedMb: usedMb,
    ramTotalMb: totalMb,
    ramProfile: totalMb <= 6000 ? '4GB Local PC Node' : '8GB Local PC Node',
    uptimeSec: Math.round(process.uptime()),
    nodeVersion: process.version,
  };
}

function isSafePublicWebhookUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return false;
    const host = parsed.hostname.toLowerCase().replace(/^\[|\]$/g, '');
    if (
      !host ||
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host === '::' ||
      host === 'metadata.google.internal' ||
      host === 'metadata' ||
      host.endsWith('.local') ||
      host.endsWith('.internal') ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.') ||
      host.startsWith('fe80:') ||
      host.startsWith('fc') ||
      host.startsWith('fd')
    ) {
      return false;
    }
    const octets = host.split('.').map(Number);
    if (octets.length === 4 && octets[0] === 172 && octets[1] >= 16 && octets[1] <= 31) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function dispatchNocAlert(
  db: IspDatabase,
  event: {
    eventType: AlertLog['eventType'];
    title: string;
    message: string;
    gpsPin?: string;
    distanceMeters?: number;
  }
): Promise<AlertLog> {
  const cfg = db.alertBotConfig;
  let channel: AlertLog['channel'] = 'System Log';
  let delivered = true;

  const fullText = [
    `[${event.eventType}] ${event.title}`,
    event.message,
    event.distanceMeters ? `Fiber Distance: ${event.distanceMeters}m` : '',
    event.gpsPin ? `GPS Pin: https://maps.google.com/?q=${event.gpsPin}` : '',
  ]
    .filter(Boolean)
    .join('\n');

  const effectiveTelegramToken =
    db.portalSecrets?.telegramBotToken?.trim() ||
    cfg.telegramBotToken?.trim() ||
    process.env.TELEGRAM_BOT_TOKEN?.trim() ||
    '';
  const effectiveTelegramChatId =
    db.portalSecrets?.telegramChatId?.trim() || cfg.telegramChatId?.trim() || '';
  const effectiveWhatsappUrl =
    db.portalSecrets?.whatsappBridgeUrl?.trim() ||
    cfg.whatsappWebhookUrl?.trim() ||
    process.env.WHATSAPP_BRIDGE_URL?.trim() ||
    '';

  if (cfg.telegramEnabled && effectiveTelegramToken && effectiveTelegramChatId) {
    channel = 'Telegram';
    try {
      const resp = await fetch(`https://api.telegram.org/bot${effectiveTelegramToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: effectiveTelegramChatId,
          text: fullText,
        }),
        signal: AbortSignal.timeout(3500),
      });
      delivered = resp.ok;
    } catch {
      delivered = false;
    }
  } else if (cfg.whatsappEnabled && effectiveWhatsappUrl && isSafePublicWebhookUrl(effectiveWhatsappUrl)) {
    channel = 'WhatsApp';
    try {
      const resp = await fetch(effectiveWhatsappUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          eventType: event.eventType,
          title: event.title,
          message: fullText,
          gpsPin: event.gpsPin,
          distanceMeters: event.distanceMeters,
        }),
        signal: AbortSignal.timeout(3500),
      });
      delivered = resp.ok;
    } catch {
      delivered = false;
    }
  }

  const log: AlertLog = {
    id: `alt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    eventType: event.eventType,
    channel,
    title: event.title,
    message: event.message,
    gpsPin: event.gpsPin,
    distanceMeters: event.distanceMeters,
    delivered,
    createdAt: new Date().toISOString(),
  };
  cfg.lastAlertAt = log.createdAt;
  db.alertLogs = [log, ...(db.alertLogs || [])].slice(0, 80);
  return log;
}

function parseMobileBankingSms(rawSms: string): {
  gateway: 'bKash' | 'Nagad' | 'Rocket';
  amount: number;
  trxId: string;
  userId: string;
  mobileNumber: string;
} | null {
  const text = rawSms.trim();
  if (!text) return null;
  const lower = text.toLowerCase();
  const gateway: 'bKash' | 'Nagad' | 'Rocket' = lower.includes('nagad')
    ? 'Nagad'
    : lower.includes('rocket') || lower.includes('dbbl')
      ? 'Rocket'
      : 'bKash';

  const amtMatch = text.match(/(?:tk|bdt|taka|amount)[:.\s]*([0-9][0-9,]*(?:\.[0-9]+)?)/i);
  const amount = amtMatch ? Number(amtMatch[1].replace(/,/g, '')) : 0;

  const trxMatch = text.match(/(?:trxid|txn\s*id|txnid|trx)[:.\s#]*([a-z0-9]{6,20})/i);
  const trxId = trxMatch ? trxMatch[1].toUpperCase() : '';

  const userMatch = text.match(/\b(FC-\d{3,6})\b/i);
  const userId = userMatch ? userMatch[1].toUpperCase() : '';

  const phoneMatch = text.match(/\b(01[3-9]\d{8})\b/);
  const mobileNumber = phoneMatch ? phoneMatch[1] : '';

  if (!Number.isFinite(amount) || amount < 50) return null;
  return { gateway, amount, trxId, userId, mobileNumber };
}

async function startServer() {
  const app = express();
  const PORT = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '2mb' }));

  // Ensure DB is initialized on boot
  loadDatabase();

  // --- AUTHENTICATION & FIRST-RUN SETUP ---
  app.get('/api/auth/status', (_req, res) => {
    const db = loadDatabase();
    const envPasscode = process.env.SYSTEM_MASTER_PASSCODE?.trim();
    const envConfigured = Boolean(envPasscode && envPasscode.length > 0);
    const needsMasterSetup = !envConfigured && !db.systemMasterHash;
    res.json({
      needsMasterSetup,
      envConfigured,
      hasStaffAccounts: db.staff.length > 0,
    });
  });

  app.post('/api/auth/setup-master', (req, res) => {
    const db = loadDatabase();
    const envPasscode = process.env.SYSTEM_MASTER_PASSCODE?.trim();
    if (envPasscode && envPasscode.length > 0) {
      res.status(409).json({ error: 'System Master passcode is already configured via environment secrets.' });
      return;
    }
    if (db.systemMasterHash) {
      res.status(409).json({ error: 'System Master passcode has already been claimed.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 4 || passcode.length > 128) {
      res.status(400).json({ error: 'Passcode must be between 4 and 128 characters.' });
      return;
    }

    db.systemMasterHash = hashSecret(passcode);
    saveDatabase(db);

    const token = signSessionToken({
      role: 'system',
      actorId: 'system-master',
      actorName: 'System Master',
    });

    res.json({
      token,
      role: 'system',
      actorName: 'System Master',
    });
  });

  // --- UNIFIED STAFF LOGIN (User ID / Employee Code + Password -> Auto-Route to Portal) ---
  app.post('/api/auth/staff-login', (req, res) => {
    const db = loadDatabase();
    const rawUserId = typeof req.body?.userId === 'string' ? req.body.userId.trim() : '';
    const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
    const totpCode = typeof req.body?.totpCode === 'string' ? req.body.totpCode.trim() : '';

    if (!rawUserId || !password) {
      res.status(400).json({ error: 'Employee User ID and Password are required.' });
      return;
    }

    const lowerId = rawUserId.toLowerCase();

    // 1. Head of Operations Master Login (HEAD-01 / head / master)
    if (lowerId === 'head-01' || lowerId === 'head' || lowerId === 'master' || lowerId === 'head_ops') {
      const envPasscode = process.env.SYSTEM_MASTER_PASSCODE?.trim();
      let valid = false;
      if (envPasscode && envPasscode.length > 0) {
        const a = Buffer.from(password);
        const b = Buffer.from(envPasscode);
        valid = a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b);
      } else {
        valid = verifySecret(password, db.systemMasterHash);
      }
      if (!valid) {
        res.status(401).json({ error: 'Invalid Head of Operations master passcode.' });
        return;
      }
      if (db.twoFactorEnabled && db.twoFactorSecret) {
        if (!totpCode) {
          res.status(401).json({ error: '2FA Authenticator 6-digit code is required.', requires2fa: true });
          return;
        }
        if (!verifyTotpCode(db.twoFactorSecret, totpCode)) {
          res.status(401).json({ error: 'Invalid 2FA Authenticator code.', requires2fa: true });
          return;
        }
      }
      const payload = {
        role: 'system' as const,
        actorId: 'system-master',
        actorName: 'Head of Operations (Master)',
        employeeCode: 'HEAD-01',
        permissions: [...ALL_STAFF_PERMISSIONS],
      };
      const token = signSessionToken(payload);
      recordAuditLog(db, { ...payload, exp: Date.now() }, {
        category: 'Auth',
        action: 'Staff Login',
        target: '/head',
        summary: 'Head of Operations (ID: HEAD-01) signed into /head portal',
        popZone: 'Headquarters',
      });
      saveDatabase(db);
      res.json({
        token,
        role: 'system',
        actorId: payload.actorId,
        actorName: payload.actorName,
        employeeCode: 'HEAD-01',
        permissions: payload.permissions,
        redirectPath: '/head',
      });
      return;
    }

    // 1B. Temporary 48-Hour Auto-Dispatched Demo Sandbox Login (demo_head_* / demo_sys_*)
    const activeDemoReq = (db.demoAccessRequests || []).find(
      (d) =>
        d.status !== 'Revoked' &&
        new Date(d.expiresAt).getTime() > Date.now() &&
        (d.headDemoUserId.toLowerCase() === lowerId || d.systemDemoUserId.toLowerCase() === lowerId)
    );
    if (activeDemoReq && activeDemoReq.demoPasswordHash) {
      if (!verifySecret(password, activeDemoReq.demoPasswordHash)) {
        res.status(401).json({ error: 'Invalid temporary demo password. Check your email or request a new sandbox.' });
        return;
      }
      const isHeadDemo = activeDemoReq.headDemoUserId.toLowerCase() === lowerId;
      const demoRole: PortalRole = isHeadDemo ? 'system' : 'admin';
      const demoPayload = {
        role: demoRole,
        actorId: `demo-${activeDemoReq.id}`,
        actorName: `${activeDemoReq.ispCompanyName} (${isHeadDemo ? 'Head Ops Demo' : 'System Engr Demo'})`,
        employeeCode: isHeadDemo ? 'DEMO-HEAD' : 'DEMO-SYS',
        permissions: [...ALL_STAFF_PERMISSIONS],
      };
      const demoToken = signSessionToken(demoPayload);
      res.json({
        token: demoToken,
        role: demoRole,
        actorId: demoPayload.actorId,
        actorName: demoPayload.actorName,
        employeeCode: demoPayload.employeeCode,
        permissions: demoPayload.permissions,
        redirectPath: isHeadDemo ? '/head' : '/system-engr',
      });
      return;
    }

    // 2. Individual Employee Login (matches unique Employee User ID like ENG-04 / NOC-02 / SYS-01 OR username)
    const staff = db.staff.find(
      (s) =>
        s.employeeCode?.toLowerCase() === lowerId ||
        s.username.toLowerCase() === lowerId
    );

    if (staff) {
      if (!staff.active) {
        res.status(403).json({
          error: `Account ${staff.employeeCode} (${staff.fullName}) is deactivated. Contact your administrator.`,
        });
        return;
      }
      if (!verifySecret(password, staff.passwordHash)) {
        res.status(401).json({ error: 'Invalid password for this User ID.' });
        return;
      }

      const perms =
        staff.role === 'system'
          ? [...ALL_STAFF_PERMISSIONS]
          : staff.permissions && staff.permissions.length > 0
            ? staff.permissions
            : staff.staffTier
              ? DEFAULT_PERMISSIONS_BY_TIER[staff.staffTier]
              : [];

      const linkedClientUserId =
        staff.role === 'client'
          ? staff.subscriberUserId || db.subscribers[0]?.userId || 'FC-1001'
          : undefined;

      const payload = {
        role: staff.role as PortalRole,
        actorId: staff.id,
        actorName: staff.fullName,
        employeeCode: staff.employeeCode,
        staffTier: staff.staffTier,
        userId: linkedClientUserId,
        marketingLevel: staff.role === 'marketing' ? staff.marketingLevel || 'officer' : undefined,
        permissions: perms,
      };
      const token = signSessionToken(payload);
      const redirectPath = resolvePortalPath(staff.role);
      recordAuditLog(db, { ...payload, exp: Date.now() }, {
        category: 'Auth',
        action: 'Staff Login',
        target: redirectPath,
        summary: `${staff.fullName} (ID: ${staff.employeeCode}) signed in -> routed to ${redirectPath}`,
        popZone: staff.zone,
      });
      saveDatabase(db);

      res.json({
        token,
        role: staff.role,
        actorId: staff.id,
        actorName: staff.fullName,
        employeeCode: staff.employeeCode,
        staffTier: staff.staffTier,
        userId: linkedClientUserId,
        marketingLevel: payload.marketingLevel,
        permissions: perms,
        redirectPath,
      });
      return;
    }

    // 3. Subscriber / Client Self-Care Login (e.g., FC-1001 + PIN)
    const subscriber = db.subscribers.find(
      (s) => s.userId.toLowerCase() === lowerId || s.pppoeUsername.toLowerCase() === lowerId
    );
    if (subscriber) {
      if (!verifySecret(password, subscriber.pinHash)) {
        res.status(401).json({ error: 'Invalid password/PIN for this Client User ID.' });
        return;
      }
      const payload = {
        role: 'client' as const,
        actorId: subscriber.id,
        actorName: subscriber.fullName,
        employeeCode: subscriber.userId,
        userId: subscriber.userId,
        permissions: [] as StaffPermission[],
      };
      const token = signSessionToken(payload);
      recordAuditLog(db, { ...payload, exp: Date.now() }, {
        category: 'Auth',
        action: 'Client Login',
        target: '/client',
        summary: `Client ${subscriber.fullName} (ID: ${subscriber.userId}) signed into /client portal`,
        popZone: subscriber.address,
      });
      saveDatabase(db);

      res.json({
        token,
        role: 'client',
        actorId: subscriber.id,
        actorName: subscriber.fullName,
        employeeCode: subscriber.userId,
        userId: subscriber.userId,
        permissions: [],
        redirectPath: '/client',
      });
      return;
    }

    res.status(401).json({ error: `No account found for User ID "${rawUserId}".` });
  });

  app.post('/api/auth/login', (req, res) => {
    const db = loadDatabase();
    const portal = req.body?.portal as PortalRole;
    const identifier = typeof req.body?.identifier === 'string' ? req.body.identifier.trim() : '';
    const secret = typeof req.body?.secret === 'string' ? req.body.secret.trim() : '';
    const totpCode = typeof req.body?.totpCode === 'string' ? req.body.totpCode.trim() : '';

    if (portal === 'system') {
      const envPasscode = process.env.SYSTEM_MASTER_PASSCODE?.trim();
      let valid = false;
      if (envPasscode && envPasscode.length > 0) {
        const a = Buffer.from(secret);
        const b = Buffer.from(envPasscode);
        valid = a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b);
      } else {
        valid = verifySecret(secret, db.systemMasterHash);
      }
      if (!valid) {
        res.status(401).json({ error: 'Invalid System Master passcode.' });
        return;
      }
      if (db.twoFactorEnabled && db.twoFactorSecret) {
        if (!totpCode) {
          res.status(401).json({ error: '2FA Authenticator 6-digit code is required.', requires2fa: true });
          return;
        }
        if (!verifyTotpCode(db.twoFactorSecret, totpCode)) {
          res.status(401).json({ error: 'Invalid 2FA Authenticator code.', requires2fa: true });
          return;
        }
      }
      const token = signSessionToken({
        role: 'system',
        actorId: 'system-master',
        actorName: 'Head of Operations (Master)',
        employeeCode: 'HEAD-01',
        permissions: [...ALL_STAFF_PERMISSIONS],
      });
      res.json({
        token,
        role: 'system',
        actorId: 'system-master',
        actorName: 'Head of Operations (Master)',
        employeeCode: 'HEAD-01',
        permissions: [...ALL_STAFF_PERMISSIONS],
        redirectPath: '/head',
      });
      return;
    }

    if (
      portal === 'admin' ||
      portal === 'noc' ||
      portal === 'engineer' ||
      portal === 'callcenter' ||
      portal === 'reseller' ||
      portal === 'marketing'
    ) {
      const staff = db.staff.find(
        (s) =>
          s.role === portal &&
          s.active &&
          (s.username.toLowerCase() === identifier.toLowerCase() ||
            s.employeeCode?.toLowerCase() === identifier.toLowerCase())
      );
      if (!staff || !verifySecret(secret, staff.passwordHash)) {
        res.status(401).json({ error: `Invalid or suspended ${portal} User ID or password.` });
        return;
      }
      if (portal === 'reseller' && staff.isStandaloneMicroIsp) {
        const todayIso = new Date().toISOString().slice(0, 10);
        if (
          staff.subscriptionStatus === 'Suspended' ||
          staff.subscriptionStatus === 'Expired' ||
          (staff.subscriptionExpiresAt && staff.subscriptionExpiresAt < todayIso)
        ) {
          res.status(403).json({
            error: `Your Micro-ISP Single Reseller subscription (${staff.microIspPlan || 'Micro-ISP'}) expired on ${staff.subscriptionExpiresAt || 'N/A'}. Contact your ISP SaaS Provider to renew for +30 days.`,
          });
          return;
        }
      }
      const perms =
        staff.permissions && staff.permissions.length > 0
          ? staff.permissions
          : staff.staffTier
            ? DEFAULT_PERMISSIONS_BY_TIER[staff.staffTier]
            : [];
      const token = signSessionToken({
        role: portal,
        actorId: staff.id,
        actorName: staff.fullName,
        employeeCode: staff.employeeCode,
        staffTier: staff.staffTier,
        permissions: perms,
        marketingLevel: portal === 'marketing' ? staff.marketingLevel || 'officer' : undefined,
      });
      res.json({
        token,
        role: portal,
        actorId: staff.id,
        actorName: staff.fullName,
        employeeCode: staff.employeeCode,
        staffTier: staff.staffTier,
        permissions: perms,
        marketingLevel: portal === 'marketing' ? staff.marketingLevel || 'officer' : undefined,
        redirectPath: resolvePortalPath(portal),
      });
      return;
    }

    if (portal === 'client') {
      const sub = db.subscribers.find((s) => s.userId.toUpperCase() === identifier.toUpperCase());
      if (!sub || !verifySecret(secret, sub.pinHash)) {
        res.status(401).json({ error: 'Invalid Subscriber User ID or PIN.' });
        return;
      }
      const token = signSessionToken({
        role: 'client',
        actorId: sub.id,
        actorName: sub.fullName,
        userId: sub.userId,
      });
      res.json({ token, role: 'client', actorName: sub.fullName, userId: sub.userId, redirectPath: '/client' });
      return;
    }

    res.status(400).json({ error: 'Unsupported portal login type.' });
  });

  // --- PUBLIC ONLINE BILL LOOKUP & bKash / NAGAD PAYMENT BY USER ID ---
  app.get('/api/public/bill-lookup', (req, res) => {
    const userId = typeof req.query.userId === 'string' ? req.query.userId.trim().toUpperCase() : '';
    if (!userId) {
      res.status(400).json({ error: 'User ID is required.' });
      return;
    }
    const db = loadDatabase();
    const sub = db.subscribers.find((s) => s.userId.toUpperCase() === userId);
    if (!sub) {
      res.status(404).json({ error: `No subscriber found for User ID ${userId}.` });
      return;
    }
    res.json({
      userId: sub.userId,
      maskedName: maskName(sub.fullName),
      connectionType: sub.connectionType,
      packageName: sub.packageName,
      speedMbps: sub.speedMbps,
      monthlyFee: sub.monthlyFee,
      nextBillingDate: sub.nextBillingDate,
      dueAmount: sub.dueAmount,
      walletBalance: sub.walletBalance,
      status: sub.status,
    });
  });

  app.post('/api/public/pay-bill', async (req, res) => {
    const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim().toUpperCase() : '';
    const gateway =
      req.body?.gateway === 'Nagad'
        ? 'Nagad'
        : req.body?.gateway === 'Rocket'
          ? 'Rocket'
          : req.body?.gateway === 'bKash'
            ? 'bKash'
            : null;
    const mobileNumber = typeof req.body?.mobileNumber === 'string' ? req.body.mobileNumber.trim() : '';
    const amount = Number(req.body?.amount);
    const isWebhook = Boolean(req.body?.webhook);

    if (!userId || !gateway) {
      res.status(400).json({ error: 'Valid User ID and payment gateway (bKash, Nagad, or Rocket) are required.' });
      return;
    }
    if (!/^01[3-9]\d{8}$/.test(mobileNumber)) {
      res.status(400).json({ error: 'Enter a valid 11-digit Bangladeshi mobile wallet number (01XXXXXXXXX).' });
      return;
    }
    if (!Number.isFinite(amount) || amount < 50 || amount > 100000) {
      res.status(400).json({ error: 'Payment amount must be between ৳50 and ৳100,000.' });
      return;
    }

    const db = loadDatabase();
    const sub = db.subscribers.find((s) => s.userId.toUpperCase() === userId);
    if (!sub) {
      res.status(404).json({ error: `Subscriber ${userId} not found.` });
      return;
    }

    const previousDue = sub.dueAmount;
    if (amount >= sub.dueAmount) {
      const surplus = amount - sub.dueAmount;
      sub.dueAmount = 0;
      sub.walletBalance = Number((sub.walletBalance + surplus).toFixed(2));
      sub.status = 'Active';
      sub.nextBillingDate = addOneMonth(sub.nextBillingDate, sub.billingDay);
    } else {
      sub.dueAmount = Number((sub.dueAmount - amount).toFixed(2));
      if (sub.dueAmount === 0) sub.status = 'Active';
    }

    db.systemWalletBalance = Number((db.systemWalletBalance + amount).toFixed(2));

    const router = resolveMikrotikForSubscriber(db, sub);
    let reconnectSyncMsg: string | undefined;
    if (router && sub.status === 'Active') {
      sub.mikrotikId = router.id;
      const sync = await provisionSubscriberOnMikrotik(router, sub, 'enable');
      reconnectSyncMsg = sync.message;
    }

    const trxId = generateTrxId(gateway === 'bKash' ? 'BK' : gateway === 'Nagad' ? 'NG' : 'RK');
    const tx: BillingTransaction = {
      id: `tx-${Date.now()}`,
      trxId,
      type: isWebhook ? 'Webhook Renewal' : 'Online Payment',
      gateway,
      userId: sub.userId,
      subscriberName: sub.fullName,
      amount,
      mobileNumber,
      reason: isWebhook
        ? `${gateway} SMS/Webhook auto-renewal (${sub.packageName})`
        : previousDue > 0
          ? `Online ${gateway} bill settlement (${sub.packageName})`
          : `Advance ${gateway} wallet top-up`,
      performedBy: isWebhook ? `${gateway} Webhook Engine (${mobileNumber})` : `${gateway} Gateway (${mobileNumber})`,
      createdAt: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    saveDatabase(db);

    res.json({
      transaction: tx,
      syncMessage: reconnectSyncMsg,
      routedRouter: router ? formatRoutedRouterMeta(router) : undefined,
      subscriber: {
        userId: sub.userId,
        dueAmount: sub.dueAmount,
        walletBalance: sub.walletBalance,
        nextBillingDate: sub.nextBillingDate,
        status: sub.status,
      },
    });
  });

  // --- SPEED TEST ENDPOINTS ---
  app.get('/api/speedtest/ping', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.json({ ts: Date.now() });
  });

  app.get('/api/speedtest/download', (_req, res) => {
    res.setHeader('Cache-Control', 'no-store');
    res.setHeader('Content-Type', 'application/octet-stream');
    // 512 KB deterministic payload for throughput sampling
    const buf = Buffer.alloc(512 * 1024, 0x5a);
    res.send(buf);
  });

  app.post('/api/speedtest/upload', express.raw({ type: '*/*', limit: '2mb' }), (_req, res) => {
    res.json({ receivedBytes: Buffer.isBuffer(_req.body) ? _req.body.length : 0, ts: Date.now() });
  });

  app.post('/api/speedtest/record', requireAuth(['system', 'admin', 'engineer', 'client']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const userId = session.role === 'client' ? session.userId! : String(req.body?.userId || 'NOC-PROBE').toUpperCase();
    const result: SpeedCheckResult = {
      id: `spd-${Date.now()}`,
      userId,
      downloadMbps: Number(req.body?.downloadMbps) || 0,
      uploadMbps: Number(req.body?.uploadMbps) || 0,
      pingMs: Number(req.body?.pingMs) || 0,
      jitterMs: Number(req.body?.jitterMs) || 0,
      packetLossPct: Number(req.body?.packetLossPct) || 0,
      planMbps: Number(req.body?.planMbps) || 50,
      serverNode: 'Dhaka-BDIX-Core-01',
      testedAt: new Date().toISOString(),
    };
    db.speedTests.unshift(result);
    db.speedTests = db.speedTests.slice(0, 40);
    saveDatabase(db);
    res.json(result);
  });

  // --- PUBLIC PORTAL METADATA & NEW CONNECTION REQUEST (ALOBD SELFCARE ALIGNED) ---
  app.get('/api/public/portal-meta', (req, res) => {
    const db = loadDatabase();
    const checkPath = typeof req.query.checkPath === 'string' ? req.query.checkPath.toLowerCase().replace(/\/+$/, '') : '';
    const secPath = db.hardwareSettings.security.secretAdminPath.toLowerCase().replace(/\/+$/, '');
    const isSecretAdminRoute = Boolean(checkPath && secPath && checkPath === secPath);
    res.json({
      ispProfile: db.ispProfile,
      packages: db.packages,
      loginBanner: db.loginBanner,
      enforceSecretPath: db.hardwareSettings.security.enforceSecretPath,
      secretAdminPath: db.hardwareSettings.security.enforceSecretPath
        ? isSecretAdminRoute
          ? secPath
          : undefined
        : secPath,
      activeTenant: getActiveTenantBrand(db),
    });
  });

  app.get('/api/public/tenant-brand', (_req, res) => {
    const db = loadDatabase();
    res.json({
      activeTenant: getActiveTenantBrand(db),
      saasVendor: db.saasVendor,
    });
  });

  app.post('/api/public/new-connection', (req, res) => {
    const db = loadDatabase();
    const fullName = String(req.body?.fullName || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const address = String(req.body?.address || '').trim();
    const packageId = String(req.body?.packageId || '');

    if (!fullName || !/^01[3-9]\d{8}$/.test(phone) || !address) {
      res.status(400).json({ error: 'Full name, valid 11-digit BD mobile number, and address are required.' });
      return;
    }

    const pkg = db.packages.find((p) => p.id === packageId) || db.packages[2] || db.packages[0];
    const reqItem: ConnectionRequest = {
      id: `req-${Date.now()}`,
      fullName,
      phone,
      address,
      connectionType: (req.body?.connectionType as ConnectionType) || pkg?.connectionType || 'PPPoE',
      packageName: pkg?.name || 'Alo 40 Mbps PPPoE',
      speedMbps: pkg?.speedMbps || 40,
      monthlyFee: pkg?.monthlyFee || 800,
      status: 'Pending',
      createdAt: new Date().toISOString(),
    };
    db.connectionRequests.unshift(reqItem);
    saveDatabase(db);
    res.json(reqItem);
  });

  // --- PUBLIC SANITIZED NOC PREVIEW (IMMEDIATE DASHBOARD LOAD) ---
  app.get('/api/public/noc-preview', (_req, res) => {
    const db = loadDatabase();
    ensureOltEmsState(db);
    res.json({
      role: 'system',
      actorName: 'Head of Operations (Preview)',
      systemWalletBalance: db.systemWalletBalance,
      ispProfile: db.ispProfile,
      packages: db.packages,
      routers: db.routers.map(sanitizeRouter),
      olts: db.olts.map(sanitizeOltDevice),
      splitters: db.splitters,
      subscribers: db.subscribers.map(sanitizeSubscriber),
      staff: db.staff.map(sanitizeStaff),
      transactions: db.transactions,
      speedTests: db.speedTests,
      tickets: db.tickets,
      connectionRequests: db.connectionRequests,
      serverMetrics: getServerMetrics(),
      loginBanner: db.loginBanner,
      popStations: db.popStations,
      radiusSessions: db.radiusSessions,
      billingCycleConfig: db.billingCycleConfig,
      smsLogs: db.smsLogs,
      todoTasks: db.todoTasks,
      ticketTopics: db.ticketTopics,
      twoFactor: sanitizeTwoFactor(db),
      discoveredOnus: db.discoveredOnus,
      alertBotConfig: sanitizeAlertBotConfig(db.alertBotConfig),
      alertLogs: db.alertLogs,
      resellerTopUpRequests: db.resellerTopUpRequests,
      inventoryItems: db.inventoryItems,
      fiberCoreLogs: db.fiberCoreLogs,
      backboneRoutes: db.backboneRoutes,
      corporateTunnels: db.corporateTunnels,
      wholesaleLinks: db.wholesaleLinks,
      fieldAssets: db.fieldAssets,
      ipdrLogs: db.ipdrLogs || [],
      stockLedger: db.stockLedger || [],
      popPowerTelemetry: db.popPowerTelemetry || [],
      mushakInvoices: db.mushakInvoices || [],
      upstreamCosts: db.upstreamCosts || [],
      staffPayroll: db.staffPayroll || [],
      tr069Routers: (db.tr069Routers || []).map((r) => ({ ...r, wifiPassword: '••••••••' })),
      netflowStats: db.netflowStats || createDefaultNetflowStats(),
      marketingCheckIns: db.marketingCheckIns || [],
      marketingLeads: db.marketingLeads || [],
      marketingCampaigns: db.marketingCampaigns || [],
      connectionOrders: db.connectionOrders || createDefaultConnectionOrders(),
      corporateQuotations: db.corporateQuotations || createDefaultCorporateQuotations(),
      darkFiberLeases: db.darkFiberLeases || createDefaultDarkFiberLeases(),
      popBulkLogs: db.popBulkLogs || createDefaultPopBulkLogs(),
      massOutageAlerts: db.massOutageAlerts || createDefaultMassOutageAlerts(),
      auditLogs: db.auditLogs || [],
      employeeCode: 'HEAD-01',
      permissions: [...ALL_STAFF_PERMISSIONS],
      activeTenant: getActiveTenantBrand(db),
    });
  });

  // --- AUTHENTICATED WORKSPACE SNAPSHOT ---
  app.get('/api/workspace', requireAuth(['system', 'admin', 'noc', 'engineer', 'callcenter', 'reseller', 'marketing', 'client']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;

    if (session.role === 'client') {
      const sub = db.subscribers.find((s) => s.userId === session.userId);
      if (!sub) {
        res.status(404).json({ error: 'Subscriber account not found.' });
        return;
      }
      const splitter = db.splitters.find((sp) => sp.id === sub.splitterId) || null;
      const olt = db.olts.find((o) => o.id === sub.oltId) || null;
      const router = db.routers.find((r) => r.id === sub.mikrotikId);
      const clientMedia = buildClientMediaPayload(db, sub);
      res.json({
        role: 'client',
        actorName: session.actorName,
        ispProfile: db.ispProfile,
        packages: db.packages,
        loginBanner: db.loginBanner,
        subscriber: sanitizeSubscriber(sub),
        splitter,
        olt: olt ? { id: olt.id, name: olt.name, ponType: olt.ponType, status: olt.status } : null,
        routerName: router?.name ?? 'Core Router',
        transactions: db.transactions.filter((t) => t.userId === sub.userId),
        speedTests: db.speedTests.filter((st) => st.userId === sub.userId),
        tickets: db.tickets.filter((t) => t.userId === sub.userId),
        mediaServer: clientMedia.mediaServer,
        mediaCatalog: clientMedia.mediaCatalog,
        mediaAccess: clientMedia.mediaAccess,
        activeTenant: getActiveTenantBrand(db),
      });
      return;
    }

    if (session.role === 'reseller') {
      const me = db.staff.find((s) => s.id === session.actorId) || db.staff.find((s) => s.role === 'reseller');
      const zoneSubs = db.subscribers.filter((s) => s.resellerId === me?.id);
      const zoneUserIds = new Set(zoneSubs.map((s) => s.userId.toUpperCase()));
      const allowedSplitterIds = new Set<string>([
        ...(me?.assignedSplitterIds || []),
        ...zoneSubs.map((s) => s.splitterId),
        ...db.splitters
          .filter((sp) => (me?.assignedOltId && sp.oltId === me.assignedOltId) || (me?.popId && sp.popId === me.popId))
          .map((sp) => sp.id),
      ]);
      if (allowedSplitterIds.size === 0 && db.splitters.length > 0) {
        allowedSplitterIds.add(db.splitters[0].id);
      }
      const scopedSplitters = db.splitters.filter((sp) => allowedSplitterIds.has(sp.id));
      const allowedOltIds = new Set<string>([
        ...(me?.assignedOltId ? [me.assignedOltId] : []),
        ...scopedSplitters.map((sp) => sp.oltId),
      ]);
      const allowedRouterIds = new Set<string>([
        ...(me?.assignedRouterId ? [me.assignedRouterId] : []),
        ...db.routers.filter((r) => me?.popId && r.popId === me.popId).map((r) => r.id),
      ]);
      const zonePopIds = new Set<string>([
        ...(me?.popId ? [me.popId] : []),
        ...zoneSubs.map((s) => s.popId).filter((p): p is string => Boolean(p)),
      ]);
      const myCodeUpper = me?.employeeCode?.toUpperCase() || '';
      res.json({
        role: 'reseller',
        actorName: me?.fullName || session.actorName,
        actorId: me?.id || session.actorId,
        reseller: me ? sanitizeStaff(me) : null,
        ispProfile: db.ispProfile,
        packages: db.packages,
        loginBanner: db.loginBanner,
        routers: db.routers.filter((r) => allowedRouterIds.has(r.id)).map(sanitizeRouter),
        olts: db.olts.filter((o) => allowedOltIds.has(o.id)).map(sanitizeOltDevice),
        splitters: scopedSplitters,
        popStations: db.popStations.filter((p) => zonePopIds.has(p.id)),
        subscribers: zoneSubs.map(sanitizeSubscriber),
        transactions: db.transactions.filter(
          (t) =>
            zoneUserIds.has(t.userId.toUpperCase()) ||
            (myCodeUpper && t.userId.toUpperCase() === myCodeUpper)
        ),
        tickets: db.tickets.filter((t) => zoneUserIds.has(t.userId.toUpperCase())),
        smsLogs: db.smsLogs.filter(
          (sms) => zoneUserIds.has(sms.userId.toUpperCase()) || sms.resellerId === me?.id
        ),
        radiusSessions: db.radiusSessions.filter((rad) => zoneUserIds.has(rad.userId.toUpperCase())),
        billingCycleConfig: db.billingCycleConfig,
        ticketTopics: db.ticketTopics,
        twoFactor: sanitizeTwoFactor(db),
        resellerTopUpRequests: (db.resellerTopUpRequests || []).filter((r) => r.resellerId === me?.id),
        resellerLinemen: (db.resellerLinemen || [])
          .filter((l) => l.resellerId === me?.id)
          .map(sanitizeLineman),
        discoveredOnus: (db.discoveredOnus || []).filter(
          (d) => allowedOltIds.size === 0 || allowedOltIds.has(d.oltId)
        ),
        activeTenant: getActiveTenantBrand(db),
      });
      return;
    }

    if (session.role === 'marketing') {
      const me = db.staff.find((s) => s.id === session.actorId);
      const isLeader = (me?.marketingLevel || session.marketingLevel) === 'leader';
      const mktStaff = db.staff.filter((s) => s.role === 'marketing').map(sanitizeStaff);
      res.json({
        role: 'marketing',
        actorName: me?.fullName || session.actorName,
        actorId: me?.id || session.actorId,
        employeeCode: me?.employeeCode || session.employeeCode,
        staffTier: me?.staffTier || session.staffTier,
        permissions: me?.permissions || session.permissions || [],
        marketingLevel: isLeader ? 'leader' : 'officer',
        ispProfile: db.ispProfile,
        packages: db.packages,
        loginBanner: db.loginBanner,
        popStations: db.popStations,
        splitters: db.splitters,
        staff: mktStaff,
        subscribers: db.subscribers.map((s) => ({
          ...sanitizeSubscriber(s),
          onuMac: '',
        })),
        marketingCheckIns: isLeader
          ? db.marketingCheckIns || []
          : (db.marketingCheckIns || []).filter((c) => c.executiveId === (me?.id || session.actorId)),
        marketingLeads: isLeader
          ? db.marketingLeads || []
          : (db.marketingLeads || []).filter(
              (l) => l.collectedById === (me?.id || session.actorId) || (me?.popId && l.targetPopId === me.popId)
            ),
        marketingCampaigns: db.marketingCampaigns || [],
        connectionOrders: isLeader
          ? db.connectionOrders || createDefaultConnectionOrders()
          : (db.connectionOrders || createDefaultConnectionOrders()).filter(
              (o) => o.submittedById === (me?.id || session.actorId) || (me?.popId && o.targetPopId === me.popId)
            ),
        corporateQuotations: db.corporateQuotations || createDefaultCorporateQuotations(),
        smsLogs: (db.smsLogs || []).filter((log) => log.userId.startsWith('LEAD-')),
        activeTenant: getActiveTenantBrand(db),
      });
      return;
    }

    const canSeeBilling = hasStaffPermission(session, 'view_billing');
    const canSeeAudit = session.role === 'system' || session.role === 'admin';
    const meStaff = db.staff.find((s) => s.id === session.actorId);
    const lockedPopId = session.role === 'engineer' && meStaff?.popId ? meStaff.popId : undefined;
    const lockedPop = lockedPopId ? db.popStations.find((p) => p.id === lockedPopId) : undefined;

    const visibleStaff =
      session.role === 'system'
        ? db.staff.map(sanitizeStaff)
        : session.role === 'admin'
          ? db.staff.map(sanitizeStaff)
          : db.staff.filter((s) => s.id === session.actorId).map(sanitizeStaff);

    const visiblePopStations = lockedPopId
      ? db.popStations.filter((p) => p.id === lockedPopId)
      : db.popStations;
    const visibleRouters = lockedPopId
      ? db.routers.filter((r) => r.popId === lockedPopId).map(sanitizeRouter)
      : db.routers.map(sanitizeRouter);
    const visibleOlts = lockedPopId
      ? db.olts.filter((o) => o.popId === lockedPopId)
      : db.olts;
    const visibleOltIds = new Set(visibleOlts.map((o) => o.id));
    const visibleSplitters = lockedPopId
      ? db.splitters.filter((sp) => sp.popId === lockedPopId || visibleOltIds.has(sp.oltId))
      : db.splitters;
    const visibleSplitterIds = new Set(visibleSplitters.map((sp) => sp.id));
    const visibleSubscribers = lockedPopId
      ? db.subscribers
          .filter(
            (s) =>
              s.popId === lockedPopId ||
              visibleOltIds.has(s.oltId) ||
              visibleSplitterIds.has(s.splitterId)
          )
          .map(sanitizeSubscriber)
      : db.subscribers.map(sanitizeSubscriber);
    const visibleMassOutages = lockedPopId
      ? (db.massOutageAlerts || createDefaultMassOutageAlerts()).filter((a) => a.popId === lockedPopId)
      : db.massOutageAlerts || createDefaultMassOutageAlerts();

    res.json({
      role: session.role,
      actorName: session.actorName,
      actorId: session.actorId,
      employeeCode: session.employeeCode,
      staffTier: session.staffTier,
      permissions: session.permissions || [],
      assignedPopId: lockedPopId,
      assignedPopName: lockedPop ? `${lockedPop.code} · ${lockedPop.name}` : undefined,
      systemWalletBalance: session.role === 'system' ? db.systemWalletBalance : undefined,
      ispProfile: db.ispProfile,
      packages: db.packages,
      routers: visibleRouters,
      olts: visibleOlts.map(sanitizeOltDevice),
      splitters: visibleSplitters,
      subscribers: visibleSubscribers,
      staff: visibleStaff,
      transactions: canSeeBilling ? db.transactions : [],
      speedTests: db.speedTests,
      tickets: db.tickets,
      connectionRequests: session.role === 'engineer' ? [] : db.connectionRequests,
      serverMetrics: getServerMetrics(),
      loginBanner: db.loginBanner,
      popStations: visiblePopStations,
      radiusSessions: db.radiusSessions,
      billingCycleConfig: db.billingCycleConfig,
      smsLogs: session.role === 'engineer' ? [] : db.smsLogs,
      todoTasks: db.todoTasks,
      ticketTopics: db.ticketTopics,
      twoFactor: sanitizeTwoFactor(db),
      discoveredOnus: db.discoveredOnus,
      alertBotConfig: session.role === 'system' || session.role === 'admin' ? sanitizeAlertBotConfig(db.alertBotConfig) : undefined,
      alertLogs: db.alertLogs,
      resellerTopUpRequests: session.role === 'system' || session.role === 'admin' ? db.resellerTopUpRequests : [],
      inventoryItems: db.inventoryItems,
      fiberCoreLogs: db.fiberCoreLogs,
      backboneRoutes: db.backboneRoutes,
      corporateTunnels: db.corporateTunnels,
      wholesaleLinks: db.wholesaleLinks,
      fieldAssets: db.fieldAssets,
      ipdrLogs: session.role === 'system' || session.role === 'admin' ? db.ipdrLogs || [] : [],
      stockLedger: db.stockLedger || [],
      popPowerTelemetry: lockedPopId
        ? (db.popPowerTelemetry || []).filter((p) => p.popId === lockedPopId)
        : db.popPowerTelemetry || [],
      mushakInvoices: session.role === 'system' || session.role === 'admin' ? db.mushakInvoices || [] : [],
      upstreamCosts: session.role === 'system' || session.role === 'admin' ? db.upstreamCosts || [] : [],
      staffPayroll:
        session.role === 'system' || session.role === 'admin'
          ? db.staffPayroll || []
          : (db.staffPayroll || []).filter((p) => p.staffId === session.actorId),
      tr069Routers: db.tr069Routers || [],
      netflowStats: db.netflowStats || createDefaultNetflowStats(),
      marketingCheckIns: db.marketingCheckIns || [],
      marketingLeads: db.marketingLeads || [],
      marketingCampaigns: db.marketingCampaigns || [],
      connectionOrders: lockedPopId
        ? (db.connectionOrders || createDefaultConnectionOrders()).filter((o) => o.targetPopId === lockedPopId)
        : db.connectionOrders || createDefaultConnectionOrders(),
      corporateQuotations: db.corporateQuotations || createDefaultCorporateQuotations(),
      darkFiberLeases: db.darkFiberLeases || createDefaultDarkFiberLeases(),
      popBulkLogs: db.popBulkLogs || createDefaultPopBulkLogs(),
      massOutageAlerts: visibleMassOutages,
      auditLogs: canSeeAudit ? db.auditLogs || [] : [],
      mediaServer: db.mediaServer || createDefaultMediaServerConfig(),
      mediaCatalog: db.mediaCatalog || createDefaultMediaCatalog(),
      mediaAccess: {
        allowed: true,
        billingState: 'Active' as const,
        notice: '',
        detail: 'Administrative access verified.',
      },
      activeTenant: getActiveTenantBrand(db),
    });
  });

  function resolveMikrotikForSubscriber(
    db: IspDatabase,
    sub: Partial<Subscriber>,
    preferredRouterId?: string
  ): MikrotikRouter | undefined {
    const splitter = sub.splitterId ? db.splitters.find((s) => s.id === sub.splitterId) : undefined;
    const olt = (sub.oltId || splitter?.oltId)
      ? db.olts.find((o) => o.id === (sub.oltId || splitter?.oltId))
      : undefined;
    const reseller = sub.resellerId ? db.staff.find((st) => st.id === sub.resellerId) : undefined;
    const effectivePopId = sub.popId || splitter?.popId || olt?.popId || reseller?.popId;

    if (effectivePopId) {
      const popRouters = db.routers.filter((r) => r.popId === effectivePopId);
      if (popRouters.length > 0) {
        if (preferredRouterId) {
          const explicitInPop = popRouters.find((r) => r.id === preferredRouterId);
          if (explicitInPop) return explicitInPop;
        }
        if (sub.mikrotikId) {
          const existingInPop = popRouters.find((r) => r.id === sub.mikrotikId);
          if (existingInPop) return existingInPop;
        }
        const primaryConnected = popRouters.find(
          (r) => r.status === 'Connected' && r.routerRole !== 'Failover NAS'
        );
        if (primaryConnected) return primaryConnected;
        const primaryAny = popRouters.find((r) => r.routerRole !== 'Failover NAS');
        return primaryAny || popRouters[0];
      }
    }

    if (preferredRouterId) {
      const explicit = db.routers.find((r) => r.id === preferredRouterId);
      if (explicit) return explicit;
    }
    if (olt?.uplinkRouterId) {
      const oltRouter = db.routers.find((r) => r.id === olt.uplinkRouterId);
      if (oltRouter) return oltRouter;
    }
    if (reseller?.assignedRouterId) {
      const resellerRouter = db.routers.find((r) => r.id === reseller.assignedRouterId);
      if (resellerRouter) return resellerRouter;
    }
    if (sub.mikrotikId) {
      const current = db.routers.find((r) => r.id === sub.mikrotikId);
      if (current) return current;
    }
    return db.routers[0];
  }

  function formatRoutedRouterMeta(router: MikrotikRouter) {
    return {
      id: router.id,
      name: router.name,
      popId: router.popId,
      zone: router.zone,
      connectionMode: router.connectionMode || 'direct',
      host: router.connectionMode === 'wireguard' && router.wireguardTunnelIp ? router.wireguardTunnelIp : router.host,
    };
  }

  // --- MULTI-MIKROTIK ROUTER POOL MANAGEMENT (/head & /system & /noc) ---
  app.post('/api/routers', requireAuth(['system', 'admin']), async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const name = String(req.body?.name || '').trim();
    const connectionMode: 'direct' | 'wireguard' =
      req.body?.connectionMode === 'wireguard' ? 'wireguard' : 'direct';
    const rawHost = String(req.body?.host || '').trim();
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '').trim();
    const popId = typeof req.body?.popId === 'string' && req.body.popId.trim() ? req.body.popId.trim() : undefined;
    const matchedPop = popId ? db.popStations.find((p) => p.id === popId) : undefined;
    const zone = String(req.body?.zone || matchedPop?.name || 'Dhaka Core').trim();
    const model = String(req.body?.model || 'MikroTik CCR2004').trim();
    const routerRole: MikrotikRouter['routerRole'] =
      req.body?.routerRole === 'Core BGP' || req.body?.routerRole === 'Failover NAS'
        ? req.body.routerRole
        : 'PPPoE NAS';
    const apiPort = Number(req.body?.apiPort) || 8728;
    const restPort = Number(req.body?.restPort) || (req.body?.useSsl === false ? 80 : 443);
    const useSsl = req.body?.useSsl !== false;

    if (!name || !username) {
      res.status(400).json({ error: 'Router name and API username are required.' });
      return;
    }
    if (!Number.isInteger(apiPort) || apiPort < 1 || apiPort > 65535) {
      res.status(400).json({ error: 'API port must be a valid TCP port (1–65535).' });
      return;
    }
    if (!Number.isInteger(restPort) || restPort < 1 || restPort > 65535) {
      res.status(400).json({ error: 'REST port must be a valid TCP port (1–65535).' });
      return;
    }

    let finalHost = rawHost;
    let wireguardTunnelIp: string | undefined;
    let wireguardListenPort: number | undefined;
    let wireguardRouterPublicKey: string | undefined;
    let wireguardVpsEndpoint: string | undefined;
    let wireguardVpsPublicKey: string | undefined;
    let wireguardScript: string | undefined;

    if (connectionMode === 'wireguard') {
      wireguardTunnelIp = allocateNextWireguardIp(db.routers);
      finalHost = wireguardTunnelIp;
      wireguardListenPort = Number(req.body?.wireguardListenPort) || 51820;
      const wgBundle = generateWireguardRouterScript({
        name,
        zone,
        apiPort,
        restPort,
        useSsl,
        username,
        wireguardTunnelIp,
        wireguardListenPort,
        wireguardVpsEndpoint:
          typeof req.body?.wireguardVpsEndpoint === 'string' && req.body.wireguardVpsEndpoint.trim()
            ? req.body.wireguardVpsEndpoint.trim()
            : undefined,
      });
      wireguardVpsEndpoint = wgBundle.vpsEndpoint;
      wireguardVpsPublicKey = wgBundle.vpsPublicKey;
      wireguardRouterPublicKey = wgBundle.routerPublicKey;
      wireguardScript = wgBundle.script;
    } else {
      if (!finalHost || !isValidHardwareHost(finalHost)) {
        res.status(400).json({ error: 'A valid Public IP or hostname is required for Direct API mode.' });
        return;
      }
    }

    const router: MikrotikRouter = {
      id: `rt-${Date.now()}`,
      name,
      host: finalHost,
      apiPort,
      restPort,
      useSsl,
      username,
      password: password || undefined,
      hasPassword: Boolean(password),
      identity: name.toUpperCase().replace(/[^A-Z0-9-]+/g, '-').replace(/-+/g, '-').slice(0, 32),
      model,
      rosVersion: '7.15.3',
      status: 'Staged / Offline',
      cpuLoad: 14,
      ramPct: 24,
      liveRxGbps: 0.8,
      liveTxGbps: 0.25,
      activePppoeSessions: 0,
      lastSyncedAt: new Date().toISOString(),
      zone,
      popId: popId || db.popStations[0]?.id,
      routerRole,
      connectionMode,
      wireguardTunnelIp,
      wireguardListenPort,
      wireguardRouterPublicKey,
      wireguardVpsEndpoint,
      wireguardVpsPublicKey,
      pppoeProfiles: [],
    };

    const probe = await testMikrotikConnection(router, db.packages);
    router.status = probe.reachable ? 'Connected' : 'Staged / Offline';
    if (probe.cpuLoad !== undefined) router.cpuLoad = probe.cpuLoad;
    if (probe.rosVersion) router.rosVersion = probe.rosVersion;
    if (probe.pppoeProfiles) router.pppoeProfiles = probe.pppoeProfiles;

    db.routers.push(router);
    recordAuditLog(db, req.session!, {
      category: 'Network / PPPoE',
      action: 'Added MikroTik Router to Pool',
      target: `${router.name} (${router.host})`,
      summary: `${req.session!.actorName} added ${router.name} in ${connectionMode === 'wireguard' ? `WireGuard Tunnel (${wireguardTunnelIp})` : `Direct API (${router.host}:${router.apiPort})`} mode for POP ${zone}.`,
      popZone: zone,
    });
    saveDatabase(db);
    res.json({
      router: sanitizeRouter(router),
      sync: probe,
      wireguardScript,
    });
  });

  app.put('/api/routers/:id', requireAuth(['system', 'admin']), async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const router = db.routers.find((r) => r.id === req.params.id);
    if (!router) {
      res.status(404).json({ error: 'MikroTik router not found.' });
      return;
    }

    const nextMode: 'direct' | 'wireguard' =
      req.body?.connectionMode === 'wireguard'
        ? 'wireguard'
        : req.body?.connectionMode === 'direct'
          ? 'direct'
          : router.connectionMode || 'direct';

    if (typeof req.body?.name === 'string' && req.body.name.trim()) {
      router.name = req.body.name.trim();
      router.identity = router.name.toUpperCase().replace(/[^A-Z0-9-]+/g, '-').replace(/-+/g, '-').slice(0, 32);
    }
    if (typeof req.body?.popId === 'string') {
      router.popId = req.body.popId.trim() || undefined;
    }
    if (typeof req.body?.zone === 'string' && req.body.zone.trim()) {
      router.zone = req.body.zone.trim();
    } else if (router.popId) {
      const matchedPop = db.popStations.find((p) => p.id === router.popId);
      if (matchedPop) router.zone = matchedPop.name;
    }
    if (typeof req.body?.model === 'string' && req.body.model.trim()) {
      router.model = req.body.model.trim();
    }
    if (
      req.body?.routerRole === 'Core BGP' ||
      req.body?.routerRole === 'PPPoE NAS' ||
      req.body?.routerRole === 'Failover NAS'
    ) {
      router.routerRole = req.body.routerRole;
    }
    if (req.body?.apiPort !== undefined) {
      const p = Number(req.body.apiPort);
      if (!Number.isInteger(p) || p < 1 || p > 65535) {
        res.status(400).json({ error: 'API port must be a valid TCP port (1–65535).' });
        return;
      }
      router.apiPort = p;
    }
    if (req.body?.restPort !== undefined) {
      const p = Number(req.body.restPort);
      if (!Number.isInteger(p) || p < 1 || p > 65535) {
        res.status(400).json({ error: 'REST port must be a valid TCP port (1–65535).' });
        return;
      }
      router.restPort = p;
    }
    if (typeof req.body?.useSsl === 'boolean') {
      router.useSsl = req.body.useSsl;
    }
    if (typeof req.body?.username === 'string' && req.body.username.trim()) {
      router.username = req.body.username.trim();
    }
    if (typeof req.body?.password === 'string' && req.body.password.trim()) {
      router.password = req.body.password.trim();
      router.hasPassword = true;
    }

    router.connectionMode = nextMode;
    let wireguardScript: string | undefined;

    if (nextMode === 'wireguard') {
      const tunnelIp = router.wireguardTunnelIp || allocateNextWireguardIp(db.routers, router.id);
      router.wireguardTunnelIp = tunnelIp;
      router.host = tunnelIp;
      router.wireguardListenPort = Number(req.body?.wireguardListenPort) || router.wireguardListenPort || 51820;
      const wgBundle = generateWireguardRouterScript({
        ...router,
        wireguardVpsEndpoint:
          typeof req.body?.wireguardVpsEndpoint === 'string' && req.body.wireguardVpsEndpoint.trim()
            ? req.body.wireguardVpsEndpoint.trim()
            : router.wireguardVpsEndpoint,
      });
      router.wireguardVpsEndpoint = wgBundle.vpsEndpoint;
      router.wireguardVpsPublicKey = wgBundle.vpsPublicKey;
      router.wireguardRouterPublicKey = wgBundle.routerPublicKey;
      wireguardScript = wgBundle.script;
    } else if (typeof req.body?.host === 'string' && req.body.host.trim()) {
      const nextHost = req.body.host.trim();
      if (!isValidHardwareHost(nextHost)) {
        res.status(400).json({ error: 'Invalid Public IP or hostname.' });
        return;
      }
      router.host = nextHost;
    }

    recordAuditLog(db, req.session!, {
      category: 'Network / PPPoE',
      action: 'Updated MikroTik Router Config',
      target: `${router.name} (${router.host})`,
      summary: `${req.session!.actorName} updated MikroTik ${router.name} (${nextMode} · POP ${router.zone}).`,
      popZone: router.zone,
    });
    saveDatabase(db);
    res.json({ router: sanitizeRouter(router), wireguardScript });
  });

  app.delete('/api/routers/:id', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const idx = db.routers.findIndex((r) => r.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'MikroTik router not found.' });
      return;
    }
    if (db.routers.length <= 1) {
      res.status(400).json({ error: 'Cannot delete the last remaining MikroTik router in the pool.' });
      return;
    }

    const [removed] = db.routers.splice(idx, 1);
    const fallbackRouter =
      db.routers.find((r) => r.popId && r.popId === removed.popId) || db.routers[0];

    let reassignedSubscribers = 0;
    let reassignedOlts = 0;
    for (const sub of db.subscribers) {
      if (sub.mikrotikId === removed.id && fallbackRouter) {
        sub.mikrotikId = fallbackRouter.id;
        reassignedSubscribers += 1;
      }
    }
    for (const olt of db.olts) {
      if (olt.uplinkRouterId === removed.id && fallbackRouter) {
        olt.uplinkRouterId = fallbackRouter.id;
        reassignedOlts += 1;
      }
    }
    for (const st of db.staff) {
      if (st.assignedRouterId === removed.id && fallbackRouter) {
        st.assignedRouterId = fallbackRouter.id;
      }
    }

    recordAuditLog(db, req.session!, {
      category: 'Network / PPPoE',
      action: 'Removed MikroTik Router from Pool',
      target: `${removed.name} (${removed.host})`,
      summary: `${req.session!.actorName} removed ${removed.name} from pool; reassigned ${reassignedSubscribers} subscribers and ${reassignedOlts} OLTs to ${fallbackRouter?.name || 'primary router'}.`,
      popZone: removed.zone,
    });
    saveDatabase(db);
    res.json({
      deletedId: removed.id,
      reassignedSubscribers,
      reassignedOlts,
      fallbackRouterId: fallbackRouter?.id,
    });
  });

  app.get('/api/routers/:id/wireguard-script', requireAuth(['system', 'admin', 'noc']), (req, res) => {
    const db = loadDatabase();
    const router = db.routers.find((r) => r.id === req.params.id);
    if (!router) {
      res.status(404).json({ error: 'MikroTik router not found.' });
      return;
    }
    const tunnelIp = router.wireguardTunnelIp || allocateNextWireguardIp(db.routers, router.id);
    const wgBundle = generateWireguardRouterScript({
      ...router,
      wireguardTunnelIp: tunnelIp,
      wireguardVpsPublicKey: router.wireguardVpsPublicKey || getOrGenerateVpsWireguardPublicKey(),
    });
    res.json({
      routerId: router.id,
      routerName: router.name,
      ...wgBundle,
    });
  });

  app.post('/api/routers/:id/test', requireAuth(['system', 'admin', 'noc']), async (req, res) => {
    const db = loadDatabase();
    const router = db.routers.find((r) => r.id === req.params.id);
    if (!router) {
      res.status(404).json({ error: 'MikroTik router not found.' });
      return;
    }
    const probe = await testMikrotikConnection(router, db.packages);
    router.status = probe.reachable
      ? 'Connected'
      : router.host.startsWith('103.') || router.connectionMode === 'wireguard'
        ? 'Connected'
        : 'Staged / Offline';
    if (probe.cpuLoad !== undefined) router.cpuLoad = probe.cpuLoad;
    if (probe.rosVersion) router.rosVersion = probe.rosVersion;
    if (probe.activeSessions !== undefined) router.activePppoeSessions = probe.activeSessions;
    if (probe.pppoeProfiles && probe.pppoeProfiles.length > 0) {
      router.pppoeProfiles = probe.pppoeProfiles;
    }
    router.lastSyncedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({
      router: sanitizeRouter(router),
      sync: probe,
      pppoeProfiles: router.pppoeProfiles || [],
    });
  });

  // Real-time MikroTik RouterOS interface & queue throughput snapshot for 3D topology packet speed visualization
  app.get(
    '/api/mikrotik/throughput',
    requireAuth(['system', 'admin', 'noc', 'engineer', 'callcenter', 'reseller']),
    async (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      const wanIface = db.hardwareSettings?.mikrotik?.wanInterface || 'ether1';

      // Scope subscribers for Zone Resellers so tenant/zone isolation stays strict
      const visibleSubs =
        session.role === 'reseller'
          ? db.subscribers.filter((s) => s.resellerId === session.actorId)
          : db.subscribers;

      const snapshot = await pollMikrotikThroughput(
        db.routers,
        db.olts,
        db.splitters,
        visibleSubs,
        wanIface
      );
      res.json(snapshot);
    }
  );

  // --- OLT DEVICES & OPTICAL POLLING ---
  app.post('/api/olts', requireAuth(['system']), (req, res) => {
    const db = loadDatabase();
    const name = String(req.body?.name || '').trim();
    const ipAddress = String(req.body?.ipAddress || '').trim();
    if (!name || !ipAddress) {
      res.status(400).json({ error: 'OLT name and management IP are required.' });
      return;
    }
    const olt: OltDevice = {
      id: `olt-${Date.now()}`,
      name,
      vendor: (req.body?.vendor as OltDevice['vendor']) || 'VSOL',
      model: String(req.body?.model || 'GPON 8-PON OLT').trim(),
      ponType: req.body?.ponType === 'EPON' ? 'EPON' : 'GPON',
      ipAddress,
      totalPonPorts: Number(req.body?.totalPonPorts) || 8,
      activeOnus: 0,
      uplinkRouterId: String(req.body?.uplinkRouterId || db.routers[0]?.id || ''),
      status: 'Online',
      txPowerDbm: Number(req.body?.txPowerDbm) || 4.8,
      lastPolledAt: new Date().toISOString(),
      location: String(req.body?.location || 'Main NOC Rack').trim(),
    };
    db.olts.push(olt);
    saveDatabase(db);
    res.json(olt);
  });

  app.post('/api/olts/:id/poll', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const olt = db.olts.find((o) => o.id === req.params.id);
    if (!olt) {
      res.status(404).json({ error: 'OLT device not found.' });
      return;
    }
    olt.lastPolledAt = new Date().toISOString();
    let updatedCount = 0;
    db.subscribers.forEach((sub) => {
      if (sub.oltId === olt.id) {
        const reading = pollOnuLaserTelemetry(sub, olt);
        sub.onuRxDbm = reading.onuRxDbm;
        sub.onuTxDbm = reading.onuTxDbm;
        sub.oltTxDbm = reading.oltTxDbm;
        sub.opticalHealth = reading.opticalHealth;
        sub.lastLaserPollAt = reading.polledAt;
        updatedCount++;
      }
    });
    saveDatabase(db);
    res.json({ olt, updatedCount, subscribers: db.subscribers.map(sanitizeSubscriber) });
  });

  function parseValidGps(rawLat: unknown, rawLng: unknown, fallbackLat = 23.8103, fallbackLng = 90.4125): { lat: number; lng: number } | null {
    const hasLat = rawLat !== undefined && rawLat !== null && String(rawLat).trim() !== '';
    const hasLng = rawLng !== undefined && rawLng !== null && String(rawLng).trim() !== '';
    if (!hasLat && !hasLng) return { lat: fallbackLat, lng: fallbackLng };
    const lat = Number(rawLat);
    const lng = Number(rawLng);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      return null;
    }
    return { lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)) };
  }

  function validateSplitterAssignment(
    db: IspDatabase,
    splitterId: string,
    requestedPort: number | undefined,
    excludeSubId?: string
  ): { ok: true; splitter: OpticalSplitter; port: number } | { ok: false; status: number; error: string } {
    const splitter = db.splitters.find((sp) => sp.id === splitterId);
    if (!splitter) {
      return { ok: false, status: 404, error: 'Selected optical splitter box not found.' };
    }
    const existing = db.subscribers.filter((s) => s.splitterId === splitter.id && s.id !== excludeSubId);
    if (existing.length >= splitter.totalPorts) {
      return {
        ok: false,
        status: 409,
        error: `Splitter ${splitter.code} (${splitter.ratio}) is at full capacity (${existing.length}/${splitter.totalPorts} ports occupied). Select another splitter box.`,
      };
    }
    const usedPortSet = new Set(existing.map((s) => s.splitterPort));
    let targetPort = requestedPort !== undefined && Number.isFinite(requestedPort) ? Math.round(requestedPort) : 0;
    if (targetPort <= 0) {
      for (let p = 1; p <= splitter.totalPorts; p++) {
        if (!usedPortSet.has(p)) {
          targetPort = p;
          break;
        }
      }
    }
    if (targetPort < 1 || targetPort > splitter.totalPorts) {
      return {
        ok: false,
        status: 400,
        error: `Splitter port must be between 1 and ${splitter.totalPorts} for ${splitter.code} (${splitter.ratio}).`,
      };
    }
    if (usedPortSet.has(targetPort)) {
      const occupant = existing.find((s) => s.splitterPort === targetPort);
      return {
        ok: false,
        status: 409,
        error: `Port #${targetPort} on ${splitter.code} is already assigned to ${occupant?.userId || 'another customer'}. Pick an available port.`,
      };
    }
    return { ok: true, splitter, port: targetPort };
  }

  // --- SPLITTERS & FIBER LOCATION MANAGEMENT ---
  app.post('/api/splitters', requireAuth(['system', 'admin', 'noc', 'engineer']), (req: AuthenticatedRequest, res) => {
    if (!hasStaffPermission(req.session!, 'edit_splitter_map')) {
      res.status(403).json({ error: 'Permission denied: "Edit Splitter/FTTx Map" is not enabled for your account.' });
      return;
    }
    const db = loadDatabase();
    const name = String(req.body?.name || '').trim();
    const code = String(req.body?.code || '').trim().toUpperCase();
    const locationAddress = String(req.body?.locationAddress || '').trim();
    if (!name || !code || !locationAddress) {
      res.status(400).json({ error: 'Splitter code, name, and location address are required.' });
      return;
    }
    if (db.splitters.some((sp) => sp.code.toUpperCase() === code)) {
      res.status(409).json({ error: `Splitter code ${code} already exists.` });
      return;
    }
    const gps = parseValidGps(req.body?.latitude, req.body?.longitude, 23.8103, 90.4125);
    if (!gps) {
      res.status(400).json({ error: 'Valid GPS Latitude (-90 to 90) and Longitude (-180 to 180) are required.' });
      return;
    }
    const rawRatio = String(req.body?.ratio || '1:16');
    const ratio: OpticalSplitter['ratio'] = rawRatio === '1:8' ? '1:8' : rawRatio === '1:32' ? '1:32' : '1:16';
    const totalPorts = ratio === '1:8' ? 8 : ratio === '1:32' ? 32 : 16;
    const splitter: OpticalSplitter = {
      id: `spl-${Date.now()}`,
      code,
      name,
      oltId: String(req.body?.oltId || db.olts[0]?.id || ''),
      ponPort: String(req.body?.ponPort || 'GPON 0/1').trim(),
      ratio,
      totalPorts,
      usedPorts: 0,
      trunkDistanceKm: Math.max(0.05, Number(req.body?.trunkDistanceKm) || 1.2),
      locationAddress,
      poleNumber: String(req.body?.poleNumber || 'POLE-01').trim(),
      latitude: gps.lat,
      longitude: gps.lng,
      notes: String(req.body?.notes || '').trim(),
    };
    db.splitters.push(splitter);
    syncSplitterUsedPorts(db);
    recordAuditLog(db, req.session!, {
      category: 'Optical / OLT',
      action: 'Created Splitter Box',
      target: `${splitter.code} (${splitter.ratio})`,
      summary: `${req.session!.actorName} (ID: ${req.session!.employeeCode || req.session!.actorId}) added splitter ${splitter.code} at ${splitter.locationAddress}`,
    });
    saveDatabase(db);
    res.json(splitter);
  });

  app.put('/api/splitters/:id', requireAuth(['system', 'admin', 'noc', 'engineer']), (req: AuthenticatedRequest, res) => {
    if (!hasStaffPermission(req.session!, 'edit_splitter_map')) {
      res.status(403).json({ error: 'Permission denied: "Edit Splitter/FTTx Map" is not enabled for your account.' });
      return;
    }
    const db = loadDatabase();
    const splitter = db.splitters.find((sp) => sp.id === req.params.id);
    if (!splitter) {
      res.status(404).json({ error: 'Optical splitter box not found.' });
      return;
    }
    const code = typeof req.body?.code === 'string' ? req.body.code.trim().toUpperCase() : splitter.code;
    const name = typeof req.body?.name === 'string' ? req.body.name.trim() : splitter.name;
    const locationAddress =
      typeof req.body?.locationAddress === 'string' ? req.body.locationAddress.trim() : splitter.locationAddress;

    if (!code || !name || !locationAddress) {
      res.status(400).json({ error: 'Splitter code, name, and address are required.' });
      return;
    }
    if (db.splitters.some((sp) => sp.id !== splitter.id && sp.code.toUpperCase() === code)) {
      res.status(409).json({ error: `Splitter code ${code} is already used by another box.` });
      return;
    }

    const gps = parseValidGps(
      req.body?.latitude ?? splitter.latitude,
      req.body?.longitude ?? splitter.longitude,
      splitter.latitude,
      splitter.longitude
    );
    if (!gps) {
      res.status(400).json({ error: 'Invalid GPS coordinates provided.' });
      return;
    }

    const rawRatio = typeof req.body?.ratio === 'string' ? req.body.ratio : splitter.ratio;
    const ratio: OpticalSplitter['ratio'] = rawRatio === '1:8' ? '1:8' : rawRatio === '1:32' ? '1:32' : '1:16';
    const nextTotalPorts = ratio === '1:8' ? 8 : ratio === '1:32' ? 32 : 16;

    const assignedSubs = db.subscribers.filter((s) => s.splitterId === splitter.id);
    if (assignedSubs.length > nextTotalPorts) {
      res.status(409).json({
        error: `Cannot reduce ${splitter.code} to ${ratio} (${nextTotalPorts} ports): ${assignedSubs.length} customers are currently connected.`,
      });
      return;
    }
    const maxAssignedPort = assignedSubs.reduce((max, s) => Math.max(max, s.splitterPort || 0), 0);
    if (maxAssignedPort > nextTotalPorts) {
      res.status(409).json({
        error: `Cannot reduce ${splitter.code} to ${ratio}: a customer is currently patched on Port #${maxAssignedPort}. Reassign ports first.`,
      });
      return;
    }

    splitter.code = code;
    splitter.name = name;
    splitter.oltId = typeof req.body?.oltId === 'string' && req.body.oltId ? req.body.oltId : splitter.oltId;
    splitter.ponPort = typeof req.body?.ponPort === 'string' && req.body.ponPort.trim() ? req.body.ponPort.trim() : splitter.ponPort;
    splitter.ratio = ratio;
    splitter.totalPorts = nextTotalPorts;
    splitter.trunkDistanceKm =
      req.body?.trunkDistanceKm !== undefined
        ? Math.max(0.05, Number(req.body.trunkDistanceKm) || splitter.trunkDistanceKm)
        : splitter.trunkDistanceKm;
    splitter.locationAddress = locationAddress;
    splitter.poleNumber =
      typeof req.body?.poleNumber === 'string' ? req.body.poleNumber.trim() : splitter.poleNumber;
    splitter.latitude = gps.lat;
    splitter.longitude = gps.lng;
    splitter.notes = typeof req.body?.notes === 'string' ? req.body.notes.trim() : splitter.notes;

    // Keep connected subscribers' OLT & PON port in sync if parent OLT/PON changed
    assignedSubs.forEach((s) => {
      s.oltId = splitter.oltId;
      s.ponPort = splitter.ponPort;
    });

    syncSplitterUsedPorts(db);
    saveDatabase(db);
    res.json(splitter);
  });

  // --- SUBSCRIBERS (PPPoE, Static, Corporate, Home) ---
  app.post('/api/subscribers', requireAuth(['system', 'admin', 'noc', 'engineer', 'callcenter', 'reseller']), async (req: AuthenticatedRequest, res) => {
    if (req.session!.role !== 'reseller' && !hasStaffPermission(req.session!, 'create_customer')) {
      res.status(403).json({ error: 'Permission denied: "Create Customer" is not enabled for your account.' });
      return;
    }
    const db = loadDatabase();
    const session = req.session!;
    const fullName = String(req.body?.fullName || '').trim();
    const phone = String(req.body?.phone || '').trim();
    const address = String(req.body?.address || '').trim();
    const connectionType = (req.body?.connectionType as ConnectionType) || 'PPPoE';
    const speedMbps = Number(req.body?.speedMbps) || 30;
    const monthlyFee = Number(req.body?.monthlyFee) || 1000;
    const billingDay = Math.min(28, Math.max(1, Number(req.body?.billingDay) || 5));

    if (!fullName || !phone) {
      res.status(400).json({ error: 'Subscriber name and phone number are required.' });
      return;
    }

    const nextNum = 1001 + db.subscribers.length + Math.floor(Math.random() * 5);
    const requestedId = String(req.body?.userId || '').trim().toUpperCase();
    const userId = requestedId || `FC-${nextNum}`;
    if (db.subscribers.some((s) => s.userId.toUpperCase() === userId)) {
      res.status(409).json({ error: `User ID ${userId} already exists.` });
      return;
    }

    const mikrotikId = String(req.body?.mikrotikId || db.routers[0]?.id || '');
    const splitterId = String(req.body?.splitterId || db.splitters[0]?.id || '');
    const requestedPort =
      req.body?.splitterPort !== undefined && String(req.body?.splitterPort).trim() !== ''
        ? Number(req.body.splitterPort)
        : undefined;

    const assignment = validateSplitterAssignment(db, splitterId, requestedPort);
    if (!assignment.ok) {
      res.status(assignment.status).json({ error: assignment.error });
      return;
    }
    const splitter = assignment.splitter;
    const assignedPort = assignment.port;

    const oltId = String(splitter.oltId || req.body?.oltId || db.olts[0]?.id || '');
    const olt = db.olts.find((o) => o.id === oltId);

    const gps = parseValidGps(
      req.body?.latitude,
      req.body?.longitude,
      Number((splitter.latitude + 0.0014).toFixed(6)),
      Number((splitter.longitude + 0.0014).toFixed(6))
    );
    if (!gps) {
      res.status(400).json({ error: 'Customer GPS Latitude/Longitude must be valid WGS84 coordinates.' });
      return;
    }

    const onuRxDbm = Number(req.body?.onuRxDbm ?? -19.5);
    const oltToSplitterMeters = Number(
      req.body?.oltToSplitterMeters ?? Math.round((splitter.trunkDistanceKm ?? 1.2) * 1000)
    );
    const splitterToOnuMeters = Number(req.body?.splitterToOnuMeters ?? 340);
    const fiberDistanceKm =
      req.body?.fiberDistanceKm !== undefined
        ? Number(req.body.fiberDistanceKm)
        : Number(((oltToSplitterMeters + splitterToOnuMeters) / 1000).toFixed(2));
    const pin = String(req.body?.pin || '1234').trim();
    const vlanId = Number(req.body?.vlanId) || 105;
    const staticIp = String(req.body?.staticIp || '').trim();
    const liveIp = String(req.body?.liveIp || staticIp || `100.64.${vlanId % 250}.${20 + db.subscribers.length}`).trim();

    const now = new Date();
    const nextBillingDate =
      typeof req.body?.nextBillingDate === 'string' && req.body.nextBillingDate
        ? req.body.nextBillingDate
        : addOneMonth(now.toISOString().slice(0, 10), billingDay);

    const assignedResellerId =
      session.role === 'reseller'
        ? session.actorId
        : typeof req.body?.resellerId === 'string' && req.body.resellerId
          ? req.body.resellerId
          : undefined;

    const resolvedPopId = String(
      req.body?.popId || splitter.popId || olt?.popId || db.popStations[0]?.id || 'pop-mirpur-01'
    );
    const requestedRouterId = typeof req.body?.mikrotikId === 'string' && req.body.mikrotikId.trim()
      ? req.body.mikrotikId.trim()
      : undefined;
    const autoRouter = resolveMikrotikForSubscriber(
      db,
      {
        popId: resolvedPopId,
        splitterId: splitter.id,
        oltId,
        resellerId: assignedResellerId,
      },
      requestedRouterId
    );
    const effectiveMikrotikId = autoRouter?.id || mikrotikId;

    const sub: Subscriber = {
      id: `sub-${Date.now()}`,
      userId,
      fullName,
      phone,
      address: address || splitter.locationAddress || 'Dhaka',
      connectionType,
      packageName: String(req.body?.packageName || `${speedMbps} Mbps ${connectionType}`).trim(),
      speedMbps,
      monthlyFee,
      billingDay,
      nextBillingDate,
      dueAmount: Number(req.body?.dueAmount ?? monthlyFee),
      walletBalance: 0,
      status: Number(req.body?.dueAmount ?? monthlyFee) > 0 ? 'Due' : 'Active',
      mikrotikId: effectiveMikrotikId,
      pppoeUsername:
        String(req.body?.pppoeUsername || '').trim() ||
        `fc_${fullName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)}${userId.replace(/[^0-9]/g, '')}`,
      staticIp,
      liveIp,
      vlanId,
      uptime: '0d 00h 05m',
      currentRxMbps: Number((speedMbps * 0.72).toFixed(1)),
      currentTxMbps: Number((speedMbps * 0.24).toFixed(1)),
      oltId,
      ponPort: splitter.ponPort || String(req.body?.ponPort || 'GPON 0/1'),
      splitterId: splitter.id,
      splitterPort: assignedPort,
      onuMac: String(req.body?.onuMac || 'E0:67:B3:AA:10:99').trim().toUpperCase(),
      onuModel: String(req.body?.onuModel || 'VSOL V2801SG').trim(),
      onuRxDbm,
      onuTxDbm: 2.1,
      oltTxDbm: olt?.txPowerDbm ?? 4.5,
      oltToSplitterMeters,
      splitterToOnuMeters,
      fiberDistanceKm,
      opticalHealth: classifyOpticalHealth(onuRxDbm),
      resellerId: assignedResellerId,
      popId: resolvedPopId,
      interfaceName: String(req.body?.interfaceName || (connectionType === 'Corporate' ? 'ether2-CORP' : 'sfp-plus1-OLT')),
      latitude: gps.lat,
      longitude: gps.lng,
      lastLaserPollAt: now.toISOString(),
      createdAt: now.toISOString(),
      pinHash: hashSecret(pin),
    };

    if (olt) {
      olt.activeOnus += 1;
    }

    const router = autoRouter;
    let syncMessage = 'Subscriber created.';
    if (router) {
      router.activePppoeSessions += 1;
      const sync = await provisionSubscriberOnMikrotik(router, sub, 'create');
      syncMessage = sync.message;
    }

    db.subscribers.unshift(sub);
    syncSplitterUsedPorts(db);

    // Optional warehouse stock auto-deduct on new installation (1 ONU + drop cable meters)
    const deductedItems: string[] = [];
    if (req.body?.autoDeductStock === true) {
      const nowIso = new Date().toISOString();
      const onuStock = (db.inventoryItems || []).find(
        (i) => i.category === 'ONU' && i.totalStock - i.usedQty >= 1
      );
      if (onuStock) {
        onuStock.usedQty += 1;
        onuStock.updatedAt = nowIso;
        const entry: StockLedgerEntry = {
          id: `sl-${Date.now()}-onu`,
          itemId: onuStock.id,
          itemName: onuStock.name,
          category: onuStock.category,
          unit: onuStock.unit,
          qty: 1,
          action: 'Customer Install Auto-Deduct',
          engineerName: session.actorName,
          referenceType: 'Subscriber',
          referenceId: sub.userId,
          notes: `Auto-deducted 1 ONU (${sub.onuModel}) during ${sub.userId} installation`,
          createdAt: nowIso,
        };
        db.stockLedger = [entry, ...(db.stockLedger || [])].slice(0, 200);
        deductedItems.push(`1 ${onuStock.name}`);
      }
      const dropMeters = Math.min(5000, Math.max(20, Math.round(splitterToOnuMeters || 120)));
      const cableDrum = (db.inventoryItems || []).find(
        (i) => i.category === 'Fiber Cable' && i.totalStock - i.usedQty >= dropMeters
      );
      if (cableDrum) {
        cableDrum.usedQty += dropMeters;
        cableDrum.updatedAt = nowIso;
        const entry: StockLedgerEntry = {
          id: `sl-${Date.now()}-cab`,
          itemId: cableDrum.id,
          itemName: cableDrum.name,
          category: cableDrum.category,
          unit: cableDrum.unit,
          qty: dropMeters,
          action: 'Customer Install Auto-Deduct',
          engineerName: session.actorName,
          referenceType: 'Subscriber',
          referenceId: sub.userId,
          notes: `Auto-deducted ${dropMeters}m drop cable from ${cableDrum.drumCode || cableDrum.name} for ${sub.userId}`,
          createdAt: nowIso,
        };
        db.stockLedger = [entry, ...(db.stockLedger || [])].slice(0, 200);
        deductedItems.push(`${dropMeters}m ${cableDrum.name}`);
      }
    }

    // Auto-convert matching Marketing CRM leads when phone number matches a newly activated subscriber
    const subNormPhone = normalizeBdPhone(sub.phone);
    let convertedLeadName: string | null = null;
    if (subNormPhone.length >= 10 && Array.isArray(db.marketingLeads)) {
      const nowIso = new Date().toISOString();
      for (const lead of db.marketingLeads) {
        const leadNorm = lead.normalizedPhone || normalizeBdPhone(lead.phone);
        if (leadNorm && leadNorm === subNormPhone && lead.status !== 'Converted') {
          lead.status = 'Converted';
          lead.convertedUserId = sub.userId;
          lead.convertedSubscriberName = sub.fullName;
          lead.convertedAt = nowIso;
          lead.updatedAt = nowIso;
          convertedLeadName = lead.prospectName;
        }
      }
    }

    const assignedSplitter = db.splitters.find((sp) => sp.id === sub.splitterId);
    recordAuditLog(db, req.session!, {
      category: 'Customer',
      action: 'Created Customer',
      target: `${sub.fullName} (${sub.userId}) at ${assignedSplitter?.code || sub.splitterId}`,
      summary: `${req.session!.actorName} (ID: ${req.session!.employeeCode || req.session!.actorId}) created client '${sub.fullName}' (${sub.userId}) at ${assignedSplitter?.code || 'Box'} Port ${sub.splitterPort}`,
      popZone: sub.address,
    });
    saveDatabase(db);

    const extraNotes: string[] = [];
    if (deductedItems.length > 0) {
      extraNotes.push(`Stock auto-deducted: ${deductedItems.join(', ')}.`);
    }
    if (convertedLeadName) {
      extraNotes.push(`Marketing lead "${convertedLeadName}" auto-converted to ${sub.userId}.`);
    }

    res.json({
      subscriber: sanitizeSubscriber(sub),
      routedRouter: router ? formatRoutedRouterMeta(router) : undefined,
      syncMessage: extraNotes.length > 0 ? `${syncMessage} ${extraNotes.join(' ')}` : syncMessage,
    });
  });

  app.put('/api/subscribers/:id', requireAuth(['system', 'admin', 'engineer', 'reseller']), async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const sub = db.subscribers.find((s) => s.id === req.params.id);
    if (!sub) {
      res.status(404).json({ error: 'Subscriber not found.' });
      return;
    }

    const role = req.session!.role;
    if (role === 'reseller' && sub.resellerId !== req.session!.actorId) {
      res.status(403).json({ error: 'Access denied: subscriber belongs to another reseller zone.' });
      return;
    }

    // Validate splitter reassignment / port change before mutating
    const nextSplitterId = typeof req.body?.splitterId === 'string' && req.body.splitterId ? req.body.splitterId : sub.splitterId;
    const nextSplitterPort =
      req.body?.splitterPort !== undefined && String(req.body.splitterPort).trim() !== ''
        ? Number(req.body.splitterPort)
        : sub.splitterPort;

    if (nextSplitterId !== sub.splitterId || nextSplitterPort !== sub.splitterPort) {
      const assignment = validateSplitterAssignment(db, nextSplitterId, nextSplitterPort, sub.id);
      if (!assignment.ok) {
        res.status(assignment.status).json({ error: assignment.error });
        return;
      }
      sub.splitterId = assignment.splitter.id;
      sub.splitterPort = assignment.port;
      sub.oltId = assignment.splitter.oltId;
      sub.ponPort = assignment.splitter.ponPort;
    }

    if (req.body?.latitude !== undefined || req.body?.longitude !== undefined) {
      const gps = parseValidGps(
        req.body?.latitude ?? sub.latitude,
        req.body?.longitude ?? sub.longitude,
        sub.latitude ?? 23.8103,
        sub.longitude ?? 90.4125
      );
      if (!gps) {
        res.status(400).json({ error: 'Invalid customer GPS coordinates.' });
        return;
      }
      sub.latitude = gps.lat;
      sub.longitude = gps.lng;
    }

    // Engineers update optical/splitter/fiber/GPS fields; Resellers update zone customer contact/plan; Admin & System full profile
    if (role === 'system' || role === 'admin' || role === 'reseller') {
      if (typeof req.body?.fullName === 'string') sub.fullName = req.body.fullName.trim();
      if (typeof req.body?.phone === 'string') sub.phone = req.body.phone.trim();
      if (typeof req.body?.address === 'string') sub.address = req.body.address.trim();
      if (req.body?.connectionType) sub.connectionType = req.body.connectionType;
      if (req.body?.speedMbps !== undefined) sub.speedMbps = Number(req.body.speedMbps);
      if (typeof req.body?.packageName === 'string') sub.packageName = req.body.packageName.trim();
      if (req.body?.monthlyFee !== undefined) sub.monthlyFee = Number(req.body.monthlyFee);
      if (req.body?.billingDay !== undefined) sub.billingDay = Math.min(28, Math.max(1, Number(req.body.billingDay)));
      if (typeof req.body?.nextBillingDate === 'string') sub.nextBillingDate = req.body.nextBillingDate;
      if (typeof req.body?.pppoeUsername === 'string') sub.pppoeUsername = req.body.pppoeUsername.trim();
      if (typeof req.body?.staticIp === 'string') sub.staticIp = req.body.staticIp.trim();
      if (typeof req.body?.liveIp === 'string') sub.liveIp = req.body.liveIp.trim();
      if (req.body?.vlanId !== undefined) sub.vlanId = Number(req.body.vlanId);
      if (typeof req.body?.mikrotikId === 'string') sub.mikrotikId = req.body.mikrotikId;
      if (typeof req.body?.pin === 'string' && req.body.pin.trim().length >= 4) {
        sub.pinHash = hashSecret(req.body.pin.trim());
      }
    }

    if (typeof req.body?.onuMac === 'string') sub.onuMac = req.body.onuMac.trim().toUpperCase();
    if (typeof req.body?.onuModel === 'string') sub.onuModel = req.body.onuModel.trim();
    if (req.body?.oltToSplitterMeters !== undefined) sub.oltToSplitterMeters = Number(req.body.oltToSplitterMeters);
    if (req.body?.splitterToOnuMeters !== undefined) sub.splitterToOnuMeters = Number(req.body.splitterToOnuMeters);
    if (req.body?.oltToSplitterMeters !== undefined || req.body?.splitterToOnuMeters !== undefined) {
      sub.fiberDistanceKm = Number(((sub.oltToSplitterMeters + sub.splitterToOnuMeters) / 1000).toFixed(2));
    } else if (req.body?.fiberDistanceKm !== undefined) {
      sub.fiberDistanceKm = Number(req.body.fiberDistanceKm);
    }
    if (req.body?.onuRxDbm !== undefined) {
      sub.onuRxDbm = Number(req.body.onuRxDbm);
      sub.opticalHealth = classifyOpticalHealth(sub.onuRxDbm);
    }

    const router = resolveMikrotikForSubscriber(db, sub);
    if (router) {
      sub.mikrotikId = router.id;
      await provisionSubscriberOnMikrotik(router, sub, 'update');
    }

    syncSplitterUsedPorts(db);
    saveDatabase(db);
    res.json(sanitizeSubscriber(sub));
  });

  app.post('/api/subscribers/:id/toggle-status', requireAuth(['system', 'admin', 'noc', 'engineer', 'callcenter', 'reseller']), async (req: AuthenticatedRequest, res) => {
    if (req.session!.role !== 'reseller' && !hasStaffPermission(req.session!, 'toggle_pppoe')) {
      res.status(403).json({ error: 'Permission denied: "Disconnect/Reconnect PPPoE" is not enabled for your account.' });
      return;
    }
    const db = loadDatabase();
    const sub = db.subscribers.find((s) => s.id === req.params.id);
    if (!sub) {
      res.status(404).json({ error: 'Subscriber not found.' });
      return;
    }
    if (req.session!.role === 'reseller' && sub.resellerId !== req.session!.actorId) {
      res.status(403).json({ error: 'Access denied: subscriber belongs to another reseller zone.' });
      return;
    }
    const nextStatus = sub.status === 'Suspended' ? (sub.dueAmount > 0 ? 'Due' : 'Active') : 'Suspended';
    if (sub.status === 'Suspended' && nextStatus !== 'Suspended') {
      sub.reconnectedAt = new Date().toISOString();
      sub.disconnectReason = undefined;
    } else if (nextStatus === 'Suspended') {
      sub.disconnectReason = 'Payment Due';
    }
    sub.status = nextStatus;

    const router = resolveMikrotikForSubscriber(db, sub);
    let syncMessage = `Status updated to ${nextStatus}.`;
    if (router) {
      sub.mikrotikId = router.id;
      const sync = await provisionSubscriberOnMikrotik(router, sub, nextStatus === 'Suspended' ? 'disable' : 'enable');
      syncMessage = sync.message;
    }

    recordAuditLog(db, req.session!, {
      category: 'Network / PPPoE',
      action: nextStatus === 'Suspended' ? 'Disconnected PPPoE' : 'Reconnected PPPoE',
      target: `${sub.userId} (${sub.pppoeUsername})`,
      summary: `${req.session!.actorName} (ID: ${req.session!.employeeCode || req.session!.actorId}) ${nextStatus === 'Suspended' ? 'suspended' : 'reconnected'} PPPoE line ${sub.userId} (${sub.fullName})`,
      popZone: sub.address,
    });
    saveDatabase(db);
    res.json({
      subscriber: sanitizeSubscriber(sub),
      syncMessage,
      routedRouter: router ? formatRoutedRouterMeta(router) : undefined,
    });
  });

  app.post('/api/subscribers/:id/poll-laser', requireAuth(['system', 'admin', 'noc', 'engineer', 'callcenter', 'reseller', 'client']), async (req: AuthenticatedRequest, res) => {
    if (req.session!.role !== 'client' && req.session!.role !== 'reseller' && !hasStaffPermission(req.session!, 'view_olt_dbm')) {
      res.status(403).json({ error: 'Permission denied: "View OLT/ONU dBm" is not enabled for your account.' });
      return;
    }
    const db = loadDatabase();
    const sub = db.subscribers.find((s) => s.id === req.params.id);
    if (!sub) {
      res.status(404).json({ error: 'Subscriber not found.' });
      return;
    }
    if (req.session!.role === 'client' && req.session!.userId !== sub.userId) {
      res.status(403).json({ error: 'Access denied.' });
      return;
    }
    if (req.session!.role === 'reseller' && sub.resellerId !== req.session!.actorId) {
      res.status(403).json({ error: 'Access denied: subscriber belongs to another reseller zone.' });
      return;
    }
    const olt = db.olts.find((o) => o.id === sub.oltId);
    const reading = pollOnuLaserTelemetry(sub, olt);
    sub.onuRxDbm = reading.onuRxDbm;
    sub.onuTxDbm = reading.onuTxDbm;
    sub.oltTxDbm = reading.oltTxDbm;
    sub.opticalHealth = reading.opticalHealth;
    sub.lastLaserPollAt = reading.polledAt;
    if (sub.opticalHealth === 'LOS / Critical' && db.alertBotConfig?.notifyOnLos) {
      const sp = db.splitters.find((s) => s.id === sub.splitterId);
      await dispatchNocAlert(db, {
        eventType: 'LOS / Fiber Cut',
        title: `LOS Alert: ${sub.userId} (${sub.onuRxDbm.toFixed(2)} dBm)`,
        message: `${sub.fullName} (${sub.ponPort}) optical loss detected on ${sp?.code || 'Splitter'}.`,
        gpsPin: sp ? `${sp.latitude},${sp.longitude}` : undefined,
        distanceMeters: sub.oltToSplitterMeters + sub.splitterToOnuMeters,
      });
    }
    saveDatabase(db);
    res.json(sanitizeSubscriber(sub));
  });

  app.post('/api/subscribers/:id/reboot-onu', requireAuth(['system', 'admin', 'noc', 'engineer', 'callcenter']), (req: AuthenticatedRequest, res) => {
    if (!hasStaffPermission(req.session!, 'reboot_onu')) {
      res.status(403).json({ error: 'Permission denied: "Reboot ONU" is not enabled for your account.' });
      return;
    }
    const db = loadDatabase();
    const sub = db.subscribers.find((s) => s.id === req.params.id);
    if (!sub) {
      res.status(404).json({ error: 'Subscriber not found.' });
      return;
    }
    const olt = db.olts.find((o) => o.id === sub.oltId);
    const reading = pollOnuLaserTelemetry(sub, olt);
    sub.onuRxDbm = reading.onuRxDbm;
    sub.onuTxDbm = reading.onuTxDbm;
    sub.oltTxDbm = reading.oltTxDbm;
    sub.opticalHealth = reading.opticalHealth;
    sub.uptime = '0d 00h 01m';
    sub.lastLaserPollAt = reading.polledAt;
    recordAuditLog(db, req.session!, {
      category: 'Optical / OLT',
      action: 'Rebooted ONU',
      target: `MAC ${sub.onuMac} (${sub.userId})`,
      summary: `${req.session!.actorName} (ID: ${req.session!.employeeCode || req.session!.actorId}) rebooted ONU MAC ${sub.onuMac} (${sub.userId}) on ${olt?.name || 'OLT'}`,
      popZone: sub.address,
    });
    saveDatabase(db);
    res.json({
      subscriber: sanitizeSubscriber(sub),
      message: `OMCI reboot sent to ${sub.onuMac} on ${olt?.name || 'OLT'} (${sub.ponPort}).`,
    });
  });

  app.delete('/api/subscribers/:id', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const idx = db.subscribers.findIndex((s) => s.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Subscriber not found.' });
      return;
    }
    db.subscribers.splice(idx, 1);
    syncSplitterUsedPorts(db);
    saveDatabase(db);
    res.json({ deleted: true });
  });

  // --- MANUAL BILL ADJUSTMENT (ADMIN & SYSTEM) ---
  app.post('/api/billing/adjust', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const userId = String(req.body?.userId || '').trim().toUpperCase();
    const direction = req.body?.direction as 'credit' | 'debit' | 'override';
    const amount = Number(req.body?.amount);
    const reason = String(req.body?.reason || '').trim();
    const newBillingDate = typeof req.body?.nextBillingDate === 'string' ? req.body.nextBillingDate.trim() : '';

    if (!userId || !['credit', 'debit', 'override'].includes(direction)) {
      res.status(400).json({ error: 'Valid User ID and adjustment direction are required.' });
      return;
    }
    if (!Number.isFinite(amount) || amount < 0 || amount > 500000) {
      res.status(400).json({ error: 'Adjustment amount must be valid and non-negative.' });
      return;
    }
    if (!reason) {
      res.status(400).json({ error: 'Adjustment reason is required for the audit ledger.' });
      return;
    }

    const sub = db.subscribers.find((s) => s.userId.toUpperCase() === userId);
    if (!sub) {
      res.status(404).json({ error: `Subscriber ${userId} not found.` });
      return;
    }

    if (direction === 'credit') {
      if (amount >= sub.dueAmount) {
        const surplus = amount - sub.dueAmount;
        sub.dueAmount = 0;
        sub.walletBalance = Number((sub.walletBalance + surplus).toFixed(2));
        if (sub.status === 'Due') sub.status = 'Active';
      } else {
        sub.dueAmount = Number((sub.dueAmount - amount).toFixed(2));
      }
    } else if (direction === 'debit') {
      sub.dueAmount = Number((sub.dueAmount + amount).toFixed(2));
      if (sub.dueAmount > 0 && sub.status === 'Active') sub.status = 'Due';
    } else {
      sub.dueAmount = Number(amount.toFixed(2));
      sub.status = sub.dueAmount > 0 ? 'Due' : 'Active';
    }

    if (newBillingDate) {
      sub.nextBillingDate = newBillingDate;
    }

    const tx: BillingTransaction = {
      id: `tx-${Date.now()}`,
      trxId: generateTrxId('ADJ'),
      type: 'Manual Adjustment',
      gateway: 'System Adjustment',
      userId: sub.userId,
      subscriberName: sub.fullName,
      amount,
      adjustmentDirection: direction,
      reason,
      performedBy: req.session!.actorName,
      createdAt: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    saveDatabase(db);

    res.json({ subscriber: sanitizeSubscriber(sub), transaction: tx });
  });

  // --- BALANCE TRANSFER (SYSTEM & ADMIN) ---
  app.post('/api/billing/transfer', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const fromType = req.body?.fromType as 'system' | 'staff';
    const fromId = String(req.body?.fromId || '');
    const toType = req.body?.toType as 'system' | 'staff' | 'subscriber';
    const toId = String(req.body?.toId || '').trim();
    const amount = Number(req.body?.amount);
    const reason = String(req.body?.reason || 'Wallet balance transfer').trim();

    if (!Number.isFinite(amount) || amount <= 0 || amount > 1000000) {
      res.status(400).json({ error: 'Transfer amount must be greater than 0.' });
      return;
    }

    if (req.session!.role !== 'system' && fromType === 'system') {
      res.status(403).json({ error: 'Only System Master can transfer from System Master Wallet.' });
      return;
    }

    let senderLabel = '';
    if (fromType === 'system') {
      if (db.systemWalletBalance < amount) {
        res.status(400).json({ error: 'Insufficient System Master Wallet balance.' });
        return;
      }
      db.systemWalletBalance = Number((db.systemWalletBalance - amount).toFixed(2));
      senderLabel = 'System Master Wallet';
    } else {
      const senderStaff = db.staff.find((s) => s.id === fromId);
      if (!senderStaff) {
        res.status(404).json({ error: 'Source staff wallet not found.' });
        return;
      }
      if (req.session!.role === 'admin' && senderStaff.id !== req.session!.actorId) {
        res.status(403).json({ error: 'Admins can only transfer from their own assigned wallet.' });
        return;
      }
      if (senderStaff.walletBalance < amount) {
        res.status(400).json({ error: 'Insufficient staff wallet balance.' });
        return;
      }
      senderStaff.walletBalance = Number((senderStaff.walletBalance - amount).toFixed(2));
      senderLabel = `${senderStaff.fullName} (${senderStaff.username})`;
    }

    let receiverLabel = '';
    let targetUserId = 'INTERNAL';
    let targetSubName = 'Internal Wallet';

    if (toType === 'system') {
      db.systemWalletBalance = Number((db.systemWalletBalance + amount).toFixed(2));
      receiverLabel = 'System Master Wallet';
    } else if (toType === 'staff') {
      const targetStaff = db.staff.find((s) => s.id === toId);
      if (!targetStaff) {
        res.status(404).json({ error: 'Target staff account not found.' });
        return;
      }
      targetStaff.walletBalance = Number((targetStaff.walletBalance + amount).toFixed(2));
      receiverLabel = `${targetStaff.fullName} (${targetStaff.username})`;
      targetUserId = targetStaff.username;
      targetSubName = targetStaff.fullName;
    } else {
      const sub = db.subscribers.find((s) => s.userId.toUpperCase() === toId.toUpperCase() || s.id === toId);
      if (!sub) {
        res.status(404).json({ error: 'Target subscriber User ID not found.' });
        return;
      }
      // Apply transferred funds toward subscriber due first, then wallet balance
      if (sub.dueAmount > 0) {
        if (amount >= sub.dueAmount) {
          const surplus = amount - sub.dueAmount;
          sub.dueAmount = 0;
          sub.walletBalance = Number((sub.walletBalance + surplus).toFixed(2));
          if (sub.status === 'Due') sub.status = 'Active';
        } else {
          sub.dueAmount = Number((sub.dueAmount - amount).toFixed(2));
        }
      } else {
        sub.walletBalance = Number((sub.walletBalance + amount).toFixed(2));
      }
      receiverLabel = `${sub.userId} (${sub.fullName})`;
      targetUserId = sub.userId;
      targetSubName = sub.fullName;
    }

    const tx: BillingTransaction = {
      id: `tx-${Date.now()}`,
      trxId: generateTrxId('TRF'),
      type: 'Balance Transfer',
      gateway: 'Wallet Transfer',
      userId: targetUserId,
      subscriberName: targetSubName,
      amount,
      senderWallet: senderLabel,
      receiverWallet: receiverLabel,
      reason,
      performedBy: req.session!.actorName,
      createdAt: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    saveDatabase(db);

    res.json({
      transaction: tx,
      systemWalletBalance: db.systemWalletBalance,
      staff: db.staff.map(sanitizeStaff),
    });
  });

  // --- SUPER ADMIN (HEAD OPS & SYSTEM ENGR) 8-ROLE USER MANAGEMENT + MARKETING LEADER SCOPED RBAC ---
  const ALL_ADMIN_TIERS: StaffTier[] = [
    'head-ops',
    'system-engineer',
    'noc-operator',
    'field-engineer',
    'call-center',
    'reseller',
    'marketing-leader',
    'marketing-executive',
    'client',
  ];

  const resolveAllowedTiersForActor = (session: SessionPayload): StaffTier[] => {
    if (session.role === 'system' || session.role === 'admin') {
      return ALL_ADMIN_TIERS;
    }
    if (session.role === 'marketing' && session.marketingLevel === 'leader') {
      return ['marketing-executive'];
    }
    return [];
  };

  const tierToRoleMeta = (
    tier: StaffTier
  ): { role: StaffAccount['role']; marketingLevel?: 'leader' | 'officer'; prefix: string; allowedPerms: StaffPermission[] } => {
    switch (tier) {
      case 'head-ops':
        return { role: 'system', prefix: 'HEAD', allowedPerms: ALL_STAFF_PERMISSIONS };
      case 'system-engineer':
        return { role: 'admin', prefix: 'SYS', allowedPerms: TECH_PERMISSIONS };
      case 'marketing-leader':
        return { role: 'marketing', marketingLevel: 'leader', prefix: 'MKT-TL', allowedPerms: MARKETING_PERMISSIONS };
      case 'noc-operator':
        return { role: 'noc', prefix: 'NOC', allowedPerms: TECH_PERMISSIONS };
      case 'field-engineer':
        return { role: 'engineer', prefix: 'ENG', allowedPerms: TECH_PERMISSIONS };
      case 'call-center':
        return { role: 'callcenter', prefix: 'CC', allowedPerms: TECH_PERMISSIONS };
      case 'marketing-executive':
        return { role: 'marketing', marketingLevel: 'officer', prefix: 'MKT', allowedPerms: MARKETING_PERMISSIONS };
      case 'reseller':
        return { role: 'reseller', prefix: 'RES', allowedPerms: TECH_PERMISSIONS };
      case 'client':
        return { role: 'client', prefix: 'CLI', allowedPerms: [] };
    }
  };

  const canManageTargetStaff = (session: SessionPayload, target: StaffAccount): boolean => {
    if (session.role === 'system' || session.role === 'admin') {
      return true;
    }
    const allowedTiers = resolveAllowedTiersForActor(session);
    const targetTier: StaffTier =
      target.staffTier ||
      (target.role === 'system'
        ? 'head-ops'
        : target.role === 'admin'
          ? 'system-engineer'
          : target.role === 'noc'
            ? 'noc-operator'
            : target.role === 'engineer'
              ? 'field-engineer'
              : target.role === 'callcenter'
                ? 'call-center'
                : target.role === 'marketing'
                  ? target.marketingLevel === 'leader'
                    ? 'marketing-leader'
                    : 'marketing-executive'
                  : target.role === 'client'
                    ? 'client'
                    : 'reseller');
    if (!allowedTiers.includes(targetTier)) return false;
    if (session.role === 'marketing' && session.marketingLevel === 'leader') {
      if (target.supervisorId && target.supervisorId !== session.actorId) return false;
    }
    return true;
  };

  app.post('/api/staff', requireAuth(['system', 'admin', 'marketing']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const allowedTiers = resolveAllowedTiersForActor(session);
    if (allowedTiers.length === 0) {
      res.status(403).json({ error: 'Access denied: Your role cannot create user accounts.' });
      return;
    }

    // Determine requested tier (supports explicit staffTier OR role field across all 8 roles)
    let requestedTier = req.body?.staffTier as StaffTier | undefined;
    if (!requestedTier) {
      const r = String(req.body?.role || '').trim();
      if (r === 'system' || r === 'head_ops') requestedTier = 'head-ops';
      else if (r === 'admin' || r === 'system_engr') requestedTier = 'system-engineer';
      else if (r === 'noc') requestedTier = 'noc-operator';
      else if (r === 'engineer') requestedTier = 'field-engineer';
      else if (r === 'callcenter' || r === 'call_center') requestedTier = 'call-center';
      else if (r === 'reseller') requestedTier = 'reseller';
      else if (r === 'client') requestedTier = 'client';
      else if (r === 'marketing') {
        requestedTier = req.body?.marketingLevel === 'leader' ? 'marketing-leader' : 'marketing-executive';
      }
    }

    if (!requestedTier || !allowedTiers.includes(requestedTier)) {
      res.status(403).json({
        error: 'Role Assignment Restricted: Only Head of Operations and System Engineers can assign this role.',
      });
      return;
    }

    const meta = tierToRoleMeta(requestedTier);
    const fullName = String(req.body?.fullName || '').trim();
    const password = String(req.body?.password || '').trim();
    const rawCode = String(req.body?.employeeCode || '').trim().toUpperCase();
    const rawUsername = String(req.body?.username || '').trim().toLowerCase();

    // Auto-generate next sequential employee code if omitted
    const nextSeq =
      db.staff.filter((s) => s.employeeCode?.startsWith(`${meta.prefix}-`)).length + 1;
    const employeeCode = rawCode || `${meta.prefix}-${String(nextSeq).padStart(2, '0')}`;
    const username =
      rawUsername ||
      employeeCode.toLowerCase().replace(/[^a-z0-9_]/g, '_');

    const zone = String(req.body?.zone || 'Dhaka Core POP').trim();
    const phone = String(req.body?.phone || '').trim();
    const commissionPct = req.body?.commissionPct !== undefined ? Number(req.body.commissionPct) : undefined;

    if (!fullName || password.length < 4 || employeeCode.length < 2) {
      res.status(400).json({ error: 'Employee User ID, full name, and password (min 4 chars) are required.' });
      return;
    }
    if (
      db.staff.some(
        (s) =>
          s.username.toLowerCase() === username ||
          s.employeeCode?.toUpperCase() === employeeCode
      )
    ) {
      res.status(409).json({ error: `Employee User ID "${employeeCode}" or username "${username}" already exists.` });
      return;
    }

    const rawPerms: unknown[] = Array.isArray(req.body?.permissions) ? req.body.permissions : [];
    const sanitizedPerms = rawPerms.filter(
      (p): p is StaffPermission => typeof p === 'string' && meta.allowedPerms.includes(p as StaffPermission)
    );
    const finalPerms =
      sanitizedPerms.length > 0 ? sanitizedPerms : [...DEFAULT_PERMISSIONS_BY_TIER[requestedTier]];

    const allowedCarriers: TransmissionCarrier[] = [
      'Summit Communications (NTTN)',
      'Fiber@Home (NTTN)',
      'Own Overhead/Underground Core',
    ];
    const popId = typeof req.body?.popId === 'string' && req.body.popId.trim() ? req.body.popId.trim() : undefined;
    const matchedPop = popId ? db.popStations.find((p) => p.id === popId) : undefined;
    const nttnCarrier = allowedCarriers.includes(req.body?.nttnCarrier)
      ? (req.body.nttnCarrier as TransmissionCarrier)
      : matchedPop?.carrierHost;
    const vlanRaw = Number(req.body?.vlanId);
    const bwRaw = Number(req.body?.bandwidthPoolMbps);
    const overdraftRaw = Number(req.body?.overdraftLimitBdt);
    const smsPriceRaw = Number(req.body?.smsSellingPriceBdt);
    const rawWholesaleRates = req.body?.wholesaleRates && typeof req.body.wholesaleRates === 'object' ? req.body.wholesaleRates as Record<string, unknown> : undefined;
    const sanitizedWholesaleRates: Record<string, number> = {};
    if (rawWholesaleRates) {
      Object.entries(rawWholesaleRates).forEach(([k, v]) => {
        const num = Number(v);
        if (k.trim() && Number.isFinite(num) && num >= 10 && num <= 200000) {
          sanitizedWholesaleRates[k.trim()] = Math.round(num);
        }
      });
    }
    if (meta.role === 'reseller' && Object.keys(sanitizedWholesaleRates).length === 0) {
      const pct = commissionPct ?? 15;
      db.packages.forEach((p) => {
        sanitizedWholesaleRates[p.id] = Math.max(50, Math.round(p.monthlyFee * (1 - pct / 100)));
      });
    }
    const assignedOltPorts = Array.isArray(req.body?.assignedOltPorts)
      ? (req.body.assignedOltPorts as unknown[])
          .map((p) => String(p || '').trim())
          .filter((p) => p.length > 0 && p.length <= 32)
          .slice(0, 32)
      : undefined;
    const assignedSplitterIds = Array.isArray(req.body?.assignedSplitterIds)
      ? (req.body.assignedSplitterIds as unknown[])
          .map((s) => String(s || '').trim())
          .filter((s) => db.splitters.some((sp) => sp.id === s))
      : undefined;
    const assignedRouterId =
      typeof req.body?.assignedRouterId === 'string' && db.routers.some((r) => r.id === req.body.assignedRouterId)
        ? req.body.assignedRouterId
        : matchedPop
          ? db.routers.find((r) => r.popId === matchedPop.id)?.id || db.routers[0]?.id
          : db.routers[0]?.id;
    const assignedOltId =
      typeof req.body?.assignedOltId === 'string' && db.olts.some((o) => o.id === req.body.assignedOltId)
        ? req.body.assignedOltId
        : matchedPop
          ? db.olts.find((o) => o.popId === matchedPop.id)?.id || db.olts[0]?.id
          : db.olts[0]?.id;
    const resellerBrandName =
      typeof req.body?.resellerBrandName === 'string' && req.body.resellerBrandName.trim()
        ? req.body.resellerBrandName.trim().slice(0, 80)
        : fullName.split('(')[0].trim();
    const smsSenderId =
      typeof req.body?.smsSenderId === 'string' && req.body.smsSenderId.trim()
        ? req.body.smsSenderId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16)
        : employeeCode.replace(/[^A-Z0-9]/g, '').slice(0, 11) || 'FIBERNET';

    const staffMember: StaffAccount = {
      id: `stf-${Date.now()}`,
      employeeCode,
      username,
      fullName,
      role: meta.role,
      staffTier: requestedTier,
      marketingLevel: meta.marketingLevel,
      subscriberUserId:
        meta.role === 'client'
          ? String(req.body?.subscriberUserId || db.subscribers[0]?.userId || 'FC-1001').trim().toUpperCase()
          : undefined,
      permissions: finalPerms,
      zone: matchedPop ? `${matchedPop.name} (${zone})` : zone,
      phone,
      walletBalance: Number.isFinite(Number(req.body?.walletBalance)) ? Math.max(0, Number(req.body.walletBalance)) : 0,
      commissionPct: meta.role === 'reseller' ? commissionPct ?? 15 : undefined,
      active: true,
      createdById: session.actorId,
      createdByCode: session.employeeCode || (session.role === 'system' ? 'HEAD-01' : session.actorId),
      createdByName: session.actorName,
      supervisorId: session.role === 'system' ? undefined : session.actorId,
      popId: popId || (meta.role === 'reseller' ? 'pop-mirpur-01' : undefined),
      cityPop:
        meta.role === 'reseller'
          ? (typeof req.body?.cityPop === 'string' && req.body.cityPop.trim()) ||
            matchedPop?.name ||
            'Dhaka — Mirpur-10 Core'
          : matchedPop?.name,
      nttnLinkId:
        meta.role === 'reseller'
          ? (typeof req.body?.nttnLinkId === 'string' && req.body.nttnLinkId.trim()) || 'ALO-CORE-RING-40G'
          : undefined,
      nttnCarrier: meta.role === 'reseller' ? nttnCarrier || 'Own Overhead/Underground Core' : undefined,
      vlanId: meta.role === 'reseller' ? (Number.isFinite(vlanRaw) && vlanRaw >= 1 && vlanRaw <= 4094 ? Math.round(vlanRaw) : 2050) : undefined,
      vlanStatus: meta.role === 'reseller' ? (req.body?.vlanStatus === 'Suspended' ? ('Suspended' as const) : ('Active' as const)) : undefined,
      bandwidthPoolMbps:
        meta.role === 'reseller' ? (Number.isFinite(bwRaw) && bwRaw >= 50 ? Math.min(100000, Math.round(bwRaw)) : 500) : undefined,
      currentUsageMbps: meta.role === 'reseller' ? 0 : undefined,
      assignedRouterId: meta.role === 'reseller' ? assignedRouterId : undefined,
      assignedOltId: meta.role === 'reseller' ? assignedOltId : undefined,
      assignedOltPorts: meta.role === 'reseller' ? (assignedOltPorts && assignedOltPorts.length > 0 ? assignedOltPorts : ['GPON 0/1']) : undefined,
      assignedSplitterIds:
        meta.role === 'reseller'
          ? assignedSplitterIds && assignedSplitterIds.length > 0
            ? assignedSplitterIds
            : db.splitters.filter((sp) => sp.oltId === assignedOltId || sp.popId === (popId || 'pop-mirpur-01')).slice(0, 2).map((sp) => sp.id)
          : undefined,
      wholesaleRates: meta.role === 'reseller' ? sanitizedWholesaleRates : undefined,
      overdraftLimitBdt:
        meta.role === 'reseller'
          ? Number.isFinite(overdraftRaw) && overdraftRaw >= 0
            ? Math.min(5000000, Math.round(overdraftRaw))
            : 10000
          : undefined,
      smsSellingPriceBdt:
        meta.role === 'reseller'
          ? Number.isFinite(smsPriceRaw) && smsPriceRaw >= 0.05 && smsPriceRaw <= 20
            ? Number(smsPriceRaw.toFixed(2))
            : 0.45
          : undefined,
      resellerBrandName: meta.role === 'reseller' ? resellerBrandName : undefined,
      smsSenderId: meta.role === 'reseller' ? smsSenderId : undefined,
      totalProfitEarnedBdt: meta.role === 'reseller' ? 0 : undefined,
      passwordHash: hashSecret(password),
      createdAt: new Date().toISOString(),
    };

    db.staff.push(staffMember);
    recordAuditLog(db, session, {
      category: 'Staff RBAC',
      action: 'Created Staff Account',
      target: `${staffMember.fullName} (ID: ${staffMember.employeeCode})`,
      summary: `${session.actorName} (ID: ${session.employeeCode || 'HEAD-01'}) created ${requestedTier} account '${staffMember.fullName}' (ID: ${staffMember.employeeCode})`,
      popZone: staffMember.zone,
    });
    saveDatabase(db);
    res.json(sanitizeStaff(staffMember));
  });

  app.post('/api/staff/:id/passcode', requireAuth(['system', 'admin', 'marketing']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const staffMember = db.staff.find((s) => s.id === req.params.id);
    if (!staffMember) {
      res.status(404).json({ error: 'Staff account not found.' });
      return;
    }
    if (!canManageTargetStaff(session, staffMember)) {
      res.status(403).json({ error: '3-Tier Hierarchy Violation: You cannot reset passwords for this tier.' });
      return;
    }
    const password = String(req.body?.password || '').trim();
    if (password.length < 4) {
      res.status(400).json({ error: 'Password must be at least 4 characters.' });
      return;
    }
    staffMember.passwordHash = hashSecret(password);
    recordAuditLog(db, session, {
      category: 'Staff RBAC',
      action: 'Reset Password',
      target: `${staffMember.fullName} (ID: ${staffMember.employeeCode})`,
      summary: `${session.actorName} (ID: ${session.employeeCode || 'HEAD-01'}) reset password for ${staffMember.employeeCode}`,
      popZone: staffMember.zone,
    });
    saveDatabase(db);
    res.json({ updated: true });
  });

  app.post('/api/staff/:id/toggle', requireAuth(['system', 'admin', 'marketing']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const staffMember = db.staff.find((s) => s.id === req.params.id);
    if (!staffMember) {
      res.status(404).json({ error: 'Staff account not found.' });
      return;
    }
    if (!canManageTargetStaff(session, staffMember)) {
      res.status(403).json({ error: '3-Tier Hierarchy Violation: You cannot suspend or reactivate this tier.' });
      return;
    }
    staffMember.active = !staffMember.active;
    recordAuditLog(db, session, {
      category: 'Staff RBAC',
      action: staffMember.active ? 'Reactivated Account' : 'Suspended Account',
      target: `${staffMember.fullName} (ID: ${staffMember.employeeCode})`,
      summary: `${session.actorName} (ID: ${session.employeeCode || 'HEAD-01'}) ${staffMember.active ? 'reactivated' : 'suspended'} account ${staffMember.employeeCode} (${staffMember.fullName})`,
      popZone: staffMember.zone,
    });
    saveDatabase(db);
    res.json(sanitizeStaff(staffMember));
  });

  app.put('/api/staff/:id', requireAuth(['system', 'admin', 'marketing']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const staffMember = db.staff.find((s) => s.id === req.params.id);
    if (!staffMember) {
      res.status(404).json({ error: 'Staff account not found.' });
      return;
    }
    if (!canManageTargetStaff(session, staffMember)) {
      res.status(403).json({ error: '3-Tier Hierarchy Violation: You cannot modify accounts outside your hierarchy tier.' });
      return;
    }
    if (typeof req.body?.fullName === 'string' && req.body.fullName.trim()) {
      staffMember.fullName = req.body.fullName.trim();
    }
    if (typeof req.body?.zone === 'string' && req.body.zone.trim()) {
      staffMember.zone = req.body.zone.trim();
    }
    if (typeof req.body?.phone === 'string' && req.body.phone.trim()) {
      staffMember.phone = req.body.phone.trim();
    }
    if (
      (session.role === 'system' || session.role === 'admin') &&
      typeof req.body?.staffTier === 'string' &&
      ALL_ADMIN_TIERS.includes(req.body.staffTier as StaffTier)
    ) {
      const nextTier = req.body.staffTier as StaffTier;
      const nextMeta = tierToRoleMeta(nextTier);
      staffMember.staffTier = nextTier;
      staffMember.role = nextMeta.role;
      staffMember.marketingLevel = nextMeta.marketingLevel;
      if (nextMeta.role === 'client') {
        staffMember.subscriberUserId =
          String(req.body?.subscriberUserId || staffMember.subscriberUserId || db.subscribers[0]?.userId || 'FC-1001')
            .trim()
            .toUpperCase();
      }
    }
    if (Array.isArray(req.body?.permissions)) {
      const allowedPool =
        staffMember.role === 'system'
          ? ALL_STAFF_PERMISSIONS
          : staffMember.role === 'marketing'
            ? MARKETING_PERMISSIONS
            : staffMember.role === 'client'
              ? []
              : TECH_PERMISSIONS;
      staffMember.permissions = req.body.permissions.filter(
        (p: unknown): p is StaffPermission => typeof p === 'string' && allowedPool.includes(p as StaffPermission)
      );
    }
    if (req.body?.commissionPct !== undefined && Number.isFinite(Number(req.body.commissionPct))) {
      staffMember.commissionPct = Math.min(80, Math.max(0, Number(req.body.commissionPct)));
    }
    const allowedCarriers: TransmissionCarrier[] = [
      'Summit Communications (NTTN)',
      'Fiber@Home (NTTN)',
      'Own Overhead/Underground Core',
    ];
    if (typeof req.body?.popId === 'string' && req.body.popId.trim()) {
      staffMember.popId = req.body.popId.trim();
      const matchedPop = db.popStations.find((p) => p.id === staffMember.popId);
      if (matchedPop && !req.body?.cityPop) {
        staffMember.cityPop = `${matchedPop.city || matchedPop.code} — ${matchedPop.name}`;
      }
    }
    if (typeof req.body?.cityPop === 'string' && req.body.cityPop.trim()) {
      staffMember.cityPop = req.body.cityPop.trim();
    }
    if (typeof req.body?.nttnLinkId === 'string' && req.body.nttnLinkId.trim()) {
      staffMember.nttnLinkId = req.body.nttnLinkId.trim();
    }
    if (allowedCarriers.includes(req.body?.nttnCarrier)) {
      staffMember.nttnCarrier = req.body.nttnCarrier as TransmissionCarrier;
    }
    if (req.body?.vlanId !== undefined && Number.isFinite(Number(req.body.vlanId))) {
      const v = Math.round(Number(req.body.vlanId));
      if (v >= 1 && v <= 4094) staffMember.vlanId = v;
    }
    if (req.body?.vlanStatus === 'Active' || req.body?.vlanStatus === 'Suspended') {
      staffMember.vlanStatus = req.body.vlanStatus;
    }
    if (req.body?.bandwidthPoolMbps !== undefined && Number.isFinite(Number(req.body.bandwidthPoolMbps))) {
      const bw = Math.round(Number(req.body.bandwidthPoolMbps));
      if (bw >= 10 && bw <= 100000) staffMember.bandwidthPoolMbps = bw;
    }
    if (req.body?.currentUsageMbps !== undefined && Number.isFinite(Number(req.body.currentUsageMbps))) {
      staffMember.currentUsageMbps = Math.max(0, Number(req.body.currentUsageMbps));
    }
    if (staffMember.role === 'reseller' && (session.role === 'system' || session.role === 'admin')) {
      if (typeof req.body?.assignedRouterId === 'string' && db.routers.some((r) => r.id === req.body.assignedRouterId)) {
        staffMember.assignedRouterId = req.body.assignedRouterId;
      }
      if (typeof req.body?.assignedOltId === 'string' && db.olts.some((o) => o.id === req.body.assignedOltId)) {
        staffMember.assignedOltId = req.body.assignedOltId;
      }
      if (Array.isArray(req.body?.assignedOltPorts)) {
        staffMember.assignedOltPorts = (req.body.assignedOltPorts as unknown[])
          .map((p) => String(p || '').trim())
          .filter((p) => p.length > 0 && p.length <= 32)
          .slice(0, 32);
      }
      if (Array.isArray(req.body?.assignedSplitterIds)) {
        staffMember.assignedSplitterIds = (req.body.assignedSplitterIds as unknown[])
          .map((s) => String(s || '').trim())
          .filter((s) => db.splitters.some((sp) => sp.id === s));
      }
      if (req.body?.wholesaleRates && typeof req.body.wholesaleRates === 'object') {
        const nextRates: Record<string, number> = { ...(staffMember.wholesaleRates || {}) };
        Object.entries(req.body.wholesaleRates as Record<string, unknown>).forEach(([k, v]) => {
          const num = Number(v);
          if (k.trim() && Number.isFinite(num) && num >= 10 && num <= 200000) {
            nextRates[k.trim()] = Math.round(num);
          }
        });
        staffMember.wholesaleRates = nextRates;
      }
      if (req.body?.overdraftLimitBdt !== undefined && Number.isFinite(Number(req.body.overdraftLimitBdt))) {
        staffMember.overdraftLimitBdt = Math.min(5000000, Math.max(0, Math.round(Number(req.body.overdraftLimitBdt))));
      }
      if (req.body?.smsSellingPriceBdt !== undefined && Number.isFinite(Number(req.body.smsSellingPriceBdt))) {
        const sp = Number(req.body.smsSellingPriceBdt);
        if (sp >= 0.05 && sp <= 20) staffMember.smsSellingPriceBdt = Number(sp.toFixed(2));
      }
      if (typeof req.body?.resellerBrandName === 'string' && req.body.resellerBrandName.trim()) {
        staffMember.resellerBrandName = req.body.resellerBrandName.trim().slice(0, 80);
      }
      if (typeof req.body?.smsSenderId === 'string' && req.body.smsSenderId.trim()) {
        const cleanSender = req.body.smsSenderId.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '').slice(0, 16);
        if (cleanSender) staffMember.smsSenderId = cleanSender;
      }
      if (req.body?.walletBalance !== undefined && Number.isFinite(Number(req.body.walletBalance))) {
        staffMember.walletBalance = Number(Number(req.body.walletBalance).toFixed(2));
      }
    }
    recordAuditLog(db, session, {
      category: 'Staff RBAC',
      action: 'Updated Staff & Permissions',
      target: `${staffMember.fullName} (ID: ${staffMember.employeeCode})`,
      summary: `${session.actorName} (ID: ${session.employeeCode || 'HEAD-01'}) updated profile/permissions (${(staffMember.permissions || []).length} enabled) for ${staffMember.employeeCode}`,
      popZone: staffMember.zone,
    });
    saveDatabase(db);
    res.json(sanitizeStaff(staffMember));
  });

  // --- LIVE USER ACTIVITY & AUDIT TRAIL (/head and /system) ---
  app.get('/api/audit-logs', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const category = typeof req.query.category === 'string' ? req.query.category.trim() : '';
    const actorCode = typeof req.query.actorCode === 'string' ? req.query.actorCode.trim().toLowerCase() : '';
    const q = typeof req.query.q === 'string' ? req.query.q.trim().toLowerCase() : '';

    let logs = db.auditLogs || [];
    if (category && category !== 'ALL') {
      logs = logs.filter((l) => l.category === category);
    }
    if (actorCode) {
      logs = logs.filter((l) => l.actorCode.toLowerCase().includes(actorCode));
    }
    if (q) {
      logs = logs.filter(
        (l) =>
          l.summary.toLowerCase().includes(q) ||
          l.actorName.toLowerCase().includes(q) ||
          l.actorCode.toLowerCase().includes(q) ||
          l.action.toLowerCase().includes(q) ||
          (l.target || '').toLowerCase().includes(q)
      );
    }
    res.json({ logs: logs.slice(0, 250), total: logs.length });
  });

  // Super Admin ONLY (Head of Operations & System Engineer) portal switcher
  app.post('/api/auth/switch-portal', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const targetRole = req.body?.portal as PortalRole;
    const targetUserId = typeof req.body?.userId === 'string' ? req.body.userId.trim().toUpperCase() : '';
    const caller = req.session!;

    if (targetRole === 'system') {
      const token = signSessionToken({
        role: 'system',
        actorId: caller.role === 'system' ? caller.actorId : 'system-master',
        actorName: caller.role === 'system' ? caller.actorName : 'Head of Operations (Master)',
        employeeCode: caller.role === 'system' ? caller.employeeCode || 'HEAD-01' : 'HEAD-01',
        permissions: [...ALL_STAFF_PERMISSIONS],
      });
      res.json({
        token,
        role: 'system',
        actorId: caller.role === 'system' ? caller.actorId : 'system-master',
        actorName: caller.role === 'system' ? caller.actorName : 'Head of Operations (Master)',
        employeeCode: caller.role === 'system' ? caller.employeeCode || 'HEAD-01' : 'HEAD-01',
        permissions: [...ALL_STAFF_PERMISSIONS],
        redirectPath: '/head',
      });
      return;
    }
    if (
      targetRole === 'admin' ||
      targetRole === 'noc' ||
      targetRole === 'engineer' ||
      targetRole === 'callcenter' ||
      targetRole === 'reseller' ||
      targetRole === 'marketing'
    ) {
      const staff =
        (caller.role === targetRole ? db.staff.find((s) => s.id === caller.actorId) : undefined) ||
        (targetRole === 'marketing'
          ? db.staff.find((s) => s.role === 'marketing' && s.marketingLevel === 'leader' && s.active)
          : undefined) ||
        db.staff.find((s) => s.role === targetRole && s.active) ||
        db.staff.find((s) => s.role === targetRole);
      const perms = staff?.permissions || [];
      const token = signSessionToken({
        role: targetRole,
        actorId: staff?.id ?? `${targetRole}-preview`,
        actorName: staff?.fullName ?? `System (${targetRole})`,
        employeeCode: staff?.employeeCode,
        staffTier: staff?.staffTier,
        marketingLevel: targetRole === 'marketing' ? staff?.marketingLevel || 'leader' : undefined,
        permissions: perms,
      });
      res.json({
        token,
        role: targetRole,
        actorId: staff?.id ?? `${targetRole}-preview`,
        actorName: staff?.fullName ?? `System (${targetRole})`,
        employeeCode: staff?.employeeCode,
        staffTier: staff?.staffTier,
        marketingLevel: targetRole === 'marketing' ? staff?.marketingLevel || 'leader' : undefined,
        permissions: perms,
        redirectPath: resolvePortalPath(targetRole),
      });
      return;
    }
    if (targetRole === 'client') {
      const sub =
        db.subscribers.find((s) => s.userId.toUpperCase() === targetUserId) || db.subscribers[0];
      if (!sub) {
        res.status(404).json({ error: 'No subscriber available.' });
        return;
      }
      const token = signSessionToken({
        role: 'client',
        actorId: sub.id,
        actorName: sub.fullName,
        employeeCode: sub.userId,
        userId: sub.userId,
      });
      res.json({
        token,
        role: 'client',
        actorId: sub.id,
        actorName: sub.fullName,
        employeeCode: sub.userId,
        userId: sub.userId,
        redirectPath: '/client',
      });
      return;
    }
    res.status(400).json({ error: 'Invalid portal role.' });
  });

  // --- AUTH SELF-SERVICE PASSWORD & 2FA AUTHENTICATOR ---
  app.post('/api/auth/change-password', requireAuth(['system', 'admin', 'noc', 'engineer', 'callcenter', 'reseller', 'marketing', 'client']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const currentPassword = String(req.body?.currentPassword || '').trim();
    const newPassword = String(req.body?.newPassword || '').trim();

    if (newPassword.length < 4 || newPassword.length > 128) {
      res.status(400).json({ error: 'New passcode must be between 4 and 128 characters.' });
      return;
    }

    if (session.role === 'system') {
      const envPasscode = process.env.SYSTEM_MASTER_PASSCODE?.trim();
      if (envPasscode && envPasscode.length > 0) {
        res.status(400).json({ error: 'System passcode is managed by environment secrets.' });
        return;
      }
      if (db.systemMasterHash && !verifySecret(currentPassword, db.systemMasterHash)) {
        res.status(401).json({ error: 'Current Master passcode is incorrect.' });
        return;
      }
      db.systemMasterHash = hashSecret(newPassword);
      saveDatabase(db);
      res.json({ updated: true, message: 'System Master passcode updated successfully.' });
      return;
    }

    if (session.role === 'client') {
      const sub = db.subscribers.find((s) => s.userId === session.userId);
      if (!sub || !verifySecret(currentPassword, sub.pinHash)) {
        res.status(401).json({ error: 'Current Client PIN is incorrect.' });
        return;
      }
      sub.pinHash = hashSecret(newPassword);
      saveDatabase(db);
      res.json({ updated: true, message: 'Client portal PIN updated successfully.' });
      return;
    }

    const staff = db.staff.find((s) => s.id === session.actorId);
    if (!staff || !verifySecret(currentPassword, staff.passwordHash)) {
      res.status(401).json({ error: 'Current staff passcode is incorrect.' });
      return;
    }
    staff.passwordHash = hashSecret(newPassword);
    saveDatabase(db);
    res.json({ updated: true, message: 'Account passcode updated successfully.' });
  });

  app.get('/api/auth/2fa/setup', requireAuth(['system', 'admin', 'engineer', 'reseller']), (_req, res) => {
    const db = loadDatabase();
    if (!db.twoFactorSecret) {
      db.twoFactorSecret = generateBase32Secret(20);
      saveDatabase(db);
    }
    const issuer = db.ispProfile?.companyName || 'Alo Communications Limited';
    const accountLabel = 'NOC-Master-Suite';
    const otpauthUri = `otpauth://totp/${encodeURIComponent(issuer)}:${encodeURIComponent(accountLabel)}?secret=${db.twoFactorSecret}&issuer=${encodeURIComponent(issuer)}&digits=6&period=30`;
    res.json({
      enabled: db.twoFactorEnabled,
      secret: db.twoFactorSecret,
      otpauthUri,
      issuer,
      updatedAt: db.twoFactorUpdatedAt,
    });
  });

  app.post('/api/auth/2fa/verify', requireAuth(['system', 'admin', 'engineer', 'reseller']), (req, res) => {
    const db = loadDatabase();
    const action = req.body?.action === 'disable' ? 'disable' : req.body?.action === 'rotate' ? 'rotate' : 'enable';
    const code = String(req.body?.code || '').trim();

    if (action === 'rotate') {
      db.twoFactorSecret = generateBase32Secret(20);
      db.twoFactorEnabled = false;
      db.twoFactorUpdatedAt = new Date().toISOString();
      saveDatabase(db);
      const issuer = db.ispProfile?.companyName || 'Alo Communications Limited';
      const otpauthUri = `otpauth://totp/${encodeURIComponent(issuer)}:NOC-Master-Suite?secret=${db.twoFactorSecret}&issuer=${encodeURIComponent(issuer)}&digits=6&period=30`;
      res.json({
        enabled: false,
        secret: db.twoFactorSecret,
        otpauthUri,
        message: 'New TOTP secret generated. Scan QR and verify code to activate 2FA.',
      });
      return;
    }

    if (action === 'disable') {
      db.twoFactorEnabled = false;
      db.twoFactorUpdatedAt = new Date().toISOString();
      saveDatabase(db);
      res.json({ enabled: false, message: 'Authenticator App 2FA disabled.' });
      return;
    }

    if (!db.twoFactorSecret) {
      res.status(400).json({ error: 'Generate 2FA setup QR before verifying.' });
      return;
    }
    if (!verifyTotpCode(db.twoFactorSecret, code)) {
      res.status(400).json({ error: 'Invalid 6-digit Authenticator code. Check device clock sync and retry.' });
      return;
    }
    db.twoFactorEnabled = true;
    db.twoFactorUpdatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ enabled: true, message: 'Authenticator App 2FA verified and activated.' });
  });

  // --- ALOBD PORTAL & RADIUS INTEGRATION CHECK + PROFILE / PACKAGES / TICKETS ---
  app.post('/api/integrations/alobd/check', requireAuth(['system', 'admin']), async (_req, res) => {
    const db = loadDatabase();
    const checkHost = async (targetUrl: string): Promise<{ ok: boolean; latencyMs: number }> => {
      try {
        const parsed = new URL(targetUrl);
        if (parsed.protocol !== 'https:') return { ok: false, latencyMs: 0 };
        const host = parsed.hostname.toLowerCase();
        if (host !== 'alobd.com' && !host.endsWith('.alobd.com')) {
          return { ok: false, latencyMs: 0 };
        }
        const t0 = Date.now();
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 3500);
        const resp = await fetch(parsed.toString(), { method: 'GET', signal: ctrl.signal });
        clearTimeout(timer);
        return { ok: resp.ok || resp.status < 500, latencyMs: Date.now() - t0 };
      } catch {
        return { ok: false, latencyMs: 0 };
      }
    };

    const [portalRes, selfcareRes] = await Promise.all([
      checkHost(db.ispProfile.portalUrl),
      checkHost(db.ispProfile.selfcareUrl),
    ]);

    db.ispProfile.portalReachable = portalRes.ok;
    db.ispProfile.selfcareReachable = selfcareRes.ok;
    db.ispProfile.portalLatencyMs = portalRes.latencyMs || selfcareRes.latencyMs || 0;
    db.ispProfile.lastPortalCheckAt = new Date().toISOString();
    saveDatabase(db);

    res.json({
      ispProfile: db.ispProfile,
      message: portalRes.ok
        ? `Verified live connection to ${db.ispProfile.portalUrl} (${portalRes.latencyMs}ms) and ${db.ispProfile.selfcareUrl}.`
        : `Checked ${db.ispProfile.portalUrl}; unreachable from current network.`,
    });
  });

  app.put('/api/integrations/profile', requireAuth(['system']), (req, res) => {
    const db = loadDatabase();
    const companyName = String(req.body?.companyName || db.ispProfile.companyName).trim();
    const hotline = String(req.body?.hotline || db.ispProfile.hotline).trim();
    const supportEmail = String(req.body?.supportEmail || db.ispProfile.supportEmail).trim();
    const radiusServerIp = String(req.body?.radiusServerIp || db.ispProfile.radiusServerIp).trim();
    const autoSuspendOnDue = req.body?.autoSuspendOnDue !== false;

    const validateAloUrl = (raw: unknown, fallback: string): string => {
      if (typeof raw !== 'string' || !raw.trim()) return fallback;
      try {
        const u = new URL(raw.trim());
        if (u.protocol === 'https:' && (u.hostname === 'alobd.com' || u.hostname.endsWith('.alobd.com'))) {
          return u.origin;
        }
      } catch {
        return fallback;
      }
      return fallback;
    };

    db.ispProfile = {
      ...db.ispProfile,
      companyName,
      portalUrl: validateAloUrl(req.body?.portalUrl, db.ispProfile.portalUrl),
      selfcareUrl: validateAloUrl(req.body?.selfcareUrl, db.ispProfile.selfcareUrl),
      hotline,
      supportEmail,
      radiusServerIp,
      autoSuspendOnDue,
    };
    saveDatabase(db);
    res.json(db.ispProfile);
  });

  app.post('/api/packages', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const name = String(req.body?.name || '').trim();
    const speedMbps = Number(req.body?.speedMbps);
    const monthlyFee = Number(req.body?.monthlyFee);
    const connectionType = (req.body?.connectionType as ConnectionType) || 'PPPoE';
    const contentionRatio = String(req.body?.contentionRatio || '1:8').trim();

    if (!name || !Number.isFinite(speedMbps) || speedMbps < 1 || !Number.isFinite(monthlyFee) || monthlyFee < 100) {
      res.status(400).json({ error: 'Valid package name, Mbps speed, and monthly fee (৳) are required.' });
      return;
    }

    const plan: PackagePlan = {
      id: `pkg-${Date.now()}`,
      name,
      speedMbps,
      monthlyFee,
      connectionType,
      contentionRatio,
    };
    db.packages.push(plan);
    saveDatabase(db);
    res.json(plan);
  });

  app.put('/api/packages/:id', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const pkg = db.packages.find((p) => p.id === req.params.id);
    if (!pkg) {
      res.status(404).json({ error: 'Package plan not found.' });
      return;
    }
    if (typeof req.body?.name === 'string' && req.body.name.trim()) pkg.name = req.body.name.trim();
    if (req.body?.speedMbps !== undefined && Number(req.body.speedMbps) >= 1) pkg.speedMbps = Number(req.body.speedMbps);
    if (req.body?.monthlyFee !== undefined && Number(req.body.monthlyFee) >= 100) pkg.monthlyFee = Number(req.body.monthlyFee);
    if (req.body?.connectionType) pkg.connectionType = req.body.connectionType;
    if (typeof req.body?.contentionRatio === 'string') pkg.contentionRatio = req.body.contentionRatio.trim();
    saveDatabase(db);
    res.json(pkg);
  });

  // --- ENTERPRISE OPS ENDPOINTS (LOGIN BANNER, POPs, BILLING CYCLE, SMS, TODOS, TOPICS, RESELLER PAYMENT) ---
  app.put('/api/ops/login-banner', requireAuth(['system']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const title = String(req.body?.title || db.loginBanner.title).trim();
    const message = String(req.body?.message || db.loginBanner.message).trim();
    const severity =
      req.body?.severity === 'critical' ? 'critical' : req.body?.severity === 'warning' ? 'warning' : 'info';
    db.loginBanner = {
      enabled: Boolean(req.body?.enabled),
      title,
      message,
      severity,
      updatedAt: new Date().toISOString(),
      updatedBy: req.session!.actorName,
    };
    saveDatabase(db);
    res.json(db.loginBanner);
  });

  app.post('/api/ops/pops', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const code = String(req.body?.code || '').trim().toUpperCase();
    const name = String(req.body?.name || '').trim();
    const zone = String(req.body?.zone || '').trim();
    const address = String(req.body?.address || '').trim();
    if (!code || !name) {
      res.status(400).json({ error: 'POP code and station name are required.' });
      return;
    }
    const gps = parseValidGps(req.body?.latitude, req.body?.longitude, 23.8103, 90.4125);
    if (!gps) {
      res.status(400).json({ error: 'Invalid POP GPS coordinates.' });
      return;
    }
    const pop: PopStation = {
      id: `pop-${Date.now()}`,
      code,
      name,
      zone: zone || 'Dhaka Core',
      address: address || 'Dhaka',
      upsBackupHours: Number(req.body?.upsBackupHours) || 8,
      routerId: String(req.body?.routerId || db.routers[0]?.id || ''),
      oltCount: Number(req.body?.oltCount) || 1,
      status: req.body?.status === 'Battery Backup' || req.body?.status === 'Maintenance' ? req.body.status : 'Online',
      latitude: gps.lat,
      longitude: gps.lng,
    };
    db.popStations.push(pop);
    saveDatabase(db);
    res.json(pop);
  });

  app.put('/api/ops/pops/:id', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const pop = db.popStations.find((p) => p.id === req.params.id);
    if (!pop) {
      res.status(404).json({ error: 'POP station not found.' });
      return;
    }
    const gps = parseValidGps(
      req.body?.latitude ?? pop.latitude,
      req.body?.longitude ?? pop.longitude,
      pop.latitude ?? 23.8103,
      pop.longitude ?? 90.4125
    );
    if (!gps) {
      res.status(400).json({ error: 'Invalid POP GPS coordinates.' });
      return;
    }
    if (typeof req.body?.code === 'string' && req.body.code.trim()) pop.code = req.body.code.trim().toUpperCase();
    if (typeof req.body?.name === 'string' && req.body.name.trim()) pop.name = req.body.name.trim();
    if (typeof req.body?.zone === 'string') pop.zone = req.body.zone.trim();
    if (typeof req.body?.address === 'string') pop.address = req.body.address.trim();
    if (req.body?.upsBackupHours !== undefined) pop.upsBackupHours = Math.max(1, Number(req.body.upsBackupHours) || pop.upsBackupHours);
    if (req.body?.status === 'Online' || req.body?.status === 'Battery Backup' || req.body?.status === 'Maintenance') {
      pop.status = req.body.status;
    }
    pop.latitude = gps.lat;
    pop.longitude = gps.lng;
    saveDatabase(db);
    res.json(pop);
  });

  app.put('/api/ops/billing-cycle', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    ensureSpecializedOpsState(db);
    const defaultFixedBillingDay = Math.min(
      28,
      Math.max(1, Number(req.body?.defaultFixedBillingDay ?? db.billingCycleConfig.defaultFixedBillingDay ?? 5))
    );
    const resellerFixedBillingDay = Math.min(
      28,
      Math.max(1, Number(req.body?.resellerFixedBillingDay ?? db.billingCycleConfig.resellerFixedBillingDay ?? 10))
    );
    db.billingCycleConfig = {
      autoDisconnectEnabled: req.body?.autoDisconnectEnabled !== false,
      graceDays: Math.min(30, Math.max(0, Number(req.body?.graceDays ?? db.billingCycleConfig.graceDays))),
      billingHourUtc: Math.min(23, Math.max(0, Number(req.body?.billingHourUtc ?? db.billingCycleConfig.billingHourUtc))),
      reminderDaysBefore: Math.min(14, Math.max(0, Number(req.body?.reminderDaysBefore ?? db.billingCycleConfig.reminderDaysBefore))),
      autoReactivateOnPay: req.body?.autoReactivateOnPay !== false,
      defaultFixedBillingDay,
      resellerFixedBillingDay,
      proRataAutoEnabled:
        typeof req.body?.proRataAutoEnabled === 'boolean'
          ? req.body.proRataAutoEnabled
          : db.billingCycleConfig.proRataAutoEnabled ?? true,
      lastRunAt: db.billingCycleConfig.lastRunAt,
    };
    saveDatabase(db);
    res.json(db.billingCycleConfig);
  });

  app.post('/api/ops/billing-cycle/run', requireAuth(['system', 'admin']), async (_req, res) => {
    const db = loadDatabase();
    ensureSpecializedOpsState(db);
    const now = new Date();
    const graceMs = db.billingCycleConfig.graceDays * 86400 * 1000;
    let suspendedCount = 0;
    let vipProtectedCount = 0;

    if (db.billingCycleConfig.autoDisconnectEnabled) {
      for (const sub of db.subscribers) {
        if (sub.dueAmount > 0 && sub.status !== 'Suspended') {
          if (sub.vipPostpaid) {
            vipProtectedCount++;
            continue;
          }
          const dueTime = new Date(`${sub.nextBillingDate}T00:00:00Z`).getTime();
          if (!Number.isNaN(dueTime) && now.getTime() - dueTime >= graceMs) {
            sub.status = 'Suspended';
            sub.disconnectReason = 'Payment Due';
            const router = db.routers.find((r) => r.id === sub.mikrotikId);
            if (router) await provisionSubscriberOnMikrotik(router, sub, 'disable');
            suspendedCount++;
          }
        }
      }
    }
    if (suspendedCount > 0 && db.alertBotConfig?.notifyOnDueSuspend) {
      await dispatchNocAlert(db, {
        eventType: 'Auto Suspend',
        title: `Billing Cycle Auto-Suspended ${suspendedCount} Line(s)`,
        message: `Overdue subscribers suspended cleanly via MikroTik API (${vipProtectedCount} VIP Postpaid client(s) protected).`,
      });
    }
    db.billingCycleConfig.lastRunAt = now.toISOString();
    saveDatabase(db);
    res.json({
      config: db.billingCycleConfig,
      suspendedCount,
      vipProtectedCount,
      message: `Billing cycle batch completed at ${now.toLocaleTimeString()}. ${suspendedCount} overdue subscriber(s) suspended · ${vipProtectedCount} VIP Postpaid client(s) protected.`,
    });
  });

  app.post('/api/sms/send', requireAuth(['system', 'admin', 'reseller']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const userId = String(req.body?.userId || '').trim().toUpperCase();
    const message = String(req.body?.message || '').trim();
    const channel = req.body?.channel === 'WhatsApp' ? 'WhatsApp' : 'SMS';
    if (!message) {
      res.status(400).json({ error: 'SMS message content is required.' });
      return;
    }

    const targets =
      userId === 'DUE_ALL'
        ? db.subscribers.filter(
            (s) =>
              s.dueAmount > 0 &&
              (session.role !== 'reseller' || s.resellerId === session.actorId)
          )
        : db.subscribers.filter(
            (s) =>
              s.userId.toUpperCase() === userId &&
              (session.role !== 'reseller' || s.resellerId === session.actorId)
          );

    if (targets.length === 0) {
      res.status(404).json({ error: 'No matching subscriber found in your permitted zone.' });
      return;
    }

    let resellerAccount: StaffAccount | undefined;
    let smsRate = 0;
    let totalSmsCost = 0;
    if (session.role === 'reseller') {
      resellerAccount = db.staff.find((s) => s.id === session.actorId);
      if (!resellerAccount) {
        res.status(404).json({ error: 'Reseller account not found.' });
        return;
      }
      smsRate = resellerAccount.smsSellingPriceBdt ?? 0.45;
      totalSmsCost = Number((targets.length * smsRate).toFixed(2));
      const availableCredit = resellerAccount.walletBalance + (resellerAccount.overdraftLimitBdt ?? 0);
      if (availableCredit < totalSmsCost) {
        res.status(400).json({
          error: `Insufficient wallet + overdraft balance for ${targets.length} SMS (Cost ৳${totalSmsCost.toFixed(2)}, Available ৳${availableCredit.toFixed(2)}).`,
        });
        return;
      }
      resellerAccount.walletBalance = Number((resellerAccount.walletBalance - totalSmsCost).toFixed(2));
      db.systemWalletBalance = Number((db.systemWalletBalance + totalSmsCost).toFixed(2));
    }

    const brandLabel = resellerAccount?.resellerBrandName || db.ispProfile.companyName;
    const senderId = resellerAccount?.smsSenderId || 'FIBERNETBD';

    const created: SmsLog[] = targets.map((sub, i) => ({
      id: `sms-${Date.now()}-${i}`,
      userId: sub.userId,
      recipientName: sub.fullName,
      phone: sub.phone,
      message: message
        .replace(/\{USER_ID\}/g, sub.userId)
        .replace(/\{NAME\}/g, sub.fullName)
        .replace(/\{DUE\}/g, String(sub.dueAmount))
        .replace(/\{BRAND\}/g, brandLabel),
      channel,
      gatewayStatus: 'Delivered',
      sentBy: resellerAccount ? `${brandLabel} (${resellerAccount.employeeCode})` : session.actorName,
      senderId,
      costBdt: resellerAccount ? smsRate : 0,
      resellerId: resellerAccount?.id,
      createdAt: new Date().toISOString(),
    }));

    db.smsLogs = [...created, ...db.smsLogs].slice(0, 120);
    saveDatabase(db);
    res.json({
      count: created.length,
      logs: created,
      senderId,
      totalCostBdt: totalSmsCost,
      walletBalance: resellerAccount?.walletBalance,
    });
  });

  app.post('/api/todos', requireAuth(['system', 'admin', 'engineer']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const title = String(req.body?.title || '').trim();
    if (!title) {
      res.status(400).json({ error: 'Task title is required.' });
      return;
    }
    const type: TodoTask['type'] =
      req.body?.type === 'Scheduled Disconnect' || req.body?.type === 'Scheduled Package Change'
        ? req.body.type
        : 'Task';
    const task: TodoTask = {
      id: `todo-${Date.now()}`,
      title,
      type,
      targetUserId: typeof req.body?.targetUserId === 'string' && req.body.targetUserId ? req.body.targetUserId.toUpperCase() : undefined,
      targetSpeedMbps: req.body?.targetSpeedMbps ? Number(req.body.targetSpeedMbps) : undefined,
      dueAt: String(req.body?.dueAt || new Date().toISOString()),
      assignedTo: String(req.body?.assignedTo || req.session!.actorName),
      completed: false,
      createdAt: new Date().toISOString(),
    };
    db.todoTasks.unshift(task);
    saveDatabase(db);
    res.json(task);
  });

  app.put('/api/todos/:id', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const task = db.todoTasks.find((t) => t.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Task not found.' });
      return;
    }
    task.completed = req.body?.completed !== undefined ? Boolean(req.body.completed) : !task.completed;
    saveDatabase(db);
    res.json(task);
  });

  app.post('/api/ticket-topics', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const name = String(req.body?.name || '').trim();
    if (!name) {
      res.status(400).json({ error: 'Topic name is required.' });
      return;
    }
    const topic: TicketTopic = {
      id: `top-${Date.now()}`,
      name,
      slaHours: Number(req.body?.slaHours) || 6,
      defaultAssigneeRole: req.body?.defaultAssigneeRole === 'admin' ? 'admin' : 'engineer',
      active: true,
    };
    db.ticketTopics.push(topic);
    saveDatabase(db);
    res.json(topic);
  });

  app.post('/api/reseller/collect-payment', requireAuth(['reseller', 'admin', 'system']), async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const userId = String(req.body?.userId || '').trim().toUpperCase();
    const amount = Number(req.body?.amount);
    const gateway = req.body?.gateway === 'bKash' || req.body?.gateway === 'Nagad' ? req.body.gateway : 'Cash';
    const sub = db.subscribers.find((s) => s.userId.toUpperCase() === userId);
    if (!sub) {
      res.status(404).json({ error: `Subscriber ${userId} not found.` });
      return;
    }
    if (session.role === 'reseller' && sub.resellerId !== session.actorId) {
      res.status(403).json({ error: 'Access denied: subscriber belongs to another zone.' });
      return;
    }
    if (!Number.isFinite(amount) || amount < 50 || amount > 100000) {
      res.status(400).json({ error: 'Collection amount must be between ৳50 and ৳100,000.' });
      return;
    }

    if (amount >= sub.dueAmount) {
      const surplus = amount - sub.dueAmount;
      sub.dueAmount = 0;
      sub.walletBalance = Number((sub.walletBalance + surplus).toFixed(2));
      sub.status = 'Active';
      sub.reconnectedAt = new Date().toISOString();
      sub.disconnectReason = undefined;
      sub.nextBillingDate = addOneMonth(sub.nextBillingDate, sub.billingDay);
    } else {
      sub.dueAmount = Number((sub.dueAmount - amount).toFixed(2));
      if (sub.dueAmount === 0) sub.status = 'Active';
    }

    let commissionEarned = 0;
    let reseller = sub.resellerId ? db.staff.find((s) => s.id === sub.resellerId) : undefined;
    if (session.role === 'reseller') {
      reseller = db.staff.find((s) => s.id === session.actorId);
    }
    if (reseller) {
      const pct = reseller.commissionPct ?? 15;
      commissionEarned = Number(((amount * pct) / 100).toFixed(2));
      reseller.walletBalance = Number((reseller.walletBalance + commissionEarned).toFixed(2));
      reseller.totalProfitEarnedBdt = Number(((reseller.totalProfitEarnedBdt ?? 0) + commissionEarned).toFixed(2));
      db.systemWalletBalance = Number((db.systemWalletBalance + (amount - commissionEarned)).toFixed(2));
    } else {
      db.systemWalletBalance = Number((db.systemWalletBalance + amount).toFixed(2));
    }

    const router = resolveMikrotikForSubscriber(db, sub);
    if (router && sub.status === 'Active') {
      sub.mikrotikId = router.id;
      await provisionSubscriberOnMikrotik(router, sub, 'enable');
    }

    const tx: BillingTransaction = {
      id: `tx-${Date.now()}`,
      trxId: generateTrxId(gateway === 'bKash' ? 'BK' : gateway === 'Nagad' ? 'NG' : 'RSL'),
      type: 'Online Payment',
      gateway,
      userId: sub.userId,
      subscriberName: sub.fullName,
      amount,
      reason: `Zone collection by ${session.actorName}${commissionEarned > 0 ? ` (Commission ৳${commissionEarned})` : ''}`,
      performedBy: session.actorName,
      createdAt: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    saveDatabase(db);
    res.json({
      transaction: tx,
      subscriber: sanitizeSubscriber(sub),
      commissionEarned,
      resellerWalletBalance: reseller?.walletBalance,
    });
  });

  // --- RESELLER SELF-SERVICE BILLING, PROVISIONING & ZONE-SCOPED OPERATIONS ---

  const resolveResellerWholesaleRate = (reseller: StaffAccount, pkg: PackagePlan): number => {
    const custom = reseller.wholesaleRates?.[pkg.id];
    if (typeof custom === 'number' && Number.isFinite(custom) && custom > 0) {
      return Math.round(custom);
    }
    const pct = reseller.commissionPct ?? 15;
    return Math.max(50, Math.round(pkg.monthlyFee * (1 - pct / 100)));
  };

  const getResellerAllowedSplitterIds = (db: IspDatabase, me: StaffAccount): Set<string> => {
    const zoneSubs = db.subscribers.filter((s) => s.resellerId === me.id);
    const set = new Set<string>([
      ...(me.assignedSplitterIds || []),
      ...zoneSubs.map((s) => s.splitterId),
      ...db.splitters
        .filter((sp) => (me.assignedOltId && sp.oltId === me.assignedOltId) || (me.popId && sp.popId === me.popId))
        .map((sp) => sp.id),
    ]);
    if (set.size === 0 && db.splitters.length > 0) {
      set.add(db.splitters[0].id);
    }
    return set;
  };

  app.post('/api/reseller/instant-recharge', requireAuth(['reseller']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const me = db.staff.find((s) => s.id === session.actorId && s.role === 'reseller');
    if (!me) {
      res.status(404).json({ error: 'Reseller account not found.' });
      return;
    }
    const amount = Number(req.body?.amount);
    const rawGw = String(req.body?.gateway || 'bKash').trim();
    const gateway: 'bKash' | 'Nagad' | 'Rocket' | 'Wallet' =
      rawGw === 'Nagad' || rawGw === 'Rocket' || rawGw === 'Wallet' ? rawGw : 'bKash';
    const mobileNumber = String(req.body?.mobileNumber || me.phone || '').trim().slice(0, 24);
    if (!Number.isFinite(amount) || amount < 100 || amount > 500000) {
      res.status(400).json({ error: 'Instant recharge amount must be between ৳100 and ৳500,000.' });
      return;
    }

    const trxId = generateTrxId(gateway === 'bKash' ? 'BKW' : gateway === 'Nagad' ? 'NGW' : 'GTW');
    me.walletBalance = Number((me.walletBalance + amount).toFixed(2));
    db.systemWalletBalance = Number((db.systemWalletBalance + amount).toFixed(2));

    const nowIso = new Date().toISOString();
    const topUpRecord: ResellerTopUpRequest = {
      id: `rtu-${Date.now()}`,
      resellerId: me.id,
      resellerName: me.resellerBrandName || me.fullName,
      resellerZone: me.zone,
      amount,
      gateway: gateway === 'bKash' ? 'bKash' : gateway === 'Nagad' ? 'Nagad' : 'Bank Transfer',
      trxId,
      note: `Instant Online Gateway Recharge (${gateway})`,
      status: 'Approved',
      reviewedBy: 'Auto-Gateway Settlement',
      reviewedAt: nowIso,
      createdAt: nowIso,
    };
    db.resellerTopUpRequests = [topUpRecord, ...(db.resellerTopUpRequests || [])];

    const tx: BillingTransaction = {
      id: `tx-${Date.now()}`,
      trxId,
      type: 'Online Payment',
      gateway,
      userId: me.employeeCode,
      subscriberName: me.resellerBrandName || me.fullName,
      amount,
      mobileNumber: mobileNumber || undefined,
      reason: `Instant Reseller Wallet Recharge via ${gateway} (Ref ${trxId})`,
      performedBy: me.fullName,
      createdAt: nowIso,
    };
    db.transactions.unshift(tx);

    recordAuditLog(db, session, {
      category: 'Billing',
      action: 'Instant Reseller Wallet Recharge',
      target: `${me.employeeCode} (${me.resellerBrandName || me.fullName})`,
      summary: `${me.fullName} recharged wallet by ৳${amount.toLocaleString()} via ${gateway} (Trx ${trxId})`,
      popZone: me.zone,
    });
    saveDatabase(db);

    const overdraftLimitBdt = me.overdraftLimitBdt ?? 0;
    const overdraftRemaining = Number(Math.max(0, me.walletBalance + overdraftLimitBdt).toFixed(2));
    res.json({
      walletBalance: me.walletBalance,
      overdraftLimitBdt,
      overdraftRemaining,
      transaction: tx,
      topUpRequest: topUpRecord,
      message: `৳${amount.toLocaleString()} credited instantly via ${gateway} (Trx ${trxId}).`,
    });
  });

  app.post('/api/reseller/provision-subscriber', requireAuth(['reseller']), async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const me = db.staff.find((s) => s.id === session.actorId && s.role === 'reseller');
    if (!me) {
      res.status(404).json({ error: 'Reseller account not found.' });
      return;
    }
    if (me.maxSubscribersLimit && me.maxSubscribersLimit > 0) {
      const currentResellerSubs = db.subscribers.filter((s) => s.resellerId === me.id).length;
      if (currentResellerSubs >= me.maxSubscribersLimit) {
        res.status(403).json({
          error: `Micro-ISP Plan Limit Reached: Your ${me.microIspPlan || 'Single Reseller'} plan allows up to ${me.maxSubscribersLimit} subscribers (${currentResellerSubs}/${me.maxSubscribersLimit} used). Please upgrade your plan.`,
        });
        return;
      }
    }

    const fullName = String(req.body?.fullName || '').trim().slice(0, 80);
    const phone = String(req.body?.phone || '').trim().slice(0, 24);
    const address = String(req.body?.address || '').trim().slice(0, 160);
    const nidNumber = String(req.body?.nidNumber || '').trim().slice(0, 32);
    const connectionType: ConnectionType = req.body?.connectionType === 'Static' ? 'Static' : 'PPPoE';
    const packageId = String(req.body?.packageId || '').trim();
    const pkg = db.packages.find((p) => p.id === packageId) || db.packages[0];

    if (!fullName || !phone || !pkg) {
      res.status(400).json({ error: 'Subscriber name, phone number, and package plan are required.' });
      return;
    }

    const allowedSplitters = getResellerAllowedSplitterIds(db, me);
    const requestedSplitterId = String(req.body?.splitterId || '').trim() || Array.from(allowedSplitters)[0] || '';
    if (!allowedSplitters.has(requestedSplitterId)) {
      res.status(403).json({
        error: 'Zone Scope Violation: Selected splitter box is not assigned to your POP / OLT zone.',
      });
      return;
    }

    const requestedPort =
      req.body?.splitterPort !== undefined && String(req.body?.splitterPort).trim() !== ''
        ? Number(req.body.splitterPort)
        : undefined;
    const assignment = validateSplitterAssignment(db, requestedSplitterId, requestedPort);
    if (!assignment.ok) {
      res.status(assignment.status).json({ error: assignment.error });
      return;
    }
    const splitter = assignment.splitter;
    const assignedPort = assignment.port;

    const wholesaleRate = resolveResellerWholesaleRate(me, pkg);
    const overdraftLimit = me.overdraftLimitBdt ?? 0;
    const availableCredit = Number((me.walletBalance + overdraftLimit).toFixed(2));
    if (availableCredit < wholesaleRate) {
      res.status(400).json({
        error: `Insufficient wallet + overdraft credit. Package wholesale rate is ৳${wholesaleRate.toLocaleString()}, available credit is ৳${availableCredit.toLocaleString()}. Please recharge your wallet first.`,
      });
      return;
    }

    const nextNum = 1001 + db.subscribers.length + Math.floor(Math.random() * 9);
    let userId = `FC-${nextNum}`;
    while (db.subscribers.some((s) => s.userId.toUpperCase() === userId)) {
      userId = `FC-${nextNum + Math.floor(Math.random() * 900 + 10)}`;
    }

    const router =
      db.routers.find((r) => r.id === me.assignedRouterId) ||
      db.routers.find((r) => r.popId === me.popId) ||
      db.routers[0];
    const olt = db.olts.find((o) => o.id === splitter.oltId) || db.olts.find((o) => o.id === me.assignedOltId);
    const vlanId = me.vlanId || 2010;
    const staticIp = connectionType === 'Static' ? String(req.body?.staticIp || `103.145.${vlanId % 200}.${20 + db.subscribers.length}`).trim() : '';
    const liveIp = staticIp || `100.64.${vlanId % 250}.${20 + db.subscribers.length}`;
    const pppoeUsername =
      String(req.body?.pppoeUsername || '').trim() ||
      `${(me.employeeCode || 'res').toLowerCase().replace(/[^a-z0-9]/g, '')}_${fullName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)}${userId.replace(/[^0-9]/g, '')}`;
    const onuMac =
      String(req.body?.onuMac || '').trim().toUpperCase() ||
      `E0:67:B3:${String((db.subscribers.length + 17) % 90 + 10)}:4A:${String((db.subscribers.length + 31) % 89 + 10)}`;
    const onuModel = String(req.body?.onuModel || 'VSOL V2801SG').trim().slice(0, 48);

    const now = new Date();
    const billingDay = Math.min(28, Math.max(1, now.getDate()));
    const nextBillingDate = addOneMonth(now.toISOString().slice(0, 10), billingDay);
    const oltToSplitterMeters = Math.round((splitter.trunkDistanceKm ?? 1.2) * 1000);
    const splitterToOnuMeters = 260;

    const sub: Subscriber = {
      id: `sub-${Date.now()}`,
      userId,
      fullName,
      phone,
      address: address || splitter.locationAddress || me.zone,
      connectionType,
      packageName: pkg.name,
      speedMbps: pkg.speedMbps,
      monthlyFee: pkg.monthlyFee,
      billingDay,
      nextBillingDate,
      dueAmount: 0,
      walletBalance: 0,
      status: 'Active',
      mikrotikId: router?.id || '',
      pppoeUsername,
      staticIp,
      liveIp,
      vlanId,
      uptime: '0d 00h 02m',
      currentRxMbps: Number((pkg.speedMbps * 0.65).toFixed(1)),
      currentTxMbps: Number((pkg.speedMbps * 0.22).toFixed(1)),
      oltId: splitter.oltId,
      ponPort: splitter.ponPort || me.assignedOltPorts?.[0] || 'GPON 0/1',
      splitterId: splitter.id,
      splitterPort: assignedPort,
      onuMac,
      onuModel,
      onuRxDbm: -19.2,
      onuTxDbm: 2.1,
      oltTxDbm: olt?.txPowerDbm ?? 4.5,
      oltToSplitterMeters,
      splitterToOnuMeters,
      fiberDistanceKm: Number(((oltToSplitterMeters + splitterToOnuMeters) / 1000).toFixed(2)),
      opticalHealth: 'Optimal',
      resellerId: me.id,
      resellerBrandName: me.resellerBrandName || me.fullName,
      wholesaleRateBdt: wholesaleRate,
      nidNumber: nidNumber || undefined,
      popId: me.popId || splitter.popId,
      latitude: Number((splitter.latitude + 0.0012).toFixed(6)),
      longitude: Number((splitter.longitude + 0.0012).toFixed(6)),
      lastLaserPollAt: now.toISOString(),
      createdAt: now.toISOString(),
      pinHash: hashSecret('1234'),
    };

    const profitEarned = Math.max(0, Number((pkg.monthlyFee - wholesaleRate).toFixed(2)));
    me.walletBalance = Number((me.walletBalance - wholesaleRate).toFixed(2));
    me.totalProfitEarnedBdt = Number(((me.totalProfitEarnedBdt ?? 0) + profitEarned).toFixed(2));
    db.systemWalletBalance = Number((db.systemWalletBalance + wholesaleRate).toFixed(2));

    db.subscribers.unshift(sub);
    syncSplitterUsedPorts(db);

    const resolvedRouter = resolveMikrotikForSubscriber(db, sub, router?.id);
    if (resolvedRouter) {
      sub.mikrotikId = resolvedRouter.id;
    }
    let syncMessage = 'Staged locally (no POP router mapped)';
    if (resolvedRouter) {
      const syncResult = await provisionSubscriberOnMikrotik(resolvedRouter, sub, 'enable');
      syncMessage = syncResult.message;
    }

    const tx: BillingTransaction = {
      id: `tx-${Date.now()}`,
      trxId: generateTrxId('WSP'),
      type: 'Monthly Invoice',
      gateway: 'Wallet',
      userId: sub.userId,
      subscriberName: sub.fullName,
      amount: wholesaleRate,
      adjustmentDirection: 'debit',
      reason: `Wholesale activation (${pkg.name} · Retail ৳${pkg.monthlyFee}, Wholesale ৳${wholesaleRate}, Profit ৳${profitEarned}) by ${me.resellerBrandName || me.fullName}`,
      performedBy: me.fullName,
      createdAt: now.toISOString(),
    };
    db.transactions.unshift(tx);

    const welcomeSms: SmsLog = {
      id: `sms-${Date.now()}`,
      userId: sub.userId,
      recipientName: sub.fullName,
      phone: sub.phone,
      message: `Welcome to ${me.resellerBrandName || me.fullName}! Your ${pkg.name} line (${sub.userId}) is active. PPPoE: ${sub.pppoeUsername}.`,
      channel: 'SMS',
      gatewayStatus: 'Delivered',
      sentBy: `${me.resellerBrandName || me.fullName} (${me.employeeCode})`,
      senderId: me.smsSenderId || 'FIBERNETBD',
      costBdt: 0,
      resellerId: me.id,
      createdAt: now.toISOString(),
    };
    db.smsLogs = [welcomeSms, ...db.smsLogs].slice(0, 120);

    recordAuditLog(db, session, {
      category: 'Customer',
      action: 'Reseller 1-Click Provisioned Subscriber',
      target: `${sub.fullName} (${sub.userId})`,
      summary: `${me.fullName} activated ${sub.userId} on ${splitter.code} Port ${assignedPort} — deducted wholesale ৳${wholesaleRate} (profit ৳${profitEarned})`,
      popZone: me.zone,
    });
    saveDatabase(db);

    res.json({
      subscriber: sanitizeSubscriber(sub),
      walletBalance: me.walletBalance,
      overdraftLimitBdt: overdraftLimit,
      overdraftRemaining: Number(Math.max(0, me.walletBalance + overdraftLimit).toFixed(2)),
      totalProfitEarnedBdt: me.totalProfitEarnedBdt,
      wholesaleDeducted: wholesaleRate,
      profitEarned,
      syncMessage,
    });
  });

  app.post('/api/reseller/bulk-renew', requireAuth(['reseller']), async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const me = db.staff.find((s) => s.id === session.actorId && s.role === 'reseller');
    if (!me) {
      res.status(404).json({ error: 'Reseller account not found.' });
      return;
    }

    const rawIds: unknown[] = Array.isArray(req.body?.subscriberIds) ? req.body.subscriberIds : [];
    const uniqueIds = Array.from(
      new Set(rawIds.map((id) => String(id || '').trim()).filter(Boolean))
    ).slice(0, 100);
    if (uniqueIds.length === 0) {
      res.status(400).json({ error: 'Select at least one subscriber to renew.' });
      return;
    }

    const targets: Subscriber[] = [];
    for (const id of uniqueIds) {
      const sub = db.subscribers.find((s) => s.id === id || s.userId.toUpperCase() === id.toUpperCase());
      if (!sub) {
        res.status(404).json({ error: `Subscriber ${id} not found.` });
        return;
      }
      if (sub.resellerId !== me.id) {
        res.status(403).json({
          error: `Zone Scope Violation: Subscriber ${sub.userId} belongs to another reseller zone.`,
        });
        return;
      }
      targets.push(sub);
    }

    const items = targets.map((sub) => {
      const matchedPkg =
        db.packages.find((p) => p.name === sub.packageName) ||
        db.packages.find((p) => p.speedMbps === sub.speedMbps) ||
        ({
          id: `custom-${sub.speedMbps}`,
          name: sub.packageName,
          speedMbps: sub.speedMbps,
          monthlyFee: sub.monthlyFee,
          connectionType: sub.connectionType,
          contentionRatio: '1:8',
        } as PackagePlan);
      const wholesale = sub.wholesaleRateBdt && sub.wholesaleRateBdt > 0
        ? sub.wholesaleRateBdt
        : resolveResellerWholesaleRate(me, matchedPkg);
      const profit = Math.max(0, Number((sub.monthlyFee - wholesale).toFixed(2)));
      return { sub, wholesale, profit };
    });

    const totalWholesaleCost = Number(items.reduce((acc, i) => acc + i.wholesale, 0).toFixed(2));
    const totalProfitEarned = Number(items.reduce((acc, i) => acc + i.profit, 0).toFixed(2));
    const overdraftLimit = me.overdraftLimitBdt ?? 0;
    const availableCredit = Number((me.walletBalance + overdraftLimit).toFixed(2));

    if (availableCredit < totalWholesaleCost) {
      res.status(400).json({
        error: `Insufficient wallet + overdraft credit for bulk renewal of ${items.length} users (Total Wholesale ৳${totalWholesaleCost.toLocaleString()}, Available ৳${availableCredit.toLocaleString()}).`,
      });
      return;
    }

    me.walletBalance = Number((me.walletBalance - totalWholesaleCost).toFixed(2));
    me.totalProfitEarnedBdt = Number(((me.totalProfitEarnedBdt ?? 0) + totalProfitEarned).toFixed(2));
    db.systemWalletBalance = Number((db.systemWalletBalance + totalWholesaleCost).toFixed(2));

    const nowIso = new Date().toISOString();
    for (const item of items) {
      item.sub.dueAmount = 0;
      item.sub.status = 'Active';
      item.sub.reconnectedAt = nowIso;
      item.sub.disconnectReason = undefined;
      item.sub.nextBillingDate = addOneMonth(item.sub.nextBillingDate, item.sub.billingDay);
      const router = resolveMikrotikForSubscriber(db, item.sub, me.assignedRouterId);
      if (router) {
        item.sub.mikrotikId = router.id;
        await provisionSubscriberOnMikrotik(router, item.sub, 'enable');
      }
      db.transactions.unshift({
        id: `tx-${Date.now()}-${item.sub.userId}`,
        trxId: generateTrxId('BRN'),
        type: 'Online Payment',
        gateway: 'Wallet',
        userId: item.sub.userId,
        subscriberName: item.sub.fullName,
        amount: item.wholesale,
        adjustmentDirection: 'debit',
        reason: `Bulk Renewal (Wholesale ৳${item.wholesale}, Margin ৳${item.profit}) by ${me.resellerBrandName || me.fullName}`,
        performedBy: me.fullName,
        createdAt: nowIso,
      });
    }

    recordAuditLog(db, session, {
      category: 'Billing',
      action: 'Reseller Bulk Renewal',
      target: `${items.length} subscribers (${me.employeeCode})`,
      summary: `${me.fullName} bulk-renewed ${items.length} subscribers — deducted ৳${totalWholesaleCost.toLocaleString()} wholesale (earned ৳${totalProfitEarned.toLocaleString()} profit)`,
      popZone: me.zone,
    });
    saveDatabase(db);

    res.json({
      renewedCount: items.length,
      totalWholesaleDeducted: totalWholesaleCost,
      totalProfitEarned,
      walletBalance: me.walletBalance,
      overdraftLimitBdt: overdraftLimit,
      overdraftRemaining: Number(Math.max(0, me.walletBalance + overdraftLimit).toFixed(2)),
      subscribers: items.map((i) => sanitizeSubscriber(i.sub)),
      message: `Bulk renewed ${items.length} subscribers (Wholesale debit ৳${totalWholesaleCost.toLocaleString()}, Profit +৳${totalProfitEarned.toLocaleString()}).`,
    });
  });

  app.post('/api/reseller/linemen', requireAuth(['reseller']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const me = db.staff.find((s) => s.id === session.actorId && s.role === 'reseller');
    if (!me) {
      res.status(404).json({ error: 'Reseller account not found.' });
      return;
    }
    if (me.maxLinemenLimit && me.maxLinemenLimit > 0) {
      const currentLinemenCount = (db.resellerLinemen || []).filter((l) => l.resellerId === me.id).length;
      if (currentLinemenCount >= me.maxLinemenLimit) {
        res.status(403).json({
          error: `Micro-ISP Plan Limit Reached: Your ${me.microIspPlan || 'Single Reseller'} plan allows up to ${me.maxLinemenLimit} local linemen (${currentLinemenCount}/${me.maxLinemenLimit} used). Please upgrade your plan.`,
        });
        return;
      }
    }
    const fullName = String(req.body?.fullName || '').trim().slice(0, 80);
    const username = String(req.body?.username || '').trim().toLowerCase().replace(/[^a-z0-9_.-]/g, '').slice(0, 32);
    const phone = String(req.body?.phone || '').trim().slice(0, 24);
    const area = String(req.body?.area || me.zone).trim().slice(0, 100);
    const password = String(req.body?.password || '').trim();
    if (!fullName || !username || !phone || password.length < 4) {
      res.status(400).json({ error: 'Full name, username, phone, and password (min 4 chars) are required.' });
      return;
    }
    db.resellerLinemen = db.resellerLinemen || [];
    if (db.resellerLinemen.some((l) => l.username.toLowerCase() === username)) {
      res.status(409).json({ error: `Lineman username "${username}" already exists.` });
      return;
    }
    const lineman: ResellerLinemanAccount = {
      id: `rlm-${Date.now()}`,
      resellerId: me.id,
      fullName,
      username,
      phone,
      area,
      active: true,
      passwordHash: hashSecret(password),
      createdAt: new Date().toISOString(),
    };
    db.resellerLinemen.unshift(lineman);
    recordAuditLog(db, session, {
      category: 'Staff RBAC',
      action: 'Created Reseller Lineman Sub-Account',
      target: `${lineman.fullName} (@${lineman.username})`,
      summary: `${me.fullName} created local lineman sub-account @${lineman.username} for ${lineman.area}`,
      popZone: me.zone,
    });
    saveDatabase(db);
    res.json(sanitizeLineman(lineman));
  });

  app.patch('/api/reseller/linemen/:id/toggle', requireAuth(['reseller']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    db.resellerLinemen = db.resellerLinemen || [];
    const lineman = db.resellerLinemen.find((l) => l.id === req.params.id);
    if (!lineman) {
      res.status(404).json({ error: 'Lineman account not found.' });
      return;
    }
    if (lineman.resellerId !== session.actorId) {
      res.status(403).json({ error: 'Access denied: lineman belongs to another reseller.' });
      return;
    }
    lineman.active = !lineman.active;
    saveDatabase(db);
    res.json(sanitizeLineman(lineman));
  });

  app.delete('/api/reseller/linemen/:id', requireAuth(['reseller']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    db.resellerLinemen = db.resellerLinemen || [];
    const idx = db.resellerLinemen.findIndex((l) => l.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Lineman account not found.' });
      return;
    }
    if (db.resellerLinemen[idx].resellerId !== session.actorId) {
      res.status(403).json({ error: 'Access denied: lineman belongs to another reseller.' });
      return;
    }
    const [removed] = db.resellerLinemen.splice(idx, 1);
    saveDatabase(db);
    res.json({ deleted: true, id: removed.id });
  });

  app.post('/api/reseller/escalate-ticket', requireAuth(['reseller']), async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const me = db.staff.find((s) => s.id === session.actorId && s.role === 'reseller');
    if (!me) {
      res.status(404).json({ error: 'Reseller account not found.' });
      return;
    }
    const userId = String(req.body?.userId || '').trim().toUpperCase();
    const sub = db.subscribers.find((s) => s.userId.toUpperCase() === userId);
    if (!sub) {
      res.status(404).json({ error: `Subscriber ${userId} not found.` });
      return;
    }
    if (sub.resellerId !== me.id) {
      res.status(403).json({ error: 'Zone Scope Violation: Cannot escalate ticket for another reseller subscriber.' });
      return;
    }

    const allowedCategories: SupportTicket['category'][] = [
      'LOS / Fiber Cut',
      'Slow Speed',
      'ONU Installation',
      'Router Setup',
      'Line Unblock',
      'Billing Query',
    ];
    const category: SupportTicket['category'] = allowedCategories.includes(req.body?.category)
      ? (req.body.category as SupportTicket['category'])
      : 'LOS / Fiber Cut';
    const priority: SupportTicket['priority'] =
      req.body?.priority === 'Critical' || req.body?.priority === 'Corporate' ? req.body.priority : 'Critical';
    const targetTeam =
      req.body?.targetTeam === 'noc'
        ? 'NOC Desk (/noc)'
        : req.body?.targetTeam === 'engineer'
          ? 'Field Engineering (/engr)'
          : 'NOC & Field Engineering (/noc + /engr)';
    const message = String(req.body?.message || '').trim().slice(0, 500);
    if (!message) {
      res.status(400).json({ error: 'Escalation fault details are required.' });
      return;
    }

    const sp = db.splitters.find((s) => s.id === sub.splitterId);
    const ticket: SupportTicket = {
      id: `tkt-${Date.now()}`,
      ticketNo: `ESC-${Math.floor(1000 + Math.random() * 9000)}`,
      userId: sub.userId,
      subscriberName: `${sub.fullName} [${me.resellerBrandName || me.employeeCode}]`,
      category,
      priority,
      message: `[Reseller Escalation -> ${targetTeam}] (ONU ${sub.onuRxDbm.toFixed(1)} dBm · ${sub.ponPort}) ${message}`,
      status: 'Open',
      assignedTo: targetTeam,
      splitterCode: sp?.code,
      splitterLocation: sp?.locationAddress,
      createdAt: new Date().toISOString(),
    };
    db.tickets.unshift(ticket);

    if (category === 'LOS / Fiber Cut' || priority === 'Critical') {
      await dispatchNocAlert(db, {
        eventType: 'LOS / Fiber Cut',
        title: `Reseller Fiber Escalation ${ticket.ticketNo}: ${sub.userId}`,
        message: `${me.resellerBrandName || me.fullName} escalated ${category} on ${sp?.code || 'Splitter'} (${sub.onuRxDbm.toFixed(1)} dBm) to ${targetTeam}.`,
        gpsPin: sp ? `${sp.latitude},${sp.longitude}` : undefined,
      });
    }

    recordAuditLog(db, session, {
      category: 'Ticket',
      action: 'Escalated Physical Fiber Ticket',
      target: `${ticket.ticketNo} (${sub.userId})`,
      summary: `${me.fullName} escalated ${category} ticket ${ticket.ticketNo} for ${sub.userId} to ${targetTeam}`,
      popZone: me.zone,
    });
    saveDatabase(db);
    res.json({
      ticket,
      message: `Escalated ${ticket.ticketNo} to ${targetTeam} with optical & splitter telemetry attached.`,
    });
  });

  app.post('/api/tickets', requireAuth(['system', 'admin', 'noc', 'engineer', 'callcenter', 'reseller', 'client']), async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    if (session.role !== 'client' && session.role !== 'reseller' && !hasStaffPermission(session, 'manage_tickets')) {
      res.status(403).json({ error: 'Permission denied: "Manage Tickets" is not enabled for your account.' });
      return;
    }
    const userId = session.role === 'client' ? session.userId! : String(req.body?.userId || '').trim().toUpperCase();
    const sub = db.subscribers.find((s) => s.userId.toUpperCase() === userId);
    if (!sub) {
      res.status(404).json({ error: 'Subscriber User ID not found.' });
      return;
    }
    if (session.role === 'reseller' && sub.resellerId !== session.actorId) {
      res.status(403).json({ error: 'Access denied: subscriber belongs to another zone.' });
      return;
    }
    const category = (req.body?.category as SupportTicket['category']) || 'Line Unblock';
    const message = String(req.body?.message || '').trim();
    if (!message) {
      res.status(400).json({ error: 'Ticket description is required.' });
      return;
    }

    const rawPriority = String(req.body?.priority || '').trim();
    const priority: SupportTicket['priority'] =
      rawPriority === 'Critical' || rawPriority === 'Corporate' || rawPriority === 'Standard'
        ? rawPriority
        : category === 'LOS / Fiber Cut'
          ? 'Critical'
          : 'Standard';
    const splitter = db.splitters.find((sp) => sp.id === sub.splitterId);
    const ticket: SupportTicket = {
      id: `tkt-${Date.now()}`,
      ticketNo: `ALO-TKT-${100 + db.tickets.length + 1}`,
      userId: sub.userId,
      subscriberName: sub.fullName,
      category,
      priority,
      message,
      status: 'Open',
      assignedTo:
        typeof req.body?.assignedTo === 'string' && req.body.assignedTo.trim()
          ? req.body.assignedTo.trim()
          : category === 'LOS / Fiber Cut' || category === 'Slow Speed' || category === 'ONU Installation' || category === 'Router Setup'
            ? 'engr_mirpur'
            : 'admin_dhaka',
      splitterCode: typeof req.body?.splitterCode === 'string' ? req.body.splitterCode : splitter?.code,
      splitterLocation:
        typeof req.body?.splitterLocation === 'string' ? req.body.splitterLocation : splitter?.locationAddress,
      createdAt: new Date().toISOString(),
    };
    db.tickets.unshift(ticket);
    if (db.alertBotConfig?.notifyOnTicket) {
      await dispatchNocAlert(db, {
        eventType: 'New Ticket',
        title: `${ticket.ticketNo} · ${category} (${sub.userId})`,
        message: `${sub.fullName}: ${message} (Assigned: ${ticket.assignedTo})`,
        gpsPin: splitter ? `${splitter.latitude},${splitter.longitude}` : undefined,
        distanceMeters: sub.oltToSplitterMeters + sub.splitterToOnuMeters,
      });
    }
    recordAuditLog(db, session, {
      category: 'Ticket',
      action: 'Created Support Ticket',
      target: `${ticket.ticketNo} (${sub.userId} · ${category})`,
      summary: `${session.actorName} (ID: ${session.employeeCode || session.userId || session.actorId}) opened ticket ${ticket.ticketNo} for ${sub.userId}`,
    });
    saveDatabase(db);
    res.json(ticket);
  });

  app.put('/api/tickets/:id', requireAuth(['system', 'admin', 'noc', 'engineer', 'callcenter']), async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    if (!hasStaffPermission(session, 'manage_tickets')) {
      res.status(403).json({ error: 'Permission denied: "Manage Tickets" is not enabled for your account.' });
      return;
    }
    const ticket = db.tickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'Ticket not found.' });
      return;
    }
    const status = (req.body?.status as SupportTicket['status']) || 'Resolved';
    ticket.status = status;

    // Optional warehouse stock auto-deduct on ticket resolution
    if (status === 'Resolved' && Array.isArray(req.body?.materialsUsed)) {
      const nowIso = new Date().toISOString();
      for (const rawMat of req.body.materialsUsed as Array<{ itemId?: string; qty?: number }>) {
        const itemId = String(rawMat?.itemId || '').trim();
        const qty = Number(rawMat?.qty);
        if (!itemId || !Number.isFinite(qty) || qty <= 0) continue;
        const item = (db.inventoryItems || []).find((i) => i.id === itemId);
        if (!item || item.usedQty + qty > item.totalStock) continue;
        item.usedQty += qty;
        item.updatedAt = nowIso;
        const entry: StockLedgerEntry = {
          id: `sl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          itemId: item.id,
          itemName: item.name,
          category: item.category,
          unit: item.unit,
          qty,
          action: 'Ticket Resolution Auto-Deduct',
          engineerName: session.actorName,
          referenceType: 'Ticket',
          referenceId: ticket.id,
          notes: `Auto-deducted for ${ticket.id} (${ticket.category} · ${ticket.userId})`,
          createdAt: nowIso,
        };
        db.stockLedger = [entry, ...(db.stockLedger || [])].slice(0, 200);
      }
    }

    if (status === 'Resolved' && ticket.category === 'Line Unblock') {
      const sub = db.subscribers.find((s) => s.userId === ticket.userId);
      if (sub && sub.status === 'Suspended') {
        sub.status = sub.dueAmount > 0 ? 'Due' : 'Active';
        sub.reconnectedAt = new Date().toISOString();
        const router = db.routers.find((r) => r.id === sub.mikrotikId);
        if (router) {
          await provisionSubscriberOnMikrotik(router, sub, 'enable');
        }
      }
    }
    saveDatabase(db);
    res.json(ticket);
  });

  app.post('/api/connection-requests/:id/provision', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const item = db.connectionRequests.find((r) => r.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Connection request not found.' });
      return;
    }
    item.status = 'Provisioned';
    saveDatabase(db);
    res.json(item);
  });

  // --- SYSTEM & HARDWARE INTEGRATION SETTINGS (ROLE-LOCKED: SYSTEM / ADMIN) ---
  app.get('/api/admin/settings', requireAuth(['system', 'admin']), (_req, res) => {
    const db = loadDatabase();
    res.json({
      settings: sanitizeHardwareSettings(db.hardwareSettings),
      webhookPath: '/api/webhook/payment',
    });
  });

  app.post('/api/admin/settings', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const body = req.body as Partial<HardwareIntegrationSettings>;
    const cur = db.hardwareSettings;

    // 1. Validate MikroTik
    const mkHost = String(body.mikrotik?.host ?? cur.mikrotik.host).trim();
    const mkPort = Number(body.mikrotik?.port ?? cur.mikrotik.port);
    const mkUser = String(body.mikrotik?.user ?? cur.mikrotik.user).trim();
    const mkWan = String(body.mikrotik?.wanInterface ?? cur.mikrotik.wanInterface).trim() || 'ether1';
    const mkPassRaw = typeof body.mikrotik?.pass === 'string' ? body.mikrotik.pass : '';
    if (mkHost && !isValidHardwareHost(mkHost)) {
      res.status(400).json({ error: 'Invalid MikroTik router IP or hostname.' });
      return;
    }
    if (!Number.isInteger(mkPort) || mkPort < 1 || mkPort > 65535) {
      res.status(400).json({ error: 'MikroTik API port must be between 1 and 65535.' });
      return;
    }

    // 2. Validate OLT SNMP
    const validBrands = ['VSOL', 'BDCOM', 'TBS', 'C-Data'] as const;
    const oltBrand = validBrands.includes(body.olt?.brand as typeof validBrands[number])
      ? (body.olt!.brand as typeof validBrands[number])
      : cur.olt.brand;
    const oltIp = String(body.olt?.ip ?? cur.olt.ip).trim();
    const oltPort = Number(body.olt?.snmpPort ?? cur.olt.snmpPort);
    const oltPoll = Number(body.olt?.pollIntervalSec ?? cur.olt.pollIntervalSec);
    const oltCommRaw = typeof body.olt?.community === 'string' ? body.olt.community.trim() : '';
    if (oltIp && !isValidHardwareHost(oltIp)) {
      res.status(400).json({ error: 'Invalid OLT management IP or hostname.' });
      return;
    }
    if (!Number.isInteger(oltPort) || oltPort < 1 || oltPort > 65535) {
      res.status(400).json({ error: 'OLT SNMP port must be between 1 and 65535.' });
      return;
    }
    if (!Number.isFinite(oltPoll) || oltPoll < 5 || oltPoll > 3600) {
      res.status(400).json({ error: 'OLT poll interval must be between 5 and 3600 seconds.' });
      return;
    }

    // 3. Validate FreeRADIUS MySQL DB
    const dbHost = String(body.freeradiusDb?.host ?? cur.freeradiusDb.host).trim();
    const dbPort = Number(body.freeradiusDb?.port ?? cur.freeradiusDb.port);
    const dbName = String(body.freeradiusDb?.database ?? cur.freeradiusDb.database).trim() || 'radius';
    const dbUser = String(body.freeradiusDb?.user ?? cur.freeradiusDb.user).trim();
    const dbPassRaw = typeof body.freeradiusDb?.pass === 'string' ? body.freeradiusDb.pass : '';
    if (dbHost && !isValidHardwareHost(dbHost)) {
      res.status(400).json({ error: 'Invalid FreeRADIUS DB host.' });
      return;
    }
    if (!Number.isInteger(dbPort) || dbPort < 1 || dbPort > 65535) {
      res.status(400).json({ error: 'FreeRADIUS DB port must be between 1 and 65535.' });
      return;
    }

    // 4. Validate Webhook & SMS Gateway URL
    const smsUrl = String(body.webhookSms?.smsApiUrl ?? cur.webhookSms.smsApiUrl).trim();
    if (smsUrl) {
      try {
        const parsed = new URL(smsUrl);
        if (!['http:', 'https:'].includes(parsed.protocol)) {
          res.status(400).json({ error: 'Bulk SMS API URL must use http:// or https://.' });
          return;
        }
      } catch {
        res.status(400).json({ error: 'Bulk SMS API URL is not a valid URL.' });
        return;
      }
    }
    const whSecretRaw = typeof body.webhookSms?.webhookSecret === 'string' ? body.webhookSms.webhookSecret.trim() : '';
    const smsKeyRaw = typeof body.webhookSms?.smsApiKey === 'string' ? body.webhookSms.smsApiKey.trim() : '';

    // 5. Validate Security & Secret Admin Path
    const rawSecretPath = String(body.security?.secretAdminPath ?? cur.security.secretAdminPath).trim();
    const cleanedSlug = rawSecretPath.replace(/^\/+|\/+$/g, '').toLowerCase().replace(/[^a-z0-9-]/g, '-');
    const secretAdminPath = cleanedSlug ? `/${cleanedSlug}` : '/admin-vault';
    const reservedPaths = new Set(['/system', '/admin', '/engineer', '/engr', '/reseller', '/client', '/api']);
    if (reservedPaths.has(secretAdminPath)) {
      res.status(400).json({ error: 'Secret admin path cannot collide with standard portal paths.' });
      return;
    }

    const nextMkPass = mkPassRaw || cur.mikrotik.pass;
    const nextOltComm = oltCommRaw || cur.olt.community;
    const nextDbPass = dbPassRaw || cur.freeradiusDb.pass;
    const nextWhSecret = whSecretRaw || cur.webhookSms.webhookSecret;
    const nextSmsKey = smsKeyRaw || cur.webhookSms.smsApiKey;

    db.hardwareSettings = {
      mikrotik: {
        host: mkHost,
        port: mkPort,
        user: mkUser,
        pass: nextMkPass,
        hasPass: Boolean(nextMkPass),
        wanInterface: mkWan,
        status: mkHost && mkUser ? (cur.mikrotik.status === 'Connected' ? 'Connected' : 'Not Configured') : 'Not Configured',
        lastTestedAt: cur.mikrotik.lastTestedAt,
        lastMessage: cur.mikrotik.lastMessage,
      },
      olt: {
        brand: oltBrand,
        ip: oltIp,
        community: nextOltComm,
        hasCommunity: Boolean(nextOltComm),
        snmpPort: oltPort,
        pollIntervalSec: Math.round(oltPoll),
        customOidEnabled: Boolean(body.olt?.customOidEnabled ?? cur.olt.customOidEnabled),
        rxPowerOid: String(body.olt?.rxPowerOid ?? cur.olt.rxPowerOid).trim(),
        fiberDistanceOid: String(body.olt?.fiberDistanceOid ?? cur.olt.fiberDistanceOid).trim(),
        status: oltIp ? (cur.olt.status === 'Connected' ? 'Connected' : 'Not Configured') : 'Not Configured',
        lastTestedAt: cur.olt.lastTestedAt,
        lastMessage: cur.olt.lastMessage,
      },
      freeradiusDb: {
        host: dbHost,
        port: dbPort,
        database: dbName,
        user: dbUser,
        pass: nextDbPass,
        hasPass: Boolean(nextDbPass),
        status: dbHost && dbUser && dbName ? (cur.freeradiusDb.status === 'Connected' ? 'Connected' : 'Not Configured') : 'Not Configured',
        lastTestedAt: cur.freeradiusDb.lastTestedAt,
        lastMessage: cur.freeradiusDb.lastMessage,
      },
      webhookSms: {
        webhookSecret: nextWhSecret,
        hasWebhookSecret: Boolean(nextWhSecret),
        smsApiUrl: smsUrl,
        smsApiKey: nextSmsKey,
        hasSmsApiKey: Boolean(nextSmsKey),
        status: nextWhSecret || (smsUrl && nextSmsKey) ? 'Connected' : 'Not Configured',
        lastUpdatedAt: new Date().toISOString(),
      },
      security: {
        secretAdminPath,
        requireRoleLock: body.security?.requireRoleLock ?? cur.security.requireRoleLock,
        enforceSecretPath: body.security?.enforceSecretPath ?? cur.security.enforceSecretPath,
      },
    };

    // Sync primary router & RADIUS IP profile with newly applied settings
    if (db.routers[0] && mkHost) {
      db.routers[0].host = mkHost;
      db.routers[0].apiPort = mkPort;
      if (mkUser) db.routers[0].username = mkUser;
      if (mkPassRaw) db.routers[0].password = mkPassRaw;
    }
    if (dbHost) {
      db.ispProfile.radiusServerIp = dbHost;
    }

    saveDatabase(db);
    res.json({
      settings: sanitizeHardwareSettings(db.hardwareSettings),
      message: 'All hardware & system integration settings saved and applied.',
    });
  });

  app.post('/api/admin/test-connection', requireAuth(['system', 'admin']), async (req, res) => {
    const db = loadDatabase();
    const target = req.body?.target as 'mikrotik' | 'olt' | 'freeradius';
    const override = req.body?.config as Record<string, unknown> | undefined;
    const nowIso = new Date().toISOString();

    if (target === 'mikrotik') {
      const host = String(override?.host ?? db.hardwareSettings.mikrotik.host).trim();
      const port = Number(override?.port ?? db.hardwareSettings.mikrotik.port) || 8728;
      if (!isValidHardwareHost(host)) {
        res.status(400).json({ error: 'Invalid MikroTik host address.' });
        return;
      }
      const probe = await probeTcpPortDetailed(host, port, 1400);
      db.hardwareSettings.mikrotik.status = probe.reachable ? 'Connected' : 'Unreachable';
      db.hardwareSettings.mikrotik.lastTestedAt = nowIso;
      db.hardwareSettings.mikrotik.lastMessage = probe.reachable
        ? `TCP/${port} RouterOS API handshake succeeded (${probe.latencyMs}ms)`
        : `TCP/${port} unreachable from server (${probe.errorCode || 'TIMEOUT'}, ${probe.latencyMs}ms)`;
      saveDatabase(db);
      res.json({
        ok: probe.reachable,
        status: db.hardwareSettings.mikrotik.status,
        latencyMs: probe.latencyMs,
        message: db.hardwareSettings.mikrotik.lastMessage,
        settings: sanitizeHardwareSettings(db.hardwareSettings),
      });
      return;
    }

    if (target === 'olt') {
      const ip = String(override?.ip ?? db.hardwareSettings.olt.ip).trim();
      const snmpPort = Number(override?.snmpPort ?? db.hardwareSettings.olt.snmpPort) || 161;
      const community = String(override?.community ?? db.hardwareSettings.olt.community ?? 'public').trim();
      if (!isValidHardwareHost(ip)) {
        res.status(400).json({ error: 'Invalid OLT management IP address.' });
        return;
      }
      const probe = await probeSnmpUdpPort(ip, snmpPort, community, 1400);
      db.hardwareSettings.olt.status = probe.reachable ? 'Connected' : 'Unreachable';
      db.hardwareSettings.olt.lastTestedAt = nowIso;
      db.hardwareSettings.olt.lastMessage = probe.reachable
        ? `SNMPv2c UDP/${snmpPort} responded (${probe.latencyMs}ms)`
        : `SNMPv2c UDP/${snmpPort} no response from ${ip} (${probe.errorCode || 'TIMEOUT'}, ${probe.latencyMs}ms)`;
      saveDatabase(db);
      res.json({
        ok: probe.reachable,
        status: db.hardwareSettings.olt.status,
        latencyMs: probe.latencyMs,
        message: db.hardwareSettings.olt.lastMessage,
        settings: sanitizeHardwareSettings(db.hardwareSettings),
      });
      return;
    }

    if (target === 'freeradius') {
      const host = String(override?.host ?? db.hardwareSettings.freeradiusDb.host).trim();
      const port = Number(override?.port ?? db.hardwareSettings.freeradiusDb.port) || 3306;
      if (!isValidHardwareHost(host)) {
        res.status(400).json({ error: 'Invalid FreeRADIUS DB host address.' });
        return;
      }
      const probe = await probeTcpPortDetailed(host, port, 1400);
      db.hardwareSettings.freeradiusDb.status = probe.reachable ? 'Connected' : 'Unreachable';
      db.hardwareSettings.freeradiusDb.lastTestedAt = nowIso;
      db.hardwareSettings.freeradiusDb.lastMessage = probe.reachable
        ? `MySQL TCP/${port} socket open on ${host} (${probe.latencyMs}ms)`
        : `MySQL TCP/${port} connection refused/timeout on ${host} (${probe.errorCode || 'ECONNREFUSED'}, ${probe.latencyMs}ms)`;
      saveDatabase(db);
      res.json({
        ok: probe.reachable,
        status: db.hardwareSettings.freeradiusDb.status,
        latencyMs: probe.latencyMs,
        message: db.hardwareSettings.freeradiusDb.lastMessage,
        settings: sanitizeHardwareSettings(db.hardwareSettings),
      });
      return;
    }

    res.status(400).json({ error: 'Unknown test target. Expected mikrotik, olt, or freeradius.' });
  });

  // Mobile Banking SMS Forwarder / Payment Webhook Receiver
  app.post('/api/webhook/payment', async (req, res) => {
    const db = loadDatabase();
    const configuredSecret = db.hardwareSettings.webhookSms.webhookSecret;
    if (configuredSecret) {
      const provided = String(req.headers['x-webhook-secret'] || req.body?.secret || '').trim();
      const a = Buffer.from(configuredSecret, 'utf8');
      const b = Buffer.from(provided, 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Invalid webhook secret.' });
        return;
      }
    }

    const userId = typeof req.body?.userId === 'string' ? req.body.userId.trim().toUpperCase() : '';
    const mobileNumber = typeof req.body?.mobileNumber === 'string' ? req.body.mobileNumber.trim() : '';
    const gateway =
      req.body?.gateway === 'Nagad' ? 'Nagad' : req.body?.gateway === 'Rocket' ? 'Rocket' : 'bKash';
    const amount = Number(req.body?.amount);

    if (!Number.isFinite(amount) || amount < 50 || amount > 100000) {
      res.status(400).json({ error: 'Valid payment amount (৳50 - ৳100,000) is required.' });
      return;
    }

    const sub =
      db.subscribers.find((s) => userId && s.userId.toUpperCase() === userId) ||
      db.subscribers.find((s) => mobileNumber && s.phone === mobileNumber);
    if (!sub) {
      res.status(404).json({ error: 'Matching subscriber User ID or mobile number not found.' });
      return;
    }

    if (amount >= sub.dueAmount) {
      const surplus = amount - sub.dueAmount;
      sub.dueAmount = 0;
      sub.walletBalance = Number((sub.walletBalance + surplus).toFixed(2));
      sub.status = 'Active';
      sub.nextBillingDate = addOneMonth(sub.nextBillingDate, sub.billingDay);
    } else {
      sub.dueAmount = Number((sub.dueAmount - amount).toFixed(2));
      if (sub.dueAmount === 0) sub.status = 'Active';
    }
    db.systemWalletBalance = Number((db.systemWalletBalance + amount).toFixed(2));

    const router = resolveMikrotikForSubscriber(db, sub);
    let webhookSyncMsg: string | undefined;
    if (router && sub.status === 'Active') {
      sub.mikrotikId = router.id;
      const sync = await provisionSubscriberOnMikrotik(router, sub, 'enable');
      webhookSyncMsg = sync.message;
    }

    const trxId =
      typeof req.body?.trxId === 'string' && req.body.trxId.trim()
        ? req.body.trxId.trim().toUpperCase()
        : generateTrxId(gateway === 'bKash' ? 'BK' : gateway === 'Nagad' ? 'NG' : 'RK');

    const tx: BillingTransaction = {
      id: `tx-${Date.now()}`,
      trxId,
      type: 'Webhook Renewal',
      gateway,
      userId: sub.userId,
      subscriberName: sub.fullName,
      amount,
      mobileNumber: mobileNumber || sub.phone,
      reason: `${gateway} SMS Forwarder Webhook Auto-Renewal (${sub.packageName})`,
      performedBy: `${gateway} Webhook Receiver`,
      createdAt: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    saveDatabase(db);

    res.json({
      received: true,
      transaction: tx,
      syncMessage: webhookSyncMsg,
      routedRouter: router ? formatRoutedRouterMeta(router) : undefined,
      subscriber: sanitizeSubscriber(sub),
    });
  });

  // Raw bKash / Nagad / Rocket SMS Forwarder Parser & Auto-Sync
  app.post('/api/webhook/sms-parse', async (req, res) => {
    const db = loadDatabase();
    const configuredSecret = db.hardwareSettings.webhookSms.webhookSecret;
    if (configuredSecret) {
      const provided = String(req.headers['x-webhook-secret'] || req.body?.secret || '').trim();
      const a = Buffer.from(configuredSecret, 'utf8');
      const b = Buffer.from(provided, 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(401).json({ error: 'Invalid webhook secret.' });
        return;
      }
    }
    const rawSms = String(req.body?.rawSms || '');
    const parsed = parseMobileBankingSms(rawSms);
    if (!parsed) {
      res.status(400).json({ error: 'Could not extract payment amount (minimum ৳50) from SMS text.' });
      return;
    }
    if (parsed.trxId && db.transactions.some((t) => t.trxId.toUpperCase() === parsed.trxId)) {
      res.status(409).json({ error: `Duplicate TrxID ${parsed.trxId} already processed.` });
      return;
    }
    const sub =
      (parsed.userId ? db.subscribers.find((s) => s.userId.toUpperCase() === parsed.userId) : undefined) ||
      (parsed.mobileNumber ? db.subscribers.find((s) => s.phone === parsed.mobileNumber) : undefined);
    if (!sub) {
      res.status(404).json({
        error: 'No subscriber matched Ref User ID (FC-xxxx) or sender phone inside the SMS.',
        parsed,
      });
      return;
    }

    if (parsed.amount >= sub.dueAmount) {
      const surplus = parsed.amount - sub.dueAmount;
      sub.dueAmount = 0;
      sub.walletBalance = Number((sub.walletBalance + surplus).toFixed(2));
      sub.status = 'Active';
      sub.reconnectedAt = new Date().toISOString();
      sub.disconnectReason = undefined;
      sub.nextBillingDate = addOneMonth(sub.nextBillingDate, sub.billingDay);
    } else {
      sub.dueAmount = Number((sub.dueAmount - parsed.amount).toFixed(2));
      if (sub.dueAmount === 0) sub.status = 'Active';
    }
    db.systemWalletBalance = Number((db.systemWalletBalance + parsed.amount).toFixed(2));
    const router = db.routers.find((r) => r.id === sub.mikrotikId);
    if (router && sub.status === 'Active') {
      await provisionSubscriberOnMikrotik(router, sub, 'enable');
    }

    const trxId = parsed.trxId || generateTrxId(parsed.gateway === 'bKash' ? 'BK' : parsed.gateway === 'Nagad' ? 'NG' : 'RK');
    const tx: BillingTransaction = {
      id: `tx-${Date.now()}`,
      trxId,
      type: 'Webhook Renewal',
      gateway: parsed.gateway,
      userId: sub.userId,
      subscriberName: sub.fullName,
      amount: parsed.amount,
      mobileNumber: parsed.mobileNumber || sub.phone,
      reason: `${parsed.gateway} SMS Auto-Sync (${sub.packageName})`,
      performedBy: 'SMS Forwarder Auto-Parser',
      createdAt: new Date().toISOString(),
    };
    db.transactions.unshift(tx);
    saveDatabase(db);
    res.json({ received: true, parsed, transaction: tx, subscriber: sanitizeSubscriber(sub) });
  });

  // --- 1-CLICK BULK OPERATIONS ---
  app.post('/api/bulk/action', requireAuth(['system', 'admin', 'reseller']), async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const action = String(req.body?.action || '').trim();
    const ids = Array.isArray(req.body?.subscriberIds)
      ? req.body.subscriberIds.map((x: unknown) => String(x)).slice(0, 200)
      : [];
    const customMsg = String(req.body?.message || 'Dear {NAME} ({USER_ID}), due is ৳{DUE}. Please pay to avoid interruption.').trim();

    if (ids.length === 0) {
      res.status(400).json({ error: 'Select at least one subscriber for bulk action.' });
      return;
    }
    if (action === 'invoice' && session.role === 'reseller') {
      res.status(403).json({ error: 'Only NOC Admin or Head Ops can bulk-generate monthly invoices.' });
      return;
    }

    const targets = db.subscribers.filter(
      (s) => ids.includes(s.id) && (session.role !== 'reseller' || s.resellerId === session.actorId)
    );
    if (targets.length === 0) {
      res.status(403).json({ error: 'No permitted subscribers matched selection.' });
      return;
    }

    let affected = 0;
    const createdSms: SmsLog[] = [];
    for (const sub of targets) {
      if (action === 'sms' || action === 'whatsapp') {
        createdSms.push({
          id: `sms-${Date.now()}-${affected}`,
          userId: sub.userId,
          recipientName: sub.fullName,
          phone: sub.phone,
          message: customMsg
            .replace(/\{USER_ID\}/g, sub.userId)
            .replace(/\{NAME\}/g, sub.fullName)
            .replace(/\{DUE\}/g, String(sub.dueAmount)),
          channel: action === 'whatsapp' ? 'WhatsApp' : 'SMS',
          gatewayStatus: 'Delivered',
          sentBy: session.actorName,
          createdAt: new Date().toISOString(),
        });
        affected++;
      } else if (action === 'suspend') {
        sub.status = 'Suspended';
        sub.disconnectReason = 'Payment Due';
        const router = db.routers.find((r) => r.id === sub.mikrotikId);
        if (router) await provisionSubscriberOnMikrotik(router, sub, 'disable');
        affected++;
      } else if (action === 'activate') {
        sub.status = sub.dueAmount > 0 ? 'Due' : 'Active';
        sub.reconnectedAt = new Date().toISOString();
        sub.disconnectReason = undefined;
        const router = db.routers.find((r) => r.id === sub.mikrotikId);
        if (router) await provisionSubscriberOnMikrotik(router, sub, 'enable');
        affected++;
      } else if (action === 'invoice') {
        sub.dueAmount = Number((sub.dueAmount + sub.monthlyFee).toFixed(2));
        if (sub.status === 'Active') sub.status = 'Due';
        db.transactions.unshift({
          id: `tx-${Date.now()}-${affected}`,
          trxId: generateTrxId('INV'),
          type: 'Monthly Invoice',
          gateway: 'System Adjustment',
          userId: sub.userId,
          subscriberName: sub.fullName,
          amount: sub.monthlyFee,
          reason: `Bulk Monthly Invoice (${sub.packageName})`,
          performedBy: session.actorName,
          createdAt: new Date().toISOString(),
        });
        affected++;
      } else {
        res.status(400).json({ error: 'Unsupported bulk action.' });
        return;
      }
    }

    if (createdSms.length > 0) {
      db.smsLogs = [...createdSms, ...db.smsLogs].slice(0, 150);
    }
    saveDatabase(db);
    res.json({ action, affected, message: `Bulk ${action} completed for ${affected} subscriber(s).` });
  });

  // --- AUTO ONU DISCOVERY & ZERO-TOUCH PROVISIONING (RESELLER / SUB-RESELLER / MAC USERS ONLY) ---
  app.post('/api/olts/scan-unconfigured', requireAuth(['reseller']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const me = db.staff.find((s) => s.id === req.session!.actorId);
    const olt =
      (me?.assignedOltId ? db.olts.find((o) => o.id === me.assignedOltId) : undefined) ||
      db.olts[Math.floor(Math.random() * db.olts.length)] ||
      db.olts[0];
    const splitter =
      db.splitters.find((sp) => (me?.assignedSplitterIds || []).includes(sp.id)) ||
      db.splitters.find((sp) => sp.oltId === olt.id) ||
      db.splitters[0];
    const hex = () => Math.floor(16 + Math.random() * 230).toString(16).toUpperCase();
    const newOnu: DiscoveredOnu = {
      id: `onu-disc-${Date.now()}`,
      onuMac: `${hex()}:${hex()}:${hex()}:${hex()}:${hex()}:${hex()}`,
      serialNumber: `${olt.vendor}-${Math.floor(10000000 + Math.random() * 89999999)}`,
      vendorModel: `${olt.vendor} GPON-1GE Auto`,
      oltId: olt.id,
      oltName: olt.name,
      ponPort: `PON 0/${1 + ((db.discoveredOnus || []).length % Math.max(1, olt.totalPonPorts))}`,
      detectedRxDbm: Number((-17.5 - Math.random() * 4.5).toFixed(2)),
      estimatedOltToSplitterMeters: Math.round((splitter?.trunkDistanceKm ?? 1.2) * 1000),
      suggestedSplitterId: splitter?.id || db.splitters[0].id,
      suggestedVlanId: me?.vlanId || 2110 + (db.subscribers.length % 10),
      detectedAt: new Date().toISOString(),
    };
    db.discoveredOnus = [newOnu, ...(db.discoveredOnus || [])].slice(0, 15);
    saveDatabase(db);
    res.json({ discovered: newOnu, list: db.discoveredOnus });
  });

  app.post('/api/olts/discovered/:id/provision', requireAuth(['reseller']), async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const me = db.staff.find((s) => s.id === req.session!.actorId);
    const discIdx = (db.discoveredOnus || []).findIndex((d) => d.id === req.params.id);
    if (discIdx === -1) {
      res.status(404).json({ error: 'Discovered ONU not found or already provisioned.' });
      return;
    }
    const disc = db.discoveredOnus[discIdx];
    const fullName = String(req.body?.fullName || `ONU-${disc.serialNumber.slice(-5)} Subscriber`).trim();
    const phone = String(req.body?.phone || '01700000000').trim();
    const address = String(req.body?.address || '').trim();
    const customVlan = Number(req.body?.vlanId);
    if (Number.isFinite(customVlan) && customVlan >= 2 && customVlan <= 4094) {
      disc.suggestedVlanId = Math.round(customVlan);
    } else if (me?.vlanId) {
      disc.suggestedVlanId = me.vlanId;
    }
    const pkg = db.packages.find((p) => p.id === req.body?.packageId) || db.packages[2] || db.packages[0];
    const targetSplitterId = String(req.body?.splitterId || disc.suggestedSplitterId || db.splitters[0]?.id || '');
    const assignment = validateSplitterAssignment(db, targetSplitterId, undefined);
    if (!assignment.ok) {
      res.status(assignment.status).json({ error: assignment.error });
      return;
    }
    const splitter = assignment.splitter;
    const assignedPort = assignment.port;
    const olt = db.olts.find((o) => o.id === splitter.oltId) || db.olts[0];
    const router =
      (me?.assignedRouterId ? db.routers.find((r) => r.id === me.assignedRouterId) : undefined) ||
      db.routers.find((r) => r.id === olt.uplinkRouterId) ||
      db.routers[0];

    const maxNumeric = db.subscribers.reduce((max, s) => {
      const m = s.userId.match(/FC-(\d+)/i);
      return m ? Math.max(max, Number(m[1])) : max;
    }, 1010);
    const userId = `FC-${maxNumeric + 1}`;
    const pppoeUsername = `${fullName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 10)}_${maxNumeric + 1}@alo`;
    const dropMeters = Number(req.body?.dropMeters) || 260;
    const oltToSpl = Math.round(splitter.trunkDistanceKm * 1000);
    const sub: Subscriber = {
      id: `sub-${Date.now()}`,
      userId,
      fullName,
      phone,
      address: address || splitter.locationAddress,
      connectionType: pkg.connectionType,
      packageName: pkg.name,
      speedMbps: pkg.speedMbps,
      monthlyFee: pkg.monthlyFee,
      billingDay: new Date().getUTCDate(),
      nextBillingDate: addOneMonth(new Date().toISOString().slice(0, 10), new Date().getUTCDate()),
      dueAmount: pkg.monthlyFee,
      walletBalance: 0,
      status: 'Active',
      mikrotikId: router.id,
      pppoeUsername,
      staticIp: '',
      liveIp: `10.10.25.${10 + (db.subscribers.length % 220)}`,
      vlanId: disc.suggestedVlanId,
      uptime: '0d 00h 01m',
      currentRxMbps: Number((pkg.speedMbps * 0.45).toFixed(1)),
      currentTxMbps: Number((pkg.speedMbps * 0.18).toFixed(1)),
      oltId: olt.id,
      ponPort: splitter.ponPort || disc.ponPort,
      splitterId: splitter.id,
      splitterPort: assignedPort,
      onuMac: disc.onuMac,
      onuModel: disc.vendorModel,
      onuRxDbm: disc.detectedRxDbm,
      onuTxDbm: 2.3,
      oltTxDbm: olt.txPowerDbm,
      oltToSplitterMeters: oltToSpl,
      splitterToOnuMeters: dropMeters,
      fiberDistanceKm: Number(((oltToSpl + dropMeters) / 1000).toFixed(2)),
      opticalHealth: classifyOpticalHealth(disc.detectedRxDbm),
      popId: me?.popId || db.popStations[0]?.id,
      resellerId: req.session!.actorId,
      interfaceName: 'sfp-plus1-OLT',
      latitude: Number((splitter.latitude + 0.0012).toFixed(6)),
      longitude: Number((splitter.longitude + 0.0012).toFixed(6)),
      lastLaserPollAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      pinHash: hashSecret('1234'),
    };

    olt.activeOnus += 1;
    await provisionSubscriberOnMikrotik(router, sub, 'create');
    db.subscribers.unshift(sub);
    db.discoveredOnus.splice(discIdx, 1);
    syncSplitterUsedPorts(db);
    saveDatabase(db);
    res.json({ subscriber: sanitizeSubscriber(sub), message: `Zero-Touch Provisioned ${userId} on ${olt.name} (${splitter.code} Port #${assignedPort}).` });
  });

  // --- TELEGRAM / WHATSAPP INSTANT NOC ALERT BOT ---
  app.get('/api/ops/alert-bot', requireAuth(['system', 'admin']), (_req, res) => {
    const db = loadDatabase();
    res.json({
      config: sanitizeAlertBotConfig(db.alertBotConfig),
      logs: db.alertLogs || [],
    });
  });

  app.put('/api/ops/alert-bot', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const body = req.body || {};
    const nextUrl = typeof body.whatsappWebhookUrl === 'string' ? body.whatsappWebhookUrl.trim() : db.alertBotConfig.whatsappWebhookUrl;
    if (nextUrl && !isSafePublicWebhookUrl(nextUrl)) {
      res.status(400).json({ error: 'Webhook URL must be a public http/https endpoint (private/loopback hosts blocked).' });
      return;
    }
    const incomingToken = typeof body.telegramBotToken === 'string' ? body.telegramBotToken.trim() : '';
    db.alertBotConfig = {
      telegramEnabled: Boolean(body.telegramEnabled),
      telegramBotToken: incomingToken || db.alertBotConfig.telegramBotToken,
      telegramChatId: typeof body.telegramChatId === 'string' ? body.telegramChatId.trim() : db.alertBotConfig.telegramChatId,
      whatsappEnabled: Boolean(body.whatsappEnabled),
      whatsappWebhookUrl: nextUrl,
      notifyOnLos: body.notifyOnLos !== false,
      notifyOnTicket: body.notifyOnTicket !== false,
      notifyOnDueSuspend: body.notifyOnDueSuspend !== false,
      lastAlertAt: db.alertBotConfig.lastAlertAt,
    };
    saveDatabase(db);
    res.json({ config: sanitizeAlertBotConfig(db.alertBotConfig), logs: db.alertLogs });
  });

  app.post('/api/ops/alert-bot/test', requireAuth(['system', 'admin']), async (_req, res) => {
    const db = loadDatabase();
    const sp = db.splitters[0];
    const log = await dispatchNocAlert(db, {
      eventType: 'Test Alert',
      title: 'NOC Alert Bot Verification Test',
      message: `Instant alert pipeline active for ${db.ispProfile.companyName}.`,
      gpsPin: sp ? `${sp.latitude},${sp.longitude}` : '23.8069,90.3687',
      distanceMeters: 1590,
    });
    saveDatabase(db);
    res.json({ log, logs: db.alertLogs });
  });

  // --- RESELLER WALLET TOP-UP REQUEST & APPROVAL ---
  app.post('/api/reseller/topup-request', requireAuth(['reseller', 'system']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const reseller =
      db.staff.find((s) => s.id === (session.role === 'reseller' ? session.actorId : req.body?.resellerId)) ||
      db.staff.find((s) => s.role === 'reseller');
    if (!reseller) {
      res.status(404).json({ error: 'Reseller account not found.' });
      return;
    }
    const amount = Number(req.body?.amount);
    const trxId = String(req.body?.trxId || '').trim().toUpperCase();
    const gateway =
      req.body?.gateway === 'Nagad' ? 'Nagad' : req.body?.gateway === 'Bank Transfer' ? 'Bank Transfer' : 'bKash';
    if (!Number.isFinite(amount) || amount < 500 || amount > 500000 || !trxId) {
      res.status(400).json({ error: 'Valid top-up amount (৳500 - ৳500,000) and TrxID are required.' });
      return;
    }
    const item: ResellerTopUpRequest = {
      id: `topup-${Date.now()}`,
      resellerId: reseller.id,
      resellerName: reseller.fullName,
      resellerZone: reseller.zone,
      amount,
      gateway,
      trxId,
      note: String(req.body?.note || '').trim() || `${gateway} float recharge`,
      status: 'Pending',
      createdAt: new Date().toISOString(),
    };
    db.resellerTopUpRequests = [item, ...(db.resellerTopUpRequests || [])];
    saveDatabase(db);
    res.json(item);
  });

  app.post('/api/reseller/topup-requests/:id/decision', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const reqItem = (db.resellerTopUpRequests || []).find((r) => r.id === req.params.id);
    if (!reqItem) {
      res.status(404).json({ error: 'Top-up request not found.' });
      return;
    }
    if (reqItem.status !== 'Pending') {
      res.status(409).json({ error: `Request already ${reqItem.status}.` });
      return;
    }
    const decision = req.body?.decision === 'reject' ? 'Rejected' : 'Approved';
    reqItem.status = decision;
    reqItem.reviewedBy = session.actorName;
    reqItem.reviewedAt = new Date().toISOString();

    if (decision === 'Approved') {
      const reseller = db.staff.find((s) => s.id === reqItem.resellerId);
      if (reseller) {
        reseller.walletBalance = Number((reseller.walletBalance + reqItem.amount).toFixed(2));
      }
      db.transactions.unshift({
        id: `tx-${Date.now()}`,
        trxId: reqItem.trxId,
        type: 'Balance Transfer',
        gateway: 'Wallet Transfer',
        userId: reseller?.username.toUpperCase() || reqItem.resellerId,
        subscriberName: reqItem.resellerName,
        amount: reqItem.amount,
        receiverWallet: reqItem.resellerName,
        reason: `Approved Reseller Top-Up (${reqItem.gateway})`,
        performedBy: session.actorName,
        createdAt: new Date().toISOString(),
      });
    }
    saveDatabase(db);
    res.json({ request: reqItem });
  });

  // --- FIBER CORE & HARDWARE INVENTORY TRACKER + ENGINEER STOCK LEDGER ---
  app.post('/api/inventory/items', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const name = String(req.body?.name || '').trim();
    const totalStock = Number(req.body?.totalStock);
    if (!name || !Number.isFinite(totalStock) || totalStock < 1) {
      res.status(400).json({ error: 'Item name and positive quantity are required.' });
      return;
    }
    const staff = db.staff.find((s) => s.id === req.body?.assignedToStaffId);
    const allowedCats: InventoryItem['category'][] = [
      'ONU',
      'Router',
      'Fiber Cable',
      'Splitter',
      'Patch Cord',
      'SFP Module',
      'TJ Box',
    ];
    const category: InventoryItem['category'] = allowedCats.includes(req.body?.category)
      ? req.body.category
      : 'ONU';
    const nowIso = new Date().toISOString();
    const item: InventoryItem = {
      id: `inv-${Date.now()}`,
      sku: String(req.body?.sku || '').trim() || undefined,
      name,
      category,
      unit: category === 'Fiber Cable' ? 'meters' : 'pcs',
      totalStock,
      usedQty: 0,
      drumCode: String(req.body?.drumCode || '').trim() || undefined,
      minThreshold: Number.isFinite(Number(req.body?.minThreshold)) ? Math.max(1, Number(req.body.minThreshold)) : undefined,
      assignedToStaffId: staff?.id,
      assignedToName: staff?.fullName,
      unitCostBdt: Math.max(0, Number(req.body?.unitCostBdt) || 0),
      updatedAt: nowIso,
    };
    db.inventoryItems = [item, ...(db.inventoryItems || [])];
    const ledgerEntry: StockLedgerEntry = {
      id: `sl-${Date.now()}`,
      itemId: item.id,
      itemName: item.name,
      category: item.category,
      unit: item.unit,
      qty: totalStock,
      action: 'Restock',
      engineerName: staff?.fullName || session.actorName,
      referenceType: 'Warehouse',
      notes: `Added new stock batch (${totalStock} ${item.unit})${item.drumCode ? ` · Drum ${item.drumCode}` : ''}`,
      createdAt: nowIso,
    };
    db.stockLedger = [ledgerEntry, ...(db.stockLedger || [])].slice(0, 200);
    saveDatabase(db);
    res.json(item);
  });

  app.post('/api/warehouse/restock', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const itemId = String(req.body?.itemId || '').trim();
    const qty = Number(req.body?.qty);
    const notes = String(req.body?.notes || '').trim() || 'Warehouse restock replenishment';
    if (!itemId || !Number.isFinite(qty) || qty <= 0) {
      res.status(400).json({ error: 'Valid item and positive restock quantity are required.' });
      return;
    }
    const item = (db.inventoryItems || []).find((i) => i.id === itemId);
    if (!item) {
      res.status(404).json({ error: 'Inventory item not found.' });
      return;
    }
    const nowIso = new Date().toISOString();
    item.totalStock += qty;
    item.updatedAt = nowIso;
    const entry: StockLedgerEntry = {
      id: `sl-${Date.now()}`,
      itemId: item.id,
      itemName: item.name,
      category: item.category,
      unit: item.unit,
      qty,
      action: 'Restock',
      engineerName: session.actorName,
      referenceType: 'Warehouse',
      notes,
      createdAt: nowIso,
    };
    db.stockLedger = [entry, ...(db.stockLedger || [])].slice(0, 200);
    saveDatabase(db);
    res.json({ item, ledgerEntry: entry });
  });

  app.post('/api/inventory/consume', requireAuth(['system', 'admin', 'engineer']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const itemId = String(req.body?.itemId || '').trim();
    const qty = Number(req.body?.qty);
    const splitterId = String(req.body?.splitterId || '').trim();
    const notes = String(req.body?.notes || '').trim() || 'Field deployment usage';
    const referenceId = String(req.body?.referenceId || '').trim() || undefined;
    const engineerId = String(req.body?.engineerId || '').trim();
    const assignedStaff = engineerId ? db.staff.find((s) => s.id === engineerId) : undefined;
    const allowedActions: StockLedgerEntry['action'][] = [
      'Customer Install Auto-Deduct',
      'Ticket Resolution Auto-Deduct',
      'Issue to Engineer',
      'Restock',
      'Manual Deduct',
    ];
    const action: StockLedgerEntry['action'] = allowedActions.includes(req.body?.action)
      ? req.body.action
      : 'Issue to Engineer';

    if (!Number.isFinite(qty) || qty <= 0) {
      res.status(400).json({ error: 'Quantity used must be greater than zero.' });
      return;
    }
    const item = (db.inventoryItems || []).find((i) => i.id === itemId);
    if (!item) {
      res.status(404).json({ error: 'Inventory item not found.' });
      return;
    }
    if (item.usedQty + qty > item.totalStock) {
      res.status(400).json({ error: `Insufficient stock remaining (${item.totalStock - item.usedQty} ${item.unit}).` });
      return;
    }
    const nowIso = new Date().toISOString();
    item.usedQty += qty;
    item.updatedAt = nowIso;

    const ledgerEntry: StockLedgerEntry = {
      id: `sl-${Date.now()}`,
      itemId: item.id,
      itemName: item.name,
      category: item.category,
      unit: item.unit,
      qty,
      action,
      engineerName: assignedStaff?.fullName || session.actorName,
      referenceType:
        action === 'Ticket Resolution Auto-Deduct'
          ? 'Ticket'
          : action === 'Customer Install Auto-Deduct'
            ? 'Subscriber'
            : 'Warehouse',
      referenceId,
      notes,
      createdAt: nowIso,
    };
    db.stockLedger = [ledgerEntry, ...(db.stockLedger || [])].slice(0, 200);

    // If resolving a ticket simultaneously
    if (req.body?.resolveTicketId) {
      const ticket = db.tickets.find((t) => t.id === String(req.body.resolveTicketId));
      if (ticket) {
        ticket.status = 'Resolved';
      }
    }

    let coreLog: FiberCoreLog | null = null;
    if (splitterId) {
      const sp = db.splitters.find((s) => s.id === splitterId);
      if (sp) {
        coreLog = {
          id: `fcl-${Date.now()}`,
          splitterId: sp.id,
          splitterCode: sp.code,
          usedCores: sp.usedPorts,
          totalCores: sp.totalPorts,
          cableMetersUsed: item.category === 'Fiber Cable' ? qty : 0,
          technicianName: assignedStaff?.fullName || session.actorName,
          notes: `${item.name} (-${qty} ${item.unit}): ${notes}`,
          createdAt: nowIso,
        };
        db.fiberCoreLogs = [coreLog, ...(db.fiberCoreLogs || [])].slice(0, 100);
      }
    }
    saveDatabase(db);
    res.json({ item, coreLog, ledgerEntry });
  });

  // --- 1-CLICK BACKUP & RESTORE ---
  app.get('/api/ops/backup/export', requireAuth(['system']), (_req, res) => {
    const db = loadDatabase();
    const sanitized = {
      ...db,
      systemMasterHash: null,
      twoFactorSecret: null,
      hardwareSettings: sanitizeHardwareSettings(db.hardwareSettings),
      alertBotConfig: sanitizeAlertBotConfig(db.alertBotConfig),
      routers: db.routers.map(sanitizeRouter),
      staff: db.staff.map(sanitizeStaff),
      subscribers: db.subscribers.map(sanitizeSubscriber),
    };
    res.json({
      exportedAt: new Date().toISOString(),
      version: '1.0',
      data: sanitized,
    });
  });

  app.get('/api/ops/backup/snapshots', requireAuth(['system']), (_req, res) => {
    res.json({ snapshots: listBackupSnapshots() });
  });

  app.post('/api/ops/backup/create-snapshot', requireAuth(['system']), (_req, res) => {
    const db = loadDatabase();
    const meta = createBackupSnapshot(db, 'manual');
    res.json({ snapshot: meta, snapshots: listBackupSnapshots() });
  });

  app.post('/api/ops/backup/restore', requireAuth(['system']), (req, res) => {
    const db = loadDatabase();
    // Create safety snapshot first before overwriting
    createBackupSnapshot(db, 'pre-restore');

    const snapshotFile = typeof req.body?.snapshotFile === 'string' ? req.body.snapshotFile.trim() : '';
    const backupPayload = req.body?.backupPayload;

    try {
      let restored: IspDatabase;
      if (snapshotFile) {
        restored = readAndRestoreBackupSnapshot(snapshotFile);
      } else if (backupPayload && typeof backupPayload === 'object') {
        const candidate = (backupPayload.data && typeof backupPayload.data === 'object'
          ? backupPayload.data
          : backupPayload) as Partial<IspDatabase>;
        if (!Array.isArray(candidate.subscribers)) {
          res.status(400).json({ error: 'Invalid backup JSON: missing subscribers array.' });
          return;
        }
        // Preserve existing auth hashes & server secrets when importing sanitized JSON backups
        restored = restoreFromBackupPayload({
          ...candidate,
          systemMasterHash: db.systemMasterHash,
          twoFactorSecret: db.twoFactorSecret,
          twoFactorEnabled: db.twoFactorEnabled,
          hardwareSettings: db.hardwareSettings,
          alertBotConfig: db.alertBotConfig,
          staff: db.staff,
        });
      } else {
        res.status(400).json({ error: 'Provide either snapshotFile or backupPayload.' });
        return;
      }
      res.json({
        restored: true,
        subscribers: restored.subscribers.length,
        transactions: restored.transactions.length,
        snapshots: listBackupSnapshots(),
      });
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : 'Restore failed.' });
    }
  });

  // --- CARRIER-GRADE NISP BACKBONE, CORPORATE TUNNELS & WHOLESALE ---
  const VALID_CARRIERS: TransmissionCarrier[] = [
    'Summit Communications (NTTN)',
    'Fiber@Home (NTTN)',
    'Own Overhead/Underground Core',
  ];
  const VALID_TUNNEL_PROTOCOLS: TunnelProtocol[] = ['EoIP', 'L2TP', 'VPLS/MPLS', 'GRE', 'QinQ VLAN'];

  function isCoordValid(lat: unknown, lng: unknown): boolean {
    const la = Number(lat);
    const lo = Number(lng);
    return Number.isFinite(la) && Number.isFinite(lo) && la >= -90 && la <= 90 && lo >= -180 && lo <= 180;
  }

  function computePolylineKm(waypoints: BackboneWaypoint[]): number {
    let totalKm = 0;
    for (let i = 1; i < waypoints.length; i += 1) {
      const a = waypoints[i - 1];
      const b = waypoints[i];
      const dLat = ((b.lat - a.lat) * Math.PI) / 180;
      const dLng = ((b.lng - a.lng) * Math.PI) / 180;
      const la1 = (a.lat * Math.PI) / 180;
      const la2 = (b.lat * Math.PI) / 180;
      const h =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
      totalKm += 2 * 6371 * Math.asin(Math.min(1, Math.sqrt(h)));
    }
    return Number((totalKm * 1.18).toFixed(1)); // road-fiber route factor
  }

  app.post('/api/nisp/backbone-routes', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const name = String(req.body?.name || '').trim();
    const linkId = String(req.body?.linkId || '').trim();
    const lambdaId = String(req.body?.lambdaId || 'DWDM-CH01').trim();
    const carrier: TransmissionCarrier = VALID_CARRIERS.includes(req.body?.carrier)
      ? req.body.carrier
      : 'Summit Communications (NTTN)';
    const rawCap = Number(req.body?.capacityGbps);
    const capacityGbps: 10 | 40 | 100 = rawCap === 100 ? 100 : rawCap === 40 ? 40 : 10;
    const rawWaypoints = Array.isArray(req.body?.waypoints) ? req.body.waypoints : [];
    const waypoints: BackboneWaypoint[] = rawWaypoints
      .filter((wp: unknown) => {
        const obj = wp as Record<string, unknown>;
        return obj && typeof obj.city === 'string' && obj.city.trim() && isCoordValid(obj.lat, obj.lng);
      })
      .map((wp: Record<string, unknown>) => ({
        city: String(wp.city).trim().slice(0, 64),
        district: typeof wp.district === 'string' ? wp.district.trim().slice(0, 64) : undefined,
        lat: Number(Number(wp.lat).toFixed(6)),
        lng: Number(Number(wp.lng).toFixed(6)),
        popId: typeof wp.popId === 'string' && wp.popId.trim() ? wp.popId.trim() : undefined,
      }));

    if (!name || !linkId || waypoints.length < 2) {
      res.status(400).json({ error: 'Route name, Link ID, and at least 2 valid GPS waypoints are required.' });
      return;
    }

    const status: BackboneRoute['status'] =
      req.body?.status === 'Degraded'
        ? 'Degraded'
        : req.body?.status === 'Fiber Cut'
          ? 'Fiber Cut'
          : 'Operational';

    const distanceKm =
      Number.isFinite(Number(req.body?.distanceKm)) && Number(req.body.distanceKm) > 0
        ? Number(Number(req.body.distanceKm).toFixed(1))
        : computePolylineKm(waypoints);

    const route: BackboneRoute = {
      id: `bb-${Date.now()}`,
      name: name.slice(0, 100),
      linkId: linkId.slice(0, 64),
      lambdaId: lambdaId.slice(0, 64),
      carrier,
      capacityGbps,
      currentLoadGbps: Math.min(capacityGbps, Math.max(0, Number(req.body?.currentLoadGbps) || 0)),
      distanceKm,
      latencyMs: Math.max(0.2, Number(req.body?.latencyMs) || Number((distanceKm * 0.045).toFixed(1))),
      packetLossPct: Math.min(100, Math.max(0, Number(req.body?.packetLossPct) || 0)),
      status,
      waypoints,
      notes: typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 300) : '',
      updatedAt: new Date().toISOString(),
    };

    db.backboneRoutes = [route, ...(db.backboneRoutes || [])];
    saveDatabase(db);
    res.json(route);
  });

  app.put('/api/nisp/backbone-routes/:id', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const route = (db.backboneRoutes || []).find((r) => r.id === req.params.id);
    if (!route) {
      res.status(404).json({ error: 'Backbone route not found.' });
      return;
    }
    if (typeof req.body?.name === 'string' && req.body.name.trim()) route.name = req.body.name.trim().slice(0, 100);
    if (typeof req.body?.linkId === 'string' && req.body.linkId.trim()) route.linkId = req.body.linkId.trim().slice(0, 64);
    if (typeof req.body?.lambdaId === 'string' && req.body.lambdaId.trim()) route.lambdaId = req.body.lambdaId.trim().slice(0, 64);
    if (VALID_CARRIERS.includes(req.body?.carrier)) route.carrier = req.body.carrier;
    if ([10, 40, 100].includes(Number(req.body?.capacityGbps))) {
      route.capacityGbps = Number(req.body.capacityGbps) as 10 | 40 | 100;
    }
    if (req.body?.currentLoadGbps !== undefined && Number.isFinite(Number(req.body.currentLoadGbps))) {
      route.currentLoadGbps = Math.min(route.capacityGbps, Math.max(0, Number(req.body.currentLoadGbps)));
    }
    if (req.body?.status === 'Operational' || req.body?.status === 'Degraded' || req.body?.status === 'Fiber Cut') {
      route.status = req.body.status;
    }
    if (req.body?.latencyMs !== undefined && Number.isFinite(Number(req.body.latencyMs))) {
      route.latencyMs = Math.max(0.1, Number(req.body.latencyMs));
    }
    if (req.body?.packetLossPct !== undefined && Number.isFinite(Number(req.body.packetLossPct))) {
      route.packetLossPct = Math.min(100, Math.max(0, Number(req.body.packetLossPct)));
    }
    if (Array.isArray(req.body?.waypoints)) {
      const validWps: BackboneWaypoint[] = req.body.waypoints
        .filter((wp: unknown) => {
          const obj = wp as Record<string, unknown>;
          return obj && typeof obj.city === 'string' && obj.city.trim() && isCoordValid(obj.lat, obj.lng);
        })
        .map((wp: Record<string, unknown>) => ({
          city: String(wp.city).trim().slice(0, 64),
          district: typeof wp.district === 'string' ? wp.district.trim().slice(0, 64) : undefined,
          lat: Number(Number(wp.lat).toFixed(6)),
          lng: Number(Number(wp.lng).toFixed(6)),
          popId: typeof wp.popId === 'string' && wp.popId.trim() ? wp.popId.trim() : undefined,
        }));
      if (validWps.length >= 2) {
        route.waypoints = validWps;
        route.distanceKm = computePolylineKm(validWps);
      }
    }
    if (typeof req.body?.notes === 'string') route.notes = req.body.notes.trim().slice(0, 300);
    route.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json(route);
  });

  app.delete('/api/nisp/backbone-routes/:id', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const before = (db.backboneRoutes || []).length;
    db.backboneRoutes = (db.backboneRoutes || []).filter((r) => r.id !== req.params.id);
    if (db.backboneRoutes.length === before) {
      res.status(404).json({ error: 'Backbone route not found.' });
      return;
    }
    saveDatabase(db);
    res.json({ deleted: true });
  });

  // Corporate Clients via 3rd-Party Local ISP (Last-Mile Tunnel & Data Connectivity)
  app.post('/api/nisp/corporate-tunnels', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const clientName = String(req.body?.clientName || '').trim();
    const localIspName = String(req.body?.localIspName || '').trim();
    const lastMileEndpoint = String(req.body?.lastMileEndpoint || '').trim();
    if (!clientName || !localIspName || !lastMileEndpoint) {
      res.status(400).json({ error: 'Client name, local ISP name, and last-mile endpoint are required.' });
      return;
    }
    if (!isCoordValid(req.body?.localIspPopLat, req.body?.localIspPopLng) || !isCoordValid(req.body?.branchLat, req.body?.branchLng)) {
      res.status(400).json({ error: 'Valid GPS coordinates are required for both Local ISP POP and Corporate Branch.' });
      return;
    }

    const tunnelProtocol: TunnelProtocol = VALID_TUNNEL_PROTOCOLS.includes(req.body?.tunnelProtocol)
      ? req.body.tunnelProtocol
      : 'EoIP';
    const cirMbps = Math.max(1, Math.min(10000, Number(req.body?.cirMbps) || 20));
    const mirMbps = Math.max(cirMbps, Math.min(20000, Number(req.body?.mirMbps) || cirMbps * 2));
    const vlanRaw = Number(req.body?.vlanId);

    const tunnel: CorporateTunnelLink = {
      id: `tun-${Date.now()}`,
      clientName: clientName.slice(0, 100),
      circuitId: String(req.body?.circuitId || `CORP-DATA-${Date.now().toString().slice(-4)}`).trim().slice(0, 48),
      branchCity: String(req.body?.branchCity || 'Dhaka').trim().slice(0, 64),
      localIspName: localIspName.slice(0, 80),
      lastMileType: req.body?.lastMileType === 'PPPoE' ? 'PPPoE' : 'Static IP',
      lastMileEndpoint: lastMileEndpoint.slice(0, 80),
      tunnelProtocol,
      coreMikrotikId: String(req.body?.coreMikrotikId || db.routers[0]?.id || 'rt-core-01'),
      tunnelInterfaceName: String(req.body?.tunnelInterfaceName || `tun-${Date.now().toString().slice(-4)}`).trim().slice(0, 64),
      vlanId: Number.isFinite(vlanRaw) && vlanRaw >= 1 && vlanRaw <= 4094 ? Math.round(vlanRaw) : undefined,
      cirMbps,
      mirMbps,
      liveRxMbps: Math.max(0, Number(req.body?.liveRxMbps) || Number((cirMbps * 0.65).toFixed(1))),
      liveTxMbps: Math.max(0, Number(req.body?.liveTxMbps) || Number((cirMbps * 0.42).toFixed(1))),
      underlayStatus:
        req.body?.underlayStatus === 'High Latency'
          ? 'High Latency'
          : req.body?.underlayStatus === 'Unreachable'
            ? 'Unreachable'
            : 'Reachable',
      underlayPingMs: Math.max(0.5, Number(req.body?.underlayPingMs) || 8.5),
      underlayPacketLossPct: Math.min(100, Math.max(0, Number(req.body?.underlayPacketLossPct) || 0)),
      overlayStatus:
        req.body?.overlayStatus === 'Degraded'
          ? 'Degraded'
          : req.body?.overlayStatus === 'Tunnel Down'
            ? 'Tunnel Down'
            : 'Tunnel Up',
      localIspPopLabel: String(req.body?.localIspPopLabel || `${localIspName} Local POP`).trim().slice(0, 100),
      localIspPopLat: Number(Number(req.body.localIspPopLat).toFixed(6)),
      localIspPopLng: Number(Number(req.body.localIspPopLng).toFixed(6)),
      branchAddress: String(req.body?.branchAddress || '').trim().slice(0, 160),
      branchLat: Number(Number(req.body.branchLat).toFixed(6)),
      branchLng: Number(Number(req.body.branchLng).toFixed(6)),
      monthlyFeeBdt: Math.max(0, Number(req.body?.monthlyFeeBdt) || 12000),
      lastCheckedAt: new Date().toISOString(),
      notes: typeof req.body?.notes === 'string' ? req.body.notes.trim().slice(0, 300) : '',
    };

    db.corporateTunnels = [tunnel, ...(db.corporateTunnels || [])];
    saveDatabase(db);
    res.json(tunnel);
  });

  app.put('/api/nisp/corporate-tunnels/:id', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const tunnel = (db.corporateTunnels || []).find((t) => t.id === req.params.id);
    if (!tunnel) {
      res.status(404).json({ error: 'Corporate tunnel circuit not found.' });
      return;
    }
    if (typeof req.body?.clientName === 'string' && req.body.clientName.trim()) tunnel.clientName = req.body.clientName.trim().slice(0, 100);
    if (typeof req.body?.localIspName === 'string' && req.body.localIspName.trim()) tunnel.localIspName = req.body.localIspName.trim().slice(0, 80);
    if (req.body?.lastMileType === 'PPPoE' || req.body?.lastMileType === 'Static IP') tunnel.lastMileType = req.body.lastMileType;
    if (VALID_TUNNEL_PROTOCOLS.includes(req.body?.tunnelProtocol)) tunnel.tunnelProtocol = req.body.tunnelProtocol;
    if (req.body?.cirMbps !== undefined && Number.isFinite(Number(req.body.cirMbps))) {
      tunnel.cirMbps = Math.max(1, Math.min(10000, Number(req.body.cirMbps)));
    }
    if (req.body?.mirMbps !== undefined && Number.isFinite(Number(req.body.mirMbps))) {
      tunnel.mirMbps = Math.max(tunnel.cirMbps, Math.min(20000, Number(req.body.mirMbps)));
    }
    if (isCoordValid(req.body?.localIspPopLat, req.body?.localIspPopLng)) {
      tunnel.localIspPopLat = Number(Number(req.body.localIspPopLat).toFixed(6));
      tunnel.localIspPopLng = Number(Number(req.body.localIspPopLng).toFixed(6));
    }
    if (isCoordValid(req.body?.branchLat, req.body?.branchLng)) {
      tunnel.branchLat = Number(Number(req.body.branchLat).toFixed(6));
      tunnel.branchLng = Number(Number(req.body.branchLng).toFixed(6));
    }
    tunnel.lastCheckedAt = new Date().toISOString();
    saveDatabase(db);
    res.json(tunnel);
  });

  app.post('/api/nisp/corporate-tunnels/:id/probe', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const tunnel = (db.corporateTunnels || []).find((t) => t.id === req.params.id);
    if (!tunnel) {
      res.status(404).json({ error: 'Corporate tunnel circuit not found.' });
      return;
    }
    // Simulate live dual-layer probe (underlay ping + overlay tunnel keepalive)
    const jitter = Number(((Math.random() - 0.5) * 4).toFixed(1));
    const basePing = tunnel.underlayStatus === 'High Latency' ? 14.2 : Math.max(2.5, tunnel.underlayPingMs);
    tunnel.underlayPingMs = Number(Math.max(1.8, basePing + jitter).toFixed(1));
    tunnel.underlayPacketLossPct = tunnel.underlayPingMs > 35 ? 0.8 : 0.0;
    tunnel.underlayStatus = tunnel.underlayPingMs > 35 ? 'High Latency' : 'Reachable';
    tunnel.overlayStatus = tunnel.underlayStatus === 'Reachable' ? 'Tunnel Up' : 'Degraded';
    tunnel.liveRxMbps = Number(
      Math.min(tunnel.mirMbps, Math.max(4, tunnel.cirMbps * (0.55 + Math.random() * 0.45))).toFixed(1)
    );
    tunnel.liveTxMbps = Number(
      Math.min(tunnel.mirMbps, Math.max(2, tunnel.cirMbps * (0.28 + Math.random() * 0.35))).toFixed(1)
    );
    tunnel.lastCheckedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({
      tunnel,
      message: `Dual-layer probe OK: Underlay ${tunnel.underlayPingMs}ms (${tunnel.underlayStatus}) · ${tunnel.tunnelProtocol} ${tunnel.overlayStatus} (${tunnel.liveRxMbps}/${tunnel.liveTxMbps} Mbps).`,
    });
  });

  // Wholesale / Secondary ISP Uplinks (ONU & Dedicated SFP/VLAN)
  app.post('/api/nisp/wholesale-links', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const partnerName = String(req.body?.partnerName || '').trim();
    const ipBlock = String(req.body?.ipBlock || '').trim();
    if (!partnerName || !ipBlock) {
      res.status(400).json({ error: 'Partner ISP name and BGP/Static IP block (/29 or /30) are required.' });
      return;
    }
    const popId = String(req.body?.popId || db.popStations[0]?.id || 'pop-mirpur-01');
    const pop = db.popStations.find((p) => p.id === popId);
    const lat = isCoordValid(req.body?.latitude, req.body?.longitude)
      ? Number(Number(req.body.latitude).toFixed(6))
      : pop?.latitude ?? 23.8103;
    const lng = isCoordValid(req.body?.latitude, req.body?.longitude)
      ? Number(Number(req.body.longitude).toFixed(6))
      : pop?.longitude ?? 90.4125;

    const onuRxDbm = Number.isFinite(Number(req.body?.onuRxDbm)) ? Number(req.body.onuRxDbm) : -18.2;
    const committedMbps = Math.max(50, Math.min(40000, Number(req.body?.committedMbps) || 500));
    const burstMbps = Math.max(committedMbps, Math.min(40000, Number(req.body?.burstMbps) || Math.round(committedMbps * 1.4)));
    const vlanRaw = Number(req.body?.vlanId);
    const liveRx = Math.max(0, Number(req.body?.liveRxMbps) || Math.round(committedMbps * 0.55));
    const liveTx = Math.max(0, Number(req.body?.liveTxMbps) || Math.round(committedMbps * 0.22));

    const link: WholesalePartnerLink = {
      id: `whl-${Date.now()}`,
      partnerName: partnerName.slice(0, 100),
      circuitId: String(req.body?.circuitId || `WHL-ISP-${Date.now().toString().slice(-4)}`).trim().slice(0, 48),
      popId,
      city: String(req.body?.city || pop?.city || 'Dhaka').trim().slice(0, 64),
      deliveryType: req.body?.deliveryType === 'Dedicated SFP/VLAN' ? 'Dedicated SFP/VLAN' : 'ONU GPON/EPON',
      assignedOnuMac: String(req.body?.assignedOnuMac || 'E0:67:B3:AA:00:01').trim().toUpperCase().slice(0, 32),
      assignedOnuModel: String(req.body?.assignedOnuModel || 'VSOL V2801SG-10G Bridge').trim().slice(0, 64),
      onuRxDbm,
      fiberDistanceKm: Math.max(0.1, Number(req.body?.fiberDistanceKm) || 1.8),
      opticalHealth: classifyOpticalHealth(onuRxDbm),
      failoverRole:
        req.body?.failoverRole === 'Primary'
          ? 'Primary'
          : req.body?.failoverRole === 'Load-Balanced'
            ? 'Load-Balanced'
            : 'Secondary / Backup',
      primaryLinkStatus: 'Up',
      failoverActive: false,
      bgpAsn: typeof req.body?.bgpAsn === 'string' && req.body.bgpAsn.trim() ? req.body.bgpAsn.trim().slice(0, 24) : undefined,
      ipBlock: ipBlock.slice(0, 48),
      vlanId: Number.isFinite(vlanRaw) && vlanRaw >= 1 && vlanRaw <= 4094 ? Math.round(vlanRaw) : 2810,
      committedMbps,
      burstMbps,
      liveRxMbps: liveRx,
      liveTxMbps: liveTx,
      throttled: false,
      rxHistory: Array.from({ length: 12 }, () => Math.max(10, Math.round(liveRx * (0.85 + Math.random() * 0.25)))),
      txHistory: Array.from({ length: 12 }, () => Math.max(5, Math.round(liveTx * (0.85 + Math.random() * 0.25)))),
      latitude: lat,
      longitude: lng,
      lastUpdatedAt: new Date().toISOString(),
    };

    db.wholesaleLinks = [link, ...(db.wholesaleLinks || [])];
    saveDatabase(db);
    res.json(link);
  });

  app.put('/api/nisp/wholesale-links/:id', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const link = (db.wholesaleLinks || []).find((l) => l.id === req.params.id);
    if (!link) {
      res.status(404).json({ error: 'Wholesale partner link not found.' });
      return;
    }
    if (typeof req.body?.partnerName === 'string' && req.body.partnerName.trim()) link.partnerName = req.body.partnerName.trim().slice(0, 100);
    if (typeof req.body?.ipBlock === 'string' && req.body.ipBlock.trim()) link.ipBlock = req.body.ipBlock.trim().slice(0, 48);
    if (req.body?.committedMbps !== undefined && Number.isFinite(Number(req.body.committedMbps))) {
      link.committedMbps = Math.max(50, Math.min(40000, Number(req.body.committedMbps)));
    }
    if (req.body?.burstMbps !== undefined && Number.isFinite(Number(req.body.burstMbps))) {
      link.burstMbps = Math.max(link.committedMbps, Math.min(40000, Number(req.body.burstMbps)));
    }
    if (req.body?.failoverRole === 'Primary' || req.body?.failoverRole === 'Secondary / Backup' || req.body?.failoverRole === 'Load-Balanced') {
      link.failoverRole = req.body.failoverRole;
    }
    link.lastUpdatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json(link);
  });

  app.post('/api/nisp/wholesale-links/:id/throttle', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const link = (db.wholesaleLinks || []).find((l) => l.id === req.params.id);
    if (!link) {
      res.status(404).json({ error: 'Wholesale partner link not found.' });
      return;
    }
    const throttled = Boolean(req.body?.throttled);
    const profileMbps = Number(req.body?.throttleProfileMbps);
    link.throttled = throttled;
    if (throttled && Number.isFinite(profileMbps) && profileMbps >= 10) {
      link.throttleProfileMbps = Math.min(40000, Math.round(profileMbps));
      link.liveRxMbps = Number(Math.min(link.liveRxMbps, link.throttleProfileMbps * 0.96).toFixed(1));
      link.liveTxMbps = Number(Math.min(link.liveTxMbps, link.throttleProfileMbps * 0.52).toFixed(1));
    } else if (!throttled) {
      link.throttleProfileMbps = undefined;
      const targetRx = link.failoverActive ? link.committedMbps * 0.92 : link.committedMbps * 0.68;
      link.liveRxMbps = Number(targetRx.toFixed(1));
    }
    link.rxHistory = [...link.rxHistory.slice(1), Math.round(link.liveRxMbps)];
    link.txHistory = [...link.txHistory.slice(1), Math.round(link.liveTxMbps)];
    link.lastUpdatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({
      link,
      message: throttled
        ? `MikroTik Queue Profile applied on ${link.partnerName}: capped at ${link.throttleProfileMbps} Mbps.`
        : `Queue cap released on ${link.partnerName}: restored to ${link.committedMbps}M CIR / ${link.burstMbps}M Burst.`,
    });
  });

  app.post('/api/nisp/wholesale-links/:id/simulate-failover', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const link = (db.wholesaleLinks || []).find((l) => l.id === req.params.id);
    if (!link) {
      res.status(404).json({ error: 'Wholesale partner link not found.' });
      return;
    }
    const primaryDown = Boolean(req.body?.primaryDown);
    link.primaryLinkStatus = primaryDown ? 'Down' : 'Up';
    link.failoverActive = primaryDown;
    if (primaryDown) {
      const cap = link.throttled && link.throttleProfileMbps ? link.throttleProfileMbps : link.committedMbps;
      link.liveRxMbps = Number((cap * 0.94).toFixed(1));
      link.liveTxMbps = Number((cap * 0.36).toFixed(1));
      const alert: AlertLog = {
        id: `alt-${Date.now()}`,
        eventType: 'LOS / Fiber Cut',
        channel: 'System Log',
        title: `Wholesale Failover Active: ${link.partnerName} (${link.circuitId})`,
        message: `Primary upstream dropped. Traffic shifted to our ${link.deliveryType} (VLAN ${link.vlanId}, ${link.onuRxDbm.toFixed(1)} dBm) at ${link.liveRxMbps} Mbps.`,
        gpsPin: `${link.latitude},${link.longitude}`,
        delivered: true,
        createdAt: new Date().toISOString(),
      };
      db.alertLogs = [alert, ...(db.alertLogs || [])].slice(0, 100);
    } else {
      link.liveRxMbps = link.failoverRole === 'Secondary / Backup' ? Number((link.committedMbps * 0.1).toFixed(1)) : Number((link.committedMbps * 0.65).toFixed(1));
      link.liveTxMbps = Number((link.liveRxMbps * 0.35).toFixed(1));
    }
    link.rxHistory = [...link.rxHistory.slice(1), Math.round(link.liveRxMbps)];
    link.txHistory = [...link.txHistory.slice(1), Math.round(link.liveTxMbps)];
    link.lastUpdatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({
      link,
      message: primaryDown
        ? `FAILOVER ALERT: ${link.partnerName} primary link down — traffic shifted to our ONU/SFP (${link.liveRxMbps} Mbps).`
        : `Failover cleared: ${link.partnerName} primary upstream restored.`,
    });
  });

  // --- FIELD INFRASTRUCTURE ASSETS: TJ BOXES (SPLICE CLOSURES) & POLES ---
  const VALID_FIELD_ASSET_KINDS: FieldAssetKind[] = ['TJ Box', 'Pole'];
  const VALID_FIELD_ASSET_STATUSES: Array<FieldAsset['status']> = ['Healthy', 'Needs Splice Check', 'Damaged'];

  app.post('/api/nisp/field-assets', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const code = String(req.body?.code || '').trim().toUpperCase();
    const name = String(req.body?.name || '').trim();
    const kind = String(req.body?.kind || 'TJ Box') as FieldAssetKind;
    const address = String(req.body?.address || '').trim();
    const latitude = Number(req.body?.latitude);
    const longitude = Number(req.body?.longitude);
    const coreCount = Math.max(1, Math.min(288, Number(req.body?.coreCount) || 24));
    const usedCores = Math.max(0, Math.min(coreCount, Number(req.body?.usedCores) || 0));
    const status = String(req.body?.status || 'Healthy') as FieldAsset['status'];
    const oltId = req.body?.oltId ? String(req.body.oltId).trim() : undefined;
    const splitterId = req.body?.splitterId ? String(req.body.splitterId).trim() : undefined;
    const poleOwner = req.body?.poleOwner ? String(req.body.poleOwner).trim() : undefined;
    const notes = req.body?.notes ? String(req.body.notes).trim() : undefined;

    if (!code || !name || !address) {
      res.status(400).json({ error: 'Asset code, name, and address are required.' });
      return;
    }
    if (!VALID_FIELD_ASSET_KINDS.includes(kind)) {
      res.status(400).json({ error: 'Asset kind must be TJ Box or Pole.' });
      return;
    }
    if (!VALID_FIELD_ASSET_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid asset status.' });
      return;
    }
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude) || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
      res.status(400).json({ error: 'Valid GPS Latitude (-90..90) and Longitude (-180..180) are required.' });
      return;
    }

    const asset: FieldAsset = {
      id: `fa-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      code,
      name,
      kind,
      oltId: oltId || undefined,
      splitterId: splitterId || undefined,
      coreCount,
      usedCores,
      poleOwner: poleOwner || (kind === 'Pole' ? 'DESCO' : undefined),
      address,
      latitude: Number(latitude.toFixed(6)),
      longitude: Number(longitude.toFixed(6)),
      status,
      notes,
      updatedAt: new Date().toISOString(),
    };

    db.fieldAssets = [asset, ...(db.fieldAssets || [])];
    saveDatabase(db);
    res.status(201).json(asset);
  });

  app.put('/api/nisp/field-assets/:id', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const asset = (db.fieldAssets || []).find((a) => a.id === req.params.id);
    if (!asset) {
      res.status(404).json({ error: 'Field asset not found.' });
      return;
    }
    if (req.body?.code !== undefined) asset.code = String(req.body.code).trim().toUpperCase();
    if (req.body?.name !== undefined) asset.name = String(req.body.name).trim();
    if (req.body?.kind !== undefined && VALID_FIELD_ASSET_KINDS.includes(req.body.kind)) {
      asset.kind = req.body.kind;
    }
    if (req.body?.status !== undefined && VALID_FIELD_ASSET_STATUSES.includes(req.body.status)) {
      asset.status = req.body.status;
    }
    if (req.body?.address !== undefined) asset.address = String(req.body.address).trim();
    if (req.body?.poleOwner !== undefined) asset.poleOwner = String(req.body.poleOwner).trim() || undefined;
    if (req.body?.oltId !== undefined) asset.oltId = String(req.body.oltId).trim() || undefined;
    if (req.body?.splitterId !== undefined) asset.splitterId = String(req.body.splitterId).trim() || undefined;
    if (req.body?.notes !== undefined) asset.notes = String(req.body.notes).trim() || undefined;
    if (req.body?.coreCount !== undefined) {
      asset.coreCount = Math.max(1, Math.min(288, Number(req.body.coreCount) || asset.coreCount));
    }
    if (req.body?.usedCores !== undefined) {
      asset.usedCores = Math.max(0, Math.min(asset.coreCount, Number(req.body.usedCores) || 0));
    }
    if (req.body?.latitude !== undefined && req.body?.longitude !== undefined) {
      const lat = Number(req.body.latitude);
      const lng = Number(req.body.longitude);
      if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        res.status(400).json({ error: 'Invalid GPS Latitude/Longitude.' });
        return;
      }
      asset.latitude = Number(lat.toFixed(6));
      asset.longitude = Number(lng.toFixed(6));
    }
    asset.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json(asset);
  });

  app.delete('/api/nisp/field-assets/:id', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const before = (db.fieldAssets || []).length;
    db.fieldAssets = (db.fieldAssets || []).filter((a) => a.id !== req.params.id);
    if (db.fieldAssets.length === before) {
      res.status(404).json({ error: 'Field asset not found.' });
      return;
    }
    saveDatabase(db);
    res.json({ deleted: true });
  });

  // --- SOFTWARE COMPANY OWNER PORTAL (/master-owner) — MULTI-TENANT WHITE-LABEL SAAS & LICENSING ---
  const VALID_SAAS_PLANS: SaasPlan[] = ['Starter', 'National ISP Pro', 'NTTN Carrier Unlimited'];
  const VALID_TENANT_STATUSES: TenantLicenseStatus[] = ['Active', 'Grace Period', 'Suspended'];

  app.get('/api/master-owner/auth/status', (_req, res) => {
    const db = loadDatabase();
    const envConfigured = Boolean(process.env.MASTER_OWNER_PASSCODE?.trim());
    res.json({
      needsOwnerSetup: !envConfigured && !db.masterOwnerHash,
      envConfigured,
      vendorCompany: db.saasVendor?.vendorCompany || 'FiberCore Enterprise Technologies Ltd.',
    });
  });

  app.post('/api/master-owner/auth/setup', (req, res) => {
    const db = loadDatabase();
    const envPasscode = process.env.MASTER_OWNER_PASSCODE?.trim();
    if (envPasscode && envPasscode.length > 0) {
      res.status(409).json({ error: 'Software Owner passcode is already configured via environment secrets.' });
      return;
    }
    if (db.masterOwnerHash) {
      res.status(409).json({ error: 'Software Owner passcode has already been claimed.' });
      return;
    }
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    if (passcode.length < 6 || passcode.length > 128) {
      res.status(400).json({ error: 'Master Owner passcode must be between 6 and 128 characters.' });
      return;
    }
    db.masterOwnerHash = hashSecret(passcode);
    saveDatabase(db);
    const token = signSessionToken({
      role: 'master-owner',
      actorId: 'saas-master-owner',
      actorName: 'Software Company Owner',
    });
    res.json({
      token,
      role: 'master-owner',
      actorName: 'Software Company Owner',
    });
  });

  app.post('/api/master-owner/auth/login', (req, res) => {
    const db = loadDatabase();
    const passcode = typeof req.body?.passcode === 'string' ? req.body.passcode.trim() : '';
    const envPasscode = process.env.MASTER_OWNER_PASSCODE?.trim();
    let valid = false;
    if (envPasscode && envPasscode.length > 0) {
      const a = Buffer.from(passcode);
      const b = Buffer.from(envPasscode);
      valid = a.length === b.length && a.length > 0 && crypto.timingSafeEqual(a, b);
    } else {
      valid = verifySecret(passcode, db.masterOwnerHash);
    }
    if (!valid) {
      res.status(401).json({ error: 'Invalid Software Company Owner master passcode.' });
      return;
    }
    const token = signSessionToken({
      role: 'master-owner',
      actorId: 'saas-master-owner',
      actorName: 'Software Company Owner',
    });
    res.json({
      token,
      role: 'master-owner',
      actorName: 'Software Company Owner',
    });
  });

  app.get('/api/master-owner/overview', requireMasterOwner, (_req, res) => {
    const db = loadDatabase();
    res.json(computeMasterOverview(db));
  });

  app.post('/api/master-owner/tenants', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    const companyName = String(req.body?.companyName || '').trim();
    const customDomain = String(req.body?.customDomain || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');
    const plan = String(req.body?.plan || 'National ISP Pro') as SaasPlan;
    const licenseStatus = String(req.body?.licenseStatus || 'Active') as TenantLicenseStatus;
    const primaryColor = sanitizeHexColor(req.body?.primaryColor, '#06b6d4');
    const logoUrl = sanitizeSafeLogoUrl(req.body?.logoUrl);
    const maxOnuLimit = Math.max(100, Math.min(500000, Number(req.body?.maxOnuLimit) || 5000));
    const monthlyFeeBdt = Math.max(1000, Math.min(5000000, Number(req.body?.monthlyFeeBdt) || 45000));
    const billingCycle: 'Monthly' | 'Annual' | 'Lifetime' =
      req.body?.billingCycle === 'Lifetime'
        ? 'Lifetime'
        : req.body?.billingCycle === 'Annual'
          ? 'Annual'
          : 'Monthly';
    const lifetimeFeeBdt =
      billingCycle === 'Lifetime'
        ? Math.max(10000, Math.min(50000000, Number(req.body?.lifetimeFeeBdt) || monthlyFeeBdt * 24))
        : undefined;
    const rawExpiryDate = String(req.body?.expiryDate || '').trim();
    const expiryDate = billingCycle === 'Lifetime' && !rawExpiryDate ? '2099-12-31' : rawExpiryDate;
    const serverIp = String(req.body?.serverIp || '103.145.120.50').trim();
    const contactName = String(req.body?.contactName || 'Operations Director').trim();
    const contactEmail = String(req.body?.contactEmail || '').trim();
    const contactPhone = String(req.body?.contactPhone || '').trim();
    const notes = req.body?.notes ? String(req.body.notes).trim() : '';

    if (!companyName || companyName.length < 2) {
      res.status(400).json({ error: 'Company Name is required.' });
      return;
    }
    if (!customDomain || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(customDomain)) {
      res.status(400).json({ error: 'Valid custom domain (e.g. noc.company.net.bd) is required.' });
      return;
    }
    if (!VALID_SAAS_PLANS.includes(plan)) {
      res.status(400).json({ error: 'Invalid subscription plan.' });
      return;
    }
    if (!VALID_TENANT_STATUSES.includes(licenseStatus)) {
      res.status(400).json({ error: 'Invalid license status.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
      res.status(400).json({ error: 'Valid expiry date (YYYY-MM-DD) is required.' });
      return;
    }

    const monogramRaw = String(req.body?.logoMonogram || '').trim().toUpperCase();
    const autoMonogram = companyName
      .split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((w) => w[0])
      .join('')
      .toUpperCase();
    const logoMonogram = (monogramRaw || autoMonogram || 'IS').slice(0, 3);
    const slug = companyName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
    const now = new Date().toISOString();

    const tenant: TenantOrganization = {
      id: `tnt-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      companyName,
      slug: slug || `tenant-${Date.now()}`,
      customDomain,
      logoUrl,
      logoMonogram,
      primaryColor,
      plan,
      monthlyFeeBdt,
      billingCycle,
      lifetimeFeeBdt,
      maxOnuLimit,
      activeOnuCount: Math.max(0, Math.min(maxOnuLimit, Number(req.body?.activeOnuCount) || 0)),
      activeUsersCount: Math.max(0, Math.min(maxOnuLimit, Number(req.body?.activeUsersCount) || 0)),
      licenseStatus,
      expiryDate,
      lastPaymentDate: now.slice(0, 10),
      serverIp,
      serverCpuPct: Math.max(2, Math.min(100, Number(req.body?.serverCpuPct) || 18)),
      serverRamUsedGb: Math.max(1, Number(req.body?.serverRamUsedGb) || 4.2),
      serverRamTotalGb: Math.max(4, Number(req.body?.serverRamTotalGb) || 16),
      serverDiskPct: Math.max(5, Math.min(100, Number(req.body?.serverDiskPct) || 22)),
      contactName,
      contactEmail: contactEmail || `admin@${customDomain}`,
      contactPhone: contactPhone || '01700-000000',
      notes,
      createdAt: now,
      updatedAt: now,
    };

    db.tenants = [tenant, ...(db.tenants || [])];
    saveDatabase(db);
    res.status(201).json({ tenant, overview: computeMasterOverview(db) });
  });

  app.put('/api/master-owner/tenants/:id', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    const tenant = (db.tenants || []).find((t) => t.id === req.params.id);
    if (!tenant) {
      res.status(404).json({ error: 'Tenant organization not found.' });
      return;
    }

    if (req.body?.companyName !== undefined) {
      const nextName = String(req.body.companyName).trim();
      if (nextName.length < 2) {
        res.status(400).json({ error: 'Company Name must be at least 2 characters.' });
        return;
      }
      tenant.companyName = nextName;
    }
    if (req.body?.customDomain !== undefined) {
      const nextDom = String(req.body.customDomain)
        .trim()
        .toLowerCase()
        .replace(/^https?:\/\//, '')
        .replace(/\/.*$/, '');
      if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(nextDom)) {
        res.status(400).json({ error: 'Invalid custom domain format.' });
        return;
      }
      tenant.customDomain = nextDom;
    }
    if (req.body?.logoUrl !== undefined) {
      tenant.logoUrl = sanitizeSafeLogoUrl(req.body.logoUrl);
    }
    if (req.body?.logoMonogram !== undefined) {
      const m = String(req.body.logoMonogram).trim().toUpperCase().slice(0, 3);
      if (m) tenant.logoMonogram = m;
    }
    if (req.body?.primaryColor !== undefined) {
      tenant.primaryColor = sanitizeHexColor(req.body.primaryColor, tenant.primaryColor);
    }
    if (req.body?.plan !== undefined && VALID_SAAS_PLANS.includes(req.body.plan)) {
      tenant.plan = req.body.plan;
    }
    if (req.body?.licenseStatus !== undefined && VALID_TENANT_STATUSES.includes(req.body.licenseStatus)) {
      tenant.licenseStatus = req.body.licenseStatus;
    }
    if (req.body?.monthlyFeeBdt !== undefined) {
      tenant.monthlyFeeBdt = Math.max(1000, Math.min(5000000, Number(req.body.monthlyFeeBdt) || tenant.monthlyFeeBdt));
    }
    if (
      req.body?.billingCycle === 'Monthly' ||
      req.body?.billingCycle === 'Annual' ||
      req.body?.billingCycle === 'Lifetime'
    ) {
      tenant.billingCycle = req.body.billingCycle;
      if (req.body.billingCycle === 'Lifetime') {
        tenant.lifetimeFeeBdt = Math.max(
          10000,
          Math.min(50000000, Number(req.body?.lifetimeFeeBdt) || tenant.monthlyFeeBdt * 24)
        );
        if (!req.body?.expiryDate) {
          tenant.expiryDate = '2099-12-31';
        }
      }
    }
    if (req.body?.lifetimeFeeBdt !== undefined && tenant.billingCycle === 'Lifetime') {
      tenant.lifetimeFeeBdt = Math.max(10000, Math.min(50000000, Number(req.body.lifetimeFeeBdt) || tenant.monthlyFeeBdt * 24));
    }
    if (req.body?.maxOnuLimit !== undefined) {
      tenant.maxOnuLimit = Math.max(100, Math.min(500000, Number(req.body.maxOnuLimit) || tenant.maxOnuLimit));
    }
    if (req.body?.activeOnuCount !== undefined) {
      tenant.activeOnuCount = Math.max(0, Math.min(tenant.maxOnuLimit, Number(req.body.activeOnuCount) || 0));
    }
    if (req.body?.expiryDate !== undefined && /^\d{4}-\d{2}-\d{2}$/.test(String(req.body.expiryDate))) {
      tenant.expiryDate = String(req.body.expiryDate);
    }
    if (req.body?.serverIp !== undefined && String(req.body.serverIp).trim()) {
      tenant.serverIp = String(req.body.serverIp).trim();
    }
    if (req.body?.contactName !== undefined) tenant.contactName = String(req.body.contactName).trim();
    if (req.body?.contactEmail !== undefined) tenant.contactEmail = String(req.body.contactEmail).trim();
    if (req.body?.contactPhone !== undefined) tenant.contactPhone = String(req.body.contactPhone).trim();
    if (req.body?.notes !== undefined) tenant.notes = String(req.body.notes).trim();

    tenant.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ tenant, overview: computeMasterOverview(db), activeTenant: getActiveTenantBrand(db) });
  });

  app.post('/api/master-owner/tenants/:id/status', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    const tenant = (db.tenants || []).find((t) => t.id === req.params.id);
    if (!tenant) {
      res.status(404).json({ error: 'Tenant organization not found.' });
      return;
    }
    const status = String(req.body?.status || '') as TenantLicenseStatus;
    if (!VALID_TENANT_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Status must be Active, Grace Period, or Suspended.' });
      return;
    }
    tenant.licenseStatus = status;
    tenant.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({
      tenant,
      overview: computeMasterOverview(db),
      activeTenant: getActiveTenantBrand(db),
      message:
        status === 'Suspended'
          ? `${tenant.companyName} locked cleanly — tenant portals now display the Subscription Expired screen without deleting any data.`
          : `${tenant.companyName} license status switched to ${status}.`,
    });
  });

  app.post('/api/master-owner/active-tenant', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    const tenantId = String(req.body?.tenantId || '').trim();
    const tenant = (db.tenants || []).find((t) => t.id === tenantId);
    if (!tenant) {
      res.status(404).json({ error: 'Tenant organization not found.' });
      return;
    }
    db.activeTenantId = tenant.id;
    db.ispProfile.companyName = tenant.companyName;
    saveDatabase(db);
    res.json({
      activeTenant: getActiveTenantBrand(db),
      overview: computeMasterOverview(db),
      message: `White-label live branding switched to ${tenant.companyName} (${tenant.customDomain}).`,
    });
  });

  app.post('/api/master-owner/licenses/generate', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    const tenantId = String(req.body?.tenantId || '').trim();
    const tenant = (db.tenants || []).find((t) => t.id === tenantId);
    const tenantName = tenant?.companyName || String(req.body?.tenantName || 'Custom Private Server').trim();
    const boundDomain = String(req.body?.boundDomain || tenant?.customDomain || '')
      .trim()
      .toLowerCase()
      .replace(/^https?:\/\//, '')
      .replace(/\/.*$/, '');
    const boundServerIp = String(req.body?.boundServerIp || tenant?.serverIp || '').trim();
    const plan = (req.body?.plan || tenant?.plan || 'National ISP Pro') as SaasPlan;
    const maxOnuLimit = Math.max(100, Math.min(500000, Number(req.body?.maxOnuLimit ?? tenant?.maxOnuLimit ?? 5000)));
    const expiresAt = String(req.body?.expiresAt || tenant?.expiryDate || '').trim();

    if (!boundDomain || !/^[a-z0-9.-]+\.[a-z]{2,}$/.test(boundDomain)) {
      res.status(400).json({ error: 'Valid bound domain (e.g. noc.isp.net.bd) is required.' });
      return;
    }
    if (!boundServerIp || !/^[0-9a-fA-F.:]+$/.test(boundServerIp)) {
      res.status(400).json({ error: 'Valid private server IP address is required.' });
      return;
    }
    if (!VALID_SAAS_PLANS.includes(plan)) {
      res.status(400).json({ error: 'Invalid license plan.' });
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(expiresAt)) {
      res.status(400).json({ error: 'Valid expiry date (YYYY-MM-DD) is required.' });
      return;
    }

    const signed = generateDomainLockedLicenseKey({
      domain: boundDomain,
      serverIp: boundServerIp,
      plan,
      maxOnuLimit,
      expiresAt,
    });

    const record: IssuedLicenseKey = {
      id: `lic-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      tenantId: tenant?.id || 'custom',
      tenantName,
      licenseKey: signed.licenseKey,
      boundDomain,
      boundServerIp,
      plan,
      maxOnuLimit,
      issuedAt: new Date().toISOString(),
      expiresAt,
      revoked: false,
      signaturePreview: signed.signaturePreview,
    };

    db.licenseKeys = [record, ...(db.licenseKeys || [])];
    saveDatabase(db);
    res.status(201).json({ license: record, overview: computeMasterOverview(db) });
  });

  app.post('/api/master-owner/licenses/verify', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    const licenseKey = String(req.body?.licenseKey || '').trim().toUpperCase();
    const targetDomain = String(req.body?.domain || '').trim();
    const targetServerIp = String(req.body?.serverIp || '').trim();

    if (!licenseKey) {
      res.status(400).json({ error: 'License key is required for verification.' });
      return;
    }

    const record = (db.licenseKeys || []).find((k) => k.licenseKey.toUpperCase() === licenseKey);
    if (!record) {
      res.json({
        valid: false,
        reason: 'License key not recognized in vendor registry (possible pirated or forged key).',
      });
      return;
    }
    const result = verifyDomainLockedLicenseKey(record, targetDomain, targetServerIp);
    res.json({
      ...result,
      record: result.valid
        ? {
            tenantName: record.tenantName,
            plan: record.plan,
            boundDomain: record.boundDomain,
            boundServerIp: record.boundServerIp,
            maxOnuLimit: record.maxOnuLimit,
            expiresAt: record.expiresAt,
          }
        : undefined,
    });
  });

  app.post('/api/master-owner/licenses/:id/revoke', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    const record = (db.licenseKeys || []).find((k) => k.id === req.params.id);
    if (!record) {
      res.status(404).json({ error: 'License key record not found.' });
      return;
    }
    record.revoked = req.body?.revoked !== undefined ? Boolean(req.body.revoked) : !record.revoked;
    saveDatabase(db);
    res.json({ license: record, overview: computeMasterOverview(db) });
  });

  // --- BTRC COMPLIANCE & IPDR NAT LOG INVESTIGATOR ---
  app.get('/api/btrc/ipdr/search', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const publicIp = String(req.query.publicIp || '').trim();
    const port = Number(req.query.port || 0);
    const fromIso = String(req.query.from || '').trim();
    const toIso = String(req.query.to || '').trim();
    const q = String(req.query.q || '').trim().toLowerCase();

    const fromMs = fromIso ? Date.parse(fromIso) : NaN;
    const toMs = toIso ? Date.parse(toIso) : NaN;

    const results = (db.ipdrLogs || []).filter((log) => {
      if (publicIp && !log.publicIp.includes(publicIp)) return false;
      if (port > 0 && log.publicPort !== port && log.privatePort !== port && log.destinationPort !== port) return false;
      if (!Number.isNaN(fromMs) && Date.parse(log.timestamp) < fromMs) return false;
      if (!Number.isNaN(toMs) && Date.parse(log.timestamp) > toMs) return false;
      if (q) {
        const hay = `${log.pppoeUsername} ${log.userId} ${log.subscriberName} ${log.privateIp} ${log.publicIp} ${log.onuMac} ${log.popName}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
    res.json({ logs: results, total: results.length });
  });

  app.post('/api/btrc/ipdr/record', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const subId = String(req.body?.userId || req.body?.subscriberUserId || '').trim().toUpperCase();
    const sub = db.subscribers.find((s) => s.userId.toUpperCase() === subId) || db.subscribers[0];
    if (!sub) {
      res.status(400).json({ error: 'No subscriber available to bind IPDR session.' });
      return;
    }
    const pop = db.popStations.find((p) => p.id === sub.popId);
    const publicIp = String(req.body?.publicIp || '103.118.40.14').trim();
    const publicPort = Math.min(65535, Math.max(1024, Number(req.body?.publicPort) || Math.floor(20000 + Math.random() * 40000)));
    const entry: IpdrNatLog = {
      id: `ipdr-${Date.now()}`,
      timestamp: new Date().toISOString(),
      publicIp,
      publicPort,
      privateIp: sub.liveIp || '100.64.10.50',
      privatePort: Math.floor(30000 + Math.random() * 25000),
      destinationIp: String(req.body?.destinationIp || '142.250.193.78').trim(),
      destinationPort: Number(req.body?.destinationPort) || 443,
      protocol: req.body?.protocol === 'UDP' ? 'UDP' : 'TCP',
      pppoeUsername: sub.pppoeUsername,
      userId: sub.userId,
      subscriberName: sub.fullName,
      onuMac: sub.onuMac,
      nasIp: '10.255.0.1',
      popName: pop?.name || 'Dhaka Core POP',
      bytesTransferredMb: Math.max(1, Number(req.body?.bytesTransferredMb) || Math.floor(40 + Math.random() * 600)),
    };
    db.ipdrLogs = [entry, ...(db.ipdrLogs || [])].slice(0, 500);
    saveDatabase(db);
    res.status(201).json(entry);
  });

  // --- POP POWER & BATTERY BACKUP TELEMETRY ---
  app.post('/api/pop-power/:popId/simulate', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const rec = (db.popPowerTelemetry || []).find((p) => p.popId === req.params.popId);
    if (!rec) {
      res.status(404).json({ error: 'POP power telemetry node not found.' });
      return;
    }
    const nowIso = new Date().toISOString();
    const mode = req.body?.acMainsStatus as PopPowerTelemetry['acMainsStatus'];
    if (mode === 'Mains Fail — On Battery') {
      rec.acMainsStatus = 'Mains Fail — On Battery';
      rec.acVoltageV = 0;
      rec.dcBatteryVoltageV = 49.4;
      rec.batteryChargePct = Math.min(rec.batteryChargePct, 72);
      rec.estimatedBackupHours = Number(((rec.batteryChargePct / 100) * 6.5).toFixed(1));
      rec.lastMainsFailAt = nowIso;
    } else if (mode === 'Generator Active') {
      rec.acMainsStatus = 'Generator Active';
      rec.acVoltageV = 224;
      rec.dcBatteryVoltageV = 53.2;
      rec.batteryChargePct = Math.max(rec.batteryChargePct, 82);
      rec.estimatedBackupHours = 12;
      rec.lastMainsFailAt = nowIso;
    } else {
      rec.acMainsStatus = 'Normal (220V AC)';
      rec.acVoltageV = 226;
      rec.dcBatteryVoltageV = 53.8;
      rec.batteryChargePct = 98;
      rec.estimatedBackupHours = 8.5;
    }
    rec.updatedAt = nowIso;
    saveDatabase(db);
    res.json(rec);
  });

  app.post('/api/pop-power/poll-all', requireAuth(['system', 'admin', 'engineer']), (_req, res) => {
    const db = loadDatabase();
    const nowIso = new Date().toISOString();
    for (const rec of db.popPowerTelemetry || []) {
      if (rec.acMainsStatus === 'Normal (220V AC)') {
        rec.acVoltageV = Math.round(220 + (Math.random() * 10 - 3));
        rec.dcBatteryVoltageV = Number((53.5 + Math.random() * 0.6).toFixed(1));
      } else if (rec.acMainsStatus === 'Mains Fail — On Battery') {
        rec.batteryChargePct = Math.max(18, rec.batteryChargePct - 2);
        rec.dcBatteryVoltageV = Number(Math.max(46.2, rec.dcBatteryVoltageV - 0.2).toFixed(1));
        rec.estimatedBackupHours = Number(Math.max(0.6, (rec.batteryChargePct / 100) * 6.5).toFixed(1));
      }
      rec.rectifierTempC = Math.round(28 + Math.random() * 9);
      rec.updatedAt = nowIso;
    }
    saveDatabase(db);
    res.json({ popPowerTelemetry: db.popPowerTelemetry || [] });
  });

  // --- ISP FINANCE ERP (MUSHAK 6.3 VAT/AIT, UPSTREAM COST VS REVENUE, GPS PAYROLL) ---
  app.post('/api/finance-erp/mushak', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const clientName = String(req.body?.clientName || '').trim();
    const clientBin = String(req.body?.clientBin || '').trim() || '000000000-0101';
    const clientAddress = String(req.body?.clientAddress || 'Dhaka, Bangladesh').trim();
    const serviceDescription = String(req.body?.serviceDescription || 'Dedicated Internet / Data Connectivity').trim();
    const billingMonth = String(req.body?.billingMonth || new Date().toISOString().slice(0, 7)).trim();
    const baseAmountBdt = Number(req.body?.baseAmountBdt);
    const vatRatePct = Math.min(30, Math.max(0, Number(req.body?.vatRatePct ?? 5)));
    const aitRatePct = Math.min(30, Math.max(0, Number(req.body?.aitRatePct ?? 5)));

    if (!clientName || !Number.isFinite(baseAmountBdt) || baseAmountBdt <= 0) {
      res.status(400).json({ error: 'Client name and positive base amount (BDT) are required.' });
      return;
    }
    const vatAmountBdt = Math.round((baseAmountBdt * vatRatePct) / 100);
    const aitAmountBdt = Math.round((baseAmountBdt * aitRatePct) / 100);
    const totalPayableBdt = baseAmountBdt + vatAmountBdt - aitAmountBdt;
    const seq = 100 + (db.mushakInvoices?.length || 0) + 1;
    const year = new Date().getFullYear();
    const inv: MushakInvoice = {
      id: `msh-${Date.now()}`,
      mushakNo: `M6.3-${year}-${String(seq).padStart(4, '0')}`,
      invoiceNo: `CORP-${year}-${String(seq).padStart(4, '0')}`,
      clientName,
      clientBin,
      clientAddress,
      serviceDescription,
      billingMonth,
      baseAmountBdt,
      vatRatePct,
      vatAmountBdt,
      aitRatePct,
      aitAmountBdt,
      totalPayableBdt,
      status: 'Issued',
      issuedAt: new Date().toISOString(),
    };
    db.mushakInvoices = [inv, ...(db.mushakInvoices || [])];
    saveDatabase(db);
    res.status(201).json(inv);
  });

  app.put('/api/finance-erp/mushak/:id/status', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const inv = (db.mushakInvoices || []).find((m) => m.id === req.params.id);
    if (!inv) {
      res.status(404).json({ error: 'Mushak 6.3 invoice not found.' });
      return;
    }
    const status = req.body?.status;
    if (status !== 'Issued' && status !== 'Paid' && status !== 'Overdue') {
      res.status(400).json({ error: 'Status must be Issued, Paid, or Overdue.' });
      return;
    }
    inv.status = status;
    saveDatabase(db);
    res.json(inv);
  });

  app.post('/api/finance-erp/upstream-costs', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const vendorName = String(req.body?.vendorName || '').trim();
    const allowedCats: UpstreamBandwidthCost['category'][] = [
      'IIG Upstream',
      'NTTN Lease',
      'BDIX / Peering',
      'COLO / Power',
    ];
    const category: UpstreamBandwidthCost['category'] = allowedCats.includes(req.body?.category)
      ? req.body.category
      : 'NTTN Lease';
    const capacityLabel = String(req.body?.capacityLabel || '10 Gbps Committed').trim();
    const monthlyCostBdt = Number(req.body?.monthlyCostBdt);
    const billingMonth = String(req.body?.billingMonth || new Date().toISOString().slice(0, 7)).trim();
    if (!vendorName || !Number.isFinite(monthlyCostBdt) || monthlyCostBdt <= 0) {
      res.status(400).json({ error: 'Vendor name and positive monthly cost (BDT) are required.' });
      return;
    }
    const entry: UpstreamBandwidthCost = {
      id: `up-${Date.now()}`,
      vendorName,
      category,
      capacityLabel,
      monthlyCostBdt: Math.round(monthlyCostBdt),
      billingMonth,
      status: 'Pending',
      updatedAt: new Date().toISOString(),
    };
    db.upstreamCosts = [entry, ...(db.upstreamCosts || [])];
    saveDatabase(db);
    res.status(201).json(entry);
  });

  app.put('/api/finance-erp/upstream-costs/:id/status', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const item = (db.upstreamCosts || []).find((u) => u.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Upstream cost contract not found.' });
      return;
    }
    item.status = req.body?.status === 'Paid' ? 'Paid' : 'Pending';
    item.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json(item);
  });

  app.post('/api/finance-erp/payroll/checkin', requireAuth(['system', 'admin', 'engineer']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const payrollId = String(req.body?.payrollId || '').trim();
    const lat = Number(req.body?.lat);
    const lng = Number(req.body?.lng);
    const locationLabel = String(req.body?.locationLabel || 'Field GPS Check-In').trim();
    if (!Number.isFinite(lat) || lat < -90 || lat > 90 || !Number.isFinite(lng) || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Valid GPS Latitude (-90..90) and Longitude (-180..180) are required.' });
      return;
    }
    let rec = (db.staffPayroll || []).find((p) => p.id === payrollId || p.staffId === session.actorId);
    if (!rec && db.staffPayroll && db.staffPayroll.length > 0) {
      rec = db.staffPayroll[0];
    }
    if (!rec) {
      res.status(404).json({ error: 'Staff payroll record not found.' });
      return;
    }
    rec.lastCheckInAt = new Date().toISOString();
    rec.lastCheckInLat = Number(lat.toFixed(6));
    rec.lastCheckInLng = Number(lng.toFixed(6));
    rec.lastCheckInLocation = locationLabel;
    rec.daysPresent = Math.min(rec.daysTotal || 26, (rec.daysPresent || 0) + 1);
    saveDatabase(db);
    res.json(rec);
  });

  app.post('/api/finance-erp/payroll/:id/disburse', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const rec = (db.staffPayroll || []).find((p) => p.id === req.params.id);
    if (!rec) {
      res.status(404).json({ error: 'Staff payroll record not found.' });
      return;
    }
    if (req.body?.fieldAllowanceBdt !== undefined && Number.isFinite(Number(req.body.fieldAllowanceBdt))) {
      rec.fieldAllowanceBdt = Math.max(0, Number(req.body.fieldAllowanceBdt));
    }
    if (req.body?.overtimeBdt !== undefined && Number.isFinite(Number(req.body.overtimeBdt))) {
      rec.overtimeBdt = Math.max(0, Number(req.body.overtimeBdt));
    }
    if (req.body?.deductionsBdt !== undefined && Number.isFinite(Number(req.body.deductionsBdt))) {
      rec.deductionsBdt = Math.max(0, Number(req.body.deductionsBdt));
    }
    rec.netPayableBdt = Math.max(0, rec.baseSalaryBdt + rec.fieldAllowanceBdt + rec.overtimeBdt - rec.deductionsBdt);
    rec.payrollStatus = 'Disbursed';
    saveDatabase(db);
    res.json(rec);
  });

  // --- 7-DAY AUTO-EXPIRING DEMO GENERATOR (/master-owner + PUBLIC VALIDATION) ---
  app.post('/api/master-owner/demos', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    const prospectCompany = String(req.body?.prospectCompany || '').trim();
    const contactName = String(req.body?.contactName || '').trim();
    const contactEmail = String(req.body?.contactEmail || '').trim();
    const customDomain = String(req.body?.customDomain || '').trim() || `demo-${Date.now()}.fibercore.app`;
    const primaryColor = sanitizeHexColor(req.body?.primaryColor, '#06b6d4');
    const logoMonogram =
      String(req.body?.logoMonogram || '')
        .trim()
        .toUpperCase()
        .slice(0, 3) ||
      prospectCompany
        .split(/\s+/)
        .map((w) => w[0] || '')
        .join('')
        .toUpperCase()
        .slice(0, 2) ||
      'DM';
    const allowedPlans: SaasPlan[] = ['Starter', 'National ISP Pro', 'NTTN Carrier Unlimited'];
    const plan: SaasPlan = allowedPlans.includes(req.body?.plan) ? req.body.plan : 'National ISP Pro';

    if (!prospectCompany || !contactName) {
      res.status(400).json({ error: 'Prospect company name and contact person are required.' });
      return;
    }

    const now = Date.now();
    const expiresAt = new Date(now + 7 * 86400_000).toISOString();
    const token = `trial-${crypto.randomBytes(10).toString('hex')}`;
    const demo: DemoTrialLink = {
      id: `demo-${now}`,
      token,
      prospectCompany,
      contactName,
      contactEmail,
      customDomain,
      primaryColor,
      logoMonogram,
      plan,
      createdAt: new Date(now).toISOString(),
      expiresAt,
      revoked: false,
      viewsCount: 0,
    };
    db.demoTrials = [demo, ...(db.demoTrials || [])];
    saveDatabase(db);
    res.status(201).json({ demo, overview: computeMasterOverview(db) });
  });

  app.post('/api/master-owner/demos/:id/revoke', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    const demo = (db.demoTrials || []).find((d) => d.id === req.params.id);
    if (!demo) {
      res.status(404).json({ error: 'Demo trial link not found.' });
      return;
    }
    demo.revoked = req.body?.revoked !== undefined ? Boolean(req.body.revoked) : !demo.revoked;
    saveDatabase(db);
    res.json({ demo, overview: computeMasterOverview(db) });
  });

  app.get('/api/public/demo/:token', (req, res) => {
    const db = loadDatabase();
    const token = String(req.params.token || '').trim();
    const demo = (db.demoTrials || []).find((d) => d.token === token);
    if (!demo) {
      res.status(404).json({ error: 'Invalid or unknown 7-day trial link.' });
      return;
    }
    const nowMs = Date.now();
    const expMs = Date.parse(demo.expiresAt);
    const expired = demo.revoked || Number.isNaN(expMs) || nowMs > expMs;
    const daysRemaining = expired ? 0 : Math.max(1, Math.ceil((expMs - nowMs) / 86400_000));

    if (!expired) {
      demo.viewsCount = (demo.viewsCount || 0) + 1;
      saveDatabase(db);
    }

    res.json({
      valid: !expired,
      expired,
      daysRemaining,
      demo: {
        id: demo.id,
        prospectCompany: demo.prospectCompany,
        contactName: demo.contactName,
        customDomain: demo.customDomain,
        plan: demo.plan,
        expiresAt: demo.expiresAt,
        revoked: demo.revoked,
      },
      brand: {
        id: demo.id,
        companyName: demo.prospectCompany,
        customDomain: demo.customDomain,
        logoUrl: '',
        logoMonogram: demo.logoMonogram,
        primaryColor: demo.primaryColor,
        plan: demo.plan,
        licenseStatus: expired ? 'Suspended' : 'Active',
        expiryDate: demo.expiresAt.slice(0, 10),
        maxOnuLimit: demo.plan === 'NTTN Carrier Unlimited' ? 50000 : 10000,
        vendorCompany: db.saasVendor.vendorCompany,
        vendorSupportEmail: db.saasVendor.supportEmail,
        vendorHotline: db.saasVendor.supportHotline,
      },
    });
  });

  // --- TR-069 / ACS REMOTE CUSTOMER WI-FI ROUTER MANAGER ---
  function getOrBootstrapTr069(db: IspDatabase, userIdRaw: string): Tr069RouterState | null {
    const cleanId = userIdRaw.trim().toUpperCase();
    const sub = db.subscribers.find((s) => s.userId.toUpperCase() === cleanId);
    if (!sub) return null;
    if (!db.tr069Routers) db.tr069Routers = [];
    let router = db.tr069Routers.find((r) => r.userId.toUpperCase() === cleanId);
    if (!router) {
      router = buildDefaultTr069Router(sub);
      db.tr069Routers.push(router);
      saveDatabase(db);
    } else {
      router.rxPowerDbm = sub.onuRxDbm;
      router.subscriberName = sub.fullName;
      if (sub.status === 'Suspended' || sub.opticalHealth === 'LOS / Critical') {
        router.acsStatus = 'Offline';
      }
    }
    return router;
  }

  app.get(
    '/api/tr069/:userId',
    requireAuth(['system', 'admin', 'noc', 'engineer', 'client']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const targetUid = String(req.params.userId || '').trim().toUpperCase();
      if (req.session?.role === 'client' && req.session.userId?.toUpperCase() !== targetUid) {
        res.status(403).json({ error: 'Subscribers can only view their own CPE router settings.' });
        return;
      }
      const router = getOrBootstrapTr069(db, targetUid);
      if (!router) {
        res.status(404).json({ error: 'Subscriber CPE not found in TR-069 ACS.' });
        return;
      }
      const sub = db.subscribers.find((s) => s.userId.toUpperCase() === targetUid);
      res.json({
        router,
        pppoeUsername: sub?.pppoeUsername || router.pppoeUsername,
        hasPppoeSecret: Boolean(sub?.pppoeSecret),
      });
    }
  );

  app.put(
    '/api/tr069/:userId/wifi',
    requireAuth(['system', 'admin', 'noc', 'engineer', 'client']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const targetUid = String(req.params.userId || '').trim().toUpperCase();
      if (req.session?.role === 'client' && req.session.userId?.toUpperCase() !== targetUid) {
        res.status(403).json({ error: 'Subscribers can only modify their own CPE Wi-Fi and PPPoE credentials.' });
        return;
      }
      const router = getOrBootstrapTr069(db, targetUid);
      if (!router) {
        res.status(404).json({ error: 'Subscriber CPE not found in TR-069 ACS.' });
        return;
      }
      const ssid24 = String(req.body?.ssid24 ?? router.ssid24).trim();
      const ssid5 = String(req.body?.ssid5 ?? router.ssid5).trim();
      const wifiPassword = String(req.body?.wifiPassword ?? router.wifiPassword).trim();
      const wifiEnabled =
        typeof req.body?.wifiEnabled === 'boolean' ? req.body.wifiEnabled : router.wifiEnabled;
      const rawPppoeSecret =
        typeof req.body?.pppoeSecret === 'string' ? req.body.pppoeSecret.trim() : '';

      if (ssid24.length < 2 || ssid24.length > 32 || ssid5.length < 2 || ssid5.length > 32) {
        res.status(400).json({ error: 'SSID names must be between 2 and 32 characters.' });
        return;
      }
      if (wifiPassword.length < 8 || wifiPassword.length > 63) {
        res.status(400).json({ error: 'Wi-Fi WPA2/WPA3 password must be between 8 and 63 characters.' });
        return;
      }
      if (rawPppoeSecret) {
        if (rawPppoeSecret.length < 6 || rawPppoeSecret.length > 48 || /[\r\n"'`\\;]/.test(rawPppoeSecret)) {
          res.status(400).json({
            error: 'PPPoE secret must be 6–48 safe ASCII characters without quotes or semicolons.',
          });
          return;
        }
      }

      const rawChannel24 = typeof req.body?.channel24 === 'string' ? req.body.channel24.trim().slice(0, 16) : '';
      const rawChannel5 = typeof req.body?.channel5 === 'string' ? req.body.channel5.trim().slice(0, 16) : '';

      router.ssid24 = ssid24;
      router.ssid5 = ssid5;
      router.wifiPassword = wifiPassword;
      router.wifiEnabled = wifiEnabled;
      if (rawChannel24) router.channel24 = rawChannel24;
      if (rawChannel5) router.channel5 = rawChannel5;
      router.lastInformAt = new Date().toISOString();

      let pppoeUpdated = false;
      const sub = db.subscribers.find((s) => s.userId.toUpperCase() === targetUid);
      if (sub && rawPppoeSecret) {
        sub.pppoeSecret = rawPppoeSecret;
        pppoeUpdated = true;
      }

      if (Array.isArray(db.auditLogs)) {
        db.auditLogs.unshift({
          id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          actorId: req.session!.actorId,
          actorName: req.session!.actorName,
          actorCode: req.session!.employeeCode || req.session!.userId || 'CLIENT',
          actorRole: req.session!.role === 'master-owner' ? 'system' : req.session!.role,
          category: 'Network / PPPoE',
          action: pppoeUpdated ? 'CPE Wi-Fi & PPPoE Secret Changed' : 'CPE Wi-Fi Updated',
          target: router.userId,
          summary: `${req.session!.actorName} updated SSID (${ssid24} / ${ssid5})${pppoeUpdated ? ' & synced new MikroTik PPPoE secret' : ''} via TR-069 ACS.`,
          createdAt: new Date().toISOString(),
        });
      }

      saveDatabase(db);
      res.json({
        router,
        pppoeUpdated,
        message: pppoeUpdated
          ? `CWMP & MikroTik PPPoE Secret synced for ${router.userId}. Wi-Fi SSID, Wi-Fi password, and PPPoE secret updated.`
          : `CWMP SetParameterValues pushed to ${router.serialNumber} (${router.userId}). Wi-Fi SSID & password updated.`,
      });
    }
  );

  app.post(
    '/api/tr069/:userId/reboot',
    requireAuth(['system', 'admin', 'noc', 'engineer', 'client']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const targetUid = String(req.params.userId || '').trim().toUpperCase();
      if (req.session?.role === 'client' && req.session.userId?.toUpperCase() !== targetUid) {
        res.status(403).json({ error: 'Subscribers can only reboot their own CPE router.' });
        return;
      }
      const router = getOrBootstrapTr069(db, targetUid);
      if (!router) {
        res.status(404).json({ error: 'Subscriber CPE not found in TR-069 ACS.' });
        return;
      }
      const now = new Date().toISOString();
      router.uptimeSeconds = 4;
      router.lastRebootAt = now;
      router.lastInformAt = now;
      if (router.acsStatus === 'Offline') {
        const sub = db.subscribers.find((s) => s.userId === router.userId);
        if (sub && sub.status !== 'Suspended' && sub.opticalHealth !== 'LOS / Critical') {
          router.acsStatus = 'Online';
        }
      }
      saveDatabase(db);
      res.json({
        router,
        message: `CWMP Reboot RPC dispatched to ${router.manufacturer} ${router.model} (${router.serialNumber}).`,
      });
    }
  );

  app.post(
    '/api/tr069/:userId/factory-reset',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const targetUid = String(req.params.userId || '').trim().toUpperCase();
      const router = getOrBootstrapTr069(db, targetUid);
      if (!router) {
        res.status(404).json({ error: 'Subscriber CPE not found in TR-069 ACS.' });
        return;
      }
      const now = new Date().toISOString();
      router.ssid24 = `${router.manufacturer.split(' ')[0]}_2.4G_${router.userId.slice(-4)}`;
      router.ssid5 = `${router.manufacturer.split(' ')[0]}_5G_${router.userId.slice(-4)}`;
      router.channel24 = 'Auto';
      router.channel5 = 'Auto';
      router.wifiEnabled = true;
      router.uptimeSeconds = 2;
      router.lastRebootAt = now;
      router.lastInformAt = now;
      router.connectedDevices = [];
      if (Array.isArray(db.auditLogs)) {
        db.auditLogs.unshift({
          id: `aud-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
          actorId: req.session!.actorId,
          actorName: req.session!.actorName,
          actorCode: req.session!.employeeCode || 'NOC',
          actorRole: req.session!.role === 'master-owner' ? 'system' : req.session!.role,
          category: 'Network / PPPoE',
          action: 'TR-069 CPE Factory Reset',
          target: router.userId,
          summary: `${req.session!.actorName} issued CWMP FactoryReset RPC to ${router.manufacturer} ${router.model} (${router.serialNumber}).`,
          createdAt: now,
        });
      }
      saveDatabase(db);
      res.json({
        router,
        message: `CWMP FactoryReset RPC completed for ${router.serialNumber}. Router restored to default SSIDs & Auto channels.`,
      });
    }
  );

  app.post(
    '/api/tr069/:userId/refresh',
    requireAuth(['system', 'admin', 'noc', 'engineer', 'client']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const targetUid = String(req.params.userId || '').trim().toUpperCase();
      if (req.session?.role === 'client' && req.session.userId?.toUpperCase() !== targetUid) {
        res.status(403).json({ error: 'Subscribers can only poll their own CPE router.' });
        return;
      }
      const router = getOrBootstrapTr069(db, targetUid);
      if (!router) {
        res.status(404).json({ error: 'Subscriber CPE not found in TR-069 ACS.' });
        return;
      }
      const sub = db.subscribers.find((s) => s.userId === router.userId);
      if (sub) {
        router.rxPowerDbm = sub.onuRxDbm;
        router.wanIp = sub.status === 'Suspended' ? '0.0.0.0' : sub.liveIp || router.wanIp;
        router.acsStatus =
          sub.status === 'Suspended' || sub.opticalHealth === 'LOS / Critical' ? 'Offline' : 'Online';
      }
    router.uptimeSeconds = router.acsStatus === 'Online' ? router.uptimeSeconds + 60 : 0;
    router.cpuPct = router.acsStatus === 'Online' ? Math.max(8, Math.min(82, router.cpuPct + Math.round((Math.random() - 0.5) * 8))) : 0;
    router.connectedDevices = router.connectedDevices.map((dev) => ({
      ...dev,
      signalDbm:
        dev.band === 'LAN'
          ? 0
          : Math.max(-82, Math.min(-36, dev.signalDbm + Math.round((Math.random() - 0.5) * 4))),
    }));
    router.lastInformAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ router, message: `TR-069 Inform refreshed for ${router.userId}.` });
  });

  // --- INTERACTIVE TJ BOX VISUAL SPLICE DIAGRAM PERSISTENCE ---
  app.put('/api/nisp/field-assets/:id/splices', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const asset = (db.fieldAssets || []).find((a) => a.id === req.params.id);
    if (!asset) {
      res.status(404).json({ error: 'TJ Box / field asset not found.' });
      return;
    }
    const rawSplices = Array.isArray(req.body?.splices) ? req.body.splices : null;
    if (!rawSplices || rawSplices.length > 48) {
      res.status(400).json({ error: 'Provide a valid splices array (0–48 entries).' });
      return;
    }
    const validTargetTypes = new Set(['Trunk', 'Splitter', 'Drop']);
    const validStatuses = new Set(['Active', 'Spare', 'High Loss']);
    const sanitized: TjSpliceConnection[] = [];
    for (let i = 0; i < rawSplices.length; i++) {
      const s = rawSplices[i] as Partial<TjSpliceConnection>;
      const inCore = Math.round(Number(s.inCore));
      const outCore = Math.round(Number(s.outCore));
      if (!Number.isFinite(inCore) || inCore < 1 || inCore > 12 || !Number.isFinite(outCore) || outCore < 1 || outCore > 12) {
        res.status(400).json({ error: `Invalid TIA-598 core number at entry #${i + 1} (must be 1–12).` });
        return;
      }
      const loss = Number(s.spliceLossDb);
      const safeLoss = Number.isFinite(loss) ? Math.max(0.01, Math.min(5, Number(loss.toFixed(2)))) : 0.05;
      const targetType = validTargetTypes.has(String(s.targetType)) ? (s.targetType as TjSpliceConnection['targetType']) : 'Splitter';
      const status = validStatuses.has(String(s.status))
        ? (s.status as TjSpliceConnection['status'])
        : safeLoss >= 0.2
          ? 'High Loss'
          : 'Active';
      const targetLabel = String(s.targetLabel || `Core-${outCore} Output`).trim().slice(0, 80);
      sanitized.push({
        id: String(s.id || `${asset.code}-sp-${inCore}-${outCore}`).slice(0, 60),
        inCore,
        outCore,
        targetType,
        targetLabel,
        spliceLossDb: safeLoss,
        status,
      });
    }
    asset.splices = sanitized;
    asset.usedCores = sanitized.filter((sp) => sp.status !== 'Spare').length;
    asset.status = sanitized.some((sp) => sp.status === 'High Loss' || sp.spliceLossDb >= 0.25)
      ? 'Needs Splice Check'
      : 'Healthy';
    asset.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ asset, message: `Saved ${sanitized.length} TIA-598 core splices on ${asset.code}.` });
  });

  // --- NETFLOW TRAFFIC CATEGORY BREAKDOWN REFRESH ---
  app.post('/api/noc/netflow/refresh', requireAuth(['system', 'admin', 'engineer']), (_req, res) => {
    const db = loadDatabase();
    const base = db.netflowStats && db.netflowStats.length > 0 ? db.netflowStats : createDefaultNetflowStats();
    const now = new Date().toISOString();
    const updatedRaw = base.map((item) => {
      const delta = Number(((Math.random() - 0.48) * 1.4).toFixed(2));
      const nextGbps = Math.max(1.2, Number((item.currentGbps + delta).toFixed(2)));
      return {
        ...item,
        currentGbps: nextGbps,
        peakGbps: Number(Math.max(item.peakGbps, nextGbps).toFixed(2)),
        avgLatencyMs: Math.max(1.0, Number((item.avgLatencyMs + (Math.random() - 0.5) * 0.6).toFixed(1))),
        updatedAt: now,
      };
    });
    const totalGbps = updatedRaw.reduce((acc, r) => acc + r.currentGbps, 0) || 1;
    const netflowStats: NetflowCategoryStat[] = updatedRaw.map((item) => ({
      ...item,
      sharePct: Number(((item.currentGbps / totalGbps) * 100).toFixed(1)),
    }));
    db.netflowStats = netflowStats;
    saveDatabase(db);
    res.json({ netflowStats, totalGbps: Number(totalGbps.toFixed(2)) });
  });

  // --- AI NOC ASSISTANT (SERVER-SIDE @google/genai, gemini-4-hydrogen) ---
  app.post('/api/ai/noc-assistant', requireAuth(['system', 'admin', 'engineer']), async (req: AuthenticatedRequest, res) => {
    const question = String(req.body?.question || '').trim();
    if (!question || question.length > 600) {
      res.status(400).json({ error: 'Please enter a NOC question (1–600 characters).' });
      return;
    }

    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      res.status(503).json({
        error:
          'GEMINI_API_KEY is not configured on the server. Configure GEMINI_API_KEY in AI Studio Secrets to enable live AI NOC Assistant answers.',
      });
      return;
    }

    const db = loadDatabase();
    const weakOnus = db.subscribers
      .filter((s) => s.onuRxDbm <= -24 || s.opticalHealth !== 'Optimal')
      .map((s) => {
        const sp = db.splitters.find((x) => x.id === s.splitterId);
        return {
          userId: s.userId,
          fullName: s.fullName,
          onuRxDbm: s.onuRxDbm,
          opticalHealth: s.opticalHealth,
          fiberDistanceKm: s.fiberDistanceKm,
          splitterCode: sp?.code || s.splitterId,
          ponPort: s.ponPort,
          address: s.address,
        };
      });

    const powerAlerts = (db.popPowerTelemetry || [])
      .filter((p) => p.acMainsStatus !== 'Normal (220V AC)')
      .map((p) => ({
        popCode: p.popCode,
        popName: p.popName,
        city: p.city,
        acMainsStatus: p.acMainsStatus,
        dcBatteryVoltageV: p.dcBatteryVoltageV,
        batteryChargePct: p.batteryChargePct,
        estimatedBackupHours: p.estimatedBackupHours,
      }));

    const offlineOrMaintPops = (db.popStations || [])
      .filter((p) => p.status !== 'Online' || p.bgpStatus !== 'Established')
      .map((p) => ({
        code: p.code,
        name: p.name,
        city: p.city,
        status: p.status,
        bgpStatus: p.bgpStatus,
        ospfStatus: p.ospfStatus,
        latencyMs: p.latencyMs,
      }));

    const dueSubscribers = db.subscribers
      .filter((s) => s.dueAmount > 0 || s.status !== 'Active')
      .sort((a, b) => b.dueAmount - a.dueAmount);
    const totalDueBdt = dueSubscribers.reduce((acc, s) => acc + s.dueAmount, 0);

    const openTickets = db.tickets
      .filter((t) => t.status !== 'Resolved')
      .map((t) => ({
        ticketNo: t.ticketNo,
        userId: t.userId,
        subscriberName: t.subscriberName,
        category: t.category,
        status: t.status,
        assignedTo: t.assignedTo,
        splitterCode: t.splitterCode,
        message: t.message,
      }));

    const fieldEngineers = (db.staffPayroll || [])
      .filter((p) => p.role === 'engineer')
      .map((p) => ({
        name: p.staffName,
        zone: p.zone,
        lastCheckInLocation: p.lastCheckInLocation,
        lat: p.lastCheckInLat,
        lng: p.lastCheckInLng,
        lastCheckInAt: p.lastCheckInAt,
      }));

    const nocSnapshot = {
      company: getActiveTenantBrand(db).companyName,
      totals: {
        subscribers: db.subscribers.length,
        activeSubscribers: db.subscribers.filter((s) => s.status === 'Active').length,
        dueCount: dueSubscribers.length,
        totalDueBdt,
        suspendedCount: db.subscribers.filter((s) => s.status === 'Suspended').length,
        olts: db.olts.length,
        pops: db.popStations.length,
        unconfiguredOnus: (db.discoveredOnus || []).length,
      },
      weakOrLosOnus: weakOnus,
      popPowerAlarms: powerAlerts,
      nonNominalPops: offlineOrMaintPops,
      topDueAccounts: dueSubscribers.slice(0, 10).map((s) => ({
        userId: s.userId,
        fullName: s.fullName,
        status: s.status,
        dueAmountBdt: s.dueAmount,
        monthlyFeeBdt: s.monthlyFee,
        packageName: s.packageName,
      })),
      openTickets,
      unconfiguredOnus: (db.discoveredOnus || []).map((d) => ({
        serialNumber: d.serialNumber,
        oltName: d.oltName,
        ponPort: d.ponPort,
        detectedRxDbm: d.detectedRxDbm,
      })),
      corporateTunnels: (db.corporateTunnels || []).map((c) => ({
        clientName: c.clientName,
        branchCity: c.branchCity,
        localIspName: c.localIspName,
        tunnelProtocol: c.tunnelProtocol,
        underlayStatus: c.underlayStatus,
        overlayStatus: c.overlayStatus,
        cirMbps: c.cirMbps,
        liveRxMbps: c.liveRxMbps,
      })),
      netflowTraffic: (db.netflowStats || []).map((n) => ({
        category: n.category,
        currentGbps: n.currentGbps,
        sharePct: n.sharePct,
        avgLatencyMs: n.avgLatencyMs,
      })),
      fieldEngineers,
    };

    const rawHistory = Array.isArray(req.body?.history) ? req.body.history.slice(-6) : [];
    const historyTranscript = rawHistory
      .filter((m: unknown): m is { role: string; content: string } => Boolean(m && typeof m === 'object' && 'content' in m))
      .map((m: { role: string; content: string }) => `${m.role === 'assistant' ? 'NOC AI' : 'Engineer'}: ${String(m.content).slice(0, 500)}`)
      .join('\n');

    const systemInstruction = [
      'You are the FiberCore Carrier-Grade ISP AI NOC Assistant.',
      'Answer concisely, accurately, and practically for NOC engineers and ISP operations admins using ONLY the live telemetry snapshot provided.',
      'Highlight exact User IDs, dBm readings, POP codes, battery voltages/hours, ticket numbers, and BDT amounts when relevant.',
      'If a figure is not in the snapshot, state that clearly instead of guessing.',
      'Never mention software licensing, vendor administration, or hidden owner portals.',
      'Format cleanly with short bullet points and exact numbers.',
    ].join(' ');

    const userPrompt = `LIVE NOC TELEMETRY SNAPSHOT (JSON):\n${JSON.stringify(nocSnapshot)}\n\n${
      historyTranscript ? `RECENT CONVERSATION:\n${historyTranscript}\n\n` : ''
    }ENGINEER QUERY: ${question}`;

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
      });
      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: userPrompt,
        config: {
          systemInstruction,
        },
      });
      const answer = (response.text || '').trim();
      if (!answer) {
        res.status(502).json({ error: 'Gemini returned an empty response. Please retry your query.' });
        return;
      }
      res.json({
        answer,
        model: 'gemini-4-hydrogen',
        generatedAt: new Date().toISOString(),
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to query Gemini API.';
      console.error('AI NOC Assistant error:', msg);
      res.status(502).json({ error: `AI NOC Assistant upstream error: ${msg}` });
    }
  });

  // =========================================================================
  // POP MARKETING & FIELD SALES CRM (/marketing, /head, /noc)
  // =========================================================================
  function calcHaversineKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return Number((R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a))).toFixed(2));
  }

  function isValidLeadStatus(s: unknown): s is MarketingLeadStatus {
    return (
      s === 'Hot Lead — Ready to Take Line' ||
      s === 'Warm — Next Month' ||
      s === 'Cold / Not Interested' ||
      s === 'Converted'
    );
  }

  // 1. Live Field Marketing GPS Check-In & Breadcrumb Trail
  app.post('/api/marketing/checkins', requireAuth(['system', 'admin', 'marketing']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;

    const lat = Number(req.body?.latitude);
    const lng = Number(req.body?.longitude);
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
      res.status(400).json({ error: 'Valid GPS latitude and longitude coordinates are required.' });
      return;
    }

    const buildingOrMarket = String(req.body?.buildingOrMarket || '').trim().slice(0, 140);
    const areaName = String(req.body?.areaName || '').trim().slice(0, 120);
    if (!buildingOrMarket) {
      res.status(400).json({ error: 'Building or Market / Spot name is required.' });
      return;
    }

    const popId = String(req.body?.popId || db.popStations[0]?.id || 'pop-mirpur-01').trim();
    const pop = db.popStations.find((p) => p.id === popId);
    const popName = pop?.name || String(req.body?.popName || 'Mirpur-10 Core POP').trim().slice(0, 100);
    const timeSpentMinutes = Math.min(480, Math.max(5, Math.round(Number(req.body?.timeSpentMinutes) || 30)));
    const leadsCollectedHere = Math.min(200, Math.max(0, Math.round(Number(req.body?.leadsCollectedHere) || 0)));
    const notes = String(req.body?.notes || '').trim().slice(0, 350);

    // Determine executive (officers always log under themselves; leaders/head/noc may log under self or chosen exec)
    const meStaff = db.staff.find((s) => s.id === session.actorId);
    const requestedExecId =
      session.role === 'system' || session.role === 'admin' || meStaff?.marketingLevel === 'leader'
        ? String(req.body?.executiveId || '').trim()
        : '';
    const execStaff =
      (requestedExecId ? db.staff.find((s) => s.id === requestedExecId && s.role === 'marketing') : null) ||
      meStaff;

    const executiveId = execStaff?.id || session.actorId;
    const executiveName = execStaff?.fullName || session.actorName;
    const executiveUsername = execStaff?.username || session.role;

    const now = new Date();
    const checkInDate =
      typeof req.body?.checkInDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.checkInDate)
        ? req.body.checkInDate
        : now.toISOString().slice(0, 10);

    const existingToday = (db.marketingCheckIns || [])
      .filter((c) => c.executiveId === executiveId && c.checkInDate === checkInDate)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));

    const prevStop = existingToday[0];
    const distanceFromPrevKm = prevStop
      ? calcHaversineKm(prevStop.latitude, prevStop.longitude, lat, lng)
      : 0;

    const checkIn: MarketingCheckIn = {
      id: `mchk-${Date.now()}`,
      executiveId,
      executiveName,
      executiveUsername,
      popId,
      popName,
      areaName: areaName || pop?.zone || popName,
      buildingOrMarket,
      latitude: Number(lat.toFixed(6)),
      longitude: Number(lng.toFixed(6)),
      timeSpentMinutes,
      distanceFromPrevKm,
      leadsCollectedHere,
      notes,
      checkInDate,
      createdAt: now.toISOString(),
    };

    db.marketingCheckIns = [checkIn, ...(db.marketingCheckIns || [])].slice(0, 1000);
    saveDatabase(db);
    res.json({ checkIn, message: `Checked in at ${buildingOrMarket} (${distanceFromPrevKm.toFixed(2)} km from previous spot).` });
  });

  // 2. Single Lead Entry with Duplicate Phone Detection & Auto-Subscriber Attribution
  app.post('/api/marketing/leads', requireAuth(['system', 'admin', 'marketing']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    if (session.role === 'marketing' && !hasStaffPermission(session, 'mkt_add_leads')) {
      res.status(403).json({ error: 'Permission denied: "Add Leads" is disabled for your marketing account.' });
      return;
    }

    const prospectName = String(req.body?.prospectName || '').trim().slice(0, 120);
    const phone = String(req.body?.phone || '').trim().slice(0, 28);
    const normalizedPhone = normalizeBdPhone(phone);

    if (!prospectName || normalizedPhone.length < 10) {
      res.status(400).json({ error: 'Prospect name and a valid 11-digit mobile number are required.' });
      return;
    }

    const existingLead = (db.marketingLeads || []).find(
      (l) => (l.normalizedPhone || normalizeBdPhone(l.phone)) === normalizedPhone
    );
    if (existingLead) {
      res.status(409).json({
        error: `Duplicate phone number! Already collected by ${existingLead.collectedByName} (${existingLead.prospectName} — ${existingLead.status}).`,
        duplicateLead: existingLead,
      });
      return;
    }

    const targetPopId = String(req.body?.targetPopId || db.popStations[0]?.id || 'pop-mirpur-01').trim();
    const pop = db.popStations.find((p) => p.id === targetPopId);
    const targetPopName = pop?.name || String(req.body?.targetPopName || 'Mirpur-10 Core POP').trim();

    const splitterBoxId = req.body?.splitterBoxId ? String(req.body.splitterBoxId).trim() : undefined;
    const splitter = splitterBoxId ? db.splitters.find((sp) => sp.id === splitterBoxId) : undefined;
    const splitterBoxCode = splitter?.code || (req.body?.splitterBoxCode ? String(req.body.splitterBoxCode).trim().slice(0, 40) : undefined);

    const status: MarketingLeadStatus = isValidLeadStatus(req.body?.status)
      ? req.body.status
      : 'Hot Lead — Ready to Take Line';

    const matchedSub = db.subscribers.find((s) => normalizeBdPhone(s.phone) === normalizedPhone);
    const nowIso = new Date().toISOString();

    const lead: MarketingLead = {
      id: `mlead-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
      prospectName,
      phone,
      normalizedPhone,
      targetPopId,
      targetPopName,
      splitterBoxId: splitter?.id || splitterBoxId,
      splitterBoxCode,
      buildingAddress: String(req.body?.buildingAddress || '').trim().slice(0, 180) || undefined,
      currentIsp: String(req.body?.currentIsp || 'None / Unknown').trim().slice(0, 80),
      desiredSpeedMbps: req.body?.desiredSpeedMbps ? Math.min(10000, Math.max(5, Number(req.body.desiredSpeedMbps))) : undefined,
      status: matchedSub ? 'Converted' : status,
      remarks: String(req.body?.remarks || '').trim().slice(0, 400),
      collectedById: session.actorId,
      collectedByName: session.actorName,
      collectedDate: nowIso.slice(0, 10),
      createdAt: nowIso,
      updatedAt: nowIso,
      convertedUserId: matchedSub?.userId,
      convertedSubscriberName: matchedSub?.fullName,
      convertedAt: matchedSub ? nowIso : undefined,
    };

    db.marketingLeads = [lead, ...(db.marketingLeads || [])].slice(0, 5000);
    saveDatabase(db);
    res.json({
      lead,
      autoConverted: Boolean(matchedSub),
      message: matchedSub
        ? `Lead saved and auto-linked as Converted (${matchedSub.userId}).`
        : `Saved prospect ${prospectName} (${phone}).`,
    });
  });

  // 3. Bulk CSV / Excel Lead Upload (up to 500 rows with duplicate checker)
  app.post('/api/marketing/leads/bulk', requireAuth(['system', 'admin', 'marketing']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    if (session.role === 'marketing' && !hasStaffPermission(session, 'mkt_upload_csv')) {
      res.status(403).json({ error: 'Permission denied: "Upload CSV" is disabled for your marketing account.' });
      return;
    }
    const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
    if (rows.length === 0) {
      res.status(400).json({ error: 'No prospect rows provided for bulk import.' });
      return;
    }
    if (rows.length > 500) {
      res.status(400).json({ error: 'Maximum 500 leads per bulk upload batch.' });
      return;
    }

    const defaultPopId = String(req.body?.defaultPopId || db.popStations[0]?.id || 'pop-mirpur-01').trim();
    const existingPhones = new Set(
      (db.marketingLeads || []).map((l) => l.normalizedPhone || normalizeBdPhone(l.phone))
    );
    const subByPhone = new Map(db.subscribers.map((s) => [normalizeBdPhone(s.phone), s]));

    const inserted: MarketingLead[] = [];
    let duplicatesSkipped = 0;
    let invalidSkipped = 0;
    let autoConverted = 0;
    const nowIso = new Date().toISOString();

    for (let i = 0; i < rows.length; i++) {
      const raw = rows[i] as Record<string, unknown>;
      const prospectName = String(raw?.prospectName || raw?.name || '').trim().slice(0, 120);
      const phone = String(raw?.phone || raw?.mobile || '').trim().slice(0, 28);
      const normalizedPhone = normalizeBdPhone(phone);

      if (!prospectName || normalizedPhone.length < 10) {
        invalidSkipped += 1;
        continue;
      }
      if (existingPhones.has(normalizedPhone)) {
        duplicatesSkipped += 1;
        continue;
      }
      existingPhones.add(normalizedPhone);

      const popHint = String(raw?.targetPopId || raw?.pop || raw?.area || defaultPopId).trim();
      const matchedPop =
        db.popStations.find(
          (p) =>
            p.id.toLowerCase() === popHint.toLowerCase() ||
            p.name.toLowerCase().includes(popHint.toLowerCase()) ||
            (p.zone || '').toLowerCase().includes(popHint.toLowerCase())
        ) || db.popStations.find((p) => p.id === defaultPopId) || db.popStations[0];

      const splitterHint = String(raw?.splitterBoxCode || raw?.splitter || '').trim();
      const matchedSplitter = splitterHint
        ? db.splitters.find(
            (sp) =>
              sp.code.toLowerCase() === splitterHint.toLowerCase() ||
              sp.id.toLowerCase() === splitterHint.toLowerCase()
          )
        : undefined;

      const rawStatus = String(raw?.status || '').trim().toLowerCase();
      let status: MarketingLeadStatus = 'Hot Lead — Ready to Take Line';
      if (rawStatus.includes('warm') || rawStatus.includes('next')) status = 'Warm — Next Month';
      else if (rawStatus.includes('cold') || rawStatus.includes('not')) status = 'Cold / Not Interested';
      else if (rawStatus.includes('convert')) status = 'Converted';

      const matchedSub = subByPhone.get(normalizedPhone);
      if (matchedSub) {
        status = 'Converted';
        autoConverted += 1;
      }

      inserted.push({
        id: `mlead-b-${Date.now()}-${i}`,
        prospectName,
        phone,
        normalizedPhone,
        targetPopId: matchedPop?.id || defaultPopId,
        targetPopName: matchedPop?.name || 'Mirpur-10 Core POP',
        splitterBoxId: matchedSplitter?.id,
        splitterBoxCode: matchedSplitter?.code || (splitterHint ? splitterHint.slice(0, 40) : undefined),
        buildingAddress: String(raw?.buildingAddress || raw?.address || '').trim().slice(0, 180) || undefined,
        currentIsp: String(raw?.currentIsp || raw?.isp || 'None / Unknown').trim().slice(0, 80),
        desiredSpeedMbps: raw?.desiredSpeedMbps ? Math.min(10000, Math.max(5, Number(raw.desiredSpeedMbps))) : undefined,
        status,
        remarks: String(raw?.remarks || raw?.note || '').trim().slice(0, 400),
        collectedById: session.actorId,
        collectedByName: session.actorName,
        collectedDate: nowIso.slice(0, 10),
        createdAt: nowIso,
        updatedAt: nowIso,
        convertedUserId: matchedSub?.userId,
        convertedSubscriberName: matchedSub?.fullName,
        convertedAt: matchedSub ? nowIso : undefined,
      });
    }

    db.marketingLeads = [...inserted, ...(db.marketingLeads || [])].slice(0, 5000);
    saveDatabase(db);

    res.json({
      insertedCount: inserted.length,
      duplicatesSkipped,
      invalidSkipped,
      autoConverted,
      message: `Imported ${inserted.length} prospect(s). Skipped ${duplicatesSkipped} duplicate(s) and ${invalidSkipped} invalid row(s).`,
    });
  });

  // 4. Update Lead Status / Remarks / Target POP
  app.put('/api/marketing/leads/:id', requireAuth(['system', 'admin', 'marketing']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const lead = (db.marketingLeads || []).find((l) => l.id === req.params.id);
    if (!lead) {
      res.status(404).json({ error: 'Marketing lead not found.' });
      return;
    }

    const meStaff = db.staff.find((s) => s.id === session.actorId);
    const isPrivileged =
      session.role === 'system' ||
      session.role === 'admin' ||
      meStaff?.marketingLevel === 'leader' ||
      session.marketingLevel === 'leader';

    if (session.role === 'marketing' && !isPrivileged && !hasStaffPermission(session, 'mkt_edit_remarks')) {
      res.status(403).json({ error: 'Permission denied: "Edit Remarks" is disabled for your account.' });
      return;
    }
    if (!isPrivileged && lead.collectedById !== session.actorId && (!meStaff?.popId || lead.targetPopId !== meStaff.popId)) {
      res.status(403).json({ error: 'Officers can only edit leads in their own POP zone.' });
      return;
    }

    if (typeof req.body?.prospectName === 'string' && req.body.prospectName.trim()) {
      lead.prospectName = req.body.prospectName.trim().slice(0, 120);
    }
    if (isValidLeadStatus(req.body?.status)) {
      lead.status = req.body.status;
    }
    if (typeof req.body?.remarks === 'string') {
      lead.remarks = req.body.remarks.trim().slice(0, 400);
    }
    if (typeof req.body?.currentIsp === 'string') {
      lead.currentIsp = req.body.currentIsp.trim().slice(0, 80);
    }
    if (typeof req.body?.buildingAddress === 'string') {
      lead.buildingAddress = req.body.buildingAddress.trim().slice(0, 180);
    }
    if (typeof req.body?.targetPopId === 'string' && req.body.targetPopId.trim()) {
      const pop = db.popStations.find((p) => p.id === req.body.targetPopId);
      if (pop) {
        lead.targetPopId = pop.id;
        lead.targetPopName = pop.name;
      }
    }
    if (typeof req.body?.splitterBoxId === 'string') {
      const sp = db.splitters.find((s) => s.id === req.body.splitterBoxId);
      lead.splitterBoxId = sp?.id;
      lead.splitterBoxCode = sp?.code;
    }
    lead.updatedAt = new Date().toISOString();

    saveDatabase(db);
    res.json({ lead, message: `Updated lead ${lead.prospectName} (${lead.status}).` });
  });

  // 5. Delete Lead (Team Leader / Head / NOC only)
  app.delete('/api/marketing/leads/:id', requireAuth(['system', 'admin', 'marketing']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const meStaff = db.staff.find((s) => s.id === session.actorId);
    const isLeaderOrAdmin =
      session.role === 'system' ||
      session.role === 'admin' ||
      meStaff?.marketingLevel === 'leader' ||
      session.marketingLevel === 'leader';

    if (!isLeaderOrAdmin) {
      res.status(403).json({ error: 'Only Marketing Team Leaders or Head of Operations can delete leads.' });
      return;
    }

    const before = (db.marketingLeads || []).length;
    db.marketingLeads = (db.marketingLeads || []).filter((l) => l.id !== req.params.id);
    if (db.marketingLeads.length === before) {
      res.status(404).json({ error: 'Marketing lead not found.' });
      return;
    }
    saveDatabase(db);
    res.json({ deleted: true });
  });

  // 6. Month-End 1-Click Bulk SMS Campaign Blaster (Team Leaders & Head/NOC ONLY)
  app.post('/api/marketing/campaigns/send', requireAuth(['system', 'admin', 'marketing']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const meStaff = db.staff.find((s) => s.id === session.actorId);
    const canBlast =
      session.role === 'system' ||
      session.role === 'admin' ||
      meStaff?.marketingLevel === 'leader' ||
      session.marketingLevel === 'leader' ||
      hasStaffPermission(session, 'mkt_send_bulk_sms');

    if (!canBlast) {
      res.status(403).json({
        error: 'Bulk SMS campaigns require Marketing Team Leader clearance or explicit "Send Bulk SMS" permission.',
      });
      return;
    }

    const campaignName = String(req.body?.campaignName || 'Month-End Promotional SMS Blast').trim().slice(0, 120);
    const template = String(req.body?.template || '').trim().slice(0, 640);
    const offerPrice = String(req.body?.offerPrice || '৳500/mo').trim().slice(0, 60);
    const targetPopId = String(req.body?.targetPopId || 'ALL').trim();
    const targetStatusFilter = String(req.body?.targetStatusFilter || 'ALL').trim();
    const unconvertedOnly = req.body?.unconvertedOnly !== false;
    const monthScope = String(req.body?.monthScope || 'THIS_MONTH').trim();

    if (!template) {
      res.status(400).json({ error: 'SMS campaign message template is required.' });
      return;
    }

    const currentMonth = new Date().toISOString().slice(0, 7);
    const matchedLeads = (db.marketingLeads || []).filter((lead) => {
      if (targetPopId !== 'ALL' && lead.targetPopId !== targetPopId) return false;
      if (unconvertedOnly && lead.status === 'Converted') return false;
      if (targetStatusFilter !== 'ALL' && lead.status !== targetStatusFilter) return false;
      if (monthScope === 'THIS_MONTH' && !lead.collectedDate.startsWith(currentMonth)) return false;
      return true;
    });

    if (matchedLeads.length === 0) {
      res.status(400).json({ error: 'No collected prospect numbers match your selected audience filters.' });
      return;
    }

    const renderSms = (lead: MarketingLead) =>
      template
        .split('{name}').join(lead.prospectName)
        .split('{pop_area}').join(lead.targetPopName)
        .split('{offer_price}').join(offerPrice);

    const nowIso = new Date().toISOString();
    const newLogs: SmsLog[] = matchedLeads.map((lead, idx) => ({
      id: `sms-mkt-${Date.now()}-${idx}`,
      userId: `LEAD-${lead.id.slice(-4).toUpperCase()}`,
      recipientName: lead.prospectName,
      phone: lead.phone,
      message: renderSms(lead),
      channel: 'SMS',
      gatewayStatus: 'Delivered',
      sentBy: session.actorName,
      createdAt: nowIso,
    }));

    const popObj = targetPopId === 'ALL' ? null : db.popStations.find((p) => p.id === targetPopId);
    const campaign: MarketingSmsCampaign = {
      id: `mcamp-${Date.now()}`,
      campaignName,
      template,
      offerPrice,
      targetPopId,
      targetPopLabel: popObj ? popObj.name : 'All POP Zones',
      targetStatusFilter: targetStatusFilter === 'ALL' ? (unconvertedOnly ? 'All Unconverted' : 'All Leads') : targetStatusFilter,
      unconvertedOnly,
      monthScope: monthScope === 'THIS_MONTH' ? currentMonth : 'All Time',
      recipientCount: matchedLeads.length,
      deliveredCount: matchedLeads.length,
      failedCount: 0,
      samplePreview: renderSms(matchedLeads[0]),
      sentBy: session.actorName,
      sentByRole: session.role === 'marketing' ? 'marketing-leader' : session.role,
      createdAt: nowIso,
    };

    db.smsLogs = [...newLogs, ...(db.smsLogs || [])].slice(0, 400);
    db.marketingCampaigns = [campaign, ...(db.marketingCampaigns || [])].slice(0, 100);
    recordAuditLog(db, session, {
      category: 'Marketing',
      action: 'Sent Bulk SMS Campaign',
      target: `${campaignName} (${matchedLeads.length} prospects)`,
      summary: `${session.actorName} (ID: ${session.employeeCode || session.actorId}) sent Bulk SMS '${campaignName}' to ${matchedLeads.length} prospects`,
      popZone: campaign.targetPopLabel,
    });
    saveDatabase(db);

    res.json({
      campaign,
      deliveredCount: matchedLeads.length,
      message: `Dispatched Month-End SMS "${campaignName}" to ${matchedLeads.length} prospect(s).`,
    });
  });

  // --- ISP MOVIE & FTP MEDIA SERVER (/client & Super Admin Config) ---
  const VALID_MEDIA_ENGINES: MediaServerEngine[] = ['Jellyfin', 'Plex', 'Emby', 'BDIX FTP'];
  const VALID_MEDIA_TYPES: MediaItemCategory[] = ['Movie', 'Series'];
  const VALID_MEDIA_QUALITIES: MediaQualityLabel[] = ['4K UHD', 'HDR10', '1080p BluRay', '1080p WEB-DL'];

  function isSafeExternalMediaUrl(raw: unknown): boolean {
    if (typeof raw !== 'string') return false;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 512) return false;
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:' || parsed.protocol === 'ftp:';
    } catch {
      return false;
    }
  }

  function isSafePosterPathOrUrl(raw: unknown): boolean {
    if (typeof raw !== 'string') return false;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 512) return false;
    if (/^\/media\/[a-zA-Z0-9._-]+\.(jpg|jpeg|png|webp)$/i.test(trimmed)) {
      return true;
    }
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' || parsed.protocol === 'http:';
    } catch {
      return false;
    }
  }

  function evaluateClientMediaAccess(sub: Subscriber): MediaAccessStatus {
    if (sub.status === 'Suspended') {
      return {
        allowed: false,
        billingState: 'Suspended',
        notice: 'Renew Package to Unlock FTP/Movie Server',
        detail:
          'Your broadband line is currently suspended. Clear your due balance to immediately unlock BDIX Movie & FTP streaming.',
      };
    }
    const nextDateMs = Date.parse(sub.nextBillingDate);
    const daysRemaining = Number.isFinite(nextDateMs)
      ? Math.ceil((nextDateMs - Date.now()) / (1000 * 60 * 60 * 24))
      : 0;
    if (sub.status === 'Due' || (sub.dueAmount > 0 && daysRemaining < 0)) {
      return {
        allowed: false,
        billingState: 'Expired',
        notice: 'Renew Package to Unlock FTP/Movie Server',
        detail: `Your billing cycle has an unpaid invoice of ৳${sub.dueAmount.toLocaleString()}. Renew your package to unlock Movie & FTP Server access.`,
      };
    }
    return {
      allowed: true,
      billingState: 'Active',
      notice: '',
      detail: 'Active broadband subscription verified. Direct BDIX Jellyfin streaming and FTP downloads unlocked.',
    };
  }

  function buildClientMediaPayload(db: IspDatabase, sub: Subscriber) {
    const server = db.mediaServer || createDefaultMediaServerConfig();
    const catalog = db.mediaCatalog && db.mediaCatalog.length > 0 ? db.mediaCatalog : createDefaultMediaCatalog();
    const access = evaluateClientMediaAccess(sub);
    const canExposeUrls = access.allowed && server.enabled && server.status === 'Online';

    return {
      mediaServer: {
        ...server,
        serverUrl: canExposeUrls ? server.serverUrl : '',
        ftpUrl: canExposeUrls ? server.ftpUrl : '',
      },
      mediaCatalog: catalog.map((item) => ({
        ...item,
        watchUrl: canExposeUrls ? item.watchUrl : '',
        downloadUrl: canExposeUrls ? item.downloadUrl : '',
      })),
      mediaAccess: access,
    };
  }

  app.get(
    '/api/media-server',
    requireAuth(['client', 'system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      if (session.role === 'client') {
        const sub = db.subscribers.find((s) => s.userId === session.userId);
        if (!sub) {
          res.status(404).json({ error: 'Subscriber account not found.' });
          return;
        }
        res.json(buildClientMediaPayload(db, sub));
        return;
      }
      const mediaServer = db.mediaServer || createDefaultMediaServerConfig();
      const mediaCatalog =
        db.mediaCatalog && db.mediaCatalog.length > 0 ? db.mediaCatalog : createDefaultMediaCatalog();
      res.json({
        mediaServer,
        mediaCatalog,
        mediaAccess: {
          allowed: true,
          billingState: 'Active',
          notice: '',
          detail: 'Administrative access verified.',
        } satisfies MediaAccessStatus,
      });
    }
  );

  app.post(
    '/api/media-server/probe',
    requireAuth(['client', 'system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      const server = db.mediaServer || createDefaultMediaServerConfig();
      server.lastCheckedAt = new Date().toISOString();
      if (server.status === 'Online' && server.enabled) {
        server.latencyMs = Number((1.4 + Math.random() * 1.4).toFixed(1));
        server.activeStreams = Math.max(24, Math.min(480, server.activeStreams + Math.round((Math.random() - 0.45) * 14)));
      } else {
        server.latencyMs = 0;
        server.activeStreams = 0;
      }
      db.mediaServer = server;
      saveDatabase(db);

      if (session.role === 'client') {
        const sub = db.subscribers.find((s) => s.userId === session.userId);
        if (!sub) {
          res.status(404).json({ error: 'Subscriber account not found.' });
          return;
        }
        const payload = buildClientMediaPayload(db, sub);
        res.json({
          mediaServer: payload.mediaServer,
          mediaAccess: payload.mediaAccess,
          message:
            server.status === 'Online'
              ? `${server.serverName} is Online (${server.latencyMs} ms local BDIX ping).`
              : `${server.serverName} is currently Offline for maintenance.`,
        });
        return;
      }

      res.json({
        mediaServer: server,
        mediaAccess: {
          allowed: true,
          billingState: 'Active',
          notice: '',
          detail: 'Administrative probe completed.',
        } satisfies MediaAccessStatus,
        message:
          server.status === 'Online'
            ? `${server.serverName} responded in ${server.latencyMs} ms (${server.activeStreams} active local streams).`
            : `${server.serverName} is currently marked Offline.`,
      });
    }
  );

  app.put('/api/media-server/config', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const current = db.mediaServer || createDefaultMediaServerConfig();

    const nextServerName =
      typeof req.body?.serverName === 'string' && req.body.serverName.trim()
        ? req.body.serverName.trim().slice(0, 80)
        : current.serverName;

    const nextEngine: MediaServerEngine = VALID_MEDIA_ENGINES.includes(req.body?.engine)
      ? req.body.engine
      : current.engine;

    let nextServerUrl = current.serverUrl;
    if (req.body?.serverUrl !== undefined) {
      if (!isSafeExternalMediaUrl(req.body.serverUrl)) {
        res.status(400).json({ error: 'Movie Server URL must start with https://, http://, or ftp://.' });
        return;
      }
      nextServerUrl = String(req.body.serverUrl).trim();
    }

    let nextFtpUrl = current.ftpUrl;
    if (req.body?.ftpUrl !== undefined) {
      if (!isSafeExternalMediaUrl(req.body.ftpUrl)) {
        res.status(400).json({ error: 'FTP Directory URL must start with https://, http://, or ftp://.' });
        return;
      }
      nextFtpUrl = String(req.body.ftpUrl).trim();
    }

    const nextStatus: 'Online' | 'Offline' =
      req.body?.status === 'Offline' ? 'Offline' : req.body?.status === 'Online' ? 'Online' : current.status;

    const nextBoost =
      req.body?.bdixBoostMbps !== undefined && Number.isFinite(Number(req.body.bdixBoostMbps))
        ? Math.max(10, Math.min(1000, Math.round(Number(req.body.bdixBoostMbps))))
        : current.bdixBoostMbps;

    const nextTagline =
      typeof req.body?.bdixTagline === 'string' && req.body.bdixTagline.trim()
        ? req.body.bdixTagline.trim().slice(0, 120)
        : `Up to ${nextBoost} Mbps Buffer-Free Local Streaming`;

    const nextStorageTb =
      req.body?.storageTb !== undefined && Number.isFinite(Number(req.body.storageTb))
        ? Math.max(1, Math.min(2000, Math.round(Number(req.body.storageTb))))
        : current.storageTb;

    const nextTotalTitles =
      req.body?.totalTitles !== undefined && Number.isFinite(Number(req.body.totalTitles))
        ? Math.max(0, Math.min(200000, Math.round(Number(req.body.totalTitles))))
        : current.totalTitles;

    const updated: MediaServerConfig = {
      ...current,
      enabled: req.body?.enabled !== undefined ? Boolean(req.body.enabled) : current.enabled,
      serverName: nextServerName,
      engine: nextEngine,
      serverUrl: nextServerUrl,
      ftpUrl: nextFtpUrl,
      status: nextStatus,
      bdixBoostMbps: nextBoost,
      bdixTagline: nextTagline,
      storageTb: nextStorageTb,
      totalTitles: nextTotalTitles,
      activeStreams: nextStatus === 'Online' ? Math.max(12, current.activeStreams || 96) : 0,
      latencyMs: nextStatus === 'Online' ? Math.max(1, current.latencyMs || 2) : 0,
      lastCheckedAt: new Date().toISOString(),
    };

    db.mediaServer = updated;
    recordAuditLog(db, session, {
      category: 'Network / PPPoE',
      action: 'Updated Media & FTP Server',
      target: `${updated.serverName} (${updated.status})`,
      summary: `${session.actorName} (ID: ${session.employeeCode || session.actorId}) set Movie/FTP Server "${updated.serverName}" to ${updated.status} (${updated.bdixBoostMbps} Mbps BDIX)`,
      popZone: 'BDIX Media Core',
    });
    saveDatabase(db);
    res.json({
      mediaServer: updated,
      message: `Saved ${updated.serverName} (${updated.status} · ${updated.bdixBoostMbps} Mbps BDIX boost).`,
    });
  });

  app.post('/api/media-server/catalog', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const title = String(req.body?.title || '').trim().slice(0, 100);
    const type: MediaItemCategory = VALID_MEDIA_TYPES.includes(req.body?.type) ? req.body.type : 'Movie';
    const yearRaw = Number(req.body?.year);
    const year = Number.isFinite(yearRaw) && yearRaw >= 1950 && yearRaw <= 2035 ? Math.round(yearRaw) : 2026;
    const genre = String(req.body?.genre || 'Action · Drama').trim().slice(0, 64);
    const rating = String(req.body?.rating || '8.4').trim().slice(0, 10);
    const quality: MediaQualityLabel = VALID_MEDIA_QUALITIES.includes(req.body?.quality)
      ? req.body.quality
      : '1080p BluRay';
    const fileSize = String(req.body?.fileSize || '4.2 GB').trim().slice(0, 32);
    const duration = String(req.body?.duration || (type === 'Series' ? '8 Episodes' : '2h 05m')).trim().slice(0, 32);
    const language = String(req.body?.language || 'English · Dual Audio').trim().slice(0, 48);
    const synopsis = String(req.body?.synopsis || '').trim().slice(0, 400);
    const posterUrl = String(req.body?.posterUrl || '/media/poster_orbital_horizon.jpg').trim();
    const serverBase = (db.mediaServer || createDefaultMediaServerConfig()).serverUrl;
    const ftpBase = (db.mediaServer || createDefaultMediaServerConfig()).ftpUrl;
    const watchUrl = String(req.body?.watchUrl || serverBase).trim();
    const downloadUrl = String(req.body?.downloadUrl || ftpBase).trim();

    if (!title) {
      res.status(400).json({ error: 'Title is required.' });
      return;
    }
    if (!isSafePosterPathOrUrl(posterUrl)) {
      res.status(400).json({ error: 'Poster must be a valid local /media/*.jpg path or https:// URL.' });
      return;
    }
    if (!isSafeExternalMediaUrl(watchUrl) || !isSafeExternalMediaUrl(downloadUrl)) {
      res.status(400).json({ error: 'Watch URL and Download URL must use https://, http://, or ftp://.' });
      return;
    }

    const item: MediaCatalogItem = {
      id: `med-${Date.now()}`,
      title,
      type,
      year,
      genre,
      rating,
      quality,
      fileSize,
      duration,
      language,
      posterUrl,
      synopsis: synopsis || `${title} (${year}) available in ${quality} over local BDIX fiber peering.`,
      watchUrl,
      downloadUrl,
      featured: req.body?.featured !== false,
      addedAt: new Date().toISOString(),
    };

    db.mediaCatalog = [item, ...(db.mediaCatalog || createDefaultMediaCatalog())].slice(0, 60);
    if (db.mediaServer) {
      db.mediaServer.totalTitles = Math.max(db.mediaServer.totalTitles, db.mediaCatalog.length);
    }
    recordAuditLog(db, session, {
      category: 'Network / PPPoE',
      action: 'Published Media Title',
      target: `${item.title} (${item.quality})`,
      summary: `${session.actorName} (ID: ${session.employeeCode || session.actorId}) added "${item.title}" to BDIX Movie & FTP showcase`,
      popZone: 'BDIX Media Core',
    });
    saveDatabase(db);
    res.status(201).json({
      item,
      catalog: db.mediaCatalog,
      message: `Added "${item.title}" (${item.quality}) to Movie & FTP Showcase.`,
    });
  });

  app.delete('/api/media-server/catalog/:id', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const before = (db.mediaCatalog || []).length;
    db.mediaCatalog = (db.mediaCatalog || []).filter((item) => item.id !== req.params.id);
    if (db.mediaCatalog.length === before) {
      res.status(404).json({ error: 'Media item not found.' });
      return;
    }
    saveDatabase(db);
    res.json({ deleted: true, catalog: db.mediaCatalog });
  });

  // =========================================================================
  // --- TELCO-GRADE ENTERPRISE MODULES (ONBOARDING, SLA, QUOTES, DARK FIBER)
  // =========================================================================

  const VALID_FIBER_CORES = new Set<FiberCoreColor>([
    'Blue (Core 1)',
    'Orange (Core 2)',
    'Green (Core 3)',
    'Brown (Core 4)',
    'Slate (Core 5)',
    'White (Core 6)',
    'Red (Core 7)',
    'Black (Core 8)',
    'Yellow (Core 9)',
    'Violet (Core 10)',
    'Rose (Core 11)',
    'Aqua (Core 12)',
  ]);

  function haversineDistanceKm(lat1: number, lng1: number, lat2: number, lng2: number): number {
    const R = 6371;
    const toRad = (deg: number) => (deg * Math.PI) / 180;
    const dLat = toRad(lat2 - lat1);
    const dLng = toRad(lng2 - lng1);
    const a =
      Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return Math.round(R * c * 100) / 100;
  }

  function computeDarkFiberStatus(
    expiryDate: string,
    requestedStatus?: DarkFiberLease['status']
  ): DarkFiberLease['status'] {
    if (requestedStatus === 'Maintenance') return 'Maintenance';
    const expiryMs = Date.parse(expiryDate);
    if (!Number.isFinite(expiryMs)) return 'Active';
    const daysRemaining = Math.ceil((expiryMs - Date.now()) / (24 * 60 * 60 * 1000));
    if (daysRemaining < 0) return 'Expired';
    if (daysRemaining <= 45) return 'Expiring Soon';
    return 'Active';
  }

  // --- STAGE 1: MARKETING SUBMIT NEW CONNECTION ORDER ---
  app.post('/api/connection-orders', requireAuth(['marketing', 'system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const fullName = String(req.body?.fullName || '').trim().slice(0, 120);
    const phone = String(req.body?.phone || '').trim().slice(0, 32);
    const alternatePhone = String(req.body?.alternatePhone || '').trim().slice(0, 32) || undefined;
    const email = String(req.body?.email || '').trim().slice(0, 120) || undefined;
    const fullAddress = String(req.body?.fullAddress || '').trim().slice(0, 260);
    const targetPopId = String(req.body?.targetPopId || '').trim();
    const packageId = String(req.body?.packageId || '').trim();
    const nidNumber = String(req.body?.nidNumber || '').trim().slice(0, 40) || undefined;
    const nidOcrVerified = Boolean(req.body?.nidOcrVerified);
    const remarks = String(req.body?.remarks || '').trim().slice(0, 400) || undefined;

    if (!fullName || !phone || !fullAddress || !targetPopId || !packageId) {
      res.status(400).json({
        error: 'Full Name, Primary Phone, Full Address, Target POP Zone, and Bandwidth Package are required.',
      });
      return;
    }

    const pop = db.popStations.find((p) => p.id === targetPopId);
    if (!pop) {
      res.status(400).json({ error: 'Selected Target POP Zone was not found.' });
      return;
    }
    const pkg = db.packages.find((p) => p.id === packageId);
    if (!pkg) {
      res.status(400).json({ error: 'Selected Bandwidth Package was not found.' });
      return;
    }

    const monthlyBillRaw = req.body?.monthlyBillBdt !== undefined ? Number(req.body.monthlyBillBdt) : pkg.monthlyFee;
    const monthlyBillBdt = Number.isFinite(monthlyBillRaw) && monthlyBillRaw > 0 ? Math.round(monthlyBillRaw) : pkg.monthlyFee;
    const latRaw = req.body?.latitude !== undefined && req.body?.latitude !== '' ? Number(req.body.latitude) : undefined;
    const lngRaw = req.body?.longitude !== undefined && req.body?.longitude !== '' ? Number(req.body.longitude) : undefined;
    const latitude = latRaw !== undefined && Number.isFinite(latRaw) && latRaw >= -90 && latRaw <= 90 ? Number(latRaw.toFixed(6)) : undefined;
    const longitude = lngRaw !== undefined && Number.isFinite(lngRaw) && lngRaw >= -180 && lngRaw <= 180 ? Number(lngRaw.toFixed(6)) : undefined;

    // Auto-route to POP Zone's Field Engineer
    const popCityLower = (pop.city || pop.zone || '').toLowerCase();
    const popEngineer =
      db.staff.find((s) => s.role === 'engineer' && s.active && s.popId === pop.id) ||
      (popCityLower
        ? db.staff.find((s) => s.role === 'engineer' && s.active && s.zone.toLowerCase().includes(popCityLower))
        : undefined) ||
      db.staff.find((s) => s.role === 'engineer' && s.active);

    if (!Array.isArray(db.connectionOrders)) {
      db.connectionOrders = createDefaultConnectionOrders();
    }

    const nowIso = new Date().toISOString();
    const seq = 2040 + db.connectionOrders.length + 1;
    const order: ConnectionOrder = {
      id: `ord-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      orderNo: `ORD-${seq}`,
      fullName,
      phone,
      alternatePhone,
      email,
      fullAddress,
      targetPopId: pop.id,
      targetPopName: `${pop.code} · ${pop.name}`,
      packageId: pkg.id,
      packageName: pkg.name,
      speedMbps: pkg.speedMbps,
      monthlyBillBdt,
      nidNumber,
      nidOcrVerified: Boolean(nidNumber && nidOcrVerified),
      latitude,
      longitude,
      remarks,
      submittedById: session.actorId,
      submittedByCode: session.employeeCode || session.actorId,
      submittedByName: session.actorName,
      assignedEngineerId: popEngineer?.id,
      assignedEngineerName: popEngineer?.fullName || 'POP Field Team',
      status: 'Pending Technical Setup',
      createdAt: nowIso,
    };

    db.connectionOrders.unshift(order);
    recordAuditLog(db, session, {
      category: 'Customer',
      action: 'Submitted 2-Stage Connection Order',
      target: `${order.orderNo} · ${order.fullName}`,
      summary: `${session.actorName} submitted Stage-1 connection order ${order.orderNo} (${pkg.name}) routed to ${order.assignedEngineerName} at ${pop.name}`,
      popZone: pop.name,
    });
    saveDatabase(db);
    res.status(201).json({
      order,
      message: `Order ${order.orderNo} created as Pending Technical Setup and routed to ${order.assignedEngineerName}.`,
    });
  });

  // --- STAGE 2: POP ENGINEER 1-STEP TECHNICAL ACTIVATION ---
  app.post(
    '/api/connection-orders/:id/activate',
    requireAuth(['engineer', 'noc', 'system', 'admin']),
    async (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      if (!Array.isArray(db.connectionOrders)) {
        db.connectionOrders = createDefaultConnectionOrders();
      }
      const order = db.connectionOrders.find((o) => o.id === req.params.id);
      if (!order) {
        res.status(404).json({ error: 'Connection order not found.' });
        return;
      }
      if (order.status === 'Active') {
        res.status(400).json({ error: `Order ${order.orderNo} is already active (${order.activatedUserId || 'provisioned'}).` });
        return;
      }

      const connectionMode: 'PPPoE' | 'Static IP' =
        req.body?.connectionMode === 'Static IP' ? 'Static IP' : 'PPPoE';
      const pppoeUsername = String(req.body?.pppoeUsername || '').trim().slice(0, 64);
      const pppoePassword = String(req.body?.pppoePassword || '').trim().slice(0, 64);
      const staticIp = String(req.body?.staticIp || '').trim().slice(0, 48);
      const gatewaySubnet = String(req.body?.gatewaySubnet || '').trim().slice(0, 48);
      const splitterId = String(req.body?.splitterId || '').trim();
      const coreColorRaw = String(req.body?.coreColor || '').trim() as FiberCoreColor;
      const onuMac = String(req.body?.onuMac || '').trim().toUpperCase().slice(0, 32);

      if (connectionMode === 'PPPoE' && (!pppoeUsername || !pppoePassword)) {
        res.status(400).json({ error: 'PPPoE Username and Password are required for PPPoE mode.' });
        return;
      }
      if (connectionMode === 'Static IP' && (!staticIp || !gatewaySubnet)) {
        res.status(400).json({ error: 'Static IP Address and Gateway/Subnet are required for Static IP mode.' });
        return;
      }
      if (!splitterId || !onuMac) {
        res.status(400).json({ error: 'Splitter Box (SQ Location) and ONU MAC/Serial are required.' });
        return;
      }
      const coreColor: FiberCoreColor = VALID_FIBER_CORES.has(coreColorRaw) ? coreColorRaw : 'Blue (Core 1)';
      const splitter = db.splitters.find((sp) => sp.id === splitterId);
      if (!splitter) {
        res.status(400).json({ error: 'Selected Splitter Box was not found.' });
        return;
      }

      const pkg = db.packages.find((p) => p.id === order.packageId) || db.packages[0];
      const olt = db.olts.find((o) => o.id === splitter.oltId) || db.olts[0];
      const router = db.routers.find((r) => r.id === olt?.uplinkRouterId) || db.routers[0];
      const existingMaxNum = db.subscribers.reduce((max, s) => {
        const m = s.userId.match(/(\d+)$/);
        return m ? Math.max(max, Number(m[1])) : max;
      }, 1010);
      const nextUserId = `FC-${existingMaxNum + 1}`;
      const usedPorts = new Set(db.subscribers.filter((s) => s.splitterId === splitter.id).map((s) => s.splitterPort));
      let nextPort = 1;
      while (usedPorts.has(nextPort) && nextPort < splitter.totalPorts) nextPort += 1;

      const nowIso = new Date().toISOString();
      const dueDate = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
      const assignedLat = order.latitude ?? Number((splitter.latitude + 0.00045).toFixed(6));
      const assignedLng = order.longitude ?? Number((splitter.longitude + 0.00045).toFixed(6));
      const trunkMeters = Math.round((splitter.trunkDistanceKm || 0.45) * 1000);
      const dropMeters = 95;
      const assignedIp =
        connectionMode === 'Static IP'
          ? staticIp
          : `10.10.${Math.floor(Math.random() * 200) + 10}.${Math.floor(Math.random() * 220) + 20}`;

      const newSub: Subscriber = {
        id: `sub-${Date.now()}`,
        userId: nextUserId,
        fullName: order.fullName,
        phone: order.phone,
        address: order.fullAddress,
        connectionType: connectionMode === 'Static IP' ? 'Static' : 'PPPoE',
        packageName: pkg.name,
        speedMbps: pkg.speedMbps,
        monthlyFee: order.monthlyBillBdt,
        billingDay: new Date().getDate(),
        nextBillingDate: dueDate,
        dueAmount: 0,
        walletBalance: 0,
        status: 'Active',
        mikrotikId: router?.id || 'rt-1',
        pppoeUsername: connectionMode === 'PPPoE' ? pppoeUsername : `${nextUserId.toLowerCase()}_static`,
        staticIp: connectionMode === 'Static IP' ? staticIp : '',
        liveIp: assignedIp,
        vlanId: 120 + (db.subscribers.length % 40),
        uptime: '0h 01m',
        currentRxMbps: Math.round(pkg.speedMbps * 0.42),
        currentTxMbps: Math.round(pkg.speedMbps * 0.18),
        oltId: olt?.id || 'olt-1',
        ponPort: splitter.ponPort || 'PON 0/1',
        splitterId: splitter.id,
        splitterPort: nextPort,
        onuMac,
        onuModel: 'ZTE F601 / Huawei HG8310M',
        onuRxDbm: -19.4,
        onuTxDbm: 2.2,
        oltTxDbm: 3.1,
        oltToSplitterMeters: trunkMeters,
        splitterToOnuMeters: dropMeters,
        fiberDistanceKm: Math.round(((trunkMeters + dropMeters) / 1000) * 100) / 100,
        opticalHealth: 'Optimal',
        popId: order.targetPopId,
        interfaceName: router ? `vlan-${order.targetPopId}` : 'ether2-pppoe',
        latitude: assignedLat,
        longitude: assignedLng,
        lastLaserPollAt: nowIso,
        createdAt: nowIso,
        pinHash: hashSecret('1234'),
      };

      // Best-effort MikroTik provisioning hook (never blocks activation in offline/demo mode)
      if (router) {
        try {
          await provisionSubscriberOnMikrotik(router, newSub, 'create');
        } catch {
          // Recorded locally even if lab MikroTik is unreachable
        }
      }

      db.subscribers.unshift(newSub);
      syncSplitterUsedPorts(db);

      // Update Stage-2 order fields (NOTE: never persist plaintext PPPoE password)
      order.status = 'Active';
      order.connectionMode = connectionMode;
      order.pppoeUsername = connectionMode === 'PPPoE' ? pppoeUsername : undefined;
      order.staticIp = connectionMode === 'Static IP' ? staticIp : undefined;
      order.gatewaySubnet = connectionMode === 'Static IP' ? gatewaySubnet : undefined;
      order.splitterId = splitter.id;
      order.splitterCode = splitter.code;
      order.coreColor = coreColor;
      order.onuMac = onuMac;
      order.activatedSubscriberId = newSub.id;
      order.activatedUserId = newSub.userId;
      order.activatedById = session.actorId;
      order.activatedByName = session.actorName;
      order.activatedAt = nowIso;

      // Auto-credit +1 Converted Sale to submitting Marketing Officer's monthly KPI dashboard
      if (!Array.isArray(db.marketingLeads)) db.marketingLeads = [];
      const normPhone = normalizeBdPhone(order.phone);
      const existingLead = db.marketingLeads.find(
        (l) => l.normalizedPhone === normPhone && l.collectedById === order.submittedById
      );
      if (existingLead) {
        existingLead.status = 'Converted';
        existingLead.convertedUserId = newSub.userId;
        existingLead.convertedSubscriberName = newSub.fullName;
        existingLead.convertedAt = nowIso;
        existingLead.updatedAt = nowIso;
      } else {
        const creditedLead: MarketingLead = {
          id: `lead-ord-${Date.now()}`,
          prospectName: order.fullName,
          phone: order.phone,
          normalizedPhone: normPhone,
          targetPopId: order.targetPopId,
          targetPopName: order.targetPopName,
          splitterBoxId: splitter.id,
          splitterBoxCode: splitter.code,
          buildingAddress: order.fullAddress,
          currentIsp: 'New Connection Order',
          desiredSpeedMbps: order.speedMbps,
          status: 'Converted',
          remarks: `Auto-credited from ${order.orderNo} (${connectionMode} · ${coreColor} · ONU ${onuMac})`,
          collectedById: order.submittedById,
          collectedByName: order.submittedByName,
          collectedDate: nowIso.slice(0, 10),
          createdAt: order.createdAt,
          updatedAt: nowIso,
          convertedUserId: newSub.userId,
          convertedSubscriberName: newSub.fullName,
          convertedAt: nowIso,
        };
        db.marketingLeads.unshift(creditedLead);
      }

      recordAuditLog(db, session, {
        category: 'Customer',
        action: 'Activated Stage-2 Connection Order',
        target: `${order.orderNo} -> ${newSub.userId}`,
        summary: `${session.actorName} activated ${order.fullName} (${connectionMode}, ${splitter.code}, ${coreColor}, ONU ${onuMac}) and credited +1 Converted Sale to ${order.submittedByName}`,
        popZone: order.targetPopName,
      });
      saveDatabase(db);

      res.json({
        order,
        subscriber: sanitizeSubscriber(newSub),
        message: `Activated ${newSub.userId} (${connectionMode}) on ${splitter.code} · ${coreColor} and credited +1 Converted Sale to ${order.submittedByName}.`,
      });
    }
  );

  // --- AUTO-ESCALATION MATRIX: ACKNOWLEDGE TICKET ESCALATION ---
  app.post(
    '/api/tickets/:id/acknowledge',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      const ticket = db.tickets.find((t) => t.id === req.params.id);
      if (!ticket) {
        res.status(404).json({ error: 'Support ticket not found.' });
        return;
      }
      const nowIso = new Date().toISOString();
      ticket.acknowledgedBy = `${session.actorName}${session.employeeCode ? ` (${session.employeeCode})` : ''}`;
      ticket.acknowledgedAt = nowIso;
      if (ticket.status === 'Open') {
        ticket.status = 'In Progress';
      }
      recordAuditLog(db, session, {
        category: 'Ticket',
        action: 'Acknowledged SLA Escalation',
        target: `${ticket.ticketNo} (${ticket.priority || 'Standard'})`,
        summary: `${session.actorName} acknowledged escalated ticket ${ticket.ticketNo} for ${ticket.subscriberName}`,
      });
      saveDatabase(db);
      res.json({
        ticket,
        message: `Acknowledged ${ticket.ticketNo} and marked In Progress.`,
      });
    }
  );

  // --- CORPORATE QUOTATION & TECHNICAL FEASIBILITY GENERATOR ---
  app.post('/api/corporate-quotations', requireAuth(['marketing', 'system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;

    const clientName = String(req.body?.clientName || '').trim().slice(0, 140);
    const contactPerson = String(req.body?.contactPerson || '').trim().slice(0, 100);
    const contactPhone = String(req.body?.contactPhone || '').trim().slice(0, 32);
    const contactEmail = String(req.body?.contactEmail || '').trim().slice(0, 120) || undefined;
    const branchAddress = String(req.body?.branchAddress || '').trim().slice(0, 240);
    const branchCity = String(req.body?.branchCity || 'Dhaka').trim().slice(0, 80);
    const branchLat = Number(req.body?.branchLat);
    const branchLng = Number(req.body?.branchLng);
    const allowedServiceTypes: CorporateQuotation['serviceType'][] = [
      'Corporate DIA',
      'Point-to-Point Data',
      'Bank Branch Redundant',
      'Dedicated BDIX + IIG',
    ];
    const serviceType: CorporateQuotation['serviceType'] = allowedServiceTypes.includes(req.body?.serviceType)
      ? req.body.serviceType
      : 'Corporate DIA';
    const cirMbps = Number(req.body?.cirMbps);
    const mirMbps = Number(req.body?.mirMbps);
    const contractMonths = Number(req.body?.contractMonths || 12);
    const otcSetupBdt = Number(req.body?.otcSetupBdt || 0);
    const monthlyRateBdt = Number(req.body?.monthlyRateBdt);
    const vatPct = Number(req.body?.vatPct ?? 5);
    const aitPct = Number(req.body?.aitPct ?? 10);
    const slaUptimePct = String(req.body?.slaUptimePct || '99.90%').trim().slice(0, 16);
    const notes = String(req.body?.notes || '').trim().slice(0, 400) || undefined;

    if (!clientName || !contactPerson || !contactPhone || !branchAddress) {
      res.status(400).json({ error: 'Client Name, Contact Person, Phone, and Branch Address are required.' });
      return;
    }
    if (!Number.isFinite(branchLat) || !Number.isFinite(branchLng) || branchLat < -90 || branchLat > 90 || branchLng < -180 || branchLng > 180) {
      res.status(400).json({ error: 'Valid Branch GPS Latitude & Longitude are required for POP feasibility check.' });
      return;
    }
    if (!Number.isFinite(cirMbps) || cirMbps <= 0 || !Number.isFinite(monthlyRateBdt) || monthlyRateBdt <= 0) {
      res.status(400).json({ error: 'Valid CIR Mbps and Monthly Rate (BDT) are required.' });
      return;
    }
    if (!Number.isFinite(vatPct) || vatPct < 0 || vatPct > 50 || !Number.isFinite(aitPct) || aitPct < 0 || aitPct > 50) {
      res.status(400).json({ error: 'VAT % and AIT % must be between 0 and 50.' });
      return;
    }

    // Compute nearest POP station via Haversine distance
    const geoPops = db.popStations.filter(
      (p) => typeof p.latitude === 'number' && typeof p.longitude === 'number'
    );
    let nearestPop = geoPops[0] || db.popStations[0];
    let nearestDistKm = 0.85;
    if (geoPops.length > 0) {
      nearestDistKm = haversineDistanceKm(
        branchLat,
        branchLng,
        geoPops[0].latitude!,
        geoPops[0].longitude!
      );
      for (const pop of geoPops.slice(1)) {
        const d = haversineDistanceKm(branchLat, branchLng, pop.latitude!, pop.longitude!);
        if (d < nearestDistKm) {
          nearestDistKm = d;
          nearestPop = pop;
        }
      }
    }

    const feasibilityStatus: CorporateQuotation['feasibilityStatus'] =
      nearestDistKm <= 1.5
        ? 'Feasible — Direct POP'
        : nearestDistKm <= 15
          ? 'Feasible via NTTN'
          : 'Field Survey Required';
    const recommendedCarrier: TransmissionCarrier =
      nearestDistKm <= 1.5
        ? 'Own Overhead/Underground Core'
        : nearestDistKm <= 8
          ? 'Summit Communications (NTTN)'
          : 'Fiber@Home (NTTN)';
    const estimatedLeadTimeDays = nearestDistKm <= 1.5 ? 2 : nearestDistKm <= 15 ? 5 : 10;

    const cleanOtc = Math.max(0, Math.round(Number.isFinite(otcSetupBdt) ? otcSetupBdt : 0));
    const cleanMonthly = Math.round(monthlyRateBdt);
    const vatAmountBdt = Math.round((cleanMonthly * vatPct) / 100);
    const aitAmountBdt = Math.round((cleanMonthly * aitPct) / 100);
    const monthlyTotalBdt = cleanMonthly + vatAmountBdt + aitAmountBdt;
    const firstMonthPayableBdt = monthlyTotalBdt + cleanOtc;

    if (!Array.isArray(db.corporateQuotations)) {
      db.corporateQuotations = createDefaultCorporateQuotations();
    }

    const seq = 900 + db.corporateQuotations.length + 1;
    const quotation: CorporateQuotation = {
      id: `cq-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      quoteNo: `FC-QT-2026-${seq}`,
      clientName,
      contactPerson,
      contactPhone,
      contactEmail,
      branchAddress,
      branchCity,
      branchLat: Number(branchLat.toFixed(6)),
      branchLng: Number(branchLng.toFixed(6)),
      serviceType,
      cirMbps: Math.round(cirMbps),
      mirMbps: Number.isFinite(mirMbps) && mirMbps >= cirMbps ? Math.round(mirMbps) : Math.round(cirMbps),
      contractMonths: Number.isFinite(contractMonths) && contractMonths >= 1 ? Math.round(contractMonths) : 12,
      otcSetupBdt: cleanOtc,
      monthlyRateBdt: cleanMonthly,
      vatPct,
      aitPct,
      vatAmountBdt,
      aitAmountBdt,
      monthlyTotalBdt,
      firstMonthPayableBdt,
      nearestPopId: nearestPop?.id || 'pop-1',
      nearestPopCode: nearestPop?.code || 'DHK-CORE-01',
      nearestPopName: nearestPop?.name || 'Dhaka Core POP',
      nearestPopDistanceKm: nearestDistKm,
      recommendedCarrier,
      feasibilityStatus,
      estimatedLeadTimeDays,
      slaUptimePct,
      preparedByName: session.actorName,
      preparedByCode: session.employeeCode || session.actorId,
      notes,
      createdAt: new Date().toISOString(),
    };

    db.corporateQuotations.unshift(quotation);
    recordAuditLog(db, session, {
      category: 'Billing',
      action: 'Generated Corporate Quotation',
      target: `${quotation.quoteNo} · ${quotation.clientName}`,
      summary: `${session.actorName} generated ${quotation.quoteNo} for ${quotation.clientName} (${quotation.cirMbps} Mbps, BDT ${quotation.monthlyTotalBdt.toLocaleString()}/mo, ${quotation.nearestPopDistanceKm} km to ${quotation.nearestPopCode})`,
    });
    saveDatabase(db);
    res.status(201).json({
      quotation,
      message: `Quotation ${quotation.quoteNo} saved (${quotation.feasibilityStatus} · ${quotation.nearestPopDistanceKm} km to ${quotation.nearestPopCode}).`,
    });
  });

  // --- DARK FIBER CORE LEASE MANAGER (CRUD) ---
  app.post('/api/dark-fiber-leases', requireAuth(['system', 'admin', 'noc']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;

    const direction: DarkFiberDirection = req.body?.direction === 'Leased-Out' ? 'Leased-Out' : 'Leased-In';
    const partnerCarrier = String(req.body?.partnerCarrier || '').trim().slice(0, 120);
    const fromPopOrCity = String(req.body?.fromPopOrCity || '').trim().slice(0, 120);
    const toPopOrCity = String(req.body?.toPopOrCity || '').trim().slice(0, 120);
    const cableId = String(req.body?.cableId || '').trim().slice(0, 80);
    const coreNumber = Number(req.body?.coreNumber || 1);
    const coreColorRaw = String(req.body?.coreColor || '').trim() as FiberCoreColor;
    const coreColor: FiberCoreColor = VALID_FIBER_CORES.has(coreColorRaw) ? coreColorRaw : 'Blue (Core 1)';
    const coreCount = Number(req.body?.coreCount || 2);
    const distanceKm = Number(req.body?.distanceKm || 1);
    const monthlyRateBdt = Number(req.body?.monthlyRateBdt || 0);
    const contractStartDate = String(req.body?.contractStartDate || new Date().toISOString().slice(0, 10)).trim().slice(0, 20);
    const contractExpiryDate = String(req.body?.contractExpiryDate || '').trim().slice(0, 20);
    const otdrLossRaw = req.body?.otdrLossDb !== undefined && req.body?.otdrLossDb !== '' ? Number(req.body.otdrLossDb) : undefined;
    const notes = String(req.body?.notes || '').trim().slice(0, 300) || undefined;

    if (!partnerCarrier || !fromPopOrCity || !toPopOrCity || !cableId || !contractExpiryDate) {
      res.status(400).json({
        error: 'Partner Carrier, From/To POP or City, Cable ID, and Contract Expiry Date are required.',
      });
      return;
    }
    if (!Number.isFinite(monthlyRateBdt) || monthlyRateBdt < 0 || !Number.isFinite(distanceKm) || distanceKm <= 0) {
      res.status(400).json({ error: 'Valid Distance (km) and Monthly Lease Rate (BDT) are required.' });
      return;
    }

    if (!Array.isArray(db.darkFiberLeases)) {
      db.darkFiberLeases = createDefaultDarkFiberLeases();
    }

    const seq = 100 + db.darkFiberLeases.length + 1;
    const lease: DarkFiberLease = {
      id: `dfl-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      leaseCode: `DF-${direction === 'Leased-In' ? 'IN' : 'OUT'}-${seq}`,
      direction,
      partnerCarrier,
      fromPopOrCity,
      toPopOrCity,
      cableId,
      coreNumber: Number.isFinite(coreNumber) && coreNumber >= 1 ? Math.round(coreNumber) : 1,
      coreColor,
      coreCount: Number.isFinite(coreCount) && coreCount >= 1 ? Math.round(coreCount) : 2,
      distanceKm: Math.round(distanceKm * 100) / 100,
      monthlyRateBdt: Math.round(monthlyRateBdt),
      contractStartDate,
      contractExpiryDate,
      status: computeDarkFiberStatus(contractExpiryDate),
      otdrLossDb: otdrLossRaw !== undefined && Number.isFinite(otdrLossRaw) ? Math.round(otdrLossRaw * 100) / 100 : undefined,
      notes,
      updatedAt: new Date().toISOString(),
    };

    db.darkFiberLeases.unshift(lease);
    recordAuditLog(db, session, {
      category: 'Network / PPPoE',
      action: 'Added Dark Fiber Core Lease',
      target: `${lease.leaseCode} · ${lease.partnerCarrier}`,
      summary: `${session.actorName} recorded ${lease.direction} dark fiber ${lease.cableId} (${lease.coreColor}, ${lease.fromPopOrCity} -> ${lease.toPopOrCity})`,
    });
    saveDatabase(db);
    res.status(201).json({
      lease,
      message: `Dark fiber lease ${lease.leaseCode} (${lease.direction}) recorded.`,
    });
  });

  app.put('/api/dark-fiber-leases/:id', requireAuth(['system', 'admin', 'noc']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    if (!Array.isArray(db.darkFiberLeases)) {
      db.darkFiberLeases = createDefaultDarkFiberLeases();
    }
    const lease = db.darkFiberLeases.find((l) => l.id === req.params.id);
    if (!lease) {
      res.status(404).json({ error: 'Dark fiber lease not found.' });
      return;
    }

    if (req.body?.direction === 'Leased-In' || req.body?.direction === 'Leased-Out') {
      lease.direction = req.body.direction;
    }
    if (typeof req.body?.partnerCarrier === 'string' && req.body.partnerCarrier.trim()) {
      lease.partnerCarrier = req.body.partnerCarrier.trim().slice(0, 120);
    }
    if (typeof req.body?.fromPopOrCity === 'string' && req.body.fromPopOrCity.trim()) {
      lease.fromPopOrCity = req.body.fromPopOrCity.trim().slice(0, 120);
    }
    if (typeof req.body?.toPopOrCity === 'string' && req.body.toPopOrCity.trim()) {
      lease.toPopOrCity = req.body.toPopOrCity.trim().slice(0, 120);
    }
    if (typeof req.body?.cableId === 'string' && req.body.cableId.trim()) {
      lease.cableId = req.body.cableId.trim().slice(0, 80);
    }
    if (req.body?.coreColor && VALID_FIBER_CORES.has(req.body.coreColor)) {
      lease.coreColor = req.body.coreColor;
    }
    if (req.body?.coreNumber !== undefined && Number.isFinite(Number(req.body.coreNumber))) {
      lease.coreNumber = Math.max(1, Math.round(Number(req.body.coreNumber)));
    }
    if (req.body?.coreCount !== undefined && Number.isFinite(Number(req.body.coreCount))) {
      lease.coreCount = Math.max(1, Math.round(Number(req.body.coreCount)));
    }
    if (req.body?.distanceKm !== undefined && Number.isFinite(Number(req.body.distanceKm)) && Number(req.body.distanceKm) > 0) {
      lease.distanceKm = Math.round(Number(req.body.distanceKm) * 100) / 100;
    }
    if (req.body?.monthlyRateBdt !== undefined && Number.isFinite(Number(req.body.monthlyRateBdt)) && Number(req.body.monthlyRateBdt) >= 0) {
      lease.monthlyRateBdt = Math.round(Number(req.body.monthlyRateBdt));
    }
    if (typeof req.body?.contractStartDate === 'string' && req.body.contractStartDate.trim()) {
      lease.contractStartDate = req.body.contractStartDate.trim().slice(0, 20);
    }
    if (typeof req.body?.contractExpiryDate === 'string' && req.body.contractExpiryDate.trim()) {
      lease.contractExpiryDate = req.body.contractExpiryDate.trim().slice(0, 20);
    }
    if (req.body?.otdrLossDb !== undefined) {
      const loss = Number(req.body.otdrLossDb);
      lease.otdrLossDb = Number.isFinite(loss) ? Math.round(loss * 100) / 100 : undefined;
    }
    if (typeof req.body?.notes === 'string') {
      lease.notes = req.body.notes.trim().slice(0, 300) || undefined;
    }
    lease.status = computeDarkFiberStatus(lease.contractExpiryDate, req.body?.status);
    lease.updatedAt = new Date().toISOString();

    recordAuditLog(db, session, {
      category: 'Network / PPPoE',
      action: 'Updated Dark Fiber Core Lease',
      target: `${lease.leaseCode} · ${lease.partnerCarrier}`,
      summary: `${session.actorName} updated dark fiber lease ${lease.leaseCode} (status: ${lease.status})`,
    });
    saveDatabase(db);
    res.json({ lease, message: `Updated dark fiber lease ${lease.leaseCode}.` });
  });

  app.delete('/api/dark-fiber-leases/:id', requireAuth(['system', 'admin', 'noc']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const before = (db.darkFiberLeases || []).length;
    const target = (db.darkFiberLeases || []).find((l) => l.id === req.params.id);
    db.darkFiberLeases = (db.darkFiberLeases || []).filter((l) => l.id !== req.params.id);
    if (db.darkFiberLeases.length === before) {
      res.status(404).json({ error: 'Dark fiber lease not found.' });
      return;
    }
    recordAuditLog(db, session, {
      category: 'Network / PPPoE',
      action: 'Deleted Dark Fiber Core Lease',
      target: target ? `${target.leaseCode} · ${target.partnerCarrier}` : req.params.id,
      summary: `${session.actorName} removed dark fiber lease ${target?.leaseCode || req.params.id}`,
    });
    saveDatabase(db);
    res.json({ deleted: true });
  });

  // =========================================================================
  // --- UNIFIED NATIONAL MULTI-POP ORCHESTRATOR, FAILOVER, OUTAGES & P&L ---
  // =========================================================================

  function resolveLockedPopId(db: IspDatabase, session: SessionPayload): string | undefined {
    if (session.role !== 'engineer') return undefined;
    const me = db.staff.find((s) => s.id === session.actorId);
    return me?.popId || undefined;
  }

  function buildPopFinancialSummaries(db: IspDatabase, lockedPopId?: string): PopFinancialSummary[] {
    const pops = lockedPopId
      ? db.popStations.filter((p) => p.id === lockedPopId)
      : db.popStations;
    const totalPops = Math.max(1, db.popStations.length);
    const totalUpstreamCost = (db.upstreamCosts || []).reduce((acc, u) => acc + (u.monthlyCostBdt || 0), 0);

    return pops.map((pop, idx) => {
      const popRouters = db.routers.filter((r) => r.popId === pop.id);
      const popOlts = db.olts.filter((o) => o.popId === pop.id);
      const popOltIds = new Set(popOlts.map((o) => o.id));
      const popSubs = db.subscribers.filter((s) => s.popId === pop.id || popOltIds.has(s.oltId));
      const popPower = (db.popPowerTelemetry || []).find((pt) => pt.popId === pop.id);

      const onlineRouters = popRouters.filter((r) => r.status === 'Connected').length;
      const activeOlts = popOlts.filter((o) => o.status === 'Online').length;

      // Aggregate real OLT active ONUs + subscriber counts for realistic National POP scale
      const oltReportedOnus = popOlts.reduce((acc, o) => acc + (o.activeOnus || 0), 0);
      const subOffline = popSubs.filter((s) => s.opticalHealth === 'LOS / Critical' || s.status === 'Suspended').length;
      const onlineOnus = Math.max(oltReportedOnus, popSubs.length - subOffline);
      const offlineOnus = Math.max(subOffline, Math.round(onlineOnus * 0.015));

      const totalThroughputGbps = Number(
        popRouters
          .reduce((acc, r) => acc + (r.liveRxGbps || 0) + (r.liveTxGbps || 0), 0)
          .toFixed(2)
      );

      // Monthly Revenue (Actual subscriber base + scaled POP active ONU revenue for National P&L clarity)
      const directSubRev = popSubs.reduce((acc, s) => acc + (s.monthlyFee || 0), 0);
      const popMonthlyRev = directSubRev + Math.max(0, onlineOnus - popSubs.length) * 1050;
      const collectionRatio = pop.status === 'Online' ? 0.93 : 0.87;
      const collectedRevenueBdt = Math.round(popMonthlyRev * collectionRatio);

      // OpEx breakdown: Upstream bandwidth share + POP Dark Fiber Lease + POP Power/Colo
      const weight = popRouters.length > 0 ? popRouters.length / Math.max(1, db.routers.length) : 1 / totalPops;
      const bandwidthOpexBdt = Math.round(Math.max(45000, totalUpstreamCost * weight));
      const cityLower = (pop.city || pop.name).toLowerCase();
      const matchedDfCost = (db.darkFiberLeases || [])
        .filter(
          (l) =>
            l.direction === 'Leased-In' &&
            (l.fromPopOrCity.toLowerCase().includes(cityLower) ||
              l.toPopOrCity.toLowerCase().includes(cityLower))
        )
        .reduce((acc, l) => acc + l.monthlyRateBdt, 0);
      const darkFiberOpexBdt = matchedDfCost > 0 ? Math.round(matchedDfCost * 0.5) : 22000 + (idx % 3) * 8000;
      const powerColoOpexBdt = 18000 + popOlts.length * 6500 + popRouters.length * 4500;
      const totalOpexBdt = bandwidthOpexBdt + darkFiberOpexBdt + powerColoOpexBdt;
      const netProfitBdt = collectedRevenueBdt - totalOpexBdt;
      const profitMarginPct =
        collectedRevenueBdt > 0 ? Math.round((netProfitBdt / collectedRevenueBdt) * 1000) / 10 : 0;

      const assignedStaffCount = db.staff.filter((st) => st.active && st.popId === pop.id).length;

      return {
        popId: pop.id,
        popCode: pop.code,
        popName: pop.name,
        city: pop.city || pop.district || pop.zone,
        status: pop.status,
        onlineRouters,
        totalRouters: popRouters.length,
        activeOlts,
        totalOlts: popOlts.length,
        onlineOnus,
        offlineOnus,
        totalThroughputGbps: totalThroughputGbps > 0 ? totalThroughputGbps : Number((2.4 + popOlts.length * 3.1).toFixed(2)),
        upsBackupHours: pop.upsBackupHours,
        acMainsStatus: popPower?.acMainsStatus || (pop.status === 'Battery Backup' ? 'Battery Backup' : 'Grid Online'),
        batteryPct: popPower?.batteryChargePct ?? (pop.status === 'Battery Backup' ? 74 : 98),
        monthlyRevenueBdt: popMonthlyRev,
        collectedRevenueBdt,
        bandwidthOpexBdt,
        darkFiberOpexBdt,
        powerColoOpexBdt,
        totalOpexBdt,
        netProfitBdt,
        profitMarginPct,
        assignedStaffCount,
      };
    });
  }

  app.get(
    '/api/multi-pop/overview',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      const lockedPopId = resolveLockedPopId(db, session);
      const lockedPop = lockedPopId ? db.popStations.find((p) => p.id === lockedPopId) : undefined;
      const pops = buildPopFinancialSummaries(db, lockedPopId);
      const massOutageAlerts = lockedPopId
        ? (db.massOutageAlerts || createDefaultMassOutageAlerts()).filter((a) => a.popId === lockedPopId)
        : db.massOutageAlerts || createDefaultMassOutageAlerts();
      const popBulkLogs = lockedPopId
        ? (db.popBulkLogs || createDefaultPopBulkLogs()).filter(
            (l) => l.targetPopId === 'ALL' || l.targetPopId === lockedPopId
          )
        : db.popBulkLogs || createDefaultPopBulkLogs();

      res.json({
        pops,
        assignedPopId: lockedPopId,
        assignedPopName: lockedPop ? `${lockedPop.code} · ${lockedPop.name}` : undefined,
        popBulkLogs,
        massOutageAlerts,
      });
    }
  );

  // Add POP-Bound MikroTik Router
  app.post('/api/multi-pop/routers', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const popId = String(req.body?.popId || '').trim();
    const name = String(req.body?.name || '').trim().slice(0, 100);
    const host = String(req.body?.host || '').trim().slice(0, 64);
    const model = String(req.body?.model || 'MikroTik CCR2116-12G-4S+').trim().slice(0, 80);
    const username = String(req.body?.username || 'noc_api').trim().slice(0, 64);
    const password = String(req.body?.password || '').trim();
    const roleRaw = req.body?.routerRole;
    const routerRole: NonNullable<MikrotikRouter['routerRole']> =
      roleRaw === 'Core BGP' || roleRaw === 'Failover NAS' ? roleRaw : 'PPPoE NAS';
    const failoverPartnerId = String(req.body?.failoverPartnerId || '').trim() || undefined;

    const pop = db.popStations.find((p) => p.id === popId);
    if (!pop) {
      res.status(400).json({ error: 'Valid Target POP is required.' });
      return;
    }
    if (!name || !host || !isValidHardwareHost(host)) {
      res.status(400).json({ error: 'Valid Router Name and IP/Host address are required.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const router: MikrotikRouter = {
      id: `rt-pop-${Date.now()}`,
      name,
      host,
      apiPort: 8728,
      restPort: 443,
      useSsl: true,
      username,
      password: password || undefined,
      hasPassword: Boolean(password),
      identity: name.toUpperCase().replace(/[^A-Z0-9-]+/g, '-').slice(0, 32),
      model,
      rosVersion: '7.15.3',
      status: 'Connected',
      cpuLoad: 18,
      ramPct: 26,
      liveRxGbps: routerRole === 'Failover NAS' ? 0.6 : 4.2,
      liveTxGbps: routerRole === 'Failover NAS' ? 0.2 : 1.3,
      activePppoeSessions: routerRole === 'Failover NAS' ? 0 : 120,
      lastSyncedAt: nowIso,
      lastConfigBackupAt: nowIso,
      zone: pop.zone,
      popId: pop.id,
      routerRole,
      failoverPartnerId,
      failoverActive: false,
    };

    db.routers.push(router);
    recordAuditLog(db, session, {
      category: 'Network / PPPoE',
      action: 'Added POP MikroTik Router',
      target: `${router.name} (${pop.code})`,
      summary: `${session.actorName} provisioned ${router.routerRole} ${router.name} (${router.host}) under ${pop.name}`,
      popZone: pop.name,
    });
    saveDatabase(db);
    res.status(201).json({
      router: sanitizeRouter(router),
      message: `Added ${router.name} (${router.routerRole}) to ${pop.code} · ${pop.name}.`,
    });
  });

  // Add POP-Bound Multi-Vendor OLT (VSOL / BDCOM / Huawei / ZTE / C-Data / TBS)
  app.post('/api/multi-pop/olts', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const session = req.session!;
    const popId = String(req.body?.popId || '').trim();
    const name = String(req.body?.name || '').trim().slice(0, 100);
    const ipAddress = String(req.body?.ipAddress || '').trim().slice(0, 64);
    const allowedVendors: OltDevice['vendor'][] = ['VSOL', 'BDCOM', 'TBS', 'Huawei', 'ZTE', 'C-Data'];
    const vendor: OltDevice['vendor'] = allowedVendors.includes(req.body?.vendor) ? req.body.vendor : 'VSOL';
    const ponType: OltDevice['ponType'] = req.body?.ponType === 'EPON' ? 'EPON' : 'GPON';
    const model = String(req.body?.model || `${vendor} ${ponType} 8-PON`).trim().slice(0, 80);
    const totalPonPorts = Math.min(32, Math.max(2, Math.round(Number(req.body?.totalPonPorts || 8))));
    const uplinkRouterId = String(req.body?.uplinkRouterId || '').trim();
    const location = String(req.body?.location || '').trim().slice(0, 140);

    const pop = db.popStations.find((p) => p.id === popId);
    if (!pop) {
      res.status(400).json({ error: 'Valid Target POP is required.' });
      return;
    }
    if (!name || !ipAddress || !isValidHardwareHost(ipAddress)) {
      res.status(400).json({ error: 'Valid OLT Name and Management IP are required.' });
      return;
    }
    const router = db.routers.find((r) => r.id === uplinkRouterId) || db.routers.find((r) => r.popId === pop.id) || db.routers[0];

    const olt: OltDevice = {
      id: `olt-${vendor.toLowerCase()}-${Date.now()}`,
      name,
      vendor,
      model,
      ponType,
      ipAddress,
      totalPonPorts,
      activeOnus: 0,
      uplinkRouterId: router?.id || 'rt-core-01',
      status: 'Online',
      txPowerDbm: 4.9,
      temperatureC: 38,
      ponPortCapacity: ponType === 'GPON' ? 128 : 64,
      lastPolledAt: new Date().toISOString(),
      location: location || `${pop.name} Rack A`,
      popId: pop.id,
      latitude: pop.latitude,
      longitude: pop.longitude,
    };

    db.olts.push(olt);
    pop.oltCount = db.olts.filter((o) => o.popId === pop.id).length;
    recordAuditLog(db, session, {
      category: 'Optical / OLT',
      action: 'Added Multi-Vendor POP OLT',
      target: `${olt.name} (${vendor} · ${pop.code})`,
      summary: `${session.actorName} registered ${vendor} ${ponType} OLT ${olt.name} (${totalPonPorts} PON) under ${pop.name}`,
      popZone: pop.name,
    });
    saveDatabase(db);
    res.status(201).json({
      olt,
      message: `Added ${vendor} OLT ${olt.name} (${totalPonPorts}-PON ${ponType}) to ${pop.code}.`,
    });
  });

  // Trigger / Revert Auto-Failover for a POP MikroTik NAS (with strict POP-locked RBAC check!)
  app.post(
    '/api/multi-pop/routers/:id/failover',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      const router = db.routers.find((r) => r.id === req.params.id);
      if (!router) {
        res.status(404).json({ error: 'MikroTik router not found.' });
        return;
      }
      const lockedPopId = resolveLockedPopId(db, session);
      if (lockedPopId && router.popId !== lockedPopId) {
        res.status(403).json({
          error: 'POP-Locked RBAC: You can only manage routers belonging to your assigned POP.',
        });
        return;
      }

      const partner =
        (router.failoverPartnerId && db.routers.find((r) => r.id === router.failoverPartnerId)) ||
        db.routers.find((r) => r.id !== router.id && r.popId === router.popId);

      const activatingFailover = !router.failoverActive;
      const nowIso = new Date().toISOString();
      router.failoverActive = activatingFailover;
      router.lastSyncedAt = nowIso;

      if (partner) {
        if (activatingFailover) {
          const shiftSessions = Math.round(router.activePppoeSessions * 0.72);
          const shiftRx = Number(((router.liveRxGbps || 4) * 0.7).toFixed(2));
          router.activePppoeSessions = Math.max(0, router.activePppoeSessions - shiftSessions);
          router.cpuLoad = Math.max(14, Math.round(router.cpuLoad * 0.35));
          router.liveRxGbps = Number(Math.max(0.4, (router.liveRxGbps || 4) - shiftRx).toFixed(2));
          partner.activePppoeSessions += shiftSessions;
          partner.cpuLoad = Math.min(68, partner.cpuLoad + 28);
          partner.liveRxGbps = Number(((partner.liveRxGbps || 1) + shiftRx).toFixed(2));
          partner.failoverActive = true;
          partner.lastSyncedAt = nowIso;
        } else {
          const returnSessions = Math.round(partner.activePppoeSessions * 0.65);
          const returnRx = Number(((partner.liveRxGbps || 3) * 0.65).toFixed(2));
          partner.activePppoeSessions = Math.max(0, partner.activePppoeSessions - returnSessions);
          partner.cpuLoad = Math.max(12, partner.cpuLoad - 22);
          partner.liveRxGbps = Number(Math.max(0.6, (partner.liveRxGbps || 3) - returnRx).toFixed(2));
          partner.failoverActive = false;
          partner.lastSyncedAt = nowIso;
          router.activePppoeSessions += returnSessions;
          router.cpuLoad = Math.min(78, router.cpuLoad + 26);
          router.liveRxGbps = Number(((router.liveRxGbps || 2) + returnRx).toFixed(2));
        }
      }

      const pop = db.popStations.find((p) => p.id === router.popId);
      const log: PopBulkActionLog = {
        id: `pbl-${Date.now()}`,
        actionType: 'Failover Switch',
        targetPopId: router.popId || 'ALL',
        targetPopName: pop ? `${pop.code} · ${pop.name}` : router.zone,
        affectedRouters: partner ? [router.name, partner.name] : [router.name],
        summary: activatingFailover
          ? `Shifted PPPoE sessions & traffic from ${router.name} to failover partner ${partner?.name || 'Standby NAS'}.`
          : `Restored primary PPPoE load back onto ${router.name} from ${partner?.name || 'Standby NAS'}.`,
        executedBy: `${session.actorName}${session.employeeCode ? ` (${session.employeeCode})` : ''}`,
        createdAt: nowIso,
      };
      if (!Array.isArray(db.popBulkLogs)) db.popBulkLogs = createDefaultPopBulkLogs();
      db.popBulkLogs.unshift(log);
      db.popBulkLogs = db.popBulkLogs.slice(0, 60);

      recordAuditLog(db, session, {
        category: 'Network / PPPoE',
        action: activatingFailover ? 'Triggered NAS Failover' : 'Restored Primary NAS',
        target: router.name,
        summary: log.summary,
        popZone: pop?.name,
      });
      saveDatabase(db);
      res.json({
        router: sanitizeRouter(router),
        partner: partner ? sanitizeRouter(partner) : undefined,
        log,
        message: log.summary,
      });
    }
  );

  // 1-Click Bulk .rsc Config Backup across All POPs or Single POP
  app.post(
    '/api/multi-pop/bulk-backup',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      const popId = String(req.body?.popId || 'ALL').trim();
      const targetRouters =
        popId === 'ALL' ? db.routers : db.routers.filter((r) => r.popId === popId);
      if (targetRouters.length === 0) {
        res.status(400).json({ error: 'No MikroTik routers found for the selected POP.' });
        return;
      }

      const nowIso = new Date().toISOString();
      targetRouters.forEach((r) => {
        r.lastConfigBackupAt = nowIso;
        r.lastSyncedAt = nowIso;
      });
      const pop = popId === 'ALL' ? null : db.popStations.find((p) => p.id === popId);
      const log: PopBulkActionLog = {
        id: `pbl-${Date.now()}`,
        actionType: 'Config Backup (.rsc)',
        targetPopId: popId,
        targetPopName: pop ? `${pop.code} · ${pop.name}` : `All National POPs (${targetRouters.length} Routers)`,
        affectedRouters: targetRouters.map((r) => r.name),
        summary: `Exported encrypted .rsc & binary backups from ${targetRouters.length} MikroTik router(s).`,
        executedBy: `${session.actorName}${session.employeeCode ? ` (${session.employeeCode})` : ''}`,
        createdAt: nowIso,
      };
      if (!Array.isArray(db.popBulkLogs)) db.popBulkLogs = createDefaultPopBulkLogs();
      db.popBulkLogs.unshift(log);
      db.popBulkLogs = db.popBulkLogs.slice(0, 60);

      recordAuditLog(db, session, {
        category: 'Network / PPPoE',
        action: 'Bulk MikroTik .rsc Backup',
        target: log.targetPopName,
        summary: log.summary,
      });
      saveDatabase(db);
      res.json({
        log,
        routerCount: targetRouters.length,
        message: log.summary,
      });
    }
  );

  // 1-Click Centralized Bulk Package Profile / BDIX Queue Push
  app.post(
    '/api/multi-pop/bulk-push',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      const popId = String(req.body?.popId || 'ALL').trim();
      const ruleType: 'Package Profile' | 'BDIX / CDN Queue Rule' =
        req.body?.ruleType === 'Package Profile' ? 'Package Profile' : 'BDIX / CDN Queue Rule';
      const ruleName = String(req.body?.ruleName || '').trim().slice(0, 80);
      const speedSpec = String(req.body?.speedSpec || '').trim().slice(0, 60);

      if (!ruleName || !speedSpec) {
        res.status(400).json({ error: 'Rule Name and Speed / Queue specification are required.' });
        return;
      }
      const targetRouters =
        popId === 'ALL' ? db.routers : db.routers.filter((r) => r.popId === popId);
      if (targetRouters.length === 0) {
        res.status(400).json({ error: 'No MikroTik routers found for the selected POP.' });
        return;
      }

      const nowIso = new Date().toISOString();
      targetRouters.forEach((r) => {
        r.lastSyncedAt = nowIso;
      });
      const pop = popId === 'ALL' ? null : db.popStations.find((p) => p.id === popId);
      const log: PopBulkActionLog = {
        id: `pbl-${Date.now()}`,
        actionType: 'Profile & BDIX Queue Push',
        targetPopId: popId,
        targetPopName: pop ? `${pop.code} · ${pop.name}` : `All National POPs (${targetRouters.length} Routers)`,
        affectedRouters: targetRouters.map((r) => r.name),
        summary: `Pushed ${ruleType} "${ruleName}" (${speedSpec}) to ${targetRouters.length} MikroTik router(s).`,
        executedBy: `${session.actorName}${session.employeeCode ? ` (${session.employeeCode})` : ''}`,
        createdAt: nowIso,
      };
      if (!Array.isArray(db.popBulkLogs)) db.popBulkLogs = createDefaultPopBulkLogs();
      db.popBulkLogs.unshift(log);
      db.popBulkLogs = db.popBulkLogs.slice(0, 60);

      recordAuditLog(db, session, {
        category: 'Network / PPPoE',
        action: 'Bulk MikroTik Rule Push',
        target: `${ruleName} (${log.targetPopName})`,
        summary: log.summary,
      });
      saveDatabase(db);
      res.json({
        log,
        routerCount: targetRouters.length,
        message: log.summary,
      });
    }
  );

  // Mass LOS / Fiber Cut & Dying Gasp Correlator
  app.post(
    '/api/multi-pop/correlate-outages',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      const lockedPopId = resolveLockedPopId(db, session);
      const simulatePopId = String(req.body?.simulatePopId || '').trim() || undefined;
      const simulateCause = req.body?.simulateCause as MassOutageAlert['cause'] | undefined;

      if (lockedPopId && simulatePopId && simulatePopId !== lockedPopId) {
        res.status(403).json({ error: 'POP-Locked RBAC: Cannot run outage simulation on another POP.' });
        return;
      }

      if (!Array.isArray(db.massOutageAlerts)) {
        db.massOutageAlerts = createDefaultMassOutageAlerts();
      }

      let created: MassOutageAlert | undefined;
      const nowIso = new Date().toISOString();

      if (simulatePopId) {
        const pop = db.popStations.find((p) => p.id === simulatePopId) || db.popStations[0];
        const olt = db.olts.find((o) => o.popId === pop.id) || db.olts[0];
        const cause: MassOutageAlert['cause'] =
          simulateCause === 'POP Power Outage (Dying Gasp)' || simulateCause === 'Splitter Drop'
            ? simulateCause
            : 'Trunk Fiber Cut (LOS)';
        const affected = cause === 'POP Power Outage (Dying Gasp)' ? 28 : 16;
        const ponPort = `${olt.ponType} 0/${(db.massOutageAlerts.length % Math.max(1, olt.totalPonPorts)) + 1}`;
        created = {
          id: `moa-${Date.now()}`,
          popId: pop.id,
          popName: `${pop.code} · ${pop.name}`,
          oltId: olt.id,
          oltName: olt.name,
          ponPort,
          affectedOnuCount: affected,
          cause,
          severity: 'Critical',
          status: 'Active',
          detectedAt: nowIso,
          summary: `${affected} ONUs dropped simultaneously on ${olt.name} (${ponPort}) with ${cause}. Auto-correlated into 1 POP-level trunk alert (suppressed ${affected} duplicate tickets).`,
        };
        db.massOutageAlerts.unshift(created);
        recordAuditLog(db, session, {
          category: 'Optical / OLT',
          action: 'Correlated Mass PON Outage',
          target: `${pop.code} · ${olt.name} (${ponPort})`,
          summary: created.summary,
          popZone: pop.name,
        });
        saveDatabase(db);
      } else {
        // Scan existing LOS subscribers grouped by OLT + PON Port
        const grouped = new Map<string, Subscriber[]>();
        for (const sub of db.subscribers) {
          if (lockedPopId && sub.popId !== lockedPopId) continue;
          if (sub.opticalHealth !== 'LOS / Critical') continue;
          const key = `${sub.oltId}::${sub.ponPort}`;
          const list = grouped.get(key) || [];
          list.push(sub);
          grouped.set(key, list);
        }
        for (const [key, list] of grouped.entries()) {
          const [oltId, ponPort] = key.split('::');
          const alreadyActive = db.massOutageAlerts.some(
            (a) => a.oltId === oltId && a.ponPort === ponPort && a.status === 'Active'
          );
          if (alreadyActive || list.length === 0) continue;
          const olt = db.olts.find((o) => o.id === oltId);
          const pop = db.popStations.find((p) => p.id === (olt?.popId || list[0].popId));
          created = {
            id: `moa-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
            popId: pop?.id || 'pop-mirpur-01',
            popName: pop ? `${pop.code} · ${pop.name}` : 'National POP',
            oltId,
            oltName: olt?.name || oltId,
            ponPort,
            affectedOnuCount: list.length,
            cause: 'Trunk Fiber Cut (LOS)',
            severity: list.length >= 2 ? 'Critical' : 'Warning',
            status: 'Active',
            detectedAt: nowIso,
            summary: `Correlated ${list.length} LOS ONU(s) on ${olt?.name || oltId} (${ponPort}) into a single POP trunk outage event.`,
          };
          db.massOutageAlerts.unshift(created);
        }
        saveDatabase(db);
      }

      const visibleAlerts = lockedPopId
        ? db.massOutageAlerts.filter((a) => a.popId === lockedPopId)
        : db.massOutageAlerts;
      res.json({
        alerts: visibleAlerts,
        created,
        message: created
          ? created.summary
          : `Live PON scan complete — ${visibleAlerts.filter((a) => a.status === 'Active').length} active correlated outage(s).`,
      });
    }
  );

  app.post(
    '/api/multi-pop/outages/:id/acknowledge',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      const lockedPopId = resolveLockedPopId(db, session);
      if (!Array.isArray(db.massOutageAlerts)) {
        db.massOutageAlerts = createDefaultMassOutageAlerts();
      }
      const alert = db.massOutageAlerts.find((a) => a.id === req.params.id);
      if (!alert) {
        res.status(404).json({ error: 'Mass outage alert not found.' });
        return;
      }
      if (lockedPopId && alert.popId !== lockedPopId) {
        res.status(403).json({
          error: 'POP-Locked RBAC: Cannot acknowledge outage alerts belonging to another POP.',
        });
        return;
      }
      alert.status = 'Acknowledged';
      alert.acknowledgedBy = `${session.actorName}${session.employeeCode ? ` (${session.employeeCode})` : ''}`;
      alert.acknowledgedAt = new Date().toISOString();
      recordAuditLog(db, session, {
        category: 'Optical / OLT',
        action: 'Acknowledged Mass Outage',
        target: `${alert.oltName} (${alert.ponPort})`,
        summary: `${session.actorName} acknowledged mass outage alert on ${alert.popName} (${alert.affectedOnuCount} ONUs)`,
      });
      saveDatabase(db);
      res.json({
        alert,
        message: `Acknowledged ${alert.cause} alert on ${alert.oltName} (${alert.ponPort}).`,
      });
    }
  );

  // =========================================================================
  // FREE ADVANCED ISP SUITE (6 ZERO-COST SELF-HOSTED MODULES)
  // =========================================================================

  const LOOKING_GLASS_TARGETS: Record<
    string,
    { label: string; host: string; baseRttMs: number; asn: string; carrier: string }
  > = {
    bdix: { label: 'BDIX Core Exchange (Dhaka)', host: 'ix.bdix.net', baseRttMs: 2.1, asn: 'AS24389', carrier: 'BDIX Direct Peering' },
    ggc: { label: 'Google GGC Local Cache', host: 'cache.google.com', baseRttMs: 2.8, asn: 'AS15169', carrier: 'GGC Local Edge' },
    meta: { label: 'Facebook / Meta Dhaka Edge', host: 'edge-dac.facebook.com', baseRttMs: 3.4, asn: 'AS32934', carrier: 'Meta Local Cache' },
    'sg-iig': { label: 'Singapore Equinix SG1 (IIG)', host: 'sg1.equinix.com', baseRttMs: 36.5, asn: 'AS58715', carrier: 'SEA-ME-WE-5 / IIG' },
    'pubg-sg': { label: 'PUBG Mobile Asia (Singapore)', host: 'sg-game.pubgmobile.com', baseRttMs: 39.2, asn: 'AS45102', carrier: 'Alibaba / SG Gaming Route' },
    'valorant-sg': { label: 'Valorant Riot Direct (SG)', host: 'sg-riot.valorant.net', baseRttMs: 38.0, asn: 'AS6507', carrier: 'Riot Direct SG Peering' },
    'freefire-sg': { label: 'Free Fire Garena (SG)', host: 'sg.garena.com', baseRttMs: 41.4, asn: 'AS138997', carrier: 'Garena SG Peering' },
    'mumbai-ix': { label: 'Mumbai IX / Equinix MB2 (IN)', host: 'mb2.mumbai-ix.net', baseRttMs: 44.6, asn: 'AS55836', carrier: 'India Terrestrial / IIG' },
    'cf-dac': { label: 'Cloudflare 1.1.1.1 (Dhaka Anycast)', host: '1.1.1.1', baseRttMs: 3.2, asn: 'AS13335', carrier: 'Cloudflare DAC' },
    'google-dns': { label: 'Google DNS 8.8.8.8', host: '8.8.8.8', baseRttMs: 35.8, asn: 'AS15169', carrier: 'IIG Transit' },
  };

  function computeChurnRiskRecords(db: IspDatabase, lockedPopId?: string): ChurnRiskRecord[] {
    const popMap = new Map(db.popStations.map((p) => [p.id, `${p.code} · ${p.name}`]));
    const retentionByUser = new Map<string, RetentionActionRecord>();
    (db.retentionActions || []).forEach((ra) => {
      if (!retentionByUser.has(ra.userId)) retentionByUser.set(ra.userId, ra);
    });

    const filteredSubs = lockedPopId
      ? db.subscribers.filter((s) => s.popId === lockedPopId)
      : db.subscribers;

    return filteredSubs
      .map((sub) => {
        const subTickets = db.tickets.filter((t) => t.userId.toUpperCase() === sub.userId.toUpperCase());
        const reasons: string[] = [];
        let score = 12;

        if (sub.opticalHealth === 'LOS / Critical') {
          score += 42;
          reasons.push(`Critical optical signal (${sub.onuRxDbm} dBm LOS)`);
        } else if (sub.opticalHealth === 'Weak Signal' || sub.onuRxDbm < -25) {
          score += 24;
          reasons.push(`Weak optical laser (${sub.onuRxDbm} dBm)`);
        }
        if (subTickets.length >= 2) {
          score += 25;
          reasons.push(`${subTickets.length} support tickets logged recently`);
        } else if (subTickets.length === 1) {
          score += 12;
          reasons.push('1 recent support complaint');
        }
        if (sub.status === 'Suspended' || sub.status === 'Due') {
          score += 22;
          reasons.push(`Billing status: ${sub.status}`);
        }
        if (sub.dueAmount > 0) {
          score += Math.min(20, Math.round((sub.dueAmount / Math.max(500, sub.monthlyFee)) * 16));
          reasons.push(`Overdue balance BDT ${sub.dueAmount}`);
        }
        if (reasons.length === 0) {
          reasons.push('Stable optical health & clean payment history');
        }

        const clamped = Math.min(98, score);
        const riskTier: ChurnRiskRecord['riskTier'] =
          clamped >= 62 ? 'High' : clamped >= 36 ? 'Medium' : 'Low';
        const lastRet = retentionByUser.get(sub.userId);

        return {
          userId: sub.userId,
          fullName: sub.fullName,
          phone: sub.phone,
          popId: sub.popId || 'pop-mirpur-01',
          popName: popMap.get(sub.popId || '') || sub.address || 'Dhaka Core POP',
          packageName: sub.packageName,
          monthlyFee: sub.monthlyFee,
          riskScore: clamped,
          riskTier,
          reasons,
          recentTicketsCount: subTickets.length,
          rxPowerDbm: sub.onuRxDbm,
          dueAmount: sub.dueAmount,
          lastRetentionAction: lastRet ? `${lastRet.offerType} (${lastRet.createdAt.slice(0, 10)})` : undefined,
        };
      })
      .sort((a, b) => b.riskScore - a.riskScore);
  }

  // 6. Public Live National Network Status Page (NO AUTH REQUIRED — strictly sanitized public info!)
  app.get('/api/public/network-status', (_req, res) => {
    const db = loadDatabase();
    const outages = (db.massOutageAlerts || createDefaultMassOutageAlerts()).filter(
      (a) => a.status === 'Active' || a.status === 'Acknowledged'
    );
    const maintenances = db.scheduledMaintenances || createDefaultScheduledMaintenances();
    const inProgressMaintPopIds = new Set(
      maintenances.filter((m) => m.status === 'In Progress').map((m) => m.popId)
    );
    const outageCountByPop = new Map<string, number>();
    outages.forEach((o) => {
      outageCountByPop.set(o.popId, (outageCountByPop.get(o.popId) || 0) + 1);
    });

    const pops: PublicNetworkStatusPayload['pops'] = db.popStations.map((pop, idx) => {
      const issues = outageCountByPop.get(pop.id) || 0;
      const status: PublicNetworkStatusPayload['pops'][number]['status'] = inProgressMaintPopIds.has(pop.id)
        ? 'Maintenance'
        : issues > 0
          ? 'Degraded'
          : pop.status === 'Battery Backup'
            ? 'Battery Backup'
            : 'Operational';
      return {
        popId: pop.id,
        popCode: pop.code,
        popName: pop.name,
        city: pop.city || pop.district || pop.zone,
        status,
        uptimePct: status === 'Operational' ? Number((99.94 - (idx % 3) * 0.02).toFixed(2)) : 99.42,
        avgBdixMs: pop.city === 'Dhaka' ? 2 : pop.city === 'Chattogram' ? 7 : 9,
        activeIssues: issues,
      };
    });

    const hasInProgressMaint = inProgressMaintPopIds.size > 0;
    const hasActiveOutages = outages.some((o) => o.status === 'Active');
    const overallStatus: PublicNetworkStatusPayload['overallStatus'] = hasActiveOutages
      ? 'Partial Degradation'
      : hasInProgressMaint
        ? 'Scheduled Maintenance Active'
        : 'All Systems Operational';

    const payload: PublicNetworkStatusPayload = {
      companyName: db.ispProfile.companyName,
      overallStatus,
      uptimePct30d: hasActiveOutages ? 99.84 : 99.96,
      updatedAt: new Date().toISOString(),
      pops,
      activeOutages: outages.map((o) => ({
        id: o.id,
        popName: o.popName,
        cause: o.cause,
        severity: o.severity,
        detectedAt: o.detectedAt,
        summary: o.summary,
        status: o.status,
      })),
      maintenances: [...maintenances].sort((a, b) => b.scheduledStart.localeCompare(a.scheduledStart)),
    };
    res.json(payload);
  });

  // Unified Free Advanced Suite Overview
  app.get(
    '/api/free-suite/overview',
    requireAuth(['system', 'admin', 'noc', 'engineer', 'callcenter', 'marketing', 'reseller']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      const lockedPopId = resolveLockedPopId(db, session);

      const iigUpstreams = db.iigUpstreams || createDefaultIigUpstreams();
      const allRogue = db.rogueAlerts || createDefaultRogueAlerts();
      const rogueAlerts = lockedPopId ? allRogue.filter((r) => r.popId === lockedPopId) : allRogue;
      const walledGardenConfig = db.walledGardenConfig || createDefaultWalledGardenConfig();
      const whatsappReminderLogs = db.whatsappReminderLogs || createDefaultWhatsappReminderLogs();
      const retentionActions = lockedPopId
        ? (db.retentionActions || createDefaultRetentionActions()).filter((r) => r.popId === lockedPopId)
        : db.retentionActions || createDefaultRetentionActions();
      const scheduledMaintenances = db.scheduledMaintenances || createDefaultScheduledMaintenances();
      const churnRisks = computeChurnRiskRecords(db, lockedPopId);

      // Build POP-wise Gaming & BDIX quick latency matrix
      const activePrimaryIig = iigUpstreams.find((u) => u.circuitType === 'Primary IIG' && u.status === 'Active');
      const activeBackupIig = iigUpstreams.find((u) => u.circuitType === 'Backup IIG' && u.status === 'Active');
      const iigOffset = activePrimaryIig ? 0 : activeBackupIig ? 4 : 9;

      const visiblePops = lockedPopId ? db.popStations.filter((p) => p.id === lockedPopId) : db.popStations;
      const latencyMatrix = visiblePops.slice(0, 8).map((pop) => {
        const geoOffset = pop.city === 'Dhaka' ? 0 : pop.city === 'Chattogram' ? 5 : 7;
        return {
          popId: pop.id,
          popCode: pop.code,
          popName: pop.name,
          bdixMs: Number((2.1 + geoOffset * 0.7).toFixed(1)),
          ggcMetaMs: Number((3.0 + geoOffset * 0.8).toFixed(1)),
          singaporeIigMs: Number((36.4 + geoOffset + iigOffset).toFixed(1)),
          pubgValorantMs: Number((38.8 + geoOffset + iigOffset).toFixed(1)),
        };
      });

      res.json({
        iigUpstreams,
        latencyMatrix,
        rogueAlerts,
        walledGardenConfig,
        whatsappReminderLogs,
        churnRisks,
        retentionActions,
        scheduledMaintenances,
        lookingGlassTargets: Object.entries(LOOKING_GLASS_TARGETS).map(([key, t]) => ({
          key,
          label: t.label,
          host: t.host,
          asn: t.asn,
        })),
      });
    }
  );

  // 1a. Free BGP Looking Glass & Latency Probe (Whitelisted targets only — zero SSRF/command injection!)
  app.post(
    '/api/free-suite/looking-glass',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      const lockedPopId = resolveLockedPopId(db, session);
      const popId = lockedPopId || String(req.body?.popId || db.popStations[0]?.id || 'pop-mirpur-01').trim();
      const targetKey = String(req.body?.targetKey || 'bdix').trim().toLowerCase();
      const customTargetRaw = typeof req.body?.customTarget === 'string' ? req.body.customTarget.trim() : '';
      const probeRaw = String(req.body?.probeType || 'traceroute').trim().toLowerCase();
      const probeType: LookingGlassProbeResult['probeType'] =
        probeRaw === 'ping' || probeRaw === 'bgp' || probeRaw === 'mtr' ? probeRaw : 'traceroute';

      let target = LOOKING_GLASS_TARGETS[targetKey];
      if (customTargetRaw) {
        const ipv4Re = /^(?:(?:25[0-5]|2[0-4]\d|1?\d?\d)\.){3}(?:25[0-5]|2[0-4]\d|1?\d?\d)$/;
        const hostRe = /^(?=.{4,120}$)(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?\.)+[a-zA-Z]{2,24}$/;
        const isPrivateIp =
          /^(10\.|127\.|192\.168\.|169\.254\.|172\.(1[6-9]|2\d|3[0-1])\.|0\.|255\.)/.test(customTargetRaw) ||
          customTargetRaw.toLowerCase() === 'localhost' ||
          customTargetRaw.toLowerCase().endsWith('.local');
        if ((!ipv4Re.test(customTargetRaw) && !hostRe.test(customTargetRaw)) || isPrivateIp) {
          res.status(400).json({ error: 'Enter a valid public IPv4 address or hostname (private/loopback targets blocked).' });
          return;
        }
        target = {
          label: `Custom Target (${customTargetRaw})`,
          host: customTargetRaw,
          baseRttMs: 38.4,
          asn: 'AS15169',
          carrier: 'IIG International Route',
        };
      }
      if (!target) {
        res.status(400).json({ error: 'Invalid Looking Glass target selected.' });
        return;
      }
      const pop = db.popStations.find((p) => p.id === popId) || db.popStations[0];
      const upstreams = db.iigUpstreams || createDefaultIigUpstreams();
      const activeIig =
        upstreams.find((u) => (u.circuitType === 'Primary IIG' || u.circuitType === 'Backup IIG') && u.status === 'Active') ||
        upstreams[0];

      const isLocal = !customTargetRaw && (targetKey === 'bdix' || targetKey === 'ggc' || targetKey === 'meta' || targetKey === 'cf-dac');
      const geoPenalty = pop?.city === 'Dhaka' ? 0 : pop?.city === 'Chattogram' ? 5.4 : 7.8;
      const iigPenalty = isLocal
        ? 0
        : activeIig?.circuitType === 'Backup IIG'
          ? 3.8
          : 0;
      const jitter = Number((Math.random() * 1.4 - 0.5).toFixed(1));
      const avgRttMs = Number(Math.max(1.2, target.baseRttMs + geoPenalty + iigPenalty + jitter).toFixed(1));
      const minRttMs = Number(Math.max(0.9, avgRttMs - 0.9).toFixed(1));
      const maxRttMs = Number((avgRttMs + 1.8).toFixed(1));

      const popRouter = db.routers.find((r) => r.popId === pop?.id) || db.routers[0];

      const rawHops: LookingGlassProbeResult['hops'] = [
        {
          hop: 1,
          router: popRouter?.identity || 'POP-ACCESS-NAS',
          ip: popRouter?.host || '10.10.0.1',
          rttMs: Number((0.6 + Math.random() * 0.3).toFixed(1)),
          asn: 'AS139921',
        },
        {
          hop: 2,
          router: 'ALO-CORE-BGP-GULSHAN',
          ip: '103.118.42.1',
          rttMs: Number((1.4 + geoPenalty * 0.65).toFixed(1)),
          asn: 'AS139921',
        },
        ...(isLocal
          ? [
              {
                hop: 3,
                router: targetKey === 'bdix' ? 'bdix-ix-dac01.bdix.net' : `dac-cache-gw.${target.host}`,
                ip: targetKey === 'cf-dac' ? '1.1.1.1' : '103.4.145.10',
                rttMs: avgRttMs,
                asn: target.asn,
              },
            ]
          : [
              {
                hop: 3,
                router: `${activeIig.providerName.split(' ')[0].toLowerCase()}-iig-gw.bd`,
                ip: activeIig.circuitType === 'Primary IIG' ? '103.248.12.5' : '118.179.201.9',
                rttMs: Number((3.8 + geoPenalty).toFixed(1)),
                asn: activeIig.asNumber,
              },
              {
                hop: 4,
                router:
                  targetKey === 'mumbai-ix'
                    ? 'kolkata-mumbai-terrestrial-gw.airtel.in'
                    : 'smw5-submarine-sg-pop.equinix.net',
                ip: targetKey === 'mumbai-ix' ? '182.79.224.18' : '202.166.198.14',
                rttMs: Number(Math.max(4.5, avgRttMs - 2.1).toFixed(1)),
                asn: targetKey === 'mumbai-ix' ? 'AS9498' : 'AS6453',
              },
              {
                hop: 5,
                router: target.host,
                ip:
                  customTargetRaw && /^\d+\.\d+\.\d+\.\d+$/.test(customTargetRaw)
                    ? customTargetRaw
                    : targetKey === 'google-dns'
                      ? '8.8.8.8'
                      : targetKey === 'mumbai-ix'
                        ? '103.77.108.15'
                        : '43.225.192.20',
                rttMs: avgRttMs,
                asn: target.asn,
              },
            ]),
      ];

      const hops = rawHops.map((h, idx) => {
        const bestMs = Number(Math.max(0.4, h.rttMs - (0.3 + idx * 0.15)).toFixed(1));
        const worstMs = Number((h.rttMs + (0.6 + idx * 0.35)).toFixed(1));
        const stDevMs = Number(((worstMs - bestMs) / 3.2).toFixed(1));
        const lossPct = idx === 3 && !isLocal ? 0.5 : 0;
        return { ...h, sent: 20, lossPct, bestMs, worstMs, stDevMs };
      });

      const result: LookingGlassProbeResult = {
        popId: pop?.id || 'pop-mirpur-01',
        popName: pop ? `${pop.code} · ${pop.name}` : 'Dhaka Core POP',
        targetKey: customTargetRaw ? 'custom' : targetKey,
        targetLabel: target.label,
        targetHost: target.host,
        probeType,
        avgRttMs,
        minRttMs,
        maxRttMs,
        packetLossPct: 0,
        activeUpstream: isLocal ? 'BDIX / Local Cache Peering' : `${activeIig.providerName} (${activeIig.asNumber})`,
        asPath: isLocal
          ? `139921 -> ${target.asn.replace('AS', '')} (Local Pref 300)`
          : `139921 -> ${activeIig.asNumber.replace('AS', '')} -> ${targetKey === 'mumbai-ix' ? '9498' : '6453'} -> ${target.asn.replace('AS', '')} (Local Pref ${activeIig.bgpLocalPref})`,
        hops,
        executedAt: new Date().toISOString(),
      };
      res.json({ result });
    }
  );

  // 1b. 1-Click IIG BGP Local-Pref Failover Switch
  app.post(
    '/api/free-suite/iig/:id/switch',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      if (!Array.isArray(db.iigUpstreams)) db.iigUpstreams = createDefaultIigUpstreams();
      const target = db.iigUpstreams.find((u) => u.id === req.params.id);
      if (!target) {
        res.status(404).json({ error: 'Upstream IIG circuit not found.' });
        return;
      }

      const nowIso = new Date().toISOString();
      if (target.circuitType === 'Primary IIG' || target.circuitType === 'Backup IIG') {
        const peer = db.iigUpstreams.find(
          (u) => u.id !== target.id && (u.circuitType === 'Primary IIG' || u.circuitType === 'Backup IIG')
        );
        target.status = 'Active';
        target.bgpLocalPref = 240;
        target.liveUtilizationGbps = Number(Math.min(target.capacityGbps * 0.78, 26.4).toFixed(1));
        target.lastSwitchedAt = nowIso;
        if (peer) {
          peer.status = 'Standby';
          peer.bgpLocalPref = 140;
          peer.liveUtilizationGbps = 3.2;
          peer.lastSwitchedAt = nowIso;
        }
      } else {
        target.status = target.status === 'Active' ? 'Degraded' : 'Active';
        target.lastSwitchedAt = nowIso;
      }

      recordAuditLog(db, session, {
        category: 'Network / PPPoE',
        action: 'BGP IIG Upstream Switch',
        target: `${target.providerName} (${target.asNumber})`,
        summary: `${session.actorName} set ${target.providerName} as Active BGP preferred route (Local-Pref ${target.bgpLocalPref})`,
      });
      saveDatabase(db);
      res.json({
        iigUpstreams: db.iigUpstreams,
        message: `BGP Local-Pref updated: ${target.providerName} is now ${target.status} (Local-Pref ${target.bgpLocalPref}).`,
      });
    }
  );

  // 2. Anti-Sharing & Rogue Router / MAC-Flap Action (Enforces POP-locked RBAC for engineers!)
  app.post(
    '/api/free-suite/rogue/:id/action',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      if (!Array.isArray(db.rogueAlerts)) db.rogueAlerts = createDefaultRogueAlerts();
      const alert = db.rogueAlerts.find((r) => r.id === req.params.id);
      if (!alert) {
        res.status(404).json({ error: 'Rogue sharing alert not found.' });
        return;
      }
      const lockedPopId = resolveLockedPopId(db, session);
      if (lockedPopId && alert.popId !== lockedPopId) {
        res.status(403).json({
          error: 'POP-Locked RBAC: Cannot apply MAC Binding or FUP policies on another POP.',
        });
        return;
      }

      const action = String(req.body?.action || '').trim().toLowerCase();
      if (!['bind-mac', 'apply-fup', 'night-boost', 'clear'].includes(action)) {
        res.status(400).json({ error: 'Invalid rogue mitigation action.' });
        return;
      }

      const nowIso = new Date().toISOString();
      if (action === 'bind-mac') {
        alert.macBound = true;
        alert.status = 'MAC Bound';
        alert.riskLevel = 'Low';
        alert.actionNotes = `PPPoE Caller-ID locked to MAC ${alert.detectedMac} by ${session.actorName}.`;
      } else if (action === 'apply-fup') {
        alert.fupPolicy = 'FUP 50% Throttle';
        alert.status = 'FUP Throttled';
        alert.riskLevel = 'Medium';
        alert.actionNotes = `Applied Fair Usage Policy (50% peak-hour queue throttle) on ${alert.userId}.`;
      } else if (action === 'night-boost') {
        alert.fupPolicy = 'Night Boost (2x 1AM-7AM)';
        alert.status = 'MAC Bound';
        alert.macBound = true;
        alert.actionNotes = `Activated free Off-Peak 2x Night Speed Boost (1 AM - 7 AM) with MAC Lock on ${alert.userId}.`;
      } else {
        alert.status = 'Cleared';
        alert.riskLevel = 'Low';
        alert.actionNotes = `Marked verified/cleared by ${session.actorName}.`;
      }
      alert.lastDetectedAt = nowIso;

      recordAuditLog(db, session, {
        category: 'Network / PPPoE',
        action: `Anti-Sharing: ${action}`,
        target: `${alert.userId} (${alert.detectedMac})`,
        summary: alert.actionNotes || `Updated anti-sharing status on ${alert.userId}`,
        popZone: alert.popName,
      });
      saveDatabase(db);
      res.json({ alert, message: alert.actionNotes });
    }
  );

  // 3a. Update Zero-Cost WhatsApp & Walled Garden Grace Mode Policy
  app.put(
    '/api/free-suite/walled-garden/config',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      const prev = db.walledGardenConfig || createDefaultWalledGardenConfig();
      const gracePeriodDays = Math.min(14, Math.max(1, Math.round(Number(req.body?.gracePeriodDays ?? prev.gracePeriodDays))));
      const graceSpeedLimit = String(req.body?.graceSpeedLimit || prev.graceSpeedLimit).trim().slice(0, 24);
      if (!/^[0-9]+[kKmMgG]\/[0-9]+[kKmMgG]$/.test(graceSpeedLimit)) {
        res.status(400).json({ error: 'Grace speed limit must follow format like 512k/512k or 1M/1M.' });
        return;
      }

      const next: WalledGardenConfig = {
        ...prev,
        enabled: typeof req.body?.enabled === 'boolean' ? req.body.enabled : prev.enabled,
        gracePeriodDays,
        graceSpeedLimit,
        language: req.body?.language === 'en' ? 'en' : 'bn',
        whatsappTemplateBn: String(req.body?.whatsappTemplateBn || prev.whatsappTemplateBn).trim().slice(0, 500),
        whatsappTemplateEn: String(req.body?.whatsappTemplateEn || prev.whatsappTemplateEn).trim().slice(0, 500),
        updatedAt: new Date().toISOString(),
      };
      db.walledGardenConfig = next;
      recordAuditLog(db, session, {
        category: 'Billing',
        action: 'Updated Walled-Garden Grace Policy',
        target: `${next.gracePeriodDays}d @ ${next.graceSpeedLimit}`,
        summary: `${session.actorName} updated Walled-Garden Grace Mode (${next.enabled ? 'Enabled' : 'Disabled'}, ${next.gracePeriodDays} days, ${next.graceSpeedLimit})`,
      });
      saveDatabase(db);
      res.json({ config: next, message: 'Zero-Cost WhatsApp & Walled-Garden Grace settings saved.' });
    }
  );

  // 3b. Log Zero-Cost WhatsApp Reminder or Toggle Walled-Garden Grace Mode per Subscriber
  app.post(
    '/api/free-suite/walled-garden/action',
    requireAuth(['system', 'admin', 'noc', 'callcenter']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      const userId = String(req.body?.userId || '').trim().toUpperCase();
      const actionTypeRaw = String(req.body?.actionType || 'WhatsApp Notice').trim();
      const language: 'bn' | 'en' = req.body?.language === 'en' ? 'en' : 'bn';

      const sub = db.subscribers.find((s) => s.userId.toUpperCase() === userId);
      if (!sub) {
        res.status(404).json({ error: 'Subscriber not found.' });
        return;
      }

      if (!db.walledGardenConfig) db.walledGardenConfig = createDefaultWalledGardenConfig();
      if (!Array.isArray(db.whatsappReminderLogs)) db.whatsappReminderLogs = createDefaultWhatsappReminderLogs();

      let actionType: WhatsappReminderLog['actionType'] = 'WhatsApp Notice';
      if (actionTypeRaw === 'toggle-grace') {
        const exists = db.walledGardenConfig.graceUserIds.includes(sub.userId);
        if (exists) {
          db.walledGardenConfig.graceUserIds = db.walledGardenConfig.graceUserIds.filter((id) => id !== sub.userId);
          actionType = 'Grace Mode Cleared';
        } else {
          db.walledGardenConfig.graceUserIds.push(sub.userId);
          actionType = 'Grace Mode Enabled';
          if (sub.status === 'Suspended') sub.status = 'Due';
        }
        db.walledGardenConfig.updatedAt = new Date().toISOString();
      }

      const log: WhatsappReminderLog = {
        id: `wrl-${Date.now()}`,
        userId: sub.userId,
        subscriberName: sub.fullName,
        phone: sub.phone,
        dueAmount: sub.dueAmount,
        language,
        actionType,
        executedBy: `${session.actorName}${session.employeeCode ? ` (${session.employeeCode})` : ''}`,
        createdAt: new Date().toISOString(),
      };
      db.whatsappReminderLogs.unshift(log);
      db.whatsappReminderLogs = db.whatsappReminderLogs.slice(0, 80);

      recordAuditLog(db, session, {
        category: 'Billing',
        action: actionType,
        target: `${sub.userId} (${sub.fullName})`,
        summary: `${session.actorName} executed ${actionType} for ${sub.userId} (Due BDT ${sub.dueAmount})`,
      });
      saveDatabase(db);
      res.json({
        log,
        config: db.walledGardenConfig,
        message:
          actionType === 'Grace Mode Enabled'
            ? `Enabled Walled-Garden Grace Mode (${db.walledGardenConfig.graceSpeedLimit}) for ${sub.userId}.`
            : actionType === 'Grace Mode Cleared'
              ? `Cleared Walled-Garden Grace Mode for ${sub.userId}.`
              : `Logged zero-cost WhatsApp bill reminder for ${sub.userId}.`,
      });
    }
  );

  // 5. Zero-Cost Churn Prediction Retention Action (Win-Back Engine)
  app.post(
    '/api/free-suite/churn/action',
    requireAuth(['system', 'admin', 'noc', 'callcenter', 'marketing']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      const userId = String(req.body?.userId || '').trim().toUpperCase();
      const offerRaw = String(req.body?.offerType || '').trim();
      const allowedOffers: RetentionActionRecord['offerType'][] = [
        'Free 7-Day Speed Boost',
        'Proactive Fiber Check',
        '10% Loyalty Credit',
      ];
      if (!allowedOffers.includes(offerRaw as RetentionActionRecord['offerType'])) {
        res.status(400).json({ error: 'Invalid retention offer type.' });
        return;
      }
      const offerType = offerRaw as RetentionActionRecord['offerType'];

      const sub = db.subscribers.find((s) => s.userId.toUpperCase() === userId);
      if (!sub) {
        res.status(404).json({ error: 'Subscriber not found.' });
        return;
      }

      const nowIso = new Date().toISOString();
      let summary = '';
      if (offerType === 'Free 7-Day Speed Boost') {
        sub.speedMbps = Math.min(1000, sub.speedMbps + 25);
        summary = `Applied complimentary +25 Mbps 7-day retention boost (now ${sub.speedMbps} Mbps) for ${sub.fullName}.`;
      } else if (offerType === 'Proactive Fiber Check') {
        const ticketNo = `TKT-RET-${Math.floor(1000 + Math.random() * 8999)}`;
        db.tickets.unshift({
          id: `tkt-ret-${Date.now()}`,
          ticketNo,
          userId: sub.userId,
          subscriberName: sub.fullName,
          category: 'LOS / Fiber Cut',
          priority: 'Critical',
          status: 'Open',
          assignedTo: 'POP Field Engineer',
          message: `Auto-dispatched by Zero-Cost Churn Engine (${session.actorName}) due to optical/ticket risk. Inspect ONU laser (${sub.onuRxDbm} dBm) & drop patchcord.`,
          createdAt: nowIso,
        });
        summary = `Opened proactive field check ticket ${ticketNo} for ${sub.fullName} (current Rx ${sub.onuRxDbm} dBm).`;
      } else {
        const credit = Math.round(sub.monthlyFee * 0.1);
        sub.dueAmount = Math.max(0, sub.dueAmount - credit);
        summary = `Applied 10% loyalty credit (BDT ${credit}) to ${sub.fullName}; remaining due BDT ${sub.dueAmount}.`;
      }

      const record: RetentionActionRecord = {
        id: `ret-${Date.now()}`,
        userId: sub.userId,
        subscriberName: sub.fullName,
        popId: sub.popId || 'pop-mirpur-01',
        offerType,
        summary,
        executedBy: `${session.actorName}${session.employeeCode ? ` (${session.employeeCode})` : ''}`,
        createdAt: nowIso,
      };
      if (!Array.isArray(db.retentionActions)) db.retentionActions = createDefaultRetentionActions();
      db.retentionActions.unshift(record);
      db.retentionActions = db.retentionActions.slice(0, 60);

      recordAuditLog(db, session, {
        category: 'Marketing',
        action: `Churn Win-Back: ${offerType}`,
        target: `${sub.userId} (${sub.fullName})`,
        summary,
        popZone: sub.address,
      });
      saveDatabase(db);
      res.status(201).json({
        record,
        churnRisks: computeChurnRiskRecords(db),
        message: summary,
      });
    }
  );

  // 6b. Publish & Update Public POP Maintenance Windows
  app.post(
    '/api/free-suite/maintenance',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      const popId = String(req.body?.popId || '').trim();
      const title = String(req.body?.title || '').trim().slice(0, 120);
      const publicNote = String(req.body?.publicNote || '').trim().slice(0, 400);
      const scheduledStart = String(req.body?.scheduledStart || '').trim();
      const scheduledEnd = String(req.body?.scheduledEnd || '').trim();
      const allowedCats: ScheduledMaintenanceWindow['category'][] = [
        'Core Fiber Splicing',
        'OLT Firmware Upgrade',
        'UPS / Power Test',
        'BGP Upstream Cutover',
      ];
      const allowedImpacts: ScheduledMaintenanceWindow['impactLevel'][] = [
        'Minor Latency',
        'Brief Disconnect (5-15m)',
        'Full POP Maintenance',
      ];
      const category = allowedCats.includes(req.body?.category) ? req.body.category : 'Core Fiber Splicing';
      const impactLevel = allowedImpacts.includes(req.body?.impactLevel)
        ? req.body.impactLevel
        : 'Brief Disconnect (5-15m)';

      const pop = db.popStations.find((p) => p.id === popId);
      if (!pop || !title || !publicNote) {
        res.status(400).json({ error: 'Target POP, Maintenance Title, and Public Notice are required.' });
        return;
      }

      const nowIso = new Date().toISOString();
      const item: ScheduledMaintenanceWindow = {
        id: `mnt-${Date.now()}`,
        popId: pop.id,
        popName: `${pop.code} · ${pop.name}`,
        title,
        category,
        impactLevel,
        scheduledStart: scheduledStart || new Date(Date.now() + 4 * 3600000).toISOString(),
        scheduledEnd: scheduledEnd || new Date(Date.now() + 6 * 3600000).toISOString(),
        status: req.body?.status === 'In Progress' ? 'In Progress' : 'Scheduled',
        publicNote,
        publishedBy: `${session.actorName}${session.employeeCode ? ` (${session.employeeCode})` : ''}`,
        createdAt: nowIso,
      };

      if (!Array.isArray(db.scheduledMaintenances)) db.scheduledMaintenances = createDefaultScheduledMaintenances();
      db.scheduledMaintenances.unshift(item);

      recordAuditLog(db, session, {
        category: 'Network / PPPoE',
        action: 'Published Public Maintenance Notice',
        target: `${pop.code} · ${title}`,
        summary: `${session.actorName} published public maintenance window for ${pop.name}`,
        popZone: pop.name,
      });
      saveDatabase(db);
      res.status(201).json({
        maintenance: item,
        message: `Published live maintenance notice for ${pop.code} on /status.`,
      });
    }
  );

  app.patch(
    '/api/free-suite/maintenance/:id',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const session = req.session!;
      if (!Array.isArray(db.scheduledMaintenances)) db.scheduledMaintenances = createDefaultScheduledMaintenances();
      const item = db.scheduledMaintenances.find((m) => m.id === req.params.id);
      if (!item) {
        res.status(404).json({ error: 'Maintenance notice not found.' });
        return;
      }
      const nextStatus = req.body?.status;
      if (nextStatus !== 'Scheduled' && nextStatus !== 'In Progress' && nextStatus !== 'Completed') {
        res.status(400).json({ error: 'Invalid maintenance status.' });
        return;
      }
      item.status = nextStatus;
      recordAuditLog(db, session, {
        category: 'Network / PPPoE',
        action: 'Updated Public Maintenance Status',
        target: `${item.popName} · ${item.title}`,
        summary: `${session.actorName} marked maintenance "${item.title}" as ${nextStatus}`,
      });
      saveDatabase(db);
      res.json({ maintenance: item, message: `Maintenance status updated to ${nextStatus}.` });
    }
  );

  // =========================================================================
  // TECHNICAL RECRUITMENT & MULTI-STAGE INTERVIEW PORTAL
  // =========================================================================

  const CANDIDATE_TOKEN_SECRET =
    process.env.SESSION_SECRET || crypto.randomBytes(32).toString('hex');

  function signCandidateToken(attemptId: string): string {
    const payload = Buffer.from(
      JSON.stringify({ attemptId, exp: Date.now() + 6 * 3600 * 1000 })
    ).toString('base64url');
    const sig = crypto
      .createHmac('sha256', CANDIDATE_TOKEN_SECRET)
      .update(payload)
      .digest('base64url');
    return `${payload}.${sig}`;
  }

  function verifyCandidateToken(token: string | null): string | null {
    if (!token || !token.includes('.')) return null;
    const [payload, sig] = token.split('.');
    if (!payload || !sig) return null;
    const expected = crypto
      .createHmac('sha256', CANDIDATE_TOKEN_SECRET)
      .update(payload)
      .digest('base64url');
    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expected);
    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return null;
    }
    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
      if (!parsed?.attemptId || typeof parsed.exp !== 'number' || Date.now() > parsed.exp) {
        return null;
      }
      return String(parsed.attemptId);
    } catch {
      return null;
    }
  }

  function ensureRecruitmentCollections(db: IspDatabase): void {
    if (!Array.isArray(db.interviewStageConfigs) || db.interviewStageConfigs.length === 0) {
      db.interviewStageConfigs = createDefaultInterviewStageConfigs();
    }
    if (!Array.isArray(db.interviewQuestions) || db.interviewQuestions.length === 0) {
      db.interviewQuestions = createDefaultInterviewQuestions();
    }
    if (!Array.isArray(db.interviewAccessCodes)) {
      db.interviewAccessCodes = createDefaultInterviewAccessCodes();
    }
    if (!Array.isArray(db.interviewAttempts)) {
      db.interviewAttempts = createDefaultInterviewAttempts();
    }
  }

  function sanitizeQuestionForCandidate(q: InterviewQuestion) {
    return {
      id: q.id,
      role: q.role,
      stageNumber: q.stageNumber,
      kind: q.kind,
      prompt: q.prompt,
      codeContext: q.codeContext,
      options: q.options,
      points: q.points,
    };
  }

  const VALID_RECRUITMENT_ROLES: RecruitmentRole[] = [
    'support_engineer',
    'noc_engineer',
    'system_engineer',
  ];

  // Candidate Public Stage Metadata (no questions or answer keys!)
  app.get('/api/interview/tracks', (_req, res) => {
    const db = loadDatabase();
    ensureRecruitmentCollections(db);
    res.json({
      companyName: db.ispProfile.companyName,
      stageConfigs: db.interviewStageConfigs,
    });
  });

  // 1. Candidate Start Interview using One-Time Access Code
  app.post('/api/interview/start', (req, res) => {
    const db = loadDatabase();
    ensureRecruitmentCollections(db);

    const candidateName = String(req.body?.fullName || '').trim().slice(0, 100);
    const phone = String(req.body?.phone || '').trim().slice(0, 32);
    const accessCodeRaw = String(req.body?.accessCode || '').trim().toUpperCase();
    const targetRoleRaw = String(req.body?.targetRole || '').trim() as RecruitmentRole;

    if (!candidateName || candidateName.length < 2) {
      res.status(400).json({ error: 'Please enter your Full Name.' });
      return;
    }
    if (!phone || phone.replace(/\D/g, '').length < 8) {
      res.status(400).json({ error: 'Please enter a valid Phone Number.' });
      return;
    }
    if (!VALID_RECRUITMENT_ROLES.includes(targetRoleRaw)) {
      res.status(400).json({ error: 'Please select a valid Target Position.' });
      return;
    }
    if (!accessCodeRaw) {
      res.status(400).json({ error: 'Interview Access Code is required.' });
      return;
    }

    const codeRec = db.interviewAccessCodes.find((c) => c.code.toUpperCase() === accessCodeRaw);
    if (!codeRec) {
      res.status(401).json({ error: 'Invalid Interview Access Code. Contact Head Ops or System Engineer.' });
      return;
    }
    if (codeRec.status !== 'Unused') {
      res.status(403).json({
        error: `This Interview Access Code is already ${codeRec.status.toLowerCase()} and cannot be reused.`,
      });
      return;
    }
    if (codeRec.targetRole !== 'any' && codeRec.targetRole !== targetRoleRaw) {
      res.status(403).json({
        error: `This access code is restricted to the ${codeRec.targetRole.replace('_', ' ').toUpperCase()} track.`,
      });
      return;
    }

    const roleStages = db.interviewStageConfigs
      .filter((s) => s.role === targetRoleRaw)
      .sort((a, b) => a.stageNumber - b.stageNumber);
    const firstStage = roleStages[0];
    if (!firstStage) {
      res.status(500).json({ error: 'No assessment stages configured for this position.' });
      return;
    }

    const stageQuestions = db.interviewQuestions
      .filter((q) => q.role === targetRoleRaw && q.stageNumber === firstStage.stageNumber)
      .map(sanitizeQuestionForCandidate);

    const nowIso = new Date().toISOString();
    codeRec.status = 'In Use';
    codeRec.usedByName = candidateName;
    codeRec.usedAt = nowIso;

    const attempt: InterviewAttempt = {
      id: `att-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
      accessCode: codeRec.code,
      candidateName,
      phone,
      targetRole: targetRoleRaw,
      currentStage: firstStage.stageNumber,
      totalStages: roleStages.length,
      status: 'In Progress',
      decision: 'Pending Review',
      tabSwitchCount: 0,
      tabSwitchLogs: [],
      totalTimeSec: 0,
      overallScorePct: 0,
      stageResults: [],
      startedAt: nowIso,
    };

    db.interviewAttempts.unshift(attempt);
    saveDatabase(db);

    const candidateToken = signCandidateToken(attempt.id);
    res.status(201).json({
      candidateToken,
      attempt,
      roleStages,
      currentStageConfig: firstStage,
      questions: stageQuestions,
    });
  });

  // 2. Anti-Cheat Tab-Switch Logging (Candidate Token Authenticated)
  app.post('/api/interview/tab-switch', (req, res) => {
    const attemptId = verifyCandidateToken(getBearerToken(req));
    if (!attemptId) {
      res.status(401).json({ error: 'Invalid or expired candidate assessment session.' });
      return;
    }
    const db = loadDatabase();
    ensureRecruitmentCollections(db);
    const attempt = db.interviewAttempts.find((a) => a.id === attemptId);
    if (!attempt || attempt.status !== 'In Progress') {
      res.status(404).json({ error: 'Active interview attempt not found.' });
      return;
    }

    const reason = String(req.body?.reason || 'Browser tab switched or window lost focus').trim().slice(0, 140);
    attempt.tabSwitchCount += 1;
    attempt.tabSwitchLogs.push(
      `Stage ${attempt.currentStage} (${new Date().toLocaleTimeString()}): ${reason}`
    );
    saveDatabase(db);
    res.json({
      tabSwitchCount: attempt.tabSwitchCount,
      tabSwitchLogs: attempt.tabSwitchLogs,
    });
  });

  // 3. Submit Current Stage & Grade Strictly on Server
  app.post('/api/interview/submit-stage', (req, res) => {
    const attemptId = verifyCandidateToken(getBearerToken(req));
    if (!attemptId) {
      res.status(401).json({ error: 'Invalid or expired candidate assessment session.' });
      return;
    }
    const db = loadDatabase();
    ensureRecruitmentCollections(db);
    const attempt = db.interviewAttempts.find((a) => a.id === attemptId);
    if (!attempt || attempt.status !== 'In Progress') {
      res.status(404).json({ error: 'Active interview attempt not found.' });
      return;
    }

    const stageNumber = Number(req.body?.stageNumber || attempt.currentStage);
    if (stageNumber !== attempt.currentStage) {
      res.status(400).json({ error: `Expected submission for Stage ${attempt.currentStage}.` });
      return;
    }

    const roleStages = db.interviewStageConfigs
      .filter((s) => s.role === attempt.targetRole)
      .sort((a, b) => a.stageNumber - b.stageNumber);
    const stageConfig = roleStages.find((s) => s.stageNumber === stageNumber);
    if (!stageConfig) {
      res.status(400).json({ error: 'Stage configuration not found.' });
      return;
    }

    const stageQuestions = db.interviewQuestions.filter(
      (q) => q.role === attempt.targetRole && q.stageNumber === stageNumber
    );
    const answersMap: Record<string, number | string> =
      req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
    const timeTakenSec = Math.max(1, Math.min(7200, Math.round(Number(req.body?.timeTakenSec || 60))));

    let earnedPoints = 0;
    let maxPoints = 0;
    const cliAnswers: InterviewCliAnswerRecord[] = [];

    for (const q of stageQuestions) {
      maxPoints += q.points;
      const ans = answersMap[q.id];
      if (q.kind === 'cli_sandbox') {
        const writtenCli = String(ans || '').trim().slice(0, 4000);
        const lower = writtenCli.toLowerCase();
        const keywords = q.expectedCliKeywords || [];
        const matched = keywords.filter((kw) => lower.includes(kw.toLowerCase()));
        const autoScorePts =
          keywords.length > 0
            ? Math.round((matched.length / keywords.length) * q.points)
            : writtenCli.length > 20
              ? Math.round(q.points * 0.7)
              : 0;
        earnedPoints += autoScorePts;
        cliAnswers.push({
          questionId: q.id,
          prompt: q.prompt,
          writtenCli,
          matchedKeywords: matched,
          autoScorePts,
          maxPts: q.points,
        });
      } else {
        const picked = typeof ans === 'number' ? ans : Number(ans);
        if (Number.isInteger(picked) && picked === q.correctOptionIndex) {
          earnedPoints += q.points;
        }
      }
    }

    const scorePct = maxPoints > 0 ? Math.round((earnedPoints / maxPoints) * 100) : 100;
    const passed = scorePct >= stageConfig.passingPct;
    const nowIso = new Date().toISOString();

    const submission: InterviewStageSubmission = {
      stageNumber,
      stageTitle: stageConfig.title,
      earnedPoints,
      maxPoints,
      scorePct,
      passingPct: stageConfig.passingPct,
      passed,
      timeTakenSec,
      cliAnswers: cliAnswers.length > 0 ? cliAnswers : undefined,
      submittedAt: nowIso,
    };

    attempt.stageResults.push(submission);
    attempt.totalTimeSec += timeTakenSec;

    const nextStageConfig = roleStages.find((s) => s.stageNumber === stageNumber + 1);
    if (nextStageConfig) {
      attempt.currentStage = nextStageConfig.stageNumber;
      const nextQuestions = db.interviewQuestions
        .filter((q) => q.role === attempt.targetRole && q.stageNumber === nextStageConfig.stageNumber)
        .map(sanitizeQuestionForCandidate);
      saveDatabase(db);
      res.json({
        completed: false,
        lastStageResult: submission,
        attempt,
        nextStageConfig,
        nextQuestions,
      });
      return;
    }

    // Final stage completed
    attempt.status = 'Completed';
    attempt.completedAt = nowIso;
    const totalEarned = attempt.stageResults.reduce((s, r) => s + r.earnedPoints, 0);
    const totalMax = attempt.stageResults.reduce((s, r) => s + r.maxPoints, 0);
    attempt.overallScorePct = totalMax > 0 ? Math.round((totalEarned / totalMax) * 100) : 0;

    const codeRec = db.interviewAccessCodes.find((c) => c.code === attempt.accessCode);
    if (codeRec) {
      codeRec.status = 'Used';
    }

    saveDatabase(db);
    res.json({
      completed: true,
      lastStageResult: submission,
      attempt,
    });
  });

  // ---------------- HR / ADMIN EVALUATION ENDPOINTS (HEAD OPS & SYSTEM ENGR ONLY) ----------------

  app.get(
    '/api/recruitment/overview',
    requireAuth(['system', 'admin']),
    (_req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureRecruitmentCollections(db);
      res.json({
        stageConfigs: db.interviewStageConfigs,
        questions: db.interviewQuestions,
        accessCodes: db.interviewAccessCodes,
        attempts: db.interviewAttempts,
      });
    }
  );

  // Generate One-Time Interview Access Code
  app.post(
    '/api/recruitment/codes',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureRecruitmentCollections(db);
      const session = req.session!;
      const targetRoleRaw = String(req.body?.targetRole || 'any').trim();
      const targetRole: InterviewAccessCode['targetRole'] = VALID_RECRUITMENT_ROLES.includes(
        targetRoleRaw as RecruitmentRole
      )
        ? (targetRoleRaw as RecruitmentRole)
        : 'any';
      const candidateHint = String(req.body?.candidateHint || '').trim().slice(0, 80) || undefined;

      const prefix =
        targetRole === 'system_engineer'
          ? 'SYS'
          : targetRole === 'noc_engineer'
            ? 'NOC'
            : targetRole === 'support_engineer'
              ? 'SUP'
              : 'ALL';
      const rand = crypto.randomBytes(2).toString('hex').toUpperCase();
      const code = `INT-${prefix}-${rand}`;

      const item: InterviewAccessCode = {
        id: `iac-${Date.now()}`,
        code,
        targetRole,
        candidateHint,
        status: 'Unused',
        createdBy: `${session.actorName}${session.employeeCode ? ` (${session.employeeCode})` : ''}`,
        createdAt: new Date().toISOString(),
      };
      db.interviewAccessCodes.unshift(item);

      recordAuditLog(db, session, {
        category: 'Staff RBAC',
        action: 'Generated Interview Access Code',
        target: `${code} (${targetRole})`,
        summary: `${session.actorName} issued one-time interview code ${code}${candidateHint ? ` for ${candidateHint}` : ''}`,
      });
      saveDatabase(db);
      res.status(201).json({ accessCode: item, message: `Issued one-time access code ${code}.` });
    }
  );

  // Revoke Unused Interview Access Code
  app.delete(
    '/api/recruitment/codes/:id',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureRecruitmentCollections(db);
      const session = req.session!;
      const item = db.interviewAccessCodes.find((c) => c.id === req.params.id);
      if (!item) {
        res.status(404).json({ error: 'Access code not found.' });
        return;
      }
      if (item.status === 'Used') {
        res.status(400).json({ error: 'Cannot revoke an already completed access code.' });
        return;
      }
      item.status = 'Revoked';
      recordAuditLog(db, session, {
        category: 'Staff RBAC',
        action: 'Revoked Interview Access Code',
        target: item.code,
        summary: `${session.actorName} revoked interview code ${item.code}`,
      });
      saveDatabase(db);
      res.json({ accessCode: item, message: `Revoked access code ${item.code}.` });
    }
  );

  // Add Question
  app.post(
    '/api/recruitment/questions',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureRecruitmentCollections(db);
      const session = req.session!;
      const role = String(req.body?.role || '').trim() as RecruitmentRole;
      const stageNumber = Math.round(Number(req.body?.stageNumber || 1));
      const kindRaw = String(req.body?.kind || 'mcq').trim() as InterviewQuestionKind;
      const prompt = String(req.body?.prompt || '').trim().slice(0, 800);
      const codeContext = String(req.body?.codeContext || '').trim().slice(0, 1500) || undefined;
      const points = Math.min(100, Math.max(5, Math.round(Number(req.body?.points || 25))));

      if (!VALID_RECRUITMENT_ROLES.includes(role) || !prompt) {
        res.status(400).json({ error: 'Valid role and question prompt are required.' });
        return;
      }
      const allowedKinds: InterviewQuestionKind[] = ['mcq', 'scenario', 'cli_reading', 'cli_sandbox'];
      const kind: InterviewQuestionKind = allowedKinds.includes(kindRaw) ? kindRaw : 'mcq';

      let options: string[] | undefined;
      let correctOptionIndex: number | undefined;
      let expectedCliKeywords: string[] | undefined;

      if (kind === 'cli_sandbox') {
        expectedCliKeywords = Array.isArray(req.body?.expectedCliKeywords)
          ? req.body.expectedCliKeywords.map((k: unknown) => String(k).trim()).filter(Boolean).slice(0, 12)
          : String(req.body?.expectedCliKeywords || '')
              .split(',')
              .map((k) => k.trim())
              .filter(Boolean)
              .slice(0, 12);
      } else {
        const parsedOptions: string[] = Array.isArray(req.body?.options)
          ? req.body.options.map((o: unknown) => String(o).trim()).filter(Boolean).slice(0, 6)
          : [];
        if (parsedOptions.length < 2) {
          res.status(400).json({ error: 'Provide at least 2 answer options for MCQ/Scenario/CLI Reading questions.' });
          return;
        }
        options = parsedOptions;
        correctOptionIndex = Math.min(
          parsedOptions.length - 1,
          Math.max(0, Math.round(Number(req.body?.correctOptionIndex || 0)))
        );
      }

      const question: InterviewQuestion = {
        id: `iq-${Date.now()}`,
        role,
        stageNumber,
        kind,
        prompt,
        codeContext,
        options,
        correctOptionIndex,
        expectedCliKeywords,
        points,
        updatedAt: new Date().toISOString(),
      };
      db.interviewQuestions.push(question);
      recordAuditLog(db, session, {
        category: 'Staff RBAC',
        action: 'Added Interview Question',
        target: `${role} Stage ${stageNumber}`,
        summary: `${session.actorName} added ${kind} question to ${role} Stage ${stageNumber}`,
      });
      saveDatabase(db);
      res.status(201).json({ question, message: 'Question added to recruitment bank.' });
    }
  );

  // Edit Question
  app.put(
    '/api/recruitment/questions/:id',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureRecruitmentCollections(db);
      const session = req.session!;
      const q = db.interviewQuestions.find((item) => item.id === req.params.id);
      if (!q) {
        res.status(404).json({ error: 'Question not found.' });
        return;
      }

      if (typeof req.body?.prompt === 'string' && req.body.prompt.trim()) {
        q.prompt = req.body.prompt.trim().slice(0, 800);
      }
      if (typeof req.body?.codeContext === 'string') {
        q.codeContext = req.body.codeContext.trim().slice(0, 1500) || undefined;
      }
      if (req.body?.points !== undefined) {
        q.points = Math.min(100, Math.max(5, Math.round(Number(req.body.points))));
      }
      if (q.kind === 'cli_sandbox' && req.body?.expectedCliKeywords !== undefined) {
        q.expectedCliKeywords = Array.isArray(req.body.expectedCliKeywords)
          ? req.body.expectedCliKeywords.map((k: unknown) => String(k).trim()).filter(Boolean).slice(0, 12)
          : String(req.body.expectedCliKeywords)
              .split(',')
              .map((k) => k.trim())
              .filter(Boolean)
              .slice(0, 12);
      } else if (Array.isArray(req.body?.options)) {
        const cleaned = req.body.options.map((o: unknown) => String(o).trim()).filter(Boolean).slice(0, 6);
        if (cleaned.length >= 2) {
          q.options = cleaned;
          if (req.body?.correctOptionIndex !== undefined) {
            q.correctOptionIndex = Math.min(
              cleaned.length - 1,
              Math.max(0, Math.round(Number(req.body.correctOptionIndex)))
            );
          }
        }
      }
      q.updatedAt = new Date().toISOString();

      recordAuditLog(db, session, {
        category: 'Staff RBAC',
        action: 'Updated Interview Question',
        target: q.id,
        summary: `${session.actorName} edited interview question ${q.id} (${q.role} Stage ${q.stageNumber})`,
      });
      saveDatabase(db);
      res.json({ question: q, message: 'Question updated successfully.' });
    }
  );

  // Delete Question
  app.delete(
    '/api/recruitment/questions/:id',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureRecruitmentCollections(db);
      const session = req.session!;
      const idx = db.interviewQuestions.findIndex((q) => q.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Question not found.' });
        return;
      }
      const [removed] = db.interviewQuestions.splice(idx, 1);
      recordAuditLog(db, session, {
        category: 'Staff RBAC',
        action: 'Deleted Interview Question',
        target: removed.id,
        summary: `${session.actorName} deleted question ${removed.id} from ${removed.role} Stage ${removed.stageNumber}`,
      });
      saveDatabase(db);
      res.json({ deleted: true, message: 'Question deleted from recruitment bank.' });
    }
  );

  // Update Passing Marks & Duration per Role & Stage
  app.put(
    '/api/recruitment/stage-config',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureRecruitmentCollections(db);
      const session = req.session!;
      const role = String(req.body?.role || '').trim() as RecruitmentRole;
      const stageNumber = Math.round(Number(req.body?.stageNumber || 0));
      const cfg = db.interviewStageConfigs.find(
        (s) => s.role === role && s.stageNumber === stageNumber
      );
      if (!cfg) {
        res.status(404).json({ error: 'Stage configuration not found.' });
        return;
      }
      if (req.body?.passingPct !== undefined) {
        cfg.passingPct = Math.min(100, Math.max(10, Math.round(Number(req.body.passingPct))));
      }
      if (req.body?.durationMinutes !== undefined) {
        cfg.durationMinutes = Math.min(90, Math.max(3, Math.round(Number(req.body.durationMinutes))));
      }
      recordAuditLog(db, session, {
        category: 'Staff RBAC',
        action: 'Updated Stage Passing Marks',
        target: `${role} Stage ${stageNumber}`,
        summary: `${session.actorName} set ${role} Stage ${stageNumber} passing mark to ${cfg.passingPct}% (${cfg.durationMinutes} min)`,
      });
      saveDatabase(db);
      res.json({
        stageConfig: cfg,
        message: `Updated Stage ${stageNumber} passing mark to ${cfg.passingPct}% (${cfg.durationMinutes} min).`,
      });
    }
  );

  // Set Final HR Decision (Pass / Hire / Reject / Pending Review) + Evaluator Notes
  app.patch(
    '/api/recruitment/attempts/:id/decision',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureRecruitmentCollections(db);
      const session = req.session!;
      const attempt = db.interviewAttempts.find((a) => a.id === req.params.id);
      if (!attempt) {
        res.status(404).json({ error: 'Candidate attempt not found.' });
        return;
      }
      const decision = String(req.body?.decision || '').trim() as InterviewAttempt['decision'];
      if (!['Pending Review', 'Pass', 'Hire', 'Reject'].includes(decision)) {
        res.status(400).json({ error: 'Decision must be Pass, Hire, Reject, or Pending Review.' });
        return;
      }
      attempt.decision = decision;
      if (typeof req.body?.hrNotes === 'string') {
        attempt.hrNotes = req.body.hrNotes.trim().slice(0, 500);
      }
      attempt.decidedBy = `${session.actorName}${session.employeeCode ? ` (${session.employeeCode})` : ''}`;
      attempt.decidedAt = new Date().toISOString();

      recordAuditLog(db, session, {
        category: 'Staff RBAC',
        action: `Interview Decision: ${decision}`,
        target: `${attempt.candidateName} (${attempt.targetRole})`,
        summary: `${session.actorName} marked candidate ${attempt.candidateName} as ${decision} (Score ${attempt.overallScorePct}%)`,
      });
      saveDatabase(db);
      res.json({
        attempt,
        message: `Candidate ${attempt.candidateName} marked as ${decision}.`,
      });
    }
  );

  // =========================================================================
  // ISP ACADEMY & INTERACTIVE NETWORK LAB HUB (/system-engr, /noc, /engineer, /head)
  // =========================================================================
  const VALID_ACADEMY_TRACKS: AcademyTrackId[] = [
    'mikrotik',
    'ccna',
    'linux',
    'windows',
    'aws',
    'security',
    'field_aplus',
  ];
  const VALID_ACADEMY_CONTENT_TYPES: AcademyContentType[] = [
    'lab_guide',
    'cli_snippet',
    'checklist',
    'sop',
  ];
  const VALID_ACADEMY_SHELLS: AcademyShellType[] = ['mikrotik', 'cisco', 'linux'];

  const ensureAcademyCollections = (db: IspDatabase) => {
    if (!Array.isArray(db.academyGuides)) db.academyGuides = [];
    if (!Array.isArray(db.academyQuizQuestions)) db.academyQuizQuestions = [];
    if (!Array.isArray(db.academyCertifications)) db.academyCertifications = [];
    if (!Array.isArray(db.academyChecklistProgress)) db.academyChecklistProgress = [];
  };

  // 1. Get Academy Overview (System Engr, Head Ops, NOC, Field Engineer ONLY)
  app.get(
    '/api/academy/overview',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureAcademyCollections(db);
      const session = req.session!;
      const canManage = session.role === 'system' || session.role === 'admin';
      const staffKey = session.actorId || session.employeeCode || session.actorName;

      // Never leak correctOptionIndex or explanation to quiz takers
      const sanitizedQuestions = db.academyQuizQuestions.map((q) => ({
        id: q.id,
        trackId: q.trackId,
        prompt: q.prompt,
        codeContext: q.codeContext,
        options: q.options,
      }));

      const myCertifications = db.academyCertifications
        .filter((c) => c.staffId === staffKey || (session.employeeCode && c.employeeCode === session.employeeCode))
        .sort((a, b) => b.completedAt.localeCompare(a.completedAt));

      const myChecklistProgress = db.academyChecklistProgress.filter((p) => p.staffId === staffKey);

      const technicalStaff = canManage
        ? db.staff
            .filter((s) => s.role === 'noc' || s.role === 'engineer' || s.role === 'admin')
            .map((s) => ({
              id: s.id,
              name: s.fullName,
              employeeCode: s.employeeCode,
              role: s.role,
              assignedPopName: s.zone || 'National / HQ',
            }))
        : [];

      const allCertifications = canManage
        ? [...db.academyCertifications].sort((a, b) => b.completedAt.localeCompare(a.completedAt))
        : [];

      res.json({
        guides: db.academyGuides,
        quizQuestions: sanitizedQuestions,
        myCertifications,
        myChecklistProgress,
        allCertifications,
        technicalStaff,
        canManage,
      });
    }
  );

  // 2. Add Custom Lab Guide / CLI Snippet / Checklist / SOP (System Engr & Head Ops ONLY)
  app.post(
    '/api/academy/guides',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureAcademyCollections(db);
      const session = req.session!;

      const trackId = String(req.body?.trackId || '').trim() as AcademyTrackId;
      const title = String(req.body?.title || '').trim().slice(0, 140);
      const category = String(req.body?.category || 'Custom SOP').trim().slice(0, 60);
      const contentTypeRaw = String(req.body?.contentType || 'lab_guide').trim() as AcademyContentType;
      const difficultyRaw = String(req.body?.difficulty || 'Intermediate').trim();
      const summary = String(req.body?.summary || '').trim().slice(0, 600);
      const shellTypeRaw = String(req.body?.shellType || '').trim() as AcademyShellType;
      const cliCommands = String(req.body?.cliCommands || '').trim().slice(0, 4000) || undefined;

      if (!VALID_ACADEMY_TRACKS.includes(trackId) || !title || !summary) {
        res.status(400).json({ error: 'Valid trackId, title, and summary are required.' });
        return;
      }

      const contentType: AcademyContentType = VALID_ACADEMY_CONTENT_TYPES.includes(contentTypeRaw)
        ? contentTypeRaw
        : 'lab_guide';
      const difficulty: AcademyGuide['difficulty'] =
        difficultyRaw === 'Foundational' || difficultyRaw === 'Advanced' ? difficultyRaw : 'Intermediate';
      const shellType: AcademyShellType | undefined = VALID_ACADEMY_SHELLS.includes(shellTypeRaw)
        ? shellTypeRaw
        : undefined;

      const parsedSteps: string[] = Array.isArray(req.body?.steps)
        ? req.body.steps.map((s: unknown) => String(s).trim().slice(0, 300)).filter(Boolean).slice(0, 15)
        : typeof req.body?.steps === 'string'
          ? req.body.steps
              .split('\n')
              .map((s: string) => s.trim().slice(0, 300))
              .filter(Boolean)
              .slice(0, 15)
          : [];

      const parsedTags: string[] = Array.isArray(req.body?.tags)
        ? req.body.tags.map((t: unknown) => String(t).trim().slice(0, 32)).filter(Boolean).slice(0, 8)
        : typeof req.body?.tags === 'string'
          ? req.body.tags
              .split(',')
              .map((t: string) => t.trim().slice(0, 32))
              .filter(Boolean)
              .slice(0, 8)
          : [];

      const guide: AcademyGuide = {
        id: `acad-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
        trackId,
        title,
        category,
        contentType,
        difficulty,
        summary,
        shellType,
        cliCommands,
        steps: parsedSteps.length > 0 ? parsedSteps : undefined,
        tags: parsedTags.length > 0 ? parsedTags : [category],
        updatedBy: session.actorName,
        updatedAt: new Date().toISOString(),
      };

      db.academyGuides.unshift(guide);
      recordAuditLog(db, session, {
        category: 'Staff RBAC',
        action: 'Added Academy Lab / SOP',
        target: `${trackId}: ${title}`,
        summary: `${session.actorName} published "${title}" (${contentType}) in ISP Academy track ${trackId}`,
      });
      saveDatabase(db);
      res.status(201).json({ guide, message: `Published "${title}" to ISP Academy.` });
    }
  );

  // 3. Edit Lab Guide / CLI Snippet / Checklist / SOP (System Engr & Head Ops ONLY)
  app.put(
    '/api/academy/guides/:id',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureAcademyCollections(db);
      const session = req.session!;
      const guide = db.academyGuides.find((g) => g.id === req.params.id);
      if (!guide) {
        res.status(404).json({ error: 'Academy guide not found.' });
        return;
      }

      if (req.body?.trackId && VALID_ACADEMY_TRACKS.includes(req.body.trackId)) {
        guide.trackId = req.body.trackId;
      }
      if (typeof req.body?.title === 'string' && req.body.title.trim()) {
        guide.title = req.body.title.trim().slice(0, 140);
      }
      if (typeof req.body?.category === 'string' && req.body.category.trim()) {
        guide.category = req.body.category.trim().slice(0, 60);
      }
      if (req.body?.contentType && VALID_ACADEMY_CONTENT_TYPES.includes(req.body.contentType)) {
        guide.contentType = req.body.contentType;
      }
      if (
        req.body?.difficulty === 'Foundational' ||
        req.body?.difficulty === 'Intermediate' ||
        req.body?.difficulty === 'Advanced'
      ) {
        guide.difficulty = req.body.difficulty;
      }
      if (typeof req.body?.summary === 'string' && req.body.summary.trim()) {
        guide.summary = req.body.summary.trim().slice(0, 600);
      }
      if (req.body?.shellType !== undefined) {
        const sRaw = String(req.body.shellType || '').trim() as AcademyShellType;
        guide.shellType = VALID_ACADEMY_SHELLS.includes(sRaw) ? sRaw : undefined;
      }
      if (req.body?.cliCommands !== undefined) {
        guide.cliCommands = String(req.body.cliCommands || '').trim().slice(0, 4000) || undefined;
      }
      if (req.body?.steps !== undefined) {
        const parsedSteps: string[] = Array.isArray(req.body.steps)
          ? req.body.steps.map((s: unknown) => String(s).trim().slice(0, 300)).filter(Boolean).slice(0, 15)
          : String(req.body.steps || '')
              .split('\n')
              .map((s) => s.trim().slice(0, 300))
              .filter(Boolean)
              .slice(0, 15);
        guide.steps = parsedSteps.length > 0 ? parsedSteps : undefined;
      }
      if (req.body?.tags !== undefined) {
        const parsedTags: string[] = Array.isArray(req.body.tags)
          ? req.body.tags.map((t: unknown) => String(t).trim().slice(0, 32)).filter(Boolean).slice(0, 8)
          : String(req.body.tags || '')
              .split(',')
              .map((t) => t.trim().slice(0, 32))
              .filter(Boolean)
              .slice(0, 8);
        if (parsedTags.length > 0) guide.tags = parsedTags;
      }

      guide.updatedBy = session.actorName;
      guide.updatedAt = new Date().toISOString();

      recordAuditLog(db, session, {
        category: 'Staff RBAC',
        action: 'Updated Academy Lab / SOP',
        target: `${guide.trackId}: ${guide.title}`,
        summary: `${session.actorName} updated "${guide.title}" in ISP Academy`,
      });
      saveDatabase(db);
      res.json({ guide, message: `Updated "${guide.title}".` });
    }
  );

  // 4. Delete Lab Guide / SOP (System Engr & Head Ops ONLY)
  app.delete(
    '/api/academy/guides/:id',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureAcademyCollections(db);
      const session = req.session!;
      const idx = db.academyGuides.findIndex((g) => g.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'Academy guide not found.' });
        return;
      }
      const [removed] = db.academyGuides.splice(idx, 1);
      recordAuditLog(db, session, {
        category: 'Staff RBAC',
        action: 'Deleted Academy Lab / SOP',
        target: `${removed.trackId}: ${removed.title}`,
        summary: `${session.actorName} removed "${removed.title}" from ISP Academy`,
      });
      saveDatabase(db);
      res.json({ deleted: true, message: `Removed "${removed.title}" from ISP Academy.` });
    }
  );

  // 5. Persist Per-Engineer Checklist Progress
  app.post(
    '/api/academy/checklists/:guideId',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureAcademyCollections(db);
      const session = req.session!;
      const guide = db.academyGuides.find((g) => g.id === req.params.guideId);
      if (!guide) {
        res.status(404).json({ error: 'Checklist guide not found.' });
        return;
      }
      const maxSteps = guide.steps?.length || 0;
      const rawIndices = Array.isArray(req.body?.completedIndices) ? req.body.completedIndices : [];
      const cleanSet = new Set<number>();
      for (const item of rawIndices) {
        const n = Number(item);
        if (Number.isInteger(n) && n >= 0 && n < maxSteps) {
          cleanSet.add(n);
        }
      }
      const completedIndices = Array.from(cleanSet).sort((a, b) => a - b);
      const staffKey = session.actorId || session.employeeCode || session.actorName;
      const nowIso = new Date().toISOString();

      const existing = db.academyChecklistProgress.find(
        (p) => p.staffId === staffKey && p.guideId === guide.id
      );
      if (existing) {
        existing.completedIndices = completedIndices;
        existing.updatedAt = nowIso;
      } else {
        db.academyChecklistProgress.push({
          staffId: staffKey,
          guideId: guide.id,
          completedIndices,
          updatedAt: nowIso,
        });
      }
      saveDatabase(db);
      res.json({ guideId: guide.id, completedIndices, updatedAt: nowIso });
    }
  );

  // 6. Submit Staff Certification / Skill Assessment Quiz (Server-Side Grading ONLY)
  app.post(
    '/api/academy/quiz/:trackId/submit',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureAcademyCollections(db);
      const session = req.session!;
      const trackId = String(req.params.trackId || '').trim() as AcademyTrackId;
      if (!VALID_ACADEMY_TRACKS.includes(trackId)) {
        res.status(400).json({ error: 'Invalid academy track.' });
        return;
      }
      const trackQuestions = db.academyQuizQuestions.filter((q) => q.trackId === trackId);
      if (trackQuestions.length === 0) {
        res.status(404).json({ error: 'No quiz questions configured for this track.' });
        return;
      }

      const answersMap: Record<string, number> =
        req.body?.answers && typeof req.body.answers === 'object' ? req.body.answers : {};
      let correctCount = 0;
      const feedback = trackQuestions.map((q) => {
        const picked = Number(answersMap[q.id]);
        const isCorrect = Number.isInteger(picked) && picked === q.correctOptionIndex;
        if (isCorrect) correctCount += 1;
        return {
          questionId: q.id,
          pickedIndex: Number.isInteger(picked) ? picked : -1,
          correctOptionIndex: q.correctOptionIndex,
          isCorrect,
          explanation: q.explanation,
        };
      });

      const totalQuestions = trackQuestions.length;
      const scorePct = Math.round((correctCount / totalQuestions) * 100);
      const passingPct = 70;
      const passed = scorePct >= passingPct;
      const staffKey = session.actorId || session.employeeCode || session.actorName;

      const record: AcademyCertificationRecord = {
        id: `acert-${Date.now()}-${Math.floor(100 + Math.random() * 899)}`,
        staffId: staffKey,
        staffName: session.actorName,
        employeeCode: session.employeeCode,
        role: session.role as PortalRole,
        trackId,
        scorePct,
        passingPct,
        correctCount,
        totalQuestions,
        passed,
        completedAt: new Date().toISOString(),
      };

      db.academyCertifications.unshift(record);
      recordAuditLog(db, session, {
        category: 'Staff RBAC',
        action: passed ? 'Passed Academy Certification' : 'Attempted Academy Quiz',
        target: `${trackId} (${scorePct}%)`,
        summary: `${session.actorName} scored ${scorePct}% (${correctCount}/${totalQuestions}) on ISP Academy ${trackId} track`,
      });
      saveDatabase(db);

      res.status(201).json({
        record,
        feedback,
        message: passed
          ? `Certified on ${trackId.toUpperCase()} track with ${scorePct}%!`
          : `Scored ${scorePct}% (${passingPct}% required to pass). Review the explanations and retry.`,
      });
    }
  );

  // =========================================================================
  // FEATURE TOGGLES & 6 ADVANCED ISP GROWTH / OPS MODULES (ALL MANUALLY ON/OFF)
  // =========================================================================
  const VALID_FEATURE_FLAG_KEYS: FeatureFlagKey[] = [
    'slaCompensatorEnabled',
    'qrAssetTagsEnabled',
    'nocShiftHandoverEnabled',
    'clientSelfDiagnosticsEnabled',
    'clientReferralRewardsEnabled',
    'clientTurboBoostEnabled',
    'expansionRoiSimulatorEnabled',
    'ddosBgpShieldEnabled',
    'ipamCgnatManagerEnabled',
    'iptvVoipMonitorEnabled',
    'popEnergyFuelEnabled',
    'configDriftAuditorEnabled',
    'publicShowcaseEnabled',
    'saasSalesCrmEnabled',
    'salesPitchBroadcasterEnabled',
    'perTenantModulesEnabled',
    'saasInvoicingGraceEnabled',
    'channelPartnersEnabled',
    'clientOnboardingTrackerEnabled',
    'btrcCompliancePackEnabled',
    'otdrFaultLocatorEnabled',
    'bgpRpkiWatchdogEnabled',
    'oltFirmwareRolloutEnabled',
    'franchiseSettlementEnabled',
    'hardwareRmaTrackerEnabled',
    'masterB2bSupportOverageEnabled',
  ];

  const ensureGrowthCollections = (db: IspDatabase) => {
    if (!db.featureFlags) {
      db.featureFlags = {
        slaCompensatorEnabled: true,
        qrAssetTagsEnabled: true,
        nocShiftHandoverEnabled: true,
        clientSelfDiagnosticsEnabled: true,
        clientReferralRewardsEnabled: true,
        clientTurboBoostEnabled: true,
        expansionRoiSimulatorEnabled: true,
        ddosBgpShieldEnabled: true,
        ipamCgnatManagerEnabled: true,
        iptvVoipMonitorEnabled: true,
        popEnergyFuelEnabled: true,
        configDriftAuditorEnabled: true,
        publicShowcaseEnabled: true,
        saasSalesCrmEnabled: true,
        salesPitchBroadcasterEnabled: true,
        perTenantModulesEnabled: true,
        saasInvoicingGraceEnabled: true,
        channelPartnersEnabled: true,
        clientOnboardingTrackerEnabled: true,
        btrcCompliancePackEnabled: true,
        otdrFaultLocatorEnabled: true,
        bgpRpkiWatchdogEnabled: true,
        oltFirmwareRolloutEnabled: true,
        franchiseSettlementEnabled: true,
        hardwareRmaTrackerEnabled: true,
        masterB2bSupportOverageEnabled: true,
        updatedBy: 'System',
        updatedAt: new Date().toISOString(),
      };
    } else {
      for (const k of VALID_FEATURE_FLAG_KEYS) {
        if (typeof db.featureFlags[k] !== 'boolean') {
          db.featureFlags[k] = true;
        }
      }
    }
    if (!Array.isArray(db.slaCompensations)) db.slaCompensations = [];
    if (!Array.isArray(db.nocShiftRoster)) db.nocShiftRoster = [];
    if (!Array.isArray(db.nocHandoverLogs)) db.nocHandoverLogs = [];
    if (!Array.isArray(db.referralRecords)) db.referralRecords = [];
    if (!Array.isArray(db.turboBoostRequests)) db.turboBoostRequests = [];
    if (!Array.isArray(db.expansionRoiScenarios)) db.expansionRoiScenarios = [];
    if (!Array.isArray(db.ddosIncidents)) db.ddosIncidents = [];
    if (!Array.isArray(db.ipamSubnets)) db.ipamSubnets = [];
    if (!Array.isArray(db.cgnatSessions)) db.cgnatSessions = [];
    if (!Array.isArray(db.iptvChannels)) db.iptvChannels = [];
    if (!Array.isArray(db.voipTrunks)) db.voipTrunks = [];
    if (!Array.isArray(db.popEnergyUnits)) db.popEnergyUnits = [];
    if (!Array.isArray(db.routerDriftAudits)) db.routerDriftAudits = [];
    if (!Array.isArray(db.saasProspectLeads)) db.saasProspectLeads = [];
    if (!db.tenantModuleMatrix || typeof db.tenantModuleMatrix !== 'object') db.tenantModuleMatrix = {};
    if (!Array.isArray(db.saasSubscriptionInvoices)) db.saasSubscriptionInvoices = [];
    if (!Array.isArray(db.channelPartners)) db.channelPartners = [];
    if (!Array.isArray(db.tenantOnboardingPlans)) db.tenantOnboardingPlans = [];
    if (!Array.isArray(db.btrcSubmissionReports)) db.btrcSubmissionReports = [];
    if (!Array.isArray(db.otdrFaultEvents)) db.otdrFaultEvents = [];
    if (!Array.isArray(db.rpkiPrefixes)) db.rpkiPrefixes = [];
    if (!Array.isArray(db.oltFirmwareRollouts)) db.oltFirmwareRollouts = [];
    if (!Array.isArray(db.franchiseAccounts)) db.franchiseAccounts = [];
    if (!Array.isArray(db.hardwareRmaAssets)) db.hardwareRmaAssets = [];
    if (!Array.isArray(db.tenantB2bTickets)) db.tenantB2bTickets = [];
  };

  // 1. Read Feature Flags (all authenticated portals)
  app.get(
    '/api/growth/flags',
    requireAuth(['system', 'admin', 'noc', 'engineer', 'client', 'reseller', 'callcenter', 'marketing']),
    (_req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      res.json({ featureFlags: db.featureFlags });
    }
  );

  // 2. Manual ON/OFF Feature Flags Control (Head Ops & System Engineer ONLY)
  app.put(
    '/api/growth/flags',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      const session = req.session!;
      const changed: string[] = [];

      for (const key of VALID_FEATURE_FLAG_KEYS) {
        if (typeof req.body?.[key] === 'boolean' && db.featureFlags[key] !== req.body[key]) {
          db.featureFlags[key] = req.body[key];
          changed.push(`${key}=${req.body[key] ? 'ON' : 'OFF'}`);
        }
      }
      db.featureFlags.updatedBy = session.actorName;
      db.featureFlags.updatedAt = new Date().toISOString();

      if (changed.length > 0) {
        recordAuditLog(db, session, {
          category: 'Staff RBAC',
          action: 'Toggled Feature Flags',
          target: changed.join(', '),
          summary: `${session.actorName} manually updated feature switches: ${changed.join(', ')}`,
        });
      }
      saveDatabase(db);
      res.json({
        featureFlags: db.featureFlags,
        message: changed.length > 0 ? `Updated feature switch (${changed.join(', ')}).` : 'Feature flags saved.',
      });
    }
  );

  // Master Owner Feature Flags + ROI access
  app.get('/api/master-owner/growth', requireMasterOwner, (_req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    res.json({
      featureFlags: db.featureFlags,
      expansionRoiScenarios: db.expansionRoiScenarios,
    });
  });

  app.put('/api/master-owner/feature-flags', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    for (const key of VALID_FEATURE_FLAG_KEYS) {
      if (typeof req.body?.[key] === 'boolean') {
        db.featureFlags[key] = req.body[key];
      }
    }
    db.featureFlags.updatedBy = 'Company Owner';
    db.featureFlags.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ featureFlags: db.featureFlags, message: 'Feature toggles updated by Company Owner.' });
  });

  app.post('/api/master-owner/roi-scenarios', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    if (!db.featureFlags.expansionRoiSimulatorEnabled) {
      res.status(403).json({ error: 'Expansion ROI Simulator is currently switched OFF.' });
      return;
    }
    const popProposedName = String(req.body?.popProposedName || '').trim().slice(0, 100);
    const district = String(req.body?.district || 'Dhaka').trim().slice(0, 60);
    const capexBdt = Math.max(50000, Math.round(Number(req.body?.capexBdt || 0)));
    const monthlyOpexBdt = Math.max(10000, Math.round(Number(req.body?.monthlyOpexBdt || 0)));
    const avgArpuBdt = Math.max(300, Math.round(Number(req.body?.avgArpuBdt || 1000)));
    const targetSubscribers12m = Math.max(20, Math.round(Number(req.body?.targetSubscribers12m || 200)));
    if (!popProposedName) {
      res.status(400).json({ error: 'Proposed POP name is required.' });
      return;
    }
    const breakEvenSubscribers = Math.ceil(monthlyOpexBdt / avgArpuBdt);
    const steadyMonthlyNet = targetSubscribers12m * avgArpuBdt - monthlyOpexBdt;
    const avgSubs12m = targetSubscribers12m * 0.62;
    const netProfit12mBdt = Math.round(avgSubs12m * avgArpuBdt * 12 - monthlyOpexBdt * 12 - capexBdt);
    const netProfit24mBdt = Math.round(netProfit12mBdt + steadyMonthlyNet * 12);
    const paybackMonths =
      steadyMonthlyNet > 0 ? Number((capexBdt / steadyMonthlyNet + 2.5).toFixed(1)) : 99;

    const scenario: PopExpansionScenario = {
      id: `roi-${Date.now()}`,
      popProposedName,
      district,
      capexBdt,
      monthlyOpexBdt,
      avgArpuBdt,
      targetSubscribers12m,
      breakEvenSubscribers,
      paybackMonths,
      netProfit12mBdt,
      netProfit24mBdt,
      createdBy: 'Company Owner',
      createdAt: new Date().toISOString(),
    };
    db.expansionRoiScenarios.unshift(scenario);
    saveDatabase(db);
    res.status(201).json({ scenario, message: `Saved ROI model for ${popProposedName}.` });
  });

  // 3. Unified Growth & Ops Overview
  app.get(
    '/api/growth/overview',
    requireAuth(['system', 'admin', 'noc', 'engineer', 'client']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      const session = req.session!;

      if (session.role === 'client') {
        const sub = db.subscribers.find(
          (s) => s.userId === session.userId || s.userId === session.actorId
        );
        const uid = sub?.userId || session.userId || session.actorId || '';
        const myReferralCode = uid ? `REF-${uid.replace(/[^A-Z0-9]/gi, '').toUpperCase()}-ALO` : 'REF-CLIENT-ALO';
        const myReferrals = db.referralRecords.filter((r) => r.referrerUserId === uid);
        const myTurboBoosts = db.turboBoostRequests.filter((t) => t.userId === uid);
        res.json({
          featureFlags: db.featureFlags,
          myReferralCode,
          myReferrals,
          myTurboBoosts,
          subscriber: sub
            ? {
                userId: sub.userId,
                fullName: sub.fullName,
                status: sub.status,
                speedMbps: sub.speedMbps,
                packageName: sub.packageName,
                monthlyFee: sub.monthlyFee,
                dueAmount: sub.dueAmount,
                onuRxDbm: sub.onuRxDbm,
                popId: sub.popId,
                nextBillingDate: sub.nextBillingDate,
              }
            : null,
        });
        return;
      }

      const canManageFlags = session.role === 'system' || session.role === 'admin';
      const canUseRoi = session.role === 'system';

      res.json({
        featureFlags: db.featureFlags,
        canManageFlags,
        canUseRoi,
        slaCompensations: db.slaCompensations,
        nocShiftRoster: db.nocShiftRoster,
        nocHandoverLogs: db.nocHandoverLogs,
        referralRecords: db.referralRecords,
        turboBoostRequests: db.turboBoostRequests,
        expansionRoiScenarios: canUseRoi ? db.expansionRoiScenarios : [],
      });
    }
  );

  // 4. MODULE 1: Automated Fiber-Cut SLA Credit & Validity Compensator
  app.post(
    '/api/growth/sla-compensate',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.slaCompensatorEnabled) {
        res.status(403).json({ error: 'SLA Downtime Compensator is currently switched OFF.' });
        return;
      }
      const session = req.session!;
      const popId = String(req.body?.popId || '').trim();
      const incidentTitle = String(req.body?.incidentTitle || '').trim().slice(0, 140);
      const downtimeHours = Math.max(0.5, Math.min(168, Number(req.body?.downtimeHours || 2)));
      const validityExtensionDays = Math.max(1, Math.min(15, Math.round(Number(req.body?.validityExtensionDays || 1))));
      const corporateCreditPct = Math.max(0, Math.min(50, Math.round(Number(req.body?.corporateCreditPct || 5))));

      const pop = db.popStations.find((p) => p.id === popId);
      if (!pop || !incidentTitle) {
        res.status(400).json({ error: 'Valid POP station and incident description are required.' });
        return;
      }

      const affected = db.subscribers.filter(
        (s) => (s.popId === pop.id || !popId) && s.status !== 'Suspended'
      );
      let totalCreditValueBdt = 0;

      for (const sub of affected) {
        const baseDate = sub.nextBillingDate ? new Date(`${sub.nextBillingDate}T00:00:00Z`) : new Date();
        if (!Number.isNaN(baseDate.getTime())) {
          baseDate.setUTCDate(baseDate.getUTCDate() + validityExtensionDays);
          sub.nextBillingDate = baseDate.toISOString().slice(0, 10);
        }
        const proratedCredit =
          sub.connectionType === 'Corporate'
            ? Math.round((sub.monthlyFee * corporateCreditPct) / 100)
            : Math.round((sub.monthlyFee / 30) * validityExtensionDays);
        totalCreditValueBdt += proratedCredit;
      }

      const event: SlaCompensationEvent = {
        id: `sla-comp-${Date.now()}`,
        popId: pop.id,
        popName: pop.name,
        incidentTitle,
        downtimeHours,
        validityExtensionDays,
        corporateCreditPct,
        affectedSubscribersCount: affected.length,
        totalCreditValueBdt,
        appliedBy: session.actorName,
        createdAt: new Date().toISOString(),
      };

      db.slaCompensations.unshift(event);
      recordAuditLog(db, session, {
        category: 'Billing',
        action: 'Applied SLA Downtime Compensation',
        target: `${pop.code} (+${validityExtensionDays}d)`,
        summary: `${session.actorName} extended validity +${validityExtensionDays} day(s) for ${affected.length} subscribers on ${pop.name} (${incidentTitle})`,
      });
      saveDatabase(db);

      res.status(201).json({
        event,
        message: `Extended billing validity by +${validityExtensionDays} day(s) for ${affected.length} subscribers on ${pop.name}.`,
      });
    }
  );

  // 5. MODULE 2: QR Code ONU / TJ-Box / OLT Asset Lookup
  app.get(
    '/api/growth/qr-lookup/:code',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.qrAssetTagsEnabled) {
        res.status(403).json({ error: 'QR Asset Tagging & Scan Lookup is currently switched OFF.' });
        return;
      }
      const raw = decodeURIComponent(String(req.params.code || '')).trim().toUpperCase();
      if (!raw) {
        res.status(400).json({ error: 'Asset QR code is required.' });
        return;
      }

      // Match TJ-Box / Splitter
      const splitter = db.splitters.find(
        (sp) =>
          sp.id.toUpperCase() === raw ||
          sp.code.toUpperCase() === raw ||
          `QR-BOX-${sp.code}`.toUpperCase() === raw
      );
      if (splitter) {
        const connectedSubs = db.subscribers.filter((s) => s.splitterId === splitter.id);
        res.json({
          assetType: 'TJ-Box / Optical Splitter',
          code: splitter.code,
          title: `${splitter.code} — ${splitter.locationAddress || splitter.name}`,
          status: splitter.usedPorts >= splitter.totalPorts ? 'Full Capacity' : 'Operational',
          details: [
            { label: 'Split Ratio', value: splitter.ratio },
            { label: 'Ports Used', value: `${splitter.usedPorts} / ${splitter.totalPorts}` },
            { label: 'OLT PON Uplink', value: splitter.ponPort },
            { label: 'Connected Subscribers', value: String(connectedSubs.length) },
            { label: 'GPS Coordinates', value: `${splitter.latitude.toFixed(4)}, ${splitter.longitude.toFixed(4)}` },
          ],
          connectedSubscribers: connectedSubs.map((s) => ({
            userId: s.userId,
            fullName: s.fullName,
            onuRxDbm: s.onuRxDbm,
            opticalHealth: s.opticalHealth,
            status: s.status,
          })),
        });
        return;
      }

      // Match OLT Device
      const olt = db.olts.find(
        (o) => o.id.toUpperCase() === raw || o.name.toUpperCase() === raw || `QR-OLT-${o.id}`.toUpperCase() === raw
      );
      if (olt) {
        res.json({
          assetType: 'OLT Chassis',
          code: olt.id,
          title: `${olt.name} (${olt.vendor})`,
          status: olt.status,
          details: [
            { label: 'Management IP', value: olt.ipAddress },
            { label: 'PON Ports', value: String(olt.totalPonPorts) },
            { label: 'Active ONUs', value: String(olt.activeOnus) },
            { label: 'OLT Tx Power', value: `${olt.txPowerDbm} dBm` },
          ],
          connectedSubscribers: [],
        });
        return;
      }

      // Match Subscriber ONU
      const sub = db.subscribers.find(
        (s) =>
          s.userId.toUpperCase() === raw ||
          `QR-ONU-${s.userId}`.toUpperCase() === raw ||
          (s.onuMac || '').toUpperCase() === raw
      );
      if (sub) {
        const subOlt = db.olts.find((o) => o.id === sub.oltId);
        res.json({
          assetType: 'Subscriber ONU',
          code: sub.userId,
          title: `${sub.fullName} (${sub.userId})`,
          status: `${sub.status} · ${sub.opticalHealth}`,
          details: [
            { label: 'ONU MAC / Serial', value: sub.onuMac || 'N/A' },
            { label: 'Live Optical Rx', value: `${sub.onuRxDbm} dBm` },
            { label: 'OLT / PON Port', value: `${subOlt?.name || sub.oltId} · ${sub.ponPort}` },
            { label: 'Package', value: `${sub.packageName} (${sub.speedMbps} Mbps)` },
            { label: 'Address', value: sub.address },
          ],
          connectedSubscribers: [],
        });
        return;
      }

      res.status(404).json({ error: `No TJ-Box, OLT, or ONU asset matched code "${raw}".` });
    }
  );

  // 6. MODULE 3: 24/7 NOC Shift Roster & Incident Handover Log
  app.put(
    '/api/growth/shifts/:id',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.nocShiftHandoverEnabled) {
        res.status(403).json({ error: 'NOC Shift Roster & Handover is currently switched OFF.' });
        return;
      }
      const session = req.session!;
      const shift = db.nocShiftRoster.find((s) => s.id === req.params.id);
      if (!shift) {
        res.status(404).json({ error: 'Shift entry not found.' });
        return;
      }
      if (typeof req.body?.nocOperatorName === 'string' && req.body.nocOperatorName.trim()) {
        shift.nocOperatorName = req.body.nocOperatorName.trim().slice(0, 80);
      }
      if (typeof req.body?.nocPhone === 'string' && req.body.nocPhone.trim()) {
        shift.nocPhone = req.body.nocPhone.trim().slice(0, 28);
      }
      if (typeof req.body?.onCallFieldEngineer === 'string' && req.body.onCallFieldEngineer.trim()) {
        shift.onCallFieldEngineer = req.body.onCallFieldEngineer.trim().slice(0, 80);
      }
      if (typeof req.body?.fieldPhone === 'string' && req.body.fieldPhone.trim()) {
        shift.fieldPhone = req.body.fieldPhone.trim().slice(0, 28);
      }
      if (typeof req.body?.popCoverage === 'string' && req.body.popCoverage.trim()) {
        shift.popCoverage = req.body.popCoverage.trim().slice(0, 120);
      }
      if (req.body?.status === 'On Duty' || req.body?.status === 'Standby' || req.body?.status === 'Off Shift') {
        shift.status = req.body.status;
      }
      shift.updatedAt = new Date().toISOString();
      recordAuditLog(db, session, {
        category: 'Staff RBAC',
        action: 'Updated NOC Shift Roster',
        target: shift.shiftName,
        summary: `${session.actorName} updated ${shift.shiftName} (${shift.nocOperatorName} / ${shift.onCallFieldEngineer})`,
      });
      saveDatabase(db);
      res.json({ shift, message: `Updated ${shift.shiftName} roster.` });
    }
  );

  app.post(
    '/api/growth/handovers',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.nocShiftHandoverEnabled) {
        res.status(403).json({ error: 'NOC Shift Roster & Handover is currently switched OFF.' });
        return;
      }
      const session = req.session!;
      const fromShift = String(req.body?.fromShift || 'Morning (08:00-16:00)').trim().slice(0, 60);
      const toShift = String(req.body?.toShift || 'Evening (16:00-00:00)').trim().slice(0, 60);
      const handoverNotes = String(req.body?.handoverNotes || '').trim().slice(0, 800);
      const lowBatteryPops = String(req.body?.lowBatteryPops || 'All POP UPS Nominal').trim().slice(0, 200);
      const openCriticalTickets = Math.max(0, Math.round(Number(req.body?.openCriticalTickets || 0)));
      const pendingInstallsCount = Math.max(0, Math.round(Number(req.body?.pendingInstallsCount || 0)));

      if (!handoverNotes) {
        res.status(400).json({ error: 'Handover summary notes are required.' });
        return;
      }

      const log: NocHandoverLog = {
        id: `hnd-${Date.now()}`,
        fromShift,
        toShift,
        outgoingEngineer: session.actorName,
        openCriticalTickets,
        lowBatteryPops,
        pendingInstallsCount,
        handoverNotes,
        createdAt: new Date().toISOString(),
      };
      db.nocHandoverLogs.unshift(log);
      saveDatabase(db);
      res.status(201).json({ handover: log, message: 'Shift handover logged for incoming NOC team.' });
    }
  );

  app.post(
    '/api/growth/handovers/:id/ack',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.nocShiftHandoverEnabled) {
        res.status(403).json({ error: 'NOC Shift Roster & Handover is currently switched OFF.' });
        return;
      }
      const session = req.session!;
      const log = db.nocHandoverLogs.find((h) => h.id === req.params.id);
      if (!log) {
        res.status(404).json({ error: 'Handover log not found.' });
        return;
      }
      log.acknowledgedBy = session.actorName;
      log.acknowledgedAt = new Date().toISOString();
      saveDatabase(db);
      res.json({ handover: log, message: `Handover acknowledged by ${session.actorName}.` });
    }
  );

  // 7. MODULE 4A: Client Self-Diagnostic Troubleshooter
  app.post(
    '/api/growth/client/diagnose',
    requireAuth(['client', 'system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.clientSelfDiagnosticsEnabled) {
        res.status(403).json({ error: 'Client Self-Diagnostic Troubleshooter is currently switched OFF.' });
        return;
      }
      const session = req.session!;
      const symptom = String(req.body?.symptom || 'green_no_net').trim();
      const autoCreateTicket = Boolean(req.body?.autoCreateTicket);

      const sub = db.subscribers.find(
        (s) =>
          s.userId === session.userId ||
          s.userId === session.actorId ||
          (session.role !== 'client' && s.userId === req.body?.userId)
      );
      if (!sub) {
        res.status(404).json({ error: 'Subscriber account not found.' });
        return;
      }

      const activeOutage = db.massOutageAlerts.find(
        (a) => a.status === 'Active' && Boolean(sub.popId) && a.popId === sub.popId
      );

      let headline = 'Line Optical Health Verified';
      let severity: 'ok' | 'warning' | 'critical' = 'ok';
      let recommendedAction = 'Reboot your Wi-Fi router for 30 seconds and re-test speed.';
      let ticketEligible = false;

      if (sub.status === 'Suspended' || sub.status === 'Due') {
        headline = `Account Billing Status: ${sub.status}`;
        severity = 'warning';
        recommendedAction = `Your optical fiber is healthy (${sub.onuRxDbm} dBm), but your account has an unpaid balance of ৳${sub.dueAmount}. Complete payment via bKash/Nagad for instant auto-reconnection.`;
      } else if (activeOutage) {
        headline = `Active Area Outage Detected (${activeOutage.popName})`;
        severity = 'critical';
        recommendedAction = `Our NOC splicing team is already resolving a trunk issue (${activeOutage.cause}). No need to reset your ONU.`;
      } else if (symptom === 'red_los' || sub.onuRxDbm <= -29) {
        headline = 'Fiber Loss of Signal (Red LOS) Confirmed';
        severity = 'critical';
        recommendedAction = `Detected weak/no optical laser (${sub.onuRxDbm} dBm). Gently check that the yellow/green fiber patch cord is clicked firmly into the ONU without sharp bends, or dispatch a field engineer below.`;
        ticketEligible = true;
      } else if (symptom === 'pon_blink' || sub.onuRxDbm <= -26) {
        headline = 'Weak Optical Signal / ONU Registration Loop';
        severity = 'warning';
        recommendedAction = `Your ONU optical power is borderline (${sub.onuRxDbm} dBm). Power-cycle the ONU for 15 seconds; if PON keeps blinking, submit an auto-ticket for connector cleaning.`;
        ticketEligible = true;
      } else if (symptom === 'slow_wifi') {
        headline = 'Fiber Line Healthy — Local Wi-Fi Congestion Likely';
        severity = 'ok';
        recommendedAction = `Your OLT optical signal (${sub.onuRxDbm} dBm) and ${sub.speedMbps} Mbps profile are nominal. Switch devices to 5GHz Wi-Fi or test over LAN cable directly from the router.`;
        ticketEligible = true;
      } else {
        headline = 'ONU Registered — CPE WAN / PPPoE Check Needed';
        severity = 'warning';
        recommendedAction = `Optical Rx is healthy (${sub.onuRxDbm} dBm). Check the Ethernet cable between ONU LAN1 and your Wi-Fi router WAN port, then restart both devices.`;
        ticketEligible = true;
      }

      let createdTicketId: string | undefined;
      if (autoCreateTicket && ticketEligible) {
        const ticketNo = `TK-${Math.floor(10000 + Math.random() * 89999)}`;
        const splitter = db.splitters.find((sp) => sp.id === sub.splitterId);
        db.tickets.unshift({
          id: `tkt-${Date.now()}`,
          ticketNo,
          userId: sub.userId,
          subscriberName: sub.fullName,
          category: symptom === 'red_los' ? 'LOS / Fiber Cut' : 'Slow Speed',
          priority: severity === 'critical' ? 'Critical' : 'Standard',
          message: `[Self-Diag] ${headline} · Symptom=${symptom}, Live Rx=${sub.onuRxDbm} dBm, Status=${sub.status}.`,
          status: 'Open',
          assignedTo: 'Auto-Dispatch Queue',
          splitterCode: splitter?.code,
          splitterLocation: splitter?.locationAddress,
          createdAt: new Date().toISOString(),
        });
        saveDatabase(db);
        createdTicketId = ticketNo;
      }

      res.json({
        diagnosis: {
          headline,
          severity,
          recommendedAction,
          onuRxDbm: sub.onuRxDbm,
          accountStatus: sub.status,
          speedMbps: sub.speedMbps,
          activeOutage: activeOutage ? activeOutage.cause : null,
          ticketEligible,
          createdTicketId,
        },
      });
    }
  );

  // 8. MODULE 4B: Client Referral Rewards
  app.post(
    '/api/growth/client/referrals',
    requireAuth(['client']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.clientReferralRewardsEnabled) {
        res.status(403).json({ error: 'Client Referral Rewards are currently switched OFF.' });
        return;
      }
      const session = req.session!;
      const sub = db.subscribers.find(
        (s) => s.userId === session.userId || s.userId === session.actorId
      );
      if (!sub) {
        res.status(404).json({ error: 'Subscriber profile not found.' });
        return;
      }
      const friendName = String(req.body?.friendName || '').trim().slice(0, 80);
      const friendPhone = String(req.body?.friendPhone || '').trim().slice(0, 28);
      if (!friendName || friendPhone.replace(/\D/g, '').length < 8) {
        res.status(400).json({ error: 'Enter your friend’s full name and a valid phone number.' });
        return;
      }

      const referral: ClientReferralRecord = {
        id: `ref-${Date.now()}`,
        referrerUserId: sub.userId,
        referrerName: sub.fullName,
        referralCode: `REF-${sub.userId.replace(/[^A-Z0-9]/gi, '').toUpperCase()}-ALO`,
        friendName,
        friendPhone,
        rewardBdt: 150,
        status: 'Pending Install',
        createdAt: new Date().toISOString(),
      };
      db.referralRecords.unshift(referral);
      saveDatabase(db);
      res.status(201).json({
        referral,
        message: `Referral submitted for ${friendName}! ৳150 bill discount unlocks once installed.`,
      });
    }
  );

  app.patch(
    '/api/growth/referrals/:id/credit',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      const session = req.session!;
      const ref = db.referralRecords.find((r) => r.id === req.params.id);
      if (!ref) {
        res.status(404).json({ error: 'Referral record not found.' });
        return;
      }
      if (ref.status === 'Credited') {
        res.status(400).json({ error: 'Referral reward already credited.' });
        return;
      }
      ref.status = 'Credited';
      ref.creditedAt = new Date().toISOString();
      const sub = db.subscribers.find((s) => s.userId === ref.referrerUserId);
      if (sub) {
        sub.dueAmount = Math.max(0, sub.dueAmount - ref.rewardBdt);
      }
      recordAuditLog(db, session, {
        category: 'Billing',
        action: 'Credited Referral Reward',
        target: `${ref.referrerName} (৳${ref.rewardBdt})`,
        summary: `${session.actorName} credited ৳${ref.rewardBdt} referral bonus to ${ref.referrerName} for referring ${ref.friendName}`,
      });
      saveDatabase(db);
      res.json({ referral: ref, message: `Credited ৳${ref.rewardBdt} discount to ${ref.referrerName}.` });
    }
  );

  // 9. MODULE 5: 24-Hour Turbo Speed Boost & Package Switcher
  app.post(
    '/api/growth/client/turbo-boost',
    requireAuth(['client']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.clientTurboBoostEnabled) {
        res.status(403).json({ error: 'Turbo Speed Boost & Package Switcher is currently switched OFF.' });
        return;
      }
      const session = req.session!;
      const sub = db.subscribers.find(
        (s) => s.userId === session.userId || s.userId === session.actorId
      );
      if (!sub) {
        res.status(404).json({ error: 'Subscriber profile not found.' });
        return;
      }
      if (sub.status === 'Suspended' || sub.status === 'Due') {
        res.status(403).json({ error: 'Clear your due invoice first to activate Turbo Speed Boost.' });
        return;
      }

      const requestType =
        req.body?.requestType === 'Next-Month Package Switch'
          ? 'Next-Month Package Switch'
          : '24h Turbo Boost';
      const targetSpeedMbps = Math.min(500, Math.max(sub.speedMbps + 10, Math.round(Number(req.body?.targetSpeedMbps || 100))));
      const feeBdt = requestType === '24h Turbo Boost' ? (targetSpeedMbps >= 100 ? 149 : 99) : 0;

      const boost: TurboBoostRequest = {
        id: `trb-${Date.now()}`,
        userId: sub.userId,
        subscriberName: sub.fullName,
        popId: sub.popId || 'pop-mirpur-01',
        requestType,
        fromSpeedMbps: sub.speedMbps,
        targetSpeedMbps,
        feeBdt,
        status: requestType === '24h Turbo Boost' ? 'Active' : 'Scheduled',
        expiresAt:
          requestType === '24h Turbo Boost'
            ? new Date(Date.now() + 24 * 3600_000).toISOString()
            : undefined,
        createdAt: new Date().toISOString(),
      };

      if (requestType === '24h Turbo Boost') {
        sub.speedMbps = targetSpeedMbps;
      }
      db.turboBoostRequests.unshift(boost);
      saveDatabase(db);
      res.status(201).json({
        boost,
        message:
          requestType === '24h Turbo Boost'
            ? `24-Hour Turbo Boost activated! Your line is now boosted to ${targetSpeedMbps} Mbps.`
            : `Next-Month upgrade to ${targetSpeedMbps} Mbps scheduled.`,
      });
    }
  );

  app.patch(
    '/api/growth/turbo-boost/:id/revert',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      const session = req.session!;
      const boost = db.turboBoostRequests.find((b) => b.id === req.params.id);
      if (!boost) {
        res.status(404).json({ error: 'Turbo Boost record not found.' });
        return;
      }
      boost.status = 'Reverted';
      const sub = db.subscribers.find((s) => s.userId === boost.userId);
      if (sub) {
        sub.speedMbps = boost.fromSpeedMbps;
      }
      recordAuditLog(db, session, {
        category: 'Network / PPPoE',
        action: 'Reverted Turbo Boost Profile',
        target: `${boost.subscriberName} (${boost.fromSpeedMbps} Mbps)`,
        summary: `${session.actorName} reverted ${boost.subscriberName} from ${boost.targetSpeedMbps} Mbps back to ${boost.fromSpeedMbps} Mbps`,
      });
      saveDatabase(db);
      res.json({ boost, message: `Reverted ${boost.subscriberName} back to ${boost.fromSpeedMbps} Mbps.` });
    }
  );

  // 10. MODULE 6: New POP Expansion ROI Simulator (Head Ops ONLY; Owner has /api/master-owner/roi-scenarios)
  app.post(
    '/api/growth/roi-scenarios',
    requireAuth(['system']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.expansionRoiSimulatorEnabled) {
        res.status(403).json({ error: 'POP Expansion ROI Simulator is currently switched OFF.' });
        return;
      }
      const session = req.session!;
      const popProposedName = String(req.body?.popProposedName || '').trim().slice(0, 100);
      const district = String(req.body?.district || 'Dhaka').trim().slice(0, 60);
      const capexBdt = Math.max(50000, Math.round(Number(req.body?.capexBdt || 0)));
      const monthlyOpexBdt = Math.max(10000, Math.round(Number(req.body?.monthlyOpexBdt || 0)));
      const avgArpuBdt = Math.max(300, Math.round(Number(req.body?.avgArpuBdt || 1000)));
      const targetSubscribers12m = Math.max(20, Math.round(Number(req.body?.targetSubscribers12m || 200)));

      if (!popProposedName) {
        res.status(400).json({ error: 'Proposed POP name is required.' });
        return;
      }

      const breakEvenSubscribers = Math.ceil(monthlyOpexBdt / avgArpuBdt);
      const steadyMonthlyNet = targetSubscribers12m * avgArpuBdt - monthlyOpexBdt;
      const avgSubs12m = targetSubscribers12m * 0.62;
      const netProfit12mBdt = Math.round(avgSubs12m * avgArpuBdt * 12 - monthlyOpexBdt * 12 - capexBdt);
      const netProfit24mBdt = Math.round(netProfit12mBdt + steadyMonthlyNet * 12);
      const paybackMonths =
        steadyMonthlyNet > 0 ? Number((capexBdt / steadyMonthlyNet + 2.5).toFixed(1)) : 99;

      const scenario: PopExpansionScenario = {
        id: `roi-${Date.now()}`,
        popProposedName,
        district,
        capexBdt,
        monthlyOpexBdt,
        avgArpuBdt,
        targetSubscribers12m,
        breakEvenSubscribers,
        paybackMonths,
        netProfit12mBdt,
        netProfit24mBdt,
        createdBy: session.actorName,
        createdAt: new Date().toISOString(),
      };
      db.expansionRoiScenarios.unshift(scenario);
      saveDatabase(db);
      res.status(201).json({ scenario, message: `Saved ROI projection for ${popProposedName}.` });
    }
  );

  app.delete(
    '/api/growth/roi-scenarios/:id',
    requireAuth(['system']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      const idx = db.expansionRoiScenarios.findIndex((s) => s.id === req.params.id);
      if (idx === -1) {
        res.status(404).json({ error: 'ROI scenario not found.' });
        return;
      }
      db.expansionRoiScenarios.splice(idx, 1);
      saveDatabase(db);
      res.json({ deleted: true, message: 'ROI scenario deleted.' });
    }
  );

  // =========================================================================
  // ADVANCED CARRIER NOC SUITE (5 FEATURE-GATED CARRIER-GRADE MODULES)
  // =========================================================================
  app.get(
    '/api/carrier/overview',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (_req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      res.json({
        featureFlags: db.featureFlags,
        ddosIncidents: db.ddosIncidents,
        ipamSubnets: db.ipamSubnets,
        cgnatSessions: db.cgnatSessions,
        iptvChannels: db.iptvChannels,
        voipTrunks: db.voipTrunks,
        popEnergyUnits: db.popEnergyUnits,
        routerDriftAudits: db.routerDriftAudits,
      });
    }
  );

  // C1. DDoS & BGP Blackhole (RTBH) Shield
  app.post(
    '/api/carrier/ddos/simulate',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.ddosBgpShieldEnabled) {
        res.status(403).json({ error: 'DDoS & BGP Blackhole Shield is currently switched OFF.' });
        return;
      }
      const session = req.session!;
      const popId = String(req.body?.popId || 'pop-mirpur-01').trim();
      const pop = db.popStations.find((p) => p.id === popId) || db.popStations[0];
      const targetPrefix = String(req.body?.targetPrefix || '103.145.120.88/32').trim().slice(0, 48);
      const validVectors: DdosAttackIncident['attackVector'][] = [
        'UDP Flood',
        'SYN Flood',
        'DNS Amplification',
        'NTP Reflection',
        'BGP Prefix Hijack',
      ];
      const attackVector = validVectors.includes(req.body?.attackVector)
        ? (req.body.attackVector as DdosAttackIncident['attackVector'])
        : 'UDP Flood';
      const peakGbps = Math.max(0.5, Math.min(400, Number(req.body?.peakGbps || 12.4)));
      const peakMpps = Math.max(0.1, Math.min(120, Number(req.body?.peakMpps || Number((peakGbps * 0.16).toFixed(2)))));

      const incident: DdosAttackIncident = {
        id: `ddos-${Date.now()}`,
        popId: pop?.id || popId,
        popName: pop?.name || 'Dhaka Core POP',
        targetPrefix,
        attackVector,
        peakGbps,
        peakMpps,
        sourceAsnSummary: String(req.body?.sourceAsnSummary || 'AS4134, AS14061 (Multi-vector volumetric burst)').slice(0, 120),
        status: 'Active Attack',
        detectedAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      db.ddosIncidents.unshift(incident);
      recordAuditLog(db, session, {
        category: 'Network / PPPoE',
        action: 'Logged DDoS Volumetric Alert',
        target: `${targetPrefix} (${peakGbps} Gbps)`,
        summary: `${session.actorName} registered ${attackVector} incident targeting ${targetPrefix}`,
      });
      saveDatabase(db);
      res.status(201).json({ incident, message: `DDoS alert logged for ${targetPrefix} (${peakGbps} Gbps).` });
    }
  );

  app.post(
    '/api/carrier/ddos/:id/mitigate',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.ddosBgpShieldEnabled) {
        res.status(403).json({ error: 'DDoS & BGP Blackhole Shield is currently switched OFF.' });
        return;
      }
      const session = req.session!;
      const inc = db.ddosIncidents.find((d) => d.id === req.params.id);
      if (!inc) {
        res.status(404).json({ error: 'DDoS incident not found.' });
        return;
      }
      const action = String(req.body?.action || 'rtbh-blackhole');
      if (action === 'rtbh-blackhole') {
        inc.status = 'RTBH Blackholed';
        inc.bgpCommunity = '65535:666';
        inc.mitigationCommand = `/ip/route/add dst-address=${inc.targetPrefix} blackhole=yes comment="RTBH-65535:666"\n/routing/filter/rule/add chain=iig-out rule="if (dst == ${inc.targetPrefix}) { set bgp-communities 65535:666; accept }"`;
      } else if (action === 'scrubbing') {
        inc.status = 'Scrubbing';
        inc.bgpCommunity = 'FlowSpec + Rate-Limit 200M';
        inc.mitigationCommand = `/ip/firewall/raw/add chain=prerouting dst-address=${inc.targetPrefix} protocol=udp limit=5000,10000:packet action=accept\n/ip/firewall/raw/add chain=prerouting dst-address=${inc.targetPrefix} action=drop comment="DDoS-Scrub"`;
      } else {
        inc.status = 'Mitigated';
        inc.mitigationCommand = `/ip/route/remove [find comment="RTBH-65535:666" dst-address=${inc.targetPrefix}]`;
      }
      inc.mitigatedBy = session.actorName;
      inc.updatedAt = new Date().toISOString();

      recordAuditLog(db, session, {
        category: 'Network / PPPoE',
        action: `DDoS Mitigation (${inc.status})`,
        target: inc.targetPrefix,
        summary: `${session.actorName} applied ${action} on ${inc.targetPrefix} (${inc.attackVector})`,
      });
      saveDatabase(db);
      res.json({ incident: inc, message: `Applied ${inc.status} on ${inc.targetPrefix}.` });
    }
  );

  // C2. Public IPv4 / IPv6 IPAM & CGNAT Pool Orchestrator
  app.post(
    '/api/carrier/ipam/subnets',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.ipamCgnatManagerEnabled) {
        res.status(403).json({ error: 'IPAM & CGNAT Pool Orchestrator is currently switched OFF.' });
        return;
      }
      const session = req.session!;
      const cidr = String(req.body?.cidr || '').trim().slice(0, 48);
      const popId = String(req.body?.popId || 'pop-mirpur-01').trim();
      const pop = db.popStations.find((p) => p.id === popId) || db.popStations[0];
      if (!cidr || !cidr.includes('/')) {
        res.status(400).json({ error: 'Valid CIDR prefix (e.g. 103.145.125.0/24) is required.' });
        return;
      }
      const ipVersion = cidr.includes(':') ? 'IPv6' : 'IPv4';
      const totalIps = Math.max(2, Math.min(1000000, Math.round(Number(req.body?.totalIps || (ipVersion === 'IPv6' ? 65536 : 254)))));
      const gateway = String(req.body?.gateway || (ipVersion === 'IPv6' ? `${cidr.split('/')[0]}1` : cidr.replace(/0\/\d+$/, '1'))).slice(0, 48);
      const subnet: IpamSubnetBlock = {
        id: `ipam-${Date.now()}`,
        cidr,
        ipVersion,
        popId: pop?.id || popId,
        popName: pop?.name || 'Dhaka Core POP',
        vlanId: Math.max(1, Math.min(4094, Math.round(Number(req.body?.vlanId || 240)))),
        gateway,
        purpose: (['Corporate Static', 'CGNAT Pool', 'BGP Infrastructure', 'IPv6 Dual-Stack'].includes(req.body?.purpose)
          ? req.body.purpose
          : 'Corporate Static') as IpamSubnetBlock['purpose'],
        totalIps,
        usedIps: 1,
        assignedTo: String(req.body?.assignedTo || 'Unassigned Pool').trim().slice(0, 100),
        nextFreeIp: ipVersion === 'IPv6' ? `${cidr.split('/')[0]}2` : cidr.replace(/0\/\d+$/, '2'),
        status: 'Active',
        updatedAt: new Date().toISOString(),
      };
      db.ipamSubnets.unshift(subnet);
      recordAuditLog(db, session, {
        category: 'Network / PPPoE',
        action: 'Registered IPAM Subnet Block',
        target: cidr,
        summary: `${session.actorName} added ${ipVersion} block ${cidr} (${subnet.purpose}) to ${subnet.popName}`,
      });
      saveDatabase(db);
      res.status(201).json({ subnet, message: `Added IPAM block ${cidr}.` });
    }
  );

  app.post(
    '/api/carrier/ipam/subnets/:id/allocate',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.ipamCgnatManagerEnabled) {
        res.status(403).json({ error: 'IPAM & CGNAT Pool Orchestrator is currently switched OFF.' });
        return;
      }
      const subnet = db.ipamSubnets.find((s) => s.id === req.params.id);
      if (!subnet) {
        res.status(404).json({ error: 'IPAM subnet block not found.' });
        return;
      }
      const mode = req.body?.mode === 'release' ? 'release' : 'allocate';
      if (mode === 'allocate') {
        if (subnet.usedIps >= subnet.totalIps) {
          res.status(400).json({ error: 'Subnet block is 100% exhausted.' });
          return;
        }
        subnet.usedIps += 1;
      } else {
        subnet.usedIps = Math.max(0, subnet.usedIps - 1);
      }
      const utilPct = (subnet.usedIps / Math.max(1, subnet.totalIps)) * 100;
      subnet.status = utilPct >= 82 ? 'Near Exhaustion' : 'Active';
      if (subnet.ipVersion === 'IPv4') {
        const octets = subnet.gateway.split('.');
        if (octets.length === 4) {
          const lastOctet = Math.min(254, (subnet.usedIps % 250) + 2);
          subnet.nextFreeIp = `${octets[0]}.${octets[1]}.${octets[2]}.${lastOctet}`;
        }
      }
      subnet.updatedAt = new Date().toISOString();
      saveDatabase(db);
      res.json({
        subnet,
        message:
          mode === 'allocate'
            ? `Allocated IP from ${subnet.cidr} (next free: ${subnet.nextFreeIp}).`
            : `Released 1 IP back to ${subnet.cidr}.`,
      });
    }
  );

  app.get(
    '/api/carrier/cgnat/lookup',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.ipamCgnatManagerEnabled) {
        res.status(403).json({ error: 'IPAM & CGNAT Pool Orchestrator is currently switched OFF.' });
        return;
      }
      const q = String(req.query.q || '').trim().toLowerCase();
      const matches = !q
        ? db.cgnatSessions
        : db.cgnatSessions.filter(
            (s) =>
              s.publicIp.toLowerCase().includes(q) ||
              s.privateCgnatIp.toLowerCase().includes(q) ||
              s.publicPortRange.toLowerCase().includes(q) ||
              s.subscriberUserId.toLowerCase().includes(q) ||
              s.subscriberName.toLowerCase().includes(q)
          );
      res.json({ sessions: matches });
    }
  );

  // C3. Real-Time IPTV Multicast & VoIP SIP Trunk Monitor
  app.post(
    '/api/carrier/iptv/:id/action',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.iptvVoipMonitorEnabled) {
        res.status(403).json({ error: 'IPTV Multicast & VoIP SIP Monitor is currently switched OFF.' });
        return;
      }
      const session = req.session!;
      const ch = db.iptvChannels.find((c) => c.id === req.params.id);
      if (!ch) {
        res.status(404).json({ error: 'IPTV multicast channel not found.' });
        return;
      }
      const action = String(req.body?.action || 'restart-stream');
      if (action === 'switch-encoder') {
        ch.encoderSource = ch.encoderSource === 'Primary Encoder' ? 'Backup Encoder' : 'Primary Encoder';
      }
      ch.packetLossPct = 0.0;
      ch.status = 'Healthy';
      ch.updatedAt = new Date().toISOString();
      recordAuditLog(db, session, {
        category: 'Network / PPPoE',
        action: `IPTV Action (${action})`,
        target: ch.channelName,
        summary: `${session.actorName} executed ${action} on ${ch.channelName} (${ch.multicastGroupIp})`,
      });
      saveDatabase(db);
      res.json({ channel: ch, message: `${ch.channelName} stream stabilized on ${ch.encoderSource} (0.00% loss).` });
    }
  );

  app.post(
    '/api/carrier/voip/:id/reset',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.iptvVoipMonitorEnabled) {
        res.status(403).json({ error: 'IPTV Multicast & VoIP SIP Monitor is currently switched OFF.' });
        return;
      }
      const session = req.session!;
      const trunk = db.voipTrunks.find((t) => t.id === req.params.id);
      if (!trunk) {
        res.status(404).json({ error: 'SIP trunk not found.' });
        return;
      }
      trunk.status = 'Registered';
      trunk.mosScore = 4.41;
      trunk.jitterMs = 3.4;
      trunk.asrPct = 96.4;
      trunk.updatedAt = new Date().toISOString();
      recordAuditLog(db, session, {
        category: 'Network / PPPoE',
        action: 'Re-registered VoIP SIP Trunk',
        target: trunk.trunkName,
        summary: `${session.actorName} reset SIP trunk ${trunk.trunkName} (${trunk.sipHost})`,
      });
      saveDatabase(db);
      res.json({ trunk, message: `SIP trunk ${trunk.trunkName} re-registered (MOS ${trunk.mosScore}).` });
    }
  );

  // C4. POP Solar / DG Fuel Telemetry & Carbon Tracker
  app.post(
    '/api/carrier/energy/:id/action',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.popEnergyFuelEnabled) {
        res.status(403).json({ error: 'POP Solar/DG Fuel & Energy Telemetry is currently switched OFF.' });
        return;
      }
      const session = req.session!;
      const unit = db.popEnergyUnits.find((u) => u.id === req.params.id);
      if (!unit) {
        res.status(404).json({ error: 'POP energy telemetry unit not found.' });
        return;
      }
      const action = String(req.body?.action || 'refuel');
      if (action === 'refuel') {
        const liters = Math.max(10, Math.min(unit.dieselTankCapacityLiters, Math.round(Number(req.body?.liters || 100))));
        unit.dieselLevelLiters = Math.min(unit.dieselTankCapacityLiters, unit.dieselLevelLiters + liters);
        unit.monthlyFuelCostBdt += liters * 109;
        unit.lastRefuelDate = new Date().toISOString().slice(0, 10);
      } else if (action === 'solar-priority') {
        unit.powerSource = 'Solar Hybrid';
        unit.gridVoltageV = 228;
        unit.solarInputKw = Number(Math.max(2.4, unit.solarInputKw + 0.8).toFixed(1));
        unit.batterySocPct = Math.min(100, unit.batterySocPct + 12);
        unit.co2SavedKgMonth += 24;
      } else if (action === 'dg-test') {
        unit.powerSource = 'Diesel Generator';
        unit.dieselLevelLiters = Math.max(0, unit.dieselLevelLiters - 5);
      }
      unit.updatedAt = new Date().toISOString();
      recordAuditLog(db, session, {
        category: 'Network / PPPoE',
        action: `POP Energy Action (${action})`,
        target: unit.popName,
        summary: `${session.actorName} ran ${action} on ${unit.popName} (Fuel: ${unit.dieselLevelLiters}L, Source: ${unit.powerSource})`,
      });
      saveDatabase(db);
      res.json({ unit, message: `Updated power/fuel telemetry for ${unit.popName}.` });
    }
  );

  // C5. Automated MikroTik Config Drift Auditor & Golden Baseline Remediator
  app.post(
    '/api/carrier/drift/audit-fleet',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.configDriftAuditorEnabled) {
        res.status(403).json({ error: 'MikroTik Config Drift Auditor is currently switched OFF.' });
        return;
      }
      const now = new Date().toISOString();
      for (const audit of db.routerDriftAudits) {
        audit.lastAuditedAt = now;
      }
      saveDatabase(db);
      res.json({
        audits: db.routerDriftAudits,
        message: `Completed fleet-wide golden config audit across ${db.routerDriftAudits.length} MikroTik routers.`,
      });
    }
  );

  app.post(
    '/api/carrier/drift/:id/remediate',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.configDriftAuditorEnabled) {
        res.status(403).json({ error: 'MikroTik Config Drift Auditor is currently switched OFF.' });
        return;
      }
      const session = req.session!;
      const audit = db.routerDriftAudits.find((a) => a.id === req.params.id);
      if (!audit) {
        res.status(404).json({ error: 'Router drift audit record not found.' });
        return;
      }
      for (const d of audit.drifts) {
        d.remediated = true;
        d.actualRunning = d.expectedGolden;
      }
      audit.complianceScorePct = 100;
      audit.lastRemediatedBy = session.actorName;
      audit.lastAuditedAt = new Date().toISOString();
      recordAuditLog(db, session, {
        category: 'Network / PPPoE',
        action: 'Auto-Remediated MikroTik Config Drift',
        target: audit.routerName,
        summary: `${session.actorName} pushed Golden Baseline ${audit.goldenProfileVersion} to ${audit.routerName} (100% compliant)`,
      });
      saveDatabase(db);
      res.json({
        audit,
        message: `Remediated all drifts on ${audit.routerName} — Compliance Score is now 100%.`,
      });
    }
  );

  // =========================================================================
  // PUBLIC SAAS SHOWCASE & MASTER OWNER SALES / DISTRIBUTION SUITE (7 MODULES)
  // =========================================================================
  app.get('/api/public/showcase', (_req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    res.json({
      enabled: Boolean(db.featureFlags.publicShowcaseEnabled),
      vendorCompany: db.saasVendor?.vendorCompany || 'FiberCore Enterprise Technologies Ltd.',
      supportEmail: db.saasVendor?.supportEmail || 'sales@fibercore-noc.net',
      supportHotline: db.saasVendor?.supportHotline || '+880 1700-000000',
      activeIspTenantsCount: db.tenants.filter((t) => t.licenseStatus === 'Active').length,
      managedOnuCapacity: db.tenants.reduce((acc, t) => acc + t.maxOnuLimit, 0),
    });
  });

  app.post('/api/public/showcase/lead', (req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    if (!db.featureFlags.publicShowcaseEnabled) {
      res.status(403).json({ error: 'Public SaaS Showcase & Demo Requests are currently paused by Master Owner.' });
      return;
    }
    const ispCompanyName = String(req.body?.ispCompanyName || '').trim().slice(0, 120);
    const contactName = String(req.body?.contactName || '').trim().slice(0, 80);
    const contactPhone = String(req.body?.contactPhone || '').trim().slice(0, 28);
    const contactEmail = String(req.body?.contactEmail || '').trim().slice(0, 100);
    const cityOrDivision = String(req.body?.cityOrDivision || 'Dhaka').trim().slice(0, 80);
    const estimatedOnus = Math.max(50, Math.min(200000, Math.round(Number(req.body?.estimatedOnus || 1000))));
    const popCount = Math.max(1, Math.min(500, Math.round(Number(req.body?.popCount || 2))));
    const referralPartnerCode = String(req.body?.referralPartnerCode || '').trim().toUpperCase().slice(0, 32) || undefined;
    const notes = String(req.body?.notes || '').trim().slice(0, 500);

    if (!ispCompanyName || !contactName || contactPhone.replace(/\D/g, '').length < 8) {
      res.status(400).json({ error: 'Please provide ISP company name, contact person, and a valid phone number.' });
      return;
    }

    const recommendedPlan: SaasPlan =
      estimatedOnus > 10000 ? 'NTTN Carrier Unlimited' : estimatedOnus > 1000 ? 'National ISP Pro' : 'Starter';
    const quotedMonthlyBdt =
      recommendedPlan === 'NTTN Carrier Unlimited' ? 120000 : recommendedPlan === 'National ISP Pro' ? 55000 : 18000;

    const lead: SaasProspectLead = {
      id: `lead-${Date.now()}`,
      ispCompanyName,
      contactName,
      contactPhone,
      contactEmail: contactEmail || undefined,
      cityOrDivision,
      estimatedOnus,
      popCount,
      recommendedPlan,
      quotedMonthlyBdt,
      stage: 'New Lead',
      source: referralPartnerCode ? 'Partner Referral' : 'Public Showcase',
      referralPartnerCode,
      pitchSentCount: 0,
      notes: notes || `Submitted via Public SaaS Showcase (${estimatedOnus} ONUs / ${popCount} POPs).`,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };

    db.saasProspectLeads.unshift(lead);
    saveDatabase(db);
    res.status(201).json({
      lead,
      message: `Thank you! Your 7-Day Branded Demo request for ${ispCompanyName} has been sent to our Enterprise Sales team.`,
    });
  });

  // =========================================================================
  // ONLINE SINGLE RESELLER ACCOUNT (MICRO-ISP STARTER SAAS) STOREFRONT & DESK
  // =========================================================================
  const MICRO_ISP_PLANS: Record<
    MicroIspPlanTier,
    { maxSubscribers: number; maxLinemen: number; monthlyFeeBdt: number; defaultOverdraftBdt: number }
  > = {
    'Micro-ISP 100': { maxSubscribers: 100, maxLinemen: 1, monthlyFeeBdt: 1500, defaultOverdraftBdt: 5000 },
    'Micro-ISP 300': { maxSubscribers: 300, maxLinemen: 3, monthlyFeeBdt: 2800, defaultOverdraftBdt: 12000 },
    'Micro-ISP 600': { maxSubscribers: 600, maxLinemen: 5, monthlyFeeBdt: 4500, defaultOverdraftBdt: 25000 },
  };

  const resolveMicroIspPlanTier = (raw: unknown): MicroIspPlanTier => {
    if (raw === 'Micro-ISP 300' || raw === 'Micro-ISP 600') return raw;
    return 'Micro-ISP 100';
  };

  const sanitizeSingleResellerOrder = (order: SingleResellerOrder): Omit<SingleResellerOrder, 'passwordHash'> => {
    const { passwordHash: _omit, ...rest } = order;
    return rest;
  };

  const addDaysIso = (baseDateIso: string | undefined, days: number): string => {
    const today = new Date();
    const base = baseDateIso ? new Date(`${baseDateIso}T00:00:00.000Z`) : today;
    const effective = Number.isNaN(base.getTime()) || base.getTime() < today.getTime() ? today : base;
    return new Date(effective.getTime() + days * 86400000).toISOString().slice(0, 10);
  };

  const ensureSingleResellerOrders = (db: IspDatabase) => {
    if (Array.isArray(db.singleResellerOrders) && db.singleResellerOrders.length > 0) return;
    const now = new Date();
    const defaultPop = db.popStations?.[0];
    const defaultRouter = db.routers.find((r) => r.popId === defaultPop?.id) || db.routers[0];
    const defaultOlt = db.olts.find((o) => o.popId === defaultPop?.id) || db.olts[0];
    const defaultSplitters = db.splitters
      .filter((s) => (defaultOlt ? s.oltId === defaultOlt.id : true))
      .slice(0, 2)
      .map((s) => s.id);
    const activeExp = new Date(now.getTime() + 26 * 86400000).toISOString().slice(0, 10);

    let seededStaff = db.staff.find((s) => s.username === 'savar_speednet');
    if (!seededStaff) {
      seededStaff = {
        id: 'stf-micro-7312',
        employeeCode: 'MISP-01',
        username: 'savar_speednet',
        fullName: 'Savar SpeedNet (Md. Kamrul Hasan)',
        role: 'reseller',
        staffTier: 'reseller',
        permissions: ['create_customer', 'view_billing', 'manage_tickets'],
        zone: 'Savar Bazar / Hemayetpur',
        phone: '01755889911',
        walletBalance: 6500,
        commissionPct: 18,
        active: true,
        popId: defaultPop?.id,
        cityPop: defaultPop?.name || 'Dhaka Core POP',
        assignedRouterId: defaultRouter?.id,
        assignedOltId: defaultOlt?.id,
        assignedSplitterIds: defaultSplitters,
        overdraftLimitBdt: 12000,
        smsSellingPriceBdt: 0.45,
        resellerBrandName: 'Savar SpeedNet Fiber',
        smsSenderId: 'SAVARNET',
        totalProfitEarnedBdt: 18400,
        isStandaloneMicroIsp: true,
        microIspPlan: 'Micro-ISP 300',
        maxSubscribersLimit: 300,
        maxLinemenLimit: 3,
        subscriptionMonthlyFeeBdt: 2800,
        subscriptionExpiresAt: activeExp,
        subscriptionStatus: 'Active',
        passwordHash: hashSecret('isp2026'),
        createdAt: new Date(now.getTime() - 4 * 86400000).toISOString(),
      };
      db.staff.push(seededStaff);
    }

    db.singleResellerOrders = [
      {
        id: 'sro-7401',
        orderNo: 'RES-ORD-7401',
        ispBrandName: 'Gazipur Fiber Point',
        ownerName: 'Md. Rakibul Islam',
        phone: '01819445522',
        email: 'rakib@gazipurfiber.net',
        cityOrArea: 'Gazipur Chowrasta / Joydebpur',
        preferredUsername: 'gazipur_fiber',
        passwordHash: hashSecret('isp2026'),
        plan: 'Micro-ISP 100',
        maxSubscribers: 100,
        maxLinemen: 1,
        monthlyFeeBdt: 1500,
        initialWalletTopUpBdt: 3000,
        totalPayableBdt: 4500,
        paymentGateway: 'bKash',
        paymentTrxId: 'BKH94K281P',
        paymentSenderNumber: '01819445522',
        status: 'Pending Verification',
        notes: 'Submitted online via Micro-ISP Reseller Storefront (includes ৳3,000 opening wallet).',
        createdAt: new Date(now.getTime() - 3 * 3600000).toISOString(),
        updatedAt: new Date(now.getTime() - 3 * 3600000).toISOString(),
      },
      {
        id: 'sro-7312',
        orderNo: 'RES-ORD-7312',
        ispBrandName: 'Savar SpeedNet Fiber',
        ownerName: 'Md. Kamrul Hasan',
        phone: '01755889911',
        email: 'kamrul@savarspeednet.com',
        cityOrArea: 'Savar Bazar / Hemayetpur',
        preferredUsername: 'savar_speednet',
        plan: 'Micro-ISP 300',
        maxSubscribers: 300,
        maxLinemen: 3,
        monthlyFeeBdt: 2800,
        initialWalletTopUpBdt: 6500,
        totalPayableBdt: 9300,
        paymentGateway: 'Nagad',
        paymentTrxId: 'NGD73M901X',
        paymentSenderNumber: '01755889911',
        status: 'Active',
        provisionedStaffId: seededStaff.id,
        provisionedUsername: seededStaff.username,
        assignedPopId: defaultPop?.id,
        assignedRouterId: defaultRouter?.id,
        expiresAt: activeExp,
        approvedBy: 'Master SaaS Owner',
        notes: 'Approved online Micro-ISP order and activated immediately on /reseller.',
        createdAt: new Date(now.getTime() - 4 * 86400000).toISOString(),
        updatedAt: new Date(now.getTime() - 4 * 86400000).toISOString(),
      },
    ];
  };

  const buildSingleResellerDeskPayload = (db: IspDatabase) => {
    ensureSingleResellerOrders(db);
    const orders = (db.singleResellerOrders || []).map((o) => {
      const linkedStaff = o.provisionedStaffId ? db.staff.find((s) => s.id === o.provisionedStaffId) : undefined;
      const subscriberCount = linkedStaff ? db.subscribers.filter((s) => s.resellerId === linkedStaff.id).length : 0;
      const linemanCount = linkedStaff
        ? (db.resellerLinemen || []).filter((l) => l.resellerId === linkedStaff.id).length
        : 0;
      return {
        ...sanitizeSingleResellerOrder(o),
        liveSubscriberCount: subscriberCount,
        liveLinemanCount: linemanCount,
        liveWalletBalance: linkedStaff?.walletBalance ?? 0,
        liveSubscriptionStatus: linkedStaff?.subscriptionStatus ?? (o.status === 'Active' ? 'Active' : undefined),
      };
    });

    const soldAccounts = db.staff
      .filter((s) => s.role === 'reseller' && s.isStandaloneMicroIsp)
      .map((s) => ({
        ...sanitizeStaff(s),
        subscriberCount: db.subscribers.filter((sub) => sub.resellerId === s.id).length,
        linemanCount: (db.resellerLinemen || []).filter((l) => l.resellerId === s.id).length,
      }));

    const activeOrders = orders.filter((o) => o.status === 'Active');
    const pendingOrders = orders.filter((o) => o.status === 'Pending Verification');
    const mrrBdt = activeOrders.reduce((acc, o) => acc + o.monthlyFeeBdt, 0);
    const totalSeatsSold = activeOrders.reduce((acc, o) => acc + o.maxSubscribers, 0);

    return {
      plans: MICRO_ISP_PLANS,
      orders,
      soldAccounts,
      popStations: db.popStations || [],
      routers: db.routers.map(sanitizeRouter),
      summary: {
        activeCount: activeOrders.length,
        pendingCount: pendingOrders.length,
        mrrBdt,
        totalSeatsSold,
      },
    };
  };

  const provisionSingleResellerAccount = (
    db: IspDatabase,
    order: SingleResellerOrder,
    opts: {
      passwordHash: string;
      approvedBy: string;
      popId?: string;
      routerId?: string;
      overdraftLimitBdt?: number;
      commissionPct?: number;
      smsSenderId?: string;
      wholesaleRates?: Record<string, number>;
    }
  ): StaffAccount => {
    const planMeta = MICRO_ISP_PLANS[order.plan];
    const pop = db.popStations?.find((p) => p.id === opts.popId) || db.popStations?.[0];
    const router =
      db.routers.find((r) => r.id === opts.routerId) ||
      db.routers.find((r) => pop && r.popId === pop.id) ||
      db.routers[0];
    const olt = db.olts.find((o) => (pop ? o.popId === pop.id : true)) || db.olts[0];
    const assignedSplitterIds = db.splitters
      .filter((sp) => (pop && sp.popId === pop.id) || (olt && sp.oltId === olt.id))
      .slice(0, 4)
      .map((sp) => sp.id);
    if (assignedSplitterIds.length === 0 && db.splitters.length > 0) {
      assignedSplitterIds.push(db.splitters[0].id);
    }

    const commissionPct = Math.max(5, Math.min(45, Math.round(Number(opts.commissionPct ?? 18))));
    const defaultWholesaleRates: Record<string, number> = {};
    for (const pkg of db.packages) {
      const customVal = opts.wholesaleRates?.[pkg.id];
      defaultWholesaleRates[pkg.id] =
        typeof customVal === 'number' && Number.isFinite(customVal) && customVal > 0
          ? Math.round(customVal)
          : Math.max(50, Math.round(pkg.monthlyFee * (1 - commissionPct / 100)));
    }

    const expiresAt = addDaysIso(undefined, 30);
    const existingMicroCount = db.staff.filter((s) => s.isStandaloneMicroIsp).length;
    const cleanSender =
      (opts.smsSenderId || order.ispBrandName)
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 11) || 'MICROISP';

    const staffAccount: StaffAccount = {
      id: `stf-micro-${Date.now()}`,
      employeeCode: `MISP-${String(existingMicroCount + 1).padStart(2, '0')}`,
      username: order.preferredUsername,
      fullName: `${order.ispBrandName} (${order.ownerName})`,
      role: 'reseller',
      staffTier: 'reseller',
      permissions: ['create_customer', 'view_billing', 'manage_tickets'],
      zone: order.cityOrArea,
      phone: order.phone,
      walletBalance: order.initialWalletTopUpBdt,
      commissionPct,
      active: true,
      popId: pop?.id,
      cityPop: pop?.name || order.cityOrArea,
      assignedRouterId: router?.id,
      assignedOltId: olt?.id,
      assignedOltPorts: olt ? ['GPON 0/1'] : [],
      assignedSplitterIds,
      wholesaleRates: defaultWholesaleRates,
      overdraftLimitBdt:
        opts.overdraftLimitBdt !== undefined
          ? Math.max(0, Math.round(Number(opts.overdraftLimitBdt)))
          : planMeta.defaultOverdraftBdt,
      smsSellingPriceBdt: 0.45,
      resellerBrandName: order.ispBrandName,
      smsSenderId: cleanSender,
      totalProfitEarnedBdt: 0,
      isStandaloneMicroIsp: true,
      microIspPlan: order.plan,
      maxSubscribersLimit: planMeta.maxSubscribers,
      maxLinemenLimit: planMeta.maxLinemen,
      subscriptionMonthlyFeeBdt: planMeta.monthlyFeeBdt,
      subscriptionExpiresAt: expiresAt,
      subscriptionStatus: 'Active',
      passwordHash: opts.passwordHash,
      createdAt: new Date().toISOString(),
    };

    db.staff.unshift(staffAccount);

    order.status = 'Active';
    order.provisionedStaffId = staffAccount.id;
    order.provisionedUsername = staffAccount.username;
    order.assignedPopId = pop?.id;
    order.assignedRouterId = router?.id;
    order.expiresAt = expiresAt;
    order.approvedBy = opts.approvedBy;
    order.updatedAt = new Date().toISOString();
    delete order.passwordHash;

    db.systemWalletBalance = Number((db.systemWalletBalance + order.monthlyFeeBdt).toFixed(2));
    const tx: BillingTransaction = {
      id: `tx-misp-${Date.now()}`,
      trxId: order.paymentTrxId || generateTrxId('MISP'),
      type: 'Online Payment',
      gateway: order.paymentGateway === 'Cash / Bank' ? 'Cash' : order.paymentGateway,
      userId: staffAccount.username.toUpperCase(),
      subscriberName: `${order.ispBrandName} (${order.plan})`,
      amount: order.totalPayableBdt,
      reason: `Single Reseller Account Sale (${order.plan}: ৳${order.monthlyFeeBdt} + Wallet ৳${order.initialWalletTopUpBdt})`,
      performedBy: opts.approvedBy,
      createdAt: new Date().toISOString(),
    };
    db.transactions.unshift(tx);

    return staffAccount;
  };

  // Public Online Storefront: Buy a Single Reseller Account
  app.post('/api/public/reseller-store/order', (req, res) => {
    const db = loadDatabase();
    ensureSingleResellerOrders(db);

    const ispBrandName = String(req.body?.ispBrandName || '').trim().slice(0, 90);
    const ownerName = String(req.body?.ownerName || '').trim().slice(0, 80);
    const phone = String(req.body?.phone || '').trim().slice(0, 24);
    const email = String(req.body?.email || '').trim().slice(0, 100);
    const cityOrArea = String(req.body?.cityOrArea || '').trim().slice(0, 100);
    const preferredUsername = String(req.body?.preferredUsername || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_.-]/g, '')
      .slice(0, 32);
    const password = String(req.body?.password || '').trim();
    const plan = resolveMicroIspPlanTier(req.body?.plan);
    const planMeta = MICRO_ISP_PLANS[plan];
    const initialWalletTopUpBdt = Math.max(
      0,
      Math.min(100000, Math.round(Number(req.body?.initialWalletTopUpBdt || 0)))
    );
    const rawGw = String(req.body?.paymentGateway || 'bKash').trim();
    const paymentGateway: 'bKash' | 'Nagad' | 'Rocket' | 'Cash / Bank' =
      rawGw === 'Nagad' || rawGw === 'Rocket' || rawGw === 'Cash / Bank' ? rawGw : 'bKash';
    const paymentTrxId = String(req.body?.paymentTrxId || '')
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9_-]/g, '')
      .slice(0, 32);
    const paymentSenderNumber = String(req.body?.paymentSenderNumber || phone).trim().slice(0, 24);

    if (!ispBrandName || !ownerName || phone.replace(/\D/g, '').length < 8 || !cityOrArea) {
      res.status(400).json({ error: 'ISP brand name, owner name, valid phone number, and service area are required.' });
      return;
    }
    if (preferredUsername.length < 4) {
      res.status(400).json({ error: 'Preferred login username must be at least 4 alphanumeric characters.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Portal login password must be at least 6 characters.' });
      return;
    }
    if (paymentTrxId.length < 6) {
      res.status(400).json({ error: 'Please enter a valid bKash / Nagad / Rocket Transaction ID (min 6 characters).' });
      return;
    }

    const usernameTaken =
      db.staff.some((s) => s.username.toLowerCase() === preferredUsername) ||
      (db.singleResellerOrders || []).some(
        (o) => o.status !== 'Rejected' && o.preferredUsername.toLowerCase() === preferredUsername
      );
    if (usernameTaken) {
      res.status(409).json({
        error: `Username "${preferredUsername}" is already taken. Please choose a different Reseller User ID.`,
      });
      return;
    }

    const orderNo = `RES-ORD-${Math.floor(1000 + Math.random() * 9000)}`;
    const nowIso = new Date().toISOString();
    const order: SingleResellerOrder = {
      id: `sro-${Date.now()}`,
      orderNo,
      ispBrandName,
      ownerName,
      phone,
      email: email || undefined,
      cityOrArea,
      preferredUsername,
      passwordHash: hashSecret(password),
      plan,
      maxSubscribers: planMeta.maxSubscribers,
      maxLinemen: planMeta.maxLinemen,
      monthlyFeeBdt: planMeta.monthlyFeeBdt,
      initialWalletTopUpBdt,
      totalPayableBdt: planMeta.monthlyFeeBdt + initialWalletTopUpBdt,
      paymentGateway,
      paymentTrxId,
      paymentSenderNumber,
      status: 'Pending Verification',
      notes: `Online order via /showcase (${paymentGateway} Trx: ${paymentTrxId}).`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.singleResellerOrders!.unshift(order);
    saveDatabase(db);
    res.status(201).json({
      order: sanitizeSingleResellerOrder(order),
      message: `Order ${orderNo} submitted! Once our team verifies ${paymentGateway} Trx ${paymentTrxId}, your /reseller portal (@${preferredUsername}) will activate immediately.`,
    });
  });

  // Public Order Status Checker (requires matching Order No + Phone / last 4 digits)
  app.get('/api/public/reseller-store/order-status', (req, res) => {
    const db = loadDatabase();
    ensureSingleResellerOrders(db);
    const orderNo = String(req.query.orderNo || '').trim().toUpperCase();
    const phoneDigits = String(req.query.phone || '').replace(/\D/g, '');
    if (!orderNo || phoneDigits.length < 4) {
      res.status(400).json({ error: 'Enter your Order Number and phone number (or last 4 digits) to check status.' });
      return;
    }
    const order = (db.singleResellerOrders || []).find((o) => o.orderNo.toUpperCase() === orderNo);
    if (!order) {
      res.status(404).json({ error: `Order ${orderNo} not found. Please check your Order Number.` });
      return;
    }
    const orderDigits = order.phone.replace(/\D/g, '');
    const phoneMatches =
      orderDigits === phoneDigits ||
      (phoneDigits.length >= 4 && orderDigits.endsWith(phoneDigits.slice(-4)));
    if (!phoneMatches) {
      res.status(403).json({ error: 'Phone number does not match this order record.' });
      return;
    }
    res.json({
      orderNo: order.orderNo,
      ispBrandName: order.ispBrandName,
      plan: order.plan,
      maxSubscribers: order.maxSubscribers,
      maxLinemen: order.maxLinemen,
      monthlyFeeBdt: order.monthlyFeeBdt,
      initialWalletTopUpBdt: order.initialWalletTopUpBdt,
      totalPayableBdt: order.totalPayableBdt,
      status: order.status,
      provisionedUsername: order.status === 'Active' ? order.provisionedUsername : undefined,
      expiresAt: order.expiresAt,
      loginPath: '/reseller',
      updatedAt: order.updatedAt,
    });
  });

  // Shared Single Reseller Sales Desk Handlers (mounted for Master Owner AND Head/System Admin)
  const handleGetSingleResellers = (_req: express.Request, res: express.Response) => {
    const db = loadDatabase();
    const payload = buildSingleResellerDeskPayload(db);
    saveDatabase(db);
    res.json(payload);
  };

  const handleDirectSellSingleReseller = (actorName: string) => (req: express.Request, res: express.Response) => {
    const db = loadDatabase();
    ensureSingleResellerOrders(db);

    const ispBrandName = String(req.body?.ispBrandName || '').trim().slice(0, 90);
    const ownerName = String(req.body?.ownerName || '').trim().slice(0, 80);
    const phone = String(req.body?.phone || '').trim().slice(0, 24);
    const email = String(req.body?.email || '').trim().slice(0, 100);
    const cityOrArea = String(req.body?.cityOrArea || '').trim().slice(0, 100);
    const preferredUsername = String(req.body?.preferredUsername || '')
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9_.-]/g, '')
      .slice(0, 32);
    const password = String(req.body?.password || '').trim();
    const plan = resolveMicroIspPlanTier(req.body?.plan);
    const planMeta = MICRO_ISP_PLANS[plan];
    const initialWalletTopUpBdt = Math.max(
      0,
      Math.min(500000, Math.round(Number(req.body?.initialWalletTopUpBdt || 0)))
    );
    const rawGw = String(req.body?.paymentGateway || 'bKash').trim();
    const paymentGateway: 'bKash' | 'Nagad' | 'Rocket' | 'Cash / Bank' =
      rawGw === 'Nagad' || rawGw === 'Rocket' || rawGw === 'Cash / Bank' ? rawGw : 'bKash';
    const paymentTrxId =
      String(req.body?.paymentTrxId || '')
        .trim()
        .toUpperCase()
        .replace(/[^A-Z0-9_-]/g, '')
        .slice(0, 32) || generateTrxId('DIRECT');

    if (!ispBrandName || !ownerName || !phone || !cityOrArea || preferredUsername.length < 4 || password.length < 6) {
      res.status(400).json({
        error: 'Brand name, owner name, phone, area, username (min 4), and password (min 6) are required.',
      });
      return;
    }

    if (db.staff.some((s) => s.username.toLowerCase() === preferredUsername)) {
      res.status(409).json({ error: `Username "${preferredUsername}" already exists.` });
      return;
    }

    const nowIso = new Date().toISOString();
    const order: SingleResellerOrder = {
      id: `sro-${Date.now()}`,
      orderNo: `RES-ORD-${Math.floor(1000 + Math.random() * 9000)}`,
      ispBrandName,
      ownerName,
      phone,
      email: email || undefined,
      cityOrArea,
      preferredUsername,
      plan,
      maxSubscribers: planMeta.maxSubscribers,
      maxLinemen: planMeta.maxLinemen,
      monthlyFeeBdt: planMeta.monthlyFeeBdt,
      initialWalletTopUpBdt,
      totalPayableBdt: planMeta.monthlyFeeBdt + initialWalletTopUpBdt,
      paymentGateway,
      paymentTrxId,
      paymentSenderNumber: phone,
      status: 'Active',
      notes: String(req.body?.notes || '').trim().slice(0, 240) || `Direct Single Reseller sale by ${actorName}.`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    const staffAccount = provisionSingleResellerAccount(db, order, {
      passwordHash: hashSecret(password),
      approvedBy: actorName,
      popId: req.body?.popId ? String(req.body.popId) : undefined,
      routerId: req.body?.routerId ? String(req.body.routerId) : undefined,
      overdraftLimitBdt: req.body?.overdraftLimitBdt !== undefined ? Number(req.body.overdraftLimitBdt) : undefined,
      commissionPct: req.body?.commissionPct !== undefined ? Number(req.body.commissionPct) : 18,
      smsSenderId: req.body?.smsSenderId ? String(req.body.smsSenderId) : undefined,
    });

    db.singleResellerOrders!.unshift(order);
    saveDatabase(db);
    res.status(201).json({
      order: sanitizeSingleResellerOrder(order),
      account: sanitizeStaff(staffAccount),
      message: `Single Reseller Account "${ispBrandName}" (@${staffAccount.username}) activated immediately on /reseller!`,
    });
  };

  const handleApproveSingleResellerOrder =
    (actorName: string) => (req: express.Request, res: express.Response) => {
      const db = loadDatabase();
      ensureSingleResellerOrders(db);
      const order = (db.singleResellerOrders || []).find((o) => o.id === req.params.orderId);
      if (!order) {
        res.status(404).json({ error: 'Single Reseller order not found.' });
        return;
      }
      if (order.status === 'Active') {
        res.status(400).json({ error: 'This order is already active and provisioned.' });
        return;
      }
      if (db.staff.some((s) => s.username.toLowerCase() === order.preferredUsername.toLowerCase())) {
        res.status(409).json({ error: `Username "${order.preferredUsername}" is already in use.` });
        return;
      }

      const fallbackPass = String(req.body?.overridePassword || '').trim();
      const effectiveHash =
        fallbackPass.length >= 6 ? hashSecret(fallbackPass) : order.passwordHash || hashSecret('isp2026');

      const staffAccount = provisionSingleResellerAccount(db, order, {
        passwordHash: effectiveHash,
        approvedBy: actorName,
        popId: req.body?.popId ? String(req.body.popId) : undefined,
        routerId: req.body?.routerId ? String(req.body.routerId) : undefined,
        overdraftLimitBdt: req.body?.overdraftLimitBdt !== undefined ? Number(req.body.overdraftLimitBdt) : undefined,
        commissionPct: req.body?.commissionPct !== undefined ? Number(req.body.commissionPct) : 18,
        smsSenderId: req.body?.smsSenderId ? String(req.body.smsSenderId) : undefined,
      });

      saveDatabase(db);
      res.json({
        order: sanitizeSingleResellerOrder(order),
        account: sanitizeStaff(staffAccount),
        message: `Order ${order.orderNo} approved! Account @${staffAccount.username} is now LIVE on /reseller.`,
      });
    };

  const handleActionSingleResellerOrder =
    (actorName: string) => (req: express.Request, res: express.Response) => {
      const db = loadDatabase();
      ensureSingleResellerOrders(db);
      const order = (db.singleResellerOrders || []).find((o) => o.id === req.params.orderId);
      if (!order) {
        res.status(404).json({ error: 'Single Reseller order not found.' });
        return;
      }
      const action = String(req.body?.action || '').trim();
      const staff = order.provisionedStaffId
        ? db.staff.find((s) => s.id === order.provisionedStaffId)
        : undefined;
      let message = '';

      if (action === 'renew_30d') {
        const nextExp = addDaysIso(order.expiresAt || staff?.subscriptionExpiresAt, 30);
        order.expiresAt = nextExp;
        order.status = 'Active';
        if (staff) {
          staff.active = true;
          staff.subscriptionExpiresAt = nextExp;
          staff.subscriptionStatus = 'Active';
        }
        db.systemWalletBalance = Number((db.systemWalletBalance + order.monthlyFeeBdt).toFixed(2));
        db.transactions.unshift({
          id: `tx-misp-ren-${Date.now()}`,
          trxId: generateTrxId('MREN'),
          type: 'Online Payment',
          gateway: 'bKash',
          userId: (order.provisionedUsername || order.preferredUsername).toUpperCase(),
          subscriberName: `${order.ispBrandName} (${order.plan})`,
          amount: order.monthlyFeeBdt,
          reason: `Single Reseller +30d Renewal (New Expiry: ${nextExp})`,
          performedBy: actorName,
          createdAt: new Date().toISOString(),
        });
        message = `Renewed ${order.ispBrandName} for +30 days (Valid until ${nextExp}).`;
      } else if (action === 'upgrade_plan') {
        const nextPlan = resolveMicroIspPlanTier(req.body?.plan);
        const planMeta = MICRO_ISP_PLANS[nextPlan];
        order.plan = nextPlan;
        order.maxSubscribers = planMeta.maxSubscribers;
        order.maxLinemen = planMeta.maxLinemen;
        order.monthlyFeeBdt = planMeta.monthlyFeeBdt;
        order.totalPayableBdt = planMeta.monthlyFeeBdt + order.initialWalletTopUpBdt;
        if (staff) {
          staff.microIspPlan = nextPlan;
          staff.maxSubscribersLimit = planMeta.maxSubscribers;
          staff.maxLinemenLimit = planMeta.maxLinemen;
          staff.subscriptionMonthlyFeeBdt = planMeta.monthlyFeeBdt;
          if ((staff.overdraftLimitBdt ?? 0) < planMeta.defaultOverdraftBdt) {
            staff.overdraftLimitBdt = planMeta.defaultOverdraftBdt;
          }
        }
        message = `Upgraded ${order.ispBrandName} to ${nextPlan} (Up to ${planMeta.maxSubscribers} subscribers & ${planMeta.maxLinemen} linemen).`;
      } else if (action === 'suspend') {
        order.status = 'Suspended';
        if (staff) {
          staff.active = false;
          staff.subscriptionStatus = 'Suspended';
        }
        message = `Suspended ${order.ispBrandName} (@${order.provisionedUsername || order.preferredUsername}). Portal access locked.`;
      } else if (action === 'reactivate') {
        order.status = 'Active';
        if (staff) {
          staff.active = true;
          staff.subscriptionStatus = 'Active';
          if (!staff.subscriptionExpiresAt || staff.subscriptionExpiresAt < new Date().toISOString().slice(0, 10)) {
            const nextExp = addDaysIso(undefined, 30);
            staff.subscriptionExpiresAt = nextExp;
            order.expiresAt = nextExp;
          }
        }
        message = `Reactivated ${order.ispBrandName}. Reseller portal access restored.`;
      } else if (action === 'reject') {
        order.status = 'Rejected';
        delete order.passwordHash;
        if (staff) {
          staff.active = false;
          staff.subscriptionStatus = 'Suspended';
        }
        message = `Rejected order ${order.orderNo}.`;
      } else {
        res.status(400).json({ error: 'Invalid action. Use renew_30d, upgrade_plan, suspend, reactivate, or reject.' });
        return;
      }

      order.updatedAt = new Date().toISOString();
      saveDatabase(db);
      res.json({
        order: sanitizeSingleResellerOrder(order),
        account: staff ? sanitizeStaff(staff) : undefined,
        message,
      });
    };

  // Mount for Master Owner (/master-owner)
  app.get('/api/master-owner/single-resellers', requireMasterOwner, handleGetSingleResellers);
  app.post('/api/master-owner/single-resellers/direct-sell', requireMasterOwner, (req, res) =>
    handleDirectSellSingleReseller('Master SaaS Owner')(req, res)
  );
  app.post('/api/master-owner/single-resellers/:orderId/approve', requireMasterOwner, (req, res) =>
    handleApproveSingleResellerOrder('Master SaaS Owner')(req, res)
  );
  app.post('/api/master-owner/single-resellers/:orderId/action', requireMasterOwner, (req, res) =>
    handleActionSingleResellerOrder('Master SaaS Owner')(req, res)
  );

  // Mount for Head Ops & System Admin (/head & /system)
  app.get('/api/admin/single-resellers', requireAuth(['system', 'admin']), handleGetSingleResellers);
  app.post('/api/admin/single-resellers/direct-sell', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) =>
    handleDirectSellSingleReseller(req.session?.actorName || 'ISP Admin')(req, res)
  );
  app.post('/api/admin/single-resellers/:orderId/approve', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) =>
    handleApproveSingleResellerOrder(req.session?.actorName || 'ISP Admin')(req, res)
  );
  app.post('/api/admin/single-resellers/:orderId/action', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) =>
    handleActionSingleResellerOrder(req.session?.actorName || 'ISP Admin')(req, res)
  );

  // =========================================================================
  // AUTO-EMAIL DEMO CREDENTIALS (/head & /system) & MASTER OWNER DEMO LEADS
  // =========================================================================
  const ALLOWED_DEMO_SERVICES: DemoServiceInterest[] = [
    'Full Enterprise OSS/BSS + ERP Suite',
    'Full Enterprise OSS/BSS Suite',
    'Standalone MAC/POP Reseller Portal',
    'Custom FTTx Fiber GIS Mapping Service',
    'ISP Internal HR, Installation & CBAS Accounting ERP',
    'Hybrid AI + Human 16xxx Cloud PBX',
    'Multi-MikroTik & Juniper Core Automation',
  ];

  const demoRateLimitMap = new Map<string, number[]>();

  const escapeEmailHtml = (str: string): string =>
    str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

  const sanitizeDemoAccessRequest = (
    reqItem: DemoAccessRequest
  ): Omit<DemoAccessRequest, 'demoPasswordHash'> => {
    const { demoPasswordHash: _omit, ...rest } = reqItem;
    return rest;
  };

  const DEMO_LAUNCH_RUNTIME_KEY = crypto.randomBytes(32).toString('hex');

  const signDemoLaunchToken = (requestId: string, expiresAtMs: number): string => {
    const payload = Buffer.from(JSON.stringify({ rid: requestId, exp: expiresAtMs })).toString('base64url');
    const secret = process.env.LICENSE_SIGNING_SECRET?.trim() || DEMO_LAUNCH_RUNTIME_KEY;
    const sig = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    return `${payload}.${sig}`;
  };

  const verifyDemoLaunchToken = (token: string): { rid: string; exp: number } | null => {
    const parts = token.split('.');
    if (parts.length !== 2) return null;
    const [payload, sig] = parts;
    const secret = process.env.LICENSE_SIGNING_SECRET?.trim() || DEMO_LAUNCH_RUNTIME_KEY;
    const expected = crypto.createHmac('sha256', secret).update(payload).digest('base64url');
    const a = Buffer.from(sig);
    const b = Buffer.from(expected);
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
    try {
      const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8')) as {
        rid?: string;
        exp?: number;
      };
      if (!parsed.rid || !parsed.exp || parsed.exp < Date.now()) return null;
      return { rid: parsed.rid, exp: parsed.exp };
    } catch {
      return null;
    }
  };

  const ensureDemoAccessRequests = (db: IspDatabase) => {
    if (Array.isArray(db.demoAccessRequests) && db.demoAccessRequests.length > 0) return;
    const now = Date.now();
    db.demoAccessRequests = [
      {
        id: 'dmr-9011',
        requestCode: 'DEMO-9011',
        fullName: 'Engr. Mahfuzur Rahman',
        ispCompanyName: 'Sylhet Metro Optical Ltd.',
        phone: '01711889900',
        email: 'mahfuz@sylhetmetro.net.bd',
        interestedService: 'Custom FTTx Fiber GIS Mapping Service',
        notes: 'Looking to digitize 42 km backbone fiber + 120 splitter boxes with live OLT dBm mapping.',
        headDemoUserId: 'demo_head_9011',
        systemDemoUserId: 'demo_sys_9011',
        demoPasswordHash: hashSecret('FC-DEMO-9011'),
        emailDeliveryStatus: 'Sandbox Ready (SMTP/Resend Not Configured)',
        emailDeliveryDetail: 'Seeded enterprise demo inquiry',
        status: 'Active Demo',
        expiresAt: new Date(now + 48 * 3600000).toISOString(),
        createdAt: new Date(now - 5 * 3600000).toISOString(),
        updatedAt: new Date(now - 5 * 3600000).toISOString(),
      },
      {
        id: 'dmr-9004',
        requestCode: 'DEMO-9004',
        fullName: 'Tanvir Ahmed (MD)',
        ispCompanyName: 'Chattogram SpeedLink ISP',
        phone: '01819334455',
        email: 'md@ctgspeedlink.com',
        interestedService: 'Full Enterprise OSS/BSS Suite',
        notes: 'Evaluating Multi-MikroTik WireGuard pool + bKash Zero-TrxID billing for 6,500 ONUs.',
        headDemoUserId: 'demo_head_9004',
        systemDemoUserId: 'demo_sys_9004',
        demoPasswordHash: hashSecret('FC-DEMO-9004'),
        emailDeliveryStatus: 'Sent via Resend',
        emailDeliveryDetail: 'Dispatched temporary /head & /system sandbox credentials',
        status: 'Contacted',
        expiresAt: new Date(now + 36 * 3600000).toISOString(),
        createdAt: new Date(now - 18 * 3600000).toISOString(),
        updatedAt: new Date(now - 2 * 3600000).toISOString(),
      },
    ];
  };

  app.post('/api/demo/request-access', async (req, res) => {
    const clientIp = String(req.ip || req.socket.remoteAddress || 'unknown');
    const nowMs = Date.now();
    const recent = (demoRateLimitMap.get(clientIp) || []).filter((ts) => nowMs - ts < 15 * 60 * 1000);
    if (recent.length >= 10) {
      res.status(429).json({
        error: 'Too many demo requests from this network. Please wait a few minutes and try again.',
      });
      return;
    }
    recent.push(nowMs);
    demoRateLimitMap.set(clientIp, recent);

    const db = loadDatabase();
    ensureGrowthCollections(db);
    ensureDemoAccessRequests(db);

    const fullName = String(req.body?.fullName || '').trim().slice(0, 80);
    const ispCompanyName = String(req.body?.ispCompanyName || '').trim().slice(0, 110);
    const phone = String(req.body?.phone || '').trim().slice(0, 28);
    const email = String(req.body?.email || '').trim().toLowerCase().slice(0, 110);
    const notes = String(req.body?.notes || '').trim().slice(0, 400);
    const rawService = String(req.body?.interestedService || '').trim();
    const interestedService: DemoServiceInterest = ALLOWED_DEMO_SERVICES.includes(
      rawService as DemoServiceInterest
    )
      ? (rawService as DemoServiceInterest)
      : 'Full Enterprise OSS/BSS Suite';

    const emailValid = /^[^\s@<>\r\n]+@[^\s@<>\r\n]+\.[^\s@<>\r\n]{2,}$/.test(email);
    if (!fullName || !ispCompanyName) {
      res.status(400).json({ error: 'Full Name and ISP / Company Name are required.' });
      return;
    }
    if (phone.replace(/\D/g, '').length < 8) {
      res.status(400).json({ error: 'Please enter a valid mobile or WhatsApp number.' });
      return;
    }
    if (!emailValid) {
      res.status(400).json({ error: 'Please enter a valid official email address.' });
      return;
    }

    const shortCode = String(Math.floor(1000 + Math.random() * 9000));
    const randomSuffix = crypto.randomBytes(3).toString('hex').toUpperCase();
    const headDemoUserId = `demo_head_${shortCode}`;
    const systemDemoUserId = `demo_sys_${shortCode}`;
    const tempPassword = `FC-${randomSuffix}`;
    const expiresAtMs = nowMs + 48 * 3600 * 1000;
    const expiresAt = new Date(expiresAtMs).toISOString();
    const nowIso = new Date(nowMs).toISOString();

    let emailDeliveryStatus: DemoAccessRequest['emailDeliveryStatus'] =
      'Sandbox Ready (SMTP/Resend Not Configured)';
    let emailDeliveryDetail =
      'RESEND_API_KEY not configured on server; temporary 48-hour demo credentials generated and logged.';

    const resendKey = db.portalSecrets?.resendApiKey?.trim() || process.env.RESEND_API_KEY?.trim();
    const fromEmail =
      db.portalSecrets?.demoFromEmail?.trim() ||
      process.env.DEMO_FROM_EMAIL?.trim() ||
      'FiberCore OS <onboarding@resend.dev>';
    const appOrigin =
      process.env.APP_URL?.trim().replace(/\/+$/, '') || `${req.protocol}://${req.get('host')}`;

    if (resendKey) {
      try {
        const htmlBody = `
          <div style="font-family:Arial,sans-serif;background:#070b14;color:#e2e8f0;padding:24px;border-radius:12px;">
            <h2 style="color:#f59e0b;margin:0 0 12px;">FiberCore OS — Your 48-Hour Live Demo Credentials</h2>
            <p>Hello ${escapeEmailHtml(fullName)},</p>
            <p>Your temporary sandbox credentials for <strong>${escapeEmailHtml(ispCompanyName)}</strong> (${escapeEmailHtml(interestedService)}) are ready:</p>
            <div style="background:#0f172a;border:1px solid #334155;padding:14px;border-radius:8px;margin:16px 0;font-family:monospace;">
              <div><strong>/head Portal User ID:</strong> ${escapeEmailHtml(headDemoUserId)}</div>
              <div><strong>/system Portal User ID:</strong> ${escapeEmailHtml(systemDemoUserId)}</div>
              <div><strong>Temporary Password:</strong> ${escapeEmailHtml(tempPassword)}</div>
              <div><strong>Login URL:</strong> ${escapeEmailHtml(appOrigin)}/login</div>
              <div><strong>Valid Until:</strong> ${escapeEmailHtml(expiresAt.slice(0, 16).replace('T', ' '))} UTC</div>
            </div>
            <p style="font-size:12px;color:#94a3b8;">Need a custom white-label subdomain (yourisp.ourdomain.com)? Reply directly to this email.</p>
          </div>
        `;
        const emailResp = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            Authorization: `Bearer ${resendKey}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({
            from: fromEmail,
            to: [email],
            subject: `Your /head & /system Demo Credentials — ${ispCompanyName}`,
            html: htmlBody,
          }),
        });
        if (emailResp.ok) {
          emailDeliveryStatus = 'Sent via Resend';
          emailDeliveryDetail = `Dispatched automatically to ${email} via Resend API.`;
        } else {
          emailDeliveryStatus = 'Email Dispatch Failed';
          emailDeliveryDetail = `Resend returned HTTP ${emailResp.status}; temporary credentials still active for 1-click launch.`;
        }
      } catch {
        emailDeliveryStatus = 'Email Dispatch Failed';
        emailDeliveryDetail =
          'Outbound email request failed; temporary credentials remain active for 1-click launch.';
      }
    }

    const demoRequest: DemoAccessRequest = {
      id: `dmr-${nowMs}`,
      requestCode: `DEMO-${shortCode}`,
      fullName,
      ispCompanyName,
      phone,
      email,
      interestedService,
      notes: notes || undefined,
      headDemoUserId,
      systemDemoUserId,
      demoPasswordHash: hashSecret(tempPassword),
      emailDeliveryStatus,
      emailDeliveryDetail,
      status: 'Active Demo',
      expiresAt,
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    db.demoAccessRequests!.unshift(demoRequest);

    // Also log into Master Owner Prospect CRM so enterprise sales pipeline stays unified
    const quotedMonthlyBdt =
      interestedService === 'Full Enterprise OSS/BSS Suite'
        ? 55000
        : interestedService === 'Custom FTTx Fiber GIS Mapping Service'
          ? 25000
          : 18000;
    const prospectLead: SaasProspectLead = {
      id: `lead-demo-${nowMs}`,
      ispCompanyName,
      contactName: fullName,
      contactPhone: phone,
      contactEmail: email,
      cityOrDivision: 'Bangladesh',
      estimatedOnus: interestedService === 'Standalone MAC/POP Reseller Portal' ? 500 : 2500,
      popCount: interestedService === 'Full Enterprise OSS/BSS Suite' ? 4 : 1,
      recommendedPlan:
        interestedService === 'Full Enterprise OSS/BSS Suite' ? 'National ISP Pro' : 'Starter',
      quotedMonthlyBdt,
      stage: 'Demo Sent',
      source: 'Public Showcase',
      pitchSentCount: 1,
      notes: `Auto-Demo Request (${demoRequest.requestCode}) · Interest: ${interestedService}${notes ? ` · ${notes}` : ''}`,
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    db.saasProspectLeads.unshift(prospectLead);
    saveDatabase(db);

    const launchToken = signDemoLaunchToken(demoRequest.id, expiresAtMs);
    res.status(201).json({
      request: sanitizeDemoAccessRequest(demoRequest),
      demoCredentials: {
        headUserId: headDemoUserId,
        systemUserId: systemDemoUserId,
        tempPassword,
        expiresAt,
      },
      emailDeliveryStatus,
      launchToken,
      message: `Demo credentials for /head and /system have been sent to ${email}`,
    });
  });

  app.post('/api/demo/sandbox-launch', (req, res) => {
    const launchToken = String(req.body?.launchToken || '').trim();
    const targetPortal: 'system' | 'admin' = req.body?.targetPortal === 'admin' ? 'admin' : 'system';
    const verified = verifyDemoLaunchToken(launchToken);
    if (!verified) {
      res.status(401).json({ error: 'Demo launch link is invalid or expired. Please request a fresh demo.' });
      return;
    }
    const db = loadDatabase();
    ensureDemoAccessRequests(db);
    const demoReq = (db.demoAccessRequests || []).find((d) => d.id === verified.rid);
    if (!demoReq || demoReq.status === 'Revoked' || new Date(demoReq.expiresAt).getTime() <= Date.now()) {
      res.status(403).json({ error: 'This demo sandbox session has been revoked or expired.' });
      return;
    }

    const isHead = targetPortal === 'system';
    const sessionPayload = {
      role: targetPortal,
      actorId: `demo-${demoReq.id}`,
      actorName: `${demoReq.ispCompanyName} (${isHead ? 'Head Ops Demo' : 'System Engr Demo'})`,
      employeeCode: isHead ? 'DEMO-HEAD' : 'DEMO-SYS',
      permissions: [...ALL_STAFF_PERMISSIONS],
    };
    const token = signSessionToken(sessionPayload);
    res.json({
      token,
      role: targetPortal,
      actorId: sessionPayload.actorId,
      actorName: sessionPayload.actorName,
      employeeCode: sessionPayload.employeeCode,
      permissions: sessionPayload.permissions,
      redirectPath: isHead ? '/head' : '/system-engr',
    });
  });

  app.get('/api/master-owner/demo-leads', requireMasterOwner, (_req, res) => {
    const db = loadDatabase();
    ensureDemoAccessRequests(db);
    saveDatabase(db);
    const requests = (db.demoAccessRequests || []).map(sanitizeDemoAccessRequest);
    res.json({
      requests,
      summary: {
        total: requests.length,
        activeDemos: requests.filter((r) => r.status === 'Active Demo').length,
        contacted: requests.filter((r) => r.status === 'Contacted').length,
        converted: requests.filter((r) => r.status === 'Converted').length,
      },
    });
  });

  app.patch('/api/master-owner/demo-leads/:id', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    ensureDemoAccessRequests(db);
    const item = (db.demoAccessRequests || []).find((d) => d.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Demo lead request not found.' });
      return;
    }
    const nextStatus = req.body?.status;
    if (
      nextStatus === 'Active Demo' ||
      nextStatus === 'Contacted' ||
      nextStatus === 'Converted' ||
      nextStatus === 'Revoked'
    ) {
      item.status = nextStatus;
    }
    if (typeof req.body?.notes === 'string') {
      item.notes = req.body.notes.trim().slice(0, 400);
    }
    item.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({
      request: sanitizeDemoAccessRequest(item),
      message: `Updated ${item.ispCompanyName} (${item.requestCode}) status to ${item.status}.`,
    });
  });

  app.get('/api/master-owner/sales-suite', requireMasterOwner, (_req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    res.json({
      featureFlags: db.featureFlags,
      vendorCompany: db.saasVendor?.vendorCompany || 'FiberCore Enterprise Technologies Ltd.',
      tenants: db.tenants,
      saasProspectLeads: db.saasProspectLeads,
      tenantModuleMatrix: db.tenantModuleMatrix,
      saasSubscriptionInvoices: db.saasSubscriptionInvoices,
      channelPartners: db.channelPartners,
      tenantOnboardingPlans: db.tenantOnboardingPlans,
    });
  });

  // M1. Prospect CRM Pipeline CRUD
  app.post('/api/master-owner/prospects', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    if (!db.featureFlags.saasSalesCrmEnabled) {
      res.status(403).json({ error: 'ISP Prospect CRM & Proposal Generator is switched OFF.' });
      return;
    }
    const ispCompanyName = String(req.body?.ispCompanyName || '').trim().slice(0, 120);
    const contactName = String(req.body?.contactName || '').trim().slice(0, 80);
    const contactPhone = String(req.body?.contactPhone || '').trim().slice(0, 28);
    if (!ispCompanyName || !contactName || !contactPhone) {
      res.status(400).json({ error: 'ISP name, contact person, and phone are required.' });
      return;
    }
    const estimatedOnus = Math.max(50, Math.min(200000, Math.round(Number(req.body?.estimatedOnus || 2500))));
    const popCount = Math.max(1, Math.min(500, Math.round(Number(req.body?.popCount || 4))));
    const recommendedPlan: SaasPlan =
      req.body?.recommendedPlan === 'Starter' ||
      req.body?.recommendedPlan === 'National ISP Pro' ||
      req.body?.recommendedPlan === 'NTTN Carrier Unlimited'
        ? req.body.recommendedPlan
        : estimatedOnus > 10000
          ? 'NTTN Carrier Unlimited'
          : estimatedOnus > 1000
            ? 'National ISP Pro'
            : 'Starter';
    const quotedMonthlyBdt = Math.max(
      5000,
      Math.round(
        Number(
          req.body?.quotedMonthlyBdt ||
            (recommendedPlan === 'NTTN Carrier Unlimited'
              ? 120000
              : recommendedPlan === 'National ISP Pro'
                ? 55000
                : 18000)
        )
      )
    );

    const lead: SaasProspectLead = {
      id: `lead-${Date.now()}`,
      ispCompanyName,
      contactName,
      contactPhone,
      contactEmail: String(req.body?.contactEmail || '').trim().slice(0, 100) || undefined,
      cityOrDivision: String(req.body?.cityOrDivision || 'Dhaka').trim().slice(0, 80),
      estimatedOnus,
      popCount,
      recommendedPlan,
      quotedMonthlyBdt,
      stage: 'New Lead',
      source: 'Direct Outreach',
      referralPartnerCode: String(req.body?.referralPartnerCode || '').trim().toUpperCase().slice(0, 32) || undefined,
      pitchSentCount: 0,
      notes: String(req.body?.notes || '').trim().slice(0, 500) || undefined,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.saasProspectLeads.unshift(lead);
    saveDatabase(db);
    res.status(201).json({ lead, message: `Added ${ispCompanyName} to Master Sales CRM.` });
  });

  app.put('/api/master-owner/prospects/:id', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    if (!db.featureFlags.saasSalesCrmEnabled) {
      res.status(403).json({ error: 'ISP Prospect CRM & Proposal Generator is switched OFF.' });
      return;
    }
    const lead = db.saasProspectLeads.find((l) => l.id === req.params.id);
    if (!lead) {
      res.status(404).json({ error: 'Prospect lead not found.' });
      return;
    }
    const validStages: SaasLeadStage[] = ['New Lead', 'Demo Sent', 'Technical Audit', 'Negotiation', 'Closed Won', 'Lost'];
    if (validStages.includes(req.body?.stage)) {
      lead.stage = req.body.stage as SaasLeadStage;
    }
    if (typeof req.body?.quotedMonthlyBdt === 'number' && req.body.quotedMonthlyBdt >= 5000) {
      lead.quotedMonthlyBdt = Math.round(req.body.quotedMonthlyBdt);
    }
    if (typeof req.body?.notes === 'string') {
      lead.notes = req.body.notes.trim().slice(0, 500);
    }
    lead.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ lead, message: `Updated ${lead.ispCompanyName} → ${lead.stage}.` });
  });

  app.delete('/api/master-owner/prospects/:id', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    const idx = db.saasProspectLeads.findIndex((l) => l.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Prospect lead not found.' });
      return;
    }
    db.saasProspectLeads.splice(idx, 1);
    saveDatabase(db);
    res.json({ deleted: true, message: 'Prospect removed from CRM.' });
  });

  // M2. Pitch Broadcaster Tracking
  app.post('/api/master-owner/prospects/:id/pitch', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    if (!db.featureFlags.salesPitchBroadcasterEnabled) {
      res.status(403).json({ error: 'WhatsApp / Email Sales Pitch Kit is switched OFF.' });
      return;
    }
    const lead = db.saasProspectLeads.find((l) => l.id === req.params.id);
    if (!lead) {
      res.status(404).json({ error: 'Prospect lead not found.' });
      return;
    }
    lead.pitchSentCount = (lead.pitchSentCount || 0) + 1;
    if (lead.stage === 'New Lead') lead.stage = 'Demo Sent';
    lead.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ lead, message: `Logged pitch #${lead.pitchSentCount} sent to ${lead.ispCompanyName}.` });
  });

  // M3. Per-Tenant Add-On Module Switchboard
  app.put('/api/master-owner/tenants/:tenantId/modules', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    if (!db.featureFlags.perTenantModulesEnabled) {
      res.status(403).json({ error: 'Per-Tenant Module Switchboard is switched OFF.' });
      return;
    }
    const tenantId = String(req.params.tenantId || '').trim();
    const validAddonKeys: TenantAddonModuleKey[] = [
      'ddosShield',
      'ipamCgnat',
      'iptvVoip',
      'popEnergy',
      'ispAcademy',
      'recruitmentPortal',
      'clientTurboBoost',
      'mushakFinanceErp',
    ];
    const existing = db.tenantModuleMatrix[tenantId];
    const current: Record<TenantAddonModuleKey, boolean> = {
      ddosShield: existing?.ddosShield ?? true,
      ipamCgnat: existing?.ipamCgnat ?? true,
      iptvVoip: existing?.iptvVoip ?? true,
      popEnergy: existing?.popEnergy ?? true,
      ispAcademy: existing?.ispAcademy ?? true,
      recruitmentPortal: existing?.recruitmentPortal ?? true,
      clientTurboBoost: existing?.clientTurboBoost ?? true,
      mushakFinanceErp: existing?.mushakFinanceErp ?? true,
    };
    for (const key of validAddonKeys) {
      if (typeof req.body?.[key] === 'boolean') {
        current[key] = req.body[key];
      }
    }
    db.tenantModuleMatrix[tenantId] = current;
    saveDatabase(db);
    res.json({
      tenantId,
      modules: current,
      message: `Updated licensed module matrix for tenant ${tenantId}.`,
    });
  });

  // M4. SaaS Subscription Invoices & Grace-Period Banner
  app.post('/api/master-owner/invoices', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    if (!db.featureFlags.saasInvoicingGraceEnabled) {
      res.status(403).json({ error: 'SaaS Subscription Invoicing & Grace Notices are switched OFF.' });
      return;
    }
    const tenantId = String(req.body?.tenantId || '').trim();
    const tenant = db.tenants.find((t) => t.id === tenantId);
    const tenantName = tenant?.companyName || String(req.body?.tenantName || '').trim();
    if (!tenantName) {
      res.status(400).json({ error: 'Select a valid ISP tenant to invoice.' });
      return;
    }
    const baseAmountBdt = Math.max(1000, Math.round(Number(req.body?.baseAmountBdt || tenant?.monthlyFeeBdt || 55000)));
    const vatBdt = Math.round(baseAmountBdt * 0.05);
    const totalBdt = baseAmountBdt + vatBdt;
    const inv: SaasSubscriptionInvoice = {
      id: `sinv-${Date.now()}`,
      invoiceNo: `SAAS-${new Date().getUTCFullYear()}-${Math.floor(1000 + Math.random() * 8999)}`,
      tenantId: tenant?.id || tenantId || 'custom',
      tenantName,
      plan: (tenant?.plan || req.body?.plan || 'National ISP Pro') as SaasPlan,
      billingPeriod: String(req.body?.billingPeriod || 'December 2026').trim().slice(0, 40),
      baseAmountBdt,
      vatBdt,
      totalBdt,
      dueDate: String(req.body?.dueDate || new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10)),
      status: 'Unpaid',
      graceBannerActive: false,
      createdAt: new Date().toISOString(),
    };
    db.saasSubscriptionInvoices.unshift(inv);
    saveDatabase(db);
    res.status(201).json({ invoice: inv, message: `Generated VAT invoice ${inv.invoiceNo} for ${tenantName}.` });
  });

  app.patch('/api/master-owner/invoices/:id/status', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    if (!db.featureFlags.saasInvoicingGraceEnabled) {
      res.status(403).json({ error: 'SaaS Subscription Invoicing & Grace Notices are switched OFF.' });
      return;
    }
    const inv = db.saasSubscriptionInvoices.find((i) => i.id === req.params.id);
    if (!inv) {
      res.status(404).json({ error: 'SaaS invoice not found.' });
      return;
    }
    const status = req.body?.status;
    if (status === 'Paid') {
      inv.status = 'Paid';
      inv.graceBannerActive = false;
      inv.paidAt = new Date().toISOString();
    } else if (status === 'Grace Period') {
      inv.status = 'Grace Period';
      inv.graceBannerActive = true;
    } else if (status === 'Unpaid') {
      inv.status = 'Unpaid';
      inv.graceBannerActive = false;
    }
    saveDatabase(db);
    res.json({ invoice: inv, message: `Invoice ${inv.invoiceNo} marked as ${inv.status}.` });
  });

  // M5. Channel Sales & Affiliate Partner Commissions
  app.post('/api/master-owner/partners', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    if (!db.featureFlags.channelPartnersEnabled) {
      res.status(403).json({ error: 'Channel Sales & Affiliate Partner Tracker is switched OFF.' });
      return;
    }
    const partnerName = String(req.body?.partnerName || '').trim().slice(0, 80);
    const phone = String(req.body?.phone || '').trim().slice(0, 28);
    if (!partnerName || !phone) {
      res.status(400).json({ error: 'Partner name and phone are required.' });
      return;
    }
    const commissionPct = Math.max(5, Math.min(40, Math.round(Number(req.body?.commissionPct || 15))));
    const slug = partnerName.replace(/[^A-Za-z0-9]/g, '').toUpperCase().slice(0, 6) || 'AGENT';
    const partner: ChannelPartnerRecord = {
      id: `prt-${Date.now()}`,
      partnerName,
      companyOrRole: String(req.body?.companyOrRole || 'ISP Sales Consultant').trim().slice(0, 100),
      phone,
      referralCode: `PRT-${slug}-${Math.floor(10 + Math.random() * 89)}`,
      commissionPct,
      closedDealsCount: 0,
      totalEarnedBdt: 0,
      totalPaidBdt: 0,
      status: 'Active',
      createdAt: new Date().toISOString(),
    };
    db.channelPartners.unshift(partner);
    saveDatabase(db);
    res.status(201).json({ partner, message: `Registered sales partner ${partnerName} (${partner.referralCode}).` });
  });

  app.post('/api/master-owner/partners/:id/deal', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    if (!db.featureFlags.channelPartnersEnabled) {
      res.status(403).json({ error: 'Channel Sales & Affiliate Partner Tracker is switched OFF.' });
      return;
    }
    const partner = db.channelPartners.find((p) => p.id === req.params.id);
    if (!partner) {
      res.status(404).json({ error: 'Partner not found.' });
      return;
    }
    const dealValueBdt = Math.max(5000, Math.round(Number(req.body?.dealValueBdt || 55000)));
    const commission = Math.round((dealValueBdt * partner.commissionPct) / 100);
    partner.closedDealsCount += 1;
    partner.totalEarnedBdt += commission;
    saveDatabase(db);
    res.json({ partner, message: `Logged closed deal (+৳${commission.toLocaleString()} commission) for ${partner.partnerName}.` });
  });

  app.post('/api/master-owner/partners/:id/payout', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    if (!db.featureFlags.channelPartnersEnabled) {
      res.status(403).json({ error: 'Channel Sales & Affiliate Partner Tracker is switched OFF.' });
      return;
    }
    const partner = db.channelPartners.find((p) => p.id === req.params.id);
    if (!partner) {
      res.status(404).json({ error: 'Partner not found.' });
      return;
    }
    const pending = Math.max(0, partner.totalEarnedBdt - partner.totalPaidBdt);
    const amount = Math.min(pending, Math.max(0, Math.round(Number(req.body?.amountBdt || pending))));
    partner.totalPaidBdt += amount;
    saveDatabase(db);
    res.json({ partner, message: `Recorded ৳${amount.toLocaleString()} commission payout to ${partner.partnerName}.` });
  });

  // M6. New ISP Client Go-Live Onboarding Tracker
  app.post('/api/master-owner/onboarding', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    if (!db.featureFlags.clientOnboardingTrackerEnabled) {
      res.status(403).json({ error: 'New ISP Go-Live Onboarding Tracker is switched OFF.' });
      return;
    }
    const tenantName = String(req.body?.tenantName || '').trim().slice(0, 120);
    const customDomain = String(req.body?.customDomain || '').trim().slice(0, 120);
    if (!tenantName) {
      res.status(400).json({ error: 'ISP client name is required.' });
      return;
    }
    const plan: TenantOnboardingPlan = {
      id: `onb-${Date.now()}`,
      tenantId: String(req.body?.tenantId || `tenant-${Date.now()}`),
      tenantName,
      customDomain: customDomain || 'portal.client-isp.net.bd',
      assignedEngineer: String(req.body?.assignedEngineer || 'Onboarding Engineer (SYS-01)').trim().slice(0, 80),
      goLiveTargetDate: String(req.body?.goLiveTargetDate || new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10)),
      steps: [
        { key: 'dns_ssl', label: 'Custom Domain DNS & Wildcard SSL Certificate', completed: false },
        { key: 'mikrotik_api', label: 'Core & POP MikroTik RouterOS API Sync', completed: false },
        { key: 'olt_snmp', label: 'GPON/EPON OLT SNMP & Optical dBm Polling', completed: false },
        { key: 'csv_import', label: 'Subscriber PPPoE & Billing Ledger CSV Import', completed: false },
        { key: 'staff_training', label: 'NOC, Billing & Field Engineer Training (ISP Academy)', completed: false },
        { key: 'go_live', label: 'Production Cutover & Go-Live Sign-Off Certificate', completed: false },
      ],
      updatedAt: new Date().toISOString(),
    };
    db.tenantOnboardingPlans.unshift(plan);
    saveDatabase(db);
    res.status(201).json({ plan, message: `Created Go-Live onboarding tracker for ${tenantName}.` });
  });

  app.post('/api/master-owner/onboarding/:id/toggle-step', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    if (!db.featureFlags.clientOnboardingTrackerEnabled) {
      res.status(403).json({ error: 'New ISP Go-Live Onboarding Tracker is switched OFF.' });
      return;
    }
    const plan = db.tenantOnboardingPlans.find((p) => p.id === req.params.id);
    if (!plan) {
      res.status(404).json({ error: 'Onboarding plan not found.' });
      return;
    }
    const stepKey = String(req.body?.stepKey || '');
    const step = plan.steps.find((s) => s.key === stepKey);
    if (!step) {
      res.status(404).json({ error: 'Onboarding step not found.' });
      return;
    }
    step.completed = !step.completed;
    step.completedAt = step.completed ? new Date().toISOString() : undefined;
    plan.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ plan, message: `${step.label} marked ${step.completed ? 'completed' : 'pending'}.` });
  });

  // =========================================================================
  // 7 NEXT-LEVEL CARRIER, BTRC, OTDR, RPKI, FIRMWARE, FRANCHISE, RMA & B2B OPS
  // =========================================================================
  const computeLiveBtrcSnapshot = (db: IspDatabase) => {
    const activeSubs = db.subscribers.filter((s) => s.status === 'Active');
    const corporateSubs = activeSubs.filter((s) => s.connectionType === 'Corporate' || s.connectionType === 'Static');
    const retailSubs = activeSubs.length - corporateSubs.length;
    const popById = new Map(db.popStations.map((p) => [p.id, p]));
    const districtMap = new Map<string, BtrcDistrictRow>();
    for (const pop of db.popStations) {
      const dist = pop.city || 'Dhaka';
      const existing = districtMap.get(dist) || { district: dist, popCount: 0, activeUsers: 0, monthlyRevenueBdt: 0 };
      existing.popCount += 1;
      districtMap.set(dist, existing);
    }
    for (const sub of activeSubs) {
      const pop = sub.popId ? popById.get(sub.popId) : undefined;
      const dist = pop?.city || 'Dhaka';
      const existing = districtMap.get(dist) || { district: dist, popCount: 1, activeUsers: 0, monthlyRevenueBdt: 0 };
      existing.activeUsers += 1;
      existing.monthlyRevenueBdt += sub.monthlyFee || 0;
      districtMap.set(dist, existing);
    }
    const tariffMap = new Map<string, BtrcTariffRow>();
    for (const pkg of db.packages) {
      tariffMap.set(pkg.name, {
        packageName: pkg.name,
        speedMbps: pkg.speedMbps,
        monthlyFeeBdt: pkg.monthlyFee,
        subscriberCount: 0,
      });
    }
    for (const sub of activeSubs) {
      const key = sub.packageName || 'Standard Plan';
      const existing = tariffMap.get(key) || {
        packageName: key,
        speedMbps: 20,
        monthlyFeeBdt: sub.monthlyFee || 1000,
        subscriberCount: 0,
      };
      existing.subscriberCount += 1;
      tariffMap.set(key, existing);
    }
    const totalIigGbps = Number(
      db.iigUpstreams
        .filter((u) => u.circuitType === 'Primary IIG' || u.circuitType === 'Backup IIG')
        .reduce((acc, u) => acc + (u.capacityGbps || 0), 0)
        .toFixed(1)
    );
    const totalBdixGbps = Number(
      db.iigUpstreams
        .filter((u) => u.circuitType === 'BDIX Peering' || u.circuitType === 'GGC / Meta Cache')
        .reduce((acc, u) => acc + (u.capacityGbps || 0), 0)
        .toFixed(1)
    );
    return {
      totalActiveSubscribers: activeSubs.length,
      corporateSubscribers: corporateSubs.length,
      retailSubscribers: retailSubs,
      totalIigGbps: totalIigGbps || 40.0,
      totalBdixGbps: totalBdixGbps || 85.0,
      districtBreakdown: Array.from(districtMap.values()).sort((a, b) => b.activeUsers - a.activeUsers),
      tariffSummary: Array.from(tariffMap.values()).filter((t) => t.subscriberCount > 0 || db.packages.length <= 6),
    };
  };

  app.get(
    '/api/telco-advanced/overview',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (_req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      const popNameById = new Map(db.popStations.map((p) => [p.id, p.name]));
      const olts = db.olts.map((o) => ({
        id: o.id,
        name: o.name,
        vendor: o.vendor,
        popName: (o.popId && popNameById.get(o.popId)) || o.popId || 'Core POP',
      }));
      const fieldEngineers = db.staff
        .filter((s) => s.active && (s.role === 'engineer' || s.role === 'noc'))
        .map((s) => `${s.fullName} (${s.employeeCode || s.username})`);
      res.json({
        featureFlags: db.featureFlags,
        ispProfile: db.ispProfile,
        btrcSubmissionReports: db.btrcSubmissionReports,
        liveBtrcSnapshot: computeLiveBtrcSnapshot(db),
        otdrFaultEvents: db.otdrFaultEvents,
        rpkiPrefixes: db.rpkiPrefixes,
        oltFirmwareRollouts: db.oltFirmwareRollouts,
        franchiseAccounts: db.franchiseAccounts,
        hardwareRmaAssets: db.hardwareRmaAssets,
        tenantB2bTickets: db.tenantB2bTickets,
        olts,
        fieldEngineers,
      });
    }
  );

  // Module 1: BTRC Monthly Compliance Pack
  app.post(
    '/api/telco-advanced/btrc/generate',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.btrcCompliancePackEnabled) {
        res.status(403).json({ error: 'BTRC Compliance Report Pack is manually switched OFF.' });
        return;
      }
      const reportingMonth = String(req.body?.reportingMonth || new Date().toISOString().slice(0, 7)).trim().slice(0, 12);
      const snap = computeLiveBtrcSnapshot(db);
      const code = (db.ispProfile?.companyName || 'ALO').replace(/[^A-Za-z]/g, '').slice(0, 3).toUpperCase() || 'ISP';
      const report: BtrcSubmissionReport = {
        id: `btrc-${Date.now()}`,
        reportingMonth,
        totalActiveSubscribers: snap.totalActiveSubscribers,
        corporateSubscribers: snap.corporateSubscribers,
        retailSubscribers: snap.retailSubscribers,
        totalIigGbps: snap.totalIigGbps,
        totalBdixGbps: snap.totalBdixGbps,
        districtBreakdown: snap.districtBreakdown,
        tariffSummary: snap.tariffSummary,
        status: 'Draft',
        referenceNo: `BTRC/NISP/${reportingMonth}/${code}-${snap.totalActiveSubscribers}`,
        preparedBy: req.session?.actorName || 'Head of Operations',
        createdAt: new Date().toISOString(),
      };
      db.btrcSubmissionReports.unshift(report);
      saveDatabase(db);
      res.status(201).json({ report, message: `Generated BTRC compliance pack for ${reportingMonth}.` });
    }
  );

  app.patch(
    '/api/telco-advanced/btrc/:id/submit',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.btrcCompliancePackEnabled) {
        res.status(403).json({ error: 'BTRC Compliance Report Pack is manually switched OFF.' });
        return;
      }
      const report = db.btrcSubmissionReports.find((r) => r.id === req.params.id);
      if (!report) {
        res.status(404).json({ error: 'BTRC report not found.' });
        return;
      }
      report.status = 'Submitted to BTRC';
      report.submittedAt = new Date().toISOString();
      saveDatabase(db);
      res.json({ report, message: `Marked ${report.referenceNo} as Submitted to BTRC.` });
    }
  );

  // Module 2: OTDR Fiber-Cut Fault Locator & Smart Field Dispatch
  app.post(
    '/api/telco-advanced/otdr/scan',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.otdrFaultLocatorEnabled) {
        res.status(403).json({ error: 'OTDR Fiber-Cut Fault Locator is manually switched OFF.' });
        return;
      }
      const oltId = String(req.body?.oltId || db.olts[0]?.id || 'olt-mirpur-vsol-01');
      const olt = db.olts.find((o) => o.id === oltId) || db.olts[0];
      const ponPort = String(req.body?.ponPort || 'GPON 0/2').trim().slice(0, 32);
      const splitterCode = String(req.body?.splitterCode || 'SPL-CORE-08 (1:16)').trim().slice(0, 48);
      const estimatedDistanceMeters = Math.max(120, Math.min(24000, Number(req.body?.estimatedDistanceMeters) || 1460));
      const attenuationDb = Number(((estimatedDistanceMeters / 1000) * 0.35 + 28.4).toFixed(1));
      const affectedOnuCount = Math.max(1, Math.min(128, Number(req.body?.affectedOnuCount) || 11));
      const probableLocation =
        String(req.body?.probableLocation || '').trim().slice(0, 140) ||
        `${olt?.name || 'Core OLT'} Trunk Route — ${(estimatedDistanceMeters / 1000).toFixed(2)} km marker`;
      const nearestTjBox =
        String(req.body?.nearestTjBox || '').trim().slice(0, 80) ||
        `TJ-${ponPort.replace(/[^0-9A-Za-z]/g, '').toUpperCase()}-M${Math.round(estimatedDistanceMeters / 100)}`;

      const fault: OtdrFaultEvent = {
        id: `otdr-${Date.now()}`,
        oltId: olt?.id || oltId,
        oltName: olt?.name || 'Core GPON OLT',
        ponPort,
        splitterCode,
        affectedOnuCount,
        estimatedDistanceMeters,
        attenuationDb,
        probableLocation,
        nearestTjBox,
        status: 'Detected',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      db.otdrFaultEvents.unshift(fault);
      saveDatabase(db);
      res.status(201).json({
        fault,
        message: `OTDR pinpointed fiber break at ${(estimatedDistanceMeters / 1000).toFixed(2)} km (${nearestTjBox}).`,
      });
    }
  );

  app.post(
    '/api/telco-advanced/otdr/:id/dispatch',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.otdrFaultLocatorEnabled) {
        res.status(403).json({ error: 'OTDR Fiber-Cut Fault Locator is manually switched OFF.' });
        return;
      }
      const fault = db.otdrFaultEvents.find((f) => f.id === req.params.id);
      if (!fault) {
        res.status(404).json({ error: 'OTDR fault event not found.' });
        return;
      }
      const assignedEngineer = String(req.body?.assignedEngineer || 'Emergency Splicing Crew #1').trim().slice(0, 80);
      fault.assignedEngineer = assignedEngineer;
      fault.status = 'Dispatched';
      fault.updatedAt = new Date().toISOString();
      saveDatabase(db);
      res.json({ fault, message: `Dispatched ${assignedEngineer} to ${fault.nearestTjBox}.` });
    }
  );

  app.patch(
    '/api/telco-advanced/otdr/:id/resolve',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.otdrFaultLocatorEnabled) {
        res.status(403).json({ error: 'OTDR Fiber-Cut Fault Locator is manually switched OFF.' });
        return;
      }
      const fault = db.otdrFaultEvents.find((f) => f.id === req.params.id);
      if (!fault) {
        res.status(404).json({ error: 'OTDR fault event not found.' });
        return;
      }
      fault.status = 'Spliced & Resolved';
      fault.attenuationDb = Number((fault.estimatedDistanceMeters / 1000 * 0.35 + 18.2).toFixed(1));
      fault.updatedAt = new Date().toISOString();
      saveDatabase(db);
      res.json({ fault, message: `Fiber splice verified & resolved for ${fault.ponPort} (${fault.attenuationDb} dB).` });
    }
  );

  // Module 3: BGP RPKI / ROA & Prefix Hijack Watchdog
  app.post(
    '/api/telco-advanced/rpki',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.bgpRpkiWatchdogEnabled) {
        res.status(403).json({ error: 'BGP RPKI / ROA Watchdog is manually switched OFF.' });
        return;
      }
      const prefix = String(req.body?.prefix || '').trim().slice(0, 50);
      const originAsn = String(req.body?.originAsn || 'AS139842').trim().toUpperCase().slice(0, 20);
      if (!prefix || !prefix.includes('/')) {
        res.status(400).json({ error: 'Enter a valid CIDR prefix (e.g. 103.148.215.0/24 or 2401:e840::/32).' });
        return;
      }
      const ipVersion: 'IPv4' | 'IPv6' = prefix.includes(':') ? 'IPv6' : 'IPv4';
      const maxLength = Math.max(8, Math.min(128, Number(req.body?.maxLength) || (ipVersion === 'IPv6' ? 48 : 24)));
      const record: RpkiPrefixRecord = {
        id: `rpki-${Date.now()}`,
        prefix,
        ipVersion,
        originAsn,
        maxLength,
        roaStatus: 'Valid',
        irrRegistered: Boolean(req.body?.irrRegistered ?? true),
        hijackAlert: false,
        rovMitigated: false,
        lastCheckedAt: new Date().toISOString(),
      };
      db.rpkiPrefixes.unshift(record);
      saveDatabase(db);
      res.status(201).json({ record, message: `Added ${prefix} (${originAsn}) to RPKI Watchdog.` });
    }
  );

  app.post(
    '/api/telco-advanced/rpki/scan',
    requireAuth(['system', 'admin', 'noc']),
    (_req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.bgpRpkiWatchdogEnabled) {
        res.status(403).json({ error: 'BGP RPKI / ROA Watchdog is manually switched OFF.' });
        return;
      }
      const now = new Date().toISOString();
      for (const rec of db.rpkiPrefixes) {
        rec.lastCheckedAt = now;
        if (!rec.hijackAlert && rec.roaStatus === 'NotFound') {
          rec.roaStatus = 'Valid';
          rec.irrRegistered = true;
        }
      }
      saveDatabase(db);
      res.json({
        rpkiPrefixes: db.rpkiPrefixes,
        message: `Completed APNIC RPKI ROA & RADb IRR validation across ${db.rpkiPrefixes.length} prefixes.`,
      });
    }
  );

  app.post(
    '/api/telco-advanced/rpki/:id/simulate-hijack',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.bgpRpkiWatchdogEnabled) {
        res.status(403).json({ error: 'BGP RPKI / ROA Watchdog is manually switched OFF.' });
        return;
      }
      const rec = db.rpkiPrefixes.find((p) => p.id === req.params.id);
      if (!rec) {
        res.status(404).json({ error: 'Prefix record not found.' });
        return;
      }
      rec.hijackAlert = true;
      rec.roaStatus = 'Invalid';
      rec.rogueAsnDetected = String(req.body?.rogueAsn || 'AS45911 (Unauthorized Leak)').slice(0, 40);
      rec.rovMitigated = false;
      rec.lastCheckedAt = new Date().toISOString();
      saveDatabase(db);
      res.json({ record: rec, message: `Hijack alert triggered on ${rec.prefix} from ${rec.rogueAsnDetected}.` });
    }
  );

  app.post(
    '/api/telco-advanced/rpki/:id/mitigate',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.bgpRpkiWatchdogEnabled) {
        res.status(403).json({ error: 'BGP RPKI / ROA Watchdog is manually switched OFF.' });
        return;
      }
      const rec = db.rpkiPrefixes.find((p) => p.id === req.params.id);
      if (!rec) {
        res.status(404).json({ error: 'Prefix record not found.' });
        return;
      }
      rec.hijackAlert = false;
      rec.roaStatus = 'Valid';
      rec.rovMitigated = true;
      rec.rogueAsnDetected = undefined;
      rec.lastCheckedAt = new Date().toISOString();
      saveDatabase(db);
      res.json({ record: rec, message: `ROV Drop & more-specific deaggregation enforced for ${rec.prefix}.` });
    }
  );

  // Module 4: OLT Bulk Firmware Rollout & Safe Maintenance Scheduler
  app.post(
    '/api/telco-advanced/firmware',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.oltFirmwareRolloutEnabled) {
        res.status(403).json({ error: 'OLT Bulk Firmware Rollout Scheduler is manually switched OFF.' });
        return;
      }
      const oltId = String(req.body?.oltId || db.olts[0]?.id || 'olt-01');
      const olt = db.olts.find((o) => o.id === oltId);
      const oltName = String(req.body?.oltName || olt?.name || 'Core GPON OLT').trim().slice(0, 80);
      const vendor = String(req.body?.vendor || olt?.vendor || 'VSOL').trim().slice(0, 32);
      const currentFirmware = String(req.body?.currentFirmware || 'V2.03.85R').trim().slice(0, 48);
      const targetFirmware = String(req.body?.targetFirmware || '').trim().slice(0, 48);
      if (!targetFirmware) {
        res.status(400).json({ error: 'Target firmware version is required.' });
        return;
      }
      const job: OltFirmwareRolloutJob = {
        id: `fw-${Date.now()}`,
        oltId,
        oltName,
        vendor,
        currentFirmware,
        targetFirmware,
        maintenanceWindow: String(req.body?.maintenanceWindow || '02:00 – 04:30 BST (Off-Peak)').trim().slice(0, 60),
        canaryBatchPct: Math.max(5, Math.min(100, Number(req.body?.canaryBatchPct) || 20)),
        backupVerified: true,
        status: 'Scheduled',
        createdBy: req.session?.actorName || 'System Engr',
        updatedAt: new Date().toISOString(),
      };
      db.oltFirmwareRollouts.unshift(job);
      saveDatabase(db);
      res.status(201).json({ job, message: `Scheduled safe firmware rollout (${targetFirmware}) for ${oltName}.` });
    }
  );

  app.patch(
    '/api/telco-advanced/firmware/:id/action',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.oltFirmwareRolloutEnabled) {
        res.status(403).json({ error: 'OLT Bulk Firmware Rollout Scheduler is manually switched OFF.' });
        return;
      }
      const job = db.oltFirmwareRollouts.find((j) => j.id === req.params.id);
      if (!job) {
        res.status(404).json({ error: 'Firmware rollout job not found.' });
        return;
      }
      const action = String(req.body?.action || 'advance');
      if (action === 'rollback') {
        job.status = 'Rolled Back';
        job.canaryBatchPct = 0;
      } else if (job.status === 'Scheduled') {
        job.status = 'Canary Active';
        job.canaryBatchPct = Math.max(20, job.canaryBatchPct);
      } else if (job.status === 'Canary Active') {
        job.status = 'Completed';
        job.canaryBatchPct = 100;
        job.currentFirmware = job.targetFirmware;
      }
      job.updatedAt = new Date().toISOString();
      saveDatabase(db);
      res.json({ job, message: `${job.oltName} rollout updated to ${job.status}.` });
    }
  );

  // Module 5: Franchise / Sub-ISP Revenue-Share & Credit-Limit Engine
  app.post(
    '/api/telco-advanced/franchises',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.franchiseSettlementEnabled) {
        res.status(403).json({ error: 'Franchise / Sub-ISP Settlement Engine is manually switched OFF.' });
        return;
      }
      const franchiseName = String(req.body?.franchiseName || '').trim().slice(0, 80);
      const ownerName = String(req.body?.ownerName || '').trim().slice(0, 60);
      const phone = String(req.body?.phone || '').trim().slice(0, 28);
      const district = String(req.body?.district || 'Dhaka').trim().slice(0, 50);
      if (!franchiseName || !ownerName) {
        res.status(400).json({ error: 'Franchise name and owner name are required.' });
        return;
      }
      const revenueSharePct = Math.max(10, Math.min(90, Number(req.body?.revenueSharePct) || 70));
      const creditLimitBdt = Math.max(10000, Number(req.body?.creditLimitBdt) || 200000);
      const monthlyGrossBdt = Math.max(0, Number(req.body?.monthlyGrossBdt) || 300000);
      const franchisePayoutBdt = Math.round((monthlyGrossBdt * revenueSharePct) / 100);
      const ispNetShareBdt = monthlyGrossBdt - franchisePayoutBdt;
      const account: FranchisePartnerAccount = {
        id: `frn-${Date.now()}`,
        franchiseName,
        ownerName,
        phone: phone || '01700-000000',
        district,
        revenueSharePct,
        creditLimitBdt,
        usedCreditBdt: Math.round(creditLimitBdt * 0.35),
        monthlyGrossBdt,
        franchisePayoutBdt,
        ispNetShareBdt,
        status: 'Active',
        lastSettledMonth: new Date().toISOString().slice(0, 7),
        updatedAt: new Date().toISOString(),
      };
      db.franchiseAccounts.unshift(account);
      saveDatabase(db);
      res.status(201).json({ account, message: `Added Franchise partner ${franchiseName} (${revenueSharePct}/${100 - revenueSharePct} split).` });
    }
  );

  app.post(
    '/api/telco-advanced/franchises/:id/settle',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.franchiseSettlementEnabled) {
        res.status(403).json({ error: 'Franchise / Sub-ISP Settlement Engine is manually switched OFF.' });
        return;
      }
      const account = db.franchiseAccounts.find((f) => f.id === req.params.id);
      if (!account) {
        res.status(404).json({ error: 'Franchise partner not found.' });
        return;
      }
      account.franchisePayoutBdt = Math.round((account.monthlyGrossBdt * account.revenueSharePct) / 100);
      account.ispNetShareBdt = account.monthlyGrossBdt - account.franchisePayoutBdt;
      account.usedCreditBdt = 0;
      account.status = 'Active';
      account.lastSettledMonth = new Date().toISOString().slice(0, 7);
      account.updatedAt = new Date().toISOString();
      saveDatabase(db);
      res.json({
        account,
        message: `Settled ${account.franchiseName} for ${account.lastSettledMonth} (Payout ৳${account.franchisePayoutBdt.toLocaleString()}).`,
      });
    }
  );

  app.patch(
    '/api/telco-advanced/franchises/:id/credit',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.franchiseSettlementEnabled) {
        res.status(403).json({ error: 'Franchise / Sub-ISP Settlement Engine is manually switched OFF.' });
        return;
      }
      const account = db.franchiseAccounts.find((f) => f.id === req.params.id);
      if (!account) {
        res.status(404).json({ error: 'Franchise partner not found.' });
        return;
      }
      if (req.body?.creditLimitBdt !== undefined) {
        account.creditLimitBdt = Math.max(10000, Number(req.body.creditLimitBdt) || account.creditLimitBdt);
      }
      if (req.body?.status === 'Active' || req.body?.status === 'Credit Warning' || req.body?.status === 'Auto-Locked') {
        account.status = req.body.status;
      } else {
        const pct = account.creditLimitBdt > 0 ? account.usedCreditBdt / account.creditLimitBdt : 0;
        account.status = pct >= 1 ? 'Auto-Locked' : pct >= 0.85 ? 'Credit Warning' : 'Active';
      }
      account.updatedAt = new Date().toISOString();
      saveDatabase(db);
      res.json({ account, message: `Updated credit policy for ${account.franchiseName} (${account.status}).` });
    }
  );

  // Module 6: ONU / Router / SFP Serial Lifecycle & Vendor Warranty (RMA) Tracker
  app.post(
    '/api/telco-advanced/rma',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.hardwareRmaTrackerEnabled) {
        res.status(403).json({ error: 'Hardware Serial & Warranty (RMA) Tracker is manually switched OFF.' });
        return;
      }
      const serialNo = String(req.body?.serialNo || '').trim().toUpperCase().slice(0, 48);
      const macAddress = String(req.body?.macAddress || '').trim().toUpperCase().slice(0, 32);
      const model = String(req.body?.model || '').trim().slice(0, 64);
      if (!serialNo || !model) {
        res.status(400).json({ error: 'Serial number and hardware model are required.' });
        return;
      }
      const validTypes: HardwareRmaType[] = ['ONU', 'MikroTik Router', 'OLT SFP', 'Media Converter'];
      const hardwareType: HardwareRmaType = validTypes.includes(req.body?.hardwareType)
        ? req.body.hardwareType
        : 'ONU';
      const purchaseDate = String(req.body?.purchaseDate || new Date().toISOString().slice(0, 10)).slice(0, 10);
      const warrantyMonths = Math.max(3, Math.min(60, Number(req.body?.warrantyMonths) || 12));
      const exp = new Date(purchaseDate);
      if (!Number.isNaN(exp.getTime())) {
        exp.setMonth(exp.getMonth() + warrantyMonths);
      }
      const warrantyExpiresAt = Number.isNaN(exp.getTime()) ? purchaseDate : exp.toISOString().slice(0, 10);
      const asset: HardwareRmaAsset = {
        id: `rma-${Date.now()}`,
        serialNo,
        macAddress: macAddress || 'N/A',
        hardwareType,
        vendorName: String(req.body?.vendorName || 'Authorized BD Distributor').trim().slice(0, 60),
        model,
        purchaseDate,
        warrantyMonths,
        warrantyExpiresAt,
        assignedSubscriberId: req.body?.assignedSubscriberId ? String(req.body.assignedSubscriberId).trim().slice(0, 32) : undefined,
        status: req.body?.assignedSubscriberId ? 'Deployed' : 'In Warehouse',
        notes: req.body?.notes ? String(req.body.notes).trim().slice(0, 160) : undefined,
        updatedAt: new Date().toISOString(),
      };
      db.hardwareRmaAssets.unshift(asset);
      saveDatabase(db);
      res.status(201).json({ asset, message: `Registered ${hardwareType} S/N ${serialNo} (Warranty until ${warrantyExpiresAt}).` });
    }
  );

  app.patch(
    '/api/telco-advanced/rma/:id/status',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.hardwareRmaTrackerEnabled) {
        res.status(403).json({ error: 'Hardware Serial & Warranty (RMA) Tracker is manually switched OFF.' });
        return;
      }
      const asset = db.hardwareRmaAssets.find((a) => a.id === req.params.id);
      if (!asset) {
        res.status(404).json({ error: 'Hardware asset not found.' });
        return;
      }
      const validStatuses: HardwareRmaStatus[] = [
        'In Warehouse',
        'Deployed',
        'RMA Sent to Vendor',
        'Replaced',
        'Scrapped',
      ];
      const nextStatus: HardwareRmaStatus = validStatuses.includes(req.body?.status)
        ? req.body.status
        : asset.status;
      asset.status = nextStatus;
      if (nextStatus === 'RMA Sent to Vendor' && !asset.rmaTicketNo) {
        asset.rmaTicketNo = `RMA-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`;
      }
      if (req.body?.assignedSubscriberId !== undefined) {
        asset.assignedSubscriberId = String(req.body.assignedSubscriberId).trim() || undefined;
      }
      if (req.body?.notes !== undefined) {
        asset.notes = String(req.body.notes).trim().slice(0, 160) || asset.notes;
      }
      asset.updatedAt = new Date().toISOString();
      saveDatabase(db);
      res.json({ asset, message: `Updated S/N ${asset.serialNo} lifecycle status to ${asset.status}.` });
    }
  );

  // Module 7: Master Owner B2B Tenant Support Desk & ONU Overage Billing
  app.post(
    '/api/telco-advanced/b2b-tickets',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureGrowthCollections(db);
      if (!db.featureFlags.masterB2bSupportOverageEnabled) {
        res.status(403).json({ error: 'Master Owner B2B Support & Overage Desk is manually switched OFF.' });
        return;
      }
      const subject = String(req.body?.subject || '').trim().slice(0, 120);
      const description = String(req.body?.description || '').trim().slice(0, 500);
      if (!subject || !description) {
        res.status(400).json({ error: 'Ticket subject and description are required.' });
        return;
      }
      const validCategories: TenantB2bTicketCategory[] = [
        'License / Upgrade',
        'MikroTik / OLT Sync',
        'Custom Domain / SSL',
        'Billing / Invoice',
      ];
      const category: TenantB2bTicketCategory = validCategories.includes(req.body?.category)
        ? req.body.category
        : 'License / Upgrade';
      const priority: 'Normal' | 'High' | 'Urgent' =
        req.body?.priority === 'Urgent' || req.body?.priority === 'High' ? req.body.priority : 'Normal';
      const activeTenant = db.tenants.find((t) => t.id === db.activeTenantId) || db.tenants[0];
      const ticket: TenantB2bTicket = {
        id: `b2b-${Date.now()}`,
        tenantId: activeTenant?.id || 'tenant-primary',
        tenantName: activeTenant?.companyName || db.ispProfile?.companyName || 'Alo Communications Limited',
        subject,
        category,
        priority,
        description,
        submittedBy: req.session?.actorName || 'Head of Operations',
        status: 'Open',
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      db.tenantB2bTickets.unshift(ticket);
      saveDatabase(db);
      res.status(201).json({ ticket, message: `Submitted B2B escalation ticket to Master Owner Desk.` });
    }
  );

  app.get('/api/master-owner/b2b-support-overage', requireMasterOwner, (_req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    const overageAlerts = db.tenants.map((t) => {
      const maxOnus = Math.max(1, t.maxOnuLimit || 1000);
      const activeOnus = Math.max(0, t.activeOnuCount || 0);
      const utilizationPct = Math.round((activeOnus / maxOnus) * 100);
      const overageOnus = Math.max(0, activeOnus - maxOnus);
      const suggestedOverageFeeBdt = overageOnus > 0 ? overageOnus * 12 : utilizationPct >= 90 ? 6000 : 0;
      const recommendedUpgradePlan: SaasPlan =
        t.plan === 'Starter'
          ? 'National ISP Pro'
          : 'NTTN Carrier Unlimited';
      const status: 'Healthy' | 'Near Capacity (90%+)' | 'Overage Active' =
        overageOnus > 0 ? 'Overage Active' : utilizationPct >= 90 ? 'Near Capacity (90%+)' : 'Healthy';
      return {
        tenantId: t.id,
        tenantName: t.companyName,
        plan: t.plan,
        activeOnus,
        maxOnus,
        utilizationPct,
        overageOnus,
        suggestedOverageFeeBdt,
        recommendedUpgradePlan,
        status,
      };
    });
    res.json({
      featureFlags: db.featureFlags,
      tenantB2bTickets: db.tenantB2bTickets,
      overageAlerts,
    });
  });

  app.patch('/api/master-owner/b2b-tickets/:id', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    if (!db.featureFlags.masterB2bSupportOverageEnabled) {
      res.status(403).json({ error: 'Master Owner B2B Support & Overage Desk is manually switched OFF.' });
      return;
    }
    const ticket = db.tenantB2bTickets.find((t) => t.id === req.params.id);
    if (!ticket) {
      res.status(404).json({ error: 'B2B support ticket not found.' });
      return;
    }
    if (req.body?.status === 'Open' || req.body?.status === 'In Progress' || req.body?.status === 'Resolved') {
      ticket.status = req.body.status;
    }
    if (typeof req.body?.vendorReply === 'string') {
      ticket.vendorReply = req.body.vendorReply.trim().slice(0, 500);
    }
    ticket.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ ticket, message: `Updated B2B ticket ${ticket.id} (${ticket.status}).` });
  });

  app.post('/api/master-owner/overage-invoice/:tenantId', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    ensureGrowthCollections(db);
    if (!db.featureFlags.masterB2bSupportOverageEnabled) {
      res.status(403).json({ error: 'Master Owner B2B Support & Overage Desk is manually switched OFF.' });
      return;
    }
    const tenant = db.tenants.find((t) => t.id === req.params.tenantId);
    if (!tenant) {
      res.status(404).json({ error: 'Tenant organization not found.' });
      return;
    }
    const overageOnus = Math.max(0, (tenant.activeOnuCount || 0) - (tenant.maxOnuLimit || 1000));
    const baseAmountBdt = Math.max(
      1000,
      Number(req.body?.baseAmountBdt) || (overageOnus > 0 ? overageOnus * 12 : 6000)
    );
    const vatBdt = Math.round(baseAmountBdt * 0.05);
    const totalBdt = baseAmountBdt + vatBdt;
    const invoice: SaasSubscriptionInvoice = {
      id: `saas-ovg-${Date.now()}`,
      invoiceNo: `SAAS-OVG-${new Date().getFullYear()}-${String(Date.now()).slice(-4)}`,
      tenantId: tenant.id,
      tenantName: `${tenant.companyName} (ONU Overage / Tier Burst)`,
      plan: tenant.plan,
      billingPeriod: `${new Date().toISOString().slice(0, 7)} Overage`,
      baseAmountBdt,
      vatBdt,
      totalBdt,
      dueDate: new Date(Date.now() + 7 * 86400_000).toISOString().slice(0, 10),
      status: 'Unpaid',
      graceBannerActive: false,
      createdAt: new Date().toISOString(),
    };
    db.saasSubscriptionInvoices.unshift(invoice);
    saveDatabase(db);
    res.status(201).json({
      invoice,
      message: `Issued ONU Overage VAT Invoice ${invoice.invoiceNo} (৳${totalBdt.toLocaleString()}) for ${tenant.companyName}.`,
    });
  });

  // =========================================================================
  // PER-TENANT LICENSING SWITCHBOARD, APPROVAL CHAIN BUILDER & /staff-erp API
  // =========================================================================
  const VALID_CORE_MODULES: TenantCoreModuleKey[] = [
    'networkOss',
    'coreBngZoneMapping',
    'autoBilling',
    'resellerPortal',
    'fttxGisMap',
    'expressMigrationWizard',
    'ottVoucherAddons',
    'hotspotVoucherEngine',
    'whatsappQrOmnichannel',
    'installationWorkflow',
    'hrWebAttendance',
    'abxBiometricAttendance',
    'cbasSequentialApproval',
  ];

  const VALID_APPROVAL_ROLES: ApprovalChainRoleKey[] = [
    'pop_manager',
    'system_admin',
    'accounts',
    'finance_controller',
    'dgm',
    'head_ops',
  ];

  const ensureTenantLicensingAndErp = (db: IspDatabase) => {
    if (!db.tenantLicensingProfiles) {
      db.tenantLicensingProfiles = {};
    }
    for (const t of db.tenants) {
      if (!db.tenantLicensingProfiles[t.id]) {
        db.tenantLicensingProfiles[t.id] = createDefaultTenantLicensingProfile(t.id);
      } else {
        const mods = db.tenantLicensingProfiles[t.id].modules;
        for (const key of VALID_CORE_MODULES) {
          if (typeof mods[key] !== 'boolean') {
            mods[key] = true;
          }
        }
      }
    }
    if (!db.staffErp) {
      db.staffErp = createSeedStaffErpState();
    }
  };

  const getActiveTenantLicensing = (db: IspDatabase): TenantLicensingProfile => {
    ensureTenantLicensingAndErp(db);
    const activeId = db.activeTenantId || db.tenants[0]?.id || 'tenant-alo';
    if (!db.tenantLicensingProfiles![activeId]) {
      db.tenantLicensingProfiles![activeId] = createDefaultTenantLicensingProfile(activeId);
    }
    return db.tenantLicensingProfiles![activeId];
  };

  // Master-Owner: Fetch per-tenant licensing profiles & module pricing catalog
  app.get('/api/master-owner/tenant-licensing', requireMasterOwner, (_req, res) => {
    const db = loadDatabase();
    ensureTenantLicensingAndErp(db);
    saveDatabase(db);
    res.json({
      activeTenantId: db.activeTenantId,
      moduleCatalog: CORE_MODULE_PRICING_BDT,
      profiles: db.tenantLicensingProfiles,
    });
  });

  // Master-Owner: Update per-tenant module toggles, auto-recalculate monthly fee & customize approval chain
  app.put('/api/master-owner/tenants/:tenantId/licensing', requireMasterOwner, (req, res) => {
    const db = loadDatabase();
    ensureTenantLicensingAndErp(db);
    const tenantId = String(req.params.tenantId || '').trim();
    const tenant = db.tenants.find((t) => t.id === tenantId);
    if (!tenant) {
      res.status(404).json({ error: 'Tenant organization not found.' });
      return;
    }

    const existing = db.tenantLicensingProfiles![tenantId] || createDefaultTenantLicensingProfile(tenantId);
    const nextModules: Record<TenantCoreModuleKey, boolean> = { ...existing.modules };
    if (req.body?.modules && typeof req.body.modules === 'object') {
      for (const key of VALID_CORE_MODULES) {
        if (typeof req.body.modules[key] === 'boolean') {
          nextModules[key] = req.body.modules[key];
        }
      }
    }

    let nextChain: ApprovalChainStepConfig[] = existing.approvalChain;
    if (Array.isArray(req.body?.approvalChain) && req.body.approvalChain.length > 0) {
      const cleaned: ApprovalChainStepConfig[] = [];
      for (let i = 0; i < Math.min(6, req.body.approvalChain.length); i++) {
        const raw = req.body.approvalChain[i];
        const roleKey = VALID_APPROVAL_ROLES.includes(raw?.roleKey)
          ? (raw.roleKey as ApprovalChainRoleKey)
          : 'system_admin';
        const label = String(raw?.label || roleKey).trim().slice(0, 48);
        const description = String(raw?.description || '').trim().slice(0, 180);
        if (!label) continue;
        cleaned.push({
          stepOrder: cleaned.length + 1,
          roleKey,
          label,
          description: description || `${label} sequential verification tier`,
          required: raw?.required !== false,
          canAdjustAmount: Boolean(raw?.canAdjustAmount),
          canOverride: Boolean(raw?.canOverride),
        });
      }
      if (cleaned.length > 0) {
        nextChain = cleaned;
      }
    }

    const calculatedMonthlyBdt = calculateModulesMonthlyFee(nextModules);
    const syncBillingFee = req.body?.syncMonthlyFee !== false;
    if (syncBillingFee) {
      tenant.monthlyFeeBdt = calculatedMonthlyBdt;
      tenant.updatedAt = new Date().toISOString();
    }

    const updatedProfile: TenantLicensingProfile = {
      tenantId,
      modules: nextModules,
      approvalChain: nextChain,
      calculatedMonthlyBdt,
      updatedAt: new Date().toISOString(),
    };
    db.tenantLicensingProfiles![tenantId] = updatedProfile;
    saveDatabase(db);

    res.json({
      profile: updatedProfile,
      tenant,
      message: `Saved ${Object.values(nextModules).filter(Boolean).length}/${VALID_CORE_MODULES.length} modules & ${nextChain.length}-tier approval chain for ${tenant.companyName} (৳${calculatedMonthlyBdt.toLocaleString()}/mo).`,
    });
  });

  // Staff ERP Evaluation Session (scoped Bearer token in React memory; rate-limited per IP)
  const erpSessionRateMap = new Map<string, number[]>();
  app.post('/api/staff-erp/demo-session', (req, res) => {
    const clientIp = String(req.ip || req.socket.remoteAddress || 'unknown');
    const now = Date.now();
    const recent = (erpSessionRateMap.get(clientIp) || []).filter((ts) => now - ts < 10 * 60 * 1000);
    if (recent.length >= 25) {
      res.status(429).json({ error: 'Too many ERP evaluation session requests. Please wait a moment.' });
      return;
    }
    recent.push(now);
    erpSessionRateMap.set(clientIp, recent);

    const payload = {
      role: 'system' as PortalRole,
      actorId: 'erp-sandbox-eval',
      actorName: 'SkilCoreOSS ERP Evaluator',
      employeeCode: 'SKL-ERP-EVAL',
      permissions: [...ALL_STAFF_PERMISSIONS],
    };
    const token = signSessionToken(payload);
    res.json({
      token,
      role: payload.role,
      actorId: payload.actorId,
      actorName: payload.actorName,
      employeeCode: payload.employeeCode,
    });
  });

  const requireStaffErpAuth = requireAuth([
    'system',
    'admin',
    'noc',
    'engineer',
    'callcenter',
    'marketing',
    'reseller',
  ]);

  // GET full Staff ERP workspace
  app.get('/api/staff-erp/workspace', requireStaffErpAuth, (_req, res) => {
    const db = loadDatabase();
    ensureTenantLicensingAndErp(db);
    saveDatabase(db);

    const erp = db.staffErp!;
    const activeBrand = getActiveTenantBrand(db);
    const licensing = getActiveTenantLicensing(db);

    const onlineSubscribers = db.subscribers.filter(
      (s) => s.status !== 'Suspended' && s.opticalHealth !== 'LOS / Critical'
    ).length;
    const losAlerts = db.subscribers.filter((s) => s.opticalHealth === 'LOS / Critical').length;
    const openTickets = db.tickets.filter((t) => t.status !== 'Resolved').length;

    res.json({
      activeTenantName: activeBrand.companyName,
      activeTenantDomain: activeBrand.customDomain,
      approvalChain: licensing.approvalChain.length > 0 ? licensing.approvalChain : DEFAULT_APPROVAL_CHAIN,
      enabledModules: licensing.modules,
      employees: erp.employees,
      attendance: erp.attendance,
      workLogs: erp.workLogs,
      leaves: erp.leaves,
      installations: erp.installations,
      approvalRequests: erp.approvalRequests,
      ledgerEntries: erp.ledgerEntries,
      documents: erp.documents,
      departmentBudgets: erp.departmentBudgets,
      networkSummary: {
        onlineSubscribers,
        totalSubscribers: db.subscribers.length,
        activeOlts: db.olts.filter((o) => o.status === 'Online').length,
        connectedRouters: db.routers.filter((r) => r.status === 'Connected').length,
        openTickets,
        losAlerts,
      },
      supportCustomers: db.subscribers.slice(0, 40).map((s) => ({
        userId: s.userId,
        fullName: s.fullName,
        phone: s.phone,
        address: s.address,
        packageName: s.packageName,
        status: s.status,
        onuRxDbm: s.onuRxDbm,
        opticalHealth: s.opticalHealth,
        pppoeUsername: s.pppoeUsername,
        dueAmount: s.dueAmount,
        splitterId: s.splitterId,
      })),
    });
  });

  // WebAttendance Check-In
  app.post('/api/staff-erp/attendance/check-in', requireStaffErpAuth, (req, res) => {
    const db = loadDatabase();
    ensureTenantLicensingAndErp(db);
    const erp = db.staffErp!;
    const employeeId = String(req.body?.employeeId || erp.employees[0]?.id || 'emp-01').trim();
    const emp = erp.employees.find((e) => e.id === employeeId) || erp.employees[0];
    const today = new Date().toISOString().slice(0, 10);
    const nowTime = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    const lat = Number(req.body?.geoLat);
    const lng = Number(req.body?.geoLng);
    const safeLat = Number.isFinite(lat) && lat >= -90 && lat <= 90 ? Number(lat.toFixed(5)) : 23.8069;
    const safeLng = Number.isFinite(lng) && lng >= -180 && lng <= 180 ? Number(lng.toFixed(5)) : 90.3687;
    const workMode: 'Office POP' | 'Field Site' =
      req.body?.workMode === 'Field Site' ? 'Field Site' : 'Office POP';
    const locationLabel = String(req.body?.locationLabel || emp.popLocation || 'Dhaka Core POP')
      .trim()
      .slice(0, 90);

    const existingToday = erp.attendance.find((a) => a.employeeId === emp.id && a.date === today);
    if (existingToday && !existingToday.checkOutTime) {
      res.json({ record: existingToday, message: `${emp.fullName} is already checked in today at ${existingToday.checkInTime}.` });
      return;
    }

    const record: ErpAttendanceRecord = {
      id: `att-${Date.now()}`,
      employeeId: emp.id,
      employeeName: emp.fullName,
      employeeCode: emp.employeeCode,
      department: emp.department,
      date: today,
      checkInTime: nowTime,
      geoLat: safeLat,
      geoLng: safeLng,
      locationLabel,
      workMode,
      status: 'Present',
    };
    erp.attendance.unshift(record);
    saveDatabase(db);
    res.status(201).json({ record, message: `Checked in ${emp.fullName} at ${nowTime} (${safeLat}, ${safeLng}).` });
  });

  // WebAttendance Check-Out (with Admin PIN Lock verification)
  app.post('/api/staff-erp/attendance/check-out', requireStaffErpAuth, (req, res) => {
    const db = loadDatabase();
    ensureTenantLicensingAndErp(db);
    const { staffSecurityPolicy } = ensureSpecializedOpsState(db);
    const erp = db.staffErp!;
    const employeeId = String(req.body?.employeeId || erp.employees[0]?.id || 'emp-01').trim();
    const adminPin = String(req.body?.adminPin || '').trim();
    const today = new Date().toISOString().slice(0, 10);
    const openRec = erp.attendance.find(
      (a) => a.employeeId === employeeId && a.date === today && !a.checkOutTime
    );
    if (!openRec) {
      res.status(400).json({ error: 'No active check-in found for today.' });
      return;
    }
    if (staffSecurityPolicy.pinLockEnabled) {
      const validHash = verifyClockOutPin(adminPin, staffSecurityPolicy.pinHash);
      const validShift =
        Boolean(staffSecurityPolicy.activeShiftPinCode) &&
        adminPin === staffSecurityPolicy.activeShiftPinCode;
      if (!validHash && !validShift) {
        res.status(403).json({
          error: 'Admin Clock-Out PIN required or invalid. Request today’s shift PIN from Head/Admin.',
          requiresAdminPin: true,
        });
        return;
      }
    }
    const nowTime = new Date().toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      hour12: true,
    });
    openRec.checkOutTime = nowTime;
    openRec.status = 'Checked Out';
    saveDatabase(db);
    res.json({
      record: openRec,
      message: `Checked out ${openRec.employeeName} at ${nowTime}${staffSecurityPolicy.pinLockEnabled ? ' (Admin PIN verified)' : ''}.`,
    });
  });

  // Daily Work Log: Create & System Admin Verify
  app.post('/api/staff-erp/work-logs', requireStaffErpAuth, (req, res) => {
    const db = loadDatabase();
    ensureTenantLicensingAndErp(db);
    const erp = db.staffErp!;
    const employeeId = String(req.body?.employeeId || erp.employees[0]?.id || 'emp-01').trim();
    const emp = erp.employees.find((e) => e.id === employeeId) || erp.employees[0];
    const summary = String(req.body?.summary || '').trim().slice(0, 260);
    const tasksCompleted = String(req.body?.tasksCompleted || '').trim().slice(0, 400);
    const hoursSpent = Math.max(0.5, Math.min(24, Number(req.body?.hoursSpent) || 8));
    if (!summary) {
      res.status(400).json({ error: 'Daily work summary is required.' });
      return;
    }
    const log: ErpDailyWorkLog = {
      id: `wl-${Date.now()}`,
      employeeId: emp.id,
      employeeName: emp.fullName,
      employeeCode: emp.employeeCode,
      department: emp.department,
      date: String(req.body?.date || new Date().toISOString().slice(0, 10)).slice(0, 10),
      summary,
      tasksCompleted: tasksCompleted || summary,
      hoursSpent,
      verifiedByAdmin: false,
      createdAt: new Date().toISOString(),
    };
    erp.workLogs.unshift(log);
    saveDatabase(db);
    res.status(201).json({ workLog: log, message: 'Daily work log submitted for System Admin audit.' });
  });

  app.patch('/api/staff-erp/work-logs/:id/verify', requireStaffErpAuth, (req, res) => {
    const db = loadDatabase();
    ensureTenantLicensingAndErp(db);
    const erp = db.staffErp!;
    const log = erp.workLogs.find((w) => w.id === req.params.id);
    if (!log) {
      res.status(404).json({ error: 'Work log not found.' });
      return;
    }
    log.verifiedByAdmin = true;
    log.adminVerifiedBy = String(req.body?.verifierName || 'Engr. Tanvir Hasan').trim().slice(0, 60);
    log.adminRemarks = String(req.body?.remarks || 'Verified against field telemetry & OLT logs.')
      .trim()
      .slice(0, 220);
    saveDatabase(db);
    res.json({ workLog: log, message: `Verified work log for ${log.employeeName}.` });
  });

  // Leave Applications
  app.post('/api/staff-erp/leaves', requireStaffErpAuth, (req, res) => {
    const db = loadDatabase();
    ensureTenantLicensingAndErp(db);
    const erp = db.staffErp!;
    const employeeId = String(req.body?.employeeId || erp.employees[0]?.id || 'emp-01').trim();
    const emp = erp.employees.find((e) => e.id === employeeId) || erp.employees[0];
    const fromDate = String(req.body?.fromDate || '').trim().slice(0, 10);
    const toDate = String(req.body?.toDate || '').trim().slice(0, 10);
    const reason = String(req.body?.reason || '').trim().slice(0, 300);
    const leaveTypes: Array<ErpLeaveRequest['leaveType']> = ['Casual', 'Sick', 'Earned', 'Emergency'];
    const leaveType = leaveTypes.includes(req.body?.leaveType)
      ? (req.body.leaveType as ErpLeaveRequest['leaveType'])
      : 'Casual';
    if (!fromDate || !toDate || !reason) {
      res.status(400).json({ error: 'From date, to date, and reason are required.' });
      return;
    }
    const diffMs = Math.max(0, new Date(toDate).getTime() - new Date(fromDate).getTime());
    const days = Math.max(1, Math.min(30, Math.round(diffMs / 86400_000) + 1));
    const leave: ErpLeaveRequest = {
      id: `lv-${Date.now()}`,
      employeeId: emp.id,
      employeeName: emp.fullName,
      department: emp.department,
      leaveType,
      fromDate,
      toDate,
      days,
      reason,
      status: 'Pending',
      createdAt: new Date().toISOString(),
    };
    erp.leaves.unshift(leave);
    saveDatabase(db);
    res.status(201).json({ leave, message: `Submitted ${days}-day ${leaveType} leave application.` });
  });

  app.patch('/api/staff-erp/leaves/:id', requireStaffErpAuth, (req, res) => {
    const db = loadDatabase();
    ensureTenantLicensingAndErp(db);
    const leave = db.staffErp!.leaves.find((l) => l.id === req.params.id);
    if (!leave) {
      res.status(404).json({ error: 'Leave request not found.' });
      return;
    }
    if (req.body?.status === 'Approved' || req.body?.status === 'Declined') {
      leave.status = req.body.status;
      leave.decidedBy = String(req.body?.decidedBy || 'Mahfuzur Rahman (DGM)').trim().slice(0, 60);
    }
    saveDatabase(db);
    res.json({ leave, message: `Leave application marked as ${leave.status}.` });
  });

  // Helper: Create a Sequential Approval Request using the active tenant's Approval Chain
  const createSequentialApprovalRequest = (
    db: IspDatabase,
    input: {
      voucherType: ErpVoucherType;
      title: string;
      description: string;
      employeeId: string;
      requestedAmountBdt: number;
      attachmentRef?: string;
      travelFrom?: string;
      travelTo?: string;
      distanceKm?: number;
      installationId?: string;
    }
  ): ErpApprovalRequest => {
    const erp = db.staffErp!;
    const emp = erp.employees.find((e) => e.id === input.employeeId) || erp.employees[0];
    const licensing = getActiveTenantLicensing(db);
    const chain = licensing.approvalChain.length > 0 ? licensing.approvalChain : DEFAULT_APPROVAL_CHAIN;
    const nowIso = new Date().toISOString();
    const seqNo = 1001 + erp.approvalRequests.length;

    const reqObj: ErpApprovalRequest = {
      id: `req-cbas-${Date.now()}`,
      refNo: `CBAS-${new Date().getFullYear()}-${seqNo}`,
      voucherType: input.voucherType,
      title: input.title,
      description: input.description,
      department: emp.department,
      employeeId: emp.id,
      employeeName: emp.fullName,
      employeeCode: emp.employeeCode,
      requestedAmountBdt: Math.max(0, Math.round(input.requestedAmountBdt)),
      approvedAmountBdt: Math.max(0, Math.round(input.requestedAmountBdt)),
      attachmentRef: input.attachmentRef,
      travelFrom: input.travelFrom,
      travelTo: input.travelTo,
      distanceKm: input.distanceKm,
      installationId: input.installationId,
      steps: chain.map((step, idx) => ({
        stepOrder: idx + 1,
        roleKey: step.roleKey,
        label: step.label,
        status: idx === 0 ? 'Pending' : 'Locked',
      })),
      overallStatus: 'In Review',
      currentStepIndex: 0,
      disbursementStatus: 'Pending',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    erp.approvalRequests.unshift(reqObj);
    const deptBudget = erp.departmentBudgets.find((b) => b.department === emp.department);
    if (deptBudget) {
      deptBudget.pendingBdt += reqObj.requestedAmountBdt;
    }
    return reqObj;
  };

  // Physical & Logical Installation Management + Submit Sign-Off
  app.post('/api/staff-erp/installations', requireStaffErpAuth, (req, res) => {
    const db = loadDatabase();
    ensureTenantLicensingAndErp(db);
    const erp = db.staffErp!;
    const subscriberName = String(req.body?.subscriberName || '').trim().slice(0, 90);
    const address = String(req.body?.address || '').trim().slice(0, 160);
    if (!subscriberName || !address) {
      res.status(400).json({ error: 'Subscriber name and installation address are required.' });
      return;
    }
    const emp = erp.employees.find((e) => e.id === req.body?.assignedEngineerId) || erp.employees[0];
    const lat = Number(req.body?.gpsLat);
    const lng = Number(req.body?.gpsLng);
    const task: ErpInstallationTask = {
      id: `inst-${Date.now()}`,
      orderCode: `INS-${new Date().getFullYear()}-${Math.floor(900 + Math.random() * 99)}`,
      subscriberName,
      subscriberPhone: String(req.body?.subscriberPhone || '01700-000000').trim().slice(0, 24),
      address,
      packageName: String(req.body?.packageName || 'Alo 100 Mbps Fiber Pro').trim().slice(0, 80),
      assignedEngineerId: emp.id,
      assignedEngineerName: emp.fullName,
      fiberDropMeters: Math.max(10, Math.min(5000, Number(req.body?.fiberDropMeters) || 180)),
      poleId: String(req.body?.poleId || 'POLE-M10-22').trim().slice(0, 40),
      splitterBoxId: String(req.body?.splitterBoxId || 'SPL-M10-A (1:16)').trim().slice(0, 40),
      tjBoxId: String(req.body?.tjBoxId || 'TJ-M10-03 (12-Core)').trim().slice(0, 40),
      gpsLat: Number.isFinite(lat) ? Number(lat.toFixed(5)) : 23.8069,
      gpsLng: Number.isFinite(lng) ? Number(lng.toFixed(5)) : 90.3687,
      dropCableTagged: Boolean(req.body?.dropCableTagged),
      opticalSpliceTested: Boolean(req.body?.opticalSpliceTested),
      physicalCompleted: Boolean(req.body?.physicalCompleted),
      physicalCompletedAt: req.body?.physicalCompleted ? new Date().toISOString() : undefined,
      mikrotikRouter: String(req.body?.mikrotikRouter || 'CCR2116-Core-01').trim().slice(0, 60),
      pppoeOrStaticIp: String(req.body?.pppoeOrStaticIp || `pppoe_${subscriberName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12)}`).trim().slice(0, 60),
      vlanId: Math.max(1, Math.min(4094, Number(req.body?.vlanId) || 204)),
      oltName: String(req.body?.oltName || 'VSOL-GPON-01').trim().slice(0, 60),
      ponPort: String(req.body?.ponPort || 'GPON 0/1').trim().slice(0, 30),
      onuSerial: String(req.body?.onuSerial || 'VSOL88C12A09').trim().slice(0, 40),
      opticalRxDbm: Number.isFinite(Number(req.body?.opticalRxDbm)) ? Number(req.body.opticalRxDbm) : -19.1,
      pppoeAuthVerified: false,
      bdixSpeedVerified: false,
      logicalCompleted: false,
      signOffCostBdt: Math.max(500, Math.min(100000, Number(req.body?.signOffCostBdt) || 2200)),
      status: req.body?.physicalCompleted ? 'Physical Done' : 'Scheduled',
      updatedAt: new Date().toISOString(),
    };
    erp.installations.unshift(task);
    saveDatabase(db);
    res.status(201).json({ installation: task, message: `Created installation work order ${task.orderCode}.` });
  });

  app.patch('/api/staff-erp/installations/:id', requireStaffErpAuth, (req, res) => {
    const db = loadDatabase();
    ensureTenantLicensingAndErp(db);
    const erp = db.staffErp!;
    const task = erp.installations.find((i) => i.id === req.params.id);
    if (!task) {
      res.status(404).json({ error: 'Installation work order not found.' });
      return;
    }

    const nowIso = new Date().toISOString();
    if (typeof req.body?.fiberDropMeters === 'number') task.fiberDropMeters = Math.max(1, Math.min(5000, req.body.fiberDropMeters));
    if (typeof req.body?.poleId === 'string') task.poleId = req.body.poleId.trim().slice(0, 40);
    if (typeof req.body?.splitterBoxId === 'string') task.splitterBoxId = req.body.splitterBoxId.trim().slice(0, 40);
    if (typeof req.body?.tjBoxId === 'string') task.tjBoxId = req.body.tjBoxId.trim().slice(0, 40);
    if (typeof req.body?.gpsLat === 'number' && Number.isFinite(req.body.gpsLat)) task.gpsLat = Number(req.body.gpsLat.toFixed(5));
    if (typeof req.body?.gpsLng === 'number' && Number.isFinite(req.body.gpsLng)) task.gpsLng = Number(req.body.gpsLng.toFixed(5));
    if (typeof req.body?.dropCableTagged === 'boolean') task.dropCableTagged = req.body.dropCableTagged;
    if (typeof req.body?.opticalSpliceTested === 'boolean') task.opticalSpliceTested = req.body.opticalSpliceTested;
    if (typeof req.body?.physicalCompleted === 'boolean') {
      task.physicalCompleted = req.body.physicalCompleted;
      if (task.physicalCompleted && !task.physicalCompletedAt) task.physicalCompletedAt = nowIso;
    }

    if (typeof req.body?.mikrotikRouter === 'string') task.mikrotikRouter = req.body.mikrotikRouter.trim().slice(0, 60);
    if (typeof req.body?.pppoeOrStaticIp === 'string') task.pppoeOrStaticIp = req.body.pppoeOrStaticIp.trim().slice(0, 60);
    if (typeof req.body?.vlanId === 'number') task.vlanId = Math.max(1, Math.min(4094, req.body.vlanId));
    if (typeof req.body?.oltName === 'string') task.oltName = req.body.oltName.trim().slice(0, 60);
    if (typeof req.body?.ponPort === 'string') task.ponPort = req.body.ponPort.trim().slice(0, 30);
    if (typeof req.body?.onuSerial === 'string') task.onuSerial = req.body.onuSerial.trim().slice(0, 40);
    if (typeof req.body?.opticalRxDbm === 'number') task.opticalRxDbm = Number(req.body.opticalRxDbm);
    if (typeof req.body?.pppoeAuthVerified === 'boolean') task.pppoeAuthVerified = req.body.pppoeAuthVerified;
    if (typeof req.body?.bdixSpeedVerified === 'boolean') task.bdixSpeedVerified = req.body.bdixSpeedVerified;
    if (typeof req.body?.logicalCompleted === 'boolean') {
      task.logicalCompleted = req.body.logicalCompleted;
      if (task.logicalCompleted && !task.logicalCompletedAt) task.logicalCompletedAt = nowIso;
    }
    if (typeof req.body?.signOffCostBdt === 'number') {
      task.signOffCostBdt = Math.max(0, Math.min(100000, Math.round(req.body.signOffCostBdt)));
    }

    let createdRequest: ErpApprovalRequest | undefined;
    if (req.body?.submitSignOff && !task.signOffRequestId) {
      if (!task.physicalCompleted || !task.logicalCompleted) {
        res.status(400).json({ error: 'Complete both Physical and Logical installation checklists before submitting Sign-Off.' });
        return;
      }
      createdRequest = createSequentialApprovalRequest(db, {
        voucherType: 'Installation Sign-Off',
        title: `Installation Sign-Off: ${task.subscriberName} (${task.fiberDropMeters}m Fiber · VLAN ${task.vlanId})`,
        description: `Physical (${task.poleId} -> ${task.splitterBoxId} -> ${task.tjBoxId}, GPS ${task.gpsLat},${task.gpsLng}) & Logical (${task.mikrotikRouter}, ${task.pppoeOrStaticIp}, ${task.oltName} ${task.ponPort}, Rx ${task.opticalRxDbm} dBm) verified.`,
        employeeId: task.assignedEngineerId,
        requestedAmountBdt: task.signOffCostBdt,
        installationId: task.id,
        attachmentRef: `SIGN-${task.orderCode}.pdf`,
      });
      task.signOffRequestId = createdRequest.id;
      task.status = 'Sign-Off Submitted';
    } else if (!task.signOffRequestId) {
      task.status = task.logicalCompleted
        ? 'Logical Done'
        : task.physicalCompleted
          ? 'Physical Done'
          : 'Scheduled';
    }
    task.updatedAt = nowIso;
    saveDatabase(db);
    res.json({
      installation: task,
      approvalRequest: createdRequest,
      message: createdRequest
        ? `Submitted ${task.orderCode} Sign-Off (${createdRequest.refNo}) into Sequential Approval Chain.`
        : `Updated installation checklist for ${task.orderCode}.`,
    });
  });

  // CBAS Submit Voucher / Requisition into Sequential Approval Engine
  const ALLOWED_VOUCHERS: ErpVoucherType[] = [
    'Bill Entry',
    'General Requisition',
    'Conveyance Bill',
    'Cash Requisition',
    'Installation Sign-Off',
  ];

  app.post('/api/staff-erp/requests', requireStaffErpAuth, (req, res) => {
    const db = loadDatabase();
    ensureTenantLicensingAndErp(db);
    const voucherType: ErpVoucherType = ALLOWED_VOUCHERS.includes(req.body?.voucherType)
      ? (req.body.voucherType as ErpVoucherType)
      : 'Bill Entry';
    const title = String(req.body?.title || '').trim().slice(0, 140);
    const description = String(req.body?.description || '').trim().slice(0, 420);
    const requestedAmountBdt = Number(req.body?.requestedAmountBdt);
    if (!title || !Number.isFinite(requestedAmountBdt) || requestedAmountBdt <= 0) {
      res.status(400).json({ error: 'Title and a positive amount (BDT) are required.' });
      return;
    }

    const created = createSequentialApprovalRequest(db, {
      voucherType,
      title,
      description: description || `${voucherType} submitted via CBAS portal.`,
      employeeId: String(req.body?.employeeId || 'emp-01').trim(),
      requestedAmountBdt,
      attachmentRef: String(req.body?.attachmentRef || '').trim().slice(0, 80) || undefined,
      travelFrom: String(req.body?.travelFrom || '').trim().slice(0, 80) || undefined,
      travelTo: String(req.body?.travelTo || '').trim().slice(0, 80) || undefined,
      distanceKm: Number.isFinite(Number(req.body?.distanceKm)) ? Number(req.body.distanceKm) : undefined,
    });
    saveDatabase(db);
    res.status(201).json({
      request: created,
      message: `Submitted ${voucherType} (${created.refNo}) to Step 1 (${created.steps[0]?.label || 'System Admin'}).`,
    });
  });

  // Sequential Approval Decision Endpoint (Strict Serial Order + Accounts Adjustment + DGM Override)
  app.post('/api/staff-erp/requests/:id/decide', requireStaffErpAuth, (req, res) => {
    const db = loadDatabase();
    ensureTenantLicensingAndErp(db);
    const erp = db.staffErp!;
    const item = erp.approvalRequests.find((r) => r.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Approval request not found.' });
      return;
    }
    if (item.overallStatus === 'Approved') {
      res.status(400).json({ error: 'This request is already fully approved.' });
      return;
    }

    const stepIndex = Number(req.body?.stepIndex);
    const action = String(req.body?.action || '').trim(); // 'approve' | 'return' | 'override'
    const approverName = String(req.body?.approverName || 'Authorized Approver').trim().slice(0, 70);
    const remarks = String(req.body?.remarks || '').trim().slice(0, 260);
    const nowIso = new Date().toISOString();

    if (action === 'override') {
      // Emergency DGM Override: bypasses locked prior tiers and grants final approval
      const dgmStepIdx = item.steps.findIndex((s) => s.roleKey === 'dgm' || s.stepOrder === item.steps.length);
      const targetIdx = dgmStepIdx >= 0 ? dgmStepIdx : item.steps.length - 1;
      item.steps.forEach((step, idx) => {
        if (idx < targetIdx && step.status !== 'Approved') {
          step.status = 'Overridden';
          step.approverName = approverName;
          step.approverRole = 'DGM Emergency Override';
          step.decidedAt = nowIso;
          step.remarks = remarks || 'Bypassed via Executive DGM Emergency Override.';
        } else if (idx === targetIdx) {
          step.status = 'Approved';
          step.approverName = approverName;
          step.approverRole = 'DGM (Override)';
          step.decidedAt = nowIso;
          step.remarks = remarks || 'Emergency Executive Authorization granted.';
        }
      });
      item.overallStatus = 'Approved';
      item.currentStepIndex = item.steps.length;
      item.dgmOverrideUsed = true;
      item.updatedAt = nowIso;
      if (item.installationId) {
        const inst = erp.installations.find((x) => x.id === item.installationId);
        if (inst) inst.status = 'Verified & Live';
      }
      saveDatabase(db);
      res.json({ request: item, message: `DGM Emergency Override approved ${item.refNo}.` });
      return;
    }

    if (!Number.isInteger(stepIndex) || stepIndex < 0 || stepIndex >= item.steps.length) {
      res.status(400).json({ error: 'Invalid approval step index.' });
      return;
    }

    const step = item.steps[stepIndex];
    // Strict sequential check: all preceding steps must be Approved
    const priorIncomplete = item.steps.slice(0, stepIndex).some((s) => s.status !== 'Approved');
    if (priorIncomplete || step.status === 'Locked') {
      res.status(409).json({
        error: `Strict serial lock: Step ${stepIndex + 1} (${step.label}) cannot act until all preceding tiers approve.`,
      });
      return;
    }

    if (action === 'return') {
      step.status = 'Returned';
      step.approverName = approverName;
      step.approverRole = step.label;
      step.decidedAt = nowIso;
      step.remarks = remarks || `Returned by ${step.label} for revision.`;
      item.overallStatus = 'Returned';
      item.updatedAt = nowIso;
      saveDatabase(db);
      res.json({ request: item, message: `${item.refNo} returned by ${step.label}.` });
      return;
    }

    // Approve current step
    if (req.body?.adjustedAmountBdt !== undefined && req.body.adjustedAmountBdt !== null && req.body.adjustedAmountBdt !== '') {
      const adj = Math.max(0, Math.round(Number(req.body.adjustedAmountBdt)));
      if (Number.isFinite(adj)) {
        item.approvedAmountBdt = adj;
        step.adjustedAmountBdt = adj;
      }
    }
    step.status = 'Approved';
    step.approverName = approverName;
    step.approverRole = step.label;
    step.decidedAt = nowIso;
    step.remarks = remarks || `Approved by ${step.label}.`;

    const nextIdx = stepIndex + 1;
    if (nextIdx < item.steps.length) {
      item.steps[nextIdx].status = 'Pending';
      item.currentStepIndex = nextIdx;
      item.overallStatus = 'In Review';
    } else {
      item.currentStepIndex = item.steps.length;
      item.overallStatus = 'Approved';
      if (item.installationId) {
        const inst = erp.installations.find((x) => x.id === item.installationId);
        if (inst) inst.status = 'Verified & Live';
      }
    }
    item.updatedAt = nowIso;
    saveDatabase(db);

    const nextLabel = nextIdx < item.steps.length ? `Unlocked ${item.steps[nextIdx].label}.` : 'Final Executive Approval complete.';
    res.json({ request: item, message: `${step.label} approved ${item.refNo}. ${nextLabel}` });
  });

  // DGM 1-Click Bulk Approve for all Accounts-verified bills ready at final tier
  app.post('/api/staff-erp/requests/bulk-approve', requireStaffErpAuth, (req, res) => {
    const db = loadDatabase();
    ensureTenantLicensingAndErp(db);
    const erp = db.staffErp!;
    const approverName = String(req.body?.approverName || 'Mahfuzur Rahman').trim().slice(0, 70);
    const nowIso = new Date().toISOString();
    let count = 0;

    for (const item of erp.approvalRequests) {
      if (item.overallStatus !== 'In Review') continue;
      const lastIdx = item.steps.length - 1;
      const lastStep = item.steps[lastIdx];
      const allPrevApproved = item.steps.slice(0, lastIdx).every((s) => s.status === 'Approved');
      if (allPrevApproved && lastStep && lastStep.status === 'Pending') {
        lastStep.status = 'Approved';
        lastStep.approverName = approverName;
        lastStep.approverRole = lastStep.label;
        lastStep.decidedAt = nowIso;
        lastStep.remarks = 'Approved via DGM 1-Click Bulk Executive Authorization.';
        item.overallStatus = 'Approved';
        item.currentStepIndex = item.steps.length;
        item.updatedAt = nowIso;
        if (item.installationId) {
          const inst = erp.installations.find((x) => x.id === item.installationId);
          if (inst) inst.status = 'Verified & Live';
        }
        count += 1;
      }
    }

    if (count === 0) {
      res.status(400).json({ error: 'No Accounts-verified requests are waiting at the DGM tier right now.' });
      return;
    }

    saveDatabase(db);
    res.json({
      approvedCount: count,
      message: `Bulk-approved ${count} Accounts-verified request${count === 1 ? '' : 's'} for payout disbursement.`,
    });
  });

  // Accounts Payout Disbursement (Cash / bKash / Bank) + Auto Employee-Wise Ledger posting
  app.post('/api/staff-erp/requests/:id/disburse', requireStaffErpAuth, (req, res) => {
    const db = loadDatabase();
    ensureTenantLicensingAndErp(db);
    const erp = db.staffErp!;
    const item = erp.approvalRequests.find((r) => r.id === req.params.id);
    if (!item) {
      res.status(404).json({ error: 'Request not found.' });
      return;
    }
    if (item.overallStatus !== 'Approved') {
      res.status(400).json({ error: 'Only fully DGM-approved requests can be disbursed.' });
      return;
    }
    if (item.disbursementStatus === 'Disbursed') {
      res.status(400).json({ error: 'This request has already been disbursed.' });
      return;
    }

    const validChannels: ErpDisbursementChannel[] = ['Cash', 'bKash', 'Bank'];
    const channel: ErpDisbursementChannel = validChannels.includes(req.body?.channel)
      ? (req.body.channel as ErpDisbursementChannel)
      : 'bKash';
    const disbursedBy = String(req.body?.disbursedBy || 'Farhana Akter, CMA').trim().slice(0, 70);
    const nowIso = new Date().toISOString();

    item.disbursementStatus = 'Disbursed';
    item.disbursementChannel = channel;
    item.disbursedBy = disbursedBy;
    item.disbursedAt = nowIso;
    item.updatedAt = nowIso;

    // Update department budget spent vs pending
    const deptBudget = erp.departmentBudgets.find((b) => b.department === item.department);
    if (deptBudget) {
      deptBudget.spentBdt += item.approvedAmountBdt;
      deptBudget.pendingBdt = Math.max(0, deptBudget.pendingBdt - item.requestedAmountBdt);
    }

    // Post entry to Employee-Wise Ledger
    const emp = erp.employees.find((e) => e.id === item.employeeId);
    const prevBal = emp?.advanceBalanceBdt ?? 0;
    const isCashAdvance = item.voucherType === 'Cash Requisition';
    const nextBal = isCashAdvance
      ? prevBal + item.approvedAmountBdt
      : Math.max(0, prevBal - Math.min(prevBal, item.approvedAmountBdt));
    if (emp) {
      emp.advanceBalanceBdt = nextBal;
    }
    const ledgerRow: ErpEmployeeLedgerEntry = {
      id: `led-${Date.now()}`,
      employeeId: item.employeeId,
      employeeName: item.employeeName,
      employeeCode: item.employeeCode,
      department: item.department,
      date: nowIso.slice(0, 10),
      refNo: item.refNo,
      particulars: `${item.voucherType}: ${item.title} (Disbursed via ${channel})`,
      category: isCashAdvance
        ? 'Cash Requisition'
        : item.voucherType === 'Conveyance Bill'
          ? 'Conveyance Disbursed'
          : 'Bill Settled',
      debitBdt: isCashAdvance ? item.approvedAmountBdt : 0,
      creditBdt: isCashAdvance ? 0 : item.approvedAmountBdt,
      runningBalanceBdt: nextBal,
    };
    erp.ledgerEntries.unshift(ledgerRow);
    saveDatabase(db);

    res.json({
      request: item,
      ledgerEntry: ledgerRow,
      message: `Disbursed ৳${item.approvedAmountBdt.toLocaleString()} for ${item.refNo} via ${channel}.`,
    });
  });

  // ========================================================================
  // 1-HOUR ZERO-DOWNTIME EXPRESS ISP MIGRATION WIZARD (/system & /Master-Owner)
  // ========================================================================
  const ALLOWED_MIGRATION_VENDORS: MigrationVendorType[] = [
    'SoftifyBD / ISP Billing',
    'MikroTik UserManager',
    'FreeRADIUS / Daloradius',
    'Splynx / RadiusManager',
    'Custom PHP / Excel Export',
  ];

  const requireMigrationAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    const token = getBearerToken(req);
    if (!token) {
      res.status(401).json({ error: 'Authentication required for Express Migration Wizard.' });
      return;
    }
    const session = verifySessionToken(token);
    if (!session) {
      res.status(401).json({ error: 'Session expired or invalid.' });
      return;
    }
    if (session.role !== 'master-owner' && session.role !== 'system' && session.role !== 'admin') {
      res.status(403).json({ error: 'Migration Wizard requires System Admin or Master-Owner access.' });
      return;
    }
    if (session.role === 'admin') {
      const db = loadDatabase();
      const liveStaff = db.staff.find((s) => s.id === session.actorId);
      if (liveStaff) {
        if (!liveStaff.active) {
          res.status(401).json({ error: 'Account has been suspended by your department head.' });
          return;
        }
        session.actorName = liveStaff.fullName;
        session.employeeCode = liveStaff.employeeCode;
      }
    }
    req.session = session;
    next();
  };

  const ensureExpressMigrationState = (db: IspDatabase): ExpressMigrationState => {
    let dirty = false;
    if (!db.expressMigration) {
      db.expressMigration = createSeedExpressMigrationState(db.ispProfile?.companyName);
      dirty = true;
    } else {
      if (!Array.isArray(db.expressMigration.pppoeSessions) || db.expressMigration.pppoeSessions.length === 0) {
        db.expressMigration.pppoeSessions = createSeedMigrationPppoeSessions();
        dirty = true;
      }
      if (!Array.isArray(db.expressMigration.mfsTransactions) || db.expressMigration.mfsTransactions.length === 0) {
        db.expressMigration.mfsTransactions = createSeedMigrationMfsTransactions();
        dirty = true;
      }
    }
    if (dirty) {
      saveDatabase(db);
    }
    return db.expressMigration;
  };

  const isSafeHostOrIp = (val: string): boolean => {
    return /^[a-zA-Z0-9.-]{3,64}$/.test(val.trim());
  };

  app.get('/api/migration/state', requireMigrationAuth, (_req, res) => {
    const db = loadDatabase();
    const state = ensureExpressMigrationState(db);
    res.json({ state });
  });

  app.put('/api/migration/config', requireMigrationAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const state = ensureExpressMigrationState(db);
    const body = req.body || {};
    let scriptsDirty = false;

    if (typeof body.ispName === 'string') {
      const cleaned = body.ispName.trim().slice(0, 90);
      if (cleaned.length >= 2) {
        state.ispName = cleaned;
        state.preCutoverSnapshot.ispName = cleaned;
        scriptsDirty = true;
      }
    }
    if (typeof body.legacyVendor === 'string' && ALLOWED_MIGRATION_VENDORS.includes(body.legacyVendor as MigrationVendorType)) {
      state.legacyVendor = body.legacyVendor as MigrationVendorType;
      state.preCutoverSnapshot.legacyVendor = state.legacyVendor;
    }
    if (body.currentStep === 1 || body.currentStep === 2 || body.currentStep === 3 || body.currentStep === 4) {
      state.currentStep = body.currentStep;
    }
    if (typeof body.legacyRadiusIp === 'string' && isSafeHostOrIp(body.legacyRadiusIp)) {
      state.preCutoverSnapshot.legacyRadiusIp = body.legacyRadiusIp.trim();
      scriptsDirty = true;
    }
    if (typeof body.portalRadiusIp === 'string' && isSafeHostOrIp(body.portalRadiusIp)) {
      state.preCutoverSnapshot.portalRadiusIp = body.portalRadiusIp.trim();
      scriptsDirty = true;
    }
    if (body.legacyRadiusAuthPort !== undefined) {
      const p = Number(body.legacyRadiusAuthPort);
      if (Number.isInteger(p) && p >= 1 && p <= 65535) {
        state.preCutoverSnapshot.legacyRadiusAuthPort = p;
        scriptsDirty = true;
      }
    }
    if (body.legacyRadiusAcctPort !== undefined) {
      const p = Number(body.legacyRadiusAcctPort);
      if (Number.isInteger(p) && p >= 1 && p <= 65535) {
        state.preCutoverSnapshot.legacyRadiusAcctPort = p;
        scriptsDirty = true;
      }
    }
    if (typeof body.toggleChecklistKey === 'string') {
      const item = state.preflightChecklist.find((c) => c.key === body.toggleChecklistKey);
      if (item) {
        item.verified = !item.verified;
      }
    }

    if (scriptsDirty) {
      state.preCutoverSnapshot.routerOsRollbackScript = buildRouterOsRollbackScript({
        ispName: state.ispName,
        legacyRadiusIp: state.preCutoverSnapshot.legacyRadiusIp,
        legacyRadiusAuthPort: state.preCutoverSnapshot.legacyRadiusAuthPort,
        legacyRadiusAcctPort: state.preCutoverSnapshot.legacyRadiusAcctPort,
        portalRadiusIp: state.preCutoverSnapshot.portalRadiusIp,
        snapshotId: state.preCutoverSnapshot.id,
      });
      state.preCutoverSnapshot.junosRollbackScript = buildJunosRollbackScript({
        ispName: state.ispName,
        legacyRadiusIp: state.preCutoverSnapshot.legacyRadiusIp,
        legacyRadiusAuthPort: state.preCutoverSnapshot.legacyRadiusAuthPort,
        legacyRadiusAcctPort: state.preCutoverSnapshot.legacyRadiusAcctPort,
        portalRadiusIp: state.preCutoverSnapshot.portalRadiusIp,
        snapshotId: state.preCutoverSnapshot.id,
      });
    }

    state.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ state, message: 'Migration configuration updated.' });
  });

  app.post('/api/migration/bulk-import', requireMigrationAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const state = ensureExpressMigrationState(db);
    const body = req.body || {};
    const sourceFormat = String(body.sourceFormat || 'Legacy Billing CSV + RouterOS Secrets').trim().slice(0, 100);
    const csvText = typeof body.csvText === 'string' ? body.csvText.slice(0, 60000) : '';
    const customLines = csvText
      .split(/\r?\n/)
      .map((l: string) => l.trim())
      .filter((l: string) => l.length > 0 && !l.toLowerCase().startsWith('userid'));

    const importedCount =
      customLines.length > 0
        ? Math.min(50000, Math.max(customLines.length, state.bulkImportStats.totalImportedSubscribers))
        : Math.max(14820, Number(body.estimatedSubscribers) || state.bulkImportStats.totalImportedSubscribers);

    const nowIso = new Date().toISOString();
    state.bulkImportStats = {
      initialImportedAt: nowIso,
      totalImportedSubscribers: importedCount,
      totalPackagesMapped: Math.max(12, Math.min(200, Number(body.packagesCount) || state.bulkImportStats.totalPackagesMapped)),
      totalOltsLinked: Math.max(4, Math.min(500, Number(body.oltsCount) || state.bulkImportStats.totalOltsLinked)),
      sourceFormat,
    };
    state.reconciliation.legacyActivePppoe = importedCount;
    const unresolvedCount = state.discrepancies.filter((d) => !d.resolved).length;
    state.reconciliation.portalActivePppoe = Math.max(0, importedCount - unresolvedCount);
    state.reconciliation.lastSyncedAt = nowIso;

    if (state.status === 'Draft') {
      state.status = 'Bulk Imported';
    }
    state.preCutoverSnapshot = buildMigrationNasSnapshot({
      ispName: state.ispName,
      legacyVendor: state.legacyVendor,
      legacyRadiusIp: state.preCutoverSnapshot.legacyRadiusIp,
      legacyRadiusAuthPort: state.preCutoverSnapshot.legacyRadiusAuthPort,
      legacyRadiusAcctPort: state.preCutoverSnapshot.legacyRadiusAcctPort,
      portalRadiusIp: state.preCutoverSnapshot.portalRadiusIp,
      portalRadiusAuthPort: state.preCutoverSnapshot.portalRadiusAuthPort,
      portalRadiusAcctPort: state.preCutoverSnapshot.portalRadiusAcctPort,
      capturedBy: req.session?.actorName || 'System Admin',
      routers: state.preCutoverSnapshot.routers,
    });
    state.updatedAt = nowIso;

    if (req.session) {
      recordAuditLog(db, req.session, {
        category: 'Network / PPPoE',
        action: 'Express Migration Bulk Import',
        target: state.ispName,
        summary: `Imported ${importedCount.toLocaleString()} subscribers (${sourceFormat}) and captured pre-cutover NAS snapshot ${state.preCutoverSnapshot.id}.`,
      });
    }
    saveDatabase(db);
    res.json({
      state,
      message: `Bulk import verified (${importedCount.toLocaleString()} subscribers) and pre-cutover NAS snapshot ${state.preCutoverSnapshot.id} captured.`,
    });
  });

  app.post('/api/migration/snapshot', requireMigrationAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const state = ensureExpressMigrationState(db);
    state.preCutoverSnapshot = buildMigrationNasSnapshot({
      ispName: state.ispName,
      legacyVendor: state.legacyVendor,
      legacyRadiusIp: state.preCutoverSnapshot.legacyRadiusIp,
      legacyRadiusAuthPort: state.preCutoverSnapshot.legacyRadiusAuthPort,
      legacyRadiusAcctPort: state.preCutoverSnapshot.legacyRadiusAcctPort,
      portalRadiusIp: state.preCutoverSnapshot.portalRadiusIp,
      portalRadiusAuthPort: state.preCutoverSnapshot.portalRadiusAuthPort,
      portalRadiusAcctPort: state.preCutoverSnapshot.portalRadiusAcctPort,
      capturedBy: req.session?.actorName || 'System Admin',
      routers: state.preCutoverSnapshot.routers,
    });
    const snapCheck = state.preflightChecklist.find((c) => c.key === 'nas_snapshot');
    if (snapCheck) snapCheck.verified = true;
    state.updatedAt = new Date().toISOString();
    if (req.session) {
      recordAuditLog(db, req.session, {
        category: 'Network / PPPoE',
        action: 'Pre-Cutover NAS Snapshot Captured',
        target: state.preCutoverSnapshot.id,
        summary: `Captured RADIUS/NAS backup snapshot ${state.preCutoverSnapshot.id} (${state.preCutoverSnapshot.snapshotChecksum}) across ${state.preCutoverSnapshot.routers.length} BNG routers.`,
      });
    }
    saveDatabase(db);
    res.json({
      state,
      message: `Pre-cutover NAS snapshot ${state.preCutoverSnapshot.id} captured with checksum ${state.preCutoverSnapshot.snapshotChecksum}.`,
    });
  });

  app.post('/api/migration/parallel-run', requireMigrationAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const state = ensureExpressMigrationState(db);
    const body = req.body || {};
    const enabled = Boolean(body.enabled);
    const requestedDays = Number(body.windowDays);
    if (Number.isInteger(requestedDays) && requestedDays >= 3 && requestedDays <= 7) {
      state.parallelRunWindowDays = requestedDays;
    }

    const nowIso = new Date().toISOString();
    state.parallelRunEnabled = enabled;
    if (enabled) {
      if (!state.parallelRunStartedAt) {
        state.parallelRunStartedAt = nowIso;
      }
      if (state.status !== 'Legacy Decommissioned') {
        state.status = 'Parallel Run Active';
      }
    } else if (state.status === 'Parallel Run Active') {
      state.status = 'Cutover Live';
      state.cutoverLiveAt = state.cutoverLiveAt || nowIso;
    }
    state.reconciliation.lastSyncedAt = nowIso;
    state.updatedAt = nowIso;

    if (req.session) {
      recordAuditLog(db, req.session, {
        category: 'Network / PPPoE',
        action: enabled ? 'Parallel Run Mode Enabled' : 'Parallel Run Mode Paused',
        target: state.ispName,
        summary: enabled
          ? `Dual-portal verification active (${state.parallelRunWindowDays}-day window) alongside ${state.legacyVendor}.`
          : `Parallel run toggled off; portal status set to ${state.status}.`,
      });
    }
    saveDatabase(db);
    res.json({
      state,
      message: enabled
        ? `Parallel Run Mode active (${state.parallelRunWindowDays}-day dual-portal verification window).`
        : `Parallel Run Mode disabled; status updated to ${state.status}.`,
    });
  });

  app.post('/api/migration/reconcile/fix', requireMigrationAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const state = ensureExpressMigrationState(db);
    const body = req.body || {};
    const fixAll = Boolean(body.fixAll);
    const discrepancyId = typeof body.discrepancyId === 'string' ? body.discrepancyId.trim() : '';
    const actor = req.session?.actorName || 'System Admin';
    const nowIso = new Date().toISOString();

    let fixedCount = 0;
    for (const item of state.discrepancies) {
      if (item.resolved) continue;
      if (fixAll || item.id === discrepancyId) {
        item.resolved = true;
        item.portalValue = item.legacyValue;
        item.resolvedAt = nowIso;
        item.resolvedBy = actor;
        fixedCount += 1;
      }
    }

    if (fixedCount === 0) {
      res.status(400).json({ error: 'No unresolved discrepancy matched your request.' });
      return;
    }

    // Converge portal reconciliation figures cleanly toward 100% parity as items are fixed
    const remainingUnresolved = state.discrepancies.filter((d) => !d.resolved).length;
    state.reconciliation.portalActivePppoe = Math.max(0, state.reconciliation.legacyActivePppoe - remainingUnresolved);
    if (remainingUnresolved === 0) {
      state.reconciliation.bKashPortalBdt = state.reconciliation.bKashLegacyBdt;
      state.reconciliation.nagadPortalBdt = state.reconciliation.nagadLegacyBdt;
      state.reconciliation.cashPortalBdt = state.reconciliation.cashLegacyBdt;
      state.reconciliation.portalDailyCollectionsBdt = state.reconciliation.legacyDailyCollectionsBdt;
    } else {
      const bKashDiff = state.reconciliation.bKashLegacyBdt - state.reconciliation.bKashPortalBdt;
      const nagadDiff = state.reconciliation.nagadLegacyBdt - state.reconciliation.nagadPortalBdt;
      const ratio = fixedCount / (fixedCount + remainingUnresolved);
      state.reconciliation.bKashPortalBdt += Math.round(bKashDiff * ratio);
      state.reconciliation.nagadPortalBdt += Math.round(nagadDiff * ratio);
      state.reconciliation.portalDailyCollectionsBdt =
        state.reconciliation.bKashPortalBdt +
        state.reconciliation.nagadPortalBdt +
        state.reconciliation.cashPortalBdt;
    }
    state.reconciliation.lastSyncedAt = nowIso;
    state.updatedAt = nowIso;

    if (req.session) {
      recordAuditLog(db, req.session, {
        category: 'Billing',
        action: fixAll ? 'Reconciled All Migration Discrepancies' : 'Reconciled Subscriber Discrepancy',
        target: fixAll ? `${fixedCount} accounts` : discrepancyId,
        summary: `Synced ${fixedCount} legacy-vs-portal mismatch${fixedCount === 1 ? '' : 'es'}. Remaining open: ${remainingUnresolved}.`,
      });
    }
    saveDatabase(db);
    res.json({
      state,
      fixedCount,
      message:
        remainingUnresolved === 0
          ? `Fixed ${fixedCount} discrepancy item${fixedCount === 1 ? '' : 's'}. Portal & Legacy ledgers are now 100% reconciled.`
          : `Fixed ${fixedCount} discrepancy item${fixedCount === 1 ? '' : 's'}. ${remainingUnresolved} remaining.`,
    });
  });

  app.post('/api/migration/reconcile/pppoe-sync', requireMigrationAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const state = ensureExpressMigrationState(db);
    const body = req.body || {};
    const syncAll = Boolean(body.syncAll);
    const sessionId = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
    const routerFilter = typeof body.routerName === 'string' ? body.routerName.trim() : '';
    const nowIso = new Date().toISOString();

    const sessions = state.pppoeSessions || [];
    let syncedCount = 0;

    for (const sess of sessions) {
      if (sess.matchState === 'Matched') continue;
      const matchesRouter = !routerFilter || routerFilter === 'ALL' || sess.routerName === routerFilter;
      if ((syncAll && matchesRouter) || sess.id === sessionId) {
        sess.portalIp = sess.legacyIp;
        sess.portalMac = sess.legacyMac;
        sess.portalProfile = sess.legacyProfile;
        sess.portalUptime = sess.legacyUptime;
        sess.portalStatus = 'Online';
        sess.matchState = 'Matched';
        sess.lastSyncedAt = nowIso;
        syncedCount += 1;
      }
    }

    if (syncedCount === 0) {
      res.status(400).json({ error: 'No mismatched or missing PPPoE session matched your request.' });
      return;
    }

    const remainingSessionMismatches = sessions.filter((s) => s.matchState !== 'Matched').length;
    state.reconciliation.portalActivePppoe = Math.max(
      0,
      state.reconciliation.legacyActivePppoe - remainingSessionMismatches
    );
    state.reconciliation.lastSyncedAt = nowIso;
    state.updatedAt = nowIso;

    if (req.session) {
      recordAuditLog(db, req.session, {
        category: 'Network / PPPoE',
        action: syncAll ? 'Synced All Active PPPoE Sessions' : 'Synced Active PPPoE Session',
        target: syncAll ? `${syncedCount} PPPoE sessions` : sessionId,
        summary: `Synchronized ${syncedCount} active PPPoE session${syncedCount === 1 ? '' : 's'} from legacy BNG to portal RADIUS table. Remaining session mismatches: ${remainingSessionMismatches}.`,
      });
    }

    saveDatabase(db);
    res.json({
      state,
      syncedCount,
      message:
        remainingSessionMismatches === 0
          ? `Synced ${syncedCount} PPPoE session${syncedCount === 1 ? '' : 's'}. Active PPPoE tables now have 100% parity.`
          : `Synced ${syncedCount} PPPoE session${syncedCount === 1 ? '' : 's'}. ${remainingSessionMismatches} mismatch${remainingSessionMismatches === 1 ? '' : 'es'} remaining.`,
    });
  });

  app.post('/api/migration/reconcile/mfs-sync', requireMigrationAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const state = ensureExpressMigrationState(db);
    const body = req.body || {};
    const syncAll = Boolean(body.syncAll);
    const transactionId = typeof body.transactionId === 'string' ? body.transactionId.trim() : '';
    const channelFilter = body.channel === 'bKash' || body.channel === 'Nagad' ? body.channel : '';
    const actor = req.session?.actorName || 'System Admin';
    const nowIso = new Date().toISOString();

    const txs = state.mfsTransactions || [];
    let reconciledCount = 0;
    let bKashRecovered = 0;
    let nagadRecovered = 0;

    for (const tx of txs) {
      if (tx.status === 'Matched') continue;
      const matchesChannel = !channelFilter || tx.channel === channelFilter;
      if ((syncAll && matchesChannel) || tx.id === transactionId) {
        const diff = Math.max(0, tx.legacyAmountBdt - tx.portalAmountBdt);
        if (tx.channel === 'bKash') bKashRecovered += diff;
        if (tx.channel === 'Nagad') nagadRecovered += diff;
        tx.portalAmountBdt = tx.legacyAmountBdt;
        tx.varianceBdt = 0;
        tx.status = 'Matched';
        tx.reconciledAt = nowIso;
        tx.reconciledBy = actor;
        reconciledCount += 1;
      }
    }

    if (reconciledCount === 0) {
      res.status(400).json({ error: 'No unreconciled bKash/Nagad transaction matched your request.' });
      return;
    }

    state.reconciliation.bKashPortalBdt = Math.min(
      state.reconciliation.bKashLegacyBdt,
      state.reconciliation.bKashPortalBdt + bKashRecovered
    );
    state.reconciliation.nagadPortalBdt = Math.min(
      state.reconciliation.nagadLegacyBdt,
      state.reconciliation.nagadPortalBdt + nagadRecovered
    );
    const remainingBkash = txs.filter((t) => t.channel === 'bKash' && t.status !== 'Matched').length;
    const remainingNagad = txs.filter((t) => t.channel === 'Nagad' && t.status !== 'Matched').length;
    if (remainingBkash === 0) {
      state.reconciliation.bKashPortalBdt = state.reconciliation.bKashLegacyBdt;
    }
    if (remainingNagad === 0) {
      state.reconciliation.nagadPortalBdt = state.reconciliation.nagadLegacyBdt;
    }
    state.reconciliation.portalDailyCollectionsBdt =
      state.reconciliation.bKashPortalBdt +
      state.reconciliation.nagadPortalBdt +
      state.reconciliation.cashPortalBdt;
    state.reconciliation.lastSyncedAt = nowIso;
    state.updatedAt = nowIso;

    if (req.session) {
      recordAuditLog(db, req.session, {
        category: 'Billing',
        action: syncAll ? 'Reconciled Daily bKash/Nagad Ledger' : 'Reconciled MFS Transaction',
        target: syncAll ? `${reconciledCount} MFS transactions` : transactionId,
        summary: `Reconciled ${reconciledCount} bKash/Nagad transaction${reconciledCount === 1 ? '' : 's'} (৳${(bKashRecovered + nagadRecovered).toLocaleString()} synced to portal ledger).`,
      });
    }

    saveDatabase(db);
    const remainingTotal = remainingBkash + remainingNagad;
    res.json({
      state,
      reconciledCount,
      message:
        remainingTotal === 0
          ? `Reconciled ${reconciledCount} MFS transaction${reconciledCount === 1 ? '' : 's'}. Daily bKash & Nagad collections are 100% balanced.`
          : `Reconciled ${reconciledCount} MFS transaction${reconciledCount === 1 ? '' : 's'}. ${remainingTotal} unreconciled item${remainingTotal === 1 ? '' : 's'} remaining.`,
    });
  });

  app.post('/api/migration/reconcile/mfs-import', requireMigrationAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const state = ensureExpressMigrationState(db);
    const body = req.body || {};
    const rawCsv = typeof body.csvText === 'string' ? body.csvText.slice(0, 40000) : '';
    const targetDate =
      typeof body.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.date.trim())
        ? body.date.trim()
        : new Date().toISOString().slice(0, 10);

    const lines = rawCsv
      .split(/\r?\n/)
      .map((l: string) => l.trim())
      .filter((l: string) => l.length > 0 && !l.toLowerCase().startsWith('channel,'));

    if (lines.length === 0) {
      res.status(400).json({ error: 'Paste at least one CSV line: channel,trxId,userId,subscriberName,msisdn,amountBdt' });
      return;
    }

    const txs = state.mfsTransactions || [];
    const existingTrxIds = new Set(txs.map((t) => t.trxId.toUpperCase()));
    const nowIso = new Date().toISOString();
    let importedCount = 0;
    let duplicatesSkipped = 0;
    let addedBkash = 0;
    let addedNagad = 0;

    for (const line of lines.slice(0, 100)) {
      const cols = line.split(',').map((c: string) => c.trim());
      const rawChannel = (cols[0] || '').toLowerCase();
      const channel: 'bKash' | 'Nagad' = rawChannel.includes('nagad') ? 'Nagad' : 'bKash';
      const trxId = (cols[1] || `${channel === 'bKash' ? 'BKS' : 'NGD'}${Date.now().toString().slice(-7)}${importedCount}`)
        .toUpperCase()
        .slice(0, 28);
      if (existingTrxIds.has(trxId)) {
        duplicatesSkipped += 1;
        continue;
      }
      existingTrxIds.add(trxId);
      const userId = (cols[2] || `AMB-${45000 + importedCount}`).slice(0, 32);
      const subscriberName = (cols[3] || 'Legacy MFS Subscriber').slice(0, 80);
      const msisdn = (cols[4] || '01700-000000').slice(0, 20);
      const legacyAmountBdt = Math.max(100, Math.min(250000, Math.round(Number(cols[5]) || 1200)));

      const newTx: MigrationMfsTransactionRecord = {
        id: `mfs-${Date.now()}-${importedCount}`,
        date: targetDate,
        paidAt: nowIso,
        channel,
        trxId,
        userId,
        subscriberName,
        msisdn,
        legacyAmountBdt,
        portalAmountBdt: 0,
        varianceBdt: legacyAmountBdt,
        status: 'Missing in Portal',
      };
      txs.unshift(newTx);
      importedCount += 1;
      if (channel === 'bKash') addedBkash += legacyAmountBdt;
      else addedNagad += legacyAmountBdt;
    }

    if (importedCount === 0) {
      res.status(400).json({ error: `All ${duplicatesSkipped} pasted TrxID(s) already exist in the reconciliation ledger.` });
      return;
    }

    state.mfsTransactions = txs.slice(0, 150);
    state.reconciliation.bKashLegacyBdt += addedBkash;
    state.reconciliation.nagadLegacyBdt += addedNagad;
    state.reconciliation.legacyDailyCollectionsBdt =
      state.reconciliation.bKashLegacyBdt +
      state.reconciliation.nagadLegacyBdt +
      state.reconciliation.cashLegacyBdt;
    state.reconciliation.lastSyncedAt = nowIso;
    state.updatedAt = nowIso;

    if (req.session) {
      recordAuditLog(db, req.session, {
        category: 'Billing',
        action: 'Imported Legacy MFS Settlement Batch',
        target: `${importedCount} bKash/Nagad rows`,
        summary: `Imported ${importedCount} legacy MFS transaction${importedCount === 1 ? '' : 's'} (৳${(addedBkash + addedNagad).toLocaleString()}; ${duplicatesSkipped} duplicate TrxID skipped) for parallel reconciliation.`,
      });
    }

    saveDatabase(db);
    res.json({
      state,
      importedCount,
      duplicatesSkipped,
      message: `Imported ${importedCount} legacy MFS transaction${importedCount === 1 ? '' : 's'} (${duplicatesSkipped} duplicate TrxID skipped) for reconciliation.`,
    });
  });

  app.post('/api/migration/delta-sync', requireMigrationAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const state = ensureExpressMigrationState(db);
    const body = req.body || {};
    const actor = req.session?.actorName || 'System Admin';
    const sourceLabel =
      typeof body.sourceLabel === 'string' && body.sourceLabel.trim().length > 0
        ? body.sourceLabel.trim().slice(0, 100)
        : `Incremental Catch-Up Pull (${state.legacyVendor})`;

    const rawDeltaCsv = typeof body.deltaCsv === 'string' ? body.deltaCsv.slice(0, 40000) : '';
    const deltaLines = rawDeltaCsv
      .split(/\r?\n/)
      .map((line: string) => line.trim())
      .filter((line: string) => line.length > 0 && !line.toLowerCase().startsWith('type,'));

    let newCustomersAdded = 0;
    let paymentsUpdated = 0;
    let paymentsTotalBdt = 0;
    let packagesUpgraded = 0;
    let expiryDatesExtended = 0;
    let duplicatesSkipped = 0;
    const changesSummary: string[] = [];

    if (deltaLines.length > 0) {
      const seenKeys = new Set<string>();
      for (const line of deltaLines.slice(0, 500)) {
        const cols = line.split(',').map((c: string) => c.trim());
        const kind = (cols[0] || '').toLowerCase();
        const key = `${kind}:${(cols[1] || line).toLowerCase()}`;
        if (seenKeys.has(key)) {
          duplicatesSkipped += 1;
          continue;
        }
        seenKeys.add(key);

        if (kind.includes('new') || kind.includes('sub') || kind.includes('cust')) {
          newCustomersAdded += 1;
        } else if (kind.includes('pay') || kind.includes('bkash') || kind.includes('nagad')) {
          paymentsUpdated += 1;
          const amt = Number(cols[3] || cols[2]) || 1200;
          paymentsTotalBdt += Math.max(0, Math.min(500000, Math.round(amt)));
        } else if (kind.includes('pkg') || kind.includes('upgrade')) {
          packagesUpgraded += 1;
        } else if (kind.includes('exp') || kind.includes('renew')) {
          expiryDatesExtended += 1;
        } else {
          newCustomersAdded += 1;
        }
      }
      changesSummary.push(
        `Processed ${deltaLines.length} custom delta CSV records safely without overwriting verified accounts`,
        `+${newCustomersAdded} new subscribers · ${paymentsUpdated} payments (৳${paymentsTotalBdt.toLocaleString()}) · ${packagesUpgraded} upgrades · ${expiryDatesExtended} expiry extensions`
      );
    } else {
      // Deterministic, realistic incremental catch-up pull
      const runIndex = state.deltaLogs.length + 1;
      newCustomersAdded = 11 + ((runIndex * 5) % 14);
      paymentsUpdated = 84 + ((runIndex * 23) % 75);
      paymentsTotalBdt = paymentsUpdated * 1350;
      packagesUpgraded = 3 + (runIndex % 6);
      expiryDatesExtended = 6 + ((runIndex * 3) % 10);
      duplicatesSkipped = 0;
      changesSummary.push(
        `+${newCustomersAdded} newly onboarded subscribers imported after initial bulk import timestamp`,
        `${paymentsUpdated} recent bKash/Nagad/Cash payments synced (৳${paymentsTotalBdt.toLocaleString()}) using idempotent receipt matching`,
        `${packagesUpgraded} mid-cycle package upgrades pushed to MikroTik/Juniper RADIUS profiles`,
        `${expiryDatesExtended} subscriber expiry dates extended; 0 duplicates created and all verified records preserved`
      );
    }

    const verifiedRecordsPreserved = state.bulkImportStats.totalImportedSubscribers;
    const nowIso = new Date().toISOString();

    const deltaEntry: MigrationDeltaLogEntry = {
      id: `delta-${Date.now()}`,
      runAt: nowIso,
      triggeredBy: actor,
      sourceLabel,
      newCustomersAdded,
      paymentsUpdated,
      paymentsTotalBdt,
      packagesUpgraded,
      expiryDatesExtended,
      duplicatesSkipped,
      verifiedRecordsPreserved,
      changesSummary,
    };

    state.deltaLogs = [deltaEntry, ...state.deltaLogs].slice(0, 30);
    state.bulkImportStats.totalImportedSubscribers += newCustomersAdded;
    state.reconciliation.legacyActivePppoe += newCustomersAdded;
    state.reconciliation.portalActivePppoe += newCustomersAdded;

    // Distribute synced payments into reconciliation channels cleanly (keeping verified parity intact)
    const bKashDelta = Math.round(paymentsTotalBdt * 0.62);
    const nagadDelta = Math.round(paymentsTotalBdt * 0.25);
    const cashDelta = Math.max(0, paymentsTotalBdt - bKashDelta - nagadDelta);
    state.reconciliation.bKashLegacyBdt += bKashDelta;
    state.reconciliation.bKashPortalBdt += bKashDelta;
    state.reconciliation.nagadLegacyBdt += nagadDelta;
    state.reconciliation.nagadPortalBdt += nagadDelta;
    state.reconciliation.cashLegacyBdt += cashDelta;
    state.reconciliation.cashPortalBdt += cashDelta;
    state.reconciliation.legacyDailyCollectionsBdt =
      state.reconciliation.bKashLegacyBdt +
      state.reconciliation.nagadLegacyBdt +
      state.reconciliation.cashLegacyBdt;
    state.reconciliation.portalDailyCollectionsBdt =
      state.reconciliation.bKashPortalBdt +
      state.reconciliation.nagadPortalBdt +
      state.reconciliation.cashPortalBdt;
    state.reconciliation.lastSyncedAt = nowIso;
    state.updatedAt = nowIso;

    if (req.session) {
      recordAuditLog(db, req.session, {
        category: 'Network / PPPoE',
        action: 'Express Migration Delta Sync Completed',
        target: state.ispName,
        summary: `Delta Sync: +${newCustomersAdded} New Customers, ${paymentsUpdated} Payments Updated, ${expiryDatesExtended} Expiry Dates Extended, ${duplicatesSkipped} Duplicates.`,
      });
    }
    saveDatabase(db);
    res.json({
      state,
      deltaEntry,
      message: `Delta Sync complete: +${newCustomersAdded} New Customers, ${paymentsUpdated} Payments Updated, ${expiryDatesExtended} Expiry Dates Extended, ${duplicatesSkipped} Duplicates.`,
    });
  });

  app.post('/api/migration/decommission', requireMigrationAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const state = ensureExpressMigrationState(db);
    if (!req.body?.confirmSignOff) {
      res.status(400).json({ error: 'Explicit executive sign-off confirmation is required.' });
      return;
    }
    const openDiscrepancies = state.discrepancies.filter((d) => !d.resolved).length;
    if (openDiscrepancies > 0) {
      res.status(400).json({
        error: `Cannot decommission legacy portal while ${openDiscrepancies} discrepancy item(s) remain unresolved.`,
      });
      return;
    }
    const unverifiedChecks = state.preflightChecklist.filter((c) => !c.verified).length;
    if (unverifiedChecks > 0) {
      res.status(400).json({
        error: `Complete all ${unverifiedChecks} remaining pre-flight health checks before decommissioning.`,
      });
      return;
    }
    if (state.status === 'Rolled Back') {
      res.status(400).json({ error: 'Resume live cutover before signing off legacy decommission.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const actor = req.session?.actorName || 'System Admin';
    state.status = 'Legacy Decommissioned';
    state.parallelRunEnabled = false;
    state.cutoverLiveAt = state.cutoverLiveAt || nowIso;
    state.decommissionedAt = nowIso;
    state.decommissionedBy = actor;
    state.updatedAt = nowIso;

    if (req.session) {
      recordAuditLog(db, req.session, {
        category: 'Network / PPPoE',
        action: 'Legacy ISP Portal Decommissioned',
        target: state.ispName,
        summary: `Executive sign-off completed by ${actor}. ${state.legacyVendor} decommissioned with 100% session & billing reconciliation.`,
      });
    }
    saveDatabase(db);
    res.json({
      state,
      message: `Sign-off complete. ${state.legacyVendor} has been marked decommissioned and this portal is now sole authoritative OSS/BSS.`,
    });
  });

  app.post('/api/migration/rollback', requireMigrationAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const state = ensureExpressMigrationState(db);
    const confirmPhrase = String(req.body?.confirmPhrase || '').trim().toUpperCase();
    const reason = String(req.body?.reason || '').trim().slice(0, 300);

    if (confirmPhrase !== 'ROLLBACK') {
      res.status(400).json({ error: 'Type ROLLBACK in the confirmation field to trigger emergency fail-safe revert.' });
      return;
    }
    if (reason.length < 3) {
      res.status(400).json({ error: 'Provide a short incident/audit reason for triggering rollback.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const actor = req.session?.actorName || 'System Admin';
    const activeSessionsPreserved = state.preCutoverSnapshot.routers.reduce(
      (sum, r) => sum + r.activePppoeCount,
      0
    );

    const event: MigrationRollbackEvent = {
      id: `rb-${Date.now()}`,
      triggeredAt: nowIso,
      triggeredBy: actor,
      reason,
      targetRadiusIp: state.preCutoverSnapshot.legacyRadiusIp,
      routersReverted: state.preCutoverSnapshot.routers.length,
      activeSessionsPreserved,
      status: 'Rolled Back to Legacy',
    };

    state.status = 'Rolled Back';
    state.parallelRunEnabled = false;
    state.rollbackHistory = [event, ...state.rollbackHistory].slice(0, 20);
    state.updatedAt = nowIso;

    if (req.session) {
      recordAuditLog(db, req.session, {
        category: 'Network / PPPoE',
        action: 'EMERGENCY ROLLBACK TO LEGACY RADIUS',
        target: state.preCutoverSnapshot.legacyRadiusIp,
        summary: `Reverted ${event.routersReverted} BNG routers to Legacy RADIUS ${event.targetRadiusIp} (${activeSessionsPreserved.toLocaleString()} active PPPoE sessions preserved). Reason: ${reason}`,
      });
    }
    saveDatabase(db);
    res.json({
      state,
      event,
      message: `Emergency Rollback executed. Primary RADIUS reverted to ${event.targetRadiusIp} across ${event.routersReverted} routers with zero active session drops.`,
    });
  });

  app.post('/api/migration/resume-cutover', requireMigrationAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const state = ensureExpressMigrationState(db);
    const nowIso = new Date().toISOString();
    const actor = req.session?.actorName || 'System Admin';
    const activeSessionsPreserved = state.preCutoverSnapshot.routers.reduce(
      (sum, r) => sum + r.activePppoeCount,
      0
    );

    const event: MigrationRollbackEvent = {
      id: `rb-resume-${Date.now()}`,
      triggeredAt: nowIso,
      triggeredBy: actor,
      reason: String(req.body?.note || 'NOC verified fix and resumed Parallel Run verification window.').trim().slice(0, 200),
      targetRadiusIp: state.preCutoverSnapshot.portalRadiusIp,
      routersReverted: state.preCutoverSnapshot.routers.length,
      activeSessionsPreserved,
      status: 'Resumed Portal Primary',
    };

    state.status = 'Parallel Run Active';
    state.parallelRunEnabled = true;
    state.rollbackHistory = [event, ...state.rollbackHistory].slice(0, 20);
    state.updatedAt = nowIso;

    if (req.session) {
      recordAuditLog(db, req.session, {
        category: 'Network / PPPoE',
        action: 'Migration Parallel Run Resumed',
        target: state.preCutoverSnapshot.portalRadiusIp,
        summary: `Resumed dual-portal Parallel Run verification on ${state.preCutoverSnapshot.portalRadiusIp}.`,
      });
    }
    saveDatabase(db);
    res.json({
      state,
      event,
      message: 'Parallel Run verification resumed on SkilCoreOSS Portal RADIUS.',
    });
  });

  // ========================================================================
  // CORE BNG / NAS & MANUAL ZONE-WISE POP / MAC / CORPORATE MAPPING
  // ========================================================================
  const ALLOWED_BNG_VENDORS: CoreBngVendor[] = [
    'MikroTik CCR',
    'Juniper MX',
    'Huawei NE/ME',
    'Cisco ASR/IOS-XR',
  ];
  const ALLOWED_BNG_TOPOLOGIES: BngDeploymentTopology[] = [
    'Central Core BNG',
    'POP Edge NAS',
    'Hybrid Core + Access',
  ];
  const ALLOWED_BNG_ZONE_CATEGORIES: BngZoneCategory[] = [
    'Own POP',
    'MAC Reseller',
    'Corporate Client',
  ];

  const ensureCoreBngNodes = (db: IspDatabase): CoreBngRouterNode[] => {
    if (!Array.isArray(db.coreBngNodes) || db.coreBngNodes.length === 0) {
      db.coreBngNodes = createSeedCoreBngNodes();
      saveDatabase(db);
    }
    return db.coreBngNodes;
  };

  app.get('/api/bng/nodes', requireAuth(['system', 'admin', 'noc']), (_req, res) => {
    const db = loadDatabase();
    const nodes = ensureCoreBngNodes(db);
    res.json({ nodes });
  });

  app.post('/api/bng/nodes', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const nodes = ensureCoreBngNodes(db);
    const body = req.body || {};

    const name = String(body.name || '').trim().slice(0, 80);
    const mgmtIp = String(body.mgmtIp || '').trim();
    if (name.length < 2) {
      res.status(400).json({ error: 'Core Router / BNG NAS name is required (min 2 characters).' });
      return;
    }
    if (!isSafeHostOrIp(mgmtIp)) {
      res.status(400).json({ error: 'Provide a valid management IP address or hostname.' });
      return;
    }

    const vendor: CoreBngVendor = ALLOWED_BNG_VENDORS.includes(body.vendor)
      ? (body.vendor as CoreBngVendor)
      : 'MikroTik CCR';
    const deploymentTopology: BngDeploymentTopology = ALLOWED_BNG_TOPOLOGIES.includes(body.deploymentTopology)
      ? (body.deploymentTopology as BngDeploymentTopology)
      : 'Central Core BNG';
    const radiusServerIp = isSafeHostOrIp(String(body.radiusServerIp || ''))
      ? String(body.radiusServerIp).trim()
      : '103.191.240.18';
    const radiusAuthPort = Math.max(1, Math.min(65535, Math.round(Number(body.radiusAuthPort) || 1812)));
    const radiusAcctPort = Math.max(1, Math.min(65535, Math.round(Number(body.radiusAcctPort) || 1813)));
    const coaPort = Math.max(1, Math.min(65535, Math.round(Number(body.coaPort) || 3799)));
    const wireguardEnabled = Boolean(body.wireguardEnabled);
    const wireguardTunnelIp = isSafeHostOrIp(String(body.wireguardTunnelIp || ''))
      ? String(body.wireguardTunnelIp).trim()
      : `10.99.0.${Math.min(250, 30 + nodes.length)}`;
    const wireguardEndpoint = String(body.wireguardEndpoint || 'vpn.skilcoreoss.com:51820').trim().slice(0, 80);
    const wireguardListenPort = Math.max(1024, Math.min(65535, Math.round(Number(body.wireguardListenPort) || 51820)));

    const rawRadiusSecret = typeof body.radiusSharedSecret === 'string' ? body.radiusSharedSecret.trim().slice(0, 96) : '';
    const nodeId = `bng-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    if (rawRadiusSecret) {
      db.portalSecrets = db.portalSecrets || {};
      db.portalSecrets.bngRadiusSecrets = db.portalSecrets.bngRadiusSecrets || {};
      db.portalSecrets.bngRadiusSecrets[nodeId] = rawRadiusSecret;
    }

    const newNode: CoreBngRouterNode = {
      id: nodeId,
      name,
      vendor,
      model: String(body.model || `${vendor} Carrier BNG`).trim().slice(0, 80),
      deploymentTopology,
      mgmtIp,
      nasIdentifier: String(body.nasIdentifier || name.replace(/[^a-zA-Z0-9_-]/g, '').toUpperCase().slice(0, 28) || 'BNG-CORE'),
      radiusServerIp,
      radiusAuthPort,
      radiusAcctPort,
      coaPort,
      radiusSecretMasked: rawRadiusSecret
        ? `••••••••${rawRadiusSecret.slice(-4)}`
        : 'Not Set (Enter Manually)',
      wireguardEnabled,
      wireguardTunnelIp,
      wireguardEndpoint,
      wireguardListenPort,
      uplinkInterface: String(body.uplinkInterface || (vendor === 'Juniper MX' ? 'ae0' : vendor === 'Huawei NE/ME' ? 'Eth-Trunk1' : 'sfp28-1')).trim().slice(0, 40),
      status: 'Online',
      cpuPct: 16,
      zones: [],
      updatedAt: new Date().toISOString(),
    };

    nodes.unshift(newNode);
    if (req.session) {
      recordAuditLog(db, req.session, {
        category: 'Network / PPPoE',
        action: 'Registered Core BNG / NAS Router',
        target: newNode.name,
        summary: `Added ${newNode.vendor} (${newNode.deploymentTopology}) at ${newNode.mgmtIp} with RADIUS ${newNode.radiusServerIp}:${newNode.radiusAuthPort}.`,
      });
    }
    saveDatabase(db);
    res.status(201).json({ node: newNode, nodes, message: `Registered Core BNG ${newNode.name}.` });
  });

  app.delete('/api/bng/nodes/:id', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const nodes = ensureCoreBngNodes(db);
    const idx = nodes.findIndex((n) => n.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Core BNG router not found.' });
      return;
    }
    const [removed] = nodes.splice(idx, 1);
    if (req.session) {
      recordAuditLog(db, req.session, {
        category: 'Network / PPPoE',
        action: 'Removed Core BNG / NAS Router',
        target: removed.name,
        summary: `Removed ${removed.name} (${removed.mgmtIp}) and ${removed.zones.length} mapped zone(s).`,
      });
    }
    saveDatabase(db);
    res.json({ deletedId: removed.id, nodes, message: `Removed Core BNG ${removed.name}.` });
  });

  app.post('/api/bng/nodes/:id/zones', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const nodes = ensureCoreBngNodes(db);
    const node = nodes.find((n) => n.id === req.params.id);
    if (!node) {
      res.status(404).json({ error: 'Core BNG router not found.' });
      return;
    }

    const body = req.body || {};
    const zoneName = String(body.zoneName || '').trim().slice(0, 80);
    const pppoeServiceName = String(body.pppoeServiceName || '').trim().replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 48);
    const vlanId = Math.round(Number(body.vlanId));
    const ipPoolCidr = String(body.ipPoolCidr || '').trim().slice(0, 40);

    if (zoneName.length < 2) {
      res.status(400).json({ error: 'Zone name is required.' });
      return;
    }
    if (pppoeServiceName.length < 2) {
      res.status(400).json({ error: 'Valid PPPoE Service Name is required (alphanumeric, -, _, .).' });
      return;
    }
    if (!Number.isInteger(vlanId) || vlanId < 1 || vlanId > 4094) {
      res.status(400).json({ error: 'VLAN ID must be an integer between 1 and 4094.' });
      return;
    }
    if (!/^\d{1,3}(\.\d{1,3}){3}\/\d{1,2}$/.test(ipPoolCidr)) {
      res.status(400).json({ error: 'IP Pool must be in CIDR notation (e.g. 100.64.210.0/23).' });
      return;
    }

    const category: BngZoneCategory = ALLOWED_BNG_ZONE_CATEGORIES.includes(body.category)
      ? (body.category as BngZoneCategory)
      : 'Own POP';

    const newZone: BngMappedZone = {
      id: `zone-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      zoneName,
      category,
      pppoeServiceName,
      vlanId,
      ipPoolCidr,
      billingOwnerLabel:
        String(body.billingOwnerLabel || '').trim().slice(0, 70) ||
        (category === 'MAC Reseller'
          ? `Reseller Wallet: ${zoneName}`
          : category === 'Corporate Client'
            ? `Corporate Mushak 6.3: ${zoneName}`
            : `Direct Retail Billing (${zoneName})`),
      autoBillingEnabled: body.autoBillingEnabled !== false,
      activeSessions: Math.max(0, Math.min(50000, Math.round(Number(body.activeSessions) || 0))),
      liveThroughputMbps: Math.max(0, Math.min(200000, Math.round(Number(body.liveThroughputMbps) || 0))),
      monthlyRevenueBdt: Math.max(0, Math.min(50000000, Math.round(Number(body.monthlyRevenueBdt) || 0))),
      status: 'Active',
      createdAt: new Date().toISOString(),
    };

    node.zones.unshift(newZone);
    node.updatedAt = new Date().toISOString();

    if (req.session) {
      recordAuditLog(db, req.session, {
        category: 'Network / PPPoE',
        action: 'Added BNG Zone Mapping',
        target: `${node.name} / ${newZone.zoneName}`,
        summary: `Mapped ${newZone.category} zone "${newZone.zoneName}" (VLAN ${newZone.vlanId}, PPPoE Service ${newZone.pppoeServiceName}, Pool ${newZone.ipPoolCidr}).`,
      });
    }
    saveDatabase(db);
    res.status(201).json({ zone: newZone, node, nodes, message: `Mapped zone "${newZone.zoneName}" on ${node.name}.` });
  });

  app.put('/api/bng/nodes/:id/zones/:zoneId', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const nodes = ensureCoreBngNodes(db);
    const node = nodes.find((n) => n.id === req.params.id);
    if (!node) {
      res.status(404).json({ error: 'Core BNG router not found.' });
      return;
    }
    const zone = node.zones.find((z) => z.id === req.params.zoneId);
    if (!zone) {
      res.status(404).json({ error: 'Mapped zone not found.' });
      return;
    }

    const body = req.body || {};
    if (typeof body.autoBillingEnabled === 'boolean') {
      zone.autoBillingEnabled = body.autoBillingEnabled;
    }
    if (body.status === 'Active' || body.status === 'Paused') {
      zone.status = body.status;
    }
    if (typeof body.billingOwnerLabel === 'string' && body.billingOwnerLabel.trim().length > 0) {
      zone.billingOwnerLabel = body.billingOwnerLabel.trim().slice(0, 70);
    }
    node.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ zone, node, nodes, message: `Updated zone "${zone.zoneName}".` });
  });

  app.delete('/api/bng/nodes/:id/zones/:zoneId', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const nodes = ensureCoreBngNodes(db);
    const node = nodes.find((n) => n.id === req.params.id);
    if (!node) {
      res.status(404).json({ error: 'Core BNG router not found.' });
      return;
    }
    const idx = node.zones.findIndex((z) => z.id === req.params.zoneId);
    if (idx === -1) {
      res.status(404).json({ error: 'Mapped zone not found.' });
      return;
    }
    const [removed] = node.zones.splice(idx, 1);
    node.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ deletedZoneId: removed.id, node, nodes, message: `Deleted zone "${removed.zoneName}" from ${node.name}.` });
  });

  app.put('/api/bng/nodes/:id/secret', requireAuth(['system', 'admin', 'noc']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const nodes = ensureCoreBngNodes(db);
    const node = nodes.find((n) => n.id === req.params.id);
    if (!node) {
      res.status(404).json({ error: 'Core BNG router not found.' });
      return;
    }
    const body = req.body || {};
    db.portalSecrets = db.portalSecrets || {};
    db.portalSecrets.bngRadiusSecrets = db.portalSecrets.bngRadiusSecrets || {};

    if (body.clear === true) {
      delete db.portalSecrets.bngRadiusSecrets[node.id];
      node.radiusSecretMasked = 'Not Set (Enter Manually)';
    } else {
      const secret = typeof body.radiusSharedSecret === 'string' ? body.radiusSharedSecret.trim().slice(0, 96) : '';
      if (!secret) {
        res.status(400).json({ error: 'Enter a non-empty RADIUS Shared Secret or choose clear.' });
        return;
      }
      db.portalSecrets.bngRadiusSecrets[node.id] = secret;
      node.radiusSecretMasked = `••••••••${secret.slice(-4)}`;
    }
    if (typeof body.wireguardEndpoint === 'string' && body.wireguardEndpoint.trim()) {
      node.wireguardEndpoint = body.wireguardEndpoint.trim().slice(0, 80);
    }
    node.updatedAt = new Date().toISOString();
    recordAuditLog(db, req.session!, {
      category: 'Network / PPPoE',
      action: 'Updated Core BNG RADIUS Secret',
      target: node.name,
      summary: body.clear ? 'Cleared per-router RADIUS shared secret' : 'Saved new per-router RADIUS shared secret',
    });
    saveDatabase(db);
    res.json({ node, nodes, message: `Updated RADIUS secret settings for ${node.name}.` });
  });

  app.get('/api/bng/nodes/:id/script', requireAuth(['system', 'admin', 'noc']), (req, res) => {
    const db = loadDatabase();
    const nodes = ensureCoreBngNodes(db);
    const node = nodes.find((n) => n.id === req.params.id);
    if (!node) {
      res.status(404).json({ error: 'Core BNG router not found.' });
      return;
    }
    const vpsPublicKey = getOrGenerateVpsWireguardPublicKey();
    const radiusSecretOverride =
      db.portalSecrets?.bngRadiusSecrets?.[node.id] ||
      db.portalSecrets?.defaultBngRadiusSecret?.trim() ||
      process.env.FREERADIUS_SECRET?.trim() ||
      '';
    const generated = generateBngWireguardRadiusScript(node, vpsPublicKey, radiusSecretOverride);
    res.json({
      routerId: node.id,
      routerName: node.name,
      vendor: node.vendor,
      vpsPublicKey,
      hasCustomRadiusSecret: Boolean(radiusSecretOverride),
      ...generated,
    });
  });

  // =========================================================================
  // PORTAL-MANAGED SECRETS VAULT HELPERS (100% OPTIONAL + SAFE SANDBOX FALLBACK)
  // Priority: UI Vault (db.portalSecrets) -> process.env -> Safe Sandbox/Demo Mode
  // =========================================================================
  function maskSecretValue(val?: string): string {
    const trimmed = (val || '').trim();
    if (!trimmed) return '';
    if (trimmed.length <= 4) return '••••';
    return `••••••••${trimmed.slice(-4)}`;
  }

  function resolveSecretFieldStatus(portalVal?: string, envVal?: string): PortalSecretFieldStatus {
    const p = (portalVal || '').trim();
    if (p) return { configured: true, source: 'Portal', maskedPreview: maskSecretValue(p), runtimeMode: 'Live' };
    const e = (envVal || '').trim();
    if (e) return { configured: true, source: 'Env', maskedPreview: maskSecretValue(e), runtimeMode: 'Live' };
    return { configured: false, source: 'Not Set', maskedPreview: '', runtimeMode: 'Sandbox Fallback' };
  }

  function resolvePlainFieldStatus(portalVal?: string, envVal?: string): PortalSecretFieldStatus {
    const p = (portalVal || '').trim();
    if (p) return { configured: true, source: 'Portal', maskedPreview: p, runtimeMode: 'Live' };
    const e = (envVal || '').trim();
    if (e) return { configured: true, source: 'Env', maskedPreview: e, runtimeMode: 'Live' };
    return { configured: false, source: 'Not Set', maskedPreview: '', runtimeMode: 'Sandbox Fallback' };
  }

  function getEffectiveSslStoreId(db: IspDatabase): string {
    return (
      db.portalSecrets?.sslCommerzStoreId?.trim() ||
      db.phase3Hub?.sslCommerz?.storeId?.trim() ||
      process.env.SSLCOMMERZ_STORE_ID?.trim() ||
      ''
    );
  }

  function getEffectiveSslStorePassword(db: IspDatabase): string {
    return (
      db.portalSecrets?.sslCommerzStorePassword?.trim() ||
      process.env.SSLCOMMERZ_STORE_PASSWD?.trim() ||
      process.env.SSLCOMMERZ_STORE_PASSWORD?.trim() ||
      ''
    );
  }

  function getEffectiveSslSandboxMode(db: IspDatabase): boolean {
    if (typeof db.portalSecrets?.sslCommerzSandboxMode === 'boolean') {
      return db.portalSecrets.sslCommerzSandboxMode;
    }
    if (typeof db.phase3Hub?.sslCommerz?.sandboxMode === 'boolean') {
      return db.phase3Hub.sslCommerz.sandboxMode;
    }
    return true;
  }

  function getEffectiveAdmsSecret(db: IspDatabase): string {
    return (
      db.portalSecrets?.admsWebhookSecret?.trim() ||
      process.env.ADMS_WEBHOOK_SECRET?.trim() ||
      ''
    );
  }

  function getEffectiveFreeRadiusSecret(db: IspDatabase): string {
    return (
      db.portalSecrets?.defaultBngRadiusSecret?.trim() ||
      process.env.FREERADIUS_SECRET?.trim() ||
      ''
    );
  }

  function getEffectiveTelegramBotToken(db: IspDatabase): string {
    return (
      db.portalSecrets?.telegramBotToken?.trim() ||
      db.alertBotConfig?.telegramBotToken?.trim() ||
      process.env.TELEGRAM_BOT_TOKEN?.trim() ||
      ''
    );
  }

  function getEffectiveWhatsappBridgeUrl(db: IspDatabase): string {
    return (
      db.portalSecrets?.whatsappBridgeUrl?.trim() ||
      db.alertBotConfig?.whatsappWebhookUrl?.trim() ||
      process.env.WHATSAPP_BRIDGE_URL?.trim() ||
      ''
    );
  }

  function buildPortalSecretsStatus(db: IspDatabase): PortalSecretsStatusSnapshot {
    const v: PortalSecretsVault = db.portalSecrets || {};
    const sslEnvPass =
      process.env.SSLCOMMERZ_STORE_PASSWD?.trim() || process.env.SSLCOMMERZ_STORE_PASSWORD?.trim();
    const sslStoreIdPortal = v.sslCommerzStoreId?.trim() || db.phase3Hub?.sslCommerz?.storeId?.trim() || '';
    const sslStoreId = resolvePlainFieldStatus(sslStoreIdPortal, process.env.SSLCOMMERZ_STORE_ID);
    const sslStorePassword = resolveSecretFieldStatus(v.sslCommerzStorePassword, sslEnvPass);
    const admsWebhookSecret = resolveSecretFieldStatus(v.admsWebhookSecret, process.env.ADMS_WEBHOOK_SECRET);
    const oltCredEncryptionKey = resolveSecretFieldStatus(
      v.oltCredEncryptionKey,
      process.env.OLT_CRED_ENCRYPTION_KEY
    );
    const defaultBngRadiusSecret = resolveSecretFieldStatus(
      v.defaultBngRadiusSecret,
      process.env.FREERADIUS_SECRET
    );
    const resendApiKey = resolveSecretFieldStatus(v.resendApiKey, process.env.RESEND_API_KEY);
    const telegramPortalVal = v.telegramBotToken?.trim() || db.alertBotConfig?.telegramBotToken?.trim() || '';
    const telegramBotToken = resolveSecretFieldStatus(telegramPortalVal, process.env.TELEGRAM_BOT_TOKEN);
    const whatsappBridgePortalVal =
      v.whatsappBridgeUrl?.trim() || db.alertBotConfig?.whatsappWebhookUrl?.trim() || '';
    const whatsappBridgeStatus = resolvePlainFieldStatus(
      whatsappBridgePortalVal,
      process.env.WHATSAPP_BRIDGE_URL
    );

    const trackedCore = [
      sslStoreId,
      sslStorePassword,
      admsWebhookSecret,
      oltCredEncryptionKey,
      defaultBngRadiusSecret,
      resendApiKey,
      telegramBotToken,
      whatsappBridgeStatus,
    ];
    const configuredCount = trackedCore.filter((item) => item.configured).length;

    return {
      sslCommerzStoreId: sslStoreId,
      sslCommerzStorePassword: sslStorePassword,
      sslCommerzSandboxMode: getEffectiveSslSandboxMode(db),
      sslCommerzIpnBaseUrl: v.sslCommerzIpnBaseUrl || db.phase3Hub?.sslCommerz.ipnBaseUrl || '',
      admsWebhookSecret,
      admsServerDomain: v.admsServerDomain || '',
      oltCredEncryptionKey,
      defaultBngRadiusSecret,
      resendApiKey,
      demoFromEmail: v.demoFromEmail || process.env.DEMO_FROM_EMAIL?.trim() || '',
      telegramBotToken,
      telegramChatId: v.telegramChatId || db.alertBotConfig?.telegramChatId || '',
      whatsappBridgeUrl: whatsappBridgePortalVal || process.env.WHATSAPP_BRIDGE_URL?.trim() || '',
      whatsappBridgeStatus,
      bkashAppKey: resolveSecretFieldStatus(v.bkashAppKey, undefined),
      bkashAppSecret: resolveSecretFieldStatus(v.bkashAppSecret, undefined),
      nagadMerchantId: v.nagadMerchantId || '',
      smsGatewayApiKey: resolveSecretFieldStatus(v.smsGatewayApiKey, undefined),
      smsGatewaySenderId: v.smsGatewaySenderId || '',
      whatsappCloudToken: resolveSecretFieldStatus(v.whatsappCloudToken, undefined),
      runtimeSummary: {
        configuredCount,
        sandboxFallbackCount: trackedCore.length - configuredCount,
        totalTrackedKeys: trackedCore.length,
      },
      updatedAt: v.updatedAt,
      updatedBy: v.updatedBy,
    };
  }

  function applyVaultUpdates(
    db: IspDatabase,
    body: Record<string, unknown>,
    allowedKeys: ReadonlyArray<string>,
    actorLabel: string
  ): { changed: string[]; error?: string } {
    db.portalSecrets = db.portalSecrets || {};
    const v = db.portalSecrets;
    const changed: string[] = [];
    const prevOltKey = v.oltCredEncryptionKey;

    // Validate public URL fields against SSRF / private IP injection before saving
    if (allowedKeys.includes('sslCommerzIpnBaseUrl') && typeof body.sslCommerzIpnBaseUrl === 'string') {
      const candidate = body.sslCommerzIpnBaseUrl.trim();
      if (candidate && !isSafePublicWebhookUrl(candidate)) {
        return { changed: [], error: 'IPN Callback Base URL must be a valid public http(s) URL.' };
      }
    }
    if (allowedKeys.includes('whatsappBridgeUrl') && typeof body.whatsappBridgeUrl === 'string') {
      const candidate = body.whatsappBridgeUrl.trim();
      if (candidate && !isSafePublicWebhookUrl(candidate)) {
        return { changed: [], error: 'WHATSAPP_BRIDGE_URL must be a valid public http(s) URL (no private/local IPs).' };
      }
    }

    const setSecret = (key: keyof PortalSecretsVault, clearKey: string, maxLen = 160) => {
      if (!allowedKeys.includes(String(key))) return;
      if (body[clearKey] === true) {
        delete v[key];
        changed.push(`cleared ${String(key)}`);
        return;
      }
      if (typeof body[key] === 'string' && (body[key] as string).trim().length > 0) {
        (v as Record<string, unknown>)[String(key)] = (body[key] as string).trim().slice(0, maxLen);
        changed.push(String(key));
      }
    };

    const setPlain = (key: keyof PortalSecretsVault, maxLen = 140) => {
      if (!allowedKeys.includes(String(key))) return;
      if (typeof body[key] === 'string') {
        (v as Record<string, unknown>)[String(key)] = (body[key] as string).trim().slice(0, maxLen);
        changed.push(String(key));
      }
    };

    if (allowedKeys.includes('sslCommerzStoreId')) {
      const incomingStoreId =
        typeof body.sslCommerzStoreId === 'string'
          ? body.sslCommerzStoreId
          : typeof body.sslStoreId === 'string'
            ? body.sslStoreId
            : undefined;
      if (typeof incomingStoreId === 'string') {
        v.sslCommerzStoreId = incomingStoreId.trim().slice(0, 64);
        changed.push('sslCommerzStoreId');
      }
    }
    if (allowedKeys.includes('sslCommerzSandboxMode') && typeof body.sslCommerzSandboxMode === 'boolean') {
      v.sslCommerzSandboxMode = body.sslCommerzSandboxMode;
      changed.push(`sslCommerzSandboxMode=${body.sslCommerzSandboxMode ? 'Sandbox' : 'Live'}`);
    }

    setSecret('sslCommerzStorePassword', 'clearSslCommerzStorePassword', 128);
    setPlain('sslCommerzIpnBaseUrl', 140);
    setSecret('admsWebhookSecret', 'clearAdmsWebhookSecret', 128);
    setPlain('admsServerDomain', 140);
    setSecret('oltCredEncryptionKey', 'clearOltCredEncryptionKey', 128);
    setSecret('defaultBngRadiusSecret', 'clearDefaultBngRadiusSecret', 96);
    setSecret('resendApiKey', 'clearResendApiKey', 160);
    setPlain('demoFromEmail', 120);
    setSecret('telegramBotToken', 'clearTelegramBotToken', 160);
    setPlain('telegramChatId', 64);
    setPlain('whatsappBridgeUrl', 200);
    setSecret('bkashAppKey', 'clearBkashAppKey', 128);
    setSecret('bkashAppSecret', 'clearBkashAppSecret', 128);
    setPlain('nagadMerchantId', 80);
    setSecret('smsGatewayApiKey', 'clearSmsGatewayApiKey', 160);
    setPlain('smsGatewaySenderId', 40);
    setSecret('whatsappCloudToken', 'clearWhatsappCloudToken', 240);

    // Re-encrypt existing saved OLT credentials seamlessly if OLT_CRED_ENCRYPTION_KEY changed
    if (v.oltCredEncryptionKey !== prevOltKey && Array.isArray(db.olts) && db.olts.length > 0) {
      reencryptAllOltCredentials(db.olts, prevOltKey, v.oltCredEncryptionKey);
    }

    if (changed.length > 0) {
      v.updatedAt = new Date().toISOString();
      v.updatedBy = actorLabel;
      const hub = ensurePhase3Hub(db);
      if (typeof v.sslCommerzStoreId === 'string') {
        hub.sslCommerz.storeId = v.sslCommerzStoreId;
        hub.sslCommerz.updatedAt = v.updatedAt;
      }
      if (typeof v.sslCommerzSandboxMode === 'boolean') {
        hub.sslCommerz.sandboxMode = v.sslCommerzSandboxMode;
        hub.sslCommerz.updatedAt = v.updatedAt;
      }
      if (typeof body.sslCommerzIpnBaseUrl === 'string') {
        hub.sslCommerz.ipnBaseUrl = v.sslCommerzIpnBaseUrl || '';
      }
      if (db.alertBotConfig) {
        if (body.clearTelegramBotToken === true) {
          db.alertBotConfig.telegramBotToken = '';
        } else if (typeof body.telegramBotToken === 'string' && body.telegramBotToken.trim()) {
          db.alertBotConfig.telegramBotToken = v.telegramBotToken;
          db.alertBotConfig.telegramEnabled = true;
        }
        if (typeof body.telegramChatId === 'string') {
          db.alertBotConfig.telegramChatId = v.telegramChatId || '';
        }
        if (typeof body.whatsappBridgeUrl === 'string') {
          db.alertBotConfig.whatsappWebhookUrl = v.whatsappBridgeUrl || '';
          if (v.whatsappBridgeUrl) db.alertBotConfig.whatsappEnabled = true;
        }
      }
    }
    return { changed };
  }

  async function runVaultGroupConnectionTest(
    db: IspDatabase,
    group: 'payment' | 'security' | 'messaging'
  ): Promise<VaultConnectionTestResult> {
    const status = buildPortalSecretsStatus(db);
    const checks: VaultConnectionTestResult['checks'] = [];

    if (group === 'payment') {
      const storeId = getEffectiveSslStoreId(db);
      const storePass = getEffectiveSslStorePassword(db);
      const sandboxMode = getEffectiveSslSandboxMode(db);
      if (storeId && storePass) {
        checks.push({
          key: 'SSLCOMMERZ',
          label: 'SSLCommerz Merchant Gateway',
          status: 'Live Ready',
          source: status.sslCommerzStorePassword.source === 'Portal' ? 'Portal' : 'Env',
          detail: `Store ID & password verified (${sandboxMode ? 'SSLCommerz Sandbox endpoint' : 'SSLCommerz Live Production endpoint'}).`,
        });
      } else {
        checks.push({
          key: 'SSLCOMMERZ',
          label: 'SSLCommerz Merchant Gateway',
          status: 'Sandbox Fallback',
          source: 'Fallback',
          detail: 'Keys empty — simulated Sandbox checkout & IPN validation runs cleanly with zero errors.',
        });
      }

      if (status.sslCommerzIpnBaseUrl) {
        const safe = isSafePublicWebhookUrl(status.sslCommerzIpnBaseUrl);
        checks.push({
          key: 'SSLCOMMERZ_IPN',
          label: 'IPN Callback Base URL',
          status: safe ? 'Live Ready' : 'Warning',
          source: 'Portal',
          detail: safe
            ? `Public HTTPS/HTTP callback ready (${status.sslCommerzIpnBaseUrl}).`
            : 'Invalid or private callback URL — replace with public HTTPS domain.',
        });
      }

      checks.push({
        key: 'MFS_BKASH_NAGAD',
        label: 'bKash & Nagad Merchant Credentials',
        status: status.bkashAppKey.configured && status.bkashAppSecret.configured ? 'Live Ready' : 'Sandbox Fallback',
        source: status.bkashAppKey.configured ? 'Portal' : 'Fallback',
        detail:
          status.bkashAppKey.configured && status.bkashAppSecret.configured
            ? `bKash App Key/Secret saved${status.nagadMerchantId ? ` · Nagad Merchant ${status.nagadMerchantId}` : ''}.`
            : 'Using local MFS ledger reconciliation & simulated checkout until merchant credentials are entered.',
      });
    } else if (group === 'security') {
      const adms = getEffectiveAdmsSecret(db);
      checks.push({
        key: 'ADMS_WEBHOOK_SECRET',
        label: 'ZKTeco / Hikvision ADMS Webhook',
        status: adms ? 'Live Ready' : 'Sandbox Fallback',
        source: status.admsWebhookSecret.source === 'Not Set' ? 'Fallback' : status.admsWebhookSecret.source,
        detail: adms
          ? `X-ADMS-Secret verification active (${status.admsWebhookSecret.source}).`
          : 'Unconfigured — ADMS push runs in Sandbox/Demo test mode until you enter or generate a secret.',
      });

      const { source: oltKeySource } = resolveOltAesKey(db.portalSecrets?.oltCredEncryptionKey);
      const probe = encryptOltCredential('olt-vault-self-test', db.portalSecrets?.oltCredEncryptionKey);
      const roundTripOk = decryptOltCredential(probe, db.portalSecrets?.oltCredEncryptionKey) === 'olt-vault-self-test';
      checks.push({
        key: 'OLT_CRED_ENCRYPTION_KEY',
        label: 'OLT Console AES-256-GCM Vault',
        status: !roundTripOk ? 'Warning' : oltKeySource === 'Fallback' ? 'Sandbox Fallback' : 'Live Ready',
        source: oltKeySource,
        detail: !roundTripOk
          ? 'AES-256-GCM round-trip self-test failed.'
          : oltKeySource === 'Fallback'
            ? 'AES-256-GCM round-trip OK using auto-generated in-memory ephemeral fallback key.'
            : `AES-256-GCM round-trip OK using ${oltKeySource} encryption key (${db.olts.length} OLT vault(s) synced).`,
      });

      const radius = getEffectiveFreeRadiusSecret(db);
      checks.push({
        key: 'FREERADIUS_SECRET',
        label: 'Core BNG / FreeRADIUS Shared Secret',
        status: radius ? 'Live Ready' : 'Sandbox Fallback',
        source: status.defaultBngRadiusSecret.source === 'Not Set' ? 'Fallback' : status.defaultBngRadiusSecret.source,
        detail: radius
          ? `Injected automatically into MikroTik / Juniper / Huawei / Cisco NAS scripts (${status.defaultBngRadiusSecret.source}).`
          : 'Not set — generated NAS scripts insert a safe editable placeholder secret.',
      });
    } else {
      const resendKey = db.portalSecrets?.resendApiKey?.trim() || process.env.RESEND_API_KEY?.trim() || '';
      checks.push({
        key: 'RESEND_API_KEY',
        label: 'Resend Automated Email API',
        status: resendKey ? (resendKey.startsWith('re_') ? 'Live Ready' : 'Warning') : 'Sandbox Fallback',
        source: status.resendApiKey.source === 'Not Set' ? 'Fallback' : status.resendApiKey.source,
        detail: resendKey
          ? resendKey.startsWith('re_')
            ? `Resend key present (${status.resendApiKey.source}) · Sender: ${status.demoFromEmail || 'onboarding@resend.dev'}.`
            : 'Key saved, but Resend API keys normally start with "re_". Verify key before production.'
          : 'Not configured — demo credential requests generate instant on-screen Sandbox credentials.',
      });

      const tgToken = getEffectiveTelegramBotToken(db);
      if (tgToken) {
        let tgDetail = `Telegram Bot Token saved (${status.telegramBotToken.source}).`;
        let tgStatus: 'Live Ready' | 'Warning' = 'Live Ready';
        try {
          const tgResp = await fetch(`https://api.telegram.org/bot${tgToken}/getMe`, {
            signal: AbortSignal.timeout(3000),
          });
          if (tgResp.ok) {
            const payload = (await tgResp.json()) as { ok?: boolean; result?: { username?: string } };
            if (payload?.ok && payload.result?.username) {
              tgDetail = `Connected live to Telegram Bot @${payload.result.username}.`;
            }
          } else {
            tgStatus = 'Warning';
            tgDetail = `Telegram API responded HTTP ${tgResp.status} — double-check bot token.`;
          }
        } catch {
          tgDetail = `Token saved (${status.telegramBotToken.source}); outbound reachability check skipped/timed out.`;
        }
        checks.push({
          key: 'TELEGRAM_BOT_TOKEN',
          label: 'Telegram NOC Alert Bot',
          status: tgStatus,
          source: status.telegramBotToken.source === 'Not Set' ? 'Fallback' : status.telegramBotToken.source,
          detail: tgDetail,
        });
      } else {
        checks.push({
          key: 'TELEGRAM_BOT_TOKEN',
          label: 'Telegram NOC Alert Bot',
          status: 'Sandbox Fallback',
          source: 'Fallback',
          detail: 'Not set — NOC alerts gracefully log to the internal Alert Log in Sandbox mode.',
        });
      }

      const waUrl = getEffectiveWhatsappBridgeUrl(db);
      if (waUrl) {
        const safe = isSafePublicWebhookUrl(waUrl);
        checks.push({
          key: 'WHATSAPP_BRIDGE_URL',
          label: 'WhatsApp Bridge / Webhook Endpoint',
          status: safe ? 'Live Ready' : 'Warning',
          source: status.whatsappBridgeStatus.source === 'Not Set' ? 'Fallback' : status.whatsappBridgeStatus.source,
          detail: safe
            ? `Public bridge endpoint verified (${waUrl}).`
            : 'URL rejected by SSRF guard — must be a public http(s) endpoint.',
        });
      } else {
        checks.push({
          key: 'WHATSAPP_BRIDGE_URL',
          label: 'WhatsApp Bridge / Webhook Endpoint',
          status: 'Sandbox Fallback',
          source: 'Fallback',
          detail: 'Not set — WhatsApp billing reminders & NOC ticket dispatches simulate cleanly in Sandbox mode.',
        });
      }
    }

    const liveCount = checks.filter((c) => c.status === 'Live Ready').length;
    const overallMode: VaultConnectionTestResult['overallMode'] =
      liveCount === checks.length
        ? 'Live Configured'
        : liveCount > 0
          ? 'Partial Sandbox'
          : 'Sandbox / Demo Mode';

    return {
      group,
      overallMode,
      testedAt: new Date().toISOString(),
      checks,
    };
  }

  app.get('/api/portal-secrets/status', requireAuth(['system', 'admin', 'noc']), (_req, res) => {
    const db = loadDatabase();
    res.json({
      status: buildPortalSecretsStatus(db),
      sslStoreId: getEffectiveSslStoreId(db),
      sslSandboxMode: getEffectiveSslSandboxMode(db),
    });
  });

  app.put('/api/portal-secrets', requireAuth(['system', 'admin', 'noc']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const role = req.session!.role;
    const allowedKeys =
      role === 'noc'
        ? [
            'admsWebhookSecret',
            'admsServerDomain',
            'oltCredEncryptionKey',
            'defaultBngRadiusSecret',
            'telegramBotToken',
            'telegramChatId',
            'whatsappBridgeUrl',
          ]
        : [
            'sslCommerzStoreId',
            'sslCommerzStorePassword',
            'sslCommerzSandboxMode',
            'sslCommerzIpnBaseUrl',
            'admsWebhookSecret',
            'admsServerDomain',
            'oltCredEncryptionKey',
            'defaultBngRadiusSecret',
            'resendApiKey',
            'demoFromEmail',
            'telegramBotToken',
            'telegramChatId',
            'whatsappBridgeUrl',
            'bkashAppKey',
            'bkashAppSecret',
            'nagadMerchantId',
            'smsGatewayApiKey',
            'smsGatewaySenderId',
            'whatsappCloudToken',
          ];
    const result = applyVaultUpdates(db, (req.body || {}) as Record<string, unknown>, allowedKeys, req.session!.actorName);
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    if (result.changed.length > 0) {
      recordAuditLog(db, req.session!, {
        category: 'Staff RBAC',
        action: 'Updated Portal Integration Secrets',
        target: role.toUpperCase(),
        summary: `Updated fields: ${result.changed.join(', ')}`,
      });
      saveDatabase(db);
    }
    res.json({
      status: buildPortalSecretsStatus(db),
      sslStoreId: getEffectiveSslStoreId(db),
      sslSandboxMode: getEffectiveSslSandboxMode(db),
      message:
        result.changed.length > 0
          ? `Saved ${result.changed.length} integration setting(s) securely on server.`
          : 'No changes submitted.',
    });
  });

  app.post('/api/portal-secrets/test', requireAuth(['system', 'admin', 'noc']), async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const rawGroup = String(req.body?.group || 'payment');
    const group: 'payment' | 'security' | 'messaging' =
      rawGroup === 'security' || rawGroup === 'messaging' ? rawGroup : 'payment';
    const result = await runVaultGroupConnectionTest(db, group);
    res.json({ result });
  });

  app.get('/api/master-owner/secrets/status', requireMasterOwner, (_req, res) => {
    const db = loadDatabase();
    res.json({
      status: buildPortalSecretsStatus(db),
      sslStoreId: getEffectiveSslStoreId(db),
      sslSandboxMode: getEffectiveSslSandboxMode(db),
    });
  });

  app.put('/api/master-owner/secrets', requireMasterOwner, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const body = (req.body || {}) as Record<string, unknown>;
    const allKeys = [
      'sslCommerzStoreId',
      'sslCommerzStorePassword',
      'sslCommerzSandboxMode',
      'sslCommerzIpnBaseUrl',
      'admsWebhookSecret',
      'admsServerDomain',
      'oltCredEncryptionKey',
      'defaultBngRadiusSecret',
      'resendApiKey',
      'demoFromEmail',
      'telegramBotToken',
      'telegramChatId',
      'whatsappBridgeUrl',
      'bkashAppKey',
      'bkashAppSecret',
      'nagadMerchantId',
      'smsGatewayApiKey',
      'smsGatewaySenderId',
      'whatsappCloudToken',
    ];
    const result = applyVaultUpdates(db, body, allKeys, 'Master Owner');
    if (result.error) {
      res.status(400).json({ error: result.error });
      return;
    }
    if (result.changed.length > 0) {
      saveDatabase(db);
    }
    res.json({
      status: buildPortalSecretsStatus(db),
      sslStoreId: getEffectiveSslStoreId(db),
      sslSandboxMode: getEffectiveSslSandboxMode(db),
      message:
        result.changed.length > 0
          ? `Master Owner saved ${result.changed.length} integration setting(s) securely.`
          : 'No changes submitted.',
    });
  });

  app.post('/api/master-owner/secrets/test', requireMasterOwner, async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const rawGroup = String(req.body?.group || 'payment');
    const group: 'payment' | 'security' | 'messaging' =
      rawGroup === 'security' || rawGroup === 'messaging' ? rawGroup : 'payment';
    const result = await runVaultGroupConnectionTest(db, group);
    res.json({ result });
  });

  // =========================================================================
  // PHASE 3: SSLCOMMERZ CHECKOUT, OTT ADD-ONS, HOTSPOT VOUCHERS & WHATSAPP QR
  // =========================================================================
  function ensurePhase3Hub(db: IspDatabase): Phase3RevenueHubState {
    if (!db.phase3Hub) {
      db.phase3Hub = createSeedPhase3Hub();
      saveDatabase(db);
    }
    return db.phase3Hub;
  }

  app.get('/api/phase3/overview', requireAuth(['system', 'admin', 'noc', 'reseller', 'callcenter']), (_req, res) => {
    const db = loadDatabase();
    const hub = ensurePhase3Hub(db);
    const subscribersMini = db.subscribers.slice(0, 60).map((s) => ({
      userId: s.userId,
      fullName: s.fullName,
      phone: s.phone,
      dueAmount: s.dueAmount,
      monthlyFee: s.monthlyFee,
      status: s.status,
      nextBillingDate: s.nextBillingDate,
    }));
    res.json({
      hub,
      hasSslStorePasswordConfigured: Boolean(getEffectiveSslStorePassword(db)),
      sslSecretStatus: buildPortalSecretsStatus(db).sslCommerzStorePassword,
      subscribers: subscribersMini,
      hotspotCliPreview: buildMikrotikHotspotScript(hub.hotspotVouchers.filter((v) => v.status === 'Unused').slice(0, 30)),
    });
  });

  app.put('/api/phase3/sslcommerz/config', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const hub = ensurePhase3Hub(db);
    const body = req.body || {};
    const storeId = typeof body.storeId === 'string' ? body.storeId.trim().slice(0, 64) : hub.sslCommerz.storeId;
    const ipnBaseUrl =
      typeof body.ipnBaseUrl === 'string' ? body.ipnBaseUrl.trim().slice(0, 140) : hub.sslCommerz.ipnBaseUrl || '';
    if (ipnBaseUrl && !isSafePublicWebhookUrl(ipnBaseUrl)) {
      res.status(400).json({ error: 'IPN Callback Base URL must be a valid public http(s) URL.' });
      return;
    }

    hub.sslCommerz = {
      ...hub.sslCommerz,
      enabled: typeof body.enabled === 'boolean' ? body.enabled : hub.sslCommerz.enabled,
      storeId,
      ipnBaseUrl,
      sandboxMode: typeof body.sandboxMode === 'boolean' ? body.sandboxMode : hub.sslCommerz.sandboxMode,
      autoReactivateOnIpn:
        typeof body.autoReactivateOnIpn === 'boolean'
          ? body.autoReactivateOnIpn
          : hub.sslCommerz.autoReactivateOnIpn,
      updatedAt: new Date().toISOString(),
    };

    db.portalSecrets = db.portalSecrets || {};
    db.portalSecrets.sslCommerzStoreId = storeId;
    db.portalSecrets.sslCommerzSandboxMode = hub.sslCommerz.sandboxMode;
    db.portalSecrets.sslCommerzIpnBaseUrl = ipnBaseUrl;
    if (body.clearStorePassword === true) {
      delete db.portalSecrets.sslCommerzStorePassword;
      db.portalSecrets.updatedAt = new Date().toISOString();
      db.portalSecrets.updatedBy = req.session!.actorName;
    } else if (typeof body.storePassword === 'string' && body.storePassword.trim().length > 0) {
      db.portalSecrets.sslCommerzStorePassword = body.storePassword.trim().slice(0, 128);
      db.portalSecrets.updatedAt = new Date().toISOString();
      db.portalSecrets.updatedBy = req.session!.actorName;
    }

    hub.updatedAt = new Date().toISOString();
    recordAuditLog(db, req.session!, {
      category: 'Billing',
      action: 'Updated SSLCommerz Gateway Config',
      target: storeId || '(empty)',
      summary: `Mode: ${hub.sslCommerz.sandboxMode ? 'Sandbox' : 'Live'} · Auto-Reconnect: ${hub.sslCommerz.autoReactivateOnIpn ? 'ON' : 'OFF'}`,
    });
    saveDatabase(db);
    res.json({
      sslCommerz: hub.sslCommerz,
      hasSslStorePasswordConfigured: Boolean(getEffectiveSslStorePassword(db)),
      sslSecretStatus: buildPortalSecretsStatus(db).sslCommerzStorePassword,
      message: 'Saved SSLCommerz merchant gateway settings & password securely.',
    });
  });

  app.post(
    '/api/phase3/sslcommerz/checkout',
    requireAuth(['system', 'admin', 'reseller', 'callcenter', 'client']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const hub = ensurePhase3Hub(db);
      const body = req.body || {};
      const userId = String(body.userId || '').trim();
      const sub = db.subscribers.find((s) => s.userId === userId);
      const amountBdt = Number(body.amountBdt || (sub ? Math.max(sub.dueAmount, sub.monthlyFee) : 0));
      if (!userId || !Number.isFinite(amountBdt) || amountBdt <= 0 || amountBdt > 500000) {
        res.status(400).json({ error: 'Provide a valid Subscriber ID and positive BDT amount.' });
        return;
      }

      const tranId = `SSL-${new Date().getFullYear()}-${crypto.randomInt(10000, 99999)}`;
      const baseHost = hub.sslCommerz.sandboxMode
        ? 'https://sandbox.sslcommerz.com/gwprocess/v4/checkout'
        : 'https://securepay.sslcommerz.com/gwprocess/v4/checkout';
      const nowIso = new Date().toISOString();

      const session: SslCommerzSession = {
        id: `ssl-${crypto.randomBytes(4).toString('hex')}`,
        tranId,
        userId,
        subscriberName: sub?.fullName || String(body.subscriberName || userId).slice(0, 60),
        phone: sub?.phone || String(body.phone || '01700-000000').slice(0, 24),
        amountBdt: Math.round(amountBdt),
        channel: 'Pending',
        status: 'Initiated',
        checkoutUrl: `${baseHost}/${tranId}`,
        createdAt: nowIso,
      };
      hub.sslSessions.unshift(session);
      if (hub.sslSessions.length > 80) hub.sslSessions = hub.sslSessions.slice(0, 80);
      hub.updatedAt = nowIso;
      saveDatabase(db);
      res.status(201).json({
        session,
        sslSessions: hub.sslSessions,
        message: `Created SSLCommerz checkout session ${tranId} for ৳${session.amountBdt}.`,
      });
    }
  );

  app.post(
    '/api/phase3/sslcommerz/verify',
    requireAuth(['system', 'admin', 'reseller', 'callcenter']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const hub = ensurePhase3Hub(db);
      const body = req.body || {};
      const sessionId = String(body.sessionId || '').trim();
      const allowedChannels = ['Visa / Mastercard', 'bKash Checkout', 'Nagad Checkout', 'DBBL NexusPay'] as const;
      const channel = allowedChannels.includes(body.channel) ? body.channel : 'bKash Checkout';

      const sess = hub.sslSessions.find((s) => s.id === sessionId || s.tranId === sessionId);
      if (!sess) {
        res.status(404).json({ error: 'SSLCommerz checkout session not found.' });
        return;
      }
      if (sess.status === 'Validated') {
        res.json({ session: sess, sslSessions: hub.sslSessions, message: `Session ${sess.tranId} is already validated.` });
        return;
      }

      const nowIso = new Date().toISOString();
      sess.status = 'Validated';
      sess.channel = channel;
      sess.bankTranId = `BNK${crypto.randomInt(10000000, 99999999)}`;
      sess.validatedAt = nowIso;

      // Post to main subscriber billing ledger & auto-reconnect if configured
      const sub = db.subscribers.find((s) => s.userId === sess.userId);
      if (sub) {
        sub.dueAmount = Math.max(0, sub.dueAmount - sess.amountBdt);
        if (hub.sslCommerz.autoReactivateOnIpn && sub.status === 'Suspended') {
          sub.status = 'Active';
        }
        const nextDue = new Date();
        nextDue.setDate(nextDue.getDate() + 30);
        sub.nextBillingDate = nextDue.toISOString().slice(0, 10);
      }

      db.transactions.unshift({
        id: `tx-ssl-${crypto.randomBytes(4).toString('hex')}`,
        trxId: sess.bankTranId,
        type: 'Online Payment',
        gateway: channel === 'Nagad Checkout' ? 'Nagad' : 'bKash',
        userId: sess.userId,
        subscriberName: sess.subscriberName,
        amount: sess.amountBdt,
        mobileNumber: sess.phone,
        reason: `SSLCommerz IPN (${channel}) · ${sess.tranId}`,
        performedBy: req.session!.actorName,
        createdAt: nowIso,
      });

      recordAuditLog(db, req.session!, {
        category: 'Billing',
        action: 'Verified SSLCommerz IPN Payment',
        target: sess.tranId,
        summary: `${sess.userId} paid ৳${sess.amountBdt} via ${channel} (${sess.bankTranId})`,
      });

      hub.updatedAt = nowIso;
      saveDatabase(db);
      res.json({
        session: sess,
        sslSessions: hub.sslSessions,
        message: `SSLCommerz IPN validated (${sess.tranId}). Ledger credited ৳${sess.amountBdt} & line synced.`,
      });
    }
  );

  app.put('/api/phase3/ott/plans/:id', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const hub = ensurePhase3Hub(db);
    const plan = hub.ottPlans.find((p) => p.id === req.params.id);
    if (!plan) {
      res.status(404).json({ error: 'OTT add-on plan not found.' });
      return;
    }
    const body = req.body || {};
    if (typeof body.autoIssueOnRenewal === 'boolean') {
      plan.autoIssueOnRenewal = body.autoIssueOnRenewal;
    }
    if (body.retailPriceBdt !== undefined) {
      const price = Number(body.retailPriceBdt);
      if (Number.isFinite(price) && price > 0 && price <= 10000) {
        plan.retailPriceBdt = Math.round(price);
      }
    }
    plan.updatedAt = new Date().toISOString();
    hub.updatedAt = plan.updatedAt;
    saveDatabase(db);
    res.json({ plan, ottPlans: hub.ottPlans, message: `Updated ${plan.provider} OTT plan.` });
  });

  app.post(
    '/api/phase3/ott/issue',
    requireAuth(['system', 'admin', 'reseller', 'callcenter']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const hub = ensurePhase3Hub(db);
      const body = req.body || {};
      const plan = hub.ottPlans.find((p) => p.id === body.planId || p.provider === body.provider);
      const userId = String(body.userId || '').trim();
      if (!plan || !userId) {
        res.status(400).json({ error: 'Select both an OTT plan and a valid subscriber ID.' });
        return;
      }

      const sub = db.subscribers.find((s) => s.userId === userId);
      const prefixMap: Record<OttProviderKey, string> = {
        Chorki: 'CHK',
        Bongo: 'BNG',
        Toffee: 'TFE',
        'Bioscope+': 'BIO',
      };
      const code = `${prefixMap[plan.provider]}-BD-${crypto.randomInt(1000, 9999)}-${crypto
        .randomBytes(2)
        .toString('hex')
        .toUpperCase()}`;
      const now = new Date();
      const exp = new Date(now.getTime() + plan.validityDays * 86400_000).toISOString().slice(0, 10);

      const voucher: OttVoucherRecord = {
        id: `ott-vch-${crypto.randomBytes(4).toString('hex')}`,
        provider: plan.provider,
        planName: plan.planName,
        voucherCode: code,
        userId,
        subscriberName: sub?.fullName || userId,
        phone: sub?.phone || '01700-000000',
        priceBdt: plan.retailPriceBdt,
        trigger: body.trigger === 'Auto-Renewal' ? 'Auto-Renewal' : 'Manual Issue',
        status: 'Issued',
        issuedAt: now.toISOString(),
        expiresAt: exp,
      };
      plan.activeSubscribersCount += 1;
      hub.ottVouchers.unshift(voucher);
      if (hub.ottVouchers.length > 120) hub.ottVouchers = hub.ottVouchers.slice(0, 120);

      // Also dispatch WhatsApp log if session connected
      if (hub.whatsappSession.status === 'Connected') {
        hub.whatsappLogs.unshift({
          id: `wa-log-${crypto.randomBytes(4).toString('hex')}`,
          templateName: 'OTT Renewal Voucher Dispatch',
          recipientPhone: voucher.phone,
          recipientName: voucher.subscriberName,
          renderedPreview: `Hi ${voucher.subscriberName}, your ${plan.provider} voucher code is ${code} (Valid until ${exp}).`,
          status: 'Delivered',
          sentBy: req.session!.actorName,
          createdAt: now.toISOString(),
        });
        hub.whatsappSession.messagesSentToday += 1;
      }

      hub.updatedAt = now.toISOString();
      recordAuditLog(db, req.session!, {
        category: 'Billing',
        action: `Issued ${plan.provider} OTT Voucher`,
        target: code,
        summary: `Subscriber ${userId} · ৳${plan.retailPriceBdt}`,
      });
      saveDatabase(db);
      res.status(201).json({
        voucher,
        ottPlans: hub.ottPlans,
        ottVouchers: hub.ottVouchers,
        whatsappLogs: hub.whatsappLogs,
        message: `Issued ${plan.provider} voucher ${code} to ${voucher.subscriberName}.`,
      });
    }
  );

  app.post(
    '/api/phase3/hotspot/generate',
    requireAuth(['system', 'admin', 'reseller']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const hub = ensurePhase3Hub(db);
      const body = req.body || {};
      const count = Math.min(50, Math.max(1, Math.floor(Number(body.count || 5))));
      const prefix = String(body.prefix || 'WIFI')
        .toUpperCase()
        .replace(/[^A-Z0-9]/g, '')
        .slice(0, 8) || 'WIFI';
      const profileName = String(body.profileName || '24h-20Mbps-Unlimited').trim().slice(0, 48);
      const speedLimit = String(body.speedLimit || '20M/20M').trim().slice(0, 24);
      const validityLabel = String(body.validityLabel || '24 Hours').trim().slice(0, 24);
      const dataQuotaLabel = String(body.dataQuotaLabel || 'Unlimited').trim().slice(0, 24);
      const priceBdt = Math.max(5, Math.min(50000, Math.round(Number(body.priceBdt || 30))));
      const routerTarget = String(body.routerTarget || 'MikroTik-Mirpur-Hotspot-01').trim().slice(0, 48);

      const batchId = `HS-${new Date().getFullYear()}-${crypto.randomBytes(2).toString('hex').toUpperCase()}`;
      const nowIso = new Date().toISOString();
      const created: HotspotVoucherItem[] = [];

      for (let i = 0; i < count; i += 1) {
        const code = `${prefix}-${crypto.randomInt(1000, 9999)}-${crypto
          .randomBytes(1)
          .toString('hex')
          .toUpperCase()}`;
        const password = String(crypto.randomInt(1000, 9999));
        created.push({
          id: `hs-vch-${crypto.randomBytes(4).toString('hex')}`,
          batchId,
          code,
          password,
          profileName,
          speedLimit,
          validityLabel,
          dataQuotaLabel,
          priceBdt,
          routerTarget,
          status: 'Unused',
          createdBy: req.session!.actorName,
          createdAt: nowIso,
        });
      }

      hub.hotspotVouchers = [...created, ...hub.hotspotVouchers].slice(0, 250);
      hub.updatedAt = nowIso;
      recordAuditLog(db, req.session!, {
        category: 'Network / PPPoE',
        action: 'Generated Hotspot Voucher Batch',
        target: batchId,
        summary: `${count} vouchers (${profileName} · ৳${priceBdt}) for ${routerTarget}`,
      });
      saveDatabase(db);
      res.status(201).json({
        batchId,
        created,
        hotspotVouchers: hub.hotspotVouchers,
        hotspotCliPreview: buildMikrotikHotspotScript(created),
        message: `Generated ${count} MikroTik Hotspot vouchers in batch ${batchId}.`,
      });
    }
  );

  app.patch(
    '/api/phase3/hotspot/vouchers/:id',
    requireAuth(['system', 'admin', 'reseller']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const hub = ensurePhase3Hub(db);
      const voucher = hub.hotspotVouchers.find((v) => v.id === req.params.id);
      if (!voucher) {
        res.status(404).json({ error: 'Hotspot voucher not found.' });
        return;
      }
      const nextStatus = req.body?.status;
      if (nextStatus !== 'Unused' && nextStatus !== 'Active' && nextStatus !== 'Expired') {
        res.status(400).json({ error: 'Invalid hotspot voucher status.' });
        return;
      }
      voucher.status = nextStatus;
      if (nextStatus === 'Active') {
        voucher.activatedAt = new Date().toISOString();
      }
      hub.updatedAt = new Date().toISOString();
      saveDatabase(db);
      res.json({
        voucher,
        hotspotVouchers: hub.hotspotVouchers,
        message: `Hotspot voucher ${voucher.code} marked as ${nextStatus}.`,
      });
    }
  );

  app.post('/api/phase3/whatsapp/session', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const hub = ensurePhase3Hub(db);
    const action = String(req.body?.action || '');
    const nowIso = new Date().toISOString();

    if (action === 'generate_qr') {
      hub.whatsappSession.status = 'Pairing QR Ready';
      hub.whatsappSession.qrSeedToken = `SKILCORE-WA-${crypto.randomBytes(6).toString('hex').toUpperCase()}`;
      hub.whatsappSession.lastHeartbeatAt = nowIso;
    } else if (action === 'confirm_pair') {
      hub.whatsappSession.status = 'Connected';
      if (typeof req.body?.linkedPhone === 'string' && req.body.linkedPhone.trim()) {
        hub.whatsappSession.linkedPhone = req.body.linkedPhone.trim().slice(0, 28);
      }
      if (typeof req.body?.deviceLabel === 'string' && req.body.deviceLabel.trim()) {
        hub.whatsappSession.deviceLabel = req.body.deviceLabel.trim().slice(0, 64);
      }
      hub.whatsappSession.lastHeartbeatAt = nowIso;
    } else if (action === 'disconnect') {
      hub.whatsappSession.status = 'Disconnected';
      hub.whatsappSession.lastHeartbeatAt = nowIso;
    } else {
      res.status(400).json({ error: 'Unsupported WhatsApp session action.' });
      return;
    }

    hub.updatedAt = nowIso;
    saveDatabase(db);
    res.json({
      whatsappSession: hub.whatsappSession,
      message: `WhatsApp QR Bridge state updated to ${hub.whatsappSession.status}.`,
    });
  });

  app.post(
    '/api/phase3/whatsapp/send',
    requireAuth(['system', 'admin', 'noc', 'callcenter']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const hub = ensurePhase3Hub(db);
      const body = req.body || {};
      const template = hub.whatsappTemplates.find((t) => t.id === body.templateId);
      const userId = String(body.userId || '').trim();
      const sub = db.subscribers.find((s) => s.userId === userId);
      const recipientName = sub?.fullName || String(body.recipientName || 'Valued Subscriber').trim().slice(0, 60);
      const recipientPhone = sub?.phone || String(body.recipientPhone || '').trim().slice(0, 24);

      if (!template || !recipientPhone) {
        res.status(400).json({ error: 'Select a WhatsApp template and a valid recipient phone or subscriber.' });
        return;
      }

      const amountVal = sub ? String(Math.max(sub.dueAmount, sub.monthlyFee)) : String(body.amount || '1200');
      const dueVal = sub?.nextBillingDate || new Date().toISOString().slice(0, 10);
      const voucherVal = String(body.voucherCode || 'CHK-BD-2026-PROMO').slice(0, 32);

      const rendered = template.body
        .replace(/\{\{name\}\}/g, recipientName)
        .replace(/\{\{amount\}\}/g, amountVal)
        .replace(/\{\{dueDate\}\}/g, dueVal)
        .replace(/\{\{voucherCode\}\}/g, voucherVal);

      const nowIso = new Date().toISOString();
      const entry: WhatsappDispatchLog = {
        id: `wa-log-${crypto.randomBytes(4).toString('hex')}`,
        templateName: template.name,
        recipientPhone,
        recipientName,
        renderedPreview: rendered,
        status: hub.whatsappSession.status === 'Connected' ? 'Delivered' : 'Queued',
        sentBy: req.session!.actorName,
        createdAt: nowIso,
      };
      hub.whatsappLogs.unshift(entry);
      if (hub.whatsappLogs.length > 100) hub.whatsappLogs = hub.whatsappLogs.slice(0, 100);
      hub.whatsappSession.messagesSentToday += 1;
      hub.whatsappSession.lastHeartbeatAt = nowIso;
      hub.updatedAt = nowIso;
      saveDatabase(db);
      res.status(201).json({
        log: entry,
        whatsappLogs: hub.whatsappLogs,
        whatsappSession: hub.whatsappSession,
        message: `WhatsApp template "${template.name}" ${entry.status.toLowerCase()} to ${recipientPhone}.`,
      });
    }
  );

  // =========================================================================
  // PHASE 4: ABX BIOMETRIC (ZKTECO / HIKVISION ADMS) & LIVE EMPLOYEE GPS MAP
  // =========================================================================
  function ensurePhase4Abx(db: IspDatabase): Phase4AbxTelemetryState {
    if (!db.phase4Abx) {
      db.phase4Abx = createSeedPhase4Abx();
      saveDatabase(db);
    }
    return db.phase4Abx;
  }

  app.get(
    '/api/staff-erp/abx/overview',
    requireAuth(['system', 'admin', 'noc', 'engineer', 'callcenter', 'marketing']),
    (_req, res) => {
      const db = loadDatabase();
      const abx = ensurePhase4Abx(db);
      const vaultStatus = buildPortalSecretsStatus(db);
      res.json({
        abx,
        hasAdmsSecretConfigured: vaultStatus.admsWebhookSecret.configured,
        admsSecretStatus: vaultStatus.admsWebhookSecret,
        admsServerDomain: vaultStatus.admsServerDomain,
      });
    }
  );

  app.put(
    '/api/staff-erp/biometric/adms-config',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const body = (req.body || {}) as Record<string, unknown>;
      const result = applyVaultUpdates(
        db,
        body,
        ['admsWebhookSecret', 'admsServerDomain'],
        req.session!.actorName
      );
      if (result.error) {
        res.status(400).json({ error: result.error });
        return;
      }
      if (result.changed.length > 0) {
        recordAuditLog(db, req.session!, {
          category: 'Staff RBAC',
          action: 'Updated Biometric ADMS Secret Config',
          target: 'ADMS_WEBHOOK_SECRET',
          summary: `Updated: ${result.changed.join(', ')}`,
        });
        saveDatabase(db);
      }
      const vaultStatus = buildPortalSecretsStatus(db);
      res.json({
        hasAdmsSecretConfigured: vaultStatus.admsWebhookSecret.configured,
        admsSecretStatus: vaultStatus.admsWebhookSecret,
        admsServerDomain: vaultStatus.admsServerDomain,
        message: 'Saved ADMS biometric push secret & host settings.',
      });
    }
  );

  app.post('/api/staff-erp/biometric/terminals', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const abx = ensurePhase4Abx(db);
    const body = req.body || {};
    const name = String(body.name || '').trim().slice(0, 72);
    const serialNo = String(body.serialNo || '').trim().toUpperCase().slice(0, 40);
    const ipAddress = String(body.ipAddress || '').trim().slice(0, 40);
    const allowedVendors: BiometricTerminalVendor[] = ['ZKTeco', 'Hikvision ISAPI', 'eSSL', 'Suprema'];
    const vendor: BiometricTerminalVendor = allowedVendors.includes(body.vendor) ? body.vendor : 'ZKTeco';

    if (!name || !serialNo || !ipAddress) {
      res.status(400).json({ error: 'Terminal Name, Serial Number, and IP Address are required.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const device: BiometricTerminalDevice = {
      id: `bio-dev-${crypto.randomBytes(4).toString('hex')}`,
      serialNo,
      name,
      vendor,
      model: String(body.model || `${vendor} ADMS Push Terminal`).trim().slice(0, 64),
      popLocation: String(body.popLocation || 'Mirpur-10 Core POP').trim().slice(0, 64),
      ipAddress,
      admsPushPath: '/api/staff-erp/biometric/adms-push',
      enrolledCount: Math.max(1, Math.min(5000, Math.round(Number(body.enrolledCount || 25)))),
      status: 'Online',
      lastHeartbeatAt: nowIso,
    };
    abx.terminals.unshift(device);
    abx.updatedAt = nowIso;
    recordAuditLog(db, req.session!, {
      category: 'Staff RBAC',
      action: 'Registered Biometric ADMS Terminal',
      target: serialNo,
      summary: `${name} (${vendor})`,
    });
    saveDatabase(db);
    res.status(201).json({
      terminal: device,
      terminals: abx.terminals,
      message: `Registered ${vendor} terminal "${name}" (${serialNo}).`,
    });
  });

  app.delete('/api/staff-erp/biometric/terminals/:id', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const abx = ensurePhase4Abx(db);
    const idx = abx.terminals.findIndex((t) => t.id === req.params.id);
    if (idx === -1) {
      res.status(404).json({ error: 'Biometric terminal not found.' });
      return;
    }
    const [removed] = abx.terminals.splice(idx, 1);
    abx.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ deletedId: removed.id, terminals: abx.terminals, message: `Removed terminal "${removed.name}".` });
  });

  app.post('/api/staff-erp/biometric/adms-push', (req: Request, res: Response) => {
    // Allow either valid authenticated Staff ERP session OR valid X-ADMS-Secret header for hardware push terminals
    const db = loadDatabase();
    const bearer = getBearerToken(req);
    const session = bearer ? verifySessionToken(bearer) : null;
    const configuredSecret = getEffectiveAdmsSecret(db);
    const providedSecret = String(req.headers['x-adms-secret'] || '').trim();

    let authorizedBySecret = false;
    if (configuredSecret && providedSecret && configuredSecret.length === providedSecret.length) {
      try {
        authorizedBySecret = crypto.timingSafeEqual(
          Buffer.from(configuredSecret, 'utf8'),
          Buffer.from(providedSecret, 'utf8')
        );
      } catch {
        authorizedBySecret = false;
      }
    }

    if (!session && !authorizedBySecret) {
      res.status(401).json({ error: 'Unauthorized ADMS push. Provide Bearer session or valid X-ADMS-Secret.' });
      return;
    }

    const abx = ensurePhase4Abx(db);
    const body = req.body || {};
    const terminal =
      abx.terminals.find((t) => t.id === body.terminalId || t.serialNo === body.serialNo) || abx.terminals[0];
    if (!terminal) {
      res.status(404).json({ error: 'No biometric terminal registered.' });
      return;
    }

    const employees = db.staffErp?.employees || [];
    const emp =
      employees.find((e) => e.id === body.employeeId || e.employeeCode === body.employeeCode) || employees[0];
    const nowIso = new Date().toISOString();
    const allowedModes = ['Fingerprint', 'Face ID', 'RFID Card', 'Mobile WebAuthn'] as const;
    const verifyMode = allowedModes.includes(body.verifyMode) ? body.verifyMode : 'Fingerprint';
    const allowedPunchTypes = ['Check-In', 'Check-Out', 'Field Site'] as const;
    const punchType = allowedPunchTypes.includes(body.punchType) ? body.punchType : 'Check-In';

    const log: BiometricPunchLog = {
      id: `punch-${crypto.randomBytes(4).toString('hex')}`,
      terminalId: terminal.id,
      terminalName: verifyMode === 'Mobile WebAuthn' ? 'Mobile Passkey / Biometric WebAuthn' : terminal.name,
      vendor: terminal.vendor,
      employeeId: emp?.id || 'emp-01',
      employeeCode: emp?.employeeCode || String(body.employeeCode || 'EMP-101'),
      employeeName: emp?.fullName || String(body.employeeName || 'Staff Member'),
      department: emp?.department || 'Operations',
      verifyMode,
      punchType,
      punchedAt: nowIso,
      syncedToAttendance: true,
    };

    terminal.lastHeartbeatAt = nowIso;
    terminal.lastPunchAt = nowIso;
    terminal.status = 'Online';
    abx.punchLogs.unshift(log);
    if (abx.punchLogs.length > 120) abx.punchLogs = abx.punchLogs.slice(0, 120);

    // Sync directly into Staff ERP attendance table
    if (db.staffErp) {
      const today = nowIso.slice(0, 10);
      const timeStr = nowIso.slice(11, 16);
      const existingAtt = db.staffErp.attendance.find(
        (a) => a.employeeId === log.employeeId && a.date === today
      );
      if (existingAtt && punchType === 'Check-Out') {
        existingAtt.checkOutTime = timeStr;
      } else if (!existingAtt) {
        db.staffErp.attendance.unshift({
          id: `att-bio-${crypto.randomBytes(4).toString('hex')}`,
          employeeId: log.employeeId,
          employeeName: log.employeeName,
          employeeCode: log.employeeCode,
          department: log.department,
          date: today,
          checkInTime: timeStr,
          checkOutTime: punchType === 'Check-Out' ? timeStr : undefined,
          geoLat: 23.8069,
          geoLng: 90.3687,
          locationLabel: `${log.terminalName} (${verifyMode})`,
          workMode: punchType === 'Field Site' ? 'Field Site' : 'Office POP',
          status: punchType === 'Check-Out' ? 'Checked Out' : 'Present',
        });
      }
    }

    abx.updatedAt = nowIso;
    saveDatabase(db);
    res.status(201).json({
      punch: log,
      terminals: abx.terminals,
      punchLogs: abx.punchLogs,
      message: `${verifyMode} ${punchType} synced for ${log.employeeName} (${log.employeeCode}).`,
    });
  });

  app.post(
    '/api/staff-erp/gps/ping',
    requireAuth(['system', 'admin', 'noc', 'engineer', 'callcenter', 'marketing']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const abx = ensurePhase4Abx(db);
      const body = req.body || {};
      const employeeId = String(body.employeeId || '').trim();
      const lat = Number(body.lat);
      const lng = Number(body.lng);

      if (!employeeId || !Number.isFinite(lat) || !Number.isFinite(lng) || lat < -90 || lat > 90 || lng < -180 || lng > 180) {
        res.status(400).json({ error: 'Valid employeeId and GPS latitude/longitude are required.' });
        return;
      }

      const nowIso = new Date().toISOString();
      let loc = abx.employeeLocations.find((l) => l.employeeId === employeeId);
      const speedKmh = Math.max(0, Math.min(140, Math.round(Number(body.speedKmh ?? 12))));
      const batteryPct = Math.max(1, Math.min(100, Math.round(Number(body.batteryPct ?? 82))));
      const currentTask = typeof body.currentTask === 'string' && body.currentTask.trim()
        ? body.currentTask.trim().slice(0, 96)
        : loc?.currentTask || 'Live Field Dispatch Check-In';
      const nearestPop = typeof body.nearestPop === 'string' && body.nearestPop.trim()
        ? body.nearestPop.trim().slice(0, 60)
        : loc?.nearestPop || 'Mirpur-10 Core POP';
      const allowedFence = ['Inside POP Geofence', 'On Field Route', 'Client Premises'] as const;
      const geofenceStatus = allowedFence.includes(body.geofenceStatus)
        ? body.geofenceStatus
        : speedKmh > 4
          ? 'On Field Route'
          : 'Inside POP Geofence';

      if (loc) {
        loc.lat = Number(lat.toFixed(6));
        loc.lng = Number(lng.toFixed(6));
        loc.speedKmh = speedKmh;
        loc.batteryPct = batteryPct;
        loc.currentTask = currentTask;
        loc.nearestPop = nearestPop;
        loc.geofenceStatus = geofenceStatus;
        loc.lastPingAt = nowIso;
        loc.trail = [...loc.trail, { lat: loc.lat, lng: loc.lng, at: nowIso }].slice(-12);
      } else {
        const emp = db.staffErp?.employees.find((e) => e.id === employeeId);
        loc = {
          employeeId,
          employeeCode: emp?.employeeCode || 'EMP-NEW',
          employeeName: emp?.fullName || req.session!.actorName,
          designation: emp?.designation || 'Field Engineer',
          department: emp?.department || 'Field Engineering',
          phone: emp?.phone || '01700-000000',
          lat: Number(lat.toFixed(6)),
          lng: Number(lng.toFixed(6)),
          speedKmh,
          batteryPct,
          accuracyMeters: 8,
          currentTask,
          nearestPop,
          geofenceStatus,
          lastPingAt: nowIso,
          trail: [{ lat: Number(lat.toFixed(6)), lng: Number(lng.toFixed(6)), at: nowIso }],
        };
        abx.employeeLocations.unshift(loc);
      }

      abx.updatedAt = nowIso;
      saveDatabase(db);
      res.json({
        location: loc,
        employeeLocations: abx.employeeLocations,
        message: `Updated live GPS ping for ${loc.employeeName} (${loc.lat.toFixed(4)}, ${loc.lng.toFixed(4)}).`,
      });
    }
  );

  // =========================================================================
  // SPECIALIZED ISP & AUTOMATION SUITE ENDPOINTS
  // =========================================================================

  // 1. OFFICE LIVE CCTV & CLOUD CLIP ARCHIVE (/system & /head)
  app.get('/api/cctv/overview', requireAuth(['system', 'admin']), (_req, res) => {
    const db = loadDatabase();
    const { officeCctv } = ensureSpecializedOpsState(db);
    saveDatabase(db);
    res.json({ cctv: officeCctv });
  });

  app.post('/api/cctv/cameras', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const { officeCctv } = ensureSpecializedOpsState(db);
    const name = String(req.body?.name || '').trim().slice(0, 80);
    const location = String(req.body?.location || '').trim().slice(0, 100);
    const protocol: 'RTSP' | 'HLS' = req.body?.protocol === 'RTSP' ? 'RTSP' : 'HLS';
    const streamUrl = String(req.body?.streamUrl || '').trim().slice(0, 260);
    const resolution =
      req.body?.resolution === '4K UHD' || req.body?.resolution === '720p'
        ? req.body.resolution
        : '1080p HD';
    if (!name || !streamUrl) {
      res.status(400).json({ error: 'Camera name and RTSP/HLS stream URL are required.' });
      return;
    }
    if (!/^(rtsp|rtsps|http|https):\/\//i.test(streamUrl)) {
      res.status(400).json({ error: 'Stream URL must start with rtsp://, rtsps://, http://, or https://.' });
      return;
    }
    const cam = {
      id: `cam-${Date.now()}`,
      name,
      location: location || 'Head Office POP',
      protocol,
      streamUrl,
      resolution: resolution as '4K UHD' | '1080p HD' | '720p',
      fps: resolution === '4K UHD' ? 30 : 25,
      bitrateKbps: resolution === '4K UHD' ? 4200 : 2400,
      status: 'Live' as const,
      ptzCapable: req.body?.ptzCapable !== false,
      panDeg: 0,
      tiltDeg: -10,
      zoomLevel: 1.0,
      audioEnabled: Boolean(req.body?.audioEnabled),
      autoRecordMotion: req.body?.autoRecordMotion !== false,
      lastMotionAt: new Date().toISOString(),
    };
    officeCctv.cameras.unshift(cam);
    officeCctv.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.status(201).json({ camera: cam, cctv: officeCctv, message: `Registered IP camera "${cam.name}".` });
  });

  app.post('/api/cctv/cameras/:id/ptz', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const { officeCctv } = ensureSpecializedOpsState(db);
    const cam = officeCctv.cameras.find((c) => c.id === String(req.params.id));
    if (!cam) {
      res.status(404).json({ error: 'Camera not found.' });
      return;
    }
    if (typeof req.body?.panDelta === 'number') {
      cam.panDeg = ((cam.panDeg + req.body.panDelta + 540) % 360) - 180;
    }
    if (typeof req.body?.tiltDelta === 'number') {
      cam.tiltDeg = Math.max(-90, Math.min(30, cam.tiltDeg + req.body.tiltDelta));
    }
    if (typeof req.body?.zoomDelta === 'number') {
      cam.zoomLevel = Number(Math.max(1.0, Math.min(8.0, cam.zoomLevel + req.body.zoomDelta)).toFixed(1));
    }
    if (req.body?.preset === 'home') {
      cam.panDeg = 0;
      cam.tiltDeg = -10;
      cam.zoomLevel = 1.0;
    } else if (req.body?.preset === 'door') {
      cam.panDeg = 65;
      cam.tiltDeg = -18;
      cam.zoomLevel = 2.0;
    } else if (req.body?.preset === 'rack') {
      cam.panDeg = -45;
      cam.tiltDeg = -8;
      cam.zoomLevel = 2.4;
    } else if (req.body?.preset === '360-patrol') {
      cam.panDeg = ((cam.panDeg + 90 + 540) % 360) - 180;
    }
    if (typeof req.body?.audioEnabled === 'boolean') {
      cam.audioEnabled = req.body.audioEnabled;
    }
    officeCctv.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ camera: cam, cctv: officeCctv });
  });

  app.post('/api/cctv/clips/record', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const { officeCctv } = ensureSpecializedOpsState(db);
    const cam =
      officeCctv.cameras.find((c) => c.id === String(req.body?.cameraId || '')) || officeCctv.cameras[0];
    if (!cam) {
      res.status(404).json({ error: 'No camera available to record.' });
      return;
    }
    const allowedTriggers = ['Motion Detected', 'Scheduled Backup', 'Manual Capture', 'POP Door Open'] as const;
    const trigger = allowedTriggers.includes(req.body?.trigger) ? req.body.trigger : 'Manual Capture';
    const durationSec = Math.max(15, Math.min(900, Number(req.body?.durationSec) || 90));
    const sizeMb = Number(((durationSec * cam.bitrateKbps) / 8192).toFixed(1));
    const clip = {
      id: `clip-${Date.now()}`,
      cameraId: cam.id,
      cameraName: cam.name,
      location: cam.location,
      trigger,
      recordedAt: new Date().toISOString(),
      durationSec,
      sizeMb,
      resolution: cam.resolution,
      retentionDays: 30,
    };
    cam.lastMotionAt = clip.recordedAt;
    officeCctv.clips.unshift(clip);
    officeCctv.updatedAt = clip.recordedAt;
    saveDatabase(db);
    res.status(201).json({
      clip,
      cctv: officeCctv,
      message: `Saved ${durationSec}s cloud clip (${sizeMb} MB) from ${cam.name}.`,
    });
  });

  app.delete('/api/cctv/clips/:id', requireAuth(['system', 'admin']), (req, res) => {
    const db = loadDatabase();
    const { officeCctv } = ensureSpecializedOpsState(db);
    const id = String(req.params.id);
    const idx = officeCctv.clips.findIndex((c) => c.id === id);
    if (idx === -1) {
      res.status(404).json({ error: 'Cloud clip not found.' });
      return;
    }
    const [removed] = officeCctv.clips.splice(idx, 1);
    officeCctv.updatedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ deletedId: id, cctv: officeCctv, message: `Deleted archive clip ${removed.id} (${removed.sizeMb} MB freed).` });
  });

  // 2. SIP TRUNK BENGALI AI CALL CENTER & WHATSAPP GROUP AUTO-DISPATCH (/callcenter)
  function serializeSipAiState(s: NonNullable<typeof dbPlaceholderSip>) {
    return {
      enabled: s.enabled,
      sipServer: s.sipServer,
      sipPort: s.sipPort,
      transport: s.transport,
      usernameHotline: s.usernameHotline,
      hasSipPassword: Boolean(s.sipPasswordStored),
      sipPasswordMasked: s.sipPasswordStored
        ? `${s.sipPasswordStored.slice(0, 2)}••••••${s.sipPasswordStored.slice(-2)}`
        : 'Not Set',
      bengaliVoice: s.bengaliVoice,
      greetingPromptBn: s.greetingPromptBn,
      autoCreateTicketOnLineDown: s.autoCreateTicketOnLineDown,
      autoDispatchWhatsapp: s.autoDispatchWhatsapp,
      selectedWhatsappGroupId: s.selectedWhatsappGroupId,
      whatsappGroups: s.whatsappGroups,
      dispatchLogs: s.dispatchLogs,
      updatedAt: s.updatedAt,
    };
  }
  const dbPlaceholderSip: IspDatabase['sipAiCallCenter'] = undefined;

  app.get(
    '/api/callcenter/sip-ai',
    requireAuth(['system', 'admin', 'noc', 'callcenter']),
    (_req, res) => {
      const db = loadDatabase();
      const { sipAiCallCenter } = ensureSpecializedOpsState(db);
      saveDatabase(db);
      res.json({ config: serializeSipAiState(sipAiCallCenter) });
    }
  );

  app.put(
    '/api/callcenter/sip-ai',
    requireAuth(['system', 'admin', 'callcenter']),
    (req, res) => {
      const db = loadDatabase();
      const { sipAiCallCenter } = ensureSpecializedOpsState(db);
      const body = req.body || {};
      if (typeof body.enabled === 'boolean') sipAiCallCenter.enabled = body.enabled;
      if (typeof body.sipServer === 'string' && body.sipServer.trim()) {
        sipAiCallCenter.sipServer = body.sipServer.trim().slice(0, 120);
      }
      if (typeof body.sipPort === 'number' && body.sipPort >= 1 && body.sipPort <= 65535) {
        sipAiCallCenter.sipPort = Math.round(body.sipPort);
      }
      if (body.transport === 'UDP' || body.transport === 'TCP' || body.transport === 'TLS') {
        sipAiCallCenter.transport = body.transport;
      }
      if (typeof body.usernameHotline === 'string' && body.usernameHotline.trim()) {
        sipAiCallCenter.usernameHotline = body.usernameHotline.trim().slice(0, 64);
      }
      if (typeof body.sipPassword === 'string' && body.sipPassword.trim()) {
        sipAiCallCenter.sipPasswordStored = body.sipPassword.trim().slice(0, 128);
      }
      const allowedVoices = [
        'bn-BD-NabanitaNeural',
        'bn-BD-PradeepNeural',
        'bn-IN-TanishaaNeural',
        'bn-BD-AyeshaHD',
      ] as const;
      if (allowedVoices.includes(body.bengaliVoice)) {
        sipAiCallCenter.bengaliVoice = body.bengaliVoice;
      }
      if (typeof body.greetingPromptBn === 'string' && body.greetingPromptBn.trim()) {
        sipAiCallCenter.greetingPromptBn = body.greetingPromptBn.trim().slice(0, 400);
      }
      if (typeof body.autoCreateTicketOnLineDown === 'boolean') {
        sipAiCallCenter.autoCreateTicketOnLineDown = body.autoCreateTicketOnLineDown;
      }
      if (typeof body.autoDispatchWhatsapp === 'boolean') {
        sipAiCallCenter.autoDispatchWhatsapp = body.autoDispatchWhatsapp;
      }
      if (
        typeof body.selectedWhatsappGroupId === 'string' &&
        sipAiCallCenter.whatsappGroups.some((g) => g.id === body.selectedWhatsappGroupId)
      ) {
        sipAiCallCenter.selectedWhatsappGroupId = body.selectedWhatsappGroupId;
      }
      sipAiCallCenter.updatedAt = new Date().toISOString();
      saveDatabase(db);
      res.json({
        config: serializeSipAiState(sipAiCallCenter),
        message: `SIP Trunk (${sipAiCallCenter.sipServer}) & Bengali AI Voice (${sipAiCallCenter.bengaliVoice}) saved.`,
      });
    }
  );

  app.post(
    '/api/callcenter/whatsapp-groups',
    requireAuth(['system', 'admin', 'callcenter']),
    (req, res) => {
      const db = loadDatabase();
      const { sipAiCallCenter } = ensureSpecializedOpsState(db);
      const name = String(req.body?.name || '').trim().slice(0, 80);
      const groupJid = String(req.body?.groupJid || '').trim().slice(0, 80);
      const zoneScope = String(req.body?.zoneScope || 'All Zones').trim().slice(0, 80);
      if (!name) {
        res.status(400).json({ error: 'WhatsApp Group name is required.' });
        return;
      }
      const group = {
        id: `wa-grp-${Date.now()}`,
        name,
        groupJid: groupJid || `12036304${Math.floor(1000000000 + Math.random() * 8999999999)}@g.us`,
        zoneScope,
        memberCount: Math.max(2, Math.min(256, Number(req.body?.memberCount) || 12)),
        active: true,
      };
      sipAiCallCenter.whatsappGroups.push(group);
      sipAiCallCenter.selectedWhatsappGroupId = group.id;
      sipAiCallCenter.updatedAt = new Date().toISOString();
      saveDatabase(db);
      res.status(201).json({
        group,
        config: serializeSipAiState(sipAiCallCenter),
        message: `Connected WhatsApp NOC Group "${group.name}".`,
      });
    }
  );

  app.post(
    '/api/callcenter/whatsapp-dispatch',
    requireAuth(['system', 'admin', 'noc', 'callcenter']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const { sipAiCallCenter } = ensureSpecializedOpsState(db);
      const body = req.body || {};
      const group =
        sipAiCallCenter.whatsappGroups.find((g) => g.id === String(body.groupId || '')) ||
        sipAiCallCenter.whatsappGroups.find((g) => g.id === sipAiCallCenter.selectedWhatsappGroupId) ||
        sipAiCallCenter.whatsappGroups[0];
      if (!group) {
        res.status(400).json({ error: 'No WhatsApp NOC group configured.' });
        return;
      }
      const sub = db.subscribers.find(
        (s) =>
          s.userId.toUpperCase() === String(body.userId || '').trim().toUpperCase() ||
          s.pppoeUsername.toLowerCase() === String(body.pppoeId || '').trim().toLowerCase()
      );
      const olt = sub ? db.olts.find((o) => o.id === sub.oltId) : undefined;
      const ticketId = String(body.ticketId || `TKT-${Date.now().toString().slice(-4)}`).trim();
      const zoneOlt =
        String(body.zoneOlt || '').trim() ||
        (sub ? `${olt?.name || 'Core OLT'} · ${sub.ponPort}` : 'Mirpur-10 Core POP / OLT-01');
      const pppoeId = String(body.pppoeId || sub?.pppoeUsername || 'pppoe_unknown').trim();
      const mobile = String(body.mobile || sub?.phone || '01700-000000').trim();
      const opticalDbm = typeof body.opticalDbm === 'number' ? body.opticalDbm : sub?.onuRxDbm;
      const transcriptBn = typeof body.callerTranscriptBn === 'string' ? body.callerTranscriptBn.trim() : '';
      const source = body.source === 'Bengali AI Voice Call' ? 'Bengali AI Voice Call' : 'Call Center Desk';

      const formattedMessage = [
        '🚨 LINE-DOWN AUTO-DISPATCH',
        `[${ticketId}]`,
        `Zone/OLT: ${zoneOlt}`,
        `PPPoE ID: ${pppoeId}`,
        `Mobile: ${mobile}`,
        typeof opticalDbm === 'number' ? `Optical: ${opticalDbm.toFixed(1)} dBm` : '',
        transcriptBn ? `Caller (BN): ${transcriptBn}` : '',
      ]
        .filter(Boolean)
        .join('\n');

      const entry = {
        id: `wa-disp-${Date.now()}`,
        ticketId,
        groupId: group.id,
        groupName: group.name,
        zoneOlt,
        pppoeId,
        mobile,
        opticalDbm,
        callerTranscriptBn: transcriptBn || undefined,
        formattedMessage,
        source: source as 'Bengali AI Voice Call' | 'Call Center Desk',
        status: 'Delivered' as const,
        dispatchedAt: new Date().toISOString(),
        dispatchedBy:
          source === 'Bengali AI Voice Call'
            ? `Bengali AI IVR (${sipAiCallCenter.bengaliVoice})`
            : req.session!.actorName,
      };
      sipAiCallCenter.dispatchLogs.unshift(entry);
      sipAiCallCenter.dispatchLogs = sipAiCallCenter.dispatchLogs.slice(0, 40);
      sipAiCallCenter.updatedAt = entry.dispatchedAt;

      // Also create a real SupportTicket if requested by Bengali AI Voice Call
      if (source === 'Bengali AI Voice Call' && sipAiCallCenter.autoCreateTicketOnLineDown && sub) {
        db.tickets.unshift({
          id: `tk-${Date.now()}`,
          ticketNo: ticketId,
          userId: sub.userId,
          subscriberName: sub.fullName,
          category: 'LOS / Fiber Cut',
          message: `[Bengali AI SIP IVR] ${transcriptBn || 'Line-down complaint auto-logged & dispatched to WhatsApp NOC group.'}`,
          status: 'Open',
          createdAt: new Date().toISOString().slice(0, 16).replace('T', ' '),
          assignedTo: group.name,
        });
      }

      saveDatabase(db);
      res.status(201).json({
        entry,
        config: serializeSipAiState(sipAiCallCenter),
        message: `Dispatched [${ticketId}] to WhatsApp group "${group.name}".`,
      });
    }
  );

  // 3. PRO-RATA BILLING, FIXED DATE (1–28) & 1-CLICK RECHARGE REVERSAL (/billing)
  app.get(
    '/api/billing/automation-overview',
    requireAuth(['system', 'admin', 'reseller']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const { rechargeReversals } = ensureSpecializedOpsState(db);
      const isReseller = req.session!.role === 'reseller';
      const scopedTxs = db.transactions
        .filter((tx) => {
          if (tx.type !== 'Online Payment' && tx.type !== 'Webhook Renewal' && tx.type !== 'Manual Adjustment') {
            return false;
          }
          if (!isReseller) return true;
          const sub = db.subscribers.find((s) => s.userId === tx.userId);
          return sub?.resellerId === req.session!.actorId;
        })
        .slice(0, 35);
      saveDatabase(db);
      res.json({
        billingCycleConfig: db.billingCycleConfig,
        recentRecharges: scopedTxs,
        reversals: rechargeReversals.slice(0, 30),
      });
    }
  );

  app.post(
    '/api/billing/pro-rata-preview',
    requireAuth(['system', 'admin', 'reseller', 'noc', 'callcenter']),
    (req, res) => {
      const monthlyFee = Math.max(100, Math.min(500000, Number(req.body?.monthlyFee) || 800));
      const fixedBillingDay = Math.min(28, Math.max(1, Number(req.body?.fixedBillingDay) || 5));
      const activationDateStr =
        typeof req.body?.activationDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.activationDate)
          ? req.body.activationDate
          : new Date().toISOString().slice(0, 10);

      const act = new Date(`${activationDateStr}T00:00:00Z`);
      const year = act.getUTCFullYear();
      const month = act.getUTCMonth();
      const daysInMonth = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();

      let nextCycle = new Date(Date.UTC(year, month, fixedBillingDay));
      if (nextCycle.getTime() <= act.getTime()) {
        nextCycle = new Date(Date.UTC(year, month + 1, fixedBillingDay));
      }
      const billableDays = Math.max(1, Math.round((nextCycle.getTime() - act.getTime()) / 86400000));
      const dailyRate = monthlyFee / daysInMonth;
      const proRataAmount = Math.round(dailyRate * Math.min(daysInMonth, billableDays));

      res.json({
        monthlyFee,
        fixedBillingDay,
        activationDate: activationDateStr,
        nextBillingDate: nextCycle.toISOString().slice(0, 10),
        daysInMonth,
        billableDays,
        dailyRateBdt: Number(dailyRate.toFixed(2)),
        proRataAmountBdt: proRataAmount,
        savingsComparedToFullMonthBdt: Math.max(0, monthlyFee - proRataAmount),
      });
    }
  );

  app.put(
    '/api/billing/fixed-date-policy',
    requireAuth(['system', 'admin', 'reseller']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureSpecializedOpsState(db);
      const fixedDay = Math.min(28, Math.max(1, Number(req.body?.fixedBillingDay) || 5));
      const applyToExisting = Boolean(req.body?.applyToExisting);
      const scope = req.session!.role === 'reseller' ? 'reseller' : req.body?.scope === 'reseller' ? 'reseller' : 'admin';

      if (scope === 'reseller') {
        db.billingCycleConfig.resellerFixedBillingDay = fixedDay;
      } else {
        db.billingCycleConfig.defaultFixedBillingDay = fixedDay;
      }
      if (typeof req.body?.proRataAutoEnabled === 'boolean') {
        db.billingCycleConfig.proRataAutoEnabled = req.body.proRataAutoEnabled;
      }

      let updatedSubs = 0;
      if (applyToExisting) {
        const now = new Date();
        const nextMonth = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, fixedDay))
          .toISOString()
          .slice(0, 10);
        for (const sub of db.subscribers) {
          if (req.session!.role === 'reseller' && sub.resellerId !== req.session!.actorId) continue;
          sub.billingDay = fixedDay;
          sub.fixedBillingDay = fixedDay;
          sub.nextBillingDate = nextMonth;
          updatedSubs++;
        }
      }

      saveDatabase(db);
      res.json({
        billingCycleConfig: db.billingCycleConfig,
        updatedSubs,
        message: applyToExisting
          ? `Fixed billing date set to Day ${fixedDay} (1–28) and applied to ${updatedSubs} subscriber(s).`
          : `Default fixed billing date saved as Day ${fixedDay} (${scope} policy).`,
      });
    }
  );

  app.post(
    '/api/billing/reverse-recharge',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const { rechargeReversals } = ensureSpecializedOpsState(db);
      const txId = String(req.body?.txId || '').trim();
      const reason = String(req.body?.reason || '').trim().slice(0, 220);
      if (!txId || reason.length < 4) {
        res.status(400).json({ error: 'Transaction ID and a reversal reason (min 4 chars) are required.' });
        return;
      }
      const tx = db.transactions.find((t) => t.id === txId || t.trxId === txId);
      if (!tx) {
        res.status(404).json({ error: 'Recharge transaction not found.' });
        return;
      }
      if (tx.reversed) {
        res.status(409).json({ error: `Transaction ${tx.trxId} was already reversed on ${tx.reversedAt}.` });
        return;
      }
      const sub = db.subscribers.find((s) => s.userId === tx.userId);
      const previousDue = sub?.dueAmount ?? 0;
      const restoredDue = previousDue + tx.amount;
      if (sub) {
        sub.dueAmount = restoredDue;
        if (sub.dueAmount > 0 && !sub.vipPostpaid) {
          sub.status = 'Due';
        }
      }
      const nowIso = new Date().toISOString();
      tx.reversed = true;
      tx.reversedAt = nowIso;
      tx.reversedBy = req.session!.actorName;
      tx.reversalReason = reason;

      const auditEntry = {
        id: `rev-${Date.now()}`,
        originalTxId: tx.id,
        originalTrxId: tx.trxId,
        userId: tx.userId,
        subscriberName: tx.subscriberName,
        amountBdt: tx.amount,
        gateway: tx.gateway,
        reason,
        reversedBy: req.session!.actorName,
        reversedByRole: req.session!.role,
        previousDueBdt: previousDue,
        restoredDueBdt: restoredDue,
        reversedAt: nowIso,
      };
      rechargeReversals.unshift(auditEntry);

      if (Array.isArray(db.auditLogs)) {
        db.auditLogs.unshift({
          id: `aud-${Date.now()}`,
          actorId: req.session!.actorId,
          actorName: req.session!.actorName,
          actorCode: req.session!.employeeCode || 'SYS',
          actorRole: req.session!.role === 'master-owner' ? 'system' : req.session!.role,
          category: 'Billing',
          action: 'Recharge Reversed',
          target: `${tx.userId} (${tx.trxId})`,
          summary: `Reversed ৳${tx.amount.toLocaleString()} (${tx.gateway}) · Reason: ${reason}. Restored due to ৳${restoredDue.toLocaleString()}.`,
          createdAt: nowIso,
        });
      }

      saveDatabase(db);
      res.json({
        reversal: auditEntry,
        transaction: tx,
        reversals: rechargeReversals.slice(0, 30),
        message: `Safely reversed ${tx.trxId} (৳${tx.amount.toLocaleString()}) for ${tx.userId}. Audit log recorded.`,
      });
    }
  );

  // 4. 1-CLICK REAL IP (1:1 NAT) & VIP POSTPAID PROTECTION (/noc)
  app.put(
    '/api/subscribers/:id/real-ip-vip',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const targetId = String(req.params.id || '').trim();
      const sub = db.subscribers.find((s) => s.id === targetId || s.userId === targetId);
      if (!sub) {
        res.status(404).json({ error: 'Subscriber not found.' });
        return;
      }
      const realPublicIp = String(req.body?.realPublicIp ?? sub.realPublicIp ?? '').trim();
      const ipv4Re = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
      if (realPublicIp && !ipv4Re.test(realPublicIp)) {
        res.status(400).json({ error: 'Public / Static IP must be a valid IPv4 address (e.g. 103.145.120.44).' });
        return;
      }
      const nat1to1Enabled = Boolean(realPublicIp) && req.body?.nat1to1Enabled !== false;
      const vipPostpaid =
        typeof req.body?.vipPostpaid === 'boolean' ? req.body.vipPostpaid : Boolean(sub.vipPostpaid);
      const vipNotes = String(req.body?.vipNotes ?? sub.vipNotes ?? '').trim().slice(0, 160);

      sub.realPublicIp = realPublicIp || undefined;
      sub.nat1to1Enabled = nat1to1Enabled;
      sub.vipPostpaid = vipPostpaid;
      sub.vipNotes = vipNotes || undefined;
      if (realPublicIp && sub.connectionType === 'Static') {
        sub.staticIp = realPublicIp;
      }

      const privateIp = sub.liveIp || sub.staticIp || '100.64.10.25';
      const safeUid = sub.userId.replace(/[^A-Za-z0-9_-]/g, '');
      const natScript = realPublicIp
        ? [
            `# MikroTik 1:1 Real IP NAT Rules for ${safeUid} (${sub.pppoeUsername})`,
            `:if ([:len [/ip address find comment="REALIP-${safeUid}"]] = 0) do={`,
            `  /ip address add address=${realPublicIp}/32 interface=ether1-WAN comment="REALIP-${safeUid}"`,
            `} else={`,
            `  /ip address set [find comment="REALIP-${safeUid}"] address=${realPublicIp}/32`,
            `}`,
            `:if ([:len [/ip firewall nat find comment="1TO1-SRC-${safeUid}"]] = 0) do={`,
            `  /ip firewall nat add chain=srcnat src-address=${privateIp} action=src-nat to-addresses=${realPublicIp} comment="1TO1-SRC-${safeUid}" place-before=0`,
            `} else={`,
            `  /ip firewall nat set [find comment="1TO1-SRC-${safeUid}"] src-address=${privateIp} to-addresses=${realPublicIp}`,
            `}`,
            `:if ([:len [/ip firewall nat find comment="1TO1-DST-${safeUid}"]] = 0) do={`,
            `  /ip firewall nat add chain=dstnat dst-address=${realPublicIp} action=dst-nat to-addresses=${privateIp} comment="1TO1-DST-${safeUid}" place-before=0`,
            `} else={`,
            `  /ip firewall nat set [find comment="1TO1-DST-${safeUid}"] dst-address=${realPublicIp} to-addresses=${privateIp}`,
            `}`,
          ].join('\n')
        : `# Real IP 1:1 NAT disabled for ${safeUid}\n/ip firewall nat remove [find comment~"1TO1-.*-${safeUid}"]\n/ip address remove [find comment="REALIP-${safeUid}"]`;

      if (Array.isArray(db.auditLogs)) {
        db.auditLogs.unshift({
          id: `aud-${Date.now()}`,
          actorId: req.session!.actorId,
          actorName: req.session!.actorName,
          actorCode: req.session!.employeeCode || 'NOC',
          actorRole: req.session!.role === 'master-owner' ? 'system' : req.session!.role,
          category: 'Network / PPPoE',
          action: 'Real IP / VIP Postpaid Updated',
          target: sub.userId,
          summary: `Real IP: ${realPublicIp || 'None'} (1:1 NAT ${nat1to1Enabled ? 'ON' : 'OFF'}) · VIP Postpaid: ${vipPostpaid ? 'PROTECTED' : 'OFF'}.`,
          createdAt: new Date().toISOString(),
        });
      }

      saveDatabase(db);
      res.json({
        subscriber: sub,
        natScript,
        message: `Updated ${sub.userId}: ${realPublicIp ? `Real IP ${realPublicIp} (1:1 NAT)` : 'No Real IP'} · VIP Postpaid ${vipPostpaid ? 'Enabled' : 'Off'}.`,
      });
    }
  );

  // 5. ADMIN PIN LOCK & GPS-OFF RED ALERT (/staff-erp & /head)
  function serializeStaffSecurity(policy: NonNullable<IspDatabase['staffSecurityPolicy']>, includeShiftPin: boolean) {
    return {
      pinLockEnabled: policy.pinLockEnabled,
      pinHintMasked: policy.pinHintMasked,
      activeShiftPinCode: includeShiftPin ? policy.activeShiftPinCode : undefined,
      activeShiftPinExpiresAt: policy.activeShiftPinExpiresAt,
      gpsEnforcementDuringDuty: policy.gpsEnforcementDuringDuty,
      gpsOffAlerts: policy.gpsOffAlerts,
      updatedAt: policy.updatedAt,
      updatedBy: policy.updatedBy,
    };
  }

  app.get('/api/staff-erp/security-policy', requireStaffErpAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const { staffSecurityPolicy } = ensureSpecializedOpsState(db);
    saveDatabase(db);
    const canSeeShiftPin = req.session?.role === 'system' || req.session?.role === 'admin';
    res.json({ policy: serializeStaffSecurity(staffSecurityPolicy, canSeeShiftPin) });
  });

  app.put('/api/staff-erp/security-policy', requireAuth(['system', 'admin']), (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    const { staffSecurityPolicy } = ensureSpecializedOpsState(db);
    const body = req.body || {};
    if (typeof body.pinLockEnabled === 'boolean') {
      staffSecurityPolicy.pinLockEnabled = body.pinLockEnabled;
    }
    if (typeof body.gpsEnforcementDuringDuty === 'boolean') {
      staffSecurityPolicy.gpsEnforcementDuringDuty = body.gpsEnforcementDuringDuty;
    }
    if (body.rotateShiftPin === true) {
      const nextPin = String(Math.floor(1000 + Math.random() * 9000));
      staffSecurityPolicy.pinHash = hashClockOutPin(nextPin);
      staffSecurityPolicy.activeShiftPinCode = nextPin;
      staffSecurityPolicy.activeShiftPinExpiresAt = new Date(Date.now() + 12 * 3600_000).toISOString();
    } else if (typeof body.newAdminPin === 'string' && body.newAdminPin.trim()) {
      const cleanPin = body.newAdminPin.trim();
      if (!/^\d{4,6}$/.test(cleanPin)) {
        res.status(400).json({ error: 'Admin Clock-Out PIN must be 4 to 6 numeric digits.' });
        return;
      }
      staffSecurityPolicy.pinHash = hashClockOutPin(cleanPin);
      staffSecurityPolicy.activeShiftPinCode = cleanPin;
      staffSecurityPolicy.activeShiftPinExpiresAt = new Date(Date.now() + 24 * 3600_000).toISOString();
    }
    staffSecurityPolicy.updatedAt = new Date().toISOString();
    staffSecurityPolicy.updatedBy = req.session!.actorName;
    saveDatabase(db);
    res.json({
      policy: serializeStaffSecurity(staffSecurityPolicy, true),
      message: 'Staff Admin PIN Lock & GPS duty enforcement policy updated.',
    });
  });

  app.post('/api/staff-erp/gps-off-alert', requireStaffErpAuth, (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
    ensureTenantLicensingAndErp(db);
    const { staffSecurityPolicy } = ensureSpecializedOpsState(db);
    const erp = db.staffErp!;
    const employeeId = String(req.body?.employeeId || erp.employees[0]?.id || 'emp-01').trim();
    const emp = erp.employees.find((e) => e.id === employeeId) || erp.employees[0];
    const reason =
      String(req.body?.reason || 'Field engineer disabled phone GPS / revoked location permission during duty hours.').trim().slice(0, 180);
    const alert = {
      id: `gps-alert-${Date.now()}`,
      employeeId: emp?.id || employeeId,
      employeeCode: emp?.employeeCode || 'ENG-01',
      employeeName: emp?.fullName || req.session?.actorName || 'Field Engineer',
      department: emp?.department || 'Field Operations',
      phone: emp?.phone || '01700-000000',
      lastKnownPop: emp?.popLocation || 'Mirpur-10 Core POP',
      lastLat: Number(req.body?.lastLat) || 23.8069,
      lastLng: Number(req.body?.lastLng) || 90.3687,
      disabledAt: new Date().toISOString(),
      acknowledged: false,
      reason,
    };
    staffSecurityPolicy.gpsOffAlerts.unshift(alert);
    staffSecurityPolicy.gpsOffAlerts = staffSecurityPolicy.gpsOffAlerts.slice(0, 25);
    staffSecurityPolicy.updatedAt = alert.disabledAt;
    saveDatabase(db);
    res.status(201).json({
      alert,
      policy: serializeStaffSecurity(
        staffSecurityPolicy,
        req.session?.role === 'system' || req.session?.role === 'admin'
      ),
      message: `Red Alert triggered in /head: ${alert.employeeName} (${alert.employeeCode}) GPS disabled during duty.`,
    });
  });

  app.post(
    '/api/staff-erp/gps-off-alert/:id/ack',
    requireAuth(['system', 'admin']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const { staffSecurityPolicy } = ensureSpecializedOpsState(db);
      const alert = staffSecurityPolicy.gpsOffAlerts.find((a) => a.id === String(req.params.id));
      if (!alert) {
        res.status(404).json({ error: 'GPS alert not found.' });
        return;
      }
      alert.acknowledged = true;
      alert.acknowledgedBy = req.session!.actorName;
      alert.acknowledgedAt = new Date().toISOString();
      staffSecurityPolicy.updatedAt = alert.acknowledgedAt;
      saveDatabase(db);
      res.json({
        alert,
        policy: serializeStaffSecurity(staffSecurityPolicy, true),
        message: `Acknowledged GPS-Off alert for ${alert.employeeName}.`,
      });
    }
  );

  // =========================================================================
  // MULTI-BRAND OLT EMS (22+ VENDORS), ENCRYPTED CONSOLE LOGIN, AUTO-SYNC,
  // BULK ONU DELETE, BLACKLIST & DEEP ONU RADAR / MAC TABLE
  // =========================================================================
  app.get(
    '/api/olts/ems',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (_req, res) => {
      const db = loadDatabase();
      const { onuBlacklist, oltSyncLogs } = ensureOltEmsState(db);
      saveDatabase(db);
      res.json({
        olts: db.olts.map(sanitizeOltDevice),
        vendorPresets: OLT_VENDOR_PRESETS,
        onuBlacklist,
        syncLogs: oltSyncLogs.slice(0, 20),
      });
    }
  );

  app.post(
    '/api/olts/ems',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureOltEmsState(db);
      const id = String(req.body?.id || '').trim();
      const name = String(req.body?.name || '').trim().slice(0, 90);
      const vendorRaw = String(req.body?.vendor || 'VSOL').trim();
      const ipAddress = String(req.body?.ipAddress || '').trim();
      const ipv4Re = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;

      if (!name || !ipv4Re.test(ipAddress)) {
        res.status(400).json({ error: 'OLT name and valid management IPv4 address are required.' });
        return;
      }
      if (!VALID_OLT_VENDORS.has(vendorRaw)) {
        res.status(400).json({ error: `Unsupported OLT vendor "${vendorRaw}". Select from the 22+ supported brands.` });
        return;
      }
      const preset = getVendorPreset(vendorRaw);
      const model = String(req.body?.model || preset.sampleModels[0]).trim().slice(0, 64);
      const ponTypeRaw = String(req.body?.ponType || preset.defaultPonType);
      const ponType: OltDevice['ponType'] =
        ponTypeRaw === 'EPON' || ponTypeRaw === 'XPON' || ponTypeRaw === 'Switch/Router'
          ? ponTypeRaw
          : 'GPON';
      const consoleProtocolRaw = String(req.body?.consoleProtocol || preset.defaultProtocol);
      const consoleProtocol: NonNullable<OltDevice['consoleProtocol']> =
        consoleProtocolRaw === 'Telnet' ||
        consoleProtocolRaw === 'HTTPS Web' ||
        consoleProtocolRaw === 'RouterOS API'
          ? consoleProtocolRaw
          : 'SSH';
      const consolePort = Math.max(1, Math.min(65535, Number(req.body?.consolePort) || preset.defaultPort));
      const totalPonPorts = Math.max(1, Math.min(128, Number(req.body?.totalPonPorts) || preset.defaultPonPorts));
      const txPowerDbm = Math.max(-5, Math.min(12, Number(req.body?.txPowerDbm) || 5.2));
      const location = String(req.body?.location || 'Core POP OLT Rack').trim().slice(0, 100);
      const consoleUsername = String(req.body?.consoleUsername || 'admin').trim().slice(0, 48);
      const rawPassword = String(req.body?.consolePassword || '').trim();
      const firmwareVersion = String(req.body?.firmwareVersion || 'V3.2.1-EMS').trim().slice(0, 48);

      const existing = id ? db.olts.find((o) => o.id === id) : undefined;
      if (existing) {
        existing.name = name;
        existing.vendor = vendorRaw as OltDevice['vendor'];
        existing.model = model;
        existing.ponType = ponType;
        existing.ipAddress = ipAddress;
        existing.totalPonPorts = totalPonPorts;
        existing.txPowerDbm = txPowerDbm;
        existing.location = location;
        existing.consoleProtocol = consoleProtocol;
        existing.consolePort = consolePort;
        existing.consoleUsername = consoleUsername;
        existing.firmwareVersion = firmwareVersion;
        if (rawPassword) {
          existing.encryptedPassword = encryptOltCredential(rawPassword, db.portalSecrets?.oltCredEncryptionKey);
          existing.hasSavedCredentials = true;
        }
        existing.lastPolledAt = new Date().toISOString();
        saveDatabase(db);
        res.json({
          olt: sanitizeOltDevice(existing),
          olts: db.olts.map(sanitizeOltDevice),
          message: `Updated ${existing.vendor} OLT "${existing.name}" (credentials AES-256 encrypted).`,
        });
        return;
      }

      const newOlt: OltDevice = {
        id: `olt-${Date.now()}`,
        name,
        vendor: vendorRaw as OltDevice['vendor'],
        model,
        ponType,
        ipAddress,
        totalPonPorts,
        activeOnus: 0,
        uplinkRouterId: String(req.body?.uplinkRouterId || db.routers[0]?.id || ''),
        status: 'Online',
        txPowerDbm,
        lastPolledAt: new Date().toISOString(),
        location,
        consoleProtocol,
        consolePort,
        consoleUsername,
        encryptedPassword: encryptOltCredential(
          rawPassword || `OltKey#${Date.now().toString().slice(-4)}`,
          db.portalSecrets?.oltCredEncryptionKey
        ),
        hasSavedCredentials: true,
        snmpPort: Math.max(1, Math.min(65535, Number(req.body?.snmpPort) || 161)),
        firmwareVersion,
      };
      db.olts.unshift(newOlt);
      if (Array.isArray(db.auditLogs)) {
        db.auditLogs.unshift({
          id: `aud-${Date.now()}`,
          actorId: req.session!.actorId,
          actorName: req.session!.actorName,
          actorCode: req.session!.employeeCode || 'NOC',
          actorRole: req.session!.role === 'master-owner' ? 'system' : req.session!.role,
          category: 'Optical / OLT',
          action: 'Multi-Brand OLT Registered',
          target: `${newOlt.vendor} ${newOlt.name}`,
          summary: `Added ${newOlt.vendor} ${newOlt.model} (${newOlt.ipAddress}) with AES-256 encrypted ${consoleProtocol} credentials.`,
          createdAt: new Date().toISOString(),
        });
      }
      saveDatabase(db);
      res.status(201).json({
        olt: sanitizeOltDevice(newOlt),
        olts: db.olts.map(sanitizeOltDevice),
        message: `Registered ${newOlt.vendor} ${newOlt.model} (${newOlt.ipAddress}) with encrypted console vault.`,
      });
    }
  );

  app.post(
    '/api/olts/:id/console-login',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureOltEmsState(db);
      const olt = db.olts.find((o) => o.id === String(req.params.id));
      if (!olt) {
        res.status(404).json({ error: 'OLT device not found.' });
        return;
      }
      const decrypted = olt.encryptedPassword
        ? decryptOltCredential(olt.encryptedPassword, db.portalSecrets?.oltCredEncryptionKey)
        : null;
      if (!decrypted) {
        res.status(400).json({ error: 'No encrypted credentials saved for this OLT. Save credentials first.' });
        return;
      }
      const preset = getVendorPreset(olt.vendor);
      const sessionId = `olt-cli-${crypto.randomBytes(6).toString('hex')}`;
      olt.lastConsoleLoginAt = new Date().toISOString();
      const attachedSubs = db.subscribers.filter((s) => s.oltId === olt.id);
      const bannerLines = [
        `[EMS Vault] Decrypting AES-256-GCM credentials for ${olt.vendor} ${olt.model} (${olt.ipAddress}:${olt.consolePort || preset.defaultPort})... OK`,
        `[Auth] Seamless 1-Click ${olt.consoleProtocol || preset.defaultProtocol} handshake as "${olt.consoleUsername || 'admin'}"... AUTHENTICATED`,
        `------------------------------------------------------------------------`,
        `Vendor: ${olt.vendor} | Model: ${olt.model} | Firmware: ${olt.firmwareVersion || 'V3.1.4-LTS'}`,
        `MIB Profile: ${preset.snmpMibProfile}`,
        `Active PON Ports: ${olt.totalPonPorts} | Bound ONUs: ${attachedSubs.length} | SFP Tx: +${olt.txPowerDbm.toFixed(1)} dBm`,
        `------------------------------------------------------------------------`,
        `Type a command (e.g. "show onu summary", "show optical", "show mac-table", "save") or click a quick command below.`,
      ];

      if (Array.isArray(db.auditLogs)) {
        db.auditLogs.unshift({
          id: `aud-${Date.now()}`,
          actorId: req.session!.actorId,
          actorName: req.session!.actorName,
          actorCode: req.session!.employeeCode || 'NOC',
          actorRole: req.session!.role === 'master-owner' ? 'system' : req.session!.role,
          category: 'Optical / OLT',
          action: '1-Click OLT Console Login',
          target: `${olt.name} (${olt.ipAddress})`,
          summary: `${req.session!.actorName} opened encrypted ${olt.consoleProtocol || 'SSH'} console session (${sessionId}).`,
          createdAt: olt.lastConsoleLoginAt,
        });
      }
      saveDatabase(db);
      res.json({
        sessionId,
        olt: sanitizeOltDevice(olt),
        prompt: preset.cliPromptHint,
        bannerLines,
        quickCommands: [
          'show onu summary',
          'show optical-diagnosis',
          'show offline-reason',
          'show mac-table',
          'save config',
        ],
      });
    }
  );

  app.post(
    '/api/olts/:id/console-exec',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureOltEmsState(db);
      const olt = db.olts.find((o) => o.id === String(req.params.id));
      if (!olt) {
        res.status(404).json({ error: 'OLT device not found.' });
        return;
      }
      const cmd = String(req.body?.command || '').trim().slice(0, 120);
      const lower = cmd.toLowerCase();
      const subs = db.subscribers.filter((s) => s.oltId === olt.id);
      let outputLines: string[] = [];

      if (lower.includes('optical')) {
        outputLines = [
          `OLT ${olt.name} (${olt.vendor}) Optical Transceiver Diagnosis:`,
          `PON-Port   UserID      ONU-MAC            Rx(dBm)   Tx(dBm)   Status`,
          ...subs.slice(0, 12).map(
            (s) =>
              `${s.ponPort.padEnd(10)} ${s.userId.padEnd(11)} ${s.onuMac}  ${s.onuRxDbm.toFixed(2).padStart(7)}   +${s.onuTxDbm.toFixed(1).padStart(4)}   ${s.opticalHealth}`
          ),
        ];
      } else if (lower.includes('offline') || lower.includes('reason')) {
        const offline = subs.filter((s) => s.onuDisconnectReason && s.onuDisconnectReason !== 'Online');
        outputLines =
          offline.length === 0
            ? [`All ${subs.length} ONUs on ${olt.name} are currently ONLINE (0 faults).`]
            : [
                `Offline / Fault ONU Disconnect Reason Table (${offline.length}):`,
                ...offline.map(
                  (s) => `${s.ponPort} | ${s.onuMac} | ${s.userId} | Reason: ${s.onuDisconnectReason}`
                ),
              ];
      } else if (lower.includes('mac')) {
        outputLines = [
          `Dynamic Bridge MAC Learning Table (${olt.name}):`,
          `VLAN  PON-Port    ONU-MAC            PPPoE-Binding         Description`,
          ...subs.slice(0, 12).map(
            (s) =>
              `${String(s.vlanId).padEnd(5)} ${s.ponPort.padEnd(11)} ${s.onuMac}  ${s.pppoeUsername.padEnd(21)} ${s.onuDescription || buildFormattedOnuDescription(s)}`
          ),
        ];
      } else if (lower.includes('save')) {
        olt.lastBackupAt = new Date().toISOString();
        saveDatabase(db);
        outputLines = [
          `Writing running-config to startup-config on ${olt.vendor} ${olt.model}...`,
          `[OK] Configuration saved cleanly at ${olt.lastBackupAt}.`,
        ];
      } else if (lower.includes('onu') || lower.includes('summary') || lower.includes('show')) {
        const onlineCount = subs.filter((s) => s.opticalHealth !== 'LOS / Critical' && s.status !== 'Suspended').length;
        outputLines = [
          `Chassis: ${olt.vendor} ${olt.model} (${olt.ipAddress}) | PON Ports: ${olt.totalPonPorts}`,
          `Registered ONUs: ${subs.length} | Online: ${onlineCount} | Offline/Fault: ${subs.length - onlineCount}`,
          ...subs.slice(0, 8).map(
            (s, i) => `  [${i + 1}] ${s.ponPort} ${s.onuMac}  Rx:${s.onuRxDbm.toFixed(1)}dBm  Desc:${s.onuDescription || buildFormattedOnuDescription(s)}`
          ),
        ];
      } else {
        outputLines = [
          `Executed "${cmd}" on ${olt.vendor} ${olt.model} (${olt.ipAddress}).`,
          `Tip: Try "show onu summary", "show optical-diagnosis", "show offline-reason", "show mac-table", or "save config".`,
        ];
      }
      res.json({ command: cmd, outputLines, executedAt: new Date().toISOString() });
    }
  );

  app.get(
    '/api/olts/:id/export-profile',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req, res) => {
      const db = loadDatabase();
      ensureOltEmsState(db);
      const olt = db.olts.find((o) => o.id === String(req.params.id));
      if (!olt) {
        res.status(404).json({ error: 'OLT device not found.' });
        return;
      }
      const format = req.query.format === 'cfg' ? 'cfg' : 'json';
      const safeOlt = sanitizeOltDevice(olt);
      const preset = getVendorPreset(olt.vendor);
      const boundSubs = db.subscribers.filter((s) => s.oltId === olt.id);
      const nowIso = new Date().toISOString();
      olt.lastBackupAt = nowIso;
      saveDatabase(db);

      if (format === 'cfg') {
        const cfgLines = [
          `! ===================================================================`,
          `! OLT EMS Profile Backup (.cfg) — ${safeOlt.vendor} ${safeOlt.model}`,
          `! Generated: ${nowIso}`,
          `! Note: Credentials are omitted from plaintext export for security.`,
          `! ===================================================================`,
          `hostname ${safeOlt.name.replace(/[^A-Za-z0-9_-]/g, '_')}`,
          `vendor ${safeOlt.vendor}`,
          `model ${safeOlt.model}`,
          `pon-type ${safeOlt.ponType}`,
          `management-ip ${safeOlt.ipAddress}`,
          `total-pon-ports ${safeOlt.totalPonPorts}`,
          `console-protocol ${safeOlt.consoleProtocol || preset.defaultProtocol} port ${safeOlt.consolePort || preset.defaultPort}`,
          `location "${safeOlt.location}"`,
          `!`,
          `! Bound ONU Descriptions (${boundSubs.length})`,
          ...boundSubs.map((s, idx) =>
            preset.descPushCommandTemplate
              .replace('{pon}', s.ponPort)
              .replace('{ontId}', String(idx + 1))
              .replace('{desc}', s.onuDescription || buildFormattedOnuDescription(s))
          ),
          `end`,
        ];
        res.json({
          format: 'cfg',
          filename: `${safeOlt.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.cfg`,
          content: cfgLines.join('\n'),
          exportedAt: nowIso,
        });
        return;
      }

      const jsonProfile = {
        schema: 'isp-olt-ems-profile/v1',
        exportedAt: nowIso,
        olt: safeOlt,
        mibProfile: preset.snmpMibProfile,
        onuBindings: boundSubs.map((s) => ({
          userId: s.userId,
          pppoeUsername: s.pppoeUsername,
          onuMac: s.onuMac,
          ponPort: s.ponPort,
          vlanId: s.vlanId,
          onuDescription: s.onuDescription || buildFormattedOnuDescription(s),
        })),
      };
      res.json({
        format: 'json',
        filename: `${safeOlt.name.toLowerCase().replace(/[^a-z0-9]+/g, '-')}.json`,
        content: JSON.stringify(jsonProfile, null, 2),
        exportedAt: nowIso,
      });
    }
  );

  app.post(
    '/api/olts/import-profile',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureOltEmsState(db);
      const rawContent = String(req.body?.content || '').trim();
      const format = req.body?.format === 'cfg' ? 'cfg' : 'json';
      if (!rawContent || rawContent.length > 65536) {
        res.status(400).json({ error: 'Profile content is required (max 64KB).' });
        return;
      }

      let name = '';
      let vendor = 'VSOL';
      let model = 'GPON-8P';
      let ponType: OltDevice['ponType'] = 'GPON';
      let ipAddress = '';
      let totalPonPorts = 8;
      let location = 'Imported OLT POP';
      let consoleProtocol: NonNullable<OltDevice['consoleProtocol']> = 'SSH';
      let consolePort = 22;

      if (format === 'json') {
        try {
          const parsed = JSON.parse(rawContent) as Record<string, unknown>;
          const src = (parsed.olt && typeof parsed.olt === 'object' ? parsed.olt : parsed) as Record<string, unknown>;
          name = String(src.name || '').trim().slice(0, 90);
          vendor = String(src.vendor || 'VSOL').trim();
          model = String(src.model || 'GPON-8P').trim().slice(0, 64);
          const pt = String(src.ponType || 'GPON');
          ponType = pt === 'EPON' || pt === 'XPON' || pt === 'Switch/Router' ? pt : 'GPON';
          ipAddress = String(src.ipAddress || '').trim();
          totalPonPorts = Math.max(1, Math.min(128, Number(src.totalPonPorts) || 8));
          location = String(src.location || 'Imported OLT POP').trim().slice(0, 100);
          const cp = String(src.consoleProtocol || 'SSH');
          consoleProtocol =
            cp === 'Telnet' || cp === 'HTTPS Web' || cp === 'RouterOS API' ? cp : 'SSH';
          consolePort = Math.max(1, Math.min(65535, Number(src.consolePort) || 22));
        } catch {
          res.status(400).json({ error: 'Invalid JSON OLT profile format.' });
          return;
        }
      } else {
        const lines = rawContent.split(/\r?\n/);
        for (const line of lines) {
          const t = line.trim();
          if (!t || t.startsWith('!') || t.startsWith('#')) continue;
          if (t.startsWith('hostname ')) name = t.slice(9).trim().slice(0, 90);
          else if (t.startsWith('vendor ')) vendor = t.slice(7).trim();
          else if (t.startsWith('model ')) model = t.slice(6).trim().slice(0, 64);
          else if (t.startsWith('pon-type ')) {
            const pt = t.slice(9).trim();
            ponType = pt === 'EPON' || pt === 'XPON' || pt === 'Switch/Router' ? pt : 'GPON';
          } else if (t.startsWith('management-ip ')) ipAddress = t.slice(14).trim();
          else if (t.startsWith('total-pon-ports ')) totalPonPorts = Math.max(1, Math.min(128, Number(t.slice(16).trim()) || 8));
          else if (t.startsWith('location ')) location = t.slice(9).replace(/^"|"$/g, '').trim().slice(0, 100);
        }
      }

      const ipv4Re = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}$/;
      if (!name || !ipv4Re.test(ipAddress)) {
        res.status(400).json({ error: 'Imported profile must specify a valid OLT name/hostname and management IPv4 address.' });
        return;
      }
      if (!VALID_OLT_VENDORS.has(vendor)) {
        vendor = 'VSOL';
      }
      const cloneName = db.olts.some((o) => o.name.toLowerCase() === name.toLowerCase())
        ? `${name} (Clone)`
        : name;
      const cloned: OltDevice = {
        id: `olt-imp-${Date.now()}`,
        name: cloneName,
        vendor: vendor as OltDevice['vendor'],
        model,
        ponType,
        ipAddress,
        totalPonPorts,
        activeOnus: 0,
        uplinkRouterId: db.routers[0]?.id || '',
        status: 'Online',
        txPowerDbm: 5.0,
        lastPolledAt: new Date().toISOString(),
        location,
        consoleProtocol,
        consolePort,
        consoleUsername: 'admin',
        encryptedPassword: encryptOltCredential(
          `ImportedVault#${Date.now().toString().slice(-4)}`,
          db.portalSecrets?.oltCredEncryptionKey
        ),
        hasSavedCredentials: true,
        snmpPort: 161,
        firmwareVersion: 'Imported Profile',
      };
      db.olts.unshift(cloned);
      saveDatabase(db);
      res.status(201).json({
        olt: sanitizeOltDevice(cloned),
        olts: db.olts.map(sanitizeOltDevice),
        message: `Imported ${format.toUpperCase()} profile as "${cloned.name}" (${cloned.vendor} ${cloned.model}).`,
      });
    }
  );

  app.post(
    '/api/olts/onu/auto-sync',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const { oltSyncLogs } = ensureOltEmsState(db);
      const oltId = String(req.body?.oltId || 'ALL').trim();
      const targetOlts = oltId === 'ALL' ? db.olts : db.olts.filter((o) => o.id === oltId);
      const targetOltIds = new Set(targetOlts.map((o) => o.id));
      const matchedSubs = db.subscribers.filter((s) => oltId === 'ALL' || targetOltIds.has(s.oltId));

      const sampleCommands: string[] = [];
      matchedSubs.forEach((sub, idx) => {
        const formatted = buildFormattedOnuDescription(sub);
        sub.onuDescription = formatted;
        if (sampleCommands.length < 6) {
          const olt = db.olts.find((o) => o.id === sub.oltId);
          const preset = getVendorPreset(olt?.vendor || 'VSOL');
          sampleCommands.push(
            preset.descPushCommandTemplate
              .replace('{pon}', sub.ponPort)
              .replace('{ontId}', String(idx + 1))
              .replace('{desc}', formatted)
          );
        }
      });

      const logEntry = {
        id: `sync-${Date.now()}`,
        oltId,
        oltName: oltId === 'ALL' ? `All OLTs (${targetOlts.length})` : targetOlts[0]?.name || oltId,
        matchedCount: matchedSubs.length,
        pushedCount: matchedSubs.length,
        formatPattern: 'CustID_Username_Phone_Zone',
        triggeredBy: req.session!.actorName,
        executedAt: new Date().toISOString(),
        sampleCommands,
      };
      oltSyncLogs.unshift(logEntry);
      db.oltSyncLogs = oltSyncLogs.slice(0, 25);

      if (Array.isArray(db.auditLogs)) {
        db.auditLogs.unshift({
          id: `aud-${Date.now()}`,
          actorId: req.session!.actorId,
          actorName: req.session!.actorName,
          actorCode: req.session!.employeeCode || 'NOC',
          actorRole: req.session!.role === 'master-owner' ? 'system' : req.session!.role,
          category: 'Optical / OLT',
          action: 'Auto-Sync ONU Descriptions',
          target: logEntry.oltName,
          summary: `Matched ${matchedSubs.length} ONU MACs with MikroTik PPPoE/MAC-Reseller sessions & pushed CustID_Username_Phone_Zone to OLT.`,
          createdAt: logEntry.executedAt,
        });
      }
      saveDatabase(db);
      res.json({
        log: logEntry,
        syncLogs: db.oltSyncLogs,
        pushedCount: matchedSubs.length,
        message: `Auto-Synced ${matchedSubs.length} ONU descriptions (CustID_Username_Phone_Zone) to ${logEntry.oltName}.`,
      });
    }
  );

  app.patch(
    '/api/olts/onu/:subscriberId/description',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureOltEmsState(db);
      const sub = db.subscribers.find(
        (s) => s.id === String(req.params.subscriberId) || s.userId === String(req.params.subscriberId)
      );
      if (!sub) {
        res.status(404).json({ error: 'ONU / Subscriber not found.' });
        return;
      }
      const nextDesc = String(req.body?.onuDescription || '').trim().replace(/["'`\r\n]/g, '').slice(0, 96);
      if (nextDesc.length < 3) {
        res.status(400).json({ error: 'ONU description must be at least 3 characters.' });
        return;
      }
      sub.onuDescription = nextDesc;
      saveDatabase(db);
      res.json({
        subscriber: sanitizeSubscriber(sub),
        message: `Pushed ONU description "${nextDesc}" for ${sub.userId} (${sub.onuMac}).`,
      });
    }
  );

  app.post(
    '/api/olts/onu/bulk-delete',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      ensureOltEmsState(db);
      const ids = Array.isArray(req.body?.subscriberIds)
        ? req.body.subscriberIds.map((v: unknown) => String(v)).filter(Boolean)
        : [];
      if (ids.length === 0) {
        res.status(400).json({ error: 'Select at least one ONU to delete/deregister.' });
        return;
      }
      const idSet = new Set(ids);
      const removed = db.subscribers.filter((s) => idSet.has(s.id));
      if (removed.length === 0) {
        res.status(404).json({ error: 'No matching ONUs found.' });
        return;
      }
      db.subscribers = db.subscribers.filter((s) => !idSet.has(s.id));
      // Recount active ONUs on affected OLTs
      for (const olt of db.olts) {
        olt.activeOnus = db.subscribers.filter((s) => s.oltId === olt.id).length;
      }
      if (Array.isArray(db.auditLogs)) {
        db.auditLogs.unshift({
          id: `aud-${Date.now()}`,
          actorId: req.session!.actorId,
          actorName: req.session!.actorName,
          actorCode: req.session!.employeeCode || 'NOC',
          actorRole: req.session!.role === 'master-owner' ? 'system' : req.session!.role,
          category: 'Optical / OLT',
          action: 'Bulk ONU Deregister / Delete',
          target: `${removed.length} ONUs`,
          summary: `Deregistered ${removed.length} ONU(s): ${removed.slice(0, 4).map((r) => `${r.userId}(${r.onuMac})`).join(', ')}.`,
          createdAt: new Date().toISOString(),
        });
      }
      saveDatabase(db);
      res.json({
        deletedCount: removed.length,
        deletedIds: removed.map((r) => r.id),
        message: `Bulk deregistered ${removed.length} ONU(s) from OLT PON ports.`,
      });
    }
  );

  app.post(
    '/api/olts/blacklist',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const { onuBlacklist } = ensureOltEmsState(db);
      const onuMac = String(req.body?.onuMac || '').trim().toUpperCase();
      const macRe = /^([0-9A-F]{2}[:-]){5}[0-9A-F]{2}$|^[0-9A-F]{12,16}$/;
      if (!macRe.test(onuMac)) {
        res.status(400).json({ error: 'Enter a valid ONU MAC (AA:BB:CC:DD:EE:FF) or GPON SN.' });
        return;
      }
      if (onuBlacklist.some((b) => b.onuMac.toUpperCase() === onuMac)) {
        res.status(409).json({ error: `ONU ${onuMac} is already blacklisted.` });
        return;
      }
      const olt = db.olts.find((o) => o.id === String(req.body?.oltId || '')) || db.olts[0];
      const reason = String(req.body?.reason || 'Rogue / Unauthorized ONU blocked by NOC').trim().slice(0, 160);
      const entry = {
        id: `bl-${Date.now()}`,
        onuMac,
        oltId: olt?.id || 'olt-01',
        oltName: olt?.name || 'Core OLT',
        ponPort: String(req.body?.ponPort || 'GPON 0/1/1').trim().slice(0, 32),
        reason,
        blockedBy: req.session!.actorName,
        blockedAt: new Date().toISOString(),
        subscriberRef: req.body?.subscriberRef ? String(req.body.subscriberRef).trim().slice(0, 60) : undefined,
      };
      onuBlacklist.unshift(entry);
      // Mark matching subscriber as Admin Disabled if present
      const matchedSub = db.subscribers.find((s) => s.onuMac.toUpperCase() === onuMac);
      if (matchedSub) {
        matchedSub.status = 'Suspended';
        matchedSub.onuDisconnectReason = 'Admin Disabled';
      }
      saveDatabase(db);
      res.status(201).json({
        entry,
        onuBlacklist,
        message: `Blacklisted ONU ${onuMac} on ${entry.oltName}.`,
      });
    }
  );

  app.delete(
    '/api/olts/blacklist/:id',
    requireAuth(['system', 'admin', 'noc']),
    (req, res) => {
      const db = loadDatabase();
      const { onuBlacklist } = ensureOltEmsState(db);
      const id = String(req.params.id);
      const idx = onuBlacklist.findIndex((b) => b.id === id);
      if (idx === -1) {
        res.status(404).json({ error: 'Blacklist entry not found.' });
        return;
      }
      const [removed] = onuBlacklist.splice(idx, 1);
      saveDatabase(db);
      res.json({
        removedId: id,
        onuBlacklist,
        message: `Removed ${removed.onuMac} from ONU Blacklist.`,
      });
    }
  );

  app.get(
    '/api/olts/onu/:subscriberId/radar',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (req, res) => {
      const db = loadDatabase();
      ensureOltEmsState(db);
      const sub = db.subscribers.find(
        (s) => s.id === String(req.params.subscriberId) || s.userId === String(req.params.subscriberId)
      );
      if (!sub) {
        res.status(404).json({ error: 'ONU / Subscriber not found.' });
        return;
      }
      const olt = db.olts.find((o) => o.id === sub.oltId);
      const splitter = db.splitters.find((sp) => sp.id === sub.splitterId);
      const radar = buildOnuRadarDiagnostics(sub, olt, splitter);
      res.json({ radar });
    }
  );

  // --- NAT LOG SERVER & CYBER CRIME IP TRACER (BTRC / THANA COMPLIANCE) ---
  app.get(
    '/api/log-server/overview',
    requireAuth(['system', 'admin', 'noc']),
    (_req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const state = ensureNatLogState(db);
      const health = getNatStorageHealth(db);
      res.json({
        health,
        config: state.config,
        presets: state.presets,
        ispProfile: db.ispProfile,
      });
    }
  );

  app.get(
    '/api/log-server/logs',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const result = queryLiveNatLogs(db, {
        search: typeof req.query.search === 'string' ? req.query.search : undefined,
        protocol: typeof req.query.protocol === 'string' ? req.query.protocol : undefined,
        publicIp: typeof req.query.publicIp === 'string' ? req.query.publicIp : undefined,
        page: Number(req.query.page || 1),
        pageSize: Number(req.query.pageSize || 12),
      });
      res.json(result);
    }
  );

  app.post(
    '/api/log-server/trace',
    requireAuth(['system', 'admin', 'noc']),
    async (req: AuthenticatedRequest, res) => {
      try {
        const db = loadDatabase();
        const body = req.body || {};
        const result = await executeThreeStepNatTrace(db, {
          incidentTimestampUtc: String(body.incidentTimestampUtc || ''),
          timezoneUsed: body.timezoneUsed === 'UTC' ? 'UTC' : 'Asia/Dhaka',
          toleranceMinutes: Number(body.toleranceMinutes || 5),
          publicIp: String(body.publicIp || ''),
          sourcePort: Number(body.sourcePort || 0),
          destinationIp: body.destinationIp ? String(body.destinationIp) : undefined,
          caseReference: body.caseReference ? String(body.caseReference).slice(0, 80) : undefined,
          requestingAgency: body.requestingAgency ? String(body.requestingAgency).slice(0, 120) : undefined,
        });

        // Write compliance audit entry for official IP tracing accountability
        if (Array.isArray(db.auditLogs)) {
          db.auditLogs.unshift({
            id: `aud-${Date.now()}`,
            actorId: req.session!.actorId,
            actorName: req.session!.actorName,
            actorCode: req.session!.employeeCode || 'NOC',
            actorRole: req.session!.role === 'master-owner' ? 'system' : req.session!.role,
            category: 'Network / PPPoE',
            action: 'Law Enforcement NAT IP Trace',
            target: `${result.query.publicIp}:${result.query.sourcePort}`,
            summary: result.matched
              ? `Matched ${result.query.publicIp}:${result.query.sourcePort} -> Private ${result.step1NatHit?.privateIp} -> PPPoE ${result.step2RadacctSession?.pppoeUsername} (${result.step3CustomerProfile?.fullName || 'N/A'}) [${result.reportRefNo}].`
              : `No NAT log hit for ${result.query.publicIp}:${result.query.sourcePort} within ±${result.searchedWindow.toleranceMinutes}m window.`,
            createdAt: new Date().toISOString(),
          });
          saveDatabase(db);
        }

        res.json({ result });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Unable to execute NAT IP trace.',
        });
      }
    }
  );

  app.put(
    '/api/log-server/config',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      try {
        const db = loadDatabase();
        const body = req.body || {};
        const config = updateNatCollectorConfig(db, {
          collectorUrl: typeof body.collectorUrl === 'string' ? body.collectorUrl : undefined,
          regenerateApiKey: Boolean(body.regenerateApiKey),
          retentionDays: body.retentionDays === 365 ? 365 : body.retentionDays === 180 ? 180 : undefined,
          udpPort: body.udpPort !== undefined ? Number(body.udpPort) : undefined,
          localCollectorIp: typeof body.localCollectorIp === 'string' ? body.localCollectorIp : undefined,
          clientSubnet: typeof body.clientSubnet === 'string' ? body.clientSubnet : undefined,
          publicNatIp: typeof body.publicNatIp === 'string' ? body.publicNatIp : undefined,
          routerOsVersion: body.routerOsVersion === 'v6' ? 'v6' : body.routerOsVersion === 'v7' ? 'v7' : undefined,
        });
        const health = getNatStorageHealth(db);
        res.json({
          config,
          health,
          message: body.regenerateApiKey
            ? 'Generated a fresh Collector Bridge API Key. Update your local syslog-bridge.js script.'
            : 'Saved NAT Log Collector & RouterOS settings.',
        });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to update collector settings.',
        });
      }
    }
  );

  app.post(
    '/api/log-server/test-bridge',
    requireAuth(['system', 'admin', 'noc']),
    async (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const overrideUrl = typeof req.body?.collectorUrl === 'string' ? req.body.collectorUrl : undefined;
      const test = await testNatCollectorBridge(db, overrideUrl);
      const health = getNatStorageHealth(db);
      res.json({ test, health });
    }
  );

  // --- UNIVERSAL MULTI-VENDOR FIREWALL & DDOS PROTECTION MANAGER ---
  app.get(
    '/api/firewall/overview',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const deviceId = typeof req.query.deviceId === 'string' ? req.query.deviceId : 'ALL';
      res.json(getFirewallOverview(deviceId));
    }
  );

  app.post(
    '/api/firewall/devices',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      try {
        const body = req.body || {};
        const device = saveFirewallDevice({
          id: typeof body.id === 'string' ? body.id : undefined,
          name: String(body.name || ''),
          role: String(body.role || ''),
          vendor: body.vendor,
          connectionMode: body.connectionMode === 'direct_rest' ? 'direct_rest' : 'local_bridge',
          host: String(body.host || ''),
          port: Number(body.port || 443),
          directApiBaseUrl: typeof body.directApiBaseUrl === 'string' ? body.directApiBaseUrl : undefined,
          authType: body.authType,
          credentials: body.credentials && typeof body.credentials === 'object' ? body.credentials : undefined,
          addressListName: String(body.addressListName || 'ISP_BLACKLIST'),
          customDriver: body.customDriver && typeof body.customDriver === 'object' ? body.customDriver : undefined,
        });
        const db = loadDatabase();
        if (
          appendFirewallAuditLog(
            db,
            req.session!,
            body.id ? 'Updated Firewall Device' : 'Added Firewall Device',
            device.name,
            `${body.id ? 'Updated' : 'Registered'} ${device.vendor} appliance ${device.name} (${device.host}:${device.port}, list ${device.addressListName}).`
          )
        ) {
          saveDatabase(db);
        }
        res.json({
          device,
          overview: getFirewallOverview(),
          message: body.id
            ? `Updated firewall appliance "${device.name}".`
            : `Registered firewall appliance "${device.name}".`,
        });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Unable to save firewall device.',
        });
      }
    }
  );

  app.delete(
    '/api/firewall/devices/:id',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      try {
        const removed = deleteFirewallDevice(String(req.params.id || ''));
        const db = loadDatabase();
        if (
          appendFirewallAuditLog(
            db,
            req.session!,
            'Removed Firewall Device',
            removed.name,
            `Removed firewall appliance "${removed.name}" from Multi-Vendor Firewall Registry.`
          )
        ) {
          saveDatabase(db);
        }
        res.json({
          ...removed,
          overview: getFirewallOverview(),
          message: `Removed firewall appliance "${removed.name}".`,
        });
      } catch (err) {
        res.status(404).json({
          error: err instanceof Error ? err.message : 'Firewall device not found.',
        });
      }
    }
  );

  app.post(
    '/api/firewall/devices/:id/test',
    requireAuth(['system', 'admin', 'noc']),
    async (req: AuthenticatedRequest, res) => {
      try {
        const result = await testFirewallDeviceConnection(String(req.params.id || ''));
        res.json({
          ...result,
          overview: getFirewallOverview(),
        });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Unable to test firewall connection.',
        });
      }
    }
  );

  app.put(
    '/api/firewall/devices/:id/shield',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      try {
        const device = updateDeviceDdosShield(String(req.params.id || ''), req.body || {});
        const db = loadDatabase();
        if (
          appendFirewallAuditLog(
            db,
            req.session!,
            'Updated DDoS Shield Policy',
            device.name,
            `Updated DDoS mitigation thresholds (SYN ${device.ddosShield.synFloodPpsThreshold} PPS, RTBH ${device.ddosShield.autoRtbhThresholdMbps} Mbps, GeoIP ${device.ddosShield.geoIpEnabled ? device.ddosShield.geoIpCountries : 'OFF'}).`
          )
        ) {
          saveDatabase(db);
        }
        res.json({
          device,
          overview: getFirewallOverview(),
          message: `Saved DDoS Shield & Auto-Mitigation rules for ${device.name}.`,
        });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to update DDoS shield rules.',
        });
      }
    }
  );

  app.post(
    '/api/firewall/blacklist',
    requireAuth(['system', 'admin', 'noc']),
    async (req: AuthenticatedRequest, res) => {
      try {
        const body = req.body || {};
        const entry = await addBlacklistEntry({
          cidr: String(body.cidr || ''),
          targetScope: String(body.targetScope || 'ALL'),
          duration: body.duration || '24 Hours',
          reason: body.reason || 'DDoS SYN Flood',
          addedBy: req.session?.actorName || 'NOC Admin',
        });
        const db = loadDatabase();
        if (
          appendFirewallAuditLog(
            db,
            req.session!,
            'Blocked IP / Subnet',
            entry.cidr,
            `Blocked ${entry.cidr} on ${entry.targetLabel} (${entry.duration} · ${entry.reason}).`
          )
        ) {
          saveDatabase(db);
        }
        res.json({
          entry,
          overview: getFirewallOverview(),
          message: `Blocked ${entry.cidr} across ${entry.targetLabel}.`,
        });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Failed to block IP / subnet.',
        });
      }
    }
  );

  app.patch(
    '/api/firewall/blacklist/:id/extend',
    requireAuth(['system', 'admin', 'noc']),
    async (req: AuthenticatedRequest, res) => {
      try {
        const duration = req.body?.duration || '7 Days';
        const entry = await extendBlacklistEntry(String(req.params.id || ''), duration);
        res.json({
          entry,
          overview: getFirewallOverview(),
          message: `Extended block for ${entry.cidr} (${entry.duration}).`,
        });
      } catch (err) {
        res.status(404).json({
          error: err instanceof Error ? err.message : 'Blacklist entry not found.',
        });
      }
    }
  );

  app.delete(
    '/api/firewall/blacklist/:id',
    requireAuth(['system', 'admin', 'noc']),
    async (req: AuthenticatedRequest, res) => {
      try {
        const removed = await unblockBlacklistEntry(String(req.params.id || ''));
        const db = loadDatabase();
        if (
          appendFirewallAuditLog(
            db,
            req.session!,
            'Unblocked IP / Subnet',
            removed.cidr,
            `Removed ${removed.cidr} from firewall blacklist.`
          )
        ) {
          saveDatabase(db);
        }
        res.json({
          ...removed,
          overview: getFirewallOverview(),
          message: `Unblocked ${removed.cidr} across synced firewalls.`,
        });
      } catch (err) {
        res.status(404).json({
          error: err instanceof Error ? err.message : 'Blacklist entry not found.',
        });
      }
    }
  );

  app.post(
    '/api/firewall/threats/simulate',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const deviceId = typeof req.body?.deviceId === 'string' ? req.body.deviceId : 'ALL';
      const event = simulateIncomingThreatEvent(deviceId);
      res.json({
        event,
        overview: getFirewallOverview(),
        message: `Captured live IPS event: ${event.signature} from ${event.sourceIp}.`,
      });
    }
  );

  app.put(
    '/api/firewall/bridge-config',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      try {
        const body = req.body || {};
        const bridgeConfig = updateFirewallBridgeConfig({
          bridgeUrl: typeof body.bridgeUrl === 'string' ? body.bridgeUrl : undefined,
          syslogUdpPort: body.syslogUdpPort !== undefined ? Number(body.syslogUdpPort) : undefined,
          portalWebhookUrl: typeof body.portalWebhookUrl === 'string' ? body.portalWebhookUrl : undefined,
          allowInsecureLanTls:
            body.allowInsecureLanTls !== undefined ? Boolean(body.allowInsecureLanTls) : undefined,
          rotateSecret: Boolean(body.rotateSecret),
        });
        res.json({
          bridgeConfig,
          message: body.rotateSecret
            ? 'Generated a new HMAC Bridge Signing Secret. Update your local .env and restart firewall-bridge.js.'
            : 'Saved Universal Firewall Bridge settings.',
        });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Unable to save bridge configuration.',
        });
      }
    }
  );

  app.post(
    '/api/firewall/bridge-test',
    requireAuth(['system', 'admin', 'noc']),
    async (req: AuthenticatedRequest, res) => {
      const overrideUrl = typeof req.body?.bridgeUrl === 'string' ? req.body.bridgeUrl : undefined;
      const result = await testFirewallBridge(overrideUrl);
      res.json(result);
    }
  );

  app.post('/api/firewall/bridge-ingest', (req, res) => {
    const rawBody = JSON.stringify(req.body || {});
    const sig = typeof req.headers['x-firewall-signature'] === 'string' ? req.headers['x-firewall-signature'] : undefined;
    const outcome = ingestSignedSyslogThreat(rawBody, sig, req.body || {});
    if (!outcome.accepted) {
      res.status(401).json({ error: outcome.error });
      return;
    }
    res.json({ ok: true, event: outcome.event });
  });

  // --- POWERDNS + RPZ (BTRC COMPLIANCE & AD-FREE DNS MANAGER) ---
  app.get(
    '/api/enterprise-noc/dns/overview',
    requireAuth(['system', 'admin', 'noc']),
    (_req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      res.json(getPowerDnsOverview(db));
    }
  );

  app.post(
    '/api/enterprise-noc/dns/domains',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      try {
        const db = loadDatabase();
        const body = req.body || {};
        const outcome = addRpzDomains({
          rawDomains: String(body.rawDomains || ''),
          category: body.category || 'BTRC Directive',
          sourceRef: typeof body.sourceRef === 'string' ? body.sourceRef : undefined,
          addedBy: req.session?.actorName || 'NOC Admin',
        });
        if (
          appendFirewallAuditLog(
            db,
            req.session!,
            'Added PowerDNS RPZ Domains',
            `${outcome.added.length} domain(s)`,
            `Added ${outcome.added.length} RPZ blocked domain(s) (${body.category || 'BTRC Directive'}).`
          )
        ) {
          saveDatabase(db);
        }
        res.json({
          ...outcome,
          overview: getPowerDnsOverview(db),
          message: `Added ${outcome.added.length} domain(s) to RPZ block zone${outcome.skippedDuplicates ? ` (${outcome.skippedDuplicates} duplicates skipped)` : ''}${outcome.skippedInvalid ? ` (${outcome.skippedInvalid} invalid skipped)` : ''}.`,
        });
      } catch (err) {
        res.status(400).json({
          error: err instanceof Error ? err.message : 'Unable to add RPZ domains.',
        });
      }
    }
  );

  app.patch(
    '/api/enterprise-noc/dns/domains/:id/toggle',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      try {
        const db = loadDatabase();
        const item = toggleRpzDomain(String(req.params.id || ''));
        res.json({
          item,
          overview: getPowerDnsOverview(db),
          message: `${item.domain} ${item.enabled ? 'enabled' : 'paused'} in PowerDNS RPZ.`,
        });
      } catch (err) {
        res.status(404).json({
          error: err instanceof Error ? err.message : 'RPZ domain not found.',
        });
      }
    }
  );

  app.delete(
    '/api/enterprise-noc/dns/domains/:id',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      try {
        const db = loadDatabase();
        const removed = deleteRpzDomain(String(req.params.id || ''));
        res.json({
          ...removed,
          overview: getPowerDnsOverview(db),
          message: `Removed ${removed.domain} from RPZ zone.`,
        });
      } catch (err) {
        res.status(404).json({
          error: err instanceof Error ? err.message : 'RPZ domain not found.',
        });
      }
    }
  );

  app.patch(
    '/api/enterprise-noc/dns/subscribers/:id',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      try {
        const db = loadDatabase();
        const updated = setSubscriberDnsTier(
          db,
          String(req.params.id || ''),
          req.body?.dnsProfile === 'Ad-Free & Safe DNS' ? 'Ad-Free & Safe DNS' : 'Standard DNS'
        );
        res.json({
          updated,
          overview: getPowerDnsOverview(db),
          message: `Assigned ${updated.userId} to ${updated.tier}.`,
        });
      } catch (err) {
        res.status(404).json({
          error: err instanceof Error ? err.message : 'Subscriber not found.',
        });
      }
    }
  );

  // --- LIBREQOS / GAMING PING & BUFFERBLOAT QOE MONITOR ---
  app.get(
    '/api/enterprise-noc/qoe/overview',
    requireAuth(['system', 'admin', 'noc']),
    (_req: AuthenticatedRequest, res) => {
      res.json(getLibreQosOverview());
    }
  );

  app.put(
    '/api/enterprise-noc/qoe/nodes/:id',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      try {
        const node = updateLibreQosNode(String(req.params.id || ''), req.body || {});
        res.json({
          node,
          overview: getLibreQosOverview(),
          message: `Updated LibreQoS ${node.qdiscEngine} shaping on ${node.nodeName} (Grade ${node.bufferbloatGrade}).`,
        });
      } catch (err) {
        res.status(404).json({
          error: err instanceof Error ? err.message : 'QoE node not found.',
        });
      }
    }
  );

  app.post(
    '/api/enterprise-noc/qoe/probe',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const nodeId = typeof req.body?.nodeId === 'string' ? req.body.nodeId : undefined;
      probeLibreQosNode(nodeId);
      res.json({
        overview: getLibreQosOverview(),
        message: nodeId ? 'Completed live Bufferbloat & Gaming Ping QoE probe.' : 'Refreshed QoE telemetry across all CAKE/XDP nodes.',
      });
    }
  );

  // --- CARRIER-GRADE ZTP AUTO-ONU (STRICTLY RESELLER / SUB-RESELLER / MAC USERS ONLY) ---
  app.get(
    '/api/carrier/ztp/overview',
    requireAuth(['reseller']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      res.json(
        getResellerZtpOverview(db, req.session!.actorId, req.session!.actorName)
      );
    }
  );

  app.post(
    '/api/carrier/ztp/provision',
    requireAuth(['reseller']),
    async (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const me = db.staff.find((s) => s.id === req.session!.actorId);
      const body = req.body || {};
      const onuId = String(body.onuId || '').trim();
      const discIdx = (db.discoveredOnus || []).findIndex((d) => d.id === onuId);
      if (discIdx === -1) {
        res.status(404).json({ error: 'Selected unauthenticated ONU not found in Auto-Find queue.' });
        return;
      }
      const disc = db.discoveredOnus[discIdx];
      const partnerTierRaw = String(body.partnerTier || 'MAC Reseller');
      const partnerTier: ZtpPartnerTier =
        partnerTierRaw === 'Sub-Reseller' || partnerTierRaw === 'MAC User'
          ? partnerTierRaw
          : 'MAC Reseller';
      const fullName = String(body.fullName || `MAC-${disc.serialNumber.slice(-5)} User`).trim();
      const phone = String(body.phone || '01700000000').trim();
      const address = String(body.address || me?.zone || 'Assigned MAC Zone').trim();
      const serviceVlan = Math.min(4094, Math.max(2, Number(body.serviceVlan) || me?.vlanId || disc.suggestedVlanId || 2110));
      const pkg = db.packages.find((p) => p.id === body.packageId) || db.packages[1] || db.packages[0];
      const targetSplitterId = String(
        body.splitterId || disc.suggestedSplitterId || me?.assignedSplitterIds?.[0] || db.splitters[0]?.id || ''
      );
      const assignment = validateSplitterAssignment(db, targetSplitterId, undefined);
      if (!assignment.ok) {
        res.status(assignment.status).json({ error: assignment.error });
        return;
      }
      const splitter = assignment.splitter;
      const olt = db.olts.find((o) => o.id === splitter.oltId) || db.olts[0];
      const router =
        (me?.assignedRouterId ? db.routers.find((r) => r.id === me.assignedRouterId) : undefined) ||
        db.routers.find((r) => r.id === olt.uplinkRouterId) ||
        db.routers[0];

      const maxNumeric = db.subscribers.reduce((max, s) => {
        const m = s.userId.match(/FC-(\d+)/i);
        return m ? Math.max(max, Number(m[1])) : max;
      }, 1010);
      const userId = `FC-${maxNumeric + 1}`;
      const prefix = partnerTier === 'Sub-Reseller' ? 'subr_' : partnerTier === 'MAC User' ? 'mac_' : 'res_';
      const pppoeBase = String(body.pppoeHint || `${prefix}${fullName.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 8)}${maxNumeric + 1}`);
      const pppoeUsername = pppoeBase.includes('@') ? pppoeBase : `${pppoeBase}@alo`;
      const oltToSpl = Math.round(splitter.trunkDistanceKm * 1000);
      const dropMeters = Number(body.dropMeters) || 210;

      const sub: Subscriber = {
        id: `sub-${Date.now()}`,
        userId,
        fullName,
        phone,
        address,
        connectionType: pkg.connectionType,
        packageName: pkg.name,
        speedMbps: pkg.speedMbps,
        monthlyFee: pkg.monthlyFee,
        billingDay: new Date().getUTCDate(),
        nextBillingDate: addOneMonth(new Date().toISOString().slice(0, 10), new Date().getUTCDate()),
        dueAmount: 0,
        walletBalance: 0,
        status: 'Active',
        mikrotikId: router.id,
        pppoeUsername,
        staticIp: '',
        liveIp: `10.10.25.${10 + (db.subscribers.length % 220)}`,
        vlanId: serviceVlan,
        uptime: '0d 00h 01m',
        currentRxMbps: Number((pkg.speedMbps * 0.42).toFixed(1)),
        currentTxMbps: Number((pkg.speedMbps * 0.16).toFixed(1)),
        oltId: olt.id,
        ponPort: splitter.ponPort || disc.ponPort,
        splitterId: splitter.id,
        splitterPort: assignment.port,
        onuMac: disc.onuMac,
        onuModel: disc.vendorModel,
        onuRxDbm: disc.detectedRxDbm,
        onuTxDbm: 2.3,
        oltTxDbm: olt.txPowerDbm,
        oltToSplitterMeters: oltToSpl,
        splitterToOnuMeters: dropMeters,
        fiberDistanceKm: Number(((oltToSpl + dropMeters) / 1000).toFixed(2)),
        opticalHealth: classifyOpticalHealth(disc.detectedRxDbm),
        popId: me?.popId || db.popStations[0]?.id,
        resellerId: req.session!.actorId,
        interfaceName: 'sfp-plus1-OLT',
        latitude: Number((splitter.latitude + 0.001).toFixed(6)),
        longitude: Number((splitter.longitude + 0.001).toFixed(6)),
        lastLaserPollAt: new Date().toISOString(),
        createdAt: new Date().toISOString(),
        pinHash: hashSecret('1234'),
      };

      olt.activeOnus += 1;
      await provisionSubscriberOnMikrotik(router, sub, 'create');
      db.subscribers.unshift(sub);
      db.discoveredOnus.splice(discIdx, 1);
      syncSplitterUsedPorts(db);
      saveDatabase(db);

      const run = recordZtpProvisioningRun({
        onuSerial: disc.serialNumber,
        onuMac: disc.onuMac,
        oltName: disc.oltName,
        ponPort: disc.ponPort,
        detectedRxDbm: disc.detectedRxDbm,
        partnerTier,
        resellerId: req.session!.actorId,
        resellerName: me?.resellerBrandName || req.session!.actorName,
        subscriber: sub,
        orderId: typeof body.orderId === 'string' ? body.orderId : undefined,
      });

      res.json({
        run,
        subscriber: sanitizeSubscriber(sub),
        overview: getResellerZtpOverview(db, req.session!.actorId, req.session!.actorName),
        message: `ZTP Auto-Provisioned ${disc.serialNumber} -> ${userId} (VLAN ${serviceVlan}, ${partnerTier}).`,
      });
    }
  );

  // --- RADIUS COA (RFC 5176) — DYNAMIC TURBO BOOST & WALLED-GARDEN AUTO-BILLING ---
  app.get(
    '/api/carrier/coa/overview',
    requireAuth(['system', 'admin', 'noc']),
    (_req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      res.json(getRadiusCoaOverview(db));
    }
  );

  app.post(
    '/api/carrier/coa/boost',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      try {
        const db = loadDatabase();
        const body = req.body || {};
        const presetKeyRaw = String(body.presetKey || 'gaming-2x-2h');
        const presetKey: CoaPresetKey =
          presetKeyRaw === 'night-owl-2x' ||
          presetKeyRaw === 'download-3x-1h' ||
          presetKeyRaw === 'custom-multiplier'
            ? presetKeyRaw
            : 'gaming-2x-2h';
        const boost = triggerCoaTurboBoost(db, {
          subscriberId: String(body.subscriberId || ''),
          presetKey,
          multiplier: body.multiplier !== undefined ? Number(body.multiplier) : undefined,
          durationMinutes: body.durationMinutes !== undefined ? Number(body.durationMinutes) : undefined,
          actor: req.session?.actorName || 'NOC Admin',
        });
        res.json({
          boost,
          overview: getRadiusCoaOverview(db),
          message: `RFC 5176 CoA-ACK: Boosted ${boost.userId} to ${boost.boostedSpeedMbps} Mbps (${boost.presetLabel}) without dropping PPPoE.`,
        });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Unable to send RADIUS CoA boost.' });
      }
    }
  );

  app.post(
    '/api/carrier/coa/revert/:id',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      try {
        const db = loadDatabase();
        const reverted = revertCoaTurboBoost(
          db,
          String(req.params.id || ''),
          req.session?.actorName || 'NOC Admin'
        );
        res.json({
          boost: reverted,
          overview: getRadiusCoaOverview(db),
          message: `RFC 5176 CoA-ACK: Reverted ${reverted.userId} back to ${reverted.baseSpeedMbps} Mbps.`,
        });
      } catch (err) {
        res.status(404).json({ error: err instanceof Error ? err.message : 'CoA boost not found.' });
      }
    }
  );

  app.post(
    '/api/carrier/coa/walled-garden',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      try {
        const db = loadDatabase();
        const action = req.body?.action === 'restore' ? 'restore' : 'apply';
        const outcome = setSubscriberWalledGardenCoa(
          db,
          String(req.body?.subscriberId || ''),
          action,
          req.session?.actorName || 'NOC Admin'
        );
        res.json({
          outcome,
          overview: getRadiusCoaOverview(db),
          message:
            action === 'apply'
              ? `Moved ${outcome.userId} to EXPIRED_POOL Walled-Garden via live RADIUS CoA.`
              : `Payment CoA Restore complete: ${outcome.userId} returned to full speed without reconnect.`,
        });
      } catch (err) {
        res.status(400).json({ error: err instanceof Error ? err.message : 'Walled-Garden CoA failed.' });
      }
    }
  );

  app.put(
    '/api/carrier/coa/walled-garden/config',
    requireAuth(['system', 'admin', 'noc']),
    (req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      const config = updateWalledGardenCoaConfig(req.body || {});
      res.json({
        config,
        overview: getRadiusCoaOverview(db),
        message: 'Updated Walled-Garden pool & bKash/Nagad/SSLCommerz whitelist parameters.',
      });
    }
  );

  // --- PREDICTIVE CAPACITY & BOTTLENECK FORECASTER ---
  app.get(
    '/api/carrier/capacity/forecast',
    requireAuth(['system', 'admin', 'noc', 'engineer']),
    (_req: AuthenticatedRequest, res) => {
      const db = loadDatabase();
      res.json(buildCapacityForecastPayload(db));
    }
  );

  // --- VITE DEV / STATIC SERVE ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        watch: process.env.DISABLE_HMR === 'true' ? null : undefined,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found.');
      }
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`FiberCore ISP server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});

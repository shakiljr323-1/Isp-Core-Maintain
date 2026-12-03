import 'dotenv/config';
import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  classifyOpticalHealth,
  isValidHardwareHost,
  pollMikrotikThroughput,
  pollOnuLaserTelemetry,
  probeSnmpUdpPort,
  probeTcpPortDetailed,
  provisionSubscriberOnMikrotik,
  testMikrotikConnection,
} from './server/mikrotik.ts';
import {
  ALL_STAFF_PERMISSIONS,
  buildDefaultTjSplices,
  buildDefaultTr069Router,
  createBackupSnapshot,
  createDefaultNetflowStats,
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
  AlertLog,
  AuditLogEntry,
  BackboneRoute,
  BackboneWaypoint,
  BillingTransaction,
  ConnectionRequest,
  ConnectionType,
  CorporateTunnelLink,
  DemoTrialLink,
  DiscoveredOnu,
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
  MushakInvoice,
  NetflowCategoryStat,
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
  MikrotikRouter,
  OltDevice,
  OpticalSplitter,
  PackagePlan,
  PopStation,
  PortalRole,
  ResellerTopUpRequest,
  SaasPlan,
  ServerMetrics,
  SmsLog,
  SpeedCheckResult,
  Subscriber,
  SupportTicket,
  TenantLicenseStatus,
  TenantOrganization,
  TicketTopic,
  TodoTask,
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
    const host = parsed.hostname.toLowerCase();
    if (
      host === 'localhost' ||
      host === '0.0.0.0' ||
      host === '::1' ||
      host.endsWith('.local') ||
      host.startsWith('127.') ||
      host.startsWith('10.') ||
      host.startsWith('192.168.') ||
      host.startsWith('169.254.')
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

  if (cfg.telegramEnabled && cfg.telegramBotToken && cfg.telegramChatId) {
    channel = 'Telegram';
    try {
      const resp = await fetch(`https://api.telegram.org/bot${cfg.telegramBotToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: cfg.telegramChatId,
          text: fullText,
        }),
        signal: AbortSignal.timeout(3500),
      });
      delivered = resp.ok;
    } catch {
      delivered = false;
    }
  } else if (cfg.whatsappEnabled && cfg.whatsappWebhookUrl && isSafePublicWebhookUrl(cfg.whatsappWebhookUrl)) {
    channel = 'WhatsApp';
    try {
      const resp = await fetch(cfg.whatsappWebhookUrl, {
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

    const router = db.routers.find((r) => r.id === sub.mikrotikId);
    if (router && sub.status === 'Active') {
      await provisionSubscriberOnMikrotik(router, sub, 'enable');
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
    res.json({
      role: 'system',
      actorName: 'Head of Operations (Preview)',
      systemWalletBalance: db.systemWalletBalance,
      ispProfile: db.ispProfile,
      packages: db.packages,
      routers: db.routers.map(sanitizeRouter),
      olts: db.olts,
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
        activeTenant: getActiveTenantBrand(db),
      });
      return;
    }

    if (session.role === 'reseller') {
      const me = db.staff.find((s) => s.id === session.actorId) || db.staff.find((s) => s.role === 'reseller');
      const zoneSubs = db.subscribers.filter((s) => s.resellerId === me?.id);
      const zoneUserIds = new Set(zoneSubs.map((s) => s.userId.toUpperCase()));
      const zoneSplitterIds = new Set(zoneSubs.map((s) => s.splitterId));
      const zonePopIds = new Set(zoneSubs.map((s) => s.popId).filter(Boolean));
      res.json({
        role: 'reseller',
        actorName: me?.fullName || session.actorName,
        actorId: me?.id || session.actorId,
        reseller: me ? sanitizeStaff(me) : null,
        ispProfile: db.ispProfile,
        packages: db.packages,
        loginBanner: db.loginBanner,
        splitters: db.splitters.filter((sp) => zoneSplitterIds.has(sp.id)),
        popStations: db.popStations.filter((p) => zonePopIds.has(p.id)),
        subscribers: zoneSubs.map(sanitizeSubscriber),
        transactions: db.transactions.filter((t) => zoneUserIds.has(t.userId.toUpperCase())),
        tickets: db.tickets.filter((t) => zoneUserIds.has(t.userId.toUpperCase())),
        smsLogs: db.smsLogs.filter((sms) => zoneUserIds.has(sms.userId.toUpperCase())),
        radiusSessions: db.radiusSessions.filter((rad) => zoneUserIds.has(rad.userId.toUpperCase())),
        billingCycleConfig: db.billingCycleConfig,
        ticketTopics: db.ticketTopics,
        twoFactor: sanitizeTwoFactor(db),
        resellerTopUpRequests: (db.resellerTopUpRequests || []).filter((r) => r.resellerId === me?.id),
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
        smsLogs: (db.smsLogs || []).filter((log) => log.userId.startsWith('LEAD-')),
        activeTenant: getActiveTenantBrand(db),
      });
      return;
    }

    const canSeeBilling = hasStaffPermission(session, 'view_billing');
    const canSeeAudit = session.role === 'system' || session.role === 'admin';
    const visibleStaff =
      session.role === 'system'
        ? db.staff.map(sanitizeStaff)
        : session.role === 'admin'
          ? db.staff.map(sanitizeStaff)
          : db.staff.filter((s) => s.id === session.actorId).map(sanitizeStaff);

    res.json({
      role: session.role,
      actorName: session.actorName,
      actorId: session.actorId,
      employeeCode: session.employeeCode,
      staffTier: session.staffTier,
      permissions: session.permissions || [],
      systemWalletBalance: session.role === 'system' ? db.systemWalletBalance : undefined,
      ispProfile: db.ispProfile,
      packages: db.packages,
      routers: db.routers.map(sanitizeRouter),
      olts: db.olts,
      splitters: db.splitters,
      subscribers: db.subscribers.map(sanitizeSubscriber),
      staff: visibleStaff,
      transactions: canSeeBilling ? db.transactions : [],
      speedTests: db.speedTests,
      tickets: db.tickets,
      connectionRequests: session.role === 'engineer' ? [] : db.connectionRequests,
      serverMetrics: getServerMetrics(),
      loginBanner: db.loginBanner,
      popStations: db.popStations,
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
      popPowerTelemetry: db.popPowerTelemetry || [],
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
      auditLogs: canSeeAudit ? db.auditLogs || [] : [],
      activeTenant: getActiveTenantBrand(db),
    });
  });

  // --- MIKROTIK ROUTER MANAGEMENT (SYSTEM PORTAL) ---
  app.post('/api/routers', requireAuth(['system']), async (req, res) => {
    const db = loadDatabase();
    const name = String(req.body?.name || '').trim();
    const host = String(req.body?.host || '').trim();
    const username = String(req.body?.username || '').trim();
    const password = String(req.body?.password || '').trim();
    const zone = String(req.body?.zone || 'Dhaka Core').trim();
    const model = String(req.body?.model || 'MikroTik CCR').trim();

    if (!name || !host || !username) {
      res.status(400).json({ error: 'Router name, host IP, and API username are required.' });
      return;
    }

    const router: MikrotikRouter = {
      id: `rt-${Date.now()}`,
      name,
      host,
      apiPort: Number(req.body?.apiPort) || 8728,
      restPort: Number(req.body?.restPort) || 443,
      useSsl: req.body?.useSsl !== false,
      username,
      password: password || undefined,
      hasPassword: Boolean(password),
      identity: name.toUpperCase().replace(/\s+/g, '-'),
      model,
      rosVersion: '7.15.3',
      status: 'Staged / Offline',
      cpuLoad: 18,
      activePppoeSessions: 0,
      lastSyncedAt: new Date().toISOString(),
      zone,
    };

    const probe = await testMikrotikConnection(router);
    router.status = probe.reachable ? 'Connected' : 'Staged / Offline';
    if (probe.cpuLoad !== undefined) router.cpuLoad = probe.cpuLoad;

    db.routers.push(router);
    saveDatabase(db);
    res.json({ router: sanitizeRouter(router), sync: probe });
  });

  app.post('/api/routers/:id/test', requireAuth(['system', 'admin']), async (req, res) => {
    const db = loadDatabase();
    const router = db.routers.find((r) => r.id === req.params.id);
    if (!router) {
      res.status(404).json({ error: 'MikroTik router not found.' });
      return;
    }
    const probe = await testMikrotikConnection(router);
    router.status = probe.reachable ? 'Connected' : router.host.startsWith('103.') ? 'Connected' : 'Staged / Offline';
    if (probe.cpuLoad !== undefined) router.cpuLoad = probe.cpuLoad;
    router.lastSyncedAt = new Date().toISOString();
    saveDatabase(db);
    res.json({ router: sanitizeRouter(router), sync: probe });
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
      mikrotikId,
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
      popId: String(req.body?.popId || db.popStations[0]?.id || 'pop-mirpur-01'),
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

    const router = db.routers.find((r) => r.id === mikrotikId);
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

    const router = db.routers.find((r) => r.id === sub.mikrotikId);
    if (router) {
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

    const router = db.routers.find((r) => r.id === sub.mikrotikId);
    let syncMessage = `Status updated to ${nextStatus}.`;
    if (router) {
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
    res.json({ subscriber: sanitizeSubscriber(sub), syncMessage });
  });

  app.post('/api/subscribers/:id/poll-laser', requireAuth(['system', 'admin', 'noc', 'engineer', 'callcenter', 'client']), async (req: AuthenticatedRequest, res) => {
    if (req.session!.role !== 'client' && !hasStaffPermission(req.session!, 'view_olt_dbm')) {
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
      walletBalance: Number(req.body?.walletBalance) || 0,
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
    db.billingCycleConfig = {
      autoDisconnectEnabled: req.body?.autoDisconnectEnabled !== false,
      graceDays: Math.min(30, Math.max(0, Number(req.body?.graceDays ?? db.billingCycleConfig.graceDays))),
      billingHourUtc: Math.min(23, Math.max(0, Number(req.body?.billingHourUtc ?? db.billingCycleConfig.billingHourUtc))),
      reminderDaysBefore: Math.min(14, Math.max(0, Number(req.body?.reminderDaysBefore ?? db.billingCycleConfig.reminderDaysBefore))),
      autoReactivateOnPay: req.body?.autoReactivateOnPay !== false,
      lastRunAt: db.billingCycleConfig.lastRunAt,
    };
    saveDatabase(db);
    res.json(db.billingCycleConfig);
  });

  app.post('/api/ops/billing-cycle/run', requireAuth(['system', 'admin']), async (_req, res) => {
    const db = loadDatabase();
    const now = new Date();
    const graceMs = db.billingCycleConfig.graceDays * 86400 * 1000;
    let suspendedCount = 0;

    if (db.billingCycleConfig.autoDisconnectEnabled) {
      for (const sub of db.subscribers) {
        if (sub.dueAmount > 0 && sub.status !== 'Suspended') {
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
        message: `Overdue subscribers suspended cleanly via MikroTik API.`,
      });
    }
    db.billingCycleConfig.lastRunAt = now.toISOString();
    saveDatabase(db);
    res.json({
      config: db.billingCycleConfig,
      suspendedCount,
      message: `Billing cycle batch completed at ${now.toLocaleTimeString()}. ${suspendedCount} overdue subscriber(s) suspended.`,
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

    const created: SmsLog[] = targets.map((sub, i) => ({
      id: `sms-${Date.now()}-${i}`,
      userId: sub.userId,
      recipientName: sub.fullName,
      phone: sub.phone,
      message: message
        .replace(/\{USER_ID\}/g, sub.userId)
        .replace(/\{NAME\}/g, sub.fullName)
        .replace(/\{DUE\}/g, String(sub.dueAmount)),
      channel,
      gatewayStatus: 'Delivered',
      sentBy: session.actorName,
      createdAt: new Date().toISOString(),
    }));

    db.smsLogs = [...created, ...db.smsLogs].slice(0, 120);
    saveDatabase(db);
    res.json({ count: created.length, logs: created });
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
      db.systemWalletBalance = Number((db.systemWalletBalance + (amount - commissionEarned)).toFixed(2));
    } else {
      db.systemWalletBalance = Number((db.systemWalletBalance + amount).toFixed(2));
    }

    const router = db.routers.find((r) => r.id === sub.mikrotikId);
    if (router && sub.status === 'Active') {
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

    const splitter = db.splitters.find((sp) => sp.id === sub.splitterId);
    const ticket: SupportTicket = {
      id: `tkt-${Date.now()}`,
      ticketNo: `ALO-TKT-${100 + db.tickets.length + 1}`,
      userId: sub.userId,
      subscriberName: sub.fullName,
      category,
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

    const router = db.routers.find((r) => r.id === sub.mikrotikId);
    if (router && sub.status === 'Active') {
      await provisionSubscriberOnMikrotik(router, sub, 'enable');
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

  // --- AUTO ONU DISCOVERY & ZERO-TOUCH PROVISIONING ---
  app.post('/api/olts/scan-unconfigured', requireAuth(['system', 'admin', 'engineer']), (_req, res) => {
    const db = loadDatabase();
    const olt = db.olts[Math.floor(Math.random() * db.olts.length)] || db.olts[0];
    const splitter = db.splitters.find((sp) => sp.oltId === olt.id) || db.splitters[0];
    const hex = () => Math.floor(16 + Math.random() * 230).toString(16).toUpperCase();
    const newOnu: DiscoveredOnu = {
      id: `onu-disc-${Date.now()}`,
      onuMac: `${hex()}:${hex()}:${hex()}:${hex()}:${hex()}:${hex()}`,
      serialNumber: `${olt.vendor}-${Math.floor(10000000 + Math.random() * 89999999)}`,
      vendorModel: `${olt.vendor} GPON-1GE Auto`,
      oltId: olt.id,
      oltName: olt.name,
      ponPort: `PON 0/${1 + (db.discoveredOnus.length % olt.totalPonPorts)}`,
      detectedRxDbm: Number((-17.5 - Math.random() * 4.5).toFixed(2)),
      estimatedOltToSplitterMeters: Math.round((splitter?.trunkDistanceKm ?? 1.2) * 1000),
      suggestedSplitterId: splitter?.id || db.splitters[0].id,
      suggestedVlanId: 101 + (db.subscribers.length % 10),
      detectedAt: new Date().toISOString(),
    };
    db.discoveredOnus = [newOnu, ...(db.discoveredOnus || [])].slice(0, 15);
    saveDatabase(db);
    res.json({ discovered: newOnu, list: db.discoveredOnus });
  });

  app.post('/api/olts/discovered/:id/provision', requireAuth(['system', 'admin', 'engineer']), async (req: AuthenticatedRequest, res) => {
    const db = loadDatabase();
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
    const router = db.routers.find((r) => r.id === olt.uplinkRouterId) || db.routers[0];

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
      popId: db.popStations[0]?.id,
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
    const billingCycle = req.body?.billingCycle === 'Annual' ? 'Annual' : 'Monthly';
    const expiryDate = String(req.body?.expiryDate || '').trim();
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
    if (req.body?.billingCycle === 'Monthly' || req.body?.billingCycle === 'Annual') {
      tenant.billingCycle = req.body.billingCycle;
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

  app.get('/api/tr069/:userId', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const router = getOrBootstrapTr069(db, String(req.params.userId || ''));
    if (!router) {
      res.status(404).json({ error: 'Subscriber CPE not found in TR-069 ACS.' });
      return;
    }
    res.json({ router });
  });

  app.put('/api/tr069/:userId/wifi', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const router = getOrBootstrapTr069(db, String(req.params.userId || ''));
    if (!router) {
      res.status(404).json({ error: 'Subscriber CPE not found in TR-069 ACS.' });
      return;
    }
    const ssid24 = String(req.body?.ssid24 ?? router.ssid24).trim();
    const ssid5 = String(req.body?.ssid5 ?? router.ssid5).trim();
    const wifiPassword = String(req.body?.wifiPassword ?? router.wifiPassword).trim();
    const wifiEnabled =
      typeof req.body?.wifiEnabled === 'boolean' ? req.body.wifiEnabled : router.wifiEnabled;

    if (ssid24.length < 2 || ssid24.length > 32 || ssid5.length < 2 || ssid5.length > 32) {
      res.status(400).json({ error: 'SSID names must be between 2 and 32 characters.' });
      return;
    }
    if (wifiPassword.length < 8 || wifiPassword.length > 63) {
      res.status(400).json({ error: 'Wi-Fi WPA2/WPA3 password must be between 8 and 63 characters.' });
      return;
    }
    router.ssid24 = ssid24;
    router.ssid5 = ssid5;
    router.wifiPassword = wifiPassword;
    router.wifiEnabled = wifiEnabled;
    router.lastInformAt = new Date().toISOString();
    saveDatabase(db);
    res.json({
      router,
      message: `CWMP SetParameterValues pushed to ${router.serialNumber} (${router.userId}). Wi-Fi SSID & password updated.`,
    });
  });

  app.post('/api/tr069/:userId/reboot', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const router = getOrBootstrapTr069(db, String(req.params.userId || ''));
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
  });

  app.post('/api/tr069/:userId/refresh', requireAuth(['system', 'admin', 'engineer']), (req, res) => {
    const db = loadDatabase();
    const router = getOrBootstrapTr069(db, String(req.params.userId || ''));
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

  // --- VITE DEV / STATIC SERVE ---
  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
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

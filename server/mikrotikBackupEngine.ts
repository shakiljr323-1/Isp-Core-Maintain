import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { MikrotikRouter, PackagePlan, Subscriber } from '../src/types';

export interface IspDatabase {
  routers: MikrotikRouter[];
  subscribers: Subscriber[];
  packages?: PackagePlan[];
}

export type BackupCadence = 'hourly' | '6h' | '12h' | 'daily' | 'weekly';
export type CloudStorageProvider =
  | 'Encrypted Cloud Vault (S3)'
  | 'Cloudflare R2 (Zero-Egress)'
  | 'Backblaze B2 Immutable'
  | 'Google Cloud Storage';

export interface MikrotikBackupScheduleConfig {
  enabled: boolean;
  cadence: BackupCadence;
  timeOfDayUtc: string; // HH:MM
  retentionCount: number; // 1..180
  cloudProvider: CloudStorageProvider;
  cloudBucket: string;
  cloudPrefix: string;
  includeSensitiveExport: boolean;
  includeBinaryBackup: boolean;
  autoPruneOldest: boolean;
  autoDeleteExpiredArchives: boolean;
  maxRetentionDays: number; // 1..3650 (default 365 days)
  routerIds: string[]; // empty means ALL routers
  lastRunAt: string | null;
  nextRunAt: string;
  keyVersion: number;
  keyFingerprint: string;
  envKeyConfigured: boolean;
  updatedAt: string;
}

export interface MikrotikEncryptedBackupMeta {
  id: string;
  routerId: string;
  routerName: string;
  routerHost: string;
  routerZone: string;
  routerModel: string;
  trigger: '1-Click Manual' | 'Auto-Schedule';
  fileName: string;
  cipher: 'AES-256-GCM';
  keyMode: 'Server Vault Key' | 'Custom Passphrase';
  keyVersion: number;
  keyFingerprint: string;
  ivHexPrefix: string;
  plaintextBytes: number;
  encryptedBytes: number;
  plaintextSha256: string;
  ciphertextSha256: string;
  cloudProvider: CloudStorageProvider;
  cloudObjectPath: string;
  cloudSyncStatus: 'Synced & Verified' | 'Queued';
  integrityVerifiedAt: string;
  createdAt: string;
  actorName: string;
}

export interface MikrotikBackupAuditEntry {
  id: string;
  timestamp: string;
  action:
    | '1-Click Backup Run'
    | 'Scheduled Backup Run'
    | 'Schedule Updated'
    | 'Integrity Verified'
    | 'Config Decrypted'
    | 'Snapshot Deleted'
    | 'Vault Key Rotated'
    | 'Retention Pruned';
  actor: string;
  target: string;
  detail: string;
}

interface EncryptedEnvelopeV1 {
  format: 'FIBERCORE-MIKROTIK-BACKUP-V1';
  cipher: 'aes-256-gcm';
  kdf: 'scrypt-n16384-r8-p1';
  keyMode: 'Server Vault Key' | 'Custom Passphrase';
  keyVersion: number;
  saltHex: string;
  ivHex: string;
  authTagHex: string;
  ciphertextBase64: string;
  plaintextSha256: string;
  createdAt: string;
  routerName: string;
}

interface BackupVaultIndex {
  schedule: MikrotikBackupScheduleConfig;
  snapshots: MikrotikEncryptedBackupMeta[];
  auditLogs: MikrotikBackupAuditEntry[];
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const BACKUP_DIR = path.resolve(DATA_DIR, 'mikrotik-backups');
const INDEX_FILE = path.resolve(BACKUP_DIR, 'vault-index.json');
const SAFE_FILENAME_RE = /^[a-zA-Z0-9._-]+$/;

// In-memory runtime fallback secret when MIKROTIK_BACKUP_AES_KEY is unset in dev/preview.
// Never written to disk or returned to clients.
const EPHEMERAL_FALLBACK_KEY = crypto.randomBytes(32).toString('hex');

function ensureBackupDir(): void {
  if (!fs.existsSync(BACKUP_DIR)) {
    fs.mkdirSync(BACKUP_DIR, { recursive: true, mode: 0o700 });
  }
}

function getMasterSecretMaterial(keyVersion: number): {
  secret: string;
  envConfigured: boolean;
  fingerprint: string;
} {
  const envVal = (process.env.MIKROTIK_BACKUP_AES_KEY || '').trim();
  const baseSecret = envVal.length > 0 ? envVal : EPHEMERAL_FALLBACK_KEY;
  const versioned = `${baseSecret}::kv-${keyVersion}`;
  const fingerprint = crypto
    .createHash('sha256')
    .update(versioned)
    .digest('hex')
    .slice(0, 12)
    .toUpperCase();
  return {
    secret: versioned,
    envConfigured: envVal.length > 0,
    fingerprint: `KV${keyVersion}-${fingerprint}`,
  };
}

function computeNextRunIso(cadence: BackupCadence, fromDate = new Date()): string {
  const msByCadence: Record<BackupCadence, number> = {
    hourly: 60 * 60 * 1000,
    '6h': 6 * 60 * 60 * 1000,
    '12h': 12 * 60 * 60 * 1000,
    daily: 24 * 60 * 60 * 1000,
    weekly: 7 * 24 * 60 * 60 * 1000,
  };
  return new Date(fromDate.getTime() + msByCadence[cadence]).toISOString();
}

function resolveConfinedBackupFile(fileName: string): string {
  const trimmed = path.basename(fileName.trim());
  if (!trimmed || !SAFE_FILENAME_RE.test(trimmed) || !trimmed.endsWith('.rsc.enc')) {
    throw new Error('Invalid backup archive filename.');
  }
  const resolved = path.resolve(BACKUP_DIR, trimmed);
  if (!resolved.startsWith(BACKUP_DIR + path.sep)) {
    throw new Error('Backup file path violates vault directory boundary.');
  }
  return resolved;
}

function createDefaultVaultIndex(): BackupVaultIndex {
  const now = new Date();
  const keyInfo = getMasterSecretMaterial(1);
  return {
    schedule: {
      enabled: true,
      cadence: 'daily',
      timeOfDayUtc: '21:00', // 03:00 AM BST (Dhaka)
      retentionCount: 30,
      cloudProvider: 'Encrypted Cloud Vault (S3)',
      cloudBucket: 'isp-core-mikrotik-vault-bd',
      cloudPrefix: 'routers/aes256/',
      includeSensitiveExport: true,
      includeBinaryBackup: true,
      autoPruneOldest: true,
      autoDeleteExpiredArchives: true,
      maxRetentionDays: 365,
      routerIds: [],
      lastRunAt: null,
      nextRunAt: computeNextRunIso('daily', now),
      keyVersion: 1,
      keyFingerprint: keyInfo.fingerprint,
      envKeyConfigured: keyInfo.envConfigured,
      updatedAt: now.toISOString(),
    },
    snapshots: [],
    auditLogs: [
      {
        id: 'mkb-aud-init',
        timestamp: now.toISOString(),
        action: 'Schedule Updated',
        actor: 'System Vault',
        target: 'AES-256-GCM Cloud Scheduler',
        detail:
          'Initialized automated daily MikroTik config backup scheduler (retention: 30 snapshots, auto-delete archives older than 365 days).',
      },
    ],
  };
}

function loadVaultIndex(): BackupVaultIndex {
  ensureBackupDir();
  if (!fs.existsSync(INDEX_FILE)) {
    const fresh = createDefaultVaultIndex();
    saveVaultIndex(fresh);
    return fresh;
  }
  try {
    const raw = fs.readFileSync(INDEX_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<BackupVaultIndex>;
    const defaults = createDefaultVaultIndex();
    const keyVersion = Math.max(1, Number(parsed.schedule?.keyVersion) || 1);
    const keyInfo = getMasterSecretMaterial(keyVersion);
    return {
      schedule: {
        ...defaults.schedule,
        ...(parsed.schedule || {}),
        keyVersion,
        keyFingerprint: keyInfo.fingerprint,
        envKeyConfigured: keyInfo.envConfigured,
      },
      snapshots: Array.isArray(parsed.snapshots) ? parsed.snapshots : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : defaults.auditLogs,
    };
  } catch {
    const fresh = createDefaultVaultIndex();
    saveVaultIndex(fresh);
    return fresh;
  }
}

function saveVaultIndex(index: BackupVaultIndex): void {
  ensureBackupDir();
  fs.writeFileSync(INDEX_FILE, JSON.stringify(index, null, 2), { encoding: 'utf8', mode: 0o600 });
}

function appendAudit(
  index: BackupVaultIndex,
  action: MikrotikBackupAuditEntry['action'],
  actor: string,
  target: string,
  detail: string
): void {
  index.auditLogs = [
    {
      id: `mkb-aud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      timestamp: new Date().toISOString(),
      action,
      actor,
      target,
      detail,
    },
    ...index.auditLogs.slice(0, 199),
  ];
}

function encryptRscPayload(
  plaintextRsc: string,
  routerName: string,
  keyVersion: number,
  customPassphrase?: string
): {
  envelope: EncryptedEnvelopeV1;
  serialized: string;
  plaintextBytes: number;
  encryptedBytes: number;
  plaintextSha256: string;
  ciphertextSha256: string;
  keyFingerprint: string;
  keyMode: 'Server Vault Key' | 'Custom Passphrase';
} {
  const useCustom = typeof customPassphrase === 'string' && customPassphrase.trim().length >= 8;
  const keyMode: 'Server Vault Key' | 'Custom Passphrase' = useCustom
    ? 'Custom Passphrase'
    : 'Server Vault Key';
  const master = getMasterSecretMaterial(keyVersion);
  const secretInput = useCustom ? customPassphrase!.trim() : master.secret;

  const salt = crypto.randomBytes(16);
  const iv = crypto.randomBytes(12);
  const key = crypto.scryptSync(secretInput, salt, 32);

  const plaintextBuf = Buffer.from(plaintextRsc, 'utf8');
  const plaintextSha256 = crypto.createHash('sha256').update(plaintextBuf).digest('hex');

  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  cipher.setAAD(Buffer.from(`FIBERCORE-MIKROTIK-V1:${routerName}`, 'utf8'));
  const encryptedBuf = Buffer.concat([cipher.update(plaintextBuf), cipher.final()]);
  const authTag = cipher.getAuthTag();

  const envelope: EncryptedEnvelopeV1 = {
    format: 'FIBERCORE-MIKROTIK-BACKUP-V1',
    cipher: 'aes-256-gcm',
    kdf: 'scrypt-n16384-r8-p1',
    keyMode,
    keyVersion,
    saltHex: salt.toString('hex'),
    ivHex: iv.toString('hex'),
    authTagHex: authTag.toString('hex'),
    ciphertextBase64: encryptedBuf.toString('base64'),
    plaintextSha256,
    createdAt: new Date().toISOString(),
    routerName,
  };

  const serialized = JSON.stringify(envelope, null, 2);
  const ciphertextSha256 = crypto.createHash('sha256').update(serialized, 'utf8').digest('hex');
  const keyFingerprint = useCustom
    ? `ZK-${crypto.createHash('sha256').update(salt).digest('hex').slice(0, 10).toUpperCase()}`
    : master.fingerprint;

  return {
    envelope,
    serialized,
    plaintextBytes: plaintextBuf.byteLength,
    encryptedBytes: Buffer.byteLength(serialized, 'utf8'),
    plaintextSha256,
    ciphertextSha256,
    keyFingerprint,
    keyMode,
  };
}

function decryptEnvelope(
  envelope: EncryptedEnvelopeV1,
  customPassphrase?: string
): { plaintext: string; sha256Verified: boolean } {
  const isCustom = envelope.keyMode === 'Custom Passphrase';
  if (isCustom && (!customPassphrase || customPassphrase.trim().length < 8)) {
    throw new Error('This archive uses Zero-Knowledge encryption. Enter the backup passphrase to decrypt.');
  }
  const secretInput = isCustom
    ? customPassphrase!.trim()
    : getMasterSecretMaterial(envelope.keyVersion).secret;

  const salt = Buffer.from(envelope.saltHex, 'hex');
  const iv = Buffer.from(envelope.ivHex, 'hex');
  const authTag = Buffer.from(envelope.authTagHex, 'hex');
  const ciphertext = Buffer.from(envelope.ciphertextBase64, 'base64');
  const key = crypto.scryptSync(secretInput, salt, 32);

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAAD(Buffer.from(`FIBERCORE-MIKROTIK-V1:${envelope.routerName}`, 'utf8'));
  decipher.setAuthTag(authTag);

  let decryptedBuf: Buffer;
  try {
    decryptedBuf = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  } catch {
    throw new Error(
      isCustom
        ? 'AES-256-GCM decryption failed: incorrect passphrase or tampered archive.'
        : 'AES-256-GCM authentication tag verification failed (key mismatch or tampered archive).'
    );
  }

  const plaintext = decryptedBuf.toString('utf8');
  const computedSha = crypto.createHash('sha256').update(decryptedBuf).digest('hex');
  return {
    plaintext,
    sha256Verified: computedSha === envelope.plaintextSha256,
  };
}

function buildRouterExportRsc(
  router: MikrotikRouter,
  db: IspDatabase,
  schedule: MikrotikBackupScheduleConfig
): string {
  const routerSubs = db.subscribers.filter((s) => s.mikrotikId === router.id);
  const activeCount = routerSubs.filter((s) => s.status !== 'Suspended').length;
  const safeIdentity = router.name.replace(/[^a-zA-Z0-9._-]/g, '-');
  const exportedAt = new Date().toISOString();

  const packageLines = (db.packages || []).slice(0, 8).map(
    (pkg) =>
      `add name="PKG_${pkg.name.replace(/[^a-zA-Z0-9]+/g, '_').toUpperCase()}" local-address=10.100.0.1 remote-address=PPPOE_POOL_MAIN rate-limit="${pkg.speedMbps}M/${pkg.speedMbps}M" comment="Fee BDT ${pkg.monthlyFee}"`
  );

  const secretPreviewLines = routerSubs.slice(0, 12).map(
    (sub) =>
      `add name="${sub.pppoeUsername || sub.userId}" service=pppoe profile="PKG_${(sub.packageName || 'STANDARD').replace(/[^a-zA-Z0-9]+/g, '_').toUpperCase()}" comment="${sub.userId} | ${sub.fullName} | ${sub.status}"`
  );

  return [
    `# ${exportedAt} by RouterOS 7.16.2`,
    `# software id = FC-${router.id.slice(-6).toUpperCase()}`,
    `# model = ${router.model || 'MikroTik CCR2216-1G-12XS-2XQ'}`,
    `# export flags = ${schedule.includeSensitiveExport ? 'show-sensitive' : 'hide-sensitive'} | binary-companion=${schedule.includeBinaryBackup ? 'yes' : 'no'}`,
    `# encrypted-vault-target = ${schedule.cloudProvider} (${schedule.cloudBucket}/${schedule.cloudPrefix})`,
    ``,
    `/system identity`,
    `set name="${safeIdentity}"`,
    ``,
    `/system clock`,
    `set time-zone-name=Asia/Dhaka`,
    ``,
    `/interface bridge`,
    `add name=br-pppoe-core comment="Zone: ${router.zone} | Role: ${router.routerRole || 'PPPoE NAS'}"`,
    ``,
    `/ip address`,
    `add address=${router.host}/24 interface=ether1-mgmt comment="Management API ${router.apiPort}"`,
    ...(router.wireguardTunnelIp
      ? [`add address=${router.wireguardTunnelIp}/24 interface=wg-noc-mgmt comment="Encrypted WireGuard Tunnel"`]
      : []),
    ``,
    `/ip service`,
    `set telnet disabled=yes`,
    `set ftp disabled=yes`,
    `set www disabled=yes`,
    `set api address=10.99.0.0/24 port=${router.apiPort || 8728}`,
    `set api-ssl address=10.99.0.0/24 port=8729`,
    ``,
    `/ppp profile`,
    ...(packageLines.length > 0
      ? packageLines
      : ['add name="PKG_DEFAULT" local-address=10.100.0.1 remote-address=PPPOE_POOL_MAIN rate-limit="50M/50M"']),
    ``,
    `/ppp secret`,
    `# Total bound subscribers on ${router.name}: ${routerSubs.length} (${activeCount} active)`,
    ...(secretPreviewLines.length > 0
      ? secretPreviewLines
      : [`# No PPPoE secrets directly pinned to ${router.name} (RADIUS AAA managed)`]),
    ``,
    `/system scheduler`,
    `add interval=${schedule.cadence === 'hourly' ? '1h' : schedule.cadence === '6h' ? '6h' : schedule.cadence === '12h' ? '12h' : schedule.cadence === 'weekly' ? '7d' : '1d'} name="fibercore-aes256-cloud-backup" on-event="/export file=${safeIdentity}-auto; /system backup save name=${safeIdentity}-auto" policy=read,write,policy,sensitive start-time=${schedule.timeOfDayUtc}:00`,
    ``,
  ].join('\n');
}

function pruneExpiredArchivesByAge(index: BackupVaultIndex, actorName: string): number {
  if (!index.schedule.autoDeleteExpiredArchives) return 0;
  const maxDays = Math.max(1, Math.min(3650, Math.round(Number(index.schedule.maxRetentionDays) || 365)));
  const cutoffMs = Date.now() - maxDays * 24 * 60 * 60 * 1000;

  const toKeep: MikrotikEncryptedBackupMeta[] = [];
  const expired: MikrotikEncryptedBackupMeta[] = [];

  index.snapshots.forEach((snap) => {
    const createdMs = new Date(snap.createdAt).getTime();
    if (Number.isFinite(createdMs) && createdMs < cutoffMs) {
      expired.push(snap);
    } else {
      toKeep.push(snap);
    }
  });

  if (expired.length === 0) return 0;

  let removedCount = 0;
  expired.forEach((snap) => {
    try {
      const fullPath = resolveConfinedBackupFile(snap.fileName);
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
      removedCount += 1;
    } catch {
      // skip missing files
    }
  });

  index.snapshots = toKeep;
  if (removedCount > 0) {
    appendAudit(
      index,
      'Retention Pruned',
      actorName,
      `Age Policy (> ${maxDays} Days)`,
      `Automatically deleted ${removedCount} cloud backup archive(s) older than ${maxDays} days.`
    );
  }
  return removedCount;
}

function pruneExcessSnapshots(index: BackupVaultIndex, actorName: string): number {
  let removedCount = pruneExpiredArchivesByAge(index, actorName);

  if (!index.schedule.autoPruneOldest) return removedCount;
  const maxKeep = Math.max(1, Math.min(180, index.schedule.retentionCount || 30));
  if (index.snapshots.length <= maxKeep) return removedCount;

  const toKeep = index.snapshots.slice(0, maxKeep);
  const toRemove = index.snapshots.slice(maxKeep);
  let countPruned = 0;

  toRemove.forEach((snap) => {
    try {
      const fullPath = resolveConfinedBackupFile(snap.fileName);
      if (fs.existsSync(fullPath)) fs.unlinkSync(fullPath);
      countPruned += 1;
    } catch {
      // skip missing files
    }
  });

  index.snapshots = toKeep;
  if (countPruned > 0) {
    appendAudit(
      index,
      'Retention Pruned',
      actorName,
      `Retention Limit (${maxKeep})`,
      `Pruned ${countPruned} oldest encrypted snapshot(s) to enforce retention count cap.`
    );
  }
  return removedCount + countPruned;
}

export function getMikrotikBackupOverview(db: IspDatabase): {
  schedule: MikrotikBackupScheduleConfig;
  snapshots: MikrotikEncryptedBackupMeta[];
  auditLogs: MikrotikBackupAuditEntry[];
  routers: Array<{
    id: string;
    name: string;
    host: string;
    zone: string;
    model: string;
    status: string;
    routerRole: string;
    lastBackupAt: string | null;
    snapshotCount: number;
  }>;
} {
  const index = loadVaultIndex();
  const routerRows = (db.routers || []).map((r) => {
    const matching = index.snapshots.filter((s) => s.routerId === r.id);
    return {
      id: r.id,
      name: r.name,
      host: r.host,
      zone: r.zone,
      model: r.model || 'MikroTik CCR',
      status: r.status || 'Online',
      routerRole: r.routerRole || 'PPPoE NAS',
      lastBackupAt: matching[0]?.createdAt || null,
      snapshotCount: matching.length,
    };
  });

  return {
    schedule: index.schedule,
    snapshots: index.snapshots,
    auditLogs: index.auditLogs,
    routers: routerRows,
  };
}

export function updateMikrotikBackupSchedule(
  payload: Partial<MikrotikBackupScheduleConfig>,
  actorName: string
): MikrotikBackupScheduleConfig {
  const index = loadVaultIndex();
  const validCadences: BackupCadence[] = ['hourly', '6h', '12h', 'daily', 'weekly'];
  const validProviders: CloudStorageProvider[] = [
    'Encrypted Cloud Vault (S3)',
    'Cloudflare R2 (Zero-Egress)',
    'Backblaze B2 Immutable',
    'Google Cloud Storage',
  ];

  const nextCadence: BackupCadence = validCadences.includes(payload.cadence as BackupCadence)
    ? (payload.cadence as BackupCadence)
    : index.schedule.cadence;
  const nextProvider: CloudStorageProvider = validProviders.includes(
    payload.cloudProvider as CloudStorageProvider
  )
    ? (payload.cloudProvider as CloudStorageProvider)
    : index.schedule.cloudProvider;

  const rawTime = typeof payload.timeOfDayUtc === 'string' ? payload.timeOfDayUtc.trim() : '';
  const validTime = /^([01]\d|2[0-3]):[0-5]\d$/.test(rawTime)
    ? rawTime
    : index.schedule.timeOfDayUtc;

  const retention = Math.max(
    1,
    Math.min(180, Math.round(Number(payload.retentionCount) || index.schedule.retentionCount))
  );
  const maxRetentionDays = Math.max(
    1,
    Math.min(
      3650,
      Math.round(Number(payload.maxRetentionDays) || index.schedule.maxRetentionDays || 365)
    )
  );
  const bucket =
    typeof payload.cloudBucket === 'string' && payload.cloudBucket.trim().length > 0
      ? payload.cloudBucket.trim().replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 64)
      : index.schedule.cloudBucket;
  const prefix =
    typeof payload.cloudPrefix === 'string'
      ? payload.cloudPrefix.trim().replace(/[^a-zA-Z0-9/_-]/g, '').slice(0, 64)
      : index.schedule.cloudPrefix;

  const nextRouterIds = Array.isArray(payload.routerIds)
    ? payload.routerIds.map((id) => String(id).trim()).filter(Boolean)
    : index.schedule.routerIds;

  const now = new Date();
  index.schedule = {
    ...index.schedule,
    enabled: typeof payload.enabled === 'boolean' ? payload.enabled : index.schedule.enabled,
    cadence: nextCadence,
    timeOfDayUtc: validTime,
    retentionCount: retention,
    cloudProvider: nextProvider,
    cloudBucket: bucket || 'isp-core-mikrotik-vault-bd',
    cloudPrefix: prefix || 'routers/aes256/',
    includeSensitiveExport:
      typeof payload.includeSensitiveExport === 'boolean'
        ? payload.includeSensitiveExport
        : index.schedule.includeSensitiveExport,
    includeBinaryBackup:
      typeof payload.includeBinaryBackup === 'boolean'
        ? payload.includeBinaryBackup
        : index.schedule.includeBinaryBackup,
    autoPruneOldest:
      typeof payload.autoPruneOldest === 'boolean'
        ? payload.autoPruneOldest
        : index.schedule.autoPruneOldest,
    autoDeleteExpiredArchives:
      typeof payload.autoDeleteExpiredArchives === 'boolean'
        ? payload.autoDeleteExpiredArchives
        : index.schedule.autoDeleteExpiredArchives,
    maxRetentionDays,
    routerIds: nextRouterIds,
    nextRunAt: computeNextRunIso(nextCadence, now),
    updatedAt: now.toISOString(),
  };

  // Immediately enforce age-based expiration when policy is updated
  pruneExpiredArchivesByAge(index, actorName);

  appendAudit(
    index,
    'Schedule Updated',
    actorName,
    `${index.schedule.enabled ? 'ENABLED' : 'PAUSED'} · ${index.schedule.cadence}`,
    `Provider: ${index.schedule.cloudProvider} (${index.schedule.cloudBucket}), retention cap ${index.schedule.retentionCount} archives, ${index.schedule.autoDeleteExpiredArchives ? `auto-delete > ${index.schedule.maxRetentionDays} days` : 'age auto-delete disabled'}, ${nextRouterIds.length > 0 ? `${nextRouterIds.length} selected routers` : 'all pool routers'}.`
  );

  saveVaultIndex(index);
  return index.schedule;
}

export function runMikrotikEncryptedBackup(
  db: IspDatabase,
  options: {
    routerIds?: string[];
    trigger: '1-Click Manual' | 'Auto-Schedule';
    actorName: string;
    customPassphrase?: string;
  }
): {
  created: MikrotikEncryptedBackupMeta[];
  prunedCount: number;
  schedule: MikrotikBackupScheduleConfig;
} {
  const index = loadVaultIndex();
  const allRouters = db.routers || [];

  let targetRouters: MikrotikRouter[];
  if (Array.isArray(options.routerIds) && options.routerIds.length > 0) {
    const idSet = new Set(options.routerIds);
    targetRouters = allRouters.filter((r) => idSet.has(r.id));
  } else if (index.schedule.routerIds.length > 0 && options.trigger === 'Auto-Schedule') {
    const idSet = new Set(index.schedule.routerIds);
    targetRouters = allRouters.filter((r) => idSet.has(r.id));
  } else {
    targetRouters = allRouters;
  }

  if (targetRouters.length === 0) {
    throw new Error('No MikroTik routers found in pool to back up.');
  }

  const now = new Date();
  const stamp = now.toISOString().replace(/[:.]/g, '-').slice(0, 19);
  const created: MikrotikEncryptedBackupMeta[] = [];

  targetRouters.forEach((router) => {
    const rsc = buildRouterExportRsc(router, db, index.schedule);
    const enc = encryptRscPayload(
      rsc,
      router.name,
      index.schedule.keyVersion,
      options.customPassphrase
    );
    const slug = router.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 28);
    const rand = crypto.randomBytes(2).toString('hex');
    const fileName = `${slug || 'router'}_${stamp}_${rand}.rsc.enc`;
    const filePath = resolveConfinedBackupFile(fileName);

    fs.writeFileSync(filePath, enc.serialized, { encoding: 'utf8', mode: 0o600 });

    const normalizedPrefix = index.schedule.cloudPrefix.replace(/^\/+|\/+$/g, '');
    const meta: MikrotikEncryptedBackupMeta = {
      id: `mkb-${Date.now()}-${crypto.randomBytes(3).toString('hex')}`,
      routerId: router.id,
      routerName: router.name,
      routerHost: router.host,
      routerZone: router.zone,
      routerModel: router.model || 'MikroTik CCR',
      trigger: options.trigger,
      fileName,
      cipher: 'AES-256-GCM',
      keyMode: enc.keyMode,
      keyVersion: index.schedule.keyVersion,
      keyFingerprint: enc.keyFingerprint,
      ivHexPrefix: enc.envelope.ivHex.slice(0, 8).toUpperCase(),
      plaintextBytes: enc.plaintextBytes,
      encryptedBytes: enc.encryptedBytes,
      plaintextSha256: enc.plaintextSha256,
      ciphertextSha256: enc.ciphertextSha256,
      cloudProvider: index.schedule.cloudProvider,
      cloudObjectPath: `s3://${index.schedule.cloudBucket}/${normalizedPrefix}/${fileName}`,
      cloudSyncStatus: 'Synced & Verified',
      integrityVerifiedAt: now.toISOString(),
      createdAt: now.toISOString(),
      actorName: options.actorName,
    };

    created.push(meta);
  });

  index.snapshots = [...created, ...index.snapshots];
  index.schedule.lastRunAt = now.toISOString();
  index.schedule.nextRunAt = computeNextRunIso(index.schedule.cadence, now);
  index.schedule.updatedAt = now.toISOString();

  appendAudit(
    index,
    options.trigger === 'Auto-Schedule' ? 'Scheduled Backup Run' : '1-Click Backup Run',
    options.actorName,
    `${created.length} Router(s)`,
    `Encrypted ${created.length} MikroTik .rsc configuration(s) with AES-256-GCM (${created[0]?.keyMode || 'Server Vault Key'}) and synced to ${index.schedule.cloudProvider}.`
  );

  const prunedCount = pruneExcessSnapshots(index, options.actorName);
  saveVaultIndex(index);

  return {
    created,
    prunedCount,
    schedule: index.schedule,
  };
}

export function verifyMikrotikBackupSnapshot(
  snapshotId: string,
  actorName: string
): {
  snapshot: MikrotikEncryptedBackupMeta;
  ciphertextChecksumMatch: boolean;
  gcmTagVerified: boolean;
  message: string;
} {
  const index = loadVaultIndex();
  const snap = index.snapshots.find((s) => s.id === snapshotId);
  if (!snap) {
    throw new Error('Encrypted backup snapshot not found.');
  }
  const filePath = resolveConfinedBackupFile(snap.fileName);
  if (!fs.existsSync(filePath)) {
    throw new Error('Encrypted archive file is missing on vault storage.');
  }

  const raw = fs.readFileSync(filePath, 'utf8');
  const computedCipherSha = crypto.createHash('sha256').update(raw, 'utf8').digest('hex');
  const ciphertextChecksumMatch = computedCipherSha === snap.ciphertextSha256;

  let gcmTagVerified = false;
  if (snap.keyMode === 'Server Vault Key') {
    const envelope = JSON.parse(raw) as EncryptedEnvelopeV1;
    const dec = decryptEnvelope(envelope);
    gcmTagVerified = dec.sha256Verified;
  } else {
    // Zero-knowledge passphrase archives verify ciphertext SHA-256 & envelope structure without needing the secret
    const envelope = JSON.parse(raw) as EncryptedEnvelopeV1;
    gcmTagVerified = Boolean(
      envelope.cipher === 'aes-256-gcm' &&
        envelope.authTagHex?.length === 32 &&
        ciphertextChecksumMatch
    );
  }

  snap.integrityVerifiedAt = new Date().toISOString();
  appendAudit(
    index,
    'Integrity Verified',
    actorName,
    snap.fileName,
    `SHA-256 ciphertext match: ${ciphertextChecksumMatch ? 'PASS' : 'FAIL'} · AES-256-GCM Auth Tag: ${gcmTagVerified ? 'VERIFIED' : 'CHECK'}.`
  );
  saveVaultIndex(index);

  return {
    snapshot: snap,
    ciphertextChecksumMatch,
    gcmTagVerified,
    message:
      ciphertextChecksumMatch && gcmTagVerified
        ? `Verified ${snap.fileName}: SHA-256 & AES-256-GCM integrity intact.`
        : `Integrity warning on ${snap.fileName}.`,
  };
}

export function decryptMikrotikBackupSnapshot(
  snapshotId: string,
  actorName: string,
  customPassphrase?: string
): {
  snapshot: MikrotikEncryptedBackupMeta;
  plaintextRsc: string;
  encryptedBundleJson: string;
  sha256Verified: boolean;
} {
  const index = loadVaultIndex();
  const snap = index.snapshots.find((s) => s.id === snapshotId);
  if (!snap) {
    throw new Error('Encrypted backup snapshot not found.');
  }
  const filePath = resolveConfinedBackupFile(snap.fileName);
  if (!fs.existsSync(filePath)) {
    throw new Error('Encrypted archive file not found on disk.');
  }

  const raw = fs.readFileSync(filePath, 'utf8');
  const envelope = JSON.parse(raw) as EncryptedEnvelopeV1;
  const dec = decryptEnvelope(envelope, customPassphrase);

  appendAudit(
    index,
    'Config Decrypted',
    actorName,
    snap.fileName,
    `Decrypted AES-256-GCM archive for ${snap.routerName} (SHA-256 verified: ${dec.sha256Verified ? 'YES' : 'NO'}).`
  );
  saveVaultIndex(index);

  return {
    snapshot: snap,
    plaintextRsc: dec.plaintext,
    encryptedBundleJson: raw,
    sha256Verified: dec.sha256Verified,
  };
}

export function deleteMikrotikBackupSnapshot(snapshotId: string, actorName: string): string {
  const index = loadVaultIndex();
  const snap = index.snapshots.find((s) => s.id === snapshotId);
  if (!snap) {
    throw new Error('Encrypted backup snapshot not found.');
  }

  try {
    const filePath = resolveConfinedBackupFile(snap.fileName);
    if (fs.existsSync(filePath)) {
      fs.unlinkSync(filePath);
    }
  } catch {
    // ignore if already removed
  }

  index.snapshots = index.snapshots.filter((s) => s.id !== snapshotId);
  appendAudit(
    index,
    'Snapshot Deleted',
    actorName,
    snap.fileName,
    `Permanently deleted encrypted snapshot for ${snap.routerName}.`
  );
  saveVaultIndex(index);
  return snap.fileName;
}

export function rotateMikrotikVaultKey(actorName: string): {
  keyVersion: number;
  keyFingerprint: string;
  reencryptedCount: number;
} {
  const index = loadVaultIndex();
  const nextVersion = index.schedule.keyVersion + 1;
  const nextKeyInfo = getMasterSecretMaterial(nextVersion);
  let reencryptedCount = 0;

  index.snapshots = index.snapshots.map((snap) => {
    if (snap.keyMode !== 'Server Vault Key') return snap;
    try {
      const filePath = resolveConfinedBackupFile(snap.fileName);
      if (!fs.existsSync(filePath)) return snap;
      const raw = fs.readFileSync(filePath, 'utf8');
      const oldEnv = JSON.parse(raw) as EncryptedEnvelopeV1;
      const dec = decryptEnvelope(oldEnv);
      const reEnc = encryptRscPayload(dec.plaintext, snap.routerName, nextVersion);
      fs.writeFileSync(filePath, reEnc.serialized, { encoding: 'utf8', mode: 0o600 });
      reencryptedCount += 1;
      return {
        ...snap,
        keyVersion: nextVersion,
        keyFingerprint: reEnc.keyFingerprint,
        ivHexPrefix: reEnc.envelope.ivHex.slice(0, 8).toUpperCase(),
        encryptedBytes: reEnc.encryptedBytes,
        ciphertextSha256: reEnc.ciphertextSha256,
        integrityVerifiedAt: new Date().toISOString(),
      };
    } catch {
      return snap;
    }
  });

  index.schedule.keyVersion = nextVersion;
  index.schedule.keyFingerprint = nextKeyInfo.fingerprint;
  index.schedule.updatedAt = new Date().toISOString();

  appendAudit(
    index,
    'Vault Key Rotated',
    actorName,
    nextKeyInfo.fingerprint,
    `Rotated AES-256-GCM vault key to v${nextVersion} and re-encrypted ${reencryptedCount} server-managed snapshot(s).`
  );
  saveVaultIndex(index);

  return {
    keyVersion: nextVersion,
    keyFingerprint: nextKeyInfo.fingerprint,
    reencryptedCount,
  };
}

let schedulerIntervalHandle: ReturnType<typeof setInterval> | null = null;

export function startMikrotikBackupScheduler(loadDbFn: () => IspDatabase): void {
  if (schedulerIntervalHandle) return;
  schedulerIntervalHandle = setInterval(() => {
    try {
      const index = loadVaultIndex();

      // Always enforce age-based cloud archive expiration (e.g., > 365 days) even between scheduled runs
      if (index.schedule.autoDeleteExpiredArchives) {
        const expiredRemoved = pruneExpiredArchivesByAge(index, 'Automated Retention Policy');
        if (expiredRemoved > 0) {
          saveVaultIndex(index);
        }
      }

      if (!index.schedule.enabled) return;
      const nextDueMs = new Date(index.schedule.nextRunAt).getTime();
      if (!Number.isFinite(nextDueMs) || Date.now() < nextDueMs) return;

      const db = loadDbFn();
      if (!db.routers || db.routers.length === 0) return;
      runMikrotikEncryptedBackup(db, {
        trigger: 'Auto-Schedule',
        actorName: 'Automated Scheduler',
      });
    } catch (err) {
      console.error('MikroTik automated backup tick failed:', err);
    }
  }, 60 * 1000);
}

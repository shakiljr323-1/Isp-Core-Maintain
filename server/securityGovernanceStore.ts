import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { PortalRole, StaffPermission } from './types.ts';

export type RolePanelScope = 'head' | 'iig' | 'mac-reseller' | 'master-owner';

export type MasterOwnerAllowedTab =
  | 'tenants'
  | 'team-access'
  | 'accounts-desk'
  | 'installer-desk'
  | 'helpdesk-desk'
  | 'demo-leads'
  | 'single-resellers'
  | 'sales-hub'
  | 'migration'
  | 'licenses'
  | 'demos'
  | 'analytics'
  | 'whitelabel'
  | 'presentation'
  | 'growth-control'
  | 'iig-control'
  | 'edge-shield'
  | 'security-governance'
  | 'secrets-vault'
  | 'tutorial';

export const RESELLER_PERMISSION_CATALOG: Array<{
  key: string;
  label: string;
  description: string;
}> = [
  { key: 'view_subscribers', label: 'View Zone Subscribers', description: 'Inspect subscriber list, PPPoE status & dBm readings' },
  { key: 'collect_bill', label: 'Collect Subscriber Bills', description: 'Record Cash/bKash/Nagad payments & issue receipts' },
  { key: 'provision_customer', label: 'Provision New Customer', description: 'Activate new FTTx/PPPoE accounts from wholesale wallet' },
  { key: 'reboot_onu', label: 'Optical Diagnostics & Toggle', description: 'Run ONU optical check & suspend/unsuspend lines' },
  { key: 'manage_tickets', label: 'Manage & Escalate Tickets', description: 'Create & escalate LOS fiber tickets to /noc & /engr' },
  { key: 'send_sms', label: 'Send Branded SMS', description: 'Trigger due reminders & announcements with Sender ID' },
];

export const MASTER_OWNER_PERMISSION_CATALOG: Array<{
  key: string;
  label: string;
  tab: MasterOwnerAllowedTab;
  description: string;
}> = [
  { key: 'manage_tenants', label: 'Manage Tenants & Licensing', tab: 'tenants', description: 'Provision white-label ISPs & license tiers' },
  { key: 'manage_billing', label: 'Accounts & SaaS Billing Desk', tab: 'accounts-desk', description: 'Approve orders, verify TrxIDs & issue invoices' },
  { key: 'manage_onboarding', label: 'Installer & Go-Live Desk', tab: 'installer-desk', description: 'Run 6-stage checklists & tenant white-label switch' },
  { key: 'manage_helpdesk', label: 'Vendor B2B Helpdesk', tab: 'helpdesk-desk', description: 'Respond to ISP B2B support tickets & SLA queues' },
  { key: 'manage_sales', label: 'Sales CRM & Demo Leads', tab: 'sales-hub', description: 'Manage enterprise leads, demos & single-reseller store' },
  { key: 'manage_iig', label: 'IIG Showcase & Head Bridge', tab: 'iig-control', description: 'Control IIG visibility, packages & Head Portal bridge' },
  { key: 'manage_security', label: 'WAF, Security & Roles View', tab: 'edge-shield', description: 'Inspect WAF telemetry, Edge Cache & role policies' },
];

export interface CustomPanelRole {
  id: string;
  panelScope: RolePanelScope;
  ownerScopeId: string; // 'global' or specific resellerId
  roleCode: string;
  title: string;
  department: string;
  clearanceLevel: string;
  description: string;
  basePortalRole?: PortalRole; // for 'head'
  allowedTabs?: MasterOwnerAllowedTab[]; // for 'master-owner'
  permissions: string[];
  lockedByMasterOwner: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SecurityGovernancePolicy {
  sessionTtlHours: number;
  enforceStrongPasswords: boolean;
  minPasswordLength: number;
  require2faForAdmins: boolean;
  accountLockoutThreshold: number;
  accountLockoutMinutes: number;
  maintenanceReadOnlyLockdown: boolean;
  cspStrictEnabled: boolean;
  allowPanelCustomRoles: {
    head: boolean;
    iig: boolean;
    macReseller: boolean;
  };
  globalSessionEpoch: number;
  updatedAt: string;
  updatedBy: string;
}

export interface TrackedSessionRecord {
  jti: string;
  actorId: string;
  actorName: string;
  employeeCode: string;
  panelScope: RolePanelScope;
  roleLabel: string;
  ip: string;
  userAgent: string;
  sessionEpoch: number;
  issuedAt: string;
  lastSeenAt: string;
  expiresAt: string;
  revoked: boolean;
  revokedReason?: string;
}

export interface PlatformApiKeyRecord {
  id: string;
  name: string;
  prefix: string;
  keyHash: string;
  scope: 'read-only' | 'noc-automation' | 'billing-webhook' | 'full-admin';
  createdBy: string;
  createdAt: string;
  expiresAt: string;
  lastUsedAt?: string;
  revoked: boolean;
}

export interface AccountLockoutRecord {
  accountKey: string;
  panelScope: RolePanelScope;
  identifier: string;
  failures: number;
  lockedUntil: number;
  lastAttemptIp: string;
  lastAttemptAt: string;
}

interface SecurityGovernanceStore {
  policy: SecurityGovernancePolicy;
  customRoles: CustomPanelRole[];
  sessions: TrackedSessionRecord[];
  revokedJtis: string[];
  apiKeys: PlatformApiKeyRecord[];
  updatedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'security-governance.json');

const DEFAULT_POLICY: SecurityGovernancePolicy = {
  sessionTtlHours: 12,
  enforceStrongPasswords: false,
  minPasswordLength: 4,
  require2faForAdmins: false,
  accountLockoutThreshold: 8,
  accountLockoutMinutes: 15,
  maintenanceReadOnlyLockdown: false,
  cspStrictEnabled: true,
  allowPanelCustomRoles: {
    head: true,
    iig: true,
    macReseller: true,
  },
  globalSessionEpoch: 1,
  updatedAt: new Date().toISOString(),
  updatedBy: 'SYSTEM',
};

function createDefaultStore(): SecurityGovernanceStore {
  const now = new Date().toISOString();
  return {
    policy: { ...DEFAULT_POLICY, updatedAt: now },
    customRoles: [
      {
        id: 'crole-head-bgp-arch',
        panelScope: 'head',
        ownerScopeId: 'global',
        roleCode: 'BGP-ARCH',
        title: 'Senior BGP & Core Routing Architect',
        department: 'National Core / IP Engineering',
        clearanceLevel: 'L3 Core',
        description: 'Manages core BGP peers, optical fiber maps, OLT dBm diagnostics, and PPPoE pools.',
        basePortalRole: 'admin',
        permissions: ['view_olt_dbm', 'reboot_onu', 'edit_splitter_map', 'toggle_pppoe', 'manage_tickets'],
        lockedByMasterOwner: false,
        createdBy: 'Master Owner Governance',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'crole-mac-collector',
        panelScope: 'mac-reseller',
        ownerScopeId: 'global',
        roleCode: 'RES-COLLECTOR',
        title: 'Zone Bill Collector & Support',
        department: 'MAC Reseller Field Desk',
        clearanceLevel: 'L1 Field',
        description: 'Collects monthly cash/bKash bills, views due subscribers, and submits fiber fault tickets.',
        permissions: ['view_subscribers', 'collect_bill', 'manage_tickets'],
        lockedByMasterOwner: false,
        createdBy: 'Master Owner Governance',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'crole-mac-splicer',
        panelScope: 'mac-reseller',
        ownerScopeId: 'global',
        roleCode: 'RES-INSTALLER',
        title: 'ONU Installer & Fiber Splicer',
        department: 'MAC Reseller Field Ops',
        clearanceLevel: 'L2 Tech',
        description: 'Installs drop fiber, checks ONU optical dBm, provisions new homes, and manages tickets.',
        permissions: ['view_subscribers', 'provision_customer', 'reboot_onu', 'manage_tickets'],
        lockedByMasterOwner: false,
        createdBy: 'Master Owner Governance',
        createdAt: now,
        updatedAt: now,
      },
      {
        id: 'crole-mo-sec-auditor',
        panelScope: 'master-owner',
        ownerScopeId: 'global',
        roleCode: 'VEND-SEC',
        title: 'Vendor Compliance & Security Officer',
        department: 'Trust & Enterprise Risk',
        clearanceLevel: 'L3 Governance',
        description: 'Reviews WAF events, tenant licensing analytics, and IIG access audits without secret mutation.',
        allowedTabs: ['tenants', 'analytics', 'iig-control', 'edge-shield', 'security-governance'],
        permissions: ['manage_tenants', 'manage_security', 'manage_iig'],
        lockedByMasterOwner: false,
        createdBy: 'Master Owner Governance',
        createdAt: now,
        updatedAt: now,
      },
    ],
    sessions: [],
    revokedJtis: [],
    apiKeys: [],
    updatedAt: now,
  };
}

let cachedStore: SecurityGovernanceStore | null = null;
const lockoutMap = new Map<string, AccountLockoutRecord>();

function ensureDir() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function loadSecurityGovernanceStore(): SecurityGovernanceStore {
  if (cachedStore) return cachedStore;
  try {
    ensureDir();
    if (fs.existsSync(STORE_FILE)) {
      const raw = fs.readFileSync(STORE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<SecurityGovernanceStore>;
      const defaults = createDefaultStore();
      cachedStore = {
        policy: {
          ...DEFAULT_POLICY,
          ...(parsed.policy || {}),
          allowPanelCustomRoles: {
            ...DEFAULT_POLICY.allowPanelCustomRoles,
            ...(parsed.policy?.allowPanelCustomRoles || {}),
          },
        },
        customRoles: Array.isArray(parsed.customRoles) ? parsed.customRoles : defaults.customRoles,
        sessions: Array.isArray(parsed.sessions) ? parsed.sessions.slice(0, 200) : [],
        revokedJtis: Array.isArray(parsed.revokedJtis) ? parsed.revokedJtis.slice(0, 500) : [],
        apiKeys: Array.isArray(parsed.apiKeys) ? parsed.apiKeys : [],
        updatedAt: parsed.updatedAt || new Date().toISOString(),
      };
      return cachedStore;
    }
  } catch {
    // fallback to defaults
  }
  cachedStore = createDefaultStore();
  saveSecurityGovernanceStore(cachedStore);
  return cachedStore;
}

export function saveSecurityGovernanceStore(store: SecurityGovernanceStore): void {
  store.updatedAt = new Date().toISOString();
  cachedStore = store;
  try {
    ensureDir();
    const tmpFile = `${STORE_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
    fs.renameSync(tmpFile, STORE_FILE);
  } catch {
    // ignore read-only fs errors
  }
}

export function getSecurityPolicy(): SecurityGovernancePolicy {
  return loadSecurityGovernanceStore().policy;
}

export function updateSecurityPolicy(
  patch: Partial<SecurityGovernancePolicy>,
  actorName: string
): SecurityGovernancePolicy {
  const store = loadSecurityGovernanceStore();
  const nextAllow = {
    head: patch.allowPanelCustomRoles?.head ?? store.policy.allowPanelCustomRoles.head,
    iig: patch.allowPanelCustomRoles?.iig ?? store.policy.allowPanelCustomRoles.iig,
    macReseller: patch.allowPanelCustomRoles?.macReseller ?? store.policy.allowPanelCustomRoles.macReseller,
  };
  store.policy = {
    ...store.policy,
    sessionTtlHours: Math.max(1, Math.min(72, Number(patch.sessionTtlHours ?? store.policy.sessionTtlHours) || 12)),
    enforceStrongPasswords:
      typeof patch.enforceStrongPasswords === 'boolean'
        ? patch.enforceStrongPasswords
        : store.policy.enforceStrongPasswords,
    minPasswordLength: Math.max(
      4,
      Math.min(24, Number(patch.minPasswordLength ?? store.policy.minPasswordLength) || 4)
    ),
    require2faForAdmins:
      typeof patch.require2faForAdmins === 'boolean'
        ? patch.require2faForAdmins
        : store.policy.require2faForAdmins,
    accountLockoutThreshold: Math.max(
      3,
      Math.min(20, Number(patch.accountLockoutThreshold ?? store.policy.accountLockoutThreshold) || 8)
    ),
    accountLockoutMinutes: Math.max(
      1,
      Math.min(120, Number(patch.accountLockoutMinutes ?? store.policy.accountLockoutMinutes) || 15)
    ),
    maintenanceReadOnlyLockdown:
      typeof patch.maintenanceReadOnlyLockdown === 'boolean'
        ? patch.maintenanceReadOnlyLockdown
        : store.policy.maintenanceReadOnlyLockdown,
    cspStrictEnabled:
      typeof patch.cspStrictEnabled === 'boolean'
        ? patch.cspStrictEnabled
        : store.policy.cspStrictEnabled,
    allowPanelCustomRoles: nextAllow,
    updatedAt: new Date().toISOString(),
    updatedBy: actorName,
  };
  saveSecurityGovernanceStore(store);
  return store.policy;
}

export function validatePasswordAgainstPolicy(password: string): string | null {
  const policy = getSecurityPolicy();
  const minLen = policy.enforceStrongPasswords ? Math.max(8, policy.minPasswordLength) : policy.minPasswordLength;
  if (!password || password.length < minLen) {
    return `Password must be at least ${minLen} characters (Security Policy).`;
  }
  if (policy.enforceStrongPasswords) {
    if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) {
      return 'Strong Password Policy is enabled: password must contain both letters and numbers.';
    }
  }
  return null;
}

// --- ACTIVE SESSION REGISTRY & INSTANT REVOCATION ---
export function registerIssuedSession(input: {
  jti: string;
  actorId: string;
  actorName: string;
  employeeCode: string;
  panelScope: RolePanelScope;
  roleLabel: string;
  ip: string;
  userAgent: string;
  ttlHours: number;
}): TrackedSessionRecord {
  const store = loadSecurityGovernanceStore();
  const now = Date.now();
  const record: TrackedSessionRecord = {
    jti: input.jti,
    actorId: input.actorId,
    actorName: input.actorName,
    employeeCode: input.employeeCode,
    panelScope: input.panelScope,
    roleLabel: input.roleLabel,
    ip: input.ip,
    userAgent: input.userAgent.slice(0, 120),
    sessionEpoch: store.policy.globalSessionEpoch,
    issuedAt: new Date(now).toISOString(),
    lastSeenAt: new Date(now).toISOString(),
    expiresAt: new Date(now + input.ttlHours * 3600_000).toISOString(),
    revoked: false,
  };
  store.sessions = [
    record,
    ...store.sessions.filter((s) => new Date(s.expiresAt).getTime() > now && !s.revoked).slice(0, 140),
  ];
  saveSecurityGovernanceStore(store);
  return record;
}

export function isSessionTokenRevoked(jti?: string, sessionEpoch?: number, isSuperOwner = false): boolean {
  const store = loadSecurityGovernanceStore();
  if (jti && store.revokedJtis.includes(jti)) {
    return true;
  }
  if (
    !isSuperOwner &&
    typeof sessionEpoch === 'number' &&
    sessionEpoch < store.policy.globalSessionEpoch
  ) {
    return true;
  }
  return false;
}

export function revokeTrackedSession(jti: string, reason = 'Revoked by Master Owner'): boolean {
  const store = loadSecurityGovernanceStore();
  const target = store.sessions.find((s) => s.jti === jti);
  if (!store.revokedJtis.includes(jti)) {
    store.revokedJtis.unshift(jti);
    store.revokedJtis = store.revokedJtis.slice(0, 500);
  }
  if (target) {
    target.revoked = true;
    target.revokedReason = reason;
  }
  saveSecurityGovernanceStore(store);
  return Boolean(target);
}

export function panicRevokeAllNonOwnerSessions(actorName: string): number {
  const store = loadSecurityGovernanceStore();
  store.policy.globalSessionEpoch += 1;
  store.policy.updatedAt = new Date().toISOString();
  store.policy.updatedBy = actorName;
  let count = 0;
  for (const s of store.sessions) {
    if (!(s.panelScope === 'master-owner' && s.roleLabel.toLowerCase().includes('super'))) {
      if (!s.revoked) count += 1;
      s.revoked = true;
      s.revokedReason = 'Global Panic Session Reset';
      if (!store.revokedJtis.includes(s.jti)) {
        store.revokedJtis.unshift(s.jti);
      }
    }
  }
  store.revokedJtis = store.revokedJtis.slice(0, 500);
  saveSecurityGovernanceStore(store);
  return count;
}

// --- ACCOUNT-LEVEL BRUTE-FORCE LOCKOUT ---
export function checkAccountLockout(
  panelScope: RolePanelScope,
  identifier: string
): { locked: boolean; remainingSec: number } {
  const key = `${panelScope}:${identifier.trim().toLowerCase()}`;
  const rec = lockoutMap.get(key);
  if (!rec) return { locked: false, remainingSec: 0 };
  if (rec.lockedUntil > Date.now()) {
    return { locked: true, remainingSec: Math.max(1, Math.ceil((rec.lockedUntil - Date.now()) / 1000)) };
  }
  if (rec.lockedUntil > 0 && rec.lockedUntil <= Date.now()) {
    lockoutMap.delete(key);
  }
  return { locked: false, remainingSec: 0 };
}

export function recordAccountLoginFailure(
  panelScope: RolePanelScope,
  identifier: string,
  ip: string
): { lockedNow: boolean; failures: number; remainingSec: number } {
  const policy = getSecurityPolicy();
  const cleanId = identifier.trim().toLowerCase();
  if (!cleanId) return { lockedNow: false, failures: 0, remainingSec: 0 };
  const key = `${panelScope}:${cleanId}`;
  const prev = lockoutMap.get(key);
  const failures = prev ? prev.failures + 1 : 1;
  const lockedUntil =
    failures >= policy.accountLockoutThreshold
      ? Date.now() + policy.accountLockoutMinutes * 60_000
      : 0;
  lockoutMap.set(key, {
    accountKey: key,
    panelScope,
    identifier: cleanId,
    failures,
    lockedUntil,
    lastAttemptIp: ip,
    lastAttemptAt: new Date().toISOString(),
  });
  return {
    lockedNow: lockedUntil > Date.now(),
    failures,
    remainingSec: lockedUntil > Date.now() ? policy.accountLockoutMinutes * 60 : 0,
  };
}

export function clearAccountLoginFailures(panelScope: RolePanelScope, identifier: string): void {
  const key = `${panelScope}:${identifier.trim().toLowerCase()}`;
  lockoutMap.delete(key);
}

export function listLockedAccounts(): AccountLockoutRecord[] {
  const now = Date.now();
  return Array.from(lockoutMap.values()).filter((r) => r.lockedUntil > now);
}

export function unlockAccountByKey(accountKey: string): boolean {
  return lockoutMap.delete(accountKey.trim().toLowerCase());
}

// --- SCOPED API KEYS ---
export function createScopedApiKey(input: {
  name: string;
  scope: PlatformApiKeyRecord['scope'];
  validDays: number;
  createdBy: string;
}): { record: Omit<PlatformApiKeyRecord, 'keyHash'>; plainKey: string } {
  const store = loadSecurityGovernanceStore();
  const rawToken = `sk_fc_live_${crypto.randomBytes(20).toString('hex')}`;
  const keyHash = crypto.createHash('sha256').update(rawToken).digest('hex');
  const now = Date.now();
  const record: PlatformApiKeyRecord = {
    id: `apikey-${now}-${crypto.randomBytes(2).toString('hex')}`,
    name: input.name.trim().slice(0, 80),
    prefix: `${rawToken.slice(0, 16)}...`,
    keyHash,
    scope: input.scope,
    createdBy: input.createdBy,
    createdAt: new Date(now).toISOString(),
    expiresAt: new Date(now + Math.max(1, Math.min(3650, input.validDays)) * 86400_000).toISOString(),
    revoked: false,
  };
  store.apiKeys.unshift(record);
  store.apiKeys = store.apiKeys.slice(0, 100);
  saveSecurityGovernanceStore(store);
  const { keyHash: _omit, ...pub } = record;
  return { record: pub, plainKey: rawToken };
}

export function revokeScopedApiKey(id: string): boolean {
  const store = loadSecurityGovernanceStore();
  const target = store.apiKeys.find((k) => k.id === id);
  if (!target) return false;
  target.revoked = true;
  saveSecurityGovernanceStore(store);
  return true;
}

export function listCustomRoles(panelScope?: RolePanelScope, ownerScopeId?: string): CustomPanelRole[] {
  const store = loadSecurityGovernanceStore();
  return store.customRoles.filter((r) => {
    if (panelScope && r.panelScope !== panelScope) return false;
    if (ownerScopeId && r.ownerScopeId !== 'global' && r.ownerScopeId !== ownerScopeId) return false;
    return true;
  });
}

export function computeSecurityScore(opts: {
  wafEnabled: boolean;
  botShieldEnabled: boolean;
  injectionGuardEnabled: boolean;
  exploitPathShieldEnabled: boolean;
  master2faEnabled: boolean;
  system2faEnabled: boolean;
}): { score: number; grade: 'A+' | 'A' | 'B' | 'C'; checks: Array<{ label: string; passed: boolean; points: number }> } {
  const policy = getSecurityPolicy();
  const checks = [
    { label: 'Edge Anti-Bot WAF & Injection Guard Active', passed: opts.wafEnabled && opts.injectionGuardEnabled, points: 20 },
    { label: 'Exploit Probe Shield (.env/.git/WP)', passed: opts.exploitPathShieldEnabled && opts.botShieldEnabled, points: 15 },
    { label: 'Master Owner 2FA Enabled', passed: opts.master2faEnabled, points: 15 },
    { label: 'Head Portal 2FA Enabled', passed: opts.system2faEnabled, points: 10 },
    { label: 'Strict CSP & Anti-Clickjacking Headers', passed: policy.cspStrictEnabled, points: 15 },
    { label: 'Strong Password Policy Enforced', passed: policy.enforceStrongPasswords, points: 15 },
    { label: 'Account Brute-Force Lockout Active', passed: policy.accountLockoutThreshold <= 10, points: 10 },
  ];
  const score = checks.reduce((sum, c) => sum + (c.passed ? c.points : 0), 0);
  const grade = score >= 90 ? 'A+' : score >= 75 ? 'A' : score >= 55 ? 'B' : 'C';
  return { score, grade, checks };
}

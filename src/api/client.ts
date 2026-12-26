import type {
  NatDemoPreset,
  NatLogCollectorConfig,
  NatLogEntry,
  NatLogStorageHealth,
  NatTraceCorrelationResult,
} from '../components/log-server/types';
import type {
  BlacklistDuration,
  BlacklistReason,
  DdosShieldConfig,
  FirewallBlacklistEntry,
  FirewallBridgeConfig,
  FirewallDevice,
  FirewallOverviewPayload,
  FirewallThreatEvent,
  SaveFirewallDevicePayload,
} from '../components/firewall/types';
import type {
  DnsProfileTier,
  LibreQosNodeMetric,
  LibreQosOverviewPayload,
  PowerDnsOverviewPayload,
  RpzBlockedDomain,
  RpzCategory,
} from '../components/enterprise-noc/types';
import type {
  ActiveCoaBoost,
  CapacityForecastPayload,
  CoaPresetKey,
  RadiusCoaOverviewPayload,
  ResellerZtpOverviewPayload,
  WalledGardenCoaConfig,
  ZtpPartnerTier,
  ZtpProvisioningRun,
} from '../components/carrier-grade/types';
import {
  AcademyCertificationRecord,
  AcademyChecklistProgress,
  AcademyContentType,
  AcademyGuide,
  AcademyShellType,
  AcademyStaffQuizQuestion,
  AcademyTrackId,
  AlertBotConfig,
  AlertLog,
  AuditLogEntry,
  BackboneRoute,
  BackupSnapshotMeta,
  BillingCycleConfig,
  BillingTransaction,
  BtrcDistrictRow,
  BtrcSubmissionReport,
  BtrcTariffRow,
  ClientReferralRecord,
  CctvCameraDevice,
  ConnectionOrder,
  FeatureFlagsConfig,
  FranchisePartnerAccount,
  HardwareRmaAsset,
  HardwareRmaStatus,
  HardwareRmaType,
  NocHandoverLog,
  NocShiftEntry,
  OltFirmwareRolloutJob,
  OtdrFaultEvent,
  PopExpansionScenario,
  RpkiPrefixRecord,
  SlaCompensationEvent,
  TenantB2bTicket,
  TenantB2bTicketCategory,
  TenantOverageAlertItem,
  TurboBoostRequest,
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
  ChurnRiskRecord,
  HardwareConnectionStatus,
  HardwareIntegrationSettings,
  IigUpstreamLink,
  InterviewAccessCode,
  InterviewAttempt,
  InterviewQuestion,
  InterviewQuestionKind,
  InterviewStageConfig,
  InterviewStageSubmission,
  InventoryItem,
  CandidateInterviewQuestion,
  IpdrNatLog,
  IssuedLicenseKey,
  IspProfile,
  LiveTvCategory,
  LiveTvChannelItem,
  LiveTvServerConfig,
  LoginBanner,
  LookingGlassProbeResult,
  MarketingCheckIn,
  MarketingLead,
  MarketingLeadStatus,
  MarketingSmsCampaign,
  MassOutageAlert,
  MasterOwnerOverview,
  MediaAccessStatus,
  MediaCatalogItem,
  MediaServerConfig,
  MediaSyncSourceType,
  MicroIspPlanTier,
  MikrotikRouter,
  MikrotikThroughputSnapshot,
  MushakInvoice,
  NetflowCategoryStat,
  OltDevice,
  OpticalSplitter,
  PackagePlan,
  PopBulkActionLog,
  PopFinancialSummary,
  PopPowerTelemetry,
  PopStation,
  PortalRole,
  PublicBillLookup,
  PublicNetworkStatusPayload,
  PublicPortalMeta,
  RecruitmentRole,
  ResellerLinemanAccount,
  ResellerTopUpRequest,
  RetentionActionRecord,
  RogueSharingAlert,
  SaasPlan,
  SaasVendorInfo,
  ScheduledMaintenanceWindow,
  SingleResellerOrder,
  SmsLog,
  SpeedCheckResult,
  StaffAccount,
  StaffAttendancePayroll,
  RoleFeatureOverride,
  RoleFeatureOverridesMap,
  StaffPermission,
  StaffTier,
  StockLedgerEntry,
  Subscriber,
  SupportTicket,
  TenantBrandPublic,
  TenantLicenseStatus,
  TenantOrganization,
  TicketTopic,
  TjSpliceConnection,
  TodoTask,
  Tr069RouterState,
  TransmissionCarrier,
  UpstreamBandwidthCost,
  CgnatMappingSession,
  ChannelPartnerRecord,
  DdosAttackIncident,
  IpamSubnetBlock,
  IptvMulticastChannel,
  PopEnergyTelemetry,
  RouterConfigDriftAudit,
  SaasLeadStage,
  SaasProspectLead,
  SaasSubscriptionInvoice,
  TenantAddonModuleKey,
  TenantOnboardingPlan,
  VoipSipTrunk,
  WalledGardenConfig,
  WhatsappReminderLog,
  WholesalePartnerLink,
  WorkspaceData,
  ApprovalChainStepConfig,
  ErpApprovalRequest,
  ErpAttendanceRecord,
  ErpAttendanceRequest,
  ErpAttendanceRequestType,
  ErpAutoSalaryEstimate,
  ErpCashBookEntry,
  ErpDailyWorkLog,
  ErpDepartmentBudget,
  ErpDisbursementChannel,
  ErpEmployeeLedgerEntry,
  ErpEmployeeProfile,
  ErpInstallationTask,
  ErpLeaveRequest,
  ErpMonthlyAttendanceDayRow,
  ErpMonthlyAttendanceSummary,
  ErpVoucherType,
  ErpWebPunchRecord,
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
  OttAddonPlan,
  OttVoucherRecord,
  Phase3RevenueHubState,
  Phase4AbxTelemetryState,
  PortalSecretFieldStatus,
  PortalSecretsStatusSnapshot,
  SslCommerzConfig,
  SslCommerzSession,
  StaffErpWorkspacePayload,
  TenantCoreModuleKey,
  TenantLicensingProfile,
  WhatsappDispatchLog,
  WhatsappQrSession,
} from '../types';
import {
  decodeDemoToken,
  handleStaticDemoRequest,
  isStaticDemoResponseFailure,
} from './staticDemoFallback';

export interface AuthSession {
  token: string;
  role: PortalRole;
  actorId?: string;
  actorName: string;
  userId?: string;
  employeeCode?: string;
  staffTier?: StaffTier;
  customRoleId?: string;
  customRoleTitle?: string;
  marketingLevel?: 'officer' | 'leader';
  permissions?: StaffPermission[];
  redirectPath?: string;
}

export type VendorStaffRole = 'accounts' | 'marketing' | 'installer' | 'helpdesk';
export type VendorTeamRole = 'super-owner' | VendorStaffRole;

export interface MasterOwnerSession {
  token: string;
  role: 'master-owner';
  actorName: string;
  ownerTeamRole?: VendorTeamRole;
  username?: string;
  allowedMasterTabs?: string[];
  customRoleId?: string;
  customRoleTitle?: string;
}

export interface VendorStaffMember {
  id: string;
  username: string;
  fullName: string;
  phone: string;
  email: string;
  teamRole: VendorStaffRole;
  customRoleId?: string;
  customRoleTitle?: string;
  allowedTabs?: string[];
  hasPassword: boolean;
  active: boolean;
  lastLoginAt?: string;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export type RolePanelScope = 'head' | 'iig' | 'mac-reseller' | 'master-owner';

export interface CustomPanelRole {
  id: string;
  panelScope: RolePanelScope;
  ownerScopeId: string;
  roleCode: string;
  title: string;
  department: string;
  clearanceLevel: string;
  description: string;
  basePortalRole?: PortalRole;
  allowedTabs?: string[];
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

export interface MasterSecurityGovernancePayload {
  policy: SecurityGovernancePolicy;
  securityScore: {
    score: number;
    grade: 'A+' | 'A' | 'B' | 'C';
    checks: Array<{ label: string; passed: boolean; points: number }>;
  };
  activeSessions: TrackedSessionRecord[];
  lockedAccounts: AccountLockoutRecord[];
  apiKeys: PlatformApiKeyRecord[];
  customRoles: CustomPanelRole[];
  catalogs: {
    headPermissions: StaffPermission[];
    iigPermissions: Array<{ key: string; label: string; description: string }>;
    resellerPermissions: Array<{ key: string; label: string; description: string }>;
    masterOwnerPermissions: Array<{ key: string; label: string; tab: string; description: string }>;
  };
}

export interface VendorTeamActivityRecord {
  id: string;
  actorName: string;
  teamRole: VendorTeamRole;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

export interface VendorOnboardingChecklist {
  domainSslReady: boolean;
  brandingApplied: boolean;
  mikrotikRadiusLinked: boolean;
  oltSnmpVerified: boolean;
  csvMigrated: boolean;
  adminTrained: boolean;
}

export interface VendorOnboardingJob {
  id: string;
  jobCode: string;
  tenantCompany: string;
  customDomain: string;
  contactName: string;
  contactPhone: string;
  planName: string;
  assignedTo: string;
  status: 'Scheduled' | 'In Progress' | 'Completed';
  checklist: VendorOnboardingChecklist;
  notes: string;
  createdAt: string;
  updatedAt: string;
}

export type VendorHelpdeskCategory =
  | 'RADIUS / MikroTik'
  | 'OLT / Optical'
  | 'Billing / Payment'
  | 'Domain / SSL'
  | 'General Support';

export type VendorHelpdeskPriority = 'Critical' | 'High' | 'Normal';
export type VendorHelpdeskStatus = 'Open' | 'In Progress' | 'Waiting on ISP' | 'Resolved';

export interface VendorHelpdeskReply {
  id: string;
  authorName: string;
  authorRole: VendorTeamRole;
  message: string;
  createdAt: string;
}

export interface VendorHelpdeskTicket {
  id: string;
  ticketNo: string;
  tenantCompany: string;
  contactName: string;
  contactPhone: string;
  category: VendorHelpdeskCategory;
  priority: VendorHelpdeskPriority;
  subject: string;
  status: VendorHelpdeskStatus;
  assignedTo: string;
  slaDueAt: string;
  replies: VendorHelpdeskReply[];
  createdAt: string;
  updatedAt: string;
}

const API_BASE =
  (import.meta as { env?: Record<string, string | undefined> }).env?.VITE_API_BASE_URL?.replace(/\/+$/, '') || '';

async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has('Content-Type') && !(options.body instanceof Blob) && !(options.body instanceof Uint8Array)) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  const url = path.startsWith('http') ? path : `${API_BASE}${path}`;
  const controller = new AbortController();
  let timedOut = false;
  const timeoutId =
    typeof window !== 'undefined'
      ? window.setTimeout(() => {
          timedOut = true;
          controller.abort();
        }, 15000)
      : undefined;

  const callerSignal = options.signal;
  const forwardAbort = () => controller.abort();
  if (callerSignal) {
    if (callerSignal.aborted) {
      controller.abort();
    } else {
      callerSignal.addEventListener('abort', forwardAbort, { once: true });
    }
  }

  const isDemoApiPath =
    !path.startsWith('http') && path.startsWith('/api/');

  // If the user is already authenticated inside a local static demo session,
  // fulfill subsequent /api/* calls straight from localStorage without 401/405 noise.
  if (isDemoApiPath && token && decodeDemoToken(token)) {
    return handleStaticDemoRequest<T>(path, options, token);
  }

  let res: Response;
  try {
    res = await fetch(url, { ...options, headers, signal: controller.signal });
  } catch (err) {
    if (timedOut) {
      if (isDemoApiPath) {
        return handleStaticDemoRequest<T>(path, options, token);
      }
      throw new Error(`Request timeout (${path})`);
    }
    if (callerSignal?.aborted) {
      throw err;
    }
    if (isDemoApiPath) {
      return handleStaticDemoRequest<T>(path, options, token);
    }
    throw err;
  } finally {
    if (timeoutId !== undefined && typeof window !== 'undefined') {
      window.clearTimeout(timeoutId);
    }
    if (callerSignal) {
      callerSignal.removeEventListener('abort', forwardAbort);
    }
  }
  const text = await res.text();

  // Cloudflare static hosting (workers.dev / pages.dev) without a backend returns
  // 404 / 405 or SPA index.html (text/html) for /api/* calls — switch transparently to Demo Mode.
  if (isDemoApiPath && isStaticDemoResponseFailure(res, text)) {
    return handleStaticDemoRequest<T>(path, options, token);
  }

  let parsed: unknown = {};
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
      if (isDemoApiPath) {
        return handleStaticDemoRequest<T>(path, options, token);
      }
      parsed = { error: text };
    }
  }
  if (!res.ok) {
    const errMsg =
      typeof parsed === 'object' && parsed !== null && 'error' in parsed
        ? String((parsed as { error: unknown }).error)
        : `Request failed (${res.status})`;
    const err = new Error(errMsg) as Error & { requires2fa?: boolean };
    if (typeof parsed === 'object' && parsed !== null && 'requires2fa' in parsed) {
      err.requires2fa = Boolean((parsed as { requires2fa?: boolean }).requires2fa);
    }
    throw err;
  }
  return parsed as T;
}

const CLIENT_INSTANT_CACHE_PREFIX = 'fc_edge_cache_v1:';
const instantMemoryCache = new Map<string, { data: unknown; storedAt: number }>();
const inflightRevalidations = new Map<string, Promise<unknown>>();

export function invalidateInstantPublicCache(prefix?: string): void {
  for (const key of instantMemoryCache.keys()) {
    if (!prefix || key.startsWith(prefix)) {
      instantMemoryCache.delete(key);
    }
  }
  if (typeof window !== 'undefined') {
    try {
      const toRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(CLIENT_INSTANT_CACHE_PREFIX)) {
          const rawPath = k.slice(CLIENT_INSTANT_CACHE_PREFIX.length);
          if (!prefix || rawPath.startsWith(prefix)) {
            toRemove.push(k);
          }
        }
      }
      toRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore storage quota errors
    }
  }
}

function writeInstantLocalCache(path: string, stamp: { data: unknown; storedAt: number }): void {
  if (typeof window === 'undefined') return;
  const fullKey = `${CLIENT_INSTANT_CACHE_PREFIX}${path}`;
  const serialized = JSON.stringify(stamp);
  try {
    window.localStorage.setItem(fullKey, serialized);
  } catch {
    try {
      const cacheKeys: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(CLIENT_INSTANT_CACHE_PREFIX)) {
          cacheKeys.push(k);
        }
      }
      cacheKeys.forEach((k) => window.localStorage.removeItem(k));
      window.localStorage.setItem(fullKey, serialized);
    } catch {
      // Ignore unrecoverable storage restrictions
    }
  }
}

async function instantPublicFetch<T>(path: string, ttlMs = 45000): Promise<T> {
  const now = Date.now();
  const hasDemoQuery =
    typeof window !== 'undefined' && Boolean(new URLSearchParams(window.location.search).get('demo'));

  if (!hasDemoQuery) {
    let cached = instantMemoryCache.get(path);
    if (!cached && typeof window !== 'undefined') {
      try {
        const raw = window.localStorage.getItem(`${CLIENT_INSTANT_CACHE_PREFIX}${path}`);
        if (raw) {
          const parsed = JSON.parse(raw) as { data?: unknown; storedAt?: number };
          if (parsed && parsed.data !== undefined && typeof parsed.storedAt === 'number') {
            cached = { data: parsed.data, storedAt: parsed.storedAt };
            instantMemoryCache.set(path, cached);
          }
        }
      } catch {
        // Ignore corrupt localStorage snapshot
      }
    }

    if (cached) {
      const isBadErrorPayload =
        typeof cached.data === 'object' &&
        cached.data !== null &&
        'error' in (cached.data as Record<string, unknown>);
      const age = now - cached.storedAt;
      if (!isBadErrorPayload && age >= ttlMs && age < 15 * 60_000 && !inflightRevalidations.has(path)) {
        const refreshPromise = apiFetch<T>(path)
          .then((fresh) => {
            const stamp = { data: fresh, storedAt: Date.now() };
            instantMemoryCache.set(path, stamp);
            writeInstantLocalCache(path, stamp);
            return fresh;
          })
          .catch(() => cached?.data as T)
          .finally(() => {
            inflightRevalidations.delete(path);
          });
        inflightRevalidations.set(path, refreshPromise);
      }
      if (!isBadErrorPayload && age < 15 * 60_000) {
        return cached.data as T;
      }
    }
  }

  const fresh = await apiFetch<T>(path);
  if (!hasDemoQuery) {
    const stamp = { data: fresh, storedAt: Date.now() };
    instantMemoryCache.set(path, stamp);
    writeInstantLocalCache(path, stamp);
  }
  return fresh;
}

export const ispApi = {
  getAuthStatus: () =>
    apiFetch<{ needsMasterSetup: boolean; envConfigured: boolean; hasStaffAccounts: boolean }>(
      '/api/auth/status'
    ),

  setupMaster: (passcode: string) =>
    apiFetch<AuthSession>('/api/auth/setup-master', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  login: (portal: PortalRole, identifier: string, secret: string, totpCode?: string) =>
    apiFetch<AuthSession>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ portal, identifier, secret, totpCode }),
    }),

  staffLogin: (userId: string, password: string, totpCode?: string) =>
    apiFetch<AuthSession>('/api/auth/staff-login', {
      method: 'POST',
      body: JSON.stringify({ userId, password, totpCode }),
    }),

  switchPortal: (token: string, portal: PortalRole, userId?: string) =>
    apiFetch<AuthSession>(
      '/api/auth/switch-portal',
      {
        method: 'POST',
        body: JSON.stringify({ portal, userId }),
      },
      token
    ),

  changePassword: (token: string, currentPassword: string, newPassword: string) =>
    apiFetch<{ updated: boolean; message: string }>(
      '/api/auth/change-password',
      { method: 'POST', body: JSON.stringify({ currentPassword, newPassword }) },
      token
    ),

  setup2fa: (token: string) =>
    apiFetch<{ enabled: boolean; secret: string; otpauthUri: string; issuer: string; updatedAt?: string }>(
      '/api/auth/2fa/setup',
      {},
      token
    ),

  verify2fa: (token: string, payload: { action: 'enable' | 'disable' | 'rotate'; code?: string }) =>
    apiFetch<{ enabled: boolean; secret?: string; otpauthUri?: string; message: string }>(
      '/api/auth/2fa/verify',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  lookupBillByUserId: (userId: string) =>
    apiFetch<PublicBillLookup>(`/api/public/bill-lookup?userId=${encodeURIComponent(userId)}`),

  payBillOnline: (payload: {
    userId: string;
    gateway: 'bKash' | 'Nagad' | 'Rocket';
    mobileNumber: string;
    amount: number;
    webhook?: boolean;
  }) =>
    apiFetch<{
      transaction: BillingTransaction;
      subscriber: {
        userId: string;
        dueAmount: number;
        walletBalance: number;
        nextBillingDate: string;
        status: string;
      };
    }>('/api/public/pay-bill', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getNocPreview: () => apiFetch<WorkspaceData>('/api/public/noc-preview'),

  getWorkspace: (token: string) => apiFetch<WorkspaceData>('/api/workspace', {}, token),

  addRouter: (
    token: string,
    payload: {
      name: string;
      connectionMode?: 'direct' | 'wireguard';
      host?: string;
      apiPort: number;
      restPort?: number;
      useSsl?: boolean;
      username: string;
      password?: string;
      zone: string;
      popId?: string;
      model?: string;
      routerRole?: MikrotikRouter['routerRole'];
      wireguardListenPort?: number;
      wireguardVpsEndpoint?: string;
    }
  ) =>
    apiFetch<{
      router: MikrotikRouter;
      sync: {
        reachable: boolean;
        mode: string;
        message: string;
        rosVersion?: string;
        cpuLoad?: number;
        activeSessions?: number;
        pppoeProfiles?: string[];
      };
      wireguardScript?: string;
    }>('/api/routers', { method: 'POST', body: JSON.stringify(payload) }, token),

  updateRouter: (
    token: string,
    id: string,
    payload: {
      name?: string;
      connectionMode?: 'direct' | 'wireguard';
      host?: string;
      apiPort?: number;
      restPort?: number;
      useSsl?: boolean;
      username?: string;
      password?: string;
      zone?: string;
      popId?: string;
      model?: string;
      routerRole?: MikrotikRouter['routerRole'];
      wireguardListenPort?: number;
      wireguardVpsEndpoint?: string;
    }
  ) =>
    apiFetch<{
      router: MikrotikRouter;
      wireguardScript?: string;
    }>(`/api/routers/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, token),

  deleteRouter: (token: string, id: string) =>
    apiFetch<{
      deletedId: string;
      reassignedSubscribers: number;
      reassignedOlts: number;
      fallbackRouterId?: string;
    }>(`/api/routers/${id}`, { method: 'DELETE' }, token),

  getRouterWireguardScript: (token: string, id: string) =>
    apiFetch<{
      routerId: string;
      routerName: string;
      tunnelIp: string;
      vpsEndpoint: string;
      vpsPublicKey: string;
      routerPublicKey: string;
      listenPort: number;
      script: string;
    }>(`/api/routers/${id}/wireguard-script`, {}, token),

  testRouter: (token: string, id: string) =>
    apiFetch<{
      router: MikrotikRouter;
      sync: {
        reachable: boolean;
        mode: string;
        message: string;
        rosVersion?: string;
        cpuLoad?: number;
        activeSessions?: number;
        pppoeProfiles?: string[];
      };
      pppoeProfiles: string[];
    }>(`/api/routers/${id}/test`, { method: 'POST' }, token),

  addOlt: (
    token: string,
    payload: {
      name: string;
      vendor: OltDevice['vendor'];
      model: string;
      ponType: 'GPON' | 'EPON';
      ipAddress: string;
      totalPonPorts: number;
      uplinkRouterId: string;
      txPowerDbm: number;
      location: string;
    }
  ) => apiFetch<OltDevice>('/api/olts', { method: 'POST', body: JSON.stringify(payload) }, token),

  pollOlt: (token: string, id: string) =>
    apiFetch<{ olt: OltDevice; updatedCount: number; subscribers: Subscriber[] }>(
      `/api/olts/${id}/poll`,
      { method: 'POST' },
      token
    ),

  addSplitter: (
    token: string,
    payload: {
      code: string;
      name: string;
      oltId: string;
      ponPort: string;
      ratio: OpticalSplitter['ratio'];
      trunkDistanceKm: number;
      locationAddress: string;
      poleNumber: string;
      latitude: number;
      longitude: number;
      notes: string;
    }
  ) =>
    apiFetch<OpticalSplitter>('/api/splitters', { method: 'POST', body: JSON.stringify(payload) }, token),

  updateSplitter: (
    token: string,
    id: string,
    payload: Partial<{
      code: string;
      name: string;
      oltId: string;
      ponPort: string;
      ratio: OpticalSplitter['ratio'];
      trunkDistanceKm: number;
      locationAddress: string;
      poleNumber: string;
      latitude: number;
      longitude: number;
      notes: string;
    }>
  ) =>
    apiFetch<OpticalSplitter>(`/api/splitters/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, token),

  createSubscriber: (token: string, payload: Record<string, unknown>) =>
    apiFetch<{ subscriber: Subscriber; syncMessage: string }>(
      '/api/subscribers',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateSubscriber: (token: string, id: string, payload: Record<string, unknown>) =>
    apiFetch<Subscriber>(`/api/subscribers/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, token),

  toggleSubscriberStatus: (token: string, id: string) =>
    apiFetch<{ subscriber: Subscriber; syncMessage: string }>(
      `/api/subscribers/${id}/toggle-status`,
      { method: 'POST' },
      token
    ),

  pollSubscriberLaser: (token: string, id: string) =>
    apiFetch<Subscriber>(`/api/subscribers/${id}/poll-laser`, { method: 'POST' }, token),

  rebootOnu: (token: string, id: string) =>
    apiFetch<{ subscriber: Subscriber; message: string }>(
      `/api/subscribers/${id}/reboot-onu`,
      { method: 'POST' },
      token
    ),

  deleteSubscriber: (token: string, id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/subscribers/${id}`, { method: 'DELETE' }, token),

  adjustBill: (
    token: string,
    payload: {
      userId: string;
      direction: 'credit' | 'debit' | 'override';
      amount: number;
      nextBillingDate?: string;
      reason: string;
    }
  ) =>
    apiFetch<{ subscriber: Subscriber; transaction: BillingTransaction }>(
      '/api/billing/adjust',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  transferBalance: (
    token: string,
    payload: {
      fromType: 'system' | 'staff';
      fromId: string;
      toType: 'system' | 'staff' | 'subscriber';
      toId: string;
      amount: number;
      reason: string;
    }
  ) =>
    apiFetch<{
      transaction: BillingTransaction;
      systemWalletBalance: number;
      staff: StaffAccount[];
    }>('/api/billing/transfer', { method: 'POST', body: JSON.stringify(payload) }, token),

  createStaff: (
    token: string,
    payload: {
      username: string;
      employeeCode?: string;
      fullName: string;
      role?: PortalRole;
      staffTier?: StaffTier;
      customRoleId?: string;
      customRoleTitle?: string;
      marketingLevel?: 'officer' | 'leader';
      subscriberUserId?: string;
      permissions?: StaffPermission[];
      password: string;
      zone: string;
      phone: string;
      walletBalance?: number;
      commissionPct?: number;
      popId?: string;
      cityPop?: string;
      nttnLinkId?: string;
      nttnCarrier?: TransmissionCarrier;
      vlanId?: number;
      vlanStatus?: 'Active' | 'Suspended';
      bandwidthPoolMbps?: number;
      assignedRouterId?: string;
      assignedOltId?: string;
      assignedOltPorts?: string[];
      assignedSplitterIds?: string[];
      wholesaleRates?: Record<string, number>;
      overdraftLimitBdt?: number;
      smsSellingPriceBdt?: number;
      resellerBrandName?: string;
      smsSenderId?: string;
    }
  ) => apiFetch<StaffAccount>('/api/staff', { method: 'POST', body: JSON.stringify(payload) }, token),

  updateStaff: (
    token: string,
    id: string,
    payload: {
      fullName?: string;
      employeeCode?: string;
      role?: PortalRole;
      staffTier?: StaffTier;
      customRoleId?: string;
      customRoleTitle?: string;
      marketingLevel?: 'officer' | 'leader';
      subscriberUserId?: string;
      permissions?: StaffPermission[];
      zone?: string;
      phone?: string;
      walletBalance?: number;
      commissionPct?: number;
      popId?: string;
      cityPop?: string;
      nttnLinkId?: string;
      nttnCarrier?: TransmissionCarrier;
      vlanId?: number;
      vlanStatus?: 'Active' | 'Suspended';
      bandwidthPoolMbps?: number;
      currentUsageMbps?: number;
      assignedRouterId?: string;
      assignedOltId?: string;
      assignedOltPorts?: string[];
      assignedSplitterIds?: string[];
      wholesaleRates?: Record<string, number>;
      overdraftLimitBdt?: number;
      smsSellingPriceBdt?: number;
      resellerBrandName?: string;
      smsSenderId?: string;
    }
  ) => apiFetch<StaffAccount>(`/api/staff/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, token),

  getAuditLogs: (
    token: string,
    params?: { category?: string; actorCode?: string; q?: string; limit?: number }
  ) => {
    const qs = new URLSearchParams();
    if (params?.category) qs.set('category', params.category);
    if (params?.actorCode) qs.set('actorCode', params.actorCode);
    if (params?.q) qs.set('q', params.q);
    if (params?.limit) qs.set('limit', String(params.limit));
    const query = qs.toString();
    return apiFetch<{ logs: AuditLogEntry[]; total: number }>(
      query ? `/api/audit-logs?${query}` : '/api/audit-logs',
      {},
      token
    );
  },

  toggleStaffActive: (token: string, id: string) =>
    apiFetch<StaffAccount>(`/api/staff/${id}/toggle`, { method: 'POST' }, token),

  updateStaffPasscode: (token: string, id: string, password: string) =>
    apiFetch<{ updated: boolean }>(
      `/api/staff/${id}/passcode`,
      { method: 'POST', body: JSON.stringify({ password }) },
      token
    ),

  recordSpeedTest: (
    token: string,
    payload: {
      userId: string;
      downloadMbps: number;
      uploadMbps: number;
      pingMs: number;
      jitterMs: number;
      packetLossPct: number;
      planMbps: number;
    }
  ) =>
    apiFetch<SpeedCheckResult>('/api/speedtest/record', { method: 'POST', body: JSON.stringify(payload) }, token),

  getPortalMeta: (checkPath?: string) => {
    const targetPath = checkPath
      ? `/api/public/portal-meta?checkPath=${encodeURIComponent(checkPath)}`
      : '/api/public/portal-meta';
    return instantPublicFetch<PublicPortalMeta>(targetPath, 45000);
  },

  submitNewConnection: (payload: {
    fullName: string;
    phone: string;
    address: string;
    packageId: string;
    connectionType: ConnectionType;
  }) =>
    apiFetch<ConnectionRequest>('/api/public/new-connection', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  checkAlobdPortal: (token: string) =>
    apiFetch<{ ispProfile: IspProfile; message: string }>(
      '/api/integrations/alobd/check',
      { method: 'POST' },
      token
    ),

  updateIspProfile: (token: string, payload: Partial<IspProfile>) =>
    apiFetch<IspProfile>(
      '/api/integrations/profile',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  createPackage: (
    token: string,
    payload: {
      name: string;
      speedMbps: number;
      monthlyFee: number;
      connectionType: ConnectionType;
      contentionRatio: string;
    }
  ) => apiFetch<PackagePlan>('/api/packages', { method: 'POST', body: JSON.stringify(payload) }, token),

  updatePackage: (token: string, id: string, payload: Partial<PackagePlan>) =>
    apiFetch<PackagePlan>(`/api/packages/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, token),

  updateLoginBanner: (token: string, payload: Partial<LoginBanner>) =>
    apiFetch<LoginBanner>('/api/ops/login-banner', { method: 'PUT', body: JSON.stringify(payload) }, token),

  createPop: (
    token: string,
    payload: {
      code: string;
      name: string;
      zone: string;
      address: string;
      upsBackupHours: number;
      routerId: string;
      oltCount: number;
      status: PopStation['status'];
      latitude?: number;
      longitude?: number;
    }
  ) => apiFetch<PopStation>('/api/ops/pops', { method: 'POST', body: JSON.stringify(payload) }, token),

  updatePop: (token: string, id: string, payload: Partial<PopStation>) =>
    apiFetch<PopStation>(`/api/ops/pops/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, token),

  mergePop: (token: string, sourcePopId: string, targetPopId: string) =>
    apiFetch<{ target: PopStation; movedRouters: number; movedOlts: number; message: string }>(
      '/api/ops/pops/merge',
      { method: 'POST', body: JSON.stringify({ sourcePopId, targetPopId }) },
      token
    ),

  updateBillingCycle: (token: string, payload: Partial<BillingCycleConfig>) =>
    apiFetch<BillingCycleConfig>('/api/ops/billing-cycle', { method: 'PUT', body: JSON.stringify(payload) }, token),

  runBillingCycle: (token: string) =>
    apiFetch<{ config: BillingCycleConfig; suspendedCount: number; message: string }>(
      '/api/ops/billing-cycle/run',
      { method: 'POST' },
      token
    ),

  sendSms: (token: string, payload: { userId: string; message: string; channel?: 'SMS' | 'WhatsApp' }) =>
    apiFetch<{
      count: number;
      logs: SmsLog[];
      senderId?: string;
      totalCostBdt?: number;
      walletBalance?: number;
    }>('/api/sms/send', { method: 'POST', body: JSON.stringify(payload) }, token),

  createTodo: (
    token: string,
    payload: { title: string; type: TodoTask['type']; targetUserId?: string; targetSpeedMbps?: number; dueAt?: string; assignedTo?: string }
  ) => apiFetch<TodoTask>('/api/todos', { method: 'POST', body: JSON.stringify(payload) }, token),

  toggleTodo: (token: string, id: string) =>
    apiFetch<TodoTask>(`/api/todos/${id}`, { method: 'PUT', body: JSON.stringify({}) }, token),

  createTicketTopic: (
    token: string,
    payload: { name: string; slaHours: number; defaultAssigneeRole: 'engineer' | 'admin' }
  ) => apiFetch<TicketTopic>('/api/ticket-topics', { method: 'POST', body: JSON.stringify(payload) }, token),

  resellerCollectPayment: (
    token: string,
    payload: { userId: string; amount: number; gateway?: 'Cash' | 'bKash' | 'Nagad' }
  ) =>
    apiFetch<{
      transaction: BillingTransaction;
      subscriber: Subscriber;
      commissionEarned: number;
      resellerWalletBalance?: number;
    }>('/api/reseller/collect-payment', { method: 'POST', body: JSON.stringify(payload) }, token),

  resellerInstantRecharge: (
    token: string,
    payload: { amount: number; gateway: 'bKash' | 'Nagad' | 'Rocket' | 'Wallet'; mobileNumber?: string }
  ) =>
    apiFetch<{
      walletBalance: number;
      overdraftLimitBdt: number;
      overdraftRemaining: number;
      transaction: BillingTransaction;
      topUpRequest: ResellerTopUpRequest;
      message: string;
    }>('/api/reseller/instant-recharge', { method: 'POST', body: JSON.stringify(payload) }, token),

  resellerProvisionSubscriber: (
    token: string,
    payload: {
      fullName: string;
      phone: string;
      address?: string;
      nidNumber?: string;
      connectionType: 'PPPoE' | 'Static';
      packageId: string;
      pppoeUsername?: string;
      staticIp?: string;
      splitterId: string;
      splitterPort?: number;
      onuMac?: string;
      onuModel?: string;
    }
  ) =>
    apiFetch<{
      subscriber: Subscriber;
      walletBalance: number;
      overdraftLimitBdt: number;
      overdraftRemaining: number;
      totalProfitEarnedBdt: number;
      wholesaleDeducted: number;
      profitEarned: number;
      syncMessage: string;
    }>('/api/reseller/provision-subscriber', { method: 'POST', body: JSON.stringify(payload) }, token),

  resellerBulkRenew: (token: string, payload: { subscriberIds: string[] }) =>
    apiFetch<{
      renewedCount: number;
      totalWholesaleDeducted: number;
      totalProfitEarned: number;
      walletBalance: number;
      overdraftLimitBdt: number;
      overdraftRemaining: number;
      subscribers: Subscriber[];
      message: string;
    }>('/api/reseller/bulk-renew', { method: 'POST', body: JSON.stringify(payload) }, token),

  getHeadCustomRoles: (token: string) =>
    apiFetch<{ roles: CustomPanelRole[]; allowCreation: boolean }>('/api/rbac/custom-roles', {}, token),

  createHeadCustomRole: (
    token: string,
    payload: {
      title: string;
      roleCode: string;
      department?: string;
      description?: string;
      basePortalRole: PortalRole;
      permissions: StaffPermission[];
    }
  ) =>
    apiFetch<{ role: CustomPanelRole; roles: CustomPanelRole[]; message: string }>(
      '/api/rbac/custom-roles',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  deleteHeadCustomRole: (token: string, id: string) =>
    apiFetch<{ deleted: boolean; roles: CustomPanelRole[]; message: string }>(
      `/api/rbac/custom-roles/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  getRoleFeatures: (token: string) =>
    apiFetch<{
      roleFeatureOverrides: RoleFeatureOverridesMap;
      allPermissions: StaffPermission[];
    }>('/api/rbac/role-features', {}, token),

  saveRoleFeatures: (
    token: string,
    role: PortalRole,
    payload: {
      addedNavKeys: string[];
      removedNavKeys: string[];
      addedPermissions: StaffPermission[];
    }
  ) =>
    apiFetch<{
      role: PortalRole;
      override: RoleFeatureOverride;
      roleFeatureOverrides: RoleFeatureOverridesMap;
      message: string;
    }>(
      `/api/rbac/role-features/${encodeURIComponent(role)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  resetRoleFeatures: (token: string, role: PortalRole) =>
    apiFetch<{
      role: PortalRole;
      reset: boolean;
      roleFeatureOverrides: RoleFeatureOverridesMap;
      message: string;
    }>(
      `/api/rbac/role-features/${encodeURIComponent(role)}`,
      { method: 'DELETE' },
      token
    ),

  getResellerCustomRoles: (token: string) =>
    apiFetch<{
      roles: CustomPanelRole[];
      permissionCatalog: Array<{ key: string; label: string; description: string }>;
      allowCreation: boolean;
    }>('/api/reseller/custom-roles', {}, token),

  createResellerCustomRole: (
    token: string,
    payload: { title: string; roleCode?: string; description?: string; permissions: string[] }
  ) =>
    apiFetch<{ role: CustomPanelRole; roles: CustomPanelRole[]; message: string }>(
      '/api/reseller/custom-roles',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  deleteResellerCustomRole: (token: string, id: string) =>
    apiFetch<{ deleted: boolean; roles: CustomPanelRole[]; message: string }>(
      `/api/reseller/custom-roles/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  resellerCreateLineman: (
    token: string,
    payload: {
      fullName: string;
      username: string;
      phone: string;
      area: string;
      password: string;
      customRoleId?: string;
      customRoleTitle?: string;
      permissions?: string[];
    }
  ) => apiFetch<ResellerLinemanAccount>('/api/reseller/linemen', { method: 'POST', body: JSON.stringify(payload) }, token),

  resellerUpdateLinemanRole: (
    token: string,
    id: string,
    payload: { customRoleId?: string; customRoleTitle?: string; permissions?: string[] }
  ) =>
    apiFetch<ResellerLinemanAccount>(
      `/api/reseller/linemen/${encodeURIComponent(id)}/role`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  resellerToggleLineman: (token: string, id: string) =>
    apiFetch<ResellerLinemanAccount>(`/api/reseller/linemen/${id}/toggle`, { method: 'PATCH' }, token),

  resellerDeleteLineman: (token: string, id: string) =>
    apiFetch<{ deleted: boolean; id: string }>(`/api/reseller/linemen/${id}`, { method: 'DELETE' }, token),

  resellerEscalateTicket: (
    token: string,
    payload: {
      userId: string;
      category: SupportTicket['category'];
      priority?: SupportTicket['priority'];
      targetTeam: 'noc' | 'engineer' | 'both';
      message: string;
    }
  ) =>
    apiFetch<{ ticket: SupportTicket; message: string }>(
      '/api/reseller/escalate-ticket',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  createTicket: (
    token: string,
    payload: {
      userId?: string;
      category: SupportTicket['category'];
      message: string;
      assignedTo?: string;
      priority?: SupportTicket['priority'];
    }
  ) => apiFetch<SupportTicket>('/api/tickets', { method: 'POST', body: JSON.stringify(payload) }, token),

  updateTicketStatus: (
    token: string,
    id: string,
    status: SupportTicket['status'],
    materialsUsed?: Array<{ itemId: string; qty: number }>
  ) =>
    apiFetch<SupportTicket>(
      `/api/tickets/${id}`,
      { method: 'PUT', body: JSON.stringify({ status, materialsUsed }) },
      token
    ),

  markConnectionProvisioned: (token: string, id: string) =>
    apiFetch<ConnectionRequest>(`/api/connection-requests/${id}/provision`, { method: 'POST' }, token),

  getAdminSettings: (token: string) =>
    apiFetch<{ settings: HardwareIntegrationSettings; webhookPath: string }>(
      '/api/admin/settings',
      {},
      token
    ),

  saveAdminSettings: (token: string, payload: HardwareIntegrationSettings) =>
    apiFetch<{ settings: HardwareIntegrationSettings; message: string }>(
      '/api/admin/settings',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  testHardwareConnection: (
    token: string,
    target: 'mikrotik' | 'olt' | 'freeradius',
    config?: Record<string, unknown>
  ) =>
    apiFetch<{
      ok: boolean;
      status: HardwareConnectionStatus;
      latencyMs: number;
      message: string;
      settings: HardwareIntegrationSettings;
    }>(
      '/api/admin/test-connection',
      { method: 'POST', body: JSON.stringify({ target, config }) },
      token
    ),

  sendPaymentWebhook: (
    payload: {
      userId?: string;
      mobileNumber?: string;
      gateway: 'bKash' | 'Nagad' | 'Rocket';
      amount: number;
      secret?: string;
    }
  ) =>
    apiFetch<{ received: boolean; transaction: BillingTransaction; subscriber: Subscriber }>(
      '/api/webhook/payment',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  parseSmsWebhook: (payload: { rawSms: string; secret?: string }) =>
    apiFetch<{
      received: boolean;
      parsed: { gateway: string; amount: number; trxId: string; userId: string; mobileNumber: string };
      transaction: BillingTransaction;
      subscriber: Subscriber;
    }>('/api/webhook/sms-parse', { method: 'POST', body: JSON.stringify(payload) }),

  bulkAction: (
    token: string,
    payload: { action: 'sms' | 'whatsapp' | 'suspend' | 'activate' | 'invoice'; subscriberIds: string[]; message?: string }
  ) =>
    apiFetch<{ action: string; affected: number; message: string }>(
      '/api/bulk/action',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  scanUnconfiguredOnus: (token: string) =>
    apiFetch<{ discovered: DiscoveredOnu; list: DiscoveredOnu[] }>(
      '/api/olts/scan-unconfigured',
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  provisionDiscoveredOnu: (
    token: string,
    discoveredId: string,
    payload: {
      fullName?: string;
      phone?: string;
      address?: string;
      packageId?: string;
      splitterId?: string;
      vlanId?: number;
      dropMeters?: number;
    }
  ) =>
    apiFetch<{ subscriber: Subscriber; message: string }>(
      `/api/olts/discovered/${discoveredId}/provision`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  getAlertBot: (token: string) =>
    apiFetch<{ config: AlertBotConfig; logs: AlertLog[] }>('/api/ops/alert-bot', {}, token),

  updateAlertBot: (
    token: string,
    payload: Partial<AlertBotConfig> & { telegramBotToken?: string }
  ) =>
    apiFetch<{ config: AlertBotConfig; logs: AlertLog[] }>(
      '/api/ops/alert-bot',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  sendTestAlertBot: (token: string) =>
    apiFetch<{ log: AlertLog; logs: AlertLog[] }>(
      '/api/ops/alert-bot/test',
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  createResellerTopUpRequest: (
    token: string,
    payload: { amount: number; gateway: 'bKash' | 'Nagad' | 'Bank Transfer'; trxId: string; note?: string; resellerId?: string }
  ) =>
    apiFetch<ResellerTopUpRequest>(
      '/api/reseller/topup-request',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  decideResellerTopUp: (token: string, id: string, decision: 'verify' | 'approve' | 'reject') =>
    apiFetch<{ request: ResellerTopUpRequest }>(
      `/api/reseller/topup-requests/${id}/decision`,
      { method: 'POST', body: JSON.stringify({ decision }) },
      token
    ),

  createInventoryItem: (
    token: string,
    payload: {
      name: string;
      sku?: string;
      drumCode?: string;
      minThreshold?: number;
      category: InventoryItem['category'];
      totalStock: number;
      assignedToStaffId?: string;
      unitCostBdt?: number;
    }
  ) => apiFetch<InventoryItem>('/api/inventory/items', { method: 'POST', body: JSON.stringify(payload) }, token),

  restockInventory: (token: string, payload: { itemId: string; qty: number; notes?: string }) =>
    apiFetch<{ item: InventoryItem; ledgerEntry: StockLedgerEntry }>(
      '/api/warehouse/restock',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  consumeInventory: (
    token: string,
    payload: {
      itemId: string;
      qty: number;
      splitterId?: string;
      engineerId?: string;
      action?: StockLedgerEntry['action'];
      referenceId?: string;
      resolveTicketId?: string;
      notes?: string;
    }
  ) =>
    apiFetch<{ item: InventoryItem; coreLog: FiberCoreLog | null; ledgerEntry?: StockLedgerEntry }>(
      '/api/inventory/consume',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  exportBackup: (token: string) =>
    apiFetch<{ exportedAt: string; version: string; data: Record<string, unknown> }>(
      '/api/ops/backup/export',
      {},
      token
    ),

  listBackupSnapshots: (token: string) =>
    apiFetch<{ snapshots: BackupSnapshotMeta[] }>('/api/ops/backup/snapshots', {}, token),

  createBackupSnapshot: (token: string) =>
    apiFetch<{ snapshot: BackupSnapshotMeta; snapshots: BackupSnapshotMeta[] }>(
      '/api/ops/backup/create-snapshot',
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  restoreBackup: (
    token: string,
    payload: { snapshotFile?: string; backupPayload?: Record<string, unknown> }
  ) =>
    apiFetch<{ restored: boolean; subscribers: number; transactions: number; snapshots: BackupSnapshotMeta[] }>(
      '/api/ops/backup/restore',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  // --- CARRIER-GRADE NISP BACKBONE, CORPORATE TUNNELS & WHOLESALE ---
  createBackboneRoute: (token: string, payload: Omit<BackboneRoute, 'id' | 'updatedAt'>) =>
    apiFetch<BackboneRoute>(
      '/api/nisp/backbone-routes',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateBackboneRoute: (token: string, id: string, payload: Partial<BackboneRoute>) =>
    apiFetch<BackboneRoute>(
      `/api/nisp/backbone-routes/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  deleteBackboneRoute: (token: string, id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/nisp/backbone-routes/${id}`, { method: 'DELETE' }, token),

  createCorporateTunnel: (token: string, payload: Omit<CorporateTunnelLink, 'id' | 'lastCheckedAt'>) =>
    apiFetch<CorporateTunnelLink>(
      '/api/nisp/corporate-tunnels',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateCorporateTunnel: (token: string, id: string, payload: Partial<CorporateTunnelLink>) =>
    apiFetch<CorporateTunnelLink>(
      `/api/nisp/corporate-tunnels/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  probeCorporateTunnel: (token: string, id: string) =>
    apiFetch<{ tunnel: CorporateTunnelLink; message: string }>(
      `/api/nisp/corporate-tunnels/${id}/probe`,
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  createWholesaleLink: (
    token: string,
    payload: Omit<WholesalePartnerLink, 'id' | 'rxHistory' | 'txHistory' | 'lastUpdatedAt'>
  ) =>
    apiFetch<WholesalePartnerLink>(
      '/api/nisp/wholesale-links',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateWholesaleLink: (token: string, id: string, payload: Partial<WholesalePartnerLink>) =>
    apiFetch<WholesalePartnerLink>(
      `/api/nisp/wholesale-links/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  throttleWholesaleLink: (
    token: string,
    id: string,
    payload: { throttled: boolean; throttleProfileMbps?: number }
  ) =>
    apiFetch<{ link: WholesalePartnerLink; message: string }>(
      `/api/nisp/wholesale-links/${id}/throttle`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  simulateWholesaleFailover: (token: string, id: string, primaryDown: boolean) =>
    apiFetch<{ link: WholesalePartnerLink; message: string }>(
      `/api/nisp/wholesale-links/${id}/simulate-failover`,
      { method: 'POST', body: JSON.stringify({ primaryDown }) },
      token
    ),

  // --- TJ BOXES (SPLICE CLOSURES) & POLES ---
  createFieldAsset: (token: string, payload: Omit<FieldAsset, 'id' | 'updatedAt'>) =>
    apiFetch<FieldAsset>(
      '/api/nisp/field-assets',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateFieldAsset: (token: string, id: string, payload: Partial<FieldAsset>) =>
    apiFetch<FieldAsset>(
      `/api/nisp/field-assets/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  deleteFieldAsset: (token: string, id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/nisp/field-assets/${id}`, { method: 'DELETE' }, token),

  // --- PUBLIC ACTIVE WHITE-LABEL TENANT BRAND & LICENSE STATUS ---
  getTenantBrand: () =>
    instantPublicFetch<{ activeTenant: TenantBrandPublic; saasVendor: SaasVendorInfo }>(
      '/api/public/tenant-brand',
      45000
    ),

  // --- BTRC COMPLIANCE & IPDR NAT LOG INVESTIGATOR ---
  searchIpdrLogs: (
    token: string,
    params: { publicIp?: string; port?: string; from?: string; to?: string; q?: string }
  ) => {
    const qs = new URLSearchParams();
    if (params.publicIp) qs.set('publicIp', params.publicIp);
    if (params.port) qs.set('port', params.port);
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);
    if (params.q) qs.set('q', params.q);
    return apiFetch<{ logs: IpdrNatLog[]; total: number }>(`/api/btrc/ipdr/search?${qs.toString()}`, {}, token);
  },

  recordIpdrLog: (
    token: string,
    payload: { userId?: string; publicIp?: string; publicPort?: number; destinationIp?: string; destinationPort?: number; protocol?: 'TCP' | 'UDP' }
  ) => apiFetch<IpdrNatLog>('/api/btrc/ipdr/record', { method: 'POST', body: JSON.stringify(payload) }, token),

  // --- POP POWER & BATTERY BACKUP TELEMETRY ---
  simulatePopPower: (
    token: string,
    popId: string,
    acMainsStatus: PopPowerTelemetry['acMainsStatus']
  ) =>
    apiFetch<PopPowerTelemetry>(
      `/api/pop-power/${popId}/simulate`,
      { method: 'POST', body: JSON.stringify({ acMainsStatus }) },
      token
    ),

  pollAllPopPower: (token: string) =>
    apiFetch<{ popPowerTelemetry: PopPowerTelemetry[] }>(
      '/api/pop-power/poll-all',
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  // --- ISP FINANCE ERP (MUSHAK 6.3, UPSTREAM COSTS, GPS PAYROLL) ---
  createMushakInvoice: (
    token: string,
    payload: {
      clientName: string;
      clientBin: string;
      clientAddress?: string;
      serviceDescription: string;
      billingMonth: string;
      baseAmountBdt: number;
      vatRatePct: number;
      aitRatePct: number;
    }
  ) => apiFetch<MushakInvoice>('/api/finance-erp/mushak', { method: 'POST', body: JSON.stringify(payload) }, token),

  updateMushakStatus: (token: string, id: string, status: MushakInvoice['status']) =>
    apiFetch<MushakInvoice>(
      `/api/finance-erp/mushak/${id}/status`,
      { method: 'PUT', body: JSON.stringify({ status }) },
      token
    ),

  createUpstreamCost: (
    token: string,
    payload: {
      vendorName: string;
      category: UpstreamBandwidthCost['category'];
      capacityLabel: string;
      monthlyCostBdt: number;
      billingMonth: string;
    }
  ) =>
    apiFetch<UpstreamBandwidthCost>(
      '/api/finance-erp/upstream-costs',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateUpstreamCostStatus: (token: string, id: string, status: 'Paid' | 'Pending') =>
    apiFetch<UpstreamBandwidthCost>(
      `/api/finance-erp/upstream-costs/${id}/status`,
      { method: 'PUT', body: JSON.stringify({ status }) },
      token
    ),

  logStaffGpsCheckIn: (
    token: string,
    payload: { payrollId?: string; lat: number; lng: number; locationLabel: string }
  ) =>
    apiFetch<StaffAttendancePayroll>(
      '/api/finance-erp/payroll/checkin',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  disburseStaffPayroll: (
    token: string,
    id: string,
    payload?: {
      fieldAllowanceBdt?: number;
      overtimeBdt?: number;
      deductionsBdt?: number;
      channel?: 'Cash' | 'bKash' | 'Nagad' | 'Bank';
    }
  ) =>
    apiFetch<StaffAttendancePayroll>(
      `/api/finance-erp/payroll/${id}/disburse`,
      { method: 'POST', body: JSON.stringify(payload || {}) },
      token
    ),

  // --- PUBLIC 7-DAY TRIAL LINK VALIDATION ---
  validateDemoToken: (token: string) =>
    apiFetch<{
      valid: boolean;
      expired: boolean;
      daysRemaining: number;
      demo: {
        id: string;
        prospectCompany: string;
        contactName: string;
        customDomain: string;
        plan: SaasPlan;
        expiresAt: string;
        revoked: boolean;
      };
      brand: TenantBrandPublic;
    }>(`/api/public/demo/${encodeURIComponent(token)}`),

  // --- TR-069 / ACS REMOTE WI-FI ROUTER MANAGER ---
  getTr069Router: (token: string, userId: string) =>
    apiFetch<{ router: Tr069RouterState }>(`/api/tr069/${encodeURIComponent(userId)}`, {}, token),

  updateTr069Wifi: (
    token: string,
    userId: string,
    payload: {
      ssid24: string;
      ssid5: string;
      channel24?: string;
      channel5?: string;
      wifiPassword: string;
      wifiEnabled: boolean;
      pppoeSecret?: string;
    }
  ) =>
    apiFetch<{ router: Tr069RouterState; pppoeUpdated?: boolean; message: string }>(
      `/api/tr069/${encodeURIComponent(userId)}/wifi`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  rebootTr069Router: (token: string, userId: string) =>
    apiFetch<{ router: Tr069RouterState; message: string }>(
      `/api/tr069/${encodeURIComponent(userId)}/reboot`,
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  factoryResetTr069Router: (token: string, userId: string) =>
    apiFetch<{ router: Tr069RouterState; message: string }>(
      `/api/tr069/${encodeURIComponent(userId)}/factory-reset`,
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  refreshTr069Router: (token: string, userId: string) =>
    apiFetch<{ router: Tr069RouterState; message: string }>(
      `/api/tr069/${encodeURIComponent(userId)}/refresh`,
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  // --- INTERACTIVE TJ BOX VISUAL SPLICE DIAGRAM ---
  saveTjBoxSplices: (token: string, assetId: string, splices: TjSpliceConnection[]) =>
    apiFetch<{ asset: FieldAsset; message: string }>(
      `/api/nisp/field-assets/${encodeURIComponent(assetId)}/splices`,
      { method: 'PUT', body: JSON.stringify({ splices }) },
      token
    ),

  // --- NETFLOW TRAFFIC CATEGORY BREAKDOWN ---
  refreshNetflowStats: (token: string) =>
    apiFetch<{ netflowStats: NetflowCategoryStat[]; totalGbps: number }>(
      '/api/noc/netflow/refresh',
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  // --- AI NOC ASSISTANT (SERVER-SIDE GEMINI) ---
  askAiNocAssistant: (
    token: string,
    payload: { question: string; history?: Array<{ role: 'user' | 'assistant'; content: string }> }
  ) =>
    apiFetch<{ answer: string; model: string; generatedAt: string }>(
      '/api/ai/noc-assistant',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  // --- POP MARKETING & FIELD SALES CRM (/marketing, /head, /noc) ---
  createMarketingCheckIn: (
    token: string,
    payload: {
      popId: string;
      areaName: string;
      buildingOrMarket: string;
      latitude: number;
      longitude: number;
      timeSpentMinutes: number;
      leadsCollectedHere?: number;
      notes?: string;
      executiveId?: string;
      checkInDate?: string;
    }
  ) =>
    apiFetch<{ checkIn: MarketingCheckIn; message: string }>(
      '/api/marketing/checkins',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  createMarketingLead: (
    token: string,
    payload: {
      prospectName: string;
      phone: string;
      targetPopId: string;
      splitterBoxId?: string;
      buildingAddress?: string;
      currentIsp?: string;
      desiredSpeedMbps?: number;
      status: MarketingLeadStatus;
      remarks?: string;
    }
  ) =>
    apiFetch<{ lead: MarketingLead; autoConverted: boolean; message: string }>(
      '/api/marketing/leads',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  bulkImportMarketingLeads: (
    token: string,
    payload: {
      defaultPopId: string;
      rows: Array<{
        prospectName: string;
        phone: string;
        targetPopId?: string;
        splitterBoxCode?: string;
        buildingAddress?: string;
        currentIsp?: string;
        desiredSpeedMbps?: number;
        status?: string;
        remarks?: string;
      }>;
    }
  ) =>
    apiFetch<{
      insertedCount: number;
      duplicatesSkipped: number;
      invalidSkipped: number;
      autoConverted: number;
      message: string;
    }>('/api/marketing/leads/bulk', { method: 'POST', body: JSON.stringify(payload) }, token),

  updateMarketingLead: (
    token: string,
    id: string,
    payload: Partial<{
      prospectName: string;
      status: MarketingLeadStatus;
      remarks: string;
      currentIsp: string;
      buildingAddress: string;
      targetPopId: string;
      splitterBoxId: string;
    }>
  ) =>
    apiFetch<{ lead: MarketingLead; message: string }>(
      `/api/marketing/leads/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  deleteMarketingLead: (token: string, id: string) =>
    apiFetch<{ deleted: boolean }>(`/api/marketing/leads/${id}`, { method: 'DELETE' }, token),

  sendMarketingBulkSms: (
    token: string,
    payload: {
      campaignName: string;
      template: string;
      offerPrice: string;
      targetPopId: string;
      targetStatusFilter: string;
      unconvertedOnly: boolean;
      monthScope: 'THIS_MONTH' | 'ALL_TIME';
    }
  ) =>
    apiFetch<{ campaign: MarketingSmsCampaign; deliveredCount: number; message: string }>(
      '/api/marketing/campaigns/send',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  getMikrotikThroughput: (token: string) =>
    apiFetch<MikrotikThroughputSnapshot>('/api/mikrotik/throughput', {}, token),

  // --- ISP MOVIE & FTP MEDIA SERVER (/client & Super Admin) ---
  getMediaServer: (token: string) =>
    apiFetch<{
      mediaServer: MediaServerConfig;
      mediaCatalog: MediaCatalogItem[];
      mediaAccess: MediaAccessStatus;
    }>('/api/media-server', {}, token),

  probeMediaServer: (token: string) =>
    apiFetch<{
      mediaServer: MediaServerConfig;
      mediaAccess: MediaAccessStatus;
      message: string;
    }>('/api/media-server/probe', { method: 'POST', body: JSON.stringify({}) }, token),

  updateMediaServerConfig: (
    token: string,
    payload: Partial<MediaServerConfig> & { apiKey?: string; clearApiKey?: boolean }
  ) =>
    apiFetch<{ mediaServer: MediaServerConfig; message: string }>(
      '/api/media-server/config',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  syncMediaServerCatalog: (
    token: string,
    payload: {
      sourceType: MediaSyncSourceType;
      serverUrl?: string;
      ftpUrl?: string;
      apiKey?: string;
      rawDumpText?: string;
    }
  ) =>
    apiFetch<{
      importedCount: number;
      catalog: MediaCatalogItem[];
      mediaServer: MediaServerConfig;
      message: string;
    }>('/api/media-server/sync', { method: 'POST', body: JSON.stringify(payload) }, token),

  addMediaCatalogItem: (
    token: string,
    payload: Omit<MediaCatalogItem, 'id' | 'addedAt'>
  ) =>
    apiFetch<{ item: MediaCatalogItem; catalog: MediaCatalogItem[]; message: string }>(
      '/api/media-server/catalog',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  deleteMediaCatalogItem: (token: string, id: string) =>
    apiFetch<{ deleted: boolean; catalog: MediaCatalogItem[] }>(
      `/api/media-server/catalog/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  // --- LIVE TV (IPTV / M3U8) SERVER & NOC MANAGEMENT ---
  getLiveTv: (token: string) =>
    apiFetch<{
      liveTvServer: LiveTvServerConfig;
      liveTvChannels: LiveTvChannelItem[];
      mediaAccess: MediaAccessStatus;
    }>('/api/live-tv', {}, token),

  probeLiveTv: (token: string, probeUrl?: string) =>
    apiFetch<{
      liveTvServer: LiveTvServerConfig;
      probeResult: { ok: boolean; latencyMs: number; httpStatus?: number; detail: string };
      message: string;
    }>('/api/live-tv/probe', { method: 'POST', body: JSON.stringify({ probeUrl }) }, token),

  updateLiveTvConfig: (
    token: string,
    payload: Partial<LiveTvServerConfig> & {
      xtreamPassword?: string;
      clearXtreamPassword?: boolean;
    }
  ) =>
    apiFetch<{ liveTvServer: LiveTvServerConfig; message: string }>(
      '/api/live-tv/config',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  importLiveTvM3u: (
    token: string,
    payload: { playlistUrl?: string; m3uContent?: string; replaceExisting?: boolean }
  ) =>
    apiFetch<{
      importedCount: number;
      liveTvServer: LiveTvServerConfig;
      liveTvChannels: LiveTvChannelItem[];
      message: string;
    }>('/api/live-tv/import-m3u', { method: 'POST', body: JSON.stringify(payload) }, token),

  addLiveTvChannel: (
    token: string,
    payload: {
      channelNo?: number;
      name: string;
      category: LiveTvCategory;
      streamUrl: string;
      logoUrl?: string;
      quality?: LiveTvChannelItem['quality'];
      currentProgram?: string;
      nextProgram?: string;
      language?: string;
    }
  ) =>
    apiFetch<{
      channel: LiveTvChannelItem;
      liveTvChannels: LiveTvChannelItem[];
      message: string;
    }>('/api/live-tv/channels', { method: 'POST', body: JSON.stringify(payload) }, token),

  updateLiveTvChannel: (
    token: string,
    id: string,
    payload: {
      name?: string;
      category?: LiveTvCategory;
      streamUrl?: string;
      logoUrl?: string;
      quality?: LiveTvChannelItem['quality'];
      currentProgram?: string;
      nextProgram?: string;
      language?: string;
    }
  ) =>
    apiFetch<{
      channel: LiveTvChannelItem;
      liveTvChannels: LiveTvChannelItem[];
      message: string;
    }>(
      `/api/live-tv/channels/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  syncLiveTvEpg: (
    token: string,
    payload: { epgUrl?: string; rawXml?: string }
  ) =>
    apiFetch<{
      ok: boolean;
      updatedCount: number;
      parsedPrograms: number;
      liveTvServer: LiveTvServerConfig;
      liveTvChannels: LiveTvChannelItem[];
      message: string;
    }>('/api/live-tv/sync-epg', { method: 'POST', body: JSON.stringify(payload) }, token),

  syncLiveTvXtream: (
    token: string,
    payload: {
      xtreamHost?: string;
      xtreamUsername?: string;
      xtreamPassword?: string;
      replaceExisting?: boolean;
      includeVod?: boolean;
    }
  ) =>
    apiFetch<{
      ok: boolean;
      importedCount: number;
      vodImportedCount: number;
      liveTvServer: LiveTvServerConfig;
      liveTvChannels: LiveTvChannelItem[];
      message: string;
    }>('/api/live-tv/sync-xtream', { method: 'POST', body: JSON.stringify(payload) }, token),

  deleteLiveTvChannel: (token: string, id: string) =>
    apiFetch<{ deleted: boolean; liveTvChannels: LiveTvChannelItem[] }>(
      `/api/live-tv/channels/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  getMediaTvMikrotikScript: (token: string) =>
    apiFetch<{ script: string }>('/api/media-tv/mikrotik-script', {}, token),

  // --- 2-STAGE CUSTOMER ONBOARDING WORKFLOW (/marketing -> /engr) ---
  createConnectionOrder: (
    token: string,
    payload: {
      fullName: string;
      phone: string;
      alternatePhone?: string;
      email?: string;
      fullAddress: string;
      targetPopId: string;
      packageId: string;
      monthlyBillBdt?: number;
      nidNumber?: string;
      nidOcrVerified?: boolean;
      latitude?: number;
      longitude?: number;
      remarks?: string;
    }
  ) =>
    apiFetch<{ order: ConnectionOrder; message: string }>(
      '/api/connection-orders',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  activateConnectionOrder: (
    token: string,
    orderId: string,
    payload: {
      connectionMode: 'PPPoE' | 'Static IP';
      pppoeUsername?: string;
      pppoePassword?: string;
      staticIp?: string;
      gatewaySubnet?: string;
      splitterId: string;
      coreColor: FiberCoreColor;
      onuMac: string;
    }
  ) =>
    apiFetch<{ order: ConnectionOrder; subscriber: Subscriber; message: string }>(
      `/api/connection-orders/${encodeURIComponent(orderId)}/activate`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  // --- TICKET SLA AUTO-ESCALATION ---
  acknowledgeTicketEscalation: (token: string, ticketId: string) =>
    apiFetch<{ ticket: SupportTicket; message: string }>(
      `/api/tickets/${encodeURIComponent(ticketId)}/acknowledge`,
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  // --- CORPORATE QUOTATION & TECHNICAL FEASIBILITY PDF GENERATOR ---
  createCorporateQuotation: (
    token: string,
    payload: {
      clientName: string;
      contactPerson: string;
      contactPhone: string;
      contactEmail?: string;
      branchAddress: string;
      branchCity: string;
      branchLat: number;
      branchLng: number;
      serviceType: CorporateQuotation['serviceType'];
      cirMbps: number;
      mirMbps: number;
      contractMonths: number;
      otcSetupBdt: number;
      monthlyRateBdt: number;
      vatPct: number;
      aitPct: number;
      slaUptimePct?: string;
      notes?: string;
    }
  ) =>
    apiFetch<{ quotation: CorporateQuotation; message: string }>(
      '/api/corporate-quotations',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  // --- DARK FIBER CORE LEASE MANAGER ---
  createDarkFiberLease: (
    token: string,
    payload: {
      direction: DarkFiberDirection;
      partnerCarrier: string;
      fromPopOrCity: string;
      toPopOrCity: string;
      cableId: string;
      coreNumber: number;
      coreColor: FiberCoreColor;
      coreCount: number;
      distanceKm: number;
      monthlyRateBdt: number;
      contractStartDate: string;
      contractExpiryDate: string;
      otdrLossDb?: number;
      notes?: string;
    }
  ) =>
    apiFetch<{ lease: DarkFiberLease; message: string }>(
      '/api/dark-fiber-leases',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateDarkFiberLease: (token: string, id: string, payload: Partial<DarkFiberLease>) =>
    apiFetch<{ lease: DarkFiberLease; message: string }>(
      `/api/dark-fiber-leases/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  deleteDarkFiberLease: (token: string, id: string) =>
    apiFetch<{ deleted: boolean }>(
      `/api/dark-fiber-leases/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  // --- UNIFIED NATIONAL MULTI-POP ORCHESTRATOR ---
  getMultiPopOverview: (token: string) =>
    apiFetch<{
      pops: PopFinancialSummary[];
      assignedPopId?: string;
      assignedPopName?: string;
      popBulkLogs: PopBulkActionLog[];
      massOutageAlerts: MassOutageAlert[];
    }>('/api/multi-pop/overview', {}, token),

  addPopRouter: (
    token: string,
    payload: {
      popId: string;
      name: string;
      host: string;
      model: string;
      username: string;
      password?: string;
      routerRole: NonNullable<MikrotikRouter['routerRole']>;
      failoverPartnerId?: string;
    }
  ) =>
    apiFetch<{ router: MikrotikRouter; message: string }>(
      '/api/multi-pop/routers',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  addPopOlt: (
    token: string,
    payload: {
      popId: string;
      name: string;
      vendor: OltDevice['vendor'];
      model: string;
      ponType: OltDevice['ponType'];
      ipAddress: string;
      totalPonPorts: number;
      uplinkRouterId: string;
      location: string;
    }
  ) =>
    apiFetch<{ olt: OltDevice; message: string }>(
      '/api/multi-pop/olts',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  snmpDiscover: (
    token: string | null,
    payload: {
      cidr: string;
      snmpVersion: 'v2c' | 'v3';
      community?: string;
      defaultPopId?: string;
    }
  ) =>
    apiFetch<{
      cidr: string;
      snmpVersion: 'v2c' | 'v3';
      mode: 'live-api' | 'demo-local';
      scannedAt: string;
      devices: Array<{
        id: string;
        ip: string;
        kind: 'router' | 'olt';
        vendor: 'MikroTik' | 'VSOL' | 'BDCOM' | 'C-Data' | 'Huawei';
        model: string;
        ponType?: OltDevice['ponType'];
        totalPonPorts?: number;
        sysName: string;
        sysDescr: string;
        uptime: string;
        latencyMs: number;
        snmpVersion: 'v2c' | 'v3';
        suggestedPopId: string;
        suggestedPopName: string;
      }>;
      message?: string;
    }>(
      '/api/network/snmp-discover',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  triggerRouterFailover: (token: string, routerId: string) =>
    apiFetch<{ router: MikrotikRouter; partner?: MikrotikRouter; log: PopBulkActionLog; message: string }>(
      `/api/multi-pop/routers/${encodeURIComponent(routerId)}/failover`,
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  runBulkRouterBackup: (token: string, popId?: string) =>
    apiFetch<{ log: PopBulkActionLog; routerCount: number; message: string }>(
      '/api/multi-pop/bulk-backup',
      { method: 'POST', body: JSON.stringify({ popId: popId || 'ALL' }) },
      token
    ),

  runBulkConfigPush: (
    token: string,
    payload: { popId?: string; ruleType: 'Package Profile' | 'BDIX / CDN Queue Rule'; ruleName: string; speedSpec: string }
  ) =>
    apiFetch<{ log: PopBulkActionLog; routerCount: number; message: string }>(
      '/api/multi-pop/bulk-push',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  correlateMassOutages: (
    token: string,
    payload?: { simulatePopId?: string; simulateCause?: MassOutageAlert['cause'] }
  ) =>
    apiFetch<{ alerts: MassOutageAlert[]; created?: MassOutageAlert; message: string }>(
      '/api/multi-pop/correlate-outages',
      { method: 'POST', body: JSON.stringify(payload || {}) },
      token
    ),

  acknowledgeMassOutage: (token: string, alertId: string) =>
    apiFetch<{ alert: MassOutageAlert; message: string }>(
      `/api/multi-pop/outages/${encodeURIComponent(alertId)}/acknowledge`,
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  // --- FREE ADVANCED ISP SUITE & PUBLIC LIVE NETWORK STATUS ---
  getPublicNetworkStatus: () =>
    instantPublicFetch<PublicNetworkStatusPayload>('/api/public/network-status', 30000),

  getFreeSuiteOverview: (token: string) =>
    apiFetch<{
      iigUpstreams: IigUpstreamLink[];
      latencyMatrix: Array<{
        popId: string;
        popCode: string;
        popName: string;
        bdixMs: number;
        ggcMetaMs: number;
        singaporeIigMs: number;
        pubgValorantMs: number;
      }>;
      rogueAlerts: RogueSharingAlert[];
      walledGardenConfig: WalledGardenConfig;
      whatsappReminderLogs: WhatsappReminderLog[];
      churnRisks: ChurnRiskRecord[];
      retentionActions: RetentionActionRecord[];
      scheduledMaintenances: ScheduledMaintenanceWindow[];
      lookingGlassTargets: Array<{ key: string; label: string; host: string; asn: string }>;
    }>('/api/free-suite/overview', {}, token),

  runLookingGlassProbe: (
    token: string,
    payload: {
      popId: string;
      targetKey: string;
      customTarget?: string;
      probeType: 'ping' | 'traceroute' | 'mtr' | 'bgp';
    }
  ) =>
    apiFetch<{ result: LookingGlassProbeResult }>(
      '/api/free-suite/looking-glass',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  switchIigUpstream: (token: string, id: string) =>
    apiFetch<{ iigUpstreams: IigUpstreamLink[]; message: string }>(
      `/api/free-suite/iig/${id}/switch`,
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  runRogueSharingAction: (
    token: string,
    id: string,
    action: 'bind-mac' | 'apply-fup' | 'night-boost' | 'clear'
  ) =>
    apiFetch<{ alert: RogueSharingAlert; message: string }>(
      `/api/free-suite/rogue/${id}/action`,
      { method: 'POST', body: JSON.stringify({ action }) },
      token
    ),

  updateWalledGardenConfig: (token: string, payload: Partial<WalledGardenConfig>) =>
    apiFetch<{ config: WalledGardenConfig; message: string }>(
      '/api/free-suite/walled-garden/config',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  runWalledGardenAction: (
    token: string,
    payload: { userId: string; actionType: 'WhatsApp Notice' | 'toggle-grace'; language?: 'bn' | 'en' }
  ) =>
    apiFetch<{ log: WhatsappReminderLog; config: WalledGardenConfig; message: string }>(
      '/api/free-suite/walled-garden/action',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  runChurnRetentionAction: (
    token: string,
    payload: { userId: string; offerType: RetentionActionRecord['offerType'] }
  ) =>
    apiFetch<{ record: RetentionActionRecord; churnRisks: ChurnRiskRecord[]; message: string }>(
      '/api/free-suite/churn/action',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  createScheduledMaintenance: (
    token: string,
    payload: {
      popId: string;
      title: string;
      category: ScheduledMaintenanceWindow['category'];
      impactLevel: ScheduledMaintenanceWindow['impactLevel'];
      scheduledStart: string;
      scheduledEnd: string;
      status?: 'Scheduled' | 'In Progress';
      publicNote: string;
    }
  ) =>
    apiFetch<{ maintenance: ScheduledMaintenanceWindow; message: string }>(
      '/api/free-suite/maintenance',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateScheduledMaintenanceStatus: (
    token: string,
    id: string,
    status: ScheduledMaintenanceWindow['status']
  ) =>
    apiFetch<{ maintenance: ScheduledMaintenanceWindow; message: string }>(
      `/api/free-suite/maintenance/${id}`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token
    ),

  // --- TECHNICAL RECRUITMENT & MULTI-STAGE INTERVIEW PORTAL ---
  getInterviewTracks: () =>
    apiFetch<{ companyName: string; stageConfigs: InterviewStageConfig[] }>('/api/interview/tracks'),

  startCandidateInterview: (payload: {
    fullName: string;
    phone: string;
    accessCode: string;
    targetRole: RecruitmentRole;
  }) =>
    apiFetch<{
      candidateToken: string;
      attempt: InterviewAttempt;
      roleStages: InterviewStageConfig[];
      currentStageConfig: InterviewStageConfig;
      questions: CandidateInterviewQuestion[];
    }>('/api/interview/start', { method: 'POST', body: JSON.stringify(payload) }),

  logCandidateTabSwitch: (candidateToken: string, reason: string) =>
    apiFetch<{ tabSwitchCount: number; tabSwitchLogs: string[] }>(
      '/api/interview/tab-switch',
      { method: 'POST', body: JSON.stringify({ reason }) },
      candidateToken
    ),

  submitInterviewStage: (
    candidateToken: string,
    payload: {
      stageNumber: number;
      timeTakenSec: number;
      answers: Record<string, number | string>;
    }
  ) =>
    apiFetch<{
      completed: boolean;
      lastStageResult: InterviewStageSubmission;
      attempt: InterviewAttempt;
      nextStageConfig?: InterviewStageConfig;
      nextQuestions?: CandidateInterviewQuestion[];
    }>('/api/interview/submit-stage', { method: 'POST', body: JSON.stringify(payload) }, candidateToken),

  getRecruitmentOverview: (token: string) =>
    apiFetch<{
      stageConfigs: InterviewStageConfig[];
      questions: InterviewQuestion[];
      accessCodes: InterviewAccessCode[];
      attempts: InterviewAttempt[];
    }>('/api/recruitment/overview', {}, token),

  generateInterviewCode: (
    token: string,
    payload: { targetRole: RecruitmentRole | 'any'; candidateHint?: string }
  ) =>
    apiFetch<{ accessCode: InterviewAccessCode; message: string }>(
      '/api/recruitment/codes',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  revokeInterviewCode: (token: string, id: string) =>
    apiFetch<{ accessCode: InterviewAccessCode; message: string }>(
      `/api/recruitment/codes/${id}`,
      { method: 'DELETE' },
      token
    ),

  createInterviewQuestion: (
    token: string,
    payload: {
      role: RecruitmentRole;
      stageNumber: number;
      kind: InterviewQuestionKind;
      prompt: string;
      codeContext?: string;
      options?: string[];
      correctOptionIndex?: number;
      expectedCliKeywords?: string[];
      points: number;
    }
  ) =>
    apiFetch<{ question: InterviewQuestion; message: string }>(
      '/api/recruitment/questions',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateInterviewQuestion: (
    token: string,
    id: string,
    payload: Partial<InterviewQuestion>
  ) =>
    apiFetch<{ question: InterviewQuestion; message: string }>(
      `/api/recruitment/questions/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  deleteInterviewQuestion: (token: string, id: string) =>
    apiFetch<{ deleted: boolean; message: string }>(
      `/api/recruitment/questions/${id}`,
      { method: 'DELETE' },
      token
    ),

  updateInterviewStageConfig: (
    token: string,
    payload: { role: RecruitmentRole; stageNumber: number; passingPct: number; durationMinutes: number }
  ) =>
    apiFetch<{ stageConfig: InterviewStageConfig; message: string }>(
      '/api/recruitment/stage-config',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  setInterviewAttemptDecision: (
    token: string,
    id: string,
    payload: { decision: InterviewAttempt['decision']; hrNotes?: string }
  ) =>
    apiFetch<{ attempt: InterviewAttempt; message: string }>(
      `/api/recruitment/attempts/${id}/decision`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  // --- ISP ACADEMY & INTERACTIVE NETWORK LAB HUB ---
  getAcademyOverview: (token: string) =>
    apiFetch<{
      guides: AcademyGuide[];
      quizQuestions: AcademyStaffQuizQuestion[];
      myCertifications: AcademyCertificationRecord[];
      myChecklistProgress: AcademyChecklistProgress[];
      allCertifications: AcademyCertificationRecord[];
      technicalStaff: Array<{
        id: string;
        name: string;
        employeeCode?: string;
        role: PortalRole;
        assignedPopName: string;
      }>;
      canManage: boolean;
    }>('/api/academy/overview', {}, token),

  createAcademyGuide: (
    token: string,
    payload: {
      trackId: AcademyTrackId;
      title: string;
      category: string;
      contentType: AcademyContentType;
      difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
      summary: string;
      shellType?: AcademyShellType;
      cliCommands?: string;
      steps?: string[];
      tags?: string[];
    }
  ) =>
    apiFetch<{ guide: AcademyGuide; message: string }>(
      '/api/academy/guides',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateAcademyGuide: (
    token: string,
    id: string,
    payload: Partial<{
      trackId: AcademyTrackId;
      title: string;
      category: string;
      contentType: AcademyContentType;
      difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
      summary: string;
      shellType?: AcademyShellType;
      cliCommands?: string;
      steps?: string[];
      tags?: string[];
    }>
  ) =>
    apiFetch<{ guide: AcademyGuide; message: string }>(
      `/api/academy/guides/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  deleteAcademyGuide: (token: string, id: string) =>
    apiFetch<{ deleted: boolean; message: string }>(
      `/api/academy/guides/${id}`,
      { method: 'DELETE' },
      token
    ),

  saveAcademyChecklistProgress: (token: string, guideId: string, completedIndices: number[]) =>
    apiFetch<{ guideId: string; completedIndices: number[]; updatedAt: string }>(
      `/api/academy/checklists/${guideId}`,
      { method: 'POST', body: JSON.stringify({ completedIndices }) },
      token
    ),

  submitAcademyQuiz: (
    token: string,
    trackId: AcademyTrackId,
    answers: Record<string, number>
  ) =>
    apiFetch<{
      record: AcademyCertificationRecord;
      feedback: Array<{
        questionId: string;
        pickedIndex: number;
        correctOptionIndex: number;
        isCorrect: boolean;
        explanation: string;
      }>;
      message: string;
    }>(
      `/api/academy/quiz/${trackId}/submit`,
      { method: 'POST', body: JSON.stringify({ answers }) },
      token
    ),

  // --- FEATURE FLAGS & 6 ADVANCED GROWTH / OPS MODULES ---
  getFeatureFlags: (token: string) =>
    apiFetch<{ featureFlags: FeatureFlagsConfig }>('/api/growth/flags', {}, token),

  updateFeatureFlags: (token: string, payload: Partial<FeatureFlagsConfig>) =>
    apiFetch<{ featureFlags: FeatureFlagsConfig; message: string }>(
      '/api/growth/flags',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  getGrowthOverview: (token: string) =>
    apiFetch<{
      featureFlags: FeatureFlagsConfig;
      canManageFlags?: boolean;
      canUseRoi?: boolean;
      slaCompensations?: SlaCompensationEvent[];
      nocShiftRoster?: NocShiftEntry[];
      nocHandoverLogs?: NocHandoverLog[];
      referralRecords?: ClientReferralRecord[];
      turboBoostRequests?: TurboBoostRequest[];
      expansionRoiScenarios?: PopExpansionScenario[];
      myReferralCode?: string;
      myReferrals?: ClientReferralRecord[];
      myTurboBoosts?: TurboBoostRequest[];
      subscriber?: {
        userId: string;
        fullName: string;
        status: string;
        speedMbps: number;
        packageName: string;
        monthlyFee: number;
        dueAmount: number;
        onuRxDbm: number;
        popId?: string;
        nextBillingDate?: string;
      } | null;
    }>('/api/growth/overview', {}, token),

  applySlaCompensation: (
    token: string,
    payload: {
      popId: string;
      incidentTitle: string;
      downtimeHours: number;
      validityExtensionDays: number;
      corporateCreditPct: number;
    }
  ) =>
    apiFetch<{ event: SlaCompensationEvent; message: string }>(
      '/api/growth/sla-compensate',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  lookupQrAsset: (token: string, code: string) =>
    apiFetch<{
      assetType: string;
      code: string;
      title: string;
      status: string;
      details: Array<{ label: string; value: string }>;
      connectedSubscribers: Array<{
        userId: string;
        fullName: string;
        onuRxDbm: number;
        opticalHealth: string;
        status: string;
      }>;
    }>(`/api/growth/qr-lookup/${encodeURIComponent(code)}`, {}, token),

  updateNocShift: (
    token: string,
    id: string,
    payload: Partial<Pick<NocShiftEntry, 'nocOperatorName' | 'nocPhone' | 'onCallFieldEngineer' | 'fieldPhone' | 'popCoverage' | 'status'>>
  ) =>
    apiFetch<{ shift: NocShiftEntry; message: string }>(
      `/api/growth/shifts/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  createNocHandover: (
    token: string,
    payload: {
      fromShift: string;
      toShift: string;
      openCriticalTickets: number;
      lowBatteryPops: string;
      pendingInstallsCount: number;
      handoverNotes: string;
    }
  ) =>
    apiFetch<{ handover: NocHandoverLog; message: string }>(
      '/api/growth/handovers',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  acknowledgeNocHandover: (token: string, id: string) =>
    apiFetch<{ handover: NocHandoverLog; message: string }>(
      `/api/growth/handovers/${id}/ack`,
      { method: 'POST' },
      token
    ),

  runClientSelfDiagnosis: (
    token: string,
    payload: { symptom: string; autoCreateTicket?: boolean; userId?: string }
  ) =>
    apiFetch<{
      diagnosis: {
        headline: string;
        severity: 'ok' | 'warning' | 'critical';
        recommendedAction: string;
        onuRxDbm: number;
        accountStatus: string;
        speedMbps: number;
        activeOutage: string | null;
        ticketEligible: boolean;
        createdTicketId?: string;
      };
    }>(
      '/api/growth/client/diagnose',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  submitClientReferral: (token: string, payload: { friendName: string; friendPhone: string }) =>
    apiFetch<{ referral: ClientReferralRecord; message: string }>(
      '/api/growth/client/referrals',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  creditClientReferral: (token: string, id: string) =>
    apiFetch<{ referral: ClientReferralRecord; message: string }>(
      `/api/growth/referrals/${id}/credit`,
      { method: 'PATCH' },
      token
    ),

  activateClientTurboBoost: (
    token: string,
    payload: { requestType: '24h Turbo Boost' | 'Next-Month Package Switch'; targetSpeedMbps: number }
  ) =>
    apiFetch<{ boost: TurboBoostRequest; message: string }>(
      '/api/growth/client/turbo-boost',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  revertTurboBoost: (token: string, id: string) =>
    apiFetch<{ boost: TurboBoostRequest; message: string }>(
      `/api/growth/turbo-boost/${id}/revert`,
      { method: 'PATCH' },
      token
    ),

  savePopRoiScenario: (
    token: string,
    payload: {
      popProposedName: string;
      district: string;
      capexBdt: number;
      monthlyOpexBdt: number;
      avgArpuBdt: number;
      targetSubscribers12m: number;
    }
  ) =>
    apiFetch<{ scenario: PopExpansionScenario; message: string }>(
      '/api/growth/roi-scenarios',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  deletePopRoiScenario: (token: string, id: string) =>
    apiFetch<{ deleted: boolean; message: string }>(
      `/api/growth/roi-scenarios/${id}`,
      { method: 'DELETE' },
      token
    ),

  // --- ADVANCED CARRIER NOC SUITE (5 FEATURE-GATED MODULES) ---
  getCarrierOverview: (token: string) =>
    apiFetch<{
      featureFlags: FeatureFlagsConfig;
      ddosIncidents: DdosAttackIncident[];
      ipamSubnets: IpamSubnetBlock[];
      cgnatSessions: CgnatMappingSession[];
      iptvChannels: IptvMulticastChannel[];
      voipTrunks: VoipSipTrunk[];
      popEnergyUnits: PopEnergyTelemetry[];
      routerDriftAudits: RouterConfigDriftAudit[];
    }>('/api/carrier/overview', {}, token),

  simulateDdosIncident: (
    token: string,
    payload: {
      popId: string;
      targetPrefix: string;
      attackVector: DdosAttackIncident['attackVector'];
      peakGbps: number;
      sourceAsnSummary?: string;
    }
  ) =>
    apiFetch<{ incident: DdosAttackIncident; message: string }>(
      '/api/carrier/ddos/simulate',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  mitigateDdosIncident: (
    token: string,
    id: string,
    action: 'rtbh-blackhole' | 'scrubbing' | 'release'
  ) =>
    apiFetch<{ incident: DdosAttackIncident; message: string }>(
      `/api/carrier/ddos/${id}/mitigate`,
      { method: 'POST', body: JSON.stringify({ action }) },
      token
    ),

  createIpamSubnet: (
    token: string,
    payload: {
      cidr: string;
      popId: string;
      vlanId: number;
      gateway?: string;
      purpose: IpamSubnetBlock['purpose'];
      totalIps?: number;
      assignedTo: string;
    }
  ) =>
    apiFetch<{ subnet: IpamSubnetBlock; message: string }>(
      '/api/carrier/ipam/subnets',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  allocateIpamSubnet: (token: string, id: string, mode: 'allocate' | 'release') =>
    apiFetch<{ subnet: IpamSubnetBlock; message: string }>(
      `/api/carrier/ipam/subnets/${id}/allocate`,
      { method: 'POST', body: JSON.stringify({ mode }) },
      token
    ),

  lookupCgnatSessions: (token: string, query: string) =>
    apiFetch<{ sessions: CgnatMappingSession[] }>(
      `/api/carrier/cgnat/lookup?q=${encodeURIComponent(query)}`,
      {},
      token
    ),

  runIptvChannelAction: (
    token: string,
    id: string,
    action: 'switch-encoder' | 'restart-stream'
  ) =>
    apiFetch<{ channel: IptvMulticastChannel; message: string }>(
      `/api/carrier/iptv/${id}/action`,
      { method: 'POST', body: JSON.stringify({ action }) },
      token
    ),

  resetVoipTrunk: (token: string, id: string) =>
    apiFetch<{ trunk: VoipSipTrunk; message: string }>(
      `/api/carrier/voip/${id}/reset`,
      { method: 'POST' },
      token
    ),

  runPopEnergyAction: (
    token: string,
    id: string,
    payload: { action: 'refuel' | 'solar-priority' | 'dg-test'; liters?: number }
  ) =>
    apiFetch<{ unit: PopEnergyTelemetry; message: string }>(
      `/api/carrier/energy/${id}/action`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  runFleetDriftAudit: (token: string) =>
    apiFetch<{ audits: RouterConfigDriftAudit[]; message: string }>(
      '/api/carrier/drift/audit-fleet',
      { method: 'POST' },
      token
    ),

  remediateRouterDrift: (token: string, id: string) =>
    apiFetch<{ audit: RouterConfigDriftAudit; message: string }>(
      `/api/carrier/drift/${id}/remediate`,
      { method: 'POST' },
      token
    ),

  // --- PUBLIC SAAS SHOWCASE & DEMO REQUEST ---
  getPublicShowcase: () =>
    instantPublicFetch<{
      enabled: boolean;
      vendorCompany: string;
      supportEmail: string;
      supportHotline: string;
      activeIspTenantsCount: number;
      managedOnuCapacity: number;
    }>('/api/public/showcase', 45000),

  submitPublicShowcaseLead: (payload: {
    ispCompanyName: string;
    contactName: string;
    contactPhone: string;
    contactEmail?: string;
    cityOrDivision: string;
    estimatedOnus: number;
    popCount: number;
    referralPartnerCode?: string;
    notes?: string;
  }) =>
    apiFetch<{ lead: SaasProspectLead; message: string }>('/api/public/showcase/lead', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  // --- 7 NEXT-LEVEL CARRIER, BTRC, OTDR, RPKI, FIRMWARE, FRANCHISE, RMA & B2B ---
  getTelcoAdvancedOverview: (token: string) =>
    apiFetch<{
      featureFlags: FeatureFlagsConfig;
      ispProfile: IspProfile;
      btrcSubmissionReports: BtrcSubmissionReport[];
      liveBtrcSnapshot: {
        totalActiveSubscribers: number;
        corporateSubscribers: number;
        retailSubscribers: number;
        totalIigGbps: number;
        totalBdixGbps: number;
        districtBreakdown: BtrcDistrictRow[];
        tariffSummary: BtrcTariffRow[];
      };
      otdrFaultEvents: OtdrFaultEvent[];
      rpkiPrefixes: RpkiPrefixRecord[];
      oltFirmwareRollouts: OltFirmwareRolloutJob[];
      franchiseAccounts: FranchisePartnerAccount[];
      hardwareRmaAssets: HardwareRmaAsset[];
      tenantB2bTickets: TenantB2bTicket[];
      olts: Array<{ id: string; name: string; vendor: string; popName: string }>;
      fieldEngineers: string[];
    }>('/api/telco-advanced/overview', {}, token),

  generateBtrcReport: (token: string, reportingMonth: string) =>
    apiFetch<{ report: BtrcSubmissionReport; message: string }>(
      '/api/telco-advanced/btrc/generate',
      { method: 'POST', body: JSON.stringify({ reportingMonth }) },
      token
    ),

  submitBtrcReport: (token: string, id: string) =>
    apiFetch<{ report: BtrcSubmissionReport; message: string }>(
      `/api/telco-advanced/btrc/${encodeURIComponent(id)}/submit`,
      { method: 'PATCH', body: JSON.stringify({}) },
      token
    ),

  scanOtdrFault: (
    token: string,
    payload: {
      oltId: string;
      ponPort: string;
      splitterCode: string;
      affectedOnuCount: number;
      estimatedDistanceMeters: number;
      probableLocation?: string;
      nearestTjBox?: string;
    }
  ) =>
    apiFetch<{ fault: OtdrFaultEvent; message: string }>(
      '/api/telco-advanced/otdr/scan',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  dispatchOtdrEngineer: (token: string, id: string, assignedEngineer: string) =>
    apiFetch<{ fault: OtdrFaultEvent; message: string }>(
      `/api/telco-advanced/otdr/${encodeURIComponent(id)}/dispatch`,
      { method: 'POST', body: JSON.stringify({ assignedEngineer }) },
      token
    ),

  resolveOtdrFault: (token: string, id: string) =>
    apiFetch<{ fault: OtdrFaultEvent; message: string }>(
      `/api/telco-advanced/otdr/${encodeURIComponent(id)}/resolve`,
      { method: 'PATCH', body: JSON.stringify({}) },
      token
    ),

  addRpkiPrefix: (
    token: string,
    payload: { prefix: string; originAsn: string; maxLength: number; irrRegistered?: boolean }
  ) =>
    apiFetch<{ record: RpkiPrefixRecord; message: string }>(
      '/api/telco-advanced/rpki',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  runRpkiValidationScan: (token: string) =>
    apiFetch<{ rpkiPrefixes: RpkiPrefixRecord[]; message: string }>(
      '/api/telco-advanced/rpki/scan',
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  simulateRpkiHijack: (token: string, id: string, rogueAsn?: string) =>
    apiFetch<{ record: RpkiPrefixRecord; message: string }>(
      `/api/telco-advanced/rpki/${encodeURIComponent(id)}/simulate-hijack`,
      { method: 'POST', body: JSON.stringify({ rogueAsn }) },
      token
    ),

  mitigateRpkiHijack: (token: string, id: string) =>
    apiFetch<{ record: RpkiPrefixRecord; message: string }>(
      `/api/telco-advanced/rpki/${encodeURIComponent(id)}/mitigate`,
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  scheduleOltFirmwareRollout: (
    token: string,
    payload: {
      oltId: string;
      oltName?: string;
      vendor?: string;
      currentFirmware: string;
      targetFirmware: string;
      maintenanceWindow: string;
      canaryBatchPct: number;
    }
  ) =>
    apiFetch<{ job: OltFirmwareRolloutJob; message: string }>(
      '/api/telco-advanced/firmware',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  actionOltFirmwareRollout: (token: string, id: string, action: 'advance' | 'rollback') =>
    apiFetch<{ job: OltFirmwareRolloutJob; message: string }>(
      `/api/telco-advanced/firmware/${encodeURIComponent(id)}/action`,
      { method: 'PATCH', body: JSON.stringify({ action }) },
      token
    ),

  addFranchisePartner: (
    token: string,
    payload: {
      franchiseName: string;
      ownerName: string;
      phone: string;
      district: string;
      revenueSharePct: number;
      creditLimitBdt: number;
      monthlyGrossBdt: number;
    }
  ) =>
    apiFetch<{ account: FranchisePartnerAccount; message: string }>(
      '/api/telco-advanced/franchises',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  settleFranchiseAccount: (token: string, id: string) =>
    apiFetch<{ account: FranchisePartnerAccount; message: string }>(
      `/api/telco-advanced/franchises/${encodeURIComponent(id)}/settle`,
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  updateFranchiseCredit: (
    token: string,
    id: string,
    payload: { creditLimitBdt?: number; status?: FranchisePartnerAccount['status'] }
  ) =>
    apiFetch<{ account: FranchisePartnerAccount; message: string }>(
      `/api/telco-advanced/franchises/${encodeURIComponent(id)}/credit`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  addHardwareRmaAsset: (
    token: string,
    payload: {
      serialNo: string;
      macAddress?: string;
      hardwareType: HardwareRmaType;
      vendorName: string;
      model: string;
      purchaseDate: string;
      warrantyMonths: number;
      assignedSubscriberId?: string;
      notes?: string;
    }
  ) =>
    apiFetch<{ asset: HardwareRmaAsset; message: string }>(
      '/api/telco-advanced/rma',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateHardwareRmaStatus: (
    token: string,
    id: string,
    payload: { status: HardwareRmaStatus; assignedSubscriberId?: string; notes?: string }
  ) =>
    apiFetch<{ asset: HardwareRmaAsset; message: string }>(
      `/api/telco-advanced/rma/${encodeURIComponent(id)}/status`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  submitTenantB2bTicket: (
    token: string,
    payload: {
      subject: string;
      category: TenantB2bTicketCategory;
      priority: 'Normal' | 'High' | 'Urgent';
      description: string;
    }
  ) =>
    apiFetch<{ ticket: TenantB2bTicket; message: string }>(
      '/api/telco-advanced/b2b-tickets',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  // --- PUBLIC SINGLE RESELLER / MICRO-ISP ONLINE STOREFRONT ---
  submitSingleResellerOrder: (payload: {
    ispBrandName: string;
    ownerName: string;
    phone: string;
    email?: string;
    cityOrArea: string;
    preferredUsername: string;
    password: string;
    plan: MicroIspPlanTier;
    initialWalletTopUpBdt?: number;
    paymentGateway: 'bKash' | 'Nagad' | 'Rocket' | 'Cash / Bank';
    paymentTrxId: string;
    paymentSenderNumber: string;
  }) =>
    apiFetch<{ order: SingleResellerOrder; message: string }>(
      '/api/public/reseller-store/order',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  checkSingleResellerOrderStatus: (orderNo: string, phone: string) =>
    apiFetch<{
      orderNo: string;
      ispBrandName: string;
      plan: MicroIspPlanTier;
      maxSubscribers: number;
      maxLinemen: number;
      monthlyFeeBdt: number;
      initialWalletTopUpBdt: number;
      totalPayableBdt: number;
      status: SingleResellerOrder['status'];
      provisionedUsername?: string;
      expiresAt?: string;
      loginPath: string;
      updatedAt: string;
    }>(
      `/api/public/reseller-store/order-status?orderNo=${encodeURIComponent(orderNo)}&phone=${encodeURIComponent(phone)}`
    ),

  // --- AUTO-EMAIL DEMO CREDENTIALS (/head & /system) & 1-CLICK SANDBOX LAUNCH ---
  requestDemoAccess: (payload: {
    fullName: string;
    ispCompanyName: string;
    phone: string;
    email: string;
    interestedService: DemoServiceInterest;
    notes?: string;
  }) =>
    apiFetch<{
      request: DemoAccessRequest;
      demoCredentials: {
        headUserId: string;
        systemUserId: string;
        tempPassword: string;
        expiresAt: string;
      };
      emailDeliveryStatus: DemoAccessRequest['emailDeliveryStatus'];
      launchToken: string;
      message: string;
    }>('/api/demo/request-access', { method: 'POST', body: JSON.stringify(payload) }),

  launchDemoSandbox: (launchToken: string, targetPortal: 'system' | 'admin') =>
    apiFetch<AuthSession>('/api/demo/sandbox-launch', {
      method: 'POST',
      body: JSON.stringify({ launchToken, targetPortal }),
    }),

  // --- ADMIN (/head & /system) SINGLE RESELLER SALES DESK ---
  getAdminSingleResellers: (token: string) =>
    apiFetch<SingleResellerDeskPayload>('/api/admin/single-resellers', {}, token),

  directSellAdminSingleReseller: (token: string, payload: DirectSellSingleResellerPayload) =>
    apiFetch<{ order: SingleResellerOrder; account: StaffAccount; message: string }>(
      '/api/admin/single-resellers/direct-sell',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  approveAdminSingleResellerOrder: (
    token: string,
    orderId: string,
    payload: { popId?: string; routerId?: string; overdraftLimitBdt?: number; commissionPct?: number; smsSenderId?: string }
  ) =>
    apiFetch<{ order: SingleResellerOrder; account: StaffAccount; message: string }>(
      `/api/admin/single-resellers/${encodeURIComponent(orderId)}/approve`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  actionAdminSingleResellerOrder: (
    token: string,
    orderId: string,
    payload: { action: 'renew_30d' | 'upgrade_plan' | 'suspend' | 'reactivate' | 'reject'; plan?: MicroIspPlanTier }
  ) =>
    apiFetch<{ order: SingleResellerOrder; account?: StaffAccount; message: string }>(
      `/api/admin/single-resellers/${encodeURIComponent(orderId)}/action`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  // --- NAT LOG SERVER & CYBER CRIME IP TRACER (BTRC / THANA COMPLIANCE) ---
  getNatLogServerOverview: (token: string) =>
    apiFetch<{
      health: NatLogStorageHealth;
      config: NatLogCollectorConfig;
      presets: NatDemoPreset[];
      ispProfile?: IspProfile;
    }>('/api/log-server/overview', {}, token),

  getNatLogs: (
    token: string,
    params: { page?: number; pageSize?: number; search?: string; protocol?: string; publicIp?: string }
  ) => {
    const qs = new URLSearchParams();
    if (params.page) qs.set('page', String(params.page));
    if (params.pageSize) qs.set('pageSize', String(params.pageSize));
    if (params.search) qs.set('search', params.search);
    if (params.protocol && params.protocol !== 'ALL') qs.set('protocol', params.protocol);
    if (params.publicIp) qs.set('publicIp', params.publicIp);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<{
      logs: NatLogEntry[];
      total: number;
      page: number;
      pageSize: number;
      totalPages: number;
    }>(`/api/log-server/logs${suffix}`, {}, token);
  },

  traceNatIncident: (
    token: string,
    payload: {
      incidentTimestampUtc: string;
      timezoneUsed: 'Asia/Dhaka' | 'UTC';
      toleranceMinutes: number;
      publicIp: string;
      sourcePort: number;
      destinationIp?: string;
      requestingAgency?: string;
      caseReference?: string;
    }
  ) =>
    apiFetch<{ result: NatTraceCorrelationResult }>(
      '/api/log-server/trace',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateNatLogConfig: (
    token: string,
    patch: Partial<NatLogCollectorConfig> & { regenerateApiKey?: boolean }
  ) =>
    apiFetch<{
      config: NatLogCollectorConfig;
      health: NatLogStorageHealth;
      message: string;
    }>('/api/log-server/config', { method: 'PUT', body: JSON.stringify(patch) }, token),

  testNatLogBridge: (token: string, collectorUrl?: string) =>
    apiFetch<{
      test: {
        ok: boolean;
        status: 'Online' | 'Offline' | 'Sandbox';
        latencyMs?: number;
        message: string;
      };
      health: NatLogStorageHealth;
    }>(
      '/api/log-server/test-bridge',
      { method: 'POST', body: JSON.stringify(collectorUrl !== undefined ? { collectorUrl } : {}) },
      token
    ),

  // --- UNIVERSAL MULTI-VENDOR FIREWALL & DDOS PROTECTION MANAGER ---
  getFirewallOverview: (token: string, deviceId = 'ALL') =>
    apiFetch<FirewallOverviewPayload>(
      `/api/firewall/overview?deviceId=${encodeURIComponent(deviceId)}`,
      {},
      token
    ),

  saveFirewallDevice: (token: string, payload: SaveFirewallDevicePayload) =>
    apiFetch<{ device: FirewallDevice; overview: FirewallOverviewPayload; message: string }>(
      '/api/firewall/devices',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  deleteFirewallDevice: (token: string, deviceId: string) =>
    apiFetch<{ deleted: boolean; name: string; overview: FirewallOverviewPayload; message: string }>(
      `/api/firewall/devices/${encodeURIComponent(deviceId)}`,
      { method: 'DELETE' },
      token
    ),

  testFirewallDevice: (token: string, deviceId: string) =>
    apiFetch<{
      ok: boolean;
      device: FirewallDevice;
      latencyMs: number;
      firmwareVersion: string;
      capabilities: string[];
      message: string;
      overview: FirewallOverviewPayload;
    }>(`/api/firewall/devices/${encodeURIComponent(deviceId)}/test`, { method: 'POST', body: JSON.stringify({}) }, token),

  updateFirewallDdosShield: (token: string, deviceId: string, config: Partial<DdosShieldConfig>) =>
    apiFetch<{ device: FirewallDevice; overview: FirewallOverviewPayload; message: string }>(
      `/api/firewall/devices/${encodeURIComponent(deviceId)}/shield`,
      { method: 'PUT', body: JSON.stringify(config) },
      token
    ),

  blockFirewallIp: (
    token: string,
    payload: {
      cidr: string;
      targetScope: 'ALL' | string;
      duration: BlacklistDuration;
      reason: BlacklistReason;
    }
  ) =>
    apiFetch<{ entry: FirewallBlacklistEntry; overview: FirewallOverviewPayload; message: string }>(
      '/api/firewall/blacklist',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  extendFirewallBlacklist: (token: string, entryId: string, duration: BlacklistDuration) =>
    apiFetch<{ entry: FirewallBlacklistEntry; overview: FirewallOverviewPayload; message: string }>(
      `/api/firewall/blacklist/${encodeURIComponent(entryId)}/extend`,
      { method: 'PATCH', body: JSON.stringify({ duration }) },
      token
    ),

  unblockFirewallIp: (token: string, entryId: string) =>
    apiFetch<{ removed: boolean; cidr: string; overview: FirewallOverviewPayload; message: string }>(
      `/api/firewall/blacklist/${encodeURIComponent(entryId)}`,
      { method: 'DELETE' },
      token
    ),

  simulateFirewallThreat: (token: string, deviceId = 'ALL') =>
    apiFetch<{ event: FirewallThreatEvent; overview: FirewallOverviewPayload; message: string }>(
      '/api/firewall/threats/simulate',
      { method: 'POST', body: JSON.stringify({ deviceId }) },
      token
    ),

  updateFirewallBridgeConfig: (
    token: string,
    patch: {
      bridgeUrl?: string;
      syslogUdpPort?: number;
      portalWebhookUrl?: string;
      allowInsecureLanTls?: boolean;
      rotateSecret?: boolean;
    }
  ) =>
    apiFetch<{ bridgeConfig: FirewallBridgeConfig; message: string }>(
      '/api/firewall/bridge-config',
      { method: 'PUT', body: JSON.stringify(patch) },
      token
    ),

  testFirewallBridge: (token: string, bridgeUrl?: string) =>
    apiFetch<{
      ok: boolean;
      status: FirewallBridgeConfig['status'];
      latencyMs?: number;
      message: string;
      bridgeConfig: FirewallBridgeConfig;
    }>(
      '/api/firewall/bridge-test',
      { method: 'POST', body: JSON.stringify(bridgeUrl !== undefined ? { bridgeUrl } : {}) },
      token
    ),

  // --- POWERDNS + RPZ (BTRC COMPLIANCE & AD-FREE DNS MANAGER) ---
  getPowerDnsOverview: (token: string) =>
    apiFetch<PowerDnsOverviewPayload>('/api/enterprise-noc/dns/overview', {}, token),

  addPowerDnsRpzDomains: (
    token: string,
    payload: { rawDomains: string; category: RpzCategory; sourceRef?: string }
  ) =>
    apiFetch<{
      added: RpzBlockedDomain[];
      skippedDuplicates: number;
      skippedInvalid: number;
      overview: PowerDnsOverviewPayload;
      message: string;
    }>(
      '/api/enterprise-noc/dns/domains',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  togglePowerDnsRpzDomain: (token: string, id: string) =>
    apiFetch<{ item: RpzBlockedDomain; overview: PowerDnsOverviewPayload; message: string }>(
      `/api/enterprise-noc/dns/domains/${encodeURIComponent(id)}/toggle`,
      { method: 'PATCH', body: JSON.stringify({}) },
      token
    ),

  deletePowerDnsRpzDomain: (token: string, id: string) =>
    apiFetch<{ removed: boolean; domain: string; overview: PowerDnsOverviewPayload; message: string }>(
      `/api/enterprise-noc/dns/domains/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  updateSubscriberDnsTier: (
    token: string,
    subscriberId: string,
    dnsProfile: DnsProfileTier
  ) =>
    apiFetch<{
      updated: { subscriberId: string; userId: string; tier: DnsProfileTier };
      overview: PowerDnsOverviewPayload;
      message: string;
    }>(
      `/api/enterprise-noc/dns/subscribers/${encodeURIComponent(subscriberId)}`,
      { method: 'PATCH', body: JSON.stringify({ dnsProfile }) },
      token
    ),

  // --- LIBREQOS / GAMING PING & BUFFERBLOAT QOE MONITOR ---
  getLibreQosOverview: (token: string) =>
    apiFetch<LibreQosOverviewPayload>('/api/enterprise-noc/qoe/overview', {}, token),

  updateLibreQosNode: (
    token: string,
    nodeId: string,
    patch: {
      qdiscEngine?: LibreQosNodeMetric['qdiscEngine'];
      xdpEnabled?: boolean;
      ceilingDownMbps?: number;
      ceilingUpMbps?: number;
    }
  ) =>
    apiFetch<{ node: LibreQosNodeMetric; overview: LibreQosOverviewPayload; message: string }>(
      `/api/enterprise-noc/qoe/nodes/${encodeURIComponent(nodeId)}`,
      { method: 'PUT', body: JSON.stringify(patch) },
      token
    ),

  probeLibreQos: (token: string, nodeId?: string) =>
    apiFetch<{ overview: LibreQosOverviewPayload; message: string }>(
      '/api/enterprise-noc/qoe/probe',
      { method: 'POST', body: JSON.stringify(nodeId ? { nodeId } : {}) },
      token
    ),

  // --- CARRIER-GRADE ZTP AUTO-ONU (RESELLER / SUB-RESELLER / MAC EXCLUSIVE) ---
  getResellerZtpOverview: (token: string) =>
    apiFetch<ResellerZtpOverviewPayload>('/api/carrier/ztp/overview', {}, token),

  executeResellerZtpProvision: (
    token: string,
    payload: {
      onuId: string;
      orderId?: string;
      partnerTier: ZtpPartnerTier;
      fullName?: string;
      phone?: string;
      address?: string;
      packageId?: string;
      splitterId?: string;
      serviceVlan?: number;
      pppoeHint?: string;
    }
  ) =>
    apiFetch<{
      run: ZtpProvisioningRun;
      subscriber: Subscriber;
      overview: ResellerZtpOverviewPayload;
      message: string;
    }>(
      '/api/carrier/ztp/provision',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  // --- RADIUS COA (RFC 5176) — DYNAMIC TURBO BOOST & WALLED-GARDEN ---
  getRadiusCoaOverview: (token: string) =>
    apiFetch<RadiusCoaOverviewPayload>('/api/carrier/coa/overview', {}, token),

  triggerCoaTurboBoost: (
    token: string,
    payload: {
      subscriberId: string;
      presetKey: CoaPresetKey;
      multiplier?: number;
      durationMinutes?: number;
    }
  ) =>
    apiFetch<{ boost: ActiveCoaBoost; overview: RadiusCoaOverviewPayload; message: string }>(
      '/api/carrier/coa/boost',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  revertCoaTurboBoost: (token: string, boostId: string) =>
    apiFetch<{ boost: ActiveCoaBoost; overview: RadiusCoaOverviewPayload; message: string }>(
      `/api/carrier/coa/revert/${encodeURIComponent(boostId)}`,
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  applyWalledGardenCoa: (
    token: string,
    subscriberId: string,
    action: 'apply' | 'restore'
  ) =>
    apiFetch<{
      outcome: { subscriberId: string; userId: string; inWalledGarden: boolean };
      overview: RadiusCoaOverviewPayload;
      message: string;
    }>(
      '/api/carrier/coa/walled-garden',
      { method: 'POST', body: JSON.stringify({ subscriberId, action }) },
      token
    ),

  updateWalledGardenCoaConfig: (
    token: string,
    patch: Partial<WalledGardenCoaConfig>
  ) =>
    apiFetch<{
      config: WalledGardenCoaConfig;
      overview: RadiusCoaOverviewPayload;
      message: string;
    }>(
      '/api/carrier/coa/walled-garden/config',
      { method: 'PUT', body: JSON.stringify(patch) },
      token
    ),

  // --- PREDICTIVE CAPACITY & BOTTLENECK FORECASTER ---
  getCapacityForecast: (token: string) =>
    apiFetch<CapacityForecastPayload>('/api/carrier/capacity/forecast', {}, token),
};

export interface SingleResellerDeskOrder extends SingleResellerOrder {
  liveSubscriberCount: number;
  liveLinemanCount: number;
  liveWalletBalance: number;
  liveSubscriptionStatus?: 'Active' | 'Expired' | 'Suspended';
}

export interface DirectSellSingleResellerPayload {
  ispBrandName: string;
  ownerName: string;
  phone: string;
  email?: string;
  cityOrArea: string;
  preferredUsername: string;
  password: string;
  plan: MicroIspPlanTier;
  initialWalletTopUpBdt?: number;
  paymentGateway?: 'bKash' | 'Nagad' | 'Rocket' | 'Cash / Bank';
  paymentTrxId?: string;
  popId?: string;
  routerId?: string;
  overdraftLimitBdt?: number;
  commissionPct?: number;
  smsSenderId?: string;
  notes?: string;
}

export interface SingleResellerDeskPayload {
  plans: Record<
    MicroIspPlanTier,
    { maxSubscribers: number; maxLinemen: number; monthlyFeeBdt: number; defaultOverdraftBdt: number }
  >;
  orders: SingleResellerDeskOrder[];
  soldAccounts: Array<StaffAccount & { subscriberCount: number; linemanCount: number }>;
  popStations: PopStation[];
  routers: MikrotikRouter[];
  summary: {
    activeCount: number;
    pendingCount: number;
    mrrBdt: number;
    totalSeatsSold: number;
  };
}

export interface EdgeSecurityConfig {
  cacheEnabled: boolean;
  defaultTtlSeconds: number;
  staleWhileRevalidateSeconds: number;
  gzipEnabled: boolean;
  wafEnabled: boolean;
  botShieldEnabled: boolean;
  strictBotMode: boolean;
  injectionGuardEnabled: boolean;
  exploitPathShieldEnabled: boolean;
  apiRateLimitPerMin: number;
  authRateLimitPer5Min: number;
  publicPostRateLimitPerMin: number;
  autoBanThreshold: number;
  autoBanMinutes: number;
  blockedIps: string[];
  allowlistedIps: string[];
  updatedAt: string;
  updatedBy: string;
}

export interface EdgeSecurityOverviewPayload {
  config: EdgeSecurityConfig;
  telemetry: {
    startedAt: string;
    totalRequestsInspected: number;
    cacheHits: number;
    cacheMisses: number;
    cache304Hits: number;
    cacheInvalidations: number;
    gzipServed: number;
    blockedBots: number;
    blockedExploitProbes: number;
    blockedInjections: number;
    blockedRateLimits: number;
    blockedManualIps: number;
    hitRatioPct: number;
    totalBlocked: number;
    cachedCount: number;
    totalCachedBytes: number;
  };
  cacheEntries: Array<{
    key: string;
    bytes: number;
    gzipBytes: number;
    etag: string;
    hits: number;
    ageSeconds: number;
    ttlRemainingSeconds: number;
  }>;
  activeQuarantines: Array<{
    ip: string;
    strikes: number;
    remainingSeconds: number;
    lastReason: string;
  }>;
  recentEvents: Array<{
    id: string;
    timestamp: string;
    ip: string;
    method: string;
    path: string;
    category:
      | 'Blocked IP'
      | 'Bot Scanner'
      | 'Exploit Probe'
      | 'Rate Limit'
      | 'Auth Brute-Force'
      | 'Injection Guard';
    reason: string;
    userAgent: string;
    action: 'Blocked (403)' | 'Rate Limited (429)' | 'Auto-Quarantined (403)';
  }>;
}

// --- SOFTWARE COMPANY OWNER PORTAL (/master-owner) API ---
export const masterOwnerApi = {
  getSecurityGovernance: (token: string) =>
    apiFetch<MasterSecurityGovernancePayload>('/api/master-owner/security-governance', {}, token),

  updateSecurityGovernancePolicy: (token: string, patch: Partial<SecurityGovernancePolicy>) =>
    apiFetch<{ policy: SecurityGovernancePolicy; governance: MasterSecurityGovernancePayload; message: string }>(
      '/api/master-owner/security-governance/policy',
      { method: 'PUT', body: JSON.stringify(patch) },
      token
    ),

  revokeSecuritySession: (token: string, payload: { jti?: string; panicRevokeAll?: boolean }) =>
    apiFetch<{
      revoked?: boolean;
      revokedCount?: number;
      governance: MasterSecurityGovernancePayload;
      message: string;
    }>(
      '/api/master-owner/security-governance/sessions/revoke',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  unlockLockedAccount: (token: string, accountKey: string) =>
    apiFetch<{ unlocked: boolean; governance: MasterSecurityGovernancePayload; message: string }>(
      '/api/master-owner/security-governance/unlock-account',
      { method: 'POST', body: JSON.stringify({ accountKey }) },
      token
    ),

  createPlatformApiKey: (
    token: string,
    payload: {
      name: string;
      scope: 'read-only' | 'noc-automation' | 'billing-webhook' | 'full-admin';
      validDays: number;
    }
  ) =>
    apiFetch<{
      apiKey: PlatformApiKeyRecord;
      plainKey: string;
      governance: MasterSecurityGovernancePayload;
      message: string;
    }>(
      '/api/master-owner/security-governance/api-keys',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  revokePlatformApiKey: (token: string, id: string) =>
    apiFetch<{ revoked: boolean; governance: MasterSecurityGovernancePayload; message: string }>(
      `/api/master-owner/security-governance/api-keys/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  getCustomRoles: (token: string) =>
    apiFetch<{ customRoles: CustomPanelRole[] }>('/api/master-owner/custom-roles', {}, token),

  createCustomRole: (
    token: string,
    payload: {
      panelScope: RolePanelScope;
      ownerScopeId?: string;
      title: string;
      roleCode?: string;
      department?: string;
      clearanceLevel?: string;
      description?: string;
      basePortalRole?: PortalRole;
      allowedTabs?: string[];
      permissions: string[];
      lockedByMasterOwner?: boolean;
    }
  ) =>
    apiFetch<{ role?: CustomPanelRole; governance: MasterSecurityGovernancePayload; message: string }>(
      '/api/master-owner/custom-roles',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateCustomRole: (
    token: string,
    id: string,
    payload: {
      panelScope?: RolePanelScope;
      title?: string;
      department?: string;
      description?: string;
      lockedByMasterOwner?: boolean;
      permissions?: string[];
      allowedTabs?: string[];
    }
  ) =>
    apiFetch<{ role?: CustomPanelRole; governance: MasterSecurityGovernancePayload; message: string }>(
      `/api/master-owner/custom-roles/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  deleteCustomRole: (token: string, id: string) =>
    apiFetch<{ deleted: boolean; governance: MasterSecurityGovernancePayload; message: string }>(
      `/api/master-owner/custom-roles/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  getEdgeSecurityOverview: (token: string) =>
    apiFetch<EdgeSecurityOverviewPayload>('/api/master-owner/edge-security', {}, token),

  updateEdgeSecurityConfig: (token: string, patch: Partial<EdgeSecurityConfig>) =>
    apiFetch<{ overview: EdgeSecurityOverviewPayload; message: string }>(
      '/api/master-owner/edge-security/config',
      { method: 'PUT', body: JSON.stringify(patch) },
      token
    ).then((res) => {
      invalidateInstantPublicCache();
      return res;
    }),

  purgeEdgeCache: (token: string, prefix?: string) =>
    apiFetch<{ removed: number; overview: EdgeSecurityOverviewPayload; message: string }>(
      '/api/master-owner/edge-security/cache/purge',
      { method: 'POST', body: JSON.stringify({ prefix }) },
      token
    ).then((res) => {
      invalidateInstantPublicCache(prefix);
      return res;
    }),

  warmEdgeCache: (token: string) =>
    apiFetch<{ warmed: number; routes: string[]; overview: EdgeSecurityOverviewPayload; message: string }>(
      '/api/master-owner/edge-security/cache/warm',
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  unbanEdgeIp: (token: string, ip: string) =>
    apiFetch<{ removed: boolean; overview: EdgeSecurityOverviewPayload; message: string }>(
      '/api/master-owner/edge-security/unban',
      { method: 'POST', body: JSON.stringify({ ip }) },
      token
    ),

  clearEdgeEvents: (token: string) =>
    apiFetch<{ overview: EdgeSecurityOverviewPayload; message: string }>(
      '/api/master-owner/edge-security/events/clear',
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),
  getAuthStatus: () =>
    apiFetch<{ needsOwnerSetup: boolean; envConfigured: boolean; vendorCompany: string }>(
      '/api/master-owner/auth/status'
    ),

  setupPasscode: (passcode: string) =>
    apiFetch<MasterOwnerSession>('/api/master-owner/auth/setup', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  login: (passcode: string, totpCode?: string) =>
    apiFetch<MasterOwnerSession>('/api/master-owner/auth/login', {
      method: 'POST',
      body: JSON.stringify({ passcode, totpCode }),
    }),

  get2faStatus: (token: string) =>
    apiFetch<{ enabled: boolean; hasSecret: boolean }>('/api/master-owner/2fa/status', {}, token),

  setup2fa: (token: string) =>
    apiFetch<{ enabled: boolean; secret: string; otpauthUrl: string }>(
      '/api/master-owner/2fa/setup',
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  verify2fa: (token: string, payload: { action: 'enable' | 'disable' | 'rotate'; code?: string }) =>
    apiFetch<{ enabled: boolean; secret?: string; otpauthUrl?: string; message: string }>(
      '/api/master-owner/2fa/verify',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  staffLogin: (username: string, password: string) =>
    apiFetch<MasterOwnerSession>('/api/master-owner/auth/staff-login', {
      method: 'POST',
      body: JSON.stringify({ username, password }),
    }),

  getVendorTeam: (token: string) =>
    apiFetch<{
      staff: VendorStaffMember[];
      activityLogs: VendorTeamActivityRecord[];
      summary: {
        total: number;
        active: number;
        pendingPassword: number;
        locked: number;
        byRole: {
          accounts: number;
          marketing: number;
          installer: number;
          helpdesk: number;
        };
      };
    }>('/api/master-owner/vendor-team', {}, token),

  createVendorStaff: (
    token: string,
    payload: {
      teamRole: VendorStaffRole;
      customRoleId?: string;
      username: string;
      fullName: string;
      phone?: string;
      email?: string;
      password: string;
    }
  ) =>
    apiFetch<{ member: VendorStaffMember; message: string }>(
      '/api/master-owner/vendor-team',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  resetVendorStaffPassword: (token: string, id: string, password: string) =>
    apiFetch<{ member: VendorStaffMember; message: string }>(
      `/api/master-owner/vendor-team/${id}/password`,
      { method: 'PATCH', body: JSON.stringify({ password }) },
      token
    ),

  toggleVendorStaffStatus: (token: string, id: string, active: boolean) =>
    apiFetch<{ member: VendorStaffMember; message: string }>(
      `/api/master-owner/vendor-team/${id}/status`,
      { method: 'PATCH', body: JSON.stringify({ active }) },
      token
    ),

  deleteVendorStaff: (token: string, id: string) =>
    apiFetch<{ deleted: boolean; message: string }>(
      `/api/master-owner/vendor-team/${id}`,
      { method: 'DELETE' },
      token
    ),

  getVendorAccountsOrders: (token: string) =>
    apiFetch<{
      orders: SaasLicenseOrderRecord[];
      invoices: SaasSubscriptionInvoice[];
      tenants: Array<{
        id: string;
        companyName: string;
        customDomain: string;
        plan: SaasPlan;
        monthlyFeeBdt: number;
        billingCycle: 'Monthly' | 'Annual' | 'Lifetime';
        licenseStatus: TenantLicenseStatus;
        expiryDate: string;
        contactPhone: string;
      }>;
      summary: {
        totalOrders: number;
        pendingVerification: number;
        verifiedOrders: number;
        orderValueBdt: number;
        activeTenantMrrBdt: number;
      };
    }>('/api/master-owner/vendor-accounts/orders', {}, token),

  updateVendorAccountsOrderStatus: (
    token: string,
    id: string,
    status: 'Pending Verification' | 'Payment Verified' | 'Provisioned' | 'Cancelled'
  ) =>
    apiFetch<{
      order: SaasLicenseOrderRecord;
      provisionedTenant?: TenantOrganization;
      issuedLicense?: IssuedLicenseKey;
      onboardingJob?: VendorOnboardingJob;
      message: string;
    }>(
      `/api/master-owner/vendor-accounts/orders/${id}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token
    ),

  getVendorOnboarding: (token: string) =>
    apiFetch<{
      jobs: VendorOnboardingJob[];
      summary: {
        total: number;
        scheduled: number;
        inProgress: number;
        completed: number;
      };
    }>('/api/master-owner/vendor-onboarding', {}, token),

  createVendorOnboarding: (
    token: string,
    payload: {
      tenantCompany: string;
      customDomain?: string;
      contactName?: string;
      contactPhone: string;
      planName?: string;
      assignedTo?: string;
      notes?: string;
    }
  ) =>
    apiFetch<{ job: VendorOnboardingJob; message: string }>(
      '/api/master-owner/vendor-onboarding',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateVendorOnboarding: (
    token: string,
    id: string,
    payload: {
      checklist?: Partial<VendorOnboardingChecklist>;
      notes?: string;
      assignedTo?: string;
    }
  ) =>
    apiFetch<{ job: VendorOnboardingJob; message: string }>(
      `/api/master-owner/vendor-onboarding/${id}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  getVendorHelpdesk: (token: string) =>
    apiFetch<{
      tickets: VendorHelpdeskTicket[];
      summary: {
        total: number;
        open: number;
        inProgress: number;
        waiting: number;
        resolved: number;
        critical: number;
      };
    }>('/api/master-owner/vendor-helpdesk', {}, token),

  createVendorHelpdesk: (
    token: string,
    payload: {
      tenantCompany: string;
      contactName?: string;
      contactPhone?: string;
      category: VendorHelpdeskCategory;
      priority: VendorHelpdeskPriority;
      subject: string;
    }
  ) =>
    apiFetch<{ ticket: VendorHelpdeskTicket; message: string }>(
      '/api/master-owner/vendor-helpdesk',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  replyVendorHelpdesk: (token: string, id: string, message: string) =>
    apiFetch<{ ticket: VendorHelpdeskTicket; message: string }>(
      `/api/master-owner/vendor-helpdesk/${id}/reply`,
      { method: 'POST', body: JSON.stringify({ message }) },
      token
    ),

  updateVendorHelpdeskStatus: (token: string, id: string, status: VendorHelpdeskStatus) =>
    apiFetch<{ ticket: VendorHelpdeskTicket; message: string }>(
      `/api/master-owner/vendor-helpdesk/${id}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token
    ),

  getOverview: (token: string) =>
    apiFetch<MasterOwnerOverview>('/api/master-owner/overview', {}, token),

  createTenant: (
    token: string,
    payload: {
      companyName: string;
      customDomain: string;
      logoUrl?: string;
      logoMonogram?: string;
      primaryColor: string;
      plan: SaasPlan;
      monthlyFeeBdt: number;
      billingCycle: 'Monthly' | 'Annual' | 'Lifetime';
      lifetimeFeeBdt?: number;
      maxOnuLimit: number;
      licenseStatus?: TenantLicenseStatus;
      expiryDate: string;
      serverIp: string;
      contactName?: string;
      contactEmail?: string;
      contactPhone?: string;
      notes?: string;
    }
  ) =>
    apiFetch<{ tenant: TenantOrganization; issuedLicense?: IssuedLicenseKey; overview: MasterOwnerOverview }>(
      '/api/master-owner/tenants',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateTenant: (token: string, id: string, payload: Partial<TenantOrganization>) =>
    apiFetch<{
      tenant: TenantOrganization;
      overview: MasterOwnerOverview;
      activeTenant: TenantBrandPublic;
    }>(`/api/master-owner/tenants/${id}`, { method: 'PUT', body: JSON.stringify(payload) }, token),

  switchTenantStatus: (token: string, id: string, status: TenantLicenseStatus) =>
    apiFetch<{
      tenant: TenantOrganization;
      overview: MasterOwnerOverview;
      activeTenant: TenantBrandPublic;
      message: string;
    }>(
      `/api/master-owner/tenants/${id}/status`,
      { method: 'POST', body: JSON.stringify({ status }) },
      token
    ),

  setActiveTenant: (token: string, tenantId: string) =>
    apiFetch<{
      activeTenant: TenantBrandPublic;
      overview: MasterOwnerOverview;
      message: string;
    }>(
      '/api/master-owner/active-tenant',
      { method: 'POST', body: JSON.stringify({ tenantId }) },
      token
    ),

  unlockOwnerIspUnlimited: (token: string, tenantId?: string) =>
    apiFetch<{
      tenant: TenantOrganization;
      activeTenant: TenantBrandPublic;
      overview: MasterOwnerOverview;
      message: string;
    }>(
      '/api/master-owner/owner-isp/unlock-all',
      { method: 'POST', body: JSON.stringify({ tenantId }) },
      token
    ),

  openPortalBridge: (
    token: string,
    targetPortal:
      | 'head'
      | 'admin'
      | 'noc'
      | 'accounts'
      | 'marketing'
      | 'reseller'
      | 'callcenter'
      | 'engineer'
      | 'staff-erp'
      | 'client'
      | 'iig'
  ) =>
    apiFetch<{
      targetPortal:
        | 'head'
        | 'admin'
        | 'noc'
        | 'accounts'
        | 'marketing'
        | 'reseller'
        | 'callcenter'
        | 'engineer'
        | 'staff-erp'
        | 'client'
        | 'iig';
      token: string;
      actorName: string;
      employeeCode: string;
      role?: PortalRole;
      actorId?: string;
      userId?: string;
      initialNav?: string;
      permissions?: StaffPermission[];
      activeTenant?: TenantBrandPublic;
      message: string;
    }>(
      '/api/master-owner/open-portal-bridge',
      { method: 'POST', body: JSON.stringify({ targetPortal }) },
      token
    ),

  getSystemHealth: (token: string) =>
    apiFetch<{
      status: string;
      checkedAt: string;
      uptimeSeconds: number;
      memoryRssMb: number;
      memoryHeapMb: number;
      totalStorageKb: number;
      counts: {
        tenants: number;
        activeTenants: number;
        graceTenants: number;
        suspendedTenants: number;
        subscribers: number;
        staff: number;
        licenseKeys: number;
        openTickets: number;
      };
      files: Array<{ name: string; sizeKb: number; updatedAt: string; exists: boolean }>;
    }>('/api/master-owner/system-health', {}, token),

  exportSystemBackup: (token: string) =>
    apiFetch<{
      schemaVersion: string;
      exportedAt: string;
      exportedBy: string;
      vendorCompany: string;
      ispState: Record<string, unknown>;
    }>('/api/master-owner/backups/export', {}, token),

  restoreSystemBackup: (token: string, snapshot: Record<string, unknown>) =>
    apiFetch<{
      message: string;
      overview: MasterOwnerOverview;
      activeTenant: TenantBrandPublic;
    }>(
      '/api/master-owner/backups/restore',
      { method: 'POST', body: JSON.stringify({ snapshot }) },
      token
    ),

  generateLicenseKey: (
    token: string,
    payload: {
      tenantId?: string;
      tenantName?: string;
      boundDomain: string;
      boundServerIp: string;
      plan: SaasPlan;
      maxOnuLimit: number;
      expiresAt: string;
    }
  ) =>
    apiFetch<{ license: IssuedLicenseKey; overview: MasterOwnerOverview }>(
      '/api/master-owner/licenses/generate',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  verifyLicenseKey: (
    token: string,
    payload: { licenseKey: string; domain: string; serverIp: string }
  ) =>
    apiFetch<{
      valid: boolean;
      reason: string;
      record?: {
        tenantName: string;
        plan: SaasPlan;
        boundDomain: string;
        boundServerIp: string;
        maxOnuLimit: number;
        expiresAt: string;
      };
    }>('/api/master-owner/licenses/verify', { method: 'POST', body: JSON.stringify(payload) }, token),

  toggleRevokeLicenseKey: (token: string, id: string, revoked: boolean) =>
    apiFetch<{ license: IssuedLicenseKey; overview: MasterOwnerOverview }>(
      `/api/master-owner/licenses/${id}/revoke`,
      { method: 'POST', body: JSON.stringify({ revoked }) },
      token
    ),

  createDemoTrial: (
    token: string,
    payload: {
      prospectCompany: string;
      contactName: string;
      contactEmail?: string;
      customDomain?: string;
      primaryColor: string;
      logoMonogram?: string;
      plan: SaasPlan;
    }
  ) =>
    apiFetch<{ demo: DemoTrialLink; overview: MasterOwnerOverview }>(
      '/api/master-owner/demos',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  toggleRevokeDemoTrial: (token: string, id: string, revoked: boolean) =>
    apiFetch<{ demo: DemoTrialLink; overview: MasterOwnerOverview }>(
      `/api/master-owner/demos/${id}/revoke`,
      { method: 'POST', body: JSON.stringify({ revoked }) },
      token
    ),

  getGrowthControl: (token: string) =>
    apiFetch<{
      featureFlags: FeatureFlagsConfig;
      expansionRoiScenarios: PopExpansionScenario[];
    }>('/api/master-owner/growth', {}, token),

  updateFeatureFlags: (token: string, payload: Partial<FeatureFlagsConfig>) =>
    apiFetch<{ featureFlags: FeatureFlagsConfig; message: string }>(
      '/api/master-owner/feature-flags',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  saveRoiScenario: (
    token: string,
    payload: {
      popProposedName: string;
      district: string;
      capexBdt: number;
      monthlyOpexBdt: number;
      avgArpuBdt: number;
      targetSubscribers12m: number;
    }
  ) =>
    apiFetch<{ scenario: PopExpansionScenario; message: string }>(
      '/api/master-owner/roi-scenarios',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  // --- MASTER OWNER SAAS SALES, CRM, INVOICING, AFFILIATES & ONBOARDING ---
  getSalesSuite: (token: string) =>
    apiFetch<{
      featureFlags: FeatureFlagsConfig;
      vendorCompany: string;
      tenants: TenantOrganization[];
      saasProspectLeads: SaasProspectLead[];
      tenantModuleMatrix: Record<string, Record<TenantAddonModuleKey, boolean>>;
      saasSubscriptionInvoices: SaasSubscriptionInvoice[];
      channelPartners: ChannelPartnerRecord[];
      tenantOnboardingPlans: TenantOnboardingPlan[];
    }>('/api/master-owner/sales-suite', {}, token),

  createProspect: (
    token: string,
    payload: {
      ispCompanyName: string;
      contactName: string;
      contactPhone: string;
      contactEmail?: string;
      cityOrDivision: string;
      estimatedOnus: number;
      popCount: number;
      recommendedPlan?: SaasPlan;
      quotedMonthlyBdt?: number;
      referralPartnerCode?: string;
      notes?: string;
    }
  ) =>
    apiFetch<{ lead: SaasProspectLead; message: string }>(
      '/api/master-owner/prospects',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateProspect: (
    token: string,
    id: string,
    payload: { stage?: SaasLeadStage; quotedMonthlyBdt?: number; notes?: string }
  ) =>
    apiFetch<{ lead: SaasProspectLead; message: string }>(
      `/api/master-owner/prospects/${id}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  deleteProspect: (token: string, id: string) =>
    apiFetch<{ deleted: boolean; message: string }>(
      `/api/master-owner/prospects/${id}`,
      { method: 'DELETE' },
      token
    ),

  logProspectPitch: (token: string, id: string) =>
    apiFetch<{ lead: SaasProspectLead; message: string }>(
      `/api/master-owner/prospects/${id}/pitch`,
      { method: 'POST' },
      token
    ),

  updateTenantModules: (
    token: string,
    tenantId: string,
    payload: Partial<Record<TenantAddonModuleKey, boolean>>
  ) =>
    apiFetch<{ tenantId: string; modules: Record<TenantAddonModuleKey, boolean>; message: string }>(
      `/api/master-owner/tenants/${tenantId}/modules`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  createSaasInvoice: (
    token: string,
    payload: {
      tenantId: string;
      tenantName?: string;
      plan?: SaasPlan;
      billingPeriod: string;
      baseAmountBdt: number;
      dueDate?: string;
    }
  ) =>
    apiFetch<{ invoice: SaasSubscriptionInvoice; message: string }>(
      '/api/master-owner/invoices',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateSaasInvoiceStatus: (
    token: string,
    id: string,
    status: 'Paid' | 'Unpaid' | 'Grace Period'
  ) =>
    apiFetch<{ invoice: SaasSubscriptionInvoice; message: string }>(
      `/api/master-owner/invoices/${id}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token
    ),

  createChannelPartner: (
    token: string,
    payload: { partnerName: string; companyOrRole: string; phone: string; commissionPct: number }
  ) =>
    apiFetch<{ partner: ChannelPartnerRecord; message: string }>(
      '/api/master-owner/partners',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  logPartnerDeal: (token: string, id: string, dealValueBdt: number) =>
    apiFetch<{ partner: ChannelPartnerRecord; message: string }>(
      `/api/master-owner/partners/${id}/deal`,
      { method: 'POST', body: JSON.stringify({ dealValueBdt }) },
      token
    ),

  logPartnerPayout: (token: string, id: string, amountBdt: number) =>
    apiFetch<{ partner: ChannelPartnerRecord; message: string }>(
      `/api/master-owner/partners/${id}/payout`,
      { method: 'POST', body: JSON.stringify({ amountBdt }) },
      token
    ),

  createOnboardingPlan: (
    token: string,
    payload: {
      tenantId?: string;
      tenantName: string;
      customDomain: string;
      assignedEngineer: string;
      goLiveTargetDate: string;
    }
  ) =>
    apiFetch<{ plan: TenantOnboardingPlan; message: string }>(
      '/api/master-owner/onboarding',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  toggleOnboardingStep: (token: string, id: string, stepKey: string) =>
    apiFetch<{ plan: TenantOnboardingPlan; message: string }>(
      `/api/master-owner/onboarding/${id}/toggle-step`,
      { method: 'POST', body: JSON.stringify({ stepKey }) },
      token
    ),

  getB2bSupportOverage: (token: string) =>
    apiFetch<{
      featureFlags: FeatureFlagsConfig;
      tenantB2bTickets: TenantB2bTicket[];
      overageAlerts: TenantOverageAlertItem[];
    }>('/api/master-owner/b2b-support-overage', {}, token),

  updateB2bTicket: (
    token: string,
    id: string,
    payload: { status?: 'Open' | 'In Progress' | 'Resolved'; vendorReply?: string }
  ) =>
    apiFetch<{ ticket: TenantB2bTicket; message: string }>(
      `/api/master-owner/b2b-tickets/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  issueTenantOverageInvoice: (token: string, tenantId: string, baseAmountBdt?: number) =>
    apiFetch<{ invoice: SaasSubscriptionInvoice; message: string }>(
      `/api/master-owner/overage-invoice/${encodeURIComponent(tenantId)}`,
      { method: 'POST', body: JSON.stringify({ baseAmountBdt }) },
      token
    ),

  // --- MASTER OWNER SINGLE RESELLER SALES DESK ---
  getSingleResellers: (token: string) =>
    apiFetch<SingleResellerDeskPayload>('/api/master-owner/single-resellers', {}, token),

  directSellSingleReseller: (token: string, payload: DirectSellSingleResellerPayload) =>
    apiFetch<{ order: SingleResellerOrder; account: StaffAccount; message: string }>(
      '/api/master-owner/single-resellers/direct-sell',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  approveSingleResellerOrder: (
    token: string,
    orderId: string,
    payload: { popId?: string; routerId?: string; overdraftLimitBdt?: number; commissionPct?: number; smsSenderId?: string }
  ) =>
    apiFetch<{ order: SingleResellerOrder; account: StaffAccount; message: string }>(
      `/api/master-owner/single-resellers/${encodeURIComponent(orderId)}/approve`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  actionSingleResellerOrder: (
    token: string,
    orderId: string,
    payload: { action: 'renew_30d' | 'upgrade_plan' | 'suspend' | 'reactivate' | 'reject'; plan?: MicroIspPlanTier }
  ) =>
    apiFetch<{ order: SingleResellerOrder; account?: StaffAccount; message: string }>(
      `/api/master-owner/single-resellers/${encodeURIComponent(orderId)}/action`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  // --- MASTER OWNER DEMO LEADS & SERVICE REQUESTS ---
  getDemoLeads: (token: string) =>
    apiFetch<{
      requests: DemoAccessRequest[];
      summary: { total: number; activeDemos: number; contacted: number; converted: number };
    }>('/api/master-owner/demo-leads', {}, token),

  updateDemoLead: (
    token: string,
    id: string,
    payload: { status?: DemoAccessRequest['status']; notes?: string }
  ) =>
    apiFetch<{ request: DemoAccessRequest; message: string }>(
      `/api/master-owner/demo-leads/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  // --- PER-TENANT LICENSING SWITCHBOARD & CUSTOMIZABLE APPROVAL CHAIN BUILDER ---
  getTenantLicensing: (token: string) =>
    apiFetch<{
      activeTenantId: string;
      moduleCatalog: Record<TenantCoreModuleKey, { label: string; monthlyBdt: number; desc: string }>;
      profiles: Record<string, TenantLicensingProfile>;
    }>('/api/master-owner/tenant-licensing', {}, token),

  updateTenantLicensing: (
    token: string,
    tenantId: string,
    payload: {
      modules?: Record<TenantCoreModuleKey, boolean>;
      approvalChain?: ApprovalChainStepConfig[];
      syncMonthlyFee?: boolean;
    }
  ) =>
    apiFetch<{ profile: TenantLicensingProfile; tenant: TenantOrganization; message: string }>(
      `/api/master-owner/tenants/${encodeURIComponent(tenantId)}/licensing`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  // --- MASTER OWNER IIG <-> HEAD PORTAL PACKAGE, DEMO & ACCESS CONTROL ---
  getIigAccessControl: (token: string) =>
    apiFetch<{
      policy: import('../types').IigHeadBridgePolicy;
      grants: import('../types').IigTenantAccessGrant[];
      requests: import('../types').IigPackageAccessRequest[];
      tenants: Array<{
        id: string;
        companyName: string;
        customDomain: string;
        plan: SaasPlan;
        licenseStatus: TenantLicenseStatus;
        isActive: boolean;
      }>;
    }>('/api/master-owner/iig-access', {}, token),

  updateIigAccessPolicy: (
    token: string,
    payload: Partial<{
      allowIigToHeadAccess: boolean;
      allowHeadToRequestIig: boolean;
      allowHeadInstantDemo: boolean;
      defaultDemoDays: number;
      iigMonthlyPackageBdt: number;
    }>
  ) =>
    apiFetch<{
      policy: import('../types').IigHeadBridgePolicy;
      message: string;
    }>(
      '/api/master-owner/iig-access/policy',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  updateTenantIigGrant: (
    token: string,
    tenantId: string,
    payload: Partial<{
      iigPackageStatus: import('../types').IigPortalAccessStatus;
      headAccessFromIig: import('../types').IigPortalAccessStatus;
      packageTier: string;
      monthlyFeeBdt: number;
      demoDays: number;
    }>
  ) =>
    apiFetch<{
      grant: import('../types').IigTenantAccessGrant;
      grants: import('../types').IigTenantAccessGrant[];
      message: string;
    }>(
      `/api/master-owner/iig-access/tenants/${encodeURIComponent(tenantId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  decideIigPackageRequest: (
    token: string,
    id: string,
    payload: {
      action: 'approve-active' | 'activate-demo' | 'reject' | 'expire';
      demoDays?: number;
      masterOwnerNotes?: string;
    }
  ) =>
    apiFetch<{
      request: import('../types').IigPackageAccessRequest;
      grant: import('../types').IigTenantAccessGrant;
      requests: import('../types').IigPackageAccessRequest[];
      grants: import('../types').IigTenantAccessGrant[];
      message: string;
    }>(
      `/api/master-owner/iig-access/requests/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),
};

export const staffErpApi = {
  createDemoSession: () =>
    apiFetch<{ token: string; role: PortalRole; actorId: string; actorName: string; employeeCode: string }>(
      '/api/staff-erp/demo-session',
      { method: 'POST' }
    ),

  getWorkspace: (token: string) =>
    apiFetch<StaffErpWorkspacePayload>('/api/staff-erp/workspace', {}, token),

  checkIn: (
    token: string,
    payload: { employeeId: string; geoLat: number; geoLng: number; locationLabel: string; workMode: 'Office POP' | 'Field Site' }
  ) =>
    apiFetch<{ record: ErpAttendanceRecord; message: string }>(
      '/api/staff-erp/attendance/check-in',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  checkOut: (token: string, employeeId: string, adminPin?: string) =>
    apiFetch<{ record: ErpAttendanceRecord; message: string }>(
      '/api/staff-erp/attendance/check-out',
      { method: 'POST', body: JSON.stringify({ employeeId, adminPin }) },
      token
    ),

  createWorkLog: (
    token: string,
    payload: { employeeId: string; date: string; summary: string; tasksCompleted: string; hoursSpent: number }
  ) =>
    apiFetch<{ workLog: ErpDailyWorkLog; message: string }>(
      '/api/staff-erp/work-logs',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  verifyWorkLog: (token: string, id: string, payload: { verifierName: string; remarks: string }) =>
    apiFetch<{ workLog: ErpDailyWorkLog; message: string }>(
      `/api/staff-erp/work-logs/${encodeURIComponent(id)}/verify`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  createLeave: (
    token: string,
    payload: {
      employeeId: string;
      leaveType: ErpLeaveRequest['leaveType'];
      fromDate: string;
      toDate: string;
      reason: string;
    }
  ) =>
    apiFetch<{ leave: ErpLeaveRequest; message: string }>(
      '/api/staff-erp/leaves',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  decideLeave: (token: string, id: string, status: 'Approved' | 'Declined', decidedBy: string) =>
    apiFetch<{ leave: ErpLeaveRequest; message: string }>(
      `/api/staff-erp/leaves/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify({ status, decidedBy }) },
      token
    ),

  createInstallation: (
    token: string,
    payload: Partial<ErpInstallationTask> & { subscriberName: string; address: string }
  ) =>
    apiFetch<{ installation: ErpInstallationTask; message: string }>(
      '/api/staff-erp/installations',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateInstallation: (
    token: string,
    id: string,
    payload: Partial<ErpInstallationTask> & { submitSignOff?: boolean }
  ) =>
    apiFetch<{ installation: ErpInstallationTask; approvalRequest?: ErpApprovalRequest; message: string }>(
      `/api/staff-erp/installations/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  createApprovalRequest: (
    token: string,
    payload: {
      voucherType: ErpVoucherType;
      title: string;
      description: string;
      employeeId: string;
      requestedAmountBdt: number;
      attachmentRef?: string;
      travelFrom?: string;
      travelTo?: string;
      distanceKm?: number;
    }
  ) =>
    apiFetch<{ request: ErpApprovalRequest; message: string }>(
      '/api/staff-erp/requests',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  decideApprovalRequest: (
    token: string,
    id: string,
    payload: {
      stepIndex?: number;
      action: 'approve' | 'return' | 'override';
      approverName: string;
      remarks?: string;
      adjustedAmountBdt?: number;
    }
  ) =>
    apiFetch<{ request: ErpApprovalRequest; message: string }>(
      `/api/staff-erp/requests/${encodeURIComponent(id)}/decide`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  bulkApproveDgm: (token: string, approverName: string) =>
    apiFetch<{ approvedCount: number; message: string }>(
      '/api/staff-erp/requests/bulk-approve',
      { method: 'POST', body: JSON.stringify({ approverName }) },
      token
    ),

  disburseRequest: (token: string, id: string, channel: ErpDisbursementChannel, disbursedBy: string) =>
    apiFetch<{ request: ErpApprovalRequest; ledgerEntry: ErpEmployeeLedgerEntry; message: string }>(
      `/api/staff-erp/requests/${encodeURIComponent(id)}/disburse`,
      { method: 'POST', body: JSON.stringify({ channel, disbursedBy }) },
      token
    ),
};

export interface SmartAttendanceContextPayload {
  clientIp: string;
  serverTimeIso: string;
  serverTimeDisplay: string;
  vpnWarning: boolean;
  ipCheck: {
    allowed: boolean;
    clientIp: string;
    matchedRule: string | null;
    vpnWarning: boolean;
    reason: string;
  };
  employees: Array<{
    id: string;
    employeeCode: string;
    fullName: string;
    designation: string;
    department: string;
    email: string;
    popLocation: string;
    assignedPopId?: string;
    dutyShift?: string;
    allowedIps: string[];
    allowedWebAttendance: boolean;
    monthlyBaseSalaryBdt: number;
  }>;
  punches: ErpWebPunchRecord[];
}

export interface MonthlyAttendancePayload {
  employee: {
    id: string;
    employeeCode: string;
    fullName: string;
    designation: string;
    department: string;
    popLocation: string;
    dutyShift?: string;
    monthlyBaseSalaryBdt: number;
  };
  month: string;
  rows: ErpMonthlyAttendanceDayRow[];
  summary: ErpMonthlyAttendanceSummary;
  autoSalary: ErpAutoSalaryEstimate;
  requests: ErpAttendanceRequest[];
  canApprove: boolean;
}

export interface PopAttendancePayload {
  popId: string;
  popName: string;
  month: string;
  fallbackApplied: boolean;
  staffCount: number;
  totalEstimatedSalaryBdt: number;
  staffSummaries: Array<{
    employeeId: string;
    employeeCode: string;
    fullName: string;
    designation: string;
    popLocation: string;
    summary: ErpMonthlyAttendanceSummary;
    autoSalary: ErpAutoSalaryEstimate;
    recentPunches: ErpWebPunchRecord[];
  }>;
  punchFeed: ErpWebPunchRecord[];
}

export const smartAttendanceApi = {
  getContext: (token: string, employeeId?: string, filterEmployeeId?: string) => {
    const qs = new URLSearchParams();
    if (employeeId) qs.set('employeeId', employeeId);
    if (filterEmployeeId) qs.set('filterEmployeeId', filterEmployeeId);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return apiFetch<SmartAttendanceContextPayload>(`/api/abx/attendance/context${suffix}`, {}, token);
  },

  submitPunch: (
    token: string,
    payload: {
      employeeId: string;
      photoDataUrl: string;
      geoLat: number;
      geoLng: number;
      locationLabel?: string;
    }
  ) =>
    apiFetch<{ punch: ErpWebPunchRecord; message: string }>(
      '/api/abx/attendance/punch',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  processPunch: (
    token: string,
    id: string,
    payload: { status: 'Processed' | 'Flagged'; notes?: string }
  ) =>
    apiFetch<{ punch: ErpWebPunchRecord; message: string }>(
      `/api/abx/attendance/punches/${encodeURIComponent(id)}/process`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  getMonthlySheet: (token: string, employeeId: string, month: string) =>
    apiFetch<MonthlyAttendancePayload>(
      `/api/abx/attendance/monthly?employeeId=${encodeURIComponent(employeeId)}&month=${encodeURIComponent(month)}`,
      {},
      token
    ),

  createRequest: (
    token: string,
    payload: {
      employeeId: string;
      requestType: ErpAttendanceRequestType;
      targetDate: string;
      endDate?: string;
      requestedInTime?: string;
      requestedOutTime?: string;
      location?: string;
      reason: string;
    }
  ) =>
    apiFetch<{ request: ErpAttendanceRequest; message: string }>(
      '/api/abx/attendance/requests',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  decideRequest: (token: string, id: string, status: 'Approved' | 'Rejected') =>
    apiFetch<{ request: ErpAttendanceRequest; message: string }>(
      `/api/abx/attendance/requests/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token
    ),

  getPopAttendance: (token: string, popId: string, month: string) =>
    apiFetch<PopAttendancePayload>(
      `/api/pop/${encodeURIComponent(popId)}/attendance?month=${encodeURIComponent(month)}`,
      {},
      token
    ),

  runAutoPayroll: (token: string, month: string) =>
    apiFetch<{
      month: string;
      processedCount: number;
      totalNetPayableBdt: number;
      totalAttendanceDeductionBdt: number;
      staffPayroll: StaffAttendancePayroll[];
      message: string;
    }>('/api/hrms/payroll/run', { method: 'POST', body: JSON.stringify({ month }) }, token),
};

export interface AccountsOverviewPayload {
  approvalChain: ApprovalChainStepConfig[];
  kpis: {
    cashBalanceBdt: number;
    todayCashInBdt: number;
    todayCashOutBdt: number;
    awaitingAccountApproval: number;
    readyToDisburse: number;
    totalUnpaidDueBdt: number;
    totalPayrollPendingBdt: number;
    totalUpstreamPendingBdt: number;
  };
  approvalRequests: ErpApprovalRequest[];
  employees: ErpEmployeeProfile[];
  ledgerEntries: ErpEmployeeLedgerEntry[];
  departmentBudgets: ErpDepartmentBudget[];
  cashBook: ErpCashBookEntry[];
}

export const accountsApi = {
  getOverview: (token: string) =>
    apiFetch<AccountsOverviewPayload>('/api/accounts/overview', {}, token),

  addCashEntry: (
    token: string,
    payload: {
      type: 'Cash In' | 'Cash Out';
      category: ErpCashBookEntry['category'];
      channel: ErpCashBookEntry['channel'];
      amountBdt: number;
      refNo?: string;
      particulars: string;
    }
  ) =>
    apiFetch<{ entry: ErpCashBookEntry; cashBalanceBdt: number }>(
      '/api/accounts/cash-entries',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
};

export const migrationApi = {
  getState: (token: string) =>
    apiFetch<{ state: ExpressMigrationState }>('/api/migration/state', {}, token),

  updateConfig: (
    token: string,
    payload: {
      ispName?: string;
      legacyVendor?: MigrationVendorType;
      currentStep?: 1 | 2 | 3 | 4;
      legacyRadiusIp?: string;
      portalRadiusIp?: string;
      legacyRadiusAuthPort?: number;
      legacyRadiusAcctPort?: number;
      toggleChecklistKey?: string;
    }
  ) =>
    apiFetch<{ state: ExpressMigrationState; message: string }>(
      '/api/migration/config',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  runBulkImport: (
    token: string,
    payload: {
      sourceFormat?: string;
      csvText?: string;
      estimatedSubscribers?: number;
      packagesCount?: number;
      oltsCount?: number;
    }
  ) =>
    apiFetch<{ state: ExpressMigrationState; message: string }>(
      '/api/migration/bulk-import',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  captureSnapshot: (token: string) =>
    apiFetch<{ state: ExpressMigrationState; message: string }>(
      '/api/migration/snapshot',
      { method: 'POST', body: JSON.stringify({}) },
      token
    ),

  setParallelRun: (token: string, payload: { enabled: boolean; windowDays?: number }) =>
    apiFetch<{ state: ExpressMigrationState; message: string }>(
      '/api/migration/parallel-run',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  fixDiscrepancy: (token: string, payload: { discrepancyId?: string; fixAll?: boolean }) =>
    apiFetch<{ state: ExpressMigrationState; fixedCount: number; message: string }>(
      '/api/migration/reconcile/fix',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  syncPppoeSessions: (
    token: string,
    payload: { sessionId?: string; syncAll?: boolean; routerName?: string }
  ) =>
    apiFetch<{ state: ExpressMigrationState; syncedCount: number; message: string }>(
      '/api/migration/reconcile/pppoe-sync',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  reconcileMfsTransactions: (
    token: string,
    payload: { transactionId?: string; syncAll?: boolean; channel?: 'bKash' | 'Nagad' }
  ) =>
    apiFetch<{ state: ExpressMigrationState; reconciledCount: number; message: string }>(
      '/api/migration/reconcile/mfs-sync',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  importLegacyMfsCsv: (token: string, payload: { csvText: string; date?: string }) =>
    apiFetch<{
      state: ExpressMigrationState;
      importedCount: number;
      duplicatesSkipped: number;
      message: string;
    }>(
      '/api/migration/reconcile/mfs-import',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  runDeltaSync: (token: string, payload?: { sourceLabel?: string; deltaCsv?: string }) =>
    apiFetch<{ state: ExpressMigrationState; deltaEntry: MigrationDeltaLogEntry; message: string }>(
      '/api/migration/delta-sync',
      { method: 'POST', body: JSON.stringify(payload || {}) },
      token
    ),

  decommissionLegacy: (token: string) =>
    apiFetch<{ state: ExpressMigrationState; message: string }>(
      '/api/migration/decommission',
      { method: 'POST', body: JSON.stringify({ confirmSignOff: true }) },
      token
    ),

  triggerRollback: (token: string, payload: { confirmPhrase: string; reason: string }) =>
    apiFetch<{ state: ExpressMigrationState; event: MigrationRollbackEvent; message: string }>(
      '/api/migration/rollback',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  resumeCutover: (token: string, note?: string) =>
    apiFetch<{ state: ExpressMigrationState; event: MigrationRollbackEvent; message: string }>(
      '/api/migration/resume-cutover',
      { method: 'POST', body: JSON.stringify({ note }) },
      token
    ),
};

export const bngApi = {
  listNodes: (token: string) =>
    apiFetch<{ nodes: CoreBngRouterNode[] }>('/api/bng/nodes', {}, token),

  createNode: (
    token: string,
    payload: {
      name: string;
      vendor: CoreBngVendor;
      model?: string;
      deploymentTopology: BngDeploymentTopology;
      mgmtIp: string;
      nasIdentifier?: string;
      radiusServerIp?: string;
      radiusAuthPort?: number;
      radiusAcctPort?: number;
      coaPort?: number;
      wireguardEnabled?: boolean;
      wireguardTunnelIp?: string;
      wireguardEndpoint?: string;
      wireguardListenPort?: number;
      uplinkInterface?: string;
      radiusSharedSecret?: string;
    }
  ) =>
    apiFetch<{ node: CoreBngRouterNode; nodes: CoreBngRouterNode[]; message: string }>(
      '/api/bng/nodes',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateNodeSecret: (
    token: string,
    nodeId: string,
    payload: { radiusSharedSecret?: string; clear?: boolean; wireguardEndpoint?: string }
  ) =>
    apiFetch<{ node: CoreBngRouterNode; nodes: CoreBngRouterNode[]; message: string }>(
      `/api/bng/nodes/${encodeURIComponent(nodeId)}/secret`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  deleteNode: (token: string, id: string) =>
    apiFetch<{ deletedId: string; nodes: CoreBngRouterNode[]; message: string }>(
      `/api/bng/nodes/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  addZone: (
    token: string,
    nodeId: string,
    payload: {
      zoneName: string;
      category: BngZoneCategory;
      pppoeServiceName: string;
      vlanId: number;
      ipPoolCidr: string;
      billingOwnerLabel?: string;
      autoBillingEnabled?: boolean;
      activeSessions?: number;
      liveThroughputMbps?: number;
      monthlyRevenueBdt?: number;
    }
  ) =>
    apiFetch<{ zone: BngMappedZone; node: CoreBngRouterNode; nodes: CoreBngRouterNode[]; message: string }>(
      `/api/bng/nodes/${encodeURIComponent(nodeId)}/zones`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateZone: (
    token: string,
    nodeId: string,
    zoneId: string,
    payload: { autoBillingEnabled?: boolean; status?: 'Active' | 'Paused'; billingOwnerLabel?: string }
  ) =>
    apiFetch<{ zone: BngMappedZone; node: CoreBngRouterNode; nodes: CoreBngRouterNode[]; message: string }>(
      `/api/bng/nodes/${encodeURIComponent(nodeId)}/zones/${encodeURIComponent(zoneId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  deleteZone: (token: string, nodeId: string, zoneId: string) =>
    apiFetch<{ deletedZoneId: string; node: CoreBngRouterNode; nodes: CoreBngRouterNode[]; message: string }>(
      `/api/bng/nodes/${encodeURIComponent(nodeId)}/zones/${encodeURIComponent(zoneId)}`,
      { method: 'DELETE' },
      token
    ),

  getScript: (token: string, nodeId: string) =>
    apiFetch<{
      routerId: string;
      routerName: string;
      vendor: CoreBngVendor;
      vpsPublicKey: string;
      filename: string;
      language: string;
      script: string;
    }>(`/api/bng/nodes/${encodeURIComponent(nodeId)}/script`, {}, token),
};

export const phase3Api = {
  getOverview: (token: string) =>
    apiFetch<{
      hub: Phase3RevenueHubState;
      hasSslStorePasswordConfigured: boolean;
      sslSecretStatus?: PortalSecretFieldStatus;
      subscribers: Array<{
        userId: string;
        fullName: string;
        phone: string;
        dueAmount: number;
        monthlyFee: number;
        status: string;
        nextBillingDate: string;
      }>;
      hotspotCliPreview: string;
    }>('/api/phase3/overview', {}, token),

  updateSslConfig: (
    token: string,
    payload: Partial<Pick<SslCommerzConfig, 'enabled' | 'storeId' | 'ipnBaseUrl' | 'sandboxMode' | 'autoReactivateOnIpn'>> & {
      storePassword?: string;
      clearStorePassword?: boolean;
    }
  ) =>
    apiFetch<{
      sslCommerz: SslCommerzConfig;
      hasSslStorePasswordConfigured: boolean;
      sslSecretStatus?: PortalSecretFieldStatus;
      message: string;
    }>('/api/phase3/sslcommerz/config', { method: 'PUT', body: JSON.stringify(payload) }, token),

  createSslCheckout: (
    token: string,
    payload: { userId: string; amountBdt?: number; subscriberName?: string; phone?: string }
  ) =>
    apiFetch<{
      session: SslCommerzSession;
      sslSessions: SslCommerzSession[];
      message: string;
    }>('/api/phase3/sslcommerz/checkout', { method: 'POST', body: JSON.stringify(payload) }, token),

  verifySslIpn: (
    token: string,
    payload: {
      sessionId: string;
      channel: 'Visa / Mastercard' | 'bKash Checkout' | 'Nagad Checkout' | 'DBBL NexusPay';
    }
  ) =>
    apiFetch<{
      session: SslCommerzSession;
      sslSessions: SslCommerzSession[];
      message: string;
    }>('/api/phase3/sslcommerz/verify', { method: 'POST', body: JSON.stringify(payload) }, token),

  updateOttPlan: (
    token: string,
    planId: string,
    payload: { autoIssueOnRenewal?: boolean; retailPriceBdt?: number }
  ) =>
    apiFetch<{ plan: OttAddonPlan; ottPlans: OttAddonPlan[]; message: string }>(
      `/api/phase3/ott/plans/${encodeURIComponent(planId)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  issueOttVoucher: (
    token: string,
    payload: { planId: string; userId: string; trigger?: 'Auto-Renewal' | 'Manual Issue' }
  ) =>
    apiFetch<{
      voucher: OttVoucherRecord;
      ottPlans: OttAddonPlan[];
      ottVouchers: OttVoucherRecord[];
      whatsappLogs: WhatsappDispatchLog[];
      message: string;
    }>('/api/phase3/ott/issue', { method: 'POST', body: JSON.stringify(payload) }, token),

  generateHotspotBatch: (
    token: string,
    payload: {
      count: number;
      prefix: string;
      profileName: string;
      speedLimit: string;
      validityLabel: string;
      dataQuotaLabel: string;
      priceBdt: number;
      routerTarget: string;
    }
  ) =>
    apiFetch<{
      batchId: string;
      created: HotspotVoucherItem[];
      hotspotVouchers: HotspotVoucherItem[];
      hotspotCliPreview: string;
      message: string;
    }>('/api/phase3/hotspot/generate', { method: 'POST', body: JSON.stringify(payload) }, token),

  updateHotspotVoucherStatus: (token: string, id: string, status: 'Unused' | 'Active' | 'Expired') =>
    apiFetch<{
      voucher: HotspotVoucherItem;
      hotspotVouchers: HotspotVoucherItem[];
      message: string;
    }>(`/api/phase3/hotspot/vouchers/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ status }) }, token),

  updateWhatsappSession: (
    token: string,
    payload: { action: 'generate_qr' | 'confirm_pair' | 'disconnect'; linkedPhone?: string; deviceLabel?: string }
  ) =>
    apiFetch<{ whatsappSession: WhatsappQrSession; message: string }>(
      '/api/phase3/whatsapp/session',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  sendWhatsappTemplate: (
    token: string,
    payload: { templateId: string; userId?: string; recipientName?: string; recipientPhone?: string; voucherCode?: string }
  ) =>
    apiFetch<{
      log: WhatsappDispatchLog;
      whatsappLogs: WhatsappDispatchLog[];
      whatsappSession: WhatsappQrSession;
      message: string;
    }>('/api/phase3/whatsapp/send', { method: 'POST', body: JSON.stringify(payload) }, token),
};

export const phase4AbxApi = {
  getOverview: (token: string) =>
    apiFetch<{
      abx: Phase4AbxTelemetryState;
      hasAdmsSecretConfigured: boolean;
      admsSecretStatus?: PortalSecretFieldStatus;
      admsServerDomain?: string;
    }>('/api/staff-erp/abx/overview', {}, token),

  updateAdmsConfig: (
    token: string,
    payload: { admsWebhookSecret?: string; clearAdmsWebhookSecret?: boolean; admsServerDomain?: string }
  ) =>
    apiFetch<{
      hasAdmsSecretConfigured: boolean;
      admsSecretStatus: PortalSecretFieldStatus;
      admsServerDomain: string;
      message: string;
    }>('/api/staff-erp/biometric/adms-config', { method: 'PUT', body: JSON.stringify(payload) }, token),

  registerTerminal: (
    token: string,
    payload: {
      name: string;
      serialNo: string;
      vendor: BiometricTerminalVendor;
      model?: string;
      popLocation?: string;
      ipAddress: string;
      enrolledCount?: number;
    }
  ) =>
    apiFetch<{ terminal: BiometricTerminalDevice; terminals: BiometricTerminalDevice[]; message: string }>(
      '/api/staff-erp/biometric/terminals',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  deleteTerminal: (token: string, id: string) =>
    apiFetch<{ deletedId: string; terminals: BiometricTerminalDevice[]; message: string }>(
      `/api/staff-erp/biometric/terminals/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  pushBiometricPunch: (
    token: string,
    payload: {
      terminalId?: string;
      employeeId?: string;
      verifyMode: 'Fingerprint' | 'Face ID' | 'RFID Card' | 'Mobile WebAuthn';
      punchType: 'Check-In' | 'Check-Out' | 'Field Site';
    }
  ) =>
    apiFetch<{
      punch: BiometricPunchLog;
      terminals: BiometricTerminalDevice[];
      punchLogs: BiometricPunchLog[];
      message: string;
    }>('/api/staff-erp/biometric/adms-push', { method: 'POST', body: JSON.stringify(payload) }, token),

  pingEmployeeGps: (
    token: string,
    payload: {
      employeeId: string;
      lat: number;
      lng: number;
      speedKmh?: number;
      batteryPct?: number;
      currentTask?: string;
      nearestPop?: string;
      geofenceStatus?: 'Inside POP Geofence' | 'On Field Route' | 'Client Premises';
    }
  ) =>
    apiFetch<{
      location: EmployeeGpsLocation;
      employeeLocations: EmployeeGpsLocation[];
      message: string;
    }>('/api/staff-erp/gps/ping', { method: 'POST', body: JSON.stringify(payload) }, token),
};

export const portalSecretsApi = {
  getPortalStatus: (token: string) =>
    apiFetch<{ status: PortalSecretsStatusSnapshot; sslStoreId: string; sslSandboxMode: boolean }>(
      '/api/portal-secrets/status',
      {},
      token
    ),

  updatePortalSecrets: (token: string, payload: Record<string, unknown>) =>
    apiFetch<{ status: PortalSecretsStatusSnapshot; sslStoreId: string; sslSandboxMode: boolean; message: string }>(
      '/api/portal-secrets',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  testPortalGroup: (token: string, group: 'payment' | 'security' | 'messaging') =>
    apiFetch<{ result: import('../types').VaultConnectionTestResult }>(
      '/api/portal-secrets/test',
      { method: 'POST', body: JSON.stringify({ group }) },
      token
    ),

  getMasterOwnerStatus: (masterToken: string) =>
    apiFetch<{ status: PortalSecretsStatusSnapshot; sslStoreId: string; sslSandboxMode: boolean }>(
      '/api/master-owner/secrets/status',
      {},
      masterToken
    ),

  updateMasterOwnerSecrets: (masterToken: string, payload: Record<string, unknown>) =>
    apiFetch<{ status: PortalSecretsStatusSnapshot; sslStoreId: string; sslSandboxMode: boolean; message: string }>(
      '/api/master-owner/secrets',
      { method: 'PUT', body: JSON.stringify(payload) },
      masterToken
    ),

  testMasterOwnerGroup: (masterToken: string, group: 'payment' | 'security' | 'messaging') =>
    apiFetch<{ result: import('../types').VaultConnectionTestResult }>(
      '/api/master-owner/secrets/test',
      { method: 'POST', body: JSON.stringify({ group }) },
      masterToken
    ),
};

export const specializedOpsApi = {
  // 1. Office Live CCTV & Cloud Clip Archive
  getCctvOverview: (token: string) =>
    apiFetch<{ cctv: import('../types').OfficeCctvArchiveState }>('/api/cctv/overview', {}, token),

  addCctvCamera: (
    token: string,
    payload: {
      name: string;
      location: string;
      protocol: 'RTSP' | 'HLS';
      streamUrl: string;
      resolution: '4K UHD' | '1080p HD' | '720p';
      ptzCapable?: boolean;
      audioEnabled?: boolean;
      autoRecordMotion?: boolean;
    }
  ) =>
    apiFetch<{
      camera: import('../types').CctvCameraDevice;
      cctv: import('../types').OfficeCctvArchiveState;
      message: string;
    }>('/api/cctv/cameras', { method: 'POST', body: JSON.stringify(payload) }, token),

  controlCctvPtz: (
    token: string,
    cameraId: string,
    payload: {
      panDelta?: number;
      tiltDelta?: number;
      zoomDelta?: number;
      preset?: 'home' | 'door' | 'rack' | '360-patrol';
      audioEnabled?: boolean;
    }
  ) =>
    apiFetch<{
      camera: import('../types').CctvCameraDevice;
      cctv: import('../types').OfficeCctvArchiveState;
    }>(`/api/cctv/cameras/${encodeURIComponent(cameraId)}/ptz`, { method: 'POST', body: JSON.stringify(payload) }, token),

  recordCctvClip: (
    token: string,
    payload: {
      cameraId: string;
      trigger?: 'Motion Detected' | 'Scheduled Backup' | 'Manual Capture' | 'POP Door Open';
      durationSec?: number;
    }
  ) =>
    apiFetch<{
      clip: import('../types').CctvCloudClip;
      cctv: import('../types').OfficeCctvArchiveState;
      message: string;
    }>('/api/cctv/clips/record', { method: 'POST', body: JSON.stringify(payload) }, token),

  deleteCctvClip: (token: string, clipId: string) =>
    apiFetch<{
      deletedId: string;
      cctv: import('../types').OfficeCctvArchiveState;
      message: string;
    }>(`/api/cctv/clips/${encodeURIComponent(clipId)}`, { method: 'DELETE' }, token),

  // 2. SIP Trunk Bengali AI Call Center & WhatsApp Group Auto-Dispatch
  getSipAiConfig: (token: string) =>
    apiFetch<{ config: import('../types').SipAiCallCenterPublicState }>('/api/callcenter/sip-ai', {}, token),

  updateSipAiConfig: (
    token: string,
    payload: {
      enabled?: boolean;
      sipServer?: string;
      sipPort?: number;
      transport?: 'UDP' | 'TCP' | 'TLS';
      usernameHotline?: string;
      sipPassword?: string;
      bengaliVoice?: import('../types').BengaliNeuralVoice;
      greetingPromptBn?: string;
      autoCreateTicketOnLineDown?: boolean;
      autoDispatchWhatsapp?: boolean;
      selectedWhatsappGroupId?: string;
    }
  ) =>
    apiFetch<{ config: import('../types').SipAiCallCenterPublicState; message: string }>(
      '/api/callcenter/sip-ai',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  addWhatsappNocGroup: (
    token: string,
    payload: { name: string; groupJid?: string; zoneScope?: string; memberCount?: number }
  ) =>
    apiFetch<{
      group: import('../types').WhatsappNocGroup;
      config: import('../types').SipAiCallCenterPublicState;
      message: string;
    }>('/api/callcenter/whatsapp-groups', { method: 'POST', body: JSON.stringify(payload) }, token),

  dispatchWhatsappTicket: (
    token: string,
    payload: {
      groupId?: string;
      ticketId?: string;
      userId?: string;
      zoneOlt?: string;
      pppoeId?: string;
      mobile?: string;
      opticalDbm?: number;
      callerTranscriptBn?: string;
      source?: 'Bengali AI Voice Call' | 'Call Center Desk';
    }
  ) =>
    apiFetch<{
      entry: import('../types').WhatsappTicketDispatchEntry;
      config: import('../types').SipAiCallCenterPublicState;
      message: string;
    }>('/api/callcenter/whatsapp-dispatch', { method: 'POST', body: JSON.stringify(payload) }, token),

  // 3. Pro-Rata Billing, Fixed Date (1-28) & 1-Click Recharge Reversal
  getBillingAutomation: (token: string) =>
    apiFetch<{
      billingCycleConfig: import('../types').BillingCycleConfig;
      recentRecharges: import('../types').BillingTransaction[];
      reversals: import('../types').RechargeReversalAuditEntry[];
    }>('/api/billing/automation-overview', {}, token),

  previewProRata: (
    token: string,
    payload: { monthlyFee: number; fixedBillingDay: number; activationDate: string }
  ) =>
    apiFetch<{
      monthlyFee: number;
      fixedBillingDay: number;
      activationDate: string;
      nextBillingDate: string;
      daysInMonth: number;
      billableDays: number;
      dailyRateBdt: number;
      proRataAmountBdt: number;
      savingsComparedToFullMonthBdt: number;
    }>('/api/billing/pro-rata-preview', { method: 'POST', body: JSON.stringify(payload) }, token),

  saveFixedDatePolicy: (
    token: string,
    payload: {
      fixedBillingDay: number;
      scope?: 'admin' | 'reseller';
      applyToExisting?: boolean;
      proRataAutoEnabled?: boolean;
    }
  ) =>
    apiFetch<{
      billingCycleConfig: import('../types').BillingCycleConfig;
      updatedSubs: number;
      message: string;
    }>('/api/billing/fixed-date-policy', { method: 'PUT', body: JSON.stringify(payload) }, token),

  reverseRecharge: (token: string, payload: { txId: string; reason: string }) =>
    apiFetch<{
      reversal: import('../types').RechargeReversalAuditEntry;
      transaction: import('../types').BillingTransaction;
      reversals: import('../types').RechargeReversalAuditEntry[];
      message: string;
    }>('/api/billing/reverse-recharge', { method: 'POST', body: JSON.stringify(payload) }, token),

  // 4. 1-Click Real IP (1:1 NAT) & VIP Postpaid Protection
  updateRealIpVip: (
    token: string,
    subscriberId: string,
    payload: { realPublicIp?: string; nat1to1Enabled?: boolean; vipPostpaid?: boolean; vipNotes?: string }
  ) =>
    apiFetch<{ subscriber: Subscriber; natScript: string; message: string }>(
      `/api/subscribers/${encodeURIComponent(subscriberId)}/real-ip-vip`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  // 5. Staff Admin PIN Lock & GPS-Off Red Alert
  getStaffSecurityPolicy: (token: string) =>
    apiFetch<{ policy: import('../types').StaffPinGpsPolicyPublicState }>(
      '/api/staff-erp/security-policy',
      {},
      token
    ),

  updateStaffSecurityPolicy: (
    token: string,
    payload: {
      pinLockEnabled?: boolean;
      gpsEnforcementDuringDuty?: boolean;
      newAdminPin?: string;
      rotateShiftPin?: boolean;
    }
  ) =>
    apiFetch<{ policy: import('../types').StaffPinGpsPolicyPublicState; message: string }>(
      '/api/staff-erp/security-policy',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  reportGpsOffAlert: (
    token: string,
    payload: { employeeId?: string; lastLat?: number; lastLng?: number; reason?: string }
  ) =>
    apiFetch<{
      alert: import('../types').StaffGpsOffAlert;
      policy: import('../types').StaffPinGpsPolicyPublicState;
      message: string;
    }>('/api/staff-erp/gps-off-alert', { method: 'POST', body: JSON.stringify(payload) }, token),

  acknowledgeGpsOffAlert: (token: string, alertId: string) =>
    apiFetch<{
      alert: import('../types').StaffGpsOffAlert;
      policy: import('../types').StaffPinGpsPolicyPublicState;
      message: string;
    }>(`/api/staff-erp/gps-off-alert/${encodeURIComponent(alertId)}/ack`, { method: 'POST', body: JSON.stringify({}) }, token),
};

// --- MULTI-BRAND OLT EMS (22+ VENDORS), ENCRYPTED CONSOLE, AUTO-SYNC & ONU RADAR ---
export const oltEmsApi = {
  getOverview: (token: string) =>
    apiFetch<{
      olts: OltDevice[];
      vendorPresets: import('../types').OltVendorPreset[];
      onuBlacklist: import('../types').OnuBlacklistEntry[];
      syncLogs: import('../types').OltAutoSyncLogEntry[];
    }>('/api/olts/ems', {}, token),

  saveOlt: (
    token: string,
    payload: {
      id?: string;
      name: string;
      vendor: import('../types').OltVendorBrand;
      model: string;
      ponType: OltDevice['ponType'];
      ipAddress: string;
      totalPonPorts: number;
      txPowerDbm?: number;
      location: string;
      consoleProtocol?: OltDevice['consoleProtocol'];
      consolePort?: number;
      consoleUsername?: string;
      consolePassword?: string;
      snmpPort?: number;
      firmwareVersion?: string;
    }
  ) =>
    apiFetch<{ olt: OltDevice; olts: OltDevice[]; message: string }>(
      '/api/olts/ems',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  consoleLogin: (token: string, oltId: string) =>
    apiFetch<{
      sessionId: string;
      olt: OltDevice;
      prompt: string;
      bannerLines: string[];
      quickCommands: string[];
    }>(`/api/olts/${encodeURIComponent(oltId)}/console-login`, { method: 'POST', body: JSON.stringify({}) }, token),

  consoleExec: (token: string, oltId: string, command: string) =>
    apiFetch<{ command: string; outputLines: string[]; executedAt: string }>(
      `/api/olts/${encodeURIComponent(oltId)}/console-exec`,
      { method: 'POST', body: JSON.stringify({ command }) },
      token
    ),

  exportProfile: (token: string, oltId: string, format: 'json' | 'cfg') =>
    apiFetch<{ format: 'json' | 'cfg'; filename: string; content: string; exportedAt: string }>(
      `/api/olts/${encodeURIComponent(oltId)}/export-profile?format=${format}`,
      {},
      token
    ),

  importProfile: (token: string, payload: { format: 'json' | 'cfg'; content: string }) =>
    apiFetch<{ olt: OltDevice; olts: OltDevice[]; message: string }>(
      '/api/olts/import-profile',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  autoSyncOnuDescriptions: (token: string, oltId = 'ALL') =>
    apiFetch<{
      log: import('../types').OltAutoSyncLogEntry;
      syncLogs: import('../types').OltAutoSyncLogEntry[];
      pushedCount: number;
      message: string;
    }>('/api/olts/onu/auto-sync', { method: 'POST', body: JSON.stringify({ oltId }) }, token),

  updateOnuDescription: (token: string, subscriberId: string, onuDescription: string) =>
    apiFetch<{ subscriber: Subscriber; message: string }>(
      `/api/olts/onu/${encodeURIComponent(subscriberId)}/description`,
      { method: 'PATCH', body: JSON.stringify({ onuDescription }) },
      token
    ),

  bulkDeleteOnus: (token: string, subscriberIds: string[]) =>
    apiFetch<{ deletedCount: number; deletedIds: string[]; message: string }>(
      '/api/olts/onu/bulk-delete',
      { method: 'POST', body: JSON.stringify({ subscriberIds }) },
      token
    ),

  addBlacklist: (
    token: string,
    payload: { onuMac: string; oltId?: string; ponPort?: string; reason: string; subscriberRef?: string }
  ) =>
    apiFetch<{
      entry: import('../types').OnuBlacklistEntry;
      onuBlacklist: import('../types').OnuBlacklistEntry[];
      message: string;
    }>('/api/olts/blacklist', { method: 'POST', body: JSON.stringify(payload) }, token),

  removeBlacklist: (token: string, entryId: string) =>
    apiFetch<{
      removedId: string;
      onuBlacklist: import('../types').OnuBlacklistEntry[];
      message: string;
    }>(`/api/olts/blacklist/${encodeURIComponent(entryId)}`, { method: 'DELETE' }, token),

  getOnuRadar: (token: string, subscriberId: string) =>
    apiFetch<{ radar: import('../types').OnuRadarPayload }>(
      `/api/olts/onu/${encodeURIComponent(subscriberId)}/radar`,
      {},
      token
    ),
};

export interface MikrotikBackupOverviewResponse {
  schedule: {
    enabled: boolean;
    cadence: 'hourly' | '6h' | '12h' | 'daily' | 'weekly';
    timeOfDayUtc: string;
    retentionCount: number;
    cloudProvider:
      | 'Encrypted Cloud Vault (S3)'
      | 'Cloudflare R2 (Zero-Egress)'
      | 'Backblaze B2 Immutable'
      | 'Google Cloud Storage';
    cloudBucket: string;
    cloudPrefix: string;
    includeSensitiveExport: boolean;
    includeBinaryBackup: boolean;
    autoPruneOldest: boolean;
    autoDeleteExpiredArchives: boolean;
    maxRetentionDays: number;
    routerIds: string[];
    lastRunAt: string | null;
    nextRunAt: string;
    keyVersion: number;
    keyFingerprint: string;
    envKeyConfigured: boolean;
    updatedAt: string;
  };
  snapshots: Array<{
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
    cloudProvider:
      | 'Encrypted Cloud Vault (S3)'
      | 'Cloudflare R2 (Zero-Egress)'
      | 'Backblaze B2 Immutable'
      | 'Google Cloud Storage';
    cloudObjectPath: string;
    cloudSyncStatus: 'Synced & Verified' | 'Queued';
    integrityVerifiedAt: string;
    createdAt: string;
    actorName: string;
  }>;
  auditLogs: Array<{
    id: string;
    timestamp: string;
    action: string;
    actor: string;
    target: string;
    detail: string;
  }>;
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
}

export const mikrotikBackupApi = {
  getOverview: (token: string) =>
    apiFetch<MikrotikBackupOverviewResponse>('/api/mikrotik/backups/overview', {}, token),

  updateSchedule: (
    token: string,
    payload: Partial<MikrotikBackupOverviewResponse['schedule']>
  ) =>
    apiFetch<{
      schedule: MikrotikBackupOverviewResponse['schedule'];
      overview: MikrotikBackupOverviewResponse;
      message: string;
    }>(
      '/api/mikrotik/backups/schedule',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  runNow: (
    token: string,
    payload: { routerIds?: string[]; customPassphrase?: string } = {}
  ) =>
    apiFetch<{
      created: MikrotikBackupOverviewResponse['snapshots'];
      prunedCount: number;
      overview: MikrotikBackupOverviewResponse;
      message: string;
    }>(
      '/api/mikrotik/backups/run-now',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  verifySnapshot: (token: string, snapshotId: string) =>
    apiFetch<{
      snapshot: MikrotikBackupOverviewResponse['snapshots'][number];
      ciphertextChecksumMatch: boolean;
      gcmTagVerified: boolean;
      message: string;
      overview: MikrotikBackupOverviewResponse;
    }>(
      `/api/mikrotik/backups/${encodeURIComponent(snapshotId)}/verify`,
      { method: 'POST' },
      token
    ),

  decryptSnapshot: (token: string, snapshotId: string, customPassphrase?: string) =>
    apiFetch<{
      snapshot: MikrotikBackupOverviewResponse['snapshots'][number];
      plaintextRsc: string;
      encryptedBundleJson: string;
      sha256Verified: boolean;
      overview: MikrotikBackupOverviewResponse;
    }>(
      `/api/mikrotik/backups/${encodeURIComponent(snapshotId)}/decrypt`,
      { method: 'POST', body: JSON.stringify({ customPassphrase }) },
      token
    ),

  deleteSnapshot: (token: string, snapshotId: string) =>
    apiFetch<{
      deletedFile: string;
      overview: MikrotikBackupOverviewResponse;
      message: string;
    }>(`/api/mikrotik/backups/${encodeURIComponent(snapshotId)}`, { method: 'DELETE' }, token),

  rotateKey: (token: string) =>
    apiFetch<{
      keyVersion: number;
      keyFingerprint: string;
      reencryptedCount: number;
      overview: MikrotikBackupOverviewResponse;
      message: string;
    }>('/api/mikrotik/backups/rotate-key', { method: 'POST' }, token),
};

export interface NationalIspSuiteOverviewResponse {
  activeTenantId: string;
  tenants: Array<{
    id: string;
    brandName: string;
    customDomain: string;
    accentColor: string;
    btrcLicenseNo: string;
    invoiceHeader: string;
    licenseTier: 'Regional ISP' | 'National ISP' | 'Carrier NISP';
    maxSubscribers: number;
    maxPops: number;
    licenseKey: string;
    status: 'Active' | 'Trial' | 'Suspended';
    expiresAt: string;
    createdAt: string;
    updatedAt: string;
  }>;
  corporateAccounts: Array<{
    id: string;
    companyName: string;
    industry: string;
    circuitId: string;
    committedMbps: number;
    burstableMbps: number;
    p95Mbps: number;
    slaTargetPct: number;
    currentUptimePct: number;
    branchesCount: number;
    monthlyBdt: number;
    status: 'Active' | 'Degraded' | 'Maintenance';
    createdAt: string;
    updatedAt: string;
    mrtg: {
      points: Array<{ hourLabel: string; rxMbps: number; txMbps: number; totalMbps: number }>;
      p95Mbps: number;
      peakMbps: number;
      avgMbps: number;
    };
  }>;
  webhookEvents: Array<{
    id: string;
    provider: 'bkash' | 'nagad' | 'sslcommerz';
    trxId: string;
    subscriberId: string;
    subscriberUserId: string;
    subscriberName: string;
    pppoeUsername: string;
    amountBdt: number;
    vatBdt: number;
    netBdt: number;
    mushakInvoiceNo: string;
    signatureVerified: boolean;
    previousStatus: string;
    reconnectedViaCoa: boolean;
    smsQueued: boolean;
    latencyMs: number;
    processedAt: string;
    actor: string;
  }>;
  webhookEnvConfigured: boolean;
  nttnLinks: Array<{
    id: string;
    vendor: 'Summit' | 'Fiber@Home' | 'Bahon' | 'BTCL' | 'IIG';
    circuitCode: string;
    popName: string;
    capacityGbps: number;
    monthlyCostBdt: number;
    popRevenueBdt: number;
    invoiceRef: string;
    reconciliationStatus: 'Matched' | 'Disputed' | 'Pending';
    createdAt: string;
    updatedAt: string;
  }>;
  fieldOrders: Array<{
    id: string;
    ticketCode: string;
    technicianName: string;
    targetName: string;
    zone: string;
    taskType: 'Fiber Cut Restore' | 'New ONU Install' | 'Splitter Swap' | 'POP Power Check';
    onuMac: string;
    splitterPort: string;
    gpsCoords: string;
    status: 'Assigned' | 'In Progress' | 'Completed';
    notes: string;
    syncedFromOffline?: boolean;
    createdAt: string;
    updatedAt: string;
  }>;
  edgeCollector: {
    collectorId: string;
    tokenHint: string;
    rotatedAt: string;
    rotatedBy: string;
    enabledCollectors: {
      mikrotikApi: boolean;
      oltSnmp: boolean;
      freeRadiusSql: boolean;
      btrcSyslogNat: boolean;
    };
  };
  subscriberTargets: Array<{
    id: string;
    userId: string;
    fullName: string;
    pppoeUsername: string;
    phone: string;
    status: string;
    monthlyFee: number;
    dueAmount: number;
  }>;
}

export const nationalIspSuiteApi = {
  getOverview: (token: string) =>
    apiFetch<NationalIspSuiteOverviewResponse>('/api/national-suite/overview', {}, token),

  createTenant: (
    token: string,
    payload: {
      brandName: string;
      customDomain: string;
      accentColor: string;
      btrcLicenseNo: string;
      invoiceHeader: string;
      licenseTier: 'Regional ISP' | 'National ISP' | 'Carrier NISP';
      maxSubscribers: number;
      maxPops: number;
      expiresAt: string;
      status: 'Active' | 'Trial' | 'Suspended';
    }
  ) =>
    apiFetch<{ tenant: NationalIspSuiteOverviewResponse['tenants'][number]; message: string }>(
      '/api/national-suite/tenants',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  setActiveTenant: (token: string, tenantId: string) =>
    apiFetch<{
      activeTenantId: string;
      tenant: NationalIspSuiteOverviewResponse['tenants'][number];
      message: string;
    }>(
      '/api/national-suite/tenants/active',
      { method: 'PUT', body: JSON.stringify({ tenantId }) },
      token
    ),

  createCorporateAccount: (
    token: string,
    payload: {
      companyName: string;
      industry: string;
      circuitId: string;
      committedMbps: number;
      burstableMbps: number;
      slaTargetPct: number;
      currentUptimePct: number;
      branchesCount: number;
      monthlyBdt: number;
    }
  ) =>
    apiFetch<{
      account: NationalIspSuiteOverviewResponse['corporateAccounts'][number];
      message: string;
    }>(
      '/api/national-suite/corporate',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  simulatePaymentWebhook: (
    token: string,
    payload: {
      provider: 'bkash' | 'nagad' | 'sslcommerz';
      subscriberQuery: string;
      amountBdt: number;
      trxId?: string;
    }
  ) =>
    apiFetch<{
      event: NationalIspSuiteOverviewResponse['webhookEvents'][number];
      signaturePreview: string;
      subscriber: {
        id: string;
        userId: string;
        fullName: string;
        status: string;
        dueAmount: number;
      };
      message: string;
    }>(
      '/api/national-suite/webhooks/simulate',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  createNttnLink: (
    token: string,
    payload: {
      vendor: 'Summit' | 'Fiber@Home' | 'Bahon' | 'BTCL' | 'IIG';
      circuitCode: string;
      popName: string;
      capacityGbps: number;
      monthlyCostBdt: number;
      popRevenueBdt: number;
      invoiceRef: string;
      reconciliationStatus: 'Matched' | 'Disputed' | 'Pending';
    }
  ) =>
    apiFetch<{ link: NationalIspSuiteOverviewResponse['nttnLinks'][number]; message: string }>(
      '/api/national-suite/nttn',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateNttnStatus: (
    token: string,
    id: string,
    reconciliationStatus: 'Matched' | 'Disputed' | 'Pending'
  ) =>
    apiFetch<{ link: NationalIspSuiteOverviewResponse['nttnLinks'][number]; message: string }>(
      `/api/national-suite/nttn/${encodeURIComponent(id)}/status`,
      { method: 'PUT', body: JSON.stringify({ reconciliationStatus }) },
      token
    ),

  rotateEdgeCollectorToken: (token: string) =>
    apiFetch<{
      edgeCollector: NationalIspSuiteOverviewResponse['edgeCollector'];
      plaintextToken: string;
      message: string;
    }>('/api/national-suite/edge-collector/rotate', { method: 'POST' }, token),

  syncFieldOrders: (
    token: string,
    orders: Array<{
      id?: string;
      ticketCode: string;
      technicianName: string;
      targetName: string;
      zone: string;
      taskType: 'Fiber Cut Restore' | 'New ONU Install' | 'Splitter Swap' | 'POP Power Check';
      onuMac: string;
      splitterPort: string;
      gpsCoords: string;
      status: 'Assigned' | 'In Progress' | 'Completed';
      notes: string;
      syncedFromOffline?: boolean;
    }>
  ) =>
    apiFetch<{
      syncedCount: number;
      fieldOrders: NationalIspSuiteOverviewResponse['fieldOrders'];
      message: string;
    }>(
      '/api/national-suite/field-orders/sync',
      { method: 'POST', body: JSON.stringify({ orders }) },
      token
    ),
};

// =========================================================================
// GLOBAL OUTAGE BROADCAST & SHIFT HANDOVER API CLIENT
// =========================================================================

export interface PopOutageBroadcastRecord {
  id: string;
  popId: string;
  popName: string;
  zone: string;
  severity: 'Critical' | 'Degraded' | 'Maintenance';
  title: string;
  message: string;
  etaMinutes: number;
  affectedCount: number;
  smsQueuedCount: number;
  showOnClientPortal: boolean;
  showOnCallCenter: boolean;
  status: 'Active' | 'Resolved';
  createdBy: string;
  createdByRole: PortalRole;
  createdAt: string;
  resolvedAt?: string;
  resolvedBy?: string;
}

export interface ShiftHandoverNoteRecord {
  id: string;
  shift: 'Morning (08:00-16:00)' | 'Evening (16:00-00:00)' | 'Night (00:00-08:00)';
  priority: 'Urgent' | 'Normal' | 'FYI';
  title: string;
  details: string;
  popName: string;
  status: 'Open' | 'Done';
  authorName: string;
  authorRole: PortalRole;
  createdAt: string;
  completedBy?: string;
  completedAt?: string;
}

export interface OpsControlOverviewResponse {
  outages: PopOutageBroadcastRecord[];
  handovers: ShiftHandoverNoteRecord[];
  updatedAt: string;
}

export const opsControlApi = {
  getPublicOutages: () =>
    apiFetch<{ outages: PopOutageBroadcastRecord[]; updatedAt: string }>(
      '/api/ops-control/public-outages'
    ),

  getOverview: (token: string) =>
    apiFetch<OpsControlOverviewResponse>('/api/ops-control/overview', {}, token),

  createOutage: (
    token: string,
    payload: {
      popId: string;
      popName?: string;
      zone?: string;
      severity: 'Critical' | 'Degraded' | 'Maintenance';
      title: string;
      message: string;
      etaMinutes: number;
      showOnClientPortal: boolean;
      showOnCallCenter: boolean;
      queueSms: boolean;
    }
  ) =>
    apiFetch<{
      outage: PopOutageBroadcastRecord;
      outages: PopOutageBroadcastRecord[];
      message: string;
    }>(
      '/api/ops-control/outages',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  resolveOutage: (token: string, id: string, sendRestoreSms = true) =>
    apiFetch<{
      outage: PopOutageBroadcastRecord;
      outages: PopOutageBroadcastRecord[];
      message: string;
    }>(
      `/api/ops-control/outages/${encodeURIComponent(id)}/resolve`,
      { method: 'PUT', body: JSON.stringify({ sendRestoreSms }) },
      token
    ),

  createHandover: (
    token: string,
    payload: {
      shift: 'Morning (08:00-16:00)' | 'Evening (16:00-00:00)' | 'Night (00:00-08:00)';
      priority: 'Urgent' | 'Normal' | 'FYI';
      title: string;
      details: string;
      popName: string;
    }
  ) =>
    apiFetch<{
      note: ShiftHandoverNoteRecord;
      handovers: ShiftHandoverNoteRecord[];
      message: string;
    }>(
      '/api/ops-control/handovers',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateHandoverStatus: (token: string, id: string, status: 'Open' | 'Done') =>
    apiFetch<{
      note: ShiftHandoverNoteRecord;
      handovers: ShiftHandoverNoteRecord[];
      message: string;
    }>(
      `/api/ops-control/handovers/${encodeURIComponent(id)}/status`,
      { method: 'PUT', body: JSON.stringify({ status }) },
      token
    ),
};

// =========================================================================
// CROSS-PORTAL SMART OPS API CLIENT (GRACE UNLOCK, FIELD PROOF, CLIENT SELF-SERVICE,
// RESELLER CREDIT POLICY, CHURN WIN-BACK)
// =========================================================================

export interface GraceUnlockRecord {
  id: string;
  subscriberId: string;
  userId: string;
  subscriberName: string;
  phone: string;
  durationHours: 24 | 48;
  reason: string;
  grantedBy: string;
  grantedAt: string;
  expiresAt: string;
  status: 'Active' | 'Expired';
}

export interface FieldJobProofRecord {
  id: string;
  userId: string;
  subscriberName: string;
  ticketNo?: string;
  jobType: 'New Installation' | 'Fiber Splice Repair' | 'ONU Replacement' | 'Drop Relocate';
  dropCableMeters: number;
  patchCordCount: number;
  onuReplaced: boolean;
  onuSerial?: string;
  liveRxDbm: number;
  customerSignName: string;
  photoLabel?: string;
  notes: string;
  stockDeductedSummary: string[];
  completedBy: string;
  createdAt: string;
}

export interface ClientSelfServiceRequestRecord {
  id: string;
  userId: string;
  subscriberName: string;
  type: 'Package Change' | 'Vacation Pause';
  currentPackage: string;
  requestedPackage?: string;
  requestedSpeedMbps?: number;
  requestedMonthlyFee?: number;
  pauseDays?: number;
  effectiveDate: string;
  note?: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Completed';
  decidedBy?: string;
  decidedAt?: string;
  decisionNote?: string;
  createdAt: string;
}

export interface ClientWifiPrefRecord {
  userId: string;
  ssid24: string;
  ssid5: string;
  guestWifiEnabled: boolean;
  guestSsid: string;
  passwordLength: number;
  passwordLastChangedAt: string;
  updatedAt: string;
}

export interface ResellerCreditPolicyRecord {
  resellerId: string;
  creditLimitBdt: number;
  autoFreezeEnabled: boolean;
  customRetailMarginPct: number;
  updatedBy: string;
  updatedAt: string;
}

export interface ChurnWinbackLogRecord {
  id: string;
  userId: string;
  subscriberName: string;
  phone: string;
  riskScore: number;
  offerText: string;
  sentBy: string;
  createdAt: string;
}

export interface PortalAuditLogRecord {
  id: string;
  actorName: string;
  actorRole: string;
  category: 'Billing' | 'Subscriber' | 'Inventory' | 'Reseller' | 'Marketing' | 'Governance';
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

export interface BillingAutomationRulesRecord {
  enabled: boolean;
  remind3DaysBefore: boolean;
  remind1DayBefore: boolean;
  remindOnDueDay: boolean;
  autoDisconnectEnabled: boolean;
  autoDisconnectTime: string;
  skipFridays: boolean;
  skipPublicHolidays: boolean;
  holidayDates: string[];
  dailyDigestEnabled: boolean;
  dailyDigestChannel: 'SMS' | 'WhatsApp' | 'Email';
  dailyDigestRecipient: string;
  updatedBy: string;
  updatedAt: string;
}

export interface MarketingPromoCouponRecord {
  id: string;
  code: string;
  title: string;
  discountType: 'Percent' | 'Flat BDT' | 'Free Install';
  value: number;
  validUntil: string;
  maxUses: number;
  usedCount: number;
  status: 'Active' | 'Paused';
  createdBy: string;
  createdAt: string;
}

export interface ThermalReceiptBrandingRecord {
  headerTitle: string;
  subtitle: string;
  hotline: string;
  addressLine: string;
  footerNote: string;
  showQrCode: boolean;
  paperWidthMm: 80 | 58;
  updatedBy: string;
  updatedAt: string;
}

export interface CashCollectionRecord {
  id: string;
  userId: string;
  subscriberName: string;
  phone: string;
  zone: string;
  amountBdt: number;
  collectorId: string;
  collectorName: string;
  receiptNo: string;
  settled: boolean;
  settlementId?: string;
  note?: string;
  collectedAt: string;
}

export interface CashSettlementRecord {
  id: string;
  collectorId: string;
  collectorName: string;
  collectionsCount: number;
  collectedTotalBdt: number;
  handedOverBdt: number;
  varianceBdt: number;
  verifiedBy: string;
  note?: string;
  settledAt: string;
}

export interface Tr069ConnectedDevice {
  mac: string;
  hostname: string;
  ip: string;
  band: '2.4 GHz' | '5 GHz' | 'LAN';
  rssiDbm: number;
  rxMbps: number;
  blocked: boolean;
}

export interface Tr069RouterStateRecord {
  userId: string;
  model: string;
  firmware: string;
  wanIp: string;
  uptimeHours: number;
  wifiChannel24: number;
  wifiChannel5: number;
  cpuPct: number;
  memoryPct: number;
  lastOptimizedAt?: string;
  lastRebootAt?: string;
  devices: Tr069ConnectedDevice[];
}

export type IspExpenseCategory =
  | 'IIG / NTTN Bandwidth'
  | 'POP Rent'
  | 'Electricity & Diesel'
  | 'Staff Salary'
  | 'Fiber & Hardware'
  | 'Marketing & Other';

export interface IspExpenseRecord {
  id: string;
  category: IspExpenseCategory;
  vendorName: string;
  popName: string;
  amountBdt: number;
  paymentStatus: 'Paid' | 'Payable';
  expenseDate: string;
  voucherNo: string;
  note?: string;
  createdBy: string;
  createdAt: string;
}

export interface CsatRatingRecord {
  id: string;
  userId: string;
  subscriberName: string;
  referenceNo: string;
  serviceType: 'Support Ticket' | 'New Installation' | 'Fiber Repair';
  staffName: string;
  staffRole: 'Field Engineer' | 'Call Center';
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  createdAt: string;
}

export interface SmsTemplateRecord {
  id: string;
  name: string;
  language: 'Bangla' | 'English';
  category: 'Fiber Cut / Outage' | 'Due Bill Reminder' | 'Line Restored' | 'Promo / Notice';
  body: string;
  updatedBy: string;
  updatedAt: string;
}

export interface MassBroadcastLogRecord {
  id: string;
  scopeType: 'ALL' | 'OLT' | 'SPLITTER' | 'ZONE' | 'DUE_ONLY' | 'ROUTER';
  scopeLabel: string;
  channel: 'SMS' | 'WhatsApp';
  templateName: string;
  messagePreview: string;
  recipientCount: number;
  sentBy: string;
  createdAt: string;
}

export interface SubscriberReferralRecord {
  id: string;
  referralCode: string;
  referrerUserId: string;
  referrerName: string;
  friendName: string;
  friendPhone: string;
  friendAddress: string;
  rewardBdt: number;
  status: 'Pending' | 'Approved & Credited' | 'Rejected';
  decidedBy?: string;
  decidedAt?: string;
  createdAt: string;
}

export type CpeAssetStatus =
  | 'Installed (Active)'
  | 'RMA Repair'
  | 'Replaced'
  | 'Returned to Store'
  | 'Unreturned (Risk)';

export interface CpeHardwareAssetRecord {
  id: string;
  serialNo: string;
  macAddress: string;
  deviceType: 'GPON ONU' | 'EPON ONU' | 'XPON Dual-Band ONT' | 'Wi-Fi Router';
  brandModel: string;
  userId: string;
  subscriberName: string;
  issuedDate: string;
  warrantyUntil: string;
  depositBdt: number;
  status: CpeAssetStatus;
  rmaNote?: string;
  updatedBy: string;
  updatedAt: string;
}

export interface BackupCheckpointRecord {
  id: string;
  label: string;
  subscribersCount: number;
  transactionsCount: number;
  sizeKb: number;
  createdBy: string;
  createdAt: string;
}

export interface ReadinessCheckItem {
  id: string;
  label: string;
  status: 'pass' | 'warn';
  detail: string;
}

export interface ReadinessAuditResponse {
  scorePct: number;
  passedCount: number;
  totalCount: number;
  checks: ReadinessCheckItem[];
  backupCheckpoints: BackupCheckpointRecord[];
}

export type SaasOrderStatus =
  | 'Pending Verification'
  | 'Payment Verified'
  | 'Provisioned'
  | 'Cancelled';

export interface SaasLicenseOrderRecord {
  id: string;
  orderNo: string;
  planName: string;
  billingCycle: 'Monthly' | 'Annual (15% Off)';
  payableBdt: number;
  companyName: string;
  ownerName: string;
  phone: string;
  email?: string;
  desiredDomain?: string;
  estimatedSubscribers: number;
  paymentMethod: 'bKash' | 'Nagad' | 'Rocket' | 'Bank Transfer' | 'Sales Callback';
  trxId?: string;
  senderPhone?: string;
  notes?: string;
  status: SaasOrderStatus;
  updatedBy?: string;
  createdAt: string;
  updatedAt: string;
}

export interface SubmarineAddonPackageRecord {
  enabled: boolean;
  requestStatus: 'Not Requested' | 'Pending Approval' | 'Included';
  packageName: string;
  priceBdt: number;
  priceUsd: number;
  preferredCurrency: 'USD' | 'SGD' | 'EUR' | 'AED' | 'BDT';
  selectedCapabilities: string[];
  requestedBy?: string;
  requestedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  notes?: string;
  updatedAt: string;
}

export interface PortalOpsStateResponse {
  graceUnlocks: GraceUnlockRecord[];
  jobProofs: FieldJobProofRecord[];
  clientRequests: ClientSelfServiceRequestRecord[];
  clientWifi: ClientWifiPrefRecord | null;
  resellerPolicy: ResellerCreditPolicyRecord | null;
  resellerPolicies: Record<string, ResellerCreditPolicyRecord>;
  winbackLogs: ChurnWinbackLogRecord[];
  auditLogs: PortalAuditLogRecord[];
  billingRules: BillingAutomationRulesRecord | null;
  promoCoupons: MarketingPromoCouponRecord[];
  receiptBranding: ThermalReceiptBrandingRecord | null;
  cashCollections?: CashCollectionRecord[];
  cashSettlements?: CashSettlementRecord[];
  routerStates?: Record<string, Tr069RouterStateRecord>;
  expenses?: IspExpenseRecord[];
  csatRatings?: CsatRatingRecord[];
  smsTemplates?: SmsTemplateRecord[];
  broadcastLogs?: MassBroadcastLogRecord[];
  referrals?: SubscriberReferralRecord[];
  cpeAssets?: CpeHardwareAssetRecord[];
  backupCheckpoints?: BackupCheckpointRecord[];
  saasOrders?: SaasLicenseOrderRecord[];
  updatedAt: string;
}

export const portalOpsApi = {
  getState: (token: string) =>
    apiFetch<PortalOpsStateResponse>('/api/portal-ops/state', {}, token),

  grantGraceUnlock: (
    token: string,
    payload: { subscriberId?: string; userId?: string; durationHours: 24 | 48; reason?: string }
  ) =>
    apiFetch<{ record: GraceUnlockRecord; graceUnlocks: GraceUnlockRecord[]; message: string }>(
      '/api/portal-ops/grace-unlock',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  sendQuickReply: (
    token: string,
    payload: { userId: string; message: string; channel?: 'SMS' | 'WhatsApp' }
  ) =>
    apiFetch<{ log: SmsLog; message: string }>(
      '/api/portal-ops/quick-reply',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  submitJobProof: (
    token: string,
    payload: {
      userId: string;
      ticketNo?: string;
      jobType: FieldJobProofRecord['jobType'];
      dropCableMeters: number;
      patchCordCount: number;
      onuReplaced: boolean;
      onuSerial?: string;
      liveRxDbm: number;
      customerSignName: string;
      photoLabel?: string;
      notes?: string;
    }
  ) =>
    apiFetch<{ proof: FieldJobProofRecord; jobProofs: FieldJobProofRecord[]; message: string }>(
      '/api/portal-ops/job-proof',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  submitClientRequest: (
    token: string,
    payload: {
      userId?: string;
      type: 'Package Change' | 'Vacation Pause';
      packageId?: string;
      pauseDays?: number;
      effectiveDate: string;
      note?: string;
    }
  ) =>
    apiFetch<{
      request: ClientSelfServiceRequestRecord;
      clientRequests: ClientSelfServiceRequestRecord[];
      message: string;
    }>(
      '/api/portal-ops/client-request',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateClientWifi: (
    token: string,
    payload: {
      userId?: string;
      ssid24: string;
      ssid5?: string;
      guestWifiEnabled: boolean;
      guestSsid?: string;
      newPassword?: string;
    }
  ) =>
    apiFetch<{ clientWifi: ClientWifiPrefRecord; message: string }>(
      '/api/portal-ops/client-wifi',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  updateResellerPolicy: (
    token: string,
    payload: {
      resellerId?: string;
      creditLimitBdt?: number;
      autoFreezeEnabled?: boolean;
      customRetailMarginPct?: number;
    }
  ) =>
    apiFetch<{ resellerPolicy: ResellerCreditPolicyRecord; message: string }>(
      '/api/portal-ops/reseller-policy',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  sendChurnWinback: (
    token: string,
    payload: { userId: string; riskScore: number; offerText: string }
  ) =>
    apiFetch<{ log: ChurnWinbackLogRecord; winbackLogs: ChurnWinbackLogRecord[]; message: string }>(
      '/api/portal-ops/churn-winback',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  decideClientRequest: (
    token: string,
    id: string,
    payload: { decision: 'approve' | 'reject'; note?: string }
  ) =>
    apiFetch<{
      request: ClientSelfServiceRequestRecord;
      clientRequests: ClientSelfServiceRequestRecord[];
      auditLogs: PortalAuditLogRecord[];
      message: string;
    }>(
      `/api/portal-ops/client-requests/${encodeURIComponent(id)}/decide`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateBillingRules: (
    token: string,
    payload: Partial<BillingAutomationRulesRecord>
  ) =>
    apiFetch<{
      billingRules: BillingAutomationRulesRecord;
      auditLogs: PortalAuditLogRecord[];
      message: string;
    }>(
      '/api/portal-ops/billing-rules',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  createPromoCoupon: (
    token: string,
    payload: {
      code: string;
      title: string;
      discountType: 'Percent' | 'Flat BDT' | 'Free Install';
      value: number;
      validUntil: string;
      maxUses: number;
    }
  ) =>
    apiFetch<{
      promo: MarketingPromoCouponRecord;
      promoCoupons: MarketingPromoCouponRecord[];
      message: string;
    }>(
      '/api/portal-ops/promos',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  togglePromoCoupon: (token: string, id: string) =>
    apiFetch<{
      promo: MarketingPromoCouponRecord;
      promoCoupons: MarketingPromoCouponRecord[];
      message: string;
    }>(
      `/api/portal-ops/promos/${encodeURIComponent(id)}/toggle`,
      { method: 'PUT', body: JSON.stringify({}) },
      token
    ),

  updateReceiptBranding: (
    token: string,
    payload: Partial<ThermalReceiptBrandingRecord>
  ) =>
    apiFetch<{
      receiptBranding: ThermalReceiptBrandingRecord;
      auditLogs: PortalAuditLogRecord[];
      message: string;
    }>(
      '/api/portal-ops/receipt-branding',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  collectFieldCash: (
    token: string,
    payload: { userId: string; amountBdt: number; note?: string }
  ) =>
    apiFetch<{
      collection: CashCollectionRecord;
      cashCollections: CashCollectionRecord[];
      message: string;
    }>(
      '/api/portal-ops/cash-collections',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  settleCollectorCash: (
    token: string,
    payload: { collectorId: string; handedOverBdt: number; note?: string }
  ) =>
    apiFetch<{
      settlement: CashSettlementRecord;
      cashCollections: CashCollectionRecord[];
      cashSettlements: CashSettlementRecord[];
      message: string;
    }>(
      '/api/portal-ops/cash-settlements',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  runTr069Action: (
    token: string,
    payload: {
      userId?: string;
      action: 'reboot' | 'optimize-channel' | 'toggle-block-device';
      mac?: string;
    }
  ) =>
    apiFetch<{
      routerState: Tr069RouterStateRecord;
      message: string;
    }>(
      '/api/portal-ops/tr069/action',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  createExpense: (
    token: string,
    payload: {
      category: IspExpenseCategory;
      vendorName: string;
      popName: string;
      amountBdt: number;
      paymentStatus: 'Paid' | 'Payable';
      expenseDate: string;
      note?: string;
    }
  ) =>
    apiFetch<{
      expense: IspExpenseRecord;
      expenses: IspExpenseRecord[];
      message: string;
    }>(
      '/api/portal-ops/expenses',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  markExpensePaid: (token: string, id: string) =>
    apiFetch<{
      expense: IspExpenseRecord;
      expenses: IspExpenseRecord[];
      message: string;
    }>(
      `/api/portal-ops/expenses/${encodeURIComponent(id)}/pay`,
      { method: 'PATCH', body: JSON.stringify({}) },
      token
    ),

  deleteExpense: (token: string, id: string) =>
    apiFetch<{
      deleted: boolean;
      expenses: IspExpenseRecord[];
      message: string;
    }>(
      `/api/portal-ops/expenses/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  submitCsatRating: (
    token: string,
    payload: {
      userId?: string;
      referenceNo?: string;
      serviceType: CsatRatingRecord['serviceType'];
      staffName: string;
      staffRole: 'Field Engineer' | 'Call Center';
      rating: 1 | 2 | 3 | 4 | 5;
      comment: string;
    }
  ) =>
    apiFetch<{
      csat: CsatRatingRecord;
      csatRatings: CsatRatingRecord[];
      message: string;
    }>(
      '/api/portal-ops/csat',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  getReadinessAudit: (token: string) =>
    apiFetch<ReadinessAuditResponse>('/api/portal-ops/readiness', {}, token),

  exportBackupSnapshot: (token: string) =>
    apiFetch<{
      checkpoint: BackupCheckpointRecord;
      backupCheckpoints: BackupCheckpointRecord[];
      snapshot: Record<string, unknown>;
      message: string;
    }>('/api/portal-ops/backup/snapshot', {}, token),

  restoreBackupSnapshot: (token: string, snapshot: Record<string, unknown>) =>
    apiFetch<{
      restoredSections: number;
      backupCheckpoints: BackupCheckpointRecord[];
      message: string;
    }>(
      '/api/portal-ops/backup/restore',
      { method: 'POST', body: JSON.stringify({ snapshot }) },
      token
    ),

  createSmsTemplate: (
    token: string,
    payload: {
      name: string;
      language: 'Bangla' | 'English';
      category: SmsTemplateRecord['category'];
      body: string;
    }
  ) =>
    apiFetch<{
      template: SmsTemplateRecord;
      smsTemplates: SmsTemplateRecord[];
      message: string;
    }>(
      '/api/portal-ops/sms-templates',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  deleteSmsTemplate: (token: string, id: string) =>
    apiFetch<{ deleted: boolean; smsTemplates: SmsTemplateRecord[]; message: string }>(
      `/api/portal-ops/sms-templates/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  sendMassBroadcast: (
    token: string,
    payload: {
      scopeType: MassBroadcastLogRecord['scopeType'];
      scopeValue?: string;
      channel: 'SMS' | 'WhatsApp';
      templateName: string;
      message: string;
      eta?: string;
    }
  ) =>
    apiFetch<{
      log: MassBroadcastLogRecord;
      broadcastLogs: MassBroadcastLogRecord[];
      message: string;
    }>(
      '/api/portal-ops/broadcast-alert',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  bulkImportSubscribers: (
    token: string,
    rows: Array<{
      userId?: string;
      fullName: string;
      phone: string;
      address?: string;
      packageName?: string;
      speedMbps?: number;
      monthlyFee?: number;
      dueAmount?: number;
      pppoeUsername?: string;
    }>
  ) =>
    apiFetch<{
      importedCount: number;
      skippedDuplicates: number;
      invalidRows: number;
      message: string;
    }>(
      '/api/portal-ops/subscribers/bulk-import',
      { method: 'POST', body: JSON.stringify({ rows }) },
      token
    ),

  submitReferral: (
    token: string,
    payload: {
      referrerUserId?: string;
      friendName: string;
      friendPhone: string;
      friendAddress?: string;
    }
  ) =>
    apiFetch<{
      referral: SubscriberReferralRecord;
      referrals: SubscriberReferralRecord[];
      message: string;
    }>(
      '/api/portal-ops/referrals',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  decideReferral: (token: string, id: string, decision: 'approve' | 'reject') =>
    apiFetch<{
      referral: SubscriberReferralRecord;
      referrals: SubscriberReferralRecord[];
      message: string;
    }>(
      `/api/portal-ops/referrals/${encodeURIComponent(id)}/decide`,
      { method: 'POST', body: JSON.stringify({ decision }) },
      token
    ),

  registerCpeAsset: (
    token: string,
    payload: {
      serialNo: string;
      macAddress?: string;
      deviceType: CpeHardwareAssetRecord['deviceType'];
      brandModel: string;
      userId: string;
      issuedDate?: string;
      warrantyUntil?: string;
      depositBdt?: number;
      rmaNote?: string;
    }
  ) =>
    apiFetch<{
      asset: CpeHardwareAssetRecord;
      cpeAssets: CpeHardwareAssetRecord[];
      message: string;
    }>(
      '/api/portal-ops/cpe-assets',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateCpeAssetStatus: (
    token: string,
    id: string,
    payload: { status: CpeAssetStatus; rmaNote?: string }
  ) =>
    apiFetch<{
      asset: CpeHardwareAssetRecord;
      cpeAssets: CpeHardwareAssetRecord[];
      message: string;
    }>(
      `/api/portal-ops/cpe-assets/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  testRadiusSandbox: (
    token: string,
    payload: {
      mode: 'radius-auth' | 'freeradius-mysql' | 'mikrotik-api' | 'olt-snmp';
      host: string;
      port: number;
      sharedSecret?: string;
      username?: string;
      password?: string;
      nasIdentifier?: string;
      snmpCommunity?: string;
      simulateDemo?: boolean;
    }
  ) =>
    apiFetch<{ result: RadiusSandboxResult }>(
      '/api/portal-ops/radius-sandbox/test',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  submitSaasOrder: (payload: {
    planName: string;
    billingCycle: 'Monthly' | 'Annual (15% Off)';
    companyName: string;
    ownerName: string;
    phone: string;
    email?: string;
    desiredDomain?: string;
    estimatedSubscribers: number;
    paymentMethod: 'bKash' | 'Nagad' | 'Rocket' | 'Bank Transfer' | 'Sales Callback';
    trxId?: string;
    senderPhone?: string;
    notes?: string;
  }) =>
    apiFetch<{ order: SaasLicenseOrderRecord; message: string }>(
      '/api/portal-ops/saas-orders',
      { method: 'POST', body: JSON.stringify(payload) }
    ),

  updateSaasOrderStatus: (token: string, id: string, status: SaasOrderStatus) =>
    apiFetch<{
      order: SaasLicenseOrderRecord;
      saasOrders: SaasLicenseOrderRecord[];
      message: string;
    }>(
      `/api/portal-ops/saas-orders/${encodeURIComponent(id)}/status`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token
    ),

  getSubmarineAddon: () =>
    apiFetch<{ addon: SubmarineAddonPackageRecord }>('/api/portal-ops/submarine-addon'),

  requestSubmarineAddon: (
    token: string,
    payload: {
      preferredCurrency?: SubmarineAddonPackageRecord['preferredCurrency'];
      selectedCapabilities?: string[];
      notes?: string;
    }
  ) =>
    apiFetch<{ addon: SubmarineAddonPackageRecord; orderNo: string; message: string }>(
      '/api/portal-ops/submarine-addon/request',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  toggleSubmarineAddon: (
    token: string,
    payload: {
      enabled: boolean;
      preferredCurrency?: SubmarineAddonPackageRecord['preferredCurrency'];
    }
  ) =>
    apiFetch<{
      addon: SubmarineAddonPackageRecord;
      calculatedMonthlyBdt: number;
      message: string;
    }>(
      '/api/portal-ops/submarine-addon/toggle',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
};

export interface RadiusSandboxResult {
  ok: boolean;
  mode: 'radius-auth' | 'freeradius-mysql' | 'mikrotik-api' | 'olt-snmp';
  sandboxIsolated: true;
  simulated: boolean;
  verdict:
    | 'Access-Accept'
    | 'Access-Reject'
    | 'Access-Challenge'
    | 'Port Reachable'
    | 'Blocked (Private / Restricted IP)'
    | 'Unreachable / Timeout'
    | 'Invalid Input';
  targetHost: string;
  resolvedIp?: string;
  port: number;
  latencyMs: number;
  packetCode?: number;
  attributes: Array<{ name: string; value: string }>;
  summary: string;
  guidance?: string;
  testedAt: string;
}

export type MacCorporateDivision = 'MAC' | 'Corporate';
export type MacCorporateServiceType =
  | 'MAC Bandwidth Pool'
  | 'MAC Per-User PPPoE'
  | 'Corporate DIA (1:1)'
  | 'MPLS / P2P Data Link'
  | 'Dual-Path BGP Enterprise';

export type MacCorporateDealStage =
  | 'Lead'
  | 'Feasibility Requested'
  | 'Feasible'
  | 'Not Feasible'
  | 'PO / Work Order'
  | 'Commissioning'
  | 'UAT Handover'
  | 'Billing Active';

export interface MacCorporateDealRecord {
  id: string;
  dealCode: string;
  division: MacCorporateDivision;
  clientCompany: string;
  contactName: string;
  contactPhone: string;
  locationAddress: string;
  district: string;
  serviceType: MacCorporateServiceType;
  requestedMbps: number;
  proposedMrcBdt: number;
  proposedOtcBdt: number;
  kamStaffId: string;
  kamName: string;
  stage: MacCorporateDealStage;
  poReference?: string;
  contractMonths: number;
  slaTargetPct: string;
  feasibility: {
    status: 'Pending' | 'Feasible' | 'Not Feasible';
    nearestPop: string;
    nttnCarrier: string;
    fiberDistanceMeters: number;
    capexEstimateBdt: number;
    nttnMonthlyCostBdt: number;
    engineerNotes: string;
    reviewedBy?: string;
    reviewedAt?: string;
  };
  commissioning: {
    vlanId?: number;
    publicIpBlock?: string;
    bgpAsn?: string;
    primaryUplink: string;
    backupUplink?: string;
    oltPort?: string;
    assignedEngineer?: string;
    uatDownloadMbps?: number;
    uatUploadMbps?: number;
    uatLatencyMs?: number;
    uatSignedBy?: string;
    uatSignedAt?: string;
    billingStartedAt?: string;
  };
  createdAt: string;
  updatedAt: string;
}

export interface MacCorporateKamLeaderboardRow {
  id: string;
  kamName: string;
  division: MacCorporateDivision;
  monthlyMrcTargetBdt: number;
  monthlyOtcTargetBdt: number;
  commissionPct: number;
  dealsCount: number;
  achievedMrcBdt: number;
  achievedOtcBdt: number;
  achievementPct: number;
  earnedCommissionBdt: number;
}

export interface MacCorporateOverviewResponse {
  scope: {
    lockedDivision: MacCorporateDivision | null;
    canCreateDeal: boolean;
    canRecordWorkOrder: boolean;
    canApproveFeasibility: boolean;
    canCommissionUat: boolean;
    canManageTargets: boolean;
  };
  deals: MacCorporateDealRecord[];
  kamLeaderboard: MacCorporateKamLeaderboardRow[];
  teamRoster: StaffAccount[];
  summary: {
    totalDeals: number;
    pendingFeasibility: number;
    readyForPo: number;
    inCommissioning: number;
    billingActiveCount: number;
    activeMrcBdt: number;
    pipelineMrcBdt: number;
    activeOtcBdt: number;
  };
}

export const macCorporateApi = {
  getOverview: (token: string) =>
    apiFetch<MacCorporateOverviewResponse>('/api/mac-corporate/overview', {}, token),

  createDeal: (
    token: string,
    payload: {
      division: MacCorporateDivision;
      clientCompany: string;
      contactName?: string;
      contactPhone: string;
      locationAddress: string;
      district?: string;
      serviceType: MacCorporateServiceType;
      requestedMbps: number;
      proposedMrcBdt: number;
      proposedOtcBdt: number;
      contractMonths?: number;
      slaTargetPct?: string;
      nearestPop?: string;
      notes?: string;
    }
  ) =>
    apiFetch<{ deal: MacCorporateDealRecord; message: string }>(
      '/api/mac-corporate/deals',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  submitFeasibility: (
    token: string,
    id: string,
    payload: {
      status: 'Feasible' | 'Not Feasible';
      nearestPop: string;
      nttnCarrier: string;
      fiberDistanceMeters: number;
      capexEstimateBdt: number;
      nttnMonthlyCostBdt: number;
      engineerNotes?: string;
    }
  ) =>
    apiFetch<{ deal: MacCorporateDealRecord; message: string }>(
      `/api/mac-corporate/deals/${encodeURIComponent(id)}/feasibility`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  recordWorkOrder: (
    token: string,
    id: string,
    payload: {
      poReference: string;
      proposedMrcBdt?: number;
      proposedOtcBdt?: number;
    }
  ) =>
    apiFetch<{ deal: MacCorporateDealRecord; message: string }>(
      `/api/mac-corporate/deals/${encodeURIComponent(id)}/work-order`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  commissionLink: (
    token: string,
    id: string,
    payload: {
      vlanId?: number;
      publicIpBlock?: string;
      bgpAsn?: string;
      primaryUplink: string;
      backupUplink?: string;
      oltPort?: string;
    }
  ) =>
    apiFetch<{ deal: MacCorporateDealRecord; message: string }>(
      `/api/mac-corporate/deals/${encodeURIComponent(id)}/commission`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  completeUatHandover: (
    token: string,
    id: string,
    payload: {
      uatDownloadMbps: number;
      uatUploadMbps: number;
      uatLatencyMs: number;
      uatSignedBy: string;
    }
  ) =>
    apiFetch<{ deal: MacCorporateDealRecord; message: string }>(
      `/api/mac-corporate/deals/${encodeURIComponent(id)}/uat-handover`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  saveKamTarget: (
    token: string,
    payload: {
      kamName: string;
      division: MacCorporateDivision;
      monthlyMrcTargetBdt: number;
      monthlyOtcTargetBdt: number;
      commissionPct: number;
    }
  ) =>
    apiFetch<{ message: string }>(
      '/api/mac-corporate/kam-targets',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
};

// ============================================================================
// AUTOMATED MONTHLY BILLING CRON & AUTO-SUSPEND SCHEDULER API
// ============================================================================
export interface BillingSchedulerRunRecord {
  id: string;
  executedAt: string;
  trigger: 'cron' | 'manual';
  actorName: string;
  dryRun: boolean;
  invoicesGenerated: number;
  remindersSent: number;
  suspendedCount: number;
  vipProtectedCount: number;
  summary: string;
}

export interface BillingSchedulerConfig {
  cronEnabled: boolean;
  autoGenerateMonthlyInvoices: boolean;
  autoSendPreDueSms: boolean;
  autoDisconnectEnabled: boolean;
  graceDays: number;
  preDueReminderDays: number[];
  runHourUtc: number;
  lastAutoRunDate?: string;
  lastRunAt?: string;
  runs: BillingSchedulerRunRecord[];
}

export interface BillingSchedulerTargetPreview {
  subscriberId: string;
  userId: string;
  fullName: string;
  phone: string;
  zone: string;
  packageName: string;
  monthlyFee: number;
  dueAmount: number;
  nextBillingDate: string;
  vipPostpaid: boolean;
  action: 'Generate Invoice' | 'Pre-Due SMS Reminder' | 'Grace Auto-Suspend' | 'VIP Protected';
  reason: string;
}

export interface BillingSchedulerPreviewSnapshot {
  evaluatedAt: string;
  counts: {
    toInvoice: number;
    toRemind: number;
    toSuspend: number;
    vipProtected: number;
  };
  targets: BillingSchedulerTargetPreview[];
}

export const billingSchedulerApi = {
  getStatus: (token: string) =>
    apiFetch<{ config: BillingSchedulerConfig; preview: BillingSchedulerPreviewSnapshot }>(
      '/api/ops/billing-scheduler/status',
      {},
      token
    ),

  updateConfig: (
    token: string,
    payload: Partial<
      Pick<
        BillingSchedulerConfig,
        | 'cronEnabled'
        | 'autoGenerateMonthlyInvoices'
        | 'autoSendPreDueSms'
        | 'autoDisconnectEnabled'
        | 'graceDays'
        | 'preDueReminderDays'
        | 'runHourUtc'
      >
    >
  ) =>
    apiFetch<{
      config: BillingSchedulerConfig;
      preview: BillingSchedulerPreviewSnapshot;
      message: string;
    }>(
      '/api/ops/billing-scheduler/config',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  execute: (token: string, dryRun = false) =>
    apiFetch<{
      config: BillingSchedulerConfig;
      run: BillingSchedulerRunRecord;
      preview: BillingSchedulerPreviewSnapshot;
    }>(
      '/api/ops/billing-scheduler/execute',
      { method: 'POST', body: JSON.stringify({ dryRun }) },
      token
    ),
};

// ============================================================================
// DEDICATED CORPORATE / B2B CLIENT SELF-SERVICE PORTAL API (/corporate-client)
// ============================================================================
export interface CorporateClientDemoOption {
  circuitId: string;
  companyName: string;
  serviceType: string;
  committedMbps: number;
  demoPin?: string;
}

export interface CorporateClientVatInvoice {
  invoiceNo: string;
  billingMonth: string;
  mushakNo: string;
  baseAmountBdt: number;
  vat5PctBdt: number;
  totalBdt: number;
  status: 'Paid' | 'Due';
  issuedAt: string;
  paidAt?: string;
}

export interface CorporateClientAccountView {
  id: string;
  circuitId: string;
  companyName: string;
  industry: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  binNumber: string;
  serviceType: string;
  committedMbps: number;
  burstableMbps: number;
  p95Mbps: number;
  primaryPop: string;
  backupPop: string;
  vlanId: number;
  publicIpBlock: string;
  asnNumber: string;
  slaTargetPct: number;
  currentUptimePct: number;
  avgLatencyMs: number;
  packetLossPct: number;
  monthlyMrcBdt: number;
  status: 'Active' | 'Degraded' | 'Maintenance';
  invoices: CorporateClientVatInvoice[];
}

export interface CorporateClientMrtgPoint {
  hourLabel: string;
  inboundMbps: number;
  outboundMbps: number;
  p95Mbps: number;
}

export interface CorporateClientTicketView {
  id: string;
  ticketNo: string;
  circuitId: string;
  subject: string;
  priority: 'Critical' | 'High' | 'Normal';
  category: 'Latency / Packet Loss' | 'BGP / Routing' | 'Link Down' | 'Bandwidth Upgrade' | 'Billing / VAT';
  status: 'Open' | 'Investigating' | 'Resolved';
  nocNote: string;
  createdAt: string;
  updatedAt: string;
}

export const corporateClientApi = {
  getDemoAccounts: () =>
    apiFetch<{ accounts: CorporateClientDemoOption[] }>('/api/corporate-client/demo-accounts'),

  login: (circuitId: string, accessPin: string) =>
    apiFetch<{ token: string; account: CorporateClientAccountView }>('/api/corporate-client/login', {
      method: 'POST',
      body: JSON.stringify({ circuitId, accessPin }),
    }),

  getDashboard: (token: string) =>
    apiFetch<{
      account: CorporateClientAccountView;
      mrtg24h: CorporateClientMrtgPoint[];
      tickets: CorporateClientTicketView[];
      ispBrand: { companyName: string; supportPhone: string; binNumber: string };
    }>('/api/corporate-client/dashboard', {}, token),

  createTicket: (
    token: string,
    payload: {
      subject: string;
      category: CorporateClientTicketView['category'];
      priority: CorporateClientTicketView['priority'];
    }
  ) =>
    apiFetch<{
      ticket: CorporateClientTicketView;
      tickets: CorporateClientTicketView[];
      message: string;
    }>(
      '/api/corporate-client/tickets',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
};

// ============================================================================
// BANGLADESH SMS GATEWAY & SIGNED PAYMENT WEBHOOK DIAGNOSTIC API
// ============================================================================
export const gatewayTestApi = {
  testPaymentWebhook: (
    token: string,
    payload: { provider: 'bKash' | 'Nagad' | 'SSLCommerz'; subscriberUserId?: string; amountBdt?: number }
  ) =>
    apiFetch<{
      ok: boolean;
      provider: string;
      webhookUrl: string;
      signatureHeader: string;
      signaturePreview: string;
      hmacVerified: boolean;
      subscriberChecked: string;
      autoReconnectReady: boolean;
      secretSource: string;
      message: string;
    }>(
      '/api/admin/test-webhook-payment',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  testSmsGateway: (
    token: string,
    payload: { smsApiUrl: string; smsApiKey?: string; presetName?: string }
  ) =>
    apiFetch<{
      ok: boolean;
      reachable: boolean;
      httpStatus: number;
      hasApiKey: boolean;
      mode: string;
      hostname: string;
      message: string;
    }>(
      '/api/admin/test-sms-gateway',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
};

// ============================================================================
// OFFLINE SYNC QUEUE, FIELD PUSH/WHATSAPP DISPATCH & MUSHAK 6.3 AUTO-EMAIL API
// ============================================================================
export interface OfflineSyncQueueItem {
  clientQueueId: string;
  kind: 'Ticket Note' | 'Fiber Cut Update' | 'Cash Collection Receipt' | 'ONU Swap';
  targetRef: string;
  detail: string;
  amountBdt?: number;
  capturedAt: string;
}

export const opsFieldApi = {
  syncOfflineBatch: (token: string, items: OfflineSyncQueueItem[]) =>
    apiFetch<{
      ok: boolean;
      syncedIds: string[];
      processedCount: number;
      skippedDuplicates: number;
      message: string;
    }>(
      '/api/ops/offline-sync/batch',
      { method: 'POST', body: JSON.stringify({ items }) },
      token
    ),

  dispatchPushAlert: (
    token: string,
    payload: {
      targetGroup: 'field-engineers' | 'resellers' | 'all-ops';
      eventPreset: 'ONU LOS Cut' | 'New Install Assigned' | 'Reseller Wallet / Due Alert';
      message: string;
      gpsPin?: string;
    }
  ) =>
    apiFetch<{
      ok: boolean;
      targetCount: number;
      whatsappShareText: string;
      channel: string;
      delivered: boolean;
      message: string;
    }>(
      '/api/ops/push-dispatch',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  dispatchMonthlyMushakEmails: (
    token: string,
    payload?: { billingMonth?: string; circuitIds?: string[] }
  ) =>
    apiFetch<{
      ok: boolean;
      dispatchedCount: number;
      sentViaResendCount: number;
      sandboxCount: number;
      billingMonth: string;
      mode: string;
      results: Array<{
        circuitId: string;
        companyName: string;
        contactEmail: string;
        invoiceNo: string;
        mushakNo: string;
        totalBdt: number;
        status: string;
      }>;
      message: string;
    }>(
      '/api/ops/invoices/auto-email-dispatch',
      { method: 'POST', body: JSON.stringify(payload || {}) },
      token
    ),
};

// ============================================================================
// STANDALONE MULTINATIONAL IIG COMPANY PORTAL & ROLE MANAGEMENT API (/iig-portal)
// ============================================================================
export interface IigDirectoryAccountOption {
  id: string;
  employeeCode: string;
  fullName: string;
  designation: string;
  department: string;
  popRegion: string;
  roleKey: import('../types').IigRoleKey;
  status: 'Active' | 'Suspended';
}

export const iigPortalApi = {
  getDirectory: () =>
    apiFetch<{
      companyProfile: import('../types').IigCompanyProfile;
      roles: import('../types').IigRoleDefinition[];
      accounts: IigDirectoryAccountOption[];
    }>('/api/iig-portal/directory'),

  login: (employeeCode: string, passcode: string) =>
    apiFetch<{
      token: string;
      staff: import('../types').IigStaffPublicView;
      companyProfile: import('../types').IigCompanyProfile;
    }>('/api/iig-portal/login', {
      method: 'POST',
      body: JSON.stringify({ employeeCode, passcode }),
    }),

  getWorkspace: (token: string) =>
    apiFetch<import('../types').IigPortalWorkspaceData>(
      '/api/iig-portal/workspace',
      {},
      token
    ),

  toggleSubseaFault: (
    token: string,
    id: string,
    payload: { mode: 'fault' | 'restore'; faultKm?: number; repairShip?: string; etaHours?: number }
  ) =>
    apiFetch<{
      system: import('../types').IigSubseaSystem;
      message: string;
    }>(
      `/api/iig-portal/subsea/${encodeURIComponent(id)}/fault-toggle`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  switchBgpSession: (
    token: string,
    id: string,
    state: 'Established' | 'Drain / Backup' | 'Failover Active'
  ) =>
    apiFetch<{
      session: import('../types').IigBgpSession;
      message: string;
    }>(
      `/api/iig-portal/bgp/${encodeURIComponent(id)}/switch`,
      { method: 'POST', body: JSON.stringify({ state }) },
      token
    ),

  createCircuit: (
    token: string,
    payload: {
      customerName: string;
      country: string;
      corridor: string;
      serviceType: import('../types').IigWholesaleCircuit['serviceType'];
      capacityGbps: 10 | 40 | 100 | 400;
      protectionMode: import('../types').IigWholesaleCircuit['protectionMode'];
      contractType: import('../types').IigWholesaleCircuit['contractType'];
      monthlyUsd: number;
    }
  ) =>
    apiFetch<{
      circuit: import('../types').IigWholesaleCircuit;
      message: string;
    }>(
      '/api/iig-portal/circuits',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  createSettlement: (
    token: string,
    payload: {
      counterparty: string;
      country: string;
      direction: 'Receivable' | 'Payable';
      amount: number;
      currency: import('../types').IigCurrency;
      dueDate: string;
    }
  ) =>
    apiFetch<{
      settlement: import('../types').IigSwiftSettlement;
      message: string;
    }>(
      '/api/iig-portal/settlements',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  reconcileSettlement: (
    token: string,
    id: string,
    payload?: { swiftRef?: string; mode?: 'Settled' | 'Bilateral Netted' }
  ) =>
    apiFetch<{
      settlement: import('../types').IigSwiftSettlement;
      message: string;
    }>(
      `/api/iig-portal/settlements/${encodeURIComponent(id)}/settle`,
      { method: 'POST', body: JSON.stringify(payload || {}) },
      token
    ),

  issueRfo: (
    token: string,
    payload: {
      title: string;
      affectedSystem: string;
      outageMinutes: number;
      protectionSwitchMs: number;
      rootCause: string;
      remediation: string;
      slaCreditPct: number;
    }
  ) =>
    apiFetch<{
      rfo: import('../types').IigRfoReport;
      message: string;
    }>(
      '/api/iig-portal/rfo',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateRolePermissions: (
    token: string,
    roleKey: import('../types').IigRoleKey,
    payload: { defaultPermissions: import('../types').IigPermissionKey[]; summary?: string }
  ) =>
    apiFetch<{
      role: import('../types').IigRoleDefinition;
      staff: import('../types').IigStaffPublicView[];
      message: string;
    }>(
      `/api/iig-portal/roles/${encodeURIComponent(roleKey)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  createCustomRole: (
    token: string,
    payload: {
      title: string;
      key?: string;
      department?: string;
      clearanceLevel?: 'L4 Executive' | 'L3 Management' | 'L2 Operations' | 'L1 Partner';
      summary?: string;
      defaultPermissions: import('../types').IigPermissionKey[];
    }
  ) =>
    apiFetch<{
      role: import('../types').IigRoleDefinition;
      roles: import('../types').IigRoleDefinition[];
      message: string;
    }>(
      '/api/iig-portal/roles',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  deleteCustomRole: (token: string, roleKey: import('../types').IigRoleKey) =>
    apiFetch<{
      deleted: boolean;
      roles: import('../types').IigRoleDefinition[];
      message: string;
    }>(
      `/api/iig-portal/roles/${encodeURIComponent(roleKey)}`,
      { method: 'DELETE' },
      token
    ),

  createStaffMember: (
    token: string,
    payload: {
      employeeCode: string;
      fullName: string;
      email?: string;
      designation?: string;
      popRegion: string;
      roleKey: import('../types').IigRoleKey;
      passcode: string;
      mfaRequired?: boolean;
    }
  ) =>
    apiFetch<{
      staffMember: import('../types').IigStaffPublicView;
      staff: import('../types').IigStaffPublicView[];
      message: string;
    }>(
      '/api/iig-portal/staff',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateStaffMember: (
    token: string,
    id: string,
    payload: {
      roleKey?: import('../types').IigRoleKey;
      designation?: string;
      status?: 'Active' | 'Suspended';
      popRegion?: string;
      mfaRequired?: boolean;
      customPermissions?: import('../types').IigPermissionKey[];
      deniedPermissions?: import('../types').IigPermissionKey[];
      newPasscode?: string;
    }
  ) =>
    apiFetch<{
      staffMember: import('../types').IigStaffPublicView;
      staff: import('../types').IigStaffPublicView[];
      message: string;
    }>(
      `/api/iig-portal/staff/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  listRtbh: (token: string) =>
    apiFetch<{ rtbhRules: import('../types').IigRtbhRule[] }>(
      '/api/iig-portal/rtbh',
      {},
      token
    ),

  announceRtbh: (
    token: string,
    payload: {
      prefix: string;
      mode: 'RTBH Blackhole (65535:666)' | 'FlowSpec Scrubbing (138901:999)';
      reason: string;
      customerName?: string;
    }
  ) =>
    apiFetch<{
      rule: import('../types').IigRtbhRule;
      rtbhRules: import('../types').IigRtbhRule[];
      message: string;
    }>(
      '/api/iig-portal/rtbh',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  withdrawRtbh: (token: string, id: string) =>
    apiFetch<{
      rule: import('../types').IigRtbhRule;
      rtbhRules: import('../types').IigRtbhRule[];
      message: string;
    }>(
      `/api/iig-portal/rtbh/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),
};

// ============================================================================
// STRUCTURED IIG CATALOG, LATENCY MATRIX & B2B QUOTE MANAGEMENT API
// ============================================================================
export const iigCmsApi = {
  getPublicCatalog: () =>
    instantPublicFetch<{
      sectionConfig?: import('../types').IigSectionConfig;
      services: import('../types').IigServicePackageItem[];
      pops: import('../types').IigPopLatencyItem[];
      maintenanceEvents?: import('../types').IigMaintenanceRfoEvent[];
      publicConnectors?: {
        lookingGlassMode: 'simulated' | 'frr-http-proxy';
        peeringDbLiveEnabled: boolean;
      };
      updatedAt: string;
    }>('/api/public/iig-catalog', 45000),

  lookupPeeringDb: (asn: string) =>
    apiFetch<import('../types').IigPeeringDbResult>(
      `/api/public/iig-peeringdb/${encodeURIComponent(asn)}`
    ),

  runPublicLookingGlass: (payload: {
    routerPopId: string;
    queryType: import('../types').IigLookingGlassQueryType;
    target: string;
  }) =>
    apiFetch<import('../types').IigLookingGlassResult>('/api/public/iig-looking-glass', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  submitPublicQuote: (payload: {
    companyName: string;
    contactName: string;
    businessEmail: string;
    phoneNumber: string;
    asnNumber?: string;
    serviceType: import('../types').IigQuoteServiceType;
    requiredCapacityGbps: number;
    preferredPop: string;
    estimatedMonthlyUsd?: number;
    protectionMode?: import('../types').IigProtectionOption;
    contractTermMonths?: import('../types').IigContractTermMonths;
    burstPolicy?: import('../types').IigBurstPolicy;
  }) =>
    apiFetch<{
      referenceId: string;
      receivedAt: string;
      emailDispatchStatus?: string;
      quote: import('../types').IigB2bQuoteInquiry;
    }>('/api/public/iig-quotes', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),

  getAdminWorkspace: (token: string) =>
    apiFetch<import('../types').IigCmsAdminWorkspace>(
      '/api/admin/iig-cms',
      {},
      token
    ),

  updateSectionConfig: (
    token: string,
    payload: Partial<{
      isSectionVisible: boolean;
      showIigPortalButton: boolean;
      showRedundancyDiagram: boolean;
      showQuoteForm: boolean;
      showLookingGlass: boolean;
      showPeeringPolicy: boolean;
      showBackboneMap: boolean;
      showColocationDarkFiber: boolean;
      showComplianceSla: boolean;
      showCoverageFinder: boolean;
      showMaintenanceRfo: boolean;
      showMrcCalculator: boolean;
      eyebrow: string;
      headline: string;
      subtitle: string;
      quickStats: import('../types').IigQuickStatConfig[];
    }>
  ) =>
    apiFetch<{
      sectionConfig: import('../types').IigSectionConfig;
      message: string;
    }>(
      '/api/admin/iig-cms/section-config',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  createService: (
    token: string,
    payload: {
      title: string;
      subtitle: string;
      iconKey: import('../types').IigServiceIconKey;
      accentColor: import('../types').IigServiceAccentColor;
      specs: string[];
      tierLabel: string;
      slaCommitment: string;
      sortOrder?: number;
      isActive?: boolean;
    }
  ) =>
    apiFetch<{
      service: import('../types').IigServicePackageItem;
      services: import('../types').IigServicePackageItem[];
      message: string;
    }>(
      '/api/admin/iig-cms/services',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateService: (
    token: string,
    id: string,
    payload: Partial<{
      title: string;
      subtitle: string;
      iconKey: import('../types').IigServiceIconKey;
      accentColor: import('../types').IigServiceAccentColor;
      specs: string[];
      tierLabel: string;
      slaCommitment: string;
      sortOrder: number;
      isActive: boolean;
    }>
  ) =>
    apiFetch<{
      service: import('../types').IigServicePackageItem;
      services: import('../types').IigServicePackageItem[];
      message: string;
    }>(
      `/api/admin/iig-cms/services/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  deleteService: (token: string, id: string) =>
    apiFetch<{
      services: import('../types').IigServicePackageItem[];
      message: string;
    }>(
      `/api/admin/iig-cms/services/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  createPop: (
    token: string,
    payload: {
      popName: string;
      facility: string;
      routeType: string;
      routeCategory: import('../types').IigPopRouteCategory;
      backupPath: string;
      avgLatencyMs: number;
      jitter: string;
      slaTarget: string;
      sortOrder?: number;
      isActive?: boolean;
    }
  ) =>
    apiFetch<{
      pop: import('../types').IigPopLatencyItem;
      pops: import('../types').IigPopLatencyItem[];
      message: string;
    }>(
      '/api/admin/iig-cms/pops',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updatePop: (
    token: string,
    id: string,
    payload: Partial<{
      popName: string;
      facility: string;
      routeType: string;
      routeCategory: import('../types').IigPopRouteCategory;
      backupPath: string;
      avgLatencyMs: number;
      jitter: string;
      slaTarget: string;
      sortOrder: number;
      isActive: boolean;
    }>
  ) =>
    apiFetch<{
      pop: import('../types').IigPopLatencyItem;
      pops: import('../types').IigPopLatencyItem[];
      message: string;
    }>(
      `/api/admin/iig-cms/pops/${encodeURIComponent(id)}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  deletePop: (token: string, id: string) =>
    apiFetch<{
      pops: import('../types').IigPopLatencyItem[];
      message: string;
    }>(
      `/api/admin/iig-cms/pops/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  updateQuote: (
    token: string,
    id: string,
    payload: {
      status?: import('../types').IigQuoteStatus;
      adminNotes?: string;
    }
  ) =>
    apiFetch<{
      quote: import('../types').IigB2bQuoteInquiry;
      quotes: import('../types').IigB2bQuoteInquiry[];
      message: string;
    }>(
      `/api/admin/iig-cms/quotes/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  deleteQuote: (token: string, id: string) =>
    apiFetch<{
      quotes: import('../types').IigB2bQuoteInquiry[];
      message: string;
    }>(
      `/api/admin/iig-cms/quotes/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  sendQuoteLoa: (token: string, id: string) =>
    apiFetch<{
      quote: import('../types').IigB2bQuoteInquiry;
      quotes: import('../types').IigB2bQuoteInquiry[];
      message: string;
    }>(
      `/api/admin/iig-cms/quotes/${encodeURIComponent(id)}/send-loa`,
      { method: 'POST' },
      token
    ),

  updateConnectors: (
    token: string,
    payload: Partial<import('../types').IigCmsConnectorConfig>
  ) =>
    apiFetch<{
      connectors: import('../types').IigCmsConnectorConfig;
      message: string;
    }>(
      '/api/admin/iig-cms/connectors',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  createMaintenanceEvent: (
    token: string,
    payload: {
      kind: 'Planned Maintenance' | 'Incident RFO';
      title: string;
      affectedPath: string;
      windowStart: string;
      windowEnd: string;
      impactSummary: string;
      rootCause?: string;
      status?: 'Scheduled' | 'In Progress' | 'Completed' | 'Resolved';
    }
  ) =>
    apiFetch<{
      event: import('../types').IigMaintenanceRfoEvent;
      maintenanceEvents: import('../types').IigMaintenanceRfoEvent[];
      message: string;
    }>(
      '/api/admin/iig-cms/maintenance',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateMaintenanceEvent: (
    token: string,
    id: string,
    payload: Partial<{
      status: 'Scheduled' | 'In Progress' | 'Completed' | 'Resolved';
      impactSummary: string;
      rootCause: string;
    }>
  ) =>
    apiFetch<{
      event: import('../types').IigMaintenanceRfoEvent;
      maintenanceEvents: import('../types').IigMaintenanceRfoEvent[];
      message: string;
    }>(
      `/api/admin/iig-cms/maintenance/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  deleteMaintenanceEvent: (token: string, id: string) =>
    apiFetch<{
      maintenanceEvents: import('../types').IigMaintenanceRfoEvent[];
      message: string;
    }>(
      `/api/admin/iig-cms/maintenance/${encodeURIComponent(id)}`,
      { method: 'DELETE' },
      token
    ),

  // --- IIG <-> HEAD PORTAL ACCESS & PACKAGE / DEMO REQUESTS ---
  getAccessPolicy: (token?: string | null, tenantId?: string) => {
    const qs = tenantId ? `?tenantId=${encodeURIComponent(tenantId)}` : '';
    return apiFetch<{
      policy: import('../types').IigHeadBridgePolicy;
      activeTenantId: string;
      activeTenantName: string;
      grant: import('../types').IigTenantAccessGrant;
      requests: import('../types').IigPackageAccessRequest[];
    }>(`/api/iig/access-policy${qs}`, {}, token || undefined);
  },

  submitHeadIigPackageRequest: (
    token: string,
    payload: {
      requestType: import('../types').IigBridgeRequestType;
      billingCycle?: 'Monthly' | 'Annual (15% Off)';
      tenantId?: string;
      contactEmail?: string;
      contactPhone?: string;
      notes?: string;
    }
  ) =>
    apiFetch<{
      request: import('../types').IigPackageAccessRequest;
      grant: import('../types').IigTenantAccessGrant;
      policy: import('../types').IigHeadBridgePolicy;
      message: string;
    }>(
      '/api/head/iig-package-request',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  submitIigHeadAccessRequest: (
    payload: {
      requestType: import('../types').IigBridgeRequestType;
      tenantId?: string;
      companyName?: string;
      requesterName?: string;
      contactEmail?: string;
      contactPhone?: string;
      notes?: string;
    },
    token?: string | null
  ) =>
    apiFetch<{
      request: import('../types').IigPackageAccessRequest;
      grant: import('../types').IigTenantAccessGrant;
      policy: import('../types').IigHeadBridgePolicy;
      demoSession?: {
        token: string;
        role: PortalRole;
        actorId: string;
        actorName: string;
        employeeCode?: string;
        permissions?: StaffPermission[];
      };
      message: string;
    }>(
      '/api/iig/head-access-request',
      { method: 'POST', body: JSON.stringify(payload) },
      token || undefined
    ),

  openHeadPortalFromIig: (token?: string | null) =>
    apiFetch<{
      session: {
        token: string;
        role: PortalRole;
        actorId: string;
        actorName: string;
        employeeCode?: string;
        permissions?: StaffPermission[];
      };
      grant: import('../types').IigTenantAccessGrant;
      message: string;
    }>('/api/iig/open-head-bridge', { method: 'POST' }, token || undefined),
};

export interface IigInfraPortalSnapshotDto {
  portalId: string;
  devices: import('../utils/iigInfrastructureCatalog').IigEngineerDeviceRecord[];
  ipamPools: import('../utils/iigInfrastructureCatalog').IigIpamPoolRecord[];
  asnPeers: import('../utils/iigInfrastructureCatalog').IigAsnPeerRecord[];
  updatedAt: string;
  updatedBy: string;
}

export const iigInfraApi = {
  getPortalSnapshot: (token: string, portalId: string) =>
    apiFetch<{ portalId: string; snapshot: IigInfraPortalSnapshotDto | null }>(
      `/api/iig-infra/${encodeURIComponent(portalId || 'primary-iig-portal')}`,
      {},
      token
    ),

  savePortalSnapshot: (
    token: string,
    portalId: string,
    payload: Partial<{
      devices: import('../utils/iigInfrastructureCatalog').IigEngineerDeviceRecord[];
      ipamPools: import('../utils/iigInfrastructureCatalog').IigIpamPoolRecord[];
      asnPeers: import('../utils/iigInfrastructureCatalog').IigAsnPeerRecord[];
      updatedBy: string;
    }>
  ) =>
    apiFetch<{ snapshot: IigInfraPortalSnapshotDto; message: string }>(
      `/api/iig-infra/${encodeURIComponent(portalId || 'primary-iig-portal')}`,
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),
};

export type EnterpriseCurrencyDto = 'USD' | 'SGD' | 'EUR' | 'AED' | 'BDT';
export type DataResidencyRegionDto = 'BD-DHAKA' | 'APAC-SG' | 'EU-FRANKFURT' | 'MENA-UAE';
export type SsoProviderTypeDto = 'oidc' | 'saml2';
export type HardwareProbeProtocolDto = 'HTTP-LookingGlass' | 'TCP-Socket' | 'UDP-SNMP' | 'UDP-RADIUS';

export interface EnterprisePaymentOrderDto {
  id: string;
  invoiceRef: string;
  customerName: string;
  customerEmail: string;
  circuitCode: string;
  currency: EnterpriseCurrencyDto;
  amount: number;
  method: 'Stripe Checkout' | 'SWIFT MT103 Wire';
  mode: 'live' | 'sandbox';
  status: 'Pending' | 'Paid (Stripe Verified)' | 'Settled (SWIFT MT103)' | 'Expired';
  stripeSessionId?: string;
  checkoutUrl?: string;
  swiftBic?: string;
  swiftUetr?: string;
  valueDate?: string;
  paidAt?: string;
  createdAt: string;
  createdBy: string;
}

export interface EnterpriseSsoConfigDto {
  enabled: boolean;
  providerType: SsoProviderTypeDto;
  providerName: string;
  issuerUrl: string;
  clientId: string;
  allowedDomains: string[];
  defaultRoleKey: string;
  enforceMfa: boolean;
  discoveredEndpoints?: {
    authorizationEndpoint: string;
    tokenEndpoint: string;
    jwksUri: string;
    checkedAt: string;
  };
  updatedAt: string;
  updatedBy: string;
}

export interface EnterpriseHardwareConnectorDto {
  id: string;
  nodeName: string;
  vendor: string;
  popLocation: string;
  protocol: HardwareProbeProtocolDto;
  hostOrUrl: string;
  port: number;
  status: 'Online' | 'Degraded' | 'Unreachable' | 'Untested';
  lastRttMs: number | null;
  lastProbeDetail: string;
  lastCheckedAt: string;
}

export interface EnterpriseMsaContractDto {
  id: string;
  contractCode: string;
  customerCompany: string;
  country: string;
  serviceScope: string;
  slaCommitmentPct: string;
  dataResidency: DataResidencyRegionDto;
  monthlyCommitUsd: number;
  termMonths: number;
  status: 'Draft' | 'Sent for Acceptance' | 'Signed & Active';
  signedByName?: string;
  signedByTitle?: string;
  signedByEmail?: string;
  signedAt?: string;
  acceptanceSha256?: string;
  createdAt: string;
}

export interface CompliancePostureConfigDto {
  primaryRegion: DataResidencyRegionDto;
  failoverRegion: DataResidencyRegionDto;
  auditRetentionDays: number;
  gdprDpaAccepted: boolean;
  iso27001ControlsActive: boolean;
  soc2Type2LoggingActive: boolean;
  updatedAt: string;
}

export interface ImmutableAuditEntryDto {
  seq: number;
  id: string;
  timestamp: string;
  actor: string;
  category: 'Payment' | 'Enterprise SSO' | 'Hardware Probe' | 'MSA Contract' | 'Compliance';
  action: string;
  detail: string;
  prevHash: string;
  entryHash: string;
}

export interface MultinationalEnterpriseOverviewDto {
  paymentOrders: EnterprisePaymentOrderDto[];
  ssoConfig: EnterpriseSsoConfigDto;
  hardwareConnectors: EnterpriseHardwareConnectorDto[];
  msaContracts: EnterpriseMsaContractDto[];
  compliancePosture: CompliancePostureConfigDto;
  auditLedger: ImmutableAuditEntryDto[];
  updatedAt: string;
  runtimeFlags: {
    stripeLiveConfigured: boolean;
    stripeWebhookConfigured: boolean;
    oidcSecretConfigured: boolean;
    resendConfigured: boolean;
  };
  auditVerification: {
    valid: boolean;
    checkedEntries: number;
    brokenAtSeq?: number;
  };
}

export const iigEnterpriseApi = {
  getOverview: (token: string) =>
    apiFetch<MultinationalEnterpriseOverviewDto>('/api/iig-enterprise/overview', {}, token),

  createCheckout: (
    token: string,
    payload: {
      invoiceRef: string;
      customerName: string;
      customerEmail: string;
      circuitCode: string;
      currency: EnterpriseCurrencyDto;
      amount: number;
    }
  ) =>
    apiFetch<{
      order: EnterprisePaymentOrderDto;
      overview: MultinationalEnterpriseOverviewDto;
      message: string;
    }>(
      '/api/iig-enterprise/payments/checkout',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  completeSandboxPayment: (token: string, orderId: string) =>
    apiFetch<{
      order: EnterprisePaymentOrderDto;
      overview: MultinationalEnterpriseOverviewDto;
      message: string;
    }>(
      `/api/iig-enterprise/payments/${encodeURIComponent(orderId)}/sandbox-complete`,
      { method: 'POST' },
      token
    ),

  recordSwiftMt103: (
    token: string,
    payload: {
      invoiceRef: string;
      customerName: string;
      customerEmail?: string;
      circuitCode?: string;
      currency: EnterpriseCurrencyDto;
      amount: number;
      swiftBic: string;
      swiftUetr: string;
      valueDate?: string;
    }
  ) =>
    apiFetch<{
      order: EnterprisePaymentOrderDto;
      overview: MultinationalEnterpriseOverviewDto;
      message: string;
    }>(
      '/api/iig-enterprise/payments/swift-mt103',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  saveSsoConfig: (
    token: string,
    payload: Partial<
      Pick<
        EnterpriseSsoConfigDto,
        | 'enabled'
        | 'providerType'
        | 'providerName'
        | 'issuerUrl'
        | 'clientId'
        | 'allowedDomains'
        | 'defaultRoleKey'
        | 'enforceMfa'
      >
    >
  ) =>
    apiFetch<{ overview: MultinationalEnterpriseOverviewDto; message: string }>(
      '/api/iig-enterprise/sso/config',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  discoverOidc: (token: string, issuerUrl: string) =>
    apiFetch<{
      discovered: NonNullable<EnterpriseSsoConfigDto['discoveredEndpoints']>;
      overview: MultinationalEnterpriseOverviewDto;
      message: string;
    }>(
      '/api/iig-enterprise/sso/discover',
      { method: 'POST', body: JSON.stringify({ issuerUrl }) },
      token
    ),

  getAuthorizeUrl: () =>
    apiFetch<{ authorizationUrl: string }>('/api/auth/sso/authorize'),

  addHardwareConnector: (
    token: string,
    payload: {
      nodeName: string;
      vendor: string;
      popLocation: string;
      protocol: HardwareProbeProtocolDto;
      hostOrUrl: string;
      port: number;
    }
  ) =>
    apiFetch<{
      connector: EnterpriseHardwareConnectorDto;
      overview: MultinationalEnterpriseOverviewDto;
      message: string;
    }>(
      '/api/iig-enterprise/hardware/connectors',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  probeHardwareConnector: (token: string, connectorId: string) =>
    apiFetch<{
      connector: EnterpriseHardwareConnectorDto;
      overview: MultinationalEnterpriseOverviewDto;
      message: string;
    }>(
      `/api/iig-enterprise/hardware/connectors/${encodeURIComponent(connectorId)}/probe`,
      { method: 'POST' },
      token
    ),

  deleteHardwareConnector: (token: string, connectorId: string) =>
    apiFetch<{ overview: MultinationalEnterpriseOverviewDto; message: string }>(
      `/api/iig-enterprise/hardware/connectors/${encodeURIComponent(connectorId)}`,
      { method: 'DELETE' },
      token
    ),

  createContract: (
    token: string,
    payload: {
      customerCompany: string;
      country: string;
      serviceScope: string;
      slaCommitmentPct: string;
      dataResidency: DataResidencyRegionDto;
      monthlyCommitUsd: number;
      termMonths: number;
    }
  ) =>
    apiFetch<{
      contract: EnterpriseMsaContractDto;
      overview: MultinationalEnterpriseOverviewDto;
      message: string;
    }>(
      '/api/iig-enterprise/contracts',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  signContract: (
    token: string,
    contractId: string,
    payload: {
      signedByName: string;
      signedByTitle: string;
      signedByEmail: string;
    }
  ) =>
    apiFetch<{
      contract: EnterpriseMsaContractDto;
      overview: MultinationalEnterpriseOverviewDto;
      message: string;
    }>(
      `/api/iig-enterprise/contracts/${encodeURIComponent(contractId)}/sign`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  saveCompliancePosture: (
    token: string,
    payload: Partial<
      Pick<
        CompliancePostureConfigDto,
        | 'primaryRegion'
        | 'failoverRegion'
        | 'auditRetentionDays'
        | 'gdprDpaAccepted'
        | 'iso27001ControlsActive'
        | 'soc2Type2LoggingActive'
      >
    >
  ) =>
    apiFetch<{ overview: MultinationalEnterpriseOverviewDto; message: string }>(
      '/api/iig-enterprise/compliance',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  verifyAuditChain: (token: string) =>
    apiFetch<{
      auditVerification: { valid: boolean; checkedEntries: number; brokenAtSeq?: number };
      message: string;
    }>('/api/iig-enterprise/audit/verify', {}, token),
};

export interface Pop360StaffMember {
  id: string;
  employeeCode: string;
  fullName: string;
  role: string;
  staffTier?: string;
  phone: string;
  zone: string;
  openTickets: number;
  liveGps: {
    lat: number;
    lng: number;
    speedKmh: number;
    batteryPct: number;
    currentTask: string;
    nearestPop: string;
    geofenceStatus: string;
    lastPingAt: string;
    trail: Array<{ lat: number; lng: number; at: string }>;
  } | null;
  recentAttendance: ErpAttendanceRecord[];
  recentWorkLogs: ErpDailyWorkLog[];
}

export interface Pop360SummaryPayload {
  pop: PopStation;
  router: {
    id: string;
    name: string;
    host: string;
    status: string;
    cpuLoad: number;
    activeSessions: number;
  } | null;
  olts: Array<{
    id: string;
    name: string;
    vendor: string;
    status: string;
    activeOnus: number;
    losCount: number;
  }>;
  powerStatus: PopPowerTelemetry | null;
  subscriberKpis: {
    total: number;
    online: number;
    offline: number;
    unpaid: number;
    suspended: number;
    losAlerts: number;
    totalDueBdt: number;
  };
  cameras: CctvCameraDevice[];
  availableCamerasToLink: Array<{
    id: string;
    name: string;
    location: string;
    protocol: 'RTSP' | 'HLS';
    status: string;
    popId?: string;
  }>;
  stockItems: Array<InventoryItem & { remainingQty: number; lowStock: boolean }>;
  stockSummary: {
    skuCount: number;
    totalUnits: number;
    remainingUnits: number;
    lowStockCount: number;
    stockValueBdt: number;
  };
  assignedStaff: Pop360StaffMember[];
  hasMarketingAssigned: boolean;
  salesQueries: MarketingLead[];
  connectionOrders: ConnectionOrder[];
  splitters: OpticalSplitter[];
  packages: PackagePlan[];
}

export const pop360Api = {
  getSummary: (token: string, popId: string) =>
    apiFetch<Pop360SummaryPayload>(`/api/pops/${encodeURIComponent(popId)}/summary-360`, {}, token),

  autoConnectCamera: (
    token: string,
    popId: string,
    payload: {
      existingCameraId?: string;
      name?: string;
      protocol?: 'RTSP' | 'HLS';
      streamUrl?: string;
    }
  ) =>
    apiFetch<{ camera: CctvCameraDevice; message: string }>(
      `/api/pops/${encodeURIComponent(popId)}/cameras/auto-connect`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  getFiberMap: (token: string, popId: string, date?: string) =>
    apiFetch<import('../types').PopFiberMapPayload>(
      `/api/pops/${encodeURIComponent(popId)}/fiber-map${date ? `?date=${encodeURIComponent(date)}` : ''}`,
      {},
      token
    ),

  addFiberNode: (
    token: string,
    popId: string,
    payload: {
      kind: import('../types').PopFiberNodeKind;
      label: string;
      code?: string;
      lat: number;
      lng: number;
      capacity?: string;
      coreColor?: string;
      notes?: string;
    }
  ) =>
    apiFetch<{ node: import('../types').PopFiberNode; message: string }>(
      `/api/pops/${encodeURIComponent(popId)}/fiber-map/nodes`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  deleteFiberNode: (token: string, popId: string, nodeId: string) =>
    apiFetch<{ deleted: boolean; message: string }>(
      `/api/pops/${encodeURIComponent(popId)}/fiber-map/nodes/${encodeURIComponent(nodeId)}`,
      { method: 'DELETE' },
      token
    ),

  addFiberRoute: (
    token: string,
    popId: string,
    payload: {
      kind: import('../types').PopFiberRouteKind;
      label: string;
      coreCount: '2C Drop' | '4C' | '12C' | '24C' | '48C' | '96C';
      points: Array<{ lat: number; lng: number }>;
      notes?: string;
    }
  ) =>
    apiFetch<{ route: import('../types').PopFiberRoute; message: string }>(
      `/api/pops/${encodeURIComponent(popId)}/fiber-map/routes`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  deleteFiberRoute: (token: string, popId: string, routeId: string) =>
    apiFetch<{ deleted: boolean; message: string }>(
      `/api/pops/${encodeURIComponent(popId)}/fiber-map/routes/${encodeURIComponent(routeId)}`,
      { method: 'DELETE' },
      token
    ),

  recordDailyTrackPoint: (
    token: string,
    popId: string,
    payload: {
      date?: string;
      lat: number;
      lng: number;
      stopLabel: string;
    }
  ) =>
    apiFetch<{ point: import('../types').PopDailyTrackPoint; message: string }>(
      `/api/pops/${encodeURIComponent(popId)}/fiber-map/daily-track`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),
};

// --- ENTERPRISE HRMS, PAYROLL, COMPLIANCE & WHITE-LABEL API CLIENT ---
export interface HrmsAdminDashboardPayload {
  kpis: {
    totalWorkforce: number;
    presentToday: number;
    pendingApprovals: number;
    pendingBreakdown: { leaves: number; swaps: number; overtime: number; cbas: number };
    openPositions: number;
    policyCompliancePct: number;
    expiringDocsCount: number;
    exceptionsCount: number;
  };
  openPositions: import('../types').ErpOpenPosition[];
  expiringDocs: import('../types').ErpDocumentVaultItem[];
  history: import('../types').ErpPayrollHistoryPoint[];
  departmentBreakdown: Array<{ department: string; count: number }>;
}

export interface HrmsAccountantDashboardPayload {
  kpis: {
    grossPayrollMtd: number;
    netDisbursed: number;
    statutoryDeducted: number;
    taxDeducted: number;
    pfDeducted: number;
    pendingSettlementsBdt: number;
    pendingSettlementsCount: number;
    activeLoansBalanceBdt: number;
  };
  history: import('../types').ErpPayrollHistoryPoint[];
  costDistribution: Array<{ label: string; amountBdt: number }>;
  currencySymbol: string;
}

export type HrmsEnrichedEmployee = import('../types').ErpEmployeeProfile & {
  dossier: import('../types').ErpEmployeeDossier;
  documents: import('../types').ErpDocumentVaultItem[];
  dependents: import('../types').ErpDependentRecord[];
  lifecycle: import('../types').ErpLifecycleEvent[];
  revisions: import('../types').ErpSalaryRevision[];
  loans: import('../types').ErpEmployeeLoan[];
  expiringDocsCount: number;
};

export interface HrmsOrgNode {
  id: string;
  employeeCode: string;
  fullName: string;
  designation: string;
  department: string;
  branchName: string;
  employmentStatus: import('../types').ErpEmploymentStatus;
  managerId: string | null;
  avatarInitials: string;
  avatarGradient: string;
}

export interface HrmsPayrollStudioPayload {
  month: string;
  preRun: import('../types').ErpPayrollPreRunReport;
  statutoryPreview: Array<{
    employeeId: string;
    employeeCode: string;
    fullName: string;
    department: string;
    branchName: string;
    bankName: string;
    bankAccountNo: string;
    bankRoutingNo: string;
    mfsWallet: string;
    baseSalaryBdt: number;
    allowanceBdt: number;
    overtimeBdt: number;
    attendanceDeductionBdt: number;
    salaryableDays: number;
    daysInMonth: number;
    loanDeductionBdt: number;
    annualGrossBdt: number;
    annualTaxBdt: number;
    monthlyTaxBdt: number;
    monthlyPfEmployeeBdt: number;
    monthlyPfEmployerBdt: number;
    stampFeeBdt: number;
    professionalTaxBdt: number;
    totalStatutoryEmployeeDeductionBdt: number;
    netTakeHomeBdt: number;
    payrollStatus: string;
  }>;
  revisions: import('../types').ErpSalaryRevision[];
  loans: import('../types').ErpEmployeeLoan[];
  settlements: import('../types').ErpFnfSettlement[];
  taxConfig: import('../types').ErpTaxStatutoryConfig;
  presets: Record<string, Partial<import('../types').ErpTaxStatutoryConfig>>;
  history: import('../types').ErpPayrollHistoryPoint[];
  whiteLabel: import('../types').ErpWhiteLabelConfig;
}

export const hrmsEnterpriseApi = {
  getAdminDashboard: (token: string) =>
    apiFetch<HrmsAdminDashboardPayload>('/api/hrms/dashboard/admin', {}, token),

  getAccountantDashboard: (token: string) =>
    apiFetch<HrmsAccountantDashboardPayload>('/api/hrms/dashboard/accountant', {}, token),

  listEmployees: (token: string) =>
    apiFetch<{ employees: HrmsEnrichedEmployee[]; openPositions: import('../types').ErpOpenPosition[] }>(
      '/api/hrms/employees',
      {},
      token
    ),

  createEmployee: (token: string, payload: Record<string, unknown>) =>
    apiFetch<{ employee: import('../types').ErpEmployeeProfile; message: string }>(
      '/api/hrms/employees',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateEmployee: (token: string, id: string, payload: Record<string, unknown>) =>
    apiFetch<{ employee: import('../types').ErpEmployeeProfile; message: string }>(
      `/api/hrms/employees/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  bulkImportCsv: (token: string, rows: Array<Record<string, unknown>>) =>
    apiFetch<{ createdCount: number; skipped: string[]; message: string }>(
      '/api/hrms/employees/bulk-csv',
      { method: 'POST', body: JSON.stringify({ rows }) },
      token
    ),

  getOrgChart: (token: string) =>
    apiFetch<{ nodes: HrmsOrgNode[] }>('/api/hrms/org-chart', {}, token),

  addDocument: (token: string, empId: string, payload: Record<string, unknown>) =>
    apiFetch<{ document: import('../types').ErpDocumentVaultItem; message: string }>(
      `/api/hrms/employees/${encodeURIComponent(empId)}/documents`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  addDependent: (token: string, empId: string, payload: Record<string, unknown>) =>
    apiFetch<{ dependent: import('../types').ErpDependentRecord; message: string }>(
      `/api/hrms/employees/${encodeURIComponent(empId)}/dependents`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  addLifecycleEvent: (token: string, empId: string, payload: Record<string, unknown>) =>
    apiFetch<{ event: import('../types').ErpLifecycleEvent; message: string }>(
      `/api/hrms/employees/${encodeURIComponent(empId)}/lifecycle`,
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  geofencePunch: (
    token: string,
    payload: { employeeId: string; lat: number; lng: number; punchType: 'IN' | 'OUT'; note?: string }
  ) =>
    apiFetch<import('../types').ErpGeofencePunchResult>(
      '/api/hrms/attendance/geofence-punch',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  getExceptions: (token: string) =>
    apiFetch<{
      geofencePunches: import('../types').ErpGeofencePunchLog[];
      geofenceExceptions: import('../types').ErpGeofencePunchLog[];
      pendingIpPunches: import('../types').ErpWebPunchRecord[];
      attendanceLocks: import('../types').ErpAttendanceLockState[];
    }>('/api/hrms/attendance/exceptions', {}, token),

  setAttendanceLock: (token: string, month: string, locked: boolean) =>
    apiFetch<{ lock: import('../types').ErpAttendanceLockState; message: string }>(
      '/api/hrms/attendance/lock',
      { method: 'PATCH', body: JSON.stringify({ month, locked }) },
      token
    ),

  getRoster: (token: string) =>
    apiFetch<{
      shifts: import('../types').ErpShiftDefinition[];
      roster: import('../types').ErpShiftRosterEntry[];
      shiftSwaps: import('../types').ErpShiftSwapRequest[];
      overtimeEntries: import('../types').ErpOvertimeEntry[];
      leaves: import('../types').ErpLeaveRequest[];
      geofencePunches: import('../types').ErpGeofencePunchLog[];
      attendanceLocks: import('../types').ErpAttendanceLockState[];
      employees: Array<{
        id: string;
        fullName: string;
        employeeCode: string;
        department: string;
        branchName: string;
        branchLat: number;
        branchLng: number;
        geofenceRadiusMeters: number;
      }>;
    }>('/api/hrms/roster', {}, token),

  autoGenerateRoster: (token: string, payload: { startDate: string; days: number; shiftCodes?: string[] }) =>
    apiFetch<{ roster: import('../types').ErpShiftRosterEntry[]; message: string }>(
      '/api/hrms/roster/auto-generate',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  createShiftSwap: (token: string, payload: Record<string, unknown>) =>
    apiFetch<{ swap: import('../types').ErpShiftSwapRequest; message: string }>(
      '/api/hrms/roster/swaps',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  decideShiftSwap: (token: string, id: string, status: 'Approved' | 'Rejected') =>
    apiFetch<{ swap: import('../types').ErpShiftSwapRequest; message: string }>(
      `/api/hrms/roster/swaps/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token
    ),

  logOvertime: (token: string, payload: Record<string, unknown>) =>
    apiFetch<{ entry: import('../types').ErpOvertimeEntry; message: string }>(
      '/api/hrms/roster/overtime',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  getPayrollStudio: (token: string, month: string) =>
    apiFetch<HrmsPayrollStudioPayload>(
      `/api/hrms/payroll/studio?month=${encodeURIComponent(month)}`,
      {},
      token
    ),

  createSalaryRevision: (token: string, payload: Record<string, unknown>) =>
    apiFetch<{ revision: import('../types').ErpSalaryRevision; message: string }>(
      '/api/hrms/payroll/revisions',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  createLoan: (token: string, payload: Record<string, unknown>) =>
    apiFetch<{ loan: import('../types').ErpEmployeeLoan; message: string }>(
      '/api/hrms/payroll/loans',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateLoan: (token: string, id: string, payload: { repayAmountBdt?: number; status?: 'Settled' }) =>
    apiFetch<{ loan: import('../types').ErpEmployeeLoan; message: string }>(
      `/api/hrms/payroll/loans/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify(payload) },
      token
    ),

  createFnfSettlement: (token: string, payload: Record<string, unknown>) =>
    apiFetch<{ settlement: import('../types').ErpFnfSettlement; message: string }>(
      '/api/hrms/payroll/settlements',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  saveTaxRules: (token: string, payload: Record<string, unknown>) =>
    apiFetch<{ taxConfig: import('../types').ErpTaxStatutoryConfig; message: string }>(
      '/api/hrms/payroll/tax-rules',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

  downloadBankExportCsv: async (token: string, month: string) => {
    const res = await fetch(`/api/hrms/payroll/bank-export?month=${encodeURIComponent(month)}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!res.ok) throw new Error('Unable to export bank transfer sheet.');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bank-transfer-${month}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },

  getCompliance: (token: string) =>
    apiFetch<{
      compliancePct: number;
      policyAcknowledgments: import('../types').ErpPolicyAckRecord[];
      statutoryDeadlines: import('../types').ErpStatutoryDeadline[];
    }>('/api/hrms/compliance', {}, token),

  acknowledgePolicy: (token: string, id: string) =>
    apiFetch<{ acknowledgment: import('../types').ErpPolicyAckRecord; message: string }>(
      '/api/hrms/compliance/acknowledge',
      { method: 'POST', body: JSON.stringify({ id }) },
      token
    ),

  addStatutoryDeadline: (token: string, payload: Record<string, unknown>) =>
    apiFetch<{ deadline: import('../types').ErpStatutoryDeadline; message: string }>(
      '/api/hrms/compliance/deadlines',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  updateStatutoryDeadline: (token: string, id: string, status: string) =>
    apiFetch<{ deadline: import('../types').ErpStatutoryDeadline; message: string }>(
      `/api/hrms/compliance/deadlines/${encodeURIComponent(id)}`,
      { method: 'PATCH', body: JSON.stringify({ status }) },
      token
    ),

  getAuditTrail: (token: string, moduleFilter = 'ALL', q = '') =>
    apiFetch<{
      entries: import('../types').ErpImmutableAuditEntry[];
      chainStatus: { valid: boolean; checkedCount: number; brokenAtSeq?: number };
    }>(
      `/api/hrms/audit-trail?module=${encodeURIComponent(moduleFilter)}&q=${encodeURIComponent(q)}`,
      {},
      token
    ),

  verifyAuditChain: (token: string) =>
    apiFetch<{ valid: boolean; checkedCount: number; brokenAtSeq?: number }>(
      '/api/hrms/audit-trail/verify',
      {},
      token
    ),

  getWhiteLabel: () =>
    apiFetch<{ whiteLabel: import('../types').ErpWhiteLabelConfig }>('/api/hrms/white-label'),

  saveWhiteLabel: (token: string, payload: Partial<import('../types').ErpWhiteLabelConfig>) =>
    apiFetch<{ whiteLabel: import('../types').ErpWhiteLabelConfig; message: string }>(
      '/api/hrms/white-label',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),
};






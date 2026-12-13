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

export interface AuthSession {
  token: string;
  role: PortalRole;
  actorId?: string;
  actorName: string;
  userId?: string;
  employeeCode?: string;
  staffTier?: StaffTier;
  marketingLevel?: 'officer' | 'leader';
  permissions?: StaffPermission[];
  redirectPath?: string;
}

export interface MasterOwnerSession {
  token: string;
  role: 'master-owner';
  actorName: string;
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
  const res = await fetch(url, { ...options, headers });
  const text = await res.text();
  let parsed: unknown = {};
  if (text) {
    try {
      parsed = JSON.parse(text);
    } catch {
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

  getPortalMeta: (checkPath?: string) =>
    apiFetch<PublicPortalMeta>(
      checkPath
        ? `/api/public/portal-meta?checkPath=${encodeURIComponent(checkPath)}`
        : '/api/public/portal-meta'
    ),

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

  resellerCreateLineman: (
    token: string,
    payload: { fullName: string; username: string; phone: string; area: string; password: string }
  ) => apiFetch<ResellerLinemanAccount>('/api/reseller/linemen', { method: 'POST', body: JSON.stringify(payload) }, token),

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

  decideResellerTopUp: (token: string, id: string, decision: 'approve' | 'reject') =>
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
    apiFetch<{ activeTenant: TenantBrandPublic; saasVendor: SaasVendorInfo }>('/api/public/tenant-brand'),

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
    payload?: { fieldAllowanceBdt?: number; overtimeBdt?: number; deductionsBdt?: number }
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

  updateMediaServerConfig: (token: string, payload: Partial<MediaServerConfig>) =>
    apiFetch<{ mediaServer: MediaServerConfig; message: string }>(
      '/api/media-server/config',
      { method: 'PUT', body: JSON.stringify(payload) },
      token
    ),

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
  getPublicNetworkStatus: () => apiFetch<PublicNetworkStatusPayload>('/api/public/network-status'),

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
    apiFetch<{
      enabled: boolean;
      vendorCompany: string;
      supportEmail: string;
      supportHotline: string;
      activeIspTenantsCount: number;
      managedOnuCapacity: number;
    }>('/api/public/showcase'),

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

// --- SOFTWARE COMPANY OWNER PORTAL (/master-owner) API ---
export const masterOwnerApi = {
  getAuthStatus: () =>
    apiFetch<{ needsOwnerSetup: boolean; envConfigured: boolean; vendorCompany: string }>(
      '/api/master-owner/auth/status'
    ),

  setupPasscode: (passcode: string) =>
    apiFetch<MasterOwnerSession>('/api/master-owner/auth/setup', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

  login: (passcode: string) =>
    apiFetch<MasterOwnerSession>('/api/master-owner/auth/login', {
      method: 'POST',
      body: JSON.stringify({ passcode }),
    }),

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
    apiFetch<{ tenant: TenantOrganization; overview: MasterOwnerOverview }>(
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









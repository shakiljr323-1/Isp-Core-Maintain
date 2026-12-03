import {
  AlertBotConfig,
  AlertLog,
  AuditLogEntry,
  BackboneRoute,
  BackupSnapshotMeta,
  BillingCycleConfig,
  BillingTransaction,
  ConnectionRequest,
  ConnectionType,
  CorporateTunnelLink,
  DemoTrialLink,
  DiscoveredOnu,
  FiberCoreLog,
  FieldAsset,
  HardwareConnectionStatus,
  HardwareIntegrationSettings,
  InventoryItem,
  IpdrNatLog,
  IssuedLicenseKey,
  IspProfile,
  LoginBanner,
  MarketingCheckIn,
  MarketingLead,
  MarketingLeadStatus,
  MarketingSmsCampaign,
  MasterOwnerOverview,
  MikrotikRouter,
  MikrotikThroughputSnapshot,
  MushakInvoice,
  NetflowCategoryStat,
  OltDevice,
  OpticalSplitter,
  PackagePlan,
  PopPowerTelemetry,
  PopStation,
  PortalRole,
  PublicBillLookup,
  PublicPortalMeta,
  ResellerTopUpRequest,
  SaasPlan,
  SaasVendorInfo,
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
  WholesalePartnerLink,
  WorkspaceData,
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
      host: string;
      apiPort: number;
      restPort: number;
      useSsl: boolean;
      username: string;
      password: string;
      zone: string;
      model: string;
    }
  ) =>
    apiFetch<{ router: MikrotikRouter; sync: { reachable: boolean; mode: string; message: string } }>(
      '/api/routers',
      { method: 'POST', body: JSON.stringify(payload) },
      token
    ),

  testRouter: (token: string, id: string) =>
    apiFetch<{ router: MikrotikRouter; sync: { reachable: boolean; mode: string; message: string } }>(
      `/api/routers/${id}/test`,
      { method: 'POST' },
      token
    ),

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
      commissionPct?: number;
      popId?: string;
      cityPop?: string;
      nttnLinkId?: string;
      nttnCarrier?: TransmissionCarrier;
      vlanId?: number;
      vlanStatus?: 'Active' | 'Suspended';
      bandwidthPoolMbps?: number;
      currentUsageMbps?: number;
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
    apiFetch<{ count: number; logs: SmsLog[] }>('/api/sms/send', { method: 'POST', body: JSON.stringify(payload) }, token),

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

  createTicket: (
    token: string,
    payload: { userId?: string; category: SupportTicket['category']; message: string; assignedTo?: string }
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
    payload: { ssid24: string; ssid5: string; wifiPassword: string; wifiEnabled: boolean }
  ) =>
    apiFetch<{ router: Tr069RouterState; message: string }>(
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
};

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
      billingCycle: 'Monthly' | 'Annual';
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
};



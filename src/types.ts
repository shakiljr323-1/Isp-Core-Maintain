export type ConnectionType = 'PPPoE' | 'Static' | 'Corporate' | 'Home';
export type PortalRole = 'system' | 'admin' | 'noc' | 'engineer' | 'callcenter' | 'reseller' | 'marketing' | 'client';
export type StaffTier =
  | 'head-ops'
  | 'system-engineer'
  | 'marketing-leader'
  | 'noc-operator'
  | 'field-engineer'
  | 'call-center'
  | 'marketing-executive'
  | 'reseller'
  | 'client';
export type StaffPermission =
  | 'view_olt_dbm'
  | 'reboot_onu'
  | 'create_customer'
  | 'edit_splitter_map'
  | 'toggle_pppoe'
  | 'view_billing'
  | 'manage_tickets'
  | 'mkt_add_leads'
  | 'mkt_upload_csv'
  | 'mkt_edit_remarks'
  | 'mkt_send_bulk_sms';
export type SubscriberStatus = 'Active' | 'Due' | 'Suspended';
export type OpticalHealth = 'Optimal' | 'Weak Signal' | 'LOS / Critical';
export type PaymentGateway = 'bKash' | 'Nagad' | 'Rocket' | 'Cash' | 'Wallet';

export interface IspProfile {
  companyName: string;
  portalUrl: string;
  selfcareUrl: string;
  hotline: string;
  supportEmail: string;
  radiusServerIp: string;
  autoSuspendOnDue: boolean;
  portalReachable: boolean;
  selfcareReachable: boolean;
  portalLatencyMs: number;
  lastPortalCheckAt: string;
}

export interface PackagePlan {
  id: string;
  name: string;
  speedMbps: number;
  monthlyFee: number;
  connectionType: ConnectionType;
  contentionRatio: string;
}

export interface SupportTicket {
  id: string;
  ticketNo: string;
  userId: string;
  subscriberName: string;
  category: 'Slow Speed' | 'LOS / Fiber Cut' | 'Line Unblock' | 'ONU Installation' | 'Billing Query' | 'Router Setup';
  message: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  assignedTo: string;
  splitterCode?: string;
  splitterLocation?: string;
  createdAt: string;
}

export interface ConnectionRequest {
  id: string;
  fullName: string;
  phone: string;
  address: string;
  connectionType: ConnectionType;
  packageName: string;
  speedMbps: number;
  monthlyFee: number;
  status: 'Pending' | 'Provisioned';
  createdAt: string;
}

export interface MikrotikRouter {
  id: string;
  name: string;
  host: string;
  apiPort: number;
  restPort: number;
  useSsl: boolean;
  username: string;
  hasPassword?: boolean;
  identity: string;
  model: string;
  rosVersion: string;
  status: 'Connected' | 'Staged / Offline';
  cpuLoad: number;
  activePppoeSessions: number;
  lastSyncedAt: string;
  zone: string;
}

export interface OltDevice {
  id: string;
  name: string;
  vendor: 'VSOL' | 'BDCOM' | 'TBS' | 'Huawei' | 'ZTE' | 'C-Data';
  model: string;
  ponType: 'GPON' | 'EPON';
  ipAddress: string;
  totalPonPorts: number;
  activeOnus: number;
  uplinkRouterId: string;
  status: 'Online' | 'Degraded' | 'Offline';
  txPowerDbm: number;
  lastPolledAt: string;
  location: string;
  latitude?: number;
  longitude?: number;
}

export interface OpticalSplitter {
  id: string;
  code: string;
  name: string;
  oltId: string;
  ponPort: string;
  ratio: '1:8' | '1:16' | '1:32';
  totalPorts: number;
  usedPorts: number;
  trunkDistanceKm: number;
  locationAddress: string;
  poleNumber: string;
  latitude: number;
  longitude: number;
  notes: string;
}

export type FieldAssetKind = 'TJ Box' | 'Pole';

export interface TjSpliceConnection {
  id: string;
  inCore: number;
  outCore: number;
  targetType: 'Trunk' | 'Splitter' | 'Drop';
  targetLabel: string;
  spliceLossDb: number;
  status: 'Active' | 'Spare' | 'High Loss';
}

export interface FieldAsset {
  id: string;
  code: string;
  name: string;
  kind: FieldAssetKind;
  oltId?: string;
  splitterId?: string;
  coreCount: number;
  usedCores: number;
  poleOwner?: string;
  address: string;
  latitude: number;
  longitude: number;
  status: 'Healthy' | 'Needs Splice Check' | 'Damaged';
  notes?: string;
  splices?: TjSpliceConnection[];
  updatedAt: string;
}

export interface Tr069ConnectedDevice {
  mac: string;
  hostname: string;
  ipAddress: string;
  band: '2.4GHz' | '5GHz' | 'LAN';
  signalDbm: number;
  rxRateMbps: number;
  connectedSince: string;
}

export interface Tr069RouterState {
  userId: string;
  subscriberName: string;
  manufacturer: string;
  model: string;
  serialNumber: string;
  firmwareVersion: string;
  acsStatus: 'Online' | 'Inform Pending' | 'Offline';
  wanIp: string;
  wanGateway: string;
  pppoeUsername: string;
  uptimeSeconds: number;
  ssid24: string;
  ssid5: string;
  wifiPassword: string;
  wifiEnabled: boolean;
  channel24: string;
  channel5: string;
  cpuPct: number;
  memoryPct: number;
  rxPowerDbm: number;
  connectedDevices: Tr069ConnectedDevice[];
  lastInformAt: string;
  lastRebootAt?: string;
}

export interface NetflowCategoryStat {
  category: 'YouTube' | 'Facebook' | 'BDIX' | 'Gaming' | 'International';
  currentGbps: number;
  peakGbps: number;
  sharePct: number;
  avgLatencyMs: number;
  topAsn: string;
  cacheHitPct?: number;
  updatedAt: string;
}

export interface Subscriber {
  id: string;
  userId: string;
  fullName: string;
  phone: string;
  address: string;
  connectionType: ConnectionType;
  packageName: string;
  speedMbps: number;
  monthlyFee: number;
  billingDay: number;
  nextBillingDate: string;
  dueAmount: number;
  walletBalance: number;
  status: SubscriberStatus;
  mikrotikId: string;
  pppoeUsername: string;
  staticIp: string;
  liveIp: string;
  vlanId: number;
  uptime: string;
  currentRxMbps: number;
  currentTxMbps: number;
  oltId: string;
  ponPort: string;
  splitterId: string;
  splitterPort: number;
  onuMac: string;
  onuModel: string;
  onuRxDbm: number;
  onuTxDbm: number;
  oltTxDbm: number;
  oltToSplitterMeters: number;
  splitterToOnuMeters: number;
  fiberDistanceKm: number;
  opticalHealth: OpticalHealth;
  resellerId?: string;
  popId?: string;
  interfaceName?: string;
  disconnectReason?: 'Payment Due' | 'Fiber Cut / LOS' | 'User Request';
  reconnectedAt?: string;
  latitude?: number;
  longitude?: number;
  lastLaserPollAt: string;
  createdAt: string;
}

export interface StaffAccount {
  id: string;
  employeeCode: string;
  username: string;
  fullName: string;
  role: PortalRole;
  staffTier?: StaffTier;
  marketingLevel?: 'officer' | 'leader';
  subscriberUserId?: string;
  permissions?: StaffPermission[];
  zone: string;
  phone: string;
  walletBalance: number;
  commissionPct?: number;
  active: boolean;
  createdById?: string;
  createdByCode?: string;
  createdByName?: string;
  supervisorId?: string;
  // Multi-POP MAC / Reseller Uplink Controller fields
  popId?: string;
  cityPop?: string;
  nttnLinkId?: string;
  nttnCarrier?: TransmissionCarrier;
  vlanId?: number;
  vlanStatus?: 'Active' | 'Suspended';
  bandwidthPoolMbps?: number;
  currentUsageMbps?: number;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorId: string;
  actorCode: string;
  actorName: string;
  actorRole: PortalRole;
  category:
    | 'Staff RBAC'
    | 'Customer'
    | 'Optical / OLT'
    | 'Network / PPPoE'
    | 'Billing'
    | 'Ticket'
    | 'Marketing'
    | 'Auth';
  action: string;
  target?: string;
  summary: string;
  popZone?: string;
  createdAt: string;
}

export interface BillingTransaction {
  id: string;
  trxId: string;
  type: 'Online Payment' | 'Manual Adjustment' | 'Balance Transfer' | 'Monthly Invoice' | 'Webhook Renewal';
  gateway: PaymentGateway | 'System Adjustment' | 'Wallet Transfer';
  userId: string;
  subscriberName: string;
  amount: number;
  adjustmentDirection?: 'credit' | 'debit' | 'override';
  senderWallet?: string;
  receiverWallet?: string;
  mobileNumber?: string;
  reason: string;
  performedBy: string;
  createdAt: string;
}

export interface SpeedCheckResult {
  id: string;
  userId: string;
  downloadMbps: number;
  uploadMbps: number;
  pingMs: number;
  jitterMs: number;
  packetLossPct: number;
  planMbps: number;
  serverNode: string;
  testedAt: string;
}

export interface ServerMetrics {
  cpuLoadPct: number;
  ramUsedMb: number;
  ramTotalMb: number;
  ramProfile: string;
  uptimeSec: number;
  nodeVersion: string;
}

export type HardwareConnectionStatus = 'Connected' | 'Not Configured' | 'Unreachable';

export interface HardwareIntegrationSettings {
  mikrotik: {
    host: string;
    port: number;
    user: string;
    pass?: string;
    hasPass?: boolean;
    wanInterface: string;
    status: HardwareConnectionStatus;
    lastTestedAt?: string;
    lastMessage?: string;
  };
  olt: {
    brand: 'VSOL' | 'BDCOM' | 'TBS' | 'C-Data';
    ip: string;
    community?: string;
    hasCommunity?: boolean;
    snmpPort: number;
    pollIntervalSec: number;
    customOidEnabled: boolean;
    rxPowerOid: string;
    fiberDistanceOid: string;
    status: HardwareConnectionStatus;
    lastTestedAt?: string;
    lastMessage?: string;
  };
  freeradiusDb: {
    host: string;
    port: number;
    database: string;
    user: string;
    pass?: string;
    hasPass?: boolean;
    status: HardwareConnectionStatus;
    lastTestedAt?: string;
    lastMessage?: string;
  };
  webhookSms: {
    webhookSecret?: string;
    hasWebhookSecret?: boolean;
    smsApiUrl: string;
    smsApiKey?: string;
    hasSmsApiKey?: boolean;
    status: 'Connected' | 'Not Configured';
    lastUpdatedAt?: string;
  };
  security: {
    secretAdminPath: string;
    requireRoleLock: boolean;
    enforceSecretPath: boolean;
  };
}

export interface LoginBanner {
  enabled: boolean;
  title: string;
  message: string;
  severity: 'info' | 'warning' | 'critical';
  updatedAt: string;
  updatedBy: string;
}

export type TransmissionCarrier =
  | 'Summit Communications (NTTN)'
  | 'Fiber@Home (NTTN)'
  | 'Own Overhead/Underground Core';

export interface BackboneWaypoint {
  city: string;
  district?: string;
  lat: number;
  lng: number;
  popId?: string;
}

export interface BackboneRoute {
  id: string;
  name: string;
  linkId: string;
  lambdaId: string;
  carrier: TransmissionCarrier;
  capacityGbps: 10 | 40 | 100;
  currentLoadGbps: number;
  distanceKm: number;
  latencyMs: number;
  packetLossPct: number;
  status: 'Operational' | 'Degraded' | 'Fiber Cut';
  waypoints: BackboneWaypoint[];
  notes?: string;
  updatedAt: string;
}

export type TunnelProtocol = 'EoIP' | 'L2TP' | 'VPLS/MPLS' | 'GRE' | 'QinQ VLAN';

export interface CorporateTunnelLink {
  id: string;
  clientName: string;
  circuitId: string;
  branchCity: string;
  localIspName: string;
  lastMileType: 'PPPoE' | 'Static IP';
  lastMileEndpoint: string;
  tunnelProtocol: TunnelProtocol;
  coreMikrotikId: string;
  tunnelInterfaceName: string;
  vlanId?: number;
  cirMbps: number;
  mirMbps: number;
  liveRxMbps: number;
  liveTxMbps: number;
  underlayStatus: 'Reachable' | 'High Latency' | 'Unreachable';
  underlayPingMs: number;
  underlayPacketLossPct: number;
  overlayStatus: 'Tunnel Up' | 'Degraded' | 'Tunnel Down';
  localIspPopLabel: string;
  localIspPopLat: number;
  localIspPopLng: number;
  branchAddress: string;
  branchLat: number;
  branchLng: number;
  monthlyFeeBdt: number;
  lastCheckedAt: string;
  notes?: string;
}

export interface WholesalePartnerLink {
  id: string;
  partnerName: string;
  circuitId: string;
  popId: string;
  city: string;
  deliveryType: 'ONU GPON/EPON' | 'Dedicated SFP/VLAN';
  assignedOnuMac: string;
  assignedOnuModel: string;
  onuRxDbm: number;
  fiberDistanceKm: number;
  opticalHealth: OpticalHealth;
  failoverRole: 'Primary' | 'Secondary / Backup' | 'Load-Balanced';
  primaryLinkStatus: 'Up' | 'Down';
  failoverActive: boolean;
  bgpAsn?: string;
  ipBlock: string;
  vlanId: number;
  committedMbps: number;
  burstMbps: number;
  liveRxMbps: number;
  liveTxMbps: number;
  throttled: boolean;
  throttleProfileMbps?: number;
  rxHistory: number[];
  txHistory: number[];
  latitude: number;
  longitude: number;
  lastUpdatedAt: string;
}

export interface PopStation {
  id: string;
  code: string;
  name: string;
  zone: string;
  address: string;
  upsBackupHours: number;
  routerId: string;
  oltCount: number;
  status: 'Online' | 'Battery Backup' | 'Maintenance';
  latitude?: number;
  longitude?: number;
  // National NISP Core POP fields
  city?: string;
  district?: string;
  carrierHost?: TransmissionCarrier;
  coreRouterName?: string;
  bgpStatus?: 'Established' | 'Idle' | 'Active';
  ospfStatus?: 'Full' | 'Init' | 'Down';
  capacityLabel?: '10G SFP+' | '40G QSFP+' | '100G QSFP28';
  activeMacUplinks?: number;
  latencyMs?: number;
  packetLossPct?: number;
}

export interface RadiusSessionLog {
  id: string;
  acctSessionId: string;
  userId: string;
  pppoeUsername: string;
  nasIpAddress: string;
  callingStationId: string;
  framedIpAddress: string;
  vlanId: number;
  interfaceName: string;
  startTime: string;
  stopTime?: string;
  sessionTimeSec: number;
  inputOctetsMb: number;
  outputOctetsMb: number;
  terminateCause: 'Online' | 'User-Request' | 'Lost-Carrier' | 'Session-Timeout' | 'Admin-Reset';
}

export interface BillingCycleConfig {
  autoDisconnectEnabled: boolean;
  graceDays: number;
  billingHourUtc: number;
  reminderDaysBefore: number;
  autoReactivateOnPay: boolean;
  lastRunAt: string;
}

export interface SmsLog {
  id: string;
  userId: string;
  recipientName: string;
  phone: string;
  message: string;
  channel: 'SMS' | 'WhatsApp';
  gatewayStatus: 'Delivered' | 'Queued';
  sentBy: string;
  createdAt: string;
}

export interface TodoTask {
  id: string;
  title: string;
  type: 'Task' | 'Scheduled Disconnect' | 'Scheduled Package Change';
  targetUserId?: string;
  targetSpeedMbps?: number;
  dueAt: string;
  assignedTo: string;
  completed: boolean;
  createdAt: string;
}

export interface TicketTopic {
  id: string;
  name: string;
  slaHours: number;
  defaultAssigneeRole: 'engineer' | 'admin';
  active: boolean;
}

export interface TwoFactorStatus {
  enabled: boolean;
  issuer: string;
  updatedAt?: string;
}

export interface DiscoveredOnu {
  id: string;
  onuMac: string;
  serialNumber: string;
  vendorModel: string;
  oltId: string;
  oltName: string;
  ponPort: string;
  detectedRxDbm: number;
  estimatedOltToSplitterMeters: number;
  suggestedSplitterId: string;
  suggestedVlanId: number;
  detectedAt: string;
}

export interface AlertBotConfig {
  telegramEnabled: boolean;
  hasTelegramBotToken?: boolean;
  telegramChatId: string;
  whatsappEnabled: boolean;
  whatsappWebhookUrl: string;
  notifyOnLos: boolean;
  notifyOnTicket: boolean;
  notifyOnDueSuspend: boolean;
  lastAlertAt?: string;
}

export interface AlertLog {
  id: string;
  eventType: 'LOS / Fiber Cut' | 'New Ticket' | 'Auto Suspend' | 'Test Alert';
  channel: 'Telegram' | 'WhatsApp' | 'System Log';
  title: string;
  message: string;
  gpsPin?: string;
  distanceMeters?: number;
  delivered: boolean;
  createdAt: string;
}

export interface ResellerTopUpRequest {
  id: string;
  resellerId: string;
  resellerName: string;
  resellerZone: string;
  amount: number;
  gateway: 'bKash' | 'Nagad' | 'Bank Transfer';
  trxId: string;
  note: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  reviewedBy?: string;
  reviewedAt?: string;
  createdAt: string;
}

export interface InventoryItem {
  id: string;
  sku?: string;
  drumCode?: string;
  name: string;
  category: 'ONU' | 'Router' | 'Fiber Cable' | 'Splitter' | 'Patch Cord' | 'SFP Module' | 'TJ Box';
  unit: 'pcs' | 'meters';
  totalStock: number;
  usedQty: number;
  minThreshold?: number;
  assignedToStaffId?: string;
  assignedToName?: string;
  unitCostBdt: number;
  updatedAt: string;
}

export interface StockLedgerEntry {
  id: string;
  itemId: string;
  itemName: string;
  category: InventoryItem['category'];
  qty: number;
  unit: 'pcs' | 'meters';
  action:
    | 'Restock'
    | 'Issue to Engineer'
    | 'Customer Install Auto-Deduct'
    | 'Ticket Resolution Auto-Deduct'
    | 'Manual Deduct';
  engineerName: string;
  referenceType?: 'Subscriber' | 'Ticket' | 'Warehouse';
  referenceId?: string;
  notes: string;
  createdAt: string;
}

export interface IpdrNatLog {
  id: string;
  timestamp: string;
  publicIp: string;
  publicPort: number;
  privateIp: string;
  privatePort: number;
  protocol: 'TCP' | 'UDP';
  destinationIp: string;
  destinationPort: number;
  pppoeUsername: string;
  userId: string;
  subscriberName: string;
  onuMac: string;
  nasIp: string;
  popName: string;
  bytesTransferredMb: number;
}

export interface PopPowerTelemetry {
  popId: string;
  popCode: string;
  popName: string;
  city: string;
  acMainsStatus: 'Normal (220V AC)' | 'Mains Fail — On Battery' | 'Generator Active';
  acVoltageV: number;
  dcBatteryVoltageV: number;
  batteryChargePct: number;
  loadWatts: number;
  estimatedBackupHours: number;
  rectifierTempC: number;
  lastMainsFailAt?: string;
  updatedAt: string;
}

export interface OpticalPredictiveAlert {
  subId: string;
  userId: string;
  fullName: string;
  splitterCode: string;
  ponPort: string;
  currentRxDbm: number;
  samples7d: number[];
  driftDbm7d: number;
  dailySlopeDbm: number;
  predictedCutDays: number | null;
  riskLevel: 'Stable' | 'Gradual Drift' | 'Imminent Fiber Cut';
  recommendedAction: string;
}

export interface MushakInvoice {
  id: string;
  mushakNo: string;
  invoiceNo: string;
  clientName: string;
  clientBin: string;
  clientAddress: string;
  billingMonth: string;
  serviceDescription: string;
  baseAmountBdt: number;
  vatRatePct: number;
  vatAmountBdt: number;
  aitRatePct: number;
  aitAmountBdt: number;
  totalPayableBdt: number;
  status: 'Issued' | 'Paid' | 'Overdue';
  issuedAt: string;
}

export interface UpstreamBandwidthCost {
  id: string;
  vendorName: string;
  category: 'IIG Upstream' | 'NTTN Lease' | 'BDIX / Peering' | 'COLO / Power';
  capacityLabel: string;
  monthlyCostBdt: number;
  billingMonth: string;
  status: 'Paid' | 'Pending';
  updatedAt: string;
}

export interface StaffAttendancePayroll {
  id: string;
  staffId: string;
  staffName: string;
  role: 'admin' | 'engineer' | 'reseller';
  zone: string;
  month: string;
  baseSalaryBdt: number;
  fieldAllowanceBdt: number;
  overtimeBdt: number;
  deductionsBdt: number;
  netPayableBdt: number;
  daysPresent: number;
  daysTotal: number;
  lastCheckInAt: string;
  lastCheckInLat: number;
  lastCheckInLng: number;
  lastCheckInLocation: string;
  payrollStatus: 'Pending' | 'Disbursed';
}

export interface DemoTrialLink {
  id: string;
  token: string;
  prospectCompany: string;
  contactName: string;
  contactEmail: string;
  customDomain: string;
  primaryColor: string;
  logoMonogram: string;
  plan: SaasPlan;
  createdAt: string;
  expiresAt: string;
  viewsCount: number;
  revoked: boolean;
}

export interface FiberCoreLog {
  id: string;
  splitterId: string;
  splitterCode: string;
  usedCores: number;
  totalCores: number;
  cableMetersUsed: number;
  technicianName: string;
  notes: string;
  createdAt: string;
}

export interface BackupSnapshotMeta {
  filename: string;
  sizeBytes: number;
  createdAt: string;
  subscriberCount: number;
  transactionCount: number;
}

export interface WorkspaceData {
  role: PortalRole;
  actorName: string;
  actorId?: string;
  systemWalletBalance?: number;
  ispProfile?: IspProfile;
  packages?: PackagePlan[];
  routers?: MikrotikRouter[];
  olts?: OltDevice[];
  splitters?: OpticalSplitter[];
  subscribers?: Subscriber[];
  staff?: StaffAccount[];
  reseller?: StaffAccount | null;
  transactions?: BillingTransaction[];
  speedTests?: SpeedCheckResult[];
  tickets?: SupportTicket[];
  connectionRequests?: ConnectionRequest[];
  serverMetrics?: ServerMetrics;
  loginBanner?: LoginBanner;
  popStations?: PopStation[];
  radiusSessions?: RadiusSessionLog[];
  billingCycleConfig?: BillingCycleConfig;
  smsLogs?: SmsLog[];
  todoTasks?: TodoTask[];
  ticketTopics?: TicketTopic[];
  twoFactor?: TwoFactorStatus;
  discoveredOnus?: DiscoveredOnu[];
  alertBotConfig?: AlertBotConfig;
  alertLogs?: AlertLog[];
  resellerTopUpRequests?: ResellerTopUpRequest[];
  inventoryItems?: InventoryItem[];
  fiberCoreLogs?: FiberCoreLog[];
  // Carrier-Grade NISP Core, NTTN, Corporate Tunnel & Wholesale modules
  backboneRoutes?: BackboneRoute[];
  corporateTunnels?: CorporateTunnelLink[];
  wholesaleLinks?: WholesalePartnerLink[];
  fieldAssets?: FieldAsset[];
  // Enterprise Compliance, Warehouse Ledger, POP Power & Finance ERP
  ipdrLogs?: IpdrNatLog[];
  stockLedger?: StockLedgerEntry[];
  popPowerTelemetry?: PopPowerTelemetry[];
  mushakInvoices?: MushakInvoice[];
  upstreamCosts?: UpstreamBandwidthCost[];
  staffPayroll?: StaffAttendancePayroll[];
  // TR-069 / ACS Remote Routers & NetFlow Traffic Breakdown
  tr069Routers?: Tr069RouterState[];
  netflowStats?: NetflowCategoryStat[];
  // POP Marketing & Field Sales CRM
  marketingCheckIns?: MarketingCheckIn[];
  marketingLeads?: MarketingLead[];
  marketingCampaigns?: MarketingSmsCampaign[];
  marketingLevel?: 'officer' | 'leader';
  // 3-Tier Hierarchical RBAC & Live Audit Trail
  employeeCode?: string;
  staffTier?: StaffTier;
  permissions?: StaffPermission[];
  auditLogs?: AuditLogEntry[];
  // Active White-Label SaaS Tenant Branding & License Status
  activeTenant?: TenantBrandPublic;
  // Client portal specific
  subscriber?: Subscriber;
  splitter?: OpticalSplitter | null;
  olt?: { id: string; name: string; ponType: string; status: string } | null;
  routerName?: string;
}

export interface PublicBillLookup {
  userId: string;
  maskedName: string;
  connectionType: ConnectionType;
  packageName: string;
  speedMbps: number;
  monthlyFee: number;
  nextBillingDate: string;
  dueAmount: number;
  walletBalance: number;
  status: SubscriberStatus;
}

export interface PublicPortalMeta {
  ispProfile: IspProfile;
  packages: PackagePlan[];
  loginBanner?: LoginBanner;
  secretAdminPath?: string;
  enforceSecretPath?: boolean;
  activeTenant?: TenantBrandPublic;
}

// --- MULTI-TENANT WHITE-LABEL SAAS & ENTERPRISE LICENSING ---
export type SaasPlan = 'Starter' | 'National ISP Pro' | 'NTTN Carrier Unlimited';
export type TenantLicenseStatus = 'Active' | 'Grace Period' | 'Suspended';

export interface SaasVendorInfo {
  vendorCompany: string;
  supportEmail: string;
  supportHotline: string;
  billingPortalLabel: string;
}

export interface TenantOrganization {
  id: string;
  companyName: string;
  slug: string;
  customDomain: string;
  logoUrl: string;
  logoMonogram: string;
  primaryColor: string;
  plan: SaasPlan;
  monthlyFeeBdt: number;
  billingCycle: 'Monthly' | 'Annual';
  maxOnuLimit: number;
  activeOnuCount: number;
  activeUsersCount: number;
  licenseStatus: TenantLicenseStatus;
  expiryDate: string;
  lastPaymentDate: string;
  serverIp: string;
  serverCpuPct: number;
  serverRamUsedGb: number;
  serverRamTotalGb: number;
  serverDiskPct: number;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export interface IssuedLicenseKey {
  id: string;
  tenantId: string;
  tenantName: string;
  licenseKey: string;
  boundDomain: string;
  boundServerIp: string;
  plan: SaasPlan;
  maxOnuLimit: number;
  issuedAt: string;
  expiresAt: string;
  revoked: boolean;
  signaturePreview: string;
}

export interface TenantBrandPublic {
  id: string;
  companyName: string;
  customDomain: string;
  logoUrl: string;
  logoMonogram: string;
  primaryColor: string;
  plan: SaasPlan;
  licenseStatus: TenantLicenseStatus;
  maxOnuLimit: number;
  expiryDate: string;
  vendorCompany: string;
  vendorSupportEmail: string;
  vendorHotline: string;
}

export interface MasterOwnerOverview {
  activeTenantId: string;
  saasVendor: SaasVendorInfo;
  tenants: TenantOrganization[];
  licenseKeys: IssuedLicenseKey[];
  demoTrials: DemoTrialLink[];
  metrics: {
    mrrBdt: number;
    arrBdt: number;
    activeTenants: number;
    graceTenants: number;
    suspendedTenants: number;
    totalActiveOnus: number;
    totalMaxOnuLimit: number;
    avgCpuPct: number;
    totalRamUsedGb: number;
    totalRamCapacityGb: number;
  };
}

// --- POP MARKETING & FIELD SALES CRM (/marketing, /head, /noc) ---
export type MarketingLeadStatus =
  | 'Hot Lead — Ready to Take Line'
  | 'Warm — Next Month'
  | 'Cold / Not Interested'
  | 'Converted';

export interface MarketingCheckIn {
  id: string;
  executiveId: string;
  executiveName: string;
  executiveUsername: string;
  popId: string;
  popName: string;
  areaName: string;
  buildingOrMarket: string;
  latitude: number;
  longitude: number;
  timeSpentMinutes: number;
  distanceFromPrevKm: number;
  leadsCollectedHere: number;
  notes: string;
  checkInDate: string; // YYYY-MM-DD
  createdAt: string;
}

export interface MarketingLead {
  id: string;
  prospectName: string;
  phone: string;
  normalizedPhone: string;
  targetPopId: string;
  targetPopName: string;
  splitterBoxId?: string;
  splitterBoxCode?: string;
  buildingAddress?: string;
  currentIsp: string;
  desiredSpeedMbps?: number;
  status: MarketingLeadStatus;
  remarks: string;
  collectedById: string;
  collectedByName: string;
  collectedDate: string; // YYYY-MM-DD
  createdAt: string;
  updatedAt: string;
  convertedUserId?: string;
  convertedSubscriberName?: string;
  convertedAt?: string;
}

export interface MarketingSmsCampaign {
  id: string;
  campaignName: string;
  template: string;
  offerPrice: string;
  targetPopId: string;
  targetPopLabel: string;
  targetStatusFilter: string;
  unconvertedOnly: boolean;
  monthScope: string;
  recipientCount: number;
  deliveredCount: number;
  failedCount: number;
  samplePreview: string;
  sentBy: string;
  sentByRole: string;
  createdAt: string;
}

export interface NodeThroughputMetric {
  rxMbps: number;
  txMbps: number;
  totalMbps: number;
  capacityMbps: number;
  utilizationPct: number;
  packetRateKpps: number;
}

export interface RouterThroughputMetric extends NodeThroughputMetric {
  routerId: string;
  routerName: string;
  wanInterface: string;
  cpuLoad: number;
  activeSessions: number;
  source: 'live_routeros' | 'staged_mikrotik_telemetry';
}

export interface MikrotikThroughputSnapshot {
  sampledAt: string;
  source: 'live_routeros' | 'staged_mikrotik_telemetry';
  aggregateRxMbps: number;
  aggregateTxMbps: number;
  aggregateTotalMbps: number;
  capacityMbps: number;
  utilizationPct: number;
  routers: Record<string, RouterThroughputMetric>;
  olts: Record<string, NodeThroughputMetric>;
  splitters: Record<string, NodeThroughputMetric>;
  subscribers: Record<string, NodeThroughputMetric>;
}


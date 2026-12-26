export type ConnectionType = 'PPPoE' | 'Static' | 'Corporate' | 'Home';
export type PortalRole = 'system' | 'admin' | 'accounts' | 'noc' | 'engineer' | 'callcenter' | 'reseller' | 'marketing' | 'client';
export type StaffTier =
  | 'head-ops'
  | 'system-engineer'
  | 'marketing-leader'
  | 'noc-operator'
  | 'field-engineer'
  | 'call-center'
  | 'marketing-executive'
  | 'mac-marketing'
  | 'mac-engineer'
  | 'corporate-marketing'
  | 'corporate-engineer'
  | 'bill-collector'
  | 'accounts-officer'
  | 'store-keeper'
  | 'media-operator'
  | 'compliance-auditor'
  | 'hr-payroll-admin'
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
  priority?: 'Standard' | 'Critical' | 'Corporate';
  message: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  assignedTo: string;
  splitterCode?: string;
  splitterLocation?: string;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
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
  popId?: string;
  routerRole?: 'Core BGP' | 'PPPoE NAS' | 'Failover NAS';
  connectionMode?: 'direct' | 'wireguard';
  wireguardTunnelIp?: string;
  wireguardListenPort?: number;
  wireguardRouterPublicKey?: string;
  wireguardVpsEndpoint?: string;
  wireguardVpsPublicKey?: string;
  pppoeProfiles?: string[];
  ramPct?: number;
  liveRxGbps?: number;
  liveTxGbps?: number;
  failoverPartnerId?: string;
  failoverActive?: boolean;
  lastConfigBackupAt?: string;
}

export type OltVendorBrand =
  | 'HUAWEI'
  | 'VSOL'
  | 'BDCOM'
  | 'C-DATA'
  | 'ECOM'
  | 'ZTE'
  | 'DBC'
  | 'Syrotech'
  | 'Solitine'
  | 'HAISO'
  | 'OPTILINK'
  | 'NETLINK'
  | 'UBIQCOM'
  | 'OPTIFI-LINK'
  | 'FOCUSCOM'
  | 'CORELINK'
  | 'LightX'
  | 'HSGQ'
  | 'Phyhome'
  | 'TBS'
  | 'BDPON'
  | 'MikroTik Switch/Router'
  | 'Huawei'
  | 'C-Data';

export interface OltDevice {
  id: string;
  name: string;
  vendor: OltVendorBrand;
  model: string;
  ponType: 'GPON' | 'EPON' | 'XPON' | 'Switch/Router';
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
  popId?: string;
  temperatureC?: number;
  ponPortCapacity?: number;
  consoleProtocol?: 'SSH' | 'Telnet' | 'HTTPS Web' | 'RouterOS API';
  consolePort?: number;
  consoleUsername?: string;
  hasSavedCredentials?: boolean;
  snmpPort?: number;
  firmwareVersion?: string;
  lastBackupAt?: string;
  lastConsoleLoginAt?: string;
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
  popId?: string;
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
  resellerBrandName?: string;
  wholesaleRateBdt?: number;
  nidNumber?: string;
  popId?: string;
  interfaceName?: string;
  disconnectReason?: 'Payment Due' | 'Fiber Cut / LOS' | 'User Request';
  reconnectedAt?: string;
  latitude?: number;
  longitude?: number;
  realPublicIp?: string;
  nat1to1Enabled?: boolean;
  vipPostpaid?: boolean;
  vipNotes?: string;
  pppoeSecret?: string;
  fixedBillingDay?: number;
  proRataEnrolled?: boolean;
  onuDescription?: string;
  onuDisconnectReason?: OnuDisconnectReason;
  lastLaserPollAt: string;
  createdAt: string;
}

export interface ResellerLinemanAccount {
  id: string;
  resellerId: string;
  fullName: string;
  username: string;
  phone: string;
  area: string;
  customRoleId?: string;
  customRoleTitle?: string;
  permissions?: string[];
  active: boolean;
  createdAt: string;
}

export interface StaffAccount {
  id: string;
  employeeCode: string;
  username: string;
  fullName: string;
  role: PortalRole;
  staffTier?: StaffTier;
  customRoleId?: string;
  customRoleTitle?: string;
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
  assignedRouterId?: string;
  assignedOltId?: string;
  assignedOltPorts?: string[];
  assignedSplitterIds?: string[];
  wholesaleRates?: Record<string, number>;
  overdraftLimitBdt?: number;
  smsSellingPriceBdt?: number;
  resellerBrandName?: string;
  smsSenderId?: string;
  totalProfitEarnedBdt?: number;
  isStandaloneMicroIsp?: boolean;
  microIspPlan?: MicroIspPlanTier;
  maxSubscribersLimit?: number;
  maxLinemenLimit?: number;
  subscriptionMonthlyFeeBdt?: number;
  subscriptionExpiresAt?: string;
  subscriptionStatus?: 'Active' | 'Expired' | 'Suspended';
  createdAt: string;
}

export type MicroIspPlanTier = 'Micro-ISP 100' | 'Micro-ISP 300' | 'Micro-ISP 600';

export interface SingleResellerOrder {
  id: string;
  orderNo: string;
  ispBrandName: string;
  ownerName: string;
  phone: string;
  email?: string;
  cityOrArea: string;
  preferredUsername: string;
  plan: MicroIspPlanTier;
  maxSubscribers: number;
  maxLinemen: number;
  monthlyFeeBdt: number;
  initialWalletTopUpBdt: number;
  totalPayableBdt: number;
  paymentGateway: 'bKash' | 'Nagad' | 'Rocket' | 'Cash / Bank';
  paymentTrxId: string;
  paymentSenderNumber: string;
  status: 'Pending Verification' | 'Active' | 'Suspended' | 'Rejected';
  provisionedStaffId?: string;
  provisionedUsername?: string;
  assignedPopId?: string;
  assignedRouterId?: string;
  expiresAt?: string;
  approvedBy?: string;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type DemoServiceInterest =
  | 'Full Enterprise OSS/BSS + ERP Suite'
  | 'Full Enterprise OSS/BSS Suite'
  | 'Standalone MAC/POP Reseller Portal'
  | 'Custom FTTx Fiber GIS Mapping Service'
  | 'ISP Internal HR, Installation & CBAS Accounting ERP'
  | 'Hybrid AI + Human 16xxx Cloud PBX'
  | 'Multi-MikroTik & Juniper Core Automation';

export interface DemoAccessRequest {
  id: string;
  requestCode: string;
  fullName: string;
  ispCompanyName: string;
  phone: string;
  email: string;
  interestedService: DemoServiceInterest;
  notes?: string;
  headDemoUserId: string;
  systemDemoUserId: string;
  emailDeliveryStatus:
    | 'Sent via Resend'
    | 'Sandbox Ready (SMTP/Resend Not Configured)'
    | 'Email Dispatch Failed';
  emailDeliveryDetail?: string;
  status: 'Active Demo' | 'Contacted' | 'Converted' | 'Revoked';
  expiresAt: string;
  createdAt: string;
  updatedAt: string;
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
  reversed?: boolean;
  reversedAt?: string;
  reversedBy?: string;
  reversalReason?: string;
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

export type TunnelProtocol = 'VXLAN' | 'EoIP' | 'L2TP' | 'VPLS/MPLS' | 'GRE' | 'QinQ VLAN';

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
  defaultFixedBillingDay?: number;
  resellerFixedBillingDay?: number;
  proRataAutoEnabled?: boolean;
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
  senderId?: string;
  costBdt?: number;
  resellerId?: string;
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
  status: 'Pending' | 'Verified by Accounts' | 'Approved' | 'Rejected';
  accountsVerifiedBy?: string;
  accountsVerifiedAt?: string;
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
  popId?: string;
  requisitionRef?: string;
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
  paidAt?: string;
  updatedBy?: string;
  paymentRef?: string;
}

export interface UpstreamBandwidthCost {
  id: string;
  vendorName: string;
  category: 'IIG Upstream' | 'NTTN Lease' | 'BDIX / Peering' | 'COLO / Power';
  capacityLabel: string;
  monthlyCostBdt: number;
  billingMonth: string;
  status: 'Paid' | 'Pending';
  paidAt?: string;
  paidBy?: string;
  approvalRef?: string;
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
  salaryableDays?: number;
  daysInMonth?: number;
  attendanceDeductionBdt?: number;
  lateCount?: number;
  absentCount?: number;
  lateDeductionDays?: number;
  autoCalculatedAt?: string;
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
  // ISP Movie & FTP Media Server + Live TV
  mediaServer?: MediaServerConfig;
  mediaCatalog?: MediaCatalogItem[];
  mediaAccess?: MediaAccessStatus;
  liveTvServer?: LiveTvServerConfig;
  liveTvChannels?: LiveTvChannelItem[];
  // Telco-Grade Enterprise Modules (2-Stage Onboarding, Corporate Quotations, Dark Fiber Leases)
  connectionOrders?: ConnectionOrder[];
  corporateQuotations?: CorporateQuotation[];
  darkFiberLeases?: DarkFiberLease[];
  // Unified National Multi-POP Architecture
  assignedPopId?: string;
  assignedPopName?: string;
  popBulkLogs?: PopBulkActionLog[];
  massOutageAlerts?: MassOutageAlert[];
  iigUpstreams?: IigUpstreamLink[];
  rogueAlerts?: RogueSharingAlert[];
  walledGardenConfig?: WalledGardenConfig;
  whatsappReminderLogs?: WhatsappReminderLog[];
  retentionActions?: RetentionActionRecord[];
  scheduledMaintenances?: ScheduledMaintenanceWindow[];
  resellerLinemen?: ResellerLinemanAccount[];
  roleFeatureOverrides?: RoleFeatureOverridesMap;
  myRoleFeatures?: RoleFeatureOverride;
}

export interface RoleFeatureOverride {
  addedNavKeys: string[];
  removedNavKeys: string[];
  addedPermissions: StaffPermission[];
  updatedBy: string;
  updatedAt: string;
}

export type RoleFeatureOverridesMap = Partial<Record<PortalRole, RoleFeatureOverride>>;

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
  billingCycle: 'Monthly' | 'Annual' | 'Lifetime';
  lifetimeFeeBdt?: number;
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
  activeOnuCount?: number;
  expiryDate: string;
  vendorCompany: string;
  vendorSupportEmail: string;
  vendorHotline: string;
  licensedModules?: Partial<Record<TenantAddonModuleKey, boolean>>;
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

export interface OpticalSfpTelemetry {
  interfaceName: string;
  rxPowerDbm: number;
  txPowerDbm: number;
  baselineRxDbm: number;
  baselineTxDbm: number;
  driftDb: number;
  temperatureC: number;
  laserBiasMa: number;
  wavelengthNm: number;
  worstOnuRxDbm?: number | null;
  avgOnuRxDbm?: number | null;
  warningOnuCount?: number;
  criticalOnuCount?: number;
}

export interface NodeThroughputMetric {
  rxMbps: number;
  txMbps: number;
  totalMbps: number;
  capacityMbps: number;
  utilizationPct: number;
  packetRateKpps: number;
  optical?: OpticalSfpTelemetry;
}

export interface RouterThroughputMetric extends NodeThroughputMetric {
  routerId: string;
  routerName: string;
  wanInterface: string;
  cpuLoad: number;
  activeSessions: number;
  source: 'live_routeros' | 'staged_mikrotik_telemetry';
  optical?: OpticalSfpTelemetry;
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

export type MediaServerEngine = 'Jellyfin' | 'Plex' | 'Emby' | 'BDIX FTP';
export type MediaSyncSourceType =
  | 'Manual'
  | 'Jellyfin API'
  | 'Emby API'
  | 'Nginx Autoindex'
  | 'FTP Directory';
export type MediaItemCategory = 'Movie' | 'Series';
export type MediaQualityLabel = '4K UHD' | 'HDR10' | '1080p BluRay' | '1080p WEB-DL';

export interface MediaServerConfig {
  enabled: boolean;
  serverName: string;
  engine: MediaServerEngine;
  syncSourceType?: MediaSyncSourceType;
  serverUrl: string;
  ftpUrl: string;
  status: 'Online' | 'Offline';
  bdixBoostMbps: number;
  bdixTagline: string;
  activeStreams: number;
  latencyMs: number;
  storageTb: number;
  totalTitles: number;
  managedByTeam?: string;
  serverIpOrCidr?: string;
  mikrotikBypassListName?: string;
  hasApiKey?: boolean;
  apiKeyMasked?: string;
  autoSyncIntervalMin?: number;
  lastCheckedAt: string;
  lastSyncedAt?: string;
  lastProbeOk?: boolean;
  lastProbeDetail?: string;
}

export interface MediaCatalogItem {
  id: string;
  title: string;
  type: MediaItemCategory;
  year: number;
  genre: string;
  rating: string;
  quality: MediaQualityLabel;
  fileSize: string;
  duration: string;
  language: string;
  posterUrl: string;
  synopsis: string;
  watchUrl: string;
  downloadUrl: string;
  featured: boolean;
  addedAt: string;
}

export interface MediaAccessStatus {
  allowed: boolean;
  billingState: 'Active' | 'Expired' | 'Suspended';
  notice: string;
  detail: string;
}

export type LiveTvEngine =
  | 'HLS / M3U8 Playlist'
  | 'Flussonic'
  | 'Xtream Codes'
  | 'Nginx-RTMP'
  | 'Tvheadend'
  | 'Multicast Gateway';

export type LiveTvCategory =
  | 'Bangla'
  | 'News'
  | 'Sports'
  | 'Entertainment'
  | 'Movies'
  | 'Kids'
  | 'Documentary'
  | 'Islamic'
  | 'Music'
  | 'Custom';

export interface LiveTvServerConfig {
  enabled: boolean;
  serverName: string;
  engine: LiveTvEngine;
  playlistUrl: string;
  xtreamHost?: string;
  xtreamUsername?: string;
  hasXtreamPassword?: boolean;
  epgXmlUrl?: string;
  status: 'Online' | 'Offline';
  bdixBoostMbps: number;
  latencyMs: number;
  activeViewers: number;
  totalChannels: number;
  managedByTeam: string;
  serverIpOrCidr?: string;
  proxyEnabled: boolean;
  lastCheckedAt: string;
  lastSyncedAt?: string;
  lastProbeOk?: boolean;
  lastProbeDetail?: string;
}

export interface LiveTvChannelItem {
  id: string;
  channelNo: number;
  name: string;
  category: LiveTvCategory;
  logoUrl?: string;
  streamUrl: string;
  playbackProxyPath?: string;
  quality: '4K' | 'FHD 1080p' | 'HD 720p' | 'SD';
  currentProgram?: string;
  nextProgram?: string;
  isOnline: boolean;
  language: string;
  addedAt: string;
}

export type ConnectionOrderStatus = 'Pending Technical Setup' | 'Active' | 'Cancelled';
export type FiberCoreColor =
  | 'Blue (Core 1)'
  | 'Orange (Core 2)'
  | 'Green (Core 3)'
  | 'Brown (Core 4)'
  | 'Slate (Core 5)'
  | 'White (Core 6)'
  | 'Red (Core 7)'
  | 'Black (Core 8)'
  | 'Yellow (Core 9)'
  | 'Violet (Core 10)'
  | 'Rose (Core 11)'
  | 'Aqua (Core 12)';

export interface ConnectionOrder {
  id: string;
  orderNo: string;
  fullName: string;
  phone: string;
  alternatePhone?: string;
  email?: string;
  fullAddress: string;
  targetPopId: string;
  targetPopName: string;
  packageId: string;
  packageName: string;
  speedMbps: number;
  monthlyBillBdt: number;
  nidNumber?: string;
  nidOcrVerified?: boolean;
  latitude?: number;
  longitude?: number;
  remarks?: string;
  submittedById: string;
  submittedByCode: string;
  submittedByName: string;
  assignedEngineerId?: string;
  assignedEngineerName?: string;
  status: ConnectionOrderStatus;
  createdAt: string;
  connectionMode?: 'PPPoE' | 'Static IP';
  pppoeUsername?: string;
  staticIp?: string;
  gatewaySubnet?: string;
  splitterId?: string;
  splitterCode?: string;
  coreColor?: FiberCoreColor;
  onuMac?: string;
  activatedSubscriberId?: string;
  activatedUserId?: string;
  activatedById?: string;
  activatedByName?: string;
  activatedAt?: string;
}

export interface CorporateQuotation {
  id: string;
  quoteNo: string;
  clientName: string;
  contactPerson: string;
  contactPhone: string;
  contactEmail?: string;
  branchAddress: string;
  branchCity: string;
  branchLat: number;
  branchLng: number;
  serviceType: 'Corporate DIA' | 'Point-to-Point Data' | 'Bank Branch Redundant' | 'Dedicated BDIX + IIG';
  cirMbps: number;
  mirMbps: number;
  contractMonths: number;
  otcSetupBdt: number;
  monthlyRateBdt: number;
  vatPct: number;
  aitPct: number;
  vatAmountBdt: number;
  aitAmountBdt: number;
  monthlyTotalBdt: number;
  firstMonthPayableBdt: number;
  nearestPopId: string;
  nearestPopCode: string;
  nearestPopName: string;
  nearestPopDistanceKm: number;
  recommendedCarrier: TransmissionCarrier;
  feasibilityStatus: 'Feasible — Direct POP' | 'Feasible via NTTN' | 'Field Survey Required';
  estimatedLeadTimeDays: number;
  slaUptimePct: string;
  preparedByName: string;
  preparedByCode: string;
  notes?: string;
  createdAt: string;
}

export type DarkFiberDirection = 'Leased-In' | 'Leased-Out';

export interface DarkFiberLease {
  id: string;
  leaseCode: string;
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
  status: 'Active' | 'Expiring Soon' | 'Expired' | 'Maintenance';
  otdrLossDb?: number;
  notes?: string;
  updatedAt: string;
}

export interface PopBulkActionLog {
  id: string;
  actionType: 'Config Backup (.rsc)' | 'Profile & BDIX Queue Push' | 'Failover Switch';
  targetPopId: string;
  targetPopName: string;
  affectedRouters: string[];
  summary: string;
  executedBy: string;
  createdAt: string;
}

export interface MassOutageAlert {
  id: string;
  popId: string;
  popName: string;
  oltId: string;
  oltName: string;
  ponPort: string;
  affectedOnuCount: number;
  cause: 'Trunk Fiber Cut (LOS)' | 'POP Power Outage (Dying Gasp)' | 'Splitter Drop';
  severity: 'Critical' | 'Warning';
  status: 'Active' | 'Acknowledged';
  detectedAt: string;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  summary: string;
}

export interface PopFinancialSummary {
  popId: string;
  popCode: string;
  popName: string;
  city: string;
  status: PopStation['status'];
  onlineRouters: number;
  totalRouters: number;
  activeOlts: number;
  totalOlts: number;
  onlineOnus: number;
  offlineOnus: number;
  totalThroughputGbps: number;
  upsBackupHours: number;
  acMainsStatus: string;
  batteryPct: number;
  monthlyRevenueBdt: number;
  collectedRevenueBdt: number;
  bandwidthOpexBdt: number;
  darkFiberOpexBdt: number;
  powerColoOpexBdt: number;
  totalOpexBdt: number;
  netProfitBdt: number;
  profitMarginPct: number;
  assignedStaffCount: number;
}

export interface IigUpstreamLink {
  id: string;
  providerName: string;
  asNumber: string;
  circuitType: 'Primary IIG' | 'Backup IIG' | 'BDIX Peering' | 'GGC / Meta Cache';
  popId: string;
  capacityGbps: number;
  liveUtilizationGbps: number;
  avgLatencyMs: number;
  packetLossPct: number;
  bgpLocalPref: number;
  status: 'Active' | 'Standby' | 'Degraded';
  lastSwitchedAt?: string;
}

export interface LookingGlassProbeResult {
  popId: string;
  popName: string;
  targetKey: string;
  targetLabel: string;
  targetHost: string;
  probeType: 'ping' | 'traceroute' | 'bgp' | 'mtr';
  avgRttMs: number;
  minRttMs: number;
  maxRttMs: number;
  packetLossPct: number;
  activeUpstream: string;
  asPath: string;
  hops: Array<{
    hop: number;
    router: string;
    ip: string;
    rttMs: number;
    asn: string;
    lossPct?: number;
    sent?: number;
    bestMs?: number;
    worstMs?: number;
    stDevMs?: number;
  }>;
  executedAt: string;
}

export interface RogueSharingAlert {
  id: string;
  userId: string;
  subscriberName: string;
  popId: string;
  popName: string;
  packageName: string;
  detectedMac: string;
  macFlapCount24h: number;
  natSessionsCount: number;
  ttlMismatchDetected: boolean;
  estimatedSubRouters: number;
  macBound: boolean;
  fupPolicy: 'None' | 'FUP 50% Throttle' | 'Night Boost (2x 1AM-7AM)';
  riskLevel: 'High' | 'Medium' | 'Low';
  status: 'Flagged' | 'MAC Bound' | 'FUP Throttled' | 'Cleared';
  lastDetectedAt: string;
  actionNotes?: string;
}

export interface WalledGardenConfig {
  enabled: boolean;
  gracePeriodDays: number;
  graceSpeedLimit: string;
  redirectPortalUrl: string;
  language: 'bn' | 'en';
  whatsappTemplateBn: string;
  whatsappTemplateEn: string;
  graceUserIds: string[];
  updatedAt: string;
}

export interface WhatsappReminderLog {
  id: string;
  userId: string;
  subscriberName: string;
  phone: string;
  dueAmount: number;
  language: 'bn' | 'en';
  actionType: 'WhatsApp Notice' | 'Grace Mode Enabled' | 'Grace Mode Cleared';
  executedBy: string;
  createdAt: string;
}

export interface ChurnRiskRecord {
  userId: string;
  fullName: string;
  phone: string;
  popId: string;
  popName: string;
  packageName: string;
  monthlyFee: number;
  riskScore: number;
  riskTier: 'High' | 'Medium' | 'Low';
  reasons: string[];
  recentTicketsCount: number;
  rxPowerDbm: number;
  dueAmount: number;
  lastRetentionAction?: string;
}

export interface RetentionActionRecord {
  id: string;
  userId: string;
  subscriberName: string;
  popId: string;
  offerType: 'Free 7-Day Speed Boost' | 'Proactive Fiber Check' | '10% Loyalty Credit';
  summary: string;
  executedBy: string;
  createdAt: string;
}

export interface ScheduledMaintenanceWindow {
  id: string;
  popId: string;
  popName: string;
  title: string;
  category: 'Core Fiber Splicing' | 'OLT Firmware Upgrade' | 'UPS / Power Test' | 'BGP Upstream Cutover';
  impactLevel: 'Minor Latency' | 'Brief Disconnect (5-15m)' | 'Full POP Maintenance';
  scheduledStart: string;
  scheduledEnd: string;
  status: 'Scheduled' | 'In Progress' | 'Completed';
  publicNote: string;
  publishedBy: string;
  createdAt: string;
}

export interface PublicNetworkStatusPayload {
  companyName: string;
  overallStatus: 'All Systems Operational' | 'Partial Degradation' | 'Scheduled Maintenance Active';
  uptimePct30d: number;
  updatedAt: string;
  pops: Array<{
    popId: string;
    popCode: string;
    popName: string;
    city: string;
    status: 'Operational' | 'Battery Backup' | 'Degraded' | 'Maintenance';
    uptimePct: number;
    avgBdixMs: number;
    activeIssues: number;
  }>;
  activeOutages: Array<{
    id: string;
    popName: string;
    cause: string;
    severity: 'Critical' | 'Warning';
    detectedAt: string;
    summary: string;
    status: 'Active' | 'Acknowledged';
  }>;
  maintenances: ScheduledMaintenanceWindow[];
}

export type RecruitmentRole = 'support_engineer' | 'noc_engineer' | 'system_engineer';
export type InterviewQuestionKind = 'mcq' | 'scenario' | 'cli_reading' | 'cli_sandbox';

export interface InterviewStageConfig {
  role: RecruitmentRole;
  stageNumber: number;
  title: string;
  subtitle: string;
  durationMinutes: number;
  passingPct: number;
}

export interface InterviewQuestion {
  id: string;
  role: RecruitmentRole;
  stageNumber: number;
  kind: InterviewQuestionKind;
  prompt: string;
  codeContext?: string;
  options?: string[];
  correctOptionIndex?: number;
  expectedCliKeywords?: string[];
  points: number;
  updatedAt: string;
}

export interface CandidateInterviewQuestion {
  id: string;
  role: RecruitmentRole;
  stageNumber: number;
  kind: InterviewQuestionKind;
  prompt: string;
  codeContext?: string;
  options?: string[];
  points: number;
}

export interface InterviewAccessCode {
  id: string;
  code: string;
  targetRole: RecruitmentRole | 'any';
  candidateHint?: string;
  status: 'Unused' | 'In Use' | 'Used' | 'Revoked';
  createdBy: string;
  createdAt: string;
  usedByName?: string;
  usedAt?: string;
}

export interface InterviewCliAnswerRecord {
  questionId: string;
  prompt: string;
  writtenCli: string;
  matchedKeywords: string[];
  autoScorePts: number;
  maxPts: number;
}

export interface InterviewStageSubmission {
  stageNumber: number;
  stageTitle: string;
  earnedPoints: number;
  maxPoints: number;
  scorePct: number;
  passingPct: number;
  passed: boolean;
  timeTakenSec: number;
  cliAnswers?: InterviewCliAnswerRecord[];
  submittedAt: string;
}

export interface InterviewAttempt {
  id: string;
  accessCode: string;
  candidateName: string;
  phone: string;
  targetRole: RecruitmentRole;
  currentStage: number;
  totalStages: number;
  status: 'In Progress' | 'Completed';
  decision: 'Pending Review' | 'Pass' | 'Hire' | 'Reject';
  tabSwitchCount: number;
  tabSwitchLogs: string[];
  totalTimeSec: number;
  overallScorePct: number;
  stageResults: InterviewStageSubmission[];
  hrNotes?: string;
  decidedBy?: string;
  decidedAt?: string;
  startedAt: string;
  completedAt?: string;
}

export type AcademyTrackId =
  | 'mikrotik'
  | 'ccna'
  | 'linux'
  | 'windows'
  | 'aws'
  | 'security'
  | 'field_aplus';

export type AcademyShellType = 'mikrotik' | 'cisco' | 'linux';
export type AcademyContentType = 'lab_guide' | 'cli_snippet' | 'checklist' | 'sop';

export interface AcademyGuide {
  id: string;
  trackId: AcademyTrackId;
  title: string;
  category: string;
  contentType: AcademyContentType;
  difficulty: 'Foundational' | 'Intermediate' | 'Advanced';
  summary: string;
  shellType?: AcademyShellType;
  cliCommands?: string;
  steps?: string[];
  tags: string[];
  updatedBy: string;
  updatedAt: string;
}

export interface AcademyStaffQuizQuestion {
  id: string;
  trackId: AcademyTrackId;
  prompt: string;
  codeContext?: string;
  options: string[];
}

export interface AcademyCertificationRecord {
  id: string;
  staffId: string;
  staffName: string;
  employeeCode?: string;
  role: PortalRole;
  trackId: AcademyTrackId;
  scorePct: number;
  passingPct: number;
  correctCount: number;
  totalQuestions: number;
  passed: boolean;
  completedAt: string;
}

export interface AcademyChecklistProgress {
  staffId: string;
  guideId: string;
  completedIndices: number[];
  updatedAt: string;
}

export type FeatureFlagKey =
  | 'slaCompensatorEnabled'
  | 'qrAssetTagsEnabled'
  | 'nocShiftHandoverEnabled'
  | 'clientSelfDiagnosticsEnabled'
  | 'clientReferralRewardsEnabled'
  | 'clientTurboBoostEnabled'
  | 'expansionRoiSimulatorEnabled'
  | 'ddosBgpShieldEnabled'
  | 'ipamCgnatManagerEnabled'
  | 'iptvVoipMonitorEnabled'
  | 'popEnergyFuelEnabled'
  | 'configDriftAuditorEnabled'
  | 'publicShowcaseEnabled'
  | 'saasSalesCrmEnabled'
  | 'salesPitchBroadcasterEnabled'
  | 'perTenantModulesEnabled'
  | 'saasInvoicingGraceEnabled'
  | 'channelPartnersEnabled'
  | 'clientOnboardingTrackerEnabled'
  | 'btrcCompliancePackEnabled'
  | 'otdrFaultLocatorEnabled'
  | 'bgpRpkiWatchdogEnabled'
  | 'oltFirmwareRolloutEnabled'
  | 'franchiseSettlementEnabled'
  | 'hardwareRmaTrackerEnabled'
  | 'masterB2bSupportOverageEnabled';

export interface FeatureFlagsConfig {
  slaCompensatorEnabled: boolean;
  qrAssetTagsEnabled: boolean;
  nocShiftHandoverEnabled: boolean;
  clientSelfDiagnosticsEnabled: boolean;
  clientReferralRewardsEnabled: boolean;
  clientTurboBoostEnabled: boolean;
  expansionRoiSimulatorEnabled: boolean;
  ddosBgpShieldEnabled: boolean;
  ipamCgnatManagerEnabled: boolean;
  iptvVoipMonitorEnabled: boolean;
  popEnergyFuelEnabled: boolean;
  configDriftAuditorEnabled: boolean;
  publicShowcaseEnabled: boolean;
  saasSalesCrmEnabled: boolean;
  salesPitchBroadcasterEnabled: boolean;
  perTenantModulesEnabled: boolean;
  saasInvoicingGraceEnabled: boolean;
  channelPartnersEnabled: boolean;
  clientOnboardingTrackerEnabled: boolean;
  btrcCompliancePackEnabled: boolean;
  otdrFaultLocatorEnabled: boolean;
  bgpRpkiWatchdogEnabled: boolean;
  oltFirmwareRolloutEnabled: boolean;
  franchiseSettlementEnabled: boolean;
  hardwareRmaTrackerEnabled: boolean;
  masterB2bSupportOverageEnabled: boolean;
  updatedBy: string;
  updatedAt: string;
}

export interface SlaCompensationEvent {
  id: string;
  popId: string;
  popName: string;
  incidentTitle: string;
  downtimeHours: number;
  validityExtensionDays: number;
  corporateCreditPct: number;
  affectedSubscribersCount: number;
  totalCreditValueBdt: number;
  appliedBy: string;
  createdAt: string;
}

export interface NocShiftEntry {
  id: string;
  shiftName: 'Morning (08:00-16:00)' | 'Evening (16:00-00:00)' | 'Night (00:00-08:00)';
  nocOperatorName: string;
  nocPhone: string;
  onCallFieldEngineer: string;
  fieldPhone: string;
  popCoverage: string;
  status: 'On Duty' | 'Standby' | 'Off Shift';
  updatedAt: string;
}

export interface NocHandoverLog {
  id: string;
  fromShift: string;
  toShift: string;
  outgoingEngineer: string;
  openCriticalTickets: number;
  lowBatteryPops: string;
  pendingInstallsCount: number;
  handoverNotes: string;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  createdAt: string;
}

export interface ClientReferralRecord {
  id: string;
  referrerUserId: string;
  referrerName: string;
  referralCode: string;
  friendName: string;
  friendPhone: string;
  rewardBdt: number;
  status: 'Pending Install' | 'Credited' | 'Cancelled';
  createdAt: string;
  creditedAt?: string;
}

export interface TurboBoostRequest {
  id: string;
  userId: string;
  subscriberName: string;
  popId: string;
  requestType: '24h Turbo Boost' | 'Next-Month Package Switch';
  fromSpeedMbps: number;
  targetSpeedMbps: number;
  feeBdt: number;
  status: 'Active' | 'Scheduled' | 'Expired' | 'Reverted';
  expiresAt?: string;
  createdAt: string;
}

export interface PopExpansionScenario {
  id: string;
  popProposedName: string;
  district: string;
  capexBdt: number;
  monthlyOpexBdt: number;
  avgArpuBdt: number;
  targetSubscribers12m: number;
  breakEvenSubscribers: number;
  paybackMonths: number;
  netProfit12mBdt: number;
  netProfit24mBdt: number;
  createdBy: string;
  createdAt: string;
}

export interface DdosAttackIncident {
  id: string;
  popId: string;
  popName: string;
  targetPrefix: string;
  attackVector: 'UDP Flood' | 'SYN Flood' | 'DNS Amplification' | 'NTP Reflection' | 'BGP Prefix Hijack';
  peakGbps: number;
  peakMpps: number;
  sourceAsnSummary: string;
  status: 'Active Attack' | 'RTBH Blackholed' | 'Scrubbing' | 'Mitigated';
  bgpCommunity?: string;
  mitigationCommand?: string;
  mitigatedBy?: string;
  detectedAt: string;
  updatedAt: string;
}

export interface IpamSubnetBlock {
  id: string;
  cidr: string;
  ipVersion: 'IPv4' | 'IPv6';
  popId: string;
  popName: string;
  vlanId: number;
  gateway: string;
  purpose: 'Corporate Static' | 'CGNAT Pool' | 'BGP Infrastructure' | 'IPv6 Dual-Stack';
  totalIps: number;
  usedIps: number;
  assignedTo: string;
  nextFreeIp: string;
  status: 'Active' | 'Near Exhaustion' | 'Reserved';
  updatedAt: string;
}

export interface CgnatMappingSession {
  id: string;
  publicIp: string;
  publicPortRange: string;
  privateCgnatIp: string;
  subscriberUserId: string;
  subscriberName: string;
  popName: string;
  routerName: string;
  protocol: 'TCP/UDP';
  sessionStartedAt: string;
}

export interface IptvMulticastChannel {
  id: string;
  channelName: string;
  category: 'Sports' | 'News' | 'Movies' | 'National';
  multicastGroupIp: string;
  udpPort: number;
  bitrateMbps: number;
  activeStbViewers: number;
  packetLossPct: number;
  encoderSource: 'Primary Encoder' | 'Backup Encoder';
  status: 'Healthy' | 'Buffering' | 'Offline';
  updatedAt: string;
}

export interface VoipSipTrunk {
  id: string;
  trunkName: string;
  peerCarrier: string;
  sipHost: string;
  codec: 'G.711a' | 'G.729' | 'Opus';
  activeCalls: number;
  maxChannels: number;
  mosScore: number;
  jitterMs: number;
  asrPct: number;
  status: 'Registered' | 'Degraded' | 'Down';
  updatedAt: string;
}

export interface PopEnergyTelemetry {
  id: string;
  popId: string;
  popName: string;
  powerSource: 'Grid Mains' | 'Solar Hybrid' | 'Lithium Battery' | 'Diesel Generator';
  gridVoltageV: number;
  solarInputKw: number;
  loadKw: number;
  batterySocPct: number;
  estBackupHours: number;
  dieselLevelLiters: number;
  dieselTankCapacityLiters: number;
  monthlyFuelCostBdt: number;
  co2SavedKgMonth: number;
  lastRefuelDate: string;
  updatedAt: string;
}

export interface RouterConfigDriftItem {
  ruleId: string;
  section: string;
  severity: 'Critical' | 'High' | 'Medium';
  expectedGolden: string;
  actualRunning: string;
  remediated: boolean;
}

export interface RouterConfigDriftAudit {
  id: string;
  routerId: string;
  routerName: string;
  popName: string;
  rosVersion: string;
  complianceScorePct: number;
  goldenProfileVersion: string;
  drifts: RouterConfigDriftItem[];
  lastAuditedAt: string;
  lastRemediatedBy?: string;
}

export type SaasLeadStage =
  | 'New Lead'
  | 'Demo Sent'
  | 'Technical Audit'
  | 'Negotiation'
  | 'Closed Won'
  | 'Lost';

export interface SaasProspectLead {
  id: string;
  ispCompanyName: string;
  contactName: string;
  contactPhone: string;
  contactEmail?: string;
  cityOrDivision: string;
  estimatedOnus: number;
  popCount: number;
  recommendedPlan: SaasPlan;
  quotedMonthlyBdt: number;
  stage: SaasLeadStage;
  source: 'Public Showcase' | 'WhatsApp Pitch' | 'Partner Referral' | 'Direct Outreach';
  referralPartnerCode?: string;
  pitchSentCount: number;
  notes?: string;
  createdAt: string;
  updatedAt: string;
}

export type TenantAddonModuleKey =
  | 'ddosShield'
  | 'ipamCgnat'
  | 'iptvVoip'
  | 'popEnergy'
  | 'ispAcademy'
  | 'recruitmentPortal'
  | 'clientTurboBoost'
  | 'mushakFinanceErp';

export interface SaasSubscriptionInvoice {
  id: string;
  invoiceNo: string;
  tenantId: string;
  tenantName: string;
  plan: SaasPlan;
  billingPeriod: string;
  baseAmountBdt: number;
  vatBdt: number;
  totalBdt: number;
  dueDate: string;
  status: 'Paid' | 'Unpaid' | 'Grace Period';
  graceBannerActive: boolean;
  paidAt?: string;
  createdAt: string;
}

export interface ChannelPartnerRecord {
  id: string;
  partnerName: string;
  companyOrRole: string;
  phone: string;
  referralCode: string;
  commissionPct: number;
  closedDealsCount: number;
  totalEarnedBdt: number;
  totalPaidBdt: number;
  status: 'Active' | 'Paused';
  createdAt: string;
}

export interface TenantOnboardingStep {
  key: string;
  label: string;
  completed: boolean;
  completedAt?: string;
}

export interface TenantOnboardingPlan {
  id: string;
  tenantId: string;
  tenantName: string;
  customDomain: string;
  assignedEngineer: string;
  goLiveTargetDate: string;
  steps: TenantOnboardingStep[];
  updatedAt: string;
}

export interface BtrcDistrictRow {
  district: string;
  popCount: number;
  activeUsers: number;
  monthlyRevenueBdt: number;
}

export interface BtrcTariffRow {
  packageName: string;
  speedMbps: number;
  monthlyFeeBdt: number;
  subscriberCount: number;
}

export interface BtrcSubmissionReport {
  id: string;
  reportingMonth: string;
  totalActiveSubscribers: number;
  corporateSubscribers: number;
  retailSubscribers: number;
  totalIigGbps: number;
  totalBdixGbps: number;
  districtBreakdown: BtrcDistrictRow[];
  tariffSummary: BtrcTariffRow[];
  status: 'Draft' | 'Submitted to BTRC';
  referenceNo: string;
  preparedBy: string;
  createdAt: string;
  submittedAt?: string;
}

export interface OtdrFaultEvent {
  id: string;
  oltId: string;
  oltName: string;
  ponPort: string;
  splitterCode: string;
  affectedOnuCount: number;
  estimatedDistanceMeters: number;
  attenuationDb: number;
  probableLocation: string;
  nearestTjBox: string;
  assignedEngineer?: string;
  status: 'Detected' | 'Dispatched' | 'Spliced & Resolved';
  createdAt: string;
  updatedAt: string;
}

export interface RpkiPrefixRecord {
  id: string;
  prefix: string;
  ipVersion: 'IPv4' | 'IPv6';
  originAsn: string;
  maxLength: number;
  roaStatus: 'Valid' | 'Invalid' | 'NotFound';
  irrRegistered: boolean;
  hijackAlert: boolean;
  rogueAsnDetected?: string;
  rovMitigated: boolean;
  lastCheckedAt: string;
}

export interface OltFirmwareRolloutJob {
  id: string;
  oltId: string;
  oltName: string;
  vendor: string;
  currentFirmware: string;
  targetFirmware: string;
  maintenanceWindow: string;
  canaryBatchPct: number;
  backupVerified: boolean;
  status: 'Scheduled' | 'Canary Active' | 'Completed' | 'Rolled Back';
  createdBy: string;
  updatedAt: string;
}

export interface FranchisePartnerAccount {
  id: string;
  franchiseName: string;
  ownerName: string;
  phone: string;
  district: string;
  revenueSharePct: number;
  creditLimitBdt: number;
  usedCreditBdt: number;
  monthlyGrossBdt: number;
  franchisePayoutBdt: number;
  ispNetShareBdt: number;
  status: 'Active' | 'Credit Warning' | 'Auto-Locked';
  lastSettledMonth: string;
  updatedAt: string;
}

export type HardwareRmaType = 'ONU' | 'MikroTik Router' | 'OLT SFP' | 'Media Converter';
export type HardwareRmaStatus =
  | 'In Warehouse'
  | 'Deployed'
  | 'RMA Sent to Vendor'
  | 'Replaced'
  | 'Scrapped';

export interface HardwareRmaAsset {
  id: string;
  serialNo: string;
  macAddress: string;
  hardwareType: HardwareRmaType;
  vendorName: string;
  model: string;
  purchaseDate: string;
  warrantyMonths: number;
  warrantyExpiresAt: string;
  assignedSubscriberId?: string;
  status: HardwareRmaStatus;
  rmaTicketNo?: string;
  notes?: string;
  updatedAt: string;
}

export type TenantB2bTicketCategory =
  | 'License / Upgrade'
  | 'MikroTik / OLT Sync'
  | 'Custom Domain / SSL'
  | 'Billing / Invoice';

export interface TenantB2bTicket {
  id: string;
  tenantId: string;
  tenantName: string;
  subject: string;
  category: TenantB2bTicketCategory;
  priority: 'Normal' | 'High' | 'Urgent';
  description: string;
  submittedBy: string;
  status: 'Open' | 'In Progress' | 'Resolved';
  vendorReply?: string;
  createdAt: string;
  updatedAt: string;
}

export interface TenantOverageAlertItem {
  tenantId: string;
  tenantName: string;
  plan: SaasPlan;
  activeOnus: number;
  maxOnus: number;
  utilizationPct: number;
  overageOnus: number;
  suggestedOverageFeeBdt: number;
  recommendedUpgradePlan: SaasPlan;
  status: 'Healthy' | 'Near Capacity (90%+)' | 'Overage Active';
}

// --- PER-TENANT LICENSING SWITCHBOARD & CUSTOMIZABLE APPROVAL CHAIN BUILDER ---
export type TenantCoreModuleKey =
  | 'networkOss'
  | 'coreBngZoneMapping'
  | 'autoBilling'
  | 'resellerPortal'
  | 'fttxGisMap'
  | 'expressMigrationWizard'
  | 'ottVoucherAddons'
  | 'hotspotVoucherEngine'
  | 'whatsappQrOmnichannel'
  | 'installationWorkflow'
  | 'hrWebAttendance'
  | 'abxBiometricAttendance'
  | 'cbasSequentialApproval'
  | 'submarineCableMonitor';

export type ApprovalChainRoleKey =
  | 'pop_manager'
  | 'system_admin'
  | 'admin_ops'
  | 'accounts'
  | 'finance_controller'
  | 'dgm'
  | 'head_ops';

export interface ApprovalChainStepConfig {
  stepOrder: number;
  roleKey: ApprovalChainRoleKey;
  label: string;
  description: string;
  required: boolean;
  canAdjustAmount?: boolean;
  canOverride?: boolean;
}

export interface TenantLicensingProfile {
  tenantId: string;
  modules: Record<TenantCoreModuleKey, boolean>;
  approvalChain: ApprovalChainStepConfig[];
  calculatedMonthlyBdt: number;
  updatedAt: string;
}

// --- ISP INTERNAL OPERATIONS, HR & CBAS ACCOUNTING ERP (/staff-erp) ---
export type ErpRoleView = 'employee' | 'system_admin' | 'accounts' | 'dgm';

export type ErpVoucherType =
  | 'Bill Entry'
  | 'General Requisition'
  | 'Conveyance Bill'
  | 'Cash Requisition'
  | 'Salary Requisition'
  | 'Installation Sign-Off';

export type ErpApprovalStepStatus = 'Approved' | 'Pending' | 'Locked' | 'Returned' | 'Overridden';

export type ErpDisbursementStatus = 'Pending' | 'Disbursed';

export type ErpDisbursementChannel = 'Cash' | 'bKash' | 'Bank';

export interface ErpEmployeeProfile {
  id: string;
  employeeCode: string;
  fullName: string;
  designation: string;
  department: string;
  email: string;
  phone: string;
  popLocation: string;
  roleView: ErpRoleView;
  avatarInitials: string;
  avatarGradient: string;
  advanceBalanceBdt: number;
  monthlyConveyanceCapBdt: number;
  allowedIps?: string[];
  allowedWebAttendance?: boolean;
  dutyShift?: string;
  assignedPopId?: string;
  monthlyBaseSalaryBdt?: number;
}

export interface ErpWebPunchRecord {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  popLocation: string;
  assignedPopId?: string;
  date: string;
  punchTimeIso: string;
  punchTimeDisplay: string;
  fromIp: string;
  ipAllowed: boolean;
  ipMatchedRule: string | null;
  vpnWarning: boolean;
  geoLat: number;
  geoLng: number;
  submittedBy: string;
  photoDataUrl: string;
  processStatus: 'Pending' | 'Processed' | 'Flagged';
  processedBy?: string;
  processedAt?: string;
  notes?: string;
}

export type ErpAttendanceRequestType =
  | 'outstation'
  | 'regular_adjustment'
  | 'work_requisition'
  | 'late_adjustment';

export interface ErpAttendanceRequest {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  requestType: ErpAttendanceRequestType;
  targetDate: string;
  endDate?: string;
  requestedInTime?: string;
  requestedOutTime?: string;
  location?: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  decidedBy?: string;
  decidedAt?: string;
  createdAt: string;
}

export interface ErpMonthlyAttendanceDayRow {
  dayNumber: string;
  date: string;
  dayName: string;
  dutyShift: string;
  checkInTime: string;
  checkOutTime: string;
  lastPunch: string;
  isLate: boolean;
  lateAdjusted: boolean;
  lateMinutes: number;
  isEarlyOut: boolean;
  finalStatus:
    | 'Present'
    | 'Late'
    | 'Absent'
    | 'Weekend'
    | 'Holiday'
    | 'Outstation'
    | 'Leave (Approved)'
    | 'Leave (Pending)'
    | 'Leave (Rejected)'
    | 'LWP'
    | 'Upcoming';
  statusLabel: string;
  holidayName?: string;
  canAdjustLate: boolean;
  source?: 'web-punch' | 'gps' | 'request' | 'leave' | 'calendar';
}

export interface ErpMonthlyAttendanceSummary {
  month: string;
  totalDaysInMonth: number;
  totalHolidays: number;
  totalWeekend: number;
  totalDayOff: number;
  totalOutstation: number;
  totalPresence: number;
  totalAbsent: number;
  totalLate: number;
  totalEarlyOut: number;
  approvedLeave: number;
  rejectedLeave: number;
  totalLwp: number;
  lateDeductionDays: number;
  totalSalaryableDays: number;
}

export interface ErpAutoSalaryEstimate {
  baseSalaryBdt: number;
  daysInMonth: number;
  salaryableDays: number;
  perDayRateBdt: number;
  absentDays: number;
  lwpDays: number;
  lateCount: number;
  lateDeductionDays: number;
  attendanceDeductionBdt: number;
  estimatedNetSalaryBdt: number;
}

export interface ErpAttendanceRecord {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  department: string;
  date: string;
  checkInTime: string;
  checkOutTime?: string;
  geoLat: number;
  geoLng: number;
  locationLabel: string;
  workMode: 'Office POP' | 'Field Site';
  status: 'Present' | 'Late' | 'Checked Out';
}

export interface ErpDailyWorkLog {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  department: string;
  date: string;
  summary: string;
  tasksCompleted: string;
  hoursSpent: number;
  verifiedByAdmin: boolean;
  adminVerifiedBy?: string;
  adminRemarks?: string;
  createdAt: string;
}

export interface ErpLeaveRequest {
  id: string;
  employeeId: string;
  employeeName: string;
  department: string;
  leaveType: 'Casual' | 'Sick' | 'Earned' | 'Emergency';
  fromDate: string;
  toDate: string;
  days: number;
  reason: string;
  status: 'Pending' | 'Approved' | 'Declined';
  decidedBy?: string;
  createdAt: string;
}

export interface ErpInstallationTask {
  id: string;
  orderCode: string;
  subscriberName: string;
  subscriberPhone: string;
  address: string;
  packageName: string;
  assignedEngineerId: string;
  assignedEngineerName: string;
  fiberDropMeters: number;
  poleId: string;
  splitterBoxId: string;
  tjBoxId: string;
  gpsLat: number;
  gpsLng: number;
  dropCableTagged: boolean;
  opticalSpliceTested: boolean;
  physicalCompleted: boolean;
  physicalCompletedAt?: string;
  mikrotikRouter: string;
  pppoeOrStaticIp: string;
  vlanId: number;
  oltName: string;
  ponPort: string;
  onuSerial: string;
  opticalRxDbm: number;
  pppoeAuthVerified: boolean;
  bdixSpeedVerified: boolean;
  logicalCompleted: boolean;
  logicalCompletedAt?: string;
  signOffRequestId?: string;
  signOffCostBdt: number;
  status: 'Scheduled' | 'Physical Done' | 'Logical Done' | 'Sign-Off Submitted' | 'Verified & Live';
  updatedAt: string;
}

export interface ErpApprovalStepRecord {
  stepOrder: number;
  roleKey: ApprovalChainRoleKey;
  label: string;
  status: ErpApprovalStepStatus;
  approverName?: string;
  approverRole?: string;
  decidedAt?: string;
  remarks?: string;
  adjustedAmountBdt?: number;
}

export interface ErpApprovalRequest {
  id: string;
  refNo: string;
  voucherType: ErpVoucherType;
  title: string;
  description: string;
  department: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  requestedAmountBdt: number;
  approvedAmountBdt: number;
  attachmentRef?: string;
  travelFrom?: string;
  travelTo?: string;
  distanceKm?: number;
  installationId?: string;
  steps: ErpApprovalStepRecord[];
  overallStatus: 'In Review' | 'Approved' | 'Returned';
  currentStepIndex: number;
  submitterTier?: 'employee' | 'system' | 'admin' | 'accounts' | 'head';
  submittedByActorId?: string;
  chainLabel?: string;
  dgmOverrideUsed?: boolean;
  disbursementStatus: ErpDisbursementStatus;
  disbursementChannel?: ErpDisbursementChannel;
  disbursedBy?: string;
  disbursedAt?: string;
  createdAt: string;
  updatedAt: string;
}

export interface ErpEmployeeLedgerEntry {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  department: string;
  date: string;
  refNo: string;
  particulars: string;
  category: 'Advance Issued' | 'Bill Settled' | 'Conveyance Disbursed' | 'Cash Requisition' | 'Salary Disbursed';
  debitBdt: number;
  creditBdt: number;
  runningBalanceBdt: number;
}

export interface ErpCashBookEntry {
  id: string;
  date: string;
  refNo: string;
  type: 'Cash In' | 'Cash Out';
  category:
    | 'Subscriber Collection'
    | 'Corporate / Mushak'
    | 'Salary Payout'
    | 'Requisition Payout'
    | 'Vendor / Upstream'
    | 'Petty Cash / Expense'
    | 'Bank Transfer'
    | 'Cash Advance';
  channel: 'Cash' | 'bKash' | 'Nagad' | 'Bank';
  particulars: string;
  amountBdt: number;
  runningBalanceBdt: number;
  recordedBy: string;
  createdAt: string;
}

export interface ErpDocumentItem {
  id: string;
  code: string;
  title: string;
  category: string;
  updatedAt: string;
  summary: string;
  content: string;
}

// --- ENTERPRISE HRMS, PAYROLL, COMPLIANCE & WHITE-LABEL SUITE ---
export type ErpEmploymentStatus = 'Active' | 'Probation' | 'Notice' | 'On Leave' | 'Separated';

export interface ErpDocumentVaultItem {
  id: string;
  employeeId: string;
  title: string;
  category: 'NID / Passport' | 'Contract' | 'Academic' | 'Bank Proof' | 'BTRC / Certification' | 'Policy Signed';
  fileName: string;
  uploadedAt: string;
  expiresAt?: string;
  verified: boolean;
  verifiedBy?: string;
}

export interface ErpDependentRecord {
  id: string;
  employeeId: string;
  name: string;
  relation: 'Spouse' | 'Child' | 'Father' | 'Mother' | 'Sibling';
  dateOfBirth: string;
  phone?: string;
  insuranceCovered: boolean;
}

export interface ErpLifecycleEvent {
  id: string;
  employeeId: string;
  date: string;
  type: 'Joined' | 'Probation Review' | 'Confirmed' | 'Promotion' | 'Transfer' | 'Salary Revision' | 'Warning' | 'Separation';
  title: string;
  details: string;
  recordedBy: string;
}

export interface ErpEmployeeDossier {
  employeeId: string;
  employmentStatus: ErpEmploymentStatus;
  managerId?: string;
  branchId: string;
  branchName: string;
  branchLat: number;
  branchLng: number;
  geofenceRadiusMeters: number;
  joiningDate: string;
  confirmationDate?: string;
  probationEndDate?: string;
  workLocationType: 'On-Site POP' | 'Head Office' | 'Field' | 'Hybrid';
  nidNumber: string;
  tinNumber?: string;
  dateOfBirth: string;
  gender: 'Male' | 'Female' | 'Other';
  bloodGroup: string;
  maritalStatus: 'Single' | 'Married';
  presentAddress: string;
  permanentAddress: string;
  emergencyContactName: string;
  emergencyContactPhone: string;
  bankName: string;
  bankAccountNo: string;
  bankRoutingNo: string;
  mfsWallet?: string;
  basicPct: number;
  houseRentPct: number;
  medicalPct: number;
  conveyanceFixedBdt: number;
  pfEligible: boolean;
  leaveBalanceAnnual: number;
  leaveBalanceCasual: number;
  leaveBalanceSick: number;
  leaveUsedAnnual: number;
  leaveUsedCasual: number;
  leaveUsedSick: number;
  defaultShiftCode: string;
}

export interface ErpShiftDefinition {
  code: string;
  name: string;
  startTime: string;
  endTime: string;
  graceMinutes: number;
  color: string;
  minHeadcount: number;
}

export interface ErpShiftRosterEntry {
  id: string;
  date: string;
  employeeId: string;
  employeeName: string;
  department: string;
  shiftCode: string;
  branchName: string;
  isOvertime?: boolean;
  isHolidayDuty?: boolean;
}

export interface ErpShiftSwapRequest {
  id: string;
  requesterId: string;
  requesterName: string;
  targetEmployeeId: string;
  targetEmployeeName: string;
  date: string;
  fromShiftCode: string;
  toShiftCode: string;
  reason: string;
  status: 'Pending' | 'Approved' | 'Rejected';
  decidedBy?: string;
  decidedAt?: string;
  createdAt: string;
}

export interface ErpOvertimeEntry {
  id: string;
  employeeId: string;
  employeeName: string;
  date: string;
  hours: number;
  multiplier: number;
  reason: string;
  kind: 'Regular OT' | 'Holiday Duty' | 'Emergency Fiber Cut';
  estimatedPayBdt: number;
  status: 'Pending' | 'Approved' | 'Rejected';
  createdAt: string;
}

export interface ErpGeofencePunchLog {
  id: string;
  employeeId: string;
  employeeName: string;
  branchName: string;
  lat: number;
  lng: number;
  distanceMeters: number;
  allowedRadiusMeters: number;
  withinGeofence: boolean;
  punchType: 'IN' | 'OUT';
  timestampIso: string;
  exceptionFlag: boolean;
  note?: string;
}

export interface ErpAttendanceLockState {
  month: string;
  locked: boolean;
  lockedBy?: string;
  lockedAt?: string;
}

export interface ErpSalaryRevision {
  id: string;
  employeeId: string;
  employeeName: string;
  effectiveDate: string;
  previousBaseBdt: number;
  newBaseBdt: number;
  incrementPct: number;
  reason: string;
  approvedBy: string;
  createdAt: string;
}

export interface ErpEmployeeLoan {
  id: string;
  employeeId: string;
  employeeName: string;
  kind: 'Salary Advance' | 'Festival Loan' | 'Emergency Loan' | 'Arrear Adjustment';
  principalBdt: number;
  monthlyInstallmentBdt: number;
  remainingBalanceBdt: number;
  issuedDate: string;
  status: 'Active' | 'Settled' | 'Pending';
  remarks: string;
}

export interface ErpFnfSettlement {
  id: string;
  employeeId: string;
  employeeName: string;
  employeeCode: string;
  lastWorkingDate: string;
  noticeShortfallDays: number;
  unpaidSalaryBdt: number;
  leaveEncashmentDays: number;
  leaveEncashmentBdt: number;
  gratuityBdt: number;
  pfRefundBdt: number;
  loanRecoveryBdt: number;
  noticeRecoveryBdt: number;
  netSettlementBdt: number;
  status: 'Draft' | 'Approved' | 'Paid';
  createdBy: string;
  createdAt: string;
}

export interface ErpTaxSlabRule {
  id: string;
  upToAnnualBdt: number | null;
  ratePct: number;
  label: string;
}

export interface ErpTaxStatutoryConfig {
  countryProfile: 'Bangladesh' | 'Global Standard' | 'India' | 'UAE (Tax-Free)';
  currencyCode: 'BDT' | 'USD' | 'INR' | 'AED';
  currencySymbol: string;
  annualTaxFreeThresholdBdt: number;
  pfEmployeePct: number;
  pfEmployerPct: number;
  stampFeeBdt: number;
  professionalTaxBdt: number;
  lateDaysPerDeduction: number;
  overtimeMultiplier: number;
  slabs: ErpTaxSlabRule[];
  updatedBy: string;
  updatedAt: string;
}

export interface ErpPayrollHistoryPoint {
  month: string;
  label: string;
  grossBdt: number;
  netDisbursedBdt: number;
  taxDeductedBdt: number;
  pfDeductedBdt: number;
  allowancesBdt: number;
  overtimeBdt: number;
  headcount: number;
  attritionCount: number;
  attendanceRatePct: number;
  leaveDaysCount: number;
}

export interface ErpPolicyAckRecord {
  id: string;
  documentId: string;
  documentCode: string;
  documentTitle: string;
  employeeId: string;
  employeeName: string;
  acknowledgedAt?: string;
  status: 'Acknowledged' | 'Pending';
  dueDate: string;
}

export interface ErpStatutoryDeadline {
  id: string;
  title: string;
  authority: string;
  category: 'Tax / TDS' | 'PF / Gratuity' | 'VAT / Mushak' | 'BTRC / Regulatory' | 'Labor Audit';
  dueDate: string;
  status: 'Completed' | 'Due Soon' | 'Upcoming' | 'Overdue';
  ownerRole: 'Admin' | 'Accountant' | 'Head';
  completedBy?: string;
  completedAt?: string;
}

export interface ErpAuditFieldDiff {
  field: string;
  from: string;
  to: string;
}

export interface ErpImmutableAuditEntry {
  id: string;
  seq: number;
  timestampIso: string;
  actorName: string;
  actorRole: string;
  module: 'HR' | 'Attendance' | 'Roster' | 'Payroll' | 'Compliance' | 'White-Label';
  action: string;
  targetId: string;
  summary: string;
  changes: ErpAuditFieldDiff[];
  ipAddress: string;
  prevHash: string;
  entryHash: string;
}

export interface ErpWhiteLabelConfig {
  appName: string;
  tagline: string;
  logoUrl: string;
  faviconUrl: string;
  supportEmail: string;
  supportPhone: string;
  preloaderEnabled: boolean;
  preloaderText: string;
  preloaderStyle: 'spinner' | 'pulse-bar' | 'minimal-ring';
  timezone: string;
  locale: string;
  dateFormat: 'YYYY-MM-DD' | 'DD-MMM-YYYY' | 'DD/MM/YYYY';
  updatedBy: string;
  updatedAt: string;
}

export interface ErpOpenPosition {
  id: string;
  title: string;
  department: string;
  branchName: string;
  openings: number;
  priority: 'Urgent' | 'Normal';
  postedAt: string;
}

export interface ErpGeofencePunchResult {
  log: ErpGeofencePunchLog;
  withinGeofence: boolean;
  distanceMeters: number;
  allowedRadiusMeters: number;
  message: string;
}

export interface ErpPayrollPreRunReport {
  month: string;
  attendanceLocked: boolean;
  pendingLeavesCount: number;
  pendingShiftSwapsCount: number;
  pendingOvertimeCount: number;
  pendingWebPunchesCount: number;
  missingBankAccountsCount: number;
  readyToRun: boolean;
  blockers: string[];
  warnings: string[];
}

export interface ErpDepartmentBudget {
  department: string;
  monthlyBudgetBdt: number;
  spentBdt: number;
  pendingBdt: number;
}

export interface ErpSupportCustomerRow {
  userId: string;
  fullName: string;
  phone: string;
  address: string;
  packageName: string;
  status: string;
  onuRxDbm: number;
  opticalHealth: OpticalHealth;
  pppoeUsername: string;
  dueAmount: number;
  splitterId: string;
}

export interface StaffErpWorkspacePayload {
  activeTenantName: string;
  activeTenantDomain: string;
  approvalChain: ApprovalChainStepConfig[];
  myApprovalContext?: {
    actorId: string;
    actorName: string;
    employeeCode: string;
    role: string;
    staffTier: string;
    submitterTier: 'employee' | 'system' | 'admin' | 'accounts' | 'head';
    chainLabel: string;
    steps: ApprovalChainStepConfig[];
  };
  enabledModules: Record<TenantCoreModuleKey, boolean>;
  employees: ErpEmployeeProfile[];
  attendance: ErpAttendanceRecord[];
  workLogs: ErpDailyWorkLog[];
  leaves: ErpLeaveRequest[];
  installations: ErpInstallationTask[];
  approvalRequests: ErpApprovalRequest[];
  ledgerEntries: ErpEmployeeLedgerEntry[];
  documents: ErpDocumentItem[];
  departmentBudgets: ErpDepartmentBudget[];
  networkSummary: {
    onlineSubscribers: number;
    totalSubscribers: number;
    activeOlts: number;
    connectedRouters: number;
    openTickets: number;
    losAlerts: number;
  };
  supportCustomers: ErpSupportCustomerRow[];
}

// --- 1-HOUR ZERO-DOWNTIME EXPRESS ISP MIGRATION WIZARD ---
export type MigrationVendorType =
  | 'SoftifyBD / ISP Billing'
  | 'MikroTik UserManager'
  | 'FreeRADIUS / Daloradius'
  | 'Splynx / RadiusManager'
  | 'Custom PHP / Excel Export';

export type MigrationPhaseStatus =
  | 'Draft'
  | 'Bulk Imported'
  | 'Parallel Run Active'
  | 'Cutover Live'
  | 'Rolled Back'
  | 'Legacy Decommissioned';

export type MigrationDiscrepancyField = 'Package' | 'Expiry Date' | 'Status' | 'PPPoE Secret';

export interface MigrationDiscrepancyItem {
  id: string;
  userId: string;
  pppoeUsername: string;
  subscriberName: string;
  popName: string;
  field: MigrationDiscrepancyField;
  legacyValue: string;
  portalValue: string;
  monthlyDiffBdt: number;
  resolved: boolean;
  resolvedAt?: string;
  resolvedBy?: string;
}

export interface MigrationDeltaLogEntry {
  id: string;
  runAt: string;
  triggeredBy: string;
  sourceLabel: string;
  newCustomersAdded: number;
  paymentsUpdated: number;
  paymentsTotalBdt: number;
  packagesUpgraded: number;
  expiryDatesExtended: number;
  duplicatesSkipped: number;
  verifiedRecordsPreserved: number;
  changesSummary: string[];
}

export interface MigrationSnapshotRouter {
  routerName: string;
  vendor: 'MikroTik RouterOS' | 'Juniper Junos';
  mgmtIp: string;
  popName: string;
  activePppoeCount: number;
  aaaUseRadius: boolean;
  interimUpdateSec: number;
}

export interface MigrationNasSnapshot {
  id: string;
  capturedAt: string;
  capturedBy: string;
  ispName: string;
  legacyVendor: MigrationVendorType;
  legacyRadiusIp: string;
  legacyRadiusAuthPort: number;
  legacyRadiusAcctPort: number;
  legacyRadiusSecretMasked: string;
  portalRadiusIp: string;
  portalRadiusAuthPort: number;
  portalRadiusAcctPort: number;
  routers: MigrationSnapshotRouter[];
  routerOsRollbackScript: string;
  junosRollbackScript: string;
  snapshotChecksum: string;
  cutoverWindowHoursRemaining: number;
}

export interface MigrationRollbackEvent {
  id: string;
  triggeredAt: string;
  triggeredBy: string;
  reason: string;
  targetRadiusIp: string;
  routersReverted: number;
  activeSessionsPreserved: number;
  status: 'Rolled Back to Legacy' | 'Resumed Portal Primary';
}

export interface MigrationPreflightItem {
  key: string;
  label: string;
  detail: string;
  verified: boolean;
}

export interface MigrationReconciliationSnapshot {
  legacyActivePppoe: number;
  portalActivePppoe: number;
  legacyDailyCollectionsBdt: number;
  portalDailyCollectionsBdt: number;
  bKashLegacyBdt: number;
  bKashPortalBdt: number;
  nagadLegacyBdt: number;
  nagadPortalBdt: number;
  cashLegacyBdt: number;
  cashPortalBdt: number;
  lastSyncedAt: string;
}

export type MigrationPppoeMatchState =
  | 'Matched'
  | 'Missing in Portal'
  | 'Profile Mismatch'
  | 'IP Mismatch';

export interface MigrationPppoeSessionRecord {
  id: string;
  pppoeUsername: string;
  userId: string;
  subscriberName: string;
  routerName: string;
  popName: string;
  legacyIp: string;
  portalIp: string | null;
  legacyMac: string;
  portalMac: string | null;
  legacyProfile: string;
  portalProfile: string | null;
  legacyUptime: string;
  portalUptime: string | null;
  legacyStatus: 'Online' | 'Offline';
  portalStatus: 'Online' | 'Missing' | 'Profile Mismatch' | 'IP Mismatch';
  matchState: MigrationPppoeMatchState;
  rxMbps: number;
  txMbps: number;
  lastSyncedAt?: string;
}

export type MigrationMfsTxStatus =
  | 'Matched'
  | 'Missing in Portal'
  | 'Amount Mismatch';

export interface MigrationMfsTransactionRecord {
  id: string;
  date: string;
  paidAt: string;
  channel: 'bKash' | 'Nagad';
  trxId: string;
  userId: string;
  subscriberName: string;
  msisdn: string;
  legacyAmountBdt: number;
  portalAmountBdt: number;
  varianceBdt: number;
  status: MigrationMfsTxStatus;
  reconciledAt?: string;
  reconciledBy?: string;
}

export interface ExpressMigrationState {
  ispName: string;
  legacyVendor: MigrationVendorType;
  currentStep: 1 | 2 | 3 | 4;
  status: MigrationPhaseStatus;
  parallelRunEnabled: boolean;
  parallelRunWindowDays: number;
  parallelRunStartedAt?: string;
  cutoverLiveAt?: string;
  decommissionedAt?: string;
  decommissionedBy?: string;
  bulkImportStats: {
    initialImportedAt?: string;
    totalImportedSubscribers: number;
    totalPackagesMapped: number;
    totalOltsLinked: number;
    sourceFormat: string;
  };
  reconciliation: MigrationReconciliationSnapshot;
  pppoeSessions?: MigrationPppoeSessionRecord[];
  mfsTransactions?: MigrationMfsTransactionRecord[];
  discrepancies: MigrationDiscrepancyItem[];
  deltaLogs: MigrationDeltaLogEntry[];
  preCutoverSnapshot: MigrationNasSnapshot;
  rollbackHistory: MigrationRollbackEvent[];
  preflightChecklist: MigrationPreflightItem[];
  updatedAt: string;
}

// --- CORE BNG / NAS & MANUAL ZONE-WISE POP / MAC / CORPORATE MAPPING ---
export type CoreBngVendor = 'MikroTik CCR' | 'Juniper MX' | 'Huawei NE/ME' | 'Cisco ASR/IOS-XR';
export type BngDeploymentTopology = 'Central Core BNG' | 'POP Edge NAS' | 'Hybrid Core + Access';
export type BngZoneCategory = 'Own POP' | 'MAC Reseller' | 'Corporate Client';

export interface BngMappedZone {
  id: string;
  zoneName: string;
  category: BngZoneCategory;
  pppoeServiceName: string;
  vlanId: number;
  ipPoolCidr: string;
  billingOwnerLabel: string;
  autoBillingEnabled: boolean;
  activeSessions: number;
  liveThroughputMbps: number;
  monthlyRevenueBdt: number;
  status: 'Active' | 'Paused';
  createdAt: string;
}

export interface CoreBngRouterNode {
  id: string;
  name: string;
  vendor: CoreBngVendor;
  model: string;
  deploymentTopology: BngDeploymentTopology;
  mgmtIp: string;
  nasIdentifier: string;
  radiusServerIp: string;
  radiusAuthPort: number;
  radiusAcctPort: number;
  coaPort: number;
  radiusSecretMasked: string;
  wireguardEnabled: boolean;
  wireguardTunnelIp: string;
  wireguardEndpoint: string;
  wireguardListenPort: number;
  uplinkInterface: string;
  status: 'Online' | 'Degraded' | 'Provisioning';
  cpuPct: number;
  zones: BngMappedZone[];
  updatedAt: string;
}

// --- PHASE 3: SSLCOMMERZ, OTT ADD-ONS, HOTSPOT VOUCHERS & WHATSAPP QR BRIDGE ---
export interface SslCommerzConfig {
  enabled: boolean;
  storeId: string;
  sandboxMode: boolean;
  currency: 'BDT';
  ipnCallbackPath: string;
  ipnBaseUrl?: string;
  autoReactivateOnIpn: boolean;
  updatedAt: string;
}

export interface SslCommerzSession {
  id: string;
  tranId: string;
  userId: string;
  subscriberName: string;
  phone: string;
  amountBdt: number;
  channel: 'Visa / Mastercard' | 'bKash Checkout' | 'Nagad Checkout' | 'DBBL NexusPay' | 'Pending';
  status: 'Initiated' | 'Validated' | 'Failed';
  checkoutUrl: string;
  bankTranId?: string;
  createdAt: string;
  validatedAt?: string;
}

export type OttProviderKey = 'Chorki' | 'Bongo' | 'Toffee' | 'Bioscope+';

export interface OttAddonPlan {
  id: string;
  provider: OttProviderKey;
  planName: string;
  retailPriceBdt: number;
  wholesaleCostBdt: number;
  validityDays: number;
  autoIssueOnRenewal: boolean;
  activeSubscribersCount: number;
  updatedAt: string;
}

export interface OttVoucherRecord {
  id: string;
  provider: OttProviderKey;
  planName: string;
  voucherCode: string;
  userId: string;
  subscriberName: string;
  phone: string;
  priceBdt: number;
  trigger: 'Auto-Renewal' | 'Manual Issue';
  status: 'Issued' | 'Redeemed' | 'Expired';
  issuedAt: string;
  expiresAt: string;
}

export interface HotspotVoucherItem {
  id: string;
  batchId: string;
  code: string;
  password: string;
  profileName: string;
  speedLimit: string;
  validityLabel: string;
  dataQuotaLabel: string;
  priceBdt: number;
  routerTarget: string;
  status: 'Unused' | 'Active' | 'Expired';
  createdBy: string;
  createdAt: string;
  activatedAt?: string;
}

export interface WhatsappQrSession {
  status: 'Disconnected' | 'Pairing QR Ready' | 'Connected';
  deviceLabel: string;
  linkedPhone: string;
  engineMode: 'Linked Device QR (Baileys)' | 'Meta Cloud API';
  qrSeedToken: string;
  messagesSentToday: number;
  lastHeartbeatAt: string;
}

export interface WhatsappTemplateItem {
  id: string;
  name: string;
  category: 'Billing' | 'Outage' | 'OTT Voucher' | 'Onboarding';
  language: 'bn' | 'en';
  body: string;
  approved: boolean;
}

export interface WhatsappDispatchLog {
  id: string;
  templateName: string;
  recipientPhone: string;
  recipientName: string;
  renderedPreview: string;
  status: 'Delivered' | 'Queued';
  sentBy: string;
  createdAt: string;
}

export interface Phase3RevenueHubState {
  sslCommerz: SslCommerzConfig;
  sslSessions: SslCommerzSession[];
  ottPlans: OttAddonPlan[];
  ottVouchers: OttVoucherRecord[];
  hotspotVouchers: HotspotVoucherItem[];
  whatsappSession: WhatsappQrSession;
  whatsappTemplates: WhatsappTemplateItem[];
  whatsappLogs: WhatsappDispatchLog[];
  updatedAt: string;
}

// --- PHASE 4: ABX BIOMETRIC (ZKTECO / HIKVISION ADMS) & LIVE EMPLOYEE GPS MAP ---
export type BiometricTerminalVendor = 'ZKTeco' | 'Hikvision ISAPI' | 'eSSL' | 'Suprema';

export interface BiometricTerminalDevice {
  id: string;
  serialNo: string;
  name: string;
  vendor: BiometricTerminalVendor;
  model: string;
  popLocation: string;
  ipAddress: string;
  admsPushPath: string;
  enrolledCount: number;
  status: 'Online' | 'Offline';
  lastHeartbeatAt: string;
  lastPunchAt?: string;
}

export interface BiometricPunchLog {
  id: string;
  terminalId: string;
  terminalName: string;
  vendor: BiometricTerminalVendor;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  verifyMode: 'Fingerprint' | 'Face ID' | 'RFID Card' | 'Mobile WebAuthn';
  punchType: 'Check-In' | 'Check-Out' | 'Field Site';
  punchedAt: string;
  syncedToAttendance: boolean;
}

export interface EmployeeGpsLocation {
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  designation: string;
  department: string;
  phone: string;
  lat: number;
  lng: number;
  speedKmh: number;
  batteryPct: number;
  accuracyMeters: number;
  currentTask: string;
  nearestPop: string;
  geofenceStatus: 'Inside POP Geofence' | 'On Field Route' | 'Client Premises';
  lastPingAt: string;
  trail: Array<{ lat: number; lng: number; at: string }>;
}

export interface Phase4AbxTelemetryState {
  terminals: BiometricTerminalDevice[];
  punchLogs: BiometricPunchLog[];
  employeeLocations: EmployeeGpsLocation[];
  updatedAt: string;
}

export interface PortalSecretFieldStatus {
  configured: boolean;
  source: 'Portal' | 'Env' | 'Not Set';
  maskedPreview: string;
  runtimeMode?: 'Live' | 'Sandbox Fallback';
}

export interface PortalSecretsStatusSnapshot {
  sslCommerzStoreId: PortalSecretFieldStatus;
  sslCommerzStorePassword: PortalSecretFieldStatus;
  sslCommerzSandboxMode: boolean;
  sslCommerzIpnBaseUrl: string;
  admsWebhookSecret: PortalSecretFieldStatus;
  admsServerDomain: string;
  oltCredEncryptionKey: PortalSecretFieldStatus;
  defaultBngRadiusSecret: PortalSecretFieldStatus;
  resendApiKey: PortalSecretFieldStatus;
  demoFromEmail: string;
  telegramBotToken: PortalSecretFieldStatus;
  telegramChatId: string;
  whatsappBridgeUrl: string;
  whatsappBridgeStatus: PortalSecretFieldStatus;
  bkashAppKey: PortalSecretFieldStatus;
  bkashAppSecret: PortalSecretFieldStatus;
  nagadMerchantId: string;
  smsGatewayApiKey: PortalSecretFieldStatus;
  smsGatewaySenderId: string;
  whatsappCloudToken: PortalSecretFieldStatus;
  runtimeSummary: {
    configuredCount: number;
    sandboxFallbackCount: number;
    totalTrackedKeys: number;
  };
  updatedAt?: string;
  updatedBy?: string;
}

export interface VaultConnectionTestResult {
  group: 'payment' | 'security' | 'messaging';
  overallMode: 'Live Configured' | 'Partial Sandbox' | 'Sandbox / Demo Mode';
  testedAt: string;
  checks: Array<{
    key: string;
    label: string;
    status: 'Live Ready' | 'Sandbox Fallback' | 'Warning';
    source: 'Portal' | 'Env' | 'Fallback';
    detail: string;
  }>;
}

// --- SPECIALIZED ISP & AUTOMATION SUITE TYPES ---
export interface CctvCameraDevice {
  id: string;
  popId?: string;
  name: string;
  location: string;
  protocol: 'RTSP' | 'HLS';
  streamUrl: string;
  resolution: '4K UHD' | '1080p HD' | '720p';
  fps: number;
  bitrateKbps: number;
  status: 'Live' | 'Recording' | 'Offline';
  ptzCapable: boolean;
  panDeg: number;
  tiltDeg: number;
  zoomLevel: number;
  audioEnabled: boolean;
  autoRecordMotion: boolean;
  lastMotionAt: string;
}

export interface CctvCloudClip {
  id: string;
  cameraId: string;
  cameraName: string;
  location: string;
  trigger: 'Motion Detected' | 'Scheduled Backup' | 'Manual Capture' | 'POP Door Open';
  recordedAt: string;
  durationSec: number;
  sizeMb: number;
  resolution: string;
  retentionDays: number;
}

export interface OfficeCctvArchiveState {
  storageQuotaGb: number;
  cameras: CctvCameraDevice[];
  clips: CctvCloudClip[];
  updatedAt: string;
}

export type BengaliNeuralVoice =
  | 'bn-BD-NabanitaNeural'
  | 'bn-BD-PradeepNeural'
  | 'bn-IN-TanishaaNeural'
  | 'bn-BD-AyeshaHD';

export interface WhatsappNocGroup {
  id: string;
  name: string;
  groupJid: string;
  zoneScope: string;
  memberCount: number;
  active: boolean;
}

export interface WhatsappTicketDispatchEntry {
  id: string;
  ticketId: string;
  groupId: string;
  groupName: string;
  zoneOlt: string;
  pppoeId: string;
  mobile: string;
  opticalDbm?: number;
  callerTranscriptBn?: string;
  formattedMessage: string;
  source: 'Bengali AI Voice Call' | 'Call Center Desk';
  status: 'Dispatched' | 'Delivered';
  dispatchedAt: string;
  dispatchedBy: string;
}

export interface SipAiCallCenterPublicState {
  enabled: boolean;
  sipServer: string;
  sipPort: number;
  transport: 'UDP' | 'TCP' | 'TLS';
  usernameHotline: string;
  hasSipPassword: boolean;
  sipPasswordMasked: string;
  bengaliVoice: BengaliNeuralVoice;
  greetingPromptBn: string;
  autoCreateTicketOnLineDown: boolean;
  autoDispatchWhatsapp: boolean;
  selectedWhatsappGroupId: string;
  whatsappGroups: WhatsappNocGroup[];
  dispatchLogs: WhatsappTicketDispatchEntry[];
  updatedAt: string;
}

export interface RechargeReversalAuditEntry {
  id: string;
  originalTxId: string;
  originalTrxId: string;
  userId: string;
  subscriberName: string;
  amountBdt: number;
  gateway: string;
  reason: string;
  reversedBy: string;
  reversedByRole: string;
  previousDueBdt: number;
  restoredDueBdt: number;
  reversedAt: string;
}

export interface StaffGpsOffAlert {
  id: string;
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  department: string;
  phone: string;
  lastKnownPop: string;
  lastLat: number;
  lastLng: number;
  disabledAt: string;
  acknowledged: boolean;
  acknowledgedBy?: string;
  acknowledgedAt?: string;
  reason?: string;
}

export interface StaffPinGpsPolicyPublicState {
  pinLockEnabled: boolean;
  pinHintMasked: string;
  activeShiftPinCode?: string;
  activeShiftPinExpiresAt?: string;
  gpsEnforcementDuringDuty: boolean;
  gpsOffAlerts: StaffGpsOffAlert[];
  updatedAt: string;
  updatedBy?: string;
}

// --- MULTI-BRAND OLT EMS & FIELD DIAGNOSTICS TYPES ---
export type OnuDisconnectReason =
  | 'Online'
  | 'Dying Gasp / Power Off'
  | 'LOS / Fiber Cut'
  | 'LOSi'
  | 'Admin Disabled';

export interface OltVendorPreset {
  vendor: OltVendorBrand;
  category: 'Carrier GPON/EPON' | 'XPON / EPON OLT' | 'Access Switch/Router';
  defaultPonType: 'GPON' | 'EPON' | 'XPON' | 'Switch/Router';
  sampleModels: string[];
  defaultProtocol: 'SSH' | 'Telnet' | 'HTTPS Web' | 'RouterOS API';
  defaultPort: number;
  defaultPonPorts: number;
  cliPromptHint: string;
  descPushCommandTemplate: string;
  snmpMibProfile: string;
}

export interface OnuBlacklistEntry {
  id: string;
  onuMac: string;
  oltId: string;
  oltName: string;
  ponPort: string;
  reason: string;
  blockedBy: string;
  blockedAt: string;
  subscriberRef?: string;
}

export interface OltAutoSyncLogEntry {
  id: string;
  oltId: string;
  oltName: string;
  matchedCount: number;
  pushedCount: number;
  formatPattern: string;
  triggeredBy: string;
  executedAt: string;
  sampleCommands: string[];
}

export interface OnuRadarLanPort {
  portName: string;
  status: 'Up' | 'Down';
  speedDuplex: '1000M Full' | '100M Full' | '10M Half' | 'No Link';
  vlanId: number;
  rxFrames: number;
  txFrames: number;
  crcErrors: number;
}

export interface OnuRadarMacEntry {
  mac: string;
  vendorOui: string;
  lanPort: string;
  vlanId: number;
  ipHint: string;
  macType: 'Dynamic' | 'Static';
  lastSeenSec: number;
}

export interface OnuRadarPayload {
  subscriberId: string;
  userId: string;
  fullName: string;
  pppoeUsername: string;
  onuMac: string;
  onuModel: string;
  onuDescription: string;
  oltId: string;
  oltName: string;
  oltVendor: OltVendorBrand;
  ponPort: string;
  splitterCode: string;
  rxDbm: number;
  txDbm: number;
  oltTxDbm: number;
  fiberDistanceMeters: number;
  onuTempC: number;
  onuVoltageV: number;
  uptime: string;
  disconnectReason: OnuDisconnectReason;
  healthScore: number;
  healthVerdict: 'Excellent' | 'Good' | 'Degraded' | 'Critical';
  lanPorts: OnuRadarLanPort[];
  macTable: OnuRadarMacEntry[];
  polledAt: string;
}

export type BuiltinIigRoleKey =
  | 'iig_ceo'
  | 'iig_vp_carrier'
  | 'iig_noc_head'
  | 'iig_noc_engineer'
  | 'iig_wholesale_sales'
  | 'iig_finance_swift'
  | 'iig_regulatory'
  | 'iig_partner_client';

export type IigRoleKey = BuiltinIigRoleKey | (string & {});

export type IigPermissionKey =
  | 'view_global_map'
  | 'manage_subsea_faults'
  | 'manage_bgp_peering'
  | 'view_wholesale_circuits'
  | 'provision_wholesale_circuits'
  | 'view_swift_billing'
  | 'approve_swift_settlements'
  | 'issue_rfo_reports'
  | 'view_regulatory_audit'
  | 'manage_iig_roles';

export type IigCurrency = 'USD' | 'SGD' | 'EUR' | 'AED' | 'BDT';

export interface IigRoleDefinition {
  key: IigRoleKey;
  title: string;
  department: string;
  clearanceLevel: 'L4 Executive' | 'L3 Management' | 'L2 Operations' | 'L1 Partner';
  summary: string;
  defaultPermissions: IigPermissionKey[];
  isCustom?: boolean;
  lockedByMasterOwner?: boolean;
  updatedAt: string;
}

export interface IigStaffPublicView {
  id: string;
  employeeCode: string;
  fullName: string;
  email: string;
  designation: string;
  department: string;
  popRegion: string;
  roleKey: IigRoleKey;
  status: 'Active' | 'Suspended';
  mfaRequired: boolean;
  customPermissions: IigPermissionKey[];
  deniedPermissions: IigPermissionKey[];
  effectivePermissions: IigPermissionKey[];
  lastLoginAt?: string;
  createdAt: string;
}

export interface IigWholesaleCircuit {
  id: string;
  circuitCode: string;
  customerName: string;
  country: string;
  corridor: string;
  serviceType: 'IP Transit' | 'IPLC / IEPL' | 'Subsea Wavelength' | 'Cross-Border ITC';
  capacityGbps: 10 | 40 | 100 | 400;
  protectionMode: 'Protected 1+1' | 'Diversity Trio (Wet+Dry)' | 'Unprotected Wet';
  contractType: '15-Yr IRU' | '3-Yr Lease' | 'Annual Commit';
  monthlyUsd: number;
  annualOmUsd: number;
  rttMs: number;
  packetLossPct: number;
  status: 'Active' | 'Standby' | 'Provisioning';
  provisionedBy: string;
  createdAt: string;
}

export interface IigBgpSession {
  id: string;
  peerName: string;
  asn: string;
  popLocation: string;
  pathType: 'Subsea SMW-5' | 'Subsea SMW-6' | 'Terrestrial ITC' | 'IXP Peering';
  capacityGbps: number;
  utilizationGbps: number;
  rttMs: number;
  rpkiStatus: 'Valid' | 'Strict ROA';
  state: 'Established' | 'Drain / Backup' | 'Failover Active';
  lastChangedBy: string;
  updatedAt: string;
}

export interface IigSubseaSystem {
  id: string;
  name: string;
  clsPair: string;
  ownedMiu: number;
  litGbps: number;
  capacityTbps: number;
  pfeKv: number;
  osnrDb: number;
  status: 'Operational' | 'Shunt Fault' | 'Protection Rerouted';
  faultKm?: number;
  repairShip?: string;
  etaHours?: number;
  updatedAt: string;
}

export interface IigSwiftSettlement {
  id: string;
  invoiceNo: string;
  counterparty: string;
  country: string;
  direction: 'Receivable' | 'Payable';
  amount: number;
  currency: IigCurrency;
  usdEquivalent: number;
  swiftRef: string;
  status: 'Pending SWIFT' | 'Settled' | 'Bilateral Netted';
  dueDate: string;
  settledBy?: string;
  settledAt?: string;
  createdAt: string;
}

export interface IigRfoReport {
  id: string;
  rfoCode: string;
  title: string;
  affectedSystem: string;
  outageMinutes: number;
  protectionSwitchMs: number;
  rootCause: string;
  remediation: string;
  slaCreditPct: number;
  issuedBy: string;
  createdAt: string;
}

export interface IigRegulatoryRecord {
  id: string;
  authority: 'BTRC IIG' | 'NTTN / CLS Customs' | 'APNIC / RPKI' | 'Cross-Border ITC';
  referenceNo: string;
  title: string;
  status: 'Compliant' | 'Pending Filing' | 'Verified';
  quotaUtilizedPct: number;
  auditor: string;
  updatedAt: string;
}

export interface IigAuditLogEntry {
  id: string;
  actorCode: string;
  actorName: string;
  roleKey: string;
  action: string;
  target: string;
  details: string;
  createdAt: string;
}

export interface IigCompanyProfile {
  brandName: string;
  legalEntity: string;
  asn: string;
  btrcIigLicenseNo: string;
  swiftBic: string;
  headquarters: string;
  primaryDomain: string;
  nocHotline: string;
}

export interface IigPermissionCatalogItem {
  key: IigPermissionKey;
  label: string;
  category: 'NOC & Subsea' | 'Wholesale & Billing' | 'Governance & RBAC';
  description: string;
}

export type PublicLocale = 'en' | 'bn';

export type IigProtectionOption = 'Unprotected Wet' | 'Protected 1+1' | 'Diversity Trio';
export type IigBurstPolicy = 'Flat CIR' | '+50% 95th Burst';
export type IigContractTermMonths = 12 | 24 | 36;

export interface IigRtbhRule {
  id: string;
  ruleCode: string;
  prefix: string;
  mode: 'RTBH Blackhole (65535:666)' | 'FlowSpec Scrubbing (138901:999)';
  community: string;
  reason: string;
  customerName: string;
  status: 'Active' | 'Withdrawn';
  announcedBy: string;
  createdAt: string;
  withdrawnBy?: string;
  withdrawnAt?: string;
}

export interface IigPortalWorkspaceData {
  companyProfile: IigCompanyProfile;
  currentStaff: IigStaffPublicView;
  roles: IigRoleDefinition[];
  permissionsCatalog: IigPermissionCatalogItem[];
  staff: IigStaffPublicView[];
  circuits: IigWholesaleCircuit[];
  bgpSessions: IigBgpSession[];
  subseaSystems: IigSubseaSystem[];
  settlements: IigSwiftSettlement[];
  rfoReports: IigRfoReport[];
  regulatoryRecords: IigRegulatoryRecord[];
  auditLogs: IigAuditLogEntry[];
  rtbhRules?: IigRtbhRule[];
}

export type IigServiceIconKey = 'network' | 'globe' | 'zap' | 'shield';
export type IigServiceAccentColor = 'amber' | 'cyan' | 'emerald';
export type IigPopRouteCategory = 'Submarine' | 'ITC Backup';
export type IigQuoteStatus =
  | 'New'
  | 'In Review'
  | 'LOA Issued'
  | 'Quoted'
  | 'Provisioned'
  | 'Archived';
export type IigQuoteServiceType = 'IP Transit' | 'IPLC' | 'Peering' | 'Anti-DDoS';

export interface IigServicePackageItem {
  id: string;
  title: string;
  subtitle: string;
  iconKey: IigServiceIconKey;
  accentColor: IigServiceAccentColor;
  specs: string[];
  tierLabel: string;
  slaCommitment: string;
  sortOrder: number;
  isActive: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface IigPopLatencyItem {
  id: string;
  popName: string;
  facility: string;
  routeType: string;
  routeCategory: IigPopRouteCategory;
  backupPath: string;
  avgLatencyMs: number;
  avgLatency: string;
  jitter: string;
  slaTarget: string;
  sortOrder: number;
  isActive: boolean;
  updatedAt: string;
  updatedBy: string;
}

export interface IigB2bQuoteInquiry {
  id: string;
  referenceId: string;
  companyName: string;
  contactName: string;
  businessEmail: string;
  phoneNumber: string;
  asnNumber?: string;
  serviceType: IigQuoteServiceType;
  requiredCapacityGbps: number;
  preferredPop: string;
  estimatedMonthlyUsd?: number;
  protectionMode?: IigProtectionOption;
  contractTermMonths?: IigContractTermMonths;
  burstPolicy?: IigBurstPolicy;
  emailDispatchStatus?: string;
  status: IigQuoteStatus;
  adminNotes: string;
  reviewedBy?: string;
  submittedAt: string;
  updatedAt: string;
}

export interface IigQuickStatConfig {
  label: string;
  value: string;
  detail: string;
}

export interface IigSectionConfig {
  id: string;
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
  quickStats: IigQuickStatConfig[];
  updatedAt: string;
  updatedBy: string;
}

export type IigLookingGlassQueryType = 'bgp' | 'ping' | 'traceroute';

export interface IigLookingGlassResult {
  routerPopId: string;
  routerLabel: string;
  routerAsn: string;
  queryType: IigLookingGlassQueryType;
  target: string;
  resolvedIp: string;
  rpkiState: 'VALID' | 'UNKNOWN' | 'N/A';
  avgRttMs: number;
  asPath: string[];
  communities: string[];
  outputLines: string[];
  executedAt: string;
  source?: 'live-proxy' | 'telemetry-engine';
}

export interface IigCmsConnectorConfig {
  lookingGlassMode: 'simulated' | 'frr-http-proxy';
  lookingGlassProxyUrl: string;
  peeringDbLiveEnabled: boolean;
  autoEmailEnabled: boolean;
  nocNotifyEmail: string;
  updatedAt: string;
  updatedBy: string;
}

export interface IigMaintenanceRfoEvent {
  id: string;
  eventCode: string;
  kind: 'Planned Maintenance' | 'Incident RFO';
  title: string;
  affectedPath: string;
  windowStart: string;
  windowEnd: string;
  impactSummary: string;
  rootCause?: string;
  status: 'Scheduled' | 'In Progress' | 'Completed' | 'Resolved';
  updatedAt: string;
  updatedBy: string;
}

export interface IigPeeringDbResult {
  asn: string;
  name: string;
  aka?: string;
  infoType?: string;
  policyGeneral?: string;
  infoPrefixes4?: number;
  infoPrefixes6?: number;
  irrAsSet?: string;
  ixCount?: number;
  facCount?: number;
  website?: string;
  lookingGlassUrl?: string;
  source: 'live-peeringdb' | 'carrier-cache';
  fetchedAt: string;
}

export interface IigCmsAdminWorkspace {
  sectionConfig: IigSectionConfig;
  services: IigServicePackageItem[];
  pops: IigPopLatencyItem[];
  quotes: IigB2bQuoteInquiry[];
  connectors?: IigCmsConnectorConfig;
  maintenanceEvents?: IigMaintenanceRfoEvent[];
  updatedAt: string;
}

export type IigPortalAccessStatus = 'Disabled' | 'Demo' | 'Active' | 'Suspended';
export type IigBridgeDirection = 'Head -> IIG Package' | 'IIG -> Head Portal';
export type IigBridgeRequestType = 'Full Package' | 'Demo Trial';
export type IigBridgeRequestStatus =
  | 'Pending Approval'
  | 'Demo Active'
  | 'Approved & Active'
  | 'Rejected'
  | 'Expired';

export interface IigHeadBridgePolicy {
  allowIigToHeadAccess: boolean;
  allowHeadToRequestIig: boolean;
  allowHeadInstantDemo: boolean;
  defaultDemoDays: number;
  iigMonthlyPackageBdt: number;
  updatedAt: string;
  updatedBy: string;
}

export interface IigTenantAccessGrant {
  tenantId: string;
  tenantName: string;
  iigPackageStatus: IigPortalAccessStatus;
  headAccessFromIig: IigPortalAccessStatus;
  demoStartedAt?: string;
  demoExpiresAt?: string;
  headDemoExpiresAt?: string;
  packageTier: string;
  monthlyFeeBdt: number;
  updatedBy: string;
  updatedAt: string;
}

export interface IigPackageAccessRequest {
  id: string;
  requestNo: string;
  direction: IigBridgeDirection;
  requestType: IigBridgeRequestType;
  tenantId: string;
  companyName: string;
  requesterName: string;
  requesterRole: string;
  contactEmail?: string;
  contactPhone?: string;
  packageName: string;
  billingCycle: 'Monthly' | 'Annual (15% Off)' | 'Demo Trial';
  estimatedMonthlyBdt: number;
  requestedDemoDays: number;
  demoExpiresAt?: string;
  linkedSaasOrderNo?: string;
  status: IigBridgeRequestStatus;
  notes?: string;
  masterOwnerNotes?: string;
  decidedBy?: string;
  decidedAt?: string;
  createdAt: string;
  updatedAt: string;
}

// --- POP NETWORK FIBER MAP (BACKBONE/SUMMIT -> TJ -> SPLITTER -> CLIENT) & DAILY MOVEMENT TRACK ---
export type PopFiberNodeKind =
  | 'backbone_summit'
  | 'pop_core'
  | 'tj_box'
  | 'splitter'
  | 'client_drop';

export type PopFiberRouteKind =
  | 'backbone_summit'
  | 'distribution'
  | 'tj_to_splitter'
  | 'client_drop';

export interface PopFiberNode {
  id: string;
  popId: string;
  kind: PopFiberNodeKind;
  label: string;
  code: string;
  lat: number;
  lng: number;
  capacity?: string;
  coreColor?: string;
  notes?: string;
  updatedBy: string;
  updatedAt: string;
}

export interface PopFiberRoute {
  id: string;
  popId: string;
  kind: PopFiberRouteKind;
  label: string;
  coreCount: '2C Drop' | '4C' | '12C' | '24C' | '48C' | '96C';
  lengthMeters: number;
  points: Array<{ lat: number; lng: number }>;
  notes?: string;
  updatedBy: string;
  updatedAt: string;
}

export interface PopDailyTrackPoint {
  id: string;
  popId: string;
  date: string;
  staffId: string;
  staffName: string;
  staffRole: string;
  lat: number;
  lng: number;
  stopLabel: string;
  recordedAt: string;
}

export interface PopFiberMapPayload {
  pop: {
    id: string;
    name: string;
    code: string;
    zone: string;
    lat: number;
    lng: number;
  };
  date: string;
  availableDates: string[];
  nodes: PopFiberNode[];
  routes: PopFiberRoute[];
  dailyTracks: PopDailyTrackPoint[];
  lastFiberUpdatedAt: string | null;
  lastFiberUpdatedBy: string | null;
  kpis: {
    backboneCount: number;
    tjBoxCount: number;
    splitterCount: number;
    clientDropCount: number;
    totalFiberMeters: number;
    dailyStopsCount: number;
    dailyDistanceMeters: number;
  };
}





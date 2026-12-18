import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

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

export interface ClientSelfServiceRequest {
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

export type PortalAuditCategory =
  | 'Billing'
  | 'Subscriber'
  | 'Inventory'
  | 'Reseller'
  | 'Marketing'
  | 'Governance';

export interface PortalAuditLogRecord {
  id: string;
  actorName: string;
  actorRole: string;
  category: PortalAuditCategory;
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

export type SaasOrderStatus = 'Pending Verification' | 'Payment Verified' | 'Provisioned' | 'Cancelled';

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

export interface PortalOpsStoreState {
  graceUnlocks: GraceUnlockRecord[];
  jobProofs: FieldJobProofRecord[];
  clientRequests: ClientSelfServiceRequest[];
  clientWifiPrefs: Record<string, ClientWifiPrefRecord>;
  resellerPolicies: Record<string, ResellerCreditPolicyRecord>;
  winbackLogs: ChurnWinbackLogRecord[];
  auditLogs: PortalAuditLogRecord[];
  billingRules: BillingAutomationRulesRecord;
  promoCoupons: MarketingPromoCouponRecord[];
  receiptBranding: ThermalReceiptBrandingRecord;
  cashCollections: CashCollectionRecord[];
  cashSettlements: CashSettlementRecord[];
  routerStates: Record<string, Tr069RouterStateRecord>;
  expenses: IspExpenseRecord[];
  csatRatings: CsatRatingRecord[];
  smsTemplates: SmsTemplateRecord[];
  broadcastLogs: MassBroadcastLogRecord[];
  referrals: SubscriberReferralRecord[];
  cpeAssets: CpeHardwareAssetRecord[];
  backupCheckpoints: BackupCheckpointRecord[];
  saasOrders: SaasLicenseOrderRecord[];
  submarineAddonPackage: SubmarineAddonPackageRecord;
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

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'portal_ops_store.json');

function nowIso(): string {
  return new Date().toISOString();
}

export function buildDefaultBillingRules(): BillingAutomationRulesRecord {
  return {
    enabled: true,
    remind3DaysBefore: true,
    remind1DayBefore: true,
    remindOnDueDay: true,
    autoDisconnectEnabled: true,
    autoDisconnectTime: '02:00',
    skipFridays: true,
    skipPublicHolidays: true,
    holidayDates: ['2026-12-16', '2026-12-25', '2027-02-21', '2027-03-26'],
    dailyDigestEnabled: true,
    dailyDigestChannel: 'WhatsApp',
    dailyDigestRecipient: '01711-000111 (Head Ops)',
    updatedBy: 'Head Ops',
    updatedAt: nowIso(),
  };
}

export function buildDefaultReceiptBranding(): ThermalReceiptBrandingRecord {
  return {
    headerTitle: 'Alo Communications Limited',
    subtitle: 'BTRC Licensed Nationwide ISP · FTTx Broadband',
    hotline: '16715 / 09612-167150',
    addressLine: 'House 18, Road 10, Mirpur-10, Dhaka-1216',
    footerNote: 'Thank you for choosing Alo Fiber. Pay via bKash/Nagad for instant auto-reconnect.',
    showQrCode: true,
    paperWidthMm: 80,
    updatedBy: 'Head Ops',
    updatedAt: nowIso(),
  };
}

export function buildDefaultSubmarineAddonPackage(): SubmarineAddonPackageRecord {
  return {
    enabled: false,
    requestStatus: 'Not Requested',
    packageName: 'Submarine Cable & Multinational Carrier Suite (Extra Add-On)',
    priceBdt: 35000,
    priceUsd: 320,
    preferredCurrency: 'USD',
    selectedCapabilities: [
      'Global Subsea CLS GIS Map & Repeater Faults',
      'Consortium Share, MIU & 15-25yr IRU Ledger',
      'Wet-to-Dry BGP Protection & RFO SLA Engine',
      'Multi-Currency (USD/SGD/EUR/AED/BDT) SWIFT Billing',
      'White-Label MNC Buyer Self-Portal',
    ],
    updatedAt: nowIso(),
  };
}

export function buildDefaultTr069State(userId: string): Tr069RouterStateRecord {
  let hash = 0;
  for (let i = 0; i < userId.length; i += 1) {
    hash = (hash * 31 + userId.charCodeAt(i)) % 997;
  }
  const oct3 = 10 + (hash % 200);
  const oct4 = 20 + ((hash * 7) % 210);
  const models = [
    'TP-Link Archer C6 (v4)',
    'VSOL HG323DAC Dual-Band ONT',
    'Huawei EG8145V5 GPON ONT',
    'MikroTik hAP ac2',
  ];
  const hexByte = (n: number) => ((n & 0xff) >>> 0).toString(16).padStart(2, '0').toUpperCase();
  const baseMac = `${hexByte(0x28 + (hash % 40))}:${hexByte(0x6c + (hash % 30))}:${hexByte(hash % 255)}`;

  return {
    userId,
    model: models[hash % models.length],
    firmware: `v${2 + (hash % 3)}.${4 + (hash % 5)}.${10 + (hash % 80)}-TR069`,
    wanIp: `103.148.${oct3}.${oct4}`,
    uptimeHours: 28 + (hash % 420),
    wifiChannel24: [1, 6, 11][hash % 3],
    wifiChannel5: [36, 44, 149, 157][hash % 4],
    cpuPct: 14 + (hash % 34),
    memoryPct: 38 + (hash % 32),
    devices: [
      {
        mac: `${baseMac}:A1:10:04`,
        hostname: 'Samsung-Galaxy-S24',
        ip: '192.168.1.102',
        band: '5 GHz',
        rssiDbm: -51,
        rxMbps: 240,
        blocked: false,
      },
      {
        mac: `${baseMac}:B4:22:19`,
        hostname: 'LivingRoom-4K-SmartTV',
        ip: '192.168.1.105',
        band: '5 GHz',
        rssiDbm: -58,
        rxMbps: 173,
        blocked: false,
      },
      {
        mac: `${baseMac}:C9:44:7F`,
        hostname: 'Work-Laptop-ThinkPad',
        ip: '192.168.1.109',
        band: 'LAN',
        rssiDbm: -35,
        rxMbps: 1000,
        blocked: false,
      },
      {
        mac: `${baseMac}:D2:81:3E`,
        hostname: 'Redmi-Note-13',
        ip: '192.168.1.114',
        band: '2.4 GHz',
        rssiDbm: -67,
        rxMbps: 72,
        blocked: false,
      },
    ],
  };
}

function buildInitialStore(): PortalOpsStoreState {
  const now = new Date();
  const h2 = new Date(now.getTime() - 2 * 3600 * 1000).toISOString();
  const h3 = new Date(now.getTime() - 3 * 3600 * 1000).toISOString();
  const h6 = new Date(now.getTime() - 6 * 3600 * 1000).toISOString();
  const in20h = new Date(now.getTime() + 20 * 3600 * 1000).toISOString();
  const nextMonth = new Date(now.getTime() + 30 * 86400 * 1000).toISOString().slice(0, 10);

  return {
    graceUnlocks: [
      {
        id: 'grc-seed-01',
        subscriberId: 'sub-2',
        userId: 'FC-1002',
        subscriberName: 'Nasreen Akter',
        phone: '01711223345',
        durationHours: 24,
        reason: 'Customer promised bKash payment by tonight 10 PM.',
        grantedBy: 'Call Center Desk',
        grantedAt: h3,
        expiresAt: in20h,
        status: 'Active',
      },
    ],
    jobProofs: [
      {
        id: 'fjp-seed-01',
        userId: 'FC-1001',
        subscriberName: 'Mahmudul Hasan',
        ticketNo: 'TK-9041',
        jobType: 'Fiber Splice Repair',
        dropCableMeters: 45,
        patchCordCount: 1,
        onuReplaced: false,
        onuSerial: 'VSOL-4821A9',
        liveRxDbm: -19.2,
        customerSignName: 'Mahmudul Hasan',
        photoLabel: 'TJ-Box-14-Splice-Verified.jpg',
        notes: 'Re-spliced bend loss at Pole #12, verified -19.2 dBm at ONU SC/APC port.',
        stockDeductedSummary: ['Drop Fiber Cable -45m', 'SC/APC Patch Cord -1 pc'],
        completedBy: 'Field Engineer Team A',
        createdAt: h6,
      },
    ],
    clientRequests: [
      {
        id: 'csr-seed-01',
        userId: 'FC-1001',
        subscriberName: 'Mahmudul Hasan',
        type: 'Package Change',
        currentPackage: 'Fiber Home 30M',
        requestedPackage: 'Fiber Pro 50M',
        requestedSpeedMbps: 50,
        requestedMonthlyFee: 1200,
        effectiveDate: now.toISOString().slice(0, 10),
        note: 'Need higher upload speed for remote work calls.',
        status: 'Pending',
        createdAt: h2,
      },
    ],
    clientWifiPrefs: {},
    resellerPolicies: {
      'res-1': {
        resellerId: 'res-1',
        creditLimitBdt: 25000,
        autoFreezeEnabled: true,
        customRetailMarginPct: 18,
        updatedBy: 'Head Ops',
        updatedAt: now.toISOString(),
      },
    },
    winbackLogs: [],
    auditLogs: [
      {
        id: 'aud-seed-01',
        actorName: 'Call Center Desk',
        actorRole: 'callcenter',
        category: 'Billing',
        action: 'Grace Unlock (24h)',
        target: 'FC-1002 · Nasreen Akter',
        details: 'Activated 24h Promise-to-Pay temporary reconnect; confirmation SMS logged.',
        createdAt: h3,
      },
      {
        id: 'aud-seed-02',
        actorName: 'Field Engineer Team A',
        actorRole: 'engineer',
        category: 'Inventory',
        action: 'Job Proof & Auto-Stock Deduct',
        target: 'FC-1001 · TK-9041',
        details: 'Verified -19.2 dBm Rx; auto-deducted Drop Fiber Cable -45m, Patch Cord -1 pc.',
        createdAt: h6,
      },
    ],
    billingRules: buildDefaultBillingRules(),
    promoCoupons: [
      {
        id: 'prm-seed-01',
        code: 'FREEINSTALL',
        title: 'Zero Fiber Drop & ONU Setup Fee',
        discountType: 'Free Install',
        value: 1000,
        validUntil: nextMonth,
        maxUses: 100,
        usedCount: 24,
        status: 'Active',
        createdBy: 'Head Ops',
        createdAt: h6,
      },
      {
        id: 'prm-seed-02',
        code: 'SPEED20',
        title: '20% Off First Month on 40+ Mbps Plans',
        discountType: 'Percent',
        value: 20,
        validUntil: nextMonth,
        maxUses: 150,
        usedCount: 41,
        status: 'Active',
        createdBy: 'Marketing Lead',
        createdAt: h3,
      },
    ],
    receiptBranding: buildDefaultReceiptBranding(),
    cashCollections: [
      {
        id: 'csh-seed-01',
        userId: 'FC-1001',
        subscriberName: 'Mahmudul Hasan',
        phone: '01711223344',
        zone: 'Mirpur-10',
        amountBdt: 1000,
        collectorId: 'eng-1',
        collectorName: 'Field Engineer Team A',
        receiptNo: 'CSH-2026-881',
        settled: false,
        note: 'Collected monthly bill in cash at door',
        collectedAt: h3,
      },
      {
        id: 'csh-seed-02',
        userId: 'FC-1003',
        subscriberName: 'Rafiqul Islam',
        phone: '01819334455',
        zone: 'Uttara Sector-7',
        amountBdt: 1200,
        collectorId: 'eng-1',
        collectorName: 'Field Engineer Team A',
        receiptNo: 'CSH-2026-882',
        settled: false,
        note: 'Cash collected + 58mm slip handed over',
        collectedAt: h2,
      },
    ],
    cashSettlements: [
      {
        id: 'stl-seed-01',
        collectorId: 'eng-1',
        collectorName: 'Field Engineer Team A',
        collectionsCount: 6,
        collectedTotalBdt: 7200,
        handedOverBdt: 7200,
        varianceBdt: 0,
        verifiedBy: 'Head Ops',
        note: 'Yesterday evening cash drawer matched 100%',
        settledAt: h6,
      },
    ],
    routerStates: {
      'FC-1001': buildDefaultTr069State('FC-1001'),
    },
    expenses: [
      {
        id: 'exp-seed-01',
        category: 'IIG / NTTN Bandwidth',
        vendorName: 'Summit Communications IIG',
        popName: 'Dhaka Core POP',
        amountBdt: 48000,
        paymentStatus: 'Paid',
        expenseDate: now.toISOString().slice(0, 10),
        voucherNo: 'VCH-2026-101',
        note: '10G DIA + BDIX Peering monthly upstream transit',
        createdBy: 'Head Ops',
        createdAt: h6,
      },
      {
        id: 'exp-seed-02',
        category: 'POP Rent',
        vendorName: 'Mirpur Tower Management',
        popName: 'Mirpur-10 POP',
        amountBdt: 18500,
        paymentStatus: 'Paid',
        expenseDate: now.toISOString().slice(0, 10),
        voucherNo: 'VCH-2026-102',
        note: 'Monthly POP rack room lease & security',
        createdBy: 'Head Ops',
        createdAt: h6,
      },
      {
        id: 'exp-seed-03',
        category: 'Electricity & Diesel',
        vendorName: 'DESCO + Generator Fuel',
        popName: 'All POPs',
        amountBdt: 12400,
        paymentStatus: 'Payable',
        expenseDate: now.toISOString().slice(0, 10),
        voucherNo: 'VCH-2026-103',
        note: 'Monthly utility + 80L standby generator diesel',
        createdBy: 'Head Ops',
        createdAt: h3,
      },
      {
        id: 'exp-seed-04',
        category: 'Fiber & Hardware',
        vendorName: 'BDCOM / VSOL Distributor',
        popName: 'Central Warehouse',
        amountBdt: 22000,
        paymentStatus: 'Payable',
        expenseDate: now.toISOString().slice(0, 10),
        voucherNo: 'VCH-2026-104',
        note: '2km 4-core drop cable drum + 15x dual-band ONUs',
        createdBy: 'Head Ops',
        createdAt: h2,
      },
    ],
    csatRatings: [
      {
        id: 'csat-seed-01',
        userId: 'FC-1001',
        subscriberName: 'Mahmudul Hasan',
        referenceNo: 'TK-9041',
        serviceType: 'Fiber Repair',
        staffName: 'Field Engineer Team A',
        staffRole: 'Field Engineer',
        rating: 5,
        comment: 'Re-spliced broken drop cable in 35 minutes and checked signal cleanly.',
        createdAt: h6,
      },
      {
        id: 'csat-seed-02',
        userId: 'FC-1002',
        subscriberName: 'Nasreen Akter',
        referenceNo: 'GRC-1002',
        serviceType: 'Support Ticket',
        staffName: 'Call Center Desk',
        staffRole: 'Call Center',
        rating: 5,
        comment: 'Very polite agent, granted 24h grace unlock immediately.',
        createdAt: h3,
      },
      {
        id: 'csat-seed-03',
        userId: 'FC-1004',
        subscriberName: 'Kamrul Hasan',
        referenceNo: 'ORD-2026-19',
        serviceType: 'New Installation',
        staffName: 'Field Engineer Team A',
        staffRole: 'Field Engineer',
        rating: 4,
        comment: 'Clean indoor fiber routing and fast Wi-Fi setup.',
        createdAt: h2,
      },
    ],
    smsTemplates: [
      {
        id: 'tpl-bn-outage',
        name: 'ফাইবার কাট আউটেজ নোটিশ (বাংলা)',
        language: 'Bangla',
        category: 'Fiber Cut / Outage',
        body: 'প্রিয় {name} ({userId}), আপনার এলাকায় মেইন ফাইবার কাটের কারণে ইন্টারনেট সাময়িক বন্ধ আছে। আমাদের টিম কাজ করছে, আনুমানিক {eta} এর মধ্যে লাইন চালু হবে। — {company}',
        updatedBy: 'NOC Lead',
        updatedAt: h6,
      },
      {
        id: 'tpl-bn-due',
        name: 'মাসিক বকেয়া বিল রিমাইন্ডার (বাংলা)',
        language: 'Bangla',
        category: 'Due Bill Reminder',
        body: 'প্রিয় {name}, আপনার আইডি {userId}-এর বকেয়া বিল ৳{due}। সংযোগ সচল রাখতে আজই bKash/Nagad-এ পেমেন্ট করুন। ধন্যবাদ — {company}',
        updatedBy: 'Head Ops',
        updatedAt: h6,
      },
      {
        id: 'tpl-en-restored',
        name: 'Fiber Line Restored Confirmation (EN)',
        language: 'English',
        category: 'Line Restored',
        body: 'Dear {name} ({userId}), optical fiber link in your area has been fully restored. Please restart your router if needed. Thank you — {company}',
        updatedBy: 'NOC Lead',
        updatedAt: h3,
      },
      {
        id: 'tpl-en-due',
        name: 'Monthly Due Invoice Reminder (EN)',
        language: 'English',
        category: 'Due Bill Reminder',
        body: 'Dear {name} ({userId}), your broadband bill of BDT {due} is due. Pay via bKash/Nagad self-care for instant uninterrupted speed. — {company}',
        updatedBy: 'Head Ops',
        updatedAt: h3,
      },
    ],
    broadcastLogs: [
      {
        id: 'brc-seed-01',
        scopeType: 'ZONE',
        scopeLabel: 'Mirpur-10 POP',
        channel: 'SMS',
        templateName: 'Fiber Line Restored Confirmation (EN)',
        messagePreview: 'Dear Subscriber, optical fiber link in Mirpur-10 has been fully restored.',
        recipientCount: 18,
        sentBy: 'NOC Lead',
        createdAt: h6,
      },
    ],
    referrals: [
      {
        id: 'ref-seed-01',
        referralCode: 'ALO-FC1001',
        referrerUserId: 'FC-1001',
        referrerName: 'Mahmudul Hasan',
        friendName: 'Tariqul Islam',
        friendPhone: '01715889900',
        friendAddress: 'House 22, Road 6, Mirpur-10, Dhaka',
        rewardBdt: 200,
        status: 'Pending',
        createdAt: h3,
      },
      {
        id: 'ref-seed-02',
        referralCode: 'ALO-FC1002',
        referrerUserId: 'FC-1002',
        referrerName: 'Nasreen Akter',
        friendName: 'Farhana Yasmin',
        friendPhone: '01816778822',
        friendAddress: 'Flat 4B, Sector-7, Uttara, Dhaka',
        rewardBdt: 200,
        status: 'Approved & Credited',
        decidedBy: 'Head Ops',
        decidedAt: h6,
        createdAt: h6,
      },
    ],
    cpeAssets: [
      {
        id: 'cpe-seed-01',
        serialNo: 'VSOL-GPON-2026-8841',
        macAddress: '28:6C:07:A1:10:04',
        deviceType: 'XPON Dual-Band ONT',
        brandModel: 'VSOL V2802DAC Dual-Band',
        userId: 'FC-1001',
        subscriberName: 'Mahmudul Hasan',
        issuedDate: '2026-03-12',
        warrantyUntil: '2027-03-12',
        depositBdt: 1500,
        status: 'Installed (Active)',
        updatedBy: 'Field Engineer Team A',
        updatedAt: h6,
      },
      {
        id: 'cpe-seed-02',
        serialNo: 'HW-EG8145V5-4410',
        macAddress: '4C:1F:CC:B4:22:19',
        deviceType: 'GPON ONU',
        brandModel: 'Huawei EG8145V5',
        userId: 'FC-1002',
        subscriberName: 'Nasreen Akter',
        issuedDate: '2025-11-05',
        warrantyUntil: '2026-11-05',
        depositBdt: 1200,
        status: 'RMA Repair',
        rmaNote: 'Optical port intermittent RX drop; sent to VSOL/Huawei vendor service center.',
        updatedBy: 'Field Engineer Team A',
        updatedAt: h3,
      },
      {
        id: 'cpe-seed-03',
        serialNo: 'TPL-C6V4-9932',
        macAddress: 'B0:95:75:C9:44:7F',
        deviceType: 'Wi-Fi Router',
        brandModel: 'TP-Link Archer C6 AC1200',
        userId: 'FC-1003',
        subscriberName: 'Rafiqul Islam',
        issuedDate: '2026-01-20',
        warrantyUntil: '2027-01-20',
        depositBdt: 2000,
        status: 'Unreturned (Risk)',
        rmaNote: 'Line suspended 20+ days; schedule field pickup to recover CPE hardware.',
        updatedBy: 'Head Ops',
        updatedAt: h2,
      },
    ],
    backupCheckpoints: [
      {
        id: 'bkp-seed-01',
        label: 'Scheduled Nightly Snapshot (Auto)',
        subscribersCount: 12,
        transactionsCount: 24,
        sizeKb: 148,
        createdBy: 'System Scheduler',
        createdAt: h6,
      },
    ],
    saasOrders: [
      {
        id: 'ord-seed-01',
        orderNo: 'LIC-2026-4102',
        planName: 'Growth ISP (Up to 1,500 Subs)',
        billingCycle: 'Monthly',
        payableBdt: 6500,
        companyName: 'SpeedNet Broadband Uttara',
        ownerName: 'Mehedi Hasan',
        phone: '01715443322',
        email: 'ceo@speednetbd.net',
        desiredDomain: 'portal.speednetbd.net',
        estimatedSubscribers: 850,
        paymentMethod: 'bKash',
        trxId: 'BK892410X',
        senderPhone: '01715443322',
        notes: 'Tested RADIUS sandbox & FTTx map in demo, ready to migrate 850 users.',
        status: 'Pending Verification',
        createdAt: h2,
        updatedAt: h2,
      },
    ],
    submarineAddonPackage: buildDefaultSubmarineAddonPackage(),
    updatedAt: now.toISOString(),
  };
}

export function loadPortalOpsStore(): PortalOpsStoreState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(STORE_FILE)) {
      const initial = buildInitialStore();
      savePortalOpsStore(initial);
      return initial;
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PortalOpsStoreState>;
    const seed = buildInitialStore();
    return {
      graceUnlocks: Array.isArray(parsed.graceUnlocks) ? parsed.graceUnlocks : seed.graceUnlocks,
      jobProofs: Array.isArray(parsed.jobProofs) ? parsed.jobProofs : seed.jobProofs,
      clientRequests: Array.isArray(parsed.clientRequests)
        ? parsed.clientRequests
        : seed.clientRequests,
      clientWifiPrefs:
        parsed.clientWifiPrefs && typeof parsed.clientWifiPrefs === 'object'
          ? parsed.clientWifiPrefs
          : {},
      resellerPolicies:
        parsed.resellerPolicies && typeof parsed.resellerPolicies === 'object'
          ? parsed.resellerPolicies
          : seed.resellerPolicies,
      winbackLogs: Array.isArray(parsed.winbackLogs) ? parsed.winbackLogs : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : seed.auditLogs,
      billingRules:
        parsed.billingRules && typeof parsed.billingRules === 'object'
          ? { ...buildDefaultBillingRules(), ...parsed.billingRules }
          : seed.billingRules,
      promoCoupons: Array.isArray(parsed.promoCoupons) ? parsed.promoCoupons : seed.promoCoupons,
      receiptBranding:
        parsed.receiptBranding && typeof parsed.receiptBranding === 'object'
          ? { ...buildDefaultReceiptBranding(), ...parsed.receiptBranding }
          : seed.receiptBranding,
      cashCollections: Array.isArray(parsed.cashCollections)
        ? parsed.cashCollections
        : seed.cashCollections,
      cashSettlements: Array.isArray(parsed.cashSettlements)
        ? parsed.cashSettlements
        : seed.cashSettlements,
      routerStates:
        parsed.routerStates && typeof parsed.routerStates === 'object'
          ? parsed.routerStates
          : seed.routerStates,
      expenses: Array.isArray(parsed.expenses) ? parsed.expenses : seed.expenses,
      csatRatings: Array.isArray(parsed.csatRatings) ? parsed.csatRatings : seed.csatRatings,
      smsTemplates: Array.isArray(parsed.smsTemplates) ? parsed.smsTemplates : seed.smsTemplates,
      broadcastLogs: Array.isArray(parsed.broadcastLogs)
        ? parsed.broadcastLogs
        : seed.broadcastLogs,
      referrals: Array.isArray(parsed.referrals) ? parsed.referrals : seed.referrals,
      cpeAssets: Array.isArray(parsed.cpeAssets) ? parsed.cpeAssets : seed.cpeAssets,
      backupCheckpoints: Array.isArray(parsed.backupCheckpoints)
        ? parsed.backupCheckpoints
        : seed.backupCheckpoints,
      saasOrders: Array.isArray(parsed.saasOrders) ? parsed.saasOrders : seed.saasOrders,
      submarineAddonPackage:
        parsed.submarineAddonPackage && typeof parsed.submarineAddonPackage === 'object'
          ? { ...buildDefaultSubmarineAddonPackage(), ...parsed.submarineAddonPackage }
          : seed.submarineAddonPackage,
      updatedAt: parsed.updatedAt || nowIso(),
    };
  } catch {
    return buildInitialStore();
  }
}

export function savePortalOpsStore(state: PortalOpsStoreState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  state.updatedAt = nowIso();
  const tmpFile = `${STORE_FILE}.${crypto.randomBytes(3).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, STORE_FILE);
}

export function appendPortalAuditLog(
  state: PortalOpsStoreState,
  entry: Omit<PortalAuditLogRecord, 'id' | 'createdAt'>
): PortalAuditLogRecord {
  const record: PortalAuditLogRecord = {
    id: `aud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    ...entry,
    createdAt: nowIso(),
  };
  state.auditLogs.unshift(record);
  state.auditLogs = state.auditLogs.slice(0, 200);
  return record;
}

/**
 * Marks any past-due Grace Unlocks as Expired and returns the list of userIds
 * that just transitioned from Active -> Expired so callers can re-suspend them if still due.
 */
export function sweepExpiredGraceUnlocks(state: PortalOpsStoreState): string[] {
  const nowMs = Date.now();
  const newlyExpiredUserIds: string[] = [];
  for (const item of state.graceUnlocks) {
    if (item.status === 'Active') {
      const expMs = new Date(item.expiresAt).getTime();
      if (Number.isFinite(expMs) && expMs <= nowMs) {
        item.status = 'Expired';
        newlyExpiredUserIds.push(item.userId);
      }
    }
  }
  return newlyExpiredUserIds;
}

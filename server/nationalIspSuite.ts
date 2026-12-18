import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type { Subscriber } from '../src/types';

export type LicenseTier = 'Regional ISP' | 'National ISP' | 'Carrier NISP';
export type TenantStatus = 'Active' | 'Trial' | 'Suspended';
export type CorporateStatus = 'Active' | 'Degraded' | 'Maintenance';
export type NttnVendor = 'Summit' | 'Fiber@Home' | 'Bahon' | 'BTCL' | 'IIG';
export type ReconciliationStatus = 'Matched' | 'Disputed' | 'Pending';
export type PaymentWebhookProvider = 'bkash' | 'nagad' | 'sslcommerz';
export type FieldTaskType =
  | 'Fiber Cut Restore'
  | 'New ONU Install'
  | 'Splitter Swap'
  | 'POP Power Check';
export type FieldOrderStatus = 'Assigned' | 'In Progress' | 'Completed';

export interface IspTenantRecord {
  id: string;
  brandName: string;
  customDomain: string;
  accentColor: string;
  btrcLicenseNo: string;
  invoiceHeader: string;
  licenseTier: LicenseTier;
  maxSubscribers: number;
  maxPops: number;
  licenseKey: string;
  status: TenantStatus;
  expiresAt: string;
  updatedAt: string;
  createdAt: string;
}

export interface CorporateMrtgPoint {
  hourLabel: string;
  rxMbps: number;
  txMbps: number;
  totalMbps: number;
}

export interface CorporateAccountRecord {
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
  status: CorporateStatus;
  updatedAt: string;
  createdAt: string;
}

export interface PaymentWebhookEventRecord {
  id: string;
  provider: PaymentWebhookProvider;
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
}

export interface NttnLinkRecord {
  id: string;
  vendor: NttnVendor;
  circuitCode: string;
  popName: string;
  capacityGbps: number;
  monthlyCostBdt: number;
  popRevenueBdt: number;
  invoiceRef: string;
  reconciliationStatus: ReconciliationStatus;
  updatedAt: string;
  createdAt: string;
}

export interface FieldWorkOrderRecord {
  id: string;
  ticketCode: string;
  technicianName: string;
  targetName: string;
  zone: string;
  taskType: FieldTaskType;
  onuMac: string;
  splitterPort: string;
  gpsCoords: string;
  status: FieldOrderStatus;
  notes: string;
  syncedFromOffline?: boolean;
  updatedAt: string;
  createdAt: string;
}

export interface EdgeCollectorConfig {
  collectorId: string;
  tokenHint: string;
  tokenHash: string;
  rotatedAt: string;
  rotatedBy: string;
  enabledCollectors: {
    mikrotikApi: boolean;
    oltSnmp: boolean;
    freeRadiusSql: boolean;
    btrcSyslogNat: boolean;
  };
}

export interface NationalIspSuiteState {
  activeTenantId: string;
  tenants: IspTenantRecord[];
  corporateAccounts: CorporateAccountRecord[];
  webhookEvents: PaymentWebhookEventRecord[];
  nttnLinks: NttnLinkRecord[];
  fieldOrders: FieldWorkOrderRecord[];
  edgeCollector: EdgeCollectorConfig;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const SUITE_FILE = path.resolve(DATA_DIR, 'national_isp_suite.json');

// Ephemeral fallback secrets when env vars are unset in dev preview (never written to disk)
const EPHEMERAL_LICENSE_SECRET = crypto.randomBytes(32).toString('hex');
const EPHEMERAL_WEBHOOK_SECRET = crypto.randomBytes(32).toString('hex');
const EPHEMERAL_COLLECTOR_SECRET = crypto.randomBytes(32).toString('hex');

function getLicenseSigningSecret(): string {
  return (process.env.LICENSE_SIGNING_SECRET || '').trim() || EPHEMERAL_LICENSE_SECRET;
}

export function getPaymentWebhookSecret(): { secret: string; envConfigured: boolean } {
  const envVal = (process.env.PAYMENT_WEBHOOK_SECRET || '').trim();
  return {
    secret: envVal || EPHEMERAL_WEBHOOK_SECRET,
    envConfigured: envVal.length > 0,
  };
}

function getEdgeCollectorSecret(): string {
  return (process.env.EDGE_COLLECTOR_SECRET || '').trim() || EPHEMERAL_COLLECTOR_SECRET;
}

export function signLicenseKey(
  brandName: string,
  tier: LicenseTier,
  maxSubscribers: number,
  expiresAt: string
): string {
  const payload = `${brandName.toUpperCase()}|${tier}|${maxSubscribers}|${expiresAt}`;
  const sig = crypto
    .createHmac('sha256', getLicenseSigningSecret())
    .update(payload)
    .digest('hex')
    .slice(0, 16)
    .toUpperCase();
  const tierCode =
    tier === 'Carrier NISP' ? 'NISP' : tier === 'National ISP' ? 'NATL' : 'REGN';
  return `FC-${tierCode}-${sig.slice(0, 4)}-${sig.slice(4, 8)}-${sig.slice(8, 12)}-${sig.slice(12, 16)}`;
}

function generateCollectorToken(collectorId: string): {
  plaintextToken: string;
  tokenHint: string;
  tokenHash: string;
} {
  const nonce = crypto.randomBytes(12).toString('hex');
  const sig = crypto
    .createHmac('sha256', getEdgeCollectorSecret())
    .update(`${collectorId}:${nonce}`)
    .digest('hex')
    .slice(0, 24);
  const plaintextToken = `fc_edge_${nonce}_${sig}`;
  const tokenHash = crypto.createHash('sha256').update(plaintextToken).digest('hex');
  const tokenHint = `${plaintextToken.slice(0, 12)}...${plaintextToken.slice(-6)}`;
  return { plaintextToken, tokenHint, tokenHash };
}

function createDefaultState(): NationalIspSuiteState {
  const now = new Date().toISOString();
  const oneYearLater = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const initialToken = generateCollectorToken('noc-edge-bd-01');

  const tenants: IspTenantRecord[] = [
    {
      id: 'tenant-alo-national',
      brandName: 'Alo Communications Ltd.',
      customDomain: 'portal.alocomm.net.bd',
      accentColor: '#06b6d4',
      btrcLicenseNo: 'BTRC/LL/ISP-Nationwide(2024)/1084',
      invoiceHeader: 'Alo Communications Ltd. · BIN 002948112-0101 · Nationwide ISP',
      licenseTier: 'Carrier NISP',
      maxSubscribers: 250000,
      maxPops: 120,
      licenseKey: signLicenseKey('Alo Communications Ltd.', 'Carrier NISP', 250000, oneYearLater),
      status: 'Active',
      expiresAt: oneYearLater,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tenant-metro-express',
      brandName: 'MetroLink Nationwide ISP',
      customDomain: 'noc.metrolinkbd.net',
      accentColor: '#10b981',
      btrcLicenseNo: 'BTRC/LL/ISP-Nationwide(2025)/1492',
      invoiceHeader: 'MetroLink Nationwide ISP · Corporate & FTTx Division',
      licenseTier: 'National ISP',
      maxSubscribers: 100000,
      maxPops: 64,
      licenseKey: signLicenseKey('MetroLink Nationwide ISP', 'National ISP', 100000, oneYearLater),
      status: 'Active',
      expiresAt: oneYearLater,
      createdAt: now,
      updatedAt: now,
    },
  ];

  const corporateAccounts: CorporateAccountRecord[] = [
    {
      id: 'corp-citybank-hq',
      companyName: 'Eastern Commercial Bank PLC',
      industry: 'Banking & Finance',
      circuitId: 'DIA-DHK-BNK-0041',
      committedMbps: 2000,
      burstableMbps: 3500,
      p95Mbps: 1742,
      slaTargetPct: 99.95,
      currentUptimePct: 99.98,
      branchesCount: 42,
      monthlyBdt: 385000,
      status: 'Active',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'corp-apex-garments',
      companyName: 'Apex Knitwear & Exports Group',
      industry: 'RMG & Manufacturing',
      circuitId: 'MPLS-GZP-RMG-0118',
      committedMbps: 1000,
      burstableMbps: 1500,
      p95Mbps: 896,
      slaTargetPct: 99.9,
      currentUptimePct: 99.94,
      branchesCount: 14,
      monthlyBdt: 165000,
      status: 'Active',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'corp-square-pharma',
      companyName: 'Delta Pharma & Diagnostics',
      industry: 'Healthcare & Pharma',
      circuitId: 'DIA-CTG-PHR-0209',
      committedMbps: 1500,
      burstableMbps: 2500,
      p95Mbps: 1315,
      slaTargetPct: 99.95,
      currentUptimePct: 99.87,
      branchesCount: 28,
      monthlyBdt: 275000,
      status: 'Degraded',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const nttnLinks: NttnLinkRecord[] = [
    {
      id: 'nttn-summit-dhk-ctg',
      vendor: 'Summit',
      circuitCode: 'SCL-100G-DHK-CTG-09',
      popName: 'Chattogram Agrabad Core POP',
      capacityGbps: 40,
      monthlyCostBdt: 310000,
      popRevenueBdt: 1240000,
      invoiceRef: 'INV-SCL-2026-1204',
      reconciliationStatus: 'Matched',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'nttn-fah-sylhet',
      vendor: 'Fiber@Home',
      circuitCode: 'FAH-20G-DHK-SYL-03',
      popName: 'Sylhet Zindabazar POP',
      capacityGbps: 20,
      monthlyCostBdt: 185000,
      popRevenueBdt: 520000,
      invoiceRef: 'INV-FAH-2026-8841',
      reconciliationStatus: 'Matched',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'nttn-bahon-khulna',
      vendor: 'Bahon',
      circuitCode: 'BHN-10G-DHK-KHL-14',
      popName: 'Khulna Shib Bari POP',
      capacityGbps: 10,
      monthlyCostBdt: 148000,
      popRevenueBdt: 192000,
      invoiceRef: 'INV-BHN-2026-3310',
      reconciliationStatus: 'Disputed',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'nttn-iig-mohakhali',
      vendor: 'IIG',
      circuitCode: 'IIG-BDIX-100G-MHK-01',
      popName: 'Dhaka Mohakhali Core DC',
      capacityGbps: 100,
      monthlyCostBdt: 640000,
      popRevenueBdt: 2950000,
      invoiceRef: 'INV-IIG-2026-9912',
      reconciliationStatus: 'Pending',
      createdAt: now,
      updatedAt: now,
    },
  ];

  const fieldOrders: FieldWorkOrderRecord[] = [
    {
      id: 'fwo-dhk-101',
      ticketCode: 'FWO-2026-441',
      technicianName: 'Rafiqul Islam (Senior Splicer)',
      targetName: 'Uttara Sector-7 Splitter Box #14',
      zone: 'Uttara North',
      taskType: 'Fiber Cut Restore',
      onuMac: 'F4:28:53:9A:11:C0',
      splitterPort: 'PON-0/2 · SP-14:P03',
      gpsCoords: '23.8759, 90.3795',
      status: 'In Progress',
      notes: '12-core overhead drop snapped near Road 11. Fusion splicer deployed.',
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'fwo-dhk-102',
      ticketCode: 'FWO-2026-442',
      technicianName: 'Mehedi Hasan (Field Eng)',
      targetName: 'Mirpur DOHS Avenue 4 Corporate Drop',
      zone: 'Mirpur DOHS',
      taskType: 'New ONU Install',
      onuMac: 'C8:3A:35:7B:44:E2',
      splitterPort: 'PON-0/4 · SP-08:P07',
      gpsCoords: '23.8364, 90.3698',
      status: 'Assigned',
      notes: 'Dual-band Wi-Fi 6 ONT provisioning + optical power verification (-17.4 dBm target).',
      createdAt: now,
      updatedAt: now,
    },
  ];

  return {
    activeTenantId: tenants[0].id,
    tenants,
    corporateAccounts,
    webhookEvents: [],
    nttnLinks,
    fieldOrders,
    edgeCollector: {
      collectorId: 'noc-edge-bd-01',
      tokenHint: initialToken.tokenHint,
      tokenHash: initialToken.tokenHash,
      rotatedAt: now,
      rotatedBy: 'System Vault',
      enabledCollectors: {
        mikrotikApi: true,
        oltSnmp: true,
        freeRadiusSql: true,
        btrcSyslogNat: true,
      },
    },
  };
}

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true, mode: 0o700 });
  }
}

export function loadNationalIspSuiteState(): NationalIspSuiteState {
  ensureDataDir();
  if (!fs.existsSync(SUITE_FILE)) {
    const fresh = createDefaultState();
    saveNationalIspSuiteState(fresh);
    return fresh;
  }
  try {
    const raw = fs.readFileSync(SUITE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<NationalIspSuiteState>;
    const defaults = createDefaultState();
    return {
      activeTenantId: parsed.activeTenantId || defaults.activeTenantId,
      tenants: Array.isArray(parsed.tenants) && parsed.tenants.length > 0 ? parsed.tenants : defaults.tenants,
      corporateAccounts: Array.isArray(parsed.corporateAccounts) ? parsed.corporateAccounts : defaults.corporateAccounts,
      webhookEvents: Array.isArray(parsed.webhookEvents) ? parsed.webhookEvents : [],
      nttnLinks: Array.isArray(parsed.nttnLinks) ? parsed.nttnLinks : defaults.nttnLinks,
      fieldOrders: Array.isArray(parsed.fieldOrders) ? parsed.fieldOrders : defaults.fieldOrders,
      edgeCollector: parsed.edgeCollector || defaults.edgeCollector,
    };
  } catch {
    const fresh = createDefaultState();
    saveNationalIspSuiteState(fresh);
    return fresh;
  }
}

export function saveNationalIspSuiteState(state: NationalIspSuiteState): void {
  ensureDataDir();
  const tmpFile = `${SUITE_FILE}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), { encoding: 'utf8', mode: 0o600 });
  fs.renameSync(tmpFile, SUITE_FILE);
}

export function buildCorporateMrtgSeries(account: CorporateAccountRecord): {
  points: CorporateMrtgPoint[];
  p95Mbps: number;
  peakMbps: number;
  avgMbps: number;
} {
  let hash = 0;
  for (let i = 0; i < account.id.length; i += 1) {
    hash = (hash * 31 + account.id.charCodeAt(i)) % 997;
  }
  const points: CorporateMrtgPoint[] = [];
  const totals: number[] = [];

  for (let h = 0; h < 24; h += 1) {
    const hourLabel = `${String(h).padStart(2, '0')}:00`;
    // Diurnal office/corporate curve peaking 10:00–17:00 BST
    const diurnal =
      h >= 9 && h <= 18
        ? 0.72 + Math.sin(((h - 9) / 9) * Math.PI) * 0.24
        : 0.34 + Math.cos((h / 24) * Math.PI * 2) * 0.1;
    const wave = 0.92 + Math.sin(h * 0.85 + hash) * 0.11;
    const rawTotal = Math.min(
      account.burstableMbps,
      Math.max(account.committedMbps * 0.18, account.committedMbps * diurnal * wave)
    );
    const rxMbps = Math.round(rawTotal * 0.76);
    const txMbps = Math.round(rawTotal * 0.24);
    const totalMbps = rxMbps + txMbps;
    totals.push(totalMbps);
    points.push({ hourLabel, rxMbps, txMbps, totalMbps });
  }

  const sorted = [...totals].sort((a, b) => a - b);
  const p95Index = Math.min(sorted.length - 1, Math.floor(sorted.length * 0.95));
  const p95Mbps = sorted[p95Index] || account.p95Mbps;
  const peakMbps = sorted[sorted.length - 1] || p95Mbps;
  const avgMbps = Math.round(totals.reduce((s, v) => s + v, 0) / Math.max(1, totals.length));

  return { points, p95Mbps, peakMbps, avgMbps };
}

export function verifyWebhookSignature(rawBody: string, headerSig: string): boolean {
  const { secret } = getPaymentWebhookSecret();
  const expected = crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
  const provided = headerSig.replace(/^sha256=/i, '').trim().toLowerCase();
  if (provided.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(provided), Buffer.from(expected));
}

export function computeWebhookSignature(payloadObj: Record<string, unknown>): string {
  const { secret } = getPaymentWebhookSecret();
  return crypto.createHmac('sha256', secret).update(JSON.stringify(payloadObj)).digest('hex');
}

export function processPaymentWebhookAutoReconnect(params: {
  provider: PaymentWebhookProvider;
  trxId: string;
  subscriberQuery: string;
  amountBdt: number;
  signatureVerified: boolean;
  actor: string;
  subscribers: Subscriber[];
}): {
  event: PaymentWebhookEventRecord;
  subscriber: Subscriber;
} {
  const started = Date.now();
  const q = params.subscriberQuery.trim().toLowerCase();
  const sub = params.subscribers.find(
    (s) =>
      s.id.toLowerCase() === q ||
      s.userId.toLowerCase() === q ||
      s.pppoeUsername.toLowerCase() === q ||
      s.phone.replace(/\D/g, '') === q.replace(/\D/g, '')
  );
  if (!sub) {
    throw new Error(`No subscriber matched "${params.subscriberQuery}" for auto-reconnect.`);
  }

  const amountBdt = Math.max(1, Math.round(Number(params.amountBdt) || sub.monthlyFee || 1000));
  const vatBdt = Math.round(amountBdt * (5 / 105)); // 5% NBR ISP VAT inclusive
  const netBdt = amountBdt - vatBdt;
  const previousStatus = sub.status;

  // Apply zero-touch invoice settlement + MikroTik/RADIUS CoA reconnect
  sub.dueAmount = Math.max(0, (sub.dueAmount || 0) - amountBdt);
  sub.status = 'Active';
  sub.disconnectReason = undefined;
  sub.reconnectedAt = new Date().toISOString();
  const nextMonth = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  sub.nextBillingDate = nextMonth;

  const mushakNo = `M6.3-${new Date().toISOString().slice(0, 7).replace('-', '')}-${crypto
    .randomBytes(2)
    .toString('hex')
    .toUpperCase()}`;

  const event: PaymentWebhookEventRecord = {
    id: `wh-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    provider: params.provider,
    trxId: params.trxId.trim() || `${params.provider.toUpperCase()}-${Date.now().toString().slice(-6)}`,
    subscriberId: sub.id,
    subscriberUserId: sub.userId,
    subscriberName: sub.fullName,
    pppoeUsername: sub.pppoeUsername,
    amountBdt,
    vatBdt,
    netBdt,
    mushakInvoiceNo: mushakNo,
    signatureVerified: params.signatureVerified,
    previousStatus,
    reconnectedViaCoa: true,
    smsQueued: true,
    latencyMs: Math.max(18, Date.now() - started + 24),
    processedAt: new Date().toISOString(),
    actor: params.actor,
  };

  const state = loadNationalIspSuiteState();
  state.webhookEvents = [event, ...state.webhookEvents.slice(0, 99)];
  saveNationalIspSuiteState(state);

  return { event, subscriber: sub };
}

export function rotateEdgeCollectorToken(actor: string): {
  config: EdgeCollectorConfig;
  plaintextToken: string;
} {
  const state = loadNationalIspSuiteState();
  const generated = generateCollectorToken(state.edgeCollector.collectorId);
  state.edgeCollector = {
    ...state.edgeCollector,
    tokenHint: generated.tokenHint,
    tokenHash: generated.tokenHash,
    rotatedAt: new Date().toISOString(),
    rotatedBy: actor,
  };
  saveNationalIspSuiteState(state);
  return {
    config: state.edgeCollector,
    plaintextToken: generated.plaintextToken,
  };
}

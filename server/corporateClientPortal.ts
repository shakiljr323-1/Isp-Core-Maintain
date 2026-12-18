import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

export interface CorporateMrtgPoint {
  hourLabel: string;
  inboundMbps: number;
  outboundMbps: number;
  p95Mbps: number;
}

export interface CorporateVatInvoice {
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

export interface CorporateClientTicket {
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

export interface CorporateClientAccountRecord {
  id: string;
  circuitId: string;
  companyName: string;
  industry: string;
  contactName: string;
  contactEmail: string;
  contactPhone: string;
  address: string;
  binNumber: string;
  accessPinHash: string;
  demoPinHint?: string;
  serviceType: 'Corporate DIA' | 'Dual-Path BGP DIA' | 'Multi-Branch MPLS';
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
  invoices: CorporateVatInvoice[];
}

export interface CorporateClientPortalStore {
  accounts: CorporateClientAccountRecord[];
  tickets: CorporateClientTicket[];
  updatedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const CORP_FILE = path.join(DATA_DIR, 'corporate_client_portal.json');

function hashPin(pin: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(pin, salt, 32).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyCorporatePin(pin: string, storedHash: string): boolean {
  if (!pin || !storedHash || !storedHash.includes(':')) return false;
  const [salt, expectedHex] = storedHash.split(':');
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(pin, salt, 32);
  const expected = Buffer.from(expectedHex, 'hex');
  return derived.length === expected.length && crypto.timingSafeEqual(derived, expected);
}

function buildSeedStore(): CorporateClientPortalStore {
  const now = new Date().toISOString();
  return {
    accounts: [
      {
        id: 'corp-acc-1',
        circuitId: 'DIA-DHK-001',
        companyName: 'Apex Textile & Garments Group Ltd.',
        industry: 'RMG & Manufacturing',
        contactName: 'Engr. Kamrul Hasan (Head of IT)',
        contactEmail: 'it-ops@apextextile.com.bd',
        contactPhone: '+8801711008811',
        address: 'Plot 14, Road 11, Gulshan-1, Dhaka-1212',
        binNumber: '001847291-0102',
        accessPinHash: hashPin('202601'),
        demoPinHint: '202601',
        serviceType: 'Dual-Path BGP DIA',
        committedMbps: 500,
        burstableMbps: 750,
        p95Mbps: 438,
        primaryPop: 'Gulshan Core POP-01 (Huawei NE40E)',
        backupPop: 'Banani Redundant POP-02 (Juniper MX204)',
        vlanId: 2104,
        publicIpBlock: '103.145.88.24/29',
        asnNumber: 'AS139412',
        slaTargetPct: 99.95,
        currentUptimePct: 99.98,
        avgLatencyMs: 2.4,
        packetLossPct: 0.01,
        monthlyMrcBdt: 95000,
        status: 'Active',
        invoices: [
          {
            invoiceNo: 'CORP-INV-2026-031',
            billingMonth: 'Current Month',
            mushakNo: 'M6.3-2026-04118',
            baseAmountBdt: 95000,
            vat5PctBdt: 4750,
            totalBdt: 99750,
            status: 'Due',
            issuedAt: now.slice(0, 10),
          },
          {
            invoiceNo: 'CORP-INV-2026-019',
            billingMonth: 'Previous Month',
            mushakNo: 'M6.3-2026-03892',
            baseAmountBdt: 95000,
            vat5PctBdt: 4750,
            totalBdt: 99750,
            status: 'Paid',
            issuedAt: '2026-11-01',
            paidAt: '2026-11-06',
          },
        ],
      },
      {
        id: 'corp-acc-2',
        circuitId: 'DIA-CTG-004',
        companyName: 'Bengal Maritime Logistics PLC',
        industry: 'Port & Logistics',
        contactName: 'Md. Tareq Aziz (Infra Lead)',
        contactEmail: 'noc@bengalmaritime.com.bd',
        contactPhone: '+8801819224499',
        address: 'Agrabad Commercial Area, Chattogram-4100',
        binNumber: '002910482-0501',
        accessPinHash: hashPin('202604'),
        demoPinHint: '202604',
        serviceType: 'Corporate DIA',
        committedMbps: 300,
        burstableMbps: 450,
        p95Mbps: 262,
        primaryPop: 'Agrabad Core POP-04',
        backupPop: 'GEC Circle POP-02',
        vlanId: 2418,
        publicIpBlock: '103.145.92.40/29',
        asnNumber: 'Private / Static BGP',
        slaTargetPct: 99.9,
        currentUptimePct: 99.96,
        avgLatencyMs: 3.1,
        packetLossPct: 0.0,
        monthlyMrcBdt: 62000,
        status: 'Active',
        invoices: [
          {
            invoiceNo: 'CORP-INV-2026-034',
            billingMonth: 'Current Month',
            mushakNo: 'M6.3-2026-04124',
            baseAmountBdt: 62000,
            vat5PctBdt: 3100,
            totalBdt: 65100,
            status: 'Paid',
            issuedAt: now.slice(0, 10),
            paidAt: now.slice(0, 10),
          },
        ],
      },
      {
        id: 'corp-acc-3',
        circuitId: 'MPLS-GLS-009',
        companyName: 'Delta Prime Commercial Bank',
        industry: 'Banking & FinTech',
        contactName: 'Nusrat Jahan (VP Core Network)',
        contactEmail: 'core-net@deltaprimebank.com.bd',
        contactPhone: '+8801911776655',
        address: 'Motijheel C/A Head Office + 14 Branches',
        binNumber: '000481920-0101',
        accessPinHash: hashPin('202609'),
        demoPinHint: '202609',
        serviceType: 'Multi-Branch MPLS',
        committedMbps: 1000,
        burstableMbps: 1250,
        p95Mbps: 842,
        primaryPop: 'Motijheel Core Ring POP-01',
        backupPop: 'Karwan Bazar NTTN POP-03',
        vlanId: 3090,
        publicIpBlock: '103.145.80.0/28',
        asnNumber: 'AS139905',
        slaTargetPct: 99.99,
        currentUptimePct: 99.99,
        avgLatencyMs: 1.8,
        packetLossPct: 0.0,
        monthlyMrcBdt: 215000,
        status: 'Active',
        invoices: [
          {
            invoiceNo: 'CORP-INV-2026-039',
            billingMonth: 'Current Month',
            mushakNo: 'M6.3-2026-04150',
            baseAmountBdt: 215000,
            vat5PctBdt: 10750,
            totalBdt: 225750,
            status: 'Due',
            issuedAt: now.slice(0, 10),
          },
        ],
      },
    ],
    tickets: [
      {
        id: 'ctkt-1',
        ticketNo: 'CSLA-2026-901',
        circuitId: 'DIA-DHK-001',
        subject: 'Requesting reverse DNS (PTR) record for 103.145.88.26 mail server',
        priority: 'Normal',
        category: 'BGP / Routing',
        status: 'Resolved',
        nocNote: 'PTR record mail.apextextile.com.bd propagated across authoritative NS servers.',
        createdAt: now,
        updatedAt: now,
      },
    ],
    updatedAt: now,
  };
}

export function loadCorporateClientStore(): CorporateClientPortalStore {
  try {
    if (!fs.existsSync(CORP_FILE)) {
      const init = buildSeedStore();
      saveCorporateClientStore(init);
      return init;
    }
    const raw = fs.readFileSync(CORP_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<CorporateClientPortalStore>;
    const seed = buildSeedStore();
    return {
      accounts: Array.isArray(parsed.accounts) && parsed.accounts.length > 0 ? parsed.accounts : seed.accounts,
      tickets: Array.isArray(parsed.tickets) ? parsed.tickets : seed.tickets,
      updatedAt: parsed.updatedAt || new Date().toISOString(),
    };
  } catch {
    return buildSeedStore();
  }
}

export function saveCorporateClientStore(store: CorporateClientPortalStore): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  store.updatedAt = new Date().toISOString();
  const tmpFile = `${CORP_FILE}.${crypto.randomBytes(3).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpFile, CORP_FILE);
}

export function buildCorporateMrtgSeries(account: CorporateClientAccountRecord): CorporateMrtgPoint[] {
  const points: CorporateMrtgPoint[] = [];
  const seedNum = account.circuitId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
  for (let h = 0; h < 24; h += 1) {
    const label = `${String(h).padStart(2, '0')}:00`;
    // Realistic business-hour bandwidth curve (peak 10:00–19:00 BDT)
    const businessBoost = h >= 9 && h <= 19 ? 0.82 : h >= 20 && h <= 23 ? 0.62 : 0.34;
    const wave = Math.sin((h + (seedNum % 7)) * 0.65) * 0.12;
    const inbound = Math.max(
      Math.round(account.committedMbps * 0.18),
      Math.min(account.burstableMbps, Math.round(account.committedMbps * (businessBoost + wave)))
    );
    const outbound = Math.max(
      Math.round(inbound * 0.32),
      Math.round(inbound * (0.45 + Math.cos((h + seedNum) * 0.5) * 0.08))
    );
    points.push({
      hourLabel: label,
      inboundMbps: inbound,
      outboundMbps: outbound,
      p95Mbps: account.p95Mbps,
    });
  }
  return points;
}

export function sanitizeCorporateAccount(account: CorporateClientAccountRecord) {
  const { accessPinHash: _hash, demoPinHint: _hint, ...safe } = account;
  return safe;
}

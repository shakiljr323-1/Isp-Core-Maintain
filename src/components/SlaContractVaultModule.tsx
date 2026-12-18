import React, { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  AlertTriangle,
  CalendarClock,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Edit3,
  FileCheck2,
  FileText,
  History,
  MessageSquare,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { IspProfile } from '../types';

export type ContractCategory =
  | 'Corporate DIA'
  | 'Wholesale Sub-ISP'
  | 'Dark Fiber Lease'
  | 'PoP Colocation'
  | 'Upstream IIG / NTTN'
  | 'BTRC / APNIC License';

export type ContractDirection = 'Receivable' | 'Payable';
export type VaultTab = 'contracts' | 'sla-engine' | 'audit-log';
export type UrgencyFilter = 'ALL' | 'EXPIRED' | 'URGENT_30' | 'UPCOMING_60' | 'HEALTHY';

export interface CarrierContractRecord {
  id: string;
  contractRef: string;
  counterpartyName: string;
  category: ContractCategory;
  direction: ContractDirection;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
  scopeSummary: string;
  startDate: string; // YYYY-MM-DD
  expiryDate: string; // YYYY-MM-DD
  noticeLeadDays: number;
  annualEscalationPct: number;
  monthlyValueBdt: number;
  committedSlaPct: number; // e.g., 99.9, 99.5, or 0 for N/A
  sourceModule:
    | 'Manual'
    | 'Dark Fiber'
    | 'PoP Colocation'
    | 'Wholesale Sub-ISP'
    | 'Corporate DIA'
    | 'Upstream Pool';
  externalKey?: string;
  notes: string;
  updatedAt: string;
}

export interface SlaOutageIncident {
  id: string;
  ticketRef: string;
  occurredAt: string;
  rootCause: string;
  durationMinutes: number;
  forceMajeureExcluded: boolean;
}

export interface SlaEvaluationRecord {
  id: string;
  contractId: string;
  contractRef: string;
  counterpartyName: string;
  category: ContractCategory;
  billingMonth: string; // YYYY-MM
  totalMonthMinutes: number;
  chargeableDowntimeMinutes: number;
  excludedDowntimeMinutes: number;
  committedSlaPct: number;
  achievedSlaPct: number;
  breached: boolean;
  monthlyValueBdt: number;
  creditPct: number;
  creditAmountBdt: number;
  netPayableBdt: number;
  incidents: SlaOutageIncident[];
  evaluatedAt: string;
}

export interface ContractRenewalAuditEntry {
  id: string;
  timestamp: string;
  contractRef: string;
  counterpartyName: string;
  action: 'Renewed' | 'Created' | 'Updated' | 'Synced' | 'SLA Certified' | 'Notice Copied';
  detail: string;
}

interface SlaVaultPersistedState {
  contracts: CarrierContractRecord[];
  evaluations: SlaEvaluationRecord[];
  auditLogs: ContractRenewalAuditEntry[];
}

interface SlaContractVaultModuleProps {
  ispProfile?: IspProfile;
  companyName?: string;
  onNotify?: (msg: string, tone?: 'success' | 'error') => void;
}

const STORAGE_KEY = 'fibercore_sla_contract_vault_v1';
const DARK_FIBER_KEY = 'fibercore_dark_fiber_leasing_v1';
const COLOCATION_KEY = 'fibercore_pop_colocation_racks_v1';
const WHOLESALE_KEY = 'fibercore_wholesale_subisp_v1';
const CORPORATE_DIA_KEY = 'fibercore_corporate_dia_v1';
const UPSTREAM_POOL_KEY = 'fibercore_upstream_capacity_pool_v1';

const CONTRACT_CATEGORIES: ContractCategory[] = [
  'Corporate DIA',
  'Wholesale Sub-ISP',
  'Dark Fiber Lease',
  'PoP Colocation',
  'Upstream IIG / NTTN',
  'BTRC / APNIC License',
];

const OUTAGE_CAUSE_PRESETS = [
  'NTTN Overhead / Underground Fiber Cut',
  'Upstream Submarine IIG Flap / Packet Loss',
  'Core POP AC/DC Rectifier Power Outage',
  'OLT / Core Router SFP+ Optical Transceiver Fault',
  'BDIX Peering Port Maintenance Overrun',
  'Scheduled Emergency Splicing (Unannounced)',
];

function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-BD')}`;
}

function addDaysToIso(baseDate: Date, days: number): string {
  const next = new Date(baseDate.getTime());
  next.setDate(next.getDate() + days);
  return next.toISOString().slice(0, 10);
}

function addMonthsToIso(isoDate: string, months: number): string {
  const parsed = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(parsed.getTime())) {
    return addDaysToIso(new Date(), months * 30);
  }
  parsed.setUTCMonth(parsed.getUTCMonth() + months);
  return parsed.toISOString().slice(0, 10);
}

function daysUntilExpiry(expiryIso: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const target = new Date(`${expiryIso}T00:00:00`);
  if (Number.isNaN(target.getTime())) return 0;
  return Math.ceil((target.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function getMinutesInMonth(yyyyMm: string): number {
  const [yStr, mStr] = yyyyMm.split('-');
  const y = Number(yStr) || new Date().getFullYear();
  const m = Number(mStr) || new Date().getMonth() + 1;
  const days = new Date(y, m, 0).getDate();
  return days * 24 * 60;
}

function computeTieredSlaCreditPct(committedSlaPct: number, achievedSlaPct: number): number {
  if (committedSlaPct <= 0 || achievedSlaPct >= committedSlaPct) return 0;
  const shortfall = Number((committedSlaPct - achievedSlaPct).toFixed(4));
  if (shortfall <= 0.05) return 5;
  if (shortfall <= 0.25) return 10;
  if (shortfall <= 0.5) return 20;
  return 30;
}

function createInitialState(): SlaVaultPersistedState {
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const currentMonth = todayIso.slice(0, 7);

  const contracts: CarrierContractRecord[] = [
    {
      id: 'cnt-btrc-01',
      contractRef: 'BTRC-NISP-2022-0419',
      counterpartyName: 'BTRC Nationwide ISP License & Spectrum Fee',
      category: 'BTRC / APNIC License',
      direction: 'Payable',
      contactPerson: 'Licensing & Regulatory Desk',
      contactPhone: '+880-2-9611111',
      contactEmail: 'licensing@btrc.gov.bd',
      scopeSummary: 'Nationwide ISP License Annual Renewal & 5.5% Revenue Share / 1% SOF Compliance',
      startDate: addDaysToIso(now, -342),
      expiryDate: addDaysToIso(now, 23),
      noticeLeadDays: 60,
      annualEscalationPct: 0,
      monthlyValueBdt: 85000,
      committedSlaPct: 0,
      sourceModule: 'Manual',
      notes: 'Requires audited quarterly revenue filing & BTRC Challan deposit 15 days prior.',
      updatedAt: now.toISOString(),
    },
    {
      id: 'cnt-apnic-02',
      contractRef: 'APNIC-AS138942-2026',
      counterpartyName: 'APNIC Annual ASN & IPv4 /22 + IPv6 /32 Membership',
      category: 'BTRC / APNIC License',
      direction: 'Payable',
      contactPerson: 'APNIC Member Services',
      contactPhone: '+61-7-3858-3100',
      contactEmail: 'billing@apnic.net',
      scopeSummary: 'Autonomous System AS138942, 103.148.220.0/22 & 2406:d400::/32 RPKI ROA Registry',
      startDate: addDaysToIso(now, -318),
      expiryDate: addDaysToIso(now, 47),
      noticeLeadDays: 45,
      annualEscalationPct: 3,
      monthlyValueBdt: 38500,
      committedSlaPct: 0,
      sourceModule: 'Manual',
      notes: 'Annual membership amortized monthly; wire transfer via BRAC Bank LC desk.',
      updatedAt: now.toISOString(),
    },
    {
      id: 'cnt-nttn-03',
      contractRef: 'NTTN-FAH-RING-2025',
      counterpartyName: 'Fiber@Home Ltd — Dhaka-Chattogram 100G NTTN Ring',
      category: 'Upstream IIG / NTTN',
      direction: 'Payable',
      contactPerson: 'Engr. Kamrul Hasan (Carrier Account)',
      contactPhone: '01711-009842',
      contactEmail: 'carrier.noc@fiberathome.net',
      scopeSummary: 'Protected 100G OTN Lambda + Mohakhali to Agrabad Dual-Path Metro Ring',
      startDate: addDaysToIso(now, -372),
      expiryDate: addDaysToIso(now, -7),
      noticeLeadDays: 30,
      annualEscalationPct: 0,
      monthlyValueBdt: 340000,
      committedSlaPct: 99.9,
      sourceModule: 'Manual',
      notes: 'Renewal addendum under review for 10% volume discount.',
      updatedAt: now.toISOString(),
    },
    {
      id: 'cnt-dia-04',
      contractRef: 'DIA-CORP-2026-108',
      counterpartyName: 'Apex Knitwear & Exports Ltd (Gazipur Factory)',
      category: 'Corporate DIA',
      direction: 'Receivable',
      contactPerson: 'Md. Tanvir Ahmed (Head of IT)',
      contactPhone: '01713-442190',
      contactEmail: 'it.ops@apexknitwear.com.bd',
      scopeSummary: '300 Mbps Dedicated 1:1 DIA + /29 Public IPv4 + Dual-Route Failover',
      startDate: addDaysToIso(now, -346),
      expiryDate: addDaysToIso(now, 19),
      noticeLeadDays: 30,
      annualEscalationPct: 5,
      monthlyValueBdt: 92000,
      committedSlaPct: 99.95,
      sourceModule: 'Manual',
      notes: 'Mission-critical ERP & SAP cloud link; strict 99.95% SLA rebate clause.',
      updatedAt: now.toISOString(),
    },
    {
      id: 'cnt-subisp-05',
      contractRef: 'WHL-SUBISP-2026-014',
      counterpartyName: 'SpeedWave Broadband (Mirpur & Pallabi Zone)',
      category: 'Wholesale Sub-ISP',
      direction: 'Receivable',
      contactPerson: 'Sajjad Hossain (Managing Partner)',
      contactPhone: '01819-554120',
      contactEmail: 'noc@speedwavebd.net',
      scopeSummary: '2.5 Gbps IIG + 6 Gbps BDIX + 8 Gbps GGC/FNA Cache via eBGP QinQ',
      startDate: addDaysToIso(now, -220),
      expiryDate: addDaysToIso(now, 145),
      noticeLeadDays: 45,
      annualEscalationPct: 0,
      monthlyValueBdt: 465000,
      committedSlaPct: 99.9,
      sourceModule: 'Manual',
      notes: 'Monthly auto-debit via Bank Asia EFT; 95th percentile burstable.',
      updatedAt: now.toISOString(),
    },
    {
      id: 'cnt-df-06',
      contractRef: 'DF-CORE-2026-009',
      counterpartyName: 'CityBank PLC — Motijheel DR to Mohakhali Core',
      category: 'Dark Fiber Lease',
      direction: 'Receivable',
      contactPerson: 'Farhana Rahman (VP Infrastructure)',
      contactPhone: '01755-881204',
      contactEmail: 'infra.network@citybankplc.com',
      scopeSummary: '4 Cores Single-Mode G.652D · 14.6 km Protected Ring · OTDR < 4.2 dB',
      startDate: addDaysToIso(now, -310),
      expiryDate: addDaysToIso(now, 55),
      noticeLeadDays: 60,
      annualEscalationPct: 4,
      monthlyValueBdt: 118000,
      committedSlaPct: 99.95,
      sourceModule: 'Manual',
      notes: 'Annual OTDR re-certification required before renewal sign-off.',
      updatedAt: now.toISOString(),
    },
  ];

  const totalMins = getMinutesInMonth(currentMonth);
  const sampleDowntime = 42;
  const sampleAchieved = Number((((totalMins - sampleDowntime) / totalMins) * 100).toFixed(4));
  const sampleCreditPct = computeTieredSlaCreditPct(99.95, sampleAchieved);
  const sampleCreditBdt = Math.round((92000 * sampleCreditPct) / 100);

  const evaluations: SlaEvaluationRecord[] = [
    {
      id: 'sla-ev-01',
      contractId: 'cnt-dia-04',
      contractRef: 'DIA-CORP-2026-108',
      counterpartyName: 'Apex Knitwear & Exports Ltd (Gazipur Factory)',
      category: 'Corporate DIA',
      billingMonth: currentMonth,
      totalMonthMinutes: totalMins,
      chargeableDowntimeMinutes: sampleDowntime,
      excludedDowntimeMinutes: 0,
      committedSlaPct: 99.95,
      achievedSlaPct: sampleAchieved,
      breached: sampleAchieved < 99.95,
      monthlyValueBdt: 92000,
      creditPct: sampleCreditPct,
      creditAmountBdt: sampleCreditBdt,
      netPayableBdt: 92000 - sampleCreditBdt,
      incidents: [
        {
          id: 'inc-seed-1',
          ticketRef: 'NOC-INC-8841',
          occurredAt: `${currentMonth}-06 14:20`,
          rootCause: 'NTTN Overhead / Underground Fiber Cut',
          durationMinutes: 42,
          forceMajeureExcluded: false,
        },
      ],
      evaluatedAt: now.toISOString(),
    },
  ];

  const auditLogs: ContractRenewalAuditEntry[] = [
    {
      id: 'aud-01',
      timestamp: now.toISOString(),
      contractRef: 'BTRC-NISP-2022-0419',
      counterpartyName: 'BTRC Nationwide ISP License & Spectrum Fee',
      action: 'Created',
      detail: 'Registered regulatory compliance schedule with 60-day pre-expiry reminder.',
    },
    {
      id: 'aud-02',
      timestamp: now.toISOString(),
      contractRef: 'DIA-CORP-2026-108',
      counterpartyName: 'Apex Knitwear & Exports Ltd (Gazipur Factory)',
      action: 'SLA Certified',
      detail: `Evaluated ${currentMonth} availability (${sampleAchieved.toFixed(3)}% vs 99.95% SLA) — Credit ${formatBdt(sampleCreditBdt)}.`,
    },
  ];

  return { contracts, evaluations, auditLogs };
}

function loadState(): SlaVaultPersistedState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<SlaVaultPersistedState>;
    if (!Array.isArray(parsed.contracts)) return createInitialState();
    return {
      contracts: parsed.contracts,
      evaluations: Array.isArray(parsed.evaluations) ? parsed.evaluations : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    };
  } catch {
    return createInitialState();
  }
}

function readCarrierModulesForSync(): CarrierContractRecord[] {
  if (typeof window === 'undefined') return [];
  const now = new Date();
  const nowIso = now.toISOString();
  const defaultStart = addDaysToIso(now, -180);
  const defaultExpiry = addDaysToIso(now, 185);
  const synced: CarrierContractRecord[] = [];

  // 1. Dark Fiber Core Leases
  try {
    const raw = window.localStorage.getItem(DARK_FIBER_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        leases?: Array<{
          id: string;
          clientName: string;
          startPop: string;
          endPop: string;
          coreNumbers?: number[];
          leasedDistanceKm?: number;
          monthlyRentBdt?: number;
          contractStart?: string;
          contractEnd?: string;
        }>;
      };
      (parsed.leases || []).forEach((lease) => {
        synced.push({
          id: `sync-df-${lease.id}`,
          externalKey: `df:${lease.id}`,
          contractRef: `DF-${lease.id.slice(-6).toUpperCase()}`,
          counterpartyName: lease.clientName || 'Dark Fiber Lessee',
          category: 'Dark Fiber Lease',
          direction: 'Receivable',
          contactPerson: 'Fiber Operations Desk',
          contactPhone: '+880-1700-000000',
          contactEmail: 'noc@client.bd',
          scopeSummary: `${lease.coreNumbers?.length || 1} Cores · ${lease.startPop} → ${lease.endPop} (${lease.leasedDistanceKm || 0} km)`,
          startDate: lease.contractStart || defaultStart,
          expiryDate: lease.contractEnd || defaultExpiry,
          noticeLeadDays: 45,
          annualEscalationPct: 3,
          monthlyValueBdt: Number(lease.monthlyRentBdt) || 0,
          committedSlaPct: 99.9,
          sourceModule: 'Dark Fiber',
          notes: 'Synced live from Dark Fiber & Core Leasing register.',
          updatedAt: nowIso,
        });
      });
    }
  } catch {
    // ignore malformed storage
  }

  // 2. PoP Colocation Racks
  try {
    const raw = window.localStorage.getItem(COLOCATION_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as {
        racks?: Array<{ id: string; popName: string; rackId: string }>;
        assignments?: Array<{
          id: string;
          rackRecordId: string;
          clientName: string;
          startU: number;
          endU: number;
          powerType: string;
          powerLoadKw: number;
          monthlyInvoiceBdt: number;
          createdAt?: string;
        }>;
      };
      const rackMap = new Map((parsed.racks || []).map((r) => [r.id, r]));
      (parsed.assignments || []).forEach((asgn) => {
        const rack = rackMap.get(asgn.rackRecordId);
        const start = asgn.createdAt ? asgn.createdAt.slice(0, 10) : defaultStart;
        synced.push({
          id: `sync-colo-${asgn.id}`,
          externalKey: `colo:${asgn.id}`,
          contractRef: `COLO-${(rack?.rackId || asgn.id.slice(-4)).toUpperCase()}`,
          counterpartyName: asgn.clientName || 'Colocation Tenant',
          category: 'PoP Colocation',
          direction: 'Receivable',
          contactPerson: 'Data Center Infra Lead',
          contactPhone: '+880-1700-000000',
          contactEmail: 'infra@tenant.bd',
          scopeSummary: `${rack?.popName || 'Core PoP'} · U${asgn.startU}–U${asgn.endU} · ${asgn.powerLoadKw} kW (${asgn.powerType})`,
          startDate: start,
          expiryDate: addMonthsToIso(start, 12),
          noticeLeadDays: 45,
          annualEscalationPct: 5,
          monthlyValueBdt: Number(asgn.monthlyInvoiceBdt) || 0,
          committedSlaPct: 99.95,
          sourceModule: 'PoP Colocation',
          notes: 'Synced live from PoP Colocation & 42U Rack register.',
          updatedAt: nowIso,
        });
      });
    }
  } catch {
    // ignore
  }

  // 3. Wholesale Sub-ISP Bandwidth
  try {
    const raw = window.localStorage.getItem(WHOLESALE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Array<{
        id: string;
        clientCode: string;
        name: string;
        contactPerson?: string;
        contactPhone?: string;
        contactEmail?: string;
        status?: string;
        iigMbps?: number;
        iigRateBdt?: number;
        bdixMbps?: number;
        bdixRateBdt?: number;
        cdnMbps?: number;
        cdnRateBdt?: number;
        createdAt?: string;
      }>;
      (Array.isArray(parsed) ? parsed : []).forEach((client) => {
        const mrc =
          (Number(client.iigMbps) || 0) * (Number(client.iigRateBdt) || 0) +
          (Number(client.bdixMbps) || 0) * (Number(client.bdixRateBdt) || 0) +
          (Number(client.cdnMbps) || 0) * (Number(client.cdnRateBdt) || 0);
        const start = client.createdAt ? client.createdAt.slice(0, 10) : defaultStart;
        synced.push({
          id: `sync-whl-${client.id}`,
          externalKey: `whl:${client.id}`,
          contractRef: client.clientCode || `WHL-${client.id.slice(-5).toUpperCase()}`,
          counterpartyName: client.name,
          category: 'Wholesale Sub-ISP',
          direction: 'Receivable',
          contactPerson: client.contactPerson || 'Sub-ISP Admin',
          contactPhone: client.contactPhone || '+880-1700-000000',
          contactEmail: client.contactEmail || 'noc@subisp.bd',
          scopeSummary: `${client.iigMbps || 0}M IIG · ${client.bdixMbps || 0}M BDIX · ${client.cdnMbps || 0}M CDN`,
          startDate: start,
          expiryDate: addMonthsToIso(start, 12),
          noticeLeadDays: 30,
          annualEscalationPct: 0,
          monthlyValueBdt: Math.round(mrc),
          committedSlaPct: 99.9,
          sourceModule: 'Wholesale Sub-ISP',
          notes: `Status: ${client.status || 'Active'} · Synced from Wholesale Sub-ISP Bandwidth.`,
          updatedAt: nowIso,
        });
      });
    }
  } catch {
    // ignore
  }

  // 4. Corporate DIA Active Circuits
  try {
    const raw = window.localStorage.getItem(CORPORATE_DIA_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Array<{
        id: string;
        leadCode: string;
        companyName: string;
        contactPerson?: string;
        bandwidthMbps?: number;
        publicIpBlock?: string;
        mrcBdt?: number;
        slaPct?: number;
        status?: string;
        createdAt?: string;
      }>;
      (Array.isArray(parsed) ? parsed : [])
        .filter((l) => l.status === 'Active')
        .forEach((lead) => {
          const start = lead.createdAt ? lead.createdAt.slice(0, 10) : defaultStart;
          synced.push({
            id: `sync-dia-${lead.id}`,
            externalKey: `dia:${lead.id}`,
            contractRef: lead.leadCode || `DIA-${lead.id.slice(-5).toUpperCase()}`,
            counterpartyName: lead.companyName,
            category: 'Corporate DIA',
            direction: 'Receivable',
            contactPerson: lead.contactPerson || 'Corporate IT Manager',
            contactPhone: '+880-1700-000000',
            contactEmail: 'it@corporate.bd',
            scopeSummary: `${lead.bandwidthMbps || 0} Mbps DIA · IP Block ${lead.publicIpBlock || '/29'}`,
            startDate: start,
            expiryDate: addMonthsToIso(start, 12),
            noticeLeadDays: 30,
            annualEscalationPct: 5,
            monthlyValueBdt: Number(lead.mrcBdt) || 0,
            committedSlaPct: Number(lead.slaPct) || 99.9,
            sourceModule: 'Corporate DIA',
            notes: 'Synced live from Active Corporate DIA connections.',
            updatedAt: nowIso,
          });
        });
    }
  } catch {
    // ignore
  }

  // 5. Upstream IIG & Cache Capacity Pool (Payable commitments)
  try {
    const raw = window.localStorage.getItem(UPSTREAM_POOL_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Array<{
        id: string;
        sourceCode: string;
        sourceName: string;
        category: string;
        totalCapacityGbps: number;
        unitCostPerGbpsBdt: number;
        status?: string;
      }>;
      (Array.isArray(parsed) ? parsed : [])
        .filter((s) => s.status !== 'Standby' && Number(s.unitCostPerGbpsBdt) > 0)
        .forEach((src) => {
          synced.push({
            id: `sync-up-${src.id}`,
            externalKey: `up:${src.id}`,
            contractRef: src.sourceCode || `UP-${src.id.slice(-4).toUpperCase()}`,
            counterpartyName: src.sourceName,
            category: 'Upstream IIG / NTTN',
            direction: 'Payable',
            contactPerson: 'Upstream Carrier NOC',
            contactPhone: '+880-1700-000000',
            contactEmail: 'carrier@upstream.bd',
            scopeSummary: `${src.totalCapacityGbps} Gbps ${src.category} @ ${formatBdt(src.unitCostPerGbpsBdt)}/Gbps`,
            startDate: defaultStart,
            expiryDate: defaultExpiry,
            noticeLeadDays: 60,
            annualEscalationPct: 0,
            monthlyValueBdt: Math.round(src.totalCapacityGbps * src.unitCostPerGbpsBdt),
            committedSlaPct: 99.95,
            sourceModule: 'Upstream Pool',
            notes: 'Synced live from Upstream IIG & Cache Capacity Pool.',
            updatedAt: nowIso,
          });
        });
    }
  } catch {
    // ignore
  }

  return synced;
}

export const SlaContractVaultModule: React.FC<SlaContractVaultModuleProps> = ({
  ispProfile,
  companyName,
  onNotify,
}) => {
  const brandName = companyName || ispProfile?.companyName || 'Alo Communications';
  const [state, setState] = useState<SlaVaultPersistedState>(() => loadState());
  const [activeTab, setActiveTab] = useState<VaultTab>('contracts');

  // Contract Register filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<ContractCategory | 'ALL'>('ALL');
  const [directionFilter, setDirectionFilter] = useState<ContractDirection | 'ALL'>('ALL');
  const [urgencyFilter, setUrgencyFilter] = useState<UrgencyFilter>('ALL');

  // Create / Edit Contract Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingContract, setEditingContract] = useState<CarrierContractRecord | null>(null);
  const [formRef, setFormRef] = useState('');
  const [formCounterparty, setFormCounterparty] = useState('');
  const [formCategory, setFormCategory] = useState<ContractCategory>('Corporate DIA');
  const [formDirection, setFormDirection] = useState<ContractDirection>('Receivable');
  const [formContactPerson, setFormContactPerson] = useState('');
  const [formContactPhone, setFormContactPhone] = useState('');
  const [formContactEmail, setFormContactEmail] = useState('');
  const [formScope, setFormScope] = useState('');
  const [formStartDate, setFormStartDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [formExpiryDate, setFormExpiryDate] = useState(() =>
    addMonthsToIso(new Date().toISOString().slice(0, 10), 12)
  );
  const [formNoticeDays, setFormNoticeDays] = useState('30');
  const [formEscalationPct, setFormEscalationPct] = useState('0');
  const [formMonthlyValue, setFormMonthlyValue] = useState('50000');
  const [formSlaPct, setFormSlaPct] = useState('99.9');
  const [formNotes, setFormNotes] = useState('');

  // Renew Contract Modal
  const [renewTarget, setRenewTarget] = useState<CarrierContractRecord | null>(null);
  const [renewMonths, setRenewMonths] = useState('12');
  const [renewEscalationPct, setRenewEscalationPct] = useState('0');
  const [renewNote, setRenewNote] = useState('Annual agreement renewed with updated schedule');

  // Renewal Reminder Notice Modal
  const [noticeTarget, setNoticeTarget] = useState<CarrierContractRecord | null>(null);
  const [noticeLang, setNoticeLang] = useState<'bn' | 'en'>('bn');
  const [copiedNotice, setCopiedNotice] = useState(false);

  // SLA Engine state
  const [selectedContractId, setSelectedContractId] = useState<string>(() => {
    const initial = loadState().contracts.find((c) => c.committedSlaPct > 0);
    return initial?.id || '';
  });
  const [slaMonth, setSlaMonth] = useState<string>(() => new Date().toISOString().slice(0, 7));
  const [slaIncidents, setSlaIncidents] = useState<SlaOutageIncident[]>([
    {
      id: 'inc-draft-1',
      ticketRef: 'NOC-INC-9024',
      occurredAt: `${new Date().toISOString().slice(0, 7)}-08 11:15`,
      rootCause: 'NTTN Overhead / Underground Fiber Cut',
      durationMinutes: 28,
      forceMajeureExcluded: false,
    },
  ]);
  const [newIncTicket, setNewIncTicket] = useState('');
  const [newIncDate, setNewIncDate] = useState(
    () => `${new Date().toISOString().slice(0, 10)} 15:00`
  );
  const [newIncCause, setNewIncCause] = useState(OUTAGE_CAUSE_PRESETS[0]);
  const [newIncMinutes, setNewIncMinutes] = useState('15');
  const [newIncForceMajeure, setNewIncForceMajeure] = useState(false);
  const [customCreditOverride, setCustomCreditOverride] = useState<string>('');

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage quota errors
    }
  }, [state]);

  // Keep SLA selected contract valid if contracts change
  useEffect(() => {
    if (!selectedContractId || !state.contracts.some((c) => c.id === selectedContractId)) {
      const firstSla = state.contracts.find((c) => c.committedSlaPct > 0) || state.contracts[0];
      if (firstSla) setSelectedContractId(firstSla.id);
    }
  }, [selectedContractId, state.contracts]);

  const portfolioStats = useMemo(() => {
    let receivableMonthly = 0;
    let payableMonthly = 0;
    let expiredCount = 0;
    let expiringSoonCount = 0;
    let expiringSoonValue = 0;

    state.contracts.forEach((c) => {
      if (c.direction === 'Receivable') receivableMonthly += c.monthlyValueBdt;
      else payableMonthly += c.monthlyValueBdt;

      const dLeft = daysUntilExpiry(c.expiryDate);
      if (dLeft < 0) expiredCount += 1;
      else if (dLeft <= 60) {
        expiringSoonCount += 1;
        expiringSoonValue += c.monthlyValueBdt;
      }
    });

    const totalRebateExposure = state.evaluations.reduce((sum, ev) => sum + ev.creditAmountBdt, 0);
    const avgAchievedSla =
      state.evaluations.length > 0
        ? state.evaluations.reduce((sum, ev) => sum + ev.achievedSlaPct, 0) /
          state.evaluations.length
        : 99.95;

    return {
      totalContracts: state.contracts.length,
      receivableMonthly,
      payableMonthly,
      expiredCount,
      expiringSoonCount,
      expiringSoonValue,
      totalRebateExposure,
      avgAchievedSla,
    };
  }, [state.contracts, state.evaluations]);

  const filteredContracts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.contracts
      .filter((c) => {
        if (categoryFilter !== 'ALL' && c.category !== categoryFilter) return false;
        if (directionFilter !== 'ALL' && c.direction !== directionFilter) return false;
        const dLeft = daysUntilExpiry(c.expiryDate);
        if (urgencyFilter === 'EXPIRED' && dLeft >= 0) return false;
        if (urgencyFilter === 'URGENT_30' && (dLeft < 0 || dLeft > 30)) return false;
        if (urgencyFilter === 'UPCOMING_60' && (dLeft < 31 || dLeft > 60)) return false;
        if (urgencyFilter === 'HEALTHY' && dLeft <= 60) return false;
        if (q) {
          const hay =
            `${c.contractRef} ${c.counterpartyName} ${c.category} ${c.scopeSummary} ${c.contactPerson} ${c.sourceModule}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .sort((a, b) => daysUntilExpiry(a.expiryDate) - daysUntilExpiry(b.expiryDate));
  }, [state.contracts, searchQuery, categoryFilter, directionFilter, urgencyFilter]);

  const selectedSlaContract = useMemo(
    () => state.contracts.find((c) => c.id === selectedContractId) || null,
    [state.contracts, selectedContractId]
  );

  const liveSlaMath = useMemo(() => {
    const totalMonthMinutes = getMinutesInMonth(slaMonth);
    const chargeableDowntimeMinutes = slaIncidents
      .filter((i) => !i.forceMajeureExcluded)
      .reduce((sum, i) => sum + Math.max(0, Number(i.durationMinutes) || 0), 0);
    const excludedDowntimeMinutes = slaIncidents
      .filter((i) => i.forceMajeureExcluded)
      .reduce((sum, i) => sum + Math.max(0, Number(i.durationMinutes) || 0), 0);

    const achievedSlaPct = Math.max(
      0,
      Number((((totalMonthMinutes - chargeableDowntimeMinutes) / totalMonthMinutes) * 100).toFixed(4))
    );
    const committedSlaPct = selectedSlaContract?.committedSlaPct || 99.9;
    const allowedDowntimeBudgetMins = Number(
      (((100 - committedSlaPct) / 100) * totalMonthMinutes).toFixed(1)
    );
    const breachExcessMins = Math.max(
      0,
      Number((chargeableDowntimeMinutes - allowedDowntimeBudgetMins).toFixed(1))
    );
    const breached = committedSlaPct > 0 && achievedSlaPct < committedSlaPct;
    const autoCreditPct = computeTieredSlaCreditPct(committedSlaPct, achievedSlaPct);
    const parsedOverride =
      customCreditOverride.trim() !== '' && Number.isFinite(Number(customCreditOverride))
        ? Math.max(0, Math.min(100, Number(customCreditOverride)))
        : null;
    const creditPct = parsedOverride !== null ? parsedOverride : autoCreditPct;
    const monthlyValueBdt = selectedSlaContract?.monthlyValueBdt || 0;
    const creditAmountBdt = Math.round((monthlyValueBdt * creditPct) / 100);
    const netPayableBdt = Math.max(0, monthlyValueBdt - creditAmountBdt);

    return {
      totalMonthMinutes,
      chargeableDowntimeMinutes,
      excludedDowntimeMinutes,
      achievedSlaPct,
      committedSlaPct,
      allowedDowntimeBudgetMins,
      breachExcessMins,
      breached,
      autoCreditPct,
      creditPct,
      monthlyValueBdt,
      creditAmountBdt,
      netPayableBdt,
    };
  }, [slaMonth, slaIncidents, selectedSlaContract, customCreditOverride]);

  const appendAudit = (
    prev: SlaVaultPersistedState,
    entry: Omit<ContractRenewalAuditEntry, 'id' | 'timestamp'>
  ): ContractRenewalAuditEntry[] => [
    {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      ...entry,
    },
    ...prev.auditLogs.slice(0, 149),
  ];

  const handleSyncFromCarrierModules = () => {
    const incoming = readCarrierModulesForSync();
    if (incoming.length === 0) {
      onNotify?.(
        'No saved records found in Dark Fiber, Colocation, Wholesale, Corporate DIA, or Upstream Pool yet.',
        'error'
      );
      return;
    }

    let added = 0;
    let updated = 0;

    setState((prev) => {
      const nextContracts = [...prev.contracts];
      incoming.forEach((inc) => {
        const idx = nextContracts.findIndex((c) => c.externalKey && c.externalKey === inc.externalKey);
        if (idx >= 0) {
          // Preserve manual expiry date / escalation edits while refreshing scope & monthly value
          nextContracts[idx] = {
            ...nextContracts[idx],
            counterpartyName: inc.counterpartyName,
            scopeSummary: inc.scopeSummary,
            monthlyValueBdt: inc.monthlyValueBdt,
            committedSlaPct: inc.committedSlaPct,
            updatedAt: inc.updatedAt,
          };
          updated += 1;
        } else {
          nextContracts.push(inc);
          added += 1;
        }
      });

      return {
        ...prev,
        contracts: nextContracts,
        auditLogs: appendAudit(prev, {
          contractRef: 'MULTI-MODULE-SYNC',
          counterpartyName: 'Carrier & FTTx Modules',
          action: 'Synced',
          detail: `Synced live carrier records (${added} added, ${updated} refreshed across Dark Fiber, Colocation, Wholesale, Corporate DIA & Upstream Pool).`,
        }),
      };
    });

    onNotify?.(`Synced carrier contracts (${added} new, ${updated} updated).`, 'success');
  };

  const openAddModal = () => {
    setEditingContract(null);
    const today = new Date().toISOString().slice(0, 10);
    setFormRef(`CNT-${new Date().getFullYear()}-${String(state.contracts.length + 101)}`);
    setFormCounterparty('');
    setFormCategory('Corporate DIA');
    setFormDirection('Receivable');
    setFormContactPerson('');
    setFormContactPhone('');
    setFormContactEmail('');
    setFormScope('');
    setFormStartDate(today);
    setFormExpiryDate(addMonthsToIso(today, 12));
    setFormNoticeDays('30');
    setFormEscalationPct('5');
    setFormMonthlyValue('60000');
    setFormSlaPct('99.9');
    setFormNotes('');
    setModalOpen(true);
  };

  const openEditModal = (contract: CarrierContractRecord) => {
    setEditingContract(contract);
    setFormRef(contract.contractRef);
    setFormCounterparty(contract.counterpartyName);
    setFormCategory(contract.category);
    setFormDirection(contract.direction);
    setFormContactPerson(contract.contactPerson);
    setFormContactPhone(contract.contactPhone);
    setFormContactEmail(contract.contactEmail);
    setFormScope(contract.scopeSummary);
    setFormStartDate(contract.startDate);
    setFormExpiryDate(contract.expiryDate);
    setFormNoticeDays(String(contract.noticeLeadDays));
    setFormEscalationPct(String(contract.annualEscalationPct));
    setFormMonthlyValue(String(contract.monthlyValueBdt));
    setFormSlaPct(String(contract.committedSlaPct));
    setFormNotes(contract.notes);
    setModalOpen(true);
  };

  const handleSaveContract = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formCounterparty.trim() || !formRef.trim()) {
      onNotify?.('Contract Reference and Counterparty Name are required.', 'error');
      return;
    }

    const monthlyVal = Math.max(0, Number(formMonthlyValue) || 0);
    const slaVal = Math.max(0, Math.min(100, Number(formSlaPct) || 0));
    const noticeVal = Math.max(1, Number(formNoticeDays) || 30);
    const escVal = Math.max(0, Math.min(50, Number(formEscalationPct) || 0));
    const nowIso = new Date().toISOString();

    if (editingContract) {
      setState((prev) => ({
        ...prev,
        contracts: prev.contracts.map((c) =>
          c.id === editingContract.id
            ? {
                ...c,
                contractRef: formRef.trim(),
                counterpartyName: formCounterparty.trim(),
                category: formCategory,
                direction: formDirection,
                contactPerson: formContactPerson.trim() || 'Authorized Contact',
                contactPhone: formContactPhone.trim() || 'N/A',
                contactEmail: formContactEmail.trim() || 'N/A',
                scopeSummary: formScope.trim() || `${formCategory} Agreement`,
                startDate: formStartDate,
                expiryDate: formExpiryDate,
                noticeLeadDays: noticeVal,
                annualEscalationPct: escVal,
                monthlyValueBdt: monthlyVal,
                committedSlaPct: slaVal,
                notes: formNotes.trim(),
                updatedAt: nowIso,
              }
            : c
        ),
        auditLogs: appendAudit(prev, {
          contractRef: formRef.trim(),
          counterpartyName: formCounterparty.trim(),
          action: 'Updated',
          detail: `Updated terms (${formatBdt(monthlyVal)}/mo, expiry ${formExpiryDate}, SLA ${slaVal > 0 ? `${slaVal}%` : 'N/A'}).`,
        }),
      }));
      onNotify?.(`Updated contract ${formRef.trim()}.`, 'success');
    } else {
      const created: CarrierContractRecord = {
        id: `cnt-${Date.now()}`,
        contractRef: formRef.trim(),
        counterpartyName: formCounterparty.trim(),
        category: formCategory,
        direction: formDirection,
        contactPerson: formContactPerson.trim() || 'Authorized Contact',
        contactPhone: formContactPhone.trim() || 'N/A',
        contactEmail: formContactEmail.trim() || 'N/A',
        scopeSummary: formScope.trim() || `${formCategory} Agreement`,
        startDate: formStartDate,
        expiryDate: formExpiryDate,
        noticeLeadDays: noticeVal,
        annualEscalationPct: escVal,
        monthlyValueBdt: monthlyVal,
        committedSlaPct: slaVal,
        sourceModule: 'Manual',
        notes: formNotes.trim(),
        updatedAt: nowIso,
      };
      setState((prev) => ({
        ...prev,
        contracts: [created, ...prev.contracts],
        auditLogs: appendAudit(prev, {
          contractRef: created.contractRef,
          counterpartyName: created.counterpartyName,
          action: 'Created',
          detail: `Registered ${created.category} (${created.direction}) at ${formatBdt(created.monthlyValueBdt)}/mo, expires ${created.expiryDate}.`,
        }),
      }));
      onNotify?.(`Added contract ${created.contractRef}.`, 'success');
    }

    setModalOpen(false);
  };

  const handleDeleteContract = (contract: CarrierContractRecord) => {
    setState((prev) => ({
      ...prev,
      contracts: prev.contracts.filter((c) => c.id !== contract.id),
      auditLogs: appendAudit(prev, {
        contractRef: contract.contractRef,
        counterpartyName: contract.counterpartyName,
        action: 'Updated',
        detail: 'Removed contract from active renewal vault.',
      }),
    }));
    onNotify?.(`Removed ${contract.contractRef} from contract vault.`, 'success');
  };

  const openRenewModal = (contract: CarrierContractRecord) => {
    setRenewTarget(contract);
    setRenewMonths('12');
    setRenewEscalationPct(String(contract.annualEscalationPct));
    setRenewNote('Renewed for next billing term with mutual consent');
  };

  const handleConfirmRenew = (e: React.FormEvent) => {
    e.preventDefault();
    if (!renewTarget) return;
    const months = Math.max(1, Number(renewMonths) || 12);
    const escPct = Math.max(-20, Math.min(50, Number(renewEscalationPct) || 0));
    const baseExpiry =
      daysUntilExpiry(renewTarget.expiryDate) < 0
        ? new Date().toISOString().slice(0, 10)
        : renewTarget.expiryDate;
    const nextExpiry = addMonthsToIso(baseExpiry, months);
    const nextMonthlyValue = Math.round(renewTarget.monthlyValueBdt * (1 + escPct / 100));

    setState((prev) => ({
      ...prev,
      contracts: prev.contracts.map((c) =>
        c.id === renewTarget.id
          ? {
              ...c,
              startDate: baseExpiry,
              expiryDate: nextExpiry,
              monthlyValueBdt: nextMonthlyValue,
              updatedAt: new Date().toISOString(),
            }
          : c
      ),
      auditLogs: appendAudit(prev, {
        contractRef: renewTarget.contractRef,
        counterpartyName: renewTarget.counterpartyName,
        action: 'Renewed',
        detail: `Extended by ${months} months until ${nextExpiry} (${escPct >= 0 ? '+' : ''}${escPct}% adjustment: ${formatBdt(renewTarget.monthlyValueBdt)} → ${formatBdt(nextMonthlyValue)}/mo). ${renewNote.trim()}`,
      }),
    }));

    onNotify?.(
      `Renewed ${renewTarget.contractRef} through ${nextExpiry} (${formatBdt(nextMonthlyValue)}/mo).`,
      'success'
    );
    setRenewTarget(null);
  };

  const buildNoticeText = (contract: CarrierContractRecord, lang: 'bn' | 'en'): string => {
    const dLeft = daysUntilExpiry(contract.expiryDate);
    const urgencyLineBn =
      dLeft < 0
        ? `উক্ত চুক্তির মেয়াদ ${Math.abs(dLeft)} দিন পূর্বে (${contract.expiryDate}) উত্তীর্ণ হয়েছে।`
        : `উক্ত চুক্তির মেয়াদ আগামী ${dLeft} দিনের মধ্যে (${contract.expiryDate}) শেষ হতে যাচ্ছে।`;
    const urgencyLineEn =
      dLeft < 0
        ? `This agreement expired ${Math.abs(dLeft)} days ago on ${contract.expiryDate}.`
        : `This agreement is scheduled to expire in ${dLeft} days on ${contract.expiryDate}.`;

    if (lang === 'bn') {
      return [
        `সম্মানিত ${contract.contactPerson},`,
        `${contract.counterpartyName}`,
        ``,
        `শুভেচ্ছা জানবেন। ${brandName}-এর পক্ষ থেকে অবগতির জন্য জানানো যাচ্ছে যে, আমাদের ${contract.category} চুক্তি (Ref: ${contract.contractRef}) — "${contract.scopeSummary}"-এর নবায়ন সময় ঘনিয়ে এসেছে।`,
        `${urgencyLineBn}`,
        ``,
        `বর্তমান মাসিক চার্জ: ${formatBdt(contract.monthlyValueBdt)} / মাস`,
        contract.committedSlaPct > 0 ? `প্রতিশ্রুত SLA: ${contract.committedSlaPct}%` : '',
        ``,
        `নিরবচ্ছিন্ন সেবা অব্যাহত রাখতে অনুগ্রহ করে আগামী ৭ কার্যদিবসের মধ্যে চুক্তি নবায়ন নিশ্চিত করার অনুরোধ রইলো।`,
        ``,
        `ধন্যবাদান্তে,`,
        `${brandName} · Carrier & Billing Operations`,
        ispProfile?.hotline ? `হটলাইন: ${ispProfile.hotline}` : '',
      ]
        .filter(Boolean)
        .join('\n');
    }

    return [
      `Dear ${contract.contactPerson},`,
      `${contract.counterpartyName}`,
      ``,
      `This is a formal renewal reminder from ${brandName} regarding your ${contract.category} agreement (Ref: ${contract.contractRef}) covering "${contract.scopeSummary}".`,
      `${urgencyLineEn}`,
      ``,
      `Current Monthly Recurring Value: ${formatBdt(contract.monthlyValueBdt)} / month`,
      contract.committedSlaPct > 0 ? `Committed SLA Target: ${contract.committedSlaPct}%` : '',
      contract.annualEscalationPct > 0
        ? `Scheduled Renewal Adjustment: +${contract.annualEscalationPct}%`
        : '',
      ``,
      `Please confirm renewal terms within 7 business days to avoid any service or billing interruption.`,
      ``,
      `Best regards,`,
      `${brandName} · Carrier & Contract Operations`,
      ispProfile?.supportEmail ? `Email: ${ispProfile.supportEmail}` : '',
      ispProfile?.hotline ? `Hotline: ${ispProfile.hotline}` : '',
    ]
      .filter(Boolean)
      .join('\n');
  };

  const handleCopyNotice = async () => {
    if (!noticeTarget) return;
    const text = buildNoticeText(noticeTarget, noticeLang);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedNotice(true);
      setTimeout(() => setCopiedNotice(false), 1800);
      setState((prev) => ({
        ...prev,
        auditLogs: appendAudit(prev, {
          contractRef: noticeTarget.contractRef,
          counterpartyName: noticeTarget.counterpartyName,
          action: 'Notice Copied',
          detail: `Copied ${noticeLang === 'bn' ? 'Bengali' : 'English'} WhatsApp/Email renewal reminder.`,
        }),
      }));
      onNotify?.('Renewal notice copied to clipboard.', 'success');
    } catch {
      onNotify?.('Clipboard access blocked by browser.', 'error');
    }
  };

  const handleAddIncident = (e: React.FormEvent) => {
    e.preventDefault();
    const mins = Math.max(1, Number(newIncMinutes) || 0);
    const created: SlaOutageIncident = {
      id: `inc-${Date.now()}`,
      ticketRef: newIncTicket.trim() || `NOC-INC-${Math.floor(1000 + Math.random() * 9000)}`,
      occurredAt: newIncDate.trim() || `${slaMonth}-10 12:00`,
      rootCause: newIncCause.trim() || 'Network Outage',
      durationMinutes: mins,
      forceMajeureExcluded: newIncForceMajeure,
    };
    setSlaIncidents((prev) => [created, ...prev]);
    setNewIncTicket('');
    setNewIncMinutes('15');
    setNewIncForceMajeure(false);
  };

  const handleSaveEvaluation = (): SlaEvaluationRecord | null => {
    if (!selectedSlaContract) {
      onNotify?.('Please select a contract first.', 'error');
      return null;
    }
    const record: SlaEvaluationRecord = {
      id: `sla-${Date.now()}`,
      contractId: selectedSlaContract.id,
      contractRef: selectedSlaContract.contractRef,
      counterpartyName: selectedSlaContract.counterpartyName,
      category: selectedSlaContract.category,
      billingMonth: slaMonth,
      totalMonthMinutes: liveSlaMath.totalMonthMinutes,
      chargeableDowntimeMinutes: liveSlaMath.chargeableDowntimeMinutes,
      excludedDowntimeMinutes: liveSlaMath.excludedDowntimeMinutes,
      committedSlaPct: liveSlaMath.committedSlaPct,
      achievedSlaPct: liveSlaMath.achievedSlaPct,
      breached: liveSlaMath.breached,
      monthlyValueBdt: liveSlaMath.monthlyValueBdt,
      creditPct: liveSlaMath.creditPct,
      creditAmountBdt: liveSlaMath.creditAmountBdt,
      netPayableBdt: liveSlaMath.netPayableBdt,
      incidents: [...slaIncidents],
      evaluatedAt: new Date().toISOString(),
    };

    setState((prev) => ({
      ...prev,
      evaluations: [record, ...prev.evaluations],
      auditLogs: appendAudit(prev, {
        contractRef: record.contractRef,
        counterpartyName: record.counterpartyName,
        action: 'SLA Certified',
        detail: `${record.billingMonth} SLA ${record.achievedSlaPct.toFixed(3)}% vs ${record.committedSlaPct}% (${record.breached ? `Credit ${record.creditPct}% = ${formatBdt(record.creditAmountBdt)}` : 'Compliant · No Credit'}).`,
      }),
    }));
    onNotify?.(
      `Saved ${record.billingMonth} SLA evaluation for ${record.counterpartyName}.`,
      'success'
    );
    return record;
  };

  const handleDownloadSlaCertificatePdf = (ev?: SlaEvaluationRecord) => {
    const target: SlaEvaluationRecord | null =
      ev ||
      (selectedSlaContract
        ? {
            id: `sla-preview-${Date.now()}`,
            contractId: selectedSlaContract.id,
            contractRef: selectedSlaContract.contractRef,
            counterpartyName: selectedSlaContract.counterpartyName,
            category: selectedSlaContract.category,
            billingMonth: slaMonth,
            totalMonthMinutes: liveSlaMath.totalMonthMinutes,
            chargeableDowntimeMinutes: liveSlaMath.chargeableDowntimeMinutes,
            excludedDowntimeMinutes: liveSlaMath.excludedDowntimeMinutes,
            committedSlaPct: liveSlaMath.committedSlaPct,
            achievedSlaPct: liveSlaMath.achievedSlaPct,
            breached: liveSlaMath.breached,
            monthlyValueBdt: liveSlaMath.monthlyValueBdt,
            creditPct: liveSlaMath.creditPct,
            creditAmountBdt: liveSlaMath.creditAmountBdt,
            netPayableBdt: liveSlaMath.netPayableBdt,
            incidents: [...slaIncidents],
            evaluatedAt: new Date().toISOString(),
          }
        : null);

    if (!target) {
      onNotify?.('Select a contract to generate the SLA Certificate PDF.', 'error');
      return;
    }

    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 34, 'F');

    doc.setTextColor(248, 250, 252);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(16);
    doc.text(brandName.toUpperCase(), 14, 14);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(148, 163, 184);
    doc.text('MONTHLY SLA COMPLIANCE & SERVICE CREDIT CERTIFICATE', 14, 21);
    doc.text(
      `Billing Period: ${target.billingMonth}  |  Issued: ${new Date().toISOString().slice(0, 10)}`,
      14,
      27
    );

    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('1. Agreement & Circuit Identification', 14, 44);

    autoTable(doc, {
      startY: 47,
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 2.5 },
      headStyles: { fillColor: [30, 41, 59], textColor: [248, 250, 252] },
      head: [['Field', 'Specification']],
      body: [
        ['Contract Reference', target.contractRef],
        ['Client / Counterparty', target.counterpartyName],
        ['Service Category', target.category],
        ['Committed Monthly SLA', `${target.committedSlaPct.toFixed(2)}%`],
        ['Achieved Monthly Availability', `${target.achievedSlaPct.toFixed(4)}%`],
        [
          'Compliance Verdict',
          target.breached ? 'BREACHED — SLA CREDIT APPLICABLE' : 'COMPLIANT — WITHIN SLA TARGET',
        ],
      ],
    });

    const afterSummaryY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 105) + 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('2. Recorded Outage Incident Log', 14, afterSummaryY);

    autoTable(doc, {
      startY: afterSummaryY + 3,
      theme: 'striped',
      styles: { fontSize: 8.5, cellPadding: 2.5 },
      headStyles: { fillColor: [30, 41, 59], textColor: [248, 250, 252] },
      head: [['Ticket Ref', 'Timestamp', 'Root Cause', 'Duration (Min)', 'Classification']],
      body:
        target.incidents.length > 0
          ? target.incidents.map((inc) => [
              inc.ticketRef,
              inc.occurredAt,
              inc.rootCause,
              String(inc.durationMinutes),
              inc.forceMajeureExcluded ? 'Force Majeure (Excluded)' : 'Chargeable SLA Outage',
            ])
          : [['—', '—', 'Zero unplanned outages recorded during billing period', '0', 'Nominal']],
    });

    const afterIncY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 160) + 8;
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(11);
    doc.text('3. Financial SLA Credit Settlement', 14, afterIncY);

    autoTable(doc, {
      startY: afterIncY + 3,
      theme: 'grid',
      styles: { fontSize: 9, cellPadding: 2.5 },
      headStyles: { fillColor: [15, 23, 42], textColor: [248, 250, 252] },
      head: [['Metric', 'Value']],
      body: [
        ['Total Calendar Minutes in Month', `${target.totalMonthMinutes.toLocaleString()} mins`],
        ['Chargeable Unplanned Downtime', `${target.chargeableDowntimeMinutes} mins`],
        ['Excluded Force Majeure Downtime', `${target.excludedDowntimeMinutes} mins`],
        ['Monthly Recurring Charge (MRC)', `BDT ${target.monthlyValueBdt.toLocaleString()}`],
        ['Applicable SLA Rebate Tier', `${target.creditPct}%`],
        ['SLA Credit Rebate Amount', `BDT ${target.creditAmountBdt.toLocaleString()}`],
        ['Net Adjusted Payable Invoice', `BDT ${target.netPayableBdt.toLocaleString()}`],
      ],
    });

    const signY =
      ((doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY || 225) + 18;
    if (signY < 275) {
      doc.setDrawColor(148, 163, 184);
      doc.line(14, signY, 78, signY);
      doc.line(132, signY, 196, signY);
      doc.setFontSize(8.5);
      doc.setFont('helvetica', 'normal');
      doc.text('Head of NOC & Carrier Operations', 14, signY + 5);
      doc.text('Client Authorized Signatory', 132, signY + 5);
    }

    doc.save(`SLA_Certificate_${target.contractRef}_${target.billingMonth}.pdf`);
    onNotify?.(`Downloaded SLA Compliance Certificate PDF for ${target.contractRef}.`, 'success');
  };

  const handleExportContractsCsv = () => {
    const headers = [
      'Contract Ref',
      'Counterparty',
      'Category',
      'Direction',
      'Start Date',
      'Expiry Date',
      'Days Remaining',
      'Monthly Value (BDT)',
      'Committed SLA (%)',
      'Escalation (%)',
      'Source Module',
      'Contact Person',
      'Contact Phone',
    ];
    const rows = state.contracts.map((c) => [
      c.contractRef,
      c.counterpartyName,
      c.category,
      c.direction,
      c.startDate,
      c.expiryDate,
      String(daysUntilExpiry(c.expiryDate)),
      String(c.monthlyValueBdt),
      c.committedSlaPct > 0 ? String(c.committedSlaPct) : 'N/A',
      String(c.annualEscalationPct),
      c.sourceModule,
      c.contactPerson,
      c.contactPhone,
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((cell) => `"${String(cell).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `carrier_contracts_sla_vault_${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('Exported Master Contract Register CSV.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header Bar */}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-400">
            Carrier Operations · Contracts, Licenses &amp; SLA Governance
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            Contract Renewal, SLA Credit &amp; Expiry Vault
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Track Dark Fiber, Colocation, Wholesale Sub-ISP, Corporate DIA, Upstream NTTN/IIG, and
            BTRC/APNIC renewals in one ledger with automated SLA downtime credit calculations and
            PDF compliance certificates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleSyncFromCarrierModules}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-cyan-500/60 hover:text-cyan-200"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            Sync Carrier Modules
          </button>
          <button
            type="button"
            onClick={handleExportContractsCsv}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openAddModal}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" />
            Add Contract / License
          </button>
        </div>
      </div>

      {/* 4-Column KPI Summary Strip (Single Elevation, Hairline Dividers) */}
      <div className="grid grid-cols-1 divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-900/75 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Active Contracts &amp; Monthly MRC</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {formatBdt(portfolioStats.receivableMonthly)}
          </div>
          <div className="mt-1.5 flex items-center gap-2 text-xs text-slate-400 tabular-nums">
            <span>{portfolioStats.totalContracts} total</span>
            <span aria-hidden="true">·</span>
            <span>Payables {formatBdt(portfolioStats.payableMonthly)}/mo</span>
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Expiring Within 60 Days</div>
          <div className="mt-2 font-mono text-2xl font-bold text-amber-400 tabular-nums">
            {portfolioStats.expiringSoonCount} Agreements
          </div>
          <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
            Monthly exposure {formatBdt(portfolioStats.expiringSoonValue)}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Overdue / Expired Renewals</div>
          <div
            className={`mt-2 font-mono text-2xl font-bold tabular-nums ${
              portfolioStats.expiredCount > 0 ? 'text-rose-400' : 'text-emerald-400'
            }`}
          >
            {portfolioStats.expiredCount} Overdue
          </div>
          <div className="mt-1.5 text-xs text-slate-400">
            {portfolioStats.expiredCount > 0
              ? 'Immediate renewal sign-off required'
              : 'All agreements currently valid'}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Portfolio SLA &amp; Credit Exposure</div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-400 tabular-nums">
            {portfolioStats.avgAchievedSla.toFixed(3)}%
          </div>
          <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
            Logged SLA Credits: {formatBdt(portfolioStats.totalRebateExposure)}
          </div>
        </div>
      </div>

      {/* Segmented Navigation Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
          <button
            type="button"
            onClick={() => setActiveTab('contracts')}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'contracts'
                ? 'bg-slate-800 text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <CalendarClock className="h-3.5 w-3.5" />
            Contract &amp; Renewal Register ({state.contracts.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('sla-engine')}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'sla-engine'
                ? 'bg-slate-800 text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" />
            SLA Credit Calculator &amp; Certificate
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('audit-log')}
            className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
              activeTab === 'audit-log'
                ? 'bg-slate-800 text-cyan-300'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <History className="h-3.5 w-3.5" />
            Renewal Audit Trail ({state.auditLogs.length})
          </button>
        </div>
      </div>

      {/* TAB 1: MASTER CONTRACT & RENEWAL REGISTER */}
      {activeTab === 'contracts' && (
        <div className="space-y-4">
          {/* Filter Toolbar */}
          <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search contract ref, client, NTTN, BTRC, scope..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={categoryFilter}
                onChange={(e) => setCategoryFilter(e.target.value as ContractCategory | 'ALL')}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
              >
                <option value="ALL">All Categories</option>
                {CONTRACT_CATEGORIES.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                value={directionFilter}
                onChange={(e) => setDirectionFilter(e.target.value as ContractDirection | 'ALL')}
                className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
              >
                <option value="ALL">Receivable &amp; Payable</option>
                <option value="Receivable">Client Revenue (Receivable)</option>
                <option value="Payable">Vendor / Regulatory (Payable)</option>
              </select>

              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1">
                {(
                  [
                    { id: 'ALL', label: 'All' },
                    { id: 'EXPIRED', label: 'Overdue' },
                    { id: 'URGENT_30', label: '<= 30d' },
                    { id: 'UPCOMING_60', label: '31-60d' },
                    { id: 'HEALTHY', label: '> 60d' },
                  ] as Array<{ id: UrgencyFilter; label: string }>
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setUrgencyFilter(opt.id)}
                    className={`whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                      urgencyFilter === opt.id
                        ? 'bg-slate-800 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* High-Density Contract Table */}
          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/75">
            {filteredContracts.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
                <FileText className="h-8 w-8 text-slate-600" />
                <p className="mt-3 text-sm font-medium text-slate-200">
                  No contracts match your current filters
                </p>
                <p className="mt-1 text-xs text-slate-400">
                  Clear your search filters, sync records from your carrier modules, or register a
                  new contract.
                </p>
                <button
                  type="button"
                  onClick={openAddModal}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add First Contract
                </button>
              </div>
            ) : (
              <table className="w-full min-w-[1040px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                    <th className="px-4 py-3">Contract &amp; Counterparty</th>
                    <th className="px-4 py-3">Category · Flow</th>
                    <th className="px-4 py-3">Expiry &amp; Countdown</th>
                    <th className="px-4 py-3 text-right">Monthly Value</th>
                    <th className="px-4 py-3 text-right">SLA Target</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {filteredContracts.map((c) => {
                    const dLeft = daysUntilExpiry(c.expiryDate);
                    const isExpired = dLeft < 0;
                    const isUrgent = dLeft >= 0 && dLeft <= 30;
                    const isUpcoming = dLeft > 30 && dLeft <= 60;

                    return (
                      <tr
                        key={c.id}
                        className="transition-colors hover:bg-slate-800/40"
                      >
                        <td className="px-4 py-3.5 align-top">
                          <div className="font-semibold text-slate-100">{c.counterpartyName}</div>
                          <div className="mt-0.5 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400">
                            <span className="font-mono text-cyan-300">{c.contractRef}</span>
                            <span aria-hidden="true">·</span>
                            <span>{c.scopeSummary}</span>
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {c.contactPerson} · {c.contactPhone} · Source: {c.sourceModule}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top">
                          <div className="font-medium text-slate-200">{c.category}</div>
                          <div
                            className={`mt-0.5 text-[11px] font-medium ${
                              c.direction === 'Receivable' ? 'text-emerald-400' : 'text-amber-300'
                            }`}
                          >
                            {c.direction === 'Receivable'
                              ? 'Receivable (Revenue)'
                              : 'Payable (Cost / Fee)'}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 align-top font-mono tabular-nums">
                          <div className="text-slate-200">{c.expiryDate}</div>
                          <div
                            className={`mt-0.5 inline-flex items-center gap-1 text-[11px] font-semibold ${
                              isExpired
                                ? 'text-rose-400'
                                : isUrgent
                                  ? 'text-amber-400'
                                  : isUpcoming
                                    ? 'text-yellow-300'
                                    : 'text-emerald-400'
                            }`}
                          >
                            {isExpired ? (
                              <>
                                <AlertTriangle className="h-3 w-3 shrink-0" />
                                Overdue by {Math.abs(dLeft)}d
                              </>
                            ) : isUrgent ? (
                              <>
                                <Clock className="h-3 w-3 shrink-0" />
                                Due in {dLeft}d
                              </>
                            ) : isUpcoming ? (
                              <>
                                <Clock className="h-3 w-3 shrink-0" />
                                Renew in {dLeft}d
                              </>
                            ) : (
                              <>
                                <CheckCircle2 className="h-3 w-3 shrink-0" />
                                {dLeft}d remaining
                              </>
                            )}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-right align-top font-mono tabular-nums">
                          <div className="font-semibold text-slate-100">
                            {formatBdt(c.monthlyValueBdt)}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            {c.annualEscalationPct > 0
                              ? `+${c.annualEscalationPct}% / yr`
                              : 'Fixed rate'}
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-right align-top font-mono tabular-nums">
                          <div className="text-slate-200">
                            {c.committedSlaPct > 0 ? `${c.committedSlaPct.toFixed(2)}%` : 'N/A'}
                          </div>
                          <div className="mt-0.5 text-[11px] text-slate-500">
                            Notice {c.noticeLeadDays}d
                          </div>
                        </td>

                        <td className="px-4 py-3.5 text-right align-top">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => openRenewModal(c)}
                              className="rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-medium text-cyan-300 transition-colors hover:bg-cyan-500/20"
                            >
                              Renew
                            </button>
                            {c.committedSlaPct > 0 && (
                              <button
                                type="button"
                                onClick={() => {
                                  setSelectedContractId(c.id);
                                  setCustomCreditOverride('');
                                  setActiveTab('sla-engine');
                                }}
                                className="rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-medium text-slate-200 transition-colors hover:border-slate-500"
                              >
                                SLA Check
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => {
                                setNoticeTarget(c);
                                setCopiedNotice(false);
                              }}
                              title="Generate Bengali/English renewal notice"
                              className="rounded-md border border-slate-700 bg-slate-800/80 p-1.5 text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
                            >
                              <MessageSquare className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => openEditModal(c)}
                              title="Edit contract"
                              className="rounded-md border border-slate-700 bg-slate-800/80 p-1.5 text-slate-300 transition-colors hover:border-slate-500 hover:text-white"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteContract(c)}
                              title="Delete contract"
                              className="rounded-md border border-slate-800 bg-slate-900 p-1.5 text-slate-400 transition-colors hover:border-rose-500/50 hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: SLA DOWNTIME, PENALTY REBATE & COMPLIANCE CERTIFICATE */}
      {activeTab === 'sla-engine' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
            {/* Left 7 cols: Contract Selection & Outage Incident Logger */}
            <div className="space-y-5 rounded-xl border border-slate-800 bg-slate-900/75 p-5 xl:col-span-7">
              <div className="flex flex-col gap-3 border-b border-slate-800 pb-4 sm:flex-row sm:items-end">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-slate-400">
                    Target Agreement / Circuit
                  </label>
                  <select
                    value={selectedContractId}
                    onChange={(e) => {
                      setSelectedContractId(e.target.value);
                      setCustomCreditOverride('');
                    }}
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    {state.contracts.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.contractRef} — {c.counterpartyName} ({c.category} ·{' '}
                        {c.committedSlaPct > 0 ? `${c.committedSlaPct}% SLA` : 'No SLA'})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="w-full sm:w-44">
                  <label className="block text-xs font-medium text-slate-400">Billing Month</label>
                  <input
                    type="month"
                    value={slaMonth}
                    onChange={(e) => setSlaMonth(e.target.value)}
                    className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Log Outage Incident Form */}
              <form onSubmit={handleAddIncident} className="space-y-3">
                <div className="text-xs font-semibold text-slate-200">
                  Log Unplanned Outage Incident for {slaMonth}
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <input
                    type="text"
                    value={newIncTicket}
                    onChange={(e) => setNewIncTicket(e.target.value)}
                    placeholder="Ticket Ref (e.g. NOC-9102)"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={newIncDate}
                    onChange={(e) => setNewIncDate(e.target.value)}
                    placeholder="YYYY-MM-DD HH:MM"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                  <input
                    type="number"
                    min={1}
                    max={44640}
                    value={newIncMinutes}
                    onChange={(e) => setNewIncMinutes(e.target.value)}
                    placeholder="Duration (mins)"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-cyan-300 transition-colors hover:bg-slate-700"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Outage
                  </button>
                </div>

                <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
                  <select
                    value={newIncCause}
                    onChange={(e) => setNewIncCause(e.target.value)}
                    className="flex-1 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
                  >
                    {OUTAGE_CAUSE_PRESETS.map((preset) => (
                      <option key={preset} value={preset}>
                        {preset}
                      </option>
                    ))}
                  </select>

                  <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={newIncForceMajeure}
                      onChange={(e) => setNewIncForceMajeure(e.target.checked)}
                      className="rounded border-slate-600 bg-slate-950 text-cyan-500 focus:ring-cyan-500"
                    />
                    Exclude as Force Majeure / Client-Side Power
                  </label>
                </div>
              </form>

              {/* Current Month Incident List */}
              <div className="overflow-x-auto rounded-lg border border-slate-800">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-950/60 text-[11px] font-semibold text-slate-400">
                      <th className="px-3 py-2.5">Ticket &amp; Time</th>
                      <th className="px-3 py-2.5">Root Cause</th>
                      <th className="px-3 py-2.5 text-right">Duration</th>
                      <th className="px-3 py-2.5">SLA Impact</th>
                      <th className="px-3 py-2.5 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/80">
                    {slaIncidents.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-3 py-6 text-center text-slate-500">
                          No outages logged for {slaMonth} — 100.000% uptime achieved.
                        </td>
                      </tr>
                    ) : (
                      slaIncidents.map((inc) => (
                        <tr key={inc.id} className="hover:bg-slate-800/30">
                          <td className="px-3 py-2.5 font-mono tabular-nums">
                            <div className="text-slate-200">{inc.ticketRef}</div>
                            <div className="text-[11px] text-slate-500">{inc.occurredAt}</div>
                          </td>
                          <td className="px-3 py-2.5 text-slate-300">{inc.rootCause}</td>
                          <td className="px-3 py-2.5 text-right font-mono font-semibold text-slate-100 tabular-nums">
                            {inc.durationMinutes} min
                          </td>
                          <td className="px-3 py-2.5">
                            <button
                              type="button"
                              onClick={() =>
                                setSlaIncidents((prev) =>
                                  prev.map((item) =>
                                    item.id === inc.id
                                      ? {
                                          ...item,
                                          forceMajeureExcluded: !item.forceMajeureExcluded,
                                        }
                                      : item
                                  )
                                )
                              }
                              className={`text-[11px] font-medium underline-offset-2 hover:underline ${
                                inc.forceMajeureExcluded ? 'text-slate-400' : 'text-rose-400'
                              }`}
                            >
                              {inc.forceMajeureExcluded ? 'Excluded (FM)' : 'Chargeable'}
                            </button>
                          </td>
                          <td className="px-3 py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                setSlaIncidents((prev) => prev.filter((item) => item.id !== inc.id))
                              }
                              className="text-slate-500 hover:text-rose-400"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Right 5 cols: Real-Time SLA Credit Settlement Summary */}
            <div className="flex flex-col justify-between space-y-5 rounded-xl border border-slate-800 bg-slate-900/75 p-5 xl:col-span-5">
              <div className="space-y-4">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <h2 className="text-sm font-semibold text-slate-100">
                      Live SLA Settlement Preview
                    </h2>
                    <p className="text-xs text-slate-400">
                      {selectedSlaContract?.counterpartyName || 'No contract selected'}
                    </p>
                  </div>
                  <div
                    className={`inline-flex items-center gap-1.5 text-xs font-semibold ${
                      liveSlaMath.breached ? 'text-rose-400' : 'text-emerald-400'
                    }`}
                  >
                    {liveSlaMath.breached ? (
                      <>
                        <ShieldAlert className="h-4 w-4" />
                        SLA Breached
                      </>
                    ) : (
                      <>
                        <ShieldCheck className="h-4 w-4" />
                        SLA Compliant
                      </>
                    )}
                  </div>
                </div>

                <dl className="divide-y divide-slate-800/80 text-xs">
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-400">Total Month Calendar Time</dt>
                    <dd className="font-mono text-slate-200 tabular-nums">
                      {liveSlaMath.totalMonthMinutes.toLocaleString()} mins
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-400">
                      Allowed Downtime Budget ({liveSlaMath.committedSlaPct}%)
                    </dt>
                    <dd className="font-mono text-slate-200 tabular-nums">
                      {liveSlaMath.allowedDowntimeBudgetMins} mins
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-400">Chargeable Unplanned Downtime</dt>
                    <dd
                      className={`font-mono font-semibold tabular-nums ${
                        liveSlaMath.breached ? 'text-rose-400' : 'text-emerald-400'
                      }`}
                    >
                      {liveSlaMath.chargeableDowntimeMinutes} mins
                      {liveSlaMath.breachExcessMins > 0
                        ? ` (+${liveSlaMath.breachExcessMins}m over)`
                        : ''}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-400">Achieved Availability</dt>
                    <dd className="font-mono text-base font-bold text-slate-100 tabular-nums">
                      {liveSlaMath.achievedSlaPct.toFixed(4)}%
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-400">Monthly Recurring Charge (MRC)</dt>
                    <dd className="font-mono text-slate-200 tabular-nums">
                      {formatBdt(liveSlaMath.monthlyValueBdt)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between gap-3 py-2.5">
                    <dt className="text-slate-400">
                      Rebate Credit % (Auto: {liveSlaMath.autoCreditPct}%)
                    </dt>
                    <dd className="flex items-center gap-2">
                      <input
                        type="number"
                        min={0}
                        max={100}
                        step={0.5}
                        value={customCreditOverride}
                        onChange={(e) => setCustomCreditOverride(e.target.value)}
                        placeholder={String(liveSlaMath.autoCreditPct)}
                        className="w-20 rounded border border-slate-700 bg-slate-950 px-2 py-1 text-right font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                      />
                      <span className="font-mono text-slate-400">%</span>
                    </dd>
                  </div>
                  <div className="flex items-center justify-between py-2.5">
                    <dt className="text-slate-400">Computed SLA Credit Rebate</dt>
                    <dd className="font-mono font-semibold text-amber-400 tabular-nums">
                      -{formatBdt(liveSlaMath.creditAmountBdt)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between pt-3">
                    <dt className="font-semibold text-slate-100">Net Adjusted Monthly Invoice</dt>
                    <dd className="font-mono text-lg font-bold text-cyan-300 tabular-nums">
                      {formatBdt(liveSlaMath.netPayableBdt)}
                    </dd>
                  </div>
                </dl>

                <div className="border-t border-slate-800 pt-3 text-[11px] text-slate-500">
                  Tiered Carrier Schedule: Breach &le;0.05% = 5% MRC · 0.05–0.25% = 10% · 0.25–0.50%
                  = 20% · &gt;0.50% = 30%.
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => handleSaveEvaluation()}
                  className="flex-1 inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-4 py-2.5 text-xs font-semibold text-cyan-300 transition-colors hover:bg-cyan-500/20"
                >
                  <FileCheck2 className="h-4 w-4" />
                  Save to SLA Ledger
                </button>
                <button
                  type="button"
                  onClick={() => handleDownloadSlaCertificatePdf()}
                  className="flex-1 inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-lg bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
                >
                  <Download className="h-4 w-4" />
                  Download SLA PDF
                </button>
              </div>
            </div>
          </div>

          {/* Saved Monthly SLA Evaluation Ledger */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/75">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-3.5">
              <h3 className="text-sm font-semibold text-slate-100">
                Certified Monthly SLA Evaluations ({state.evaluations.length})
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                    <th className="px-4 py-3">Month</th>
                    <th className="px-4 py-3">Contract &amp; Counterparty</th>
                    <th className="px-4 py-3 text-right">Downtime</th>
                    <th className="px-4 py-3 text-right">Achieved vs Target</th>
                    <th className="px-4 py-3 text-right">SLA Credit</th>
                    <th className="px-4 py-3 text-right">Net Invoice</th>
                    <th className="px-4 py-3 text-right">Certificate</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80">
                  {state.evaluations.map((ev) => (
                    <tr key={ev.id} className="hover:bg-slate-800/40">
                      <td className="px-4 py-3 font-mono text-slate-200 tabular-nums">
                        {ev.billingMonth}
                      </td>
                      <td className="px-4 py-3">
                        <div className="font-medium text-slate-100">{ev.counterpartyName}</div>
                        <div className="font-mono text-[11px] text-slate-400">
                          {ev.contractRef} · {ev.category}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-slate-200 tabular-nums">
                        {ev.chargeableDowntimeMinutes} min
                      </td>
                      <td className="px-4 py-3 text-right font-mono tabular-nums">
                        <span className={ev.breached ? 'text-rose-400 font-semibold' : 'text-emerald-400 font-semibold'}>
                          {ev.achievedSlaPct.toFixed(3)}%
                        </span>
                        <span className="text-slate-500"> / {ev.committedSlaPct}%</span>
                      </td>
                      <td className="px-4 py-3 text-right font-mono text-amber-400 tabular-nums">
                        {ev.creditAmountBdt > 0
                          ? `-${formatBdt(ev.creditAmountBdt)} (${ev.creditPct}%)`
                          : '৳0'}
                      </td>
                      <td className="px-4 py-3 text-right font-mono font-semibold text-slate-100 tabular-nums">
                        {formatBdt(ev.netPayableBdt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <button
                          type="button"
                          onClick={() => handleDownloadSlaCertificatePdf(ev)}
                          className="inline-flex items-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-2.5 py-1 text-[11px] font-medium text-cyan-300 hover:border-cyan-500/60"
                        >
                          <Download className="h-3 w-3" />
                          PDF
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: RENEWAL AUDIT LOG */}
      {activeTab === 'audit-log' && (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/75">
          <table className="w-full min-w-[760px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Contract Ref</th>
                <th className="px-4 py-3">Counterparty</th>
                <th className="px-4 py-3">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {state.auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-400 tabular-nums">
                    {log.timestamp.replace('T', ' ').slice(0, 16)}
                  </td>
                  <td className="px-4 py-3 font-semibold text-cyan-300">{log.action}</td>
                  <td className="px-4 py-3 font-mono text-slate-200">{log.contractRef}</td>
                  <td className="px-4 py-3 text-slate-200">{log.counterpartyName}</td>
                  <td className="px-4 py-3 text-slate-400">{log.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ADD / EDIT CONTRACT MODAL */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-100">
                {editingContract ? 'Edit Contract / License' : 'Add Carrier Contract or License'}
              </h2>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveContract} className="max-h-[80vh] space-y-4 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-slate-300">Contract / License Ref *</label>
                  <input
                    type="text"
                    required
                    value={formRef}
                    onChange={(e) => setFormRef(e.target.value)}
                    placeholder="e.g. BTRC-ISP-2026-01"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Counterparty / Authority *</label>
                  <input
                    type="text"
                    required
                    value={formCounterparty}
                    onChange={(e) => setFormCounterparty(e.target.value)}
                    placeholder="Client, Vendor, NTTN, or BTRC"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-slate-300">Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as ContractCategory)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    {CONTRACT_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Billing Direction</label>
                  <select
                    value={formDirection}
                    onChange={(e) => setFormDirection(e.target.value as ContractDirection)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="Receivable">Receivable (Client Revenue)</option>
                    <option value="Payable">Payable (Vendor / License Cost)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-300">Service Scope Summary</label>
                <input
                  type="text"
                  value={formScope}
                  onChange={(e) => setFormScope(e.target.value)}
                  placeholder="e.g. 500 Mbps DIA + /29 IPv4 or 10G NTTN Ring"
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block font-medium text-slate-300">Contact Person</label>
                  <input
                    type="text"
                    value={formContactPerson}
                    onChange={(e) => setFormContactPerson(e.target.value)}
                    placeholder="Name & Role"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Phone / WhatsApp</label>
                  <input
                    type="text"
                    value={formContactPhone}
                    onChange={(e) => setFormContactPhone(e.target.value)}
                    placeholder="017XX-XXXXXX"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Email</label>
                  <input
                    type="email"
                    value={formContactEmail}
                    onChange={(e) => setFormContactEmail(e.target.value)}
                    placeholder="billing@company.bd"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block font-medium text-slate-300">Start Date</label>
                  <input
                    type="date"
                    required
                    value={formStartDate}
                    onChange={(e) => setFormStartDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Expiry Date</label>
                  <input
                    type="date"
                    required
                    value={formExpiryDate}
                    onChange={(e) => setFormExpiryDate(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Notice Lead (Days)</label>
                  <input
                    type="number"
                    min={1}
                    value={formNoticeDays}
                    onChange={(e) => setFormNoticeDays(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block font-medium text-slate-300">Monthly Value (BDT)</label>
                  <input
                    type="number"
                    min={0}
                    value={formMonthlyValue}
                    onChange={(e) => setFormMonthlyValue(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Committed SLA % (0 = N/A)</label>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    step={0.05}
                    value={formSlaPct}
                    onChange={(e) => setFormSlaPct(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Annual Escalation %</label>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    step={0.5}
                    value={formEscalationPct}
                    onChange={(e) => setFormEscalationPct(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-300">Internal Notes</label>
                <textarea
                  rows={2}
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  placeholder="Special renewal terms, OTDR verification clause, or bank payment notes..."
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  {editingContract ? 'Save Changes' : 'Register Contract'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* RENEW CONTRACT MODAL */}
      {renewTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-100">
                Renew {renewTarget.contractRef}
              </h2>
              <button
                type="button"
                onClick={() => setRenewTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <form onSubmit={handleConfirmRenew} className="space-y-4 p-5 text-xs">
              <div className="text-slate-300">
                <div className="font-semibold text-slate-100">{renewTarget.counterpartyName}</div>
                <div className="mt-1 text-slate-400">
                  Current Expiry: <span className="font-mono text-slate-200">{renewTarget.expiryDate}</span> · Current MRC:{' '}
                  <span className="font-mono text-slate-200">{formatBdt(renewTarget.monthlyValueBdt)}</span>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-medium text-slate-300">Extension Term (Months)</label>
                  <input
                    type="number"
                    min={1}
                    max={60}
                    value={renewMonths}
                    onChange={(e) => setRenewMonths(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Rate Adjustment (%)</label>
                  <input
                    type="number"
                    min={-20}
                    max={50}
                    step={0.5}
                    value={renewEscalationPct}
                    onChange={(e) => setRenewEscalationPct(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="rounded-lg border border-slate-800 bg-slate-950 px-3.5 py-2.5 font-mono tabular-nums">
                <div className="flex justify-between text-slate-400">
                  <span>New Expiry Date:</span>
                  <span className="text-cyan-300">
                    {addMonthsToIso(
                      daysUntilExpiry(renewTarget.expiryDate) < 0
                        ? new Date().toISOString().slice(0, 10)
                        : renewTarget.expiryDate,
                      Math.max(1, Number(renewMonths) || 12)
                    )}
                  </span>
                </div>
                <div className="mt-1 flex justify-between text-slate-400">
                  <span>Revised Monthly Value:</span>
                  <span className="font-semibold text-emerald-400">
                    {formatBdt(
                      Math.round(
                        renewTarget.monthlyValueBdt *
                          (1 + (Number(renewEscalationPct) || 0) / 100)
                      )
                    )}
                  </span>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-300">Renewal Audit Note</label>
                <input
                  type="text"
                  value={renewNote}
                  onChange={(e) => setRenewNote(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setRenewTarget(null)}
                  className="rounded-lg border border-slate-700 px-4 py-2 font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  Confirm Renewal
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* BENGALI / ENGLISH RENEWAL NOTICE MODAL */}
      {noticeTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <div>
                <h2 className="text-base font-semibold text-slate-100">
                  Renewal Reminder Message
                </h2>
                <p className="text-xs text-slate-400">
                  {noticeTarget.counterpartyName} · {noticeTarget.contactPhone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setNoticeTarget(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="space-y-4 p-5 text-xs">
              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1">
                <button
                  type="button"
                  onClick={() => setNoticeLang('bn')}
                  className={`rounded px-3 py-1 font-medium ${
                    noticeLang === 'bn'
                      ? 'bg-slate-800 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  Bengali (WhatsApp / SMS)
                </button>
                <button
                  type="button"
                  onClick={() => setNoticeLang('en')}
                  className={`rounded px-3 py-1 font-medium ${
                    noticeLang === 'en'
                      ? 'bg-slate-800 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  English (Formal Email)
                </button>
              </div>

              <textarea
                readOnly
                rows={11}
                value={buildNoticeText(noticeTarget, noticeLang)}
                className="w-full rounded-lg border border-slate-700 bg-slate-950 p-3 font-sans text-xs leading-relaxed text-slate-200 focus:outline-none"
              />

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setNoticeTarget(null)}
                  className="rounded-lg border border-slate-700 px-4 py-2 font-medium text-slate-300 hover:bg-slate-800"
                >
                  Close
                </button>
                <button
                  type="button"
                  onClick={handleCopyNotice}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  {copiedNotice ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
                  {copiedNotice ? 'Copied' : 'Copy Message'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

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

export interface DealFeasibilitySurvey {
  status: 'Pending' | 'Feasible' | 'Not Feasible';
  nearestPop: string;
  nttnCarrier: string;
  fiberDistanceMeters: number;
  capexEstimateBdt: number;
  nttnMonthlyCostBdt: number;
  engineerNotes: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface DealCommissioningSpec {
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
}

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
  feasibility: DealFeasibilitySurvey;
  commissioning: DealCommissioningSpec;
  createdAt: string;
  updatedAt: string;
}

export interface KamTargetRecord {
  id: string;
  kamName: string;
  division: MacCorporateDivision;
  monthlyMrcTargetBdt: number;
  monthlyOtcTargetBdt: number;
  commissionPct: number;
}

export interface MacCorporateStoreState {
  deals: MacCorporateDealRecord[];
  kamTargets: KamTargetRecord[];
  updatedAt: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'mac_corporate_store.json');

function nowIso(): string {
  return new Date().toISOString();
}

function buildInitialStore(): MacCorporateStoreState {
  const now = Date.now();
  const iso = (offsetHrs: number) => new Date(now + offsetHrs * 3600 * 1000).toISOString();

  return {
    deals: [
      {
        id: 'mcd-corp-101',
        dealCode: 'CORP-2026-041',
        division: 'Corporate',
        clientCompany: 'Apex Knitwear & Exports Ltd.',
        contactName: 'Engr. Tariqul Islam (IT Head)',
        contactPhone: '+8801711445566',
        locationAddress: 'Plot 14, BSCIC Industrial Area, Tongi',
        district: 'Gazipur',
        serviceType: 'Dual-Path BGP Enterprise',
        requestedMbps: 200,
        proposedMrcBdt: 75000,
        proposedOtcBdt: 25000,
        kamStaffId: 'kam-corp-1',
        kamName: 'Nusrat Jahan (Corp KAM)',
        stage: 'Commissioning',
        poReference: 'PO/APEX/2026/0892',
        contractMonths: 24,
        slaTargetPct: '99.9%',
        feasibility: {
          status: 'Feasible',
          nearestPop: 'Tongi Core POP-04',
          nttnCarrier: 'Summit Communications',
          fiberDistanceMeters: 850,
          capexEstimateBdt: 18500,
          nttnMonthlyCostBdt: 9500,
          engineerNotes: 'Primary fiber via Overhead Core + Secondary underground NTTN path verified.',
          reviewedBy: 'Mehedi Hasan (Corp Engr)',
          reviewedAt: iso(-30),
        },
        commissioning: {
          vlanId: 2410,
          publicIpBlock: '103.145.120.128/29',
          bgpAsn: 'AS139422',
          primaryUplink: 'CCR2216-POP04-SFP+3 (Primary)',
          backupUplink: 'Summit-NTTN-Ring-B (Backup)',
          oltPort: 'Direct L2 Switch Port ge-0/0/14',
          assignedEngineer: 'Mehedi Hasan (Corp Engr)',
        },
        createdAt: iso(-72),
        updatedAt: iso(-6),
      },
      {
        id: 'mcd-corp-102',
        dealCode: 'CORP-2026-042',
        division: 'Corporate',
        clientCompany: 'PrimeCare Specialized Hospital',
        contactName: 'Dr. Mahmudur Rahman',
        contactPhone: '+8801819334477',
        locationAddress: 'House 28, Road 11, Banani',
        district: 'Dhaka',
        serviceType: 'Corporate DIA (1:1)',
        requestedMbps: 150,
        proposedMrcBdt: 52000,
        proposedOtcBdt: 15000,
        kamStaffId: 'kam-corp-1',
        kamName: 'Nusrat Jahan (Corp KAM)',
        stage: 'Feasibility Requested',
        contractMonths: 12,
        slaTargetPct: '99.5%',
        feasibility: {
          status: 'Pending',
          nearestPop: 'Banani Core POP-02',
          nttnCarrier: 'Own Overhead Fiber',
          fiberDistanceMeters: 0,
          capexEstimateBdt: 0,
          nttnMonthlyCostBdt: 0,
          engineerNotes: 'Awaiting optical survey & roof riser access check.',
        },
        commissioning: {
          primaryUplink: 'Pending Feasibility',
        },
        createdAt: iso(-12),
        updatedAt: iso(-12),
      },
      {
        id: 'mcd-mac-201',
        dealCode: 'MAC-2026-108',
        division: 'MAC',
        clientCompany: 'Savar SpeedZone Cable & Net',
        contactName: 'Md. Rubel Mia',
        contactPhone: '+8801912556688',
        locationAddress: 'Savar Bazar Bus Stand, Main Road',
        district: 'Dhaka',
        serviceType: 'MAC Bandwidth Pool',
        requestedMbps: 500,
        proposedMrcBdt: 85000,
        proposedOtcBdt: 20000,
        kamStaffId: 'kam-mac-1',
        kamName: 'Sajjad Hossain (MAC KAM)',
        stage: 'Billing Active',
        poReference: 'MAC-AGR-2026-108',
        contractMonths: 12,
        slaTargetPct: '99.5%',
        feasibility: {
          status: 'Feasible',
          nearestPop: 'Savar POP-06',
          nttnCarrier: 'Fiber@Home',
          fiberDistanceMeters: 1200,
          capexEstimateBdt: 14000,
          nttnMonthlyCostBdt: 12000,
          engineerNotes: '1G SFP uplink ready on Savar OLT aggregation switch.',
          reviewedBy: 'Imran Khan (MAC Engr)',
          reviewedAt: iso(-120),
        },
        commissioning: {
          vlanId: 3108,
          publicIpBlock: '103.145.122.40/30',
          primaryUplink: 'OLT-Savar-01 Uplink SFP2',
          oltPort: 'PON 0/2 (Dedicated MAC VLAN)',
          assignedEngineer: 'Imran Khan (MAC Engr)',
          uatDownloadMbps: 504,
          uatUploadMbps: 498,
          uatLatencyMs: 3.2,
          uatSignedBy: 'Md. Rubel Mia',
          uatSignedAt: iso(-48),
          billingStartedAt: iso(-48),
        },
        createdAt: iso(-168),
        updatedAt: iso(-48),
      },
      {
        id: 'mcd-mac-202',
        dealCode: 'MAC-2026-109',
        division: 'MAC',
        clientCompany: 'Narayanganj LinkMax Reseller',
        contactName: 'Sohel Rana',
        contactPhone: '+8801674889900',
        locationAddress: 'Chashara Square, Narayanganj',
        district: 'Narayanganj',
        serviceType: 'MAC Per-User PPPoE',
        requestedMbps: 300,
        proposedMrcBdt: 54000,
        proposedOtcBdt: 12000,
        kamStaffId: 'kam-mac-1',
        kamName: 'Sajjad Hossain (MAC KAM)',
        stage: 'Feasible',
        contractMonths: 12,
        slaTargetPct: '99.0%',
        feasibility: {
          status: 'Feasible',
          nearestPop: 'Narayanganj POP-09',
          nttnCarrier: 'Bahon Limited',
          fiberDistanceMeters: 620,
          capexEstimateBdt: 9500,
          nttnMonthlyCostBdt: 7500,
          engineerNotes: 'Feasible via Bahon NTTN point at Chashara. Ready for Work Order.',
          reviewedBy: 'Imran Khan (MAC Engr)',
          reviewedAt: iso(-5),
        },
        commissioning: {
          primaryUplink: 'Pending PO / Work Order',
        },
        createdAt: iso(-28),
        updatedAt: iso(-5),
      },
    ],
    kamTargets: [
      {
        id: 'kt-corp-1',
        kamName: 'Nusrat Jahan (Corp KAM)',
        division: 'Corporate',
        monthlyMrcTargetBdt: 250000,
        monthlyOtcTargetBdt: 80000,
        commissionPct: 8,
      },
      {
        id: 'kt-mac-1',
        kamName: 'Sajjad Hossain (MAC KAM)',
        division: 'MAC',
        monthlyMrcTargetBdt: 300000,
        monthlyOtcTargetBdt: 60000,
        commissionPct: 5,
      },
    ],
    updatedAt: nowIso(),
  };
}

export function loadMacCorporateStore(): MacCorporateStoreState {
  try {
    if (!fs.existsSync(STORE_FILE)) {
      const initial = buildInitialStore();
      saveMacCorporateStore(initial);
      return initial;
    }
    const raw = fs.readFileSync(STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<MacCorporateStoreState>;
    const seed = buildInitialStore();
    return {
      deals: Array.isArray(parsed.deals) ? parsed.deals : seed.deals,
      kamTargets: Array.isArray(parsed.kamTargets) ? parsed.kamTargets : seed.kamTargets,
      updatedAt: parsed.updatedAt || nowIso(),
    };
  } catch {
    return buildInitialStore();
  }
}

export function saveMacCorporateStore(state: MacCorporateStoreState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  state.updatedAt = nowIso();
  const tmpFile = `${STORE_FILE}.${crypto.randomBytes(3).toString('hex')}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(state, null, 2), 'utf8');
  fs.renameSync(tmpFile, STORE_FILE);
}

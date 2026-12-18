import fs from 'fs';
import path from 'path';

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

export interface IigQuickStatItem {
  label: string;
  value: string;
  detail: string;
}

export interface IigSectionConfigRecord {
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
  quickStats: IigQuickStatItem[];
  updatedAt: string;
  updatedBy: string;
}

export interface IigServicePackageRecord {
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

export interface IigPopLatencyRecord {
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

export interface IigB2bQuoteRecord {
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
  protectionMode?: 'Unprotected Wet' | 'Protected 1+1' | 'Diversity Trio';
  contractTermMonths?: 12 | 24 | 36;
  burstPolicy?: 'Flat CIR' | '+50% 95th Burst';
  emailDispatchStatus?: string;
  status: IigQuoteStatus;
  adminNotes: string;
  reviewedBy?: string;
  submittedAt: string;
  updatedAt: string;
}

export interface IigCmsConnectorConfigRecord {
  lookingGlassMode: 'simulated' | 'frr-http-proxy';
  lookingGlassProxyUrl: string;
  peeringDbLiveEnabled: boolean;
  autoEmailEnabled: boolean;
  nocNotifyEmail: string;
  updatedAt: string;
  updatedBy: string;
}

export interface IigMaintenanceRfoRecord {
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

export type IigPortalAccessStatus = 'Disabled' | 'Demo' | 'Active' | 'Suspended';
export type IigBridgeDirection = 'Head -> IIG Package' | 'IIG -> Head Portal';
export type IigBridgeRequestType = 'Full Package' | 'Demo Trial';
export type IigBridgeRequestStatus =
  | 'Pending Approval'
  | 'Demo Active'
  | 'Approved & Active'
  | 'Rejected'
  | 'Expired';

export interface IigHeadBridgePolicyRecord {
  allowIigToHeadAccess: boolean;
  allowHeadToRequestIig: boolean;
  allowHeadInstantDemo: boolean;
  defaultDemoDays: number;
  iigMonthlyPackageBdt: number;
  updatedAt: string;
  updatedBy: string;
}

export interface IigTenantAccessGrantRecord {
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

export interface IigPackageAccessRequestRecord {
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

export interface IigCmsStoreData {
  version: number;
  sectionConfig: IigSectionConfigRecord;
  services: IigServicePackageRecord[];
  pops: IigPopLatencyRecord[];
  quotes: IigB2bQuoteRecord[];
  connectors: IigCmsConnectorConfigRecord;
  maintenanceEvents: IigMaintenanceRfoRecord[];
  accessPolicy: IigHeadBridgePolicyRecord;
  tenantGrants: Record<string, IigTenantAccessGrantRecord>;
  packageRequests: IigPackageAccessRequestRecord[];
  updatedAt: string;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_PATH = path.join(DATA_DIR, 'iig-cms-db.json');

export function createDefaultSectionConfig(): IigSectionConfigRecord {
  return {
    id: 'primary-iig-section',
    isSectionVisible: true,
    showIigPortalButton: true,
    showRedundancyDiagram: true,
    showQuoteForm: true,
    showLookingGlass: true,
    showPeeringPolicy: true,
    showBackboneMap: true,
    showColocationDarkFiber: true,
    showComplianceSla: true,
    showCoverageFinder: true,
    showMaintenanceRfo: true,
    showMrcCalculator: true,
    eyebrow: 'Carrier Backbone · Subsea & Terrestrial ITC Infrastructure',
    headline: 'International Internet Gateway (IIG)',
    subtitle:
      'High-capacity wholesale IP Transit powered by redundant submarine cables (SMW-4, SMW-5) and terrestrial ITC routes with 99.99% SLA.',
    quickStats: [
      {
        label: 'Availability Guarantee',
        value: '99.99% Uptime',
        detail: 'Redundant SMW-4, SMW-5 & ITC paths',
      },
      {
        label: 'Transit Architecture',
        value: 'Tier-1 Global Upstreams',
        detail: 'Arelion · NTT · TATA · Hurricane Electric',
      },
      {
        label: 'Engineering Operations',
        value: '24/7 NOC Support',
        detail: 'Proactive BGP & optical telemetry desk',
      },
      {
        label: 'Protocol Readiness',
        value: 'Dual-Stack IPv4/IPv6',
        detail: 'RPKI strict ROA & full global tables',
      },
    ],
    updatedAt: new Date().toISOString(),
    updatedBy: 'SYSTEM-SEED',
  };
}

export function createDefaultConnectors(): IigCmsConnectorConfigRecord {
  return {
    lookingGlassMode: 'simulated',
    lookingGlassProxyUrl: '',
    peeringDbLiveEnabled: true,
    autoEmailEnabled: true,
    nocNotifyEmail: 'noc@skilcoreoss.com',
    updatedAt: new Date().toISOString(),
    updatedBy: 'SYSTEM-SEED',
  };
}

export function createDefaultMaintenanceEvents(nowIso?: string): IigMaintenanceRfoRecord[] {
  const now = nowIso || new Date().toISOString();
  return [
    {
      id: 'mnt-smw5-sg1',
      eventCode: 'MNT-2026-108',
      kind: 'Planned Maintenance',
      title: 'SEA-ME-WE-5 Tuas Repeaters Scheduled Optical Power Equalization',
      affectedPath: 'Kuakata CLS <-> Equinix SG1 (Segment S4)',
      windowStart: '2026-12-22 02:00 UTC',
      windowEnd: '2026-12-22 05:30 UTC',
      impactSummary: 'Zero Packet Loss — Traffic pre-shifted 100% onto SMW-4 & Benapole-Kolkata ITC.',
      status: 'Scheduled',
      updatedAt: now,
      updatedBy: 'SYSTEM-SEED',
    },
    {
      id: 'mnt-akhaura-itc',
      eventCode: 'MNT-2026-112',
      kind: 'Planned Maintenance',
      title: 'Akhaura-Agartala Cross-Border ITC 400G DWDM Transponder Upgrade',
      affectedPath: 'Dhaka Karwan Bazar <-> Akhaura ITC Gateway',
      windowStart: '2026-12-27 00:00 UTC',
      windowEnd: '2026-12-27 03:00 UTC',
      impactSummary: 'Sub-50ms ASON failover active via Benapole ITC and SMW-5 Kuakata.',
      status: 'Scheduled',
      updatedAt: now,
      updatedBy: 'SYSTEM-SEED',
    },
    {
      id: 'rfo-2026-041',
      eventCode: 'RFO-2026-041',
      kind: 'Incident RFO',
      title: 'Benapole Terrestrial Fiber Splicing Re-route Completed',
      affectedPath: 'Jashore <-> Benapole-Petrapole ITC',
      windowStart: '2026-12-08 18:10 UTC',
      windowEnd: '2026-12-08 19:25 UTC',
      impactSummary: '0s downtime on protected 1+1 circuits; +18ms temporary RTT shift on Westbound backups.',
      rootCause: 'Highway culvert excavation damaged secondary armored duct at km 19; primary subsea unaffected.',
      status: 'Resolved',
      updatedAt: now,
      updatedBy: 'NOC Head',
    },
    {
      id: 'rfo-2026-039',
      eventCode: 'RFO-2026-039',
      kind: 'Incident RFO',
      title: 'BGP RPKI Origin Validation & SGIX Session Hardening',
      affectedPath: 'Singapore Equinix SG1 Border Router',
      windowStart: '2026-11-29 01:00 UTC',
      windowEnd: '2026-11-29 01:45 UTC',
      impactSummary: 'No customer traffic drop; graceful BGP restart kept all transit sessions ESTABLISHED.',
      rootCause: 'Scheduled RPKI Routinator VRP cache expansion to support stricter 2027 MANRS rules.',
      status: 'Completed',
      updatedAt: now,
      updatedBy: 'BGP Architect',
    },
  ];
}

export function createDefaultAccessPolicy(nowIso?: string): IigHeadBridgePolicyRecord {
  return {
    allowIigToHeadAccess: true,
    allowHeadToRequestIig: true,
    allowHeadInstantDemo: true,
    defaultDemoDays: 7,
    iigMonthlyPackageBdt: 25000,
    updatedAt: nowIso || new Date().toISOString(),
    updatedBy: 'MASTER-OWNER',
  };
}

export function createDefaultTenantGrant(
  tenantId: string,
  tenantName: string,
  monthlyFeeBdt = 25000
): IigTenantAccessGrantRecord {
  return {
    tenantId,
    tenantName,
    iigPackageStatus: 'Disabled',
    headAccessFromIig: 'Disabled',
    packageTier: 'IIG Section & NTTN Suite',
    monthlyFeeBdt,
    updatedBy: 'SYSTEM-DEFAULT',
    updatedAt: new Date().toISOString(),
  };
}

function createDefaultStore(): IigCmsStoreData {
  const now = new Date().toISOString();
  return {
    version: 4,
    updatedAt: now,
    sectionConfig: createDefaultSectionConfig(),
    connectors: createDefaultConnectors(),
    maintenanceEvents: createDefaultMaintenanceEvents(now),
    accessPolicy: createDefaultAccessPolicy(now),
    tenantGrants: {},
    packageRequests: [],
    services: [
      {
        id: 'svc-ip-transit',
        title: 'Wholesale IP Transit',
        subtitle: 'High-volume international bandwidth engineered for ISPs and enterprises.',
        iconKey: 'network',
        accentColor: 'amber',
        tierLabel: 'Tier-1 Full BGP',
        slaCommitment: '99.99% SLA',
        specs: [
          'Full BGP routing with custom community traffic engineering',
          'Multiple Tier-1 upstreams across Eastbound and Westbound corridors',
          'Automatic failover between submarine and terrestrial gateways',
        ],
        sortOrder: 1,
        isActive: true,
        updatedAt: now,
        updatedBy: 'SYSTEM-SEED',
      },
      {
        id: 'svc-iplc-global',
        title: 'IPLC & Global Connectivity',
        subtitle: 'Dedicated point-to-point international private leased circuits.',
        iconKey: 'globe',
        accentColor: 'cyan',
        tierLabel: '10G – 400G OTN',
        slaCommitment: '99.99% Protected',
        specs: [
          'Dedicated point-to-point international private leased circuits (10G–400G)',
          'Deterministic low-jitter L1/L2 Ethernet and OTN protected wavelengths',
          'Wet-to-dry path diversity across SMW-4, SMW-5, and border ITC fibers',
        ],
        sortOrder: 2,
        isActive: true,
        updatedAt: now,
        updatedBy: 'SYSTEM-SEED',
      },
      {
        id: 'svc-peering-cdn',
        title: 'Peering & CDN Caching',
        subtitle: 'Ultra-low-latency direct content delivery and IXP aggregation.',
        iconKey: 'zap',
        accentColor: 'emerald',
        tierLabel: 'BDIX & IXP Mesh',
        slaCommitment: 'Sub-2ms Local',
        specs: [
          'Direct peering with BDIX, Google GGC, Meta FNA, Akamai',
          'Private PNI links to Equinix SG1, SGIX, and DE-CIX Frankfurt',
          'On-net local CDN offload reducing international transit congestion',
        ],
        sortOrder: 3,
        isActive: true,
        updatedAt: now,
        updatedBy: 'SYSTEM-SEED',
      },
      {
        id: 'svc-anti-ddos',
        title: 'Gateway Anti-DDoS Protection',
        subtitle: 'Carrier-grade upstream threat mitigation at the international edge.',
        iconKey: 'shield',
        accentColor: 'amber',
        tierLabel: 'Clean-Pipe Scrubbing',
        slaCommitment: '< 5s Mitigation',
        specs: [
          'Real-time volumetric attack scrubbing and mitigation',
          'Automated BGP FlowSpec & RTBH filtering within sub-5 seconds',
          'Zero-impact clean pipe inspection for gaming, banking & ISP traffic',
        ],
        sortOrder: 4,
        isActive: true,
        updatedAt: now,
        updatedBy: 'SYSTEM-SEED',
      },
    ],
    pops: [
      {
        id: 'pop-sg1',
        popName: 'Singapore',
        facility: 'Equinix SG1 / Global Switch',
        routeType: 'Submarine (SMW-5 / SMW-4)',
        routeCategory: 'Submarine',
        backupPath: 'Terrestrial ITC via Kolkata',
        avgLatencyMs: 35,
        avgLatency: '~35ms',
        jitter: '< 0.4ms',
        slaTarget: '99.99%',
        sortOrder: 1,
        isActive: true,
        updatedAt: now,
        updatedBy: 'SYSTEM-SEED',
      },
      {
        id: 'pop-hk1',
        popName: 'Hong Kong',
        facility: 'MEGA-i / Equinix HK1',
        routeType: 'Submarine (SMW-5 + APAC Transit)',
        routeCategory: 'Submarine',
        backupPath: 'ITC + Singapore Protected Ring',
        avgLatencyMs: 54,
        avgLatency: '~54ms',
        jitter: '< 0.7ms',
        slaTarget: '99.99%',
        sortOrder: 2,
        isActive: true,
        updatedAt: now,
        updatedBy: 'SYSTEM-SEED',
      },
      {
        id: 'pop-mrs2',
        popName: 'Marseille',
        facility: 'Interxion MRS2 European Hub',
        routeType: 'Submarine (Westbound SMW-4/5)',
        routeCategory: 'Submarine',
        backupPath: 'ITC Terrestrial Westbound Mesh',
        avgLatencyMs: 118,
        avgLatency: '~118ms',
        jitter: '< 1.1ms',
        slaTarget: '99.99%',
        sortOrder: 3,
        isActive: true,
        updatedAt: now,
        updatedBy: 'SYSTEM-SEED',
      },
      {
        id: 'pop-lon1',
        popName: 'London',
        facility: 'Telehouse North / LINX LON1',
        routeType: 'Submarine (Westbound Express)',
        routeCategory: 'Submarine',
        backupPath: 'Benapole ITC + Dual EU Core',
        avgLatencyMs: 136,
        avgLatency: '~136ms',
        jitter: '< 1.4ms',
        slaTarget: '99.99%',
        sortOrder: 4,
        isActive: true,
        updatedAt: now,
        updatedBy: 'SYSTEM-SEED',
      },
      {
        id: 'pop-ccu-itc',
        popName: 'Kolkata & Chennai',
        facility: 'Benapole-Petrapole Cross-Border Hub',
        routeType: 'ITC Backup (Terrestrial Fiber)',
        routeCategory: 'ITC Backup',
        backupPath: 'Akhaura Terrestrial Diversity',
        avgLatencyMs: 14,
        avgLatency: '~14ms',
        jitter: '< 0.2ms',
        slaTarget: '99.99%',
        sortOrder: 5,
        isActive: true,
        updatedAt: now,
        updatedBy: 'SYSTEM-SEED',
      },
    ],
    quotes: [
      {
        id: 'qt-sample-1',
        referenceId: 'IIG-BGP-482910',
        companyName: 'Delta Metro Fiber ISP Ltd.',
        contactName: 'Mahmudul Hasan',
        businessEmail: 'noc@deltametro.net.bd',
        phoneNumber: '+880 1711-224488',
        asnNumber: 'AS139420',
        serviceType: 'IP Transit',
        requiredCapacityGbps: 40,
        preferredPop: 'Singapore (Equinix SG1)',
        status: 'New',
        adminNotes: 'Awaiting optical cross-connect rack confirmation at Equinix SG1.',
        submittedAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 3 * 3600 * 1000).toISOString(),
      },
      {
        id: 'qt-sample-2',
        referenceId: 'IIG-BGP-731504',
        companyName: 'Apex FinTech Clearing Corp.',
        contactName: 'Nadia Rahman',
        businessEmail: 'infra@apexfintech.io',
        phoneNumber: '+880 1819-550112',
        asnNumber: 'AS141022',
        serviceType: 'IPLC',
        requiredCapacityGbps: 10,
        preferredPop: 'London (Telehouse North)',
        status: 'LOA Issued',
        adminNotes: 'Dual 1+1 wet+dry SMW-5 + Benapole ITC diversity quote dispatched.',
        reviewedBy: 'NOC Head',
        submittedAt: new Date(Date.now() - 28 * 3600 * 1000).toISOString(),
        updatedAt: new Date(Date.now() - 18 * 3600 * 1000).toISOString(),
      },
    ],
  };
}

export function loadIigCmsStore(): IigCmsStoreData {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(DB_PATH)) {
      const seed = createDefaultStore();
      fs.writeFileSync(DB_PATH, JSON.stringify(seed, null, 2), 'utf-8');
      return seed;
    }
    const raw = fs.readFileSync(DB_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<IigCmsStoreData>;
    const defaults = createDefaultStore();
    return {
      version: parsed.version || 3,
      sectionConfig: parsed.sectionConfig
        ? {
            ...defaults.sectionConfig,
            ...parsed.sectionConfig,
            quickStats:
              Array.isArray(parsed.sectionConfig.quickStats) &&
              parsed.sectionConfig.quickStats.length > 0
                ? parsed.sectionConfig.quickStats
                : defaults.sectionConfig.quickStats,
          }
        : defaults.sectionConfig,
      services: Array.isArray(parsed.services) ? parsed.services : defaults.services,
      pops: Array.isArray(parsed.pops) ? parsed.pops : defaults.pops,
      quotes: Array.isArray(parsed.quotes) ? parsed.quotes : defaults.quotes,
      connectors: parsed.connectors
        ? { ...defaults.connectors, ...parsed.connectors }
        : defaults.connectors,
      maintenanceEvents: Array.isArray(parsed.maintenanceEvents)
        ? parsed.maintenanceEvents
        : defaults.maintenanceEvents,
      accessPolicy: parsed.accessPolicy
        ? { ...defaults.accessPolicy, ...parsed.accessPolicy }
        : defaults.accessPolicy,
      tenantGrants:
        parsed.tenantGrants && typeof parsed.tenantGrants === 'object'
          ? parsed.tenantGrants
          : {},
      packageRequests: Array.isArray(parsed.packageRequests)
        ? parsed.packageRequests
        : [],
      updatedAt: parsed.updatedAt || defaults.updatedAt,
    };
  } catch {
    return createDefaultStore();
  }
}

export function sweepExpiredIigGrants(store: IigCmsStoreData): boolean {
  let dirty = false;
  const nowMs = Date.now();
  const nowIsoStr = new Date(nowMs).toISOString();

  for (const grant of Object.values(store.tenantGrants || {})) {
    if (grant.iigPackageStatus === 'Demo' && grant.demoExpiresAt) {
      const exp = new Date(grant.demoExpiresAt).getTime();
      if (Number.isFinite(exp) && exp <= nowMs) {
        grant.iigPackageStatus = 'Disabled';
        grant.updatedAt = nowIsoStr;
        dirty = true;
      }
    }
    if (grant.headAccessFromIig === 'Demo' && grant.headDemoExpiresAt) {
      const exp = new Date(grant.headDemoExpiresAt).getTime();
      if (Number.isFinite(exp) && exp <= nowMs) {
        grant.headAccessFromIig = 'Disabled';
        grant.updatedAt = nowIsoStr;
        dirty = true;
      }
    }
  }

  for (const reqItem of store.packageRequests || []) {
    if (reqItem.status === 'Demo Active' && reqItem.demoExpiresAt) {
      const exp = new Date(reqItem.demoExpiresAt).getTime();
      if (Number.isFinite(exp) && exp <= nowMs) {
        reqItem.status = 'Expired';
        reqItem.updatedAt = nowIsoStr;
        dirty = true;
      }
    }
  }
  return dirty;
}

export function saveIigCmsStore(store: IigCmsStoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  store.updatedAt = new Date().toISOString();
  const tmpPath = `${DB_PATH}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(store, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
}

export function sanitizeCmsId(raw: string, fallbackPrefix: string): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 96);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

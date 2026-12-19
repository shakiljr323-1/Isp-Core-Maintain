import crypto from 'crypto';
import fs from 'fs';
import path from 'path';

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

export interface IigStaffMember {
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
  passcodeHash: string;
  lastLoginAt?: string;
  createdAt: string;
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

export interface IigRtbhRuleRecord {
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

export interface IigPortalStoreState {
  companyProfile: IigCompanyProfile;
  roles: IigRoleDefinition[];
  staff: IigStaffMember[];
  circuits: IigWholesaleCircuit[];
  bgpSessions: IigBgpSession[];
  subseaSystems: IigSubseaSystem[];
  settlements: IigSwiftSettlement[];
  rfoReports: IigRfoReport[];
  regulatoryRecords: IigRegulatoryRecord[];
  auditLogs: IigAuditLogEntry[];
  rtbhRules: IigRtbhRuleRecord[];
}

export const ALL_IIG_PERMISSIONS: Array<{
  key: IigPermissionKey;
  label: string;
  category: 'NOC & Subsea' | 'Wholesale & Billing' | 'Governance & RBAC';
  description: string;
}> = [
  {
    key: 'view_global_map',
    label: 'Global CLS & Subsea Telemetry',
    category: 'NOC & Subsea',
    description: 'Inspect global submarine landing stations, repeater OSNR, and PoP latency.',
  },
  {
    key: 'manage_subsea_faults',
    label: 'COTDR Fault & Repair Ship Control',
    category: 'NOC & Subsea',
    description: 'Flag subsea shunt faults, cable-ship ETA, and wet-to-dry protection switches.',
  },
  {
    key: 'manage_bgp_peering',
    label: 'Tier-1 BGP & IXP Traffic Engineering',
    category: 'NOC & Subsea',
    description: 'Drain/failover Telia, NTT, TATA, SGIX/DE-CIX sessions and verify RPKI.',
  },
  {
    key: 'issue_rfo_reports',
    label: 'Publish Carrier RFO Reports',
    category: 'NOC & Subsea',
    description: 'Draft and issue formal SLA Reason-for-Outage documents for MNC buyers.',
  },
  {
    key: 'view_wholesale_circuits',
    label: 'View Wholesale & IRU Circuits',
    category: 'Wholesale & Billing',
    description: 'Inspect 10G–400G IPLC, IP transit, and subsea wavelength inventories.',
  },
  {
    key: 'provision_wholesale_circuits',
    label: 'Provision Carrier & MNC Waves',
    category: 'Wholesale & Billing',
    description: 'Create new wholesale leases, cross-border ITC circuits, and customer quotes.',
  },
  {
    key: 'view_swift_billing',
    label: 'View Multi-Currency SWIFT Treasury',
    category: 'Wholesale & Billing',
    description: 'Access USD/SGD/EUR/AED/BDT carrier invoices and bilateral netting status.',
  },
  {
    key: 'approve_swift_settlements',
    label: 'Reconcile SWIFT / Wire Settlements',
    category: 'Wholesale & Billing',
    description: 'Create invoices, verify MT103 wire refs, and approve carrier settlements.',
  },
  {
    key: 'view_regulatory_audit',
    label: 'BTRC, Customs & Audit Trail',
    category: 'Governance & RBAC',
    description: 'Inspect BTRC IIG quota, cross-border ITC filings, and immutable audit logs.',
  },
  {
    key: 'manage_iig_roles',
    label: 'IIG Role & Staff RBAC Administration',
    category: 'Governance & RBAC',
    description: 'Create staff accounts, assign executive/NOC positions, and edit role permissions.',
  },
];

export const IIG_FX_TO_USD: Record<IigCurrency, number> = {
  USD: 1,
  SGD: 1 / 1.34,
  EUR: 1 / 0.92,
  AED: 1 / 3.67,
  BDT: 1 / 119.5,
};

const DATA_DIR = path.resolve(process.cwd(), 'data');
const IIG_STORE_FILE = path.join(DATA_DIR, 'iig-portal-store.json');

export function hashIigPasscode(raw: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(raw, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyIigPasscode(raw: string, storedHash: string): boolean {
  const [salt, keyHex] = String(storedHash || '').split(':');
  if (!salt || !keyHex) return false;
  try {
    const derived = crypto.scryptSync(raw, salt, 64);
    const storedBuf = Buffer.from(keyHex, 'hex');
    if (derived.length !== storedBuf.length) return false;
    return crypto.timingSafeEqual(derived, storedBuf);
  } catch {
    return false;
  }
}

export function resolveEffectivePermissions(
  roles: IigRoleDefinition[],
  staff: IigStaffMember
): IigPermissionKey[] {
  const roleDef = roles.find((r) => r.key === staff.roleKey);
  const base = new Set<IigPermissionKey>(roleDef?.defaultPermissions || []);
  for (const extra of staff.customPermissions || []) {
    base.add(extra);
  }
  for (const denied of staff.deniedPermissions || []) {
    base.delete(denied);
  }
  return Array.from(base);
}

export function toPublicStaffView(
  roles: IigRoleDefinition[],
  staff: IigStaffMember
): IigStaffPublicView {
  return {
    id: staff.id,
    employeeCode: staff.employeeCode,
    fullName: staff.fullName,
    email: staff.email,
    designation: staff.designation,
    department: staff.department,
    popRegion: staff.popRegion,
    roleKey: staff.roleKey,
    status: staff.status,
    mfaRequired: staff.mfaRequired,
    customPermissions: staff.customPermissions || [],
    deniedPermissions: staff.deniedPermissions || [],
    effectivePermissions: resolveEffectivePermissions(roles, staff),
    lastLoginAt: staff.lastLoginAt,
    createdAt: staff.createdAt,
  };
}

export function appendIigAuditLog(
  store: IigPortalStoreState,
  entry: Omit<IigAuditLogEntry, 'id' | 'createdAt'>
): void {
  store.auditLogs.unshift({
    id: `iig-aud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    ...entry,
    createdAt: new Date().toISOString(),
  });
  if (store.auditLogs.length > 250) {
    store.auditLogs = store.auditLogs.slice(0, 250);
  }
}

export function buildDefaultIigPortalStore(): IigPortalStoreState {
  const now = new Date().toISOString();
  const demoPassHash = hashIigPasscode('iig2026');

  const roles: IigRoleDefinition[] = [
    {
      key: 'iig_ceo',
      title: 'Managing Director / CEO',
      department: 'Executive Board',
      clearanceLevel: 'L4 Executive',
      summary: 'Full global oversight across Subsea IRUs, SWIFT Treasury, BTRC Governance, and Staff RBAC.',
      defaultPermissions: [
        'view_global_map',
        'manage_subsea_faults',
        'manage_bgp_peering',
        'view_wholesale_circuits',
        'provision_wholesale_circuits',
        'view_swift_billing',
        'approve_swift_settlements',
        'issue_rfo_reports',
        'view_regulatory_audit',
        'manage_iig_roles',
      ],
      updatedAt: now,
    },
    {
      key: 'iig_vp_carrier',
      title: 'VP International Carrier & Peering',
      department: 'Global Carrier Relations',
      clearanceLevel: 'L3 Management',
      summary: 'Manages Tier-1 Transit (Arelion/NTT/TATA), IXP peering, Subsea MIUs, and Carrier Deals.',
      defaultPermissions: [
        'view_global_map',
        'manage_bgp_peering',
        'view_wholesale_circuits',
        'provision_wholesale_circuits',
        'view_swift_billing',
        'issue_rfo_reports',
        'view_regulatory_audit',
      ],
      updatedAt: now,
    },
    {
      key: 'iig_noc_head',
      title: 'Head of Global NOC & Subsea Engineering',
      department: 'Global Subsea NOC',
      clearanceLevel: 'L3 Management',
      summary: 'Leads 24/7 CLS/COTDR optical ops, wet-to-dry BGP failover, DDoS mitigation, and formal RFO sign-off.',
      defaultPermissions: [
        'view_global_map',
        'manage_subsea_faults',
        'manage_bgp_peering',
        'view_wholesale_circuits',
        'issue_rfo_reports',
        'view_regulatory_audit',
      ],
      updatedAt: now,
    },
    {
      key: 'iig_noc_engineer',
      title: 'L2/L3 BGP & Optical Shift Engineer',
      department: 'Global Subsea NOC',
      clearanceLevel: 'L2 Operations',
      summary: 'Shift-level BGP peering checks, subsea shunt telemetry updates, and RFO drafting (No commercial/RBAC access).',
      defaultPermissions: [
        'view_global_map',
        'manage_subsea_faults',
        'manage_bgp_peering',
        'view_wholesale_circuits',
        'issue_rfo_reports',
      ],
      updatedAt: now,
    },
    {
      key: 'iig_wholesale_sales',
      title: 'Global Wholesale & Enterprise Account Director',
      department: 'International Commercial',
      clearanceLevel: 'L3 Management',
      summary: 'Provisions 10G–400G IPLC/Transit leases for MNCs & downstream ISPs; issues carrier quotes.',
      defaultPermissions: [
        'view_global_map',
        'view_wholesale_circuits',
        'provision_wholesale_circuits',
        'view_swift_billing',
      ],
      updatedAt: now,
    },
    {
      key: 'iig_finance_swift',
      title: 'International Settlements & SWIFT Treasury Officer',
      department: 'Cross-Border Finance',
      clearanceLevel: 'L3 Management',
      summary: 'Manages multi-currency USD/SGD/EUR/AED/BDT carrier invoices, SWIFT MT103 refs, and bilateral netting.',
      defaultPermissions: [
        'view_wholesale_circuits',
        'view_swift_billing',
        'approve_swift_settlements',
        'view_regulatory_audit',
      ],
      updatedAt: now,
    },
    {
      key: 'iig_regulatory',
      title: 'BTRC & Cross-Border Regulatory Officer',
      department: 'Compliance & Legal',
      clearanceLevel: 'L3 Management',
      summary: 'Audits BTRC IIG quota, cross-border ITC capacity customs logs, RPKI security, and RBAC audit trails.',
      defaultPermissions: [
        'view_global_map',
        'view_wholesale_circuits',
        'view_swift_billing',
        'view_regulatory_audit',
      ],
      updatedAt: now,
    },
    {
      key: 'iig_partner_client',
      title: 'MNC / Carrier Partner Portal User',
      department: 'External Carrier Partner',
      clearanceLevel: 'L1 Partner',
      summary: 'Scoped self-service partner access for circuit SLA, latency, formal RFOs, and own multi-currency invoices.',
      defaultPermissions: [
        'view_global_map',
        'view_wholesale_circuits',
        'view_swift_billing',
      ],
      updatedAt: now,
    },
  ];

  const staff: IigStaffMember[] = [
    {
      id: 'iig-stf-1',
      employeeCode: 'IIG-CEO-01',
      fullName: 'Tariqul Islam Chowdhury',
      email: 't.chowdhury@apexiig.global',
      designation: 'Managing Director & CEO',
      department: 'Executive Board',
      popRegion: 'Dhaka HQ · Singapore SG1',
      roleKey: 'iig_ceo',
      status: 'Active',
      mfaRequired: true,
      customPermissions: [],
      deniedPermissions: [],
      passcodeHash: demoPassHash,
      lastLoginAt: now,
      createdAt: now,
    },
    {
      id: 'iig-stf-2',
      employeeCode: 'IIG-CAR-01',
      fullName: 'Nadia Rahman',
      email: 'nadia.peering@apexiig.global',
      designation: 'VP International Carrier & Peering',
      department: 'Global Carrier Relations',
      popRegion: 'Singapore Equinix SG1',
      roleKey: 'iig_vp_carrier',
      status: 'Active',
      mfaRequired: true,
      customPermissions: [],
      deniedPermissions: [],
      passcodeHash: demoPassHash,
      createdAt: now,
    },
    {
      id: 'iig-stf-3',
      employeeCode: 'IIG-NOC-01',
      fullName: 'Engr. Mahmudul Hasan',
      email: 'mahmud.noc@apexiig.global',
      designation: 'Head of Global NOC & Subsea',
      department: 'Global Subsea NOC',
      popRegion: "Cox's Bazar CLS · Dhaka Core",
      roleKey: 'iig_noc_head',
      status: 'Active',
      mfaRequired: true,
      customPermissions: [],
      deniedPermissions: [],
      passcodeHash: demoPassHash,
      createdAt: now,
    },
    {
      id: 'iig-stf-4',
      employeeCode: 'IIG-ENG-01',
      fullName: 'Farhan Sadik',
      email: 'farhan.bgp@apexiig.global',
      designation: 'L3 BGP & Optical Shift Engineer',
      department: 'Global Subsea NOC',
      popRegion: 'Singapore / Dhaka Shift A',
      roleKey: 'iig_noc_engineer',
      status: 'Active',
      mfaRequired: false,
      customPermissions: [],
      deniedPermissions: [],
      passcodeHash: demoPassHash,
      createdAt: now,
    },
    {
      id: 'iig-stf-5',
      employeeCode: 'IIG-SLS-01',
      fullName: 'Sabrina Afrin',
      email: 'sabrina.wholesale@apexiig.global',
      designation: 'Global Wholesale Account Director',
      department: 'International Commercial',
      popRegion: 'London Telehouse · APAC Desk',
      roleKey: 'iig_wholesale_sales',
      status: 'Active',
      mfaRequired: false,
      customPermissions: [],
      deniedPermissions: [],
      passcodeHash: demoPassHash,
      createdAt: now,
    },
    {
      id: 'iig-stf-6',
      employeeCode: 'IIG-FIN-01',
      fullName: 'Kamrul Ahsan FCA',
      email: 'kamrul.swift@apexiig.global',
      designation: 'International SWIFT Treasury Officer',
      department: 'Cross-Border Finance',
      popRegion: 'Dhaka HQ · Offshore Escrow',
      roleKey: 'iig_finance_swift',
      status: 'Active',
      mfaRequired: true,
      customPermissions: [],
      deniedPermissions: [],
      passcodeHash: demoPassHash,
      createdAt: now,
    },
    {
      id: 'iig-stf-7',
      employeeCode: 'IIG-REG-01',
      fullName: 'Barrister Nafisa Karim',
      email: 'nafisa.compliance@apexiig.global',
      designation: 'BTRC & Cross-Border Regulatory Officer',
      department: 'Compliance & Legal',
      popRegion: 'Dhaka BTRC Liaison Desk',
      roleKey: 'iig_regulatory',
      status: 'Active',
      mfaRequired: true,
      customPermissions: [],
      deniedPermissions: [],
      passcodeHash: demoPassHash,
      createdAt: now,
    },
    {
      id: 'iig-stf-8',
      employeeCode: 'IIG-PRT-01',
      fullName: 'Marcus Tan (Singtel Global Partner)',
      email: 'carrier-ops@singtel-partner.sg',
      designation: 'Regional Carrier Account Lead',
      department: 'External Carrier Partner',
      popRegion: 'Singapore Tuas / SG1',
      roleKey: 'iig_partner_client',
      status: 'Active',
      mfaRequired: false,
      customPermissions: [],
      deniedPermissions: [],
      passcodeHash: demoPassHash,
      createdAt: now,
    },
  ];

  const circuits: IigWholesaleCircuit[] = [
    {
      id: 'cir-1',
      circuitCode: 'IIG-WL-100G-SG01',
      customerName: 'Apex Global Bank APAC',
      country: 'Singapore',
      corridor: 'Dhaka Core -> Cox Bazar CLS -> Tuas SG1',
      serviceType: 'IPLC / IEPL',
      capacityGbps: 100,
      protectionMode: 'Diversity Trio (Wet+Dry)',
      contractType: '15-Yr IRU',
      monthlyUsd: 16800,
      annualOmUsd: 24500,
      rttMs: 36.2,
      packetLossPct: 0.001,
      status: 'Active',
      provisionedBy: 'Sabrina Afrin',
      createdAt: now,
    },
    {
      id: 'cir-2',
      circuitCode: 'IIG-TR-400G-BD04',
      customerName: 'Summit Metro NISP Consortium',
      country: 'Bangladesh',
      corridor: 'Dhaka BDIX -> Singapore Equinix SG1 + Marseille',
      serviceType: 'IP Transit',
      capacityGbps: 400,
      protectionMode: 'Protected 1+1',
      contractType: '3-Yr Lease',
      monthlyUsd: 38400,
      annualOmUsd: 42000,
      rttMs: 37.8,
      packetLossPct: 0.002,
      status: 'Active',
      provisionedBy: 'Nadia Rahman',
      createdAt: now,
    },
    {
      id: 'cir-3',
      circuitCode: 'IIG-DW-100G-DXB2',
      customerName: 'Emirates Cloud Edge FZ-LLC',
      country: 'UAE',
      corridor: 'Cox Bazar -> Fujairah CLS -> Equinix DX1',
      serviceType: 'Subsea Wavelength',
      capacityGbps: 100,
      protectionMode: 'Protected 1+1',
      contractType: '15-Yr IRU',
      monthlyUsd: 19200,
      annualOmUsd: 26800,
      rttMs: 74.5,
      packetLossPct: 0.003,
      status: 'Active',
      provisionedBy: 'Sabrina Afrin',
      createdAt: now,
    },
    {
      id: 'cir-4',
      circuitCode: 'IIG-ITC-40G-KOL1',
      customerName: 'Bengal Fintech Clearing Ltd.',
      country: 'India',
      corridor: 'Dhaka -> Benapole-Petrapole ITC -> Kolkata POP',
      serviceType: 'Cross-Border ITC',
      capacityGbps: 40,
      protectionMode: 'Protected 1+1',
      contractType: 'Annual Commit',
      monthlyUsd: 5400,
      annualOmUsd: 8200,
      rttMs: 11.4,
      packetLossPct: 0.0,
      status: 'Active',
      provisionedBy: 'Nadia Rahman',
      createdAt: now,
    },
  ];

  const bgpSessions: IigBgpSession[] = [
    {
      id: 'bgp-1',
      peerName: 'Telia / Arelion Tier-1',
      asn: 'AS1299',
      popLocation: 'Singapore Equinix SG1',
      pathType: 'Subsea SMW-5',
      capacityGbps: 400,
      utilizationGbps: 268,
      rttMs: 36.4,
      rpkiStatus: 'Strict ROA',
      state: 'Established',
      lastChangedBy: 'Engr. Mahmudul Hasan',
      updatedAt: now,
    },
    {
      id: 'bgp-2',
      peerName: 'NTT Communications Global',
      asn: 'AS2914',
      popLocation: 'Singapore & Tokyo',
      pathType: 'Subsea SMW-6',
      capacityGbps: 400,
      utilizationGbps: 214,
      rttMs: 38.1,
      rpkiStatus: 'Strict ROA',
      state: 'Established',
      lastChangedBy: 'Nadia Rahman',
      updatedAt: now,
    },
    {
      id: 'bgp-3',
      peerName: 'TATA Communications ITC',
      asn: 'AS6453',
      popLocation: 'Chennai / Benapole ITC',
      pathType: 'Terrestrial ITC',
      capacityGbps: 200,
      utilizationGbps: 74,
      rttMs: 28.9,
      rpkiStatus: 'Valid',
      state: 'Established',
      lastChangedBy: 'Farhan Sadik',
      updatedAt: now,
    },
    {
      id: 'bgp-4',
      peerName: 'SGIX & DE-CIX Remote Peering',
      asn: 'AS58715',
      popLocation: 'Singapore / Frankfurt',
      pathType: 'IXP Peering',
      capacityGbps: 200,
      utilizationGbps: 142,
      rttMs: 35.8,
      rpkiStatus: 'Strict ROA',
      state: 'Established',
      lastChangedBy: 'Nadia Rahman',
      updatedAt: now,
    },
  ];

  const subseaSystems: IigSubseaSystem[] = [
    {
      id: 'sub-smw5',
      name: 'SEA-ME-WE-5 (Eastbound + Westbound)',
      clsPair: 'Kuakata CLS <-> Tuas SG1 / Marseille',
      ownedMiu: 32.5,
      litGbps: 800,
      capacityTbps: 1.6,
      pfeKv: 8.4,
      osnrDb: 21.8,
      status: 'Operational',
      updatedAt: now,
    },
    {
      id: 'sub-smw6',
      name: 'SEA-ME-WE-6 Express Ring',
      clsPair: "Cox's Bazar CLS <-> Singapore / Fujairah",
      ownedMiu: 48.0,
      litGbps: 1200,
      capacityTbps: 2.4,
      pfeKv: 9.1,
      osnrDb: 23.4,
      status: 'Operational',
      updatedAt: now,
    },
    {
      id: 'sub-itc',
      name: 'Benapole-Akhaura Terrestrial ITC',
      clsPair: 'Dhaka Core <-> Kolkata / Mumbai CLS',
      ownedMiu: 18.0,
      litGbps: 400,
      capacityTbps: 0.8,
      pfeKv: 0,
      osnrDb: 26.2,
      status: 'Operational',
      updatedAt: now,
    },
  ];

  const settlements: IigSwiftSettlement[] = [
    {
      id: 'stl-1',
      invoiceNo: 'SWIFT-2026-8841',
      counterparty: 'Apex Global Bank APAC',
      country: 'Singapore',
      direction: 'Receivable',
      amount: 22512,
      currency: 'SGD',
      usdEquivalent: 16800,
      swiftRef: 'MT103-DBSGSG-99412',
      status: 'Settled',
      dueDate: '2026-12-10',
      settledBy: 'Kamrul Ahsan FCA',
      settledAt: now,
      createdAt: now,
    },
    {
      id: 'stl-2',
      invoiceNo: 'SWIFT-2026-8854',
      counterparty: 'Emirates Cloud Edge FZ-LLC',
      country: 'UAE',
      direction: 'Receivable',
      amount: 70464,
      currency: 'AED',
      usdEquivalent: 19200,
      swiftRef: 'PENDING-ENBD-AE',
      status: 'Pending SWIFT',
      dueDate: '2026-12-22',
      createdAt: now,
    },
    {
      id: 'stl-3',
      invoiceNo: 'CAR-NET-2026-412',
      counterparty: 'Telia / Arelion Transit AB',
      country: 'Sweden',
      direction: 'Payable',
      amount: 12880,
      currency: 'EUR',
      usdEquivalent: 14000,
      swiftRef: 'MT103-SEBSESS-4418',
      status: 'Bilateral Netted',
      dueDate: '2026-12-15',
      settledBy: 'Kamrul Ahsan FCA',
      settledAt: now,
      createdAt: now,
    },
  ];

  const rfoReports: IigRfoReport[] = [
    {
      id: 'rfo-1',
      rfoCode: 'RFO-IIG-2026-019',
      title: 'Wet-to-Dry Protection Switch during Straits Maintenance Window',
      affectedSystem: 'SEA-ME-WE-5 Segment S4 (Tuas Approach)',
      outageMinutes: 0,
      protectionSwitchMs: 42,
      rootCause: 'Planned consortium repeater shunt power balancing at Tuas CLS.',
      remediation: 'Pre-shifted Eastbound BGP communities to SMW-6 & Benapole ITC with 42ms ASON switchover.',
      slaCreditPct: 0,
      issuedBy: 'Engr. Mahmudul Hasan',
      createdAt: now,
    },
  ];

  const regulatoryRecords: IigRegulatoryRecord[] = [
    {
      id: 'reg-1',
      authority: 'BTRC IIG',
      referenceNo: 'BTRC/IIG/2026-Q4-014',
      title: 'Quarterly International Bandwidth Utilization & Tariff Filing',
      status: 'Compliant',
      quotaUtilizedPct: 68.4,
      auditor: 'Barrister Nafisa Karim',
      updatedAt: now,
    },
    {
      id: 'reg-2',
      authority: 'Cross-Border ITC',
      referenceNo: 'ITC/BEN-AKH/2026-119',
      title: 'Terrestrial Diversity Capacity Customs & Border Inspection Certificate',
      status: 'Verified',
      quotaUtilizedPct: 49.0,
      auditor: 'Barrister Nafisa Karim',
      updatedAt: now,
    },
    {
      id: 'reg-3',
      authority: 'APNIC / RPKI',
      referenceNo: 'APNIC-ROA-AS58715-2026',
      title: 'IPv4/IPv6 RPKI Cryptographic Route Origin Authorization Audit',
      status: 'Compliant',
      quotaUtilizedPct: 100,
      auditor: 'Engr. Mahmudul Hasan',
      updatedAt: now,
    },
  ];

  const auditLogs: IigAuditLogEntry[] = [
    {
      id: 'iig-aud-init',
      actorCode: 'IIG-CEO-01',
      actorName: 'Tariqul Islam Chowdhury',
      roleKey: 'iig_ceo',
      action: 'Initialized Multinational IIG Governance Workspace',
      target: 'AS58715 · 8 Organizational Positions',
      details: 'Activated role-based access control across Executive, Carrier, Subsea NOC, Commercial, SWIFT Treasury, and Regulatory desks.',
      createdAt: now,
    },
  ];

  const rtbhRules: IigRtbhRuleRecord[] = [
    {
      id: 'rtbh-seed-1',
      ruleCode: 'DDOS-2026-409',
      prefix: '103.133.204.0/24',
      mode: 'FlowSpec Scrubbing (138901:999)',
      community: '138901:999',
      reason: 'UDP/NTP Amplification Guard (18.4 Gbps peaked at SG1 edge)',
      customerName: 'Delta Metro Fiber ISP Ltd.',
      status: 'Active',
      announcedBy: 'Engr. Mahmudul Hasan',
      createdAt: now,
    },
    {
      id: 'rtbh-seed-2',
      ruleCode: 'RTBH-2026-388',
      prefix: '103.214.156.42/32',
      mode: 'RTBH Blackhole (65535:666)',
      community: '65535:666',
      reason: 'SYN Flood on Gaming Edge Node — Auto-withdrawn after 30m',
      customerName: 'Apex FinTech Clearing Corp.',
      status: 'Withdrawn',
      announcedBy: 'Nadia Rahman',
      createdAt: new Date(Date.now() - 86400 * 1000).toISOString(),
      withdrawnBy: 'Nadia Rahman',
      withdrawnAt: new Date(Date.now() - 84600 * 1000).toISOString(),
    },
  ];

  return {
    companyProfile: {
      brandName: 'ALOBD Ltd IIG Carrier Portal',
      legalEntity: 'ALOBD Ltd (International Internet Gateway Division)',
      asn: 'AS58715',
      btrcIigLicenseNo: 'BTRC/LL/IIG-2026-009',
      swiftBic: 'ALOBBDDHXXX',
      headquarters: 'Dhaka Gulshan-2 · Singapore Equinix SG1',
      primaryDomain: 'iig.alobd.com',
      nocHotline: '+880 9612-880900 / +65 6812-4400',
    },
    roles,
    staff,
    circuits,
    bgpSessions,
    subseaSystems,
    settlements,
    rfoReports,
    regulatoryRecords,
    auditLogs,
    rtbhRules,
  };
}

export function loadIigPortalStore(): IigPortalStoreState {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
    if (!fs.existsSync(IIG_STORE_FILE)) {
      const seed = buildDefaultIigPortalStore();
      fs.writeFileSync(IIG_STORE_FILE, JSON.stringify(seed, null, 2), 'utf8');
      return seed;
    }
    const raw = fs.readFileSync(IIG_STORE_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<IigPortalStoreState>;
    const defaults = buildDefaultIigPortalStore();
    return {
      companyProfile: parsed.companyProfile || defaults.companyProfile,
      roles: Array.isArray(parsed.roles) && parsed.roles.length > 0 ? parsed.roles : defaults.roles,
      staff: Array.isArray(parsed.staff) && parsed.staff.length > 0 ? parsed.staff : defaults.staff,
      circuits: Array.isArray(parsed.circuits) ? parsed.circuits : defaults.circuits,
      bgpSessions: Array.isArray(parsed.bgpSessions) ? parsed.bgpSessions : defaults.bgpSessions,
      subseaSystems: Array.isArray(parsed.subseaSystems) ? parsed.subseaSystems : defaults.subseaSystems,
      settlements: Array.isArray(parsed.settlements) ? parsed.settlements : defaults.settlements,
      rfoReports: Array.isArray(parsed.rfoReports) ? parsed.rfoReports : defaults.rfoReports,
      regulatoryRecords: Array.isArray(parsed.regulatoryRecords)
        ? parsed.regulatoryRecords
        : defaults.regulatoryRecords,
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : defaults.auditLogs,
      rtbhRules: Array.isArray(parsed.rtbhRules) ? parsed.rtbhRules : defaults.rtbhRules,
    };
  } catch {
    return buildDefaultIigPortalStore();
  }
}

export function saveIigPortalStore(store: IigPortalStoreState): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpFile = `${IIG_STORE_FILE}.${process.pid}.tmp`;
  fs.writeFileSync(tmpFile, JSON.stringify(store, null, 2), 'utf8');
  fs.renameSync(tmpFile, IIG_STORE_FILE);
}

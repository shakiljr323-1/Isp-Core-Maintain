import type {
  AuditLogEntry,
  BillingCycleConfig,
  BillingTransaction,
  ConnectionRequest,
  IspProfile,
  LoginBanner,
  MarketingCheckIn,
  MarketingLead,
  MikrotikRouter,
  OltDevice,
  OpticalSplitter,
  PackagePlan,
  PopStation,
  PortalRole,
  StaffAccount,
  StaffPermission,
  StaffTier,
  Subscriber,
  SupportTicket,
  TenantBrandPublic,
  TicketTopic,
  TodoTask,
  WorkspaceData,
} from '../types';
import {
  addDidLocal,
  addIptspResellerLocal,
  addSipAccountLocal,
  addSipTrunkLocal,
  deleteSipTrunkLocal,
  loadIptspState,
  logCdrAndChargeLocal,
  rechargeWalletLocal,
  updateDidLocal,
  updateIptspResellerLocal,
  updatePbxLocal,
  updateRateCardRuleLocal,
  updateSipAccountLocal,
  updateSipTrunkLocal,
  updateVoiceGatewayLocal,
} from '../utils/iptspStore';

const DEMO_DB_KEY = 'fibercore_static_demo_db_v1';
const DEMO_TOKEN_PREFIX = 'demo-local-token:';

export const ALL_DEMO_PERMISSIONS: StaffPermission[] = [
  'view_olt_dbm',
  'reboot_onu',
  'create_customer',
  'edit_splitter_map',
  'toggle_pppoe',
  'view_billing',
  'manage_tickets',
  'mkt_add_leads',
  'mkt_upload_csv',
  'mkt_edit_remarks',
  'mkt_send_bulk_sms',
];

interface DemoTokenPayload {
  role: PortalRole;
  actorId: string;
  actorName: string;
  userId?: string;
  employeeCode?: string;
  staffTier?: StaffTier;
  marketingLevel?: 'officer' | 'leader';
  permissions: StaffPermission[];
}

interface StaticDemoDb {
  version: number;
  systemWalletBalance: number;
  masterClaimed: boolean;
  publicShowcaseEnabled: boolean;
  ispProfile: IspProfile;
  loginBanner: LoginBanner;
  billingCycleConfig: BillingCycleConfig;
  activeTenant: TenantBrandPublic;
  packages: PackagePlan[];
  popStations: PopStation[];
  routers: MikrotikRouter[];
  olts: OltDevice[];
  splitters: OpticalSplitter[];
  subscribers: Subscriber[];
  staff: StaffAccount[];
  transactions: BillingTransaction[];
  tickets: SupportTicket[];
  connectionRequests: ConnectionRequest[];
  todoTasks: TodoTask[];
  ticketTopics: TicketTopic[];
  marketingLeads: MarketingLead[];
  marketingCheckIns: MarketingCheckIn[];
  auditLogs: AuditLogEntry[];
  showcaseLeads: Array<Record<string, unknown>>;
  customRoles: Array<Record<string, unknown>>;
  featureFlags: Record<string, boolean>;
  smsLogs: Array<Record<string, unknown>>;
  carrierSync: Record<string, { rawJson: string; updatedAt: string; updatedBy: string; revision: number }>;
  extras: Record<string, unknown>;
}

function nowIso(): string {
  return new Date().toISOString();
}

function makeId(prefix: string): string {
  return `${prefix}-${Math.random().toString(36).slice(2, 8)}-${Date.now().toString(36)}`;
}

function encodeDemoToken(payload: DemoTokenPayload): string {
  try {
    const json = JSON.stringify(payload);
    const b64 = btoa(unescape(encodeURIComponent(json)));
    return `${DEMO_TOKEN_PREFIX}${b64}`;
  } catch {
    return `${DEMO_TOKEN_PREFIX}fallback`;
  }
}

export function decodeDemoToken(token?: string | null): DemoTokenPayload | null {
  if (!token || !token.startsWith(DEMO_TOKEN_PREFIX)) return null;
  try {
    const raw = token.slice(DEMO_TOKEN_PREFIX.length);
    const json = decodeURIComponent(escape(atob(raw)));
    const parsed = JSON.parse(json) as DemoTokenPayload;
    if (parsed && parsed.role && parsed.actorName) return parsed;
    return null;
  } catch {
    return null;
  }
}

export function isStaticDemoResponseFailure(res: Response, bodyText: string): boolean {
  if (res.status === 404 || res.status === 405 || res.status === 501 || res.status === 502 || res.status === 503) {
    return true;
  }
  const ct = (res.headers.get('content-type') || '').toLowerCase();
  const trimmed = bodyText.trim().slice(0, 80).toLowerCase();
  if (ct.includes('text/html') || trimmed.startsWith('<!doctype') || trimmed.startsWith('<html')) {
    return true;
  }
  return false;
}

function buildSeedDb(): StaticDemoDb {
  const now = nowIso();
  const packages: PackagePlan[] = [
    { id: 'pkg-10', name: 'Alo 10 Mbps Home', speedMbps: 10, monthlyFee: 500, connectionType: 'PPPoE', contentionRatio: '1:8' },
    { id: 'pkg-20', name: 'Alo 20 Mbps Starter', speedMbps: 20, monthlyFee: 650, connectionType: 'PPPoE', contentionRatio: '1:8' },
    { id: 'pkg-30', name: 'Alo 30 Mbps Stream', speedMbps: 30, monthlyFee: 800, connectionType: 'PPPoE', contentionRatio: '1:6' },
    { id: 'pkg-50', name: 'Alo 50 Mbps Ultra', speedMbps: 50, monthlyFee: 1000, connectionType: 'PPPoE', contentionRatio: '1:4' },
    { id: 'pkg-70', name: 'Alo 70 Mbps Fiber Pro', speedMbps: 70, monthlyFee: 1200, connectionType: 'PPPoE', contentionRatio: '1:4' },
    { id: 'pkg-100', name: 'Alo 100 Mbps Gamer', speedMbps: 100, monthlyFee: 1600, connectionType: 'PPPoE', contentionRatio: '1:2' },
    { id: 'pkg-200', name: 'Alo 200 Mbps Corporate DIA', speedMbps: 200, monthlyFee: 4500, connectionType: 'Corporate', contentionRatio: '1:1' },
  ];

  const popStations: PopStation[] = [
    {
      id: 'pop-mirpur-01',
      name: 'Mirpur-10 Core POP',
      code: 'MPR-CORE-01',
      zone: 'Mirpur / Pallabi',
      city: 'Dhaka',
      district: 'Dhaka',
      latitude: 23.8069,
      longitude: 90.3687,
      upsBackupHours: 10,
      routerId: 'rt-pop-02',
      oltCount: 2,
      address: 'House 14, Road 2, Block A, Mirpur 10, Dhaka',
      status: 'Online',
    },
    {
      id: 'pop-uttara-01',
      name: 'Uttara Sector-7 POP',
      code: 'UTR-POP-01',
      zone: 'Uttara / Airport',
      city: 'Dhaka',
      district: 'Dhaka',
      latitude: 23.8686,
      longitude: 90.3988,
      upsBackupHours: 8,
      routerId: 'rt-pop-03',
      oltCount: 2,
      address: 'Plot 8, Road 12, Sector 7, Uttara, Dhaka',
      status: 'Online',
    },
    {
      id: 'pop-gulshan-01',
      name: 'Banani-Gulshan Core POP',
      code: 'BNI-CORE-02',
      zone: 'Banani / Gulshan',
      city: 'Dhaka',
      district: 'Dhaka',
      latitude: 23.7937,
      longitude: 90.4066,
      upsBackupHours: 12,
      routerId: 'rt-core-01',
      oltCount: 3,
      address: 'Tower 42, Road 11, Banani, Dhaka',
      status: 'Online',
    },
    {
      id: 'pop-ctg-01',
      name: 'Chattogram Agrabad POP',
      code: 'CTG-POP-01',
      zone: 'Agrabad / Nasirabad',
      city: 'Chattogram',
      district: 'Chattogram',
      latitude: 22.3237,
      longitude: 91.8123,
      upsBackupHours: 9,
      routerId: 'rt-pop-04',
      oltCount: 2,
      address: 'Sheikh Mujib Road, Agrabad, Chattogram',
      status: 'Online',
    },
  ];

  const routers: MikrotikRouter[] = [
    {
      id: 'rt-core-01',
      name: 'DHAKA-CORE-CCR2116',
      host: '103.145.120.2',
      port: 8728,
      zone: 'Banani / Gulshan Core',
      wanInterface: 'sfp-sfpplus1-IIG',
      status: 'Connected',
      cpuLoadPct: 24,
      memoryUsedPct: 38,
      activePppoe: 842,
      rxMbps: 4210,
      txMbps: 1840,
      mode: 'Direct API',
      popId: 'pop-gulshan-01',
      vendor: 'MikroTik',
      lastSyncedAt: now,
    } as unknown as MikrotikRouter,
    {
      id: 'rt-pop-02',
      name: 'MIRPUR-CCR1036-02',
      host: '10.200.10.2',
      port: 8728,
      zone: 'Mirpur / Pallabi',
      wanInterface: 'sfp1-CORE-RING',
      status: 'Connected',
      cpuLoadPct: 31,
      memoryUsedPct: 44,
      activePppoe: 1124,
      rxMbps: 2680,
      txMbps: 920,
      mode: 'WireGuard VPN',
      popId: 'pop-mirpur-01',
      vendor: 'MikroTik',
      lastSyncedAt: now,
    } as unknown as MikrotikRouter,
    {
      id: 'rt-pop-03',
      name: 'UTTARA-CCR1036-03',
      host: '10.200.12.2',
      port: 8728,
      zone: 'Uttara / Airport',
      wanInterface: 'sfp1-CORE-RING',
      status: 'Connected',
      cpuLoadPct: 27,
      memoryUsedPct: 41,
      activePppoe: 916,
      rxMbps: 2150,
      txMbps: 780,
      mode: 'WireGuard VPN',
      popId: 'pop-uttara-01',
      vendor: 'MikroTik',
      lastSyncedAt: now,
    } as unknown as MikrotikRouter,
    {
      id: 'rt-pop-04',
      name: 'CTG-AGRABAD-MX204',
      host: '10.200.40.2',
      port: 8728,
      zone: 'Chattogram Agrabad',
      wanInterface: 'xe-0/0/0-NTTN',
      status: 'Connected',
      cpuLoadPct: 19,
      memoryUsedPct: 33,
      activePppoe: 648,
      rxMbps: 1790,
      txMbps: 610,
      mode: 'Direct API',
      popId: 'pop-ctg-01',
      vendor: 'Juniper',
      lastSyncedAt: now,
    } as unknown as MikrotikRouter,
  ];

  const olts: OltDevice[] = [
    {
      id: 'olt-vsol-01',
      name: 'MPR-VSOL-GPON-01',
      brand: 'VSOL',
      ponType: 'GPON',
      host: '10.100.1.10',
      snmpPort: 161,
      totalPorts: 8,
      zone: 'Mirpur 10',
      status: 'Online',
      uptime: '84d 12h',
      temperatureC: 41,
      popId: 'pop-mirpur-01',
      lastPolledAt: now,
    } as unknown as OltDevice,
    {
      id: 'olt-bdcom-02',
      name: 'BNI-BDCOM-EPON-02',
      brand: 'BDCOM',
      ponType: 'EPON',
      host: '10.100.2.10',
      snmpPort: 161,
      totalPorts: 8,
      zone: 'Banani / Gulshan',
      status: 'Online',
      uptime: '112d 05h',
      temperatureC: 39,
      popId: 'pop-gulshan-01',
      lastPolledAt: now,
    } as unknown as OltDevice,
    {
      id: 'olt-huawei-04',
      name: 'UTR-HUAWEI-MA5608T',
      brand: 'Huawei',
      ponType: 'GPON',
      host: '10.100.3.10',
      snmpPort: 161,
      totalPorts: 16,
      zone: 'Uttara Sector 7',
      status: 'Online',
      uptime: '146d 19h',
      temperatureC: 37,
      popId: 'pop-uttara-01',
      lastPolledAt: now,
    } as unknown as OltDevice,
  ];

  const splitters: OpticalSplitter[] = [
    {
      id: 'spl-01',
      code: 'SPL-MPR-01',
      name: 'Mirpur 10 Block-C TJ-01',
      zone: 'Mirpur 10',
      oltId: 'olt-vsol-01',
      ponPort: 'GPON 0/1',
      ratio: '1:8',
      totalPorts: 8,
      usedPorts: 3,
      lat: 23.8075,
      lng: 90.3694,
      address: 'Road 4, Block C, Mirpur 10',
      fiberInputDbm: -4.2,
    } as unknown as OpticalSplitter,
    {
      id: 'spl-02',
      code: 'SPL-MPR-02',
      name: 'Pallabi Bus Stand TJ-02',
      zone: 'Pallabi',
      oltId: 'olt-vsol-01',
      ponPort: 'GPON 0/2',
      ratio: '1:16',
      totalPorts: 16,
      usedPorts: 2,
      lat: 23.8211,
      lng: 90.3652,
      address: 'Pallabi Section 12, Mirpur',
      fiberInputDbm: -5.1,
    } as unknown as OpticalSplitter,
    {
      id: 'spl-03',
      code: 'SPL-BNI-01',
      name: 'Banani Road-11 Corporate TJ',
      zone: 'Banani',
      oltId: 'olt-bdcom-02',
      ponPort: 'EPON 0/1',
      ratio: '1:8',
      totalPorts: 8,
      usedPorts: 1,
      lat: 23.7942,
      lng: 90.4055,
      address: 'Road 11, Banani, Dhaka',
      fiberInputDbm: -3.6,
    } as unknown as OpticalSplitter,
    {
      id: 'spl-04',
      code: 'SPL-UTR-01',
      name: 'Uttara Sector-7 Lake TJ',
      zone: 'Uttara',
      oltId: 'olt-huawei-04',
      ponPort: 'GPON 0/1',
      ratio: '1:16',
      totalPorts: 16,
      usedPorts: 2,
      lat: 23.8698,
      lng: 90.3976,
      address: 'Road 9, Sector 7, Uttara',
      fiberInputDbm: -4.8,
    } as unknown as OpticalSplitter,
  ];

  const subscribers: Subscriber[] = [
    {
      id: 'sub-1001',
      userId: 'FC-1001',
      fullName: 'Tanvir Ahmed Chowdhury',
      phone: '01711223344',
      address: 'Flat 4B, House 22, Block C, Mirpur 10',
      connectionType: 'PPPoE',
      packageName: 'Alo 70 Mbps Fiber Pro',
      speedMbps: 70,
      monthlyFee: 1200,
      billingDay: 5,
      nextBillingDate: '2027-01-05',
      dueAmount: 1200,
      walletBalance: 0,
      status: 'Due',
      mikrotikId: 'rt-pop-02',
      pppoeUsername: 'alo_tanvir1001',
      staticIp: '',
      liveIp: '10.10.20.14',
      vlanId: 101,
      uptime: '14d 06h 22m',
      currentRxMbps: 48.6,
      currentTxMbps: 18.2,
      oltId: 'olt-vsol-01',
      ponPort: 'GPON 0/1',
      splitterId: 'spl-01',
      splitterPort: 2,
      onuMac: 'E0:67:B3:11:4A:01',
      onuModel: 'VSOL V2801SG',
      onuRxDbm: -18.45,
      onuTxDbm: 2.15,
      oltTxDbm: 4.5,
      oltToSplitterMeters: 1250,
      splitterToOnuMeters: 340,
      fiberDistanceKm: 1.59,
      opticalHealth: 'Optimal',
      resellerId: 'stf-res-01',
      lastLaserPollAt: now,
      createdAt: '2025-08-14T10:00:00.000Z',
    },
    {
      id: 'sub-1002',
      userId: 'FC-1002',
      fullName: 'Apex Logistics Bangladesh Ltd',
      phone: '01819556677',
      address: 'Level 7, Tower 42, Road 11, Banani',
      connectionType: 'Corporate',
      packageName: 'Alo 200 Mbps Corporate DIA',
      speedMbps: 200,
      monthlyFee: 4500,
      billingDay: 1,
      nextBillingDate: '2027-01-01',
      dueAmount: 0,
      walletBalance: 1500,
      status: 'Active',
      mikrotikId: 'rt-core-01',
      pppoeUsername: 'corp_apex1002',
      staticIp: '103.145.121.14/30',
      liveIp: '103.145.121.14',
      vlanId: 205,
      uptime: '42d 11h 04m',
      currentRxMbps: 164.2,
      currentTxMbps: 88.4,
      oltId: 'olt-bdcom-02',
      ponPort: 'EPON 0/1',
      splitterId: 'spl-03',
      splitterPort: 1,
      onuMac: 'C4:70:0B:92:18:22',
      onuModel: 'BDCOM P1501D1',
      onuRxDbm: -16.1,
      onuTxDbm: 2.34,
      oltTxDbm: 5.1,
      oltToSplitterMeters: 780,
      splitterToOnuMeters: 160,
      fiberDistanceKm: 0.94,
      opticalHealth: 'Optimal',
      lastLaserPollAt: now,
      createdAt: '2025-05-03T10:00:00.000Z',
    },
    {
      id: 'sub-1003',
      userId: 'FC-1003',
      fullName: 'Nusrat Jahan Mim',
      phone: '01678901234',
      address: 'House 19, Road 8, Sector 7, Uttara',
      connectionType: 'PPPoE',
      packageName: 'Alo 50 Mbps Ultra',
      speedMbps: 50,
      monthlyFee: 1000,
      billingDay: 10,
      nextBillingDate: '2027-01-10',
      dueAmount: 0,
      walletBalance: 200,
      status: 'Active',
      mikrotikId: 'rt-pop-03',
      pppoeUsername: 'res_uttara_nusrat',
      staticIp: '',
      liveIp: '10.12.30.42',
      vlanId: 112,
      uptime: '9d 14h 11m',
      currentRxMbps: 34.8,
      currentTxMbps: 11.4,
      oltId: 'olt-huawei-04',
      ponPort: 'GPON 0/1',
      splitterId: 'spl-04',
      splitterPort: 3,
      onuMac: 'A4:56:CC:21:8B:11',
      onuModel: 'Huawei HG8145V5',
      onuRxDbm: -24.8,
      onuTxDbm: 1.9,
      oltTxDbm: 4.8,
      oltToSplitterMeters: 1920,
      splitterToOnuMeters: 480,
      fiberDistanceKm: 2.4,
      opticalHealth: 'Weak Signal',
      resellerId: 'stf-res-01',
      lastLaserPollAt: now,
      createdAt: '2025-09-22T10:00:00.000Z',
    },
    {
      id: 'sub-1004',
      userId: 'FC-1004',
      fullName: 'Kamrul Hasan',
      phone: '01911778899',
      address: 'Road 6, Pallabi Section 12, Mirpur',
      connectionType: 'PPPoE',
      packageName: 'Alo 30 Mbps Stream',
      speedMbps: 30,
      monthlyFee: 800,
      billingDay: 15,
      nextBillingDate: '2027-01-15',
      dueAmount: 800,
      walletBalance: 0,
      status: 'Suspended',
      mikrotikId: 'rt-pop-02',
      pppoeUsername: 'alo_kamrul1004',
      staticIp: '',
      liveIp: '0.0.0.0',
      vlanId: 101,
      uptime: '0m',
      currentRxMbps: 0,
      currentTxMbps: 0,
      oltId: 'olt-vsol-01',
      ponPort: 'GPON 0/2',
      splitterId: 'spl-02',
      splitterPort: 4,
      onuMac: 'E0:67:B3:99:1C:08',
      onuModel: 'VSOL V2801SG',
      onuRxDbm: -38.5,
      onuTxDbm: 0,
      oltTxDbm: 4.5,
      oltToSplitterMeters: 1450,
      splitterToOnuMeters: 520,
      fiberDistanceKm: 1.97,
      opticalHealth: 'LOS / Critical',
      resellerId: 'stf-res-01',
      lastLaserPollAt: now,
      createdAt: '2025-11-01T10:00:00.000Z',
    },
    {
      id: 'sub-1005',
      userId: 'FC-1005',
      fullName: 'Sadia Afrin',
      phone: '01755661122',
      address: 'Flat 3A, House 12, Block C, Mirpur 10',
      connectionType: 'PPPoE',
      packageName: 'Alo 100 Mbps Gamer',
      speedMbps: 100,
      monthlyFee: 1600,
      billingDay: 5,
      nextBillingDate: '2027-01-05',
      dueAmount: 0,
      walletBalance: 500,
      status: 'Active',
      mikrotikId: 'rt-pop-02',
      pppoeUsername: 'alo_sadia1005',
      staticIp: '',
      liveIp: '10.10.20.89',
      vlanId: 101,
      uptime: '27d 03h 55m',
      currentRxMbps: 72.1,
      currentTxMbps: 24.6,
      oltId: 'olt-vsol-01',
      ponPort: 'GPON 0/1',
      splitterId: 'spl-01',
      splitterPort: 5,
      onuMac: 'F4:23:9C:71:3D:15',
      onuModel: 'ZTE F670L',
      onuRxDbm: -17.2,
      onuTxDbm: 2.28,
      oltTxDbm: 4.5,
      oltToSplitterMeters: 1250,
      splitterToOnuMeters: 210,
      fiberDistanceKm: 1.46,
      opticalHealth: 'Optimal',
      resellerId: 'stf-res-01',
      lastLaserPollAt: now,
      createdAt: '2026-01-11T10:00:00.000Z',
    },
    {
      id: 'sub-1006',
      userId: 'FC-1006',
      fullName: 'Mehedi Hasan Shuvo',
      phone: '01511224488',
      address: 'House 3, Road 14, Sector 7, Uttara',
      connectionType: 'PPPoE',
      packageName: 'Alo 20 Mbps Starter',
      speedMbps: 20,
      monthlyFee: 650,
      billingDay: 1,
      nextBillingDate: '2027-01-01',
      dueAmount: 0,
      walletBalance: 0,
      status: 'Active',
      mikrotikId: 'rt-pop-03',
      pppoeUsername: 'res_uttara_shuvo',
      staticIp: '',
      liveIp: '10.12.30.77',
      vlanId: 112,
      uptime: '18d 09h 14m',
      currentRxMbps: 15.9,
      currentTxMbps: 6.2,
      oltId: 'olt-huawei-04',
      ponPort: 'GPON 0/1',
      splitterId: 'spl-04',
      splitterPort: 6,
      onuMac: 'A4:56:CC:88:42:99',
      onuModel: 'Huawei EG8141A5',
      onuRxDbm: -19.8,
      onuTxDbm: 2.05,
      oltTxDbm: 4.8,
      oltToSplitterMeters: 1620,
      splitterToOnuMeters: 290,
      fiberDistanceKm: 1.91,
      opticalHealth: 'Optimal',
      resellerId: 'stf-res-02',
      lastLaserPollAt: now,
      createdAt: '2026-03-04T10:00:00.000Z',
    },
  ];

  const staff: StaffAccount[] = [
    {
      id: 'stf-admin-01',
      employeeCode: 'SYS-01',
      username: 'admin_dhaka',
      fullName: 'Engr. Rafiqul Islam (System Engineer)',
      role: 'admin',
      staffTier: 'system-engineer',
      permissions: [...ALL_DEMO_PERMISSIONS],
      zone: 'All Dhaka POPs',
      popId: 'pop-mirpur-01',
      phone: '01711000111',
      walletBalance: 48500,
      active: true,
      createdById: 'system-master',
      createdByCode: 'HEAD-01',
      createdByName: 'Head of Operations',
      createdAt: '2025-01-10T09:00:00.000Z',
    },
    {
      id: 'stf-acc-01',
      employeeCode: 'ACC-01',
      username: 'accounts_dhaka',
      fullName: 'Sharmin Sultana (Accounts & VAT Officer)',
      role: 'accounts',
      staffTier: 'accounts-officer',
      permissions: ['view_billing', 'manage_tickets'],
      zone: 'Headquarters Finance',
      popId: 'pop-gulshan-01',
      phone: '01711000501',
      walletBalance: 120000,
      active: true,
      createdById: 'system-master',
      createdByCode: 'HEAD-01',
      createdByName: 'Head of Operations',
      createdAt: '2025-01-11T09:00:00.000Z',
    },
    {
      id: 'stf-noc-01',
      employeeCode: 'NOC-01',
      username: 'noc_tanvir',
      fullName: 'Tanvir Hasan (Senior NOC Operator)',
      role: 'noc',
      staffTier: 'noc-operator',
      permissions: ['view_olt_dbm', 'reboot_onu', 'edit_splitter_map', 'toggle_pppoe', 'manage_tickets'],
      zone: 'Dhaka Core NOC (Mirpur / Gulshan)',
      popId: 'pop-mirpur-01',
      phone: '01711000191',
      walletBalance: 0,
      active: true,
      createdById: 'stf-admin-01',
      createdByCode: 'SYS-01',
      createdByName: 'Engr. Rafiqul Islam',
      createdAt: '2025-01-12T09:00:00.000Z',
    },
    {
      id: 'stf-engr-01',
      employeeCode: 'ENG-01',
      username: 'engr_lead',
      fullName: 'Engr. Rashedul Islam (POP & Field Engineer)',
      role: 'engineer',
      staffTier: 'field-engineer',
      permissions: ['view_olt_dbm', 'reboot_onu', 'create_customer', 'edit_splitter_map', 'manage_tickets'],
      zone: 'Mirpur / Pallabi / Kazipara',
      popId: 'pop-mirpur-01',
      phone: '01811000222',
      walletBalance: 4200,
      active: true,
      createdById: 'stf-admin-01',
      createdByCode: 'SYS-01',
      createdByName: 'Engr. Rafiqul Islam',
      createdAt: '2025-01-15T09:00:00.000Z',
    },
    {
      id: 'stf-engr-04',
      employeeCode: 'ENG-04',
      username: 'engr_mirpur',
      fullName: 'Engr. Mahmudul Karim (Field Engineer)',
      role: 'engineer',
      staffTier: 'field-engineer',
      permissions: ['view_olt_dbm', 'reboot_onu', 'create_customer', 'edit_splitter_map', 'manage_tickets'],
      zone: 'Mirpur / Pallabi',
      popId: 'pop-mirpur-01',
      phone: '01811000224',
      walletBalance: 3400,
      active: true,
      createdById: 'stf-admin-01',
      createdByCode: 'SYS-01',
      createdByName: 'Engr. Rafiqul Islam',
      createdAt: '2025-01-20T09:00:00.000Z',
    },
    {
      id: 'stf-cc-01',
      employeeCode: 'CC-01',
      username: 'cc_farhana',
      fullName: 'Farhana Akter (Call Center Support Agent)',
      role: 'callcenter',
      staffTier: 'call-center',
      permissions: ['view_olt_dbm', 'view_billing', 'manage_tickets'],
      zone: 'Dhaka Central Hotline Desk',
      popId: 'pop-mirpur-01',
      phone: '01611000441',
      walletBalance: 0,
      active: true,
      createdById: 'stf-admin-01',
      createdByCode: 'SYS-01',
      createdByName: 'Engr. Rafiqul Islam',
      createdAt: '2025-03-04T09:00:00.000Z',
    },
    {
      id: 'stf-res-01',
      employeeCode: 'RES-01',
      username: 'reseller_mirpur',
      fullName: 'Al-Amin Telecom (Mirpur MAC Reseller)',
      role: 'reseller',
      staffTier: 'reseller',
      permissions: ['create_customer', 'view_billing', 'manage_tickets'],
      zone: 'Mirpur 10 / Pallabi / Kazipara',
      phone: '01911445566',
      walletBalance: 28500,
      commissionPct: 15,
      active: true,
      popId: 'pop-mirpur-01',
      resellerBrandName: 'Al-Amin Metro Fiber',
      overdraftLimitBdt: 15000,
      totalProfitEarnedBdt: 42850,
      createdById: 'system-master',
      createdByCode: 'HEAD-01',
      createdByName: 'Head of Operations',
      createdAt: '2025-02-01T09:00:00.000Z',
    },
    {
      id: 'stf-res-02',
      employeeCode: 'RES-02',
      username: 'reseller_uttara',
      fullName: 'Uttara Link Broadband (MAC Reseller)',
      role: 'reseller',
      staffTier: 'reseller',
      permissions: ['create_customer', 'view_billing', 'manage_tickets'],
      zone: 'Uttara Sector 7 / 11',
      phone: '01711445577',
      walletBalance: 19200,
      commissionPct: 20,
      active: true,
      popId: 'pop-uttara-01',
      resellerBrandName: 'Uttara Link Fiber',
      overdraftLimitBdt: 10000,
      totalProfitEarnedBdt: 31400,
      createdById: 'system-master',
      createdByCode: 'HEAD-01',
      createdByName: 'Head of Operations',
      createdAt: '2025-02-15T09:00:00.000Z',
    },
    {
      id: 'stf-mkt-tl-01',
      employeeCode: 'MKT-TL-01',
      username: 'mkt_leader',
      fullName: 'Imran Hossain (Marketing Team Leader)',
      role: 'marketing',
      staffTier: 'marketing-leader',
      marketingLevel: 'leader',
      permissions: ['mkt_add_leads', 'mkt_upload_csv', 'mkt_edit_remarks', 'mkt_send_bulk_sms'],
      zone: 'Dhaka North Sales',
      popId: 'pop-uttara-01',
      phone: '01711998801',
      walletBalance: 0,
      active: true,
      createdById: 'system-master',
      createdByCode: 'HEAD-01',
      createdByName: 'Head of Operations',
      createdAt: '2025-02-20T09:00:00.000Z',
    },
    {
      id: 'stf-mkt-01',
      employeeCode: 'MKT-01',
      username: 'mkt_exec',
      fullName: 'Sabbir Ahmed (Marketing Executive)',
      role: 'marketing',
      staffTier: 'marketing-executive',
      marketingLevel: 'officer',
      permissions: ['mkt_add_leads', 'mkt_edit_remarks'],
      zone: 'Mirpur & Uttara Field',
      popId: 'pop-mirpur-01',
      phone: '01711998802',
      walletBalance: 0,
      active: true,
      createdById: 'stf-mkt-tl-01',
      createdByCode: 'MKT-TL-01',
      createdByName: 'Imran Hossain',
      createdAt: '2025-03-01T09:00:00.000Z',
    },
  ];

  const transactions: BillingTransaction[] = [
    {
      id: 'tx-1001',
      userId: 'FC-1002',
      subscriberName: 'Apex Logistics Bangladesh Ltd',
      amount: 4500,
      gateway: 'bKash',
      trxId: 'BKS9A238K1',
      status: 'Completed',
      note: 'Monthly DIA invoice settled',
      createdAt: now,
    } as unknown as BillingTransaction,
    {
      id: 'tx-1002',
      userId: 'FC-1003',
      subscriberName: 'Nusrat Jahan Mim',
      amount: 1000,
      gateway: 'Nagad',
      trxId: 'NGD77412P9',
      status: 'Completed',
      note: 'Auto-reconciled webhook',
      createdAt: now,
    } as unknown as BillingTransaction,
    {
      id: 'tx-1003',
      userId: 'FC-1005',
      subscriberName: 'Sadia Afrin',
      amount: 1600,
      gateway: 'bKash',
      trxId: 'BKS44190M3',
      status: 'Completed',
      note: 'Self-Care online payment',
      createdAt: now,
    } as unknown as BillingTransaction,
  ];

  const tickets: SupportTicket[] = [
    {
      id: 'tkt-1001',
      ticketNo: 'TKT-2026-101',
      userId: 'FC-1004',
      subscriberName: 'Kamrul Hasan',
      category: 'LOS / Fiber Cut',
      priority: 'Critical',
      message: 'Red LOS light blinking on ONU after road construction near Pallabi.',
      status: 'Open',
      assignedTo: 'ENG-04',
      splitterCode: 'SPL-MPR-02',
      splitterLocation: 'Pallabi Section 12, Mirpur',
      createdAt: now,
    },
    {
      id: 'tkt-1002',
      ticketNo: 'TKT-2026-102',
      userId: 'FC-1003',
      subscriberName: 'Nusrat Jahan Mim',
      category: 'Slow Speed',
      priority: 'Standard',
      message: 'Optical signal dropped to -24.8 dBm during peak evening hours.',
      status: 'In Progress',
      assignedTo: 'NOC-01',
      splitterCode: 'SPL-UTR-01',
      splitterLocation: 'Road 9, Sector 7, Uttara',
      createdAt: now,
    },
  ];

  const connectionRequests: ConnectionRequest[] = [
    {
      id: 'req-101',
      fullName: 'Farid Uddin Ahmed',
      phone: '01722334455',
      address: 'House 7, Road 5, Mirpur 11',
      connectionType: 'PPPoE',
      packageName: 'Alo 50 Mbps Ultra',
      speedMbps: 50,
      monthlyFee: 1000,
      status: 'Pending',
      createdAt: now,
    },
  ];

  const marketingLeads: MarketingLead[] = [
    {
      id: 'lead-01',
      fullName: 'Skyline IT Park',
      phone: '01711889900',
      address: 'Road 11, Banani',
      area: 'Banani',
      packageInterest: 'Alo 200 Mbps Corporate DIA',
      status: 'Interested',
      remarks: 'Needs /29 public IP and dual NTTN SLA.',
      assignedTo: 'MKT-01',
      createdAt: now,
    } as unknown as MarketingLead,
  ];

  const auditLogs: AuditLogEntry[] = [
    {
      id: 'aud-01',
      category: 'System',
      action: 'Demo Mode Ready',
      target: '/api/*',
      summary: 'Standalone Cloudflare static Demo Mode initialized with pre-seeded National ISP data.',
      actorName: 'ALOBD Demo Engine',
      actorCode: 'HEAD-01',
      popZone: 'Headquarters',
      createdAt: now,
    } as unknown as AuditLogEntry,
  ];

  return {
    version: 1,
    systemWalletBalance: 842500,
    masterClaimed: true,
    publicShowcaseEnabled: true,
    ispProfile: {
      companyName: 'ALOBD Ltd',
      portalUrl: typeof window !== 'undefined' ? window.location.origin : 'https://portal.alobd.com',
      selfcareUrl: typeof window !== 'undefined' ? `${window.location.origin}/client` : 'https://portal.alobd.com/client',
      hotline: '+880 1700-009900',
      supportEmail: 'sales@alobd.com',
      radiusServerIp: '103.145.120.10',
      autoSuspendOnDue: true,
      portalReachable: true,
      selfcareReachable: true,
      portalLatencyMs: 14,
      lastPortalCheckAt: now,
    },
    loginBanner: {
      enabled: true,
      title: 'Interactive Static Demo Mode',
      message: 'All 8 role portals (HEAD-01, SYS-01, NOC-01, ENG-01, CC-01, RES-01, MKT-01, FC-1001) run locally via browser storage.',
      severity: 'info',
      updatedAt: now,
      updatedBy: 'HEAD-01',
    },
    billingCycleConfig: {
      enabled: true,
      defaultBillingDay: 5,
      graceDays: 3,
      autoSuspendEnabled: true,
      reminderDaysBefore: 2,
      lastRunAt: now,
    } as unknown as BillingCycleConfig,
    activeTenant: {
      id: 'tenant-alobd',
      companyName: 'ALOBD Ltd',
      subdomain: 'alobd',
      customDomain: 'portal.alobd.com',
      primaryColor: '#06b6d4',
      logoMonogram: 'AL',
      supportHotline: '+880 1700-009900',
      supportEmail: 'sales@alobd.com',
      plan: 'NTTN Carrier Unlimited',
      status: 'Active',
    } as unknown as TenantBrandPublic,
    packages,
    popStations,
    routers,
    olts,
    splitters,
    subscribers,
    staff,
    transactions,
    tickets,
    connectionRequests,
    todoTasks: [
      {
        id: 'todo-01',
        title: 'Inspect high attenuation on SPL-UTR-01 port 3',
        type: 'Task',
        dueAt: '2026-12-22T10:00:00.000Z',
        assignedTo: 'ENG-04',
        completed: false,
        createdAt: now,
      },
    ],
    ticketTopics: [
      { id: 'topic-1', name: 'LOS / Fiber Cut', slaHours: 4, defaultAssigneeRole: 'engineer', active: true },
      { id: 'topic-2', name: 'Slow Speed', slaHours: 8, defaultAssigneeRole: 'admin', active: true },
      { id: 'topic-3', name: 'Billing Query', slaHours: 12, defaultAssigneeRole: 'admin', active: true },
    ],
    marketingLeads,
    marketingCheckIns: [],
    auditLogs,
    showcaseLeads: [],
    customRoles: [],
    featureFlags: {
      publicShowcaseEnabled: true,
      autoBillingEnabled: true,
      radiusCoaEnabled: true,
      ddosShieldEnabled: true,
      iptvEnabled: true,
      tr069Enabled: true,
      whatsappAlertsEnabled: true,
      btrcIpdrEnabled: true,
    },
    smsLogs: [],
    carrierSync: {},
    extras: {},
  };
}

function loadDemoDb(): StaticDemoDb {
  if (typeof window === 'undefined') return buildSeedDb();
  try {
    const raw = window.localStorage.getItem(DEMO_DB_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as StaticDemoDb;
      if (parsed && parsed.version === 1 && Array.isArray(parsed.subscribers) && Array.isArray(parsed.staff)) {
        if (parsed.publicShowcaseEnabled !== false) parsed.publicShowcaseEnabled = true;
        return parsed;
      }
    }
  } catch {
    // Re-seed if corrupt
  }
  const seeded = buildSeedDb();
  saveDemoDb(seeded);
  return seeded;
}

function saveDemoDb(db: StaticDemoDb): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(DEMO_DB_KEY, JSON.stringify(db));
  } catch {
    // Ignore quota limits
  }
}

function parseJsonBody(body?: BodyInit | null): Record<string, unknown> {
  if (!body || typeof body !== 'string') return {};
  try {
    return (JSON.parse(body) as Record<string, unknown>) || {};
  } catch {
    return {};
  }
}

function buildAuthResponse(payload: DemoTokenPayload, redirectPath: string) {
  return {
    token: encodeDemoToken(payload),
    role: payload.role,
    actorId: payload.actorId,
    actorName: payload.actorName,
    userId: payload.userId,
    employeeCode: payload.employeeCode,
    staffTier: payload.staffTier,
    marketingLevel: payload.marketingLevel,
    permissions: payload.permissions,
    redirectPath,
  };
}

function buildWorkspaceForSession(db: StaticDemoDb, session: DemoTokenPayload | null): WorkspaceData {
  const role: PortalRole = session?.role || 'system';
  if (role === 'client') {
    const sub =
      db.subscribers.find((s) => s.userId === session?.userId) ||
      db.subscribers[0];
    const splitter = db.splitters.find((sp) => sp.id === sub?.splitterId) || null;
    const olt = db.olts.find((o) => o.id === sub?.oltId) || null;
    const router = db.routers.find((r) => r.id === sub?.mikrotikId);
    return {
      role: 'client',
      actorName: sub?.fullName || session?.actorName || 'Customer',
      actorId: sub?.id,
      ispProfile: db.ispProfile,
      packages: db.packages,
      loginBanner: db.loginBanner,
      subscriber: sub,
      splitter,
      olt: olt ? { id: olt.id, name: olt.name, ponType: (olt as unknown as { ponType?: string }).ponType || 'GPON', status: olt.status } : null,
      routerName: router?.name || 'MIRPUR-CCR1036-02',
      transactions: db.transactions.filter((t) => t.userId === sub?.userId),
      tickets: db.tickets.filter((t) => t.userId === sub?.userId),
      activeTenant: db.activeTenant,
    };
  }

  const resellerProfile =
    role === 'reseller'
      ? db.staff.find((s) => s.id === session?.actorId || s.employeeCode === session?.employeeCode) ||
        db.staff.find((s) => s.role === 'reseller') ||
        null
      : null;

  return {
    role,
    actorName: session?.actorName || 'Head of Operations (Demo)',
    actorId: session?.actorId || 'system-master',
    employeeCode: session?.employeeCode || 'HEAD-01',
    staffTier: session?.staffTier,
    marketingLevel: session?.marketingLevel,
    permissions: session?.permissions || ALL_DEMO_PERMISSIONS,
    systemWalletBalance: db.systemWalletBalance,
    ispProfile: db.ispProfile,
    packages: db.packages,
    routers: db.routers,
    olts: db.olts,
    splitters: db.splitters,
    subscribers:
      role === 'reseller' && resellerProfile
        ? db.subscribers.filter((s) => s.resellerId === resellerProfile.id || !s.resellerId)
        : db.subscribers,
    staff: db.staff,
    reseller: resellerProfile,
    transactions: db.transactions,
    speedTests: [],
    tickets: db.tickets,
    connectionRequests: db.connectionRequests,
    serverMetrics: {
      cpuLoadPct: 21,
      ramUsedMb: 1840,
      ramTotalMb: 8192,
      ramProfile: 'Cloudflare Static Demo',
      uptimeSec: 1843200,
      nodeVersion: 'demo-local',
    },
    loginBanner: db.loginBanner,
    popStations: db.popStations,
    radiusSessions: [],
    billingCycleConfig: db.billingCycleConfig,
    smsLogs: db.smsLogs as never[],
    todoTasks: db.todoTasks,
    ticketTopics: db.ticketTopics,
    twoFactor: { enabled: false, updatedAt: nowIso() } as never,
    discoveredOnus: [],
    alertBotConfig: { enabled: false } as never,
    alertLogs: [],
    resellerTopUpRequests: [],
    inventoryItems: [],
    fiberCoreLogs: [],
    backboneRoutes: [],
    corporateTunnels: [],
    wholesaleLinks: [],
    fieldAssets: [],
    ipdrLogs: [],
    stockLedger: [],
    popPowerTelemetry: [],
    mushakInvoices: [],
    upstreamCosts: [],
    staffPayroll: [],
    tr069Routers: [],
    netflowStats: [],
    marketingCheckIns: db.marketingCheckIns,
    marketingLeads: db.marketingLeads,
    marketingCampaigns: [],
    connectionOrders: [],
    corporateQuotations: [],
    darkFiberLeases: [],
    popBulkLogs: [],
    massOutageAlerts: [],
    auditLogs: db.auditLogs,
    activeTenant: db.activeTenant,
  };
}

function resolveStaffAccount(db: StaticDemoDb, rawIdentifier: string): DemoTokenPayload {
  const clean = rawIdentifier.trim();
  const upper = clean.toUpperCase();
  const lower = clean.toLowerCase();

  // 1. Head of Operations
  if (['HEAD-01', 'HEAD', 'MASTER', 'HEAD_OPS', 'SYSTEM'].includes(upper) || lower.startsWith('demo_head')) {
    return {
      role: 'system',
      actorId: 'system-master',
      actorName: 'Head of Operations (Demo)',
      employeeCode: upper.startsWith('DEMO_') ? 'DEMO-HEAD' : 'HEAD-01',
      staffTier: 'head-ops',
      permissions: [...ALL_DEMO_PERMISSIONS],
    };
  }

  // 2. Client subscriber ID login via unified login screen
  const sub = db.subscribers.find(
    (s) => s.userId.toUpperCase() === upper || s.pppoeUsername.toLowerCase() === lower || s.phone === clean
  );
  if (sub || upper.startsWith('FC-')) {
    const matchedSub = sub || db.subscribers[0];
    return {
      role: 'client',
      actorId: matchedSub.id,
      actorName: matchedSub.fullName,
      userId: matchedSub.userId,
      employeeCode: matchedSub.userId,
      staffTier: 'client',
      permissions: [],
    };
  }

  // 3. Exact staff directory match
  const foundStaff = db.staff.find(
    (s) => s.employeeCode?.toUpperCase() === upper || s.username?.toLowerCase() === lower
  );
  if (foundStaff) {
    return {
      role: foundStaff.role,
      actorId: foundStaff.id,
      actorName: foundStaff.fullName,
      employeeCode: foundStaff.employeeCode,
      staffTier: foundStaff.staffTier,
      marketingLevel: foundStaff.marketingLevel,
      permissions: foundStaff.permissions || [...ALL_DEMO_PERMISSIONS],
    };
  }

  // 4. Shorthand role aliases (guaranteeing all 8 role logins work smoothly in demo mode)
  if (lower.startsWith('sys') || lower.startsWith('admin') || lower.startsWith('demo_sys')) {
    return {
      role: 'admin',
      actorId: 'stf-admin-01',
      actorName: 'Engr. Rafiqul Islam (System Engineer)',
      employeeCode: 'SYS-01',
      staffTier: 'system-engineer',
      permissions: [...ALL_DEMO_PERMISSIONS],
    };
  }
  if (lower.startsWith('acc')) {
    return {
      role: 'accounts',
      actorId: 'stf-acc-01',
      actorName: 'Sharmin Sultana (Accounts Officer)',
      employeeCode: 'ACC-01',
      staffTier: 'accounts-officer',
      permissions: ['view_billing', 'manage_tickets'],
    };
  }
  if (lower.startsWith('noc')) {
    return {
      role: 'noc',
      actorId: 'stf-noc-01',
      actorName: 'Tanvir Hasan (Senior NOC Operator)',
      employeeCode: 'NOC-01',
      staffTier: 'noc-operator',
      permissions: ['view_olt_dbm', 'reboot_onu', 'edit_splitter_map', 'toggle_pppoe', 'manage_tickets'],
    };
  }
  if (lower.startsWith('eng')) {
    return {
      role: 'engineer',
      actorId: 'stf-engr-01',
      actorName: 'Engr. Rashedul Islam (POP Field Engineer)',
      employeeCode: upper.startsWith('ENG-') ? upper : 'ENG-01',
      staffTier: 'field-engineer',
      permissions: ['view_olt_dbm', 'reboot_onu', 'create_customer', 'edit_splitter_map', 'manage_tickets'],
    };
  }
  if (lower.startsWith('cc') || lower.startsWith('call')) {
    return {
      role: 'callcenter',
      actorId: 'stf-cc-01',
      actorName: 'Farhana Akter (Call Center Agent)',
      employeeCode: 'CC-01',
      staffTier: 'call-center',
      permissions: ['view_olt_dbm', 'view_billing', 'manage_tickets'],
    };
  }
  if (lower.startsWith('res')) {
    return {
      role: 'reseller',
      actorId: 'stf-res-01',
      actorName: 'Al-Amin Telecom (MAC Reseller)',
      employeeCode: 'RES-01',
      staffTier: 'reseller',
      permissions: ['create_customer', 'view_billing', 'manage_tickets'],
    };
  }
  if (lower.startsWith('mkt')) {
    return {
      role: 'marketing',
      actorId: upper.includes('TL') ? 'stf-mkt-tl-01' : 'stf-mkt-01',
      actorName: upper.includes('TL') ? 'Imran Hossain (Marketing Leader)' : 'Sabbir Ahmed (Marketing Exec)',
      employeeCode: upper.includes('TL') ? 'MKT-TL-01' : 'MKT-01',
      staffTier: upper.includes('TL') ? 'marketing-leader' : 'marketing-executive',
      marketingLevel: upper.includes('TL') ? 'leader' : 'officer',
      permissions: ['mkt_add_leads', 'mkt_upload_csv', 'mkt_edit_remarks', 'mkt_send_bulk_sms'],
    };
  }

  // Fallback demo account (never throws 405)
  return {
    role: 'admin',
    actorId: 'stf-admin-01',
    actorName: `${clean || 'Demo Operator'} (System Demo)`,
    employeeCode: upper || 'SYS-01',
    staffTier: 'system-engineer',
    permissions: [...ALL_DEMO_PERMISSIONS],
  };
}

const ROLE_REDIRECT: Record<PortalRole, string> = {
  system: '/head',
  admin: '/system-engr',
  accounts: '/accounts',
  noc: '/noc',
  engineer: '/engineer',
  callcenter: '/call-center',
  reseller: '/reseller',
  marketing: '/marketing',
  client: '/client',
};

export function handleStaticDemoRequest<T>(
  rawPath: string,
  options: RequestInit = {},
  token?: string | null
): T {
  const db = loadDemoDb();
  const method = (options.method || 'GET').toUpperCase();
  const urlObj = new URL(rawPath.startsWith('http') ? rawPath : `https://demo.local${rawPath}`);
  const path = urlObj.pathname.replace(/\/+$/, '') || '/';
  const body = parseJsonBody(options.body);
  const session = decodeDemoToken(token);

  // --- AUTH ---
  if (path === '/api/auth/status') {
    return {
      needsMasterSetup: false,
      envConfigured: false,
      hasStaffAccounts: true,
    } as T;
  }
  if (path === '/api/auth/setup-master' && method === 'POST') {
    db.masterClaimed = true;
    saveDemoDb(db);
    return buildAuthResponse(
      {
        role: 'system',
        actorId: 'system-master',
        actorName: 'Head of Operations (Demo)',
        employeeCode: 'HEAD-01',
        staffTier: 'head-ops',
        permissions: [...ALL_DEMO_PERMISSIONS],
      },
      '/head'
    ) as T;
  }
  if (path === '/api/auth/staff-login' && method === 'POST') {
    const userId = String(body.userId || body.identifier || 'HEAD-01');
    const resolved = resolveStaffAccount(db, userId);
    return buildAuthResponse(resolved, ROLE_REDIRECT[resolved.role]) as T;
  }
  if (path === '/api/auth/login' && method === 'POST') {
    const portal = (String(body.portal || 'client') as PortalRole) || 'client';
    const identifier = String(body.identifier || body.userId || 'FC-1001');
    if (portal === 'client') {
      const sub =
        db.subscribers.find(
          (s) => s.userId.toUpperCase() === identifier.trim().toUpperCase()
        ) || db.subscribers[0];
      return buildAuthResponse(
        {
          role: 'client',
          actorId: sub.id,
          actorName: sub.fullName,
          userId: sub.userId,
          employeeCode: sub.userId,
          staffTier: 'client',
          permissions: [],
        },
        '/client'
      ) as T;
    }
    const resolved = resolveStaffAccount(db, identifier);
    return buildAuthResponse(resolved, ROLE_REDIRECT[resolved.role]) as T;
  }
  if (path === '/api/auth/switch-portal' && method === 'POST') {
    const targetRole = (String(body.portal || 'system') as PortalRole) || 'system';
    const explicitUserId = typeof body.userId === 'string' ? body.userId : undefined;
    if (targetRole === 'client') {
      const sub =
        db.subscribers.find((s) => s.userId === explicitUserId) || db.subscribers[0];
      return buildAuthResponse(
        {
          role: 'client',
          actorId: sub.id,
          actorName: sub.fullName,
          userId: sub.userId,
          employeeCode: sub.userId,
          staffTier: 'client',
          permissions: [],
        },
        '/client'
      ) as T;
    }
    const staffForRole = db.staff.find((s) => s.role === targetRole);
    return buildAuthResponse(
      {
        role: targetRole,
        actorId: staffForRole?.id || 'system-master',
        actorName: staffForRole?.fullName || `Head of Operations (${targetRole.toUpperCase()})`,
        employeeCode: staffForRole?.employeeCode || 'HEAD-01',
        staffTier: staffForRole?.staffTier || 'head-ops',
        marketingLevel: staffForRole?.marketingLevel,
        permissions: staffForRole?.permissions || [...ALL_DEMO_PERMISSIONS],
      },
      ROLE_REDIRECT[targetRole]
    ) as T;
  }
  if (path === '/api/auth/change-password' && method === 'POST') {
    return { updated: true, message: 'Password updated locally in Demo Mode.' } as T;
  }
  if (path === '/api/auth/2fa/setup') {
    return {
      enabled: false,
      secret: 'DEMO2FASECRETKEY',
      otpauthUri: 'otpauth://totp/ALOBD:HEAD-01?secret=DEMO2FASECRETKEY&issuer=ALOBD',
      issuer: 'ALOBD Ltd',
    } as T;
  }
  if (path === '/api/auth/2fa/verify') {
    return { enabled: true, message: '2FA verified (Demo Mode).' } as T;
  }

  // --- PUBLIC SHOWCASE & METADATA ---
  if (path === '/api/public/showcase') {
    return {
      enabled: true,
      vendorCompany: db.ispProfile.companyName || 'ALOBD Ltd',
      supportEmail: db.ispProfile.supportEmail || 'sales@alobd.com',
      supportHotline: db.ispProfile.hotline || '+880 1700-009900',
      activeIspTenantsCount: 14,
      managedOnuCapacity: 120000,
    } as T;
  }
  if (path === '/api/public/showcase/lead' && method === 'POST') {
    const lead = {
      id: makeId('lead'),
      ...body,
      source: 'Public Showcase',
      stage: 'New Lead',
      createdAt: nowIso(),
    };
    db.showcaseLeads.unshift(lead);
    saveDemoDb(db);
    return { lead, message: 'Demo request captured in local Demo Mode.' } as T;
  }
  if (path === '/api/public/tenant-brand') {
    return { activeTenant: db.activeTenant } as T;
  }
  if (path === '/api/public/portal-meta') {
    return {
      activeTenant: db.activeTenant,
      ispProfile: db.ispProfile,
      loginBanner: db.loginBanner,
      secretAdminPath: '/system-admin',
      enforceSecretPath: false,
      pathAllowed: true,
    } as T;
  }
  if (path === '/api/public/noc-preview') {
    return buildWorkspaceForSession(db, null) as T;
  }
  if (path === '/api/public/bill-lookup') {
    const uid = (urlObj.searchParams.get('userId') || 'FC-1001').toUpperCase();
    const sub = db.subscribers.find((s) => s.userId.toUpperCase() === uid) || db.subscribers[0];
    return {
      userId: sub.userId,
      fullName: sub.fullName,
      packageName: sub.packageName,
      monthlyFee: sub.monthlyFee,
      dueAmount: sub.dueAmount,
      status: sub.status,
      nextBillingDate: sub.nextBillingDate,
    } as T;
  }
  if (path === '/api/public/new-connection' && method === 'POST') {
    const reqItem: ConnectionRequest = {
      id: makeId('req'),
      fullName: String(body.fullName || 'New Applicant'),
      phone: String(body.phone || '01700000000'),
      address: String(body.address || 'Dhaka'),
      connectionType: (body.connectionType as ConnectionRequest['connectionType']) || 'PPPoE',
      packageName: String(body.packageName || 'Alo 50 Mbps Ultra'),
      speedMbps: Number(body.speedMbps || 50),
      monthlyFee: Number(body.monthlyFee || 1000),
      status: 'Pending',
      createdAt: nowIso(),
    };
    db.connectionRequests.unshift(reqItem);
    saveDemoDb(db);
    return reqItem as T;
  }
  if (path === '/api/status/public' || path === '/api/public/status') {
    return {
      overallStatus: 'Operational',
      uptimePct: 99.96,
      activeSubscribers: db.subscribers.length,
      pops: db.popStations,
      incidents: [],
      maintenances: [],
      updatedAt: nowIso(),
    } as T;
  }

  // --- WORKSPACE ---
  if (path === '/api/workspace') {
    return buildWorkspaceForSession(db, session) as T;
  }

  // --- SUBSCRIBERS CRUD ---
  if (path === '/api/subscribers' && method === 'GET') {
    return db.subscribers as T;
  }
  if (path === '/api/subscribers' && method === 'POST') {
    const pkg = db.packages.find((p) => p.name === body.packageName) || db.packages[2];
    const nextNum = 1001 + db.subscribers.length;
    const newSub: Subscriber = {
      id: makeId('sub'),
      userId: String(body.userId || `FC-${nextNum}`),
      fullName: String(body.fullName || 'New Subscriber'),
      phone: String(body.phone || '01700000000'),
      address: String(body.address || 'Dhaka'),
      connectionType: (body.connectionType as Subscriber['connectionType']) || 'PPPoE',
      packageName: String(body.packageName || pkg.name),
      speedMbps: Number(body.speedMbps || pkg.speedMbps),
      monthlyFee: Number(body.monthlyFee || pkg.monthlyFee),
      billingDay: Number(body.billingDay || 5),
      nextBillingDate: '2027-01-05',
      dueAmount: Number(body.dueAmount ?? pkg.monthlyFee),
      walletBalance: 0,
      status: 'Active',
      mikrotikId: String(body.mikrotikId || 'rt-pop-02'),
      pppoeUsername: String(body.pppoeUsername || `alo_user_${nextNum}`),
      staticIp: String(body.staticIp || ''),
      liveIp: '10.10.20.120',
      vlanId: Number(body.vlanId || 101),
      uptime: '0d 00h 05m',
      currentRxMbps: 2.1,
      currentTxMbps: 0.8,
      oltId: String(body.oltId || 'olt-vsol-01'),
      ponPort: String(body.ponPort || 'GPON 0/1'),
      splitterId: String(body.splitterId || 'spl-01'),
      splitterPort: Number(body.splitterPort || 1),
      onuMac: String(body.onuMac || 'E0:67:B3:AA:BB:CC'),
      onuModel: String(body.onuModel || 'VSOL V2801SG'),
      onuRxDbm: Number(body.onuRxDbm ?? -18.5),
      onuTxDbm: 2.1,
      oltTxDbm: 4.5,
      oltToSplitterMeters: 1200,
      splitterToOnuMeters: 250,
      fiberDistanceKm: 1.45,
      opticalHealth: 'Optimal',
      lastLaserPollAt: nowIso(),
      createdAt: nowIso(),
    };
    db.subscribers.unshift(newSub);
    saveDemoDb(db);
    return { subscriber: newSub, syncMessage: 'Provisioned locally in Demo Mode.' } as T;
  }
  const subMatch = path.match(/^\/api\/subscribers\/([^/]+)(\/.*)?$/);
  if (subMatch) {
    const subId = decodeURIComponent(subMatch[1]);
    const action = subMatch[2] || '';
    const idx = db.subscribers.findIndex((s) => s.id === subId || s.userId === subId);
    if (method === 'DELETE') {
      if (idx >= 0) db.subscribers.splice(idx, 1);
      saveDemoDb(db);
      return { deleted: true } as T;
    }
    if (idx >= 0) {
      if (action === '/poll-laser' && method === 'POST') {
        const sub = db.subscribers[idx];
        sub.onuRxDbm = Number((-17.5 - Math.random() * 2.4).toFixed(2));
        sub.lastLaserPollAt = nowIso();
        sub.opticalHealth = sub.onuRxDbm < -27 ? 'LOS / Critical' : sub.onuRxDbm < -24 ? 'Weak Signal' : 'Optimal';
        saveDemoDb(db);
        return sub as T;
      }
      if (action === '/toggle-pppoe' && method === 'POST') {
        const sub = db.subscribers[idx];
        sub.status = sub.status === 'Suspended' ? 'Active' : 'Suspended';
        saveDemoDb(db);
        return { subscriber: sub, syncMessage: `Status changed to ${sub.status} (Demo Mode).` } as T;
      }
      if (action === '/reboot-onu' && method === 'POST') {
        return { subscriber: db.subscribers[idx], message: 'ONU reboot signal simulated (Demo Mode).' } as T;
      }
      if (method === 'PUT') {
        db.subscribers[idx] = { ...db.subscribers[idx], ...body } as Subscriber;
        saveDemoDb(db);
        return db.subscribers[idx] as T;
      }
      return db.subscribers[idx] as T;
    }
  }

  // --- PAYMENTS ---
  if (path === '/api/payments/pay' && method === 'POST') {
    const userId = String(body.userId || 'FC-1001');
    const amount = Number(body.amount || 1000);
    const sub = db.subscribers.find((s) => s.userId === userId || s.id === userId) || db.subscribers[0];
    sub.dueAmount = Math.max(0, sub.dueAmount - amount);
    if (sub.dueAmount === 0) sub.status = 'Active';
    const tx = {
      id: makeId('tx'),
      userId: sub.userId,
      subscriberName: sub.fullName,
      amount,
      gateway: String(body.gateway || 'bKash'),
      trxId: String(body.trxId || `DEMO${Date.now().toString().slice(-6)}`),
      status: 'Completed',
      note: 'Demo Mode payment recorded',
      createdAt: nowIso(),
    } as unknown as BillingTransaction;
    db.transactions.unshift(tx);
    saveDemoDb(db);
    return { subscriber: sub, transaction: tx } as T;
  }

  // --- STAFF CRUD ---
  if (path === '/api/staff' && method === 'POST') {
    const created: StaffAccount = {
      id: makeId('stf'),
      employeeCode: String(body.employeeCode || `STF-${db.staff.length + 1}`),
      username: String(body.username || `staff_${Date.now().toString(36)}`),
      fullName: String(body.fullName || 'New Staff Member'),
      role: (body.role as PortalRole) || 'engineer',
      staffTier: (body.staffTier as StaffTier) || 'field-engineer',
      permissions: (body.permissions as StaffPermission[]) || ['manage_tickets'],
      zone: String(body.zone || 'Mirpur'),
      phone: String(body.phone || '01700000000'),
      walletBalance: Number(body.walletBalance || 0),
      active: true,
      createdAt: nowIso(),
    };
    db.staff.push(created);
    saveDemoDb(db);
    return created as T;
  }
  const staffMatch = path.match(/^\/api\/staff\/([^/]+)(\/toggle)?$/);
  if (staffMatch) {
    const stf = db.staff.find((s) => s.id === staffMatch[1]);
    if (stf) {
      if (staffMatch[2] === '/toggle') {
        stf.active = !stf.active;
      } else if (method === 'PUT') {
        Object.assign(stf, body);
      }
      saveDemoDb(db);
      return stf as T;
    }
  }

  // --- PACKAGES, POPS, TODOS, TICKETS, BANNER, PROFILE ---
  if (path === '/api/packages' && method === 'POST') {
    const pkg = { id: makeId('pkg'), ...body } as unknown as PackagePlan;
    db.packages.push(pkg);
    saveDemoDb(db);
    return pkg as T;
  }
  if (path === '/api/ops/pops' && method === 'POST') {
    const pop = { id: makeId('pop'), ...body } as unknown as PopStation;
    db.popStations.push(pop);
    saveDemoDb(db);
    return pop as T;
  }
  if (path === '/api/ops/login-banner' && method === 'PUT') {
    db.loginBanner = { ...db.loginBanner, ...body, updatedAt: nowIso() } as LoginBanner;
    saveDemoDb(db);
    return db.loginBanner as T;
  }
  if (path === '/api/ops/billing-cycle' && method === 'PUT') {
    db.billingCycleConfig = { ...db.billingCycleConfig, ...body } as BillingCycleConfig;
    saveDemoDb(db);
    return db.billingCycleConfig as T;
  }
  if (path === '/api/todos' && method === 'POST') {
    const todo: TodoTask = {
      id: makeId('todo'),
      title: String(body.title || 'New Task'),
      type: (body.type as TodoTask['type']) || 'Task',
      dueAt: String(body.dueAt || nowIso()),
      assignedTo: String(body.assignedTo || 'ENG-01'),
      completed: false,
      createdAt: nowIso(),
    };
    db.todoTasks.unshift(todo);
    saveDemoDb(db);
    return todo as T;
  }
  const todoMatch = path.match(/^\/api\/todos\/([^/]+)$/);
  if (todoMatch && method === 'PUT') {
    const t = db.todoTasks.find((x) => x.id === todoMatch[1]);
    if (t) {
      t.completed = !t.completed;
      saveDemoDb(db);
      return t as T;
    }
  }
  if (path === '/api/tickets' && method === 'POST') {
    const tkt = {
      id: makeId('tkt'),
      ticketNo: `TKT-2026-${100 + db.tickets.length + 1}`,
      status: 'Open',
      createdAt: nowIso(),
      ...body,
    } as unknown as SupportTicket;
    db.tickets.unshift(tkt);
    saveDemoDb(db);
    return tkt as T;
  }
  if (path === '/api/settings/isp-profile' && method === 'PUT') {
    db.ispProfile = { ...db.ispProfile, ...body } as IspProfile;
    saveDemoDb(db);
    return { ispProfile: db.ispProfile, message: 'ISP profile saved locally (Demo Mode).' } as T;
  }
  if (path === '/api/rbac/custom-roles') {
    if (method === 'GET') {
      return { roles: db.customRoles, allowCreation: true } as T;
    }
    if (method === 'POST') {
      const roleObj = { id: makeId('role'), ...body, createdAt: nowIso() };
      db.customRoles.push(roleObj);
      saveDemoDb(db);
      return { role: roleObj, roles: db.customRoles, message: 'Custom role created (Demo Mode).' } as T;
    }
  }
  if (path === '/api/master-owner/overview') {
    return {
      vendorInfo: {
        companyName: 'ALOBD Ltd',
        supportEmail: 'sales@alobd.com',
        supportHotline: '+880 1700-009900',
      },
      featureFlags: db.featureFlags,
      tenants: [],
      demoRequests: db.showcaseLeads,
      issuedLicenses: [],
      summary: {
        activeTenants: 14,
        totalMrrBdt: 485000,
        activeDemos: db.showcaseLeads.length,
      },
    } as T;
  }
  if (path === '/api/master-owner/login' && method === 'POST') {
    return {
      token: `${DEMO_TOKEN_PREFIX}master-owner`,
      role: 'master-owner',
      actorName: 'Master Owner (Demo)',
      ownerTeamRole: 'super-owner',
      username: String(body.username || 'owner'),
    } as T;
  }
  if (path === '/api/feature-flags' || path.startsWith('/api/growth/feature-flags')) {
    if (method === 'PUT' || method === 'POST') {
      db.featureFlags = { ...db.featureFlags, ...(body as Record<string, boolean>) };
      saveDemoDb(db);
    }
    return { flags: db.featureFlags, featureFlags: db.featureFlags } as T;
  }
  if (path === '/api/carrier-sync/state') {
    return {
      updatedAt: nowIso(),
      syncedModuleCount: Object.keys(db.carrierSync).length,
      entries: db.carrierSync,
    } as T;
  }
  if (path.startsWith('/api/carrier-sync/state/') && method === 'PUT') {
    const key = decodeURIComponent(path.replace('/api/carrier-sync/state/', ''));
    const prev = db.carrierSync[key];
    const next = {
      rawJson: String(body.rawJson || '{}'),
      updatedAt: nowIso(),
      updatedBy: session?.actorName || 'Demo User',
      revision: (prev?.revision || 0) + 1,
    };
    db.carrierSync[key] = next;
    saveDemoDb(db);
    return { entry: next } as T;
  }
  if (path === '/api/iig/access-policy') {
    return {
      enabled: true,
      allowPublicLookingGlass: true,
      allowBgpDiagnostics: true,
      updatedAt: nowIso(),
    } as T;
  }
  if (path === '/api/iig-portal/directory') {
    return {
      upstreams: [],
      ixPeers: [],
      services: [],
      updatedAt: nowIso(),
    } as T;
  }
  if (path === '/api/audit-logs') {
    return { logs: db.auditLogs, total: db.auditLogs.length } as T;
  }

  if (path === '/api/ops/pops/merge' && method === 'POST') {
    const sourcePopId = String(body.sourcePopId || '');
    const targetPopId = String(body.targetPopId || '');
    const target = db.popStations.find((p) => p.id === targetPopId);
    if (!target || !sourcePopId || sourcePopId === targetPopId) {
      return { ok: false, message: 'Choose two different POPs to merge.' } as T;
    }
    let movedRouters = 0;
    let movedOlts = 0;
    for (const r of db.routers) {
      if (r.popId === sourcePopId) {
        r.popId = target.id;
        r.zone = target.zone || r.zone;
        movedRouters += 1;
      }
    }
    for (const o of db.olts) {
      if (o.popId === sourcePopId) {
        o.popId = target.id;
        o.location = target.name || o.location;
        movedOlts += 1;
      }
    }
    db.popStations = db.popStations.filter((p) => p.id !== sourcePopId);
    saveDemoDb(db);
    return {
      target,
      movedRouters,
      movedOlts,
      message: `Merged ${movedRouters} router(s) and ${movedOlts} OLT(s) into ${target.name} (Demo Mode).`,
    } as T;
  }
  const popPutMatch = path.match(/^\/api\/ops\/pops\/([^/]+)$/);
  if (popPutMatch && method === 'PUT') {
    const popId = decodeURIComponent(popPutMatch[1]);
    const pop = db.popStations.find((p) => p.id === popId);
    if (pop) {
      if (typeof body.name === 'string' && body.name.trim()) pop.name = body.name.trim();
      if (typeof body.code === 'string' && body.code.trim()) pop.code = body.code.trim().toUpperCase();
      if (typeof body.zone === 'string') pop.zone = body.zone.trim();
      saveDemoDb(db);
      return pop as T;
    }
  }

  if (path === '/api/network/snmp-discover' && method === 'POST') {
    const cidr = String(body.cidr || '10.100.0.0/22').trim();
    const parts = cidr.split('/')[0].split('.').map(Number);
    const o1 = Number.isFinite(parts[0]) ? parts[0] : 10;
    const o2 = Number.isFinite(parts[1]) ? parts[1] : 100;
    const o3 = Number.isFinite(parts[2]) ? parts[2] : 0;
    const snmpVersion = body.snmpVersion === 'v3' ? 'v3' : 'v2c';
    const templates = [
      { kind: 'router', vendor: 'MikroTik', model: 'CCR2116-12G-4S+', sysName: 'UTTARA-POP-CCR', sysDescr: 'RouterOS CCR2116-12G-4S+ 7.15.3', uptime: '84d 14h 22m', latencyMs: 3, thirdOct: 0, off: 2 },
      { kind: 'olt', vendor: 'VSOL', model: 'V1600G1 (8-PON GPON)', ponType: 'GPON', totalPonPorts: 8, sysName: 'MIRPUR-OLT-01', sysDescr: 'V-SOL GPON OLT V1600G1 V2.03.65R', uptime: '95d 18h 05m', latencyMs: 7, thirdOct: 0, off: 21 },
      { kind: 'router', vendor: 'MikroTik', model: 'CCR2004-1G-12S+2XS', sysName: 'BANANI-POP-EDGE', sysDescr: 'RouterOS CCR2004-1G-12S+2XS 7.15.1', uptime: '112d 03h 18m', latencyMs: 4, thirdOct: 0, off: 14 },
      { kind: 'router', vendor: 'MikroTik', model: 'CCR1036-8G-2S+EM', sysName: 'MikroTik', sysDescr: 'RouterOS CCR1036-8G-2S+EM 7.14.2 (default identity)', uptime: '18d 07h 11m', latencyMs: 6, thirdOct: 2, off: 15 },
      { kind: 'olt', vendor: 'BDCOM', model: 'P3310D (4-PON EPON)', ponType: 'EPON', totalPonPorts: 4, sysName: 'DHANMONDI-OLT-02', sysDescr: 'BDCOM P3310D Version 10.1.0F', uptime: '134d 11h 49m', latencyMs: 6, thirdOct: 1, off: 22 },
      { kind: 'olt', vendor: 'C-Data', model: 'FD1608S (8-PON GPON)', ponType: 'GPON', totalPonPorts: 8, sysName: 'CTG-OLT-01', sysDescr: 'C-DATA FD1608S GPON OLT V3.1.8', uptime: '47d 22h 14m', latencyMs: 11, thirdOct: 1, off: 24 },
      { kind: 'olt', vendor: 'Huawei', model: 'SmartAX MA5608T (16-PON)', ponType: 'GPON', totalPonPorts: 16, sysName: 'SYLHET-OLT-MA5608T', sysDescr: 'Huawei MA5608T V800R018C10', uptime: '178d 06h 33m', latencyMs: 8, thirdOct: 2, off: 30 },
    ];
    const devices = templates.map((tpl) => {
      const ip = `${o1}.${o2}.${Math.min(254, o3 + tpl.thirdOct)}.${tpl.off}`;
      return {
        id: `snmp-${ip.replace(/\./g, '-')}`,
        ip,
        kind: tpl.kind,
        vendor: tpl.vendor,
        model: tpl.model,
        ponType: tpl.ponType,
        totalPonPorts: tpl.totalPonPorts,
        sysName: tpl.sysName,
        sysDescr: tpl.sysDescr,
        uptime: tpl.uptime,
        latencyMs: tpl.latencyMs,
        snmpVersion,
        suggestedPopId: '',
        suggestedPopName: '',
      };
    });
    return { cidr, snmpVersion, mode: 'demo-local', scannedAt: nowIso(), devices } as T;
  }
  if (path === '/api/multi-pop/routers' && method === 'POST') {
    const existing = db.routers.find((r) => r.host === String(body.host || ''));
    const pop = db.popStations.find((p) => p.id === String(body.popId || '')) || db.popStations[0];
    const router = existing
      ? { ...existing, name: String(body.name || existing.name), popId: pop?.id || existing.popId }
      : ({
          id: makeId('rt'),
          name: String(body.name || 'MIKROTIK-POP'),
          host: String(body.host || '10.100.0.2'),
          port: 8728,
          model: String(body.model || 'CCR2116-12G-4S+'),
          routerRole: String(body.routerRole || 'PPPoE NAS'),
          zone: pop?.zone || 'Core POP',
          popId: pop?.id || 'pop-mirpur-01',
          status: 'Connected',
          cpuLoadPct: 18,
          memoryUsedPct: 32,
          activePppoeSessions: 0,
          liveRxGbps: 0.4,
          liveTxGbps: 0.2,
          lastCheckedAt: nowIso(),
        } as unknown as MikrotikRouter);
    if (!existing) {
      db.routers.unshift(router);
    } else {
      const idx = db.routers.findIndex((r) => r.id === existing.id);
      if (idx >= 0) db.routers[idx] = router;
    }
    saveDemoDb(db);
    return { router, message: `Imported ${router.name} into ${pop?.name || 'POP'} (Demo Mode).` } as T;
  }
  if (path === '/api/multi-pop/olts' && method === 'POST') {
    const ip = String(body.ipAddress || '10.100.0.21');
    const existing = db.olts.find((o) => o.ipAddress === ip);
    const pop = db.popStations.find((p) => p.id === String(body.popId || '')) || db.popStations[0];
    const olt = existing
      ? { ...existing, name: String(body.name || existing.name), popId: pop?.id || existing.popId }
      : ({
          id: makeId('olt'),
          name: String(body.name || 'DISCOVERED-OLT'),
          vendor: String(body.vendor || 'VSOL'),
          model: String(body.model || 'V1600G1'),
          ponType: String(body.ponType || 'GPON'),
          ipAddress: ip,
          totalPonPorts: Number(body.totalPonPorts || 8),
          activeOnus: 0,
          uplinkRouterId: String(body.uplinkRouterId || db.routers[0]?.id || 'rt-core-01'),
          status: 'Online',
          txPowerDbm: 4.5,
          lastPolledAt: nowIso(),
          location: String(body.location || pop?.name || 'Dhaka POP'),
          popId: pop?.id || 'pop-mirpur-01',
          temperatureC: 39,
        } as unknown as OltDevice);
    if (!existing) {
      db.olts.unshift(olt);
    } else {
      const idx = db.olts.findIndex((o) => o.id === existing.id);
      if (idx >= 0) db.olts[idx] = olt;
    }
    saveDemoDb(db);
    return { olt, message: `Imported ${olt.name} into ${pop?.name || 'POP'} (Demo Mode).` } as T;
  }

  // Commercial IPTSP / 096xx IP Call Manager (Demo Mode localStorage)
  if (path === '/api/iptsp/overview' && method === 'GET') {
    return loadIptspState() as T;
  }
  if (path === '/api/iptsp/did' && method === 'POST') {
    return addDidLocal({
      number: String(body.number || ''),
      monthlyFeeBdt: Number(body.monthlyFeeBdt) || 0,
      channels: Number(body.channels) || 2,
      ownerType: body.ownerType as never,
      assignedTo: String(body.assignedTo || ''),
      popOrZone: String(body.popOrZone || ''),
    }) as T;
  }
  const iptspDidMatch = path.match(/^\/api\/iptsp\/did\/([^/]+)$/);
  if (iptspDidMatch && method === 'PUT') {
    return updateDidLocal(decodeURIComponent(iptspDidMatch[1]), body as never) as T;
  }
  if (path === '/api/iptsp/sip-accounts' && method === 'POST') {
    return addSipAccountLocal({
      extension: String(body.extension || ''),
      username: String(body.username || ''),
      displayName: String(body.displayName || ''),
      domain: String(body.domain || 'sip.alobd.com'),
      password: typeof body.password === 'string' ? body.password : undefined,
      concurrentChannels: Number(body.concurrentChannels) || 2,
      assignedDid: String(body.assignedDid || ''),
      engine: body.engine === 'Asterisk' ? 'Asterisk' : 'FreeSWITCH',
      ownerLabel: String(body.ownerLabel || 'Internal'),
    }) as T;
  }
  const iptspSipMatch = path.match(/^\/api\/iptsp\/sip-accounts\/([^/]+)$/);
  if (iptspSipMatch && method === 'PUT') {
    return updateSipAccountLocal(decodeURIComponent(iptspSipMatch[1]), body as never) as T;
  }
  const iptspRateMatch = path.match(/^\/api\/iptsp\/rate-card\/([^/]+)$/);
  if (iptspRateMatch && method === 'PUT') {
    return updateRateCardRuleLocal(decodeURIComponent(iptspRateMatch[1]), body as never) as T;
  }
  if (path === '/api/iptsp/recharge' && method === 'POST') {
    return rechargeWalletLocal({
      walletId: String(body.walletId || ''),
      amountBdt: Number(body.amountBdt) || 0,
      method: (body.method as never) || 'bKash',
      trxId: typeof body.trxId === 'string' ? body.trxId : undefined,
    }) as T;
  }
  if (path === '/api/iptsp/cdr' && method === 'POST') {
    return logCdrAndChargeLocal({
      caller: String(body.caller || '1001'),
      callee: String(body.callee || ''),
      durationSec: Number(body.durationSec) || 0,
      walletId: String(body.walletId || ''),
      status: body.status as never,
      recorded: typeof body.recorded === 'boolean' ? body.recorded : undefined,
    }) as T;
  }
  if (path === '/api/iptsp/pbx' && method === 'PUT') {
    return updatePbxLocal(body as never) as T;
  }
  if (path === '/api/iptsp/resellers' && method === 'POST') {
    return addIptspResellerLocal({
      companyName: String(body.companyName || ''),
      brandedDomain: String(body.brandedDomain || ''),
      didQuota: Number(body.didQuota) || 10,
      markupPct: Number(body.markupPct) || 0,
      walletBalanceBdt: Number(body.walletBalanceBdt) || 0,
      billingMode: body.billingMode === 'Postpaid' ? 'Postpaid' : 'Prepaid',
      contactPhone: String(body.contactPhone || ''),
    }) as T;
  }
  const iptspResellerMatch = path.match(/^\/api\/iptsp\/resellers\/([^/]+)$/);
  if (iptspResellerMatch && method === 'PUT') {
    return updateIptspResellerLocal(decodeURIComponent(iptspResellerMatch[1]), body as never) as T;
  }
  if (path === '/api/iptsp/trunks' && method === 'POST') {
    return addSipTrunkLocal({
      trunkName: String(body.trunkName || ''),
      corporateClient: String(body.corporateClient || ''),
      gatewayId: String(body.gatewayId || 'vgw-1'),
      remoteIpOrDomain: String(body.remoteIpOrDomain || ''),
      authMode: body.authMode === 'Digest Auth' ? 'Digest Auth' : 'IP Auth',
      username: String(body.username || ''),
      secret: typeof body.secret === 'string' ? body.secret : undefined,
      allocatedChannels: Number(body.allocatedChannels) || 10,
      codecs: String(body.codecs || 'PCMA, G.729'),
      didPrefix: String(body.didPrefix || '09612-705'),
      dtmfMode:
        body.dtmfMode === 'SIP INFO' || body.dtmfMode === 'Inband' ? body.dtmfMode : 'RFC2833',
      monthlyFeeBdt: Number(body.monthlyFeeBdt) || 0,
    }) as T;
  }
  const iptspTrunkMatch = path.match(/^\/api\/iptsp\/trunks\/([^/]+)$/);
  if (iptspTrunkMatch && method === 'PUT') {
    return updateSipTrunkLocal(decodeURIComponent(iptspTrunkMatch[1]), body as never) as T;
  }
  if (iptspTrunkMatch && method === 'DELETE') {
    return deleteSipTrunkLocal(decodeURIComponent(iptspTrunkMatch[1])) as T;
  }
  const iptspGwMatch = path.match(/^\/api\/iptsp\/gateways\/([^/]+)$/);
  if (iptspGwMatch && method === 'PUT') {
    return updateVoiceGatewayLocal(decodeURIComponent(iptspGwMatch[1]), body as never) as T;
  }

  // Generic safe fallback for all remaining demo API routes (never throws 405)
  if (method === 'GET') {
    const cached = db.extras[path];
    if (cached !== undefined) return cached as T;
    return {
      ok: true,
      demoMode: true,
      items: [],
      logs: [],
      records: [],
      roles: db.customRoles,
      flags: db.featureFlags,
      featureFlags: db.featureFlags,
      message: 'Loaded from local Demo Mode fallback.',
    } as T;
  }

  const savedResult = {
    ok: true,
    demoMode: true,
    updated: true,
    deleted: method === 'DELETE',
    id: makeId('demo'),
    ...body,
    message: 'Saved locally in Demo Mode.',
    updatedAt: nowIso(),
  };
  db.extras[path] = savedResult;
  saveDemoDb(db);
  return savedResult as T;
}

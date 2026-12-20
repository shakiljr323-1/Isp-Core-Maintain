import { resolveAutoPopName } from './autoPopNameEngine';

export type RouterVendor = 'MikroTik' | 'Juniper' | 'Huawei';
export type ResellerMatchType = 'username_prefix' | 'ppp_profile_pool' | 'comment_vlan';

export interface BulkImportedRouter {
  id: string;
  popName: string;
  routerName: string;
  routerIp: string;
  apiPort: number;
  username: string;
  hasPassword: boolean;
  vendor: RouterVendor;
  status: 'Synced' | 'Queued' | 'Error';
  syncedSecrets: number;
  activeSessions: number;
  packagesCount: number;
  lastSyncedAt: string | null;
  source: 'csv' | 'seed';
}

export interface BulkSyncRunResult {
  id: string;
  triggeredAt: string;
  routerCount: number;
  totalSecrets: number;
  totalActiveSessions: number;
  totalPackages: number;
  mode: 'live-api' | 'simulation';
  perPop: Array<{
    popName: string;
    routerName: string;
    vendor: RouterVendor;
    syncedSecrets: number;
    activeSessions: number;
    packagesCount: number;
  }>;
}

export interface RadiusNasMapping {
  id: string;
  nasIpAddress: string;
  nasIdentifier: string;
  popId: string;
  popName: string;
  secretHint: string;
  coaPort: number;
  enabled: boolean;
  matchedSubscribers: number;
  notes?: string;
  updatedAt: string;
}

export interface MacResellerAutoRule {
  id: string;
  ruleName: string;
  matchType: ResellerMatchType;
  matchPattern: string;
  resellerId: string;
  resellerName: string;
  commissionPct: number;
  monthlyArpuBdt: number;
  priority: number;
  enabled: boolean;
  lastMatchedCount: number;
  lastAssignedAt: string | null;
}

export interface SyncedSnapshotUser {
  username: string;
  popName: string;
  pppProfile: string;
  ipPool: string;
  routerComment: string;
  vlanId: string;
  active: boolean;
  monthlyFeeBdt: number;
  assignedResellerId?: string;
  assignedResellerName?: string;
  matchedRuleId?: string;
}

export interface ResellerAutoAssignSummary {
  resellerId: string;
  resellerName: string;
  commissionPct: number;
  assignedUsers: number;
  activeUsers: number;
  grossBillingBdt: number;
  estimatedCommissionBdt: number;
  matchedRules: string[];
}

export interface CsvRouterDraft {
  popName: string;
  routerName: string;
  routerIp: string;
  apiPort: number;
  username: string;
  password: string;
  vendor: RouterVendor;
}

const STORAGE_KEYS = {
  routers: 'fibercore_bulk_routers_v1',
  syncHistory: 'fibercore_bulk_sync_runs_v1',
  nasMappings: 'fibercore_radius_nas_mappings_v1',
  resellerRules: 'fibercore_reseller_auto_rules_v1',
  syncedUsers: 'fibercore_reseller_synced_users_v1',
};

export const SAMPLE_ROUTER_CSV = `pop_name,router_name,router_ip,api_port,username,password,vendor
Uttara Sector-7 POP,UTTARA-CCR2116-01,103.145.12.10,8728,oss_sync_ro,ChangeMe!2026,MikroTik
Banani Road-11 POP,BANANI-MX204-BNG,103.145.12.22,830,netconf_oss,ChangeMe!2026,Juniper
Mirpur-10 Core POP,MIRPUR-NE40E-01,103.145.12.34,22,aaa_collector,ChangeMe!2026,Huawei
Chattogram Agrabad POP,CTG-CCR2004-02,103.145.14.8,8728,oss_sync_ro,ChangeMe!2026,MikroTik
`;

const SEED_ROUTERS: BulkImportedRouter[] = [
  {
    id: 'bimp-uttara-01',
    popName: 'Uttara Sector-7 POP',
    routerName: 'UTTARA-CCR2116-01',
    routerIp: '103.145.12.10',
    apiPort: 8728,
    username: 'oss_sync_ro',
    hasPassword: true,
    vendor: 'MikroTik',
    status: 'Synced',
    syncedSecrets: 1420,
    activeSessions: 1294,
    packagesCount: 8,
    lastSyncedAt: new Date().toISOString(),
    source: 'seed',
  },
  {
    id: 'bimp-banani-02',
    popName: 'Banani Road-11 POP',
    routerName: 'BANANI-MX204-BNG',
    routerIp: '103.145.12.22',
    apiPort: 830,
    username: 'netconf_oss',
    hasPassword: true,
    vendor: 'Juniper',
    status: 'Synced',
    syncedSecrets: 980,
    activeSessions: 912,
    packagesCount: 10,
    lastSyncedAt: new Date().toISOString(),
    source: 'seed',
  },
  {
    id: 'bimp-mirpur-03',
    popName: 'Mirpur-10 Core POP',
    routerName: 'MIRPUR-NE40E-01',
    routerIp: '103.145.12.34',
    apiPort: 22,
    username: 'aaa_collector',
    hasPassword: true,
    vendor: 'Huawei',
    status: 'Queued',
    syncedSecrets: 0,
    activeSessions: 0,
    packagesCount: 0,
    lastSyncedAt: null,
    source: 'seed',
  },
];

const SEED_NAS_MAPPINGS: RadiusNasMapping[] = [
  {
    id: 'nas-map-01',
    nasIpAddress: '103.145.12.10',
    nasIdentifier: 'UTTARA-POP-01',
    popId: 'pop-uttara',
    popName: 'Uttara Sector-7 POP',
    secretHint: '****8841',
    coaPort: 3799,
    enabled: true,
    matchedSubscribers: 1420,
    notes: 'Primary PPPoE BNG for Uttara Sectors 1–14',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'nas-map-02',
    nasIpAddress: '103.145.12.22',
    nasIdentifier: 'BANANI-POP-02',
    popId: 'pop-banani',
    popName: 'Banani Road-11 POP',
    secretHint: '****5519',
    coaPort: 3799,
    enabled: true,
    matchedSubscribers: 980,
    notes: 'Corporate DIA + Residential FTTH BNG',
    updatedAt: new Date().toISOString(),
  },
  {
    id: 'nas-map-03',
    nasIpAddress: '103.145.12.34',
    nasIdentifier: 'MIRPUR-POP-03',
    popId: 'pop-mirpur',
    popName: 'Mirpur-10 Core POP',
    secretHint: '****9032',
    coaPort: 3799,
    enabled: true,
    matchedSubscribers: 1650,
    notes: 'Mirpur 1, 2, 10, 11 & Pallabi zone aggregator',
    updatedAt: new Date().toISOString(),
  },
];

const SEED_RESELLER_RULES: MacResellerAutoRule[] = [
  {
    id: 'rmap-01',
    ruleName: 'Uttara Zone Reseller Prefix',
    matchType: 'username_prefix',
    matchPattern: 'res_uttara_*',
    resellerId: 'stf-res-01',
    resellerName: 'Uttara Fiber Link (MAC)',
    commissionPct: 22,
    monthlyArpuBdt: 800,
    priority: 1,
    enabled: true,
    lastMatchedCount: 0,
    lastAssignedAt: null,
  },
  {
    id: 'rmap-02',
    ruleName: 'Banani Pool & Profile Auto-Group',
    matchType: 'ppp_profile_pool',
    matchPattern: 'RESELLER-BANANI|10.102.',
    resellerId: 'stf-res-02',
    resellerName: 'Banani FastNet (MAC)',
    commissionPct: 18,
    monthlyArpuBdt: 1000,
    priority: 2,
    enabled: true,
    lastMatchedCount: 0,
    lastAssignedAt: null,
  },
  {
    id: 'rmap-03',
    ruleName: 'Mirpur VLAN-210 / Comment Tag',
    matchType: 'comment_vlan',
    matchPattern: 'VLAN-210|RES:MIRPUR',
    resellerId: 'stf-res-03',
    resellerName: 'Mirpur Metro Net (MAC)',
    commissionPct: 20,
    monthlyArpuBdt: 750,
    priority: 3,
    enabled: true,
    lastMatchedCount: 0,
    lastAssignedAt: null,
  },
];

const SEED_SYNCED_USERS: SyncedSnapshotUser[] = [
  { username: 'res_uttara_101', popName: 'Uttara Sector-7 POP', pppProfile: 'Home-20M', ipPool: '10.101.1.0/24', routerComment: 'UTTARA-S7', vlanId: 'VLAN-110', active: true, monthlyFeeBdt: 800 },
  { username: 'res_uttara_102', popName: 'Uttara Sector-7 POP', pppProfile: 'Home-30M', ipPool: '10.101.1.0/24', routerComment: 'UTTARA-S7', vlanId: 'VLAN-110', active: true, monthlyFeeBdt: 1000 },
  { username: 'res_uttara_103', popName: 'Uttara Sector-7 POP', pppProfile: 'Home-15M', ipPool: '10.101.2.0/24', routerComment: 'UTTARA-S9', vlanId: 'VLAN-110', active: false, monthlyFeeBdt: 600 },
  { username: 'res_uttara_104', popName: 'Uttara Sector-7 POP', pppProfile: 'Home-25M', ipPool: '10.101.2.0/24', routerComment: 'UTTARA-S11', vlanId: 'VLAN-110', active: true, monthlyFeeBdt: 850 },
  { username: 'bnn_corp_201', popName: 'Banani Road-11 POP', pppProfile: 'RESELLER-BANANI-25M', ipPool: '10.102.4.0/24', routerComment: 'BNN-R11', vlanId: 'VLAN-120', active: true, monthlyFeeBdt: 1200 },
  { username: 'bnn_home_202', popName: 'Banani Road-11 POP', pppProfile: 'Home-20M', ipPool: '10.102.8.0/24', routerComment: 'BNN-BLK-C', vlanId: 'VLAN-120', active: true, monthlyFeeBdt: 950 },
  { username: 'bnn_home_203', popName: 'Banani Road-11 POP', pppProfile: 'RESELLER-BANANI-15M', ipPool: '10.102.4.0/24', routerComment: 'BNN-R13', vlanId: 'VLAN-120', active: false, monthlyFeeBdt: 750 },
  { username: 'mrp_ftth_301', popName: 'Mirpur-10 Core POP', pppProfile: 'Home-20M', ipPool: '10.103.1.0/24', routerComment: 'RES:MIRPUR-10-BOX4', vlanId: 'VLAN-210', active: true, monthlyFeeBdt: 750 },
  { username: 'mrp_ftth_302', popName: 'Mirpur-10 Core POP', pppProfile: 'Home-30M', ipPool: '10.103.1.0/24', routerComment: 'RES:MIRPUR-11-BOX9', vlanId: 'VLAN-210', active: true, monthlyFeeBdt: 950 },
  { username: 'mrp_ftth_303', popName: 'Mirpur-10 Core POP', pppProfile: 'Home-15M', ipPool: '10.103.2.0/24', routerComment: 'DIRECT-ISP', vlanId: 'VLAN-210', active: true, monthlyFeeBdt: 650 },
  { username: 'direct_dhk_401', popName: 'Uttara Sector-7 POP', pppProfile: 'Direct-50M', ipPool: '10.110.0.0/24', routerComment: 'ISP-DIRECT', vlanId: 'VLAN-301', active: true, monthlyFeeBdt: 1500 },
];

function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeJson<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in sandboxed iframes
  }
}

export function loadLocalBulkRouters(): BulkImportedRouter[] {
  return readJson<BulkImportedRouter[]>(STORAGE_KEYS.routers, SEED_ROUTERS);
}

export function saveLocalBulkRouters(routers: BulkImportedRouter[]): void {
  writeJson(STORAGE_KEYS.routers, routers);
}

export function loadLocalSyncHistory(): BulkSyncRunResult[] {
  return readJson<BulkSyncRunResult[]>(STORAGE_KEYS.syncHistory, []);
}

export function saveLocalSyncHistory(runs: BulkSyncRunResult[]): void {
  writeJson(STORAGE_KEYS.syncHistory, runs.slice(0, 12));
}

export function loadLocalNasMappings(): RadiusNasMapping[] {
  return readJson<RadiusNasMapping[]>(STORAGE_KEYS.nasMappings, SEED_NAS_MAPPINGS);
}

export function saveLocalNasMappings(rows: RadiusNasMapping[]): void {
  writeJson(STORAGE_KEYS.nasMappings, rows);
}

export function loadLocalResellerRules(): MacResellerAutoRule[] {
  return readJson<MacResellerAutoRule[]>(STORAGE_KEYS.resellerRules, SEED_RESELLER_RULES);
}

export function saveLocalResellerRules(rows: MacResellerAutoRule[]): void {
  writeJson(STORAGE_KEYS.resellerRules, rows);
}

export function loadLocalSyncedUsers(): SyncedSnapshotUser[] {
  return readJson<SyncedSnapshotUser[]>(STORAGE_KEYS.syncedUsers, SEED_SYNCED_USERS);
}

export function saveLocalSyncedUsers(users: SyncedSnapshotUser[]): void {
  writeJson(STORAGE_KEYS.syncedUsers, users);
}

export function downloadSampleRouterCsv(): void {
  const blob = new Blob([SAMPLE_ROUTER_CSV], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = 'pop_routers_bulk_template.csv';
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseRouterCsv(csvText: string): { drafts: CsvRouterDraft[]; errors: string[] } {
  const lines = csvText
    .replace(/\r\n/g, '\n')
    .replace(/\r/g, '\n')
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length < 2) {
    return { drafts: [], errors: ['CSV needs a header row and at least one router row.'] };
  }

  const headers = lines[0].split(',').map((h) => h.trim().toLowerCase());
  const idx = (name: string) => headers.indexOf(name);
  const required = ['pop_name', 'router_name', 'router_ip', 'api_port', 'username', 'vendor'];
  const missing = required.filter((col) => idx(col) === -1);
  if (missing.length > 0) {
    return { drafts: [], errors: [`Missing required CSV columns: ${missing.join(', ')}`] };
  }

  const drafts: CsvRouterDraft[] = [];
  const errors: string[] = [];

  for (let i = 1; i < lines.length; i++) {
    const cols = lines[i].split(',').map((c) => c.trim().replace(/^"|"$/g, ''));
    const rawPopName = cols[idx('pop_name')] || '';
    const routerName = cols[idx('router_name')] || '';
    const routerIp = cols[idx('router_ip')] || '';
    const rawPort = Number(cols[idx('api_port')]);
    const username = cols[idx('username')] || '';
    const pwdIdx = idx('password');
    const password = pwdIdx >= 0 ? cols[pwdIdx] || '' : '';
    const rawVendor = (cols[idx('vendor')] || '').toLowerCase();

    const vendor: RouterVendor | null = rawVendor.includes('juniper')
      ? 'Juniper'
      : rawVendor.includes('huawei')
        ? 'Huawei'
        : rawVendor.includes('mikrotik') || rawVendor.includes('routeros')
          ? 'MikroTik'
          : null;

    if (!routerName || !routerIp || !username || !vendor) {
      errors.push(`Row ${i + 1}: incomplete fields or unsupported vendor (${cols[idx('vendor')] || 'empty'}).`);
      continue;
    }
    const resolvedPop =
      !rawPopName || rawPopName.toLowerCase() === 'auto'
        ? resolveAutoPopName({ sysName: routerName, ipAddress: routerIp })
        : null;
    const popName = resolvedPop ? resolvedPop.popName : rawPopName;
    const apiPort = Number.isFinite(rawPort) && rawPort > 0 && rawPort <= 65535 ? rawPort : vendor === 'Juniper' ? 830 : vendor === 'Huawei' ? 22 : 8728;
    drafts.push({ popName, routerName, routerIp, apiPort, username, password, vendor });
  }

  return { drafts, errors };
}

export function simulatePopRouterSyncMetrics(router: BulkImportedRouter, seedIdx: number): {
  syncedSecrets: number;
  activeSessions: number;
  packagesCount: number;
} {
  const ipSum = router.routerIp.split('.').reduce((acc, part) => acc + (Number(part) || 7), 0);
  const baseSecrets = 380 + ((ipSum * 19 + seedIdx * 137) % 1450);
  const activeRatio = 0.84 + ((ipSum % 11) * 0.01);
  return {
    syncedSecrets: baseSecrets,
    activeSessions: Math.round(baseSecrets * Math.min(activeRatio, 0.96)),
    packagesCount: 6 + (ipSum % 7),
  };
}

export function runLocalAutoAssign(
  users: SyncedSnapshotUser[],
  rules: MacResellerAutoRule[]
): {
  updatedUsers: SyncedSnapshotUser[];
  updatedRules: MacResellerAutoRule[];
  assignedCount: number;
  unmatchedCount: number;
  summary: ResellerAutoAssignSummary[];
  assignedAt: string;
} {
  const assignedAt = new Date().toISOString();
  const activeRules = [...rules].filter((r) => r.enabled).sort((a, b) => a.priority - b.priority);
  const hitCounts = new Map<string, number>();
  const summaryMap = new Map<string, ResellerAutoAssignSummary>();

  let assignedCount = 0;
  let unmatchedCount = 0;

  const updatedUsers = users.map((u) => {
    const matched = activeRules.find((rule) => {
      const tokens = rule.matchPattern
        .split('|')
        .map((t) => t.trim())
        .filter(Boolean);
      if (tokens.length === 0) return false;
      if (rule.matchType === 'username_prefix') {
        return tokens.some((tok) => u.username.toLowerCase().startsWith(tok.toLowerCase().replace(/\*+$/g, '')));
      }
      if (rule.matchType === 'ppp_profile_pool') {
        const hay = `${u.pppProfile} ${u.ipPool}`.toLowerCase();
        return tokens.some((tok) => hay.includes(tok.toLowerCase()));
      }
      const hay = `${u.routerComment} ${u.vlanId}`.toLowerCase();
      return tokens.some((tok) => hay.includes(tok.toLowerCase()));
    });

    if (!matched) {
      unmatchedCount += 1;
      return { ...u, assignedResellerId: undefined, assignedResellerName: undefined, matchedRuleId: undefined };
    }

    assignedCount += 1;
    hitCounts.set(matched.id, (hitCounts.get(matched.id) || 0) + 1);
    const cur = summaryMap.get(matched.resellerId) || {
      resellerId: matched.resellerId,
      resellerName: matched.resellerName,
      commissionPct: matched.commissionPct,
      assignedUsers: 0,
      activeUsers: 0,
      grossBillingBdt: 0,
      estimatedCommissionBdt: 0,
      matchedRules: [],
    };
    cur.assignedUsers += 1;
    if (u.active) {
      cur.activeUsers += 1;
      const fee = u.monthlyFeeBdt || matched.monthlyArpuBdt || 800;
      cur.grossBillingBdt += fee;
      cur.estimatedCommissionBdt += Math.round((fee * matched.commissionPct) / 100);
    }
    if (!cur.matchedRules.includes(matched.ruleName)) {
      cur.matchedRules.push(matched.ruleName);
    }
    summaryMap.set(matched.resellerId, cur);

    return {
      ...u,
      assignedResellerId: matched.resellerId,
      assignedResellerName: matched.resellerName,
      matchedRuleId: matched.id,
    };
  });

  const updatedRules = rules.map((r) => ({
    ...r,
    lastMatchedCount: hitCounts.get(r.id) || 0,
    lastAssignedAt: assignedAt,
  }));

  saveLocalSyncedUsers(updatedUsers);
  saveLocalResellerRules(updatedRules);

  return {
    updatedUsers,
    updatedRules,
    assignedCount,
    unmatchedCount,
    summary: Array.from(summaryMap.values()).sort((a, b) => b.assignedUsers - a.assignedUsers),
    assignedAt,
  };
}

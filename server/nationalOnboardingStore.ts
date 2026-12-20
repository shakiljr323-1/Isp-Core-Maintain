import fs from 'fs';
import path from 'path';

export type RouterVendor = 'MikroTik' | 'Juniper' | 'Huawei';
export type ResellerMatchType = 'username_prefix' | 'ppp_profile_pool' | 'comment_vlan';

export interface BulkImportedRouterRecord {
  id: string;
  popName: string;
  routerName: string;
  routerIp: string;
  apiPort: number;
  username: string;
  /** Masked flag only — raw passwords are never returned to clients. */
  hasPassword: boolean;
  vendor: RouterVendor;
  status: 'Synced' | 'Queued' | 'Error';
  syncedSecrets: number;
  activeSessions: number;
  packagesCount: number;
  lastSyncedAt: string | null;
  source: 'csv' | 'seed';
}

export interface BulkSyncRunRecord {
  id: string;
  triggeredBy: string;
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

export interface RadiusNasMappingRecord {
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

export interface MacResellerAutoRuleRecord {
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

export interface SyncedPppoeSnapshotUser {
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

export interface ResellerAutoAssignSummaryRow {
  resellerId: string;
  resellerName: string;
  commissionPct: number;
  assignedUsers: number;
  activeUsers: number;
  grossBillingBdt: number;
  estimatedCommissionBdt: number;
  matchedRules: string[];
}

export interface NationalOnboardingStoreData {
  importedRouters: BulkImportedRouterRecord[];
  syncRuns: BulkSyncRunRecord[];
  nasMappings: RadiusNasMappingRecord[];
  autoMapRules: MacResellerAutoRuleRecord[];
  syncedUsers: SyncedPppoeSnapshotUser[];
  lastAutoAssignAt: string | null;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_FILE = path.join(DATA_DIR, 'national-onboarding.json');

function buildSeedStore(): NationalOnboardingStoreData {
  const now = new Date().toISOString();
  return {
    importedRouters: [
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
        lastSyncedAt: now,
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
        lastSyncedAt: now,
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
    ],
    syncRuns: [],
    nasMappings: [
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
        updatedAt: now,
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
        updatedAt: now,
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
        updatedAt: now,
      },
    ],
    autoMapRules: [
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
    ],
    syncedUsers: [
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
    ],
    lastAutoAssignAt: null,
  };
}

export function loadNationalOnboardingStore(): NationalOnboardingStoreData {
  try {
    if (fs.existsSync(STORE_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(STORE_FILE, 'utf8')) as Partial<NationalOnboardingStoreData>;
      const seed = buildSeedStore();
      return {
        importedRouters: Array.isArray(parsed.importedRouters) ? parsed.importedRouters : seed.importedRouters,
        syncRuns: Array.isArray(parsed.syncRuns) ? parsed.syncRuns : seed.syncRuns,
        nasMappings: Array.isArray(parsed.nasMappings) ? parsed.nasMappings : seed.nasMappings,
        autoMapRules: Array.isArray(parsed.autoMapRules) ? parsed.autoMapRules : seed.autoMapRules,
        syncedUsers: Array.isArray(parsed.syncedUsers) ? parsed.syncedUsers : seed.syncedUsers,
        lastAutoAssignAt: typeof parsed.lastAutoAssignAt === 'string' ? parsed.lastAutoAssignAt : null,
      };
    }
  } catch {
    // Fallback to clean seed if file is corrupted or unreadable
  }
  return buildSeedStore();
}

export function saveNationalOnboardingStore(data: NationalOnboardingStoreData): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  fs.writeFileSync(STORE_FILE, JSON.stringify(data, null, 2), 'utf8');
}

export function matchesResellerRule(
  user: SyncedPppoeSnapshotUser,
  rule: MacResellerAutoRuleRecord
): boolean {
  if (!rule.enabled || !rule.matchPattern.trim()) return false;
  const tokens = rule.matchPattern
    .split('|')
    .map((t) => t.trim())
    .filter(Boolean);
  if (tokens.length === 0) return false;

  if (rule.matchType === 'username_prefix') {
    const uname = user.username.toLowerCase();
    return tokens.some((tok) => {
      const clean = tok.toLowerCase().replace(/\*+$/g, '');
      return clean.length > 0 && uname.startsWith(clean);
    });
  }

  if (rule.matchType === 'ppp_profile_pool') {
    const haystack = `${user.pppProfile} ${user.ipPool}`.toLowerCase();
    return tokens.some((tok) => haystack.includes(tok.toLowerCase()));
  }

  // comment_vlan
  const haystack = `${user.routerComment} ${user.vlanId}`.toLowerCase();
  return tokens.some((tok) => haystack.includes(tok.toLowerCase()));
}

export function executeAutoAssign(store: NationalOnboardingStoreData): {
  assignedCount: number;
  unmatchedCount: number;
  summary: ResellerAutoAssignSummaryRow[];
  assignedAt: string;
} {
  const assignedAt = new Date().toISOString();
  const orderedRules = [...store.autoMapRules]
    .filter((r) => r.enabled)
    .sort((a, b) => a.priority - b.priority);

  const ruleHitCount = new Map<string, number>();
  const summaryMap = new Map<string, ResellerAutoAssignSummaryRow>();

  let assignedCount = 0;
  let unmatchedCount = 0;

  for (const user of store.syncedUsers) {
    const matched = orderedRules.find((rule) => matchesResellerRule(user, rule));
    if (!matched) {
      user.assignedResellerId = undefined;
      user.assignedResellerName = undefined;
      user.matchedRuleId = undefined;
      unmatchedCount += 1;
      continue;
    }

    user.assignedResellerId = matched.resellerId;
    user.assignedResellerName = matched.resellerName;
    user.matchedRuleId = matched.id;
    assignedCount += 1;
    ruleHitCount.set(matched.id, (ruleHitCount.get(matched.id) || 0) + 1);

    const existing = summaryMap.get(matched.resellerId) || {
      resellerId: matched.resellerId,
      resellerName: matched.resellerName,
      commissionPct: matched.commissionPct,
      assignedUsers: 0,
      activeUsers: 0,
      grossBillingBdt: 0,
      estimatedCommissionBdt: 0,
      matchedRules: [],
    };
    existing.assignedUsers += 1;
    if (user.active) {
      existing.activeUsers += 1;
      const fee = user.monthlyFeeBdt || matched.monthlyArpuBdt || 800;
      existing.grossBillingBdt += fee;
      existing.estimatedCommissionBdt += Math.round((fee * matched.commissionPct) / 100);
    }
    if (!existing.matchedRules.includes(matched.ruleName)) {
      existing.matchedRules.push(matched.ruleName);
    }
    summaryMap.set(matched.resellerId, existing);
  }

  for (const rule of store.autoMapRules) {
    rule.lastMatchedCount = ruleHitCount.get(rule.id) || 0;
    rule.lastAssignedAt = assignedAt;
  }
  store.lastAutoAssignAt = assignedAt;

  return {
    assignedCount,
    unmatchedCount,
    summary: Array.from(summaryMap.values()).sort((a, b) => b.assignedUsers - a.assignedUsers),
    assignedAt,
  };
}

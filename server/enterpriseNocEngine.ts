import crypto from 'node:crypto';
import type { IspDatabase } from './types.ts';

export type RpzCategory =
  | 'BTRC Directive'
  | 'Gambling / Betting'
  | 'Phishing / Scam'
  | 'Malware / C2'
  | 'Adult / Content';

export type DnsProfileTier = 'Standard DNS' | 'Ad-Free & Safe DNS';
export type BufferbloatGrade = 'A+' | 'A' | 'B' | 'C' | 'D';

export interface RpzBlockedDomain {
  id: string;
  domain: string;
  category: RpzCategory;
  sourceRef: string;
  enabled: boolean;
  blockedQueries24h: number;
  addedBy: string;
  createdAt: string;
}

export interface SubscriberDnsProfileRow {
  subscriberId: string;
  userId: string;
  fullName: string;
  phone: string;
  packageName: string;
  popName: string;
  liveIp: string;
  dnsProfile: DnsProfileTier;
  addonPriceBdt: number;
  adsBlocked24h: number;
  updatedAt: string;
}

export interface LibreQosNodeMetric {
  id: string;
  nodeName: string;
  nodeType: 'GPON OLT' | 'Wireless AP' | 'Core POP';
  popName: string;
  activeSubscribers: number;
  qdiscEngine: 'CAKE diffserv4' | 'CAKE besteffort' | 'fq_codel';
  xdpEnabled: boolean;
  downlinkMbps: number;
  uplinkMbps: number;
  ceilingDownMbps: number;
  ceilingUpMbps: number;
  idleLatencyMs: number;
  loadedLatencyMs: number;
  bufferbloatDeltaMs: number;
  jitterMs: number;
  tcpRetransmitPct: number;
  bufferbloatGrade: BufferbloatGrade;
  gamingPings: {
    valorantSgMs: number;
    pubgSgMs: number;
    cs2SgMs: number;
    freeFireMs: number;
  };
  lastProbedAt: string;
}

interface EnterpriseNocState {
  domains: RpzBlockedDomain[];
  subscriberDnsMap: Record<string, { tier: DnsProfileTier; updatedAt: string }>;
  dnsSettings: {
    primaryDnsIp: string;
    adFreeDnsIp: string;
    upstreamForwarders: string;
    rpzZoneName: string;
  };
  qoeNodes: LibreQosNodeMetric[];
  qoeBridge: {
    ispSideNic: string;
    internetSideNic: string;
    maxCircuitMbps: number;
  };
}

const VALID_DOMAIN_RE =
  /^(?:\*\.)?(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,24}$/i;

const VALID_CATEGORIES = new Set<RpzCategory>([
  'BTRC Directive',
  'Gambling / Betting',
  'Phishing / Scam',
  'Malware / C2',
  'Adult / Content',
]);

let runtimeNocState: EnterpriseNocState | null = null;

function computeGrade(deltaMs: number, retransmitPct: number): BufferbloatGrade {
  if (deltaMs <= 4 && retransmitPct <= 0.35) return 'A+';
  if (deltaMs <= 10 && retransmitPct <= 0.8) return 'A';
  if (deltaMs <= 22 && retransmitPct <= 1.6) return 'B';
  if (deltaMs <= 40) return 'C';
  return 'D';
}

function createSeededState(): EnterpriseNocState {
  const now = Date.now();
  const isoAgo = (hours: number) => new Date(now - hours * 3600 * 1000).toISOString();

  const domains: RpzBlockedDomain[] = [
    {
      id: 'rpz-101',
      domain: '1xbet-mirror-bd.com',
      category: 'Gambling / Betting',
      sourceRef: 'BTRC-CIR-2026-084',
      enabled: true,
      blockedQueries24h: 48290,
      addedBy: 'BTRC Auto-Sync',
      createdAt: isoAgo(72),
    },
    {
      id: 'rpz-102',
      domain: 'melbet-live-win.net',
      category: 'Gambling / Betting',
      sourceRef: 'BTRC-CIR-2026-084',
      enabled: true,
      blockedQueries24h: 31420,
      addedBy: 'BTRC Auto-Sync',
      createdAt: isoAgo(72),
    },
    {
      id: 'rpz-103',
      domain: 'bkash-reward-verify-login.xyz',
      category: 'Phishing / Scam',
      sourceRef: 'CIRT-BD-PHISH-911',
      enabled: true,
      blockedQueries24h: 12840,
      addedBy: 'NOC Security Desk',
      createdAt: isoAgo(26),
    },
    {
      id: 'rpz-104',
      domain: 'nagad-kyc-update-portal.top',
      category: 'Phishing / Scam',
      sourceRef: 'CIRT-BD-PHISH-914',
      enabled: true,
      blockedQueries24h: 9410,
      addedBy: 'NOC Security Desk',
      createdAt: isoAgo(19),
    },
    {
      id: 'rpz-105',
      domain: 'botnet-loader-c2.ru',
      category: 'Malware / C2',
      sourceRef: 'SOC-TI-FEED-402',
      enabled: true,
      blockedQueries24h: 5390,
      addedBy: 'Threat Intel Feed',
      createdAt: isoAgo(12),
    },
    {
      id: 'rpz-106',
      domain: 'unlicensed-voip-bypass.org',
      category: 'BTRC Directive',
      sourceRef: 'BTRC-DIR-2026-119',
      enabled: true,
      blockedQueries24h: 2910,
      addedBy: 'Compliance Officer',
      createdAt: isoAgo(6),
    },
  ];

  const qoeNodes: LibreQosNodeMetric[] = [
    {
      id: 'qoe-node-01',
      nodeName: 'Mirpur-10 GPON OLT-01 (CAKE Bridge)',
      nodeType: 'GPON OLT',
      popName: 'Mirpur-10 Core POP',
      activeSubscribers: 412,
      qdiscEngine: 'CAKE diffserv4',
      xdpEnabled: true,
      downlinkMbps: 2480,
      uplinkMbps: 690,
      ceilingDownMbps: 4000,
      ceilingUpMbps: 1500,
      idleLatencyMs: 3.2,
      loadedLatencyMs: 5.4,
      bufferbloatDeltaMs: 2.2,
      jitterMs: 0.7,
      tcpRetransmitPct: 0.18,
      bufferbloatGrade: 'A+',
      gamingPings: { valorantSgMs: 36, pubgSgMs: 41, cs2SgMs: 39, freeFireMs: 28 },
      lastProbedAt: isoAgo(0.05),
    },
    {
      id: 'qoe-node-02',
      nodeName: 'Uttara-07 BDCOM PON-02',
      nodeType: 'GPON OLT',
      popName: 'Uttara Sector-7 POP',
      activeSubscribers: 318,
      qdiscEngine: 'CAKE diffserv4',
      xdpEnabled: true,
      downlinkMbps: 1920,
      uplinkMbps: 540,
      ceilingDownMbps: 3000,
      ceilingUpMbps: 1000,
      idleLatencyMs: 4.1,
      loadedLatencyMs: 9.8,
      bufferbloatDeltaMs: 5.7,
      jitterMs: 1.4,
      tcpRetransmitPct: 0.42,
      bufferbloatGrade: 'A',
      gamingPings: { valorantSgMs: 39, pubgSgMs: 44, cs2SgMs: 42, freeFireMs: 31 },
      lastProbedAt: isoAgo(0.05),
    },
    {
      id: 'qoe-node-03',
      nodeName: 'Dhanmondi Core BNG Aggregation',
      nodeType: 'Core POP',
      popName: 'Dhanmondi-27 Hub',
      activeSubscribers: 584,
      qdiscEngine: 'CAKE diffserv4',
      xdpEnabled: true,
      downlinkMbps: 4310,
      uplinkMbps: 1120,
      ceilingDownMbps: 6000,
      ceilingUpMbps: 2500,
      idleLatencyMs: 2.8,
      loadedLatencyMs: 6.1,
      bufferbloatDeltaMs: 3.3,
      jitterMs: 0.9,
      tcpRetransmitPct: 0.24,
      bufferbloatGrade: 'A+',
      gamingPings: { valorantSgMs: 35, pubgSgMs: 39, cs2SgMs: 38, freeFireMs: 27 },
      lastProbedAt: isoAgo(0.05),
    },
    {
      id: 'qoe-node-04',
      nodeName: 'Gazipur Sector-B Wireless Backhaul AP',
      nodeType: 'Wireless AP',
      popName: 'Gazipur Extension POP',
      activeSubscribers: 94,
      qdiscEngine: 'fq_codel',
      xdpEnabled: false,
      downlinkMbps: 410,
      uplinkMbps: 128,
      ceilingDownMbps: 500,
      ceilingUpMbps: 200,
      idleLatencyMs: 8.6,
      loadedLatencyMs: 26.4,
      bufferbloatDeltaMs: 17.8,
      jitterMs: 4.9,
      tcpRetransmitPct: 1.35,
      bufferbloatGrade: 'B',
      gamingPings: { valorantSgMs: 54, pubgSgMs: 61, cs2SgMs: 58, freeFireMs: 43 },
      lastProbedAt: isoAgo(0.05),
    },
  ];

  return {
    domains,
    subscriberDnsMap: {},
    dnsSettings: {
      primaryDnsIp: '103.148.92.53',
      adFreeDnsIp: '103.148.92.54',
      upstreamForwarders: '1.1.1.1; 8.8.8.8; 9.9.9.9',
      rpzZoneName: 'btrc-compliance.rpz',
    },
    qoeNodes,
    qoeBridge: {
      ispSideNic: 'ens1f0 (10G SFP+ to BNG)',
      internetSideNic: 'ens1f1 (10G SFP+ to Edge Router)',
      maxCircuitMbps: 10000,
    },
  };
}

export function ensureEnterpriseNocState(): EnterpriseNocState {
  if (!runtimeNocState) {
    runtimeNocState = createSeededState();
  }
  return runtimeNocState;
}

export function getPowerDnsOverview(db: IspDatabase) {
  const state = ensureEnterpriseNocState();
  const subscribers = Array.isArray(db.subscribers) ? db.subscribers.slice(0, 60) : [];
  const popMap = new Map((db.popStations || []).map((p) => [p.id, p.name]));

  const subscriberProfiles: SubscriberDnsProfileRow[] = subscribers.map((sub, idx) => {
    const saved = state.subscriberDnsMap[sub.id];
    const defaultTier: DnsProfileTier = idx % 3 === 0 ? 'Ad-Free & Safe DNS' : 'Standard DNS';
    const tier = saved?.tier || defaultTier;
    const seed = sub.userId.split('').reduce((acc, ch) => acc + ch.charCodeAt(0), 0);
    return {
      subscriberId: sub.id,
      userId: sub.userId,
      fullName: sub.fullName,
      phone: sub.phone,
      packageName: sub.packageName,
      popName: popMap.get(sub.popId || '') || sub.popId || 'Core POP',
      liveIp: sub.liveIp || '10.10.24.10',
      dnsProfile: tier,
      addonPriceBdt: 100,
      adsBlocked24h: tier === 'Ad-Free & Safe DNS' ? 1420 + (seed % 3200) : 0,
      updatedAt: saved?.updatedAt || new Date().toISOString(),
    };
  });

  const activeBlockedDomains = state.domains.filter((d) => d.enabled).length;
  const totalBlockedQueries24h = state.domains
    .filter((d) => d.enabled)
    .reduce((sum, d) => sum + d.blockedQueries24h, 0);
  const adFreeSubscribersCount = subscriberProfiles.filter((s) => s.dnsProfile === 'Ad-Free & Safe DNS').length;

  return {
    summary: {
      activeBlockedDomains,
      totalBlockedQueries24h,
      adFreeSubscribersCount,
      adFreeMonthlyRevenueBdt: adFreeSubscribersCount * 100,
      recursorCacheHitPct: 91.4,
      avgDnsResolveMs: 2.3,
    },
    domains: state.domains,
    subscriberProfiles,
    serverSettings: state.dnsSettings,
  };
}

export function normalizeDomain(raw: string): string {
  return String(raw || '')
    .trim()
    .toLowerCase()
    .replace(/^https?:\/\//, '')
    .replace(/\/.*$/, '')
    .replace(/\.$/, '');
}

export function addRpzDomains(input: {
  rawDomains: string;
  category: RpzCategory;
  sourceRef?: string;
  addedBy: string;
}): { added: RpzBlockedDomain[]; skippedInvalid: number; skippedDuplicates: number } {
  const state = ensureEnterpriseNocState();
  const category: RpzCategory = VALID_CATEGORIES.has(input.category)
    ? input.category
    : 'BTRC Directive';
  const sourceRef = String(input.sourceRef || 'BTRC-MANUAL').trim().slice(0, 48) || 'BTRC-MANUAL';

  const tokens = String(input.rawDomains || '')
    .split(/[\r\n,;]+/)
    .map(normalizeDomain)
    .filter(Boolean);

  if (tokens.length === 0) {
    throw new Error('Provide at least one domain name to block.');
  }

  const existingSet = new Set(state.domains.map((d) => d.domain.toLowerCase()));
  const added: RpzBlockedDomain[] = [];
  let skippedInvalid = 0;
  let skippedDuplicates = 0;
  const nowIso = new Date().toISOString();

  for (const domain of tokens.slice(0, 200)) {
    if (!VALID_DOMAIN_RE.test(domain)) {
      skippedInvalid += 1;
      continue;
    }
    if (existingSet.has(domain)) {
      skippedDuplicates += 1;
      continue;
    }
    existingSet.add(domain);
    const entry: RpzBlockedDomain = {
      id: `rpz-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
      domain,
      category,
      sourceRef,
      enabled: true,
      blockedQueries24h: 0,
      addedBy: input.addedBy,
      createdAt: nowIso,
    };
    state.domains.unshift(entry);
    added.push(entry);
  }

  if (added.length === 0 && skippedInvalid > 0) {
    throw new Error('No valid domain names found (example: example-betting.com or *.scam-site.xyz).');
  }

  return { added, skippedInvalid, skippedDuplicates };
}

export function toggleRpzDomain(id: string): RpzBlockedDomain {
  const state = ensureEnterpriseNocState();
  const item = state.domains.find((d) => d.id === id);
  if (!item) throw new Error('RPZ domain entry not found.');
  item.enabled = !item.enabled;
  return item;
}

export function deleteRpzDomain(id: string): { deleted: boolean; domain: string } {
  const state = ensureEnterpriseNocState();
  const idx = state.domains.findIndex((d) => d.id === id);
  if (idx < 0) throw new Error('RPZ domain entry not found.');
  const [removed] = state.domains.splice(idx, 1);
  return { deleted: true, domain: removed.domain };
}

export function setSubscriberDnsTier(
  db: IspDatabase,
  subscriberId: string,
  tier: DnsProfileTier
): { subscriberId: string; userId: string; tier: DnsProfileTier } {
  const state = ensureEnterpriseNocState();
  const sub = (db.subscribers || []).find((s) => s.id === subscriberId || s.userId === subscriberId);
  if (!sub) throw new Error('Subscriber not found.');
  const cleanTier: DnsProfileTier = tier === 'Ad-Free & Safe DNS' ? 'Ad-Free & Safe DNS' : 'Standard DNS';
  state.subscriberDnsMap[sub.id] = {
    tier: cleanTier,
    updatedAt: new Date().toISOString(),
  };
  return { subscriberId: sub.id, userId: sub.userId, tier: cleanTier };
}

export function getLibreQosOverview() {
  const state = ensureEnterpriseNocState();
  const nodes = state.qoeNodes;
  const count = Math.max(1, nodes.length);
  const avgLoadedLatencyMs = Number(
    (nodes.reduce((sum, n) => sum + n.loadedLatencyMs, 0) / count).toFixed(1)
  );
  const avgJitterMs = Number((nodes.reduce((sum, n) => sum + n.jitterMs, 0) / count).toFixed(1));
  const avgRetransmitPct = Number(
    (nodes.reduce((sum, n) => sum + n.tcpRetransmitPct, 0) / count).toFixed(2)
  );
  const avgDelta = nodes.reduce((sum, n) => sum + n.bufferbloatDeltaMs, 0) / count;
  const totalShapedGbps = Number(
    (nodes.reduce((sum, n) => sum + n.downlinkMbps + n.uplinkMbps, 0) / 1000).toFixed(2)
  );

  return {
    summary: {
      overallGrade: computeGrade(avgDelta, avgRetransmitPct),
      avgLoadedLatencyMs,
      avgJitterMs,
      avgRetransmitPct,
      totalShapedGbps,
      xdpActiveNodes: nodes.filter((n) => n.xdpEnabled).length,
      totalNodes: nodes.length,
    },
    nodes,
    bridgeInterfaces: state.qoeBridge,
  };
}

export function updateLibreQosNode(
  nodeId: string,
  patch: {
    qdiscEngine?: LibreQosNodeMetric['qdiscEngine'];
    xdpEnabled?: boolean;
    ceilingDownMbps?: number;
    ceilingUpMbps?: number;
  }
): LibreQosNodeMetric {
  const state = ensureEnterpriseNocState();
  const node = state.qoeNodes.find((n) => n.id === nodeId);
  if (!node) throw new Error('QoE node not found.');

  if (
    patch.qdiscEngine === 'CAKE diffserv4' ||
    patch.qdiscEngine === 'CAKE besteffort' ||
    patch.qdiscEngine === 'fq_codel'
  ) {
    node.qdiscEngine = patch.qdiscEngine;
  }
  if (patch.xdpEnabled !== undefined) {
    node.xdpEnabled = Boolean(patch.xdpEnabled);
  }
  if (patch.ceilingDownMbps !== undefined) {
    const val = Number(patch.ceilingDownMbps);
    if (Number.isFinite(val)) node.ceilingDownMbps = Math.max(100, Math.min(40000, Math.round(val)));
  }
  if (patch.ceilingUpMbps !== undefined) {
    const val = Number(patch.ceilingUpMbps);
    if (Number.isFinite(val)) node.ceilingUpMbps = Math.max(50, Math.min(20000, Math.round(val)));
  }

  // Recompute realistic CAKE / eBPF-XDP bufferbloat improvement
  const cakeBonus = node.qdiscEngine === 'CAKE diffserv4' ? 0.45 : node.qdiscEngine === 'CAKE besteffort' ? 0.65 : 1.0;
  const xdpBonus = node.xdpEnabled ? 0.72 : 1.25;
  const loadRatio = Math.min(1.15, node.downlinkMbps / Math.max(100, node.ceilingDownMbps));
  const delta = Number(Math.max(1.4, loadRatio * 14 * cakeBonus * xdpBonus).toFixed(1));
  node.bufferbloatDeltaMs = delta;
  node.loadedLatencyMs = Number((node.idleLatencyMs + delta).toFixed(1));
  node.jitterMs = Number(Math.max(0.4, delta * 0.28).toFixed(1));
  node.tcpRetransmitPct = Number(Math.max(0.12, delta * 0.065).toFixed(2));
  node.bufferbloatGrade = computeGrade(node.bufferbloatDeltaMs, node.tcpRetransmitPct);
  node.gamingPings = {
    valorantSgMs: Math.round(33 + node.loadedLatencyMs * 0.65),
    pubgSgMs: Math.round(37 + node.loadedLatencyMs * 0.75),
    cs2SgMs: Math.round(35 + node.loadedLatencyMs * 0.7),
    freeFireMs: Math.round(25 + node.loadedLatencyMs * 0.55),
  };
  node.lastProbedAt = new Date().toISOString();
  return node;
}

export function probeLibreQosNode(nodeId?: string): LibreQosNodeMetric[] {
  const state = ensureEnterpriseNocState();
  const targets = nodeId ? state.qoeNodes.filter((n) => n.id === nodeId) : state.qoeNodes;
  const nowIso = new Date().toISOString();

  targets.forEach((node) => {
    const variance = (Math.random() - 0.5) * 1.6;
    node.bufferbloatDeltaMs = Number(Math.max(1.2, node.bufferbloatDeltaMs + variance).toFixed(1));
    node.loadedLatencyMs = Number((node.idleLatencyMs + node.bufferbloatDeltaMs).toFixed(1));
    node.jitterMs = Number(Math.max(0.4, node.jitterMs + (Math.random() - 0.5) * 0.4).toFixed(1));
    node.bufferbloatGrade = computeGrade(node.bufferbloatDeltaMs, node.tcpRetransmitPct);
    node.lastProbedAt = nowIso;
  });

  return state.qoeNodes;
}

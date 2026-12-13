export type RpzCategory =
  | 'BTRC Directive'
  | 'Gambling / Betting'
  | 'Phishing / Scam'
  | 'Malware / C2'
  | 'Adult / Content';

export type DnsProfileTier = 'Standard DNS' | 'Ad-Free & Safe DNS';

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

export interface PowerDnsOverviewPayload {
  summary: {
    activeBlockedDomains: number;
    totalBlockedQueries24h: number;
    adFreeSubscribersCount: number;
    adFreeMonthlyRevenueBdt: number;
    recursorCacheHitPct: number;
    avgDnsResolveMs: number;
  };
  domains: RpzBlockedDomain[];
  subscriberProfiles: SubscriberDnsProfileRow[];
  serverSettings: {
    primaryDnsIp: string;
    adFreeDnsIp: string;
    upstreamForwarders: string;
    rpzZoneName: string;
  };
}

export type BufferbloatGrade = 'A+' | 'A' | 'B' | 'C' | 'D';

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

export interface LibreQosOverviewPayload {
  summary: {
    overallGrade: BufferbloatGrade;
    avgLoadedLatencyMs: number;
    avgJitterMs: number;
    avgRetransmitPct: number;
    totalShapedGbps: number;
    xdpActiveNodes: number;
    totalNodes: number;
  };
  nodes: LibreQosNodeMetric[];
  bridgeInterfaces: {
    ispSideNic: string;
    internetSideNic: string;
    maxCircuitMbps: number;
  };
}

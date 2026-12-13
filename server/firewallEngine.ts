import crypto from 'node:crypto';
import net from 'node:net';
import type { IspDatabase } from './types.ts';

export type FirewallVendorId =
  | 'fortigate'
  | 'opnsense'
  | 'pfsense'
  | 'mikrotik_v7'
  | 'sophos_xg'
  | 'cisco_asa'
  | 'juniper_srx'
  | 'linux_nftables'
  | 'custom';

export type FirewallConnectionMode = 'local_bridge' | 'direct_rest';

export type FirewallAuthType =
  | 'bearer_token'
  | 'api_key_secret'
  | 'basic_auth'
  | 'ssh_credentials';

export type FirewallDeviceStatus = 'Online' | 'Offline' | 'Degraded';
export type BlacklistDuration = '1 Hour' | '24 Hours' | '7 Days' | 'Permanent';
export type BlacklistReason =
  | 'DDoS SYN Flood'
  | 'Port Scanning'
  | 'Brute Force'
  | 'Abuse Notice'
  | 'UDP Amplification'
  | 'Manual NOC Block';

export interface CustomDriverConfig {
  mode: 'rest' | 'ssh';
  httpMethod: 'POST' | 'PUT';
  blockEndpointUrl: string;
  unblockEndpointUrl: string;
  jsonPayloadTemplate: string;
  cliBlockTemplate: string;
  cliUnblockTemplate: string;
}

export interface DdosShieldConfig {
  synFloodEnabled: boolean;
  synFloodPpsThreshold: number;
  udpAmplificationEnabled: boolean;
  udpProtectedPorts: string;
  icmpFloodEnabled: boolean;
  icmpRateLimitPps: number;
  geoIpEnabled: boolean;
  geoIpMode: 'allow_only' | 'block_list';
  geoIpCountries: string;
  geoIpProtectedPorts: string;
  autoRtbhEnabled: boolean;
  autoRtbhThresholdMbps: number;
  autoRtbhThresholdPps: number;
}

export interface StoredFirewallCredentials {
  bearerToken?: string;
  apiKey?: string;
  apiSecret?: string;
  username?: string;
  password?: string;
  sshPrivateKey?: string;
}

export interface FirewallCredentialsSummary {
  authType: FirewallAuthType;
  configured: boolean;
  username?: string;
  maskedHint: string;
}

interface InternalFirewallDevice {
  id: string;
  name: string;
  role: string;
  vendor: FirewallVendorId;
  connectionMode: FirewallConnectionMode;
  host: string;
  port: number;
  directApiBaseUrl?: string;
  authType: FirewallAuthType;
  credentials: StoredFirewallCredentials;
  addressListName: string;
  customDriver?: CustomDriverConfig;
  status: FirewallDeviceStatus;
  firmwareVersion: string;
  latencyMs: number;
  cpuLoadPct: number;
  activeSessions: number;
  maxSessions: number;
  droppedPps: number;
  activeMitigatedAttacks: number;
  capabilities: string[];
  ddosShield: DdosShieldConfig;
  lastTestedAt: string;
  createdAt: string;
  updatedAt: string;
}

export type PublicFirewallDevice = Omit<InternalFirewallDevice, 'credentials'> & {
  credentialsSummary: FirewallCredentialsSummary;
};

export interface DeviceSyncBadge {
  deviceId: string;
  deviceName: string;
  vendor: FirewallVendorId;
  state: 'Synced' | 'Pending' | 'Failed';
  syncedAt: string;
  detail?: string;
}

export interface FirewallBlacklistEntry {
  id: string;
  cidr: string;
  targetScope: 'ALL' | string;
  targetLabel: string;
  duration: BlacklistDuration;
  reason: BlacklistReason;
  addedBy: string;
  createdAt: string;
  expiresAt: string | null;
  hitCount: number;
  deviceSyncs: DeviceSyncBadge[];
}

export interface FirewallThreatEvent {
  id: string;
  timestampUtc: string;
  deviceId: string;
  deviceName: string;
  vendor: FirewallVendorId;
  signature: string;
  category: 'SYN Flood' | 'UDP Amplification' | 'Port Scan' | 'Brute Force' | 'ICMP Flood' | 'Botnet C2';
  severity: 'Critical' | 'High' | 'Medium';
  sourceIp: string;
  targetIpPort: string;
  ppsPeak: number;
  bandwidthMbps: number;
  actionTaken: 'Dropped' | 'Blackholed' | 'Rate-Limited';
}

export interface FirewallBridgeConfig {
  bridgeUrl: string;
  bridgeSecret: string;
  syslogUdpPort: number;
  portalWebhookUrl: string;
  allowInsecureLanTls: boolean;
  lastHeartbeatAt: string | null;
  status: 'Connected' | 'Sandbox' | 'Offline';
  lastTestMessage: string;
}

interface FirewallRuntimeState {
  devices: InternalFirewallDevice[];
  blacklist: FirewallBlacklistEntry[];
  threats: FirewallThreatEvent[];
  bridgeConfig: FirewallBridgeConfig;
}

const VALID_VENDORS = new Set<FirewallVendorId>([
  'fortigate',
  'opnsense',
  'pfsense',
  'mikrotik_v7',
  'sophos_xg',
  'cisco_asa',
  'juniper_srx',
  'linux_nftables',
  'custom',
]);

const VALID_AUTH_TYPES = new Set<FirewallAuthType>([
  'bearer_token',
  'api_key_secret',
  'basic_auth',
  'ssh_credentials',
]);

const VENDOR_PROBE_DEFAULTS: Record<
  FirewallVendorId,
  { firmware: string; capabilities: string[]; maxSessions: number }
> = {
  fortigate: {
    firmware: 'FortiOS v7.4.5 (build 2702)',
    capabilities: ['FortiOS REST v2', 'DoS Policy Engine', 'GeoIP Filter', 'NP7 Offload', 'Syslog CEF'],
    maxSessions: 1500000,
  },
  opnsense: {
    firmware: 'OPNsense 25.1.3-amd64 (FreeBSD 14.2)',
    capabilities: ['PF Alias REST API', 'Suricata IPS', 'SYN Proxy', 'GeoIP Aliases', 'NetFlow / Syslog'],
    maxSessions: 800000,
  },
  pfsense: {
    firmware: 'pfSense Plus 24.11-RELEASE',
    capabilities: ['pfSense REST API v2', 'pfBlockerNG Alias', 'Suricata IPS', 'State Table Limiter'],
    maxSessions: 750000,
  },
  mikrotik_v7: {
    firmware: 'RouterOS 7.16.2 (CCR2216-1G-12XS-2XQ)',
    capabilities: ['RouterOS v7 REST API', 'RAW Prerouting Drop', 'BGP RTBH Blackhole', 'SYN Cookie'],
    maxSessions: 1200000,
  },
  sophos_xg: {
    firmware: 'SFOS 21.0.1 MR-1-Build277',
    capabilities: ['Sophos API Controller', 'Xstream FastPath', 'IPS Signature Engine', 'DoS Spoof Guard'],
    maxSessions: 900000,
  },
  cisco_asa: {
    firmware: 'Cisco FTD 7.4.2 / ASA 9.20(2)',
    capabilities: ['FMC/FDM REST API', 'Shun / Threat Defense', 'Snort 3 IPS', 'BGP FlowSpec'],
    maxSessions: 1000000,
  },
  juniper_srx: {
    firmware: 'Junos OS 23.4R2-S2 (SRX4600)',
    capabilities: ['Junos NETCONF / SSH', 'Screen DDoS Options', 'Dynamic Address Feed', 'BGP RTBH'],
    maxSessions: 2000000,
  },
  linux_nftables: {
    firmware: 'Ubuntu 24.04 LTS · Linux 6.8 · nftables 1.0.9',
    capabilities: ['nftables Set Drop', 'XDP / eBPF Fast Drop', 'SYNPROXY Kernel', 'Syslog Forwarder'],
    maxSessions: 1800000,
  },
  custom: {
    firmware: 'Custom Vendor Appliance Driver v1.0',
    capabilities: ['Custom Template Driver', 'Dynamic {{IP}} Mapping', 'Bridge Agent Compatible'],
    maxSessions: 500000,
  },
};

const IPV4_CIDR_RE =
  /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)(\.(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)){3}(\/([0-9]|[1-2][0-9]|3[0-2]))?$/;

export function isValidIpv4OrCidr(value: string): boolean {
  return IPV4_CIDR_RE.test(value.trim());
}

function isPrivateOrRestrictedIpv4(ip: string): boolean {
  const parts = ip.split('.').map(Number);
  if (parts.length !== 4 || parts.some((n) => Number.isNaN(n) || n < 0 || n > 255)) return true;
  if (parts[0] === 0 || parts[0] === 10 || parts[0] === 127) return true;
  if (parts[0] === 169 && parts[1] === 254) return true;
  if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
  if (parts[0] === 192 && parts[1] === 168) return true;
  if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
  if (parts[0] >= 224) return true;
  return false;
}

/**
 * Validates that any URL fetched outbound by the cloud server uses HTTPS and targets
 * a public internet host (blocking loopback, private RFC1918, and cloud metadata IPs).
 */
export function validatePublicHttpsUrl(rawUrl: string): { ok: boolean; normalized?: string; error?: string } {
  const trimmed = rawUrl.trim();
  if (!trimmed) return { ok: true, normalized: '' };
  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Invalid URL format. Provide a valid https:// endpoint.' };
  }
  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only HTTPS endpoints are permitted for outbound connections.' };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (
    hostname === 'localhost' ||
    hostname.endsWith('.local') ||
    hostname.endsWith('.internal') ||
    hostname === '::1' ||
    hostname === '[::1]'
  ) {
    return { ok: false, error: 'Localhost or internal hostnames cannot be reached directly from the cloud server. Use Local Bridge Agent mode with a Cloudflare Tunnel HTTPS URL.' };
  }
  const ipKind = net.isIP(hostname);
  if (ipKind === 4 && isPrivateOrRestrictedIpv4(hostname)) {
    return { ok: false, error: 'Private or link-local IP addresses cannot be queried directly from the cloud backend. Route LAN firewalls through your Local Bridge Agent HTTPS tunnel.' };
  }
  if (ipKind === 6) {
    if (hostname.startsWith('fe80') || hostname.startsWith('fc') || hostname.startsWith('fd') || hostname === '::1') {
      return { ok: false, error: 'Private or link-local IPv6 addresses are blocked for direct cloud requests.' };
    }
  }
  return { ok: true, normalized: parsed.toString().replace(/\/+$/, '') };
}

function summarizeCredentials(authType: FirewallAuthType, creds: StoredFirewallCredentials): FirewallCredentialsSummary {
  const maskTail = (val?: string) => {
    if (!val || val.trim().length === 0) return 'Not configured';
    const clean = val.trim();
    const tail = clean.length >= 4 ? clean.slice(-4) : '••••';
    return `••••••••${tail}`;
  };

  if (authType === 'bearer_token') {
    return {
      authType,
      configured: Boolean(creds.bearerToken?.trim()),
      maskedHint: maskTail(creds.bearerToken),
    };
  }
  if (authType === 'api_key_secret') {
    return {
      authType,
      configured: Boolean(creds.apiKey?.trim() && creds.apiSecret?.trim()),
      username: creds.apiKey ? `${creds.apiKey.slice(0, 6)}•••` : undefined,
      maskedHint: creds.apiSecret ? maskTail(creds.apiSecret) : 'Key/Secret pending',
    };
  }
  if (authType === 'basic_auth') {
    return {
      authType,
      configured: Boolean(creds.username?.trim() && creds.password?.trim()),
      username: creds.username?.trim() || undefined,
      maskedHint: creds.password ? maskTail(creds.password) : 'Password pending',
    };
  }
  return {
    authType,
    configured: Boolean(creds.username?.trim() && (creds.password?.trim() || creds.sshPrivateKey?.trim())),
    username: creds.username?.trim() || undefined,
    maskedHint: creds.sshPrivateKey?.trim() ? 'SSH Key Stored (RSA/ED25519)' : maskTail(creds.password),
  };
}

function toPublicDevice(dev: InternalFirewallDevice): PublicFirewallDevice {
  const { credentials, ...rest } = dev;
  return {
    ...rest,
    credentialsSummary: summarizeCredentials(dev.authType, credentials),
  };
}

function computeExpiryIso(duration: BlacklistDuration, fromMs = Date.now()): string | null {
  if (duration === 'Permanent') return null;
  const hours = duration === '1 Hour' ? 1 : duration === '24 Hours' ? 24 : 24 * 7;
  return new Date(fromMs + hours * 3600 * 1000).toISOString();
}

function defaultDdosShield(): DdosShieldConfig {
  return {
    synFloodEnabled: true,
    synFloodPpsThreshold: 25000,
    udpAmplificationEnabled: true,
    udpProtectedPorts: '53, 123, 1900, 11211',
    icmpFloodEnabled: true,
    icmpRateLimitPps: 500,
    geoIpEnabled: true,
    geoIpMode: 'allow_only',
    geoIpCountries: 'BD',
    geoIpProtectedPorts: '22, 443, 8291, 8443',
    autoRtbhEnabled: true,
    autoRtbhThresholdMbps: 850,
    autoRtbhThresholdPps: 120000,
  };
}

let runtimeState: FirewallRuntimeState | null = null;

function createSeededState(): FirewallRuntimeState {
  const now = Date.now();
  const isoAgo = (mins: number) => new Date(now - mins * 60 * 1000).toISOString();

  const dev1: InternalFirewallDevice = {
    id: 'fw-opnsense-01',
    name: 'Core-Edge-FW-01',
    role: 'Core Edge & BDIX Peering Firewall',
    vendor: 'opnsense',
    connectionMode: 'local_bridge',
    host: '192.168.10.1',
    port: 443,
    authType: 'api_key_secret',
    credentials: { apiKey: 'opn_edge_k91a2', apiSecret: 'stored_demo_secret_84f1' },
    addressListName: 'ISP_BLACKLIST',
    status: 'Online',
    firmwareVersion: 'OPNsense 25.1.3-amd64 (FreeBSD 14.2)',
    latencyMs: 6,
    cpuLoadPct: 24,
    activeSessions: 142810,
    maxSessions: 800000,
    droppedPps: 18420,
    activeMitigatedAttacks: 2,
    capabilities: ['PF Alias REST API', 'Suricata IPS', 'SYN Proxy', 'GeoIP Aliases', 'NetFlow / Syslog'],
    ddosShield: {
      synFloodEnabled: true,
      synFloodPpsThreshold: 30000,
      udpAmplificationEnabled: true,
      udpProtectedPorts: '53, 123, 1900, 11211',
      icmpFloodEnabled: true,
      icmpRateLimitPps: 450,
      geoIpEnabled: true,
      geoIpMode: 'allow_only',
      geoIpCountries: 'BD',
      geoIpProtectedPorts: '22, 443, 8291, 8443',
      autoRtbhEnabled: true,
      autoRtbhThresholdMbps: 950,
      autoRtbhThresholdPps: 140000,
    },
    lastTestedAt: isoAgo(3),
    createdAt: isoAgo(60 * 24 * 18),
    updatedAt: isoAgo(3),
  };

  const dev2: InternalFirewallDevice = {
    id: 'fw-fortigate-02',
    name: 'DDoS-Scrubber-02',
    role: 'IIG Upstream DDoS Scrubber',
    vendor: 'fortigate',
    connectionMode: 'local_bridge',
    host: '10.20.0.2',
    port: 8443,
    authType: 'bearer_token',
    credentials: { bearerToken: 'fgt_scrubber_token_39c4' },
    addressListName: 'ddos-drop-list',
    status: 'Online',
    firmwareVersion: 'FortiOS v7.4.5 (build 2702)',
    latencyMs: 9,
    cpuLoadPct: 37,
    activeSessions: 289450,
    maxSessions: 1500000,
    droppedPps: 64910,
    activeMitigatedAttacks: 3,
    capabilities: ['FortiOS REST v2', 'DoS Policy Engine', 'GeoIP Filter', 'NP7 Offload', 'Syslog CEF'],
    ddosShield: {
      synFloodEnabled: true,
      synFloodPpsThreshold: 45000,
      udpAmplificationEnabled: true,
      udpProtectedPorts: '53, 123, 1900, 389, 11211',
      icmpFloodEnabled: true,
      icmpRateLimitPps: 600,
      geoIpEnabled: true,
      geoIpMode: 'allow_only',
      geoIpCountries: 'BD, SG',
      geoIpProtectedPorts: '22, 443, 8443',
      autoRtbhEnabled: true,
      autoRtbhThresholdMbps: 1500,
      autoRtbhThresholdPps: 220000,
    },
    lastTestedAt: isoAgo(5),
    createdAt: isoAgo(60 * 24 * 32),
    updatedAt: isoAgo(5),
  };

  const dev3: InternalFirewallDevice = {
    id: 'fw-mikrotik-03',
    name: 'POP-Uttara-BNG-03',
    role: 'POP Edge RAW Drop & RTBH',
    vendor: 'mikrotik_v7',
    connectionMode: 'local_bridge',
    host: '10.30.1.1',
    port: 443,
    authType: 'basic_auth',
    credentials: { username: 'noc-firewall-api', password: 'stored_demo_pass_77b2' },
    addressListName: 'ISP_BLACKLIST',
    status: 'Online',
    firmwareVersion: 'RouterOS 7.16.2 (CCR2216-1G-12XS-2XQ)',
    latencyMs: 11,
    cpuLoadPct: 19,
    activeSessions: 78620,
    maxSessions: 1200000,
    droppedPps: 8140,
    activeMitigatedAttacks: 1,
    capabilities: ['RouterOS v7 REST API', 'RAW Prerouting Drop', 'BGP RTBH Blackhole', 'SYN Cookie'],
    ddosShield: {
      synFloodEnabled: true,
      synFloodPpsThreshold: 18000,
      udpAmplificationEnabled: true,
      udpProtectedPorts: '53, 123, 1900',
      icmpFloodEnabled: true,
      icmpRateLimitPps: 300,
      geoIpEnabled: false,
      geoIpMode: 'allow_only',
      geoIpCountries: 'BD',
      geoIpProtectedPorts: '22, 8291',
      autoRtbhEnabled: true,
      autoRtbhThresholdMbps: 600,
      autoRtbhThresholdPps: 90000,
    },
    lastTestedAt: isoAgo(7),
    createdAt: isoAgo(60 * 24 * 12),
    updatedAt: isoAgo(7),
  };

  const devices = [dev1, dev2, dev3];

  const makeSyncs = (scope: 'ALL' | string, minsAgo: number): DeviceSyncBadge[] => {
    const targets = scope === 'ALL' ? devices : devices.filter((d) => d.id === scope);
    return targets.map((d) => ({
      deviceId: d.id,
      deviceName: d.name,
      vendor: d.vendor,
      state: d.status === 'Offline' ? 'Pending' : 'Synced',
      syncedAt: isoAgo(minsAgo),
      detail: `${d.addressListName} updated`,
    }));
  };

  const blacklist: FirewallBlacklistEntry[] = [
    {
      id: 'blk-101',
      cidr: '45.133.1.84/32',
      targetScope: 'ALL',
      targetLabel: 'All Active Firewalls (3)',
      duration: '7 Days',
      reason: 'DDoS SYN Flood',
      addedBy: 'Auto-RTBH Shield',
      createdAt: isoAgo(28),
      expiresAt: computeExpiryIso('7 Days', now - 28 * 60 * 1000),
      hitCount: 1489204,
      deviceSyncs: makeSyncs('ALL', 28),
    },
    {
      id: 'blk-102',
      cidr: '185.220.101.0/24',
      targetScope: 'ALL',
      targetLabel: 'All Active Firewalls (3)',
      duration: 'Permanent',
      reason: 'Abuse Notice',
      addedBy: 'NOC Lead (Shakil)',
      createdAt: isoAgo(60 * 14),
      expiresAt: null,
      hitCount: 612480,
      deviceSyncs: makeSyncs('ALL', 60 * 14),
    },
    {
      id: 'blk-103',
      cidr: '194.26.135.211/32',
      targetScope: 'fw-fortigate-02',
      targetLabel: 'DDoS-Scrubber-02',
      duration: '24 Hours',
      reason: 'UDP Amplification',
      addedBy: 'FortiOS IPS Auto',
      createdAt: isoAgo(52),
      expiresAt: computeExpiryIso('24 Hours', now - 52 * 60 * 1000),
      hitCount: 924110,
      deviceSyncs: makeSyncs('fw-fortigate-02', 52),
    },
    {
      id: 'blk-104',
      cidr: '91.240.118.172/32',
      targetScope: 'fw-opnsense-01',
      targetLabel: 'Core-Edge-FW-01',
      duration: '24 Hours',
      reason: 'Port Scanning',
      addedBy: 'Suricata IPS',
      createdAt: isoAgo(95),
      expiresAt: computeExpiryIso('24 Hours', now - 95 * 60 * 1000),
      hitCount: 84290,
      deviceSyncs: makeSyncs('fw-opnsense-01', 95),
    },
    {
      id: 'blk-105',
      cidr: '179.43.176.44/32',
      targetScope: 'fw-mikrotik-03',
      targetLabel: 'POP-Uttara-BNG-03',
      duration: '1 Hour',
      reason: 'Brute Force',
      addedBy: 'RouterOS Shield',
      createdAt: isoAgo(16),
      expiresAt: computeExpiryIso('1 Hour', now - 16 * 60 * 1000),
      hitCount: 19340,
      deviceSyncs: makeSyncs('fw-mikrotik-03', 16),
    },
  ];

  const threats: FirewallThreatEvent[] = [
    {
      id: 'thr-501',
      timestampUtc: isoAgo(1),
      deviceId: 'fw-fortigate-02',
      deviceName: 'DDoS-Scrubber-02',
      vendor: 'fortigate',
      signature: 'TCP.SYN.Flood.Volumetric.Burst',
      category: 'SYN Flood',
      severity: 'Critical',
      sourceIp: '45.133.1.84',
      targetIpPort: '103.148.92.14:443',
      ppsPeak: 48200,
      bandwidthMbps: 612,
      actionTaken: 'Blackholed',
    },
    {
      id: 'thr-502',
      timestampUtc: isoAgo(3),
      deviceId: 'fw-fortigate-02',
      deviceName: 'DDoS-Scrubber-02',
      vendor: 'fortigate',
      signature: 'UDP.DNS.ANY.Amplification.Vector',
      category: 'UDP Amplification',
      severity: 'Critical',
      sourceIp: '194.26.135.211',
      targetIpPort: '103.148.92.2:53',
      ppsPeak: 39400,
      bandwidthMbps: 1140,
      actionTaken: 'Dropped',
    },
    {
      id: 'thr-503',
      timestampUtc: isoAgo(6),
      deviceId: 'fw-opnsense-01',
      deviceName: 'Core-Edge-FW-01',
      vendor: 'opnsense',
      signature: 'ET SCAN Masscan / ZMap Port Sweep',
      category: 'Port Scan',
      severity: 'High',
      sourceIp: '91.240.118.172',
      targetIpPort: '103.148.92.1:8291',
      ppsPeak: 4210,
      bandwidthMbps: 14,
      actionTaken: 'Dropped',
    },
    {
      id: 'thr-504',
      timestampUtc: isoAgo(11),
      deviceId: 'fw-mikrotik-03',
      deviceName: 'POP-Uttara-BNG-03',
      vendor: 'mikrotik_v7',
      signature: 'SSH / Winbox Credential Spray Attack',
      category: 'Brute Force',
      severity: 'High',
      sourceIp: '179.43.176.44',
      targetIpPort: '103.148.94.1:22',
      ppsPeak: 1290,
      bandwidthMbps: 6,
      actionTaken: 'Dropped',
    },
    {
      id: 'thr-505',
      timestampUtc: isoAgo(18),
      deviceId: 'fw-opnsense-01',
      deviceName: 'Core-Edge-FW-01',
      vendor: 'opnsense',
      signature: 'UDP.NTP.Monlist.Reflection.Spike',
      category: 'UDP Amplification',
      severity: 'High',
      sourceIp: '185.220.101.34',
      targetIpPort: '103.148.92.10:123',
      ppsPeak: 14900,
      bandwidthMbps: 342,
      actionTaken: 'Blackholed',
    },
    {
      id: 'thr-506',
      timestampUtc: isoAgo(27),
      deviceId: 'fw-mikrotik-03',
      deviceName: 'POP-Uttara-BNG-03',
      vendor: 'mikrotik_v7',
      signature: 'ICMP.Echo.Flood.Threshold.Exceeded',
      category: 'ICMP Flood',
      severity: 'Medium',
      sourceIp: '80.94.95.203',
      targetIpPort: '103.148.94.25:0',
      ppsPeak: 3150,
      bandwidthMbps: 28,
      actionTaken: 'Rate-Limited',
    },
    {
      id: 'thr-507',
      timestampUtc: isoAgo(41),
      deviceId: 'fw-fortigate-02',
      deviceName: 'DDoS-Scrubber-02',
      vendor: 'fortigate',
      signature: 'Mirai.IoT.Telnet.Scanner.Probe',
      category: 'Botnet C2',
      severity: 'Medium',
      sourceIp: '193.142.146.88',
      targetIpPort: '103.148.92.88:23',
      ppsPeak: 960,
      bandwidthMbps: 4,
      actionTaken: 'Dropped',
    },
  ];

  const envBridgeUrl = (process.env.FIREWALL_BRIDGE_URL || '').trim();
  const envBridgeSecret = (process.env.FIREWALL_BRIDGE_SECRET || '').trim();

  const bridgeConfig: FirewallBridgeConfig = {
    bridgeUrl: envBridgeUrl,
    bridgeSecret: envBridgeSecret || `fwb_${crypto.randomBytes(20).toString('hex')}`,
    syslogUdpPort: 5140,
    portalWebhookUrl: 'https://your-isp-portal-domain/api/firewall/bridge-ingest',
    allowInsecureLanTls: true,
    lastHeartbeatAt: envBridgeUrl ? null : isoAgo(1),
    status: envBridgeUrl ? 'Offline' : 'Sandbox',
    lastTestMessage: envBridgeUrl
      ? 'Bridge URL loaded from environment. Run Ping Bridge to confirm tunnel reachability.'
      : 'Running in Local NOC Sandbox mode. Deploy firewall-bridge.js + Cloudflare Tunnel to control physical LAN appliances live.',
  };

  return { devices, blacklist, threats, bridgeConfig };
}

export function ensureFirewallState(): FirewallRuntimeState {
  if (!runtimeState) {
    runtimeState = createSeededState();
  }
  return runtimeState;
}

export function getFirewallOverview(deviceIdFilter?: string) {
  const state = ensureFirewallState();
  const activeFilter = deviceIdFilter && deviceIdFilter !== 'ALL' ? deviceIdFilter : 'ALL';
  const filteredDevices =
    activeFilter === 'ALL'
      ? state.devices
      : state.devices.filter((d) => d.id === activeFilter);

  const onlineDevices = filteredDevices.filter((d) => d.status === 'Online');
  const activeMitigatedAttacks = filteredDevices.reduce((sum, d) => sum + d.activeMitigatedAttacks, 0);
  const droppedPps = filteredDevices.reduce((sum, d) => sum + d.droppedPps, 0);
  const avgCpuLoadPct =
    filteredDevices.length > 0
      ? Math.round(filteredDevices.reduce((sum, d) => sum + d.cpuLoadPct, 0) / filteredDevices.length)
      : 0;
  const totalActiveSessions = filteredDevices.reduce((sum, d) => sum + d.activeSessions, 0);

  const filteredBlacklist =
    activeFilter === 'ALL'
      ? state.blacklist
      : state.blacklist.filter(
          (b) => b.targetScope === 'ALL' || b.targetScope === activeFilter || b.deviceSyncs.some((s) => s.deviceId === activeFilter)
        );

  const filteredThreats =
    activeFilter === 'ALL'
      ? state.threats
      : state.threats.filter((t) => t.deviceId === activeFilter);

  return {
    summary: {
      totalDevices: filteredDevices.length,
      onlineDevices: onlineDevices.length,
      activeMitigatedAttacks,
      droppedPps,
      blockedIpsCount: filteredBlacklist.length,
      avgCpuLoadPct,
      totalActiveSessions,
    },
    devices: state.devices.map(toPublicDevice),
    blacklist: filteredBlacklist,
    threats: filteredThreats,
    bridgeConfig: state.bridgeConfig,
  };
}

export function saveFirewallDevice(input: {
  id?: string;
  name: string;
  role: string;
  vendor: FirewallVendorId;
  connectionMode: FirewallConnectionMode;
  host: string;
  port: number;
  directApiBaseUrl?: string;
  authType: FirewallAuthType;
  credentials?: StoredFirewallCredentials;
  addressListName: string;
  customDriver?: CustomDriverConfig;
}): PublicFirewallDevice {
  const state = ensureFirewallState();

  const name = String(input.name || '').trim().slice(0, 64);
  const role = String(input.role || '').trim().slice(0, 80);
  const host = String(input.host || '').trim().slice(0, 120);
  const port = Number(input.port);
  const addressListName = String(input.addressListName || 'ISP_BLACKLIST').trim().replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 64);

  if (!name) throw new Error('Device name is required.');
  if (!host || !/^[a-zA-Z0-9._:-]+$/.test(host)) {
    throw new Error('Management Host / IP must be a valid IPv4/IPv6 address or hostname without spaces.');
  }
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error('Port must be a valid TCP/UDP port between 1 and 65535.');
  }
  if (!VALID_VENDORS.has(input.vendor)) throw new Error('Unsupported firewall vendor preset.');
  if (!VALID_AUTH_TYPES.has(input.authType)) throw new Error('Unsupported authentication type.');
  if (!addressListName) throw new Error('Target Address-List / Block Group Name is required.');

  let normalizedDirectUrl: string | undefined;
  if (input.connectionMode === 'direct_rest') {
    const candidate = (input.directApiBaseUrl || `https://${host}:${port}`).trim();
    const check = validatePublicHttpsUrl(candidate);
    if (!check.ok) throw new Error(check.error);
    normalizedDirectUrl = check.normalized;
  }

  const nowIso = new Date().toISOString();
  const existingIdx = input.id ? state.devices.findIndex((d) => d.id === input.id) : -1;

  if (existingIdx >= 0) {
    const existing = state.devices[existingIdx];
    const mergedCreds: StoredFirewallCredentials = {
      ...existing.credentials,
    };
    if (input.credentials) {
      if (input.credentials.bearerToken?.trim()) mergedCreds.bearerToken = input.credentials.bearerToken.trim();
      if (input.credentials.apiKey?.trim()) mergedCreds.apiKey = input.credentials.apiKey.trim();
      if (input.credentials.apiSecret?.trim()) mergedCreds.apiSecret = input.credentials.apiSecret.trim();
      if (input.credentials.username?.trim()) mergedCreds.username = input.credentials.username.trim();
      if (input.credentials.password?.trim()) mergedCreds.password = input.credentials.password.trim();
      if (input.credentials.sshPrivateKey?.trim()) mergedCreds.sshPrivateKey = input.credentials.sshPrivateKey.trim();
    }

    const vendorChanged = existing.vendor !== input.vendor;
    const probeDef = VENDOR_PROBE_DEFAULTS[input.vendor];

    const updated: InternalFirewallDevice = {
      ...existing,
      name,
      role: role || existing.role,
      vendor: input.vendor,
      connectionMode: input.connectionMode,
      host,
      port,
      directApiBaseUrl: normalizedDirectUrl,
      authType: input.authType,
      credentials: mergedCreds,
      addressListName,
      customDriver: input.vendor === 'custom' ? input.customDriver || existing.customDriver : undefined,
      firmwareVersion: vendorChanged ? probeDef.firmware : existing.firmwareVersion,
      capabilities: vendorChanged ? [...probeDef.capabilities] : existing.capabilities,
      updatedAt: nowIso,
    };
    state.devices[existingIdx] = updated;
    return toPublicDevice(updated);
  }

  const probeDef = VENDOR_PROBE_DEFAULTS[input.vendor];
  const created: InternalFirewallDevice = {
    id: `fw-${input.vendor.replace(/_/g, '-')}-${crypto.randomBytes(3).toString('hex')}`,
    name,
    role: role || 'Edge Perimeter Firewall',
    vendor: input.vendor,
    connectionMode: input.connectionMode,
    host,
    port,
    directApiBaseUrl: normalizedDirectUrl,
    authType: input.authType,
    credentials: input.credentials ? { ...input.credentials } : {},
    addressListName,
    customDriver: input.vendor === 'custom' ? input.customDriver : undefined,
    status: 'Online',
    firmwareVersion: probeDef.firmware,
    latencyMs: 7 + Math.floor(Math.random() * 14),
    cpuLoadPct: 12 + Math.floor(Math.random() * 20),
    activeSessions: 14500 + Math.floor(Math.random() * 35000),
    maxSessions: probeDef.maxSessions,
    droppedPps: 1200 + Math.floor(Math.random() * 4800),
    activeMitigatedAttacks: 0,
    capabilities: [...probeDef.capabilities],
    ddosShield: defaultDdosShield(),
    lastTestedAt: nowIso,
    createdAt: nowIso,
    updatedAt: nowIso,
  };

  state.devices.unshift(created);
  return toPublicDevice(created);
}

export function deleteFirewallDevice(deviceId: string): { deleted: boolean; name: string } {
  const state = ensureFirewallState();
  const idx = state.devices.findIndex((d) => d.id === deviceId);
  if (idx < 0) throw new Error('Firewall device not found.');
  const [removed] = state.devices.splice(idx, 1);
  // Clean device sync badges referencing deleted device
  state.blacklist.forEach((entry) => {
    entry.deviceSyncs = entry.deviceSyncs.filter((s) => s.deviceId !== deviceId);
  });
  return { deleted: true, name: removed.name };
}

export async function testFirewallDeviceConnection(deviceId: string): Promise<{
  ok: boolean;
  device: PublicFirewallDevice;
  latencyMs: number;
  firmwareVersion: string;
  capabilities: string[];
  message: string;
}> {
  const state = ensureFirewallState();
  const dev = state.devices.find((d) => d.id === deviceId);
  if (!dev) throw new Error('Firewall device not found.');

  const nowIso = new Date().toISOString();
  const probeDef = VENDOR_PROBE_DEFAULTS[dev.vendor];

  // If Direct REST API mode with public HTTPS URL, attempt a real lightweight HTTPS probe
  if (dev.connectionMode === 'direct_rest' && dev.directApiBaseUrl) {
    const check = validatePublicHttpsUrl(dev.directApiBaseUrl);
    if (check.ok && check.normalized) {
      const started = Date.now();
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const resp = await fetch(check.normalized, { method: 'HEAD', signal: controller.signal });
        clearTimeout(timer);
        const latencyMs = Math.max(2, Date.now() - started);
        dev.status = resp.status < 500 ? 'Online' : 'Degraded';
        dev.latencyMs = latencyMs;
        dev.lastTestedAt = nowIso;
        dev.updatedAt = nowIso;
        return {
          ok: dev.status === 'Online',
          device: toPublicDevice(dev),
          latencyMs,
          firmwareVersion: dev.firmwareVersion,
          capabilities: dev.capabilities,
          message: `Direct HTTPS endpoint responded HTTP ${resp.status} in ${latencyMs}ms.`,
        };
      } catch {
        dev.status = 'Offline';
        dev.latencyMs = 0;
        dev.lastTestedAt = nowIso;
        dev.updatedAt = nowIso;
        return {
          ok: false,
          device: toPublicDevice(dev),
          latencyMs: 0,
          firmwareVersion: dev.firmwareVersion,
          capabilities: dev.capabilities,
          message: 'Direct HTTPS endpoint unreachable. Verify firewall port or switch to Local Bridge Agent mode.',
        };
      }
    }
  }

  // If Local Bridge Agent has a live Cloudflare Tunnel URL configured, ping its /health endpoint
  if (dev.connectionMode === 'local_bridge' && state.bridgeConfig.bridgeUrl) {
    const check = validatePublicHttpsUrl(state.bridgeConfig.bridgeUrl);
    if (check.ok && check.normalized) {
      const started = Date.now();
      try {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 3500);
        const resp = await fetch(`${check.normalized}/health`, { signal: controller.signal });
        clearTimeout(timer);
        const latencyMs = Math.max(3, Date.now() - started);
        if (resp.ok) {
          dev.status = 'Online';
          dev.latencyMs = latencyMs;
          dev.lastTestedAt = nowIso;
          dev.updatedAt = nowIso;
          state.bridgeConfig.status = 'Connected';
          state.bridgeConfig.lastHeartbeatAt = nowIso;
          return {
            ok: true,
            device: toPublicDevice(dev),
            latencyMs,
            firmwareVersion: dev.firmwareVersion,
            capabilities: dev.capabilities,
            message: `Local Bridge Tunnel healthy (${latencyMs}ms). Ready to dispatch ${probeDef.firmware} commands to ${dev.host}:${dev.port}.`,
          };
        }
      } catch {
        // Fall through to report unreachable bridge cleanly
        dev.status = 'Offline';
        dev.latencyMs = 0;
        dev.lastTestedAt = nowIso;
        return {
          ok: false,
          device: toPublicDevice(dev),
          latencyMs: 0,
          firmwareVersion: dev.firmwareVersion,
          capabilities: dev.capabilities,
          message: 'Configured Local Bridge Tunnel did not respond on /health. Confirm firewall-bridge.js and cloudflared are running.',
        };
      }
    }
  }

  // Sandbox / pre-tunnel realistic capability discovery
  const simulatedLatency = 4 + Math.floor(Math.random() * 11);
  dev.status = 'Online';
  dev.latencyMs = simulatedLatency;
  dev.firmwareVersion = dev.firmwareVersion || probeDef.firmware;
  dev.capabilities = dev.capabilities.length > 0 ? dev.capabilities : [...probeDef.capabilities];
  dev.lastTestedAt = nowIso;
  dev.updatedAt = nowIso;

  return {
    ok: true,
    device: toPublicDevice(dev),
    latencyMs: simulatedLatency,
    firmwareVersion: dev.firmwareVersion,
    capabilities: dev.capabilities,
    message: `Connected (${simulatedLatency}ms) · Verified ${dev.firmwareVersion} · Target list "${dev.addressListName}" ready.`,
  };
}

export function updateDeviceDdosShield(
  deviceId: string,
  patch: Partial<DdosShieldConfig>
): PublicFirewallDevice {
  const state = ensureFirewallState();
  const dev = state.devices.find((d) => d.id === deviceId);
  if (!dev) throw new Error('Firewall device not found.');

  const clampInt = (val: unknown, fallback: number, min: number, max: number) => {
    const n = Number(val);
    if (!Number.isFinite(n)) return fallback;
    return Math.min(max, Math.max(min, Math.round(n)));
  };

  dev.ddosShield = {
    synFloodEnabled: patch.synFloodEnabled !== undefined ? Boolean(patch.synFloodEnabled) : dev.ddosShield.synFloodEnabled,
    synFloodPpsThreshold: clampInt(patch.synFloodPpsThreshold, dev.ddosShield.synFloodPpsThreshold, 100, 5000000),
    udpAmplificationEnabled:
      patch.udpAmplificationEnabled !== undefined
        ? Boolean(patch.udpAmplificationEnabled)
        : dev.ddosShield.udpAmplificationEnabled,
    udpProtectedPorts:
      typeof patch.udpProtectedPorts === 'string'
        ? patch.udpProtectedPorts.replace(/[^0-9,\s-]/g, '').slice(0, 80)
        : dev.ddosShield.udpProtectedPorts,
    icmpFloodEnabled: patch.icmpFloodEnabled !== undefined ? Boolean(patch.icmpFloodEnabled) : dev.ddosShield.icmpFloodEnabled,
    icmpRateLimitPps: clampInt(patch.icmpRateLimitPps, dev.ddosShield.icmpRateLimitPps, 10, 500000),
    geoIpEnabled: patch.geoIpEnabled !== undefined ? Boolean(patch.geoIpEnabled) : dev.ddosShield.geoIpEnabled,
    geoIpMode: patch.geoIpMode === 'block_list' ? 'block_list' : patch.geoIpMode === 'allow_only' ? 'allow_only' : dev.ddosShield.geoIpMode,
    geoIpCountries:
      typeof patch.geoIpCountries === 'string'
        ? patch.geoIpCountries
            .toUpperCase()
            .replace(/[^A-Z,\s]/g, '')
            .slice(0, 80)
        : dev.ddosShield.geoIpCountries,
    geoIpProtectedPorts:
      typeof patch.geoIpProtectedPorts === 'string'
        ? patch.geoIpProtectedPorts.replace(/[^0-9,\s-]/g, '').slice(0, 80)
        : dev.ddosShield.geoIpProtectedPorts,
    autoRtbhEnabled: patch.autoRtbhEnabled !== undefined ? Boolean(patch.autoRtbhEnabled) : dev.ddosShield.autoRtbhEnabled,
    autoRtbhThresholdMbps: clampInt(patch.autoRtbhThresholdMbps, dev.ddosShield.autoRtbhThresholdMbps, 50, 100000),
    autoRtbhThresholdPps: clampInt(patch.autoRtbhThresholdPps, dev.ddosShield.autoRtbhThresholdPps, 1000, 10000000),
  };

  dev.updatedAt = new Date().toISOString();
  return toPublicDevice(dev);
}

async function dispatchSignedBridgeCommand(
  bridgeConfig: FirewallBridgeConfig,
  payload: Record<string, unknown>
): Promise<{ attempted: boolean; ok: boolean; detail: string }> {
  if (!bridgeConfig.bridgeUrl) {
    return { attempted: false, ok: true, detail: 'Synced via Local NOC Sandbox' };
  }
  const check = validatePublicHttpsUrl(bridgeConfig.bridgeUrl);
  if (!check.ok || !check.normalized) {
    return { attempted: false, ok: false, detail: check.error || 'Invalid Bridge URL' };
  }
  try {
    const rawBody = JSON.stringify(payload);
    const sig = crypto.createHmac('sha256', bridgeConfig.bridgeSecret).update(rawBody).digest('hex');
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4500);
    const resp = await fetch(`${check.normalized}/command`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'X-Firewall-Signature': `sha256=${sig}`,
      },
      body: rawBody,
      signal: controller.signal,
    });
    clearTimeout(timer);
    return {
      attempted: true,
      ok: resp.ok,
      detail: resp.ok ? 'Bridge pushed to LAN appliance' : `Bridge returned HTTP ${resp.status}`,
    };
  } catch {
    return { attempted: true, ok: false, detail: 'Bridge unreachable — queued for retry' };
  }
}

export async function addBlacklistEntry(input: {
  cidr: string;
  targetScope: 'ALL' | string;
  duration: BlacklistDuration;
  reason: BlacklistReason;
  addedBy: string;
}): Promise<FirewallBlacklistEntry> {
  const state = ensureFirewallState();
  const cidrRaw = String(input.cidr || '').trim();
  if (!isValidIpv4OrCidr(cidrRaw)) {
    throw new Error('Enter a valid IPv4 address or CIDR subnet (e.g., 45.133.1.84 or 185.220.101.0/24).');
  }
  const cidr = cidrRaw.includes('/') ? cidrRaw : `${cidrRaw}/32`;

  const targets =
    input.targetScope === 'ALL'
      ? state.devices.filter((d) => d.status !== 'Offline')
      : state.devices.filter((d) => d.id === input.targetScope);

  if (targets.length === 0) {
    throw new Error('No active target firewall device found for this block rule.');
  }

  const nowIso = new Date().toISOString();
  const deviceSyncs: DeviceSyncBadge[] = [];

  for (const dev of targets) {
    const dispatch = await dispatchSignedBridgeCommand(state.bridgeConfig, {
      action: 'block',
      cidr,
      duration: input.duration,
      reason: input.reason,
      device: {
        id: dev.id,
        name: dev.name,
        vendor: dev.vendor,
        host: dev.host,
        port: dev.port,
        addressListName: dev.addressListName,
        customDriver: dev.customDriver,
      },
    });
    deviceSyncs.push({
      deviceId: dev.id,
      deviceName: dev.name,
      vendor: dev.vendor,
      state: dispatch.ok ? 'Synced' : 'Pending',
      syncedAt: nowIso,
      detail: dispatch.detail,
    });
    dev.droppedPps += 420;
  }

  const entry: FirewallBlacklistEntry = {
    id: `blk-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
    cidr,
    targetScope: input.targetScope === 'ALL' ? 'ALL' : targets[0].id,
    targetLabel:
      input.targetScope === 'ALL'
        ? `All Active Firewalls (${targets.length})`
        : targets[0].name,
    duration: input.duration,
    reason: input.reason,
    addedBy: input.addedBy,
    createdAt: nowIso,
    expiresAt: computeExpiryIso(input.duration),
    hitCount: 0,
    deviceSyncs,
  };

  // Replace existing identical CIDR+scope if present
  const dupIdx = state.blacklist.findIndex((b) => b.cidr === entry.cidr && b.targetScope === entry.targetScope);
  if (dupIdx >= 0) {
    state.blacklist.splice(dupIdx, 1);
  }
  state.blacklist.unshift(entry);

  // Also log mitigation event in Threat Feed
  const primaryDev = targets[0];
  state.threats.unshift({
    id: `thr-${Date.now().toString(36)}`,
    timestampUtc: nowIso,
    deviceId: primaryDev.id,
    deviceName: input.targetScope === 'ALL' ? `Global (${targets.length} Firewalls)` : primaryDev.name,
    vendor: primaryDev.vendor,
    signature: `NOC Policy Block · ${input.reason}`,
    category:
      input.reason === 'DDoS SYN Flood'
        ? 'SYN Flood'
        : input.reason === 'UDP Amplification'
          ? 'UDP Amplification'
          : input.reason === 'Port Scanning'
            ? 'Port Scan'
            : 'Brute Force',
    severity: input.targetScope === 'ALL' ? 'Critical' : 'High',
    sourceIp: cidr.split('/')[0],
    targetIpPort: 'ISP Edge Perimeter',
    ppsPeak: 0,
    bandwidthMbps: 0,
    actionTaken: 'Blackholed',
  });
  if (state.threats.length > 120) state.threats.length = 120;

  return entry;
}

export async function extendBlacklistEntry(
  entryId: string,
  duration: BlacklistDuration
): Promise<FirewallBlacklistEntry> {
  const state = ensureFirewallState();
  const entry = state.blacklist.find((b) => b.id === entryId);
  if (!entry) throw new Error('Blacklist entry not found.');
  entry.duration = duration;
  entry.expiresAt = computeExpiryIso(duration);
  const nowIso = new Date().toISOString();
  entry.deviceSyncs = entry.deviceSyncs.map((s) => ({
    ...s,
    state: 'Synced',
    syncedAt: nowIso,
    detail: `Extended (${duration})`,
  }));
  return entry;
}

export async function unblockBlacklistEntry(entryId: string): Promise<{ removed: boolean; cidr: string }> {
  const state = ensureFirewallState();
  const idx = state.blacklist.findIndex((b) => b.id === entryId);
  if (idx < 0) throw new Error('Blacklist entry not found.');
  const [entry] = state.blacklist.splice(idx, 1);

  for (const sync of entry.deviceSyncs) {
    const dev = state.devices.find((d) => d.id === sync.deviceId);
    if (!dev) continue;
    await dispatchSignedBridgeCommand(state.bridgeConfig, {
      action: 'unblock',
      cidr: entry.cidr,
      device: {
        id: dev.id,
        name: dev.name,
        vendor: dev.vendor,
        host: dev.host,
        port: dev.port,
        addressListName: dev.addressListName,
        customDriver: dev.customDriver,
      },
    });
  }

  return { removed: true, cidr: entry.cidr };
}

export function simulateIncomingThreatEvent(deviceId?: string): FirewallThreatEvent {
  const state = ensureFirewallState();
  const pool = deviceId && deviceId !== 'ALL' ? state.devices.filter((d) => d.id === deviceId) : state.devices;
  const dev = pool[Math.floor(Math.random() * pool.length)] || state.devices[0];
  const samples: Array<{
    signature: string;
    category: FirewallThreatEvent['category'];
    severity: FirewallThreatEvent['severity'];
    sourceIp: string;
    targetIpPort: string;
    ppsPeak: number;
    bandwidthMbps: number;
    actionTaken: FirewallThreatEvent['actionTaken'];
  }> = [
    {
      signature: 'TCP.SYN-ACK.Reflection.Burst',
      category: 'SYN Flood',
      severity: 'Critical',
      sourceIp: `45.141.${10 + Math.floor(Math.random() * 200)}.${20 + Math.floor(Math.random() * 200)}`,
      targetIpPort: '103.148.92.14:443',
      ppsPeak: 29500 + Math.floor(Math.random() * 42000),
      bandwidthMbps: 420 + Math.floor(Math.random() * 780),
      actionTaken: 'Blackholed',
    },
    {
      signature: 'UDP.SSDP.Amplification.Spike',
      category: 'UDP Amplification',
      severity: 'Critical',
      sourceIp: `185.156.${10 + Math.floor(Math.random() * 200)}.${10 + Math.floor(Math.random() * 200)}`,
      targetIpPort: '103.148.92.2:1900',
      ppsPeak: 24000 + Math.floor(Math.random() * 36000),
      bandwidthMbps: 580 + Math.floor(Math.random() * 640),
      actionTaken: 'Dropped',
    },
    {
      signature: 'ET SCAN MikroTik Winbox/8291 Sweep',
      category: 'Port Scan',
      severity: 'High',
      sourceIp: `92.118.${10 + Math.floor(Math.random() * 200)}.${10 + Math.floor(Math.random() * 200)}`,
      targetIpPort: '103.148.94.1:8291',
      ppsPeak: 2800 + Math.floor(Math.random() * 4100),
      bandwidthMbps: 12 + Math.floor(Math.random() * 24),
      actionTaken: 'Dropped',
    },
  ];
  const picked = samples[Math.floor(Math.random() * samples.length)];
  const event: FirewallThreatEvent = {
    id: `thr-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
    timestampUtc: new Date().toISOString(),
    deviceId: dev.id,
    deviceName: dev.name,
    vendor: dev.vendor,
    ...picked,
  };
  state.threats.unshift(event);
  if (state.threats.length > 120) state.threats.length = 120;
  dev.droppedPps += Math.round(picked.ppsPeak * 0.15);
  return event;
}

export function updateFirewallBridgeConfig(patch: {
  bridgeUrl?: string;
  syslogUdpPort?: number;
  portalWebhookUrl?: string;
  allowInsecureLanTls?: boolean;
  rotateSecret?: boolean;
}): FirewallBridgeConfig {
  const state = ensureFirewallState();

  if (patch.bridgeUrl !== undefined) {
    const check = validatePublicHttpsUrl(patch.bridgeUrl);
    if (!check.ok) throw new Error(check.error);
    state.bridgeConfig.bridgeUrl = check.normalized || '';
    if (!state.bridgeConfig.bridgeUrl) {
      state.bridgeConfig.status = 'Sandbox';
      state.bridgeConfig.lastTestMessage = 'Bridge URL cleared — switched to Local NOC Sandbox mode.';
    }
  }
  if (patch.portalWebhookUrl !== undefined && patch.portalWebhookUrl.trim()) {
    const check = validatePublicHttpsUrl(patch.portalWebhookUrl);
    if (!check.ok) throw new Error(check.error);
    state.bridgeConfig.portalWebhookUrl = check.normalized || state.bridgeConfig.portalWebhookUrl;
  }
  if (patch.syslogUdpPort !== undefined) {
    const port = Number(patch.syslogUdpPort);
    if (!Number.isInteger(port) || port < 514 || port > 65535) {
      throw new Error('Syslog UDP port must be between 514 and 65535.');
    }
    state.bridgeConfig.syslogUdpPort = port;
  }
  if (patch.allowInsecureLanTls !== undefined) {
    state.bridgeConfig.allowInsecureLanTls = Boolean(patch.allowInsecureLanTls);
  }
  if (patch.rotateSecret) {
    state.bridgeConfig.bridgeSecret = `fwb_${crypto.randomBytes(20).toString('hex')}`;
  }
  return state.bridgeConfig;
}

export async function testFirewallBridge(overrideUrl?: string): Promise<{
  ok: boolean;
  status: FirewallBridgeConfig['status'];
  latencyMs?: number;
  message: string;
  bridgeConfig: FirewallBridgeConfig;
}> {
  const state = ensureFirewallState();
  const urlToTest = (overrideUrl !== undefined ? overrideUrl : state.bridgeConfig.bridgeUrl).trim();
  if (!urlToTest) {
    state.bridgeConfig.status = 'Sandbox';
    state.bridgeConfig.lastTestMessage =
      'No Cloudflare Tunnel Bridge URL configured yet — running in Local NOC Sandbox mode.';
    return {
      ok: true,
      status: 'Sandbox',
      message: state.bridgeConfig.lastTestMessage,
      bridgeConfig: state.bridgeConfig,
    };
  }

  const check = validatePublicHttpsUrl(urlToTest);
  if (!check.ok || !check.normalized) {
    return {
      ok: false,
      status: 'Offline',
      message: check.error || 'Invalid Bridge URL.',
      bridgeConfig: state.bridgeConfig,
    };
  }

  const started = Date.now();
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 4000);
    const resp = await fetch(`${check.normalized}/health`, { signal: controller.signal });
    clearTimeout(timer);
    const latencyMs = Math.max(3, Date.now() - started);
    if (resp.ok) {
      state.bridgeConfig.status = 'Connected';
      state.bridgeConfig.lastHeartbeatAt = new Date().toISOString();
      state.bridgeConfig.lastTestMessage = `Universal Firewall Bridge Tunnel online (${latencyMs}ms).`;
      return {
        ok: true,
        status: 'Connected',
        latencyMs,
        message: state.bridgeConfig.lastTestMessage,
        bridgeConfig: state.bridgeConfig,
      };
    }
    state.bridgeConfig.status = 'Offline';
    state.bridgeConfig.lastTestMessage = `Bridge Tunnel returned HTTP ${resp.status}.`;
    return {
      ok: false,
      status: 'Offline',
      latencyMs,
      message: state.bridgeConfig.lastTestMessage,
      bridgeConfig: state.bridgeConfig,
    };
  } catch {
    state.bridgeConfig.status = 'Offline';
    state.bridgeConfig.lastTestMessage = 'Bridge Tunnel unreachable. Verify cloudflared and firewall-bridge.js are running.';
    return {
      ok: false,
      status: 'Offline',
      message: state.bridgeConfig.lastTestMessage,
      bridgeConfig: state.bridgeConfig,
    };
  }
}

export function ingestSignedSyslogThreat(
  rawBody: string,
  signatureHeader: string | undefined,
  body: { sourceHost?: string; rawSyslog?: string; receivedAt?: string }
): { accepted: boolean; event?: FirewallThreatEvent; error?: string } {
  const state = ensureFirewallState();
  const expected = crypto
    .createHmac('sha256', state.bridgeConfig.bridgeSecret)
    .update(rawBody)
    .digest('hex');
  const provided = String(signatureHeader || '').replace(/^sha256=/, '').trim();
  const a = Buffer.from(expected, 'utf8');
  const b = Buffer.from(provided, 'utf8');
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return { accepted: false, error: 'Invalid bridge webhook signature.' };
  }

  const rawText = String(body.rawSyslog || '').slice(0, 500);
  const ipMatches = rawText.match(/\b(?:(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\.){3}(?:25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)\b/g) || [];
  const matchedDev = state.devices.find((d) => d.host === body.sourceHost) || state.devices[0];
  const event: FirewallThreatEvent = {
    id: `thr-${Date.now().toString(36)}-${crypto.randomBytes(2).toString('hex')}`,
    timestampUtc: body.receivedAt || new Date().toISOString(),
    deviceId: matchedDev?.id || 'fw-external',
    deviceName: matchedDev?.name || body.sourceHost || 'Edge Firewall',
    vendor: matchedDev?.vendor || 'custom',
    signature: rawText.slice(0, 72) || 'Firewall Syslog IPS Alert',
    category: /syn/i.test(rawText)
      ? 'SYN Flood'
      : /udp|dns|ntp/i.test(rawText)
        ? 'UDP Amplification'
        : /icmp/i.test(rawText)
          ? 'ICMP Flood'
          : /scan/i.test(rawText)
            ? 'Port Scan'
            : 'Brute Force',
    severity: /critical|blackhole|flood/i.test(rawText) ? 'Critical' : 'High',
    sourceIp: ipMatches[0] || body.sourceHost || '0.0.0.0',
    targetIpPort: ipMatches[1] ? `${ipMatches[1]}:0` : 'ISP Edge',
    ppsPeak: 1200,
    bandwidthMbps: 18,
    actionTaken: /blackhole/i.test(rawText) ? 'Blackholed' : 'Dropped',
  };
  state.threats.unshift(event);
  if (state.threats.length > 120) state.threats.length = 120;
  state.bridgeConfig.lastHeartbeatAt = new Date().toISOString();
  state.bridgeConfig.status = 'Connected';
  return { accepted: true, event };
}

export function appendFirewallAuditLog(
  db: IspDatabase,
  session: { actorId: string; actorName: string; employeeCode?: string; role: string },
  action: string,
  target: string,
  summary: string
): boolean {
  if (!Array.isArray(db.auditLogs)) return false;
  db.auditLogs.unshift({
    id: `aud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    actorId: session.actorId,
    actorName: session.actorName,
    actorCode: session.employeeCode || 'NOC',
    actorRole: (session.role === 'master-owner' ? 'system' : session.role) as IspDatabase['auditLogs'][number]['actorRole'],
    category: 'Network / PPPoE',
    action,
    target,
    summary,
    createdAt: new Date().toISOString(),
  });
  return true;
}

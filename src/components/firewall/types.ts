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

export interface FirewallCredentialsInput {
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

export interface FirewallDevice {
  id: string;
  name: string;
  role: string;
  vendor: FirewallVendorId;
  connectionMode: FirewallConnectionMode;
  host: string;
  port: number;
  directApiBaseUrl?: string;
  authType: FirewallAuthType;
  credentialsSummary: FirewallCredentialsSummary;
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

export interface FirewallTelemetrySummary {
  totalDevices: number;
  onlineDevices: number;
  activeMitigatedAttacks: number;
  droppedPps: number;
  blockedIpsCount: number;
  avgCpuLoadPct: number;
  totalActiveSessions: number;
}

export interface FirewallOverviewPayload {
  summary: FirewallTelemetrySummary;
  devices: FirewallDevice[];
  blacklist: FirewallBlacklistEntry[];
  threats: FirewallThreatEvent[];
  bridgeConfig: FirewallBridgeConfig;
}

export interface SaveFirewallDevicePayload {
  id?: string;
  name: string;
  role: string;
  vendor: FirewallVendorId;
  connectionMode: FirewallConnectionMode;
  host: string;
  port: number;
  directApiBaseUrl?: string;
  authType: FirewallAuthType;
  credentials?: FirewallCredentialsInput;
  addressListName: string;
  customDriver?: CustomDriverConfig;
}

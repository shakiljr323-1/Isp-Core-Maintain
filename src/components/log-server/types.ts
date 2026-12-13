export interface NatLogEntry {
  id: string;
  timestampUtc: string;
  protocol: 'TCP' | 'UDP' | 'ICMP';
  privateIp: string;
  privatePort: number;
  publicIp: string;
  publicPort: number;
  destinationIp: string;
  destinationPort: number;
  natAction: 'src-nat' | 'masquerade';
  routerName: string;
  routerIp: string;
  matchedPppoeUsername?: string;
  matchedSubscriberName?: string;
  rawSyslog: string;
}

export interface NatLogCollectorConfig {
  collectorUrl: string;
  apiKey: string;
  retentionDays: 180 | 365;
  udpPort: number;
  localCollectorIp: string;
  clientSubnet: string;
  publicNatIp: string;
  routerOsVersion: 'v7' | 'v6';
  mode: 'demo-sandbox' | 'live-bridge';
  lastHeartbeatAt: string;
  lastTestStatus: 'Online' | 'Offline' | 'Sandbox';
  lastTestMessage: string;
}

export interface NatLogStorageHealth {
  collectorStatus: 'Online' | 'Offline' | 'Sandbox';
  collectorMode: 'demo-sandbox' | 'live-bridge';
  logsIndexedToday: number;
  totalLogsStored: number;
  retentionDays: 180 | 365;
  estimatedDiskUsageGb: number;
  allocatedDiskGb: number;
  compressionRatio: string;
  activeRoutersStreaming: number;
  lastPacketAt: string;
}

export interface NatDemoPreset {
  id: string;
  label: string;
  agency: string;
  caseRef: string;
  incidentTimestampUtc: string;
  publicIp: string;
  sourcePort: number;
  destinationIp: string;
  pppoeHint: string;
}

export interface NatTraceCorrelationResult {
  matched: boolean;
  searchedWindow: {
    incidentTimestampUtc: string;
    windowStartUtc: string;
    windowEndUtc: string;
    toleranceMinutes: number;
    timezoneUsed: 'Asia/Dhaka' | 'UTC';
  };
  query: {
    publicIp: string;
    sourcePort: number;
    destinationIp?: string;
    caseReference?: string;
    requestingAgency?: string;
  };
  dataSource: 'Live Collector Bridge' | 'Indexed Local NAT Archive (Sandbox Ready)';
  step1NatHit: (NatLogEntry & { timeDeltaSeconds: number }) | null;
  step2RadacctSession: {
    acctSessionId: string;
    pppoeUsername: string;
    framedIpAddress: string;
    callingStationId: string;
    nasIpAddress: string;
    vlanId: number;
    interfaceName: string;
    startTime: string;
    stopTime?: string;
    sessionStatus: 'Active Session' | 'Closed Historical Session';
    inputOctetsMb: number;
    outputOctetsMb: number;
    terminateCause: string;
  } | null;
  step3CustomerProfile: {
    id: string;
    userId: string;
    fullName: string;
    phone: string;
    address: string;
    nidNumber: string;
    packageName: string;
    speedMbps: number;
    status: string;
    pppoeUsername: string;
    popName: string;
    oltName: string;
    ponPort: string;
    onuMac: string;
    createdAt: string;
  } | null;
  candidateLogs: NatLogEntry[];
  reportRefNo: string;
  generatedAtUtc: string;
}

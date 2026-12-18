export type IigInfraCategoryId =
  | 'optical-nttn'
  | 'core-routing'
  | 'security-compliance'
  | 'cdn-peering';

export type IigInfraNodeStatus =
  | 'Operational'
  | 'Redundant N+1'
  | 'Standby'
  | 'Maintenance';

export interface IigInfraDeviceNode {
  id: string;
  category: IigInfraCategoryId;
  name: string;
  vendorModel: string;
  capacity: string;
  role: string;
  status: IigInfraNodeStatus;
  location?: string;
}

export interface IigInfraCategoryMeta {
  id: IigInfraCategoryId;
  label: string;
  shortLabel: string;
  description: string;
}

export const IIG_INFRA_STORAGE_KEY = 'fibercore_iig_infra_stack_v1';
export const IIG_INFRA_UPDATED_EVENT = 'fibercore-iig-infra-updated';

export const IIG_INFRA_CATEGORIES: readonly IigInfraCategoryMeta[] = [
  {
    id: 'optical-nttn',
    label: 'Optical Receiving & Transport (NTTN)',
    shortLabel: 'Optical & NTTN',
    description:
      'Long-haul DWDM/OTN lambda transport, ROADM amplification, and submarine CLS / terrestrial ITC optical handovers.',
  },
  {
    id: 'core-routing',
    label: 'Core Routing & Distribution',
    shortLabel: 'Core Routing',
    description:
      'Full-table dual-stack BGP border routers and non-blocking 100G/400G spine aggregation fabrics.',
  },
  {
    id: 'security-compliance',
    label: 'Gateway Security & Compliance',
    shortLabel: 'Security & Compliance',
    description:
      'Inline volumetric DDoS scrubbing, strict RPKI/BGP FlowSpec enforcement, and BTRC-compliant CGNAT/DPI appliances.',
  },
  {
    id: 'cdn-peering',
    label: 'CDN Caching & Peering Nodes',
    shortLabel: 'CDN & Peering',
    description:
      'On-net Tier-1 OTT cache clusters and high-density BDIX / international IXP peering switching fabric.',
  },
] as const;

export const DEFAULT_IIG_INFRA_DEVICES: readonly IigInfraDeviceNode[] = [
  // 1. Optical Receiving & Transport (NTTN)
  {
    id: 'nttn-dwdm-otn',
    category: 'optical-nttn',
    name: 'DWDM / OTN Systems',
    vendorModel: 'Huawei OSN 9800, Ciena 6500',
    capacity: '100G / 400G Lambdas',
    role: 'Coherent optical multiplexing & cross-country OTN transport across primary IIG-NTTN fiber rings.',
    status: 'Operational',
    location: 'Dhaka Core · Kuakata & Chattogram CLS',
  },
  {
    id: 'nttn-roadm-edfa',
    category: 'optical-nttn',
    name: 'ROADM & EDFA Optical Amplifiers',
    vendorModel: 'Ciena Waveserver / Huawei OAU',
    capacity: '96-Channel C-Band DWDM',
    role: 'Long-haul optical amplification and sub-50ms ASON colorless wavelength restoration across 64-district fiber.',
    status: 'Redundant N+1',
    location: 'National Long-Haul Fiber Backbone',
  },
  {
    id: 'nttn-odf-handover',
    category: 'optical-nttn',
    name: 'ODF & Submarine/ITC Handover Links',
    vendorModel: 'CommScope / Corning High-Density ODF',
    capacity: '1,728+ Core Cross-Connects',
    role: 'Physical optical patch termination for SMW-4, SMW-5 submarine cables and Benapole/Akhaura ITC border links.',
    status: 'Operational',
    location: 'Dhaka MMR · Benapole · Akhaura',
  },

  // 2. Core Routing & Distribution
  {
    id: 'core-bgp-routers',
    category: 'core-routing',
    name: 'Border BGP Core Routers',
    vendorModel: 'Juniper MX960, Cisco ASR 9000, Huawei NE8000',
    capacity: 'Up to 14.4 Tbps per Chassis',
    role: 'Full global IPv4/IPv6 DFZ BGP routing, Tier-1 upstream transit termination, and multi-homed policy enforcement.',
    status: 'Operational',
    location: 'Dhaka · Singapore SG1 · Marseille MRS2',
  },
  {
    id: 'core-agg-spine',
    category: 'core-routing',
    name: '100G/400G Aggregation Spine Switches',
    vendorModel: 'Arista 7280R3 Deep-Buffer Spine',
    capacity: '100GbE / 400GbE Non-Blocking',
    role: 'High-density carrier aggregation distributing clean wholesale transit to downstream ISPs and enterprise PoPs.',
    status: 'Redundant N+1',
    location: 'Dhaka Core & Regional Metro Rings',
  },

  // 3. Gateway Security & Compliance
  {
    id: 'sec-antiddos-scrub',
    category: 'security-compliance',
    name: 'Anti-DDoS Scrubbing Center',
    vendorModel: 'NETSCOUT Arbor TMS / Radware DefensePro',
    capacity: '1.2 Tbps Mitigation Throughput',
    role: 'Real-time volumetric flood detection, SYN/UDP scrubbing, and automated clean-pipe diversion without latency spikes.',
    status: 'Operational',
    location: 'Inline & On-Demand Scrubbing Cluster',
  },
  {
    id: 'sec-rpki-flowspec',
    category: 'security-compliance',
    name: 'RPKI Route Validation & BGP FlowSpec Engine',
    vendorModel: 'Routinator RPKI Validator · BGP FlowSpec',
    capacity: '1.1M+ Prefixes Line-Rate',
    role: 'Cryptographic ROA prefix origin verification dropping invalid hijacks plus dynamic FlowSpec ACL dissemination.',
    status: 'Operational',
    location: 'All IIG Border Route Reflectors',
  },
  {
    id: 'sec-cgnat-dpi',
    category: 'security-compliance',
    name: 'Carrier-Grade NAT (CGNAT) & DPI Compliance',
    vendorModel: 'A10 Thunder CGN / Sandvine Carrier DPI',
    capacity: '400 Gbps Stateful NAT & Telemetry',
    role: 'Carrier-scale IPv4 address translation, deterministic NAT logging, and regulatory BTRC compliance telemetry.',
    status: 'Redundant N+1',
    location: 'Core IIG Compliance Enclave',
  },

  // 4. CDN Caching & Peering Nodes
  {
    id: 'cdn-local-clusters',
    category: 'cdn-peering',
    name: 'Local Cache Clusters',
    vendorModel: 'Google GGC, Meta FNA, Akamai Edge Nodes',
    capacity: '920+ Gbps On-Net Cache Egress',
    role: 'Sub-2ms domestic delivery for 4K streaming, cloud objects, and social media traffic—reducing international upstream load.',
    status: 'Operational',
    location: 'Dhaka & Chattogram Cache PoDs',
  },
  {
    id: 'cdn-bdix-peering',
    category: 'cdn-peering',
    name: 'BDIX & Tier-1 Peering Switches',
    vendorModel: 'Arista 7280SR / Juniper QFX10002',
    capacity: '2x 100G Lag · 400G Fabric Ready',
    role: 'Direct private network interconnects (PNI) with BDIX, Equinix SGIX, DE-CIX, Cloudflare, and Tier-1 peers.',
    status: 'Operational',
    location: 'Dhaka BDIX · Singapore SGIX',
  },
];

export function loadIigInfraDevices(): IigInfraDeviceNode[] {
  if (typeof window === 'undefined') {
    return DEFAULT_IIG_INFRA_DEVICES.map((item) => ({ ...item }));
  }
  try {
    const raw = window.localStorage.getItem(IIG_INFRA_STORAGE_KEY);
    if (!raw) {
      return DEFAULT_IIG_INFRA_DEVICES.map((item) => ({ ...item }));
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return DEFAULT_IIG_INFRA_DEVICES.map((item) => ({ ...item }));
    }
    const validCategories = new Set<IigInfraCategoryId>([
      'optical-nttn',
      'core-routing',
      'security-compliance',
      'cdn-peering',
    ]);
    const validStatuses = new Set<IigInfraNodeStatus>([
      'Operational',
      'Redundant N+1',
      'Standby',
      'Maintenance',
    ]);
    const sanitized = parsed
      .filter((row): row is IigInfraDeviceNode => {
        if (!row || typeof row !== 'object') return false;
        const candidate = row as Partial<IigInfraDeviceNode>;
        return (
          typeof candidate.id === 'string' &&
          typeof candidate.name === 'string' &&
          typeof candidate.vendorModel === 'string' &&
          typeof candidate.capacity === 'string' &&
          typeof candidate.role === 'string' &&
          Boolean(candidate.category && validCategories.has(candidate.category))
        );
      })
      .map((row) => ({
        ...row,
        status: validStatuses.has(row.status) ? row.status : 'Operational',
      }));
    return sanitized.length > 0
      ? sanitized
      : DEFAULT_IIG_INFRA_DEVICES.map((item) => ({ ...item }));
  } catch {
    return DEFAULT_IIG_INFRA_DEVICES.map((item) => ({ ...item }));
  }
}

export function saveIigInfraDevices(devices: IigInfraDeviceNode[]): IigInfraDeviceNode[] {
  const next = devices.map((item) => ({ ...item }));
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(IIG_INFRA_STORAGE_KEY, JSON.stringify(next));
      window.dispatchEvent(new CustomEvent(IIG_INFRA_UPDATED_EVENT));
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function resetIigInfraDevices(): IigInfraDeviceNode[] {
  const defaults = DEFAULT_IIG_INFRA_DEVICES.map((item) => ({ ...item }));
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(IIG_INFRA_STORAGE_KEY);
      window.dispatchEvent(new CustomEvent(IIG_INFRA_UPDATED_EVENT));
    } catch {
      // Ignore storage errors
    }
  }
  return defaults;
}

export interface IigBandwidthFlowNode {
  id: string;
  step: string;
  title: string;
  shortSubtitle: string;
  hardwareHint: string;
  throughput: string;
  redundancy: string;
  securityRole: string;
  telemetryNote: string;
  accent: 'cyan' | 'amber' | 'emerald';
}

export const IIG_BANDWIDTH_FLOW_NODES: readonly IigBandwidthFlowNode[] = [
  {
    id: 'flow-submarine-itc',
    step: '01',
    title: 'Submarine/ITC Fiber',
    shortSubtitle: 'SMW-4, SMW-5 & Terrestrial ITC',
    hardwareHint: 'Kuakata & Chattogram CLS · Benapole & Akhaura ITC',
    throughput: '2.4 Tbps Multi-Route Egress',
    redundancy: 'N+1 Diverse Wet (Subsea) + Dry (ITC) Paths',
    securityRole:
      'Physical path diversity shielding international traffic against subsea cable cuts and cross-border fiber outages.',
    telemetryNote: 'Sub-50ms automatic optical/BGP path re-convergence across Singapore, Marseille & Kolkata.',
    accent: 'cyan',
  },
  {
    id: 'flow-dwdm-otn',
    step: '02',
    title: 'DWDM / OTN Receiver',
    shortSubtitle: 'Coherent Lambda Transport',
    hardwareHint: 'Huawei OSN 9800 · Ciena 6500 · ROADM / EDFA',
    throughput: '100G / 400G Lambdas (9.6 Tbps Fabric)',
    redundancy: 'N+1 Chassis & ASON Optical Ring Protection',
    securityRole:
      'Layer-1 optical wavelength isolation, OTN FEC framing integrity, and tamper-monitored cross-connect handovers.',
    telemetryNote: 'Automated OSNR monitoring and optical amplifier gain balancing across national NTTN rings.',
    accent: 'cyan',
  },
  {
    id: 'flow-border-bgp',
    step: '03',
    title: 'Border BGP Router',
    shortSubtitle: 'Full-Table DFZ Peering Edge',
    hardwareHint: 'Juniper MX960 · Cisco ASR 9000 · Huawei NE8000',
    throughput: 'Up to 14.4 Tbps per Router Chassis',
    redundancy: 'Dual-Plane N+1 Route Reflectors & ECMP',
    securityRole:
      'Strict RPKI ROA origin validation (dropping invalid prefixes), BGP FlowSpec enforcement, and uRPF edge filtering.',
    telemetryNote: 'Full IPv4/IPv6 global tables with Tier-1 Arelion, NTT, TATA & Hurricane Electric sessions.',
    accent: 'amber',
  },
  {
    id: 'flow-antiddos-dpi',
    step: '04',
    title: 'Anti-DDoS Scrubbing & DPI',
    shortSubtitle: 'Inline Volumetric Mitigation',
    hardwareHint: 'Arbor TMS · Radware DefensePro · CGNAT & DPI',
    throughput: '1.2 Tbps Volumetric Scrubbing Engine',
    redundancy: 'N+1 Active/Standby Hardware Optical Bypass',
    securityRole:
      'Real-time L3–L7 flood scrubbing, automated RTBH blackholing, deterministic CGNAT logging & BTRC DPI compliance.',
    telemetryNote: 'Zero-latency clean traffic pass-through with instant out-of-band scrubbing diversion under attack.',
    accent: 'emerald',
  },
  {
    id: 'flow-cdn-core-switch',
    step: '05',
    title: 'CDN Cache & 100G Core Switch',
    shortSubtitle: 'Aggregation & OTT Offload',
    hardwareHint: 'Arista 7280R Spine · Google GGC · Meta FNA · Akamai',
    throughput: '100G/400G Non-Blocking · 920G+ Cache',
    redundancy: 'N+1 Dual-Spine MLAG / EVPN Switching Fabric',
    securityRole:
      'Localizes domestic OTT & BDIX traffic inside clean-pipe VLANs with strict prefix-limit & storm-control policing.',
    telemetryNote: 'Delivers sub-2ms domestic cache hits while forwarding verified transit downstream.',
    accent: 'amber',
  },
  {
    id: 'flow-downstream-isp',
    step: '06',
    title: 'Downstream ISPs / BNG / OLT',
    shortSubtitle: 'Clean Wholesale Handover',
    hardwareHint: '1G–100G Carrier NNI · Metro & District Rings',
    throughput: '1 Gbps – 100 Gbps Committed CIR + Burst',
    redundancy: 'N+1 Dual-Homed LACP & Protected Metro Fiber',
    securityRole:
      'Clean-pipe BGP/static transit delivery isolated per customer ASN/VRF with edge ACLs & SLA telemetry.',
    telemetryNote: 'Consistent 99.99% SLA availability from international gateway straight to regional ISP edges.',
    accent: 'emerald',
  },
];

export type IigEngineerDeviceCategory =
  | 'Optical Receiving/DWDM'
  | 'Core BGP Router'
  | '100G/400G Spine Switch'
  | 'Anti-DDoS Scrubbing'
  | 'DPI/Compliance'
  | 'CGNAT'
  | 'CDN Cache'
  | 'IXP Peering';

export type IigEngineerFilterGroup =
  | 'All'
  | 'Optical / DWDM'
  | 'Core BGP & Spine'
  | 'Security (DDoS / DPI / CGNAT)'
  | 'CDN Cache & Peering';

export type IigEngineerRedundancyMode =
  | 'Active-Active'
  | 'Active-Standby N+1'
  | 'Standalone';

export type IigEngineerDeviceStatus =
  | 'Operational'
  | 'Maintenance'
  | 'Standby'
  | 'Offline';

export type IigPortLinkType =
  | 'Upstream Transit'
  | 'Downstream ISP/Client'
  | 'IXP Peering'
  | 'CDN Cache'
  | 'Internal Backbone / Trunk';

export type IigPortSpeedOptic =
  | '1G SFP'
  | '10G SFP+'
  | '40G QSFP+'
  | '100G QSFP28'
  | '400G QSFP-DD';

export type IigPortStatus = 'Up / Active' | 'Down' | 'Reserved' | 'Maintenance';

export interface IigEngineerPortMapping {
  id: string;
  portName: string;
  linkType: IigPortLinkType;
  connectedEntity: string;
  peerAsn?: string;
  vlanAndSubnet: string;
  speedOptic: IigPortSpeedOptic;
  committedCapacity: string;
  opticalPowerNote?: string;
  status: IigPortStatus;
  updatedBy?: string;
  updatedAt?: string;
}

export interface IigEngineerDeviceRecord {
  id: string;
  portalId: string;
  category: IigEngineerDeviceCategory;
  hostname: string;
  vendorModel: string;
  popLocation: string;
  capacity: string;
  managementIp?: string;
  redundancyMode: IigEngineerRedundancyMode;
  status: IigEngineerDeviceStatus;
  engineerNotes: string;
  addedUpdatedBy: string;
  updatedAt: string;
  totalPorts?: number;
  ports: IigEngineerPortMapping[];
}

export const IIG_ENGINEER_DEVICE_CATEGORIES: readonly IigEngineerDeviceCategory[] = [
  'Optical Receiving/DWDM',
  'Core BGP Router',
  '100G/400G Spine Switch',
  'Anti-DDoS Scrubbing',
  'DPI/Compliance',
  'CGNAT',
  'CDN Cache',
  'IXP Peering',
] as const;

export const IIG_ENGINEER_FILTER_TABS: readonly IigEngineerFilterGroup[] = [
  'All',
  'Optical / DWDM',
  'Core BGP & Spine',
  'Security (DDoS / DPI / CGNAT)',
  'CDN Cache & Peering',
] as const;

export const IIG_ENGINEER_REDUNDANCY_MODES: readonly IigEngineerRedundancyMode[] = [
  'Active-Active',
  'Active-Standby N+1',
  'Standalone',
] as const;

export const IIG_ENGINEER_STATUSES: readonly IigEngineerDeviceStatus[] = [
  'Operational',
  'Maintenance',
  'Standby',
  'Offline',
] as const;

export const IIG_PORT_LINK_TYPES: readonly IigPortLinkType[] = [
  'Upstream Transit',
  'Downstream ISP/Client',
  'IXP Peering',
  'CDN Cache',
  'Internal Backbone / Trunk',
] as const;

export const IIG_PORT_SPEED_OPTICS: readonly IigPortSpeedOptic[] = [
  '1G SFP',
  '10G SFP+',
  '40G QSFP+',
  '100G QSFP28',
  '400G QSFP-DD',
] as const;

export const IIG_PORT_STATUSES: readonly IigPortStatus[] = [
  'Up / Active',
  'Down',
  'Reserved',
  'Maintenance',
] as const;

export function getDefaultTotalPortsForCategory(category: IigEngineerDeviceCategory): number {
  switch (category) {
    case 'Optical Receiving/DWDM':
      return 32;
    case 'Core BGP Router':
    case '100G/400G Spine Switch':
      return 16;
    case 'CDN Cache':
    case 'IXP Peering':
      return 12;
    case 'Anti-DDoS Scrubbing':
    case 'DPI/Compliance':
    case 'CGNAT':
      return 8;
  }
}

export function getEngineerDeviceFilterGroup(
  category: IigEngineerDeviceCategory
): Exclude<IigEngineerFilterGroup, 'All'> {
  switch (category) {
    case 'Optical Receiving/DWDM':
      return 'Optical / DWDM';
    case 'Core BGP Router':
    case '100G/400G Spine Switch':
      return 'Core BGP & Spine';
    case 'Anti-DDoS Scrubbing':
    case 'DPI/Compliance':
    case 'CGNAT':
      return 'Security (DDoS / DPI / CGNAT)';
    case 'CDN Cache':
    case 'IXP Peering':
      return 'CDN Cache & Peering';
  }
}

export const IIG_ENGINEER_DEVICES_STORAGE_PREFIX = 'fibercore_iig_engineer_devices_v1';
export const IIG_ENGINEER_DEVICES_UPDATED_EVENT = 'fibercore-iig-engineer-devices-updated';

export function normalizePortalScopeId(portalId?: string | null): string {
  const cleaned = (portalId || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '-');
  return cleaned || 'primary-iig-portal';
}

export function getEngineerDevicesStorageKey(portalId?: string | null): string {
  return `${IIG_ENGINEER_DEVICES_STORAGE_PREFIX}::${normalizePortalScopeId(portalId)}`;
}

export const DEFAULT_IIG_ENGINEER_DEVICES: readonly IigEngineerDeviceRecord[] = [
  {
    id: 'eng-dwdm-kua-01',
    portalId: 'primary-iig-portal',
    category: 'Optical Receiving/DWDM',
    hostname: 'KUA-OPT-OSN9800-01',
    vendorModel: 'Huawei OSN 9800 U32',
    popLocation: 'Kuakata Submarine Landing Station',
    capacity: '100G x 8 Lambdas (800G)',
    managementIp: '10.250.10.11',
    redundancyMode: 'Active-Standby N+1',
    status: 'Operational',
    engineerNotes:
      'Line Slot 03-04: SMW-5 Express 100G coherent trunks to Dhaka Mohakhali ODF bay B2. ASON optical restoration active.',
    addedUpdatedBy: 'Principal Optical Engineer (noc-optical@fibercore-iig.net)',
    updatedAt: '2026-12-10T09:00:00.000Z',
    totalPorts: 32,
    ports: [
      {
        id: 'port-kua-01',
        portName: 'OCH-1/3/1 (Lambda-193.10THz)',
        linkType: 'Upstream Transit',
        connectedEntity: 'BSCCL SMW-5 Singapore SG1 Trunk',
        peerAsn: 'AS58715',
        vlanAndSubnet: 'OTN ODU4 | PtP Coherent',
        speedOptic: '100G QSFP28',
        committedCapacity: '100 Gbps',
        opticalPowerNote: 'Rx -5.8 dBm / Tx +1.2 dBm',
        status: 'Up / Active',
        updatedBy: 'Principal Optical Engineer',
        updatedAt: '2026-12-10T09:00:00.000Z',
      },
      {
        id: 'port-kua-02',
        portName: 'OCH-1/4/1 (Lambda-193.20THz)',
        linkType: 'Internal Backbone / Trunk',
        connectedEntity: 'Dhaka Mohakhali ODF Bay B2',
        vlanAndSubnet: 'OTN ODU4 | Long-Haul ASON',
        speedOptic: '100G QSFP28',
        committedCapacity: '100 Gbps',
        opticalPowerNote: 'Rx -6.4 dBm / Tx +1.5 dBm',
        status: 'Up / Active',
        updatedBy: 'Principal Optical Engineer',
        updatedAt: '2026-12-10T09:00:00.000Z',
      },
    ],
  },
  {
    id: 'eng-bgp-dhk-01',
    portalId: 'primary-iig-portal',
    category: 'Core BGP Router',
    hostname: 'DHK-CORE-BGP-01',
    vendorModel: 'Juniper MX960',
    popLocation: 'Dhaka Mohakhali Core PoP',
    capacity: '400G (4x 100GbE QSFP28)',
    managementIp: '10.250.0.1',
    redundancyMode: 'Active-Active',
    status: 'Operational',
    engineerNotes:
      'et-0/0/0: Singapore SG1 Primary; et-0/0/1: Benapole ITC Backup; et-1/0/0: Arista Spine Trunk. Full IPv4/IPv6 DFZ + RPKI ROA strict.',
    addedUpdatedBy: 'Lead BGP Architect (noc-core@fibercore-iig.net)',
    updatedAt: '2026-12-12T14:20:00.000Z',
    totalPorts: 16,
    ports: [
      {
        id: 'port-dhk-bgp-01',
        portName: 'et-0/0/0',
        linkType: 'Upstream Transit',
        connectedEntity: 'NTT Communications Singapore (SG1)',
        peerAsn: 'AS2914',
        vlanAndSubnet: 'VLAN 405 | 103.248.10.1/30',
        speedOptic: '100G QSFP28',
        committedCapacity: '80 Gbps',
        opticalPowerNote: 'Rx -3.9 dBm / Tx -1.8 dBm',
        status: 'Up / Active',
        updatedBy: 'Lead BGP Architect',
        updatedAt: '2026-12-12T14:20:00.000Z',
      },
      {
        id: 'port-dhk-bgp-02',
        portName: 'et-0/0/1',
        linkType: 'Upstream Transit',
        connectedEntity: 'Bharti Airtel Benapole ITC',
        peerAsn: 'AS9498',
        vlanAndSubnet: 'VLAN 412 | 103.248.11.5/30',
        speedOptic: '100G QSFP28',
        committedCapacity: '40 Gbps',
        opticalPowerNote: 'Rx -4.6 dBm / Tx -2.0 dBm',
        status: 'Up / Active',
        updatedBy: 'Lead BGP Architect',
        updatedAt: '2026-12-12T14:20:00.000Z',
      },
      {
        id: 'port-dhk-bgp-03',
        portName: 'et-1/0/0',
        linkType: 'Downstream ISP/Client',
        connectedEntity: 'ABC Broadband Nationwide ISP',
        peerAsn: 'AS139842',
        vlanAndSubnet: 'VLAN 1208 | 103.192.44.1/30',
        speedOptic: '10G SFP+',
        committedCapacity: '10 Gbps',
        opticalPowerNote: 'Rx -4.2 dBm / Tx -2.1 dBm',
        status: 'Up / Active',
        updatedBy: 'Lead BGP Architect',
        updatedAt: '2026-12-12T14:20:00.000Z',
      },
    ],
  },
  {
    id: 'eng-ddos-dhk-01',
    portalId: 'primary-iig-portal',
    category: 'Anti-DDoS Scrubbing',
    hostname: 'DHK-SEC-ARBOR-01',
    vendorModel: 'NETSCOUT Arbor TMS 4000',
    popLocation: 'Dhaka Mohakhali Core PoP',
    capacity: '1.2 Tbps Scrubbing',
    managementIp: '10.250.20.14',
    redundancyMode: 'Active-Standby N+1',
    status: 'Operational',
    engineerNotes:
      'Inline optical bypass paired with BGP FlowSpec controller (AS138901:666). Volumetric SYN/UDP auto-mitigation verified.',
    addedUpdatedBy: 'Security Operations Lead (secops@fibercore-iig.net)',
    updatedAt: '2026-12-14T11:15:00.000Z',
    totalPorts: 8,
    ports: [
      {
        id: 'port-ddos-01',
        portName: '100GE1/0/1',
        linkType: 'Internal Backbone / Trunk',
        connectedEntity: 'DHK-CORE-BGP-01 Dirty Ingress',
        vlanAndSubnet: 'VLAN 910 | 10.254.90.2/30',
        speedOptic: '100G QSFP28',
        committedCapacity: '100 Gbps',
        opticalPowerNote: 'Rx -2.4 dBm / Tx -1.5 dBm',
        status: 'Up / Active',
        updatedBy: 'Security Operations Lead',
        updatedAt: '2026-12-14T11:15:00.000Z',
      },
      {
        id: 'port-ddos-02',
        portName: '100GE1/0/2',
        linkType: 'Internal Backbone / Trunk',
        connectedEntity: 'Arista 7280SR Clean Egress',
        vlanAndSubnet: 'VLAN 911 | 10.254.91.2/30',
        speedOptic: '100G QSFP28',
        committedCapacity: '100 Gbps',
        opticalPowerNote: 'Rx -2.6 dBm / Tx -1.6 dBm',
        status: 'Reserved',
        updatedBy: 'Security Operations Lead',
        updatedAt: '2026-12-14T11:15:00.000Z',
      },
    ],
  },
  {
    id: 'eng-cdn-ctg-01',
    portalId: 'primary-iig-portal',
    category: 'CDN Cache',
    hostname: 'CTG-CDN-GGC-01',
    vendorModel: 'Google GGC + Arista 7280SR',
    popLocation: 'Chattogram Agrabad PoP',
    capacity: '400G On-Net Cluster',
    managementIp: '10.250.40.22',
    redundancyMode: 'Active-Active',
    status: 'Operational',
    engineerNotes:
      'Ports Ethernet1/1-4 (4x 100G LACP): Domestic GGC cache egress & Chattogram BDIX IXP local peering trunk.',
    addedUpdatedBy: 'Peering & Cache Engineer (peering@fibercore-iig.net)',
    updatedAt: '2026-12-15T16:40:00.000Z',
    totalPorts: 12,
    ports: [
      {
        id: 'port-cdn-01',
        portName: 'Ethernet1/1',
        linkType: 'CDN Cache',
        connectedEntity: 'Google GGC Cluster Agrabad-01',
        peerAsn: 'AS15169',
        vlanAndSubnet: 'VLAN 302 | 103.248.88.1/29',
        speedOptic: '100G QSFP28',
        committedCapacity: '100 Gbps',
        opticalPowerNote: 'Rx -3.1 dBm / Tx -1.9 dBm',
        status: 'Up / Active',
        updatedBy: 'Peering & Cache Engineer',
        updatedAt: '2026-12-15T16:40:00.000Z',
      },
      {
        id: 'port-cdn-02',
        portName: 'Ethernet1/2',
        linkType: 'IXP Peering',
        connectedEntity: 'BDIX Chattogram IXP Switch',
        peerAsn: 'AS24572',
        vlanAndSubnet: 'VLAN 800 | 103.11.45.14/24',
        speedOptic: '40G QSFP+',
        committedCapacity: '40 Gbps',
        opticalPowerNote: 'Rx -4.8 dBm / Tx -2.2 dBm',
        status: 'Up / Active',
        updatedBy: 'Peering & Cache Engineer',
        updatedAt: '2026-12-15T16:40:00.000Z',
      },
    ],
  },
];

function sanitizePortList(
  rawPorts: unknown,
  fallbackPorts: readonly IigEngineerPortMapping[]
): IigEngineerPortMapping[] {
  if (!Array.isArray(rawPorts)) {
    return fallbackPorts.map((p) => ({ ...p }));
  }
  const validLinkTypes = new Set<IigPortLinkType>(IIG_PORT_LINK_TYPES);
  const validSpeeds = new Set<IigPortSpeedOptic>(IIG_PORT_SPEED_OPTICS);
  const validStatuses = new Set<IigPortStatus>(IIG_PORT_STATUSES);

  return rawPorts
    .filter((row): row is IigEngineerPortMapping => {
      if (!row || typeof row !== 'object') return false;
      const p = row as Partial<IigEngineerPortMapping>;
      return typeof p.id === 'string' && typeof p.portName === 'string' && typeof p.connectedEntity === 'string';
    })
    .map((p) => ({
      id: p.id,
      portName: p.portName,
      linkType: validLinkTypes.has(p.linkType) ? p.linkType : 'Downstream ISP/Client',
      connectedEntity: p.connectedEntity,
      peerAsn: typeof p.peerAsn === 'string' && p.peerAsn.trim() ? p.peerAsn.trim() : undefined,
      vlanAndSubnet: typeof p.vlanAndSubnet === 'string' ? p.vlanAndSubnet : '',
      speedOptic: validSpeeds.has(p.speedOptic) ? p.speedOptic : '10G SFP+',
      committedCapacity: typeof p.committedCapacity === 'string' ? p.committedCapacity : '',
      opticalPowerNote:
        typeof p.opticalPowerNote === 'string' && p.opticalPowerNote.trim()
          ? p.opticalPowerNote.trim()
          : undefined,
      status: validStatuses.has(p.status) ? p.status : 'Up / Active',
      updatedBy: typeof p.updatedBy === 'string' ? p.updatedBy : undefined,
      updatedAt: typeof p.updatedAt === 'string' ? p.updatedAt : undefined,
    }));
}

function buildScopedDefaultDevices(portalId?: string | null): IigEngineerDeviceRecord[] {
  const scope = normalizePortalScopeId(portalId);
  return DEFAULT_IIG_ENGINEER_DEVICES.map((d) => ({
    ...d,
    portalId: scope,
    ports: d.ports.map((p) => ({ ...p })),
  }));
}

export function loadIigEngineerDevices(portalId?: string | null): IigEngineerDeviceRecord[] {
  const scope = normalizePortalScopeId(portalId);
  if (typeof window === 'undefined') {
    return buildScopedDefaultDevices(scope);
  }
  const storageKey = getEngineerDevicesStorageKey(scope);
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === null) {
      return buildScopedDefaultDevices(scope);
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return buildScopedDefaultDevices(scope);
    }
    const validCats = new Set<IigEngineerDeviceCategory>(IIG_ENGINEER_DEVICE_CATEGORIES);
    const validModes = new Set<IigEngineerRedundancyMode>(IIG_ENGINEER_REDUNDANCY_MODES);
    const validStatuses = new Set<IigEngineerDeviceStatus>(IIG_ENGINEER_STATUSES);

    return parsed
      .filter((row): row is IigEngineerDeviceRecord => {
        if (!row || typeof row !== 'object') return false;
        const c = row as Partial<IigEngineerDeviceRecord>;
        return (
          typeof c.id === 'string' &&
          typeof c.hostname === 'string' &&
          typeof c.vendorModel === 'string' &&
          typeof c.popLocation === 'string' &&
          typeof c.capacity === 'string' &&
          Boolean(c.category && validCats.has(c.category))
        );
      })
      .map((row) => {
        const defaultMatch = DEFAULT_IIG_ENGINEER_DEVICES.find((d) => d.id === row.id);
        const totalPorts =
          typeof row.totalPorts === 'number' && row.totalPorts > 0
            ? row.totalPorts
            : defaultMatch?.totalPorts || getDefaultTotalPortsForCategory(row.category);

        return {
          ...row,
          portalId: typeof row.portalId === 'string' && row.portalId ? row.portalId : scope,
          redundancyMode: validModes.has(row.redundancyMode)
            ? row.redundancyMode
            : 'Active-Standby N+1',
          status: validStatuses.has(row.status) ? row.status : 'Operational',
          engineerNotes: typeof row.engineerNotes === 'string' ? row.engineerNotes : '',
          addedUpdatedBy:
            typeof row.addedUpdatedBy === 'string' && row.addedUpdatedBy.trim()
              ? row.addedUpdatedBy
              : 'System Engineer (Portal Session)',
          updatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : new Date().toISOString(),
          totalPorts,
          ports: sanitizePortList(row.ports, defaultMatch?.ports || []),
        };
      });
  } catch {
    return buildScopedDefaultDevices(scope);
  }
}

export function saveIigEngineerDevices(
  devices: IigEngineerDeviceRecord[],
  portalId?: string | null
): IigEngineerDeviceRecord[] {
  const scope = normalizePortalScopeId(portalId);
  const storageKey = getEngineerDevicesStorageKey(scope);
  const next = devices.map((d) => ({
    ...d,
    portalId: scope,
    totalPorts: d.totalPorts || getDefaultTotalPortsForCategory(d.category),
    ports: Array.isArray(d.ports) ? d.ports : [],
  }));
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
      window.dispatchEvent(
        new CustomEvent(IIG_ENGINEER_DEVICES_UPDATED_EVENT, {
          detail: { portalId: scope },
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function resetIigEngineerDevices(portalId?: string | null): IigEngineerDeviceRecord[] {
  const scope = normalizePortalScopeId(portalId);
  const storageKey = getEngineerDevicesStorageKey(scope);
  const defaults = buildScopedDefaultDevices(scope);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(storageKey);
      window.dispatchEvent(
        new CustomEvent(IIG_ENGINEER_DEVICES_UPDATED_EVENT, {
          detail: { portalId: scope },
        })
      );
    } catch {
      // Ignore storage errors
    }
  }
  return defaults;
}

function escapeCsvCell(value: string): string {
  const normalized = value.replace(/\r?\n/g, ' ');
  if (normalized.includes(',') || normalized.includes('"') || normalized.includes('\n')) {
    return `"${normalized.replace(/"/g, '""')}"`;
  }
  return normalized;
}

export function buildNocInventoryCsv(
  devices: readonly IigEngineerDeviceRecord[],
  portalId: string,
  portalLabel?: string
): string {
  const header = [
    'Portal ID',
    'Portal Name',
    'Device ID',
    'Hostname',
    'Category',
    'Vendor & Model',
    'PoP / Data Center Location',
    'Capacity / Throughput',
    'Management / Loopback IP',
    'Redundancy Mode',
    'Status',
    'Mapped Ports',
    'Added / Updated By',
    'Last Updated Timestamp',
    'Engineer Notes / Port Allocation',
  ].join(',');

  const rows = devices.map((dev) => {
    const portSlotBudget = dev.totalPorts || getDefaultTotalPortsForCategory(dev.category);
    const mappedSummary = `${dev.ports?.length ?? 0} / ${portSlotBudget}`;
    return [
      portalId,
      portalLabel || portalId,
      dev.id,
      dev.hostname,
      dev.category,
      dev.vendorModel,
      dev.popLocation,
      dev.capacity,
      dev.managementIp || 'Unassigned',
      dev.redundancyMode,
      dev.status,
      mappedSummary,
      dev.addedUpdatedBy,
      dev.updatedAt,
      dev.engineerNotes,
    ]
      .map((cell) => escapeCsvCell(String(cell ?? '')))
      .join(',');
  });

  return [header, ...rows].join('\n');
}

export function buildDevicePortMapCsv(
  device: IigEngineerDeviceRecord,
  portalId: string,
  portalLabel?: string
): string {
  const header = [
    'Portal ID',
    'Portal Name',
    'Device Hostname',
    'Vendor & Model',
    'PoP Location',
    'Port / Interface Name',
    'Direction / Link Type',
    'Connected Entity / Peer Name',
    'Peer ASN',
    'VLAN ID & Interface IP / Subnet',
    'Port Speed & Optic Type',
    'Committed / Allocated Capacity',
    'Optical Rx/Tx Power Note',
    'Port Status',
    'Updated By',
    'Last Updated Timestamp',
  ].join(',');

  const rows = (device.ports || []).map((port) =>
    [
      portalId,
      portalLabel || portalId,
      device.hostname,
      device.vendorModel,
      device.popLocation,
      port.portName,
      port.linkType,
      port.connectedEntity,
      port.peerAsn || 'N/A',
      port.vlanAndSubnet || 'Unassigned',
      port.speedOptic,
      port.committedCapacity || 'Best Effort',
      port.opticalPowerNote || 'N/A',
      port.status,
      port.updatedBy || device.addedUpdatedBy,
      port.updatedAt || device.updatedAt,
    ]
      .map((cell) => escapeCsvCell(String(cell ?? '')))
      .join(',')
  );

  return [header, ...rows].join('\n');
}

// ─── CARRIER IPv4 / IPv6 IP POOL & IPAM MANAGEMENT ────────────────────────────

export type IigIpVersion = 'IPv4' | 'IPv6';

export type IigIpamRirSource = 'APNIC' | 'ARIN' | 'RIPE' | 'Leased / Upstream';

export type IigIpamAllocationType =
  | 'Core Infrastructure'
  | 'Downstream ISP Assignment'
  | 'Corporate Static'
  | 'CGNAT Pool'
  | 'Loopback / P2P';

export type IigIpamRpkiStatus = 'Valid' | 'Invalid' | 'Not Found / Pending';

export type IigIpamBgpStatus =
  | 'Announced Globally'
  | 'Local / BDIX Only'
  | 'Not Announced';

export type IigIpamStatusFilter =
  | 'All Statuses'
  | 'Announced'
  | 'Allocated'
  | 'Reserved'
  | 'Unassigned';

export interface IigIpamPoolRecord {
  id: string;
  portalId: string;
  ipVersion: IigIpVersion;
  cidr: string;
  rirSource: IigIpamRirSource;
  allocationType: IigIpamAllocationType;
  assignedTo: string;
  originAsn: string;
  rpkiStatus: IigIpamRpkiStatus;
  bgpStatus: IigIpamBgpStatus;
  utilizationPercent: number;
  engineerNotes: string;
  updatedBy: string;
  updatedAt: string;
}

export const IIG_IPAM_RIR_SOURCES: readonly IigIpamRirSource[] = [
  'APNIC',
  'ARIN',
  'RIPE',
  'Leased / Upstream',
] as const;

export const IIG_IPAM_ALLOCATION_TYPES: readonly IigIpamAllocationType[] = [
  'Core Infrastructure',
  'Downstream ISP Assignment',
  'Corporate Static',
  'CGNAT Pool',
  'Loopback / P2P',
] as const;

export const IIG_IPAM_RPKI_STATUSES: readonly IigIpamRpkiStatus[] = [
  'Valid',
  'Invalid',
  'Not Found / Pending',
] as const;

export const IIG_IPAM_BGP_STATUSES: readonly IigIpamBgpStatus[] = [
  'Announced Globally',
  'Local / BDIX Only',
  'Not Announced',
] as const;

export const IIG_IPAM_STATUS_FILTERS: readonly IigIpamStatusFilter[] = [
  'All Statuses',
  'Announced',
  'Allocated',
  'Reserved',
  'Unassigned',
] as const;

export const IIG_IPAM_STORAGE_PREFIX = 'fibercore_iig_ipam_pools_v1';
export const IIG_IPAM_UPDATED_EVENT = 'fibercore-iig-ipam-pools-updated';

export function getIpamStorageKey(portalId?: string | null): string {
  return `${IIG_IPAM_STORAGE_PREFIX}::${normalizePortalScopeId(portalId)}`;
}

export function deriveIpamBlockAvailability(
  record: Pick<IigIpamPoolRecord, 'assignedTo' | 'bgpStatus' | 'utilizationPercent'>
): 'Allocated' | 'Reserved' | 'Unassigned' {
  const target = (record.assignedTo || '').trim().toLowerCase();
  if (
    !target ||
    target.includes('unassigned') ||
    target.includes('available') ||
    target.includes('free pool')
  ) {
    return 'Unassigned';
  }
  if (
    target.includes('reserved') ||
    (record.bgpStatus === 'Not Announced' && record.utilizationPercent === 0)
  ) {
    return 'Reserved';
  }
  return 'Allocated';
}

export function matchesIpamStatusFilter(
  record: IigIpamPoolRecord,
  filter: IigIpamStatusFilter
): boolean {
  if (filter === 'All Statuses') return true;
  if (filter === 'Announced') {
    return (
      record.bgpStatus === 'Announced Globally' ||
      record.bgpStatus === 'Local / BDIX Only'
    );
  }
  return deriveIpamBlockAvailability(record) === filter;
}

export const DEFAULT_IIG_IPAM_POOLS: readonly IigIpamPoolRecord[] = [
  {
    id: 'ipam-apnic-v4-22',
    portalId: 'primary-iig-portal',
    ipVersion: 'IPv4',
    cidr: '103.248.12.0/22',
    rirSource: 'APNIC',
    allocationType: 'Core Infrastructure',
    assignedTo: 'Dhaka Mohakhali Core PoP · VLAN 405 Aggregate',
    originAsn: 'AS138901',
    rpkiStatus: 'Valid',
    bgpStatus: 'Announced Globally',
    utilizationPercent: 78,
    engineerNotes:
      'APNIC PA Supernet · IRR RADB route:103.248.12.0/22@AS138901 · ROA MaxLength /24 verified.',
    updatedBy: 'Lead BGP Architect (noc-core@fibercore-iig.net)',
    updatedAt: '2026-12-14T10:30:00.000Z',
  },
  {
    id: 'ipam-apnic-v6-32',
    portalId: 'primary-iig-portal',
    ipVersion: 'IPv6',
    cidr: '2400:cb80::/32',
    rirSource: 'APNIC',
    allocationType: 'Downstream ISP Assignment',
    assignedTo: 'Nationwide Dual-Stack ISP Distribution (Dhaka & Chattogram)',
    originAsn: 'AS138901',
    rpkiStatus: 'Valid',
    bgpStatus: 'Announced Globally',
    utilizationPercent: 34,
    engineerNotes:
      'route6:2400:cb80::/32@AS138901 in APNIC IRR · /48 customer prefixes delegated to Tier-2 ISPs.',
    updatedBy: 'Principal IPv6 Engineer (noc-core@fibercore-iig.net)',
    updatedAt: '2026-12-15T08:45:00.000Z',
  },
  {
    id: 'ipam-p2p-v4-30',
    portalId: 'primary-iig-portal',
    ipVersion: 'IPv4',
    cidr: '103.248.15.240/30',
    rirSource: 'APNIC',
    allocationType: 'Loopback / P2P',
    assignedTo: 'Unassigned / Available P2P Trunk Pool · Kuakata CLS VLAN 910',
    originAsn: 'AS138901',
    rpkiStatus: 'Not Found / Pending',
    bgpStatus: 'Not Announced',
    utilizationPercent: 0,
    engineerNotes:
      'Reserved spare /30 PtP transport subnet for upcoming SMW-5 cross-connect turn-up (Ticket #NOC-4418).',
    updatedBy: 'Optical & Transport NOC (noc-optical@fibercore-iig.net)',
    updatedAt: '2026-12-16T12:10:00.000Z',
  },
];

function buildScopedDefaultIpamPools(portalId?: string | null): IigIpamPoolRecord[] {
  const scope = normalizePortalScopeId(portalId);
  return DEFAULT_IIG_IPAM_POOLS.map((p) => ({
    ...p,
    portalId: scope,
  }));
}

export function loadIigIpamPools(portalId?: string | null): IigIpamPoolRecord[] {
  const scope = normalizePortalScopeId(portalId);
  if (typeof window === 'undefined') {
    return buildScopedDefaultIpamPools(scope);
  }
  const storageKey = getIpamStorageKey(scope);
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === null) {
      return buildScopedDefaultIpamPools(scope);
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return buildScopedDefaultIpamPools(scope);
    }
    const validVersions = new Set<IigIpVersion>(['IPv4', 'IPv6']);
    const validRirs = new Set<IigIpamRirSource>(IIG_IPAM_RIR_SOURCES);
    const validTypes = new Set<IigIpamAllocationType>(IIG_IPAM_ALLOCATION_TYPES);
    const validRpki = new Set<IigIpamRpkiStatus>(IIG_IPAM_RPKI_STATUSES);
    const validBgp = new Set<IigIpamBgpStatus>(IIG_IPAM_BGP_STATUSES);

    return parsed
      .filter((row): row is IigIpamPoolRecord => {
        if (!row || typeof row !== 'object') return false;
        const p = row as Partial<IigIpamPoolRecord>;
        return typeof p.id === 'string' && typeof p.cidr === 'string';
      })
      .map((row) => ({
        ...row,
        portalId: typeof row.portalId === 'string' && row.portalId ? row.portalId : scope,
        ipVersion: validVersions.has(row.ipVersion)
          ? row.ipVersion
          : row.cidr.includes(':')
            ? 'IPv6'
            : 'IPv4',
        rirSource: validRirs.has(row.rirSource) ? row.rirSource : 'APNIC',
        allocationType: validTypes.has(row.allocationType)
          ? row.allocationType
          : 'Core Infrastructure',
        assignedTo:
          typeof row.assignedTo === 'string' ? row.assignedTo : 'Unassigned / Available Pool',
        originAsn: typeof row.originAsn === 'string' ? row.originAsn : 'AS138901',
        rpkiStatus: validRpki.has(row.rpkiStatus) ? row.rpkiStatus : 'Not Found / Pending',
        bgpStatus: validBgp.has(row.bgpStatus) ? row.bgpStatus : 'Not Announced',
        utilizationPercent:
          typeof row.utilizationPercent === 'number' && !Number.isNaN(row.utilizationPercent)
            ? Math.min(100, Math.max(0, Math.round(row.utilizationPercent)))
            : 0,
        engineerNotes: typeof row.engineerNotes === 'string' ? row.engineerNotes : '',
        updatedBy:
          typeof row.updatedBy === 'string' && row.updatedBy.trim()
            ? row.updatedBy
            : 'System Engineer (Portal Session)',
        updatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : new Date().toISOString(),
      }));
  } catch {
    return buildScopedDefaultIpamPools(scope);
  }
}

export function saveIigIpamPools(
  pools: IigIpamPoolRecord[],
  portalId?: string | null
): IigIpamPoolRecord[] {
  const scope = normalizePortalScopeId(portalId);
  const storageKey = getIpamStorageKey(scope);
  const next = pools.map((p) => ({
    ...p,
    portalId: scope,
    utilizationPercent: Math.min(100, Math.max(0, Math.round(p.utilizationPercent || 0))),
  }));
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
      window.dispatchEvent(
        new CustomEvent(IIG_IPAM_UPDATED_EVENT, {
          detail: { portalId: scope },
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function resetIigIpamPools(portalId?: string | null): IigIpamPoolRecord[] {
  const scope = normalizePortalScopeId(portalId);
  const storageKey = getIpamStorageKey(scope);
  const defaults = buildScopedDefaultIpamPools(scope);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(storageKey);
      window.dispatchEvent(
        new CustomEvent(IIG_IPAM_UPDATED_EVENT, {
          detail: { portalId: scope },
        })
      );
    } catch {
      // Ignore storage errors
    }
  }
  return defaults;
}

// ─── CARRIER ASN & BGP PEER REGISTRY (PAIRED WITH IPAM) ───────────────────────

export type IigAsnRole =
  | 'Own Core ASN'
  | 'Tier-1 Upstream'
  | 'Downstream Customer ASN'
  | 'IXP / BDIX Peer'
  | 'CDN Partner';

export type IigAsnSessionStatus = 'Active' | 'Provisioning' | 'Suspended';

export interface IigAsnPeerRecord {
  id: string;
  portalId: string;
  asnNumber: string;
  organizationName: string;
  asnRole: IigAsnRole;
  rirAndCountry: string;
  irrAsSetMacro: string;
  maxPrefixV4: number;
  maxPrefixV6: number;
  routingPolicyNote: string;
  nocEmail: string;
  sessionStatus: IigAsnSessionStatus;
  updatedBy: string;
  updatedAt: string;
}

export const IIG_ASN_ROLES: readonly IigAsnRole[] = [
  'Own Core ASN',
  'Tier-1 Upstream',
  'Downstream Customer ASN',
  'IXP / BDIX Peer',
  'CDN Partner',
] as const;

export const IIG_ASN_SESSION_STATUSES: readonly IigAsnSessionStatus[] = [
  'Active',
  'Provisioning',
  'Suspended',
] as const;

export const IIG_ASN_STORAGE_PREFIX = 'fibercore_iig_asn_peers_v1';
export const IIG_ASN_UPDATED_EVENT = 'fibercore-iig-asn-peers-updated';

export function getAsnStorageKey(portalId?: string | null): string {
  return `${IIG_ASN_STORAGE_PREFIX}::${normalizePortalScopeId(portalId)}`;
}

export function normalizeAsnCode(rawAsn?: string | null): string {
  const cleaned = (rawAsn || '').trim().toUpperCase().replace(/\s+/g, '');
  if (!cleaned) return '';
  if (/^\d+$/.test(cleaned)) return `AS${cleaned}`;
  return cleaned.startsWith('AS') ? cleaned : `AS${cleaned.replace(/^AS+/i, '')}`;
}

export const DEFAULT_IIG_ASN_PEERS: readonly IigAsnPeerRecord[] = [
  {
    id: 'asn-own-138901',
    portalId: 'primary-iig-portal',
    asnNumber: 'AS138901',
    organizationName: 'FiberCore International Internet Gateway (IIG)',
    asnRole: 'Own Core ASN',
    rirAndCountry: 'APNIC - BD',
    irrAsSetMacro: 'AS-FIBERCORE-IIG',
    maxPrefixV4: 1500,
    maxPrefixV6: 800,
    routingPolicyNote:
      'Originate RPKI-Valid APNIC blocks · Community 138901:100 Global Transit · Strict ROA Drop.',
    nocEmail: 'noc-core@fibercore-iig.net',
    sessionStatus: 'Active',
    updatedBy: 'Lead BGP Architect (noc-core@fibercore-iig.net)',
    updatedAt: '2026-12-15T09:15:00.000Z',
  },
  {
    id: 'asn-upstream-2914',
    portalId: 'primary-iig-portal',
    asnNumber: 'AS2914',
    organizationName: 'NTT Global IP Network (Singapore SG1)',
    asnRole: 'Tier-1 Upstream',
    rirAndCountry: 'APNIC - SG',
    irrAsSetMacro: 'AS-NTTCOM',
    maxPrefixV4: 1200000,
    maxPrefixV6: 350000,
    routingPolicyNote:
      'Primary Full DFZ Transit · Local-Pref 180 · RPKI ROV Enforced on SG1 100G Trunk.',
    nocEmail: 'noc@ntt.net',
    sessionStatus: 'Active',
    updatedBy: 'Lead BGP Architect (noc-core@fibercore-iig.net)',
    updatedAt: '2026-12-14T16:40:00.000Z',
  },
  {
    id: 'asn-customer-139842',
    portalId: 'primary-iig-portal',
    asnNumber: 'AS139842',
    organizationName: 'ABC Broadband Nationwide ISP',
    asnRole: 'Downstream Customer ASN',
    rirAndCountry: 'APNIC - BD',
    irrAsSetMacro: 'AS-ABCBROADBAND-BD',
    maxPrefixV4: 250,
    maxPrefixV6: 64,
    routingPolicyNote:
      'No-Export to Upstream B · APNIC IRR filter strict on Dhaka PoP VLAN 1208.',
    nocEmail: 'peering@abcbroadband.net.bd',
    sessionStatus: 'Active',
    updatedBy: 'Wholesale Provisioning Desk (noc-wholesale@fibercore-iig.net)',
    updatedAt: '2026-12-16T11:20:00.000Z',
  },
  {
    id: 'asn-ixp-24572',
    portalId: 'primary-iig-portal',
    asnNumber: 'AS24572',
    organizationName: 'BDIX Domestic IXP Route Server',
    asnRole: 'IXP / BDIX Peer',
    rirAndCountry: 'APNIC - BD',
    irrAsSetMacro: 'AS-BDIX-IXP',
    maxPrefixV4: 15000,
    maxPrefixV6: 4000,
    routingPolicyNote:
      'BDIX Local-Pref 200 · Domestic Offload Priority across Dhaka & Chattogram PoPs.',
    nocEmail: 'noc@bdix.net',
    sessionStatus: 'Active',
    updatedBy: 'Peering & Cache Engineer (peering@fibercore-iig.net)',
    updatedAt: '2026-12-15T17:05:00.000Z',
  },
];

function buildScopedDefaultAsnPeers(portalId?: string | null): IigAsnPeerRecord[] {
  const scope = normalizePortalScopeId(portalId);
  return DEFAULT_IIG_ASN_PEERS.map((a) => ({
    ...a,
    portalId: scope,
  }));
}

export function loadIigAsnPeers(portalId?: string | null): IigAsnPeerRecord[] {
  const scope = normalizePortalScopeId(portalId);
  if (typeof window === 'undefined') {
    return buildScopedDefaultAsnPeers(scope);
  }
  const storageKey = getAsnStorageKey(scope);
  try {
    const raw = window.localStorage.getItem(storageKey);
    if (raw === null) {
      return buildScopedDefaultAsnPeers(scope);
    }
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) {
      return buildScopedDefaultAsnPeers(scope);
    }
    const validRoles = new Set<IigAsnRole>(IIG_ASN_ROLES);
    const validStatuses = new Set<IigAsnSessionStatus>(IIG_ASN_SESSION_STATUSES);

    return parsed
      .filter((row): row is IigAsnPeerRecord => {
        if (!row || typeof row !== 'object') return false;
        const a = row as Partial<IigAsnPeerRecord>;
        return (
          typeof a.id === 'string' &&
          typeof a.asnNumber === 'string' &&
          typeof a.organizationName === 'string'
        );
      })
      .map((row) => ({
        ...row,
        portalId: typeof row.portalId === 'string' && row.portalId ? row.portalId : scope,
        asnNumber: normalizeAsnCode(row.asnNumber) || row.asnNumber,
        asnRole: validRoles.has(row.asnRole) ? row.asnRole : 'Downstream Customer ASN',
        rirAndCountry: typeof row.rirAndCountry === 'string' ? row.rirAndCountry : 'APNIC - BD',
        irrAsSetMacro: typeof row.irrAsSetMacro === 'string' ? row.irrAsSetMacro : '',
        maxPrefixV4:
          typeof row.maxPrefixV4 === 'number' && !Number.isNaN(row.maxPrefixV4)
            ? Math.max(0, Math.round(row.maxPrefixV4))
            : 100,
        maxPrefixV6:
          typeof row.maxPrefixV6 === 'number' && !Number.isNaN(row.maxPrefixV6)
            ? Math.max(0, Math.round(row.maxPrefixV6))
            : 50,
        routingPolicyNote:
          typeof row.routingPolicyNote === 'string' ? row.routingPolicyNote : '',
        nocEmail: typeof row.nocEmail === 'string' ? row.nocEmail : '',
        sessionStatus: validStatuses.has(row.sessionStatus) ? row.sessionStatus : 'Active',
        updatedBy:
          typeof row.updatedBy === 'string' && row.updatedBy.trim()
            ? row.updatedBy
            : 'System Engineer (Portal Session)',
        updatedAt: typeof row.updatedAt === 'string' ? row.updatedAt : new Date().toISOString(),
      }));
  } catch {
    return buildScopedDefaultAsnPeers(scope);
  }
}

export function saveIigAsnPeers(
  peers: IigAsnPeerRecord[],
  portalId?: string | null
): IigAsnPeerRecord[] {
  const scope = normalizePortalScopeId(portalId);
  const storageKey = getAsnStorageKey(scope);
  const next = peers.map((p) => ({
    ...p,
    portalId: scope,
    asnNumber: normalizeAsnCode(p.asnNumber) || p.asnNumber,
    maxPrefixV4: Math.max(0, Math.round(p.maxPrefixV4 || 0)),
    maxPrefixV6: Math.max(0, Math.round(p.maxPrefixV6 || 0)),
  }));
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(storageKey, JSON.stringify(next));
      window.dispatchEvent(
        new CustomEvent(IIG_ASN_UPDATED_EVENT, {
          detail: { portalId: scope },
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }
  return next;
}

export function resetIigAsnPeers(portalId?: string | null): IigAsnPeerRecord[] {
  const scope = normalizePortalScopeId(portalId);
  const storageKey = getAsnStorageKey(scope);
  const defaults = buildScopedDefaultAsnPeers(scope);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem(storageKey);
      window.dispatchEvent(
        new CustomEvent(IIG_ASN_UPDATED_EVENT, {
          detail: { portalId: scope },
        })
      );
    } catch {
      // Ignore storage errors
    }
  }
  return defaults;
}

export function buildIpamAndAsnCsv(
  pools: readonly IigIpamPoolRecord[],
  asnPeers: readonly IigAsnPeerRecord[],
  portalId: string,
  portalLabel?: string
): string {
  const prefixCountsByAsn = new Map<string, { v4: number; v6: number }>();
  pools.forEach((pool) => {
    const key = normalizeAsnCode(pool.originAsn);
    if (!key) return;
    const prev = prefixCountsByAsn.get(key) || { v4: 0, v6: 0 };
    if (pool.ipVersion === 'IPv4') prev.v4 += 1;
    else prev.v6 += 1;
    prefixCountsByAsn.set(key, prev);
  });

  const header = [
    'Portal ID',
    'Portal Name',
    'Record Category',
    'Primary Identifier (CIDR / ASN)',
    'Sub-Type / Role',
    'Entity / Assigned To',
    'RIR / Country',
    'Origin ASN / IRR AS-SET Macro',
    'Status (RPKI+BGP / BGP Session)',
    'Capacity / Utilization / Max-Prefix',
    'NOC Email / Policy / Engineer Notes',
    'Updated By',
    'Last Updated Timestamp',
  ].join(',');

  const poolRows = pools.map((p) =>
    [
      portalId,
      portalLabel || portalId,
      'IP Pool Prefix',
      `${p.cidr} (${p.ipVersion})`,
      p.allocationType,
      p.assignedTo,
      p.rirSource,
      p.originAsn,
      `RPKI: ${p.rpkiStatus} | BGP: ${p.bgpStatus}`,
      `${p.utilizationPercent}% Utilized (${deriveIpamBlockAvailability(p)})`,
      p.engineerNotes,
      p.updatedBy,
      p.updatedAt,
    ]
      .map((cell) => escapeCsvCell(String(cell ?? '')))
      .join(',')
  );

  const asnRows = asnPeers.map((a) => {
    const linked = prefixCountsByAsn.get(normalizeAsnCode(a.asnNumber)) || { v4: 0, v6: 0 };
    return [
      portalId,
      portalLabel || portalId,
      'ASN & BGP Peer',
      a.asnNumber,
      a.asnRole,
      a.organizationName,
      a.rirAndCountry,
      `IRR: ${a.irrAsSetMacro || 'None'} | Linked Prefixes: ${linked.v4 + linked.v6} (${linked.v4} v4 / ${linked.v6} v6)`,
      a.sessionStatus,
      `Max-Prefix IPv4: ${a.maxPrefixV4} | IPv6: ${a.maxPrefixV6}`,
      `${a.nocEmail ? `NOC: ${a.nocEmail} · ` : ''}${a.routingPolicyNote}`,
      a.updatedBy,
      a.updatedAt,
    ]
      .map((cell) => escapeCsvCell(String(cell ?? '')))
      .join(',');
  });

  return [header, ...poolRows, ...asnRows].join('\n');
}





import React, { useMemo, useState } from 'react';
import {
  Award,
  Building2,
  Cable,
  CalendarClock,
  Check,
  Copy,
  FileWarning,
  Globe,
  Headphones,
  MapPin,
  Network,
  PhoneCall,
  Play,
  Search,
  Server,
  ShieldCheck,
  Terminal,
  Zap,
} from 'lucide-react';
import { iigCmsApi } from '../api/client';
import type {
  IigLookingGlassQueryType,
  IigLookingGlassResult,
  IigMaintenanceRfoEvent,
  IigPeeringDbResult,
  PublicLocale,
} from '../types';
import {
  BANGLADESH_64_DISTRICTS,
  PUBLIC_I18N,
} from '../utils/iigGenerators';

export interface IigCarrierShowcaseModulesProps {
  showLookingGlass: boolean;
  showPeeringPolicy: boolean;
  showBackboneMap: boolean;
  showColocationDarkFiber: boolean;
  showComplianceSla: boolean;
  showCoverageFinder?: boolean;
  showMaintenanceRfo?: boolean;
  maintenanceEvents?: IigMaintenanceRfoEvent[];
  publicConnectors?: {
    lookingGlassMode: 'simulated' | 'frr-http-proxy';
    peeringDbLiveEnabled: boolean;
  };
  locale?: PublicLocale;
  onSelectCoverageZone?: (district: string, popHint: string) => void;
  onScrollToQuote?: () => void;
}

const LG_ROUTER_OPTIONS = [
  { id: 'sg1-core', label: 'Singapore Equinix SG1 (gw01.sg1)', region: 'APAC Subsea Hub' },
  { id: 'dhk-core', label: 'Dhaka Core Border (bdr01.dhk)', region: 'National IIG Core' },
  { id: 'hk1-core', label: 'Hong Kong MEGA-i (gw01.hk1)', region: 'East Asia IXP' },
  { id: 'mrs2-core', label: 'Marseille MRS2 (gw01.mrs2)', region: 'European Subsea' },
  { id: 'ccu-itc', label: 'Benapole–Kolkata ITC (itc01.ccu)', region: 'Terrestrial Border' },
] as const;

const LG_QUICK_TARGETS = ['8.8.8.8', '1.1.1.1', '103.145.120.0/24', 'cloudflare.com'] as const;

const INITIAL_LG_OUTPUT: IigLookingGlassResult = {
  routerPopId: 'sg1-core',
  routerLabel: 'Singapore Equinix SG1 (gw01.sg1.as138901.net)',
  routerAsn: 'AS138901',
  queryType: 'bgp',
  target: '8.8.8.8',
  resolvedIp: '8.8.8.8',
  rpkiState: 'VALID',
  avgRttMs: 36.2,
  asPath: ['138901', '1299', '15169'],
  communities: ['138901:100', '138901:210', '65001:1299', 'RPKI:VALID'],
  outputLines: [
    'Router: Singapore Equinix SG1 (gw01.sg1.as138901.net) (AS138901)',
    'Command: show bgp ipv4 unicast 8.8.8.0/24',
    'BGP routing table entry for 8.8.8.0/24, version 4829104',
    'Paths: (2 available, best #1, table default)',
    '  138901 1299 15169',
    '    62.115.142.89 from 62.115.142.89 (Arelion Telia Carrier)',
    '      Origin IGP, localpref 250, valid, external, best',
    '      Community: 138901:100 138901:210 65001:1299 RPKI:VALID',
    '      rpki validation state: VALID (ROV Enforced)',
    '  138901 6453 15169 (Backup Subsea/ITC Path)',
    '    182.79.220.41 from 182.79.220.41 (Backup Gateway)',
    '      Origin IGP, localpref 180, valid, external',
  ],
  executedAt: '',
};

const BGP_COMMUNITIES = [
  {
    code: '138901:100',
    policy: 'Prefer Primary Eastbound Subsea (SMW-5 Singapore)',
    scope: 'APAC & Global Low-Latency',
  },
  {
    code: '138901:200',
    policy: 'Prefer Terrestrial ITC Corridor (Benapole / Akhaura)',
    scope: 'Subcontinental & Backup',
  },
  {
    code: '138901:300',
    policy: 'Prefer Westbound Express (SMW-4 Marseille / London)',
    scope: 'EMEA & Transatlantic',
  },
  {
    code: '138901:666',
    policy: 'Automated RTBH Blackhole & Volumetric Scrubbing',
    scope: 'Instant Anti-DDoS Action',
  },
  {
    code: '138901:900',
    policy: 'Local-Only Announcement (BDIX & Domestic CDN Caches)',
    scope: 'Zero International Egress',
  },
] as const;

const IXP_CDN_PEERS = [
  { partner: 'Google Global Cache (GGC)', type: 'On-Net CDN Node', capacity: '400 Gbps', portRtt: '< 1.2 ms' },
  { partner: 'Meta Network Appliance (FNA)', type: 'On-Net CDN Node', capacity: '320 Gbps', portRtt: '< 1.4 ms' },
  { partner: 'BDIX National Peering Mesh', type: 'Domestic IXP', capacity: '200 Gbps', portRtt: '< 1.8 ms' },
  { partner: 'Netflix Open Connect (OCA)', type: 'On-Net Streaming Cache', capacity: '160 Gbps', portRtt: '< 1.5 ms' },
  { partner: 'Cloudflare Edge & Akamai', type: 'Direct PNI Peering', capacity: '200 Gbps', portRtt: '< 2.1 ms' },
  { partner: 'Equinix SGIX & DE-CIX Frankfurt', type: 'International IXP', capacity: '2x 100G', portRtt: '~35 ms / ~132 ms' },
] as const;

interface RingNodeInfo {
  id: string;
  name: string;
  shortLabel: string;
  role: string;
  capacity: string;
  protection: string;
  backupRoute: string;
  svgX: number;
  svgY: number;
  accent: 'cyan' | 'amber' | 'emerald';
}

const BACKBONE_NODES: RingNodeInfo[] = [
  {
    id: 'dhaka',
    name: 'Dhaka Core IIG & NTTN Ring',
    shortLabel: 'Dhaka Core',
    role: 'Primary Dual-Stack BGP & Anti-DDoS Edge',
    capacity: '1.6 Tbps DWDM Core',
    protection: '< 50ms Optical ASON Switchover',
    backupRoute: 'Chattogram South + Sylhet North Dual Ring',
    svgX: 300,
    svgY: 165,
    accent: 'amber',
  },
  {
    id: 'sylhet',
    name: 'Sylhet Metro & North-East Ring',
    shortLabel: 'Sylhet',
    role: 'Regional Aggregation & Industrial PoP',
    capacity: '400 Gbps Protected Ring',
    protection: 'Dual-Homed via Bhairab & Habiganj',
    backupRoute: 'Akhaura Border ITC Bypass',
    svgX: 430,
    svgY: 95,
    accent: 'cyan',
  },
  {
    id: 'akhaura',
    name: 'Akhaura Border Terrestrial ITC',
    shortLabel: 'Akhaura ITC',
    role: 'Cross-Border Terrestrial Gateway (East India)',
    capacity: '2x 100G OTN Wavelength',
    protection: 'Diversified Underground Armored Duct',
    backupRoute: 'Benapole Western ITC Corridor',
    svgX: 410,
    svgY: 195,
    accent: 'amber',
  },
  {
    id: 'benapole',
    name: 'Benapole–Petrapole Border ITC',
    shortLabel: 'Benapole ITC',
    role: 'Primary Cross-Border Terrestrial Fiber Route',
    capacity: '400 Gbps Protected ITC',
    protection: 'Automatic BGP Failover to SMW-5',
    backupRoute: 'Khulna – Dhaka Express DWDM',
    svgX: 135,
    svgY: 215,
    accent: 'amber',
  },
  {
    id: 'khulna',
    name: 'Khulna Regional & South-West Ring',
    shortLabel: 'Khulna',
    role: 'Division Aggregation & Kuakata Feeder',
    capacity: '400 Gbps DWDM',
    protection: 'Dual-Path Padma Bridge & Ferry Bypass',
    backupRoute: 'Benapole ITC + Jashore Spur',
    svgX: 205,
    svgY: 265,
    accent: 'cyan',
  },
  {
    id: 'kuakata',
    name: 'Kuakata Cable Landing Station (SMW-5)',
    shortLabel: 'Kuakata (SMW-5)',
    role: 'Subsea SEA-ME-WE 5 Landing Station',
    capacity: '800 Gbps Subsea Spectrum',
    protection: '1+1 Optical Path Protection',
    backupRoute: "Cox's Bazar SMW-4 + Terrestrial ITC",
    svgX: 255,
    svgY: 340,
    accent: 'emerald',
  },
  {
    id: 'chattogram',
    name: 'Chattogram Commercial Port Hub',
    shortLabel: 'Chattogram',
    role: 'Port, EPZ & Southern Transmission Core',
    capacity: '800 Gbps DWDM',
    protection: 'Diverse Feni–Cumilla Dual Ducts',
    backupRoute: "Cox's Bazar CLS Backhaul",
    svgX: 440,
    svgY: 265,
    accent: 'cyan',
  },
  {
    id: 'coxsbazar',
    name: "Cox's Bazar Landing Station (SMW-4)",
    shortLabel: "Cox's Bazar (SMW-4)",
    role: 'Subsea SEA-ME-WE 4 Landing Station',
    capacity: '600 Gbps Subsea Spectrum',
    protection: 'Carrier Wet+Dry Failover',
    backupRoute: 'Kuakata SMW-5 + Benapole ITC',
    svgX: 485,
    svgY: 345,
    accent: 'emerald',
  },
];

const BACKBONE_EDGES: Array<{ from: string; to: string; kind: 'subsea' | 'itc' | 'metro' }> = [
  { from: 'dhaka', to: 'sylhet', kind: 'metro' },
  { from: 'sylhet', to: 'akhaura', kind: 'itc' },
  { from: 'dhaka', to: 'akhaura', kind: 'itc' },
  { from: 'dhaka', to: 'benapole', kind: 'itc' },
  { from: 'benapole', to: 'khulna', kind: 'itc' },
  { from: 'dhaka', to: 'khulna', kind: 'metro' },
  { from: 'khulna', to: 'kuakata', kind: 'subsea' },
  { from: 'dhaka', to: 'chattogram', kind: 'metro' },
  { from: 'akhaura', to: 'chattogram', kind: 'metro' },
  { from: 'chattogram', to: 'coxsbazar', kind: 'subsea' },
  { from: 'kuakata', to: 'coxsbazar', kind: 'subsea' },
];

const COLO_POPS = [
  {
    city: 'Dhaka Primary DC (Mohakhali & Nikunja)',
    tier: 'Tier-III Carrier Neutral',
    power: '2N+1 UPS · 2x 1500 kVA DG',
    crossConnect: 'Direct BDIX, Tier-1 IIG & Multi-NTTN MMR',
    options: 'Quarter / Half / 42U Full Locked Rack',
  },
  {
    city: 'Chattogram Commercial DC (Agrabad)',
    tier: 'Tier-III Maritime Edge',
    power: 'N+1 Redundant Power · Precision CRAC',
    crossConnect: 'EPZ Metro Dark Fiber & Subsea Feeder',
    options: '10G/100G OTN Lambda & Dark Fiber Pairs',
  },
  {
    city: "Kuakata & Cox's Bazar CLS PoPs",
    tier: 'Subsea Backhaul Handoff',
    power: 'Carrier DC -48V & Dual AC Feeds',
    crossConnect: 'Direct SMW-4 / SMW-5 Optical Cross-Connect',
    options: '100G/400G Long-Haul Wavelengths',
  },
  {
    city: 'Sylhet, Khulna & Rajshahi Regional PoPs',
    tier: 'Division Aggregation',
    power: 'Solar Hybrid + Lithium Backup',
    crossConnect: 'Regional ISP Meet-Me-Room & CDN Caches',
    options: '1U–10U Space & Metro Dark Fiber',
  },
] as const;

const SLA_CREDIT_ROWS = [
  {
    availability: '99.99% – 100%',
    maxDowntime: '< 4.3 mins / month',
    credit: 'Target Met (0% Credit)',
    tone: 'text-emerald-400',
  },
  {
    availability: '99.90% – 99.98%',
    maxDowntime: '4.4 – 43.8 mins / month',
    credit: '5% Monthly Recurring Credit',
    tone: 'text-cyan-300',
  },
  {
    availability: '99.50% – 99.89%',
    maxDowntime: '44 mins – 3.6 hrs / month',
    credit: '10% Monthly Recurring Credit',
    tone: 'text-amber-300',
  },
  {
    availability: '< 99.50%',
    maxDowntime: '> 3.6 hrs / month',
    credit: '25% Monthly Recurring Credit',
    tone: 'text-rose-400',
  },
] as const;

const NOC_ESCALATION_TIERS = [
  {
    level: 'Tier 01 · Primary NOC Desk',
    window: 'Immediate (< 5 mins response)',
    scope: 'BGP Flap Checks, Optical RX/TX Monitoring & Ticket Dispatch',
    contact: '+880 1700-009901 · noc@skilcoreoss.com',
  },
  {
    level: 'Tier 02 · Core BGP & DWDM Lead',
    window: 'Escalation after 30 mins',
    scope: 'AS-Path Re-Routing, RPKI Validation, SMW-4/5 & ITC Failover',
    contact: '+880 1700-009911 · bgp-lead@skilcoreoss.com',
  },
  {
    level: 'Tier 03 · Head of NOC & CTO',
    window: 'Escalation after 2 hrs',
    scope: 'Major Subsea Cut Executive Bridge, SLA Credit & RFO Sign-Off',
    contact: '+880 1700-009900 · cto-desk@skilcoreoss.com',
  },
] as const;

export const IigCarrierShowcaseModules: React.FC<IigCarrierShowcaseModulesProps> = ({
  showLookingGlass,
  showPeeringPolicy,
  showBackboneMap,
  showColocationDarkFiber,
  showComplianceSla,
  showCoverageFinder = true,
  showMaintenanceRfo = true,
  maintenanceEvents = [],
  publicConnectors,
  locale = 'en',
  onSelectCoverageZone,
  onScrollToQuote,
}) => {
  const copy = PUBLIC_I18N[locale];

  // 1. Public Looking Glass state
  const [lgRouterId, setLgRouterId] = useState<string>('sg1-core');
  const [lgQueryType, setLgQueryType] = useState<IigLookingGlassQueryType>('bgp');
  const [lgTarget, setLgTarget] = useState<string>('8.8.8.8');
  const [lgBusy, setLgBusy] = useState(false);
  const [lgError, setLgError] = useState<string | null>(null);
  const [lgResult, setLgResult] = useState<IigLookingGlassResult>(INITIAL_LG_OUTPUT);
  const [copiedCommunity, setCopiedCommunity] = useState<string | null>(null);

  // 2. Live PeeringDB ASN Verification state
  const [pdbAsnInput, setPdbAsnInput] = useState<string>('138901');
  const [pdbBusy, setPdbBusy] = useState(false);
  const [pdbError, setPdbError] = useState<string | null>(null);
  const [pdbResult, setPdbResult] = useState<IigPeeringDbResult | null>(null);

  // 3. Interactive Backbone Ring node selection
  const [selectedNodeId, setSelectedNodeId] = useState<string>('dhaka');

  // 6. 64-District NTTN Coverage Finder state
  const [coverageQuery, setCoverageQuery] = useState('');
  const [divisionFilter, setDivisionFilter] = useState<string>('All');

  // 7. Maintenance & RFO Filter
  const [maintFilter, setMaintFilter] = useState<'all' | 'Planned Maintenance' | 'Incident RFO'>('all');

  const filteredDistricts = useMemo(() => {
    const q = coverageQuery.trim().toLowerCase();
    return BANGLADESH_64_DISTRICTS.filter((d) => {
      if (divisionFilter !== 'All' && d.division !== divisionFilter) return false;
      if (!q) return true;
      return (
        d.district.toLowerCase().includes(q) ||
        d.division.toLowerCase().includes(q) ||
        d.nttnPop.toLowerCase().includes(q) ||
        d.corridor.toLowerCase().includes(q) ||
        d.zones.toLowerCase().includes(q)
      );
    });
  }, [coverageQuery, divisionFilter]);

  const filteredMaintenance = useMemo(() => {
    if (maintFilter === 'all') return maintenanceEvents;
    return maintenanceEvents.filter((m) => m.kind === maintFilter);
  }, [maintenanceEvents, maintFilter]);

  const selectedBackboneNode = useMemo(
    () => BACKBONE_NODES.find((n) => n.id === selectedNodeId) || BACKBONE_NODES[0],
    [selectedNodeId]
  );

  const runPeeringDbLookup = async (overrideAsn?: string) => {
    const clean = (overrideAsn ?? pdbAsnInput).trim().replace(/^AS/i, '');
    if (!/^\d{2,10}$/.test(clean)) {
      setPdbError('Enter a valid numeric ASN (e.g., 138901 or 13335).');
      return;
    }
    setPdbBusy(true);
    setPdbError(null);
    try {
      const data = await iigCmsApi.lookupPeeringDb(clean);
      setPdbResult(data);
    } catch (err) {
      setPdbError(err instanceof Error ? err.message : 'PeeringDB lookup failed.');
    } finally {
      setPdbBusy(false);
    }
  };

  const runProbe = async (targetOverride?: string, queryOverride?: IigLookingGlassQueryType) => {
    const cleanTarget = (targetOverride ?? lgTarget).trim();
    const nextQuery = queryOverride ?? lgQueryType;
    if (!cleanTarget) {
      setLgError('Enter a valid public IPv4 prefix, IP address, or domain name.');
      return;
    }
    setLgBusy(true);
    setLgError(null);
    try {
      const res = await iigCmsApi.runPublicLookingGlass({
        routerPopId: lgRouterId,
        queryType: nextQuery,
        target: cleanTarget,
      });
      setLgResult(res);
    } catch (err) {
      setLgError(err instanceof Error ? err.message : 'Looking Glass probe failed.');
    } finally {
      setLgBusy(false);
    }
  };

  const handleCopyText = (val: string, key: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(val).catch(() => {});
    }
    setCopiedCommunity(key);
    window.setTimeout(() => setCopiedCommunity(null), 1800);
  };

  if (
    !showLookingGlass &&
    !showPeeringPolicy &&
    !showBackboneMap &&
    !showColocationDarkFiber &&
    !showComplianceSla &&
    !showCoverageFinder &&
    !showMaintenanceRfo
  ) {
    return null;
  }

  return (
    <div className="space-y-12">
      {/* MODULE 1: PUBLIC LOOKING GLASS TOOL */}
      {showLookingGlass && (
        <div
          id="iig-looking-glass"
          className="scroll-mt-24 rounded-2xl border border-slate-800 bg-[#0c111e] p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-cyan-300">
                Real-Time Carrier Diagnostic Console
              </p>
              <h3 className="text-lg font-bold text-white sm:text-xl">
                Public IIG Looking Glass (BGP / Ping / Traceroute)
              </h3>
              <p className="text-xs text-slate-400">
                Verify real-time AS-Path selection, RPKI ROV validity, and subsea vs. ITC latency from our border routers before provisioning.
              </p>
            </div>
            <div className="font-mono text-xs text-slate-400 tabular-nums flex flex-wrap items-center gap-2">
              <span>AS138901 · RPKI Enforced · Full BGP Tables</span>
              {publicConnectors?.lookingGlassMode === 'frr-http-proxy' && (
                <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300">
                  Live FRR/Bird Proxy Connected
                </span>
              )}
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* Probe Controls */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runProbe();
              }}
              className="space-y-4 rounded-xl border border-slate-800 bg-[#060a14] p-5 lg:col-span-5"
            >
              <div className="space-y-1.5">
                <label htmlFor="lg-router-select" className="block text-xs font-semibold text-slate-200">
                  Border Router PoP
                </label>
                <select
                  id="lg-router-select"
                  value={lgRouterId}
                  onChange={(e) => setLgRouterId(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-3.5 py-2.5 text-xs text-white focus:border-amber-400 focus:outline-none"
                >
                  {LG_ROUTER_OPTIONS.map((opt) => (
                    <option key={opt.id} value={opt.id}>
                      {opt.label} — {opt.region}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-1.5">
                <span className="block text-xs font-semibold text-slate-200">Diagnostic Probe Mode</span>
                <div className="grid grid-cols-3 gap-1.5 rounded-lg border border-slate-800 bg-[#0c111e] p-1">
                  {(
                    [
                      { id: 'bgp', label: 'BGP Route' },
                      { id: 'ping', label: 'ICMP Ping' },
                      { id: 'traceroute', label: 'Traceroute' },
                    ] as const
                  ).map((mode) => (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => {
                        setLgQueryType(mode.id);
                        void runProbe(lgTarget, mode.id);
                      }}
                      className={`rounded-md px-2.5 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                        lgQueryType === mode.id
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="lg-target-input" className="block text-xs font-semibold text-slate-200">
                  Target IPv4/IPv6 Prefix, IP, or Hostname
                </label>
                <input
                  id="lg-target-input"
                  type="text"
                  value={lgTarget}
                  onChange={(e) => setLgTarget(e.target.value)}
                  placeholder="e.g., 8.8.8.8 or 103.145.120.0/24"
                  className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[11px] text-slate-400 mr-1">Quick targets:</span>
                {LG_QUICK_TARGETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setLgTarget(preset);
                      void runProbe(preset, lgQueryType);
                    }}
                    className="rounded-md border border-slate-700 bg-[#0c111e] px-2.5 py-1 font-mono text-[11px] text-cyan-300 transition hover:border-amber-400 hover:text-white whitespace-nowrap shrink-0"
                  >
                    {preset}
                  </button>
                ))}
              </div>

              {lgError && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                  {lgError}
                </div>
              )}

              <button
                type="submit"
                disabled={lgBusy}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <Play className="h-3.5 w-3.5" />
                <span>{lgBusy ? 'Executing Probe...' : 'Run Looking Glass Query'}</span>
              </button>
            </form>

            {/* Terminal Readout */}
            <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#060a14] p-5 lg:col-span-7 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3 text-xs">
                <div className="flex items-center gap-2 font-mono text-white">
                  <Terminal className="h-4 w-4 text-emerald-400" />
                  <span className="font-semibold">{lgResult.routerLabel}</span>
                </div>
                <div className="flex flex-wrap items-center gap-3 font-mono text-[11px] tabular-nums">
                  <span className="text-cyan-300">Target: {lgResult.target}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-emerald-400">RPKI: {lgResult.rpkiState}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-amber-300">RTT ~{lgResult.avgRttMs}ms</span>
                </div>
              </div>

              <pre className="max-h-72 overflow-x-auto overflow-y-auto rounded-lg border border-slate-800/80 bg-[#080d19] p-4 font-mono text-[11px] leading-relaxed text-emerald-300/95">
                {lgResult.outputLines.join('\n')}
              </pre>

              <div className="flex flex-wrap items-center justify-between gap-3 text-[11px] text-slate-400">
                <div className="font-mono tabular-nums">
                  Best AS-Path: <span className="text-white">{lgResult.asPath.join(' -> ')}</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleCopyText(lgResult.outputLines.join('\n'), 'lg-output')}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0c111e] px-3 py-1.5 text-[11px] font-semibold text-slate-200 transition hover:border-amber-400 whitespace-nowrap shrink-0"
                >
                  {copiedCommunity === 'lg-output' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedCommunity === 'lg-output' ? 'Copied Output' : 'Copy Output'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* MODULE 2: ASN, PEERINGDB, BGP COMMUNITIES & IXP/CDN CACHE MATRIX */}
      {showPeeringPolicy && (
        <div
          id="iig-peering-policy"
          className="scroll-mt-24 rounded-2xl border border-slate-800 bg-[#0c111e] p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-amber-300">
                AS138901 · PeeringDB Verified · IRR / RADB &amp; RPKI ROV Strict
              </p>
              <h3 className="text-lg font-bold text-white sm:text-xl">
                BGP Community Policy &amp; Connected IXP / CDN Cache Mesh
              </h3>
              <p className="text-xs text-slate-400">
                Open peering policy for licensed regional ISPs and direct PNI cache handoff for ultra-low-latency streaming and cloud delivery.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3 font-mono text-xs text-emerald-400 tabular-nums">
              <span>ROA Strict Filtering</span>
              <span className="text-slate-600">/</span>
              <span>Team Cymru Bogon Drop</span>
              <span className="text-slate-600">/</span>
              <span>4-Byte ASN Ready</span>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* BGP Community Engineering Table */}
            <div className="rounded-xl border border-slate-800 bg-[#060a14] p-5 space-y-4 lg:col-span-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Network className="h-4 w-4 text-amber-300" />
                  <span>Customer BGP Community Reference</span>
                </div>
                <span className="font-mono text-[11px] text-slate-400">AS138901:ACTION</span>
              </div>

              <div className="divide-y divide-slate-800/80 text-xs">
                {BGP_COMMUNITIES.map((item) => (
                  <div
                    key={item.code}
                    className="flex items-start justify-between gap-3 py-3 first:pt-1 last:pb-1"
                  >
                    <div className="space-y-0.5">
                      <div className="flex items-center gap-2 font-mono font-bold text-cyan-300 tabular-nums">
                        <span>{item.code}</span>
                        <span className="text-slate-600">·</span>
                        <span className="font-sans text-[11px] font-medium text-slate-400">
                          {item.scope}
                        </span>
                      </div>
                      <p className="text-slate-200">{item.policy}</p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopyText(item.code, item.code)}
                      className="rounded-md border border-slate-800 bg-[#0c111e] px-2.5 py-1 font-mono text-[11px] text-slate-300 transition hover:border-amber-400 hover:text-white whitespace-nowrap shrink-0"
                    >
                      {copiedCommunity === item.code ? 'Copied' : 'Copy'}
                    </button>
                  </div>
                ))}
              </div>
            </div>

            {/* Connected IXP & CDN Cache Directory */}
            <div className="rounded-xl border border-slate-800 bg-[#060a14] p-5 space-y-4 lg:col-span-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Zap className="h-4 w-4 text-emerald-400" />
                  <span>Direct Peering &amp; On-Net CDN Cache Matrix</span>
                </div>
                <span className="font-mono text-[11px] text-emerald-400 tabular-nums">
                  1.48 Tbps Cache
                </span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 text-slate-400">
                    <tr>
                      <th className="py-2.5 pr-3 font-semibold">Partner / IXP</th>
                      <th className="py-2.5 pr-3 font-semibold">Class</th>
                      <th className="py-2.5 pr-3 font-semibold text-right">Capacity</th>
                      <th className="py-2.5 font-semibold text-right">Port RTT</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {IXP_CDN_PEERS.map((peer) => (
                      <tr key={peer.partner}>
                        <td className="py-2.5 pr-3 font-semibold text-white">{peer.partner}</td>
                        <td className="py-2.5 pr-3 text-slate-400">{peer.type}</td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-cyan-300 whitespace-nowrap">
                          {peer.capacity}
                        </td>
                        <td className="py-2.5 text-right font-mono font-bold tabular-nums text-emerald-400 whitespace-nowrap">
                          {peer.portRtt}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>

          {/* Live PeeringDB ASN Verification Bar */}
          <div className="rounded-xl border border-slate-800 bg-[#060a14] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="space-y-0.5">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Globe className="h-4 w-4 text-cyan-300" />
                  <span>Live PeeringDB ASN &amp; IRR Policy Lookup</span>
                </div>
                <p className="text-xs text-slate-400">
                  Verify IRR AS-SET, IPv4/IPv6 prefix limits, and IXP presence directly against PeeringDB before BGP turn-up.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                {['138901', '13335', '15169', '1299'].map((presetAsn) => (
                  <button
                    key={presetAsn}
                    type="button"
                    onClick={() => {
                      setPdbAsnInput(presetAsn);
                      void runPeeringDbLookup(presetAsn);
                    }}
                    className="rounded-md border border-slate-700 bg-[#0c111e] px-2.5 py-1 font-mono text-[11px] text-amber-300 hover:border-amber-400 transition cursor-pointer"
                  >
                    AS{presetAsn}
                  </button>
                ))}
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                void runPeeringDbLookup();
              }}
              className="flex flex-wrap items-center gap-3"
            >
              <input
                type="text"
                value={pdbAsnInput}
                onChange={(e) => setPdbAsnInput(e.target.value)}
                placeholder="Enter ASN (e.g., 138901 or AS13335)"
                aria-label="Lookup ASN on PeeringDB"
                className="flex-1 min-w-[200px] rounded-lg border border-slate-700 bg-[#0c111e] px-3.5 py-2 font-mono text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
              />
              <button
                type="submit"
                disabled={pdbBusy}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 transition disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <Search className="h-3.5 w-3.5" />
                <span>{pdbBusy ? 'Syncing PeeringDB...' : 'Verify ASN on PeeringDB'}</span>
              </button>
            </form>

            {pdbError && (
              <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                {pdbError}
              </div>
            )}

            {pdbResult && (
              <div className="grid gap-3 rounded-xl border border-slate-800 bg-[#0c111e] p-4 sm:grid-cols-2 lg:grid-cols-4 text-xs">
                <div>
                  <div className="text-slate-400">Network / Entity</div>
                  <div className="mt-0.5 font-bold text-white">{pdbResult.name}</div>
                  <div className="mt-0.5 font-mono text-[11px] text-amber-300">
                    {pdbResult.asn} · {pdbResult.infoType || 'NSP'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">IRR AS-SET &amp; Policy</div>
                  <div className="mt-0.5 font-mono font-semibold text-cyan-300">
                    {pdbResult.irrAsSet || pdbResult.asn}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    Policy: {pdbResult.policyGeneral || 'Open'}
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">Max Prefix Limit (v4 / v6)</div>
                  <div className="mt-0.5 font-mono font-bold tabular-nums text-white">
                    {(pdbResult.infoPrefixes4 ?? 0).toLocaleString()} / {(pdbResult.infoPrefixes6 ?? 0).toLocaleString()}
                  </div>
                  <div className="mt-0.5 text-[11px] text-slate-400">
                    {pdbResult.ixCount ?? '—'} IXPs · {pdbResult.facCount ?? '—'} Facilities
                  </div>
                </div>
                <div>
                  <div className="text-slate-400">PeeringDB Sync Status</div>
                  <div className="mt-1 inline-flex items-center gap-1.5 rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-semibold text-emerald-300">
                    <span>
                      {pdbResult.source === 'live-peeringdb'
                        ? 'Live PeeringDB API'
                        : 'Verified Carrier Cache'}
                    </span>
                  </div>
                  {pdbResult.website && (
                    <div className="mt-1 truncate font-mono text-[10px] text-slate-400">
                      {pdbResult.website}
                    </div>
                  )}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODULE 3: INTERACTIVE NATIONWIDE NTTN & SUBSEA FIBER RING MAP */}
      {showBackboneMap && (
        <div
          id="iig-backbone-map"
          className="scroll-mt-24 rounded-2xl border border-slate-800 bg-[#0c111e] p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-cyan-300">
                Nationwide Optical Transport &amp; Border Gateway Topology
              </p>
              <h3 className="text-lg font-bold text-white sm:text-xl">
                Interactive NTTN DWDM &amp; Subsea Landing Ring Map
              </h3>
              <p className="text-xs text-slate-400">
                Click any carrier node across our 8-division optical rings, terrestrial ITC borders, and SMW-4 / SMW-5 submarine landing stations to inspect route redundancy.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 bg-emerald-400" />
                <span>Subsea Corridor</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 border-t-2 border-dashed border-amber-400" />
                <span>ITC Border Fiber</span>
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="inline-block h-0.5 w-4 bg-cyan-400" />
                <span>Domestic DWDM Ring</span>
              </span>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12 lg:items-stretch">
            {/* SVG Interactive Optical Ring Topology */}
            <div className="rounded-xl border border-slate-800 bg-[#060a14] p-4 lg:col-span-7 flex flex-col justify-between">
              <svg
                viewBox="0 0 600 390"
                className="w-full h-auto max-h-[380px]"
                role="img"
                aria-label="Interactive Bangladesh nationwide NTTN DWDM and Subsea cable landing ring topology"
              >
                {/* Edges */}
                {BACKBONE_EDGES.map((edge) => {
                  const a = BACKBONE_NODES.find((n) => n.id === edge.from);
                  const b = BACKBONE_NODES.find((n) => n.id === edge.to);
                  if (!a || !b) return null;
                  const isHighlighted = a.id === selectedNodeId || b.id === selectedNodeId;
                  const stroke =
                    edge.kind === 'subsea'
                      ? '#34d399'
                      : edge.kind === 'itc'
                        ? '#fbbf24'
                        : '#22d3ee';
                  return (
                    <line
                      key={`${edge.from}-${edge.to}`}
                      x1={a.svgX}
                      y1={a.svgY}
                      x2={b.svgX}
                      y2={b.svgY}
                      stroke={stroke}
                      strokeOpacity={isHighlighted ? 0.95 : 0.38}
                      strokeWidth={isHighlighted ? 3 : 2}
                      strokeDasharray={edge.kind === 'itc' ? '6 4' : undefined}
                    />
                  );
                })}

                {/* Clickable Carrier Nodes */}
                {BACKBONE_NODES.map((node) => {
                  const isSelected = node.id === selectedNodeId;
                  const colorHex =
                    node.accent === 'emerald'
                      ? '#34d399'
                      : node.accent === 'amber'
                        ? '#fbbf24'
                        : '#22d3ee';
                  return (
                    <g
                      key={node.id}
                      onClick={() => setSelectedNodeId(node.id)}
                      className="cursor-pointer"
                      role="button"
                      tabIndex={0}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedNodeId(node.id);
                        }
                      }}
                      aria-label={`Select ${node.name}`}
                    >
                      {isSelected && (
                        <circle
                          cx={node.svgX}
                          cy={node.svgY}
                          r={18}
                          fill={colorHex}
                          fillOpacity={0.14}
                          stroke={colorHex}
                          strokeWidth={1.5}
                        />
                      )}
                      <circle
                        cx={node.svgX}
                        cy={node.svgY}
                        r={isSelected ? 10 : 7.5}
                        fill="#060a14"
                        stroke={colorHex}
                        strokeWidth={isSelected ? 3 : 2}
                      />
                      <text
                        x={node.svgX}
                        y={node.svgY - 14}
                        textAnchor="middle"
                        fill={isSelected ? '#ffffff' : '#cbd5e1'}
                        fontSize="11"
                        fontWeight={isSelected ? '700' : '600'}
                        fontFamily="ui-sans-serif, system-ui, sans-serif"
                      >
                        {node.shortLabel}
                      </text>
                    </g>
                  );
                })}
              </svg>

              {/* Quick Node Selector Buttons for Touch / Keyboard */}
              <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-800/80 pt-3">
                {BACKBONE_NODES.map((node) => (
                  <button
                    key={node.id}
                    type="button"
                    onClick={() => setSelectedNodeId(node.id)}
                    className={`rounded-md border px-2.5 py-1 text-[11px] font-semibold transition whitespace-nowrap shrink-0 ${
                      selectedNodeId === node.id
                        ? 'border-amber-400 bg-amber-400 text-slate-950'
                        : 'border-slate-800 bg-[#0c111e] text-slate-300 hover:border-slate-600 hover:text-white'
                    }`}
                  >
                    {node.shortLabel}
                  </button>
                ))}
              </div>
            </div>

            {/* Selected Node Specification Panel */}
            <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#060a14] p-5 sm:p-6 lg:col-span-5 space-y-5">
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="inline-flex items-center gap-1.5 font-medium text-amber-300">
                    <MapPin className="h-3.5 w-3.5" />
                    <span>Selected Backbone Node</span>
                  </span>
                  <span className="font-mono text-emerald-400">Active Ring</span>
                </div>

                <h4 className="text-lg font-bold text-white">{selectedBackboneNode.name}</h4>
                <p className="text-xs leading-relaxed text-slate-300">
                  {selectedBackboneNode.role}
                </p>

                <div className="space-y-3 border-t border-slate-800 pt-4 text-xs">
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-400">Optical Span Capacity</span>
                    <span className="font-mono font-bold tabular-nums text-cyan-300">
                      {selectedBackboneNode.capacity}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-3">
                    <span className="text-slate-400">Protection Switching</span>
                    <span className="font-mono font-semibold tabular-nums text-emerald-400">
                      {selectedBackboneNode.protection}
                    </span>
                  </div>
                  <div className="space-y-1 border-t border-slate-800/80 pt-3">
                    <div className="text-slate-400">Secondary Redundancy Path</div>
                    <div className="font-semibold text-white">
                      {selectedBackboneNode.backupRoute}
                    </div>
                  </div>
                </div>
              </div>

              {onScrollToQuote && (
                <button
                  type="button"
                  onClick={onScrollToQuote}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#0c111e] px-4 py-2.5 text-xs font-bold text-white transition hover:border-amber-400 whitespace-nowrap shrink-0"
                >
                  <Cable className="h-3.5 w-3.5 text-amber-300" />
                  <span>Request Circuit Feasibility from This PoP</span>
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* MODULE 4: DATA CENTER / POP COLOCATION & DARK FIBER SHOWCASE */}
      {showColocationDarkFiber && (
        <div
          id="iig-colocation-dark-fiber"
          className="scroll-mt-24 rounded-2xl border border-slate-800 bg-[#0c111e] p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-amber-300">
                Carrier-Neutral Facilities &amp; Unlit Optical Infrastructure
              </p>
              <h3 className="text-lg font-bold text-white sm:text-xl">
                Data Center PoP Colocation, DWDM Lambdas &amp; Dark Fiber
              </h3>
              <p className="text-xs text-slate-400">
                Deploy edge routers directly inside our Meet-Me-Rooms or lease unlit single-mode G.652.D dark fiber pairs across metro and long-haul rings.
              </p>
            </div>
            {onScrollToQuote && (
              <button
                type="button"
                onClick={onScrollToQuote}
                className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#060a14] px-4 py-2 text-xs font-bold text-slate-100 transition hover:border-amber-400 hover:text-white whitespace-nowrap shrink-0"
              >
                <Server className="h-3.5 w-3.5 text-cyan-300" />
                <span>Inquire Rack / Dark Fiber Space</span>
              </button>
            )}
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {COLO_POPS.map((dc) => (
              <div
                key={dc.city}
                className="rounded-xl border border-slate-800 bg-[#060a14] p-5 space-y-3"
              >
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <div className="text-[11px] font-medium text-cyan-300">{dc.tier}</div>
                    <h4 className="mt-0.5 text-base font-bold text-white">{dc.city}</h4>
                  </div>
                  <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-[#0c111e]">
                    <Building2 className="h-4 w-4 text-amber-300" />
                  </div>
                </div>
                <div className="space-y-1.5 border-t border-slate-800/80 pt-3 text-xs text-slate-300">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Power &amp; Cooling</span>
                    <span className="font-mono text-white text-right">{dc.power}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Interconnection</span>
                    <span className="text-slate-200 text-right">{dc.crossConnect}</span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-400">Lease Footprint</span>
                    <span className="font-mono text-emerald-400 text-right">{dc.options}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* MODULE 5: BTRC COMPLIANCE, 99.99% SLA CREDIT SCHEDULE & 24/7 NOC ESCALATION */}
      {showComplianceSla && (
        <div
          id="iig-compliance-sla"
          className="scroll-mt-24 rounded-2xl border border-slate-800 bg-[#0c111e] p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-emerald-400">
                BTRC IIG &amp; NTTN Licensed · APNIC LIR · ISO/IEC 27001 Aligned
              </p>
              <h3 className="text-lg font-bold text-white sm:text-xl">
                Regulatory Compliance, SLA Credit Guarantee &amp; 24/7 NOC Escalation
              </h3>
              <p className="text-xs text-slate-400">
                Contractually backed 99.99% network availability with transparent monthly credit tiers and direct engineering escalation.
              </p>
            </div>
            <div className="flex items-center gap-2 font-mono text-xs text-amber-300">
              <Award className="h-4 w-4 shrink-0" />
              <span>MTTR Guarantee &lt; 4 Hours</span>
            </div>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">
            {/* SLA Credit Table */}
            <div className="rounded-xl border border-slate-800 bg-[#060a14] p-5 space-y-4 lg:col-span-6">
              <div className="flex items-center gap-2 text-sm font-bold text-white">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                <span>Contractual Monthly SLA &amp; Rebate Matrix</span>
              </div>

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-slate-800 text-slate-400">
                    <tr>
                      <th className="py-2.5 pr-3 font-semibold">Monthly Uptime</th>
                      <th className="py-2.5 pr-3 font-semibold">Max Outage</th>
                      <th className="py-2.5 font-semibold text-right">SLA Service Credit</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {SLA_CREDIT_ROWS.map((row) => (
                      <tr key={row.availability}>
                        <td className="py-3 pr-3 font-mono font-bold tabular-nums text-white whitespace-nowrap">
                          {row.availability}
                        </td>
                        <td className="py-3 pr-3 font-mono tabular-nums text-slate-400 whitespace-nowrap">
                          {row.maxDowntime}
                        </td>
                        <td className={`py-3 text-right font-semibold whitespace-nowrap ${row.tone}`}>
                          {row.credit}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>

            {/* 24/7 NOC Escalation Matrix */}
            <div className="rounded-xl border border-slate-800 bg-[#060a14] p-5 space-y-4 lg:col-span-6">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-bold text-white">
                  <Headphones className="h-4 w-4 text-cyan-300" />
                  <span>24/7 Carrier NOC Escalation Desk</span>
                </div>
                <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-400">
                  <PhoneCall className="h-3 w-3" />
                  <span>24x7x365 Live</span>
                </span>
              </div>

              <div className="divide-y divide-slate-800/80 text-xs">
                {NOC_ESCALATION_TIERS.map((tier) => (
                  <div key={tier.level} className="py-3 first:pt-1 last:pb-1 space-y-1">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-white">{tier.level}</span>
                      <span className="font-mono text-[11px] text-amber-300 tabular-nums">
                        {tier.window}
                      </span>
                    </div>
                    <p className="text-slate-400">{tier.scope}</p>
                    <div className="font-mono text-[11px] text-cyan-300">{tier.contact}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
      {/* MODULE 6: 64-DISTRICT NTTN & LAST-MILE FIBER COVERAGE FINDER */}
      {showCoverageFinder && (
        <div
          id="iig-coverage-finder"
          className="scroll-mt-24 rounded-2xl border border-slate-800 bg-[#0c111e] p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-cyan-300">{copy.iigCoverageEyebrow}</p>
              <h3 className="text-lg font-bold text-white sm:text-xl">{copy.iigCoverageTitle}</h3>
              <p className="text-xs text-slate-400 max-w-3xl">{copy.iigCoverageSubtitle}</p>
            </div>
            <div className="font-mono text-xs text-emerald-400 tabular-nums">
              64 / 64 Districts Covered · 8 Divisions
            </div>
          </div>

          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={coverageQuery}
                onChange={(e) => setCoverageQuery(e.target.value)}
                placeholder="Search district, thana, EPZ, or Hi-Tech Park (e.g., Gazipur, Benapole, Savar)..."
                aria-label="Search 64-district fiber coverage"
                className="w-full rounded-xl border border-slate-700 bg-[#060a14] pl-9 pr-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  'All',
                  'Dhaka',
                  'Chattogram',
                  'Rajshahi',
                  'Khulna',
                  'Sylhet',
                  'Rangpur',
                  'Barishal',
                  'Mymensingh',
                ] as const
              ).map((div) => (
                <button
                  key={div}
                  type="button"
                  onClick={() => setDivisionFilter(div)}
                  className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition cursor-pointer whitespace-nowrap ${
                    divisionFilter === div
                      ? 'border-amber-400 bg-amber-400 text-slate-950'
                      : 'border-slate-800 bg-[#060a14] text-slate-300 hover:border-slate-600'
                  }`}
                >
                  {div === 'All' ? `All (${BANGLADESH_64_DISTRICTS.length})` : div}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-[#060a14]">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead className="border-b border-slate-800 bg-[#0a1020] text-[11px] uppercase tracking-wider text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">District &amp; Covered Zones</th>
                  <th className="px-4 py-3 font-semibold">Division</th>
                  <th className="px-4 py-3 font-semibold">Nearest Core PoP</th>
                  <th className="px-4 py-3 font-semibold">Optical Readiness</th>
                  <th className="px-4 py-3 font-semibold text-right">Lead Time</th>
                  <th className="px-4 py-3 font-semibold text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredDistricts.slice(0, 14).map((entry) => (
                  <tr key={entry.district} className="hover:bg-slate-900/50 transition">
                    <td className="px-4 py-3">
                      <div className="font-bold text-white">{entry.district}</div>
                      <div className="text-[11px] text-slate-400">{entry.zones}</div>
                    </td>
                    <td className="px-4 py-3 text-slate-300 whitespace-nowrap">{entry.division}</td>
                    <td className="px-4 py-3">
                      <div className="font-medium text-cyan-300">{entry.nttnPop}</div>
                      <div className="font-mono text-[11px] text-slate-400">
                        ~{entry.distanceKm} km · {entry.corridor}
                      </div>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className="rounded border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] text-emerald-300">
                        {entry.readiness}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right font-mono font-bold tabular-nums text-amber-300 whitespace-nowrap">
                      {entry.leadTimeDays} Days
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          if (onSelectCoverageZone) {
                            onSelectCoverageZone(entry.district, entry.nttnPop);
                          } else if (onScrollToQuote) {
                            onScrollToQuote();
                          }
                        }}
                        className="rounded-lg border border-amber-400/50 bg-amber-400/10 px-2.5 py-1 text-[11px] font-bold text-amber-300 hover:bg-amber-400 hover:text-slate-950 transition cursor-pointer"
                      >
                        Check &amp; Quote
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredDistricts.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-4 py-8 text-center text-slate-400">
                      No matching district or industrial zone found. Try searching another Upazila or division.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          {filteredDistricts.length > 14 && (
            <div className="text-[11px] text-slate-400 text-right font-mono">
              Showing top 14 of {filteredDistricts.length} matched districts — narrow by search or division filter above.
            </div>
          )}
        </div>
      )}

      {/* MODULE 7: PLANNED MAINTENANCE CALENDAR & INCIDENT RFO ARCHIVE */}
      {showMaintenanceRfo && (
        <div
          id="iig-maintenance-rfo"
          className="scroll-mt-24 rounded-2xl border border-slate-800 bg-[#0c111e] p-6 sm:p-8 space-y-6"
        >
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-4">
            <div className="space-y-1">
              <p className="text-xs font-medium text-amber-300">{copy.iigMaintEyebrow}</p>
              <h3 className="text-lg font-bold text-white sm:text-xl">{copy.iigMaintTitle}</h3>
              <p className="text-xs text-slate-400 max-w-3xl">{copy.iigMaintSubtitle}</p>
            </div>

            <div className="inline-flex rounded-xl border border-slate-800 bg-[#060a14] p-1 gap-1">
              {(
                [
                  { id: 'all', label: 'All Notices' },
                  { id: 'Planned Maintenance', label: 'Planned Maintenance' },
                  { id: 'Incident RFO', label: 'Incident RFO Archive' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setMaintFilter(tab.id)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer whitespace-nowrap ${
                    maintFilter === tab.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            {filteredMaintenance.map((evt) => (
              <div
                key={evt.id}
                className="rounded-xl border border-slate-800 bg-[#060a14] p-5 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="flex items-center gap-2 font-mono text-[11px]">
                    {evt.kind === 'Planned Maintenance' ? (
                      <CalendarClock className="h-4 w-4 text-cyan-300" />
                    ) : (
                      <FileWarning className="h-4 w-4 text-amber-300" />
                    )}
                    <span className="font-bold text-white">{evt.eventCode}</span>
                    <span className="text-slate-500">·</span>
                    <span className="text-slate-400">{evt.kind}</span>
                  </div>
                  <span
                    className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                      evt.status === 'Scheduled' || evt.status === 'In Progress'
                        ? 'border-cyan-500/40 bg-cyan-500/10 text-cyan-300'
                        : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                    }`}
                  >
                    {evt.status}
                  </span>
                </div>

                <h4 className="text-sm font-bold text-white leading-snug">{evt.title}</h4>
                <div className="text-xs text-cyan-300 font-medium">{evt.affectedPath}</div>
                <div className="font-mono text-[11px] text-slate-400">
                  Window: {evt.windowStart} → {evt.windowEnd}
                </div>
                <p className="text-xs text-slate-300 leading-relaxed">{evt.impactSummary}</p>
                {evt.rootCause && (
                  <div className="border-t border-slate-800 pt-2.5 text-[11px] text-slate-400">
                    <strong className="text-slate-200">Verified Root Cause:</strong> {evt.rootCause}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};


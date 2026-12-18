import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRightLeft,
  Check,
  CheckCircle2,
  Copy,
  Download,
  Edit3,
  Globe,
  History,
  Network,
  Play,
  Plus,
  RefreshCw,
  Router,
  Search,
  ShieldAlert,
  ShieldCheck,
  Terminal,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { MikrotikRouter } from '../types';

export type BgpPeerCategory =
  | 'IIG Transit'
  | 'BDIX Peering'
  | 'CDN Cache'
  | 'Sub-ISP Customer';

export type BgpSessionState = 'Established' | 'Drained' | 'Idle';
export type BgpTab = 'sessions' | 'looking-glass' | 'config-rtbh' | 'audit';
export type ConfigVendorTarget = 'mikrotik-v7' | 'frr';
export type LookingGlassQueryType = 'best-path' | 'rpki-check' | 'community-trace';

export interface BgpPeerSession {
  id: string;
  peerName: string;
  category: BgpPeerCategory;
  peerAsn: number;
  peerIp: string;
  localRouter: string;
  localInterface: string;
  addressFamily: 'IPv4' | 'IPv6' | 'Dual-Stack';
  localPref: number;
  defaultLocalPref: number;
  asPrependOut: number;
  med: number;
  maxPrefixLimit: number;
  receivedPrefixes: number;
  advertisedPrefixes: number;
  currentThroughputGbps: number;
  capacityGbps: number;
  state: BgpSessionState;
  rpkiValidation: 'Valid' | 'NotFound' | 'Strict-Drop-Invalid';
  communityTag: string;
  notes: string;
  updatedAt: string;
}

export interface RtbhBlackholeEntry {
  id: string;
  prefix: string;
  community: string;
  reason: string;
  durationLabel: string;
  activatedAt: string;
  active: boolean;
}

export interface BgpAuditEntry {
  id: string;
  timestamp: string;
  actorAction: string;
  target: string;
  summary: string;
}

interface BgpPersistedState {
  localAsn: number;
  ownPrefixes: string[];
  peers: BgpPeerSession[];
  blackholes: RtbhBlackholeEntry[];
  auditLogs: BgpAuditEntry[];
}

interface BgpPeeringFailoverModuleProps {
  routers?: MikrotikRouter[];
  companyName?: string;
  onNotify?: (msg: string, tone?: 'success' | 'error') => void;
}

const STORAGE_KEY = 'fibercore_bgp_peering_orchestrator_v1';

const PEER_CATEGORIES: BgpPeerCategory[] = [
  'IIG Transit',
  'BDIX Peering',
  'CDN Cache',
  'Sub-ISP Customer',
];

const QUICK_LG_PREFIXES = [
  { prefix: '8.8.8.8/32', label: 'Google DNS (GGC)' },
  { prefix: '157.240.0.0/16', label: 'Meta / Facebook (FNA)' },
  { prefix: '103.4.145.0/24', label: 'BDIX Local Peer' },
  { prefix: '1.1.1.1/32', label: 'Cloudflare Anycast' },
  { prefix: '103.148.220.0/22', label: 'Own Announced /22' },
];

function createInitialState(): BgpPersistedState {
  const nowIso = new Date().toISOString();
  return {
    localAsn: 138942,
    ownPrefixes: ['103.148.220.0/24', '103.148.221.0/24', '103.148.222.0/23', '2406:d400::/32'],
    peers: [
      {
        id: 'bgp-01',
        peerName: 'BSCCL SEA-ME-WE-5 Primary IIG',
        category: 'IIG Transit',
        peerAsn: 132602,
        peerIp: '103.248.12.1',
        localRouter: 'Core-CCR2216-Dhaka',
        localInterface: 'sfp28-1-BSCCL-100G',
        addressFamily: 'Dual-Stack',
        localPref: 220,
        defaultLocalPref: 220,
        asPrependOut: 0,
        med: 10,
        maxPrefixLimit: 1100000,
        receivedPrefixes: 964210,
        advertisedPrefixes: 4,
        currentThroughputGbps: 6.4,
        capacityGbps: 10,
        state: 'Established',
        rpkiValidation: 'Strict-Drop-Invalid',
        communityTag: '132602:100',
        notes: 'Primary international submarine IIG transit (Coxs Bazar path)',
        updatedAt: nowIso,
      },
      {
        id: 'bgp-02',
        peerName: 'Summit Communications ITC / IIG Backup',
        category: 'IIG Transit',
        peerAsn: 58715,
        peerIp: '103.112.40.17',
        localRouter: 'Core-CCR2216-Dhaka',
        localInterface: 'sfp28-2-SUMMIT-40G',
        addressFamily: 'Dual-Stack',
        localPref: 160,
        defaultLocalPref: 160,
        asPrependOut: 1,
        med: 25,
        maxPrefixLimit: 1100000,
        receivedPrefixes: 958420,
        advertisedPrefixes: 4,
        currentThroughputGbps: 2.1,
        capacityGbps: 10,
        state: 'Established',
        rpkiValidation: 'Strict-Drop-Invalid',
        communityTag: '58715:200',
        notes: 'Secondary terrestrial ITC + submarine IIG failover path',
        updatedAt: nowIso,
      },
      {
        id: 'bgp-03',
        peerName: 'BDIX Dhaka Route-Server (RS1)',
        category: 'BDIX Peering',
        peerAsn: 38193,
        peerIp: '103.16.74.254',
        localRouter: 'Core-CCR2216-Dhaka',
        localInterface: 'vlan401-BDIX-IXP',
        addressFamily: 'Dual-Stack',
        localPref: 320,
        defaultLocalPref: 320,
        asPrependOut: 0,
        med: 0,
        maxPrefixLimit: 25000,
        receivedPrefixes: 8420,
        advertisedPrefixes: 4,
        currentThroughputGbps: 7.8,
        capacityGbps: 20,
        state: 'Established',
        rpkiValidation: 'Valid',
        communityTag: '38193:1000',
        notes: 'Local Bangladesh Internet Exchange peering (0ms domestic offload)',
        updatedAt: nowIso,
      },
      {
        id: 'bgp-04',
        peerName: 'Google Global Cache (GGC Edge Node)',
        category: 'CDN Cache',
        peerAsn: 15169,
        peerIp: '103.148.220.250',
        localRouter: 'Core-CCR2216-Dhaka',
        localInterface: 'sfp28-5-GGC-25G',
        addressFamily: 'Dual-Stack',
        localPref: 350,
        defaultLocalPref: 350,
        asPrependOut: 0,
        med: 0,
        maxPrefixLimit: 5000,
        receivedPrefixes: 1120,
        advertisedPrefixes: 4,
        currentThroughputGbps: 11.2,
        capacityGbps: 25,
        state: 'Established',
        rpkiValidation: 'Valid',
        communityTag: '15169:900',
        notes: 'On-net GGC cache serving YouTube, Play Store & Google Workspace',
        updatedAt: nowIso,
      },
      {
        id: 'bgp-05',
        peerName: 'Meta / Facebook Network Appliance (FNA)',
        category: 'CDN Cache',
        peerAsn: 32934,
        peerIp: '103.148.220.252',
        localRouter: 'Core-CCR2216-Dhaka',
        localInterface: 'sfp28-6-FNA-25G',
        addressFamily: 'Dual-Stack',
        localPref: 350,
        defaultLocalPref: 350,
        asPrependOut: 0,
        med: 0,
        maxPrefixLimit: 5000,
        receivedPrefixes: 890,
        advertisedPrefixes: 4,
        currentThroughputGbps: 8.6,
        capacityGbps: 25,
        state: 'Established',
        rpkiValidation: 'Valid',
        communityTag: '32934:900',
        notes: 'On-net FNA cluster serving Facebook, Instagram Reels & WhatsApp media',
        updatedAt: nowIso,
      },
      {
        id: 'bgp-06',
        peerName: 'SpeedWave Broadband (Wholesale Sub-ISP)',
        category: 'Sub-ISP Customer',
        peerAsn: 141892,
        peerIp: '103.148.223.14',
        localRouter: 'Core-CCR2116-Uttara',
        localInterface: 'vlan2104-SUBISP-SW',
        addressFamily: 'IPv4',
        localPref: 400,
        defaultLocalPref: 400,
        asPrependOut: 0,
        med: 5,
        maxPrefixLimit: 100,
        receivedPrefixes: 2,
        advertisedPrefixes: 964210,
        currentThroughputGbps: 1.9,
        capacityGbps: 10,
        state: 'Established',
        rpkiValidation: 'Valid',
        communityTag: '138942:5001',
        notes: 'Full-table eBGP wholesale sub-ISP customer (Mirpur/Pallabi)',
        updatedAt: nowIso,
      },
    ],
    blackholes: [
      {
        id: 'rtbh-01',
        prefix: '103.148.221.84/32',
        community: '65535:666',
        reason: '18.4 Gbps UDP/NTP reflection flood targeting gaming VPS',
        durationLabel: '4 Hours',
        activatedAt: nowIso,
        active: true,
      },
    ],
    auditLogs: [
      {
        id: 'bgp-aud-1',
        timestamp: nowIso,
        actorAction: 'RPKI ROV Enforced',
        target: 'All IIG Transit Peers',
        summary: 'Enabled strict RPKI Invalid drop policy on BSCCL (AS132602) and Summit (AS58715).',
      },
      {
        id: 'bgp-aud-2',
        timestamp: nowIso,
        actorAction: 'RTBH Activated',
        target: '103.148.221.84/32',
        summary: 'Advertised RFC 7999 blackhole community 65535:666 to upstream IIG peers.',
      },
    ],
  };
}

function loadState(): BgpPersistedState {
  if (typeof window === 'undefined') return createInitialState();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return createInitialState();
    const parsed = JSON.parse(raw) as Partial<BgpPersistedState>;
    if (!Array.isArray(parsed.peers) || parsed.peers.length === 0) return createInitialState();
    return {
      localAsn: Number(parsed.localAsn) || 138942,
      ownPrefixes: Array.isArray(parsed.ownPrefixes)
        ? parsed.ownPrefixes
        : ['103.148.220.0/24', '103.148.221.0/24'],
      peers: parsed.peers,
      blackholes: Array.isArray(parsed.blackholes) ? parsed.blackholes : [],
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : [],
    };
  } catch {
    return createInitialState();
  }
}

export const BgpPeeringFailoverModule: React.FC<BgpPeeringFailoverModuleProps> = ({
  routers = [],
  companyName = 'Alo Communications',
  onNotify,
}) => {
  const [state, setState] = useState<BgpPersistedState>(() => loadState());
  const [activeTab, setActiveTab] = useState<BgpTab>('sessions');

  // Session Filters
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<BgpPeerCategory | 'ALL'>('ALL');

  // Add / Edit Peer Modal
  const [peerModalOpen, setPeerModalOpen] = useState(false);
  const [editingPeer, setEditingPeer] = useState<BgpPeerSession | null>(null);
  const [formName, setFormName] = useState('');
  const [formCategory, setFormCategory] = useState<BgpPeerCategory>('IIG Transit');
  const [formAsn, setFormAsn] = useState('132602');
  const [formPeerIp, setFormPeerIp] = useState('');
  const [formRouter, setFormRouter] = useState('Core-CCR2216-Dhaka');
  const [formInterface, setFormInterface] = useState('sfp28-3-UPSTREAM');
  const [formAf, setFormAf] = useState<'IPv4' | 'IPv6' | 'Dual-Stack'>('Dual-Stack');
  const [formLocalPref, setFormLocalPref] = useState('200');
  const [formPrepend, setFormPrepend] = useState('0');
  const [formMaxPrefix, setFormMaxPrefix] = useState('1000000');
  const [formCapacityGbps, setFormCapacityGbps] = useState('10');
  const [formCommunity, setFormCommunity] = useState('138942:100');
  const [formNotes, setFormNotes] = useState('');

  // Looking Glass state
  const [lgRouter, setLgRouter] = useState<string>('Core-CCR2216-Dhaka');
  const [lgQueryType, setLgQueryType] = useState<LookingGlassQueryType>('best-path');
  const [lgPrefixInput, setLgPrefixInput] = useState<string>('8.8.8.8/32');
  const [lgExecutedPrefix, setLgExecutedPrefix] = useState<string>('8.8.8.8/32');
  const [lgRunCount, setLgRunCount] = useState<number>(1);

  // RTBH & Script Generator state
  const [configVendor, setConfigVendor] = useState<ConfigVendorTarget>('mikrotik-v7');
  const [rtbhPrefix, setRtbhPrefix] = useState('');
  const [rtbhCommunity, setRtbhCommunity] = useState('65535:666');
  const [rtbhDuration, setRtbhDuration] = useState('4 Hours');
  const [rtbhReason, setRtbhReason] = useState('Volumetric UDP amplification DDoS mitigation');
  const [copiedScript, setCopiedScript] = useState(false);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore storage errors
    }
  }, [state]);

  const routerOptions = useMemo(() => {
    const names = new Set<string>([
      'Core-CCR2216-Dhaka',
      'Core-CCR2116-Uttara',
      'Core-CCR2116-CTG',
    ]);
    routers.forEach((r) => {
      if (r.name) names.add(r.name);
    });
    state.peers.forEach((p) => {
      if (p.localRouter) names.add(p.localRouter);
    });
    return Array.from(names);
  }, [routers, state.peers]);

  const summary = useMemo(() => {
    const established = state.peers.filter((p) => p.state === 'Established').length;
    const drained = state.peers.filter((p) => p.state === 'Drained').length;
    const totalReceived = state.peers
      .filter((p) => p.state !== 'Idle')
      .reduce((max, p) => Math.max(max, p.receivedPrefixes), 0);
    const totalTrafficGbps = state.peers.reduce((sum, p) => sum + p.currentThroughputGbps, 0);
    const iigPeers = state.peers.filter((p) => p.category === 'IIG Transit');
    const drainedIig = iigPeers.some((p) => p.state === 'Drained' || p.state === 'Idle');
    const activeBlackholes = state.blackholes.filter((b) => b.active).length;

    return {
      totalPeers: state.peers.length,
      established,
      drained,
      totalReceived,
      totalTrafficGbps,
      failoverStatus: drainedIig ? 'Failover Rerouted' : 'Primary Balanced',
      activeBlackholes,
    };
  }, [state.peers, state.blackholes]);

  const filteredPeers = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return state.peers.filter((p) => {
      if (categoryFilter !== 'ALL' && p.category !== categoryFilter) return false;
      if (q) {
        const hay =
          `${p.peerName} AS${p.peerAsn} ${p.peerIp} ${p.localRouter} ${p.localInterface} ${p.category} ${p.communityTag}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [state.peers, searchQuery, categoryFilter]);

  const appendAudit = (
    prev: BgpPersistedState,
    actorAction: string,
    target: string,
    summaryText: string
  ): BgpAuditEntry[] => [
    {
      id: `bgp-aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      timestamp: new Date().toISOString(),
      actorAction,
      target,
      summary: summaryText,
    },
    ...prev.auditLogs.slice(0, 149),
  ];

  const handleToggleDrainPeer = (peer: BgpPeerSession) => {
    const isCurrentlyDrained = peer.state === 'Drained';

    setState((prev) => {
      const siblingHealthy = prev.peers.filter(
        (p) => p.id !== peer.id && p.category === peer.category && p.state === 'Established'
      );
      const shiftLoad = !isCurrentlyDrained ? peer.currentThroughputGbps : 0;
      const perSiblingAdd =
        siblingHealthy.length > 0 ? Number((shiftLoad / siblingHealthy.length).toFixed(2)) : 0;

      const updatedPeers = prev.peers.map((p) => {
        if (p.id === peer.id) {
          if (isCurrentlyDrained) {
            return {
              ...p,
              state: 'Established' as BgpSessionState,
              localPref: p.defaultLocalPref,
              asPrependOut: p.category === 'IIG Transit' && p.defaultLocalPref < 200 ? 1 : 0,
              currentThroughputGbps: Math.max(1.2, Number((p.capacityGbps * 0.45).toFixed(1))),
              updatedAt: new Date().toISOString(),
            };
          }
          return {
            ...p,
            state: 'Drained' as BgpSessionState,
            localPref: 50,
            asPrependOut: 3,
            currentThroughputGbps: 0.1,
            updatedAt: new Date().toISOString(),
          };
        }
        if (!isCurrentlyDrained && siblingHealthy.some((s) => s.id === p.id)) {
          return {
            ...p,
            currentThroughputGbps: Number(
              Math.min(p.capacityGbps * 0.96, p.currentThroughputGbps + perSiblingAdd).toFixed(1)
            ),
            updatedAt: new Date().toISOString(),
          };
        }
        return p;
      });

      return {
        ...prev,
        peers: updatedPeers,
        auditLogs: appendAudit(
          prev,
          isCurrentlyDrained ? 'Peer Restored' : 'Graceful Drain (g-shut)',
          `${peer.peerName} (AS${peer.peerAsn})`,
          isCurrentlyDrained
            ? `Restored Local-Pref ${peer.defaultLocalPref} and resumed nominal inbound/outbound forwarding.`
            : `Applied RFC 8326 Graceful Shutdown (65535:0), Local-Pref → 50, AS-Prepend +3; shifted ${shiftLoad.toFixed(1)} Gbps to backup peers.`
        ),
      };
    });

    onNotify?.(
      isCurrentlyDrained
        ? `Restored ${peer.peerName} to nominal Local-Pref ${peer.defaultLocalPref}.`
        : `Gracefully drained ${peer.peerName} (65535:0) and shifted traffic to backup paths.`,
      'success'
    );
  };

  const handleRestoreAllNominal = () => {
    setState((prev) => ({
      ...prev,
      peers: prev.peers.map((p) => ({
        ...p,
        state: 'Established',
        localPref: p.defaultLocalPref,
        asPrependOut: p.category === 'IIG Transit' && p.defaultLocalPref < 200 ? 1 : 0,
        currentThroughputGbps:
          p.currentThroughputGbps < 0.5
            ? Number((p.capacityGbps * 0.38).toFixed(1))
            : p.currentThroughputGbps,
        updatedAt: new Date().toISOString(),
      })),
      auditLogs: appendAudit(
        prev,
        'Global Routing Restored',
        'All Core eBGP Peers',
        'Reset all drained sessions to nominal Local-Preference and balanced transit weights.'
      ),
    }));
    onNotify?.('All eBGP sessions restored to nominal balanced routing.', 'success');
  };

  const openAddPeerModal = () => {
    setEditingPeer(null);
    setFormName('');
    setFormCategory('IIG Transit');
    setFormAsn('132602');
    setFormPeerIp('');
    setFormRouter(routerOptions[0] || 'Core-CCR2216-Dhaka');
    setFormInterface('sfp28-4-PEER');
    setFormAf('Dual-Stack');
    setFormLocalPref('200');
    setFormPrepend('0');
    setFormMaxPrefix('1000000');
    setFormCapacityGbps('10');
    setFormCommunity(`${state.localAsn}:100`);
    setFormNotes('');
    setPeerModalOpen(true);
  };

  const openEditPeerModal = (peer: BgpPeerSession) => {
    setEditingPeer(peer);
    setFormName(peer.peerName);
    setFormCategory(peer.category);
    setFormAsn(String(peer.peerAsn));
    setFormPeerIp(peer.peerIp);
    setFormRouter(peer.localRouter);
    setFormInterface(peer.localInterface);
    setFormAf(peer.addressFamily);
    setFormLocalPref(String(peer.localPref));
    setFormPrepend(String(peer.asPrependOut));
    setFormMaxPrefix(String(peer.maxPrefixLimit));
    setFormCapacityGbps(String(peer.capacityGbps));
    setFormCommunity(peer.communityTag);
    setFormNotes(peer.notes);
    setPeerModalOpen(true);
  };

  const handleSavePeer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formName.trim() || !formPeerIp.trim()) {
      onNotify?.('Peer Name and Peer IP are required.', 'error');
      return;
    }
    const asnNum = Math.max(1, Number(formAsn) || 65000);
    const lpNum = Math.max(10, Math.min(1000, Number(formLocalPref) || 200));
    const prependNum = Math.max(0, Math.min(5, Number(formPrepend) || 0));
    const maxPrefNum = Math.max(10, Number(formMaxPrefix) || 50000);
    const capNum = Math.max(1, Number(formCapacityGbps) || 10);
    const nowIso = new Date().toISOString();

    if (editingPeer) {
      setState((prev) => ({
        ...prev,
        peers: prev.peers.map((p) =>
          p.id === editingPeer.id
            ? {
                ...p,
                peerName: formName.trim(),
                category: formCategory,
                peerAsn: asnNum,
                peerIp: formPeerIp.trim(),
                localRouter: formRouter,
                localInterface: formInterface.trim() || p.localInterface,
                addressFamily: formAf,
                localPref: lpNum,
                defaultLocalPref: lpNum,
                asPrependOut: prependNum,
                maxPrefixLimit: maxPrefNum,
                capacityGbps: capNum,
                communityTag: formCommunity.trim() || `${asnNum}:100`,
                notes: formNotes.trim(),
                updatedAt: nowIso,
              }
            : p
        ),
        auditLogs: appendAudit(
          prev,
          'Peer Policy Updated',
          `${formName.trim()} (AS${asnNum})`,
          `Updated Local-Pref=${lpNum}, AS-Prepend=${prependNum}, Max-Prefix=${maxPrefNum.toLocaleString()}.`
        ),
      }));
      onNotify?.(`Updated eBGP peer ${formName.trim()}.`, 'success');
    } else {
      const created: BgpPeerSession = {
        id: `bgp-${Date.now()}`,
        peerName: formName.trim(),
        category: formCategory,
        peerAsn: asnNum,
        peerIp: formPeerIp.trim(),
        localRouter: formRouter,
        localInterface: formInterface.trim() || 'sfp28-4-PEER',
        addressFamily: formAf,
        localPref: lpNum,
        defaultLocalPref: lpNum,
        asPrependOut: prependNum,
        med: 10,
        maxPrefixLimit: maxPrefNum,
        receivedPrefixes:
          formCategory === 'IIG Transit'
            ? 960000
            : formCategory === 'BDIX Peering'
              ? 8200
              : formCategory === 'CDN Cache'
                ? 950
                : 4,
        advertisedPrefixes: formCategory === 'Sub-ISP Customer' ? 960000 : state.ownPrefixes.length,
        currentThroughputGbps: Number((capNum * 0.28).toFixed(1)),
        capacityGbps: capNum,
        state: 'Established',
        rpkiValidation: formCategory === 'IIG Transit' ? 'Strict-Drop-Invalid' : 'Valid',
        communityTag: formCommunity.trim() || `${asnNum}:100`,
        notes: formNotes.trim(),
        updatedAt: nowIso,
      };
      setState((prev) => ({
        ...prev,
        peers: [created, ...prev.peers],
        auditLogs: appendAudit(
          prev,
          'eBGP Peer Added',
          `${created.peerName} (AS${created.peerAsn})`,
          `Provisioned ${created.category} peer at ${created.peerIp} on ${created.localRouter} (LP ${created.localPref}).`
        ),
      }));
      onNotify?.(`Added eBGP peer ${created.peerName} (AS${created.peerAsn}).`, 'success');
    }
    setPeerModalOpen(false);
  };

  const handleDeletePeer = (peer: BgpPeerSession) => {
    setState((prev) => ({
      ...prev,
      peers: prev.peers.filter((p) => p.id !== peer.id),
      auditLogs: appendAudit(
        prev,
        'Peer Removed',
        `${peer.peerName} (AS${peer.peerAsn})`,
        `Decommissioned eBGP session ${peer.peerIp}.`
      ),
    }));
    onNotify?.(`Removed eBGP session ${peer.peerName}.`, 'success');
  };

  // Interactive Looking Glass Best-Path Evaluation
  const lookingGlassResult = useMemo(() => {
    const query = lgExecutedPrefix.trim() || '8.8.8.8/32';
    const isGoogle = query.startsWith('8.8.') || query.startsWith('142.250.') || query.startsWith('172.217.');
    const isMeta = query.startsWith('157.240.') || query.startsWith('31.13.');
    const isBdix = query.startsWith('103.4.') || query.startsWith('103.16.') || query.startsWith('43.245.');
    const isOwn = state.ownPrefixes.some((p) => query.startsWith(p.split('/')[0].slice(0, 10)));

    const candidatePeers = state.peers.filter((p) => {
      if (p.state === 'Idle') return false;
      if (p.category === 'Sub-ISP Customer') return false;
      if (p.category === 'CDN Cache') {
        if (isGoogle && p.peerAsn === 15169) return true;
        if (isMeta && p.peerAsn === 32934) return true;
        return false;
      }
      if (p.category === 'BDIX Peering') return isBdix || isGoogle || isMeta;
      return true;
    });

    const paths = candidatePeers
      .map((p) => {
        const originAs = isGoogle
          ? 15169
          : isMeta
            ? 32934
            : isBdix
              ? 38193
              : isOwn
                ? state.localAsn
                : 13335;
        const asPath =
          p.category === 'CDN Cache'
            ? `${p.peerAsn}`
            : p.category === 'BDIX Peering'
              ? `${p.peerAsn} ${originAs}`
              : `${p.peerAsn} 6453 ${originAs}`;
        const asHops = asPath.split(' ').length;
        const rpkiStatus: 'VALID' | 'NOT_FOUND' =
          isGoogle || isMeta || isBdix || isOwn || query.startsWith('1.1.') ? 'VALID' : 'NOT_FOUND';

        return {
          peerId: p.id,
          peerName: p.peerName,
          category: p.category,
          nextHop: p.peerIp,
          localPref: p.localPref,
          med: p.med,
          asPath,
          asHops,
          communities:
            p.state === 'Drained' ? `${p.communityTag} 65535:0` : `${p.communityTag} ${state.localAsn}:200`,
          rpkiStatus,
          state: p.state,
          rttMs:
            p.category === 'CDN Cache'
              ? 1.4
              : p.category === 'BDIX Peering'
                ? 2.8
                : p.peerAsn === 132602
                  ? 38.5
                  : 44.2,
        };
      })
      .sort((a, b) => {
        if (b.localPref !== a.localPref) return b.localPref - a.localPref;
        if (a.asHops !== b.asHops) return a.asHops - b.asHops;
        return a.med - b.med;
      });

    const winner = paths[0] || null;
    const reason = !winner
      ? 'No active BGP path found for this prefix.'
      : winner.category === 'CDN Cache'
        ? `Selected on-net ${winner.peerName} via highest Local-Pref (${winner.localPref}) and 1-hop direct cache offload (${winner.rttMs} ms).`
        : winner.category === 'BDIX Peering'
          ? `Selected ${winner.peerName} via Local-Pref (${winner.localPref}) keeping traffic domestic over BDIX (${winner.rttMs} ms).`
          : `Selected ${winner.peerName} via highest transit Local-Pref (${winner.localPref}) and shortest AS-Path (${winner.asHops} hops).`;

    return { query, paths, winner, reason };
  }, [lgExecutedPrefix, state.peers, state.ownPrefixes, state.localAsn, lgRunCount]);

  // RTBH Add / Toggle / Delete
  const handleAddBlackhole = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = rtbhPrefix.trim();
    if (!cleaned) {
      onNotify?.('Enter a victim /32 IPv4 or /128 IPv6 prefix to blackhole.', 'error');
      return;
    }
    const normalized = cleaned.includes('/') ? cleaned : `${cleaned}/32`;
    const entry: RtbhBlackholeEntry = {
      id: `rtbh-${Date.now()}`,
      prefix: normalized,
      community: rtbhCommunity.trim() || '65535:666',
      reason: rtbhReason.trim() || 'DDoS mitigation',
      durationLabel: rtbhDuration,
      activatedAt: new Date().toISOString(),
      active: true,
    };
    setState((prev) => ({
      ...prev,
      blackholes: [entry, ...prev.blackholes],
      auditLogs: appendAudit(
        prev,
        'RTBH Blackhole Added',
        entry.prefix,
        `Tagged with ${entry.community} (${entry.durationLabel}) — ${entry.reason}`
      ),
    }));
    setRtbhPrefix('');
    onNotify?.(`RTBH blackhole active for ${normalized} (${entry.community}).`, 'success');
  };

  const handleToggleBlackhole = (item: RtbhBlackholeEntry) => {
    setState((prev) => ({
      ...prev,
      blackholes: prev.blackholes.map((b) =>
        b.id === item.id ? { ...b, active: !b.active } : b
      ),
      auditLogs: appendAudit(
        prev,
        item.active ? 'RTBH Withdrawn' : 'RTBH Re-Advertised',
        item.prefix,
        item.active
          ? `Withdrew blackhole route ${item.prefix} from upstream IIG peers.`
          : `Re-advertised ${item.prefix} with community ${item.community}.`
      ),
    }));
  };

  const handleDeleteBlackhole = (item: RtbhBlackholeEntry) => {
    setState((prev) => ({
      ...prev,
      blackholes: prev.blackholes.filter((b) => b.id !== item.id),
    }));
    onNotify?.(`Removed RTBH entry ${item.prefix}.`, 'success');
  };

  // Generated Idempotent RouterOS v7 or FRR BGP Script
  const generatedBgpScript = useMemo(() => {
    const activeRtbh = state.blackholes.filter((b) => b.active);

    if (configVendor === 'mikrotik-v7') {
      const lines: string[] = [
        `# ====================================================================`,
        `# ${companyName} — Carrier BGP, RPKI ROV & RTBH Policy (RouterOS v7)`,
        `# Local ASN: AS${state.localAsn} | Generated: ${new Date().toISOString().slice(0, 19)}Z`,
        `# ====================================================================`,
        ``,
        `/routing bgp template`,
        `set default as=${state.localAsn} router-id=103.148.220.1 routing-table=main`,
        ``,
        `# 1. Own Announced Prefixes & RPKI ROV Validation`,
        `/ip firewall address-list`,
        ...state.ownPrefixes
          .filter((p) => !p.includes(':'))
          .map(
            (p) =>
              `add list=OWN_BGP_ANNOUNCEMENTS address=${p} comment="${companyName} Originated Prefix"`
          ),
        ``,
        `/routing rpki`,
        `add address=103.148.220.10 port=3323 group=rpki-rov-core refresh-interval=300s`,
        ``,
        `# 2. RTBH DDoS Blackhole Routes (RFC 7999 Community 65535:666)`,
        `/ip route`,
        ...(activeRtbh.length > 0
          ? activeRtbh.map(
              (b) =>
                `add dst-address=${b.prefix} blackhole=yes comment="RTBH:${b.community} | ${b.reason}"`
            )
          : [`# No active RTBH blackholes currently scheduled`]),
        ``,
        `# 3. Routing Filter Rules (RPKI Drop-Invalid + Local-Pref + AS-Prepend + g-shut)`,
        `/routing filter rule`,
        `add chain=RPKI-IN rule="rpki-verify rpki-rov-core; if (rpki invalid) { reject; } else { accept; }"`,
      ];

      state.peers.forEach((p) => {
        const slug = p.peerName.replace(/[^A-Za-z0-9]+/g, '_').toUpperCase().slice(0, 22);
        const gShutCmd =
          p.state === 'Drained' ? ` append bgp-communities 65535:0;` : '';
        const prependCmd =
          p.asPrependOut > 0 ? ` set bgp-path-prepend ${p.asPrependOut};` : '';

        lines.push(
          `add chain=IN_${slug} rule="if (rpki invalid) { reject; } set bgp-local-pref ${p.localPref}; accept;"`
        );
        lines.push(
          `add chain=OUT_${slug} rule="if (dst in 103.148.220.0/22) {${prependCmd}${gShutCmd} accept; } reject;"`
        );
      });

      lines.push(``, `# 4. eBGP Peer Connections`);
      lines.push(`/routing bgp connection`);
      state.peers.forEach((p) => {
        const slug = p.peerName.replace(/[^A-Za-z0-9]+/g, '_').toUpperCase().slice(0, 22);
        lines.push(
          `add name="${slug}" remote.address=${p.peerIp} remote.as=${p.peerAsn} local.role=${
            p.category === 'Sub-ISP Customer' ? 'ebgp-provider' : 'ebgp'
          } input.filter=IN_${slug} output.filter-chain=OUT_${slug} input.limit-process-routes-ipv4=${
            p.maxPrefixLimit
          } disabled=${p.state === 'Idle' ? 'yes' : 'no'} comment="${p.category} | ${p.peerName}"`
        );
      });

      return lines.join('\n');
    }

    // FRRouting (vtysh) config
    const frrLines: string[] = [
      `! ====================================================================`,
      `! ${companyName} — FRRouting (FRR) Carrier BGP & RTBH Config`,
      `! Local ASN: AS${state.localAsn}`,
      `! ====================================================================`,
      `router bgp ${state.localAsn}`,
      ` bgp router-id 103.148.220.1`,
      ` bgp log-neighbor-changes`,
      ` no bgp ebgp-requires-policy`,
      ` !`,
    ];

    state.peers.forEach((p) => {
      frrLines.push(` neighbor ${p.peerIp} remote-as ${p.peerAsn}`);
      frrLines.push(` neighbor ${p.peerIp} description ${p.peerName}`);
      if (p.state === 'Idle') frrLines.push(` neighbor ${p.peerIp} shutdown`);
    });

    frrLines.push(` !`, ` address-family ipv4 unicast`);
    state.ownPrefixes
      .filter((p) => !p.includes(':'))
      .forEach((p) => frrLines.push(`  network ${p}`));
    activeRtbh.forEach((b) => frrLines.push(`  network ${b.prefix} route-map RTBH-OUT`));

    state.peers.forEach((p) => {
      const slug = p.peerName.replace(/[^A-Za-z0-9]+/g, '_').toUpperCase().slice(0, 22);
      frrLines.push(`  neighbor ${p.peerIp} maximum-prefix ${p.maxPrefixLimit}`);
      frrLines.push(`  neighbor ${p.peerIp} route-map IN_${slug} in`);
      frrLines.push(`  neighbor ${p.peerIp} route-map OUT_${slug} out`);
    });
    frrLines.push(` exit-address-family`, `!`);

    state.peers.forEach((p) => {
      const slug = p.peerName.replace(/[^A-Za-z0-9]+/g, '_').toUpperCase().slice(0, 22);
      frrLines.push(`route-map IN_${slug} permit 10`);
      frrLines.push(` set local-preference ${p.localPref}`);
      frrLines.push(`!`);
      frrLines.push(`route-map OUT_${slug} permit 10`);
      if (p.asPrependOut > 0) {
        frrLines.push(
          ` set as-path prepend ${Array(p.asPrependOut).fill(state.localAsn).join(' ')}`
        );
      }
      if (p.state === 'Drained') {
        frrLines.push(` set community 65535:0 additive`);
      }
      frrLines.push(`!`);
    });

    return frrLines.join('\n');
  }, [state, configVendor, companyName]);

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(generatedBgpScript);
      setCopiedScript(true);
      setTimeout(() => setCopiedScript(false), 1800);
      onNotify?.('Copied BGP configuration script to clipboard.', 'success');
    } catch {
      onNotify?.('Clipboard access blocked by browser.', 'error');
    }
  };

  const handleDownloadScript = () => {
    const ext = configVendor === 'mikrotik-v7' ? 'rsc' : 'conf';
    const blob = new Blob([generatedBgpScript], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bgp_policy_AS${state.localAsn}_${configVendor}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.(`Downloaded ${configVendor} BGP policy script.`, 'success');
  };

  const handleExportPeersCsv = () => {
    const headers = [
      'Peer Name',
      'Category',
      'Peer ASN',
      'Peer IP',
      'Core Router',
      'Interface',
      'Local-Pref',
      'AS-Prepend',
      'Received Prefixes',
      'Traffic (Gbps)',
      'Capacity (Gbps)',
      'State',
      'RPKI Policy',
    ];
    const rows = state.peers.map((p) => [
      p.peerName,
      p.category,
      `AS${p.peerAsn}`,
      p.peerIp,
      p.localRouter,
      p.localInterface,
      String(p.localPref),
      String(p.asPrependOut),
      String(p.receivedPrefixes),
      String(p.currentThroughputGbps),
      String(p.capacityGbps),
      p.state,
      p.rpkiValidation,
    ]);
    const csv = [headers, ...rows]
      .map((row) => row.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(','))
      .join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `bgp_peering_matrix_AS${state.localAsn}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify?.('Exported eBGP Peering Matrix CSV.', 'success');
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-4 border-b border-slate-800 pb-5 lg:flex-row lg:items-center lg:justify-between">
        <div>
          <p className="text-xs font-medium text-slate-400">
            Core NOC · Autonomous System AS{state.localAsn} · Multi-Homed BGP Control
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            BGP Looking Glass, Upstream Failover &amp; Peering Orchestrator
          </h1>
          <p className="mt-1 max-w-2xl text-sm text-slate-400">
            Manage IIG Transit, BDIX, GGC/FNA Cache, and Sub-ISP eBGP sessions, run graceful
            RFC 8326 failover drains, inspect best-path selection via Looking Glass, and generate
            RouterOS v7 / FRR policies with RTBH DDoS blackholing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {summary.drained > 0 && (
            <button
              type="button"
              onClick={handleRestoreAllNominal}
              className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              Restore Nominal Routing
            </button>
          )}
          <button
            type="button"
            onClick={handleExportPeersCsv}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:border-slate-500 hover:text-white"
          >
            <Download className="h-3.5 w-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={openAddPeerModal}
            className="inline-flex items-center gap-2 whitespace-nowrap rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
          >
            <Plus className="h-4 w-4" />
            Add eBGP Peer
          </button>
        </div>
      </div>

      {/* 4-Column KPI Strip */}
      <div className="grid grid-cols-1 divide-y divide-slate-800 rounded-xl border border-slate-800 bg-slate-900/75 sm:grid-cols-2 sm:divide-y-0 lg:grid-cols-4 lg:divide-x">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Active eBGP Sessions</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {summary.established} / {summary.totalPeers}
          </div>
          <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
            {summary.drained > 0
              ? `${summary.drained} peer gracefully drained`
              : 'All transit & cache peers established'}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Aggregate BGP Traffic</div>
          <div className="mt-2 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {summary.totalTrafficGbps.toFixed(1)} Gbps
          </div>
          <div className="mt-1.5 text-xs text-slate-400 tabular-nums">
            DFZ Table: {summary.totalReceived.toLocaleString()} prefixes
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">Upstream Failover State</div>
          <div
            className={`mt-2 font-mono text-xl font-bold ${
              summary.failoverStatus === 'Failover Rerouted'
                ? 'text-amber-400'
                : 'text-emerald-400'
            }`}
          >
            {summary.failoverStatus}
          </div>
          <div className="mt-1.5 text-xs text-slate-400">
            Local AS{state.localAsn} · {state.ownPrefixes.length} originated prefixes
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-400">RPKI ROV &amp; RTBH Shield</div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {summary.activeBlackholes} RTBH Active
          </div>
          <div className="mt-1.5 text-xs text-emerald-400">
            RPKI Invalid Drop enforced on IIG peers
          </div>
        </div>
      </div>

      {/* Segmented Navigation Tabs */}
      <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-slate-900 p-1">
        <button
          type="button"
          onClick={() => setActiveTab('sessions')}
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'sessions'
              ? 'bg-slate-800 text-cyan-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <ArrowRightLeft className="h-3.5 w-3.5" />
          eBGP Peers &amp; Failover ({state.peers.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('looking-glass')}
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'looking-glass'
              ? 'bg-slate-800 text-cyan-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Globe className="h-3.5 w-3.5" />
          Interactive Looking Glass
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('config-rtbh')}
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'config-rtbh'
              ? 'bg-slate-800 text-cyan-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <Terminal className="h-3.5 w-3.5" />
          RTBH Blackhole &amp; ROS v7 / FRR Config
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('audit')}
          className={`inline-flex items-center gap-2 whitespace-nowrap rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            activeTab === 'audit'
              ? 'bg-slate-800 text-cyan-300'
              : 'text-slate-400 hover:text-slate-200'
          }`}
        >
          <History className="h-3.5 w-3.5" />
          Routing Audit Log ({state.auditLogs.length})
        </button>
      </div>

      {/* TAB 1: eBGP SESSIONS & FAILOVER MATRIX */}
      {activeTab === 'sessions' && (
        <div className="space-y-4">
          <div className="flex flex-col gap-3 rounded-xl border border-slate-800 bg-slate-900/75 p-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="relative flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search peer name, ASN, IP, router, interface..."
                className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="inline-flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-slate-950 p-1">
              {(['ALL', ...PEER_CATEGORIES] as Array<BgpPeerCategory | 'ALL'>).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`whitespace-nowrap rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                    categoryFilter === cat
                      ? 'bg-slate-800 text-cyan-300'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {cat === 'ALL' ? 'All Peers' : cat}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/75">
            <table className="w-full min-w-[1080px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                  <th className="px-4 py-3">Peer &amp; Autonomous System</th>
                  <th className="px-4 py-3">Core Router &amp; Interface</th>
                  <th className="px-4 py-3 text-right">Local-Pref / Prepend</th>
                  <th className="px-4 py-3 text-right">Prefixes Rx</th>
                  <th className="px-4 py-3 text-right">Live Traffic</th>
                  <th className="px-4 py-3">State &amp; RPKI</th>
                  <th className="px-4 py-3 text-right">Failover &amp; Controls</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {filteredPeers.map((peer) => {
                  const utilPct = Math.min(
                    100,
                    Math.round((peer.currentThroughputGbps / Math.max(1, peer.capacityGbps)) * 100)
                  );
                  return (
                    <tr key={peer.id} className="transition-colors hover:bg-slate-800/40">
                      <td className="px-4 py-3.5 align-top">
                        <div className="font-semibold text-slate-100">{peer.peerName}</div>
                        <div className="mt-0.5 flex flex-wrap items-center gap-1.5 font-mono text-[11px] text-slate-400">
                          <span className="text-cyan-300">AS{peer.peerAsn}</span>
                          <span aria-hidden="true">·</span>
                          <span>{peer.peerIp}</span>
                          <span aria-hidden="true">·</span>
                          <span>{peer.category}</span>
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top font-mono text-[11px]">
                        <div className="text-slate-200">{peer.localRouter}</div>
                        <div className="mt-0.5 text-slate-500">
                          {peer.localInterface} · {peer.addressFamily}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right align-top font-mono tabular-nums">
                        <div className="font-semibold text-slate-100">LP {peer.localPref}</div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          Prepend +{peer.asPrependOut} · MED {peer.med}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right align-top font-mono tabular-nums">
                        <div className="text-slate-100">
                          {peer.receivedPrefixes.toLocaleString()}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          Max {peer.maxPrefixLimit.toLocaleString()}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right align-top font-mono tabular-nums">
                        <div className="font-semibold text-cyan-300">
                          {peer.currentThroughputGbps.toFixed(1)} / {peer.capacityGbps} Gbps
                        </div>
                        <div className="mt-1.5 ml-auto h-1.5 w-24 overflow-hidden rounded-full bg-slate-800">
                          <div
                            className={`h-full rounded-full ${
                              utilPct > 85
                                ? 'bg-rose-500'
                                : utilPct > 65
                                  ? 'bg-amber-400'
                                  : 'bg-cyan-400'
                            }`}
                            style={{ width: `${utilPct}%` }}
                          />
                        </div>
                      </td>

                      <td className="px-4 py-3.5 align-top">
                        <div
                          className={`inline-flex items-center gap-1.5 font-semibold ${
                            peer.state === 'Established'
                              ? 'text-emerald-400'
                              : peer.state === 'Drained'
                                ? 'text-amber-400'
                                : 'text-rose-400'
                          }`}
                        >
                          {peer.state === 'Established' ? (
                            <CheckCircle2 className="h-3.5 w-3.5" />
                          ) : (
                            <AlertTriangle className="h-3.5 w-3.5" />
                          )}
                          {peer.state === 'Drained' ? 'Drained (65535:0)' : peer.state}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-500">
                          RPKI: {peer.rpkiValidation}
                        </div>
                      </td>

                      <td className="px-4 py-3.5 text-right align-top">
                        <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleToggleDrainPeer(peer)}
                            className={`rounded-md border px-2.5 py-1 text-[11px] font-medium transition-colors ${
                              peer.state === 'Drained'
                                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                                : 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/20'
                            }`}
                          >
                            {peer.state === 'Drained' ? 'Restore' : 'Graceful Drain'}
                          </button>
                          <button
                            type="button"
                            onClick={() => openEditPeerModal(peer)}
                            title="Edit BGP policy"
                            className="rounded-md border border-slate-700 bg-slate-800 p-1.5 text-slate-300 hover:border-slate-500 hover:text-white"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeletePeer(peer)}
                            title="Remove peer"
                            className="rounded-md border border-slate-800 bg-slate-900 p-1.5 text-slate-400 hover:border-rose-500/50 hover:text-rose-400"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 2: INTERACTIVE BGP LOOKING GLASS */}
      {activeTab === 'looking-glass' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                setLgExecutedPrefix(lgPrefixInput.trim() || '8.8.8.8/32');
                setLgRunCount((n) => n + 1);
              }}
              className="grid grid-cols-1 gap-3 lg:grid-cols-12"
            >
              <div className="lg:col-span-3">
                <label className="block text-xs font-medium text-slate-400">Vantage Core Router</label>
                <select
                  value={lgRouter}
                  onChange={(e) => setLgRouter(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                >
                  {routerOptions.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </div>

              <div className="lg:col-span-3">
                <label className="block text-xs font-medium text-slate-400">Diagnostic Query</label>
                <select
                  value={lgQueryType}
                  onChange={(e) => setLgQueryType(e.target.value as LookingGlassQueryType)}
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                >
                  <option value="best-path">BGP Best-Path Comparison</option>
                  <option value="rpki-check">RPKI ROA Origin Validation</option>
                  <option value="community-trace">AS-Path &amp; Community Inspection</option>
                </select>
              </div>

              <div className="lg:col-span-4">
                <label className="block text-xs font-medium text-slate-400">
                  Target IPv4 / IPv6 Prefix
                </label>
                <input
                  type="text"
                  value={lgPrefixInput}
                  onChange={(e) => setLgPrefixInput(e.target.value)}
                  placeholder="e.g. 8.8.8.8/32 or 157.240.0.0/16"
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="flex items-end lg:col-span-2">
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-cyan-400"
                >
                  <Play className="h-3.5 w-3.5" />
                  Run Query
                </button>
              </div>
            </form>

            <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-slate-800 pt-3 text-xs">
              <span className="text-slate-500">Quick Prefixes:</span>
              {QUICK_LG_PREFIXES.map((item) => (
                <button
                  key={item.prefix}
                  type="button"
                  onClick={() => {
                    setLgPrefixInput(item.prefix);
                    setLgExecutedPrefix(item.prefix);
                    setLgRunCount((n) => n + 1);
                  }}
                  className="rounded-md border border-slate-800 bg-slate-950 px-2.5 py-1 font-mono text-[11px] text-slate-300 transition-colors hover:border-cyan-500/50 hover:text-cyan-300"
                >
                  {item.prefix} · {item.label}
                </button>
              ))}
            </div>
          </div>

          {/* Looking Glass Output Table */}
          <div className="rounded-xl border border-slate-800 bg-slate-900/75 p-5">
            <div className="flex flex-col gap-2 border-b border-slate-800 pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <div className="font-mono text-xs text-cyan-300">
                  {lgRouter} &gt; show ip bgp {lookingGlassResult.query} ({lgQueryType})
                </div>
                <p className="mt-1 text-xs text-slate-300">{lookingGlassResult.reason}</p>
              </div>
              <div className="font-mono text-xs text-slate-400 tabular-nums">
                {lookingGlassResult.paths.length} candidate paths evaluated
              </div>
            </div>

            <div className="mt-4 overflow-x-auto">
              <table className="w-full min-w-[860px] border-collapse text-left font-mono text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                    <th className="px-3 py-2.5">Rank</th>
                    <th className="px-3 py-2.5">Peer / Category</th>
                    <th className="px-3 py-2.5">Next-Hop</th>
                    <th className="px-3 py-2.5 text-right">LocPrf</th>
                    <th className="px-3 py-2.5 text-right">MED</th>
                    <th className="px-3 py-2.5">AS-Path</th>
                    <th className="px-3 py-2.5">Communities</th>
                    <th className="px-3 py-2.5 text-right">RTT</th>
                    <th className="px-3 py-2.5 text-right">RPKI</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/80 tabular-nums">
                  {lookingGlassResult.paths.map((path, idx) => {
                    const isBest = idx === 0;
                    return (
                      <tr
                        key={path.peerId}
                        className={isBest ? 'bg-cyan-500/10' : 'hover:bg-slate-800/30'}
                      >
                        <td className="px-3 py-3 font-bold">
                          {isBest ? (
                            <span className="text-emerald-400">*&gt; BEST</span>
                          ) : (
                            <span className="text-slate-500">#{idx + 1}</span>
                          )}
                        </td>
                        <td className="px-3 py-3 font-sans">
                          <div className="font-semibold text-slate-100">{path.peerName}</div>
                          <div className="text-[11px] text-slate-400">{path.category}</div>
                        </td>
                        <td className="px-3 py-3 text-slate-200">{path.nextHop}</td>
                        <td className="px-3 py-3 text-right font-semibold text-cyan-300">
                          {path.localPref}
                        </td>
                        <td className="px-3 py-3 text-right text-slate-300">{path.med}</td>
                        <td className="px-3 py-3 text-slate-200">{path.asPath} i</td>
                        <td className="px-3 py-3 text-[11px] text-slate-400">{path.communities}</td>
                        <td className="px-3 py-3 text-right text-slate-200">{path.rttMs} ms</td>
                        <td className="px-3 py-3 text-right">
                          <span
                            className={
                              path.rpkiStatus === 'VALID'
                                ? 'font-semibold text-emerald-400'
                                : 'text-amber-300'
                            }
                          >
                            {path.rpkiStatus}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: RTBH BLACKHOLE & ROUTEROS v7 / FRR CONFIG GENERATOR */}
      {activeTab === 'config-rtbh' && (
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-12">
          {/* Left 5 cols: RTBH Blackhole Control */}
          <div className="space-y-5 rounded-xl border border-slate-800 bg-slate-900/75 p-5 xl:col-span-5">
            <div className="border-b border-slate-800 pb-3">
              <h2 className="text-sm font-semibold text-slate-100">
                RTBH DDoS Blackhole Trigger (RFC 7999)
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                Null-route victim /32 targets and advertise blackhole community to upstream IIGs to
                drop volumetric DDoS before it saturates your 10G/100G port.
              </p>
            </div>

            <form onSubmit={handleAddBlackhole} className="space-y-3 text-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-slate-300">Target Victim IP /32 *</label>
                  <input
                    type="text"
                    required
                    value={rtbhPrefix}
                    onChange={(e) => setRtbhPrefix(e.target.value)}
                    placeholder="e.g. 103.148.221.92/32"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Blackhole Community</label>
                  <input
                    type="text"
                    value={rtbhCommunity}
                    onChange={(e) => setRtbhCommunity(e.target.value)}
                    placeholder="65535:666"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-slate-300">Auto-Release Window</label>
                  <select
                    value={rtbhDuration}
                    onChange={(e) => setRtbhDuration(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="1 Hour">1 Hour</option>
                    <option value="4 Hours">4 Hours</option>
                    <option value="24 Hours">24 Hours</option>
                    <option value="Manual Release">Manual Release</option>
                  </select>
                </div>
                <div className="flex items-end">
                  <button
                    type="submit"
                    className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-rose-500 px-3 py-2 font-semibold text-white transition-colors hover:bg-rose-400"
                  >
                    <ShieldAlert className="h-3.5 w-3.5" />
                    Trigger RTBH Drop
                  </button>
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-300">Attack Signature / Reason</label>
                <input
                  type="text"
                  value={rtbhReason}
                  onChange={(e) => setRtbhReason(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </form>

            {/* Active Blackhole List */}
            <div className="divide-y divide-slate-800 rounded-lg border border-slate-800 bg-slate-950/60">
              {state.blackholes.length === 0 ? (
                <div className="p-4 text-center text-xs text-slate-500">
                  No active RTBH blackhole routes.
                </div>
              ) : (
                state.blackholes.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 font-mono">
                        <span className="font-semibold text-slate-100">{b.prefix}</span>
                        <span className="text-slate-500">·</span>
                        <span className="text-amber-300">{b.community}</span>
                      </div>
                      <div className="mt-0.5 truncate text-[11px] text-slate-400">
                        {b.reason} ({b.durationLabel})
                      </div>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() => handleToggleBlackhole(b)}
                        className={`rounded border px-2 py-1 text-[11px] font-medium ${
                          b.active
                            ? 'border-emerald-500/40 text-emerald-300 hover:bg-emerald-500/10'
                            : 'border-rose-500/40 text-rose-300 hover:bg-rose-500/10'
                        }`}
                      >
                        {b.active ? 'Withdraw' : 'Re-Enable'}
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteBlackhole(b)}
                        className="p-1 text-slate-500 hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Right 7 cols: Live RouterOS v7 / FRR Config Generator */}
          <div className="flex flex-col rounded-xl border border-slate-800 bg-slate-900/75 p-5 xl:col-span-7">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <h2 className="text-sm font-semibold text-slate-100">
                  Live BGP Policy &amp; Failover Script Generator
                </h2>
                <p className="text-xs text-slate-400">
                  Auto-compiled from your live eBGP peers, Local-Pref weights, g-shut drains &amp;
                  active RTBH routes.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <div className="inline-flex rounded-lg border border-slate-800 bg-slate-950 p-1 text-xs">
                  <button
                    type="button"
                    onClick={() => setConfigVendor('mikrotik-v7')}
                    className={`rounded px-2.5 py-1 font-medium ${
                      configVendor === 'mikrotik-v7'
                        ? 'bg-slate-800 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    MikroTik ROS v7
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfigVendor('frr')}
                    className={`rounded px-2.5 py-1 font-medium ${
                      configVendor === 'frr'
                        ? 'bg-slate-800 text-cyan-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    FRRouting (Linux)
                  </button>
                </div>
              </div>
            </div>

            <pre className="mt-4 max-h-[420px] flex-1 overflow-auto rounded-lg border border-slate-800 bg-slate-950 p-4 font-mono text-[11px] leading-relaxed text-cyan-100">
              {generatedBgpScript}
            </pre>

            <div className="mt-4 flex items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={handleCopyScript}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 hover:text-white"
              >
                {copiedScript ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                {copiedScript ? 'Copied Script' : 'Copy Config'}
              </button>
              <button
                type="button"
                onClick={handleDownloadScript}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400"
              >
                <Download className="h-3.5 w-3.5" />
                Download {configVendor === 'mikrotik-v7' ? '.rsc' : '.conf'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: ROUTING AUDIT LOG */}
      {activeTab === 'audit' && (
        <div className="overflow-x-auto rounded-xl border border-slate-800 bg-slate-900/75">
          <table className="w-full min-w-[740px] border-collapse text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[11px] font-semibold text-slate-400">
                <th className="px-4 py-3">Timestamp</th>
                <th className="px-4 py-3">Action</th>
                <th className="px-4 py-3">Target</th>
                <th className="px-4 py-3">Routing Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/80">
              {state.auditLogs.map((log) => (
                <tr key={log.id} className="hover:bg-slate-800/40">
                  <td className="px-4 py-3 font-mono text-[11px] text-slate-400 tabular-nums">
                    {log.timestamp.replace('T', ' ').slice(0, 16)}
                  </td>
                  <td className="px-4 py-3 font-semibold text-cyan-300">{log.actorAction}</td>
                  <td className="px-4 py-3 font-mono text-slate-200">{log.target}</td>
                  <td className="px-4 py-3 text-slate-400">{log.summary}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* ADD / EDIT eBGP PEER MODAL */}
      {peerModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-2xl rounded-xl border border-slate-700 bg-slate-900 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 px-5 py-4">
              <h2 className="text-base font-semibold text-slate-100">
                {editingPeer ? `Edit eBGP Peer (${editingPeer.peerName})` : 'Add Core eBGP Peer'}
              </h2>
              <button
                type="button"
                onClick={() => setPeerModalOpen(false)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSavePeer} className="max-h-[80vh] space-y-4 overflow-y-auto p-5 text-xs">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-slate-300">Peer / Upstream Name *</label>
                  <input
                    type="text"
                    required
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    placeholder="e.g. Level3 / Mango IIG Secondary"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Peer Category</label>
                  <select
                    value={formCategory}
                    onChange={(e) => setFormCategory(e.target.value as BgpPeerCategory)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    {PEER_CATEGORIES.map((c) => (
                      <option key={c} value={c}>
                        {c}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label className="block font-medium text-slate-300">Peer ASN *</label>
                  <input
                    type="number"
                    required
                    value={formAsn}
                    onChange={(e) => setFormAsn(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Peer Neighbor IP *</label>
                  <input
                    type="text"
                    required
                    value={formPeerIp}
                    onChange={(e) => setFormPeerIp(e.target.value)}
                    placeholder="103.248.12.1"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Address Family</label>
                  <select
                    value={formAf}
                    onChange={(e) => setFormAf(e.target.value as 'IPv4' | 'IPv6' | 'Dual-Stack')}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="Dual-Stack">Dual-Stack (IPv4 + IPv6)</option>
                    <option value="IPv4">IPv4 Unicast</option>
                    <option value="IPv6">IPv6 Unicast</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block font-medium text-slate-300">Local Core Router</label>
                  <select
                    value={formRouter}
                    onChange={(e) => setFormRouter(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  >
                    {routerOptions.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Local Interface / VLAN</label>
                  <input
                    type="text"
                    value={formInterface}
                    onChange={(e) => setFormInterface(e.target.value)}
                    placeholder="sfp28-3-IIG"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
                <div>
                  <label className="block font-medium text-slate-300">Local-Pref</label>
                  <input
                    type="number"
                    min={10}
                    max={1000}
                    value={formLocalPref}
                    onChange={(e) => setFormLocalPref(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">AS-Prepend Out</label>
                  <input
                    type="number"
                    min={0}
                    max={5}
                    value={formPrepend}
                    onChange={(e) => setFormPrepend(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Max Prefix Limit</label>
                  <input
                    type="number"
                    min={10}
                    value={formMaxPrefix}
                    onChange={(e) => setFormMaxPrefix(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block font-medium text-slate-300">Port Cap (Gbps)</label>
                  <input
                    type="number"
                    min={1}
                    value={formCapacityGbps}
                    onChange={(e) => setFormCapacityGbps(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block font-medium text-slate-300">Community Tag &amp; Notes</label>
                <div className="mt-1 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <input
                    type="text"
                    value={formCommunity}
                    onChange={(e) => setFormCommunity(e.target.value)}
                    placeholder="132602:100"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                  <input
                    type="text"
                    value={formNotes}
                    onChange={(e) => setFormNotes(e.target.value)}
                    placeholder="Routing notes, NTTN circuit ID..."
                    className="sm:col-span-2 rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setPeerModalOpen(false)}
                  className="rounded-lg border border-slate-700 px-4 py-2 font-medium text-slate-300 hover:bg-slate-800"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-500 px-4 py-2 font-semibold text-slate-950 hover:bg-cyan-400"
                >
                  {editingPeer ? 'Update Peer Policy' : 'Provision eBGP Peer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

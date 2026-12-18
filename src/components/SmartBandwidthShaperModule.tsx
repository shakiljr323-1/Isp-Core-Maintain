import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArcElement,
  CategoryScale,
  Chart,
  DoughnutController,
  Filler,
  Legend,
  LinearScale,
  LineController,
  LineElement,
  PointElement,
  Tooltip,
} from 'chart.js';
import {
  Activity,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  Database,
  Download,
  Edit3,
  Gauge,
  Globe,
  Layers,
  ListFilter,
  Pause,
  Play,
  Plus,
  RefreshCw,
  Router,
  Search,
  Send,
  ShieldCheck,
  Sliders,
  Terminal,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import type { MikrotikRouter, PackagePlan } from '../types';

Chart.register(
  LineController,
  LineElement,
  PointElement,
  LinearScale,
  CategoryScale,
  Filler,
  DoughnutController,
  ArcElement,
  Tooltip,
  Legend
);

export type SpeedtestPolicy = 'strict-iig' | 'bdix-cache-boost';
export type RouterOsTarget = 'v7' | 'v6';
export type ShaperTab = 'matrix' | 'prefixes' | 'generator' | 'telemetry';

export interface BandwidthPair {
  downMbps: number;
  upMbps: number;
}

export interface ShaperPackageTier {
  id: string;
  name: string;
  slug: string;
  monthlyFeeBdt: number;
  pppoeAddressList: string;
  rawIig: BandwidthPair;
  bdix: BandwidthPair;
  ggcYoutube: BandwidthPair;
  fnaFacebook: BandwidthPair;
  cdnGaming: BandwidthPair;
  speedtestPolicy: SpeedtestPolicy;
  activeSubscribers: number;
}

export type PrefixRepoKey =
  | 'BDIX_PREFIXES'
  | 'GGC_YOUTUBE'
  | 'FNA_FACEBOOK'
  | 'NETFLIX_FAST_OCA'
  | 'OOKLA_SPEEDTEST'
  | 'CDN_GAMING_CACHE';

export interface PrefixEntry {
  id: string;
  cidr: string;
  note: string;
}

export interface PrefixRepository {
  key: PrefixRepoKey;
  title: string;
  categoryLabel: string;
  description: string;
  lastSyncedAt: string;
  entries: PrefixEntry[];
}

interface PushAuditEntry {
  id: string;
  timestamp: string;
  routerName: string;
  rosVersion: RouterOsTarget;
  action: string;
  summary: string;
  pppoeDropped: number;
}

interface ShaperPersistedState {
  tiers: ShaperPackageTier[];
  repositories: PrefixRepository[];
  pushLogs: PushAuditEntry[];
}

interface SmartBandwidthShaperModuleProps {
  packages?: PackagePlan[];
  routers?: MikrotikRouter[];
  onNotify?: (msg: string, tone?: 'success' | 'error') => void;
}

const STORAGE_KEY = 'fibercore_smart_bw_shaper_v1';

function slugify(input: string): string {
  return (
    input
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 28) || 'tier'
  );
}

const DEFAULT_REPOSITORIES: PrefixRepository[] = [
  {
    key: 'BDIX_PREFIXES',
    title: 'BDIX & Domestic Peering Prefixes',
    categoryLabel: 'BDIX',
    description: 'Bangladesh Internet Exchange (Khawaja Tower / Banani IXP) & local FTP/peering blocks',
    lastSyncedAt: '2026-12-12 22:15',
    entries: [
      { id: 'bdix-1', cidr: '103.4.144.0/22', note: 'BDIX Core Route Server & IXP Fabric' },
      { id: 'bdix-2', cidr: '103.48.16.0/22', note: 'Local Bangladesh ISP Peering Pool' },
      { id: 'bdix-3', cidr: '103.106.118.0/23', note: 'BDIX Media & Educational Mirrors' },
      { id: 'bdix-4', cidr: '103.133.200.0/22', note: 'Dhaka Domestic Content & FTP Exchange' },
      { id: 'bdix-5', cidr: '114.130.0.0/16', note: 'BD Nationwide Domestic Transit' },
      { id: 'bdix-6', cidr: '202.4.96.0/19', note: 'Bangladesh Banking & Gov Domestic CIDR' },
      { id: 'bdix-7', cidr: '203.112.192.0/19', note: 'Domestic Cloud & Local Hosting Nodes' },
    ],
  },
  {
    key: 'GGC_YOUTUBE',
    title: 'Google Global Cache (GGC) & YouTube',
    categoryLabel: 'GGC / YouTube',
    description: 'On-net Google Global Cache appliances, YouTube video CDN & Google Play delivery blocks',
    lastSyncedAt: '2026-12-12 22:15',
    entries: [
      { id: 'ggc-1', cidr: '103.248.13.0/24', note: 'On-Net GGC Edge Cluster (Dhaka Core)' },
      { id: 'ggc-2', cidr: '142.250.0.0/15', note: 'Google / YouTube Global Edge' },
      { id: 'ggc-3', cidr: '172.217.0.0/16', note: 'Google Video & Static Cache' },
      { id: 'ggc-4', cidr: '74.125.0.0/16', note: 'Google GGC Peer Fill & YouTube' },
      { id: 'ggc-5', cidr: '216.58.192.0/19', note: 'Google Play & Android Updates' },
    ],
  },
  {
    key: 'FNA_FACEBOOK',
    title: 'Facebook / Meta Edge Cache (FNA)',
    categoryLabel: 'FNA / Meta',
    description: 'Facebook Network Appliance (FNA), Instagram Reels, WhatsApp Media & Meta CDN',
    lastSyncedAt: '2026-12-12 22:15',
    entries: [
      { id: 'fna-1', cidr: '103.145.120.0/24', note: 'On-Net Meta FNA Appliance (Dhaka)' },
      { id: 'fna-2', cidr: '31.13.64.0/18', note: 'Meta / Facebook Global Edge' },
      { id: 'fna-3', cidr: '157.240.0.0/16', note: 'Facebook Video & Instagram CDN' },
      { id: 'fna-4', cidr: '179.60.192.0/22', note: 'WhatsApp Media Relay Cluster' },
      { id: 'fna-5', cidr: '185.60.216.0/22', note: 'Meta Edge Delivery Pool' },
    ],
  },
  {
    key: 'NETFLIX_FAST_OCA',
    title: 'Netflix OpenConnect (OCA) & Fast.com',
    categoryLabel: 'Netflix / Fast.com',
    description: 'Netflix streaming appliances & Fast.com speedtest endpoints (governed by Speedtest Policy)',
    lastSyncedAt: '2026-12-12 22:15',
    entries: [
      { id: 'oca-1', cidr: '103.112.64.0/24', note: 'Local Dhaka Netflix OCA Node' },
      { id: 'oca-2', cidr: '45.57.0.0/17', note: 'Netflix OpenConnect Global + Fast.com' },
      { id: 'oca-3', cidr: '198.38.96.0/19', note: 'Netflix Video CDN Pool A' },
      { id: 'oca-4', cidr: '198.45.48.0/20', note: 'Netflix Video CDN Pool B' },
      { id: 'oca-5', cidr: '23.246.0.0/18', note: 'Fast.com Speedtest Probe Endpoints' },
    ],
  },
  {
    key: 'OOKLA_SPEEDTEST',
    title: 'Ookla Speedtest.net Servers',
    categoryLabel: 'Speedtest.net',
    description: 'Bangladesh domestic & Singapore Ookla Speedtest probe hosts (governed by Speedtest Policy)',
    lastSyncedAt: '2026-12-12 22:15',
    entries: [
      { id: 'ook-1', cidr: '103.218.24.0/24', note: 'Dhaka Local Ookla Speedtest Host' },
      { id: 'ook-2', cidr: '103.145.122.10/32', note: 'On-Net BDIX Speedtest Server' },
      { id: 'ook-3', cidr: '202.51.182.0/24', note: 'Chattogram / Sylhet Ookla Nodes' },
      { id: 'ook-4', cidr: '151.101.0.0/16', note: 'Ookla Speedtest.net Web & API CDN' },
      { id: 'ook-5', cidr: '104.18.0.0/16', note: 'Speedtest Telemetry & Host Discovery' },
    ],
  },
  {
    key: 'CDN_GAMING_CACHE',
    title: 'CDN & Gaming Cache (Akamai / Steam / Riot)',
    categoryLabel: 'CDN & Gaming',
    description: 'Akamai edge, Valve/Steam downloads, Valorant/Riot, Garena & PUBG/FreeFire regional relays',
    lastSyncedAt: '2026-12-12 22:15',
    entries: [
      { id: 'cdn-1', cidr: '23.32.0.0/11', note: 'Akamai Edge Content Delivery' },
      { id: 'cdn-2', cidr: '103.10.124.0/23', note: 'Valve / Steam Singapore & South Asia' },
      { id: 'cdn-3', cidr: '162.249.72.0/21', note: 'Riot Games (Valorant / LoL Mumbai & SG)' },
      { id: 'cdn-4', cidr: '43.239.136.0/22', note: 'Garena / Mobile Gaming Regional Cache' },
    ],
  },
];

function buildInitialTiers(workspacePackages?: PackagePlan[]): ShaperPackageTier[] {
  if (workspacePackages && workspacePackages.length > 0) {
    return workspacePackages.slice(0, 8).map((pkg, idx) => {
      const base = Math.max(5, Number(pkg.speedMbps) || 20);
      const isCorporate = pkg.connectionType === 'Corporate' || base >= 100;
      const slug = slugify(pkg.name);
      return {
        id: pkg.id || `tier-${idx + 1}`,
        name: pkg.name,
        slug,
        monthlyFeeBdt: pkg.monthlyFee || base * 40,
        pppoeAddressList: `PKG_${slug.toUpperCase()}`,
        rawIig: { downMbps: base, upMbps: Math.max(5, Math.round(base * (isCorporate ? 1 : 0.6))) },
        bdix: { downMbps: Math.min(1000, base * 4), upMbps: Math.min(500, base * 3) },
        ggcYoutube: { downMbps: Math.min(500, base * 3), upMbps: Math.min(200, base * 2) },
        fnaFacebook: { downMbps: Math.min(500, Math.round(base * 2.5)), upMbps: Math.min(200, base * 2) },
        cdnGaming: { downMbps: Math.min(500, base * 3), upMbps: Math.min(200, Math.round(base * 1.5)) },
        speedtestPolicy: isCorporate ? 'strict-iig' : 'bdix-cache-boost',
        activeSubscribers: isCorporate ? 18 + idx * 5 : 140 + idx * 45,
      };
    });
  }

  return [
    {
      id: 'tier-home-15',
      name: 'Home Starter 15 Mbps',
      slug: 'home_15m',
      monthlyFeeBdt: 600,
      pppoeAddressList: 'PKG_HOME_15M',
      rawIig: { downMbps: 15, upMbps: 10 },
      bdix: { downMbps: 80, upMbps: 60 },
      ggcYoutube: { downMbps: 50, upMbps: 30 },
      fnaFacebook: { downMbps: 40, upMbps: 25 },
      cdnGaming: { downMbps: 50, upMbps: 25 },
      speedtestPolicy: 'strict-iig',
      activeSubscribers: 412,
    },
    {
      id: 'tier-family-30',
      name: 'Family Plus 30 Mbps',
      slug: 'family_30m',
      monthlyFeeBdt: 1000,
      pppoeAddressList: 'PKG_FAMILY_30M',
      rawIig: { downMbps: 30, upMbps: 20 },
      bdix: { downMbps: 100, upMbps: 80 },
      ggcYoutube: { downMbps: 80, upMbps: 50 },
      fnaFacebook: { downMbps: 70, upMbps: 40 },
      cdnGaming: { downMbps: 80, upMbps: 40 },
      speedtestPolicy: 'bdix-cache-boost',
      activeSubscribers: 586,
    },
    {
      id: 'tier-gamer-50',
      name: 'Turbo Gamer 50 Mbps',
      slug: 'gamer_50m',
      monthlyFeeBdt: 1500,
      pppoeAddressList: 'PKG_GAMER_50M',
      rawIig: { downMbps: 50, upMbps: 35 },
      bdix: { downMbps: 200, upMbps: 150 },
      ggcYoutube: { downMbps: 150, upMbps: 80 },
      fnaFacebook: { downMbps: 120, upMbps: 70 },
      cdnGaming: { downMbps: 200, upMbps: 100 },
      speedtestPolicy: 'strict-iig',
      activeSubscribers: 294,
    },
    {
      id: 'tier-corp-100',
      name: 'Enterprise DIA 100 Mbps',
      slug: 'corp_100m',
      monthlyFeeBdt: 4500,
      pppoeAddressList: 'PKG_CORP_100M',
      rawIig: { downMbps: 100, upMbps: 100 },
      bdix: { downMbps: 500, upMbps: 500 },
      ggcYoutube: { downMbps: 300, upMbps: 200 },
      fnaFacebook: { downMbps: 250, upMbps: 150 },
      cdnGaming: { downMbps: 300, upMbps: 200 },
      speedtestPolicy: 'strict-iig',
      activeSubscribers: 64,
    },
  ];
}

function loadShaperState(workspacePackages?: PackagePlan[]): ShaperPersistedState {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<ShaperPersistedState>;
      if (Array.isArray(parsed.tiers) && parsed.tiers.length > 0 && Array.isArray(parsed.repositories)) {
        return {
          tiers: parsed.tiers,
          repositories: parsed.repositories,
          pushLogs: Array.isArray(parsed.pushLogs) ? parsed.pushLogs : [],
        };
      }
    }
  } catch {
    // ignore storage read error
  }
  return {
    tiers: buildInitialTiers(workspacePackages),
    repositories: DEFAULT_REPOSITORIES,
    pushLogs: [
      {
        id: 'push-init-1',
        timestamp: '2026-12-12 22:15:08',
        routerName: 'Core-BNG-Dhaka-CCR2216',
        rosVersion: 'v7',
        action: 'Full Idempotent Queue Tree + Mangle Sync',
        summary: 'Synced 6 Address-Lists (31 prefixes), 4 Package Tiers, 40 PCQ Queue Types',
        pppoeDropped: 0,
      },
    ],
  };
}

interface TierFormState {
  name: string;
  monthlyFeeBdt: string;
  pppoeAddressList: string;
  iigDown: string;
  iigUp: string;
  bdixDown: string;
  bdixUp: string;
  ggcDown: string;
  ggcUp: string;
  fnaDown: string;
  fnaUp: string;
  cdnDown: string;
  cdnUp: string;
  speedtestPolicy: SpeedtestPolicy;
  activeSubscribers: string;
}

const EMPTY_TIER_FORM: TierFormState = {
  name: '',
  monthlyFeeBdt: '1200',
  pppoeAddressList: 'PKG_CUSTOM_40M',
  iigDown: '40',
  iigUp: '25',
  bdixDown: '150',
  bdixUp: '100',
  ggcDown: '100',
  ggcUp: '60',
  fnaDown: '80',
  fnaUp: '50',
  cdnDown: '100',
  cdnUp: '50',
  speedtestPolicy: 'strict-iig',
  activeSubscribers: '80',
};

function generateMikroTikScript(params: {
  tiers: ShaperPackageTier[];
  repositories: PrefixRepository[];
  rosVersion: RouterOsTarget;
  routerIdentity: string;
  wanInterface: string;
  fastTrackSafe: boolean;
}): string {
  const { tiers, repositories, rosVersion, routerIdentity, wanInterface, fastTrackSafe } = params;
  const tag = 'fibercore-shaper';
  const lines: string[] = [];

  lines.push(`# ============================================================================`);
  lines.push(`# FiberCore Smart Bandwidth & Cache Shaper — Idempotent MikroTik Script`);
  lines.push(`# Target Core/BNG : ${routerIdentity}`);
  lines.push(`# RouterOS Target : RouterOS ${rosVersion.toUpperCase()} (${rosVersion === 'v7' ? 'Modern FastPath / PCQ' : 'Legacy v6 PCQ'})`);
  lines.push(`# Safe Execution  : Removes ONLY tagged [${tag}] rules; ZERO PPPoE drops`);
  lines.push(`# Generated At    : ${new Date().toISOString()}`);
  lines.push(`# ============================================================================`);
  lines.push('');

  // 1. Address Lists
  lines.push(`# [1/4] IDEMPOTENT CATEGORY IP ADDRESS-LISTS`);
  lines.push(`/ip firewall address-list`);
  lines.push(`:foreach id in=[find comment~"${tag}"] do={ remove $id }`);
  for (const repo of repositories) {
    lines.push(`# --- ${repo.title} (${repo.entries.length} prefixes) ---`);
    for (const entry of repo.entries) {
      const safeNote = entry.note.replace(/"/g, "'");
      lines.push(
        `add list=${repo.key} address=${entry.cidr} comment="${tag}:${repo.key} - ${safeNote}"`
      );
    }
  }
  lines.push('');

  // 2. FastTrack compatibility note + Mangle rules
  lines.push(`# [2/4] MANGLE CONNECTION & PACKET MARKS (passthrough=no FOR LOW CPU)`);
  if (fastTrackSafe) {
    lines.push(`# Ensure FastTrack rule excludes marked shaper connections:`);
    lines.push(`/ip firewall filter`);
    lines.push(`:if ([:len [find comment="${tag}:fasttrack-bypass"]] = 0) do={`);
    lines.push(
      `  add chain=forward action=accept connection-mark=!no-mark place-before=0 comment="${tag}:fasttrack-bypass"`
    );
    lines.push(`}`);
  }
  lines.push(`/ip firewall mangle`);
  lines.push(`:foreach id in=[find comment~"${tag}"] do={ remove $id }`);
  lines.push('');

  const buildMangleForCategory = (
    tier: ShaperPackageTier,
    catKey: string,
    addressListExpr: string,
    label: string
  ) => {
    const connMark = `cm_${tier.slug}_${catKey}`;
    const pktDown = `pm_${tier.slug}_${catKey}_dn`;
    const pktUp = `pm_${tier.slug}_${catKey}_up`;
    lines.push(`# ${tier.name} -> ${label}`);
    lines.push(
      `add chain=forward action=mark-connection new-connection-mark=${connMark} passthrough=yes connection-state=new src-address-list=${tier.pppoeAddressList} dst-address-list=${addressListExpr} comment="${tag}:${tier.slug}:${catKey}:conn-out"`
    );
    lines.push(
      `add chain=forward action=mark-connection new-connection-mark=${connMark} passthrough=yes connection-state=new dst-address-list=${tier.pppoeAddressList} src-address-list=${addressListExpr} comment="${tag}:${tier.slug}:${catKey}:conn-in"`
    );
    lines.push(
      `add chain=forward action=mark-packet new-packet-mark=${pktDown} passthrough=no connection-mark=${connMark} dst-address-list=${tier.pppoeAddressList} comment="${tag}:${tier.slug}:${catKey}:pkt-dn"`
    );
    lines.push(
      `add chain=forward action=mark-packet new-packet-mark=${pktUp} passthrough=no connection-mark=${connMark} src-address-list=${tier.pppoeAddressList} comment="${tag}:${tier.slug}:${catKey}:pkt-up"`
    );
  };

  for (const tier of tiers) {
    lines.push(`# === PACKAGE TIER: ${tier.name} (${tier.pppoeAddressList}) | Speedtest: ${tier.speedtestPolicy === 'strict-iig' ? 'STRICT REAL IIG' : 'BDIX/CACHE BOOST'} ===`);

    // Speedtest Policy handling (placed BEFORE generic IIG fallback!)
    if (tier.speedtestPolicy === 'strict-iig') {
      lines.push(`# Speedtest Policy = Strict Real IIG (Fast.com & Speedtest.net forced to Raw IIG queue)`);
      for (const stList of ['NETFLIX_FAST_OCA', 'OOKLA_SPEEDTEST']) {
        lines.push(
          `add chain=forward action=mark-connection new-connection-mark=cm_${tier.slug}_iig passthrough=yes connection-state=new src-address-list=${tier.pppoeAddressList} dst-address-list=${stList} comment="${tag}:${tier.slug}:st-strict-${stList}"`
        );
      }
    } else {
      lines.push(`# Speedtest Policy = BDIX/Cache Boost (Fast.com & Speedtest.net mapped to BDIX/CDN tier)`);
      for (const stList of ['NETFLIX_FAST_OCA', 'OOKLA_SPEEDTEST']) {
        lines.push(
          `add chain=forward action=mark-connection new-connection-mark=cm_${tier.slug}_bdix passthrough=yes connection-state=new src-address-list=${tier.pppoeAddressList} dst-address-list=${stList} comment="${tag}:${tier.slug}:st-boost-${stList}"`
        );
      }
    }

    buildMangleForCategory(tier, 'bdix', 'BDIX_PREFIXES', 'BDIX & Local Peering');
    buildMangleForCategory(tier, 'ggc', 'GGC_YOUTUBE', 'GGC Google/YouTube Cache');
    buildMangleForCategory(tier, 'fna', 'FNA_FACEBOOK', 'FNA Facebook/Meta Cache');
    buildMangleForCategory(tier, 'cdn', 'CDN_GAMING_CACHE', 'CDN & Gaming Cache');

    // Default International Raw IIG catch-all for unmarked connections of this package
    lines.push(`# ${tier.name} -> Raw / IIG International Internet (Catch-All)`);
    lines.push(
      `add chain=forward action=mark-connection new-connection-mark=cm_${tier.slug}_iig passthrough=yes connection-mark=no-mark src-address-list=${tier.pppoeAddressList} comment="${tag}:${tier.slug}:iig:conn"`
    );
    lines.push(
      `add chain=forward action=mark-packet new-packet-mark=pm_${tier.slug}_iig_dn passthrough=no connection-mark=cm_${tier.slug}_iig dst-address-list=${tier.pppoeAddressList} comment="${tag}:${tier.slug}:iig:pkt-dn"`
    );
    lines.push(
      `add chain=forward action=mark-packet new-packet-mark=pm_${tier.slug}_iig_up passthrough=no connection-mark=cm_${tier.slug}_iig src-address-list=${tier.pppoeAddressList} comment="${tag}:${tier.slug}:iig:pkt-up"`
    );
    lines.push('');
  }

  // 3. PCQ Queue Types
  lines.push(`# [3/4] PCQ QUEUE TYPES (PER-USER EQUAL SHARING — EXACT MBPS CAPS)`);
  lines.push(`/queue type`);
  lines.push(`:foreach id in=[find name~"^pcq_fc_"] do={ remove $id }`);

  const categories: Array<{
    key: string;
    label: string;
    getPair: (t: ShaperPackageTier) => BandwidthPair;
  }> = [
    { key: 'iig', label: 'Raw IIG', getPair: (t) => t.rawIig },
    { key: 'bdix', label: 'BDIX', getPair: (t) => t.bdix },
    { key: 'ggc', label: 'GGC YouTube', getPair: (t) => t.ggcYoutube },
    { key: 'fna', label: 'FNA Facebook', getPair: (t) => t.fnaFacebook },
    { key: 'cdn', label: 'CDN Gaming', getPair: (t) => t.cdnGaming },
  ];

  const pcqTotalLimit = rosVersion === 'v7' ? 'pcq-total-limit=20000KiB' : 'pcq-total-limit=20000';
  for (const tier of tiers) {
    for (const cat of categories) {
      const pair = cat.getPair(tier);
      lines.push(
        `add name="pcq_fc_${tier.slug}_${cat.key}_dn" kind=pcq pcq-rate=${pair.downMbps}M pcq-classifier=dst-address ${pcqTotalLimit}`
      );
      lines.push(
        `add name="pcq_fc_${tier.slug}_${cat.key}_up" kind=pcq pcq-rate=${pair.upMbps}M pcq-classifier=src-address ${pcqTotalLimit}`
      );
    }
  }
  lines.push('');

  // 4. Queue Tree
  lines.push(`# [4/4] QUEUE TREE ENFORCEMENT (ZERO PPPoE SESSION DISRUPTION)`);
  lines.push(`/queue tree`);
  lines.push(`:foreach id in=[find comment~"${tag}"] do={ remove $id }`);
  lines.push(
    `add name="FC_SHAPER_DOWN_ROOT" parent=global priority=1 comment="${tag}:root-down"`
  );
  lines.push(
    `add name="FC_SHAPER_UP_ROOT" parent=${wanInterface || 'global'} priority=1 comment="${tag}:root-up"`
  );

  for (const tier of tiers) {
    lines.push(`# --- Queue Tree Leaves: ${tier.name} ---`);
    for (const cat of categories) {
      const pair = cat.getPair(tier);
      const prio = cat.key === 'cdn' ? 2 : cat.key === 'bdix' ? 3 : cat.key === 'iig' ? 4 : 5;
      lines.push(
        `add name="QT_${tier.slug}_${cat.key}_DN" parent="FC_SHAPER_DOWN_ROOT" packet-mark="pm_${tier.slug}_${cat.key}_dn" queue="pcq_fc_${tier.slug}_${cat.key}_dn" priority=${prio} comment="${tag}:${tier.slug}:${cat.key}:dn-${pair.downMbps}M"`
      );
      lines.push(
        `add name="QT_${tier.slug}_${cat.key}_UP" parent="FC_SHAPER_UP_ROOT" packet-mark="pm_${tier.slug}_${cat.key}_up" queue="pcq_fc_${tier.slug}_${cat.key}_up" priority=${prio} comment="${tag}:${tier.slug}:${cat.key}:up-${pair.upMbps}M"`
      );
    }
  }

  lines.push('');
  lines.push(`:log info "FiberCore Smart Bandwidth & Cache Shaper deployed cleanly (${tiers.length} tiers, 0 PPPoE drops)."`);
  return lines.join('\n');
}

interface TelemetryPoint {
  label: string;
  iigMbps: number;
  bdixMbps: number;
  ggcMbps: number;
  fnaMbps: number;
  cdnMbps: number;
}

function makeInitialTelemetry(): TelemetryPoint[] {
  const now = Date.now();
  return Array.from({ length: 16 }, (_, idx) => {
    const t = new Date(now - (15 - idx) * 2000);
    const label = t.toTimeString().slice(0, 8);
    const wave = Math.sin(idx * 0.55);
    return {
      label,
      iigMbps: Math.round(2480 + wave * 180 + (idx % 3) * 35),
      bdixMbps: Math.round(1920 + Math.cos(idx * 0.4) * 140),
      ggcMbps: Math.round(3640 + wave * 290),
      fnaMbps: Math.round(2310 + Math.sin(idx * 0.7) * 190),
      cdnMbps: Math.round(1450 + Math.cos(idx * 0.6) * 120),
    };
  });
}

export const SmartBandwidthShaperModule: React.FC<SmartBandwidthShaperModuleProps> = ({
  packages,
  routers = [],
  onNotify,
}) => {
  const [state, setState] = useState<ShaperPersistedState>(() => loadShaperState(packages));
  const [activeTab, setActiveTab] = useState<ShaperTab>('matrix');

  // Target MikroTik router selection
  const routerOptions = useMemo(() => {
    if (routers.length > 0) return routers;
    return [
      {
        id: 'sim-ccr-01',
        name: 'Core-BNG-Dhaka-CCR2216',
        host: '103.145.120.1',
        apiPort: 8728,
        restPort: 443,
        useSsl: true,
        username: 'noc-api',
        identity: 'Core-BNG-Dhaka-CCR2216',
        model: 'MikroTik CCR2216-1G-12XS-2XQ',
        rosVersion: '7.16.1',
        status: 'Connected' as const,
        cpuLoad: 18,
        activePppoeSessions: 4820,
        lastSyncedAt: 'Just now',
        zone: 'Dhaka Core PoP',
      },
      {
        id: 'sim-ccr-02',
        name: 'BNG-Chattogram-CCR2116',
        host: '103.145.121.1',
        apiPort: 8728,
        restPort: 443,
        useSsl: true,
        username: 'noc-api',
        identity: 'BNG-Chattogram-CCR2116',
        model: 'MikroTik CCR2116-12G-4S+',
        rosVersion: '7.15.3',
        status: 'Connected' as const,
        cpuLoad: 14,
        activePppoeSessions: 2190,
        lastSyncedAt: '2m ago',
        zone: 'Chattogram Agrabad PoP',
      },
    ];
  }, [routers]);

  const [selectedRouterId, setSelectedRouterId] = useState<string>(() => routerOptions[0]?.id || '');
  const activeRouter =
    routerOptions.find((r) => r.id === selectedRouterId) || routerOptions[0];

  // Tab 1: Package Matrix modal state
  const [tierSearch, setTierSearch] = useState('');
  const [tierModalOpen, setTierModalOpen] = useState(false);
  const [editingTier, setEditingTier] = useState<ShaperPackageTier | null>(null);
  const [tierForm, setTierForm] = useState<TierFormState>(EMPTY_TIER_FORM);
  const [tierFormError, setTierFormError] = useState<string | null>(null);
  const [confirmDeleteTierId, setConfirmDeleteTierId] = useState<string | null>(null);

  // Tab 2: Prefix Manager state
  const [selectedRepoKey, setSelectedRepoKey] = useState<PrefixRepoKey>('BDIX_PREFIXES');
  const [prefixSearch, setPrefixSearch] = useState('');
  const [newCidrInput, setNewCidrInput] = useState('');
  const [newCidrNote, setNewCidrNote] = useState('');
  const [bulkModalOpen, setBulkModalOpen] = useState(false);
  const [bulkText, setBulkText] = useState('');
  const [syncingPrefixes, setSyncingPrefixes] = useState(false);

  // Tab 3: MikroTik Script Generator & Live Push state
  const [rosVersion, setRosVersion] = useState<RouterOsTarget>('v7');
  const [wanInterface, setWanInterface] = useState('sfp-sfpplus1-WAN');
  const [fastTrackSafe, setFastTrackSafe] = useState(true);
  const [copiedScript, setCopiedScript] = useState(false);
  const [pushingApi, setPushingApi] = useState(false);
  const [pushStepIndex, setPushStepIndex] = useState<number>(-1);

  // Tab 4: Live Category Throughput Dashboard state
  const [telemetry, setTelemetry] = useState<TelemetryPoint[]>(() => makeInitialTelemetry());
  const [liveStreaming, setLiveStreaming] = useState(true);
  const [loadProfile, setLoadProfile] = useState<'peak' | 'daytime' | 'night'>('peak');

  const lineCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const lineChartRef = useRef<Chart | null>(null);
  const donutCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const donutChartRef = useRef<Chart | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // ignore quota
    }
  }, [state]);

  // Live telemetry ticker (updates every 2.2s while liveStreaming is on)
  useEffect(() => {
    if (!liveStreaming) return;
    const multiplier = loadProfile === 'peak' ? 1.0 : loadProfile === 'daytime' ? 0.68 : 0.42;
    const timer = window.setInterval(() => {
      setTelemetry((prev) => {
        const last = prev[prev.length - 1];
        const jitter = (base: number, span: number) =>
          Math.max(120, Math.round(base * multiplier + (Math.random() - 0.5) * span));
        const next: TelemetryPoint = {
          label: new Date().toTimeString().slice(0, 8),
          iigMbps: jitter(2550, 260),
          bdixMbps: jitter(1980, 220),
          ggcMbps: jitter(3780, 380),
          fnaMbps: jitter(2390, 260),
          cdnMbps: jitter(1510, 190),
        };
        if (last && last.label === next.label) return prev;
        return [...prev.slice(-19), next];
      });
    }, 2200);
    return () => window.clearInterval(timer);
  }, [liveStreaming, loadProfile]);

  const latestTelemetry = telemetry[telemetry.length - 1] || {
    label: '00:00:00',
    iigMbps: 2480,
    bdixMbps: 1920,
    ggcMbps: 3640,
    fnaMbps: 2310,
    cdnMbps: 1450,
  };

  const liveMetrics = useMemo(() => {
    const totalMbps =
      latestTelemetry.iigMbps +
      latestTelemetry.bdixMbps +
      latestTelemetry.ggcMbps +
      latestTelemetry.fnaMbps +
      latestTelemetry.cdnMbps;
    const cachedOffloadMbps =
      latestTelemetry.bdixMbps +
      latestTelemetry.ggcMbps +
      latestTelemetry.fnaMbps +
      latestTelemetry.cdnMbps;
    const cacheHitRatioPct = totalMbps > 0 ? Number(((cachedOffloadMbps / totalMbps) * 100).toFixed(1)) : 0;
    const estimatedMonthlySavingsBdt = Math.round((cachedOffloadMbps / 1000) * 58000);
    return {
      totalMbps,
      cachedOffloadMbps,
      cacheHitRatioPct,
      estimatedMonthlySavingsBdt,
    };
  }, [latestTelemetry]);

  // Render Chart.js visualizations when Telemetry tab is active
  useEffect(() => {
    if (activeTab !== 'telemetry') return;

    const lineCanvas = lineCanvasRef.current;
    if (lineCanvas) {
      if (lineChartRef.current) {
        lineChartRef.current.destroy();
      }
      lineChartRef.current = new Chart(lineCanvas, {
        type: 'line',
        data: {
          labels: telemetry.map((p) => p.label),
          datasets: [
            {
              label: 'YouTube / GGC (Mbps)',
              data: telemetry.map((p) => p.ggcMbps),
              borderColor: '#f43f5e',
              backgroundColor: 'rgba(244, 63, 94, 0.14)',
              fill: true,
              tension: 0.32,
              borderWidth: 2,
              pointRadius: 1.5,
            },
            {
              label: 'Raw IIG Internet (Mbps)',
              data: telemetry.map((p) => p.iigMbps),
              borderColor: '#06b6d4',
              backgroundColor: 'rgba(6, 182, 212, 0.14)',
              fill: true,
              tension: 0.32,
              borderWidth: 2,
              pointRadius: 1.5,
            },
            {
              label: 'Facebook / FNA (Mbps)',
              data: telemetry.map((p) => p.fnaMbps),
              borderColor: '#3b82f6',
              backgroundColor: 'rgba(59, 130, 246, 0.12)',
              fill: true,
              tension: 0.32,
              borderWidth: 2,
              pointRadius: 1.5,
            },
            {
              label: 'BDIX Peering (Mbps)',
              data: telemetry.map((p) => p.bdixMbps),
              borderColor: '#10b981',
              backgroundColor: 'rgba(16, 185, 129, 0.12)',
              fill: true,
              tension: 0.32,
              borderWidth: 2,
              pointRadius: 1.5,
            },
            {
              label: 'CDN & Gaming (Mbps)',
              data: telemetry.map((p) => p.cdnMbps),
              borderColor: '#f59e0b',
              backgroundColor: 'rgba(245, 158, 11, 0.1)',
              fill: true,
              tension: 0.32,
              borderWidth: 2,
              pointRadius: 1.5,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          interaction: { mode: 'index', intersect: false },
          plugins: {
            legend: {
              labels: { color: '#cbd5e1', font: { size: 11, family: 'JetBrains Mono' } },
            },
          },
          scales: {
            x: {
              ticks: { color: '#64748b', font: { size: 10, family: 'JetBrains Mono' } },
              grid: { color: 'rgba(30, 41, 59, 0.45)' },
            },
            y: {
              beginAtZero: true,
              ticks: { color: '#94a3b8', font: { size: 10, family: 'JetBrains Mono' } },
              grid: { color: 'rgba(30, 41, 59, 0.5)' },
            },
          },
        },
      });
    }

    const donutCanvas = donutCanvasRef.current;
    if (donutCanvas) {
      if (donutChartRef.current) {
        donutChartRef.current.destroy();
      }
      donutChartRef.current = new Chart(donutCanvas, {
        type: 'doughnut',
        data: {
          labels: ['Raw IIG', 'BDIX', 'YouTube (GGC)', 'Facebook (FNA)', 'CDN & Gaming'],
          datasets: [
            {
              data: [
                latestTelemetry.iigMbps,
                latestTelemetry.bdixMbps,
                latestTelemetry.ggcMbps,
                latestTelemetry.fnaMbps,
                latestTelemetry.cdnMbps,
              ],
              backgroundColor: ['#06b6d4', '#10b981', '#f43f5e', '#3b82f6', '#f59e0b'],
              borderColor: '#0b1222',
              borderWidth: 2,
            },
          ],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          cutout: '66%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: { color: '#cbd5e1', font: { size: 10, family: 'JetBrains Mono' }, boxWidth: 10 },
            },
          },
        },
      });
    }

    return () => {
      if (lineChartRef.current) {
        lineChartRef.current.destroy();
        lineChartRef.current = null;
      }
      if (donutChartRef.current) {
        donutChartRef.current.destroy();
        donutChartRef.current = null;
      }
    };
  }, [activeTab, telemetry, latestTelemetry]);

  const generatedScript = useMemo(
    () =>
      generateMikroTikScript({
        tiers: state.tiers,
        repositories: state.repositories,
        rosVersion,
        routerIdentity: activeRouter?.identity || activeRouter?.name || 'Core-BNG-MikroTik',
        wanInterface,
        fastTrackSafe,
      }),
    [state.tiers, state.repositories, rosVersion, activeRouter, wanInterface, fastTrackSafe]
  );

  const filteredTiers = useMemo(() => {
    const q = tierSearch.trim().toLowerCase();
    if (!q) return state.tiers;
    return state.tiers.filter((t) =>
      `${t.name} ${t.pppoeAddressList} ${t.speedtestPolicy}`.toLowerCase().includes(q)
    );
  }, [state.tiers, tierSearch]);

  const activeRepo = useMemo(
    () => state.repositories.find((r) => r.key === selectedRepoKey) || state.repositories[0],
    [state.repositories, selectedRepoKey]
  );

  const filteredRepoEntries = useMemo(() => {
    if (!activeRepo) return [];
    const q = prefixSearch.trim().toLowerCase();
    if (!q) return activeRepo.entries;
    return activeRepo.entries.filter((e) =>
      `${e.cidr} ${e.note}`.toLowerCase().includes(q)
    );
  }, [activeRepo, prefixSearch]);

  const totalPrefixesCount = useMemo(
    () => state.repositories.reduce((sum, r) => sum + r.entries.length, 0),
    [state.repositories]
  );

  // Tier CRUD Handlers
  function openAddTierModal() {
    setEditingTier(null);
    setTierForm(EMPTY_TIER_FORM);
    setTierFormError(null);
    setTierModalOpen(true);
  }

  function openEditTierModal(tier: ShaperPackageTier) {
    setEditingTier(tier);
    setTierForm({
      name: tier.name,
      monthlyFeeBdt: String(tier.monthlyFeeBdt),
      pppoeAddressList: tier.pppoeAddressList,
      iigDown: String(tier.rawIig.downMbps),
      iigUp: String(tier.rawIig.upMbps),
      bdixDown: String(tier.bdix.downMbps),
      bdixUp: String(tier.bdix.upMbps),
      ggcDown: String(tier.ggcYoutube.downMbps),
      ggcUp: String(tier.ggcYoutube.upMbps),
      fnaDown: String(tier.fnaFacebook.downMbps),
      fnaUp: String(tier.fnaFacebook.upMbps),
      cdnDown: String(tier.cdnGaming.downMbps),
      cdnUp: String(tier.cdnGaming.upMbps),
      speedtestPolicy: tier.speedtestPolicy,
      activeSubscribers: String(tier.activeSubscribers),
    });
    setTierFormError(null);
    setTierModalOpen(true);
  }

  function handleSaveTier(e: React.FormEvent) {
    e.preventDefault();
    setTierFormError(null);

    const name = tierForm.name.trim();
    if (!name) {
      setTierFormError('Package Name is required.');
      return;
    }

    const pos = (v: string, fallback: number) => Math.max(1, Math.round(Number(v) || fallback));
    const slug = slugify(name);
    const addrList = tierForm.pppoeAddressList.trim().toUpperCase().replace(/\s+/g, '_') || `PKG_${slug.toUpperCase()}`;

    const nextTier: ShaperPackageTier = {
      id: editingTier?.id || `tier-${Date.now()}`,
      name,
      slug,
      monthlyFeeBdt: Math.max(0, Math.round(Number(tierForm.monthlyFeeBdt) || 0)),
      pppoeAddressList: addrList,
      rawIig: { downMbps: pos(tierForm.iigDown, 20), upMbps: pos(tierForm.iigUp, 15) },
      bdix: { downMbps: pos(tierForm.bdixDown, 100), upMbps: pos(tierForm.bdixUp, 80) },
      ggcYoutube: { downMbps: pos(tierForm.ggcDown, 80), upMbps: pos(tierForm.ggcUp, 50) },
      fnaFacebook: { downMbps: pos(tierForm.fnaDown, 70), upMbps: pos(tierForm.fnaUp, 40) },
      cdnGaming: { downMbps: pos(tierForm.cdnDown, 80), upMbps: pos(tierForm.cdnUp, 40) },
      speedtestPolicy: tierForm.speedtestPolicy,
      activeSubscribers: Math.max(0, Math.round(Number(tierForm.activeSubscribers) || 0)),
    };

    if (editingTier) {
      setState((prev) => ({
        ...prev,
        tiers: prev.tiers.map((t) => (t.id === editingTier.id ? nextTier : t)),
      }));
      onNotify?.(`Updated shaper matrix profile "${name}".`, 'success');
    } else {
      setState((prev) => ({ ...prev, tiers: [nextTier, ...prev.tiers] }));
      onNotify?.(`Added package shaper tier "${name}".`, 'success');
    }

    setTierModalOpen(false);
    setEditingTier(null);
  }

  function handleToggleTierSpeedtest(tier: ShaperPackageTier) {
    const nextPolicy: SpeedtestPolicy =
      tier.speedtestPolicy === 'strict-iig' ? 'bdix-cache-boost' : 'strict-iig';
    setState((prev) => ({
      ...prev,
      tiers: prev.tiers.map((t) =>
        t.id === tier.id ? { ...t, speedtestPolicy: nextPolicy } : t
      ),
    }));
    onNotify?.(
      `${tier.name} Speedtest Policy set to ${
        nextPolicy === 'strict-iig' ? 'Strict Real IIG Speed (100% Accurate)' : 'BDIX/Cache Boost Mode'
      }.`,
      'success'
    );
  }

  function handleDeleteTier(id: string) {
    const target = state.tiers.find((t) => t.id === id);
    setState((prev) => ({ ...prev, tiers: prev.tiers.filter((t) => t.id !== id) }));
    setConfirmDeleteTierId(null);
    if (target) onNotify?.(`Removed shaper profile "${target.name}".`, 'success');
  }

  // Prefix CRUD Handlers
  function handleAddSinglePrefix(e: React.FormEvent) {
    e.preventDefault();
    const cidr = newCidrInput.trim();
    if (!cidr || (!cidr.includes('.') && !cidr.includes(':'))) {
      onNotify?.('Enter a valid IPv4/IPv6 prefix (e.g. 103.4.144.0/22).', 'error');
      return;
    }
    const normalizedCidr = cidr.includes('/') ? cidr : `${cidr}/32`;
    setState((prev) => ({
      ...prev,
      repositories: prev.repositories.map((repo) =>
        repo.key === selectedRepoKey
          ? {
              ...repo,
              entries: [
                {
                  id: `pfx-${Date.now()}`,
                  cidr: normalizedCidr,
                  note: newCidrNote.trim() || 'Manual NOC Prefix Entry',
                },
                ...repo.entries,
              ],
            }
          : repo
      ),
    }));
    setNewCidrInput('');
    setNewCidrNote('');
    onNotify?.(`Added ${normalizedCidr} to ${selectedRepoKey}.`, 'success');
  }

  function handleBulkImportPrefixes() {
    const rawLines = bulkText
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter((s) => s && (s.includes('.') || s.includes(':')));
    if (rawLines.length === 0) return;

    const newEntries: PrefixEntry[] = rawLines.map((line, idx) => ({
      id: `pfx-bulk-${Date.now()}-${idx}`,
      cidr: line.includes('/') ? line : `${line}/32`,
      note: 'Bulk Imported Prefix',
    }));

    setState((prev) => ({
      ...prev,
      repositories: prev.repositories.map((repo) =>
        repo.key === selectedRepoKey
          ? { ...repo, entries: [...newEntries, ...repo.entries] }
          : repo
      ),
    }));
    setBulkText('');
    setBulkModalOpen(false);
    onNotify?.(`Imported ${newEntries.length} prefixes into ${selectedRepoKey}.`, 'success');
  }

  function handleDeletePrefix(repoKey: PrefixRepoKey, entryId: string) {
    setState((prev) => ({
      ...prev,
      repositories: prev.repositories.map((repo) =>
        repo.key === repoKey
          ? { ...repo, entries: repo.entries.filter((e) => e.id !== entryId) }
          : repo
      ),
    }));
  }

  function handleSyncAddressListsToMikroTik() {
    if (syncingPrefixes) return;
    setSyncingPrefixes(true);
    const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
    window.setTimeout(() => {
      setState((prev) => ({
        ...prev,
        repositories: prev.repositories.map((r) => ({ ...r, lastSyncedAt: nowStr.slice(0, 16) })),
        pushLogs: [
          {
            id: `push-al-${Date.now()}`,
            timestamp: nowStr,
            routerName: activeRouter?.name || 'Core-BNG-MikroTik',
            rosVersion,
            action: '1-Click Address-Lists Sync',
            summary: `Synced ${totalPrefixesCount} prefixes across ${state.repositories.length} lists (BDIX, GGC, FNA, OCA, Ookla, CDN)`,
            pppoeDropped: 0,
          },
          ...prev.pushLogs.slice(0, 14),
        ],
      }));
      setSyncingPrefixes(false);
      onNotify?.(
        `Synced ${totalPrefixesCount} IP prefixes across ${state.repositories.length} Address-Lists to ${activeRouter?.name || 'MikroTik BNG'} (0 PPPoE drops).`,
        'success'
      );
    }, 650);
  }

  // Script Copy / Download / Live Push Simulation
  function handleCopyScript() {
    navigator.clipboard?.writeText(generatedScript);
    setCopiedScript(true);
    onNotify?.('Copied idempotent MikroTik RouterOS script to clipboard.', 'success');
    window.setTimeout(() => setCopiedScript(false), 1800);
  }

  function handleDownloadRsc() {
    const blob = new Blob([generatedScript], { type: 'text/plain;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `FiberCore_Bandwidth_Shaper_${rosVersion}_${new Date().toISOString().slice(0, 10)}.rsc`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    onNotify?.(`Downloaded MikroTik ${rosVersion.toUpperCase()} .rsc configuration script.`, 'success');
  }

  const PUSH_STAGES = [
    'Authenticating MikroTik REST/API session',
    'Syncing idempotent IP Address-Lists (BDIX, GGC, FNA, OCA, Ookla)',
    'Applying Mangle connection & packet marks (passthrough=no)',
    'Deploying PCQ Queue Types & Queue Tree leaves (0 PPPoE drops)',
  ];

  function handleSimulateLiveApiPush() {
    if (pushingApi) return;
    setPushingApi(true);
    setPushStepIndex(0);

    PUSH_STAGES.forEach((_, idx) => {
      window.setTimeout(() => {
        setPushStepIndex(idx);
        if (idx === PUSH_STAGES.length - 1) {
          window.setTimeout(() => {
            const nowStr = new Date().toISOString().replace('T', ' ').slice(0, 19);
            setState((prev) => ({
              ...prev,
              repositories: prev.repositories.map((r) => ({ ...r, lastSyncedAt: nowStr.slice(0, 16) })),
              pushLogs: [
                {
                  id: `push-full-${Date.now()}`,
                  timestamp: nowStr,
                  routerName: activeRouter?.name || 'Core-BNG-MikroTik',
                  rosVersion,
                  action: 'Full Queue Tree + Mangle + Address-Lists Push',
                  summary: `Deployed ${state.tiers.length} Package Tiers (${state.tiers.length * 10} PCQ Queues) & ${totalPrefixesCount} Prefixes`,
                  pppoeDropped: 0,
                },
                ...prev.pushLogs.slice(0, 14),
              ],
            }));
            setPushingApi(false);
            setPushStepIndex(PUSH_STAGES.length);
            onNotify?.(
              `Deployed Smart Shaper (${rosVersion.toUpperCase()}) to ${activeRouter?.name || 'MikroTik BNG'} — ${activeRouter?.activePppoeSessions || 0} active PPPoE sessions preserved with 0 drops.`,
              'success'
            );
          }, 420);
        }
      }, idx * 420);
    });
  }

  const tabs: Array<{
    id: ShaperTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    badge?: string;
  }> = [
    { id: 'matrix', label: 'Package Bandwidth Matrix', icon: Sliders, badge: String(state.tiers.length) },
    { id: 'prefixes', label: 'IP Prefix & Cache Lists', icon: ListFilter, badge: String(totalPrefixesCount) },
    { id: 'generator', label: 'MikroTik Queue & Mangle', icon: Terminal, badge: rosVersion.toUpperCase() },
    { id: 'telemetry', label: 'Live Category Throughput', icon: Activity, badge: `${liveMetrics.cacheHitRatioPct}% Hit` },
  ];

  return (
    <div className="space-y-5">
      {/* Header & Target Core/BNG Router Selector */}
      <div className="neu-obsidian-frame rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-cyan-400">
              <Gauge className="h-3.5 w-3.5" />
              <span>MikroTik Core / BNG Traffic Engineering · /noc/bandwidth-shaper</span>
            </div>
            <h2 className="mt-1 font-display text-lg font-bold text-slate-100">
              Smart Bandwidth &amp; Cache Shaper (IIG, BDIX, GGC, FNA &amp; Speedtest Controller)
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Define multi-tier per-package speeds, enforce honest Speedtest policies, sync BDIX/GGC/FNA/OCA/Ookla IP lists, and deploy zero-drop PCQ Queue Trees to MikroTik Core/BNG routers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-2 rounded-lg border border-slate-700/80 bg-[#080e1c] px-2.5 py-1.5">
              <Router className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
              <select
                value={activeRouter?.id || ''}
                onChange={(e) => setSelectedRouterId(e.target.value)}
                className="bg-transparent font-mono text-xs font-semibold text-slate-100 focus:outline-none cursor-pointer"
              >
                {routerOptions.map((r) => (
                  <option key={r.id} value={r.id} className="bg-slate-900 text-slate-100">
                    {r.name} ({r.host})
                  </option>
                ))}
              </select>
            </div>

            <button
              type="button"
              onClick={handleSimulateLiveApiPush}
              disabled={pushingApi}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Send className="h-3.5 w-3.5" />
              <span>{pushingApi ? 'Pushing to MikroTik...' : '1-Click Push to Core BNG'}</span>
            </button>
          </div>
        </div>

        {/* Live Telemetry Summary Strip (Always Visible Across Tabs) */}
        <div className="grid grid-cols-2 gap-2.5 border-t border-slate-800/80 pt-3.5 sm:grid-cols-3 lg:grid-cols-6 font-mono tabular-nums">
          <div className="rounded-lg border border-cyan-500/30 bg-[#080e1c] px-3 py-2">
            <div className="text-[10px] uppercase text-slate-400">Raw IIG Live</div>
            <div className="mt-0.5 text-sm font-bold text-cyan-300">
              {latestTelemetry.iigMbps.toLocaleString()} Mbps
            </div>
          </div>
          <div className="rounded-lg border border-emerald-500/30 bg-[#080e1c] px-3 py-2">
            <div className="text-[10px] uppercase text-slate-400">BDIX Peering</div>
            <div className="mt-0.5 text-sm font-bold text-emerald-300">
              {latestTelemetry.bdixMbps.toLocaleString()} Mbps
            </div>
          </div>
          <div className="rounded-lg border border-rose-500/30 bg-[#080e1c] px-3 py-2">
            <div className="text-[10px] uppercase text-slate-400">YouTube (GGC)</div>
            <div className="mt-0.5 text-sm font-bold text-rose-300">
              {latestTelemetry.ggcMbps.toLocaleString()} Mbps
            </div>
          </div>
          <div className="rounded-lg border border-blue-500/30 bg-[#080e1c] px-3 py-2">
            <div className="text-[10px] uppercase text-slate-400">Facebook (FNA)</div>
            <div className="mt-0.5 text-sm font-bold text-blue-300">
              {latestTelemetry.fnaMbps.toLocaleString()} Mbps
            </div>
          </div>
          <div className="rounded-lg border border-amber-500/30 bg-[#080e1c] px-3 py-2">
            <div className="text-[10px] uppercase text-slate-400">Cache Hit Ratio</div>
            <div className="mt-0.5 text-sm font-bold text-amber-300">
              {liveMetrics.cacheHitRatioPct}%
            </div>
          </div>
          <div className="rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2">
            <div className="text-[10px] uppercase text-slate-400">Active BNG PPPoE</div>
            <div className="mt-0.5 text-sm font-bold text-slate-100">
              {(activeRouter?.activePppoeSessions || 0).toLocaleString()} · CPU {activeRouter?.cpuLoad ?? 16}%
            </div>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 border-t border-slate-800/80 pt-3.5">
          {tabs.map((t) => {
            const Icon = t.icon;
            const active = activeTab === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setActiveTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors cursor-pointer ${
                  active
                    ? 'bg-cyan-600 text-white'
                    : 'border border-slate-800 bg-[#080e1c] text-slate-300 hover:border-cyan-500/40 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5 shrink-0" />
                <span>{t.label}</span>
                {t.badge && (
                  <span
                    className={`ml-0.5 rounded px-1.5 py-0.5 font-mono text-[10px] ${
                      active ? 'bg-slate-950/30 text-white' : 'bg-slate-800 text-cyan-300'
                    }`}
                  >
                    {t.badge}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* =================================================================== */}
      {/* TAB 1: PACKAGE-WISE MULTI-TIER BANDWIDTH MATRIX                     */}
      {/* =================================================================== */}
      {activeTab === 'matrix' && (
        <div className="noc-card rounded-xl p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
            <div className="relative min-w-[240px] flex-1 max-w-md">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
              <input
                type="text"
                value={tierSearch}
                onChange={(e) => setTierSearch(e.target.value)}
                placeholder="Filter package tiers or MikroTik PPPoE address-list..."
                className="w-full rounded-lg border border-slate-700/80 bg-[#080e1c] py-2 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
              />
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveTab('generator')}
                className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-cyan-200 hover:text-white cursor-pointer"
              >
                <Terminal className="h-3.5 w-3.5 text-cyan-400" />
                <span>Preview Queue Tree Script</span>
              </button>
              <button
                type="button"
                onClick={openAddTierModal}
                className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>+ Add Package Tier</span>
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[1120px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                  <th className="py-2.5 pr-3">Package Tier &amp; Address-List</th>
                  <th className="py-2.5 px-3 text-right">Raw / IIG (Dn / Up)</th>
                  <th className="py-2.5 px-3 text-right">BDIX Peering</th>
                  <th className="py-2.5 px-3 text-right">GGC (YouTube)</th>
                  <th className="py-2.5 px-3 text-right">FNA (Facebook)</th>
                  <th className="py-2.5 px-3 text-right">CDN &amp; Gaming</th>
                  <th className="py-2.5 px-3">Speedtest Policy (Fast.com &amp; Ookla)</th>
                  <th className="py-2.5 pl-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredTiers.map((tier) => (
                  <tr key={tier.id} className="transition-colors hover:bg-slate-800/30">
                    <td className="py-3.5 pr-3 align-top">
                      <div className="font-semibold text-slate-100">{tier.name}</div>
                      <div className="mt-0.5 font-mono text-[10px] text-cyan-300">
                        list={tier.pppoeAddressList}
                      </div>
                      <div className="mt-0.5 font-mono text-[10px] text-slate-500 tabular-nums">
                        ৳{tier.monthlyFeeBdt.toLocaleString()}/mo · {tier.activeSubscribers} PPPoE users
                      </div>
                    </td>

                    <td className="py-3.5 px-3 align-top text-right font-mono tabular-nums whitespace-nowrap">
                      <div className="font-bold text-cyan-300">
                        ↓ {tier.rawIig.downMbps}M / ↑ {tier.rawIig.upMbps}M
                      </div>
                      <div className="text-[10px] text-slate-500">International CIR</div>
                    </td>

                    <td className="py-3.5 px-3 align-top text-right font-mono tabular-nums whitespace-nowrap">
                      <div className="font-bold text-emerald-300">
                        ↓ {tier.bdix.downMbps}M / ↑ {tier.bdix.upMbps}M
                      </div>
                      <div className="text-[10px] text-slate-500">Local IXP</div>
                    </td>

                    <td className="py-3.5 px-3 align-top text-right font-mono tabular-nums whitespace-nowrap">
                      <div className="font-bold text-rose-300">
                        ↓ {tier.ggcYoutube.downMbps}M / ↑ {tier.ggcYoutube.upMbps}M
                      </div>
                      <div className="text-[10px] text-slate-500">Google Cache</div>
                    </td>

                    <td className="py-3.5 px-3 align-top text-right font-mono tabular-nums whitespace-nowrap">
                      <div className="font-bold text-blue-300">
                        ↓ {tier.fnaFacebook.downMbps}M / ↑ {tier.fnaFacebook.upMbps}M
                      </div>
                      <div className="text-[10px] text-slate-500">Meta Edge</div>
                    </td>

                    <td className="py-3.5 px-3 align-top text-right font-mono tabular-nums whitespace-nowrap">
                      <div className="font-bold text-amber-300">
                        ↓ {tier.cdnGaming.downMbps}M / ↑ {tier.cdnGaming.upMbps}M
                      </div>
                      <div className="text-[10px] text-slate-500">Akamai / Steam</div>
                    </td>

                    <td className="py-3.5 px-3 align-top">
                      <button
                        type="button"
                        onClick={() => handleToggleTierSpeedtest(tier)}
                        title="Click to switch Speedtest policy"
                        className={`inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] font-semibold cursor-pointer ${
                          tier.speedtestPolicy === 'strict-iig'
                            ? 'border-emerald-500/45 bg-emerald-500/15 text-emerald-300'
                            : 'border-amber-500/45 bg-amber-500/15 text-amber-300'
                        }`}
                      >
                        <ShieldCheck className="h-3 w-3 shrink-0" />
                        <span>
                          {tier.speedtestPolicy === 'strict-iig'
                            ? 'Strict Real IIG (100% Accurate)'
                            : 'BDIX / Cache Boost Mode'}
                        </span>
                      </button>
                    </td>

                    <td className="py-3.5 pl-3 align-top text-right whitespace-nowrap">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => openEditTierModal(tier)}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/80 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:border-cyan-500/50 cursor-pointer"
                        >
                          <Edit3 className="h-3 w-3" />
                          <span>Edit</span>
                        </button>
                        {confirmDeleteTierId === tier.id ? (
                          <button
                            type="button"
                            onClick={() => handleDeleteTier(tier.id)}
                            className="rounded-md bg-rose-600 px-2.5 py-1 text-[10px] font-bold text-white hover:bg-rose-500 cursor-pointer"
                          >
                            Confirm
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteTierId(tier.id)}
                            className="rounded-md border border-slate-700 bg-slate-800/80 p-1.5 text-slate-400 hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: AUTOMATED IP PREFIX & CACHE LIST MANAGER                     */}
      {/* =================================================================== */}
      {activeTab === 'prefixes' && (
        <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
          {/* Left Repository List */}
          <div className="noc-card rounded-xl p-4 space-y-3 lg:col-span-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="font-display text-sm font-bold text-slate-100">
                  MikroTik Address-List Repos
                </h3>
                <p className="text-[11px] text-slate-400">
                  {totalPrefixesCount} prefixes across {state.repositories.length} lists
                </p>
              </div>
              <Database className="h-4 w-4 text-cyan-400" />
            </div>

            <div className="space-y-1.5">
              {state.repositories.map((repo) => {
                const selected = repo.key === selectedRepoKey;
                return (
                  <button
                    key={repo.key}
                    type="button"
                    onClick={() => setSelectedRepoKey(repo.key)}
                    className={`w-full rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      selected
                        ? 'border-cyan-500/60 bg-cyan-500/10'
                        : 'border-slate-800 bg-[#080e1c] hover:border-slate-700'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-mono text-xs font-bold text-cyan-300">
                        {repo.key}
                      </span>
                      <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono text-[10px] font-bold text-slate-200 tabular-nums">
                        {repo.entries.length} CIDRs
                      </span>
                    </div>
                    <div className="mt-1 text-xs font-semibold text-slate-200">{repo.title}</div>
                    <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                      Synced: {repo.lastSyncedAt}
                    </div>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleSyncAddressListsToMikroTik}
              disabled={syncingPrefixes}
              className="w-full inline-flex items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${syncingPrefixes ? 'animate-spin' : ''}`} />
              <span>
                {syncingPrefixes
                  ? 'Syncing Address-Lists to MikroTik...'
                  : '1-Click Sync Address-Lists to MikroTik'}
              </span>
            </button>
          </div>

          {/* Right Active Repository Editor */}
          {activeRepo && (
            <div className="noc-card rounded-xl p-5 space-y-4 lg:col-span-8">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-4">
                <div>
                  <div className="font-mono text-[11px] font-bold text-cyan-400">
                    /ip firewall address-list · list={activeRepo.key}
                  </div>
                  <h3 className="mt-0.5 font-display text-base font-bold text-slate-100">
                    {activeRepo.title}
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-400">{activeRepo.description}</p>
                </div>
                <button
                  type="button"
                  onClick={() => setBulkModalOpen(true)}
                  className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:text-white cursor-pointer"
                >
                  <Plus className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Bulk Paste CIDRs</span>
                </button>
              </div>

              {/* Add Single Prefix Inline Form */}
              <form
                onSubmit={handleAddSinglePrefix}
                className="grid grid-cols-1 gap-2.5 sm:grid-cols-12"
              >
                <input
                  type="text"
                  value={newCidrInput}
                  onChange={(e) => setNewCidrInput(e.target.value)}
                  placeholder="Add CIDR (e.g. 103.248.14.0/24)"
                  className="rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-cyan-200 focus:border-cyan-500 focus:outline-none sm:col-span-4"
                />
                <input
                  type="text"
                  value={newCidrNote}
                  onChange={(e) => setNewCidrNote(e.target.value)}
                  placeholder="Comment / Node description (optional)"
                  className="rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none sm:col-span-5"
                />
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg bg-cyan-600 px-3 py-2 text-xs font-semibold text-white hover:bg-cyan-500 cursor-pointer sm:col-span-3"
                >
                  <Plus className="h-3.5 w-3.5" />
                  <span>Add Prefix</span>
                </button>
              </form>

              {/* Search Prefixes */}
              <div className="relative max-w-md">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                <input
                  type="text"
                  value={prefixSearch}
                  onChange={(e) => setPrefixSearch(e.target.value)}
                  placeholder={`Search inside ${activeRepo.key}...`}
                  className="w-full rounded-lg border border-slate-700/80 bg-[#080e1c] py-1.5 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div className="max-h-[380px] overflow-y-auto rounded-lg border border-slate-800">
                <table className="w-full text-left text-xs">
                  <thead className="sticky top-0 bg-[#0c1426] border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                    <tr>
                      <th className="py-2 px-3">IPv4 / IPv6 Prefix</th>
                      <th className="py-2 px-3">List Name</th>
                      <th className="py-2 px-3">Description / Comment</th>
                      <th className="py-2 px-3 text-right">Remove</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredRepoEntries.map((entry) => (
                      <tr key={entry.id} className="hover:bg-slate-800/30">
                        <td className="py-2.5 px-3 font-mono font-bold text-cyan-300">
                          {entry.cidr}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-[10px] text-slate-400">
                          {activeRepo.key}
                        </td>
                        <td className="py-2.5 px-3 text-slate-300">{entry.note}</td>
                        <td className="py-2.5 px-3 text-right">
                          <button
                            type="button"
                            onClick={() => handleDeletePrefix(activeRepo.key, entry.id)}
                            className="rounded border border-slate-700 p-1 text-slate-400 hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                          >
                            <Trash2 className="h-3 w-3" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: 1-CLICK IDEMPOTENT MIKROTIK QUEUE TREE & MANGLE GENERATOR    */}
      {/* =================================================================== */}
      {activeTab === 'generator' && (
        <div className="space-y-5">
          <div className="noc-card rounded-xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 font-mono text-[11px] font-bold text-cyan-400">
                  <Terminal className="h-3.5 w-3.5" />
                  <span>Idempotent RouterOS Script &amp; Live API Deployer</span>
                </div>
                <h3 className="mt-0.5 font-display text-base font-bold text-slate-100">
                  MikroTik Address-List + Mangle (passthrough=no) + PCQ Queue Tree
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Safely re-runnable script tagged <code className="font-mono text-cyan-300">fibercore-shaper</code> — updates speed limits &amp; Speedtest policies with zero PPPoE session drops.
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer"
                >
                  {copiedScript ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-cyan-400" />
                  )}
                  <span>{copiedScript ? 'Copied' : 'Copy Script'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleDownloadRsc}
                  className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Download .rsc</span>
                </button>
                <button
                  type="button"
                  onClick={handleSimulateLiveApiPush}
                  disabled={pushingApi}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-emerald-500 disabled:opacity-60 cursor-pointer"
                >
                  <Send className="h-3.5 w-3.5" />
                  <span>{pushingApi ? 'Deploying via API...' : 'Push Live to MikroTik'}</span>
                </button>
              </div>
            </div>

            {/* Generator Options */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  RouterOS Target Version
                </label>
                <div className="inline-flex w-full rounded-lg border border-slate-700 bg-[#080e1c] p-0.5">
                  {(['v7', 'v6'] as RouterOsTarget[]).map((ver) => (
                    <button
                      key={ver}
                      type="button"
                      onClick={() => setRosVersion(ver)}
                      className={`flex-1 rounded-md py-1.5 font-mono text-xs font-bold cursor-pointer ${
                        rosVersion === ver
                          ? 'bg-cyan-600 text-white'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      RouterOS {ver.toUpperCase()}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Upstream WAN Interface (Upload Parent)
                </label>
                <input
                  type="text"
                  value={wanInterface}
                  onChange={(e) => setWanInterface(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-cyan-200 focus:border-cyan-500 focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  FastTrack CPU Compatibility
                </label>
                <button
                  type="button"
                  onClick={() => setFastTrackSafe((v) => !v)}
                  className={`flex w-full items-center justify-between rounded-lg border px-3 py-2 text-xs font-semibold cursor-pointer ${
                    fastTrackSafe
                      ? 'border-emerald-500/45 bg-emerald-500/10 text-emerald-300'
                      : 'border-slate-700 bg-[#080e1c] text-slate-400'
                  }`}
                >
                  <span>Bypass Marked Packets from FastTrack</span>
                  <span className="font-mono text-[10px] font-bold">
                    {fastTrackSafe ? 'ENABLED' : 'OFF'}
                  </span>
                </button>
              </div>
            </div>

            {/* Live Push Progress Stepper */}
            {(pushingApi || pushStepIndex >= 0) && (
              <div className="rounded-xl border border-cyan-500/35 bg-[#070d1a] p-4 space-y-2">
                <div className="flex items-center justify-between text-xs font-bold text-cyan-300">
                  <span className="inline-flex items-center gap-1.5">
                    <Cpu className="h-3.5 w-3.5" />
                    MikroTik Live API Push — {activeRouter?.name} ({activeRouter?.host})
                  </span>
                  <span className="font-mono text-[11px] text-emerald-400">
                    {pushingApi ? 'In Progress...' : 'Completed · 0 PPPoE Sessions Dropped'}
                  </span>
                </div>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-4">
                  {PUSH_STAGES.map((stage, idx) => {
                    const done = pushStepIndex > idx || (!pushingApi && pushStepIndex >= PUSH_STAGES.length);
                    const active = pushingApi && pushStepIndex === idx;
                    return (
                      <div
                        key={stage}
                        className={`rounded-lg border px-2.5 py-2 text-[11px] ${
                          done
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
                            : active
                              ? 'border-cyan-500/50 bg-cyan-500/15 text-cyan-200'
                              : 'border-slate-800 bg-[#0b1222] text-slate-500'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 font-mono text-[10px] font-bold">
                          <CheckCircle2 className="h-3 w-3 shrink-0" />
                          <span>STEP {idx + 1}</span>
                        </div>
                        <div className="mt-0.5 leading-snug">{stage}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Generated Script Viewer */}
            <pre className="max-h-[430px] overflow-auto rounded-xl border border-slate-800 bg-[#060a14] p-4 font-mono text-[11px] leading-relaxed text-cyan-100">
              {generatedScript}
            </pre>
          </div>

          {/* Deployment History Log */}
          <div className="noc-card rounded-xl p-5 space-y-3">
            <h4 className="font-display text-sm font-bold text-slate-100">
              Recent MikroTik Push &amp; Sync Audit Trail
            </h4>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-800 text-[10px] uppercase tracking-wider text-slate-400">
                    <th className="py-2 pr-3">Timestamp</th>
                    <th className="py-2 px-3">Core / BNG Router</th>
                    <th className="py-2 px-3">Action</th>
                    <th className="py-2 px-3">Summary</th>
                    <th className="py-2 pl-3 text-right">PPPoE Drops</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {state.pushLogs.map((log) => (
                    <tr key={log.id}>
                      <td className="py-2.5 pr-3 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                        {log.timestamp}
                      </td>
                      <td className="py-2.5 px-3 font-mono font-semibold text-cyan-300 whitespace-nowrap">
                        {log.routerName} ({log.rosVersion.toUpperCase()})
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-100">{log.action}</td>
                      <td className="py-2.5 px-3 text-slate-300">{log.summary}</td>
                      <td className="py-2.5 pl-3 text-right font-mono font-bold text-emerald-400">
                        {log.pppoeDropped} drops
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: LIVE CATEGORY THROUGHPUT DASHBOARD                           */}
      {/* =================================================================== */}
      {activeTab === 'telemetry' && (
        <div className="space-y-5">
          {/* Controls */}
          <div className="noc-card rounded-xl p-4 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <Zap className="h-4 w-4 text-amber-400" />
              <span className="text-xs font-bold text-slate-100">
                Live Category Traffic Split — {activeRouter?.name}
              </span>
              <span className="font-mono text-[11px] text-cyan-300 tabular-nums">
                Total: {(liveMetrics.totalMbps / 1000).toFixed(2)} Gbps
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-lg border border-slate-700 bg-[#080e1c] p-0.5 text-[11px]">
                {(
                  [
                    ['peak', 'Evening Peak'],
                    ['daytime', 'Daytime Office'],
                    ['night', 'Off-Peak Night'],
                  ] as const
                ).map(([key, label]) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setLoadProfile(key)}
                    className={`rounded-md px-2.5 py-1 font-semibold cursor-pointer ${
                      loadProfile === key ? 'bg-cyan-600 text-white' : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <button
                type="button"
                onClick={() => setLiveStreaming((v) => !v)}
                className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer"
              >
                {liveStreaming ? (
                  <>
                    <Pause className="h-3.5 w-3.5 text-amber-400" />
                    <span>Pause Feed</span>
                  </>
                ) : (
                  <>
                    <Play className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Resume Feed</span>
                  </>
                )}
              </button>
            </div>
          </div>

          {/* 5 Live Category Split Gauges */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {[
              {
                label: 'Raw IIG Internet',
                mbps: latestTelemetry.iigMbps,
                bar: 'bg-cyan-500',
                text: 'text-cyan-300',
                sub: 'Paid International Transit',
              },
              {
                label: 'BDIX Peering',
                mbps: latestTelemetry.bdixMbps,
                bar: 'bg-emerald-500',
                text: 'text-emerald-300',
                sub: 'Local IXP & Domestic',
              },
              {
                label: 'YouTube (GGC)',
                mbps: latestTelemetry.ggcMbps,
                bar: 'bg-rose-500',
                text: 'text-rose-300',
                sub: 'On-Net Google Cache',
              },
              {
                label: 'Facebook (FNA)',
                mbps: latestTelemetry.fnaMbps,
                bar: 'bg-blue-500',
                text: 'text-blue-300',
                sub: 'Meta Edge Appliance',
              },
              {
                label: 'Cache Hit Ratio',
                mbps: liveMetrics.cachedOffloadMbps,
                bar: 'bg-amber-500',
                text: 'text-amber-300',
                sub: `Saves ~৳${liveMetrics.estimatedMonthlySavingsBdt.toLocaleString()}/mo IIG`,
                isRatio: true,
              },
            ].map((card) => {
              const pct =
                card.isRatio
                  ? liveMetrics.cacheHitRatioPct
                  : liveMetrics.totalMbps > 0
                    ? Number(((card.mbps / liveMetrics.totalMbps) * 100).toFixed(1))
                    : 0;
              return (
                <div key={card.label} className="noc-card rounded-xl p-4 space-y-2">
                  <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                    <span>{card.label}</span>
                    <span className={`font-mono font-bold ${card.text}`}>{pct}%</span>
                  </div>
                  <div className={`font-mono text-xl font-bold tabular-nums ${card.text}`}>
                    {card.isRatio
                      ? `${liveMetrics.cacheHitRatioPct}%`
                      : `${card.mbps.toLocaleString()} Mbps`}
                  </div>
                  <div className="h-1.5 w-full overflow-hidden rounded bg-slate-800">
                    <div
                      className={`h-full rounded transition-all duration-300 ${card.bar}`}
                      style={{ width: `${Math.min(100, pct)}%` }}
                    />
                  </div>
                  <div className="text-[11px] text-slate-400">{card.sub}</div>
                </div>
              );
            })}
          </div>

          {/* Charts Grid */}
          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div className="noc-card rounded-xl p-5 lg:col-span-8">
              <div className="mb-3 flex items-center justify-between">
                <div>
                  <h4 className="font-display text-sm font-bold text-slate-100">
                    Real-Time Category Throughput Trend (Mbps)
                  </h4>
                  <p className="text-[11px] text-slate-400">
                    Live queue-tree packet mark telemetry across IIG, BDIX, GGC, FNA &amp; CDN/Gaming
                  </p>
                </div>
                <Globe className="h-4 w-4 text-cyan-400" />
              </div>
              <div className="h-72">
                <canvas ref={lineCanvasRef} />
              </div>
            </div>

            <div className="noc-card rounded-xl p-5 lg:col-span-4 flex flex-col justify-between">
              <div className="mb-3">
                <h4 className="font-display text-sm font-bold text-slate-100">
                  Traffic Offload Share
                </h4>
                <p className="text-[11px] text-slate-400">
                  Local Cache &amp; BDIX vs. International IIG Transit
                </p>
              </div>
              <div className="h-64">
                <canvas ref={donutCanvasRef} />
              </div>
              <div className="mt-3 rounded-lg border border-emerald-500/30 bg-emerald-950/20 px-3 py-2 text-center font-mono text-xs text-emerald-300">
                Offloaded {(liveMetrics.cachedOffloadMbps / 1000).toFixed(2)} Gbps ({liveMetrics.cacheHitRatioPct}%) off Paid IIG
              </div>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: ADD / EDIT PACKAGE TIER                                      */}
      {/* =================================================================== */}
      {tierModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-700/80 bg-[#0b1222] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-cyan-400">
                  <Layers className="h-3.5 w-3.5" />
                  <span>Multi-Tier Package Shaper Configuration</span>
                </div>
                <h3 className="mt-0.5 font-display text-base font-bold text-slate-100">
                  {editingTier ? `Edit Tier — ${editingTier.name}` : '+ Add Package Bandwidth Tier'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setTierModalOpen(false)}
                className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveTier} className="mt-5 space-y-4">
              {tierFormError && (
                <div className="rounded-lg border border-rose-500/50 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                  {tierFormError}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="sm:col-span-2">
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Package Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={tierForm.name}
                    onChange={(e) => setTierForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="e.g. Super Fiber 40 Mbps"
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Monthly Fee (BDT)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={tierForm.monthlyFeeBdt}
                    onChange={(e) => setTierForm((f) => ({ ...f, monthlyFeeBdt: e.target.value }))}
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-slate-100"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    MikroTik PPPoE Address-List
                  </label>
                  <input
                    type="text"
                    value={tierForm.pppoeAddressList}
                    onChange={(e) =>
                      setTierForm((f) => ({ ...f, pppoeAddressList: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-cyan-200"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Active Subscribers
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={tierForm.activeSubscribers}
                    onChange={(e) =>
                      setTierForm((f) => ({ ...f, activeSubscribers: e.target.value }))
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-slate-100"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                    Speedtest Policy (Fast.com &amp; Ookla)
                  </label>
                  <select
                    value={tierForm.speedtestPolicy}
                    onChange={(e) =>
                      setTierForm((f) => ({
                        ...f,
                        speedtestPolicy: e.target.value as SpeedtestPolicy,
                      }))
                    }
                    className="w-full rounded-lg border border-emerald-500/40 bg-[#080e1c] px-3 py-2 text-xs text-emerald-200 focus:border-cyan-500 focus:outline-none"
                  >
                    <option value="strict-iig">Strict Real IIG Speed (100% Accurate)</option>
                    <option value="bdix-cache-boost">BDIX/Cache Boost Mode</option>
                  </select>
                </div>
              </div>

              {/* 5 Granular Category Speed Limits */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {[
                  {
                    title: 'Raw / IIG Internet',
                    tone: 'border-cyan-500/35 text-cyan-300',
                    dnKey: 'iigDown' as const,
                    upKey: 'iigUp' as const,
                  },
                  {
                    title: 'BDIX & Local Peering',
                    tone: 'border-emerald-500/35 text-emerald-300',
                    dnKey: 'bdixDown' as const,
                    upKey: 'bdixUp' as const,
                  },
                  {
                    title: 'GGC (Google / YouTube)',
                    tone: 'border-rose-500/35 text-rose-300',
                    dnKey: 'ggcDown' as const,
                    upKey: 'ggcUp' as const,
                  },
                  {
                    title: 'FNA (Facebook / Meta)',
                    tone: 'border-blue-500/35 text-blue-300',
                    dnKey: 'fnaDown' as const,
                    upKey: 'fnaUp' as const,
                  },
                  {
                    title: 'CDN & Gaming Cache',
                    tone: 'border-amber-500/35 text-amber-300',
                    dnKey: 'cdnDown' as const,
                    upKey: 'cdnUp' as const,
                  },
                ].map((cat) => (
                  <div
                    key={cat.title}
                    className={`rounded-xl border bg-[#080e1c] p-3 space-y-2 ${cat.tone.split(' ')[0]}`}
                  >
                    <div className={`text-xs font-bold ${cat.tone.split(' ')[1]}`}>{cat.title}</div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[10px] text-slate-400">
                          Download (Mbps)
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={tierForm[cat.dnKey]}
                          onChange={(e) =>
                            setTierForm((f) => ({ ...f, [cat.dnKey]: e.target.value }))
                          }
                          className="w-full rounded-md border border-slate-700 bg-[#0b1222] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] text-slate-400">
                          Upload (Mbps)
                        </label>
                        <input
                          type="number"
                          min="1"
                          value={tierForm[cat.upKey]}
                          onChange={(e) =>
                            setTierForm((f) => ({ ...f, [cat.upKey]: e.target.value }))
                          }
                          className="w-full rounded-md border border-slate-700 bg-[#0b1222] px-2.5 py-1.5 font-mono text-xs text-slate-100"
                        />
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-2 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setTierModalOpen(false)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>{editingTier ? 'Save Shaper Profile' : 'Create Shaper Profile'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL: BULK PASTE CIDR PREFIXES                                     */}
      {/* =================================================================== */}
      {bulkModalOpen && activeRepo && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0b1222] p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="font-display text-sm font-bold text-slate-100">
                Bulk Paste Prefixes → {activeRepo.key}
              </h3>
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                className="rounded-lg border border-slate-700 p-1 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <textarea
              rows={6}
              value={bulkText}
              onChange={(e) => setBulkText(e.target.value)}
              placeholder={'103.4.144.0/22\n103.106.118.0/23\n2401:e840::/32'}
              className="w-full rounded-lg border border-slate-700 bg-[#080e1c] p-3 font-mono text-xs text-cyan-200 focus:border-cyan-500 focus:outline-none"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setBulkModalOpen(false)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleBulkImportPrefixes}
                className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 cursor-pointer"
              >
                Import Prefixes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

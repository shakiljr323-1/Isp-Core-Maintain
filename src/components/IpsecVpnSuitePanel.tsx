import React, { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Code2,
  Copy,
  Download,
  Lock,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Trash2,
  Wifi,
  WifiOff,
} from 'lucide-react';
import { PopStation } from '../types';

export type IkeVersion = 'IKEv2' | 'IKEv1';
export type IpsecEncryption = 'aes-256-gcm' | 'aes-256-cbc' | 'chacha20-poly1305';
export type IpsecAuth = 'sha256' | 'sha384' | 'sha512';
export type DhGroup = 'modp2048' | 'modp3072' | 'modp4096' | 'ecp256';
export type TunnelStatus = 'Established' | 'Rekeying' | 'Down';
export type VendorConfigFormat = 'mikrotik-v7' | 'cisco-ios' | 'strongswan' | 'juniper-srx';

export interface IpsecTunnel {
  id: string;
  name: string;
  siteAName: string;
  siteBName: string;
  localWanIp: string;
  remotePeerIp: string;
  localSubnet: string;
  remoteSubnet: string;
  ikeVersion: IkeVersion;
  encryption: IpsecEncryption;
  authHash: IpsecAuth;
  dhGroup: DhGroup;
  pfsGroup: DhGroup;
  lifetimeSec: number;
  dpdIntervalSec: number;
  hasPsk: boolean;
  status: TunnelStatus;
  phase1State: 'UP' | 'NEGOTIATING' | 'DOWN';
  phase2State: 'UP' | 'REKEYING' | 'DOWN';
  uptime: string;
  rttMs: number;
  rxMbps: number;
  txMbps: number;
  totalGb24h: number;
  lastRekeyAt: string;
}

const STORAGE_KEY = 'fibercore_ipsec_vpn_tunnels_v1';

const defaultTunnels = (): IpsecTunnel[] => [
  {
    id: 'vpn-1',
    name: 'MIRPUR-CORE-to-CTG-POP',
    siteAName: 'Mirpur Core POP',
    siteBName: 'Chattogram Agrabad POP',
    localWanIp: '103.145.120.1',
    remotePeerIp: '103.145.124.2',
    localSubnet: '10.10.0.0/16',
    remoteSubnet: '10.20.0.0/16',
    ikeVersion: 'IKEv2',
    encryption: 'aes-256-gcm',
    authHash: 'sha256',
    dhGroup: 'modp2048',
    pfsGroup: 'modp2048',
    lifetimeSec: 28800,
    dpdIntervalSec: 30,
    hasPsk: true,
    status: 'Established',
    phase1State: 'UP',
    phase2State: 'UP',
    uptime: '42d 11h 18m',
    rttMs: 9.4,
    rxMbps: 412.5,
    txMbps: 368.2,
    totalGb24h: 1842.6,
    lastRekeyAt: '14 mins ago',
  },
  {
    id: 'vpn-2',
    name: 'UTTARA-DC-to-AWS-SG',
    siteAName: 'Uttara Data Center',
    siteBName: 'AWS ap-southeast-1 (DR)',
    localWanIp: '103.145.120.10',
    remotePeerIp: '54.254.18.92',
    localSubnet: '10.100.0.0/20',
    remoteSubnet: '172.31.0.0/16',
    ikeVersion: 'IKEv2',
    encryption: 'aes-256-cbc',
    authHash: 'sha384',
    dhGroup: 'modp2048',
    pfsGroup: 'ecp256',
    lifetimeSec: 14400,
    dpdIntervalSec: 15,
    hasPsk: true,
    status: 'Established',
    phase1State: 'UP',
    phase2State: 'UP',
    uptime: '18d 04h 51m',
    rttMs: 41.2,
    rxMbps: 124.8,
    txMbps: 215.4,
    totalGb24h: 794.1,
    lastRekeyAt: '52 mins ago',
  },
  {
    id: 'vpn-3',
    name: 'BANANI-POP-to-SQUARE-HQ',
    siteAName: 'Banani Core POP',
    siteBName: 'Square Corporate HQ',
    localWanIp: '103.145.121.4',
    remotePeerIp: '203.76.112.18',
    localSubnet: '10.30.10.0/24',
    remoteSubnet: '192.168.50.0/24',
    ikeVersion: 'IKEv2',
    encryption: 'aes-256-gcm',
    authHash: 'sha256',
    dhGroup: 'modp2048',
    pfsGroup: 'modp2048',
    lifetimeSec: 28800,
    dpdIntervalSec: 30,
    hasPsk: true,
    status: 'Rekeying',
    phase1State: 'UP',
    phase2State: 'REKEYING',
    uptime: '6d 19h 02m',
    rttMs: 14.8,
    rxMbps: 42.0,
    txMbps: 38.6,
    totalGb24h: 168.3,
    lastRekeyAt: 'In progress',
  },
  {
    id: 'vpn-4',
    name: 'SYLHET-POP-to-B2B-BACKUP',
    siteAName: 'Sylhet Zindabazar POP',
    siteBName: 'Sylhet Branch Disaster Site',
    localWanIp: '103.145.126.1',
    remotePeerIp: '118.179.44.9',
    localSubnet: '10.40.0.0/20',
    remoteSubnet: '192.168.90.0/24',
    ikeVersion: 'IKEv1',
    encryption: 'aes-256-cbc',
    authHash: 'sha256',
    dhGroup: 'modp2048',
    pfsGroup: 'modp2048',
    lifetimeSec: 28800,
    dpdIntervalSec: 30,
    hasPsk: true,
    status: 'Down',
    phase1State: 'DOWN',
    phase2State: 'DOWN',
    uptime: '0m',
    rttMs: 0,
    rxMbps: 0,
    txMbps: 0,
    totalGb24h: 12.4,
    lastRekeyAt: 'Failed 3h ago',
  },
];

function loadTunnels(): IpsecTunnel[] {
  if (typeof window === 'undefined') return defaultTunnels();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = defaultTunnels();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw) as IpsecTunnel[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : defaultTunnels();
  } catch {
    return defaultTunnels();
  }
}

function saveTunnels(items: IpsecTunnel[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
  } catch {
    // ignore storage quota errors
  }
}

function generateConfig(t: IpsecTunnel, vendor: VendorConfigFormat): string {
  const safeName = t.name.replace(/[^a-zA-Z0-9_-]/g, '-');
  const pskPlaceholder = '<REPLACE_WITH_SECURE_PSK>';
  const mtEnc = t.encryption === 'aes-256-gcm' ? 'aes-256 gcm' : 'aes-256 cbc';
  const mtDh = t.dhGroup === 'ecp256' ? 'ecp256' : t.dhGroup;
  const mtPfs = t.pfsGroup === 'ecp256' ? 'ecp256' : t.pfsGroup;

  if (vendor === 'mikrotik-v7') {
    return `# MikroTik RouterOS v7 Site-to-Site IPsec (${safeName})
/ip ipsec profile
add name="${safeName}-prof" hash-algorithm=${t.authHash} enc-algorithm=${t.encryption.startsWith('aes') ? 'aes-256' : 'aes-256'} dh-group=${mtDh} lifetime=${t.lifetimeSec}s dpd-interval=${t.dpdIntervalSec}s

/ip ipsec proposal
add name="${safeName}-prop" auth-algorithms=${t.authHash} enc-algorithms=${mtEnc} pfs-group=${mtPfs} lifetime=${Math.max(1800, Math.floor(t.lifetimeSec / 2))}s

/ip ipsec peer
add name="${safeName}-peer" address=${t.remotePeerIp}/32 local-address=${t.localWanIp} profile="${safeName}-prof" exchange-mode=${t.ikeVersion === 'IKEv2' ? 'ike2' : 'main'}

/ip ipsec identity
add peer="${safeName}-peer" auth-method=pre-shared-key secret="${pskPlaceholder}"

/ip ipsec policy
add peer="${safeName}-peer" tunnel=yes src-address=${t.localSubnet} dst-address=${t.remoteSubnet} proposal="${safeName}-prop" action=encrypt

/ip firewall nat
add chain=srcnat src-address=${t.localSubnet} dst-address=${t.remoteSubnet} action=accept place-before=0 comment="Bypass NAT for ${safeName}"`;
  }

  if (vendor === 'cisco-ios') {
    const ciscoEnc = t.encryption === 'aes-256-gcm' ? 'aes-gcm-256' : 'aes-cbc-256';
    const ciscoGroup = t.dhGroup === 'modp4096' ? '16' : t.dhGroup === 'modp3072' ? '15' : t.dhGroup === 'ecp256' ? '19' : '14';
    return `! Cisco IOS-XE IKEv2 Site-to-Site VPN (${safeName})
crypto ikev2 proposal PROP-${safeName}
 encryption ${ciscoEnc}
 integrity ${t.authHash}
 group ${ciscoGroup}

crypto ikev2 keyring KEYRING-${safeName}
 peer PEER-${safeName}
  address ${t.remotePeerIp}
  pre-shared-key ${pskPlaceholder}

crypto ikev2 profile PROF-${safeName}
 match identity remote address ${t.remotePeerIp} 255.255.255.255
 authentication remote pre-share
 authentication local pre-share
 keyring local KEYRING-${safeName}
 dpd ${t.dpdIntervalSec} 3 periodic

crypto ipsec transform-set TS-${safeName} esp-aes 256 esp-${t.authHash}-hmac
 mode tunnel

crypto ipsec profile IPSEC-${safeName}
 set transform-set TS-${safeName}
 set pfs group${ciscoGroup}
 set ikev2-profile PROF-${safeName}

ip route ${t.remoteSubnet.split('/')[0]} 255.255.0.0 Tunnel100`;
  }

  if (vendor === 'strongswan') {
    return `# Linux strongSwan /etc/ipsec.conf (${safeName})
conn ${safeName}
    auto=start
    keyexchange=${t.ikeVersion.toLowerCase()}
    authby=secret
    left=${t.localWanIp}
    leftsubnet=${t.localSubnet}
    right=${t.remotePeerIp}
    rightsubnet=${t.remoteSubnet}
    ike=${t.encryption}-${t.authHash}-${t.dhGroup}!
    esp=${t.encryption}-${t.authHash}-${t.pfsGroup}!
    ikelifetime=${t.lifetimeSec}s
    lifetime=${Math.max(1800, Math.floor(t.lifetimeSec / 2))}s
    dpddelay=${t.dpdIntervalSec}s
    dpdtimeout=${t.dpdIntervalSec * 4}s
    dpdaction=restart

# /etc/ipsec.secrets
${t.localWanIp} ${t.remotePeerIp} : PSK "${pskPlaceholder}"`;
  }

  // Juniper Junos SRX
  return `# Juniper Junos SRX Site-to-Site IPsec (${safeName})
set security ike proposal IKE-PROP-${safeName} authentication-method pre-shared-keys
set security ike proposal IKE-PROP-${safeName} dh-group ${t.dhGroup === 'modp4096' ? 'group16' : t.dhGroup === 'modp3072' ? 'group15' : 'group14'}
set security ike proposal IKE-PROP-${safeName} authentication-algorithm ${t.authHash}
set security ike proposal IKE-PROP-${safeName} encryption-algorithm aes-256-cbc
set security ike proposal IKE-PROP-${safeName} lifetime-seconds ${t.lifetimeSec}

set security ike policy IKE-POL-${safeName} mode ${t.ikeVersion === 'IKEv2' ? 'main' : 'main'}
set security ike policy IKE-POL-${safeName} proposals IKE-PROP-${safeName}
set security ike policy IKE-POL-${safeName} pre-shared-key ascii-text "${pskPlaceholder}"

set security ike gateway GW-${safeName} ike-policy IKE-POL-${safeName}
set security ike gateway GW-${safeName} address ${t.remotePeerIp}
set security ike gateway GW-${safeName} dead-peer-detection interval ${t.dpdIntervalSec}
set security ike gateway GW-${safeName} external-interface ge-0/0/0.0

set security ipsec vpn VPN-${safeName} ike gateway GW-${safeName}
set security ipsec vpn VPN-${safeName} establish-tunnels immediately`;
}

interface IpsecVpnSuitePanelProps {
  popStations: PopStation[];
  onNotify: (msg: string) => void;
}

export const IpsecVpnSuitePanel: React.FC<IpsecVpnSuitePanelProps> = ({ popStations, onNotify }) => {
  const [tunnels, setTunnels] = useState<IpsecTunnel[]>(() => loadTunnels());
  const [selectedId, setSelectedId] = useState<string>(() => loadTunnels()[0]?.id || 'vpn-1');
  const [vendor, setVendor] = useState<VendorConfigFormat>('mikrotik-v7');
  const [copied, setCopied] = useState(false);

  // Add tunnel form state
  const [name, setName] = useState('');
  const [siteAName, setSiteAName] = useState(popStations[0]?.name || 'Mirpur Core POP');
  const [siteBName, setSiteBName] = useState('');
  const [localWanIp, setLocalWanIp] = useState('103.145.120.1');
  const [remotePeerIp, setRemotePeerIp] = useState('');
  const [localSubnet, setLocalSubnet] = useState('10.10.0.0/16');
  const [remoteSubnet, setRemoteSubnet] = useState('');
  const [ikeVersion, setIkeVersion] = useState<IkeVersion>('IKEv2');
  const [encryption, setEncryption] = useState<IpsecEncryption>('aes-256-gcm');
  const [authHash, setAuthHash] = useState<IpsecAuth>('sha256');
  const [dhGroup, setDhGroup] = useState<DhGroup>('modp2048');
  const [pfsGroup, setPfsGroup] = useState<DhGroup>('modp2048');
  const [lifetimeSec, setLifetimeSec] = useState('28800');
  const [dpdIntervalSec, setDpdIntervalSec] = useState('30');
  const [pskInput, setPskInput] = useState('');

  const persist = (next: IpsecTunnel[]) => {
    setTunnels(next);
    saveTunnels(next);
  };

  const selectedTunnel = useMemo(
    () => tunnels.find((t) => t.id === selectedId) || tunnels[0],
    [tunnels, selectedId]
  );

  const generatedConfig = useMemo(
    () => (selectedTunnel ? generateConfig(selectedTunnel, vendor) : ''),
    [selectedTunnel, vendor]
  );

  const upCount = tunnels.filter((t) => t.status === 'Established').length;
  const rekeyCount = tunnels.filter((t) => t.status === 'Rekeying').length;
  const downCount = tunnels.filter((t) => t.status === 'Down').length;
  const totalMbps = tunnels.reduce((sum, t) => sum + t.rxMbps + t.txMbps, 0);

  const handleAddTunnel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !remotePeerIp.trim() || !remoteSubnet.trim()) return;
    const nextTunnel: IpsecTunnel = {
      id: `vpn-${Date.now().toString(36)}`,
      name: name.trim().toUpperCase().replace(/\s+/g, '-'),
      siteAName: siteAName.trim() || 'Core POP',
      siteBName: siteBName.trim() || 'Remote Peer',
      localWanIp: localWanIp.trim() || '103.145.120.1',
      remotePeerIp: remotePeerIp.trim(),
      localSubnet: localSubnet.trim() || '10.10.0.0/16',
      remoteSubnet: remoteSubnet.trim(),
      ikeVersion,
      encryption,
      authHash,
      dhGroup,
      pfsGroup,
      lifetimeSec: Math.max(300, Number(lifetimeSec) || 28800),
      dpdIntervalSec: Math.max(5, Number(dpdIntervalSec) || 30),
      // PSK is intentionally never persisted raw in localStorage.
      hasPsk: pskInput.trim().length > 0,
      status: 'Established',
      phase1State: 'UP',
      phase2State: 'UP',
      uptime: '0d 00h 01m',
      rttMs: 11.5,
      rxMbps: 28.4,
      txMbps: 19.6,
      totalGb24h: 0.4,
      lastRekeyAt: 'Just now',
    };
    const next = [nextTunnel, ...tunnels];
    persist(next);
    setSelectedId(nextTunnel.id);
    setName('');
    setSiteBName('');
    setRemotePeerIp('');
    setRemoteSubnet('');
    setPskInput('');
    onNotify(`Created IPsec tunnel ${nextTunnel.name} (PSK masked). Ready to export config.`);
  };

  const handleToggleTunnel = (id: string) => {
    const next = tunnels.map((t) => {
      if (t.id !== id) return t;
      const goingUp = t.status === 'Down';
      return {
        ...t,
        status: (goingUp ? 'Established' : 'Down') as TunnelStatus,
        phase1State: (goingUp ? 'UP' : 'DOWN') as IpsecTunnel['phase1State'],
        phase2State: (goingUp ? 'UP' : 'DOWN') as IpsecTunnel['phase2State'],
        uptime: goingUp ? '0d 00h 01m' : '0m',
        rttMs: goingUp ? 12.1 : 0,
        rxMbps: goingUp ? 45.2 : 0,
        txMbps: goingUp ? 36.8 : 0,
        lastRekeyAt: goingUp ? 'Just now' : 'Manually shut down',
      };
    });
    persist(next);
    onNotify('Updated IPsec tunnel operational state.');
  };

  const handleRekeyTunnel = (id: string) => {
    const next = tunnels.map((t) =>
      t.id === id
        ? {
            ...t,
            status: 'Established' as TunnelStatus,
            phase1State: 'UP' as const,
            phase2State: 'UP' as const,
            lastRekeyAt: 'Rekeyed just now',
            rttMs: t.rttMs > 0 ? t.rttMs : 11.8,
          }
        : t
    );
    persist(next);
    onNotify('Simulated Phase 1 & Phase 2 IKE SA rekey complete.');
  };

  const handleDeleteTunnel = (id: string) => {
    const next = tunnels.filter((t) => t.id !== id);
    persist(next);
    if (selectedId === id && next[0]) setSelectedId(next[0].id);
    onNotify('Removed IPsec site-to-site tunnel.');
  };

  const handleCopyConfig = () => {
    if (!generatedConfig) return;
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      void navigator.clipboard.writeText(generatedConfig);
    }
    setCopied(true);
    onNotify(`Copied ${vendor} IPsec configuration to clipboard.`);
    window.setTimeout(() => setCopied(false), 1800);
  };

  const handleDownloadConfig = () => {
    if (!generatedConfig || !selectedTunnel) return;
    const ext = vendor === 'mikrotik-v7' ? 'rsc' : vendor === 'strongswan' ? 'conf' : 'txt';
    const blob = new Blob([generatedConfig], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${selectedTunnel.name}-${vendor}.${ext}`;
    a.click();
    URL.revokeObjectURL(url);
    onNotify(`Downloaded ${selectedTunnel.name}-${vendor}.${ext}.`);
  };

  const handleResetDemo = () => {
    const fresh = defaultTunnels();
    persist(fresh);
    setSelectedId(fresh[0].id);
    onNotify('Reset IPsec VPN tunnel demo dataset.');
  };

  return (
    <div className="space-y-5">
      {/* KPI Summary */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] text-slate-400">Total S2S Tunnels</div>
          <div className="mt-1 font-mono text-2xl font-bold text-slate-100 tabular-nums">{tunnels.length}</div>
          <div className="text-[10px] text-slate-500">Demo Mode · localStorage</div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] text-slate-400">Established (UP)</div>
          <div className="mt-1 font-mono text-2xl font-bold text-emerald-400 tabular-nums">{upCount}</div>
          <div className="text-[10px] text-emerald-500/80">Phase 1 &amp; 2 Active</div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] text-slate-400">Rekeying</div>
          <div className="mt-1 font-mono text-2xl font-bold text-amber-400 tabular-nums">{rekeyCount}</div>
          <div className="text-[10px] text-slate-500">SA Rotation</div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] text-slate-400">Down / Alert</div>
          <div className={`mt-1 font-mono text-2xl font-bold tabular-nums ${downCount > 0 ? 'text-rose-400' : 'text-emerald-400'}`}>
            {downCount}
          </div>
          <div className="text-[10px] text-slate-500">DPD Monitored</div>
        </div>
        <div className="noc-card rounded-xl p-4">
          <div className="text-[11px] text-slate-400">Aggregate Throughput</div>
          <div className="mt-1 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {totalMbps.toFixed(0)} <span className="text-xs font-normal text-slate-400">Mbps</span>
          </div>
          <div className="text-[10px] text-slate-500">RX + TX Encrypted</div>
        </div>
      </div>

      {/* Status Monitor Cards */}
      <div className="noc-card space-y-4 rounded-2xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
            <span>IPsec Site-to-Site VPN Tunnel Status Monitor</span>
          </div>
          <button
            type="button"
            onClick={handleResetDemo}
            className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/35 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-200 hover:bg-amber-500/20"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Reset Demo Tunnels</span>
          </button>
        </div>

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {tunnels.map((t) => {
            const isSelected = selectedTunnel?.id === t.id;
            return (
              <div
                key={t.id}
                onClick={() => setSelectedId(t.id)}
                className={`cursor-pointer rounded-xl border p-4 transition-colors ${
                  isSelected
                    ? 'border-cyan-500/60 bg-cyan-500/5'
                    : 'border-slate-800 bg-[#080d18] hover:border-slate-700'
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      {t.status === 'Established' ? (
                        <Wifi className="h-4 w-4 text-emerald-400" />
                      ) : t.status === 'Rekeying' ? (
                        <Activity className="h-4 w-4 text-amber-400" />
                      ) : (
                        <WifiOff className="h-4 w-4 text-rose-400" />
                      )}
                      <span className="font-mono text-xs font-bold text-slate-100">{t.name}</span>
                    </div>
                    <div className="mt-1 text-[11px] text-slate-400">
                      {t.siteAName} ↔ {t.siteBName}
                    </div>
                  </div>
                  <span
                    className={`rounded px-2 py-0.5 font-mono text-[10px] font-bold ${
                      t.status === 'Established'
                        ? 'bg-emerald-500/15 text-emerald-300'
                        : t.status === 'Rekeying'
                          ? 'bg-amber-500/15 text-amber-300'
                          : 'bg-rose-500/15 text-rose-300'
                    }`}
                  >
                    {t.status}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2 font-mono text-[10px] text-slate-300">
                  <div className="rounded bg-[#050912] px-2.5 py-1.5">
                    <span className="text-slate-500">WAN: </span>
                    {t.localWanIp} ↔ {t.remotePeerIp}
                  </div>
                  <div className="rounded bg-[#050912] px-2.5 py-1.5">
                    <span className="text-slate-500">LAN: </span>
                    {t.localSubnet} ↔ {t.remoteSubnet}
                  </div>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] text-slate-400">
                  <span>{t.ikeVersion} · {t.encryption} · {t.dhGroup}</span>
                  <span>P1: <strong className={t.phase1State === 'UP' ? 'text-emerald-300' : 'text-rose-300'}>{t.phase1State}</strong></span>
                  <span>P2: <strong className={t.phase2State === 'UP' ? 'text-emerald-300' : t.phase2State === 'REKEYING' ? 'text-amber-300' : 'text-rose-300'}>{t.phase2State}</strong></span>
                  <span>RTT: {t.rttMs > 0 ? `${t.rttMs} ms` : '—'}</span>
                  <span>↑{t.txMbps} / ↓{t.rxMbps} Mbps</span>
                  <span>Up: {t.uptime}</span>
                </div>

                <div
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-800/80 pt-2.5"
                  onClick={(e) => e.stopPropagation()}
                >
                  <span className="font-mono text-[10px] text-slate-500">
                    DPD {t.dpdIntervalSec}s · {t.lastRekeyAt} · 24h: {t.totalGb24h} GB
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => handleRekeyTunnel(t.id)}
                      className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2 py-1 text-[10px] font-semibold text-cyan-300 hover:bg-cyan-500/20"
                    >
                      <RefreshCw className="h-3 w-3" /> Rekey
                    </button>
                    <button
                      type="button"
                      onClick={() => handleToggleTunnel(t.id)}
                      className="rounded border border-slate-700 px-2 py-1 text-[10px] font-semibold text-slate-200 hover:bg-slate-800"
                    >
                      {t.status === 'Down' ? 'Bring Up' : 'Shut Down'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setSelectedId(t.id)}
                      className="inline-flex items-center gap-1 rounded border border-violet-500/40 bg-violet-500/10 px-2 py-1 text-[10px] font-semibold text-violet-300 hover:bg-violet-500/20"
                    >
                      <Code2 className="h-3 w-3" /> Config
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteTunnel(t.id)}
                      className="rounded border border-rose-500/35 bg-rose-500/10 p-1 text-rose-300 hover:bg-rose-500/20"
                      title="Delete tunnel"
                    >
                      <Trash2 className="h-3 w-3" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Add Tunnel + Multi-Vendor Config Generator */}
      <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        <form onSubmit={handleAddTunnel} className="noc-card space-y-3 rounded-2xl p-5 xl:col-span-5">
          <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
            <Plus className="h-4 w-4 text-cyan-400" />
            <span>Add IPsec Site-to-Site Tunnel</span>
          </div>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Tunnel Name (e.g., GULSHAN-to-BANK-DR)"
            className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
          />
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              value={siteAName}
              onChange={(e) => setSiteAName(e.target.value)}
              placeholder="Site A (Local POP)"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
            />
            <input
              type="text"
              value={siteBName}
              onChange={(e) => setSiteBName(e.target.value)}
              placeholder="Site B (Remote Peer)"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={localWanIp}
              onChange={(e) => setLocalWanIp(e.target.value)}
              placeholder="Local WAN IP"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
            />
            <input
              type="text"
              required
              value={remotePeerIp}
              onChange={(e) => setRemotePeerIp(e.target.value)}
              placeholder="Remote Peer IP"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="text"
              required
              value={localSubnet}
              onChange={(e) => setLocalSubnet(e.target.value)}
              placeholder="Local CIDR (10.10.0.0/16)"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
            />
            <input
              type="text"
              required
              value={remoteSubnet}
              onChange={(e) => setRemoteSubnet(e.target.value)}
              placeholder="Remote CIDR (192.168.50.0/24)"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
            />
          </div>
          <div className="grid grid-cols-3 gap-2">
            <select
              value={ikeVersion}
              onChange={(e) => setIkeVersion(e.target.value as IkeVersion)}
              className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs text-slate-100"
            >
              <option value="IKEv2">IKEv2</option>
              <option value="IKEv1">IKEv1</option>
            </select>
            <select
              value={encryption}
              onChange={(e) => setEncryption(e.target.value as IpsecEncryption)}
              className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs text-slate-100"
            >
              <option value="aes-256-gcm">AES-256-GCM</option>
              <option value="aes-256-cbc">AES-256-CBC</option>
              <option value="chacha20-poly1305">ChaCha20</option>
            </select>
            <select
              value={authHash}
              onChange={(e) => setAuthHash(e.target.value as IpsecAuth)}
              className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs text-slate-100"
            >
              <option value="sha256">SHA-256</option>
              <option value="sha384">SHA-384</option>
              <option value="sha512">SHA-512</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <select
              value={dhGroup}
              onChange={(e) => setDhGroup(e.target.value as DhGroup)}
              className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs text-slate-100"
            >
              <option value="modp2048">DH: modp2048 (14)</option>
              <option value="modp3072">DH: modp3072 (15)</option>
              <option value="modp4096">DH: modp4096 (16)</option>
              <option value="ecp256">DH: ecp256 (19)</option>
            </select>
            <select
              value={pfsGroup}
              onChange={(e) => setPfsGroup(e.target.value as DhGroup)}
              className="rounded-lg border border-slate-700 bg-[#080d18] px-2.5 py-2 text-xs text-slate-100"
            >
              <option value="modp2048">PFS: modp2048 (14)</option>
              <option value="modp3072">PFS: modp3072 (15)</option>
              <option value="modp4096">PFS: modp4096 (16)</option>
              <option value="ecp256">PFS: ecp256 (19)</option>
            </select>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <input
              type="number"
              min={300}
              value={lifetimeSec}
              onChange={(e) => setLifetimeSec(e.target.value)}
              placeholder="Lifetime (sec)"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
            />
            <input
              type="number"
              min={5}
              value={dpdIntervalSec}
              onChange={(e) => setDpdIntervalSec(e.target.value)}
              placeholder="DPD Interval (sec)"
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-xs text-slate-100"
            />
          </div>
          <input
            type="password"
            autoComplete="new-password"
            value={pskInput}
            onChange={(e) => setPskInput(e.target.value)}
            placeholder="Pre-Shared Key (masked — never stored raw)"
            className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 text-xs text-slate-100"
          />
          <div className="flex items-center gap-1.5 rounded-lg border border-emerald-500/25 bg-emerald-500/10 px-2.5 py-1.5 text-[10px] text-emerald-300">
            <Lock className="h-3.5 w-3.5 shrink-0" />
            <span>Generated scripts use &lt;REPLACE_WITH_SECURE_PSK&gt; placeholder so secrets never leak.</span>
          </div>
          <button
            type="submit"
            className="w-full rounded-lg bg-cyan-600 px-3 py-2 text-xs font-bold text-white hover:bg-cyan-500"
          >
            Create Tunnel &amp; Generate Config
          </button>
        </form>

        <div className="noc-card flex flex-col space-y-3 rounded-2xl p-5 xl:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <Code2 className="h-4 w-4 text-cyan-400" />
                <span>Multi-Vendor IPsec Configuration Generator</span>
              </div>
              <div className="mt-0.5 font-mono text-[11px] text-cyan-300">
                {selectedTunnel ? selectedTunnel.name : 'Select a tunnel above'}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={handleCopyConfig}
                className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
              >
                {copied ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'Copied' : 'Copy'}</span>
              </button>
              <button
                type="button"
                onClick={handleDownloadConfig}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-semibold text-emerald-200 hover:bg-emerald-500/20"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download</span>
              </button>
            </div>
          </div>

          <div className="flex flex-wrap gap-1.5 rounded-lg border border-slate-800 bg-[#080d18] p-1">
            {(
              [
                ['mikrotik-v7', 'MikroTik v7'],
                ['cisco-ios', 'Cisco IOS-XE'],
                ['strongswan', 'strongSwan'],
                ['juniper-srx', 'Juniper SRX'],
              ] as Array<[VendorConfigFormat, string]>
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setVendor(key)}
                className={`rounded-md px-3 py-1.5 text-xs font-semibold transition-colors ${
                  vendor === key
                    ? 'bg-cyan-500/20 text-cyan-200 ring-1 ring-cyan-500/40'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <pre className="flex-1 overflow-x-auto rounded-xl border border-slate-800 bg-[#050912] p-4 font-mono text-[11px] leading-relaxed text-emerald-300">
            {generatedConfig || '// Select or create a tunnel to generate configuration.'}
          </pre>
        </div>
      </div>
    </div>
  );
};

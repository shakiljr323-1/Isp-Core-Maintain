import React, { useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  Router,
  Save,
  Server,
  Shield,
  Terminal,
  Wifi,
} from 'lucide-react';
import type { NatLogCollectorConfig } from './types';

interface SyslogBridgeSetupTabProps {
  config: NatLogCollectorConfig;
  saving: boolean;
  testing: boolean;
  onSaveConfig: (patch: Partial<NatLogCollectorConfig> & { regenerateApiKey?: boolean }) => Promise<void>;
  onTestBridge: (overrideUrl?: string) => Promise<void>;
}

export const SyslogBridgeSetupTab: React.FC<SyslogBridgeSetupTabProps> = ({
  config,
  saving,
  testing,
  onSaveConfig,
  onTestBridge,
}) => {
  const [collectorUrl, setCollectorUrl] = useState(config.collectorUrl);
  const [retentionDays, setRetentionDays] = useState<180 | 365>(config.retentionDays);
  const [udpPort, setUdpPort] = useState<number>(config.udpPort);
  const [localCollectorIp, setLocalCollectorIp] = useState(config.localCollectorIp);
  const [clientSubnet, setClientSubnet] = useState(config.clientSubnet);
  const [publicNatIp, setPublicNatIp] = useState(config.publicNatIp);
  const [routerOsVersion, setRouterOsVersion] = useState<'v7' | 'v6'>(config.routerOsVersion);
  const [showApiKey, setShowApiKey] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = (id: string, text: string) => {
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedId(id);
    window.setTimeout(() => setCopiedId((cur) => (cur === id ? null : cur)), 2000);
  };

  const portalEndpointHint =
    typeof window !== 'undefined' ? window.location.origin : 'https://your-isp-portal.com';

  // Production-ready zero-dependency Node.js local Syslog Collector Bridge script
  const syslogBridgeScript = useMemo(() => {
    const safeKey = config.apiKey;
    return `#!/usr/bin/env node
/**
 * Self-Hosted Zero-Cost ISP NAT Syslog Collector Bridge (syslog-bridge.js)
 * -------------------------------------------------------------------------
 * 1. Listens on UDP Port ${udpPort} for MikroTik RouterOS NAT syslog packets
 * 2. Stores compressed daily .jsonl.gz files locally with automatic ${retentionDays}-day BTRC retention
 * 3. Exposes a secured REST API on HTTP Port 5140 (tunnel safely via Cloudflare Tunnel)
 *
 * Quick Start (Zero npm dependencies required — Node.js v18+):
 *   node syslog-bridge.js
 *   cloudflared tunnel --url http://localhost:5140
 *
 * Paste the resulting https://*.trycloudflare.com URL into your Portal's Setup Tab:
 *   Portal: ${portalEndpointHint}
 */

const dgram = require('dgram');
const http = require('http');
const fs = require('fs');
const path = require('path');
const zlib = require('zlib');
const crypto = require('crypto');

const CONFIG = {
  UDP_PORT: Number(process.env.SYSLOG_UDP_PORT || ${udpPort}),
  HTTP_PORT: Number(process.env.BRIDGE_HTTP_PORT || 5140),
  API_KEY: process.env.COLLECTOR_API_KEY || '${safeKey}',
  RETENTION_DAYS: Number(process.env.RETENTION_DAYS || ${retentionDays}),
  LOG_DIR: path.resolve(process.env.NAT_LOG_DIR || './nat-logs-archive'),
};

fs.mkdirSync(CONFIG.LOG_DIR, { recursive: true });

const recentRingBuffer = [];
const MAX_RING = 500;
let indexedToday = 0;
let currentDayKey = new Date().toISOString().slice(0, 10);

function getDayFile(dateObj) {
  const day = dateObj.toISOString().slice(0, 10);
  return path.join(CONFIG.LOG_DIR, \`nat-\${day}.jsonl\`);
}

// Parse MikroTik NAT syslog format:
// NAT (10.10.12.24:53102->103.148.22.14:45210)->157.240.229.35:443
function parseMikrotikNatSyslog(raw, rinfo) {
  const protoMatch = raw.match(/proto\\s+(TCP|UDP|ICMP)/i);
  const natMatch = raw.match(
    /NAT\\s*\\((\\d+\\.\\d+\\.\\d+\\.\\d+):(\\d+)->(\\d+\\.\\d+\\.\\d+\\.\\d+):(\\d+)\\)->(\\d+\\.\\d+\\.\\d+\\.\\d+):(\\d+)/i
  );
  if (!natMatch) return null;

  const pppoeMatch = raw.match(/in:(?:<)?pppoe-([^\\s,>]+)/i);
  return {
    id: 'nat-' + crypto.randomBytes(6).toString('hex'),
    timestampUtc: new Date().toISOString(),
    protocol: (protoMatch ? protoMatch[1] : 'TCP').toUpperCase(),
    privateIp: natMatch[1],
    privatePort: Number(natMatch[2]),
    publicIp: natMatch[3],
    publicPort: Number(natMatch[4]),
    destinationIp: natMatch[5],
    destinationPort: Number(natMatch[6]),
    natAction: raw.includes('masquerade') ? 'masquerade' : 'src-nat',
    routerName: 'MikroTik-' + rinfo.address,
    routerIp: rinfo.address,
    matchedPppoeUsername: pppoeMatch ? pppoeMatch[1] : undefined,
    rawSyslog: raw.trim().slice(0, 420),
  };
}

// Compress previous days' .jsonl files to .jsonl.gz and enforce ${retentionDays}-day BTRC cleanup
function runDailyCompressionAndRetention() {
  const today = new Date().toISOString().slice(0, 10);
  const cutoffMs = Date.now() - CONFIG.RETENTION_DAYS * 86400 * 1000;
  for (const name of fs.readdirSync(CONFIG.LOG_DIR)) {
    const match = name.match(/^nat-(\\d{4}-\\d{2}-\\d{2})\\.jsonl(\\.gz)?$/);
    if (!match) continue;
    const fileDateMs = Date.parse(match[1] + 'T00:00:00Z');
    const fullPath = path.join(CONFIG.LOG_DIR, name);

    if (fileDateMs < cutoffMs) {
      fs.unlinkSync(fullPath);
      continue;
    }
    if (!match[2] && match[1] !== today) {
      const gzPath = fullPath + '.gz';
      if (!fs.existsSync(gzPath)) {
        const compressed = zlib.gzipSync(fs.readFileSync(fullPath));
        fs.writeFileSync(gzPath, compressed);
        fs.unlinkSync(fullPath);
      }
    }
  }
}

setInterval(runDailyCompressionAndRetention, 6 * 3600 * 1000);
runDailyCompressionAndRetention();

// 1. UDP Syslog Collector Listener
const udpServer = dgram.createSocket('udp4');
udpServer.on('message', (msg, rinfo) => {
  const raw = msg.toString('utf8');
  const parsed = parseMikrotikNatSyslog(raw, rinfo);
  if (!parsed) return;

  const dayKey = parsed.timestampUtc.slice(0, 10);
  if (dayKey !== currentDayKey) {
    currentDayKey = dayKey;
    indexedToday = 0;
  }
  indexedToday += 1;

  fs.appendFile(getDayFile(new Date()), JSON.stringify(parsed) + '\\n', () => {});
  recentRingBuffer.unshift(parsed);
  if (recentRingBuffer.length > MAX_RING) recentRingBuffer.pop();
});

udpServer.bind(CONFIG.UDP_PORT, '0.0.0.0', () => {
  console.log(\`[NAT-BRIDGE] Listening for MikroTik Syslog on UDP :\${CONFIG.UDP_PORT}\`);
});

function readDayRecords(dayStr) {
  const plain = path.join(CONFIG.LOG_DIR, \`nat-\${dayStr}.jsonl\`);
  const gz = plain + '.gz';
  let content = '';
  if (fs.existsSync(plain)) content = fs.readFileSync(plain, 'utf8');
  else if (fs.existsSync(gz)) content = zlib.gunzipSync(fs.readFileSync(gz)).toString('utf8');
  if (!content) return [];
  return content
    .split('\\n')
    .filter(Boolean)
    .map((line) => {
      try { return JSON.parse(line); } catch { return null; }
    })
    .filter(Boolean);
}

// 2. Authenticated REST Search Endpoint (Expose via Cloudflare Tunnel)
const httpServer = http.createServer((req, res) => {
  const providedKey = String(req.headers['x-collector-key'] || '');
  const expectedBuf = Buffer.from(CONFIG.API_KEY);
  const providedBuf = Buffer.from(providedKey);
  const authorized =
    expectedBuf.length === providedBuf.length &&
    crypto.timingSafeEqual(expectedBuf, providedBuf);

  if (!authorized) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unauthorized X-Collector-Key' }));
    return;
  }

  const url = new URL(req.url || '/', \`http://localhost:\${CONFIG.HTTP_PORT}\`);

  if (url.pathname === '/health') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      ok: true,
      indexedToday,
      retentionDays: CONFIG.RETENTION_DAYS,
      udpPort: CONFIG.UDP_PORT,
    }));
    return;
  }

  if (url.pathname === '/api/nat-logs/recent') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ logs: recentRingBuffer.slice(0, 100) }));
    return;
  }

  if (url.pathname === '/api/nat-logs/search') {
    const publicIp = url.searchParams.get('publicIp') || '';
    const sourcePort = Number(url.searchParams.get('sourcePort') || 0);
    const destinationIp = url.searchParams.get('destinationIp') || '';
    const fromMs = Date.parse(url.searchParams.get('fromUtc') || '') || Date.now() - 3600000;
    const toMs = Date.parse(url.searchParams.get('toUtc') || '') || Date.now();

    const days = new Set();
    for (let t = fromMs; t <= toMs + 86400000; t += 86400000) {
      days.add(new Date(t).toISOString().slice(0, 10));
    }

    const matches = [];
    for (const dayStr of days) {
      for (const row of readDayRecords(dayStr)) {
        const ts = Date.parse(row.timestampUtc);
        if (ts < fromMs || ts > toMs) continue;
        if (publicIp && row.publicIp !== publicIp) continue;
        if (sourcePort && row.publicPort !== sourcePort) continue;
        if (destinationIp && row.destinationIp !== destinationIp) continue;
        matches.push(row);
      }
    }

    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ logs: matches.slice(0, 50) }));
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not Found' }));
});

httpServer.listen(CONFIG.HTTP_PORT, '127.0.0.1', () => {
  console.log(\`[NAT-BRIDGE] REST Search API ready on http://127.0.0.1:\${CONFIG.HTTP_PORT}\`);
});
`;
  }, [config.apiKey, udpPort, retentionDays, portalEndpointHint]);

  // MikroTik RouterOS v6 / v7 idempotent logging + CGNAT script generator
  const mikrotikScript = useMemo(() => {
    const safeIp = localCollectorIp.trim() || '192.168.88.250';
    const safeSubnet = clientSubnet.trim() || '10.10.0.0/16';
    const safePublic = publicNatIp.trim() || '103.148.22.14';
    const safePort = Number(udpPort) || 514;

    if (routerOsVersion === 'v7') {
      return `# =====================================================================
# MikroTik RouterOS v7 — Zero-Downtime BTRC NAT Syslog Exporter Script
# Collector: ${safeIp}:${safePort} | Client Subnet: ${safeSubnet}
# =====================================================================

# 1. Configure NTP (Mandatory for accurate Thana / Law Enforcement timestamps)
/system clock set time-zone-name=Asia/Dhaka
/system ntp client set enabled=yes
/system ntp client servers add address=0.asia.pool.ntp.org
/system ntp client servers add address=1.asia.pool.ntp.org

# 2. Create Idempotent Remote Syslog Target for Local Bridge
:if ([:len [/system logging action find name="isp-nat-bridge"]] = 0) do={
  /system logging action add name="isp-nat-bridge" target=remote remote=${safeIp} remote-port=${safePort} bsd-syslog=yes syslog-facility=local6 syslog-severity=info
} else={
  /system logging action set [find name="isp-nat-bridge"] remote=${safeIp} remote-port=${safePort} bsd-syslog=yes
}

# 3. Route Firewall NAT-LOG topic to Remote Collector (Zero Disk Wear on Router)
:if ([:len [/system logging find topics="firewall" action="isp-nat-bridge"]] = 0) do={
  /system logging add topics=firewall,!debug prefix="NAT-LOG" action="isp-nat-bridge"
}

# 4. Log New Outbound NAT Translations (src-nat to ${safePublic})
:if ([:len [/ip firewall nat find comment="BTRC-NAT-LOG-RULE"]] = 0) do={
  /ip firewall nat add chain=srcnat src-address=${safeSubnet} action=src-nat to-addresses=${safePublic} log=yes log-prefix="NAT-LOG" comment="BTRC-NAT-LOG-RULE" place-before=0
}
:put "RouterOS v7 BTRC NAT Syslog export configured cleanly."`;
    }

    return `# =====================================================================
# MikroTik RouterOS v6 — Zero-Downtime BTRC NAT Syslog Exporter Script
# Collector: ${safeIp}:${safePort} | Client Subnet: ${safeSubnet}
# =====================================================================

# 1. Configure SNTP Time Sync (Asia/Dhaka UTC+6)
/system clock set time-zone-name=Asia/Dhaka
/system ntp client set enabled=yes primary-ntp=162.159.200.1 secondary-ntp=162.159.200.123

# 2. Create Remote Syslog Action for Local Bridge
:if ([:len [/system logging action find name="isp-nat-bridge"]] = 0) do={
  /system logging action add name="isp-nat-bridge" target=remote remote=${safeIp} remote-port=${safePort} bsd-syslog=yes syslog-facility=local6
} else={
  /system logging action set [find name="isp-nat-bridge"] remote=${safeIp} remote-port=${safePort}
}

# 3. Forward Firewall Info Logs to Collector
:if ([:len [/system logging find action="isp-nat-bridge"]] = 0) do={
  /system logging add topics=firewall,info prefix="NAT-LOG" action="isp-nat-bridge"
}

# 4. Enable NAT Logging for Client Subnet (${safeSubnet})
:if ([:len [/ip firewall nat find comment="BTRC-NAT-LOG-RULE"]] = 0) do={
  /ip firewall nat add chain=srcnat src-address=${safeSubnet} action=src-nat to-addresses=${safePublic} log=yes log-prefix="NAT-LOG" comment="BTRC-NAT-LOG-RULE"
}
:put "RouterOS v6 BTRC NAT Syslog export configured cleanly."`;
  }, [localCollectorIp, clientSubnet, publicNatIp, udpPort, routerOsVersion]);

  const downloadBridgeScript = () => {
    const blob = new Blob([syslogBridgeScript], { type: 'application/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'syslog-bridge.js';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    await onSaveConfig({
      collectorUrl: collectorUrl.trim(),
      retentionDays,
      udpPort,
      localCollectorIp: localCollectorIp.trim(),
      clientSubnet: clientSubnet.trim(),
      publicNatIp: publicNatIp.trim(),
      routerOsVersion,
    });
  };

  return (
    <div className="space-y-6">
      {/* 1. Collector Bridge Connection & Retention Settings */}
      <form onSubmit={handleSave} className="neu-obsidian-frame rounded-2xl p-5 sm:p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div className="space-y-1">
            <h3 className="text-base sm:text-lg font-bold text-white">
              Self-Hosted Local Syslog Collector Bridge (Zero-Cost Architecture)
            </h3>
            <p className="text-xs text-slate-400 max-w-3xl leading-relaxed">
              Run <span className="font-mono text-cyan-300">syslog-bridge.js</span> on any local office PC, Raspberry Pi, or MikroTik Container to receive raw <span className="font-mono text-slate-200">UDP 514</span> logs with zero cloud storage cost, then expose it securely via <span className="font-mono text-amber-300">Cloudflare Tunnel (HTTPS)</span>.
            </p>
          </div>
          <div className="text-xs font-mono">
            <span className="text-slate-400">Status: </span>
            <span
              className={
                config.lastTestStatus === 'Online'
                  ? 'font-bold text-emerald-300'
                  : config.lastTestStatus === 'Offline'
                    ? 'font-bold text-rose-300'
                    : 'font-bold text-amber-300'
              }
            >
              {config.lastTestStatus}
            </span>
          </div>
        </div>

        <div className="grid gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Cloudflare Tunnel HTTPS Endpoint URL (Leave blank for Sandbox Mode)
            </label>
            <div className="neu-obsidian-well rounded-xl px-3 py-2.5 flex items-center gap-2">
              <Server className="h-4 w-4 shrink-0 text-cyan-400" />
              <input
                type="url"
                value={collectorUrl}
                onChange={(e) => setCollectorUrl(e.target.value)}
                placeholder="https://nat-bridge.yourisp.com"
                className="w-full bg-transparent font-mono text-xs text-white placeholder:text-slate-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="lg:col-span-4">
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              Bridge Shared API Key (`X-Collector-Key`)
            </label>
            <div className="neu-obsidian-well rounded-xl px-3 py-2 flex items-center gap-2">
              <KeyRound className="h-4 w-4 shrink-0 text-amber-400" />
              <input
                type={showApiKey ? 'text' : 'password'}
                readOnly
                value={config.apiKey}
                className="w-full bg-transparent font-mono text-xs text-amber-200 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowApiKey((p) => !p)}
                aria-label={showApiKey ? 'Hide API key' : 'Reveal API key'}
                className="text-slate-400 hover:text-white p-1 cursor-pointer"
              >
                {showApiKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
              </button>
              <button
                type="button"
                onClick={() => copyText('apikey', config.apiKey)}
                aria-label="Copy API key"
                className="text-slate-400 hover:text-cyan-300 p-1 cursor-pointer"
              >
                {copiedId === 'apikey' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              </button>
            </div>
          </div>

          <div className="lg:col-span-3">
            <label className="mb-1.5 block text-xs font-medium text-slate-300">
              BTRC Retention Policy
            </label>
            <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-slate-800 bg-[#060a14] p-1">
              {([180, 365] as const).map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => setRetentionDays(days)}
                  className={`rounded-lg py-2 text-xs font-semibold transition cursor-pointer ${
                    retentionDays === days
                      ? 'bg-emerald-500/20 text-emerald-200 border border-emerald-400/40'
                      : 'text-slate-400 hover:text-white border border-transparent'
                  }`}
                >
                  {days} Days
                </button>
              ))}
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#060a14] px-4 py-2.5 text-xs text-slate-400 flex flex-wrap items-center justify-between gap-2">
          <span>{config.lastTestMessage}</span>
          <button
            type="button"
            disabled={saving}
            onClick={() => void onSaveConfig({ regenerateApiKey: true })}
            className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 font-semibold whitespace-nowrap cursor-pointer"
          >
            <RefreshCw className="h-3 w-3" />
            <span>Rotate API Key</span>
          </button>
        </div>

        <div className="flex flex-wrap items-center justify-end gap-2.5">
          <button
            type="button"
            disabled={testing}
            onClick={() => void onTestBridge(collectorUrl.trim())}
            className="glass-noc-btn inline-flex items-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-cyan-200 cursor-pointer"
          >
            <Wifi className="h-3.5 w-3.5" />
            <span>{testing ? 'Testing Bridge...' : 'Test Bridge Connection'}</span>
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60 transition cursor-pointer"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving...' : 'Save Collector Settings'}</span>
          </button>
        </div>
      </form>

      {/* 2. Two-Column Setup Generators: (A) Node.js Bridge Script & (B) MikroTik RouterOS Script */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Panel A: 1-Click Copyable / Downloadable syslog-bridge.js */}
        <div className="neu-obsidian-frame rounded-2xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
              <div className="flex items-center gap-2">
                <Terminal className="h-4 w-4 text-emerald-400" />
                <div>
                  <h4 className="text-sm font-bold text-white">1. Local Node.js Syslog Bridge (`syslog-bridge.js`)</h4>
                  <p className="text-[11px] text-slate-400">
                    UDP {udpPort} listener · Gzip daily rotation · Auto {retentionDays}-day cleanup · Zero npm deps
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => copyText('bridge-script', syslogBridgeScript)}
                  className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-white cursor-pointer"
                >
                  {copiedId === 'bridge-script' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-cyan-300" />
                  )}
                  <span>{copiedId === 'bridge-script' ? 'Copied' : 'Copy Script'}</span>
                </button>
                <button
                  type="button"
                  onClick={downloadBridgeScript}
                  className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold text-amber-200 cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>.js</span>
                </button>
              </div>
            </div>

            <pre className="max-h-[340px] overflow-auto rounded-xl border border-slate-800 bg-[#050811] p-3.5 font-mono text-[11px] leading-relaxed text-emerald-200/90">
              {syslogBridgeScript}
            </pre>
          </div>

          {/* Cloudflare Tunnel Quick Command */}
          <div className="rounded-xl border border-slate-800 bg-[#060a14] p-3 space-y-2">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-300 inline-flex items-center gap-1.5">
                <Shield className="h-3.5 w-3.5 text-amber-400" />
                <span>Expose Securely via Cloudflare Tunnel (No Port Forwarding Needed)</span>
              </span>
              <button
                type="button"
                onClick={() =>
                  copyText('cf-cmd', 'node syslog-bridge.js & cloudflared tunnel --url http://127.0.0.1:5140')
                }
                className="text-cyan-300 hover:text-cyan-200 font-semibold cursor-pointer"
              >
                {copiedId === 'cf-cmd' ? 'Copied' : 'Copy'}
              </button>
            </div>
            <div className="font-mono text-[11px] text-amber-200 break-all">
              node syslog-bridge.js &amp;&amp; cloudflared tunnel --url http://127.0.0.1:5140
            </div>
          </div>
        </div>

        {/* Panel B: MikroTik RouterOS v6/v7 Script Generator */}
        <div className="neu-obsidian-frame rounded-2xl p-5 flex flex-col justify-between space-y-4">
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-3">
              <div className="flex items-center gap-2">
                <Router className="h-4 w-4 text-cyan-400" />
                <div>
                  <h4 className="text-sm font-bold text-white">2. MikroTik RouterOS NAT Logging Generator</h4>
                  <p className="text-[11px] text-slate-400">
                    Auto-generates idempotent `/system logging` &amp; `/ip firewall nat` commands
                  </p>
                </div>
              </div>

              <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#060a14] p-0.5">
                {(['v7', 'v6'] as const).map((ver) => (
                  <button
                    key={ver}
                    type="button"
                    onClick={() => setRouterOsVersion(ver)}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                      routerOsVersion === ver
                        ? 'bg-cyan-500/20 text-cyan-200'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    RouterOS {ver}
                  </button>
                ))}
              </div>
            </div>

            {/* Live Parameters */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-400">
                  Local Collector IP (LAN)
                </label>
                <div className="neu-obsidian-well rounded-xl px-3 py-2">
                  <input
                    type="text"
                    value={localCollectorIp}
                    onChange={(e) => setLocalCollectorIp(e.target.value)}
                    placeholder="192.168.88.250"
                    className="w-full bg-transparent font-mono text-xs text-white focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-400">
                  Syslog UDP Port
                </label>
                <div className="neu-obsidian-well rounded-xl px-3 py-2">
                  <input
                    type="number"
                    min={1}
                    max={65535}
                    value={udpPort}
                    onChange={(e) => setUdpPort(Number(e.target.value) || 514)}
                    className="w-full bg-transparent font-mono text-xs text-white focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-400">
                  Client PPPoE Private Subnet
                </label>
                <div className="neu-obsidian-well rounded-xl px-3 py-2">
                  <input
                    type="text"
                    value={clientSubnet}
                    onChange={(e) => setClientSubnet(e.target.value)}
                    placeholder="10.10.0.0/16"
                    className="w-full bg-transparent font-mono text-xs text-white focus:outline-none tabular-nums"
                  />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[11px] font-medium text-slate-400">
                  Public Outbound NAT IP
                </label>
                <div className="neu-obsidian-well rounded-xl px-3 py-2">
                  <input
                    type="text"
                    value={publicNatIp}
                    onChange={(e) => setPublicNatIp(e.target.value)}
                    placeholder="103.148.22.14"
                    className="w-full bg-transparent font-mono text-xs text-white focus:outline-none tabular-nums"
                  />
                </div>
              </div>
            </div>

            <div className="relative">
              <div className="flex items-center justify-between mb-1.5 text-[11px] text-slate-400">
                <span>Paste directly into WinBox → New Terminal</span>
                <button
                  type="button"
                  onClick={() => copyText('mikrotik-script', mikrotikScript)}
                  className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white cursor-pointer"
                >
                  {copiedId === 'mikrotik-script' ? (
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                  ) : (
                    <Copy className="h-3.5 w-3.5 text-cyan-300" />
                  )}
                  <span>{copiedId === 'mikrotik-script' ? 'Copied' : 'Copy RouterOS Script'}</span>
                </button>
              </div>
              <pre className="max-h-[250px] overflow-auto rounded-xl border border-slate-800 bg-[#050811] p-3.5 font-mono text-[11px] leading-relaxed text-cyan-200/90">
                {mikrotikScript}
              </pre>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

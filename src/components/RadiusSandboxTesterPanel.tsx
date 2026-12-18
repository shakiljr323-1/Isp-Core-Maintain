import React, { useState } from 'react';
import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Database,
  Play,
  Radio,
  Router,
  ShieldCheck,
  Terminal,
  XCircle,
} from 'lucide-react';
import { portalOpsApi, RadiusSandboxResult } from '../api/client';

interface RadiusSandboxTesterPanelProps {
  token: string | null;
  onNotify?: (msg: string) => void;
}

type ModeKey = 'radius-auth' | 'freeradius-mysql' | 'mikrotik-api' | 'olt-snmp';

const MODE_META: Record<
  ModeKey,
  {
    label: string;
    defaultPort: number;
    protocol: string;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  'radius-auth': {
    label: 'RADIUS Live Auth (UDP 1812)',
    defaultPort: 1812,
    protocol: 'RFC 2865 PAP',
    icon: ShieldCheck,
  },
  'freeradius-mysql': {
    label: 'FreeRADIUS DB (TCP 3306)',
    defaultPort: 3306,
    protocol: 'MySQL / MariaDB',
    icon: Database,
  },
  'mikrotik-api': {
    label: 'MikroTik API (TCP 8728)',
    defaultPort: 8728,
    protocol: 'RouterOS API',
    icon: Router,
  },
  'olt-snmp': {
    label: 'OLT SNMP (UDP 161)',
    defaultPort: 161,
    protocol: 'SNMPv2c Probe',
    icon: Radio,
  },
};

export const RadiusSandboxTesterPanel: React.FC<RadiusSandboxTesterPanelProps> = ({
  token,
  onNotify,
}) => {
  const [mode, setMode] = useState<ModeKey>('radius-auth');
  const [simulateDemo, setSimulateDemo] = useState(false);
  const [host, setHost] = useState('');
  const [port, setPort] = useState('1812');
  const [sharedSecret, setSharedSecret] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [nasIdentifier, setNasIdentifier] = useState('FiberCore-Demo-Sandbox');
  const [snmpCommunity, setSnmpCommunity] = useState('public');
  const [testing, setTesting] = useState(false);
  const [latest, setLatest] = useState<RadiusSandboxResult | null>(null);
  const [history, setHistory] = useState<RadiusSandboxResult[]>([]);

  function handleSelectMode(nextMode: ModeKey) {
    setMode(nextMode);
    setPort(String(MODE_META[nextMode].defaultPort));
  }

  async function runProbe(e: React.FormEvent) {
    e.preventDefault();
    if (!token) {
      onNotify?.('Sign in as Head Ops, System Engineer, or NOC to run live sandbox probes.');
      return;
    }
    if (!simulateDemo && !host.trim()) {
      onNotify?.('Enter a Public IP / Hostname or toggle Built-In Sandbox Simulation.');
      return;
    }

    setTesting(true);
    try {
      const res = await portalOpsApi.testRadiusSandbox(token, {
        mode,
        host: host.trim(),
        port: Number(port) || MODE_META[mode].defaultPort,
        sharedSecret: mode === 'radius-auth' ? sharedSecret : undefined,
        username: mode === 'radius-auth' ? username.trim() : undefined,
        password: mode === 'radius-auth' ? password : undefined,
        nasIdentifier: mode === 'radius-auth' ? nasIdentifier.trim() : undefined,
        snmpCommunity: mode === 'olt-snmp' ? snmpCommunity.trim() : undefined,
        simulateDemo,
      });
      setLatest(res.result);
      setHistory((prev) => [res.result, ...prev].slice(0, 6));
      onNotify?.(res.result.summary);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : 'RADIUS sandbox test failed');
    } finally {
      setTesting(false);
    }
  }

  const verdictTone = (v: RadiusSandboxResult['verdict']) => {
    if (v === 'Access-Accept' || v === 'Port Reachable') return 'text-emerald-400';
    if (v === 'Access-Reject' || v === 'Access-Challenge') return 'text-amber-400';
    return 'text-rose-400';
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-cyan-500/30 bg-[#0b1222] p-3.5">
        <div>
          <div className="flex items-center gap-2 text-xs font-bold text-slate-100">
            <Terminal className="h-4 w-4 text-cyan-400" />
            <span>Isolated Live RADIUS (RFC 2865 UDP 1812) &amp; Hardware Sandbox Tester</span>
          </div>
          <p className="mt-1 text-[11px] text-slate-400">
            100% Non-Destructive: Prospective ISP demo users can test their own Public RADIUS, FreeRADIUS DB, MikroTik API, or OLT SNMP safely. Main portal settings are never overwritten, and secrets/passwords are never stored.
          </p>
        </div>

        <label className="inline-flex cursor-pointer items-center gap-2 whitespace-nowrap rounded-lg border border-slate-700 bg-[#090d16] px-3 py-1.5 text-xs font-semibold text-slate-200">
          <input
            type="checkbox"
            checked={simulateDemo}
            onChange={(e) => setSimulateDemo(e.target.checked)}
            className="h-3.5 w-3.5 accent-cyan-500"
          />
          <span>Built-In Demo Simulation</span>
        </label>
      </div>

      {/* Mode Selector */}
      <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
        {(Object.keys(MODE_META) as ModeKey[]).map((key) => {
          const item = MODE_META[key];
          const Icon = item.icon;
          const active = mode === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => handleSelectMode(key)}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-left text-xs transition-colors ${
                active
                  ? 'border-cyan-500 bg-cyan-500/15 font-semibold text-cyan-200'
                  : 'border-slate-800 bg-[#0b1222] text-slate-300 hover:border-slate-700'
              }`}
            >
              <Icon className="h-4 w-4 shrink-0 text-cyan-400" />
              <div className="min-w-0">
                <div className="truncate">{item.label}</div>
                <div className="font-mono text-[10px] text-slate-400">{item.protocol}</div>
              </div>
            </button>
          );
        })}
      </div>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* Form */}
        <form onSubmit={(e) => void runProbe(e)} className="space-y-3 lg:col-span-6">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="sm:col-span-2">
              <label className="block text-[11px] font-semibold text-slate-300">
                Public Server IP or Hostname {!simulateDemo && '*'}
              </label>
              <input
                type="text"
                value={host}
                onChange={(e) => setHost(e.target.value)}
                placeholder={
                  simulateDemo
                    ? 'Optional in simulation mode'
                    : 'e.g. 103.148.xx.xx or radius.yourisp.net'
                }
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
              />
            </div>
            <div>
              <label className="block text-[11px] font-semibold text-slate-300">Port</label>
              <input
                type="number"
                min={1}
                max={65535}
                value={port}
                onChange={(e) => setPort(e.target.value)}
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
              />
            </div>
          </div>

          {mode === 'radius-auth' && (
            <>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    RADIUS Shared Secret {!simulateDemo && '*'}
                  </label>
                  <input
                    type="password"
                    autoComplete="off"
                    value={sharedSecret}
                    onChange={(e) => setSharedSecret(e.target.value)}
                    placeholder="clients.conf secret (never saved)"
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    NAS-Identifier
                  </label>
                  <input
                    type="text"
                    value={nasIdentifier}
                    onChange={(e) => setNasIdentifier(e.target.value)}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    Test PPPoE Username {!simulateDemo && '*'}
                  </label>
                  <input
                    type="text"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    placeholder={simulateDemo ? 'demo_pppoe_50m (or due_user)' : 'e.g. client1001'}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-slate-300">
                    Test PPPoE Password
                  </label>
                  <input
                    type="password"
                    autoComplete="off"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={simulateDemo ? 'Type "wrong" to test Reject' : 'Ephemeral PAP test'}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
                  />
                </div>
              </div>
            </>
          )}

          {mode === 'olt-snmp' && (
            <div>
              <label className="block text-[11px] font-semibold text-slate-300">
                SNMPv2c Read Community
              </label>
              <input
                type="password"
                autoComplete="off"
                value={snmpCommunity}
                onChange={(e) => setSnmpCommunity(e.target.value)}
                placeholder="public"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-slate-100"
              />
            </div>
          )}

          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <span className="text-[11px] text-slate-400">
              Private LAN IPs (192.168.x.x / 10.x.x.x) require WireGuard VPN or Public IP.
            </span>
            <button
              type="submit"
              disabled={testing}
              className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
            >
              <Play className="h-3.5 w-3.5" />
              <span>
                {testing
                  ? 'Sending Packet...'
                  : simulateDemo
                    ? 'Run Sandbox Simulation'
                    : 'Run Live Probe'}
              </span>
            </button>
          </div>
        </form>

        {/* Live Response Console */}
        <div className="space-y-3 lg:col-span-6">
          <div className="rounded-lg border border-slate-800 bg-[#090d16] p-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
              <div className="flex items-center gap-1.5 text-xs font-bold text-slate-200">
                <Activity className="h-3.5 w-3.5 text-cyan-400" />
                <span>Packet Diagnostic Output</span>
              </div>
              {latest && (
                <span className="font-mono text-[11px] text-slate-400 tabular-nums">
                  {latest.latencyMs} ms · {latest.simulated ? 'Simulated' : 'Live Socket'}
                </span>
              )}
            </div>

            {!latest ? (
              <div className="py-8 text-center text-xs text-slate-500">
                Run a live RADIUS UDP 1812 packet or enable Built-In Demo Simulation to inspect RFC 2865 reply attributes (`Framed-IP-Address`, `Mikrotik-Rate-Limit`, `Reply-Message`).
              </div>
            ) : (
              <div className="mt-3 space-y-3 text-xs">
                <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-800 bg-[#0b1222] p-3">
                  <div className="flex items-start gap-2">
                    {latest.ok ? (
                      <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                    ) : latest.verdict === 'Access-Reject' ? (
                      <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                    ) : (
                      <XCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                    )}
                    <div>
                      <div className={`font-mono font-bold ${verdictTone(latest.verdict)}`}>
                        {latest.verdict}
                        {latest.packetCode !== undefined ? ` (Code ${latest.packetCode})` : ''}
                      </div>
                      <div className="mt-0.5 text-slate-300">{latest.summary}</div>
                    </div>
                  </div>
                </div>

                {latest.attributes.length > 0 && (
                  <div className="rounded-lg border border-slate-800 bg-[#0b1222] p-3">
                    <div className="mb-2 text-[11px] font-semibold text-slate-400">
                      Decoded Reply Attributes
                    </div>
                    <div className="divide-y divide-slate-800/70">
                      {latest.attributes.map((attr, idx) => (
                        <div
                          key={`${attr.name}-${idx}`}
                          className="flex items-center justify-between gap-3 py-1.5 font-mono text-[11px]"
                        >
                          <span className="text-cyan-300">{attr.name}</span>
                          <span className="text-right text-slate-200">{attr.value}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {latest.guidance && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200">
                    {latest.guidance}
                  </div>
                )}
              </div>
            )}
          </div>

          {history.length > 1 && (
            <div className="rounded-lg border border-slate-800 bg-[#090d16] p-3">
              <div className="mb-1.5 text-[11px] font-semibold text-slate-400">
                Session Probe History (Memory Only)
              </div>
              <div className="divide-y divide-slate-800/70">
                {history.slice(1).map((item, idx) => (
                  <div
                    key={`${item.testedAt}-${idx}`}
                    className="flex items-center justify-between gap-2 py-1.5 font-mono text-[11px]"
                  >
                    <span className="truncate text-slate-300">
                      {item.targetHost}:{item.port} ({item.mode})
                    </span>
                    <span className={`whitespace-nowrap font-semibold ${verdictTone(item.verdict)}`}>
                      {item.verdict} · {item.latencyMs}ms
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

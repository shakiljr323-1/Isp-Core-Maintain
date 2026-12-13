import React, { useEffect, useMemo, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Eye,
  EyeOff,
  KeyRound,
  Radio,
  RefreshCw,
  Save,
  Server,
  Terminal,
} from 'lucide-react';
import { generateBridgeEnvFile, generateFirewallBridgeScript } from './firewallAdapters';
import type { FirewallBridgeConfig, FirewallDevice } from './types';

interface FirewallBridgeSetupTabProps {
  bridgeConfig: FirewallBridgeConfig;
  devices: FirewallDevice[];
  saving: boolean;
  testing: boolean;
  onSaveBridgeConfig: (patch: {
    bridgeUrl?: string;
    syslogUdpPort?: number;
    portalWebhookUrl?: string;
    allowInsecureLanTls?: boolean;
    rotateSecret?: boolean;
  }) => Promise<void>;
  onTestBridge: (overrideUrl?: string) => Promise<void>;
}

function downloadTextFile(filename: string, content: string) {
  const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export const FirewallBridgeSetupTab: React.FC<FirewallBridgeSetupTabProps> = ({
  bridgeConfig,
  devices,
  saving,
  testing,
  onSaveBridgeConfig,
  onTestBridge,
}) => {
  const [bridgeUrl, setBridgeUrl] = useState(bridgeConfig.bridgeUrl);
  const [syslogUdpPort, setSyslogUdpPort] = useState(String(bridgeConfig.syslogUdpPort));
  const [portalWebhookUrl, setPortalWebhookUrl] = useState(bridgeConfig.portalWebhookUrl);
  const [allowInsecureLanTls, setAllowInsecureLanTls] = useState(bridgeConfig.allowInsecureLanTls);
  const [revealSecret, setRevealSecret] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [codeTab, setCodeTab] = useState<'script' | 'env'>('script');

  useEffect(() => {
    setBridgeUrl(bridgeConfig.bridgeUrl);
    setSyslogUdpPort(String(bridgeConfig.syslogUdpPort));
    setPortalWebhookUrl(bridgeConfig.portalWebhookUrl);
    setAllowInsecureLanTls(bridgeConfig.allowInsecureLanTls);
  }, [bridgeConfig]);

  const effectivePreviewConfig = useMemo<FirewallBridgeConfig>(
    () => ({
      ...bridgeConfig,
      bridgeUrl,
      syslogUdpPort: Number(syslogUdpPort) || 5140,
      portalWebhookUrl: portalWebhookUrl || bridgeConfig.portalWebhookUrl,
      allowInsecureLanTls,
    }),
    [bridgeConfig, bridgeUrl, syslogUdpPort, portalWebhookUrl, allowInsecureLanTls]
  );

  const scriptText = useMemo(
    () => generateFirewallBridgeScript(effectivePreviewConfig),
    [effectivePreviewConfig]
  );
  const envText = useMemo(
    () => generateBridgeEnvFile(effectivePreviewConfig, devices),
    [effectivePreviewConfig, devices]
  );

  const copyText = async (id: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1800);
    } catch {
      // Clipboard blocked in restricted iframe context — ignore silently
    }
  };

  const quickRunCmd = `node --env-file=.env firewall-bridge.js\ncloudflared tunnel --url http://127.0.0.1:8790`;

  return (
    <div className="space-y-6">
      {/* Architecture & Tunnel Configuration */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2 text-xs text-slate-400">
              <span className="font-semibold text-amber-300">Zero-Port-Forwarding NOC Architecture</span>
              <span aria-hidden="true">·</span>
              <span
                className={
                  bridgeConfig.status === 'Connected'
                    ? 'font-mono text-emerald-400'
                    : bridgeConfig.status === 'Offline'
                      ? 'font-mono text-rose-400'
                      : 'font-mono text-amber-300'
                }
              >
                Bridge: {bridgeConfig.status}
              </span>
            </div>
            <h3 className="text-base font-bold text-white">Universal Local Firewall Bridge Setup</h3>
            <p className="max-w-3xl text-xs text-slate-400">
              Run <code className="font-mono text-slate-200">firewall-bridge.js</code> on any Ubuntu/Debian box inside your NOC LAN.
              This portal sends HMAC-SHA256 signed JSON commands over your Cloudflare Tunnel HTTPS URL, and the local agent translates them natively for FortiGate, OPNsense, pfSense, MikroTik v7, Juniper SRX, Linux nftables, or Custom devices.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={testing}
              onClick={() => void onTestBridge(bridgeUrl)}
              className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition hover:bg-emerald-500/20 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              {testing ? <RefreshCw className="h-3.5 w-3.5 animate-spin" /> : <Radio className="h-3.5 w-3.5" />}
              <span>{testing ? 'Pinging...' : 'Ping Bridge Tunnel'}</span>
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() =>
                void onSaveBridgeConfig({
                  bridgeUrl,
                  syslogUdpPort: Number(syslogUdpPort) || 5140,
                  portalWebhookUrl,
                  allowInsecureLanTls,
                })
              }
              className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 transition hover:bg-amber-300 disabled:opacity-50 whitespace-nowrap cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? 'Saving...' : 'Save Bridge Settings'}</span>
            </button>
          </div>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Cloudflare Tunnel HTTPS Endpoint URL</span>
            <input
              type="url"
              value={bridgeUrl}
              onChange={(e) => setBridgeUrl(e.target.value)}
              placeholder="https://fw-bridge.yourisp.net (leave blank for Sandbox)"
              className="w-full rounded-xl border border-slate-800 bg-[#060a14] px-3.5 py-2.5 font-mono text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </label>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-300">HMAC-SHA256 Signing Secret</span>
              <button
                type="button"
                disabled={saving}
                onClick={() => void onSaveBridgeConfig({ rotateSecret: true })}
                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-300 hover:text-amber-200 cursor-pointer"
              >
                <KeyRound className="h-3 w-3" />
                <span>Rotate Secret</span>
              </button>
            </div>
            <div className="flex items-center gap-2">
              <input
                type={revealSecret ? 'text' : 'password'}
                readOnly
                value={bridgeConfig.bridgeSecret}
                className="w-full rounded-xl border border-slate-800 bg-[#060a14] px-3.5 py-2.5 font-mono text-xs text-emerald-300 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setRevealSecret((v) => !v)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-[#060a14] text-slate-400 hover:text-white cursor-pointer"
                aria-label={revealSecret ? 'Hide signing secret' : 'Reveal signing secret'}
              >
                {revealSecret ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
              <button
                type="button"
                onClick={() => void copyText('secret', bridgeConfig.bridgeSecret)}
                className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-800 bg-[#060a14] text-slate-400 hover:text-white cursor-pointer"
                aria-label="Copy signing secret"
              >
                {copiedId === 'secret' ? <Check className="h-4 w-4 text-emerald-400" /> : <Copy className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Local Syslog Collector UDP Port (IPS Alerts)</span>
            <input
              type="number"
              min={514}
              max={65535}
              value={syslogUdpPort}
              onChange={(e) => setSyslogUdpPort(e.target.value)}
              className="w-full rounded-xl border border-slate-800 bg-[#060a14] px-3.5 py-2.5 font-mono text-xs tabular-nums text-white focus:border-amber-400 focus:outline-none"
            />
          </label>

          <label className="space-y-1.5">
            <span className="text-xs font-medium text-slate-300">Portal Syslog Ingest Webhook URL</span>
            <input
              type="url"
              value={portalWebhookUrl}
              onChange={(e) => setPortalWebhookUrl(e.target.value)}
              placeholder="https://your-isp-portal.com/api/firewall/bridge-ingest"
              className="w-full rounded-xl border border-slate-800 bg-[#060a14] px-3.5 py-2.5 font-mono text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </label>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#060a14] px-4 py-3 text-xs">
          <label className="inline-flex items-center gap-2.5 text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={allowInsecureLanTls}
              onChange={(e) => setAllowInsecureLanTls(e.target.checked)}
              className="h-4 w-4 rounded border-slate-700 bg-slate-900 text-amber-400 focus:ring-amber-400"
            />
            <span>Allow self-signed HTTPS certificates on local LAN firewall management interfaces (192.168.x.x / 10.x.x.x)</span>
          </label>
          <span className="font-mono text-[11px] text-slate-400">{bridgeConfig.lastTestMessage}</span>
        </div>
      </div>

      {/* Quick Start Commands */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="inline-flex items-center gap-2 text-xs font-semibold text-white">
            <Terminal className="h-4 w-4 text-amber-300" />
            <span>3-Step NOC Server Launch (Node.js 18+ · Zero Dependencies)</span>
          </div>
          <button
            type="button"
            onClick={() => void copyText('run', quickRunCmd)}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-2.5 py-1 text-[11px] font-medium text-slate-200 hover:border-amber-400 hover:text-amber-200 cursor-pointer"
          >
            {copiedId === 'run' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedId === 'run' ? 'Copied' : 'Copy Commands'}</span>
          </button>
        </div>
        <pre className="overflow-x-auto rounded-xl border border-slate-800 bg-[#050811] p-3.5 font-mono text-xs text-emerald-300">
          {quickRunCmd}
        </pre>
      </div>

      {/* Script & .env Viewer */}
      <div className="rounded-2xl border border-slate-800/90 bg-[#090f1d] overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800/90 bg-[#060a14] px-5 py-3">
          <div className="inline-flex items-center gap-1 rounded-lg border border-slate-800 bg-[#090f1d] p-0.5">
            <button
              type="button"
              onClick={() => setCodeTab('script')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                codeTab === 'script' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <Server className="h-3.5 w-3.5" />
              <span>firewall-bridge.js</span>
            </button>
            <button
              type="button"
              onClick={() => setCodeTab('env')}
              className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
                codeTab === 'env' ? 'bg-amber-400 text-slate-950' : 'text-slate-400 hover:text-white'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5" />
              <span>.env ({devices.length} devices mapped)</span>
            </button>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() =>
                void copyText(codeTab, codeTab === 'script' ? scriptText : envText)
              }
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 px-3 py-1.5 text-xs font-semibold text-slate-200 transition hover:border-amber-400 hover:text-amber-200 cursor-pointer"
            >
              {copiedId === codeTab ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedId === codeTab ? 'Copied!' : '1-Click Copy'}</span>
            </button>
            <button
              type="button"
              onClick={() =>
                downloadTextFile(
                  codeTab === 'script' ? 'firewall-bridge.js' : 'firewall-bridge.env',
                  codeTab === 'script' ? scriptText : envText
                )
              }
              className="inline-flex items-center gap-1.5 rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-slate-700 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download</span>
            </button>
          </div>
        </div>

        <pre className="max-h-[460px] overflow-auto bg-[#050811] p-5 font-mono text-[11px] leading-relaxed text-slate-200">
          {codeTab === 'script' ? scriptText : envText}
        </pre>
      </div>
    </div>
  );
};

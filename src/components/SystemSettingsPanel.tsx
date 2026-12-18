import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Copy,
  CreditCard,
  Database,
  Download,
  Eye,
  EyeOff,
  Lock,
  Network,
  Radio,
  RefreshCw,
  Router as RouterIcon,
  Save,
  ShieldCheck,
  Terminal,
  Webhook,
} from 'lucide-react';
import { gatewayTestApi, ispApi } from '../api/client';
import type { HardwareConnectionStatus, HardwareIntegrationSettings, PortalRole } from '../types';
import { RadiusSandboxTesterPanel } from './RadiusSandboxTesterPanel';

const BANGLADESH_SMS_PRESETS: Array<{ name: string; url: string; note: string }> = [
  { name: 'BulkSMSBD', url: 'https://bulksmsbd.net/api/smsapi', note: 'Popular Masking & Non-Masking' },
  { name: 'SSL Wireless', url: 'https://smsplus.sslwireless.com/api/v3/send-sms', note: 'Enterprise Telco Grade' },
  { name: 'GreenWeb', url: 'https://api.greenweb.com.bd/api.php', note: 'Fast BTRC Approved' },
  { name: 'MiMSMS', url: 'https://api.mimsms.com/api/SmsSending/SMS', note: 'High-Volume OTP & Billing' },
];

interface SystemSettingsPanelProps {
  token: string;
  role?: PortalRole;
  onNotify: (msg: string) => void;
  onRefresh: () => void;
  onOpenAuth?: () => void;
  onSecretPathChange?: (newPath: string, enforceSecretPath: boolean) => void;
}

const BRAND_DEFAULT_OIDS: Record<
  HardwareIntegrationSettings['olt']['brand'],
  { rx: string; dist: string }
> = {
  VSOL: {
    rx: '1.3.6.1.4.1.37950.1.1.5.12.2.1.8.1.7',
    dist: '1.3.6.1.4.1.37950.1.1.5.12.2.1.8.1.11',
  },
  BDCOM: {
    rx: '1.3.6.1.4.1.3320.101.10.5.1.5',
    dist: '1.3.6.1.4.1.3320.101.10.1.1.27',
  },
  TBS: {
    rx: '1.3.6.1.4.1.45621.1.2.1.10.1.6',
    dist: '1.3.6.1.4.1.45621.1.2.1.10.1.9',
  },
  'C-Data': {
    rx: '1.3.6.1.4.1.17409.2.3.5.1.1.5',
    dist: '1.3.6.1.4.1.17409.2.3.5.1.1.8',
  },
};

function StatusIndicator({ status }: { status: HardwareConnectionStatus | 'Connected' | 'Not Configured' }) {
  if (status === 'Connected') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
        <CheckCircle2 className="h-3.5 w-3.5" />
        <span>Connected</span>
      </span>
    );
  }
  if (status === 'Unreachable') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-400">
        <AlertTriangle className="h-3.5 w-3.5" />
        <span>Unreachable</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-400">
      <AlertTriangle className="h-3.5 w-3.5 text-slate-500" />
      <span>Not Configured</span>
    </span>
  );
}

export const SystemSettingsPanel: React.FC<SystemSettingsPanelProps> = ({
  token,
  role,
  onNotify,
  onRefresh,
  onOpenAuth,
  onSecretPathChange,
}) => {
  const isAuthorized = Boolean(token) && (role === 'system' || role === 'admin');

  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [testingTarget, setTestingTarget] = useState<'mikrotik' | 'olt' | 'freeradius' | null>(null);
  const [loadError, setLoadError] = useState('');

  // Form state matching GET/POST /api/admin/settings
  const [settings, setSettings] = useState<HardwareIntegrationSettings>({
    mikrotik: {
      host: '103.145.120.1',
      port: 8728,
      user: 'admin',
      pass: '',
      hasPass: false,
      wanInterface: 'sfp-plus1',
      status: 'Not Configured',
    },
    olt: {
      brand: 'VSOL',
      ip: '172.16.10.2',
      community: '',
      hasCommunity: false,
      snmpPort: 161,
      pollIntervalSec: 60,
      customOidEnabled: false,
      rxPowerOid: BRAND_DEFAULT_OIDS.VSOL.rx,
      fiberDistanceOid: BRAND_DEFAULT_OIDS.VSOL.dist,
      status: 'Not Configured',
    },
    freeradiusDb: {
      host: '127.0.0.1',
      port: 3306,
      database: 'radius',
      user: 'radius',
      pass: '',
      hasPass: false,
      status: 'Not Configured',
    },
    webhookSms: {
      webhookSecret: '',
      hasWebhookSecret: false,
      smsApiUrl: '',
      smsApiKey: '',
      hasSmsApiKey: false,
      status: 'Not Configured',
    },
    security: {
      secretAdminPath: '/admin-vault',
      requireRoleLock: true,
      enforceSecretPath: false,
    },
  });

  // Secret visibility toggles
  const [showMkPass, setShowMkPass] = useState(false);
  const [showOltComm, setShowOltComm] = useState(false);
  const [showDbPass, setShowDbPass] = useState(false);
  const [showWhSecret, setShowWhSecret] = useState(false);
  const [showSmsKey, setShowSmsKey] = useState(false);

  // Collapsible OID override & copy feedback
  const [oidExpanded, setOidExpanded] = useState(false);
  const [copiedWebhook, setCopiedWebhook] = useState(false);
  const [copiedSecretPath, setCopiedSecretPath] = useState(false);
  const [usePort5000Alias, setUsePort5000Alias] = useState(false);

  // 1-Click Idempotent RouterOS v6/v7 Setup Script Generator state
  const [rosVersion, setRosVersion] = useState<'v7' | 'v6'>('v7');
  const [rosApiGroup, setRosApiGroup] = useState('fibercore-api');
  const [rosApiUser, setRosApiUser] = useState('fibercore_oss');
  const [rosApiPass, setRosApiPass] = useState('Fc@2026#ApiSafe99');
  const [rosApiPort, setRosApiPort] = useState(8728);
  const [rosAllowedCidrs, setRosAllowedCidrs] = useState('103.145.120.10/32,10.200.0.1/32');
  const [rosEnableSslApi, setRosEnableSslApi] = useState(false);
  const [copiedRosScript, setCopiedRosScript] = useState(false);

  // Card 7: Bangladesh Payment Gateway Profile (bKash, Nagad, SSLCommerz, ShurjoPay)
  type BdPaymentProvider = 'bKash PGW' | 'Nagad' | 'SSLCommerz' | 'ShurjoPay';
  const PGW_STORAGE_KEY = 'fibercore_pgw_profile_v1';
  const [pgwProvider, setPgwProvider] = useState<BdPaymentProvider>(() => {
    if (typeof window === 'undefined') return 'bKash PGW';
    try {
      const parsed = JSON.parse(window.localStorage.getItem(PGW_STORAGE_KEY) || '{}');
      return parsed.provider || 'bKash PGW';
    } catch {
      return 'bKash PGW';
    }
  });
  const [pgwMode, setPgwMode] = useState<'sandbox' | 'production'>(() => {
    if (typeof window === 'undefined') return 'sandbox';
    try {
      const parsed = JSON.parse(window.localStorage.getItem(PGW_STORAGE_KEY) || '{}');
      return parsed.mode === 'production' ? 'production' : 'sandbox';
    } catch {
      return 'sandbox';
    }
  });
  const [pgwMerchantId, setPgwMerchantId] = useState<string>(() => {
    if (typeof window === 'undefined') return 'FC_MERCHANT_2026';
    try {
      const parsed = JSON.parse(window.localStorage.getItem(PGW_STORAGE_KEY) || '{}');
      return parsed.merchantId || 'FC_MERCHANT_2026';
    } catch {
      return 'FC_MERCHANT_2026';
    }
  });
  const [pgwAppKey, setPgwAppKey] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      const parsed = JSON.parse(window.localStorage.getItem(PGW_STORAGE_KEY) || '{}');
      return parsed.appKey || '';
    } catch {
      return '';
    }
  });
  const [pgwVerifiedAt, setPgwVerifiedAt] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      const parsed = JSON.parse(window.localStorage.getItem(PGW_STORAGE_KEY) || '{}');
      return parsed.verifiedAt || '';
    } catch {
      return '';
    }
  });
  const [copiedPgwCallback, setCopiedPgwCallback] = useState(false);

  // Card 8: Local MikroTik & OLT WireGuard + Docker Bridge Agent
  const [wgCloudEndpoint, setWgCloudEndpoint] = useState('noc.fibercore.com.bd:51820');
  const [wgTunnelIp, setWgTunnelIp] = useState('10.200.0.2/32');
  const [wgLocalMkIp, setWgLocalMkIp] = useState('192.168.88.1');
  const [wgLocalOltIp, setWgLocalOltIp] = useState('172.16.10.2');
  const [copiedBridgeYaml, setCopiedBridgeYaml] = useState(false);

  const fetchSettings = useCallback(async () => {
    if (!isAuthorized) return;
    setLoading(true);
    setLoadError('');
    try {
      const res = await ispApi.getAdminSettings(token);
      setSettings({
        mikrotik: { ...res.settings.mikrotik, pass: '' },
        olt: { ...res.settings.olt, community: '' },
        freeradiusDb: { ...res.settings.freeradiusDb, pass: '' },
        webhookSms: { ...res.settings.webhookSms, webhookSecret: '', smsApiKey: '' },
        security: { ...res.settings.security },
      });
      setOidExpanded(res.settings.olt.customOidEnabled);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load integration settings');
    } finally {
      setLoading(false);
    }
  }, [isAuthorized, token]);

  useEffect(() => {
    void fetchSettings();
  }, [fetchSettings]);

  if (!isAuthorized) {
    return (
      <div className="noc-card mx-auto max-w-xl rounded-xl p-8 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-amber-500/40 bg-amber-500/10 text-amber-400">
          <Lock className="h-5 w-5" />
        </div>
        <h2 className="mt-4 font-display text-lg font-bold text-slate-100">
          Role-Locked Hardware & Integration Settings
        </h2>
        <p className="mt-2 text-xs leading-relaxed text-slate-400">
          Access to MikroTik RouterOS API credentials, OLT SNMP community strings, FreeRADIUS MySQL settings, and payment webhook secrets requires an authenticated System Master or Admin Portal session.
        </p>
        {onOpenAuth && (
          <button
            type="button"
            onClick={onOpenAuth}
            className="mt-5 inline-flex items-center gap-2 rounded-lg bg-cyan-600 px-5 py-2.5 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Sign In as System / Admin</span>
          </button>
        )}
      </div>
    );
  }

  const originUrl =
    typeof window !== 'undefined' ? window.location.origin : 'http://localhost:3000';
  const webhookUrl = usePort5000Alias
    ? 'http://localhost:5000/api/webhook/payment'
    : `${originUrl}/api/webhook/payment`;

  const secretAdminFullUrl = `${originUrl}${
    settings.security.secretAdminPath.startsWith('/')
      ? settings.security.secretAdminPath
      : `/${settings.security.secretAdminPath}`
  }`;

  async function handleSaveAll(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setLoadError('');
    try {
      const res = await ispApi.saveAdminSettings(token, settings);
      setSettings({
        mikrotik: { ...res.settings.mikrotik, pass: '' },
        olt: { ...res.settings.olt, community: '' },
        freeradiusDb: { ...res.settings.freeradiusDb, pass: '' },
        webhookSms: { ...res.settings.webhookSms, webhookSecret: '', smsApiKey: '' },
        security: { ...res.settings.security },
      });
      onSecretPathChange?.(
        res.settings.security.secretAdminPath,
        res.settings.security.enforceSecretPath
      );
      onNotify(res.message);
      onRefresh();
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save settings';
      setLoadError(msg);
      onNotify(msg);
    } finally {
      setSaving(false);
    }
  }

  async function handleTestConnection(target: 'mikrotik' | 'olt' | 'freeradius') {
    setTestingTarget(target);
    try {
      const config =
        target === 'mikrotik'
          ? { host: settings.mikrotik.host, port: settings.mikrotik.port }
          : target === 'olt'
            ? {
                ip: settings.olt.ip,
                snmpPort: settings.olt.snmpPort,
                community: settings.olt.community || 'public',
              }
            : { host: settings.freeradiusDb.host, port: settings.freeradiusDb.port };

      const res = await ispApi.testHardwareConnection(token, target, config);
      setSettings((prev) => ({
        ...prev,
        mikrotik: { ...res.settings.mikrotik, pass: prev.mikrotik.pass },
        olt: { ...res.settings.olt, community: prev.olt.community },
        freeradiusDb: { ...res.settings.freeradiusDb, pass: prev.freeradiusDb.pass },
      }));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Connection test failed');
    } finally {
      setTestingTarget(null);
    }
  }

  const sanitizeRosIdent = (raw: string, fallback: string) => {
    const cleaned = raw.replace(/[^a-zA-Z0-9._-]/g, '').slice(0, 32);
    return cleaned || fallback;
  };

  const escapeRosQuoted = (raw: string) =>
    raw.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\$/g, '\\$').replace(/[\r\n]/g, '');

  const buildIdempotentRouterOsScript = () => {
    const groupName = sanitizeRosIdent(rosApiGroup, 'fibercore-api');
    const userName = sanitizeRosIdent(rosApiUser, 'fibercore_oss');
    const safePass = escapeRosQuoted(rosApiPass.trim() || 'ChangeMeStrong2026!');
    const safePort = Math.min(65535, Math.max(1024, Number(rosApiPort) || 8728));
    const cidrList = rosAllowedCidrs
      .split(',')
      .map((s) => s.trim())
      .filter((s) => /^(\d{1,3}\.){3}\d{1,3}(\/\d{1,2})?$/.test(s))
      .join(',');
    const effectiveCidrs = cidrList || '10.200.0.1/32';
    const serviceName = rosEnableSslApi ? 'api-ssl' : 'api';
    const policies =
      rosVersion === 'v7'
        ? 'read,write,api,test,sensitive,winbox,!telnet,!ftp,!reboot,!sniff'
        : 'read,write,api,test,sensitive,!telnet,!ftp,!reboot,!sniff';

    return [
      `# ==============================================================================`,
      `# FiberCore ISP OSS — 1-Click Idempotent MikroTik RouterOS ${rosVersion.toUpperCase()} Setup Script`,
      `# Safe for live production BNGs: NEVER restarts PPPoE, BGP, or active sessions.`,
      `# ==============================================================================`,
      ``,
      `# 1. Create or update least-privilege API user group (idempotent)`,
      `:if ([:len [/user group find name="${groupName}"]] = 0) do={`,
      `  /user group add name="${groupName}" policy=${policies} comment="FiberCore OSS API Group"`,
      `} else={`,
      `  /user group set [find name="${groupName}"] policy=${policies}`,
      `}`,
      ``,
      `# 2. Create or update dedicated API user locked to OSS server CIDR (idempotent)`,
      `:if ([:len [/user find name="${userName}"]] = 0) do={`,
      `  /user add name="${userName}" group="${groupName}" password="${safePass}" address=${effectiveCidrs} comment="FiberCore OSS Automation"`,
      `} else={`,
      `  /user set [find name="${userName}"] group="${groupName}" password="${safePass}" address=${effectiveCidrs}`,
      `}`,
      ``,
      `# 3. Lock /ip service ${serviceName} strictly to allowed OSS IP/CIDR without dropping live sessions`,
      `/ip service set [find name="${serviceName}"] port=${safePort} address=${effectiveCidrs} disabled=no`,
      ...(rosEnableSslApi
        ? [`/ip service set [find name="api"] disabled=yes`]
        : [`/ip service set [find name="api-ssl"] disabled=yes`]),
      ``,
      `# 4. Harden legacy insecure services without touching active subscriber traffic`,
      `/ip service set [find name="telnet"] disabled=yes`,
      `/ip service set [find name="ftp"] disabled=yes`,
      ``,
      `# 5. Verify configuration`,
      `:put ("FiberCore OSS RouterOS ${rosVersion.toUpperCase()} setup complete for user '${userName}' on ${serviceName}:${safePort} -> " . "${effectiveCidrs}")`,
    ].join('\n');
  };

  const generatedRosScript = buildIdempotentRouterOsScript();

  const handleGenerateRandomPass = () => {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789@#%';
    let out = 'Fc';
    const arr = new Uint32Array(14);
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(arr);
      for (let i = 0; i < arr.length; i++) {
        out += chars[arr[i] % chars.length];
      }
    } else {
      for (let i = 0; i < 14; i++) {
        out += chars[Math.floor(Math.random() * chars.length)];
      }
    }
    setRosApiPass(out);
  };

  const handleDownloadRsc = () => {
    const blob = new Blob([generatedRosScript], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fibercore-routeros-${rosVersion}-setup.rsc`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify(`Downloaded fibercore-routeros-${rosVersion}-setup.rsc`);
  };

  const pgwEnvVarsByProvider: Record<BdPaymentProvider, string[]> = {
    'bKash PGW': ['BKASH_APP_KEY', 'BKASH_APP_SECRET', 'BKASH_USERNAME', 'BKASH_PASSWORD'],
    Nagad: ['NAGAD_MERCHANT_ID', 'NAGAD_MERCHANT_PRIVATE_KEY', 'NAGAD_PGW_PUBLIC_KEY'],
    SSLCommerz: ['SSLCOMMERZ_STORE_ID', 'SSLCOMMERZ_STORE_PASS'],
    ShurjoPay: ['SHURJOPAY_USERNAME', 'SHURJOPAY_PASSWORD', 'SHURJOPAY_PREFIX'],
  };

  const handleSavePgwProfile = () => {
    const merchant = pgwMerchantId.trim();
    if (!merchant) {
      onNotify('Enter Merchant / Store ID before saving the gateway profile.');
      return;
    }
    const verifiedAt = new Date().toISOString();
    setPgwVerifiedAt(verifiedAt);
    try {
      window.localStorage.setItem(
        PGW_STORAGE_KEY,
        JSON.stringify({
          provider: pgwProvider,
          mode: pgwMode,
          merchantId: merchant,
          appKey: pgwAppKey.trim(),
          verifiedAt,
        })
      );
    } catch {
      // Ignore storage quota errors
    }
    onNotify(`${pgwProvider} (${pgwMode.toUpperCase()}) gateway profile saved for Merchant ${merchant}.`);
  };

  const buildWireGuardBridgeBundle = () => {
    const safeEndpoint = wgCloudEndpoint.replace(/[\r\n\s]/g, '') || 'noc.fibercore.com.bd:51820';
    const safeTunnel = wgTunnelIp.replace(/[\r\n\s]/g, '') || '10.200.0.2/32';
    const safeMkIp = wgLocalMkIp.replace(/[\r\n\s]/g, '') || '192.168.88.1';
    const safeOltIp = wgLocalOltIp.replace(/[\r\n\s]/g, '') || '172.16.10.2';

    return [
      `# ==============================================================================`,
      `# FiberCore Local LAN Bridge Agent (Docker Compose + WireGuard Tunnel)`,
      `# Bridges CGNAT / Private MikroTik (${safeMkIp}:8728) & OLT (${safeOltIp}:161)`,
      `# ==============================================================================`,
      `services:`,
      `  fibercore-wg-bridge:`,
      `    image: linuxserver/wireguard:latest`,
      `    container_name: fibercore-local-agent`,
      `    cap_add: [NET_ADMIN, SYS_MODULE]`,
      `    network_mode: host`,
      `    restart: unless-stopped`,
      `    environment:`,
      `      - PUID=1000`,
      `      - PGID=1000`,
      `      - TZ=Asia/Dhaka`,
      `      - NOC_ENDPOINT=${safeEndpoint}`,
      `      - MIKROTIK_TARGET=${safeMkIp}:8728`,
      `      - OLT_SNMP_TARGET=${safeOltIp}:161`,
      `    volumes:`,
      `      - ./wg0.conf:/config/wg_confs/wg0.conf:ro`,
      ``,
      `# --- Save as ./wg0.conf alongside docker-compose.yml ---`,
      `[Interface]`,
      `Address = ${safeTunnel}`,
      `PrivateKey = <GENERATE_WITH_wg_genkey>`,
      `PostUp = iptables -t nat -A PREROUTING -i wg0 -p tcp --dport 8728 -j DNAT --to-destination ${safeMkIp}:8728; iptables -t nat -A PREROUTING -i wg0 -p udp --dport 161 -j DNAT --to-destination ${safeOltIp}:161; iptables -t nat -A POSTROUTING -j MASQUERADE`,
      ``,
      `[Peer]`,
      `PublicKey = <CLOUD_NOC_SERVER_PUBLIC_KEY>`,
      `Endpoint = ${safeEndpoint}`,
      `AllowedIPs = 10.200.0.1/32`,
      `PersistentKeepalive = 25`,
    ].join('\n');
  };

  const generatedBridgeBundle = buildWireGuardBridgeBundle();

  const handleDownloadBridgeBundle = () => {
    const blob = new Blob([generatedBridgeBundle], { type: 'text/yaml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'fibercore-local-bridge-docker.yml';
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    onNotify('Downloaded fibercore-local-bridge-docker.yml');
  };

  const inputCls =
    'mt-1 w-full rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none';

  return (
    <div className="space-y-6">
    <form onSubmit={handleSaveAll} className="space-y-6">
      {/* Header Bar */}
      <div className="noc-card flex flex-wrap items-center justify-between gap-4 rounded-xl p-5">
        <div>
          <h2 className="font-display text-base font-bold text-slate-100">
            System & Hardware Integration Settings
          </h2>
          <p className="mt-0.5 text-xs text-slate-400">
            Configure MikroTik RouterOS API, OLT SNMP telemetry, FreeRADIUS MySQL, mobile banking webhooks, and secret admin path access.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={() => void fetchSettings()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800/80 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Reload</span>
          </button>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-60 whitespace-nowrap"
          >
            <Save className="h-3.5 w-3.5" />
            <span>{saving ? 'Saving Settings...' : 'Save & Apply All Settings'}</span>
          </button>
        </div>
      </div>

      {loadError && (
        <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-4 py-2.5 text-xs font-medium text-rose-300">
          {loadError}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Card 1: MikroTik RouterOS API Configuration */}
        <section className="noc-card flex flex-col justify-between rounded-xl p-6">
          <div>
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <RouterIcon className="h-4 w-4 text-cyan-400" />
                <h3 className="text-sm font-bold text-slate-100">
                  1. MikroTik RouterOS API Configuration
                </h3>
              </div>
              <StatusIndicator status={settings.mikrotik.status} />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  Router IP Address (host)
                </label>
                <input
                  type="text"
                  required
                  value={settings.mikrotik.host}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      mikrotik: { ...p.mikrotik, host: e.target.value },
                    }))
                  }
                  placeholder="103.145.120.1"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300">API Port</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={65535}
                  value={settings.mikrotik.port}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      mikrotik: { ...p.mikrotik, port: Number(e.target.value) || 8728 },
                    }))
                  }
                  placeholder="8728"
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  API Username (user)
                </label>
                <input
                  type="text"
                  required
                  value={settings.mikrotik.user}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      mikrotik: { ...p.mikrotik, user: e.target.value },
                    }))
                  }
                  placeholder="admin"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  API Password (pass)
                </label>
                <div className="relative mt-1">
                  <input
                    type={showMkPass ? 'text' : 'password'}
                    value={settings.mikrotik.pass || ''}
                    onChange={(e) =>
                      setSettings((p) => ({
                        ...p,
                        mikrotik: { ...p.mikrotik, pass: e.target.value },
                      }))
                    }
                    placeholder={
                      settings.mikrotik.hasPass ? '•••••••• (saved; enter to replace)' : 'Enter RouterOS password'
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] py-2 pl-3 pr-9 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowMkPass((v) => !v)}
                    aria-label={showMkPass ? 'Hide MikroTik password' : 'Show MikroTik password'}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-200"
                  >
                    {showMkPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300">
                  Primary WAN / OLT Interface (wanInterface)
                </label>
                <input
                  type="text"
                  required
                  value={settings.mikrotik.wanInterface}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      mikrotik: { ...p.mikrotik, wanInterface: e.target.value },
                    }))
                  }
                  placeholder="ether1 or sfp-plus1"
                  className={`${inputCls} font-mono`}
                />
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
            <div className="min-w-0 flex-1 truncate font-mono text-[11px] text-slate-400">
              {settings.mikrotik.lastMessage || 'Ready to probe RouterOS API socket'}
            </div>
            <button
              type="button"
              onClick={() => void handleTestConnection('mikrotik')}
              disabled={testingTarget === 'mikrotik'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3.5 py-2 text-xs font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${testingTarget === 'mikrotik' ? 'animate-spin' : ''}`} />
              <span>
                {testingTarget === 'mikrotik' ? 'Testing...' : 'Test MikroTik Connection'}
              </span>
            </button>
          </div>
        </section>

        {/* Card 2: OLT SNMP & Optical Monitoring (Multi-Vendor) */}
        <section className="noc-card flex flex-col justify-between rounded-xl p-6">
          <div>
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <Radio className="h-4 w-4 text-emerald-400" />
                <h3 className="text-sm font-bold text-slate-100">
                  2. OLT SNMP & Optical Monitoring
                </h3>
              </div>
              <StatusIndicator status={settings.olt.status} />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-300">OLT Brand</label>
                <select
                  value={settings.olt.brand}
                  onChange={(e) => {
                    const nextBrand = e.target.value as HardwareIntegrationSettings['olt']['brand'];
                    setSettings((p) => ({
                      ...p,
                      olt: {
                        ...p.olt,
                        brand: nextBrand,
                        rxPowerOid: p.olt.customOidEnabled
                          ? p.olt.rxPowerOid
                          : BRAND_DEFAULT_OIDS[nextBrand].rx,
                        fiberDistanceOid: p.olt.customOidEnabled
                          ? p.olt.fiberDistanceOid
                          : BRAND_DEFAULT_OIDS[nextBrand].dist,
                      },
                    }));
                  }}
                  className={inputCls}
                >
                  <option value="VSOL">VSOL (GPON / EPON)</option>
                  <option value="BDCOM">BDCOM (P3310 / GP3600)</option>
                  <option value="TBS">TBS (OLT Series)</option>
                  <option value="C-Data">C-Data (FD1608 / FD1108)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  OLT Management IP (ip)
                </label>
                <input
                  type="text"
                  required
                  value={settings.olt.ip}
                  onChange={(e) =>
                    setSettings((p) => ({ ...p, olt: { ...p.olt, ip: e.target.value } }))
                  }
                  placeholder="172.16.10.2"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  SNMP Read Community String
                </label>
                <div className="relative mt-1">
                  <input
                    type={showOltComm ? 'text' : 'password'}
                    value={settings.olt.community || ''}
                    onChange={(e) =>
                      setSettings((p) => ({ ...p, olt: { ...p.olt, community: e.target.value } }))
                    }
                    placeholder={
                      settings.olt.hasCommunity ? '•••••• (saved; enter to replace)' : 'public'
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] py-2 pl-3 pr-9 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowOltComm((v) => !v)}
                    aria-label={showOltComm ? 'Hide SNMP community' : 'Show SNMP community'}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-200"
                  >
                    {showOltComm ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-300">SNMP Port</label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={65535}
                    value={settings.olt.snmpPort}
                    onChange={(e) =>
                      setSettings((p) => ({
                        ...p,
                        olt: { ...p.olt, snmpPort: Number(e.target.value) || 161 },
                      }))
                    }
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">Poll (sec)</label>
                  <input
                    type="number"
                    required
                    min={5}
                    max={3600}
                    value={settings.olt.pollIntervalSec}
                    onChange={(e) =>
                      setSettings((p) => ({
                        ...p,
                        olt: { ...p.olt, pollIntervalSec: Number(e.target.value) || 60 },
                      }))
                    }
                    className={`${inputCls} font-mono tabular-nums`}
                  />
                </div>
              </div>
            </div>

            {/* Collapsible Custom SNMP OID Override */}
            <div className="mt-4 border-t border-slate-800/80 pt-3">
              <button
                type="button"
                onClick={() => setOidExpanded((v) => !v)}
                className="flex w-full items-center justify-between text-left text-xs font-semibold text-slate-300 hover:text-cyan-300"
              >
                <span className="inline-flex items-center gap-1.5">
                  {oidExpanded ? (
                    <ChevronDown className="h-3.5 w-3.5" />
                  ) : (
                    <ChevronRight className="h-3.5 w-3.5" />
                  )}
                  <span>Custom SNMP OID Override ({settings.olt.brand})</span>
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  {settings.olt.customOidEnabled ? 'Custom Active' : 'Vendor Default'}
                </span>
              </button>

              {oidExpanded && (
                <div className="mt-3 space-y-3 rounded-lg border border-slate-800 bg-[#090f1d] p-3.5">
                  <label className="flex items-center gap-2 text-xs text-slate-300">
                    <input
                      type="checkbox"
                      checked={settings.olt.customOidEnabled}
                      onChange={(e) =>
                        setSettings((p) => ({
                          ...p,
                          olt: { ...p.olt, customOidEnabled: e.target.checked },
                        }))
                      }
                      className="rounded border-slate-700 bg-[#090d16]"
                    />
                    <span>Override default {settings.olt.brand} SNMP optical OIDs</span>
                  </label>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-400">
                      Rx Optical Power OID (dBm)
                    </label>
                    <input
                      type="text"
                      value={settings.olt.rxPowerOid}
                      onChange={(e) =>
                        setSettings((p) => ({
                          ...p,
                          olt: { ...p.olt, customOidEnabled: true, rxPowerOid: e.target.value },
                        }))
                      }
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-400">
                      Fiber Distance OID (meters)
                    </label>
                    <input
                      type="text"
                      value={settings.olt.fiberDistanceOid}
                      onChange={(e) =>
                        setSettings((p) => ({
                          ...p,
                          olt: { ...p.olt, customOidEnabled: true, fiberDistanceOid: e.target.value },
                        }))
                      }
                      className={`${inputCls} font-mono`}
                    />
                  </div>
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
            <div className="min-w-0 flex-1 truncate font-mono text-[11px] text-slate-400">
              {settings.olt.lastMessage || 'Ready to probe SNMP UDP/161 optical OID table'}
            </div>
            <button
              type="button"
              onClick={() => void handleTestConnection('olt')}
              disabled={testingTarget === 'olt'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${testingTarget === 'olt' ? 'animate-spin' : ''}`} />
              <span>{testingTarget === 'olt' ? 'Testing...' : 'Test OLT SNMP'}</span>
            </button>
          </div>
        </section>

        {/* Card 3: FreeRADIUS & MySQL Database */}
        <section className="noc-card flex flex-col justify-between rounded-xl p-6">
          <div>
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <Database className="h-4 w-4 text-amber-400" />
                <h3 className="text-sm font-bold text-slate-100">
                  3. FreeRADIUS & MySQL Database
                </h3>
              </div>
              <StatusIndicator status={settings.freeradiusDb.status} />
            </div>

            <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-semibold text-slate-300">DB Host</label>
                <input
                  type="text"
                  required
                  value={settings.freeradiusDb.host}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      freeradiusDb: { ...p.freeradiusDb, host: e.target.value },
                    }))
                  }
                  placeholder="127.0.0.1"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300">DB Port</label>
                <input
                  type="number"
                  required
                  min={1}
                  max={65535}
                  value={settings.freeradiusDb.port}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      freeradiusDb: { ...p.freeradiusDb, port: Number(e.target.value) || 3306 },
                    }))
                  }
                  placeholder="3306"
                  className={`${inputCls} font-mono tabular-nums`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300">Database Name</label>
                <input
                  type="text"
                  required
                  value={settings.freeradiusDb.database}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      freeradiusDb: { ...p.freeradiusDb, database: e.target.value },
                    }))
                  }
                  placeholder="radius"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300">DB Username</label>
                <input
                  type="text"
                  required
                  value={settings.freeradiusDb.user}
                  onChange={(e) =>
                    setSettings((p) => ({
                      ...p,
                      freeradiusDb: { ...p.freeradiusDb, user: e.target.value },
                    }))
                  }
                  placeholder="radius"
                  className={`${inputCls} font-mono`}
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-300">DB Password</label>
                <div className="relative mt-1">
                  <input
                    type={showDbPass ? 'text' : 'password'}
                    value={settings.freeradiusDb.pass || ''}
                    onChange={(e) =>
                      setSettings((p) => ({
                        ...p,
                        freeradiusDb: { ...p.freeradiusDb, pass: e.target.value },
                      }))
                    }
                    placeholder={
                      settings.freeradiusDb.hasPass
                        ? '•••••••• (saved; enter to replace)'
                        : 'Enter FreeRADIUS MySQL password'
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] py-2 pl-3 pr-9 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowDbPass((v) => !v)}
                    aria-label={showDbPass ? 'Hide DB password' : 'Show DB password'}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-200"
                  >
                    {showDbPass ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
            <div className="min-w-0 flex-1 truncate font-mono text-[11px] text-slate-400">
              {settings.freeradiusDb.lastMessage || 'Ready to verify MySQL / MariaDB TCP port 3306'}
            </div>
            <button
              type="button"
              onClick={() => void handleTestConnection('freeradius')}
              disabled={testingTarget === 'freeradius'}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3.5 py-2 text-xs font-semibold text-amber-300 hover:bg-amber-500/20 disabled:opacity-60 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${testingTarget === 'freeradius' ? 'animate-spin' : ''}`}
              />
              <span>{testingTarget === 'freeradius' ? 'Testing...' : 'Test DB Connection'}</span>
            </button>
          </div>
        </section>

        {/* Card 4: Mobile Banking Webhook & SMS Gateway */}
        <section className="noc-card flex flex-col justify-between rounded-xl p-6">
          <div>
            <div className="flex items-center justify-between gap-3 border-b border-slate-800 pb-4">
              <div className="flex items-center gap-2.5">
                <Webhook className="h-4 w-4 text-[#f43f8e]" />
                <h3 className="text-sm font-bold text-slate-100">
                  4. Mobile Banking Webhook & SMS Gateway
                </h3>
              </div>
              <StatusIndicator status={settings.webhookSms.status} />
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-slate-300">
                    Auto-Generated Webhook Receiver URL
                  </label>
                  <button
                    type="button"
                    onClick={() => setUsePort5000Alias((v) => !v)}
                    className="font-mono text-[11px] text-cyan-400 hover:underline"
                  >
                    {usePort5000Alias ? 'Use Active Server Origin' : 'Show Local :5000 URL'}
                  </button>
                </div>
                <div className="mt-1 flex gap-2">
                  <input
                    type="text"
                    readOnly
                    value={webhookUrl}
                    className="flex-1 rounded-lg border border-slate-700 bg-[#090f1d] px-3 py-2 font-mono text-xs text-cyan-300 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      void navigator.clipboard?.writeText(webhookUrl);
                      setCopiedWebhook(true);
                      setTimeout(() => setCopiedWebhook(false), 1800);
                      onNotify(`Copied Webhook Receiver URL: ${webhookUrl}`);
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
                  >
                    {copiedWebhook ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedWebhook ? 'Copied' : 'Copy'}</span>
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300">
                  bKash / Nagad / Rocket SMS Forwarder Secret Key
                </label>
                <div className="relative mt-1">
                  <input
                    type={showWhSecret ? 'text' : 'password'}
                    value={settings.webhookSms.webhookSecret || ''}
                    onChange={(e) =>
                      setSettings((p) => ({
                        ...p,
                        webhookSms: { ...p.webhookSms, webhookSecret: e.target.value },
                      }))
                    }
                    placeholder={
                      settings.webhookSms.hasWebhookSecret
                        ? '•••••••• (saved; enter to rotate secret)'
                        : 'Set X-Webhook-Secret key for SMS forwarder'
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#090d16] py-2 pl-3 pr-9 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowWhSecret((v) => !v)}
                    aria-label={showWhSecret ? 'Hide webhook secret' : 'Show webhook secret'}
                    className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-200"
                  >
                    {showWhSecret ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="block text-xs font-semibold text-slate-300">
                    Bulk SMS API URL
                  </label>
                  <input
                    type="url"
                    value={settings.webhookSms.smsApiUrl}
                    onChange={(e) =>
                      setSettings((p) => ({
                        ...p,
                        webhookSms: { ...p.webhookSms, smsApiUrl: e.target.value },
                      }))
                    }
                    placeholder="https://bulksmsbd.net/api/smsapi"
                    className={`${inputCls} font-mono`}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-300">
                    Bulk SMS API Key
                  </label>
                  <div className="relative mt-1">
                    <input
                      type={showSmsKey ? 'text' : 'password'}
                      value={settings.webhookSms.smsApiKey || ''}
                      onChange={(e) =>
                        setSettings((p) => ({
                          ...p,
                          webhookSms: { ...p.webhookSms, smsApiKey: e.target.value },
                        }))
                      }
                      placeholder={
                        settings.webhookSms.hasSmsApiKey
                          ? '•••••••• (saved; enter to replace)'
                          : 'Enter SMS gateway API key'
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#090d16] py-2 pl-3 pr-9 font-mono text-xs text-slate-100 placeholder:text-slate-500 focus:border-cyan-500 focus:outline-none"
                    />
                    <button
                      type="button"
                      onClick={() => setShowSmsKey((v) => !v)}
                      aria-label={showSmsKey ? 'Hide SMS API key' : 'Show SMS API key'}
                      className="absolute right-2.5 top-2 text-slate-400 hover:text-slate-200"
                    >
                      {showSmsKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                    </button>
                  </div>
                </div>
              </div>

              {/* Bangladesh Live SMS Gateway 1-Click Presets */}
              <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3.5 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-cyan-300">
                    Bangladesh SMS Gateway 1-Click Presets
                  </span>
                  <span className="font-mono text-[10px] text-slate-400">
                    Auto-fills official HTTPS endpoint
                  </span>
                </div>
                <div className="flex flex-wrap gap-2">
                  {BANGLADESH_SMS_PRESETS.map((preset) => (
                    <button
                      key={preset.name}
                      type="button"
                      onClick={() => {
                        setSettings((p) => ({
                          ...p,
                          webhookSms: { ...p.webhookSms, smsApiUrl: preset.url },
                        }));
                        onNotify(`Applied ${preset.name} SMS gateway URL (${preset.note}).`);
                      }}
                      className={`rounded-lg border px-2.5 py-1.5 text-[11px] font-semibold transition whitespace-nowrap ${
                        settings.webhookSms.smsApiUrl === preset.url
                          ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-700 bg-[#0c111e] text-slate-300 hover:border-cyan-500/50'
                      }`}
                    >
                      {preset.name}
                    </button>
                  ))}
                </div>
              </div>

              {/* Live HMAC Webhook & SMS Gateway Diagnostic Bench */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {(['bKash', 'Nagad', 'SSLCommerz'] as const).map((provider) => (
                  <button
                    key={provider}
                    type="button"
                    onClick={async () => {
                      if (!token) {
                        onOpenAuth?.();
                        return;
                      }
                      try {
                        const res = await gatewayTestApi.testPaymentWebhook(token, { provider });
                        onNotify(`${res.message} · Sig ${res.signaturePreview} (${res.secretSource})`);
                      } catch (err) {
                        onNotify(err instanceof Error ? err.message : `${provider} webhook test failed`);
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-950/30 px-3 py-1.5 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-950/60 transition whitespace-nowrap"
                  >
                    <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Test {provider} HMAC Webhook</span>
                  </button>
                ))}
                <button
                  type="button"
                  onClick={async () => {
                    if (!token) {
                      onOpenAuth?.();
                      return;
                    }
                    const matched = BANGLADESH_SMS_PRESETS.find((p) => p.url === settings.webhookSms.smsApiUrl);
                    try {
                      const res = await gatewayTestApi.testSmsGateway(token, {
                        smsApiUrl: settings.webhookSms.smsApiUrl,
                        smsApiKey: settings.webhookSms.smsApiKey,
                        presetName: matched?.name || 'Custom Bangladesh SMS',
                      });
                      onNotify(`${res.mode}: ${res.message}`);
                    } catch (err) {
                      onNotify(err instanceof Error ? err.message : 'SMS Gateway test failed');
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-950/30 px-3 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-950/60 transition whitespace-nowrap"
                >
                  <Radio className="h-3.5 w-3.5 text-cyan-400" />
                  <span>Verify SMS Gateway</span>
                </button>
              </div>
            </div>
          </div>

          <div className="mt-5 border-t border-slate-800 pt-4 font-mono text-[11px] text-slate-400">
            Configure Android SMS Forwarder or live bKash/Nagad/SSLCommerz callback to POST signed JSON to /api/webhook/payment.
          </div>
        </section>
      </div>

      {/* Card 5: Security & Admin Access */}
      <section className="noc-card rounded-xl p-6">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <ShieldCheck className="h-4 w-4 text-cyan-400" />
            <h3 className="text-sm font-bold text-slate-100">
              5. Security & Hidden Admin Settings Access
            </h3>
          </div>
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
            <Lock className="h-3.5 w-3.5" />
            <span>
              {settings.security.requireRoleLock ? 'Role Lock Active (System / Admin)' : 'Open Admin Access'}
            </span>
          </span>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <label className="block text-xs font-semibold text-slate-300">
              Customizable Secret Admin Settings Path
            </label>
            <div className="mt-1 flex gap-2">
              <input
                type="text"
                required
                value={settings.security.secretAdminPath}
                onChange={(e) =>
                  setSettings((p) => ({
                    ...p,
                    security: { ...p.security, secretAdminPath: e.target.value },
                  }))
                }
                placeholder="/admin-vault"
                className="flex-1 rounded-lg border border-slate-700 bg-[#090d16] px-3 py-2 font-mono text-xs text-cyan-300 focus:border-cyan-500 focus:outline-none"
              />
              <button
                type="button"
                onClick={() => {
                  void navigator.clipboard?.writeText(secretAdminFullUrl);
                  setCopiedSecretPath(true);
                  setTimeout(() => setCopiedSecretPath(false), 1800);
                  onNotify(`Copied secret settings URL: ${secretAdminFullUrl}`);
                }}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
              >
                {copiedSecretPath ? (
                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copiedSecretPath ? 'Copied' : 'Copy Secret URL'}</span>
              </button>
            </div>
            <p className="mt-1.5 font-mono text-[11px] text-slate-400">
              Direct URL: {secretAdminFullUrl}
            </p>
          </div>

          <div className="flex flex-col justify-center space-y-3 lg:col-span-6">
            <label className="flex items-start gap-2.5 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={settings.security.requireRoleLock}
                onChange={(e) =>
                  setSettings((p) => ({
                    ...p,
                    security: { ...p.security, requireRoleLock: e.target.checked },
                  }))
                }
                className="mt-0.5 rounded border-slate-700 bg-[#090d16]"
              />
              <span>
                <span className="font-semibold text-slate-100">Enforce Role Lock</span> — Only authenticated System Master and Admin accounts can view or edit hardware settings.
              </span>
            </label>

            <label className="flex items-start gap-2.5 text-xs text-slate-300">
              <input
                type="checkbox"
                checked={settings.security.enforceSecretPath}
                onChange={(e) =>
                  setSettings((p) => ({
                    ...p,
                    security: { ...p.security, enforceSecretPath: e.target.checked },
                  }))
                }
                className="mt-0.5 rounded border-slate-700 bg-[#090d16]"
              />
              <span>
                <span className="font-semibold text-slate-100">Hide Settings From Standard Sidebar</span> — Require visiting the secret admin path URL directly when enabled.
              </span>
            </label>
          </div>
        </div>
      </section>

      {/* Card 6: 1-Click Idempotent RouterOS v6/v7 Safe Setup Script Generator */}
      <section className="noc-card rounded-xl p-6 space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-2.5">
            <Terminal className="h-4 w-4 text-emerald-400" />
            <div>
              <h3 className="text-sm font-bold text-slate-100">
                6. 1-Click Idempotent RouterOS v6 / v7 Safe Setup Script Generator
              </h3>
              <p className="text-xs text-slate-400">
                Creates least-privilege API group/user and locks <span className="font-mono text-slate-300">/ip service api</span> to your server IP without disconnecting live PPPoE sessions
              </p>
            </div>
          </div>

          <div className="inline-flex rounded-lg border border-slate-700 bg-[#080d18] p-1">
            {(['v7', 'v6'] as const).map((ver) => (
              <button
                key={ver}
                type="button"
                onClick={() => setRosVersion(ver)}
                className={`rounded-md px-3 py-1 font-mono text-xs font-bold transition-colors whitespace-nowrap ${
                  rosVersion === ver
                    ? 'bg-emerald-600 text-white'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                RouterOS {ver.toUpperCase()}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="block text-xs font-semibold text-slate-300">API Group Name</label>
            <input
              type="text"
              value={rosApiGroup}
              onChange={(e) => setRosApiGroup(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300">API Username</label>
            <input
              type="text"
              value={rosApiUser}
              onChange={(e) => setRosApiUser(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <div className="flex items-center justify-between">
              <label className="block text-xs font-semibold text-slate-300">API Password</label>
              <button
                type="button"
                onClick={handleGenerateRandomPass}
                className="font-mono text-[10px] font-semibold text-cyan-400 hover:underline"
              >
                Generate Strong
              </button>
            </div>
            <input
              type="text"
              value={rosApiPass}
              onChange={(e) => setRosApiPass(e.target.value)}
              className={`${inputCls} font-mono`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300">API Port</label>
            <input
              type="number"
              min={1024}
              max={65535}
              value={rosApiPort}
              onChange={(e) => setRosApiPort(Number(e.target.value) || 8728)}
              className={`${inputCls} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label className="block text-xs font-semibold text-slate-300">
              Allowed Server IP / CIDR
            </label>
            <input
              type="text"
              value={rosAllowedCidrs}
              onChange={(e) => setRosAllowedCidrs(e.target.value)}
              placeholder="103.145.120.10/32"
              className={`${inputCls} font-mono`}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3">
          <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={rosEnableSslApi}
              onChange={(e) => {
                setRosEnableSslApi(e.target.checked);
                setRosApiPort(e.target.checked ? 8729 : 8728);
              }}
              className="h-4 w-4 accent-emerald-500"
            />
            <span>Use TLS Encrypted <span className="font-mono text-emerald-300">api-ssl (8729)</span> instead of plain API (8728)</span>
          </label>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleDownloadRsc}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5" />
              <span>Download .rsc</span>
            </button>
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(generatedRosScript);
                setCopiedRosScript(true);
                setTimeout(() => setCopiedRosScript(false), 1800);
                onNotify(`Copied idempotent RouterOS ${rosVersion.toUpperCase()} setup script.`);
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-emerald-500 whitespace-nowrap"
            >
              {copiedRosScript ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedRosScript ? 'Script Copied!' : '1-Click Copy Terminal Script'}</span>
            </button>
          </div>
        </div>

        <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-[#050912] p-4 font-mono text-[11px] leading-relaxed text-emerald-300">
          {generatedRosScript}
        </pre>
      </section>
    </form>

    {/* Card 7: Bangladesh Real Payment Gateway Profile */}
    <section className="noc-card rounded-xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2.5">
          <CreditCard className="h-4 w-4 text-pink-400" />
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              7. Bangladesh Real Payment Gateway Profile (bKash / Nagad / SSLCommerz / ShurjoPay)
            </h3>
            <p className="text-xs text-slate-400">
              Configure active mobile banking &amp; merchant IPN callback routing. Store API secrets in server environment variables.
            </p>
          </div>
        </div>
        <div className="inline-flex rounded-lg border border-slate-700 bg-[#080d18] p-1">
          {(['sandbox', 'production'] as const).map((mode) => (
            <button
              key={mode}
              type="button"
              onClick={() => setPgwMode(mode)}
              className={`rounded-md px-3 py-1 font-mono text-xs font-bold transition-colors whitespace-nowrap ${
                pgwMode === mode
                  ? mode === 'production'
                    ? 'bg-emerald-600 text-white'
                    : 'bg-amber-600 text-white'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
            >
              {mode.toUpperCase()}
            </button>
          ))}
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {(['bKash PGW', 'Nagad', 'SSLCommerz', 'ShurjoPay'] as const).map((prov) => (
          <button
            key={prov}
            type="button"
            onClick={() => setPgwProvider(prov)}
            className={`rounded-lg border px-3.5 py-2 text-xs font-bold transition-colors whitespace-nowrap ${
              pgwProvider === prov
                ? 'border-pink-500/60 bg-pink-500/15 text-pink-300'
                : 'border-slate-700 bg-[#090d16] text-slate-300 hover:border-slate-500'
            }`}
          >
            {prov}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <div>
          <label className="block text-xs font-semibold text-slate-300">
            Merchant / Store ID
          </label>
          <input
            type="text"
            value={pgwMerchantId}
            onChange={(e) => setPgwMerchantId(e.target.value)}
            placeholder="e.g. fibercore_live_01"
            className={`${inputCls} font-mono`}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300">
            Public App Key / Wallet Label
          </label>
          <input
            type="text"
            value={pgwAppKey}
            onChange={(e) => setPgwAppKey(e.target.value)}
            placeholder="Merchant App Key or Wallet No."
            className={`${inputCls} font-mono`}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300">
            IPN / Callback Webhook Endpoint
          </label>
          <div className="mt-1 flex items-center gap-2">
            <input
              type="text"
              readOnly
              value={webhookUrl}
              className="w-full rounded-lg border border-slate-700 bg-[#080d18] px-3 py-2 font-mono text-[11px] text-cyan-300"
            />
            <button
              type="button"
              onClick={() => {
                void navigator.clipboard?.writeText(webhookUrl);
                setCopiedPgwCallback(true);
                setTimeout(() => setCopiedPgwCallback(false), 1800);
                onNotify('Copied Payment IPN Webhook URL');
              }}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap shrink-0"
            >
              {copiedPgwCallback ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedPgwCallback ? 'Copied' : 'Copy'}</span>
            </button>
          </div>
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#080d18] px-4 py-3 text-xs">
        <div className="space-y-1 text-slate-300">
          <div>
            Required server <span className="font-mono text-cyan-300">.env</span> keys for{' '}
            <span className="font-semibold text-white">{pgwProvider}</span>:{' '}
            <span className="font-mono text-[11px] text-amber-300">
              {pgwEnvVarsByProvider[pgwProvider].join(', ')}
            </span>
          </div>
          {pgwVerifiedAt && (
            <div className="font-mono text-[11px] text-emerald-400">
              Active profile saved ({new Date(pgwVerifiedAt).toLocaleString()})
            </div>
          )}
        </div>
        <button
          type="button"
          onClick={handleSavePgwProfile}
          className="inline-flex items-center gap-1.5 rounded-lg bg-pink-600 px-4 py-2 text-xs font-bold text-white hover:bg-pink-500 whitespace-nowrap shrink-0"
        >
          <Save className="h-3.5 w-3.5" />
          <span>Save Gateway Profile</span>
        </button>
      </div>
    </section>

    {/* Card 8: 1-Click Local MikroTik & OLT WireGuard + Docker Bridge Agent */}
    <section className="noc-card rounded-xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-2.5">
          <Network className="h-4 w-4 text-cyan-400" />
          <div>
            <h3 className="text-sm font-bold text-slate-100">
              8. 1-Click Local MikroTik &amp; OLT WireGuard + Docker Bridge Agent
            </h3>
            <p className="text-xs text-slate-400">
              Connect private-LAN MikroTik (8728) and OLT SNMP (161) behind CGNAT/firewalls directly to the Cloud NOC server
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleDownloadBridgeBundle}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-cyan-500/40 whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Download .yml</span>
          </button>
          <button
            type="button"
            onClick={() => {
              void navigator.clipboard?.writeText(generatedBridgeBundle);
              setCopiedBridgeYaml(true);
              setTimeout(() => setCopiedBridgeYaml(false), 1800);
              onNotify('Copied Docker + WireGuard Bridge Agent config.');
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-cyan-500 whitespace-nowrap shrink-0"
          >
            {copiedBridgeYaml ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedBridgeYaml ? 'Copied Bridge Config!' : 'Copy Bridge Config'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <label className="block text-xs font-semibold text-slate-300">Cloud NOC WireGuard Endpoint</label>
          <input
            type="text"
            value={wgCloudEndpoint}
            onChange={(e) => setWgCloudEndpoint(e.target.value)}
            className={`${inputCls} font-mono`}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300">Agent Tunnel IP / CIDR</label>
          <input
            type="text"
            value={wgTunnelIp}
            onChange={(e) => setWgTunnelIp(e.target.value)}
            className={`${inputCls} font-mono tabular-nums`}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300">Local MikroTik LAN IP</label>
          <input
            type="text"
            value={wgLocalMkIp}
            onChange={(e) => setWgLocalMkIp(e.target.value)}
            className={`${inputCls} font-mono tabular-nums`}
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-slate-300">Local OLT SNMP LAN IP</label>
          <input
            type="text"
            value={wgLocalOltIp}
            onChange={(e) => setWgLocalOltIp(e.target.value)}
            className={`${inputCls} font-mono tabular-nums`}
          />
        </div>
      </div>

      <pre className="overflow-x-auto rounded-lg border border-slate-800 bg-[#050912] p-4 font-mono text-[11px] leading-relaxed text-cyan-300">
        {generatedBridgeBundle}
      </pre>
    </section>

    <section className="noc-card rounded-xl p-6">
      <RadiusSandboxTesterPanel token={token || null} onNotify={onNotify} />
    </section>
    </div>
  );
};

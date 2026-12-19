import React, { useCallback, useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  CreditCard,
  Eye,
  EyeOff,
  FlaskConical,
  KeyRound,
  MessageSquare,
  RefreshCw,
  Save,
  ShieldCheck,
  ShieldEllipsis,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { portalSecretsApi } from '../api/client';
import type {
  PortalRole,
  PortalSecretFieldStatus,
  PortalSecretsStatusSnapshot,
  VaultConnectionTestResult,
} from '../types';

interface PortalSecretsVaultPanelProps {
  token: string;
  mode: 'master-owner' | 'portal';
  role?: PortalRole;
  onNotify?: (msg: string) => void;
}

function generateStrongToken(prefix: string, byteLength = 16): string {
  const bytes = new Uint8Array(byteLength);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return prefix ? `${prefix}_${hex}` : hex;
}

function StatusCaption({ field }: { field?: PortalSecretFieldStatus }) {
  if (!field || !field.configured) {
    return (
      <span className="font-mono text-[11px] text-amber-400">
        Sandbox Fallback (Not Set)
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-400">
      <CheckCircle2 className="h-3 w-3 shrink-0" />
      <span>
        Live ({field.source}) · {field.maskedPreview}
      </span>
    </span>
  );
}

function TestResultList({ result }: { result?: VaultConnectionTestResult }) {
  if (!result) return null;
  return (
    <div className="mt-3 rounded-lg border border-slate-800 bg-[#060a14] p-3 space-y-2">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2 text-[11px]">
        <span className="font-semibold text-slate-200">
          Verification Result: <span className="text-cyan-400">{result.overallMode}</span>
        </span>
        <span className="font-mono text-slate-500">
          {new Date(result.testedAt).toLocaleTimeString()}
        </span>
      </div>
      <div className="space-y-1.5">
        {result.checks.map((chk) => (
          <div
            key={chk.key}
            className="flex flex-wrap items-start justify-between gap-2 text-[11px]"
          >
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 font-medium text-slate-200">
                {chk.status === 'Live Ready' ? (
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                ) : chk.status === 'Warning' ? (
                  <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-rose-400" />
                ) : (
                  <FlaskConical className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                )}
                <span>{chk.label}</span>
                <span className="font-mono text-[10px] text-slate-500">({chk.source})</span>
              </div>
              <p className="mt-0.5 pl-5 text-slate-400">{chk.detail}</p>
            </div>
            <span
              className={`font-mono text-[10px] font-semibold shrink-0 ${
                chk.status === 'Live Ready'
                  ? 'text-emerald-400'
                  : chk.status === 'Warning'
                    ? 'text-rose-400'
                    : 'text-amber-400'
              }`}
            >
              {chk.status}
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

export const PortalSecretsVaultPanel: React.FC<PortalSecretsVaultPanelProps> = ({
  token,
  mode,
  role = 'system',
  onNotify,
}) => {
  const isMaster = mode === 'master-owner';
  const isNoc = !isMaster && role === 'noc';

  const [status, setStatus] = useState<PortalSecretsStatusSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [testingGroup, setTestingGroup] = useState<'payment' | 'security' | 'messaging' | null>(null);
  const [testResults, setTestResults] = useState<
    Partial<Record<'payment' | 'security' | 'messaging', VaultConnectionTestResult>>
  >({});
  const [error, setError] = useState('');
  const [reveal, setReveal] = useState<Record<string, boolean>>({});

  // Payment Gateways (write-only secrets stay blank; non-secret config hydrates safely)
  const [sslStoreId, setSslStoreId] = useState('');
  const [sslPassword, setSslPassword] = useState('');
  const [sslSandboxMode, setSslSandboxMode] = useState(true);
  const [sslIpnBaseUrl, setSslIpnBaseUrl] = useState('');
  const [bkashAppKey, setBkashAppKey] = useState('');
  const [bkashAppSecret, setBkashAppSecret] = useState('');
  const [nagadMerchantId, setNagadMerchantId] = useState('');

  // Biometric, OLT & RADIUS Security
  const [admsSecret, setAdmsSecret] = useState('');
  const [admsDomain, setAdmsDomain] = useState('');
  const [oltEncryptionKey, setOltEncryptionKey] = useState('');
  const [bngRadiusSecret, setBngRadiusSecret] = useState('');

  // Messaging & Notifications
  const [resendApiKey, setResendApiKey] = useState('');
  const [demoFromEmail, setDemoFromEmail] = useState('');
  const [telegramBotToken, setTelegramBotToken] = useState('');
  const [telegramChatId, setTelegramChatId] = useState('');
  const [whatsappBridgeUrl, setWhatsappBridgeUrl] = useState('');
  const [smsApiKey, setSmsApiKey] = useState('');
  const [smsSenderId, setSmsSenderId] = useState('');
  const [whatsappToken, setWhatsappToken] = useState('');

  const hydrateResponse = useCallback(
    (res: { status: PortalSecretsStatusSnapshot; sslStoreId: string; sslSandboxMode: boolean }) => {
      setStatus(res.status);
      setSslStoreId(res.sslStoreId || '');
      setSslSandboxMode(Boolean(res.sslSandboxMode));
      setSslIpnBaseUrl(res.status.sslCommerzIpnBaseUrl || '');
      setAdmsDomain(res.status.admsServerDomain || '');
      setDemoFromEmail(res.status.demoFromEmail || '');
      setTelegramChatId(res.status.telegramChatId || '');
      setWhatsappBridgeUrl(res.status.whatsappBridgeUrl || '');
      setNagadMerchantId(res.status.nagadMerchantId || '');
      setSmsSenderId(res.status.smsGatewaySenderId || '');
    },
    []
  );

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const res = isMaster
        ? await portalSecretsApi.getMasterOwnerStatus(token)
        : await portalSecretsApi.getPortalStatus(token);
      hydrateResponse(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load integration vault status');
    } finally {
      setLoading(false);
    }
  }, [hydrateResponse, isMaster, token]);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleSaveAll = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      const payload: Record<string, unknown> = {
        admsServerDomain: admsDomain,
        telegramChatId,
        whatsappBridgeUrl,
      };
      if (admsSecret.trim()) payload.admsWebhookSecret = admsSecret.trim();
      if (oltEncryptionKey.trim()) payload.oltCredEncryptionKey = oltEncryptionKey.trim();
      if (bngRadiusSecret.trim()) payload.defaultBngRadiusSecret = bngRadiusSecret.trim();
      if (telegramBotToken.trim()) payload.telegramBotToken = telegramBotToken.trim();

      if (!isNoc) {
        payload.sslCommerzStoreId = sslStoreId;
        payload.sslCommerzSandboxMode = sslSandboxMode;
        payload.sslCommerzIpnBaseUrl = sslIpnBaseUrl;
        payload.nagadMerchantId = nagadMerchantId;
        payload.smsGatewaySenderId = smsSenderId;
        payload.demoFromEmail = demoFromEmail;
        if (sslPassword.trim()) payload.sslCommerzStorePassword = sslPassword.trim();
        if (bkashAppKey.trim()) payload.bkashAppKey = bkashAppKey.trim();
        if (bkashAppSecret.trim()) payload.bkashAppSecret = bkashAppSecret.trim();
        if (resendApiKey.trim()) payload.resendApiKey = resendApiKey.trim();
        if (smsApiKey.trim()) payload.smsGatewayApiKey = smsApiKey.trim();
        if (whatsappToken.trim()) payload.whatsappCloudToken = whatsappToken.trim();
      }

      const res = isMaster
        ? await portalSecretsApi.updateMasterOwnerSecrets(token, payload)
        : await portalSecretsApi.updatePortalSecrets(token, payload);
      hydrateResponse(res);
      onNotify?.(res.message);

      // Reset write-only secret inputs after persisting on server
      setSslPassword('');
      setAdmsSecret('');
      setOltEncryptionKey('');
      setBngRadiusSecret('');
      setResendApiKey('');
      setTelegramBotToken('');
      setBkashAppKey('');
      setBkashAppSecret('');
      setSmsApiKey('');
      setWhatsappToken('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Failed to save integration settings';
      setError(msg);
      onNotify?.(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleClearSecret = async (clearFlag: string, label: string) => {
    setSaving(true);
    setError('');
    try {
      const payload = { [clearFlag]: true };
      const res = isMaster
        ? await portalSecretsApi.updateMasterOwnerSecrets(token, payload)
        : await portalSecretsApi.updatePortalSecrets(token, payload);
      hydrateResponse(res);
      onNotify?.(`Cleared ${label} — service automatically reverted to .env or safe Sandbox fallback.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : `Failed to clear ${label}`;
      setError(msg);
      onNotify?.(msg);
    } finally {
      setSaving(false);
    }
  };

  const handleTestGroup = async (group: 'payment' | 'security' | 'messaging') => {
    setTestingGroup(group);
    setError('');
    try {
      const res = isMaster
        ? await portalSecretsApi.testMasterOwnerGroup(token, group)
        : await portalSecretsApi.testPortalGroup(token, group);
      setTestResults((prev) => ({ ...prev, [group]: res.result }));
      onNotify?.(`Tested ${group} integrations: ${res.result.overallMode}.`);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Integration test failed';
      setError(msg);
      onNotify?.(msg);
    } finally {
      setTestingGroup(null);
    }
  };

  const toggleReveal = (key: string) =>
    setReveal((prev) => ({ ...prev, [key]: !prev[key] }));

  const summary = status?.runtimeSummary;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="max-w-3xl">
          <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
            <KeyRound className="h-3.5 w-3.5" />
            <span>
              {isMaster
                ? 'Master Owner SaaS Global Vault'
                : isNoc
                  ? 'NOC Hardware, OLT & Alert Secrets'
                  : 'Tenant Gateway, Biometric & Messaging Vault'}
            </span>
          </div>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            API Keys, Payment Gateways &amp; Webhook Secrets Vault
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Every external key is 100% optional. Leave any secret blank to run safely in Sandbox/Demo mode, or save keys here to override <code className="font-mono text-slate-300">.env</code> immediately without redeploying.
          </p>
        </div>

        <button
          type="button"
          onClick={loadStatus}
          disabled={loading}
          className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#0d1526] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-600 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Vault
        </button>
      </div>

      {/* Runtime Mode Summary Strip (Clean hairline editorial metrics, zero pill clutter) */}
      <div className="grid grid-cols-1 gap-4 border-b border-slate-800/80 pb-5 sm:grid-cols-3">
        <div className="rounded-lg border border-slate-800 bg-[#0b1220] px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-500">
            Live Configured Keys
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-emerald-400">
            {summary ? `${summary.configuredCount} / ${summary.totalTrackedKeys}` : '—'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            Reads UI Vault first, then server environment variables
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#0b1220] px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-500">
            Safe Sandbox Fallback
          </div>
          <div className="mt-1 font-mono text-xl font-bold tabular-nums text-amber-400">
            {summary ? `${summary.sandboxFallbackCount} active` : '—'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            Zero-crash simulated checkout, alerts &amp; ephemeral AES key
          </div>
        </div>

        <div className="rounded-lg border border-slate-800 bg-[#0b1220] px-4 py-3">
          <div className="text-[11px] uppercase tracking-wider text-slate-500">
            SSLCommerz Mode
          </div>
          <div className="mt-1 font-mono text-xl font-bold text-cyan-400">
            {sslSandboxMode ? 'Sandbox' : 'Live Production'}
          </div>
          <div className="mt-0.5 text-[11px] text-slate-400">
            Write-only server storage — plaintext secrets never leave backend
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSaveAll} className="space-y-6">
        <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
          {/* SECTION 1: PAYMENT GATEWAYS */}
          {!isNoc && (
            <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
                <div className="flex items-start gap-2.5">
                  <CreditCard className="mt-0.5 h-4 w-4 text-cyan-400 shrink-0" />
                  <div>
                    <h3 className="text-sm font-semibold text-slate-100">
                      Payment Gateways (SSLCommerz, bKash &amp; Nagad)
                    </h3>
                    <p className="text-xs text-slate-400">
                      Falls back to simulated Sandbox checkout automatically if Store ID or Password is blank.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleTestGroup('payment')}
                  disabled={testingGroup === 'payment'}
                  className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#080e1a] px-3 py-1.5 text-[11px] font-medium text-cyan-300 hover:border-cyan-500/50 disabled:opacity-50"
                >
                  <FlaskConical className="h-3.5 w-3.5" />
                  {testingGroup === 'payment' ? 'Testing...' : 'Test Gateways'}
                </button>
              </div>

              {/* SSLCommerz Environment Mode Switch */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#060912] px-3.5 py-2.5">
                <div>
                  <div className="text-xs font-medium text-slate-200">SSLCommerz Runtime Mode</div>
                  <div className="text-[11px] text-slate-500">
                    Switch to Live only after entering verified merchant credentials.
                  </div>
                </div>
                <div className="inline-flex rounded-lg border border-slate-700 bg-[#0b1220] p-0.5 text-[11px] font-medium">
                  <button
                    type="button"
                    onClick={() => setSslSandboxMode(true)}
                    className={`rounded-md px-3 py-1 transition-colors ${
                      sslSandboxMode
                        ? 'bg-amber-500/20 text-amber-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Sandbox
                  </button>
                  <button
                    type="button"
                    onClick={() => setSslSandboxMode(false)}
                    className={`rounded-md px-3 py-1 transition-colors ${
                      !sslSandboxMode
                        ? 'bg-emerald-500/20 text-emerald-300'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    Live
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-slate-300">
                      SSLCOMMERZ_STORE_ID
                    </label>
                    <StatusCaption field={status?.sslCommerzStoreId} />
                  </div>
                  <input
                    type="text"
                    value={sslStoreId}
                    onChange={(e) => setSslStoreId(e.target.value)}
                    placeholder="e.g. yourisp0live (blank = Sandbox)"
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                  />
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label className="text-xs font-medium text-slate-300">
                      SSLCOMMERZ_STORE_PASSWD
                    </label>
                    {status?.sslCommerzStorePassword.source === 'Portal' ? (
                      <button
                        type="button"
                        onClick={() =>
                          handleClearSecret('clearSslCommerzStorePassword', 'SSLCOMMERZ_STORE_PASSWD')
                        }
                        className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:underline"
                      >
                        <Trash2 className="h-3 w-3" />
                        Clear
                      </button>
                    ) : (
                      <StatusCaption field={status?.sslCommerzStorePassword} />
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={reveal.ssl ? 'text' : 'password'}
                      value={sslPassword}
                      onChange={(e) => setSslPassword(e.target.value)}
                      placeholder={
                        status?.sslCommerzStorePassword.configured
                          ? `Saved (${status.sslCommerzStorePassword.maskedPreview}) — type to rotate`
                          : 'Enter SSLCommerz Store Password...'
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#060912] py-2 pl-3 pr-9 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                    />
                    <button
                      type="button"
                      onClick={() => toggleReveal('ssl')}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                    >
                      {reveal.ssl ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                    </button>
                  </div>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  IPN Callback Base URL (Public HTTPS — Optional)
                </label>
                <input
                  type="text"
                  value={sslIpnBaseUrl}
                  onChange={(e) => setSslIpnBaseUrl(e.target.value)}
                  placeholder="https://billing.yourisp.com"
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                />
              </div>

              {/* bKash & Nagad Merchant Row */}
              <div className="border-t border-slate-800/80 pt-3.5">
                <div className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  bKash &amp; Nagad Direct Merchant Credentials
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-1">
                      <label className="text-[11px] font-medium text-slate-300">bKash App Key</label>
                      {status?.bkashAppKey.source === 'Portal' && (
                        <button
                          type="button"
                          onClick={() => handleClearSecret('clearBkashAppKey', 'bKash App Key')}
                          className="text-[10px] text-rose-400 hover:underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <input
                      type="password"
                      value={bkashAppKey}
                      onChange={(e) => setBkashAppKey(e.target.value)}
                      placeholder={
                        status?.bkashAppKey.configured
                          ? status.bkashAppKey.maskedPreview
                          : 'bKash App Key'
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-1">
                      <label className="text-[11px] font-medium text-slate-300">bKash App Secret</label>
                      {status?.bkashAppSecret.source === 'Portal' && (
                        <button
                          type="button"
                          onClick={() => handleClearSecret('clearBkashAppSecret', 'bKash App Secret')}
                          className="text-[10px] text-rose-400 hover:underline"
                        >
                          Clear
                        </button>
                      )}
                    </div>
                    <input
                      type="password"
                      value={bkashAppSecret}
                      onChange={(e) => setBkashAppSecret(e.target.value)}
                      placeholder={
                        status?.bkashAppSecret.configured
                          ? status.bkashAppSecret.maskedPreview
                          : 'bKash App Secret'
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-medium text-slate-300">
                      Nagad Merchant ID
                    </label>
                    <input
                      type="text"
                      value={nagadMerchantId}
                      onChange={(e) => setNagadMerchantId(e.target.value)}
                      placeholder="e.g. 683002007104225"
                      className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                    />
                  </div>
                </div>
              </div>

              <TestResultList result={testResults.payment} />
            </div>
          )}

          {/* SECTION 2: BIOMETRIC, OLT & RADIUS SECURITY */}
          <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="flex items-start gap-2.5">
                <ShieldEllipsis className="mt-0.5 h-4 w-4 text-emerald-400 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    Biometric ADMS, OLT Vault &amp; FreeRADIUS Security
                  </h3>
                  <p className="text-xs text-slate-400">
                    Auto-falls back to ephemeral in-memory AES-256 key and Sandbox ADMS mode if blank.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleTestGroup('security')}
                disabled={testingGroup === 'security'}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#080e1a] px-3 py-1.5 text-[11px] font-medium text-emerald-300 hover:border-emerald-500/50 disabled:opacity-50"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                {testingGroup === 'security' ? 'Testing...' : 'Test Security'}
              </button>
            </div>

            {/* ADMS_WEBHOOK_SECRET */}
            <div className="space-y-2.5">
              <div>
                <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                  <label className="text-xs font-medium text-slate-300">
                    ADMS_WEBHOOK_SECRET <span className="font-mono text-[10px] text-slate-500">(ZKTeco / Hikvision X-ADMS-Secret)</span>
                  </label>
                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        setAdmsSecret(generateStrongToken('adms', 16));
                        setReveal((prev) => ({ ...prev, adms: true }));
                      }}
                      className="inline-flex items-center gap-1 text-[11px] font-medium text-cyan-400 hover:underline"
                    >
                      <Sparkles className="h-3 w-3" />
                      Generate Random Secret
                    </button>
                    {status?.admsWebhookSecret.source === 'Portal' && (
                      <button
                        type="button"
                        onClick={() =>
                          handleClearSecret('clearAdmsWebhookSecret', 'ADMS_WEBHOOK_SECRET')
                        }
                        className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:underline"
                      >
                        <Trash2 className="h-3 w-3" />
                        Clear
                      </button>
                    )}
                  </div>
                </div>
                <div className="relative">
                  <input
                    type={reveal.adms ? 'text' : 'password'}
                    value={admsSecret}
                    onChange={(e) => setAdmsSecret(e.target.value)}
                    placeholder={
                      status?.admsWebhookSecret.configured
                        ? `Saved (${status.admsWebhookSecret.source} · ${status.admsWebhookSecret.maskedPreview})`
                        : 'Click "Generate Random Secret" or enter manually...'
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] py-2 pl-3 pr-10 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                  />
                  <button
                    type="button"
                    onClick={() => toggleReveal('adms')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  >
                    {reveal.adms ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
                <div className="mt-1 flex items-center justify-between text-[11px]">
                  <StatusCaption field={status?.admsWebhookSecret} />
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  ADMS Push Server Domain / Public IP (Optional)
                </label>
                <input
                  type="text"
                  value={admsDomain}
                  onChange={(e) => setAdmsDomain(e.target.value)}
                  placeholder="e.g. erp.yourisp.com or 103.x.x.x"
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                />
              </div>
            </div>

            {/* OLT_CRED_ENCRYPTION_KEY */}
            <div className="border-t border-slate-800/80 pt-3.5">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-300">
                  OLT_CRED_ENCRYPTION_KEY <span className="font-mono text-[10px] text-slate-500">(AES-256-GCM OLT Console Vault)</span>
                </label>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setOltEncryptionKey(generateStrongToken('olt256', 24));
                      setReveal((prev) => ({ ...prev, olt: true }));
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-cyan-400 hover:underline"
                  >
                    <Sparkles className="h-3 w-3" />
                    Generate 256-bit Key
                  </button>
                  {status?.oltCredEncryptionKey.source === 'Portal' && (
                    <button
                      type="button"
                      onClick={() =>
                        handleClearSecret('clearOltCredEncryptionKey', 'OLT_CRED_ENCRYPTION_KEY')
                      }
                      className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:underline"
                    >
                      <Trash2 className="h-3 w-3" />
                      Clear
                    </button>
                  )}
                </div>
              </div>
              <div className="relative">
                <input
                  type={reveal.olt ? 'text' : 'password'}
                  value={oltEncryptionKey}
                  onChange={(e) => setOltEncryptionKey(e.target.value)}
                  placeholder={
                    status?.oltCredEncryptionKey.configured
                      ? `Saved (${status.oltCredEncryptionKey.source} · ${status.oltCredEncryptionKey.maskedPreview})`
                      : 'Blank = auto-generated in-memory AES key (safe Sandbox mode)'
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] py-2 pl-3 pr-10 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                />
                <button
                  type="button"
                  onClick={() => toggleReveal('olt')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  {reveal.olt ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <div className="mt-1 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <StatusCaption field={status?.oltCredEncryptionKey} />
                <span className="text-slate-500">
                  Rotating automatically re-encrypts saved OLT console logins.
                </span>
              </div>
            </div>

            {/* FREERADIUS_SECRET */}
            <div className="border-t border-slate-800/80 pt-3.5">
              <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                <label className="text-xs font-medium text-slate-300">
                  FREERADIUS_SECRET <span className="font-mono text-[10px] text-slate-500">(Core BNG / NAS Shared Secret)</span>
                </label>
                <div className="flex items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      setBngRadiusSecret(generateStrongToken('rad', 14));
                      setReveal((prev) => ({ ...prev, rad: true }));
                    }}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-cyan-400 hover:underline"
                  >
                    <Sparkles className="h-3 w-3" />
                    Generate
                  </button>
                  {status?.defaultBngRadiusSecret.source === 'Portal' && (
                    <button
                      type="button"
                      onClick={() =>
                        handleClearSecret('clearDefaultBngRadiusSecret', 'FREERADIUS_SECRET')
                      }
                      className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:underline"
                    >
                      <Trash2 className="h-3 w-3" />
                      Clear
                    </button>
                  )}
                </div>
              </div>
              <div className="relative">
                <input
                  type={reveal.rad ? 'text' : 'password'}
                  value={bngRadiusSecret}
                  onChange={(e) => setBngRadiusSecret(e.target.value)}
                  placeholder={
                    status?.defaultBngRadiusSecret.configured
                      ? `Saved (${status.defaultBngRadiusSecret.source} · ${status.defaultBngRadiusSecret.maskedPreview})`
                      : 'Enter FreeRADIUS / BNG NAS shared secret...'
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] py-2 pl-3 pr-10 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                />
                <button
                  type="button"
                  onClick={() => toggleReveal('rad')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                >
                  {reveal.rad ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <div className="mt-1">
                <StatusCaption field={status?.defaultBngRadiusSecret} />
              </div>
            </div>

            <TestResultList result={testResults.security} />
          </div>

          {/* SECTION 3: MESSAGING, EMAIL & ALERT BRIDGES */}
          <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4 xl:col-span-2">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800 pb-3">
              <div className="flex items-start gap-2.5">
                <MessageSquare className="mt-0.5 h-4 w-4 text-amber-400 shrink-0" />
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    Messaging, Email &amp; NOC Alert Bridges (Resend, Telegram, WhatsApp &amp; SMS)
                  </h3>
                  <p className="text-xs text-slate-400">
                    All external channels run in clean Sandbox/Demo log mode when omitted — configure anytime for live dispatch.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => handleTestGroup('messaging')}
                disabled={testingGroup === 'messaging'}
                className="inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#080e1a] px-3 py-1.5 text-[11px] font-medium text-amber-300 hover:border-amber-500/50 disabled:opacity-50"
              >
                <FlaskConical className="h-3.5 w-3.5" />
                {testingGroup === 'messaging' ? 'Testing...' : 'Test Messaging'}
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
              {/* Resend Email */}
              {!isNoc && (
                <>
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-slate-300">RESEND_API_KEY</label>
                      {status?.resendApiKey.source === 'Portal' ? (
                        <button
                          type="button"
                          onClick={() => handleClearSecret('clearResendApiKey', 'RESEND_API_KEY')}
                          className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:underline"
                        >
                          <Trash2 className="h-3 w-3" />
                          Clear
                        </button>
                      ) : (
                        <StatusCaption field={status?.resendApiKey} />
                      )}
                    </div>
                    <div className="relative">
                      <input
                        type={reveal.resend ? 'text' : 'password'}
                        value={resendApiKey}
                        onChange={(e) => setResendApiKey(e.target.value)}
                        placeholder={
                          status?.resendApiKey.configured
                            ? `Saved (${status.resendApiKey.maskedPreview})`
                            : 're_... (blank = Sandbox demo credentials)'
                        }
                        className="w-full rounded-lg border border-slate-700 bg-[#060912] py-2 pl-3 pr-9 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                      />
                      <button
                        type="button"
                        onClick={() => toggleReveal('resend')}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                      >
                        {reveal.resend ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      DEMO_FROM_EMAIL (Verified Sender)
                    </label>
                    <input
                      type="text"
                      value={demoFromEmail}
                      onChange={(e) => setDemoFromEmail(e.target.value)}
                      placeholder="ALOBD Ltd Portal <demo@yourdomain.com>"
                      className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                    />
                  </div>
                </>
              )}

              {/* Telegram Bot Token */}
              <div>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-slate-300">TELEGRAM_BOT_TOKEN</label>
                  {status?.telegramBotToken.source === 'Portal' ? (
                    <button
                      type="button"
                      onClick={() =>
                        handleClearSecret('clearTelegramBotToken', 'TELEGRAM_BOT_TOKEN')
                      }
                      className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:underline"
                    >
                      <Trash2 className="h-3 w-3" />
                      Clear
                    </button>
                  ) : (
                    <StatusCaption field={status?.telegramBotToken} />
                  )}
                </div>
                <div className="relative">
                  <input
                    type={reveal.tg ? 'text' : 'password'}
                    value={telegramBotToken}
                    onChange={(e) => setTelegramBotToken(e.target.value)}
                    placeholder={
                      status?.telegramBotToken.configured
                        ? `Saved (${status.telegramBotToken.maskedPreview})`
                        : '123456:ABC-DEF... (blank = Sandbox log)'
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] py-2 pl-3 pr-9 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                  />
                  <button
                    type="button"
                    onClick={() => toggleReveal('tg')}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300"
                  >
                    {reveal.tg ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </div>

              {/* Telegram Chat / Group ID */}
              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  Telegram NOC Group / Chat ID
                </label>
                <input
                  type="text"
                  value={telegramChatId}
                  onChange={(e) => setTelegramChatId(e.target.value)}
                  placeholder="e.g. -1001987654321"
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                />
              </div>

              {/* WhatsApp Bridge URL */}
              <div className={!isNoc ? 'md:col-span-2' : ''}>
                <div className="mb-1 flex items-center justify-between gap-2">
                  <label className="text-xs font-medium text-slate-300">
                    WHATSAPP_BRIDGE_URL (Public HTTPS/HTTP Bridge)
                  </label>
                  <StatusCaption field={status?.whatsappBridgeStatus} />
                </div>
                <input
                  type="text"
                  value={whatsappBridgeUrl}
                  onChange={(e) => setWhatsappBridgeUrl(e.target.value)}
                  placeholder="https://wa-bridge.yourisp.com/webhook/send (blank = Sandbox mode)"
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                />
              </div>

              {/* SMS & Meta WA Cloud (Non-NOC) */}
              {!isNoc && (
                <>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">
                      SMS Masking Sender ID
                    </label>
                    <input
                      type="text"
                      value={smsSenderId}
                      onChange={(e) => setSmsSenderId(e.target.value)}
                      placeholder="e.g. YOURISP"
                      className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-slate-300">SMS Gateway Token</label>
                      {status?.smsGatewayApiKey.source === 'Portal' ? (
                        <button
                          type="button"
                          onClick={() => handleClearSecret('clearSmsGatewayApiKey', 'SMS Gateway Token')}
                          className="text-[11px] text-rose-400 hover:underline"
                        >
                          Clear
                        </button>
                      ) : (
                        <StatusCaption field={status?.smsGatewayApiKey} />
                      )}
                    </div>
                    <input
                      type="password"
                      value={smsApiKey}
                      onChange={(e) => setSmsApiKey(e.target.value)}
                      placeholder={
                        status?.smsGatewayApiKey.configured
                          ? `Saved (${status.smsGatewayApiKey.maskedPreview})`
                          : 'Enter Bulk SMS API Token...'
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                    />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label className="text-xs font-medium text-slate-300">Meta WhatsApp Cloud Token</label>
                      {status?.whatsappCloudToken.source === 'Portal' ? (
                        <button
                          type="button"
                          onClick={() =>
                            handleClearSecret('clearWhatsappCloudToken', 'Meta WhatsApp Cloud Token')
                          }
                          className="text-[11px] text-rose-400 hover:underline"
                        >
                          Clear
                        </button>
                      ) : (
                        <StatusCaption field={status?.whatsappCloudToken} />
                      )}
                    </div>
                    <input
                      type="password"
                      value={whatsappToken}
                      onChange={(e) => setWhatsappToken(e.target.value)}
                      placeholder={
                        status?.whatsappCloudToken.configured
                          ? `Saved (${status.whatsappCloudToken.maskedPreview})`
                          : 'Optional Meta Cloud API Bearer Token...'
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                    />
                  </div>
                </>
              )}
            </div>

            <TestResultList result={testResults.messaging} />
          </div>
        </div>

        {/* Save Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#080e1a] px-5 py-3.5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>
              {status?.updatedAt
                ? `Last updated by ${status.updatedBy || 'Admin'} at ${new Date(status.updatedAt).toLocaleString()} · Blank secret inputs are preserved.`
                : 'Empty secret fields are ignored on save — leave blank to keep existing key or run in Sandbox mode.'}
            </span>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-cyan-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving Vault...' : 'Save Vault Configuration'}
          </button>
        </div>
      </form>
    </div>
  );
};

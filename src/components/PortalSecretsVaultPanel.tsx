import React, { useCallback, useEffect, useState } from 'react';
import {
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  RefreshCw,
  Save,
  ShieldCheck,
  Sparkles,
  Trash2,
} from 'lucide-react';
import { portalSecretsApi } from '../api/client';
import type { PortalRole, PortalSecretFieldStatus, PortalSecretsStatusSnapshot } from '../types';

interface PortalSecretsVaultPanelProps {
  token: string;
  mode: 'master-owner' | 'portal';
  role?: PortalRole;
  onNotify?: (msg: string) => void;
}

function generateStrongToken(prefix: string): string {
  const bytes = new Uint8Array(12);
  if (typeof crypto !== 'undefined' && crypto.getRandomValues) {
    crypto.getRandomValues(bytes);
  } else {
    for (let i = 0; i < bytes.length; i += 1) bytes[i] = Math.floor(Math.random() * 256);
  }
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${prefix}_${hex}`;
}

function StatusCaption({ field }: { field?: PortalSecretFieldStatus }) {
  if (!field || !field.configured) {
    return <span className="font-mono text-[11px] text-amber-400">Not Set — Empty</span>;
  }
  return (
    <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-400">
      <CheckCircle2 className="h-3 w-3" />
      Set ({field.source}) · {field.maskedPreview}
    </span>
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
  const [error, setError] = useState('');
  const [reveal, setReveal] = useState<Record<string, boolean>>({});

  // Blank manual entry fields (never prefilled with secret values)
  const [sslStoreId, setSslStoreId] = useState('');
  const [sslPassword, setSslPassword] = useState('');
  const [sslIpnBaseUrl, setSslIpnBaseUrl] = useState('');

  const [admsSecret, setAdmsSecret] = useState('');
  const [admsDomain, setAdmsDomain] = useState('');

  const [bngRadiusSecret, setBngRadiusSecret] = useState('');

  const [resendApiKey, setResendApiKey] = useState('');
  const [demoFromEmail, setDemoFromEmail] = useState('');

  const [bkashAppKey, setBkashAppKey] = useState('');
  const [bkashAppSecret, setBkashAppSecret] = useState('');
  const [nagadMerchantId, setNagadMerchantId] = useState('');
  const [smsApiKey, setSmsApiKey] = useState('');
  const [smsSenderId, setSmsSenderId] = useState('');
  const [whatsappToken, setWhatsappToken] = useState('');

  const loadStatus = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      if (isMaster) {
        const res = await portalSecretsApi.getMasterOwnerStatus(token);
        setStatus(res.status);
        setSslStoreId(res.sslStoreId || '');
        setSslIpnBaseUrl(res.status.sslCommerzIpnBaseUrl || '');
        setAdmsDomain(res.status.admsServerDomain || '');
        setDemoFromEmail(res.status.demoFromEmail || '');
        setNagadMerchantId(res.status.nagadMerchantId || '');
        setSmsSenderId(res.status.smsGatewaySenderId || '');
      } else {
        const res = await portalSecretsApi.getPortalStatus(token);
        setStatus(res.status);
        setSslIpnBaseUrl(res.status.sslCommerzIpnBaseUrl || '');
        setAdmsDomain(res.status.admsServerDomain || '');
        setNagadMerchantId(res.status.nagadMerchantId || '');
        setSmsSenderId(res.status.smsGatewaySenderId || '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load integration vault status');
    } finally {
      setLoading(false);
    }
  }, [isMaster, token]);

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
      };
      if (admsSecret.trim()) payload.admsWebhookSecret = admsSecret.trim();
      if (bngRadiusSecret.trim()) payload.defaultBngRadiusSecret = bngRadiusSecret.trim();

      if (!isNoc) {
        payload.sslCommerzIpnBaseUrl = sslIpnBaseUrl;
        payload.nagadMerchantId = nagadMerchantId;
        payload.smsGatewaySenderId = smsSenderId;
        if (sslPassword.trim()) payload.sslCommerzStorePassword = sslPassword.trim();
        if (bkashAppKey.trim()) payload.bkashAppKey = bkashAppKey.trim();
        if (bkashAppSecret.trim()) payload.bkashAppSecret = bkashAppSecret.trim();
        if (smsApiKey.trim()) payload.smsGatewayApiKey = smsApiKey.trim();
        if (whatsappToken.trim()) payload.whatsappCloudToken = whatsappToken.trim();
      }

      if (isMaster) {
        payload.sslStoreId = sslStoreId;
        payload.demoFromEmail = demoFromEmail;
        if (resendApiKey.trim()) payload.resendApiKey = resendApiKey.trim();
        const res = await portalSecretsApi.updateMasterOwnerSecrets(token, payload);
        setStatus(res.status);
        setSslStoreId(res.sslStoreId || '');
        onNotify?.(res.message);
      } else {
        const res = await portalSecretsApi.updatePortalSecrets(token, payload);
        setStatus(res.status);
        onNotify?.(res.message);
      }

      // Clear secret input boxes after saving
      setSslPassword('');
      setAdmsSecret('');
      setBngRadiusSecret('');
      setResendApiKey('');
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
    try {
      const payload = { [clearFlag]: true };
      const res = isMaster
        ? await portalSecretsApi.updateMasterOwnerSecrets(token, payload)
        : await portalSecretsApi.updatePortalSecrets(token, payload);
      setStatus(res.status);
      onNotify?.(`Cleared ${label}.`);
    } catch (err) {
      onNotify?.(err instanceof Error ? err.message : `Failed to clear ${label}`);
    } finally {
      setSaving(false);
    }
  };

  const toggleReveal = (key: string) =>
    setReveal((prev) => ({ ...prev, [key]: !prev[key] }));

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
            <KeyRound className="h-3.5 w-3.5" />
            <span>
              {isMaster
                ? 'Master Owner SaaS & Tenant Credentials Vault'
                : isNoc
                  ? 'NOC Network & Biometric Hardware Credentials'
                  : 'Head / System Portal Gateway & Integration Secrets'}
            </span>
          </div>
          <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            Manual Gateway & Secret Configuration
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Enter your own merchant passwords, webhook secrets, and hardware tokens manually below. Saved secrets stay strictly on the server (write-only) and never appear in plaintext.
          </p>
        </div>

        <button
          type="button"
          onClick={loadStatus}
          disabled={loading}
          className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg border border-slate-700 bg-[#0d1526] px-3.5 py-2 text-xs font-medium text-slate-200 hover:border-slate-600 disabled:opacity-50"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Refresh Status
        </button>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-4 py-3 text-xs text-rose-200">
          {error}
        </div>
      )}

      <form onSubmit={handleSaveAll} className="space-y-6">
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* 1. SSLCommerz Billing Gateway (Head, System, Master-Owner) */}
          {!isNoc && (
            <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-slate-100">
                    SSLCommerz Payment Gateway
                  </h3>
                  <p className="text-xs text-slate-400">
                    Accessible to Head / System / Master-Owner portals.
                  </p>
                </div>
                <StatusCaption field={status?.sslCommerzStorePassword} />
              </div>

              {isMaster && (
                <div>
                  <label className="mb-1 block text-xs font-medium text-slate-300">
                    SSLCommerz Store ID
                  </label>
                  <input
                    type="text"
                    value={sslStoreId}
                    onChange={(e) => setSslStoreId(e.target.value)}
                    placeholder="Enter SSLCommerz Store ID (leave blank until ready)"
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                  />
                </div>
              )}

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-medium text-slate-300">
                    SSLCOMMERZ_STORE_PASSWORD
                  </label>
                  {status?.sslCommerzStorePassword.source === 'Portal' && (
                    <button
                      type="button"
                      onClick={() =>
                        handleClearSecret('clearSslCommerzStorePassword', 'SSLCOMMERZ_STORE_PASSWORD')
                      }
                      className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:underline"
                    >
                      <Trash2 className="h-3 w-3" />
                      Clear
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    type={reveal.ssl ? 'text' : 'password'}
                    value={sslPassword}
                    onChange={(e) => setSslPassword(e.target.value)}
                    placeholder="Enter SSLCommerz Store Password manually..."
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] py-2 pl-3 pr-10 font-mono text-xs text-slate-100 placeholder:text-slate-600"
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

              <div>
                <label className="mb-1 block text-xs font-medium text-slate-300">
                  IPN Callback Base URL (Optional)
                </label>
                <input
                  type="text"
                  value={sslIpnBaseUrl}
                  onChange={(e) => setSslIpnBaseUrl(e.target.value)}
                  placeholder="https://billing.yourisp.com"
                  className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                />
              </div>
            </div>
          )}

          {/* 2. ZKTeco / Hikvision ADMS Biometric Secret (Head, System, NOC, Master-Owner) */}
          <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  ZKTeco / Hikvision ADMS Biometric Push
                </h3>
                <p className="text-xs text-slate-400">
                  Accessible to System / NOC / Head / Master-Owner portals.
                </p>
              </div>
              <StatusCaption field={status?.admsWebhookSecret} />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-300">
                  ADMS_WEBHOOK_SECRET (X-ADMS-Secret)
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setAdmsSecret(generateStrongToken('adms'))}
                    className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:underline"
                  >
                    <Sparkles className="h-3 w-3" />
                    Generate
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
                  placeholder="Enter shared secret for ZKTeco / Hikvision terminals..."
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
            </div>

            <div>
              <label className="mb-1 block text-xs font-medium text-slate-300">
                ADMS Push Server Domain / IP (Optional)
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

          {/* 3. Core BNG / MikroTik / Juniper RADIUS Secret (System, NOC, Head, Master-Owner) */}
          <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-semibold text-slate-100">
                  Core BNG / NAS Default RADIUS Secret
                </h3>
                <p className="text-xs text-slate-400">
                  Injected into 1-Click MikroTik, Juniper, Huawei & Cisco scripts.
                </p>
              </div>
              <StatusCaption field={status?.defaultBngRadiusSecret} />
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-medium text-slate-300">
                  Default RADIUS Shared Secret
                </label>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setBngRadiusSecret(generateStrongToken('rad'))}
                    className="inline-flex items-center gap-1 text-[11px] text-cyan-400 hover:underline"
                  >
                    <Sparkles className="h-3 w-3" />
                    Generate
                  </button>
                  {status?.defaultBngRadiusSecret.source === 'Portal' && (
                    <button
                      type="button"
                      onClick={() =>
                        handleClearSecret('clearDefaultBngRadiusSecret', 'Default RADIUS Secret')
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
                  placeholder="Enter FreeRADIUS / BNG NAS shared secret..."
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
            </div>
          </div>

          {/* 4. MFS, SMS & WhatsApp Cloud Credentials (Head, System, Master-Owner) */}
          {!isNoc && (
            <div className="rounded-xl border border-slate-800 bg-[#0b1220] p-5 space-y-3.5">
              <div className="border-b border-slate-800 pb-3">
                <h3 className="text-sm font-semibold text-slate-100">
                  bKash, Nagad, SMS & WhatsApp Cloud Credentials
                </h3>
                <p className="text-xs text-slate-400">
                  Leave any field empty until your ISP merchant credentials are issued.
                </p>
              </div>

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-[11px] font-medium text-slate-300">bKash App Key</label>
                    <StatusCaption field={status?.bkashAppKey} />
                  </div>
                  <input
                    type="password"
                    value={bkashAppKey}
                    onChange={(e) => setBkashAppKey(e.target.value)}
                    placeholder="Enter bKash App Key..."
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-[11px] font-medium text-slate-300">bKash App Secret</label>
                    <StatusCaption field={status?.bkashAppSecret} />
                  </div>
                  <input
                    type="password"
                    value={bkashAppSecret}
                    onChange={(e) => setBkashAppSecret(e.target.value)}
                    placeholder="Enter bKash App Secret..."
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
                    placeholder="Enter Nagad Merchant ID..."
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-medium text-slate-300">
                    SMS Masking Sender ID
                  </label>
                  <input
                    type="text"
                    value={smsSenderId}
                    onChange={(e) => setSmsSenderId(e.target.value)}
                    placeholder="e.g. YOURISP"
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-[11px] font-medium text-slate-300">SMS Gateway Token</label>
                    <StatusCaption field={status?.smsGatewayApiKey} />
                  </div>
                  <input
                    type="password"
                    value={smsApiKey}
                    onChange={(e) => setSmsApiKey(e.target.value)}
                    placeholder="Enter Bulk SMS API Token..."
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                  />
                </div>
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-[11px] font-medium text-slate-300">WhatsApp Cloud Token</label>
                    <StatusCaption field={status?.whatsappCloudToken} />
                  </div>
                  <input
                    type="password"
                    value={whatsappToken}
                    onChange={(e) => setWhatsappToken(e.target.value)}
                    placeholder="Enter Meta WA Cloud Token..."
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-1.5 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                  />
                </div>
              </div>
            </div>
          )}

          {/* 5. Master-Owner SaaS Automated Demo Email (Master-Owner ONLY) */}
          {isMaster && (
            <div className="rounded-xl border border-amber-500/30 bg-[#0b1220] p-5 space-y-4 lg:col-span-2">
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-semibold text-amber-200">
                    Master-Owner SaaS Email Dispatch (Resend / Demo Credentials)
                  </h3>
                  <p className="text-xs text-slate-400">
                    Used when prospects request 48-hour /head & /system demo access from the public landing page.
                  </p>
                </div>
                <StatusCaption field={status?.resendApiKey} />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-medium text-slate-300">RESEND_API_KEY</label>
                    {status?.resendApiKey.source === 'Portal' && (
                      <button
                        type="button"
                        onClick={() => handleClearSecret('clearResendApiKey', 'RESEND_API_KEY')}
                        className="inline-flex items-center gap-1 text-[11px] text-rose-400 hover:underline"
                      >
                        <Trash2 className="h-3 w-3" />
                        Clear
                      </button>
                    )}
                  </div>
                  <div className="relative">
                    <input
                      type={reveal.resend ? 'text' : 'password'}
                      value={resendApiKey}
                      onChange={(e) => setResendApiKey(e.target.value)}
                      placeholder="re_... (Leave blank until ready)"
                      className="w-full rounded-lg border border-slate-700 bg-[#060912] py-2 pl-3 pr-10 font-mono text-xs text-slate-100 placeholder:text-slate-600"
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
                    placeholder="SkilCoreOSS <demo@yourdomain.com>"
                    className="w-full rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs text-slate-100 placeholder:text-slate-600"
                  />
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Save Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#080e1a] px-5 py-3.5">
          <div className="flex items-center gap-2 text-xs text-slate-400">
            <ShieldCheck className="h-4 w-4 text-emerald-400 shrink-0" />
            <span>
              {status?.updatedAt
                ? `Last updated by ${status.updatedBy || 'Admin'} at ${new Date(status.updatedAt).toLocaleString()}`
                : 'Empty fields are ignored on save — only filled values are stored or updated.'}
            </span>
          </div>

          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 whitespace-nowrap shrink-0 rounded-lg bg-cyan-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 disabled:opacity-50"
          >
            <Save className="h-3.5 w-3.5" />
            {saving ? 'Saving Securely...' : 'Save Entered Credentials'}
          </button>
        </div>
      </form>
    </div>
  );
};

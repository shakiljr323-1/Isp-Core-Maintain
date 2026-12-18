import React, { useEffect, useState } from 'react';
import {
  Activity,
  CheckCircle2,
  CreditCard,
  ExternalLink,
  FileSignature,
  Globe,
  KeyRound,
  Lock,
  Plus,
  RefreshCw,
  Server,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import {
  iigEnterpriseApi,
  type DataResidencyRegionDto,
  type EnterpriseCurrencyDto,
  type EnterpriseHardwareConnectorDto,
  type EnterpriseMsaContractDto,
  type HardwareProbeProtocolDto,
  type MultinationalEnterpriseOverviewDto,
  type SsoProviderTypeDto,
} from '../api/client';

interface MultinationalEnterprisePanelProps {
  token: string;
  onNotify?: (msg: string, isError?: boolean) => void;
}

type EnterpriseSubTab = 'billing' | 'sso' | 'hardware' | 'contracts' | 'compliance';

const CURRENCIES: EnterpriseCurrencyDto[] = ['USD', 'SGD', 'EUR', 'AED', 'BDT'];
const RESIDENCY_REGIONS: DataResidencyRegionDto[] = [
  'BD-DHAKA',
  'APAC-SG',
  'EU-FRANKFURT',
  'MENA-UAE',
];
const PROBE_PROTOCOLS: HardwareProbeProtocolDto[] = [
  'HTTP-LookingGlass',
  'TCP-Socket',
  'UDP-SNMP',
  'UDP-RADIUS',
];

export const MultinationalEnterprisePanel: React.FC<MultinationalEnterprisePanelProps> = ({
  token,
  onNotify,
}) => {
  const [subTab, setSubTab] = useState<EnterpriseSubTab>('billing');
  const [overview, setOverview] = useState<MultinationalEnterpriseOverviewDto | null>(null);
  const [loading, setLoading] = useState(true);
  const [busyKey, setBusyKey] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ text: string; isError?: boolean } | null>(null);

  // Payment Forms
  const [stripeForm, setStripeForm] = useState({
    invoiceRef: `INV-INTL-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 8999))}`,
    customerName: '',
    customerEmail: '',
    circuitCode: 'CIR-IPLC-SG1-100G',
    currency: 'USD' as EnterpriseCurrencyDto,
    amount: '4500',
  });
  const [swiftForm, setSwiftForm] = useState({
    invoiceRef: `SWIFT-MT103-${String(Math.floor(1000 + Math.random() * 8999))}`,
    customerName: '',
    customerEmail: 'treasury@enterprise.net',
    circuitCode: 'CIR-GLOBAL-TRANSIT',
    currency: 'USD' as EnterpriseCurrencyDto,
    amount: '12500',
    swiftBic: 'DBSSSGSGXXX',
    swiftUetr: '97ed4827-7bf6-4497-a1b4-3c9f2a108844',
    valueDate: new Date().toISOString().slice(0, 10),
  });

  // SSO Form
  const [ssoForm, setSsoForm] = useState({
    enabled: false,
    providerType: 'oidc' as SsoProviderTypeDto,
    providerName: 'Microsoft Entra ID / Okta',
    issuerUrl: '',
    clientId: '',
    allowedDomainsText: 'globalcarrier.com',
    defaultRoleKey: 'iig_noc_lead',
    enforceMfa: true,
  });
  const [ssoAuthLaunchUrl, setSsoAuthLaunchUrl] = useState<string>('');

  // Hardware Probe Form
  const [connectorForm, setConnectorForm] = useState({
    nodeName: '',
    vendor: 'Juniper MX960',
    popLocation: 'Equinix SG1',
    protocol: 'TCP-Socket' as HardwareProbeProtocolDto,
    hostOrUrl: '',
    port: '443',
  });

  // Contract Forms
  const [contractForm, setContractForm] = useState({
    customerCompany: '',
    country: 'Singapore',
    serviceScope: '100G IP Transit + Protected IPLC',
    slaCommitmentPct: '99.99%',
    dataResidency: 'APAC-SG' as DataResidencyRegionDto,
    monthlyCommitUsd: '8500',
    termMonths: '24',
  });
  const [signingContract, setSigningContract] = useState<EnterpriseMsaContractDto | null>(null);
  const [signForm, setSignForm] = useState({
    signedByName: '',
    signedByTitle: 'VP Global Network Infrastructure',
    signedByEmail: '',
  });

  // Compliance Form
  const [complianceForm, setComplianceForm] = useState({
    primaryRegion: 'BD-DHAKA' as DataResidencyRegionDto,
    failoverRegion: 'APAC-SG' as DataResidencyRegionDto,
    auditRetentionDays: '730',
    gdprDpaAccepted: true,
    iso27001ControlsActive: true,
    soc2Type2LoggingActive: true,
  });

  const emitBanner = (text: string, isError = false) => {
    setBanner({ text, isError });
    onNotify?.(text, isError);
  };

  const syncFormStatesFromOverview = (data: MultinationalEnterpriseOverviewDto) => {
    setSsoForm({
      enabled: data.ssoConfig.enabled,
      providerType: data.ssoConfig.providerType,
      providerName: data.ssoConfig.providerName,
      issuerUrl: data.ssoConfig.issuerUrl,
      clientId: data.ssoConfig.clientId,
      allowedDomainsText: data.ssoConfig.allowedDomains.join(', '),
      defaultRoleKey: data.ssoConfig.defaultRoleKey,
      enforceMfa: data.ssoConfig.enforceMfa,
    });
    setComplianceForm({
      primaryRegion: data.compliancePosture.primaryRegion,
      failoverRegion: data.compliancePosture.failoverRegion,
      auditRetentionDays: String(data.compliancePosture.auditRetentionDays),
      gdprDpaAccepted: data.compliancePosture.gdprDpaAccepted,
      iso27001ControlsActive: data.compliancePosture.iso27001ControlsActive,
      soc2Type2LoggingActive: data.compliancePosture.soc2Type2LoggingActive,
    });
  };

  const loadOverview = async () => {
    setLoading(true);
    try {
      const data = await iigEnterpriseApi.getOverview(token);
      setOverview(data);
      syncFormStatesFromOverview(data);
    } catch (err) {
      emitBanner(err instanceof Error ? err.message : 'Failed to load enterprise suite.', true);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadOverview();
  }, [token]);

  const handleCreateCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('stripe-checkout');
    try {
      const res = await iigEnterpriseApi.createCheckout(token, {
        invoiceRef: stripeForm.invoiceRef.trim(),
        customerName: stripeForm.customerName.trim(),
        customerEmail: stripeForm.customerEmail.trim(),
        circuitCode: stripeForm.circuitCode.trim(),
        currency: stripeForm.currency,
        amount: Number(stripeForm.amount) || 0,
      });
      setOverview(res.overview);
      setStripeForm((prev) => ({
        ...prev,
        invoiceRef: `INV-INTL-${new Date().getFullYear()}-${String(Math.floor(1000 + Math.random() * 8999))}`,
        customerName: '',
        customerEmail: '',
      }));
      emitBanner(res.message);
    } catch (err) {
      emitBanner(err instanceof Error ? err.message : 'Checkout session failed.', true);
    } finally {
      setBusyKey(null);
    }
  };

  const handleCompleteSandbox = async (orderId: string) => {
    setBusyKey(`sandbox-${orderId}`);
    try {
      const res = await iigEnterpriseApi.completeSandboxPayment(token, orderId);
      setOverview(res.overview);
      emitBanner(res.message);
    } catch (err) {
      emitBanner(err instanceof Error ? err.message : 'Sandbox settlement failed.', true);
    } finally {
      setBusyKey(null);
    }
  };

  const handleRecordSwift = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('swift-mt103');
    try {
      const res = await iigEnterpriseApi.recordSwiftMt103(token, {
        invoiceRef: swiftForm.invoiceRef.trim(),
        customerName: swiftForm.customerName.trim(),
        customerEmail: swiftForm.customerEmail.trim(),
        circuitCode: swiftForm.circuitCode.trim(),
        currency: swiftForm.currency,
        amount: Number(swiftForm.amount) || 0,
        swiftBic: swiftForm.swiftBic.trim().toUpperCase(),
        swiftUetr: swiftForm.swiftUetr.trim(),
        valueDate: swiftForm.valueDate,
      });
      setOverview(res.overview);
      setSwiftForm((prev) => ({
        ...prev,
        invoiceRef: `SWIFT-MT103-${String(Math.floor(1000 + Math.random() * 8999))}`,
        customerName: '',
      }));
      emitBanner(res.message);
    } catch (err) {
      emitBanner(err instanceof Error ? err.message : 'SWIFT MT103 verification failed.', true);
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveSso = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('sso-save');
    try {
      const domains = ssoForm.allowedDomainsText
        .split(',')
        .map((d) => d.trim().toLowerCase())
        .filter(Boolean);
      const res = await iigEnterpriseApi.saveSsoConfig(token, {
        enabled: ssoForm.enabled,
        providerType: ssoForm.providerType,
        providerName: ssoForm.providerName.trim(),
        issuerUrl: ssoForm.issuerUrl.trim(),
        clientId: ssoForm.clientId.trim(),
        allowedDomains: domains,
        defaultRoleKey: ssoForm.defaultRoleKey.trim(),
        enforceMfa: ssoForm.enforceMfa,
      });
      setOverview(res.overview);
      emitBanner(res.message);
    } catch (err) {
      emitBanner(err instanceof Error ? err.message : 'Failed to save SSO config.', true);
    } finally {
      setBusyKey(null);
    }
  };

  const handleDiscoverOidc = async () => {
    if (!ssoForm.issuerUrl.trim()) {
      emitBanner('Enter an HTTPS OIDC Issuer URL before verifying discovery.', true);
      return;
    }
    setBusyKey('sso-discover');
    try {
      const res = await iigEnterpriseApi.discoverOidc(token, ssoForm.issuerUrl.trim());
      setOverview(res.overview);
      emitBanner(res.message);
    } catch (err) {
      emitBanner(err instanceof Error ? err.message : 'OIDC discovery probe failed.', true);
    } finally {
      setBusyKey(null);
    }
  };

  const handlePrepareSsoLogin = async () => {
    setBusyKey('sso-auth');
    try {
      const res = await iigEnterpriseApi.getAuthorizeUrl();
      setSsoAuthLaunchUrl(res.authorizationUrl);
      emitBanner('Signed OIDC authorization link generated below.');
    } catch (err) {
      emitBanner(err instanceof Error ? err.message : 'Could not build OIDC authorize URL.', true);
    } finally {
      setBusyKey(null);
    }
  };

  const handleAddConnector = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('hw-add');
    try {
      const res = await iigEnterpriseApi.addHardwareConnector(token, {
        nodeName: connectorForm.nodeName.trim(),
        vendor: connectorForm.vendor.trim(),
        popLocation: connectorForm.popLocation.trim(),
        protocol: connectorForm.protocol,
        hostOrUrl: connectorForm.hostOrUrl.trim(),
        port: Number(connectorForm.port) || 443,
      });
      setOverview(res.overview);
      setConnectorForm((prev) => ({ ...prev, nodeName: '', hostOrUrl: '' }));
      emitBanner(res.message);
    } catch (err) {
      emitBanner(err instanceof Error ? err.message : 'Failed to add connector.', true);
    } finally {
      setBusyKey(null);
    }
  };

  const handleProbeConnector = async (connector: EnterpriseHardwareConnectorDto) => {
    setBusyKey(`probe-${connector.id}`);
    try {
      const res = await iigEnterpriseApi.probeHardwareConnector(token, connector.id);
      setOverview(res.overview);
      emitBanner(res.message, res.connector.status === 'Unreachable');
    } catch (err) {
      emitBanner(err instanceof Error ? err.message : 'Live probe failed.', true);
    } finally {
      setBusyKey(null);
    }
  };

  const handleDeleteConnector = async (connectorId: string) => {
    setBusyKey(`del-${connectorId}`);
    try {
      const res = await iigEnterpriseApi.deleteHardwareConnector(token, connectorId);
      setOverview(res.overview);
      emitBanner(res.message);
    } catch (err) {
      emitBanner(err instanceof Error ? err.message : 'Delete connector failed.', true);
    } finally {
      setBusyKey(null);
    }
  };

  const handleCreateContract = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('contract-create');
    try {
      const res = await iigEnterpriseApi.createContract(token, {
        customerCompany: contractForm.customerCompany.trim(),
        country: contractForm.country.trim(),
        serviceScope: contractForm.serviceScope.trim(),
        slaCommitmentPct: contractForm.slaCommitmentPct.trim(),
        dataResidency: contractForm.dataResidency,
        monthlyCommitUsd: Number(contractForm.monthlyCommitUsd) || 5000,
        termMonths: Number(contractForm.termMonths) || 12,
      });
      setOverview(res.overview);
      setContractForm((prev) => ({ ...prev, customerCompany: '' }));
      emitBanner(res.message);
    } catch (err) {
      emitBanner(err instanceof Error ? err.message : 'Failed to issue MSA contract.', true);
    } finally {
      setBusyKey(null);
    }
  };

  const handleSignContract = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!signingContract) return;
    setBusyKey('contract-sign');
    try {
      const res = await iigEnterpriseApi.signContract(token, signingContract.id, {
        signedByName: signForm.signedByName.trim(),
        signedByTitle: signForm.signedByTitle.trim(),
        signedByEmail: signForm.signedByEmail.trim(),
      });
      setOverview(res.overview);
      setSigningContract(null);
      setSignForm({
        signedByName: '',
        signedByTitle: 'VP Global Network Infrastructure',
        signedByEmail: '',
      });
      emitBanner(res.message);
    } catch (err) {
      emitBanner(err instanceof Error ? err.message : 'Digital signature failed.', true);
    } finally {
      setBusyKey(null);
    }
  };

  const handleSaveCompliance = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyKey('compliance-save');
    try {
      const res = await iigEnterpriseApi.saveCompliancePosture(token, {
        primaryRegion: complianceForm.primaryRegion,
        failoverRegion: complianceForm.failoverRegion,
        auditRetentionDays: Number(complianceForm.auditRetentionDays) || 730,
        gdprDpaAccepted: complianceForm.gdprDpaAccepted,
        iso27001ControlsActive: complianceForm.iso27001ControlsActive,
        soc2Type2LoggingActive: complianceForm.soc2Type2LoggingActive,
      });
      setOverview(res.overview);
      emitBanner(res.message);
    } catch (err) {
      emitBanner(err instanceof Error ? err.message : 'Failed to update compliance posture.', true);
    } finally {
      setBusyKey(null);
    }
  };

  const handleVerifyAuditChain = async () => {
    setBusyKey('audit-verify');
    try {
      const res = await iigEnterpriseApi.verifyAuditChain(token);
      emitBanner(res.message, !res.auditVerification.valid);
      await loadOverview();
    } catch (err) {
      emitBanner(err instanceof Error ? err.message : 'Audit chain check failed.', true);
    } finally {
      setBusyKey(null);
    }
  };

  if (loading && !overview) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-8 text-center text-xs text-slate-400">
        Loading Multinational Enterprise Operations Suite...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header & Executive KPI Strip */}
      <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wider text-cyan-300">
              Global Carrier &amp; Enterprise Readiness
            </p>
            <h2 className="mt-1 text-lg font-bold text-white sm:text-xl">
              Multinational Enterprise Operations Hub
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Multi-currency Stripe &amp; SWIFT MT103 settlement, OIDC/SAML 2.0 SSO, live hardware probes, cryptographic MSA contracts, and ISO 27001 / SOC 2 tamper-evident audit ledger.
            </p>
          </div>
          <button
            type="button"
            onClick={() => void loadOverview()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50 cursor-pointer shrink-0"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Suite</span>
          </button>
        </div>

        {overview && (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-800 bg-[#060a14] p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Global Billing Gateway
              </div>
              <div className="mt-1.5 font-mono text-sm font-bold text-white">
                {overview.runtimeFlags.stripeLiveConfigured
                  ? 'Stripe Live + SWIFT MT103'
                  : 'Stripe Sandbox + SWIFT Live'}
              </div>
              <div className="mt-1 text-[11px] text-cyan-300">
                {overview.paymentOrders.length} international order(s) tracked
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#060a14] p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Enterprise SSO Federation
              </div>
              <div className="mt-1.5 font-mono text-sm font-bold text-white">
                {overview.ssoConfig.enabled ? 'Active · Enforced' : 'Ready (Standby)'}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                {overview.ssoConfig.providerType.toUpperCase()} · {overview.ssoConfig.providerName}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#060a14] p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Active MSA Contracts
              </div>
              <div className="mt-1.5 font-mono text-sm font-bold text-emerald-300">
                {overview.msaContracts.filter((c) => c.status === 'Signed & Active').length} /{' '}
                {overview.msaContracts.length} Signed
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                Primary Residency: {overview.compliancePosture.primaryRegion}
              </div>
            </div>

            <div className="rounded-xl border border-slate-800 bg-[#060a14] p-4">
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                SHA-256 Audit Chain
              </div>
              <div
                className={`mt-1.5 font-mono text-sm font-bold ${
                  overview.auditVerification.valid ? 'text-emerald-300' : 'text-rose-400'
                }`}
              >
                {overview.auditVerification.valid
                  ? `Verified (${overview.auditVerification.checkedEntries} blocks)`
                  : `Tamper Alert (#${overview.auditVerification.brokenAtSeq})`}
              </div>
              <div className="mt-1 text-[11px] text-slate-400">
                Failover: {overview.compliancePosture.failoverRegion}
              </div>
            </div>
          </div>
        )}

        {banner && (
          <div
            className={`rounded-xl border px-4 py-2.5 text-xs font-medium ${
              banner.isError
                ? 'border-rose-500/40 bg-rose-950/30 text-rose-200'
                : 'border-emerald-500/40 bg-emerald-950/30 text-emerald-200'
            }`}
          >
            {banner.text}
          </div>
        )}

        {/* Sub-tab Switcher */}
        <div
          role="tablist"
          aria-label="Multinational Enterprise Sections"
          className="flex flex-wrap gap-1.5 rounded-xl border border-slate-800 bg-[#060a14] p-1.5"
        >
          {[
            { id: 'billing' as const, label: 'Global Billing (Stripe & SWIFT)', icon: CreditCard },
            { id: 'sso' as const, label: 'Enterprise SSO (OIDC / SAML)', icon: KeyRound },
            { id: 'hardware' as const, label: 'Live Hardware Probes', icon: Server },
            { id: 'contracts' as const, label: 'Digital MSA & SLA Contracts', icon: FileSignature },
            { id: 'compliance' as const, label: 'ISO 27001 / SOC 2 Audit & Failover', icon: ShieldCheck },
          ].map((tab) => {
            const Icon = tab.icon;
            const active = subTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSubTab(tab.id)}
                className={`inline-flex items-center gap-2 rounded-lg px-3.5 py-2 text-xs font-semibold transition cursor-pointer whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-cyan-500 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-900/80 hover:text-white'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: GLOBAL BILLING — STRIPE MULTI-CURRENCY + SWIFT MT103 */}
      {subTab === 'billing' && overview && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            {/* Stripe Checkout Form */}
            <form
              onSubmit={handleCreateCheckout}
              className="rounded-2xl border border-slate-800 bg-[#0c111e] p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    Create Multi-Currency Stripe Checkout
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Supports USD, SGD, EUR, AED &amp; BDT with HMAC-SHA256 webhook verification.
                  </p>
                </div>
                <span
                  className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                    overview.runtimeFlags.stripeLiveConfigured
                      ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                      : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                  }`}
                >
                  {overview.runtimeFlags.stripeLiveConfigured ? 'LIVE STRIPE' : 'SANDBOX'}
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs text-slate-300">
                  Invoice Reference
                  <input
                    required
                    value={stripeForm.invoiceRef}
                    onChange={(e) => setStripeForm({ ...stripeForm, invoiceRef: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                  />
                </label>
                <label className="text-xs text-slate-300">
                  Circuit Code
                  <input
                    required
                    value={stripeForm.circuitCode}
                    onChange={(e) => setStripeForm({ ...stripeForm, circuitCode: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                  />
                </label>
                <label className="text-xs text-slate-300">
                  Enterprise Customer Name
                  <input
                    required
                    placeholder="e.g. Singtel Global Wholesale"
                    value={stripeForm.customerName}
                    onChange={(e) => setStripeForm({ ...stripeForm, customerName: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                  />
                </label>
                <label className="text-xs text-slate-300">
                  Billing Contact Email
                  <input
                    required
                    type="email"
                    placeholder="ap@enterprise.com"
                    value={stripeForm.customerEmail}
                    onChange={(e) =>
                      setStripeForm({ ...stripeForm, customerEmail: e.target.value })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                  />
                </label>
                <label className="text-xs text-slate-300">
                  Currency
                  <select
                    value={stripeForm.currency}
                    onChange={(e) =>
                      setStripeForm({
                        ...stripeForm,
                        currency: e.target.value as EnterpriseCurrencyDto,
                      })
                    }
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                  >
                    {CURRENCIES.map((cur) => (
                      <option key={cur} value={cur}>
                        {cur}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs text-slate-300">
                  Amount
                  <input
                    required
                    type="number"
                    min="1"
                    step="0.01"
                    value={stripeForm.amount}
                    onChange={(e) => setStripeForm({ ...stripeForm, amount: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs font-mono text-white"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={busyKey === 'stripe-checkout'}
                className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-50 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>
                  {busyKey === 'stripe-checkout'
                    ? 'Creating Checkout...'
                    : 'Generate International Checkout Session'}
                </span>
              </button>
            </form>

            {/* SWIFT MT103 Wire Verification Form */}
            <form
              onSubmit={handleRecordSwift}
              className="rounded-2xl border border-slate-800 bg-[#0c111e] p-5 space-y-4"
            >
              <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                <div>
                  <h3 className="text-sm font-bold text-white">
                    SWIFT MT103 Wire Settlement Verification
                  </h3>
                  <p className="text-[11px] text-slate-400">
                    Reconcile cross-border telegraphic transfers by BIC &amp; UETR reference.
                  </p>
                </div>
                <span className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-bold text-emerald-300">
                  MT103 TREASURY
                </span>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-xs text-slate-300">
                  Invoice / Wire Ref
                  <input
                    required
                    value={swiftForm.invoiceRef}
                    onChange={(e) => setSwiftForm({ ...swiftForm, invoiceRef: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                  />
                </label>
                <label className="text-xs text-slate-300">
                  Beneficiary / Payer Company
                  <input
                    required
                    placeholder="e.g. Deutsche Carrier GmbH"
                    value={swiftForm.customerName}
                    onChange={(e) => setSwiftForm({ ...swiftForm, customerName: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                  />
                </label>
                <label className="text-xs text-slate-300">
                  Sender Bank BIC (8-11 chars)
                  <input
                    required
                    value={swiftForm.swiftBic}
                    onChange={(e) => setSwiftForm({ ...swiftForm, swiftBic: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs font-mono uppercase text-white"
                  />
                </label>
                <label className="text-xs text-slate-300">
                  UETR / MT103 Reference
                  <input
                    required
                    value={swiftForm.swiftUetr}
                    onChange={(e) => setSwiftForm({ ...swiftForm, swiftUetr: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs font-mono text-white"
                  />
                </label>
                <label className="text-xs text-slate-300">
                  Currency &amp; Value Date
                  <div className="mt-1 flex gap-2">
                    <select
                      value={swiftForm.currency}
                      onChange={(e) =>
                        setSwiftForm({
                          ...swiftForm,
                          currency: e.target.value as EnterpriseCurrencyDto,
                        })
                      }
                      className="rounded-lg border border-slate-700 bg-[#060a14] px-2.5 py-2 text-xs text-white"
                    >
                      {CURRENCIES.map((cur) => (
                        <option key={cur} value={cur}>
                          {cur}
                        </option>
                      ))}
                    </select>
                    <input
                      type="date"
                      value={swiftForm.valueDate}
                      onChange={(e) => setSwiftForm({ ...swiftForm, valueDate: e.target.value })}
                      className="flex-1 rounded-lg border border-slate-700 bg-[#060a14] px-2.5 py-2 text-xs text-white"
                    />
                  </div>
                </label>
                <label className="text-xs text-slate-300">
                  Wire Amount
                  <input
                    required
                    type="number"
                    min="1"
                    step="0.01"
                    value={swiftForm.amount}
                    onChange={(e) => setSwiftForm({ ...swiftForm, amount: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs font-mono text-white"
                  />
                </label>
              </div>

              <button
                type="submit"
                disabled={busyKey === 'swift-mt103'}
                className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50 cursor-pointer"
              >
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>
                  {busyKey === 'swift-mt103' ? 'Verifying...' : 'Verify & Reconcile SWIFT MT103'}
                </span>
              </button>
            </form>
          </div>

          {/* Orders Ledger Table */}
          <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-5">
            <h3 className="text-sm font-bold text-white mb-3">
              International Payment &amp; Wire Ledger ({overview.paymentOrders.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 pr-4 font-semibold">Invoice Ref</th>
                    <th className="py-2 pr-4 font-semibold">Customer &amp; Circuit</th>
                    <th className="py-2 pr-4 font-semibold">Method / Mode</th>
                    <th className="py-2 pr-4 font-semibold text-right">Amount</th>
                    <th className="py-2 pr-4 font-semibold">Status</th>
                    <th className="py-2 font-semibold text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {overview.paymentOrders.map((ord) => (
                    <tr key={ord.id} className="hover:bg-slate-900/40">
                      <td className="py-3 pr-4 font-mono font-bold text-cyan-300 whitespace-nowrap">
                        {ord.invoiceRef}
                        {ord.swiftBic && (
                          <div className="text-[10px] font-normal text-slate-400">
                            BIC: {ord.swiftBic}
                          </div>
                        )}
                      </td>
                      <td className="py-3 pr-4">
                        <div className="font-semibold text-white">{ord.customerName}</div>
                        <div className="text-[11px] text-slate-400">{ord.circuitCode}</div>
                      </td>
                      <td className="py-3 pr-4 text-slate-300 whitespace-nowrap">
                        {ord.method}{' '}
                        <span className="text-[10px] font-mono text-slate-400">({ord.mode})</span>
                      </td>
                      <td className="py-3 pr-4 text-right font-mono font-bold text-white whitespace-nowrap">
                        {ord.currency} {ord.amount.toLocaleString()}
                      </td>
                      <td className="py-3 pr-4 whitespace-nowrap">
                        <span
                          className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                            ord.status === 'Pending'
                              ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                              : 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                          }`}
                        >
                          {ord.status}
                        </span>
                      </td>
                      <td className="py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-2">
                          {ord.checkoutUrl && (
                            <a
                              href={ord.checkoutUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 rounded border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
                            >
                              <span>Open Stripe URL</span>
                              <ExternalLink className="h-3 w-3" />
                            </a>
                          )}
                          {ord.status === 'Pending' && ord.mode === 'sandbox' && (
                            <button
                              type="button"
                              disabled={busyKey === `sandbox-${ord.id}`}
                              onClick={() => void handleCompleteSandbox(ord.id)}
                              className="rounded border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                            >
                              Mark Paid (Sandbox)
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
        </div>
      )}

      {/* TAB 2: ENTERPRISE SSO — OIDC DISCOVERY + SAML 2.0 METADATA */}
      {subTab === 'sso' && overview && (
        <div className="grid gap-6 lg:grid-cols-2">
          <form
            onSubmit={handleSaveSso}
            className="rounded-2xl border border-slate-800 bg-[#0c111e] p-5 space-y-4"
          >
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Identity Provider (Okta / Entra ID / Ping / Google Workspace)
                </h3>
                <p className="text-[11px] text-slate-400">
                  Configure OIDC Discovery or SAML 2.0 enterprise SSO &amp; MFA enforcement.
                </p>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={ssoForm.enabled}
                  onChange={(e) => setSsoForm({ ...ssoForm, enabled: e.target.checked })}
                  className="h-4 w-4 accent-cyan-500"
                />
                <span>Enable SSO</span>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-xs text-slate-300">
                Protocol Type
                <select
                  value={ssoForm.providerType}
                  onChange={(e) =>
                    setSsoForm({ ...ssoForm, providerType: e.target.value as SsoProviderTypeDto })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                >
                  <option value="oidc">OpenID Connect (OIDC)</option>
                  <option value="saml2">SAML 2.0 Enterprise</option>
                </select>
              </label>
              <label className="text-xs text-slate-300">
                Provider Display Name
                <input
                  value={ssoForm.providerName}
                  onChange={(e) => setSsoForm({ ...ssoForm, providerName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="text-xs text-slate-300 sm:col-span-2">
                HTTPS Issuer / Metadata Base URL
                <div className="mt-1 flex gap-2">
                  <input
                    placeholder="https://login.microsoftonline.com/<tenant-id>/v2.0"
                    value={ssoForm.issuerUrl}
                    onChange={(e) => setSsoForm({ ...ssoForm, issuerUrl: e.target.value })}
                    className="flex-1 rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                  />
                  <button
                    type="button"
                    disabled={busyKey === 'sso-discover'}
                    onClick={() => void handleDiscoverOidc()}
                    className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-2 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20 cursor-pointer shrink-0"
                  >
                    {busyKey === 'sso-discover' ? 'Probing...' : 'Verify Discovery'}
                  </button>
                </div>
              </label>
              <label className="text-xs text-slate-300">
                Client ID / App ID
                <input
                  value={ssoForm.clientId}
                  onChange={(e) => setSsoForm({ ...ssoForm, clientId: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs font-mono text-white"
                />
              </label>
              <label className="text-xs text-slate-300">
                Default Mapped Role Key
                <input
                  value={ssoForm.defaultRoleKey}
                  onChange={(e) => setSsoForm({ ...ssoForm, defaultRoleKey: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs font-mono text-white"
                />
              </label>
              <label className="text-xs text-slate-300 sm:col-span-2">
                Allowed Corporate Email Domains (comma separated)
                <input
                  value={ssoForm.allowedDomainsText}
                  onChange={(e) => setSsoForm({ ...ssoForm, allowedDomainsText: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                />
              </label>
            </div>

            <label className="inline-flex items-center gap-2 text-xs text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={ssoForm.enforceMfa}
                onChange={(e) => setSsoForm({ ...ssoForm, enforceMfa: e.target.checked })}
                className="h-4 w-4 accent-cyan-500"
              />
              <span>Require Hardware FIDO2 / TOTP MFA Claim from IdP</span>
            </label>

            <div className="pt-2 flex flex-wrap gap-2">
              <button
                type="submit"
                disabled={busyKey === 'sso-save'}
                className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
              >
                {busyKey === 'sso-save' ? 'Saving...' : 'Save Enterprise SSO Policy'}
              </button>
              <button
                type="button"
                disabled={busyKey === 'sso-auth'}
                onClick={() => void handlePrepareSsoLogin()}
                className="rounded-lg border border-slate-700 bg-[#060a14] px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50 cursor-pointer"
              >
                Generate Signed Authorize Link
              </button>
            </div>
          </form>

          {/* Service Provider Endpoints & Verified Discovery Details */}
          <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-5 space-y-4">
            <h3 className="text-sm font-bold text-white border-b border-slate-800 pb-3">
              Service Provider (SP) Endpoints &amp; SAML 2.0 XML
            </h3>
            <div className="space-y-3 text-xs">
              <div className="rounded-xl border border-slate-800 bg-[#060a14] p-3.5 space-y-2">
                <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  SAML 2.0 Dynamic SP Metadata XML
                </div>
                <p className="text-slate-300">
                  Upload this EntityDescriptor directly into Okta, Microsoft Entra ID, or Ping Identity.
                </p>
                <a
                  href="/api/auth/sso/saml-metadata"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-3 py-1.5 text-xs font-semibold text-cyan-200 hover:bg-cyan-500/20"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>Open /api/auth/sso/saml-metadata XML</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>

              {overview.ssoConfig.discoveredEndpoints && (
                <div className="rounded-xl border border-emerald-500/35 bg-emerald-950/20 p-3.5 space-y-1.5">
                  <div className="text-[11px] font-bold uppercase tracking-wider text-emerald-300">
                    Verified OIDC Discovery Endpoints
                  </div>
                  <div className="font-mono text-[11px] text-slate-300 break-all">
                    Auth: {overview.ssoConfig.discoveredEndpoints.authorizationEndpoint}
                  </div>
                  <div className="font-mono text-[11px] text-slate-300 break-all">
                    Token: {overview.ssoConfig.discoveredEndpoints.tokenEndpoint}
                  </div>
                  {overview.ssoConfig.discoveredEndpoints.jwksUri && (
                    <div className="font-mono text-[11px] text-slate-400 break-all">
                      JWKS: {overview.ssoConfig.discoveredEndpoints.jwksUri}
                    </div>
                  )}
                </div>
              )}

              {ssoAuthLaunchUrl && (
                <div className="rounded-xl border border-amber-500/35 bg-amber-950/20 p-3.5 space-y-2">
                  <div className="text-[11px] font-bold text-amber-300">
                    Signed OIDC State Authorize URL Ready
                  </div>
                  <a
                    href={ssoAuthLaunchUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
                  >
                    <span>Launch Enterprise SSO Sign-In</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: LIVE HARDWARE & NETWORK PROBES */}
      {subTab === 'hardware' && overview && (
        <div className="space-y-6">
          <form
            onSubmit={handleAddConnector}
            className="rounded-2xl border border-slate-800 bg-[#0c111e] p-5 space-y-4"
          >
            <div className="border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white">
                Register Live Network Connector (BGP Looking Glass / TCP / SNMP / RADIUS)
              </h3>
              <p className="text-[11px] text-slate-400">
                Server executes real HTTPS Looking Glass, TCP handshake, or UDP socket probes with SSRF metadata guards.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="text-xs text-slate-300">
                Node Name
                <input
                  required
                  placeholder="e.g. Cloudflare Public LG / SG1 Border"
                  value={connectorForm.nodeName}
                  onChange={(e) => setConnectorForm({ ...connectorForm, nodeName: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="text-xs text-slate-300">
                Vendor / Role
                <input
                  required
                  value={connectorForm.vendor}
                  onChange={(e) => setConnectorForm({ ...connectorForm, vendor: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="text-xs text-slate-300">
                PoP Location
                <input
                  required
                  value={connectorForm.popLocation}
                  onChange={(e) =>
                    setConnectorForm({ ...connectorForm, popLocation: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="text-xs text-slate-300">
                Probe Protocol
                <select
                  value={connectorForm.protocol}
                  onChange={(e) =>
                    setConnectorForm({
                      ...connectorForm,
                      protocol: e.target.value as HardwareProbeProtocolDto,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                >
                  {PROBE_PROTOCOLS.map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-slate-300">
                Target Hostname / IP or HTTPS URL
                <input
                  required
                  placeholder="e.g. https://stat.ripe.net/data/looking-glass/data.json?resource=1.1.1.0/24"
                  value={connectorForm.hostOrUrl}
                  onChange={(e) =>
                    setConnectorForm({ ...connectorForm, hostOrUrl: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="text-xs text-slate-300">
                Port
                <input
                  type="number"
                  min="1"
                  max="65535"
                  value={connectorForm.port}
                  onChange={(e) => setConnectorForm({ ...connectorForm, port: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs font-mono text-white"
                />
              </label>
            </div>
            <button
              type="submit"
              disabled={busyKey === 'hw-add'}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{busyKey === 'hw-add' ? 'Adding...' : 'Add Live Connector'}</span>
            </button>
          </form>

          <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              Registered Hardware &amp; Looking Glass Endpoints ({overview.hardwareConnectors.length})
            </h3>
            <div className="grid gap-3 md:grid-cols-2">
              {overview.hardwareConnectors.map((conn) => (
                <div
                  key={conn.id}
                  className="rounded-xl border border-slate-800 bg-[#060a14] p-4 flex flex-col justify-between gap-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-sm font-bold text-white">{conn.nodeName}</div>
                      <div className="text-[11px] text-slate-400">
                        {conn.vendor} · {conn.popLocation}
                      </div>
                    </div>
                    <span
                      className={`rounded border px-2 py-0.5 font-mono text-[10px] font-bold ${
                        conn.status === 'Online'
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                          : conn.status === 'Degraded'
                            ? 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                            : conn.status === 'Unreachable'
                              ? 'border-rose-500/40 bg-rose-500/10 text-rose-300'
                              : 'border-slate-700 bg-slate-900 text-slate-300'
                      }`}
                    >
                      {conn.status}
                      {conn.lastRttMs !== null ? ` (${conn.lastRttMs}ms)` : ''}
                    </span>
                  </div>

                  <div className="font-mono text-[11px] text-cyan-300 break-all">
                    {conn.protocol} · {conn.hostOrUrl}:{conn.port}
                  </div>
                  <div className="text-[11px] text-slate-400">{conn.lastProbeDetail}</div>

                  <div className="flex items-center justify-between border-t border-slate-800/80 pt-2.5">
                    <span className="font-mono text-[10px] text-slate-500">
                      Checked {new Date(conn.lastCheckedAt).toLocaleTimeString()}
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={busyKey === `probe-${conn.id}`}
                        onClick={() => void handleProbeConnector(conn)}
                        className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
                      >
                        <Activity className="h-3 w-3" />
                        <span>{busyKey === `probe-${conn.id}` ? 'Probing...' : 'Probe Live'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => void handleDeleteConnector(conn.id)}
                        className="rounded-lg border border-slate-800 p-1 text-slate-400 hover:border-rose-500/40 hover:text-rose-400 cursor-pointer"
                        aria-label={`Remove ${conn.nodeName}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: DIGITAL MSA & SLA CONTRACTS */}
      {subTab === 'contracts' && overview && (
        <div className="space-y-6">
          <form
            onSubmit={handleCreateContract}
            className="rounded-2xl border border-slate-800 bg-[#0c111e] p-5 space-y-4"
          >
            <div className="border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white">
                Issue Multinational MSA &amp; SLA Contract
              </h3>
              <p className="text-[11px] text-slate-400">
                Includes residency binding, SLA percentage, and SHA-256 digital signatory sealing.
              </p>
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
              <label className="text-xs text-slate-300">
                Enterprise Customer Company
                <input
                  required
                  placeholder="e.g. HSBC Regional Data Hub"
                  value={contractForm.customerCompany}
                  onChange={(e) =>
                    setContractForm({ ...contractForm, customerCompany: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="text-xs text-slate-300">
                Jurisdiction / Country
                <input
                  required
                  value={contractForm.country}
                  onChange={(e) => setContractForm({ ...contractForm, country: e.target.value })}
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="text-xs text-slate-300">
                Data Residency Region
                <select
                  value={contractForm.dataResidency}
                  onChange={(e) =>
                    setContractForm({
                      ...contractForm,
                      dataResidency: e.target.value as DataResidencyRegionDto,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                >
                  {RESIDENCY_REGIONS.map((reg) => (
                    <option key={reg} value={reg}>
                      {reg}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-slate-300 sm:col-span-2 lg:col-span-1">
                Service Scope
                <input
                  required
                  value={contractForm.serviceScope}
                  onChange={(e) =>
                    setContractForm({ ...contractForm, serviceScope: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                />
              </label>
              <label className="text-xs text-slate-300">
                SLA Uptime Commitment
                <input
                  required
                  value={contractForm.slaCommitmentPct}
                  onChange={(e) =>
                    setContractForm({ ...contractForm, slaCommitmentPct: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs font-mono text-white"
                />
              </label>
              <label className="text-xs text-slate-300">
                Monthly Commit (USD) &amp; Term (mo)
                <div className="mt-1 flex gap-2">
                  <input
                    required
                    type="number"
                    min="100"
                    value={contractForm.monthlyCommitUsd}
                    onChange={(e) =>
                      setContractForm({ ...contractForm, monthlyCommitUsd: e.target.value })
                    }
                    className="flex-1 rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs font-mono text-white"
                  />
                  <input
                    required
                    type="number"
                    min="1"
                    max="120"
                    value={contractForm.termMonths}
                    onChange={(e) =>
                      setContractForm({ ...contractForm, termMonths: e.target.value })
                    }
                    className="w-20 rounded-lg border border-slate-700 bg-[#060a14] px-2.5 py-2 text-xs font-mono text-white"
                  />
                </div>
              </label>
            </div>
            <button
              type="submit"
              disabled={busyKey === 'contract-create'}
              className="inline-flex items-center gap-2 rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>{busyKey === 'contract-create' ? 'Issuing...' : 'Issue MSA Contract'}</span>
            </button>
          </form>

          <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-5 space-y-3">
            <h3 className="text-sm font-bold text-white">
              Enterprise Master Service Agreements ({overview.msaContracts.length})
            </h3>
            <div className="space-y-3">
              {overview.msaContracts.map((c) => (
                <div
                  key={c.id}
                  className="rounded-xl border border-slate-800 bg-[#060a14] p-4 flex flex-col gap-3 md:flex-row md:items-center md:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-cyan-300">
                        {c.contractCode}
                      </span>
                      <span className="text-sm font-bold text-white">{c.customerCompany}</span>
                      <span className="font-mono text-[11px] text-amber-300">{c.dataResidency}</span>
                    </div>
                    <div className="text-xs text-slate-300">
                      {c.serviceScope} · SLA {c.slaCommitmentPct} · ${c.monthlyCommitUsd.toLocaleString()}/mo ({c.termMonths} mo)
                    </div>
                    {c.acceptanceSha256 && (
                      <div className="font-mono text-[10px] text-emerald-300 break-all">
                        Signed by {c.signedByName} ({c.signedByEmail}) · SHA-256: {c.acceptanceSha256}
                      </div>
                    )}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`rounded border px-2.5 py-1 font-mono text-[10px] font-bold ${
                        c.status === 'Signed & Active'
                          ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                          : 'border-amber-500/40 bg-amber-500/10 text-amber-300'
                      }`}
                    >
                      {c.status}
                    </span>
                    {c.status !== 'Signed & Active' && (
                      <button
                        type="button"
                        onClick={() => setSigningContract(c)}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                      >
                        <FileSignature className="h-3.5 w-3.5" />
                        <span>Sign Cryptographically</span>
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          {signingContract && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
              <form
                onSubmit={handleSignContract}
                className="w-full max-w-md rounded-2xl border border-slate-700 bg-[#0c111e] p-6 space-y-4 shadow-2xl"
              >
                <div className="border-b border-slate-800 pb-3">
                  <h4 className="text-base font-bold text-white">
                    Cryptographic E-Signature — {signingContract.contractCode}
                  </h4>
                  <p className="text-xs text-slate-400">
                    {signingContract.customerCompany} · {signingContract.serviceScope}
                  </p>
                </div>
                <label className="block text-xs text-slate-300">
                  Authorized Signatory Full Name
                  <input
                    required
                    value={signForm.signedByName}
                    onChange={(e) => setSignForm({ ...signForm, signedByName: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                  />
                </label>
                <label className="block text-xs text-slate-300">
                  Title / Designation
                  <input
                    required
                    value={signForm.signedByTitle}
                    onChange={(e) => setSignForm({ ...signForm, signedByTitle: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                  />
                </label>
                <label className="block text-xs text-slate-300">
                  Corporate Signatory Email
                  <input
                    required
                    type="email"
                    value={signForm.signedByEmail}
                    onChange={(e) => setSignForm({ ...signForm, signedByEmail: e.target.value })}
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                  />
                </label>
                <div className="flex justify-end gap-2 pt-2">
                  <button
                    type="button"
                    onClick={() => setSigningContract(null)}
                    className="rounded-lg border border-slate-700 px-3.5 py-2 text-xs font-semibold text-slate-300 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={busyKey === 'contract-sign'}
                    className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                  >
                    {busyKey === 'contract-sign' ? 'Sealing...' : 'Apply SHA-256 Signature'}
                  </button>
                </div>
              </form>
            </div>
          )}
        </div>
      )}

      {/* TAB 5: ISO 27001 / SOC 2 IMMUTABLE AUDIT & FAILOVER */}
      {subTab === 'compliance' && overview && (
        <div className="space-y-6">
          <form
            onSubmit={handleSaveCompliance}
            className="rounded-2xl border border-slate-800 bg-[#0c111e] p-5 space-y-4"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-sm font-bold text-white">
                  Multi-Region Data Residency, Failover &amp; Compliance Controls
                </h3>
                <p className="text-[11px] text-slate-400">
                  Configure ISO 27001 / SOC 2 Type II immutable logging and GDPR DPA retention posture.
                </p>
              </div>
              <button
                type="button"
                disabled={busyKey === 'audit-verify'}
                onClick={() => void handleVerifyAuditChain()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-bold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
              >
                <Lock className="h-3.5 w-3.5" />
                <span>
                  {busyKey === 'audit-verify' ? 'Verifying...' : 'Verify SHA-256 Audit Chain'}
                </span>
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-xs text-slate-300">
                Primary Control Region
                <select
                  value={complianceForm.primaryRegion}
                  onChange={(e) =>
                    setComplianceForm({
                      ...complianceForm,
                      primaryRegion: e.target.value as DataResidencyRegionDto,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                >
                  {RESIDENCY_REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-slate-300">
                Cross-Region DR Failover
                <select
                  value={complianceForm.failoverRegion}
                  onChange={(e) =>
                    setComplianceForm({
                      ...complianceForm,
                      failoverRegion: e.target.value as DataResidencyRegionDto,
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs text-white"
                >
                  {RESIDENCY_REGIONS.map((r) => (
                    <option key={r} value={r}>
                      {r}
                    </option>
                  ))}
                </select>
              </label>
              <label className="text-xs text-slate-300">
                Audit Retention (Days)
                <input
                  type="number"
                  min="30"
                  max="3650"
                  value={complianceForm.auditRetentionDays}
                  onChange={(e) =>
                    setComplianceForm({ ...complianceForm, auditRetentionDays: e.target.value })
                  }
                  className="mt-1 w-full rounded-lg border border-slate-700 bg-[#060a14] px-3 py-2 text-xs font-mono text-white"
                />
              </label>
            </div>

            <div className="flex flex-wrap gap-5 text-xs text-slate-300">
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={complianceForm.gdprDpaAccepted}
                  onChange={(e) =>
                    setComplianceForm({ ...complianceForm, gdprDpaAccepted: e.target.checked })
                  }
                  className="h-4 w-4 accent-cyan-500"
                />
                <span>GDPR DPA Active</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={complianceForm.iso27001ControlsActive}
                  onChange={(e) =>
                    setComplianceForm({
                      ...complianceForm,
                      iso27001ControlsActive: e.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-cyan-500"
                />
                <span>ISO 27001 Annex A Logging</span>
              </label>
              <label className="inline-flex items-center gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={complianceForm.soc2Type2LoggingActive}
                  onChange={(e) =>
                    setComplianceForm({
                      ...complianceForm,
                      soc2Type2LoggingActive: e.target.checked,
                    })
                  }
                  className="h-4 w-4 accent-cyan-500"
                />
                <span>SOC 2 Type II Audit Trail</span>
              </label>
            </div>

            <button
              type="submit"
              disabled={busyKey === 'compliance-save'}
              className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400 cursor-pointer"
            >
              {busyKey === 'compliance-save' ? 'Saving...' : 'Save Compliance & Failover Posture'}
            </button>
          </form>

          {/* Hash-Chained Ledger Table */}
          <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-5">
            <h3 className="text-sm font-bold text-white mb-3">
              Tamper-Evident SHA-256 Hash-Chained Audit Ledger ({overview.auditLedger.length})
            </h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-slate-800 text-slate-400">
                  <tr>
                    <th className="py-2 pr-3 font-semibold">Seq</th>
                    <th className="py-2 pr-4 font-semibold">Timestamp</th>
                    <th className="py-2 pr-4 font-semibold">Actor</th>
                    <th className="py-2 pr-4 font-semibold">Category &amp; Action</th>
                    <th className="py-2 pr-4 font-semibold">Detail</th>
                    <th className="py-2 font-semibold">SHA-256 Block Hash</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {[...overview.auditLedger].reverse().slice(0, 40).map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-900/40">
                      <td className="py-2.5 pr-3 font-mono text-slate-400">#{entry.seq}</td>
                      <td className="py-2.5 pr-4 font-mono text-[11px] text-slate-400 whitespace-nowrap">
                        {new Date(entry.timestamp).toLocaleString()}
                      </td>
                      <td className="py-2.5 pr-4 font-semibold text-white whitespace-nowrap">
                        {entry.actor}
                      </td>
                      <td className="py-2.5 pr-4">
                        <span className="text-cyan-300 font-semibold">{entry.category}</span>
                        <div className="text-slate-200">{entry.action}</div>
                      </td>
                      <td className="py-2.5 pr-4 text-slate-400">{entry.detail}</td>
                      <td className="py-2.5 font-mono text-[10px] text-emerald-300">
                        {entry.entryHash.slice(0, 18)}...
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

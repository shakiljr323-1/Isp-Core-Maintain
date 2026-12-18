import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  CheckCircle2,
  GitBranch,
  Layers,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Sliders,
  Trash2,
} from 'lucide-react';
import { masterOwnerApi } from '../api/client';
import {
  ApprovalChainRoleKey,
  ApprovalChainStepConfig,
  TenantCoreModuleKey,
  TenantLicensingProfile,
  TenantOrganization,
} from '../types';

interface MasterTenantLicensingBuilderProps {
  token: string;
  tenants: TenantOrganization[];
  activeTenantId: string;
  selectedTenantId: string;
  onSelectTenant: (tenantId: string) => void;
  onSaved: () => void;
  onNotify: (msg: string) => void;
}

const MODULE_ORDER: TenantCoreModuleKey[] = [
  'networkOss',
  'coreBngZoneMapping',
  'autoBilling',
  'resellerPortal',
  'fttxGisMap',
  'expressMigrationWizard',
  'ottVoucherAddons',
  'hotspotVoucherEngine',
  'whatsappQrOmnichannel',
  'installationWorkflow',
  'hrWebAttendance',
  'abxBiometricAttendance',
  'cbasSequentialApproval',
  'submarineCableMonitor',
];

const FALLBACK_CATALOG: Record<TenantCoreModuleKey, { label: string; monthlyBdt: number; desc: string }> = {
  networkOss: {
    label: 'Network OSS (OLT / TR-069 / PPPoE)',
    monthlyBdt: 12000,
    desc: 'Multi-MikroTik PPPoE sync, Juniper BNG/BGP telemetry, OLT optical polling & TR-069 CPE control.',
  },
  coreBngZoneMapping: {
    label: 'Core BNG / NAS & Manual Zone Mapping',
    monthlyBdt: 5500,
    desc: 'Central Core BNG (Juniper/MikroTik/Huawei/Cisco), VLAN/PPPoE Service Zone Builder & WireGuard+RADIUS scripts.',
  },
  autoBilling: {
    label: 'Auto-Billing, SSLCommerz & MFS Sync',
    monthlyBdt: 8000,
    desc: 'Automated billing cycles, bKash/Nagad/SSLCommerz Zero-TrxID reconciliation, Finance P&L & Mushak 6.3 VAT.',
  },
  resellerPortal: {
    label: 'MAC / POP Reseller Portal & Wallets',
    monthlyBdt: 7500,
    desc: 'Isolated zone resellers, prepaid/overdraft wallets, commission splits & micro-ISP storefront.',
  },
  fttxGisMap: {
    label: 'Keyless FTTx GIS Plant & OTDR Map',
    monthlyBdt: 6500,
    desc: '100% keyless Esri/OSM dark NOC map, GPS drop-pin nearest splitter auto-match & OTDR/RFTS fault locator.',
  },
  expressMigrationWizard: {
    label: '1-Hour Express Migration Wizard',
    monthlyBdt: 4000,
    desc: 'Parallel Run dual-portal verification, 1-Click Delta Sync engine & Instant Rollback to legacy RADIUS.',
  },
  ottVoucherAddons: {
    label: 'OTT Add-Ons (Chorki, Bongo, Toffee, Bioscope+)',
    monthlyBdt: 3500,
    desc: 'Automated OTT bundle voucher issuance triggered automatically on subscriber package renewal.',
  },
  hotspotVoucherEngine: {
    label: 'Hotspot Voucher & Bandwidth Ledger',
    monthlyBdt: 3500,
    desc: 'Wi-Fi Hotspot card batches, BTRC compliance exports & upstream bandwidth buy/sell capacity ledger.',
  },
  whatsappQrOmnichannel: {
    label: 'Omnichannel (WhatsApp QR, Telegram & Voice)',
    monthlyBdt: 4500,
    desc: 'WhatsApp Business templates & linked-device QR bridge, Telegram Bot alerts & BD voice campaigns.',
  },
  installationWorkflow: {
    label: 'Physical & Logical Installation Workflow',
    monthlyBdt: 5000,
    desc: 'Field fiber drop/pole/splitter GPS sign-off + NOC MikroTik/VLAN/ONU provisioning pipeline.',
  },
  hrWebAttendance: {
    label: 'HR Payroll, Leave & Mobile GPS WebAttendance',
    monthlyBdt: 5500,
    desc: 'Mobile WebAuthn/GPS check-in/out, live employee GPS tracking map, daily work logs & leave approvals.',
  },
  abxBiometricAttendance: {
    label: 'ABX Biometric Push (ZKTeco / Hikvision ADMS)',
    monthlyBdt: 6500,
    desc: 'Real-time fingerprint/face terminal ADMS push sync integrated into attendance & HR payroll.',
  },
  cbasSequentialApproval: {
    label: 'CBAS Accounting & Serial Approval Engine',
    monthlyBdt: 9500,
    desc: 'Bill Entry, General/Cash/Conveyance requisitions, employee ledger & strict System Admin -> Accounts -> DGM lock.',
  },
  submarineCableMonitor: {
    label: 'Submarine Cable Map & MNC Carrier Suite (Extra)',
    monthlyBdt: 35000,
    desc: 'Global subsea CLS/repeater COTDR fault map, consortium MIU/IRU DWDM ledger, wet-to-dry BGP failover & multi-currency MNC portal.',
  },
};

const ROLE_OPTIONS: { value: ApprovalChainRoleKey; label: string }[] = [
  { value: 'pop_manager', label: 'POP / Area Manager' },
  { value: 'system_admin', label: 'System Admin' },
  { value: 'accounts', label: 'Accounts & Audit' },
  { value: 'finance_controller', label: 'Finance Controller' },
  { value: 'dgm', label: 'DGM (Executive)' },
  { value: 'head_ops', label: 'Head of Operations' },
];

const APPROVAL_PRESETS: { name: string; subtitle: string; steps: ApprovalChainStepConfig[] }[] = [
  {
    name: 'Standard 3-Tier ISP',
    subtitle: 'System Admin -> Accounts -> DGM',
    steps: [
      {
        stepOrder: 1,
        roleKey: 'system_admin',
        label: 'System Admin',
        description: 'Verifies technical validity, installation proofs & field work logs.',
        required: true,
        canAdjustAmount: false,
        canOverride: false,
      },
      {
        stepOrder: 2,
        roleKey: 'accounts',
        label: 'Accounts',
        description: 'Audits vouchers/receipts, adjusts approved BDT & verifies advance balance.',
        required: true,
        canAdjustAmount: true,
        canOverride: false,
      },
      {
        stepOrder: 3,
        roleKey: 'dgm',
        label: 'DGM',
        description: 'Final executive disbursement sign-off with bulk & emergency override.',
        required: true,
        canAdjustAmount: true,
        canOverride: true,
      },
    ],
  },
  {
    name: 'Enterprise 4-Tier Carrier',
    subtitle: 'POP Manager -> System Admin -> Accounts -> DGM',
    steps: [
      {
        stepOrder: 1,
        roleKey: 'pop_manager',
        label: 'POP Manager',
        description: 'Confirms local POP field receipt & fiber drop verification.',
        required: true,
        canAdjustAmount: false,
        canOverride: false,
      },
      {
        stepOrder: 2,
        roleKey: 'system_admin',
        label: 'System Admin',
        description: 'Technical audit of OLT/MikroTik logs and installation sign-off.',
        required: true,
        canAdjustAmount: false,
        canOverride: false,
      },
      {
        stepOrder: 3,
        roleKey: 'accounts',
        label: 'Accounts',
        description: 'Voucher verification, advance reconciliation & budget check.',
        required: true,
        canAdjustAmount: true,
        canOverride: false,
      },
      {
        stepOrder: 4,
        roleKey: 'dgm',
        label: 'DGM',
        description: 'Final OPEX executive sign-off & emergency override authority.',
        required: true,
        canAdjustAmount: true,
        canOverride: true,
      },
    ],
  },
  {
    name: 'Lean 2-Tier Fast Track',
    subtitle: 'System Admin -> DGM',
    steps: [
      {
        stepOrder: 1,
        roleKey: 'system_admin',
        label: 'System Admin',
        description: 'Combined technical & voucher pre-verification for lean ISPs.',
        required: true,
        canAdjustAmount: true,
        canOverride: false,
      },
      {
        stepOrder: 2,
        roleKey: 'dgm',
        label: 'DGM',
        description: 'Final executive approval & immediate payout authorization.',
        required: true,
        canAdjustAmount: true,
        canOverride: true,
      },
    ],
  },
];

function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-BD')}`;
}

export const MasterTenantLicensingBuilder: React.FC<MasterTenantLicensingBuilderProps> = ({
  token,
  tenants,
  activeTenantId,
  selectedTenantId,
  onSelectTenant,
  onSaved,
  onNotify,
}) => {
  const [catalog, setCatalog] = useState<
    Record<TenantCoreModuleKey, { label: string; monthlyBdt: number; desc: string }>
  >(FALLBACK_CATALOG);
  const [profiles, setProfiles] = useState<Record<string, TenantLicensingProfile>>({});
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Editable draft for the currently selected tenant
  const [draftModules, setDraftModules] = useState<Record<TenantCoreModuleKey, boolean>>({
    networkOss: true,
    coreBngZoneMapping: true,
    autoBilling: true,
    resellerPortal: true,
    fttxGisMap: true,
    expressMigrationWizard: true,
    ottVoucherAddons: true,
    hotspotVoucherEngine: true,
    whatsappQrOmnichannel: true,
    installationWorkflow: true,
    hrWebAttendance: true,
    abxBiometricAttendance: true,
    cbasSequentialApproval: true,
    submarineCableMonitor: false,
  });
  const [draftChain, setDraftChain] = useState<ApprovalChainStepConfig[]>(APPROVAL_PRESETS[0].steps);
  const [syncMonthlyFee, setSyncMonthlyFee] = useState(true);

  const effectiveTenantId = selectedTenantId || activeTenantId || tenants[0]?.id || '';
  const selectedTenant = useMemo(
    () => tenants.find((t) => t.id === effectiveTenantId) || tenants[0] || null,
    [tenants, effectiveTenantId]
  );

  const loadLicensing = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await masterOwnerApi.getTenantLicensing(token);
      if (res.moduleCatalog) {
        setCatalog(res.moduleCatalog);
      }
      setProfiles(res.profiles || {});
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load tenant licensing profiles.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    void loadLicensing();
  }, [loadLicensing]);

  // Sync draft whenever selected tenant or loaded profiles change
  useEffect(() => {
    if (!effectiveTenantId) return;
    const profile = profiles[effectiveTenantId];
    if (profile) {
      setDraftModules({ ...profile.modules });
      setDraftChain(
        profile.approvalChain.length > 0
          ? profile.approvalChain.map((s, idx) => ({ ...s, stepOrder: idx + 1 }))
          : APPROVAL_PRESETS[0].steps
      );
    }
  }, [effectiveTenantId, profiles]);

  const calculatedMonthlyBdt = useMemo(() => {
    return MODULE_ORDER.reduce(
      (sum, key) => sum + (draftModules[key] ? catalog[key]?.monthlyBdt || 0 : 0),
      0
    );
  }, [draftModules, catalog]);

  const enabledCount = useMemo(
    () => MODULE_ORDER.filter((key) => draftModules[key]).length,
    [draftModules]
  );

  const applyModulePreset = (preset: 'full' | 'gis' | 'reseller' | 'erp' | 'carrier') => {
    if (preset === 'full') {
      setDraftModules({
        networkOss: true,
        coreBngZoneMapping: true,
        autoBilling: true,
        resellerPortal: true,
        fttxGisMap: true,
        expressMigrationWizard: true,
        ottVoucherAddons: true,
        hotspotVoucherEngine: true,
        whatsappQrOmnichannel: true,
        installationWorkflow: true,
        hrWebAttendance: true,
        abxBiometricAttendance: true,
        cbasSequentialApproval: true,
        submarineCableMonitor: false,
      });
    } else if (preset === 'carrier') {
      setDraftModules({
        networkOss: true,
        coreBngZoneMapping: true,
        autoBilling: true,
        resellerPortal: false,
        fttxGisMap: true,
        expressMigrationWizard: true,
        ottVoucherAddons: false,
        hotspotVoucherEngine: true,
        whatsappQrOmnichannel: true,
        installationWorkflow: true,
        hrWebAttendance: true,
        abxBiometricAttendance: false,
        cbasSequentialApproval: true,
        submarineCableMonitor: true,
      });
    } else if (preset === 'gis') {
      setDraftModules({
        networkOss: true,
        coreBngZoneMapping: true,
        autoBilling: false,
        resellerPortal: false,
        fttxGisMap: true,
        expressMigrationWizard: false,
        ottVoucherAddons: false,
        hotspotVoucherEngine: false,
        whatsappQrOmnichannel: false,
        installationWorkflow: true,
        hrWebAttendance: false,
        abxBiometricAttendance: false,
        cbasSequentialApproval: false,
        submarineCableMonitor: false,
      });
    } else if (preset === 'reseller') {
      setDraftModules({
        networkOss: true,
        coreBngZoneMapping: true,
        autoBilling: true,
        resellerPortal: true,
        fttxGisMap: false,
        expressMigrationWizard: true,
        ottVoucherAddons: true,
        hotspotVoucherEngine: true,
        whatsappQrOmnichannel: true,
        installationWorkflow: false,
        hrWebAttendance: false,
        abxBiometricAttendance: false,
        cbasSequentialApproval: false,
        submarineCableMonitor: false,
      });
    } else {
      setDraftModules({
        networkOss: false,
        coreBngZoneMapping: false,
        autoBilling: false,
        resellerPortal: false,
        fttxGisMap: false,
        expressMigrationWizard: false,
        ottVoucherAddons: false,
        hotspotVoucherEngine: false,
        whatsappQrOmnichannel: false,
        installationWorkflow: true,
        hrWebAttendance: true,
        abxBiometricAttendance: true,
        cbasSequentialApproval: true,
        submarineCableMonitor: false,
      });
    }
  };

  const handleToggleModule = (key: TenantCoreModuleKey) => {
    setDraftModules((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleMoveStep = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= draftChain.length) return;
    setDraftChain((prev) => {
      const next = [...prev];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next.map((s, idx) => ({ ...s, stepOrder: idx + 1 }));
    });
  };

  const handleRemoveStep = (index: number) => {
    if (draftChain.length <= 1) return;
    setDraftChain((prev) =>
      prev.filter((_, idx) => idx !== index).map((s, idx) => ({ ...s, stepOrder: idx + 1 }))
    );
  };

  const handleAddStep = () => {
    if (draftChain.length >= 6) return;
    const usedRoles = new Set(draftChain.map((s) => s.roleKey));
    const candidate = ROLE_OPTIONS.find((r) => !usedRoles.has(r.value)) || ROLE_OPTIONS[0];
    setDraftChain((prev) => [
      ...prev,
      {
        stepOrder: prev.length + 1,
        roleKey: candidate.value,
        label: candidate.label,
        description: 'Sequential verification and sign-off checkpoint.',
        required: true,
        canAdjustAmount: candidate.value === 'accounts' || candidate.value === 'finance_controller',
        canOverride: candidate.value === 'dgm' || candidate.value === 'head_ops',
      },
    ]);
  };

  const handleUpdateStep = (index: number, patch: Partial<ApprovalChainStepConfig>) => {
    setDraftChain((prev) =>
      prev.map((step, idx) => (idx === index ? { ...step, ...patch } : step))
    );
  };

  const handleSave = async () => {
    if (!selectedTenant) return;
    setSaving(true);
    setError(null);
    try {
      const normalizedChain = draftChain.map((s, idx) => ({
        ...s,
        stepOrder: idx + 1,
        label: s.label.trim() || `Tier ${idx + 1}`,
      }));
      const res = await masterOwnerApi.updateTenantLicensing(token, selectedTenant.id, {
        modules: draftModules,
        approvalChain: normalizedChain,
        syncMonthlyFee,
      });
      setProfiles((prev) => ({ ...prev, [selectedTenant.id]: res.profile }));
      onNotify(
        res.message ||
          `Saved ${selectedTenant.companyName} modules (${formatBdt(calculatedMonthlyBdt)}/mo) & ${normalizedChain.length}-tier approval chain.`
      );
      onSaved();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save licensing configuration.');
    } finally {
      setSaving(false);
    }
  };

  if (!selectedTenant) return null;

  return (
    <div
      id="master-licensing-switchboard"
      className="rounded-2xl border border-amber-500/30 bg-[#0c1322] p-5 shadow-xl"
    >
      {/* Header & Tenant Picker */}
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
        <div>
          <div className="inline-flex items-center gap-2 rounded-md border border-amber-500/30 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300">
            <Sliders className="h-3.5 w-3.5" />
            <span>Per-Tenant Modular Licensing &amp; Approval Chain Builder</span>
          </div>
          <h3 className="mt-2 font-display text-lg font-bold text-white">
            Modular SaaS Switchboard &amp; Serial Approval Hierarchy
          </h3>
          <p className="mt-0.5 text-xs text-slate-400">
            Toggle individual OSS/BSS/ERP modules per client ISP to auto-calculate monthly billing, and configure
            their sequential approval tiers synced live to <span className="font-mono text-amber-300">/staff-erp</span>.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center gap-2 rounded-lg border border-slate-700 bg-[#070b14] px-3 py-1.5">
            <span className="text-[11px] font-medium text-slate-400">Target Tenant:</span>
            <select
              value={selectedTenant.id}
              onChange={(e) => onSelectTenant(e.target.value)}
              className="bg-transparent text-xs font-semibold text-white focus:outline-none"
            >
              {tenants.map((t) => (
                <option key={t.id} value={t.id} className="bg-slate-950 text-white">
                  {t.companyName} ({t.customDomain})
                  {t.id === activeTenantId ? ' • ACTIVE' : ''}
                </option>
              ))}
            </select>
          </div>
          <button
            type="button"
            onClick={() => void loadLicensing()}
            disabled={loading}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs font-medium text-slate-200 hover:border-slate-500 disabled:opacity-50"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>Reload</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="mt-4 rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
          {error}
        </div>
      )}

      {/* Main 2-Column Builder */}
      <div className="mt-5 grid gap-6 lg:grid-cols-12">
        {/* LEFT 7 COLS: 7-Module Toggle Switchboard */}
        <div className="space-y-4 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-cyan-400" />
              <h4 className="text-sm font-bold text-white">
                Module Entitlements ({enabledCount}/{MODULE_ORDER.length} Active)
              </h4>
            </div>
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: 'full', label: 'Full OSS+ERP' },
                  { id: 'carrier', label: 'Subsea + MNC Carrier' },
                  { id: 'gis', label: 'GIS + Install' },
                  { id: 'reseller', label: 'MAC Reseller' },
                  { id: 'erp', label: 'HR & CBAS ERP' },
                ] as const
              ).map((p) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => applyModulePreset(p.id)}
                  className="rounded-md border border-slate-700 bg-[#080d18] px-2 py-1 text-[11px] font-medium text-slate-300 hover:border-amber-500/50 hover:text-amber-200"
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            {MODULE_ORDER.map((key) => {
              const info = catalog[key] || FALLBACK_CATALOG[key];
              const enabled = Boolean(draftModules[key]);
              const isExtraAddon = key === 'submarineCableMonitor';
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => handleToggleModule(key)}
                  className={`group flex flex-col justify-between rounded-xl border p-3.5 text-left transition ${
                    enabled
                      ? isExtraAddon
                        ? 'border-cyan-400/55 bg-cyan-500/[0.08]'
                        : 'border-emerald-500/45 bg-emerald-500/[0.07]'
                      : 'border-slate-800 bg-[#080d18] opacity-75 hover:border-slate-700 hover:opacity-100'
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-xs font-bold text-white">{info.label}</span>
                      {isExtraAddon && (
                        <span className="rounded border border-cyan-500/40 bg-cyan-500/10 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-cyan-300">
                          EXTRA ADD-ON
                        </span>
                      )}
                    </div>
                    <span
                      className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition ${
                        enabled ? (isExtraAddon ? 'bg-cyan-500' : 'bg-emerald-500') : 'bg-slate-700'
                      }`}
                    >
                      <span
                        className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${
                          enabled ? 'translate-x-4.5' : 'translate-x-1'
                        }`}
                      />
                    </span>
                  </div>
                  <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">{info.desc}</p>
                  <div className="mt-2.5 flex items-center justify-between border-t border-slate-800/80 pt-2">
                    <span className="font-mono text-[11px] font-semibold tabular-nums text-amber-300">
                      {formatBdt(info.monthlyBdt)}/mo
                    </span>
                    <span
                      className={`text-[10px] font-bold uppercase tracking-wider ${
                        enabled
                          ? isExtraAddon
                            ? 'text-cyan-300'
                            : 'text-emerald-400'
                          : 'text-slate-500'
                      }`}
                    >
                      {enabled ? 'Licensed' : isExtraAddon ? 'Optional' : 'Disabled'}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Live Calculated Monthly & One-Time Lifetime License Billing Footer */}
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-[#070b14] p-4">
            <div>
              <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                Auto-Calculated License Quote ({selectedTenant.companyName})
              </div>
              <div className="mt-1 flex flex-wrap items-baseline gap-2.5">
                <span className="font-mono text-2xl font-extrabold tabular-nums text-amber-300">
                  {formatBdt(calculatedMonthlyBdt)}
                </span>
                <span className="text-xs text-slate-400">/ month</span>
                <span className="text-slate-600">·</span>
                <span className="font-mono text-xs font-bold tabular-nums text-emerald-300">
                  One-Time Lifetime: {formatBdt(calculatedMonthlyBdt * 24)}
                </span>
                <span className="text-[11px] text-slate-500">
                  (Current: {selectedTenant.billingCycle === 'Lifetime'
                    ? `${formatBdt(selectedTenant.lifetimeFeeBdt || selectedTenant.monthlyFeeBdt * 24)} Lifetime`
                    : `${formatBdt(selectedTenant.monthlyFeeBdt)}/mo`})
                </span>
              </div>
            </div>

            <label className="flex cursor-pointer items-center gap-2 rounded-lg border border-slate-800 bg-[#0d1424] px-3 py-2 text-xs text-slate-200">
              <input
                type="checkbox"
                checked={syncMonthlyFee}
                onChange={(e) => setSyncMonthlyFee(e.target.checked)}
                className="h-3.5 w-3.5 accent-amber-400"
              />
              <span>Auto-sync tenant BDT invoice</span>
            </label>
          </div>
        </div>

        {/* RIGHT 5 COLS: Customizable Sequential Approval Chain Builder */}
        <div className="flex flex-col justify-between space-y-4 rounded-xl border border-slate-800 bg-[#080d18] p-4 lg:col-span-5">
          <div className="space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <GitBranch className="h-4 w-4 text-amber-400" />
                <h4 className="text-sm font-bold text-white">Sequential Approval Chain</h4>
              </div>
              <button
                type="button"
                onClick={handleAddStep}
                disabled={draftChain.length >= 6}
                className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-300 hover:bg-cyan-500/20 disabled:opacity-40"
              >
                <Plus className="h-3 w-3" />
                <span>Add Tier</span>
              </button>
            </div>

            {/* Quick Presets */}
            <div className="grid grid-cols-3 gap-1.5">
              {APPROVAL_PRESETS.map((preset) => (
                <button
                  key={preset.name}
                  type="button"
                  onClick={() => setDraftChain(preset.steps.map((s) => ({ ...s })))}
                  className="rounded-lg border border-slate-800 bg-[#0d1424] px-2 py-1.5 text-left transition hover:border-amber-500/50"
                >
                  <div className="truncate text-[11px] font-semibold text-white">{preset.name}</div>
                  <div className="truncate text-[10px] text-slate-400">{preset.subtitle}</div>
                </button>
              ))}
            </div>

            {/* Live Chain Preview */}
            <div className="rounded-lg border border-slate-800 bg-[#060a12] px-3 py-2.5">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                Active Serial Lock Flow
              </div>
              <div className="mt-1.5 flex flex-wrap items-center gap-1.5">
                {draftChain.map((step, idx) => (
                  <React.Fragment key={`${step.roleKey}-${idx}`}>
                    <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/35 bg-amber-500/10 px-2 py-0.5 text-[11px] font-semibold text-amber-200">
                      <span className="font-mono text-[10px] text-amber-400">{idx + 1}.</span>
                      <span>{step.label}</span>
                    </span>
                    {idx < draftChain.length - 1 && (
                      <ArrowRight className="h-3 w-3 text-slate-600" />
                    )}
                  </React.Fragment>
                ))}
              </div>
            </div>

            {/* Step Editor List */}
            <div className="max-h-[360px] space-y-2 overflow-y-auto pr-1">
              {draftChain.map((step, idx) => (
                <div
                  key={`${step.roleKey}-${idx}`}
                  className="rounded-lg border border-slate-800 bg-[#0d1424] p-3"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="flex h-5 w-5 items-center justify-center rounded-md bg-amber-500/20 font-mono text-[11px] font-bold text-amber-300">
                        {idx + 1}
                      </span>
                      <select
                        value={step.roleKey}
                        onChange={(e) => {
                          const roleKey = e.target.value as ApprovalChainRoleKey;
                          const matched = ROLE_OPTIONS.find((r) => r.value === roleKey);
                          handleUpdateStep(idx, {
                            roleKey,
                            label: matched ? matched.label : step.label,
                          });
                        }}
                        className="rounded border border-slate-700 bg-[#070b14] px-2 py-1 text-xs font-semibold text-white focus:border-amber-400 focus:outline-none"
                      >
                        {ROLE_OPTIONS.map((r) => (
                          <option key={r.value} value={r.value}>
                            {r.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => handleMoveStep(idx, -1)}
                        disabled={idx === 0}
                        title="Move tier up"
                        className="rounded border border-slate-700 p-1 text-slate-400 hover:text-white disabled:opacity-30"
                      >
                        <ArrowUp className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleMoveStep(idx, 1)}
                        disabled={idx === draftChain.length - 1}
                        title="Move tier down"
                        className="rounded border border-slate-700 p-1 text-slate-400 hover:text-white disabled:opacity-30"
                      >
                        <ArrowDown className="h-3 w-3" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRemoveStep(idx)}
                        disabled={draftChain.length <= 1}
                        title="Remove tier"
                        className="rounded border border-rose-500/30 p-1 text-rose-400 hover:bg-rose-500/15 disabled:opacity-30"
                      >
                        <Trash2 className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    <input
                      type="text"
                      value={step.label}
                      onChange={(e) => handleUpdateStep(idx, { label: e.target.value })}
                      placeholder="Display label (e.g. Accounts)"
                      className="rounded border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-white placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                    <input
                      type="text"
                      value={step.description}
                      onChange={(e) => handleUpdateStep(idx, { description: e.target.value })}
                      placeholder="Role verification responsibility"
                      className="rounded border border-slate-700 bg-[#070b14] px-2.5 py-1.5 text-xs text-slate-200 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>

                  <div className="mt-2 flex flex-wrap items-center gap-3 text-[11px] text-slate-300">
                    <label className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={Boolean(step.canAdjustAmount)}
                        onChange={(e) => handleUpdateStep(idx, { canAdjustAmount: e.target.checked })}
                        className="h-3.5 w-3.5 accent-cyan-400"
                      />
                      <span>Voucher Amount Audit</span>
                    </label>
                    <label className="flex cursor-pointer items-center gap-1.5">
                      <input
                        type="checkbox"
                        checked={Boolean(step.canOverride)}
                        onChange={(e) => handleUpdateStep(idx, { canOverride: e.target.checked })}
                        className="h-3.5 w-3.5 accent-amber-400"
                      />
                      <span>Emergency Override</span>
                    </label>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* Save Button */}
          <div className="border-t border-slate-800 pt-3">
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-400 disabled:opacity-50"
            >
              {saving ? (
                <>
                  <RefreshCw className="h-4 w-4 animate-spin" />
                  <span>Saving Tenant Modules &amp; Approval Chain...</span>
                </>
              ) : (
                <>
                  <Save className="h-4 w-4" />
                  <span>
                    Save {selectedTenant.companyName} Licensing &amp; Sync ({draftChain.length} Tiers)
                  </span>
                </>
              )}
            </button>
            <div className="mt-2 flex items-center justify-center gap-1.5 text-[11px] text-slate-400">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>
                {selectedTenant.id === activeTenantId
                  ? 'Active tenant: changes immediately update /staff-erp approval chain'
                  : 'Profile stored per-tenant; activates when this tenant is live'}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

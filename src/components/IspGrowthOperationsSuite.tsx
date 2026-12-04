import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Activity,
  Calculator,
  Check,
  CheckCircle2,
  Clock,
  Gift,
  Power,
  Printer,
  QrCode,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldAlert,
  Sliders,
  Trash2,
  TrendingUp,
  Users,
  Zap,
} from 'lucide-react';
import { ispApi, masterOwnerApi } from '../api/client';
import {
  ClientReferralRecord,
  FeatureFlagKey,
  FeatureFlagsConfig,
  NocHandoverLog,
  NocShiftEntry,
  OltDevice,
  OpticalSplitter,
  PopExpansionScenario,
  PopStation,
  PortalRole,
  SlaCompensationEvent,
  Subscriber,
  TurboBoostRequest,
} from '../types';

// ============================================================================
// DETERMINISTIC SVG QR MATRIX GENERATOR (ZERO EXTERNAL REQUESTS)
// ============================================================================
const DeterministicQrSvg: React.FC<{ value: string; size?: number }> = ({ value, size = 84 }) => {
  const grid = useMemo(() => {
    const dim = 21;
    const cells: boolean[][] = Array.from({ length: dim }, () => Array(dim).fill(false));
    const drawFinder = (r0: number, c0: number) => {
      for (let r = 0; r < 7; r++) {
        for (let c = 0; c < 7; c++) {
          const border = r === 0 || r === 6 || c === 0 || c === 6;
          const center = r >= 2 && r <= 4 && c >= 2 && c <= 4;
          cells[r0 + r][c0 + c] = border || center;
        }
      }
    };
    drawFinder(0, 0);
    drawFinder(0, dim - 7);
    drawFinder(dim - 7, 0);

    // Deterministic data modules from string hash
    let hash = 2166136261;
    for (let i = 0; i < value.length; i++) {
      hash ^= value.charCodeAt(i);
      hash = Math.imul(hash, 16777619);
    }
    for (let r = 0; r < dim; r++) {
      for (let c = 0; c < dim; c++) {
        const inFinder =
          (r < 8 && c < 8) || (r < 8 && c >= dim - 8) || (r >= dim - 8 && c < 8);
        if (inFinder) continue;
        if (r === 6 || c === 6) {
          cells[r][c] = (r + c) % 2 === 0;
          continue;
        }
        hash = Math.imul(hash ^ (r * 31 + c * 17), 2246822519);
        cells[r][c] = ((hash >>> 16) & 1) === 1;
      }
    }
    return cells;
  }, [value]);

  const cellSize = size / 21;
  return (
    <svg
      width={size}
      height={size}
      viewBox={`0 0 ${size} ${size}`}
      className="rounded bg-white p-1.5"
      role="img"
      aria-label={`QR Code for ${value}`}
    >
      <rect width={size} height={size} fill="#ffffff" />
      {grid.map((row, r) =>
        row.map((on, c) =>
          on ? (
            <rect
              key={`${r}-${c}`}
              x={c * cellSize}
              y={r * cellSize}
              width={cellSize + 0.15}
              height={cellSize + 0.15}
              fill="#0f172a"
            />
          ) : null
        )
      )}
    </svg>
  );
};

// ============================================================================
// FEATURE FLAG METADATA (MANUAL ON/OFF SWITCHBOARD)
// ============================================================================
export const FEATURE_FLAG_ITEMS: Array<{
  key: FeatureFlagKey;
  label: string;
  scope: string;
  desc: string;
}> = [
  {
    key: 'slaCompensatorEnabled',
    label: 'Fiber-Cut SLA Credit & Validity Compensator',
    scope: 'Head Ops · System Engr · NOC',
    desc: 'Auto-extend billing validity days & calculate corporate SLA credits after trunk outages.',
  },
  {
    key: 'qrAssetTagsEnabled',
    label: 'QR Code ONU / TJ-Box Asset Tags & Scan Lookup',
    scope: 'Field Engineer · NOC · System Engr',
    desc: 'Generate printable QR stickers for TJ-Boxes, OLTs & ONUs with instant optical lookup.',
  },
  {
    key: 'nocShiftHandoverEnabled',
    label: '24/7 NOC Shift Roster & Incident Handover Log',
    scope: 'Head Ops · NOC · Field Engineer',
    desc: '3-shift duty roster, on-call contacts, and formal outgoing/incoming shift handover ack.',
  },
  {
    key: 'clientSelfDiagnosticsEnabled',
    label: 'Client Self-Diagnostic Line Troubleshooter',
    scope: 'Client Selfcare (/client)',
    desc: 'Lets subscribers select ONU LED status to check live Rx dBm/outage & auto-open tickets.',
  },
  {
    key: 'clientReferralRewardsEnabled',
    label: 'Client Smart Referral Rewards (৳150 Credit)',
    scope: 'Client Selfcare (/client) · Billing',
    desc: 'Personal referral codes for subscribers with admin-approved ৳150 invoice discounts.',
  },
  {
    key: 'clientTurboBoostEnabled',
    label: '24-Hour Turbo Speed Boost & Package Switcher',
    scope: 'Client Selfcare (/client) · NOC',
    desc: '1-click 24-hour bandwidth boost (50/100 Mbps) or next-month package upgrade scheduling.',
  },
  {
    key: 'expansionRoiSimulatorEnabled',
    label: 'New POP Investment & Expansion ROI Simulator',
    scope: 'Company Owner · Head of Operations',
    desc: 'CapEx/OpEx break-even subscriber calculator & 12/24-month net profit projections.',
  },
  {
    key: 'ddosBgpShieldEnabled',
    label: 'Automated DDoS & BGP Blackhole (RTBH) Shield',
    scope: 'Head Ops · System Engr · NOC',
    desc: 'Volumetric flood feed with 1-click BGP 65535:666 RTBH blackhole & MikroTik scrub CLI.',
  },
  {
    key: 'ipamCgnatManagerEnabled',
    label: 'IPv4/IPv6 IPAM & CGNAT Reverse-Trace Pool Manager',
    scope: 'Head Ops · System Engr · NOC',
    desc: 'APNIC /24 & IPv6 /48 allocation tracker plus instant Public-to-Private CGNAT trace.',
  },
  {
    key: 'iptvVoipMonitorEnabled',
    label: 'IPTV IGMPv3 Multicast & VoIP SIP Trunk Monitor',
    scope: 'Head Ops · System Engr · NOC',
    desc: 'Live HD multicast channel bitrate/loss monitoring, backup encoder switch & SIP MOS QoS.',
  },
  {
    key: 'popEnergyFuelEnabled',
    label: 'POP Solar / DG Diesel Fuel Telemetry & Carbon Tracker',
    scope: 'Head Ops · System Engr · NOC · Engineer',
    desc: 'Track POP solar kW, lithium battery backup hours, diesel fuel tanks, refuel logs & CO₂.',
  },
  {
    key: 'configDriftAuditorEnabled',
    label: 'MikroTik Golden Config Drift Auditor & Auto-Remediator',
    scope: 'Head Ops · System Engr · NOC',
    desc: 'Detect DNS/SSH/BGP RPKI security config drift across routers and remediate in 1 click.',
  },
  {
    key: 'publicShowcaseEnabled',
    label: 'Public SaaS Showcase & Live Pricing Page (/showcase)',
    scope: 'Public (Zero Login) · Master Owner',
    desc: 'Shareable National ISP product catalog, interactive ONU/POP pricing calculator & 7-day demo capture form.',
  },
  {
    key: 'saasSalesCrmEnabled',
    label: 'ISP Prospect CRM Pipeline & Commercial Proposal PDF',
    scope: 'Master Owner (/master-owner)',
    desc: 'Track National ISP prospects by pipeline stage and generate printable SaaS quotations & SLA agreements.',
  },
  {
    key: 'salesPitchBroadcasterEnabled',
    label: '1-Click WhatsApp / Email / LinkedIn Sales Pitch Kit',
    scope: 'Master Owner (/master-owner)',
    desc: 'Auto-personalized Bangla & English ISP sales pitches with live showcase link and pitch-sent counter.',
  },
  {
    key: 'perTenantModulesEnabled',
    label: 'Per-Tenant Plan-Wise Add-On Module Switchboard',
    scope: 'Master Owner (/master-owner)',
    desc: 'Independently enable or lock 8 high-value add-on modules (DDoS, IPAM, IPTV, Energy, Academy) per client ISP.',
  },
  {
    key: 'saasInvoicingGraceEnabled',
    label: 'Automated SaaS VAT Invoicing & Grace-Period Notices',
    scope: 'Master Owner (/master-owner)',
    desc: 'Generate 5% VAT subscription invoices, print tax bills, mark paid, and trigger grace renewal notices.',
  },
  {
    key: 'channelPartnersEnabled',
    label: 'Channel Sales & Affiliate Partner Commission Tracker',
    scope: 'Master Owner (/master-owner)',
    desc: 'Register ISP consultants with PRT referral codes, auto-calculate deal commissions, and log payouts.',
  },
  {
    key: 'clientOnboardingTrackerEnabled',
    label: 'New ISP Client 6-Step Go-Live Onboarding Tracker',
    scope: 'Master Owner (/master-owner)',
    desc: 'Track DNS/SSL, MikroTik API, OLT SNMP, CSV migration, staff training & go-live sign-off per ISP.',
  },
  {
    key: 'btrcCompliancePackEnabled',
    label: 'BTRC Monthly Compliance & District-Wise Report Pack',
    scope: 'Head Ops · System Engr',
    desc: 'Auto-compile district subscriber counts, corporate vs retail split, tariff tables, CSV & printable BTRC sheets.',
  },
  {
    key: 'otdrFaultLocatorEnabled',
    label: 'OTDR Fiber-Cut Fault Locator & Smart Field Dispatch',
    scope: 'Head Ops · System Engr · NOC · Engineer',
    desc: 'Correlate LOS optical clusters, pinpoint fiber break distance (m/km) + nearest TJ-Box & dispatch splicing crews.',
  },
  {
    key: 'bgpRpkiWatchdogEnabled',
    label: 'BGP RPKI / ROA & Prefix Hijack Watchdog',
    scope: 'Head Ops · System Engr · NOC',
    desc: 'Monitor APNIC ROA validity & IRR sync across IPv4/IPv6 prefixes with 1-click ROV Drop hijack mitigation.',
  },
  {
    key: 'oltFirmwareRolloutEnabled',
    label: 'OLT Bulk Firmware Rollout & Safe Maintenance Scheduler',
    scope: 'Head Ops · System Engr · NOC',
    desc: 'Schedule off-peak canary firmware rollouts across VSOL/BDCOM/Huawei OLTs with pre-backup checks & 1-click rollback.',
  },
  {
    key: 'franchiseSettlementEnabled',
    label: 'Franchise / Sub-ISP Revenue-Share & Credit-Limit Engine',
    scope: 'Head Ops · System Engr',
    desc: 'Automate district sub-ISP revenue splits, credit warnings/auto-lock & printable monthly settlement vouchers.',
  },
  {
    key: 'hardwareRmaTrackerEnabled',
    label: 'ONU / Router / SFP Serial Lifecycle & Vendor RMA Tracker',
    scope: 'Head Ops · System Engr · NOC · Engineer',
    desc: 'Track hardware serials, MACs, warranty expiry dates & vendor RMA ticket transitions from warehouse to field.',
  },
  {
    key: 'masterB2bSupportOverageEnabled',
    label: 'Master Owner B2B Tenant Support Desk & ONU Overage Billing',
    scope: 'Master Owner · Head Ops · System Engr',
    desc: 'Monitor ≥90% tenant ONU utilization, issue 1-click overage VAT invoices & handle B2B vendor escalation tickets.',
  },
];

// ============================================================================
// REUSABLE FEATURE TOGGLE PANEL + POP EXPANSION ROI SIMULATOR (OWNER & HEAD)
// ============================================================================
export const OwnerFeatureAndRoiPanel: React.FC<{
  token: string;
  mode: 'owner' | 'head';
  featureFlags: FeatureFlagsConfig;
  scenarios: PopExpansionScenario[];
  onFlagsUpdated: (flags: FeatureFlagsConfig) => void;
  onScenariosChanged: () => Promise<void>;
  onNotify: (msg: string) => void;
}> = ({ token, mode, featureFlags, scenarios, onFlagsUpdated, onScenariosChanged, onNotify }) => {
  const [togglingKey, setTogglingKey] = useState<FeatureFlagKey | null>(null);

  // ROI inputs
  const [popName, setPopName] = useState('Savar Bazar GPON Expansion POP');
  const [district, setDistrict] = useState('Dhaka');
  const [capexBdt, setCapexBdt] = useState(920000);
  const [monthlyOpexBdt, setMonthlyOpexBdt] = useState(155000);
  const [avgArpuBdt, setAvgArpuBdt] = useState(1050);
  const [targetSubs12m, setTargetSubs12m] = useState(340);
  const [savingRoi, setSavingRoi] = useState(false);

  const calc = useMemo(() => {
    const breakEvenSubscribers = Math.ceil(monthlyOpexBdt / Math.max(1, avgArpuBdt));
    const steadyMonthlyNet = targetSubs12m * avgArpuBdt - monthlyOpexBdt;
    const avgSubs12m = targetSubs12m * 0.62;
    const netProfit12mBdt = Math.round(avgSubs12m * avgArpuBdt * 12 - monthlyOpexBdt * 12 - capexBdt);
    const netProfit24mBdt = Math.round(netProfit12mBdt + steadyMonthlyNet * 12);
    const paybackMonths =
      steadyMonthlyNet > 0 ? Number((capexBdt / steadyMonthlyNet + 2.5).toFixed(1)) : 99;
    return { breakEvenSubscribers, steadyMonthlyNet, netProfit12mBdt, netProfit24mBdt, paybackMonths };
  }, [capexBdt, monthlyOpexBdt, avgArpuBdt, targetSubs12m]);

  const handleToggle = async (key: FeatureFlagKey) => {
    setTogglingKey(key);
    const nextVal = !featureFlags[key];
    try {
      const res =
        mode === 'owner'
          ? await masterOwnerApi.updateFeatureFlags(token, { [key]: nextVal })
          : await ispApi.updateFeatureFlags(token, { [key]: nextVal });
      onFlagsUpdated(res.featureFlags);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to update feature switch.');
    } finally {
      setTogglingKey(null);
    }
  };

  const handleSaveRoi = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!popName.trim()) return;
    setSavingRoi(true);
    try {
      const payload = {
        popProposedName: popName.trim(),
        district: district.trim() || 'Dhaka',
        capexBdt,
        monthlyOpexBdt,
        avgArpuBdt,
        targetSubscribers12m: targetSubs12m,
      };
      const res =
        mode === 'owner'
          ? await masterOwnerApi.saveRoiScenario(token, payload)
          : await ispApi.savePopRoiScenario(token, payload);
      onNotify(res.message);
      await onScenariosChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to save ROI scenario.');
    } finally {
      setSavingRoi(false);
    }
  };

  const handleDeleteScenario = async (id: string) => {
    if (mode !== 'head') return;
    try {
      const res = await ispApi.deletePopRoiScenario(token, id);
      onNotify(res.message);
      await onScenariosChanged();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to delete scenario.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Manual Feature Switches */}
      <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <Sliders className="h-4 w-4 text-cyan-400" />
              <span>Manual Module On / Off Switchboard</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Turn any module ON or OFF anytime. Disabled features immediately hide from UI portals and block backend API execution.
            </p>
          </div>
          <div className="text-xs text-slate-500">
            Last changed by <span className="text-slate-300">{featureFlags.updatedBy}</span>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
          {FEATURE_FLAG_ITEMS.map((item) => {
            const enabled = featureFlags[item.key];
            const busy = togglingKey === item.key;
            return (
              <div
                key={item.key}
                className="flex items-center justify-between gap-4 rounded-xl border border-slate-800/90 bg-slate-950/60 px-4 py-3.5"
              >
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-100">{item.label}</div>
                  <div className="mt-0.5 text-[11px] text-cyan-400/90">{item.scope}</div>
                  <p className="mt-1 text-[11px] text-slate-400">{item.desc}</p>
                </div>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => handleToggle(item.key)}
                  aria-pressed={enabled}
                  className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                    enabled
                      ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                      : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                  }`}
                >
                  <Power className="h-3.5 w-3.5" />
                  <span>{busy ? '...' : enabled ? 'ON' : 'OFF'}</span>
                </button>
              </div>
            );
          })}
        </div>
      </div>

      {/* Module 6: New POP Expansion & Investment ROI Simulator */}
      <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
              <TrendingUp className="h-4 w-4 text-amber-400" />
              <span>New POP Expansion & Investment ROI Simulator</span>
            </div>
            <p className="mt-1 text-xs text-slate-400">
              Model OLT, MikroTik, UPS, fiber backbone CapEx and monthly OpEx to project break-even subscribers and 24-month net profit.
            </p>
          </div>
          <span
            className={`font-mono text-xs font-semibold ${
              featureFlags.expansionRoiSimulatorEnabled ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {featureFlags.expansionRoiSimulatorEnabled ? 'Module Active' : 'Module Switched OFF'}
          </span>
        </div>

        {!featureFlags.expansionRoiSimulatorEnabled ? (
          <div className="mt-4 rounded-lg border border-slate-800 bg-slate-950/70 p-4 text-xs text-slate-400">
            This simulator is currently turned OFF above. Switch <strong className="text-slate-200">New POP Investment & Expansion ROI Simulator</strong> back ON to model and save expansion plans.
          </div>
        ) : (
          <div className="mt-5 space-y-6">
            <form onSubmit={handleSaveRoi} className="grid grid-cols-1 gap-4 md:grid-cols-12">
              <div className="md:col-span-4">
                <label className="block text-xs font-medium text-slate-400">Proposed POP Location</label>
                <input
                  type="text"
                  required
                  value={popName}
                  onChange={(e) => setPopName(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="md:col-span-2">
                <label className="block text-xs font-medium text-slate-400">District</label>
                <input
                  type="text"
                  value={district}
                  onChange={(e) => setDistrict(e.target.value)}
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-400">Initial CapEx (BDT)</label>
                <input
                  type="number"
                  min={50000}
                  step={10000}
                  value={capexBdt}
                  onChange={(e) => setCapexBdt(Number(e.target.value) || 0)}
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-400">Monthly OpEx (BDT)</label>
                <input
                  type="number"
                  min={10000}
                  step={5000}
                  value={monthlyOpexBdt}
                  onChange={(e) => setMonthlyOpexBdt(Number(e.target.value) || 0)}
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-400">Average ARPU / User (BDT)</label>
                <input
                  type="number"
                  min={300}
                  step={50}
                  value={avgArpuBdt}
                  onChange={(e) => setAvgArpuBdt(Number(e.target.value) || 300)}
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="md:col-span-3">
                <label className="block text-xs font-medium text-slate-400">Target Subscribers (Month 12)</label>
                <input
                  type="number"
                  min={20}
                  step={10}
                  value={targetSubs12m}
                  onChange={(e) => setTargetSubs12m(Number(e.target.value) || 20)}
                  className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 font-mono text-xs text-slate-100 tabular-nums focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="flex items-end md:col-span-6">
                <button
                  type="submit"
                  disabled={savingRoi}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-xs font-semibold text-white hover:bg-amber-500 disabled:opacity-50"
                >
                  <Calculator className="h-3.5 w-3.5" />
                  <span>{savingRoi ? 'Saving...' : 'Save POP Expansion Forecast'}</span>
                </button>
              </div>
            </form>

            {/* Live Calculated KPI Strip */}
            <div className="grid grid-cols-2 gap-4 border-t border-slate-800 pt-4 sm:grid-cols-4">
              <div>
                <div className="text-[11px] text-slate-500">Break-Even Subscribers</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-cyan-300 tabular-nums">
                  {calc.breakEvenSubscribers} lines
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">Estimated Payback</div>
                <div className="mt-0.5 font-mono text-lg font-bold text-amber-300 tabular-nums">
                  {calc.paybackMonths >= 99 ? 'Unprofitable' : `${calc.paybackMonths} months`}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">12-Month Net Profit</div>
                <div
                  className={`mt-0.5 font-mono text-lg font-bold tabular-nums ${
                    calc.netProfit12mBdt >= 0 ? 'text-emerald-300' : 'text-rose-400'
                  }`}
                >
                  ৳{calc.netProfit12mBdt.toLocaleString('en-BD')}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">24-Month Cumulative Net</div>
                <div
                  className={`mt-0.5 font-mono text-lg font-bold tabular-nums ${
                    calc.netProfit24mBdt >= 0 ? 'text-emerald-300' : 'text-rose-400'
                  }`}
                >
                  ৳{calc.netProfit24mBdt.toLocaleString('en-BD')}
                </div>
              </div>
            </div>

            {scenarios.length > 0 && (
              <div className="overflow-x-auto border-t border-slate-800 pt-4">
                <table className="w-full text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 text-[11px] text-slate-500">
                      <th className="py-2 pr-3 font-medium">Proposed POP</th>
                      <th className="py-2 pr-3 text-right font-medium">CapEx</th>
                      <th className="py-2 pr-3 text-right font-medium">Break-Even</th>
                      <th className="py-2 pr-3 text-right font-medium">Payback</th>
                      <th className="py-2 pr-3 text-right font-medium">24m Net Profit</th>
                      {mode === 'head' && <th className="py-2 text-right font-medium">Action</th>}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {scenarios.map((sc) => (
                      <tr key={sc.id} className="text-slate-300">
                        <td className="py-2.5 pr-3 font-medium text-slate-100">
                          {sc.popProposedName}
                          <div className="text-[11px] font-normal text-slate-500">
                            {sc.district} · {sc.targetSubscribers12m} target lines @ ৳{sc.avgArpuBdt}
                          </div>
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                          ৳{sc.capexBdt.toLocaleString('en-BD')}
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                          {sc.breakEvenSubscribers} lines
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono text-amber-300 tabular-nums">
                          {sc.paybackMonths} mo
                        </td>
                        <td className="py-2.5 pr-3 text-right font-mono font-semibold text-emerald-300 tabular-nums">
                          ৳{sc.netProfit24mBdt.toLocaleString('en-BD')}
                        </td>
                        {mode === 'head' && (
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => handleDeleteScenario(sc.id)}
                              className="rounded p-1 text-slate-500 hover:text-rose-400"
                              title="Delete scenario"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </td>
                        )}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// ============================================================================
// MAIN ISP GROWTH & OPERATIONS SUITE (HEAD OPS, SYSTEM ENGR, NOC, ENGINEER)
// ============================================================================
interface IspGrowthOperationsSuiteProps {
  token: string;
  activeRole: PortalRole;
  popStations: PopStation[];
  splitters: OpticalSplitter[];
  olts: OltDevice[];
  subscribers: Subscriber[];
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}

type GrowthTab = 'switches' | 'sla' | 'qr' | 'shifts' | 'client-ops' | 'roi';

export const IspGrowthOperationsSuite: React.FC<IspGrowthOperationsSuiteProps> = ({
  token,
  activeRole,
  popStations,
  splitters,
  olts,
  subscribers,
  onRefresh,
  onNotify,
}) => {
  const canManageFlags = activeRole === 'system' || activeRole === 'admin';
  const canUseRoi = activeRole === 'system';

  const [activeTab, setActiveTab] = useState<GrowthTab>(canManageFlags ? 'switches' : 'qr');
  const [loading, setLoading] = useState(true);
  const [flags, setFlags] = useState<FeatureFlagsConfig>({
    slaCompensatorEnabled: true,
    qrAssetTagsEnabled: true,
    nocShiftHandoverEnabled: true,
    clientSelfDiagnosticsEnabled: true,
    clientReferralRewardsEnabled: true,
    clientTurboBoostEnabled: true,
    expansionRoiSimulatorEnabled: true,
    ddosBgpShieldEnabled: true,
    ipamCgnatManagerEnabled: true,
    iptvVoipMonitorEnabled: true,
    popEnergyFuelEnabled: true,
    configDriftAuditorEnabled: true,
    publicShowcaseEnabled: true,
    saasSalesCrmEnabled: true,
    salesPitchBroadcasterEnabled: true,
    perTenantModulesEnabled: true,
    saasInvoicingGraceEnabled: true,
    channelPartnersEnabled: true,
    clientOnboardingTrackerEnabled: true,
    btrcCompliancePackEnabled: true,
    otdrFaultLocatorEnabled: true,
    bgpRpkiWatchdogEnabled: true,
    oltFirmwareRolloutEnabled: true,
    franchiseSettlementEnabled: true,
    hardwareRmaTrackerEnabled: true,
    masterB2bSupportOverageEnabled: true,
    updatedBy: 'Head of Operations',
    updatedAt: new Date().toISOString(),
  });
  const [slaCompensations, setSlaCompensations] = useState<SlaCompensationEvent[]>([]);
  const [shifts, setShifts] = useState<NocShiftEntry[]>([]);
  const [handovers, setHandovers] = useState<NocHandoverLog[]>([]);
  const [referrals, setReferrals] = useState<ClientReferralRecord[]>([]);
  const [turboBoosts, setTurboBoosts] = useState<TurboBoostRequest[]>([]);
  const [roiScenarios, setRoiScenarios] = useState<PopExpansionScenario[]>([]);

  // Module 1 SLA Form
  const [slaPopId, setSlaPopId] = useState(popStations[0]?.id || 'pop-mirpur-01');
  const [slaIncident, setSlaIncident] = useState('');
  const [slaHours, setSlaHours] = useState(3);
  const [slaDays, setSlaDays] = useState(1);
  const [slaCorpPct, setSlaCorpPct] = useState(5);
  const [applyingSla, setApplyingSla] = useState(false);

  // Module 2 QR Lookup
  const [qrInput, setQrInput] = useState('');
  const [qrLoading, setQrLoading] = useState(false);
  const [qrResult, setQrResult] = useState<{
    assetType: string;
    code: string;
    title: string;
    status: string;
    details: Array<{ label: string; value: string }>;
    connectedSubscribers: Array<{
      userId: string;
      fullName: string;
      onuRxDbm: number;
      opticalHealth: string;
      status: string;
    }>;
  } | null>(null);
  const [qrError, setQrError] = useState<string | null>(null);

  // Module 3 Shift Handover Form
  const [editingShiftId, setEditingShiftId] = useState<string | null>(null);
  const [shiftDraft, setShiftDraft] = useState<Partial<NocShiftEntry>>({});
  const [hFrom, setHFrom] = useState('Morning (08:00-16:00)');
  const [hTo, setHTo] = useState('Evening (16:00-00:00)');
  const [hTickets, setHTickets] = useState(1);
  const [hInstalls, setHInstalls] = useState(2);
  const [hBattery, setHBattery] = useState('All POP UPS Nominal');
  const [hNotes, setHNotes] = useState('');
  const [savingHandover, setSavingHandover] = useState(false);

  const loadData = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    try {
      const res = await ispApi.getGrowthOverview(token);
      setFlags(res.featureFlags);
      setSlaCompensations(res.slaCompensations || []);
      setShifts(res.nocShiftRoster || []);
      setHandovers(res.nocHandoverLogs || []);
      setReferrals(res.referralRecords || []);
      setTurboBoosts(res.turboBoostRequests || []);
      setRoiScenarios(res.expansionRoiScenarios || []);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to load Growth & Ops Suite.');
    } finally {
      setLoading(false);
    }
  }, [token, onNotify]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleToggleFlagQuick = async (key: FeatureFlagKey) => {
    try {
      const res = await ispApi.updateFeatureFlags(token, { [key]: !flags[key] });
      setFlags(res.featureFlags);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Toggle failed.');
    }
  };

  const handleApplySla = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!slaIncident.trim()) {
      onNotify('Enter the fiber-cut or outage incident title.');
      return;
    }
    setApplyingSla(true);
    try {
      const res = await ispApi.applySlaCompensation(token, {
        popId: slaPopId,
        incidentTitle: slaIncident.trim(),
        downtimeHours: slaHours,
        validityExtensionDays: slaDays,
        corporateCreditPct: slaCorpPct,
      });
      onNotify(res.message);
      setSlaIncident('');
      await Promise.all([loadData(), onRefresh()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'SLA compensation failed.');
    } finally {
      setApplyingSla(false);
    }
  };

  const handleQrLookup = async (codeToSearch: string) => {
    const clean = codeToSearch.trim();
    if (!clean) return;
    setQrInput(clean);
    setQrLoading(true);
    setQrError(null);
    try {
      const res = await ispApi.lookupQrAsset(token, clean);
      setQrResult(res);
    } catch (err) {
      setQrResult(null);
      setQrError(err instanceof Error ? err.message : 'Asset code not found.');
    } finally {
      setQrLoading(false);
    }
  };

  const handleSaveShiftEdit = async (id: string) => {
    try {
      const res = await ispApi.updateNocShift(token, id, shiftDraft);
      onNotify(res.message);
      setEditingShiftId(null);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update shift.');
    }
  };

  const handleCreateHandover = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!hNotes.trim()) {
      onNotify('Enter handover notes for the incoming shift.');
      return;
    }
    setSavingHandover(true);
    try {
      const res = await ispApi.createNocHandover(token, {
        fromShift: hFrom,
        toShift: hTo,
        openCriticalTickets: hTickets,
        lowBatteryPops: hBattery,
        pendingInstallsCount: hInstalls,
        handoverNotes: hNotes.trim(),
      });
      onNotify(res.message);
      setHNotes('');
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to log handover.');
    } finally {
      setSavingHandover(false);
    }
  };

  const handleAckHandover = async (id: string) => {
    try {
      const res = await ispApi.acknowledgeNocHandover(token, id);
      onNotify(res.message);
      await loadData();
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Acknowledge failed.');
    }
  };

  const handleCreditReferral = async (id: string) => {
    try {
      const res = await ispApi.creditClientReferral(token, id);
      onNotify(res.message);
      await Promise.all([loadData(), onRefresh()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Credit failed.');
    }
  };

  const handleRevertBoost = async (id: string) => {
    try {
      const res = await ispApi.revertTurboBoost(token, id);
      onNotify(res.message);
      await Promise.all([loadData(), onRefresh()]);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Revert failed.');
    }
  };

  const activeCount = FEATURE_FLAG_ITEMS.filter((i) => flags[i.key]).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="no-print flex flex-wrap items-end justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
            <Sliders className="h-4 w-4" />
            <span>Modular ISP Operations & Client Growth Controls</span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            Smart Ops, QR Assets, Shift Roster & Manual Feature Switches
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span className="tabular-nums">{activeCount} / {FEATURE_FLAG_ITEMS.length} Modules Enabled</span>
            <span aria-hidden="true">·</span>
            <span>Manual ON/OFF control synced across Staff & Client portals</span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => void loadData()}
          className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          Sync State
        </button>
      </div>

      {/* Sub-Tabs */}
      <div className="no-print flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-[#0b1222] p-1.5">
        {canManageFlags && (
          <button
            type="button"
            onClick={() => setActiveTab('switches')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'switches' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            Manual On/Off Switches
          </button>
        )}
        {(activeRole === 'system' || activeRole === 'admin' || activeRole === 'noc') && (
          <button
            type="button"
            onClick={() => setActiveTab('sla')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'sla' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <ShieldAlert className="h-3.5 w-3.5" />
            SLA Credit Compensator {!flags.slaCompensatorEnabled && '(OFF)'}
          </button>
        )}
        <button
          type="button"
          onClick={() => setActiveTab('qr')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'qr' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          <QrCode className="h-3.5 w-3.5" />
          QR Asset Tags {!flags.qrAssetTagsEnabled && '(OFF)'}
        </button>
        <button
          type="button"
          onClick={() => setActiveTab('shifts')}
          className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
            activeTab === 'shifts' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-100'
          }`}
        >
          <Clock className="h-3.5 w-3.5" />
          24/7 NOC Roster & Handover {!flags.nocShiftHandoverEnabled && '(OFF)'}
        </button>
        {(activeRole === 'system' || activeRole === 'admin' || activeRole === 'noc') && (
          <button
            type="button"
            onClick={() => setActiveTab('client-ops')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'client-ops' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <Zap className="h-3.5 w-3.5" />
            Referrals & Turbo Boosts
          </button>
        )}
        {canUseRoi && (
          <button
            type="button"
            onClick={() => setActiveTab('roi')}
            className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap ${
              activeTab === 'roi' ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:text-slate-100'
            }`}
          >
            <TrendingUp className="h-3.5 w-3.5" />
            POP Expansion ROI {!flags.expansionRoiSimulatorEnabled && '(OFF)'}
          </button>
        )}
      </div>

      {/* =================================================================== */}
      {/* TAB 0: MANUAL ON/OFF SWITCHES                                       */}
      {/* =================================================================== */}
      {activeTab === 'switches' && canManageFlags && (
        <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-6">
          <div className="border-b border-slate-800 pb-4">
            <h2 className="text-base font-bold text-slate-100">Manual Module Activation Controls</h2>
            <p className="mt-1 text-xs text-slate-400">
              Enable or disable any operational or client selfcare feature with one click. Turning a switch OFF immediately locks its API and hides it from users.
            </p>
          </div>
          <div className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-2">
            {FEATURE_FLAG_ITEMS.map((item) => {
              const on = flags[item.key];
              return (
                <div
                  key={item.key}
                  className="flex items-center justify-between gap-4 rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3.5"
                >
                  <div>
                    <div className="text-xs font-semibold text-slate-100">{item.label}</div>
                    <div className="mt-0.5 text-[11px] text-cyan-400">{item.scope}</div>
                    <p className="mt-1 text-[11px] text-slate-400">{item.desc}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => void handleToggleFlagQuick(item.key)}
                    aria-pressed={on}
                    className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                      on
                        ? 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                        : 'border-slate-700 bg-slate-900 text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    <Power className="h-3.5 w-3.5" />
                    <span>{on ? 'ON' : 'OFF'}</span>
                  </button>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 1: AUTOMATED FIBER-CUT SLA CREDIT & VALIDITY COMPENSATOR        */}
      {/* =================================================================== */}
      {activeTab === 'sla' && (
        <div className="space-y-6">
          {!flags.slaCompensatorEnabled ? (
            <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-6 text-xs text-slate-400">
              <strong className="text-slate-100">SLA Credit Compensator is manually switched OFF.</strong>{' '}
              {canManageFlags
                ? 'Enable it under Manual On/Off Switches to issue outage validity extensions.'
                : 'Contact Head of Operations or System Engineer to enable this module.'}
            </div>
          ) : (
            <>
              <form
                onSubmit={handleApplySla}
                className="rounded-xl border border-slate-800 bg-[#0c1424] p-5"
              >
                <div className="border-b border-slate-800 pb-3">
                  <h2 className="text-base font-bold text-slate-100">
                    Issue Outage Validity Extension & Corporate SLA Credit Note
                  </h2>
                  <p className="mt-1 text-xs text-slate-400">
                    Automatically extend next billing dates for all active subscribers on an affected POP after an extended fiber cut.
                  </p>
                </div>

                <div className="mt-4 grid grid-cols-1 gap-4 md:grid-cols-12">
                  <div className="md:col-span-4">
                    <label className="block text-xs font-medium text-slate-400">Affected POP Station</label>
                    <select
                      value={slaPopId}
                      onChange={(e) => setSlaPopId(e.target.value)}
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    >
                      {popStations.map((p) => (
                        <option key={p.id} value={p.id}>
                          {p.code} — {p.name}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="md:col-span-4">
                    <label className="block text-xs font-medium text-slate-400">Outage Incident Description *</label>
                    <input
                      type="text"
                      required
                      value={slaIncident}
                      onChange={(e) => setSlaIncident(e.target.value)}
                      placeholder="e.g., Mirpur-10 Underground 24-Core Fiber Cut"
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div className="md:col-span-1">
                    <label className="block text-xs font-medium text-slate-400">Hours</label>
                    <input
                      type="number"
                      min={0.5}
                      step={0.5}
                      value={slaHours}
                      onChange={(e) => setSlaHours(Number(e.target.value) || 1)}
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-xs text-slate-100 tabular-nums"
                    />
                  </div>
                  <div className="md:col-span-1">
                    <label className="block text-xs font-medium text-slate-400">+Days</label>
                    <input
                      type="number"
                      min={1}
                      max={15}
                      value={slaDays}
                      onChange={(e) => setSlaDays(Number(e.target.value) || 1)}
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-xs text-slate-100 tabular-nums"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs font-medium text-slate-400">Corp Credit %</label>
                    <input
                      type="number"
                      min={0}
                      max={50}
                      value={slaCorpPct}
                      onChange={(e) => setSlaCorpPct(Number(e.target.value) || 0)}
                      className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-xs text-slate-100 tabular-nums"
                    />
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-4">
                  <div className="text-xs text-slate-400">
                    Active POP subscribers eligible:{' '}
                    <span className="font-mono font-semibold text-cyan-300 tabular-nums">
                      {subscribers.filter((s) => s.popId === slaPopId && s.status !== 'Suspended').length}
                    </span>
                  </div>
                  <button
                    type="submit"
                    disabled={applyingSla}
                    className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                  >
                    {applyingSla ? 'Applying Extensions...' : `Apply +${slaDays} Day Extension & Credit Note`}
                  </button>
                </div>
              </form>

              <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-5">
                <h3 className="text-sm font-bold text-slate-100">SLA Compensation Ledger</h3>
                <div className="mt-3 overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[11px] text-slate-500">
                        <th className="py-2 pr-3 font-medium">Incident & POP</th>
                        <th className="py-2 pr-3 text-right font-medium">Downtime</th>
                        <th className="py-2 pr-3 text-right font-medium">Validity Added</th>
                        <th className="py-2 pr-3 text-right font-medium">Affected Users</th>
                        <th className="py-2 text-right font-medium">Credit Value</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {slaCompensations.map((ev) => (
                        <tr key={ev.id} className="text-slate-300">
                          <td className="py-2.5 pr-3">
                            <div className="font-semibold text-slate-100">{ev.incidentTitle}</div>
                            <div className="text-[11px] text-slate-500">
                              {ev.popName} · by {ev.appliedBy}
                            </div>
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{ev.downtimeHours}h</td>
                          <td className="py-2.5 pr-3 text-right font-mono text-emerald-300 tabular-nums">
                            +{ev.validityExtensionDays}d ({ev.corporateCreditPct}% Corp)
                          </td>
                          <td className="py-2.5 pr-3 text-right font-mono tabular-nums">
                            {ev.affectedSubscribersCount}
                          </td>
                          <td className="py-2.5 text-right font-mono font-semibold text-amber-300 tabular-nums">
                            ৳{ev.totalCreditValueBdt.toLocaleString('en-BD')}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 2: QR CODE ONU / TJ-BOX / OLT ASSET TAGS & SCAN LOOKUP          */}
      {/* =================================================================== */}
      {activeTab === 'qr' && (
        <div className="space-y-6">
          {!flags.qrAssetTagsEnabled ? (
            <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-6 text-xs text-slate-400">
              <strong className="text-slate-100">QR Asset Tagging & Lookup is manually switched OFF.</strong>
            </div>
          ) : (
            <>
              {/* Quick QR Scan / Code Lookup Bar */}
              <div className="no-print rounded-xl border border-slate-800 bg-[#0c1424] p-5">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-base font-bold text-slate-100">
                      Field QR Asset Scanner & Instant Optical Lookup
                    </h2>
                    <p className="mt-1 text-xs text-slate-400">
                      Enter or scan any TJ-Box code, OLT ID, or Subscriber ONU ID to fetch live Rx dBm, ports, and splice details.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => window.print()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50"
                  >
                    <Printer className="h-3.5 w-3.5" />
                    Print QR Sticker Sheet
                  </button>
                </div>

                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    void handleQrLookup(qrInput);
                  }}
                  className="mt-4 flex flex-wrap gap-2"
                >
                  <div className="relative flex-1 min-w-[220px]">
                    <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
                    <input
                      type="text"
                      value={qrInput}
                      onChange={(e) => setQrInput(e.target.value)}
                      placeholder="Scan or type code (e.g., SPL-MIR-A, U-1001, olt-01)..."
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 py-2 pl-9 pr-3 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={qrLoading}
                    className="rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                  >
                    {qrLoading ? 'Looking up...' : 'Lookup Asset'}
                  </button>
                </form>

                {qrError && (
                  <div className="mt-3 rounded-lg border border-rose-500/30 bg-rose-500/10 px-3 py-2 text-xs text-rose-300">
                    {qrError}
                  </div>
                )}

                {qrResult && (
                  <div className="mt-4 rounded-xl border border-cyan-500/30 bg-slate-950/90 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
                      <div>
                        <span className="text-[11px] font-medium text-cyan-400">{qrResult.assetType}</span>
                        <h3 className="text-sm font-bold text-slate-100">{qrResult.title}</h3>
                      </div>
                      <span className="font-mono text-xs font-semibold text-emerald-400">
                        {qrResult.status}
                      </span>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
                      {qrResult.details.map((d) => (
                        <div key={d.label}>
                          <div className="text-[11px] text-slate-500">{d.label}</div>
                          <div className="mt-0.5 font-mono text-xs font-semibold text-slate-200">{d.value}</div>
                        </div>
                      ))}
                    </div>
                    {qrResult.connectedSubscribers.length > 0 && (
                      <div className="mt-3 border-t border-slate-800 pt-3">
                        <div className="text-[11px] font-semibold text-slate-400">
                          Connected ONUs on this TJ-Box:
                        </div>
                        <div className="mt-2 grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                          {qrResult.connectedSubscribers.map((s) => (
                            <div
                              key={s.userId}
                              className="flex items-center justify-between rounded-lg border border-slate-800 bg-[#0b1222] px-3 py-1.5 text-xs"
                            >
                              <span className="truncate font-medium text-slate-200">
                                {s.fullName} ({s.userId})
                              </span>
                              <span className="ml-2 font-mono text-[11px] text-cyan-300 tabular-nums">
                                {s.onuRxDbm} dBm
                              </span>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Printable QR Sticker Grid (TJ-Boxes + OLTs + Sample ONUs) */}
              <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-5">
                <h3 className="text-sm font-bold text-slate-100">
                  Printable Field QR Asset Stickers (TJ-Boxes, OLTs & Subscriber ONUs)
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  Click any sticker to simulate an instant mobile QR scan lookup.
                </p>
                <div className="mt-4 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                  {splitters.slice(0, 6).map((sp) => {
                    const code = `QR-BOX-${sp.code}`;
                    return (
                      <div
                        key={sp.id}
                        className="flex items-center gap-3.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5"
                      >
                        <DeterministicQrSvg value={code} size={78} />
                        <div className="min-w-0 flex-1">
                          <div className="text-[10px] font-semibold text-cyan-400">TJ-BOX SPLITTER</div>
                          <div className="truncate font-mono text-xs font-bold text-slate-100">
                            {sp.code}
                          </div>
                          <div className="truncate text-[11px] text-slate-400">
                            {sp.locationAddress || sp.name}
                          </div>
                          <div className="mt-1 font-mono text-[10px] text-slate-500">
                            {sp.ratio} · {sp.usedPorts}/{sp.totalPorts} ports
                          </div>
                          <button
                            type="button"
                            onClick={() => void handleQrLookup(sp.code)}
                            className="no-print mt-2 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300"
                          >
                            Test Scan Lookup →
                          </button>
                        </div>
                      </div>
                    );
                  })}
                  {olts.slice(0, 3).map((olt) => (
                    <div
                      key={olt.id}
                      className="flex items-center gap-3.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5"
                    >
                      <DeterministicQrSvg value={`QR-OLT-${olt.id}`} size={78} />
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-semibold text-amber-400">OLT CHASSIS</div>
                        <div className="truncate font-mono text-xs font-bold text-slate-100">{olt.name}</div>
                        <div className="truncate text-[11px] text-slate-400">
                          {olt.vendor} · {olt.ipAddress}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleQrLookup(olt.id)}
                          className="no-print mt-2 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300"
                        >
                          Test Scan Lookup →
                        </button>
                      </div>
                    </div>
                  ))}
                  {subscribers.slice(0, 3).map((sub) => (
                    <div
                      key={sub.userId}
                      className="flex items-center gap-3.5 rounded-xl border border-slate-800 bg-slate-950/70 p-3.5"
                    >
                      <DeterministicQrSvg value={`QR-ONU-${sub.userId}`} size={78} />
                      <div className="min-w-0 flex-1">
                        <div className="text-[10px] font-semibold text-emerald-400">SUBSCRIBER ONU</div>
                        <div className="truncate font-mono text-xs font-bold text-slate-100">
                          {sub.userId} · {sub.fullName}
                        </div>
                        <div className="truncate font-mono text-[11px] text-slate-400">
                          Rx: {sub.onuRxDbm} dBm · {sub.ponPort}
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleQrLookup(sub.userId)}
                          className="no-print mt-2 text-[11px] font-semibold text-emerald-400 hover:text-emerald-300"
                        >
                          Test Scan Lookup →
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 3: 24/7 NOC SHIFT ROSTER & INCIDENT HANDOVER LOG                */}
      {/* =================================================================== */}
      {activeTab === 'shifts' && (
        <div className="space-y-6">
          {!flags.nocShiftHandoverEnabled ? (
            <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-6 text-xs text-slate-400">
              <strong className="text-slate-100">24/7 NOC Shift Roster & Handover is manually switched OFF.</strong>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
                {shifts.map((shift) => {
                  const isEditing = editingShiftId === shift.id;
                  return (
                    <div
                      key={shift.id}
                      className="rounded-xl border border-slate-800 bg-[#0c1424] p-5"
                    >
                      <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-3">
                        <div className="text-xs font-bold text-slate-100">{shift.shiftName}</div>
                        <span
                          className={`font-mono text-[11px] font-semibold ${
                            shift.status === 'On Duty'
                              ? 'text-emerald-400'
                              : shift.status === 'Standby'
                                ? 'text-amber-300'
                                : 'text-slate-500'
                          }`}
                        >
                          {shift.status}
                        </span>
                      </div>

                      {isEditing ? (
                        <div className="mt-3 space-y-2.5 text-xs">
                          <input
                            type="text"
                            value={shiftDraft.nocOperatorName || ''}
                            onChange={(e) => setShiftDraft({ ...shiftDraft, nocOperatorName: e.target.value })}
                            placeholder="NOC Operator"
                            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
                          />
                          <input
                            type="text"
                            value={shiftDraft.onCallFieldEngineer || ''}
                            onChange={(e) =>
                              setShiftDraft({ ...shiftDraft, onCallFieldEngineer: e.target.value })
                            }
                            placeholder="On-Call Field Engineer"
                            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
                          />
                          <select
                            value={shiftDraft.status || shift.status}
                            onChange={(e) =>
                              setShiftDraft({
                                ...shiftDraft,
                                status: e.target.value as NocShiftEntry['status'],
                              })
                            }
                            className="w-full rounded border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-slate-100"
                          >
                            <option value="On Duty">On Duty</option>
                            <option value="Standby">Standby</option>
                            <option value="Off Shift">Off Shift</option>
                          </select>
                          <div className="flex justify-end gap-2 pt-1">
                            <button
                              type="button"
                              onClick={() => setEditingShiftId(null)}
                              className="rounded border border-slate-700 px-2.5 py-1 text-slate-300"
                            >
                              Cancel
                            </button>
                            <button
                              type="button"
                              onClick={() => void handleSaveShiftEdit(shift.id)}
                              className="rounded bg-cyan-600 px-3 py-1 font-semibold text-white"
                            >
                              Save
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div className="mt-3 space-y-2 text-xs">
                          <div>
                            <span className="text-slate-500">NOC Desk: </span>
                            <span className="font-medium text-slate-200">{shift.nocOperatorName}</span>
                            <div className="font-mono text-[11px] text-cyan-400">{shift.nocPhone}</div>
                          </div>
                          <div>
                            <span className="text-slate-500">On-Call Field: </span>
                            <span className="font-medium text-slate-200">{shift.onCallFieldEngineer}</span>
                            <div className="font-mono text-[11px] text-amber-300">{shift.fieldPhone}</div>
                          </div>
                          <div className="text-[11px] text-slate-400">Coverage: {shift.popCoverage}</div>
                          {(activeRole === 'system' || activeRole === 'admin' || activeRole === 'noc') && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingShiftId(shift.id);
                                setShiftDraft(shift);
                              }}
                              className="mt-1 text-[11px] font-semibold text-cyan-400 hover:text-cyan-300"
                            >
                              Update Duty Roster →
                            </button>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Log New Shift Handover */}
              <form
                onSubmit={handleCreateHandover}
                className="rounded-xl border border-slate-800 bg-[#0c1424] p-5"
              >
                <h3 className="text-sm font-bold text-slate-100">Submit Shift Handover Checklist</h3>
                <div className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-12">
                  <div className="md:col-span-3">
                    <label className="block text-xs text-slate-400">Outgoing Shift</label>
                    <select
                      value={hFrom}
                      onChange={(e) => setHFrom(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100"
                    >
                      <option>Morning (08:00-16:00)</option>
                      <option>Evening (16:00-00:00)</option>
                      <option>Night (00:00-08:00)</option>
                    </select>
                  </div>
                  <div className="md:col-span-3">
                    <label className="block text-xs text-slate-400">Incoming Shift</label>
                    <select
                      value={hTo}
                      onChange={(e) => setHTo(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100"
                    >
                      <option>Evening (16:00-00:00)</option>
                      <option>Night (00:00-08:00)</option>
                      <option>Morning (08:00-16:00)</option>
                    </select>
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs text-slate-400">Critical Tickets</label>
                    <input
                      type="number"
                      min={0}
                      value={hTickets}
                      onChange={(e) => setHTickets(Number(e.target.value) || 0)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-xs text-slate-100"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs text-slate-400">Pending Installs</label>
                    <input
                      type="number"
                      min={0}
                      value={hInstalls}
                      onChange={(e) => setHInstalls(Number(e.target.value) || 0)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 font-mono text-xs text-slate-100"
                    />
                  </div>
                  <div className="md:col-span-2">
                    <label className="block text-xs text-slate-400">POP Battery Note</label>
                    <input
                      type="text"
                      value={hBattery}
                      onChange={(e) => setHBattery(e.target.value)}
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-2 text-xs text-slate-100"
                    />
                  </div>
                  <div className="md:col-span-10">
                    <textarea
                      rows={2}
                      required
                      value={hNotes}
                      onChange={(e) => setHNotes(e.target.value)}
                      placeholder="Document open incidents, weak optical PON ports, or pending corporate escalations for the incoming shift..."
                      className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div className="flex items-end md:col-span-2">
                    <button
                      type="submit"
                      disabled={savingHandover}
                      className="w-full rounded-lg bg-cyan-600 px-3 py-2 text-xs font-semibold text-white hover:bg-cyan-500 disabled:opacity-50"
                    >
                      {savingHandover ? 'Logging...' : 'Log Handover'}
                    </button>
                  </div>
                </div>
              </form>

              {/* Handover History */}
              <div className="space-y-3">
                {handovers.map((h) => (
                  <div
                    key={h.id}
                    className="rounded-xl border border-slate-800 bg-[#0c1424] p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="font-semibold text-slate-100">
                        {h.fromShift} → {h.toShift} · Outgoing: {h.outgoingEngineer}
                      </div>
                      {h.acknowledgedBy ? (
                        <span className="inline-flex items-center gap-1 font-medium text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          Acknowledged by {h.acknowledgedBy}
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => void handleAckHandover(h.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1 text-xs font-semibold text-white hover:bg-emerald-500"
                        >
                          <Check className="h-3.5 w-3.5" />
                          Acknowledge Handover
                        </button>
                      )}
                    </div>
                    <p className="mt-2 text-slate-300">{h.handoverNotes}</p>
                    <div className="mt-2 flex flex-wrap gap-3 text-[11px] text-slate-500 tabular-nums">
                      <span>Critical Tickets: {h.openCriticalTickets}</span>
                      <span>·</span>
                      <span>Pending Installs: {h.pendingInstallsCount}</span>
                      <span>·</span>
                      <span>UPS/Battery: {h.lowBatteryPops}</span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 4: CLIENT REFERRAL CREDITS & ACTIVE TURBO SPEED BOOSTS          */}
      {/* =================================================================== */}
      {activeTab === 'client-ops' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Referrals Queue */}
          <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <Gift className="h-4 w-4 text-emerald-400" />
                <span>Subscriber Referral Rewards</span>
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                {flags.clientReferralRewardsEnabled ? 'Feature ON' : 'Feature OFF'}
              </span>
            </div>
            <div className="mt-3 space-y-2.5">
              {referrals.length === 0 ? (
                <p className="text-xs text-slate-500">No referral submissions yet.</p>
              ) : (
                referrals.map((ref) => (
                  <div
                    key={ref.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-100">
                        {ref.friendName} ({ref.friendPhone})
                      </div>
                      <div className="text-[11px] text-slate-400">
                        Referred by {ref.referrerName} · Code {ref.referralCode}
                      </div>
                    </div>
                    {ref.status === 'Credited' ? (
                      <span className="font-mono text-[11px] font-semibold text-emerald-400">
                        Credited ৳{ref.rewardBdt}
                      </span>
                    ) : canManageFlags ? (
                      <button
                        type="button"
                        onClick={() => void handleCreditReferral(ref.id)}
                        className="rounded-lg bg-emerald-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
                      >
                        Approve & Credit ৳{ref.rewardBdt}
                      </button>
                    ) : (
                      <span className="font-mono text-[11px] text-amber-300">{ref.status}</span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>

          {/* Active 24h Turbo Boosts & Package Switches */}
          <div className="rounded-xl border border-slate-800 bg-[#0c1424] p-5">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-sm font-bold text-slate-100">
                <Activity className="h-4 w-4 text-cyan-400" />
                <span>24h Turbo Speed Boosts & Upgrades</span>
              </div>
              <span className="font-mono text-[11px] text-slate-400">
                {flags.clientTurboBoostEnabled ? 'Feature ON' : 'Feature OFF'}
              </span>
            </div>
            <div className="mt-3 space-y-2.5">
              {turboBoosts.length === 0 ? (
                <p className="text-xs text-slate-500">No active client Turbo Boost requests yet.</p>
              ) : (
                turboBoosts.map((tb) => (
                  <div
                    key={tb.id}
                    className="flex items-center justify-between gap-3 rounded-lg border border-slate-800 bg-slate-950/70 p-3 text-xs"
                  >
                    <div>
                      <div className="font-semibold text-slate-100">
                        {tb.subscriberName} ({tb.userId})
                      </div>
                      <div className="font-mono text-[11px] text-cyan-300 tabular-nums">
                        {tb.requestType}: {tb.fromSpeedMbps} Mbps → {tb.targetSpeedMbps} Mbps
                        {tb.feeBdt > 0 ? ` (৳${tb.feeBdt})` : ''}
                      </div>
                    </div>
                    {tb.status === 'Active' ? (
                      <button
                        type="button"
                        onClick={() => void handleRevertBoost(tb.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20 whitespace-nowrap"
                      >
                        <RotateCcw className="h-3 w-3" />
                        Revert Speed
                      </button>
                    ) : (
                      <span className="font-mono text-[11px] text-slate-400">{tb.status}</span>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* TAB 5: NEW POP EXPANSION ROI SIMULATOR (HEAD OPS ONLY)              */}
      {/* =================================================================== */}
      {activeTab === 'roi' && canUseRoi && (
        <OwnerFeatureAndRoiPanel
          token={token}
          mode="head"
          featureFlags={flags}
          scenarios={roiScenarios}
          onFlagsUpdated={setFlags}
          onScenariosChanged={loadData}
          onNotify={onNotify}
        />
      )}
    </div>
  );
};

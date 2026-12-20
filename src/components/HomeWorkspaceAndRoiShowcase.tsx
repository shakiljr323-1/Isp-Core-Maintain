import React, { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Calculator } from 'lucide-react';
import corporateB2bCommandImg from '../assets/images/corporate_b2b_command_1797410584086.jpg';
import fiberSpliceLabImg from '../assets/images/fiber_splice_lab_1797410584472.jpg';
import heroTelecomNocImg from '../assets/images/hero_telecom_noc_1796573650491.jpg';
import abxBiometricOfficeImg from '../assets/images/abx_biometric_office_1797594849518.jpg';
import resellerPopDistributionImg from '../assets/images/reseller_pop_distribution_1797594849491.jpg';
import type { DemoServiceInterest, PublicLocale, SaasPlan } from '../types';

type WorkspaceTabId = 'noc' | 'b2b' | 'fttx' | 'erp' | 'vendor';

interface WorkspaceShowcaseTab {
  id: WorkspaceTabId;
  tabLabel: string;
  routeHint: string;
  kicker: string;
  title: string;
  summary: string;
  image: string;
  imageAlt: string;
  imageCaption: string;
  metrics: Array<{ label: string; value: string }>;
  workflowSteps: Array<{ step: string; detail: string }>;
  ctaLabel: string;
  demoService: DemoServiceInterest;
  directAction?: 'corporate' | 'erp' | 'vendor';
  directLabel?: string;
}

const WORKSPACE_TABS: WorkspaceShowcaseTab[] = [
  {
    id: 'noc',
    tabLabel: 'Head & NOC Command',
    routeHint: '/head · /noc',
    kicker: '01. Core Routing & Automated Billing',
    title: 'Multi-MikroTik, Juniper BNG & Automated Daily Billing Cron',
    summary:
      'Control every regional POP router, FreeRADIUS UDP 1812 authentication pool, bKash/Nagad instant webhook reconciliation, and daily grace-cutoff automation from a single operational command plane.',
    image: heroTelecomNocImg,
    imageAlt: 'Enterprise telecom NOC command center monitoring multi-POP core links',
    imageCaption: 'Core BNG Pool · Automated Daily Cron · Live 5-Split Traffic Graph',
    metrics: [
      { label: 'Auto-Unblock Latency', value: '1.2 sec' },
      { label: 'Core Router Sync', value: 'RouterOS v6/v7' },
      { label: 'Traffic Breakdown', value: 'IIG · GGC · BDIX' },
    ],
    workflowSteps: [
      {
        step: 'Zero-TrxID Webhook',
        detail: 'Signed bKash, Nagad & SSLCommerz payloads verify via HMAC-SHA256 and unblock PPPoE immediately.',
      },
      {
        step: 'Scheduled Billing Cron',
        detail: 'Runs nightly at 12:00 AM BDT with dry-run preview, pre-due SMS reminders & VIP SLA protection.',
      },
      {
        step: 'Live Hardware Sandbox',
        detail: 'Test your own FreeRADIUS, MikroTik API, OLT SNMP, or MySQL inside the 48-hour demo safely.',
      },
    ],
    ctaLabel: 'Test /head & /noc Sandbox',
    demoService: 'Multi-MikroTik & Juniper Core Automation',
  },
  {
    id: 'b2b',
    tabLabel: 'MAC & Corporate B2B',
    routeHint: '/corporate-client',
    kicker: '02. Enterprise Wholesale & DIA Division',
    title: '4 Specialized B2B Roles + Corporate Client Self-Service Portal',
    summary:
      'Separate MAC Marketing KAM, MAC Engineer, Corporate Marketing KAM, and Corporate Engineer workspaces take every B2B link from lead and POP feasibility survey to BGP/VLAN UAT and Mushak 6.3 VAT invoicing.',
    image: corporateB2bCommandImg,
    imageAlt: 'Enterprise B2B telecom command desk with dual BGP and fiber routing displays',
    imageCaption: 'Dual-Path BGP · 24h MRTG 95th Percentile · Mushak 6.3 বাংলা / EN VAT',
    metrics: [
      { label: 'B2B Team Roles', value: '4 Dedicated' },
      { label: 'Corporate Portal', value: 'Live MRTG + SLA' },
      { label: 'VAT Compliance', value: 'Mushak 6.3 BN/EN' },
    ],
    workflowSteps: [
      {
        step: 'Feasibility Survey',
        detail: 'Engineers score nearest POP distance, NTTN last-mile CAPEX, and optical budget before PO issue.',
      },
      {
        step: 'BGP & /29 IP Handover',
        detail: 'Commission VLAN tags, public IPv4 blocks, primary/backup POP paths, and UAT sign-off.',
      },
      {
        step: 'B2B Client Portal & Auto-Email',
        detail: 'Corporate IT heads log in at /corporate-client for MRTG graphs, priority L2 tickets & Mushak PDFs.',
      },
    ],
    ctaLabel: 'Request B2B Division Demo',
    demoService: 'Full Enterprise OSS/BSS + ERP Suite',
    directAction: 'corporate',
    directLabel: 'Open /corporate-client Portal',
  },
  {
    id: 'fttx',
    tabLabel: 'FTTx GIS & 22+ OLT',
    routeHint: '/engr',
    kicker: '03. Optical Field Engineering & Offline Sync',
    title: 'Keyless Fiber GIS, TJ-Box Core Splices & Offline Field Queue',
    summary:
      'Digitize every 1:8/1:16/1:32 splitter box, TJ-box core splice tray, and ONU Rx dBm reading on a dark vector map—plus offline-to-online field job syncing when technicians work in basements or dead zones.',
    image: fiberSpliceLabImg,
    imageAlt: 'Precision FTTx fiber fusion splicer and optical power meter workstation',
    imageCaption: 'Optical Rx -14.2 dBm · OTDR Cut Locator · Offline-to-Online Sync',
    metrics: [
      { label: 'OLT Vendor Presets', value: '22+ Brands' },
      { label: 'Fault Triangulation', value: 'OTDR Meter Pin' },
      { label: 'Field Resilience', value: 'Offline Sync Queue' },
    ],
    workflowSteps: [
      {
        step: '1-Click ONU Auto-Sync',
        detail: 'Match PPPoE usernames with OLT PON ports across VSOL, BDCOM, Huawei, ZTE & C-Data automatically.',
      },
      {
        step: 'TJ-Box & Splitter Mapping',
        detail: 'Track TIA-598 color-coded fiber cores and auto-assign the nearest GPS splitter port during install.',
      },
      {
        step: 'Offline Queue + WhatsApp Push',
        detail: 'Field notes & cash slips queue locally offline and replay automatically; NOC dispatches LOS alerts in 1 click.',
      },
    ],
    ctaLabel: 'Test FTTx GIS & OLT EMS',
    demoService: 'Custom FTTx Fiber GIS Mapping Service',
  },
  {
    id: 'erp',
    tabLabel: 'ABX Biometric & CBAS',
    routeHint: '/staff-erp',
    kicker: '04. Internal HR, Installation & Expense Control',
    title: 'ZKTeco/Hikvision Biometric Push & 3-Stage Serial Approval Lock',
    summary:
      'Eliminate paper vouchers and unverified field expenses with GPS-stamped WebAttendance, Physical/Logical Installation sign-offs, and a strict System → Admin → Account → Head sequential ledger.',
    image: abxBiometricOfficeImg,
    imageAlt: 'Enterprise telecom office entrance with biometric fingerprint check-in terminal',
    imageCaption: 'ZKTeco/Hikvision ADMS · Live Staff GPS · System → Admin → Account → Head',
    metrics: [
      { label: 'Approval Lock', value: '3-Stage Serial' },
      { label: 'Biometric Sync', value: 'ZKTeco & Hikvision' },
      { label: 'Cost Ledger', value: 'Per-Employee & POP' },
    ],
    workflowSteps: [
      {
        step: 'Biometric & GPS Attendance',
        detail: 'Direct ADMS cloud push from office fingerprint terminals paired with mobile GPS field check-ins.',
      },
      {
        step: 'Installation Audit Sign-Off',
        detail: 'Verify fiber drop length, ONU serial, and logical PPPoE activation before releasing installer incentives.',
      },
      {
        step: 'CBAS Sequential Lock',
        detail: 'Every conveyance, requisition, and advance passes System, Admin, Account audit, and Head sign-off.',
      },
    ],
    ctaLabel: 'Request ABX ERP Demo',
    demoService: 'ISP Internal HR, Installation & CBAS Accounting ERP',
    directAction: 'erp',
    directLabel: 'Open Live /staff-erp',
  },
  {
    id: 'vendor',
    tabLabel: 'Master Owner & Vendor',
    routeHint: '/master-owner',
    kicker: '05. SaaS Owner & 4 Vendor Operations Roles',
    title: 'Multi-Tenant SaaS Governance with RFC 6238 Authenticator 2FA',
    summary:
      'Manage white-label ISP tenants, approve bKash/Nagad storefront orders, and issue scoped User ID/Password credentials for your Vendor Accounts, Marketing, Installer, and Helpdesk staff—protected by TOTP 2FA.',
    image: resellerPopDistributionImg,
    imageAlt: 'Regional ISP core POP fiber patch distribution and MikroTik router rack',
    imageCaption: '4 Vendor Staff Roles · RFC 6238 TOTP 2FA · In-Demo License Checkout',
    metrics: [
      { label: 'Vendor Team Roles', value: '4 Scoped Roles' },
      { label: 'Admin Security', value: 'RFC 6238 2FA' },
      { label: 'Tenant Provisioning', value: '< 72 Hours' },
    ],
    workflowSteps: [
      {
        step: 'Vendor Team RBAC',
        detail: 'Create and suspend logins for Accounts, Marketing, Installer & Helpdesk staff from /master-owner.',
      },
      {
        step: 'Authenticator 2FA Hardening',
        detail: 'Enforce Google Authenticator / Authy TOTP verification on Master Owner login with secret rotation.',
      },
      {
        step: 'In-Demo Order Pipeline',
        detail: 'Prospects test the 48-hour sandbox and submit bKash/Nagad/Bank license payments directly inside the app.',
      },
    ],
    ctaLabel: 'Request Vendor Suite Demo',
    demoService: 'Full Enterprise OSS/BSS + ERP Suite',
    directAction: 'vendor',
    directLabel: 'Open /master-owner',
  },
];

interface HomeWorkspaceAndRoiShowcaseProps {
  cleanSubdomain: string;
  locale?: PublicLocale;
  onRequestDemo: (service: DemoServiceInterest, prefillNote?: string) => void;
  onOpenCorporateClient?: () => void;
  onOpenStaffErp?: () => void;
  onOpenMasterOwner?: () => void;
}

export const HomeWorkspaceAndRoiShowcase: React.FC<HomeWorkspaceAndRoiShowcaseProps> = ({
  cleanSubdomain,
  locale = 'en',
  onRequestDemo,
  onOpenCorporateClient,
  onOpenStaffErp,
  onOpenMasterOwner,
}) => {
  const isBn = locale === 'bn';
  const [activeTabId, setActiveTabId] = useState<WorkspaceTabId>('b2b');
  const [subscriberCount, setSubscriberCount] = useState(1800);
  const [b2bCircuits, setB2bCircuits] = useState(12);
  const [includeAbxRoi, setIncludeAbxRoi] = useState(true);

  const activeTab = useMemo(
    () => WORKSPACE_TABS.find((t) => t.id === activeTabId) || WORKSPACE_TABS[0],
    [activeTabId]
  );

  const roiModel = useMemo(() => {
    const manualHoursSaved = Math.round(subscriberCount * 0.045 + b2bCircuits * 2.2 + (includeAbxRoi ? 34 : 0));
    const billingLeakRecoveryBdt = Math.round(subscriberCount * 28 + b2bCircuits * 1800);
    const abxExpenseSavingsBdt = includeAbxRoi ? Math.round(subscriberCount * 11 + 8500) : 0;
    const totalMonthlyValueBdt = billingLeakRecoveryBdt + abxExpenseSavingsBdt;

    const recommendedPlan: SaasPlan =
      subscriberCount > 10000
        ? 'NTTN Carrier Unlimited'
        : subscriberCount > 1000 || b2bCircuits >= 8
          ? 'National ISP Pro'
          : 'Starter';

    return {
      manualHoursSaved,
      billingLeakRecoveryBdt,
      abxExpenseSavingsBdt,
      totalMonthlyValueBdt,
      recommendedPlan,
    };
  }, [subscriberCount, b2bCircuits, includeAbxRoi]);

  function handleDirectAction() {
    if (activeTab.directAction === 'corporate') onOpenCorporateClient?.();
    else if (activeTab.directAction === 'erp') onOpenStaffErp?.();
    else if (activeTab.directAction === 'vendor') onOpenMasterOwner?.();
  }

  return (
    <section
      id="workspace-preview"
      className="scroll-mt-24 border-b border-slate-800/80 bg-[#070b14]"
    >
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 space-y-12">
        {/* Section Header + Interactive Role Workspace Tabs */}
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-amber-300">
              {isBn
                ? `ইন্টারঅ্যাক্টিভ ওয়ার্কস্পেস প্রিভিউ · ${cleanSubdomain}.alobd.com`
                : `Interactive Workspace Preview · ${cleanSubdomain}.alobd.com`}
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              {isBn
                ? 'ডিপ্লয়ের আগেই প্রতিটি অপারেশনাল ডেস্ক ঘুরে দেখুন'
                : 'Inspect Every Operational Desk Before You Deploy'}
            </h2>
            <p className="text-sm text-slate-400">
              {isBn
                ? 'নিচের ট্যাবে ক্লিক করে NOC ইঞ্জিনিয়ার, কর্পোরেট B2B টিম, FTTx ফিল্ড টেকনিশিয়ান ও অ্যাকাউন্টস টিম কীভাবে এক সাথে কাজ করে তা দেখুন।'
                : 'Switch departments below to inspect how NOC engineers, MAC & Corporate B2B teams, FTTx field technicians, accounts auditors, and software owners collaborate inside one unified stack.'}
            </p>
          </div>
        </div>

        {/* Interactive Workspace Switcher Tabs */}
        <div
          className="flex flex-wrap items-center gap-1.5 rounded-2xl border border-slate-800 bg-[#0b101d] p-1.5"
          role="tablist"
          aria-label="Preview ISP workspaces by department"
        >
          {WORKSPACE_TABS.map((tab) => {
            const active = tab.id === activeTabId;
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setActiveTabId(tab.id)}
                className={`flex-1 min-w-[140px] rounded-xl px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                  active
                    ? 'theme-black-surface bg-[#14120e] text-[#f5d061] border border-[#c99b2e]/50'
                    : 'text-slate-300 hover:bg-slate-800/70 hover:text-white'
                }`}
              >
                <div className="text-xs font-bold whitespace-nowrap truncate">{tab.tabLabel}</div>
                <div
                  className={`font-mono text-[10px] whitespace-nowrap truncate ${
                    active ? 'text-[#f7e7b3]/85' : 'text-slate-500'
                  }`}
                >
                  {tab.routeHint}
                </div>
              </button>
            );
          })}
        </div>

        {/* Asymmetric Split Preview Frame */}
        <AnimatePresence mode="wait">
          <motion.div
            key={activeTab.id}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
            className="grid gap-8 lg:grid-cols-12 lg:items-stretch"
          >
            {/* Left Architectural Narrative & 3-Step Workflow */}
            <div className="lg:col-span-5 flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0c111e] p-6 sm:p-7 space-y-6">
              <div className="space-y-4">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-amber-300">{activeTab.kicker}</span>
                  <span className="font-mono text-[11px] text-slate-400">{activeTab.routeHint}</span>
                </div>

                <h3 className="text-xl sm:text-2xl font-bold leading-snug text-white">
                  {activeTab.title}
                </h3>

                <p className="text-sm leading-relaxed text-slate-300">{activeTab.summary}</p>

                <div className="space-y-3 border-t border-slate-800/90 pt-4">
                  {activeTab.workflowSteps.map((item, idx) => (
                    <div key={item.step} className="flex items-start gap-3">
                      <span className="mt-0.5 font-mono text-xs font-bold tabular-nums text-amber-300">
                        0{idx + 1}.
                      </span>
                      <div>
                        <div className="text-xs font-bold text-white">{item.step}</div>
                        <p className="mt-0.5 text-xs leading-relaxed text-slate-400">
                          {item.detail}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-3 pt-2">
                <button
                  type="button"
                  onClick={() =>
                    onRequestDemo(
                      activeTab.demoService,
                      `Workspace Explorer Inquiry: ${activeTab.tabLabel} — ${activeTab.title}`
                    )
                  }
                  className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-xs font-bold text-slate-950 hover:bg-amber-300 transition whitespace-nowrap"
                >
                  <span>{activeTab.ctaLabel}</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                {activeTab.directAction && activeTab.directLabel && (
                  <button
                    type="button"
                    onClick={handleDirectAction}
                    className="theme-black-surface inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#c99b2e]/45 bg-[#14120e] px-4 py-3 text-xs font-semibold text-[#faf7ee] hover:border-amber-400 transition whitespace-nowrap"
                  >
                    <span>{activeTab.directLabel}</span>
                  </button>
                )}
              </div>
            </div>

            {/* Right Visual Architectural Hardware & Telemetry Frame */}
            <div className="lg:col-span-7 flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800 bg-[#0c111e]">
              <div className="theme-preserve-dark relative flex-1 min-h-[280px] sm:min-h-[340px] overflow-hidden bg-[#070b14]">
                <img
                  src={activeTab.image}
                  alt={activeTab.imageAlt}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#0c111e] via-[#0c111e]/35 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-6">
                  <div className="font-mono text-xs font-semibold text-amber-300">
                    {activeTab.imageCaption}
                  </div>
                </div>
              </div>

              {/* Crisp 3-Column Tabular Proof Strip */}
              <div className="grid grid-cols-3 divide-x divide-slate-800/90 border-t border-slate-800 bg-[#080d18]">
                {activeTab.metrics.map((m) => (
                  <div key={m.label} className="p-4 sm:p-5">
                    <div className="text-[11px] text-slate-400 truncate">{m.label}</div>
                    <div className="mt-1 font-mono text-sm sm:text-base font-bold tabular-nums text-white truncate">
                      {m.value}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        </AnimatePresence>

        {/* Interactive ISP ROI & Automation Estimator Strip */}
        <div className="rounded-2xl border border-amber-400/30 bg-gradient-to-br from-[#0e1526] via-[#0b111e] to-[#080c16] p-6 sm:p-8">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-5">
              <div className="space-y-1.5">
                <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
                  <Calculator className="h-3.5 w-3.5" />
                  <span>
                    {isBn
                      ? 'ISP অটোমেশন ও রেভিনিউ রিকভারি ক্যালকুলেটর'
                      : 'ISP Automation & Revenue Recovery Calculator'}
                  </span>
                </div>
                <h3 className="text-xl font-bold text-white">
                  {isBn
                    ? 'সুইচ করার আগেই মাসিক সাশ্রয় হিসাব করুন'
                    : 'Estimate Your Monthly Savings Before Switching'}
                </h3>
                <p className="text-xs sm:text-sm text-slate-400">
                  {isBn
                    ? 'আপনার সক্রিয় PPPoE গ্রাহক ও কর্পোরেট/MAC লিংক সংখ্যা ঠিক করে মাসিক সাশ্রয় দেখুন।'
                    : 'Adjust your current active PPPoE subscriber base and Corporate/MAC links to see hours saved and monthly leakage recovered.'}
                </p>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300 font-medium">
                      {isBn ? 'ব্রডব্যান্ড গ্রাহক' : 'Broadband Subscribers'}
                    </span>
                    <span className="font-mono font-bold tabular-nums text-amber-300">
                      {subscriberCount.toLocaleString('en-BD')} ONUs
                    </span>
                  </div>
                  <input
                    type="range"
                    min={200}
                    max={15000}
                    step={200}
                    value={subscriberCount}
                    onChange={(e) => setSubscriberCount(Number(e.target.value))}
                    aria-label="Broadband subscribers count"
                    className="w-full accent-amber-500 cursor-pointer"
                  />
                  <div className="flex justify-between font-mono text-[10px] text-slate-500">
                    <span>200</span>
                    <span>5,000</span>
                    <span>15,000+</span>
                  </div>
                </div>

                <div className="space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-300 font-medium">Corporate DIA / MAC Links</span>
                    <span className="font-mono font-bold tabular-nums text-cyan-300">
                      {b2bCircuits} Circuits
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={120}
                    step={2}
                    value={b2bCircuits}
                    onChange={(e) => setB2bCircuits(Number(e.target.value))}
                    aria-label="Corporate and MAC circuits count"
                    className="w-full accent-amber-600 cursor-pointer"
                  />
                  <div className="flex justify-between font-mono text-[10px] text-slate-500">
                    <span>0</span>
                    <span>60</span>
                    <span>120</span>
                  </div>
                </div>
              </div>

              <label className="inline-flex items-center gap-2.5 text-xs text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={includeAbxRoi}
                  onChange={(e) => setIncludeAbxRoi(e.target.checked)}
                  className="h-4 w-4 rounded accent-emerald-600"
                />
                <span>Include ABX Biometric Attendance &amp; CBAS Expense Leak Prevention</span>
              </label>
            </div>

            <div className="theme-black-surface lg:col-span-5 rounded-xl border border-[#c99b2e]/45 bg-[#12100c] p-5 space-y-4">
              <div className="grid grid-cols-2 gap-4 border-b border-white/15 pb-4">
                <div>
                  <div className="text-[11px] text-[#d6cdb8]">Ops Time Saved / Mo</div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-white">
                    {roiModel.manualHoursSaved} hrs
                  </div>
                </div>
                <div>
                  <div className="text-[11px] text-[#d6cdb8]">Est. Recovery / Mo</div>
                  <div className="mt-1 font-mono text-2xl font-bold tabular-nums text-emerald-400">
                    ৳{roiModel.totalMonthlyValueBdt.toLocaleString('en-BD')}
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-between text-xs">
                <span className="text-[#d6cdb8]">Recommended Tier</span>
                <span className="font-mono font-bold text-[#f5d061]">
                  {roiModel.recommendedPlan}
                </span>
              </div>

              <button
                type="button"
                onClick={() =>
                  onRequestDemo(
                    includeAbxRoi ? 'Full Enterprise OSS/BSS + ERP Suite' : 'Full Enterprise OSS/BSS Suite',
                    `ROI Sizing: ${subscriberCount} ONUs, ${b2bCircuits} B2B circuits — Recommended: ${roiModel.recommendedPlan}`
                  )
                }
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-xs font-bold text-slate-950 hover:bg-amber-300 transition whitespace-nowrap"
              >
                <span>Launch {roiModel.recommendedPlan} Sandbox</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

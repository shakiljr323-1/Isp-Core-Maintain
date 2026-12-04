import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Building2,
  Calculator,
  Check,
  CheckCircle2,
  Cpu,
  Globe,
  Layers,
  Lock,
  Mail,
  Network,
  Phone,
  Radio,
  Server,
  Shield,
  Sliders,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { ispApi } from '../api/client';
import { SaasPlan, SaasProspectLead } from '../types';

interface PublicSaasShowcasePageProps {
  onBackToLogin: () => void;
  onOpenPublicStatus: () => void;
}

const DIVISIONS = [
  'Dhaka Division',
  'Chattogram Division',
  'Sylhet Division',
  'Rajshahi Division',
  'Khulna Division',
  'Barishal Division',
  'Rangpur Division',
  'Mymensingh Division',
  'Nationwide (Multi-Division)',
];

const PLAN_CARDS: Array<{
  plan: SaasPlan;
  monthlyBdt: number;
  maxOnus: string;
  popRange: string;
  tagline: string;
  highlights: string[];
}> = [
  {
    plan: 'Starter',
    monthlyBdt: 18000,
    maxOnus: 'Up to 1,000 ONUs',
    popRange: '1 – 3 POPs',
    tagline: 'For growing zonal ISPs modernizing billing & optical visibility.',
    highlights: [
      'MikroTik PPPoE/Hotspot Sync & Auto-Suspend',
      'VSOL / BDCOM / Huawei OLT Rx dBm Monitoring',
      'bKash / Nagad Webhook Auto-Reconciliation',
      'Client Self-Care, Invoices & Support Tickets',
      'Manual Feature ON/OFF Switchboard',
    ],
  },
  {
    plan: 'National ISP Pro',
    monthlyBdt: 55000,
    maxOnus: 'Up to 10,000 ONUs',
    popRange: '4 – 15 POPs',
    tagline: 'Complete multi-POP OSS/BSS built for regional & national operators.',
    highlights: [
      'Everything in Starter + Multi-POP Financial P&L',
      'BTRC IPDR NAT Search & Mushak 6.3 VAT ERP',
      'GIS Fiber Map, TJ-Box Splice & QR Asset Tags',
      '24/7 NOC Shift Handover, SLA Compensator & Churn Win-Back',
      'ISP Academy Labs & Technical Recruitment Portal',
    ],
  },
  {
    plan: 'NTTN Carrier Unlimited',
    monthlyBdt: 120000,
    maxOnus: '50,000+ ONUs (Unlimited)',
    popRange: '16 – 60+ POPs',
    tagline: 'Carrier-grade backbone orchestration for National ISPs & NTTN partners.',
    highlights: [
      'Everything in National ISP Pro + Unlimited POPs',
      'DDoS RTBH Blackhole Shield & BGP Looking Glass',
      'IPv4/IPv6 IPAM, CGNAT Lookup & Config Drift Auditor',
      'IPTV Multicast, VoIP SIP Trunk & POP Solar/DG Fuel Monitor',
      'Dedicated White-Label Domain, Custom SSL & Priority SLA',
    ],
  },
];

const CORE_MODULES = [
  {
    icon: Network,
    title: 'Multi-POP MikroTik & OLT Orchestrator',
    desc: 'Unified PPPoE lifecycle, real-time ONU optical Rx dBm telemetry, auto-discovered ONU provisioning, and bulk .rsc backups across every POP.',
  },
  {
    icon: Shield,
    title: 'DDoS RTBH Shield, IPAM & CGNAT',
    desc: 'Trigger BGP blackhole communities in one click, manage IPv4/IPv6 subnets, audit MikroTik config drift, and trace CGNAT sessions instantly.',
  },
  {
    icon: Building2,
    title: 'BTRC IPDR & Mushak 6.3 Finance ERP',
    desc: 'Lawful NAT session lookup, NBR-ready Mushak 6.3 VAT/AIT invoices, upstream IIG/NTTN cost ledger, and GPS-verified staff payroll.',
  },
  {
    icon: Zap,
    title: 'Auto-Billing, Walled Garden & Turbo Boost',
    desc: 'Instant bKash/Nagad/SMS webhook renewal, zero-cost WhatsApp grace reminders, and client-triggered 24-hour bandwidth turbo boosts.',
  },
  {
    icon: Globe,
    title: '3D Topology, GIS Fiber Map & QR Asset Tags',
    desc: 'Interactive TJ-Box splice diagrams, optical predictive fiber-cut alerts, and printable QR stickers for instant field diagnostics.',
  },
  {
    icon: Users,
    title: 'ISP Academy & Technical Hiring Portal',
    desc: 'Built-in MikroTik/CCNA/Linux/AWS lab sandbox for staff readiness plus a timed anti-cheat technical interview portal for hiring engineers.',
  },
  {
    icon: Radio,
    title: 'IPTV Multicast, VoIP SIP & POP Energy',
    desc: 'Monitor multicast bitrates, VoIP MOS/ASR health, POP rectifier battery SOC, solar hybrid input, and diesel generator fuel burn.',
  },
  {
    icon: Sliders,
    title: '100% Manual Feature ON/OFF Control',
    desc: 'Turn any module ON or OFF per tenant or company-wide with zero downtime. Deploy clean, customized portals for every ISP tier.',
  },
];

const COMPARISON_ROWS: Array<{
  feature: string;
  legacy: string;
  ours: string;
}> = [
  {
    feature: 'Multi-POP OLT & MikroTik Control',
    legacy: 'Separate tools for billing, OLT CLI & router SSH',
    ours: 'Single unified NOC pane with live optical dBm, bulk config push & failover',
  },
  {
    feature: 'BTRC Compliance & VAT Accounting',
    legacy: 'Manual Excel spreadsheets & unindexed NAT logs',
    ours: 'Instant IPDR NAT Investigator + auto-calculated Mushak 6.3 VAT/AIT invoices',
  },
  {
    feature: 'Carrier Security & Config Auditing',
    legacy: 'No DDoS mitigation, no IPAM, manual firewall checks',
    ours: '1-Click BGP RTBH Blackhole, IPAM/CGNAT lookup & Golden Config Drift Auditor',
  },
  {
    feature: 'Subscriber Retention & Self-Care',
    legacy: 'Basic bill pay page; high call center load on outages',
    ours: 'Live Line Self-Diagnostics, 24h Turbo Boost, Referral Rewards & Public /status',
  },
  {
    feature: 'Field Engineering & Fiber Assets',
    legacy: 'Paper notes for splitter ports & TJ-Box cores',
    ours: 'Interactive GIS Map, visual TJ-Box splice matrix & scannable QR asset labels',
  },
  {
    feature: 'Staff Training & Technical Hiring',
    legacy: 'Not available (external agencies & spreadsheets)',
    ours: 'Integrated 7-Track ISP Academy Lab Hub & Multi-Stage Recruitment Portal',
  },
  {
    feature: 'White-Label Brand & Feature Gating',
    legacy: 'Hardcoded branding & rigid monolithic scripts',
    ours: 'Per-tenant custom domain, logo, color theme & 19 manual ON/OFF switches',
  },
  {
    feature: 'Go-Live & Support Model',
    legacy: 'Weeks of fragile PHP server patching',
    ours: 'Structured 6-step onboarding tracker & instant 7-day branded evaluation link',
  },
];

function formatBdt(val: number): string {
  return `৳${Math.round(val).toLocaleString('en-BD')}`;
}

export const PublicSaasShowcasePage: React.FC<PublicSaasShowcasePageProps> = ({
  onBackToLogin,
  onOpenPublicStatus,
}) => {
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(true);
  const [vendorCompany, setVendorCompany] = useState('FiberCore Enterprise Technologies Ltd.');
  const [supportEmail, setSupportEmail] = useState('sales@fibercore-isp.com');
  const [supportHotline, setSupportHotline] = useState('+880 1700-009900');
  const [activeTenantsCount, setActiveTenantsCount] = useState(12);
  const [managedOnuCapacity, setManagedOnuCapacity] = useState(120000);

  // Interactive Pricing Calculator state
  const [calcOnus, setCalcOnus] = useState(3500);
  const [calcPops, setCalcPops] = useState(6);
  const [annualBilling, setAnnualBilling] = useState(false);

  // Demo Request Form state
  const [ispCompanyName, setIspCompanyName] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactPhone, setContactPhone] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [cityOrDivision, setCityOrDivision] = useState('Dhaka Division');
  const [estimatedOnus, setEstimatedOnus] = useState(3500);
  const [popCount, setPopCount] = useState(6);
  const [referralPartnerCode, setReferralPartnerCode] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [submittedLead, setSubmittedLead] = useState<SaasProspectLead | null>(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    ispApi
      .getPublicShowcase()
      .then((res) => {
        if (!active) return;
        setEnabled(res.enabled);
        if (res.vendorCompany) setVendorCompany(res.vendorCompany);
        if (res.supportEmail) setSupportEmail(res.supportEmail);
        if (res.supportHotline) setSupportHotline(res.supportHotline);
        if (typeof res.activeIspTenantsCount === 'number') setActiveTenantsCount(res.activeIspTenantsCount);
        if (typeof res.managedOnuCapacity === 'number') setManagedOnuCapacity(res.managedOnuCapacity);
      })
      .catch(() => {
        // Fallback to defaults if server momentarily unreachable
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const recommendedPlan: SaasPlan = useMemo(() => {
    if (calcOnus > 10000 || calcPops > 15) return 'NTTN Carrier Unlimited';
    if (calcOnus > 1000 || calcPops > 3) return 'National ISP Pro';
    return 'Starter';
  }, [calcOnus, calcPops]);

  const baseMonthlyForCalc = useMemo(() => {
    if (recommendedPlan === 'NTTN Carrier Unlimited') return 120000;
    if (recommendedPlan === 'National ISP Pro') return 55000;
    return 18000;
  }, [recommendedPlan]);

  const effectiveMonthlyBdt = annualBilling ? Math.round(baseMonthlyForCalc * 0.85) : baseMonthlyForCalc;
  const annualSavingsBdt = Math.round(baseMonthlyForCalc * 12 * 0.15);

  function applyCalculatorToForm(planOverride?: SaasPlan) {
    if (planOverride === 'Starter') {
      setEstimatedOnus(Math.min(calcOnus, 1000));
      setPopCount(Math.min(calcPops, 3));
    } else if (planOverride === 'National ISP Pro') {
      setEstimatedOnus(Math.max(1500, Math.min(calcOnus, 10000)));
      setPopCount(Math.max(4, Math.min(calcPops, 15)));
    } else if (planOverride === 'NTTN Carrier Unlimited') {
      setEstimatedOnus(Math.max(12000, calcOnus));
      setPopCount(Math.max(16, calcPops));
    } else {
      setEstimatedOnus(calcOnus);
      setPopCount(calcPops);
    }
    const el = document.getElementById('request-demo-form');
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  async function handleSubmitDemo(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);
    if (!ispCompanyName.trim() || !contactName.trim() || !contactPhone.trim()) {
      setFormError('Please provide your ISP Company Name, Contact Name, and Mobile / WhatsApp number.');
      return;
    }
    setSubmitting(true);
    try {
      const res = await ispApi.submitPublicShowcaseLead({
        ispCompanyName: ispCompanyName.trim(),
        contactName: contactName.trim(),
        contactPhone: contactPhone.trim(),
        contactEmail: contactEmail.trim() || undefined,
        cityOrDivision,
        estimatedOnus: Math.max(50, Number(estimatedOnus) || 500),
        popCount: Math.max(1, Number(popCount) || 1),
        referralPartnerCode: referralPartnerCode.trim() || undefined,
        notes: notes.trim() || undefined,
      });
      setSubmittedLead(res.lead);
    } catch (err) {
      setFormError(err instanceof Error ? err.message : 'Unable to submit demo request right now.');
    } finally {
      setSubmitting(false);
    }
  }

  if (loading) {
    return (
      <div className="min-h-screen bg-[#060d18] text-slate-200 flex items-center justify-center p-6">
        <div className="text-center space-y-2">
          <div className="mx-auto h-8 w-8 rounded-full border-2 border-cyan-500/30 border-t-cyan-400 animate-spin" />
          <p className="text-xs font-mono uppercase tracking-wider text-slate-400">
            Loading Enterprise SaaS Showcase...
          </p>
        </div>
      </div>
    );
  }

  if (!enabled) {
    return (
      <div className="min-h-screen bg-[#060d18] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-800 bg-[#0b1324] p-7 text-center space-y-4">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-300">
            <Lock className="h-5 w-5" />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white">Public Showcase Temporarily Paused</h1>
            <p className="mt-1.5 text-xs text-slate-400 leading-relaxed">
              The public product catalog and demo booking page has been manually switched off by the Master Owner.
              For private National ISP onboarding or custom SLA proposals, contact our enterprise desk directly.
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs text-slate-300 space-y-1">
            <div className="font-semibold text-white">{vendorCompany}</div>
            <div className="flex items-center justify-center gap-3 text-slate-400">
              <span>{supportHotline}</span>
              <span>·</span>
              <span>{supportEmail}</span>
            </div>
          </div>
          <button
            type="button"
            onClick={onBackToLogin}
            className="w-full rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition"
          >
            Return to Portal Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#060d18] text-slate-100 selection:bg-cyan-500/30 selection:text-cyan-100">
      {/* Top Navigation */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#060d18]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/40 bg-cyan-500/10 text-cyan-300 font-black text-sm">
              FC
            </div>
            <div>
              <div className="text-sm font-bold tracking-tight text-white">{vendorCompany}</div>
              <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-400">
                National ISP &amp; NTTN Carrier OSS/BSS Platform
              </div>
            </div>
          </div>

          <nav className="hidden md:flex items-center gap-6 text-xs font-medium text-slate-300">
            <a href="#capabilities" className="hover:text-cyan-300 transition">Capabilities</a>
            <a href="#comparison" className="hover:text-cyan-300 transition">Why Switch</a>
            <a href="#pricing-calc" className="hover:text-cyan-300 transition">Pricing Calculator</a>
            <a href="#request-demo-form" className="hover:text-cyan-300 transition">7-Day Branded Demo</a>
          </nav>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onOpenPublicStatus}
              className="hidden sm:inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900/70 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-emerald-500/50 hover:text-emerald-300 transition"
            >
              <Activity className="h-3.5 w-3.5 text-emerald-400" />
              Live Status
            </button>
            <button
              type="button"
              onClick={onBackToLogin}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-1.5 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition"
            >
              Portal Sign In
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-slate-800/80">
        <div
          className="pointer-events-none absolute inset-0 opacity-25"
          style={{
            backgroundImage:
              'radial-gradient(circle at 20% 20%, rgba(6,182,212,0.22), transparent 45%), radial-gradient(circle at 80% 10%, rgba(16,185,129,0.16), transparent 40%)',
          }}
        />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-6">
              <div className="text-[11px] font-mono uppercase tracking-[0.2em] text-cyan-400">
                White-Label Multi-Tenant SaaS · Built for Bangladesh ISPs &amp; Carriers
              </div>
              <h1 className="text-3xl font-black tracking-tight text-white sm:text-5xl leading-[1.1]">
                One Carrier-Grade Portal to Run Every POP, OLT, MikroTik &amp; Taka.
              </h1>
              <p className="max-w-2xl text-sm sm:text-base text-slate-300 leading-relaxed">
                Replace fragmented billing scripts, manual OLT SSH windows, and Excel sheets with one
                white-labeled OSS/BSS platform. Launch under your own domain &amp; logo with 19
                manually switchable enterprise modules — from BTRC IPDR &amp; Mushak 6.3 VAT to DDoS RTBH Shield.
              </p>

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <a
                  href="#request-demo-form"
                  className="inline-flex items-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-cyan-400 transition"
                >
                  Book Free 7-Day Branded Demo
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="#pricing-calc"
                  className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-slate-900/80 px-5 py-3 text-sm font-semibold text-slate-100 hover:border-cyan-500/50 transition"
                >
                  <Calculator className="h-4 w-4 text-cyan-400" />
                  Calculate ONU &amp; POP Plan
                </a>
              </div>
            </div>

            {/* Executive Telemetry Proof Card */}
            <div className="lg:col-span-5">
              <div className="rounded-2xl border border-slate-800 bg-[#0b1324] p-6 space-y-5">
                <div className="flex items-center justify-between border-b border-slate-800 pb-3">
                  <div>
                    <div className="text-xs font-semibold text-white">Platform Deployment Footprint</div>
                    <div className="text-[11px] text-slate-400">Production multi-tenant SaaS capacity</div>
                  </div>
                  <Server className="h-5 w-5 text-cyan-400" />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                    <div className="text-[10px] font-mono uppercase text-slate-400">Active ISP Tenants</div>
                    <div className="mt-1 text-2xl font-black tabular-nums text-white">
                      {activeTenantsCount}+
                    </div>
                    <div className="text-[11px] text-emerald-400">White-label live nodes</div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                    <div className="text-[10px] font-mono uppercase text-slate-400">ONU License Scale</div>
                    <div className="mt-1 text-2xl font-black tabular-nums text-cyan-300">
                      {managedOnuCapacity.toLocaleString('en-BD')}
                    </div>
                    <div className="text-[11px] text-slate-400">GPON / EPON / XGPON</div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                    <div className="text-[10px] font-mono uppercase text-slate-400">Modular Controls</div>
                    <div className="mt-1 text-2xl font-black tabular-nums text-white">19</div>
                    <div className="text-[11px] text-slate-400">Manual ON/OFF switches</div>
                  </div>
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3.5">
                    <div className="text-[10px] font-mono uppercase text-slate-400">Role-Based Portals</div>
                    <div className="mt-1 text-2xl font-black tabular-nums text-emerald-300">8</div>
                    <div className="text-[11px] text-slate-400">Head to Client Self-Care</div>
                  </div>
                </div>

                <div className="rounded-xl border border-cyan-500/20 bg-cyan-500/5 px-3.5 py-2.5 text-xs text-slate-300">
                  Go live in <strong className="text-white">under 72 hours</strong> with guided MikroTik API sync, OLT SNMP polling, and subscriber CSV migration.
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Core Modules Grid */}
      <section id="capabilities" className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="max-w-2xl space-y-2 mb-8">
          <div className="text-[11px] font-mono uppercase tracking-widest text-cyan-400">
            End-to-End ISP Architecture
          </div>
          <h2 className="text-2xl font-black text-white sm:text-3xl">
            Every Department Unified Under Your Brand
          </h2>
          <p className="text-sm text-slate-400">
            Designed specifically for Bangladeshi National ISPs, zonal operators, and NTTN resellers — with dedicated workflows for NOC, Field, Marketing, Billing, Call Center, and Subscribers.
          </p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {CORE_MODULES.map((mod) => {
            const Icon = mod.icon;
            return (
              <div
                key={mod.title}
                className="rounded-xl border border-slate-800 bg-[#0b1324] p-5 hover:border-cyan-500/40 transition"
              >
                <div className="mb-3 flex h-9 w-9 items-center justify-center rounded-lg border border-cyan-500/30 bg-cyan-500/10 text-cyan-300">
                  <Icon className="h-4.5 w-4.5" />
                </div>
                <h3 className="text-sm font-bold text-white">{mod.title}</h3>
                <p className="mt-2 text-xs text-slate-400 leading-relaxed">{mod.desc}</p>
              </div>
            );
          })}
        </div>
      </section>

      {/* Comparison Table */}
      <section id="comparison" className="border-y border-slate-800/80 bg-[#081020]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="max-w-2xl space-y-2 mb-8">
            <div className="text-[11px] font-mono uppercase tracking-widest text-emerald-400">
              Competitive Advantage
            </div>
            <h2 className="text-2xl font-black text-white sm:text-3xl">
              Legacy ISP Billing Scripts vs. FiberCore Enterprise
            </h2>
            <p className="text-sm text-slate-400">
              Why National ISPs migrate away from disconnected PHP billing tools to an integrated optical &amp; carrier platform.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0b1324]">
            <table className="w-full min-w-[700px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 bg-slate-950/70 text-[11px] uppercase tracking-wider text-slate-400">
                  <th className="px-5 py-3.5 font-semibold">Operational Capability</th>
                  <th className="px-5 py-3.5 font-semibold text-rose-300">Legacy Billing Scripts</th>
                  <th className="px-5 py-3.5 font-semibold text-cyan-300">FiberCore Enterprise Portal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.feature} className="hover:bg-slate-900/40">
                    <td className="px-5 py-3.5 font-semibold text-white">{row.feature}</td>
                    <td className="px-5 py-3.5 text-slate-400">
                      <span className="inline-flex items-start gap-2">
                        <X className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400" />
                        <span>{row.legacy}</span>
                      </span>
                    </td>
                    <td className="px-5 py-3.5 text-slate-200">
                      <span className="inline-flex items-start gap-2">
                        <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span>{row.ours}</span>
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* Interactive ONU & POP Pricing Calculator */}
      <section id="pricing-calc" className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
        <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between mb-8">
          <div className="max-w-2xl space-y-2">
            <div className="text-[11px] font-mono uppercase tracking-widest text-cyan-400">
              Transparent SaaS Licensing
            </div>
            <h2 className="text-2xl font-black text-white sm:text-3xl">
              Interactive ONU &amp; POP Plan Calculator
            </h2>
            <p className="text-sm text-slate-400">
              Adjust your active subscriber ONUs and POP footprint to preview the right tier instantly.
            </p>
          </div>

          <div className="inline-flex items-center rounded-xl border border-slate-800 bg-[#0b1324] p-1 text-xs">
            <button
              type="button"
              onClick={() => setAnnualBilling(false)}
              className={`rounded-lg px-3.5 py-2 font-semibold transition ${
                !annualBilling ? 'bg-cyan-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Monthly Billing
            </button>
            <button
              type="button"
              onClick={() => setAnnualBilling(true)}
              className={`rounded-lg px-3.5 py-2 font-semibold transition ${
                annualBilling ? 'bg-emerald-500 text-slate-950' : 'text-slate-300 hover:text-white'
              }`}
            >
              Annual (Save 15%)
            </button>
          </div>
        </div>

        {/* Sliders Panel */}
        <div className="mb-8 grid gap-6 rounded-2xl border border-slate-800 bg-[#0b1324] p-6 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7 space-y-5">
            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-semibold text-slate-200">Active ONU / Subscriber Scale</span>
                <span className="font-mono text-sm font-bold tabular-nums text-cyan-300">
                  {calcOnus.toLocaleString('en-BD')} ONUs
                </span>
              </div>
              <input
                type="range"
                min={200}
                max={50000}
                step={200}
                value={calcOnus}
                onChange={(e) => setCalcOnus(Number(e.target.value))}
                className="w-full accent-cyan-400 cursor-pointer"
              />
              <div className="mt-1 flex justify-between text-[10px] font-mono text-slate-500">
                <span>200 ONUs</span>
                <span>1,000</span>
                <span>10,000</span>
                <span>50,000+ ONUs</span>
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between text-xs mb-2">
                <span className="font-semibold text-slate-200">Total POP Locations</span>
                <span className="font-mono text-sm font-bold tabular-nums text-emerald-300">
                  {calcPops} {calcPops === 1 ? 'POP' : 'POPs'}
                </span>
              </div>
              <input
                type="range"
                min={1}
                max={60}
                step={1}
                value={calcPops}
                onChange={(e) => setCalcPops(Number(e.target.value))}
                className="w-full accent-emerald-400 cursor-pointer"
              />
              <div className="mt-1 flex justify-between text-[10px] font-mono text-slate-500">
                <span>1 POP</span>
                <span>3 POPs</span>
                <span>15 POPs</span>
                <span>60 POPs</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 rounded-xl border border-cyan-500/30 bg-slate-950/80 p-5 space-y-3">
            <div className="text-[10px] font-mono uppercase tracking-wider text-cyan-400">
              Recommended Tier for Your Network
            </div>
            <div className="text-xl font-black text-white">{recommendedPlan}</div>
            <div className="flex items-baseline gap-2">
              <span className="text-3xl font-black tabular-nums text-cyan-300">
                {formatBdt(effectiveMonthlyBdt)}
              </span>
              <span className="text-xs text-slate-400">/ month (+5% VAT)</span>
            </div>
            {annualBilling ? (
              <div className="text-xs text-emerald-400">
                Annual contract saves <strong>{formatBdt(annualSavingsBdt)}</strong> per year.
              </div>
            ) : (
              <div className="text-xs text-slate-400">
                Switch to Annual billing to save {formatBdt(annualSavingsBdt)}/yr.
              </div>
            )}
            <button
              type="button"
              onClick={() => applyCalculatorToForm()}
              className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-cyan-400 transition"
            >
              Lock Estimate &amp; Request 7-Day Demo
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* 3 Pricing Tiers */}
        <div className="grid gap-5 lg:grid-cols-3">
          {PLAN_CARDS.map((card) => {
            const isRecommended = card.plan === recommendedPlan;
            const displayPrice = annualBilling
              ? Math.round(card.monthlyBdt * 0.85)
              : card.monthlyBdt;
            return (
              <div
                key={card.plan}
                className={`flex flex-col justify-between rounded-2xl border p-6 transition ${
                  isRecommended
                    ? 'border-cyan-400 bg-[#0d182d] shadow-[0_0_30px_rgba(6,182,212,0.12)]'
                    : 'border-slate-800 bg-[#0b1324]'
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-lg font-bold text-white">{card.plan}</h3>
                    {isRecommended && (
                      <span className="rounded bg-cyan-500/20 border border-cyan-400/40 px-2 py-0.5 text-[10px] font-mono uppercase text-cyan-300">
                        Best Match
                      </span>
                    )}
                  </div>
                  <p className="mt-1.5 text-xs text-slate-400">{card.tagline}</p>

                  <div className="mt-5 flex items-baseline gap-1.5">
                    <span className="text-3xl font-black tabular-nums text-white">
                      {formatBdt(displayPrice)}
                    </span>
                    <span className="text-xs text-slate-400">/ month</span>
                  </div>
                  <div className="mt-1 flex items-center gap-3 text-[11px] font-mono text-cyan-300">
                    <span>{card.maxOnus}</span>
                    <span>·</span>
                    <span>{card.popRange}</span>
                  </div>

                  <ul className="mt-5 space-y-2.5 border-t border-slate-800 pt-4 text-xs text-slate-300">
                    {card.highlights.map((h) => (
                      <li key={h} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span>{h}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() => applyCalculatorToForm(card.plan)}
                  className={`mt-6 w-full rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                    isRecommended
                      ? 'bg-cyan-500 text-slate-950 hover:bg-cyan-400'
                      : 'border border-slate-700 bg-slate-900 text-slate-100 hover:border-cyan-500/50'
                  }`}
                >
                  Select {card.plan}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      {/* Request Free 7-Day Branded Demo Form */}
      <section id="request-demo-form" className="border-t border-slate-800/80 bg-[#081020]">
        <div className="mx-auto max-w-5xl px-4 py-14 sm:px-6">
          <div className="rounded-2xl border border-slate-800 bg-[#0b1324] p-6 sm:p-8">
            <div className="grid gap-8 lg:grid-cols-12">
              <div className="lg:col-span-5 space-y-4">
                <div className="text-[11px] font-mono uppercase tracking-widest text-cyan-400">
                  Zero-Risk Trial Sandbox
                </div>
                <h2 className="text-2xl font-black text-white">
                  Request Your Free 7-Day Branded Demo
                </h2>
                <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                  We spin up a live sandbox branded with <strong>your ISP company logo, color palette, and custom domain preview</strong> so your MD, NOC team, and billing desk can test every workflow before signing.
                </p>

                <div className="space-y-3 pt-2 text-xs text-slate-300">
                  <div className="flex items-start gap-2.5">
                    <Layers className="mt-0.5 h-4 w-4 text-cyan-400 shrink-0" />
                    <span>Includes all 8 portals (Head Ops, System Engr, NOC, Field, Call Center, Marketing, Reseller &amp; Client).</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Cpu className="mt-0.5 h-4 w-4 text-emerald-400 shrink-0" />
                    <span>Direct submission goes straight to our Enterprise Onboarding Desk for same-day activation.</span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Phone className="mt-0.5 h-4 w-4 text-cyan-400 shrink-0" />
                    <span>Direct Hotline: <strong className="text-white">{supportHotline}</strong></span>
                  </div>
                  <div className="flex items-start gap-2.5">
                    <Mail className="mt-0.5 h-4 w-4 text-cyan-400 shrink-0" />
                    <span>Enterprise Desk: <strong className="text-white">{supportEmail}</strong></span>
                  </div>
                </div>
              </div>

              <div className="lg:col-span-7">
                {submittedLead ? (
                  <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-6 space-y-4">
                    <div className="flex items-center gap-3">
                      <CheckCircle2 className="h-7 w-7 text-emerald-400 shrink-0" />
                      <div>
                        <h3 className="text-base font-bold text-white">
                          Demo Request Received &amp; Logged!
                        </h3>
                        <p className="text-xs text-emerald-200">
                          Reference ID: <span className="font-mono font-bold">{submittedLead.id}</span>
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-slate-200 leading-relaxed">
                      Thank you, <strong>{submittedLead.contactName}</strong>. Our Master Owner &amp;
                      Enterprise Onboarding Desk has registered <strong>{submittedLead.ispCompanyName}</strong>{' '}
                      for a customized 7-day branded evaluation on the{' '}
                      <strong className="text-cyan-300">{submittedLead.recommendedPlan}</strong> tier (
                      <span className="font-mono">{formatBdt(submittedLead.quotedMonthlyBdt)}/mo</span>).
                      We will send your private demo link on WhatsApp ({submittedLead.contactPhone}) shortly.
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setSubmittedLead(null);
                        setIspCompanyName('');
                        setContactName('');
                        setContactPhone('');
                        setContactEmail('');
                        setNotes('');
                      }}
                      className="rounded-lg border border-emerald-400/40 bg-slate-950/60 px-4 py-2 text-xs font-semibold text-emerald-200 hover:bg-slate-900 transition"
                    >
                      Submit Another ISP Inquiry
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleSubmitDemo} className="space-y-4">
                    {formError && (
                      <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                        {formError}
                      </div>
                    )}

                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                          ISP Company Name *
                        </label>
                        <input
                          type="text"
                          required
                          value={ispCompanyName}
                          onChange={(e) => setIspCompanyName(e.target.value)}
                          placeholder="e.g. Padma Fiber Communications Ltd."
                          className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                          Your Full Name &amp; Designation *
                        </label>
                        <input
                          type="text"
                          required
                          value={contactName}
                          onChange={(e) => setContactName(e.target.value)}
                          placeholder="e.g. Tariqul Islam (Managing Director)"
                          className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                          Mobile / WhatsApp Number *
                        </label>
                        <input
                          type="text"
                          required
                          value={contactPhone}
                          onChange={(e) => setContactPhone(e.target.value)}
                          placeholder="+880 17XX-XXXXXX"
                          className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                          Corporate Email (Optional)
                        </label>
                        <input
                          type="email"
                          value={contactEmail}
                          onChange={(e) => setContactEmail(e.target.value)}
                          placeholder="noc@yourisp.net.bd"
                          className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid gap-3.5 sm:grid-cols-3">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                          Primary Coverage
                        </label>
                        <select
                          value={cityOrDivision}
                          onChange={(e) => setCityOrDivision(e.target.value)}
                          className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-xs text-white focus:border-cyan-400 focus:outline-none"
                        >
                          {DIVISIONS.map((d) => (
                            <option key={d} value={d}>
                              {d}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                          Estimated ONUs
                        </label>
                        <input
                          type="number"
                          min={50}
                          max={250000}
                          value={estimatedOnus}
                          onChange={(e) => setEstimatedOnus(Number(e.target.value))}
                          className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-xs font-mono text-white focus:border-cyan-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                          Total POPs
                        </label>
                        <input
                          type="number"
                          min={1}
                          max={200}
                          value={popCount}
                          onChange={(e) => setPopCount(Number(e.target.value))}
                          className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3 py-2.5 text-xs font-mono text-white focus:border-cyan-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <div className="grid gap-3.5 sm:grid-cols-2">
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                          Partner / Referral Code (Optional)
                        </label>
                        <input
                          type="text"
                          value={referralPartnerCode}
                          onChange={(e) => setReferralPartnerCode(e.target.value)}
                          placeholder="e.g. PRT-DHAKA01"
                          className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-xs font-mono uppercase text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-300 mb-1">
                          OLT / Router Brand or Specific Needs
                        </label>
                        <input
                          type="text"
                          value={notes}
                          onChange={(e) => setNotes(e.target.value)}
                          placeholder="e.g. 6x VSOL GPON, CCR2116, bKash Webhook"
                          className="w-full rounded-xl border border-slate-700 bg-slate-950/80 px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-cyan-400 focus:outline-none"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-cyan-500 px-5 py-3 text-xs font-bold text-slate-950 hover:bg-cyan-400 disabled:opacity-60 transition"
                    >
                      {submitting ? 'Submitting Demo Request...' : 'Request Free 7-Day Branded Demo'}
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </form>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-[#050a14] py-6">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-3 px-4 text-xs text-slate-400 sm:flex-row sm:px-6">
          <div>
            © {new Date().getFullYear()} <span className="font-semibold text-slate-200">{vendorCompany}</span> ·
            Enterprise ISP OSS/BSS Suite
          </div>
          <div className="flex items-center gap-4">
            <button type="button" onClick={onOpenPublicStatus} className="hover:text-emerald-300 transition">
              Network Status (/status)
            </button>
            <button type="button" onClick={onBackToLogin} className="hover:text-cyan-300 transition">
              Portal Sign In
            </button>
          </div>
        </div>
      </footer>
    </div>
  );
};

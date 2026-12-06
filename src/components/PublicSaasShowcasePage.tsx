import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Globe,
  Lock,
  Mail,
  MapPin,
  Network,
  Phone,
  Search,
  Server,
  ShieldCheck,
  Store,
  X,
} from 'lucide-react';
import heroTelecomNocImg from '../assets/images/hero_telecom_noc_1796573650491.jpg';
import fttxGisFiberMapImg from '../assets/images/fttx_gis_fiber_map_1796573649713.jpg';
import mikrotikCoreRackImg from '../assets/images/mikrotik_core_rack_1796573649567.jpg';
import { AuthSession, ispApi } from '../api/client';
import {
  DemoAccessRequest,
  DemoServiceInterest,
  MicroIspPlanTier,
  SaasPlan,
  SingleResellerOrder,
} from '../types';

interface PublicSaasShowcasePageProps {
  onOpenPortalLogin: () => void;
  onOpenPublicStatus: () => void;
  onOpenMasterOwner?: () => void;
  onLaunchDemoSession?: (session: AuthSession) => void;
}

const DEMO_SERVICE_OPTIONS: DemoServiceInterest[] = [
  'Full Enterprise OSS/BSS Suite',
  'Standalone MAC/POP Reseller Portal',
  'Custom FTTx Fiber GIS Mapping Service',
  'Hybrid AI + Human 16xxx Cloud PBX',
  'Multi-MikroTik & Juniper Core Automation',
];

const COMPARISON_ROWS: Array<{
  capability: string;
  legacy: string;
  ours: string;
}> = [
  {
    capability: 'Live FTTx GIS Fiber & Splitter Mapping',
    legacy: 'Paper diagrams, spreadsheets, or disconnected KML files',
    ours: 'Interactive GPS Lat/Long map with TJ-Box core splices, nearest-splitter auto-match & OTDR fault distance',
  },
  {
    capability: 'Multi-Vendor OLT Optical dBm Telemetry',
    legacy: 'Manual Telnet/SSH logins to check individual ONU power',
    ours: 'Real-time VSOL, BDCOM, Huawei & ZTE Rx dBm polling with automatic LOS critical alerts',
  },
  {
    capability: 'Core Juniper + Multi-MikroTik Router Pool',
    legacy: 'Single router script; manual PPPoE entry across POPs',
    ours: 'Unlimited POP MikroTik pooling via Direct API or WireGuard VPN with automatic zone-based routing',
  },
  {
    capability: 'Zero-TrxID bKash / Nagad Sync',
    legacy: 'Manual screenshot checks & delayed customer reconnects',
    ours: 'Automated webhook reconciliation, instant PPPoE unblock & Walled Garden self-pay redirect',
  },
  {
    capability: 'Reseller Overdraft Wallet & Rate Cards',
    legacy: 'Flat commission sheets & manual balance tracking',
    ours: 'Self-service /reseller portal with custom wholesale buy-rates, overdraft credit caps & white-label SMS',
  },
  {
    capability: 'Hybrid AI + Human 16xxx Cloud PBX & BTRC ERP',
    legacy: 'External call center tools & manual Excel VAT/IPDR files',
    ours: 'Built-in 16xxx AI/human call center workflows, BTRC IPDR NAT lookup & Mushak 6.3 VAT accounting',
  },
];

const ENTERPRISE_TIERS: Array<{
  plan: SaasPlan;
  monthlyBdt: number;
  onuCap: string;
  popCap: string;
}> = [
  { plan: 'Starter', monthlyBdt: 18000, onuCap: 'Up to 1,000 ONUs', popCap: '1–3 POPs' },
  { plan: 'National ISP Pro', monthlyBdt: 55000, onuCap: 'Up to 10,000 ONUs', popCap: '4–15 POPs' },
  { plan: 'NTTN Carrier Unlimited', monthlyBdt: 120000, onuCap: '50,000+ ONUs', popCap: '16–60+ POPs' },
];

const MICRO_ISP_CARDS: Array<{
  tier: MicroIspPlanTier;
  monthlyBdt: number;
  maxSubscribers: number;
  maxLinemen: number;
  summary: string;
  features: string[];
}> = [
  {
    tier: 'Micro-ISP 100',
    monthlyBdt: 1500,
    maxSubscribers: 100,
    maxLinemen: 1,
    summary: 'Launch a small neighborhood ISP business with zero server setup.',
    features: [
      'Up to 100 PPPoE / Static IP Subscribers',
      'Isolated /reseller Portal & Own Brand SMS Sender ID',
      '1 Local Lineman Account + Live ONU dBm Monitor',
      'bKash / Nagad Instant Wallet Recharge & PDF Invoices',
    ],
  },
  {
    tier: 'Micro-ISP 300',
    monthlyBdt: 2800,
    maxSubscribers: 300,
    maxLinemen: 3,
    summary: 'Scale across local blocks with bulk renewals & WireGuard MikroTik sync.',
    features: [
      'Up to 300 PPPoE / Static IP Subscribers',
      '3 Local Linemen Accounts + Multi-Select Bulk Renewals',
      'Custom Wholesale Rate Card + POP Router Auto-Provisioning',
      '৳12,000 Overdraft Credit Buffer + Priority NOC Escalation',
    ],
  },
  {
    tier: 'Micro-ISP 600',
    monthlyBdt: 4500,
    maxSubscribers: 600,
    maxLinemen: 5,
    summary: 'High-volume zone operator tier with dedicated OLT PON & VLAN scoping.',
    features: [
      'Up to 600 PPPoE / Static IP Subscribers',
      '5 Local Linemen Accounts + Dedicated VLAN / PON Mapping',
      '৳25,000 Overdraft Credit Buffer + Auto-OCR NID Intake',
      'Upgrade seamlessly to a White-Label Enterprise Subdomain anytime',
    ],
  },
];

function formatBdt(val: number): string {
  return `৳${Math.round(val).toLocaleString('en-BD')}`;
}

interface DemoAccessResult {
  request: DemoAccessRequest;
  demoCredentials: {
    headUserId: string;
    systemUserId: string;
    tempPassword: string;
    expiresAt: string;
  };
  emailDeliveryStatus: DemoAccessRequest['emailDeliveryStatus'];
  launchToken: string;
  message: string;
}

export const PublicSaasShowcasePage: React.FC<PublicSaasShowcasePageProps> = ({
  onOpenPortalLogin,
  onOpenPublicStatus,
  onOpenMasterOwner,
  onLaunchDemoSession,
}) => {
  const [loading, setLoading] = useState(true);
  const [enabled, setEnabled] = useState(true);
  const [vendorCompany, setVendorCompany] = useState('FiberCore OS');
  const [supportEmail, setSupportEmail] = useState('sales@fibercore-isp.com');
  const [supportHotline, setSupportHotline] = useState('+880 1700-009900');
  const [activeTenantsCount, setActiveTenantsCount] = useState(12);
  const [managedOnuCapacity, setManagedOnuCapacity] = useState(120000);

  // Interactive Subdomain Preview input
  const [previewBrandSlug, setPreviewBrandSlug] = useState('alpha-fiber');
  const [selectedEnterpriseTier, setSelectedEnterpriseTier] = useState<SaasPlan>('National ISP Pro');

  // Interactive "Request Demo Credentials (Auto-Email Reply)" Modal + Inline Form state
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [demoFullName, setDemoFullName] = useState('');
  const [demoCompany, setDemoCompany] = useState('');
  const [demoPhone, setDemoPhone] = useState('');
  const [demoEmail, setDemoEmail] = useState('');
  const [demoService, setDemoService] = useState<DemoServiceInterest>('Full Enterprise OSS/BSS Suite');
  const [demoNotes, setDemoNotes] = useState('');
  const [demoSubmitting, setDemoSubmitting] = useState(false);
  const [demoError, setDemoError] = useState<string | null>(null);
  const [demoResult, setDemoResult] = useState<DemoAccessResult | null>(null);
  const [launchingPortal, setLaunchingPortal] = useState<'system' | 'admin' | null>(null);
  const [copiedDemo, setCopiedDemo] = useState(false);

  // Micro-ISP Single Reseller Online Storefront state
  const [microPlan, setMicroPlan] = useState<MicroIspPlanTier>('Micro-ISP 100');
  const [microBrandName, setMicroBrandName] = useState('');
  const [microOwnerName, setMicroOwnerName] = useState('');
  const [microPhone, setMicroPhone] = useState('');
  const [microArea, setMicroArea] = useState('');
  const [microUsername, setMicroUsername] = useState('');
  const [microPassword, setMicroPassword] = useState('');
  const [microWalletTopUp, setMicroWalletTopUp] = useState(2000);
  const [microGateway, setMicroGateway] = useState<'bKash' | 'Nagad' | 'Rocket'>('bKash');
  const [microTrxId, setMicroTrxId] = useState('');
  const [microSenderNo, setMicroSenderNo] = useState('');
  const [microSubmitting, setMicroSubmitting] = useState(false);
  const [microError, setMicroError] = useState<string | null>(null);
  const [microOrderReceipt, setMicroOrderReceipt] = useState<SingleResellerOrder | null>(null);

  // Order Status Tracker state
  const [trackOrderNo, setTrackOrderNo] = useState('');
  const [trackPhone, setTrackPhone] = useState('');
  const [trackBusy, setTrackBusy] = useState(false);
  const [trackError, setTrackError] = useState<string | null>(null);
  const [trackResult, setTrackResult] = useState<{
    orderNo: string;
    ispBrandName: string;
    plan: MicroIspPlanTier;
    maxSubscribers: number;
    status: SingleResellerOrder['status'];
    provisionedUsername?: string;
    expiresAt?: string;
    loginPath: string;
  } | null>(null);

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
      .catch(() => {})
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const selectedMicroCard = useMemo(
    () => MICRO_ISP_CARDS.find((c) => c.tier === microPlan) || MICRO_ISP_CARDS[0],
    [microPlan]
  );

  const cleanSubdomain = useMemo(() => {
    const cleaned = previewBrandSlug
      .toLowerCase()
      .replace(/[^a-z0-9-]/g, '')
      .slice(0, 24);
    return cleaned || 'yourisp';
  }, [previewBrandSlug]);

  function openDemoModalWithService(service: DemoServiceInterest) {
    setDemoService(service);
    setDemoError(null);
    setDemoModalOpen(true);
  }

  async function handleRequestDemoAccess(e: React.FormEvent) {
    e.preventDefault();
    setDemoError(null);
    setDemoSubmitting(true);
    try {
      const res = await ispApi.requestDemoAccess({
        fullName: demoFullName.trim(),
        ispCompanyName: demoCompany.trim(),
        phone: demoPhone.trim(),
        email: demoEmail.trim(),
        interestedService: demoService,
        notes: demoNotes.trim() || undefined,
      });
      setDemoResult(res);
    } catch (err) {
      setDemoError(err instanceof Error ? err.message : 'Unable to send demo credentials right now.');
    } finally {
      setDemoSubmitting(false);
    }
  }

  async function handleLaunchSandbox(targetPortal: 'system' | 'admin') {
    if (!demoResult?.launchToken) return;
    setLaunchingPortal(targetPortal);
    setDemoError(null);
    try {
      const authSession = await ispApi.launchDemoSandbox(demoResult.launchToken, targetPortal);
      if (onLaunchDemoSession) {
        setDemoModalOpen(false);
        onLaunchDemoSession(authSession);
      } else {
        onOpenPortalLogin();
      }
    } catch (err) {
      setDemoError(err instanceof Error ? err.message : 'Unable to launch demo sandbox.');
    } finally {
      setLaunchingPortal(null);
    }
  }

  function copyDemoCredentials() {
    if (!demoResult) return;
    const text = [
      `FiberCore OS 48-Hour Demo Sandbox (${demoResult.request.ispCompanyName})`,
      `/head Portal User ID: ${demoResult.demoCredentials.headUserId}`,
      `/system Portal User ID: ${demoResult.demoCredentials.systemUserId}`,
      `Temporary Password: ${demoResult.demoCredentials.tempPassword}`,
      `Login URL: ${typeof window !== 'undefined' ? window.location.origin : ''}/login`,
    ].join('\n');
    if (typeof navigator !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text).catch(() => {});
    }
    setCopiedDemo(true);
    setTimeout(() => setCopiedDemo(false), 2000);
  }

  async function handleSubmitMicroOrder(e: React.FormEvent) {
    e.preventDefault();
    setMicroError(null);
    setMicroSubmitting(true);
    try {
      const res = await ispApi.submitSingleResellerOrder({
        ispBrandName: microBrandName.trim(),
        ownerName: microOwnerName.trim(),
        phone: microPhone.trim(),
        cityOrArea: microArea.trim(),
        preferredUsername: microUsername.trim().toLowerCase(),
        password: microPassword.trim(),
        plan: microPlan,
        initialWalletTopUpBdt: Math.max(0, Number(microWalletTopUp) || 0),
        paymentGateway: microGateway,
        paymentTrxId: microTrxId.trim().toUpperCase(),
        paymentSenderNumber: microSenderNo.trim() || microPhone.trim(),
      });
      setMicroOrderReceipt(res.order);
      setTrackOrderNo(res.order.orderNo);
      setTrackPhone(res.order.phone);
    } catch (err) {
      setMicroError(err instanceof Error ? err.message : 'Unable to submit order right now.');
    } finally {
      setMicroSubmitting(false);
    }
  }

  async function handleCheckOrderStatus(e: React.FormEvent) {
    e.preventDefault();
    setTrackError(null);
    setTrackResult(null);
    setTrackBusy(true);
    try {
      const res = await ispApi.checkSingleResellerOrderStatus(trackOrderNo.trim(), trackPhone.trim());
      setTrackResult(res);
    } catch (err) {
      setTrackError(err instanceof Error ? err.message : 'Order lookup failed.');
    } finally {
      setTrackBusy(false);
    }
  }

  const renderDemoFormContent = (compact?: boolean) => {
    if (demoResult) {
      return (
        <div className="space-y-4">
          <div className="rounded-xl border border-amber-400/35 bg-amber-500/10 p-4 space-y-2">
            <div className="flex items-start gap-2.5">
              <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
              <div>
                <h4 className="text-sm font-bold text-white">
                  Demo credentials for /head and /system have been sent to {demoResult.request.email}
                </h4>
                <p className="mt-1 text-xs text-slate-300">
                  Reference {demoResult.request.requestCode} · Delivery: {demoResult.emailDeliveryStatus}
                </p>
              </div>
            </div>
          </div>

          <div className="rounded-xl border border-slate-800 bg-[#070b14] p-4 space-y-2.5 font-mono text-xs">
            <div className="flex items-center justify-between text-[11px] text-slate-400 border-b border-slate-800 pb-2">
              <span>48-Hour Temporary Sandbox Credentials</span>
              <button
                type="button"
                onClick={copyDemoCredentials}
                className="inline-flex items-center gap-1 text-amber-300 hover:text-amber-200 whitespace-nowrap"
              >
                {copiedDemo ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copiedDemo ? 'Copied' : 'Copy All'}</span>
              </button>
            </div>
            <div className="grid gap-2 sm:grid-cols-2">
              <div>
                <div className="text-[11px] text-slate-500">/head Portal User ID</div>
                <div className="font-bold text-white">{demoResult.demoCredentials.headUserId}</div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500">/system Portal User ID</div>
                <div className="font-bold text-white">{demoResult.demoCredentials.systemUserId}</div>
              </div>
            </div>
            <div>
              <div className="text-[11px] text-slate-500">Temporary Password</div>
              <div className="font-bold text-amber-300">{demoResult.demoCredentials.tempPassword}</div>
            </div>
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              disabled={launchingPortal !== null}
              onClick={() => void handleLaunchSandbox('system')}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 py-3 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-50 transition whitespace-nowrap"
            >
              <span>{launchingPortal === 'system' ? 'Launching /head...' : '1-Click Launch /head Sandbox'}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={launchingPortal !== null}
              onClick={() => void handleLaunchSandbox('admin')}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-slate-900 px-4 py-3 text-xs font-semibold text-white hover:border-amber-400/60 disabled:opacity-50 transition whitespace-nowrap"
            >
              <span>{launchingPortal === 'admin' ? 'Launching /system...' : '1-Click Launch /system Sandbox'}</span>
              <ExternalLink className="h-3.5 w-3.5 text-amber-300" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setDemoResult(null);
              setDemoError(null);
            }}
            className="text-xs text-slate-400 hover:text-white underline-offset-4 hover:underline"
          >
            Request credentials for another ISP company
          </button>
        </div>
      );
    }

    return (
      <form onSubmit={handleRequestDemoAccess} className="space-y-3.5">
        {demoError && (
          <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
            {demoError}
          </div>
        )}

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Full Name</label>
            <input
              type="text"
              required
              value={demoFullName}
              onChange={(e) => setDemoFullName(e.target.value)}
              placeholder="e.g. Tariqul Islam"
              className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">ISP / Company Name</label>
            <input
              type="text"
              required
              value={demoCompany}
              onChange={(e) => setDemoCompany(e.target.value)}
              placeholder="e.g. Padma Fiber Ltd."
              className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Mobile / WhatsApp Number</label>
            <input
              type="text"
              required
              value={demoPhone}
              onChange={(e) => setDemoPhone(e.target.value)}
              placeholder="+880 17XX-XXXXXX"
              className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">Official Email</label>
            <input
              type="email"
              required
              value={demoEmail}
              onChange={(e) => setDemoEmail(e.target.value)}
              placeholder="director@yourisp.net.bd"
              className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="mb-1 block text-xs font-medium text-slate-300">Interested Service</label>
          <select
            value={demoService}
            onChange={(e) => setDemoService(e.target.value as DemoServiceInterest)}
            className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3.5 py-2.5 text-xs text-white focus:border-amber-400 focus:outline-none"
          >
            {DEMO_SERVICE_OPTIONS.map((opt) => (
              <option key={opt} value={opt}>
                {opt}
              </option>
            ))}
          </select>
        </div>

        {!compact && (
          <div>
            <label className="mb-1 block text-xs font-medium text-slate-300">
              OLT / MikroTik Count or Custom Subdomain Note (Optional)
            </label>
            <input
              type="text"
              value={demoNotes}
              onChange={(e) => setDemoNotes(e.target.value)}
              placeholder="e.g. 4x VSOL GPON, 3x CCR2116, want alpha.ourdomain.com"
              className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
            />
          </div>
        )}

        <button
          type="submit"
          disabled={demoSubmitting}
          className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-xs font-bold text-slate-950 hover:bg-amber-300 disabled:opacity-60 transition whitespace-nowrap"
        >
          <Mail className="h-4 w-4" />
          <span>
            {demoSubmitting
              ? 'Dispatching /head & /system Credentials...'
              : 'Send /head & /system Demo Password to Email'}
          </span>
        </button>
      </form>
    );
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#060912] text-slate-200 flex items-center justify-center p-6">
        <div className="text-center space-y-3">
          <div className="mx-auto h-8 w-8 rounded-full border-2 border-amber-400/25 border-t-amber-400 animate-spin" />
          <p className="text-xs text-slate-400">Loading Telecom OSS/BSS Platform...</p>
        </div>
      </div>
    );
  }

  if (!enabled) {
    return (
      <div className="min-h-screen bg-[#060912] text-slate-100 flex items-center justify-center p-6">
        <div className="max-w-md w-full rounded-2xl border border-slate-800 bg-[#0c111e] p-8 text-center space-y-5">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-400/10 text-amber-300">
            <Lock className="h-5 w-5" />
          </div>
          <div className="space-y-1.5">
            <h1 className="text-lg font-bold text-white">Public Showcase Temporarily Paused</h1>
            <p className="text-xs text-slate-400 leading-relaxed">
              The public storefront is currently paused by the software owner. Existing tenant staff can still sign in directly below.
            </p>
          </div>
          <div className="text-xs text-slate-300">
            {vendorCompany} · {supportHotline} · {supportEmail}
          </div>
          <button
            type="button"
            onClick={onOpenPortalLogin}
            className="w-full rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300 transition"
          >
            Open Tenant Portal Sign In
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#060912] text-slate-100 selection:bg-amber-400/30 selection:text-amber-100">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-[#060912]/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-4 py-4 sm:px-6">
          <a
            href="/"
            className="text-base font-bold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            {vendorCompany}
          </a>

          <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-slate-300">
            <a
              href="#comparison"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Why Switch
            </a>
            <a
              href="#modular-services"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Services
            </a>
            <a
              href="#micro-isp-store"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Single Reseller
            </a>
            <a
              href="#demo-sandbox"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Demo Sandbox
            </a>
            <button
              type="button"
              onClick={onOpenPublicStatus}
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Network Status
            </button>
          </nav>

          <div className="flex items-center shrink-0">
            <button
              type="button"
              onClick={onOpenPortalLogin}
              className="inline-flex items-center gap-2 rounded-lg bg-amber-400 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 transition whitespace-nowrap shrink-0"
            >
              <span>Portal Sign In</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      </header>

      {/* Hero Section & White-Label Tenant Subdomain Showcase */}
      <section className="relative border-b border-slate-800/80">
        <div
          className="pointer-events-none absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              'radial-gradient(circle at 14% 18%, rgba(245,158,11,0.18), transparent 44%), radial-gradient(circle at 86% 20%, rgba(14,165,233,0.14), transparent 42%)',
          }}
        />
        <div className="relative mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:py-20">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-stretch">
            {/* Left Proposition Column */}
            <div className="lg:col-span-6 flex flex-col justify-between space-y-8">
              <div className="space-y-5">
                <p className="text-xs font-medium text-amber-300">
                  Carrier-Grade Telecom OSS/BSS · Dedicated White-Label Subdomains for Every ISP
                </p>

                <h1
                  className="font-bold tracking-tight text-white leading-[1.08]"
                  style={{
                    fontSize: 'clamp(2.25rem, 4vw, 3.6rem)',
                    textWrap: 'balance',
                  }}
                >
                  Run Every POP, OLT, FTTx Fiber Core &amp; Reseller Under Your Own Domain.
                </h1>

                <p className="max-w-xl text-sm sm:text-base text-slate-300 leading-relaxed">
                  Unify Multi-MikroTik and Juniper core automation, live GPS FTTx fiber mapping,
                  multi-vendor OLT optical telemetry, Zero-TrxID bKash billing, and Hybrid AI 16xxx
                  Cloud PBX inside one white-label platform deployed at{' '}
                  <span className="font-mono text-amber-200">{cleanSubdomain}.fibercore.app</span>{' '}
                  or your own custom domain with your logo and brand theme.
                </p>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => openDemoModalWithService('Full Enterprise OSS/BSS Suite')}
                    className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-xs sm:text-sm font-bold text-slate-950 hover:bg-amber-300 transition whitespace-nowrap"
                  >
                    <Mail className="h-4 w-4" />
                    <span>Get /head &amp; /system Demo Password via Email</span>
                  </button>
                  <a
                    href="#modular-services"
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0d1322] px-5 py-3 text-xs sm:text-sm font-semibold text-slate-100 hover:border-amber-400/50 transition whitespace-nowrap"
                  >
                    <span>Order FTTx Map / Reseller Portal</span>
                    <ArrowRight className="h-4 w-4 text-amber-300" />
                  </a>
                </div>
              </div>

              {/* Interactive White-Label Subdomain Previewer */}
              <div className="rounded-xl border border-slate-800 bg-[#0c111e]/90 backdrop-blur p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                  <span className="font-medium text-slate-200">White-Label Tenant Subdomain Preview</span>
                  <span className="font-mono text-[11px] text-amber-300">SSL Included · Zero Shared Branding</span>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <div className="flex flex-1 min-w-[220px] items-center rounded-lg border border-slate-700 bg-[#060912] px-3 py-2 font-mono text-xs">
                    <Globe className="mr-2 h-3.5 w-3.5 shrink-0 text-amber-300" />
                    <span className="text-slate-500">https://</span>
                    <input
                      type="text"
                      value={previewBrandSlug}
                      onChange={(e) => setPreviewBrandSlug(e.target.value)}
                      aria-label="Preview your ISP subdomain"
                      className="w-28 bg-transparent font-semibold text-white focus:outline-none"
                    />
                    <span className="text-slate-400">.fibercore.app</span>
                  </div>
                  <div className="font-mono text-[11px] text-slate-400">
                    /head · /system · /noc · /engr · /reseller · /client
                  </div>
                </div>
              </div>
            </div>

            {/* Right Dominant 16:9 Architectural NOC Visual */}
            <div className="lg:col-span-6">
              <div className="relative h-full min-h-[340px] overflow-hidden rounded-2xl border border-slate-800 bg-[#0c111e]">
                <img
                  src={heroTelecomNocImg}
                  alt="FiberCore Enterprise Telecom Network Operations Center"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#060912] via-[#060912]/45 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-6 space-y-2">
                  <p className="text-xs text-amber-300 font-medium">
                    Production Multi-Tenant Telecom Infrastructure
                  </p>
                  <p className="text-sm text-slate-200 max-w-md">
                    Every client ISP receives isolated tenant data, custom domain routing, and 8 role-locked operational portals out of the box.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Full-Width 4-Column Quantitative Proof Row below Hero Split */}
          <div className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4 border-t border-slate-800/80 pt-8">
            <div className="space-y-1">
              <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-white">
                {activeTenantsCount}+
              </div>
              <div className="text-xs text-slate-400">Active White-Label ISP Tenants Live</div>
            </div>
            <div className="space-y-1">
              <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-amber-300">
                {managedOnuCapacity.toLocaleString('en-BD')}
              </div>
              <div className="text-xs text-slate-400">GPON / EPON / XGS-PON ONU Capacity</div>
            </div>
            <div className="space-y-1">
              <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-white">
                8 Portals
              </div>
              <div className="text-xs text-slate-400">/head, /system, /noc, /engr, /marketing, /reseller, /client</div>
            </div>
            <div className="space-y-1">
              <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-white">
                &lt; 72 hrs
              </div>
              <div className="text-xs text-slate-400">White-Label Subdomain &amp; MikroTik Go-Live</div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Why Choose Us Over Legacy ISP Software */}
      <section id="comparison" className="border-b border-slate-800/80 bg-[#080d19]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 space-y-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-amber-300">Architecture Comparison</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Why Choose Us Over Legacy ISP Software
            </h2>
            <p className="text-sm text-slate-400">
              Built for modern Bangladeshi FTTx operators replacing fragile PHP billing panels and manual router scripts.
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0c111e]">
            <table className="w-full min-w-[740px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="border-b border-slate-800 bg-[#070b14] text-xs text-slate-400">
                  <th className="px-5 py-4 font-semibold text-slate-300">Operational Layer</th>
                  <th className="px-5 py-4 font-semibold text-slate-400">Legacy ISP Billing Tools</th>
                  <th className="px-5 py-4 font-semibold text-amber-300">{vendorCompany}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/80">
                {COMPARISON_ROWS.map((row) => (
                  <tr key={row.capability} className="hover:bg-slate-900/40 transition-colors">
                    <td className="px-5 py-4 font-semibold text-white">{row.capability}</td>
                    <td className="px-5 py-4 text-slate-400">
                      <span className="inline-flex items-start gap-2">
                        <X className="mt-0.5 h-4 w-4 shrink-0 text-rose-400" />
                        <span>{row.legacy}</span>
                      </span>
                    </td>
                    <td className="px-5 py-4 text-slate-200">
                      <span className="inline-flex items-start gap-2">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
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

      {/* Section 3: Modular & Standalone Service Packages (Asymmetric Bento Grid) */}
      <section id="modular-services" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 space-y-8">
        <div className="max-w-2xl space-y-2">
          <p className="text-xs font-medium text-amber-300">Flexible Deployment Models</p>
          <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Order Standalone Services or the Full Enterprise OSS/BSS Suite
          </h2>
          <p className="text-sm text-slate-400">
            Start with one high-ROI module — like city-wide FTTx Fiber GIS mapping or a standalone Reseller Portal — or deploy the complete carrier stack on your own domain.
          </p>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* 01. Full Enterprise OSS/BSS Suite (Marquee 7-col Card) */}
          <div className="lg:col-span-7 flex flex-col justify-between overflow-hidden rounded-2xl border border-amber-400/35 bg-[#0c111e]">
            <div className="relative h-52 overflow-hidden border-b border-slate-800 bg-[#070b14]">
              <img
                src={mikrotikCoreRackImg}
                alt="Carrier-grade core router and single-mode optical patch rack"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0c111e] via-[#0c111e]/40 to-transparent" />
              <div className="absolute bottom-4 left-6 right-6 flex items-end justify-between gap-4">
                <div>
                  <div className="text-xs font-medium text-amber-300">01. Complete Carrier Platform</div>
                  <h3 className="text-xl font-bold text-white">Full Enterprise OSS/BSS Suite</h3>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-[11px] text-slate-300">Starting From</div>
                  <div className="text-xl font-bold text-amber-300">৳18,000/mo</div>
                </div>
              </div>
            </div>

            <div className="p-6 space-y-5 flex-1 flex flex-col justify-between">
              <div className="space-y-4">
                <p className="text-sm text-slate-300 leading-relaxed">
                  Complete Multi-POP network automation, Zero-TrxID bKash/Nagad billing, CRM, BTRC IPDR &amp; Mushak 6.3 VAT ERP, and Hybrid AI + Human 16xxx Cloud PBX — hosted on your own white-label subdomain (<span className="font-mono text-amber-200">yourisp.fibercore.app</span>) or custom domain.
                </p>

                {/* Interactive Enterprise Tier Selector */}
                <div className="grid gap-2.5 sm:grid-cols-3">
                  {ENTERPRISE_TIERS.map((tier) => {
                    const active = selectedEnterpriseTier === tier.plan;
                    return (
                      <button
                        key={tier.plan}
                        type="button"
                        onClick={() => setSelectedEnterpriseTier(tier.plan)}
                        className={`rounded-xl border p-3 text-left transition ${
                          active
                            ? 'border-amber-400 bg-amber-400/10'
                            : 'border-slate-800 bg-[#070b14] hover:border-slate-700'
                        }`}
                      >
                        <div className="text-xs font-bold text-white">{tier.plan}</div>
                        <div className="mt-1 font-mono text-sm font-bold tabular-nums text-amber-300">
                          {formatBdt(tier.monthlyBdt)}/mo
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          {tier.onuCap} · {tier.popCap}
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-800">
                <span className="text-xs text-slate-400">
                  Selected: <strong className="text-white">{selectedEnterpriseTier}</strong> · Includes all 8 portals
                </span>
                <button
                  type="button"
                  onClick={() => openDemoModalWithService('Full Enterprise OSS/BSS Suite')}
                  className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300 transition whitespace-nowrap"
                >
                  <span>Request /head &amp; /system Demo</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* 02. Custom FTTx Fiber GIS Mapping Service (5-col Card) */}
          <div className="lg:col-span-5 flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800 bg-[#0c111e]">
            <div className="relative h-52 overflow-hidden border-b border-slate-800 bg-[#070b14]">
              <img
                src={fttxGisFiberMapImg}
                alt="Dark cartographic FTTx optical fiber GIS network map"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0c111e] via-[#0c111e]/40 to-transparent" />
              <div className="absolute bottom-4 left-6 right-6">
                <div className="text-xs font-medium text-cyan-300">02. Standalone Engineering Service</div>
                <h3 className="text-xl font-bold text-white">Custom FTTx Fiber GIS Mapping</h3>
              </div>
            </div>

            <div className="p-6 space-y-5 flex-1 flex flex-col justify-between">
              <div className="space-y-3">
                <p className="text-sm text-slate-300 leading-relaxed">
                  We digitize your entire city&apos;s backbone fiber routes, TJ-box core splice matrices, 1:8 / 1:16 / 1:32 splitter GPS locations, and customer drop paths with live OTDR fault-distance triangulation.
                </p>
                <ul className="space-y-2 text-xs text-slate-300">
                  <li className="flex items-start gap-2">
                    <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
                    <span>GPS Lat/Long Splitter &amp; Pole Inventory with 1-Click Nearest Port Auto-Match</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <Network className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
                    <span>Interactive Street/Satellite Map with Optical Rx dBm Color-Coded Links</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
                    <span>Works standalone or linked directly to your existing MikroTik &amp; OLT fleet</span>
                  </li>
                </ul>
              </div>

              <button
                type="button"
                onClick={() => openDemoModalWithService('Custom FTTx Fiber GIS Mapping Service')}
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#070b14] px-4 py-2.5 text-xs font-semibold text-white hover:border-amber-400/60 transition whitespace-nowrap"
              >
                <span>Order Custom FTTx GIS Mapping Service</span>
                <ArrowRight className="h-3.5 w-3.5 text-amber-300" />
              </button>
            </div>
          </div>

          {/* 03. Standalone MAC/POP Reseller Portal (Full-Width Horizontal Card) */}
          <div className="lg:col-span-12 rounded-2xl border border-slate-800 bg-[#0c111e] p-6 sm:p-8 grid gap-6 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="text-xs font-medium text-emerald-300">03. Standalone Reseller Automation</div>
              <h3 className="text-xl font-bold text-white">Standalone MAC / POP Reseller Portal</h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Deploy an isolated reseller billing and provisioning engine with automated prepaid wallets, configurable overdraft credit ceilings, custom per-package wholesale rate cards, white-label SMS Sender IDs, and strictly zone-locked MikroTik router provisioning.
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                <span>Automated Wallet &amp; Overdraft Controls</span>
                <span>·</span>
                <span>Zone-Locked MikroTik &amp; OLT PON Ports</span>
                <span>·</span>
                <span>Multi-Select Bulk Renewals &amp; Local Linemen</span>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col gap-3">
              <a
                href="#micro-isp-store"
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition whitespace-nowrap"
              >
                <Store className="h-4 w-4" />
                <span>Buy Single Reseller Account Online (From ৳1,500/mo)</span>
              </a>
              <button
                type="button"
                onClick={() => openDemoModalWithService('Standalone MAC/POP Reseller Portal')}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#070b14] px-5 py-3 text-xs font-semibold text-slate-100 hover:border-amber-400/50 transition whitespace-nowrap"
              >
                <span>Request Multi-Reseller Enterprise Demo</span>
                <ArrowRight className="h-3.5 w-3.5 text-amber-300" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Section 4: Micro-ISP Starter Store — Buy Single Reseller Account Online */}
      <section id="micro-isp-store" className="border-y border-slate-800/80 bg-[#080d19]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 space-y-8">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-medium text-emerald-300">Micro-ISP Online Self-Service Store</p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Start a Small ISP Business with a Single Reseller Account
              </h2>
              <p className="text-sm text-slate-400">
                Purchase an isolated <span className="font-mono text-slate-200">/reseller</span> portal online with bKash, Nagad, or Rocket and start managing up to 600 broadband subscribers under your own brand.
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPortalLogin}
              className="inline-flex items-center gap-1.5 self-start rounded-xl border border-slate-700 bg-[#0c111e] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-amber-400/50 transition whitespace-nowrap"
            >
              <span>Existing Reseller? Sign In</span>
              <ArrowRight className="h-3.5 w-3.5 text-amber-300" />
            </button>
          </div>

          <div className="grid gap-5 lg:grid-cols-3">
            {MICRO_ISP_CARDS.map((card) => {
              const selected = microPlan === card.tier;
              return (
                <div
                  key={card.tier}
                  className={`flex flex-col justify-between rounded-2xl border p-6 transition ${
                    selected
                      ? 'border-emerald-400 bg-[#0c1726]'
                      : 'border-slate-800 bg-[#0c111e] hover:border-slate-700'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-lg font-bold text-white">{card.tier}</h3>
                      {selected && (
                        <span className="font-mono text-[11px] font-semibold text-emerald-300">Selected</span>
                      )}
                    </div>
                    <p className="mt-1.5 text-xs text-slate-400">{card.summary}</p>
                    <div className="mt-5 flex items-baseline gap-1.5">
                      <span className="font-mono text-3xl font-bold tabular-nums text-white">
                        {formatBdt(card.monthlyBdt)}
                      </span>
                      <span className="text-xs text-slate-400">/ month</span>
                    </div>
                    <div className="mt-1 font-mono text-xs text-emerald-300">
                      Up to {card.maxSubscribers} Subscribers · {card.maxLinemen}{' '}
                      {card.maxLinemen === 1 ? 'Lineman' : 'Linemen'}
                    </div>
                    <ul className="mt-5 space-y-2.5 border-t border-slate-800 pt-4 text-xs text-slate-300">
                      {card.features.map((f) => (
                        <li key={f} className="flex items-start gap-2">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setMicroPlan(card.tier);
                      const el = document.getElementById('micro-isp-checkout');
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    }}
                    className={`mt-6 w-full rounded-xl px-4 py-2.5 text-xs font-bold transition ${
                      selected
                        ? 'bg-emerald-500 text-slate-950 hover:bg-emerald-400'
                        : 'border border-slate-700 bg-[#070b14] text-slate-100 hover:border-emerald-400/50'
                    }`}
                  >
                    {selected ? `Ordering ${card.tier}` : `Select ${card.tier}`}
                  </button>
                </div>
              );
            })}
          </div>

          <div id="micro-isp-checkout" className="grid gap-6 lg:grid-cols-12">
            <div className="lg:col-span-8 rounded-2xl border border-slate-800 bg-[#0c111e] p-6">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-4 mb-5">
                <div>
                  <h3 className="text-base font-bold text-white">
                    Single Reseller Account Checkout ({selectedMicroCard.tier})
                  </h3>
                  <p className="text-xs text-slate-400">
                    Pay via bKash / Nagad / Rocket Merchant ({supportHotline}) and enter your TrxID below.
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums">
                  <div className="text-[11px] text-slate-400">Total Payable</div>
                  <div className="text-lg font-bold text-emerald-300">
                    {formatBdt(selectedMicroCard.monthlyBdt + Math.max(0, Number(microWalletTopUp) || 0))}
                  </div>
                </div>
              </div>

              {microOrderReceipt ? (
                <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 p-5 space-y-3">
                  <div className="flex items-center gap-2.5">
                    <CheckCircle2 className="h-6 w-6 text-emerald-400 shrink-0" />
                    <div>
                      <h4 className="text-sm font-bold text-white">
                        Order {microOrderReceipt.orderNo} Received — Pending Verification
                      </h4>
                      <div className="font-mono text-xs text-emerald-200">
                        User: @{microOrderReceipt.preferredUsername} · {microOrderReceipt.plan} · Total{' '}
                        {formatBdt(microOrderReceipt.totalPayableBdt)}
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-slate-200 leading-relaxed">
                    Once we confirm {microOrderReceipt.paymentGateway} Trx{' '}
                    <span className="font-mono">{microOrderReceipt.paymentTrxId}</span>, your{' '}
                    <span className="font-mono">/reseller</span> portal activates automatically. Track live status on the right.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setMicroOrderReceipt(null);
                      setMicroBrandName('');
                      setMicroOwnerName('');
                      setMicroPhone('');
                      setMicroArea('');
                      setMicroUsername('');
                      setMicroPassword('');
                      setMicroTrxId('');
                    }}
                    className="rounded-lg border border-emerald-400/40 bg-[#070b14] px-3.5 py-2 text-xs font-semibold text-emerald-200 hover:bg-slate-900"
                  >
                    Place Another Order
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitMicroOrder} className="space-y-3.5">
                  {microError && (
                    <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-200">
                      {microError}
                    </div>
                  )}
                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">ISP / Shop Name</label>
                      <input
                        type="text"
                        required
                        value={microBrandName}
                        onChange={(e) => setMicroBrandName(e.target.value)}
                        placeholder="e.g. Mirpur Express Fiber"
                        className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">Owner Full Name</label>
                      <input
                        type="text"
                        required
                        value={microOwnerName}
                        onChange={(e) => setMicroOwnerName(e.target.value)}
                        placeholder="e.g. Md. Ashraful Haque"
                        className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">Mobile / WhatsApp</label>
                      <input
                        type="text"
                        required
                        value={microPhone}
                        onChange={(e) => setMicroPhone(e.target.value)}
                        placeholder="017XXXXXXXX"
                        className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">Service Area / Thana</label>
                      <input
                        type="text"
                        required
                        value={microArea}
                        onChange={(e) => setMicroArea(e.target.value)}
                        placeholder="e.g. Narayanganj Chasara"
                        className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3.5 py-2.5 text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">Portal Username</label>
                      <input
                        type="text"
                        required
                        minLength={4}
                        value={microUsername}
                        onChange={(e) => setMicroUsername(e.target.value)}
                        placeholder="mirpur_express"
                        className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">Password (min 6)</label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={microPassword}
                        onChange={(e) => setMicroPassword(e.target.value)}
                        placeholder="Min 6 chars"
                        className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">Opening Wallet (BDT)</label>
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        step={500}
                        value={microWalletTopUp}
                        onChange={(e) => setMicroWalletTopUp(Number(e.target.value))}
                        className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3.5 py-2.5 font-mono text-xs text-white focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-3">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">Payment Gateway</label>
                      <select
                        value={microGateway}
                        onChange={(e) => setMicroGateway(e.target.value as 'bKash' | 'Nagad' | 'Rocket')}
                        className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3 py-2.5 text-xs text-white focus:border-emerald-400 focus:outline-none"
                      >
                        <option value="bKash">bKash Merchant</option>
                        <option value="Nagad">Nagad Merchant</option>
                        <option value="Rocket">Rocket</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">Transaction ID (TrxID)</label>
                      <input
                        type="text"
                        required
                        minLength={6}
                        value={microTrxId}
                        onChange={(e) => setMicroTrxId(e.target.value)}
                        placeholder="BKH892K41P"
                        className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3.5 py-2.5 font-mono text-xs uppercase text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-slate-300">Sender Number</label>
                      <input
                        type="text"
                        value={microSenderNo}
                        onChange={(e) => setMicroSenderNo(e.target.value)}
                        placeholder="Same as mobile"
                        className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-slate-500 focus:border-emerald-400 focus:outline-none"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={microSubmitting}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-xs font-bold text-slate-950 hover:bg-emerald-400 disabled:opacity-60 transition"
                  >
                    <span>
                      {microSubmitting
                        ? 'Submitting Order...'
                        : `Submit Order (${formatBdt(selectedMicroCard.monthlyBdt + Math.max(0, Number(microWalletTopUp) || 0))})`}
                    </span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </form>
              )}
            </div>

            {/* Live Order Status Checker */}
            <div className="lg:col-span-4 rounded-2xl border border-slate-800 bg-[#0c111e] p-6 flex flex-col justify-between space-y-5">
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Search className="h-4 w-4 text-amber-300" />
                  <h3 className="text-sm font-bold text-white">Track Order Activation</h3>
                </div>
                <p className="text-xs text-slate-400 leading-relaxed">
                  Enter your Order Number and mobile number (or last 4 digits) to check activation status.
                </p>
                <form onSubmit={handleCheckOrderStatus} className="space-y-3">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">Order Number</label>
                    <input
                      type="text"
                      required
                      value={trackOrderNo}
                      onChange={(e) => setTrackOrderNo(e.target.value)}
                      placeholder="RES-ORD-7401"
                      className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3.5 py-2.5 font-mono text-xs uppercase text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-300">Phone Number</label>
                    <input
                      type="text"
                      required
                      value={trackPhone}
                      onChange={(e) => setTrackPhone(e.target.value)}
                      placeholder="01819445522"
                      className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-3.5 py-2.5 font-mono text-xs text-white placeholder:text-slate-500 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                  <button
                    type="submit"
                    disabled={trackBusy}
                    className="w-full rounded-xl border border-slate-700 bg-[#070b14] px-4 py-2.5 text-xs font-semibold text-white hover:border-amber-400/60 disabled:opacity-50 transition"
                  >
                    {trackBusy ? 'Checking...' : 'Check Status'}
                  </button>
                </form>

                {trackError && (
                  <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-3 text-xs text-rose-200">
                    {trackError}
                  </div>
                )}

                {trackResult && (
                  <div className="rounded-xl border border-slate-700 bg-[#070b14] p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between font-mono">
                      <span className="font-bold text-white">{trackResult.orderNo}</span>
                      <span
                        className={
                          trackResult.status === 'Active'
                            ? 'text-emerald-400 font-bold'
                            : trackResult.status === 'Pending Verification'
                              ? 'text-amber-300 font-bold'
                              : 'text-rose-400 font-bold'
                        }
                      >
                        {trackResult.status}
                      </span>
                    </div>
                    <div className="font-semibold text-slate-200">{trackResult.ispBrandName}</div>
                    <div className="font-mono text-[11px] text-slate-400">
                      {trackResult.plan} · Up to {trackResult.maxSubscribers} Subs
                    </div>
                    {trackResult.status === 'Active' && (
                      <div className="pt-2 border-t border-slate-800 space-y-2">
                        <div className="font-mono text-[11px] text-emerald-300">
                          User: @{trackResult.provisionedUsername} · Valid till {trackResult.expiresAt}
                        </div>
                        <button
                          type="button"
                          onClick={onOpenPortalLogin}
                          className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                        >
                          <span>Sign In to /reseller</span>
                          <ArrowRight className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>

              <div className="border-t border-slate-800 pt-3 text-xs text-slate-400 space-y-1">
                <div className="text-slate-200 font-medium">Direct Merchant Support</div>
                <div className="font-mono">{supportHotline} · {supportEmail}</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Section 5: Live Demo Sandbox & Automated Email Dispatch */}
      <section id="demo-sandbox" className="mx-auto max-w-6xl px-4 py-16 sm:px-6">
        <div className="rounded-2xl border border-amber-400/30 bg-[#0c111e] p-6 sm:p-10 grid gap-8 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-4">
            <p className="text-xs font-medium text-amber-300">Live Demo Sandbox · Instant Auto-Email</p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Test /head &amp; /system Live Before You Deploy
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Submit your ISP details to receive temporary 48-hour <span className="font-mono text-amber-200">/head</span> and <span className="font-mono text-amber-200">/system</span> sandbox credentials via automated email, plus immediate 1-click sandbox launch.
            </p>
            <div className="space-y-2.5 pt-2 text-xs text-slate-300 border-t border-slate-800">
              <div className="flex items-center gap-2.5">
                <Server className="h-4 w-4 text-amber-300 shrink-0" />
                <span>Includes live FTTx GIS Map, Multi-MikroTik Pool &amp; OLT Telemetry</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Phone className="h-4 w-4 text-amber-300 shrink-0" />
                <span>Enterprise Sales Desk: {supportHotline}</span>
              </div>
              <div className="flex items-center gap-2.5">
                <Mail className="h-4 w-4 text-amber-300 shrink-0" />
                <span>Official Email: {supportEmail}</span>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">{renderDemoFormContent(false)}</div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-800/80 bg-[#050810] py-8">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 text-xs text-slate-400 sm:flex-row sm:px-6">
          <div>
            © {new Date().getFullYear()} <span className="font-semibold text-slate-200">{vendorCompany}</span> · Carrier OSS/BSS &amp; FTTx Automation
          </div>
          <div className="flex flex-wrap items-center gap-5">
            <button
              type="button"
              onClick={onOpenPortalLogin}
              className="hover:text-white transition-colors"
            >
              Tenant Portal Sign In (/login)
            </button>
            <button
              type="button"
              onClick={onOpenPublicStatus}
              className="hover:text-white transition-colors"
            >
              Public Status (/status)
            </button>
            {onOpenMasterOwner && (
              <button
                type="button"
                onClick={onOpenMasterOwner}
                className="hover:text-amber-300 transition-colors"
              >
                Vendor Console (/master-owner)
              </button>
            )}
          </div>
        </div>
      </footer>

      {/* Interactive "Request Demo Credentials (Auto-Email Reply)" Modal */}
      {demoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-xl rounded-2xl border border-amber-400/35 bg-[#0c111e] p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <p className="text-xs font-medium text-amber-300">Auto-Email Demo Dispatch</p>
                <h3 className="text-lg font-bold text-white">
                  Request /head &amp; /system Demo Credentials
                </h3>
                <p className="mt-0.5 text-xs text-slate-400">
                  Temporary 48-hour login credentials will be dispatched to your email and unlocked for 1-click launch.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDemoModalOpen(false)}
                aria-label="Close modal"
                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-800 hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {renderDemoFormContent(true)}
          </div>
        </div>
      )}
    </div>
  );
};

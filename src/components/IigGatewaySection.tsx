import React, { useEffect, useMemo, useState } from 'react';
import {
  Activity,
  ArrowRight,
  Building2,
  Cable,
  Check,
  CheckCircle2,
  Clock,
  Globe,
  Layers,
  Mail,
  Network,
  Phone,
  Router,
  Send,
  ShieldCheck,
  User,
  X,
  Zap,
} from 'lucide-react';
import { iigCmsApi } from '../api/client';
import iigSubseaBackboneImg from '../assets/images/iig_subsea_backbone_1797594850711.jpg';
import { IigCarrierShowcaseModules } from './IigCarrierShowcaseModules';
import { IigInfrastructureStack } from './IigInfrastructureStack';
import { IigLoaBgpModal } from './IigLoaBgpModal';
import {
  IigHeadAccessBridgeModal,
  type IigHeadBridgeSessionPayload,
} from './IigHeadAccessBridgeModal';
import {
  calculateWholesaleMrc,
  PUBLIC_I18N,
} from '../utils/iigGenerators';
import type {
  IigBurstPolicy,
  IigContractTermMonths,
  IigMaintenanceRfoEvent,
  IigPopLatencyItem,
  IigProtectionOption,
  IigSectionConfig,
  IigServiceAccentColor,
  IigServiceIconKey,
  IigServicePackageItem,
  PublicLocale,
} from '../types';

export type WholesaleServiceType = 'IP Transit' | 'IPLC' | 'Peering' | 'Anti-DDoS';

export interface WholesaleBgpQuotePayload {
  companyName: string;
  contactName: string;
  businessEmail: string;
  phoneNumber: string;
  asnNumber?: string;
  serviceType: WholesaleServiceType;
  requiredCapacityGbps: number;
  preferredPop: string;
  estimatedMonthlyUsd?: number;
  protectionMode?: IigProtectionOption;
  contractTermMonths?: IigContractTermMonths;
  burstPolicy?: IigBurstPolicy;
  submittedAt: string;
}

export interface WholesaleQuoteSubmissionResult {
  referenceId: string;
  receivedAt: string;
  emailDispatchStatus?: string;
  payload: WholesaleBgpQuotePayload;
}

/**
 * Cleanly separated submit handler for the Wholesale Bandwidth & BGP Quote Form.
 * Persists the inquiry to the structured IIG CMS quote schema via POST /api/public/iig-quotes.
 */
export async function submitWholesaleBgpQuote(
  payload: WholesaleBgpQuotePayload
): Promise<WholesaleQuoteSubmissionResult> {
  const response = await iigCmsApi.submitPublicQuote({
    companyName: payload.companyName,
    contactName: payload.contactName,
    businessEmail: payload.businessEmail,
    phoneNumber: payload.phoneNumber,
    asnNumber: payload.asnNumber,
    serviceType: payload.serviceType,
    requiredCapacityGbps: payload.requiredCapacityGbps,
    preferredPop: payload.preferredPop,
    estimatedMonthlyUsd: payload.estimatedMonthlyUsd,
    protectionMode: payload.protectionMode,
    contractTermMonths: payload.contractTermMonths,
    burstPolicy: payload.burstPolicy,
  });
  return {
    referenceId: response.referenceId,
    receivedAt: response.receivedAt,
    emailDispatchStatus: response.emailDispatchStatus,
    payload,
  };
}

interface IigGatewaySectionProps {
  locale?: PublicLocale;
  portalId?: string;
  portalLabel?: string;
  engineerName?: string;
  authToken?: string | null;
  onChangeLocale?: (next: PublicLocale) => void;
  onOpenIigPortal?: () => void;
  onEnterHeadPortalSession?: (session: IigHeadBridgeSessionPayload) => void;
  onOpenHeadLogin?: () => void;
  onRequestQuote?: () => void;
  onSubmitQuote?: (
    payload: WholesaleBgpQuotePayload
  ) => Promise<WholesaleQuoteSubmissionResult | void>;
}

type RouteFilter = 'all' | 'Submarine' | 'ITC Backup';
type RedundancyPathMode = 'all' | 'submarine' | 'itc';

interface GlobalPopRow {
  popName: string;
  facility: string;
  routeType: string;
  routeCategory: 'Submarine' | 'ITC Backup';
  backupPath: string;
  avgLatency: string;
  jitter: string;
  slaTarget: string;
}

interface RedundancyStageNode {
  step: string;
  title: string;
  subtitle: string;
  primaryPathLabel: string;
  backupPathLabel: string;
  metrics: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass: string;
}

interface QuoteFormState {
  companyName: string;
  contactName: string;
  businessEmail: string;
  phoneNumber: string;
  asnNumber: string;
  serviceType: WholesaleServiceType;
  requiredCapacityGbps: number;
  preferredPop: string;
}

type QuoteFormErrors = Partial<Record<keyof QuoteFormState, string>>;

const QUICK_STATS: Array<{ label: string; value: string; detail: string }> = [
  { label: 'Availability Guarantee', value: '99.99% Uptime', detail: 'Redundant SMW-4, SMW-5 & ITC paths' },
  { label: 'Transit Architecture', value: 'Tier-1 Global Upstreams', detail: 'Arelion · NTT · TATA · Hurricane Electric' },
  { label: 'Engineering Operations', value: '24/7 NOC Support', detail: 'Proactive BGP & optical telemetry desk' },
  { label: 'Protocol Readiness', value: 'Dual-Stack IPv4/IPv6', detail: 'RPKI strict ROA & full global tables' },
];

const DEFAULT_SECTION_CONFIG: IigSectionConfig = {
  id: 'primary-iig-section',
  isSectionVisible: true,
  showIigPortalButton: true,
  showRedundancyDiagram: true,
  showQuoteForm: true,
  showLookingGlass: true,
  showPeeringPolicy: true,
  showBackboneMap: true,
  showColocationDarkFiber: true,
  showComplianceSla: true,
  showCoverageFinder: true,
  showMaintenanceRfo: true,
  showMrcCalculator: true,
  eyebrow: 'Carrier Backbone · Subsea & Terrestrial ITC Infrastructure',
  headline: 'International Internet Gateway (IIG)',
  subtitle:
    'High-capacity wholesale IP Transit powered by redundant submarine cables (SMW-4, SMW-5) and terrestrial ITC routes with 99.99% SLA.',
  quickStats: QUICK_STATS,
  updatedAt: '',
  updatedBy: 'DEFAULT',
};

const SERVICE_ICON_MAP: Record<
  IigServiceIconKey,
  React.ComponentType<{ className?: string }>
> = {
  network: Network,
  globe: Globe,
  zap: Zap,
  shield: ShieldCheck,
};

const SERVICE_ACCENT_MAP: Record<IigServiceAccentColor, string> = {
  amber: 'text-amber-300',
  cyan: 'text-cyan-300',
  emerald: 'text-emerald-400',
};

const DEFAULT_IIG_SERVICES: IigServicePackageItem[] = [
  {
    id: 'svc-ip-transit',
    title: 'Wholesale IP Transit',
    subtitle: 'High-volume international bandwidth engineered for ISPs and enterprises.',
    iconKey: 'network',
    accentColor: 'amber',
    tierLabel: 'Tier-1 Full BGP',
    slaCommitment: '99.99% SLA',
    specs: [
      'Full BGP routing with custom community traffic engineering',
      'Multiple Tier-1 upstreams across Eastbound and Westbound corridors',
      'Automatic failover between submarine and terrestrial gateways',
    ],
    sortOrder: 1,
    isActive: true,
    updatedAt: '',
    updatedBy: 'DEFAULT',
  },
  {
    id: 'svc-iplc-global',
    title: 'IPLC & Global Connectivity',
    subtitle: 'Dedicated point-to-point international private leased circuits.',
    iconKey: 'globe',
    accentColor: 'cyan',
    tierLabel: '10G – 400G OTN',
    slaCommitment: '99.99% Protected',
    specs: [
      'Dedicated point-to-point international private leased circuits (10G–400G)',
      'Deterministic low-jitter L1/L2 Ethernet and OTN protected wavelengths',
      'Wet-to-dry path diversity across SMW-4, SMW-5, and border ITC fibers',
    ],
    sortOrder: 2,
    isActive: true,
    updatedAt: '',
    updatedBy: 'DEFAULT',
  },
  {
    id: 'svc-peering-cdn',
    title: 'Peering & CDN Caching',
    subtitle: 'Ultra-low-latency direct content delivery and IXP aggregation.',
    iconKey: 'zap',
    accentColor: 'emerald',
    tierLabel: 'BDIX & IXP Mesh',
    slaCommitment: 'Sub-2ms Local',
    specs: [
      'Direct peering with BDIX, Google GGC, Meta FNA, Akamai',
      'Private PNI links to Equinix SG1, SGIX, and DE-CIX Frankfurt',
      'On-net local CDN offload reducing international transit congestion',
    ],
    sortOrder: 3,
    isActive: true,
    updatedAt: '',
    updatedBy: 'DEFAULT',
  },
  {
    id: 'svc-anti-ddos',
    title: 'Gateway Anti-DDoS Protection',
    subtitle: 'Carrier-grade upstream threat mitigation at the international edge.',
    iconKey: 'shield',
    accentColor: 'amber',
    tierLabel: 'Clean-Pipe Scrubbing',
    slaCommitment: '< 5s Mitigation',
    specs: [
      'Real-time volumetric attack scrubbing and mitigation',
      'Automated BGP FlowSpec & RTBH filtering within sub-5 seconds',
      'Zero-impact clean pipe inspection for gaming, banking & ISP traffic',
    ],
    sortOrder: 4,
    isActive: true,
    updatedAt: '',
    updatedBy: 'DEFAULT',
  },
];

const DEFAULT_POP_MATRIX: IigPopLatencyItem[] = [
  {
    id: 'pop-sg1',
    popName: 'Singapore',
    facility: 'Equinix SG1 / Global Switch',
    routeType: 'Submarine (SMW-5 / SMW-4)',
    routeCategory: 'Submarine',
    backupPath: 'Terrestrial ITC via Kolkata',
    avgLatencyMs: 35,
    avgLatency: '~35ms',
    jitter: '< 0.4ms',
    slaTarget: '99.99%',
    sortOrder: 1,
    isActive: true,
    updatedAt: '',
    updatedBy: 'DEFAULT',
  },
  {
    id: 'pop-hk1',
    popName: 'Hong Kong',
    facility: 'MEGA-i / Equinix HK1',
    routeType: 'Submarine (SMW-5 + APAC Transit)',
    routeCategory: 'Submarine',
    backupPath: 'ITC + Singapore Protected Ring',
    avgLatencyMs: 54,
    avgLatency: '~54ms',
    jitter: '< 0.7ms',
    slaTarget: '99.99%',
    sortOrder: 2,
    isActive: true,
    updatedAt: '',
    updatedBy: 'DEFAULT',
  },
  {
    id: 'pop-mrs2',
    popName: 'Marseille',
    facility: 'Interxion MRS2 European Hub',
    routeType: 'Submarine (Westbound SMW-4/5)',
    routeCategory: 'Submarine',
    backupPath: 'ITC Terrestrial Westbound Mesh',
    avgLatencyMs: 118,
    avgLatency: '~118ms',
    jitter: '< 1.1ms',
    slaTarget: '99.99%',
    sortOrder: 3,
    isActive: true,
    updatedAt: '',
    updatedBy: 'DEFAULT',
  },
  {
    id: 'pop-lon1',
    popName: 'London',
    facility: 'Telehouse North / LINX LON1',
    routeType: 'Submarine (Westbound Express)',
    routeCategory: 'Submarine',
    backupPath: 'Benapole ITC + Dual EU Core',
    avgLatencyMs: 136,
    avgLatency: '~136ms',
    jitter: '< 1.4ms',
    slaTarget: '99.99%',
    sortOrder: 4,
    isActive: true,
    updatedAt: '',
    updatedBy: 'DEFAULT',
  },
  {
    id: 'pop-ccu-itc',
    popName: 'Kolkata & Chennai',
    facility: 'Benapole-Petrapole Cross-Border Hub',
    routeType: 'ITC Backup (Terrestrial Fiber)',
    routeCategory: 'ITC Backup',
    backupPath: 'Akhaura Terrestrial Diversity',
    avgLatencyMs: 14,
    avgLatency: '~14ms',
    jitter: '< 0.2ms',
    slaTarget: '99.99%',
    sortOrder: 5,
    isActive: true,
    updatedAt: '',
    updatedBy: 'DEFAULT',
  },
];

const REDUNDANCY_FLOW_NODES: RedundancyStageNode[] = [
  {
    step: 'Stage 01',
    title: 'Global Tier-1 & Singapore PoP',
    subtitle: 'Equinix SG1, Marseille MRS2 & Tier-1 Upstreams',
    primaryPathLabel: 'Arelion · NTT · TATA · SGIX',
    backupPathLabel: 'DE-CIX & Kolkata Border Peering',
    metrics: 'Multi-Tbps Global Edge',
    icon: Globe,
    accentClass: 'text-cyan-300',
  },
  {
    step: 'Stage 02',
    title: 'Dual Submarine & ITC Links',
    subtitle: 'Protected Optical Wet + Dry Route Diversity',
    primaryPathLabel: 'SMW-4 / SMW-5 Subsea DWDM',
    backupPathLabel: 'Benapole & Akhaura ITC Fiber',
    metrics: '< 50ms Automatic Protection',
    icon: Cable,
    accentClass: 'text-amber-300',
  },
  {
    step: 'Stage 03',
    title: 'Core IIG Gateway & Anti-DDoS',
    subtitle: 'Full BGP Routing, RPKI & Scrubbing Fabric',
    primaryPathLabel: 'Dual-Stack IPv4/IPv6 Core',
    backupPathLabel: 'Sub-5s FlowSpec Mitigation',
    metrics: '99.99% Carrier SLA',
    icon: ShieldCheck,
    accentClass: 'text-emerald-400',
  },
  {
    step: 'Stage 04',
    title: 'Local ISPs & Corporate Clients',
    subtitle: 'Wholesale NISP, Banking & Enterprise Handoff',
    primaryPathLabel: '10G / 40G / 100G BGP Ports',
    backupPathLabel: 'Protected L2 IPLC & CDN Cache',
    metrics: '24/7 NOC Telemetry',
    icon: Router,
    accentClass: 'text-amber-300',
  },
];

const SERVICE_TYPE_OPTIONS: WholesaleServiceType[] = [
  'IP Transit',
  'IPLC',
  'Peering',
  'Anti-DDoS',
];

const PREFERRED_POP_OPTIONS: string[] = [
  'Singapore (Equinix SG1)',
  'Hong Kong (MEGA-i)',
  'Marseille (Interxion MRS2)',
  'London (Telehouse North)',
  'Kolkata & Chennai (ITC Hub)',
  'Dhaka Core IIG Gateway',
];

const CAPACITY_PRESETS = [1, 10, 40, 100] as const;

const INITIAL_FORM_STATE: QuoteFormState = {
  companyName: '',
  contactName: '',
  businessEmail: '',
  phoneNumber: '',
  asnNumber: '',
  serviceType: 'IP Transit',
  requiredCapacityGbps: 10,
  preferredPop: PREFERRED_POP_OPTIONS[0],
};

function validateQuoteForm(form: QuoteFormState): QuoteFormErrors {
  const errors: QuoteFormErrors = {};

  if (!form.companyName.trim() || form.companyName.trim().length < 2) {
    errors.companyName = 'Enter your registered company or ISP name.';
  }
  if (!form.contactName.trim() || form.contactName.trim().length < 2) {
    errors.contactName = 'Enter a primary technical or commercial contact name.';
  }
  const email = form.businessEmail.trim();
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
    errors.businessEmail = 'Enter a valid business email address.';
  }
  const phoneDigits = form.phoneNumber.replace(/\D/g, '');
  if (phoneDigits.length < 7) {
    errors.phoneNumber = 'Enter a valid phone number with at least 7 digits.';
  }
  const asn = form.asnNumber.trim();
  if (asn && !/^(AS)?\d{2,10}$/i.test(asn)) {
    errors.asnNumber = 'Use numeric format such as AS138901 or 138901.';
  }
  if (form.requiredCapacityGbps < 1 || form.requiredCapacityGbps > 100) {
    errors.requiredCapacityGbps = 'Capacity must be between 1 Gbps and 100 Gbps.';
  }
  if (!form.preferredPop.trim()) {
    errors.preferredPop = 'Select a preferred PoP handoff location.';
  }

  return errors;
}

export const IigGatewaySection: React.FC<IigGatewaySectionProps> = ({
  locale = 'en',
  portalId,
  portalLabel,
  engineerName,
  authToken,
  onChangeLocale,
  onOpenIigPortal,
  onEnterHeadPortalSession,
  onOpenHeadLogin,
  onRequestQuote,
  onSubmitQuote,
}) => {
  const [sectionConfig, setSectionConfig] = useState<IigSectionConfig>(DEFAULT_SECTION_CONFIG);
  const [liveServices, setLiveServices] = useState<IigServicePackageItem[]>(DEFAULT_IIG_SERVICES);
  const [livePops, setLivePops] = useState<IigPopLatencyItem[]>(DEFAULT_POP_MATRIX);
  const [maintenanceEvents, setMaintenanceEvents] = useState<IigMaintenanceRfoEvent[]>([]);
  const [publicConnectors, setPublicConnectors] = useState<{
    lookingGlassMode: 'simulated' | 'frr-http-proxy';
    peeringDbLiveEnabled: boolean;
  }>({ lookingGlassMode: 'simulated', peeringDbLiveEnabled: true });

  const [routeFilter, setRouteFilter] = useState<RouteFilter>('all');
  const [redundancyPath, setRedundancyPath] = useState<RedundancyPathMode>('all');

  const [formState, setFormState] = useState<QuoteFormState>(INITIAL_FORM_STATE);
  const [formErrors, setFormErrors] = useState<QuoteFormErrors>({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [confirmedQuote, setConfirmedQuote] = useState<WholesaleQuoteSubmissionResult | null>(null);

  // Wholesale MRC Calculator Options
  const [protectionMode, setProtectionMode] = useState<IigProtectionOption>('Protected 1+1');
  const [contractTermMonths, setContractTermMonths] = useState<IigContractTermMonths>(24);
  const [burstPolicy, setBurstPolicy] = useState<IigBurstPolicy>('Flat CIR');
  const [mrcCurrency, setMrcCurrency] = useState<'USD' | 'BDT'>('USD');
  const [copiedRouteKey, setCopiedRouteKey] = useState<string | null>(null);
  const [loaModalOpen, setLoaModalOpen] = useState(false);
  const [headBridgeModalOpen, setHeadBridgeModalOpen] = useState(false);

  const i18n = PUBLIC_I18N[locale];

  const mrcEstimate = useMemo(
    () =>
      calculateWholesaleMrc({
        serviceType: formState.serviceType,
        capacityGbps: formState.requiredCapacityGbps,
        protectionMode,
        contractTermMonths,
        burstPolicy,
      }),
    [
      formState.serviceType,
      formState.requiredCapacityGbps,
      protectionMode,
      contractTermMonths,
      burstPolicy,
    ]
  );

  useEffect(() => {
    let cancelled = false;
    void iigCmsApi
      .getPublicCatalog()
      .then((catalog) => {
        if (cancelled) return;
        if (catalog.sectionConfig) {
          setSectionConfig(catalog.sectionConfig);
        }
        if (Array.isArray(catalog.services) && catalog.services.length > 0) {
          setLiveServices(catalog.services);
        }
        if (Array.isArray(catalog.pops) && catalog.pops.length > 0) {
          setLivePops(catalog.pops);
        }
        if (Array.isArray(catalog.maintenanceEvents)) {
          setMaintenanceEvents(catalog.maintenanceEvents);
        }
        if (catalog.publicConnectors) {
          setPublicConnectors(catalog.publicConnectors);
        }
      })
      .catch(() => {
        // Keep seeded fallback catalog if backend endpoint is temporarily unreachable
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const filteredPops = useMemo(() => {
    if (routeFilter === 'all') return livePops;
    return livePops.filter((row) => row.routeCategory === routeFilter);
  }, [livePops, routeFilter]);

  const popDropdownOptions = useMemo(() => {
    const dynamicOptions = livePops.map((p) => `${p.popName} (${p.facility.split('/')[0].trim()})`);
    const merged = Array.from(new Set([...dynamicOptions, ...PREFERRED_POP_OPTIONS]));
    return merged;
  }, [livePops]);

  const handleScrollToQuoteForm = () => {
    if (onRequestQuote) {
      onRequestQuote();
      return;
    }
    const target = document.getElementById('iig-wholesale-quote');
    if (target) {
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  const updateField = <K extends keyof QuoteFormState>(field: K, value: QuoteFormState[K]) => {
    setFormState((prev) => ({ ...prev, [field]: value }));
    if (formErrors[field]) {
      setFormErrors((prev) => {
        const next = { ...prev };
        delete next[field];
        return next;
      });
    }
    if (submitError) {
      setSubmitError(null);
    }
  };

  const handleQuoteFormSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const validationErrors = validateQuoteForm(formState);
    if (Object.keys(validationErrors).length > 0) {
      setFormErrors(validationErrors);
      return;
    }

    const normalizedAsn = formState.asnNumber.trim()
      ? formState.asnNumber.trim().toUpperCase().startsWith('AS')
        ? formState.asnNumber.trim().toUpperCase()
        : `AS${formState.asnNumber.trim()}`
      : undefined;

    const payload: WholesaleBgpQuotePayload = {
      companyName: formState.companyName.trim(),
      contactName: formState.contactName.trim(),
      businessEmail: formState.businessEmail.trim(),
      phoneNumber: formState.phoneNumber.trim(),
      asnNumber: normalizedAsn,
      serviceType: formState.serviceType,
      requiredCapacityGbps: formState.requiredCapacityGbps,
      preferredPop: formState.preferredPop,
      estimatedMonthlyUsd: mrcEstimate.monthlyUsd,
      protectionMode,
      contractTermMonths,
      burstPolicy,
      submittedAt: new Date().toISOString(),
    };

    setIsSubmitting(true);
    setSubmitError(null);
    try {
      const customResult = onSubmitQuote ? await onSubmitQuote(payload) : undefined;
      const result: WholesaleQuoteSubmissionResult =
        customResult ?? (await submitWholesaleBgpQuote(payload));
      setConfirmedQuote(result);
      setFormErrors({});
      setFormState(INITIAL_FORM_STATE);
    } catch (error) {
      setSubmitError(
        error instanceof Error
          ? error.message
          : 'Unable to submit your wholesale quote request. Please retry.'
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  const sliderProgressPercent = ((formState.requiredCapacityGbps - 1) / 99) * 100;

  if (!sectionConfig.isSectionVisible) {
    return null;
  }

  const displayedStats =
    sectionConfig.quickStats && sectionConfig.quickStats.length > 0
      ? sectionConfig.quickStats
      : QUICK_STATS;

  return (
    <section
      id="iig-gateway"
      className="theme-preserve-dark scroll-mt-24 border-b border-slate-800/80 bg-[#080d19]"
    >
      <div className="mx-auto max-w-7xl space-y-12 px-4 py-16 sm:px-6 lg:py-20">
        {/* 1. IIG Hero Banner */}
        <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6 sm:p-8 lg:p-10">
          <div className="grid gap-8 lg:grid-cols-12 lg:items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-between space-y-6">
              <div className="space-y-3">
                <p className="text-xs font-medium text-amber-300">
                  {sectionConfig.eyebrow}
                </p>
                <h2
                  className="font-bold tracking-tight text-white leading-[1.12]"
                  style={{ fontSize: 'clamp(1.85rem, 3.2vw, 2.75rem)', textWrap: 'balance' }}
                >
                  {sectionConfig.headline}
                </h2>
                <p className="text-sm sm:text-base leading-relaxed text-slate-300 max-w-2xl">
                  {sectionConfig.subtitle}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-3">
                {onChangeLocale && (
                  <div className="inline-flex items-center rounded-xl border border-slate-700 bg-[#060a14] p-1 text-xs font-semibold">
                    <button
                      type="button"
                      onClick={() => onChangeLocale('en')}
                      className={`rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
                        locale === 'en' ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      onClick={() => onChangeLocale('bn')}
                      className={`rounded-lg px-2.5 py-1.5 transition cursor-pointer ${
                        locale === 'bn' ? 'bg-amber-400 text-slate-950 font-bold' : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      বাংলা
                    </button>
                  </div>
                )}
                {onOpenIigPortal && sectionConfig.showIigPortalButton && (
                  <button
                    type="button"
                    onClick={onOpenIigPortal}
                    className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs sm:text-sm font-bold text-slate-950 transition hover:bg-amber-300 whitespace-nowrap shrink-0"
                  >
                    <span>{i18n.iigPortalBtnLabel}</span>
                    <ArrowRight className="h-4 w-4" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setHeadBridgeModalOpen(true)}
                  className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/50 bg-cyan-500/15 px-4 py-2.5 text-xs sm:text-sm font-bold text-cyan-200 transition hover:bg-cyan-500/25 whitespace-nowrap shrink-0"
                >
                  <ShieldCheck className="h-4 w-4" />
                  <span>Head Portal Access</span>
                </button>
                {sectionConfig.showQuoteForm && (
                  <button
                    type="button"
                    onClick={handleScrollToQuoteForm}
                    className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#060a14] px-5 py-2.5 text-xs sm:text-sm font-semibold text-slate-100 transition hover:border-amber-300/60 hover:text-white whitespace-nowrap shrink-0"
                  >
                    <span>Request Wholesale Transit Quote</span>
                  </button>
                )}
              </div>
            </div>

            <div className="lg:col-span-5">
              <div className="theme-preserve-dark relative h-full min-h-[220px] overflow-hidden rounded-xl border border-[#c99b2e]/35 bg-[#060a14]">
                <img
                  src={iigSubseaBackboneImg}
                  alt="Tier-3 international subsea gateway optical core hall"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                <div className="absolute inset-0 bg-gradient-to-t from-[#060a14] via-[#060a14]/35 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-4 space-y-1">
                  <div className="font-mono text-[11px] font-semibold text-amber-300">
                    SMW-4 · SMW-5 · Benapole &amp; Akhaura ITC
                  </div>
                  <div className="text-xs text-slate-200">
                    Redundant international optical corridors with sub-2ms BDIX &amp; IXP peering.
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Shareable Carrier Sub-Route Strip */}
          <div className="mt-5 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800/90 bg-[#070b15] px-4 py-2.5 text-xs">
            <span className="font-mono text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              {i18n.iigShareRoutesLabel}:
            </span>
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { path: '/iig', targetId: 'iig-gateway', label: '/iig' },
                  { path: '/looking-glass', targetId: 'iig-looking-glass', label: '/looking-glass' },
                  { path: '/coverage', targetId: 'iig-coverage-finder', label: '/coverage' },
                ] as const
              ).map((route) => (
                <button
                  key={route.path}
                  type="button"
                  onClick={() => {
                    if (typeof window !== 'undefined') {
                      window.history.pushState({}, '', route.path);
                      const fullUrl = `${window.location.origin}${route.path}`;
                      navigator.clipboard?.writeText(fullUrl).catch(() => {});
                      setCopiedRouteKey(route.path);
                      window.setTimeout(() => setCopiedRouteKey(null), 1800);
                      const el = document.getElementById(route.targetId);
                      if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
                    }
                  }}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#0c111e] px-2.5 py-1 font-mono text-[11px] text-cyan-300 hover:border-amber-400 hover:text-white transition cursor-pointer"
                >
                  <span>{route.label}</span>
                  <span className="text-[10px] text-amber-300">
                    {copiedRouteKey === route.path ? '· Copied URL' : '· Copy Link'}
                  </span>
                </button>
              ))}
            </div>
          </div>

          {/* Quick Stats Bar */}
          <div className="mt-6 grid gap-4 border-t border-slate-800 pt-6 sm:grid-cols-2 lg:grid-cols-4">
            {displayedStats.map((stat, idx) => (
              <div key={`${stat.label}-${idx}`} className="space-y-1">
                <div className="text-xs font-medium text-slate-400">{stat.label}</div>
                <div className="font-mono text-base font-bold tabular-nums text-white">
                  {stat.value}
                </div>
                <div className="text-xs text-slate-400">{stat.detail}</div>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Core IIG Services Grid (4 Clean Cards) */}
        <div className="space-y-5">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-medium text-cyan-300">Core Carrier Capabilities</p>
              <h3 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
                Core IIG Services &amp; Protection Stack
              </h3>
            </div>
            <p className="text-xs text-slate-400">
              Engineered for regional ISPs, corporate backbones &amp; low-latency cloud traffic
            </p>
          </div>

          <div className="grid gap-5 md:grid-cols-2">
            {liveServices.map((service) => {
              const Icon = SERVICE_ICON_MAP[service.iconKey] || Network;
              const accentClass = SERVICE_ACCENT_MAP[service.accentColor] || 'text-amber-300';
              return (
                <div
                  key={service.id}
                  className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0c111e] p-6 transition hover:border-slate-700"
                >
                  <div>
                    <div className="flex items-start justify-between gap-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-400">
                          <span className={accentClass}>{service.tierLabel}</span>
                          <span>·</span>
                          <span className="font-mono tabular-nums text-emerald-400">
                            {service.slaCommitment}
                          </span>
                        </div>
                        <h4 className="mt-1 text-lg font-bold text-white">{service.title}</h4>
                        <p className="mt-1 text-xs leading-relaxed text-slate-400">
                          {service.subtitle}
                        </p>
                      </div>
                      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-slate-800 bg-[#060a14]">
                        <Icon className={`h-5 w-5 ${accentClass}`} />
                      </div>
                    </div>

                    <ul className="mt-5 space-y-2.5 border-t border-slate-800/80 pt-4">
                      {service.specs.map((spec) => (
                        <li key={spec} className="flex items-start gap-2.5 text-xs text-slate-300">
                          <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span>{spec}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* 3. Global Latency & PoP Matrix */}
        <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-amber-300">
                <Activity className="h-3.5 w-3.5" />
                <span>Live Carrier Telemetry Benchmark</span>
              </div>
              <h3 className="mt-1 text-lg font-bold text-white sm:text-xl">
                Global Latency &amp; PoP Matrix
              </h3>
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-slate-800 bg-[#060a14] p-1">
              {(
                [
                  { id: 'all', label: 'All PoPs' },
                  { id: 'Submarine', label: 'Submarine Cable' },
                  { id: 'ITC Backup', label: 'ITC Backup' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRouteFilter(tab.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    routeFilter === tab.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="border-b border-slate-800 text-slate-400">
                <tr>
                  <th className="py-3 pr-4 font-semibold">International PoP</th>
                  <th className="py-3 pr-4 font-semibold">Data Center Handoff</th>
                  <th className="py-3 pr-4 font-semibold">Primary Route Type</th>
                  <th className="py-3 pr-4 font-semibold">Failover Diversity</th>
                  <th className="py-3 pr-4 font-semibold text-right">Average Latency</th>
                  <th className="py-3 font-semibold text-right">Jitter · SLA</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {filteredPops.map((row) => (
                  <tr key={row.id} className="hover:bg-slate-800/30 transition-colors">
                    <td className="py-3.5 pr-4 font-bold text-white whitespace-nowrap">
                      {row.popName}
                    </td>
                    <td className="py-3.5 pr-4 text-slate-300">{row.facility}</td>
                    <td className="py-3.5 pr-4">
                      <span
                        className={`inline-flex items-center gap-1.5 font-medium ${
                          row.routeCategory === 'Submarine' ? 'text-cyan-300' : 'text-amber-300'
                        }`}
                      >
                        <Layers className="h-3.5 w-3.5 shrink-0" />
                        <span>{row.routeType}</span>
                      </span>
                    </td>
                    <td className="py-3.5 pr-4 text-slate-400">{row.backupPath}</td>
                    <td className="py-3.5 pr-4 text-right font-mono font-bold tabular-nums text-emerald-400 whitespace-nowrap">
                      <span className="inline-flex items-center justify-end gap-1">
                        <Clock className="h-3 w-3 text-emerald-400" />
                        <span>{row.avgLatency}</span>
                      </span>
                    </td>
                    <td className="py-3.5 text-right font-mono tabular-nums text-slate-300 whitespace-nowrap">
                      {row.jitter} · {row.slaTarget}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 4. Network Redundancy Diagram */}
        {sectionConfig.showRedundancyDiagram && (
        <div className="rounded-2xl border border-slate-800 bg-[#0c111e] p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <p className="text-xs font-medium text-cyan-300">
                End-to-End Path Diversity &amp; Traffic Architecture
              </p>
              <h3 className="mt-1 text-lg font-bold text-white sm:text-xl">
                Network Redundancy Diagram
              </h3>
            </div>

            <div className="flex flex-wrap items-center gap-1 rounded-lg border border-slate-800 bg-[#060a14] p-1">
              {(
                [
                  { id: 'all', label: 'All Paths Active' },
                  { id: 'submarine', label: 'Primary Subsea (SMW-4/5)' },
                  { id: 'itc', label: 'Terrestrial ITC Failover' },
                ] as const
              ).map((mode) => (
                <button
                  key={mode.id}
                  type="button"
                  onClick={() => setRedundancyPath(mode.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold transition whitespace-nowrap shrink-0 ${
                    redundancyPath === mode.id
                      ? 'bg-cyan-400 text-slate-950'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {mode.label}
                </button>
              ))}
            </div>
          </div>

          {/* Interactive SVG Optical Dual-Path Carrier Schematic */}
          <div className="rounded-xl border border-slate-800/90 bg-[#060a14] p-4 sm:p-6 space-y-5">
            <div className="hidden lg:block">
              <svg
                viewBox="0 0 1120 96"
                className="w-full h-24"
                role="img"
                aria-label="IIG dual-path redundancy flow schematic from Global Tier-1 PoPs through Submarine and ITC Links to Core IIG Anti-DDoS Gateway and Local ISPs"
              >
                {/* Top Subsea Primary Line */}
                <path
                  d="M 110 26 L 395 26 L 685 26 L 985 26"
                  fill="none"
                  stroke={redundancyPath === 'itc' ? '#1e293b' : '#22d3ee'}
                  strokeWidth={redundancyPath === 'itc' ? 2 : 3}
                  strokeDasharray={redundancyPath === 'itc' ? '6 6' : undefined}
                />
                {/* Bottom Terrestrial ITC Line */}
                <path
                  d="M 110 70 L 395 70 L 685 70 L 985 70"
                  fill="none"
                  stroke={redundancyPath === 'submarine' ? '#1e293b' : '#fbbf24'}
                  strokeWidth={redundancyPath === 'submarine' ? 2 : 3}
                  strokeDasharray="8 5"
                />

                {/* Stage Anchor Nodes & Directional Arrowheads */}
                {[
                  { x: 110, label: 'GLOBAL TIER-1 & SG POP' },
                  { x: 395, label: 'DUAL SUBMARINE & ITC' },
                  { x: 685, label: 'CORE IIG & ANTI-DDOS' },
                  { x: 985, label: 'LOCAL ISPS & CLIENTS' },
                ].map((anchor, index) => (
                  <g key={anchor.label}>
                    {index < 3 && (
                      <>
                        <polygon
                          points={`${anchor.x + 150},21 ${anchor.x + 162},26 ${anchor.x + 150},31`}
                          fill={redundancyPath === 'itc' ? '#334155' : '#22d3ee'}
                        />
                        <polygon
                          points={`${anchor.x + 150},65 ${anchor.x + 162},70 ${anchor.x + 150},75`}
                          fill={redundancyPath === 'submarine' ? '#334155' : '#fbbf24'}
                        />
                      </>
                    )}
                    <circle
                      cx={anchor.x}
                      cy={26}
                      r={6}
                      fill="#060a14"
                      stroke={redundancyPath === 'itc' ? '#475569' : '#22d3ee'}
                      strokeWidth={2.5}
                    />
                    <circle
                      cx={anchor.x}
                      cy={70}
                      r={6}
                      fill="#060a14"
                      stroke={redundancyPath === 'submarine' ? '#475569' : '#fbbf24'}
                      strokeWidth={2.5}
                    />
                    <text
                      x={anchor.x}
                      y={51}
                      textAnchor="middle"
                      fill="#cbd5e1"
                      fontSize="10"
                      fontWeight="700"
                      fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                    >
                      {anchor.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>

            {/* 4-Stage Responsive Node Pipeline Cards */}
            <div className="grid gap-4 lg:grid-cols-[1fr_auto_1fr_auto_1fr_auto_1fr] lg:items-stretch">
              {REDUNDANCY_FLOW_NODES.map((node, idx) => {
                const Icon = node.icon;
                const primaryMuted = redundancyPath === 'itc';
                const backupMuted = redundancyPath === 'submarine';

                return (
                  <React.Fragment key={node.step}>
                    <div className="flex flex-col justify-between rounded-xl border border-slate-800 bg-[#0c111e] p-4 transition hover:border-slate-700">
                      <div className="space-y-2.5">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-mono text-[11px] font-semibold text-slate-400">
                            {node.step}
                          </span>
                          <div className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-800 bg-[#060a14]">
                            <Icon className={`h-4 w-4 ${node.accentClass}`} />
                          </div>
                        </div>

                        <div>
                          <h4 className="text-sm font-bold text-white leading-snug">
                            {node.title}
                          </h4>
                          <p className="mt-1 text-xs leading-relaxed text-slate-400">
                            {node.subtitle}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 space-y-1.5 border-t border-slate-800 pt-3 text-[11px]">
                        <div
                          className={`flex items-center justify-between gap-2 transition-opacity ${
                            primaryMuted ? 'opacity-40' : 'opacity-100'
                          }`}
                        >
                          <span className="text-cyan-300 font-medium">{node.primaryPathLabel}</span>
                        </div>
                        <div
                          className={`flex items-center justify-between gap-2 transition-opacity ${
                            backupMuted ? 'opacity-40' : 'opacity-100'
                          }`}
                        >
                          <span className="text-amber-300 font-medium">{node.backupPathLabel}</span>
                        </div>
                        <div className="pt-1 font-mono text-[11px] font-semibold tabular-nums text-emerald-400">
                          {node.metrics}
                        </div>
                      </div>
                    </div>

                    {idx < REDUNDANCY_FLOW_NODES.length - 1 && (
                      <>
                        {/* Desktop Horizontal SVG Connector */}
                        <div
                          className="hidden lg:flex items-center justify-center px-0.5"
                          aria-hidden="true"
                        >
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                            <path
                              d="M3 12H19M19 12L14 7M19 12L14 17"
                              stroke={redundancyPath === 'itc' ? '#fbbf24' : '#22d3ee'}
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </div>

                        {/* Mobile/Tablet Vertical SVG Connector */}
                        <div
                          className="flex lg:hidden items-center justify-center py-0.5"
                          aria-hidden="true"
                        >
                          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
                            <path
                              d="M12 3V19M12 19L7 14M12 19L17 14"
                              stroke={redundancyPath === 'itc' ? '#fbbf24' : '#22d3ee'}
                              strokeWidth="2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </div>
                      </>
                    )}
                  </React.Fragment>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800/80 pt-3 text-xs text-slate-400">
              <div className="flex flex-wrap items-center gap-5">
                <span className="inline-flex items-center gap-2">
                  <span className="inline-block h-0.5 w-5 bg-cyan-400" />
                  <span>Primary Optical Path: SMW-4 / SMW-5 Subsea</span>
                </span>
                <span className="inline-flex items-center gap-2">
                  <span className="inline-block h-0.5 w-5 border-t-2 border-dashed border-amber-400" />
                  <span>Terrestrial Redundancy: Benapole &amp; Akhaura ITC</span>
                </span>
              </div>
              <span className="font-mono tabular-nums text-emerald-400">
                BGP Automatic Failover &lt; 50ms
              </span>
            </div>
          </div>
        </div>
        )}

        {/* 4A. Carrier-Grade IIG & NTTN Infrastructure (4 Hardware Tabs) */}
        <IigInfrastructureStack
          portalId={portalId}
          portalLabel={portalLabel}
          engineerName={engineerName}
          authToken={authToken}
        />

        {/* 4B–4H. Carrier Showcase Modules (Looking Glass, PeeringDB, NTTN Map, Colocation, SLA, 64-District Coverage, Maintenance & RFO) */}
        <IigCarrierShowcaseModules
          showLookingGlass={sectionConfig.showLookingGlass !== false}
          showPeeringPolicy={sectionConfig.showPeeringPolicy !== false}
          showBackboneMap={sectionConfig.showBackboneMap !== false}
          showColocationDarkFiber={sectionConfig.showColocationDarkFiber !== false}
          showComplianceSla={sectionConfig.showComplianceSla !== false}
          showCoverageFinder={sectionConfig.showCoverageFinder !== false}
          showMaintenanceRfo={sectionConfig.showMaintenanceRfo !== false}
          maintenanceEvents={maintenanceEvents}
          publicConnectors={publicConnectors}
          locale={locale}
          onSelectCoverageZone={(district, nttnPop) => {
            setFormState((prev) => ({
              ...prev,
              preferredPop: popDropdownOptions[0] || prev.preferredPop,
              companyName: prev.companyName || `${district} ISP Partner`,
            }));
            handleScrollToQuoteForm();
            void nttnPop;
          }}
          onScrollToQuote={sectionConfig.showQuoteForm ? handleScrollToQuoteForm : undefined}
        />

        {/* 5. Wholesale Bandwidth & BGP Quote Form */}
        {sectionConfig.showQuoteForm && (
        <div
          id="iig-wholesale-quote"
          className="scroll-mt-24 rounded-2xl border border-slate-800 bg-[#0c111e] p-6 sm:p-8"
        >
          <div className="grid gap-8 lg:grid-cols-12">
            {/* Left Commercial Context */}
            <div className="space-y-5 lg:col-span-5">
              <div>
                <p className="text-xs font-medium text-amber-300">
                  B2B Carrier Provisioning Desk
                </p>
                <h3 className="mt-1 text-xl font-bold tracking-tight text-white sm:text-2xl">
                  Wholesale Bandwidth &amp; BGP Quote
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-slate-300">
                  Request custom wholesale IP Transit, protected IPLC wavelengths, private IXP peering, or clean-pipe Anti-DDoS commits from 1 Gbps to 100 Gbps.
                </p>
              </div>

              <div className="rounded-xl border border-slate-800 bg-[#060a14] p-5 space-y-4">
                <div className="text-xs font-semibold text-white">
                  What Happens After Submission
                </div>
                <ul className="space-y-3 text-xs text-slate-300">
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>LOA &amp; cross-connect feasibility verification at your chosen PoP</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>Tiered CIR + burst commercial rate sheet tailored to capacity</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    <span>BGP session &amp; RPKI ROA provisioning plan with 24/7 NOC turn-up</span>
                  </li>
                </ul>

                <div className="grid grid-cols-2 gap-3 border-t border-slate-800 pt-4 text-xs">
                  <div>
                    <div className="text-slate-400">Commit Range</div>
                    <div className="font-mono font-bold tabular-nums text-white">
                      1G – 100G+ CIR
                    </div>
                  </div>
                  <div>
                    <div className="text-slate-400">Provisioning SLA</div>
                    <div className="font-mono font-bold tabular-nums text-emerald-400">
                      Under 24 Hours
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Right Interactive Form */}
            <form
              onSubmit={handleQuoteFormSubmit}
              noValidate
              className="rounded-xl border border-slate-800 bg-[#060a14] p-5 sm:p-6 space-y-5 lg:col-span-7"
            >
              <div className="grid gap-4 sm:grid-cols-2">
                {/* Company / ISP Name */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="iig-company-name"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-200"
                  >
                    <Building2 className="h-3.5 w-3.5 text-slate-400" />
                    <span>Company / ISP Name</span>
                    <span className="text-amber-300">*</span>
                  </label>
                  <input
                    id="iig-company-name"
                    type="text"
                    value={formState.companyName}
                    onChange={(e) => updateField('companyName', e.target.value)}
                    placeholder="e.g., Horizon Metro ISP Ltd."
                    aria-invalid={Boolean(formErrors.companyName)}
                    className={`w-full rounded-lg border bg-[#0c111e] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none transition ${
                      formErrors.companyName
                        ? 'border-rose-500 focus:border-rose-400'
                        : 'border-slate-700 focus:border-amber-400'
                    }`}
                  />
                  {formErrors.companyName && (
                    <p className="text-xs text-rose-400">{formErrors.companyName}</p>
                  )}
                </div>

                {/* Contact Name */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="iig-contact-name"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-200"
                  >
                    <User className="h-3.5 w-3.5 text-slate-400" />
                    <span>Contact Name</span>
                    <span className="text-amber-300">*</span>
                  </label>
                  <input
                    id="iig-contact-name"
                    type="text"
                    value={formState.contactName}
                    onChange={(e) => updateField('contactName', e.target.value)}
                    placeholder="e.g., Tariqul Islam"
                    aria-invalid={Boolean(formErrors.contactName)}
                    className={`w-full rounded-lg border bg-[#0c111e] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none transition ${
                      formErrors.contactName
                        ? 'border-rose-500 focus:border-rose-400'
                        : 'border-slate-700 focus:border-amber-400'
                    }`}
                  />
                  {formErrors.contactName && (
                    <p className="text-xs text-rose-400">{formErrors.contactName}</p>
                  )}
                </div>

                {/* Business Email */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="iig-business-email"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-200"
                  >
                    <Mail className="h-3.5 w-3.5 text-slate-400" />
                    <span>Business Email</span>
                    <span className="text-amber-300">*</span>
                  </label>
                  <input
                    id="iig-business-email"
                    type="email"
                    value={formState.businessEmail}
                    onChange={(e) => updateField('businessEmail', e.target.value)}
                    placeholder="noc@your-isp.com"
                    aria-invalid={Boolean(formErrors.businessEmail)}
                    className={`w-full rounded-lg border bg-[#0c111e] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none transition ${
                      formErrors.businessEmail
                        ? 'border-rose-500 focus:border-rose-400'
                        : 'border-slate-700 focus:border-amber-400'
                    }`}
                  />
                  {formErrors.businessEmail && (
                    <p className="text-xs text-rose-400">{formErrors.businessEmail}</p>
                  )}
                </div>

                {/* Phone Number */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="iig-phone-number"
                    className="flex items-center gap-1.5 text-xs font-semibold text-slate-200"
                  >
                    <Phone className="h-3.5 w-3.5 text-slate-400" />
                    <span>Phone Number</span>
                    <span className="text-amber-300">*</span>
                  </label>
                  <input
                    id="iig-phone-number"
                    type="tel"
                    value={formState.phoneNumber}
                    onChange={(e) => updateField('phoneNumber', e.target.value)}
                    placeholder="+880 1711-000000"
                    aria-invalid={Boolean(formErrors.phoneNumber)}
                    className={`w-full rounded-lg border bg-[#0c111e] px-3.5 py-2.5 text-sm text-white placeholder:text-slate-500 focus:outline-none transition ${
                      formErrors.phoneNumber
                        ? 'border-rose-500 focus:border-rose-400'
                        : 'border-slate-700 focus:border-amber-400'
                    }`}
                  />
                  {formErrors.phoneNumber && (
                    <p className="text-xs text-rose-400">{formErrors.phoneNumber}</p>
                  )}
                </div>

                {/* ASN Number (Optional) */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="iig-asn-number"
                    className="text-xs font-semibold text-slate-200 flex items-center justify-between"
                  >
                    <span>ASN Number</span>
                    <span className="font-normal text-slate-400">Optional</span>
                  </label>
                  <input
                    id="iig-asn-number"
                    type="text"
                    value={formState.asnNumber}
                    onChange={(e) => updateField('asnNumber', e.target.value)}
                    placeholder="e.g., AS138901"
                    aria-invalid={Boolean(formErrors.asnNumber)}
                    className={`w-full rounded-lg border bg-[#0c111e] px-3.5 py-2.5 font-mono text-sm text-white placeholder:font-sans placeholder:text-slate-500 focus:outline-none transition ${
                      formErrors.asnNumber
                        ? 'border-rose-500 focus:border-rose-400'
                        : 'border-slate-700 focus:border-amber-400'
                    }`}
                  />
                  {formErrors.asnNumber && (
                    <p className="text-xs text-rose-400">{formErrors.asnNumber}</p>
                  )}
                </div>

                {/* Service Type */}
                <div className="space-y-1.5">
                  <label
                    htmlFor="iig-service-type"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Service Type
                  </label>
                  <select
                    id="iig-service-type"
                    value={formState.serviceType}
                    onChange={(e) =>
                      updateField('serviceType', e.target.value as WholesaleServiceType)
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none transition"
                  >
                    {SERVICE_TYPE_OPTIONS.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Preferred PoP Location */}
                <div className="space-y-1.5 sm:col-span-2">
                  <label
                    htmlFor="iig-preferred-pop"
                    className="block text-xs font-semibold text-slate-200"
                  >
                    Preferred PoP Location
                  </label>
                  <select
                    id="iig-preferred-pop"
                    value={formState.preferredPop}
                    onChange={(e) => updateField('preferredPop', e.target.value)}
                    aria-invalid={Boolean(formErrors.preferredPop)}
                    className="w-full rounded-lg border border-slate-700 bg-[#0c111e] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none transition"
                  >
                    {popDropdownOptions.map((pop) => (
                      <option key={pop} value={pop}>
                        {pop}
                      </option>
                    ))}
                  </select>
                  {formErrors.preferredPop && (
                    <p className="text-xs text-rose-400">{formErrors.preferredPop}</p>
                  )}
                </div>

                {/* Required Capacity Slider (1 Gbps to 100 Gbps) */}
                <div className="space-y-3 rounded-xl border border-slate-800 bg-[#0c111e] p-4 sm:col-span-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor="iig-capacity-slider"
                      className="text-xs font-semibold text-slate-200"
                    >
                      Required Capacity (1 Gbps – 100 Gbps)
                    </label>
                    <span className="font-mono text-lg font-bold tabular-nums text-amber-300">
                      {formState.requiredCapacityGbps} Gbps
                    </span>
                  </div>

                  <input
                    id="iig-capacity-slider"
                    type="range"
                    min={1}
                    max={100}
                    step={1}
                    value={formState.requiredCapacityGbps}
                    onChange={(e) =>
                      updateField('requiredCapacityGbps', Number(e.target.value))
                    }
                    className="w-full h-2 cursor-pointer appearance-none rounded-lg accent-amber-400"
                    style={{
                      background: `linear-gradient(to right, #fbbf24 0%, #fbbf24 ${sliderProgressPercent}%, #1e293b ${sliderProgressPercent}%, #1e293b 100%)`,
                    }}
                  />

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] tabular-nums text-slate-400">
                      1 Gbps min · 100 Gbps max
                    </span>
                    <div className="flex items-center gap-1.5">
                      {CAPACITY_PRESETS.map((preset) => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => updateField('requiredCapacityGbps', preset)}
                          className={`rounded-md border px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums transition whitespace-nowrap shrink-0 ${
                            formState.requiredCapacityGbps === preset
                              ? 'border-amber-400 bg-amber-400 text-slate-950'
                              : 'border-slate-700 bg-[#060a14] text-slate-300 hover:border-slate-500 hover:text-white'
                          }`}
                        >
                          {preset}G
                        </button>
                      ))}
                    </div>
                  </div>
                  {formErrors.requiredCapacityGbps && (
                    <p className="text-xs text-rose-400">{formErrors.requiredCapacityGbps}</p>
                  )}
                </div>

                {/* Interactive Wholesale MRC & OTC Calculator */}
                {sectionConfig.showMrcCalculator !== false && (
                  <div className="space-y-4 rounded-xl border border-amber-400/35 bg-[#0a1020] p-4 sm:col-span-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="text-xs font-bold text-amber-300">{i18n.iigCalcTitle}</div>
                        <div className="text-[11px] text-slate-400">
                          Instant wholesale CIR, +50% 95th percentile burst &amp; protection estimate attached to your inquiry.
                        </div>
                      </div>
                      <div className="inline-flex rounded-lg border border-slate-700 bg-[#060a14] p-0.5 text-[11px] font-bold">
                        <button
                          type="button"
                          onClick={() => setMrcCurrency('USD')}
                          className={`rounded-md px-2.5 py-1 transition cursor-pointer ${
                            mrcCurrency === 'USD' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
                          }`}
                        >
                          USD
                        </button>
                        <button
                          type="button"
                          onClick={() => setMrcCurrency('BDT')}
                          className={`rounded-md px-2.5 py-1 transition cursor-pointer ${
                            mrcCurrency === 'BDT' ? 'bg-amber-400 text-slate-950' : 'text-slate-300'
                          }`}
                        >
                          BDT (৳)
                        </button>
                      </div>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-3">
                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-300">
                          Route Protection
                        </label>
                        <select
                          value={protectionMode}
                          onChange={(e) => setProtectionMode(e.target.value as IigProtectionOption)}
                          className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-2.5 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                        >
                          <option value="Unprotected Wet">Unprotected Wet (1.0x)</option>
                          <option value="Protected 1+1">Protected 1+1 Subsea+ITC</option>
                          <option value="Diversity Trio">Diversity Trio (Wet+Dry+IX)</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-300">
                          95th Percentile Burst
                        </label>
                        <select
                          value={burstPolicy}
                          onChange={(e) => setBurstPolicy(e.target.value as IigBurstPolicy)}
                          className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-2.5 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                        >
                          <option value="Flat CIR">Flat CIR (No Burst)</option>
                          <option value="+50% 95th Burst">+50% 95th Percentile Burst</option>
                        </select>
                      </div>

                      <div className="space-y-1">
                        <label className="block text-[11px] font-semibold text-slate-300">
                          Contract Term
                        </label>
                        <select
                          value={contractTermMonths}
                          onChange={(e) =>
                            setContractTermMonths(Number(e.target.value) as IigContractTermMonths)
                          }
                          className="w-full rounded-lg border border-slate-700 bg-[#060a14] px-2.5 py-2 text-xs text-white focus:border-amber-400 focus:outline-none"
                        >
                          <option value={12}>12 Months (Standard)</option>
                          <option value={24}>24 Months (Save 7% + OTC Waived)</option>
                          <option value={36}>36 Months (Save 14% + OTC Waived)</option>
                        </select>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-800 bg-[#060a14] px-4 py-3 text-xs">
                      <div>
                        <div className="text-slate-400">Estimated Monthly Recurring (MRC)</div>
                        <div className="font-mono text-xl font-bold tabular-nums text-emerald-400">
                          {mrcCurrency === 'USD'
                            ? `$${mrcEstimate.monthlyUsd.toLocaleString('en-US')} / mo`
                            : `৳${mrcEstimate.monthlyBdt.toLocaleString('en-BD')} / mo`}
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-4 font-mono text-[11px] text-slate-300">
                        <div>
                          <div className="text-slate-500">Rate / Gbps</div>
                          <div className="font-bold text-white">${mrcEstimate.effectivePerGbpsUsd}/G</div>
                        </div>
                        <div>
                          <div className="text-slate-500">Burst Ceiling</div>
                          <div className="font-bold text-cyan-300">{mrcEstimate.burstCeilingGbps}G</div>
                        </div>
                        <div>
                          <div className="text-slate-500">Setup / OTC</div>
                          <div className="font-bold text-amber-300">
                            {mrcEstimate.otcWaived ? 'Waived ($0)' : `$${mrcEstimate.otcUsd}`}
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {submitError && (
                <div className="rounded-lg border border-rose-500/40 bg-rose-500/10 px-3.5 py-2.5 text-xs text-rose-300">
                  {submitError}
                </div>
              )}

              <div className="flex flex-col gap-3 border-t border-slate-800 pt-4 sm:flex-row sm:items-center sm:justify-between">
                <p className="text-xs text-slate-400">
                  LOA &amp; BGP engineering response issued within 4 business hours.
                </p>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs sm:text-sm font-bold text-slate-950 transition hover:bg-amber-300 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0"
                >
                  <Send className="h-4 w-4" />
                  <span>{isSubmitting ? 'Submitting Request...' : 'Request Wholesale Quote'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
        )}
      </div>

      {/* Quote Confirmation Modal */}
      {confirmedQuote && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="iig-quote-confirmed-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0c111e] p-6 sm:p-7 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-4">
              <div className="flex items-center gap-3">
                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10">
                  <CheckCircle2 className="h-6 w-6 text-emerald-400" />
                </div>
                <div>
                  <p className="font-mono text-xs font-semibold tabular-nums text-emerald-400">
                    {confirmedQuote.referenceId}
                  </p>
                  <h4
                    id="iig-quote-confirmed-title"
                    className="text-lg font-bold text-white"
                  >
                    Wholesale BGP Quote Received
                  </h4>
                </div>
              </div>

              <button
                type="button"
                onClick={() => setConfirmedQuote(null)}
                aria-label="Close confirmation modal"
                className="rounded-lg border border-slate-800 bg-[#060a14] p-1.5 text-slate-400 transition hover:text-white"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <p className="text-xs sm:text-sm leading-relaxed text-slate-300">
              Your wholesale bandwidth request for{' '}
              <span className="font-semibold text-white">
                {confirmedQuote.payload.companyName}
              </span>{' '}
              has been logged. Our IIG carrier engineering desk will email LOA and pricing details to{' '}
              <span className="font-semibold text-amber-300">
                {confirmedQuote.payload.businessEmail}
              </span>
              .
            </p>

            <div className="grid grid-cols-2 gap-3 rounded-xl border border-slate-800 bg-[#060a14] p-4 text-xs">
              <div>
                <div className="text-slate-400">Service Type</div>
                <div className="mt-0.5 font-semibold text-white">
                  {confirmedQuote.payload.serviceType}
                </div>
              </div>
              <div>
                <div className="text-slate-400">Committed Capacity</div>
                <div className="mt-0.5 font-mono font-bold tabular-nums text-amber-300">
                  {confirmedQuote.payload.requiredCapacityGbps} Gbps
                </div>
              </div>
              <div>
                <div className="text-slate-400">Preferred PoP</div>
                <div className="mt-0.5 font-semibold text-white">
                  {confirmedQuote.payload.preferredPop}
                </div>
              </div>
                <div>
                  <div className="text-slate-400">ASN</div>
                  <div className="mt-0.5 font-mono font-semibold text-cyan-300">
                    {confirmedQuote.payload.asnNumber || 'Not Provided'}
                  </div>
                </div>
                {confirmedQuote.payload.estimatedMonthlyUsd && (
                  <div className="col-span-2 border-t border-slate-800 pt-2.5 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-slate-400">
                      Est. Wholesale MRC ({confirmedQuote.payload.contractTermMonths}m ·{' '}
                      {confirmedQuote.payload.protectionMode})
                    </span>
                    <span className="font-mono font-bold text-emerald-400">
                      ${confirmedQuote.payload.estimatedMonthlyUsd.toLocaleString('en-US')}/mo
                    </span>
                  </div>
                )}
                {confirmedQuote.emailDispatchStatus && (
                  <div className="col-span-2 text-[11px] font-mono text-amber-300">
                    Email Status: {confirmedQuote.emailDispatchStatus}
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setLoaModalOpen(true)}
                  className="inline-flex items-center justify-center rounded-xl border border-cyan-400/50 bg-cyan-500/10 px-4 py-2.5 text-xs font-bold text-cyan-300 transition hover:bg-cyan-500 hover:text-slate-950 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {i18n.iigLoaPreviewBtn}
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmedQuote(null)}
                  className="inline-flex items-center justify-center rounded-xl bg-amber-400 px-5 py-2.5 text-xs sm:text-sm font-bold text-slate-950 transition hover:bg-amber-300 whitespace-nowrap shrink-0"
                >
                  Done
                </button>
              </div>
            </div>
          </div>
        )}

      {/* Printable LOA & Multi-Vendor BGP Config Modal */}
      {confirmedQuote && (
        <IigLoaBgpModal
          open={loaModalOpen}
          onClose={() => setLoaModalOpen(false)}
          referenceId={confirmedQuote.referenceId}
          companyName={confirmedQuote.payload.companyName}
          contactName={confirmedQuote.payload.contactName}
          asnNumber={confirmedQuote.payload.asnNumber}
          serviceType={confirmedQuote.payload.serviceType}
          capacityGbps={confirmedQuote.payload.requiredCapacityGbps}
          preferredPop={confirmedQuote.payload.preferredPop}
        />
      )}

      {/* IIG <-> Head Portal Access & Demo Request Modal */}
      <IigHeadAccessBridgeModal
        open={headBridgeModalOpen}
        onClose={() => setHeadBridgeModalOpen(false)}
        authToken={authToken}
        defaultCompanyName={portalLabel}
        defaultOperatorName={engineerName}
        onEnterHeadPortalSession={onEnterHeadPortalSession}
        onOpenHeadLogin={onOpenHeadLogin}
      />
    </section>
  );
};


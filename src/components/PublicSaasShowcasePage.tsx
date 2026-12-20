import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Briefcase,
  Building2,
  Camera,
  Check,
  CheckCircle2,
  Copy,
  Cpu,
  ExternalLink,
  Film,
  Globe,
  Headphones,
  Layers,
  Lock,
  Mail,
  MapPin,
  Network,
  Phone,
  Radio,
  Receipt,
  Router,
  Search,
  Server,
  ShieldCheck,
  Store,
  Tv,
  UploadCloud,
  Users,
  Wrench,
  X,
} from 'lucide-react';
import { AnimatePresence, motion, useScroll, useSpring } from 'motion/react';
import heroTelecomNocImg from '../assets/images/hero_telecom_noc_1796573650491.jpg';
import fttxGisFiberMapImg from '../assets/images/fttx_gis_fiber_map_1796573649713.jpg';
import mikrotikCoreRackImg from '../assets/images/mikrotik_core_rack_1796573649567.jpg';
import corporateB2bCommandImg from '../assets/images/corporate_b2b_command_1797410584086.jpg';
import abxBiometricOfficeImg from '../assets/images/abx_biometric_office_1797594849518.jpg';
import resellerPopDistributionImg from '../assets/images/reseller_pop_distribution_1797594849491.jpg';
import { AuthSession, ispApi, MasterOwnerSession } from '../api/client';
import { AnimatedMetricCounter } from './AnimatedMetricCounter';
import { CoverageAndSpeedFinder } from './CoverageAndSpeedFinder';
import { GlassyHomeNavbar } from './GlassyHomeNavbar';
import { HomeWorkspaceAndRoiShowcase } from './HomeWorkspaceAndRoiShowcase';
import { IigGatewaySection } from './IigGatewaySection';
import { LiveTvHub, SAMPLE_FTA_CHANNELS } from './LiveTvHub';
import { OrbitalServiceShowcase } from './OrbitalServiceShowcase';
import {
  PublicFttxSection,
  PublicHomeExecutiveSections,
  PublicIptspSection,
  type PublicSectionKey,
} from './PublicIptspAndFttxSections';
import { PWAInstallButton } from './PWAInstallControls';
import { EvasiveSubmitButton, SoftGoldSplitCard } from './SoftGoldSplitCard';
import { ThemeTogglePill } from './ThemeTogglePill';
import {
  DemoAccessRequest,
  DemoServiceInterest,
  LiveTvServerConfig,
  MicroIspPlanTier,
  PublicLocale,
  SaasPlan,
  SingleResellerOrder,
  TenantBrandPublic,
} from '../types';
import { useLanguage } from '../contexts/LanguageContext';
import { PUBLIC_I18N } from '../utils/iigGenerators';
import type { PublicShowcaseSectionTarget } from '../utils/portalRouting';

interface PublicSaasShowcasePageProps {
  onOpenPortalLogin: () => void;
  onOpenPublicStatus: () => void;
  onOpenMasterOwner?: () => void;
  onOpenStaffErp?: () => void;
  onOpenCorporateClient?: () => void;
  onOpenIigPortal?: () => void;
  onLaunchDemoSession?: (session: AuthSession) => void;
  initialSectionTarget?: PublicShowcaseSectionTarget;
  activeTenant?: TenantBrandPublic | null;
  portalSession?: AuthSession | null;
  masterOwnerSession?: MasterOwnerSession | null;
}

const DEMO_SERVICE_OPTIONS: DemoServiceInterest[] = [
  'Full Enterprise OSS/BSS + ERP Suite',
  'Full Enterprise OSS/BSS Suite',
  'Standalone MAC/POP Reseller Portal',
  'Custom FTTx Fiber GIS Mapping Service',
  'ISP Internal HR, Installation & CBAS Accounting ERP',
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
    ours: 'Keyless Esri Dark Canvas & OSM NOC map with TJ-Box core splices, nearest-splitter auto-match & OTDR fault distance',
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
    capability: 'Built-in Staff ERP, WebAttendance & CBAS Approval',
    legacy: 'Paper vouchers, WhatsApp requisitions & zero serial audit lock',
    ours: 'Full /staff-erp with Physical/Logical Installation sign-off, GPS WebAttendance & System → Admin → Account → Head sequential approvals',
  },
  {
    capability: 'Hybrid AI + Human 16xxx Cloud PBX & BTRC ERP',
    legacy: 'External call center tools & manual Excel VAT/IPDR files',
    ours: 'Built-in 16xxx AI/human call center workflows, Area/OLT Mass Outage SMS, BTRC IPDR NAT lookup & Mushak 6.3 VAT accounting',
  },
  {
    capability: 'MAC Reseller & Corporate DIA Enterprise Division',
    legacy: 'Scattered Excel deals; zero engineer feasibility or UAT handover tracking',
    ours: '4 dedicated roles (MAC/Corporate Marketing & Engineer) with Feasibility Survey, PO, VLAN/Public IP/BGP Commissioning, UAT & KAM Commission',
  },
  {
    capability: 'Live RADIUS Demo Sandbox, CCTV, Media Server & CPE RMA',
    legacy: 'Buy blindly without RADIUS testing; separate tools for CCTV, FTP & ONU warranty',
    ours: 'SSRF-safe Live RADIUS/MikroTik/OLT tester inside demo, Office CCTV archive, BDIX Movie/FTP server, TR-069 Wi-Fi control & CPE serial warranty',
  },
];

type ServiceCatalogCategory =
  | 'All Services'
  | 'Core & FTTx'
  | 'Sales & Resellers'
  | 'Billing & ERP'
  | 'Media, CCTV & Ops';

const COMPLETE_SERVICE_CATALOG: Array<{
  num: string;
  title: string;
  category: Exclude<ServiceCatalogCategory, 'All Services'>;
  summary: string;
  highlights: string;
  accentClass: string;
  demoService: DemoServiceInterest;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    num: '01',
    title: 'Core RADIUS, MikroTik/Juniper BNG & Live Demo Tester',
    category: 'Core & FTTx',
    summary:
      'Automated FreeRADIUS (RFC 2865) + Multi-MikroTik & Juniper MX zone pooling with an SSRF-safe isolated sandbox to live-test your own RADIUS, RouterOS, OLT, or MySQL before buying.',
    highlights: 'UDP 1812 Test · WireGuard VPN · Instant CoA Unblock',
    accentClass: 'text-amber-300',
    demoService: 'Multi-MikroTik & Juniper Core Automation',
    icon: Server,
  },
  {
    num: '02',
    title: 'FTTx Fiber GIS Map, TJ-Box Splices & 22+ OLT EMS',
    category: 'Core & FTTx',
    summary:
      'Keyless Esri Dark Canvas & OSM fiber plant map with 1:8/1:16/1:32 splitter GPS pins, TJ-Box core splice matrices, real-time VSOL/BDCOM/Huawei/ZTE Rx dBm & OTDR fault triangulation.',
    highlights: 'Keyless GIS · Live Rx dBm · OTDR Cut Locator',
    accentClass: 'text-cyan-300',
    demoService: 'Custom FTTx Fiber GIS Mapping Service',
    icon: MapPin,
  },
  {
    num: '03',
    title: 'MAC & Corporate DIA Division (4 Specialized Roles)',
    category: 'Sales & Resellers',
    summary:
      'Dedicated MAC Marketing KAM, MAC Engineer, Corporate Marketing KAM & Corporate Engineer workflow: Feasibility Survey (POP/NTTN/Fiber CAPEX) → PO → VLAN/Public IP/BGP → UAT & Auto-MRC Billing.',
    highlights: '4 B2B Roles · /29-/30 Public IP · KAM MRC/OTC Commission',
    accentClass: 'text-emerald-300',
    demoService: 'Full Enterprise OSS/BSS + ERP Suite',
    icon: Building2,
  },
  {
    num: '04',
    title: 'Zero-TrxID Billing, Field Cash Route & Daily Settlement',
    category: 'Billing & ERP',
    summary:
      'Automated bKash, Nagad & SSLCommerz webhooks with Walled Garden self-pay, plus field collector route sheets, daily cash handover to Accounts, ISP Expense/Payables P&L PDF & CSAT ratings.',
    highlights: 'bKash/Nagad Webhook · Collector Route · P&L PDF',
    accentClass: 'text-amber-300',
    demoService: 'Full Enterprise OSS/BSS Suite',
    icon: Receipt,
  },
  {
    num: '05',
    title: 'ABX Staff ERP, Biometric ADMS & CBAS Serial Lock',
    category: 'Billing & ERP',
    summary:
      'ZKTeco & Hikvision ADMS fingerprint cloud push, Mobile GPS WebAttendance, Live Employee GPS Map, Physical/Logical Installation sign-off, HR Payroll & System → Admin → Account → Head approval engine.',
    highlights: 'ZKTeco/Hikvision ADMS · GPS Map · Serial Approval Lock',
    accentClass: 'text-cyan-300',
    demoService: 'ISP Internal HR, Installation & CBAS Accounting ERP',
    icon: Briefcase,
  },
  {
    num: '06',
    title: 'TR-069 Remote Router Control & Bilingual Client Portal',
    category: 'Core & FTTx',
    summary:
      'Change subscriber Wi-Fi SSID/password or reboot CPE remotely via TR-069, view 7-day optical/speed graphs, switch Bangla/English client self-care, and auto-credit ৳200 Refer-a-Friend rewards.',
    highlights: 'TR-069 Wi-Fi Control · বাংলা / EN · ৳200 Referral',
    accentClass: 'text-sky-300',
    demoService: 'Full Enterprise OSS/BSS Suite',
    icon: Router,
  },
  {
    num: '07',
    title: 'CPE Hardware Inventory, ONU Warranty & RMA Tracker',
    category: 'Media, CCTV & Ops',
    summary:
      'Track every ONU, dual-band router, switch, and optical drum by serial/MAC with POP stock alerts, customer assignment history, warranty countdowns, and defective RMA replacement logs.',
    highlights: 'Serial/MAC Audit · Stock Alerts · Warranty & RMA',
    accentClass: 'text-amber-300',
    demoService: 'Full Enterprise OSS/BSS + ERP Suite',
    icon: Wrench,
  },
  {
    num: '08',
    title: 'Office Live CCTV Archive & ISP Movie / BDIX FTP Server',
    category: 'Media, CCTV & Ops',
    summary:
      'Monitor POP & office RTSP/HLS CCTV feeds with archived playback alongside built-in ISP Movie & BDIX FTP Media Server integration (Jellyfin / Plex / Emby) accessible directly from the subscriber portal.',
    highlights: 'RTSP/HLS CCTV · BDIX FTP · Jellyfin / Plex / Emby',
    accentClass: 'text-violet-300',
    demoService: 'Full Enterprise OSS/BSS + ERP Suite',
    icon: Film,
  },
  {
    num: '09',
    title: '16xxx Bengali AI PBX, WhatsApp NOC & Mass Outage SMS',
    category: 'Media, CCTV & Ops',
    summary:
      '24/7 Bengali neural voice 16xxx SIP call center with live ONU LOS diagnostics, WhatsApp NOC group auto-dispatch, and 1-click Area/OLT/Splitter Mass Outage SMS broadcast in Bangla & English.',
    highlights: '16xxx SIP AI · WhatsApp Dispatch · Area/OLT Outage SMS',
    accentClass: 'text-pink-300',
    demoService: 'Hybrid AI + Human 16xxx Cloud PBX',
    icon: Headphones,
  },
  {
    num: '10',
    title: 'BTRC IPDR NAT Log Server & Mushak 6.3 VAT Compliance',
    category: 'Billing & ERP',
    summary:
      'Instant CGNAT/IPDR session lookup for BTRC compliance audits, automated Mushak 6.3 VAT challans, reseller wholesale commission statements, and immutable audit trails.',
    highlights: 'BTRC IPDR Search · Mushak 6.3 VAT · Audit Logs',
    accentClass: 'text-emerald-300',
    demoService: 'Full Enterprise OSS/BSS Suite',
    icon: ShieldCheck,
  },
  {
    num: '11',
    title: '1-Hour Express Migration, CSV Importer & Go-Live Backup',
    category: 'Core & FTTx',
    summary:
      'Migrate safely from legacy PHP billing portals with zero downtime using our bulk CSV subscriber importer, parallel-run router cutover, 8-point Go-Live checklist & JSON backup/restore checkpoints.',
    highlights: 'Bulk CSV Import · Zero-Downtime Cutover · Backup/Restore',
    accentClass: 'text-cyan-300',
    demoService: 'Full Enterprise OSS/BSS + ERP Suite',
    icon: UploadCloud,
  },
  {
    num: '12',
    title: 'Multi-Tenant Master Owner Console & 4 Vendor Team Roles',
    category: 'Sales & Resellers',
    summary:
      'Control white-label ISP tenants from /master-owner with dedicated User ID/Password logins for Vendor Accounts, Marketing, Installer & Helpdesk staff—plus 1-click In-Demo License Ordering.',
    highlights: '4 Vendor Team Roles · Tenant Controls · In-Demo Checkout',
    accentClass: 'text-amber-300',
    demoService: 'Full Enterprise OSS/BSS + ERP Suite',
    icon: Users,
  },
];

const ENTERPRISE_TIERS: Array<{
  plan: SaasPlan;
  monthlyBdt: number;
  abxAddonBdt: number;
  onuCap: string;
  popCap: string;
  tagline: string;
  featured?: boolean;
  coreFeatures: string[];
}> = [
  {
    plan: 'Starter',
    monthlyBdt: 18000,
    abxAddonBdt: 6500,
    onuCap: 'Up to 1,000 ONUs',
    popCap: '1–3 POPs',
    tagline: 'Essential OSS/BSS automation for growing regional broadband operators.',
    coreFeatures: [
      'White-Label Subdomain (yourisp.alobd.com)',
      'Core BNG / MikroTik CCR + Live RADIUS Sandbox Tester',
      'Zero-TrxID bKash / Nagad Billing & Field Cash Route',
      'Multi-Vendor OLT dBm, Keyless GIS, TR-069 & CPE Warranty',
    ],
  },
  {
    plan: 'National ISP Pro',
    monthlyBdt: 55000,
    abxAddonBdt: 9500,
    onuCap: 'Up to 10,000 ONUs',
    popCap: '4–15 POPs',
    tagline: 'Full multi-POP carrier suite with MAC & Corporate division, CCTV/Media & Express Migration.',
    featured: true,
    coreFeatures: [
      'All 12 ISP Staff Roles (incl. MAC & Corporate Teams) + 1-Hour Migration',
      'Juniper MX / MikroTik / Huawei Core BNG Zone Builder',
      'MAC/POP Resellers, Office CCTV, BDIX Movie Server & Mass Outage SMS',
      'BTRC IPDR Compliance, Mushak 6.3 VAT, P&L PDF & WhatsApp QR',
    ],
  },
  {
    plan: 'NTTN Carrier Unlimited',
    monthlyBdt: 120000,
    abxAddonBdt: 14000,
    onuCap: '50,000+ ONUs',
    popCap: '16–60+ POPs',
    tagline: 'Nationwide carrier-grade OSS/BSS for Tier-1 ISPs & NTTN backbone teams.',
    coreFeatures: [
      'Unlimited POPs, Core BNGs & Multi-Vendor OLT Fleet',
      'Full MAC & Corporate DIA Pipeline (Feasibility → BGP/IP → UAT)',
      'OTDR/RFTS Fault Mapping, BGP RPKI & DDoS RTBH Shield',
      'Dedicated DB Cluster, Master Vendor Team Roles & Full API Access',
    ],
  },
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

const HOME_HUB_TABS: Array<{
  id: Exclude<PublicSectionKey, 'home'>;
  label: string;
  bnLabel: string;
  eyebrow: string;
  bnEyebrow: string;
  subtitle: string;
  bnSubtitle: string;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  {
    id: 'packages',
    label: 'Packages',
    bnLabel: 'প্যাকেজ',
    eyebrow: 'Licensing & Micro-ISP',
    bnEyebrow: 'লাইসেন্সিং ও মাইক্রো-ISP',
    subtitle: 'Core ISP plans with ABX ERP toggle, super bundles, lifetime buyouts, and instant online reseller checkout.',
    bnSubtitle: 'ABX ERP টগলসহ কোর ISP প্ল্যান, সুপার বান্ডেল, লাইফটাইম লাইসেন্স ও অনলাইন রিসেলার চেকআউট।',
    icon: Receipt,
  },
  {
    id: 'coverage',
    label: 'Coverage',
    bnLabel: 'কাভারেজ',
    eyebrow: 'Zone & Fiber Finder',
    bnEyebrow: 'জোন ও ফাইবার ফাইন্ডার',
    subtitle: 'Search coverage across 64 districts and match bandwidth packages to your budget.',
    bnSubtitle: '৬৪ জেলায় ফাইবার কাভারেজ চেক করুন এবং বাজেট অনুযায়ী প্যাকেজ বেছে নিন।',
    icon: MapPin,
  },
  {
    id: 'fttx',
    label: 'FTTX',
    bnLabel: 'FTTX',
    eyebrow: 'GPON / EPON / XGS-PON',
    bnEyebrow: 'GPON / EPON / XGS-PON',
    subtitle: 'Optical fiber distribution engineering, multi-vendor OLT telemetry, and GIS splitter tracking.',
    bnSubtitle: 'অপটিক্যাল ফাইবার ডিস্ট্রিবিউশন ইঞ্জিনিয়ারিং, OLT টেলিমেট্রি এবং GIS স্প্লিটার ট্র্যাকিং।',
    icon: Radio,
  },
  {
    id: 'livetv',
    label: 'Live TV',
    bnLabel: 'লাইভ টিভি',
    eyebrow: 'BDIX Media Hub',
    bnEyebrow: 'BDIX মিডিয়া হাব',
    subtitle: 'Free-to-air live HLS and YouTube TV streams with interactive smart remote.',
    bnSubtitle: 'ইন্টারঅ্যাক্টিভ স্মার্ট রিমোটসহ ফ্রি-টু-এয়ার লাইভ HLS ও ইউটিউব টিভি স্ট্রিমিং।',
    icon: Tv,
  },
  {
    id: 'iptsp',
    label: 'IPTSP',
    bnLabel: 'IPTSP',
    eyebrow: '096xx DID & Wholesale SIP',
    bnEyebrow: '096xx DID ও হোলসেল SIP',
    subtitle: 'Commercial IP telephony, SIP trunk failover, jitter buffer thresholds, Cloud PBX, and WebRTC dialer.',
    bnSubtitle: 'কমার্শিয়াল IP টেলিফোনি, SIP ট্রাঙ্ক ফেইলওভার, জিটার বাফার কন্ট্রোল, ক্লাউড PBX ও ওয়েব ডায়ালার।',
    icon: Phone,
  },
  {
    id: 'iig',
    label: 'IIG',
    bnLabel: 'IIG',
    eyebrow: 'International Gateway',
    bnEyebrow: 'ইন্টারন্যাশনাল গেটওয়ে',
    subtitle: 'Subsea redundancy topology, live looking glass, and carrier BGP quote desk.',
    bnSubtitle: 'সাবমেরিন রিডান্ড্যান্সি টপোলজি, লাইভ লুকিং গ্লাস ও ক্যারিয়ার BGP কোট ডেস্ক।',
    icon: Globe,
  },
  {
    id: 'isp',
    label: 'ISP',
    bnLabel: 'ISP',
    eyebrow: 'Complete OSS/BSS Suite',
    bnEyebrow: 'সম্পূর্ণ OSS/BSS সুইট',
    subtitle: '3D orbital architecture, 5 role workspaces, ROI calculator, 12 production modules, and live sandbox.',
    bnSubtitle: '৩ডি অরবিটাল আর্কিটেকচার, ৫টি রোল ওয়ার্কস্পেস, ROI ক্যালকুলেটর, ১২টি মডিউল ও লাইভ স্যান্ডবক্স।',
    icon: Layers,
  },
];

function resolveHubTabForSection(sectionId: string | null | undefined): PublicSectionKey | null {
  if (!sectionId) return null;
  if (sectionId === 'home') return 'home';
  if (sectionId === 'packages' || sectionId === 'modular-services' || sectionId === 'micro-isp-store') return 'packages';
  if (sectionId === 'coverage' || sectionId === 'iig-coverage-finder') return 'coverage';
  if (sectionId === 'fttx') return 'fttx';
  if (sectionId === 'livetv' || sectionId === 'live-tv-showcase') return 'livetv';
  if (sectionId === 'iptsp') return 'iptsp';
  if (sectionId === 'iig' || sectionId === 'iig-gateway' || sectionId === 'iig-looking-glass') return 'iig';
  if (
    sectionId === 'isp' ||
    sectionId === 'workspace-preview' ||
    sectionId === 'orbital-showcase' ||
    sectionId === 'service-directory' ||
    sectionId === 'comparison' ||
    sectionId === 'demo-sandbox'
  ) {
    return 'isp';
  }
  return null;
}

export const PublicSaasShowcasePage: React.FC<PublicSaasShowcasePageProps> = ({
  onOpenPortalLogin,
  onOpenPublicStatus,
  onOpenMasterOwner,
  onOpenStaffErp,
  onOpenCorporateClient,
  onOpenIigPortal,
  onLaunchDemoSession,
  initialSectionTarget = null,
  activeTenant = null,
  portalSession = null,
  masterOwnerSession = null,
}) => {
  const { lang: locale, setLang: setLocale } = useLanguage();
  const t = PUBLIC_I18N[locale];
  const [enabled, setEnabled] = useState(true);
  const [vendorCompany, setVendorCompany] = useState('ALOBD Ltd');
  const [supportEmail, setSupportEmail] = useState('sales@alobd.com');
  const [supportHotline, setSupportHotline] = useState('+880 1700-009900');
  const [activeTenantsCount, setActiveTenantsCount] = useState(12);
  const [managedOnuCapacity, setManagedOnuCapacity] = useState(120000);
  const [showScrollTop, setShowScrollTop] = useState(false);

  const { scrollYProgress } = useScroll();
  const scaleXProgress = useSpring(scrollYProgress, {
    stiffness: 220,
    damping: 30,
    restDelta: 0.001,
  });

  useEffect(() => {
    const onScroll = () => {
      setShowScrollTop(window.scrollY > 760);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleChangeLocale = (next: PublicLocale) => {
    setLocale(next);
  };

  // Interactive Subdomain Preview input
  const [previewBrandSlug, setPreviewBrandSlug] = useState('yourisp');
  const [abxAddOnByPlan, setAbxAddOnByPlan] = useState<Record<SaasPlan, boolean>>({
    Starter: false,
    'National ISP Pro': true,
    'NTTN Carrier Unlimited': true,
  });
  const [licenseCadence, setLicenseCadence] = useState<'Monthly' | 'Annual' | 'Lifetime'>('Monthly');
  const [serviceCatalogFilter, setServiceCatalogFilter] = useState<ServiceCatalogCategory>('All Services');
  const [activeHubTab, setActiveHubTab] = useState<PublicSectionKey>(
    () => resolveHubTabForSection(initialSectionTarget) ?? 'home'
  );
  const currentHubMeta = useMemo(
    () => HOME_HUB_TABS.find((tab) => tab.id === activeHubTab) ?? HOME_HUB_TABS[0],
    [activeHubTab]
  );

  function openHubTab(tab: PublicSectionKey, scrollTargetId?: string) {
    setActiveHubTab(tab);
    window.setTimeout(() => {
      if (scrollTargetId) {
        const target = document.getElementById(scrollTargetId);
        if (target) {
          target.scrollIntoView({ behavior: 'smooth', block: 'start' });
          return;
        }
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }, 80);
  }

  function handleNavbarSelectSection(sectionId: string) {
    const mappedTab = resolveHubTabForSection(sectionId);
    if (mappedTab) {
      openHubTab(mappedTab);
      return;
    }
    const el = document.getElementById(sectionId);
    if (el) {
      el.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  // Interactive "Request Demo Credentials (Auto-Email Reply)" Modal + Inline Form state
  const [demoModalOpen, setDemoModalOpen] = useState(false);
  const [demoFullName, setDemoFullName] = useState('');
  const [demoCompany, setDemoCompany] = useState('');
  const [demoPhone, setDemoPhone] = useState('');
  const [demoEmail, setDemoEmail] = useState('');
  const [demoService, setDemoService] = useState<DemoServiceInterest>('Full Enterprise OSS/BSS + ERP Suite');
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
    ispApi
      .getPublicShowcase()
      .then((res) => {
        if (!active) return;
        if (typeof res?.enabled === 'boolean') setEnabled(res.enabled);
        if (res.vendorCompany) setVendorCompany(res.vendorCompany);
        if (res.supportEmail) setSupportEmail(res.supportEmail);
        if (res.supportHotline) setSupportHotline(res.supportHotline);
        if (typeof res.activeIspTenantsCount === 'number') setActiveTenantsCount(res.activeIspTenantsCount);
        if (typeof res.managedOnuCapacity === 'number') setManagedOnuCapacity(res.managedOnuCapacity);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (typeof document !== 'undefined') {
      if (initialSectionTarget === 'iig-gateway') {
        document.title = `International Internet Gateway (IIG) · ${vendorCompany}`;
      } else if (initialSectionTarget === 'iig-looking-glass') {
        document.title = `IIG Looking Glass & BGP Diagnostics · ${vendorCompany}`;
      } else if (initialSectionTarget === 'iig-coverage-finder') {
        document.title = `64-District NTTN Fiber Coverage · ${vendorCompany}`;
      } else {
        document.title = `${vendorCompany} · Carrier ISP OSS/BSS & International Internet Gateway (IIG)`;
      }
    }
    if (!initialSectionTarget) return;

    const mappedTab = resolveHubTabForSection(initialSectionTarget);
    if (mappedTab) {
      setActiveHubTab(mappedTab);
    }

    const tryScroll = () => {
      const el =
        document.getElementById(initialSectionTarget) ||
        document.getElementById('platform-hub');
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return true;
      }
      return false;
    };

    const t1 = window.setTimeout(() => {
      if (!tryScroll()) {
        window.setTimeout(tryScroll, 450);
      }
    }, 220);

    return () => window.clearTimeout(t1);
  }, [initialSectionTarget, vendorCompany]);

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

  function openDemoModalWithService(service: DemoServiceInterest, prefillNote?: string) {
    setDemoService(service);
    if (prefillNote !== undefined) {
      setDemoNotes(prefillNote);
    }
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
      `ALOBD Ltd 48-Hour Demo Sandbox (${demoResult.request.ispCompanyName})`,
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
          <div className="neu-gold-raised p-4 space-y-2 border border-[#c99b2e]/35">
            <div className="flex items-start gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#ebd074] to-[#c99b2e] text-[#1a1306]">
                <CheckCircle2 className="h-4 w-4" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-[#1a1610]">
                  Demo credentials for /head and /system have been sent to {demoResult.request.email}
                </h4>
                <p className="mt-1 text-xs text-[#615644]">
                  Reference <span className="font-mono font-semibold text-[#8c6211]">{demoResult.request.requestCode}</span> · Delivery: {demoResult.emailDeliveryStatus}
                </p>
              </div>
            </div>
          </div>

          <div className="neu-gold-inset p-4 space-y-3 font-mono text-xs">
            <div className="flex items-center justify-between text-[11px] text-[#6d6250] border-b border-[#c99b2e]/20 pb-2">
              <span className="font-semibold uppercase tracking-wider text-[#8c6211]">
                48-Hour Temporary Sandbox Credentials
              </span>
              <button
                type="button"
                onClick={copyDemoCredentials}
                className="neu-gold-btn-secondary inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap"
              >
                {copiedDemo ? <Check className="h-3.5 w-3.5 text-[#0f766e]" /> : <Copy className="h-3.5 w-3.5 text-[#9c6e11]" />}
                <span>{copiedDemo ? 'Copied' : 'Copy All'}</span>
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="neu-gold-raised-sm px-3 py-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#7a6f5d]">/head Portal User ID</div>
                <div className="mt-0.5 font-bold text-[#1a1610]">{demoResult.demoCredentials.headUserId}</div>
              </div>
              <div className="neu-gold-raised-sm px-3 py-2.5">
                <div className="text-[10px] uppercase tracking-wider text-[#7a6f5d]">/system Portal User ID</div>
                <div className="mt-0.5 font-bold text-[#1a1610]">{demoResult.demoCredentials.systemUserId}</div>
              </div>
            </div>
            <div className="neu-gold-raised-sm px-3 py-2.5">
              <div className="text-[10px] uppercase tracking-wider text-[#7a6f5d]">Temporary Password</div>
              <div className="mt-0.5 font-bold text-[#9c6e11]">{demoResult.demoCredentials.tempPassword}</div>
            </div>
          </div>

          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              disabled={launchingPortal !== null}
              onClick={() => void handleLaunchSandbox('system')}
              className="neu-gold-btn inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-bold whitespace-nowrap"
            >
              <span>{launchingPortal === 'system' ? 'Launching /head...' : '1-Click Launch /head Sandbox'}</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              disabled={launchingPortal !== null}
              onClick={() => void handleLaunchSandbox('admin')}
              className="neu-gold-btn-secondary inline-flex items-center justify-center gap-2 px-4 py-3 text-xs font-bold whitespace-nowrap"
            >
              <span>{launchingPortal === 'admin' ? 'Launching /system...' : '1-Click Launch /system Sandbox'}</span>
              <ExternalLink className="h-3.5 w-3.5 text-[#9c6e11]" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => {
              setDemoResult(null);
              setDemoError(null);
            }}
            className="text-xs font-medium text-[#7a6434] hover:text-[#1a1610] underline-offset-4 hover:underline"
          >
            Request credentials for another ISP company
          </button>
        </div>
      );
    }

    return (
      <form onSubmit={handleRequestDemoAccess} className="space-y-4">
        {demoError && (
          <div className="rounded-2xl border border-[#dc2626]/30 bg-[#fef2f2] px-4 py-3 text-xs font-medium text-[#991b1b] shadow-[inset_2px_2px_5px_rgba(220,38,38,0.08)]">
            {demoError}
          </div>
        )}

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
              Full Name
            </label>
            <input
              type="text"
              required
              value={demoFullName}
              onChange={(e) => setDemoFullName(e.target.value)}
              placeholder="e.g. Tariqul Islam"
              className="neu-gold-input px-4 py-3 text-xs font-medium"
            />
          </div>
          <div>
            <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
              ISP / Company Name
            </label>
            <input
              type="text"
              required
              value={demoCompany}
              onChange={(e) => setDemoCompany(e.target.value)}
              placeholder="e.g. Padma Fiber Ltd."
              className="neu-gold-input px-4 py-3 text-xs font-medium"
            />
          </div>
        </div>

        <div className="grid gap-3.5 sm:grid-cols-2">
          <div>
            <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
              Mobile / WhatsApp Number
            </label>
            <input
              type="text"
              required
              value={demoPhone}
              onChange={(e) => setDemoPhone(e.target.value)}
              placeholder="+880 17XX-XXXXXX"
              className="neu-gold-input px-4 py-3 font-mono text-xs font-medium tabular-nums"
            />
          </div>
          <div>
            <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
              Official Email
            </label>
            <input
              type="email"
              required
              value={demoEmail}
              onChange={(e) => setDemoEmail(e.target.value)}
              placeholder="director@yourisp.net.bd"
              className="neu-gold-input px-4 py-3 text-xs font-medium"
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
            Interested Service
          </label>
          <select
            value={demoService}
            onChange={(e) => setDemoService(e.target.value as DemoServiceInterest)}
            className="neu-gold-input px-4 py-3 text-xs font-medium"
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
            <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
              OLT / MikroTik Count or Custom Subdomain Note (Optional)
            </label>
            <input
              type="text"
              value={demoNotes}
              onChange={(e) => setDemoNotes(e.target.value)}
              placeholder="e.g. 4x VSOL GPON, 3x CCR2116, want alpha.ourdomain.com"
              className="neu-gold-input px-4 py-3 text-xs font-medium"
            />
          </div>
        )}

        {(() => {
          const emailValid = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(demoEmail.trim());
          const missingDemoFields: string[] = [];
          if (demoFullName.trim().length < 2) missingDemoFields.push('Full Name');
          if (demoCompany.trim().length < 2) missingDemoFields.push('ISP Company');
          if (demoPhone.trim().length < 6) missingDemoFields.push('Mobile/WhatsApp');
          if (!emailValid) missingDemoFields.push('Valid Official Email');
          const isDemoReady = missingDemoFields.length === 0;
          return (
            <EvasiveSubmitButton
              isReady={isDemoReady}
              busy={demoSubmitting}
              missingHint={`Complete required details first: ${missingDemoFields.join(', ')}`}
              className="whitespace-nowrap"
            >
              <Mail className="h-4 w-4 shrink-0" />
              <span>
                {demoSubmitting
                  ? 'Dispatching /head & /system Credentials...'
                  : 'Send /head & /system Demo Password to Email'}
              </span>
            </EvasiveSubmitButton>
          );
        })()}
      </form>
    );
  };

  if (!enabled) {
    return (
      <div className="portal-glass-3d-canvas min-h-screen text-slate-100 flex items-center justify-center p-6">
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
    <div className="portal-glass-3d-canvas min-h-screen text-slate-100 selection:bg-amber-400/30 selection:text-amber-100">
      {/* Subtle 2px Brushed-Gold Top Reading Progress Hairline */}
      <motion.div
        aria-hidden="true"
        style={{ scaleX: scaleXProgress }}
        className="fixed top-0 inset-x-0 z-50 h-[2px] origin-left bg-gradient-to-r from-[#c99b2e] via-[#f5d061] to-[#ebd074] pointer-events-none"
      />

      {/* Floating Glassmorphism Pill Navbar (Section-by-Section Navigation) */}
      <GlassyHomeNavbar
        vendorCompany={vendorCompany}
        onOpenPortalLogin={onOpenPortalLogin}
        onOpenPublicStatus={onOpenPublicStatus}
        locale={locale}
        onChangeLocale={handleChangeLocale}
        onSelectSection={handleNavbarSelectSection}
        activeNavOverride={activeHubTab}
      />

      {activeHubTab === 'home' ? (
        <>
          {/* Short Executive Hero */}
          <section id="home" className="relative border-b border-slate-800/80">
            <div
              className="pointer-events-none absolute inset-0 opacity-30"
              style={{
                backgroundImage:
                  'radial-gradient(circle at 14% 18%, rgba(245,158,11,0.18), transparent 44%), radial-gradient(circle at 86% 20%, rgba(14,165,233,0.14), transparent 42%)',
              }}
            />
            <div className="relative mx-auto max-w-7xl px-4 pt-28 pb-10 sm:px-6 lg:pt-32 lg:pb-12">
              <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
                {/* Left Proposition Column */}
                <div className="lg:col-span-6 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <p className="text-xs font-medium text-amber-300">{t.heroEyebrow}</p>
                    <div
                      role="group"
                      aria-label="Language switcher"
                      className="inline-flex items-center rounded-lg border border-slate-700/80 bg-[#0c111e] p-0.5 text-[11px] font-bold"
                    >
                      <button
                        type="button"
                        onClick={() => handleChangeLocale('en')}
                        className={`rounded-md px-2 py-1 transition cursor-pointer ${
                          locale === 'en'
                            ? 'bg-amber-400 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        EN
                      </button>
                      <button
                        type="button"
                        onClick={() => handleChangeLocale('bn')}
                        className={`rounded-md px-2 py-1 transition cursor-pointer ${
                          locale === 'bn'
                            ? 'bg-amber-400 text-slate-950'
                            : 'text-slate-300 hover:text-white'
                        }`}
                      >
                        বাংলা
                      </button>
                    </div>
                  </div>

                  <h1
                    className="font-bold tracking-tight text-white leading-[1.08]"
                    style={{
                      fontSize: 'clamp(2.2rem, 4vw, 3.45rem)',
                      textWrap: 'balance',
                    }}
                  >
                    {t.heroHeadline}
                  </h1>

                  <p className="max-w-xl text-sm sm:text-base text-slate-300 leading-relaxed">
                    {t.heroSubtitle}{' '}
                    <span className="font-mono text-amber-200">{cleanSubdomain}.alobd.com</span>
                  </p>

                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() => openDemoModalWithService('Full Enterprise OSS/BSS + ERP Suite')}
                      className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-xs sm:text-sm font-bold text-slate-950 hover:bg-amber-300 transition whitespace-nowrap cursor-pointer"
                    >
                      <Mail className="h-4 w-4" />
                      <span>{t.heroPrimaryCta}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => openHubTab('packages')}
                      className="theme-black-surface inline-flex items-center gap-2 rounded-xl border border-[#c99b2e]/45 bg-[#14120e] px-5 py-3 text-xs sm:text-sm font-semibold text-[#faf7ee] hover:border-amber-300 transition whitespace-nowrap cursor-pointer"
                    >
                      <span>{locale === 'bn' ? 'প্যাকেজ দেখুন' : 'Explore Packages'}</span>
                      <ArrowRight className="h-4 w-4 text-[#f5d061]" />
                    </button>
                    <PWAInstallButton />
                  </div>
                </div>

                {/* Right Compact 16:9 Architectural NOC Visual */}
                <div className="lg:col-span-6">
                  <div className="theme-preserve-dark relative aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#c99b2e]/40 bg-[#0c111e] shadow-[0_24px_54px_-16px_rgba(14,12,8,0.45)]">
                    <img
                      src={heroTelecomNocImg}
                      alt="ALOBD Ltd Enterprise Telecom Network Operations Center"
                      referrerPolicy="no-referrer"
                      className="h-full w-full object-cover"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#060912] via-[#060912]/38 to-[#060912]/22" />
                    <div className="absolute inset-x-0 bottom-0 p-5 space-y-1.5">
                      <div className="flex flex-wrap items-center justify-between gap-2 font-mono text-[11px] text-amber-300">
                        <span>https://{cleanSubdomain}.alobd.com</span>
                        <span className="text-slate-300">
                          {locale === 'bn' ? '১২ ISP রোল · ৪ ভেন্ডর রোল' : '12 ISP Roles · 4 Vendor Roles'}
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-slate-200 max-w-lg leading-relaxed">
                        {locale === 'bn'
                          ? 'একই প্ল্যাটফর্মে হোয়াইট-লেবেল ISP OSS/BSS, FTTx GIS, IPTSP ভয়েস ট্রাঙ্ক, IIG গেটওয়ে, লাইভ টিভি এবং অটোমেটেড বিলিং।'
                          : 'White-label ISP OSS/BSS, FTTx GIS, IPTSP voice trunks, IIG gateway, Live TV, and automated billing under one platform.'}
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Clean 4-Column Quantitative Proof Row */}
              <div className="mt-10 grid grid-cols-2 gap-4 lg:grid-cols-4 border-t border-slate-800/80 pt-7">
                <div className="space-y-0.5">
                  <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-white">
                    <AnimatedMetricCounter value={activeTenantsCount} suffix="+" />
                  </div>
                  <div className="text-xs text-slate-400">
                    {locale === 'bn' ? 'সক্রিয় হোয়াইট-লেবেল ISP টেন্যান্ট' : 'Active White-Label ISP Tenants'}
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-amber-300">
                    <AnimatedMetricCounter value={managedOnuCapacity} />
                  </div>
                  <div className="text-xs text-slate-400">
                    {locale === 'bn' ? 'GPON / EPON / XGS-PON ক্যাপাসিটি' : 'GPON / EPON / XGS-PON Capacity'}
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-white">
                    {locale === 'bn' ? '১২ + ৪ রোল' : '12 + 4 Roles'}
                  </div>
                  <div className="text-xs text-slate-400">
                    {locale === 'bn' ? 'ISP ও ভেন্ডর পোর্টাল আর্কিটেকচার' : 'ISP & Vendor Portal Architecture'}
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-white">
                    {locale === 'bn' ? '< ৭২ ঘণ্টা' : '< 72 hrs'}
                  </div>
                  <div className="text-xs text-slate-400">
                    {locale === 'bn' ? 'হোয়াইট-লেবেল ও MikroTik গো-লাইভ' : 'White-Label & MikroTik Go-Live'}
                  </div>
                </div>
              </div>
            </div>
          </section>

          {/* Short Service List, Company Details & Company Features */}
          <PublicHomeExecutiveSections
            vendorCompany={vendorCompany}
            supportEmail={supportEmail}
            supportHotline={supportHotline}
            locale={locale}
            onSelectSection={(section) => openHubTab(section)}
            onOpenPortalLogin={onOpenPortalLogin}
            onOpenPublicStatus={onOpenPublicStatus}
            onOpenCorporateClient={onOpenCorporateClient}
            onOpenStaffErp={onOpenStaffErp}
            onOpenIigPortal={onOpenIigPortal}
            onRequestDemo={(serviceLabel) => openDemoModalWithService(serviceLabel as DemoServiceInterest)}
          />
        </>
      ) : (
        <section id="platform-hub" className="scroll-mt-24 border-b border-slate-800/80 min-h-[68vh]">
          <div className="border-b border-slate-800/80 bg-[#070b15]">
            <div className="mx-auto max-w-7xl px-4 pt-24 pb-6 sm:px-6">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
                <div className="max-w-2xl space-y-2">
                  <button
                    type="button"
                    onClick={() => openHubTab('home')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-amber-300 hover:text-amber-200 transition-colors cursor-pointer"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    <span>{locale === 'bn' ? 'হোম পেজে ফিরুন' : 'Back to Home'}</span>
                  </button>
                  <p className="text-xs font-medium text-slate-400">
                    {locale === 'bn' ? currentHubMeta.bnEyebrow : currentHubMeta.eyebrow}
                  </p>
                  <h1
                    className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
                    style={{ textWrap: 'balance' }}
                  >
                    {locale === 'bn' ? currentHubMeta.bnLabel : currentHubMeta.label}
                  </h1>
                  <p className="text-sm text-slate-400">
                    {locale === 'bn' ? currentHubMeta.bnSubtitle : currentHubMeta.subtitle}
                  </p>
                </div>

                <div className="overflow-x-auto pb-1 -mx-1 px-1">
                  <div
                    role="tablist"
                    aria-label="Dedicated platform sections"
                    className="glass-neu-dock inline-flex min-w-max items-center gap-1 rounded-2xl p-1.5"
                  >
                    {HOME_HUB_TABS.map((tab) => {
                      const Icon = tab.icon;
                      const isActive = activeHubTab === tab.id;
                      return (
                        <button
                          key={tab.id}
                          type="button"
                          role="tab"
                          aria-selected={isActive}
                          onClick={() => openHubTab(tab.id)}
                          className={`relative inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300/70 ${
                            isActive
                              ? 'text-slate-950 font-bold'
                              : 'text-slate-300 hover:text-white'
                          }`}
                        >
                          {isActive && (
                            <motion.span
                              layoutId="homePlatformHubTab"
                              transition={{ type: 'spring', stiffness: 400, damping: 32 }}
                              className="absolute inset-0 rounded-xl bg-gradient-to-b from-amber-300 to-amber-500 shadow-[0_6px_16px_rgba(245,158,11,0.34),inset_0_1px_0_rgba(255,255,255,0.55)]"
                            />
                          )}
                          <Icon className="relative z-10 h-3.5 w-3.5 shrink-0" />
                          <span className="relative z-10">{locale === 'bn' ? tab.bnLabel : tab.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={activeHubTab}
              role="tabpanel"
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.22, ease: [0.16, 1, 0.3, 1] }}
            >
              {activeHubTab === 'fttx' && (
                <PublicFttxSection
                  locale={locale}
                  onRequestDemo={(serviceLabel) => openDemoModalWithService(serviceLabel as DemoServiceInterest)}
                  onOpenPortalLogin={onOpenPortalLogin}
                />
              )}

              {activeHubTab === 'iptsp' && (
                <PublicIptspSection
                  locale={locale}
                  onRequestDemo={(serviceLabel) => openDemoModalWithService(serviceLabel as DemoServiceInterest)}
                  onOpenPortalLogin={onOpenPortalLogin}
                />
              )}

              {activeHubTab === 'isp' && (
                <div>
                  {/* Flagship Interactive 3D Orbital Service Motion Showcase */}
                  <OrbitalServiceShowcase
                    vendorCompany={vendorCompany}
                    locale={locale}
                    onSelectService={(service, prefillNote) => openDemoModalWithService(service, prefillNote)}
                    onJumpToPricing={() => openHubTab('packages', 'modular-services')}
                  />

                  {/* Interactive Multi-Department Workspace Explorer & ROI Calculator */}
                  <HomeWorkspaceAndRoiShowcase
                    cleanSubdomain={cleanSubdomain}
                    locale={locale}
                    onRequestDemo={(service, prefillNote) => openDemoModalWithService(service, prefillNote)}
                    onOpenCorporateClient={onOpenCorporateClient}
                    onOpenStaffErp={onOpenStaffErp}
                    onOpenMasterOwner={onOpenMasterOwner}
                  />
                </div>
              )}

              {activeHubTab === 'coverage' && (
                <div id="coverage">
                  {/* Interactive Zone / Thana Coverage Checker & Speed-vs-Budget Package Explorer */}
                  <CoverageAndSpeedFinder locale={locale} onRequestAction={openDemoModalWithService} />
                </div>
              )}

              {activeHubTab === 'isp' && (
                <div>
                {/* Section 2: Why Choose Us Over Legacy ISP Software */}
                <section id="comparison" className="scroll-mt-24 border-b border-slate-800/80 bg-[#080d19]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 space-y-8">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-amber-300">
              {locale === 'bn' ? 'আর্কিটেকচার তুলনা' : 'Architecture Comparison'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {locale === 'bn'
                ? 'সাধারণ ISP সফটওয়্যারের চেয়ে কেন আমরা এগিয়ে'
                : 'Why Choose Us Over Legacy ISP Software'}
            </h2>
            <p className="text-sm text-slate-400">
              {locale === 'bn'
                ? 'আধুনিক বাংলাদেশি FTTx অপারেটরদের জন্য নির্মিত—পুরোনো PHP বিলিং প্যানেল ও ম্যানুয়াল স্ক্রিপ্টের বিকল্প।'
                : 'Built for modern Bangladeshi FTTx operators replacing fragile PHP billing panels and manual router scripts.'}
            </p>
          </div>

          <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0c111e]">
            <table className="w-full min-w-[740px] border-collapse text-left text-xs sm:text-sm">
              <thead>
                <tr className="theme-black-surface border-b border-[#c99b2e]/40 bg-[#14120e] text-xs text-slate-300">
                  <th className="px-5 py-4 font-semibold text-[#faf7ee]">
                    {locale === 'bn' ? 'অপারেশনাল স্তর' : 'Operational Layer'}
                  </th>
                  <th className="px-5 py-4 font-semibold text-[#d6cdb8]">
                    {locale === 'bn' ? 'সাধারণ ISP বিলিং টুল' : 'Legacy ISP Billing Tools'}
                  </th>
                  <th className="px-5 py-4 font-semibold text-[#f5d061]">{vendorCompany}</th>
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

          {/* Claim-to-Proof Adjacency: 3 Deployment Outcome Benchmarks */}
          <div className="grid gap-4 md:grid-cols-3 pt-2">
            <div className="rounded-xl border border-slate-800 bg-[#0c111e] p-5 space-y-1.5">
              <div className="font-mono text-xl font-bold tabular-nums text-amber-300">
                1-Hour Cutover
              </div>
              <div className="text-xs font-semibold text-white">
                Zero-Downtime CSV &amp; MikroTik Migration
              </div>
              <p className="text-xs leading-relaxed text-slate-400">
                Import PPPoE subscribers via bulk CSV and run parallel router validation before switching DNS or Walled Garden redirects.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0c111e] p-5 space-y-1.5">
              <div className="font-mono text-xl font-bold tabular-nums text-emerald-400">
                99.4% Same-Minute
              </div>
              <div className="text-xs font-semibold text-white">
                Automated bKash / Nagad CoA Reconnect
              </div>
              <p className="text-xs leading-relaxed text-slate-400">
                Eliminate late-night support calls when suspended subscribers pay overdue bills—RADIUS/MikroTik unblocks automatically via signed webhook.
              </p>
            </div>
            <div className="rounded-xl border border-slate-800 bg-[#0c111e] p-5 space-y-1.5">
              <div className="font-mono text-xl font-bold tabular-nums text-cyan-300">
                100% Audit Trail
              </div>
              <div className="text-xs font-semibold text-white">
                Mushak 6.3 VAT, IPDR &amp; CBAS Serial Lock
              </div>
              <p className="text-xs leading-relaxed text-slate-400">
                Every corporate VAT challan, CGNAT IPDR session, and internal conveyance requisition stays locked in immutable server audit logs.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Section 2B: Complete Platform Service Directory (All 12 Included Modules) */}
      <section id="service-directory" className="scroll-mt-24 border-b border-slate-800/80 bg-[#060a14]">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 space-y-8">
          <div className="flex flex-col gap-5 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-medium text-amber-300">
                Complete Platform Service Notes · 12 Production Modules
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
                Every Service Included Under One ISP Operating System
              </h2>
              <p className="text-sm text-slate-400">
                From FreeRADIUS &amp; Live Demo Hardware Testing to MAC/Corporate DIA Sales &amp; Engineering, FTTx GIS, ABX Biometric ERP, CCTV, BDIX Movie Server, TR-069, and CPE Warranty RMA.
              </p>
            </div>

            {/* Category Filter Tabs */}
            <div
              className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-[#0b101d] p-1"
              role="tablist"
              aria-label="Filter platform services by department"
            >
              {(
                [
                  'All Services',
                  'Core & FTTx',
                  'Sales & Resellers',
                  'Billing & ERP',
                  'Media, CCTV & Ops',
                ] as ServiceCatalogCategory[]
              ).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  role="tab"
                  aria-selected={serviceCatalogFilter === cat}
                  onClick={() => setServiceCatalogFilter(cat)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    serviceCatalogFilter === cat
                      ? 'theme-black-surface bg-[#14120e] text-[#f5d061] border border-[#c99b2e]/45'
                      : 'text-slate-400 hover:text-slate-100'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {COMPLETE_SERVICE_CATALOG.filter(
              (svc) => serviceCatalogFilter === 'All Services' || svc.category === serviceCatalogFilter
            ).map((svc) => {
              const Icon = svc.icon;
              return (
                <article
                  key={svc.num}
                  className="group relative flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800/90 bg-[#0c111e] p-5 transition duration-200 hover:-translate-y-0.5 hover:border-amber-400/50"
                >
                  <div className="space-y-3">
                    <div className="flex items-center justify-between gap-2 text-xs text-slate-400">
                      <span className="font-mono font-semibold tabular-nums text-amber-300">
                        {svc.num}. {svc.category}
                      </span>
                      <Icon className={`h-4 w-4 shrink-0 ${svc.accentClass}`} />
                    </div>

                    <h3 className="text-base font-bold leading-snug text-white">
                      {svc.title}
                    </h3>

                    <p className="text-xs leading-relaxed text-slate-300">
                      {svc.summary}
                    </p>
                  </div>

                  <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-800/80 pt-3.5">
                    <span className="font-mono text-[11px] text-slate-400 truncate">
                      {svc.highlights}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        openDemoModalWithService(
                          svc.demoService,
                          `Service Note Inquiry [${svc.num}]: ${svc.title} (${svc.highlights})`
                        )
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-amber-300 hover:text-amber-200 transition whitespace-nowrap shrink-0 cursor-pointer"
                    >
                      <span>Test Live</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-0.5" />
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        </div>
      </section>

              </div>
            )}

            {activeHubTab === 'packages' && (
              <div>
                {/* Section 3: Core ISP Plans (+ ABX Toggle), Super Bundles & Modular Services */}
                <section id="modular-services" className="scroll-mt-24 mx-auto max-w-7xl px-4 py-12 sm:px-6 space-y-10">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="max-w-3xl space-y-2">
            <p className="text-xs font-medium text-amber-300">
              {locale === 'bn' ? 'স্বচ্ছ ক্যারিয়ার প্রাইসিং ও সুপার বান্ডেল' : 'Transparent Carrier Pricing & Super Bundles'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {locale === 'bn'
                ? 'ABX বায়োমেট্রিক ও CBAS ERP অ্যাড-অনসহ ৩টি কোর ISP প্ল্যান'
                : '3 Core ISP Plans with Optional ABX Biometric & CBAS ERP Add-On'}
            </h2>
            <p className="text-sm text-slate-400">
              {locale === 'bn' ? (
                <>যেকোনো প্ল্যানে <strong className="text-slate-200">+ ABX ERP ও বায়োমেট্রিক অ্যাটেন্ডেন্স</strong> যোগ করুন অথবা <strong className="text-slate-200">মাসিক</strong>, <strong className="text-slate-200">বার্ষিক</strong> ও <strong className="text-amber-300">ওয়ান-টাইম লাইফটাইম লাইসেন্স</strong> বেছে নিন।</>
              ) : (
                <>Toggle <strong className="text-slate-200">+ Add ABX ERP &amp; Biometric Attendance</strong> on any plan or switch between <strong className="text-slate-200">Monthly</strong>, <strong className="text-slate-200">Annual</strong>, and <strong className="text-amber-300">One-Time Lifetime License</strong> buyout.</>
              )}
            </p>
          </div>

          {/* Monthly | Annual | One-Time Lifetime License Toggle */}
          <div
            className="inline-flex items-center gap-1 rounded-xl border border-slate-800 bg-[#080d18] p-1"
            role="group"
            aria-label="License billing cadence"
          >
            {(
              [
                { key: 'Monthly', label: locale === 'bn' ? 'মাসিক' : 'Monthly' },
                { key: 'Annual', label: locale === 'bn' ? 'বার্ষিক (১৭% ছাড়)' : 'Annual (Save 17%)' },
                { key: 'Lifetime', label: locale === 'bn' ? 'ওয়ান-টাইম লাইফটাইম' : 'One-Time Lifetime License' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setLicenseCadence(opt.key)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  licenseCadence === opt.key
                    ? opt.key === 'Lifetime'
                      ? 'bg-amber-400 text-slate-950'
                      : 'theme-black-surface bg-[#14120e] text-[#f5d061]'
                    : 'text-slate-400 hover:text-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {/* 3 Core ISP Plans with Interactive + Add ABX ERP & Biometric Attendance Toggle */}
        <div className="grid gap-6 lg:grid-cols-3">
          {ENTERPRISE_TIERS.map((tier) => {
            const abxEnabled = abxAddOnByPlan[tier.plan];
            const totalMonthly = tier.monthlyBdt + (abxEnabled ? tier.abxAddonBdt : 0);
            const annualBilledTotal = Math.round(totalMonthly * 10);
            const lifetimeOneTime = Math.round(totalMonthly * 24);
            const displayPrice =
              licenseCadence === 'Lifetime'
                ? lifetimeOneTime
                : licenseCadence === 'Annual'
                  ? annualBilledTotal
                  : totalMonthly;
            const displayUnit =
              licenseCadence === 'Lifetime'
                ? 'one-time lifetime'
                : licenseCadence === 'Annual'
                  ? '/ year (2 months free)'
                  : '/ month';
            return (
              <div
                key={tier.plan}
                className={`flex flex-col justify-between rounded-2xl border p-6 transition ${
                  tier.featured
                    ? 'border-amber-400/60 bg-[#0d1424]'
                    : 'border-slate-800 bg-[#0c111e] hover:border-slate-700'
                }`}
              >
                <div className="space-y-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-xs font-medium text-amber-300">
                        {tier.onuCap} · {tier.popCap}
                      </div>
                      <h3 className="mt-1 text-xl font-bold text-white">{tier.plan}</h3>
                    </div>
                    {tier.featured && (
                      <span className="font-mono text-[11px] font-semibold text-amber-300">Most Deployed</span>
                    )}
                  </div>

                  <p className="text-xs leading-relaxed text-slate-400">{tier.tagline}</p>

                  <div className="border-y border-slate-800/80 py-4">
                    <div className="flex items-baseline gap-1.5">
                      <span className="font-mono text-3xl font-bold tabular-nums text-white">
                        {formatBdt(displayPrice)}
                      </span>
                      <span className="text-xs text-slate-400">{displayUnit}</span>
                    </div>
                    <div className="mt-1 font-mono text-[11px] text-slate-400">
                      {licenseCadence === 'Lifetime' ? (
                        <span className="text-amber-300">
                          Perpetual self-hosted / dedicated server license · Zero monthly SaaS renewal
                        </span>
                      ) : (
                        <>
                          Base OSS/BSS {formatBdt(tier.monthlyBdt)}
                          {abxEnabled ? (
                            <span className="text-emerald-400"> + ABX ERP {formatBdt(tier.abxAddonBdt)}</span>
                          ) : (
                            <span> · Optional ABX ERP +{formatBdt(tier.abxAddonBdt)}/mo</span>
                          )}
                        </>
                      )}
                    </div>

                    {/* Interactive + Add ABX ERP & Biometric Attendance Option Toggle */}
                    <button
                      type="button"
                      onClick={() =>
                        setAbxAddOnByPlan((prev) => ({ ...prev, [tier.plan]: !prev[tier.plan] }))
                      }
                      aria-pressed={abxEnabled}
                      className={`mt-3.5 flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-left transition ${
                        abxEnabled
                          ? 'border-emerald-500/50 bg-emerald-950/35 text-emerald-100'
                          : 'border-slate-700 bg-[#070b14] text-slate-300 hover:border-amber-400/50'
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="text-xs font-semibold">
                          + Add ABX ERP &amp; Biometric Attendance Option
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">
                          ZKTeco/Hikvision ADMS, GPS Map &amp; CBAS Approvals (+{formatBdt(tier.abxAddonBdt)}/mo)
                        </div>
                      </div>
                      <div
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition-colors ${
                          abxEnabled ? 'bg-emerald-500' : 'bg-slate-700'
                        }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition-transform ${
                            abxEnabled ? 'translate-x-[18px]' : 'translate-x-1'
                          }`}
                        />
                      </div>
                    </button>
                  </div>

                  <ul className="space-y-2.5 text-xs text-slate-300">
                    {tier.coreFeatures.map((feat) => (
                      <li key={feat} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-400" />
                        <span>{feat}</span>
                      </li>
                    ))}
                    {abxEnabled && (
                      <>
                        <li className="flex items-start gap-2 text-emerald-200">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span>Biometric Fingerprint Push (ZKTeco / Hikvision ADMS) + GPS WebAttendance</span>
                        </li>
                        <li className="flex items-start gap-2 text-emerald-200">
                          <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                          <span>Live Employee GPS Map, HR Payroll &amp; CBAS Serial Approval Lock</span>
                        </li>
                      </>
                    )}
                  </ul>
                </div>

                <button
                  type="button"
                  onClick={() =>
                    openDemoModalWithService(
                      abxEnabled ? 'Full Enterprise OSS/BSS + ERP Suite' : 'Full Enterprise OSS/BSS Suite',
                      `Selected Plan: ${tier.plan} — ${licenseCadence} (${formatBdt(displayPrice)} ${displayUnit})${
                        abxEnabled ? ' + ABX ERP & Biometric Attendance Option' : ' (Core OSS/BSS only)'
                      }`
                    )
                  }
                  className={`mt-6 inline-flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2.5 text-xs font-bold transition whitespace-nowrap ${
                    tier.featured
                      ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                      : 'theme-black-surface border border-[#c99b2e]/45 bg-[#14120e] text-[#faf7ee] hover:border-amber-400'
                  }`}
                >
                  <span>Request /head &amp; /system Demo</span>
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
              </div>
            );
          })}
        </div>

        {/* 2 Super Bundle Offers */}
        <div className="grid gap-6 lg:grid-cols-2">
          {/* Super Bundle 1: Complete ISP + FTTx GIS + ABX Bundle */}
          <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-amber-400/45 bg-gradient-to-br from-[#10182a] via-[#0c111e] to-[#080d18]">
            <div className="theme-preserve-dark relative h-44 overflow-hidden border-b border-slate-800 bg-[#070b14]">
              <img
                src={mikrotikCoreRackImg}
                alt="Carrier-grade core router and single-mode optical patch rack"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0c111e] via-[#0c111e]/45 to-transparent" />
              <div className="absolute bottom-4 left-6 right-6 flex items-end justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-amber-300">
                    Super Bundle 01 · Save ৳14,000/mo
                  </div>
                  <h3 className="mt-0.5 text-lg sm:text-xl font-bold text-white">
                    Complete ISP + FTTx GIS + ABX Super Bundle
                  </h3>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <div className="text-[11px] text-slate-400 line-through">৳58,500/mo</div>
                  <div className="text-xl font-bold text-amber-300">৳44,500/mo</div>
                </div>
              </div>
            </div>
            <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <p className="text-xs sm:text-sm leading-relaxed text-slate-300">
                  Everything a growing or national ISP needs on one white-label subdomain (<span className="font-mono text-amber-200">{cleanSubdomain}.alobd.com</span>): full 12-role Carrier OSS/BSS (incl. MAC &amp; Corporate Sales/Engr), Live RADIUS Sandbox Tester, Keyless Esri/OSM FTTx GIS, CCTV &amp; BDIX Movie Server, CPE Warranty RMA, 1-Hour Express Migration, and complete ABX Biometric &amp; CBAS Accounting ERP.
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-300">
                  <div className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span>All 12 ISP Roles (incl. MAC &amp; Corp) + /staff-erp</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span>Keyless Esri/OSM GIS + OTDR + CCTV/FTP</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span>ZKTeco/Hikvision ADMS + GPS + CPE RMA</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Check className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span>Zero-Downtime Migration + Live RADIUS Test</span>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() =>
                  openDemoModalWithService(
                    'Full Enterprise OSS/BSS + ERP Suite',
                    'Super Bundle 01: Complete ISP + FTTx GIS + ABX Super Bundle (৳44,500/mo)'
                  )
                }
                className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-xs font-bold text-slate-950 hover:bg-amber-300 transition whitespace-nowrap"
              >
                <span>Claim Complete ISP + GIS + ABX Bundle Demo</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Super Bundle 2: Standalone ABX Office & Biometric ERP Bundle */}
          <div className="flex flex-col justify-between overflow-hidden rounded-2xl border border-cyan-500/40 bg-gradient-to-br from-[#0b1628] via-[#0c111e] to-[#080d18]">
            <div className="theme-preserve-dark relative h-44 overflow-hidden border-b border-slate-800 bg-[#070b14]">
              <img
                src={abxBiometricOfficeImg}
                alt="Enterprise telecom office biometric fingerprint attendance terminal"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0b1628] via-[#0b1628]/45 to-transparent" />
              <div className="absolute bottom-4 left-6 right-6 flex items-end justify-between gap-4">
                <div>
                  <div className="text-xs font-semibold uppercase tracking-wider text-cyan-300">
                    Super Bundle 02 · Deploy Standalone Anywhere
                  </div>
                  <h3 className="mt-0.5 text-lg sm:text-xl font-bold text-white">
                    Standalone ABX Office &amp; Biometric ERP Bundle
                  </h3>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <div className="text-[11px] text-slate-400 line-through">৳21,500/mo</div>
                  <div className="text-xl font-bold text-cyan-300">৳14,500/mo</div>
                </div>
              </div>
            </div>

            <div className="p-6 flex-1 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                <p className="text-xs sm:text-sm leading-relaxed text-slate-300">
                  Keep your current billing system and immediately deploy enterprise internal operations: Employee Directory, ZKTeco/Hikvision ADMS Biometric Fingerprint Push, Mobile WebAuthn/GPS WebAttendance, Live Employee GPS Tracking Map, Physical/Logical Installation Workflow, HR Payroll, and CBAS Accounting with strict <span className="font-mono text-cyan-200">System → Admin → Account → Head</span> serial approval lock.
                </p>

                <ul className="space-y-2 border-t border-slate-800/80 pt-3 text-xs text-slate-300">
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
                    <span>Biometric Terminal Push (ZKTeco / Hikvision ADMS) + Mobile GPS Check-In</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
                    <span>CBAS Bill Entry, Conveyance &amp; Cash Requisitions with Serial Approval Engine</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
                    <span>Dedicated Executive Dashboards for System, Admin, Account &amp; Head Bulk Sign-Off</span>
                  </li>
                  <li className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
                    <span>Unlimited Staff Roles &amp; Automatic Employee-Wise Advance Ledger</span>
                  </li>
                </ul>
              </div>

              <div className="flex flex-col sm:flex-row gap-3">
                {onOpenStaffErp && (
                  <button
                    type="button"
                    onClick={onOpenStaffErp}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-cyan-500 px-4 py-3 text-xs font-bold text-slate-950 hover:bg-cyan-400 transition whitespace-nowrap"
                  >
                    <Briefcase className="h-4 w-4" />
                    <span>Open Live /staff-erp</span>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() =>
                    openDemoModalWithService(
                      'ISP Internal HR, Installation & CBAS Accounting ERP',
                      'Super Bundle 02: Standalone ABX Office & Biometric ERP Bundle (৳14,500/mo)'
                    )
                  }
                  className="theme-black-surface inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[#c99b2e]/45 bg-[#14120e] px-4 py-3 text-xs font-semibold text-[#faf7ee] hover:border-amber-400 transition whitespace-nowrap"
                >
                  <span>Order Standalone ABX Bundle</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#f5d061]" />
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Single-Module Standalone Order Cards */}
        <div className="pt-2 space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-lg font-bold text-white">Single-Module Standalone Order Cards</h3>
            <span className="text-xs text-slate-400">
              Order any individual module standalone and upgrade to the full suite anytime.
            </span>
          </div>

          <div className="grid gap-6 lg:grid-cols-12">

          {/* 01. MAC & Corporate Enterprise Division + Live RADIUS Sandbox (7-col Card — fills grid cleanly beside 02.) */}
          <div className="lg:col-span-7 flex flex-col justify-between overflow-hidden rounded-2xl border border-emerald-500/35 bg-gradient-to-br from-[#0b1724] via-[#0c111e] to-[#080d18]">
            <div className="theme-preserve-dark relative h-52 overflow-hidden border-b border-slate-800 bg-[#070b14]">
              <img
                src={corporateB2bCommandImg}
                alt="Enterprise MAC and Corporate DIA network operations command desk"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#0b1724] via-[#0b1724]/45 to-transparent" />
              <div className="absolute bottom-4 left-6 right-6 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <div className="text-xs font-medium text-emerald-300">
                    01. Enterprise B2B Division &amp; Live Hardware Sandbox
                  </div>
                  <h3 className="text-xl font-bold text-white">
                    MAC &amp; Corporate DIA Sales, Feasibility &amp; BGP Commissioning Hub
                  </h3>
                </div>
                <span className="font-mono text-[11px] font-semibold text-amber-300">
                  4 Dedicated B2B Roles
                </span>
              </div>
            </div>

            <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between space-y-5">
            <div className="space-y-3">
              <p className="text-sm text-slate-300 leading-relaxed">
                Built for scaling ISPs that run dedicated MAC Wholesale and Corporate DIA teams. Separate{' '}
                <span className="font-mono text-emerald-200">MAC Marketing</span>,{' '}
                <span className="font-mono text-emerald-200">MAC Engineer</span>,{' '}
                <span className="font-mono text-cyan-200">Corporate Marketing</span>, and{' '}
                <span className="font-mono text-cyan-200">Corporate Engineer</span> workspaces coordinate every B2B link from lead to live billing—backed by our SSRF-safe Live RADIUS/MikroTik/OLT Sandbox Tester.
              </p>

              <div className="grid gap-3 sm:grid-cols-2 pt-2">
                <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3.5 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <Building2 className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                    <span>Feasibility Survey → PO → UAT</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-400">
                    Nearest POP distance, NTTN last-mile/fiber CAPEX, work order tracking, UAT sign-off &amp; auto-start MRC billing.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3.5 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <Cpu className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                    <span>VLAN, /29 Public IP &amp; Dual-Path BGP</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-400">
                    Assign DIA/IIG/BDIX/CDN mix, primary &amp; backup paths, public IPv4 blocks, and track KAM MRC/OTC commissions.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3.5 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <Radio className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                    <span>Live RADIUS &amp; Router Sandbox</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-400">
                    Test your real FreeRADIUS (UDP 1812), MikroTik API, OLT SNMP, or MySQL safely inside the 48-hour demo.
                  </p>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3.5 space-y-1">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <Camera className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                    <span>CCTV, BDIX Movie Server &amp; CPE RMA</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-slate-400">
                    Includes live office CCTV archive, Jellyfin/Plex/FTP media portal, TR-069 remote Wi-Fi &amp; ONU warranty tracking.
                  </p>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                openDemoModalWithService(
                  'Full Enterprise OSS/BSS + ERP Suite',
                  'Standalone / Add-On Inquiry: MAC & Corporate Enterprise Division (4 Roles) + Live RADIUS Sandbox'
                )
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition whitespace-nowrap"
            >
              <span>Test MAC &amp; Corporate Hub + Live RADIUS Sandbox</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
            </div>
          </div>

          {/* 02. Custom FTTx Fiber GIS Mapping Service (5-col Card) */}
          <div className="lg:col-span-5 flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800 bg-[#0c111e]">
            <div className="theme-preserve-dark relative h-52 overflow-hidden border-b border-slate-800 bg-[#070b14]">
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
                className="theme-black-surface inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#c99b2e]/45 bg-[#14120e] px-4 py-2.5 text-xs font-semibold text-[#faf7ee] hover:border-amber-400 transition whitespace-nowrap"
              >
                <span>Order Custom FTTx GIS Mapping Service</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#f5d061]" />
              </button>
            </div>
          </div>

          {/* 03. Standalone MAC/POP Reseller Portal (Full-Width Horizontal Card with Hardware POP Visual) */}
          <div className="lg:col-span-12 overflow-hidden rounded-2xl border border-slate-800 bg-[#0c111e] grid lg:grid-cols-12 lg:items-stretch">
            <div className="theme-preserve-dark relative min-h-[200px] lg:col-span-4 border-b lg:border-b-0 lg:border-r border-slate-800 bg-[#070b14] overflow-hidden">
              <img
                src={resellerPopDistributionImg}
                alt="Regional POP optical splitter cabinet and MikroTik CCR reseller distribution"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#070b14]/90 via-[#070b14]/25 to-transparent" />
              <div className="absolute bottom-3.5 left-4 right-4 font-mono text-[11px] font-semibold text-emerald-300">
                Zone-Locked POP · MikroTik &amp; OLT PON
              </div>
            </div>

            <div className="lg:col-span-8 p-6 sm:p-8 flex flex-col justify-between gap-6 lg:flex-row lg:items-center">
              <div className="flex-1 space-y-3">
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

              <div className="shrink-0 flex flex-col gap-3 sm:min-w-[260px]">
                <a
                  href="#micro-isp-store"
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-5 py-3 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition whitespace-nowrap"
                >
                  <Store className="h-4 w-4" />
                  <span>Buy Single Reseller Account (From ৳1,500)</span>
                </a>
                <button
                  type="button"
                  onClick={() => openDemoModalWithService('Standalone MAC/POP Reseller Portal')}
                  className="theme-black-surface inline-flex items-center justify-center gap-2 rounded-xl border border-[#c99b2e]/45 bg-[#14120e] px-5 py-3 text-xs font-semibold text-[#faf7ee] hover:border-amber-400 transition whitespace-nowrap"
                >
                  <span>Request Multi-Reseller Enterprise Demo</span>
                  <ArrowRight className="h-3.5 w-3.5 text-[#f5d061]" />
                </button>
              </div>
            </div>
          </div>

          {/* 04. ISP Internal HR, Installation & CBAS Accounting ERP (Full-Width Horizontal Card) */}
          <div className="lg:col-span-12 rounded-2xl border border-amber-400/35 bg-gradient-to-br from-[#0e1526] via-[#0c111e] to-[#0a0f1c] p-6 sm:p-8 grid gap-6 lg:grid-cols-12 lg:items-center">
            <div className="lg:col-span-7 space-y-3">
              <div className="text-xs font-medium text-amber-300">04. Internal Operations &amp; CBAS Accounting ERP</div>
              <h3 className="text-xl font-bold text-white">ISP Internal HR, Installation &amp; CBAS Accounting ERP</h3>
              <p className="text-sm text-slate-300 leading-relaxed">
                Equip field engineers, system admins, accounts officers, and Head of Operations with Physical &amp; Logical Installation checklists, GPS-stamped WebAttendance, daily work logs, CBAS Bill/Conveyance/Cash Requisitions, Employee-Wise Ledgers, and a strict serial-by-serial approval engine (<span className="font-mono text-amber-200">System → Admin → Account → Head</span>).
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-400">
                <span>Physical &amp; Logical Installation Sign-Off</span>
                <span>·</span>
                <span>GPS WebAttendance &amp; Daily Work Logs</span>
                <span>·</span>
                <span>Account Amount Audit &amp; Head 1-Click Bulk Approve</span>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col sm:flex-row lg:flex-col gap-3">
              {onOpenStaffErp && (
                <button
                  type="button"
                  onClick={onOpenStaffErp}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-xs font-bold text-slate-950 hover:bg-amber-300 transition whitespace-nowrap"
                >
                  <Briefcase className="h-4 w-4" />
                  <span>Open Live /staff-erp Portal</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => openDemoModalWithService('ISP Internal HR, Installation & CBAS Accounting ERP')}
                className="theme-black-surface inline-flex items-center justify-center gap-2 rounded-xl border border-[#c99b2e]/45 bg-[#14120e] px-5 py-3 text-xs font-semibold text-[#faf7ee] hover:border-amber-400 transition whitespace-nowrap"
              >
                <span>Order Standalone Staff HR &amp; CBAS ERP Module</span>
                <ArrowRight className="h-3.5 w-3.5 text-[#f5d061]" />
              </button>
            </div>
          </div>
          </div>
        </div>
      </section>

      {/* Section 4: Micro-ISP Starter Store — Buy Single Reseller Account Online */}
      <section id="micro-isp-store" className="scroll-mt-24 border-y border-slate-800/80 bg-[#080d19]">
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
              className="theme-black-surface inline-flex items-center gap-1.5 self-start rounded-xl border border-[#c99b2e]/45 bg-[#14120e] px-4 py-2.5 text-xs font-semibold text-[#faf7ee] hover:border-amber-400 transition whitespace-nowrap"
            >
              <span>Existing Reseller? Sign In</span>
              <ArrowRight className="h-3.5 w-3.5 text-[#f5d061]" />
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
                        : 'theme-black-surface border border-[#c99b2e]/45 bg-[#14120e] text-[#faf7ee] hover:border-amber-400'
                    }`}
                  >
                    {selected ? `Ordering ${card.tier}` : `Select ${card.tier}`}
                  </button>
                </div>
              );
            })}
          </div>

          <div id="micro-isp-checkout">
            <SoftGoldSplitCard
              asideColSpan="lg:col-span-4"
              crestIcon={<Store className="h-5 w-5" />}
              eyebrow="Micro-ISP Sign-Up & Activation"
              title={`Activate ${selectedMicroCard.tier}`}
              subtitle={`Pay via bKash / Nagad / Rocket Merchant (${supportHotline}) and submit your TrxID to provision your isolated /reseller workspace.`}
              formHeaderEyebrow="Reseller Account Registration"
              formHeaderTitle={`Single Reseller Checkout (${selectedMicroCard.tier})`}
              formHeaderRight={
                <div className="neu-gold-raised-sm px-3.5 py-2 text-right font-mono tabular-nums">
                  <div className="text-[10px] uppercase tracking-wider text-[#7a6f5d]">Total Payable</div>
                  <div className="text-base font-bold text-[#9c6e11]">
                    {formatBdt(selectedMicroCard.monthlyBdt + Math.max(0, Number(microWalletTopUp) || 0))}
                  </div>
                </div>
              }
              asideExtra={
                <div className="space-y-4">
                  {/* Live Order Summary Card */}
                  <div className="neu-gold-raised p-4 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-[#665c4b]">Plan Tier</span>
                      <span className="font-bold text-[#1a1610]">{selectedMicroCard.tier}</span>
                    </div>
                    <div className="flex items-center justify-between font-mono tabular-nums">
                      <span className="text-[#665c4b]">Monthly License</span>
                      <span className="font-semibold text-[#1a1610]">{formatBdt(selectedMicroCard.monthlyBdt)}</span>
                    </div>
                    <div className="flex items-center justify-between font-mono tabular-nums">
                      <span className="text-[#665c4b]">Opening Wallet</span>
                      <span className="font-semibold text-[#1a1610]">
                        {formatBdt(Math.max(0, Number(microWalletTopUp) || 0))}
                      </span>
                    </div>
                    <div className="neu-gold-divider my-1.5" />
                    <div className="flex items-center justify-between font-mono tabular-nums">
                      <span className="font-semibold text-[#5c513e]">Capacity</span>
                      <span className="font-bold text-[#9c6e11]">
                        {selectedMicroCard.maxSubscribers} Subs · {selectedMicroCard.maxLinemen}{' '}
                        {selectedMicroCard.maxLinemen === 1 ? 'Lineman' : 'Linemen'}
                      </span>
                    </div>
                  </div>

                  {/* Embedded Carved Order Activation Tracker */}
                  <div className="neu-gold-raised p-4 space-y-3">
                    <div className="flex items-center gap-2">
                      <Search className="h-4 w-4 text-[#9c6e11]" />
                      <h3 className="text-xs font-bold uppercase tracking-wider text-[#1a1610]">
                        Track Order Activation
                      </h3>
                    </div>
                    <p className="text-[11px] leading-relaxed text-[#665c4b]">
                      Already paid? Enter your Order Number and mobile number to check activation status.
                    </p>
                    <form onSubmit={handleCheckOrderStatus} className="space-y-2.5">
                      <div>
                        <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#5c513e]">
                          Order Number
                        </label>
                        <input
                          type="text"
                          required
                          value={trackOrderNo}
                          onChange={(e) => setTrackOrderNo(e.target.value)}
                          placeholder="RES-ORD-7401"
                          className="neu-gold-input px-3.5 py-2 font-mono text-xs uppercase"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block font-mono text-[10px] font-semibold uppercase tracking-wider text-[#5c513e]">
                          Phone Number
                        </label>
                        <input
                          type="text"
                          required
                          value={trackPhone}
                          onChange={(e) => setTrackPhone(e.target.value)}
                          placeholder="01819445522"
                          className="neu-gold-input px-3.5 py-2 font-mono text-xs tabular-nums"
                        />
                      </div>
                      <button
                        type="submit"
                        disabled={trackBusy}
                        className="neu-gold-btn-secondary w-full px-4 py-2.5 text-xs font-bold"
                      >
                        {trackBusy ? 'Checking...' : 'Check Status'}
                      </button>
                    </form>

                    {trackError && (
                      <div className="rounded-xl border border-[#dc2626]/30 bg-[#fef2f2] p-2.5 text-[11px] font-medium text-[#991b1b]">
                        {trackError}
                      </div>
                    )}

                    {trackResult && (
                      <div className="neu-gold-inset p-3.5 space-y-1.5 text-xs">
                        <div className="flex items-center justify-between font-mono">
                          <span className="font-bold text-[#1a1610]">{trackResult.orderNo}</span>
                          <span
                            className={
                              trackResult.status === 'Active'
                                ? 'text-[#0f766e] font-bold'
                                : trackResult.status === 'Pending Verification'
                                  ? 'text-[#a16207] font-bold'
                                  : 'text-[#b91c1c] font-bold'
                            }
                          >
                            {trackResult.status}
                          </span>
                        </div>
                        <div className="font-semibold text-[#1a1610]">{trackResult.ispBrandName}</div>
                        <div className="font-mono text-[11px] text-[#665c4b]">
                          {trackResult.plan} · Up to {trackResult.maxSubscribers} Subs
                        </div>
                        {trackResult.status === 'Active' && (
                          <div className="pt-2 border-t border-[#c99b2e]/20 space-y-2">
                            <div className="font-mono text-[11px] text-[#0f766e] font-semibold">
                              User: @{trackResult.provisionedUsername} · Valid till {trackResult.expiresAt}
                            </div>
                            <button
                              type="button"
                              onClick={onOpenPortalLogin}
                              className="neu-gold-btn inline-flex w-full items-center justify-center gap-1.5 px-3 py-2 text-xs font-bold"
                            >
                              <span>Sign In to /reseller</span>
                              <ArrowRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              }
              asideFooter={
                <div className="space-y-1 text-xs">
                  <div className="font-bold text-[#1a1610]">Direct Merchant Support</div>
                  <div className="font-mono text-[11px] text-[#665c4b]">
                    {supportHotline} · {supportEmail}
                  </div>
                </div>
              }
            >
              {microOrderReceipt ? (
                <div className="neu-gold-raised p-6 space-y-4 border border-[#c99b2e]/35">
                  <div className="flex items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#ebd074] to-[#c99b2e] text-[#1a1306]">
                      <CheckCircle2 className="h-5 w-5" />
                    </div>
                    <div>
                      <h4 className="text-sm font-bold text-[#1a1610]">
                        Order {microOrderReceipt.orderNo} Received — Pending Verification
                      </h4>
                      <div className="font-mono text-xs text-[#8c6211] font-semibold">
                        User: @{microOrderReceipt.preferredUsername} · {microOrderReceipt.plan} · Total{' '}
                        {formatBdt(microOrderReceipt.totalPayableBdt)}
                      </div>
                    </div>
                  </div>
                  <p className="text-xs text-[#5c513e] leading-relaxed">
                    Once we confirm {microOrderReceipt.paymentGateway} Trx{' '}
                    <span className="font-mono font-bold text-[#1a1610]">{microOrderReceipt.paymentTrxId}</span>, your{' '}
                    <span className="font-mono font-bold text-[#8c6211]">/reseller</span> portal activates automatically. Track live status on the left panel.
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
                    className="neu-gold-btn-secondary px-4 py-2.5 text-xs font-bold"
                  >
                    Place Another Order
                  </button>
                </div>
              ) : (
                <form onSubmit={handleSubmitMicroOrder} className="space-y-4">
                  {microError && (
                    <div className="rounded-2xl border border-[#dc2626]/30 bg-[#fef2f2] px-4 py-3 text-xs font-medium text-[#991b1b]">
                      {microError}
                    </div>
                  )}
                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                        ISP / Shop Name
                      </label>
                      <input
                        type="text"
                        required
                        value={microBrandName}
                        onChange={(e) => setMicroBrandName(e.target.value)}
                        placeholder="e.g. Mirpur Express Fiber"
                        className="neu-gold-input px-4 py-3 text-xs font-medium"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                        Owner Full Name
                      </label>
                      <input
                        type="text"
                        required
                        value={microOwnerName}
                        onChange={(e) => setMicroOwnerName(e.target.value)}
                        placeholder="e.g. Md. Ashraful Haque"
                        className="neu-gold-input px-4 py-3 text-xs font-medium"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-2">
                    <div>
                      <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                        Mobile / WhatsApp
                      </label>
                      <input
                        type="text"
                        required
                        value={microPhone}
                        onChange={(e) => setMicroPhone(e.target.value)}
                        placeholder="017XXXXXXXX"
                        className="neu-gold-input px-4 py-3 font-mono text-xs font-medium tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                        Service Area / Thana
                      </label>
                      <input
                        type="text"
                        required
                        value={microArea}
                        onChange={(e) => setMicroArea(e.target.value)}
                        placeholder="e.g. Narayanganj Chasara"
                        className="neu-gold-input px-4 py-3 text-xs font-medium"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-3">
                    <div>
                      <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                        Portal Username
                      </label>
                      <input
                        type="text"
                        required
                        minLength={4}
                        value={microUsername}
                        onChange={(e) => setMicroUsername(e.target.value)}
                        placeholder="mirpur_express"
                        className="neu-gold-input px-4 py-3 font-mono text-xs font-medium"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                        Password (min 6)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={6}
                        value={microPassword}
                        onChange={(e) => setMicroPassword(e.target.value)}
                        placeholder="Min 6 chars"
                        className="neu-gold-input px-4 py-3 font-mono text-xs font-medium"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                        Opening Wallet (BDT)
                      </label>
                      <input
                        type="number"
                        min={0}
                        max={100000}
                        step={500}
                        value={microWalletTopUp}
                        onChange={(e) => setMicroWalletTopUp(Number(e.target.value))}
                        className="neu-gold-input px-4 py-3 font-mono text-xs font-medium tabular-nums"
                      />
                    </div>
                  </div>

                  <div className="grid gap-3.5 sm:grid-cols-3">
                    <div>
                      <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                        Payment Gateway
                      </label>
                      <select
                        value={microGateway}
                        onChange={(e) => setMicroGateway(e.target.value as 'bKash' | 'Nagad' | 'Rocket')}
                        className="neu-gold-input px-3.5 py-3 text-xs font-medium"
                      >
                        <option value="bKash">bKash Merchant</option>
                        <option value="Nagad">Nagad Merchant</option>
                        <option value="Rocket">Rocket</option>
                      </select>
                    </div>
                    <div>
                      <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                        Transaction ID (TrxID)
                      </label>
                      <input
                        type="text"
                        required
                        minLength={6}
                        value={microTrxId}
                        onChange={(e) => setMicroTrxId(e.target.value)}
                        placeholder="BKH892K41P"
                        className="neu-gold-input px-4 py-3 font-mono text-xs font-semibold uppercase"
                      />
                    </div>
                    <div>
                      <label className="mb-1.5 block font-mono text-[11px] font-semibold uppercase tracking-[0.08em] text-[#5c513e]">
                        Sender Number
                      </label>
                      <input
                        type="text"
                        value={microSenderNo}
                        onChange={(e) => setMicroSenderNo(e.target.value)}
                        placeholder="Same as mobile"
                        className="neu-gold-input px-4 py-3 font-mono text-xs font-medium tabular-nums"
                      />
                    </div>
                  </div>

                  {(() => {
                    const missingMicroFields: string[] = [];
                    if (microBrandName.trim().length < 2) missingMicroFields.push('ISP/Shop Name');
                    if (microOwnerName.trim().length < 2) missingMicroFields.push('Owner Name');
                    if (microPhone.trim().length < 6) missingMicroFields.push('Mobile');
                    if (microArea.trim().length < 2) missingMicroFields.push('Service Area');
                    if (microUsername.trim().length < 4) missingMicroFields.push('Username (4+ chars)');
                    if (microPassword.trim().length < 6) missingMicroFields.push('Password (6+ chars)');
                    if (microTrxId.trim().length < 6) missingMicroFields.push('TrxID (6+ chars)');
                    const isMicroReady = missingMicroFields.length === 0;
                    return (
                      <EvasiveSubmitButton
                        isReady={isMicroReady}
                        busy={microSubmitting}
                        missingHint={`Fill required sign-up info first: ${missingMicroFields.slice(0, 4).join(', ')}${missingMicroFields.length > 4 ? ` +${missingMicroFields.length - 4} more` : ''}`}
                      >
                        <span>
                          {microSubmitting
                            ? 'Submitting Order...'
                            : `Submit Reseller Order (${formatBdt(selectedMicroCard.monthlyBdt + Math.max(0, Number(microWalletTopUp) || 0))})`}
                        </span>
                        <ArrowRight className="h-4 w-4 shrink-0" />
                      </EvasiveSubmitButton>
                    );
                  })()}
                </form>
              )}
            </SoftGoldSplitCard>
          </div>
        </div>
      </section>
              </div>
            )}

            {activeHubTab === 'iig' && (
              <div>
                {/* Section 4A: International Internet Gateway (IIG) Hero, Core Services, Redundancy Diagram & BGP Quote */}
                <IigGatewaySection
        onOpenIigPortal={onOpenIigPortal}
        locale={locale}
        onChangeLocale={handleChangeLocale}
        portalId={activeTenant?.id}
        portalLabel={activeTenant?.companyName}
        engineerName={portalSession?.actorName || masterOwnerSession?.actorName}
        authToken={portalSession?.token}
        onOpenHeadLogin={onOpenPortalLogin}
        onEnterHeadPortalSession={(headSess) =>
          onLaunchDemoSession?.({
            token: headSess.token,
            role: headSess.role,
            actorId: headSess.actorId,
            actorName: headSess.actorName,
            userId: headSess.actorId,
            employeeCode: headSess.employeeCode,
            permissions: headSess.permissions,
          })
        }
      />
              </div>
            )}

            {activeHubTab === 'livetv' && (
              <section
                id="live-tv-showcase"
                className="theme-preserve-dark scroll-mt-24 bg-[#060a14]"
              >
        <div className="mx-auto max-w-7xl space-y-6 px-4 py-16 sm:px-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl space-y-2">
              <p className="text-xs font-medium text-amber-300">
                {locale === 'bn'
                  ? 'BDIX লাইভ টিভি ও স্মার্ট টিভি রিমোট অভিজ্ঞতা'
                  : 'BDIX Live TV & Smart TV Remote Experience'}
              </p>
              <h2 className="flex items-center gap-2.5 text-2xl font-bold tracking-tight text-white sm:text-3xl">
                <Tv className="h-7 w-7 text-amber-400" />
                <span>
                  {locale === 'bn'
                    ? 'ফ্রি-টু-এয়ার লাইভ টিভি সরাসরি দেখুন'
                    : 'Watch Free-to-Air Live TV Streams Instant'}
                </span>
              </h2>
              <p className="text-sm text-slate-400">
                {locale === 'bn'
                  ? 'ক্যাটাগরি ফিল্টার, চ্যানেল সার্চ, কাস্টম M3U প্লেলিস্ট ইমপোর্ট, ফেভারিট এবং স্মার্ট টিভি রিমোটসহ HLS (.m3u8) ও ইউটিউব লাইভ প্লেব্যাক।'
                  : 'Plays HLS (.m3u8) and YouTube Live feeds smoothly with category filters, channel search, custom M3U playlist import, favorites, and interactive TV Remote controls.'}
              </p>
            </div>
            <button
              type="button"
              onClick={onOpenPortalLogin}
              className="inline-flex items-center gap-2 self-start rounded-xl bg-amber-400 px-4 py-2.5 text-xs font-bold text-slate-950 transition hover:bg-amber-300 whitespace-nowrap cursor-pointer"
            >
              <span>{locale === 'bn' ? 'পূর্ণ BDIX টিভি পোর্টাল খুলুন' : 'Unlock Full BDIX TV Portal'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <PublicLiveTvShowcaseSection onOpenPortalLogin={onOpenPortalLogin} />
        </div>
              </section>
            )}
          </motion.div>
        </AnimatePresence>
      </section>
      )}

      {/* Section 5: Live Demo Sandbox & Automated Email Dispatch (Shown under ISP section to keep Home short) */}
      {activeHubTab === 'isp' && (
      <section id="demo-sandbox" className="scroll-mt-24 mx-auto max-w-6xl px-4 py-14 sm:px-6">
        <SoftGoldSplitCard
          crestIcon={<ShieldCheck className="h-5 w-5" />}
          eyebrow={locale === 'bn' ? 'লাইভ ডেমো স্যান্ডবক্স · অটো-ইমেইল' : 'Live Demo Sandbox · Auto-Email'}
          title={locale === 'bn' ? 'ডিপ্লয়ের আগেই /head ও /system লাইভ যাচাই করুন' : 'Test /head & /system Live Before You Deploy'}
          subtitle={
            locale === 'bn'
              ? 'আপনার ISP তথ্য জমা দিয়ে অটোমেটেড ইমেইলে ৪৮-ঘণ্টার /head ও /system স্যান্ডবক্স ক্রেডেনশিয়াল এবং ১-ক্লিক লঞ্চ নিন।'
              : 'Submit your ISP details to receive temporary 48-hour /head and /system sandbox credentials via automated email, plus immediate 1-click sandbox launch.'
          }
          formHeaderEyebrow={locale === 'bn' ? 'তাৎক্ষণিক স্যান্ডবক্স রিকোয়েস্ট' : 'Instant Sandbox Request'}
          formHeaderTitle={locale === 'bn' ? '৪৮-ঘণ্টার ISP ডেমো ক্রেডেনশিয়াল তৈরি করুন' : 'Generate 48-Hour ISP Demo Credentials'}
          highlights={[
            {
              icon: <Server className="h-3.5 w-3.5" />,
              title: locale === 'bn' ? 'লাইভ RADIUS স্যান্ডবক্স, FTTx GIS, CCTV ও মিডিয়া সার্ভার' : 'Live RADIUS Sandbox, FTTx GIS, CCTV & Media Server',
              description:
                locale === 'bn'
                  ? 'FreeRADIUS UDP 1812, MikroTik/OLT, MAC ও কর্পোরেট হাব, ABX ERP, CCTV আর্কাইভ ও BDIX মুভি সার্ভার টেস্ট করুন।'
                  : 'Test FreeRADIUS UDP 1812, MikroTik/OLT, MAC & Corporate Hub, ABX ERP, CCTV archive, BDIX Movie Server & CPE Inventory.',
            },
            {
              icon: <Lock className="h-3.5 w-3.5" />,
              title: locale === 'bn' ? 'আলাদা ৪৮-ঘণ্টার স্যান্ডবক্স ও ১-ক্লিক অর্ডার' : 'Isolated 48-Hour Sandbox + 1-Click License Order',
              description:
                locale === 'bn'
                  ? 'তাৎক্ষণিক /head ও /system লঞ্চ—কিনতে প্রস্তুত হলে ডেমো থেকেই বিকাশ/নগদ/ব্যাংক TrxID জমা দিন।'
                  : 'Instant /head & /system launch—ready to buy? Submit your bKash/Nagad/Bank TrxID directly inside the demo.',
            },
          ]}
          asideFooter={
            <div className="space-y-1.5 text-xs text-[#5c513e]">
              <div className="flex items-center gap-2">
                <Phone className="h-3.5 w-3.5 text-[#9c6e11] shrink-0" />
                <span className="font-mono font-semibold text-[#1a1610]">{supportHotline}</span>
              </div>
              <div className="flex items-center gap-2">
                <Mail className="h-3.5 w-3.5 text-[#9c6e11] shrink-0" />
                <span className="font-mono text-[#5c513e]">{supportEmail}</span>
              </div>
            </div>
          }
        >
          {renderDemoFormContent(false)}
        </SoftGoldSplitCard>
      </section>
      )}

      {/* Signature Obsidian Black & Gold Architectural Multi-Column Footer */}
      <footer className="theme-black-surface border-t border-[#c99b2e]/35 bg-[#0e0c09] py-12">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 space-y-10">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-12">
            {/* Column 1: Brand Identity & Direct NOC Contact */}
            <div className="lg:col-span-4 space-y-3">
              <div className="text-base font-bold tracking-tight text-[#f5d061]">
                {vendorCompany}
              </div>
              <p className="text-xs leading-relaxed text-[#cfc6b2] max-w-sm">
                {locale === 'bn'
                  ? 'আঞ্চলিক ও মাল্টিন্যাশনাল অপারেটরদের জন্য ক্যারিয়ার ISP OSS/BSS, BTRC-সম্মত IIG গেটওয়ে, ৬৪-জেলা FTTx ফাইবার GIS ম্যাপ ও মাল্টি-টেন্যান্ট ERP প্ল্যাটফর্ম।'
                  : 'Unified carrier ISP OSS/BSS, BTRC-ready IIG gateway engineering, 64-district FTTx fiber GIS mapping, and multi-tenant enterprise ERP built for regional and multinational operators.'}
              </p>
              <div className="pt-1 space-y-1 font-mono text-xs text-[#e5dcc6]">
                <div>{locale === 'bn' ? 'হটলাইন' : 'Hotline'}: {supportHotline}</div>
                <div>{locale === 'bn' ? 'ইমেইল' : 'Email'}: {supportEmail}</div>
              </div>
            </div>

            {/* Column 2: Dedicated Portals */}
            <div className="lg:col-span-3 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-[#f5d061]">
                {locale === 'bn' ? 'ডেডিকেটেড পোর্টালসমূহ' : 'Dedicated Portals'}
              </div>
              <ul className="space-y-2 text-xs text-[#cfc6b2]">
                <li>
                  <button
                    type="button"
                    onClick={onOpenPortalLogin}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {locale === 'bn' ? 'টেন্যান্ট পোর্টাল সাইন ইন (/login)' : 'Tenant Portal Sign In (/login)'}
                  </button>
                </li>
                {onOpenCorporateClient && (
                  <li>
                    <button
                      type="button"
                      onClick={onOpenCorporateClient}
                      className="hover:text-[#f5d061] transition-colors cursor-pointer"
                    >
                      {locale === 'bn' ? 'কর্পোরেট B2B পোর্টাল (/corporate-client)' : 'Corporate B2B Portal (/corporate-client)'}
                    </button>
                  </li>
                )}
                {onOpenIigPortal && (
                  <li>
                    <button
                      type="button"
                      onClick={onOpenIigPortal}
                      className="hover:text-[#f5d061] transition-colors cursor-pointer"
                    >
                      {locale === 'bn' ? 'মাল্টিন্যাশনাল IIG পোর্টাল (/iig-portal)' : 'Multinational IIG Portal (/iig-portal)'}
                    </button>
                  </li>
                )}
                {onOpenStaffErp && (
                  <li>
                    <button
                      type="button"
                      onClick={onOpenStaffErp}
                      className="hover:text-[#f5d061] transition-colors cursor-pointer"
                    >
                      {locale === 'bn' ? 'ইন্টারনাল স্টাফ ERP (/staff-erp)' : 'Internal Staff ERP (/staff-erp)'}
                    </button>
                  </li>
                )}
                {onOpenMasterOwner && (
                  <li>
                    <button
                      type="button"
                      onClick={onOpenMasterOwner}
                      className="hover:text-[#f5d061] transition-colors cursor-pointer"
                    >
                      {locale === 'bn' ? 'ভেন্ডর কনসোল (/master-owner)' : 'Vendor Console (/master-owner)'}
                    </button>
                  </li>
                )}
              </ul>
            </div>

            {/* Column 3: Showcase Sections */}
            <div className="lg:col-span-2 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-[#f5d061]">
                {locale === 'bn' ? 'সেকশনসমূহ' : 'Sections'}
              </div>
              <ul className="space-y-2 text-xs text-[#cfc6b2]">
                <li>
                  <button
                    type="button"
                    onClick={() => openHubTab('packages')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {locale === 'bn' ? 'প্যাকেজ ও স্টোর' : 'Packages & Store'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openHubTab('coverage')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {locale === 'bn' ? 'কাভারেজ ম্যাপ' : 'Coverage Map'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openHubTab('fttx')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {locale === 'bn' ? 'FTTX ও OLT' : 'FTTX & OLT'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openHubTab('livetv')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {locale === 'bn' ? 'লাইভ টিভি (BDIX)' : 'Live TV (BDIX)'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openHubTab('iptsp')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {locale === 'bn' ? 'IPTSP ও SIP' : 'IPTSP & SIP'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openHubTab('iig')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {locale === 'bn' ? 'IIG ও BGP' : 'IIG & BGP'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => openHubTab('isp')}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {locale === 'bn' ? 'ISP প্ল্যাটফর্ম সুইট' : 'ISP Platform Suite'}
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenPublicStatus}
                    className="hover:text-white transition-colors cursor-pointer"
                  >
                    {locale === 'bn' ? 'নেটওয়ার্ক স্ট্যাটাস (/status)' : 'Network Status (/status)'}
                  </button>
                </li>
              </ul>
            </div>

            {/* Column 4: Locale, Appearance & App Install */}
            <div className="lg:col-span-3 space-y-3">
              <div className="text-xs font-bold uppercase tracking-wider text-[#f5d061]">
                {locale === 'bn' ? 'ভাষা, থিম ও অ্যাপ' : 'Display & App'}
              </div>
              <div className="flex flex-wrap items-center gap-2.5">
                <div className="inline-flex items-center rounded-lg border border-slate-700 bg-[#14120e] p-0.5 text-[11px] font-bold">
                  <button
                    type="button"
                    onClick={() => handleChangeLocale('en')}
                    className={`rounded-md px-2 py-1 transition cursor-pointer ${
                      locale === 'en' ? 'bg-[#f5d061] text-[#14120e]' : 'text-[#cfc6b2] hover:text-white'
                    }`}
                  >
                    EN
                  </button>
                  <button
                    type="button"
                    onClick={() => handleChangeLocale('bn')}
                    className={`rounded-md px-2 py-1 transition cursor-pointer ${
                      locale === 'bn' ? 'bg-[#f5d061] text-[#14120e]' : 'text-[#cfc6b2] hover:text-white'
                    }`}
                  >
                    বাংলা
                  </button>
                </div>
                <ThemeTogglePill compact />
              </div>
              <div className="pt-1">
                <PWAInstallButton compact />
              </div>
            </div>
          </div>

          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 border-t border-[#c99b2e]/20 pt-6 text-xs text-[#b5ab95]">
            <div>
              © {new Date().getFullYear()} <span className="font-semibold text-[#f5d061]">{vendorCompany}</span> ·{' '}
              {locale === 'bn' ? 'ক্যারিয়ার OSS/BSS ও FTTx অটোমেশন' : 'Carrier OSS/BSS & FTTx Automation'}
            </div>
            <button
              type="button"
              onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
              className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#f5d061] hover:text-white transition-colors cursor-pointer"
            >
              <ArrowUp className="h-3.5 w-3.5" />
              <span>{locale === 'bn' ? 'উপরে ফিরুন' : 'Back to Top'}</span>
            </button>
          </div>
        </div>
      </footer>

      {/* Desktop Unobtrusive Back-to-Top Quick Anchor */}
      {showScrollTop && (
        <button
          type="button"
          onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}
          aria-label="Scroll back to top"
          className="theme-black-surface hidden md:inline-flex fixed bottom-6 right-6 z-30 h-10 w-10 items-center justify-center rounded-full border border-[#c99b2e]/55 bg-[#14120e]/90 text-[#f5d061] shadow-lg backdrop-blur-md transition hover:scale-105 hover:border-[#f5d061] cursor-pointer"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      )}

      {/* Interactive "Request Demo Credentials (Auto-Email Reply)" Modal */}
      {demoModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4">
          <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-[28px]">
            <SoftGoldSplitCard
              crestIcon={<Mail className="h-5 w-5" />}
              eyebrow="Auto-Email Demo Dispatch"
              title="Request /head & /system Demo Credentials"
              subtitle="Temporary 48-hour login credentials are sent directly to your official email and unlocked immediately for 1-click launch."
              formHeaderEyebrow="Selected Package"
              formHeaderTitle={demoService}
              onClose={() => setDemoModalOpen(false)}
              closeLabel="Close demo request modal"
              highlights={[
                {
                  icon: <Server className="h-3.5 w-3.5" />,
                  title: 'Live RADIUS, MAC/Corporate, FTTx, ABX, CCTV & FTP',
                  description: 'Verify your own RADIUS/MikroTik/OLT in the isolated sandbox alongside all 12 ISP role workspaces.',
                },
                {
                  icon: <ShieldCheck className="h-3.5 w-3.5" />,
                  title: 'Zero Production Impact + In-Demo Upgrade',
                  description: 'Dedicated 48-hour demo session with 1-click Order License checkout whenever you are ready.',
                },
              ]}
              asideFooter={
                <div className="space-y-1 text-xs">
                  <div className="font-bold text-[#1a1610]">{vendorCompany} Sales Desk</div>
                  <div className="font-mono text-[11px] text-[#665c4b]">
                    {supportHotline} · {supportEmail}
                  </div>
                </div>
              }
            >
              {renderDemoFormContent(true)}
            </SoftGoldSplitCard>
          </div>
        </div>
      )}
    </div>
  );
};

const GUEST_LIVE_TV_SERVER: LiveTvServerConfig = {
  enabled: true,
  serverName: 'ALOBD Free-to-Air Live TV',
  engine: 'HLS / M3U8 Playlist',
  playlistUrl: 'https://test-streams.mux.dev/x36xhzz/x36xhzz.m3u8',
  status: 'Online',
  bdixBoostMbps: 150,
  latencyMs: 2,
  activeViewers: 148,
  totalChannels: SAMPLE_FTA_CHANNELS.length,
  managedByTeam: 'NOC Operations Team',
  proxyEnabled: false,
  lastCheckedAt: '2026-12-16T06:00:00.000Z',
};

const PublicLiveTvShowcaseSection: React.FC<{ onOpenPortalLogin: () => void }> = () => {
  const [notice, setNotice] = useState<string | null>(null);

  const handleToast = (msg: string) => {
    setNotice(msg);
    window.setTimeout(() => {
      setNotice((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  return (
    <div className="space-y-3">
      {notice && (
        <div className="glass-toast-card rounded-2xl px-4 py-2.5 text-xs font-medium text-amber-200">
          {notice}
        </div>
      )}
      <LiveTvHub
        token=""
        liveTvServer={GUEST_LIVE_TV_SERVER}
        liveTvChannels={SAMPLE_FTA_CHANNELS}
        mediaAccess={{
          allowed: true,
          billingState: 'Active',
          notice: '',
          detail: 'Free-to-Air Live TV Preview',
        }}
        canManage={false}
        compactGuestMode
        onRefresh={async () => {}}
        onToast={handleToast}
      />
    </div>
  );
};


import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useScroll,
} from 'motion/react';
import {
  ArrowRight,
  Check,
  ChevronLeft,
  ChevronRight,
  Fingerprint,
  GitBranch,
  Hand,
  Headphones,
  Layers,
  Network,
  Orbit,
  Pause,
  Pencil,
  Play,
  Radio,
  Server,
  ShieldCheck,
} from 'lucide-react';
import { DemoServiceInterest, PublicLocale } from '../types';
import { FemaleHandPose, RealFemaleHandLayer } from './RealFemaleHandLayer';

export interface OrbitalServiceItem {
  id: string;
  num: string;
  indexLabel: string;
  shortTitle: string;
  orbitPriceBadge: string;
  category: string;
  headline: string;
  description: string;
  deliverables: string[];
  timeline: string;
  startingPrice: string;
  pricingNote: string;
  accentHex: string;
  accentGlow: string;
  accentSoftBg: string;
  accentText: string;
  demoService: DemoServiceInterest;
  prefillNote: string;
  icon: React.ComponentType<{ className?: string }>;
  previewHeader: string;
  previewBadge: string;
  heroMetricValue: string;
  heroMetricLabel: string;
  metrics: Array<{ label: string; value: string; delta: string }>;
  liveRows: Array<{
    primary: string;
    secondary: string;
    state: string;
    tone: 'emerald' | 'amber' | 'cyan' | 'violet';
  }>;
}

const ORBITAL_SERVICES: OrbitalServiceItem[] = [
  {
    id: 'core-oss-radius',
    num: '01',
    indexLabel: '01 / 06',
    shortTitle: 'Core OSS & RADIUS',
    orbitPriceBadge: '৳18k/mo',
    category: 'Core ISP Automation',
    headline: 'Core ISP OSS/BSS & RADIUS Billing',
    description:
      'Unify MikroTik & Juniper BNG provisioning with instant PPPoE sync, pro-rata invoicing, and Zero-TrxID bKash/Nagad auto-unblock.',
    deliverables: [
      'MikroTik RouterOS v6/v7 & Juniper BNG pool',
      'Zero-TrxID bKash & Nagad instant unblock',
      'Pro-rata billing, fixed dates (1–28) & reversal',
      '5-split live graph: IIG, GGC, FNA, CDN, BDIX',
    ],
    timeline: '1-Hour Cutover',
    startingPrice: '৳18,000/mo',
    pricingNote: 'Starter & National Pro Plans',
    accentHex: '#f59e0b',
    accentGlow: 'rgba(245, 158, 11, 0.56)',
    accentSoftBg: 'rgba(245, 158, 11, 0.16)',
    accentText: 'text-amber-300',
    demoService: 'Multi-MikroTik & Juniper Core Automation',
    prefillNote:
      'Orbital Showcase Selection: Core ISP OSS/BSS & RADIUS Billing (MikroTik/Juniper BNG + bKash/Nagad Sync)',
    icon: Server,
    previewHeader: 'BNG & Billing Engine',
    previewBadge: 'CCR2116 · FreeRADIUS',
    heroMetricValue: '1.2s',
    heroMetricLabel: 'bKash auto-reconnect time',
    metrics: [
      { label: 'Active PPPoE', value: '14,820', delta: '99.98% Sync' },
      { label: 'BDIX + GGC', value: '18.4 Gbps', delta: '5-Split Live' },
      { label: 'Real IP NAT', value: '1:1 Auto', delta: 'VIP Shield' },
    ],
    liveRows: [
      {
        primary: 'dhk-uttara-1042 · bKash Auto-Pay',
        secondary: '৳1,200 · CoA Unblocked',
        state: 'Online',
        tone: 'emerald',
      },
      {
        primary: 'POP-Mirpur-CCR02 · VIP Postpaid',
        secondary: '103.148.22.41 · 1:1 NAT Active',
        state: 'Protected',
        tone: 'amber',
      },
    ],
  },
  {
    id: 'fttx-gis-olt',
    num: '02',
    indexLabel: '02 / 06',
    shortTitle: 'FTTx GIS & OLT',
    orbitPriceBadge: '22+ OLT',
    category: 'Optical Network Suite',
    headline: 'FTTx Fiber GIS & Multi-Brand OLT EMS',
    description:
      'Manage 22+ OLT brands from one console with keyless Esri/OSM fiber core maps, ONU Radar MAC tables, and optical calculators.',
    deliverables: [
      '22+ vendor presets (Huawei, VSOL, BDCOM, ZTE)',
      '1-Click Auto-Sync ONU descriptions via PPPoE',
      'Keyless GIS TJ-Box map & OTDR fault locator',
      'Dying Gasp / LOS radar & PLC/FBT calculator',
    ],
    timeline: 'Same-Day Sync',
    startingPrice: 'Included in Pro',
    pricingNote: 'Standalone GIS Add-On',
    accentHex: '#22d3ee',
    accentGlow: 'rgba(34, 211, 238, 0.56)',
    accentSoftBg: 'rgba(34, 211, 238, 0.16)',
    accentText: 'text-cyan-300',
    demoService: 'Custom FTTx Fiber GIS Mapping Service',
    prefillNote:
      'Orbital Showcase Selection: FTTx Fiber GIS & 22+ Brand OLT EMS (Keyless Map, ONU Radar & Optical Calculator)',
    icon: Network,
    previewHeader: '22+ Brand OLT & ONU Radar',
    previewBadge: 'GPON · EPON · XGS-PON',
    heroMetricValue: '-19.4 dBm',
    heroMetricLabel: 'fleet optical health average',
    metrics: [
      { label: 'Synced ONUs', value: '4,296', delta: '100% Mapped' },
      { label: 'Cut Distance', value: '0.42 km', delta: 'TJ-04 Core 7' },
      { label: 'OLT Vendors', value: '22+', delta: '1-Click CLI' },
    ],
    liveRows: [
      {
        primary: 'VSOL-GPON-01 · PON 0/3:18',
        secondary: 'Rx -18.7 dBm · 4 MACs Learned',
        state: 'Healthy',
        tone: 'cyan',
      },
      {
        primary: 'BDCOM-EPON-04 · PON 0/2:09',
        secondary: 'Dying Gasp · Power Outage',
        state: 'Diagnosed',
        tone: 'amber',
      },
    ],
  },
  {
    id: 'abx-cbas-erp',
    num: '03',
    indexLabel: '03 / 06',
    shortTitle: 'ABX / CBAS ERP',
    orbitPriceBadge: '+৳6.5k',
    category: 'Enterprise Finance & Approvals',
    headline: 'ABX / CBAS ERP & Sequential Approval',
    description:
      'Lock every expense, stock draw, and conveyance claim inside a tamper-proof System → Admin → Account → Head sequential approval ledger.',
    deliverables: [
      'System → Admin → Account → Head serial lock',
      'Field conveyance & fiber drum warehouse ledger',
      'Automated Mushak 6.3 VAT & POP P&L reports',
      'Physical & Logical Installation sign-off flow',
    ],
    timeline: '48-Hour Rollout',
    startingPrice: '+৳6,500/mo',
    pricingNote: 'ABX ERP Add-On / Super Bundle',
    accentHex: '#c084fc',
    accentGlow: 'rgba(192, 132, 252, 0.58)',
    accentSoftBg: 'rgba(192, 132, 252, 0.18)',
    accentText: 'text-purple-200',
    demoService: 'ISP Internal HR, Installation & CBAS Accounting ERP',
    prefillNote:
      'Orbital Showcase Selection: ABX / CBAS ERP & Sequential Approval (System -> Admin -> Account -> Head Ledger)',
    icon: ShieldCheck,
    previewHeader: 'CBAS Sequential Approval',
    previewBadge: '4-Stage Tamper Lock',
    heroMetricValue: '100%',
    heroMetricLabel: 'serial audit compliance',
    metrics: [
      { label: 'Head Queue', value: '৳84,200', delta: '6 Vouchers' },
      { label: 'Mushak 6.3', value: 'Auto-VAT', delta: 'BTRC Ready' },
      { label: 'POP Margin', value: '+34.2%', delta: 'Live P&L' },
    ],
    liveRows: [
      {
        primary: 'REQ-4092 · 12-Core Armored Fiber',
        secondary: 'Sys ✓ → Adm ✓ → Acc ✓ → Head',
        state: 'Stage 4/4',
        tone: 'violet',
      },
      {
        primary: 'CNV-1184 · Dhanmondi Field Team',
        secondary: '৳1,450 Conveyance · GPS Verified',
        state: 'Approved',
        tone: 'emerald',
      },
    ],
  },
  {
    id: 'biometric-gps-attendance',
    num: '04',
    indexLabel: '04 / 06',
    shortTitle: 'Biometric & GPS',
    orbitPriceBadge: 'ADMS',
    category: 'Workforce Telemetry',
    headline: 'Biometric Fingerprint & Live GPS Attendance',
    description:
      'Unify ZKTeco/Hikvision ADMS cloud fingerprint pushes with mobile passkeys, Admin PIN shift-end locks, and GPS-Off Red Alerts.',
    deliverables: [
      'Direct ZKTeco & Hikvision ADMS cloud webhook',
      'Live technician GPS map & GPS-Off Red Alert',
      'Admin-issued PIN lock for mobile shift end',
      'Auto late/overtime sync into Staff ERP payroll',
    ],
    timeline: '30-Min Device Link',
    startingPrice: 'With ABX ERP',
    pricingNote: 'Zero Middleware PC Required',
    accentHex: '#34d399',
    accentGlow: 'rgba(52, 211, 153, 0.54)',
    accentSoftBg: 'rgba(52, 211, 153, 0.16)',
    accentText: 'text-emerald-300',
    demoService: 'ISP Internal HR, Installation & CBAS Accounting ERP',
    prefillNote:
      'Orbital Showcase Selection: Biometric Fingerprint & Live GPS Attendance (ZKTeco/Hikvision ADMS + PIN Lock)',
    icon: Fingerprint,
    previewHeader: 'ADMS Cloud & Field GPS',
    previewBadge: 'ZKTeco + Mobile Passkey',
    heroMetricValue: '340ms',
    heroMetricLabel: 'biometric cloud push latency',
    metrics: [
      { label: 'Staff Active', value: '48 / 50', delta: '96% Present' },
      { label: 'GPS Alerts', value: '0 Red', delta: 'All Tracked' },
      { label: 'PIN Lock', value: 'Armed', delta: 'Shift Guard' },
    ],
    liveRows: [
      {
        primary: 'Engr. Rakibul · Banani POP-02',
        secondary: 'ZKTeco Finger Punch · 09:02 AM',
        state: 'Verified',
        tone: 'emerald',
      },
      {
        primary: 'Lineman Sajib · Uttara Sector 11',
        secondary: 'Live GPS Tracking · PIN Armed',
        state: 'On Field',
        tone: 'cyan',
      },
    ],
  },
  {
    id: 'mac-reseller-engine',
    num: '05',
    indexLabel: '05 / 06',
    shortTitle: 'MAC Resellers',
    orbitPriceBadge: '৳1.5k/mo',
    category: 'Channel & Wholesale Scale',
    headline: 'Unlimited Multi-Layer MAC Reseller Engine',
    description:
      'Scale master dealers, zone resellers, and sub-resellers with automatic commission waterfalls, dual overdraft wallets, and custom rate cards.',
    deliverables: [
      'Unlimited Master → Zone → Sub-Reseller tree',
      'Automated commission waterfall & dual wallet',
      'Custom wholesale buy-rates & own SMS Sender ID',
      'Bulk PPPoE renewals & instant bKash top-ups',
    ],
    timeline: 'Instant Go-Live',
    startingPrice: 'From ৳1,500/mo',
    pricingNote: 'Micro-ISP / Unlimited in Pro',
    accentHex: '#38bdf8',
    accentGlow: 'rgba(56, 189, 248, 0.56)',
    accentSoftBg: 'rgba(56, 189, 248, 0.16)',
    accentText: 'text-sky-300',
    demoService: 'Standalone MAC/POP Reseller Portal',
    prefillNote:
      'Orbital Showcase Selection: Unlimited Multi-Layer MAC Reseller Engine (Commission Waterfall & Dual Wallet)',
    icon: GitBranch,
    previewHeader: 'Commission Waterfall Engine',
    previewBadge: 'Dual Wallet · Auto Split',
    heroMetricValue: '৳4.82L',
    heroMetricLabel: 'daily auto-settled margins',
    metrics: [
      { label: 'Resellers', value: '124', delta: '3 Layers Deep' },
      { label: 'Overdraft', value: 'Guarded', delta: 'Auto Cap' },
      { label: 'Renewals', value: '1-Click', delta: 'Bulk CoA' },
    ],
    liveRows: [
      {
        primary: 'Zone-Mirpur-Net · 42 Bulk Renewals',
        secondary: 'Buy ৳380 → Retail ৳600 · Instant Split',
        state: 'Settled',
        tone: 'cyan',
      },
      {
        primary: 'Sub-Dealer #19 · Wallet Top-Up',
        secondary: '৳25,000 Nagad · Credit Cleared',
        state: 'Credited',
        tone: 'emerald',
      },
    ],
  },
  {
    id: 'bengali-ai-callcenter',
    num: '06',
    indexLabel: '06 / 06',
    shortTitle: 'Bengali AI PBX',
    orbitPriceBadge: '16xxx AI',
    category: 'Omnichannel Automation',
    headline: '24/7 Bengali AI Call Center & WhatsApp Bridge',
    description:
      'Answer 16xxx calls with Bengali neural voice, inspect live ONU LOS power mid-call, and auto-dispatch tickets to NOC WhatsApp groups.',
    deliverables: [
      'Direct SIP Trunk with Bengali neural voice AI',
      'Live PPPoE & OLT dBm diagnostics during call',
      'Auto WhatsApp Group dispatch ([TKT-ID] format)',
      'Instant warm handoff to human NOC engineers',
    ],
    timeline: '2-Hour SIP Setup',
    startingPrice: 'Optional PBX',
    pricingNote: 'Full Suite Ready',
    accentHex: '#f472b6',
    accentGlow: 'rgba(244, 114, 182, 0.56)',
    accentSoftBg: 'rgba(244, 114, 182, 0.16)',
    accentText: 'text-pink-300',
    demoService: 'Hybrid AI + Human 16xxx Cloud PBX',
    prefillNote:
      'Orbital Showcase Selection: 24/7 Bengali AI Voice Call Center & WhatsApp Group Auto-Dispatch (SIP Trunk)',
    icon: Headphones,
    previewHeader: 'SIP & WhatsApp NOC Bridge',
    previewBadge: 'Bengali Neural Voice',
    heroMetricValue: '78.4%',
    heroMetricLabel: 'line-down tickets auto-dispatched',
    metrics: [
      { label: 'WA Dispatch', value: '0.8s', delta: 'NOC Group' },
      { label: 'Answer Speed', value: '1.1s', delta: '16xxx SIP' },
      { label: 'Human Queue', value: '-74%', delta: 'AI Triage' },
    ],
    liveRows: [
      {
        primary: 'Call #8841 · Bengali AI Answered',
        secondary: 'ONU Rx -31dBm (LOS) → Ticket Auto-Sent',
        state: 'Dispatched',
        tone: 'violet',
      },
      {
        primary: 'WA Group: NOC-Uttara · [TKT-9042]',
        secondary: 'PPPoE: utt_8821 · OLT-02 PON 4 · 017XX',
        state: 'Assigned',
        tone: 'emerald',
      },
    ],
  },
];

// Deterministic cosmic constellation stars & spiderweb lines
const CONSTELLATION_STARS: Array<{ x: number; y: number; r: number; delay: string; dur: string }> = [
  { x: 5, y: 14, r: 1.8, delay: '0s', dur: '5.2s' },
  { x: 13, y: 27, r: 1.2, delay: '1.1s', dur: '6.0s' },
  { x: 21, y: 12, r: 2.1, delay: '0.5s', dur: '4.6s' },
  { x: 30, y: 31, r: 1.4, delay: '2.0s', dur: '6.4s' },
  { x: 38, y: 10, r: 1.7, delay: '0.8s', dur: '5.0s' },
  { x: 47, y: 22, r: 1.3, delay: '1.6s', dur: '6.1s' },
  { x: 56, y: 11, r: 2.0, delay: '0.3s', dur: '4.9s' },
  { x: 66, y: 20, r: 1.5, delay: '2.3s', dur: '6.7s' },
  { x: 76, y: 13, r: 1.9, delay: '1.0s', dur: '5.3s' },
  { x: 86, y: 25, r: 1.3, delay: '0.2s', dur: '5.8s' },
  { x: 94, y: 15, r: 1.7, delay: '1.8s', dur: '5.6s' },
  { x: 9, y: 69, r: 1.4, delay: '1.4s', dur: '5.9s' },
  { x: 18, y: 84, r: 1.9, delay: '0.6s', dur: '5.1s' },
  { x: 29, y: 74, r: 1.2, delay: '2.2s', dur: '6.5s' },
  { x: 44, y: 88, r: 1.6, delay: '0.9s', dur: '5.7s' },
  { x: 61, y: 83, r: 1.7, delay: '0.4s', dur: '4.8s' },
  { x: 78, y: 75, r: 1.4, delay: '1.7s', dur: '6.2s' },
  { x: 89, y: 86, r: 2.0, delay: '0.1s', dur: '4.7s' },
  { x: 95, y: 58, r: 1.3, delay: '1.9s', dur: '6.3s' },
  { x: 4, y: 46, r: 1.4, delay: '1.3s', dur: '5.5s' },
];

const CONSTELLATION_EDGES: Array<[number, number]> = [
  [0, 1],
  [1, 2],
  [2, 4],
  [4, 5],
  [5, 6],
  [6, 7],
  [7, 8],
  [8, 9],
  [9, 10],
  [11, 12],
  [12, 13],
  [15, 16],
  [16, 17],
  [17, 18],
];

const BOKEH_ORBS: Array<{
  top: string;
  left: string;
  size: number;
  bg: string;
  border: string;
  delay: string;
}> = [
  {
    top: '14%',
    left: '48%',
    size: 96,
    bg: 'rgba(251, 191, 36, 0.14)',
    border: 'rgba(253, 224, 71, 0.25)',
    delay: '0s',
  },
  {
    top: '22%',
    left: '82%',
    size: 118,
    bg: 'rgba(52, 211, 153, 0.14)',
    border: 'rgba(110, 231, 183, 0.22)',
    delay: '1.2s',
  },
  {
    top: '68%',
    left: '87%',
    size: 88,
    bg: 'rgba(163, 230, 53, 0.12)',
    border: 'rgba(190, 242, 100, 0.22)',
    delay: '0.6s',
  },
  {
    top: '76%',
    left: '56%',
    size: 74,
    bg: 'rgba(192, 132, 252, 0.18)',
    border: 'rgba(216, 180, 254, 0.28)',
    delay: '1.8s',
  },
  {
    top: '44%',
    left: '91%',
    size: 62,
    bg: 'rgba(244, 114, 182, 0.14)',
    border: 'rgba(249, 168, 212, 0.24)',
    delay: '2.4s',
  },
];

interface OrbitalServiceShowcaseProps {
  vendorCompany: string;
  locale?: PublicLocale;
  onSelectService: (service: DemoServiceInterest, prefillNote: string) => void;
  onJumpToPricing?: () => void;
}

const TOTAL_PACKAGES = ORBITAL_SERVICES.length;
const STEP_RAD = (Math.PI * 2) / TOTAL_PACKAGES;
// Angle PI/2 sits directly in front of the finger (sin = +1, closest to viewer)
const FRONT_ANGLE = Math.PI / 2;

export const OrbitalServiceShowcase: React.FC<OrbitalServiceShowcaseProps> = ({
  vendorCompany,
  locale = 'en',
  onSelectService,
  onJumpToPricing,
}) => {
  const isBn = locale === 'bn';
  const prefersReducedMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);

  const [activeIndex, setActiveIndex] = useState<number>(0);
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);
  const [pose, setPose] = useState<FemaleHandPose>('point');
  const [tapSignal, setTapSignal] = useState<number>(0);
  const [isSpinning, setIsSpinning] = useState<boolean>(true);
  const [orbitPhase, setOrbitPhase] = useState<number>(0);
  const [customBrandName, setCustomBrandName] = useState<string>(() => {
    if (typeof window === 'undefined') return '';
    try {
      return window.localStorage.getItem('skilcore_fingertip_brand_name') || '';
    } catch {
      return '';
    }
  });
  const [editingBrand, setEditingBrand] = useState<boolean>(false);
  const [brandDraft, setBrandDraft] = useState<string>('');
  const [isCompactViewport, setIsCompactViewport] = useState<boolean>(() =>
    typeof window !== 'undefined' ? window.innerWidth < 540 : false
  );

  const displayedCompanyName = (customBrandName.trim() || vendorCompany || 'ALOBD Ltd').trim();

  const saveCustomBrandName = useCallback(
    (nextName: string) => {
      const cleaned = nextName.trim().slice(0, 32);
      setCustomBrandName(cleaned);
      setEditingBrand(false);
      setTapSignal((s) => s + 1);
      if (typeof window !== 'undefined') {
        try {
          if (cleaned) {
            window.localStorage.setItem('skilcore_fingertip_brand_name', cleaned);
          } else {
            window.localStorage.removeItem('skilcore_fingertip_brand_name');
          }
        } catch {
          // Ignore storage quota errors
        }
      }
    },
    []
  );

  // Refs for ultra-smooth 60fps 3D continuous orbit around the female finger
  const orbitAngleRef = useRef<number>(0);
  const targetSnapAngleRef = useRef<number | null>(null);
  const hoverPauseRef = useRef<boolean>(false);
  const manualLockUntilRef = useRef<number>(0);
  const activeIndexRef = useRef<number>(0);
  const lastScrollBucketRef = useRef<number>(0);

  // Touch swipe tracking for mobile
  const touchStartXRef = useRef<number | null>(null);
  const touchStartYRef = useRef<number | null>(null);

  useEffect(() => {
    activeIndexRef.current = activeIndex;
  }, [activeIndex]);

  useEffect(() => {
    const handleResize = () => setIsCompactViewport(window.innerWidth < 540);
    window.addEventListener('resize', handleResize, { passive: true });
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  // Normalized cursor MotionValues shared with RealFemaleHandLayer for 3D cursor tracking
  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);

  /**
   * Computes shortest angular path so package `idx` rotates smoothly to the front of the finger
   */
  const snapPackageToFront = useCallback((idx: number, pauseMs = 3600) => {
    const normalized = ((idx % TOTAL_PACKAGES) + TOTAL_PACKAGES) % TOTAL_PACKAGES;
    const current = orbitAngleRef.current;
    // We want: current + normalized * STEP_RAD === 0 (mod 2PI) so angle = FRONT_ANGLE
    const desiredMod = ((-normalized * STEP_RAD) % (Math.PI * 2) + Math.PI * 2) % (Math.PI * 2);
    const curMod = ((current % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2);
    let delta = desiredMod - curMod;
    if (delta > Math.PI) delta -= Math.PI * 2;
    if (delta < -Math.PI) delta += Math.PI * 2;

    targetSnapAngleRef.current = current + delta;
    manualLockUntilRef.current = Date.now() + pauseMs;
    lastScrollBucketRef.current = normalized;
    activeIndexRef.current = normalized;
    setActiveIndex(normalized);
    setTapSignal((s) => s + 1);
  }, []);

  // Continuous 60fps 3D orbit engine around the female index finger!
  useEffect(() => {
    let rafId = 0;
    let lastTime = performance.now();

    const loop = (now: number) => {
      const dt = Math.min((now - lastTime) / 1000, 0.05);
      lastTime = now;

      let changed = false;

      if (targetSnapAngleRef.current !== null) {
        const diff = targetSnapAngleRef.current - orbitAngleRef.current;
        if (Math.abs(diff) < 0.0025) {
          orbitAngleRef.current = targetSnapAngleRef.current;
          targetSnapAngleRef.current = null;
        } else {
          orbitAngleRef.current += diff * (1 - Math.exp(-8.5 * dt));
        }
        changed = true;
      } else if (
        isSpinning &&
        !prefersReducedMotion &&
        !hoverPauseRef.current &&
        pose === 'point' &&
        now > manualLockUntilRef.current
      ) {
        // Continuous graceful clockwise revolution around her finger (~0.36 rad/s = ~17s full revolution)
        orbitAngleRef.current -= dt * 0.36;
        changed = true;
      }

      if (changed) {
        setOrbitPhase(orbitAngleRef.current);

        // Determine which package is currently closest to the front of her finger
        if (targetSnapAngleRef.current === null) {
          let bestIdx = 0;
          let bestSin = -2;
          for (let i = 0; i < TOTAL_PACKAGES; i++) {
            const a = FRONT_ANGLE + orbitAngleRef.current + i * STEP_RAD;
            const s = Math.sin(a);
            if (s > bestSin) {
              bestSin = s;
              bestIdx = i;
            }
          }
          if (bestIdx !== activeIndexRef.current) {
            activeIndexRef.current = bestIdx;
            lastScrollBucketRef.current = bestIdx;
            setActiveIndex(bestIdx);
            setTapSignal((v) => v + 1);
          }
        }
      }

      rafId = window.requestAnimationFrame(loop);
    };

    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [isSpinning, prefersReducedMotion, pose]);

  // Scroll-driven orbit progression across the desktop sticky runway
  const { scrollYProgress } = useScroll({
    target: sectionRef,
    offset: ['start start', 'end end'],
  });

  useEffect(() => {
    const unsubscribe = scrollYProgress.on('change', (latest) => {
      if (typeof window === 'undefined' || window.innerWidth < 1024) return;
      if (Date.now() < manualLockUntilRef.current) return;
      if (latest <= 0.015 || latest >= 0.985) return;
      const bucket = Math.min(
        TOTAL_PACKAGES - 1,
        Math.max(0, Math.floor(latest * TOTAL_PACKAGES))
      );
      if (bucket !== lastScrollBucketRef.current) {
        snapPackageToFront(bucket, 2200);
      }
    });
    return () => unsubscribe();
  }, [scrollYProgress, snapPackageToFront]);

  const handleNext = useCallback(
    () => snapPackageToFront(activeIndex + 1),
    [activeIndex, snapPackageToFront]
  );
  const handlePrev = useCallback(
    () => snapPackageToFront(activeIndex - 1),
    [activeIndex, snapPackageToFront]
  );

  const handleStageMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (prefersReducedMotion || !stageRef.current) return;
    const rect = stageRef.current.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
    mouseX.set(nx);
    mouseY.set(ny);
  };

  const handleStageMouseLeave = () => {
    mouseX.set(0);
    mouseY.set(0);
    setHoveredIndex(null);
    hoverPauseRef.current = false;
  };

  const handleTouchStart = (e: React.TouchEvent<HTMLDivElement>) => {
    if (e.touches.length !== 1) return;
    touchStartXRef.current = e.touches[0].clientX;
    touchStartYRef.current = e.touches[0].clientY;
  };

  const handleTouchEnd = (e: React.TouchEvent<HTMLDivElement>) => {
    if (touchStartXRef.current === null || touchStartYRef.current === null) return;
    const endX = e.changedTouches[0]?.clientX ?? touchStartXRef.current;
    const endY = e.changedTouches[0]?.clientY ?? touchStartYRef.current;
    const dx = endX - touchStartXRef.current;
    const dy = endY - touchStartYRef.current;
    touchStartXRef.current = null;
    touchStartYRef.current = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.15) {
      if (dx < 0) handleNext();
      else handlePrev();
    }
  };

  const activeService = ORBITAL_SERVICES[activeIndex];
  const ActiveIcon = activeService.icon;
  const isPinchMode = pose === 'pinch';

  // Orbital elliptical geometry centered directly around her extended index finger!
  const radiusX = isCompactViewport ? 148 : 228;
  const radiusY = isCompactViewport ? 56 : 74;
  // Subtle Saturn-like orbital tilt around her index finger
  const tiltSlope = isCompactViewport ? -14 : -24;

  return (
    <section
      id="orbital-showcase"
      ref={sectionRef}
      aria-label="Interactive Real Female Hand & 3D Orbital Package Showcase"
      onMouseMove={handleStageMouseMove}
      onMouseLeave={handleStageMouseLeave}
      className="theme-preserve-dark relative scroll-mt-20 border-y border-[#c99b2e]/35 bg-[#0b0816] lg:min-h-[215vh]"
    >
      {/* Sticky Full-Viewport Interactive Stage on Desktop */}
      <div
        ref={stageRef}
        className="relative lg:sticky lg:top-0 lg:min-h-screen flex items-center overflow-hidden py-16 sm:py-20 lg:py-24"
      >
        {/* 1. Cosmic Obsidian & Royal Indigo-Gold Backdrop */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              'radial-gradient(ellipse 72% 68% at 68% 46%, rgba(124, 58, 237, 0.36) 0%, rgba(56, 32, 92, 0.38) 38%, rgba(16, 13, 24, 0.96) 78%, #090807 100%)',
          }}
        />

        {/* Subtle Obsidian edge frame */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-16 bg-gradient-to-b from-[#090807]/75 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-16 bg-gradient-to-t from-[#090807]/75 to-transparent"
        />

        {/* 2. Volumetric Starburst Light Rays radiating from behind her fingertip */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute left-[65%] top-[44%] -translate-x-1/2 -translate-y-1/2 h-[980px] w-[980px] rounded-full transition-opacity duration-700 ${
            isPinchMode ? 'opacity-22' : 'opacity-52'
          } ${prefersReducedMotion ? '' : 'orbital-volumetric-rays'}`}
          style={{
            background:
              'repeating-conic-gradient(from 4deg, rgba(255,255,255,0.22) 0deg 6deg, transparent 6deg 26deg, rgba(216,180,254,0.18) 26deg 31deg, transparent 31deg 52deg)',
            maskImage:
              'radial-gradient(circle, rgba(0,0,0,0.95) 8%, rgba(0,0,0,0.45) 40%, transparent 72%)',
            WebkitMaskImage:
              'radial-gradient(circle, rgba(0,0,0,0.95) 8%, rgba(0,0,0,0.45) 40%, transparent 72%)',
          }}
        />

        {/* Dynamic Accent Glow behind the Hand & Orbiting Packages */}
        <motion.div
          aria-hidden="true"
          animate={{ opacity: prefersReducedMotion ? 0.42 : [0.34, 0.54, 0.34] }}
          transition={{ duration: 5.5, repeat: Infinity, ease: 'easeInOut' }}
          className="pointer-events-none absolute left-[65%] top-[42%] -translate-x-1/2 -translate-y-1/2 h-[560px] w-[560px] rounded-full blur-3xl"
          style={{
            background: `radial-gradient(circle, ${activeService.accentGlow} 0%, rgba(139, 92, 246, 0.28) 45%, transparent 74%)`,
          }}
        />

        {/* 3. Animated Constellation Network */}
        <svg
          aria-hidden="true"
          viewBox="0 0 100 100"
          preserveAspectRatio="none"
          className="pointer-events-none absolute inset-0 h-full w-full opacity-55"
        >
          {CONSTELLATION_EDGES.map(([a, b], i) => {
            const s1 = CONSTELLATION_STARS[a];
            const s2 = CONSTELLATION_STARS[b];
            return (
              <line
                key={i}
                x1={s1.x}
                y1={s1.y}
                x2={s2.x}
                y2={s2.y}
                stroke="rgba(221, 214, 254, 0.22)"
                strokeWidth="0.13"
              />
            );
          })}
          {CONSTELLATION_STARS.map((star, idx) => (
            <circle
              key={idx}
              cx={star.x}
              cy={star.y}
              r={star.r * 0.16}
              fill={idx % 4 === 0 ? '#fef08a' : '#f5f3ff'}
              className={prefersReducedMotion ? '' : 'orbital-star-twinkle'}
              style={{
                animationDelay: star.delay,
                animationDuration: star.dur,
              }}
            />
          ))}
        </svg>

        {/* 4. Translucent Floating Bokeh Light Orbs */}
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 transition-opacity duration-700 ${
            isPinchMode ? 'opacity-90' : 'opacity-35'
          }`}
        >
          {BOKEH_ORBS.map((orb, idx) => (
            <div
              key={idx}
              className={`absolute rounded-full backdrop-blur-[2px] ${
                prefersReducedMotion ? '' : 'orbital-node-float'
              }`}
              style={{
                top: orb.top,
                left: orb.left,
                width: `${orb.size}px`,
                height: `${orb.size}px`,
                background: `radial-gradient(circle at 35% 35%, ${orb.bg}, transparent 75%)`,
                border: `1px solid ${orb.border}`,
                animationDelay: orb.delay,
              }}
            />
          ))}
        </div>

        {/* Main Content Grid */}
        <div className="relative z-10 mx-auto w-full max-w-7xl px-4 sm:px-6">
          {/* Top Subtle Controls Row */}
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 text-xs text-violet-200/80">
              <span>{isBn ? 'আমরা যা তৈরি করি' : 'What we build'}</span>
              <span aria-hidden="true" className="text-violet-300/40">·</span>
              <span className="font-mono font-semibold tabular-nums text-white">
                {activeService.indexLabel}
              </span>
              <span aria-hidden="true" className="hidden sm:inline text-violet-300/40">·</span>
              <span className="hidden sm:inline text-violet-200/65">
                Packages orbit around her finger · Hover to inspect · Click to select
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {/* Inline Fingertip Company Name Customizer */}
              {editingBrand ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    saveCustomBrandName(brandDraft);
                  }}
                  className="inline-flex items-center gap-1 rounded-xl border border-amber-300/60 bg-slate-950/75 px-2 py-1 backdrop-blur-md"
                >
                  <input
                    type="text"
                    value={brandDraft}
                    onChange={(e) => setBrandDraft(e.target.value)}
                    maxLength={32}
                    autoFocus
                    placeholder="Your Company Name"
                    aria-label="Company name displayed at fingertip"
                    className="w-32 sm:w-40 bg-transparent px-1.5 text-[11px] font-semibold text-white placeholder:text-slate-400 focus:outline-none"
                  />
                  <button
                    type="submit"
                    aria-label="Save company name"
                    className="flex h-6 w-6 items-center justify-center rounded-lg bg-amber-400 text-slate-950 hover:bg-amber-300 transition cursor-pointer"
                  >
                    <Check className="h-3.5 w-3.5" />
                  </button>
                </form>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setBrandDraft(displayedCompanyName);
                    setEditingBrand(true);
                  }}
                  title="Change the company name shown on her fingertip"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300/35 bg-slate-950/50 px-3 py-1.5 text-[11px] font-semibold text-amber-200 backdrop-blur-md hover:border-amber-300/75 hover:text-white transition whitespace-nowrap cursor-pointer"
                >
                  <Pencil className="h-3 w-3 text-amber-300" />
                  <span className="max-w-[130px] truncate">{displayedCompanyName}</span>
                </button>
              )}

              {/* Orbit Rotation Play/Pause Toggle */}
              {!isPinchMode && (
                <button
                  type="button"
                  onClick={() => setIsSpinning((prev) => !prev)}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-white/15 bg-slate-950/45 px-3 py-1.5 text-[11px] font-semibold text-violet-100 backdrop-blur-md hover:border-white/35 hover:text-white transition whitespace-nowrap cursor-pointer"
                >
                  {isSpinning ? <Pause className="h-3.5 w-3.5 text-amber-300" /> : <Play className="h-3.5 w-3.5 text-emerald-300" />}
                  <span>{isSpinning ? 'Orbiting' : 'Paused'}</span>
                </button>
              )}

              {/* Hand Pose Switch: Finger Orbit vs Pinch Spotlight */}
              <div
                className="inline-flex items-center gap-1 rounded-xl border border-white/15 bg-slate-950/45 p-1 backdrop-blur-md"
                role="group"
                aria-label="Hand pose mode"
              >
                <button
                  type="button"
                  onClick={() => {
                    setPose('point');
                    setTapSignal((s) => s + 1);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition whitespace-nowrap cursor-pointer ${
                    !isPinchMode
                      ? 'bg-white/92 text-slate-950 shadow-sm'
                      : 'text-violet-100/75 hover:text-white'
                  }`}
                >
                  <Orbit className="h-3.5 w-3.5" />
                  <span>Finger Orbit</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setPose('pinch');
                    setTapSignal((s) => s + 1);
                  }}
                  className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[11px] font-semibold transition whitespace-nowrap cursor-pointer ${
                    isPinchMode
                      ? 'bg-white/92 text-slate-950 shadow-sm'
                      : 'text-violet-100/75 hover:text-white'
                  }`}
                >
                  <Hand className="h-3.5 w-3.5" />
                  <span>Pinch Card</span>
                </button>
              </div>

              <div className="inline-flex items-center gap-1">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="Previous ISP package"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-slate-950/45 text-white/85 backdrop-blur-md hover:border-white/40 hover:text-white transition cursor-pointer"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="Next ISP package"
                  className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-slate-950/45 text-white/85 backdrop-blur-md hover:border-white/40 hover:text-white transition cursor-pointer"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>
            </div>
          </div>

          {/* SPLIT-SCREEN LAYOUT */}
          <div className="grid gap-10 lg:grid-cols-12 lg:items-center">
            {/* LEFT COLUMN: Editorial Dynamic Package Spotlight */}
            <div className="lg:col-span-5 space-y-6">
              <AnimatePresence mode="wait">
                <motion.div
                  key={activeService.id}
                  initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -12 }}
                  transition={{ type: 'spring', stiffness: 300, damping: 28 }}
                  className="space-y-6"
                >
                  <div className="space-y-3">
                    <div className="flex items-center gap-2 text-xs font-medium">
                      <span className={activeService.accentText}>{activeService.category}</span>
                      <span aria-hidden="true" className="text-violet-300/40">/</span>
                      <span className="text-violet-200/75">{vendorCompany} Suite</span>
                    </div>

                    <h2
                      className="font-semibold tracking-tight text-white leading-[1.08]"
                      style={{
                        fontSize: 'clamp(2rem, 3.6vw, 3.15rem)',
                        textWrap: 'balance',
                      }}
                    >
                      {activeService.headline}
                    </h2>

                    <p className="max-w-lg text-sm sm:text-base leading-relaxed text-violet-100/80">
                      {activeService.description}
                    </p>
                  </div>

                  {/* Clean 2x2 Grid of 4 Deliverables with Glowing Checkmarks */}
                  <div className="grid gap-x-5 gap-y-3 sm:grid-cols-2 border-y border-white/12 py-4">
                    {activeService.deliverables.map((item, i) => (
                      <motion.div
                        key={item}
                        initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, x: -8 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          delay: prefersReducedMotion ? 0 : 0.04 + i * 0.045,
                          duration: 0.25,
                        }}
                        className="flex items-start gap-2.5 text-xs sm:text-[13px] text-white/90"
                      >
                        <span
                          className="mt-0.5 flex h-4.5 w-4.5 shrink-0 items-center justify-center rounded-full border"
                          style={{
                            borderColor: `${activeService.accentHex}88`,
                            backgroundColor: activeService.accentSoftBg,
                            boxShadow: `0 0 12px ${activeService.accentGlow}`,
                          }}
                        >
                          <svg
                            viewBox="0 0 16 16"
                            fill="none"
                            aria-hidden="true"
                            className="h-2.5 w-2.5"
                            style={{ color: activeService.accentHex }}
                          >
                            <path
                              d="M3.2 8.4L6.4 11.4L12.8 4.8"
                              stroke="currentColor"
                              strokeWidth="2.2"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                        </span>
                        <span className="leading-snug">{item}</span>
                      </motion.div>
                    ))}
                  </div>

                  {/* Clean 2-Column Deployment & Pricing Pair */}
                  <div className="grid grid-cols-2 gap-6">
                    <div>
                      <div className="text-[11px] font-medium text-violet-200/65">Deployment</div>
                      <div className="mt-0.5 font-mono text-base sm:text-lg font-bold tabular-nums text-white">
                        {activeService.timeline}
                      </div>
                    </div>
                    <div>
                      <div className="text-[11px] font-medium text-violet-200/65">From</div>
                      <div className="mt-0.5 font-mono text-base sm:text-lg font-bold tabular-nums text-white">
                        {activeService.startingPrice}
                      </div>
                      <div className="text-[11px] text-violet-200/70">
                        {activeService.pricingNote}
                      </div>
                    </div>
                  </div>

                  {/* Primary & Secondary Actions */}
                  <div className="flex flex-wrap items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={() =>
                        onSelectService(activeService.demoService, activeService.prefillNote)
                      }
                      className="group inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-xs sm:text-sm font-bold text-slate-950 shadow-[0_12px_32px_-8px_rgba(245,158,11,0.65)] hover:bg-amber-300 transition whitespace-nowrap cursor-pointer"
                    >
                      <span>Launch Live Preview / Select Module</span>
                      <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
                    </button>

                    {onJumpToPricing && (
                      <button
                        type="button"
                        onClick={onJumpToPricing}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-white/20 bg-white/[0.06] px-4 py-3 text-xs sm:text-sm font-semibold text-white/90 backdrop-blur-md hover:border-white/40 hover:bg-white/12 transition whitespace-nowrap cursor-pointer"
                      >
                        <span>Compare Plans</span>
                      </button>
                    )}
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>

            {/* RIGHT COLUMN: Real Photorealistic Female Hand + 6 Packages Orbiting IN 3D Around Her Index Finger! */}
            <div
              onTouchStart={handleTouchStart}
              onTouchEnd={handleTouchEnd}
              className="lg:col-span-7 relative flex flex-col items-center justify-center select-none"
              style={{ perspective: '1300px' }}
            >
              <div className="relative w-full max-w-[660px] h-[510px] sm:h-[560px] flex items-end justify-center">
                {/* BACK HALF OF LUMINOUS 3D ORBIT RING (z-index: 8 — passes BEHIND her real finger!) */}
                {!isPinchMode && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 560 220"
                    className="pointer-events-none absolute left-1/2 top-[34%] -translate-x-1/2 -translate-y-1/2 w-[94%] max-w-[560px] z-[8] overflow-visible"
                  >
                    <defs>
                      <linearGradient id="orbitBackGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="rgba(255,255,255,0.08)" />
                        <stop offset="50%" stopColor={activeService.accentHex} stopOpacity="0.45" />
                        <stop offset="100%" stopColor="rgba(255,255,255,0.08)" />
                      </linearGradient>
                    </defs>
                    {/* Upper/Back arc of the tilted ellipse */}
                    <path
                      d="M 48 124 A 232 76 -6 0 1 512 96"
                      fill="none"
                      stroke="url(#orbitBackGrad)"
                      strokeWidth="1.6"
                      strokeDasharray="5 6"
                    />
                  </svg>
                )}

                {/* REAL PHOTOREALISTIC FEMALE HAND LAYER (z-index: 20 — packages literally orbit BEHIND z:10–18 & IN FRONT z:24–36 of her finger!) */}
                <div className="pointer-events-none absolute inset-x-0 bottom-[-12px] top-[34px] z-20">
                  <RealFemaleHandLayer
                    pose={pose}
                    companyName={displayedCompanyName}
                    accentHex={activeService.accentHex}
                    accentGlow={activeService.accentGlow}
                    tapSignal={tapSignal}
                    mouseX={mouseX}
                    mouseY={mouseY}
                    reducedMotion={Boolean(prefersReducedMotion)}
                  />
                </div>

                {/* FRONT HALF OF LUMINOUS 3D ORBIT RING (z-index: 22 — wraps IN FRONT OF her real finger!) */}
                {!isPinchMode && (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 560 220"
                    className="pointer-events-none absolute left-1/2 top-[34%] -translate-x-1/2 -translate-y-1/2 w-[94%] max-w-[560px] z-[22] overflow-visible"
                  >
                    <defs>
                      <linearGradient id="orbitFrontGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="rgba(255,255,255,0.22)" />
                        <stop offset="50%" stopColor="#ffffff" stopOpacity="0.82" />
                        <stop offset="100%" stopColor="rgba(255,255,255,0.22)" />
                      </linearGradient>
                    </defs>
                    {/* Lower/Front arc of the tilted ellipse passing in front of her finger */}
                    <path
                      d="M 512 96 A 232 76 -6 0 1 48 124"
                      fill="none"
                      stroke="url(#orbitFrontGrad)"
                      strokeWidth="1.8"
                      style={{
                        filter: `drop-shadow(0 0 10px ${activeService.accentGlow})`,
                      }}
                    />
                  </svg>
                )}

                {/* TRUE 3D ORBITING PACKAGE TILES REVOLVING AROUND HER EXTENDED INDEX FINGER! */}
                {!isPinchMode &&
                  ORBITAL_SERVICES.map((item, idx) => {
                    const angle = FRONT_ANGLE + orbitPhase + idx * STEP_RAD;
                    const cosA = Math.cos(angle);
                    const sinA = Math.sin(angle);

                    const x = cosA * radiusX;
                    const y = sinA * radiusY + cosA * tiltSlope;
                    // depth: 0 = farthest behind her finger, 1 = closest in front of her finger
                    const depth = (sinA + 1) / 2;
                    const isFrontOfFinger = sinA >= -0.05;
                    const isActive = idx === activeIndex;
                    const isHovered = hoveredIndex === idx;

                    const scale = isHovered
                      ? 1.18
                      : isActive
                        ? 1.1
                        : 0.72 + depth * 0.34;
                    const opacity = isHovered
                      ? 1
                      : isActive
                        ? 1
                        : 0.62 + depth * 0.36;
                    // True 3D depth interleaving relative to the hand's z-index: 20!
                    const zIndex = isHovered
                      ? 42
                      : isFrontOfFinger
                        ? 25 + Math.round(depth * 12)
                        : 9 + Math.round(depth * 8);

                    const NodeIcon = item.icon;

                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => snapPackageToFront(idx, 5000)}
                        onMouseEnter={() => {
                          setHoveredIndex(idx);
                          hoverPauseRef.current = true;
                        }}
                        onMouseLeave={() => {
                          setHoveredIndex(null);
                          hoverPauseRef.current = false;
                        }}
                        aria-label={`Select ${item.headline} package`}
                        aria-pressed={isActive}
                        style={{
                          position: 'absolute',
                          left: '50%',
                          top: '34%',
                          marginLeft: '-52px',
                          marginTop: '-48px',
                          zIndex,
                          opacity,
                          transform: `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0) scale(${scale.toFixed(3)})`,
                          willChange: 'transform, opacity',
                        }}
                        className="group cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300 rounded-[22px] transition-shadow duration-200"
                      >
                        <div
                          className="relative flex h-[96px] w-[104px] flex-col items-center justify-center rounded-[22px] border backdrop-blur-xl px-2"
                          style={{
                            background: isActive
                              ? 'linear-gradient(148deg, rgba(255,255,255,0.28) 0%, rgba(46,24,90,0.72) 52%, rgba(16,10,38,0.88) 100%)'
                              : 'linear-gradient(148deg, rgba(255,255,255,0.18) 0%, rgba(30,20,64,0.58) 58%, rgba(15,10,36,0.78) 100%)',
                            borderColor:
                              isActive || isHovered
                                ? item.accentHex
                                : 'rgba(255,255,255,0.34)',
                            borderWidth: isActive ? '2px' : '1px',
                            boxShadow:
                              isActive || isHovered
                                ? `0 22px 42px -12px rgba(6,3,20,0.92), 0 0 34px ${item.accentGlow}, inset 0 1px 2px rgba(255,255,255,0.68)`
                                : '0 14px 28px -12px rgba(6,3,20,0.82), inset 0 1px 1px rgba(255,255,255,0.42)',
                          }}
                        >
                          {/* Specular top glass highlight */}
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute inset-[2px] rounded-[19px] bg-gradient-to-b from-white/25 via-transparent to-transparent"
                          />
                          <div
                            className="relative flex h-9 w-9 items-center justify-center rounded-xl border border-white/25"
                            style={{
                              backgroundColor: isActive
                                ? item.accentSoftBg
                                : 'rgba(255,255,255,0.09)',
                            }}
                          >
                            <NodeIcon
                              className={`h-4.5 w-4.5 ${
                                isActive || isHovered ? item.accentText : 'text-white/95'
                              }`}
                            />
                          </div>
                          <span className="relative mt-1.5 w-full truncate text-center text-[10px] font-bold text-white leading-tight">
                            {item.shortTitle}
                          </span>
                          <span
                            className={`relative mt-0.5 font-mono text-[9px] font-semibold tabular-nums ${
                              isActive ? item.accentText : 'text-violet-200/80'
                            }`}
                          >
                            {item.orbitPriceBadge}
                          </span>
                        </div>
                      </button>
                    );
                  })}

                {/* PINCH SPOTLIGHT MODE: Glowing Frosted Glass Hero Card Held Right Between Her Real Thumb & Index Finger (Ref Screenshot 2!) */}
                {isPinchMode && (
                  <motion.div
                    initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.9, x: 30 }}
                    animate={{ opacity: 1, scale: 1, x: isCompactViewport ? 22 : 76, y: -158 }}
                    transition={{ type: 'spring', stiffness: 210, damping: 24 }}
                    onClick={() => setPose('point')}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' || e.key === ' ') {
                        e.preventDefault();
                        setPose('point');
                      }
                    }}
                    aria-label="Return to finger orbit view"
                    className="relative z-30 w-[264px] sm:w-[306px] cursor-pointer rounded-[28px] focus:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                  >
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activeService.id}
                        initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, scale: 0.94 }}
                        animate={{ opacity: 1, scale: 1 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, scale: 0.95 }}
                        transition={{ type: 'spring', stiffness: 280, damping: 24 }}
                        className="relative overflow-hidden rounded-[28px] border-2 p-4 sm:p-5 backdrop-blur-2xl"
                        style={{
                          background:
                            'linear-gradient(150deg, rgba(255,255,255,0.24) 0%, rgba(44,24,84,0.68) 44%, rgba(16,10,38,0.88) 100%)',
                          borderColor: 'rgba(255, 255, 255, 0.78)',
                          boxShadow: `0 28px 60px -16px rgba(6, 3, 20, 0.92), 0 0 48px -2px ${activeService.accentGlow}, 0 0 20px rgba(255,255,255,0.38), inset 0 1px 2px rgba(255,255,255,0.68)`,
                        }}
                      >
                        <div className="flex items-center justify-between gap-2 border-b border-white/15 pb-3">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-white/30"
                              style={{ backgroundColor: activeService.accentSoftBg }}
                            >
                              <ActiveIcon className={`h-4.5 w-4.5 ${activeService.accentText}`} />
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-xs sm:text-sm font-bold text-white">
                                {activeService.previewHeader}
                              </div>
                              <div className="truncate font-mono text-[10px] text-violet-200/80">
                                {activeService.previewBadge}
                              </div>
                            </div>
                          </div>
                          <Radio className={`h-4 w-4 shrink-0 ${activeService.accentText}`} />
                        </div>

                        <div className="mt-3 flex items-baseline justify-between gap-2">
                          <div>
                            <div className="font-mono text-2xl sm:text-3xl font-bold tabular-nums text-white tracking-tight">
                              {activeService.heroMetricValue}
                            </div>
                            <div className="text-[11px] text-violet-100/75">
                              {activeService.heroMetricLabel}
                            </div>
                          </div>
                          <span className="font-mono text-[10px] text-white/80 border border-white/25 rounded-lg px-2 py-0.5 bg-white/10">
                            Click to Orbit
                          </span>
                        </div>

                        <div className="mt-3 grid grid-cols-3 gap-1.5">
                          {activeService.metrics.map((m) => (
                            <div
                              key={m.label}
                              className="rounded-xl border border-white/15 bg-slate-950/50 px-2 py-2"
                            >
                              <div className="truncate text-[9px] text-violet-200/70">{m.label}</div>
                              <div className="mt-0.5 truncate font-mono text-xs font-bold tabular-nums text-white">
                                {m.value}
                              </div>
                              <div className={`truncate font-mono text-[9px] ${activeService.accentText}`}>
                                {m.delta}
                              </div>
                            </div>
                          ))}
                        </div>

                        <div className="mt-2.5 space-y-1.5">
                          {activeService.liveRows.map((row) => (
                            <div
                              key={row.primary}
                              className="flex items-center justify-between gap-2 rounded-xl border border-white/12 bg-slate-950/55 px-2.5 py-1.5 text-[11px]"
                            >
                              <div className="min-w-0">
                                <div className="truncate font-medium text-white/95">{row.primary}</div>
                                <div className="truncate font-mono text-[10px] text-violet-200/70">
                                  {row.secondary}
                                </div>
                              </div>
                              <span
                                className={`shrink-0 font-mono text-[10px] font-semibold ${
                                  row.tone === 'emerald'
                                    ? 'text-emerald-300'
                                    : row.tone === 'cyan'
                                      ? 'text-cyan-300'
                                      : row.tone === 'violet'
                                        ? 'text-purple-200'
                                        : 'text-amber-300'
                                }`}
                              >
                                {row.state}
                              </span>
                            </div>
                          ))}
                        </div>
                      </motion.div>
                    </AnimatePresence>
                  </motion.div>
                )}

                {/* COMPACT LIVE TELEMETRY DOCK IN FINGER-ORBIT MODE (Docked cleanly at bottom so the orbiting ring around her finger stays 100% unobstructed!) */}
                {!isPinchMode && (
                  <div className="absolute inset-x-2 sm:inset-x-6 bottom-0 z-30">
                    <AnimatePresence mode="wait">
                      <motion.div
                        key={`dock-${activeService.id}`}
                        initial={prefersReducedMotion ? { opacity: 1 } : { opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
                        transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
                        onClick={() => setPose('pinch')}
                        role="button"
                        tabIndex={0}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            setPose('pinch');
                          }
                        }}
                        className="rounded-2xl border bg-slate-950/72 px-4 py-3 backdrop-blur-2xl cursor-pointer transition hover:bg-slate-950/82"
                        style={{
                          borderColor: `${activeService.accentHex}75`,
                          boxShadow: `0 18px 42px -14px rgba(4, 2, 16, 0.92), 0 0 28px -8px ${activeService.accentGlow}, inset 0 1px 0 rgba(255,255,255,0.18)`,
                        }}
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2.5 min-w-0">
                            <div
                              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-white/20"
                              style={{ backgroundColor: activeService.accentSoftBg }}
                            >
                              <ActiveIcon className={`h-4 w-4 ${activeService.accentText}`} />
                            </div>
                            <div className="min-w-0">
                              <div className="truncate text-xs font-bold text-white">
                                {activeService.previewHeader}
                              </div>
                              <div className="truncate font-mono text-[10px] text-violet-200/75">
                                {activeService.previewBadge} · {activeService.liveRows[0].primary}
                              </div>
                            </div>
                          </div>

                          <div className="flex items-center gap-3">
                            {activeService.metrics.slice(0, 2).map((m) => (
                              <div key={m.label} className="hidden sm:block text-right">
                                <div className="font-mono text-xs font-bold tabular-nums text-white">
                                  {m.value}
                                </div>
                                <div className={`font-mono text-[9px] ${activeService.accentText}`}>
                                  {m.label}
                                </div>
                              </div>
                            ))}
                            <span className="font-mono text-[10px] font-semibold text-white/85 border border-white/20 rounded-lg px-2 py-1 bg-white/10 whitespace-nowrap">
                              Pinch Inspect
                            </span>
                          </div>
                        </div>
                      </motion.div>
                    </AnimatePresence>
                  </div>
                )}
              </div>

              {/* Mobile Swipe Guidance */}
              <div className="mt-3 flex items-center justify-center gap-2 text-[11px] text-violet-200/70 lg:hidden">
                <Layers className="h-3.5 w-3.5 text-amber-300" />
                <span>Swipe left or right to spin packages around her finger</span>
              </div>
            </div>
          </div>

          {/* BOTTOM MINIMALIST NUMBERED PROGRESS TRACK (01  02  03  04  05  06) */}
          <div className="mt-8 pt-2">
            <div className="grid grid-cols-6 gap-2 sm:gap-4 max-w-2xl">
              {ORBITAL_SERVICES.map((srv, idx) => {
                const isActive = idx === activeIndex;
                return (
                  <button
                    key={srv.id}
                    type="button"
                    onClick={() => snapPackageToFront(idx, 5000)}
                    aria-label={`Rotate orbit to ${srv.headline}`}
                    className="group text-left focus:outline-none cursor-pointer"
                  >
                    <div className="flex items-baseline justify-between gap-1 pb-2">
                      <span
                        className={`font-mono text-xs font-semibold tabular-nums transition-colors ${
                          isActive
                            ? 'text-white'
                            : 'text-violet-200/45 group-hover:text-violet-100/85'
                        }`}
                      >
                        {srv.num}
                      </span>
                      <span
                        className={`hidden sm:inline truncate text-[10px] transition-colors ${
                          isActive
                            ? 'text-violet-100/90'
                            : 'text-violet-200/35 group-hover:text-violet-200/70'
                        }`}
                      >
                        {srv.shortTitle.split(' ')[0]}
                      </span>
                    </div>
                    <div className="h-[2px] w-full overflow-hidden bg-white/15">
                      <motion.div
                        initial={false}
                        animate={{
                          scaleX: isActive ? 1 : idx < activeIndex ? 0.25 : 0,
                        }}
                        transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
                        style={{
                          transformOrigin: 'left center',
                          backgroundColor: isActive ? '#ffffff' : 'rgba(255,255,255,0.45)',
                          boxShadow: isActive ? `0 0 10px ${srv.accentHex}` : undefined,
                        }}
                        className="h-full w-full"
                      />
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

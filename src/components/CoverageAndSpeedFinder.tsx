import React, { useMemo, useState } from 'react';
import { motion } from 'motion/react';
import {
  ArrowRight,
  Building2,
  CheckCircle2,
  Gauge,
  Home,
  MapPin,
  Network,
  Radio,
  Search,
  ShieldCheck,
  Wifi,
  Zap,
} from 'lucide-react';
import type { DemoServiceInterest, PublicLocale } from '../types';

interface CoverageZoneInfo {
  id: string;
  areaName: string;
  city: string;
  popCode: string;
  readiness: 'XGS-PON + GPON Live' | 'GPON FTTH Live' | 'Corporate DIA + FTTH';
  fiberDistanceKm: string;
  bdixBoost: string;
  avgPingMs: number;
  splitterDensity: string;
  installEta: string;
}

const COVERAGE_ZONES: CoverageZoneInfo[] = [
  {
    id: 'gulshan-banani',
    areaName: 'Gulshan 1 & 2 · Banani · Baridhara',
    city: 'Dhaka North',
    popCode: 'DHK-GUL-POP01',
    readiness: 'XGS-PON + GPON Live',
    fiberDistanceKm: '0.4 – 1.8 km core ring',
    bdixBoost: 'Up to 1000 Mbps Local',
    avgPingMs: 1,
    splitterDensity: '1:8 Optical Ratio',
    installEta: 'Same-Day (4–6 hrs)',
  },
  {
    id: 'mirpur',
    areaName: 'Mirpur 1, 2, 6, 10, 11, 12 & DOHS',
    city: 'Dhaka North',
    popCode: 'DHK-MIR-POP04',
    readiness: 'GPON FTTH Live',
    fiberDistanceKm: '0.3 – 2.1 km ring',
    bdixBoost: 'Up to 500 Mbps Local',
    avgPingMs: 2,
    splitterDensity: '1:16 Optical Ratio',
    installEta: 'Within 24 Hours',
  },
  {
    id: 'uttara',
    areaName: 'Uttara Sectors 1–14 & Diabari',
    city: 'Dhaka North',
    popCode: 'DHK-UTT-POP02',
    readiness: 'XGS-PON + GPON Live',
    fiberDistanceKm: '0.6 – 2.4 km ring',
    bdixBoost: 'Up to 800 Mbps Local',
    avgPingMs: 2,
    splitterDensity: '1:8 & 1:16 Splitters',
    installEta: 'Within 12–24 Hours',
  },
  {
    id: 'dhanmondi',
    areaName: 'Dhanmondi · Lalmatia · Kalabagan',
    city: 'Dhaka South',
    popCode: 'DHK-DHN-POP03',
    readiness: 'Corporate DIA + FTTH',
    fiberDistanceKm: '0.5 – 1.9 km ring',
    bdixBoost: 'Up to 1000 Mbps Local',
    avgPingMs: 1,
    splitterDensity: '1:8 Dual-Path Core',
    installEta: 'Same-Day Dispatch',
  },
  {
    id: 'motijheel',
    areaName: 'Motijheel · Karwan Bazar · Tejgaon',
    city: 'Dhaka Commercial',
    popCode: 'DHK-MJL-BGP01',
    readiness: 'Corporate DIA + FTTH',
    fiberDistanceKm: '0.2 – 1.4 km redundant',
    bdixBoost: '10G Direct Peering Ready',
    avgPingMs: 1,
    splitterDensity: 'Dedicated 1:1 & 1:4',
    installEta: 'Survey in 3 Hours',
  },
  {
    id: 'narayanganj',
    areaName: 'Narayanganj Chasara · Fatullah',
    city: 'Greater Dhaka',
    popCode: 'NRG-CHS-POP01',
    readiness: 'GPON FTTH Live',
    fiberDistanceKm: '0.8 – 3.0 km ring',
    bdixBoost: 'Up to 400 Mbps Local',
    avgPingMs: 3,
    splitterDensity: '1:16 Optical Ratio',
    installEta: 'Within 24 Hours',
  },
  {
    id: 'chattogram',
    areaName: 'Chattogram Agrabad · Nasirabad · GEC',
    city: 'Chattogram',
    popCode: 'CTG-AGR-POP01',
    readiness: 'XGS-PON + GPON Live',
    fiberDistanceKm: '0.5 – 2.2 km core',
    bdixBoost: 'Up to 600 Mbps Local',
    avgPingMs: 2,
    splitterDensity: '1:8 & 1:16 Splitters',
    installEta: 'Within 24 Hours',
  },
  {
    id: 'sylhet',
    areaName: 'Sylhet Zindabazar · Shahjalal Upashahar',
    city: 'Sylhet',
    popCode: 'SYL-ZND-POP01',
    readiness: 'GPON FTTH Live',
    fiberDistanceKm: '0.7 – 2.8 km ring',
    bdixBoost: 'Up to 400 Mbps Local',
    avgPingMs: 3,
    splitterDensity: '1:16 Optical Ratio',
    installEta: 'Within 24–36 Hours',
  },
];

const SPEED_TIERS_HOME = [
  { mbps: 25, monthlyBdt: 750, name: 'Bronze Stream 25', devices: '4–6 Devices', bdix: '150 Mbps' },
  { mbps: 50, monthlyBdt: 1100, name: 'Silver Family 50', devices: '8–12 Devices', bdix: '300 Mbps' },
  { mbps: 100, monthlyBdt: 1650, name: 'Gold 4K Fiber 100', devices: '15–20 Devices', bdix: '500 Mbps' },
  { mbps: 200, monthlyBdt: 2700, name: 'Platinum Studio 200', devices: '25+ Devices', bdix: '800 Mbps' },
  { mbps: 350, monthlyBdt: 4200, name: 'Obsidian Pro 350', devices: '40+ Devices', bdix: '1000 Mbps' },
  { mbps: 500, monthlyBdt: 5800, name: 'Ultra XGS-PON 500', devices: '60+ Devices', bdix: '1000 Mbps' },
];

const SPEED_TIERS_CORP = [
  { mbps: 25, monthlyBdt: 4500, name: 'DIA Startup 25 (1:1)', devices: '15–25 Workstations', bdix: '200 Mbps' },
  { mbps: 50, monthlyBdt: 8200, name: 'DIA Office 50 (1:1)', devices: '35–50 Workstations', bdix: '500 Mbps' },
  { mbps: 100, monthlyBdt: 14800, name: 'DIA Enterprise 100', devices: '80–120 Staff + VPN', bdix: '1000 Mbps' },
  { mbps: 200, monthlyBdt: 26500, name: 'BGP Dual-Homed 200', devices: '150–250 Staff + /29 IP', bdix: '2000 Mbps' },
  { mbps: 350, monthlyBdt: 42000, name: 'Dedicated Core 350', devices: '300+ Staff + Dual Path', bdix: '3500 Mbps' },
  { mbps: 500, monthlyBdt: 56000, name: 'Carrier Spine 500', devices: '500+ Staff + BGP + SLA', bdix: '5000 Mbps' },
];

interface CoverageAndSpeedFinderProps {
  locale?: PublicLocale;
  onRequestAction: (service: DemoServiceInterest, prefillNote: string) => void;
}

export const CoverageAndSpeedFinder: React.FC<CoverageAndSpeedFinderProps> = ({
  locale = 'en',
  onRequestAction,
}) => {
  const isBn = locale === 'bn';
  const [zoneQuery, setZoneQuery] = useState('');
  const [selectedZoneId, setSelectedZoneId] = useState<string>(COVERAGE_ZONES[0].id);

  const [segment, setSegment] = useState<'home' | 'corporate'>('home');
  const [tierIndex, setTierIndex] = useState<number>(2); // 100 Mbps default
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'quarterly' | 'annual'>('monthly');

  const filteredZones = useMemo(() => {
    const q = zoneQuery.trim().toLowerCase();
    if (!q) return COVERAGE_ZONES;
    return COVERAGE_ZONES.filter(
      (z) =>
        z.areaName.toLowerCase().includes(q) ||
        z.city.toLowerCase().includes(q) ||
        z.popCode.toLowerCase().includes(q)
    );
  }, [zoneQuery]);

  const activeZone =
    COVERAGE_ZONES.find((z) => z.id === selectedZoneId) ||
    filteredZones[0] ||
    COVERAGE_ZONES[0];

  const activeTiers = segment === 'home' ? SPEED_TIERS_HOME : SPEED_TIERS_CORP;
  const activeTier = activeTiers[tierIndex] || activeTiers[0];
  const discountRate = billingCycle === 'annual' ? 0.17 : billingCycle === 'quarterly' ? 0.1 : 0;
  const effectiveMonthly = Math.round(activeTier.monthlyBdt * (1 - discountRate));
  const annualSavings = (activeTier.monthlyBdt - effectiveMonthly) * (billingCycle === 'annual' ? 12 : 3);

  return (
    <section
      id="coverage"
      className="scroll-mt-24 border-b border-slate-800/80 bg-[#070b15]"
    >
      <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 space-y-8">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div className="max-w-2xl space-y-2">
            <p className="text-xs font-medium text-amber-300">
              {isBn ? 'ইন্টারঅ্যাক্টিভ কাভারেজ ও ব্যান্ডউইথ কনফিগারেটর' : 'Interactive Coverage & Bandwidth Configurator'}
            </p>
            <h2 className="text-2xl sm:text-3xl font-bold tracking-tight text-white">
              {isBn ? 'লাইভ FTTx জোন কাভারেজ ও স্পিড প্যাকেজ যাচাই করুন' : 'Check Live FTTx Zone Readiness & Compare Speed Tiers'}
            </h2>
            <p className="text-sm text-slate-400">
              {isBn
                ? 'আপনার থানার POP ফাইবার দূরত্ব দেখুন এবং স্লাইড করে মাসিক বা বার্ষিক সাশ্রয় হিসাব করুন।'
                : 'Verify active POP fiber optical distance in your thana and slide between broadband speeds to calculate instant monthly or annual savings.'}
            </p>
          </div>
          <span className="font-mono text-[11px] text-amber-300 whitespace-nowrap">
            {isBn ? 'রিয়েল-টাইম POP GIS · BDIX + FTTP রেডি' : 'Real-Time POP GIS Index · BDIX + FTTP Ready'}
          </span>
        </div>

        <div className="grid gap-6 lg:grid-cols-12">
          {/* Left: Area / Thana Fiber Coverage Checker */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.32 }}
            className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0c111e] p-6 space-y-5"
          >
            <div className="space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-400/10">
                    <MapPin className="h-4 w-4 text-amber-300" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">
                      {isBn ? 'জোন / থানা ফাইবার কাভারেজ' : 'Zone / Thana Fiber Coverage'}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {isBn ? 'এলাকা, সেক্টর বা আঞ্চলিক POP সার্চ করুন' : 'Search your street, sector, or regional POP'}
                    </p>
                  </div>
                </div>
                <span className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-emerald-400">
                  <Radio className="h-3.5 w-3.5 animate-pulse" />
                  {isBn ? 'লাইভ ম্যাট্রিক্স' : 'Live Matrix'}
                </span>
              </div>

              {/* Search Input */}
              <div className="relative">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="search"
                  value={zoneQuery}
                  onChange={(e) => setZoneQuery(e.target.value)}
                  placeholder={isBn ? 'এলাকার নাম লিখুন (যেমন: মিরপুর, উত্তরা, গুলশান, আগ্রাবাদ)...' : 'Type area name (e.g. Mirpur, Uttara, Gulshan, Agrabad)...'}
                  aria-label="Search coverage zone"
                  className="w-full rounded-xl border border-slate-700 bg-[#070b14] py-2.5 pl-10 pr-4 text-xs text-slate-100 placeholder-slate-500 focus:border-amber-400 focus:outline-none"
                />
              </div>

              {/* Zone Chips List */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 max-h-[196px] overflow-y-auto pr-1">
                {filteredZones.length === 0 ? (
                  <div className="col-span-2 rounded-xl border border-amber-400/35 bg-amber-400/5 p-4 text-xs text-slate-300">
                    Custom area <strong className="text-amber-300">&ldquo;{zoneQuery}&rdquo;</strong> qualifies for on-demand NTTN/last-mile fiber survey. Submit feasibility below.
                  </div>
                ) : (
                  filteredZones.map((zone) => {
                    const isSelected = activeZone.id === zone.id;
                    return (
                      <button
                        key={zone.id}
                        type="button"
                        onClick={() => setSelectedZoneId(zone.id)}
                        className={`flex flex-col items-start rounded-xl border p-3 text-left transition-all cursor-pointer ${
                          isSelected
                            ? 'theme-black-surface border-amber-400/70 bg-[#14120e] shadow-[0_6px_18px_rgba(201,155,46,0.18)]'
                            : 'border-slate-800 bg-[#070b14] hover:border-amber-400/40'
                        }`}
                      >
                        <div className="flex w-full items-center justify-between gap-2">
                          <span className="font-mono text-[10px] font-bold text-amber-300">
                            {zone.popCode}
                          </span>
                          <span className="text-[10px] font-medium text-emerald-400">
                            {zone.avgPingMs}ms POP
                          </span>
                        </div>
                        <div className="mt-1 text-xs font-semibold text-white line-clamp-1">
                          {zone.areaName}
                        </div>
                        <div className="mt-0.5 text-[11px] text-slate-400">{zone.city}</div>
                      </button>
                    );
                  })
                )}
              </div>

              {/* Active Zone Technical Readiness Card */}
              <div className="rounded-xl border border-emerald-500/35 bg-emerald-500/5 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2 text-xs font-bold text-white">
                    <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
                    <span>{zoneQuery.trim() && filteredZones.length === 0 ? `Custom Survey: ${zoneQuery}` : activeZone.areaName}</span>
                  </div>
                  <span className="font-mono text-[11px] font-semibold text-emerald-300">
                    {activeZone.readiness}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 border-t border-slate-800/70 pt-3 text-xs">
                  <div>
                    <div className="text-[10px] text-slate-400">POP Optical Ring</div>
                    <div className="mt-0.5 font-mono font-semibold text-white tabular-nums">
                      {activeZone.fiberDistanceKm}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">BDIX + FTTP</div>
                    <div className="mt-0.5 font-mono font-semibold text-amber-300 tabular-nums">
                      {activeZone.bdixBoost}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">Splitter Budget</div>
                    <div className="mt-0.5 font-mono font-semibold text-white">
                      {activeZone.splitterDensity}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] text-slate-400">Deployment ETA</div>
                    <div className="mt-0.5 font-mono font-semibold text-emerald-300">
                      {activeZone.installEta}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onRequestAction(
                  'Custom FTTx Fiber GIS Mapping Service',
                  `Zone Feasibility Request: ${zoneQuery.trim() && filteredZones.length === 0 ? zoneQuery : activeZone.areaName} (${activeZone.popCode} · ${activeZone.readiness})`
                )
              }
              className="theme-black-surface inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#c99b2e]/55 bg-[#14120e] px-5 py-3 text-xs font-bold text-[#faf7ee] hover:border-amber-300 transition cursor-pointer"
            >
              <Network className="h-4 w-4 text-[#f5d061]" />
              <span>
                {isBn ? `${activeZone.city}-এ ফাইবার সংযোগের অনুরোধ করুন` : `Request Fiber Deployment in ${activeZone.city}`}
              </span>
              <ArrowRight className="h-3.5 w-3.5 text-[#f5d061]" />
            </button>
          </motion.div>

          {/* Right: Interactive Speed-vs-Budget Package Explorer */}
          <motion.div
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, amount: 0.15 }}
            transition={{ duration: 0.32, delay: 0.08 }}
            className="lg:col-span-6 flex flex-col justify-between rounded-2xl border border-amber-400/35 bg-[#0c111e] p-6 space-y-5"
          >
            <div className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 w-9 items-center justify-center rounded-xl border border-amber-400/35 bg-amber-400/10">
                    <Gauge className="h-4 w-4 text-amber-300" />
                  </div>
                  <div>
                    <h3 className="text-base font-bold text-white">
                      {isBn ? 'স্পিড ও বাজেট এক্সপ্লোরার' : 'Speed vs. Budget Explorer'}
                    </h3>
                    <p className="text-xs text-slate-400">
                      {isBn ? 'স্লাইড করে ফাইবার স্পিড ও বিলিং তুলনা করুন' : 'Slide to compare fiber speed & billing cadence'}
                    </p>
                  </div>
                </div>

                {/* Home vs Corporate DIA Switch */}
                <div className="inline-flex rounded-xl border border-slate-800 bg-[#070b14] p-0.5 text-[11px]">
                  <button
                    type="button"
                    onClick={() => setSegment('home')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition cursor-pointer ${
                      segment === 'home'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Home className="h-3 w-3" />
                    {isBn ? 'হোম ফাইবার' : 'Home Fiber'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setSegment('corporate')}
                    className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 font-semibold transition cursor-pointer ${
                      segment === 'corporate'
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-400 hover:text-white'
                    }`}
                  >
                    <Building2 className="h-3 w-3" />
                    {isBn ? 'কর্পোরেট DIA' : 'Corporate DIA'}
                  </button>
                </div>
              </div>

              {/* Active Speed Hero & Price Readout */}
              <div className="rounded-2xl border border-slate-800 bg-[#070b14] p-5 space-y-4">
                <div className="flex flex-wrap items-end justify-between gap-4">
                  <div>
                    <div className="font-mono text-[11px] font-semibold uppercase tracking-wider text-amber-300">
                      {activeTier.name}
                    </div>
                    <div className="mt-1 flex items-baseline gap-2">
                      <span className="font-mono text-3xl sm:text-4xl font-extrabold tabular-nums text-white">
                        {activeTier.mbps}
                      </span>
                      <span className="text-sm font-semibold text-amber-300">Mbps Dedicated</span>
                    </div>
                  </div>

                  <div className="text-right">
                    <div className="font-mono text-2xl sm:text-3xl font-extrabold tabular-nums text-emerald-400">
                      ৳{effectiveMonthly.toLocaleString('en-BD')}
                      <span className="text-xs font-normal text-slate-400"> /mo</span>
                    </div>
                    {discountRate > 0 ? (
                      <div className="font-mono text-[11px] text-amber-300 tabular-nums">
                        Save ৳{annualSavings.toLocaleString('en-BD')} ({Math.round(discountRate * 100)}% off)
                      </div>
                    ) : (
                      <div className="font-mono text-[11px] text-slate-400">
                        {segment === 'corporate' ? 'Includes 99.9% SLA + Real IP' : 'Zero FUP · Unlimited BDIX'}
                      </div>
                    )}
                  </div>
                </div>

                {/* Range Slider */}
                <div className="space-y-2 pt-1">
                  <input
                    type="range"
                    min={0}
                    max={activeTiers.length - 1}
                    step={1}
                    value={tierIndex}
                    onChange={(e) => setTierIndex(Number(e.target.value))}
                    aria-label="Select fiber bandwidth speed tier"
                    className="w-full accent-[#d4a538] cursor-pointer"
                  />
                  <div className="flex justify-between font-mono text-[10px] text-slate-400 tabular-nums">
                    {activeTiers.map((t, idx) => (
                      <button
                        key={t.mbps}
                        type="button"
                        onClick={() => setTierIndex(idx)}
                        className={`cursor-pointer transition ${
                          idx === tierIndex ? 'font-bold text-amber-300' : 'hover:text-slate-200'
                        }`}
                      >
                        {t.mbps}M
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Billing Cycle Selector */}
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs font-medium text-slate-300">Billing Cadence:</span>
                <div className="inline-flex rounded-xl border border-slate-800 bg-[#070b14] p-1 text-[11px]">
                  {(
                    [
                      { key: 'monthly', label: 'Monthly' },
                      { key: 'quarterly', label: 'Quarterly (-10%)' },
                      { key: 'annual', label: 'Annual (-17%)' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setBillingCycle(opt.key)}
                      className={`rounded-lg px-2.5 py-1 font-semibold transition cursor-pointer ${
                        billingCycle === opt.key
                          ? 'theme-black-surface bg-[#14120e] text-[#f5d061] border border-[#c99b2e]/45'
                          : 'text-slate-400 hover:text-white'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Specification Metrics Grid */}
              <div className="grid grid-cols-3 gap-3 text-xs">
                <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3">
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                    <Wifi className="h-3 w-3 text-amber-400" />
                    Concurrency
                  </div>
                  <div className="mt-1 font-semibold text-white">{activeTier.devices}</div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3">
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                    <Zap className="h-3 w-3 text-emerald-400" />
                    BDIX &amp; FTP
                  </div>
                  <div className="mt-1 font-mono font-semibold text-emerald-300 tabular-nums">
                    {activeTier.bdix}
                  </div>
                </div>
                <div className="rounded-xl border border-slate-800 bg-[#070b14] p-3">
                  <div className="flex items-center gap-1.5 text-[10px] text-slate-400">
                    <ShieldCheck className="h-3 w-3 text-cyan-400" />
                    IPv4 / SLA
                  </div>
                  <div className="mt-1 font-semibold text-white">
                    {segment === 'corporate' ? 'Static /29 + BGP' : 'Real IP Optional'}
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() =>
                onRequestAction(
                  segment === 'corporate'
                    ? 'Full Enterprise OSS/BSS + ERP Suite'
                    : 'Full Enterprise OSS/BSS Suite',
                  `Speed Configurator Inquiry: ${activeTier.name} (${activeTier.mbps} Mbps · ৳${effectiveMonthly}/mo · ${billingCycle}) in ${activeZone.areaName}`
                )
              }
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-xs font-bold text-slate-950 hover:bg-amber-300 transition cursor-pointer"
            >
              <span>Lock {activeTier.mbps} Mbps Tier for {activeZone.city}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </motion.div>
        </div>
      </div>
    </section>
  );
};

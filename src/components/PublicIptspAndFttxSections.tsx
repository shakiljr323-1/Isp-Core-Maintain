import React from 'react';
import {
  ArrowRight,
  Building2,
  Mail,
  Network,
  Phone,
  PhoneForwarded,
  Radio,
  Router,
  Server,
  ShieldCheck,
} from 'lucide-react';
import type { PublicLocale } from '../types';

export type PublicSectionKey =
  | 'home'
  | 'packages'
  | 'coverage'
  | 'fttx'
  | 'livetv'
  | 'iptsp'
  | 'iig'
  | 'isp';

interface PublicHomeExecutiveSectionsProps {
  vendorCompany: string;
  supportEmail: string;
  supportHotline: string;
  locale: PublicLocale;
  onSelectSection: (section: PublicSectionKey) => void;
  onOpenPortalLogin: () => void;
  onOpenPublicStatus: () => void;
  onOpenCorporateClient?: () => void;
  onOpenStaffErp?: () => void;
  onOpenIigPortal?: () => void;
  onRequestDemo: (serviceLabel: string) => void;
}

const SHORT_SERVICE_LIST: Array<{
  num: string;
  key: Exclude<PublicSectionKey, 'home'>;
  title: string;
  bnTitle: string;
  enDesc: string;
  bnDesc: string;
  meta: string;
  bnMeta: string;
}> = [
  {
    num: '01',
    key: 'packages',
    title: 'Packages',
    bnTitle: 'প্যাকেজ',
    enDesc: 'Core ISP licensing plans, ABX ERP add-ons, lifetime buyouts, and Micro-ISP reseller storefront.',
    bnDesc: 'ISP প্ল্যান, সুপার বান্ডেল, লাইফটাইম লাইসেন্স এবং মাইক্রো-ISP অনলাইন স্টোর।',
    meta: 'Monthly · Annual · Lifetime',
    bnMeta: 'মাসিক · বার্ষিক · লাইফটাইম',
  },
  {
    num: '02',
    key: 'coverage',
    title: 'Coverage',
    bnTitle: 'কাভারেজ',
    enDesc: 'Check fiber availability across 64 districts and match bandwidth packages to your budget.',
    bnDesc: '৬৪ জেলায় ফাইবার কাভারেজ চেক করুন এবং বাজেট অনুযায়ী প্যাকেজ বেছে নিন।',
    meta: '64 Districts · Zone Finder',
    bnMeta: '৬৪ জেলা · জোন ফাইন্ডার',
  },
  {
    num: '03',
    key: 'fttx',
    title: 'FTTX',
    bnTitle: 'FTTX',
    enDesc: 'GPON, EPON, and XGS-PON optical engineering with OLT telemetry, GIS routes, and splitter loss tracking.',
    bnDesc: 'GPON/EPON/XGS-PON অপটিক্যাল মনিটরিং, OLT টেলিমেট্রি এবং ফাইবার GIS ম্যাপ।',
    meta: 'OLT · ONU · Optical GIS',
    bnMeta: 'OLT · ONU · অপটিক্যাল GIS',
  },
  {
    num: '04',
    key: 'livetv',
    title: 'Live TV',
    bnTitle: 'লাইভ টিভি',
    enDesc: 'BDIX free-to-air live HLS streaming and interactive smart TV remote playback for subscribers.',
    bnDesc: 'BDIX ফ্রি-টু-এয়ার লাইভ HLS স্ট্রিমিং এবং স্মার্ট টিভি রিমোট অভিজ্ঞতা।',
    meta: 'BDIX · HLS · Smart TV',
    bnMeta: 'BDIX · HLS · স্মার্ট টিভি',
  },
  {
    num: '05',
    key: 'iptsp',
    title: 'IPTSP',
    bnTitle: 'IPTSP',
    enDesc: '096xx DID pool, wholesale SIP trunks, voice gateway failover, Cloud PBX, and WebRTC browser dialer.',
    bnDesc: '096xx নম্বর পুল, হোলসেল SIP ট্রাঙ্ক, ক্লাউড PBX, ওয়েব ডায়ালার ও প্রিপেইড বিলিং।',
    meta: '096xx · SIP Trunk · PBX',
    bnMeta: '096xx · SIP ট্রাঙ্ক · PBX',
  },
  {
    num: '06',
    key: 'iig',
    title: 'IIG',
    bnTitle: 'IIG',
    enDesc: 'International Internet Gateway redundancy topology, live BGP looking glass, and carrier quote desk.',
    bnDesc: 'ইন্টারন্যাশনাল ইন্টারনেট গেটওয়ে রিডান্ড্যান্সি, BGP লুকিং গ্লাস ও ক্যারিয়ার কোট।',
    meta: 'BGP · Subsea · Redundancy',
    bnMeta: 'BGP · সাবমেরিন · রিডান্ড্যান্সি',
  },
  {
    num: '07',
    key: 'isp',
    title: 'ISP',
    bnTitle: 'ISP',
    enDesc: 'Complete OSS/BSS suite with 12 production modules, 5 role workspaces, ROI calculator, and live sandbox.',
    bnDesc: '১২টি প্রোডাকশন মডিউল, রোল ওয়ার্কস্পেস, ROI ক্যালকুলেটর ও ৪৮-ঘণ্টার ডেমো স্যান্ডবক্স।',
    meta: 'OSS/BSS · RADIUS · ERP',
    bnMeta: 'OSS/BSS · RADIUS · ERP',
  },
];

const COMPANY_FEATURES: Array<{
  num: string;
  title: string;
  bnTitle: string;
  desc: string;
  bnDesc: string;
}> = [
  {
    num: '01',
    title: 'Automated Billing & CoA',
    bnTitle: 'অটোমেটেড বিলিং ও CoA',
    desc: 'Instant bKash, Nagad, and SSLCommerz payment reconciliation with sub-2-second MikroTik and RADIUS reconnection.',
    bnDesc: 'বিকাশ, নগদ ও SSLCommerz পেমেন্টের সাথে সাথেই ২ সেকেন্ডের কমে MikroTik ও RADIUS অটো-রিকানেক্ট হয়।',
  },
  {
    num: '02',
    title: 'Isolated White-Label Tenants',
    bnTitle: 'আলাদা হোয়াইট-লেবেল টেন্যান্ট',
    desc: 'Launch custom branded ISP subdomains with separate databases, SSL certificates, and role-based portal routing.',
    bnDesc: 'আলাদা ডেটাবেস, SSL সার্টিফিকেট এবং রোল-ভিত্তিক পোর্টালসহ নিজস্ব ব্র্যান্ডের ISP সাবডোমেইন চালু করুন।',
  },
  {
    num: '03',
    title: 'Optical & FTTx Visibility',
    bnTitle: 'অপটিক্যাল ও FTTx মনিটরিং',
    desc: 'Monitor VSOL, BDCOM, Huawei, and ZTE OLTs alongside Rx/Tx dBm health, PON utilization, and fiber outage alerts.',
    bnDesc: 'VSOL, BDCOM, Huawei ও ZTE OLT-সহ Rx/Tx dBm হেলথ, PON লোড ও ফাইবার কাটের লাইভ অ্যালার্ট পান।',
  },
  {
    num: '04',
    title: 'Commercial Voice & SIP Trunks',
    bnTitle: 'কমার্শিয়াল ভয়েস ও SIP ট্রাঙ্ক',
    desc: 'Assign 096xx DID numbers and wholesale SIP channels with gateway failover priority and jitter buffer thresholds.',
    bnDesc: 'গেটওয়ে ফেইলওভার প্রায়োরিটি ও জিটার বাফার থ্রেশহোল্ডসহ 096xx নম্বর এবং হোলসেল SIP চ্যানেল বরাদ্দ করুন।',
  },
  {
    num: '05',
    title: 'Carrier Security & Compliance',
    bnTitle: 'ক্যারিয়ার সিকিউরিটি ও কমপ্লায়েন্স',
    desc: 'Role-gated audit trails, masked SIP/IPsec credentials, BGP RTBH protection, and BTRC-aligned reporting workflows.',
    bnDesc: 'রোল-ভিত্তিক অডিট লগ, মাস্কড SIP/IPsec পাসওয়ার্ড, BGP RTBH সুরক্ষা ও BTRC-সম্মত রিপোর্টিং।',
  },
  {
    num: '06',
    title: 'Go Live in Under 72 Hours',
    bnTitle: '৭২ ঘণ্টার কম সময়ে গো-লাইভ',
    desc: 'Bulk CSV router onboarding, SNMP auto-discovery, smart POP name generation, and dedicated migration support.',
    bnDesc: 'বাল্ক CSV রাউটার ইমপোর্ট, SNMP অটো-ডিসকভারি, স্মার্ট POP নেম জেনারেশন ও ডেডিকেটেড মাইগ্রেশন সাপোর্ট।',
  },
];

export const PublicHomeExecutiveSections: React.FC<PublicHomeExecutiveSectionsProps> = ({
  vendorCompany,
  supportEmail,
  supportHotline,
  locale,
  onSelectSection,
  onOpenPortalLogin,
  onOpenPublicStatus,
  onOpenCorporateClient,
  onOpenStaffErp,
  onOpenIigPortal,
  onRequestDemo,
}) => {
  const isBn = locale === 'bn';

  return (
    <>
      {/* 1. Short Service Directory */}
      <section className="border-b border-slate-800/80 bg-[#070b15]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between mb-8">
            <div className="max-w-xl space-y-1.5">
              <p className="text-xs font-medium text-amber-300">
                {isBn ? 'সার্ভিস ডিরেক্টরি' : 'Service Directory'}
              </p>
              <h2
                className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
                style={{ textWrap: 'balance' }}
              >
                {isBn ? 'এক নজরে আমাদের প্রধান সার্ভিসসমূহ' : 'Core Telecom & Platform Services'}
              </h2>
            </div>
            <p className="text-xs sm:text-sm text-slate-400 max-w-md">
              {isBn
                ? 'যেকোনো সার্ভিসে ক্লিক করে আলাদা ডেডিকেটেড সেকশনে বিস্তারিত দেখুন।'
                : 'Select any service below to open its dedicated view from the navigation.'}
            </p>
          </div>

          <div className="divide-y divide-slate-800/80 border-y border-slate-800/80">
            {SHORT_SERVICE_LIST.map((svc) => (
              <button
                key={svc.key}
                type="button"
                onClick={() => onSelectSection(svc.key)}
                className="group grid w-full grid-cols-1 gap-2 py-4 text-left transition-colors hover:bg-white/[0.025] md:grid-cols-12 md:items-center md:gap-6 px-2 rounded-lg cursor-pointer"
              >
                <div className="flex items-baseline gap-4 md:col-span-3">
                  <span className="font-mono text-xs tabular-nums text-amber-400/90">{svc.num}.</span>
                  <span className="text-base font-semibold text-white group-hover:text-amber-300 transition-colors">
                    {isBn ? svc.bnTitle : svc.title}
                  </span>
                </div>
                <div className="text-xs sm:text-sm text-slate-400 md:col-span-6 leading-relaxed">
                  {isBn ? svc.bnDesc : svc.enDesc}
                </div>
                <div className="flex items-center justify-between md:justify-end gap-4 md:col-span-3">
                  <span className="font-mono text-[11px] text-slate-500 whitespace-nowrap">
                    {isBn ? svc.bnMeta : svc.meta}
                  </span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-amber-300 transition-transform duration-150 group-hover:translate-x-1" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* 2. Company Details & Verified Ecosystem */}
      <section className="border-b border-slate-800/80">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6">
          <div className="grid gap-10 lg:grid-cols-12 lg:items-start">
            <div className="lg:col-span-7 space-y-4">
              <p className="text-xs font-medium text-amber-300">
                {isBn ? 'কোম্পানি পরিচিতি' : 'Company Details'}
              </p>
              <h2
                className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
                style={{ textWrap: 'balance' }}
              >
                {isBn
                  ? `${vendorCompany} — আঞ্চলিক ও ন্যাশনাল অপারেটরদের জন্য নির্মিত`
                  : `${vendorCompany} — Built for Regional & National Operators`}
              </h2>
              <p className="max-w-2xl text-sm sm:text-base text-slate-300 leading-relaxed">
                {isBn
                  ? `${vendorCompany} একীভূত ক্যারিয়ার ISP OSS/BSS সফটওয়্যার, BTRC-সম্মত IIG রাউটিং ওয়ার্কফ্লো, ৬৪-জেলা FTTx অপটিক্যাল ম্যানেজমেন্ট, কমার্শিয়াল 096xx IPTSP ভয়েস সিস্টেম এবং মাল্টি-টেন্যান্ট ERP পোর্টাল তৈরি করে। এক ড্যাশবোর্ড থেকেই গ্রাহক, ফিল্ড টিম, বিলিং ও হার্ডওয়্যার পরিচালনা করুন।`
                  : `${vendorCompany} engineers unified carrier ISP OSS/BSS software, BTRC-ready IIG routing workflows, 64-district FTTx optical management, commercial 096xx IPTSP voice systems, and multi-tenant ERP portals. Operators manage subscribers, field teams, billing, and hardware from one resilient interface.`}
              </p>

              <div className="grid grid-cols-2 gap-6 border-t border-slate-800/80 pt-6 sm:grid-cols-3">
                <div>
                  <div className="font-mono text-xl font-bold text-white tabular-nums">
                    {isBn ? '৬৪' : '64'}
                  </div>
                  <div className="text-xs text-slate-400">
                    {isBn ? 'জেলা কাভারেজ ম্যাপ' : 'District Coverage Map'}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xl font-bold text-amber-300 tabular-nums">
                    {isBn ? '১২ + ৪' : '12 + 4'}
                  </div>
                  <div className="text-xs text-slate-400">
                    {isBn ? 'ISP ও ভেন্ডর রোল পোর্টাল' : 'ISP & Vendor Role Portals'}
                  </div>
                </div>
                <div>
                  <div className="font-mono text-xl font-bold text-white tabular-nums">
                    {isBn ? '< ৭২ ঘণ্টা' : '< 72 hrs'}
                  </div>
                  <div className="text-xs text-slate-400">
                    {isBn ? 'সাধারণ ডিপ্লয়মেন্ট সময়' : 'Typical Deployment Time'}
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl border border-slate-800 bg-[#0b101d] p-6 space-y-5">
              <div className="space-y-1">
                <div className="flex items-center gap-2 text-sm font-semibold text-white">
                  <Building2 className="h-4 w-4 text-amber-300" />
                  <span>{isBn ? 'ডিরেক্ট ডেস্ক ও ইকোসিস্টেম' : 'Direct Desk & Ecosystem'}</span>
                </div>
                <p className="text-xs text-slate-400">
                  {isBn
                    ? 'সারা বাংলাদেশে ২৪/৭ NOC সহায়তা ও হার্ডওয়্যার ইন্টিগ্রেশন সাপোর্ট।'
                    : '24/7 NOC assistance and hardware integration support across Bangladesh.'}
                </p>
              </div>

              <div className="space-y-2.5 border-y border-slate-800/80 py-4 text-xs">
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-slate-400">
                    <Phone className="h-3.5 w-3.5 text-amber-300" />
                    {isBn ? 'হটলাইন' : 'Hotline'}
                  </span>
                  <span className="font-mono font-semibold text-white tabular-nums">{supportHotline}</span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-2 text-slate-400">
                    <Mail className="h-3.5 w-3.5 text-amber-300" />
                    {isBn ? 'সেলস ও অনবোর্ডিং' : 'Sales & Onboarding'}
                  </span>
                  <span className="font-mono text-slate-200">{supportEmail}</span>
                </div>
              </div>

              <div className="space-y-2 text-[11px] font-mono text-slate-400">
                <div className="flex items-center gap-2">
                  <Router className="h-3.5 w-3.5 text-amber-300 shrink-0" />
                  <span>MikroTik RouterOS · Juniper BNG · FreeRADIUS</span>
                </div>
                <div className="flex items-center gap-2">
                  <Network className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                  <span>VSOL · BDCOM · C-Data · Huawei · ZTE OLT</span>
                </div>
                <div className="flex items-center gap-2">
                  <Server className="h-3.5 w-3.5 text-cyan-400 shrink-0" />
                  <span>bKash · Nagad · SSLCommerz · FreeSWITCH</span>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-xs">
                <button
                  type="button"
                  onClick={onOpenPublicStatus}
                  className="font-medium text-amber-300 hover:text-amber-200 cursor-pointer"
                >
                  {isBn ? 'লাইভ স্ট্যাটাস →' : 'Live Status →'}
                </button>
                {onOpenCorporateClient && (
                  <button
                    type="button"
                    onClick={onOpenCorporateClient}
                    className="font-medium text-slate-300 hover:text-white cursor-pointer"
                  >
                    {isBn ? 'কর্পোরেট B2B →' : 'Corporate B2B →'}
                  </button>
                )}
                {onOpenIigPortal && (
                  <button
                    type="button"
                    onClick={onOpenIigPortal}
                    className="font-medium text-slate-300 hover:text-white cursor-pointer"
                  >
                    {isBn ? 'IIG পোর্টাল →' : 'IIG Portal →'}
                  </button>
                )}
                {onOpenStaffErp && (
                  <button
                    type="button"
                    onClick={onOpenStaffErp}
                    className="font-medium text-slate-300 hover:text-white cursor-pointer"
                  >
                    {isBn ? 'স্টাফ ERP →' : 'Staff ERP →'}
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Company Features */}
      <section className="border-b border-slate-800/80 bg-[#070b15]">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 space-y-8">
          <div className="max-w-xl space-y-1.5">
            <p className="text-xs font-medium text-amber-300">
              {isBn ? 'কোম্পানি ফিচারসমূহ' : 'Company Features'}
            </p>
            <h2
              className="text-2xl sm:text-3xl font-bold tracking-tight text-white"
              style={{ textWrap: 'balance' }}
            >
              {isBn ? 'একটি প্ল্যাটফর্মে সম্পূর্ণ অপারেশন কন্ট্রোল' : 'Engineered for Reliability & Scale'}
            </h2>
          </div>

          <div className="grid grid-cols-1 gap-x-8 gap-y-8 md:grid-cols-2 lg:grid-cols-3">
            {COMPANY_FEATURES.map((feat) => (
              <div
                key={feat.num}
                className="border-t border-slate-800 pt-5 space-y-2"
              >
                <div className="font-mono text-xs text-amber-400/90 tabular-nums">{feat.num}.</div>
                <h3 className="text-base font-semibold text-white">
                  {isBn ? feat.bnTitle : feat.title}
                </h3>
                <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                  {isBn ? feat.bnDesc : feat.desc}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. Compact Bottom Action Band */}
      <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6">
        <div className="flex flex-col gap-6 rounded-2xl border border-slate-800 bg-[#0c111e] px-6 py-8 md:flex-row md:items-center md:justify-between">
          <div className="max-w-xl space-y-1.5">
            <h2 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
              {isBn ? '৪৮-ঘণ্টার লাইভ ডেমো নিয়ে যাচাই করুন' : 'Ready to launch your ISP platform?'}
            </h2>
            <p className="text-xs sm:text-sm text-slate-400">
              {isBn
                ? 'আলাদা স্যান্ডবক্সে /head, /system, FTTx মনিটরিং, IPTSP ট্রাঙ্ক ও অটোমেটেড বিলিং পরীক্ষা করুন।'
                : 'Test /head, /system, FTTx monitoring, IPTSP trunks, and automated billing in an isolated sandbox.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => onRequestDemo('Full Enterprise OSS/BSS + ERP Suite')}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs sm:text-sm font-bold text-slate-950 transition hover:bg-amber-300 whitespace-nowrap cursor-pointer"
            >
              <span>{isBn ? 'ডেমো রিকোয়েস্ট' : 'Request Demo'}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onOpenPortalLogin}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-transparent px-5 py-2.5 text-xs sm:text-sm font-semibold text-slate-200 transition hover:border-amber-300/60 hover:text-white whitespace-nowrap cursor-pointer"
            >
              <span>{isBn ? 'পোর্টাল খুলুন' : 'Open Portal'}</span>
            </button>
          </div>
        </div>
      </section>
    </>
  );
};

interface DedicatedSectionProps {
  locale?: PublicLocale;
  onRequestDemo: (serviceLabel: string) => void;
  onOpenPortalLogin: () => void;
}

export const PublicFttxSection: React.FC<DedicatedSectionProps> = ({
  locale = 'en',
  onRequestDemo,
  onOpenPortalLogin,
}) => {
  const isBn = locale === 'bn';
  const items = [
    {
      num: '01',
      title: isBn ? 'মাল্টি-ভেন্ডর OLT কন্ট্রোল' : 'Multi-Vendor OLT Control',
      desc: isBn
        ? 'SNMP অটো-ডিসকভারি ও অটোমেটেড POP গ্রুপিংসহ VSOL, BDCOM, C-Data, Huawei এবং ZTE OLT মনিটর করুন।'
        : 'Monitor VSOL, BDCOM, C-Data, Huawei, and ZTE OLTs with SNMP auto-discovery and automated POP grouping.',
    },
    {
      num: '02',
      title: isBn ? 'অপটিক্যাল পাওয়ার ও LOS অ্যালার্ট' : 'Optical Power & LOS Alerts',
      desc: isBn
        ? 'লাইভ Rx/Tx dBm থ্রেশহোল্ডের মাধ্যমে দুর্বল সিগন্যাল ও ফাইবার কাট গ্রাহকের কলের আগেই শনাক্ত করুন।'
        : 'Live Rx/Tx dBm thresholds detect weak laser links and fiber cuts before subscribers call support.',
    },
    {
      num: '03',
      title: isBn ? 'GIS ফাইবার ও স্প্লিটার ম্যাপ' : 'GIS Fiber & Splitter Map',
      desc: isBn
        ? 'প্রতিটি জোনে কোর রুট, TJ বক্স, ১:৮ / ১:১৬ / ১:৩২ স্প্লিটার ও ক্যাবলের দূরত্ব ট্র্যাক করুন।'
        : 'Track core routes, TJ boxes, 1:8 / 1:16 / 1:32 splitters, and cable length budgets across zones.',
    },
    {
      num: '04',
      title: isBn ? 'TR-069 ও অটো ONU প্রভিশন' : 'TR-069 & Auto ONU Provision',
      desc: isBn
        ? 'কল সেন্টার বা NOC থেকেই রিমোট SSID পরিবর্তন, WAN সেটআপ এবং ONU রিবুট পরিচালনা করুন।'
        : 'Remote SSID updates, WAN setup, and ONU reboot controls directly from the Call Center or NOC desk.',
    },
    {
      num: '05',
      title: isBn ? 'বাল্ক রাউটার ও PPPoE সিঙ্ক' : 'Bulk Router & PPPoE Sync',
      desc: isBn
        ? 'CSV দিয়ে POP রাউটার ইমপোর্ট করুন এবং সক্রিয় PPPoE সেশন, সিক্রেট ও প্যাকেজ মুহূর্তেই সিঙ্ক করুন।'
        : 'Import POP routers via CSV and synchronize active PPPoE sessions, secrets, and packages in minutes.',
    },
    {
      num: '06',
      title: isBn ? 'ফিল্ড ইঞ্জিনিয়ার ডিসপ্যাচ' : 'Field Engineer Dispatch',
      desc: isBn
        ? 'নতুন সংযোগ ও LOS মেরামত টিকেট SLA ট্র্যাকিংসহ সরাসরি এরিয়া ইঞ্জিনিয়ারকে অ্যাসাইন করুন।'
        : 'Assign installation and LOS restoration tickets directly to area engineers with SLA tracking.',
    },
  ];

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 space-y-10">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between border-b border-slate-800 pb-8">
        <div className="max-w-2xl space-y-2.5">
          <p className="text-xs font-medium text-amber-300">
            {isBn
              ? 'অপটিক্যাল ফাইবার ডিস্ট্রিবিউশন · GPON / EPON / XGS-PON'
              : 'Optical Fiber Distribution · GPON / EPON / XGS-PON'}
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-white" style={{ textWrap: 'balance' }}>
            {isBn
              ? 'FTTX নেটওয়ার্ক আর্কিটেকচার ও OLT টেলিমেট্রি'
              : 'FTTX Network Architecture & OLT Telemetry'}
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            {isBn
              ? 'মাল্টি-ভেন্ডর OLT পরিচালনা করুন, রিয়েল-টাইম ONU Rx/Tx অপটিক্যাল পাওয়ার দেখুন, স্প্লিটার লস বাজেট প্ল্যান করুন এবং প্রতিটি POP জোনে ফাইবার রুট ম্যাপ করুন।'
              : 'Manage multi-vendor OLTs, monitor per-ONU Rx/Tx optical power in real time, plan splitter loss budgets, and map fiber distribution routes across every POP zone.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onRequestDemo('FTTX GIS Map & OLT Telemetry')}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer whitespace-nowrap"
          >
            <span>{isBn ? 'FTTX ডেমো নিন' : 'Request FTTX Demo'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenPortalLogin}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-5 py-2.5 text-xs font-semibold text-slate-200 hover:border-amber-300/60 cursor-pointer whitespace-nowrap"
          >
            <span>{isBn ? 'NOC পোর্টাল খুলুন' : 'Open NOC Portal'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <div key={item.num} className="rounded-2xl border border-slate-800 bg-[#0b101d] p-6 space-y-2.5">
            <div className="flex items-center gap-2 font-mono text-xs text-amber-300">
              <Radio className="h-3.5 w-3.5" />
              <span>{item.num}.</span>
            </div>
            <h3 className="text-base font-semibold text-white">{item.title}</h3>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{item.desc}</p>
          </div>
        ))}
      </div>
    </section>
  );
};

export const PublicIptspSection: React.FC<DedicatedSectionProps> = ({
  locale = 'en',
  onRequestDemo,
  onOpenPortalLogin,
}) => {
  const isBn = locale === 'bn';
  const items = [
    {
      num: '01',
      title: isBn ? '096xx DID নম্বর পুল' : '096xx DID Number Pool',
      desc: isBn
        ? '096xx DID নম্বর স্টক, লক, রিলিজ এবং গ্রাহক, কর্পোরেট, ISP ও IIG-এর নামে অ্যাসাইন করুন।'
        : 'Stock, lock, release, and assign 096xx DID numbers to subscribers, corporate clients, ISPs, and IIGs.',
    },
    {
      num: '02',
      title: isBn ? 'হোলসেল SIP ট্রাঙ্ক ও গেটওয়ে' : 'Wholesale SIP Trunks & Gateways',
      desc: isBn
        ? 'IP/Digest অথেনটিকেশন, ফেইলওভার প্রায়োরিটি চেইন (P1–P4) ও জিটার বাফার থ্রেশহোল্ডসহ SIP চ্যানেল বরাদ্দ করুন।'
        : 'Assign SIP channels with IP/Digest auth, failover priority chains (P1–P4), and jitter buffer thresholds.',
    },
    {
      num: '03',
      title: isBn ? 'FreeSWITCH ও Asterisk রেডি' : 'FreeSWITCH & Asterisk Ready',
      desc: isBn
        ? 'এক ক্লিকেই মাস্কড FreeSWITCH Sofia XML এবং Asterisk PJSIP কনফিগারেশন তৈরি ও ডাউনলোড করুন।'
        : 'Generate masked FreeSWITCH Sofia XML and Asterisk PJSIP configurations with one click.',
    },
    {
      num: '04',
      title: isBn ? 'প্রিপেইড বিলিং, রেট কার্ড ও CDR' : 'Prepaid Billing, Rate Card & CDR',
      desc: isBn
        ? '১ সেকেন্ড বা ৬০ সেকেন্ড পালস ট্যারিফ, বিকাশ/নগদ রিচার্জ, CDR হিস্ট্রি ও ৳০ ব্যালেন্সে অটো কল-কাট।'
        : 'Per-second or 60s pulse tariffs, bKash/Nagad minute recharge, CDR history, and auto-cut at ৳0 balance.',
    },
    {
      num: '05',
      title: isBn ? 'WebRTC ব্রাউজার ডায়ালার' : 'WebRTC Browser Dialer',
      desc: isBn
        ? 'DTMF টোন, মিউট/হোল্ড, লাইভ কল কস্ট কাউন্টার ও অটো CDR লগসহ ব্রাউজার থেকেই কল করুন।'
        : 'Place calls directly from the portal with DTMF tones, mute/hold controls, live cost counter, and auto CDR logging.',
    },
    {
      num: '06',
      title: isBn ? 'ক্লাউড PBX ও রিসেলার টেন্যান্ট' : 'Cloud PBX & Reseller Tenants',
      desc: isBn
        ? 'বাংলা/ইংরেজি IVR মেনু, রিং গ্রুপ, কল কিউ, রেকর্ডিং আর্কাইভ এবং ব্র্যান্ডেড মাল্টি-টেন্যান্ট রিসেলার প্যানেল।'
        : 'Bilingual IVR menus, ring groups, call queues, recording archive, and branded multi-tenant ISP resellers.',
    },
  ];

  return (
    <section className="mx-auto max-w-7xl px-4 py-12 sm:px-6 space-y-10">
      <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between border-b border-slate-800 pb-8">
        <div className="max-w-2xl space-y-2.5">
          <p className="text-xs font-medium text-amber-300">
            {isBn
              ? 'কমার্শিয়াল IP টেলিফোনি · 096xx DID ও হোলসেল SIP'
              : 'Commercial IP Telephony · 096xx DID & Wholesale SIP'}
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-white" style={{ textWrap: 'balance' }}>
            {isBn
              ? 'IPTSP, হোলসেল SIP ট্রাঙ্ক ও ক্লাউড PBX'
              : 'IPTSP, Wholesale SIP Trunks & Cloud PBX'}
          </h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            {isBn
              ? '096xx DID ইনভেন্টরি, মাল্টি-গেটওয়ে SIP ট্রাঙ্ক ফেইলওভার, জিটার বাফার কন্ট্রোল, প্রিপেইড/পোস্টপেইড পালস বিলিং এবং ব্রাউজার-ভিত্তিক WebRTC কলিং চালু করুন।'
              : 'Launch commercial voice services with 096xx DID inventory, multi-gateway SIP trunk failover, jitter buffer controls, prepaid/postpaid pulse billing, and browser-based WebRTC calling.'}
          </p>
        </div>
        <div className="flex flex-wrap gap-3 shrink-0">
          <button
            type="button"
            onClick={() => onRequestDemo('IPTSP 096xx & Wholesale SIP Trunk Suite')}
            className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300 cursor-pointer whitespace-nowrap"
          >
            <span>{isBn ? 'IPTSP কোট নিন' : 'Request IPTSP Quote'}</span>
            <ArrowRight className="h-4 w-4" />
          </button>
          <button
            type="button"
            onClick={onOpenPortalLogin}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-700 px-5 py-2.5 text-xs font-semibold text-slate-200 hover:border-amber-300/60 cursor-pointer whitespace-nowrap"
          >
            <span>{isBn ? 'IPTSP ম্যানেজার খুলুন' : 'Open IPTSP Manager'}</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {items.map((item) => (
          <div key={item.num} className="rounded-2xl border border-slate-800 bg-[#0b101d] p-6 space-y-2.5">
            <div className="flex items-center gap-2 font-mono text-xs text-amber-300">
              <PhoneForwarded className="h-3.5 w-3.5" />
              <span>{item.num}.</span>
            </div>
            <h3 className="text-base font-semibold text-white">{item.title}</h3>
            <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">{item.desc}</p>
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-slate-800 bg-[#0b101d] px-6 py-4 flex flex-wrap items-center justify-between gap-4 text-xs text-slate-400">
        <div className="inline-flex items-center gap-2 text-slate-200">
          <ShieldCheck className="h-4 w-4 text-emerald-400" />
          <span>
            {isBn
              ? 'সকল SIP পাসওয়ার্ড সার্ভার-সাইডে হ্যাশ করা হয় এবং এক্সপোর্ট টেমপ্লেটে মাস্কড থাকে।'
              : 'All SIP credentials are hashed server-side and masked in exported templates.'}
          </span>
        </div>
        <span className="font-mono text-[11px] text-amber-300">
          {isBn
            ? 'অ্যাপ-টু-অ্যাপ ফ্রি · ১স/৬০স পালস · SIP.js রেডি'
            : 'App-to-App Free · 1s/60s Pulse · SIP.js Ready'}
        </span>
      </div>
    </section>
  );
};

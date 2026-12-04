import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Copy,
  FileText,
  Globe,
  Layers,
  Presentation,
  Printer,
  ShieldCheck,
  XCircle,
} from 'lucide-react';

interface CompanyServicePresentationProps {
  companyName: string;
  brandDomain?: string;
  viewerRoleLabel: 'Company Owner' | 'Head of Operations';
  activePopCount?: number;
  activeTenantCount?: number;
  onNotify?: (msg: string) => void;
}

type LangMode = 'en' | 'bn';
type DeckViewMode = 'full' | 'slides';

interface ServicePillar {
  num: string;
  titleEn: string;
  titleBn: string;
  summaryEn: string;
  summaryBn: string;
  outcomeEn: string;
  outcomeBn: string;
}

const SERVICE_PILLARS: ServicePillar[] = [
  {
    num: '01',
    titleEn: 'National Multi-POP & MikroTik Core Automation',
    titleBn: 'ন্যাশনাল মাল্টি-পপ ও মাইক্রোটিক কোর অটোমেশন',
    summaryEn:
      'Control multiple regional POP MikroTik routers, BGP/IIG links, and PPPoE concentrators from one unified dashboard with 1-click bulk config backup, script push, and live 3D packet-flow topology.',
    summaryBn:
      'একটি পোর্টাল থেকেই দেশের সকল POP-এর মাইক্রোটিক রাউটার, BGP/IIG লিংক ও PPPoE সার্ভার পরিচালনা, ১-ক্লিক বাল্ক ব্যাকআপ/স্ক্রিপ্ট পুশ এবং লাইভ ৩ডি ট্র্যাফিক টপোলজি মনিটরিং।',
    outcomeEn: 'Cuts multi-POP NOC response time by >60% without hopping between Winbox windows.',
    outcomeBn: 'একাধিক Winbox খোলার ঝামেলা ছাড়াই মাল্টি-পপ NOC রেসপন্স সময় ৬০%+ কমিয়ে আনে।',
  },
  {
    num: '02',
    titleEn: 'Multi-Vendor OLT/ONU Optical Monitor & Mass Fiber-Cut Correlator',
    titleBn: 'মাল্টি-ভেন্ডর OLT/ONU অপটিক্যাল মনিটর ও ম্যাস ফাইবার-কাট ডিটেকশন',
    summaryEn:
      'Live SNMP optical power (Rx dBm) polling across Huawei, ZTE, VSOL, and BDCOM OLTs with Auto ONU Discovery, GIS TJ-Box splice maps, and instant Mass LOS correlation when a backbone core cuts.',
    summaryBn:
      'Huawei, ZTE, VSOL ও BDCOM OLT-এর লাইভ Rx dBm মনিটরিং, অটো ONU ডিসকভারি, GIS TJ-Box স্প্লাইস ম্যাপ এবং ফাইবার কাটলে সাথে সাথে Mass LOS অ্যালার্ট।',
    outcomeEn: 'Detects optical degradation (-27 dBm) and trunk cuts before subscribers even call support.',
    outcomeBn: 'গ্রাহক ফোন করার আগেই দুর্বল অপটিক্যাল পাওয়ার (-২৭ dBm) ও ব্যাকবোন ফাইবার-কাট শনাক্ত করে।',
  },
  {
    num: '03',
    titleEn: 'Automated Billing, bKash/Nagad Webhooks & BTRC/NBR Finance ERP',
    titleBn: 'অটোমেটেড বিলিং, বিকাশ/নগদ ওয়েবহুক ও BTRC/NBR ফাইন্যান্স ERP',
    summaryEn:
      'Automated monthly billing cycles, instant bKash/Nagad payment auto-reconnection, POP-wise Profit & Loss, Reseller wallet ledgers, Mushak 6.3 VAT invoices, and BTRC IPDR NAT compliance logs.',
    summaryBn:
      'অটো মান্থলি বিলিং, বিকাশ/নগদ পেমেন্টের সাথে সাথে অটো রিকানেকশন, POP-ভিত্তিক লাভ-ক্ষতি (P&L), রিসেলার ওয়ালেট, মূসক ৬.৩ ভ্যাট চালান এবং BTRC IPDR লগ সংরক্ষণ।',
    outcomeEn: 'Eliminates manual billing errors and keeps your ISP 100% audit-ready for BTRC & NBR.',
    outcomeBn: 'ম্যানুয়াল বিলিং ভুল দূর করে এবং BTRC ও NBR অডিটের জন্য ১০০% প্রস্তুত রাখে।',
  },
  {
    num: '04',
    titleEn: 'Zero-Cost WhatsApp Alerts, Walled-Garden Grace & Churn Win-Back',
    titleBn: 'ফ্রি হোয়াটসঅ্যাপ রিমাইন্ডার, ওয়াল্ড-গার্ডেন গ্রেস মোড ও চার্ন প্রিভেনশন',
    summaryEn:
      'Send Bangla/English due reminders via zero-cost WhatsApp templates, place overdue users into throttled Walled-Garden renewal mode instead of harsh hard-disconnects, and flag churn-risk clients early.',
    summaryBn:
      'কোনো SMS খরচ ছাড়াই বাংলা/ইংরেজি হোয়াটসঅ্যাপ বিল রিমাইন্ডার, মেয়াদোত্তীর্ণ গ্রাহকের জন্য গ্রেস পেজ এবং ঝুঁকিপূর্ণ গ্রাহক ধরে রাখার জন্য উইন-ব্যাক অফার।',
    outcomeEn: 'Recovers overdue invoices faster while saving thousands of BDT monthly in SMS gateway fees.',
    outcomeBn: 'মাসিক হাজার হাজার টাকার SMS খরচ বাঁচিয়ে দ্রুত বকেয়া বিল আদায় নিশ্চিত করে।',
  },
  {
    num: '05',
    titleEn: 'Corporate DIA Tunnels, Dark Fiber Leases & Wholesale Carrier Desk',
    titleBn: 'কর্পোরেট DIA টানেল, ডার্ক ফাইবার লিজ ও হোলসেল ক্যারিয়ার ডেস্ক',
    summaryEn:
      'Manage enterprise SLA certificates, automated Corporate Quotation PDFs, L2TP/EoIP/MPLS data tunnels, Dark Fiber core leases, and NTTN/Wholesale partner bandwidth agreements in one place.',
    summaryBn:
      'কর্পোরেট কোটেশন PDF, SLA সার্টিফিকেট, ডেডিকেটেড ডেটা টানেল, ডার্ক ফাইবার কোর লিজ এবং হোলসেল পার্টনার ব্যান্ডউইথ চুক্তির সম্পূর্ণ ম্যানেজমেন্ট।',
    outcomeEn: 'Positions your ISP to win high-margin corporate, bank, and factory accounts professionally.',
    outcomeBn: 'ব্যাংক, গার্মেন্টস ও কর্পোরেট ক্লায়েন্টদের কাছে পেশাদার প্রপোজাল ও SLA ডেলিভারি সহজ করে।',
  },
  {
    num: '06',
    titleEn: 'Integrated BDIX Movie, Live Media & High-Speed FTP Portal',
    titleBn: 'ইন্টিগ্রেটেড BDIX মুভি, সিরিজ ও হাই-স্পিড FTP মিডিয়া পোর্টাল',
    summaryEn:
      'Built directly inside the Client Selfcare Portal with live server health, 100 Mbps buffer-free BDIX streaming/download showcase, and automatic billing-status lock when a subscription expires.',
    summaryBn:
      'ক্লায়েন্ট সেলফ-কেয়ার পোর্টালের ভেতরেই ১০০ Mbps বাফার-ফ্রি BDIX মুভি ও FTP সার্ভার—বিল বকেয়া থাকলে যা স্বয়ংক্রিয়ভাবে লক হয়ে গ্রাহককে রিনিউ করতে উৎসাহিত করে।',
    outcomeEn: 'Increases subscriber loyalty and drives higher on-time monthly renewals.',
    outcomeBn: 'গ্রাহকের সন্তুষ্টি বাড়ায় এবং সময়মতো মাসিক বিল পরিশোধের হার বৃদ্ধি করে।',
  },
  {
    num: '07',
    titleEn: 'Technical Hiring Portal & ISP Academy Interactive Lab Hub',
    titleBn: 'টেকনিক্যাল রিক্রুটমেন্ট পোর্টাল ও ISP একাডেমি ইন্টারঅ্যাক্টিভ ল্যাব হাব',
    summaryEn:
      'Screen job candidates with timed, anti-cheat multi-stage exams (MikroTik/Cisco/Linux CLI sandbox) and continuously certify existing NOC & Field staff across 7 core engineering tracks.',
    summaryBn:
      'অ্যান্টি-চিট টেকনিক্যাল ইন্টারভিউ পোর্টালে যোগ্য ইঞ্জিনিয়ার বাছাই এবং বর্তমান NOC ও ফিল্ড টিমের জন্য ৭টি ট্র্যাকে ইন্টারঅ্যাক্টিভ ল্যাব ও সার্টিফিকেশন কুইজ।',
    outcomeEn: 'Ensures only skilled engineers touch your core network and continuously upskills your team.',
    outcomeBn: 'দক্ষ ইঞ্জিনিয়ার নিয়োগ নিশ্চিত করে এবং বর্তমান টিমের টেকনিক্যাল সক্ষমতা ধারাবাহিকভাবে বাড়ায়।',
  },
  {
    num: '08',
    titleEn: 'White-Label Multi-Tenant SaaS & Cryptographic Anti-Piracy Engine',
    titleBn: 'হোয়াইট-লেবেল মাল্টি-টেন্যান্ট SaaS ও অ্যান্টি-পাইরেসি লাইসেন্সিং',
    summaryEn:
      'Deploy branded ISP portals with custom domains, logos, color themes, 7-day auto-expiring prospect demo links, and domain/IP-bound cryptographic license keys controlled exclusively by the Owner.',
    summaryBn:
      'নিজস্ব ডোমেইন, লোগো ও ব্র্যান্ড কালারে আলাদা ISP পোর্টাল সেটআপ, ৭ দিনের অটো-এক্সপায়ারিং ডেমো লিংক এবং ডোমেইন/IP-লকড অ্যান্টি-পাইরেসি লাইসেন্স।',
    outcomeEn: 'Enables recurring B2B software revenue with full protection against unauthorized copying.',
    outcomeBn: 'অবৈধ কপি প্রতিরোধ করে নিরাপদ রিকারিং সফটওয়্যার বিজনেস পরিচালনার সুযোগ দেয়।',
  },
];

interface WhyUseReason {
  num: string;
  titleEn: string;
  titleBn: string;
  detailEn: string;
  detailBn: string;
}

const WHY_USE_REASONS: WhyUseReason[] = [
  {
    num: '01',
    titleEn: 'One Unified Operating System Instead of 6 Fragile Tools',
    titleBn: '৬টি আলাদা টুলের বদলে একটি সমন্বিত অপারেটিং সিস্টেম',
    detailEn:
      'Most ISPs juggle separate software for billing, OLT monitoring, Excel splitter sheets, manual Winbox scripts, WhatsApp groups, and HR hiring. Our portal unifies network, billing, optical, marketing, media, and staff training under one login.',
    detailBn:
      'অধিকাংশ ISP বিলিং, OLT মনিটর, এক্সেল স্প্লিটার শিট, Winbox, হোয়াটসঅ্যাপ ও স্টাফ ট্রেনিংয়ের জন্য আলাদা সফটওয়্যার ব্যবহার করে। আমাদের পোর্টালে নেটওয়ার্ক থেকে বিলিং ও মার্কেটিং সব এক জায়গায়।',
  },
  {
    num: '02',
    titleEn: 'Direct Revenue Protection & Anti-Leakage Automation',
    titleBn: 'রেভিনিউ লিকেজ বন্ধ ও শতভাগ বিল আদায় অটোমেশন',
    detailEn:
      'Between Rogue Sub-Router/MAC-Sharing detection, strict Reseller wallet pre-deduction, automated expiry cutoffs, and Movie/FTP auto-locking, silent revenue leakage is eliminated from day one.',
    detailBn:
      'অবৈধ লাইন শেয়ারিং (MAC-Bind/TTL) ডিটেকশন, রিসেলার ওয়ালেট কন্ট্রোল, অটোমেটিক লাইন কাটঅফ এবং মুভি সার্ভার অটো-লক সিস্টেমের মাধ্যমে গোপন আয় নষ্ট হওয়া সম্পূর্ণ বন্ধ হয়।',
  },
  {
    num: '03',
    titleEn: 'Strict 8-Role & POP-Locked Accountability',
    titleBn: '৮-রোল RBAC এবং POP-লকড জবাবদিহিতা',
    detailEn:
      'Head of Operations, System Engineer, NOC, Field Engineer, Call Center, Marketing, Reseller, and Client each see only their authorized zone and actions—with every sensitive change recorded in an immutable audit trail.',
    detailBn:
      'হেড অব অপারেশনস, সিস্টেম ইঞ্জিনিয়ার, NOC, ফিল্ড ইঞ্জিনিয়ার, কল সেন্টার, মার্কেটিং, রিসেলার ও ক্লায়েন্ট—প্রত্যেকের আলাদা পারমিশন ও POP লক থাকায় ডেটা চুরি বা ভুল পরিবর্তনের ঝুঁকি থাকে না।',
  },
  {
    num: '04',
    titleEn: 'Lightweight Self-Hosted Speed (Zero Per-Subscriber Tax)',
    titleBn: 'হালকা সেলফ-হোস্টেড পারফরম্যান্স (কোনো পার-ইউজার চার্জ নেই)',
    detailEn:
      'Engineered to run smoothly on an affordable 4GB–8GB RAM local VPS or on-premise Linux box—keeping your customer database inside your own infrastructure with zero hidden per-subscriber royalties.',
    detailBn:
      'মাত্র ৪–৮ জিবি র‍্যামের সাধারণ লোকাল সার্ভারেই দ্রুত চলে, ফলে আপনার গ্রাহক ডেটাবেস সম্পূর্ণ আপনার নিয়ন্ত্রণে থাকে এবং প্রতি ইউজারের জন্য বাড়তি ফি দিতে হয় না।',
  },
];

interface ComparisonRow {
  criterionEn: string;
  criterionBn: string;
  oursEn: string;
  oursBn: string;
  othersEn: string;
  othersBn: string;
}

const COMPARISON_MATRIX: ComparisonRow[] = [
  {
    criterionEn: 'Multi-POP MikroTik & OLT Architecture',
    criterionBn: 'মাল্টি-পপ মাইক্রোটিক ও OLT আর্কিটেকচার',
    oursEn: 'Unified National Multi-POP switcher, bulk backup/push, multi-vendor OLT SNMP & auto-failover',
    oursBn: 'এক পোর্টালে সকল POP সুইচার, বাল্ক ব্যাকআপ/পুশ, মাল্টি-ভেন্ডর OLT SNMP ও অটো-ফেইলওভার',
    othersEn: 'Single-router focus or basic PPPoE sync; requires manual Winbox/OLT logins per POP',
    othersBn: 'শুধুমাত্র সাধারণ PPPoE সিঙ্ক; প্রতিটি POP ও OLT-এর জন্য আলাদা লগইন করতে হয়',
  },
  {
    criterionEn: 'Network Visibility & Fiber Outage Detection',
    criterionBn: 'নেটওয়ার্ক ভিজিবিলিটি ও ফাইবার-কাট ডিটেকশন',
    oursEn: 'Live 3D throughput topology, GIS TJ-Box splice maps & instant Mass LOS fiber-cut correlator',
    oursBn: 'লাইভ ৩ডি থ্রুপুট টপোলজি, GIS TJ-Box স্প্লাইস ম্যাপ এবং ইনস্ট্যান্ট Mass LOS ডিটেকশন',
    othersEn: 'Flat tables only; NOC learns about core fiber cuts only after angry customer calls pile up',
    othersBn: 'শুধুমাত্র সাধারণ টেবিল; গ্রাহক কল না করা পর্যন্ত ফাইবার-কাট বোঝা যায় না',
  },
  {
    criterionEn: 'Regulatory Compliance (BTRC & NBR VAT)',
    criterionBn: 'সরকারি কমপ্লায়েন্স (BTRC ও NBR ভ্যাট)',
    oursEn: 'Built-in BTRC IPDR NAT log explorer + automated Mushak 6.3 VAT invoice & POP P&L ERP',
    oursBn: 'বিল্ট-ইন BTRC IPDR লগ এবং অটোমেটেড মূসক ৬.৩ ভ্যাট চালান ও POP-ভিত্তিক লাভ-ক্ষতি রিপোর্ট',
    othersEn: 'No IPDR module or Mushak 6.3 export; requires separate accounting software & manual Excel',
    othersBn: 'IPDR বা মূসক ৬.৩ সুবিধা নেই; আলাদা অ্যাকাউন্টিং সফটওয়্যার ও এক্সেল লাগে',
  },
  {
    criterionEn: 'Billing Recovery & Zero-Cost Reminders',
    criterionBn: 'বকেয়া আদায় ও ফ্রি রিমাইন্ডার সিস্টেম',
    oursEn: 'Free WhatsApp Bangla/English templates, Walled-Garden Grace Mode & Local Churn Win-Back',
    oursBn: 'ফ্রি বাংলা/ইংরেজি হোয়াটসঅ্যাপ রিমাইন্ডার, ওয়াল্ড-গার্ডেন গ্রেস মোড ও চার্ন উইন-ব্যাক',
    othersEn: 'Paid third-party SMS credits only; harsh instant cutoff drives subscribers to competitors',
    othersBn: 'শুধুমাত্র পেইড SMS গেটওয়ে নির্ভর; হঠাৎ লাইন বিচ্ছিন্ন করায় গ্রাহক বিরক্ত হয়ে চলে যায়',
  },
  {
    criterionEn: 'Anti-Sharing & Bandwidth Protection',
    criterionBn: 'অবৈধ লাইন শেয়ারিং প্রতিরোধ',
    oursEn: 'TTL-1 sub-router & MAC-flap detection, 1-click MAC-Bind & automated Night-Boost FUP guard',
    oursBn: 'TTL-1 ও MAC-ফ্ল্যাপ ডিটেকশন, ১-ক্লিক MAC-বাইন্ড এবং অটো নাইট-বুস্ট FUP গার্ড',
    othersEn: 'No rogue router detection; neighbors share 1 residential line across 4–5 flats undetected',
    othersBn: 'রোগ রাউটার শনাক্তের কোনো ব্যবস্থা নেই; এক লাইন একাধিক বাসায় শেয়ার হয়ে আয় কমে',
  },
  {
    criterionEn: 'Client Selfcare & BDIX Movie/FTP Hub',
    criterionBn: 'ক্লায়েন্ট সেলফ-কেয়ার ও মুভি/FTP পোর্টাল',
    oursEn: 'Integrated Movie/FTP portal with live status & automatic lock on expired/suspended bills',
    oursBn: 'বিল্ট-ইন BDIX মুভি ও FTP পোর্টাল, যা বিল বকেয়া হলে স্বয়ংক্রিয়ভাবে লক হয়ে যায়',
    othersEn: 'Plain invoice-only client page with zero entertainment value or retention hook',
    othersBn: 'শুধুমাত্র সাধারণ ইনভয়েস পেজ; গ্রাহককে ধরে রাখার কোনো বাড়তি সেবা নেই',
  },
  {
    criterionEn: 'Field Marketing CRM & Corporate Sales',
    criterionBn: 'ফিল্ড মার্কেটিং CRM ও কর্পোরেট সেলস',
    oursEn: 'GPS check-in routes, building lead tracker, 1-click Corporate Quotation PDF & Dark Fiber desk',
    oursBn: 'GPS চেক-ইন রুট, লিড ট্র্যাকার, ১-ক্লিক কর্পোরেট কোটেশন PDF এবং ডার্ক ফাইবার ডেস্ক',
    othersEn: 'No field sales tracking or corporate SLA/quotation generator',
    othersBn: 'ফিল্ড মার্কেটিং ট্র্যাকিং বা কর্পোরেট কোটেশন জেনারেটর নেই',
  },
  {
    criterionEn: 'Technical Hiring & Staff Academy Labs',
    criterionBn: 'টেকনিক্যাল রিক্রুটমেন্ট ও স্টাফ একাডেমি ল্যাব',
    oursEn: 'Proctored multi-stage Hiring Exam (CLI Sandbox) + 7-track ISP Academy & Staff Certification Matrix',
    oursBn: 'অ্যান্টি-চিট টেকনিক্যাল ইন্টারভিউ (CLI স্যান্ডবক্স) এবং ৭-ট্র্যাক ISP একাডেমি ও সার্টিফিকেশন ট্র্যাকার',
    othersEn: 'Completely absent in competing ISP billing software',
    othersBn: 'অন্য কোনো ISP বিলিং সফটওয়্যারে এই সুবিধা নেই',
  },
  {
    criterionEn: 'Public Network Status & Transparency',
    criterionBn: 'পাবলিক নেটওয়ার্ক স্ট্যাটাস ও মেইনটেন্যান্স পেজ',
    oursEn: 'Zero-login /status live POP health & scheduled maintenance board that cuts call-center overload',
    oursBn: 'লগইন ছাড়াই /status পেজে লাইভ POP স্ট্যাটাস ও মেইনটেন্যান্স নোটিশ, যা কল সেন্টারের চাপ কমায়',
    othersEn: 'No public outage page; call centers flood during every scheduled splicing window',
    othersBn: 'পাবলিক স্ট্যাটাস পেজ নেই; প্রতি মেইনটেন্যান্সে কল সেন্টারে শত শত ফোন আসে',
  },
  {
    criterionEn: 'Security, Ownership & White-Label SaaS',
    criterionBn: 'সিকিউরিটি, মালিকানা ও হোয়াইট-লেবেল SaaS',
    oursEn: '8-Role POP-locked RBAC, self-hosted data ownership, custom domain branding & anti-piracy keys',
    oursBn: '৮-রোল POP-লকড RBAC, নিজস্ব সার্ভারে ডেটা সুরক্ষা, কাস্টম ব্র্যান্ডিং ও অ্যান্টি-পাইরেসি লাইসেন্স',
    othersEn: 'Shared multi-client cloud databases with weak role separation and recurring per-user lock-in',
    othersBn: 'শেয়ার্ড ক্লাউড ডেটাবেস, দুর্বল রোল কন্ট্রোল এবং আজীবন পার-ইউজার মাসিক খরচের ফাঁদ',
  },
];

export const CompanyServicePresentation: React.FC<CompanyServicePresentationProps> = ({
  companyName,
  brandDomain,
  viewerRoleLabel,
  activePopCount,
  activeTenantCount,
  onNotify,
}) => {
  const [lang, setLang] = useState<LangMode>('en');
  const [viewMode, setViewMode] = useState<DeckViewMode>('full');
  const [slideIdx, setSlideIdx] = useState(0);
  const [copiedPitch, setCopiedPitch] = useState(false);

  // Proposal Format customizer
  const [prospectName, setProspectName] = useState('Prospective ISP / Enterprise Client');
  const [recommendedTier, setRecommendedTier] = useState('National ISP Pro (Up to 10,000 ONUs)');
  const [customOfferNote, setCustomOfferNote] = useState(
    'Includes complimentary 7-day branded trial, MikroTik + OLT onboarding, and staff training.'
  );

  const TOTAL_SLIDES = 5;

  useEffect(() => {
    if (viewMode !== 'slides') return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight') setSlideIdx((s) => Math.min(TOTAL_SLIDES - 1, s + 1));
      if (e.key === 'ArrowLeft') setSlideIdx((s) => Math.max(0, s - 1));
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [viewMode]);

  const formattedProposalText = useMemo(() => {
    const brand = companyName || 'Alo Communications Limited';
    if (lang === 'bn') {
      return [
        `========================================================`,
        `${brand} — এক্সিকিউটিভ সার্ভিস ও পোর্টাল প্রপোজাল`,
        `========================================================`,
        `প্রাপক: ${prospectName}`,
        `প্রস্তাবিত প্যাকেজ: ${recommendedTier}`,
        `পোর্টাল ডোমেইন: ${brandDomain || 'Self-Hosted Custom Domain'}`,
        ``,
        `১. আমাদের কোম্পানি ও পোর্টালে যেসব সার্ভিস পাচ্ছেন:`,
        ...SERVICE_PILLARS.map((s) => `   ${s.num}. ${s.titleBn} — ${s.outcomeBn}`),
        ``,
        `২. কেন আমাদের পোর্টাল সার্ভিস ব্যবহার করবেন:`,
        ...WHY_USE_REASONS.map((r) => `   • ${r.titleBn}: ${r.detailBn}`),
        ``,
        `৩. অন্যদের তুলনায় আমাদের সিস্টেম কেন সেরা:`,
        ...COMPARISON_MATRIX.slice(0, 6).map(
          (row) => `   ✓ ${row.criterionBn}: ${row.oursBn} (অন্যরা: ${row.othersBn})`
        ),
        ``,
        `বিশেষ অফার ও অনবোর্ডিং নোট:`,
        `${customOfferNote}`,
        ``,
        `বিনীত,`,
        `${viewerRoleLabel} — ${brand}`,
      ].join('\n');
    }

    return [
      `========================================================`,
      `${brand} — EXECUTIVE SERVICE & PORTAL PROPOSAL`,
      `========================================================`,
      `Prepared For: ${prospectName}`,
      `Recommended Tier: ${recommendedTier}`,
      `Platform Domain: ${brandDomain || 'Self-Hosted Custom Domain'}`,
      ``,
      `1. CORE SERVICES DELIVERED BY OUR PLATFORM:`,
      ...SERVICE_PILLARS.map((s) => `   ${s.num}. ${s.titleEn} — ${s.outcomeEn}`),
      ``,
      `2. WHY CHOOSE OUR PORTAL SERVICE:`,
      ...WHY_USE_REASONS.map((r) => `   • ${r.titleEn}: ${r.detailEn}`),
      ``,
      `3. WHY WE OUTPERFORM OTHER ISP MANAGEMENT PORTALS:`,
      ...COMPARISON_MATRIX.slice(0, 6).map(
        (row) => `   ✓ ${row.criterionEn}: ${row.oursEn} (vs. Others: ${row.othersEn})`
      ),
      ``,
      `ONBOARDING & COMMERCIAL NOTE:`,
      `${customOfferNote}`,
      ``,
      `Regards,`,
      `${viewerRoleLabel} — ${brand}`,
    ].join('\n');
  }, [lang, companyName, brandDomain, prospectName, recommendedTier, customOfferNote, viewerRoleLabel]);

  const handleCopyProposal = () => {
    navigator.clipboard?.writeText(formattedProposalText).catch(() => {});
    setCopiedPitch(true);
    onNotify?.(
      lang === 'bn'
        ? 'এক্সিকিউটিভ প্রপোজাল ফরম্যাট ক্লিপবোর্ডে কপি হয়েছে।'
        : 'Executive proposal & comparison format copied to clipboard.'
    );
    setTimeout(() => setCopiedPitch(false), 1800);
  };

  const handlePrintDeck = () => {
    window.print();
  };

  const showSection = (index: number) => viewMode === 'full' || slideIdx === index;

  const SLIDE_TITLES = [
    lang === 'bn' ? '০১. এক্সিকিউটিভ কভার' : '01. Executive Cover',
    lang === 'bn' ? '০২. আমাদের সার্ভিসসমূহ' : '02. Services We Deliver',
    lang === 'bn' ? '০৩. কেন আমাদের পোর্টাল' : '03. Why Use Our Portal',
    lang === 'bn' ? '০৪. তুলনামূলক বিশ্লেষণ' : '04. Why We Are Better',
    lang === 'bn' ? '০৫. ক্লায়েন্ট প্রপোজাল ফরম্যাট' : '05. Ready Proposal Format',
  ];

  return (
    <div className="space-y-6">
      {/* Top Executive Deck Controls Bar (hidden on print) */}
      <div className="no-print flex flex-wrap items-center justify-between gap-4 border-b border-slate-800 pb-5">
        <div>
          <div className="flex items-center gap-2 text-xs font-medium text-amber-400">
            <Presentation className="h-4 w-4" />
            <span>
              {lang === 'bn'
                ? `এক্সিকিউটিভ প্রেজেন্টেশন — শুধুমাত্র ${viewerRoleLabel === 'Company Owner' ? 'কোম্পানি ওনার' : 'হেড অব অপারেশনস'}`
                : `Executive Deck · Restricted to ${viewerRoleLabel}`}
            </span>
          </div>
          <h1 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
            {lang === 'bn'
              ? 'কোম্পানি সার্ভিস প্রেজেন্টেশন ও কম্পিটিটিভ প্রপোজাল'
              : 'Company Services Presentation & Competitive Pitch Deck'}
          </h1>
          <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-400">
            <span>{companyName}</span>
            <span aria-hidden="true">·</span>
            <span>{lang === 'bn' ? '৮টি কোর সার্ভিস মডিউল' : '8 Core Service Pillars'}</span>
            <span aria-hidden="true">·</span>
            <span>{lang === 'bn' ? '১০-পয়েন্ট কম্পিটিটর তুলনা' : '10-Point Competitor Matrix'}</span>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Language Switcher */}
          <div className="flex items-center rounded-lg bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setLang('en')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                lang === 'en' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => setLang('bn')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                lang === 'bn' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              বাংলা (Bangla)
            </button>
          </div>

          {/* Deck View Switcher */}
          <div className="flex items-center rounded-lg bg-slate-900 p-1">
            <button
              type="button"
              onClick={() => setViewMode('full')}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'full' ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {lang === 'bn' ? 'সম্পূর্ণ ভিউ' : 'Full Deck'}
            </button>
            <button
              type="button"
              onClick={() => {
                setViewMode('slides');
                setSlideIdx(0);
              }}
              className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap ${
                viewMode === 'slides' ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              {lang === 'bn' ? 'স্লাইড প্রেজেন্টার' : 'Slide Presenter'}
            </button>
          </div>

          <button
            type="button"
            onClick={handleCopyProposal}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50 hover:text-white whitespace-nowrap"
          >
            {copiedPitch ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            <span>{copiedPitch ? (lang === 'bn' ? 'কপি হয়েছে' : 'Copied') : lang === 'bn' ? 'প্রপোজাল কপি' : 'Copy Proposal'}</span>
          </button>

          <button
            type="button"
            onClick={handlePrintDeck}
            className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-cyan-500 whitespace-nowrap"
          >
            <Printer className="h-3.5 w-3.5" />
            <span>{lang === 'bn' ? 'প্রিন্ট / PDF' : 'Print / PDF'}</span>
          </button>
        </div>
      </div>

      {/* Slide Navigator Bar (only in Slide Presenter mode) */}
      {viewMode === 'slides' && (
        <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-800 bg-[#0b1222] px-4 py-3">
          <div className="flex flex-wrap items-center gap-1.5">
            {SLIDE_TITLES.map((title, idx) => (
              <button
                key={title}
                type="button"
                onClick={() => setSlideIdx(idx)}
                className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                  slideIdx === idx
                    ? 'bg-cyan-500/20 text-cyan-300'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {title}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              disabled={slideIdx === 0}
              onClick={() => setSlideIdx((s) => Math.max(0, s - 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 disabled:opacity-40"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Prev
            </button>
            <span className="font-mono text-xs text-slate-400 tabular-nums">
              {slideIdx + 1} / {TOTAL_SLIDES}
            </span>
            <button
              type="button"
              disabled={slideIdx === TOTAL_SLIDES - 1}
              onClick={() => setSlideIdx((s) => Math.min(TOTAL_SLIDES - 1, s + 1))}
              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-slate-500 disabled:opacity-40"
            >
              Next
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* ===================================================================== */}
      {/* SLIDE 1: EXECUTIVE COVER & VALUE PROPOSITION                          */}
      {/* ===================================================================== */}
      {showSection(0) && (
        <section className="rounded-xl border border-slate-800 bg-[#0b1222] p-7 lg:p-9">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
              <Building2 className="h-4 w-4" />
              <span>
                {companyName} {brandDomain ? `· ${brandDomain}` : ''}
              </span>
            </div>
            <h2 className="mt-3 font-display text-3xl font-bold leading-tight tracking-tight text-white lg:text-4xl [text-wrap:balance]">
              {lang === 'bn'
                ? 'বাংলাদেশের আধুনিক ISP ও NTTN অপারেশনের জন্য সম্পূর্ণ অল-ইন-ওয়ান ম্যানেজমেন্ট ও বিলিং প্ল্যাটফর্ম'
                : 'The Complete All-in-One Operating System for Modern National ISPs & Broadband Carriers'}
            </h2>
            <p className="mt-4 text-sm leading-relaxed text-slate-300 lg:text-base">
              {lang === 'bn'
                ? 'একটি সমন্বিত পোর্টালে মাল্টি-পপ মাইক্রোটিক কোর কন্ট্রোল, লাইভ OLT/ONU অপটিক্যাল মনিটরিং, অটোমেটেড বিলিং ও মূসক ৬.৩ ভ্যাট ERP, BTRC IPDR কমপ্লায়েন্স, ক্লায়েন্ট মুভি/FTP পোর্টাল, টেকনিক্যাল রিক্রুটমেন্ট এবং স্টাফ একাডেমি—সবকিছু সম্পূর্ণ আপনার নিজস্ব সার্ভারে।'
                : 'We unify Multi-POP MikroTik automation, live multi-vendor OLT/ONU optical telemetry, automated billing & Mushak 6.3 VAT ERP, BTRC IPDR compliance, BDIX Movie/FTP selfcare, technical hiring assessments, and an interactive engineering academy inside a single self-hosted portal.'}
            </p>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-4 border-t border-slate-800 pt-6 lg:grid-cols-4">
            <div>
              <div className="font-mono text-2xl font-bold text-cyan-300 tabular-nums">8 Portals</div>
              <div className="mt-1 text-xs text-slate-400">
                {lang === 'bn'
                  ? 'হেড অপস থেকে ক্লায়েন্ট সেলফ-কেয়ার পর্যন্ত রোল-লকড অ্যাক্সেস'
                  : 'Role-locked workspaces from Head Ops to Client Selfcare'}
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold text-emerald-300 tabular-nums">
                {activePopCount ? `${activePopCount} POPs` : activeTenantCount ? `${activeTenantCount} ISPs` : 'Multi-POP'}
              </div>
              <div className="mt-1 text-xs text-slate-400">
                {lang === 'bn'
                  ? 'ন্যাশনাল মাল্টি-পপ সুইচার ও অটো ফেইলওভার আর্কিটেকচার'
                  : 'National Multi-POP orchestration & auto-failover ready'}
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold text-amber-300 tabular-nums">৳0 / User</div>
              <div className="mt-1 text-xs text-slate-400">
                {lang === 'bn'
                  ? 'কোনো হিডেন পার-সাবস্ক্রাইবার ফি বা SMS গেটওয়ে ফাঁদ নেই'
                  : 'Zero per-subscriber tax & free WhatsApp reminder templates'}
              </div>
            </div>
            <div>
              <div className="font-mono text-2xl font-bold text-slate-100 tabular-nums">4–8 GB RAM</div>
              <div className="mt-1 text-xs text-slate-400">
                {lang === 'bn'
                  ? 'সাশ্রয়ী লোকাল VPS বা অন-প্রিমাইজ লিনাক্স সার্ভারে হাই-স্পিড রান'
                  : 'Lightweight self-hosted deployment with full data ownership'}
              </div>
            </div>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* SLIDE 2: COMPLETE CATALOG OF SERVICES WE DELIVER                      */}
      {/* ===================================================================== */}
      {showSection(1) && (
        <section className="rounded-xl border border-slate-800 bg-[#0b1222] p-6 lg:p-8">
          <div className="border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
              <Layers className="h-4 w-4" />
              <span>{lang === 'bn' ? 'অধ্যায় ০২ — সার্ভিস ক্যাটালগ' : 'Chapter 02 · Service Portfolio'}</span>
            </div>
            <h2 className="mt-1 text-xl font-bold text-slate-100">
              {lang === 'bn'
                ? 'আমাদের কোম্পানি ও পোর্টালে আমরা কী কী সার্ভিস দিচ্ছি'
                : 'What Services Our Company & Portal Platform Delivers'}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {lang === 'bn'
                ? 'হোম ব্রডব্যান্ড, কর্পোরেট ডেটা, রিসেলার নেটওয়ার্ক এবং ন্যাশনাল ক্যারিয়ার পরিচালনার পূর্ণাঙ্গ ৮টি স্তম্ভ।'
                : 'Eight production-ready operational pillars built specifically for ISP owners, NOC teams, and enterprise broadband growth.'}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-x-8 gap-y-6 md:grid-cols-2">
            {SERVICE_PILLARS.map((pillar) => (
              <div
                key={pillar.num}
                className="border-b border-slate-800/70 pb-5 last:border-b-0 md:[&:nth-last-child(-n+2)]:border-b-0"
              >
                <div className="flex items-baseline gap-2.5">
                  <span className="font-mono text-xs font-bold text-cyan-400 tabular-nums">
                    {pillar.num}.
                  </span>
                  <h3 className="text-sm font-bold text-slate-100">
                    {lang === 'bn' ? pillar.titleBn : pillar.titleEn}
                  </h3>
                </div>
                <p className="mt-2 text-xs leading-relaxed text-slate-300">
                  {lang === 'bn' ? pillar.summaryBn : pillar.summaryEn}
                </p>
                <p className="mt-2 text-xs font-medium text-emerald-400">
                  {lang === 'bn' ? `ব্যবসায়িক সুফল: ${pillar.outcomeBn}` : `Business Impact: ${pillar.outcomeEn}`}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* SLIDE 3: WHY CLIENTS & ISPs MUST USE OUR PORTAL SERVICE               */}
      {/* ===================================================================== */}
      {showSection(2) && (
        <section className="rounded-xl border border-slate-800 bg-[#0b1222] p-6 lg:p-8">
          <div className="border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2 text-xs font-medium text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
              <span>{lang === 'bn' ? 'অধ্যায় ০৩ — ভ্যালু প্রপোজিশন' : 'Chapter 03 · Business Case'}</span>
            </div>
            <h2 className="mt-1 text-xl font-bold text-slate-100">
              {lang === 'bn'
                ? 'কেন আমাদের পোর্টাল সার্ভিস ব্যবহার করবেন?'
                : 'Why ISPs & Corporate Teams Should Adopt Our Portal Service'}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {lang === 'bn'
                ? 'খরচ কমানো, রেভিনিউ লিকেজ বন্ধ করা এবং টিমের পূর্ণাঙ্গ জবাবদিহিতা নিশ্চিত করার ৪টি মূল কারণ।'
                : 'Four measurable operational advantages that immediately pay for the platform through revenue recovery and efficiency.'}
            </p>
          </div>

          <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-2">
            {WHY_USE_REASONS.map((reason) => (
              <div
                key={reason.num}
                className="rounded-xl border border-slate-800/90 bg-[#0e172a] p-5"
              >
                <div className="flex items-center gap-2">
                  <span className="font-mono text-xs font-bold text-amber-400 tabular-nums">
                    {reason.num}.
                  </span>
                  <h3 className="text-sm font-bold text-slate-100">
                    {lang === 'bn' ? reason.titleBn : reason.titleEn}
                  </h3>
                </div>
                <p className="mt-2.5 text-xs leading-relaxed text-slate-300">
                  {lang === 'bn' ? reason.detailBn : reason.detailEn}
                </p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* SLIDE 4: WHY OURS IS BETTER THAN OTHER ISP PORTALS (COMPARISON TABLE) */}
      {/* ===================================================================== */}
      {showSection(3) && (
        <section className="rounded-xl border border-slate-800 bg-[#0b1222] p-6 lg:p-8">
          <div className="border-b border-slate-800 pb-4">
            <div className="flex items-center gap-2 text-xs font-medium text-amber-400">
              <Globe className="h-4 w-4" />
              <span>{lang === 'bn' ? 'অধ্যায় ০৪ — কম্পিটিটিভ অ্যাডভান্টেজ' : 'Chapter 04 · Competitive Edge'}</span>
            </div>
            <h2 className="mt-1 text-xl font-bold text-slate-100">
              {lang === 'bn'
                ? 'অন্যদের তুলনায় আমাদের পোর্টাল কেন সেরা? (সরাসরি তুলনা)'
                : 'Why Our Platform Outperforms Other ISP Billing & Management Portals'}
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              {lang === 'bn'
                ? 'প্রচলিত সাধারণ বিলিং সফটওয়্যারের সাথে আমাদের এন্টারপ্রাইজ সিস্টেমের ১০টি বাস্তব পার্থক্য।'
                : 'Ten concrete engineering and commercial capabilities that separate our platform from conventional ISP billing tools.'}
            </p>
          </div>

          <div className="mt-5 overflow-x-auto">
            <table className="w-full min-w-[780px] text-left text-xs">
              <thead>
                <tr className="border-b border-slate-800 text-[11px] text-slate-400">
                  <th className="w-[24%] py-3 pr-4 font-semibold">
                    {lang === 'bn' ? 'তুলনার ক্ষেত্র' : 'Evaluation Area'}
                  </th>
                  <th className="w-[40%] py-3 px-4 font-semibold text-emerald-300">
                    {lang === 'bn' ? `আমাদের প্ল্যাটফর্ম (${companyName})` : `Our Platform (${companyName})`}
                  </th>
                  <th className="w-[36%] py-3 pl-4 font-semibold text-slate-500">
                    {lang === 'bn' ? 'প্রচলিত অন্যান্য ISP পোর্টাল' : 'Other / Legacy ISP Software'}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {COMPARISON_MATRIX.map((row, idx) => (
                  <tr key={idx} className="align-top hover:bg-slate-900/40">
                    <td className="py-3.5 pr-4 font-semibold text-slate-100">
                      <span className="mr-1.5 font-mono text-[11px] text-slate-500 tabular-nums">
                        {String(idx + 1).padStart(2, '0')}.
                      </span>
                      {lang === 'bn' ? row.criterionBn : row.criterionEn}
                    </td>
                    <td className="py-3.5 px-4 text-slate-200">
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span>{lang === 'bn' ? row.oursBn : row.oursEn}</span>
                      </div>
                    </td>
                    <td className="py-3.5 pl-4 text-slate-400">
                      <div className="flex items-start gap-2">
                        <XCircle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-rose-400/75" />
                        <span>{lang === 'bn' ? row.othersBn : row.othersEn}</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {/* ===================================================================== */}
      {/* SLIDE 5: READY-TO-SEND EXECUTIVE PROPOSAL FORMAT                      */}
      {/* ===================================================================== */}
      {showSection(4) && (
        <section className="rounded-xl border border-slate-800 bg-[#0b1222] p-6 lg:p-8">
          <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800 pb-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-medium text-cyan-400">
                <FileText className="h-4 w-4" />
                <span>{lang === 'bn' ? 'অধ্যায় ০৫ — প্রপোজাল ফরম্যাট' : 'Chapter 05 · Pitch Proposal Builder'}</span>
              </div>
              <h2 className="mt-1 text-xl font-bold text-slate-100">
                {lang === 'bn'
                  ? 'ক্লায়েন্ট ও ISP ওনারদের পাঠানোর জন্য রেডি প্রপোজাল ফরম্যাট'
                  : 'Ready-to-Send Executive Pitch & Proposal Format'}
              </h2>
              <p className="mt-1 text-xs text-slate-400">
                {lang === 'bn'
                  ? 'ক্লায়েন্টের নাম ও প্যাকেজ বসিয়ে সরাসরি হোয়াটসঅ্যাপ, ইমেইল বা প্রিন্টেড প্রপোজাল হিসেবে ব্যবহার করুন।'
                  : 'Customize the recipient name, tier, and onboarding note below, then copy or print as a boardroom-ready proposal.'}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyProposal}
              className="no-print inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 whitespace-nowrap"
            >
              {copiedPitch ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
              <span>{copiedPitch ? (lang === 'bn' ? 'কপি সম্পন্ন!' : 'Copied!') : lang === 'bn' ? 'সম্পূর্ণ ফরম্যাট কপি করুন' : 'Copy Full Proposal'}</span>
            </button>
          </div>

          <div className="no-print mt-5 grid grid-cols-1 gap-4 md:grid-cols-3">
            <div>
              <label className="block text-xs font-medium text-slate-400">
                {lang === 'bn' ? 'ক্লায়েন্ট / ISP কোম্পানির নাম' : 'Prospect / Client Company Name'}
              </label>
              <input
                type="text"
                value={prospectName}
                onChange={(e) => setProspectName(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400">
                {lang === 'bn' ? 'প্রস্তাবিত প্যাকেজ / প্ল্যান' : 'Recommended Plan / Package'}
              </label>
              <select
                value={recommendedTier}
                onChange={(e) => setRecommendedTier(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              >
                <option value="Starter ISP Suite (Up to 1,000 ONUs)">Starter ISP Suite (Up to 1,000 ONUs)</option>
                <option value="National ISP Pro (Up to 10,000 ONUs)">National ISP Pro (Up to 10,000 ONUs)</option>
                <option value="NTTN Carrier Unlimited (50,000+ ONUs)">NTTN Carrier Unlimited (50,000+ ONUs)</option>
                <option value="Dedicated Corporate DIA + SLA Portal">Dedicated Corporate DIA + SLA Portal</option>
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400">
                {lang === 'bn' ? 'বিশেষ অফার / অনবোর্ডিং নোট' : 'Commercial / Onboarding Note'}
              </label>
              <input
                type="text"
                value={customOfferNote}
                onChange={(e) => setCustomOfferNote(e.target.value)}
                className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="mt-5 overflow-hidden rounded-xl border border-slate-800 bg-[#060b16]">
            <div className="flex items-center justify-between border-b border-slate-800/80 px-4 py-2 text-[11px] text-slate-400">
              <span>
                {lang === 'bn'
                  ? 'প্রিভিউ — হোয়াটসঅ্যাপ / ইমেইল / প্রিন্ট রেডি ফরম্যাট'
                  : 'Live Preview — WhatsApp, Email & Executive Print Format'}
              </span>
              <span className="font-mono text-slate-500">{lang === 'bn' ? 'BN' : 'EN'}</span>
            </div>
            <pre className="max-h-[420px] overflow-y-auto whitespace-pre-wrap p-5 font-sans text-xs leading-relaxed text-slate-200">
              {formattedProposalText}
            </pre>
          </div>
        </section>
      )}
    </div>
  );
};

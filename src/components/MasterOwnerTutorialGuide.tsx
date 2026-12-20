import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  BookOpen,
  Briefcase,
  Building2,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Circle,
  Clock,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  GitCompare,
  Globe,
  Headphones,
  HelpCircle,
  KeyRound,
  Layers,
  Mail,
  MessageSquare,
  Palette,
  Presentation,
  Radio,
  Router,
  Search,
  Server,
  Shield,
  ShieldCheck,
  Sliders,
  Sparkles,
  Store,
  Terminal,
  TrendingUp,
  Users,
  Wrench,
} from 'lucide-react';
import { downloadCompleteSetupGuidePdf } from '../utils/deploymentGuidePdf';
import { PrintableSetupGuideModal } from './PrintableSetupGuideModal';

export type TutorialTargetTab =
  | 'tenants'
  | 'team-access'
  | 'accounts-desk'
  | 'installer-desk'
  | 'helpdesk-desk'
  | 'demo-leads'
  | 'single-resellers'
  | 'sales-hub'
  | 'migration'
  | 'licenses'
  | 'demos'
  | 'analytics'
  | 'whitelabel'
  | 'presentation'
  | 'growth-control'
  | 'iig-control'
  | 'edge-shield'
  | 'security-governance'
  | 'secrets-vault';

interface MasterOwnerTutorialGuideProps {
  onNavigateTab: (tab: TutorialTargetTab) => void;
  onOpenShowcase?: () => void;
  tenantCount: number;
  activeLicenseCount: number;
}

type Lang = 'bn' | 'en';
type GuideSubSection = 'sales-domain' | 'pro-setup' | 'panel-guide';
type GuideCategory = 'all' | 'clients-sales' | 'licensing-security' | 'network-ops' | 'branding-vault';

interface TabGuideItem {
  id: TutorialTargetTab;
  category: Exclude<GuideCategory, 'all'>;
  icon: React.ComponentType<{ className?: string }>;
  tabLabel: string;
  titleBn: string;
  titleEn: string;
  summaryBn: string;
  summaryEn: string;
  whenToUseBn: string;
  whenToUseEn: string;
  capabilitiesBn: string[];
  capabilitiesEn: string[];
  stepsBn: string[];
  stepsEn: string[];
}

const TAB_GUIDES: TabGuideItem[] = [
  {
    id: 'tenants',
    category: 'clients-sales',
    icon: Building2,
    tabLabel: 'Tenants & Licenses',
    titleBn: 'ISP কোম্পানি (Tenant) ও মডিউল লাইসেন্স কন্ট্রোল',
    titleEn: 'ISP Tenants & Per-Module Licensing Control',
    summaryBn:
      'এখান থেকে নতুন ISP কোম্পানি অ্যাড করতে পারবেন, তাদের সাবস্ক্রিপশন প্ল্যান, ONU লিমিট, ডোমেইন, এবং কোন কোন মডিউল (যেমন ABX ERP, OLT EMS, FTTx GIS) চালু থাকবে তা ১-ক্লিকে কন্ট্রোল করতে পারবেন।',
    summaryEn:
      'Add new ISP client companies, configure their SaaS tier, ONU cap, custom domain, active/suspended lock status, and toggle individual modules (ABX ERP, OLT EMS, FTTx GIS, etc.) per tenant.',
    whenToUseBn: 'নতুন ISP ক্লায়েন্ট অনবোর্ড করার সময়, মাসিক বিল বকেয়া হলে পোর্টাল সাসপেন্ড করতে, বা অ্যাড-অন মডিউল চালু/বন্ধ করতে।',
    whenToUseEn: 'When onboarding a new ISP client, suspending overdue accounts, or enabling/disabling paid add-on modules.',
    capabilitiesBn: [
      'নতুন ISP অর্গানাইজেশন তৈরি ও এডিট করা (কোম্পানির নাম, ডোমেইন, লোগো, কালার ও ONU লিমিট)',
      'বিল বকেয়া হলে ১-ক্লিকে Tenant Suspend / Lock বা Reactivate করা (সাসপেন্ড করলে ক্লায়েন্ট লক স্ক্রিন দেখবে)',
      'Per-Tenant Module Builder দিয়ে প্রতিটি ISP-র জন্য আলাদা আলাদা মডিউল অন/অফ ও মাসিক বিল হিসাব করা',
      '১-ক্লিকে যেকোনো ISP ক্লায়েন্টের /head, /system বা /noc পোর্টাল লাইভ প্রিভিউ করা',
    ],
    capabilitiesEn: [
      'Create & edit ISP client organizations (company name, custom domain, brand color, ONU limit)',
      '1-click Suspend / Reactivate tenant portals if SaaS subscription payment is overdue',
      'Configure per-tenant feature toggles (Core ISP, FTTx GIS, ABX Biometric ERP, OTT, CCTV, SIP AI)',
      'Launch instant live preview into any tenant’s /head, /system, or /noc workspace',
    ],
    stepsBn: [
      'উপরের "+ Add Client Organization" বাটনে ক্লিক করে ISP-র নাম, ডোমেইন ও প্ল্যান দিন।',
      'তালিকা থেকে ISP সিলেক্ট করে নিচের "Module Licensing Builder"-এ প্রয়োজনীয় মডিউলগুলো চালু করুন।',
      'ক্লায়েন্টের বিল শেষ হলে "Suspend" বাটনে ক্লিক করুন, পেমেন্ট পেলে "Extend +1 Yr" বা "Activate" দিন।',
    ],
    stepsEn: [
      'Click "+ Add Client Organization" to register the ISP name, custom domain, and SaaS plan.',
      'Select the tenant and toggle specific add-on modules inside the Module Licensing Builder.',
      'Use "Suspend" for overdue tenants or "Extend +1 Yr" after receiving renewal payment.',
    ],
  },
  {
    id: 'secrets-vault',
    category: 'branding-vault',
    icon: KeyRound,
    tabLabel: 'Secrets & Gateways',
    titleBn: 'API Key, পেমেন্ট গেটওয়ে ও Webhook সিক্রেট ভল্ট',
    titleEn: 'API Keys, Payment Gateways & Webhook Secrets Vault',
    summaryBn:
      'কোনো কোড বা .env ফাইল এডিট না করেই সরাসরি ওয়েবসাইট থেকে SSLCommerz, bKash, Nagad, ZKTeco/Hikvision ADMS Secret, OLT Encryption Key, Resend Email, Telegram Bot এবং WhatsApp Bridge সেট ও টেস্ট করতে পারবেন।',
    summaryEn:
      'Manually enter, rotate, test, and save SSLCommerz, bKash/Nagad, ADMS biometric webhook secret, OLT AES-256 encryption key, FreeRADIUS secret, Resend Email, Telegram, and WhatsApp Bridge directly from the browser.',
    whenToUseBn: 'প্রথমবার ওয়েবসাইট লাইভ করার সময় অথবা যখন আপনার নিজের পেমেন্ট গেটওয়ে / SMS / Biometric ডিভাইস কানেক্ট করবেন।',
    whenToUseEn: 'During initial production setup or whenever connecting live payment gateways, email, Telegram, or biometric hardware.',
    capabilitiesBn: [
      'SSLCommerz Store ID, Store Password এবং Sandbox / Live মোড সুইচ করা',
      'ADMS Biometric Secret, OLT 256-bit Encryption Key ও FreeRADIUS Secret ১-ক্লিকে জেনারেট ও সেভ করা',
      'Resend Email API Key, Telegram Bot Token এবং WhatsApp Bridge URL সেভ করা',
      'প্রতিটি সেকশনে "Test Gateways / Test Security / Test Messaging" বাটনে ক্লিক করে কানেকশন যাচাই করা',
    ],
    capabilitiesEn: [
      'Configure SSLCommerz Store ID, Store Password, IPN Base URL, and Sandbox vs Live mode toggle',
      '1-click generate & save ADMS Webhook Secret, OLT 256-bit AES Encryption Key (auto re-encrypts OLTs), and FreeRADIUS Secret',
      'Configure Resend Email API Key, Telegram NOC Alert Bot Token, WhatsApp Bridge URL, and bKash/Nagad credentials',
      'Verify Live vs Safe Sandbox Fallback status using the 1-click connection test buttons',
    ],
    stepsBn: [
      'এই ট্যাবে গিয়ে যে যে সার্ভিস লাইভ করবেন শুধু সেগুলোর ফিল্ড পূরণ করুন (খালি রাখলে অটো Sandbox মোডে চলবে)।',
      'ADMS বা OLT Key না থাকলে "Generate Random Secret / 256-bit Key" বাটনে ক্লিক করুন।',
      'নিচের "Save Vault Configuration" বাটনে ক্লিক করুন এবং "Test" বাটন চেপে সবকিছু OK আছে কিনা দেখুন।',
    ],
    stepsEn: [
      'Fill in only the integrations you want live (blank keys automatically run safely in Sandbox/Demo mode).',
      'Use "Generate Random Secret" or "Generate 256-bit Key" for biometric ADMS and OLT vault keys.',
      'Click "Save Vault Configuration" and click the Test buttons to verify runtime readiness.',
    ],
  },
  {
    id: 'demo-leads',
    category: 'clients-sales',
    icon: Mail,
    tabLabel: 'Demo Leads & Service Requests',
    titleBn: 'পাবলিক ওয়েবসাইট থেকে আসা ডেমো ও সার্ভিস রিকোয়েস্ট',
    titleEn: 'Public Website Demo Leads & Service Requests',
    summaryBn:
      'আপনার পাবলিক ল্যান্ডিং পেজ (/) থেকে যেসব ISP মালিক ডেমো বা বান্ডেল অর্ডারের রিকোয়েস্ট পাঠাবে, সেগুলোর সব লিড, ফোন নাম্বার ও অটো-জেনারেটেড ৪৮ ঘণ্টার ডেমো আইডি/পাসওয়ার্ড এখানে জমা থাকবে।',
    summaryEn:
      'Tracks every ISP prospect who submits the demo request or bundle order form on your public landing page (/), along with their phone, ISP name, and auto-generated 48-hour /head & /system credentials.',
    whenToUseBn: 'প্রতিদিন সকালে ও বিকালে নতুন কাস্টমার লিড চেক করে ফলো-আপ কল করার জন্য।',
    whenToUseEn: 'Check daily to follow up with incoming ISP prospects and convert demo users into paying tenants.',
    capabilitiesBn: [
      'পাবলিক পেজ থেকে আসা প্রতিটি Demo Request-এর নাম, ISP নাম, ফোন ও ইমেইল দেখা',
      'কাস্টমারের জন্য অটো-তৈরি হওয়া /head এবং /system ডেমো লগইন ক্রেডেনশিয়াল ও মেয়াদ দেখা',
      'Resend Email দিয়ে ইমেইল ডেলিভারি হয়েছে নাকি Sandbox মোডে তৈরি হয়েছে তা ট্র্যাক করা',
    ],
    capabilitiesEn: [
      'View all incoming demo requests with prospect Name, ISP Company, Phone, Email, and selected service bundle',
      'Inspect auto-generated temporary /head and /system demo credentials and 48-hour expiration window',
      'Track Resend email dispatch status and lead follow-up workflow',
    ],
    stepsBn: [
      'নতুন লিড এলে কাস্টমারের ফোন ও চাহিদা (Core ISP / ABX ERP / Super Bundle) দেখে নিন।',
      'ইমেইল না গেলে এখান থেকে ক্রেডেনশিয়াল কপি করে WhatsApp-এ পাঠিয়ে দিন।',
      'ডিল কনফার্ম হলে "Tenants & Licenses" ট্যাবে গিয়ে তাদের স্থায়ী অ্যাকাউন্ট তৈরি করুন।',
    ],
    stepsEn: [
      'Review newly submitted leads, phone numbers, and requested service bundles.',
      'Copy credentials to share via WhatsApp if Resend email is still in Sandbox mode.',
      'Once converted, provision their permanent account in the "Tenants & Licenses" tab.',
    ],
  },
  {
    id: 'single-resellers',
    category: 'clients-sales',
    icon: Store,
    tabLabel: 'Single Reseller Store',
    titleBn: 'সিঙ্গেল রিসেলার / মাইক্রো-ISP অর্ডার ও প্ল্যান ডেস্ক',
    titleEn: 'Single Reseller & Micro-ISP Order Desk',
    summaryBn:
      'ছোট সাব-ISP বা সিঙ্গেল রিসেলাররা যারা শুধুমাত্র একটি রিসেলার/মাইক্রো-ISP পোর্টাল কিনতে চায়, তাদের অর্ডার, প্ল্যান ও অ্যাক্টিভেশন এখান থেকে পরিচালনা করতে পারবেন।',
    summaryEn:
      'Manage standalone Single Reseller and Micro-ISP software orders, monthly tiers, activation status, and billing approvals.',
    whenToUseBn: 'যখন কোনো ছোট এলাকা-ভিত্তিক রিসেলার বা সাব-ISP আলাদা সফটওয়্যার সাবস্ক্রিপশন অর্ডার করবে।',
    whenToUseEn: 'When approving or managing orders from small local MAC resellers or micro-ISPs.',
    capabilitiesBn: [
      'Micro-ISP ও Single Reseller অর্ডার লিস্ট দেখা ও স্ট্যাটাস আপডেট করা',
      'অর্ডার অ্যাপ্রুভ করে রিসেলার পোর্টাল অ্যাক্টিভ করা',
      'সিঙ্গেল মডিউল সেলস ও মাসিক রিকারিং ইনকাম ট্র্যাক করা',
    ],
    capabilitiesEn: [
      'Review incoming Single Reseller / Micro-ISP orders and customer details',
      'Approve, activate, or suspend standalone reseller packages',
      'Track recurring revenue from micro-ISP subscriptions',
    ],
    stepsBn: [
      'পেন্ডিং অর্ডার লিস্ট থেকে নতুন রিসেলার অর্ডার চেক করুন।',
      'পেমেন্ট কনফার্ম হলে অর্ডার Approve করে অ্যাক্সেস অ্যাক্টিভ করুন।',
    ],
    stepsEn: [
      'Review pending orders in the Single Reseller queue.',
      'Verify payment and activate the reseller’s portal access.',
    ],
  },
  {
    id: 'sales-hub',
    category: 'clients-sales',
    icon: TrendingUp,
    tabLabel: 'Sales CRM, Invoices & Onboarding',
    titleBn: 'সেলস CRM পাইপলাইন, SaaS ইনভয়েস ও অনবোর্ডিং',
    titleEn: 'Sales CRM Pipeline, SaaS Invoices & Onboarding',
    summaryBn:
      'আপনার সফটওয়্যার কোম্পানির B2B সেলস পাইপলাইন (Lead → Demo → Proposal → Won), ক্লায়েন্টদের মাসিক SaaS ইনভয়েস তৈরি ও B2B সাপোর্ট টিকেট ম্যানেজমেন্ট এখানে পাবেন।',
    summaryEn:
      'Full B2B software vendor CRM: track ISP prospect stages, generate monthly SaaS subscription invoices, manage onboarding checklists, and resolve tenant B2B tickets.',
    whenToUseBn: 'মাসের শুরুতে সব ISP ক্লায়েন্টের SaaS বিল/ইনভয়েস ইস্যু করতে এবং সেলস ফলো-আপ ম্যানেজ করতে।',
    whenToUseEn: 'At monthly SaaS billing cycles to issue tenant invoices and track B2B sales deals.',
    capabilitiesBn: [
      'ISP প্রস্পেক্ট লিড পাইপলাইন ট্র্যাক করা (New, Contacted, Demo Scheduled, Negotiating, Won)',
      'ক্লায়েন্টদের জন্য মাসিক SaaS সাবস্ক্রিপশন ইনভয়েস জেনারেট ও পেইড মার্ক করা',
      'নতুন ISP অনবোর্ডিং টাস্ক ও B2B সাপোর্ট টিকেট সমাধান করা',
    ],
    capabilitiesEn: [
      'Manage B2B ISP prospect pipeline from initial contact through closed-won',
      'Issue and mark paid SaaS subscription invoices for each ISP tenant',
      'Track tenant onboarding milestones and handle B2B vendor support tickets',
    ],
    stepsBn: [
      'নতুন সম্ভাব্য ISP ক্লায়েন্টকে CRM-এ অ্যাড করে স্টেজ আপডেট রাখুন।',
      'মাসিক বিলিংয়ের সময় Invoices সেকশন থেকে ইনভয়েস তৈরি করে ক্লায়েন্টকে পাঠান।',
    ],
    stepsEn: [
      'Add prospective ISP owners to the CRM pipeline and update deal stages.',
      'Generate monthly SaaS invoices and record tenant payments.',
    ],
  },
  {
    id: 'migration',
    category: 'network-ops',
    icon: GitCompare,
    tabLabel: 'Express Migration Wizard',
    titleBn: 'এক্সপ্রেস ISP মাইগ্রেশন ও প্যারালাল রান রিকনসিলিয়েশন',
    titleEn: 'Express Migration Wizard & Parallel Run Reconciliation',
    summaryBn:
      'যেকোনো ISP যদি পুরনো সফটওয়্যার (যেমন পুরনো বিলিং বা MikroTik/Juniper) থেকে আমাদের সিস্টেমে শিফট করতে চায়, তবে কোনো ডাউনটাইম ছাড়াই কাস্টমার ইমপোর্ট, PPPoE সেশন ম্যাচিং ও bKash/Nagad বিলিং রিকনসিলিয়েশন করতে পারবেন।',
    summaryEn:
      'Migrate an existing ISP from legacy billing/RADIUS systems with zero downtime: import subscribers, compare Legacy vs Portal active PPPoE sessions side-by-side, reconcile bKash/Nagad collections, and keep 1-click rollback scripts ready.',
    whenToUseBn: 'কোনো চালু ISP-কে পুরনো সফটওয়্যার থেকে আপনার প্ল্যাটফর্মে নিরাপদে স্থানান্তর করার সময়।',
    whenToUseEn: 'Whenever migrating an active ISP with live subscribers onto your platform without service interruption.',
    capabilitiesBn: [
      'MikroTik RouterOS / Juniper Junos NAS স্ন্যাপশট ও সেফ Rollback স্ক্রিপ্ট তৈরি',
      'Parallel Run Reconciliation Dashboard: Legacy vs Portal PPPoE সেশন তুলনা',
      'দৈনিক bKash ও Nagad কালেকশন লেজার তুলনা এবং Discrepancy (গড়মিল) অ্যালার্ট চেক',
    ],
    capabilitiesEn: [
      'Generate safe RouterOS / Junos cutover and instant rollback scripts',
      'Compare Legacy vs Portal active PPPoE session counts side-by-side in Parallel Run Dashboard',
      'Reconcile daily bKash/Nagad billing ledgers with automatic discrepancy alerts',
    ],
    stepsBn: [
      'ধাপ ১-এ রাউটার ভেন্ডর ও পুরনো ডেটা স্ন্যাপশট ইমপোর্ট করুন।',
      'Parallel Run Dashboard-এ Legacy vs Portal PPPoE সংখ্যা ও bKash/Nagad হিসাব মিলিয়ে নিন।',
      'গড়মিল ০% নিশ্চিত হলে চূড়ান্ত Cutover সম্পন্ন করুন।',
    ],
    stepsEn: [
      'Import legacy subscriber & NAS router snapshots in the migration wizard.',
      'Open Parallel Run Reconciliation to match PPPoE sessions and bKash/Nagad transactions.',
      'Confirm zero discrepancies before completing final cutover.',
    ],
  },
  {
    id: 'licenses',
    category: 'licensing-security',
    icon: KeyRound,
    tabLabel: 'License Keys & Anti-Piracy',
    titleBn: 'ডোমেইন ও IP-লক অ্যান্টি-পাইরেসি লাইসেন্স কী জেনারেটর',
    titleEn: 'Domain & IP-Locked Anti-Piracy License Keys',
    summaryBn:
      'আপনার সফটওয়্যার যাতে কেউ কপি বা পাইরেসি করতে না পারে, সেজন্য প্রতিটি ISP-র নির্দিষ্ট ডোমেইন ও সার্ভার IP-র সাথে ক্রিপ্টোগ্রাফিক HMAC-স্বাক্ষরিত লাইসেন্স কী তৈরি, যাচাই ও বাতিল (Revoke) করতে পারবেন।',
    summaryEn:
      'Issue cryptographic HMAC-signed license keys bound to a specific domain and server IP, verify active keys, or revoke pirated/unpaid installations instantly.',
    whenToUseBn: 'যখন কোনো ক্লায়েন্টকে তাদের নিজস্ব VPS/সার্ভারে বা কাস্টম ডোমেইনে সফটওয়্যার ডেলিভারি দিবেন।',
    whenToUseEn: 'When issuing a production license key for a dedicated domain/VPS deployment or revoking unauthorized copies.',
    capabilitiesBn: [
      'নির্দিষ্ট Domain + Server IP + ONU Limit + Expiry Date দিয়ে লাইসেন্স কী জেনারেট করা',
      'সক্রিয় লাইসেন্স কী যাচাই (Verify) ও যেকোনো সময় Revoke করা',
      'অবৈধ ডোমেইন বা মেয়াদোত্তীর্ণ কী ব্যবহার করলে সিস্টেম অটোমেটিক ব্লক করা',
    ],
    capabilitiesEn: [
      'Generate signed license keys bound to exact Domain, Server IP, ONU cap, and expiry date',
      'Copy, audit, or immediately revoke compromised or unpaid keys',
      'Prevent unauthorized server cloning with anti-piracy verification',
    ],
    stepsBn: [
      'টার্গেট Tenant, ডোমেইন নাম, সার্ভার IP এবং মেয়াদ নির্বাচন করে "Generate License Key" চাপুন।',
      'তৈরি হওয়া লাইসেন্স কী কপি করে ক্লায়েন্টকে দিন বা তাদের ইনস্টলেশনে বসান।',
    ],
    stepsEn: [
      'Choose the tenant, enter their authorized domain and server IP, and click "Generate License Key".',
      'Deliver the signed key and monitor active status or revoke anytime.',
    ],
  },
  {
    id: 'demos',
    category: 'clients-sales',
    icon: Clock,
    tabLabel: '7-Day Demo Generator',
    titleBn: '৭ দিনের হোয়াইট-লেবেল ডেমো লিংক জেনারেটর',
    titleEn: '7-Day White-Label Demo Link Generator',
    summaryBn:
      'যেকোনো সম্ভাব্য ISP মালিককে দেখানোর জন্য তাদের নিজস্ব কোম্পানির নাম ও ব্র্যান্ডিং দিয়ে ১-ক্লিকে ৭ দিনের ডেমো লিংক তৈরি করতে পারবেন। ৭ দিন পর লিংকটি অটোমেটিক এক্সপায়ার হয়ে যাবে।',
    summaryEn:
      'Create personalized 7-day evaluation demo links branded with the prospect ISP’s own company name. Links expire automatically after 7 days.',
    whenToUseBn: 'সেলস মিটিং বা ফোন কলের পর প্রস্পেক্ট ক্লায়েন্টকে ইমপ্রেস করার জন্য পার্সোনালাইজড ডেমো পাঠাতে।',
    whenToUseEn: 'Right after a sales call to send a branded trial link tailored to a prospective ISP.',
    capabilitiesBn: [
      'ক্লায়েন্টের কোম্পানির নাম দিয়ে ইউনিক ডেমো টোকেন লিংক জেনারেট করা',
      '১-ক্লিকে লিংক কপি করে WhatsApp বা ইমেইলে শেয়ার করা',
      'ডেমো লিংকের মেয়াদ ও অ্যাক্টিভ স্ট্যাটাস ট্র্যাক ও রিভোক করা',
    ],
    capabilitiesEn: [
      'Generate branded 7-day evaluation URLs with custom prospect company name',
      '1-click copy shareable demo URLs for WhatsApp or email outreach',
      'Monitor remaining trial days or revoke demo links early',
    ],
    stepsBn: [
      'প্রস্পেক্ট ISP-র নাম ও কাস্টম ডোমেইন আইডিয়া লিখে "Generate 7-Day Demo Link" চাপুন।',
      'লিংকটি কপি করে ক্লায়েন্টকে পাঠান — তারা সরাসরি নিজস্ব ব্র্যান্ডেড পোর্টাল দেখতে পাবে।',
    ],
    stepsEn: [
      'Enter the prospect’s ISP name and click "Generate 7-Day Demo Link".',
      'Copy and share the URL so they experience the platform with their own branding.',
    ],
  },
  {
    id: 'analytics',
    category: 'licensing-security',
    icon: CreditCard,
    tabLabel: 'SaaS Billing & Server Usage',
    titleBn: 'SaaS মাসিক রেভিনিউ (MRR) ও সার্ভার হেলথ মনিটর',
    titleEn: 'SaaS Billing Analytics & Server Usage',
    summaryBn:
      'আপনার সম্পূর্ণ SaaS ব্যবসার মাসিক আয় (MRR), অ্যাক্টিভ বনাম সাসপেন্ডেড টেন্যান্ট সংখ্যা, মোট ONU কোটা ব্যবহার এবং সার্ভারের CPU/RAM/Storage পারফরম্যান্স এক নজরে দেখতে পারবেন।',
    summaryEn:
      'Track total Monthly Recurring Revenue (MRR), active vs overdue tenants, aggregate ONU license utilization, and host server resource health.',
    whenToUseBn: 'সাপ্তাহিক বা মাসিক বিজনেস রিভিউ এবং সার্ভার ক্যাপাসিটি প্ল্যানিংয়ের সময়।',
    whenToUseEn: 'During weekly executive reviews and server capacity planning.',
    capabilitiesBn: [
      'মোট MRR, অ্যাক্টিভ ক্লায়েন্ট ও এক্সপায়ারিং লাইসেন্সের সামারি দেখা',
      'প্রতিটি ISP ক্লায়েন্টের ONU কোটা কত শতাংশ ব্যবহার হয়েছে তা মনিটর করা',
      'সার্ভার রিসোর্স ও মাল্টি-টেন্যান্ট লোড পর্যবেক্ষণ করা',
    ],
    capabilitiesEn: [
      'Review Monthly Recurring Revenue (MRR) and expiring license alerts',
      'Audit per-tenant ONU utilization against licensed caps',
      'Monitor platform server load and capacity headroom',
    ],
    stepsBn: [
      'নিয়মিত এই ট্যাবে এসে কোন ক্লায়েন্টের ONU লিমিট ৮০% ছাড়িয়েছে তা দেখুন এবং তাদের আপগ্রেড অফার করুন।',
    ],
    stepsEn: [
      'Check tenants approaching their ONU limit and proactively offer a higher SaaS plan tier.',
    ],
  },
  {
    id: 'whitelabel',
    category: 'branding-vault',
    icon: Palette,
    tabLabel: 'White-Label Live Preview',
    titleBn: 'হোয়াইট-লেবেল ব্র্যান্ডিং ও লাইভ পোর্টাল প্রিভিউ',
    titleEn: 'White-Label Branding & Live Portal Preview',
    summaryBn:
      'যেকোনো ISP ক্লায়েন্টের লোগো, মনোগ্রাম, প্রাইমারি কালার এবং কাস্টম ডোমেইন (যেমন portal.clientisp.com) পরিবর্তন করে সাথে সাথে প্রিভিউ দেখতে ও তাদের পোর্টালে প্রবেশ করতে পারবেন।',
    summaryEn:
      'Customize any tenant’s logo, monogram, accent color, and custom domain, preview the branded shell live, and launch directly into their operational portals.',
    whenToUseBn: 'নতুন ক্লায়েন্টের লোগো/কালার সেট করার সময় অথবা ডেমো দেখানোর আগে ব্র্যান্ডিং যাচাই করতে।',
    whenToUseEn: 'When setting up a client’s custom look-and-feel or verifying white-label themes before handoff.',
    capabilitiesBn: [
      'লোগো URL, ২-অক্ষরের মনোগ্রাম এবং থিম অ্যাকসেন্ট কালার সেট করা',
      'লাইভ ব্র্যান্ড প্রিভিউ দেখা',
      '১-ক্লিকে ওই ক্লায়েন্টের ব্র্যান্ডিংয়ে /head, /system, /noc বা /client পোর্টাল ওপেন করা',
    ],
    capabilitiesEn: [
      'Update logo URL, monogram crest, and primary brand accent color',
      'Preview live white-label header and login experience',
      'Launch directly into the tenant’s /head, /system, /noc, or /client portal',
    ],
    stepsBn: [
      'ড্রপডাউন থেকে টেন্যান্ট সিলেক্ট করুন, ব্র্যান্ড কালার বা লোগো আপডেট করে Save করুন।',
      'নিচের পোর্টাল প্রিভিউ বাটন ক্লিক করে লাইভ লুক যাচাই করুন।',
    ],
    stepsEn: [
      'Select a tenant, adjust their logo/accent color, and save.',
      'Use the 1-click portal launch buttons to inspect the live branded workspace.',
    ],
  },
  {
    id: 'presentation',
    category: 'clients-sales',
    icon: Presentation,
    tabLabel: 'Company Services & Pitch Deck',
    titleBn: 'সফটওয়্যার সার্ভিস ও ক্লায়েন্ট প্রেজেন্টেশন (Pitch Deck)',
    titleEn: 'Company Services & Interactive Pitch Deck',
    summaryBn:
      'নতুন ISP মালিকদের সাথে মিটিং করার সময় পাওয়ারপয়েন্ট ছাড়াই সরাসরি এখান থেকে আপনার সম্পূর্ণ প্ল্যাটফর্মের ফিচার, প্রাইসিং ও ভ্যালু প্রপোজিশন স্লাইড আকারে প্রেজেন্ট করতে পারবেন।',
    summaryEn:
      'Built-in interactive sales presentation deck highlighting your ISP OSS/BSS, FTTx GIS, and ABX ERP value proposition for live client meetings.',
    whenToUseBn: 'ক্লায়েন্ট মিটিং, Zoom ডেমো বা কর্পোরেট প্রেজেন্টেশনের সময়।',
    whenToUseEn: 'During live Zoom demos, boardroom meetings, or ISP association pitches.',
    capabilitiesBn: [
      'পূর্ণাঙ্গ স্লাইড ডেক ফুল-স্ক্রিন বা প্রেজেন্টেশন মোডে দেখানো',
      'প্ল্যাটফর্মের সব কোর সার্ভিস ও ROI পয়েন্ট সুন্দরভাবে উপস্থাপন করা',
    ],
    capabilitiesEn: [
      'Present structured platform capabilities directly from the browser',
      'Walk prospects through architecture, automation, and pricing tiers seamlessly',
    ],
    stepsBn: [
      'মিটিংয়ে স্ক্রিন শেয়ার করে এই ট্যাবটি ওপেন করুন এবং ধাপে ধাপে ফিচারগুলো ব্যাখ্যা করুন।',
    ],
    stepsEn: [
      'Share your screen during a sales call and step through each service slide.',
    ],
  },
  {
    id: 'growth-control',
    category: 'network-ops',
    icon: Sliders,
    tabLabel: 'Feature Switches & POP ROI',
    titleBn: 'মাস্টার ফিচার সুইচ ও POP এক্সপ্যানশন ROI ক্যালকুলেটর',
    titleEn: 'Global Feature Switches & POP Expansion ROI',
    summaryBn:
      'প্ল্যাটফর্মের অ্যাডভান্সড গ্রোথ ও অটোমেশন ফিচারগুলো (যেমন Walled Garden, Referral, Turbo Boost, Self-Diagnostic, Churn AI) গ্লোবালি চালু বা বন্ধ করতে পারবেন এবং নতুন POP খুললে কত মাসে টাকা উঠবে (ROI) তা হিসাব করতে পারবেন।',
    summaryEn:
      'Toggle advanced ISP automation switches (Walled Garden, Turbo Boost, Referral, Retention AI, Self-Diagnostics) and run financial POP expansion ROI simulations.',
    whenToUseBn: 'নতুন কোনো ফিচার রোলআউট করতে বা নতুন এলাকায় POP বসানোর আগে লাভ-ক্ষতি (ROI) হিসাব করতে।',
    whenToUseEn: 'When enabling/disabling platform automation features or modeling capex/payback for a new POP.',
    capabilitiesBn: [
      'সার্ভার-সাইড ফিচার ফ্ল্যাগ অন/অফ করে সাথে সাথে সব পোর্টালে কার্যকর করা',
      'নতুন POP-এর OLT, ফাইবার ও রাউটার খরচের বিপরীতে মাসিক আয় ও ব্রেক-ইভেন সময় হিসাব করা',
    ],
    capabilitiesEn: [
      'Toggle platform-wide operational feature flags with immediate persistence',
      'Model POP investment costs, subscriber ramp-up, and break-even payback months',
    ],
    stepsBn: [
      'যেকোনো ফিচারের টগল সুইচ অন/অফ করে Save করুন।',
      'ROI সিমুলেটরে নতুন এলাকার বাজেট ও গ্রাহক সংখ্যা দিয়ে লাভজনকতা যাচাই করুন।',
    ],
    stepsEn: [
      'Flip any feature switch and save to update active portal capabilities.',
      'Enter POP capex and expected subscriber count to forecast break-even timeline.',
    ],
  },
  {
    id: 'team-access',
    category: 'licensing-security',
    icon: Users,
    tabLabel: 'Team Access & Credentials',
    titleBn: 'ভেন্ডর টিম রোল, পাসওয়ার্ড ও অ্যাক্টিভিটি লগ',
    titleEn: 'Vendor Team Accounts, Roles & Audit Log',
    summaryBn:
      'আপনার নিজস্ব সফটওয়্যার কোম্পানির Accounts, Marketing, Installer এবং Helpdesk টিমের জন্য আলাদা আলাদা লগইন আইডি ও পাসওয়ার্ড তৈরি, এডিট ও রিমুভ করার কন্ট্রোল রুম। প্রতিটি রোল শুধু তার অনুমোদিত ট্যাবই দেখতে পাবে।',
    summaryEn:
      'Create, update, and revoke role-scoped logins for your Accounts, Marketing, Installer, and Helpdesk staff. Each role only sees the Master Owner tabs authorized for its job.',
    whenToUseBn: 'নতুন টিম মেম্বার নিয়োগ করলে, পাসওয়ার্ড রিসেট করতে হলে বা কে কোন কাজ করেছে তা অডিট করতে হলে।',
    whenToUseEn: 'When onboarding internal staff, rotating passwords, or auditing vendor team activity.',
    capabilitiesBn: [
      'Accounts, Marketing, Installer ও Helpdesk — ৪টি আলাদা টিম রোলের জন্য ইউজার তৈরি',
      'পাসওয়ার্ড পরিবর্তন, অ্যাকাউন্ট সাসপেন্ড বা ডিলিট করার ফুল সুপার-ওনার কন্ট্রোল',
      'Vendor Team Audit & Activity Log থেকে প্রতিটি কাজের সময় ও বিবরণ ট্র্যাকিং',
    ],
    capabilitiesEn: [
      'Create role-scoped accounts for Accounts, Marketing, Installer, and Helpdesk teams',
      'Rotate passwords, suspend, or remove staff credentials immediately',
      'Inspect every staff action inside the Vendor Team Audit & Activity Log',
    ],
    stepsBn: [
      'Team Access & Credentials ট্যাবে গিয়ে Create New Staff Account ফর্মে নাম, ইমেইল/ইউজারনেম, পাসওয়ার্ড ও রোল নির্বাচন করুন।',
      'অ্যাকাউন্ট তৈরি হলে সংশ্লিষ্ট টিম মেম্বারকে /master-owner লিংক ও তার নিজস্ব ক্রেডেনশিয়াল দিন।',
      'মাঝে মাঝে Audit & Activity Log চেক করে নিশ্চিত করুন কে কোন অর্ডার বা সেটিংস আপডেট করেছে।',
    ],
    stepsEn: [
      'Open Create New Staff Account, enter name, login credentials, password, and select the staff role.',
      'Share the /master-owner URL and credentials privately with that team member.',
      'Review the Vendor Team Audit & Activity Log regularly to monitor sensitive changes.',
    ],
  },
  {
    id: 'accounts-desk',
    category: 'licensing-security',
    icon: CreditCard,
    tabLabel: 'Accounts & License Orders',
    titleBn: 'SaaS লাইসেন্স অর্ডার ভেরিফিকেশন ও ইনভয়েস ডেস্ক',
    titleEn: 'Accounts Verification & Subscription Invoices Desk',
    summaryBn:
      'ওয়েবসাইট বা ডেমো পোর্টাল থেকে আসা নতুন ISP SaaS লাইসেন্স অর্ডার (bKash/Nagad/Bank TrxID) যাচাই, পেমেন্ট অ্যাপ্রুভাল এবং মাসিক সাবস্ক্রিপশন ইনভয়েস পরিচালনার জন্য Accounts টিমের ডেডিকেটেড ওয়ার্কস্পেস।',
    summaryEn:
      'Dedicated workspace for the Accounts team to verify incoming SaaS license payments (bKash/Nagad/Bank TrxID), approve subscription orders, and manage tenant invoices.',
    whenToUseBn: 'নতুন ক্লায়েন্ট পেমেন্ট করে TrxID সাবমিট করলে বা মাসিক রিনিউয়াল পেমেন্ট মিলিয়ে নিতে।',
    whenToUseEn: 'Whenever a new ISP submits a license payment TrxID or renews a monthly/annual plan.',
    capabilitiesBn: [
      'পেন্ডিং লাইসেন্স অর্ডার তালিকা দেখে TrxID ও টাকার পরিমাণ যাচাই',
      'অনুমোদন দেওয়ার পর স্বয়ংক্রিয়ভাবে ইনভয়েস ও টেন্যান্ট সাবস্ক্রিপশন অ্যাক্টিভেশন ফ্লো',
      'Tenant SaaS Subscription Invoices তালিকায় বকেয়া ও পরিশোধিত অবস্থা ট্র্যাকিং',
    ],
    capabilitiesEn: [
      'Review pending license orders with submitted gateway references and payment amounts',
      'Verify payments before approving subscription activation and invoice records',
      'Track paid vs pending Tenant SaaS Subscription Invoices in one ledger',
    ],
    stepsBn: [
      'পেন্ডিং অর্ডারের TrxID আপনার bKash/Nagad/ব্যাংক স্টেটমেন্টে মিলিয়ে নিন।',
      'মিল থাকলে Approve/Verify করে ইনভয়েস স্ট্যাটাস আপডেট করুন এবং Installer টিমকে সেটআপ শুরু করতে বলুন।',
    ],
    stepsEn: [
      'Match each pending order TrxID and amount against your bKash/Nagad/bank statement.',
      'Verify and approve the invoice, then notify the Installer team to begin onboarding.',
    ],
  },
  {
    id: 'installer-desk',
    category: 'network-ops',
    icon: Wrench,
    tabLabel: 'Installer Onboarding',
    titleBn: 'নতুন ISP ইন্সটলেশন জব ও অনবোর্ডিং কিউ',
    titleEn: 'Installer Onboarding & Go-Live Commission Queue',
    summaryBn:
      'পেমেন্ট ভেরিফাই হওয়া প্রতিটি নতুন ISP ক্লায়েন্টের MikroTik, OLT, কাস্টম ডোমেইন, লোগো ও ডেটা মাইগ্রেশন কাজ ধাপে ধাপে ট্র্যাক করার জন্য Installer টিমের ডেডিকেটেড কিউ।',
    summaryEn:
      'Dedicated onboarding queue for the Installer team to track each new ISP tenant deployment—from custom domain and branding setup to MikroTik/OLT commissioning and go-live.',
    whenToUseBn: 'নতুন ISP ক্লায়েন্টের সার্ভার/রাউটার সেটআপ শুরু করতে ও স্ট্যাটাস আপডেট রাখতে।',
    whenToUseEn: 'When provisioning a newly sold ISP tenant and tracking technical commissioning.',
    capabilitiesBn: [
      'New ISP Installation Job তৈরি করে টেকনিশিয়ান ও কাজের অগ্রগতি সেট করা',
      'Active ISP Onboarding Queue-তে কোন ক্লায়েন্ট কোন ধাপে আছে তা লাইভ দেখা',
      'Migration ও White-Label ট্যাবের সাথে সমন্বয় করে ৭২ ঘণ্টার মধ্যে গো-লাইভ নিশ্চিত করা',
    ],
    capabilitiesEn: [
      'Create installation jobs with assigned engineer, notes, and target go-live steps',
      'Monitor active onboarding queue progress across all pending ISP tenants',
      'Coordinate Express Migration and White-Label setup for rapid go-live',
    ],
    stepsBn: [
      'Accounts ডেস্ক থেকে কনফার্মেশন পাওয়ার পর New ISP Installation Job তৈরি করুন।',
      'কাস্টম ডোমেইন, লোগো, MikroTik ও OLT টেস্ট শেষ হলে জবের স্ট্যাটাস Completed করুন।',
    ],
    stepsEn: [
      'Create a new installation job once payment is verified by Accounts.',
      'Verify domain, branding, MikroTik, and OLT checks, then mark the job completed.',
    ],
  },
  {
    id: 'helpdesk-desk',
    category: 'clients-sales',
    icon: Headphones,
    tabLabel: 'Vendor Helpdesk',
    titleBn: 'B2B ISP অপারেটর সাপোর্ট টিকেট কিউ',
    titleEn: 'Vendor B2B ISP Helpdesk Ticket Queue',
    summaryBn:
      'আপনার কাছ থেকে সফটওয়্যার কেনা ISP মালিক বা অ্যাডমিনদের টেকনিক্যাল সমস্যা, বিলিং প্রশ্ন বা ফিচার রিকোয়েস্ট আলাদা টিকেট হিসেবে লগ ও সমাধান করার ডেডিকেটেড হেল্পডেস্ক।',
    summaryEn:
      'Central B2B support queue for logging, prioritizing, and resolving technical, billing, or configuration tickets raised by your ISP operator clients.',
    whenToUseBn: 'যেকোনো টেন্যান্ট ISP সাপোর্ট চাইলে বা এসকেলেশন ট্র্যাক করতে।',
    whenToUseEn: 'Whenever an ISP tenant requests technical assistance, bug fixes, or account help.',
    capabilitiesBn: [
      'Log B2B ISP Support Ticket দিয়ে প্রায়োরিটি ও সমস্যার বিবরণ সংরক্ষণ',
      'B2B ISP Helpdesk Queue থেকে ওপেন বনাম সমাধান হওয়া টিকেট ফিল্টার করা',
      'শুধু Helpdesk রোলের জন্য আলাদা সীমিত অ্যাক্সেস যাতে সংবেদনশীল বিলিং বা সিক্রেট সুরক্ষিত থাকে',
    ],
    capabilitiesEn: [
      'Log structured B2B tickets linked to the tenant ISP with priority levels',
      'Track open, in-progress, and resolved issues in one organized helpdesk queue',
      'Restrict Helpdesk staff strictly to support duties without exposing secrets or billing',
    ],
    stepsBn: [
      'কল বা হোয়াটসঅ্যাপে রিপোর্ট পেলে Log B2B ISP Support Ticket ফর্মে এন্ট্রি করুন।',
      'সমাধান শেষ হলে নোট লিখে স্ট্যাটাস Resolved করুন যাতে হিস্ট্রি সংরক্ষিত থাকে।',
    ],
    stepsEn: [
      'Log incoming tenant requests immediately via Log B2B ISP Support Ticket.',
      'Record the root cause/fix note and mark the ticket resolved once verified.',
    ],
  },
  {
    id: 'iig-control',
    category: 'network-ops',
    icon: Globe,
    tabLabel: 'IIG Access, Packages & Quotes',
    titleBn: 'IIG অ্যাক্সেস পলিসি, প্যাকেজ ও কোটেশন কন্ট্রোল',
    titleEn: 'IIG Portal Access, Package Requests & Quotes',
    summaryBn:
      'Multinational IIG Portal (/iig-portal) ও Head Portal-এর মধ্যকার ক্রস-পোর্টাল অ্যাক্সেস, ইনস্ট্যান্ট ডেমো ট্রায়াল ডিউরেশন, IIG প্যাকেজ রিকোয়েস্ট এবং কর্পোরেট BGP কোটেশন এক জায়গা থেকে নিয়ন্ত্রণ করুন।',
    summaryEn:
      'Govern cross-portal access between the Multinational IIG Portal (/iig-portal) and ISP Head Portals, instant demo trial durations, tenant IIG package grants, and BGP quotes.',
    whenToUseBn: 'IIG পোর্টাল চালু/বন্ধ করতে, কোনো ISP-কে IIG মডিউল দিতে বা BGP কোটেশন অনুমোদন করতে।',
    whenToUseEn: 'When enabling IIG access for tenants, configuring self-service demos, or reviewing BGP quotes.',
    capabilitiesBn: [
      '৩টি গ্লোবাল সুইচ: IIG -> Head Portal Access, Head -> IIG Package Requests ও Self-Service Instant Demo',
      'Default Demo Trial Duration (১–৩০ দিন) নির্ধারণ ও Save Policy Settings',
      'টেন্যান্ট-ভিত্তিক IIG মডিউল অনুমোদন ও আগত BGP/IIG কোটেশন ম্যানেজমেন্ট',
    ],
    capabilitiesEn: [
      'Toggle 3 global switches: IIG -> Head Access, Head -> IIG Requests, and Instant Demo',
      'Set the default demo trial duration (1–30 days) with instant policy save',
      'Approve per-tenant IIG access grants and manage incoming carrier BGP quotes',
    ],
    stepsBn: [
      'Global Platform Access Switches অংশে প্রয়োজনীয় সুইচগুলো ON/OFF করে Save Policy Settings চাপুন।',
      'Default Demo Trial Duration (যেমন ৭ দিন) সেট করে রাখুন।',
      'কোনো ISP IIG অ্যাড-অন চাইলে নিচের লিস্ট থেকে যাচাই করে অ্যাক্সেস অনুমোদন দিন।',
    ],
    stepsEn: [
      'Toggle the three Global Platform Access Switches and click Save Policy Settings.',
      'Configure your default demo trial duration (1–30 days).',
      'Review tenant IIG package requests and grant access once approved.',
    ],
  },
  {
    id: 'edge-shield',
    category: 'licensing-security',
    icon: ShieldCheck,
    tabLabel: 'Edge Cache & Anti-Bot WAF',
    titleBn: 'ইন্সট্যান্ট এজ ক্যাশ ও অ্যান্টি-বট WAF শিল্ড',
    titleEn: 'Instant Edge Cache Server & Anti-Bot WAF',
    summaryBn:
      'পাবলিক পেজ ও API-কে দ্রুত লোড করানোর জন্য Instant Edge Cache Server এবং ব্রুট-ফোর্স বা বট অ্যাটাক ঠেকাতে Anti-Hack & Bot Attack WAF চালু ও কনফিগার করার সিকিউরিটি কনসোল।',
    summaryEn:
      'Speed up public pages with the Instant Edge Cache Server and protect login/API endpoints from bots and brute-force traffic using the built-in Anti-Hack & Bot Attack WAF.',
    whenToUseBn: 'হঠাৎ বেশি ট্রাফিক এলে, রেট-লিমিট বা বট অ্যাটাক দেখা দিলে অথবা ক্যাশ পরিষ্কার (purge) করতে।',
    whenToUseEn: 'When tuning caching performance, purging stale responses, or hardening anti-bot WAF rules.',
    capabilitiesBn: [
      'Instant Edge Cache Server কনফিগারেশন ও ১-ক্লিক ক্যাশ Purge',
      'Anti-Hack & Bot Attack WAF রুলস, রেট-লিমিটিং ও সন্দেহজনক IP ব্লকিং',
      'সার্ভার-সাইড রেট লিমিট ও রিয়েল-টাইম ব্লকড রিকোয়েস্ট মনিটরিং',
    ],
    capabilitiesEn: [
      'Configure Instant Edge Cache Server settings and purge cached entries in one click',
      'Control Anti-Hack & Bot Attack WAF rules and automated rate-limiting protection',
      'Monitor blocked bot bursts without exposing sensitive internals publicly',
    ],
    stepsBn: [
      'Instant Edge Cache Server সেকশনে ক্যাশ চালু রেখে বড় আপডেটের পর Purge বাটন ব্যবহার করুন।',
      'Anti-Hack & Bot Attack WAF-এ রেট-লিমিট ও প্রোটেকশন সেটিংস চালু রাখুন।',
      'লাইভ সাইট স্লো বা বট হিট বেশি হলে এখান থেকে সাথে সাথে ব্লকিং ও ক্যাশ স্ট্যাটাস যাচাই করুন।',
    ],
    stepsEn: [
      'Keep Instant Edge Cache enabled and purge cache after publishing major pricing or page changes.',
      'Enable Anti-Hack & Bot Attack WAF rules with sensible rate-limit thresholds.',
      'Inspect blocked request counts whenever investigating unexpected traffic spikes.',
    ],
  },
  {
    id: 'security-governance',
    category: 'licensing-security',
    icon: Shield,
    tabLabel: 'Security Governance & Roles',
    titleBn: 'সিকিউরিটি পলিসি, সেশন, API কী ও রোল স্টুডিও',
    titleEn: 'Security Governance, API Keys & Cross-Panel Role Studio',
    summaryBn:
      'পুরো প্ল্যাটফর্মের সিকিউরিটি পলিসি, অ্যাক্টিভ সেশন ও লকআউট, স্কোপড অটোমেশন API কী এবং যেকোনো প্যানেলের (Master Owner, Head/ISP, IIG, MAC Reseller) জন্য কাস্টম রোল তৈরি ও কন্ট্রোলের কেন্দ্রীয় হাব।',
    summaryEn:
      'Central governance hub for platform-wide security policies, active sessions and lockouts, scoped automation API keys, and custom role creation across all panels.',
    whenToUseBn: 'লক হয়ে যাওয়া অ্যাকাউন্ট আনলক করতে, বাইরের অটোমেশনের জন্য API Key দিতে বা নতুন কাস্টম রোল বানাতে।',
    whenToUseEn: 'When reviewing hardening policies, unlocking sessions, issuing API keys, or creating custom roles.',
    capabilitiesBn: [
      'Security Score & Policies — অটোমেটেড হার্ডেনিং চেকলিস্ট ও গ্লোবাল সিকিউরিটি পলিসি',
      'Live Sessions & Lockouts — চালু লগইন সেশন দেখা, ফোর্স-লগআউট ও লকআউট ক্লিয়ার করা',
      'Scoped API Keys — সীমিত অনুমতির অটোমেশন কী তৈরি ও বাতিল (Revoke) করা',
      'All-Panel Role Studio — Master Owner, Head/ISP, Multinational IIG ও MAC Reseller প্যানেলের কাস্টম রোল তৈরি',
    ],
    capabilitiesEn: [
      'Security Score & Policies — automated hardening checklist and platform-wide policy toggles',
      'Live Sessions & Lockouts — inspect active sessions, revoke access, or clear lockouts',
      'Scoped API Keys — issue and revoke least-privilege keys for external automations',
      'All-Panel Role Studio — build custom roles for Master Owner, Head/ISP, IIG, and MAC Reseller',
    ],
    stepsBn: [
      'Security Score & Policies ট্যাবে গিয়ে Automated Security Hardening Checklist-এর সব অপশন সেট করুন।',
      'কেউ ভুল পাসওয়ার্ড দিয়ে লক হয়ে গেলে Live Sessions & Lockouts ট্যাব থেকে আনলক করুন।',
      'থার্ড-পার্টি ইন্টিগ্রেশন লাগলে Scoped API Keys থেকে সীমিত পারমিশনের কী ইস্যু করুন।',
      'নতুন কাস্টম ডিপার্টমেন্ট রোল লাগলে All-Panel Role Studio থেকে প্যানেল বেছে রোল তৈরি করুন।',
    ],
    stepsEn: [
      'Open Security Score & Policies to review and save platform hardening defaults.',
      'Use Live Sessions & Lockouts to clear failed-attempt lockouts or kick suspicious sessions.',
      'Issue least-privilege Scoped API Keys for external scripts and revoke unused ones promptly.',
      'Use All-Panel Role Studio to create custom roles tailored to any panel.',
    ],
  },
];

const SELLABLE_PRODUCTS = [
  {
    tagBn: '১. কোর SaaS সাবস্ক্রিপশন (মাসিক / বার্ষিক)',
    tagEn: '1. Core SaaS Subscription (Monthly / Annual)',
    titleBn: 'হোয়াইট-লেবেল ISP OSS/BSS বিলিং ও নেটওয়ার্ক প্ল্যাটফর্ম',
    titleEn: 'White-Label ISP OSS/BSS Billing & Network Platform',
    priceHint: '৳3,500 – ৳55,000+ / মাস (গ্রাহক ও ONU সংখ্যা অনুযায়ী)',
    whoBn: 'ছোট, মাঝারি ও ন্যাশনাল ISP মালিক (৫০০ থেকে ৫০,০০০+ গ্রাহক)',
    whoEn: 'Small, mid-size & National ISPs (500 to 50,000+ subscribers)',
    includesBn: [
      'ক্লায়েন্টের নিজস্ব লোগো ও ডোমেইনে (portal.clientisp.com) সম্পূর্ণ সিস্টেম',
      'MikroTik/Juniper অটো বিলিং, বকেয়া কাট-অফ, bKash/Nagad/SSLCommerz অটো রিকানেক্ট',
      'POP & Zone Summary Matrix + Subscriber Directory (Excel/Word/PDF রিপোর্ট)',
      '২২+ ব্র্যান্ড Multi-Brand OLT EMS (1-Click Console, Auto-Sync ONU, ONU Radar)',
    ],
    includesEn: [
      'Full white-label portal on the ISP’s own domain (portal.clientisp.com)',
      'Automated MikroTik/Juniper billing, due auto-disconnect, bKash/Nagad/SSLCommerz reconnect',
      'POP & Zone Summary Matrix + Subscriber Directory (Excel/DOCX/CSV/PDF exports)',
      '22+ Brand Multi-Brand OLT EMS (1-Click Console, Auto-Sync ONU, ONU Radar)',
    ],
  },
  {
    tagBn: '২. সুপার বান্ডেল ও অ্যাড-অন (বেশি লাভের অপশন)',
    tagEn: '2. High-Margin Super Bundles & Add-Ons',
    titleBn: 'ISP OSS + FTTx GIS ফাইবার ম্যাপ + ABX Staff ERP & Biometric',
    titleEn: 'Complete ISP + FTTx GIS + ABX Biometric ERP Bundle',
    priceHint: '+ ৳2,000 – ৳15,000 / মাস অ্যাড-অন বা কমপ্লিট বান্ডেল',
    whoBn: 'যাদের একাধিক অফিস/POP, ফিল্ড স্টাফ, ZKTeco বায়োমেট্রিক ও কল সেন্টার আছে',
    whoEn: 'Growing ISPs with field engineers, biometric terminals, CCTV & call center',
    includesBn: [
      'ZKTeco / Hikvision ADMS বায়োমেট্রিক হাজিরা, GPS-Off রেড অ্যালার্ট ও Admin PIN ক্লক-আউট',
      'অফিস লাইভ CCTV ভিউয়ার, SIP বাংলা AI কল সেন্টার ও WhatsApp গ্রুপ অটো টিকেট ডিসপ্যাচ',
      '3D/GIS ফাইবার স্প্লিটার ম্যাপ, মুসক ৬.৩ (Mushak 6.3) VAT অ্যাকাউন্টস ও স্টাফ পেরোল ERP',
      'মাস্টার ওনার প্যানেল থেকে আপনি যেকোনো মডিউল আলাদাভাবে অন/অফ করে বিল চার্জ করতে পারবেন',
    ],
    includesEn: [
      'ZKTeco / Hikvision ADMS biometric attendance, GPS-Off red alerts & Admin PIN clock-out',
      'Office Live CCTV Archive, Bengali SIP AI Call Center & WhatsApp NOC group auto-dispatch',
      'FTTx GIS splitter map, Mushak 6.3 Finance ERP & CBAS staff payroll approvals',
      'Toggle any add-on per tenant directly inside Master Owner to upsell monthly MRR',
    ],
  },
  {
    tagBn: '৩. সিঙ্গেল মডিউল ও মাইক্রো-ISP রিসেলার',
    tagEn: '3. Single Modules & Micro-ISP Resellers',
    titleBn: 'শুধু OLT EMS, শুধু ABX অফিস ERP, অথবা সিঙ্গেল রিসেলার পোর্টাল',
    titleEn: 'Standalone OLT EMS, ABX Office ERP, or Single Reseller Store',
    priceHint: '৳1,500 – ৳8,000 / মাস অথবা লাইফটাইম OLT EMS লাইসেন্স',
    whoBn: 'এলাকাভিত্তিক MAC রিসেলার, সাব-ISP অথবা শুধু OLT ম্যানেজমেন্ট চাওয়া টেকনিশিয়ান',
    whoEn: 'Local MAC resellers, sub-ISPs, or networks needing standalone OLT EMS / Office ERP',
    includesBn: [
      'শুধুমাত্র ২২+ ব্র্যান্ড Multi-Brand OLT EMS (মাসিক বা Lifetime License অপশন সহ)',
      'যেকোনো সাধারণ কোম্পানির জন্য Standalone ABX Biometric & HR ERP বান্ডেল',
      'সাব-ISP / MAC রিসেলারদের জন্য আলাদা Single Reseller পোর্টাল ও ওয়ালেট বিলিং',
    ],
    includesEn: [
      'Standalone 22+ vendor OLT EMS with Monthly or Lifetime License toggle',
      'Standalone ABX Biometric & Staff ERP bundle sellable even to non-ISP offices',
      'Dedicated Single Reseller / Micro-ISP billing portal managed in Single Reseller Store',
    ],
  },
  {
    tagBn: '৪. আপনার প্রফেশনাল ইঞ্জিনিয়ারিং সেটআপ ফি (এককালীন আয়)',
    tagEn: '4. Your Turnkey Engineering Setup Fee (One-Time Cash)',
    titleBn: 'MikroTik Core BNG, OLT, Migration ও ফুল সেটআপ সার্ভিস',
    titleEn: 'Turnkey MikroTik BNG, OLT & Zero-Downtime Migration Service',
    priceHint: '৳5,000 – ৳25,000 এককালীন (প্রতি ISP ক্লায়েন্ট থেকে)',
    whoBn: 'যেসব ISP মালিক টেকনিক্যাল ঝামেলা ছাড়া রেডিমেড রানিং সিস্টেম হাতে চায়',
    whoEn: 'ISP owners who want a senior engineer to configure everything end-to-end',
    includesBn: [
      'তাদের নিজস্ব ডোমেইন DNS + SSL কানেক্ট এবং ব্র্যান্ডিং সেটআপ',
      'MikroTik Core Router (CCR/BNG) সেফ API/FreeRADIUS/WireGuard কনফিগারেশন (লাইভ লাইন না কেটে)',
      'পুরনো সফটওয়্যার থেকে সব কাস্টমার মাইগ্রেশন, OLT ONU Auto-Sync ও স্টাফ ট্রেনিং',
    ],
    includesEn: [
      'Custom domain DNS + HTTPS SSL setup and complete white-label branding',
      'Safe idempotent MikroTik Core BNG API / WireGuard / FreeRADIUS setup (zero downtime)',
      'Legacy subscriber migration, OLT Auto-Sync ONU naming, and 1-hour NOC/staff training',
    ],
  },
];

const PRO_COMMISSIONING_PHASES = [
  {
    step: '01',
    duration: '15 Min',
    icon: Briefcase,
    titleBn: 'ডিসকভারি ও ইনফো কালেকশন (ক্লায়েন্টকে প্রফেশনাল ইম্প্রেশন দিন)',
    titleEn: 'Phase 1: Professional Pre-Setup Discovery Checklist',
    descBn: 'কাজ শুরু করার আগেই একটি প্রফেশনাল ফর্ম/WhatsApp মেসেজে ক্লায়েন্টের কাছ থেকে ৫টি তথ্য চেয়ে নিন — এতে তারা প্রথম দিনই বুঝবে আপনি অভিজ্ঞ সিনিয়র ইঞ্জিনিয়ার:',
    descEn: 'Before touching any router, collect these 5 exact items from the ISP owner so you look structured and senior:',
    bulletsBn: [
      '১) তাদের কোম্পানির নাম, লোগো, ও পছন্দের ডোমেইন (যেমন portal.theirisp.com)',
      '২) MikroTik রাউটার মডেল (CCR1036/2004/2116), RouterOS ভার্সন (v6 নাকি v7) এবং পাবলিক IP / Winbox পোর্ট',
      '৩) OLT-এর ব্র্যান্ড (Huawei/VSOL/BDCOM/C-DATA/ZTE), ম্যানেজমেন্ট IP ও মোট কাস্টমার সংখ্যা',
      '৪) তাদের বিলিং তারিখ (১–২৮ এর মধ্যে কোন দিন) এবং bKash/Nagad/SSLCommerz মার্চেন্ট আছে কিনা',
      '৫) পুরনো সফটওয়্যার থেকে কাস্টমার Excel/CSV লিস্ট (যদি মাইগ্রেশন লাগে)',
    ],
    bulletsEn: [
      '1) Company Name, Logo file, and desired custom subdomain (e.g. portal.theirisp.com)',
      '2) MikroTik Router model, RouterOS version (v6 vs v7), and WAN/Winbox reachability',
      '3) OLT vendor(s) (Huawei/VSOL/BDCOM/C-DATA/ZTE), management IPs, and subscriber count',
      '4) Fixed billing date (1–28), pro-rata preference, and SSLCommerz/bKash/Nagad status',
      '5) Legacy customer export (Excel/CSV) if migrating from an older billing system',
    ],
    actionTab: 'tenants' as TutorialTargetTab,
    actionLabelBn: 'Tenants & Licenses খুলুন',
    actionLabelEn: 'Open Tenants & Licenses',
  },
  {
    step: '02',
    duration: '10 Min',
    icon: Globe,
    titleBn: 'টেন্যান্ট তৈরি, কাস্টম ডোমেইন ও হোয়াইট-লেবেল ব্র্যান্ডিং',
    titleEn: 'Phase 2: Create Tenant, Custom Domain & Anti-Piracy Key',
    descBn: 'Master Owner থেকে ক্লায়েন্টের অর্গানাইজেশন তৈরি করে তাদের ডোমেইন ও ব্র্যান্ড কালার সেট করুন:',
    descEn: 'Provision their isolated tenant profile, brand theme, and domain-locked license key:',
    bulletsBn: [
      'Tenants & Licenses ট্যাবে নতুন ISP তৈরি করে Custom Domain ঘরে "portal.clientisp.com" বসান এবং চুক্তি অনুযায়ী মডিউল চালু করুন।',
      'White-Label Live Preview ট্যাবে লোগো ও কালার সেট করে ১-ক্লিকে তাদের ব্র্যান্ডিং যাচাই করুন।',
      'License Keys & Anti-Piracy ট্যাবে তাদের ডোমেইন-লক লাইসেন্স কী জেনারেট করুন।',
      'ক্লায়েন্টের DNS (Cloudflare/cPanel)-এ একটি CNAME রেকর্ড বসিয়ে দিন (নিচের DNS গাইড দেখুন)।',
    ],
    bulletsEn: [
      'Add the ISP in Tenants & Licenses, enter their Custom Domain (portal.clientisp.com), and enable contracted modules.',
      'Upload logo & accent color in White-Label Live Preview and verify their branded portals.',
      'Issue a Domain + IP-Locked License Key in License Keys & Anti-Piracy.',
      'Point their subdomain CNAME/A record to your platform host with HTTPS SSL enabled.',
    ],
    actionTab: 'whitelabel' as TutorialTargetTab,
    actionLabelBn: 'White-Label Preview খুলুন',
    actionLabelEn: 'Open White-Label Preview',
  },
  {
    step: '03',
    duration: '15 Min',
    icon: Router,
    titleBn: 'জিরো-ডাউনটাইম MikroTik Core BNG / RouterOS সেটআপ (লাইভ লাইন না কেটে!)',
    titleEn: 'Phase 3: Zero-Downtime MikroTik Core BNG & API Connection',
    descBn: 'ক্লায়েন্টের /system পোর্টালে ঢুকে আমাদের 1-Click Idempotent Script দিয়ে কোনো রানিং ইউজার ডিসকানেক্ট না করেই MikroTik কানেক্ট করুন:',
    descEn: 'Sign into their /system portal and connect their Core Router safely without disconnecting a single live customer:',
    bulletsBn: [
      '/system পোর্টালের "Core BNG & Zone Mapping" ও "MikroTik Router Pool"-এ গিয়ে Core Router (MikroTik CCR / Juniper MX) রেজিস্টার করুন।',
      '"1-Click Idempotent RouterOS v6/v7 Script Generator" থেকে অটো-জেনারেটেড টার্মিনাল স্ক্রিপ্ট কপি করুন।',
      'ক্লায়েন্টের Winbox → New Terminal-এ পেস্ট করুন: এটি নিরাপদ API ইউজার তৈরি করবে, শুধু আপনার সার্ভার IP-র জন্য API পোর্ট লক করবে এবং WireGuard + FreeRADIUS সেট করবে (চলমান PPPoE সেশন একটুও কাটবে না!)।',
      'এবার "Test Connection & Sync" ক্লিক করে লাইভ CPU, Traffic-Split (IIG/GGC/FNA/CDN/BDIX) ও PPPoE সেশন যাচাই করুন।',
    ],
    bulletsEn: [
      'Inside /system → Core BNG & Zone Mapping + MikroTik Router Pool, register their Core BNG router and VLAN/PPPoE zones.',
      'Generate the 1-Click Idempotent RouterOS v6/v7 Setup Script (auto-injects FreeRADIUS & WireGuard keys).',
      'Paste into the client’s Winbox → New Terminal: safely creates the API user & locks `/ip service api` without dropping live sessions.',
      'Run Test Connection & Sync to verify live CPU, active PPPoE count, and IIG/GGC/FNA/CDN/BDIX traffic graphs.',
    ],
    actionTab: 'secrets-vault' as TutorialTargetTab,
    actionLabelBn: 'FreeRADIUS Secret চেক করুন',
    actionLabelEn: 'Check FreeRADIUS Secret',
  },
  {
    step: '04',
    duration: '15 Min',
    icon: Radio,
    titleBn: '২২+ ব্র্যান্ড OLT EMS যুক্ত ও ১-ক্লিক Auto-Sync ONU নামকরণ',
    titleEn: 'Phase 4: Multi-Brand OLT EMS & 1-Click Auto-Sync ONU',
    descBn: 'ক্লায়েন্টকে সবচেয়ে বেশি অবাক করে দেয় যখন সব ONU-র নাম ও অপটিক্যাল পাওয়ার অটো সিঙ্ক হয়ে যায়:',
    descEn: 'Impress the ISP owner instantly by auto-naming every ONU and unlocking 1-click encrypted OLT console access:',
    bulletsBn: [
      '/noc পোর্টালে "OLT & ONU Optical Monitor" খুলে তাদের OLT (Huawei, VSOL, BDCOM, C-DATA, ZTE ইত্যাদি ২২+ ব্র্যান্ড) যুক্ত করুন।',
      'OLT কনসোল ইউজারনেম/পাসওয়ার্ড সেভ করুন (সার্ভারে AES-256-GCM এনক্রিপ্টেড থাকবে) এবং "1-Click OLT Console Login" টেস্ট করুন।',
      '"1-Click Auto-Sync ONU Descriptions" চাপুন — প্রতিটি ONU অটোমেটিক `CustID_Username_Phone_Zone` ফরম্যাটে আপডেট হয়ে যাবে!',
      'ফিল্ড টেকনিশিয়ানদের দেখান কীভাবে `/engr` থেকে Optical Power Budget ও PLC/FBT Splitter ক্যালকুলেটর এবং ONU Radar কাজ করে।',
    ],
    bulletsEn: [
      'Open /noc → OLT & ONU Optical Monitor and add each OLT from the 22+ vendor presets.',
      'Save console credentials (AES-256-GCM encrypted) and verify Seamless 1-Click Console Login.',
      'Run 1-Click Auto-Sync ONU Descriptions to automatically label ONUs as `CustID_Username_Phone_Zone`.',
      'Verify Disconnect Reason badges (Dying Gasp vs LOS Fiber Cut) and ONU Radar MAC tables.',
    ],
    actionTab: 'whitelabel' as TutorialTargetTab,
    actionLabelBn: '/noc পোর্টাল প্রিভিউ করুন',
    actionLabelEn: 'Preview /noc Portal',
  },
  {
    step: '05',
    duration: '20 Min',
    icon: GitCompare,
    titleBn: 'পুরনো কাস্টমার মাইগ্রেশন, প্যারালাল রান ম্যাচিং ও বিলিং রুলস',
    titleEn: 'Phase 5: Zero-Downtime Migration, Parallel Run & Billing Rules',
    descBn: 'পুরনো সফটওয়্যার থেকে নতুন পোর্টালে কাস্টমার আনুন ০% ভুল ছাড়া:',
    descEn: 'Import legacy customers and prove 100% billing & PPPoE accuracy side-by-side before cutover:',
    bulletsBn: [
      'Express Migration Wizard দিয়ে পুরনো সিস্টেমের কাস্টমার ইমপোর্ট করুন এবং ২৪–৪৮ ঘণ্টা "Parallel Run Reconciliation Dashboard"-এ Legacy vs Portal PPPoE সংখ্যা ও bKash/Nagad কালেকশন মিলিয়ে ক্লায়েন্টকে দেখান।',
      'ফিক্সড বিলিং ডেট (১–২৮), Pro-Rata অটো ক্যালকুলেশন, কর্পোরেট ক্লায়েন্টদের জন্য `VIP Postpaid` এবং `Real IP (1:1 NAT)` চালু করে দিন।',
      'POP & Zone Summary Matrix এবং Subscriber Directory খুলে দেখান কীভাবে ১-ক্লিকে Excel, Word (.docx), CSV ও PDF রিপোর্ট বের হয়।',
    ],
    bulletsEn: [
      'Import legacy data via Express Migration Wizard and verify Legacy vs Portal PPPoE counts & bKash/Nagad collections in Parallel Run Reconciliation.',
      'Configure Fixed Billing Day (1–28), Pro-Rata billing, Corporate VIP Postpaid protection, and 1:1 NAT Public IPs.',
      'Demonstrate POP & Zone Summary Matrix drill-downs and multi-format Excel/DOCX/CSV/PDF reporting.',
    ],
    actionTab: 'migration' as TutorialTargetTab,
    actionLabelBn: 'Migration Wizard খুলুন',
    actionLabelEn: 'Open Migration Wizard',
  },
  {
    step: '06',
    duration: '15 Min',
    icon: ShieldCheck,
    titleBn: 'পেমেন্ট গেটওয়ে ভল্ট, স্টাফ অ্যাকাউন্ট ও প্রফেশনাল হ্যান্ডওভার',
    titleEn: 'Phase 6: Payment Vault, Staff RBAC & Executive Handover',
    descBn: 'সবশেষে তাদের টিমের জন্য লগইন ও পেমেন্ট গেটওয়ে চালু করে রানিং সিস্টেম বুঝিয়ে দিন:',
    descEn: 'Finalize live payment credentials, create role-scoped staff logins, and deliver a polished handover:',
    bulletsBn: [
      '/system → "Portal Secrets & Gateway Keys"-এ ক্লায়েন্টের নিজের SSLCommerz, bKash, Nagad, SMS, ADMS ও Telegram Token বসিয়ে "Test" করুন।',
      'Staff & RBAC Manager থেকে আলাদা আলাদা লগইন দিন: মালিকের জন্য `/head`, সিস্টেম অ্যাডমিনের `/system`, NOC-এর `/noc`, ফিল্ড ইঞ্জিনিয়ারের `/engr` এবং রিসেলারদের `/reseller`।',
      'ফিল্ড ইঞ্জিনিয়ারদের মোবাইলে PWA অ্যাপ ("Install App") ইনস্টল করে দিন যাতে তারা ফোন থেকেই OLT ক্যালকুলেটর ও টিকেট চালাতে পারে।',
      'সবশেষে ক্লায়েন্টকে তাদের কাস্টম ডোমেইন URL, অ্যাডমিন পাসওয়ার্ড ও সাপোর্ট হটলাইন দিয়ে অফিশিয়াল হ্যান্ডওভার দিন!',
    ],
    bulletsEn: [
      'Enter the client’s own SSLCommerz, bKash/Nagad, SMS, ADMS & Telegram keys inside /system → Portal Secrets & Gateway Keys and run Test.',
      'Create role-scoped accounts for /head, /system, /noc, /engr, /marketing, and /reseller in Staff & RBAC Manager.',
      'Install the PWA mobile/desktop app on field technicians’ devices for instant field optical calculators & ticket updates.',
      'Deliver the official handover pack (Custom URL, Role Logins, Backup policy, and Support Hotline).',
    ],
    actionTab: 'secrets-vault' as TutorialTargetTab,
    actionLabelBn: 'Secrets & Gateways খুলুন',
    actionLabelEn: 'Open Secrets & Gateways',
  },
];

const PORTAL_ARCHITECTURE = [
  {
    route: '/',
    name: 'Public SaaS Website (6-Tab Hub)',
    whoBn: 'ভিজিটর ও নতুন ISP কাস্টমার',
    whoEn: 'Visitors & Prospective ISPs',
    workBn: 'সংক্ষিপ্ত Hero ও ৬টি ট্যাব হাব (Overview, Modules, Plans & Store, Coverage, IIG & BGP, Live TV) — সাথে অটো-ইমেইল ডেমো রিকোয়েস্ট।',
    workEn: 'Compact Hero plus 6-tab Platform Hub (Overview, Modules, Plans & Store, Coverage, IIG & BGP, Live TV) and automated Demo Request form.',
  },
  {
    route: '/master-owner',
    name: 'Master Owner Control Plane (19 Tabs)',
    whoBn: 'সফটওয়্যার মালিক ও ভেন্ডর টিম',
    whoEn: 'Software Owner & Vendor Team',
    workBn: 'টেন্যান্ট, টিম রোল (Accounts/Marketing/Installer/Helpdesk), IIG কন্ট্রোল, Edge Cache/WAF, Security Governance, লাইসেন্স কী ও API ভল্ট।',
    workEn: 'Tenants, team roles, IIG control, Edge Cache/WAF, Security Governance, license keys, sales CRM, and Global API Secret Vault.',
  },
  {
    route: '/head & /system',
    name: 'Head of Operations & System Admin',
    whoBn: 'ISP মালিক / সিস্টেম অ্যাডমিন',
    whoEn: 'ISP MD / System Administrator',
    workBn: 'রোল-ভিত্তিক Approval Chain, Role Features Studio (/head → User Management), POP Fiber Map ও Daily Movement Track, বিলিং, Finance ERP ও CCTV।',
    workEn: 'Enforced approval chains, dynamic Role Features Studio (/head → User Management), POP Fiber Map & daily movement tracks, billing, ERP, and CCTV.',
  },
  {
    route: '/iig-portal',
    name: 'Multinational IIG Portal (3D Glass White)',
    whoBn: 'IIG ক্যারিয়ার ও BGP ক্লায়েন্ট',
    whoEn: 'IIG Carriers & BGP Clients',
    workBn: '3D গ্লাসি হোয়াইট UI, সাবসি ক্যাবল ম্যাপ, BGP/LOA ডকুমেন্ট, ক্যারিয়ার কোটেশন ও রিয়েল-টাইম লিংক ক্যাপাসিটি ড্যাশবোর্ড।',
    workEn: '3D glassy white UI with architectural subsea map, BGP/LOA generator, carrier quotes, and live link capacity dashboard.',
  },
  {
    route: '/corporate-client',
    name: 'Corporate / B2B Client Portal (3D Glass White)',
    whoBn: 'কর্পোরেট ও ব্যাংকিং/RMG ক্লায়েন্ট',
    whoEn: 'Enterprise DIA & Banking Clients',
    workBn: '3D গ্লাসি হোয়াইট সেলফ-সার্ভিস পোর্টাল, ২৪-ঘণ্টা MRTG ব্যান্ডউইথ গ্রাফ, SLA আপটাইম, বাংলা/ইংরেজি মূসক ৬.৩ ভ্যাট চালান ও L2 NOC টিকেট।',
    workEn: '3D glassy white self-service portal with 24h MRTG graphs, SLA uptime, bilingual Mushak 6.3 VAT invoices, and L2 NOC tickets.',
  },
  {
    route: '/noc',
    name: '24/7 NOC Engineering Console',
    whoBn: 'NOC ইঞ্জিনিয়ার',
    whoEn: 'NOC Engineers',
    workBn: '২২+ ব্র্যান্ড Multi-Brand OLT EMS (1-Click Console, Auto-Sync ONU, ONU Radar), POP Summary Matrix, লাইভ ট্রাফিক গ্রাফ ও রিয়েল IP (1:1 NAT)।',
    workEn: '22+ Brand OLT EMS, POP Matrix, Subscriber Directory, Traffic-Split graphs (IIG/GGC/FNA/CDN/BDIX), 1:1 NAT, and VIP Postpaid.',
  },
  {
    route: '/engr',
    name: 'Field Technician & FTTx Suite',
    whoBn: 'ফিল্ড ইঞ্জিনিয়ার / লাইনম্যান',
    whoEn: 'Field Technicians',
    workBn: 'ম্যানুয়াল Fiber Map ড্রয়িং (Backbone → Summit → TJ/Splitter → Client), দৈনিক GPS মুভমেন্ট ট্র্যাক, Optical Power ক্যালকুলেটর ও পেন্ডিং ইন্সটল।',
    workEn: 'Manual fiber route drawing (Backbone to Client), daily GPS movement track, optical power calculators, and field installation tasks.',
  },
  {
    route: '/marketing & /reseller',
    name: 'Marketing CRM & MAC Reseller',
    whoBn: 'সেলস টিম ও এরিয়া রিসেলার',
    whoEn: 'Field Sales & MAC Resellers',
    workBn: 'নতুন কানেকশন অর্ডার, কর্পোরেট কোটেশন PDF, অ্যাকাউন্টস ভেরিফায়েড রিসেলার ওয়ালেট রিচার্জ ও ফিক্সড বিলিং ডেট (১–২৮)।',
    workEn: 'New connection orders, corporate PDF quotations, Account-verified reseller wallet top-ups, and fixed billing dates (1–28).',
  },
  {
    route: '/staff-erp & /callcenter',
    name: 'ABX Staff ERP & 3D Call Center',
    whoBn: 'HR, অ্যাকাউন্টস ও কল সেন্টার',
    whoEn: 'HR, Payroll & Call Center',
    workBn: 'ZKTeco/Hikvision হাজিরা, Approval-locked ছুটি/কাজ/পে-রোল, 3D গ্লাস কল সেন্টার হেল্পডেস্ক ও বাংলা SIP AI + WhatsApp অটো-ডিসপ্যাচ।',
    workEn: 'Biometric attendance, approval-locked leave/work-log/payroll, 3D glass call center desk, and Bengali SIP AI with WhatsApp dispatch.',
  },
  {
    route: '/client',
    name: 'Customer Self-Care Portal',
    whoBn: 'ইন্টারনেট গ্রাহক',
    whoEn: 'End Subscribers',
    workBn: 'অনলাইন বিল পেমেন্ট (SSLCommerz/bKash/Nagad), ১-ক্লিক Wi-Fi ও PPPoE পাসওয়ার্ড চেঞ্জ, স্পিড টেস্ট, অপটিক্যাল dBm চেক এবং সাপোর্ট টিকেট।',
    workEn: 'Online bill pay, 1-click Wi-Fi SSID/Password & PPPoE secret changer, speed check, optical dBm health, and support tickets.',
  },
];

const QUICK_START_STEPS = [
  {
    id: 'step-vault',
    tab: 'secrets-vault' as TutorialTargetTab,
    bnTitle: '১. Secrets & Gateways ভল্ট চেক ও সেটআপ করুন',
    enTitle: '1. Configure or Verify Secrets & Gateways Vault',
    bnDesc: 'SSLCommerz, Resend, ADMS Secret, OLT Key বা Telegram/WhatsApp থাকলে এখানে বসান; না থাকলে Sandbox মোড টেস্ট করে নিন।',
    enDesc: 'Enter SSLCommerz, Resend, ADMS, OLT Key, or Telegram/WhatsApp tokens—or run the Sandbox verification check.',
  },
  {
    id: 'step-tenant',
    tab: 'tenants' as TutorialTargetTab,
    bnTitle: '২. প্রথম ISP অর্গানাইজেশন ও মডিউল লাইসেন্স সেট করুন',
    enTitle: '2. Create Your First ISP Tenant & Module Licensing',
    bnDesc: 'Tenants & Licenses ট্যাবে গিয়ে ISP-র নাম, ONU লিমিট এবং চালু মডিউলগুলো (FTTx GIS, ABX ERP, OLT EMS) নির্বাচন করুন।',
    enDesc: 'Register your ISP organization, set ONU capacity, and toggle included SaaS modules.',
  },
  {
    id: 'step-brand',
    tab: 'whitelabel' as TutorialTargetTab,
    bnTitle: '৩. White-Label ব্র্যান্ডিং ও Custom Domain মিলিয়ে নিন',
    enTitle: '3. Verify White-Label Branding & Custom Domain',
    bnDesc: 'ক্লায়েন্টের লোগো, ডোমেইন ও প্রাইমারি কালার সেভ করে ১-ক্লিকে /head বা /system পোর্টাল লাইভ প্রিভিউ দেখুন।',
    enDesc: 'Set logo, custom domain, and brand color, then launch a live preview into /head or /system.',
  },
  {
    id: 'step-license',
    tab: 'licenses' as TutorialTargetTab,
    bnTitle: '৪. ডোমেইন-লক লাইসেন্স কী অথবা ৭-দিনের ডেমো লিংক তৈরি করুন',
    enTitle: '4. Issue Domain-Locked License Key or 7-Day Demo Link',
    bnDesc: 'পেইড ক্লায়েন্টের জন্য Anti-Piracy License Key অথবা নতুন কাস্টমারের জন্য ৭-দিনের ডেমো লিংক জেনারেট করুন।',
    enDesc: 'Generate an HMAC-signed production license key or a 7-day prospect evaluation link.',
  },
  {
    id: 'step-ops',
    tab: 'demo-leads' as TutorialTargetTab,
    bnTitle: '৫. দৈনিক লিড ফলো-আপ, ইনভয়েস ও নেটওয়ার্ক মনিটর চালু রাখুন',
    enTitle: '5. Run Daily Lead Follow-Ups, Invoices & Network Ops',
    bnDesc: 'Demo Leads, Sales CRM ও Migration Wizard দিয়ে নতুন ক্লায়েন্ট কনভার্ট করুন এবং /noc থেকে লাইভ নেটওয়ার্ক দেখুন।',
    enDesc: 'Convert inbound website leads, issue monthly SaaS invoices, and supervise live NOC operations.',
  },
  {
    id: 'step-team-security',
    tab: 'team-access' as TutorialTargetTab,
    bnTitle: '৬. টিম রোল (Accounts/Installer/Helpdesk) ও Security Governance সেট করুন',
    enTitle: '6. Assign Vendor Team Roles & Security Governance Policies',
    bnDesc: 'নিজের সুপার-ওনার পাসওয়ার্ড শেয়ার না করে Team Access থেকে প্রতিটি টিমের আলাদা আইডি দিন এবং Security Governance ও Edge Cache/WAF চালু রাখুন।',
    enDesc: 'Create dedicated logins for Accounts, Marketing, Installer, and Helpdesk staff, then verify WAF and Security Governance policies.',
  },
  {
    id: 'step-iig-setup',
    tab: 'iig-control' as TutorialTargetTab,
    bnTitle: '৭. IIG অ্যাক্সেস পলিসি ও ডেমো ট্রায়াল মেয়াদ কনফিগার করুন',
    enTitle: '7. Configure IIG Access Switches & Demo Trial Duration',
    bnDesc: 'IIG Access, Packages & Quotes ট্যাবে গিয়ে ক্রস-পোর্টাল সুইচ ও ডিফল্ট ট্রায়াল দিন (১–৩০) সেট করে Save Policy Settings চাপুন।',
    enDesc: 'Set cross-portal IIG switches, instant demo options, and default trial duration in IIG Access, Packages & Quotes.',
  },
];

const FAQ_ITEMS = [
  {
    qBn: 'ক্লায়েন্ট যদি নিজস্ব ডোমেইন (যেমন portal.clientisp.com) চায়, তাহলে কি নতুন সার্ভার কিনতে হবে?',
    aBn: 'না! একটিই Multi-Tenant সার্ভারে ১০০+ ISP ক্লায়েন্টের আলাদা আলাদা কাস্টম ডোমেইন চালাতে পারবেন। শুধু ক্লায়েন্টের ডোমেইন প্যানেলে (Cloudflare/cPanel) একটি CNAME রেকর্ড আপনার মেইন হোস্টের দিকে পয়েন্ট করে দিলেই এবং Master Owner → Tenants & Licenses-এ তাদের ডোমেইন বসালেই তাদের নিজস্ব লোগো, কালার ও ডেটা অটোমেটিক লোড হবে। (বড় কর্পোরেট ক্লায়েন্ট আলাদা ডেডিকেটেড VPS চাইলে সেক্ষেত্রে আপনি তাদের VPS-এ ইনস্টল করে License Keys ট্যাব থেকে Domain+IP লকড কী দিবেন।)',
    qEn: 'If a client wants their own domain (e.g., portal.clientisp.com), do I need a separate server for each ISP?',
    aEn: 'No! One multi-tenant platform server can host 100+ ISP custom domains. Point their subdomain via a CNAME record (in Cloudflare/cPanel) to your platform domain, register the domain in Tenants & Licenses, and issue a Domain-Locked License Key. For enterprise ISPs who pay extra for a dedicated VPS, deploy on their VPS and lock it using License Keys & Anti-Piracy.',
  },
  {
    qBn: 'এখন আমার কাছে SSLCommerz, Resend বা ADMS-এর কোনো Secret Key নেই — ওয়েবসাইট কি ঠিকমতো চলবে?',
    aBn: 'হ্যাঁ, ১০০% ঠিকমতো চলবে! সব এক্সটার্নাল API Key অপশনাল করা আছে। কোনো Key খালি থাকলে সিস্টেম অটোমেটিক Safe Sandbox/Demo মোডে কাজ করবে এবং কোনো ক্র্যাশ বা এরর হবে না। যখন আপনি Key সংগ্রহ করবেন, তখন সরাসরি "Secrets & Gateways" ট্যাবে বসিয়ে Save দিলেই লাইভ হয়ে যাবে।',
    qEn: 'Will the platform work smoothly if I do not have SSLCommerz, Resend, or ADMS API keys yet?',
    aEn: 'Yes, 100%! Every external key is optional with safe Sandbox/Demo fallbacks (including an automatic ephemeral AES-256 key for OLT credentials). Whenever you acquire real merchant or messaging keys, enter them in the "Secrets & Gateways" tab and click Save—no code redeployment required.',
  },
  {
    qBn: 'কোনো ISP ক্লায়েন্ট মাসিক সফটওয়্যার বিল না দিলে কীভাবে তাদের অ্যাক্সেস বন্ধ করব?',
    aBn: '"Tenants & Licenses" ট্যাবে গিয়ে ওই ISP কোম্পানির পাশে থাকা "Suspend" বাটনে ক্লিক করুন। সাথে সাথেই তাদের সব পোর্টাল (/head, /system, /noc) সাসপেন্ড লক স্ক্রিনে চলে যাবে। বিল পরিশোধ করলে "Activate" বা "Extend +1 Yr" দিলেই আবার চালু হয়ে যাবে।',
    qEn: 'How do I lock an ISP tenant if they fail to pay their monthly SaaS subscription?',
    aEn: 'Open "Tenants & Licenses" and click "Suspend" on that tenant. Their portals immediately display the License Suspended lock screen. Once paid, click "Activate" or "Extend +1 Yr" to restore instant access.',
  },
  {
    qBn: 'ডেমো দেখার সময় কোনো ক্লায়েন্ট কি ভুল করে তাদের লাইভ MikroTik রাউটার ডাউন করে ফেলবে?',
    aBn: 'কখনই না! প্রথমত, ডেমো পোর্টাল বাই-ডিফল্ট Safe Sandbox মোডে কাজ করে তাই রিয়েল রাউটার ছাড়াই সব ফিচার টেস্ট করা যায়। দ্বিতীয়ত, কেউ যদি রিয়েল MikroTik টেস্ট করতে চায়, আমাদের `/system`-এর "1-Click Idempotent RouterOS v6/v7 Script" কখনোই চলমান PPPoE সেশন বা ফায়ারওয়াল ভাঙে না — এটি শুধু একটি আলাদা API গ্রুপ ও ইউজার তৈরি করে।',
    qEn: 'Can a prospect accidentally break their live MikroTik router while testing a self-service demo?',
    aEn: 'No! Demos run safely in full Sandbox mode out of the box without touching any live hardware. If a prospect opts to test their live MikroTik, our 1-Click Idempotent RouterOS v6/v7 script only adds a dedicated API user/group and locks `/ip service api`—never disconnecting active PPPoE sessions.',
  },
  {
    qBn: 'Master Owner-এর Accounts, Marketing, Installer বা Helpdesk টিমকে কি সব ট্যাব দেখাতে হবে?',
    aBn: 'না! "Team Access & Credentials" ট্যাবে গিয়ে প্রতিটি মেম্বারের জন্য আলাদা রোল নির্বাচন করলে তারা শুধু তাদের কাজের ট্যাবই দেখতে পাবে (যেমন Accounts শুধু অর্ডার ও বিলিং, Installer শুধু ইন্সটলেশন ও মাইগ্রেশন, Helpdesk শুধু সাপোর্ট টিকেট)। এতে আপনার API ভল্ট, সিকিউরিটি ও টেন্যান্ট লাইসেন্স সম্পূর্ণ নিরাপদ থাকে।',
    qEn: 'Do Accounts, Marketing, Installer, or Helpdesk staff see every Master Owner tab?',
    aEn: 'No. Assigning a role in "Team Access & Credentials" automatically restricts each staff login strictly to its own tabs—protecting secrets, tenant controls, and owner-only settings.',
  },
  {
    qBn: 'ISP-র Head পোর্টাল থেকে নতুন ফিচার বা পারমিশন যেকোনো রোলে কীভাবে যোগ করব?',
    aBn: '`/head` পোর্টালে লগইন করে User Management → "Role Features" ট্যাবে যান। সেখানে `admin`, `accounts`, `noc`, `engineer`, `marketing`, `callcenter`, `reseller` বা `client` — যেকোনো রোলের সাইডবার ট্যাব ও অতিরিক্ত পারমিশন তাৎক্ষণিকভাবে যোগ, হাইড বা রিসেট করতে পারবেন।',
    qEn: 'How can an ISP Head dynamically add or hide features for any role?',
    aEn: 'Sign in to `/head`, open User Management → "Role Features", pick any of the 8 non-Head roles, toggle sidebar tabs or extra permissions, and save—or reset to defaults anytime.',
  },
];

const CHECKLIST_STORAGE_KEY = 'master_owner_tutorial_checklist_v1';

export const MasterOwnerTutorialGuide: React.FC<MasterOwnerTutorialGuideProps> = ({
  onNavigateTab,
  onOpenShowcase,
  tenantCount,
  activeLicenseCount,
}) => {
  const [lang, setLang] = useState<Lang>('bn');
  const [subSection, setSubSection] = useState<GuideSubSection>('sales-domain');
  const [searchQuery, setSearchQuery] = useState('');
  const [category, setCategory] = useState<GuideCategory>('all');
  const [openFaqIdx, setOpenFaqIdx] = useState<number | null>(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [guideHubOpen, setGuideHubOpen] = useState(false);
  const [completedSteps, setCompletedSteps] = useState<Record<string, boolean>>(() => {
    try {
      const saved = localStorage.getItem(CHECKLIST_STORAGE_KEY);
      return saved ? (JSON.parse(saved) as Record<string, boolean>) : {};
    } catch {
      return {};
    }
  });

  useEffect(() => {
    try {
      localStorage.setItem(CHECKLIST_STORAGE_KEY, JSON.stringify(completedSteps));
    } catch {
      // Ignore storage quota errors
    }
  }, [completedSteps]);

  const toggleStep = (id: string) => {
    setCompletedSteps((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  const copySnippet = async (id: string, text: string) => {
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
      }
      setCopiedId(id);
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      // Ignore clipboard fallback
    }
  };

  const completedCount = QUICK_START_STEPS.filter((s) => completedSteps[s.id]).length;

  const filteredGuides = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return TAB_GUIDES.filter((item) => {
      if (category !== 'all' && item.category !== category) return false;
      if (!q) return true;
      return (
        item.tabLabel.toLowerCase().includes(q) ||
        item.titleBn.toLowerCase().includes(q) ||
        item.titleEn.toLowerCase().includes(q) ||
        item.summaryBn.toLowerCase().includes(q) ||
        item.summaryEn.toLowerCase().includes(q) ||
        item.capabilitiesBn.some((c) => c.toLowerCase().includes(q)) ||
        item.capabilitiesEn.some((c) => c.toLowerCase().includes(q))
      );
    });
  }, [category, searchQuery]);

  const isBn = lang === 'bn';

  const dnsConfigSnippet = `# Option A: Client Cloudflare / cPanel DNS Record (Recommended)
Type:   CNAME
Name:   portal                  # Creates: portal.clientisp.com
Target: your-saas-platform.com  # Your Master SaaS Domain (or Cloud Run / VPS host)
Proxy:  Proxied (Cloudflare Auto-SSL) or DNS Only + Let's Encrypt

# Option B: Dedicated VPS Nginx Reverse Proxy + Free SSL (Certbot)
server {
    listen 80;
    server_name portal.clientisp.com;
    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
# Then run: sudo certbot --nginx -d portal.clientisp.com`;

  const clientDemoWhatsappTemplate = isBn
    ? `আসসালামু আলাইকুম! আপনার ISP-র জন্য আমাদের সম্পূর্ণ অটোমেটেড ISP Billing + 22+ Brand OLT EMS + FTTx GIS + Staff ERP প্ল্যাটফর্মের ৭-দিনের ব্র্যান্ডেড ডেমো রেডি করা হয়েছে।

🔗 ডেমো পোর্টাল লিংক: [এখানে 7-Day Demo Link বসান]
👤 /head (মালিক পোর্টাল) ও /system (অ্যাডমিন পোর্টাল) সরাসরি টেস্ট করতে পারবেন।

✅ ডেমোতে আপনি নিজে যা যা চেক করতে পারবেন:
1. POP & Zone Summary Matrix ও Subscriber Directory (Excel/Word/PDF রিপোর্ট)
2. ২২+ ব্র্যান্ড OLT EMS, Auto-Sync ONU এবং Optical Power & Splitter ক্যালকুলেটর
3. MikroTik Core BNG কানেকশন টেস্ট (আমাদের ১-ক্লিক সেফ স্ক্রিপ্ট কোনো রানিং লাইন ডিসকানেক্ট করে না!)
4. অটো bKash/Nagad/SSLCommerz বিলিং ও কাস্টমার Self-Care Wi-Fi চেঞ্জার

আপনি চাইলে আমি নিজে অনলাইনে (AnyDesk/Zoom) আপনার MikroTik, OLT ও নিজস্ব ডোমেইন (portal.yourisp.com) ফুল সেটআপ করে রানিং করে দিব। সময় জানালে শুরু করতে পারি!`
    : `Hello! Your branded 7-day evaluation demo of our complete ISP Billing + 22+ Brand OLT EMS + FTTx GIS + Staff ERP platform is ready.

Demo Link: [Paste 7-Day Demo Link here]
Explore /head (MD), /system (Admin), /noc (NOC), and /client (Self-Care) immediately in safe Sandbox mode.

What you can test right now:
1. POP & Zone Summary Matrix & Subscriber Directory (Excel/Word/CSV/PDF exports)
2. 22+ Brand OLT EMS, 1-Click Auto-Sync ONU, and Field Optical/Splitter Calculators
3. Safe 1-Click Idempotent MikroTik RouterOS v6/v7 Setup Script (zero live disconnects)
4. Automated bKash/Nagad/SSLCommerz billing & Customer Wi-Fi/PPPoE Password Changer

When you are ready to go live on your own domain (portal.yourisp.com), I will handle the full MikroTik Core BNG, OLT, migration, and staff onboarding end-to-end.`;

  return (
    <div className="space-y-6">
      {/* Header Banner */}
      <div className="neu-obsidian-canvas rounded-2xl p-6">
        <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-800/80 pb-5">
          <div className="max-w-3xl">
            <div className="flex items-center gap-2 text-xs font-medium text-amber-400">
              <BookOpen className="h-3.5 w-3.5" />
              <span>
                {isBn
                  ? 'মাস্টার ওনার বিজনেস, কাস্টম ডোমেইন ও ইঞ্জিনিয়ারিং প্লেবুক'
                  : 'Master Owner Business, Custom Domain & Pro Engineering Playbook'}
              </span>
            </div>
            <h2 className="mt-1 font-display text-2xl font-bold tracking-tight text-slate-100">
              {isBn
                ? 'কী সেল করবেন, কাস্টম ডোমেইন ও ফুল ISP সেটআপ গাইডলাইন'
                : 'What to Sell, Custom Domains & Full ISP Commissioning Guide'}
            </h2>
            <p className="mt-1.5 text-sm text-slate-400">
              {isBn
                ? 'ISP ক্লায়েন্টদের কাছে কী কী প্যাকেজ বিক্রি করবেন, কীভাবে তাদের নিজস্ব ডোমেইনে পোর্টাল চালু করবেন, কীভাবে প্রফেশনাল ইঞ্জিনিয়ার হিসেবে MikroTik/OLT ফুল সেটআপ করে দিবেন এবং ডেমো ক্লায়েন্ট কীভাবে নিজে টেস্ট করবে — সব এক জায়গায়।'
                : 'Your complete blueprint for selling ISP SaaS packages, connecting custom white-label domains, commissioning MikroTik/OLT networks like a senior engineer, and running self-service prospect demos.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => downloadCompleteSetupGuidePdf()}
              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400 transition-colors"
            >
              <Download className="h-3.5 w-3.5" />
              <span>{isBn ? 'Setup Guide PDF (8 Pages)' : 'Download Guide PDF (8 Pages)'}</span>
            </button>

            <button
              type="button"
              onClick={() => setGuideHubOpen(true)}
              className="glass-noc-btn inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold text-amber-300"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>{isBn ? 'Print / Save বাংলা + EN PDF' : 'Print / Save Bilingual PDF'}</span>
            </button>

            {/* Bangla / English Language Toggle */}
            <div className="neu-obsidian-well inline-flex rounded-xl p-1 text-xs font-semibold">
              <button
                type="button"
                onClick={() => setLang('bn')}
                className={`rounded-lg px-3.5 py-1.5 transition-colors ${
                  isBn ? 'bg-amber-500/20 text-amber-300' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                বাংলা গাইড
              </button>
              <button
                type="button"
                onClick={() => setLang('en')}
                className={`rounded-lg px-3.5 py-1.5 transition-colors ${
                  !isBn ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                English Guide
              </button>
            </div>

            {onOpenShowcase && (
              <button
                type="button"
                onClick={onOpenShowcase}
                className="glass-noc-btn inline-flex items-center gap-1.5 whitespace-nowrap rounded-xl px-3.5 py-2 text-xs font-semibold text-cyan-300"
              >
                <ExternalLink className="h-3.5 w-3.5" />
                <span>{isBn ? 'পাবলিক ওয়েবসাইট দেখুন' : 'View Public Site'}</span>
              </button>
            )}
          </div>
        </div>

        {/* 3 Sub-Section Switcher Tabs */}
        <div className="mt-5 flex flex-wrap items-center justify-between gap-4">
          <div className="neu-obsidian-well inline-flex flex-wrap items-center gap-1 rounded-xl p-1 text-xs font-semibold">
            <button
              type="button"
              onClick={() => setSubSection('sales-domain')}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 transition-colors ${
                subSection === 'sales-domain'
                  ? 'bg-amber-500/20 text-amber-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Globe className="h-3.5 w-3.5" />
              <span>
                {isBn ? '১. কী সেল করবেন ও কাস্টম ডোমেইন' : '1. What to Sell & Custom Domain'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubSection('pro-setup')}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 transition-colors ${
                subSection === 'pro-setup'
                  ? 'bg-cyan-500/20 text-cyan-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Wrench className="h-3.5 w-3.5" />
              <span>
                {isBn ? '২. প্রো ইঞ্জিনিয়ার সেটআপ ও সেলফ-ডেমো' : '2. Pro Engineer Setup & Self-Demo'}
              </span>
            </button>

            <button
              type="button"
              onClick={() => setSubSection('panel-guide')}
              className={`inline-flex items-center gap-2 whitespace-nowrap rounded-lg px-4 py-2 transition-colors ${
                subSection === 'panel-guide'
                  ? 'bg-emerald-500/20 text-emerald-200'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>
                {isBn ? '৩. ১৯টি অপশন গাইড, নতুন ফিচার ও পোর্টাল ম্যাপ' : '3. 19-Tab Guide, New Features & Portal Map'}
              </span>
            </button>
          </div>

          <div className="flex items-center gap-4 font-mono text-xs tabular-nums text-slate-400">
            <span>
              {isBn ? 'টেন্যান্ট:' : 'Tenants:'}{' '}
              <strong className="text-emerald-400">{tenantCount}</strong>
            </span>
            <span>
              {isBn ? 'অ্যাক্টিভ কী:' : 'Active Keys:'}{' '}
              <strong className="text-amber-300">{activeLicenseCount}</strong>
            </span>
            <span>
              {isBn ? 'চেকলিস্ট:' : 'Checklist:'}{' '}
              <strong className="text-cyan-300">
                {completedCount}/{QUICK_START_STEPS.length}
              </strong>
            </span>
          </div>
        </div>
      </div>

      {/* =====================================================================
          SUB-SECTION 1: WHAT TO SELL TO ISPs + CUSTOM WHITE-LABEL DOMAIN SETUP
         ===================================================================== */}
      {subSection === 'sales-domain' && (
        <div className="space-y-6">
          {/* Part A: What Exactly You Sell to ISP Providers */}
          <div className="neu-obsidian-frame rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <div className="text-xs font-medium text-amber-400">
                  {isBn ? 'বিজনেস মডেল ও প্রোডাক্ট লাইনআপ' : 'Your SaaS Business Model & Product Lineup'}
                </div>
                <h3 className="mt-0.5 text-lg font-bold text-slate-100">
                  {isBn
                    ? 'ISP প্রোভাইডারদের কাছে আপনি ঠিক কী কী সেল করবেন? (৪টি আয়ের উৎস)'
                    : 'What Exactly You Sell to ISP Providers (4 Revenue Streams)'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('presentation')}
                className="glass-noc-btn inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-2 text-xs font-semibold text-amber-300"
              >
                <Presentation className="h-3.5 w-3.5" />
                <span>{isBn ? 'সেলস পিচ ডেক খুলুন' : 'Open Sales Pitch Deck'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {SELLABLE_PRODUCTS.map((prod, idx) => (
                <div key={idx} className="glass-noc-card rounded-2xl p-5 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-mono text-[11px] font-semibold text-cyan-400">
                      {isBn ? prod.tagBn : prod.tagEn}
                    </span>
                    <span className="font-mono text-[11px] font-semibold text-emerald-300">
                      {prod.priceHint}
                    </span>
                  </div>
                  <h4 className="text-sm font-bold text-slate-100">
                    {isBn ? prod.titleBn : prod.titleEn}
                  </h4>
                  <div className="rounded-lg border border-slate-800 bg-[#060a14] px-3 py-1.5 text-[11px] text-slate-400">
                    <strong className="text-slate-200">{isBn ? 'টার্গেট ক্লায়েন্ট: ' : 'Target Buyer: '}</strong>
                    {isBn ? prod.whoBn : prod.whoEn}
                  </div>
                  <ul className="space-y-1.5 text-xs text-slate-300">
                    {(isBn ? prod.includesBn : prod.includesEn).map((line, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                        <span>{line}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {/* Part B: Custom White-Label Domain Setup Playbook */}
          <div className="neu-obsidian-frame rounded-2xl p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <div className="text-xs font-medium text-cyan-400">
                  {isBn ? 'হোয়াইট-লেবেল কাস্টম ডোমেইন আর্কিটেকচার' : 'White-Label Custom Domain Architecture'}
                </div>
                <h3 className="mt-0.5 text-lg font-bold text-slate-100">
                  {isBn
                    ? 'ক্লায়েন্টের নিজস্ব ডোমেইন (যেমন portal.clientisp.com) কীভাবে যুক্ত করবেন?'
                    : 'How to Connect an ISP’s Own Custom Domain (e.g. portal.clientisp.com)'}
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  {isBn
                    ? 'আপনাকে প্রতি ক্লায়েন্টের জন্য আলাদা সার্ভার কিনতে হবে না। আপনার একটিই Multi-Tenant সার্ভারে ১০০+ ISP তাদের নিজস্ব ডোমেইন, নিজস্ব লোগো ও আলাদা ডেটা নিয়ে চলবে — অথবা বড় কর্পোরেট ক্লায়েন্ট চাইলে তাদের নিজস্ব VPS-এ Domain+IP লকড লাইসেন্স দিতে পারবেন।'
                    : 'No need to buy a new server for every client. Host 100+ ISPs on one multi-tenant server with isolated branding and custom domains, OR deploy on a corporate client’s own VPS locked with an Anti-Piracy key.'}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateTab('whitelabel')}
                  className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-cyan-300"
                >
                  <Palette className="h-3.5 w-3.5" />
                  <span>{isBn ? 'White-Label সেটআপ' : 'White-Label Setup'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('licenses')}
                  className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-amber-300"
                >
                  <KeyRound className="h-3.5 w-3.5" />
                  <span>{isBn ? 'Domain License Key' : 'Domain License Key'}</span>
                </button>
              </div>
            </div>

            {/* 4-Step Visual Flow */}
            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  num: '01',
                  titleBn: 'সাব-ডোমেইন ঠিক করুন',
                  titleEn: 'Pick Client Subdomain',
                  descBn:
                    'ক্লায়েন্টের মেইন ওয়েবসাইট যদি `abcnetbd.com` হয়, তবে পোর্টালের জন্য একটি সাব-ডোমেইন নিন: `portal.abcnetbd.com` বা `billing.abcnetbd.com`।',
                  descEn:
                    'Keep their main marketing site untouched and pick a dedicated subdomain like `portal.abcnetbd.com` or `my.abcnetbd.com`.',
                },
                {
                  num: '02',
                  titleBn: 'ক্লায়েন্টের DNS-এ CNAME দিন',
                  titleEn: 'Add 1 DNS CNAME Record',
                  descBn:
                    'ক্লায়েন্টের Cloudflare বা cPanel DNS-এ গিয়ে একটি CNAME রেকর্ড অ্যাড করুন: Name = `portal`, Target = আপনার মেইন SaaS সার্ভার ডোমেইন। (Cloudflare Proxy অন থাকলে অটো Free SSL চালু হয়ে যাবে!)',
                  descEn:
                    'In the client’s Cloudflare or cPanel DNS, add 1 CNAME record: Name = `portal`, Target = your SaaS platform host. Enable Cloudflare Proxy or Certbot for automatic HTTPS SSL.',
                },
                {
                  num: '03',
                  titleBn: 'Master Owner-এ ডোমেইন ও লোগো সেভ',
                  titleEn: 'Bind Domain & Brand in Master Owner',
                  descBn:
                    'Master Owner → `Tenants & Licenses`-এ গিয়ে ওই ISP-র Custom Domain ঘরে `portal.abcnetbd.com` লিখুন, তাদের লোগো ও কালার সেভ করুন।',
                  descEn:
                    'In Master Owner → `Tenants & Licenses` & `White-Label Live Preview`, save `portal.abcnetbd.com`, their logo, monogram, and brand accent color.',
                },
                {
                  num: '04',
                  titleBn: 'Domain-Lock লাইসেন্স কী ইস্যু',
                  titleEn: 'Issue Domain-Locked License Key',
                  descBn:
                    '`License Keys & Anti-Piracy` ট্যাবে গিয়ে `portal.abcnetbd.com` এর নামে লাইসেন্স কী তৈরি করুন। এখন থেকে ক্লায়েন্ট ওই ডোমেইনে ঢুকলেই নিজের ব্র্যান্ডেড `/head`, `/system`, `/noc` ও `/client` পোর্টাল পাবে!',
                  descEn:
                    'Generate an HMAC-signed key bound to `portal.abcnetbd.com` in `License Keys & Anti-Piracy`. Their team & subscribers now log in entirely under their own brand!',
                },
              ].map((st) => (
                <div key={st.num} className="glass-noc-card rounded-xl p-4 space-y-2">
                  <div className="font-mono text-xs font-bold text-amber-400">STEP {st.num}</div>
                  <h4 className="text-sm font-bold text-slate-100">
                    {isBn ? st.titleBn : st.titleEn}
                  </h4>
                  <p className="text-xs leading-relaxed text-slate-300">
                    {isBn ? st.descBn : st.descEn}
                  </p>
                </div>
              ))}
            </div>

            {/* Copyable DNS & Nginx Reverse Proxy Reference */}
            <div className="rounded-xl border border-slate-800 bg-[#060a14] overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-slate-200">
                  <Terminal className="h-3.5 w-3.5 text-cyan-400" />
                  <span>
                    {isBn
                      ? 'কপি করার জন্য রেডি DNS CNAME ও Nginx SSL কনফিগ টেমপ্লেট'
                      : 'Copy-Ready DNS CNAME & Nginx HTTPS Reverse Proxy Template'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => copySnippet('dns', dnsConfigSnippet)}
                  className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-medium text-cyan-300"
                >
                  {copiedId === 'dns' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  <span>{copiedId === 'dns' ? (isBn ? 'কপি হয়েছে' : 'Copied') : (isBn ? 'টেমপ্লেট কপি' : 'Copy Template')}</span>
                </button>
              </div>
              <pre className="overflow-x-auto p-4 font-mono text-[11px] leading-relaxed text-cyan-200/90">
                {dnsConfigSnippet}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-SECTION 2: PRO ENGINEER FULL SETUP SOP + SELF-SERVICE DEMO GUIDE
         ===================================================================== */}
      {subSection === 'pro-setup' && (
        <div className="space-y-6">
          {/* Part A: 6-Phase Turnkey Commissioning Playbook */}
          <div className="neu-obsidian-frame rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <div className="text-xs font-medium text-cyan-400">
                  {isBn ? 'টার্নকি ইঞ্জিনিয়ারিং স্ট্যান্ডার্ড অপারেটিং প্রসিডিউর (SOP)' : 'Turnkey Engineering Standard Operating Procedure (SOP)'}
                </div>
                <h3 className="mt-0.5 text-lg font-bold text-slate-100">
                  {isBn
                    ? 'প্রফেশনাল ইঞ্জিনিয়ার হিসেবে ক্লায়েন্টের MikroTik, OLT ও ফুল নেটওয়ার্ক সেটআপ করার ৬ ধাপ'
                    : '6-Phase Blueprint to Commission a Client’s Entire ISP Network Like a Senior Engineer'}
                </h3>
                <p className="mt-1 text-xs text-slate-400">
                  {isBn
                    ? 'এই ৬টি ধাপ সিরিয়াল অনুযায়ী অনুসরণ করলে মাত্র ৯০ মিনিটে আপনি যেকোনো ISP-র লাইভ লাইন না কেটেই পুরো সিস্টেম রানিং করে হ্যান্ডওভার দিতে পারবেন।'
                    : 'Follow these 6 phases in order to commission any live ISP—from Core BNG MikroTik & 22+ vendor OLTs to billing & staff handover—in ~90 minutes with zero downtime.'}
                </p>
              </div>
              <span className="font-mono text-xs text-emerald-300">
                {isBn ? 'মোট সময়: ~৯০ মিনিট · ০% ডাউনটাইম' : 'Total Time: ~90 Min · Zero Downtime'}
              </span>
            </div>

            <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
              {PRO_COMMISSIONING_PHASES.map((phase) => {
                const Icon = phase.icon;
                return (
                  <div
                    key={phase.step}
                    className="glass-noc-card flex flex-col justify-between rounded-2xl p-5 space-y-3.5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-3 border-b border-slate-800/80 pb-3">
                        <div className="flex items-start gap-3">
                          <div className="neu-obsidian-well flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-cyan-300">
                            <Icon className="h-4.5 w-4.5" />
                          </div>
                          <div>
                            <div className="flex items-center gap-2 font-mono text-[11px] text-amber-300">
                              <span>PHASE {phase.step}</span>
                              <span className="text-slate-600">·</span>
                              <span className="text-slate-400">{phase.duration}</span>
                            </div>
                            <h4 className="mt-0.5 text-sm font-bold text-slate-100">
                              {isBn ? phase.titleBn : phase.titleEn}
                            </h4>
                          </div>
                        </div>
                      </div>

                      <p className="text-xs text-slate-300 leading-relaxed">
                        {isBn ? phase.descBn : phase.descEn}
                      </p>

                      <ul className="space-y-1.5 text-xs text-slate-300">
                        {(isBn ? phase.bulletsBn : phase.bulletsEn).map((b, i) => (
                          <li key={i} className="flex items-start gap-2">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-cyan-400" />
                            <span>{b}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <div className="pt-2 border-t border-slate-800/70">
                      <button
                        type="button"
                        onClick={() => onNavigateTab(phase.actionTab)}
                        className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-cyan-300"
                      >
                        <span>{isBn ? phase.actionLabelBn : phase.actionLabelEn}</span>
                        <ArrowRight className="h-3 w-3" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Part B: Self-Service Demo Onboarding Guide (When a Prospect Wants to Test Themselves) */}
          <div className="neu-obsidian-frame rounded-2xl p-5 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
              <div>
                <div className="flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {isBn ? 'সেলফ-সার্ভিস ডেমো ও ক্লায়েন্ট অনবোর্ডিং ফ্লো' : 'Self-Service Prospect Demo & Safe Testing Flow'}
                  </span>
                </div>
                <h3 className="mt-0.5 text-lg font-bold text-slate-100">
                  {isBn
                    ? 'কেউ ডেমো চাইলে তারা নিজে কীভাবে সেটআপ ও টেস্ট করবে?'
                    : 'How a Prospect ISP Tests & Sets Up a Demo on Their Own'}
                </h3>
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onNavigateTab('demos')}
                  className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-amber-300"
                >
                  <Clock className="h-3.5 w-3.5" />
                  <span>{isBn ? '7-Day Demo তৈরি করুন' : 'Create 7-Day Demo'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => onNavigateTab('demo-leads')}
                  className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold text-cyan-300"
                >
                  <Mail className="h-3.5 w-3.5" />
                  <span>{isBn ? 'Demo Leads দেখুন' : 'View Demo Leads'}</span>
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-4">
              {[
                {
                  num: '1',
                  titleBn: 'ডেমো অ্যাক্সেস পাওয়ার ২ উপায়',
                  titleEn: '2 Ways to Get Demo Access',
                  bodyBn:
                    'কাস্টমার নিজে আপনার ওয়েবসাইটে (`/`) ফর্ম পূরণ করে সাথে সাথে ৪৮ ঘণ্টার `/head` ও `/system` আইডি নিতে পারবে; অথবা আপনি Master Owner → `7-Day Demo Generator` থেকে তাদের কোম্পানির নামসহ ব্র্যান্ডেড লিংক পাঠাতে পারবেন।',
                  bodyEn:
                    'Option A: Prospect submits the form on `/` for instant 48-hour `/head` & `/system` credentials. Option B: You generate a branded 7-day link with their ISP name in `7-Day Demo Generator`.',
                },
                {
                  num: '2',
                  titleBn: 'জিরো-রিস্ক স্যান্ডবক্স টেস্ট',
                  titleEn: 'Zero-Risk Sandbox Exploration',
                  bodyBn:
                    'কোনো রাউটার বা API Key ছাড়াই তারা POP Matrix, Subscriber Directory, Excel/Word/PDF এক্সপোর্ট, ২২+ OLT ক্যালকুলেটর, bKash/SSLCommerz চেকআউট ও কাস্টমার পোর্টাল সবকিছু লাইভ টেস্ট করতে পারবে।',
                  bodyEn:
                    'Without entering a single router IP or API key, they can test POP Matrix, Subscriber Directory exports, OLT optical calculators, billing, and customer self-care immediately.',
                },
                {
                  num: '3',
                  titleBn: 'নিজে MikroTik টেস্ট (১-ক্লিক সেফ স্ক্রিপ্ট)',
                  titleEn: 'Optional Live MikroTik Test',
                  bodyBn:
                    'যদি ডেমো ইউজার নিজের MikroTik কানেক্ট করে দেখতে চায়, তবে `/system` → MikroTik Setup Script কপি করে Winbox Terminal-এ পেস্ট করবে। এটি Idempotent স্ক্রিপ্ট — কোনো চলমান গ্রাহকের নেট ডিসকানেক্ট হবে না!',
                  bodyEn:
                    'If they want to test a real MikroTik, they copy the 1-click idempotent script inside `/system` into Winbox Terminal—safely creating API access with zero live PPPoE interruption.',
                },
                {
                  num: '4',
                  titleBn: 'ডেমো থেকে পেইড ক্লায়েন্টে কনভার্ট',
                  titleEn: 'Convert Demo to Paid Tenant',
                  bodyBn:
                    'ডেমো পছন্দ হলে আপনি তাদের সাথে ১৫ মিনিট কথা বলে প্যাকেজ ফাইনাল করবেন, এককালীন ইঞ্জিনিয়ারিং সেটআপ ফি নিবেন এবং উপরের ৬-ধাপের SOP দিয়ে তাদের নিজস্ব ডোমেইনে লাইভ করে দিবেন!',
                  bodyEn:
                    'Once convinced, close the monthly plan + one-time engineering setup fee, add their custom domain in `Tenants & Licenses`, and run the 6-phase commissioning checklist.',
                },
              ].map((card) => (
                <div key={card.num} className="glass-noc-card rounded-xl p-4 space-y-2">
                  <div className="font-mono text-xs font-bold text-emerald-400">STEP 0{card.num}</div>
                  <h4 className="text-sm font-bold text-slate-100">
                    {isBn ? card.titleBn : card.titleEn}
                  </h4>
                  <p className="text-xs leading-relaxed text-slate-300">
                    {isBn ? card.bodyBn : card.bodyEn}
                  </p>
                </div>
              ))}
            </div>

            {/* Copyable WhatsApp Demo & Onboarding Script */}
            <div className="rounded-xl border border-emerald-500/25 bg-[#060a14] overflow-hidden">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 px-4 py-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-300">
                  <MessageSquare className="h-3.5 w-3.5" />
                  <span>
                    {isBn
                      ? 'ক্লায়েন্টকে WhatsApp-এ পাঠানোর রেডি প্রফেশনাল ডেমো মেসেজ (১-ক্লিক কপি)'
                      : 'Ready-to-Send Professional WhatsApp Demo Message (1-Click Copy)'}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => copySnippet('wa-msg', clientDemoWhatsappTemplate)}
                  className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3 py-1 text-[11px] font-medium text-emerald-300"
                >
                  {copiedId === 'wa-msg' ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                  <span>
                    {copiedId === 'wa-msg'
                      ? isBn
                        ? 'মেসেজ কপি হয়েছে'
                        : 'Message Copied'
                      : isBn
                        ? 'মেসেজ কপি করুন'
                        : 'Copy Message'}
                  </span>
                </button>
              </div>
              <pre className="whitespace-pre-wrap p-4 font-sans text-xs leading-relaxed text-slate-200">
                {clientDemoWhatsappTemplate}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* =====================================================================
          SUB-SECTION 3: COMPLETE 12-TAB GUIDE, CHECKLIST, PORTAL MAP & FAQ
         ===================================================================== */}
      {subSection === 'panel-guide' && (
        <div className="space-y-6">
          {/* 5-STEP QUICK-START LAUNCH CHECKLIST */}
          <div className="neu-obsidian-frame rounded-2xl p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-slate-100">
                  {isBn
                    ? 'শুরু করার ৫ ধাপের চেকলিস্ট (প্রথম দিন থেকেই কীভাবে চালাবেন)'
                    : '5-Step Quick-Start Launch Checklist (Day-1 Setup Roadmap)'}
                </h3>
                <p className="text-xs text-slate-400">
                  {isBn
                    ? 'একটি করে ধাপ সম্পন্ন করুন এবং টিক চিহ্ন দিন — আপনার অগ্রগতি ব্রাউজারে সেভ থাকবে।'
                    : 'Complete each milestone in order and check it off—your progress saves automatically.'}
                </p>
              </div>
              <span className="font-mono text-xs text-amber-300 tabular-nums">
                {completedCount}/{QUICK_START_STEPS.length}
              </span>
            </div>

            <div className="space-y-2.5">
              {QUICK_START_STEPS.map((step) => {
                const done = Boolean(completedSteps[step.id]);
                return (
                  <div
                    key={step.id}
                    className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-3 transition-colors ${
                      done
                        ? 'border-emerald-500/35 bg-emerald-950/20'
                        : 'border-slate-800 bg-[#070b14]/90 hover:border-slate-700'
                    }`}
                  >
                    <button
                      type="button"
                      onClick={() => toggleStep(step.id)}
                      className="flex min-w-0 flex-1 items-start gap-3 text-left"
                    >
                      {done ? (
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                      ) : (
                        <Circle className="mt-0.5 h-5 w-5 shrink-0 text-slate-600" />
                      )}
                      <div className="min-w-0">
                        <div
                          className={`text-sm font-semibold ${
                            done ? 'text-emerald-200 line-through opacity-80' : 'text-slate-100'
                          }`}
                        >
                          {isBn ? step.bnTitle : step.enTitle}
                        </div>
                        <p className="mt-0.5 text-xs text-slate-400">
                          {isBn ? step.bnDesc : step.enDesc}
                        </p>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onNavigateTab(step.tab)}
                      className="glass-noc-btn inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-xs font-semibold text-cyan-300"
                    >
                      <span>{isBn ? 'এখনই যান' : 'Go Now'}</span>
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* COMPLETE 19-TAB DIRECTORY & TUTORIAL CARDS */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-lg font-bold text-slate-100">
                  {isBn
                    ? 'মাস্টার ওনার প্যানেলের ১৯টি অপশনের বিস্তারিত টিউটোরিয়াল'
                    : 'Complete Guide to All 19 Master Owner Control Tabs'}
                </h3>
                <p className="text-xs text-slate-400">
                  {isBn
                    ? 'যেকোনো টপিক সার্চ করুন বা ক্যাটাগরি ফিল্টার করে দেখে নিন।'
                    : 'Search by keyword or filter by workflow category.'}
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <div className="neu-obsidian-well flex min-w-[230px] items-center gap-2 rounded-xl px-3 py-2">
                  <Search className="h-3.5 w-3.5 text-slate-500 shrink-0" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchQuery(e.target.value)}
                    placeholder={isBn ? 'অপশন বা কাজ খুঁজুন (যেমন License, SSL)...' : 'Search option or task...'}
                    className="w-full bg-transparent text-xs text-slate-100 placeholder:text-slate-500 focus:outline-none"
                  />
                </div>

                <div className="neu-obsidian-well inline-flex flex-wrap items-center gap-1 rounded-xl p-1 text-[11px] font-medium">
                  {(
                    [
                      { id: 'all', bn: 'সব অপশন', en: 'All' },
                      { id: 'clients-sales', bn: 'সেলস ও ক্লায়েন্ট', en: 'Sales & Clients' },
                      { id: 'licensing-security', bn: 'লাইসেন্স ও বিলিং', en: 'Licensing' },
                      { id: 'network-ops', bn: 'নেটওয়ার্ক ও মাইগ্রেশন', en: 'Network & Ops' },
                      { id: 'branding-vault', bn: 'ব্র্যান্ড ও API ভল্ট', en: 'Brand & Vault' },
                    ] as const
                  ).map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`whitespace-nowrap rounded-lg px-2.5 py-1 transition-colors ${
                        category === cat.id
                          ? 'bg-amber-500/20 text-amber-300'
                          : 'text-slate-400 hover:text-slate-200'
                      }`}
                    >
                      {isBn ? cat.bn : cat.en}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {filteredGuides.map((guide, index) => {
                const Icon = guide.icon;
                return (
                  <div
                    key={guide.id}
                    className="glass-noc-card flex flex-col justify-between rounded-2xl p-5 space-y-4"
                  >
                    <div className="space-y-3.5">
                      <div className="flex items-start justify-between gap-3 border-b border-slate-800/80 pb-3">
                        <div className="flex items-start gap-3">
                          <div className="neu-obsidian-well flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-amber-400">
                            <Icon className="h-4.5 w-4.5" />
                          </div>
                          <div>
                            <div className="font-mono text-[11px] text-cyan-400">
                              {String(index + 1).padStart(2, '0')}. {guide.tabLabel}
                            </div>
                            <h4 className="mt-0.5 text-sm font-bold text-slate-100">
                              {isBn ? guide.titleBn : guide.titleEn}
                            </h4>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={() => onNavigateTab(guide.id)}
                          className="glass-noc-btn inline-flex items-center gap-1 whitespace-nowrap shrink-0 rounded-lg px-3 py-1.5 text-[11px] font-semibold text-amber-300 hover:text-amber-200"
                        >
                          <span>{isBn ? 'খুলুন' : 'Open Tab'}</span>
                          <ArrowRight className="h-3 w-3" />
                        </button>
                      </div>

                      <p className="text-xs leading-relaxed text-slate-300">
                        {isBn ? guide.summaryBn : guide.summaryEn}
                      </p>

                      <div className="rounded-lg border border-slate-800/90 bg-[#060a14] px-3 py-2 text-[11px] text-slate-400">
                        <span className="font-semibold text-cyan-300">
                          {isBn ? 'কখন ব্যবহার করবেন: ' : 'When to use: '}
                        </span>
                        {isBn ? guide.whenToUseBn : guide.whenToUseEn}
                      </div>

                      <div>
                        <div className="mb-1.5 text-[11px] font-semibold text-slate-200">
                          {isBn ? 'কী কী কাজ করতে পারবেন:' : 'Key Capabilities:'}
                        </div>
                        <ul className="space-y-1 text-xs text-slate-300">
                          {(isBn ? guide.capabilitiesBn : guide.capabilitiesEn).map((cap, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <ShieldCheck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                              <span>{cap}</span>
                            </li>
                          ))}
                        </ul>
                      </div>

                      <div className="border-t border-slate-800/70 pt-3">
                        <div className="mb-1.5 text-[11px] font-semibold text-amber-300">
                          {isBn ? 'ধাপে ধাপে নিয়ম:' : 'Quick Workflow:'}
                        </div>
                        <ol className="space-y-1 text-[11px] text-slate-400">
                          {(isBn ? guide.stepsBn : guide.stepsEn).map((st, i) => (
                            <li key={i} className="flex items-start gap-2">
                              <span className="font-mono font-bold text-slate-500">{i + 1}.</span>
                              <span>{st}</span>
                            </li>
                          ))}
                        </ol>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* NEW PLATFORM FEATURES & SETUP QUICK GUIDE */}
          <div className="glass-noc-card rounded-2xl p-5 sm:p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-800/80 pb-3.5">
              <div className="space-y-1">
                <p className="text-xs font-semibold text-amber-300">
                  {isBn ? 'সর্বশেষ আপডেট ও নতুন ফিচার সেটআপ' : 'Latest Platform Upgrades & Setup'}
                </p>
                <h3 className="text-base sm:text-lg font-bold text-slate-100">
                  {isBn
                    ? 'নতুন যেসব ফিচার যুক্ত হয়েছে ও যেভাবে ব্যবহার করবেন'
                    : 'What Is New Across the Platform & How to Set It Up'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('security-governance')}
                className="glass-noc-btn inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold text-amber-300 hover:text-amber-200"
              >
                <Shield className="h-3.5 w-3.5" />
                <span>{isBn ? 'Security Governance খুলুন' : 'Open Security Governance'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
              {[
                {
                  titleBn: '১. Head Dynamic Role Features Studio',
                  titleEn: '1. Head Dynamic Role Features Studio',
                  descBn: '/head → User Management → Role Features ট্যাব থেকে যেকোনো ৮টি রোলের (Admin, Accounts, NOC, Engineer, Marketing, Call Center, Reseller, Client) সাইডবার ট্যাব ও অতিরিক্ত পারমিশন যেকোনো সময় যোগ, হাইড বা রিসেট করা যায়।',
                  descEn: 'From /head → User Management → Role Features, dynamically add, hide, or reset sidebar tabs and extra permissions for any of the 8 non-Head roles.',
                },
                {
                  titleBn: '২. কঠোর Approval Chain ও Anti-Bypass লক',
                  titleEn: '2. Full Approval Chains & Anti-Bypass Locks',
                  descBn: 'Salary Disburse, Upstream IIG/NTTN বিল, Mushak 6.3, Billing Override, Reseller Top-Up (Accounts যাচাই), Staff Wallet, Inventory Ref, Cash Out, ছুটি (System → Admin → Head), Work Log ও Field/NOC ইন্সটল লক সক্রিয় আছে।',
                  descEn: 'Payroll, upstream bills, Mushak 6.3, billing overrides, reseller top-ups, staff wallets, inventory refs, cash outs, leave, work logs, and Field vs NOC installation stages now enforce strict role approvals.',
                },
                {
                  titleBn: '৩. POP Fiber Map ও Daily Movement Track',
                  titleEn: '3. POP Fiber Map & Daily Movement Track',
                  descBn: 'POP সেকশনে ইঞ্জিনিয়াররা ম্যানুয়ালি Backbone → Summit → Primary Link → TJ/Splitter → Client ফাইবার ম্যাপ আঁকতে পারবেন। Head/System তা দেখতে পারবেন ও নতুন দৈনিক GPS মুভমেন্ট দেখলেও মূল ফাইবার ম্যাপ অপরিবর্তিত থাকবে।',
                  descEn: 'Engineers manually draw fiber routes from backbone to client inside POP. Head and System view both the locked fiber layout and daily movement trails separately.',
                },
                {
                  titleBn: '৪. 3D Glassy White /iig-portal ও /corporate-client',
                  titleEn: '4. 3D Glassy White /iig-portal & /corporate-client',
                  descBn: 'IIG ও কর্পোরেট B2B ক্লায়েন্ট পোর্টাল দুটিতে হালকা 3D গ্লাসি হোয়াইট নিওমরফিজম ডিজাইন, MRTG গ্রাফ ও বাংলা/ইংরেজি মূসক ৬.৩ প্রিন্ট যুক্ত হয়েছে। /callcenter-ও 3D গ্লাস কার্ডে আপগ্রেড করা হয়েছে।',
                  descEn: 'Both standalone IIG and Corporate B2B portals now use the crisp 3D glassy white neumorphism design, alongside upgraded 3D glass styling across /callcenter.',
                },
                {
                  titleBn: '৫. সংক্ষিপ্ত ৬-ট্যাব Home Page (/)',
                  titleEn: '5. Short 6-Tab Home Page (/)',
                  descBn: 'মেইন হোম পেজকে ছোট ও প্রিমিয়াম করতে নিচের সব সেকশন Overview, Modules, Plans & Store, Coverage, IIG & BGP ও Live TV — এই ৬টি ট্যাবে একত্র করা হয়েছে।',
                  descEn: 'All below-the-fold sections on the home page are organized into 6 clean tabs: Overview, Modules, Plans & Store, Coverage, IIG & BGP, and Live TV.',
                },
                {
                  titleBn: '৬. নতুন ৭টি Master Owner কন্ট্রোল ট্যাব',
                  titleEn: '6. Seven New Master Owner Control Tabs',
                  descBn: 'Team Access, Accounts Desk, Installer Desk, Helpdesk Desk, IIG Access & Quotes, Edge Cache/WAF এবং Security Governance — উপরের ১৯-ট্যাব গাইড থেকে প্রতিটির সেটআপ ও "Open Tab" বাটন ব্যবহার করুন।',
                  descEn: 'Team Access, Accounts, Installer, Helpdesk, IIG Control, Edge Cache/WAF, and Security Governance are all documented above with direct Open Tab shortcuts.',
                },
              ].map((item) => (
                <div
                  key={item.titleEn}
                  className="rounded-xl border border-slate-800/80 bg-[#060a14] p-4 space-y-1.5"
                >
                  <div className="text-xs font-bold text-cyan-300">
                    {isBn ? item.titleBn : item.titleEn}
                  </div>
                  <p className="text-xs leading-relaxed text-slate-300">
                    {isBn ? item.descBn : item.descEn}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* FULL WEBSITE & MULTI-PORTAL ARCHITECTURE MAP */}
          <div className="neu-obsidian-frame overflow-hidden rounded-2xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <Server className="h-4 w-4 text-cyan-400" />
                <div>
                  <h3 className="text-base font-bold text-slate-100">
                    {isBn
                      ? 'সম্পূর্ণ ওয়েবসাইট ও নেটওয়ার্ক পোর্টাল ম্যাপ (কোন URL-এ কী কাজ হয়)'
                      : 'Complete Website & Network Portal Architecture Map'}
                  </h3>
                  <p className="text-xs text-slate-400">
                    {isBn
                      ? 'Master Owner ছাড়াও আপনার প্ল্যাটফর্মে প্রতিটি টিমের জন্য আলাদা আলাদা ডেডিকেটেড পোর্টাল রয়েছে।'
                      : 'How your Master Owner panel connects with every public, ISP operations, NOC, field, and client portal.'}
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => onNavigateTab('whitelabel')}
                className="glass-noc-btn inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 py-1.5 text-xs font-semibold text-cyan-300"
              >
                <Layers className="h-3.5 w-3.5" />
                <span>{isBn ? 'যেকোনো পোর্টাল প্রিভিউ করুন' : 'Preview Any Portal'}</span>
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] border-collapse text-left text-xs">
                <thead className="glass-noc-thead text-[11px] font-semibold text-slate-300">
                  <tr>
                    <th className="px-4 py-3">{isBn ? 'পোর্টাল URL' : 'Portal Route'}</th>
                    <th className="px-4 py-3">{isBn ? 'পোর্টালের নাম' : 'Portal Name'}</th>
                    <th className="px-4 py-3">{isBn ? 'কে ব্যবহার করবে' : 'Target Users'}</th>
                    <th className="px-4 py-3">{isBn ? 'মূল কাজসমূহ' : 'Core Operations'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-800/70">
                  {PORTAL_ARCHITECTURE.map((row) => (
                    <tr key={row.route} className="hover:bg-slate-800/30">
                      <td className="px-4 py-3 font-mono text-xs font-semibold text-amber-300 whitespace-nowrap">
                        {row.route}
                      </td>
                      <td className="px-4 py-3 font-semibold text-slate-100 whitespace-nowrap">
                        {row.name}
                      </td>
                      <td className="px-4 py-3 text-cyan-300 whitespace-nowrap">
                        {isBn ? row.whoBn : row.whoEn}
                      </td>
                      <td className="px-4 py-3 text-slate-300 leading-relaxed">
                        {isBn ? row.workBn : row.workEn}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* OWNER FAQ */}
          <div className="neu-obsidian-frame rounded-2xl p-5 space-y-3">
            <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
              <HelpCircle className="h-4 w-4 text-amber-400" />
              <h3 className="text-base font-bold text-slate-100">
                {isBn ? 'সাধারণ প্রশ্ন ও সমাধান (Owner FAQ)' : 'Owner Frequently Asked Questions'}
              </h3>
            </div>

            <div className="space-y-2.5">
              {FAQ_ITEMS.map((faq, idx) => {
                const isOpen = openFaqIdx === idx;
                return (
                  <div
                    key={idx}
                    className="rounded-xl border border-slate-800 bg-[#070b14] overflow-hidden"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaqIdx(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left text-xs font-semibold text-slate-100 hover:bg-slate-800/40"
                    >
                      <span>{isBn ? faq.qBn : faq.qEn}</span>
                      {isOpen ? (
                        <ChevronUp className="h-4 w-4 shrink-0 text-amber-400" />
                      ) : (
                        <ChevronDown className="h-4 w-4 shrink-0 text-slate-500" />
                      )}
                    </button>
                    {isOpen && (
                      <div className="border-t border-slate-800/80 px-4 py-3 text-xs leading-relaxed text-slate-300">
                        {isBn ? faq.aBn : faq.aEn}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      <PrintableSetupGuideModal
        open={guideHubOpen}
        onClose={() => setGuideHubOpen(false)}
      />
    </div>
  );
};

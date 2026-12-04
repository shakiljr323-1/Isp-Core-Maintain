import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  Building2,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  ExternalLink,
  FileText,
  Handshake,
  Headphones,
  MessageSquare,
  Plus,
  Power,
  Printer,
  Receipt,
  RefreshCw,
  Rocket,
  Sliders,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { masterOwnerApi } from '../api/client';
import {
  ChannelPartnerRecord,
  FeatureFlagKey,
  FeatureFlagsConfig,
  SaasLeadStage,
  SaasPlan,
  SaasProspectLead,
  SaasSubscriptionInvoice,
  TenantAddonModuleKey,
  TenantB2bTicket,
  TenantOnboardingPlan,
  TenantOrganization,
  TenantOverageAlertItem,
} from '../types';

interface MasterOwnerSalesSuiteProps {
  token: string;
  onNotify: (msg: string) => void;
  onFlagsChanged?: (flags: FeatureFlagsConfig) => void;
  onOpenShowcase?: () => void;
}

type SalesSubTab =
  | 'crm'
  | 'pitch'
  | 'tenant-modules'
  | 'invoices'
  | 'partners'
  | 'onboarding'
  | 'b2b-support';

const LEAD_STAGES: SaasLeadStage[] = [
  'New Lead',
  'Demo Sent',
  'Technical Audit',
  'Negotiation',
  'Closed Won',
  'Lost',
];

const ADDON_MODULES: Array<{
  key: TenantAddonModuleKey;
  label: string;
  tierHint: string;
  desc: string;
}> = [
  {
    key: 'ddosShield',
    label: 'DDoS RTBH Blackhole Shield',
    tierHint: 'Carrier Add-On',
    desc: 'BGP community blackhole triggers & flood incident console.',
  },
  {
    key: 'ipamCgnat',
    label: 'IPv4/IPv6 IPAM & CGNAT Lookup',
    tierHint: 'National Pro+',
    desc: 'Subnet allocation registry and lawful CGNAT mapping search.',
  },
  {
    key: 'iptvVoip',
    label: 'IPTV Multicast & VoIP SIP Monitor',
    tierHint: 'Carrier Add-On',
    desc: 'Live multicast encoder health, MOS score & SIP trunk tracking.',
  },
  {
    key: 'popEnergy',
    label: 'POP Solar Hybrid & DG Fuel Tracker',
    tierHint: 'National Pro+',
    desc: 'Battery SOC, solar load, diesel tank liters & monthly fuel OpEx.',
  },
  {
    key: 'ispAcademy',
    label: 'ISP Academy & Interactive Lab Hub',
    tierHint: 'Included Pro+',
    desc: '7-track MikroTik/CCNA/Linux/AWS sandbox & staff certification.',
  },
  {
    key: 'recruitmentPortal',
    label: 'Technical Recruitment & Interview Portal',
    tierHint: 'Included Pro+',
    desc: 'Timed anti-cheat multi-stage engineering exams & HR scorecards.',
  },
  {
    key: 'clientTurboBoost',
    label: 'Client 24h Turbo Speed Boost',
    tierHint: 'Revenue Booster',
    desc: 'Self-service 24-hour bandwidth boost & next-month package upgrades.',
  },
  {
    key: 'mushakFinanceErp',
    label: 'Mushak 6.3 VAT & ISP Finance ERP',
    tierHint: 'Compliance Pro+',
    desc: 'NBR-ready Mushak 6.3 invoices, IIG/NTTN cost ledger & GPS payroll.',
  },
];

const SUBTAB_META: Array<{
  id: SalesSubTab;
  label: string;
  flagKey: FeatureFlagKey;
  icon: React.ComponentType<{ className?: string }>;
}> = [
  { id: 'crm', label: 'Prospect CRM & Proposal', flagKey: 'saasSalesCrmEnabled', icon: Users },
  { id: 'pitch', label: 'WhatsApp / Email Pitch Kit', flagKey: 'salesPitchBroadcasterEnabled', icon: MessageSquare },
  { id: 'tenant-modules', label: 'Per-Tenant Modules', flagKey: 'perTenantModulesEnabled', icon: Sliders },
  { id: 'invoices', label: 'SaaS VAT Invoices & Grace', flagKey: 'saasInvoicingGraceEnabled', icon: Receipt },
  { id: 'partners', label: 'Channel Affiliates', flagKey: 'channelPartnersEnabled', icon: Handshake },
  { id: 'onboarding', label: 'Go-Live Onboarding', flagKey: 'clientOnboardingTrackerEnabled', icon: Rocket },
  { id: 'b2b-support', label: 'B2B Support & Overage', flagKey: 'masterB2bSupportOverageEnabled', icon: Headphones },
];

function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-BD')}`;
}

export const MasterOwnerSalesSuite: React.FC<MasterOwnerSalesSuiteProps> = ({
  token,
  onNotify,
  onFlagsChanged,
  onOpenShowcase,
}) => {
  const [loading, setLoading] = useState(true);
  const [activeSubTab, setActiveSubTab] = useState<SalesSubTab>('crm');
  const [vendorCompany, setVendorCompany] = useState('FiberCore Enterprise Technologies Ltd.');
  const [flags, setFlags] = useState<FeatureFlagsConfig | null>(null);
  const [tenants, setTenants] = useState<TenantOrganization[]>([]);
  const [prospects, setProspects] = useState<SaasProspectLead[]>([]);
  const [moduleMatrix, setModuleMatrix] = useState<Record<string, Record<TenantAddonModuleKey, boolean>>>({});
  const [invoices, setInvoices] = useState<SaasSubscriptionInvoice[]>([]);
  const [partners, setPartners] = useState<ChannelPartnerRecord[]>([]);
  const [onboardingPlans, setOnboardingPlans] = useState<TenantOnboardingPlan[]>([]);
  const [togglingFlag, setTogglingFlag] = useState<FeatureFlagKey | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // CRM state
  const [stageFilter, setStageFilter] = useState<'ALL' | SaasLeadStage>('ALL');
  const [showAddLead, setShowAddLead] = useState(false);
  const [leadCompany, setLeadCompany] = useState('');
  const [leadContact, setLeadContact] = useState('');
  const [leadPhone, setLeadPhone] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadCity, setLeadCity] = useState('Dhaka Division');
  const [leadOnus, setLeadOnus] = useState(4000);
  const [leadPops, setLeadPops] = useState(6);
  const [leadPartnerCode, setLeadPartnerCode] = useState('');
  const [leadNotes, setLeadNotes] = useState('');
  const [proposalLead, setProposalLead] = useState<SaasProspectLead | null>(null);

  // Pitch Kit state
  const [pitchLeadId, setPitchLeadId] = useState<string>('');
  const [pitchLang, setPitchLang] = useState<'bn' | 'en'>('bn');
  const [pitchChannel, setPitchChannel] = useState<'WhatsApp' | 'Email' | 'LinkedIn'>('WhatsApp');
  const [pitchDraft, setPitchDraft] = useState('');

  // Per-Tenant Modules state
  const [selectedTenantId, setSelectedTenantId] = useState<string>('');

  // Invoices state
  const [invTenantId, setInvTenantId] = useState<string>('');
  const [invPeriod, setInvPeriod] = useState('December 2026');
  const [invBaseBdt, setInvBaseBdt] = useState(55000);
  const [invDueDate, setInvDueDate] = useState('2026-12-15');
  const [printInvoice, setPrintInvoice] = useState<SaasSubscriptionInvoice | null>(null);

  // Partners state
  const [prtName, setPrtName] = useState('');
  const [prtCompany, setPrtCompany] = useState('');
  const [prtPhone, setPrtPhone] = useState('');
  const [prtPct, setPrtPct] = useState(12);
  const [dealAmountMap, setDealAmountMap] = useState<Record<string, string>>({});
  const [payoutAmountMap, setPayoutAmountMap] = useState<Record<string, string>>({});

  // Onboarding state
  const [obTenantName, setObTenantName] = useState('');
  const [obDomain, setObDomain] = useState('');
  const [obEngineer, setObEngineer] = useState('Engr. Tanvir Hasan (Lead Deployment)');
  const [obTargetDate, setObTargetDate] = useState('2026-12-28');

  // Module 7: B2B Support & ONU Overage state
  const [b2bTickets, setB2bTickets] = useState<TenantB2bTicket[]>([]);
  const [overageAlerts, setOverageAlerts] = useState<TenantOverageAlertItem[]>([]);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [statusDrafts, setStatusDrafts] = useState<Record<string, 'Open' | 'In Progress' | 'Resolved'>>({});

  const loadSalesSuite = useCallback(async () => {
    setLoading(true);
    try {
      const [data, b2bData] = await Promise.all([
        masterOwnerApi.getSalesSuite(token),
        masterOwnerApi.getB2bSupportOverage(token),
      ]);
      setVendorCompany(data.vendorCompany || 'FiberCore Enterprise Technologies Ltd.');
      setFlags(data.featureFlags);
      setTenants(data.tenants || []);
      setProspects(data.saasProspectLeads || []);
      setModuleMatrix(data.tenantModuleMatrix || {});
      setInvoices(data.saasSubscriptionInvoices || []);
      setPartners(data.channelPartners || []);
      setOnboardingPlans(data.tenantOnboardingPlans || []);
      setB2bTickets(b2bData.tenantB2bTickets || []);
      setOverageAlerts(b2bData.overageAlerts || []);

      if (!selectedTenantId && data.tenants?.length > 0) {
        setSelectedTenantId(data.tenants[0].id);
      }
      if (!invTenantId && data.tenants?.length > 0) {
        setInvTenantId(data.tenants[0].id);
        setInvBaseBdt(data.tenants[0].monthlyFeeBdt || 55000);
      }
      if (!pitchLeadId && data.saasProspectLeads?.length > 0) {
        setPitchLeadId(data.saasProspectLeads[0].id);
      }
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to load Master Owner Sales Suite.');
    } finally {
      setLoading(false);
    }
  }, [token, onNotify, selectedTenantId, invTenantId, pitchLeadId]);

  const handleIssueOverageInvoice = async (tenantId: string, suggestedFeeBdt: number) => {
    try {
      const res = await masterOwnerApi.issueTenantOverageInvoice(
        token,
        tenantId,
        suggestedFeeBdt > 0 ? suggestedFeeBdt : 6000
      );
      setInvoices((prev) => [res.invoice, ...prev]);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to issue overage invoice.');
    }
  };

  const handleUpdateB2bTicket = async (ticket: TenantB2bTicket) => {
    try {
      const res = await masterOwnerApi.updateB2bTicket(token, ticket.id, {
        status: statusDrafts[ticket.id] || ticket.status,
        vendorReply: replyDrafts[ticket.id] ?? ticket.vendorReply ?? '',
      });
      setB2bTickets((prev) => prev.map((t) => (t.id === ticket.id ? res.ticket : t)));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update B2B ticket.');
    }
  };

  useEffect(() => {
    void loadSalesSuite();
  }, [loadSalesSuite]);

  const showcaseUrl = useMemo(() => {
    if (typeof window === 'undefined') return 'https://portal.fibercore-isp.com/showcase';
    return `${window.location.origin}/showcase`;
  }, []);

  const selectedPitchLead = useMemo(
    () => prospects.find((p) => p.id === pitchLeadId) || prospects[0] || null,
    [prospects, pitchLeadId]
  );

  // Auto-generate personalized Bangla / English pitch copy whenever selection changes
  useEffect(() => {
    const company = selectedPitchLead?.ispCompanyName || 'আপনার ISP কোম্পানি';
    const contact = selectedPitchLead?.contactName || 'Sir';
    const onus = selectedPitchLead?.estimatedOnus || 3500;
    const pops = selectedPitchLead?.popCount || 5;
    const plan = selectedPitchLead?.recommendedPlan || 'National ISP Pro';
    const price = formatBdt(selectedPitchLead?.quotedMonthlyBdt || 55000);

    if (pitchLang === 'bn') {
      if (pitchChannel === 'Email') {
        setPitchDraft(
          `Subject: ${company}-এর জন্য হোয়াইট-লেবেল ন্যাশনাল ISP OSS/BSS ও অটো-বিলিং পোর্টাল (৭ দিনের ফ্রি ডেমো)\n\nআসসালামু আলাইকুম ${contact},\n\n${company}-এর ${pops}টি POP এবং প্রায় ${onus.toLocaleString('en-BD')}টি ONU ম্যানেজমেন্ট আরও দ্রুত ও ঝামেলামুক্ত করতে আমরা নিয়ে এসেছি ${vendorCompany}-এর সম্পূর্ণ হোয়াইট-লেবেল ন্যাশনাল ISP পোর্টাল।\n\nকেন আমাদের পোর্টাল আপনার টিমের জন্য সেরা:\n• ১টি ড্যাশবোর্ডে MikroTik PPPoE, VSOL/BDCOM/Huawei OLT Rx dBm এবং Multi-POP P&L\n• অটোমেটিক bKash/Nagad পেমেন্ট রিকনসিলিয়েশন ও জিরো-কস্ট WhatsApp Grace Notice\n• BTRC IPDR NAT Search, Mushak 6.3 VAT Invoice এবং DDoS RTBH Shield\n• প্রতিটি ফিচার ম্যানুয়ালি ON/OFF করার সুবিধা — আপনার নিজস্ব ডোমেইন ও লোগোতে!\n\nআপনার নেটওয়ার্কের জন্য রেকমেন্ডেড প্ল্যান: ${plan} (${price}/মাস)।\nআমাদের লাইভ ফিচার ও প্রাইসিং ক্যালকুলেটর দেখুন: ${showcaseUrl}\n\nআপনার কোম্পানির নামে ৭ দিনের ফ্রি ব্র্যান্ডেড ডেমো সেটআপ করে দিতে পারি আজই।\n\nশুভেচ্ছান্তে,\n${vendorCompany}`
        );
      } else {
        setPitchDraft(
          `আসসালামু আলাইকুম ${contact}! 👋\n\n${company}-এর ${pops}টি POP ও ${onus.toLocaleString('en-BD')} ONU-র জন্য আলাদা বিলিং স্ক্রিপ্ট আর OLT CLI ব্যবহার না করে ১টি সম্পূর্ণ হোয়াইট-লেবেল ন্যাশনাল ISP পোর্টালে শিফট করুন:\n\n✅ লাইভ MikroTik + OLT অপটিক্যাল dBm ও Auto-ONU Provisioning\n✅ অটো bKash/Nagad বিলিং + Client 24h Turbo Boost\n✅ BTRC IPDR NAT লগ + Mushak 6.3 VAT ইনভয়েস\n✅ DDoS RTBH Shield + প্রতিটা মডিউল ম্যানুয়াল ON/OFF কন্ট্রোল\n\nআপনাদের স্কেল অনুযায়ী সেরা প্ল্যান: *${plan}* (${price}/মাস)।\nলাইভ ফিচার ও প্রাইসিং দেখুন: ${showcaseUrl}\n\nআপনার কোম্পানির লোগো ও ডোমেইনে *৭ দিনের ফ্রি ডেমো* রেডি করে দিই?`
        );
      }
    } else {
      if (pitchChannel === 'Email') {
        setPitchDraft(
          `Subject: Unified White-Label OSS/BSS Portal for ${company} (${pops} POPs / ${onus.toLocaleString('en-BD')} ONUs)\n\nDear ${contact},\n\nWe help Bangladeshi National ISPs consolidate MikroTik PPPoE, multi-vendor OLT optical telemetry, bKash/Nagad billing automation, BTRC IPDR compliance, and Mushak 6.3 Finance ERP inside a single white-label portal under your own domain.\n\nHighlights for ${company}:\n- Multi-POP Router & OLT Control with 1-click failover and bulk config backup\n- DDoS RTBH Blackhole Shield, IPv4/IPv6 IPAM, CGNAT Lookup & Config Drift Auditor\n- Client Self-Care with Line Diagnostics, 24h Turbo Boost & Public /status page\n- 19 Enterprise Modules with Manual ON/OFF Toggle Control\n\nRecommended Tier: ${plan} (${price}/month + 5% VAT).\nExplore interactive pricing & capabilities: ${showcaseUrl}\n\nReply to activate your complimentary 7-day branded evaluation sandbox today.\n\nBest regards,\n${vendorCompany}`
        );
      } else {
        setPitchDraft(
          `Hi ${contact}, reaching out from ${vendorCompany}. For ${company}'s ${pops} POPs & ~${onus.toLocaleString('en-BD')} ONUs, we offer a white-label National ISP OSS/BSS portal uniting MikroTik + OLT optical dBm, bKash auto-billing, BTRC IPDR, Mushak 6.3 VAT, DDoS RTBH Shield & 19 manual ON/OFF modules.\n\nEstimated Tier: ${plan} (${price}/mo).\nLive showcase & pricing calculator: ${showcaseUrl}\n\nHappy to spin up a free 7-day sandbox branded with ${company}'s logo today — interested?`
        );
      }
    }
  }, [selectedPitchLead, pitchLang, pitchChannel, vendorCompany, showcaseUrl]);

  async function handleToggleFlag(key: FeatureFlagKey) {
    if (!flags) return;
    setTogglingFlag(key);
    try {
      const nextVal = !flags[key];
      const res = await masterOwnerApi.updateFeatureFlags(token, { [key]: nextVal });
      setFlags(res.featureFlags);
      onFlagsChanged?.(res.featureFlags);
      onNotify(`${key} manually switched ${nextVal ? 'ON' : 'OFF'}.`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Unable to toggle feature switch.');
    } finally {
      setTogglingFlag(null);
    }
  }

  function copyText(text: string, key: string, label: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedKey(key);
    onNotify(`${label} copied to clipboard.`);
    setTimeout(() => setCopiedKey(null), 2000);
  }

  // --- CRM Handlers ---
  async function handleCreateProspect(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await masterOwnerApi.createProspect(token, {
        ispCompanyName: leadCompany.trim(),
        contactName: leadContact.trim(),
        contactPhone: leadPhone.trim(),
        contactEmail: leadEmail.trim() || undefined,
        cityOrDivision: leadCity,
        estimatedOnus: Number(leadOnus) || 1000,
        popCount: Number(leadPops) || 1,
        referralPartnerCode: leadPartnerCode.trim() || undefined,
        notes: leadNotes.trim() || undefined,
      });
      setProspects((prev) => [res.lead, ...prev]);
      setLeadCompany('');
      setLeadContact('');
      setLeadPhone('');
      setLeadEmail('');
      setLeadPartnerCode('');
      setLeadNotes('');
      setShowAddLead(false);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create prospect.');
    }
  }

  async function handleChangeLeadStage(id: string, stage: SaasLeadStage) {
    try {
      const res = await masterOwnerApi.updateProspect(token, id, { stage });
      setProspects((prev) => prev.map((p) => (p.id === id ? res.lead : p)));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update lead stage.');
    }
  }

  async function handleDeleteLead(id: string) {
    try {
      const res = await masterOwnerApi.deleteProspect(token, id);
      setProspects((prev) => prev.filter((p) => p.id !== id));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to delete prospect.');
    }
  }

  async function handleCopyAndLogPitch() {
    copyText(pitchDraft, 'pitch-draft', `${pitchChannel} pitch copy`);
    if (selectedPitchLead) {
      try {
        const res = await masterOwnerApi.logProspectPitch(token, selectedPitchLead.id);
        setProspects((prev) => prev.map((p) => (p.id === selectedPitchLead.id ? res.lead : p)));
        onNotify(res.message);
      } catch (err) {
        onNotify(err instanceof Error ? err.message : 'Could not log pitch event.');
      }
    }
  }

  // --- Per-Tenant Module Handlers ---
  async function handleToggleTenantModule(tenantId: string, modKey: TenantAddonModuleKey) {
    const current = moduleMatrix[tenantId]?.[modKey] ?? false;
    try {
      const res = await masterOwnerApi.updateTenantModules(token, tenantId, { [modKey]: !current });
      setModuleMatrix((prev) => ({ ...prev, [tenantId]: res.modules }));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update tenant modules.');
    }
  }

  async function handleBatchTenantModules(tenantId: string, enableAll: boolean) {
    const patch: Partial<Record<TenantAddonModuleKey, boolean>> = {};
    ADDON_MODULES.forEach((m) => {
      patch[m.key] = enableAll;
    });
    try {
      const res = await masterOwnerApi.updateTenantModules(token, tenantId, patch);
      setModuleMatrix((prev) => ({ ...prev, [tenantId]: res.modules }));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to batch update modules.');
    }
  }

  // --- Invoice Handlers ---
  async function handleCreateInvoice(e: React.FormEvent) {
    e.preventDefault();
    const tenant = tenants.find((t) => t.id === invTenantId);
    if (!tenant) {
      onNotify('Select a tenant first.');
      return;
    }
    try {
      const res = await masterOwnerApi.createSaasInvoice(token, {
        tenantId: tenant.id,
        tenantName: tenant.companyName,
        plan: tenant.plan,
        billingPeriod: invPeriod.trim() || 'Monthly Cycle',
        baseAmountBdt: Number(invBaseBdt) || tenant.monthlyFeeBdt,
        dueDate: invDueDate,
      });
      setInvoices((prev) => [res.invoice, ...prev]);
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to generate SaaS invoice.');
    }
  }

  async function handleInvoiceStatus(id: string, status: 'Paid' | 'Unpaid' | 'Grace Period') {
    try {
      const res = await masterOwnerApi.updateSaasInvoiceStatus(token, id, status);
      setInvoices((prev) => prev.map((inv) => (inv.id === id ? res.invoice : inv)));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update invoice status.');
    }
  }

  // --- Partner Handlers ---
  async function handleCreatePartner(e: React.FormEvent) {
    e.preventDefault();
    try {
      const res = await masterOwnerApi.createChannelPartner(token, {
        partnerName: prtName.trim(),
        companyOrRole: prtCompany.trim(),
        phone: prtPhone.trim(),
        commissionPct: Number(prtPct) || 10,
      });
      setPartners((prev) => [res.partner, ...prev]);
      setPrtName('');
      setPrtCompany('');
      setPrtPhone('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to register channel partner.');
    }
  }

  async function handleLogDeal(partnerId: string) {
    const amt = Number(dealAmountMap[partnerId] || 55000);
    if (!Number.isFinite(amt) || amt <= 0) {
      onNotify('Enter a valid closed deal value in BDT.');
      return;
    }
    try {
      const res = await masterOwnerApi.logPartnerDeal(token, partnerId, amt);
      setPartners((prev) => prev.map((p) => (p.id === partnerId ? res.partner : p)));
      setDealAmountMap((prev) => ({ ...prev, [partnerId]: '' }));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to log partner deal.');
    }
  }

  async function handleLogPayout(partnerId: string) {
    const amt = Number(payoutAmountMap[partnerId] || 0);
    if (!Number.isFinite(amt) || amt <= 0) {
      onNotify('Enter a valid payout amount in BDT.');
      return;
    }
    try {
      const res = await masterOwnerApi.logPartnerPayout(token, partnerId, amt);
      setPartners((prev) => prev.map((p) => (p.id === partnerId ? res.partner : p)));
      setPayoutAmountMap((prev) => ({ ...prev, [partnerId]: '' }));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to record partner payout.');
    }
  }

  // --- Onboarding Handlers ---
  async function handleCreateOnboarding(e: React.FormEvent) {
    e.preventDefault();
    if (!obTenantName.trim()) {
      onNotify('Enter an ISP client name.');
      return;
    }
    try {
      const res = await masterOwnerApi.createOnboardingPlan(token, {
        tenantName: obTenantName.trim(),
        customDomain: obDomain.trim() || 'portal.clientisp.net.bd',
        assignedEngineer: obEngineer.trim() || 'Core Deployment Team',
        goLiveTargetDate: obTargetDate,
      });
      setOnboardingPlans((prev) => [res.plan, ...prev]);
      setObTenantName('');
      setObDomain('');
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to create onboarding tracker.');
    }
  }

  async function handleToggleOnboardingStep(planId: string, stepKey: string) {
    try {
      const res = await masterOwnerApi.toggleOnboardingStep(token, planId, stepKey);
      setOnboardingPlans((prev) => prev.map((pl) => (pl.id === planId ? res.plan : pl)));
      onNotify(res.message);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : 'Failed to update onboarding checklist.');
    }
  }

  // --- KPIs ---
  const kpis = useMemo(() => {
    const activeLeads = prospects.filter((p) => p.stage !== 'Lost');
    const pipelineMrr = activeLeads.reduce((s, p) => s + (p.quotedMonthlyBdt || 0), 0);
    const showcaseLeads = prospects.filter((p) => p.source === 'Public Showcase').length;
    const unpaidInvoices = invoices.filter((i) => i.status !== 'Paid');
    const unpaidTotal = unpaidInvoices.reduce((s, i) => s + i.totalBdt, 0);
    const pendingPayout = partners.reduce(
      (s, p) => s + Math.max(0, p.totalEarnedBdt - p.totalPaidBdt),
      0
    );
    const avgOnboardingPct =
      onboardingPlans.length > 0
        ? Math.round(
            onboardingPlans.reduce((sum, pl) => {
              const done = pl.steps.filter((st) => st.completed).length;
              return sum + (done / Math.max(1, pl.steps.length)) * 100;
            }, 0) / onboardingPlans.length
          )
        : 0;
    return {
      pipelineMrr,
      activeLeadsCount: activeLeads.length,
      showcaseLeads,
      unpaidCount: unpaidInvoices.length,
      unpaidTotal,
      pendingPayout,
      avgOnboardingPct,
    };
  }, [prospects, invoices, partners, onboardingPlans]);

  const filteredProspects = useMemo(() => {
    if (stageFilter === 'ALL') return prospects;
    return prospects.filter((p) => p.stage === stageFilter);
  }, [prospects, stageFilter]);

  const activeSubMeta = SUBTAB_META.find((t) => t.id === activeSubTab)!;
  const activeModuleEnabled = flags ? flags[activeSubMeta.flagKey] : true;

  const selectedTenant = tenants.find((t) => t.id === selectedTenantId) || tenants[0] || null;
  const selectedTenantModules = selectedTenant ? moduleMatrix[selectedTenant.id] : undefined;

  if (loading && !flags) {
    return (
      <div className="rounded-2xl border border-slate-800 bg-[#0b1324] p-10 text-center text-xs text-slate-400">
        Loading Master Owner SaaS Sales, Billing &amp; Onboarding Hub...
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Top Public Showcase Distribution Bar */}
      <div className="no-print flex flex-col gap-3 rounded-2xl border border-cyan-500/30 bg-[#0b1529] p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-cyan-400" />
            <h2 className="text-sm font-bold text-white">
              National ISP SaaS Sales, Distribution &amp; Go-Live Hub
            </h2>
          </div>
          <p className="text-xs text-slate-400">
            Share <span className="font-mono text-cyan-300">{showcaseUrl}</span> with ISP owners to capture demo leads directly into your CRM below. Every module has an independent manual ON/OFF switch.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={togglingFlag === 'publicShowcaseEnabled'}
            onClick={() => handleToggleFlag('publicShowcaseEnabled')}
            className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-semibold transition ${
              flags?.publicShowcaseEnabled
                ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
                : 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
            }`}
          >
            <Power className="h-3.5 w-3.5" />
            Public /showcase: {flags?.publicShowcaseEnabled ? 'ON' : 'OFF'}
          </button>

          <button
            type="button"
            onClick={() => copyText(showcaseUrl, 'showcase-url', 'Public Showcase URL')}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-medium text-slate-200 hover:border-cyan-500/50"
          >
            {copiedKey === 'showcase-url' ? <Check className="h-3.5 w-3.5 text-emerald-400" /> : <Copy className="h-3.5 w-3.5" />}
            Copy Link
          </button>

          {onOpenShowcase && (
            <button
              type="button"
              onClick={onOpenShowcase}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-cyan-400"
            >
              Open /showcase
              <ExternalLink className="h-3.5 w-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={() => void loadSalesSuite()}
            className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-slate-300 hover:text-white"
            title="Refresh sales suite data"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          </button>
        </div>
      </div>

      {/* 5 Executive KPI Cards */}
      <div className="no-print grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-4">
          <div className="text-[10px] font-mono uppercase text-slate-400">Pipeline Monthly Value</div>
          <div className="mt-1 text-xl font-black tabular-nums text-cyan-300">
            {formatBdt(kpis.pipelineMrr)}
          </div>
          <div className="text-[11px] text-slate-400">{kpis.activeLeadsCount} active ISP deals</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-4">
          <div className="text-[10px] font-mono uppercase text-slate-400">Inbound Showcase Leads</div>
          <div className="mt-1 text-xl font-black tabular-nums text-emerald-300">
            {kpis.showcaseLeads}
          </div>
          <div className="text-[11px] text-slate-400">From public /showcase form</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-4">
          <div className="text-[10px] font-mono uppercase text-slate-400">Unpaid / Grace Invoices</div>
          <div className="mt-1 text-xl font-black tabular-nums text-amber-300">
            {formatBdt(kpis.unpaidTotal)}
          </div>
          <div className="text-[11px] text-slate-400">{kpis.unpaidCount} pending invoices</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-4">
          <div className="text-[10px] font-mono uppercase text-slate-400">Pending Partner Payout</div>
          <div className="mt-1 text-xl font-black tabular-nums text-violet-300">
            {formatBdt(kpis.pendingPayout)}
          </div>
          <div className="text-[11px] text-slate-400">{partners.length} active channel partners</div>
        </div>

        <div className="rounded-xl border border-slate-800 bg-[#0b1324] p-4">
          <div className="text-[10px] font-mono uppercase text-slate-400">Go-Live Onboarding</div>
          <div className="mt-1 text-xl font-black tabular-nums text-white">
            {kpis.avgOnboardingPct}%
          </div>
          <div className="text-[11px] text-slate-400">{onboardingPlans.length} ISP rollouts tracked</div>
        </div>
      </div>

      {/* Sub-Tabs Navigation + Inline Manual Toggle for Active Sub-Tab */}
      <div className="no-print flex flex-col gap-3 border-b border-slate-800 pb-3 xl:flex-row xl:items-center xl:justify-between">
        <div className="flex flex-wrap gap-1.5">
          {SUBTAB_META.map((tab) => {
            const Icon = tab.icon;
            const isOn = flags ? flags[tab.flagKey] : true;
            const active = activeSubTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveSubTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-semibold transition ${
                  active
                    ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                    : 'border-slate-800 bg-[#0b1324] text-slate-400 hover:border-slate-700 hover:text-slate-200'
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{tab.label}</span>
                {!isOn && (
                  <span className="rounded bg-rose-500/20 px-1.5 py-0.5 text-[9px] font-mono uppercase text-rose-300">
                    OFF
                  </span>
                )}
              </button>
            );
          })}
        </div>

        <button
          type="button"
          disabled={togglingFlag === activeSubMeta.flagKey}
          onClick={() => handleToggleFlag(activeSubMeta.flagKey)}
          className={`inline-flex items-center gap-2 self-start rounded-lg border px-3 py-1.5 text-xs font-semibold transition xl:self-auto ${
            activeModuleEnabled
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500/20'
              : 'border-rose-500/40 bg-rose-500/10 text-rose-300 hover:bg-rose-500/20'
          }`}
        >
          <Power className="h-3.5 w-3.5" />
          Module Switch: {activeModuleEnabled ? 'ENABLED (ON)' : 'DISABLED (OFF)'}
        </button>
      </div>

      {/* Disabled Module Guard Notice */}
      {!activeModuleEnabled ? (
        <div className="no-print rounded-2xl border border-amber-500/30 bg-amber-500/5 p-8 text-center space-y-3">
          <AlertTriangle className="mx-auto h-7 w-7 text-amber-400" />
          <h3 className="text-sm font-bold text-white">
            {activeSubMeta.label} is Manually Switched OFF
          </h3>
          <p className="mx-auto max-w-lg text-xs text-slate-400">
            API mutations for this module are currently blocked (HTTP 403) while switched off. Click below whenever you want to re-enable it.
          </p>
          <button
            type="button"
            onClick={() => handleToggleFlag(activeSubMeta.flagKey)}
            className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
          >
            <Power className="h-3.5 w-3.5" />
            Turn Module Back ON
          </button>
        </div>
      ) : (
        <>
          {/* ================================================================ */}
          {/* SUB-TAB 1: PROSPECT CRM PIPELINE & COMMERCIAL PROPOSAL PDF       */}
          {/* ================================================================ */}
          {activeSubTab === 'crm' && (
            <div className="no-print space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setStageFilter('ALL')}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      stageFilter === 'ALL'
                        ? 'bg-cyan-500 text-slate-950'
                        : 'border border-slate-800 bg-slate-900 text-slate-300 hover:text-white'
                    }`}
                  >
                    All ({prospects.length})
                  </button>
                  {LEAD_STAGES.map((st) => {
                    const count = prospects.filter((p) => p.stage === st).length;
                    return (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setStageFilter(st)}
                        className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                          stageFilter === st
                            ? 'bg-cyan-500 text-slate-950'
                            : 'border border-slate-800 bg-slate-900 text-slate-300 hover:text-white'
                        }`}
                      >
                        {st} ({count})
                      </button>
                    );
                  })}
                </div>

                <button
                  type="button"
                  onClick={() => setShowAddLead((v) => !v)}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-500 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                >
                  <Plus className="h-3.5 w-3.5" />
                  {showAddLead ? 'Close Form' : 'Add ISP Prospect'}
                </button>
              </div>

              {showAddLead && (
                <form
                  onSubmit={handleCreateProspect}
                  className="grid gap-3 rounded-2xl border border-cyan-500/30 bg-[#0b1324] p-4 sm:grid-cols-2 lg:grid-cols-4"
                >
                  <input
                    required
                    value={leadCompany}
                    onChange={(e) => setLeadCompany(e.target.value)}
                    placeholder="ISP Company Name *"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    required
                    value={leadContact}
                    onChange={(e) => setLeadContact(e.target.value)}
                    placeholder="MD / CTO Contact Name *"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    required
                    value={leadPhone}
                    onChange={(e) => setLeadPhone(e.target.value)}
                    placeholder="Phone / WhatsApp *"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    value={leadEmail}
                    onChange={(e) => setLeadEmail(e.target.value)}
                    placeholder="Email (Optional)"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    value={leadCity}
                    onChange={(e) => setLeadCity(e.target.value)}
                    placeholder="Division / City"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                  <input
                    type="number"
                    min={100}
                    value={leadOnus}
                    onChange={(e) => setLeadOnus(Number(e.target.value))}
                    placeholder="Est. ONUs"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-white"
                  />
                  <input
                    type="number"
                    min={1}
                    value={leadPops}
                    onChange={(e) => setLeadPops(Number(e.target.value))}
                    placeholder="POP Count"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-white"
                  />
                  <input
                    value={leadPartnerCode}
                    onChange={(e) => setLeadPartnerCode(e.target.value)}
                    placeholder="Partner Code (e.g. PRT-DHAKA01)"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono uppercase text-white"
                  />
                  <input
                    value={leadNotes}
                    onChange={(e) => setLeadNotes(e.target.value)}
                    placeholder="Notes (OLT brand, router model, urgency)"
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white sm:col-span-2 lg:col-span-3"
                  />
                  <button
                    type="submit"
                    className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    Save Prospect Lead
                  </button>
                </form>
              )}

              <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0b1324]">
                <table className="w-full min-w-[920px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-950/70 text-[10px] font-mono uppercase text-slate-400">
                      <th className="px-4 py-3">ISP Company &amp; Coverage</th>
                      <th className="px-4 py-3">Decision Maker</th>
                      <th className="px-4 py-3">Network Scale</th>
                      <th className="px-4 py-3">Recommended Plan</th>
                      <th className="px-4 py-3">Source &amp; Pitches</th>
                      <th className="px-4 py-3">Pipeline Stage</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredProspects.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="px-4 py-8 text-center text-slate-400">
                          No prospects in this stage yet.
                        </td>
                      </tr>
                    ) : (
                      filteredProspects.map((lead) => (
                        <tr key={lead.id} className="hover:bg-slate-900/40">
                          <td className="px-4 py-3">
                            <div className="font-bold text-white">{lead.ispCompanyName}</div>
                            <div className="text-[11px] text-slate-400">{lead.cityOrDivision}</div>
                            {lead.notes && (
                              <div className="mt-0.5 text-[10px] text-slate-500 line-clamp-1">{lead.notes}</div>
                            )}
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-medium text-slate-200">{lead.contactName}</div>
                            <div className="font-mono text-[11px] text-cyan-300">{lead.contactPhone}</div>
                            {lead.contactEmail && (
                              <div className="text-[10px] text-slate-500">{lead.contactEmail}</div>
                            )}
                          </td>
                          <td className="px-4 py-3 font-mono tabular-nums">
                            <div className="text-white">{lead.estimatedOnus.toLocaleString('en-BD')} ONUs</div>
                            <div className="text-[11px] text-slate-400">{lead.popCount} POPs</div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="font-semibold text-emerald-300">{lead.recommendedPlan}</div>
                            <div className="font-mono text-[11px] text-slate-300">
                              {formatBdt(lead.quotedMonthlyBdt)}/mo
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <div className="text-[11px] text-slate-300">{lead.source}</div>
                            <div className="text-[10px] font-mono text-slate-400">
                              Pitches sent: <span className="text-cyan-300">{lead.pitchSentCount}</span>
                              {lead.referralPartnerCode ? ` · Ref: ${lead.referralPartnerCode}` : ''}
                            </div>
                          </td>
                          <td className="px-4 py-3">
                            <select
                              value={lead.stage}
                              onChange={(e) => handleChangeLeadStage(lead.id, e.target.value as SaasLeadStage)}
                              className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-[11px] font-semibold text-white"
                            >
                              {LEAD_STAGES.map((st) => (
                                <option key={st} value={st}>
                                  {st}
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              <button
                                type="button"
                                onClick={() => setProposalLead(lead)}
                                className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1.5 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
                              >
                                <FileText className="h-3 w-3" />
                                Proposal PDF
                              </button>
                              <button
                                type="button"
                                onClick={() => {
                                  setPitchLeadId(lead.id);
                                  setActiveSubTab('pitch');
                                }}
                                className="rounded-lg border border-slate-700 bg-slate-900 px-2 py-1.5 text-[11px] text-slate-300 hover:text-white"
                                title="Open in Pitch Kit"
                              >
                                <MessageSquare className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                onClick={() => handleDeleteLead(lead.id)}
                                className="rounded-lg border border-slate-800 p-1.5 text-slate-500 hover:border-rose-500/40 hover:text-rose-400"
                                title="Delete prospect"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* SUB-TAB 2: 1-CLICK WHATSAPP / EMAIL / LINKEDIN PITCH KIT         */}
          {/* ================================================================ */}
          {activeSubTab === 'pitch' && (
            <div className="no-print grid gap-5 lg:grid-cols-12">
              <div className="lg:col-span-4 space-y-4 rounded-2xl border border-slate-800 bg-[#0b1324] p-5">
                <h3 className="text-sm font-bold text-white">Pitch Configuration</h3>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Select Target ISP Prospect
                  </label>
                  <select
                    value={selectedPitchLead?.id || ''}
                    onChange={(e) => setPitchLeadId(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    {prospects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.ispCompanyName} ({p.estimatedOnus} ONUs · {p.stage})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Pitch Language
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setPitchLang('bn')}
                      className={`rounded-lg border py-2 text-xs font-semibold ${
                        pitchLang === 'bn'
                          ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-700 bg-slate-950 text-slate-400'
                      }`}
                    >
                      Bangla (বাংলা)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPitchLang('en')}
                      className={`rounded-lg border py-2 text-xs font-semibold ${
                        pitchLang === 'en'
                          ? 'border-cyan-400 bg-cyan-500/15 text-cyan-200'
                          : 'border-slate-700 bg-slate-950 text-slate-400'
                      }`}
                    >
                      English (Exec)
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-400 mb-1">
                    Outreach Channel
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {(['WhatsApp', 'Email', 'LinkedIn'] as const).map((ch) => (
                      <button
                        key={ch}
                        type="button"
                        onClick={() => setPitchChannel(ch)}
                        className={`rounded-lg border py-2 text-xs font-semibold ${
                          pitchChannel === ch
                            ? 'border-emerald-400 bg-emerald-500/15 text-emerald-200'
                            : 'border-slate-700 bg-slate-950 text-slate-400'
                        }`}
                      >
                        {ch}
                      </button>
                    ))}
                  </div>
                </div>

                {selectedPitchLead && (
                  <div className="rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-xs space-y-1">
                    <div className="font-semibold text-white">{selectedPitchLead.ispCompanyName}</div>
                    <div className="text-slate-400">
                      Contact: {selectedPitchLead.contactName} ({selectedPitchLead.contactPhone})
                    </div>
                    <div className="font-mono text-[11px] text-cyan-300">
                      Pitches Logged: {selectedPitchLead.pitchSentCount} · Stage: {selectedPitchLead.stage}
                    </div>
                  </div>
                )}
              </div>

              <div className="lg:col-span-8 space-y-3 rounded-2xl border border-slate-800 bg-[#0b1324] p-5">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-sm font-bold text-white">
                      Ready-to-Send {pitchChannel} Sales Message
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Auto-includes your live /showcase link, ONU/POP estimate, and tailored value props. Edit freely before copying.
                    </p>
                  </div>
                </div>

                <textarea
                  rows={12}
                  value={pitchDraft}
                  onChange={(e) => setPitchDraft(e.target.value)}
                  className="w-full rounded-xl border border-slate-700 bg-slate-950 p-4 text-xs leading-relaxed text-slate-100 focus:border-cyan-400 focus:outline-none"
                />

                <div className="flex flex-wrap items-center justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => copyText(pitchDraft, 'pitch-only', 'Pitch message')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-4 py-2 text-xs font-semibold text-slate-200 hover:border-cyan-500/50"
                  >
                    <Copy className="h-3.5 w-3.5" />
                    Copy Only
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleCopyAndLogPitch()}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    Copy &amp; Log Pitch Sent (+1)
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* SUB-TAB 3: PER-TENANT PLAN-WISE MODULE SWITCHBOARD               */}
          {/* ================================================================ */}
          {activeSubTab === 'tenant-modules' && (
            <div className="no-print space-y-4">
              <div className="flex flex-col gap-3 rounded-2xl border border-slate-800 bg-[#0b1324] p-4 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-3">
                  <label className="text-xs font-semibold text-slate-300">Client ISP Tenant:</label>
                  <select
                    value={selectedTenant?.id || ''}
                    onChange={(e) => setSelectedTenantId(e.target.value)}
                    className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-semibold text-white"
                  >
                    {tenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.companyName} — {t.plan} ({t.licenseStatus})
                      </option>
                    ))}
                  </select>
                </div>

                {selectedTenant && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void handleBatchTenantModules(selectedTenant.id, true)}
                      className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-300 hover:bg-emerald-500/20"
                    >
                      Enable All 8 Add-Ons
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleBatchTenantModules(selectedTenant.id, false)}
                      className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
                    >
                      Core Only (All OFF)
                    </button>
                  </div>
                )}
              </div>

              {selectedTenant && (
                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  {ADDON_MODULES.map((mod) => {
                    const isEnabled = selectedTenantModules?.[mod.key] ?? false;
                    return (
                      <div
                        key={mod.key}
                        className={`flex flex-col justify-between rounded-xl border p-4 transition ${
                          isEnabled
                            ? 'border-emerald-500/40 bg-[#0c192a]'
                            : 'border-slate-800 bg-[#0b1324] opacity-80'
                        }`}
                      >
                        <div>
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-[10px] font-mono uppercase text-cyan-400">
                              {mod.tierHint}
                            </span>
                            <span
                              className={`text-[10px] font-mono font-bold ${
                                isEnabled ? 'text-emerald-400' : 'text-slate-500'
                              }`}
                            >
                              {isEnabled ? 'ACTIVE' : 'LOCKED'}
                            </span>
                          </div>
                          <h4 className="mt-1.5 text-xs font-bold text-white">{mod.label}</h4>
                          <p className="mt-1 text-[11px] text-slate-400 leading-relaxed">{mod.desc}</p>
                        </div>

                        <button
                          type="button"
                          onClick={() => void handleToggleTenantModule(selectedTenant.id, mod.key)}
                          className={`mt-4 inline-flex w-full items-center justify-center gap-1.5 rounded-lg border py-1.5 text-xs font-bold transition ${
                            isEnabled
                              ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25'
                              : 'border-slate-700 bg-slate-900 text-slate-300 hover:border-cyan-500/50'
                          }`}
                        >
                          <Power className="h-3.5 w-3.5" />
                          {isEnabled ? 'Turn OFF for Tenant' : 'Unlock Add-On (ON)'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* ================================================================ */}
          {/* SUB-TAB 4: SAAS SUBSCRIPTION VAT INVOICES & GRACE NOTICES        */}
          {/* ================================================================ */}
          {activeSubTab === 'invoices' && (
            <div className="no-print space-y-4">
              <form
                onSubmit={handleCreateInvoice}
                className="grid gap-3 rounded-2xl border border-slate-800 bg-[#0b1324] p-4 sm:grid-cols-2 lg:grid-cols-5 items-end"
              >
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                    Client ISP Tenant
                  </label>
                  <select
                    value={invTenantId}
                    onChange={(e) => {
                      setInvTenantId(e.target.value);
                      const t = tenants.find((x) => x.id === e.target.value);
                      if (t) setInvBaseBdt(t.monthlyFeeBdt);
                    }}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  >
                    {tenants.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.companyName} ({t.plan})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                    Billing Period
                  </label>
                  <input
                    required
                    value={invPeriod}
                    onChange={(e) => setInvPeriod(e.target.value)}
                    placeholder="e.g. December 2026"
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                    Base Amount (BDT) (+5% VAT)
                  </label>
                  <input
                    type="number"
                    min={1000}
                    required
                    value={invBaseBdt}
                    onChange={(e) => setInvBaseBdt(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                    Due Date
                  </label>
                  <input
                    type="date"
                    value={invDueDate}
                    onChange={(e) => setInvDueDate(e.target.value)}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                >
                  + Generate VAT Invoice
                </button>
              </form>

              <div className="overflow-x-auto rounded-2xl border border-slate-800 bg-[#0b1324]">
                <table className="w-full min-w-[860px] text-left text-xs">
                  <thead>
                    <tr className="border-b border-slate-800 bg-slate-950/70 text-[10px] font-mono uppercase text-slate-400">
                      <th className="px-4 py-3">Invoice No</th>
                      <th className="px-4 py-3">Client ISP &amp; Plan</th>
                      <th className="px-4 py-3">Period &amp; Due</th>
                      <th className="px-4 py-3">Base / 5% VAT / Total</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Billing &amp; Grace Controls</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {invoices.map((inv) => (
                      <tr key={inv.id} className="hover:bg-slate-900/40">
                        <td className="px-4 py-3 font-mono font-bold text-cyan-300">{inv.invoiceNo}</td>
                        <td className="px-4 py-3">
                          <div className="font-semibold text-white">{inv.tenantName}</div>
                          <div className="text-[11px] text-slate-400">{inv.plan}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-slate-200">{inv.billingPeriod}</div>
                          <div className="font-mono text-[11px] text-slate-400">Due: {inv.dueDate}</div>
                        </td>
                        <td className="px-4 py-3 font-mono tabular-nums">
                          <div className="font-bold text-white">{formatBdt(inv.totalBdt)}</div>
                          <div className="text-[10px] text-slate-400">
                            Base {formatBdt(inv.baseAmountBdt)} + VAT {formatBdt(inv.vatBdt)}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`inline-block rounded px-2 py-0.5 text-[10px] font-mono font-bold uppercase ${
                              inv.status === 'Paid'
                                ? 'bg-emerald-500/15 text-emerald-300 border border-emerald-500/30'
                                : inv.status === 'Grace Period'
                                  ? 'bg-amber-500/15 text-amber-300 border border-amber-500/30'
                                  : 'bg-rose-500/15 text-rose-300 border border-rose-500/30'
                            }`}
                          >
                            {inv.status}
                          </span>
                          {inv.graceBannerActive && (
                            <div className="mt-1 text-[10px] text-amber-400">Renewal banner active</div>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-1.5">
                            {inv.status !== 'Paid' && (
                              <button
                                type="button"
                                onClick={() => void handleInvoiceStatus(inv.id, 'Paid')}
                                className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20"
                              >
                                Mark Paid
                              </button>
                            )}
                            {inv.status !== 'Grace Period' && (
                              <button
                                type="button"
                                onClick={() => void handleInvoiceStatus(inv.id, 'Grace Period')}
                                className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-300 hover:bg-amber-500/20"
                              >
                                Grace Notice
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => setPrintInvoice(inv)}
                              className="inline-flex items-center gap-1 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20"
                            >
                              <Printer className="h-3 w-3" />
                              Tax Invoice
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* SUB-TAB 5: CHANNEL SALES / AFFILIATE PARTNER COMMISSION TRACKER  */}
          {/* ================================================================ */}
          {activeSubTab === 'partners' && (
            <div className="no-print space-y-4">
              <form
                onSubmit={handleCreatePartner}
                className="grid gap-3 rounded-2xl border border-slate-800 bg-[#0b1324] p-4 sm:grid-cols-2 lg:grid-cols-5 items-end"
              >
                <input
                  required
                  value={prtName}
                  onChange={(e) => setPrtName(e.target.value)}
                  placeholder="Partner / Consultant Name *"
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <input
                  required
                  value={prtCompany}
                  onChange={(e) => setPrtCompany(e.target.value)}
                  placeholder="Agency / Role (e.g. MikroTik Trainer) *"
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <input
                  required
                  value={prtPhone}
                  onChange={(e) => setPrtPhone(e.target.value)}
                  placeholder="Phone / bKash Number *"
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">
                    Commission %
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={40}
                    value={prtPct}
                    onChange={(e) => setPrtPct(Number(e.target.value))}
                    className="w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-white"
                  />
                </div>
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                >
                  + Register Partner
                </button>
              </form>

              <div className="grid gap-4 lg:grid-cols-2">
                {partners.map((prt) => {
                  const balanceDue = Math.max(0, prt.totalEarnedBdt - prt.totalPaidBdt);
                  return (
                    <div
                      key={prt.id}
                      className="rounded-2xl border border-slate-800 bg-[#0b1324] p-5 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="text-sm font-bold text-white">{prt.partnerName}</div>
                          <div className="text-xs text-slate-400">
                            {prt.companyOrRole} · <span className="font-mono text-slate-300">{prt.phone}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => copyText(prt.referralCode, prt.id, 'Partner referral code')}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 font-mono text-xs font-bold text-cyan-300"
                        >
                          {prt.referralCode}
                          {copiedKey === prt.id ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
                        </button>
                      </div>

                      <div className="grid grid-cols-4 gap-2 rounded-xl border border-slate-800 bg-slate-950/70 p-3 text-center">
                        <div>
                          <div className="text-[10px] text-slate-500">Rate</div>
                          <div className="font-mono text-xs font-bold text-cyan-300">{prt.commissionPct}%</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">Deals</div>
                          <div className="font-mono text-xs font-bold text-white">{prt.closedDealsCount}</div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">Earned</div>
                          <div className="font-mono text-xs font-bold text-emerald-300">
                            {formatBdt(prt.totalEarnedBdt)}
                          </div>
                        </div>
                        <div>
                          <div className="text-[10px] text-slate-500">Unpaid</div>
                          <div className="font-mono text-xs font-bold text-amber-300">
                            {formatBdt(balanceDue)}
                          </div>
                        </div>
                      </div>

                      <div className="grid gap-2 sm:grid-cols-2">
                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            placeholder="Deal BDT (e.g. 55000)"
                            value={dealAmountMap[prt.id] || ''}
                            onChange={(e) =>
                              setDealAmountMap((prev) => ({ ...prev, [prt.id]: e.target.value }))
                            }
                            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-white"
                          />
                          <button
                            type="button"
                            onClick={() => void handleLogDeal(prt.id)}
                            className="shrink-0 rounded-lg bg-emerald-500 px-3 py-1.5 text-[11px] font-bold text-slate-950 hover:bg-emerald-400"
                          >
                            + Deal
                          </button>
                        </div>

                        <div className="flex gap-1.5">
                          <input
                            type="number"
                            placeholder="Payout BDT"
                            value={payoutAmountMap[prt.id] || ''}
                            onChange={(e) =>
                              setPayoutAmountMap((prev) => ({ ...prev, [prt.id]: e.target.value }))
                            }
                            className="w-full rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1.5 text-xs font-mono text-white"
                          />
                          <button
                            type="button"
                            onClick={() => void handleLogPayout(prt.id)}
                            className="shrink-0 rounded-lg border border-violet-500/40 bg-violet-500/15 px-3 py-1.5 text-[11px] font-bold text-violet-200 hover:bg-violet-500/25"
                          >
                            Pay Out
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ================================================================ */}
          {/* SUB-TAB 6: NEW ISP CLIENT GO-LIVE ONBOARDING TRACKER             */}
          {/* ================================================================ */}
          {activeSubTab === 'onboarding' && (
            <div className="no-print space-y-4">
              <form
                onSubmit={handleCreateOnboarding}
                className="grid gap-3 rounded-2xl border border-slate-800 bg-[#0b1324] p-4 sm:grid-cols-2 lg:grid-cols-5 items-end"
              >
                <input
                  required
                  value={obTenantName}
                  onChange={(e) => setObTenantName(e.target.value)}
                  placeholder="New Client ISP Name *"
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <input
                  value={obDomain}
                  onChange={(e) => setObDomain(e.target.value)}
                  placeholder="Custom Domain (portal.isp.net.bd)"
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-white"
                />
                <input
                  value={obEngineer}
                  onChange={(e) => setObEngineer(e.target.value)}
                  placeholder="Assigned Deployment Engineer"
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs text-white"
                />
                <input
                  type="date"
                  value={obTargetDate}
                  onChange={(e) => setObTargetDate(e.target.value)}
                  className="rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-xs font-mono text-white"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-cyan-500 px-4 py-2 text-xs font-bold text-slate-950 hover:bg-cyan-400"
                >
                  + Start Go-Live Plan
                </button>
              </form>

              <div className="grid gap-4 lg:grid-cols-2">
                {onboardingPlans.map((plan) => {
                  const completedCount = plan.steps.filter((s) => s.completed).length;
                  const pct = Math.round((completedCount / Math.max(1, plan.steps.length)) * 100);
                  return (
                    <div
                      key={plan.id}
                      className="rounded-2xl border border-slate-800 bg-[#0b1324] p-5 space-y-4"
                    >
                      <div className="flex items-start justify-between gap-3">
                        <div>
                          <div className="flex items-center gap-2">
                            <ClipboardCheck className="h-4 w-4 text-cyan-400" />
                            <h4 className="text-sm font-bold text-white">{plan.tenantName}</h4>
                          </div>
                          <div className="mt-1 text-[11px] text-slate-400">
                            Domain: <span className="font-mono text-cyan-300">{plan.customDomain}</span> · Engineer:{' '}
                            <span className="text-slate-200">{plan.assignedEngineer}</span>
                          </div>
                        </div>
                        <div className="text-right">
                          <div className="font-mono text-sm font-black tabular-nums text-emerald-300">
                            {pct}%
                          </div>
                          <div className="text-[10px] font-mono text-slate-400">
                            Target: {plan.goLiveTargetDate}
                          </div>
                        </div>
                      </div>

                      <div className="h-2 w-full overflow-hidden rounded-full bg-slate-900">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-cyan-500 to-emerald-400 transition-all"
                          style={{ width: `${pct}%` }}
                        />
                      </div>

                      <div className="space-y-2">
                        {plan.steps.map((step, idx) => (
                          <button
                            key={step.key}
                            type="button"
                            onClick={() => void handleToggleOnboardingStep(plan.id, step.key)}
                            className={`flex w-full items-center justify-between rounded-xl border px-3 py-2 text-left text-xs transition ${
                              step.completed
                                ? 'border-emerald-500/30 bg-emerald-500/10 text-emerald-100'
                                : 'border-slate-800 bg-slate-950/70 text-slate-300 hover:border-cyan-500/40'
                            }`}
                          >
                            <span className="flex items-center gap-2.5">
                              <span
                                className={`flex h-5 w-5 items-center justify-center rounded-md border text-[10px] font-bold ${
                                  step.completed
                                    ? 'border-emerald-400 bg-emerald-500 text-slate-950'
                                    : 'border-slate-600 text-slate-400'
                                }`}
                              >
                                {step.completed ? <Check className="h-3 w-3" /> : idx + 1}
                              </span>
                              <span className={step.completed ? 'line-through opacity-80' : 'font-medium'}>
                                {step.label}
                              </span>
                            </span>
                            <span className="font-mono text-[10px] text-slate-400">
                              {step.completed ? 'Done' : 'Pending'}
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ==================== SUBTAB 7: B2B SUPPORT & ONU OVERAGE ==================== */}
          {activeSubTab === 'b2b-support' && (
            <div className="no-print space-y-6">
              {/* Tenant ONU Capacity & Overage Billing Monitor */}
              <div className="rounded-2xl border border-slate-800 bg-[#0b1324] p-5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-bold text-white">Tenant ONU Limit &amp; Overage Billing Monitor</h3>
                    <p className="mt-0.5 text-xs text-slate-400">
                      Automatically flags client ISP tenants near ≥90% ONU limit or in active overage — issue a 1-click VAT overage invoice directly into SaaS Invoices.
                    </p>
                  </div>
                  <span className="font-mono text-xs text-cyan-300">
                    {overageAlerts.length} Licensed Tenants Monitored
                  </span>
                </div>

                <div className="mt-4 overflow-x-auto">
                  <table className="w-full min-w-[780px] text-left text-xs">
                    <thead>
                      <tr className="border-b border-slate-800 text-[10px] font-mono uppercase text-slate-400">
                        <th className="px-3 py-2.5">Client ISP Tenant</th>
                        <th className="px-3 py-2.5 text-right">Active / Max ONUs</th>
                        <th className="px-3 py-2.5">Utilization</th>
                        <th className="px-3 py-2.5">Status · Upgrade Path</th>
                        <th className="px-3 py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/70">
                      {overageAlerts.map((item) => (
                        <tr key={item.tenantId} className="hover:bg-slate-900/40">
                          <td className="px-3 py-3">
                            <div className="font-semibold text-white">{item.tenantName}</div>
                            <div className="text-[11px] text-slate-400">{item.plan}</div>
                          </td>
                          <td className="px-3 py-3 text-right font-mono tabular-nums text-slate-200">
                            {item.activeOnus.toLocaleString()} / {item.maxOnus.toLocaleString()}
                            {item.overageOnus > 0 && (
                              <div className="text-[11px] text-rose-400">+{item.overageOnus} overage ONUs</div>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <div className="flex items-center gap-2">
                              <div className="h-1.5 w-24 overflow-hidden rounded-full bg-slate-800">
                                <div
                                  className={`h-full ${
                                    item.utilizationPct >= 100
                                      ? 'bg-rose-500'
                                      : item.utilizationPct >= 90
                                      ? 'bg-amber-400'
                                      : 'bg-emerald-500'
                                  }`}
                                  style={{ width: `${Math.min(100, item.utilizationPct)}%` }}
                                />
                              </div>
                              <span className="font-mono text-[11px] text-slate-300">{item.utilizationPct}%</span>
                            </div>
                          </td>
                          <td className="px-3 py-3">
                            <div
                              className={
                                item.status === 'Overage Active'
                                  ? 'font-semibold text-rose-400'
                                  : item.status === 'Near Capacity (90%+)'
                                  ? 'font-semibold text-amber-300'
                                  : 'text-emerald-400'
                              }
                            >
                              {item.status}
                            </div>
                            <div className="text-[11px] text-slate-400">
                              Upgrade → {item.recommendedUpgradePlan}
                            </div>
                          </td>
                          <td className="px-3 py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                void handleIssueOverageInvoice(item.tenantId, item.suggestedOverageFeeBdt)
                              }
                              className="rounded-lg bg-cyan-600 px-3 py-1.5 text-[11px] font-semibold text-white hover:bg-cyan-500"
                            >
                              Issue Overage Invoice ({formatBdt(item.suggestedOverageFeeBdt || 6000)})
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* B2B Tenant Support Ticket Desk */}
              <div className="rounded-2xl border border-slate-800 bg-[#0b1324] p-5 space-y-4">
                <div>
                  <h3 className="text-sm font-bold text-white">B2B Client ISP Support &amp; Escalation Desk</h3>
                  <p className="mt-0.5 text-xs text-slate-400">
                    Respond directly to license upgrade, MikroTik/OLT sync, custom domain SSL, and billing tickets opened by client ISP admins.
                  </p>
                </div>

                <div className="space-y-3">
                  {b2bTickets.length === 0 ? (
                    <p className="py-6 text-center text-xs text-slate-400">
                      No B2B tenant support tickets open right now.
                    </p>
                  ) : (
                    b2bTickets.map((ticket) => (
                      <div
                        key={ticket.id}
                        className="rounded-xl border border-slate-800 bg-slate-950/70 p-4 space-y-3"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <div className="text-xs font-bold text-white">{ticket.subject}</div>
                            <div className="mt-0.5 text-[11px] text-slate-400">
                              {ticket.tenantName} · {ticket.category} · Priority: {ticket.priority} · By {ticket.submittedBy}
                            </div>
                          </div>
                          <select
                            value={statusDrafts[ticket.id] || ticket.status}
                            onChange={(e) =>
                              setStatusDrafts((prev) => ({
                                ...prev,
                                [ticket.id]: e.target.value as 'Open' | 'In Progress' | 'Resolved',
                              }))
                            }
                            className="rounded-lg border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-xs text-white"
                          >
                            <option value="Open">Open</option>
                            <option value="In Progress">In Progress</option>
                            <option value="Resolved">Resolved</option>
                          </select>
                        </div>
                        <p className="text-xs text-slate-300">{ticket.description}</p>
                        <div className="flex flex-col gap-2 sm:flex-row">
                          <input
                            value={replyDrafts[ticket.id] ?? ticket.vendorReply ?? ''}
                            onChange={(e) =>
                              setReplyDrafts((prev) => ({ ...prev, [ticket.id]: e.target.value }))
                            }
                            placeholder="Write official Master Owner response / action taken..."
                            className="flex-1 rounded-lg border border-slate-700 bg-slate-900 px-3 py-2 text-xs text-white"
                          />
                          <button
                            type="button"
                            onClick={() => void handleUpdateB2bTicket(ticket)}
                            className="rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500"
                          >
                            Save Reply &amp; Status
                          </button>
                        </div>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </div>
          )}
        </>
      )}

      {/* ==================================================================== */}
      {/* PRINTABLE COMMERCIAL PROPOSAL & SLA AGREEMENT MODAL                  */}
      {/* ==================================================================== */}
      {proposalLead && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 overflow-y-auto">
          <div className="w-full max-w-3xl rounded-2xl border border-slate-700 bg-white text-slate-900 shadow-2xl overflow-hidden">
            <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-100 px-6 py-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                Commercial SaaS Proposal &amp; SLA Preview
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setProposalLead(null)}
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-6 text-xs">
              <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
                <div>
                  <div className="text-lg font-black text-slate-900">{vendorCompany}</div>
                  <div className="text-[11px] text-slate-600">
                    Enterprise Multi-Tenant ISP OSS/BSS &amp; Optical Telemetry SaaS
                  </div>
                </div>
                <div className="text-right font-mono text-[11px] text-slate-600">
                  <div className="font-bold text-slate-900">PROPOSAL #{proposalLead.id.toUpperCase()}</div>
                  <div>Date: {new Date().toISOString().slice(0, 10)}</div>
                  <div>Validity: 15 Days</div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-4 rounded-xl bg-slate-50 p-4 border border-slate-200">
                <div>
                  <div className="text-[10px] font-bold uppercase text-slate-500">Prepared For</div>
                  <div className="mt-1 text-sm font-bold text-slate-900">
                    {proposalLead.ispCompanyName}
                  </div>
                  <div className="text-slate-700">Attn: {proposalLead.contactName}</div>
                  <div className="text-slate-600">
                    {proposalLead.contactPhone}
                    {proposalLead.contactEmail ? ` · ${proposalLead.contactEmail}` : ''}
                  </div>
                  <div className="text-slate-600">{proposalLead.cityOrDivision}</div>
                </div>
                <div className="text-right">
                  <div className="text-[10px] font-bold uppercase text-slate-500">Scoped Network Scale</div>
                  <div className="mt-1 font-mono text-sm font-bold text-slate-900">
                    {proposalLead.estimatedOnus.toLocaleString('en-BD')} ONUs · {proposalLead.popCount} POPs
                  </div>
                  <div className="mt-1 font-semibold text-cyan-800">
                    Recommended Tier: {proposalLead.recommendedPlan}
                  </div>
                </div>
              </div>

              <table className="w-full border-collapse border border-slate-300 text-xs">
                <thead>
                  <tr className="bg-slate-100 text-left">
                    <th className="border border-slate-300 px-3 py-2">Deliverable / License Item</th>
                    <th className="border border-slate-300 px-3 py-2 text-right">Monthly Fee (BDT)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-300 px-3 py-2">
                      <strong>{proposalLead.recommendedPlan} White-Label SaaS License</strong>
                      <div className="text-[11px] text-slate-600">
                        Custom Domain, Logo Branding, 8 Role Portals, MikroTik/OLT Sync, BTRC IPDR, Mushak 6.3 ERP &amp; Manual Feature Control
                      </div>
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right font-mono font-bold">
                      {formatBdt(proposalLead.quotedMonthlyBdt)}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-3 py-2">VAT (5% Standard Software/IT Service)</td>
                    <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                      {formatBdt(Math.round(proposalLead.quotedMonthlyBdt * 0.05))}
                    </td>
                  </tr>
                  <tr className="bg-slate-100 font-bold">
                    <td className="border border-slate-300 px-3 py-2">Total Monthly Payable (Incl. VAT)</td>
                    <td className="border border-slate-300 px-3 py-2 text-right font-mono text-sm">
                      {formatBdt(Math.round(proposalLead.quotedMonthlyBdt * 1.05))}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="space-y-1.5 text-[11px] text-slate-700">
                <div className="font-bold text-slate-900">Service Level Agreement (SLA) Summary:</div>
                <p>1. Platform Uptime Commitment: 99.95% monthly availability with automated daily backups.</p>
                <p>2. Go-Live Deployment: Full 6-step onboarding (DNS/SSL, MikroTik API, OLT SNMP, CSV import &amp; staff training) completed within 72 hours of kickoff.</p>
                <p>3. Support &amp; Upgrades: 24/7 WhatsApp &amp; ticket NOC escalation plus zero-downtime feature updates.</p>
              </div>

              <div className="grid grid-cols-2 gap-8 pt-6 text-center text-[11px] text-slate-600">
                <div className="border-t border-slate-400 pt-2">
                  Authorized Signatory — {vendorCompany}
                </div>
                <div className="border-t border-slate-400 pt-2">
                  Acceptance Signatory — {proposalLead.ispCompanyName}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================================== */}
      {/* PRINTABLE SAAS VAT TAX INVOICE MODAL                                 */}
      {/* ==================================================================== */}
      {printInvoice && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 p-4 overflow-y-auto">
          <div className="w-full max-w-2xl rounded-2xl border border-slate-700 bg-white text-slate-900 shadow-2xl overflow-hidden">
            <div className="no-print flex items-center justify-between border-b border-slate-200 bg-slate-100 px-6 py-3">
              <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
                SaaS Subscription VAT Tax Invoice
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-slate-900 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-slate-800"
                >
                  <Printer className="h-3.5 w-3.5" />
                  Print / Save PDF
                </button>
                <button
                  type="button"
                  onClick={() => setPrintInvoice(null)}
                  className="rounded-lg p-1.5 text-slate-600 hover:bg-slate-200"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="p-8 space-y-5 text-xs">
              <div className="flex items-start justify-between border-b-2 border-slate-900 pb-4">
                <div>
                  <div className="text-lg font-black">{vendorCompany}</div>
                  <div className="text-[11px] text-slate-600">Software-as-a-Service (SaaS) Tax Invoice</div>
                </div>
                <div className="text-right font-mono text-[11px]">
                  <div className="font-bold text-sm">{printInvoice.invoiceNo}</div>
                  <div>Period: {printInvoice.billingPeriod}</div>
                  <div>Due Date: {printInvoice.dueDate}</div>
                  <div className="font-bold uppercase mt-1">Status: {printInvoice.status}</div>
                </div>
              </div>

              <div className="rounded-lg border border-slate-200 bg-slate-50 p-3.5">
                <div className="text-[10px] font-bold uppercase text-slate-500">Billed To</div>
                <div className="text-sm font-bold text-slate-900 mt-0.5">{printInvoice.tenantName}</div>
                <div className="text-slate-600">License Plan: {printInvoice.plan}</div>
              </div>

              <table className="w-full border-collapse border border-slate-300">
                <thead>
                  <tr className="bg-slate-100 text-left">
                    <th className="border border-slate-300 px-3 py-2">Description</th>
                    <th className="border border-slate-300 px-3 py-2 text-right">Amount (BDT)</th>
                  </tr>
                </thead>
                <tbody>
                  <tr>
                    <td className="border border-slate-300 px-3 py-2">
                      {printInvoice.plan} Portal Subscription — {printInvoice.billingPeriod}
                    </td>
                    <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                      {formatBdt(printInvoice.baseAmountBdt)}
                    </td>
                  </tr>
                  <tr>
                    <td className="border border-slate-300 px-3 py-2">VAT (5%)</td>
                    <td className="border border-slate-300 px-3 py-2 text-right font-mono">
                      {formatBdt(printInvoice.vatBdt)}
                    </td>
                  </tr>
                  <tr className="bg-slate-100 font-bold">
                    <td className="border border-slate-300 px-3 py-2">Total Payable</td>
                    <td className="border border-slate-300 px-3 py-2 text-right font-mono text-sm">
                      {formatBdt(printInvoice.totalBdt)}
                    </td>
                  </tr>
                </tbody>
              </table>

              <div className="text-[11px] text-slate-600">
                Please settle via Bank EFT / Corporate bKash Merchant before {printInvoice.dueDate} to avoid automatic Grace Period notice banners on your tenant portal.
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

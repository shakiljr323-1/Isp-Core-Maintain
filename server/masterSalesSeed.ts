import type {
  ChannelPartnerRecord,
  SaasProspectLead,
  SaasSubscriptionInvoice,
  TenantAddonModuleKey,
  TenantOnboardingPlan,
} from './types.ts';

export function createDefaultSaasProspectLeads(): SaasProspectLead[] {
  const now = Date.now();
  return [
    {
      id: 'lead-01',
      ispCompanyName: 'Padma Fiberlink Communications Ltd.',
      contactName: 'Engr. Ashraful Alam (CTO)',
      contactPhone: '01711-552299',
      contactEmail: 'cto@padmafiber.net.bd',
      cityOrDivision: 'Dhaka & Rajshahi (12 POPs)',
      estimatedOnus: 8500,
      popCount: 12,
      recommendedPlan: 'National ISP Pro',
      quotedMonthlyBdt: 55000,
      stage: 'Demo Sent',
      source: 'Public Showcase',
      pitchSentCount: 2,
      notes: 'Requested Multi-POP MikroTik + VSOL/Huawei OLT live demo and BTRC IPDR report check.',
      createdAt: new Date(now - 3 * 86400_000).toISOString(),
      updatedAt: new Date(now - 1 * 86400_000).toISOString(),
    },
    {
      id: 'lead-02',
      ispCompanyName: 'Karnaphuli Broadband & NTTN Services',
      contactName: 'Md. Jahidul Islam (MD)',
      contactPhone: '01819-443322',
      contactEmail: 'md@karnaphulinet.com.bd',
      cityOrDivision: 'Chattogram Division (24 POPs)',
      estimatedOnus: 22000,
      popCount: 24,
      recommendedPlan: 'NTTN Carrier Unlimited',
      quotedMonthlyBdt: 120000,
      stage: 'Negotiation',
      source: 'Partner Referral',
      referralPartnerCode: 'PRT-SHAFIQ-BD',
      pitchSentCount: 3,
      notes: 'Comparing annual billing discount + DDoS RTBH & Mushak 6.3 ERP integration.',
      createdAt: new Date(now - 7 * 86400_000).toISOString(),
      updatedAt: new Date(now - 6 * 3600_000).toISOString(),
    },
    {
      id: 'lead-03',
      ispCompanyName: 'Sylhet SpeedWave FTTH',
      contactName: 'Kamran Chowdhury',
      contactPhone: '01716-778811',
      contactEmail: 'ops@speedwave.net.bd',
      cityOrDivision: 'Sylhet (4 POPs)',
      estimatedOnus: 950,
      popCount: 4,
      recommendedPlan: 'Starter',
      quotedMonthlyBdt: 18000,
      stage: 'New Lead',
      source: 'WhatsApp Pitch',
      pitchSentCount: 1,
      notes: 'Migrating from legacy PHP billing script; wants bKash auto-reconnect + QR TJ-Box tags.',
      createdAt: new Date(now - 12 * 3600_000).toISOString(),
      updatedAt: new Date(now - 12 * 3600_000).toISOString(),
    },
  ];
}

export function createDefaultTenantModuleMatrix(): Record<string, Record<TenantAddonModuleKey, boolean>> {
  return {
    'tenant-alobd': {
      ddosShield: true,
      ipamCgnat: true,
      iptvVoip: true,
      popEnergy: true,
      ispAcademy: true,
      recruitmentPortal: true,
      clientTurboBoost: true,
      mushakFinanceErp: true,
    },
  };
}

export function createDefaultSaasSubscriptionInvoices(): SaasSubscriptionInvoice[] {
  const now = Date.now();
  return [
    {
      id: 'sinv-01',
      invoiceNo: 'SAAS-2026-1201',
      tenantId: 'tenant-alobd',
      tenantName: 'Alo Communications Limited',
      plan: 'NTTN Carrier Unlimited',
      billingPeriod: 'December 2026',
      baseAmountBdt: 120000,
      vatBdt: 6000,
      totalBdt: 126000,
      dueDate: '2026-12-10',
      status: 'Paid',
      graceBannerActive: false,
      paidAt: new Date(now - 2 * 86400_000).toISOString(),
      createdAt: new Date(now - 4 * 86400_000).toISOString(),
    },
    {
      id: 'sinv-02',
      invoiceNo: 'SAAS-2026-1202',
      tenantId: 'tenant-sylhet-net',
      tenantName: 'Surma Valley Fiber ISP',
      plan: 'National ISP Pro',
      billingPeriod: 'December 2026',
      baseAmountBdt: 55000,
      vatBdt: 2750,
      totalBdt: 57750,
      dueDate: '2026-12-07',
      status: 'Grace Period',
      graceBannerActive: true,
      createdAt: new Date(now - 5 * 86400_000).toISOString(),
    },
  ];
}

export function createDefaultChannelPartners(): ChannelPartnerRecord[] {
  const now = Date.now();
  return [
    {
      id: 'prt-01',
      partnerName: 'Engr. Shafiqur Rahman',
      companyOrRole: 'Independent MikroTik & OLT Consultant (Dhaka)',
      phone: '01712-908877',
      referralCode: 'PRT-SHAFIQ-BD',
      commissionPct: 15,
      closedDealsCount: 3,
      totalEarnedBdt: 49500,
      totalPaidBdt: 33000,
      status: 'Active',
      createdAt: new Date(now - 45 * 86400_000).toISOString(),
    },
    {
      id: 'prt-02',
      partnerName: 'Rashedul Karim',
      companyOrRole: 'Fiber Optics Hardware Distributor (Chattogram)',
      phone: '01817-664422',
      referralCode: 'PRT-CTG-OPTIC',
      commissionPct: 12,
      closedDealsCount: 1,
      totalEarnedBdt: 14400,
      totalPaidBdt: 14400,
      status: 'Active',
      createdAt: new Date(now - 20 * 86400_000).toISOString(),
    },
  ];
}

export function createDefaultTenantOnboardingPlans(): TenantOnboardingPlan[] {
  const now = new Date().toISOString();
  return [
    {
      id: 'onb-01',
      tenantId: 'tenant-alobd',
      tenantName: 'Alo Communications Limited',
      customDomain: 'portal.alobd.net',
      assignedEngineer: 'System Engineer Lead (SYS-01)',
      goLiveTargetDate: '2026-12-15',
      steps: [
        { key: 'dns_ssl', label: 'Custom Domain DNS & Wildcard SSL Certificate', completed: true, completedAt: now },
        { key: 'mikrotik_api', label: 'Core & POP MikroTik RouterOS API Sync', completed: true, completedAt: now },
        { key: 'olt_snmp', label: 'GPON/EPON OLT SNMP & Optical dBm Polling', completed: true, completedAt: now },
        { key: 'csv_import', label: 'Subscriber PPPoE & Billing Ledger CSV Import', completed: true, completedAt: now },
        { key: 'staff_training', label: 'NOC, Billing & Field Engineer Training (ISP Academy)', completed: true, completedAt: now },
        { key: 'go_live', label: 'Production Cutover & Go-Live Sign-Off Certificate', completed: true, completedAt: now },
      ],
      updatedAt: now,
    },
    {
      id: 'onb-02',
      tenantId: 'tenant-padma-trial',
      tenantName: 'Padma Fiberlink Communications Ltd.',
      customDomain: 'noc.padmafiber.net.bd',
      assignedEngineer: 'Onboarding Engineer (ENG-04)',
      goLiveTargetDate: '2026-12-20',
      steps: [
        { key: 'dns_ssl', label: 'Custom Domain DNS & Wildcard SSL Certificate', completed: true, completedAt: now },
        { key: 'mikrotik_api', label: 'Core & POP MikroTik RouterOS API Sync', completed: true, completedAt: now },
        { key: 'olt_snmp', label: 'GPON/EPON OLT SNMP & Optical dBm Polling', completed: false },
        { key: 'csv_import', label: 'Subscriber PPPoE & Billing Ledger CSV Import', completed: false },
        { key: 'staff_training', label: 'NOC, Billing & Field Engineer Training (ISP Academy)', completed: false },
        { key: 'go_live', label: 'Production Cutover & Go-Live Sign-Off Certificate', completed: false },
      ],
      updatedAt: now,
    },
  ];
}

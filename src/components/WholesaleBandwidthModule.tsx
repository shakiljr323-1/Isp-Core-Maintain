import React, { useEffect, useMemo, useState } from 'react';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import {
  ArrowUpRight,
  Building2,
  CheckCircle2,
  Download,
  Edit3,
  FileCheck2,
  FileText,
  Globe,
  History,
  Layers,
  Network,
  Plus,
  Search,
  Share2,
  ShieldCheck,
  Trash2,
  X,
} from 'lucide-react';
import type { IspProfile } from '../types';

export type WholesaleClientStatus = 'Active' | 'Suspended';
export type WholesaleDeliveryMode = 'Multi-VLAN Separation' | 'Full/Partial eBGP';
export type WholesaleTransportBackbone = 'Own Fiber' | 'NTTN - Fiber@Home / Summit';
export type WholesaleBillingModel = 'Flat CIR' | '95th Percentile Burstable';

export interface BandwidthUpgradeLog {
  id: string;
  timestamp: string;
  reason: string;
  prevIigMbps: number;
  newIigMbps: number;
  prevBdixMbps: number;
  newBdixMbps: number;
  prevCdnMbps: number;
  newCdnMbps: number;
  prevMrcBdt: number;
  newMrcBdt: number;
}

export interface WholesaleSubIspClient {
  id: string;
  clientCode: string;
  name: string;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
  districtZone: string;
  status: WholesaleClientStatus;
  // Network & Routing
  clientAsn: string;
  ipPrefixes: string;
  deliveryMode: WholesaleDeliveryMode;
  sVlanId: number;
  cVlanId: number;
  transportBackbone: WholesaleTransportBackbone;
  // Multi-Pool Bandwidth Allocation & Pricing
  iigMbps: number;
  iigRateBdt: number;
  bdixMbps: number;
  bdixRateBdt: number;
  cdnMbps: number;
  cdnRateBdt: number;
  billingModel: WholesaleBillingModel;
  // Metadata & History
  createdAt: string;
  updatedAt: string;
  upgradeHistory: BandwidthUpgradeLog[];
}

interface WholesaleBandwidthModuleProps {
  ispProfile?: IspProfile;
  companyName?: string;
  onNotify?: (msg: string, tone?: 'success' | 'error') => void;
}

const STORAGE_KEY = 'fibercore_wholesale_subisp_v1';

const BANGLADESH_ZONES = [
  'Dhaka — Mirpur & Uttara',
  'Dhaka — Motijheel & Dhanmondi',
  'Gazipur — Tongi & Konabari',
  'Chattogram — Agrabad & GEC',
  'Sylhet — Zindabazar & Amberkhana',
  'Rajshahi — Shaheb Bazar',
  'Khulna — Shib Bari & Boyra',
  'Jashore — Benapole & Sadar',
  'Bogura — Satmatha',
  'Mymensingh — Town Hall',
  'Narayanganj — Chashara',
  'Cumilla — Kandirpar',
];

function calcPoolTotals(c: {
  iigMbps: number;
  iigRateBdt: number;
  bdixMbps: number;
  bdixRateBdt: number;
  cdnMbps: number;
  cdnRateBdt: number;
}) {
  const iigMrc = Math.round(Math.max(0, c.iigMbps) * Math.max(0, c.iigRateBdt));
  const bdixMrc = Math.round(Math.max(0, c.bdixMbps) * Math.max(0, c.bdixRateBdt));
  const cdnMrc = Math.round(Math.max(0, c.cdnMbps) * Math.max(0, c.cdnRateBdt));
  const totalMbps = Math.max(0, c.iigMbps) + Math.max(0, c.bdixMbps) + Math.max(0, c.cdnMbps);
  const totalMrc = iigMrc + bdixMrc + cdnMrc;
  const blendedRate = totalMbps > 0 ? Math.round(totalMrc / totalMbps) : 0;
  return { iigMrc, bdixMrc, cdnMrc, totalMbps, totalMrc, blendedRate };
}

function parsePrefixList(prefixes: string): string[] {
  return prefixes
    .split(/[\n,;]+/)
    .map((p) => p.trim())
    .filter(Boolean);
}

function formatBdt(amount: number): string {
  return `৳${Math.round(amount).toLocaleString('en-US')}`;
}

function formatMbpsOrGbps(mbps: number): string {
  if (mbps >= 1000) {
    return `${(mbps / 1000).toFixed(2)} Gbps`;
  }
  return `${mbps.toLocaleString('en-US')} Mbps`;
}

const SEED_CLIENTS: WholesaleSubIspClient[] = [
  {
    id: 'wsub-01',
    clientCode: 'WHL-BD-101',
    name: 'DeltaWave Broadband & Communications Ltd.',
    contactPerson: 'Engr. Mahmudul Hasan (CTO)',
    contactPhone: '+880 1711-552109',
    contactEmail: 'noc@deltawave-bd.net',
    districtZone: 'Dhaka — Mirpur & Uttara',
    status: 'Active',
    clientAsn: 'AS139880',
    ipPrefixes: '103.145.122.0/24, 103.145.123.0/24, 2401:e840::/32',
    deliveryMode: 'Full/Partial eBGP',
    sVlanId: 2104,
    cVlanId: 401,
    transportBackbone: 'Own Fiber',
    iigMbps: 2500,
    iigRateBdt: 85,
    bdixMbps: 4000,
    bdixRateBdt: 15,
    cdnMbps: 6000,
    cdnRateBdt: 28,
    billingModel: 'Flat CIR',
    createdAt: '2025-08-12T09:30:00.000Z',
    updatedAt: '2026-10-05T14:20:00.000Z',
    upgradeHistory: [
      {
        id: 'upg-101-1',
        timestamp: '2026-10-05T14:20:00.000Z',
        reason: 'Q4 FTTH subscriber growth — upgraded IIG (+500M) & GGC/FNA CDN (+1500M)',
        prevIigMbps: 2000,
        newIigMbps: 2500,
        prevBdixMbps: 3500,
        newBdixMbps: 4000,
        prevCdnMbps: 4500,
        newCdnMbps: 6000,
        prevMrcBdt: 348500,
        newMrcBdt: 440500,
      },
    ],
  },
  {
    id: 'wsub-02',
    clientCode: 'WHL-BD-102',
    name: 'PadmaLink CyberNet (Sub-ISP)',
    contactPerson: 'Sajjadur Rahman (Managing Partner)',
    contactPhone: '+880 1819-334910',
    contactEmail: 'billing@padmalink.com.bd',
    districtZone: 'Rajshahi — Shaheb Bazar',
    status: 'Active',
    clientAsn: 'AS141224',
    ipPrefixes: '103.178.44.0/23, 2406:da18:100::/40',
    deliveryMode: 'Multi-VLAN Separation',
    sVlanId: 2412,
    cVlanId: 512,
    transportBackbone: 'NTTN - Fiber@Home / Summit',
    iigMbps: 1200,
    iigRateBdt: 92,
    bdixMbps: 2500,
    bdixRateBdt: 18,
    cdnMbps: 3500,
    cdnRateBdt: 30,
    billingModel: '95th Percentile Burstable',
    createdAt: '2025-11-01T11:00:00.000Z',
    updatedAt: '2026-09-18T10:15:00.000Z',
    upgradeHistory: [
      {
        id: 'upg-102-1',
        timestamp: '2026-09-18T10:15:00.000Z',
        reason: 'Switched to 95th Percentile Burstable + added 1G BDIX peering pool',
        prevIigMbps: 1000,
        newIigMbps: 1200,
        prevBdixMbps: 1500,
        newBdixMbps: 2500,
        prevCdnMbps: 2500,
        newCdnMbps: 3500,
        prevMrcBdt: 194000,
        newMrcBdt: 260400,
      },
    ],
  },
  {
    id: 'wsub-03',
    clientCode: 'WHL-BD-103',
    name: 'Karnaphuli Optic Networks',
    contactPerson: 'Tanvir Ahmed Chowdhury',
    contactPhone: '+880 1911-887412',
    contactEmail: 'peering@karnaphulioptic.net.bd',
    districtZone: 'Chattogram — Agrabad & GEC',
    status: 'Active',
    clientAsn: 'AS138412',
    ipPrefixes: '103.112.68.0/24, 2402:7b00::/32',
    deliveryMode: 'Full/Partial eBGP',
    sVlanId: 2808,
    cVlanId: 608,
    transportBackbone: 'NTTN - Fiber@Home / Summit',
    iigMbps: 4000,
    iigRateBdt: 80,
    bdixMbps: 6000,
    bdixRateBdt: 14,
    cdnMbps: 8000,
    cdnRateBdt: 25,
    billingModel: '95th Percentile Burstable',
    createdAt: '2025-04-20T08:00:00.000Z',
    updatedAt: '2026-11-02T16:45:00.000Z',
    upgradeHistory: [
      {
        id: 'upg-103-1',
        timestamp: '2026-11-02T16:45:00.000Z',
        reason: '10G Port Cutover — upgraded IIG to 4G & CDN Cache to 8G',
        prevIigMbps: 3000,
        newIigMbps: 4000,
        prevBdixMbps: 5000,
        newBdixMbps: 6000,
        prevCdnMbps: 6000,
        newCdnMbps: 8000,
        prevMrcBdt: 460000,
        newMrcBdt: 604000,
      },
    ],
  },
  {
    id: 'wsub-04',
    clientCode: 'WHL-BD-104',
    name: 'Surma Valley ISP & Cable',
    contactPerson: 'Kamrul Islam Sylheti',
    contactPhone: '+880 1755-204118',
    contactEmail: 'ops@surmavalleyisp.bd',
    districtZone: 'Sylhet — Zindabazar & Amberkhana',
    status: 'Suspended',
    clientAsn: 'AS142095',
    ipPrefixes: '103.204.90.0/24',
    deliveryMode: 'Multi-VLAN Separation',
    sVlanId: 2550,
    cVlanId: 710,
    transportBackbone: 'Own Fiber',
    iigMbps: 600,
    iigRateBdt: 95,
    bdixMbps: 1000,
    bdixRateBdt: 20,
    cdnMbps: 1500,
    cdnRateBdt: 32,
    billingModel: 'Flat CIR',
    createdAt: '2026-01-14T12:00:00.000Z',
    updatedAt: '2026-11-28T09:10:00.000Z',
    upgradeHistory: [],
  },
];

interface ClientFormState {
  name: string;
  contactPerson: string;
  contactPhone: string;
  contactEmail: string;
  districtZone: string;
  status: WholesaleClientStatus;
  clientAsn: string;
  ipPrefixes: string;
  deliveryMode: WholesaleDeliveryMode;
  sVlanId: string;
  cVlanId: string;
  transportBackbone: WholesaleTransportBackbone;
  iigMbps: string;
  iigRateBdt: string;
  bdixMbps: string;
  bdixRateBdt: string;
  cdnMbps: string;
  cdnRateBdt: string;
  billingModel: WholesaleBillingModel;
  upgradeReason: string;
}

const EMPTY_FORM: ClientFormState = {
  name: '',
  contactPerson: '',
  contactPhone: '',
  contactEmail: '',
  districtZone: 'Dhaka — Mirpur & Uttara',
  status: 'Active',
  clientAsn: 'AS139900',
  ipPrefixes: '103.180.50.0/24',
  deliveryMode: 'Multi-VLAN Separation',
  sVlanId: '2200',
  cVlanId: '410',
  transportBackbone: 'Own Fiber',
  iigMbps: '1000',
  iigRateBdt: '85',
  bdixMbps: '2000',
  bdixRateBdt: '15',
  cdnMbps: '3000',
  cdnRateBdt: '28',
  billingModel: 'Flat CIR',
  upgradeReason: '',
};

function loadClients(): WholesaleSubIspClient[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return SEED_CLIENTS;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed) && parsed.length > 0) return parsed;
  } catch {
    // ignore storage read error
  }
  return SEED_CLIENTS;
}

export const WholesaleBandwidthModule: React.FC<WholesaleBandwidthModuleProps> = ({
  ispProfile,
  companyName,
  onNotify,
}) => {
  const [clients, setClients] = useState<WholesaleSubIspClient[]>(() => loadClients());

  // Filters & search
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ALL' | WholesaleClientStatus>('ALL');
  const [deliveryFilter, setDeliveryFilter] = useState<'ALL' | WholesaleDeliveryMode>('ALL');
  const [transportFilter, setTransportFilter] = useState<'ALL' | WholesaleTransportBackbone>('ALL');
  const [billingFilter, setBillingFilter] = useState<'ALL' | WholesaleBillingModel>('ALL');

  // Add / Edit-Upgrade Modal
  const [modalOpen, setModalOpen] = useState(false);
  const [editingClient, setEditingClient] = useState<WholesaleSubIspClient | null>(null);
  const [form, setForm] = useState<ClientFormState>(EMPTY_FORM);
  const [formError, setFormError] = useState<string | null>(null);

  // Upgrade History Drawer/Modal
  const [historyClient, setHistoryClient] = useState<WholesaleSubIspClient | null>(null);

  // LOA Generator Preview Modal
  const [loaClient, setLoaClient] = useState<WholesaleSubIspClient | null>(null);
  const [loaUpstreamAsn, setLoaUpstreamAsn] = useState('AS134796');
  const [loaSignatoryName, setLoaSignatoryName] = useState('Head of Network Operations & Carrier Relations');
  const [loaPurpose, setLoaPurpose] = useState(
    'BGP Route Announcement, Upstream IIG Transit, IRR/RPKI Verification & NTTN Cross-Connect Delivery'
  );
  const [loaValidityMonths, setLoaValidityMonths] = useState('12');

  // 2-step delete confirmation
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  const issuerCompany =
    companyName || ispProfile?.companyName || 'Alo Communications Limited (NISP / IIG Carrier)';
  const issuerAddress = 'House 42, Road 11, Banani Commercial Area, Dhaka-1213, Bangladesh';
  const issuerPhone = ispProfile?.hotline || '+880 9611-889900 (24/7 Carrier NOC)';
  const issuerEmail = ispProfile?.supportEmail || 'noc-peering@alocommunications.net.bd';
  const issuerLicense = 'BTRC/LL/ISP-Nationwide(214)/2021-889';

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clients));
    } catch {
      // ignore quota error
    }
  }, [clients]);

  // KPI Aggregates
  const kpi = useMemo(() => {
    let activeCount = 0;
    let suspendedCount = 0;
    let totalIigMbps = 0;
    let totalBdixMbps = 0;
    let totalCdnMbps = 0;
    let totalActiveMrc = 0;
    let ebgpCount = 0;
    let nttnCount = 0;

    for (const c of clients) {
      const totals = calcPoolTotals(c);
      if (c.status === 'Active') {
        activeCount++;
        totalActiveMrc += totals.totalMrc;
      } else {
        suspendedCount++;
      }
      totalIigMbps += c.iigMbps;
      totalBdixMbps += c.bdixMbps;
      totalCdnMbps += c.cdnMbps;
      if (c.deliveryMode === 'Full/Partial eBGP') ebgpCount++;
      if (c.transportBackbone === 'NTTN - Fiber@Home / Summit') nttnCount++;
    }

    return {
      totalClients: clients.length,
      activeCount,
      suspendedCount,
      totalIigMbps,
      totalBdixMbps,
      totalCdnMbps,
      totalAggregateMbps: totalIigMbps + totalBdixMbps + totalCdnMbps,
      totalActiveMrc,
      ebgpCount,
      nttnCount,
    };
  }, [clients]);

  // Filtered table rows
  const filteredClients = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return clients.filter((c) => {
      if (statusFilter !== 'ALL' && c.status !== statusFilter) return false;
      if (deliveryFilter !== 'ALL' && c.deliveryMode !== deliveryFilter) return false;
      if (transportFilter !== 'ALL' && c.transportBackbone !== transportFilter) return false;
      if (billingFilter !== 'ALL' && c.billingModel !== billingFilter) return false;
      if (!q) return true;
      const haystack = [
        c.clientCode,
        c.name,
        c.contactPerson,
        c.districtZone,
        c.clientAsn,
        c.ipPrefixes,
        `s${c.sVlanId}`,
        `c${c.cVlanId}`,
        String(c.sVlanId),
        String(c.cVlanId),
        c.transportBackbone,
        c.deliveryMode,
      ]
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [clients, searchQuery, statusFilter, deliveryFilter, transportFilter, billingFilter]);

  // Live MRC preview inside the Add / Edit modal
  const liveFormTotals = useMemo(
    () =>
      calcPoolTotals({
        iigMbps: Number(form.iigMbps) || 0,
        iigRateBdt: Number(form.iigRateBdt) || 0,
        bdixMbps: Number(form.bdixMbps) || 0,
        bdixRateBdt: Number(form.bdixRateBdt) || 0,
        cdnMbps: Number(form.cdnMbps) || 0,
        cdnRateBdt: Number(form.cdnRateBdt) || 0,
      }),
    [
      form.iigMbps,
      form.iigRateBdt,
      form.bdixMbps,
      form.bdixRateBdt,
      form.cdnMbps,
      form.cdnRateBdt,
    ]
  );

  function openAddModal() {
    setEditingClient(null);
    setForm({
      ...EMPTY_FORM,
      sVlanId: String(2200 + clients.length * 10),
      cVlanId: String(410 + clients.length * 5),
    });
    setFormError(null);
    setModalOpen(true);
  }

  function openEditUpgradeModal(client: WholesaleSubIspClient) {
    setEditingClient(client);
    setForm({
      name: client.name,
      contactPerson: client.contactPerson,
      contactPhone: client.contactPhone,
      contactEmail: client.contactEmail,
      districtZone: client.districtZone,
      status: client.status,
      clientAsn: client.clientAsn,
      ipPrefixes: client.ipPrefixes,
      deliveryMode: client.deliveryMode,
      sVlanId: String(client.sVlanId),
      cVlanId: String(client.cVlanId),
      transportBackbone: client.transportBackbone,
      iigMbps: String(client.iigMbps),
      iigRateBdt: String(client.iigRateBdt),
      bdixMbps: String(client.bdixMbps),
      bdixRateBdt: String(client.bdixRateBdt),
      cdnMbps: String(client.cdnMbps),
      cdnRateBdt: String(client.cdnRateBdt),
      billingModel: client.billingModel,
      upgradeReason: '',
    });
    setFormError(null);
    setModalOpen(true);
  }

  function handleSaveClient(e: React.FormEvent) {
    e.preventDefault();
    setFormError(null);

    const trimmedName = form.name.trim();
    const trimmedContact = form.contactPerson.trim();
    const trimmedZone = form.districtZone.trim();
    const trimmedAsn = form.clientAsn.trim().toUpperCase();
    const trimmedPrefixes = form.ipPrefixes.trim();

    if (!trimmedName) {
      setFormError('Sub-ISP / Reseller Name is required.');
      return;
    }
    if (!trimmedContact) {
      setFormError('Contact Person is required.');
      return;
    }
    if (!trimmedZone) {
      setFormError('District / Zone is required.');
      return;
    }
    if (!trimmedPrefixes) {
      setFormError('At least one Public IPv4 or IPv6 prefix is required for routing & LOA.');
      return;
    }

    const sVlan = Math.max(1, Math.min(4094, Math.round(Number(form.sVlanId) || 0)));
    const cVlan = Math.max(1, Math.min(4094, Math.round(Number(form.cVlanId) || 0)));
    const iigMbps = Math.max(0, Number(form.iigMbps) || 0);
    const iigRateBdt = Math.max(0, Number(form.iigRateBdt) || 0);
    const bdixMbps = Math.max(0, Number(form.bdixMbps) || 0);
    const bdixRateBdt = Math.max(0, Number(form.bdixRateBdt) || 0);
    const cdnMbps = Math.max(0, Number(form.cdnMbps) || 0);
    const cdnRateBdt = Math.max(0, Number(form.cdnRateBdt) || 0);

    if (iigMbps + bdixMbps + cdnMbps <= 0) {
      setFormError('Allocate at least 1 Mbps across IIG, BDIX, or CDN Cache pools.');
      return;
    }

    const normalizedAsn = trimmedAsn
      ? trimmedAsn.startsWith('AS')
        ? trimmedAsn
        : `AS${trimmedAsn}`
      : 'PRIVATE-VLAN';

    const nowIso = new Date().toISOString();

    if (editingClient) {
      const prevTotals = calcPoolTotals(editingClient);
      const nextTotals = calcPoolTotals({
        iigMbps,
        iigRateBdt,
        bdixMbps,
        bdixRateBdt,
        cdnMbps,
        cdnRateBdt,
      });

      const bandwidthOrPricingChanged =
        editingClient.iigMbps !== iigMbps ||
        editingClient.bdixMbps !== bdixMbps ||
        editingClient.cdnMbps !== cdnMbps ||
        prevTotals.totalMrc !== nextTotals.totalMrc;

      const updatedHistory: BandwidthUpgradeLog[] = bandwidthOrPricingChanged
        ? [
            {
              id: `upg-${Date.now()}`,
              timestamp: nowIso,
              reason:
                form.upgradeReason.trim() ||
                (nextTotals.totalMbps > prevTotals.totalMbps
                  ? 'Bandwidth Capacity Upgrade'
                  : nextTotals.totalMbps < prevTotals.totalMbps
                    ? 'Bandwidth Capacity Downgrade'
                    : 'Tariff / Pool Rate Revision'),
              prevIigMbps: editingClient.iigMbps,
              newIigMbps: iigMbps,
              prevBdixMbps: editingClient.bdixMbps,
              newBdixMbps: bdixMbps,
              prevCdnMbps: editingClient.cdnMbps,
              newCdnMbps: cdnMbps,
              prevMrcBdt: prevTotals.totalMrc,
              newMrcBdt: nextTotals.totalMrc,
            },
            ...editingClient.upgradeHistory,
          ]
        : editingClient.upgradeHistory;

      setClients((prev) =>
        prev.map((c) =>
          c.id === editingClient.id
            ? {
                ...c,
                name: trimmedName,
                contactPerson: trimmedContact,
                contactPhone: form.contactPhone.trim(),
                contactEmail: form.contactEmail.trim(),
                districtZone: trimmedZone,
                status: form.status,
                clientAsn: normalizedAsn,
                ipPrefixes: trimmedPrefixes,
                deliveryMode: form.deliveryMode,
                sVlanId: sVlan,
                cVlanId: cVlan,
                transportBackbone: form.transportBackbone,
                iigMbps,
                iigRateBdt,
                bdixMbps,
                bdixRateBdt,
                cdnMbps,
                cdnRateBdt,
                billingModel: form.billingModel,
                updatedAt: nowIso,
                upgradeHistory: updatedHistory,
              }
            : c
        )
      );

      onNotify?.(
        bandwidthOrPricingChanged
          ? `Updated ${trimmedName} — logged bandwidth change (${formatBdt(nextTotals.totalMrc)}/mo).`
          : `Updated wholesale profile for ${trimmedName}.`,
        'success'
      );
    } else {
      const nextNum = 101 + clients.length;
      const newClient: WholesaleSubIspClient = {
        id: `wsub-${Date.now()}`,
        clientCode: `WHL-BD-${nextNum}`,
        name: trimmedName,
        contactPerson: trimmedContact,
        contactPhone: form.contactPhone.trim() || '+880 1700-000000',
        contactEmail: form.contactEmail.trim() || 'noc@subisp.net.bd',
        districtZone: trimmedZone,
        status: form.status,
        clientAsn: normalizedAsn,
        ipPrefixes: trimmedPrefixes,
        deliveryMode: form.deliveryMode,
        sVlanId: sVlan,
        cVlanId: cVlan,
        transportBackbone: form.transportBackbone,
        iigMbps,
        iigRateBdt,
        bdixMbps,
        bdixRateBdt,
        cdnMbps,
        cdnRateBdt,
        billingModel: form.billingModel,
        createdAt: nowIso,
        updatedAt: nowIso,
        upgradeHistory: [
          {
            id: `upg-init-${Date.now()}`,
            timestamp: nowIso,
            reason: 'Initial Wholesale Bandwidth Provisioning',
            prevIigMbps: 0,
            newIigMbps: iigMbps,
            prevBdixMbps: 0,
            newBdixMbps: bdixMbps,
            prevCdnMbps: 0,
            newCdnMbps: cdnMbps,
            prevMrcBdt: 0,
            newMrcBdt: liveFormTotals.totalMrc,
          },
        ],
      };

      setClients((prev) => [newClient, ...prev]);
      onNotify?.(
        `Added wholesale client ${trimmedName} (${formatBdt(liveFormTotals.totalMrc)}/mo MRC).`,
        'success'
      );
    }

    setModalOpen(false);
    setEditingClient(null);
  }

  function handleToggleStatus(client: WholesaleSubIspClient) {
    const nextStatus: WholesaleClientStatus = client.status === 'Active' ? 'Suspended' : 'Active';
    setClients((prev) =>
      prev.map((c) =>
        c.id === client.id
          ? { ...c, status: nextStatus, updatedAt: new Date().toISOString() }
          : c
      )
    );
    onNotify?.(`${client.name} status changed to ${nextStatus}.`, 'success');
  }

  function handleDeleteClient(id: string) {
    const target = clients.find((c) => c.id === id);
    setClients((prev) => prev.filter((c) => c.id !== id));
    setConfirmDeleteId(null);
    if (target) {
      onNotify?.(`Removed wholesale client ${target.name}.`, 'success');
    }
  }

  function handleExportCsv() {
    const headers = [
      'Client Code',
      'Sub-ISP / Reseller Name',
      'Contact Person',
      'District / Zone',
      'Status',
      'Client ASN',
      'IPv4/IPv6 Prefixes',
      'Delivery Mode',
      'S-VLAN',
      'C-VLAN',
      'Transport Backbone',
      'Billing Model',
      'IIG (Mbps)',
      'IIG Rate (BDT)',
      'BDIX (Mbps)',
      'BDIX Rate (BDT)',
      'CDN Cache (Mbps)',
      'CDN Rate (BDT)',
      'Total Mbps',
      'Total MRC (BDT)',
    ];

    const rows = filteredClients.map((c) => {
      const t = calcPoolTotals(c);
      return [
        c.clientCode,
        c.name,
        c.contactPerson,
        c.districtZone,
        c.status,
        c.clientAsn,
        c.ipPrefixes,
        c.deliveryMode,
        c.sVlanId,
        c.cVlanId,
        c.transportBackbone,
        c.billingModel,
        c.iigMbps,
        c.iigRateBdt,
        c.bdixMbps,
        c.bdixRateBdt,
        c.cdnMbps,
        c.cdnRateBdt,
        t.totalMbps,
        t.totalMrc,
      ]
        .map((v) => `"${String(v).replace(/"/g, '""')}"`)
        .join(',');
    });

    const csv = [headers.join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Wholesale_SubISP_Billing_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    onNotify?.(`Exported ${filteredClients.length} wholesale client billing records to CSV.`, 'success');
  }

  function handleDownloadLoaPdf(client: WholesaleSubIspClient) {
    const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    const issueDate = new Date();
    const validUntil = new Date(issueDate);
    validUntil.setMonth(validUntil.getMonth() + Math.max(1, Number(loaValidityMonths) || 12));

    const loaRef = `LOA-${client.clientCode}-${issueDate.getFullYear()}${String(issueDate.getMonth() + 1).padStart(2, '0')}${String(issueDate.getDate()).padStart(2, '0')}`;
    const prefixes = parsePrefixList(client.ipPrefixes);
    const totals = calcPoolTotals(client);

    // Header Banner
    doc.setFillColor(12, 22, 42);
    doc.rect(0, 0, 210, 34, 'F');
    doc.setDrawColor(6, 182, 212);
    doc.setLineWidth(0.9);
    doc.line(0, 34, 210, 34);

    doc.setTextColor(255, 255, 255);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(15);
    doc.text(issuerCompany.toUpperCase(), 15, 14);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(186, 230, 253);
    doc.text(issuerAddress, 15, 20.5);
    doc.text(`BTRC License: ${issuerLicense}   |   Carrier NOC: ${issuerPhone}   |   ${issuerEmail}`, 15, 26);
    doc.text(`Upstream Carrier ASN: ${loaUpstreamAsn.trim() || 'AS134796'}`, 15, 31);

    // Title
    doc.setTextColor(15, 23, 42);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(14);
    doc.text('LETTER OF AUTHORIZATION (LOA)', 105, 46, { align: 'center' });

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(71, 85, 105);
    doc.text('BGP Prefix Origination, Wholesale Transit & QinQ / NTTN Interconnection', 105, 52, {
      align: 'center',
    });

    // Metadata Row
    doc.setDrawColor(203, 213, 225);
    doc.setFillColor(248, 250, 252);
    doc.roundedRect(15, 58, 180, 16, 2, 2, 'FD');

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(30, 41, 59);
    doc.text(`LOA Reference: ${loaRef}`, 20, 64.5);
    doc.text(`Client Code: ${client.clientCode}`, 20, 70.5);
    doc.text(`Issue Date: ${issueDate.toISOString().slice(0, 10)}`, 125, 64.5);
    doc.text(`Valid Until: ${validUntil.toISOString().slice(0, 10)}`, 125, 70.5);

    // Formal Salutation & Statement
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(10);
    doc.setTextColor(15, 23, 42);
    doc.text('TO WHOM IT MAY CONCERN (UPSTREAM IIGs, IXPs, RIR/APNIC & NTTN OPERATORS):', 15, 84);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(9.5);
    doc.setTextColor(30, 41, 59);
    const bodyText = `This Letter of Authorization ("LOA") formally certifies and authorizes ${issuerCompany} (${loaUpstreamAsn.trim() || 'AS134796'}) and its interconnected Tier-1 / IIG / BDIX / NTTN transit partners to originate, announce, route, and accept BGP routing prefixes and Layer-2 QinQ transport circuits on behalf of the wholesale Sub-ISP customer identified below, strictly for the purpose of: ${loaPurpose}.`;
    const wrappedBody = doc.splitTextToSize(bodyText, 180);
    doc.text(wrappedBody, 15, 91);

    const afterBodyY = 91 + wrappedBody.length * 4.8 + 4;

    // Client & Routing Summary Table
    autoTable(doc, {
      startY: afterBodyY,
      margin: { left: 15, right: 15 },
      head: [['Wholesale Client & Interconnection Parameter', 'Authorized Value']],
      body: [
        ['Sub-ISP / Reseller Legal Name', client.name],
        ['Authorized Contact Person', `${client.contactPerson} (${client.contactPhone} / ${client.contactEmail})`],
        ['Operating District / Zone', client.districtZone],
        ['Client Autonomous System Number (ASN)', client.clientAsn],
        ['Upstream Carrier ASN', loaUpstreamAsn.trim() || 'AS134796'],
        ['Routing & Delivery Mode', client.deliveryMode],
        ['QinQ Tagging Allocation', `S-VLAN: ${client.sVlanId}   |   C-VLAN: ${client.cVlanId}`],
        ['Transport Backbone Media', client.transportBackbone],
        [
          'Contracted Bandwidth Pools',
          `IIG: ${client.iigMbps} Mbps | BDIX: ${client.bdixMbps} Mbps | CDN Cache: ${client.cdnMbps} Mbps (Total ${formatMbpsOrGbps(totals.totalMbps)} — ${client.billingModel})`,
        ],
      ],
      headStyles: {
        fillColor: [15, 23, 42],
        textColor: [255, 255, 255],
        fontSize: 8.5,
        fontStyle: 'bold',
      },
      bodyStyles: {
        fontSize: 8.5,
        textColor: [30, 41, 59],
      },
      columnStyles: {
        0: { cellWidth: 68, fontStyle: 'bold', fillColor: [248, 250, 252] },
        1: { cellWidth: 112 },
      },
      theme: 'grid',
    });

    const afterInfoY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY
      ? ((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 7)
      : 175;

    // Authorized IP Prefixes Table
    autoTable(doc, {
      startY: afterInfoY,
      margin: { left: 15, right: 15 },
      head: [['#', 'Authorized Public IPv4 / IPv6 Prefix', 'Origin ASN', 'Protocol Family', 'Routing Scope']],
      body: prefixes.map((prefix, idx) => [
        String(idx + 1),
        prefix,
        client.clientAsn,
        prefix.includes(':') ? 'IPv6' : 'IPv4',
        client.deliveryMode,
      ]),
      headStyles: {
        fillColor: [8, 145, 178],
        textColor: [255, 255, 255],
        fontSize: 8.5,
        fontStyle: 'bold',
      },
      bodyStyles: {
        fontSize: 8.5,
        font: 'courier',
        textColor: [15, 23, 42],
      },
      theme: 'grid',
    });

    const afterPrefixesY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY
      ? ((doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable.finalY + 8)
      : 225;

    // Verification & Signatory Block
    const sigY = Math.min(afterPrefixesY, 242);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const verificationNote =
      'Both parties affirm that the listed IP prefixes are legitimately assigned via APNIC / NIR / Upstream PA allocation and comply with BTRC national routing, RPKI ROA, and IRR filtering policies. For 24/7 BGP/LOA verification, contact Carrier NOC.';
    doc.text(doc.splitTextToSize(verificationNote, 180), 15, sigY);

    const boxY = sigY + 14;
    doc.setDrawColor(148, 163, 184);
    doc.line(15, boxY + 14, 92, boxY + 14);
    doc.line(118, boxY + 14, 195, boxY + 14);

    doc.setFont('helvetica', 'bold');
    doc.setFontSize(8.5);
    doc.setTextColor(15, 23, 42);
    doc.text('Authorized Issuing Carrier Signatory', 15, boxY + 19);
    doc.text('Wholesale Sub-ISP Authorized Representative', 118, boxY + 19);

    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(71, 85, 105);
    doc.text(loaSignatoryName || 'Head of Network Operations', 15, boxY + 23.5);
    doc.text(issuerCompany, 15, boxY + 28);
    doc.text(client.contactPerson, 118, boxY + 23.5);
    doc.text(`${client.name} (${client.clientAsn})`, 118, boxY + 28);

    // Footer
    doc.setFontSize(7.5);
    doc.setTextColor(100, 116, 139);
    doc.text(
      `Document Ref: ${loaRef}  |  Generated electronically via Wholesale Carrier Portal`,
      105,
      290,
      { align: 'center' }
    );

    const safeFileName = `LOA_${client.name.replace(/[^a-zA-Z0-9]+/g, '_').replace(/^_|_$/g, '')}_${client.clientAsn.replace(/[^a-zA-Z0-9]/g, '')}.pdf`;
    doc.save(safeFileName);
    onNotify?.(`Downloaded formal LOA PDF (${safeFileName}).`, 'success');
  }

  return (
    <div className="space-y-5">
      {/* Header Bar */}
      <div className="neu-obsidian-frame rounded-2xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2 font-mono text-[11px] uppercase tracking-widest text-cyan-400">
              <Share2 className="h-3.5 w-3.5" />
              <span>Wholesale Carrier &amp; Multi-Pool Bandwidth Billing · /wholesale-isp</span>
            </div>
            <h2 className="mt-1 font-display text-lg font-bold text-slate-100">
              Wholesale &amp; Sub-ISP Bandwidth Management
            </h2>
            <p className="mt-0.5 text-xs text-slate-400">
              Manage Sub-ISP / reseller multi-pool allocations (IIG, BDIX, GGC/FNA/Akamai/Netflix CDN), QinQ S-VLAN/C-VLAN &amp; eBGP routing, upgrade audit trails, and 1-click LOA PDF generation.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleExportCsv}
              className="glass-noc-btn inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold text-slate-200 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <Download className="h-3.5 w-3.5 text-cyan-400" />
              <span>Export Billing CSV</span>
            </button>
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-cyan-500 cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>+ Add Wholesale Client</span>
            </button>
          </div>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Wholesale Sub-ISPs</span>
            <Building2 className="h-4 w-4 text-cyan-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {kpi.totalClients} Clients
          </div>
          <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
            <span className="font-mono font-semibold text-emerald-400">{kpi.activeCount} Active</span>
            <span className="text-slate-600">·</span>
            <span className="font-mono font-semibold text-rose-400">{kpi.suspendedCount} Suspended</span>
          </div>
        </div>

        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Total Pool Capacity</span>
            <Globe className="h-4 w-4 text-emerald-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-cyan-300 tabular-nums">
            {formatMbpsOrGbps(kpi.totalAggregateMbps)}
          </div>
          <div className="mt-1 font-mono text-[11px] text-slate-400 tabular-nums">
            IIG {(kpi.totalIigMbps / 1000).toFixed(1)}G · BDIX {(kpi.totalBdixMbps / 1000).toFixed(1)}G · CDN {(kpi.totalCdnMbps / 1000).toFixed(1)}G
          </div>
        </div>

        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Active Monthly MRC</span>
            <ShieldCheck className="h-4 w-4 text-amber-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-emerald-300 tabular-nums">
            {formatBdt(kpi.totalActiveMrc)}
          </div>
          <div className="mt-1 text-xs text-slate-400">
            Recurring across active Sub-ISP contracts
          </div>
        </div>

        <div className="noc-card rounded-xl p-4">
          <div className="flex items-center justify-between text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            <span>Routing &amp; Transport Mix</span>
            <Network className="h-4 w-4 text-sky-400" />
          </div>
          <div className="mt-2 font-mono text-2xl font-bold text-slate-100 tabular-nums">
            {kpi.ebgpCount} eBGP
          </div>
          <div className="mt-1 text-xs text-slate-400 tabular-nums">
            {kpi.totalClients - kpi.ebgpCount} Multi-VLAN · {kpi.nttnCount} via NTTN
          </div>
        </div>
      </div>

      {/* Filter Toolbar & Client Directory Table */}
      <div className="noc-card rounded-xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="relative min-w-[260px] flex-1 max-w-md">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-500" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search Sub-ISP, Contact, District, ASN, IP prefix, VLAN..."
              className="w-full rounded-lg border border-slate-700/80 bg-[#080e1c] py-2 pl-9 pr-3 text-xs text-slate-100 placeholder-slate-500 focus:border-cyan-500 focus:outline-none"
            />
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value as 'ALL' | WholesaleClientStatus)}
              className="rounded-lg border border-slate-700/80 bg-[#080e1c] px-2.5 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="ALL">All Status</option>
              <option value="Active">Active</option>
              <option value="Suspended">Suspended</option>
            </select>

            <select
              value={deliveryFilter}
              onChange={(e) => setDeliveryFilter(e.target.value as 'ALL' | WholesaleDeliveryMode)}
              className="rounded-lg border border-slate-700/80 bg-[#080e1c] px-2.5 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="ALL">All Delivery Modes</option>
              <option value="Multi-VLAN Separation">Multi-VLAN Separation</option>
              <option value="Full/Partial eBGP">Full/Partial eBGP</option>
            </select>

            <select
              value={transportFilter}
              onChange={(e) =>
                setTransportFilter(e.target.value as 'ALL' | WholesaleTransportBackbone)
              }
              className="rounded-lg border border-slate-700/80 bg-[#080e1c] px-2.5 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="ALL">All Transport</option>
              <option value="Own Fiber">Own Fiber</option>
              <option value="NTTN - Fiber@Home / Summit">NTTN - Fiber@Home / Summit</option>
            </select>

            <select
              value={billingFilter}
              onChange={(e) => setBillingFilter(e.target.value as 'ALL' | WholesaleBillingModel)}
              className="rounded-lg border border-slate-700/80 bg-[#080e1c] px-2.5 py-2 text-xs text-slate-200 focus:border-cyan-500 focus:outline-none"
            >
              <option value="ALL">All Billing Models</option>
              <option value="Flat CIR">Flat CIR</option>
              <option value="95th Percentile Burstable">95th Percentile Burstable</option>
            </select>
          </div>
        </div>

        {/* High-Density Data Table */}
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1080px] text-left text-xs">
            <thead>
              <tr className="border-b border-slate-800 text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                <th className="py-2.5 pr-3">Sub-ISP / Reseller &amp; Zone</th>
                <th className="py-2.5 px-3">ASN &amp; IPv4/IPv6 Prefixes</th>
                <th className="py-2.5 px-3">Routing, QinQ &amp; Transport</th>
                <th className="py-2.5 px-3 text-right">IIG Pool</th>
                <th className="py-2.5 px-3 text-right">BDIX Pool</th>
                <th className="py-2.5 px-3 text-right">CDN Cache</th>
                <th className="py-2.5 px-3 text-right">Monthly MRC</th>
                <th className="py-2.5 pl-3 text-right">Actions &amp; LOA</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-xs text-slate-400">
                    No wholesale Sub-ISP clients match the current filters. Click “+ Add Wholesale Client” to provision one.
                  </td>
                </tr>
              ) : (
                filteredClients.map((client) => {
                  const totals = calcPoolTotals(client);
                  const prefixes = parsePrefixList(client.ipPrefixes);
                  return (
                    <tr
                      key={client.id}
                      className="transition-colors hover:bg-slate-800/30"
                    >
                      <td className="py-3.5 pr-3 align-top">
                        <div className="flex items-center gap-2">
                          <span className="font-semibold text-slate-100">{client.name}</span>
                          <button
                            type="button"
                            onClick={() => handleToggleStatus(client)}
                            title="Click to toggle Active / Suspended"
                            className={`rounded border px-1.5 py-0.5 font-mono text-[10px] font-bold uppercase cursor-pointer ${
                              client.status === 'Active'
                                ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                                : 'border-rose-500/40 bg-rose-500/15 text-rose-300'
                            }`}
                          >
                            {client.status}
                          </button>
                        </div>
                        <div className="mt-1 text-[11px] text-slate-400">
                          {client.contactPerson}
                        </div>
                        <div className="mt-0.5 font-mono text-[10px] text-slate-500">
                          {client.clientCode} · {client.districtZone}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-top font-mono">
                        <div className="text-[11px] font-bold text-cyan-300">
                          {client.clientAsn}
                        </div>
                        <div className="mt-1 space-y-0.5 text-[10px] text-slate-300">
                          {prefixes.slice(0, 2).map((p) => (
                            <div key={p} className="truncate max-w-[190px]" title={p}>
                              {p}
                            </div>
                          ))}
                          {prefixes.length > 2 && (
                            <div className="text-[10px] text-slate-500">
                              +{prefixes.length - 2} more prefix
                              {prefixes.length - 2 > 1 ? 'es' : ''}
                            </div>
                          )}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-top">
                        <div className="font-semibold text-slate-200">{client.deliveryMode}</div>
                        <div className="mt-0.5 font-mono text-[10px] text-sky-300">
                          S-VLAN {client.sVlanId} / C-VLAN {client.cVlanId}
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-400">
                          {client.transportBackbone}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-top text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-bold text-slate-100">
                          {client.iigMbps.toLocaleString()}M
                        </div>
                        <div className="text-[10px] text-slate-400">
                          @ ৳{client.iigRateBdt}/M
                        </div>
                        <div className="text-[10px] text-cyan-300">
                          {formatBdt(totals.iigMrc)}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-top text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-bold text-slate-100">
                          {client.bdixMbps.toLocaleString()}M
                        </div>
                        <div className="text-[10px] text-slate-400">
                          @ ৳{client.bdixRateBdt}/M
                        </div>
                        <div className="text-[10px] text-emerald-300">
                          {formatBdt(totals.bdixMrc)}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-top text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="font-bold text-slate-100">
                          {client.cdnMbps.toLocaleString()}M
                        </div>
                        <div className="text-[10px] text-slate-400">
                          @ ৳{client.cdnRateBdt}/M
                        </div>
                        <div className="text-[10px] text-amber-300">
                          {formatBdt(totals.cdnMrc)}
                        </div>
                      </td>

                      <td className="py-3.5 px-3 align-top text-right font-mono tabular-nums whitespace-nowrap">
                        <div className="text-sm font-bold text-emerald-300">
                          {formatBdt(totals.totalMrc)}
                        </div>
                        <div className="text-[10px] text-slate-300">
                          {formatMbpsOrGbps(totals.totalMbps)} Total
                        </div>
                        <div className="mt-0.5 text-[10px] text-slate-400">
                          {client.billingModel}
                        </div>
                      </td>

                      <td className="py-3.5 pl-3 align-top text-right whitespace-nowrap">
                        <div className="flex flex-col items-end gap-1.5">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditUpgradeModal(client)}
                              className="inline-flex items-center gap-1 rounded-md border border-cyan-500/40 bg-cyan-500/10 px-2.5 py-1 text-[11px] font-semibold text-cyan-200 hover:bg-cyan-500/20 cursor-pointer"
                            >
                              <Edit3 className="h-3 w-3" />
                              <span>Edit / Upgrade</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => setLoaClient(client)}
                              className="inline-flex items-center gap-1 rounded-md border border-emerald-500/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200 hover:bg-emerald-500/25 cursor-pointer"
                            >
                              <FileText className="h-3 w-3" />
                              <span>Generate LOA PDF</span>
                            </button>
                          </div>

                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => setHistoryClient(client)}
                              className="inline-flex items-center gap-1 rounded-md border border-slate-700 bg-slate-800/70 px-2 py-1 text-[10px] font-semibold text-slate-300 hover:border-slate-500 hover:text-white cursor-pointer"
                            >
                              <History className="h-3 w-3 text-amber-400" />
                              <span>Log ({client.upgradeHistory.length})</span>
                            </button>

                            {confirmDeleteId === client.id ? (
                              <button
                                type="button"
                                onClick={() => handleDeleteClient(client.id)}
                                className="inline-flex items-center gap-1 rounded-md border border-rose-500 bg-rose-600 px-2 py-1 text-[10px] font-bold text-white hover:bg-rose-500 cursor-pointer"
                              >
                                Confirm Remove
                              </button>
                            ) : (
                              <button
                                type="button"
                                onClick={() => setConfirmDeleteId(client.id)}
                                title="Delete wholesale client"
                                className="inline-flex items-center rounded-md border border-slate-700 bg-slate-800/70 p-1 text-slate-400 hover:border-rose-500/50 hover:text-rose-300 cursor-pointer"
                              >
                                <Trash2 className="h-3 w-3" />
                              </button>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* =================================================================== */}
      {/* MODAL 1: + ADD WHOLESALE CLIENT / EDIT & UPGRADE BANDWIDTH          */}
      {/* =================================================================== */}
      {modalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="relative max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-2xl border border-slate-700/80 bg-[#0b1222] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="font-mono text-[10px] font-bold uppercase tracking-widest text-cyan-400">
                  {editingClient
                    ? `Edit & Upgrade Bandwidth · ${editingClient.clientCode}`
                    : 'Manual Carrier Provisioning'}
                </div>
                <h3 className="mt-0.5 font-display text-base font-bold text-slate-100">
                  {editingClient
                    ? `Update / Upgrade — ${editingClient.name}`
                    : '+ Add Wholesale Sub-ISP Client'}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveClient} className="mt-5 space-y-5">
              {formError && (
                <div className="rounded-lg border border-rose-500/50 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200">
                  {formError}
                </div>
              )}

              {/* Section 1: Client Information */}
              <div className="rounded-xl border border-slate-800 bg-[#080e1c] p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-cyan-300">
                  <Building2 className="h-3.5 w-3.5" />
                  <span>1. Client Information</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <div className="lg:col-span-2">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Sub-ISP / Reseller Name *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.name}
                      onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
                      placeholder="e.g. FastNet Broadband & Communications Ltd."
                      className="w-full rounded-lg border border-slate-700 bg-[#0b1324] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Account Status
                    </label>
                    <select
                      value={form.status}
                      onChange={(e) =>
                        setForm((f) => ({ ...f, status: e.target.value as WholesaleClientStatus }))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#0b1324] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    >
                      <option value="Active">Active</option>
                      <option value="Suspended">Suspended</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Contact Person *
                    </label>
                    <input
                      type="text"
                      required
                      value={form.contactPerson}
                      onChange={(e) => setForm((f) => ({ ...f, contactPerson: e.target.value }))}
                      placeholder="e.g. Engr. Rafiqul Islam"
                      className="w-full rounded-lg border border-slate-700 bg-[#0b1324] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      District / Zone *
                    </label>
                    <input
                      type="text"
                      list="bd-wholesale-zones"
                      required
                      value={form.districtZone}
                      onChange={(e) => setForm((f) => ({ ...f, districtZone: e.target.value }))}
                      placeholder="e.g. Dhaka — Uttara"
                      className="w-full rounded-lg border border-slate-700 bg-[#0b1324] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                    <datalist id="bd-wholesale-zones">
                      {BANGLADESH_ZONES.map((z) => (
                        <option key={z} value={z} />
                      ))}
                    </datalist>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                        Phone
                      </label>
                      <input
                        type="text"
                        value={form.contactPhone}
                        onChange={(e) => setForm((f) => ({ ...f, contactPhone: e.target.value }))}
                        placeholder="01711-XXXXXX"
                        className="w-full rounded-lg border border-slate-700 bg-[#0b1324] px-2.5 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                        NOC Email
                      </label>
                      <input
                        type="email"
                        value={form.contactEmail}
                        onChange={(e) => setForm((f) => ({ ...f, contactEmail: e.target.value }))}
                        placeholder="noc@isp.bd"
                        className="w-full rounded-lg border border-slate-700 bg-[#0b1324] px-2.5 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Section 2: Network & Routing Configuration */}
              <div className="rounded-xl border border-slate-800 bg-[#080e1c] p-4 space-y-3">
                <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-sky-300">
                  <Network className="h-3.5 w-3.5" />
                  <span>2. Network, BGP &amp; QinQ Routing Config</span>
                </div>
                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Client ASN
                    </label>
                    <input
                      type="text"
                      value={form.clientAsn}
                      onChange={(e) => setForm((f) => ({ ...f, clientAsn: e.target.value }))}
                      placeholder="AS139880"
                      className="w-full rounded-lg border border-slate-700 bg-[#0b1324] px-3 py-2 font-mono text-xs text-cyan-200 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>
                  <div className="lg:col-span-3">
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Public IPv4 / IPv6 Prefixes * (comma-separated)
                    </label>
                    <input
                      type="text"
                      required
                      value={form.ipPrefixes}
                      onChange={(e) => setForm((f) => ({ ...f, ipPrefixes: e.target.value }))}
                      placeholder="103.145.122.0/24, 2401:e840::/32"
                      className="w-full rounded-lg border border-slate-700 bg-[#0b1324] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Delivery Mode
                    </label>
                    <select
                      value={form.deliveryMode}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          deliveryMode: e.target.value as WholesaleDeliveryMode,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#0b1324] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    >
                      <option value="Multi-VLAN Separation">Multi-VLAN Separation</option>
                      <option value="Full/Partial eBGP">Full/Partial eBGP</option>
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      S-VLAN ID (QinQ Outer)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={4094}
                      value={form.sVlanId}
                      onChange={(e) => setForm((f) => ({ ...f, sVlanId: e.target.value }))}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b1324] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      C-VLAN ID (QinQ Inner)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={4094}
                      value={form.cVlanId}
                      onChange={(e) => setForm((f) => ({ ...f, cVlanId: e.target.value }))}
                      className="w-full rounded-lg border border-slate-700 bg-[#0b1324] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    />
                  </div>

                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                      Transport Backbone
                    </label>
                    <select
                      value={form.transportBackbone}
                      onChange={(e) =>
                        setForm((f) => ({
                          ...f,
                          transportBackbone: e.target.value as WholesaleTransportBackbone,
                        }))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#0b1324] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                    >
                      <option value="Own Fiber">Own Fiber</option>
                      <option value="NTTN - Fiber@Home / Summit">
                        NTTN - Fiber@Home / Summit
                      </option>
                    </select>
                  </div>
                </div>
              </div>

              {/* Section 3: Multi-Pool Bandwidth Allocation & Pricing */}
              <div className="rounded-xl border border-slate-800 bg-[#080e1c] p-4 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-emerald-300">
                    <Layers className="h-3.5 w-3.5" />
                    <span>3. Multi-Pool Bandwidth Allocation &amp; Pricing</span>
                  </div>

                  {/* Billing Model Toggle */}
                  <div className="inline-flex rounded-lg border border-slate-700 bg-[#0b1324] p-0.5">
                    {(['Flat CIR', '95th Percentile Burstable'] as WholesaleBillingModel[]).map(
                      (mode) => (
                        <button
                          key={mode}
                          type="button"
                          onClick={() => setForm((f) => ({ ...f, billingModel: mode }))}
                          className={`rounded-md px-3 py-1.5 text-[11px] font-semibold transition-colors cursor-pointer ${
                            form.billingModel === mode
                              ? 'bg-cyan-600 text-white'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {mode}
                        </button>
                      )
                    )}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
                  {/* IIG Pool */}
                  <div className="rounded-lg border border-cyan-500/30 bg-[#0b1324] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-cyan-300">IIG Internet Pool</span>
                      <span className="font-mono text-[11px] font-bold text-cyan-200 tabular-nums">
                        {formatBdt(liveFormTotals.iigMrc)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[10px] text-slate-400">
                          Bandwidth (Mbps)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={form.iigMbps}
                          onChange={(e) => setForm((f) => ({ ...f, iigMbps: e.target.value }))}
                          className="w-full rounded-md border border-slate-700 bg-[#080e1c] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] text-slate-400">
                          Rate / Mbps (BDT)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          value={form.iigRateBdt}
                          onChange={(e) => setForm((f) => ({ ...f, iigRateBdt: e.target.value }))}
                          className="w-full rounded-md border border-slate-700 bg-[#080e1c] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* BDIX Peering Pool */}
                  <div className="rounded-lg border border-emerald-500/30 bg-[#0b1324] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-emerald-300">BDIX Peering Pool</span>
                      <span className="font-mono text-[11px] font-bold text-emerald-200 tabular-nums">
                        {formatBdt(liveFormTotals.bdixMrc)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[10px] text-slate-400">
                          Bandwidth (Mbps)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={form.bdixMbps}
                          onChange={(e) => setForm((f) => ({ ...f, bdixMbps: e.target.value }))}
                          className="w-full rounded-md border border-slate-700 bg-[#080e1c] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] text-slate-400">
                          Rate / Mbps (BDT)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          value={form.bdixRateBdt}
                          onChange={(e) => setForm((f) => ({ ...f, bdixRateBdt: e.target.value }))}
                          className="w-full rounded-md border border-slate-700 bg-[#080e1c] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>

                  {/* CDN Cache Pool */}
                  <div className="rounded-lg border border-amber-500/30 bg-[#0b1324] p-3.5 space-y-2.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-amber-300">
                        CDN Cache (GGC/FNA/Akamai/NF)
                      </span>
                      <span className="font-mono text-[11px] font-bold text-amber-200 tabular-nums">
                        {formatBdt(liveFormTotals.cdnMrc)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="mb-1 block text-[10px] text-slate-400">
                          Bandwidth (Mbps)
                        </label>
                        <input
                          type="number"
                          min={0}
                          value={form.cdnMbps}
                          onChange={(e) => setForm((f) => ({ ...f, cdnMbps: e.target.value }))}
                          className="w-full rounded-md border border-slate-700 bg-[#080e1c] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] text-slate-400">
                          Rate / Mbps (BDT)
                        </label>
                        <input
                          type="number"
                          min={0}
                          step="0.5"
                          value={form.cdnRateBdt}
                          onChange={(e) => setForm((f) => ({ ...f, cdnRateBdt: e.target.value }))}
                          className="w-full rounded-md border border-slate-700 bg-[#080e1c] px-2.5 py-1.5 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Optional Upgrade Reason when editing */}
                {editingClient && (
                  <div>
                    <label className="mb-1 block text-[11px] font-semibold text-amber-300">
                      Upgrade / Change Reason (recorded in Upgrade History Log)
                    </label>
                    <input
                      type="text"
                      value={form.upgradeReason}
                      onChange={(e) => setForm((f) => ({ ...f, upgradeReason: e.target.value }))}
                      placeholder="e.g. Q1 Peak Evening Upgrade — +500M IIG & +1G GGC/FNA Cache"
                      className="w-full rounded-lg border border-amber-500/30 bg-[#0b1324] px-3 py-2 text-xs text-slate-100 focus:border-amber-400 focus:outline-none"
                    />
                  </div>
                )}

                {/* Live Auto-Calculated MRC Summary Banner */}
                <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-emerald-500/40 bg-emerald-950/25 px-4 py-3.5">
                  <div>
                    <div className="text-[10px] font-bold uppercase tracking-wider text-emerald-300">
                      Auto-Calculated Total Monthly Recurring Charge (MRC)
                    </div>
                    <div className="mt-0.5 font-mono text-xs text-slate-300 tabular-nums">
                      Aggregate: <strong className="text-white">{formatMbpsOrGbps(liveFormTotals.totalMbps)}</strong> · Blended Rate: <strong className="text-cyan-300">৳{liveFormTotals.blendedRate}/Mbps</strong> · Model: <strong className="text-amber-300">{form.billingModel}</strong>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-2xl font-bold text-emerald-300 tabular-nums">
                      {formatBdt(liveFormTotals.totalMrc)}
                    </div>
                    <div className="font-mono text-[10px] text-slate-400">
                      {form.billingModel === '95th Percentile Burstable'
                        ? 'Committed CIR Base MRC (+ 95th burst overage)'
                        : 'Fixed Flat CIR Monthly Invoice'}
                    </div>
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 rounded-lg bg-cyan-600 px-4 py-2 text-xs font-semibold text-white hover:bg-cyan-500 cursor-pointer"
                >
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  <span>
                    {editingClient ? 'Save Changes & Log Upgrade' : 'Create Wholesale Client'}
                  </span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 2: BANDWIDTH UPGRADE HISTORY LOG                              */}
      {/* =================================================================== */}
      {historyClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="relative max-h-[88vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-slate-700/80 bg-[#0b1222] p-6 shadow-2xl">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-amber-400">
                  <History className="h-3.5 w-3.5" />
                  <span>Bandwidth Upgrade &amp; Tariff Revision Audit Log</span>
                </div>
                <h3 className="mt-0.5 font-display text-base font-bold text-slate-100">
                  {historyClient.name} ({historyClient.clientAsn})
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setHistoryClient(null)}
                className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              {historyClient.upgradeHistory.length === 0 ? (
                <div className="rounded-xl border border-slate-800 bg-[#080e1c] py-8 text-center text-xs text-slate-400">
                  No bandwidth upgrades logged yet. Use “Edit / Upgrade” to modify capacities and automatically record history.
                </div>
              ) : (
                historyClient.upgradeHistory.map((log) => {
                  const mrcDelta = log.newMrcBdt - log.prevMrcBdt;
                  return (
                    <div
                      key={log.id}
                      className="rounded-xl border border-slate-800 bg-[#080e1c] p-4 space-y-2.5"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-semibold text-slate-100">{log.reason}</span>
                        <span className="font-mono text-[10px] text-slate-400">
                          {new Date(log.timestamp).toLocaleString()}
                        </span>
                      </div>
                      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4 font-mono text-[11px] tabular-nums">
                        <div className="rounded-lg border border-slate-800 bg-[#0b1324] px-2.5 py-2">
                          <div className="text-[10px] text-slate-400">IIG Pool</div>
                          <div className="mt-0.5 text-cyan-300">
                            {log.prevIigMbps}M → <strong>{log.newIigMbps}M</strong>
                          </div>
                        </div>
                        <div className="rounded-lg border border-slate-800 bg-[#0b1324] px-2.5 py-2">
                          <div className="text-[10px] text-slate-400">BDIX Pool</div>
                          <div className="mt-0.5 text-emerald-300">
                            {log.prevBdixMbps}M → <strong>{log.newBdixMbps}M</strong>
                          </div>
                        </div>
                        <div className="rounded-lg border border-slate-800 bg-[#0b1324] px-2.5 py-2">
                          <div className="text-[10px] text-slate-400">CDN Cache</div>
                          <div className="mt-0.5 text-amber-300">
                            {log.prevCdnMbps}M → <strong>{log.newCdnMbps}M</strong>
                          </div>
                        </div>
                        <div className="rounded-lg border border-slate-800 bg-[#0b1324] px-2.5 py-2">
                          <div className="text-[10px] text-slate-400">Monthly MRC</div>
                          <div
                            className={`mt-0.5 font-bold ${
                              mrcDelta >= 0 ? 'text-emerald-300' : 'text-rose-300'
                            }`}
                          >
                            {formatBdt(log.newMrcBdt)}{' '}
                            <span className="text-[10px] font-normal">
                              ({mrcDelta >= 0 ? '+' : ''}
                              {formatBdt(mrcDelta)})
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="mt-5 flex justify-end">
              <button
                type="button"
                onClick={() => setHistoryClient(null)}
                className="rounded-lg bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* =================================================================== */}
      {/* MODAL 3: ONE-CLICK FORMAL LOA GENERATOR & PDF DOWNLOAD              */}
      {/* =================================================================== */}
      {loaClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 p-4 backdrop-blur-sm">
          <div className="relative max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl border border-emerald-500/40 bg-[#0b1222] p-6 shadow-2xl space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-slate-800 pb-4">
              <div>
                <div className="flex items-center gap-2 font-mono text-[10px] font-bold uppercase tracking-widest text-emerald-400">
                  <FileCheck2 className="h-3.5 w-3.5" />
                  <span>Formal Letter of Authorization (LOA) Generator</span>
                </div>
                <h3 className="mt-0.5 font-display text-base font-bold text-slate-100">
                  {loaClient.name} · {loaClient.clientAsn}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setLoaClient(null)}
                className="rounded-lg border border-slate-700 p-1.5 text-slate-400 hover:text-white cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Editable LOA Parameters */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Issuing Upstream ASN
                </label>
                <input
                  type="text"
                  value={loaUpstreamAsn}
                  onChange={(e) => setLoaUpstreamAsn(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-cyan-200 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Authorized Signatory Title
                </label>
                <input
                  type="text"
                  value={loaSignatoryName}
                  onChange={(e) => setLoaSignatoryName(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Validity Period (Months)
                </label>
                <input
                  type="number"
                  min={1}
                  max={60}
                  value={loaValidityMonths}
                  onChange={(e) => setLoaValidityMonths(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 font-mono text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
              <div className="sm:col-span-3">
                <label className="mb-1 block text-[11px] font-semibold text-slate-300">
                  Authorization Scope / Purpose
                </label>
                <input
                  type="text"
                  value={loaPurpose}
                  onChange={(e) => setLoaPurpose(e.target.value)}
                  className="w-full rounded-lg border border-slate-700 bg-[#080e1c] px-3 py-2 text-xs text-slate-100 focus:border-cyan-500 focus:outline-none"
                />
              </div>
            </div>

            {/* Formal Paper LOA Document Preview */}
            <div className="rounded-xl border border-slate-300 bg-white p-6 text-slate-900 shadow-inner space-y-4">
              <div className="flex flex-wrap items-start justify-between gap-2 border-b-2 border-slate-900 pb-3">
                <div>
                  <div className="font-display text-sm font-extrabold uppercase tracking-tight text-slate-900">
                    {issuerCompany}
                  </div>
                  <div className="text-[11px] text-slate-600">{issuerAddress}</div>
                  <div className="font-mono text-[10px] text-slate-500">
                    BTRC: {issuerLicense} · NOC: {issuerPhone}
                  </div>
                </div>
                <div className="text-right font-mono text-[10px] text-slate-600">
                  <div className="font-bold text-slate-900">LETTER OF AUTHORIZATION</div>
                  <div>Date: {new Date().toISOString().slice(0, 10)}</div>
                  <div>Upstream ASN: {loaUpstreamAsn}</div>
                </div>
              </div>

              <p className="text-xs leading-relaxed text-slate-700">
                To Whom It May Concern, this document formally authorizes{' '}
                <strong className="text-slate-900">{issuerCompany} ({loaUpstreamAsn})</strong> and
                its upstream IIG / BDIX / NTTN transit partners to announce, route, and transport
                the IP prefixes listed below on behalf of{' '}
                <strong className="text-slate-900">{loaClient.name}</strong> ({loaClient.clientAsn})
                for: <em>{loaPurpose}</em>.
              </p>

              <div className="grid grid-cols-1 gap-2 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs sm:grid-cols-2">
                <div>
                  <span className="text-slate-500">Client Sub-ISP:</span>{' '}
                  <strong className="text-slate-900">{loaClient.name}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Client ASN:</span>{' '}
                  <strong className="font-mono text-cyan-800">{loaClient.clientAsn}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Contact Person:</span>{' '}
                  <strong className="text-slate-900">{loaClient.contactPerson}</strong>
                </div>
                <div>
                  <span className="text-slate-500">District / Zone:</span>{' '}
                  <strong className="text-slate-900">{loaClient.districtZone}</strong>
                </div>
                <div>
                  <span className="text-slate-500">Delivery &amp; QinQ:</span>{' '}
                  <strong className="font-mono text-slate-900">
                    {loaClient.deliveryMode} (S-{loaClient.sVlanId} / C-{loaClient.cVlanId})
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500">Transport Backbone:</span>{' '}
                  <strong className="text-slate-900">{loaClient.transportBackbone}</strong>
                </div>
              </div>

              <div>
                <div className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                  Authorized Public IPv4 / IPv6 Prefixes
                </div>
                <div className="flex flex-wrap gap-2">
                  {parsePrefixList(loaClient.ipPrefixes).map((prefix) => (
                    <span
                      key={prefix}
                      className="rounded border border-cyan-700/30 bg-cyan-50 px-2.5 py-1 font-mono text-xs font-bold text-cyan-900"
                    >
                      {prefix}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5 border-t border-slate-800 pt-4">
              <button
                type="button"
                onClick={() => setLoaClient(null)}
                className="rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 cursor-pointer"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => handleDownloadLoaPdf(loaClient)}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white hover:bg-emerald-500 cursor-pointer"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Download Formal LOA PDF</span>
                <ArrowUpRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
